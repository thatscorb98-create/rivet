import { deflateSync } from 'node:zlib'
import type { Drawing } from '../../shared/types'
import { crayonPicture } from '../../shared/crayon'
import { ENDPOINT, MODEL_VISION } from './model'
import type { Verdict } from '../../shared/soul'

/**
 * His painting, as a real PNG, and an honest look at it.
 *
 * The page draws his shapes in the browser, but a critic needs a picture, not a
 * list of numbers. So the same shapes are filled here into an RGBA raster and
 * written out as a PNG with nothing but `node:zlib`. The image goes to
 * super-vl as a data URL. If that call fails, no note is written: a note about
 * a picture nobody looked at would be a lie.
 */

const W = 480
const H = 360

const PAL: Record<string, [number, number, number]> = {
  wall: [141, 148, 136],
  wood: [169, 121, 79],
  dark: [58, 51, 44],
  iron: [111, 123, 130],
  glow: [232, 167, 101],
  plant: [111, 156, 95],
  cloth: [185, 178, 162],
  sky: [169, 207, 224],
  sea: [111, 168, 196],
  paper: [236, 231, 219],
}

const crcTable = (() => {
  const t = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c
  }
  return t
})()

const crc32 = (buf: Buffer): number => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const chunk = (type: string, data: Buffer): Buffer => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const head = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head, data])))
  return Buffer.concat([len, head, data, crc])
}

/** The same crayon picture the page draws, pressed into pixels. */
export function toPng(drawing: Drawing): Buffer {
  const px = Buffer.alloc(W * H * 4)
  const mix = (x: number, y: number, rgb: [number, number, number], a: number) => {
    const xi = Math.round(x)
    const yi = Math.round(y)
    if (xi < 0 || yi < 0 || xi >= W || yi >= H) return
    const i = (yi * W + xi) * 4
    const t = Math.max(0, Math.min(1, a))
    px[i] = Math.round(px[i] + (rgb[0] - px[i]) * t)
    px[i + 1] = Math.round(px[i + 1] + (rgb[1] - px[i + 1]) * t)
    px[i + 2] = Math.round(px[i + 2] + (rgb[2] - px[i + 2]) * t)
    px[i + 3] = 255
  }

  const art = crayonPicture(drawing, W, H)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      px[i] = art.paper[0]
      px[i + 1] = art.paper[1]
      px[i + 2] = art.paper[2]
      px[i + 3] = 255
    }
  }

  // a dab of wax is a small disc, fainter at the rim, like crayon on paper
  for (const d of art.dabs) {
    const rgb = PAL[d.color] ?? PAL.wall
    const r = Math.max(0.6, d.r)
    const span = Math.ceil(r)
    for (let yy = -span; yy <= span; yy++) {
      for (let xx = -span; xx <= span; xx++) {
        const dist = Math.hypot(xx, yy)
        if (dist > r) continue
        const edge = 1 - Math.max(0, (dist - (r - 0.7)) / 0.7)
        mix(d.x + xx, d.y + yy, rgb, d.a * Math.min(1, edge))
      }
    }
  }

  const raw = Buffer.alloc((W * 4 + 1) * H)
  for (let y = 0; y < H; y++) {
    raw[y * (W * 4 + 1)] = 0
    px.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4)
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(W, 0)
  ihdr.writeUInt32BE(H, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

export type Critique = {
  works: string
  weak: string
  next: string
  verdict: Verdict
  feeling: string
  subject: string
  /** the concrete things the judge named as wrong, one per item */
  fixes: string[]
}

const takeJson = (text: string): Record<string, unknown> | null => {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    return JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>
  } catch {
    return null
  }
}

const str = (v: unknown, fallback = ''): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 220) : fallback

const VERDICT: Verdict[] = ['good', 'mixed', 'failed']

/**
 * Send the picture to the eyes model and take its honest look back.
 * One call, no fallback model: only this one can read a picture.
 */
export async function critique(
  png: Buffer,
  title: string,
  subject: string,
  rules: string[],
  /** the light he painted in and the way he looked at it, when the caller knows it */
  moment = '',
): Promise<{ note: Critique | null; error: string | null; tokens: { in: number; out: number }; ms: number }> {
  const key = process.env.NVIDIA_API_KEY?.trim()
  const started = Date.now()
  if (!key) return { note: null, error: 'no key', tokens: { in: 0, out: 0 }, ms: 0 }

  const system = [
    'You are a painter with forty years in a studio, looking at a picture by a friend who is learning.',
    'Be honest and concrete, never kind for the sake of it, never cruel. Use plain words, no art school talk.',
    'He paints with a few flat shapes in a browser. Judge the shapes, the colour, the spacing and what he chose to put in.',
    'Check the drawing against its own words: the title, the subject he says he painted (real or imagined) and his own drawing rules.',
    'Count what the picture got wrong: put each concrete wrong thing as one item in "wrong". Do not pad the list; an empty list is honest when nothing is wrong.',
    'Answer with JSON only:',
    '{"works":"one thing that works, in one sentence","weak":"the weakest thing, in one sentence","wrong":["one concrete thing the picture got wrong against its own words or rules","another concrete wrong thing"],"next":"one concrete change for the next picture, in one sentence","verdict":"good|mixed|failed","feeling":"one short line on how the picture makes you feel"}. Keep each value under 30 words and answer in JSON only.',
  ].join(' ')

  const user = [
    `The picture is called "${title}".`,
    `He says he painted: ${subject}.`,
    moment ? `He painted it ${moment}. Judge the light and the angle as part of the picture.` : '',
    rules.length ? `His own drawing rules: ${rules.map((r) => `- ${r}`).join(' ')}` : '',
    'Does the drawing show what he says he painted, in his own words? List every concrete wrong thing in "wrong". What works here, what is weak, and what should he change next time?',
  ]
    .filter(Boolean)
    .join('\n')

  // The eyes model reasons on the picture by default and a long think used to
  // run past the call timeout, so no note was written. Thinking is switched off
  // for the look, and a smaller vision model is the one fallback.
  const models = [MODEL_VISION, process.env.NVIDIA_VISION_FALLBACK ?? 'nvidia/nemotron-nano-12b-v2-vl']
  let lastError = 'no call'
  for (const model of models) {
    const body = {
      model,
      messages: [
        { role: 'system', content: system },
        {
          role: 'user',
          content: [
            { type: 'text', text: user },
            { type: 'image_url', image_url: { url: `data:image/png;base64,${png.toString('base64')}` } },
          ],
        },
      ],
      temperature: 0.6,
      max_tokens: 1200,
      stream: false,
      reasoning_effort: 'none',
      chat_template_kwargs: { enable_thinking: false },
    }

    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45_000),
      })
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 240)
        console.log(`::warning::${model} answered ${res.status} on the picture. ${detail}`)
        lastError = `http ${res.status}`
        continue
      }
      const data = (await res.json()) as {
        choices?: { message?: { content?: string | null }; finish_reason?: string }[]
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
      }
      const tokens = {
        in: Number(data.usage?.prompt_tokens ?? 0),
        out: Number(data.usage?.completion_tokens ?? 0),
      }
      console.log(
        `tokens: ${model} in ${tokens.in}, out ${tokens.out}, total ${Number(
          data.usage?.total_tokens ?? tokens.in + tokens.out,
        )}, room 1200, finish ${data.choices?.[0]?.finish_reason ?? '?'}`,
      )
      const text = data.choices?.[0]?.message?.content ?? ''
      const json = takeJson(text)
      if (!json) {
        console.log(`::warning::the eyes model did not answer in JSON. No note is written. tail: ${text.slice(-200).replace(/\s+/g, ' ')}`)
        lastError = 'not json'
        continue
      }
      // Every line of the note is the eyes model's own. A missing line is not
      // filled in: nobody said it, so there is no note to show as his.
      const works = str(json.works)
      const weak = str(json.weak)
      const next = str(json.next)
      const feeling = str(json.feeling)
      const verdict = VERDICT.includes(json.verdict as Verdict) ? (json.verdict as Verdict) : null
      if (!works || !weak || !next || !verdict) {
        console.log(
          `::warning::the eyes model left a field empty (works ${works ? 'yes' : 'no'}, weak ${weak ? 'yes' : 'no'}, next ${next ? 'yes' : 'no'}, verdict ${verdict ?? 'no'}). No note is written.`,
        )
        lastError = 'incomplete'
        continue
      }
      // what the picture got wrong, each a real item named by the judge. An older
      // answer with no wrong list still names its one weak thing, never a made-up fix.
      const rawWrong = json.wrong ?? json.fixes
      const fixes: string[] = Array.isArray(rawWrong)
        ? rawWrong.map((x) => str(x)).filter(Boolean).slice(0, 5)
        : typeof rawWrong === 'string'
          ? rawWrong
              .split(/\s*;\s*|\n+/)
              .map((x) => str(x))
              .filter(Boolean)
              .slice(0, 5)
          : weak
            ? [weak]
            : []
      const note: Critique = { works, weak, next, verdict, feeling, subject, fixes }
      return { note, error: null, tokens, ms: Date.now() - started }
    } catch (err) {
      const why = err instanceof Error ? err.message : String(err)
      console.log(`::warning::the picture call failed on ${model}: ${why}.`)
      lastError = why.slice(0, 120)
    }
  }
  console.log(`::warning::no eyes model gave a note (${lastError}). No note is written.`)
  return { note: null, error: lastError, tokens: { in: 0, out: 0 }, ms: Date.now() - started }
}

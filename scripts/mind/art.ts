import { deflateSync } from 'node:zlib'
import type { Drawing } from '../../shared/types'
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
  wall: [86, 91, 83],
  wood: [90, 77, 64],
  dark: [63, 56, 48],
  iron: [51, 56, 59],
  glow: [232, 167, 101],
  plant: [95, 125, 92],
  cloth: [109, 106, 94],
  sky: [27, 38, 44],
  sea: [34, 51, 58],
  paper: [201, 195, 180],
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

/** The same shapes the page draws, filled into pixels. */
export function toPng(drawing: Drawing): Buffer {
  const px = Buffer.alloc(W * H * 4)
  const paint = (x: number, y: number, rgb: [number, number, number]) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return
    const i = (y * W + x) * 4
    px[i] = rgb[0]
    px[i + 1] = rgb[1]
    px[i + 2] = rgb[2]
    px[i + 3] = 255
  }

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) paint(x, y, PAL.sky)

  for (const s of drawing.shapes) {
    const rgb = PAL[s.color] ?? PAL.wall
    const cx = s.x * W
    const cy = s.y * H
    const sw = Math.max(2, s.w * W)
    const sh = Math.max(2, s.h * H)
    if (s.k === 'circ') {
      const rx = sw / 2
      const ry = sh / 2
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const nx = (x + 0.5 - cx) / rx
          const ny = (y + 0.5 - cy) / ry
          if (nx * nx + ny * ny <= 1) paint(x, y, rgb)
        }
      }
    } else if (s.k === 'tri') {
      const ax = cx
      const ay = cy - sh / 2
      const bx = cx + sw / 2
      const by = cy + sh / 2
      const dx = cx - sw / 2
      for (let y = Math.floor(ay); y <= Math.ceil(by); y++) {
        const t = (y + 0.5 - ay) / Math.max(1, by - ay)
        const left = ax + (dx - ax) * t
        const right = ax + (bx - ax) * t
        for (let x = Math.floor(left); x <= Math.ceil(right); x++) if (x + 0.5 >= left && x + 0.5 <= right) paint(x, y, rgb)
      }
    } else {
      for (let y = Math.floor(cy - sh / 2); y <= Math.ceil(cy + sh / 2); y++) {
        for (let x = Math.floor(cx - sw / 2); x <= Math.ceil(cx + sw / 2); x++) paint(x, y, rgb)
      }
    }
  }

  // a quiet frame, the same as the page puts round it
  for (let x = 0; x < W; x++) {
    for (const y of [0, 1, 2, H - 3, H - 2, H - 1]) paint(x, y, [10, 14, 17])
  }
  for (let y = 0; y < H; y++) {
    for (const x of [0, 1, 2, W - 3, W - 2, W - 1]) paint(x, y, [10, 14, 17])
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
): Promise<{ note: Critique | null; error: string | null; tokens: { in: number; out: number }; ms: number }> {
  const key = process.env.NVIDIA_API_KEY?.trim()
  const started = Date.now()
  if (!key) return { note: null, error: 'no key', tokens: { in: 0, out: 0 }, ms: 0 }

  const system = [
    'You are a painter with forty years in a studio, looking at a picture by a friend who is learning.',
    'Be honest and concrete, never kind for the sake of it, never cruel. Use plain words, no art school talk.',
    'He paints with a few flat shapes in a browser. Judge the shapes, the colour, the spacing and what he chose to put in.',
    'Answer with JSON only:',
    '{"works":"one thing that works, in one sentence","weak":"the weakest thing, in one sentence","next":"one concrete change for the next picture, in one sentence","verdict":"good|mixed|failed","feeling":"one short line on how the picture makes you feel"}. Keep each value under 30 words and answer in JSON only.',
  ].join(' ')

  const user = [
    `The picture is called "${title}".`,
    `He says he painted: ${subject}.`,
    rules.length ? `His own drawing rules: ${rules.map((r) => `- ${r}`).join(' ')}` : '',
    'What works here, what is weak, and what should he change next time?',
  ]
    .filter(Boolean)
    .join('\n')

  const body = {
    model: MODEL_VISION,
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
    max_tokens: 1600,
    stream: false,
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
      console.log(`::warning::${MODEL_VISION} answered ${res.status} on the picture. ${detail}`)
      return { note: null, error: `http ${res.status}`, tokens: { in: 0, out: 0 }, ms: Date.now() - started }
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
      `tokens: ${MODEL_VISION} in ${tokens.in}, out ${tokens.out}, total ${Number(
        data.usage?.total_tokens ?? tokens.in + tokens.out,
      )}, room 1600, finish ${data.choices?.[0]?.finish_reason ?? '?'}`,
    )
    const text = data.choices?.[0]?.message?.content ?? ''
    const json = takeJson(text)
    if (!json) {
      console.log(`::warning::the eyes model did not answer in JSON. No note is written. tail: ${text.slice(-200).replace(/\s+/g, ' ')}`)
      return { note: null, error: 'not json', tokens, ms: Date.now() - started }
    }
    const verdict = VERDICT.includes(json.verdict as Verdict) ? (json.verdict as Verdict) : 'mixed'
    const note: Critique = {
      works: str(json.works, 'nothing holds it together yet'),
      weak: str(json.weak, 'it is still thin'),
      next: str(json.next, 'try one bigger shape first'),
      verdict,
      feeling: str(json.feeling, 'I am not sure how I feel about it'),
      subject,
    }
    return { note, error: null, tokens, ms: Date.now() - started }
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err)
    console.log(`::warning::the picture call failed: ${why}. No note is written.`)
    return { note: null, error: why.slice(0, 120), tokens: { in: 0, out: 0 }, ms: Date.now() - started }
  }
}

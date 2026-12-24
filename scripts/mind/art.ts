import { deflateSync } from 'node:zlib'
import type { Drawing } from '../../shared/types'
import { rasterize } from '../../shared/raster'
import { ENDPOINT, GEMINI_ENDPOINT, MODEL_GEMINI_VISION, MODEL_VISION, MODEL_VISION_FALLBACK, lineStopped } from './model'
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

// 4:3, the same shape as the opened canvas on the page
const W = 480
const H = 360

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
  const raster = rasterize(drawing, W, H)
  const px = Buffer.from(raster.data)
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

export type ReadVerdict = 'yes' | 'partly' | 'no'

export type Critique = {
  works: string
  weak: string
  next: string
  verdict: Verdict
  feeling: string
  subject: string
  /** does the real canvas read as the thing, to a stranger with no caption */
  reads: ReadVerdict
  /** the plain answer: could a person tell what this is meant to be without the title? */
  couldTell?: 'yes' | 'no'
  /** one short line saying why */
  tellReason?: string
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
const READS: ReadVerdict[] = ['yes', 'partly', 'no']

/**
 * Make the judge's answer honest before it is written down.
 *
 * A picture that does not read may never be called good, and an answer with no
 * "reads" field is read from its verdict: only a clear yes can be good.
 */
export function honestNote(json: Record<string, unknown>, subject: string): Critique | null {
  const worksRaw = str(json.works)
  const weak = str(json.weak)
  const next = str(json.next)
  const feeling = str(json.feeling)
  const verdictRaw = VERDICT.includes(json.verdict as Verdict) ? (json.verdict as Verdict) : null
  if (!worksRaw || !weak || !next || !verdictRaw) return null
  const rawWrong = json.wrong ?? json.fixes
  const fixes: string[] = Array.isArray(rawWrong)
    ? rawWrong.map((x) => str(x)).filter(Boolean).slice(0, 5)
    : typeof rawWrong === 'string'
      ? rawWrong
          .split(/\s*;\s*|\n+/)
          .map((x) => str(x))
          .filter(Boolean)
          .slice(0, 5)
      : [weak]
  const readRaw = str(json.reads).toLowerCase()
  let reads: ReadVerdict = READS.includes(readRaw as ReadVerdict)
    ? (readRaw as ReadVerdict)
    : verdictRaw === 'good'
      ? 'yes'
      : verdictRaw === 'mixed'
        ? 'partly'
        : 'no'
  // If his own words say the picture does not read, it does not read, whatever
  // word sat in the reads field.
  if (reads === 'yes' && /\b(does not|doesn't|can't|cannot|hard to tell|unreadable|looks like (?:shapes|blobs|nothing)|not readable)\b/i.test(`${weak} ${fixes.join(' ')}`))
    reads = 'no'
  let verdict: Verdict = verdictRaw
  if (reads !== 'yes' && verdict === 'good') verdict = reads === 'no' ? 'failed' : 'mixed'
  let works = worksRaw
  if (reads !== 'yes' && /\b(looks (?:good|great|lovely|beautiful)|good picture|great picture|reads (?:well|clearly)|perfect)\b/i.test(works))
    works = 'The wax marks are on the paper, but the picture does not read as the thing.'
  // the plain yes/no answer to the one question, with a one-line reason
  const tellRaw = str(json.couldTell ?? json.could_tell).toLowerCase()
  let couldTell: 'yes' | 'no' = tellRaw === 'yes' || tellRaw === 'no' ? tellRaw : reads === 'yes' ? 'yes' : 'no'
  if (reads !== 'yes') couldTell = 'no'
  const tellReason = str(json.reason) || weak || next || works
  return { works, weak, next, verdict, feeling, subject, fixes, reads, couldTell, tellReason }
}

/** Turn any judge service error into one plain short reason. */
export function plainJudgeReason(raw: unknown): string {
  const text = (typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : String(raw ?? '')).trim()
  if (!text) return 'empty reply'
  const http = text.match(/\bhttp\s*([45]\d\d)\b/i) || text.match(/\b([45]\d\d)\b/)
  if (http) return `http ${http[1]}`
  if (/\b(no key|missing key|nvidia_api_key|api key)\b/i.test(text) && /\b(no|not|missing|unset|absent)\b/i.test(text))
    return 'no key'
  if (/\b(timeout|timed out|time out|abort(?:ed)?|too slow|deadline)\b/i.test(text)) return 'timeout'
  if (/\b(empty|blank|no content|no reply|nothing back)\b/i.test(text)) return 'empty reply'
  if (/\b(not json|bad json|malformed|incomplete|invalid|bad reply|no usable answer)\b/i.test(text)) return 'bad reply'
  if (/\bdropped for a line\b/i.test(text)) return 'dropped for a line'
  return 'network error'
}

export type JudgeName = 'nvidia' | 'google-fallback'

/**
 * Send the picture to the eyes model and take its honest look back.
 * NVIDIA is asked first, exactly as before. When every NVIDIA model fails
 * (503 safety screening, 410, timeout, any vision error), Google's Gemini
 * judge is asked once with the same prompt and the same verdict shape.
 */
export async function critique(
  png: Buffer,
  title: string,
  subject: string,
  rules: string[],
  /** the light he painted in and the way he looked at it, when the caller knows it */
  moment = '',
): Promise<{
  note: Critique | null
  error: string | null
  tokens: { in: number; out: number }
  ms: number
  model?: string | null
  status?: number | null
  judge?: JudgeName | null
}> {
  const key = process.env.NVIDIA_API_KEY?.trim()
  const googleKey = process.env.GOOGLE_GEMINI_API_KEY?.trim()
  const started = Date.now()
  if (!key && !googleKey)
    return { note: null, error: 'no key', tokens: { in: 0, out: 0 }, ms: 0, model: null, status: null, judge: null }

  const system = [
    'You are a painter with forty years in a studio, looking at a childlike crayon picture made by a friend who is learning.',
    'Be honest and concrete, never kind for the sake of it, never cruel. Use plain words, no art school talk.',
    'You have one plain question to answer: could a person tell what this is meant to be without the title? Look at the drawn canvas only. The title and the subject label are not evidence. If you have to guess, the answer is no.',
    'Put "yes" or "no" in "couldTell", and one short plain line saying why in "reason", for example "It looks like a box and a triangle, not a house" or "The tall ears and round back read as a rabbit".',
    'This is a childlike crayon drawing, not a perfect picture. Say yes when it clearly reads as the thing, even if one detail is weak or the wax is rough. Do not say no just because it is simple.',
    'For the older fields: reads "yes" when it reads, "partly" when some parts show but a person cannot name it, "no" when it looks like shapes or something else; verdict "good" when it reads clearly, "mixed" when it reads with one small weak point, "failed" only when it does not read. Never call a picture good when couldTell is no.',
    '"works" names one small thing really on the paper, never praise for the whole picture; "wrong" lists every concrete wrong thing; "next" is one concrete change for a redraw.',
    'Answer with JSON only:',
    '{"couldTell":"yes|no","reason":"one short plain line why","reads":"yes|partly|no","works":"one real thing on the paper","weak":"the weakest thing","wrong":["one concrete thing wrong on the canvas"],"next":"one concrete change for the next try","verdict":"good|mixed|failed","feeling":"one short line on how it makes you feel"}. Keep each value under 30 words.',
  ].join(' ')

  const user = [
    `He says he painted: ${subject}.`,
    `The picture is called "${title}"; the title is not evidence, look only at the drawing.`,
    moment ? `He painted it ${moment}. Judge the light and the angle as part of the picture.` : '',
    rules.length
      ? 'His older drawing rules are from earlier attempts; do not judge by them. Judge only the drawing in front of you and one fix for the redraw.'
      : '',
    'Could a person tell what this is meant to be without the title? Answer yes or no in "couldTell" and give the one-line reason in "reason". Then fill the short notes about what is on the paper and the one fix for next time.',
  ]
    .filter(Boolean)
    .join('\n')

  // The eyes model reasons on the picture by default and a long think used to
  // run past the call timeout, so no note was written. Thinking is switched off
  // for the look, and one live vision model is the fallback. Both ids are on
  // the live /v1/models list; a retired model id is never in this chain.
  const models = [...new Set([MODEL_VISION, MODEL_VISION_FALLBACK].filter(Boolean))]
  let lastError = 'empty reply'
  let lastStatus: number | null = null
  let lastModel: string | null = null
  if (!key) lastError = 'no key'
  else {
  for (const model of models) {
    lastModel = model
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
        lastStatus = res.status
        continue
      }
      lastStatus = res.status
      let data: {
        choices?: { message?: { content?: string | null }; finish_reason?: string }[]
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
      }
      try {
        data = (await res.json()) as typeof data
      } catch {
        console.log(`::warning::${model} answered with no readable JSON. No note is written.`)
        lastError = 'bad reply'
        continue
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
      const text = (data.choices?.[0]?.message?.content ?? '').trim()
      if (!text) {
        console.log('::warning::the eyes model gave an empty reply. No note is written.')
        lastError = 'empty reply'
        continue
      }
      const json = takeJson(text)
      if (!json) {
        console.log(`::warning::the eyes model did not answer in JSON. No note is written. tail: ${text.slice(-200).replace(/\s+/g, ' ')}`)
        lastError = 'bad reply'
        continue
      }
      // Every line of the note is the eyes model's own, made honest: a picture
      // that does not read can never be called good.
      const note = honestNote(json, subject)
      if (!note) {
        console.log('::warning::the eyes model left a field empty. No note is written.')
        lastError = 'bad reply'
        continue
      }
      return { note, error: null, tokens, ms: Date.now() - started, model, status: res.status, judge: 'nvidia' }
    } catch (err) {
      const why = err instanceof Error ? err.message : String(err)
      console.log(`::warning::the picture call failed on ${model}: ${why}.`)
      lastError = plainJudgeReason(err)
      lastStatus = null
    }
  }
  }

  // NVIDIA gave no note: ask Google's Gemini judge once with the same prompt.
  // One call only, no retry loop. A line of the person's stops every call.
  if (googleKey && !lineStopped() && lastError !== 'dropped for a line') {
    const model = MODEL_GEMINI_VISION
    lastModel = model
    lastError = 'empty reply'
    const body = {
      contents: [
        {
          parts: [
            { text: `${system}\n\n${user}` },
            { inline_data: { mime_type: 'image/png', data: png.toString('base64') } },
          ],
        },
      ],
      generationConfig: { temperature: 0.6, maxOutputTokens: 1200 },
    }
    try {
      const res = await fetch(GEMINI_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-goog-api-key': googleKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45_000),
      })
      lastStatus = res.status
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 240)
        console.log(`::warning::${model} answered ${res.status} on the picture (Google fallback). ${detail}`)
        lastError = `http ${res.status}`
      } else {
        let data: {
          candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[]
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number }
        }
        try {
          data = (await res.json()) as typeof data
        } catch {
          console.log(`::warning::${model} answered with no readable JSON (Google fallback). No note is written.`)
          data = {}
          lastError = 'bad reply'
        }
        if (!lastError || lastError === 'empty reply') {
          const tokens = {
            in: Number(data.usageMetadata?.promptTokenCount ?? 0),
            out: Number(data.usageMetadata?.candidatesTokenCount ?? 0),
          }
          console.log(
            `tokens: ${model} in ${tokens.in}, out ${tokens.out}, total ${Number(
              data.usageMetadata?.totalTokenCount ?? tokens.in + tokens.out,
            )}, room 1200, finish ${data.candidates?.[0]?.finishReason ?? '?'} (Google fallback)`,
          )
          const text = (data.candidates?.[0]?.content?.parts ?? [])
            .map((p) => (typeof p?.text === 'string' ? p.text : ''))
            .join('')
            .trim()
          if (!text) {
            console.log('::warning::the Google eyes model gave an empty reply. No note is written.')
            lastError = 'empty reply'
          } else {
            const json = takeJson(text)
            if (!json) {
              console.log(`::warning::the Google eyes model did not answer in JSON. No note is written. tail: ${text.slice(-200).replace(/\s+/g, ' ')}`)
              lastError = 'bad reply'
            } else {
              const note = honestNote(json, subject)
              if (!note) {
                console.log('::warning::the Google eyes model left a field empty. No note is written.')
                lastError = 'bad reply'
              } else {
                return { note, error: null, tokens, ms: Date.now() - started, model, status: res.status, judge: 'google-fallback' }
              }
            }
          }
        }
      }
    } catch (err) {
      const why = err instanceof Error ? err.message : String(err)
      console.log(`::warning::the picture call failed on ${model} (Google fallback): ${why}.`)
      lastError = plainJudgeReason(err)
      lastStatus = null
    }
  }

  const reason = plainJudgeReason(lastError)
  console.log(`::warning::no eyes model gave a note (${reason}). No note is written.`)
  return { note: null, error: reason, tokens: { in: 0, out: 0 }, ms: Date.now() - started, model: lastModel, status: lastStatus, judge: null }
}

export type BlindGuessResult = {
  /** the three words the eyes guessed, with no title and no context */
  guess: string
  error: string | null
  tokens: { in: number; out: number }
  ms: number
  model?: string | null
  status?: number | null
  judge?: JudgeName | null
}

/** Keep a blind answer to three plain words, never a sentence. */
export function cleanBlindGuess(raw: unknown): string {
  let text = String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return ''
  text = text
    .replace(/^(?:it|this|that) (?:is|looks like|shows) (?:a |an |the )?/, '')
    .replace(/^(?:a |an |the )?(?:picture|drawing|image|photo|painting|sketch) (?:of )?(?:a |an |the )?/, '')
    .replace(/^(?:a |an |the )/, '')
    .trim()
  const words = text.split(' ').filter(Boolean).slice(0, 3)
  return words.join(' ').slice(0, 60)
}

const BLIND_SYSTEM =
  'You are looking at a childlike crayon picture. You have no title, no subject label and no caption. Answer with exactly three plain lowercase words for what the picture is of. Do not write a sentence, do not add punctuation, and do not explain.'
const BLIND_USER = 'What is this a picture of? Answer with three words.'

/**
 * The blind name check: send only the picture to the vision judge, with no
 * title and no context, and ask what it is a picture of in three words.
 * NVIDIA is asked first; Google Gemini is the fallback, exactly as the critic.
 */
export async function blindGuess(png: Buffer): Promise<BlindGuessResult> {
  const key = process.env.NVIDIA_API_KEY?.trim()
  const googleKey = process.env.GOOGLE_GEMINI_API_KEY?.trim()
  const started = Date.now()
  if (!key && !googleKey)
    return { guess: '', error: 'no key', tokens: { in: 0, out: 0 }, ms: 0, model: null, status: null, judge: null }
  const models = [...new Set([MODEL_VISION, MODEL_VISION_FALLBACK].filter(Boolean))]
  let lastError = 'empty reply'
  let lastStatus: number | null = null
  let lastModel: string | null = null
  for (const model of models) {
    if (!key) break
    lastModel = model
    const body = {
      model,
      messages: [
        { role: 'system', content: BLIND_SYSTEM },
        {
          role: 'user',
          content: [
            { type: 'text', text: BLIND_USER },
            { type: 'image_url', image_url: { url: `data:image/png;base64,${png.toString('base64')}` } },
          ],
        },
      ],
      temperature: 0.2,
      max_tokens: 30,
      stream: false,
      reasoning_effort: 'none',
      chat_template_kwargs: { enable_thinking: false },
    }
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      })
      if (!res.ok) {
        lastStatus = res.status
        lastError = `http ${res.status}`
        continue
      }
      lastStatus = res.status
      let data: {
        choices?: { message?: { content?: string | null } }[]
        usage?: { prompt_tokens?: number; completion_tokens?: number }
      }
      try {
        data = (await res.json()) as typeof data
      } catch {
        lastError = 'bad reply'
        continue
      }
      const tokens = {
        in: Number(data.usage?.prompt_tokens ?? 0),
        out: Number(data.usage?.completion_tokens ?? 0),
      }
      const text = (data.choices?.[0]?.message?.content ?? '').trim()
      const guess = cleanBlindGuess(text)
      if (!guess) {
        lastError = 'empty reply'
        continue
      }
      return { guess, error: null, tokens, ms: Date.now() - started, model, status: res.status, judge: 'nvidia' }
    } catch (err) {
      const why = err instanceof Error ? err.message : String(err)
      console.log(`::warning::the blind guess failed on ${model}: ${why}.`)
      lastError = plainJudgeReason(err)
      lastStatus = null
    }
  }
  if (googleKey && !lineStopped() && lastError !== 'dropped for a line') {
    const model = MODEL_GEMINI_VISION
    lastModel = model
    const body = {
      contents: [
        {
          parts: [
            { text: `${BLIND_SYSTEM}\n\n${BLIND_USER}` },
            { inline_data: { mime_type: 'image/png', data: png.toString('base64') } },
          ],
        },
      ],
      generationConfig: { temperature: 0.2, maxOutputTokens: 30 },
    }
    try {
      const res = await fetch(GEMINI_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'x-goog-api-key': googleKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      })
      lastStatus = res.status
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[]
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number }
        }
        const text = (data.candidates?.[0]?.content?.parts ?? [])
          .map((part) => (typeof part?.text === 'string' ? part.text : ''))
          .join('')
          .trim()
        const guess = cleanBlindGuess(text)
        if (guess) {
          return {
            guess,
            error: null,
            tokens: {
              in: Number(data.usageMetadata?.promptTokenCount ?? 0),
              out: Number(data.usageMetadata?.candidatesTokenCount ?? 0),
            },
            ms: Date.now() - started,
            model,
            status: res.status,
            judge: 'google-fallback',
          }
        }
      } else {
        lastError = `http ${res.status}`
      }
    } catch (err) {
      lastError = plainJudgeReason(err)
      lastStatus = null
    }
  }
  return {
    guess: '',
    error: plainJudgeReason(lastError),
    tokens: { in: 0, out: 0 },
    ms: Date.now() - started,
    model: lastModel,
    status: lastStatus,
    judge: null,
  }
}

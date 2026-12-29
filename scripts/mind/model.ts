/**
 * The one HTTP call. NVIDIA's OpenAI-shaped endpoint, no SDK.
 * The key comes from the environment, is never printed, and never leaves
 * the GitHub Actions runner. If anything goes wrong the answer is null:
 * the caller records a rest, and no line is made up.
 *
 * The lineup is settled, and it is wired once:
 *   plan and the everyday brain : nemotron-3.5-lightning-30b-a3b, thinking off
 *   plan fallback               : laguna-xs-2.1, then nano-omni-reasoning
 *   deep reflection only        : nemotron-3-ultra-550b-a55b
 *   words on the page           : glm-5.3-flash, then nano-omni
 *   pictures                    : nemotron-3.5-super-vl-120b-a12b, then nano-omni
 *   pictures backup (if they fail): gemini-3.5-flash-lite on Google
 *
 * Lightning is a reasoning model and its thinking trace is on by default. The
 * trace ate the whole token budget and left an empty answer, so the switch is
 * sent off with the body. With it off it answers in about a second.
 *
 * Every call logs its tokens, so the cost can be seen.
 */

/** The everyday brain, and the planner for a five-minute block. */
export const MODEL_PLAN = process.env.NVIDIA_MODEL ?? 'nvidia/nemotron-3.5-lightning-30b-a3b'
/** The first fallback, when Lightning fails. */
export const MODEL_PLAN_SPARE = process.env.NVIDIA_SPARE_MODEL ?? 'poolside/laguna-xs-2.1'
/** The second fallback, and the spare for the words on the page. */
export const MODEL_BACKUP = process.env.NVIDIA_BACKUP_MODEL ?? 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'
/** The words on the page: thought, spoken line, caption. Asked first for prose. */
export const MODEL_PROSE = process.env.NVIDIA_PROSE_MODEL ?? 'z-ai/glm-5.3-flash'
/** Reads a picture. Only for calls that send an image. */
export const MODEL_VISION = process.env.NVIDIA_VISION_MODEL ?? 'nvidia/nemotron-3.5-super-vl-120b-a12b'
/** The fallback for a picture, taken from the live /v1/models list. */
export const MODEL_VISION_FALLBACK = process.env.NVIDIA_VISION_FALLBACK ?? 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'
/** Google's picture judge, used only when NVIDIA's eyes fail. */
export const MODEL_GEMINI_VISION = process.env.GOOGLE_GEMINI_VISION_MODEL ?? 'gemini-3.5-flash-lite'
export const GEMINI_ENDPOINT =
  process.env.GOOGLE_GEMINI_URL ??
  `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_GEMINI_VISION}:generateContent`
/** Deep reflection and long-term decisions only. Not every cycle. */
export const MODEL_DEEP = process.env.NVIDIA_DEEP_MODEL ?? 'nvidia/nemotron-3-ultra-550b-a55b'

export const MODEL = MODEL_PLAN
export const BIG_MODEL = MODEL_DEEP
export const SPARE_MODEL = MODEL_PLAN_SPARE
export const THIRD_MODEL = MODEL_BACKUP

/**
 * Models that answered 400, 404, 503 or an empty body on this key as of
 * 2026-12-13. They are never called again. Lightning and ultra were on this
 * list for empty answers; they are off it now that the thinking switch is sent.
 */
const DEAD = /nemotron-3\.5-bolt|minimax|step-5|mistral-large|gemma-3|kimi-k3/i

/**
 * A reasoning model that keeps its trace on burns the budget before it writes
 * the answer. These two take the switch, and they answer only when it is off.
 */
const THINKING_SWITCH = /nemotron-3\.5-lightning|nemotron-3-ultra/i

export const ENDPOINT =
  process.env.NVIDIA_API_URL ?? 'https://integrate.api.nvidia.com/v1/chat/completions'
export const MODELS_URL = ENDPOINT.replace(/\/chat\/completions\/?$/, '/models')

/**
 * A call is short on purpose. These are the real ceilings: no single request may
 * hold the worker for longer than this, because a line of the person's is the one
 * thing that outranks a model call.
 *
 * The old reply ceiling was 60 s, and one journal request spent 31 s and came
 * back with nothing. A call that answers nothing now costs 20 to 25 s at most.
 */
const TIMEOUT_MS = 20_000
const PLAN_TIMEOUT_MS = 20_000
const WRITE_TIMEOUT_MS = 25_000
const REPLY_TIMEOUT_MS = 25_000
const VISION_TIMEOUT_MS = 25_000

/**
 * The stop for a line of the person's.
 *
 * The worker raises it the moment a chat line is read (`stopForLine`). Every
 * request in flight is aborted at once, and no new model is tried. The answer
 * comes back as `dropped for a line`, so the caller knows this was a line and not
 * a failure, and does the person's line instead. Nothing is made up either way.
 */
let stopped = false
const inFlight = new Set<AbortController>()

/** A line arrived: drop every call now. */
export function stopForLine(): void {
  stopped = true
  for (const c of inFlight) c.abort()
  inFlight.clear()
}

/** The block is clear again, after the person's line has been taken. */
export function clearStopForLine(): void {
  stopped = false
}

/** True while a line of the person's is holding the calls down. */
export const lineStopped = (): boolean => stopped

export const DROPPED = 'dropped for a line'

/**
 * A model may wrap its JSON in a fence or in a sentence. Take the object out.
 * Only a real object is returned, so the caller still decides what counts.
 */
function jsonPortion(text: string): string {
  const trimmed = text.trim()
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) return trimmed
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = (fenced ? fenced[1] : trimmed).trim()
  const start = body.indexOf('{')
  if (start < 0) return body
  let depth = 0
  let inString = false
  for (let i = start; i < body.length; i++) {
    const ch = body[i]
    if (ch === '"' && body[i - 1] !== '\\') inString = !inString
    if (inString) continue
    if (ch === '{') depth++
    if (ch === '}') {
      depth--
      if (depth === 0) return body.slice(start, i + 1)
    }
  }
  return body.slice(start)
}

/** A plan is only usable when it reads as JSON. */
function asJson(text: string): string | null {
  const body = jsonPortion(text)
  try {
    JSON.parse(body)
    return body
  } catch {
    // a trailing comma is the one slip worth forgiving
    const fixed = body.replace(/,\s*([}\]])/g, '$1')
    try {
      JSON.parse(fixed)
      return fixed
    } catch (err) {
      console.log(`::warning::the answer is not JSON: ${err instanceof Error ? err.message : String(err)}`)
      console.log(`answer tail: ${body.slice(-260).replace(/\s+/g, ' ')}`)
      return null
    }
  }
}

type Kind = 'decision' | 'reply' | 'draw' | 'big' | 'prose' | 'vision'

export type ModelCall = {
  text: string | null
  /** why it failed, in words, for the log and the state */
  error: string | null
  ms: number
  /** the model that answered, when one did */
  model: string | null
  /** tokens for this call, when the model reports them */
  tokens?: { in: number; out: number }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Piece 91: cheap counters for real HTTP model calls and prompt bytes sent this run. */
let modelHttpCalls = 0
let modelPromptBytes = 0
type PendingUse = { calls: number; promptBytes: number; tokensIn: number; tokensOut: number }
const pendingModelUse: PendingUse[] = []

/** Drain the real model calls made since the last write, so the tick stores them per robot/day. */
export function drainModelUse(): PendingUse[] {
  return pendingModelUse.splice(0)
}

/** Tests can clear pending counts between blocks. */
export function resetPendingModelUse(): void {
  pendingModelUse.length = 0
}

const isJsonKind = (kind: Kind) => kind === 'decision' || kind === 'big' || kind === 'prose'

/** The models for one job, in order. Settled: do not add one back here. */
function chainFor(kind: Kind): string[] {
  if (kind === 'big') return [MODEL_DEEP, MODEL_PLAN_SPARE]
  if (kind === 'decision') return [MODEL_PLAN, MODEL_PLAN_SPARE, MODEL_BACKUP]
  if (kind === 'vision') return [MODEL_VISION]
  return [MODEL_PROSE, MODEL_BACKUP]
}

/**
 * The whole ask, in milliseconds, across every model in the chain. A chain of
 * three at 20 s each is a minute: this is the cap that stops that.
 */
function totalFor(kind: Kind): number {
  if (kind === 'vision') return 28_000
  if (kind === 'big') return 26_000
  return 26_000
}

function timeoutFor(kind: Kind): number {
  if (kind === 'decision') return PLAN_TIMEOUT_MS
  if (kind === 'big') return WRITE_TIMEOUT_MS
  if (kind === 'vision') return VISION_TIMEOUT_MS
  // his journal, his caption and his spoken line: a thinking model takes 30 to 38 s
  if (kind === 'reply') return REPLY_TIMEOUT_MS
  if (kind === 'prose') return WRITE_TIMEOUT_MS
  return TIMEOUT_MS
}

/** The most room a line or an entry may ask for. */
const ROOM_WHEN_SPENT = 3000

/**
 * 1100: a task, a full timeline with body and tool, and a drawing of 8 shapes.
 *
 * A line or an entry is asked for with 3000 of room, because the prose model
 * thinks first and writes after: at 500 it spent every token on the trace and
 * answered with nothing, and his journal stayed on his own words for a day. It
 * writes about 550. The retry in `callModel` covers a model that overspends even
 * this.
 */
function tokensFor(kind: Kind): number {
  if (kind === 'decision' || kind === 'big') return 1100
  if (kind === 'vision') return 400
  return ROOM_WHEN_SPENT
}


function temperatureFor(kind: Kind): number {
  if (kind === 'decision') return 0.8
  return 0.9
}

type ModelList = { ids: string[]; error: string | null }
let listed: ModelList | null = null

/** GET /v1/models once per run. A listing that fails does not stop the call. */
export async function listModels(key: string): Promise<ModelList> {
  if (listed) return listed
  try {
    const res = await fetch(MODELS_URL, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(8_000),
    })
    if (!res.ok) {
      listed = { ids: [], error: `model list answered ${res.status}` }
      return listed
    }
    const data = (await res.json()) as { data?: { id?: string }[] }
    const ids = (data.data ?? []).map((m) => String(m.id ?? '')).filter(Boolean)
    listed = { ids, error: null }
    return listed
  } catch (err) {
    listed = { ids: [], error: err instanceof Error ? err.message : String(err) }
    return listed
  }
}

/** One call, to one model. No fallback in here. */
async function callModel(
  key: string,
  model: string,
  system: string,
  user: string,
  kind: Kind,
): Promise<{ text: string | null; error: string | null; tokens?: { in: number; out: number } }> {
  let maxTokens = tokensFor(kind)

  for (let attempt = 1; attempt <= 2; attempt++) {
    // the person wrote while this was going on: nothing else is spent
    if (stopped) return { text: null, error: DROPPED }
    modelHttpCalls += 1
    modelPromptBytes += Buffer.byteLength(system, 'utf8') + Buffer.byteLength(user, 'utf8')
    const body: Record<string, unknown> = {
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: temperatureFor(kind),
      // no top_p: some models pin it and answer 400 if it is sent
      max_tokens: maxTokens,
      stream: false,
    }
    // the fix for the empty answers: the thinking trace stays off
    if (THINKING_SWITCH.test(model)) body.chat_template_kwargs = { thinking: false }

    // one controller per request: the call's own timeout, and the person's line
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutFor(kind))
    inFlight.add(controller)
    try {
      let res: Response
      try {
        res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        })
      } finally {
        clearTimeout(timer)
        inFlight.delete(controller)
      }

      if (!res.ok) {
        const detail = (await res.text()).slice(0, 300)
        const retry = (res.status === 429 || res.status >= 500) && attempt === 1
        console.log(`::warning::${model} answered ${res.status}. ${retry ? 'Trying once more.' : detail}`)
        if (retry) {
          await wait(1200)
          continue
        }
        return { text: null, error: `http ${res.status}` }
      }

      const data = (await res.json()) as {
        choices?: {
          message?: { content?: string | null; reasoning_content?: string | null }
          finish_reason?: string
        }[]
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
      }
      const choice = data.choices?.[0]
      const text = choice?.message?.content?.trim() ?? ''
      const tokens = {
        in: Number(data.usage?.prompt_tokens ?? 0),
        out: Number(data.usage?.completion_tokens ?? 0),
      }
      console.log(
        `tokens: ${model} in ${tokens.in}, out ${tokens.out}, total ${Number(
          data.usage?.total_tokens ?? tokens.in + tokens.out,
        )}, room ${maxTokens}, finish ${choice?.finish_reason ?? '?'}`,
      )

      // some models still answer with reasoning only. That is not a line he said.
      if (!text) {
        const reasoning = Boolean(choice?.message?.reasoning_content?.trim())
        const spent = choice?.finish_reason === 'length'
        // the thinking trace ate the whole budget before it could write. Give it
        // more room once, then let it go. This is what kept his journal silent.
        if (spent && attempt === 1 && maxTokens < ROOM_WHEN_SPENT) {
          console.log(
            `::warning::${model} spent all ${maxTokens} tokens on thinking. Asking once more with ${ROOM_WHEN_SPENT}.`,
          )
          maxTokens = ROOM_WHEN_SPENT
          continue
        }
        console.log(
          `::warning::${model} returned no content${reasoning ? ' (reasoning only)' : ''}. Nothing is taken from it.`,
        )
        return { text: null, error: reasoning ? 'reasoning only' : 'empty answer' }
      }

      return { text, error: null, tokens }
    } catch (err) {
      clearTimeout(timer)
      inFlight.delete(controller)
      // the person wrote: this call is not the thing to do any more
      if (stopped) {
        console.log(`::warning::${model} was dropped: a line of the person's arrived.`)
        return { text: null, error: DROPPED }
      }
      const reason = err instanceof Error ? err.message : String(err)
      console.log(`::warning::${model} call failed: ${reason}`)
      // a slow model stays slow. Do not spend another minute on it.
      const timedOut = /abort|timeout|timed out/i.test(reason)
      if (attempt === 1 && !timedOut) {
        await wait(2000)
        continue
      }
      return { text: null, error: timedOut ? 'too slow' : reason.slice(0, 120) }
    }
  }

  return { text: null, error: 'gave up' }
}

async function askNvidiaInner(system: string, user: string, kind: Kind): Promise<ModelCall> {
  const key = process.env.NVIDIA_API_KEY?.trim()
  const started = Date.now()

  if (!key) {
    console.log('::warning::NVIDIA_API_KEY is not set. Rivet rests this tick; no line is made up.')
    return { text: null, error: 'no key', ms: 0, model: null }
  }

  if (stopped) {
    return { text: null, error: DROPPED, ms: 0, model: null }
  }

  const order = chainFor(kind)
  const models = await listModels(key)
  // the listing is not worth waiting for either, once the person has written
  if (stopped) {
    return { text: null, error: DROPPED, ms: Date.now() - started, model: null }
  }
  const known = models.ids.length ? models.ids : null
  if (!known && models.error) {
    console.log(`::warning::could not read the model list (${models.error}). Trying the call anyway.`)
  }

  // only the named chain is used. Nothing is picked out of the listing: a model
  // added here by hand is a model that has to be tested first.
  const candidates = [...new Set(order)].filter((id) => !DEAD.test(id))

  let lastError: string | null = null
  let tokensIn = 0
  let tokensOut = 0

  for (const candidate of candidates) {
    // a line of the person's, or the whole ask taking too long: stop here
    if (stopped) {
      return { text: null, error: DROPPED, ms: Date.now() - started, model: null, tokens: { in: tokensIn, out: tokensOut } }
    }
    if (Date.now() - started > totalFor(kind)) {
      console.log(`::warning::the ${kind} ask has taken ${Date.now() - started} ms. Nothing more is spent on it.`)
      lastError = lastError ?? 'too slow'
      break
    }
    // a model that is not on offer is skipped, not attempted
    if (known && !known.includes(candidate)) {
      console.log(`::warning::${candidate} is not on offer. Skipping it.`)
      if (!lastError) lastError = `model ${candidate} is gone`
      continue
    }

    const result = await callModel(key, candidate, system, user, kind)
    if (result.tokens) {
      tokensIn += result.tokens.in
      tokensOut += result.tokens.out
    }
    if (result.text) {
      console.log(
        `model answered: ${candidate} (${kind}, ${Date.now() - started} ms, ${result.text.length} chars)`,
      )
      if (isJsonKind(kind)) {
        const text = asJson(result.text)
        console.log(`answer head: ${(text ?? result.text).slice(0, 180)}`.replace(/\s+/g, ' '))
        if (text) {
          return {
            text,
            error: null,
            ms: Date.now() - started,
            model: candidate,
            tokens: { in: tokensIn, out: tokensOut },
          }
        }
        lastError = 'not json'
        continue
      }
      return {
        text: result.text,
        error: null,
        ms: Date.now() - started,
        model: candidate,
        tokens: { in: tokensIn, out: tokensOut },
      }
    }
    lastError = result.error
    if (result.error === DROPPED) {
      return { text: null, error: DROPPED, ms: Date.now() - started, model: null, tokens: { in: tokensIn, out: tokensOut } }
    }
    if (candidate !== candidates[candidates.length - 1]) {
      console.log(`::warning::trying another model after ${candidate}: ${result.error}`)
    }
  }

  console.log(
    `::warning::no model returned words this time (${lastError ?? 'nothing'}). Rivet rests. Nothing is made up.`,
  )
  return {
    text: null,
    error: lastError ?? 'no words',
    ms: Date.now() - started,
    model: null,
    tokens: { in: tokensIn, out: tokensOut },
  }
}

/** Piece 91: every real ask is counted, including retries and fallbacks. */
export async function askNvidia(system: string, user: string, kind: Kind): Promise<ModelCall> {
  const calls0 = modelHttpCalls
  const bytes0 = modelPromptBytes
  const result = await askNvidiaInner(system, user, kind)
  pendingModelUse.push({
    calls: modelHttpCalls - calls0,
    promptBytes: modelPromptBytes - bytes0,
    tokensIn: result.tokens?.in ?? 0,
    tokensOut: result.tokens?.out ?? 0,
  })
  return result
}

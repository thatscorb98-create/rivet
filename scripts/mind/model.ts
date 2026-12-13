/**
 * The one HTTP call. NVIDIA's OpenAI-shaped endpoint, no SDK.
 * The key comes from the environment, is never printed, and never leaves
 * the GitHub Actions runner. If anything goes wrong the answer is null:
 * the caller records a rest, and no line is made up.
 *
 * Planning and writing are two jobs with two chains. The planner answers fast
 * and is asked first; the writer is slow and careful and is asked last for a
 * plan, so it can never hold a block up. The model that reads a picture is in
 * neither chain.
 *
 * A model that answers with reasoning only is not an answer. When that
 * happens, one more model is asked before the tick is allowed to rest, and the
 * log always says which model spoke.
 */

/** The planner: fast, clean JSON, no thinking trace. */
export const MODEL_PLAN = process.env.NVIDIA_MODEL ?? 'poolside/laguna-xs-2.1'
/** The plan spare, when the fast one refuses. */
export const MODEL_PLAN_SPARE = process.env.NVIDIA_SPARE_MODEL ?? 'thinkingmachines/inkling-2-mini'
/** The writer: the best lines, the slowest answer. Never asked first for a plan. */
export const MODEL_PROSE = process.env.NVIDIA_PROSE_MODEL ?? 'z-ai/glm-5.3-flash'
/** The spare for both jobs, after the two above. */
export const MODEL_BACKUP = process.env.NVIDIA_BACKUP_MODEL ?? 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'
/** Reads a picture or a screenshot. Kept out of the plan chain. */
export const MODEL_VISION = process.env.NVIDIA_VISION_MODEL ?? 'nvidia/nemotron-3.5-super-vl-120b-a12b'

/** The first model of the plan chain, for the log and the day-one tick. */
export const MODEL = MODEL_PLAN
/** The strong one for the day he sets. Same chain: the fast planner leads. */
export const BIG_MODEL = MODEL_PLAN
export const SPARE_MODEL = MODEL_PLAN_SPARE
export const THIRD_MODEL = MODEL_PROSE

/**
 * Models that answer 400, 404 or 503 on this key as of 2026-12-13, or that
 * answer with an empty body. They are never called again. The list is in the
 * log and in NOTES.md so it does not get re-broken.
 */
const DEAD =
  /nemotron-3\.5-bolt|nemotron-3\.5-lightning|nemotron-3-ultra|minimax|step-5|mistral-large|gemma-3|kimi-k3/i

export const ENDPOINT =
  process.env.NVIDIA_API_URL ?? 'https://integrate.api.nvidia.com/v1/chat/completions'
export const MODELS_URL = ENDPOINT.replace(/\/chat\/completions\/?$/, '/models')

/**
 * Short on purpose. A block is five minutes and the person is watching: it is
 * better to carry on with the block he has than to wait on a slow answer. A
 * plan and a set of lines get more room, because a thinking model needs it and
 * the tick runs on its own, with no one waiting on the page.
 */
const TIMEOUT_MS = 20_000
const PLAN_TIMEOUT_MS = 45_000
const WRITE_TIMEOUT_MS = 45_000
const VISION_TIMEOUT_MS = 30_000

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

/**
 * A plan is only usable when it reads as JSON. The answer is checked here so a
 * half-written object is never handed on, and the next model gets a turn.
 */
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
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const isJsonKind = (kind: Kind) => kind === 'decision' || kind === 'big' || kind === 'prose'

/** The models for one job, in order. The writer is last for a plan, first for a line. */
function chainFor(kind: Kind): string[] {
  if (kind === 'decision' || kind === 'big') {
    return [MODEL_PLAN, MODEL_PLAN_SPARE, MODEL_PROSE, MODEL_BACKUP]
  }
  if (kind === 'vision') return [MODEL_VISION, MODEL_PROSE]
  return [MODEL_PROSE, MODEL_BACKUP]
}

function timeoutFor(kind: Kind): number {
  if (kind === 'decision' || kind === 'big') return PLAN_TIMEOUT_MS
  if (kind === 'vision') return VISION_TIMEOUT_MS
  if (kind === 'prose') return WRITE_TIMEOUT_MS
  return TIMEOUT_MS
}

type ModelList = { ids: string[]; error: string | null }
let listed: ModelList | null = null

/** GET /v1/models once per run. A listing that fails does not stop the call. */
export async function listModels(key: string): Promise<ModelList> {
  if (listed) return listed
  try {
    const res = await fetch(MODELS_URL, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15_000),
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
  kind: Exclude<Kind, 'big'>,
): Promise<{ text: string | null; error: string | null }> {
  let maxTokens =
    kind === 'decision'
      ? 2400
      : kind === 'draw' || kind === 'prose' || kind === 'vision'
        ? 400
        : 260

  for (let attempt = 1; attempt <= 2; attempt++) {
    const body = {
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: kind === 'draw' ? 0.8 : kind === 'decision' ? 0.85 : 0.9,
      // no top_p: some models pin it and answer 400 if it is sent
      max_tokens: maxTokens,
      stream: false,
    }

    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutFor(kind)),
      })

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
      }
      const choice = data.choices?.[0]
      const text = choice?.message?.content?.trim() ?? ''

      // some models answer with reasoning only. That is not a line he said.
      if (!text) {
        const reasoning = Boolean(choice?.message?.reasoning_content?.trim())
        // a reasoning model spent the whole budget thinking. Give it room.
        if (reasoning && attempt === 1) {
          console.log(`::warning::${model} reasoned but gave no answer. Asking again with more room.`)
          maxTokens = Math.min(maxTokens * 3, 3600)
          continue
        }
        console.log(
          `::warning::${model} returned no content${reasoning ? ' (reasoning only)' : ''}. Nothing is taken from it.`,
        )
        return { text: null, error: reasoning ? 'reasoning only' : 'empty answer' }
      }

      return { text, error: null }
    } catch (err) {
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

export async function askNvidia(system: string, user: string, kind: Kind): Promise<ModelCall> {
  const key = process.env.NVIDIA_API_KEY?.trim()
  const started = Date.now()

  if (!key) {
    console.log('::warning::NVIDIA_API_KEY is not set. Rivet rests this tick; no line is made up.')
    return { text: null, error: 'no key', ms: 0, model: null }
  }

  const order = chainFor(kind)
  const models = await listModels(key)
  const known = models.ids.length ? models.ids : null
  if (!known && models.error) {
    console.log(`::warning::could not read the model list (${models.error}). Trying the call anyway.`)
  }

  // if every named model refuses, more are tried, but only instruction-tuned
  // chat models: the listing also offers code, vision and lab models that cannot
  // answer a decision at all, and a few that this account cannot reach.
  const BAD =
    /gemma|minimax|starcoder|gliner|embed|rerank|vision|ocr|whisper|parakeet|canary|riva|translate|guard|safety|pii|classif|deplot|kosmos|fuyu|esm2|molmim|diffdock|nvclip|neva|sana|nemoretriever|cosmos|-vl/i
  const PREF = [
    /laguna/i,
    /inkling/i,
    /nano-omni/i,
    /glm/i,
    /llama-3\.3-70b/i,
    /llama-4|llama-3\.1-405b/i,
    /deepseek/i,
    /qwen/i,
    /phi-4|phi-3/i,
  ]
  const rank = (id: string) => {
    const at = PREF.findIndex((r) => r.test(id))
    return at < 0 ? 99 : at
  }
  const candidates = [...new Set(order)].filter((id) => !DEAD.test(id))
  if (known) {
    const pool = known
      .filter(
        (id) =>
          !candidates.includes(id) &&
          id !== MODEL_VISION &&
          !DEAD.test(id) &&
          !BAD.test(id) &&
          /instruct|chat/i.test(id),
      )
      .sort((a, b) => rank(a) - rank(b))
    for (const id of pool) {
      candidates.push(id)
      if (candidates.length >= order.length + 4) break
    }
  }

  let lastError: string | null = null
  let tried = 0

  for (const candidate of candidates) {
    if (tried >= 6) break

    // a model that is not on offer is skipped, not attempted
    if (known && !known.includes(candidate)) {
      console.log(`::warning::${candidate} is not on offer. Skipping it.`)
      if (!lastError) lastError = `model ${candidate} is gone`
      continue
    }

    tried++
    const result = await callModel(key, candidate, system, user, kind === 'big' ? 'decision' : kind)
    if (result.text) {
      console.log(`model answered: ${candidate} (${kind}, ${Date.now() - started} ms, ${result.text.length} chars)`)
      // a plan and a set of lines must be JSON: take the object out of any fence
      if (isJsonKind(kind)) {
        const text = asJson(result.text)
        console.log(`answer head: ${text ? text.slice(0, 180) : result.text.slice(0, 180)}`.replace(/\s+/g, ' '))
        if (text) return { text, error: null, ms: Date.now() - started, model: candidate }
        lastError = 'not json'
        continue
      }
      return { text: result.text, error: null, ms: Date.now() - started, model: candidate }
    }
    lastError = result.error
    if (candidate !== candidates[candidates.length - 1]) {
      console.log(`::warning::trying another model after ${candidate}: ${result.error}`)
    }
  }

  console.log(
    `::warning::no model returned words this time (${lastError ?? 'nothing'}). Rivet rests. Nothing is made up.`,
  )
  return { text: null, error: lastError ?? 'no words', ms: Date.now() - started, model: null }
}

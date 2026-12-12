/**
 * The one HTTP call. NVIDIA's OpenAI-shaped endpoint, no SDK.
 * The key comes from the environment, is never printed, and never leaves
 * the GitHub Actions runner. If anything goes wrong the answer is null:
 * the caller records a rest, and no line is made up.
 *
 * Before asking, the model list is read once, so a model that has been retired
 * is a clear error and not a mystery.
 */

export const MODEL = process.env.NVIDIA_MODEL ?? 'nvidia/nemotron-3.5-bolt-e4b'
/** The strong one. Used once a day, for the plan he sets for the day. Never for a tick. */
export const BIG_MODEL = process.env.NVIDIA_BIG_MODEL ?? 'nvidia/nemotron-3-ultra-550b-a55b'
export const ENDPOINT =
  process.env.NVIDIA_API_URL ?? 'https://integrate.api.nvidia.com/v1/chat/completions'
export const MODELS_URL = ENDPOINT.replace(/\/chat\/completions\/?$/, '/models')

const TIMEOUT_MS = 45_000

type Kind = 'decision' | 'reply' | 'draw' | 'big'

export type ModelCall = {
  text: string | null
  /** why it failed, in words, for the log and the state */
  error: string | null
  ms: number
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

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

export async function askNvidia(system: string, user: string, kind: Kind): Promise<ModelCall> {
  const key = process.env.NVIDIA_API_KEY?.trim()
  const started = Date.now()
  let model = kind === 'big' ? BIG_MODEL : MODEL

  if (!key) {
    console.log('::warning::NVIDIA_API_KEY is not set. Rivet rests this tick; no line is made up.')
    return { text: null, error: 'no key', ms: 0 }
  }

  // a dead model should say so plainly, before we spend a call on it
  const models = await listModels(key)
  if (models.ids.length) {
    if (!models.ids.includes(model)) {
      // the strong model is a bonus, not a dependency: fall back to the cheap one
      if (kind === 'big') {
        console.log(`::warning::${BIG_MODEL} is not on offer. Using ${MODEL} for this one.`)
        model = MODEL
      } else {
        const near = models.ids.filter((id) => /nemotron|llama|mistral|qwen/i.test(id)).slice(0, 8)
        console.log(`::error::${model} is not on offer any more. Models that answer now: ${near.join(', ')}`)
        return { text: null, error: `model ${model} is gone`, ms: Date.now() - started }
      }
    }
  } else if (models.error) {
    console.log(`::warning::could not read the model list (${models.error}). Trying the call anyway.`)
  }

  const body = {
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    temperature: kind === 'draw' ? 0.8 : kind === 'decision' ? 0.85 : 0.9,
    top_p: 0.9,
    max_tokens: kind === 'big' ? 700 : kind === 'decision' ? 500 : kind === 'draw' ? 400 : 220,
    stream: false,
  }

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })

      if (!res.ok) {
        const detail = (await res.text()).slice(0, 300)
        const retry = (res.status === 429 || res.status >= 500) && attempt === 1
        console.log(`::warning::model answered ${res.status}. ${retry ? 'Trying once more.' : detail}`)
        if (retry) {
          await wait(2500)
          continue
        }
        return { text: null, error: `http ${res.status}`, ms: Date.now() - started }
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
        console.log(
          `::warning::${model} returned no content${reasoning ? ' (reasoning only)' : ''}. Nothing is written from it.`,
        )
        return {
          text: null,
          error: reasoning ? 'reasoning only, no line' : 'empty answer',
          ms: Date.now() - started,
        }
      }

      console.log(`model answered in ${Date.now() - started} ms (${kind}, ${text.length} chars)`)
      return { text, error: null, ms: Date.now() - started }
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err)
      console.log(`::warning::model call failed: ${reason}`)
      if (attempt === 1) {
        await wait(2000)
        continue
      }
      return { text: null, error: reason.slice(0, 120), ms: Date.now() - started }
    }
  }

  return { text: null, error: 'gave up', ms: Date.now() - started }
}

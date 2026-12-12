/**
 * The one HTTP call. NVIDIA's OpenAI-shaped endpoint, no SDK.
 * The key comes from the environment, is never printed, and never leaves
 * the GitHub Actions runner. If anything goes wrong the answer is null:
 * the caller records a rest, and no line is made up.
 */

export const MODEL = process.env.NVIDIA_MODEL ?? 'meta/llama-3.3-70b-instruct'
export const ENDPOINT =
  process.env.NVIDIA_API_URL ?? 'https://integrate.api.nvidia.com/v1/chat/completions'

const TIMEOUT_MS = 45_000

type Kind = 'decision' | 'reply'

export type ModelCall = {
  text: string | null
  /** why it failed, in words, for the log and the state */
  error: string | null
  ms: number
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export async function askNvidia(system: string, user: string, kind: Kind): Promise<ModelCall> {
  const key = process.env.NVIDIA_API_KEY?.trim()
  const started = Date.now()

  if (!key) {
    console.log('::warning::NVIDIA_API_KEY is not set. Rivet rests this tick; no line is made up.')
    return { text: null, error: 'no key', ms: 0 }
  }

  const body = {
    model: MODEL,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    temperature: kind === 'decision' ? 0.85 : 0.9,
    top_p: 0.9,
    max_tokens: kind === 'decision' ? 400 : 220,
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
        choices?: { message?: { content?: string | null } }[]
      }
      const text = data.choices?.[0]?.message?.content?.trim() ?? ''
      if (!text) return { text: null, error: 'empty answer', ms: Date.now() - started }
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

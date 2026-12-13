/**
 * Corbin's answers, read back from the small table the page writes to.
 *
 * The page cannot write his file, so a tap or a yes lands in Supabase. This
 * reads the rows the last block has not seen, applies them to his state, and
 * turns them into lines he will find in his prompt: praise, a refusal, a task
 * of Corbin's own. Nothing here makes anything up.
 */

import type { CreatureState } from '../shared/types'

const URL = 'https://rxvholyrcvdwgatdtlec.supabase.co'
const KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ4dmhvbHlyY3Zkd2dhdGR0bGVjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4OTI2ODEsImV4cCI6MjExMTQ2ODY4MX0.oYyeKUV6_XPHMvrRBrVXpNgOs28e9KuCeIv7AyR6KbU'

export type Signal = { id: number; at: string; kind: string; target: string | null; text: string | null }

export async function readSignals(after: number): Promise<Signal[]> {
  try {
    const res = await fetch(
      `${URL}/rest/v1/rivet_signals?select=id,at,kind,target,text&id=gt.${Math.max(0, after)}&order=id.asc&limit=50`,
      {
        headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(15_000),
      },
    )
    if (!res.ok) return []
    const rows = (await res.json()) as Signal[]
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

const dayOf = (iso: string): number => Math.max(0, Math.round((Date.parse(iso) - Date.parse('2025-12-12T00:00:00Z')) / 86_400_000))

/** Put Corbin's answers into his state, and say them in words he will read. */
export function applySignals(state: CreatureState, signals: Signal[]): string[] {
  const heard: string[] = []
  const board = state.board ?? []
  const requests = state.requests ?? []

  for (const s of signals) {
    state.signalsSeenId = Math.max(state.signalsSeenId ?? 0, s.id)
    const target = s.target ?? ''
    if (s.kind === 'board_read') {
      const line = board.find((b) => b.at === target)
      if (line && !line.read) {
        line.read = true
        heard.push(`The person read your line "${line.text}" (day ${dayOf(line.at)}). He saw it.`)
      }
    } else if (s.kind === 'approve' || s.kind === 'deny') {
      const ask = requests.find((r) => r.id === target)
      if (ask && (ask.answer ?? 'open') === 'open') {
        ask.answer = s.kind === 'approve' ? 'yes' : 'no'
        if (s.kind === 'approve') heard.push(`The person said YES to: "${ask.text}". It is yours to use now.`)
        else heard.push(`The person said no to: "${ask.text}". Do not ask for it again for a week.`)
      }
    } else if (s.kind === 'answer') {
      // his question, answered in the person's own words: not a yes or a no
      const text = (s.text ?? '').trim().slice(0, 240)
      if (text) {
        const ask = requests.find((r) => r.id === target)
        if (ask) {
          ask.note = text
          if ((ask.answer ?? 'open') === 'open') ask.answer = 'answered'
          heard.push(`The person answered your question "${ask.question ?? ask.text}" in his own words: "${text}"`)
        } else heard.push(`The person wrote to you: "${text}"`)
        // his words are in the thread now, kept exactly as they came
        state.thoughtLog = [...(state.thoughtLog ?? []), { at: s.at, text, from: 'person' as const }].slice(-400)
      }
    } else if (s.kind === 'ask' && (s.text ?? '').trim()) {
      const text = (s.text ?? '').trim().slice(0, 200)
      // the person's own words are a job for him, and they are open until he
      // has done it. The next block does it first, or says why it cannot.
      requests.push({
        id: `you-${s.id}`,
        at: s.at,
        text,
        kind: 'change',
        answer: 'open',
        from: 'person',
      })
      heard.push(`The person asked you himself: "${text}". It is waiting, and the next block does it.`)
    }
  }

  // every line he put on his bulletin is kept; the page shows the newest few
  state.board = board
  state.requests = requests.slice(-40)
  state.heard = [...(state.heard ?? []), ...heard].slice(-8)
  return heard
}

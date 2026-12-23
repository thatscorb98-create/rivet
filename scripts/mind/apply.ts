/**
 * The clock and the letters: the two things the tick needs from this file.
 *
 * The old one-call loop lives in the mind files now (`loop.ts`, `step.ts`,
 * `act.ts`), so the house, the rooms, the plan and the world-change code that
 * used to be here are gone. What is left is local time, which every block
 * reads, and the one thing a message from Corbin changes.
 */

import { NEEDS, type CreatureState, type Letter } from '../../shared/types'
import { repairMemoryRow } from '../../shared/voice'

/** His island keeps the owner's clock. Stored times stay UTC; only the reading is local. */
export const TZ = 'America/New_York'

const hourFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const dateFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function localHour(date: Date): number {
  const parts = hourFmt.formatToParts(date)
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
  return Math.round((h + m / 60) * 100) / 100
}

export function localDateKey(date: Date): string {
  const parts = dateFmt.formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, Math.round(n * 1000) / 1000))

/**
 * Answering the owner: the model wrote the line, so it is his. A failed call is
 * not a line.
 *
 * The same call that wrote the line also read it, so `intent` holds what kind of
 * line it is and what to really do about it. A command or a mixed line becomes a
 * job for him at once, with that reading kept beside it: the worker acts on the
 * reading and never pays for a second call to read the same words again.
 */
export function applyReply(
  stateIn: CreatureState,
  message: string,
  reply: string | null,
  now: Date,
  intent?: string | null,
): CreatureState {
  const state: CreatureState = structuredClone(stateIn)
  const at = now.toISOString()
  const letter: Letter = { at, from: 'owner' as const, text: message.slice(0, 400), reply }
  if (intent) letter.intent = intent

  // something happened in the middle of a block, and it is worth knowing why
  if (state.plan && state.plan.outcome === 'running') {
    state.plan.note = 'a message came in the middle of it'
  }

  if (!reply) {
    state.resting = true
    state.memory.push({
      at,
      kind: 'quiet',
      text: repairMemoryRow('someone wrote to him, but the signal was quiet. He did not answer'),
    })
  } else {
    state.resting = false
    state.thought = reply
    state.thoughtAt = at
    state.mood = clamp01(state.mood + 0.04)
    state.energy = clamp01(state.energy - 0.004)
    state.memory.push({ at, kind: 'heard', text: repairMemoryRow(`answered the person: ${reply}`) })
  }

  // a command, or a command with a word, is a real job: it waits for him like a
  // request of the person, and the reading of the line goes with it
  if (intent && /"kind"\s*:\s*"(command|mixed)"/.test(intent)) {
    const already = (state.requests ?? []).some((r) => r.from === 'person' && r.text === message && !r.answer)
    if (!already) {
      state.requests = [
        ...(state.requests ?? []),
        {
          id: `you-${now.getTime()}`,
          at,
          text: message.slice(0, 400),
          kind: 'change',
          answer: 'open',
          from: 'person',
          intent,
        },
      ].slice(-40)
    }
  }

  state.letters = [...state.letters, letter].slice(-8)
  state.memory = state.memory.slice(-12)
  return state
}

/** The page shows these, so the body has to be readable in the JSON too. */
export function needsInWords(state: CreatureState): string {
  return NEEDS.map((n) => `${n} ${Math.round(state.needs[n] * 100)}`).join(', ')
}

import type { CreatureState } from '../../shared/types'
import { retainJournal } from './journal'

/**
 * The gap in his day, in his own words.
 *
 * Corbin's words: a tick must never leave him standing. When the runner queue
 * held every run for an hour, his log stopped and the page read frozen. The next
 * run that starts now looks at the time of his last real act, and when that is
 * more than twenty minutes old it says so plainly - as his own line in his own
 * journal, not as a system message - and then he acts at once.
 */

/** How long a gap is worth saying out loud. */
export const GAP_MINS = 20

type Host = {
  journal?: { at: string; day: number; block: string; text: string }[]
  gap?: { at: string; mins: number }
  lastGapMins?: number
}

/** The time of his last real act, or null when he has not acted yet. */
export function lastActAt(state: CreatureState): string | null {
  const acts = (state.decisions ?? []).filter((d) => d.ok !== false && d.action && d.action !== 'nothing')
  return acts.length ? acts[acts.length - 1].at : null
}

/** The gap now: how many minutes since his last act, and his line about it. */
export function gapOf(state: CreatureState, now: Date): { mins: number; line: string } | null {
  const last = lastActAt(state)
  if (!last) return null
  const t = Date.parse(last)
  if (!Number.isFinite(t)) return null
  const mins = Math.round((now.getTime() - t) / 60_000)
  if (mins < GAP_MINS) return null
  const hours = Math.floor(mins / 60)
  const span = hours >= 1 ? `${hours} hour${hours === 1 ? '' : 's'}` : `${mins} minutes`
  const line =
    mins >= 60
      ? `Nobody came for ${span}. The light moved across the yard and I did not move with it.`
      : `Nothing reached me for ${mins} minutes. I stood where I was and the day went on without me.`
  return { mins, line }
}

/**
 * Say the gap in his journal, once, and remember it.
 *
 * The line is his own, from his own numbers, and it is written before the next
 * act so the page shows why the day has a hole in it.
 */
export function noteGap(state: CreatureState, now: Date): string | null {
  const gap = gapOf(state, now)
  if (!gap) return null
  const host = state as unknown as Host
  // the same line twice is not a thing a person writes
  if ((host.journal ?? []).slice(-1)[0]?.text === gap.line) return null
  const at = now.toISOString()
  host.journal = retainJournal([...(host.journal ?? []), { at, day: state.day, block: 'the gap', text: gap.line }], state)
  state.discoveries = [...(state.discoveries ?? []), { at, text: gap.line, place: state.place }].slice(-20)
  host.gap = { at, mins: gap.mins }
  host.lastGapMins = gap.mins
  return gap.line
}

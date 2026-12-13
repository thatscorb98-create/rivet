import type { CreatureState } from '../../shared/types'

/**
 * The six places the yard really has. The old house had more, and its keys are
 * still in his file: `lamp`, `bunk` and the rest of the manor. Nothing reads
 * them, so they are dropped at the start of a run instead of being carried for
 * ever.
 *
 * This list is the one `manifest.ts` offers, kept here as a plain guard: a key
 * that is not in it was written by a world that no longer exists.
 */
const YARD_PLACES = ['easel', 'desk', 'board', 'seat', 'house', 'middle']

/** The two fields the tally keeps on his file. Older files have neither. */
type Tallied = CreatureState & { actions?: number; actionsAt?: string }

/**
 * The count of the acts he has really taken.
 *
 * No older file carries a total, so one is kept from the first run that has this
 * code. Every decision the loop recorded as `ok` since the last count is added
 * once, and the time of the newest one is kept so nothing is ever added twice.
 * The number only goes up on a record the world confirmed, so it is a count and
 * not a guess. The first count takes the decisions still in his file, which is
 * where his record of them starts.
 */
export function countActs(state: CreatureState): number {
  const held = state as Tallied
  const since = held.actionsAt ? Date.parse(held.actionsAt) : Number.NEGATIVE_INFINITY
  const fresh = (state.decisions ?? []).filter((d) => d.ok && Date.parse(d.at) > since)
  if (fresh.length) {
    held.actions = (held.actions ?? 0) + fresh.length
    held.actionsAt = fresh[fresh.length - 1].at
  } else if (typeof held.actions !== 'number') {
    held.actions = 0
  }
  return held.actions
}

/**
 * Remove what nothing can reach any more. Returns the keys that went.
 *
 * The tally of his acts is brought up to date here as well: this is the step
 * every run passes through before a block, next to the state it reads.
 */
export function prunePlaces(state: CreatureState): string[] {
  countActs(state)
  const places = state.places
  if (!places) return []
  const gone = Object.keys(places).filter((key) => !YARD_PLACES.includes(key))
  for (const key of gone) delete places[key]
  return gone
}

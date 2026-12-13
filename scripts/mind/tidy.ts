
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

/** Remove what nothing can reach any more. Returns the keys that went. */
export function prunePlaces(state: CreatureState): string[] {
  const places = state.places
  if (!places) return []
  const gone = Object.keys(places).filter((key) => !YARD_PLACES.includes(key))
  for (const key of gone) delete places[key]
  return gone
}

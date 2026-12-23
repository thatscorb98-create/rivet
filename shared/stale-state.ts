import type { CreatureState } from './types'
import { dropEmptyDayCloses } from './day-carry'
import { expireStaleAsks } from './asks'

/**
 * Saved state source of truth:
 * - state/soul.json owns soul.memory, including soul.memory.ongoing.
 * - state/creature.json owns dayCloses/dayReflections and chat/hisAsks.
 * Never copy soul.memory.ongoing into creature.json. The page reads soul.json
 * directly for the story-so-far line, and the diary uses that good sentence.
 */
export type StaleStateRepair = {
  soulCopyRemoved: boolean
  emptyClosesDropped: number
  staleAsksClosed: number
  changed: boolean
}

/**
 * Small tick-start cleanup for stale copied or empty records:
 * - remove the old duplicate `soul` copy from creature.json;
 * - drop day closes with empty text or zero lines, without inventing text;
 * - close chat questions older than 72 hours with no answer, keeping them in
 *   his history and leaving newer questions and world requests alone.
 */
export function repairStaleState(state: object, now: Date = new Date()): StaleStateRepair {
  const host = state as Record<string, unknown>
  const soulCopyRemoved = 'soul' in host && host.soul !== undefined
  if (soulCopyRemoved) delete host.soul
  const emptyClosesDropped = dropEmptyDayCloses(state as CreatureState)
  const staleAsksClosed = expireStaleAsks(state, now)
  return {
    soulCopyRemoved,
    emptyClosesDropped,
    staleAsksClosed,
    changed: soulCopyRemoved || emptyClosesDropped > 0 || staleAsksClosed > 0,
  }
}

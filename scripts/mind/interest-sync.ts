import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { appendTrace } from './trace'
import {
  currentInterests,
  interestTraceOf,
  syncSoulInterests,
  type InterestEvent,
} from '../../shared/interests'

/**
 * Keep the state file and the trace in step with his real interests.
 *
 * `soul.json` holds the lasting record (words, like count, first and last
 * like, last time it came up). The state file gets the same current list so
 * the page can show it, and each real like, formed interest, drop or fade
 * leaves one line in the trace.
 */
export function mirrorInterests(state: CreatureState, soul: Soul): void {
  state.interests = currentInterests(soul)
}

export function syncStateInterests(state: CreatureState, soul: Soul, now: Date): InterestEvent[] {
  const events = syncSoulInterests(soul, now)
  mirrorInterests(state, soul)
  if (events.length) {
    const place = String(state.place ?? '')
    for (const event of events) {
      const line = interestTraceOf(event, place) as { at?: string; action?: string; [key: string]: unknown }
      if (line && typeof line.at === 'string' && typeof line.action === 'string') appendTrace(state, { ...line, at: line.at, action: line.action }, { side: true })
    }
  }
  return events
}

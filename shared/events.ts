/**
 * The visible event feed and the internal bookkeeping beside it.
 *
 * The event feed is his real steps: decide, validate, act, result, observe,
 * memory and the other real lines. Scheduler and worker bookkeeping (a block
 * opening or closing, or an empty-time stop) stays in state.internalEvents for
 * debugging reads and for the trace-based pacing rule, and never enters the
 * visible feed.
 */

import type { CognitiveEvent, CreatureState } from './types'

/** True for a scheduler or worker bookkeeping row, new or already stored. */
export function isInternalEvent(e: CognitiveEvent | null | undefined): boolean {
  if (!e) return false
  if (e.internal === true) return true
  const text = String(e.text ?? '')
  if (/^the worker started a block of \d+ seconds$/.test(text)) return true
  if (/^the block closed:/.test(text)) return true
  if (text === 'empty time: nothing in his state asks for another act') return true
  return false
}

/** The rows the page or feed may show: every real event, never the internal ones. */
export function visibleEvents(state: Pick<CreatureState, 'events'> | null | undefined): CognitiveEvent[] {
  return (state?.events ?? []).filter((e) => e && !isInternalEvent(e))
}

/**
 * Move old or new internal rows out of the visible feed into state.internalEvents.
 * Keeps the real rows in the same order and the internal rows available for
 * debugging. Returns how many rows moved.
 */
export function moveInternalEventRows(state: Pick<CreatureState, 'events' | 'internalEvents'>): number {
  const events = state.events ?? []
  if (!events.length) return 0
  const keep: CognitiveEvent[] = []
  const moved: CognitiveEvent[] = []
  for (const e of events) {
    if (!e) continue
    if (isInternalEvent(e)) moved.push({ ...e, internal: true })
    else keep.push(e)
  }
  if (!moved.length) return 0
  state.events = keep
  state.internalEvents = [...(state.internalEvents ?? []), ...moved].slice(-80)
  return moved.length
}

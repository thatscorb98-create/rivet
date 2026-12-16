import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import {
  aliveInsights,
  completeDreamsFor,
  emptyInnerLife,
  innerTraceOf,
  type InnerEvent,
  type InnerLife,
} from '../../shared/inner-life'

/** The lasting inner-life record, created only when a real event needs it. */
export function ensureInnerLife(soul: Soul): InnerLife {
  if (!soul.memory.innerLife || typeof soul.memory.innerLife !== 'object') {
    soul.memory.innerLife = emptyInnerLife()
  }
  return soul.memory.innerLife
}

/** Mirror the lasting record into the state file the page reads, newest first. */
export function mirrorInnerLife(state: CreatureState, soul: Soul): void {
  const inner = ensureInnerLife(soul)
  const byNewest = <T extends { at: string }>(items: T[]): T[] =>
    [...items].sort((a, b) => Date.parse(b.at || '') - Date.parse(a.at || ''))
  state.insights = byNewest(aliveInsights(inner))
  state.dreams = byNewest(inner.dreams ?? [])
  state.aspirations = byNewest(inner.aspirations ?? [])
  state.answers = byNewest(inner.answers ?? [])
}

/** Put the trace lines on the state and keep the page list in step. */
export function applyInnerEvents(state: CreatureState, soul: Soul, events: InnerEvent[], place = String(state.place ?? '')): void {
  if (!events.length) return
  const host = state as unknown as { trace?: Record<string, unknown>[] }
  host.trace = [...(host.trace ?? []), ...events.map((e) => innerTraceOf(e, place))].slice(-400)
  mirrorInnerLife(state, soul)
}

/** A dream closes with its real date when he actually does it. */
export function completeDreamsForAct(
  state: CreatureState,
  soul: Soul,
  act: { action?: string; place?: string; subject?: string; message?: string },
  at: string,
): InnerEvent[] {
  const inner = ensureInnerLife(soul)
  const events = completeDreamsFor(inner, act, at)
  if (events.length) {
    const place = String(act.place ?? state.place ?? '')
    applyInnerEvents(state, soul, events, place)
  }
  return events
}

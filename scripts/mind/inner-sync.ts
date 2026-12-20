import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { appendTrace } from './trace'
import {
  aliveInsights,
  completeDreamsFor,
  emptyInnerLife,
  innerTraceOf,
  mergeInnerLife,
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

/**
 * A missed soul write must never erase an earlier answer, insight, dream or
 * aspiration that still sits in the state mirror. Keep the soul in step before
 * mirroring it back; dates and his words are copied exactly.
 */
export function recoverInnerFromState(state: CreatureState, soul: Soul): number {
  const inner = ensureInnerLife(soul)
  const fromState = mergeInnerLife({
    insights: state.insights,
    dreams: state.dreams,
    aspirations: state.aspirations,
    answers: state.answers,
  })
  let added = 0
  const key = (x: { at?: string; words?: string }, kind: string): string =>
    `${kind}|${String(x.at ?? '')}|${String(x.words ?? '').toLowerCase().replace(/\s+/g, ' ').trim()}`
  const keep = <T extends { at?: string; words?: string }>(list: T[], incoming: T[], kind: string): void => {
    const seen = new Set(list.map((x) => key(x, kind)))
    for (const item of incoming) {
      if (!item?.words || !item.at) continue
      const k = key(item, kind)
      if (seen.has(k)) continue
      seen.add(k)
      list.push(item)
      added += 1
    }
    list.sort((a, b) => Date.parse(a.at ?? '') - Date.parse(b.at ?? ''))
  }
  keep(inner.insights, fromState.insights, 'insight')
  keep(inner.dreams, fromState.dreams, 'dream')
  keep(inner.aspirations, fromState.aspirations, 'aspiration')
  keep(inner.answers, fromState.answers, 'answer')
  return added
}

/** Mirror the lasting record into the state file the page reads, newest first. */
export function mirrorInnerLife(state: CreatureState, soul: Soul): void {
  const inner = ensureInnerLife(soul)
  recoverInnerFromState(state, soul)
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
  for (const event of events) {
    const line = innerTraceOf(event, place) as { at?: string; action?: string; [key: string]: unknown }
    if (line && typeof line.at === 'string' && typeof line.action === 'string') appendTrace(state, { ...line, at: line.at, action: line.action }, { side: true })
  }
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

import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { appendTrace } from './trace'
import {
  aliveInsights,
  completeDreamsFor,
  dedupeAnswerRows,
  emptyInnerLife,
  innerTraceOf,
  mergeInnerLife,
  sortAnswersNewest,
  sortAnswersOldest,
  type InnerEvent,
  type InnerLife,
} from '../../shared/inner-life'

/** The lasting inner-life record, created only when a real event needs it. */
export function ensureInnerLife(soul: Soul): InnerLife {
  if (!soul.memory.innerLife || typeof soul.memory.innerLife !== 'object') {
    soul.memory.innerLife = emptyInnerLife()
  }
  const inner = soul.memory.innerLife
  if (!Array.isArray(inner.insights)) inner.insights = []
  if (!Array.isArray(inner.dreams)) inner.dreams = []
  if (!Array.isArray(inner.aspirations)) inner.aspirations = []
  if (!Array.isArray(inner.answers)) inner.answers = []
  return inner
}

/**
 * A missed soul write must never erase an earlier answer, insight, dream or
 * aspiration that still sits in the state mirror. Keep the soul in step before
 * mirroring it back; dates and his words are copied exactly.
 */
export function recoverInnerFromState(state: CreatureState, soul: Soul): number {
  const inner = ensureInnerLife(soul)
  const fromState = mergeInnerLife(
    {
      insights: state.insights,
      dreams: state.dreams,
      aspirations: state.aspirations,
      answers: state.answers,
    },
    state as never,
  )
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
  const oldAnswers = Array.isArray(inner.answers) ? inner.answers : []
  const oldAts = new Set(oldAnswers.map((a) => String(a.at ?? '')).filter(Boolean))
  const oldIds = new Set(oldAnswers.map((a) => String(a.id ?? '')).filter(Boolean))
  const merged = dedupeAnswerRows([...fromState.answers, ...oldAnswers], state as never)
  for (const row of merged) {
    if (!row.at) continue
    if (!oldAts.has(row.at) && !(row.id && oldIds.has(row.id))) added += 1
  }
  inner.answers = sortAnswersOldest(merged)
  return added
}

/** Collapse duplicate answer rows in both mirrors to one true line each. */
export function repairDuplicateAnswers(
  state: CreatureState,
  soul?: { memory?: { innerLife?: { answers?: { id?: string; at?: string; words?: string }[] } } } | null,
): { stateBefore: number; stateAfter: number; soulBefore: number; soulAfter: number; removed: number } {
  const stateAnswers = Array.isArray(state.answers) ? state.answers : []
  const soulAnswers = Array.isArray(soul?.memory?.innerLife?.answers) ? soul!.memory!.innerLife!.answers! : []
  const stateBefore = stateAnswers.length
  const soulBefore = soulAnswers.length
  const collapsed = dedupeAnswerRows([...stateAnswers, ...soulAnswers], state as never)
  const stateSorted = sortAnswersNewest(collapsed)
  const soulSorted = sortAnswersOldest(collapsed)
  state.answers = stateSorted as never
  if (soul?.memory?.innerLife) soul.memory.innerLife.answers = soulSorted
  return {
    stateBefore,
    stateAfter: stateSorted.length,
    soulBefore,
    soulAfter: soulSorted.length,
    removed: stateBefore - stateSorted.length,
  }
}

/** Mirror the lasting record into the state file the page reads, newest first. */
export function mirrorInnerLife(state: CreatureState, soul: Soul): void {
  const inner = ensureInnerLife(soul)
  recoverInnerFromState(state, soul)
  const byNewest = <T extends { at: string }>(items: T[]): T[] =>
    [...items].sort((a, b) => Date.parse(b.at || '') - Date.parse(a.at || ''))
  const answers = dedupeAnswerRows(inner.answers ?? [], state as never)
  inner.answers = sortAnswersOldest(answers)
  const seenDreams = new Set<string>()
  inner.dreams = (inner.dreams ?? []).filter((d) => {
    if (!d) return false
    const k = d.id || `${String(d.at ?? '')}|${String(d.words ?? '').toLowerCase().replace(/\s+/g, ' ').trim()}`
    if (seenDreams.has(k)) return false
    seenDreams.add(k)
    return true
  })
  state.insights = byNewest(aliveInsights(inner))
  state.dreams = byNewest(inner.dreams ?? [])
  state.aspirations = byNewest(inner.aspirations ?? [])
  state.answers = sortAnswersNewest(inner.answers)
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

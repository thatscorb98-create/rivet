import type { CreatureState, DecisionRecord } from '../../shared/types'
import { repairDecisionSay } from '../../shared/say'
import { repairMemoryRow } from '../../shared/voice'

/**
 * One writer for the act trace, with a real order guard.
 *
 * The trace is read as a day in order: oldest first. Acts used to be stamped
 * with the wall clock of a fast loop, so several landed inside one second, and a
 * future fallback stamp could sit before older entries. Every act now has its
 * own second (and its own paced gap), a backward or same-second act stamp is
 * refused, and side notes are put in their real date order. The repair pass
 * sorts and spaces an older trace so a live file is always oldest to newest.
 */

/** How many trace rows stay in the file. A day of pacing needs more than one block's rows. */
const KEEP_TRACE = 800

export type TraceEntry = {
  at: string
  action: string
  place?: string
  refused?: boolean
  why?: string
  [key: string]: unknown
}

/** Actions that are notes beside the acts, not acts in the yard. */
export const TRACE_SIDE = new Set<string>([
  'answer',
  'like',
  'thought',
  'event',
  'memory',
  'error',
  'interest',
  'interest-drop',
  'interest-fade',
  'insight',
  'insight-drop',
  'dream',
  'dream-done',
  'ask',
  'obey',
  'request',
  'settle',
  'sleep',
  'wake',
  'retry',
  'nothing',
  'intention',
])

const traceOf = (state: CreatureState): TraceEntry[] =>
  Array.isArray((state as unknown as { trace?: TraceEntry[] }).trace)
    ? ((state as unknown as { trace?: TraceEntry[] }).trace as TraceEntry[])
    : []

export const isTraceAct = (entry: { action?: string; refused?: boolean } | null | undefined): boolean =>
  Boolean(entry && !entry.refused && typeof entry.action === 'string' && entry.action && !TRACE_SIDE.has(entry.action))

const msOf = (at: unknown): number => {
  const ms = Date.parse(String(at ?? ''))
  return Number.isFinite(ms) ? ms : NaN
}

/** The latest real act time already written in the trace or decisions. */
export function latestActMs(state: CreatureState): number {
  let latest = 0
  for (const entry of traceOf(state)) {
    if (!isTraceAct(entry)) continue
    const ms = msOf(entry.at)
    if (Number.isFinite(ms) && ms > latest) latest = ms
  }
  for (const d of state.decisions ?? []) {
    if (!d || d.ok === false || !d.action || TRACE_SIDE.has(d.action)) continue
    const ms = msOf(d.at)
    if (Number.isFinite(ms) && ms > latest) latest = ms
  }
  return latest
}

/**
 * Append one trace line. A real act must be strictly after every existing line
 * and in a later whole second than the last act; otherwise the guard refuses it
 * and changes nothing. A side note keeps its real date and is inserted in order.
 */
export function appendTrace(
  state: CreatureState,
  entry: TraceEntry,
  opts: { side?: boolean } = {},
): boolean {
  const at = msOf(entry?.at)
  if (!Number.isFinite(at) || !entry || typeof entry.action !== 'string' || !entry.action) return false
  const trace = traceOf(state)
  const side = opts.side ?? !isTraceAct(entry)
  let lastActMs = -Infinity
  let lastActSec = -Infinity
  for (const old of trace) {
    const ms = msOf(old?.at)
    if (!Number.isFinite(ms) || !isTraceAct(old)) continue
    if (ms > lastActMs) lastActMs = ms
    const sec = Math.floor(ms / 1000)
    if (sec > lastActSec) lastActSec = sec
  }
  if (!side) {
    // Only an act is refused: backward, same stamp, or inside the last act's
    // second. A side note made during the same moment is not another act.
    if (at <= lastActMs || Math.floor(at / 1000) <= lastActSec) return false
  }
  let ms = at
  const parsed = trace
    .map((e) => ({ e, ms: msOf(e?.at) }))
    .filter((p) => Number.isFinite(p.ms))
    .sort((a, b) => a.ms - b.ms)
  // No two trace rows ever share one exact timestamp: an act moves a hair past
  // a side note already sitting there, and a side note moves past any line.
  while (parsed.some((p) => p.ms === ms)) ms += 1
  if (entry.action === 'intention') {
    // An intention note is never back to back with another intention note.
    const sorted = [...parsed.map((p) => p.e), { ...entry, at: new Date(ms).toISOString() }].sort(
      (a, b) => msOf(a.at) - msOf(b.at),
    )
    const atIndex = sorted.findIndex((x) => x.at === new Date(ms).toISOString() && x.action === 'intention')
    const before = atIndex > 0 ? sorted[atIndex - 1] : null
    const after = atIndex >= 0 && atIndex < sorted.length - 1 ? sorted[atIndex + 1] : null
    if (before?.action === 'intention' || after?.action === 'intention') return false
    ;(state as unknown as { trace?: TraceEntry[] }).trace = sorted.slice(-KEEP_TRACE)
    return true
  }
  const out: TraceEntry = { ...entry, at: new Date(ms).toISOString() }
  const next = [...parsed.map((p) => p.e), out].sort((a, b) => msOf(a.at) - msOf(b.at))
  ;(state as unknown as { trace?: TraceEntry[] }).trace = next.slice(-KEEP_TRACE)
  return true
}

/**
 * Repair stored intention rows: one row per act at most, never two at the
 * same timestamp, and never back to back. Intention is a note beside the acts,
 * never a real act itself.
 */
export function tidyIntentionTrace(state: CreatureState): number {
  const trace = traceOf(state).slice()
  if (!trace.length) return 0
  const ordered = trace
    .map((e, i) => ({ e, i, ms: msOf(e?.at) }))
    .filter((x) => Number.isFinite(x.ms))
    .sort((a, b) => a.ms - b.ms || a.i - b.i)
  const stampCount = new Map<string, number>()
  for (const x of ordered) stampCount.set(String(x.e.at ?? ''), (stampCount.get(String(x.e.at ?? '')) ?? 0) + 1)
  const out: TraceEntry[] = []
  for (let k = 0; k < ordered.length; k += 1) {
    const e = ordered[k]!.e
    if (e.action === 'intention') {
      const at = String(e.at ?? '')
      // a row that shares its exact timestamp with an act is not kept
      if ((stampCount.get(at) ?? 0) > 1) continue
      // two intention rows may never sit back to back
      if (out.length && out[out.length - 1]?.action === 'intention') continue
      // an intention with no act after it is dropped
      let followed = false
      for (let j = k + 1; j < ordered.length; j += 1) {
        const next = ordered[j]!.e
        if (next?.action === 'intention') break
        if (isTraceAct(next)) {
          followed = true
          break
        }
      }
      if (!followed) continue
    }
    out.push(e)
  }
  if (out.length === trace.length) return 0
  ;(state as unknown as { trace?: TraceEntry[] }).trace = out.slice(-KEEP_TRACE)
  return trace.length - out.length
}

/** Put the trace oldest to newest and give every act its own later whole second. */
export function normalizeTrace(state: CreatureState): void {
  const raw = traceOf(state)
  const sorted = raw
    .map((entry, index) => ({ entry, index, ms: msOf(entry?.at) }))
    .filter((x) => x.entry && Number.isFinite(x.ms))
    .sort((a, b) => a.ms - b.ms || a.index - b.index)
  let lastMs = -Infinity
  let lastActMs = -Infinity
  let lastActSec = -Infinity
  const out: TraceEntry[] = []
  for (const item of sorted) {
    const entry = { ...item.entry }
    let ms = item.ms
    if (isTraceAct(entry)) {
      const sec = Math.floor(ms / 1000)
      if (ms <= lastActMs || sec <= lastActSec) {
        const nextSec = Math.max(lastActSec + 1, Math.floor(lastActMs / 1000) + 1)
        ms = Math.max(lastActMs + 1, nextSec * 1000)
      }
      lastActMs = ms
      lastActSec = Math.floor(ms / 1000)
    } else if (ms <= lastMs) {
      ms = lastMs + 1
    }
    entry.at = new Date(ms).toISOString()
    lastMs = Math.max(lastMs, ms)
    out.push(entry)
  }
  ;(state as unknown as { trace?: TraceEntry[] }).trace = out.slice(-KEEP_TRACE)
  tidyIntentionTrace(state)
}

/** Keep the decisions oldest to newest, with no two acts in the same second. */
export function normalizeDecisions(state: CreatureState): void {
  const raw = Array.isArray(state.decisions) ? state.decisions : []
  const sorted = raw
    .map((entry, index) => ({ entry, index, ms: msOf(entry?.at) }))
    .filter((x) => x.entry && Number.isFinite(x.ms))
    .sort((a, b) => a.ms - b.ms || a.index - b.index)
  let lastMs = -Infinity
  let lastSec = -Infinity
  const out = []
  for (const item of sorted) {
    const entry = { ...item.entry }
    let ms = item.ms
    const sec = Math.floor(ms / 1000)
    if (ms <= lastMs || sec <= lastSec) {
      const nextSec = Math.max(lastSec + 1, Math.floor(lastMs / 1000) + 1)
      ms = Math.max(lastMs + 1, nextSec * 1000)
    }
    const at = new Date(ms).toISOString()
    entry.at = at
    if (entry.startedAt) entry.startedAt = at
    if (entry.endedAt) entry.endedAt = at
    lastSec = Math.floor(ms / 1000)
    lastMs = ms
    out.push(entry)
  }
  state.decisions = out.slice(-80)
}

/** Both logs in order, before a block reads them or a save writes them. */
export function normalizeActLog(state: CreatureState): void {
  normalizeTrace(state)
  normalizeDecisions(state)
}

/**
 * One point where a decision is stored. Every path writes through here, so the
 * say guard runs before the line is saved, not only in decide or at tidy.
 */
export function storeDecision(state: CreatureState, record: DecisionRecord): DecisionRecord {
  const fixed = { ...record } as unknown as Record<string, unknown>
  repairDecisionSay(fixed, String(record.changes?.place ?? state.place ?? ''))
  if (typeof fixed.result === 'string' && fixed.result) fixed.result = repairMemoryRow(fixed.result)
  if (Array.isArray(fixed.memories)) {
    fixed.memories = (fixed.memories as unknown[]).map((m) => {
      if (!m || typeof m !== 'object') return m
      const row = m as Record<string, unknown>
      return typeof row.text === 'string' && row.text ? { ...row, text: repairMemoryRow(row.text) } : row
    })
  }
  const kept = fixed as unknown as DecisionRecord
  state.decisions = [...(state.decisions ?? []), kept].slice(-80)
  return kept
}

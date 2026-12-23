/**
 * The day around the five-minute blocks.
 *
 * Four small pieces of a life, all read from the real state and none of them a
 * meter or a panel:
 *
 *   - a loose plan for the day (three to five parts with a time and a why),
 *     stored on `state.plan.day` and `state.plan.parts`;
 *   - a high need that can replan the current part, with a reason naming it;
 *   - mood pulling back a few real memories, wonders and paintings for a block;
 *   - a short night reflection on the real day, fed into the next morning's plan.
 */

import type { CreatureState, DayPart, DayReflection, DroppedPart, Feeling, Plan } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import type { ModelCall } from './model'
import { askNvidia, lineStopped } from './model'
import { localDateKey, localHour } from './apply'
import { plainWriting } from '../../shared/words'
import { meterFault, repairMeterText } from '../../shared/meter'
import { askMayRetry, askPartMatches, askPartText, askPartWhy, askTopicOf, openHisAsks, type HisAsk } from '../../shared/asks'
import { GENERIC_PULL_NOTE, plainActPhrase, plainPartWhat, plainPauseNote, plainPlanWhyFor, sayLineBad } from '../../shared/say'
import { applyCarryToPlan, buildDayCloseLines, openDayCarry, recordDayClose } from '../../shared/day-carry'
import { isActSentence, recentSayUsed, rememberRecentSay } from '../../shared/recent-say'

/** A need at or past this mark is loud enough to change the plan. */
export const HIGH_NEED = 0.6
/** The day plan never grows past this many visible parts. */
export const MAX_PLAN_PARTS = 5
/** How many dropped parts are kept as a short record for the reflection. */
export const MAX_DROPPED_PARTS = 6
/** The one filler part allowed for an open day, at most once. */
export const FILLER_PART_TEXT = 'take the day as it comes'

export type PlanChoice = 'follow' | 'break' | 'revise' | 'drop' | 'add' | 'replan'

export type MemorySource = 'memory' | 'wonder' | 'painting' | 'journal' | 'board' | 'ask' | 'discovery' | 'ponder' | 'lookup'

export type RetrievedMemory = {
  kind: 'memory' | 'wonder' | 'painting'
  text: string
  why: string
  /** which of his five feelings pulled this memory back */
  feeling: Feeling
  /** where the real line came from in his state */
  source: MemorySource
}

export type MemoryPull = {
  key: 'quiet' | 'curiosity' | 'worked' | 'steady'
  feeling: Feeling
  line: string
}

export type MoodPull = MemoryPull & {
  /** a second high feeling gets a slot when two are high */
  second?: MemoryPull
}

export type DayPlanPrompt = { system: string; user: string }

type AskDay = (
  system: string,
  user: string,
  kind: 'decision' | 'reply',
) => Promise<Pick<ModelCall, 'text' | 'error' | 'tokens' | 'model'>>

type WithMade = CreatureState & {
  made?: {
    at?: string
    kind?: string
    title?: string
    subject?: string
    note?: { works?: string; weak?: string; next?: string; verdict?: string }
  }[]
}

const clean = (value: unknown, maxWords = 24): string => {
  if (typeof value !== 'string') return ''
  return value
    .replace(/```[a-z]*|```/gi, '')
    .replace(/[<>]/g, '')
    .replace(/[*_#`]/g, '')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, maxWords)
    .join(' ')
    .replace(/[\s,;:]+$/, '')
    .trim()
}

const cleanSentence = (value: unknown, maxWords = 22): string => {
  const line = clean(value, maxWords)
  return line ? plainWriting(line.replace(/^[-•]\s*/, '')) : ''
}

const tokens = (text: string): Set<string> => {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under', 'about', 'after',
    'before', 'while', 'where', 'when', 'what', 'your', 'you', 'his', 'her', 'its', 'our', 'are', 'was',
    'were', 'been', 'being', 'have', 'has', 'had', 'not', 'but', 'all', 'any', 'can', 'one', 'two',
    'some', 'more', 'most', 'just', 'now', 'today', 'day', 'real', 'small', 'something', 'thing', 'things',
    'out', 'off', 'down', 'again', 'still', 'very', 'own', 'here', 'there', 'then', 'than', 'too',
  ])
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stop.has(w)),
  )
}

const hourNow = (state: CreatureState): number => (Number.isFinite(state.hour) ? state.hour : 12)

/** One real local-day window a plan part can live in. */
export type PlanWindow = { at: string; startHour: number; endHour: number }

/** The day's slots, each with a label that matches its real hour window. */
export const PLAN_WINDOWS: PlanWindow[] = [
  { at: 'deep night', startHour: 0, endHour: 5 },
  { at: 'early morning', startHour: 5, endHour: 8 },
  { at: 'morning', startHour: 8, endHour: 12.5 },
  { at: 'late morning', startHour: 9, endHour: 12.5 },
  { at: 'midday', startHour: 12, endHour: 15 },
  { at: 'afternoon', startHour: 12, endHour: 17 },
  { at: 'late afternoon', startHour: 15, endHour: 18 },
  { at: 'evening', startHour: 18, endHour: 21 },
  { at: 'night', startHour: 20, endHour: 22 },
  { at: 'late night', startHour: 22, endHour: 24 },
  // Saved rhythm slots: exact labels so a rhythm part keeps its own window.
  { at: 'wake', startHour: 5, endHour: 8 },
  { at: 'morning work', startHour: 8, endHour: 11 },
  { at: 'midday work', startHour: 11, endHour: 14 },
  { at: 'afternoon work', startHour: 14, endHour: 18 },
  { at: 'night wind-down', startHour: 21, endHour: 23.5 },
]

/** Format an hour as a plain 24h clock label. */
export const hourClock = (h: number): string => {
  const safe = Math.max(0, Math.min(24, Number.isFinite(h) ? h : 0))
  const whole = Math.floor(safe)
  const mins = Math.round((safe - whole) * 60)
  return `${String(whole).padStart(2, '0')}:${String(mins).padStart(2, '0')}`
}

/** The real window a label names, or a clock time's matching window. */
export function windowForAt(at: string, _hour: number = 12): PlanWindow | null {
  const lower = String(at ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
  if (!lower) return null
  const exact = PLAN_WINDOWS.find((w) => w.at === lower)
  if (exact) return exact
  if (/deep night/.test(lower)) return PLAN_WINDOWS.find((w) => w.at === 'deep night')!
  if (/late night/.test(lower)) return PLAN_WINDOWS.find((w) => w.at === 'late night')!
  if (/early morning|dawn|daybreak/.test(lower)) return PLAN_WINDOWS.find((w) => w.at === 'early morning')!
  if (/late morning/.test(lower)) return PLAN_WINDOWS.find((w) => w.at === 'late morning')!
  if (/\bmorning\b/.test(lower)) return PLAN_WINDOWS.find((w) => w.at === 'morning')!
  if (/midday|noon|lunch/.test(lower)) return PLAN_WINDOWS.find((w) => w.at === 'midday')!
  if (/late afternoon/.test(lower)) return PLAN_WINDOWS.find((w) => w.at === 'late afternoon')!
  if (/\bafternoon\b/.test(lower)) return PLAN_WINDOWS.find((w) => w.at === 'afternoon')!
  if (/evening|sunset|dusk/.test(lower)) return PLAN_WINDOWS.find((w) => w.at === 'evening')!
  if (/\bnight\b/.test(lower)) return PLAN_WINDOWS.find((w) => w.at === 'night')!
  const clock = lower.match(/^(\d{1,2})(?::(\d{2}))?$/)
  if (clock) {
    const h = Number(clock[1])
    const m = clock[2] ? Number(clock[2]) / 60 : 0
    const hour = Math.min(23.99, h + m)
    if (h >= 0 && h <= 24) {
      const found = PLAN_WINDOWS.find((w) => hour >= w.startHour && hour < w.endHour)
      if (found) return found
      if (hour >= 22) return PLAN_WINDOWS.find((w) => w.at === 'late night')!
    }
  }
  return null
}

/** The first window that has not ended at this hour. */
export function windowAheadAt(hour: number): PlanWindow {
  const h = Math.max(0, Math.min(23.99, Number.isFinite(hour) ? hour : 12))
  return PLAN_WINDOWS.find((w) => w.endHour > h) ?? PLAN_WINDOWS.find((w) => w.at === 'late night')!
}

/** The window that holds this hour now, or the next open window. */
export function windowAtHour(hour: number): PlanWindow {
  const h = Math.max(0, Math.min(23.99, Number.isFinite(hour) ? hour : 12))
  return PLAN_WINDOWS.find((w) => h >= w.startHour && h < w.endHour) ?? windowAheadAt(h)
}

/** The window a stored UTC time fell in, on the owner's clock. */
export function planWindowOfTime(at: string, fallbackHour: number = 12): PlanWindow {
  const ms = Date.parse(String(at ?? ''))
  const h = Number.isFinite(ms) ? localHour(new Date(ms)) : fallbackHour
  return windowAtHour(h)
}

/** The label for the hour now, always matching its real window. */
export function timeWord(hour: number = 12): string {
  const h = Math.max(0, Math.min(23.99, Number.isFinite(hour) ? hour : 12))
  const current = PLAN_WINDOWS.find((w) => h >= w.startHour && h < w.endHour)
  if (current) return current.at
  return windowAheadAt(h).at
}

/** The window for a new or revised part: only a window still ahead of now. */
export function windowForNewPart(at: string, hour: number): PlanWindow {
  const h = Math.max(0, Math.min(23.99, Number.isFinite(hour) ? hour : 12))
  const named = windowForAt(at, h)
  const current = windowAtHour(h)
  // Every new or revised part sits in the window that holds this local hour.
  // A part never lands in a window that has already ended, and the open part
  // always belongs to the window that contains now. If the named window is
  // still ahead, the coming hour still starts with the open window.
  if (named && named.startHour <= h && h < named.endHour) return named
  return current
}

const normPartText = (value: unknown): string => String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
const partIsOpen = (p: DayPart): boolean =>
  p.status !== 'dropped' && p.status !== 'done' && p.status !== 'missed'
const partDead = (p: DayPart): boolean => p.status === 'dropped' || p.status === 'missed'

/** The canonical non-overlapping slots, in clock order. */
const PLAN_CHAIN = ['deep night', 'early morning', 'morning', 'midday', 'late afternoon', 'evening', 'late night']
const windowByAt = (at: string): PlanWindow => PLAN_WINDOWS.find((w) => w.at === at)!

/** The next free day window after a window ends. */
const nextFreeWindowAfter = (endHour: number, parts: Pick<DayPart, 'startHour' | 'endHour' | 'status'>[]): PlanWindow | null => {
  const chain = PLAN_CHAIN.map((at) => ({ ...windowByAt(at) }))
  const end = Number.isFinite(endHour) ? Number(endHour) : 12
  return (
    chain.find(
      (w) => w.startHour >= end && !parts.some((p) => p && p.status !== 'dropped' && p.status !== 'done' && p.status !== 'missed' && Number(p.startHour) < w.endHour && Number(p.endHour) > w.startHour),
    ) ?? null
  )
}

/** Slots from the one holding this local hour forward, rolling over at the day edge. */
const chainFrom = (hour: number, need: number): PlanWindow[] => {
  const h = Math.max(0, Math.min(23.99, Number.isFinite(hour) ? hour : 12))
  const current = windowAtHour(h)
  const idx = Math.max(0, PLAN_CHAIN.indexOf(current.at))
  const out: PlanWindow[] = []
  for (let i = idx; i < PLAN_CHAIN.length; i++) out.push({ ...windowByAt(PLAN_CHAIN[i]!) })
  let add = 24
  while (out.length < Math.max(need, 1) && add < 24 * 8) {
    for (let i = 0; i < PLAN_CHAIN.length; i++) {
      const w = windowByAt(PLAN_CHAIN[i]!)
      out.push({ ...w, startHour: w.startHour + add, endHour: w.endHour + add })
    }
    add += 24
  }
  return out
}

/**
 * One open part per window, windows in order, and the open window holds the
 * local hour. A duplicate-window part moves to the next window; it is never
 * folded away and no open part is dropped here.
 */
export function normalizePlanWindows(
  parts: DayPart[],
  hour: number,
  preferredIdx = -1,
): { parts: DayPart[]; partIndex: number | null; moved: number } {
  const h = Math.max(0, Math.min(23.99, Number.isFinite(hour) ? hour : 12))
  const indexed = parts.map((p, i) => ({ p, i }))
  const open = indexed.filter((x) => partIsOpen(x.p))
  if (!open.length) return { parts, partIndex: null, moved: 0 }
  const covers = (p: DayPart): boolean =>
    Number.isFinite(p.startHour) && Number.isFinite(p.endHour) && h >= Number(p.startHour) && h < Number(p.endHour)
  const occ =
    open.find((x) => x.i === preferredIdx && covers(x.p)) ??
    open.find((x) => covers(x.p)) ??
    open.find((x) => x.i === preferredIdx) ??
    open[0]!
  const rest = open
    .filter((x) => x !== occ)
    .sort((a, b) => (Number(a.p.startHour ?? 99) - Number(b.p.startHour ?? 99)) || a.i - b.i)
  const orderedOpen = [occ, ...rest]
  const slots = chainFrom(h, orderedOpen.length)
  let moved = 0
  const fixedOpen = orderedOpen.map((x, idx) => {
    const slot = slots[Math.min(idx, slots.length - 1)]!
    const p = x.p
    if (p.at !== slot.at || Number(p.startHour) !== slot.startHour || Number(p.endHour) !== slot.endHour) moved += 1
    return { ...p, at: slot.at, startHour: slot.startHour, endHour: slot.endHour }
  })
  const dead = parts.filter((p) => !partIsOpen(p))
  return { parts: [...fixedOpen, ...dead], partIndex: 0, moved }
}

/** The open part's sentence, word for word, for plan.goal. */
export function openPartSentence(plan: Plan | null | undefined, hour?: number): string {
  const parts = plan?.parts ?? []
  if (!parts.length) return ''
  const stored = typeof plan?.part === 'number' && plan.part >= 0 && plan.part < parts.length ? plan.part : -1
  const open = parts.map((p, i) => ({ p, i })).filter((x) => partIsOpen(x.p))
  if (!open.length) return ''
  if (Number.isFinite(hour)) {
    const h = Number(hour)
    const cov = open.filter((x) => Number.isFinite(x.p.startHour) && Number.isFinite(x.p.endHour) && h >= Number(x.p.startHour) && h < Number(x.p.endHour))
    const running = cov.filter((x) => x.p.status !== 'paused')
    const pick =
      running.find((x) => x.i === stored) ??
      running[0] ??
      cov.find((x) => x.i === stored) ??
      cov[0] ??
      open.find((x) => x.i === stored) ??
      open[0]
    return String(pick?.p.what ?? '')
  }
  const pick = open.find((x) => x.i === stored) ?? open[0]
  return String(pick?.p.what ?? '')
}

/** A short plain note for a part whose window ended before he got to it. */
export const missedPartNote = (p: Pick<DayPart, 'at' | 'what'>): string =>
  cleanSentence(`I did not get to ${p.what} before the ${p.at} window ended.`, 26)

const sentenceWithStop = (text: unknown): string => {
  const line = String(text ?? '').trim().replace(/[.!?]+$/g, '')
  return line ? `${line}.` : ''
}

/** A paused part keeps its own why as one sentence with a full stop, then one plain pause sentence. */
export const pausedPartNote = (what: string, why: string): string => {
  const first = sentenceWithStop(partWhyFor(what, why))
  const pause = sentenceWithStop(plainPauseNote(what))
  return [first, pause].filter(Boolean).join(' ')
}

/** The one note a part carries: its own why, plus the pause line only while paused. */
export const partNoteFor = (part: { what: string; why: string; status?: string }): string =>
  part.status === 'paused' ? pausedPartNote(part.what, part.why) : partWhyFor(part.what, part.why)

/** Give a part the real window its label names, or the next open window. */
export const normalizePartWindow = (raw: DayPart, hour: number, now: Date = new Date()): DayPart => {
  if (!raw || !normPartText(raw.what)) return raw
  const named = windowForAt(raw.at, hour)
  const w = named ?? windowAheadAt(hour)
  // A part that names a stored ask keeps its exact id and quoted words; the
  // plain-writing pass must not rewrite the quoted question.
  if (/^answer my ask \S+: ".+"$/.test(String(raw.what ?? ''))) {
    return { ...raw, at: w.at, startHour: w.startHour, endHour: w.endHour }
  }
  const why = partWhyFor(raw.what, raw.why)
  let p: DayPart = { ...raw, at: w.at, startHour: w.startHour, endHour: w.endHour, why }
  if (raw.status === 'missed') p.note = plainPlanWhy(raw.note) || missedPartNote(p)
  else if (raw.status === 'paused') p.note = pausedPartNote(raw.what, why)
  else if (raw.status === 'dropped') p.note = plainPlanWhy(raw.note) || why
  else p.note = why
  if (partIsOpen(p) && p.status !== 'paused' && hour >= w.endHour) {
    p = {
      ...p,
      status: 'missed',
      note: missedPartNote(p),
      revisedAt: raw.revisedAt ?? now.toISOString(),
    }
  }
  return p
}

const choosePartIndex = (parts: DayPart[], hour: number): number => {
  if (!parts.length) return 0
  const open = parts.map((p, i) => ({ p, i })).filter(({ p }) => partIsOpen(p))
  const notDead = parts.map((p, i) => ({ p, i })).filter(({ p }) => !partDead(p))
  const pool = open.length ? open : notDead.length ? notDead : parts.map((p, i) => ({ p, i }))
  let best = pool[0].i
  let bestScore = Number.POSITIVE_INFINITY
  for (const { p, i } of pool) {
    const start = Number.isFinite(p.startHour) ? Number(p.startHour) : windowForAt(p.at, hour)?.startHour ?? 12
    const end = Number.isFinite(p.endHour) ? Number(p.endHour) : windowForAt(p.at, hour)?.endHour ?? 15
    const t = (start + end) / 2
    let score = Math.abs(t - hour)
    if (t <= hour) score -= 0.05
    if (p.status === 'paused') score += 0.4
    if (score < bestScore) {
      bestScore = score
      best = i
    }
  }
  return best
}

/** One line for a part, so the prompt and the records read the same. */
export function planPartText(part: DayPart | null | undefined): string {
  if (!part) return ''
  return `${part.at}: ${part.what} — because ${part.why}`
}

const dropRecord = (part: DayPart, why: string, now: Date): DroppedPart => {
  const w = windowForAt(part.at, 12)
  const status: DroppedPart['status'] = part.status === 'missed' ? 'missed' : 'dropped'
  return {
    at: part.at,
    what: part.what,
    why: partWhyFor(part.what, part.why),
    note: plainPlanWhy(why) || missedPartNote(part),
    droppedAt: now.toISOString(),
    status,
    startHour: Number.isFinite(part.startHour) ? Number(part.startHour) : w?.startHour,
    endHour: Number.isFinite(part.endHour) ? Number(part.endHour) : w?.endHour,
  }
}

const addDropped = (log: DroppedPart[], part: DayPart, why: string, now: Date): DroppedPart[] => {
  const key = normPartText(part.what)
  const rec = dropRecord(part, why, now)
  return [...log.filter((r) => normPartText(r.what) !== key), rec].slice(-MAX_DROPPED_PARTS)
}

const normalizeDroppedRecord = (raw: DroppedPart): DroppedPart => {
  const w = windowForAt(raw.at, 12)
  const status: DroppedPart['status'] = raw.status === 'missed' ? 'missed' : 'dropped'
  return {
    ...raw,
    at: w?.at ?? raw.at,
    why: partWhyFor(raw.what, raw.why),
    note: (() => {
      const n = plainPlanWhy(raw.note)
      return n && isPlainVoiceNote(n) ? n : partWhyFor(raw.what, raw.why)
    })(),
    status,
    startHour: Number.isFinite(raw.startHour) ? Number(raw.startHour) : w?.startHour,
    endHour: Number.isFinite(raw.endHour) ? Number(raw.endHour) : w?.endHour,
  }
}

const GOAL_GENERIC = new Set([
  'make', 'making', 'something', 'anything', 'nothing', 'thing', 'things', 'real', 'small', 'hands',
  'hand', 'do', 'one', 'here', 'open', 'time', 'loose', 'plan', 'today', 'day', 'part', 'next',
  'step', 'take', 'go', 'keep', 'try', 'want', 'like', 'need', 'feel', 'some', 'more', 'all', 'own',
  'my', 'me', 'i', 'the', 'a', 'an', 'of', 'to', 'for', 'with', 'in', 'on', 'at', 'from', 'and', 'or',
  'it', 'its', 'this', 'that', 'by', 'as', 'into', 'about', 'after', 'before', 'while', 'can', 'will',
  'look', 'after', 'sit', 'down', 'around', 'find', 'answer', 'question', 'asked', 'ask', 'mine',
])

/** True when a goal phrase names a real thing, not a bare template or a fragment. */
export const goalNamesThing = (goal: unknown): boolean => {
  const line = clean(goal)
  if (!line) return false
  if (/\ba-\d{3,}\b|["\u201c\u201d?]|\bCurbin\b/i.test(line)) return false
  if (sayLineBad(line)) return false
  if (/\b(?:pausing my plan|keep making until it feels real|loose plan for today|open time)\b/i.test(line)) return false
  if (/^look after the small things\b/i.test(line)) return false
  const words = line.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)
  if (!words.length) return false
  if (words.some((w) => w === 'it') && !words.some((w) => !GOAL_GENERIC.has(w) && w !== 'it')) return false
  const concrete = words.filter((w) => w.length > 2 && !GOAL_GENERIC.has(w) && !/^\d+$/.test(w))
  return concrete.length > 0
}

/** True when a plan goal is empty, a template, a fragment, or has no real thing. */
export const goalNeedsPlain = (goal: unknown): boolean => {
  const line = cleanSentence(goal, 30)
  if (!line) return true
  if (/\bminutes?\b/i.test(line)) return true
  if (/\bloose plan for today\b/i.test(line)) return true
  if (/^make something real(?: with my hands)?$/i.test(line)) return true
  if (/^find an answer to my question$/i.test(line)) return true
  return !goalNamesThing(line)
}

/** The plain what sentence of the part in front of him now. */
export const currentPlanPartWhat = (plan: Plan | null | undefined): string => {
  const parts = plan?.parts ?? []
  if (!parts.length) return ''
  const idx = typeof plan?.part === 'number' && plan.part >= 0 && plan.part < parts.length ? plan.part : -1
  const stored = idx >= 0 ? parts[idx] : null
  const cur = stored && partIsOpen(stored) ? stored : parts.find((p) => partIsOpen(p)) ?? stored ?? null
  return cleanSentence(cur?.what, 30)
}

const concretePartGoal = (what: unknown): string => {
  const line = cleanSentence(plainPartWhat(what), 30)
  if (!line || goalNeedsPlain(line)) return ''
  return line
}

/** The best concrete goal from the plan parts: every part gets a look, current first. */
const goalFromPlanParts = (plan: Plan | null | undefined): string => {
  const parts = plan?.parts ?? []
  if (!parts.length) return ''
  const stored = typeof plan?.part === 'number' && plan.part >= 0 && plan.part < parts.length ? plan.part : -1
  const order = [
    ...(stored >= 0 ? [stored] : []),
    ...parts.map((_, i) => i).filter((i) => i !== stored),
  ]
  const live = order.filter((i) => parts[i] && !partDead(parts[i]!))
  // Prefer a concrete part that is not an ask, so the goal is a real thing he can do.
  for (const i of live) {
    const p = parts[i]!
    if (looksLikeAskPart(p.what)) continue
    const g = concretePartGoal(p.what)
    if (g) return g
  }
  for (const i of live) {
    const g = concretePartGoal(parts[i]!.what)
    if (g) return g
  }
  for (const i of order) {
    const g = concretePartGoal(parts[i]?.what)
    if (g) return g
  }
  return ''
}

/** The plain goal for a plan: its real concrete goal, or a concrete part, or the act chosen. */
export const plainPlanGoal = (plan: Plan | null | undefined, fallback = ''): string => {
  const open = openPartSentence(plan)
  if (open) return open
  const goal = cleanSentence(plan?.goal, 30)
  if (goal && !goalNeedsPlain(goal)) return goal
  const fromParts = goalFromPlanParts(plan)
  if (fromParts) return fromParts
  const fb = cleanSentence(fallback, 30)
  if (fb && !goalNeedsPlain(fb)) return fb
  return 'paint the house'
}

/** The goal for this state: the open part's sentence word for word, else a concrete recent act. */
export const planGoalFor = (state: CreatureState, plan: Plan | null | undefined, fallback = ''): string => {
  const open = openPartSentence(plan, hourNow(state))
  if (open) return open
  const goal = cleanSentence(plan?.goal, 30)
  if (goal && !goalNeedsPlain(goal)) return goal
  const fromParts = goalFromPlanParts(plan)
  if (fromParts) return fromParts
  for (const d of [...(state.decisions ?? [])].reverse()) {
    if (!d) continue
    const g = cleanSentence(plainPartWhat(plainActPhrase(d.action, (d.params ?? {}) as Record<string, unknown>)), 30)
    if (g && !goalNeedsPlain(g)) return g
  }
  const fb = cleanSentence(fallback, 30)
  if (fb && !goalNeedsPlain(fb)) return fb
  return 'paint the house'
}

/** True when a part or its reason claims to answer an ask or request. */
export const looksLikeAskPart = (text: unknown): boolean =>
  /\b(?:answer|answering|answered|respond|reply|settle|settling)\b[^.!?]{0,80}\b(?:ask|request|question)\b|\bmy own (?:ask|request)\b|\bfind an answer to my question\b/i.test(String(text ?? ''))

/** The stored ask a part names by id and exact quoted text, or null. */
export function storedAskForPart(state: CreatureState, text: unknown): HisAsk | null {
  const list = Array.isArray(state.hisAsks) ? state.hisAsks : []
  const line = String(text ?? '')
  return list.find((a) => a && a.id && a.text && askPartMatches(line, a)) ?? null
}

/** The open stored ask a part names, when that ask is still open. */
export function openAskForPart(state: CreatureState, text: unknown): HisAsk | null {
  return openHisAsks(state).find((a) => askPartMatches(String(text ?? ''), a)) ?? null
}

/**
 * Keep the plan honest about asks: drop any invented ask part, and make sure an
 * open stored ask has one part naming its id and quoting its words exactly.
 */
export function syncAskParts(
  parts: DayPart[],
  state: CreatureState,
  now: Date = new Date(),
): { parts: DayPart[]; askIdx: number; changes: string[] } {
  const hour = hourNow(state)
  const changes: string[] = []
  let out: DayPart[] = []
  for (const p of parts) {
    if (!p) continue
    const askish = looksLikeAskPart(p.what) || looksLikeAskPart(p.why) || looksLikeAskPart(p.note)
    const match = storedAskForPart(state, p.what)
    if (askish && !match) {
      changes.push(`removed ask part with no stored ask \"${String(p.what ?? '').slice(0, 80)}\"`)
      continue
    }
    if (match) {
      const text = askPartText(match)
      const why = partWhyFor(text, askPartWhy(match))
      const fixed: DayPart = { ...p, what: text, why, note: p.status === 'paused' ? pausedPartNote(text, why) : why }
      if (fixed.what !== p.what || fixed.why !== p.why || fixed.note !== p.note) changes.push(`set ask part to stored ask ${match.id}`)
      out.push(fixed)
    } else out.push(p)
  }
  const open = openHisAsks(state).find((a) => askMayRetry(a, now))
  let askIdx = -1
  if (open) {
    const text = askPartText(open)
    const why = partWhyFor(text, askPartWhy(open))
    askIdx = out.findIndex((p) => askPartMatches(p.what, open))
    if (askIdx >= 0) {
      const p = out[askIdx]
      const slot = windowForNewPart(timeWord(hour), hour)
      const windowClosed = (windowForAt(p.at, hour)?.endHour ?? 0) <= hour
      const refreshStatus: DayPart['status'] =
        p.status === 'paused' || p.status === 'done' || p.status === 'missed' || p.status === 'dropped' || windowClosed
          ? 'planned'
          : partIsOpen(p)
            ? p.status
            : 'planned'
      const nextNote = why
      const next: DayPart = {
        ...p,
        what: text,
        why,
        ...(refreshStatus === 'planned' && (p.status === 'paused' || p.status === 'done' || p.status === 'missed' || p.status === 'dropped' || windowClosed)
          ? { at: slot.at, startHour: slot.startHour, endHour: slot.endHour, status: 'planned', revisedAt: now.toISOString(), pausedAt: undefined, pausedUntil: undefined }
          : { status: refreshStatus }),
        note: nextNote,
      }
      if (next.what !== p.what || next.why !== p.why || next.status !== p.status || next.at !== p.at || next.note !== p.note) changes.push(`refreshed ask part for ${open.id}`)
      out[askIdx] = next
    } else {
      if (out.length >= MAX_PLAN_PARTS) {
        let ridx = -1
        for (let i = out.length - 1; i >= 0; i--) {
          if (!storedAskForPart(state, out[i].what)) {
            ridx = i
            break
          }
        }
        if (ridx >= 0) out.splice(ridx, 1)
      }
      if (out.length < MAX_PLAN_PARTS) {
        const slot = windowForNewPart(timeWord(hour), hour)
        out.push({
          at: slot.at,
          startHour: slot.startHour,
          endHour: slot.endHour,
          what: text,
          why,
          status: 'planned',
          note: why,
          revisedAt: now.toISOString(),
        })
        askIdx = out.length - 1
        changes.push(`added stored ask part ${open.id}`)
      }
    }
  }
  return { parts: out, askIdx, changes }
}

/**
 * Keep the visible day plan small and unique: at most five parts, one entry for
 * any text, dropped and missed parts moved into a short record for the night
 * reflection. Every part has a real window and a label that matches it. Finished
 * parts stay visible; open parts stay ahead of him; a part whose window ended
 * without being done is closed as missed and leaves the visible list.
 */
export function sanitizePlanParts(
  rawParts: DayPart[],
  rawDropped: DroppedPart[] = [],
  state: CreatureState,
  now: Date = new Date(),
): { parts: DayPart[]; droppedParts: DroppedPart[]; part: number | null; openTime: boolean } {
  const hour = hourNow(state)
  let dropped: DroppedPart[] = (rawDropped ?? []).filter(Boolean).map(normalizeDroppedRecord)
  const byText = new Map<string, DayPart>()
  for (const raw of rawParts ?? []) {
    if (!raw || !normPartText(raw.what)) continue
    const p = normalizePartWindow(raw, hour, now)
    const key = normPartText(p.what)
    const prev = byText.get(key)
    if (!prev) {
      byText.set(key, p)
      continue
    }
    const prevDead = partDead(prev)
    const pDead = partDead(p)
    if (prevDead && !pDead) {
      dropped = addDropped(dropped, prev, prev.note || prev.why, new Date(prev.revisedAt ?? now.toISOString()))
      byText.set(key, p)
    } else if (!prevDead && pDead) {
      dropped = addDropped(dropped, p, p.note || p.why, new Date(p.revisedAt ?? now.toISOString()))
    } else if (!prevDead && !pDead) {
      byText.set(key, p)
    } else {
      dropped = addDropped(dropped, prev, prev.note || prev.why, new Date(prev.revisedAt ?? now.toISOString()))
      byText.set(key, p)
    }
  }
  const unique = [...byText.values()]
  const visible = unique.filter((p) => !partDead(p))
  const overflow = visible.slice(MAX_PLAN_PARTS)
  for (const extra of overflow) {
    dropped = addDropped(dropped, extra, extra.note || 'more than the plan needs', new Date(extra.revisedAt ?? now.toISOString()))
  }
  const kept = visible.slice(0, MAX_PLAN_PARTS)
  for (const p of unique.filter((x) => partDead(x))) {
    dropped = addDropped(dropped, p, p.note || p.why, new Date(p.revisedAt ?? now.toISOString()))
  }
  const synced = syncAskParts(kept, state, now)
  let finalParts = synced.parts
  // No paused part may sit in a window that already ended, and while there are
  // open parts one of them must sit in the window that holds this hour.
  finalParts = finalParts.map((p) => {
    if (p.status === 'paused' && Number.isFinite(p.endHour) && hour >= Number(p.endHour)) {
      return { ...p, status: 'missed' as const, note: missedPartNote(p), revisedAt: now.toISOString() }
    }
    return p
  })
  // More than one open part: one open part per window, windows in order, and
  // the open window holds the local hour. A single future planned part keeps
  // the window its label names.
  let normalizedPart: number | null = null
  const openCount = finalParts.filter(partIsOpen).length
  if (openCount > 1) {
    const askNowIdx = synced.askIdx >= 0 ? finalParts.findIndex((p) => looksLikeAskPart(p.what)) : -1
    const preferred = askNowIdx >= 0 ? askNowIdx : choosePartIndex(finalParts, hour)
    const norm = normalizePlanWindows(finalParts, hour, preferred)
    finalParts = norm.parts
    normalizedPart = norm.partIndex
  }
  const visibleKeys = new Set(finalParts.map((p) => normPartText(p.what)))
  const seenDrop = new Set<string>()
  const shortLog: DroppedPart[] = []
  dropped = dropped.filter((r) => !looksLikeAskPart(r.what) || Boolean(storedAskForPart(state, r.what)))
  for (const r of [...dropped].reverse()) {
    const key = normPartText(r.what)
    if (visibleKeys.has(key) || seenDrop.has(key)) continue
    seenDrop.add(key)
    shortLog.push(r)
    if (shortLog.length >= MAX_DROPPED_PARTS) break
  }
  dropped = shortLog.reverse()
  const repairedPause = repairPausedParts(finalParts, hour, now)
  finalParts = repairedPause.parts
  const hasOpen = finalParts.some(partIsOpen)
  const askFinalIdx = synced.askIdx >= 0 ? finalParts.findIndex((p) => looksLikeAskPart(p.what)) : -1
  const partIdx = askFinalIdx >= 0 ? askFinalIdx : repairedPause.partIndex !== null ? repairedPause.partIndex : normalizedPart !== null ? normalizedPart : hasOpen ? choosePartIndex(finalParts, hour) : null
  return {
    parts: finalParts,
    droppedParts: dropped,
    part: partIdx,
    openTime: askFinalIdx >= 0 ? false : !hasOpen,
  }
}

/** Windows still ahead of now, preferring those that start in the future. */
const fallbackWindows = (hour: number): PlanWindow[] => {
  const h = Math.max(0, Math.min(23.99, Number.isFinite(hour) ? hour : 12))
  const current = windowAtHour(h)
  const future = PLAN_WINDOWS.filter((w) => w.startHour >= h && w.endHour > h && w.at !== current.at)
  const slots = [current, ...future]
  if (slots.length >= 3) return slots
  const ahead = PLAN_WINDOWS.filter((w) => w.endHour > h && !slots.some((s) => s.at === w.at))
  return [...slots, ...ahead].slice(0, 4)
}

/** Three real parts from his own state, used only when the morning call fails. */
export function fallbackPlanParts(state: CreatureState): DayPart[] {
  const hour = hourNow(state)
  const slots = fallbackWindows(hour)
  const slotFor = (i: number): PlanWindow => slots[Math.min(i, slots.length - 1)]
  const openWonders = (state.wonders ?? []).filter((w) => (w.status ?? 'open') === 'open')
  const wonder = openWonders[openWonders.length - 1]
  const paintings = ((state as WithMade).made ?? []).filter((m) => m.kind === 'painting')
  const painting = paintings[paintings.length - 1]
  const lastTry = (state.tries ?? []).slice(-1)[0]
  const mk = (slot: PlanWindow, what: string, why: string): DayPart => ({
    at: slot.at,
    startHour: slot.startHour,
    endHour: slot.endHour,
    what,
    why,
    status: 'planned',
  })
  const parts: DayPart[] = []
  if (wonder?.what) {
    parts.push(mk(slotFor(0), `look into ${clean(wonder.what, 6)}`, 'I want to see what is on my mind'))
  } else {
    parts.push(mk(slotFor(0), 'look after the small things in the yard', 'I want to see what the yard holds today'))
  }
  if (painting?.subject || painting?.title) {
    parts.push(mk(slotFor(1), `paint ${clean(painting.subject || painting.title, 6)}`, 'I want to paint what I remember'))
  } else if (lastTry?.what) {
    parts.push(mk(slotFor(1), clean(lastTry.what, 8), 'I want to do something real I have done before'))
  } else {
    parts.push(mk(slotFor(1), 'make or mend one thing here', 'I want to make something real today'))
  }
  parts.push(mk(slotFor(3), 'rest and watch the light change', 'I want to feel rested and steady'))
  return parts.map((p) => ({ ...p, why: partWhyFor(p.what, p.why) }))
}

/** The prompt for the morning's one plan call. All facts come from his state. */
export function dayPlanPrompt(state: CreatureState, today: string): DayPlanPrompt {
  const f = state.feelings
  const feelings = f
    ? `fullness ${Math.round(f.fullness * 100)}, energy ${Math.round(f.energy * 100)}, wonder ${Math.round(f.wonder * 100)}, joy ${Math.round(f.joy * 100)}, calm ${Math.round(f.calm * 100)}`
    : `mood ${Math.round(state.mood * 100)}, energy ${Math.round(state.energy * 100)}`
  const needs = state.needs
    ? `rest ${Math.round(state.needs.rest * 100)}, curiosity ${Math.round(state.needs.curiosity * 100)}, company ${Math.round(state.needs.company * 100)}, making ${Math.round(state.needs.making * 100)}, quiet ${Math.round(state.needs.quiet * 100)}`
    : ''
  void needs
  const memories = (state.memory ?? [])
    .slice(-6)
    .map((m) => `- ${clean(m.text, 28)}`)
  const deeds = (state.decisions ?? [])
    .slice(-8)
    .map((d) => `- ${d.action}: ${clean(d.result || d.because, 24)}${d.ok === false ? ' (it did not work)' : ''}`)
  const wonders = (state.wonders ?? [])
    .filter((w) => (w.status ?? 'open') === 'open')
    .slice(-3)
    .map((w) => `- ${clean(w.text || w.question || w.what, 20)}`)
  const pictures = ((state as WithMade).made ?? [])
    .filter((m) => m.kind === 'painting')
    .slice(-2)
    .map((m) => `- ${clean(m.title || m.subject, 8)}`)
  const lastNight = clean(state.dayReflection?.text, 100)
  const carryNow = state.dayCarry && state.dayCarry.day === today ? state.dayCarry : null
  const carryBlock = carryNow
    ? [
        carryNow.closeLines.length
          ? `Yesterday's close, in your own words:\n${carryNow.closeLines.map((l) => `- ${l}`).join('\n')}`
          : '',
        carryNow.leftOpen ? `What you left open: ${carryNow.leftOpen}` : '',
        carryNow.projectStep ? `The open project step today: ${carryNow.projectStep}` : '',
        carryNow.want ? `The open want today: ${carryNow.want}` : '',
        `Open today's plan on what you left open${carryNow.projectStep ? `: ${carryNow.projectStep}` : carryNow.want ? `: ${carryNow.want}` : ''}.`,
      ]
        .filter(Boolean)
        .join('\n')
    : ''
  const hour = hourNow(state)
  const allowedWindows = PLAN_WINDOWS.filter((w) => w.endHour > hour)
  const windowLine = allowedWindows.length
    ? allowedWindows.map((w) => `${w.at} (${hourClock(w.startHour)}-${hourClock(w.endHour)})`).join(', ')
    : 'late night (22:00-24:00)'

  const system =
    'You are Rivet, a robot Pino-bird who lives in a small computer world. Your world is your yard and its map. ' +
    'Each morning you write yourself a small loose plan for the day: three to five parts, each with a real local-day window, one plain sentence for what you might do, and one complete first-person plain sentence for why. ' +
    'It is not a schedule and it does not lock you in: during the day a part can be changed or dropped, a break does not add a new part, and a pressing need replans the one part it needs. ' +
    'Never write the same part text twice; take the day as it comes may appear at most once. ' +
    'Use only real things from your own state and memories below. Do not invent places, objects, events or feelings. ' +
    'Plain first-person words, no lists inside a sentence, no emoji, no headings, no "as an AI". ' +
    'If last night\'s reflection is here, let it feed today\'s plan in your own way; do not quote it back word for word. ' +
    'Use only windows still ahead of now. Never put a past window such as late morning at night. The "at" label must be the window you choose. ' +
    'Write why as a whole sentence in your own voice, for example "I want to see what waits under the low branch", never a fragment. ' +
    'Answer with JSON only, no code fence, no greeting: {"parts":[{"at":"late morning","what":"look after the bean pot","why":"I want to see how the bean has grown"}]} with three to five parts.'

  const user = [
    `Today is your local day ${today} (day ${state.day}), ${timeWord(hour)} ${hourClock(hour)}. You are at ${String(state.place ?? 'your yard')}.`,
    `Windows still ahead now: ${windowLine}. Use only these labels and do not put a past window in today's plan.`,
    `How you feel out of 100: ${feelings}.`,
    needs ? `Your needs out of 100: ${needs}.` : '',
    memories.length ? `What you remember from your own day:\n${memories.join('\n')}` : '',
    deeds.length ? `Real things you did lately:\n${deeds.join('\n')}` : '',
    wonders.length ? `Open wonders of yours:\n${wonders.join('\n')}` : '',
    pictures.length ? `Pictures you made before:\n${pictures.join('\n')}` : '',
    lastNight ? `Last night you wrote this reflection on the day before:\n"${lastNight}"\nLet it feed today's loose plan.` : '',
    carryBlock,
    'Write three to five loose parts for today now, each with a time from the windows still ahead, what, and a whole first-person why. JSON only.',
  ]
    .filter(Boolean)
    .join('\n')
  return { system, user }
}

const parsePlan = (raw: string | null, hour: number = 12): DayPart[] | null => {
  if (!raw) return null
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>
  } catch {
    return null
  }
  const list = Array.isArray(parsed.parts) ? parsed.parts : []
  const parts: DayPart[] = []
  const seenText = new Set<string>()
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const rawAt = clean(row.at ?? row.time, 6)
    const what = clean(row.what ?? row.do, 14)
    if (!rawAt || !what) continue
    const w = windowForAt(rawAt, hour)
    // Only offer parts whose window is still ahead of now.
    if (!w || w.endHour <= hour) continue
    const why = partWhyFor(what, row.why ?? row.because)
    if (!why) continue
    if (/[{}]|https?:|as an ai|json/i.test(`${w.at} ${what} ${why}`)) continue
    if (normPartText(what) === normPartText(FILLER_PART_TEXT) && seenText.has(normPartText(FILLER_PART_TEXT))) continue
    if (seenText.has(normPartText(what))) continue
    seenText.add(normPartText(what))
    parts.push({ at: w.at, startHour: w.startHour, endHour: w.endHour, what, why, status: 'planned' })
    if (parts.length === MAX_PLAN_PARTS) break
  }
  return parts.length >= 3 ? parts : null
}

/**
 * Once for each local day: one model call writes the loose plan; if it fails or
 * answers badly, three real parts from state fill in so no block is without one.
 * A second call is never made on the same day.
 */
export async function ensureDayPlan(args: {
  state: CreatureState
  soul?: Soul
  now: Date
  ask?: AskDay
}): Promise<{ made: boolean; source: 'model' | 'own' | null; call?: Pick<ModelCall, 'text' | 'error' | 'tokens' | 'model'> | null }> {
  const { state, soul, now } = args
  const today = state.localDate || localDateKey(now)
  if (!state.dayCarry || state.dayCarry.day !== today) openDayCarry(state, now)
  // A saved rhythm runs the day itself: never call the model to invent a loose plan over it.
  if (state.plan?.rhythm && state.plan.day === today) return { made: false, source: null, call: null }
  const hour = hourNow(state)
  const currentWindow = windowAtHour(hour)
  const priorWrites = (state.plan?.planWrites ?? []).filter((w) => w && w.window)
  if (state.plan?.day === today && state.plan.dayMadeAt) {
    const madeWin = planWindowOfTime(state.plan.dayMadeAt, hour)
    const inferredWrites = priorWrites.length ? priorWrites : [{ at: state.plan.dayMadeAt, window: madeWin.at }]
    const usedWindow = inferredWrites.some((w) => w.window === currentWindow.at) || madeWin.at === currentWindow.at
    const openParts = (state.plan.parts ?? []).filter(partIsOpen)
    const hasAlive = openParts.some((p) => (windowForAt(p.at, hour)?.endHour ?? 0) > hour)
    const openInCurrent = openParts.some(
      (p) => (windowForAt(p.at, hour)?.at ?? p.at) === currentWindow.at && (Number.isFinite(p.endHour) ? Number(p.endHour) : 24) > hour,
    )
    // No open part left means the day is done or open time; do not remake. A
    // plan is remade at most once per window, only when nothing in the current
    // window is still open, and only when every open part missed its window.
    if ((state.plan.parts?.length ?? 0) > 0 && (hasAlive || !openParts.length || openInCurrent || usedWindow))
      return { made: false, source: null, call: null }
    if ((state.plan.parts?.length ?? 0) === 0 && (usedWindow || !state.plan.dayMadeAt)) return { made: false, source: null, call: null }
  }
  const prompt = dayPlanPrompt(state, today)
  const ask = args.ask ?? ((system, user, kind) => askNvidia(system, user, kind))
  let call: Pick<ModelCall, 'text' | 'error' | 'tokens' | 'model'> | null = null
  try {
    call = await ask(prompt.system, prompt.user, 'decision')
  } catch (err) {
    call = { text: null, error: String((err as Error)?.message ?? err), tokens: undefined, model: null }
  }
  if (lineStopped() || call?.error === 'dropped for a line') {
    return { made: false, source: null, call }
  }
  if (soul && call?.tokens) {
    soul.runs.tokensIn += call.tokens.in ?? 0
    soul.runs.tokensOut += call.tokens.out ?? 0
  }
  if (soul && call?.model) soul.runs.lastModel = call.model
  let parts: DayPart[] | null = null
  let source: 'model' | 'own' = 'own'
  if (call?.text) {
    parts = parsePlan(call.text, hour)
    if (parts) source = 'model'
  }
  if (!parts) parts = fallbackPlanParts(state)
  const prior = state.plan
  const base: Plan = prior
    ? { ...prior }
    : {
        goal: 'the loose plan for today',
        steps: [],
        step: 0,
        move: '',
        startedAt: now.toISOString(),
        endsAt: now.toISOString(),
        outcome: 'done',
        note: '',
      }
  const priorClean = prior?.day === today ? sanitizePlanParts(prior.parts ?? [], prior.droppedParts ?? [], state, now) : null
  const oldDropped = priorClean?.droppedParts ?? []
  const sanitized = sanitizePlanParts(parts, oldDropped, state, now)
  // A fresh plan's open window must hold the local hour now; if the model chose
  // only future windows, move the current open part into the window holding this hour.
  {
    const currentWin = windowAtHour(hour)
    const openNow = sanitized.parts.filter(partIsOpen)
    if (openNow.length && !openNow.some((p) => Number.isFinite(p.startHour) && Number.isFinite(p.endHour) && hour >= Number(p.startHour) && hour < Number(p.endHour))) {
      const pref = sanitized.part
      const tIdx = typeof pref === 'number' && pref >= 0 && sanitized.parts[pref] && partIsOpen(sanitized.parts[pref]!) ? pref : sanitized.parts.findIndex(partIsOpen)
      if (tIdx >= 0 && sanitized.parts[tIdx]) {
        sanitized.parts[tIdx] = { ...sanitized.parts[tIdx]!, at: currentWin.at, startHour: currentWin.startHour, endHour: currentWin.endHour }
        sanitized.part = tIdx
        sanitized.openTime = false
      }
    }
  }
  const writesBase = prior?.day === today ? prior.planWrites ?? [] : []
  const writes = [
    ...writesBase,
    ...(writesBase.length || prior?.day !== today || !prior?.dayMadeAt
      ? []
      : [{ at: prior.dayMadeAt, window: planWindowOfTime(prior.dayMadeAt, hour).at }]),
  ]
  const planWrites = [
    ...writes.filter((w) => w && w.window),
    { at: now.toISOString(), window: currentWindow.at },
  ].slice(-24)
  state.plan = {
    ...base,
    day: today,
    parts: sanitized.parts,
    part: sanitized.part,
    openTime: sanitized.openTime,
    droppedParts: sanitized.droppedParts,
    partNote: '',
    daySource: source,
    dayMadeAt: now.toISOString(),
    planWrites,
    replan: null,
    ...(state.dayReflection?.text
      ? { fromReflection: clean(state.dayReflection.text, 120), fromReflectionAt: state.dayReflection.at }
      : {}),
  }
  if (state.plan) {
    applyCarryToPlan(state)
    const openGoal = openPartSentence(state.plan, hour)
    if (openGoal) state.plan.goal = openGoal
    else if (goalNeedsPlain(state.plan.goal)) state.plan.goal = planGoalFor(state, state.plan, '')
  }
  state.events = [
    ...(state.events ?? []),
    {
      at: now.toISOString(),
      kind: 'memory' as const,
      text: `today's loose plan (${source}): ${sanitized.parts.map((p) => `${p.at}: ${p.what} because ${p.why}`).join('; ')}`,
    },
    ...(state.dayReflection?.text
      ? [{
          at: now.toISOString(),
          kind: 'memory' as const,
          text: `last night's reflection fed today's plan: ${clean(state.dayReflection.text, 40)}`,
        }]
      : []),
  ].slice(-80)
  return { made: true, source, call }
}

/**
 * Make sure the block has a real day plan and a current part, without calling a
 * model. Used by tests and as the safety net inside the loop if the morning call
 * was dropped for a line from the person.
 */
export function ensureBlockPlan(
  state: CreatureState,
  now: Date = new Date(),
): { day: string; parts: DayPart[]; part: number | null; droppedParts: DroppedPart[]; openTime: boolean } {
  const today = state.localDate || localDateKey(now)
  const prior = state.plan
  // The saved rhythm owns the part windows and statuses: return them as saved.
  if (prior?.rhythm && prior.day === today) {
    const parts = prior.parts ?? []
    const hour = hourNow(state)
    const idx = prior.openTime === true || prior.part === null
      ? -1
      : parts.findIndex((p, i) => i === prior.part && p && partIsOpen(p) && partCoversHour(p, hour))
    const fallbackIdx = idx >= 0 ? idx : parts.findIndex((p) => p && partIsOpen(p) && partCoversHour(p, hour))
    const part = fallbackIdx >= 0 ? fallbackIdx : null
    return { day: today, parts, part, droppedParts: prior.droppedParts ?? [], openTime: part === null }
  }
  const sameDay = prior?.day === today && (prior.parts?.length ?? 0) > 0
  if (!sameDay) {
    const fresh = sanitizePlanParts(fallbackPlanParts(state), [], state, now)
    return { day: today, parts: fresh.parts, part: fresh.part, droppedParts: [], openTime: fresh.openTime }
  }
  const rawParts = prior!.parts ?? []
  const stored = typeof prior!.part === 'number' && prior!.part >= 0 && prior!.part < rawParts.length ? rawParts[prior!.part] : null
  const res = sanitizePlanParts(rawParts, prior!.droppedParts ?? [], state, now)
  if (res.openTime || prior!.openTime || prior!.part === null) {
    return { day: today, parts: res.parts, part: res.openTime ? null : res.part, droppedParts: res.droppedParts, openTime: res.openTime }
  }
  let part = res.part
  if (stored && stored.status !== 'dropped' && stored.status !== 'done') {
    const found = res.parts.findIndex((p) => normPartText(p.what) === normPartText(stored.what) && partIsOpen(p))
    if (found >= 0) part = found
  }
  return { day: today, parts: res.parts, part, droppedParts: res.droppedParts, openTime: part === null }
}

/** The prompt lines that put the loose plan and the current part in front of him. */
export function planPromptOf(state: CreatureState): string {
  const plan = state.plan
  const parts = plan?.parts ?? []
  const open = plan?.openTime === true || plan?.part === null
  if (!parts.length && !open) return ''
  const nowHour = hourNow(state)
  const rhythmPart = plan?.rhythm ? parts.find((p) => p && partIsOpen(p) && partCoversHour(p, nowHour)) : null
  const rhythmActs = rhythmPart?.acts?.length ? rhythmPart.acts.join(', ') : ''
  const stored = typeof plan?.part === 'number' && plan.part >= 0 && plan.part < parts.length ? plan.part : -1
  const active = parts.findIndex((p) => partIsOpen(p))
  const idx = open ? -1 : stored >= 0 && parts[stored] && partIsOpen(parts[stored]) ? stored : active
  const rows = parts.map((p, i) => {
    const mark = i === idx ? '[this block] ' : ''
    const stateNote = p.status && p.status !== 'planned' ? ` (${p.status}${p.note ? `: ${p.note}` : ''})` : ''
    const w = windowForAt(p.at, hourNow(state))
    const start = Number.isFinite(p.startHour) ? Number(p.startHour) : w?.startHour ?? 0
    const end = Number.isFinite(p.endHour) ? Number(p.endHour) : w?.endHour ?? 0
    return `- ${mark}${p.at} (${hourClock(start)}-${hourClock(end)}): ${p.what} — because ${p.why}${stateNote}`
  })
  const planHead = `Your loose plan for today (${plan?.day ?? state.localDate}):\n${rows.length ? rows.join('\n') : '- no parts left ahead'}`
  if (idx < 0) {
    if (plan?.rhythm) {
      return (
        `${planHead}\n` +
        `There is no plan part in front of you now: this is free time. ` +
        `Choose one always-open act that fits the hour: sit, look, examine, walk somewhere, draw, paint, write, or read the board. ` +
        `Never fill free time with a made-up next step. The saved rhythm keeps the day shape and starts the next part at its own time.`
      )
    }
    return (
      `${planHead}\n` +
      `There is no plan part in front of you now: this is open time. You may choose freely, or add one real part if there is room. ` +
      `The day plan stays small: at most five parts, and no part text is ever written twice.`
    )
  }
  const nowPart = parts[idx]
  if (plan?.rhythm) {
    return (
      `${planHead}\n` +
      `The plan part in front of you now: "${planPartText(nowPart)}". ` +
      (rhythmActs ? `Its closed list of acts is: ${rhythmActs}. Choose one of these acts, or an always-open act that fits this part. ` : '') +
      `You fill only the subject inside this part. Do not invent a new goal while this part is open. ` +
      `The part closes when its time ends, its goal is reached, or every act in its list is blocked.`
    )
  }
  return (
    `${planHead}\n` +
    `The plan part in front of you now: "${planPartText(nowPart)}". Let it be one of the things you choose from. ` +
    `You may follow it, or break from it with a real reason. A break leaves the current part and does not add a new part. ` +
    `If nothing else is planned, the time is open. You are never locked in.`
  )
}

/** The loudest need past the high mark, when one is. */
export function pressingNeedOf(state: CreatureState): { need: 'rest' | 'curiosity' | 'company' | 'making' | 'quiet'; value: number } | null {
  const needs = state.needs
  if (!needs) return null
  const order: ('rest' | 'curiosity' | 'company' | 'making' | 'quiet')[] = [
    'rest',
    'curiosity',
    'company',
    'making',
    'quiet',
  ]
  let best: { need: (typeof order)[number]; value: number } | null = null
  for (const need of order) {
    const value = Number(needs[need])
    if (!Number.isFinite(value) || value < HIGH_NEED) continue
    if (!best || value > best.value) best = { need, value }
  }
  return best
}

export type NeedKey = 'rest' | 'curiosity' | 'company' | 'making' | 'quiet'

const NEED_ORDER: NeedKey[] = ['rest', 'curiosity', 'company', 'making', 'quiet']

const NEED_PLAN: Record<NeedKey, string> = {
  rest: 'take a real rest and let my body settle',
  curiosity: 'look into one thing I have been wondering about',
  company: 'be near the person or leave a line for him',
  making: 'make something real with my hands',
  quiet: 'keep things quiet and slow for a while',
}

const needReason = (need: string): string => {
  const what = NEED_PLAN[need as NeedKey] ?? 'do the next real thing in front of me'
  const line = need === 'making'
    ? 'I want to make something real with my hands and keep making until it feels real.'
    : `I want to ${what}.`
  return cleanSentence(line, 26)
}

const needsAboveMark = (state: CreatureState): { need: NeedKey; value: number }[] => {
  const needs = state.needs
  if (!needs) return []
  const high: { need: NeedKey; value: number }[] = []
  for (const need of NEED_ORDER) {
    const value = Number(needs[need])
    if (Number.isFinite(value) && value >= HIGH_NEED) high.push({ need, value })
  }
  return high
}

/**
 * A pressing need may change the current part once. The need is marked handled
 * while it stays past the high mark; it can replan again only after it falls
 * below the mark and rises again, or when a different need is high. One replan
 * per need per block at most.
 */
export function applyHighNeedReplan(
  state: CreatureState,
  now: Date = new Date(),
): { need: string; why: string } | null {
  if (!state.plan || (!state.plan.parts?.length && !state.plan.droppedParts?.length)) return null
  const above = needsAboveMark(state)
  const handled = (state.plan.needsHandled ?? []).filter((n) => above.some((a) => a.need === n))
  state.plan.needsHandled = handled
  if (!above.length) return null
  const block = String(state.plan.startedAt ?? '')
  if (state.plan.replan && state.plan.replan.block === block) return null
  const next = above
    .filter((a) => !handled.includes(a.need))
    .sort((a, b) => b.value - a.value)[0]
  if (!next) return null
  const hour = hourNow(state)
  const parts = (state.plan.parts ?? []).map((p) => normalizePartWindow(p, hour, now))
  let dropped = [...(state.plan.droppedParts ?? [])]
  const why = needReason(next.need)
  const needWhat = NEED_PLAN[next.need]
  const needKey = normPartText(needWhat)
  const stored = typeof state.plan.part === 'number' && state.plan.part >= 0 && state.plan.part < parts.length ? state.plan.part : -1
  const activeIdx = stored >= 0 && partIsOpen(parts[stored]) ? stored : parts.findIndex((p) => partIsOpen(p))
  const activePart = activeIdx >= 0 ? parts[activeIdx] : null
  // A part that has started keeps its what and the goal until its window ends.
  // A pressing need may add a part for the next window, never swap the open one.
  if (activePart && partCoversHour(activePart, hour)) {
    const already = parts.findIndex(
      (p) => p !== activePart && normPartText(p.what) === needKey && partIsOpen(p) && Number(p.startHour) >= Number(activePart.endHour ?? hour),
    )
    if (normPartText(activePart.what) !== needKey && already < 0 && parts.length < MAX_PLAN_PARTS) {
      const slot = nextFreeWindowAfter(Number(activePart.endHour ?? hour), parts)
      if (slot) {
        const ownWhy = partWhyFor(needWhat, why)
        parts.push({
          at: slot.at,
          startHour: slot.startHour,
          endHour: slot.endHour,
          what: needWhat,
          why: ownWhy,
          status: 'added',
          note: ownWhy,
          revisedAt: now.toISOString(),
        })
        dropped = dropped.filter((r) => normPartText(r.what) !== needKey)
      }
    }
    state.plan.parts = parts
    state.plan.droppedParts = dropped
    state.plan.part = activeIdx
    state.plan.openTime = false
    state.plan.partNote = activePart.note ?? activePart.why
    state.plan.needsHandled = [...handled, next.need]
    state.plan.replan = { at: now.toISOString(), need: next.need, why, block }
    return { need: next.need, why }
  }
  let idx = parts.findIndex((p) => normPartText(p.what) === needKey && partIsOpen(p))
  const droppedNeed = dropped.find((r) => normPartText(r.what) === needKey)
  if (idx < 0 && droppedNeed) {
    dropped = dropped.filter((r) => normPartText(r.what) !== needKey)
    if (parts.length < MAX_PLAN_PARTS) {
      const slot = windowForNewPart(droppedNeed.at, hour)
      parts.push({
        at: slot.at,
        startHour: slot.startHour,
        endHour: slot.endHour,
        what: needWhat,
        why,
        status: 'changed',
        note: why,
        revisedAt: now.toISOString(),
      })
      idx = parts.length - 1
    } else if (activeIdx >= 0) {
      idx = activeIdx
      parts[idx] = { ...parts[idx], what: needWhat, why: partWhyFor(needWhat, why), status: 'changed', note: why, revisedAt: now.toISOString() }
    } else {
      idx = 0
      parts[idx] = { ...parts[idx], what: needWhat, why: partWhyFor(needWhat, why), status: 'changed', note: why, revisedAt: now.toISOString() }
    }
  } else if (idx >= 0) {
    parts[idx] = { ...parts[idx], why: partWhyFor(parts[idx].what, why), status: 'changed', note: why, revisedAt: now.toISOString() }
  } else if (activeIdx >= 0) {
    idx = activeIdx
    parts[idx] = { ...parts[idx], what: needWhat, why: partWhyFor(needWhat, why), status: 'changed', note: why, revisedAt: now.toISOString() }
  } else if (parts.length < MAX_PLAN_PARTS) {
    const slot = windowForNewPart(timeWord(hour), hour)
    parts.push({ at: slot.at, startHour: slot.startHour, endHour: slot.endHour, what: needWhat, why: partWhyFor(needWhat, why), status: 'changed', note: why, revisedAt: now.toISOString() })
    idx = parts.length - 1
  } else if (parts.length) {
    idx = 0
    parts[idx] = { ...parts[idx], what: needWhat, why: partWhyFor(needWhat, why), status: 'changed', note: why, revisedAt: now.toISOString() }
  }
  if (idx < 0) return null
  dropped = dropped.filter((r) => normPartText(r.what) !== needKey)
  state.plan.parts = parts
  state.plan.droppedParts = dropped
  state.plan.part = idx
  state.plan.openTime = false
  state.plan.partNote = why
  state.plan.needsHandled = [...handled, next.need]
  state.plan.replan = { at: now.toISOString(), need: next.need, why, block }
  return { need: next.need, why }
}

export type PlanAct = {
  action: string
  doing?: string
  params?: Record<string, string>
  say?: string
  think?: string
  next?: string
  because?: string
  notice?: string
  consider?: string
  interest?: string
  planChoice?: string
  planWhy?: string
  planPart?: { at?: string; what?: string; why?: string }
}

export type PlanDecision = {
  choice: PlanChoice
  why: string
  partText: string
}

const planFitsAct = (part: DayPart, chosen: PlanAct): boolean => {
  const partWords = tokens(part.what)
  if (!partWords.size) return true
  const actText = [
    chosen.action,
    chosen.doing ?? '',
    ...Object.values(chosen.params ?? {}),
    chosen.next ?? '',
    chosen.say ?? '',
  ].join(' ')
  const actWords = tokens(actText)
  for (const w of partWords) if (actWords.has(w)) return true
  return false
}

const isCarriedLine = (line: string): boolean => /^I am still with what I chose\b/i.test(line.trim())

const VERB_WORDS = new Set([
  'see', 'look', 'check', 'rest', 'walk', 'paint', 'make', 'keep', 'watch', 'write', 'read', 'think', 'care',
  'tend', 'sit', 'stand', 'feel', 'find', 'follow', 'finish', 'start', 'stay', 'spend', 'use', 'visit', 'water',
  'plant', 'answer', 'tidy', 'mend', 'listen', 'wait', 'play', 'fold', 'carry', 'put', 'bring', 'open', 'close',
  'learn', 'ask', 'wonder', 'share', 'grow', 'cook', 'clean', 'fix', 'help', 'hold', 'move', 'turn', 'take',
  'give', 'try', 'go', 'do', 'have', 'be', 'notice', 'want', 'need', 'work', 'pick', 'get', 'set', 'live',
  'leave', 'return', 'draw', 'sing', 'eat', 'drink', 'sleep', 'wake', 'meet', 'wear', 'sort', 'clear', 'let',
  'call', 'tell', 'say', 'know', 'remember', 'love', 'like', 'miss', 'catch', 'drop', 'send', 'begin', 'end',
  'ring', 'climb', 'cross', 'gather', 'sweep', 'scrape', 'float', 'unpin', 'pin', 'tend', 'ponder', 'greet',
])
const AUX_WORDS = new Set(['am', 'is', 'are', 'was', 'were', 'have', 'has', 'had', 'do', 'does', 'did', 'can', 'will', 'would', 'should', 'must', 'may', 'might', 'could', 'need', 'want'])
/** True when a line uses machine voice: need meters, plan changes or colon clauses. */
const hasMachineVoice = (line: string): boolean => {
  const l = String(line ?? '').trim()
  if (!l) return false
  if (/:/.test(l)) return true
  if (/\b(?:the plan|replan|need is high|need high|the plan changes?)\b/i.test(l)) return true
  if (/\b(?:rest|curiosity|company|making|quiet)\s+needs?\b/i.test(l)) return true
  if (/\bneeds?\s+(?:is|are|at|=|:)\s*(?:high|low|\d{1,3})/i.test(l)) return true
  if (/\b(?:rest|curiosity|company|making|quiet)\s+(?:is\s+)?(?:at\s+)?\d{1,3}\b/i.test(l)) return true
  if (/\b(?:the|my)\s+(?:(?:making|rest|curiosity|company|quiet)\s+)?(?:want|need|pull)\s+(?:is|are|keeps)\b/i.test(l)) return true
  if (/\b(?:rest|curiosity|company|making|quiet)\s*=\s*\d/i.test(l)) return true
  if (/\bvalues?\s*[:=]?\s*\d/i.test(l)) return true
  return false
}

/** True only for a whole plain first-person note with no machine wording. */
export const isPlainVoiceNote = (text: unknown): boolean => {
  const line = cleanSentence(text, 30)
  if (!line) return false
  if (sayLineBad(line)) return false
  if (hasMachineVoice(line)) return false
  return isWholePlainReason(line)
}

export const isMachineVoiceNote = (text: unknown): boolean => hasMachineVoice(cleanSentence(text, 30))

/** Concrete act families, so a reason that names another act can be caught. */
const ACT_FAMILIES: Record<string, RegExp> = {
  dig: /\b(?:dig|digs|digging|dug|hole|holes|shovel|shovels|shovelling|shoveling)\b/i,
  smooth: /\b(?:smooth|smooths|smoothing|smoothed|flatten|flattening|flattened|level|levelling|leveling)\b/i,
  paint: /\b(?:paint|paints|painting|painted|draw|draws|drawing|drew|sketch|picture|pictures|canvas)\b/i,
  make: /\b(?:make|makes|making|made|build|builds|building|built|mend|mends|mending|mended|fix|fixes|fixing|fixed|craft)\b/i,
  walk: /\b(?:walk|walks|walking|walked|stroll|strolling|lap|laps|visit|visiting|visited)\b/i,
  rest: /\b(?:rest|rests|resting|rested|sleep|sleeps|sleeping|slept|nap|naps|lying|lie|sit|sits|sitting|sat|roost|roosting)\b/i,
  write: /\b(?:write|writes|writing|wrote|journal|journals|page|pages|note|notes)\b/i,
  read: /\b(?:read|reads|reading|readback|book|books)\b/i,
  plant: /\b(?:plant|plants|planting|planted|sow|sows|sowing|sowed|seed|seeds|seeding)\b/i,
  water: /\bwater(?:ing|ed|s)\b|\bwater\s+(?:the|a|an|my|this|that|row|pot|pots|plants?|bed|seedlings?|them|it)\b/i,
  pick: /\b(?:pick|picks|picking|picked|harvest|harvesting|harvested)\b/i,
  prune: /\b(?:prune|prunes|pruning|pruned|trim|trims|trimming|trimmed)\b/i,
  tidy: /\b(?:tidy|tidies|tidying|tidied|clean|cleans|cleaning|cleaned|sweep|sweeps|sweeping|swept|sort|sorts|sorting|sorted)\b/i,
  turn: /\b(?:turn|turns|turning|turned)\b/i,
  scrape: /\b(?:scrape|scrapes|scraping|scraped|chisel|chisels|chiselling|chiseling)\b/i,
  sculpt: /\b(?:sculpt|sculpts|sculpting|sculpted|carve|carves|carving|carved|statue)\b/i,
  float: /\b(?:float|floats|floating|floated)\b/i,
  carry: /\b(?:carry|carries|carrying|carried|bucket|bring|brings|bringing|brought)\b/i,
  fold: /\b(?:fold|folds|folding|folded)\b/i,
  cook: /\b(?:cook|cooks|cooking|cooked)\b/i,
  eat: /\b(?:eat|eats|eating|ate|drink|drinks|drinking|drank)\b/i,
  sing: /\b(?:sing|sings|singing|sang|song)\b/i,
  tend: /\b(?:tend|tends|tending|tended)\b/i,
  weed: /\b(?:weed|weeds|weeding|weeded)\b/i,
  rake: /\b(?:rake|rakes|raking|raked)\b/i,
  stack: /\b(?:stack|stacks|stacking|stacked)\b/i,
  look: /\b(?:look|looks|looking|looked|see|sees|seeing|saw|seen|watch|watches|watching|watched|check|checks|checking|checked|examine|examines|examining|examined|notice|notices|noticing|noticed|find|finds|finding|found)\b/i,
}
const WHY_HARD_KEYS = [
  'dig', 'smooth', 'paint', 'make', 'plant', 'water', 'pick', 'prune', 'tidy', 'turn',
  'scrape', 'sculpt', 'float', 'carry', 'fold', 'cook', 'eat', 'sing', 'tend', 'weed', 'rake', 'stack',
]
const WHAT_FAMILY_KEYS = [...WHY_HARD_KEYS, 'walk', 'rest', 'write', 'read', 'look']

const familiesIn = (text: string, keys: string[]): Set<string> => {
  const out = new Set<string>()
  for (const k of keys) if (ACT_FAMILIES[k]?.test(text)) out.add(k)
  return out
}

/**
 * True when a part's why can belong to that exact what, never naming a
 * different concrete action such as digging for a part that smooths the sand.
 */
export const reasonMatchesWhat = (why: unknown, what: unknown): boolean => {
  const w = cleanSentence(what, 30)
  const r = cleanSentence(why, 30)
  if (!w || !r) return false
  const wf = familiesIn(w, WHAT_FAMILY_KEYS)
  const rf = familiesIn(r, WHY_HARD_KEYS)
  if (!rf.size) return true
  if (!wf.size) return true
  for (const k of rf) if (wf.has(k)) return true
  return false
}

/** A plain reason for the act itself, used when a carried reason names another act. */
export const reasonForAct = (act: string, carried?: unknown): string => {
  const line = plainPlanWhy(carried)
  if (line && reasonMatchesWhat(line, act)) return line
  return reasonForSubject(act)
}

/**
 * True when a part why repeats the part's what or starts with the act as
 * "I want to <act>". A part why says what he gets from the part.
 */
export const partWhyRepeatsWhat = (what: unknown, why: unknown): boolean => {
  const w = plainWriting(String(what ?? '')).replace(/[.!?]+$/, '').trim().toLowerCase()
  const y = plainWriting(String(why ?? '')).replace(/[.!?]+$/, '').trim().toLowerCase()
  if (!w || !y) return false
  if (y === `i want to ${w}` || y === `i need to ${w}` || y === `i want ${w}`) return true
  const verb = w.match(/^([a-z]+)\b/)?.[1]
  if (verb && new RegExp(`^i (?:want|need|try|hope|plan) to ${verb}\\b`, 'i').test(y)) return true
  return false
}

/** What he gets from a part, one plain first-person sentence that never repeats its what. */
export const benefitWhyFor = (what: unknown): string => {
  const w = cleanSentence(what, 14).replace(/[.?!]+$/, '').trim()
  const low = w.toLowerCase()
  if (!w) return 'I want to see a real result from my work'
  const plant = low.match(/^plant\s+(?:the\s+|a\s+|an\s+)?(.+)$/)
  if (plant) {
    const rawObj = w.replace(/^plant\s+/i, '').replace(/^(?:the|a|an)\s+/i, '').replace(/\s+(?:from the pot|in the garden bed|in the pot)\s*$/i, '').trim()
    if (/bean/i.test(rawObj) || /bean/i.test(low)) return 'I want to see the bean grow'
    if (/seed/i.test(rawObj)) return 'I want to see the seed sprout'
    return rawObj ? `I want to see the ${rawObj} grow` : 'I want to see something grow'
  }
  if (/^find (?:an? )?answer\b/.test(low)) {
    const topic = low.match(/\babout\s+([a-z][a-z -]{1,30}?)\s*$/)?.[1]?.trim()
    return topic ? `I want to see what works for ${topic}` : 'I want to see what works for this'
  }
  if (/^paint\s+/.test(low)) {
    const obj = w.replace(/^paint\s+/i, '').replace(/^(?:the|a|an)\s+/i, '').trim()
    return obj ? `I want to see the ${obj} on paper` : 'I want to see a picture on paper'
  }
  if (/\bsit\b|\bgentle\b|\bbefore planting\b/.test(low)) return 'I want to feel calm and ready for the day'
  if (/^walk\s+to\s+/.test(low)) {
    const place = w.replace(/^walk\s+to\s+/i, '').replace(/^(?:the|a|an)\s+/i, '').trim()
    return place ? `I want to see the ${place} up close` : 'I want to see where the path leads'
  }
  if (/^look\s+at\s+/.test(low)) {
    const thing = w.replace(/^look\s+at\s+/i, '').trim()
    return thing ? `I want to see ${/^(?:the|a|an|my)\b/i.test(thing) ? thing : `the ${thing}`} clearly` : 'I want to see what is in front of me'
  }
  if (/^water\s+/.test(low)) {
    const thing = w.replace(/^water\s+/i, '').trim()
    return `I want to see ${/^(?:the|a|an|my)\b/i.test(thing) ? thing : `the ${thing}`} grow`
  }
  if (/^smooth\s+/.test(low)) {
    const thing = w.replace(/^smooth\s+/i, '').trim()
    return `I want to see ${thing || 'the sand'} smooth and even`
  }
  if (/^dig\s+/.test(low)) {
    const thing = w.replace(/^dig\s+/i, '').replace(/^in\s+/i, '').trim()
    return `I want to see ${thing || 'the soil'} turned over`
  }
  if (/^rest\b|watch the light/.test(low)) return 'I want to feel rested and steady'
  if (/^make or mend\b|^make something\b/.test(low)) return 'I want to see the making take shape in my hands'
  if (/^find an answer to my question\b/.test(low)) return 'I want to see what works for this'
  return 'I want to see a real result from my work'
}

/** True when a part why is allowed for its what: plain, fits, and says what he gets. */
export const partWhyGood = (what: unknown, why: unknown): boolean => {
  const line = plainPlanWhy(why)
  if (!line || !isPlainVoiceNote(line)) return false
  if (sayLineBad(line)) return false
  if (partWhyRepeatsWhat(what, line)) return false
  if (!reasonMatchesWhat(line, what)) return false
  return true
}

/** The exact plain part reason: what he gets from the part, one plain sentence. */
export const partWhyFor = (what: string, ...candidates: unknown[]): string => {
  for (const c of candidates) {
    const line = plainPlanWhy(c)
    if (line && isPlainVoiceNote(line) && reasonMatchesWhat(line, what) && !partWhyRepeatsWhat(what, line)) return line
  }
  return benefitWhyFor(what)
}

const partCoversHour = (p: Pick<DayPart, 'startHour' | 'endHour'>, hour: number): boolean =>
  Number.isFinite(p.startHour) && Number.isFinite(p.endHour) && hour >= Number(p.startHour) && hour < Number(p.endHour)

/** The family of acts a plan part asks for. */
export type PartActFamily = 'make' | 'read' | 'garden' | 'tidy' | 'quiet'

const PART_FAMILY_ACTS: Record<PartActFamily, string[]> = {
  make: ['paint', 'build', 'plant', 'write', 'page', 'draw', 'sculpt', 'carve', 'weave', 'sow', 'sowtray', 'hangswing', 'hangfeeder', 'addthing', 'paintthing', 'arrange', 'pots', 'potmove', 'dig', 'weed', 'water', 'pick', 'tend'],
  read: ['lookup', 'readboard', 'readnotice', 'examine', 'look', 'readback', 'ask'],
  garden: ['plant', 'water', 'weed', 'prune', 'rake', 'pick', 'tend', 'pickgreens', 'mist', 'sowtray', 'pullweeds', 'dig', 'sow'],
  tidy: ['tidy', 'sweepflags', 'sweepbridge', 'sweepash', 'sweeppath', 'mend', 'mendbridge', 'mendplank', 'clean', 'sortnotice', 'coilrope', 'stack', 'arrange'],
  quiet: ['sit', 'rest', 'porch', 'lakeside', 'ponder', 'sky', 'look', 'touchwater'],
}

/** The act family a part sentence names, or null for an ordinary part. */
export function partFamilyOf(what: unknown): PartActFamily | null {
  const w = normPartText(what)
  if (!w) return null
  if (/\b(make|making|build|building|paint|painting|draw|drawing|write|writing|sculpt|statue|carve|weave|craft|something real|hands)\b/.test(w)) return 'make'
  if (/\b(read|reading|notice|notices|answer|answers|question|questions|brush|brushes|study|look up|board)\b/.test(w)) return 'read'
  if (/\b(garden|greenhouse|seed|seedling|bean|plant|planting|water|weed|prune|grow|row)\b/.test(w)) return 'garden'
  if (/\b(tidy|clean|sweep|mend|repair|sort|clear|wash)\b/.test(w)) return 'tidy'
  if (/\b(rest|sit|sleep|gentle|quiet|slow|calm|pause)\b/.test(w)) return 'quiet'
  return null
}

export const partFamilyActs = (family: PartActFamily): string[] => [...PART_FAMILY_ACTS[family]]

/** The act family of the part that is open in the local hour now, if it has one. */
export function openPartFamilyFor(
  state: CreatureState,
  hour: number = hourNow(state),
): { family: PartActFamily; acts: string[]; what: string; rhythm?: boolean } | null {
  const parts = state.plan?.parts ?? []
  const running =
    parts.find((p) => p && partIsOpen(p) && p.status !== 'paused' && partCoversHour(p, hour)) ??
    parts.find((p) => p && partIsOpen(p) && partCoversHour(p, hour))
  if (!running) return null
  // A saved rhythm part carries its own short closed act list. Blocked acts are
  // removed so the next act in the list is chosen and nothing repeats.
  if (Array.isArray(running.acts) && running.acts.length) {
    const blocked = new Set<string>(running.blockedActs ?? [])
    for (const b of state.blockedActs ?? []) {
      if (b && b.action && normPartText(b.part) === normPartText(running.what)) blocked.add(b.action)
    }
    const openActs = running.acts.filter((a) => !blocked.has(a))
    const family = partFamilyOf(running.what) ?? 'make'
    return { family, acts: openActs, what: running.what, rhythm: true }
  }
  const family = partFamilyOf(running.what)
  return family ? { family, acts: partFamilyActs(family), what: running.what } : null
}

/** True when an open part that covers the local hour is running or planned. */
export const openWindowHasRun = (parts: Pick<DayPart, 'status' | 'startHour' | 'endHour'>[] | undefined, hour: number): boolean =>
  (parts ?? []).some((p) => p && partIsOpen(p as DayPart) && p.status !== 'paused' && partCoversHour(p, hour))

/** True when a later window is planned while the open window's part is paused. */
export const laterWindowPlannedWhileOpenPaused = (
  parts: Pick<DayPart, 'status' | 'startHour' | 'endHour'>[] | undefined,
  hour: number,
): boolean => {
  const list = parts ?? []
  const openPaused = list.some((p) => p && partIsOpen(p as DayPart) && p.status === 'paused' && partCoversHour(p, hour))
  if (!openPaused) return false
  return list.some(
    (p) =>
      p &&
      partIsOpen(p as DayPart) &&
      p.status === 'planned' &&
      Number.isFinite(p.startHour) &&
      Number(p.startHour) > hour &&
      !partCoversHour(p, hour),
  )
}

/** Keep a pause lift time inside the part's own window. */
export function clampPauseUntil(
  part: Pick<DayPart, 'startHour' | 'endHour'>,
  now: Date,
  hour: number,
  liftMs: number,
): string {
  if (!Number.isFinite(part.startHour) || !Number.isFinite(part.endHour)) return new Date(liftMs).toISOString()
  const nowMs = now.getTime()
  const startMs = nowMs + (Number(part.startHour) - hour) * 3_600_000
  const endMs = nowMs + (Number(part.endHour) - hour) * 3_600_000
  const lo = Math.max(startMs + 60_000, nowMs + 1000)
  let hi = endMs - 60_000
  if (hi < lo) hi = Math.max(startMs + 1000, endMs - 1000)
  if (hi <= lo) return new Date(Math.min(liftMs, endMs - 1000)).toISOString()
  return new Date(Math.min(Math.max(liftMs, lo), hi)).toISOString()
}

/** True when a paused part's lift time sits inside its own window. */
export const pauseUntilInsideWindow = (p: Pick<DayPart, 'status' | 'startHour' | 'endHour' | 'pausedUntil'>): boolean => {
  if (p.status !== 'paused' || !p.pausedUntil || !Number.isFinite(Date.parse(p.pausedUntil))) return false
  if (!Number.isFinite(p.startHour) || !Number.isFinite(p.endHour)) return true
  const ms = Date.parse(p.pausedUntil)
  const h = localHour(new Date(ms))
  return h >= Number(p.startHour) && h < Number(p.endHour)
}

/** True when every open part in a plan is paused. */
export const allOpenPartsPaused = (parts: Pick<DayPart, 'status'>[] | undefined): boolean => {
  const open = (parts ?? []).filter((p) => p && p.status !== 'dropped' && p.status !== 'missed' && p.status !== 'done')
  return open.length > 0 && open.every((p) => p.status === 'paused')
}

/** When a pause lifts: soon enough to return in the same or the next window. */
export const pauseLiftAt = (now: Date): string =>
  new Date(now.getTime() + 20 * 60_000).toISOString()



/**
 * Repair the stored pause state at tick start: every pause records when it
 * began and when it lifts, every pause has a real plain note, and a part in
 * the open window runs. Never all parts paused.
 */
export function repairPausedParts(
  parts: DayPart[],
  hour: number,
  now: Date = new Date(),
): { parts: DayPart[]; changes: string[]; partIndex: number | null } {
  const out = parts.map((p) => ({ ...p }))
  const changes: string[] = []
  const isOpen = (p: DayPart): boolean => partIsOpen(p)
  if (!out.some(isOpen)) return { parts: out, changes, partIndex: null }
  for (let i = 0; i < out.length; i++) {
    const p = out[i]!
    if (p.status !== 'paused') continue
    let q: DayPart = { ...p }
    if (!q.pausedAt || !Number.isFinite(Date.parse(q.pausedAt))) {
      q.pausedAt = q.revisedAt && Number.isFinite(Date.parse(q.revisedAt)) ? q.revisedAt : now.toISOString()
      changes.push(`recorded pause start for "${q.what}"`)
    }
    const rawLiftMs = q.pausedUntil && Number.isFinite(Date.parse(q.pausedUntil))
      ? Date.parse(q.pausedUntil)
      : Date.parse(pauseLiftAt(now))
    const boundedLift = clampPauseUntil(q, now, hour, rawLiftMs)
    if (q.pausedUntil !== boundedLift) {
      q.pausedUntil = boundedLift
      changes.push(`kept the pause lift inside the window for "${q.what}"`)
    }
    const wantedNote = pausedPartNote(q.what, q.why)
    if (String(q.note ?? '') !== wantedNote) {
      q.note = wantedNote
      changes.push(`gave the paused part "${q.what}" its own why and pause line`)
    }
    const windowStartMs =
      Number.isFinite(q.startHour) ? now.getTime() + (Number(q.startHour) - hour) * 3_600_000 : now.getTime()
    if (windowStartMs <= now.getTime() && Date.parse(q.pausedUntil) <= now.getTime()) {
      q = {
        ...q,
        status: 'planned',
        note: partWhyFor(q.what, q.why),
        revisedAt: now.toISOString(),
        pausedAt: undefined,
        pausedUntil: undefined,
      }
      changes.push(`resumed paused part "${q.what}" when its pause lifted`)
    }
    out[i] = q
  }
  const openNow = (): number[] => out.map((p, i) => ({ p, i })).filter(({ p }) => isOpen(p)).map(({ i }) => i)
  let covering = out.findIndex((p) => isOpen(p) && partCoversHour(p, hour))
  if (covering < 0) {
    const moveIdx = openNow()[0] ?? -1
    if (moveIdx >= 0) {
      const slot = windowAtHour(hour)
      const q = out[moveIdx]!
      out[moveIdx] = { ...q, at: slot.at, startHour: slot.startHour, endHour: slot.endHour }
      changes.push(`moved "${q.what}" into the open window`)
      covering = moveIdx
    }
  }
  // The open window holds work: prefer a running part there, else resume the paused one.
  const runningCover = out.findIndex((p) => isOpen(p) && partCoversHour(p, hour) && p.status !== 'paused')
  let runIdx = runningCover >= 0 ? runningCover : covering >= 0 ? covering : openNow()[0] ?? -1
  if (runIdx >= 0 && out[runIdx]!.status === 'paused') {
    const q = out[runIdx]!
    out[runIdx] = {
      ...q,
      status: 'planned',
      note: partWhyFor(q.what, q.why),
      revisedAt: now.toISOString(),
      pausedAt: undefined,
      pausedUntil: undefined,
    }
    changes.push(`made the part in the open window run: "${q.what}"`)
  }
  // While the open part is paused, no later window may be planned.
  if (laterWindowPlannedWhileOpenPaused(out, hour)) {
    for (let i = 0; i < out.length; i++) {
      const p = out[i]!
      if (!isOpen(p) || p.status !== 'planned' || partCoversHour(p, hour)) continue
      if (!Number.isFinite(p.startHour) || Number(p.startHour) <= hour) continue
      out[i] = {
        ...p,
        status: 'paused',
        note: pausedPartNote(p.what, p.why),
        pausedAt: p.pausedAt ?? now.toISOString(),
        pausedUntil: clampPauseUntil(p, now, hour, Date.parse(pauseLiftAt(now))),
        revisedAt: now.toISOString(),
      }
      changes.push(`set aside later part "${p.what}" while the open part is paused`)
    }
  }
  if (allOpenPartsPaused(out)) {
    const idx = openNow()[0] ?? -1
    if (idx >= 0) {
      const q = out[idx]!
      out[idx] = {
        ...q,
        status: 'planned',
        note: partWhyFor(q.what, q.why),
        revisedAt: now.toISOString(),
        pausedAt: undefined,
        pausedUntil: undefined,
      }
      changes.push(`resumed a part so not every part is paused: "${q.what}"`)
      if (runIdx < 0) runIdx = idx
    }
  }
  // Paused parts must still record a valid lift time and a plain note.
  for (let i = 0; i < out.length; i++) {
    const p = out[i]!
    if (p.status !== 'paused') continue
    if (!p.pausedUntil || !Number.isFinite(Date.parse(p.pausedUntil))) {
      out[i] = { ...p, pausedUntil: pauseLiftAt(now), pausedAt: p.pausedAt ?? now.toISOString() }
      changes.push(`recorded when the pause lifts for "${p.what}"`)
    }
  }
  return { parts: out, changes, partIndex: runIdx >= 0 ? runIdx : null }
}

const FINITE_VERB_RE = /\b(?:is|are|was|were|has|have|had|does|do|did|can|will|would|should|must|may|might|could|am|want|wants|need|needs|feel|feels|felt|see|sees|saw|look|looks|looked|wait|waits|waited|glow|glows|glowed|shine|shines|shone|sit|sits|sat|stand|stands|stood|grow|grows|grew|move|moves|moved|work|works|worked|stay|stays|stayed|end|ends|ended|begin|begins|began|come|comes|came|go|goes|went|run|runs|ran|keep|keeps|kept|make|makes|made|take|takes|took|give|gives|gave|hold|holds|held|turn|turns|turned|open|opens|opened|close|closes|closed|fall|falls|fell|rise|rises|rose|call|calls|called|tell|tells|told|say|says|said|know|knows|knew|ask|asks|asked|write|writes|wrote|read|reads|paint|paints|painted|rest|rests|rested|walk|walks|walked|think|thinks|thought|try|tries|tried|pull|pulls|pulled|step|steps|stepped|scrape|scrapes|scraped|watch|watches|watched|stay|stays|stayed|live|lives|lived|sleep|sleeps|slept|wake|wakes|woke|wear|wears|wore|eat|eats|ate|drink|drinks|drank|meet|meets|met|catch|catches|caught|drop|drops|dropped|send|sends|sent|remember|remembers|remembered|love|loves|loved|like|likes|liked|miss|misses|missed)\b|[a-z]{3,}ed\b/i

/** True only for a whole plain first-person sentence in his voice. */
export const isWholePlainReason = (text: unknown): boolean => {
  const raw = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (!raw) return false
  if (/\b(the|a|an)\s+(the|a|an)\b/i.test(raw)) return false
  if (/\bI (?:want to|notice) (?:curiosity|curiosities|energy)\b/i.test(raw)) return false
  if (/\bI want to (?:the|a|an|my|some)\b/i.test(raw)) return false
  const line = cleanSentence(text, 30)
  if (!line) return false
  if (sayLineBad(line)) return false
  if (hasMachineVoice(line)) return false
  if (/\b(the|a|an)\s+(the|a|an)\b/i.test(line)) return false
  if (/\bI want to (?:curiosity|curiosities|energy)\b/i.test(line)) return false
  if (/\b(?:the|a|an|to|of|for|and|with|at|on|in|from|about|my|your|its)$/i.test(line.replace(/[.?!]+$/, '').trim())) return false
  if (isCarriedLine(line)) return false
  if (/^(that is where|that's where|this is where|there is where)\b/i.test(line)) return false
  if (/\blean to now\b/i.test(line)) return false
  if (/\b(json|schema|token|tokens|prompt|output|valid|machine)\b/i.test(line)) return false
  if (!/\b(I|I'm|I've|I'd|I'll|my|me|mine|myself)\b/i.test(line)) return false
  // A prefix must take an action verb, never a noun fragment or a clause.
  const want = line.match(/^I (?:want|need|try|hope|plan|have) to\s+([a-z']+)/i)
  if (want && !VERB_WORDS.has(want[1].toLowerCase().replace(/[^a-z']/g, ''))) return false
  const notice = line.match(/^I notice\s+(.+)$/i)
  if (notice) {
    const rest = notice[1].trim()
    if (FINITE_VERB_RE.test(rest)) return false
    if (!/^(?:the|a|an|my|this|that|it|him|her|them)\b/i.test(rest)) return false
  }
  const iWord = line.match(/^I\s+([a-z']+)/i)
  if (iWord) {
    const w = iWord[1].toLowerCase().replace(/[^a-z']/g, '')
    if (!AUX_WORDS.has(w) && !VERB_WORDS.has(w) && !/ed$/.test(w) && !/ing$/.test(w) && w !== 'not' && w !== 'still' && w !== 'just') return false
  }
  const myStart = /^my\b/i.test(line)
  const iVerb = iWord ? VERB_WORDS.has(iWord[1].toLowerCase().replace(/[^a-z']/g, '')) : false
  const hasVerb = FINITE_VERB_RE.test(line) || iVerb
  if (myStart && !hasVerb) return false
  if (!hasVerb) return false
  return true
}

const OBS_VERB_RE =
  /\b(?:is|are|was|were|has|have|had|does|do|did|shows?|leans?|ripples?|reflects?|holds?|carries?|lets?|falls?|drifts?|moves?|glows?|shines?|wears?|faces?|points?|hangs?|lies?|rests?|sits?|stands?|grows?|runs?|flows?|opens?|closes?|turns?|makes?|gives?|takes?|keeps?|seems?|feels?|sounds?|smells?|tastes?|looks?|watches?|waits?|needs?|asks?|calls?|tells?|says?|knows?|wants?|tries?|begins?|ends?|comes?|goes?|pulls?|pushes?|paints?|writes?|reads?|thinks?|works?|plays?|stays?|shifts?|gleams?|dances?|shimmers?|climbs?|stretches?|crosses?|wraps?|covers?)\b|[a-z]{3,}ed\b/i

/** True when the words are a full observation clause with its own subject and verb. */
export const isObservationClause = (raw: unknown): boolean => {
  const text = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return false
  const words = text.split(' ')
  if (words.length < 3) return false
  if (!/^(?:the|a|an|my|this|that|its|his|her|their|these|those|leaves|flowers|clouds|trees|birds|waters?|stones?|grass|light|sky|sun|moon|rain|wind|screen|house|tree|pond|garden)\b/i.test(text)) return false
  if (/^I\b/.test(text)) return false
  return OBS_VERB_RE.test(words.slice(1).join(' '))
}

/**
 * An observation note as one whole sentence, with no "I want to see" glued to
 * a clause that already has its own subject and verb.
 */
export const plainObservationNote = (raw: unknown): string => {
  const original = plainWriting(cleanSentence(raw, 30))
  if (!original) return ''
  // A benefit line such as "I want to see the bean grow" keeps its I want to see.
  if (/^I\s+(?:want|need|like|love|hope|try)\s+to\s+see\s+(?:the\s+)?[a-z0-9 '-]+\s+(?:grow|sprout|bloom|work|take shape)\b/i.test(original))
    return original
  const stripped = original.replace(/^I\s+(?:want|need|like|love|hope|try)\s+to\s+see\s+/i, '').trim()
  const bare = stripped.replace(/[.?!]+$/, '').trim()
  if (!isObservationClause(bare)) return original
  let line = bare.replace(/[.?!]+$/, '')
  // "..., leaves ripple" becomes "... and the leaves ripple"
  line = line.replace(/,\s*(?!and\b|but\b|so\b)([a-z][a-z'-]*)/i, (_m, word: string) => {
    const add = /^(?:the|a|an|my|this|that|his|her|its|their|these|those|some)$/i.test(word) ? '' : 'the '
    return ` and ${add}${word}`
  })
  return cleanSentence(line, 30)
}

const DISTANCE_WHY_RE =
  /\b(?:I am|I'm)\s+(?:at|in|by)\s+(?:the\s+)?[a-z0-9'-]+(?:\s+[a-z0-9'-]+){0,4}\s+(?:now|right now)\b|\b(?:is|are)\s+(?:across|beyond|far from|over)\s+(?:the|this)\b|\bfrom here\b/i

const articleFor = (raw: string): string => {
  const s = raw.trim()
  if (!s) return ''
  if (/^(?:the|a|an|my|your|his|her|its|our|their|this|that|these|those|some|any|all|both|each|every|no|one|two|three|what|something|someone|somebody|nothing|anything|everything|it|him|her|them)\b/i.test(s)) return s
  return `the ${s}`
}

/** Build a full plain first-person sentence that names the real subject. */
export const reasonForSubject = (subject: string): string => {
  if (/^find an answer to my question\b/i.test(clean(subject))) return cleanSentence(`I want to ${clean(subject)}`, 24)
  if (/^answer my ask\b|\ba-\d{3,}\b/i.test(subject)) {
    const q = clean(subject).match(/:\s*"([^"]+)"/)?.[1] ?? ''
    const topic = askTopicOf(q)
    return topic ? `I want to find an answer to my question about ${topic}` : 'I want to find an answer to my question'
  }
  if (/\bI want to see It\b|^It\b/.test(clean(subject))) return 'I want to look at what is here'
  if (/[?\"\u201c\u201d]|\bhow do i\b|\bwhat is\b|\bthe\s+(?:how|what|why|where|when|who|which)\b/i.test(subject))
    return 'I want to follow what pulls me now'
  let s = cleanSentence(subject, 12).replace(/[.,;:!?]+$/, '').trim()
  if (!s) return 'I want to follow what pulls me now'
  if (/^energy\b/i.test(s)) return 'I feel full of energy before the day ends'
  s = s
    .replace(/^(?:my\s+|the\s+)?curiosit(?:y|ies)\s+about\s+/i, '')
    .replace(/^curious\s+about\s+/i, '')
  const gerunds: Record<string, string> = {
    walking: 'walk', sitting: 'sit', roosting: 'roost', smoothing: 'smooth', digging: 'dig',
    painting: 'paint', drawing: 'draw', turning: 'turn', carrying: 'carry', filling: 'fill',
    loading: 'load', pushing: 'push', piling: 'pile', scraping: 'scrape', examining: 'examine',
    looking: 'look', checking: 'check', making: 'make', writing: 'write', reading: 'read',
    resting: 'rest', working: 'work', sculpting: 'sculpt', sorting: 'sort', tidying: 'tidy',
    cleaning: 'clean', sweeping: 'sweep', picking: 'pick', watering: 'water', planting: 'plant',
    pruning: 'prune', weaving: 'weave', folding: 'fold', cooking: 'cook', singing: 'sing',
    listening: 'listen', answering: 'answer', following: 'follow', watching: 'watch',
    pondering: 'ponder', wondering: 'wonder', thinking: 'think', playing: 'play',
  }
  s = s.replace(/^([a-z]+ing)\b/i, (m, w: string) => gerunds[w.toLowerCase()] ?? m)
  if (/^(?:walk|look|check|make|paint|rest|take|answer|sit|read|write|plant|water|tend|mend|tidy|wonder|think|ponder|visit|watch|keep|find|follow|see|go|put|bring|hold|turn|sort|pick|clear|draw|fold|carry|greet|eat|drink|sleep|wake|stand|wait|listen|ask|share|grow|cook|clean|fix|help|play|sing|work|move|scrape|float|unpin|pin|smooth|dig|fill|load|push|pile|sculpt|rake|weed|stack|examine|shovel|carve|trim|harvest|sweep|roost)\b/i.test(s)) {
    return cleanSentence(`I want to ${s}`, 24)
  }
  if (isObservationClause(s)) return plainObservationNote(s)
  let obj = articleFor(s)
  obj = obj.replace(/^((?:the|a|an)\s+[a-z]+(?:\s+[a-z]+)?)\s+and\s+([a-z]+)$/i, '$1 and its $2')
  return cleanSentence(`I want to see ${obj}`, 24)
}

const subjectPhrase = (line: string): string => {
  const m = line.match(
    /\b(?:is|are|was|were|has|have|had|does|do|did|feels?|seems?|waits?|needs?|asks?|glows?|shines?|sits?|stands?|grows?|moves?|works?|stays?|ends?|begins?|comes?|goes?|runs?|keeps?|makes?|takes?|gives?|holds?|turns?|opens?|closes?|falls?|rises?|calls?|tells?|says?|looks?|watches?|rests?|walks?|paints?|writes?|reads?|thinks?|knows?|wants?|tries?|pulled?|pull)\b/i,
  )
  if (!m || m.index === undefined || m.index <= 0) return ''
  return line.slice(0, m.index).trim()
}

/** Every plan why is a whole plain first-person sentence in his voice. */
export const plainPlanWhy = (raw: unknown): string => {
  let line = plainWriting(cleanSentence(raw, 22))
  if (!line || isCarriedLine(line)) return ''
  if (sayLineBad(line)) return ''
  if (/^(that is where|that's where|this is where|there is where)\b/i.test(line)) return ''
  if (/\blean to now\b/i.test(line)) return ''
  if (/\b(json|schema|token|tokens|prompt|output|valid|machine)\b/i.test(line)) return ''
  if (hasMachineVoice(line)) {
    const afterColon = line.includes(':') ? line.slice(line.indexOf(':') + 1).trim() : ''
    const wantM = line.match(/\bI want to\s+(.+?)(?:[.,;]|$)/i)
    const thing = (afterColon || (wantM ? wantM[1].trim() : '')).replace(/[.,;:!?]+$/, '').trim()
    return thing ? reasonForSubject(thing) : ''
  }
  line = line
    .replace(/\byourself\b/gi, 'myself')
    .replace(/\byour\b/gi, 'my')
    .replace(/\byou\b/gi, 'I')
  if (DISTANCE_WHY_RE.test(line)) return ''
  const seenClause = line.match(/^I\s+(?:want|need|like|love|hope|try)\s+to\s+see\s+(.+)$/i)
  if (seenClause && isObservationClause(seenClause[1])) return plainObservationNote(line)
  if (isObservationClause(line)) return plainObservationNote(line)
  if (isWholePlainReason(line)) return cleanSentence(line, 24)
  // "curiosity about the skiff and rope" becomes "I want to see the skiff and its rope".
  let m = line.match(/^(?:I\s+(?:want|need|try|hope|plan)(?:\s+to)?\s+)?(?:my\s+)?curiosit(?:y|ies)\s+about\s+(.+)$/i)
  if (!m) m = line.match(/^(?:I\s+(?:want|need|try|hope|plan)(?:\s+to)?\s+)?curious\s+about\s+(.+)$/i)
  if (m) return reasonForSubject(m[1])
  if (/\benergy\b/i.test(line) && /\b(full|high|up)\b/i.test(line)) return 'I feel full of energy before the day ends'
  // A prefix before a noun or clause is rewritten, never glued.
  m = line.match(/^I\s+(?:want|need|try|hope|plan|have)\s+to\s+(.+)$/i)
  if (m) {
    const rest = m[1].trim()
    const first = rest.split(/\s+/)[0]!.toLowerCase().replace(/[^a-z']/g, '')
    if (VERB_WORDS.has(first)) return cleanSentence(line, 24)
    return reasonForSubject(rest)
  }
  m = line.match(/^I\s+notice\s+(.+)$/i)
  if (m) {
    const rest = m[1].trim()
    return reasonForSubject(subjectPhrase(rest) || rest)
  }
  if (/^to\s+/i.test(line)) {
    const rest = line.replace(/^to\s+/i, '')
    const first = rest.split(/\s+/)[0]!.toLowerCase().replace(/[^a-z']/g, '')
    if (VERB_WORDS.has(first)) return cleanSentence(`I want to ${rest}`, 24)
  }
  const subj = subjectPhrase(line)
  if (subj) return reasonForSubject(subj)
  return reasonForSubject(line)
}

/** Clauses of a reason line, used to stop a repeated opening or sentence. */
const reasonClausesOf = (line: unknown): string[] =>
  plainWriting(String(line ?? ''))
    .replace(/[.?!]+$/g, '')
    .trim()
    .toLowerCase()
    .split(/\s*,\s*and\s+|\s*;\s*|\s*,\s+/)
    .map((c) => c.trim())
    .filter(Boolean)

/**
 * A fresh plain first-person planWhy for a pick: never blank, never equal to
 * because, and never repeating a clause used in this window or just before.
 */
export function freshPlanWhy(args: {
  state: CreatureState
  choice?: PlanDecision['choice'] | string
  chosen?: PlanAct
  partWhat?: string
  partText?: string
  why?: string
  fallback?: string
  need?: string
  now?: Date
}): string {
  const now = args.now ?? new Date()
  if (args.need && args.why) {
    const needLine = cleanSentence(plainPlanWhy(args.why), 30).trim()
    if (needLine && /\b(I|I'm|I've|I'd|I'll|my|me|mine|myself)\b/i.test(needLine) && !sayLineBad(needLine)) return needLine
  }
  const chosen: PlanAct = args.chosen ?? ({} as PlanAct)
  const choice = String(args.choice ?? 'follow') as PlanDecision['choice']
  const partWhat = plainWriting(String(args.partWhat ?? '')).replace(/[.!?]+$/, '').trim()
  const because = plainWriting(String(chosen.because ?? ''))
  const cutoff = now.getTime() - 60 * 60_000
  const all = args.state.decisions ?? []
  const used: string[] = []
  if (because) used.push(because)
  for (const d of all) {
    const at = Date.parse(String(d.at ?? ''))
    if (Number.isFinite(at) && at < cutoff) continue
    for (const raw of [d.because, (d as unknown as { planWhy?: string }).planWhy]) {
      const line = plainWriting(String(raw ?? ''))
      if (line && !used.some((u) => u.toLowerCase() === line.toLowerCase())) used.push(line)
    }
  }
  const usedLines = new Set(used.map((u) => u.toLowerCase()))
  const usedClauses = new Set(used.flatMap((u) => reasonClausesOf(u)))
  const acceptable = (raw: string): string => {
    const line = cleanSentence(raw, 30).trim()
    if (!line || !/\b(I|I'm|I've|I'd|I'll|my|me|mine|myself)\b/i.test(line)) return ''
    if (sayLineBad(line)) return ''
    const key = line.toLowerCase()
    if (usedLines.has(key)) return ''
    if (reasonClausesOf(line).some((c) => usedClauses.has(c))) return ''
    if (because && line.toLowerCase() === because.toLowerCase()) return ''
    if (!isActSentence(line) && recentSayUsed(args.state, line)) return ''
    return line
  }
  const rawCandidates = [
    args.why,
    chosen.planWhy,
    chosen.notice,
    chosen.think,
    chosen.consider,
    chosen.interest,
    chosen.next,
    chosen.because && plainPlanWhy(chosen.because) !== because ? plainPlanWhy(chosen.because) : '',
    args.fallback,
  ]
  const actTokens = new Set(
    [chosen.action ?? '', chosen.doing ?? '', ...Object.values((chosen.params ?? {}) as Record<string, unknown>)].join(' ')
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3),
  )
  const rememberPick = (line: string): string => {
    if (line) rememberRecentSay(args.state, [line], now.toISOString())
    return line
  }
  for (const raw of rawCandidates) {
    if (!raw) continue
    const rawText = String(raw).trim()
    const fromChoice = rawText === String(chosen.planWhy ?? '').trim() || rawText === String(chosen.notice ?? '').trim() || rawText === String(chosen.think ?? '').trim()
    if (!args.why && fromChoice) {
      const words = rawText.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length >= 3)
      if (!words.some((w) => actTokens.has(w))) continue
    }
    const plain = plainPlanWhy(raw)
    const ok = acceptable(plain || (String(raw).trim().match(/^I\b/i) ? String(raw) : ''))
    if (ok) return rememberPick(ok)
  }
  const main = plainPlanWhyFor(chosen.action ?? '', (chosen.params ?? {}) as Record<string, unknown>, partWhat, choice, String(args.state.place ?? ''))
  const bases: string[] = [main]
  if (choice === 'follow') {
    bases.push(main)
  } else if (choice === 'break' || choice === 'drop') {
    bases.push(plainPlanWhyFor(chosen.action ?? '', (chosen.params ?? {}) as Record<string, unknown>, '', 'break', String(args.state.place ?? '')))
  } else if (choice === 'replan') {
    const need = String(args.need ?? '').trim()
    if (need) bases.push(`I make room for ${need}`)
  }
  bases.push(main)
  const suffixes = ['', ' this time', ' once more', ' again']
  for (const base of bases) {
    const stem = base.replace(/\s+now$/i, '').trim()
    for (const suffix of suffixes) {
      const line = suffix ? `${stem}${suffix}` : base
      const ok = acceptable(line)
      if (ok) return rememberPick(ok)
    }
  }
  return rememberPick(main || 'I look at what is in front of me')
}

/** A fresh reason from this block's own words, never the carried line, and always first person. */
const freshPullWhy = (chosen: PlanAct, fallback: string, state: CreatureState, now: Date, partWhat: string, choice: string, need = ''): string =>
  freshPlanWhy({ state, choice, chosen, partWhat, why: '', fallback, need, now })

/**
 * Record how this pick used the plan. A break must leave a fresh plain reason
 * from this block and the part revised or dropped; add/revise/drop are always
 * open. Once a part is dropped it stays dropped for this block; the next pick
 * works on an active part. A high-need replan wins the first pick of its block.
 */
export function applyPlanDecision(args: {
  state: CreatureState
  chosen: PlanAct
  now: Date
  firstDecision?: boolean
  replan?: { need: string; why: string } | null
}): PlanDecision {
  const { state, chosen, now } = args
  if (!state.plan) return { choice: 'follow', why: freshPlanWhy({ state, choice: 'follow', chosen, partWhat: '', now }), partText: '' }
  const plan = state.plan
  const hour = hourNow(state)
  const parts: DayPart[] = (plan.parts ?? []).map((p) => normalizePartWindow(p, hour, now))
  let dropped: DroppedPart[] = (plan.droppedParts ?? []).map(normalizeDroppedRecord)
  plan.parts = parts
  plan.droppedParts = dropped
  const stored = typeof plan.part === 'number' && plan.part >= 0 && plan.part < parts.length ? plan.part : -1
  let idx = stored >= 0 && partIsOpen(parts[stored]) ? stored : parts.findIndex((p) => partIsOpen(p))
  const open = plan.openTime === true || plan.part === null || idx < 0
  if (open) idx = -1
  let part = idx >= 0 ? parts[idx] : null
  let partText = part ? planPartText(part) : ''
  const explicitRaw = String(chosen.planChoice ?? '').trim().toLowerCase()
  const explicit = ['follow', 'break', 'revise', 'drop', 'add'].includes(explicitRaw)
    ? (explicitRaw as 'follow' | 'break' | 'revise' | 'drop' | 'add')
    : ''
  // A paused part whose window has closed is the part in front of him again:
  // at the next window a mismatched act or an explicit drop drops it with a
  // fresh plain reason. While its window is open it stays paused.
  if (!part && open) {
    const pausedIdx = (() => {
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i] && parts[i].status === 'paused') return i
      return -1
    })()
    if (pausedIdx >= 0) {
      const paused = parts[pausedIdx]
      const w = windowForAt(paused.at, hour)
      const start = Number.isFinite(paused.startHour) ? Number(paused.startHour) : w?.startHour ?? 12
      const end = Number.isFinite(paused.endHour) ? Number(paused.endHour) : w?.endHour ?? 15
      const pausedOpen = hour >= start && hour < end
      if (explicit === 'drop' || explicit === 'revise' || (!explicit && !pausedOpen)) {
        idx = pausedIdx
        part = paused
        partText = planPartText(paused)
      }
    }
  }
  const plainWhy = (fallback: string): string => freshPullWhy(chosen, fallback, state, now, part?.what ?? '', explicit || 'break')
  // The saved rhythm runs the day itself. While a part is open he fills only
  // the subject inside it: he never invents or swaps a goal, and a mismatch is
  // not a break, pause or drop. The part closes only on time, goal or blocked.
  if (plan.rhythm) {
    const why = freshPlanWhy({
      state,
      choice: explicit || 'follow',
      chosen,
      partWhat: part?.what ?? '',
      partText,
      why: clean(chosen.planWhy),
      now,
    })
    plan.part = part && idx >= 0 ? idx : null
    plan.openTime = !part || idx < 0
    plan.partNote = why
    plan.parts = parts
    return { choice: explicit || 'follow', why, partText }
  }
  const windowBounds = (p: DayPart): { start: number; end: number } => {
    const w = windowForAt(p.at, hour)
    const start = Number.isFinite(p.startHour) ? Number(p.startHour) : w?.startHour ?? 12
    const end = Number.isFinite(p.endHour) ? Number(p.endHour) : w?.endHour ?? 15
    return { start, end }
  }
  // A part is only dropped after its own window has ended. Before or inside its
  // window a break pauses it so he can return to it.
  const windowEnded = (p: DayPart): boolean => hour >= windowBounds(p).end
  const pausePart = (p: DayPart, why: string): void => {
    const note = pausedPartNote(p.what, p.why)
    const pausingOpen = partCoversHour(p, hour)
    parts[idx] = {
      ...p,
      status: 'paused',
      note,
      revisedAt: now.toISOString(),
      pausedAt: now.toISOString(),
      pausedUntil: clampPauseUntil(p, now, hour, Date.parse(pauseLiftAt(now))),
    }
    dropped = dropped.filter((r) => normPartText(r.what) !== normPartText(p.what))
    // The open window holds work. While its part is paused, no later window
    // may be planned; the next part that runs is in the open window, or the
    // open part resumes.
    let nextIdx = choosePartIndex(parts, hour)
    if (pausingOpen) {
      const sameIdx = parts.findIndex((q, i) => i !== idx && partIsOpen(q) && q.status !== 'paused' && partCoversHour(q, hour))
      if (sameIdx >= 0) {
        for (let j = 0; j < parts.length; j++) {
          const q = parts[j]!
          if (!partIsOpen(q) || q.status !== 'planned' || partCoversHour(q, hour)) continue
          if (!Number.isFinite(q.startHour) || Number(q.startHour) <= hour) continue
          parts[j] = {
            ...q,
            status: 'paused',
            note: pausedPartNote(q.what, q.why),
            pausedAt: now.toISOString(),
            pausedUntil: clampPauseUntil(q, now, hour, Date.parse(pauseLiftAt(now))),
            revisedAt: now.toISOString(),
          }
        }
        nextIdx = sameIdx
      } else {
        parts[idx] = {
          ...parts[idx]!,
          status: 'planned',
          note: partWhyFor(p.what, p.why),
          pausedAt: undefined,
          pausedUntil: undefined,
          revisedAt: now.toISOString(),
        }
        nextIdx = idx
      }
    } else {
      const coverRun = parts.findIndex((q) => partIsOpen(q) && q.status !== 'paused' && partCoversHour(q, hour))
      if (coverRun >= 0) nextIdx = coverRun
    }
    // If every open part would be paused, another open part runs now.
    if (allOpenPartsPaused(parts) && parts.filter(partIsOpen).length > 1) {
      const sameRun = parts.findIndex((q) => partIsOpen(q) && partCoversHour(q, hour))
      nextIdx = sameRun >= 0 ? sameRun : parts.findIndex((q, i) => i !== idx && partIsOpen(q))
      if (nextIdx >= 0) {
        const q = parts[nextIdx]
        parts[nextIdx] = { ...q, status: 'planned', pausedAt: undefined, pausedUntil: undefined, note: partWhyFor(q.what, q.why), revisedAt: now.toISOString() }
      } else nextIdx = choosePartIndex(parts, hour)
    }
    plan.part = nextIdx
    plan.openTime = false
    plan.partNote = why
    commit()
  }

  const commit = (): void => {
    plan.parts = parts
    plan.droppedParts = dropped
  }
  const logDrop = (p: DayPart, why: string): void => {
    dropped = addDropped(dropped, p, why, now)
  }
  const setOpenTime = (why: string): void => {
    const active = parts.findIndex((p) => partIsOpen(p))
    if (active >= 0) {
      plan.part = choosePartIndex(parts, hour)
      plan.openTime = false
    } else {
      plan.part = null
      plan.openTime = true
    }
    plan.partNote = why
    commit()
  }
  const reopen = (i: number, why: string): void => {
    if (!parts[i]) return
    if (!partIsOpen(parts[i])) {
      const slot = windowForNewPart(parts[i].at, hour)
      const ownWhy = partWhyFor(parts[i].what, parts[i].why)
      parts[i] = {
        ...parts[i],
        at: slot.at,
        startHour: slot.startHour,
        endHour: slot.endHour,
        why: ownWhy,
        status: 'changed',
        note: ownWhy,
        revisedAt: now.toISOString(),
        pausedAt: undefined,
        pausedUntil: undefined,
      }
    }
    dropped = dropped.filter((r) => normPartText(r.what) !== normPartText(parts[i].what))
    plan.part = i
    plan.openTime = false
    plan.partNote = why
  }
  const addOrReopen = (what: string, at: string, why: string, partWhy: string): number => {
    if (looksLikeAskPart(what) && !storedAskForPart(state, what)) {
      plan.partNote = why
      return -1
    }
    const existing = parts.findIndex((p) => normPartText(p.what) === normPartText(what))
    if (existing >= 0) {
      reopen(existing, why)
      return existing
    }
    if (parts.length >= MAX_PLAN_PARTS) {
      plan.partNote = why
      return -1
    }
    const logIdx = dropped.findIndex((r) => normPartText(r.what) === normPartText(what))
    if (logIdx >= 0) {
      const rec = dropped[logIdx]
      dropped = dropped.filter((_, i) => i !== logIdx)
      const slot = windowForNewPart(at || rec.at || timeWord(hour), hour)
      const ownWhy = partWhyFor(rec.what || what, partWhy, rec.why)
      parts.push({
        at: slot.at,
        startHour: slot.startHour,
        endHour: slot.endHour,
        what: rec.what || what,
        why: ownWhy,
        status: 'changed',
        note: ownWhy,
        revisedAt: now.toISOString(),
        pausedAt: undefined,
        pausedUntil: undefined,
      })
    } else {
      const slot = windowForNewPart(at || timeWord(hour), hour)
      const ownWhy = partWhyFor(what, partWhy)
      parts.push({
        at: slot.at,
        startHour: slot.startHour,
        endHour: slot.endHour,
        what,
        why: ownWhy,
        status: 'added',
        note: ownWhy,
        revisedAt: now.toISOString(),
        pausedAt: undefined,
        pausedUntil: undefined,
      })
    }
    const i = parts.length - 1
    plan.part = i
    plan.openTime = false
    plan.partNote = why
    return i
  }
  const addFuturePart = (what: string, partWhy: string): number => {
    if (!what) return -1
    if (looksLikeAskPart(what) && !storedAskForPart(state, what)) return -1
    const existing = parts.findIndex((p) => partIsOpen(p) && normPartText(p.what) === normPartText(what))
    if (existing >= 0) return existing
    if (parts.length >= MAX_PLAN_PARTS) return -1
    const endHour = part && partCoversHour(part, hour) ? Number(part.endHour ?? hour) : hour
    const slot = nextFreeWindowAfter(endHour, parts)
    if (!slot) return -1
    const ownWhy = partWhyFor(what, partWhy)
    parts.push({
      at: slot.at,
      startHour: slot.startHour,
      endHour: slot.endHour,
      what,
      why: ownWhy,
      status: 'added',
      note: ownWhy,
      revisedAt: now.toISOString(),
      pausedAt: undefined,
      pausedUntil: undefined,
    })
    return parts.length - 1
  }

  // A pressing need changed the plan before the pick; the first pick of the
  // block carries that replan and the reason naming the need.
  if (args.replan && args.firstDecision) {
    commit()
    const why = freshPlanWhy({
      state,
      choice: 'replan',
      chosen,
      partWhat: part?.what ?? '',
      why: args.replan.why,
      fallback: `I feel the ${args.replan.need} need and I want to follow it`,
      need: args.replan.need,
      now,
    })
    plan.partNote = why
    return { choice: 'replan', why, partText }
  }

  if (!explicit) {
    if (part && idx >= 0) {
      const openAsk = openAskForPart(state, part.what)
      const servingAsk = Boolean(openAsk) && (chosen.action === 'lookup' || (chosen.action === 'walk' && String(chosen.params?.to ?? '') === 'netcafe'))
      if (planFitsAct(part, chosen) || servingAsk) {
        const why = freshPlanWhy({
          state,
          choice: 'follow',
          chosen,
          partWhat: part.what,
          partText,
          why: openAsk
            ? chosen.action === 'lookup'
              ? 'I am looking up an answer to my question now'
              : 'I am walking to the computer to look for an answer to my question'
            : '',
          now,
        })
        return { choice: 'follow', why, partText }
      }
      const why = plainWhy('I turn to what is in front of me')
      // A break before or inside the part's window pauses it; it never drops it.
      if (!windowEnded(part)) {
        pausePart(part, why)
        return { choice: 'break', why, partText }
      }
      parts[idx] = { ...part, status: 'dropped', note: partWhyFor(part.what, part.why), revisedAt: now.toISOString() }
      logDrop(parts[idx], why)
      setOpenTime(why)
      return { choice: 'break', why, partText }
    }
    return { choice: 'follow', why: freshPlanWhy({ state, choice: 'follow', chosen, partWhat: part?.what ?? '', partText, now }), partText }
  }

  if (explicit === 'follow') {
    if (!part || idx < 0) return { choice: 'follow', why: freshPlanWhy({ state, choice: 'follow', chosen, partWhat: '', partText, now }), partText }
    if (planFitsAct(part, chosen)) {
      const actText = [chosen.doing, chosen.action].filter(Boolean).join(' ')
      const pw = plainPlanWhy(chosen.planWhy)
      const why = freshPlanWhy({
        state,
        choice: 'follow',
        chosen,
        partWhat: part.what,
        partText,
        why: pw && reasonMatchesWhat(pw, actText) ? pw : '',
        now,
      })
      return { choice: 'follow', why, partText }
    }
    // The model said follow but its act clearly belongs to something else: it
    // is a real break with a fresh plain reason, and the part is paused while
    // its window is still ahead or open.
    const why = plainWhy('I turn to what is in front of me')
    if (!windowEnded(part)) {
      pausePart(part, why)
      return { choice: 'break', why, partText }
    }
    parts[idx] = { ...part, status: 'dropped', note: partWhyFor(part.what, part.why), revisedAt: now.toISOString() }
    logDrop(parts[idx], why)
    setOpenTime(why)
    return { choice: 'break', why, partText }
  }

  if (explicit === 'break') {
    const why = plainWhy('I turn to what is in front of me')
    const newWhat = clean(chosen.planPart?.what, 14)
    const at = clean(chosen.planPart?.at, 6)
    const newWhy = plainPlanWhy(chosen.planPart?.why)
    if (part && idx >= 0 && !windowEnded(part)) {
      // The window is ahead or still open: pause the part and keep it. A named
      // new part may only go to the next window; it never swaps the open part.
      pausePart(part, why)
      if (newWhat && normPartText(newWhat) !== normPartText(part.what)) {
        if (partCoversHour(part, hour)) addFuturePart(newWhat, newWhy)
        else addOrReopen(newWhat, at, why, newWhy)
      }
      commit()
      return { choice: 'break', why, partText }
    }
    if (newWhat) {
      if (part && idx >= 0) {
        const dup = parts.findIndex((p, i) => i !== idx && normPartText(p.what) === normPartText(newWhat))
        if (dup >= 0) {
          parts[idx] = { ...part, status: 'dropped', note: partWhyFor(part.what, part.why), revisedAt: now.toISOString() }
          logDrop(parts[idx], why)
          reopen(dup, why)
          dropped = dropped.filter((r) => normPartText(r.what) !== normPartText(parts[dup].what))
        } else {
          const slot = windowForNewPart(at || part.at, hour)
          const ownWhy = partWhyFor(newWhat, newWhy, normPartText(newWhat) === normPartText(part.what) ? part.why : '')
          parts[idx] = {
            ...part,
            at: slot.at,
            startHour: slot.startHour,
            endHour: slot.endHour,
            what: newWhat,
            why: ownWhy,
            status: 'changed',
            note: ownWhy,
            revisedAt: now.toISOString(),
            pausedAt: undefined,
            pausedUntil: undefined,
          }
          dropped = dropped.filter((r) => normPartText(r.what) !== normPartText(newWhat))
          plan.part = idx
          plan.openTime = false
          plan.partNote = why
        }
      } else {
        addOrReopen(newWhat, at, why, newWhy)
      }
      commit()
      return { choice: 'break', why, partText }
    }
    if (part && idx >= 0) {
      parts[idx] = { ...part, status: 'dropped', note: partWhyFor(part.what, part.why), revisedAt: now.toISOString() }
      logDrop(parts[idx], why)
    }
    setOpenTime(why)
    return { choice: 'break', why, partText }
  }

  if (explicit === 'revise') {
    const why = plainWhy('I changed the plan to fit what is real now')
    const newWhat = clean(chosen.planPart?.what, 14)
    const at = clean(chosen.planPart?.at, 6)
    const newWhy = plainPlanWhy(chosen.planPart?.why)
    if (part && idx >= 0 && partCoversHour(part, hour)) {
      // A part that has started cannot change its what or goal until its window ends.
      // A revised part may sit in the next window only.
      if (newWhat && normPartText(newWhat) !== normPartText(part.what)) addFuturePart(newWhat, newWhy)
      plan.partNote = why
      commit()
      return { choice: 'revise', why, partText }
    }
    if (!part || idx < 0) {
      if (newWhat) addOrReopen(newWhat, at, why, newWhy)
      commit()
      return { choice: 'revise', why, partText }
    }
    const dup = newWhat ? parts.findIndex((p, i) => i !== idx && normPartText(p.what) === normPartText(newWhat)) : -1
    if (dup >= 0) {
      reopen(dup, why)
    } else {
      const slot = windowForNewPart(at || part.at, hour)
      const ownWhy = partWhyFor(newWhat || part.what, newWhy, normPartText(newWhat || part.what) === normPartText(part.what) ? part.why : '')
      parts[idx] = {
        ...part,
        at: slot.at,
        startHour: slot.startHour,
        endHour: slot.endHour,
        what: newWhat || part.what,
        why: ownWhy,
        status: 'changed',
        note: ownWhy,
        revisedAt: now.toISOString(),
        pausedAt: undefined,
        pausedUntil: undefined,
      }
      if (newWhat) dropped = dropped.filter((r) => normPartText(r.what) !== normPartText(newWhat))
      plan.part = idx
      plan.openTime = false
      plan.partNote = why
    }
    commit()
    return { choice: 'revise', why, partText }
  }

  if (explicit === 'drop') {
    const why = plainWhy(plainActPhrase(chosen.action ?? '', (chosen.params ?? {}) as Record<string, unknown>, String(state.place ?? '')))
    if (part && idx >= 0 && !windowEnded(part)) {
      // A drop before or inside the window is a pause; the part can be dropped
      // at the next window with a plain first-person reason.
      pausePart(part, why)
      return { choice: 'drop', why, partText }
    }
    if (part && idx >= 0) {
      parts[idx] = { ...part, status: 'dropped', note: partWhyFor(part.what, part.why), revisedAt: now.toISOString() }
      logDrop(parts[idx], why)
    }
    setOpenTime(why)
    return { choice: 'drop', why, partText }
  }

  // explicit === 'add'
  const why = plainWhy('I want to make room for what came up today')
  const what = clean(chosen.planPart?.what, 14)
  const at = clean(chosen.planPart?.at, 6)
  const partWhy = plainPlanWhy(chosen.planPart?.why)
  if (!what) {
    commit()
    plan.partNote = why
    return { choice: 'add', why, partText }
  }
  if (part && idx >= 0 && partCoversHour(part, hour)) {
    // An open window may add a future part or acts, never swap the open part.
    if (normPartText(what) !== normPartText(part.what)) addFuturePart(what, partWhy)
    commit()
    plan.part = idx
    plan.openTime = false
    plan.partNote = why
    return { choice: 'add', why, partText }
  }
  addOrReopen(what, at, why, partWhy)
  commit()
  return { choice: 'add', why, partText }
}

/**
 * Repair stored plan text at tick start: plain-write every shown part sentence,
 * keep an open-window part paused rather than dropped, keep dropped windows and
 * plain notes, and make plan.goal the current part or last act, never a phrase
 * about minutes.
 */
export function tidyDayPlan(state: CreatureState, now: Date = new Date()): string[] {
  const plan = state.plan
  if (!plan) return []
  const rhythmPlan = Boolean(plan.rhythm)
  const changes: string[] = []
  const hour = hourNow(state)
  const cleanField = (obj: Record<string, unknown>, key: string): void => {
    const before = obj[key]
    if (typeof before !== 'string') return
    const after = plainWriting(before)
    if (after !== before) {
      obj[key] = after
      changes.push(`plain-wrote plan ${key}`)
    }
  }
  let parts = (plan.parts ?? []).map((p) => {
    const fixed = { ...p }
    cleanField(fixed as unknown as Record<string, unknown>, 'what')
    if (rhythmPlan && p.status === 'done') return fixed
    const stored = storedAskForPart(state, p.what)
    const why = partWhyFor(p.what, stored ? askPartWhy(stored) : p.why, p.why)
    const note = p.status === 'missed' ? missedPartNote(p) : p.status === 'paused' ? pausedPartNote(fixed.what || p.what, why) : why
    if (why !== p.why) {
      fixed.why = why
      changes.push(`plain-wrote part why "${why}"`)
    }
    if (note !== p.note) {
      fixed.note = note
      changes.push(`gave part "${fixed.what || p.what}" its own why note`)
    }
    return fixed
  })
  let dropped: DroppedPart[] = []
  for (const raw of plan.droppedParts ?? []) {
    if (!raw || !raw.what) continue
    const fixed: DroppedPart = { ...raw }
    cleanField(fixed as unknown as Record<string, unknown>, 'what')
    cleanField(fixed as unknown as Record<string, unknown>, 'why')
    cleanField(fixed as unknown as Record<string, unknown>, 'note')
    const w = windowForAt(fixed.at, hour)
    const start = Number.isFinite(fixed.startHour) ? Number(fixed.startHour) : w?.startHour
    const end = Number.isFinite(fixed.endHour) ? Number(fixed.endHour) : w?.endHour
    if (!rhythmPlan && start !== undefined && end !== undefined && hour < end) {
      const existingIdx = parts.findIndex((p) => normPartText(p.what) === normPartText(fixed.what))
      const restoredPart: DayPart = {
        at: fixed.at,
        what: fixed.what,
        why: partWhyFor(fixed.what, fixed.why),
        startHour: start,
        endHour: end,
        status: 'paused',
        note: pausedPartNote(fixed.what, partWhyFor(fixed.what, fixed.why)),
        revisedAt: fixed.droppedAt ?? now.toISOString(),
      }
      if (existingIdx >= 0) {
        const cur = parts[existingIdx]
        if (!partIsOpen(cur)) {
          parts[existingIdx] = { ...restoredPart, why: cur.why || restoredPart.why }
          changes.push(`kept "${fixed.what}" paused while its window is open`)
        }
      } else {
        parts.push(restoredPart)
        changes.push(`kept "${fixed.what}" paused while its window is open`)
      }
      continue
    }
    if (!Number.isFinite(fixed.startHour) && start !== undefined) fixed.startHour = start
    if (!Number.isFinite(fixed.endHour) && end !== undefined) fixed.endHour = end
    fixed.note = plainPlanWhy(fixed.note) || partWhyFor(fixed.what, fixed.why)
    fixed.why = partWhyFor(fixed.what, fixed.why)
    if ((looksLikeAskPart(fixed.what) || looksLikeAskPart(fixed.why)) && !storedAskForPart(state, fixed.what)) {
      changes.push('removed invented dropped ask part')
      continue
    }
    dropped.push(fixed)
  }
  const synced = rhythmPlan ? { parts, changes: [], askIdx: -1 } : syncAskParts(parts, state, now)
  if (rhythmPlan) dropped = []
  for (const c of synced.changes) changes.push(c)
  parts = synced.parts.map((p) => {
    const fixed: DayPart = { ...p }
    // plain part text: an ask part keeps its plain topic form, never an id or quote
    const ask = storedAskForPart(state, fixed.what)
    const what = ask ? askPartText(ask) : plainPartWhat(fixed.what)
    if (what && what !== fixed.what) {
      fixed.what = what
      changes.push(`plain-wrote part what "${what}"`)
    }
    const rawWhy = String(fixed.why ?? '').replace(/\s*,?\s*and keep making until it feels real\.?$/i, '').replace(/\s*,?\s*and I am pausing my plan\b.*$/i, '').trim()
    const why = partWhyFor(fixed.what, rawWhy, fixed.why)
    if (why !== fixed.why) {
      fixed.why = why
      changes.push(`part why now says what he gets: "${why}"`)
    }
    if (rhythmPlan) return fixed
    let norm = normalizePartWindow(fixed, hour, now)
    if (norm.status === 'paused' && Number.isFinite(norm.endHour) && hour >= Number(norm.endHour)) {
      norm = { ...norm, status: 'missed', note: missedPartNote(norm), revisedAt: now.toISOString() }
      changes.push(`closed paused part "${norm.what}" whose window ended`)
    }
    return norm
  })
  const askIdx = synced.askIdx
  // One open part per window, windows in order, and the open window holds the
  // local hour. A duplicate-window part moves to the next window. A saved
  // rhythm keeps its own six slots and closes parts in workflow.ts.
  if (!rhythmPlan) {
    const preferred = askIdx >= 0 && parts[askIdx] ? askIdx : typeof plan.part === 'number' ? plan.part : -1
    const norm = normalizePlanWindows(parts, hour, preferred)
    parts = norm.parts
    if (norm.moved) changes.push('ordered plan parts into one open part per window')
    if (norm.partIndex !== null) {
      plan.part = norm.partIndex
      plan.openTime = false
    }
  }
  if (!rhythmPlan) {
    const repaired = repairPausedParts(parts, hour, now)
    parts = repaired.parts
    for (const c of repaired.changes) changes.push(c)
    if (repaired.partIndex !== null) {
      plan.part = repaired.partIndex
      plan.openTime = false
    }
  }
  parts = parts.map((p) => {
    if (!p || p.status === 'missed') return p
    if (rhythmPlan && p.status === 'done') return p
    const note = p.status === 'paused' ? pausedPartNote(p.what, p.why) : partWhyFor(p.what, p.why)
    if (note === p.note) return p
    changes.push(`gave part "${p.what}" its own why note`)
    return { ...p, note }
  })
  plan.parts = parts.slice(0, rhythmPlan ? 6 : MAX_PLAN_PARTS)
  plan.droppedParts = dropped
  cleanField(plan as unknown as Record<string, unknown>, 'partNote')
  cleanField(plan as unknown as Record<string, unknown>, 'note')
  if (plan.partNote) {
    const rawPN = String(plan.partNote).trim()
    const genericPN = rawPN.toLowerCase() === GENERIC_PULL_NOTE || rawPN === `I want to ${currentPlanPartWhat(plan)}`
    const fixedNote = genericPN
      ? partWhyFor(currentPlanPartWhat(plan) || 'the day', plan.partNote)
      : plainObservationNote(plan.partNote) || plainPlanWhy(plan.partNote) || partWhyFor(currentPlanPartWhat(plan) || 'the day', plan.partNote)
    if (fixedNote !== plan.partNote) {
      plan.partNote = fixedNote
      changes.push(`plain-wrote plan partNote "${fixedNote}"`)
    }
  }
  if (plan.note) {
    const fixedNote = plainObservationNote(plan.note) || plainPlanWhy(plan.note) || reasonForSubject(currentPlanPartWhat(plan) || 'the day')
    if (fixedNote !== plan.note) {
      plan.note = fixedNote
      changes.push('plain-wrote plan note')
    }
  }
  const openAskIdx = parts.findIndex((p) => Boolean(openAskForPart(state, p.what)))
  if (openAskIdx >= 0) {
    const askPart = parts[openAskIdx]
    const open = openAskForPart(state, askPart.what)
    const askCovers = Boolean(askPart) && Number.isFinite(askPart.startHour) && Number.isFinite(askPart.endHour) && hour >= Number(askPart.startHour) && hour < Number(askPart.endHour)
    const askRuns = Boolean(askPart) && askPart.status !== 'paused' && askPart.status !== 'missed' && askPart.status !== 'dropped' && askPart.status !== 'done'
    if (open && askCovers && askRuns) {
      plan.part = openAskIdx
      plan.openTime = false
      if (!plan.partNote || looksLikeAskPart(plan.partNote) || /\bfind an answer to my question\b/i.test(plan.partNote)) {
        plan.partNote = partWhyFor(askPart.what, askPartWhy(open))
      }
    }
  }
  if (plan.task?.title && !plan.sideIntention) {
    const side = plainWriting(cleanSentence(plan.task.title, 30))
    if (side) {
      plan.sideIntention = side
      changes.push(`kept side intention "${side}" off the goal`)
    }
  }
  const openGoal = openPartSentence(plan, hour)
  if (openGoal) {
    if (plan.goal !== openGoal) {
      plan.goal = openGoal
      changes.push(`set plan goal to the open part "${openGoal}"`)
    }
  } else if (goalNeedsPlain(plan.goal)) {
    const lastDec = [...(state.decisions ?? [])].reverse().find((d) => d && ((d as unknown as { doing?: string }).doing || d.action))
    const fallback = cleanSentence((lastDec as unknown as { doing?: string } | undefined)?.doing ?? '') || cleanSentence(lastDec?.action ?? '')
    const goal = planGoalFor(state, plan, fallback)
    if (goal !== plan.goal) {
      plan.goal = goal
      changes.push(`plain-wrote plan goal "${goal}"`)
    }
  }
  return changes
}

/** What his feelings pull back into view now: quiet things, curiosities or what worked. */
export function moodPullOf(state: CreatureState): MoodPull {
  const f = state.feelings
  const joy = Number.isFinite(f?.joy) ? Number(f?.joy) : Number.isFinite(state.mood) ? state.mood : 0.5
  const wonder = Number.isFinite(f?.wonder) ? Number(f?.wonder) : 0.5
  const calm = Number.isFinite(f?.calm) ? Number(f?.calm) : 0.5
  const energy = Number.isFinite(f?.energy) ? Number(f?.energy) : Number.isFinite(state.energy) ? state.energy : 0.5
  const fullness = Number.isFinite(f?.fullness) ? Number(f?.fullness) : 0.5
  const lowFeeling: Feeling | null = joy < 0.35 ? 'joy' : calm < 0.3 ? 'calm' : energy < 0.3 ? 'energy' : null
  if (lowFeeling) {
    return {
      key: 'quiet',
      feeling: lowFeeling,
      line: `my ${lowFeeling} is low now, so quiet, dim things come back into view`,
    }
  }
  const high: { spec: MemoryPull; value: number }[] = []
  if (wonder >= 0.6) {
    high.push({
      spec: {
        key: 'curiosity',
        feeling: 'wonder',
        line: 'my wonder is high now, so the things I keep wondering about come back into view',
      },
      value: wonder,
    })
  }
  if (joy >= 0.6) {
    high.push({
      spec: { key: 'worked', feeling: 'joy', line: 'I feel joy now, so what worked before comes back into view' },
      value: joy,
    })
  }
  if (calm >= 0.75) {
    high.push({
      spec: { key: 'quiet', feeling: 'calm', line: 'I feel calm now, so quiet, dim things come back into view' },
      value: calm,
    })
  }
  high.sort((a, b) => b.value - a.value)
  if (high.length) {
    return { ...high[0].spec, ...(high[1] ? { second: high[1].spec } : {}) }
  }
  const values: [Feeling, number][] = [
    ['wonder', wonder],
    ['joy', joy],
    ['calm', calm],
    ['energy', energy],
    ['fullness', fullness],
  ]
  const top = values.sort((a, b) => b[1] - a[1])[0][0]
  return { key: 'steady', feeling: top, line: 'these real things sit close to how I feel now' }
}

const quietWords = /\b(quiet|dim|dusk|dark|low|slow|soft|still|rest|rested|tired|alone|grey|gray|sleep|night|lamp|flat|calm|gentle|watched|sat|stood|faded)\b/i

type Candidate = { kind: RetrievedMemory['kind']; text: string; why: string; source: MemorySource }

const interleaveGroups = (groups: Candidate[][]): Candidate[] => {
  const max = Math.max(0, ...groups.map((g) => g.length))
  const out: Candidate[] = []
  for (let i = 0; i < max; i++) {
    for (const group of groups) {
      const item = group[i]
      if (item) out.push(item)
    }
  }
  return out
}

const candidateList = (key: MemoryPull['key'], state: CreatureState): Candidate[] => {
  const raw = (value: unknown): string => String(value ?? '').replace(/\s+/g, ' ').trim()
  const reverse = <T,>(list: T[]): T[] => [...list].reverse()
  const mk = (
    source: MemorySource,
    kind: RetrievedMemory['kind'],
    lines: unknown[],
    why: string,
  ): Candidate[] =>
    lines.map((line) => raw(line)).filter(Boolean).map((text) => ({ kind, text, why, source }))

  const memories = reverse(state.memory ?? []).map((m) => raw(m.text)).filter(Boolean)
  const journal = reverse(state.journal ?? []).map((j) => raw(j.text)).filter(Boolean)
  const board = [
    ...reverse(state.board ?? []).map((b) => raw(b.text)),
    ...(state.parkboard?.text ? [raw(state.parkboard.text)] : []),
  ].filter(Boolean)
  const asks = [
    ...reverse(state.hisAsks ?? []).map((a) => raw(a.text)),
    ...reverse(state.requests ?? [])
      .filter((r) => r.answer === 'open' || !r.answer)
      .map((r) => raw(r.question || r.text)),
  ].filter(Boolean)
  const discoveries = reverse(state.discoveries ?? []).map((d) => raw(d.text)).filter(Boolean)
  const ponders = reverse(state.ponders ?? []).map((p) => raw(p.what)).filter(Boolean)
  const lookups = reverse(state.lookups ?? [])
    .map((l) => raw(l.learned || l.title || (l.lines && l.lines[0]) || ''))
    .filter(Boolean)
  const wonders = reverse(state.wonders ?? []).filter((w) => raw(w.text || w.question || w.what))
  const wonderText = (w: NonNullable<CreatureState['wonders']>[number]): string => raw(w.text || w.question || w.what)
  const unvisitedWonders = wonders.filter(
    (w) => (w.status ?? 'open') === 'open' && !w.triedAt && !(w as unknown as { lookedAt?: string }).lookedAt,
  )
  const revisitedWonders = wonders.filter((w) => !unvisitedWonders.includes(w))
  const paintings = reverse((state as WithMade).made ?? [])
    .filter((m) => m.kind === 'painting' && raw(m.note?.works || m.title))
    .map((m) => raw(m.note?.works || m.title))
  const tries = reverse(state.tries ?? [])
    .filter((t) => raw(t.what || t.action))
    .map((t) => raw(t.what || t.action))
  const goodTries = reverse(state.tries ?? [])
    .filter((t) => {
      const felt = t.felt ?? ({} as Record<string, number>)
      return (
        (Number(felt.joy ?? 0) >= 60 || Number(felt.calm ?? 0) >= 60 || Number(felt.wonder ?? 0) >= 75) &&
        Boolean(raw(t.what || t.action))
      )
    })
    .map((t) => raw(t.what || t.action))
  const deedResults = reverse(state.decisions ?? [])
    .filter((d) => d.ok !== false && raw(d.result))
    .map((d) => raw(d.result))

  const allSources = (why: (source: MemorySource) => string, filter: (line: string) => boolean = () => true): Candidate[][] => {
    const build = (source: MemorySource, kind: RetrievedMemory['kind'], lines: string[]): Candidate[] =>
      mk(source, kind, lines, why(source)).filter((c) => filter(c.text))
    return [
      build('memory', 'memory', memories),
      build('journal', 'memory', journal),
      build('board', 'memory', board),
      build('ask', 'memory', asks),
      build('discovery', 'memory', discoveries),
      build('ponder', 'memory', ponders),
      build('lookup', 'memory', lookups),
      build('wonder', 'wonder', unvisitedWonders.map(wonderText)),
      build('wonder', 'wonder', revisitedWonders.map(wonderText)),
      build('painting', 'painting', paintings),
      build('memory', 'memory', tries),
      build('memory', 'memory', deedResults),
    ]
  }

  let groups: Candidate[][]
  if (key === 'quiet') {
    const why = (s: MemorySource): string =>
      s === 'painting' ? 'it is a quiet picture, like I feel now' : s === 'wonder' ? 'it is a quiet wondering, like I feel now' : 'it is quiet and dim, like I feel now'
    const quietGroups = allSources(why, (line) => quietWords.test(line))
    const quietCount = quietGroups.reduce((n, g) => n + g.length, 0)
    groups = quietCount >= 3 ? quietGroups : [...quietGroups, ...allSources(() => 'it is a quiet thing that stays close now')]
  } else if (key === 'curiosity') {
    const why = (s: MemorySource): string => {
      if (s === 'journal') return 'it is a line from my own journal'
      if (s === 'board') return 'it is a note from the board'
      if (s === 'ask') return 'it is a question I asked or kept'
      if (s === 'discovery') return 'it is something I found in the yard'
      if (s === 'ponder') return 'it is something I stood and thought about'
      if (s === 'lookup') return 'it is something I read and kept'
      if (s === 'wonder') return 'it is a curiosity I keep coming back to'
      if (s === 'painting') return 'it is something I looked at closely and want to look at again'
      return 'it is a real thing I keep turning over'
    }
    const build = (source: MemorySource, kind: RetrievedMemory['kind'], lines: string[], lineWhy: string): Candidate[] =>
      mk(source, kind, lines, lineWhy)
    groups = [
      build('wonder', 'wonder', unvisitedWonders.map(wonderText), 'it is a curiosity I have not gone back to yet'),
      build('lookup', 'memory', lookups, why('lookup')),
      build('journal', 'memory', journal, why('journal')),
      build('ponder', 'memory', ponders, why('ponder')),
      build('discovery', 'memory', discoveries, why('discovery')),
      build('board', 'memory', board, why('board')),
      build('ask', 'memory', asks, why('ask')),
      build('wonder', 'wonder', revisitedWonders.map(wonderText), why('wonder')),
      build('memory', 'memory', memories, why('memory')),
      build('painting', 'painting', paintings, why('painting')),
      build('memory', 'memory', tries, why('memory')),
      build('memory', 'memory', deedResults, why('memory')),
    ]
  } else if (key === 'worked') {
    const why = (s: MemorySource): string => {
      if (s === 'painting') return 'it came out well before and it feels good to remember'
      if (s === 'journal') return 'it is a line I wrote on a day that stayed with me'
      if (s === 'discovery') return 'it is something that worked in the yard'
      if (s === 'lookup') return 'it is something I read that stayed with me'
      if (s === 'board') return 'it is a note that stood out to me'
      if (s === 'ask') return 'it is something I asked and kept'
      if (s === 'ponder') return 'it is something I thought through'
      if (s === 'wonder') return 'it is a curiosity that stayed with me'
      return 'it went well before and sits close now'
    }
    const build = (source: MemorySource, kind: RetrievedMemory['kind'], lines: string[], lineWhy: string): Candidate[] =>
      mk(source, kind, lines, lineWhy)
    groups = [
      build('painting', 'painting', paintings, why('painting')),
      build('memory', 'memory', goodTries, 'it felt good when I did it before'),
      build('journal', 'memory', journal, why('journal')),
      build('discovery', 'memory', discoveries, why('discovery')),
      build('memory', 'memory', deedResults, why('memory')),
      build('lookup', 'memory', lookups, why('lookup')),
      build('board', 'memory', board, why('board')),
      build('ask', 'memory', asks, why('ask')),
      build('ponder', 'memory', ponders, why('ponder')),
      build('wonder', 'wonder', [...unvisitedWonders, ...revisitedWonders].map(wonderText), why('wonder')),
      build('memory', 'memory', memories, why('memory')),
      build('memory', 'memory', tries, 'it is something I tried before'),
    ]
  } else {
    groups = allSources(() => 'these real things sit close to how I feel now')
  }
  const out: Candidate[] = []
  const seen = new Set<string>()
  for (const c of interleaveGroups(groups)) {
    const k = `${c.kind}|${c.text.toLowerCase()}`
    if (seen.has(k)) continue
    seen.add(k)
    out.push(c)
  }
  return out
}

/** The memories that came back in the previous block, so they do not freeze. */
const previousBlockKeys = (state: CreatureState): Set<string> => {
  const decisions = (state.decisions ?? []).filter((d) => Array.isArray(d.memories) && d.memories.length > 0)
  const keys = new Set<string>()
  if (!decisions.length) return keys
  const start = Date.parse(String(state.plan?.startedAt ?? ''))
  const end = Date.parse(String(state.plan?.endsAt ?? ''))
  let prev = decisions.filter(
    (d) =>
      Number.isFinite(start) &&
      Date.parse(String(d.at ?? '')) >= start - 1000 &&
      (!Number.isFinite(end) || Date.parse(String(d.at ?? '')) <= end + 5000),
  )
  if (!prev.length) prev = [decisions[decisions.length - 1]]
  for (const d of prev) {
    for (const m of d.memories ?? []) {
      if (m?.text) keys.add(`${m.kind}|${String(m.text).toLowerCase()}`)
    }
  }
  return keys
}

/**
 * Pick up to three real things from state for the current mood. The returned
 * text is always copied from a real state entry, never made up. Memories from
 * the previous block are skipped so the pull moves; two high feelings share
 * the slots; each item names the feeling that pulled it.
 */
export function retrieveMemories(
  state: CreatureState,
  _now: Date = new Date(),
): { pull: MoodPull; items: RetrievedMemory[] } {
  const pull = moodPullOf(state)
  const prev = previousBlockKeys(state)
  const items: RetrievedMemory[] = []
  const seen = new Set<string>()
  const addFrom = (spec: MemoryPull, max: number, allowPrev: boolean): void => {
    let added = 0
    for (const c of candidateList(spec.key, state)) {
      if (items.length >= 3 || added >= max) break
      const key = `${c.kind}|${c.text.toLowerCase()}`
      if (seen.has(key)) continue
      if (!allowPrev && prev.has(key)) continue
      seen.add(key)
      items.push({ ...c, feeling: spec.feeling })
      added += 1
    }
  }
  addFrom(pull, pull.second ? 2 : 3, false)
  if (pull.second) addFrom(pull.second, 3 - items.length, false)
  if (items.length < 3) addFrom(pull, 3 - items.length, false)
  if (items.length < 3 && pull.second) addFrom(pull.second, 3 - items.length, false)
  // If no fresh line exists at all, bring back at most one old line so the
  // next block still differs in at least two of its three memories.
  if (!items.length) {
    addFrom(pull, 1, true)
    if (pull.second && items.length < 1) addFrom(pull.second, 1, true)
  }
  return { pull, items }
}

/** The way he feels now, in plain words for the reflection prompt. No scores. */
const plainFeelingsNow = (state: CreatureState): string => {
  const f = state.feelings
  if (!f) {
    const mood = Number.isFinite(state.mood) ? state.mood : 0.5
    return mood >= 0.65 ? 'fairly good and steady' : mood <= 0.35 ? 'low and quiet' : 'steady'
  }
  const bits: string[] = []
  if (f.joy >= 0.65) bits.push('glad')
  else if (f.joy <= 0.3) bits.push('low on joy')
  if (f.calm >= 0.65) bits.push('calm')
  else if (f.calm <= 0.3) bits.push('restless')
  if (f.energy >= 0.65) bits.push('full of energy')
  else if (f.energy <= 0.3) bits.push('tired')
  if (f.wonder >= 0.65) bits.push('curious')
  if (f.fullness >= 0.65) bits.push('full')
  return bits.length ? bits.join(', ') : 'steady, with nothing too strong'
}

/** The prompt for the one short reflection at his night. */
export function reflectionPrompt(state: CreatureState, today: string): DayPlanPrompt {
  const deeds = (state.decisions ?? []).filter((d) => d && (d.action || d.result))
  const todayDeeds = deeds.filter((d) => {
    const at = Date.parse(String(d.at ?? ''))
    return Number.isFinite(at) && localDateKey(new Date(at)) === today
  })
  const real = (todayDeeds.length ? todayDeeds : deeds.slice(-12)).slice(-18)
  const deedLines = real.map((d) => {
    const detail = String(d.result || d.because || '').replace(/\s+/g, ' ').trim()
    const head = `${String(d.at ?? '').slice(11, 16)} ${d.action}${d.params?.what ? ` (${d.params.what})` : ''}`
    return `- ${head}: ${detail}${d.ok === false ? ' (it did not work)' : ''}`
  })
  const wonderLines = (state.wonders ?? [])
    .filter((w) => {
      const at = Date.parse(String(w.at ?? ''))
      return Number.isFinite(at) && localDateKey(new Date(at)) === today
    })
    .slice(-4)
    .map((w) => `- ${w.text || w.question || w.what}`)
  const pictureLines = ((state as WithMade).made ?? [])
    .filter((m) => {
      const at = Date.parse(String(m.at ?? ''))
      return m.kind === 'painting' && (!Number.isFinite(at) || localDateKey(new Date(at)) === today)
    })
    .slice(-3)
    .map((m) => `- ${m.title || m.subject || 'a painting'}`)
  const planLines = (state.plan?.parts ?? []).map((p) => {
    const start = Number.isFinite(p.startHour) ? Number(p.startHour) : windowForAt(p.at, 12)?.startHour ?? 0
    const end = Number.isFinite(p.endHour) ? Number(p.endHour) : windowForAt(p.at, 12)?.endHour ?? 0
    return `- ${p.at} (${hourClock(start)}-${hourClock(end)}) ${p.what}${p.status && p.status !== 'planned' ? ` (${p.status}${p.note ? `: ${p.note}` : ''})` : ''}`
  })
  const droppedLines = (state.plan?.droppedParts ?? []).map((p) => `- ${p.at} ${p.what} (${p.status === 'missed' ? 'missed' : 'let go'}: ${p.note || p.why})`)
  const reflectionPlan = [
    planLines.length ? `Your loose plan for today was:\n${planLines.join('\n')}` : '',
    droppedLines.length ? `Parts you let go of today:\n${droppedLines.join('\n')}` : '',
  ].filter(Boolean)
  const feelingLine = plainFeelingsNow(state)

  const system =
    'You are Rivet, a robot Pino-bird in a small computer world. At your night you write a short close on the day that really happened. ' +
    'Write in the first person, plain words, one to three short plain lines, each on its own line: what you did, what you did not finish, one thing you noticed and how you felt. ' +
    'Every line must name a real act or a real thing from today. Use only the real events below. Do not invent things you did not do, places you did not go, or feelings you did not have. ' +
    'No heading, no emoji, no JSON, no greeting, no advice to the reader. Do not write as an assistant. ' +
    'This close will be read tomorrow morning before you write your loose plan for the day, so keep it true and short. Answer with the lines only.'
  const user = [
    `It is night at the end of day ${state.day} (${today}).`,
    `How you feel now, in plain words, with no numbers or scores: ${feelingLine}.`,
    deedLines.length ? `Real things you did today, oldest first:\n${deedLines.join('\n')}` : 'Today you did not do a thing you can name.',
    wonderLines.length ? `What you wondered about today:\n${wonderLines.join('\n')}` : '',
    pictureLines.length ? `Pictures you made today:\n${pictureLines.join('\n')}` : '',
    ...reflectionPlan,
    'Write one to three short plain lines on how this day really went: what you did, what you did not finish, one thing you noticed and how you felt. Each line names a real act or thing from today. Reflection only.',
  ]
    .filter(Boolean)
    .join('\n')
  return { system, user }
}

const cleanReflection = (raw: string | null): string => {
  if (!raw) return ''
  let text = raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/^(here is|this is)\b[^:]*:\s*/i, '')
    .replace(/[#*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return ''
  if (/[{}]|https?:|\bjson\b|\bas an ai\b|\baction\s*:/i.test(text)) return ''
  const sentences = text.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [text.trim()]
  if (sentences.length > 4) text = sentences.slice(0, 4).join(' ')
  text = repairMeterText(text).slice(0, 600).trim()
  if (meterFault(text)) return ''
  return text
}

const fallbackReflection = (state: CreatureState, now: Date = new Date()): string =>
  buildDayCloseLines(state, { now }).join(' ').slice(0, 600)

/**
 * At his night, once for the day: one model call writes a short reflection from
 * the real events. The reflection is stored in `state.dayReflection` and is fed
 * into the next morning's plan prompt.
 */
export async function reflectOnDay(args: {
  state: CreatureState
  soul?: Soul
  now: Date
  ask?: AskDay
  force?: boolean
}): Promise<{ made: boolean; source: 'model' | 'own' | null; text?: string; reason?: string }> {
  const { state, soul, now } = args
  const today = state.localDate || localDateKey(now)
  if (!args.force) {
    if (state.dayReflection?.day === today) return { made: false, source: null, reason: 'already reflected' }
    const hour = hourNow(state)
    if (!(hour >= 21 || hour < 5)) return { made: false, source: null, reason: 'not night' }
  }
  const prompt = reflectionPrompt(state, today)
  const ask = args.ask ?? ((system, user, kind) => askNvidia(system, user, kind))
  let call: Pick<ModelCall, 'text' | 'error' | 'tokens' | 'model'> | null = null
  try {
    call = await ask(prompt.system, prompt.user, 'reply')
  } catch (err) {
    call = { text: null, error: String((err as Error)?.message ?? err), tokens: undefined, model: null }
  }
  if (lineStopped() || call?.error === 'dropped for a line') {
    return { made: false, source: null, reason: 'dropped for a line' }
  }
  if (soul && call?.tokens) {
    soul.runs.tokensIn += call.tokens.in ?? 0
    soul.runs.tokensOut += call.tokens.out ?? 0
  }
  if (soul && call?.model) soul.runs.lastModel = call.model
  let text = ''
  let source: 'model' | 'own' = 'own'
  if (call?.text) {
    const got = cleanReflection(call.text)
    if (got && got.split(/\s+/).filter(Boolean).length >= 5) {
      text = got
      source = 'model'
    }
  }
  if (!text) text = fallbackReflection(state, now)
  const record: DayReflection = recordDayClose(state, now, source, source === 'model' ? text : text)
  // Never keep or announce an empty close: no real lines means no stored entry.
  if (!record.lines?.length || !record.text.trim()) {
    return { made: false, source: null, reason: 'no real close lines' }
  }
  state.dayReflection = record
  state.events = [
    ...(state.events ?? []),
    { at: now.toISOString(), kind: 'memory' as const, text: `night reflection (${record.source}): ${record.text}` },
  ].slice(-80)
  return { made: true, source: record.source, text: record.text }
}

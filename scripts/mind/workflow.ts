/**
 * The saved daily rhythm that runs Rivet's day.
 *
 * Six short parts shape a real day: wake, morning, midday, afternoon, evening
 * and one short night wind-down. Each part has a goal in his own words and a
 * short closed list of acts that fit it. He fills only the subject inside the
 * part. A part closes when its time ends, when its goal is reached, or when
 * every act in its list is blocked. On close the rhythm records one short
 * honest line: done, partly or nothing kept.
 *
 * The rhythm is saved in state.plan.rhythm, so it survives a tick crash and
 * the next day. Tomorrow reuses it and adjusts only from what yesterday's log
 * taught: a part never reached may be dropped, and a part that ran too long is
 * made shorter.
 *
 * Pure code, no model call and no network call.
 */

import type { CreatureState, DayPart, DayRhythm, Plan, RhythmKey, RhythmLogEntry, RhythmPart } from '../../shared/types'
import { applyCarryToPlan, openDayCarry } from '../../shared/day-carry'

/** Acts that are always open and need no special tool: the source of free time. */
export const FREE_ACTS = ['sit', 'look', 'examine', 'walk', 'paint', 'draw', 'write', 'readboard']

export const RHYTHM_MIN_PARTS = 4
export const RHYTHM_MAX_PARTS = 6

const clean = (value: unknown): string => String(value ?? '').replace(/\s+/g, ' ').trim()
const clamp01 = (n: number): number => Math.max(0, Math.min(1, Math.round(n * 1000) / 1000))

export const defaultRhythmParts = (): RhythmPart[] => [
  {
    key: 'wake',
    at: 'wake',
    startHour: 5,
    endHour: 8,
    what: 'wake gently and look at the yard',
    why: 'I want to start the day steady',
    acts: ['sit', 'look', 'examine', 'walk', 'write', 'readboard'],
  },
  {
    key: 'morning',
    at: 'morning work',
    startHour: 8,
    endHour: 11,
    what: 'make one real thing with my hands',
    why: 'I want to see the making take shape in my hands',
    acts: ['paint', 'write', 'plant', 'water', 'tend', 'build', 'sculpt', 'carve', 'dig', 'weed', 'look', 'examine', 'sit', 'walk'],
  },
  {
    key: 'midday',
    at: 'midday work',
    startHour: 11,
    endHour: 14,
    what: 'find an answer or read what is here',
    why: 'I want to see what this place can teach me',
    acts: ['lookup', 'readboard', 'readnotice', 'readback', 'examine', 'look', 'read', 'write', 'sit', 'walk'],
  },
  {
    key: 'afternoon',
    at: 'afternoon work',
    startHour: 14,
    endHour: 18,
    what: 'work with my hands and tend the yard',
    why: 'I want to see real work take shape',
    acts: ['paint', 'build', 'plant', 'water', 'weed', 'rake', 'tidy', 'mend', 'dig', 'sculpt', 'carve', 'sit', 'walk', 'look', 'examine'],
  },
  {
    key: 'evening',
    at: 'evening',
    startHour: 18,
    endHour: 21,
    what: 'sit quietly and watch the light change',
    why: 'I want to feel calm as the day slows',
    acts: ['sit', 'porch', 'lakeside', 'rest', 'look', 'examine', 'walk', 'write', 'readboard'],
  },
  {
    key: 'night',
    at: 'night wind-down',
    startHour: 21,
    endHour: 23.5,
    what: 'wind down and rest for the night',
    why: 'I want to rest and be ready for tomorrow',
    acts: ['rest', 'sit', 'ponder', 'sky', 'look', 'write'],
  },
]

const clonePart = (p: RhythmPart): RhythmPart => ({ ...p, acts: [...p.acts] })

export const defaultRhythm = (day: string, madeAt: string): DayRhythm => ({
  version: 1,
  day,
  madeAt,
  parts: defaultRhythmParts().map(clonePart),
  adjustments: [],
  log: [],
})

const GOAL_ACTS: Record<RhythmKey, string[]> = {
  wake: ['sit', 'walk', 'look', 'examine'],
  morning: ['paint', 'write', 'plant', 'water', 'tend', 'build', 'sculpt', 'carve', 'dig', 'weed'],
  midday: ['lookup', 'readboard', 'readnotice', 'readback', 'read'],
  afternoon: ['paint', 'build', 'plant', 'water', 'weed', 'rake', 'tidy', 'mend', 'dig', 'sculpt', 'carve'],
  evening: ['sit', 'porch', 'lakeside', 'rest'],
  night: ['rest', 'sit', 'ponder', 'sky'],
}

const partIsOpen = (p: DayPart): boolean => p.status !== 'dropped' && p.status !== 'done' && p.status !== 'missed'
const partCovers = (p: Pick<DayPart, 'startHour' | 'endHour'>, hour: number): boolean =>
  Number.isFinite(p.startHour) && Number.isFinite(p.endHour) && hour >= Number(p.startHour) && hour < Number(p.endHour)

const hourNow = (state: CreatureState): number => (Number.isFinite(state.hour) ? Number(state.hour) : 12)

const partFromRhythm = (r: RhythmPart): DayPart => ({
  at: r.at,
  startHour: r.startHour,
  endHour: r.endHour,
  what: r.what,
  why: r.why,
  status: 'planned',
  note: r.why,
  key: r.key,
  acts: [...r.acts],
  actsDone: 0,
  blockedActs: [],
})

const logEntry = (
  day: string,
  part: DayPart,
  outcome: 'done' | 'partly' | 'nothing',
  closedBy: 'time' | 'goal' | 'blocked',
  hour: number,
): RhythmLogEntry => ({
  day,
  key: String(part.key ?? ''),
  at: String(part.at ?? ''),
  status: outcome,
  line: closeLine(part, outcome, closedBy),
  actsDone: Number(part.actsDone) || 0,
  closedBy,
  atHour: hour,
})

/** One short honest close line: done, partly or nothing kept. */
export function closeLine(part: Pick<DayPart, 'what'>, outcome: 'done' | 'partly' | 'nothing', closedBy: 'time' | 'goal' | 'blocked'): string {
  const what = clean(part.what) || 'this part of the day'
  if (outcome === 'done') return `I did ${what}, done.`
  if (closedBy === 'blocked') return `Every act I could do for ${what} was already tried, nothing kept.`
  if (outcome === 'partly') return `I did some of ${what}, partly.`
  return `I did not get to ${what}, nothing kept.`
}

/** True when every act in a rhythm part's closed list is blocked for it. */
export function allPartActsBlocked(state: CreatureState, part: DayPart): boolean {
  const acts = part.acts ?? []
  if (!acts.length) return false
  const blocked = new Set<string>(part.blockedActs ?? [])
  const key = clean(part.what)
  for (const b of state.blockedActs ?? []) {
    if (b && b.action && clean(b.part) === key) blocked.add(b.action)
  }
  return acts.every((a) => blocked.has(a))
}

/** True when the part's goal was reached by an answered ask that names it. */
function goalReachedByAsk(state: CreatureState, part: DayPart): boolean {
  const what = clean(part.what).toLowerCase()
  if (!/\b(?:answer|question|ask|look up|find an answer|read|board|notice)\b/.test(what)) return false
  const asks = Array.isArray(state.hisAsks) ? state.hisAsks : []
  return asks.some((a) => {
    if (!a || !clean(a.answer)) return false
    const text = clean(a.text).toLowerCase()
    const topic = text.match(/\b(?:about|brushes|brush|water|color|colour|paint|garden|tree|pond|seed)\b/)?.[0] ?? ''
    if (/\bbrushes?\b/.test(what) && /\bbrushes?\b/.test(text)) return true
    if (/\banswer\b/.test(what) && topic && what.includes(topic)) return true
    return false
  })
}

/** True when one real successful act reaches the open part's goal. */
export function actReachesGoal(part: DayPart, action: string, params: Record<string, unknown> = {}): boolean {
  const act = clean(action).toLowerCase()
  if (!act) return false
  const acts = part.acts ?? []
  if (acts.length && !acts.includes(act)) return false
  const key = part.key
  if (key && GOAL_ACTS[key]?.includes(act)) return true
  const what = clean(part.what).toLowerCase()
  if (!what) return false
  if (what.includes(act)) return true
  const target = clean(params.to ?? params.at ?? params.subject ?? params.what ?? '').toLowerCase()
  if (target && what.includes(target)) return true
  if (act === 'lookup' && /\b(?:answer|question|look up|find)\b/.test(what)) return true
  if ((act === 'readboard' || act === 'readnotice') && /\b(?:read|board|notice)\b/.test(what)) return true
  if ((act === 'paint' || act === 'write') && /\b(?:paint|make|draw|write|picture)\b/.test(what)) return true
  if ((act === 'sit' || act === 'rest' || act === 'porch' || act === 'lakeside') && /\b(?:sit|rest|quiet|calm|slow|wind down)\b/.test(what)) return true
  return false
}

function closeWorkflowPart(
  state: CreatureState,
  part: DayPart,
  outcome: 'done' | 'partly' | 'nothing',
  closedBy: 'time' | 'goal' | 'blocked',
  hour: number,
  now: Date,
): void {
  const plan = state.plan
  const rhythm = plan?.rhythm
  if (!rhythm) return
  part.status = 'done'
  part.outcome = outcome
  part.closedBy = closedBy
  part.closedAt = now.toISOString()
  part.resultLine = closeLine(part, outcome, closedBy)
  part.note = part.resultLine
  part.pausedAt = undefined
  part.pausedUntil = undefined
  const day = plan.day || rhythm.day
  const entry = logEntry(day, part, outcome, closedBy, hour)
  const exists = rhythm.log.some((e) => e.day === entry.day && e.key === entry.key && e.at === entry.at && e.status === entry.status)
  if (!exists) rhythm.log = [...rhythm.log, entry].slice(-60)
  // Frustration falls only when a part closes well. A blocked skip never raises it.
  if (outcome === 'done') state.frustration = clamp01((state.frustration ?? 0) - 0.15)
  else if (outcome === 'partly') state.frustration = clamp01((state.frustration ?? 0) - 0.05)
}

/** Active open part covering this hour, if any. */
export function openRhythmPart(state: CreatureState, hour: number = hourNow(state)): DayPart | null {
  const parts = state.plan?.parts ?? []
  if (!state.plan?.rhythm) return null
  const covering = parts.filter((p) => p && partIsOpen(p) && partCovers(p, hour))
  return covering.find((p) => p.status !== 'paused') ?? covering[0] ?? null
}

/** Always-open acts that fit the current part, or free time when no part is open. */
export function freeTimeActs(state: CreatureState, hour: number = hourNow(state)): string[] {
  const part = openRhythmPart(state, hour)
  if (!part) return [...FREE_ACTS]
  const acts = (part.acts ?? []).filter((a) => FREE_ACTS.includes(a))
  return acts.length ? acts : [...FREE_ACTS]
}

/** Pick one always-open act that is really available now for free time. */
export function pickFreeTimeAct(state: CreatureState, available: string[], hour: number = hourNow(state)): string | null {
  const free = freeTimeActs(state, hour)
  return free.find((a) => available.includes(a)) ?? null
}

/** Carry the saved rhythm to a new day, adjusted only by yesterday's honest log. */
export function carryRhythm(prev: DayRhythm, day: string, madeAt: string): DayRhythm {
  let parts = prev.parts.map(clonePart)
  const adjustments: { day: string; key: string; reason: string }[] = []
  const prevDay = prev.day
  const log = prev.log.filter((e) => e.day === prevDay)
  // A part never reached: drop it when the day still has at least four parts.
  const neverReached = log.filter((e) => e.status === 'nothing' && e.actsDone === 0 && e.closedBy === 'time')
  for (const e of neverReached) {
    if (parts.length <= RHYTHM_MIN_PARTS) continue
    const idx = parts.findIndex((p) => p.key === e.key)
    if (idx < 0) continue
    const [gone] = parts.splice(idx, 1)
    if (!gone) continue
    if (idx > 0) parts[idx - 1] = { ...parts[idx - 1]!, endHour: gone.endHour }
    else if (parts[0]) parts[0] = { ...parts[0], startHour: gone.startHour }
    adjustments.push({ day, key: gone.key, reason: `dropped ${gone.key}: never reached yesterday` })
  }
  // A part that ended too long while partly done or empty: shorten it.
  const tooLong = log.filter((e) => e.closedBy === 'time' && e.status !== 'done' && e.actsDone > 0)
  for (const e of tooLong) {
    const idx = parts.findIndex((p) => p.key === e.key)
    if (idx < 0) continue
    const p = parts[idx]!
    const duration = Math.max(0, p.endHour - p.startHour)
    const next = Math.min(0.5, Math.max(0, duration / 4))
    if (next <= 0) continue
    const newEnd = Math.max(p.startHour + 0.5, Math.round((p.endHour - next) * 100) / 100)
    if (newEnd >= p.endHour) continue
    parts[idx] = { ...p, endHour: newEnd }
    if (parts[idx + 1]) parts[idx + 1] = { ...parts[idx + 1]!, startHour: newEnd }
    adjustments.push({ day, key: p.key, reason: `shortened ${p.key}: ran too long yesterday` })
  }
  // Keep the day shape within four to six parts.
  if (parts.length < RHYTHM_MIN_PARTS) {
    const base = defaultRhythmParts()
    for (const b of base) {
      if (parts.length >= RHYTHM_MIN_PARTS) break
      if (!parts.some((p) => p.key === b.key)) parts.push(clonePart(b))
    }
    parts = parts.sort((a, b) => a.startHour - b.startHour)
  }
  return {
    version: 1,
    day,
    madeAt,
    parts: parts.slice(0, RHYTHM_MAX_PARTS),
    adjustments: [...(prev.adjustments ?? []), ...adjustments].slice(-30),
    log: [...(prev.log ?? [])].slice(-60),
  }
}

/** Make today's live parts from a rhythm, keeping old statuses when the day is the same. */
function syncPartsFromRhythm(plan: Plan, rhythm: DayRhythm, fresh: boolean, hour: number): DayPart[] {
  if (fresh || !Array.isArray(plan.parts) || !plan.parts.length) {
    return rhythm.parts.map((r) => {
      const p = partFromRhythm(r)
      // A part whose time already ended today closes as nothing kept.
      if (hour >= r.endHour) {
        p.status = 'done'
        p.outcome = 'nothing'
        p.closedBy = 'time'
        p.resultLine = closeLine(p, 'nothing', 'time')
        p.note = p.resultLine
        p.closedAt = new Date().toISOString()
      }
      return p
    })
  }
  const existing = plan.parts.slice()
  const out: DayPart[] = []
  for (const r of rhythm.parts) {
    const cur =
      existing.find((p) => p && p.key === r.key) ??
      existing.find((p) => p && !out.includes(p) && partCovers({ startHour: p.startHour, endHour: p.endHour } as DayPart, r.startHour + 0.1))
    if (cur) {
      out.push({
        ...cur,
        at: r.at,
        startHour: r.startHour,
        endHour: r.endHour,
        key: r.key,
        acts: [...r.acts],
        // A goal already chosen for today stays; the saved rhythm supplies the acts.
        what: cur.what || r.what,
        why: cur.why || r.why,
      })
    } else out.push(partFromRhythm(r))
  }
  return out.slice(0, RHYTHM_MAX_PARTS)
}

/**
 * Close parts whose time ended, goal was reached or whole act list is blocked,
 * and make the next part at its own time the open part. Returns the number of
 * parts closed or changed.
 */
export function advanceWorkflow(state: CreatureState, now: Date = new Date()): number {
  const plan = state.plan
  const rhythm = plan?.rhythm
  if (!plan || !rhythm) return 0
  const hour = hourNow(state)
  let changes = 0
  const parts = plan.parts ?? []
  for (const part of parts) {
    if (!part || !partIsOpen(part)) continue
    // Never leave a part open past its end hour.
    if (Number.isFinite(part.endHour) && hour >= Number(part.endHour)) {
      const done = Number(part.actsDone) || 0
      closeWorkflowPart(state, part, done > 0 ? 'partly' : 'nothing', 'time', hour, now)
      changes += 1
      continue
    }
    if (part.goalReachedAt || goalReachedByAsk(state, part)) {
      closeWorkflowPart(state, part, 'done', 'goal', hour, now)
      changes += 1
      continue
    }
    if (allPartActsBlocked(state, part)) {
      closeWorkflowPart(state, part, 'nothing', 'blocked', hour, now)
      changes += 1
    }
  }
  // The open part is the one whose own time holds the local hour. Between parts
  // the time is free time: no invented goal, only always-open acts.
  const active = parts.findIndex((p) => p && partIsOpen(p) && partCovers(p, hour))
  const next = active >= 0 ? active : -1
  const wantedPart = next >= 0 ? next : null
  const wantedOpen = next < 0
  if (plan.part !== wantedPart) {
    plan.part = wantedPart
    changes += 1
  }
  if (Boolean(plan.openTime) !== wantedOpen) {
    plan.openTime = wantedOpen
    changes += 1
  }
  const goal = next >= 0 ? String(parts[next]?.what ?? '') : String(parts.find((p) => p && partIsOpen(p))?.what ?? 'open time')
  if (plan.goal !== goal) {
    plan.goal = goal
    changes += 1
  }
  if (active >= 0 && parts[active]?.status === 'paused') {
    parts[active] = { ...parts[active]!, status: 'planned', note: parts[active]!.why, pausedAt: undefined, pausedUntil: undefined }
    changes += 1
  }
  return changes
}

/** True once a rhythm exists on this state. */
export const hasWorkflow = (state: CreatureState): boolean => Boolean(state.plan?.rhythm)

/**
 * Ensure today's rhythm is saved in state and run it up to now.
 *
 * First call builds the six-part rhythm; a new day reuses yesterday's rhythm
 * adjusted from its log; a mid-day crash keeps the saved parts and statuses.
 */
export function ensureWorkflow(state: CreatureState, now: Date = new Date()): number {
  const today = state.localDate || now.toISOString().slice(0, 10)
  const hour = hourNow(state)
  let changes = 0
  if (!state.plan) {
    state.plan = {
      goal: 'open time',
      steps: [],
      step: 0,
      move: '',
      startedAt: now.toISOString(),
      endsAt: now.toISOString(),
      outcome: 'running',
      note: '',
      day: today,
      parts: [],
      part: null,
      openTime: true,
    }
  }
  const plan = state.plan
  let fresh = false
  if (!plan.rhythm) {
    const old = Array.isArray(plan.parts) ? plan.parts : []
    const rhythm = defaultRhythm(today, now.toISOString())
    plan.rhythm = rhythm
    plan.day = today
    plan.droppedParts = []
    // Keep the open live goal (for example the brush question part) inside the
    // matching rhythm part, so a real goal already reached closes honestly.
    const currentOld = old.find((p) => p && partIsOpen(p) && (partCovers(p, hour) || p.status === 'planned')) ?? null
    const freshParts = syncPartsFromRhythm(plan, rhythm, true, hour)
    if (currentOld && clean(currentOld.what)) {
      const slot = freshParts.find((p) => p && p.key && partCovers(p, hour))
      if (slot) {
        slot.what = clean(currentOld.what)
        slot.why = clean(currentOld.why) || slot.why
        slot.note = slot.why
      }
    }
    plan.parts = freshParts
    plan.part = null
    plan.openTime = true
    fresh = true
    changes += 1
  } else if (plan.rhythm.day !== today) {
    plan.rhythm = carryRhythm(plan.rhythm, today, now.toISOString())
    plan.day = today
    plan.parts = syncPartsFromRhythm(plan, plan.rhythm, true, hour)
    plan.part = null
    plan.openTime = true
    plan.droppedParts = []
    plan.carry = null
    fresh = true
    changes += 1
  } else if (!Array.isArray(plan.parts) || !plan.parts.length) {
    plan.parts = syncPartsFromRhythm(plan, plan.rhythm, true, hour)
    fresh = true
    changes += 1
  } else {
    const synced = syncPartsFromRhythm(plan, plan.rhythm, false, hour)
    if (JSON.stringify(synced) !== JSON.stringify(plan.parts)) {
      plan.parts = synced
      changes += 1
    }
  }
  void fresh
  if (plan.day === today && (!state.dayCarry || state.dayCarry.day !== today)) openDayCarry(state, now)
  if (plan.day === today && state.dayCarry && state.dayCarry.day === today) {
    if (applyCarryToPlan(state)) changes += 1
  }
  changes += advanceWorkflow(state, now)
  return changes
}

/** Mark a blocked act for the open rhythm part and skip to the next act in its list. */
export function skipBlockedAct(state: CreatureState, action: string, why: string, at: string): boolean {
  const plan = state.plan
  if (!plan?.rhythm) return false
  const hour = hourNow(state)
  const part = openRhythmPart(state, hour)
  if (!part) return false
  const list = new Set(part.blockedActs ?? [])
  if (action) list.add(action)
  part.blockedActs = [...list]
  part.note = part.why
  if (action) {
    // Keep the existing blocked record tied to this part so the loop never picks it again.
    const partKey = clean(part.what)
    const records = [...(state.blockedActs ?? [])]
    const place = String(state.place ?? '')
    if (!records.some((b) => b && b.action === action && b.place === place && b.part === partKey)) {
      records.push({ action, place, part: partKey, at: at || new Date().toISOString(), why: why || 'already tried' })
      state.blockedActs = records.slice(-60)
    }
  }
  // A blocked skip never raises frustration. It only moves on when every act is blocked.
  const closed = allPartActsBlocked(state, part)
  if (closed) {
    closeWorkflowPart(state, part, 'nothing', 'blocked', hour, new Date(at || Date.now()))
    advanceWorkflow(state, new Date(at || Date.now()))
  }
  return true
}

/** A real failure inside an open part raises frustration a little. A blocked skip does not. */
export function noteWorkflowFailure(state: CreatureState, realFailure: boolean, at: string): void {
  if (!state.plan?.rhythm || !realFailure) return
  const part = openRhythmPart(state)
  if (!part) return
  state.frustration = clamp01((state.frustration ?? 0) + 0.1)
  part.note = part.why
  void at
}

/** Record a real successful act in the open rhythm part and close it when its goal is reached. */
export function noteWorkflowSuccess(
  state: CreatureState,
  action: string,
  params: Record<string, unknown> = {},
  at: string,
  now: Date = new Date(),
): void {
  const plan = state.plan
  if (!plan?.rhythm) return
  const hour = hourNow(state)
  const part = openRhythmPart(state, hour)
  if (!part) return
  part.actsDone = (Number(part.actsDone) || 0) + 1
  if (actReachesGoal(part, action, params)) part.goalReachedAt = at || now.toISOString()
  advanceWorkflow(state, now)
}

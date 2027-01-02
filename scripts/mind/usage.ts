import type { CreatureState, DayUse, TalkUse } from '../../shared/types'

/**
 * Piece 91: cheap per-world-day counters for density and model spend.
 * One entry per robot per day, kept for the last ten days, and one entry per
 * talk pair per day. Old state has no entries: the counters start on the first
 * tick after schema 15 / p91.
 */

const KEEP_DAYS = 10
const cleanName = (value: unknown): string => String(value ?? '').trim().slice(0, 40) || 'unknown'
const dayNow = (state: CreatureState): number => (Number.isFinite(Number(state.day)) ? Number(state.day) : 0)

function pruneDays<T extends { day: number }>(list: T[], day: number): T[] {
  const kept = list.filter((x) => x && Number.isFinite(Number(x.day)) && Number(x.day) >= day - KEEP_DAYS + 1)
  return kept.slice(-400)
}

export function dayUseFor(state: CreatureState, whoRaw: string): DayUse {
  const who = cleanName(whoRaw)
  const day = dayNow(state)
  if (!Array.isArray(state.dayUse)) state.dayUse = []
  let row = state.dayUse.find((x) => x && Number(x.day) === day && x.robot === who)
  if (!row) {
    row = {
      day,
      robot: who,
      turns: 0,
      talks: 0,
      objections: 0,
      answers: 0,
      labors: 0,
      modelCalls: 0,
      promptBytes: 0,
      tokensIn: 0,
      tokensOut: 0,
    }
    state.dayUse = pruneDays([...state.dayUse, row], day)
  }
  return row
}

export function noteTurn(state: CreatureState, who: string, count = 1): void {
  dayUseFor(state, who).turns += count
}

export function noteTalk(state: CreatureState, aRaw: string, bRaw: string, lines = 0): void {
  const a = cleanName(aRaw)
  const b = cleanName(bRaw)
  if (!a || !b || a === b) return
  const pair = [a, b].sort((x, y) => x.localeCompare(y)).join(' & ')
  const day = dayNow(state)
  if (!Array.isArray(state.talkUse)) state.talkUse = []
  let row = state.talkUse.find((x) => x && Number(x.day) === day && x.pair === pair)
  if (!row) {
    row = { day, pair, talks: 0, lines: 0 } as TalkUse
    state.talkUse = pruneDays([...state.talkUse, row], day)
  }
  row.talks += 1
  row.lines += Math.max(0, Math.floor(Number(lines) || 0))
  noteTurn(state, a, 0)
  noteTurn(state, b, 0)
  const ra = dayUseFor(state, a)
  const rb = dayUseFor(state, b)
  ra.talks += 1
  rb.talks += 1
}

export function noteObjection(state: CreatureState, who: string): void {
  dayUseFor(state, who).objections += 1
}

export function noteAnswer(state: CreatureState, who: string): void {
  dayUseFor(state, who).answers += 1
}

export function noteLabor(state: CreatureState, who: string, count = 1): void {
  dayUseFor(state, who).labors += count
}

export function recordModelUse(
  state: CreatureState,
  who: string,
  use: { calls: number; promptBytes: number; tokensIn: number; tokensOut: number },
): void {
  if (!use.calls && !use.promptBytes && !use.tokensIn && !use.tokensOut) return
  const row = dayUseFor(state, who)
  row.modelCalls += Math.max(0, Math.floor(Number(use.calls) || 0))
  row.promptBytes += Math.max(0, Math.floor(Number(use.promptBytes) || 0))
  row.tokensIn += Math.max(0, Math.floor(Number(use.tokensIn) || 0))
  row.tokensOut += Math.max(0, Math.floor(Number(use.tokensOut) || 0))
}

/** Piece 91 migration: schema 15, p91, cheap dayUse/talkUse counters. */
export function ensurePiece91(state: CreatureState, now: Date = new Date()): boolean {
  let changed = false
  if (Number(state.version) < 15) {
    state.version = 15
    changed = true
  }
  if (state.liveBuild !== 'p91') {
    state.liveBuild = 'p91'
    state.lastDeployAt = now.toISOString()
    changed = true
  }
  const rawDays = (state as unknown as { dayUse?: unknown }).dayUse
  if (!Array.isArray(rawDays)) {
    state.dayUse = []
    changed = true
  } else if (rawDays.some((x) => !x || typeof x !== 'object')) {
    state.dayUse = rawDays.filter((x) => x && typeof x === 'object') as DayUse[]
    changed = true
  }
  const rawTalks = (state as unknown as { talkUse?: unknown }).talkUse
  if (!Array.isArray(rawTalks)) {
    state.talkUse = []
    changed = true
  } else if (rawTalks.some((x) => !x || typeof x !== 'object')) {
    state.talkUse = rawTalks.filter((x) => x && typeof x === 'object') as TalkUse[]
    changed = true
  }
  if (state.dayUse && state.dayUse.length > 400) {
    state.dayUse = state.dayUse.slice(-400)
    changed = true
  }
  if (state.talkUse && state.talkUse.length > 400) {
    state.talkUse = state.talkUse.slice(-400)
    changed = true
  }
  return changed
}

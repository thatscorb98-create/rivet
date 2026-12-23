import type { CreatureState } from '../../shared/types'
import { goalAction, isWorkPlace, MAKING, WORK_PLACES, type Act } from './rhythm'
import { LANDMARK_JOB_NAMES } from '../../shared/landmarks'
import { KEEPSAKE_JOB_NAMES } from '../../shared/keepsakes'
import { TIDY_JOBS } from '../../shared/tidy'
import { THOUGHT_ACTS, actsToday, dayKeyOf } from '../../shared/dayacts'
import { localDateKey } from './apply'

/**
 * The rules that keep a day full.
 *
 * Corbin's complaint: Rivet looks and stares, and hours pass with no painting, no
 * note and no pots. Pino is always busy. These are the plain rules that stop a
 * block of staring and put real work in its place. Nothing here asks a model and
 * nothing here invents an act: every act named is one the yard really offers.
 */

/** The acts that only look. One is allowed, a run of them is not. */
export const STILL = new Set(['stand', 'ponder', 'wonder', 'sky', 'think', 'look', 'roost', 'rest', 'reflect'])

/** How many still acts may sit in the last ten. Two, no more. */
export const STILL_IN_TEN = 2

/**
 * Why this still act may not be chosen now, or null when it may.
 *
 * - no two still acts in a row: he does something, then he may stop;
 * - never a third still act in his last ten real acts.
 */
export function stillRunReason(acts: Act[], action: string): string | null {
  if (!STILL.has(action)) return null
  const last = acts[acts.length - 1]
  if (last && STILL.has(last.action)) return 'you just stopped and looked. Do a real thing with the time'
  const recent = acts.slice(-10)
  if (recent.filter((a) => STILL.has(a.action)).length >= STILL_IN_TEN)
    return 'you have stood and looked twice already. Make something with the time'
  return null
}

/** True when this act leaves a real thing behind, or is real work on the place. */
export const MAKES_THINGS = new Set([
  ...MAKING,
  ...LANDMARK_JOB_NAMES,
  ...KEEPSAKE_JOB_NAMES,
  ...TIDY_JOBS.map((j) => j.name),
  'sculpt',
  'scrape',
  'dig',
  'bucket',
  'digsand',
  'pilesand',
  'pushbarrow',
  'smoothsand',
  'sew',
  'prune',
  'potmove',
  'pots',
  'tidy',
  'turn',
  'weed',
  'rake',
  'stack',
  'porch',
  'lakeside',
])

/**
 * The acts that leave a thing behind that the person can see: a picture, a note,
 * a page, a watered pot, a garden row, a statue, a build. A look is not one, and
 * a check of the pots is not one either.
 *
 * This is the list a loud making want pulls him to. Corbin's own words for a
 * making act were "paint, note, pot, garden, sandbox, build", and that is this
 * set. `MAKING` stays as it is, because the tally and the block rules read it.
 */
export const REAL_WORK = new Set([
  'paint',
  'write',
  'page',
  'build',
  'shift',
  'sow',
  'mend',
  'dig',
  'bucket',
  'digsand',
  'pilesand',
  'pushbarrow',
  'smoothsand',
  'sculpt',
  'scrape',
  'prune',
  'potmove',
  'pots',
  'plant',
  'water',
  'tidy',
  'weed',
  'rake',
  'stack',
  'porch',
  'lakeside',
  ...LANDMARK_JOB_NAMES,
  ...KEEPSAKE_JOB_NAMES,
  ...TIDY_JOBS.map((j) => j.name),
])

/** The real acts that change the world, not a rest or a look. */
export const REAL_CHANGE_ACTS = new Set([...REAL_WORK].filter((name) => !['porch', 'lakeside', 'pots'].includes(name)))

/** True when the act is a real change in the world. */
export const isRealChangeAct = (name: unknown): boolean => REAL_CHANGE_ACTS.has(String(name ?? ''))

/** The quiet filler rows that show a day spent pacing instead of working. */
export const PACING_ACTS = new Set([
  'walk',
  'examine',
  'stand',
  'like',
  'sit',
  'sun',
  'ponder',
  'sky',
  'look',
  'lap',
  'think',
  'wonder',
  'roost',
  'rest',
  'reflect',
  'readback',
  'readnotice',
  'touchwater',
  'carry',
  'pickup',
])

/** A day counts as mostly pacing at 60% quiet rows, with at least 20 rows. */
export const PACING_QUIET_SHARE = 0.6
export const PACING_MIN_ROWS = 20
/** While the day is mostly pacing, one quiet act is allowed between real change acts. */
export const PACING_QUIET_BETWEEN = 1
/** Kept for reading the age of the last real change act; it does not grant a fresh grace. */
export const PACING_FRESH_MINS = 5

/** Today's pacing numbers from the trace: quiet rows, all rows, real change count, and quiet acts since the last real change act. */
export function pacingToday(state: CreatureState): {
  rows: number
  quiet: number
  share: number
  realChange: number
  quietSinceWork: number
  minutesSinceWork: number
} {
  const key = dayKeyOf(state)
  const trace = ((state as unknown as {
    trace?: { at?: string; action?: string; refused?: boolean }[]
  }).trace ?? []) as { at?: string; action?: string; refused?: boolean }[]
  const today = trace.filter((r) => {
    if (!r || r.refused) return false
    const ms = Date.parse(String(r.at ?? ''))
    return Number.isFinite(ms) && localDateKey(new Date(ms)) === key
  })
  const quiet = today.filter((r) => PACING_ACTS.has(String(r.action ?? ''))).length
  let lastWork = 0
  let lastWorkIndex = -1
  let realChange = 0
  today.forEach((r, i) => {
    if (!REAL_CHANGE_ACTS.has(String(r.action ?? ''))) return
    realChange += 1
    lastWorkIndex = i
    const ms = Date.parse(String(r.at ?? ''))
    if (Number.isFinite(ms) && ms > lastWork) lastWork = ms
  })
  const afterWork = lastWorkIndex < 0 ? today : today.slice(lastWorkIndex + 1)
  const quietSinceWork = afterWork.filter((r) => PACING_ACTS.has(String(r.action ?? ''))).length
  const nowMs = Date.parse(String(state.lastTick ?? '')) || Date.now()
  return {
    rows: today.length,
    quiet,
    share: today.length ? quiet / today.length : 0,
    realChange,
    quietSinceWork,
    minutesSinceWork: lastWork ? (nowMs - lastWork) / 60_000 : Number.POSITIVE_INFINITY,
  }
}

/**
 * True while today's trace is mostly quiet pacing and at least one quiet act
 * has run since the last real change act. It stands down only when the day's
 * quiet share falls below the line; a real act no longer buys five fresh minutes.
 */
export function mostlyPacingToday(state: CreatureState): boolean {
  const p = pacingToday(state)
  return p.rows >= PACING_MIN_ROWS && p.share >= PACING_QUIET_SHARE && p.quietSinceWork >= PACING_QUIET_BETWEEN
}

/**
 * True when his making need is at or past the high mark, or when his real day
 * shows mostly pacing and a quiet act has run since the last real change act.
 * A high rest or quiet need, or low energy, still lets him stop and rest.
 */
export const isHighMakingNeed = (state: CreatureState): boolean => {
  if (Number(state.needs?.making ?? 0) >= 0.6) return true
  const rest = Number(state.needs?.rest ?? 0)
  const quiet = Number(state.needs?.quiet ?? 0)
  const energy = Number(state.feelings?.energy ?? 1)
  if (rest >= 0.7 || quiet >= 0.7 || energy < 0.3) return false
  return mostlyPacingToday(state)
}

type SpreadTrace = { at?: string; action?: string; place?: string; refused?: boolean }

/** Real change acts at one place today, from his trace. */
export function realActsTodayAtPlace(state: CreatureState, place: string): number {
  const key = dayKeyOf(state)
  const rows = ((state as unknown as { trace?: SpreadTrace[] }).trace ?? []) as SpreadTrace[]
  return rows.filter(
    (r) =>
      r &&
      !r.refused &&
      String(r.at ?? '').slice(0, 10) === key &&
      String(r.place ?? '') === place &&
      REAL_CHANGE_ACTS.has(String(r.action ?? '')),
  ).length
}

/** All trace rows at one place today. */
export function placeRowsToday(state: CreatureState, place: string): number {
  const key = dayKeyOf(state)
  const rows = ((state as unknown as { trace?: SpreadTrace[] }).trace ?? []) as SpreadTrace[]
  return rows.filter((r) => r && !r.refused && String(r.at ?? '').slice(0, 10) === key && String(r.place ?? '') === place).length
}

/** A place with fewer real change acts today wins; ties go to fewer rows today. */
export function comparePlaceSpread(state: CreatureState, a: string, b: string): number {
  return (
    realActsTodayAtPlace(state, a) - realActsTodayAtPlace(state, b) ||
    placeRowsToday(state, a) - placeRowsToday(state, b)
  )
}

/** The places in spread order: no real act today comes before the place with the most rows. */
export function spreadPlaces(state: CreatureState, places: string[]): string[] {
  return [...places].sort((a, b) => comparePlaceSpread(state, a, b))
}

/**
 * How today balances thinking against real work.
 * Ask/ponder/think/wonder may not outnumber the real work acts he did today.
 * An empty day allows one quiet thought; after that a real act comes first.
 */
export function dayBalance(
  state: CreatureState,
  key: string = dayKeyOf(state),
): { work: number; thoughts: number; capped: boolean } {
  const acts = actsToday(state, key)
  const work = acts.filter((d) => REAL_WORK.has(d.action)).length
  const thoughts = acts.filter((d) => THOUGHT_ACTS.has(d.action)).length
  return { work, thoughts, capped: thoughts >= work && (thoughts > 0 || work > 0) }
}

/**
 * What a loud making want narrows the day to: real work here, or the walk that
 * reaches it.
 *
 * The list is never emptied: when nothing here makes a thing and no work place
 * can be walked to, the day keeps the choices it had. A want steers the day; it
 * never stops it.
 */
export function narrowedToWork<T extends { name: string; param?: string }>(can: T[], want: number): T[] {
  if (!(want >= 0.5)) return can
  const here = want >= 0.6 ? can.filter((o) => isRealChangeAct(o.name)) : can.filter((o) => REAL_WORK.has(o.name))
  if (here.length) return here
  const toward = can.filter((o) => o.name === 'walk' && isWorkPlace(o.param ?? ''))
  if (toward.length) return toward.slice(0, 1)
  // nothing can be made here and no work place is named: a walk is still the way
  // out of the corner, so the day moves before it stares
  const anyWalk = can.filter((o) => o.name === 'walk')
  return anyWalk.length ? anyWalk.slice(0, 1) : can
}

/**
 * True when a block is full: it made something, or it worked the place, or it
 * walked to a work place, or it sat down on purpose. A block of looks is not full.
 */
export function blockIsFull(actions: string[], places: string[] = []): boolean {
  if (actions.some((a) => MAKES_THINGS.has(a))) return true
  if (actions.includes('sit')) return true
  return places.some((p) => WORK_PLACES.has(p))
}

/** The names of the blocks in his record that held nothing but looks and moves. */
export function emptyBlocks(acts: Act[], size = 5): number[] {
  const empty: number[] = []
  for (let i = 0; i + size <= acts.length; i += size) {
    const slice = acts.slice(i, i + size)
    if (!blockIsFull(slice.map((a) => a.action), slice.map((a) => a.place))) empty.push(i / size)
  }
  return empty
}

/**
 * True when this block has spent real time and has still made nothing.
 *
 * The loop reads this after every act: past two thirds of a block with no making
 * act means the block owes the day real work, and the next pick is narrowed to
 * making acts and walks to a work place.
 */
export function owesMaking(state: CreatureState, covered: number, blockSecs: number): boolean {
  const acts = (state.plan?.acts ?? []).map((a) => goalAction(String(a.do ?? '')) ?? '')
  if (!acts.length) return false
  if (acts.some((a) => MAKES_THINGS.has(a))) return false
  return covered >= Math.max(40, Math.floor(blockSecs * 0.4))
}

/** The longest run of one action in a list, and its name. */
export function longestRun(actions: string[]): { action: string; n: number } {
  let best = { action: '', n: 0 }
  let run = 0
  let last = ''
  for (const a of actions) {
    run = a === last ? run + 1 : 1
    last = a
    if (run > best.n) best = { action: a, n: run }
  }
  return best
}

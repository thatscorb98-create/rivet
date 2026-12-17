import type { CreatureState, DecisionRecord } from './types'
import { placeLabelOf } from './places'

/**
 * The real acts of one day, read from what the world confirmed.
 *
 * Used by the chat and his inner answer so what he says comes from what he
 * really did that day and where he did it, never a loop about walking paths.
 */
export const THOUGHT_ACTS = new Set(['ask', 'ponder', 'think', 'wonder'])

const NOT_DOING = new Set([
  ...THOUGHT_ACTS,
  'walk',
  'lap',
  'follow',
  'obey',
  'nothing',
  'stand',
  'sky',
  'roost',
  'rest',
  'reflect',
  'look',
  'examine',
])

const dateKey = (iso: string | undefined): string => String(iso ?? '').slice(0, 10)

/** The plain reason a chore is refused once it has already been done twice today. */
export const CHORE_COOLDOWN_WHY = 'you already did this twice today'

/** Tidying, repair, hauling and upkeep acts: real work, but not fresh all day. */
export const CHORE_ACTIONS = new Set([
  'bailjetty',
  'coilrope',
  'mendplank',
  'sweepbridge',
  'mendbridge',
  'crossbridge',
  'planeboard',
  'sawboard',
  'tightenvice',
  'pickgreens',
  'sowtray',
  'mist',
  'postnotice',
  'sortnotice',
  'pinmark',
  'stack',
  'rake',
  'weed',
  'tidy',
  'water',
  'tend',
  'picksticks',
  'pickstones',
  'pullweeds',
  'sweeppath',
  'gatherkindling',
  'sweepash',
  'layfire',
  'tendfire',
  'sweepflags',
])

const LANDMARK_CHORE_COUNTERS: Record<string, [string, string]> = {
  sowtray: ['greenhouse', 'sown'],
  mist: ['greenhouse', 'watered'],
  pickgreens: ['greenhouse', 'picked'],
  planeboard: ['workbench', 'planed'],
  sawboard: ['workbench', 'sawn'],
  tightenvice: ['workbench', 'fixed'],
  crossbridge: ['footbridge', 'crossed'],
  sweepbridge: ['footbridge', 'swept'],
  mendbridge: ['footbridge', 'mended'],
  postnotice: ['parkboard', 'posted'],
  sortnotice: ['parkboard', 'tidied'],
  bailjetty: ['jetty', 'bailed'],
  coilrope: ['jetty', 'coiled'],
  mendplank: ['jetty', 'mended'],
  gatherkindling: ['firepit', 'kindled'],
  sweepash: ['firepit', 'swept'],
  layfire: ['firepit', 'lit'],
}

const KEEPSAKE_CHORE_COUNTERS: Record<string, [string, string]> = {
  tendfire: ['firepit', 'tended'],
  sweepflags: ['path', 'swept'],
}

const countOf = (value: unknown): number => {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * How many times this chore has really been done, from his own state.
 *
 * The world keeps lifetime counters for landmark and keepsake jobs, and for
 * tidying, stacked wood and cleared clutter. Today's decision, try and work
 * records fill the rest. Nothing is invented and nothing is written here.
 */
export function choreCountToday(state: CreatureState, action: string, now: Date = new Date()): number {
  const day = dateKey(now.toISOString())
  const world = ((state.world ?? {}) as unknown) as Record<string, unknown>
  let real = 0
  const marks = (world.landmarks ?? {}) as Record<string, Record<string, unknown>>
  const keeps = (world.keepsakes ?? {}) as Record<string, Record<string, unknown>>
  const landmark = LANDMARK_CHORE_COUNTERS[action]
  if (landmark) real = Math.max(real, countOf(marks[landmark[0]]?.[landmark[1]]))
  const keepsake = KEEPSAKE_CHORE_COUNTERS[action]
  if (keepsake) real = Math.max(real, countOf(keeps[keepsake[0]]?.[keepsake[1]]))
  if (action === 'tidy') real = Math.max(real, countOf(world.tidied))
  if (action === 'stack') real = Math.max(real, countOf(world.wood))
  const tidy = (world.tidy ?? {}) as { cleared?: Record<string, unknown>; pathSwept?: boolean }
  if (action === 'picksticks') real = Math.max(real, countOf(tidy.cleared?.sticks))
  if (action === 'pickstones') real = Math.max(real, countOf(tidy.cleared?.stones))
  if (action === 'pullweeds') real = Math.max(real, countOf(tidy.cleared?.weeds))
  if (action === 'sweeppath' && tidy.pathSwept) real = Math.max(real, 1)

  let today = 0
  for (const d of state.decisions ?? []) {
    if (d && d.ok !== false && d.action === action && dateKey(d.at) === day) today += 1
  }
  for (const t of ((state.tries ?? []) as unknown as { at?: string; action?: string; ok?: boolean }[])) {
    if (t && t.ok !== false && t.action === action && dateKey(t.at) === day) today += 1
  }
  const works = Array.isArray(world.work) ? (world.work as { at?: string; act?: string }[]) : []
  for (const w of works) {
    if (w && w.act === action && dateKey(w.at) === day) today += 1
  }
  return Math.max(real, today)
}

/** A chore stops being fresh after it has really been done twice today. */
export function choreDoneTwiceToday(state: CreatureState, action: string, now: Date = new Date()): boolean {
  return CHORE_ACTIONS.has(action) && choreCountToday(state, action, now) >= 2
}

/** The calendar day his clock is on now. */
export function dayKeyOf(state: CreatureState): string {
  return String(state.localDate ?? '').slice(0, 10) || dateKey(state.lastTick) || new Date().toISOString().slice(0, 10)
}

/** Successful acts from one day, oldest first. */
export function actsToday(state: CreatureState, key: string = dayKeyOf(state)): DecisionRecord[] {
  return (state.decisions ?? []).filter((d) => {
    if (!d || d.ok === false || !d.action) return false
    if (d.action === 'nothing') return false
    return dateKey(d.at) === key
  })
}

export type TodayDoing = {
  action: string
  at: string
  place: string
  placeLabel: string
  /** what he did, after "I", in plain words from the world's own line */
  what: string
}

/** Real things he did today, newest last, with the place he did them in. */
export function todayDoings(state: CreatureState, key: string = dayKeyOf(state)): TodayDoing[] {
  const out: TodayDoing[] = []
  for (const d of actsToday(state, key)) {
    if (NOT_DOING.has(d.action)) continue
    const raw = String(d.result ?? '').replace(/\s+/g, ' ').trim()
    if (!raw) continue
    const place = String(d.changes?.place ?? d.params?.to ?? '').trim()
    const what = raw.replace(/^You\b/i, 'I').replace(/^I\s+/i, '').replace(/[.!]+$/, '').trim()
    if (!what) continue
    out.push({
      action: d.action,
      at: d.at,
      place,
      placeLabel: place ? placeLabelOf(state, place) : '',
      what,
    })
  }
  return out
}

/** Distinct places he really worked or did something today, newest last. */
export function todayPlaces(state: CreatureState, key: string = dayKeyOf(state)): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const d of [...todayDoings(state, key)].reverse()) {
    if (!d.place || seen.has(d.place)) continue
    seen.add(d.place)
    out.push(d.place)
  }
  return out
}

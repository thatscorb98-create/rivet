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

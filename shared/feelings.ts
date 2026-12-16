import type { CreatureState, Feeling } from './types'

/**
 * What each act really does to him.
 *
 * Corbin's words: he wants Rivet to "have emotions, ponder things, have wonders,
 * be in different moods that influence what he does". The five feelings stay
 * exactly as they are and a low day stays allowed. What changes here is where the
 * numbers come from: every act carries its own small effect, so his feelings move
 * because of what he did, never because a timer ran. A walk tires him a little, a
 * long look lifts wonder, pruning lifts calm, a hard painting tires him and lifts
 * joy a little.
 *
 * The numbers are read by `moodOf` and by the offer list, so feeling and choice
 * are the same loop: what he does moves him, and what moved him decides what he
 * leans to next.
 */

export type Effect = Partial<Record<Feeling, number>>

/** One act's real effect on the five feelings, in the file's own 0 to 1 scale. */
export const EFFECTS: Record<string, Effect> = {
  // moving the body: it costs, and the yard opens a little
  walk: { energy: -0.02, wonder: 0.005 },
  lap: { energy: -0.06, wonder: 0.01, joy: 0.01 },
  follow: { energy: -0.02, wonder: 0.02 },
  // work with the hands: it costs, and it gives
  paint: { energy: -0.03, joy: 0.04, wonder: 0.02, fullness: -0.01 },
  write: { joy: 0.02, calm: 0.03 },
  page: { joy: 0.03, calm: 0.02, energy: -0.01 },
  pin: { joy: 0.02 },
  build: { energy: -0.05, joy: 0.05, wonder: 0.01, fullness: -0.01 },
  shift: { energy: -0.04, joy: 0.03 },
  sow: { energy: -0.02, joy: 0.03, wonder: 0.02 },
  mend: { energy: -0.03, joy: 0.03, calm: 0.02 },
  dig: { energy: -0.05, joy: 0.03, fullness: -0.01 },
  bucket: { energy: -0.03, joy: 0.03, wonder: 0.01 },
  digsand: { energy: -0.04, joy: 0.03, fullness: -0.01 },
  pilesand: { energy: -0.03, joy: 0.03, wonder: 0.01 },
  pushbarrow: { energy: -0.05, joy: 0.04 },
  smoothsand: { energy: -0.03, calm: 0.04, joy: 0.02 },
  scrape: { energy: -0.03, joy: 0.03, calm: 0.02 },
  sculpt: { energy: -0.03, joy: 0.04, wonder: 0.01 },
  // the pot: the quiet, careful work
  pots: { calm: 0.03, wonder: 0.01 },
  water: { calm: 0.04, joy: 0.01 },
  prune: { calm: 0.05, joy: 0.02 },
  potmove: { energy: -0.02, calm: 0.02 },
  plant: { calm: 0.03, wonder: 0.02 },
  // looking: wonder, and almost no cost
  look: { wonder: 0.04 },
  examine: { wonder: 0.04, joy: 0.01 },
  sky: { wonder: 0.05, calm: 0.02 },
  readboard: { calm: 0.02, wonder: 0.01 },
  readback: { calm: 0.04, joy: 0.01 },
  turn: { calm: 0.02, wonder: 0.02 },
  tidy: { calm: 0.04 },
  insert: { calm: 0.03, joy: 0.01 },
  strike: { calm: 0.03, joy: 0.01 },
  unpin: { calm: 0.01 },
  // rest: it gives back
  sit: { energy: 0.04, calm: 0.05 },
  roost: { energy: 0.03, calm: 0.06 },
  sun: { energy: 0.05, joy: 0.03, calm: 0.02 },
  // thinking: the honest quiet acts
  ponder: { calm: 0.04, wonder: 0.02, energy: -0.01 },
  wonder: { wonder: 0.06, joy: 0.01 },
  stand: { energy: 0.01, calm: 0.02 },
  think: { wonder: 0.02, calm: 0.01 },
  ask: { wonder: 0.02 },
  request: { wonder: 0.01 },
  settle: { calm: 0.03 },
  // carrying
  pickup: { energy: -0.01, wonder: 0.01 },
  carry: { energy: -0.02, joy: 0.01 },
  use: { joy: 0.03, energy: -0.01 },
  obey: { calm: 0.01 },
}

const clamp = (n: number): number => Math.max(0, Math.min(1, Math.round(n * 1000) / 1000))

const base = (state: CreatureState): Record<Feeling, number> => ({
  fullness: state.feelings?.fullness ?? 0.5,
  energy: state.feelings?.energy ?? state.energy ?? 0.5,
  wonder: state.feelings?.wonder ?? 0.5,
  joy: state.feelings?.joy ?? 0.5,
  calm: state.feelings?.calm ?? 0.5,
})

/**
 * What this act did to him, applied at once.
 *
 * `hard` is a piece of work that took something out of him: the cost is doubled
 * and the good of it is a little stronger, so a real day of work reads in the
 * numbers by evening.
 */
export function applyEffect(state: CreatureState, action: string, hard = false): Record<Feeling, number> {
  const effect = EFFECTS[action]
  const before = base(state)
  const after = { ...before }
  if (effect) {
    for (const key of Object.keys(effect) as Feeling[]) {
      const delta = (effect[key] ?? 0) * (hard ? 1.7 : 1)
      after[key] = clamp(before[key] + delta)
    }
  }
  // a body has a floor: a tired day is slow, it is not a stopped one
  if (after.energy < 0.12) after.energy = 0.12
  state.feelings = after
  // his charge and his feelings are one number, never two that disagree
  state.energy = after.energy
  return after
}

/** What the last act did to the five numbers, for the record and for a check. */
export function effectOf(action: string, hard = false): Record<Feeling, number> {
  const out: Record<Feeling, number> = { fullness: 0, energy: 0, wonder: 0, joy: 0, calm: 0 }
  const e = EFFECTS[action]
  if (!e) return out
  for (const key of Object.keys(e) as Feeling[]) out[key] = (e[key] ?? 0) * (hard ? 1.7 : 1)
  return out
}

/** The acts that make a real thing, for what a loud making want leans to. */
const MAKING_ACTS = [
  'paint',
  'write',
  'page',
  'build',
  'dig',
  'shift',
  'sow',
  'mend',
  'bucket',
  'digsand',
  'pilesand',
  'pushbarrow',
  'smoothsand',
  'pots',
  'plant',
  'water',
  'prune',
  'sculpt',
  'scrape',
  'potmove',
]

/**
 * What his numbers say he leans to now.
 *
 * The rules are small and fixed, so the same numbers give the same list: low
 * energy means few walks and long still things; high wonder means looking, the
 * pond and the sky; low joy leaves the easel alone; high calm means the small
 * careful work. The mood's own lean is added to this by the offer list.
 */
export function feelingLean(state: CreatureState): { prefer: string[]; avoid: string[] } {
  const f = base(state)
  const prefer: string[] = []
  const avoid: string[] = []
  if (f.energy < 0.3) {
    avoid.push('walk', 'lap', 'follow', 'build', 'dig', 'shift', 'carry', 'mend')
    prefer.push('sit', 'roost', 'ponder', 'stand', 'sky', 'readback')
  } else if (f.energy > 0.7) {
    prefer.push('build', 'dig', 'lap', 'walk', 'sow', 'shift')
  }
  if (f.wonder > 0.6) prefer.push('look', 'examine', 'sky', 'ponder', 'wonder', 'follow', 'scrape')
  else if (f.wonder < 0.25) avoid.push('examine', 'look', 'sky')
  if (f.joy < 0.3) {
    avoid.push('paint', 'pin', 'lap', 'sun', 'build')
    prefer.push('sit', 'roost', 'ponder', 'write', 'readback')
  } else if (f.joy > 0.7) prefer.push('paint', 'sun', 'build', 'pin', 'sow')
  if (f.calm > 0.7) prefer.push('prune', 'tidy', 'readback', 'strike', 'insert', 'scrape', 'pots')
  else if (f.calm < 0.3) {
    avoid.push('prune', 'tidy', 'insert', 'strike')
    prefer.push('walk', 'stand', 'sky', 'sit')
  }
  if (f.fullness < 0.3) avoid.push('dig', 'build', 'lap', 'mend')
  // A want that has gone unmet is loud, and a feeling must be able to start real
  // work, not only a stare. Corbin's words: "all he does is stare". A tired man
  // may still walk to the easel; a lap is what a tired man does not do.
  if ((state.needs?.making ?? 0) >= 0.5) {
    prefer.push(...MAKING_ACTS)
    prefer.push('walk')
    const notWanted = new Set(MAKING_ACTS)
    for (let i = avoid.length - 1; i >= 0; i--) if (notWanted.has(avoid[i]) || avoid[i] === 'walk') avoid.splice(i, 1)
  }
  return { prefer: [...new Set(prefer)], avoid: [...new Set(avoid)] }
}

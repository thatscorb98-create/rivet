import type { CreatureState, DecisionRecord } from '../../shared/types'
import { buildOf, wishesOf } from '../../shared/mind'
import { kindOfAct } from './kinds'
import { LANDMARK_JOB_NAMES } from '../../shared/landmarks'
import { KEEPSAKE_JOB_NAMES } from '../../shared/keepsakes'
import { TIDY_JOBS } from '../../shared/tidy'

/**
 * The shape of what he really did, so a block is not the same act over and over.
 *
 * Corbin read the log and saw one act alternate: "sit down; check the pots; sit
 * down; check the pots" nine times in one block, and a goal ("plant the bean")
 * that was never done. This module is the small set of rules that reads his own
 * record and says what may not be done again yet, and what should be done with
 * the time instead.
 *
 * Nothing here asks a model. Every number is counted from the decisions that the
 * world really confirmed.
 */

/** The acts kept for the loop rules: twelve, so a morning is still free. */
export const ACT_WINDOW = 12

/** One act that really ran, as the rules read it. */
export type Act = {
  at: string
  action: string
  /** the action with its own subject or place: 'walk:pond', 'paint:duck' */
  key: string
  /** where he really was when it was done */
  place: string
}

/** A repeat is refused inside this many of his real acts. */
export const WINDOW = 5

/** The acts that make something, as against a look or a sit. */
export const MAKING = new Set([
  'paint',
  'write',
  'page',
  'pin',
  'plant',
  'water',
  'pots',
  'use',
  'examine',
  // a change to his own yard is real work too, and it counts as making something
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
  ...LANDMARK_JOB_NAMES,
  ...KEEPSAKE_JOB_NAMES,
  ...TIDY_JOBS.map((j) => j.name),
])

/** The acts that really settle the making want: a look at work is not making it. */
export const SETTLES_MAKING = new Set([...MAKING].filter((name) => name !== 'examine'))

/** The acts that may not be more than twice in thirty. */
export const QUIET = new Set(['sit', 'look'])

/** The places where real work is done. A walk to one of them is how work starts. */
export const WORK_PLACES = new Set([
  'easel',
  'desk',
  'board',
  'house',
  'studio',
  'journal',
  'garden',
  'sandbox',
  'park',
  'greenhouse',
  'workbench',
  'footbridge',
  'parkboard',
  'jetty',
  'firepit',
  'reeds',
  'tree',
  'pondtree',
  'path',
  'stones',
])

/** The work that must happen at a work place. A visit there ends in the work. */
const WORK_AT: Record<string, string[]> = {
  easel: ['paint', 'examine'],
  studio: ['paint', 'examine', 'line', 'tidy'],
  journal: ['write', 'readback', 'page', 'examine', 'tidy'],
  desk: ['write', 'page'],
  board: ['pinmark', 'pin'],
  house: ['pots', 'plant', 'water', 'pick', 'porch', 'tidy', 'examine'],
  // the garden bed and the sand are real work too: a row takes a seed, a can or a
  // pick, and the stone in the sand takes one cut at a time
  garden: ['plant', 'water', 'pick', 'weed', 'rake', 'stack', 'examine'],
  sandbox: ['bucket', 'digsand', 'pilesand', 'pushbarrow', 'smoothsand', 'sculpt', 'scrape', 'examine'],
  streetbench: ['stack', 'sit', 'examine'],
  seat: ['sit', 'lakeside'],
  pond: ['lakeside'],
  reeds: ['weave', 'lakeside'],
  park: ['look', 'ponder', 'wonder', 'sky'],
  greenhouse: ['sowtray', 'mist', 'pickgreens'],
  workbench: ['carve', 'planeboard', 'sawboard', 'tightenvice'],
  footbridge: ['crossbridge', 'sweepbridge', 'mendbridge'],
  parkboard: ['pinmark', 'readnotice', 'postnotice', 'sortnotice'],
  jetty: ['floatboat', 'skipstone', 'bailjetty', 'coilrope', 'mendplank'],
  firepit: ['tendfire', 'gatherkindling', 'sweepash', 'layfire'],
  stones: ['cairn'],
  tree: ['hangswing', 'hangfeeder'],
  pondtree: ['touchwater'],
  path: ['sweepflags'],
}

const paramOf = (d: DecisionRecord): string =>
  String(d.params?.to ?? d.params?.subject ?? d.params?.at ?? d.params?.what ?? '')
    .toLowerCase()
    .trim()

const keyOf = (action: string, param: string): string => (param ? `${action}:${param}` : action)

/** His real acts, oldest first, from what the world confirmed. */
export function realActs(state: CreatureState, n = 30): Act[] {
  let at: string | null = null
  return (state.decisions ?? [])
    .filter((d) => d.ok !== false && d.action && d.action !== 'nothing')
    .map((d) => {
      // where he was when the act was done: a walk sets it, and any act keeps it
      const walked = String(d.params?.to ?? d.params?.at ?? '').toLowerCase()
      const place = walked && (d.action === 'walk' || d.action === 'follow' || d.action === 'obey') ? walked : (String(d.changes?.place ?? '') || at || '')
      at = place || at
      return {
        at: d.at,
        action: d.action,
        key: keyOf(d.action, paramOf(d)),
        place,
      }
    })
    .slice(-n)
}

/** True when this exact act (action and its own subject) ran in the window. */
export function inWindow(acts: Act[], key: string): boolean {
  return acts.slice(-WINDOW).some((a) => a.key === key)
}

/** How many of the last `n` acts were this action. */
export function countOf(acts: Act[], action: string, n = 30): number {
  return acts.slice(-n).filter((a) => a.action === action).length
}

/**
 * True when choosing this action now would make ABAB.
 *
 * One pair in a row is ordinary (walk out, and back). The same pair a second
 * time is the loop Corbin saw, so the fourth act of the shape is refused.
 */
export function makesAlternation(acts: Act[], action: string): boolean {
  const n = acts.length
  if (n < 3) return false
  const a = acts[n - 3].action
  const b = acts[n - 2].action
  const c = acts[n - 1].action
  return a === c && a !== b && b === action
}

/**
 * Why this act would make the day a loop, or null when it would not.
 *
 * Corbin's words: his acts "feel more in a loop or repeated over and over". Two
 * rules catch that, and both read only his own record:
 *  - the next act must not be the same kind of thing, in the same place, as the
 *    one just done;
 *  - no kind may be three in a row.
 * Twelve acts is the window: long enough to see a rut, short enough to leave a
 * whole morning free.
 */
export function loopReason(acts: Act[], action: string, place: string): string | null {
  const last = acts[acts.length - 1]
  if (!last) return null
  const kind = kindOfAct(action)
  const here = (place ?? '').toLowerCase().trim()
  const there = (last.place ?? '').toLowerCase().trim()
  if (kind === kindOfAct(last.action) && (!here || !there || here === there))
    return 'that is the same kind of thing you just did, in the same place. Do something else with the time'
  if (
    acts.length >= 2 &&
    kindOfAct(acts[acts.length - 1].action) === kind &&
    kindOfAct(acts[acts.length - 2].action) === kind
  )
    return 'that would be three of the same kind in a row. Break it'
  return null
}

/**
 * Why this act may not be chosen now, or null when it may.
 *
 * `param` is the act's own subject or place, so walking to the pond twice in the
 * window is refused while walking to the tree is not. A name that repeats in the
 * window is refused too, unless it is the only thing on offer: the caller passes
 * `sole` when the choice is the last one left.
 */
export function refuseReason(acts: Act[], action: string, param = '', sole = false): string | null {
  if (action === 'obey') return null
  const key = keyOf(action, param.toLowerCase().trim())
  if (!sole && inWindow(acts, key)) return 'you did that a moment ago. Do something else with the time'
  if (!sole && makesAlternation(acts, action)) return 'that would be the same two things taking turns. Break the pattern'
  if (QUIET.has(action) && countOf(acts, action) >= 2) return 'you have sat and looked twice in the last thirty acts. Make something instead'
  return null
}

/** The counts that the block is judged on: thirty real acts. */
export function tally(acts: Act[], n = 30): { total: number; making: number; quiet: number; places: Record<string, number> } {
  const window = acts.slice(-n)
  const places: Record<string, number> = {}
  for (const a of window) if (a.place) places[a.place] = (places[a.place] ?? 0) + 1
  return {
    total: window.length,
    making: window.filter((a) => MAKING.has(a.action)).length,
    quiet: window.filter((a) => QUIET.has(a.action)).length,
    places,
  }
}

/** True while he is behind on real work: fewer than six making acts in thirty. */
export function needsMaking(acts: Act[]): boolean {
  const t = tally(acts)
  if (t.total < 6) return false
  return t.making < Math.max(2, Math.ceil(t.total / 5))
}

/** True when one place holds more than four tenths of his last thirty acts. */
export function placeHeavy(acts: Act[], place: string): boolean {
  const t = tally(acts)
  if (t.total < 10) return false
  return (t.places[place] ?? 0) / t.total > 0.4
}

/** The work a visit to this place must end in, if any. */
export function workAt(place: string): string[] {
  return WORK_AT[place] ?? []
}

/** The place where an act is really done, or '' when it can be done anywhere. */
export function placeFor(action: string): string {
  if (action === 'paint' || action === 'examine') return 'easel'
  if (action === 'write' || action === 'page') return 'desk'
  if (action === 'pin' || action === 'readboard') return 'board'
  if (action === 'hangfeeder' || action === 'hangswing') return 'tree'
  if (action === 'pots' || action === 'plant' || action === 'water' || action === 'use') return 'house'
  return ''
}

/** True when the act leaves him at a place where real work is done. */
export function isWorkPlace(place: string): boolean {
  return WORK_PLACES.has(place)
}

/**
 * The action a goal names, read from its words.
 *
 * "plant the bean" is `plant`, "paint the pond" is `paint`, "write a page" is
 * `page`. A goal that names no real action at all is `null`, and the block picks
 * a real one instead of chasing a sentence.
 */
export function goalAction(title: string): string | null {
  const t = (title ?? '').toLowerCase()
  if (!t.trim()) return null
  // Read, hang and lookup titles have their own real acts. They must be read
  // before the broad board/notice, look and swing words below, and before the
  // body-line guard, so "look at the board" is readboard, not look or pin.
  if (
    (/\bboard\b/.test(t) && /\b(read|reads|reading|look|looks|looking|looked|check|checks|checking|checked|see|seeing|saw)\b/.test(t)) ||
    /\b(read|reads|reading)\b.*\bnotice\b/.test(t)
  )
    return 'readboard'
  if (
    /\bhangfeeder\b/.test(t) ||
    (/\bfeeder\b/.test(t) && /\b(hang\w*|hung|put\w*|set\w*|fix\w*|tie\w*|tied|mount\w*)\b/.test(t))
  )
    return 'hangfeeder'
  if (
    /\bhangswing\b/.test(t) ||
    (/\bswing\b/.test(t) && /\b(hang\w*|hung|put\w*|set\w*|fix\w*|tie\w*|tied|mount\w*)\b/.test(t))
  )
    return 'hangswing'
  if (/\blook\s+up\b|\blooked\s+up\b|\blookup\b/.test(t)) return 'lookup'
  // his own body lines are moves, not goals. "I walked to the writing desk" and
  // "I stood still at the house and turned the flat stone over" were both stored
  // as goals and then refused by the goal check: they name a move, so they read
  // as one here and are never taken up as a goal.
  if (/^(i\s+)?(walked|walking|stepped|stepping|stood|standing|sat|sitting|looked|looking)\b/.test(t)) return 'walk'
  if (/\b(plant|sow|seed)\b/.test(t)) return 'plant'
  if (/\bwater(ing)?\b/.test(t)) return 'water'
  if (/\b(pot|pots|bean|beans|soil)\b/.test(t)) return 'pots'
  if (/\bpaint(ing)?\b/.test(t)) return 'paint'
  if (/\b(page)\b/.test(t)) return 'page'
  if (/\b(write|writing|journal|note)\b/.test(t)) return 'write'
  if (/\b(pin|board|notice)\b/.test(t)) return 'pin'
  if (/\b(walk|lap|stroll)\b/.test(t)) return 'walk'
  if (/\b(sit|rest|watch)\b/.test(t)) return 'sit'
  if (/\b(look|watch|study|examine)\b/.test(t)) return 'look'
  if (/\b(think|wonder|turn)\b/.test(t)) return 'think'
  if (/\b(ask|question)\b/.test(t)) return 'ask'
  if (/\b(use|swing|ride)\b/.test(t)) return 'use'
  return null
}

/**
 * True when the goal can really be done at all.
 *
 * The goal is checked against the real state before the block starts. A goal
 * that names no real action is refused, and so is one the yard cannot do: "plant
 * the bean" while the pot already holds a growing bean. A goal that needs a walk
 * first is real, because he can walk.
 */
export function goalIsReal(title: string, canActions: string[], state: CreatureState): { ok: boolean; why: string } {
  const action = goalAction(title)
  if (!action) return { ok: false, why: 'the goal names no real thing he can do' }
  // a move is not a goal. Corbin saw his own walk stored as the next goal and
  // then refused by this very check: a walk needs a real thing at the end of it.
  if (action === 'walk' || action === 'sit' || action === 'look' || action === 'stand')
    return { ok: false, why: 'a move is not a goal: it needs a real thing to do at the end of it' }
  if (action === 'plant') {
    const pot = wishesOf(state)
      .map((w) => (buildOf(w.build)?.key === 'pot' ? w.pot : null))
      .find(Boolean)
    if (pot && !pot.dead) return { ok: false, why: 'the pot already has something growing in it' }
  }
  if (canActions.includes(action)) return { ok: true, why: '' }
  // the act needs a walk first, and every place in the yard is a walk away
  return { ok: true, why: '' }
}

/**
 * Which offer he takes when the model is not choosing.
 *
 * Sorting by action name made every walk a tie, and a stable sort then walked
 * the offer list in order: desk, board, seat, house, easel, and again. A place
 * he just wrote about wins. Otherwise the pick moves with what he last said and
 * how many acts he has done, so the list order is not a ring.
 */
export function pickOffer<T extends { name: string; param?: string }>(
  state: CreatureState,
  can: T[],
  lean: string[] = [],
  avoid: string[] = [],
  /** one extra copy in the pool per like, two at most. Never shown anywhere */
  weight: Record<string, number> = {},
  /** fixed seed, for a test that must see the same day twice */
  seed?: number,
): T {
  const said = (state.thoughtLog ?? [])
    .slice(-3)
    .map((t) => (t.text ?? '').toLowerCase())
    .join(' ')
  const named = can.find((o) => o.param && said.includes(o.param.toLowerCase()))
  if (named) return named
  let h = seed ?? (state.decisions ?? []).length
  for (let i = 0; i < said.length; i++) h = (Math.imul(h, 33) + said.charCodeAt(i)) >>> 0
  // what the mood leans towards comes before what it does not want, and the pick
  // still moves with his own count, so a mood steers the day without turning it
  // into one act. A mood that leaned to a fixed short list made every act the
  // same three kinds, which is the loop again.
  const rank = (o: T): number => (lean.includes(o.name) ? 0 : avoid.includes(o.name) ? 2 : 1)
  const sorted = [...can].sort((a, b) => rank(a) - rank(b))
  const making = sorted.filter((o) => MAKING.has(o.name) || (o.name === 'walk' && WORK_PLACES.has(o.param ?? '')))
  const base = making.length && h % 3 === 0 ? making : sorted
  // the likes he said out loud come up more often: the pool holds one extra copy
  // of a liked act per like, two at most. Plain counting, no score, nothing shown
  const pool =
    Object.keys(weight).length === 0
      ? base
      : base.flatMap((o) => Array(1 + Math.min(2, Math.max(0, Math.round(weight[o.name] ?? 0)))).fill(o) as T[])
  return pool[h % pool.length]
}

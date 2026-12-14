import type { Soul } from '../../shared/soul'
import { MAKING } from './rhythm'

/**
 * The LIKE shelf, read plainly.
 *
 * He keeps a shelf of things he said he liked, in his own words, in `soul.json`.
 * This module turns that shelf into two things the day uses:
 *  - a weight, so an act he liked comes up more often;
 *  - a small goal, so a block with time left and no goal has something real to do.
 *
 * There is no score anywhere and no number is shown to him or on the page. A like
 * is one line he said, counted. Nothing here asks a model.
 */

/** The acts he liked, counted. Never shown, only used to steer the pick. */
export function likeCounts(soul: Soul): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const like of soul.memory.likes ?? []) {
    const act = (like.act ?? '').trim().toLowerCase()
    if (!act) continue
    counts[act] = (counts[act] ?? 0) + 1
  }
  return counts
}

/** The acts he liked, most liked first. This is what the pick leans on. */
export function likeLean(soul: Soul): string[] {
  return Object.entries(likeCounts(soul))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([act]) => act)
}

/**
 * The weight of each act in the offer list: one extra copy per like, at most two,
 * so a liked act comes up more often without taking the whole day.
 */
export function likeWeight(soul: Soul): Record<string, number> {
  const counts = likeCounts(soul)
  const weight: Record<string, number> = {}
  for (const [act, n] of Object.entries(counts)) weight[act] = Math.min(2, n)
  return weight
}

/** A small goal for a block that has real time left and nothing to do. */
export type SmallGoal = { action: string; title: string }

/** The plain title for a small goal, by the act it names. */
const TITLE_OF: Record<string, string> = {
  paint: 'paint the next picture',
  write: 'write the next note',
  page: 'write a page of your own',
  pin: 'pin one line on the board',
  pots: 'check the pots and water them',
  water: 'water the seed pot',
  plant: 'plant a seed in the pot',
  sculpt: 'sculpt something in the sand',
  scrape: 'smooth the sand',
  build: 'mend one thing in the yard',
  dig: 'dig one hole in the soil',
  tidy: 'put the crayons in order',
  turn: 'turn the canvas round',
  sew: 'sew one seam',
  use: 'use the thing you made',
}

/** Which acts he may take up as a small goal: work that leaves something behind. */
const GOAL_ACTS = new Set([...MAKING, 'sculpt', 'scrape', 'dig', 'sew', 'tidy', 'turn', 'sit'])

/**
 * The next small goal he gives himself.
 *
 * The order is plain:
 *  1. a thing he liked, if it can be done now and not just done;
 *  2. a thing the yard can do here that he has not done in a while, a try;
 *  3. nothing, and the block keeps to the work it already has.
 *
 * `can` is what the yard offers where he stands, so a goal is never a walk to a
 * thing the yard cannot do. Nothing here asks a model.
 */
export function nextSmallGoal(soul: Soul, can: string[], recent: string[] = []): SmallGoal | null {
  const offered = new Set(can)
  const doneLately = new Set(recent)
  const counts = likeCounts(soul)
  const liked = Object.entries(counts)
    .filter(([act]) => GOAL_ACTS.has(act) && (offered.has(act) || can.includes('walk')))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  for (const [act] of liked) {
    if (doneLately.has(act)) continue
    return { action: act, title: TITLE_OF[act] ?? `do ${act} again` }
  }
  // no like to lean on, or every liked act is refused: try a real thing he has
  // not done lately, in the order the yard offers it, so the day still fills
  const tries = can.filter((act) => GOAL_ACTS.has(act) && !doneLately.has(act))
  for (const act of tries) return { action: act, title: TITLE_OF[act] ?? `try ${act}` }
  return null
}

import type { Drawing } from './types'

/**
 * The contract between his mind and the page.
 *
 * He has a list of things he wants to do: paint, write, put a page live, read,
 * listen, and watch the water. Each has a spot in the yard, and the page draws
 * each spot with the thing he made there.
 */

/** One thing he made, so the person can open it. Newest last, kept to 40. */
export type MadeKind = 'page' | 'painting' | 'thought'

export type Made = {
  id: string
  at: string
  kind: MadeKind
  title: string
  /** a page: the path from the site root, e.g. 'made/the-light/index.html' */
  href?: string
  /** a painting: the flat shapes he wrote, drawn by the page */
  drawing?: Drawing
  /** a thought, or the words of a page */
  text?: string
  /** the day he made it, for the full screen view */
  day?: number
  /** what he saw in it when he looked, in his own words */
  note?: { works: string; weak: string; next: string; verdict?: string }
  /** what he was looking at when he made it */
  subject?: string
}

/** A spot in the yard. His feet go here, and he faces this way when he stops. */
export type Spot = {
  key: string
  /** what the page calls it: 'the easel' */
  label: string
  x: number
  z: number
  /** radians, the way he looks when he stands here */
  face: number
}

/**
 * The yard, as one flat place 26 by 18, with the house at the back. The keys
 * are the same in the prompt, in the state file and the page.
 */
export const SPOTS: Spot[] = [
  { key: 'easel', label: 'the easel', x: -3.4, z: 1.6, face: -2.4 },
  { key: 'desk', label: 'the writing desk', x: 3.4, z: 1.4, face: 2.5 },
  { key: 'board', label: 'the notice board', x: 4.6, z: -2.2, face: 2.9 },
  { key: 'seat', label: 'the seat by the water', x: -1.2, z: 6.2, face: 0.1 },
  { key: 'house', label: 'the house', x: 0.4, z: -1.2, face: 2.4 },
  { key: 'middle', label: 'the middle of the yard', x: 0.4, z: 2.6, face: 0.5 },
]

export const SPOT_KEYS = SPOTS.map((s) => s.key)

export const spotOf = (key: string): Spot =>
  SPOTS.find((s) => s.key === key) ?? SPOTS[SPOTS.length - 1]

/** Where the yard ends, so the page and the mind agree on the size. */
export const YARD = { w: 26, d: 18 }

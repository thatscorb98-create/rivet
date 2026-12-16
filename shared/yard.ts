import { BARROW_HOME, BUCKET_HOME, SANDBOX } from './sandbox'

/**
 * The yard, in the words the page and the mind both use.
 *
 * Every small thing has a name, a place, and one line about it. The scene puts
 * the thing there; the mind is told its name and the line, so what he paints
 * comes from what he can stand in front of, not from nothing.
 */

export type ThingKind =
  | 'tool'
  | 'plant'
  | 'stone'
  | 'water'
  | 'sky'
  | 'animal'
  | 'build'
  | 'light'
  | 'thing'

export type YardThing = {
  /** what he calls it: 'the leaning ladder' */
  name: string
  kind: ThingKind
  x: number
  z: number
  /** one short line, for the prompt and for the tap card */
  note: string
}

/** The yard is 32 by 24, with the house at the back. It was 26 by 18. */
export const YARD_BOX = { x0: -16, x1: 16, z0: -12, z1: 12 }

/**
 * How bright the yard is, and whether the lamp and the porch light are on.
 *
 * `hour` is Cleveland time (America/New_York), the same hour the header clock
 * shows. Night, from 20:00 to 06:00, is dark and the lights are on.
 */
export function lightFor(hour: number): { dayness: number; lamp: boolean } {
  const h = ((hour % 24) + 24) % 24
  const lamp = h >= 20 || h < 6
  if (lamp) return { dayness: 0.08, lamp }
  const sun = Math.max(0, Math.sin(((h - 6) / 12) * Math.PI))
  return { dayness: Math.round((0.55 + 0.45 * sun) * 100) / 100, lamp }
}

export const THINGS: YardThing[] = [
  { name: 'the house', kind: 'build', x: 20.3, z: -8.6, note: 'stone walls, a sound roof, a door that shuts' },
  { name: 'the porch step', kind: 'build', x: 20.3, z: -7.75, note: 'worn smooth in the middle' },

  { name: 'the garden bed', kind: 'plant', x: -7.4, z: -2.6, note: 'dark soil, beans on sticks, a row of greens' },
  { name: 'the flat stone path', kind: 'stone', x: 1.4, z: 1.1, note: 'one clear flagstone walk from the street to the greenhouse and the pond' },
  { name: 'the pond', kind: 'water', x: 3.4, z: 7.2, note: 'still water, the sky lying in it' },
  { name: 'the reeds at the pond', kind: 'plant', x: 6.15, z: 7.3, note: 'thin and green, moving when the air moves' },
  { name: 'the seat by the water', kind: 'build', x: -2.0, z: 6.2, note: 'three planks and a back, facing the pond' },
  { name: 'the park bench', kind: 'build', x: -8.8, z: 2.1, note: 'three planks and a back in the open park, facing the pond' },
  { name: 'the big tree', kind: 'plant', x: -9.6, z: -6.4, note: 'wide crown, a low branch to stand under' },
  { name: 'the small tree', kind: 'plant', x: 9.4, z: -6.6, note: 'young, thin, tied to a stake' },
  { name: 'the tree by the pond', kind: 'plant', x: 8.2, z: 4.2, note: 'leaves that move above the water' },
  { name: 'the grass tufts', kind: 'plant', x: -4, z: 0, note: 'coarse clumps, green gone pale at the tips' },

  { name: 'the wheelbarrow', kind: 'tool', x: BARROW_HOME.x, z: BARROW_HOME.z, note: 'on the sandbox plot beside the sandbox, one wheel and a wide tray' },
  { name: 'the watering can', kind: 'tool', x: -4.25, z: -2.85, note: 'in a row by the garden bed, dented spout, still holds water' },
  { name: 'the stack of boards', kind: 'tool', x: 11.45, z: -2.45, note: 'four boards squared up along the workbench corner' },
  { name: 'the leaning ladder', kind: 'tool', x: 12.25, z: -3.55, note: 'two rails against the workbench corner, rungs mended once' },
  { name: 'the clay pot', kind: 'tool', x: 18.3, z: -10.35, note: 'squared up on the house plot, empty, a crack down one side' },
  { name: 'the studio door pot', kind: 'tool', x: 18.45, z: 1.75, note: 'one clay pot beside the studio step' },
  { name: 'the journal door pot', kind: 'tool', x: 18.45, z: 8.95, note: 'one clay pot beside the journaling place step' },
  { name: 'the garden pots', kind: 'plant', x: -7.1, z: -4.25, note: 'four clay pots in a row on the garden plot' },
  { name: 'the lantern on the post', kind: 'light', x: -1.15, z: 4.9, note: 'glass and a warm filament, off in the day' },
  { name: 'the post box', kind: 'build', x: -0.9, z: -3.6, note: 'a tin box on a stick, screw loose' },


  { name: 'the notice board', kind: 'build', x: 4.6, z: -2.2, note: 'his thoughts, pinned one under the other' },
  { name: 'the clouds', kind: 'sky', x: 0, z: -18, note: 'slow, high, white on blue' },
  { name: 'the sun', kind: 'sky', x: 12, z: -14, note: 'low, warm, throwing long shadows' },
  { name: 'the birds', kind: 'animal', x: -6.8, z: -7.0, note: 'two on the grass and one on the park lamp cap' },
  { name: 'the sandbox', kind: 'thing', x: SANDBOX.cx, z: SANDBOX.cz, note: 'a house-sized wooden box full of sand on its own plot, with a path to it' },
  { name: 'the bucket', kind: 'tool', x: BUCKET_HOME.x, z: BUCKET_HOME.z, note: 'a metal bucket sitting on the wooden edge of the sandbox' },

  // the six new landmarks, in the same words as their spots
  { name: 'the greenhouse', kind: 'build', x: -13.0, z: -5.2, note: 'a glass roof, seed trays and green shoots inside' },
  { name: 'the workbench corner', kind: 'build', x: 9.8, z: -2.4, note: 'a bench with a vice, a saw and a board of tools' },
  { name: 'the footbridge', kind: 'build', x: 6.4, z: 9.4, note: 'wooden planks over a small stream, with rails on both sides' },
  { name: 'the park notice board', kind: 'build', x: -12.4, z: 2.8, note: 'a roofed board with four pinned notices' },
  { name: 'the small jetty', kind: 'build', x: 1.4, z: 9.3, note: 'a plank walk over the pond with a rope and a tied skiff' },
  { name: 'the fire pit', kind: 'build', x: 10.6, z: 5.2, note: 'a ring of stones, crossed logs and a small warm fire' },

  // the small things added around the park and the landmarks
  { name: 'the greenhouse bench', kind: 'build', x: -10.95, z: -2.7, note: 'three planks and a back, facing the glass house' },
  { name: 'the fireside bench', kind: 'build', x: 12.25, z: 6.85, note: 'a low bench with the fire in front of it' },
  { name: 'the park lamp post', kind: 'light', x: -9.6, z: 0.85, note: 'a tall post with a glass lantern beside the main walk' },
  { name: 'the lake lamp post', kind: 'light', x: 8.6, z: 6.85, note: 'a tall post with a glass lantern on the east bank of the pond' },
  { name: 'the laundry line', kind: 'build', x: 20.45, z: -11.25, note: 'two posts, a rope and four cloths pegged along the back margin of the house plot' },
  { name: 'the signpost', kind: 'build', x: 1.35, z: 5.0, note: 'two painted arrow boards beside the pond walk, one to the pond and one to the park' },
  { name: 'the wood crates', kind: 'tool', x: 8.05, z: -3.15, note: 'two slatted crates squared up together at the workbench corner' },
  { name: 'the potted seedlings', kind: 'plant', x: -10.65, z: -5.1, note: 'three clay pots with new shoots along the greenhouse wall' },
  { name: 'the stepping stones', kind: 'stone', x: -0.35, z: 7.2, note: 'flat stones laid from the path to the jetty and the bridge' },
  { name: 'the new reeds', kind: 'plant', x: 5.0, z: 5.72, note: 'tall green reeds with brown seed heads at the pond edge' },
]

/** The things he can see from where he stands: near first. */
export function seenFrom(x: number, z: number, within = 9): YardThing[] {
  return [...THINGS]
    .map((t) => ({ t, d: Math.hypot(t.x - x, t.z - z) }))
    .filter((e) => e.d <= within)
    .sort((a, b) => a.d - b.d)
    .map((e) => e.t)
}

export const thingNamed = (name: string): YardThing | undefined =>
  THINGS.find((t) => t.name.toLowerCase() === name.toLowerCase())

/**
 * The things in the yard he can really pick up and put somewhere else. The page
 * draws every one of them, so a move is a move and not a line in his file.
 */
export const MOVABLE = [
  'the watering can',
  'the stack of boards',
  'the clay pot',
  'the wheelbarrow',
  'the old bench',
] as const

export const movableThings = (): YardThing[] => THINGS.filter((t) => (MOVABLE as readonly string[]).includes(t.name))

export const movableNamed = (name: string): YardThing | undefined =>
  movableThings().find((t) => t.name.toLowerCase() === name.toLowerCase())

/**
 * The places a small thing can be stood in. A thing needs ground to stand on,
 * and the four work props are not ground.
 */
export const STAND_PLACES = ['garden', 'path', 'house', 'park', 'pond', 'stones', 'reeds', 'tree'] as const

export type StandPlace = (typeof STAND_PLACES)[number]

/** A small thing he can make and stand in the yard himself. */
export type Addable = {
  /** what he calls it: 'a pale stone' */
  name: string
  /** the shape the page builds for it */
  kind: 'stone' | 'reed' | 'pot' | 'post' | 'flower'
  /** one short line, for the prompt and for the tap card */
  note: string
  /** how tall it stands, in world units */
  size: number
}

/**
 * What he may add. Every one of them is a real shape the page can build, so an
 * addition is drawn and not only written down.
 */
export const ADDABLE: Addable[] = [
  { name: 'a pale stone', kind: 'stone', note: 'pale, round, cool in the morning', size: 0.22 },
  { name: 'a bundle of reeds', kind: 'reed', note: 'cut and tied, standing upright', size: 0.55 },
  { name: 'a small clay pot', kind: 'pot', note: 'unglazed, one thumbprint in the rim', size: 0.2 },
  { name: 'a short post', kind: 'post', note: 'sawn flat on top, driven into the ground', size: 0.62 },
  { name: 'a bundle of bean stakes', kind: 'reed', note: 'cut thin and sharpened, tied with twine', size: 0.6 },
]

export const addableNamed = (name: string): Addable | undefined =>
  ADDABLE.find((a) => a.name.toLowerCase() === name.trim().toLowerCase()) ??
  ADDABLE.find((a) => name.trim().toLowerCase().includes(a.name.replace(/^a /, '').toLowerCase()))

/** The colours he may repaint a thing in. The page has the same list. */
export const PAINT_COLORS = [
  { name: 'chalk white', hex: '#d9d2c5' },
  { name: 'moss green', hex: '#6f9c5f' },
  { name: 'rust red', hex: '#a9583f' },
  { name: 'deep blue', hex: '#3f5f8a' },
  { name: 'warm yellow', hex: '#d9a441' },
  { name: 'slate grey', hex: '#6f7b82' },
] as const

export const colorNamed = (name: string): (typeof PAINT_COLORS)[number] | undefined =>
  PAINT_COLORS.find((c) => c.name.toLowerCase() === name.trim().toLowerCase())

/**
 * The things in the yard he may take away: the loose clutter, never a build, a
 * work prop, the sky, the light or a living animal.
 */
export const REMOVABLE = [
  'the grass tufts',
  'the clay pot',
  'the stack of boards',
] as const

export const removableThings = (): YardThing[] =>
  THINGS.filter((t) => (REMOVABLE as readonly string[]).includes(t.name))

export const removableNamed = (name: string): YardThing | undefined =>
  removableThings().find((t) => t.name.toLowerCase() === name.trim().toLowerCase())

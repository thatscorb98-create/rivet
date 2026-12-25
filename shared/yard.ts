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

/** The yard is 32 by 38, with the street down the centre. */
export const YARD_BOX = { x0: -16, x1: 16, z0: -19, z1: 19 }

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
  { name: 'the house', kind: 'build', x: -8.5, z: -14.5, note: 'stone walls, a sound roof, a door that shuts' },
  { name: 'the porch step', kind: 'build', x: -7.6, z: -15.35, note: 'worn smooth in the middle' },

  { name: 'the garden bed', kind: 'plant', x: -12.1, z: 14.0, note: 'dark soil, beans on sticks, a row of greens' },
  { name: 'the flat stone path', kind: 'stone', x: -6.0, z: 1.2, note: 'one clear flagstone walk from the street to the greenhouse and the pond' },
  { name: 'the pond', kind: 'water', x: 8.5, z: 14.2, note: 'still water, the sky lying in it' },
  { name: 'the reeds at the pond', kind: 'plant', x: 8.5, z: 12.3, note: 'thin and green, moving when the air moves' },
  { name: 'the seat by the water', kind: 'build', x: 4.5, z: 14.5, note: 'three planks and a back, facing the pond' },
  { name: 'the park bench', kind: 'build', x: -8.2, z: 4.9, note: 'three planks and a back in the open park, facing the pond' },
  { name: 'the big tree', kind: 'plant', x: -13.8, z: 3.4, note: 'wide crown, a low branch to stand under' },
  { name: 'the small tree', kind: 'plant', x: -14.2, z: 6.0, note: 'young, thin, tied to a stake' },
  { name: 'the tree by the pond', kind: 'plant', x: 13.2, z: 12.4, note: 'leaves that move above the water' },
  { name: 'the grass tufts', kind: 'plant', x: -4.0, z: 1.0, note: 'coarse clumps, green gone pale at the tips' },

  { name: 'the wheelbarrow', kind: 'tool', x: BARROW_HOME.x, z: BARROW_HOME.z, note: 'on the sandbox plot beside the sandbox, one wheel and a wide tray' },
  { name: 'the watering can', kind: 'tool', x: -9.5, z: 12.5, note: 'in a row by the garden bed, dented spout, still holds water' },
  { name: 'the stack of boards', kind: 'tool', x: 6.2, z: 3.95, note: 'four boards squared up along the workbench corner' },
  { name: 'the leaning ladder', kind: 'tool', x: 6.95, z: 3.95, note: 'two rails squared up by the workbench corner, rungs mended once' },
  { name: 'the clay pot', kind: 'tool', x: -7.0, z: -12.8, note: 'squared up on the house plot, empty, a crack down one side' },
  { name: 'the studio door pot', kind: 'tool', x: 2.85, z: -12.75, note: 'one clay pot beside the studio step' },
  { name: 'the journal door pot', kind: 'tool', x: -3.3, z: -7.95, note: 'one clay pot beside the journaling place step' },
  { name: 'the garden pots', kind: 'plant', x: -11.8, z: 12.5, note: 'four clay pots in a row on the garden plot' },
  { name: 'the lantern on the post', kind: 'light', x: -6.0, z: 6.2, note: 'glass and a warm filament, off in the day' },
  { name: 'the post box', kind: 'build', x: -2.0, z: -3.0, note: 'a tin box on a stick, screw loose' },

  { name: 'the notice board', kind: 'build', x: 9.6, z: 3.4, note: 'his thoughts, pinned one under the other' },
  { name: 'the clouds', kind: 'sky', x: 0, z: -18, note: 'slow, high, white on blue' },
  { name: 'the sun', kind: 'sky', x: 12, z: -14, note: 'low, warm, throwing long shadows' },
  { name: 'the birds', kind: 'animal', x: -13.0, z: 5.8, note: 'two on the grass and one on the park lamp cap' },
  { name: 'the sandbox', kind: 'thing', x: SANDBOX.cx, z: SANDBOX.cz, note: 'a house-sized wooden box full of sand on its own plot, with a path to it' },
  { name: 'the bucket', kind: 'tool', x: BUCKET_HOME.x, z: BUCKET_HOME.z, note: 'a metal bucket sitting on the wooden edge of the sandbox' },

  // the new small street on the right of the old yard (piece 52a) and its lots
  { name: 'the small street', kind: 'build', x: 28, z: -5, note: 'a straight hand-drawn road with a kerb, pale sidewalks, two lamps and two drain covers' },
  { name: 'the street lamp', kind: 'light', x: 25.15, z: -10.5, note: 'a warm lamp post on the west sidewalk of the new small street' },
  { name: 'the drain cover', kind: 'build', x: 26.9, z: -7.2, note: 'a round iron drain cover set into the new road near the west kerb' },
  // piece 52b filled the three lots: a storefront, a quiet nook and a bench
  { name: 'the art studio easel', kind: 'tool', x: 18.3, z: -9, note: 'a tall easel with a canvas, paint pots and a shelf of finished canvases in the art studio on the new street' },
  { name: 'the writing desk', kind: 'tool', x: 18.3, z: 7.5, note: 'a quiet writing desk with a stool, a lamp and a small sign in the journaling place on the new street' },
  { name: 'the bench', kind: 'build', x: 35.6, z: 0, note: 'one crayon bench facing the new street, with a small tree beside it' },

  // the six new landmarks, in the same words as their spots
  { name: 'the greenhouse', kind: 'build', x: -13.05, z: -6.4, note: 'a glass roof, seed trays and green shoots inside' },
  { name: 'the workbench corner', kind: 'build', x: 4.5, z: 3.95, note: 'a bench with a vice, a saw and a board of tools' },
  { name: 'the footbridge', kind: 'build', x: 8.5, z: 13.6, note: 'wooden planks over the pond, with rails on both sides' },
  { name: 'the park notice board', kind: 'build', x: -11.2, z: 4.9, note: 'a roofed board with four pinned notices' },
  { name: 'the small jetty', kind: 'build', x: 8.5, z: 15.6, note: 'a clean plank walk over the pond with one small tied boat' },
  { name: 'the fire pit', kind: 'build', x: 13.55, z: 4.0, note: 'a ring of stones, crossed logs and a small warm fire' },

  // the small things added around the park and the landmarks
  { name: 'the greenhouse bench', kind: 'build', x: -11.8, z: -3.9, note: 'three planks and a back, facing the glass house' },
  { name: 'the fireside bench', kind: 'build', x: 14.8, z: 4.0, note: 'a low bench with the fire in front of it' },
  { name: 'the park lamp post', kind: 'light', x: -9.7, z: 4.9, note: 'a tall post with a glass lantern beside the park bench' },
  { name: 'the lake lamp post', kind: 'light', x: 5.35, z: 15.9, note: 'a tall post with a glass lantern beside the lakeside path on the dry west shore' },
  { name: 'the laundry line', kind: 'build', x: -12.0, z: -17.7, note: 'two posts, a rope and four cloths pegged along the back margin of the house plot' },
  { name: 'the signpost', kind: 'build', x: 3.0, z: 12.5, note: 'two painted arrow boards beside the lake path, one to the pond and one to the park' },
  { name: 'the wood crates', kind: 'tool', x: 2.6, z: 3.7, note: 'two slatted crates squared up together at the workbench corner' },
  { name: 'the potted seedlings', kind: 'plant', x: -11.4, z: -6.3, note: 'three clay pots with new shoots along the greenhouse wall' },
  { name: 'the stepping stones', kind: 'stone', x: 2.35, z: 14.5, note: 'flat stones laid from the street to the seat by the water' },
  { name: 'the new reeds', kind: 'plant', x: 8.52, z: 12.2, note: 'one row of tall green reeds with brown seed heads on the dry north shore' },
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

import type { Composition, Drawing, LightPlace, PaletteKey, Shape } from './types'
import { wholeTitle } from './words'

/**
 * The parts of a picture, laid out by hand.
 *
 * He chooses the subject, the title and the moment. This builds the bones of it
 * the way a person would block a drawing in: a sky, a ground, the thing in the
 * middle, and something touching an edge so the picture does not float like a
 * badge. Then `shared/crayon.ts` draws it in wax. Nothing here invents a moment
 * for him; it only knows what a pond is made of.
 *
 * Two pictures are never the same picture, and none of it is invented:
 * - the light comes from the world hour he paints at (his own clock)
 * - the view comes from how many pictures he has already made, so the view of
 *   one picture is always a different view from the one before it
 * - the detail that touches an edge changes with the day and the count too
 * The title is only the seed for the small wobble inside a view.
 */

export const SUBJECT_KEYS = [
  'pond',
  'tree',
  'ladder',
  'house',
  'bench',
  'path',
  'rain',
  'pot',
  'railway',
  'bird',
  'dog',
  'cat',
  'duck',
  'rabbit',
] as const
export type SubjectKey = (typeof SUBJECT_KEYS)[number]

/** Shape families for things he imagines, beyond the real yard subjects. */
export const IMAGINED_LOOKS = [
  'sea',
  'boat',
  'moon',
  'star',
  'sun',
  'board',
  'mountain',
  'flower',
  'seed',
  'fire',
  'book',
  'lamp',
  'bridge',
  'fish',
  'friend',
  'stone',
  'cloud',
  'generic',
] as const
export type ImaginedLook = (typeof IMAGINED_LOOKS)[number]
export type PaintLook = SubjectKey | ImaginedLook

export const isCoreSubject = (value: string): value is SubjectKey => (SUBJECT_KEYS as readonly string[]).includes(value)
export const isImaginedLook = (value: string): value is ImaginedLook => (IMAGINED_LOOKS as readonly string[]).includes(value)
export const isPaintLook = (value: string): value is PaintLook => isCoreSubject(value) || isImaginedLook(value)

/** The shape family a thing he thought of is drawn as, from its own words. */
export function lookForSubject(raw: string): PaintLook {
  const text = ` ${String(raw ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()} `
  const has = (...words: string[]): boolean =>
    words.some((w) => text.includes(` ${w} `) || text.includes(` ${w}s `) || text.includes(` ${w}es `))
  if (has('moon')) return 'moon'
  if (has('star', 'planet')) return 'star'
  if (has('sun', 'sunrise', 'sunset')) return 'sun'
  if (has('cloud', 'sky')) return 'cloud'
  if (has('boat', 'ship', 'ark', 'canoe', 'sailboat', 'vessel')) return 'boat'
  if (has('fish', 'whale', 'dolphin')) return 'fish'
  if (has('mountain', 'hill', 'peak', 'volcano')) return 'mountain'
  if (has('flower', 'rose', 'daisy', 'tulip', 'blossom', 'bloom')) return 'flower'
  if (has('seed', 'bean', 'sprout', 'seedling', 'tray')) return 'seed'
  if (has('fire', 'flame', 'ember', 'kindling', 'ash', 'smoke')) return 'fire'
  if (has('book', 'journal', 'notebook', 'letter', 'page', 'paper', 'story', 'poem')) return 'book'
  if (has('lamp', 'lantern', 'light', 'candle')) return 'lamp'
  if (has('bridge', 'footbridge')) return 'bridge'
  if (has('friend', 'person', 'robot', 'child', 'man', 'woman', 'boy', 'girl', 'corbin')) return 'friend'
  if (has('board', 'notice', 'sign', 'signpost')) return 'board'
  if (has('pond')) return 'pond'
  if (has('sea', 'ocean', 'lake', 'river', 'stream', 'water', 'wave')) return 'sea'
  if (has('tree', 'trunk', 'branch', 'leaf', 'forest')) return 'tree'
  if (has('ladder')) return 'ladder'
  if (has('house', 'home', 'cottage', 'cabin', 'roof', 'door', 'porch', 'step', 'window')) return 'house'
  if (has('bench', 'seat', 'chair', 'stool')) return 'bench'
  if (has('path', 'road', 'trail', 'stepping')) return 'path'
  if (has('stones', 'stone', 'rock', 'pebble', 'statue', 'monument')) return 'stone'
  if (has('pot', 'planter', 'vase', 'jar')) return 'pot'
  if (has('rain', 'raindrop', 'shower')) return 'rain'
  if (has('train', 'railway', 'track', 'engine')) return 'railway'
  if (has('bird', 'owl', 'robin', 'wren', 'swallow')) return 'bird'
  if (has('dog', 'puppy', 'hound')) return 'dog'
  if (has('cat', 'kitten')) return 'cat'
  if (has('duck', 'goose')) return 'duck'
  if (has('rabbit', 'hare', 'bunny')) return 'rabbit'
  return 'generic'
}

/** The real moment he paints in, and how many pictures came before this one. */
export type ComposeWhen = { hour?: number; day?: number; count?: number }

/** a small, repeatable random, so the same title gives the same picture */
const seedOf = (text: string): (() => number) => {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  let s = h >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rect = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'rect', x, y, w, h, color })
const circ = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'circ', x, y, w, h, color })
const tri = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'tri', x, y, w, h, color })
const line = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'line', x, y, w, h, color })

/** The light of one part of the day. The hour is his own world hour. */
type Light = {
  name: string
  word: string
  /** the sky, high up */
  sky: PaletteKey
  /** the low band of sky, and what the light does to the far edge */
  far: PaletteKey
  sun: PaletteKey
  ground: PaletteKey
  water: PaletteKey
  shade: PaletteKey
  /** how far a shadow lies: under 1 is short, over 1.5 is long */
  shadow: number
  /** a dark or low sun: a darker band sits low in the sky */
  dark: boolean
}

const LIGHTS: Light[] = [
  { name: 'dawn', word: 'dawn', sky: 'cloth', far: 'paper', sun: 'glow', ground: 'plant', water: 'sea', shade: 'dark', shadow: 2, dark: false },
  { name: 'morning', word: 'morning', sky: 'sky', far: 'sky', sun: 'paper', ground: 'plant', water: 'sea', shade: 'dark', shadow: 1.5, dark: false },
  { name: 'midday', word: 'midday', sky: 'sky', far: 'sky', sun: 'paper', ground: 'plant', water: 'sea', shade: 'dark', shadow: 0.7, dark: false },
  { name: 'evening', word: 'evening', sky: 'sky', far: 'glow', sun: 'glow', ground: 'plant', water: 'sea', shade: 'dark', shadow: 2.1, dark: false },
  { name: 'dusk', word: 'dusk', sky: 'glow', far: 'cloth', sun: 'cloth', ground: 'wall', water: 'iron', shade: 'dark', shadow: 2.2, dark: true },
  { name: 'night', word: 'night', sky: 'iron', far: 'dark', sun: 'paper', ground: 'wall', water: 'iron', shade: 'dark', shadow: 1.6, dark: true },
]

/** The light where he is, read from his own hour. */
export function lightOfHour(hour: number): Light {
  const h = ((Number.isFinite(hour) ? hour : 12) % 24 + 24) % 24
  if (h < 4.5 || h >= 21) return LIGHTS[5]
  if (h < 7.5) return LIGHTS[0]
  if (h < 11) return LIGHTS[1]
  if (h < 15) return LIGHTS[2]
  if (h < 18.5) return LIGHTS[3]
  return LIGHTS[4]
}

/** One way of looking at the same thing. A view changes the whole frame. */
type View = { word: string; dx: number; dy: number; zoom: number; horizon: number }

const VIEWS: View[] = [
  { word: 'wide', dx: 0, dy: 0, zoom: 1, horizon: 0.72 },
  { word: 'from the left', dx: 0.18, dy: 0, zoom: 1.06, horizon: 0.7 },
  { word: 'from the right', dx: -0.18, dy: 0, zoom: 1.06, horizon: 0.7 },
  { word: 'close up', dx: 0, dy: -0.03, zoom: 1.36, horizon: 0.8 },
  { word: 'from above', dx: 0.02, dy: -0.04, zoom: 0.86, horizon: 0.52 },
  { word: 'from low down', dx: -0.02, dy: 0.05, zoom: 1.12, horizon: 0.9 },
]

/** The view for a picture, taken from how many pictures he has made. */
export function viewFor(count: number, hour: number): View {
  const n = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0))
  const turn = lightOfHour(hour).dark ? 1 : 0
  return VIEWS[(n + turn) % VIEWS.length]
}

/** One small thing that touches an edge, so no two pictures have the same corner. */
type Detail = { word: string; make: (rand: () => number, light: Light) => Shape[] }

const DETAILS: Detail[] = [
  {
    word: 'a bird',
    make: () => [
      line(0.15, 0.9, 0.02, 0.05, 'iron'),
      circ(0.155, 0.85, 0.08, 0.06, 'cloth'),
      circ(0.19, 0.82, 0.045, 0.04, 'cloth'),
      tri(0.215, 0.825, 0.035, 0.02, 'wood'),
    ],
  },
  {
    word: 'a pail',
    make: () => [
      circ(0.86, 0.96, 0.16, 0.05, 'dark'),
      rect(0.86, 0.91, 0.12, 0.11, 'iron'),
      line(0.86, 0.83, 0.11, 0.02, 'iron'),
    ],
  },
  {
    word: 'a stone',
    make: (rand) => [circ(0.16 + rand() * 0.1, 0.93, 0.13, 0.07, 'cloth'), circ(0.3, 0.96, 0.07, 0.04, 'wall')],
  },
  {
    word: 'a cloud',
    make: (rand) => [
      circ(0.2 + rand() * 0.2, 0.12, 0.24, 0.09, 'paper'),
      circ(0.33 + rand() * 0.2, 0.1, 0.16, 0.07, 'paper'),
    ],
  },
  {
    word: 'a flower',
    make: (rand) => [
      line(0.84, 0.93, 0.02, 0.11, 'plant'),
      circ(0.84, 0.86, 0.07, 0.06, rand() < 0.5 ? 'glow' : 'cloth'),
    ],
  },
  {
    word: 'a pot',
    make: () => [
      rect(0.13, 0.94, 0.11, 0.1, 'wood'),
      rect(0.13, 0.885, 0.13, 0.04, 'wood'),
      line(0.13, 0.8, 0.02, 0.13, 'plant'),
      circ(0.13, 0.75, 0.11, 0.07, 'plant'),
    ],
  },
  {
    word: 'a lit window',
    make: () => [rect(0.8, 0.6, 0.17, 0.16, 'dark'), rect(0.8, 0.6, 0.11, 0.1, 'glow')],
  },
]

/** A shadow on the ground: short at midday, long at dawn and dusk. */
const shade = (x: number, w: number, light: Light): Shape => circ(x + 0.05 * light.shadow, 0.86, w * (0.9 + light.shadow * 0.2), 0.07 * light.shadow, light.shade)

/** What each subject is made of. The ground line is at 0.78, across the frame. */
const matter: Record<SubjectKey, (rand: () => number, light: Light) => Shape[]> = {
  pond: (rand, light) => {
    const left = rand() < 0.5
    return [
      line(left ? 0.1 : 0.9, 0.62, 0.03, 0.26, 'plant'),
      line(left ? 0.15 : 0.85, 0.6, 0.03, 0.2, 'plant'),
      line(left ? 0.2 : 0.8, 0.65, 0.03, 0.24, 'plant'),
      circ(0.44 + rand() * 0.16, 0.8, 0.15, 0.06, 'wood'),
      circ(0.66 + rand() * 0.1, 0.55, 0.09, 0.05, 'cloth'),
      rect(0.5, 0.9, 0.5, 0.05, light.water),
    ]
  },
  tree: (rand, light) => [
    shade(0.5, 0.6, light),
    rect(0.5, 0.64, 0.1, 0.3, 'wood'),
    line(0.5, 0.5, 0.26, 0.035, 'wood'),
    circ(0.5, 0.36, 0.44, 0.36, 'plant'),
    circ(0.35, 0.44, 0.26, 0.24, 'plant'),
    circ(0.65, 0.42, 0.28, 0.26, 'plant'),
    circ(0.5 + (rand() - 0.5) * 0.1, 0.28, 0.2, 0.16, rand() < 0.5 ? 'cloth' : 'plant'),
  ],
  ladder: (_rand, light) => [
    shade(0.5, 0.34, light),
    rect(0.92, 0.5, 0.28, 0.94, 'wall'),
    line(0.4, 0.5, 0.035, 0.82, 'wood'),
    line(0.6, 0.5, 0.035, 0.82, 'wood'),
    line(0.5, 0.24, 0.2, 0.03, 'wood'),
    line(0.5, 0.38, 0.2, 0.03, 'wood'),
    line(0.5, 0.52, 0.2, 0.03, 'wood'),
    line(0.5, 0.66, 0.2, 0.03, 'wood'),
    line(0.5, 0.8, 0.2, 0.03, 'wood'),
  ],
  house: (_rand, light) => [
    shade(0.5, 0.72, light),
    rect(0.5, 0.64, 0.68, 0.3, 'wall'),
    tri(0.5, 0.42, 0.82, 0.26, 'wood'),
    rect(0.42, 0.73, 0.13, 0.12, 'dark'),
    rect(0.63, 0.63, 0.15, 0.12, light.sun),
    rect(0.5, 0.8, 0.72, 0.03, 'cloth'),
    line(0.74, 0.33, 0.03, 0.16, 'iron'),
  ],
  bench: (_rand, light) => [
    shade(0.5, 0.46, light),
    line(0.36, 0.83, 0.04, 0.14, 'dark'),
    line(0.64, 0.83, 0.04, 0.14, 'dark'),
    rect(0.5, 0.75, 0.46, 0.07, 'wood'),
    rect(0.5, 0.62, 0.46, 0.05, 'wood'),
    line(0.3, 0.7, 0.04, 0.2, 'wood'),
    line(0.7, 0.7, 0.04, 0.2, 'wood'),
    rect(0.62, 0.71, 0.1, 0.05, 'cloth'),
  ],
  path: (rand, _light) => {
    const stones: Shape[] = []
    for (let i = 0; i < 5; i++) {
      stones.push(circ(0.42 + Math.sin(i * 1.1) * 0.16, 0.95 - i * 0.13, 0.26 - i * 0.02, 0.1, 'cloth'))
    }
    return [...stones, line(0.84, 0.44, 0.24, 0.02, 'wood'), circ(0.2, 0.86, 0.1, 0.05, rand() < 0.5 ? 'plant' : 'wall')]
  },
  rain: (rand, light) => {
    const drops: Shape[] = []
    for (let i = 0; i < 7; i++) {
      drops.push(line(0.1 + i * 0.13, 0.3 + (rand() - 0.5) * 0.16, 0.02, 0.16, light.dark ? 'iron' : 'sky'))
    }
    return [...drops, rect(0.5, 0.9, 0.56, 0.08, light.water), line(0.3, 0.4, 0.06, 0.03, light.sun)]
  },
  pot: (rand, light) => {
    const lean = (rand() - 0.5) * 0.06
    return [
      circ(0.5, 0.88, 0.5, 0.08, light.shade),
      rect(0.5, 0.86, 0.44, 0.05, 'cloth'),
      rect(0.5, 0.78, 0.32, 0.13, 'wood'),
      rect(0.5, 0.7, 0.42, 0.06, 'wood'),
      rect(0.5, 0.68, 0.36, 0.04, 'dark'),
      line(0.5 + lean, 0.56, 0.025, 0.22, 'plant'),
      circ(0.43 + lean, 0.5, 0.17, 0.1, 'plant'),
      circ(0.57 + lean, 0.46, 0.16, 0.09, 'plant'),
      circ(0.5 + lean, 0.4, 0.11, 0.13, light.sun),
    ]
  },
  railway: (_rand, _light) => [
    rect(0.5, 0.84, 1.02, 0.14, 'cloth'),
    line(0.18, 0.84, 0.05, 0.12, 'dark'),
    line(0.4, 0.84, 0.05, 0.12, 'dark'),
    line(0.62, 0.84, 0.05, 0.12, 'dark'),
    line(0.84, 0.84, 0.05, 0.12, 'dark'),
    line(0.5, 0.79, 1.02, 0.03, 'iron'),
    line(0.5, 0.88, 1.02, 0.03, 'iron'),
    line(0.9, 0.62, 0.04, 0.3, 'iron'),
    circ(0.9, 0.44, 0.09, 0.09, 'glow'),
  ],
  bird: (rand, light) => {
    const face = rand() < 0.5
    return [
      circ(0.5, 0.9, 0.38, 0.07, light.shade),
      line(0.46, 0.83, 0.02, 0.1, 'iron'),
      line(0.54, 0.83, 0.02, 0.1, 'iron'),
      tri(face ? 0.27 : 0.73, 0.7, 0.22, 0.1, 'dark'),
      circ(0.5, 0.73, 0.34, 0.24, 'cloth'),
      circ(face ? 0.65 : 0.35, 0.62, 0.16, 0.16, 'cloth'),
      tri(face ? 0.74 : 0.26, 0.63, 0.09, 0.07, 'wood'),
      circ(face ? 0.68 : 0.32, 0.59, 0.03, 0.03, 'dark'),
      line(0.5, 0.76, 0.14, 0.02, light.sun),
    ]
  },
  dog: (rand, _light) => {
    const face = rand() < 0.5
    const flip = (x: number): number => (face ? x : 1 - x)
    return [
      // four thick legs, a wide body, a head on a neck, two ears and a tail
      rect(flip(0.34), 0.83, 0.06, 0.16, 'cloth'),
      rect(flip(0.44), 0.84, 0.06, 0.15, 'cloth'),
      rect(flip(0.56), 0.84, 0.06, 0.15, 'cloth'),
      rect(flip(0.66), 0.83, 0.06, 0.16, 'cloth'),
      circ(0.5, 0.72, 0.44, 0.22, 'cloth'),
      rect(flip(0.68), 0.66, 0.1, 0.12, 'cloth'),
      circ(flip(0.74), 0.6, 0.22, 0.2, 'cloth'),
      tri(flip(0.66), 0.51, 0.1, 0.11, 'dark'),
      tri(flip(0.81), 0.5, 0.09, 0.1, 'dark'),
      circ(flip(0.82), 0.63, 0.06, 0.05, 'dark'),
      line(flip(0.27), 0.62, 0.06, 0.12, 'cloth'),
    ]
  },
  cat: (rand, _light) => {
    const face = rand() < 0.5
    const flip = (x: number): number => (face ? x : 1 - x)
    return [
      // four slim legs, a low body, a round head with two tall pointed ears, a tail
      rect(flip(0.36), 0.84, 0.045, 0.14, 'cloth'),
      rect(flip(0.45), 0.85, 0.045, 0.13, 'cloth'),
      rect(flip(0.57), 0.85, 0.045, 0.13, 'cloth'),
      rect(flip(0.66), 0.84, 0.045, 0.14, 'cloth'),
      circ(0.5, 0.75, 0.38, 0.16, 'cloth'),
      circ(flip(0.71), 0.65, 0.2, 0.18, 'cloth'),
      tri(flip(0.64), 0.56, 0.09, 0.1, 'cloth'),
      tri(flip(0.8), 0.55, 0.09, 0.1, 'cloth'),
      circ(flip(0.79), 0.67, 0.035, 0.03, 'dark'),
      line(flip(0.2), 0.66, 0.06, 0.2, 'cloth'),
    ]
  },
  duck: (rand, light) => {
    const face = rand() < 0.5
    const flip = (x: number): number => (face ? x : 1 - x)
    return [
      // a duck standing on the grass: the head is up and forward of the body on
      // a short neck, the bill juts out in front of it, the tail lifts at the
      // back. Nothing overlaps the head, so it reads as a bird at phone size.
      circ(0.54, 0.92, 0.46, 0.05, light.shade),
      rect(flip(0.48), 0.87, 0.05, 0.1, 'wood'),
      rect(flip(0.62), 0.87, 0.05, 0.1, 'wood'),
      tri(flip(0.76), 0.7, 0.24, 0.2, 'cloth'),
      circ(0.58, 0.74, 0.46, 0.24, 'cloth'),
      circ(0.6, 0.76, 0.26, 0.12, 'iron'),
      circ(flip(0.34), 0.6, 0.14, 0.14, 'cloth'),
      circ(flip(0.29), 0.5, 0.22, 0.2, 'cloth'),
      rect(flip(0.13), 0.52, 0.17, 0.07, 'wood'),
      circ(flip(0.28), 0.47, 0.035, 0.035, 'dark'),
    ]
  },
  rabbit: (rand, light) => {
    const face = rand() < 0.5
    const flip = (x: number): number => (face ? x : 1 - x)
    return [
      // a rabbit on the grass: two long ears above a small head, a round back,
      // a short front leg and a puff of a tail. The ears are twice as tall as
      // they are wide, which is the whole of what makes a rabbit a rabbit.
      circ(0.52, 0.9, 0.34, 0.06, light.shade),
      rect(flip(0.42), 0.86, 0.05, 0.08, 'cloth'),
      circ(0.5, 0.78, 0.42, 0.26, 'cloth'),
      circ(flip(0.7), 0.68, 0.2, 0.18, 'cloth'),
      tri(flip(0.66), 0.51, 0.07, 0.24, 'cloth'),
      tri(flip(0.75), 0.5, 0.07, 0.26, 'cloth'),
      circ(flip(0.68), 0.47, 0.03, 0.05, 'dark'),
      circ(flip(0.7), 0.7, 0.035, 0.03, 'dark'),
      circ(flip(0.3), 0.79, 0.1, 0.09, 'paper'),
    ]
  },
}

/** The shapes for things he imagines, drawn the same flat crayon way. */
function imaginedMatter(look: ImaginedLook, rand: () => number, light: Light): Shape[] {
  switch (look) {
    case 'sea':
      return [
        rect(0.5, 0.88, 0.88, 0.09, light.water),
        line(0.28, 0.84, 0.34, 0.025, 'paper'),
        line(0.66, 0.89, 0.38, 0.025, 'paper'),
        line(0.45, 0.8, 0.22, 0.02, 'cloth'),
        circ(0.8, 0.55, 0.1, 0.07, light.sun),
      ]
    case 'boat':
      return [
        rect(0.5, 0.9, 0.66, 0.08, light.water),
        rect(0.5, 0.79, 0.54, 0.11, 'wood'),
        tri(0.8, 0.78, 0.16, 0.12, 'wood'),
        line(0.48, 0.55, 0.025, 0.38, 'wood'),
        tri(0.58, 0.52, 0.28, 0.3, 'cloth'),
        line(0.48, 0.36, 0.2, 0.02, 'wood'),
      ]
    case 'moon':
      return [
        circ(0.5, 0.46, 0.44, 0.44, light.sun),
        circ(0.34 + rand() * 0.06, 0.38, 0.16, 0.14, 'paper'),
        circ(0.64, 0.6, 0.07, 0.06, light.sun),
        circ(0.2, 0.28, 0.05, 0.05, 'paper'),
        circ(0.78, 0.24, 0.05, 0.05, 'paper'),
        line(0.5, 0.82, 0.52, 0.03, light.water),
      ]
    case 'star':
      return [
        tri(0.5, 0.36, 0.36, 0.4, light.sun),
        tri(0.5, 0.7, 0.44, 0.24, light.sun),
        circ(0.5, 0.5, 0.18, 0.18, 'paper'),
        circ(0.18, 0.3, 0.07, 0.07, 'paper'),
        circ(0.8, 0.62, 0.06, 0.06, 'paper'),
        circ(0.72, 0.22, 0.04, 0.04, 'paper'),
      ]
    case 'sun':
      return [
        circ(0.5, 0.46, 0.34, 0.34, light.sun),
        line(0.5, 0.2, 0.03, 0.14, light.sun),
        line(0.5, 0.72, 0.03, 0.14, light.sun),
        line(0.23, 0.46, 0.14, 0.03, light.sun),
        line(0.77, 0.46, 0.14, 0.03, light.sun),
        line(0.3, 0.26, 0.03, 0.1, light.sun),
        line(0.7, 0.65, 0.03, 0.1, light.sun),
      ]
    case 'board':
      return [
        line(0.42, 0.75, 0.05, 0.36, 'wood'),
        line(0.58, 0.75, 0.05, 0.36, 'wood'),
        rect(0.5, 0.42, 0.58, 0.34, 'wood'),
        rect(0.5, 0.42, 0.44, 0.22, 'paper'),
        circ(0.5, 0.32, 0.045, 0.045, 'dark'),
        line(0.38, 0.46, 0.16, 0.018, 'iron'),
        line(0.34, 0.4, 0.1, 0.018, 'iron'),
      ]
    case 'mountain':
      return [
        tri(0.26, 0.64, 0.4, 0.32, 'cloth'),
        tri(0.76, 0.66, 0.34, 0.28, 'plant'),
        tri(0.48, 0.5, 0.48, 0.5, 'wall'),
        tri(0.48, 0.33, 0.16, 0.12, 'paper'),
        rect(0.5, 0.82, 0.86, 0.07, 'plant'),
      ]
    case 'flower':
      return [
        line(0.5, 0.72, 0.035, 0.32, 'plant'),
        tri(0.4, 0.74, 0.16, 0.09, 'plant'),
        tri(0.6, 0.66, 0.16, 0.09, 'plant'),
        circ(0.5, 0.46, 0.3, 0.28, 'glow'),
        circ(0.5, 0.46, 0.14, 0.13, 'wood'),
        circ(0.34, 0.46, 0.16, 0.16, 'glow'),
        circ(0.66, 0.46, 0.16, 0.16, 'glow'),
      ]
    case 'seed':
      return [
        circ(0.5, 0.7, 0.28, 0.28, 'wood'),
        rect(0.5, 0.83, 0.56, 0.11, 'plant'),
        line(0.5, 0.56, 0.025, 0.2, 'plant'),
        tri(0.6, 0.48, 0.16, 0.1, 'plant'),
        tri(0.4, 0.52, 0.12, 0.08, 'plant'),
        line(0.5, 0.72, 0.09, 0.03, 'paper'),
      ]
    case 'fire':
      return [
        circ(0.3, 0.87, 0.14, 0.08, 'iron'),
        circ(0.5, 0.88, 0.14, 0.08, 'iron'),
        circ(0.7, 0.87, 0.14, 0.08, 'iron'),
        line(0.5, 0.8, 0.48, 0.04, 'wood'),
        tri(0.4, 0.66, 0.24, 0.34, 'glow'),
        tri(0.6, 0.68, 0.22, 0.3, 'glow'),
        tri(0.5, 0.55, 0.2, 0.38, 'glow'),
        tri(0.5, 0.68, 0.1, 0.18, 'paper'),
      ]
    case 'book':
      return [
        rect(0.5, 0.62, 0.56, 0.34, 'wood'),
        rect(0.36, 0.6, 0.26, 0.28, 'paper'),
        rect(0.64, 0.6, 0.26, 0.28, 'paper'),
        line(0.5, 0.62, 0.02, 0.3, 'dark'),
        line(0.35, 0.53, 0.16, 0.014, 'iron'),
        line(0.67, 0.56, 0.06, 0.012, 'iron'),
        line(0.86, 0.54, 0.13, 0.02, 'glow'),
      ]
    case 'lamp':
      return [
        rect(0.5, 0.88, 0.28, 0.06, 'iron'),
        line(0.5, 0.72, 0.045, 0.32, 'iron'),
        rect(0.5, 0.48, 0.32, 0.26, 'wood'),
        circ(0.5, 0.47, 0.22, 0.2, light.sun),
        line(0.36, 0.34, 0.02, 0.12, 'wood'),
        line(0.64, 0.34, 0.02, 0.12, 'wood'),
      ]
    case 'bridge':
      return [
        rect(0.5, 0.9, 0.76, 0.07, light.water),
        rect(0.5, 0.7, 0.76, 0.09, 'wood'),
        line(0.5, 0.5, 0.68, 0.025, 'wood'),
        line(0.26, 0.64, 0.04, 0.22, 'wood'),
        line(0.74, 0.64, 0.04, 0.22, 'wood'),
        line(0.5, 0.6, 0.028, 0.14, 'wood'),
      ]
    case 'fish':
      return [
        rect(0.5, 0.9, 0.64, 0.07, light.water),
        circ(0.54, 0.58, 0.4, 0.3, 'cloth'),
        tri(0.82, 0.58, 0.18, 0.18, 'cloth'),
        tri(0.52, 0.46, 0.12, 0.12, 'wood'),
        circ(0.4, 0.54, 0.05, 0.05, 'dark'),
        line(0.32, 0.58, 0.04, 0.03, 'cloth'),
        line(0.42, 0.82, 0.12, 0.02, 'paper'),
      ]
    case 'friend':
      return [
        circ(0.5, 0.32, 0.24, 0.24, 'cloth'),
        rect(0.5, 0.58, 0.26, 0.28, 'glow'),
        line(0.42, 0.78, 0.055, 0.2, 'iron'),
        line(0.58, 0.78, 0.055, 0.2, 'iron'),
        line(0.3, 0.52, 0.13, 0.045, 'cloth'),
        line(0.7, 0.52, 0.13, 0.045, 'cloth'),
        circ(0.44, 0.32, 0.035, 0.035, 'dark'),
        circ(0.56, 0.32, 0.035, 0.035, 'dark'),
      ]
    case 'stone':
      return [
        circ(0.32, 0.78, 0.26, 0.14, 'wall'),
        circ(0.52, 0.82, 0.3, 0.16, 'cloth'),
        circ(0.7, 0.78, 0.2, 0.12, 'wall'),
        rect(0.48, 0.56, 0.22, 0.34, 'cloth'),
        circ(0.48, 0.36, 0.18, 0.14, 'wall'),
        line(0.24, 0.88, 0.56, 0.025, light.shade),
      ]
    case 'cloud':
      return [
        circ(0.36, 0.5, 0.3, 0.2, 'paper'),
        circ(0.54, 0.42, 0.32, 0.24, 'paper'),
        circ(0.68, 0.52, 0.24, 0.16, 'paper'),
        line(0.36, 0.68, 0.02, 0.18, light.far),
        line(0.52, 0.7, 0.02, 0.16, light.far),
        line(0.68, 0.68, 0.02, 0.18, light.far),
      ]
    default:
      return [
        circ(0.5, 0.48, 0.34, 0.34, 'glow'),
        rect(0.5, 0.76, 0.32, 0.22, 'cloth'),
        tri(0.5, 0.28, 0.16, 0.16, 'wood'),
        line(0.28, 0.46, 0.2, 0.04, 'cloth'),
        line(0.72, 0.46, 0.2, 0.04, 'cloth'),
        circ(0.5, 0.48, 0.12, 0.12, 'paper'),
        circ(0.26, 0.82, 0.12, 0.06, 'plant'),
        circ(0.74, 0.84, 0.12, 0.06, 'plant'),
      ]
  }
}

/* ------------------------------------------------------- the composition --- */

const LIGHTS_AT: LightPlace[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'high', 'low']
const HORIZONS: Composition['horizon'][] = ['low', 'middle', 'high']
const SKIES: Composition['sky'][] = ['clear', 'band', 'clouds']
const GROUNDS: Composition['ground'][] = ['plain', 'hatched', 'stones']
/**
 * The colours a picture may be made of, by the job they do.
 *
 * Two or three of them, never as many as fit: one for the sky, one for the
 * ground, and one for the thing he painted, so the thing always reads against
 * what is behind it.
 */
const SKY_COLOURS: PaletteKey[] = ['sky', 'cloth', 'paper', 'glow', 'sea']
const GROUND_COLOURS: PaletteKey[] = ['plant', 'wood', 'wall', 'iron', 'cloth']
const THING_COLOURS: PaletteKey[] = ['wall', 'cloth', 'glow', 'iron', 'wood', 'plant']

/** how light a colour is, so the thing he painted is never the ground's own grey */
const LUM: Record<PaletteKey, number> = {
  wall: 0.55,
  wood: 0.48,
  dark: 0.18,
  iron: 0.46,
  glow: 0.68,
  plant: 0.56,
  cloth: 0.72,
  sky: 0.78,
  sea: 0.62,
  paper: 0.9,
}

/** The ground line as a fraction of the picture: a low one leaves more sky. */
export const horizonOf = (h: Composition['horizon']): number =>
  h === 'low' ? 0.34 : h === 'middle' ? 0.5 : 0.66

/** The light never sits in the middle of the sky: a corner, high, or low. */
const lightAt = (place: LightPlace, horizon: number): { x: number; y: number } => {
  switch (place) {
    case 'top-left':
      return { x: 0.17, y: horizon * 0.26 }
    case 'top-right':
      return { x: 0.83, y: horizon * 0.24 }
    case 'bottom-left':
      return { x: 0.13, y: horizon * 0.78 }
    case 'bottom-right':
      return { x: 0.87, y: horizon * 0.8 }
    case 'high':
      return { x: 0.63, y: horizon * 0.1 }
    default:
      return { x: 0.36, y: horizon * 0.88 }
  }
}

const keyOf = (c: Composition): string =>
  [c.light, c.horizon, c.sky, c.ground, [...c.colors].sort().join('+')].join('|')

/** Two pictures with this true of them are the same composition. */
export const sameComposition = (a?: Composition | null, b?: Composition | null): boolean =>
  Boolean(a && b && keyOf(a) === keyOf(b))

/**
 * The picks for a picture, in a fixed order, so the same count always gives the
 * same set and no picture is a matter of chance.
 */
function allCompositions(): Composition[] {
  const out: Composition[] = []
  for (const light of LIGHTS_AT)
    for (const horizon of HORIZONS)
      for (const sky of SKIES) {
        const n = out.length
        const ground = GROUNDS[(LIGHTS_AT.indexOf(light) + HORIZONS.indexOf(horizon) + SKIES.indexOf(sky)) % GROUNDS.length]
        const skyC = SKY_COLOURS[n % SKY_COLOURS.length]
        // the ground and the thing he painted are picked as a pair: the most
        // light between the two, so the thing always reads against the ground
        const pairs = GROUND_COLOURS.flatMap((g) =>
          THING_COLOURS.filter((t) => t !== g && t !== skyC).map((t) => ({ g, t, d: Math.abs(LUM[g] - LUM[t]) })),
        )
          .filter((p) => p.d >= 0.18)
          .sort((a, b) => b.d - a.d)
        const good = pairs.filter((p) => Math.abs(LUM[p.g] - LUM[skyC]) >= 0.1)
        const pool = good.length ? good : pairs
        const pair = pool.length ? pool[(n * 3) % Math.min(12, pool.length)] : { g: 'wall' as PaletteKey, t: 'dark' as PaletteKey, d: 1 }
        const groundC = pair.g
        const thingC = pair.t
        const colors = [skyC, groundC, thingC].filter((c, i, arr) => arr.indexOf(c) === i).slice(0, 3)
        out.push({ light, horizon, sky, ground, colors: colors.length < 2 ? ['sky', 'plant', 'glow'] : colors, sign: n % 4 === 1 })
      }
  return out
}

/**
 * The composition for this painting, and never the last picture's.
 *
 * A picture that repeats the last one in every choice is refused: the count
 * moves the pick on until the light, the horizon, the sky, the ground or the
 * colours differ.
 */
export function pickComposition(
  count: number,
  last?: Composition | null,
  opts: { avoidCentre?: boolean } = {},
): Composition {
  const all = allCompositions()
  const n = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0))
  const start = (n * 7) % all.length
  for (let i = 0; i < all.length; i++) {
    const pick = all[(start + i) % all.length]
    // a note that says the sun was dead centre keeps the next light in a corner
    if (opts.avoidCentre && pick.light !== 'top-left' && pick.light !== 'top-right' && pick.light !== 'bottom-left' && pick.light !== 'bottom-right')
      continue
    if (!sameComposition(pick, last)) return pick
  }
  // every pick is the last one: that cannot happen, and the picture still differs
  return { ...all[start], colors: [...all[start].colors].reverse() }
}

/** His colours, mapped onto the colour the thing he painted is made of. */
const tint = (color: PaletteKey, colors: PaletteKey[]): PaletteKey => {
  if (color === 'dark' || color === 'paper') return color
  return colors[colors.length - 1]
}

/** The sky, the light and the ground of one composition. They are drawn first. */
const frameFor = (comp: Composition, rand: () => number): Shape[] => {
  const horizon = horizonOf(comp.horizon)
  const [skyC, groundC, farC = skyC] = comp.colors
  const out: Shape[] = [rect(0.5, horizon / 2, 1.06, horizon + 0.04, skyC)]
  // a band of colour at the top of the sky. Nothing is drawn as a band across
  // the bottom of the picture: that was the line of words, and it is gone
  if (comp.sky === 'band') out.push(rect(0.5, horizon * 0.1, 1.06, horizon * 0.16, farC))
  if (comp.sky === 'clouds') {
    out.push(circ(0.3 + rand() * 0.1, horizon * 0.34, 0.34, 0.1, 'paper'))
    out.push(circ(0.56 + rand() * 0.1, horizon * 0.26, 0.26, 0.08, 'paper'))
  }
  const sun = lightAt(comp.light, horizon)
  out.push(circ(sun.x, sun.y, 0.13, 0.15, 'glow'))
  out.push(rect(0.5, (1 + horizon) / 2, 1.06, 1 - horizon + 0.04, groundC))
  if (comp.ground === 'hatched') {
    for (let i = 0; i < 5; i++)
      out.push(line(0.12 + i * 0.19, (1 + horizon) / 2 + 0.12 + (i % 2) * 0.06, 0.12, 0.018, 'dark'))
  }
  if (comp.ground === 'stones') {
    out.push(circ(0.24, (1 + horizon) / 2 + 0.16, 0.12, 0.05, 'cloth'))
    out.push(circ(0.66, (1 + horizon) / 2 + 0.22, 0.09, 0.04, 'cloth'))
  }
  return out
}

/**
 * The thing he painted, big enough to see, and standing on the ground.
 *
 * The subject is drawn from a set of shapes built round a middle, then scaled to
 * a real size, set on the ground line and kept inside the paper. It is drawn
 * after the sky and the ground, so nothing paints over it.
 */
/**
 * What his own note on the last picture asks of the next one.
 *
 * The older painter's note is his own critique of his own work, kept with the
 * painting. This reads it for one concrete change, and one only, so the change
 * can be measured: three colours when the note says he used too many, a thing
 * off the middle when the note says it sat in the middle, a bigger thing when
 * the note says it was small or crowded, and the light in a corner when the note
 * says the sun sat in the middle. A note that names none of these changes
 * nothing, because there is nothing to change.
 */
export type PaintOrder = { three?: boolean; offCentre?: boolean; bigger?: boolean }
export type NextOrder = PaintOrder & { rule: string; because: string }

export function nextOrder(note?: { works?: string; weak?: string; next?: string; fixes?: string[] } | null): NextOrder | null {
  const text = `${(note?.fixes ?? []).join(' ')} ${note?.weak ?? ''} ${note?.next ?? ''}`.toLowerCase()
  if (!text.trim()) return null
  if (/colou?r|palette|shade/.test(text))
    return { three: true, rule: 'three colours', because: 'his note said the picture used more colours than it needed' }
  if (/middle|centre|center|dead cent|target/.test(text))
    return { offCentre: true, rule: 'off the middle', because: 'his note said the thing sat in the middle like a target' }
  if (/too small|small|lost|crowd|clutter|read|gaps?/.test(text))
    return { bigger: true, rule: 'a bigger thing', because: 'his note said the thing he painted did not read, or was crowded' }
  if (/light|sun|moon|corner|sky|angle|view/.test(text))
    return { rule: 'light in a corner', because: 'his note said the light sat in the middle of the sky' }
  return null
}

const placeSubject = (shapes: Shape[], side: 0 | 1, order?: PaintOrder | null): Shape[] => {
  if (!shapes.length) return shapes
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const s of shapes) {
    minX = Math.min(minX, s.x - s.w / 2)
    maxX = Math.max(maxX, s.x + s.w / 2)
    minY = Math.min(minY, s.y - s.h / 2)
    maxY = Math.max(maxY, s.y + s.h / 2)
  }
  const wide = Math.max(0.02, maxX - minX)
  const tall = Math.max(0.02, maxY - minY)
  // a real size on the paper: over a third of the width and half of the height.
  // Its feet stand near the bottom of the picture, so a high horizon cannot
  // squeeze it into a thin strip of ground, and its head rises into the sky
  // a bigger thing when his own note asked for one, and a thing off the middle
  // when his note said it sat there like a target
  const scale = Math.min(0.62 / wide, 0.58 / tall, 9) * (order?.bigger ? 1.15 : 1)
  const baseline = 0.93
  const cx = order?.offCentre ? (side ? 0.74 : 0.26) : side ? 0.65 : 0.35
  const midX = (minX + maxX) / 2
  const moved = shapes.map((s) => {
    const x = cx + (s.x - midX) * scale
    const y = baseline - (maxY - s.y) * scale
    return {
      ...s,
      x: Math.min(0.88, Math.max(0.12, x)),
      y: Math.min(0.92, Math.max(0.08, y)),
      w: Math.min(0.8, Math.max(0.01, s.w * scale)),
      h: Math.min(0.8, Math.max(0.01, s.h * scale)),
    }
  })
  // and the paper's own edge: nothing of the thing is left outside it
  return moved.map((s) => ({
    ...s,
    x: Math.min(1 - s.w / 2, Math.max(s.w / 2, s.x)),
    y: Math.min(1 - s.h / 2, Math.max(s.h / 2, s.y)),
  }))
}

/** A short key for how a picture is laid out. Two pictures with one key are one picture. */
export const figureKey = (drawing: Drawing): string =>
  drawing.shapes
    .map((s) => `${s.k}${Math.round(s.x * 50)}${Math.round(s.y * 50)}${Math.round(s.w * 40)}${s.color}`)
    .join(',')

/**
 * His subject, blocked in for the moment he is in.
 * `when` carries the real hour, the day and how many pictures he has made; with
 * nothing passed it still draws a whole picture, at midday, seen wide.
 */
export function compose(
  subject: string,
  title: string,
  when: ComposeWhen = {},
  comp?: Composition,
  /** one concrete change his own note on the last picture asked for */
  order?: PaintOrder | null,
  /** the shape family to draw, when the subject is his own imagined thing */
  opts?: { look?: PaintLook; imagined?: boolean },
): Drawing {
  const key: PaintLook =
    opts?.look && isPaintLook(opts.look) ? opts.look : isCoreSubject(subject) ? subject : lookForSubject(subject)
  const core = isCoreSubject(key)
  const count = Math.max(0, Math.floor(when.count ?? 0))
  const hour = Number.isFinite(when.hour) ? (when.hour as number) : 12
  const rand = seedOf(`${title}|${core ? key : `${key}|${subject}`}|${count}`)
  const light = lightOfHour(hour)
  const choice = comp ?? pickComposition(count)
  const detail = DETAILS[(count * 3 + Math.max(1, Math.floor(when.day ?? 1))) % DETAILS.length]
  // the order is the picture: sky and ground first, the thing he painted on top
  // of them, and the small detail last. Nothing is drawn over the subject.
  // three colours, when his own note said the picture carried too many: every
  // shape takes one of the picture's own three, by the job it does. The sky
  // keeps the sky colour, the ground the ground colour, and the thing he painted
  // the third, so the count on the paper is exactly three.
  const [skyC, groundC, thingC] = choice.colors
  const horizon = horizonOf(choice.horizon)
  const three = (shapes: Shape[], band: PaletteKey): Shape[] =>
    order?.three ? shapes.map((s) => ({ ...s, color: band })) : shapes
  const frame0 = frameFor(choice, rand)
  const frame = order?.three ? frame0.map((s) => ({ ...s, color: s.y < horizon ? skyC : groundC })) : frame0
  const madeShapes = core ? matter[key as SubjectKey](rand, light) : imaginedMatter(key as ImaginedLook, rand, light)
  const thing = placeSubject(
    madeShapes.map((s) => ({ ...s, color: order?.three ? thingC : tint(s.color, choice.colors) })),
    (count % 2) as 0 | 1,
    order,
  )
  // the thing he painted is drawn strongly: its shapes are named here, so the
  // wax is laid thick on them and thin on the sky behind them
  const hero = { from: frame.length, to: frame.length + Math.max(0, thing.length - 1) }
  const shapes: Shape[] = [
    ...frame,
    ...thing,
    ...three(
      detail.make(rand, light).map((s) => ({ ...s, color: tint(s.color, choice.colors) })),
      thingC,
    ),
  ]
  return { title, shapes, composition: choice, sign: choice.sign, hero }
}

/* ------------------------------------------------------------------ titles */

const tidy = (text: string): string =>
  text
    .replace(/[*_#`"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * A whole short title, the way he writes one. Four words, but never a cut that
 * stops on "the" or "on": the tail of link words is dropped, and the words after
 * it are taken in when the title would otherwise say nothing.
 */
const short = (text: string): string => wholeTitle(tidy(text), 4)

/**
 * A title that is not any of the last ones. The first choice is his own; when
 * that one is taken, the light, the view, the detail and then a count are added
 * until the title is one that has not been used.
 */
export function uniqueTitle(suggested: string, last: string[] = [], when: ComposeWhen = {}): string {
  const base = short(suggested) || 'a picture'
  const seen = new Set(last.map((t) => tidy(t).toLowerCase()).filter(Boolean))
  if (!seen.has(base.toLowerCase())) return base
  const light = lightOfHour(Number.isFinite(when.hour) ? (when.hour as number) : 12)
  const view = viewFor(Math.max(0, Math.floor(when.count ?? 0)), Number.isFinite(when.hour) ? (when.hour as number) : 12)
  // a title that already says the light does not say it twice: "pond at dawn at
  // dawn" is not a better title than "pond at dawn", it is a broken one
  const bare = base.replace(/ at (dawn|morning|midday|evening|dusk|night)$/i, '')
  const detail = DETAILS[(Math.max(0, Math.floor(when.count ?? 0)) * 3 + Math.max(1, Math.floor(when.day ?? 1))) % DETAILS.length]
  // the light, then the view, then the small thing at the edge: a title that
  // names the thing he drew, and says which picture of it this is
  const tries = [
    `${bare} at ${light.word}`,
    `${view.word} ${bare}`,
    `${bare} ${Math.max(2, Math.floor(when.count ?? 0) + 1)}`,
    `${bare} ${detail.word}`,
  ].filter((t) => t.toLowerCase() !== base.toLowerCase())
  for (const t of tries) {
    const words = t.split(' ')
    const made = words.length > 5 ? words.slice(0, 5).join(' ') : t
    if (!seen.has(made.toLowerCase())) return made
  }
  for (let n = 2; n < 40; n++) {
    const made = `${base} ${n}`
    if (!seen.has(made.toLowerCase())) return made
  }
  return `${base} again`
}

/**
 * The plain word for each thing he can paint, for a title that names it.
 *
 * A title has to name the thing that is really on the paper. "a rabbit at
 * night" on a picture of a tree is not a title, it is a label that lies, and
 * Corbin read it as exactly that.
 */
export const SUBJECT_WORDS: Record<SubjectKey, string> = {
  pond: 'pond',
  tree: 'tree',
  ladder: 'ladder',
  house: 'house',
  bench: 'bench',
  path: 'path',
  rain: 'rain',
  pot: 'pot',
  railway: 'railway',
  bird: 'bird',
  dog: 'dog',
  cat: 'cat',
  duck: 'duck',
  rabbit: 'rabbit',
}

/** The other words a person uses for the same thing, so "water" is a pond. */
const ALIASES: Record<SubjectKey, string[]> = {
  pond: ['water', 'pond', 'lake'],
  tree: ['tree', 'branch', 'crown'],
  ladder: ['ladder', 'rungs'],
  house: ['house', 'roof', 'door'],
  bench: ['bench', 'seat'],
  path: ['path', 'flags', 'stone walk'],
  rain: ['rain', 'drops'],
  pot: ['pot', 'seedling'],
  railway: ['railway', 'train', 'track'],
  bird: ['bird', 'wing'],
  dog: ['dog'],
  cat: ['cat'],
  duck: ['duck'],
  rabbit: ['rabbit', 'hare', 'ears'],
}

/** True when a title names the thing he really drew, and names no other thing. */
export function titleFits(title: string, subject: string): boolean {
  if (!(SUBJECT_KEYS as readonly string[]).includes(subject)) return false
  const t = ` ${title.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ')} `
  const key = subject as SubjectKey
  const saysIt = ALIASES[key].some((a) => t.includes(` ${a} `) || t.includes(` ${a}s `))
  if (!saysIt) return false
  for (const other of SUBJECT_KEYS) {
    if (other === key) continue
    for (const a of ALIASES[other]) {
      if (a.length < 4) continue
      if (t.includes(` ${a} `) || t.includes(` ${a}s `)) return false
    }
  }
  return true
}

/** True when the title names a chosen subject, real or imagined, in his words. */
export function titleFitsPaint(title: string, subject: string, look?: string, _imagined = false): boolean {
  if (isCoreSubject(subject)) return titleFits(title, subject)
  const norm = (raw: string): string =>
    raw.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  const t = ` ${norm(title)} `
  const bare = norm(subject).replace(/^(?:a|an|the)\s+/, '')
  if (!t.trim() || !bare) return false
  const words = bare.split(' ').filter((w) => w.length > 2)
  if (!words.length || !words.some((w) => t.includes(` ${w} `) || t.includes(` ${w}s `))) return false
  // a title still may not name a different core thing that is not in the subject
  for (const key of SUBJECT_KEYS) {
    if (key === look) continue
    for (const a of ALIASES[key]) {
      if (a.length < 4) continue
      if ((t.includes(` ${a} `) || t.includes(` ${a}s `)) && !bare.includes(a)) return false
    }
  }
  return true
}

/** True when a core subject word or alias is in the text. */
export function mentionsSubject(text: string, key: SubjectKey): boolean {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ')} `
  return ALIASES[key].some((a) => t.includes(` ${a} `) || t.includes(` ${a}s `))
}

/** The title a picture takes when his own words do not name what he drew. */
export function subjectTitle(subject: string, when: ComposeWhen = {}): string {
  if (!isCoreSubject(subject)) {
    const base = wholeTitle(subject.replace(/[*_#`"]/g, '').replace(/\s+/g, ' ').trim(), 4) || 'a picture'
    return uniqueTitle(base, [], when)
  }
  const word = SUBJECT_WORDS[subject]
  const light = lightOfHour(Number.isFinite(when.hour) ? (when.hour as number) : 12)
  return `${word} at ${light.word}`
}

/** The title he falls back to, when the answer carried none. Never the last one. */
export function fallbackTitle(subject: string, last: string[] = [], when: ComposeWhen = {}): string {
  return uniqueTitle(`${subject} in the yard`, last, when)
}

/** What each subject is, in words, for the prompt. */
export const SUBJECT_NOTES: Record<SubjectKey, string> = {
  pond: 'water over the bottom of the picture, a bank behind it, reeds at one edge',
  tree: 'a trunk, a crown of three masses, a shadow on the grass',
  ladder: 'two rails and five rungs, leaning on a wall',
  house: 'a wall, a roof, a door, a window and a step',
  bench: 'a seat, a back, four legs, one thing left on it',
  path: 'stepping stones going up the grass, and where they start and end',
  rain: 'slanted drops, a wet ground, a puddle',
  pot: 'a pot on its saucer, soil inside, one thing growing out of it',
  railway: 'a track on a bed of stone, sleepers under two rails, a signal at one end',
  bird: 'a small bird standing on the grass, a leg, a body, a head, a beak, a tail, its shadow',
  dog: 'a small dog standing on the grass, four legs, a body, a head, a tail, its shadow',
  cat: 'a small cat standing on the grass, four legs, a low body, a round head, two pointed ears, a tail',
  duck: 'a duck standing on the grass, a round body, a folded wing, a flat broad bill, a tail, two feet, its shadow',
  rabbit: 'a rabbit sitting on the grass, a round back, a small head, two long ears standing up, a short front leg, a puff of a tail, its shadow',
}

/** What an imagined thing looks like, for the record and the words shown. */
export const LOOK_NOTES: Record<ImaginedLook, string> = {
  sea: 'a wide band of water with a low horizon and no reeds',
  boat: 'a hull, a mast and a sail on a strip of water',
  moon: 'a bright round moon in the sky with a soft shadow beside it',
  star: 'a pointed star with small sparks around it',
  sun: 'a round sun with short rays around it',
  board: 'a post with a flat board, a pinned paper and three marks on it',
  mountain: 'a wide pointed mountain with a lower ridge beside it',
  flower: 'a stem, two leaves and a round flower head with petals',
  seed: 'a seed lying in soil with one small green shoot',
  fire: 'a fire on a low ring of stones, with three flames',
  book: 'an open book with two pages and a pencil beside it',
  lamp: 'a lamp on a post with a bright top and a low base',
  bridge: 'a flat span over water with a rail and two posts',
  fish: 'a fish with a tail and a fin in a band of water',
  friend: 'a small figure standing on the ground: a head, a body, two legs and two arms',
  stone: 'a low pile of stones with one tall stone standing on it',
  cloud: 'three round cloud masses high in the sky with three drops below',
  generic: 'one big imagined shape in the middle, with smaller shapes beside it',
}

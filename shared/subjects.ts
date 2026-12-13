import type { Drawing, PaletteKey, Shape } from './types'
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
  'fence',
  'path',
  'rain',
  'pot',
  'railway',
  'bird',
  'dog',
  'cat',
  'gate',
] as const
export type SubjectKey = (typeof SUBJECT_KEYS)[number]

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

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n))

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
    word: 'a fence rail',
    make: () => [
      line(0.09, 0.83, 0.04, 0.3, 'wood'),
      line(0.25, 0.83, 0.04, 0.3, 'wood'),
      line(0.17, 0.76, 0.32, 0.03, 'wood'),
      line(0.17, 0.9, 0.32, 0.03, 'wood'),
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

/** The sky, the ground, and the sun or the moon of that hour. It fills the frame. */
const frame = (rand: () => number, light: Light, horizon: number): Shape[] => {
  const h = clamp01(horizon)
  const out: Shape[] = [rect(0.5, h / 2, 1.02, h + 0.02, light.sky)]
  if (light.dark) out.push(rect(0.5, h * 0.78, 1.02, h * 0.5, light.far))
  else out.push(rect(0.5, h * 1.02, 1.02, h * 0.16, light.far))
  const sunX = light.dark ? 0.78 : 0.2 + rand() * 0.6
  out.push(circ(sunX, h * 0.45, light.dark ? 0.1 : 0.13, light.dark ? 0.13 : 0.19, light.sun))
  out.push(rect(0.5, (1 + h) / 2, 1.02, 1 - h + 0.04, light.ground))
  return out
}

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
  fence: (_rand, light) => [
    line(0.14, 0.74, 0.05, 0.3, 'wood'),
    line(0.36, 0.74, 0.05, 0.3, 'wood'),
    line(0.58, 0.74, 0.05, 0.3, 'wood'),
    line(0.8, 0.74, 0.05, 0.3, 'wood'),
    line(0.47, 0.68, 0.86, 0.035, 'wood'),
    line(0.47, 0.8, 0.86, 0.035, 'wood'),
    circ(0.22, 0.9, 0.14, 0.07, 'plant'),
    circ(0.5, 0.9, 0.2, 0.05, light.shade),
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
  dog: (rand, light) => {
    const face = rand() < 0.5
    return [
      shade(0.5, 0.3, light),
      // four legs, a body, a head, a tail, and a nose at the front
      line(0.34, 0.85, 0.03, 0.1, 'iron'),
      line(0.43, 0.86, 0.03, 0.09, 'iron'),
      line(0.57, 0.86, 0.03, 0.09, 'iron'),
      line(0.66, 0.85, 0.03, 0.1, 'iron'),
      circ(0.5, 0.76, 0.4, 0.18, 'cloth'),
      circ(face ? 0.72 : 0.28, 0.67, 0.18, 0.16, 'cloth'),
      tri(face ? 0.66 : 0.34, 0.6, 0.07, 0.07, 'dark'),
      circ(face ? 0.79 : 0.21, 0.69, 0.05, 0.04, 'dark'),
      line(face ? 0.2 : 0.8, 0.62, 0.04, 0.14, 'cloth'),
    ]
  },
  cat: (rand, light) => {
    const face = rand() < 0.5
    return [
      shade(0.5, 0.26, light),
      // four legs, a low body, a round head with two pointed ears, and a tail
      line(0.36, 0.85, 0.025, 0.09, 'iron'),
      line(0.45, 0.86, 0.025, 0.08, 'iron'),
      line(0.58, 0.86, 0.025, 0.08, 'iron'),
      line(0.66, 0.85, 0.025, 0.09, 'iron'),
      circ(0.5, 0.78, 0.34, 0.14, 'dark'),
      circ(face ? 0.71 : 0.29, 0.69, 0.14, 0.13, 'dark'),
      tri(face ? 0.66 : 0.34, 0.62, 0.05, 0.05, 'dark'),
      tri(face ? 0.74 : 0.26, 0.62, 0.05, 0.05, 'dark'),
      circ(face ? 0.75 : 0.25, 0.7, 0.03, 0.025, 'glow'),
      line(face ? 0.16 : 0.84, 0.7, 0.03, 0.16, 'dark'),
    ]
  },
  gate: (_rand, light) => [
    shade(0.5, 0.3, light),
    line(0.28, 0.69, 0.05, 0.32, 'wood'),
    line(0.72, 0.69, 0.05, 0.32, 'wood'),
    line(0.5, 0.6, 0.46, 0.03, 'wood'),
    line(0.5, 0.76, 0.46, 0.03, 'wood'),
    line(0.4, 0.68, 0.03, 0.24, 'wood'),
    line(0.5, 0.68, 0.03, 0.24, 'wood'),
    line(0.6, 0.68, 0.03, 0.24, 'wood'),
    circ(0.55, 0.65, 0.05, 0.04, 'iron'),
    circ(0.16, 0.88, 0.26, 0.12, 'plant'),
  ],
}

/** The pictures that fill the frame for one subject, and never move with the view. */
const floorOf: Partial<Record<SubjectKey, (light: Light, horizon: number) => Shape[]>> = {
  pond: (light, horizon) => [
    rect(0.5, (1 + horizon) / 2 + 0.01, 1.02, 1 - horizon + 0.02, light.water),
    rect(0.5, horizon + 0.07, 0.9, 0.05, light.sky),
  ],
  rain: (light, horizon) => [rect(0.5, (1 + horizon) / 2, 1.02, 1 - horizon + 0.02, light.shade)],
  railway: (light, horizon) => [rect(0.5, horizon + 0.04, 1.02, (1 - horizon) * 0.5, light.dark ? 'iron' : 'cloth')],
}

/** Move the subject into the view: across, up or down, and nearer or further. */
const intoView = (shapes: Shape[], view: View): Shape[] =>
  shapes.map((s) => ({
    ...s,
    x: clamp01(0.5 + (s.x - 0.5) * view.zoom + view.dx),
    y: clamp01(view.horizon + (s.y - 0.78) * view.zoom + view.dy),
    w: Math.min(1.04, s.w * view.zoom),
    h: Math.min(1.04, s.h * view.zoom),
  }))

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
export function compose(subject: string, title: string, when: ComposeWhen = {}): Drawing {
  const key = (SUBJECT_KEYS as readonly string[]).includes(subject) ? (subject as SubjectKey) : 'pond'
  const count = Math.max(0, Math.floor(when.count ?? 0))
  const hour = Number.isFinite(when.hour) ? (when.hour as number) : 12
  const rand = seedOf(`${title}|${key}|${count}`)
  const light = lightOfHour(hour)
  const view = viewFor(count, hour)
  const detail = DETAILS[(count * 3 + Math.max(1, Math.floor(when.day ?? 1))) % DETAILS.length]
  const floor = floorOf[key]?.(light, view.horizon) ?? []
  const shapes = [...frame(rand, light, view.horizon), ...floor, ...intoView(matter[key](rand, light), view), ...detail.make(rand, light)]
  return { title, shapes }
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
  const detail = DETAILS[(Math.max(0, Math.floor(when.count ?? 0)) * 3 + Math.max(1, Math.floor(when.day ?? 1))) % DETAILS.length]
  const tries = [
    `${base} at ${light.word}`,
    `${base} ${detail.word}`,
    `${view.word} ${base}`,
    `${base} ${Math.max(2, Math.floor(when.count ?? 0) + 1)}`,
  ]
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
  fence: 'posts and two rails, and a gap between two of them',
  path: 'stepping stones going up the grass, and where they start and end',
  rain: 'slanted drops, a wet ground, a puddle',
  pot: 'a pot on its saucer, soil inside, one thing growing out of it',
  railway: 'a track on a bed of stone, sleepers under two rails, a signal at one end',
  bird: 'a small bird standing on the grass, a leg, a body, a head, a beak, a tail, its shadow',
  dog: 'a small dog standing on the grass, four legs, a body, a head, a tail, its shadow',
  cat: 'a small cat standing on the grass, four legs, a low body, a round head, two pointed ears, a tail',
  gate: 'two posts, bars between them, a latch, and a bush beside it',
}

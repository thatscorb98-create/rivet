import type { Drawing, PaletteKey, Shape } from './types'

/**
 * The parts of a picture, laid out by hand.
 *
 * He chooses the subject, the title and the moment. This builds the bones of it
 * the way a person would block a drawing in: a sky, a ground, the thing in the
 * middle, and something touching an edge so the picture does not float like a
 * badge. Then `shared/crayon.ts` draws it in wax. Nothing here invents a moment
 * for him; it only knows what a pond is made of.
 */

export const SUBJECT_KEYS = ['pond', 'tree', 'ladder', 'house', 'bench', 'fence', 'path', 'rain', 'pot', 'railway', 'bird', 'gate'] as const
export type SubjectKey = (typeof SUBJECT_KEYS)[number]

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

/** the sky, always: one band across the top, so the picture has a horizon */
const sky = (rand: () => number, light: PaletteKey): Shape[] => [
  rect(0.5, 0.17, 1.02, 0.34, 'sky'),
  circ(0.22 + rand() * 0.56, 0.16, 0.13, 0.2, light),
]

const parts: Record<SubjectKey, (rand: () => number, light: PaletteKey) => Shape[]> = {
  pond: (rand, light) => {
    const left = rand() < 0.5
    return [
      ...sky(rand, light),
      // the far bank, then the water, which runs off both sides
      rect(0.5, 0.47, 1.02, 0.16, 'plant'),
      rect(0.5, 0.72, 1.02, 0.42, 'sea'),
      // a lighter band where the sky lies on the water
      rect(0.5, 0.58, 0.86, 0.06, 'sky'),
      // reeds at one edge
      line(left ? 0.12 : 0.88, 0.6, 0.03, 0.24, 'plant'),
      line(left ? 0.17 : 0.83, 0.58, 0.03, 0.19, 'plant'),
      line(left ? 0.22 : 0.78, 0.63, 0.03, 0.23, 'plant'),
      // one thing floating, and a stone on the bank
      circ(0.5 + (rand() - 0.5) * 0.3, 0.78, 0.14, 0.06, 'wood'),
      circ(0.3 + rand() * 0.4, 0.47, 0.09, 0.05, 'cloth'),
    ]
  },
  tree: (rand, light) => [
    ...sky(rand, light),
    // the ground
    rect(0.5, 0.86, 1.02, 0.3, 'plant'),
    // the shadow first, then the trunk, then the crown
    circ(0.5, 0.88, 0.5, 0.12, 'dark'),
    rect(0.5, 0.72, 0.1, 0.42, 'wood'),
    line(0.5, 0.62, 0.26, 0.035, 'wood'),
    circ(0.5, 0.4, 0.42, 0.36, 'plant'),
    circ(0.36, 0.47, 0.26, 0.24, 'plant'),
    circ(0.64, 0.46, 0.28, 0.26, 'plant'),
    circ(0.5, 0.32, 0.2, 0.16, 'cloth'),
  ],
  ladder: (rand, light) => [
    ...sky(rand, light),
    rect(0.5, 0.9, 1.02, 0.22, 'plant'),
    // two rails and the rungs between them
    line(0.4, 0.5, 0.035, 0.8, 'wood'),
    line(0.6, 0.5, 0.035, 0.8, 'wood'),
    line(0.5, 0.24, 0.2, 0.03, 'wood'),
    line(0.5, 0.38, 0.2, 0.03, 'wood'),
    line(0.5, 0.52, 0.2, 0.03, 'wood'),
    line(0.5, 0.66, 0.2, 0.03, 'wood'),
    line(0.5, 0.8, 0.2, 0.03, 'wood'),
    // the wall it leans on
    rect(0.86, 0.5, 0.28, 0.9, 'wall'),
  ],
  house: (rand, light) => [
    ...sky(rand, light),
    rect(0.5, 0.92, 1.02, 0.16, 'plant'),
    // wall, roof, door, window, step
    rect(0.5, 0.68, 0.66, 0.42, 'wall'),
    tri(0.5, 0.42, 0.78, 0.3, 'wood'),
    rect(0.42, 0.78, 0.13, 0.22, 'dark'),
    rect(0.62, 0.66, 0.14, 0.13, light),
    rect(0.5, 0.89, 0.7, 0.03, 'cloth'),
    line(0.66, 0.36, 0.03, 0.16, 'iron'),
  ],
  bench: (rand, light) => [
    ...sky(rand, light),
    rect(0.5, 0.88, 1.02, 0.24, 'plant'),
    // legs, seat, back
    line(0.36, 0.83, 0.04, 0.22, 'dark'),
    line(0.64, 0.83, 0.04, 0.22, 'dark'),
    rect(0.5, 0.72, 0.44, 0.07, 'wood'),
    rect(0.5, 0.6, 0.44, 0.05, 'wood'),
    line(0.3, 0.68, 0.04, 0.2, 'wood'),
    line(0.7, 0.68, 0.04, 0.2, 'wood'),
    rect(0.62, 0.68, 0.1, 0.05, 'cloth'),
  ],
  fence: (rand, light) => [
    ...sky(rand, light),
    rect(0.5, 0.9, 1.02, 0.22, 'plant'),
    line(0.14, 0.72, 0.05, 0.36, 'wood'),
    line(0.36, 0.72, 0.05, 0.36, 'wood'),
    line(0.58, 0.72, 0.05, 0.36, 'wood'),
    line(0.8, 0.72, 0.05, 0.36, 'wood'),
    line(0.47, 0.64, 0.86, 0.035, 'wood'),
    line(0.47, 0.78, 0.86, 0.035, 'wood'),
    circ(0.22, 0.86, 0.12, 0.06, 'plant'),
  ],
  path: (rand, light) => {
    const stones: Shape[] = []
    for (let i = 0; i < 5; i++) {
      stones.push(circ(0.42 + Math.sin(i * 1.1) * 0.14, 0.92 - i * 0.15, 0.24 - i * 0.02, 0.1, 'cloth'))
    }
    return [...sky(rand, light), rect(0.5, 0.82, 1.02, 0.5, 'plant'), ...stones, line(0.86, 0.42, 0.22, 0.02, 'wood')]
  },
  rain: (rand, light) => {
    const drops: Shape[] = []
    for (let i = 0; i < 7; i++) {
      drops.push(line(0.1 + i * 0.13, 0.3 + (rand() - 0.5) * 0.15, 0.02, 0.16, 'sky'))
    }
    return [
      rect(0.5, 0.18, 1.02, 0.36, 'sky'),
      rect(0.5, 0.52, 1.02, 0.32, 'iron'),
      ...drops,
      rect(0.5, 0.9, 1.02, 0.22, 'plant'),
      circ(0.5, 0.86, 0.44, 0.08, 'sea'),
      line(0.3, 0.4, 0.05, 0.03, light),
    ]
  },
  pot: (rand, light) => {
    const lean = (rand() - 0.5) * 0.06
    return [
      ...sky(rand, light),
      rect(0.5, 0.86, 1.02, 0.3, 'plant'),
      // the shadow, the saucer, the body, the rim, then the soil
      circ(0.5, 0.94, 0.46, 0.1, 'dark'),
      rect(0.5, 0.91, 0.44, 0.05, 'cloth'),
      rect(0.5, 0.79, 0.32, 0.24, 'wood'),
      rect(0.5, 0.66, 0.4, 0.08, 'wood'),
      rect(0.5, 0.64, 0.34, 0.04, 'dark'),
      // the thing growing out of it
      line(0.5 + lean, 0.5, 0.025, 0.24, 'plant'),
      circ(0.44 + lean, 0.44, 0.16, 0.1, 'plant'),
      circ(0.56 + lean, 0.4, 0.15, 0.09, 'plant'),
      circ(0.5 + lean, 0.34, 0.1, 0.12, light),
    ]
  },
  railway: (rand, light) => [
    ...sky(rand, light),
    rect(0.5, 0.86, 1.02, 0.3, 'plant'),
    // the bed the track sits on, then the sleepers, then the two rails
    rect(0.5, 0.82, 1.02, 0.2, 'cloth'),
    line(0.18, 0.82, 0.05, 0.16, 'dark'),
    line(0.4, 0.82, 0.05, 0.16, 'dark'),
    line(0.62, 0.82, 0.05, 0.16, 'dark'),
    line(0.84, 0.82, 0.05, 0.16, 'dark'),
    line(0.5, 0.77, 1.02, 0.03, 'iron'),
    line(0.5, 0.87, 1.02, 0.03, 'iron'),
    // a signal post at one end, so the track has a direction
    line(0.9, 0.6, 0.04, 0.34, 'iron'),
    circ(0.9, 0.42, 0.09, 0.09, 'glow'),
  ],
  bird: (rand, light) => {
    const face = rand() < 0.5
    return [
      ...sky(rand, light),
      rect(0.5, 0.88, 1.02, 0.26, 'plant'),
      circ(0.5, 0.93, 0.36, 0.07, 'dark'),
      // legs, body, head, tail, beak, eye
      line(0.46, 0.85, 0.02, 0.1, 'iron'),
      line(0.54, 0.85, 0.02, 0.1, 'iron'),
      tri(face ? 0.27 : 0.73, 0.68, 0.22, 0.1, 'dark'),
      circ(0.5, 0.71, 0.34, 0.26, 'cloth'),
      circ(face ? 0.65 : 0.35, 0.59, 0.16, 0.16, 'cloth'),
      tri(face ? 0.74 : 0.26, 0.6, 0.09, 0.07, 'wood'),
      circ(face ? 0.68 : 0.32, 0.56, 0.03, 0.03, 'dark'),
      line(0.5, 0.74, 0.14, 0.02, light),
    ]
  },
  gate: (rand, light) => [
    ...sky(rand, light),
    rect(0.5, 0.88, 1.02, 0.26, 'plant'),
    // two posts, then the bars of the gate, then the latch and a bush
    line(0.28, 0.66, 0.05, 0.4, 'wood'),
    line(0.72, 0.66, 0.05, 0.4, 'wood'),
    line(0.5, 0.58, 0.44, 0.03, 'wood'),
    line(0.5, 0.74, 0.44, 0.03, 'wood'),
    line(0.4, 0.66, 0.03, 0.24, 'wood'),
    line(0.5, 0.66, 0.03, 0.24, 'wood'),
    line(0.6, 0.66, 0.03, 0.24, 'wood'),
    circ(0.55, 0.63, 0.05, 0.04, 'iron'),
    circ(0.16, 0.86, 0.26, 0.12, 'plant'),
  ],
}

/** His subject, blocked in. The title is the seed, so it draws the same every time. */
export function compose(subject: string, title: string): Drawing {
  const key = (SUBJECT_KEYS as readonly string[]).includes(subject) ? (subject as SubjectKey) : 'pond'
  const rand = seedOf(`${title}|${key}`)
  const lights: PaletteKey[] = ['glow', 'glow', 'paper', 'cloth']
  const light = lights[Math.floor(rand() * lights.length)]
  return { title, shapes: parts[key](rand, light) }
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
  gate: 'two posts, bars between them, a latch, and a bush beside it',
}

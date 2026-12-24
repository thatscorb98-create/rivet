import type { Composition, PaletteKey, Shape } from './types'
import { horizonOf } from './subjects'

/**
 * What every subject is made of, in the flat colours of a child's crayon box.
 *
 * Each part keeps its own palette colour: a tree has a brown trunk and a green
 * crown, a house a wall, a wooden roof and a dark door, a pond blue water and
 * green reeds. Sky and ground are chosen so they do not use any colour the
 * subject needs, which is what lets a small picture read at phone size without
 * a caption.
 */

type Light = { sun: PaletteKey; water: PaletteKey; shade: PaletteKey; far: PaletteKey }

export type PaintLook = string

const rect = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'rect', x, y, w, h, color })
const circ = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'circ', x, y, w, h, color })
const tri = (x: number, y: number, w: number, h: number, color: PaletteKey, rot = 0): Shape => ({
  k: 'tri',
  x,
  y,
  w,
  h,
  color,
  ...(rot ? { rot } : {}),
})
const line = (x: number, y: number, w: number, h: number, color: PaletteKey, rot = 0): Shape => ({
  k: 'line',
  x,
  y,
  w,
  h,
  color,
  ...(rot ? { rot } : {}),
})

/** A wavy white crest on the water, built from short strokes along a sine curve. */
const waveMark = (cx: number, cy: number, width: number, amp: number, thick: number, color: PaletteKey = 'paper'): Shape[] => {
  const segs = 6
  const out: Shape[] = []
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs
    const t1 = (i + 1) / segs
    const x0 = cx - width / 2 + width * t0
    const x1 = cx - width / 2 + width * t1
    const y0 = cy + amp * Math.sin(t0 * Math.PI * 2)
    const y1 = cy + amp * Math.sin(t1 * Math.PI * 2)
    const dx = x1 - x0
    const dy = y1 - y0
    const len = Math.hypot(dx * 900, dy * 700)
    const rot = (Math.atan2(dy * 700, dx * 900) * 180) / Math.PI
    out.push({ ...line((x0 + x1) / 2, (y0 + y1) / 2, (len / 900) * 1.14, thick, color, rot), outline: false })
  }
  return out
}

/** Mirror a part across the middle when the face is on the left. */
const faceX = (face: boolean, x: number): number => (face ? x : 1 - x)
const faceRot = (face: boolean, rot: number): number => (face ? rot : -rot)

/**
 * The cat's tail as one tapered curved stroke: narrow at the rump, swinging
 * out from the body and thinning to a sharp tip. Short dark crayon strokes
 * overlap along a cubic curve, with no round knob at the end.
 * Shared with the tests so a straight bar or a club cannot come back.
 */
export const catTail = (face: boolean): Shape[] => {
  // the first stroke starts inside the body fill at its rear end, then the tail
  // arcs low along the ground and curls up at the tip, staying below the horizon
  const p0 = { x: 0.375, y: 0.78 }
  const p1 = { x: 0.21, y: 0.88 }
  const p2 = { x: 0.055, y: 0.92 }
  const p3 = { x: 0.095, y: 0.78 }
  const count = 16
  const pts: { x: number; y: number }[] = []
  for (let i = 0; i <= count; i++) {
    const t = i / count
    const u = 1 - t
    pts.push({
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    })
  }
  const out: Shape[] = []
  for (let i = 0; i < count; i++) {
    const a = pts[i]!
    const b = pts[i + 1]!
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy)
    const t = i / (count - 1)
    // thickness falls from a narrow base to a thin point, never a club
    const width = 0.034 - t * 0.027
    const rot = (Math.atan2(dx, -dy) * 180) / Math.PI
    out.push(line(faceX(face, (a.x + b.x) / 2), (a.y + b.y) / 2, width, len * 1.18, 'dark', faceRot(face, rot)))
  }
  return out
}

/**
 * One soft curved leg as a single mark: narrow under the body, bowed a little,
 * and wider at the paw on the ground. No knee joint and no separate paw circle.
 */
export const catLeg = (face: boolean, x: number, bend = 1): Shape[] => [
  {
    // the top starts at y 0.765, inside the body fill under the belly; the paw
    // bottom stays at y 0.948 on the ground
    ...line(faceX(face, x), 0.8565, 0.072, 0.183, 'wood'),
    // a clear gentle bow below the belly, so the legs read as soft curved legs
    curve: faceRot(face, -1.35 * bend),
  },
]

/** Four soft curved legs under the body, the back pair and the front pair. */
export const catLegs = (face: boolean): Shape[] => [
  ...catLeg(face, 0.345, 1),
  ...catLeg(face, 0.435, 1),
  ...catLeg(face, 0.565, -1),
  ...catLeg(face, 0.645, -1),
]

/** The head group moved down and in by a few points so the head bottom sits
 * well inside the body fill with no gap. Ears, eyes, nose and whiskers move by
 * the same amount, so their sizes and relative positions do not change. */
const CAT_HEAD_DX = -0.06
const CAT_HEAD_DY = 0.03

/** A round head with two tall pointed ears and a dark inner ear in each. */
export const catEars = (face: boolean): Shape[] => [
  tri(faceX(face, 0.648 + CAT_HEAD_DX), 0.445 + CAT_HEAD_DY, 0.100, 0.155, 'wood'),
  tri(faceX(face, 0.782 + CAT_HEAD_DX), 0.438 + CAT_HEAD_DY, 0.100, 0.155, 'wood'),
  tri(faceX(face, 0.655 + CAT_HEAD_DX), 0.478 + CAT_HEAD_DY, 0.052, 0.082, 'dark'),
  tri(faceX(face, 0.776 + CAT_HEAD_DX), 0.472 + CAT_HEAD_DY, 0.052, 0.082, 'dark'),
]

/** Whiskers on both cheeks: each one starts inside the head fill at an inner
 * anchor and fans out to a free end, so no whisker floats in the air. They move
 * with the head group, so every inner end still sits inside the head. */
export const catWhiskers = (face: boolean): Shape[] => {
  const whisker = (ix: number, iy: number, ox: number, oy: number): Shape => {
    const x1 = faceX(face, ix + CAT_HEAD_DX)
    const x2 = faceX(face, ox + CAT_HEAD_DX)
    const dx = x2 - x1
    const dy = oy - iy
    let rot = (Math.atan2(dy, dx) * 180) / Math.PI
    if (rot > 90) rot -= 180
    if (rot < -90) rot += 180
    return line((x1 + x2) / 2, (iy + oy) / 2 + CAT_HEAD_DY, Math.hypot(dx, dy), 0.009, 'dark', rot)
  }
  return [
    whisker(0.665, 0.602, 0.53, 0.58),
    whisker(0.665, 0.63, 0.53, 0.652),
    whisker(0.745, 0.602, 0.88, 0.58),
    whisker(0.745, 0.63, 0.88, 0.652),
  ]
}

/** All the parts of the cat, in drawing order from the legs up. The head group
 * overlaps the body top by a real margin, so the head joins the body with no
 * gap. The tail is drawn last as solid dark strokes; its first stroke starts
 * well inside the body fill at the rear end so the join has no gap at either
 * face direction. */
export const catShapes = (face: boolean): Shape[] => [
  ...catLegs(face),
  circ(0.50, 0.73, 0.38, 0.23, 'wood'),
  circ(faceX(face, 0.705 + CAT_HEAD_DX), 0.59 + CAT_HEAD_DY, 0.23, 0.205, 'wood'),
  ...catEars(face),
  circ(faceX(face, 0.682 + CAT_HEAD_DX), 0.588 + CAT_HEAD_DY, 0.034, 0.034, 'dark'),
  circ(faceX(face, 0.746 + CAT_HEAD_DX), 0.588 + CAT_HEAD_DY, 0.034, 0.034, 'dark'),
  tri(faceX(face, 0.714 + CAT_HEAD_DX), 0.632 + CAT_HEAD_DY, 0.044, 0.032, 'dark'),
  ...catWhiskers(face),
  ...catTail(face),
]

const MAIN: Record<string, PaletteKey> = {
  pond: 'sea',
  tree: 'plant',
  ladder: 'wood',
  house: 'cloth',
  bench: 'wood',
  path: 'cloth',
  rain: 'iron',
  pot: 'wood',
  railway: 'wall',
  bird: 'glow',
  dog: 'cloth',
  cat: 'wood',
  duck: 'cloth',
  rabbit: 'cloth',
  giraffe: 'cloth',
  sea: 'sea',
  boat: 'wood',
  moon: 'glow',
  star: 'glow',
  sun: 'glow',
  board: 'wood',
  mountain: 'wall',
  flower: 'glow',
  seed: 'wood',
  fire: 'glow',
  book: 'paper',
  lamp: 'wood',
  bridge: 'wood',
  fish: 'glow',
  friend: 'glow',
  stone: 'cloth',
  wheelbarrow: 'wood',
  statue: 'paper',
  cloud: 'paper',
  sky: 'sky',
  rope: 'cloth',
  porch: 'cloth',
  crate: 'wood',
  workbench: 'wood',
  greenhouse: 'wall',
  generic: 'paper',
}

export function paintMatter(look: PaintLook, rand: () => number, _light: Light): Shape[] {
  switch (look) {
    case 'pond':
      return [
        circ(0.50, 0.82, 0.70, 0.22, 'sea'),
        circ(0.66, 0.80, 0.14, 0.06, 'plant'),
        // tall reeds at the left edge, so the pond fills the frame
        line(0.16, 0.58, 0.035, 0.48, 'plant'),
        line(0.22, 0.56, 0.035, 0.44, 'plant'),
        line(0.10, 0.62, 0.035, 0.40, 'plant'),
        circ(0.16, 0.37, 0.055, 0.10, 'wood'),
        circ(0.22, 0.36, 0.055, 0.10, 'wood'),
        circ(0.10, 0.44, 0.05, 0.09, 'wood'),
        line(0.44, 0.76, 0.24, 0.02, 'paper'),
        line(0.62, 0.88, 0.20, 0.02, 'paper'),
      ]
    case 'tree':
      return [
        rect(0.50, 0.68, 0.13, 0.38, 'wood'),
        circ(0.50, 0.38, 0.48, 0.36, 'plant'),
        circ(0.30, 0.47, 0.34, 0.28, 'plant'),
        circ(0.70, 0.46, 0.34, 0.28, 'plant'),
        circ(0.50, 0.26, 0.30, 0.22, 'plant'),
        // real branches forking up through the crown, above the lower trunk
        line(0.39, 0.27, 0.24, 0.04, 'wood', -42),
        line(0.61, 0.27, 0.24, 0.04, 'wood', 42),
        line(0.35, 0.19, 0.14, 0.03, 'wood', -52),
        line(0.65, 0.19, 0.14, 0.03, 'wood', 52),
        line(0.50, 0.41, 0.045, 0.28, 'wood'),
      ]
    case 'ladder':
      return [
        rect(0.80, 0.52, 0.28, 0.82, 'wall'),
        line(0.36, 0.50, 0.05, 0.84, 'wood'),
        line(0.56, 0.50, 0.05, 0.84, 'wood'),
        line(0.46, 0.20, 0.24, 0.035, 'wood'),
        line(0.46, 0.35, 0.24, 0.035, 'wood'),
        line(0.46, 0.50, 0.24, 0.035, 'wood'),
        line(0.46, 0.65, 0.24, 0.035, 'wood'),
        line(0.46, 0.80, 0.24, 0.035, 'wood'),
      ]
    case 'house':
      return [
        rect(0.50, 0.68, 0.66, 0.34, 'cloth'),
        rect(0.72, 0.31, 0.10, 0.24, 'wood'),
        tri(0.50, 0.38, 0.84, 0.32, 'wood'),
        rect(0.36, 0.73, 0.18, 0.22, 'dark'),
        rect(0.66, 0.64, 0.18, 0.15, 'glow'),
        rect(0.50, 0.86, 0.82, 0.05, 'wall'),
      ]
    case 'bench':
      return [
        rect(0.50, 0.46, 0.64, 0.14, 'wood'),
        rect(0.50, 0.65, 0.66, 0.10, 'wood'),
        rect(0.30, 0.79, 0.07, 0.22, 'dark'),
        rect(0.70, 0.79, 0.07, 0.22, 'dark'),
        rect(0.62, 0.575, 0.14, 0.05, 'paper'),
      ]
    case 'path': {
      const stones: Shape[] = []
      const rows = [
        [0.50, 0.86, 0.34, 0.11],
        [0.48, 0.73, 0.29, 0.10],
        [0.52, 0.61, 0.25, 0.09],
        [0.49, 0.50, 0.21, 0.08],
        [0.51, 0.41, 0.17, 0.07],
      ]
      for (const [x, y, w, h] of rows) stones.push(circ(x, y, w, h, 'cloth'))
      stones.push(line(0.23, 0.79, 0.035, 0.16, 'plant', -12))
      stones.push(line(0.77, 0.77, 0.035, 0.16, 'plant', 12))
      return stones
    }
    case 'rain':
      return [
        circ(0.38, 0.26, 0.34, 0.24, 'iron'),
        circ(0.52, 0.21, 0.36, 0.26, 'iron'),
        circ(0.66, 0.27, 0.30, 0.22, 'iron'),
        line(0.30, 0.54, 0.03, 0.14, 'sea', 18),
        line(0.42, 0.60, 0.03, 0.14, 'sea', 18),
        line(0.54, 0.54, 0.03, 0.14, 'sea', 18),
        line(0.66, 0.60, 0.03, 0.14, 'sea', 18),
        line(0.36, 0.70, 0.03, 0.12, 'sea', 18),
        line(0.60, 0.70, 0.03, 0.12, 'sea', 18),
        circ(0.50, 0.86, 0.56, 0.12, 'sea'),
      ]
    case 'pot':
      return [
        circ(0.50, 0.875, 0.36, 0.055, 'wall'),
        rect(0.50, 0.78, 0.30, 0.16, 'wood'),
        rect(0.50, 0.675, 0.38, 0.06, 'wood'),
        rect(0.50, 0.65, 0.32, 0.03, 'dark'),
        line(0.50, 0.52, 0.018, 0.24, 'plant'),
        circ(0.42, 0.52, 0.15, 0.09, 'plant'),
        circ(0.58, 0.48, 0.15, 0.09, 'plant'),
        circ(0.50, 0.36, 0.16, 0.14, 'glow'),
        circ(0.50, 0.36, 0.07, 0.06, 'wood'),
      ]
    case 'railway':
      return [
        rect(0.50, 0.82, 1.00, 0.16, 'wall'),
        line(0.20, 0.82, 0.06, 0.15, 'dark'),
        line(0.40, 0.82, 0.06, 0.15, 'dark'),
        line(0.60, 0.82, 0.06, 0.15, 'dark'),
        line(0.80, 0.82, 0.06, 0.15, 'dark'),
        line(0.50, 0.78, 0.98, 0.035, 'iron'),
        line(0.50, 0.87, 0.98, 0.035, 'iron'),
        line(0.88, 0.58, 0.035, 0.32, 'wood'),
        line(0.88, 0.44, 0.12, 0.035, 'wood'),
        circ(0.88, 0.38, 0.09, 0.09, 'glow'),
      ]
    case 'bird':
      return [
        rect(0.44, 0.83, 0.035, 0.16, 'dark'),
        rect(0.56, 0.83, 0.035, 0.16, 'dark'),
        tri(0.25, 0.66, 0.16, 0.26, 'wood', -90),
        circ(0.48, 0.68, 0.44, 0.30, 'glow'),
        circ(0.45, 0.68, 0.22, 0.14, 'cloth'),
        circ(0.66, 0.52, 0.22, 0.20, 'glow'),
        tri(0.80, 0.54, 0.10, 0.09, 'wood', 90),
        circ(0.70, 0.50, 0.04, 0.04, 'dark'),
      ]
    case 'giraffe': {
      const face = rand() < 0.5
      const flip = (x: number): number => (face ? x : 1 - x)
      return [
        rect(flip(0.36), 0.86, 0.06, 0.22, 'cloth'),
        rect(flip(0.45), 0.86, 0.06, 0.22, 'cloth'),
        rect(flip(0.58), 0.86, 0.06, 0.22, 'cloth'),
        rect(flip(0.67), 0.86, 0.06, 0.22, 'cloth'),
        line(flip(0.28), 0.68, 0.12, 0.035, 'wood', face ? -20 : 20),
        circ(0.49, 0.68, 0.36, 0.23, 'cloth'),
        circ(0.49, 0.63, 0.06, 0.05, 'wood'),
        circ(0.58, 0.71, 0.065, 0.055, 'wood'),
        circ(0.43, 0.73, 0.055, 0.045, 'wood'),
        rect(flip(0.58), 0.45, 0.085, 0.40, 'cloth'),
        circ(flip(0.57), 0.43, 0.05, 0.045, 'wood'),
        circ(flip(0.60), 0.52, 0.045, 0.04, 'wood'),
        circ(flip(0.58), 0.26, 0.18, 0.14, 'cloth'),
        tri(flip(0.52), 0.17, 0.045, 0.09, 'wood'),
        tri(flip(0.62), 0.17, 0.045, 0.09, 'wood'),
        circ(flip(0.58), 0.24, 0.045, 0.035, 'dark'),
      ]
    }
    case 'dog': {
      const face = rand() < 0.5
      const flip = (x: number): number => (face ? x : 1 - x)
      return [
        rect(flip(0.36), 0.81, 0.075, 0.18, 'cloth'),
        rect(flip(0.47), 0.81, 0.075, 0.18, 'cloth'),
        rect(flip(0.57), 0.81, 0.075, 0.18, 'cloth'),
        rect(flip(0.68), 0.81, 0.075, 0.18, 'cloth'),
        line(flip(0.24), 0.61, 0.14, 0.04, 'cloth', face ? -25 : 25),
        circ(0.50, 0.66, 0.46, 0.24, 'cloth'),
        rect(flip(0.64), 0.58, 0.16, 0.16, 'cloth'),
        circ(flip(0.72), 0.46, 0.22, 0.20, 'cloth'),
        tri(flip(0.66), 0.37, 0.10, 0.12, 'wood'),
        tri(flip(0.79), 0.37, 0.10, 0.12, 'wood'),
        circ(flip(0.80), 0.50, 0.055, 0.05, 'dark'),
        circ(flip(0.76), 0.44, 0.035, 0.035, 'dark'),
      ]
    }
    case 'cat':
      return catShapes(rand() < 0.5)
    case 'duck': {
      const face = rand() < 0.5
      const flip = (x: number): number => (face ? x : 1 - x)
      return [
        rect(flip(0.44), 0.84, 0.05, 0.14, 'wood'),
        rect(flip(0.62), 0.84, 0.05, 0.14, 'wood'),
        tri(flip(0.80), 0.68, 0.18, 0.16, 'cloth', face ? 90 : -90),
        circ(flip(0.56), 0.72, 0.48, 0.28, 'cloth'),
        circ(flip(0.58), 0.73, 0.24, 0.14, 'wood'),
        circ(flip(0.31), 0.56, 0.21, 0.19, 'cloth'),
        rect(flip(0.16), 0.57, 0.18, 0.065, 'wood'),
        circ(flip(0.28), 0.52, 0.035, 0.035, 'dark'),
      ]
    }
    case 'rabbit': {
      const face = rand() < 0.5
      const flip = (x: number): number => (face ? x : 1 - x)
      return [
        rect(flip(0.43), 0.85, 0.055, 0.10, 'cloth'),
        rect(flip(0.58), 0.85, 0.06, 0.10, 'cloth'),
        circ(0.27 + (face ? 0 : 0.46), 0.76, 0.10, 0.09, 'paper'),
        circ(0.50, 0.74, 0.44, 0.28, 'cloth'),
        circ(flip(0.70), 0.59, 0.20, 0.18, 'cloth'),
        tri(flip(0.65), 0.45, 0.075, 0.25, 'cloth'),
        tri(flip(0.75), 0.44, 0.075, 0.25, 'cloth'),
        circ(flip(0.69), 0.395, 0.035, 0.055, 'paper'),
        circ(flip(0.72), 0.58, 0.035, 0.03, 'dark'),
        circ(flip(0.78), 0.61, 0.025, 0.025, 'dark'),
      ]
    }
    case 'sea':
      // water over the whole page: a blue field with white wave crests, no ground
      return [
        { ...rect(0.50, 0.50, 1.06, 1.06, 'sea'), outline: false },
        ...waveMark(0.28, 0.19, 0.34, 0.030, 0.034),
        ...waveMark(0.68, 0.29, 0.32, 0.030, 0.034),
        ...waveMark(0.34, 0.41, 0.36, 0.030, 0.034),
        ...waveMark(0.72, 0.52, 0.32, 0.030, 0.034),
        ...waveMark(0.30, 0.64, 0.34, 0.030, 0.034),
        ...waveMark(0.70, 0.75, 0.32, 0.030, 0.034),
        ...waveMark(0.33, 0.87, 0.34, 0.030, 0.034),
      ]
    case 'boat':
      return [
        rect(0.50, 0.86, 0.78, 0.10, 'sea'),
        rect(0.50, 0.76, 0.56, 0.13, 'wood'),
        line(0.46, 0.50, 0.035, 0.50, 'wood'),
        tri(0.60, 0.48, 0.32, 0.38, 'cloth'),
        line(0.46, 0.30, 0.20, 0.025, 'wood'),
      ]
    case 'moon':
      return [
        circ(0.50, 0.44, 0.44, 0.44, 'glow'),
        circ(0.34, 0.36, 0.16, 0.14, 'paper'),
        circ(0.64, 0.56, 0.08, 0.07, 'paper'),
        circ(0.20, 0.28, 0.055, 0.055, 'paper'),
        circ(0.80, 0.24, 0.05, 0.05, 'paper'),
        line(0.50, 0.84, 0.56, 0.03, 'sea'),
      ]
    case 'star':
      return [
        tri(0.50, 0.36, 0.36, 0.40, 'glow'),
        tri(0.50, 0.70, 0.44, 0.24, 'glow'),
        circ(0.50, 0.50, 0.18, 0.18, 'paper'),
        circ(0.18, 0.30, 0.07, 0.07, 'paper'),
        circ(0.80, 0.62, 0.06, 0.06, 'paper'),
        circ(0.72, 0.22, 0.04, 0.04, 'paper'),
      ]
    case 'sun':
      return [
        circ(0.50, 0.48, 0.32, 0.32, 'glow'),
        line(0.50, 0.20, 0.035, 0.13, 'glow'),
        line(0.50, 0.76, 0.035, 0.13, 'glow'),
        line(0.23, 0.48, 0.13, 0.035, 'glow'),
        line(0.77, 0.48, 0.13, 0.035, 'glow'),
        line(0.31, 0.29, 0.12, 0.035, 'glow', 45),
        line(0.69, 0.29, 0.12, 0.035, 'glow', -45),
        line(0.31, 0.67, 0.12, 0.035, 'glow', -45),
        line(0.69, 0.67, 0.12, 0.035, 'glow', 45),
      ]
    case 'board':
      return [
        // a tall wooden post with a wide rounded board and a pinned paper notice
        rect(0.50, 0.82, 0.12, 0.40, 'wood'),
        line(0.36, 0.98, 0.30, 0.035, 'wood'),
        rect(0.50, 0.44, 0.74, 0.48, 'wood'),
        rect(0.50, 0.44, 0.58, 0.34, 'paper'),
        rect(0.50, 0.29, 0.055, 0.055, 'wood'),
      ]
    case 'mountain':
      return [
        tri(0.68, 0.62, 0.40, 0.34, 'cloth'),
        tri(0.42, 0.48, 0.56, 0.56, 'wall'),
        tri(0.42, 0.31, 0.16, 0.14, 'paper'),
        rect(0.50, 0.84, 0.86, 0.08, 'plant'),
      ]
    case 'flower':
      return [
        line(0.50, 0.70, 0.035, 0.36, 'plant'),
        circ(0.38, 0.68, 0.16, 0.09, 'plant'),
        circ(0.62, 0.62, 0.16, 0.09, 'plant'),
        circ(0.50, 0.42, 0.28, 0.26, 'glow'),
        circ(0.34, 0.42, 0.16, 0.14, 'glow'),
        circ(0.66, 0.42, 0.16, 0.14, 'glow'),
        circ(0.50, 0.30, 0.16, 0.14, 'glow'),
        circ(0.50, 0.42, 0.13, 0.12, 'wood'),
      ]
    case 'seed':
      // the soil condition: a big rounded patch of dark soil with one large
      // pale seed buried low in it, a root reaching down, and small pebbles
      // scattered low inside the dirt. Nothing looks back at the viewer.
      return [
        circ(0.50, 0.72, 0.90, 0.80, 'wood'),
        // one large seed buried low and a little left of centre
        circ(0.44, 0.70, 0.34, 0.22, 'cloth'),
        line(0.44, 0.70, 0.14, 0.032, 'wood'),
        // a single root running down from the seed, with two side roots
        line(0.46, 0.85, 0.035, 0.20, 'dark', 6),
        line(0.38, 0.92, 0.16, 0.03, 'dark', -28),
        line(0.54, 0.94, 0.16, 0.03, 'dark', 28),
        // small pebbles low in the dirt, uneven and not paired like eyes
        circ(0.22, 0.92, 0.10, 0.06, 'cloth'),
        circ(0.74, 0.88, 0.11, 0.065, 'cloth'),
        circ(0.68, 0.97, 0.07, 0.04, 'dark'),
      ]
    case 'fire':
      // a fire pit: a full ring of stones on the ground, crossed logs inside the
      // ring, and low rounded flames over the logs. No tall triangles: those
      // read as tents.
      return [
        // the stone ring, nine dark stones all the way round the fire
        circ(0.50, 0.89, 0.22, 0.10, 'iron'),
        circ(0.32, 0.87, 0.20, 0.10, 'iron'),
        circ(0.68, 0.87, 0.20, 0.10, 'iron'),
        circ(0.20, 0.82, 0.17, 0.09, 'iron'),
        circ(0.80, 0.82, 0.17, 0.09, 'iron'),
        circ(0.50, 0.94, 0.21, 0.075, 'cloth'),
        circ(0.35, 0.94, 0.17, 0.07, 'cloth'),
        circ(0.65, 0.94, 0.17, 0.07, 'cloth'),
        circ(0.26, 0.90, 0.13, 0.065, 'iron'),
        // two logs crossed inside the ring
        line(0.50, 0.79, 0.52, 0.07, 'wood', 13),
        line(0.50, 0.79, 0.52, 0.07, 'wood', -13),
        line(0.50, 0.85, 0.28, 0.06, 'dark', 5),
        // three flame tongues: rounded orange tongues, each with a pale heart
        circ(0.50, 0.68, 0.30, 0.34, 'glow'),
        circ(0.39, 0.64, 0.17, 0.28, 'glow'),
        circ(0.61, 0.64, 0.17, 0.28, 'glow'),
        circ(0.45, 0.55, 0.12, 0.28, 'glow'),
        circ(0.56, 0.54, 0.13, 0.32, 'glow'),
        circ(0.50, 0.48, 0.12, 0.36, 'glow'),
        circ(0.50, 0.67, 0.13, 0.21, 'paper'),
        circ(0.42, 0.68, 0.085, 0.14, 'paper'),
        circ(0.58, 0.68, 0.085, 0.14, 'paper'),
      ]
    case 'book':
      return [
        rect(0.50, 0.60, 0.62, 0.38, 'wood'),
        rect(0.36, 0.58, 0.29, 0.32, 'paper'),
        rect(0.64, 0.58, 0.29, 0.32, 'paper'),
        line(0.50, 0.60, 0.03, 0.36, 'dark'),
        line(0.35, 0.50, 0.16, 0.02, 'iron'),
        line(0.65, 0.54, 0.10, 0.02, 'iron'),
        line(0.86, 0.55, 0.14, 0.035, 'glow', -25),
      ]
    case 'lamp':
      return [
        rect(0.50, 0.89, 0.30, 0.06, 'iron'),
        line(0.50, 0.72, 0.045, 0.34, 'iron'),
        rect(0.50, 0.47, 0.34, 0.26, 'wood'),
        circ(0.50, 0.46, 0.24, 0.20, 'glow'),
      ]
    case 'bridge':
      return [
        rect(0.50, 0.88, 0.82, 0.12, 'sea'),
        rect(0.50, 0.72, 0.82, 0.10, 'wood'),
        line(0.50, 0.52, 0.74, 0.03, 'wood'),
        line(0.22, 0.64, 0.045, 0.22, 'wood'),
        line(0.78, 0.64, 0.045, 0.22, 'wood'),
        line(0.50, 0.60, 0.035, 0.14, 'wood'),
      ]
    case 'fish':
      return [
        rect(0.50, 0.86, 0.74, 0.14, 'sea'),
        circ(0.52, 0.58, 0.42, 0.28, 'glow'),
        tri(0.80, 0.58, 0.18, 0.18, 'wood', 90),
        tri(0.52, 0.44, 0.14, 0.12, 'wood'),
        circ(0.38, 0.54, 0.06, 0.06, 'dark'),
        line(0.36, 0.61, 0.07, 0.025, 'dark'),
      ]
    case 'friend':
      // Rivet himself: round head with a scarf and antenna, body, arms and legs
      return [
        rect(0.42, 0.84, 0.07, 0.20, 'iron'),
        rect(0.58, 0.84, 0.07, 0.20, 'iron'),
        rect(0.42, 0.93, 0.11, 0.05, 'dark'),
        rect(0.58, 0.93, 0.11, 0.05, 'dark'),
        rect(0.50, 0.58, 0.28, 0.32, 'glow'),
        line(0.30, 0.54, 0.18, 0.05, 'cloth'),
        line(0.70, 0.54, 0.18, 0.05, 'cloth'),
        circ(0.29, 0.63, 0.08, 0.08, 'paper'),
        circ(0.71, 0.63, 0.08, 0.08, 'paper'),
        rect(0.50, 0.44, 0.30, 0.06, 'plant'),
        rect(0.60, 0.50, 0.09, 0.14, 'plant'),
        circ(0.50, 0.26, 0.26, 0.25, 'cloth'),
        line(0.50, 0.10, 0.035, 0.10, 'iron'),
        circ(0.50, 0.055, 0.055, 0.055, 'glow'),
        circ(0.42, 0.25, 0.055, 0.055, 'paper'),
        circ(0.58, 0.25, 0.055, 0.055, 'paper'),
        circ(0.42, 0.25, 0.032, 0.032, 'dark'),
        circ(0.58, 0.25, 0.032, 0.032, 'dark'),
        line(0.50, 0.32, 0.08, 0.02, 'dark'),
      ]
    case 'stone':
      // one rounded boulder sitting on the ground, with one small crack
      return [
        circ(0.50, 0.74, 0.56, 0.34, 'wall'),
        line(0.46, 0.66, 0.09, 0.018, 'dark', 20),
      ]
    case 'wheelbarrow':
      // a wheelbarrow in profile: one wheel at the left, a wide tray with soil
      // and a green load, two long handles to the right, and a stand leg
      return [
        circ(0.27, 0.76, 0.22, 0.22, 'iron'),
        circ(0.27, 0.76, 0.08, 0.08, 'paper'),
        rect(0.57, 0.55, 0.56, 0.26, 'wood'),
        line(0.57, 0.40, 0.60, 0.055, 'wood'),
        line(0.57, 0.68, 0.54, 0.05, 'dark'),
        line(0.82, 0.47, 0.55, 0.055, 'wood', -17),
        line(0.82, 0.55, 0.55, 0.055, 'wood', -17),
        line(0.70, 0.70, 0.055, 0.28, 'iron', 6),
        circ(0.47, 0.48, 0.24, 0.10, 'dark'),
        circ(0.44, 0.42, 0.17, 0.16, 'plant'),
        circ(0.57, 0.41, 0.20, 0.17, 'plant'),
        circ(0.51, 0.35, 0.14, 0.12, 'glow'),
      ]
    case 'statue':
      // a figure standing on a stone plinth: stepped base, plinth with a dark
      // plaque, a pale robed body, two arms and a round head. Not a boulder.
      return [
        rect(0.50, 0.92, 0.66, 0.075, 'wall'),
        rect(0.50, 0.83, 0.48, 0.12, 'cloth'),
        rect(0.50, 0.79, 0.36, 0.055, 'wall'),
        line(0.50, 0.82, 0.20, 0.022, 'dark'),
        rect(0.50, 0.57, 0.25, 0.34, 'paper'),
        rect(0.50, 0.70, 0.31, 0.07, 'paper'),
        line(0.34, 0.55, 0.065, 0.30, 'paper', 14),
        line(0.66, 0.52, 0.065, 0.38, 'paper', -22),
        circ(0.50, 0.26, 0.21, 0.21, 'paper'),
        circ(0.50, 0.31, 0.13, 0.11, 'cloth'),
        line(0.43, 0.25, 0.035, 0.035, 'dark'),
        line(0.57, 0.25, 0.035, 0.035, 'dark'),
      ]
    case 'cloud':
      // clouds live in the sky: no stems, and compose keeps them above the horizon
      return [
        circ(0.34, 0.15, 0.22, 0.14, 'paper'),
        circ(0.46, 0.11, 0.24, 0.15, 'paper'),
        circ(0.58, 0.15, 0.20, 0.13, 'paper'),
        circ(0.33, 0.25, 0.20, 0.12, 'paper'),
        circ(0.47, 0.23, 0.22, 0.13, 'paper'),
      ]
    case 'sky':
      // a big outlined sun sinking behind a bank of clouds, plus a small far cloud:
      // big flat shapes with dark outlines so the sky reads at thumb size
      return [
        circ(0.50, 0.48, 0.64, 0.62, 'glow'),
        circ(0.34, 0.68, 0.34, 0.20, 'paper'),
        circ(0.50, 0.64, 0.40, 0.22, 'paper'),
        circ(0.68, 0.69, 0.32, 0.18, 'paper'),
        circ(0.79, 0.28, 0.20, 0.11, 'cloth'),
      ]
    case 'rope': {
      // a thick coiled mooring rope: two big rope rings, a short wooden post
      // wrapped with rope, and a loose tail on the ground. No wide slabs.
      const flip = rand() < 0.5
      const fx = (x: number): number => (flip ? 1 - x : x)
      return [
        // the wooden mooring post at one side, tall enough to hold the rope
        rect(fx(0.83), 0.56, 0.13, 0.78, 'wood'),
        rect(fx(0.83), 0.18, 0.17, 0.06, 'wood'),
        // three rope wraps round the post
        rect(fx(0.83), 0.52, 0.16, 0.065, 'cloth'),
        rect(fx(0.83), 0.62, 0.16, 0.065, 'cloth'),
        rect(fx(0.83), 0.72, 0.16, 0.065, 'cloth'),
        // the big coiled rope: ring, dark gap, inner ring, dark hole
        circ(fx(0.42), 0.58, 0.66, 0.62, 'cloth'),
        circ(fx(0.42), 0.58, 0.48, 0.45, 'dark'),
        circ(fx(0.42), 0.58, 0.28, 0.26, 'cloth'),
        circ(fx(0.42), 0.58, 0.12, 0.11, 'dark'),
        // a thick rope wrap lying across the coil
        line(fx(0.25), 0.78, 0.34, 0.055, 'cloth', -20),
        line(fx(0.60), 0.82, 0.30, 0.055, 'cloth', 16),
        // the loose tail curling away on the ground
        line(fx(0.20), 0.90, 0.30, 0.05, 'cloth', 8),
        line(fx(0.06), 0.88, 0.18, 0.05, 'cloth', -14),
      ]
    }
    case 'porch':
      return [
        rect(0.48, 0.62, 0.58, 0.44, 'cloth'),
        tri(0.48, 0.28, 0.82, 0.30, 'wood'),
        rect(0.48, 0.49, 0.72, 0.07, 'wood'),
        rect(0.20, 0.68, 0.065, 0.36, 'wood'),
        rect(0.76, 0.68, 0.065, 0.36, 'wood'),
        rect(0.48, 0.86, 0.70, 0.06, 'wall'),
        rect(0.48, 0.905, 0.80, 0.055, 'cloth'),
        rect(0.46, 0.73, 0.16, 0.28, 'dark'),
        circ(0.52, 0.86, 0.035, 0.035, 'glow'),
        rect(0.64, 0.70, 0.14, 0.13, 'glow'),
        line(0.30, 0.76, 0.035, 0.22, 'wood'),
        line(0.50, 0.76, 0.40, 0.035, 'wood'),
        line(0.66, 0.76, 0.035, 0.22, 'wood'),
      ]
    case 'crate':
      return [
        rect(0.32, 0.78, 0.40, 0.30, 'wood'),
        rect(0.68, 0.78, 0.40, 0.30, 'wood'),
        rect(0.50, 0.48, 0.42, 0.30, 'wood'),
        line(0.32, 0.70, 0.38, 0.04, 'dark'),
        line(0.32, 0.86, 0.38, 0.04, 'dark'),
        line(0.68, 0.70, 0.38, 0.04, 'dark'),
        line(0.68, 0.86, 0.38, 0.04, 'dark'),
        line(0.32, 0.78, 0.36, 0.04, 'dark', -38),
        line(0.32, 0.78, 0.36, 0.04, 'dark', 38),
        line(0.68, 0.78, 0.36, 0.04, 'dark', -38),
        line(0.68, 0.78, 0.36, 0.04, 'dark', 38),
        line(0.50, 0.40, 0.40, 0.04, 'dark'),
        line(0.50, 0.56, 0.40, 0.04, 'dark'),
        line(0.42, 0.48, 0.035, 0.28, 'wood'),
        line(0.58, 0.48, 0.035, 0.28, 'wood'),
      ]
    case 'workbench':
      return [
        rect(0.50, 0.62, 0.88, 0.13, 'wood'),
        rect(0.22, 0.80, 0.075, 0.28, 'dark'),
        rect(0.78, 0.80, 0.075, 0.28, 'dark'),
        rect(0.50, 0.81, 0.66, 0.07, 'wood'),
        rect(0.26, 0.54, 0.20, 0.16, 'iron'),
        line(0.17, 0.54, 0.09, 0.045, 'iron'),
        rect(0.63, 0.53, 0.17, 0.10, 'wood'),
        line(0.46, 0.44, 0.035, 0.30, 'wood', 22),
        rect(0.39, 0.29, 0.18, 0.075, 'iron'),
        line(0.68, 0.38, 0.24, 0.05, 'paper', -20),
      ]
    case 'greenhouse':
      return [
        rect(0.50, 0.64, 0.78, 0.44, 'wall'),
        rect(0.50, 0.64, 0.68, 0.36, 'paper'),
        tri(0.50, 0.28, 0.86, 0.28, 'wood'),
        line(0.50, 0.30, 0.68, 0.04, 'wood'),
        line(0.50, 0.50, 0.62, 0.03, 'wood'),
        rect(0.50, 0.77, 0.10, 0.36, 'wood'),
        rect(0.50, 0.79, 0.07, 0.30, 'sea'),
        rect(0.50, 0.88, 0.34, 0.06, 'wood'),
        circ(0.38, 0.73, 0.15, 0.13, 'plant'),
        circ(0.62, 0.73, 0.15, 0.13, 'plant'),
        circ(0.60, 0.56, 0.14, 0.11, 'plant'),
      ]
    default:
      // no special shape for this subject: a plain sheet with a few loose
      // crayon studies, never a person-blob pretending to be the thing
      return [
        rect(0.50, 0.52, 0.72, 0.64, 'paper'),
        line(0.36, 0.34, 0.26, 0.055, 'sea', -15),
        circ(0.40, 0.56, 0.22, 0.18, 'plant'),
        tri(0.62, 0.58, 0.24, 0.22, 'glow'),
        line(0.50, 0.76, 0.38, 0.045, 'wood'),
      ]
  }
}

/** The main colour of each subject, the one the rest of its parts stand against. */
export function mainColourOf(look: PaintLook): PaletteKey {
  return MAIN[look] ?? 'glow'
}

const SKY_ALL: PaletteKey[] = ['sky', 'cloth', 'paper', 'glow', 'sea']
const GROUND_ALL: PaletteKey[] = ['plant', 'wall', 'iron', 'wood']

const lightAt = (place: Composition['light'], horizon: number): { x: number; y: number } => {
  switch (place) {
    case 'top-left':
    case 'high':
      return { x: 0.14, y: horizon * 0.18 }
    case 'top-right':
      return { x: 0.86, y: horizon * 0.18 }
    case 'bottom-left':
    case 'low':
      return { x: 0.14, y: horizon * 0.78 }
    default:
      return { x: 0.86, y: horizon * 0.78 }
  }
}

export type Fitted = { comp: Composition; farC: PaletteKey }

/**
 * Keep the picture's real composition choices (light, horizon, sky style,
 * ground style) but pick sky and ground colours that no part of the subject
 * uses. The main colour stays the third colour, so the old three-colour rule
 * still means what it says.
 */
export function fitFrame(choice: Composition, made: Shape[], look: PaintLook, light?: { dark?: boolean }): Fitted {
  const counts = new Map<PaletteKey, number>()
  for (const s of made) counts.set(s.color, (counts.get(s.color) ?? 0) + 1)
  let main = mainColourOf(look)
  if (!main || !counts.has(main)) {
    const ranked = [...counts.entries()]
      .filter(([c]) => c !== 'dark' && c !== 'paper')
      .sort((a, b) => b[1] - a[1])
    main = ranked[0]?.[0] ?? 'glow'
  }
  const used = new Set<PaletteKey>(['glow'])
  for (const s of made) if (s.color !== 'dark') used.add(s.color)
  // at night the sky itself is dark iron, so the title "at night" is true
  const skyPool: PaletteKey[] = light?.dark ? ['iron', ...SKY_ALL] : [...SKY_ALL]
  const safeSky = [...new Set(skyPool)].filter((c) => !used.has(c))
  const safeGround = GROUND_ALL.filter((c) => !used.has(c))
  const preferSky = light?.dark ? 'iron' : (choice.colors[0] ?? 'sky')
  const preferGround = choice.colors[1] ?? 'plant'
  const pick = (prefer: PaletteKey, safe: PaletteKey[], all: PaletteKey[]): PaletteKey => {
    if (safe.includes(prefer)) return prefer
    if (!safe.length) return prefer
    const at = all.indexOf(prefer)
    return safe[(Math.max(0, at) + all.length) % safe.length]
  }
  let skyC = pick(preferSky, safeSky, SKY_ALL)
  let groundC = pick(preferGround, safeGround, GROUND_ALL)
  if (skyC === groundC) {
    const altGround = safeGround.find((c) => c !== skyC)
    if (altGround) groundC = altGround
    else {
      const altSky = safeSky.find((c) => c !== skyC && c !== groundC)
      if (altSky) skyC = altSky
    }
  }
  if (skyC === groundC) {
    /* very rare: fall back to a pair that cannot be the same */
    skyC = 'sky'
    groundC = main === 'plant' ? 'wall' : 'plant'
  }
  const farPool = safeSky.filter((c) => c !== skyC && c !== groundC)
  const preferFar = choice.colors[2] ?? 'cloth'
  const farC =
    farPool.includes(preferFar) ? preferFar : (farPool.find((c) => c !== main) ?? farPool[0] ?? skyC)
  return { comp: { ...choice, colors: [skyC, groundC, main] }, farC }
}

/** The frame: flat sky, one clean horizon, the sun, and the ground. */
export function paintFrame(comp: Composition, rand: () => number, farC: PaletteKey, sunC: PaletteKey = 'glow'): Shape[] {
  const horizon = horizonOf(comp.horizon)
  const [skyC, groundC] = comp.colors
  const flat = (s: Shape): Shape => ({ ...s, outline: false })
  const out: Shape[] = [flat(rect(0.5, horizon / 2, 1.06, horizon + 0.04, skyC))]
  if (comp.sky === 'band') out.push(flat(rect(0.5, horizon * 0.1, 1.06, horizon * 0.16, farC)))
  if (comp.sky === 'clouds') {
    out.push(flat(circ(0.3 + rand() * 0.1, horizon * 0.34, 0.34, 0.1, 'paper')))
    out.push(flat(circ(0.56 + rand() * 0.1, horizon * 0.26, 0.26, 0.08, 'paper')))
  }
  const sun = lightAt(comp.light, horizon)
  out.push(circ(sun.x, sun.y, 0.13, 0.15, sunC))
  out.push(flat(rect(0.5, (1 + horizon) / 2, 1.06, 1 - horizon + 0.04, groundC)))
  // one plain horizon line, the way a child puts the sky and the grass together
  out.push(flat(line(0.5, horizon, 1.08, 0.014, 'dark')))
  if (comp.ground === 'hatched') {
    for (let i = 0; i < 5; i++)
      out.push(flat(line(0.12 + i * 0.19, (1 + horizon) / 2 + 0.12 + (i % 2) * 0.06, 0.12, 0.018, 'dark')))
  }
  if (comp.ground === 'stones') {
    out.push(flat(circ(0.24, (1 + horizon) / 2 + 0.16, 0.08, 0.035, 'dark')))
    out.push(flat(circ(0.66, (1 + horizon) / 2 + 0.22, 0.06, 0.03, 'dark')))
  }
  return out
}

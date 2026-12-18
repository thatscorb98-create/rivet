import type { Drawing, PaletteKey, Shape } from './types'

/**
 * The same picture, as crayon.
 *
 * He writes a list of shapes, and this turns that list into a plan of small
 * wax marks: a scribble that goes back and forth across a shape, colour pressed
 * on in three passes at three angles, a wax edge that wanders and breaks, paper
 * tooth underneath, and his title in hand-drawn capital letters.
 *
 * Everything is a dab — one small disc of wax at a point. Nothing here knows
 * about a screen or a file: both the page and the PNG renderer walk the same
 * dab list, so what he sees and what the critic judges are one picture.
 */

export type Dab = {
  /** pixel position */
  x: number
  y: number
  /** radius in pixels */
  r: number
  color: PaletteKey
  /** 0 to 1 */
  a: number
}

export type CrayonPicture = {
  w: number
  h: number
  /** the paper, before anything is drawn on it */
  paper: [number, number, number]
  dabs: Dab[]
}

/**
 * How many marks one picture may spend.
 *
 * A phone draws this list twice (the wall in the yard and the opened picture),
 * so it is capped. The number is chosen so a full picture still reads as wax on
 * paper: at 640 by 480 each mark covers about fifteen pixels and the passes
 * overlap.
 */
const MAX_DABS = 18_000
/** edges and words are drawn last and are never pushed out by a big fill */
const EDGE_SHARE = 2_600
const WORD_SHARE = 2_400

/** a small, repeatable random: the same picture draws the same way every time */
const rng = (seedText: string) => {
  let h = 2166136261
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i)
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

type Pt = { x: number; y: number }

/** the corners of one shape, in pixels, going round it once */
const corners = (s: Shape, w: number, h: number): Pt[] => {
  const cx = s.x * w
  const cy = s.y * h
  const sw = Math.max(4, s.w * w)
  const sh = Math.max(4, s.h * h)
  let pts: Pt[]
  if (s.k === 'circ') {
    pts = []
    const steps = 24
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2
      pts.push({ x: cx + Math.cos(t) * (sw / 2), y: cy + Math.sin(t) * (sh / 2) })
    }
  } else if (s.k === 'tri') {
    pts = [
      { x: cx, y: cy - sh / 2 },
      { x: cx + sw / 2, y: cy + sh / 2 },
      { x: cx - sw / 2, y: cy + sh / 2 },
    ]
  } else if (s.k === 'line' && sh > sw) {
    // a reed, a leg or a rail: the stated width is the thickness of the mark,
    // not a box to shrink again. A child's crayon line has real weight.
    const ww = Math.max(4, sw)
    pts = [
      { x: cx - ww / 2, y: cy - sh / 2 },
      { x: cx + ww / 2, y: cy - sh / 2 },
      { x: cx + ww / 2, y: cy + sh / 2 },
      { x: cx - ww / 2, y: cy + sh / 2 },
    ]
  } else {
    const hh = s.k === 'line' ? Math.max(4, sh) : sh
    pts = [
      { x: cx - sw / 2, y: cy - hh / 2 },
      { x: cx + sw / 2, y: cy - hh / 2 },
      { x: cx + sw / 2, y: cy + hh / 2 },
      { x: cx - sw / 2, y: cy + hh / 2 },
    ]
  }
  if (!s.rot) return pts
  const a = (s.rot * Math.PI) / 180
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  return pts.map((p) => {
    const dx = p.x - cx
    const dy = p.y - cy
    return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos }
  })
}

const inside = (poly: Pt[], x: number, y: number): boolean => {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1e-6) + a.x) hit = !hit
  }
  return hit
}

const bounds = (poly: Pt[]): { minX: number; minY: number; maxX: number; maxY: number; cx: number; cy: number } => {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of poly) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return { minX, minY, maxX, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 }
}

/** a budget that every pass draws down, so one picture can never run away */
type Spend = { left: number }

/** one dab, if there is room for it */
const dab = (
  out: Dab[],
  spend: Spend,
  x: number,
  y: number,
  r: number,
  color: PaletteKey,
  a: number,
): void => {
  if (spend.left <= 0) return
  spend.left -= 1
  out.push({ x, y, r, color, a })
}

/**
 * Colour pressed on by going back and forth.
 *
 * One pass walks a line across the shape and lays wax wherever the line is
 * inside the polygon, so the marks join into a stroke and not into dots. Three
 * passes at three angles overlap, which is what makes it read as crayon rather
 * than paint. The wax lifts and skips now and then, the way a real hand does.
 */
const scribble = (
  poly: Pt[],
  color: PaletteKey,
  out: Dab[],
  spend: Spend,
  rand: () => number,
  passes: { angle: number; gap: number; alpha: number }[],
  solid = false,
): void => {
  const b = bounds(poly)
  const span = Math.hypot(b.maxX - b.minX, b.maxY - b.minY) / 2 + 2
  // A whole shape is always covered. The marks a tight scribble would need is
  // read from the paper the shape really covers, not from its bounding box, so
  // a thin post is not mistaken for a small field. When there is not enough wax
  // in the box, the strokes get wider apart instead of stopping halfway: a big
  // sky is a loose scribble, not a half-filled box.
  const cover = area(poly)
  let wanted = 0
  for (const pass of passes) wanted += cover / (pass.gap * 1.5)
  const widen = wanted > spend.left ? Math.min(4, Math.sqrt(wanted / Math.max(1, spend.left))) : 1
  for (const pass of passes) {
    const gap = pass.gap * widen
    const along = 1.5 * widen
    const dx = Math.cos(pass.angle)
    const dy = Math.sin(pass.angle)
    const nx = -dy
    const ny = dx
    // the cross gap is the width of the band of wax a stroke lays down
    for (let off = -span; off <= span; off += gap) {
      const ox = b.cx + nx * off
      const oy = b.cy + ny * off
      const jitter = (rand() - 0.5) * gap * 0.35
      let lifting = !solid && rand() < 0.18
      let liftFor = 3 + Math.floor(rand() * 9)
      for (let t = -span; t <= span; t += along) {
        const x = ox + dx * t + nx * jitter
        const y = oy + dy * t + ny * jitter
        if (liftFor <= 0) {
          lifting = !solid && rand() < 0.14
          liftFor = 3 + Math.floor(rand() * 9)
        } else {
          liftFor -= 1
        }
        if (lifting) continue
        if (!inside(poly, x, y)) continue
        const strength = solid ? Math.min(1, pass.alpha * 1.7) : pass.alpha
        dab(out, spend, x, y, (1.5 + rand() * 1.9) * (1 + (widen - 1) * 0.45), color, strength * (0.7 + rand() * 0.45))
      }
    }
  }
}

/** the wax line on the edge: it wanders, thins at the tips, and skips now and then */
const edge = (a: Pt, b: Pt, width: number, out: Dab[], spend: Spend, color: PaletteKey, rand: () => number): void => {
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  const steps = Math.max(2, Math.round(len / 1.6))
  const nx = -(b.y - a.y) / (len || 1)
  const ny = (b.x - a.x) / (len || 1)
  const wobble = 0.5 + len * 0.004
  let phase = rand() * Math.PI * 2
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    if (rand() < 0.09) continue // a break in the wax
    phase += 0.55
    const off = Math.sin(phase) * wobble * (0.4 + rand() * 0.6)
    const tip = Math.min(t, 1 - t) * 2
    const r = width * (0.45 + 0.55 * Math.min(1, tip * 1.6)) * (0.85 + rand() * 0.3)
    dab(out, spend, a.x + (b.x - a.x) * t + nx * off, a.y + (b.y - a.y) * t + ny * off, r, color, 0.6 + rand() * 0.32)
  }
}

/** the paper: off white, with a faint tooth and a few fibres */
const paperDabs = (w: number, h: number, out: Dab[], rand: () => number): void => {
  const count = Math.min(2400, Math.round((w * h) / 240))
  for (let i = 0; i < count; i++) {
    out.push({
      x: rand() * w,
      y: rand() * h,
      r: 0.6 + rand() * 1.2,
      color: rand() < 0.5 ? 'paper' : 'cloth',
      a: rand() < 0.5 ? 0.1 + rand() * 0.13 : 0.05 + rand() * 0.08,
    })
  }
}

/* ------------------------------------------------------------ his words ---- */

/**
 * Capitals, five wide and seven tall, one bit a dot.
 *
 * Drawn as a cluster of wax marks on the grid, so the title is the same wax as
 * the picture and the PNG renderer gets it too. Nothing here knows a font.
 */
const GLYPHS: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x1f],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  '2': [0x0e, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1f],
  '3': [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  '5': [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  '6': [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  '7': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  ' ': [0, 0, 0, 0, 0, 0, 0],
  '.': [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ',': [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  '-': [0, 0, 0, 0x1f, 0, 0, 0],
  "'": [0x04, 0x04, 0, 0, 0, 0, 0],
  '!': [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  '?': [0x0e, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
}

/**
 * His name on the picture, in wax capitals, small, in the corner.
 *
 * The words used to be a full-width row across the bottom of every picture: a
 * letter band where the ground should be, on nearly every one. He signs a picture
 * now and then, and the name is small and in one corner, so the picture is the
 * picture and the words are only his mark on it.
 */
const signs = (title: string, w: number, h: number, out: Dab[], spend: Spend, rand: () => number): void => {
  // the smallest a letter may be is two cells, so the name is cut to what fits
  // in a quarter of the paper at that size: a corner mark, not a row of words
  const room = Math.max(4, Math.floor((w * 0.28) / (6 * 2)))
  const text = title
    .toUpperCase()
    .replace(/[^A-Z0-9 .,'!?-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, room)
  if (!text) return
  const fit = Math.floor((w * 0.28) / (text.length * 6))
  const cell = Math.max(2, Math.min(4, Math.min(fit, Math.floor(h * 0.04))))
  if (cell < 2) return
  const textW = text.length * 6 * cell
  const x0 = w - textW - cell * 4
  const y0 = h - 7 * cell - cell * 3
  const r = cell * 0.68
  for (let i = 0; i < text.length; i++) {
    const g = GLYPHS[text[i]] ?? GLYPHS['?']
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if ((g[row] & (0x10 >> col)) === 0) continue
        const x = x0 + (i * 6 + col) * cell + cell / 2
        const y = y0 + row * cell + cell / 2
        // two marks a dot, offset, so the letter looks pressed by hand
        dab(out, spend, x + (rand() - 0.5) * cell * 0.3, y + (rand() - 0.5) * cell * 0.3, r, 'dark', 0.72 + rand() * 0.24)
        dab(out, spend, x + (rand() - 0.5) * cell * 0.6, y + (rand() - 0.5) * cell * 0.6, r * 0.8, 'dark', 0.5 + rand() * 0.3)
      }
    }
  }
}

/** how much paper a shape covers, so the wax can be shared by area */
const area = (poly: Pt[]): number => {
  let sum = 0
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    sum += (poly[j].x + poly[i].x) * (poly[j].y - poly[i].y)
  }
  return Math.abs(sum / 2)
}

/** three passes at three angles: the colour is rubbed in, not poured on */
const PASSES: { angle: number; gap: number; alpha: number }[][] = [
  [
    { angle: 0.35, gap: 2.6, alpha: 0.5 },
    { angle: 1.15, gap: 3.4, alpha: 0.34 },
  ],
  [
    { angle: 0.9, gap: 2.4, alpha: 0.52 },
    { angle: 2.0, gap: 3.2, alpha: 0.3 },
  ],
  [
    { angle: 2.4, gap: 2.5, alpha: 0.5 },
    { angle: 0.2, gap: 3.4, alpha: 0.32 },
  ],
]

/**
 * The passes for the thing he painted.
 *
 * The sky and the ground are rubbed in light, the way a background is. The thing
 * in the middle is not: it is the picture, and a duck has to read as a duck at
 * phone size. These passes are close together and strong, so its colour is laid
 * down as colour and not as a ghost of it.
 */
const HERO_PASSES: { angle: number; gap: number; alpha: number }[][] = [
  [
    { angle: 0.45, gap: 1.8, alpha: 0.86 },
    { angle: 1.6, gap: 2.2, alpha: 0.62 },
  ],
  [
    { angle: 1.1, gap: 1.7, alpha: 0.88 },
    { angle: 2.3, gap: 2.3, alpha: 0.6 },
  ],
]

export function crayonPicture(drawing: Drawing, w: number, h: number): CrayonPicture {
  const rand = rng(`${drawing.title}|${drawing.shapes.length}`)
  const fills: Dab[] = []
  const marks: Dab[] = []
  const text: Dab[] = []

  // edges and words get their room first, so a big shape cannot push them out.
  // A whole-page drawing (sky or water) has no ground edges, so its fill may
  // use the mark budget that edges would otherwise keep.
  const fullBleed = drawing.shapes.length > 0 && drawing.shapes.every((s) => s.outline === false)
  const edgeRoom = fullBleed ? 200 : EDGE_SHARE
  const spendMarks: Spend = { left: edgeRoom }
  const spendText: Spend = { left: WORD_SHARE }
  const wordRoom = fullBleed ? (drawing.sign ? WORD_SHARE : 0) : WORD_SHARE
  const maxDabs = fullBleed ? 32_000 : MAX_DABS
  const fillRoom = Math.max(2_000, maxDabs - edgeRoom - wordRoom)

  const polys = drawing.shapes.map((s) => corners(s, w, h))
  const areas = polys.map(area)
  const all = areas.reduce((n, a) => n + a, 0) || 1

  // the colour of every shape, in its own three passes. Each shape gets wax in
  // proportion to the paper it covers, so a big sky cannot take the marks that
  // a small head still needs
  // Each shape is coloured and then edged, in the order it was drawn: a head
  // drawn over a body covers the body's hidden line instead of every outline
  // being stamped on top of every fill like a pile of separate blocks.
  drawing.shapes.forEach((s, i) => {
    const hero = drawing.hero ? i >= drawing.hero.from && i <= drawing.hero.to : false
    // the thing he painted gets a floor of wax of its own, so a big sky can
    // never leave it thin, and its passes are the strong ones
    const share = Math.max(hero ? 1_400 : 500, Math.round((fillRoom * areas[i]) / all))
    const passes = hero ? HERO_PASSES[i % HERO_PASSES.length] : PASSES[i % PASSES.length]
    scribble(polys[i], s.color, fills, { left: share }, rand, passes, fullBleed)
    if (s.outline === false) return
    const poly = polys[i]
    const line = 2.2 + rand() * 0.9
    for (let k = 0; k < poly.length; k++) {
      edge(poly[k], poly[(k + 1) % poly.length], line, marks, spendMarks, 'dark', rand)
    }
  })

  // the words are rare now: a picture is signed only when its composition says
  // so, and then in one corner
  if (drawing.sign) signs(drawing.title, w, h, text, spendText, rand)

  const dabs: Dab[] = []
  paperDabs(w, h, dabs, rand)
  dabs.push(...fills, ...marks, ...text)
  return { w, h, paper: [236, 231, 219], dabs }
}

/** how a picture reads at a glance, for his own drawing rules */
export const crayonWords = (drawing: Drawing): string => {
  const kinds = new Set(drawing.shapes.map((s) => s.k))
  return `${drawing.shapes.length} shapes (${[...kinds].join(', ')}), drawn in crayon on paper`
}

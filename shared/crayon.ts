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
const MAX_DABS = 44_000
/** edges and words are drawn last and are never pushed out by a big fill */
const EDGE_SHARE = 7_000
const WORD_SHARE = 5_000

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

/** round the corners of a polygon like a hand that cannot draw a sharp corner */
const roundPoly = (pts: Pt[], radius: number, rand: () => number): Pt[] => {
  if (pts.length < 3 || radius < 0.5) return pts
  const out: Pt[] = []
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const p = pts[i]
    const prev = pts[(i - 1 + n) % n]
    const next = pts[(i + 1) % n]
    const d1 = Math.hypot(prev.x - p.x, prev.y - p.y) || 1
    const d2 = Math.hypot(next.x - p.x, next.y - p.y) || 1
    const r = Math.min(radius, d1 * 0.3, d2 * 0.3)
    const a = { x: p.x + ((prev.x - p.x) / d1) * r, y: p.y + ((prev.y - p.y) / d1) * r }
    const b = { x: p.x + ((next.x - p.x) / d2) * r, y: p.y + ((next.y - p.y) / d2) * r }
    const steps = 4
    for (let k = 0; k <= steps; k++) {
      const t = k / steps
      const u = 1 - t
      const x = u * u * a.x + 2 * u * t * p.x + t * t * b.x
      const y = u * u * a.y + 2 * u * t * p.y + t * t * b.y
      out.push({ x: x + (rand() - 0.5) * 3.4, y: y + (rand() - 0.5) * 3.4 })
    }
  }
  return out
}

/** the corners of one shape, in pixels, going round it once, as a hand would draw it */
const corners = (s: Shape, w: number, h: number, rand: () => number = Math.random): Pt[] => {
  const cx = s.x * w
  const cy = s.y * h
  const sw = Math.max(4, s.w * w)
  const sh = Math.max(4, s.h * h)
  let pts: Pt[]
  if (s.k === 'circ') {
    pts = []
    const steps = 36
    const ph = rand() * Math.PI * 2
    const ph2 = rand() * Math.PI * 2
    // a circle drawn by hand is never a perfect ring: it bulges and flattens
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2
      const wob = 1 + 0.045 * Math.sin(t * 3 + ph) + 0.025 * Math.sin(t * 5 + ph2)
      const stretch = 1 + 0.03 * Math.sin(t * 2 + ph2)
      pts.push({ x: cx + Math.cos(t) * (sw / 2) * wob * stretch, y: cy + Math.sin(t) * (sh / 2) * wob })
    }
  } else if (s.k === 'cloud') {
    // one cloud: a wide flat base line with two or three round puffs on top,
    // traced as one silhouette so it gets one outline, never a ring per puff.
    const puffs = Math.max(2, Math.min(3, Math.floor(Number(s.puffs ?? 3))))
    const bottom = cy + sh * 0.38
    const baseL = cx - sw * 0.46
    const baseR = cx + sw * 0.46
    const baseTop = bottom - sh * 0.20
    const circles: { x: number; y: number; r: number }[] = []
    if (puffs === 3) {
      const r = sh * 0.30
      circles.push({ x: cx - sw * 0.30, y: bottom - sh * 0.30, r })
      circles.push({ x: cx, y: bottom - sh * 0.52, r: sh * 0.40 })
      circles.push({ x: cx + sw * 0.30, y: bottom - sh * 0.30, r })
    } else {
      circles.push({ x: cx - sw * 0.20, y: bottom - sh * 0.32, r: sh * 0.34 })
      circles.push({ x: cx + sw * 0.22, y: bottom - sh * 0.34, r: sh * 0.32 })
    }
    const insideCloud = (x: number, y: number): boolean => {
      if (x >= baseL && x <= baseR && y >= baseTop && y <= bottom) return true
      return circles.some((c) => (x - c.x) ** 2 + (y - c.y) ** 2 <= c.r * c.r)
    }
    // Walk rays out from the cloud middle to its real edge: the puffs stay
    // round and the dips between them show.
    const center = { x: cx, y: bottom - sh * 0.16 }
    const maxR = Math.hypot(sw * 0.55, sh * 0.65)
    pts = []
    const steps = 96
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2
      let far: Pt | null = null
      for (let r = 0; r <= maxR; r += Math.max(1.2, sh * 0.012)) {
        const x = center.x + Math.cos(a) * r
        const y = center.y + Math.sin(a) * r
        if (insideCloud(x, y)) far = { x, y }
      }
      if (far) pts.push(far)
    }
    if (pts.length < 6) pts = [
      { x: baseL, y: bottom }, { x: baseR, y: bottom },
      { x: cx, y: bottom - sh * 0.5 },
    ]
  } else if (s.k === 'tri') {
    const j = Math.min(sw, sh) * 0.025
    pts = [
      { x: cx + (rand() - 0.5) * j, y: cy - sh / 2 + (rand() - 0.5) * j },
      { x: cx + sw / 2 + (rand() - 0.5) * j, y: cy + sh / 2 + (rand() - 0.5) * j },
      { x: cx - sw / 2 + (rand() - 0.5) * j, y: cy + sh / 2 + (rand() - 0.5) * j },
    ]
  } else if (s.k === 'line' && s.curve) {
    // one soft curved leg: the centre bows gently and the shape widens near
    // the bottom into a paw, so the fill and the one dark edge make one mark
    const steps = 10
    const bend = Math.max(-1.5, Math.min(1.5, s.curve))
    const left: Pt[] = []
    const right: Pt[] = []
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const mid = cx + bend * sw * 0.24 * Math.sin(Math.PI * t)
      const paw = Math.exp(-(((t - 0.86) / 0.17) ** 2))
      const half = sw * (0.15 + 0.16 * t + 0.1 * paw)
      const y = cy - sh / 2 + t * sh
      left.push({ x: mid - half, y })
      right.push({ x: mid + half, y })
    }
    pts = [...left, ...right.reverse()]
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
    const j = Math.min(sw, hh) * 0.02
    pts = [
      { x: cx - sw / 2 + (rand() - 0.5) * j, y: cy - hh / 2 + (rand() - 0.5) * j },
      { x: cx + sw / 2 + (rand() - 0.5) * j, y: cy - hh / 2 + (rand() - 0.5) * j },
      { x: cx + sw / 2 + (rand() - 0.5) * j, y: cy + hh / 2 + (rand() - 0.5) * j },
      { x: cx - sw / 2 + (rand() - 0.5) * j, y: cy + hh / 2 + (rand() - 0.5) * j },
    ]
  }
  if (s.rot) {
    const a = (s.rot * Math.PI) / 180
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    pts = pts.map((p) => {
      const dx = p.x - cx
      const dy = p.y - cy
      return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos }
    })
  }
  // thick shapes get soft, uneven corners; thin lines and cloud silhouettes keep their shape
  const round = s.k === 'line' ? (s.curve ? Math.min(9, Math.min(sw, sh) * 0.14) : 0) : s.k === 'cloud' ? 0 : Math.min(24, Math.min(sw, sh) * 0.24)
  return round > 0 ? roundPoly(pts, round, rand) : pts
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
 * One flat bold fill.
 *
 * The old fill laid three pale passes with gaps and lifted the wax, so every
 * shape showed white paper as a hatch. A Pino picture puts one strong flat colour
 * inside each shape. Here a single dense pass lays big overlapping dabs inside
 * the polygon at one angle; the edge stays scalloped like wax, the middle is
 * solid, and the colour is the colour.
 */
const scribble = (
  poly: Pt[],
  color: PaletteKey,
  out: Dab[],
  spend: Spend,
  rand: () => number,
  passes: { angle: number; gap: number; alpha: number }[],
  _solid = false,
): void => {
  const b = bounds(poly)
  const span = Math.hypot(b.maxX - b.minX, b.maxY - b.minY) / 2 + 4
  const cover = area(poly)
  const gap = 4.9
  const along = 4.0
  const wanted = cover / (gap * along)
  const widen = wanted > spend.left ? Math.min(2.6, Math.sqrt(wanted / Math.max(1, spend.left))) : 1
  const g = gap * widen
  const a = along * widen
  const rad = 4.6 * (1 + (widen - 1) * 0.5)
  const angle = passes[0]?.angle ?? 0.4
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  const nx = -dy
  const ny = dx
  for (let off = -span; off <= span; off += g) {
    const ox = b.cx + nx * off
    const oy = b.cy + ny * off
    const jitter = (rand() - 0.5) * g * 0.25
    for (let t = -span; t <= span; t += a) {
      const x = ox + dx * t + nx * jitter + (rand() - 0.5) * 1.2
      const y = oy + dy * t + ny * jitter + (rand() - 0.5) * 1.2
      if (!inside(poly, x, y)) continue
      dab(out, spend, x, y, rad * (0.88 + rand() * 0.24), color, 0.93 + rand() * 0.07)
    }
  }
}

/**
 * The wax outline: thick, dark, and drawn by a hand that wanders.
 *
 * A child does not rule a line along a ruler. The stroke bows to one side and
 * back, swells a little, and meets its neighbours at a slightly crooked corner.
 */
const edge = (a: Pt, b: Pt, width: number, out: Dab[], spend: Spend, color: PaletteKey, rand: () => number): void => {
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  const steps = Math.max(3, Math.round(len / 2.1))
  const nx = -(b.y - a.y) / (len || 1)
  const ny = (b.x - a.x) / (len || 1)
  const wobble = Math.min(12, 3.4 + len * 0.017)
  const phase = rand() * Math.PI * 2
  const freq = 0.02 + rand() * 0.02
  const bow = (rand() - 0.5) * wobble * 1.15
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const arc = Math.sin(Math.PI * t)
    const off = bow * arc + (Math.sin(phase + t * len * freq) + 0.35 * Math.sin(phase * 1.7 + t * len * freq * 2.3)) * wobble * arc * 0.65
    const r = width * 0.5 * (0.84 + rand() * 0.32)
    dab(
      out,
      spend,
      a.x + (b.x - a.x) * t + nx * off + (rand() - 0.5) * 1.2,
      a.y + (b.y - a.y) * t + ny * off + (rand() - 0.5) * 1.2,
      r,
      color,
      0.94 + rand() * 0.06,
    )
  }
}

/** the paper: off white, with a faint tooth and a few fibres */
const paperDabs = (w: number, h: number, out: Dab[], rand: () => number): void => {
  const count = Math.min(2400, Math.round((w * h) / 260))
  for (let i = 0; i < count; i++) {
    out.push({
      x: rand() * w,
      y: rand() * h,
      r: 0.8 + rand() * 1.6,
      color: rand() < 0.6 ? 'paper' : 'dark',
      a: rand() < 0.5 ? 0.05 + rand() * 0.08 : 0.035 + rand() * 0.05,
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
/**
 * The title of a sign, written small in dark wax on the sign itself.
 *
 * Only a sign subject carries words. The letters sit inside the board's paper
 * shape, not in a band across the bottom of the picture.
 */
const signOnThing = (
  title: string,
  shapes: Shape[],
  w: number,
  h: number,
  out: Dab[],
  spend: Spend,
  rand: () => number,
): void => {
  // find the biggest paper shape on the board: the paper the notice is written on
  let board: Shape | null = null
  let bestArea = 0
  for (const s of shapes) {
    if (s.color !== 'paper' || s.outline === false) continue
    const a = s.w * s.h
    if (a > bestArea) {
      board = s
      bestArea = a
    }
  }
  if (!board) return
  const text = title
    .toUpperCase()
    .replace(/[^A-Z0-9 .,'!?-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 14)
  if (!text) return
  const bx = board.x * w
  const by = board.y * h
  const bw = board.w * w
  const bh = board.h * h
  const fit = (bw * 0.78) / (text.length * 6)
  const cell = Math.max(1.35, Math.min(4.2, Math.min(fit, (bh * 0.5) / 7)))
  const textW = text.length * 6 * cell
  const x0 = bx - textW / 2
  const y0 = by - (7 * cell) / 2
  const r = Math.max(1.2, cell * 0.62)
  for (let i = 0; i < text.length; i++) {
    const g = GLYPHS[text[i]] ?? GLYPHS['?']
    const tilt = (rand() - 0.5) * cell * 0.6
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if ((g[row] & (0x10 >> col)) === 0) continue
        const x = x0 + (i * 6 + col) * cell + cell / 2 + (rand() - 0.5) * cell * 0.4
        const y = y0 + row * cell + cell / 2 + tilt + (rand() - 0.5) * cell * 0.4
        // keep every mark inside the paper notice
        if (Math.abs(x - bx) > bw / 2 - 1 || Math.abs(y - by) > bh / 2 - 1) continue
        dab(out, spend, x, y, r, 'dark', 0.84 + rand() * 0.16)
        dab(out, spend, x + (rand() - 0.5) * cell * 0.45, y + (rand() - 0.5) * cell * 0.45, r * 0.8, 'dark', 0.68 + rand() * 0.22)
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
  const signOn = Boolean(drawing.sign && drawing.signThing)
  const wordRoom = signOn ? WORD_SHARE : 0
  const maxDabs = fullBleed ? 58_000 : MAX_DABS
  const fillRoom = Math.max(6_000, maxDabs - edgeRoom - wordRoom)
  // the whole sheet is the picture: no title strip steals the bottom of it
  const artH = h

  const polys = drawing.shapes.map((s) => corners(s, w, artH, rand))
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
    if (s.k === 'cloud' && s.topColor) {
      // a lighter top edge inside the cloud, so the cloud sits in the blue
      const high = corners({ ...s, k: 'cloud', x: s.x, y: s.y - s.h * 0.15, w: s.w * 0.78, h: s.h * 0.58, outline: false }, w, artH, rand)
      scribble(high, s.topColor, fills, { left: Math.max(500, Math.round(share * 0.5)) }, rand, passes, fullBleed)
    }
    if (s.outline === false) return
    const poly = polys[i]
    // one wobbly wax edge around the whole shape, in navy for a cloud
    const line = 7.8 + rand() * 2.4
    // a soft curved leg is tucked under the body: its dark edge goes into the
    // fill layer before the body fill, so the body fill hides the leg top
    const edgeOut = s.k === 'line' && s.curve ? fills : marks
    for (let k = 0; k < poly.length; k++) {
      edge(poly[k], poly[(k + 1) % poly.length], line, edgeOut, spendMarks, s.outlineColor ?? 'dark', rand)
    }
  })

  // words only on a sign subject, small and written on the thing itself
  if (signOn) signOnThing(drawing.title, drawing.shapes, w, h, text, spendText, rand)

  const dabs: Dab[] = []
  paperDabs(w, h, dabs, rand)
  dabs.push(...fills, ...marks, ...text)
  // a warm grey card, the same grey Pino draws on, not cream paper
  return { w, h, paper: [186, 182, 172], dabs }
}

/** how a picture reads at a glance, for his own drawing rules */
export const crayonWords = (drawing: Drawing): string => {
  const kinds = new Set(drawing.shapes.map((s) => s.k))
  return `${drawing.shapes.length} shapes (${[...kinds].join(', ')}), drawn in crayon on paper`
}

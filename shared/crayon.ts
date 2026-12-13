import type { Drawing, PaletteKey, Shape } from './types'

/**
 * The same picture, as crayon.
 *
 * He writes a list of shapes, and this turns that list into a plan of small
 * wax dabs: a path that wanders, a line that thins and breaks, colour pressed
 * on in two passes, and a bold outline laid down underneath. Nothing here knows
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
  if (s.k === 'circ') {
    const pts: Pt[] = []
    const steps = 22
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2
      pts.push({ x: cx + Math.cos(t) * (sw / 2), y: cy + Math.sin(t) * (sh / 2) })
    }
    return pts
  }
  if (s.k === 'tri') {
    return [
      { x: cx, y: cy - sh / 2 },
      { x: cx + sw / 2, y: cy + sh / 2 },
      { x: cx - sw / 2, y: cy + sh / 2 },
    ]
  }
  // a rect, and a line drawn as a thin one along its longer side: a fence post
  // and a reed are tall, so their line runs up the picture, not across it
  if (s.k === 'line' && sh > sw) {
    const ww = Math.max(3, sw * 0.18)
    return [
      { x: cx - ww / 2, y: cy - sh / 2 },
      { x: cx + ww / 2, y: cy - sh / 2 },
      { x: cx + ww / 2, y: cy + sh / 2 },
      { x: cx - ww / 2, y: cy + sh / 2 },
    ]
  }
  const hh = s.k === 'line' ? Math.max(3, sh * 0.18) : sh
  return [
    { x: cx - sw / 2, y: cy - hh / 2 },
    { x: cx + sw / 2, y: cy - hh / 2 },
    { x: cx + sw / 2, y: cy + hh / 2 },
    { x: cx - sw / 2, y: cy + hh / 2 },
  ]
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

/** the wax line: it wanders a little, thins at the tips, and skips now and then */
const edge = (a: Pt, b: Pt, width: number, out: Dab[], color: PaletteKey, rand: () => number) => {
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  const steps = Math.max(2, Math.round(len / 2.2))
  const nx = -(b.y - a.y) / (len || 1)
  const ny = (b.x - a.x) / (len || 1)
  const wobble = 0.6 + len * 0.004
  let phase = rand() * Math.PI * 2
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    if (rand() < 0.1) continue // a break in the wax
    phase += 0.55
    const off = Math.sin(phase) * wobble * (0.4 + rand() * 0.6)
    const tip = Math.min(t, 1 - t) * 2
    const r = width * (0.45 + 0.55 * Math.min(1, tip * 1.6)) * (0.85 + rand() * 0.3)
    out.push({
      x: a.x + (b.x - a.x) * t + nx * off,
      y: a.y + (b.y - a.y) * t + ny * off,
      r,
      color,
      a: 0.65 + rand() * 0.3,
    })
  }
}

/** colour pressed on: two passes, slightly offset, so it looks rubbed in */
const fill = (poly: Pt[], color: PaletteKey, out: Dab[], rand: () => number, step = 2.7) => {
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
  for (let pass = 0; pass < 2; pass++) {
    const ox = (rand() - 0.5) * 2.2
    const oy = (rand() - 0.5) * 2.2
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y += step) {
      for (let x = Math.floor(minX); x <= Math.ceil(maxX); x += step * 0.82) {
        const px = x + (rand() - 0.5) * step * 0.7 + ox
        const py = y + (rand() - 0.5) * step * 0.7 + oy
        if (!inside(poly, px, py)) continue
        out.push({ x: px, y: py, r: 1.5 + rand() * 1.3, color, a: pass === 0 ? 0.55 + rand() * 0.25 : 0.3 + rand() * 0.3 })
      }
    }
  }
}

/** the paper: off white, with a faint tooth */
const paperDabs = (w: number, h: number, out: Dab[], rand: () => number) => {
  const count = Math.round((w * h) / 260)
  for (let i = 0; i < count; i++) {
    out.push({
      x: rand() * w,
      y: rand() * h,
      r: 0.6 + rand() * 1.1,
      color: rand() < 0.5 ? 'paper' : 'cloth',
      a: rand() < 0.5 ? 0.12 + rand() * 0.14 : 0.06 + rand() * 0.09,
    })
  }
}

export function crayonPicture(drawing: Drawing, w: number, h: number): CrayonPicture {
  const rand = rng(`${drawing.title}|${drawing.shapes.length}`)
  const dabs: Dab[] = []
  paperDabs(w, h, dabs, rand)

  for (const s of drawing.shapes) {
    const poly = corners(s, w, h)
    // the colour first, then the outline on top, so the line is the last thing on
    fill(poly, s.color, dabs, rand)
    const line = 1.7 + rand() * 0.7
    for (let i = 0; i < poly.length; i++) {
      edge(poly[i], poly[(i + 1) % poly.length], line, dabs, 'dark', rand)
    }
  }

  return { w, h, paper: [236, 231, 219], dabs }
}

/** how a picture reads at a glance, for his own drawing rules */
export const crayonWords = (drawing: Drawing): string => {
  const kinds = new Set(drawing.shapes.map((s) => s.k))
  return `${drawing.shapes.length} shapes (${[...kinds].join(', ')}), drawn in crayon on paper`
}

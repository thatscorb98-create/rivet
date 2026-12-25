import type { Drawing, PaletteKey } from './types'
import { crayonPicture } from './crayon'

/**
 * The picture as pixels, the same way the page shows it.
 *
 * The page renders one plan at 900 x 700 and scales it onto the canvas with
 * cover. This walks the same plan and lays every wax dab onto an RGBA raster
 * at the target size, so the PNG the judge sees and the checks that look at a
 * 390-wide canvas are looking at the same marks a person sees on the page.
 */

export const PAGE_W = 900
export const PAGE_H = 700

export const PAL_RGB: Record<PaletteKey, [number, number, number]> = {
  wall: [168, 164, 154],
  wood: [176, 108, 52],
  dark: [30, 27, 25],
  iron: [54, 70, 92],
  glow: [246, 184, 54],
  plant: [70, 152, 78],
  cloth: [214, 76, 92],
  sky: [84, 170, 214],
  sea: [44, 112, 182],
  paper: [244, 238, 220],
  snow: [252, 250, 245],
}

export type Raster = {
  w: number
  h: number
  /** RGBA, four bytes to a pixel, row by row */
  data: Uint8Array
}

export function rasterize(drawing: Drawing, w: number, h: number): Raster {
  const plan = crayonPicture(drawing, PAGE_W, PAGE_H)
  const data = new Uint8Array(w * h * 4)
  const [pr, pg, pb] = plan.paper
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = pr
    data[i * 4 + 1] = pg
    data[i * 4 + 2] = pb
    data[i * 4 + 3] = 255
  }
  const scale = Math.max(w / PAGE_W, h / PAGE_H)
  const dx = (w - PAGE_W * scale) / 2
  const dy = (h - PAGE_H * scale) / 2
  const mix = (x: number, y: number, rgb: [number, number, number], a: number): void => {
    const xi = Math.round(x)
    const yi = Math.round(y)
    if (xi < 0 || yi < 0 || xi >= w || yi >= h) return
    const i = (yi * w + xi) * 4
    const t = Math.max(0, Math.min(1, a))
    data[i] = Math.round(data[i] + (rgb[0] - data[i]) * t)
    data[i + 1] = Math.round(data[i + 1] + (rgb[1] - data[i + 1]) * t)
    data[i + 2] = Math.round(data[i + 2] + (rgb[2] - data[i + 2]) * t)
    data[i + 3] = 255
  }
  for (const d of plan.dabs) {
    const rgb = PAL_RGB[d.color] ?? PAL_RGB.wall
    const r = Math.max(0.55, d.r * scale)
    const cx = d.x * scale + dx
    const cy = d.y * scale + dy
    const span = Math.ceil(r)
    for (let yy = -span; yy <= span; yy++) {
      for (let xx = -span; xx <= span; xx++) {
        const dist = Math.hypot(xx, yy)
        if (dist > r) continue
        const edge = 1 - Math.max(0, (dist - (r - 0.7)) / 0.7)
        mix(cx + xx, cy + yy, rgb, d.a * Math.min(1, edge))
      }
    }
  }
  return { w, h, data }
}

/** The closest palette colour to one pixel, for a reader that looks at the canvas. */
export function nearestColour(r: number, g: number, b: number): PaletteKey {
  let best: PaletteKey = 'paper'
  let low = Infinity
  for (const [key, rgb] of Object.entries(PAL_RGB) as [PaletteKey, [number, number, number]][]) {
    const d = (r - rgb[0]) ** 2 + (g - rgb[1]) ** 2 + (b - rgb[2]) ** 2
    if (d < low) {
      low = d
      best = key
    }
  }
  return best
}

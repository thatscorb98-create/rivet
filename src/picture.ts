import type { Drawing, PaletteKey } from '../shared/types'
import { crayonPicture } from '../shared/crayon'

/**
 * One picture, at every size.
 *
 * A 96 x 72 thumbnail and a 640 x 480 opened view used to be two different
 * paintings, because the crayon engine was given whatever size the canvas had:
 * the marks are fixed in pixels, so the small one came out heavy and dark and
 * the big one pale and thin. The picture is rendered once at the one size below
 * and that same result is scaled everywhere: the thumbnail, the opened view and
 * the share card are one painting at three sizes.
 *
 * Nothing here knows about the page, so a check can open it without a browser.
 */

const PALETTE: Record<PaletteKey, string> = {
  wall: '#a8a49a',
  wood: '#b06c34',
  dark: '#1e1b19',
  iron: '#36465c',
  glow: '#f6b836',
  plant: '#46984e',
  cloth: '#d64c5c',
  sky: '#54aad6',
  sea: '#2c70b6',
  paper: '#f4eedc',
  snow: '#fcfaf5',
}

/** The one size his picture is ever drawn at. */
export const PICTURE_W = 900
export const PICTURE_H = 700

/** One rendered picture per drawing record. */
const rendered = new WeakMap<Drawing, HTMLCanvasElement>()

/** The plan of wax marks, always at the one size, whatever the target is. */
export function picturePlan(drawing: Drawing): ReturnType<typeof crayonPicture> {
  return crayonPicture(drawing, PICTURE_W, PICTURE_H)
}

/**
 * Where the fixed picture lands on a canvas.
 *
 * The target is filled, so a canvas of another shape crops the edges rather
 * than adding bars. `scale` is the same in both directions: the picture never
 * stretches.
 */
export function coverOf(w: number, h: number): { scale: number; dx: number; dy: number; dw: number; dh: number } {
  const scale = Math.max(w / PICTURE_W, h / PICTURE_H)
  const dw = PICTURE_W * scale
  const dh = PICTURE_H * scale
  return { scale, dx: (w - dw) / 2, dy: (h - dh) / 2, dw, dh }
}

/** The drawing, rendered once at the one size, kept for every later use. */
export function renderPicture(drawing: Drawing): HTMLCanvasElement {
  const had = rendered.get(drawing)
  if (had) return had
  const base = document.createElement('canvas')
  base.width = PICTURE_W
  base.height = PICTURE_H
  const ctx = base.getContext('2d')
  if (ctx) paintPicture(ctx, drawing)
  rendered.set(drawing, base)
  return base
}

/** His picture, on any canvas, at any size. One render, then one drawImage. */
export function drawPicture(ctx: CanvasRenderingContext2D, drawing: Drawing): void {
  const { width: w, height: h } = ctx.canvas
  if (!w || !h) return
  const base = renderPicture(drawing)
  const { dx, dy, dw, dh } = coverOf(w, h)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w, h)
  ctx.clip()
  ctx.globalAlpha = 1
  ctx.drawImage(base, dx, dy, dw, dh)
  ctx.restore()
}

/** The wax itself, at the one size. Only `renderPicture` calls this. */
function paintPicture(ctx: CanvasRenderingContext2D, drawing: Drawing): void {
  const w = PICTURE_W
  const h = PICTURE_H
  const art = picturePlan(drawing)

  ctx.save()
  ctx.globalAlpha = 1
  ctx.fillStyle = `rgb(${art.paper[0]}, ${art.paper[1]}, ${art.paper[2]})`
  ctx.fillRect(0, 0, w, h)

  // one path for each colour and strength: a wax mark is a disc, and a run of
  // discs that overlap is a stroke. Keep the order of the plan: outlines come
  // after every fill, so a fill drawn later must never cover a dark outline.
  // Grouping by colour over the whole plan let a dark fill's bucket swallow the
  // outlines and put them under the shapes that came after it.
  let runColor: PaletteKey | null = null
  let runAlpha = -1
  let run: typeof art.dabs = []
  const flush = (): void => {
    if (run.length && runAlpha > 0) {
      ctx.globalAlpha = runAlpha
      ctx.fillStyle = PALETTE[runColor as PaletteKey] ?? PALETTE.wall
      ctx.beginPath()
      for (const d of run) {
        ctx.moveTo(d.x + d.r, d.y)
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
      }
      ctx.fill()
    }
    run = []
  }
  for (const d of art.dabs) {
    const step = Math.round(Math.max(0, Math.min(1, d.a)) * 10)
    const alpha = step / 10
    if (d.color !== runColor || alpha !== runAlpha) {
      flush()
      runColor = d.color
      runAlpha = alpha
    }
    run.push(d)
  }
  flush()

  // the paper is a sheet, not a hole: a soft edge all round, and a light that
  // falls off the way a lamp over a table does
  ctx.globalAlpha = 1
  const glow = ctx.createRadialGradient(
    w * 0.42,
    h * 0.36,
    Math.min(w, h) * 0.2,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.78,
  )
  glow.addColorStop(0, 'rgba(255, 252, 244, 0.16)')
  glow.addColorStop(0.62, 'rgba(255, 252, 244, 0)')
  glow.addColorStop(1, 'rgba(72, 62, 46, 0.16)')
  ctx.fillStyle = glow as unknown as string
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

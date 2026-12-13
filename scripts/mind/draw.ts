import type { Drawing, PaletteKey, Shape } from '../../shared/types'
import { uniqueTitle } from '../../shared/subjects'

/**
 * His picture. He is asked for real shapes and real colours, and the page draws
 * them. There is no image model on the key, so this is how he makes a thing:
 * flat blocks in the colours of his own house, laid out by him.
 *
 * A plan that cannot be read is thrown away. Nothing is filled in for him.
 */

const KINDS = new Set(['rect', 'tri', 'circ', 'line'])

export const PALETTE: PaletteKey[] = [
  'wall',
  'wood',
  'dark',
  'iron',
  'glow',
  'plant',
  'cloth',
  'sky',
  'sea',
  'paper',
]

export function drawPrompt(
  place: string,
  activity: string,
  day: number,
  light: string,
  /** the titles of his last pictures: this one must not be one of them */
  last: string[] = [],
  /** the way he is looking at it this time */
  view = 'wide',
): { system: string; user: string } {
  const system = `You are Rivet, a small robot who draws flat pictures with the colours of the house he lives in. You are not a designer. You make plain, blocky pictures of what is around you, the way you would scribble on a board.

Answer with JSON only, no other text:
{"title": "three words at most", "shapes": [{"k": "rect", "x": 0.1, "y": 0.6, "w": 0.5, "h": 0.2, "color": "wood"}]}

Rules for the shapes:
- "k" is one of: rect, tri, circ, line
- x and y are the middle of the shape, from 0 to 1. 0,0 is the top left corner
- w and h are its size, from 0 to 1
- "color" is one of: ${PALETTE.join(', ')}
- between 6 and 12 shapes. Big blocks first, then small things on top
- fill the frame: a floor or ground low down, a wall or the sky behind it
- the title is one to three words, and it must not be one you have used before`

  const lastLine = last.length ? `You have already called pictures: ${last.map((t) => `"${t}"`).join(', ')}. This one is not one of them, and it does not look like the last one.` : ''
  const user = [
    `Day ${day}, ${light}. You are ${activity} at ${place}.`,
    `This time you are looking at it ${view}. The light of this hour is what it is: let that change the colours and where the shadows fall.`,
    lastLine,
    'Draw that. The room or place, and you in it, as flat blocks. JSON only.',
  ]
    .filter(Boolean)
    .join('\n\n')

  return { system, user }
}

const num = (value: unknown, fallback: number): number => {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback
}

/** The answer, as shapes the page can draw. Null when it is not a picture. */
export function readDrawing(text: string, last: string[] = []): Drawing | null {
  const body = text.replace(/```(?:json)?/gi, '').trim()
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start < 0 || end <= start) return null

  let raw: unknown
  try {
    raw = JSON.parse(body.slice(start, end + 1))
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object') return null

  const r = raw as Record<string, unknown>
  const list = Array.isArray(r.shapes) ? r.shapes : []
  const shapes: Shape[] = []

  for (const entry of list.slice(0, 16)) {
    if (!entry || typeof entry !== 'object') continue
    const s = entry as Record<string, unknown>
    const k = typeof s.k === 'string' ? s.k.trim().toLowerCase() : ''
    const color = typeof s.color === 'string' ? s.color.trim().toLowerCase() : ''
    if (!KINDS.has(k)) continue
    if (!PALETTE.includes(color as PaletteKey)) continue
    const w = num(s.w, 0.2)
    const h = num(s.h, 0.2)
    if (w < 0.01 || h < 0.01) continue
    shapes.push({
      k: k as Shape['k'],
      x: num(s.x, 0.5),
      y: num(s.y, 0.5),
      w,
      h,
      color: color as PaletteKey,
    })
  }

  // a picture needs a few real blocks. Two shapes is a mistake, not art.
  if (shapes.length < 4) return null

  const said = typeof r.title === 'string' ? r.title : ''
  // never the same title as a picture he has just made
  const title = said.trim() ? uniqueTitle(said, last) : ''

  return { title, shapes }
}

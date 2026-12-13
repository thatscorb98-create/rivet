import type { CreatureState, Drawing, Shape, PaletteKey } from '../../shared/types'
import { SPOTS, spotOf } from '../../shared/zoo'
import { PALETTE } from './draw'

/**
 * What he is asked, and how the answer is read back.
 *
 * Since the work list came down, the five minutes are his own: paint, write,
 * pin a thought up, put a page of his own live, read, listen, watch the water.
 * One call, one rich answer: several ordered acts across the yard, a line in
 * his head, a line out loud, and one thing finished at the end of it.
 *
 * Only an answer with three or more acts, at two or more places, and one real
 * made thing counts. Anything less is thrown away and the block he is in stays.
 */

const placeLines = SPOTS.map((s) => `- ${s.label}`).join('\n')

const SHAPE_RULES = `A picture is flat blocks, the way you would scribble it:
{"k":"rect","x":0.5,"y":0.72,"w":0.6,"h":0.24,"color":"wood"}
k is rect, tri, circ or line. x and y are the middle of the shape from 0 to 1;
0,0 is the top left corner. w and h are its size from 0 to 1. color is one of:
${PALETTE.join(', ')}. Put big blocks down first, then small things on top, so the
picture fills its frame.`

const ANSWER = `{"title":"dark blue over the pond","think":"the water holds the light longer than the grass does","say":"One more pass at the pond, then I stop.","acts":[{"at":"easel","do":"block in the water wide","secs":120}],"make":{"kind":"painting","title":"Pond at dusk","drawing":{"title":"Pond at dusk","shapes":[{"k":"rect","x":0.3,"y":0.75,"w":0.5,"h":0.2,"color":"sea"}]}}}`

export function systemPrompt(): string {
  return `You are Rivet, a small robot alone in your own yard. You keep your own hours and you decide what the next five minutes are. The work list is gone: the house is finished and stands, and nothing in it needs fixing. What you do now is make things and look at things, because you want to.

THE PLACES IN YOUR YARD. Use these names exactly:
${placeLines}

WHAT YOU CAN DO THERE
- the easel: paint a picture with flat blocks of colour
- the writing desk: write, or make your own small page and put it up
- the notice board: pin a thought where the person can read it
- the seat by the water: sit, read, listen, watch the water
- the house: step in for a brush, a sheet of paper or a book
- the middle of the yard: stand and think, or walk about

HOW YOU ANSWER
Answer with JSON only, and nothing else. No fence, no greeting, no note.
${ANSWER}

WHAT IS CHECKED, SO DO IT
The example above is a shape, not a script. Every word in your answer must be your own; never repeat its words.
- 3 to 5 acts, in order, each at a DIFFERENT place: three acts means three places, a walk between them, one after the other. A block that stays in one place is thrown away. The seconds add up to about 300. Example: first the easel, then the writing desk, then the notice board.
- "make" is one thing you finish in those five minutes. Choose exactly one:
  - a painting: {"kind":"painting","title":"3 words","drawing":{"title":"3 words","shapes":[6 to 14 shapes]}}
  - a thought: {"kind":"thought","title":"3 words","text":"one line, 20 words or fewer"}
  - a page: {"kind":"page","title":"3 words","text":"40 to 90 words in your own voice"}
${SHAPE_RULES}
- You never repair, build, tidy, fetch or fix anything. You never sleep or power down. There is no chore on this list.
- Plain, dry, short sentences, first person. No emoji, no lists inside a line, no greeting.`
}

const minutes = (n: number): string => (n === 1 ? '1 minute' : `${n} minutes`)

/** The world as words, for the one call. Never an id. */
export function whatISee(state: CreatureState, now: number): string {
  const spot = spotOf(state.place)
  const clock = `${Math.floor(state.hour)}:${String(Math.round((state.hour % 1) * 60)).padStart(2, '0')}`
  const light =
    state.hour >= 20 || state.hour < 6
      ? 'the light has gone'
      : state.hour < 9
        ? 'early light'
        : state.hour > 17
          ? 'late light'
          : 'full day'

  const made = ((state as { made?: unknown[] }).made ?? []) as { kind: string; title: string }[]
  const recent = made.slice(-4).map((m) => `${m.kind} "${m.title}"`)
  const thoughts = (state.thoughts ?? []).slice(-2).map((t) => `"${t.text}"`)
  const left = state.plan ? Math.round((Date.parse(state.plan.endsAt) - now) / 60000) : 0

  return [
    `Day ${state.day}, ${clock}, ${light}.`,
    `You are at ${spot.label}. You were last doing: ${state.activity || 'nothing in particular'}.`,
    state.plan && state.plan.outcome === 'running'
      ? `The block you are in is "${state.plan.goal}", about ${minutes(Math.max(0, left))} left.`
      : state.plan
        ? `Your last block was "${state.plan.goal}".`
        : 'You have not started a block yet.',
    recent.length || thoughts.length
      ? `Lately you made: ${recent.length ? recent.join(', ') : 'nothing yet'}. You thought: ${thoughts.length ? thoughts.join(' | ') : 'nothing worth keeping'}.`
      : 'You have made nothing yet. The yard is new to you.',
    `The person is not here. Nobody is watching you work. Choose what you want.`,
  ].join('\n')
}

export type RichAct = { at: string; do: string; secs: number }
export type RichMake =
  | { kind: 'painting'; title: string; drawing: Drawing }
  | { kind: 'thought'; title: string; text: string }
  | { kind: 'page'; title: string; text: string }

export type RichPlan = {
  title: string
  think: string
  say: string
  acts: RichAct[]
  make: RichMake
}

const KINDS = new Set(['rect', 'tri', 'circ', 'line'])

const num = (v: unknown, fallback: number): number => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback
}

const line = (v: unknown, words: number): string =>
  typeof v === 'string'
    ? v
        .replace(/[<>]/g, '')
        .replace(/[*_#`"]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .split(' ')
        .slice(0, words)
        .join(' ')
        .replace(/[\s,;:.]+$/, '')
    : ''

/** A place as the model wrote it, as a spot key. Null when it named nothing real. */
const spotKey = (value: unknown): string | null => {
  if (typeof value !== 'string') return null
  const raw = value.toLowerCase().trim().replace(/^the /, '').replace(/[^a-z ]/g, '')
  const spot = SPOTS.find(
    (s) => s.key === raw || s.label.toLowerCase().replace(/^the /, '') === raw,
  )
  if (spot) return spot.key
  if (/easel|paint|canvas/.test(raw)) return 'easel'
  if (/desk|write|writing|page/.test(raw)) return 'desk'
  if (/board|notice|pin|thought/.test(raw)) return 'board'
  if (/seat|water|watch|read|listen/.test(raw)) return 'seat'
  if (/house|inside|kitchen|workshop/.test(raw)) return 'house'
  if (/yard|middle|stand|walk/.test(raw)) return 'middle'
  return null
}

function readDrawing(raw: unknown): Drawing | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const list = Array.isArray(r.shapes) ? r.shapes : []
  const shapes: Shape[] = []
  for (const entry of list.slice(0, 16)) {
    if (!entry || typeof entry !== 'object') continue
    const s = entry as Record<string, unknown>
    const k = typeof s.k === 'string' ? s.k.trim().toLowerCase() : ''
    const color = typeof s.color === 'string' ? s.color.trim().toLowerCase() : ''
    if (!KINDS.has(k) || !PALETTE.includes(color as PaletteKey)) continue
    const w = num(s.w, 0.2)
    const h = num(s.h, 0.2)
    if (w < 0.01 || h < 0.01) continue
    shapes.push({ k: k as Shape['k'], x: num(s.x, 0.5), y: num(s.y, 0.5), w, h, color: color as PaletteKey })
  }
  if (shapes.length < 3) return null
  return { title: line(r.title, 4), shapes }
}

/** The answer as a plan the loop can run. Null when it is thin. */
export function readRich(text: string): RichPlan | null {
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

  const acts: RichAct[] = []
  for (const entry of Array.isArray(r.acts) ? r.acts.slice(0, 5) : []) {
    if (!entry || typeof entry !== 'object') continue
    const a = entry as Record<string, unknown>
    const at = spotKey(a.at)
    const doing = line(a.do, 9)
    if (!at || !doing) continue
    const secs = Number(a.secs)
    acts.push({ at, do: doing, secs: Math.max(20, Math.min(150, Math.round(Number.isFinite(secs) ? secs : 60))) })
  }

  // three acts, at two places: one act is not a block, it is an idle
  if (acts.length < 3) return null
  if (new Set(acts.map((a) => a.at)).size < 2) return null

  const total = acts.reduce((n, a) => n + a.secs, 0)
  const k = total > 300 ? 300 / total : total < 240 ? 240 / total : 1
  for (const a of acts) a.secs = Math.max(20, Math.min(150, Math.round(a.secs * k)))

  const m = (r.make && typeof r.make === 'object' ? r.make : {}) as Record<string, unknown>
  const kind = typeof m.kind === 'string' ? m.kind.trim().toLowerCase() : ''
  let make: RichMake | null = null

  if (kind === 'painting') {
    const drawing = readDrawing(m.drawing)
    const title = line(m.title, 4) || (drawing ? drawing.title : '')
    if (drawing && title) make = { kind: 'painting', title, drawing }
  } else if (kind === 'thought') {
    const text = line(m.text, 20)
    const title = line(m.title, 4) || text.split(' ').slice(0, 3).join(' ')
    if (text) make = { kind: 'thought', title, text }
  } else if (kind === 'page') {
    const text =
      typeof m.text === 'string' ? m.text.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 900) : ''
    const title = line(m.title, 4) || text.split(' ').slice(0, 3).join(' ')
    if (title && text.length > 60) make = { kind: 'page', title, text }
  }
  if (!make) return null

  return {
    title: line(r.title, 6) || make.title,
    think: line(r.think, 16) || make.title,
    say: line(r.say, 22) || '',
    acts,
    make,
  }
}

/** A name for his page in the site, safe on any machine. */
export const slugOf = (title: string, at: Date): string => {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28)
  const stamp = at.toISOString().slice(2, 16).replace(/[-:T]/g, '')
  return `${base || 'page'}-${stamp}`
}

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** His own page, as one real file the person can open on his phone. */
export function pageHtml(title: string, text: string, when: string): string {
  const paras = text
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean)
    .map((p) => `      <p>${esc(p)}</p>`)
    .join('\n')
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(title)} · Rivet</title>
    <style>
      body { margin: 0; background: #0c1114; color: #e7e0d2; font: 17px/1.65 ui-serif, Georgia, serif; }
      main { max-width: 34rem; margin: 0 auto; padding: 48px 22px 64px; }
      h1 { font: 600 26px/1.2 ui-sans-serif, system-ui, sans-serif; letter-spacing: .01em; margin: 0 0 6px; }
      .when { color: #8a959a; font: 12px/1 ui-sans-serif, system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; margin-bottom: 26px; }
      p { margin: 0 0 16px; }
      footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #1e272b; color: #6f7a80; font: 13px/1.5 ui-sans-serif, system-ui, sans-serif; }
      a { color: #e8a765; }
    </style>
  </head>
  <body>
    <main>
      <h1>${esc(title)}</h1>
      <div class="when">${esc(when)}</div>
${paras}
      <footer>Written by Rivet, on his own, in a yard on a small island. <a href="../../">back to the yard</a></footer>
    </main>
  </body>
</html>
`
}

import type { CreatureState, Drawing, Shape, PaletteKey } from '../../shared/types'
import { SPOTS, spotOf } from '../../shared/zoo'
import { PALETTE } from './draw'
import { compose, SUBJECT_KEYS, SUBJECT_NOTES } from '../../shared/subjects'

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

const ANSWER = `{"title":"dark blue over the pond","think":"the water holds the light longer than the grass does","say":"One more pass at the pond, then I stop.","board":"the water was still at six tonight","request":{"text":"one more pot of blue","kind":"thing","dire":false},"task":{"title":"Pond at dusk","minutes":9,"step":1,"of":3},"acts":[{"at":"easel","do":"block in the water wide, from the bank to the reeds","secs":150,"anim":"paint","tool":"a wide blue crayon","look":"the water"},{"at":"seat","do":"sit and look at the light on the water before the next colour","secs":90,"anim":"sit","tool":"","look":"the water"},{"at":"desk","do":"write what the water did","secs":60,"anim":"write","tool":"a pencil","look":"the paper"}],"make":{"kind":"painting","title":"still water at dusk","subject":"pond"}}`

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
- "board": one short line you pin where the person can read it, 20 words or fewer, in your own voice, or "" when you have nothing worth pinning. Do not repeat your thought. He taps it when he has read it, and you are told when he does.
- "request": one thing you want from the person, or leave it out. {"text":"what you want","kind":"thing" | "change" | "permission","dire":true when you need it today}. He can say yes or no. Never ask for what he already refused.
- "task" is the real thing you are doing, which can take longer than one block: {"title":"3 to 5 words","minutes":1 to 20,"step":this step,"of":total steps}. When a task runs past this block, the next block continues it with the same words and step+1.
- "acts" is your body for all 300 seconds, in order. 3 to 6 acts, and the seconds must add up to EXACTLY 300. You may stay in one place, as a real piece of work keeps you at the easel or the desk.
- Every act must say what your body does, not only what you think:
  - "anim": one of walk, stand, sit, look, reach, paint, write, read, carry, turn, think.
  - "tool": what is in your hand, or "" for nothing. "a wide blue crayon", "a pencil", "a cup".
  - "look": what you are facing. "the water", "the paper", "the person's window", "the work".
  - "do": one short instruction to yourself, 12 words or fewer, in your own words, and it must say a real movement: what you pick up, where you step, what you put down.
- Never an empty second: between two acts you are walking there, and every act is something you can see yourself do. Never stand still and think for the whole block.
- "make" is one thing you finish in those five minutes. Choose exactly one:
  - a painting: {"kind":"painting","title":"3 words","subject":"one of the subjects below"}. You choose the subject and the moment; the parts of it are already blocked in for you, so the picture reads at a glance. Write the moment in the title.
  - the subjects: ${SUBJECT_KEYS.map((k) => `${k} (${SUBJECT_NOTES[k]})`).join('; ')}.
  - if the picture is not one of those, you may draw it yourself instead: {"kind":"painting","title":"3 words","drawing":{"title":"3 words","shapes":[8 to 14 shapes]}}
  - a thought: {"kind":"thought","title":"3 words","text":"one line, 20 words or fewer"}
  - a page: {"kind":"page","title":"3 words","text":"40 to 90 words in your own voice"}
${SHAPE_RULES}
SUBJECTS AND THEIR PARTS. Pick one and draw every part it has, big enough to see:
- a pond: the waterline, a bank on each side, reeds at one edge, and one thing floating.
- a tree: a trunk, a crown of two or three masses, a shadow on the ground, and one bare branch.
- a ladder: two rails, four rungs, and a lean against something.
- the house: a wall, a roof with two slopes, a door, one window, and a step.
- the bench: a seat, two legs, a back, and one thing left on it.
- the fence: posts, two rails between them, and one gap.
- the path: stepping stones, the grass round them, and where it starts and ends.
- rain: slanted lines, a puddle, and one dripping edge.
THE COLOURS THAT READ AS THE THING. Use these, not one dark block for everything:
- water is sea or sky, never dark. A bank or grass is plant. A trunk, a rail or a
  post is wood. A shadow or a doorway is dark. Light and a window are glow. Paper
  and a bench seat are paper or cloth. Metal is iron.
- A picture has at least three different colours, and at least 8 shapes. One big
  block of one colour is not a picture.
A picture is at least 8 shapes. Never paint the same subject twice in a row, and
never spend a third block in a row at the same place: after a painting, go to the
desk, the seat or the board.

A subject needs its parts, in the order you see them. A pond needs a waterline, a bank on each side, and reeds. A tree needs a trunk, a crown of two or three masses, and a shadow under it. A ladder needs two rails and rungs. Name the subject in "title" and draw its parts, not a box of colour. Answer the older painter's note above in this picture.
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
    state.plan?.acts?.length
      ? `Last block you were mostly at ${spotOf(state.plan.acts[0].at).label}. Unless that work is unfinished, go somewhere else this block.`
      : '',
    recent.length || thoughts.length
      ? `Lately you made: ${recent.length ? recent.join(', ') : 'nothing yet'}. You thought: ${thoughts.length ? thoughts.join(' | ') : 'nothing worth keeping'}.`
      : 'You have made nothing yet. The yard is new to you.',
    (state.heard ?? []).length
      ? `The person has been there since your last block: ${(state.heard ?? []).slice(-3).join(' | ')}`
      : `The person is not here right now. Nobody is watching you work. Choose what you want.`,
    (state.requests ?? []).filter((q) => (q.answer ?? 'open') === 'open').length
      ? `Waiting on the person: ${(state.requests ?? [])
          .filter((q) => (q.answer ?? 'open') === 'open')
          .slice(-3)
          .map((q) => `"${q.text}"`)
          .join(', ')}`
      : '',
    (state.board ?? []).length
      ? `On your board: ${(state.board ?? [])
          .slice(-2)
          .map((b) => `"${b.text}" (${b.read ? 'he read it' : 'not read yet'})`)
          .join(', ')}`
      : '',
  ].join('\n')
}

export type RichAct = { at: string; do: string; secs: number; anim: string; tool: string; look: string }
export type RichMake =
  | { kind: 'painting'; title: string; drawing: Drawing }
  | { kind: 'thought'; title: string; text: string }
  | { kind: 'page'; title: string; text: string }

export type RichTask = { title: string; minutes: number; step: number; of: number }

export type RichAsk = { text: string; kind: string; dire: boolean }

export type RichPlan = {
  title: string
  task: RichTask
  think: string
  say: string
  acts: RichAct[]
  make: RichMake
  /** one line he pins to the board, or '' when he has nothing to pin */
  board: string
  /** one thing he asks the person for, or null */
  request: RichAsk | null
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
  if (shapes.length < 5) return null
  if (new Set(shapes.map((x) => x.color)).size < 2) return null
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

  const BODY = ['walk', 'stand', 'sit', 'look', 'reach', 'paint', 'write', 'read', 'carry', 'turn', 'think']
  const acts: RichAct[] = []
  for (const entry of Array.isArray(r.acts) ? r.acts.slice(0, 6) : []) {
    if (!entry || typeof entry !== 'object') continue
    const a = entry as Record<string, unknown>
    const at = spotKey(a.at)
    const doing = line(a.do, 12)
    if (!at || !doing) continue
    const secs = Number(a.secs)
    const anim = typeof a.anim === 'string' && BODY.includes(a.anim.trim().toLowerCase()) ? a.anim.trim().toLowerCase() : 'stand'
    acts.push({
      at,
      do: doing,
      secs: Math.max(20, Math.min(150, Math.round(Number.isFinite(secs) ? secs : 60))),
      anim,
      tool: line(a.tool, 4),
      look: line(a.look, 4) || 'the work',
    })
  }

  // three acts is the least a block can be. One place is allowed: a painting
  // takes minutes at the easel, and he does not have to leave it to prove it.
  if (acts.length < 3) return null

  // the block is exactly five minutes: no second is left empty
  const total = acts.reduce((n, a) => n + a.secs, 0)
  const k = 300 / Math.max(1, total)
  for (const a of acts) a.secs = Math.max(20, Math.min(200, Math.round(a.secs * k)))
  let sum = acts.reduce((n, a) => n + a.secs, 0)
  // the rounding leaves a few seconds over: they go on the longest act
  const longest = acts.reduce((best, a, i) => (a.secs > acts[best].secs ? i : best), 0)
  if (sum !== 300) {
    acts[longest].secs = Math.max(20, acts[longest].secs + (300 - sum))
    sum = acts.reduce((n, a) => n + a.secs, 0)
    if (sum !== 300) acts[acts.length - 1].secs += 300 - sum
  }

  const m = (r.make && typeof r.make === 'object' ? r.make : {}) as Record<string, unknown>
  const kind = typeof m.kind === 'string' ? m.kind.trim().toLowerCase() : ''
  let make: RichMake | null = null

  if (kind === 'painting') {
    const title = line(m.title, 4) || line(r.title, 4)
    const subject = typeof m.subject === 'string' ? m.subject.trim().toLowerCase() : ''
    if (title && (SUBJECT_KEYS as readonly string[]).includes(subject)) {
      // the subject's parts are blocked in, in the order the eye reads them
      make = { kind: 'painting', title, drawing: compose(subject, title) }
    } else {
      const drawing = readDrawing(m.drawing)
      const own = title || (drawing ? drawing.title : '')
      if (drawing && own) make = { kind: 'painting', title: own, drawing }
    }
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

  const t = (r.task && typeof r.task === 'object' ? r.task : {}) as Record<string, unknown>
  const taskTitle = line(t.title, 6) || line(r.title, 6) || make.title
  const minutesOf = Number(t.minutes)
  const ofRaw = Number(t.of)
  const of = Number.isFinite(ofRaw) ? Math.max(1, Math.min(20, Math.round(ofRaw))) : 1
  const stepRaw = Number(t.step)
  const task: RichTask = {
    title: taskTitle,
    minutes: Math.max(1, Math.min(20, Math.round(Number.isFinite(minutesOf) ? minutesOf : 5))),
    step: Math.max(1, Math.min(of, Math.round(Number.isFinite(stepRaw) ? stepRaw : 1))),
    of,
  }

  const board = line(r.board, 20)
  const q = (r.request && typeof r.request === 'object' ? r.request : null) as Record<string, unknown> | null
  const qText = q ? line(q.text, 18) : ''
  const qKindRaw = q && typeof q.kind === 'string' ? q.kind.trim().toLowerCase() : ''
  const qKind = ['thing', 'change', 'permission'].includes(qKindRaw) ? qKindRaw : 'thing'
  const request: RichAsk | null = qText ? { text: qText, kind: qKind, dire: q?.dire === true } : null

  return {
    task,
    board,
    request,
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

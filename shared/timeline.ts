/**
 * Plan v2: one block is 300 seconds, and every second of it is spoken for.
 *
 * A timeline is an ordered list of parts. The seconds add up to exactly 300,
 * there are at least three parts, and each part says where he is, what he does,
 * what his body does and what is in his hand. The page plays the list off the
 * clock, so a refresh lands him in the middle of the part he is really in.
 *
 * A task can be longer than one block. The same task id comes back with the
 * next step, and the page can say "step 2 of 6".
 */

export const BLOCK_SECS = 300

export const ANIMS = [
  'walk',
  'stand',
  'sit',
  'look',
  'reach',
  'paint',
  'write',
  'read',
  'carry',
  'turn',
  'think',
] as const

export type Anim = (typeof ANIMS)[number]

export type Part = {
  /** seconds for this part */
  secs: number
  /** a spot key from shared/zoo.ts, or a place inside a building later */
  place: string
  /** one short instruction in his own words */
  do: string
  anim: Anim
  /** what is in his hand, or '' */
  tool: string
  /** what he is facing: a spot key, a thing name, or 'the work' */
  look: string
}

export type Task = {
  id: string
  title: string
  /** how long the whole task is, 1 to 20 */
  minutes: number
  /** this block is step `step` of `of` */
  step: number
  of: number
}

export type Block = {
  task: Task
  timeline: Part[]
}

export type Why = string | null

const isAnim = (v: unknown): v is Anim => typeof v === 'string' && (ANIMS as readonly string[]).includes(v)

const text = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''

/**
 * Check one block. A block is kept only when every second has a home and every
 * part says what his body is doing. The reasons are plain words for the log.
 */
export function checkBlock(raw: unknown): { block: Block | null; why: Why } {
  if (!raw || typeof raw !== 'object') return { block: null, why: 'no block' }
  const r = raw as { task?: unknown; timeline?: unknown }
  const t = (r.task ?? {}) as Record<string, unknown>
  const list = Array.isArray(r.timeline) ? r.timeline : []

  const id = text(t.id, 40)
  const title = text(t.title, 80)
  const minutes = Math.round(Number(t.minutes))
  const step = Math.round(Number(t.step))
  const of = Math.round(Number(t.of))
  if (!id || !title) return { block: null, why: 'the task has no name' }
  if (!(minutes >= 1 && minutes <= 20)) return { block: null, why: `the task is ${minutes} minutes, which is outside 1 to 20` }
  if (!(of >= 1 && step >= 1 && step <= of)) return { block: null, why: 'the task has no step number that fits' }

  if (list.length < 3) return { block: null, why: `only ${list.length} parts, and 3 is the least` }

  const parts: Part[] = []
  for (const item of list) {
    const p = (item ?? {}) as Record<string, unknown>
    const secs = Math.round(Number(p.secs))
    const place = text(p.place, 24)
    const doIt = text(p.do, 90)
    const tool = text(p.tool, 24)
    const look = text(p.look, 24)
    if (!(secs >= 5)) return { block: null, why: 'a part has less than 5 seconds' }
    if (!place) return { block: null, why: 'a part has no place' }
    if (!doIt) return { block: null, why: 'a part has nothing to do' }
    if (!isAnim(p.anim)) return { block: null, why: `a part has a body action that is not known: ${String(p.anim)}` }
    parts.push({ secs, place, do: doIt, anim: p.anim, tool, look })
  }

  const total = parts.reduce((n, p) => n + p.secs, 0)
  if (total !== BLOCK_SECS) return { block: null, why: `the parts add to ${total} seconds, not ${BLOCK_SECS}` }

  return { block: { task: { id, title, minutes, step, of }, timeline: parts }, why: null }
}

/**
 * Where he is at a given moment. The clock is the only input, so the page never
 * restarts him at the top of the block when it refreshes.
 */
export function atSecond(block: Block, secs: number): { part: Part; index: number; into: number } {
  const clamped = Math.max(0, Math.min(BLOCK_SECS - 1, Math.floor(secs)))
  let left = clamped
  for (let i = 0; i < block.timeline.length; i++) {
    const part = block.timeline[i]
    if (left < part.secs) return { part, index: i, into: left }
    left -= part.secs
  }
  const last = block.timeline.length - 1
  return { part: block.timeline[last], index: last, into: block.timeline[last].secs - 1 }
}

/** The table for the log: every part, and the running second it starts at. */
export function tableOf(block: Block): string[] {
  const rows = ['  secs  from   to  anim   place            what he does']
  let at = 0
  for (const p of block.timeline) {
    rows.push(
      `  ${String(p.secs).padStart(4)}  ${String(at).padStart(4)}  ${String(at + p.secs).padStart(4)}  ${p.anim.padEnd(6)} ${p.place
        .padEnd(16)} ${p.do}${p.tool ? ` [${p.tool}]` : ''}`,
    )
    at += p.secs
  }
  rows.push(`  total ${at} of ${BLOCK_SECS} seconds, ${block.timeline.length} parts, step ${block.task.step} of ${block.task.of}`)
  return rows
}

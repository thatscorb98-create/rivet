import type { CreatureState } from './types'

/**
 * The statue in the sand: the one thing he chose to honour.
 *
 * The choice is his and nobody makes it for him. He names the thing himself,
 * from his own memory, his likes and his thoughts, and the reason he gives is
 * kept in his own words exactly as he said it. Nothing here supplies a subject,
 * a reason, or a stage of its own: this file only keeps what he gave and counts
 * the work he really did.
 *
 * The stone grows in five visible steps. One `sculpt` act works one step, so the
 * statue is made over time, between his other acts, and never in one cutscene.
 */

/** One step of the work, with the world's own words for what the stone shows. */
export type StatueLogLine = { at: string; stage: number; words: string }

export type Statue = {
  id: string
  /** the thing he chose to honour, in his own words */
  subject: string
  /** why he chose it, in his own words */
  reason: string
  /** when he began it */
  at: string
  /** 0 to 5: what the stone really shows now */
  stage: number
  /** when he last worked it */
  workedAt: string
  /** when the last step was done. A finished statue takes no more work */
  doneAt?: string
  /** small scrapes of the chisel, which do not take a step of the figure */
  scrapes?: number
  log: StatueLogLine[]
}

/** The last step. Stage 5 is a finished figure. */
export const STATUE_STAGES = 5

/**
 * What the stone really looks like at each step.
 *
 * These are the words of the world, not his: the mesh draws exactly these steps,
 * so a step he paid for is a step a person can see at phone size.
 */
const STAGE_WORDS = [
  'a heap of wet clay on the plinth, with the marks of your thumbs in it',
  'a rough block, squared off, taller than it is wide',
  'a block with shoulders cut into the top of it',
  'a figure with a head, still joined to the block at the feet',
  'a finished figure standing on the plinth, its face turned a little to one side',
]

/** The words for a step, clamped to a step that really exists. */
export function statueWords(stage: number): string {
  const n = Math.max(0, Math.min(STATUE_STAGES, Math.floor(Number.isFinite(stage) ? stage : 0)))
  return STAGE_WORDS[n]
}

/** The numbers the page's mesh reads, so a check can read them too. */
export function statueParts(stage: number): { height: number; pieces: number; head: boolean; arms: boolean } {
  const n = Math.max(0, Math.min(STATUE_STAGES, Math.floor(Number.isFinite(stage) ? stage : 0)))
  // height in world units above the plinth, and how many separate masses stand
  // on it. Both only ever grow, so a step cannot look like the one before it.
  const height = [0, 0.16, 0.5, 0.72, 0.9, 1.0][n]
  const pieces = [0, 1, 1, 2, 3, 5][n]
  return { height, pieces, head: n >= 4, arms: n >= STATUE_STAGES }
}

const clean = (text: string, max: number): string => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

const host = (state: CreatureState): { statue?: Statue | null } => state as unknown as { statue?: Statue | null }

/** His statue, or null when he has not begun one. */
export const statueOf = (state: CreatureState): Statue | null => host(state).statue ?? null

export const setStatue = (state: CreatureState, statue: Statue | null): void => {
  host(state).statue = statue
}

/**
 * He begins the statue: the thing, and the reason, in his own words.
 *
 * Both are needed. A subject with no reason is a label, and a reason with no
 * subject is a mood, so neither is stored: with no words of his there is no
 * statue, and nothing is filled in for him.
 */
export function beginStatue(state: CreatureState, subject: string, reason: string, now: Date): Statue | null {
  const what = clean(subject, 60)
  const why = clean(reason, 200)
  if (!what || !why) return null
  // a word made only of punctuation or digits is not a thing he honoured
  if (!/[a-z]/i.test(what)) return null
  const statue: Statue = {
    id: `statue-${now.getTime()}`,
    subject: what,
    reason: why,
    at: now.toISOString(),
    stage: 0,
    workedAt: now.toISOString(),
    log: [{ at: now.toISOString(), stage: 0, words: statueWords(0) }],
  }
  setStatue(state, statue)
  return statue
}

/**
 * One act of work on the stone: exactly one step.
 *
 * Null when there is no statue or it is finished, so a second act cannot invent
 * progress that the stone does not have. The step, its words and the time are
 * written down together.
 */
export function workStatue(
  state: CreatureState,
  now: Date,
): { statue: Statue; stage: number; words: string; done: boolean } | null {
  const statue = statueOf(state)
  if (!statue) return null
  if (statue.stage >= STATUE_STAGES) return null
  statue.stage = Math.min(STATUE_STAGES, Math.floor(statue.stage) + 1)
  statue.workedAt = now.toISOString()
  const words = statueWords(statue.stage)
  statue.log = [...statue.log, { at: now.toISOString(), stage: statue.stage, words }].slice(-12)
  const done = statue.stage >= STATUE_STAGES
  if (done && !statue.doneAt) statue.doneAt = now.toISOString()
  return { statue, stage: statue.stage, words, done }
}

/** One line about the statue, with the step it is really at. */
export function statueLine(statue: Statue): string {
  const stage = Math.max(0, Math.min(STATUE_STAGES, Math.floor(statue.stage)))
  const of = statue.subject ? ` of ${statue.subject}` : ''
  if (stage >= STATUE_STAGES) return `The statue${of} stands finished in the sand. ${statueWords(stage)}.`
  return `The statue${of} is at step ${stage} of ${STATUE_STAGES}: ${statueWords(stage)}.`
}

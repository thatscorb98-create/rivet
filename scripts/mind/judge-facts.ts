import type { Verdict } from '../../shared/soul'
import { shortLine } from '../../shared/words'
import type { Critique } from './art'

/**
 * The shapes the judgement step works with, and the small helpers it shares.
 *
 * A verdict he did not give is `null`, never a word put in his mouth. The step
 * that used to build a character, scores and skills out of these facts is gone;
 * what it answers now is how the block went, what he made of it, and how he will
 * draw next time.
 */

export type Judgement = {
  mood: string
  goal: string
  made: string
  look: string
  /** null when the answer did not carry a verdict he can stand behind */
  verdict: Verdict | null
  unhappy: string
  say: string
  next: string
  ongoing: string
  /** did he like it: yes, no, or empty when he did not say */
  liked?: string
  /** the real thing he liked, in his own words, when he named one */
  likedThing?: string
  /** place, thing, sight or subject */
  likedKind?: string
  /** one line of his drawing rulebook, changed */
  ruleEdit?: { key?: string; text?: string } | null
  /** take something up for days, or let it go */
  obsession?: { what?: string; why?: string; end?: boolean } | null
}

export type CycleFacts = {
  goal: string
  acts: { at: string; do: string }[]
  madeKind: string
  madeTitle: string
  subject: string
  art: Critique | null
  artError: string | null
  /** true when the crayon only had its simple generic shape for the named thing */
  simple?: boolean
  /** true when this picture is a picture of himself */
  self?: boolean
  hour: number
  felt: Record<string, number>
  /** what he is on for days, in his words, with the date it fades */
  obsessions?: string[]
}

export const clean = (v: unknown, max = 160): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
/** The same trim, but cut at a space: a character count cut a word in two. */
export const whole = (v: unknown, max = 60): string => shortLine(v, max)
export const arr = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => clean(x)).filter((x): x is string => Boolean(x)) : []
export const VERDICT: Verdict[] = ['good', 'mixed', 'failed']


import type { Drives, Verdict } from '../../shared/soul'
import { shortLine } from '../../shared/words'
import type { Critique } from './art'

/**
 * The shapes the judgement step works with, and the small helpers it shares.
 *
 * A verdict he did not give is `null`, never a word put in his mouth.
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
  identity?: { add?: { list?: string; text?: string }[] }
  interests?: { add?: string[]; drop?: string[] }
  drives?: Partial<Drives>
  keep?: string[]
  reflect?: string
  ruleEdit?: { key?: string; text?: string } | null
  skill?: { id?: string; code?: string; note?: string; win?: boolean } | null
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
  hour: number
  felt: Record<string, number>
  /** what he is on for days, in his words, with the date it fades */
  obsessions?: string[]
}

export const clamp01 = (n: number): number => Math.max(0, Math.min(1, Math.round(n * 100) / 100))
export const clean = (v: unknown, max = 160): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
/** The same trim, but cut at a space: a character count cut a word in two. */
export const whole = (v: unknown, max = 60): string => shortLine(v, max)
export const arr = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => clean(x)).filter((x): x is string => Boolean(x)) : []
export const VERDICT: Verdict[] = ['good', 'mixed', 'failed']

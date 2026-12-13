import type { CreatureState } from '../../shared/types'
import {
  consolidate,
  driveLine,
  logLine,
  pullToward,
  reflectionDue,
  type Drives,
  type Soul,
  type Verdict,
} from '../../shared/soul'
import type { Critique } from './art'
import { obsessionsOf, setObsessions, startObsession } from '../../shared/mind'

/**
 * The judgement step: mood, goal, make, look, verdict, next attempt.
 *
 * The Painting Fool judges its own work and is allowed to be unhappy. This step
 * does the same, and it is the only step that may change his character. It gets
 * the facts of the cycle that just ran and nothing else, so a quiet cycle
 * cannot turn into a story.
 *
 * A verdict he did not give is no verdict. It used to become `mixed`, which is
 * the code answering a question the model did not answer: it changed his
 * confidence and it wrote a word into his own block note. Now the block keeps
 * whatever verdict it had, and the note says `no verdict`.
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

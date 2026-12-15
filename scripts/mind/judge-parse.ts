
import { clean, VERDICT, type Judgement } from './judge-facts'
import type { Verdict } from '../../shared/soul'

/**
 * Read the judge's answer.
 *
 * A verdict that is not one of the three is no verdict: it stays null, and the
 * block keeps the verdict it already had. It used to become `mixed`, which put a
 * word in his mouth and moved his confidence on a question the model skipped.
 */
export function parseJudgement(raw: string | null): Judgement | null {
  if (!raw) return null
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  let j: Judgement
  try {
    j = JSON.parse(raw.slice(start, end + 1)) as Judgement
  } catch {
    return null
  }
  j.verdict = VERDICT.includes(j.verdict as Verdict) ? (j.verdict as Verdict) : null
  j.say = clean(j.say, 140)
  j.next = clean(j.next, 160)
  j.ongoing = clean(j.ongoing, 120)
  j.likedThing = clean(j.likedThing, 60)
  j.likedKind = clean(j.likedKind, 20)
  return j
}

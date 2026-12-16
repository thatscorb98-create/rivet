import type { CreatureState } from '../../shared/types'
import type { ActionName } from './manifest'

/**
 * The wonder he keeps coming back to.
 *
 * Corbin's words: a ponder must be able to end in something. After two or three
 * wonders about the same thing he may go and do one thing about it - that is how a
 * free spirit behaves. So a repeated wonder is read from his own record, and the
 * acts that would answer it are offered first. It is never forced: the wonder
 * only leans on the choice, and a wanderer may leave it alone.
 */

type Wonder = { at: string; what: string; place?: string; status?: 'open' | 'tried' | 'letgo' }

export type WonderWant = {
  /** the thing he keeps wondering about, in his own words */
  what: string
  /** how many times he has wondered about it */
  times: number
  /** the acts that would answer it */
  acts: ActionName[]
  /** where the thing really is, when that is known */
  place?: string
}

/** Where each kind of thing really is in the yard. */
const PLACE_OF: { test: RegExp; place: string }[] = [
  { test: /\b(pot|pots|seed|bean|soil|plant)\b/i, place: 'house' },
  { test: /\b(pond|water|reeds|ripple)\b/i, place: 'pond' },
  { test: /\b(stone|statue|chisel|sand)\b/i, place: 'sandbox' },
  { test: /\b(picture|painting|canvas|easel|crayon)\b/i, place: 'easel' },
  { test: /\b(note|journal|paper|pencil|page|insert)\b/i, place: 'desk' },
  { test: /\b(board|notice|pin)\b/i, place: 'board' },
  { test: /\b(sky|light|moon|sun)\b/i, place: 'middle' },
  { test: /\b(tree|crown|branch)\b/i, place: 'tree' },
  { test: /\b(park|field|far)\b/i, place: 'park' },
  { test: /\b(seat|bench|water)\b/i, place: 'seat' },
]

/** The acts that answer a wonder about this kind of thing. */
function actsFor(what: string): ActionName[] {
  if (/\b(pot|pots|seed|bean|soil|plant)\b/i.test(what)) return ['pots', 'water', 'prune', 'tidy', 'look']
  if (/\b(stone|statue|chisel|sand)\b/i.test(what)) return ['sculpt', 'scrape', 'cairn', 'look']
  if (/\b(picture|painting|canvas|easel|crayon)\b/i.test(what)) return ['paint', 'line', 'tidy', 'turn', 'look']
  if (/\b(note|journal|paper|pencil|page|insert)\b/i.test(what)) return ['readback', 'write', 'page', 'look']
  if (/\b(board|notice|pin)\b/i.test(what)) return ['readboard', 'pinmark', 'pin', 'unpin', 'look']
  if (/\b(sky|light|moon|sun)\b/i.test(what)) return ['sun', 'sky']
  if (/\b(pond|water|reeds)\b/i.test(what)) return ['touchwater', 'lakeside', 'weave', 'floatboat', 'look']
  return ['look', 'examine']
}

/**
 * The wonder he has come back to twice or more, or null.
 *
 * Only his own record decides: `state.wonders`, written by the `wonder` act.
 */
export function repeatedWonder(state: CreatureState, min = 2): WonderWant | null {
  // a wondering that was tried or let go is finished and is not a live weight
  const wonders = ((state as unknown as { wonders?: Wonder[] }).wonders ?? []).filter(
    (w) => w && w.what && w.status !== 'tried' && w.status !== 'letgo',
  )
  if (!wonders.length) return null
  const last = wonders.slice(-6)
  const counts = new Map<string, number>()
  for (const w of last) counts.set(w.what, (counts.get(w.what) ?? 0) + 1)
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
  if (!best || best[1] < min) return null
  const spot = PLACE_OF.find((p) => p.test.test(best[0]))
  const stored = [...last].reverse().find((w) => w.what === best[0])?.place
  return { what: best[0], times: best[1], acts: actsFor(best[0]), place: stored || spot?.place }
}

/** True when he is thoughtful or low, which is when pondering belongs. */
export function thoughtful(state: CreatureState): boolean {
  const f = state.feelings
  if (!f) return false
  return f.energy < 0.4 || f.joy < 0.4 || f.wonder > 0.5 || f.calm > 0.6
}

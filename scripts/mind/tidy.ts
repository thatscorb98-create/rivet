import type { Soul } from '../../shared/soul'
import type { CreatureState } from '../../shared/types'
import { nearSame, realWords, wholeClause, wholeTitle } from '../../shared/words'

/**
 * The six places the yard really has. The old house had more, and its keys are
 * still in his file: `lamp`, `bunk` and the rest of the manor. Nothing reads
 * them, so they are dropped at the start of a run instead of being carried for
 * ever.
 *
 * This list is the one `manifest.ts` offers, kept here as a plain guard: a key
 * that is not in it was written by a world that no longer exists.
 */
const YARD_PLACES = ['easel', 'desk', 'board', 'seat', 'house', 'middle']

/** The two fields the tally keeps on his file. Older files have neither. */
type Tallied = CreatureState & { actions?: number; actionsAt?: string }

/**
 * The count of the acts he has really taken.
 *
 * No older file carries a total, so one is kept from the first run that has this
 * code. Every decision the loop recorded as `ok` since the last count is added
 * once, and the time of the newest one is kept so nothing is ever added twice.
 * The number only goes up on a record the world confirmed, so it is a count and
 * not a guess. The first count takes the decisions still in his file, which is
 * where his record of them starts.
 */
export function countActs(state: CreatureState): number {
  const held = state as Tallied
  const since = held.actionsAt ? Date.parse(held.actionsAt) : Number.NEGATIVE_INFINITY
  const fresh = (state.decisions ?? []).filter((d) => d.ok && Date.parse(d.at) > since)
  if (fresh.length) {
    held.actions = (held.actions ?? 0) + fresh.length
    held.actionsAt = fresh[fresh.length - 1].at
  } else if (typeof held.actions !== 'number') {
    held.actions = 0
  }
  return held.actions
}

/** The five lists his character is kept in. */
const LISTS = ['traits', 'opinions', 'habits', 'goodAt', 'badAt'] as const

/** The most lines one list may hold. */
const HELD = 6

/**
 * What is already stored, put right.
 *
 * A line written before this rule is cut at a character count and can stop
 * halfway through a word, and the same trait can sit in the list twice in two
 * wordings. Each list is rebuilt here: whole words only, no near-duplicates, the
 * newest of a pair kept, and six lines at most. Returns the lists it changed.
 */
export function tidyIdentity(soul: Soul): string[] {
  const changed: string[] = []
  for (const key of LISTS) {
    const was = soul.identity[key] ?? []
    const now: string[] = []
    // the newest are kept when two lines say the same thing, so the list is read
    // backwards and then put back in its own order
    for (const raw of [...was].reverse()) {
      const line = wholeClause(raw, 60)
      if (!line) continue
      if (now.some((kept) => nearSame(kept, line) || kept.toLowerCase().includes(line.toLowerCase()))) continue
      now.push(line)
    }
    const next = now.reverse().slice(-HELD)
    if (next.join('\n') !== was.join('\n')) {
      soul.identity[key] = next
      changed.push(key)
    }
  }
  return changed
}

/**
 * The titles of what he has made, put right.
 *
 * A title cut at four words stopped on "the": "slanting drops on the" is what
 * his page showed. Each stored title is made whole the same way a new one is, so
 * nothing has to be thrown away. Returns the titles it changed.
 */
export function tidyTitles(state: CreatureState): string[] {
  const changed: string[] = []
  const list = (state as unknown as { made?: { title?: string }[] }).made ?? []
  for (const item of list) {
    if (typeof item.title !== 'string') continue
    const fixed = wholeTitle(item.title, 4)
    if (fixed && fixed !== item.title) {
      item.title = fixed
      changed.push(fixed)
    }
  }
  return changed
}

/**
 * His own prose, with a made-up verb put back to the real one.
 *
 * He wrote "ponding on what the pond means to me" into his memory. A thing is
 * not a verb, so the line is repaired where it is stored. Returns the lines it
 * changed.
 */
export function tidyWords(soul: Soul): string[] {
  const changed: string[] = []
  const fix = (text: string): string => realWords(text)

  const ongoing = soul.memory.ongoing ?? ''
  const fixedOngoing = fix(ongoing)
  if (fixedOngoing !== ongoing) {
    soul.memory.ongoing = fixedOngoing
    changed.push(fixedOngoing)
  }
  for (const kept of soul.memory.kept ?? []) {
    const fixed = fix(kept.text)
    if (fixed !== kept.text) {
      kept.text = fixed
      changed.push(fixed)
    }
  }
  const log = (soul.memory.log ?? []).map(fix)
  if (log.join('\n') !== (soul.memory.log ?? []).join('\n')) {
    soul.memory.log = log
    changed.push(...log)
  }
  return changed
}

/**
 * The same repair on the journal he keeps in his own file, and on the line he
 * says. A block written before this rule can carry a made-up verb, and it is his
 * record, so the word is put back rather than the line thrown away.
 */
export function tidyJournal(state: CreatureState): string[] {
  const changed: string[] = []
  for (const entry of state.journal ?? []) {
    const fixed = realWords(entry.text)
    if (fixed !== entry.text) {
      entry.text = fixed
      changed.push(fixed)
    }
  }
  if (state.thought) {
    const fixed = realWords(state.thought)
    if (fixed !== state.thought) {
      state.thought = fixed
      changed.push(fixed)
    }
  }
  return changed
}

/**
 * Remove what nothing can reach any more. Returns the keys that went.
 *
 * The tally of his acts is brought up to date here as well: this is the step
 * every run passes through before a block, next to the state it reads.
 */
export function prunePlaces(state: CreatureState): string[] {
  countActs(state)
  const places = state.places
  if (!places) return []
  const gone = Object.keys(places).filter((key) => !YARD_PLACES.includes(key))
  for (const key of gone) delete places[key]
  return gone
}

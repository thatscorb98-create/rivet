import type { CreatureState } from '../../shared/types'
import { realWords, wholeTitle } from '../../shared/words'
import { POT_NAME, wishesOf } from '../../shared/mind'
import { SUBJECT_KEYS, subjectTitle, titleFits, titleFitsPaint, isCoreSubject, uniqueTitle, type SubjectKey } from '../../shared/subjects'
import { readingOf } from '../../shared/reads'
import { isSelfPicture, type Made } from '../../shared/zoo'

/**
 * The six places the yard really has. The old house had more, and its keys are
 * still in his file: `lamp`, `bunk` and the rest of the manor. Nothing reads
 * them, so they are dropped at the start of a run instead of being carried for
 * ever.
 *
 * This list is the one `manifest.ts` offers, kept here as a plain guard: a key
 * that is not in it was written by a world that no longer exists.
 */
const YARD_PLACES = ['easel', 'desk', 'board', 'seat', 'house', 'middle', 'studio', 'journal', 'streetbench']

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
    // a picture of himself keeps its own title, never renamed by the tidy
    if (isSelfPicture(item as Made)) continue
    const fixed = wholeTitle(item.title, 4)
    if (fixed && fixed !== item.title) {
      item.title = fixed
      changed.push(fixed)
    }
  }
  return changed
}

/**
 * One pot by the house, and every picture called what he really drew.
 *
 * Two things in an old file are not true any more: two bean pots stand where one
 * pot stands, and some titles name a thing that is not on the paper ("a rabbit
 * at night" on a tree) or repeat an earlier one. This is the same repair as a
 * new painting gets, made on the file he already has, so nothing is thrown away:
 * the second pot's wish goes, the pot that stays is named the bean, and a title
 * that lies or repeats takes the drawn subject's own name with its light.
 *
 * It runs at the start of a run, next to the other tidying, and it changes
 * nothing the second time.
 */
export function tidyGallery(state: CreatureState): string[] {
  const changed: string[] = []
  // one pot: the one already called the bean stays, the other wish goes
  const pots = wishesOf(state).filter((w) => w.pot)
  if (pots.length > 1) {
    const keep = pots.find((w) => (w.pot?.name ?? w.pot?.seed) === POT_NAME) ?? pots[pots.length - 1]
    const gone = new Set(pots.filter((w) => w !== keep).map((w) => w.id))
    const wishes = state.wishes as unknown as { id: string }[]
    state.wishes = wishes.filter((w) => !gone.has(w.id)) as unknown as CreatureState['wishes']
    for (const id of gone) changed.push(`a second pot, ${id}`)
  }
  const kept = wishesOf(state).find((w) => w.pot)
  if (kept?.pot && kept.pot.name !== POT_NAME) {
    kept.pot.name = POT_NAME
    if (kept.pot.seed === 'a bean') kept.pot.seed = POT_NAME
    changed.push(`the pot is named ${POT_NAME}`)
  }
  // every picture named for the thing that is really on the paper, once
  const made = ((state as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
  const seen: string[] = []
  for (let i = 0; i < made.length; i++) {
    const item = made[i]
    const title = String(item.title ?? '')
    const used = seen.some((t) => t.toLowerCase() === title.toLowerCase())
    let fits = true
    let key: SubjectKey | null = null
    if (isSelfPicture(item)) {
      // a picture of himself is never renamed or retitled
      seen.push(String(item.title ?? ''))
      continue
    }
    if (item.source) {
      // a new painting keeps the subject it really chose, real or imagined
      const subjectText = item.source.subject || item.subject || title
      const look = item.subjectKey || (isCoreSubject(subjectText) ? subjectText : undefined)
      fits = titleFitsPaint(title, subjectText, look, item.source.imagined)
      key = look && isCoreSubject(look) ? look : null
      if (!fits || used) {
        const at = Date.parse(item.at ?? '')
        const when = {
          hour: Number.isFinite(at) ? new Date(at).getHours() : Number(state.hour ?? 12),
          day: item.day ?? state.day,
          count: i,
        }
        item.title = uniqueTitle(fits ? title : subjectTitle(subjectText || 'a picture', when), seen, when)
        if (item.title !== title) changed.push(`"${title}" is now "${item.title}"`)
      }
    } else {
      const words = (item.subject ?? '').toLowerCase()
      const loose = SUBJECT_KEYS.map((k) => ({ k, at: words.indexOf(k) })).filter((e) => e.at >= 0)
      const named = loose.sort((a, b) => a.at - b.at)[0]?.k as SubjectKey | undefined
      key = named ?? (item.drawing ? readingOf(item.drawing).key : null)
      fits = key ? titleFits(title, key) : true
      if (key && (!fits || used)) {
        const at = Date.parse(item.at ?? '')
        const when = {
          hour: Number.isFinite(at) ? new Date(at).getHours() : Number(state.hour ?? 12),
          day: item.day ?? state.day,
          count: i,
        }
        item.title = uniqueTitle(fits ? title : subjectTitle(key, when), seen, when)
        changed.push(`"${title}" is now "${item.title}"`)
      }
    }
    seen.push(String(item.title ?? ''))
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

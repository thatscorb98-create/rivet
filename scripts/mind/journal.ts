import { sameSentence } from './decide'
import { localDateKey } from './apply'
import { planWindowOfTime } from './dayplan'
import { journalHasPlanWord, plainJournalText } from '../../shared/say'

/**
 * What goes in his journal for this block.
 *
 * The entry has to say something that the page does not already say. His spoken
 * line is on the page as his line, so the entry leaves it out: the sentences that
 * carry it are dropped, and the rest is kept. When nothing is left but a scrap,
 * his own thought goes in instead — never the line again, and never words he did
 * not write. If GLM gives nothing at all, his own words go in once, marked.
 */

export type JournalEntry = { text: string; source: 'glm' | 'own'; note: string }

const flat = (text: string): string => text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

/** The plan window a journal line belongs to, on the owner's clock. */
export const journalWindowOf = (at: string): string => {
  const ms = Date.parse(String(at ?? ''))
  if (!Number.isFinite(ms)) return ''
  return `${localDateKey(new Date(ms))}|${planWindowOfTime(at).at}`
}

/** True when the journal already says this line (word for word, plain). */
export function journalHasText(journal: { text?: string }[] | undefined, text: string): boolean {
  const key = flat(text)
  if (!key) return false
  return (journal ?? []).some((j) => flat(String(j?.text ?? '')) === key)
}

/** True when the journal already has an entry inside this five-minute block window. */
export function journalHasBlockEntry(
  state: { journal?: { at?: string; text?: string }[]; plan?: { startedAt?: string; endsAt?: string } | null },
  at: string,
): boolean {
  void at
  const start = Date.parse(String(state.plan?.startedAt ?? ''))
  const end = Date.parse(String(state.plan?.endsAt ?? ''))
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return false
  return (state.journal ?? []).some((j) => {
    const when = Date.parse(String(j?.at ?? ''))
    return Number.isFinite(when) && when >= start && when <= end
  })
}

/** One journal entry per block window, and never the same text twice. */
export function journalEntryAllowed(
  state: { journal?: { at?: string; text?: string }[]; plan?: { startedAt?: string; endsAt?: string } | null },
  text: string,
  at: string,
): boolean {
  if (!String(text ?? '').trim()) return false
  if (journalHasPlanWord(text)) return false
  if (journalHasText(state.journal, text)) return false
  if (journalHasBlockEntry(state, at)) return false
  return true
}

/** Remove duplicate journal text from the stored page, keeping the newest copy. */
export function tidyJournal(state: { journal?: { at?: string; block?: string; day?: number; text?: string; source?: string }[] }): string[] {
  const list = Array.isArray(state.journal) ? state.journal : []
  const seen = new Set<string>()
  const kept: typeof list = []
  const changes: string[] = []
  for (const entry of [...list].reverse()) {
    if (entry && typeof entry.text === 'string') {
      const fixed = plainJournalText(entry.text)
      if (fixed && fixed !== entry.text) {
        entry.text = fixed
        changes.push(`diary words: ${fixed.slice(0, 80)}`)
      }
    }
    if (entry && typeof entry.block === 'string') {
      const fixedBlock = plainJournalText(entry.block)
      if (fixedBlock && fixedBlock !== entry.block) {
        entry.block = fixedBlock
        changes.push(`diary note name: ${fixedBlock.slice(0, 60)}`)
      }
    }
    const key = flat(String(entry?.text ?? ''))
    if (!key || seen.has(key)) {
      changes.push(`dropped duplicate journal line "${String(entry?.text ?? '').slice(0, 60)}"`)
      continue
    }
    seen.add(key)
    kept.push(entry)
  }
  if (changes.length) state.journal = kept.reverse()
  return changes
}

/** The sentences of a paragraph, each with its own end mark. */
const sentences = (text: string): string[] =>
  (text.match(/[^.!?]+[.!?]*/g) ?? []).map((s) => s.trim()).filter(Boolean)

const MIN_OWN = 60

export function entryFor(args: {
  /** the paragraph GLM wrote, or null when it gave nothing */
  prose: string | null
  /** his own last thought or spoken line, for the fallback */
  own: string | null
  /** the last full journal entry, to see if this one repeats it */
  lastProse: string | null
  /** what he said out loud this block */
  say: string
}): JournalEntry | null {
  const prose = plainJournalText(args.prose ?? '')
  const own = plainJournalText(args.own ?? '')
  const say = flat(args.say)

  if (prose) {
    const again = args.lastProse ? sameSentence(prose, args.lastProse) : false
    // the entry is not allowed to say his spoken line again
    const kept = say.length > 24 ? sentences(prose).filter((s) => !flat(s).includes(say)) : sentences(prose)
    const text = kept.join(' ').trim()
    const dropped = kept.length < sentences(prose).length
    if (text.length >= MIN_OWN) {
      return {
        text: text.slice(0, 400),
        source: 'glm',
        note: dropped ? 'his spoken line was left out of it' : again ? 'close to the last entry, kept' : '',
      }
    }
    // too little is left: his own thought, when it is a different sentence
    if (own && flat(own) !== say && own.length > 24) {
      return { text: own.slice(0, 400), source: 'own', note: 'the prose only said what he had already said, so these are his own words' }
    }
    if (text) return { text: text.slice(0, 400), source: 'glm', note: 'his spoken line was left out of it' }
  }

  if (!own) return null
  return { text: own.slice(0, 400), source: 'own', note: 'no prose came back, so these are his own words' }
}

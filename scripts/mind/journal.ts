import { sameSentence } from './decide'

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
  const prose = args.prose?.replace(/\s+/g, ' ').trim() ?? ''
  const own = args.own?.replace(/\s+/g, ' ').trim() ?? ''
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

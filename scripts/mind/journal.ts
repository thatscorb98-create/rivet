import { sameSentence } from './decide'

/**
 * What goes in his journal for this block.
 *
 * The prose from GLM is never thrown away for being close to his spoken line:
 * it is kept and marked, because it is his own entry either way. If GLM gives
 * nothing, his own words go in once, marked as his, so the day is not lost.
 */

export type JournalEntry = { text: string; source: 'glm' | 'own'; note: string }

const flat = (text: string): string => text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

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
  if (prose) {
    const say = flat(args.say)
    const body = flat(prose)
    const near = say.length > 24 && body.includes(say)
    const again = args.lastProse ? sameSentence(prose, args.lastProse) : false
    return {
      text: prose,
      source: 'glm',
      note: near ? 'close to his spoken line, kept' : again ? 'close to the last entry, kept' : '',
    }
  }
  const own = args.own?.replace(/\s+/g, ' ').trim() ?? ''
  if (!own) return null
  return { text: own.slice(0, 400), source: 'own', note: 'no prose came back, so these are his own words' }
}

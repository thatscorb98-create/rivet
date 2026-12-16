/**
 * The four kinds of line, decided from the words themselves, before any model.
 *
 * Corbin's eighth item: a short line must be answered in a few seconds, and the
 * kinds must not mix. So the kind is read here, with no model call, and the rest
 * of the loop trusts it:
 *
 * - `command`: a thing to do. He does it, and says one short line about it.
 * - `question`: nothing to do. He answers from his real state and does not move.
 * - `talk`: a greeting, thanks or praise. One short warm line, no act.
 * - `mixed`: a greeting and a command in one line. He does the command and
 *   answers the greeting, in one reply, and never two acts.
 */

export type LineKind = 'command' | 'question' | 'talk' | 'mixed'

/** The words that ask for a thing to be done. */
const ORDER =
  /\b(go|goto|walk|sit|stand|paint|draw|water|plant|seed|sow|check|look|watch|see|lap|stop|halt|rest|think|pin|pick|carry|dig|rake|clear|build|mend|fix|bring|give|put|move|open|close|find|tidy|clean|make|add|buy|whittle|carve|cairn|float|skip|tend|cut|weave|hang|touch|sweep|search|read|google|browse)\b/i

/** The start of a line that asks about his state. */
const ASK = /^(what|why|how|where|when|who|which|whose|do you|does|are you|is there|was there|did you|have you|will you)\b/i

/** A greeting, thanks or praise. */
const GREETING =
  /^(hi|hey|hello|yo|morning|good morning|afternoon|good afternoon|evening|good evening|night|good night|thanks|thank you|that's|thats|you|nice|lovely|beautiful|well done|good job|great|lovely|cool)\b/i
const PRAISE = /\b(well done|good job|nice work|you did well|i like it|proud of you|that is good|that's good|beautiful|lovely)\b/i

/** A greeting at the front of the line, which may sit beside a command. */
const greets = (line: string): boolean => {
  const first = line.split(/[,.!;]/)[0] ?? ''
  return GREETING.test(first.trim()) || PRAISE.test(line)
}

/**
 * What kind of line this is, from the words alone.
 *
 * Order matters. A stop is always a command. A line with a real thing to do is a
 * command, or mixed when it also greets him. A line that only asks about him is
 * a question, and everything else he hears is talk.
 */
export function kindOf(text: string): LineKind {
  const line = String(text ?? '')
    .replace(/[“”"'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!line) return 'talk'
  const lower = line.toLowerCase()
  if (/^(stop|halt|wait|hold on)\b/i.test(lower)) return 'command'
  const order = ORDER.test(lower)
  const hello = greets(lower)
  // A line that opens with a question word asks about him, whatever verbs are
  // in it: "what do you think of the pond" is not a command to think. This is
  // checked first, so a question can never be read as an order.
  if (ASK.test(lower)) return 'question'
  const ask = /\b(what|why|how|where|when|who|which)\b/.test(lower)
  // a thing to do with a greeting or a question in it is a mixed line: he does
  // the one thing and answers the other half in the same reply
  if (order && (hello || ask)) return 'mixed'
  if (order) return 'command'
  if (ask || lower.includes('?')) return 'question'
  if (hello) return 'talk'
  return 'talk'
}

/** A command, and a greeting too, with one thing to do. */
export const isMixed = (text: string): boolean => kindOf(text) === 'mixed'

/** A line with a thing to do in it. */
export const asksForWork = (text: string): boolean => {
  const k = kindOf(text)
  return k === 'command' || k === 'mixed'
}

/** The greeting part of a line, when it has one. */
export function greetingOf(text: string): string {
  const line = String(text ?? '').trim()
  const first = line.split(/[,.!;]/)[0] ?? ''
  if (GREETING.test(first.trim()) || PRAISE.test(line.toLowerCase())) return first.trim()
  return ''
}

/**
 * Plain-words guard for feelings.
 *
 * Corbin asked for plain feelings, with no meters, panels or numbers on the
 * page or in his diary. A model can still echo a score like "my mood is 1 out
 * of 1", "joy 80 percent" or "energy level 5". These helpers find that class
 * of phrasing and put the words back into plain sentences.
 */

const NUMBER_WORD =
  '(?:\\d+(?:\\.\\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)'
// A value that is a meter reading, not a clock time (14:30), a date (2026-12-22),
// a day (day 16) or an ordinary count after a noun.
const VALUE = `(?<![\\w:\\-])${NUMBER_WORD}(?![\\w:\\-])`
const FEELING =
  '(?:mood|energy|joy|calm|wonder|fullness|sadness|anger|fear|happiness|stress|fatigue|comfort|contentment|score|level|rating|meter|gauge)'

const METER_PATTERNS: RegExp[] = [
  // "out of 1", "out of 100", "out of ten" (but not "out of my hands")
  new RegExp(`\\bout\\s+of\\s+${VALUE}\\b`, 'i'),
  // "1 out of 1", "1/1", "7 / 10"
  new RegExp(`\\b${VALUE}\\s*(?:\\/|out\\s+of)\\s*${VALUE}\\b`, 'i'),
  // "80 percent", "80%"
  new RegExp(`\\b${VALUE}\\s*(?:%|percent\\b)`, 'i'),
  // "mood is 1", "my mood is 1 out of 1", "joy: 80", "energy level 5"
  new RegExp(`\\b${FEELING}\\b\\s*(?:(?:is|was|are|were|at|of)\\s*)?(?:(?:level|score|meter|rating)\\s*)?(?:[:=]\\s*)?${VALUE}`, 'i'),
  // "level 5", "score: 7", "meter 3"
  new RegExp(`\\b(?:level|score|meter|scale|rating|rate)\\b\\s*(?:is|was|at|:|=)?\\s*${VALUE}\\b`, 'i'),
  // "7 on a ten point scale"
  new RegExp(`\\b${VALUE}\\s*(?:on\\s+a?\\s*(?:one|five|ten)[- ]point\\s*scale|point\\s*scale)\\b`, 'i'),
]

const clean = (value: unknown): string => String(value ?? '').replace(/\s+/g, ' ').trim()

/** True when the text reads like a meter, score or level instead of plain words. */
export function meterFault(raw: unknown): string {
  const text = clean(raw)
  if (!text) return ''
  for (const re of METER_PATTERNS) if (re.test(text)) return 'text reads like a meter'
  return ''
}

/** True when the text carries meter phrasing. */
export function hasMeter(raw: unknown): boolean {
  return meterFault(raw) !== ''
}

const sentenceParts = (text: string): string[] => text.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text]

const CLAUSE_SPLIT = /(,\s*(?:and|but|so)\b\s*|;\s*|\s+(?:and|but|so|because|with|while)\s+|,\s*)/i

/** Remove meter clauses from a sentence and keep its real words. */
function repairSentence(sentence: string): string {
  if (!hasMeter(sentence)) return sentence
  // The diary sentence already names the feeling in words. Put the feeling
  // first and drop the meter tail, without inventing a different feeling.
  const feel = sentence.match(/\bRight now I feel ([a-z]+) most of all,\s*and (?:my )?mood is [^.!?]+/i)
  if (feel?.[1]) return sentence.replace(/\bRight now I feel ([a-z]+) most of all,\s*and (?:my )?mood is [^.!?]+/i, (_m, key: string) => `Right now ${key} is the strongest of what I feel`)
  const end = sentence.match(/[.!?]+$/)?.[0] ?? ''
  const body = sentence.replace(/[.!?]+$/, '')
  const parts = body.split(CLAUSE_SPLIT)
  let out = ''
  let sep = ''
  for (let i = 0; i < parts.length; i += 2) {
    const clause = (parts[i] ?? '').trim()
    if (clause && !hasMeter(clause)) out += (out ? sep : '') + clause
    sep = parts[i + 1] ?? ' '
  }
  out = out.replace(/\s+([,.;:!?])/g, '$1').replace(/[\s,;:]+$/g, '').trim()
  return out ? out + end : ''
}

/**
 * Put meter phrasing back into plain words. Real sentences and real clauses
 * stay; only the meter clause is removed, and the diary's own feeling sentence
 * is reworded with the feeling already named there. Idempotent.
 */
export function repairMeterText(raw: unknown): string {
  const text = clean(raw)
  if (!text || !hasMeter(text)) return text
  const kept = sentenceParts(text)
    .map(repairSentence)
    .filter(Boolean)
  return clean(kept.join(' '))
}

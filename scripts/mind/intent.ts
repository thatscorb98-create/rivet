import { SPOTS, type SpotKey } from '../../shared/zoo'
import { SUBJECT_KEYS } from '../../shared/subjects'
import { askNvidia } from './model'

/**
 * What the person really asked for, read from the way a person talks.
 *
 * Corbin writes like a person: "hey why don't you go paint a dog", "go sit on
 * the bench", "how do you feel about this island would you like anything
 * added", "think about this". A question can be a command, and a joke or a hint
 * is still a wish. Fixed phrases are not enough for that, so this is one cheap
 * model call: it reads the line and returns the act, never a sentence about the
 * act. Everything it returns is checked against the yard before he does it.
 */

export type IntentAct =
  | 'walk'
  | 'sit'
  | 'paint'
  | 'look'
  | 'think'
  | 'answer'
  | 'pin'
  | 'plant'
  | 'water'
  | 'lap'

const ACTS: IntentAct[] = ['walk', 'sit', 'paint', 'look', 'think', 'answer', 'pin', 'plant', 'water', 'lap']

export type Intent = {
  act: IntentAct
  /** a real place key, when the act needs one */
  place?: SpotKey
  /** a subject the easel can paint */
  subject?: string
  /** a thing in the yard, for a look */
  what?: string
  /** his own line back to the person, for talk */
  reply?: string
  /** one plain thought he really has about it */
  thought?: string
  /** one plain sentence about the real thing, for the bulletin */
  note?: string
  /** what he is doing, in a few words, for the strip */
  doing: string
}

const spotKeys = SPOTS.map((s) => s.key)
const spotList = SPOTS.map((s) => `${s.key} (${s.label})`).join(', ')

const clean = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''

const sentenceEnd = (v: string): string => v.replace(/[\s,;:]+$/, '')

/**
 * The intent out of the model's answer, checked against the yard.
 *
 * A line that names a place the yard does not have, or an act the yard does not
 * do, is not used. Nothing is guessed here: a bad answer returns null and the
 * caller falls back to the words themselves.
 */
export function parseIntent(raw: string): Intent | null {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  let body: Record<string, unknown>
  try {
    body = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>
  } catch {
    return null
  }
  const act = clean(body.act, 20).toLowerCase() as IntentAct
  if (!ACTS.includes(act)) return null

  const placeRaw = clean(body.place, 30).toLowerCase()
  const place = spotKeys.find((k) => k === placeRaw) ?? (placeRaw ? spotKeys.find((k) => placeRaw.includes(k)) : undefined)
  const subjectRaw = clean(body.subject, 30).toLowerCase()
  const subject = SUBJECT_KEYS.find((k) => k === subjectRaw) ?? SUBJECT_KEYS.find((k) => subjectRaw.includes(k))
  const reply = sentenceEnd(clean(body.reply, 200))
  const thought = sentenceEnd(clean(body.thought, 180))
  const note = sentenceEnd(clean(body.note, 120))
  const doing = clean(body.doing, 80)

  // talk with no words is not an answer: the caller falls back
  if (act === 'answer' && !reply) return null
  // a paint with no subject he can paint is not a paint
  if (act === 'paint' && !subject) return null

  const doingOf: Record<IntentAct, string> = {
    walk: place ? `walking to ${spotListOf(place)}` : 'walking out into the yard',
    sit: place ? `sitting at ${spotListOf(place)}` : 'sitting down',
    paint: `painting ${subject ?? 'a picture'} at the easel`,
    look: place ? `looking around ${spotListOf(place)}` : 'looking at something closely',
    think: 'standing still, turning it over',
    answer: 'answering him in the chat',
    pin: 'pinning a line on the board',
    plant: 'planting a seed in the pot',
    water: 'watering the seed pot',
    lap: 'walking one lap of the yard',
  }

  return {
    act,
    place,
    subject,
    what: clean(body.what, 40),
    reply: reply || undefined,
    thought: thought || undefined,
    note: note || undefined,
    doing: doing || doingOf[act],
  }
}

const spotListOf = (key: SpotKey): string => SPOTS.find((s) => s.key === key)?.label ?? key

/**
 * One cheap call: what does this line really ask of him?
 *
 * The answer is the act, not a sentence about the act. `null` means the model
 * gave nothing usable, and the caller must still do something with the line.
 */
export async function readIntent(text: string, where: string, when: string): Promise<Intent | null> {
  const system = [
    'You are Rivet, a small robot alone in a yard on a small island.',
    'The person writes to you the way a person talks. A question can be a command.',
    '"why don\'t you go paint a dog" means: paint a dog now.',
    '"go sit on the bench" means: act is sit, place is seat. If the line says to sit, or to go to a seat and stay there, the act is sit and never walk.',
    '"how do you feel about this island, would you like anything added" means: answer him in your own words with a real opinion, and say what you want added, if anything.',
    '"think about this" means: stand still for a while, turn it over, and put one plain thought about it on the board.',
    'A hint, a joke, a "maybe try" is still a wish: do the real thing.',
    'Never answer that you do not understand, and never ignore the line.',
    'Answer with JSON only, no other words:',
    '{"act":"walk|sit|paint|look|think|answer|pin|plant|water|lap","place":"a place key","subject":"a subject","what":"a thing","reply":"one plain line in your own words","thought":"one plain thought you really have","note":"one plain sentence for the board","doing":"what you are doing, four words at most"}',
    `Places you can walk to: ${spotList}.`,
    `Subjects you can paint: ${SUBJECT_KEYS.join(', ')}.`,
    'For a paint, "what" is the thing he named, in his words: "a dog", "a cat". That is the name on the picture.',
    'Use "answer" only when the line holds no act at all: then "reply" says your one plain line back.',
    'Use "think" when he asks you to think: "thought" is one plain thought and "note" is one plain sentence for the board.',
    'No poetry, no riddles, no questions about meaning. Only a real thing in your yard.',
  ].join(' ')

  const user = [`You are at ${where}, ${when}.`, `The person wrote: "${text.replace(/\s+/g, ' ').trim().slice(0, 300)}"`].join('\n')

  const call = await askNvidia(system, user, 'decision')
  if (!call.text) return null
  return parseIntent(call.text)
}

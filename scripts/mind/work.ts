import type { Ask, ChatLine, CreatureState } from '../../shared/types'
import { spotOf, type SpotKey } from '../../shared/zoo'
import { SUBJECT_KEYS } from '../../shared/subjects'
import { localIntent } from './intent'
import { kindOf } from '../../shared/lines'
import { cannotLineFor, greetingAnswer, questionAnswer, talkAnswer } from '../../shared/answers'
import { placeForSit, placeInText, placeLabelOf } from '../../shared/places'
import { cleanLookupQuery } from '../../shared/lookup'

/**
 * The person's words turned into work.
 *
 * Corbin writes one line on the page: "can you do a lap around the yard". It
 * reaches the yard as a request, and this file is what reads it back. A request
 * is a job for him only when it came from the person and it is not finished, so
 * his own questions wait for their answer and never become work.
 *
 * The words are matched against the actions the yard really has. If nothing
 * matches, `readWork` says so plainly and the request is closed with the reason,
 * never left open.
 */

const flat = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** True while the person's request is still waiting on him. */
export const isWork = (ask: Ask): boolean => {
  if ((ask.from ?? 'him') !== 'person') return false
  const answer = ask.answer ?? 'open'
  return (
    answer !== 'done' && answer !== 'no' && answer !== 'closed' && answer !== 'expired' && answer !== 'couldnot'
  )
}

/** The person's requests that are a job for him now, oldest first. */
export const workOf = (state: CreatureState): Ask[] =>
  (state.requests ?? []).filter(isWork).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))

/** One job for him, read out of the person's words. */
export type Work = {
  action: 'lap' | 'walk' | 'sit' | 'look' | 'lookup' | 'paint' | 'pots' | 'water' | 'plant' | 'cleanyard'
  params: Record<string, string>
  /** what it is, in a few words, for the log and the page */
  what: string
  /** where he has to be for it, when that is not where he stands */
  place?: SpotKey
}

/** The whole yard walked in order, as one go. */
export const LAP_ROUTE: SpotKey[] = [
  'house',
  'park',
  'tree',
  'garden',
  'path',
  'pond',
  'reeds',
  'pondtree',
  'house',
]

/** One leg of the lap: where it ends, how long it really takes, and what is there. */
export type LapLeg = { place: SpotKey; secs: number; what: string }

/**
 * One leg is the walk across the yard at his own pace, and then the time he
 * stands at the place and looks at it. Twenty seconds at least, forty at most.
 */
const legSecs = (from: SpotKey, to: SpotKey): number => {
  const a = spotOf(from)
  const b = spotOf(to)
  const units = Math.hypot(b.x - a.x, b.z - a.z)
  return Math.max(20, Math.min(40, Math.round(units / 2.6) + 14))
}

/** The lap, leg by leg. Each leg is a real walk of twenty to forty seconds. */
export const lapLegs = (): LapLeg[] => {
  const legs: LapLeg[] = []
  for (let i = 1; i < LAP_ROUTE.length; i++) {
    const from = LAP_ROUTE[i - 1]
    const to = LAP_ROUTE[i]
    legs.push({ place: to, secs: legSecs(from, to), what: `walking from ${labelOf(from)} to ${labelOf(to)}` })
  }
  return legs
}

export const labelOf = (key: SpotKey): string => spotOf(key).label

/** The length of the lap, in seconds: three minutes or so. */
export const lapSecs = (): number => lapLegs().reduce((n, leg) => n + leg.secs, 0)

/** The place the person named, by the words he used, from the world state. */
export function placeIn(text: string, state?: CreatureState): SpotKey | null {
  return placeInText(text, state)
}

/**
 * One request, read. The order matters: a lap is a lap before it is a walk, and
 * a name in the words wins over what kind of thing it sounds like.
 */
export function readWork(text: string, state?: CreatureState): Work | null {
  const t = flat(text)

  // The yard cleanup command. Corbin wrote "clean the yard" and "clean your
  // yard" on 2026-12-15, and "tidy up" is the same real job. The garden bed is
  // his food garden and stays out of this: the tidy acts clear loose sticks,
  // stones and yard weeds, then sweep the flat stone path.
  if (/\b(clean|tidy|clear)\b/.test(t) && (/\b(yard|park|ground)\b/.test(t) || /\b(clean|tidy)\s+up\b/.test(t)))
    return { action: 'cleanyard', params: {}, what: 'cleaning up the yard' }

  if (/\blap\b|\bcircuit\b|\bwalk the yard\b|\bwalk round\b|\bwalk around\b|\baround the yard\b|\bround the yard\b|\ball the way round\b/.test(t))
    return { action: 'lap', params: {}, what: 'a lap round the yard' }

  // looking one thing up at the internet cafe computer: "look up example.com",
  // "go to the internet cafe and search for cats". Read-only, one page.
  if (/\b(look up|lookup|search for|search|read about|find out about|google)\b/.test(t)) {
    const query = cleanLookupQuery(text)
    if (query) return { action: 'lookup', params: { query }, what: `looking up ${query}`, place: 'netcafe' }
  }

  if (/\bwater\b|\bwatering\b/.test(t))
    return { action: 'water', params: {}, what: 'watering the seed pot', place: 'house' }

  if (/\bpaint\b|\bdraw\b|\bpicture\b|\bcanvas\b/.test(t)) {
    const subject = SUBJECT_KEYS.find((k) => t.includes(k))
    return {
      action: 'paint',
      params: subject ? { subject } : {},
      what: subject ? `a picture of ${subject}` : 'a picture',
      place: 'studio',
    }
  }

  if (/\bpot\b|\bplant\b|\bgrow\b|\bseed\b/.test(t))
    return { action: 'pots', params: {}, what: 'the pots', place: 'house' }

  if (/\bsit\b|\brest\b|\bsettle\b/.test(t)) {
    const place = placeForSit(text, state) ?? 'seat'
    return { action: 'sit', params: {}, what: `sitting at ${placeLabelOf(state, place)}`, place }
  }

  const place = placeIn(t, state)
  if (/\bwatch\b|\blook\b|\bsee\b|\bcheck\b|\bvisit\b|\bstand\b/.test(t)) {
    const where = place ?? 'pond'
    const label = placeLabelOf(state, where)
    return {
      action: 'look',
      params: { at: label },
      what: `looking at ${label}`,
      place: where,
    }
  }

  if (place && /\b(go|goto|walk|move|head|visit|come|take|be)\b/.test(t)) {
    return { action: 'walk', params: { to: place }, what: `walking to ${placeLabelOf(state, place)}` }
  }

  // a walk that names a place this yard does not have is not a walk to the middle.
  // Corbin wrote "Walk to the furthest corner" and was told "on my way to the
  // middle": the words name no real place, so the request says so instead.
  if (/\b(to the|towards? the|to a|corner|far end|further|furthest|farthest|beach|hill|gate|roof|road)\b/.test(t))
    return null
  if (/\bwalk\b|\bgo\b|\bmove\b|\bwander\b|\bstretch\b/.test(t))
    return { action: 'walk', params: { to: 'middle' }, what: 'walking out into the yard' }

  return null
}

/**
 * The thing the person named to paint, in his own words.
 *
 * "go paint a dog" is `a dog`, and "can you paint me a cat" is `a cat`. The
 * painting is titled with this, so the person sees the thing he asked for and
 * never a title the code made up.
 */
export function thingToPaint(text: string): string {
  const line = text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const after = line.match(/\b(?:paint|draw)\b(.*)$/)
  if (!after) return ''
  const skip = new Set(['me', 'us', 'him', 'her', 'them', 'please', 'for', 'now', 'can', 'could', 'you', 'go', 'will', 'would', 'just'])
  const generic = new Set([
    'picture',
    'pictures',
    'painting',
    'paintings',
    'drawing',
    'drawings',
    'image',
    'images',
    'something',
    'anything',
    'whatever',
    'it',
    'that',
    'this',
    'one',
    'thoughts',
    'thought',
    'ideas',
    'mind',
    'inside',
  ])
  const raw = after[1]
    .split(' ')
    .filter((w) => w && !skip.has(w))
  if (!raw.length) return ''
  // "paint something", "paint a picture from your thoughts": no thing named,
  // so the easel chooses from his own inner life
  const firstMeaningful = /^(a|an|the)$/.test(raw[0]) ? raw[1] ?? '' : raw[0]
  if (!firstMeaningful || generic.has(firstMeaningful)) return ''
  const cut = raw.slice(0, 6).join(' ').split(/\s+(?:in|on|at|with|for|from|and|of|that|which|while|when)\b/)[0]
  const words = cut.split(' ').filter(Boolean).slice(0, 4)
  if (!words.length) return ''
  const phrase = words.join(' ')
  return /^(a|an|the)\b/.test(phrase) ? phrase : `a ${phrase}`
}

/** What he says when the yard has no action for the person's words. */
export const cannotLine = (text: string): string =>
  `There is nothing in the yard that does "${text.replace(/\s+/g, ' ').trim().slice(0, 90)}", so he said so.`

/** The line the page shows under the request: what he did, and when. */
export const didLine = (ask: Ask): string => {
  if (!ask.did) return ''
  const when = ask.doneAt ? new Date(ask.doneAt) : null
  const clock = when ? `day ${when.getUTCDate()}, ${String(when.getUTCHours()).padStart(2, '0')}:${String(when.getUTCMinutes()).padStart(2, '0')}` : ''
  return ask.said ? `${ask.did} He said: "${ask.said}" (${clock} UTC)` : `${ask.did} (${clock} UTC)`
}


/** The person's newest waiting line. When two arrive together, the newest wins. */
export const newestWork = (state: CreatureState): Ask | null => workOf(state).at(-1) ?? null

/**
 * One plain line he says the moment he takes the person's line, with no model.
 *
 * It is written into the chat at once, so the person sees a result in seconds
 * even when the act itself takes a little longer.
 */
export function lineReply(text: string, state?: CreatureState): string {
  // The kind is decided from the words, with no model call. A question is
  // answered from his real state, talk gets a short warm line, and a mixed line
  // is answered for its greeting half in one short sentence.
  const kind = kindOf(text)
  if (kind === 'question') return state ? questionAnswer(text, state) : seenReply(text)
  if (kind === 'talk') return state ? talkAnswer(text, state) : seenReply(text)
  // A command gets NO line here. Corbin saw "on my way to the middle" twice for a
  // question, and a promise line for a command that then did nothing. The line a
  // command gets is the act's own words, said once the act has really run.
  if (kind === 'command') {
    const w = readWork(text, state)
    if (!w) return state ? cannotLineFor(text, state) : 'I cannot find that in my yard, so I did not go.'
    return ''
  }
  if (kind === 'mixed') return state ? greetingAnswer(text, state) : seenReply(text)
  return seenReply(text)
}

/** A plain line about a real thing, when there is no state to answer from. */
const seenReply = (text: string): string => {
  const local = localIntent(text)
  return local?.reply || 'I heard you.'
}

/**
 * Take the person's waiting lines, once, newest first.
 *
 * - The newest line is the one he acts on now.
 * - An older line that is still open gets one plain line in the chat, so it is
 *   answered and never lost.
 * - A line already taken is not taken again: `takenAt` is the mark.
 *
 * The chat lines it returns are written by the caller, in order.
 */
export function takeLines(state: CreatureState, at: string): { taken: Ask | null; chat: ChatLine[] } {
  const open = workOf(state)
  if (!open.length) return { taken: null, chat: [] }
  const newest = open[open.length - 1]
  const chat: ChatLine[] = []
  for (const old of open.slice(0, -1)) {
    if (old.takenAt) continue
    old.takenAt = at
    old.answer = 'closed'
    old.doneAt = at
    old.did = 'he read it, and did the newer line first'
    const words = old.text.replace(/\s+/g, ' ').trim().slice(0, 80)
    chat.push({ at, from: 'him', text: `I read your earlier line too: "${words}". I am doing the newer one first.` })
  }
  let taken: Ask | null = null
  if (!newest.takenAt) {
    newest.takenAt = at
    taken = newest
    // A line that the chat already answered keeps its one reply: the same line is
    // never answered twice when the act takes it.
    if (!newest.replied) {
      // A command says nothing here, even when the yard has no act for it: the
      // honest line is written by obey after it checks the yard, so one order gets
      // exactly one reply and never a refusal twice.
      const reply = kindOf(newest.text) === 'command' ? '' : lineReply(newest.text, state)
      if (reply) {
        chat.push({ at, from: 'him', text: reply })
        // The answer is marked on the line itself, so the act that obeys it does not
        // answer it a second time. Corbin saw the same sentence twice in a row.
        newest.replied = reply
      }
    }
  }
  return { taken, chat }
}

/**
 * How long a running act may hold the person's line back.
 *
 * One case only: a painting on the easel. The drawing pass finishes, capped at
 * fifteen seconds, the painting is saved as a real painting, and the line is
 * taken straight after. A walk, a look, a sit, a thought or a wish holds
 * nothing back, and returns 0.
 */
export const preemptWaitFor = (activity: string, painting = false): number =>
  painting && /\b(paint|draw|easel|canvas)/i.test(activity) ? 15_000 : 0

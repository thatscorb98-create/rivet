import type { CreatureState } from './types'
import { SPOTS, spotOf } from './zoo'
import { seenFrom } from './yard'
import { builtOf, buildOf, wishesOf } from './mind'
import { statueOf } from './statue'
import type { YardChange } from './changes'

/**
 * What he says back, from his real state and with no model call.
 *
 * Corbin's eighth item: a short line must be answered in a few seconds, and a
 * question must never start an act. So the words come from what is really true
 * of him at this moment: where he stands, what he is doing, the hour, his own
 * feelings, and the things that are really in his yard.
 *
 * Every line is short, in his voice, and has a real thing in it. No cheerful
 * filler, no excuses, and nothing about being a program.
 */

const FALLBACK = 'I am here in the yard.'

const lightWords = (hour: number): string =>
  hour < 5
    ? 'deep night'
    : hour < 7
      ? 'first light'
      : hour < 11
        ? 'morning'
        : hour < 15
          ? 'midday'
          : hour < 18
            ? 'late afternoon'
            : hour < 21
              ? 'dusk'
              : 'night'

const flat = (text: string): string =>
  ` ${String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9' ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `

const placeOf = (state: CreatureState): string => spotOf(state.place).label

/** The nearest real thing he can see from where he stands, in a few words. */
function nearThing(state: CreatureState): { name: string; note: string } | null {
  const spot = spotOf(state.place)
  const things = seenFrom(spot.x, spot.z, 9).filter((t) => t.kind !== 'sky' && t.kind !== 'light')
  return things[0] ? { name: things[0].name, note: things[0].note } : null
}

/**
 * The real thing in the yard that the question names, if it names one.
 *
 * Corbin asked "why do you keep staring at the tree" and was told about a walk.
 * A question that names a thing is answered about that thing, so the name is
 * looked up in the yard he really has.
 */
function namedThing(t: string): { name: string; note: string } | null {
  const words = ` ${t.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()} `
  for (const spot of SPOTS) {
    for (const thing of seenFrom(spot.x, spot.z, 40)) {
      if (thing.kind === 'sky' || thing.kind === 'light') continue
      const bare = thing.name.replace(/^the /i, '').toLowerCase()
      if (bare.length > 2 && words.includes(` ${bare} `)) return { name: thing.name, note: thing.note }
      // "the tree" is the big tree: one long word of its name is enough
      const bit = bare.split(' ').find((w) => w.length >= 4 && words.includes(` ${w} `))
      if (bit) return { name: thing.name, note: thing.note }
    }
  }
  return null
}

const cap = (text: string): string => (text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : text)

/** How he really feels, in words, from his own three numbers. */
export function feelingWords(state: CreatureState): string {
  const f = state.feelings
  if (!f) return 'Nothing is wrong.'
  const low = f.energy < 0.3 || f.joy < 0.3
  const high = f.joy > 0.7
  const calm = f.calm > 0.6
  // one sentence each, so a feeling answer stays short
  if (high && calm) return 'Glad, and quiet with it.'
  if (high) return 'Glad today, and a little restless.'
  if (low && calm) return 'Quiet, and tired at the edges.'
  if (low) return 'Flat today, and slow with it.'
  if (calm) return 'Quiet, and nothing is wrong.'
  return 'In the middle of things, and nothing is wrong.'
}

/**
 * A question, answered from his real state.
 *
 * Nothing here moves him and nothing starts an act: the answer is read from the
 * same values the page shows, so the two cannot disagree.
 */
export function questionAnswer(text: string, state: CreatureState, changes: YardChange[] = []): string {
  const t = flat(text)
  const place = placeOf(state)
  const doing = (state.activity ?? '').replace(/\s+/g, ' ').trim()
  if (/\bwhat are you doing\b|\bwhat are you up to\b|\bwhat is he doing\b|\bwhat s going on\b/.test(t))
    return doing ? `I am ${doing}. I am at ${place}.` : `I am standing at ${place}, and I am not in the middle of anything.`
  if (/\bhow do you feel\b|\bhow are you feeling\b|\bhow are you\b|\bfeel about\b/.test(t))
    return `${feelingWords(state)} I am at ${place}, in the ${lightWords(state.hour)}.`
  if (/\byour yard\b|\bin the yard\b|\bwhat is there\b|\bwhat have you got\b|\bwhat do you have\b/.test(t)) {
    const pots = builtOf(state).filter((w) => buildOf(w.build)?.key === 'pot')
    const statue = statueOf(state)
    const names = ['the house', 'the pond with its reeds', 'the big tree', 'the open park', 'the garden bed', 'the flat stone path']
    const mine = [
      ...(pots.length ? ['the seed pot you can plant in'] : []),
      ...(statue ? [`the statue of ${statue.subject} in the sand`] : []),
      ...(changes.length ? [`the ${changes.length} thing${changes.length === 1 ? '' : 's'} I have changed myself`] : []),
    ]
    return `In the yard there is ${names.slice(0, 4).join(', ')}. ${mine.length ? `And mine: ${mine.join(', ')}.` : 'That is all of it so far.'}`
  }
  if (/\bwhat did you (make|paint|write)\b|\bwhat have you made\b/.test(t)) {
    const made = ((state as unknown as { made?: { kind?: string; title?: string }[] }).made ?? []).filter((m) => m.kind === 'painting')
    const last = made[made.length - 1]
    return last?.title ? `My last picture is ${last.title}. It is on the easel, or in what I made.` : 'I have not made a picture yet.'
  }
  if (/\bwhat time is it\b|\bwhat hour\b|\bwhat day is it\b/.test(t))
    return `Day ${state.day}, ${lightWords(state.hour)}. I am at ${place}.`
  if (/\bwhere are you\b/.test(t)) {
    const near = nearThing(state)
    return `I am at ${place}. ${near ? `Near me is ${near.name}.` : ''}`
  }
  // a question that names a real thing is answered about that thing, and about
  // his own wonder and mood: never a line about where he is going
  const named = namedThing(t)
  if (named && /\b(why|what|watching|staring|looking|look|keep|think)\b/.test(t)) {
    const wonders = (state as unknown as { wonders?: { what?: string }[] }).wonders ?? []
    const bare = named.name.replace(/^the /i, '').toLowerCase()
    const times = wonders.filter((w) => (w.what ?? '').toLowerCase().includes(bare)).length
    const mood = feelingWords(state).replace(/\.$/, '').toLowerCase()
    const again = times >= 2 ? `I keep coming back to it, ${times} times now.` : 'I have been looking at it a while.'
    return `${cap(named.name)}: ${named.note}. ${again} I feel ${mood}.`
  }
  const near = nearThing(state)
  if (near) return `I am at ${place}, in the ${lightWords(state.hour)}. ${cap(near.name)}: ${near.note}.`
  return `I am at ${place}, in the ${lightWords(state.hour)}.`
}

/**
 * A greeting, thanks or praise, in his own voice.
 *
 * Short, warm, and with one real thing in it. He does not start an act, and he
 * does not say sorry or promise anything.
 */
export function talkAnswer(text: string, state: CreatureState): string {
  const t = flat(text)
  const place = placeOf(state)
  const light = lightWords(state.hour)
  const near = nearThing(state)
  const where = near ? `${place}, and ${near.name} is there` : place
  const thanks = /\b(thank|thanks|well done|good job|nice work|you did well|proud|beautiful|lovely|like it)\b/.test(t)
  if (thanks) return `Thank you. I am at ${where}, in the ${light}.`
  const hello = /^(hi|hey|hello|yo|morning|good morning|afternoon|good afternoon|evening|good evening|night|good night)\b/.test(t.trim())
  if (hello) return `${cap(greetingWord(t.trim()))} I am at ${where}, in the ${light}.`
  if (near) return `I am at ${where}, in the ${light}. ${cap(near.note)}.`
  return `I am at ${where}, in the ${light}.`
}

const greetingWord = (text: string): string =>
  /^(morning|good morning)/.test(text)
    ? 'Morning.'
    : /^(afternoon|good afternoon)/.test(text)
      ? 'Good afternoon.'
      : /^(evening|good evening)/.test(text)
        ? 'Evening.'
        : /^(night|good night)/.test(text)
          ? 'Night.'
          : /^(hi|hey|hello|yo)/.test(text)
            ? 'Hello.'
            : 'Hello.'

/**
 * The greeting of a mixed line, answered in one short sentence of its own.
 *
 * One sentence only: the command's own line comes after it, so the whole reply
 * to a mixed line is two short sentences and never a paragraph.
 */
export function greetingAnswer(text: string, state: CreatureState): string {
  const place = placeOf(state)
  const near = nearThing(state)
  const where = near ? `${place}, and ${near.name} is there` : place
  const word = greetingWord(String(text ?? '').toLowerCase().trim()).replace(/\.$/, '')
  return `${word}, I am at ${where}, in the ${lightWords(state.hour)}.`
}

/** His one short line about a question, a remark, or nothing at all. */
export function answerOf(text: string, state: CreatureState, changes: YardChange[] = []): string {
  const line = String(text ?? '').trim()
  if (!line) return FALLBACK
  // only the words that ask about him get an answer about him; a command is
  // answered by the act, and never by a question's answer
  return /[?]/.test(line) || /^(what|why|how|where|when|who|which)/i.test(line)
    ? questionAnswer(line, state, changes)
    : talkAnswer(line, state)
}

/** The places he can name, so a test can prove an answer is one of them. */
export const placeNames = (): string[] => SPOTS.map((s) => s.label)

/** The built things he really has, for the yard answer. */
export const builtNames = (state: CreatureState): string[] =>
  wishesOf(state)
    .filter((w) => w.status === 'built')
    .map((w) => buildOf(w.build)?.name ?? '')
    .filter(Boolean)

/**
 * One real thought, from his own state, when no model wrote one.
 *
 * Corbin saw a card where the thought was only the act again, with "You" turned
 * into "I": ACTION "You stood at the easel and did nothing at all for a while",
 * THOUGHT "I stood at the easel and did nothing at all for a while". A thought is
 * about a real thing, so it comes from the thing he keeps wondering about, or the
 * thing beside him, or the mood he is really in. Never from the act.
 */
export function thoughtLine(state: CreatureState): string {
  const host = state as unknown as { wonders?: { what?: string }[] }
  const wonder = [...(host.wonders ?? [])].reverse().find((w) => (w.what ?? '').trim())
  if (wonder?.what) return `The ${String(wonder.what).replace(/^the /i, '')} is still on my mind.`
  const near = nearThing(state)
  if (near) return `${cap(near.name.replace(/^the /i, 'The '))}: ${near.note}.`
  const mood = (state as unknown as { moodHold?: { line?: string } }).moodHold?.line?.trim()
  if (mood) return mood
  return ''
}

/**
 * The plain reason a command cannot be done, in his voice.
 *
 * Corbin wrote "Walk to the furthest corner" and got "I heard you." and no act. A
 * line the yard cannot do says so, says what it could not find, and names the real
 * places it does know.
 */
export function cannotLineFor(text: string, state: CreatureState): string {
  const line = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 80)
  const places = SPOTS.filter((s) => s.key !== 'middle')
    .slice(0, 5)
    .map((s) => s.label.replace(/^the /, 'the '))
  const here = spotOf(state.place).label
  return `I cannot find "${line}" in my yard, so I did not go. I am at ${here}, and I know ${places.slice(0, 3).join(', ')} and ${places[3] ?? 'the pond'}.`
}

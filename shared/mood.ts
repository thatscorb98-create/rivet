import type { CreatureState, DecisionRecord } from './types'

/**
 * A small inner read of how the day is going for him.
 *
 * Corbin's words: "he doesn't feel like a free spirit with different moods and
 * emotions". The five feelings stay exactly as they are, and so does the right to
 * a low day. This is not a meter and it is never on the page as a label: it is
 * one short line in his own words, read from his real state, that changes what he
 * leans towards next.
 *
 * Nothing here is random and nothing is invented. The same state at the same
 * moment gives the same line, and every input is a value a person can read in
 * `state/creature.json` or in `state/yard.json`: his five feelings, the hour,
 * what he last did, how long ago, and whether his last few acts were the same as
 * each other.
 */

export type MoodKey = 'quiet' | 'tired' | 'restless' | 'low' | 'glad' | 'curious' | 'steady'

/** How fast the day moves for him. A slow mood is not a stop. */
export type Pace = 'slow' | 'steady' | 'quick'

export type Mood = {
  key: MoodKey
  /** one short line in his own words */
  line: string
  /** what he leans towards now: act names, from the real list */
  lean: string[]
  /** what he does not want to do now */
  avoid: string[]
  pace: Pace
  /** the numbers it was read from, so a check can prove it is not random */
  from: { energy: number; joy: number; calm: number; wonder: number; fullness: number; hour: number; same: number; quietMins: number }
}

type Act = Pick<DecisionRecord, 'action' | 'at'>

/** The acts of the last hour, from what the world confirmed he did. */
const recentOf = (state: CreatureState): Act[] =>
  ((state.decisions ?? []) as DecisionRecord[]).filter((d) => d.ok !== false && d.action).slice(-12)

/**
 * How same his last acts were: the biggest run of one action, capped at 4.
 *
 * A person who has walked, walked, walked is in a rut. The number is read from
 * his own record and is never a judgement on him.
 */
export function sameness(state: CreatureState): number {
  const acts = recentOf(state)
  if (!acts.length) return 0
  let best = 1
  let run = 1
  for (let i = 1; i < acts.length; i++) {
    if (acts[i].action === acts[i - 1].action) {
      run += 1
      best = Math.max(best, run)
    } else run = 1
  }
  return Math.min(4, best)
}

/** Minutes since his last real act, from its own time. */
export function quietMinutes(state: CreatureState, now: Date): number {
  const acts = recentOf(state)
  const last = acts[acts.length - 1]
  if (!last?.at) return 0
  const t = Date.parse(last.at)
  if (!Number.isFinite(t)) return 0
  return Math.max(0, Math.round((now.getTime() - t) / 60_000))
}

const hourOf = (state: CreatureState): number => (Number.isFinite(state.hour) ? state.hour : 12)
const f = (state: CreatureState, key: 'fullness' | 'energy' | 'wonder' | 'joy' | 'calm'): number => {
  const v = state.feelings?.[key]
  if (Number.isFinite(v)) return v as number
  if (key === 'energy') return Number.isFinite(state.energy) ? state.energy : 0.5
  return 0.5
}

/**
 * His mood now, from his real state.
 *
 * The order matters and is fixed, so the same numbers always give the same mood.
 */
export function moodOf(state: CreatureState, now: Date = new Date()): Mood {
  const energy = f(state, 'energy')
  const joy = f(state, 'joy')
  const calm = f(state, 'calm')
  const wonder = f(state, 'wonder')
  const fullness = f(state, 'fullness')
  const hour = hourOf(state)
  const same = sameness(state)
  const quietMins = quietMinutes(state, now)
  const from = { energy, joy, calm, wonder, fullness, hour, same, quietMins }

  // a low day is real, and it is not a reason to stop
  if (joy < 0.3 && calm < 0.4)
    return {
      key: 'low',
      line: 'The day is grey at the edges and I do not want to be talked to.',
      lean: ['roost', 'sit', 'examine', 'write', 'sky'],
      avoid: ['pin', 'ask', 'lap', 'sun'],
      pace: 'slow',
      from,
    }
  // tired: the yard is the same size but it is further away
  if (energy < 0.25)
    return {
      key: 'tired',
      line: 'My legs are heavy and the yard looks further away than it did.',
      lean: ['sit', 'sun', 'sky', 'readback', 'pots', 'roost'],
      avoid: ['dig', 'build', 'lap', 'carry'],
      pace: 'slow',
      from,
    }
  // a rut: the same act over and over
  if (same >= 3)
    return {
      key: 'restless',
      line: 'I keep doing the same thing and it is not settling me. I want my hands in something.',
      lean: ['build', 'dig', 'shift', 'tidy', 'turn', 'sow', 'carry'],
      avoid: ['walk', 'sit', 'look'],
      pace: 'quick',
      from,
    }
  // late, or very early: the yard holds its breath
  if (hour < 6 || hour > 21)
    return {
      key: 'quiet',
      line: 'It is late and the yard is holding its breath.',
      lean: ['roost', 'sky', 'sit', 'examine'],
      avoid: ['pin', 'build', 'dig'],
      pace: 'slow',
      from,
    }
  // wonder wins when there is something to look at
  if (wonder > 0.6)
    return {
      key: 'curious',
      line: 'Something out there wants a closer look and I have the time.',
      lean: ['look', 'examine', 'readboard', 'watch', 'pickup', 'sow'],
      avoid: ['roost'],
      pace: 'steady',
      from,
    }
  // a good day in the body as well as the head
  if (joy > 0.7 && energy > 0.5 && fullness > 0.3)
    return {
      key: 'glad',
      line: 'The light is good and I want to be out in it.',
      lean: ['sun', 'build', 'sow', 'walk', 'watch', 'paint'],
      avoid: ['roost'],
      pace: 'quick',
      from,
    }
  // nothing pressing, and that is ordinary
  return {
    key: 'steady',
    line: 'The day is ordinary and I am in the middle of it.',
    lean: ['paint', 'write', 'build', 'dig', 'pots', 'insert'],
    avoid: [],
    pace: 'steady',
    from,
  }
}

/**
 * The mood that holds.
 *
 * Corbin's words: a mood set in the morning must hold for hours and shape what he
 * leans to, then shift because of what happened to him, not because a clock rolled
 * over. The mood is still read from his own numbers, but once it is set it is kept
 * in his file: the same line stays while the numbers stay inside the same band,
 * and a new line is written only when they cross a real threshold. Nothing random
 * and no timer: the band is the cause.
 */
type Held = { key: MoodKey; line: string; at: string }

/** The bands that mark a real change of mood: a crossing is what moves it. */
export function moodBand(m: Mood): string {
  const e = m.from.energy < 0.25 ? 'low' : m.from.energy > 0.6 ? 'high' : 'mid'
  const j = m.from.joy < 0.3 ? 'low' : m.from.joy > 0.7 ? 'high' : 'mid'
  const w = m.from.wonder > 0.6 ? 'high' : m.from.wonder < 0.25 ? 'low' : 'mid'
  const c = m.from.calm < 0.3 ? 'low' : m.from.calm > 0.7 ? 'high' : 'mid'
  const hour = m.from.hour < 6 || m.from.hour > 21 ? 'night' : 'day'
  return `${e}|${j}|${w}|${c}|${hour}|${m.from.same >= 3 ? 'rut' : 'free'}`
}

/**
 * His held mood: today's line, kept until his numbers cross a band.
 *
 * The lean is read fresh every time, because that is what a mood does: it holds
 * the word and the day, and the small pull of it follows his numbers as they move.
 */
export function heldMoodOf(state: CreatureState, now: Date = new Date()): Mood {
  const fresh = moodOf(state, now)
  const host = state as unknown as { moodHold?: Held; moodBand?: string }
  const held = host.moodHold
  const band = moodBand(fresh)
  if (held && host.moodBand === band && held.key === fresh.key) {
    // the same band and the same mood: the line holds, and so does the hour it began
    return { ...fresh, line: held.line }
  }
  host.moodHold = { key: fresh.key, line: fresh.line, at: now.toISOString() }
  host.moodBand = band
  return fresh
}

/** How much longer an act takes in this mood. It is a mood, not a stall. */
export const paceFactor = (mood: Mood): number => (mood.pace === 'slow' ? 1.35 : mood.pace === 'quick' ? 0.9 : 1)

/** One line about the mood for the observation the model reads. */
export const moodLine = (mood: Mood): string => `${mood.line} Right now I lean towards: ${mood.lean.join(', ')}.`

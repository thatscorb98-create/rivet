/**
 * Sense and feel: move the body on with time, and apply one decision to it.
 * The model never does this part. Needs fill on their own, actions drain them,
 * and a tick that the world turns down changes nothing but the memory.
 */

import { NEEDS, WARDROBE, type CreatureState, type Decision, type GarmentKey, type Need } from '../../shared/types'
import { actOf, onOffer, placeOf } from './manifest'
import { clean } from './prompt'

const clamp01 = (n: number): number => Math.max(0, Math.min(1, Math.round(n * 1000) / 1000))

/** How fast each want fills up per minute of real time. */
const RATES: Record<Need, number> = {
  rest: 0.0013,
  curiosity: 0.0009,
  company: 0.0011,
  making: 0.0008,
  quiet: 0.0009,
}

const minutesSince = (iso: string | null, now: Date): number => {
  if (!iso) return 10
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return 10
  return Math.max(0, Math.min(720, (now.getTime() - t) / 60000))
}

export type TickOutcome = {
  state: CreatureState
  /** the world's answer, in words */
  result: string
  refused: boolean
  slept: boolean
  woke: boolean
}

/** Time passes, whether or not anyone is watching. */
function drift(state: CreatureState, minutes: number): void {
  state.energy = clamp01(state.energy - 0.0011 * minutes)
  for (const need of NEEDS) state.needs[need] = clamp01(state.needs[need] + RATES[need] * minutes)
  // mood eases back to the middle, then the loudest need pulls it down
  state.mood = clamp01(state.mood + (0.48 - state.mood) * 0.06)
  const loudest = Math.max(...NEEDS.map((n) => state.needs[n]))
  if (loudest > 0.75) state.mood = clamp01(state.mood - 0.03)
}

/** The middle of the night and the middle of the day, in island hours. */
const isNight = (hour: number): boolean => hour >= 21 || hour < 6

export function applyTick(stateIn: CreatureState, decision: Decision | null, now: Date): TickOutcome {
  const state: CreatureState = structuredClone(stateIn)
  const minutes = minutesSince(state.lastTick, now)

  // the clock: one tick is ten minutes of island time
  const hourBefore = state.hour
  state.hour = Math.round(((state.hour + minutes / 60) % 24) * 1000) / 1000
  if (state.hour < hourBefore) state.day += 1
  state.ticks += 1
  state.lastTick = now.toISOString()
  state.resting = false

  // sleep is its own circuit: no model call, no line, memory gets shorter
  if (state.sleeping) {
    state.energy = clamp01(state.energy + 0.028 * (minutes / 10))
    state.needs.rest = clamp01(state.needs.rest - 0.04 * (minutes / 10))
    state.memory = state.memory.slice(-3)
    state.activity = 'asleep on the cot in the shed'
    state.place = 'shed'
    const rested = state.energy > 0.9 || (!isNight(state.hour) && state.energy > 0.6)
    if (rested) {
      state.sleeping = false
      state.memory.push({
        at: now.toISOString(),
        kind: 'wake',
        text: 'woke up. The light had come back while he was under',
      })
      return { state, result: 'Woke up', refused: false, slept: true, woke: true }
    }
    return { state, result: 'Slept on', refused: false, slept: true, woke: false }
  }

  drift(state, minutes)

  // no decision (the model did not answer): he carries on, and does not invent a line
  if (!decision) {
    state.resting = true
    state.activity = 'resting. Nothing came through'
    state.memory.push({
      at: now.toISOString(),
      kind: 'quiet',
      text: 'the signal was quiet. He rested and did not say anything',
    })
    state.memory = state.memory.slice(-10)
    state.energy = clamp01(state.energy + 0.01)
    return { state, result: 'Rested', refused: true, slept: false, woke: false }
  }

  const act = actOf(decision.action)
  const offered = onOffer({ energy: state.energy, hour: state.hour, lastAction: state.lastAction })

  // the world turns it down, and says so, and it goes in the memory
  if (!act || !offered.some((o) => o.key === act.key)) {
    const result = act
      ? `Not now. ${act.label} is resting this tick.`
      : `There is nothing here called "${clean(decision.action, 3)}".`
    state.memory.push({ at: now.toISOString(), kind: 'act', text: result })
    state.memory = state.memory.slice(-10)
    state.thought = decision.say || state.thought
    state.thoughtAt = decision.say ? now.toISOString() : state.thoughtAt
    return { state, result, refused: true, slept: false, woke: false }
  }

  for (const need of NEEDS) {
    const effect = act.needs?.[need]
    if (effect) state.needs[need] = clamp01(state.needs[need] + effect)
  }
  state.energy = clamp01(state.energy + (act.energy ?? 0))
  state.mood = clamp01(state.mood + (act.mood ?? 0))

  state.activity = act.activity
  state.place = placeOf(act.at).key
  state.lastAction = act.key
  state.lastResult = act.label

  if (act.dresses) {
    const wanted = decision.dress ?? state.wearing
    if (wanted !== state.wearing) {
      state.wearing = wanted
      state.wornSince = now.toISOString()
      state.memory.push({
        at: now.toISOString(),
        kind: 'dress',
        text: `chose what to wear: ${garmentWords(wanted)}`,
      })
    }
  }

  if (decision.say) {
    state.thought = decision.say
    state.thoughtAt = now.toISOString()
  }
  if (act.sleeps) state.sleeping = true

  state.memory.push({ at: now.toISOString(), kind: 'act', text: act.label })
  state.memory = state.memory.slice(-10)

  return { state, result: act.label, refused: false, slept: Boolean(act.sleeps), woke: false }
}

export const garmentWords = (key: GarmentKey): string =>
  key === 'none' ? 'nothing at all' : (WARDROBE.find((g) => g.key === key)?.name ?? 'nothing at all')

/** Answering the owner: the model wrote the line, so it is his. A failed call is not a line. */
export function applyReply(
  stateIn: CreatureState,
  message: string,
  reply: string | null,
  now: Date,
): CreatureState {
  const state: CreatureState = structuredClone(stateIn)
  const at = now.toISOString()
  const letter = { at, from: 'owner' as const, text: message.slice(0, 400), reply }

  if (!reply) {
    state.resting = true
    state.memory.push({
      at,
      kind: 'quiet',
      text: 'someone wrote to him, but the signal was quiet. He did not answer',
    })
  } else {
    state.resting = false
    state.thought = reply
    state.thoughtAt = at
    state.mood = clamp01(state.mood + 0.04)
    state.energy = clamp01(state.energy - 0.004)
    state.memory.push({ at, kind: 'heard', text: `answered the person: ${reply}` })
  }

  state.letters = [...state.letters, letter].slice(-8)
  state.memory = state.memory.slice(-10)
  return state
}

/** The page shows these, so the body has to be readable in the JSON too. */
export function needsInWords(state: CreatureState): string {
  return NEEDS.map((n) => `${n} ${Math.round(state.needs[n] * 100)}`).join(', ')
}

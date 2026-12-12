/**
 * Sense and feel: move the body on with time, and apply one decision to it.
 * The model never does this part. Needs fill on their own, actions drain them,
 * and a tick that the world turns down changes nothing but the memory.
 */

import {
  NEEDS,
  WARDROBE,
  type CreatureState,
  type Decision,
  type GarmentKey,
  type Need,
  type PlanOutcome,
  type Wish,
} from '../../shared/types'
import { actOf, onOffer, PLACES, placeOf, type HouseView } from './manifest'
import { REPAIRS } from '../../shared/house'
import { clean } from './prompt'

/** The house as the offer list wants it: which repairs are already done. */
export function houseView(state: CreatureState): HouseView {
  const fixed: Record<string, boolean> = {}
  for (const repair of state.house?.repairs ?? []) fixed[repair.key] = repair.fixed
  return { fixed }
}

/** His island keeps the owner's clock. Stored times stay UTC; only the reading is local. */
export const TZ = 'America/New_York'

const hourFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const dateFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function localHour(date: Date): number {
  const parts = hourFmt.formatToParts(date)
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
  return Math.round((h + m / 60) * 100) / 100
}

export function localDateKey(date: Date): string {
  const parts = dateFmt.formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

const minutesBetween = (a: string, b: string): number => {
  const t = Date.parse(a)
  if (Number.isNaN(t)) return 0
  return Math.round((Date.parse(b) - t) / 86400000)
}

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

/** A block of ten minutes, the unit his days are made of. */
export const PLAN_MINUTES = 10

export type TickOutcome = {
  state: CreatureState
  /** the world's answer, in words */
  result: string
  refused: boolean
  slept: boolean
  woke: boolean
  /** what the page says under the plan */
  planLine: string
  /** the wish he finished this tick, if one */
  wishDone?: Wish
  /** the repair he finished this tick, if one */
  repairFixed?: string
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

/** The middle of the night and the middle of the day, in his hours. */
const isNight = (hour: number): boolean => hour >= 21 || hour < 6

/** Put the last block to bed without a model: what is true is what happened to it. */
function settlePlan(state: CreatureState, now: Date, note: string, outcome: PlanOutcome): void {
  const plan = state.plan
  if (!plan || plan.outcome !== 'running') return
  const at = now.toISOString()
  plan.outcome = outcome
  plan.note = note
  state.lastReview = { at, outcome, text: note }
  state.memory.push({ at, kind: 'plan', text: `the block "${plan.goal}" was ${outcome}: ${note}` })
}

/**
 * The plan sits above the actions: he says what the ten minutes are for, and
 * the move he made is one step inside it. An early tick may change it, and it
 * has to say why.
 */
function applyPlan(state: CreatureState, decision: Decision, actKey: string, activity: string, now: Date): void {
  const at = now.toISOString()
  const plan = state.plan
  const running = Boolean(plan && plan.outcome === 'running' && Date.parse(plan.endsAt) > now.getTime())

  if (decision.outcome === 'keep' && running && plan) {
    if (decision.after) plan.after = decision.after
    if (decision.goal) plan.goal = decision.goal
    if (decision.steps?.length) {
      const changed = plan.steps.join('|') !== decision.steps.join('|')
      plan.steps = decision.steps
      plan.step = 0
      if (changed) plan.note = decision.review || 'changed the steps'
    } else {
      plan.step = Math.min(plan.steps.length - 1, plan.step + 1)
      if (decision.review) plan.note = decision.review
    }
    if (plan.note) {
      state.memory.push({ at, kind: 'plan', text: `carried on with "${plan.goal}": ${plan.note}` })
    }
    return
  }

  if (plan && plan.outcome === 'running') {
    const outcome: PlanOutcome =
      decision.outcome && decision.outcome !== 'keep' ? decision.outcome : 'partly'
    plan.outcome = outcome
    plan.note = decision.review || 'the ten minutes ran out'
    state.lastReview = { at, outcome, text: plan.note }
    state.memory.push({
      at,
      kind: 'plan',
      text: `the block "${plan.goal}" was ${outcome}${plan.note ? `: ${plan.note}` : ''}`,
    })
  }

  const goal = decision.goal || activity
  const steps = decision.steps?.length ? decision.steps : [clean(activity, 10)]
  state.plan = {
    goal,
    steps,
    step: 0,
    move: actKey,
    startedAt: at,
    endsAt: new Date(now.getTime() + PLAN_MINUTES * 60_000).toISOString(),
    outcome: 'running',
    after: decision.after || '',
    note: '',
  }
  state.memory.push({ at, kind: 'plan', text: `started a block: "${goal}", first ${steps[0]}` })
}

export function applyTick(stateIn: CreatureState, decision: Decision | null, now: Date): TickOutcome {
  const state: CreatureState = structuredClone(stateIn)
  const minutes = minutesSince(state.lastTick, now)

  // a state file from before the house still has to work
  if (!state.house?.repairs) {
    state.house = { repairs: REPAIRS.map((r) => ({ key: r.key, fixed: false, at: null })) }
  }
  if (!Array.isArray(state.finished)) state.finished = []
  // a state file from before his own life still has to work
  if (!Array.isArray(state.wishes)) state.wishes = []
  if (!Array.isArray(state.journal)) state.journal = []
  if (!Array.isArray(state.mail)) state.mail = []
  if (!Array.isArray(state.mailSeen)) state.mailSeen = []
  if (typeof state.nickname !== 'string') state.nickname = ''

  let repairFixed: string | undefined
  let wishDone: Wish | undefined

  /** He stands where the place says. The page reads this, not a guess. */
  const stand = (placeKey: string): void => {
    const place = placeOf(placeKey)
    state.place = place.key
    state.spot = { x: place.pos[0], z: place.pos[2] }
    state.indoors = Boolean(place.indoors)
  }

  // his own clock, in New York. Ticks can be late; the light is still right.
  state.hour = localHour(now)
  const dateKey = localDateKey(now)
  if (state.localDate && dateKey !== state.localDate) {
    const days = minutesBetween(`${state.localDate}T12:00:00Z`, `${dateKey}T12:00:00Z`)
    if (days > 0) state.day += days
  }
  state.localDate = dateKey

  state.ticks += 1
  state.lastTick = now.toISOString()
  state.resting = false

  // sleep is its own circuit: no model call, no line, memory gets shorter
  if (state.sleeping) {
    state.energy = clamp01(state.energy + 0.028 * (minutes / 10))
    state.needs.rest = clamp01(state.needs.rest - 0.04 * (minutes / 10))
    state.memory = state.memory.slice(-3)
    state.activity = 'asleep on the cot in the bunk room'
    stand('bunk')
    const rested = state.energy > 0.9 || (!isNight(state.hour) && state.energy > 0.6)
    if (rested) {
      state.sleeping = false
      state.memory.push({
        at: now.toISOString(),
        kind: 'wake',
        text: 'woke up. The light had come back while he was under',
      })
      settlePlan(state, now, 'he slept through it', 'abandoned')
      return {
        state,
        result: 'Woke up',
        refused: false,
        slept: true,
        woke: true,
        planLine: 'woke up',
      }
    }
    settlePlan(state, now, 'he slept through it', 'abandoned')
    return { state, result: 'Slept on', refused: false, slept: true, woke: false, planLine: 'asleep' }
  }

  drift(state, minutes)

  // no decision (the model did not answer): he carries on, and does not invent a line
  if (!decision) {
    state.resting = true
    state.activity = 'resting. Nothing came through'
    settlePlan(state, now, 'the signal was quiet', 'partly')
    state.memory.push({
      at: now.toISOString(),
      kind: 'quiet',
      text: 'the signal was quiet. He rested and did not say anything',
    })
    state.memory = state.memory.slice(-10)
    state.energy = clamp01(state.energy + 0.01)
    return {
      state,
      result: 'Rested',
      refused: true,
      slept: false,
      woke: false,
      planLine: 'resting',
    }
  }

  const act = actOf(decision.action)
  const offered = onOffer({
    energy: state.energy,
    hour: state.hour,
    lastAction: state.lastAction,
    house: houseView(state),
  })

  // the world turns it down, and says so, and it goes in the memory
  if (!act || !offered.some((o) => o.key === act.key)) {
    const result = act
      ? `Not now. ${act.label} is resting this tick.`
      : `There is nothing here called "${clean(decision.action, 3)}".`
    state.memory.push({ at: now.toISOString(), kind: 'act', text: result })
    state.memory = state.memory.slice(-10)
    state.thought = decision.say || state.thought
    state.thoughtAt = decision.say ? now.toISOString() : state.thoughtAt
    if (state.plan && Date.parse(state.plan.endsAt) <= now.getTime()) {
      settlePlan(state, now, 'the move was turned down', 'partly')
    }
    return {
      state,
      result,
      refused: true,
      slept: false,
      woke: false,
      planLine: 'turned down',
    }
  }

  for (const need of NEEDS) {
    const effect = act.needs?.[need]
    if (effect) state.needs[need] = clamp01(state.needs[need] + effect)
  }
  state.energy = clamp01(state.energy + (act.energy ?? 0))
  state.mood = clamp01(state.mood + (act.mood ?? 0))

  state.activity = act.activity
  stand(act.at)
  state.lastAction = act.key
  state.lastResult = act.label

  // the visiting move: he names the room, so he chooses where he stands
  if (act.key === 'visit') {
    const chosen = PLACES.find((p) => p.key === decision.room)
    if (chosen) {
      stand(chosen.key)
      state.activity = `standing ${chosen.indoors ? 'in' : 'at'} ${chosen.name}`
      state.lastResult = `walked to ${chosen.name}`
    }
  }

  // a house job that was still broken is now done, and it is written down
  if (act.repair) {
    const def = REPAIRS.find((r) => r.key === act.repair)
    const entry = state.house.repairs.find((r) => r.key === act.repair)
    if (entry && !entry.fixed) {
      repairFixed = def ? def.name : act.repair
      entry.fixed = true
      entry.at = now.toISOString()
      state.memory.push({
        at: now.toISOString(),
        kind: 'act',
        text: `fixed ${def ? def.name : act.repair}`,
      })
    }
  }

  // the short list the page shows: what he actually finished, newest last
  state.finished = [
    ...state.finished,
    { at: now.toISOString(), text: act.label, repair: Boolean(act.repair) },
  ].slice(-8)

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
  applyPlan(state, decision, act.key, act.activity, now)
  state.memory = state.memory.slice(-12)

  // his own life: his wishes, his goal for the day, his name, his journal
  const at = now.toISOString()
  const wishes = state.wishes ?? (state.wishes = [])

  if (decision.wishDone) {
    const finished = wishes.find((w) => w.id === decision.wishDone && !w.done)
    if (finished) {
      finished.done = true
      finished.doneAt = at
      finished.doneDay = state.day
      wishDone = finished
      state.finished = [
        ...state.finished,
        { at, text: `did a wish of his own: ${finished.text}` },
      ].slice(-8)
      state.memory.push({ at, kind: 'act', text: `finished a wish: ${finished.text}` })
    }
  }

  if (decision.wish) {
    const picked = wishes.find((w) => w.id === decision.wish && !w.done)
    if (picked && !picked.picked) {
      picked.picked = at
      state.memory.push({ at, kind: 'plan', text: `took up a wish: ${picked.text}` })
    }
  }

  // a wish or two of his own. Five open at a time is plenty.
  for (const fresh of decision.wishes ?? []) {
    if (wishes.filter((w) => !w.done).length >= 5) break
    if (!fresh.text) continue
    if (wishes.some((w) => w.text.toLowerCase() === fresh.text.toLowerCase())) continue
    const next =
      wishes.reduce((max, w) => Math.max(max, Number(w.id.replace(/\D/g, '')) || 0), 0) + 1
    wishes.push({
      id: `w${next}`,
      at,
      day: state.day,
      text: fresh.text,
      why: fresh.why,
      done: false,
    })
  }

  if (!(state.dayGoal && state.dayGoal.day === state.day) && decision.dayGoal) {
    state.dayGoal = { day: state.day, text: decision.dayGoal, at }
    state.memory.push({ at, kind: 'plan', text: `set himself a goal for the day: ${decision.dayGoal}` })
  }

  if (!state.nickname && decision.nickname) state.nickname = decision.nickname

  state.journal = [
    ...(state.journal ?? []),
    {
      at,
      day: state.day,
      block: state.plan?.goal ?? act.activity,
      text: decision.because || act.label,
    },
  ].slice(-40)

  return {
    state,
    result: act.label,
    refused: false,
    slept: Boolean(act.sleeps),
    woke: false,
    planLine: state.plan ? state.plan.goal : '',
    wishDone,
    repairFixed,
  }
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

  // something happened in the middle of a block, and it is worth knowing why
  if (state.plan && state.plan.outcome === 'running') {
    state.plan.note = 'a message came in the middle of it'
  }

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
  state.memory = state.memory.slice(-12)
  return state
}

/** The page shows these, so the body has to be readable in the JSON too. */
export function needsInWords(state: CreatureState): string {
  return NEEDS.map((n) => `${n} ${Math.round(state.needs[n] * 100)}`).join(', ')
}

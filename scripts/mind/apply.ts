/**
 * Sense and feel: move the body on with time, and apply one decision to it.
 * The model never does this part. Needs fill on their own, actions drain them,
 * and a tick that the world turns down changes nothing but the memory.
 *
 * Since the five minute blocks, this file also keeps the big project, the five
 * feelings, his own posts, the weather and the ground he can change, and one
 * line about what he last did at each place.
 */

import {
  FEELINGS,
  NEEDS,
  WARDROBE,
  type BlockAct,
  type CreatureState,
  type Decision,
  type Feeling,
  type GarmentKey,
  type Need,
  type PlanOutcome,
  type Plant,
  type Project,
  type Spot,
  type Thought,
  type Weather,
  type Wish,
  type WorldPowers,
} from '../../shared/types'
import { actOf, onOffer, PLACES, placeOf, resolvePlace, type HouseView } from './manifest'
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

/**
 * How much time has passed since the last tick, in minutes. It is capped: a
 * tick that arrives after a long gap must not drain him to nothing. The gap is
 * something the page shows, not a punishment.
 */
const MAX_GAP_MINUTES = 15
const minutesSince = (iso: string | null, now: Date): number => {
  if (!iso) return 5
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return 5
  return Math.max(0, Math.min(MAX_GAP_MINUTES, (now.getTime() - t) / 60000))
}

/** A block of five minutes, the unit his days are made of. */
export const PLAN_MINUTES = 5
const BLOCK_SECONDS = PLAN_MINUTES * 60

/** The light the hour gives on its own, before he changes anything. */
export function naturalLight(hour: number): number {
  if (hour < 5 || hour >= 22) return 0.08
  if (hour < 8) return 0.2 + (hour - 5) * 0.16
  if (hour < 17) return 0.78
  if (hour < 20) return 0.62 - (hour - 17) * 0.16
  return 0.26 - (hour - 20) * 0.05
}

/** His world, when the file does not have one yet. */
export function seedWorld(state: CreatureState): WorldPowers {
  return {
    weather: 'clear',
    light: clamp01(naturalLight(state.hour)),
    raised: [],
    plants: [],
    builds: [],
    last: '',
  }
}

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
  /** the step of the big project he finished, if one */
  projectDone?: string
}

/** Time passes, whether or not anyone is watching. */
function drift(state: CreatureState, minutes: number): void {
  state.energy = clamp01(state.energy - 0.0011 * minutes)
  for (const need of NEEDS) state.needs[need] = clamp01(state.needs[need] + RATES[need] * minutes)
  // mood eases back to the middle, then the loudest need pulls it down
  state.mood = clamp01(state.mood + (0.48 - state.mood) * 0.06)
  const loudest = Math.max(...NEEDS.map((n) => state.needs[n]))
  if (loudest > 0.75) state.mood = clamp01(state.mood - 0.03)

  // the sky settles back on its own, and the light follows the hour
  const world = state.world ?? (state.world = seedWorld(state))
  if (minutes > 0) {
    const natural = naturalLight(state.hour)
    world.light = clamp01(world.light + (natural - world.light) * 0.25)
    if (world.weather !== 'clear' && state.ticks % 12 === 0) world.weather = 'clear'
  }

  // feelings drift toward the middle, then he is what he did
  const f = state.feelings ?? (state.feelings = seedFeelings(state))
  for (const key of FEELINGS) f[key] = clamp01(f[key] + (0.5 - f[key]) * 0.04)
  f.energy = state.energy
}

function seedFeelings(state: CreatureState): Record<Feeling, number> {
  return {
    fullness: 0.58,
    energy: clamp01(state.energy),
    wonder: 0.52,
    joy: clamp01(state.mood),
    calm: 0.56,
  }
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

/** The ordered actions of the block, made real: places resolved, seconds sized. */
function actsFromDecision(
  decision: Decision,
  fallbackPlace: string,
  fallbackDo: string,
): BlockAct[] {
  const acts: BlockAct[] = []
  for (const raw of decision.acts ?? []) {
    const place = resolvePlace(raw.at) ?? resolvePlace(fallbackPlace) ?? 'yard'
    acts.push({
      at: place,
      do: raw.do || fallbackDo,
      secs: Math.max(20, Math.min(150, Math.round(raw.secs) || 60)),
      tool: raw.tool ? clean(raw.tool, 6) : '',
    })
  }
  if (!acts.length) acts.push({ at: resolvePlace(fallbackPlace) ?? 'yard', do: fallbackDo, secs: 90, tool: '' })

  // five minutes, no more: the whole list is scaled to fit the block
  const total = acts.reduce((n, a) => n + a.secs, 0)
  if (total > BLOCK_SECONDS) {
    const k = BLOCK_SECONDS / total
    for (const a of acts) a.secs = Math.max(20, Math.round(a.secs * k))
  }
  return acts
}

/**
 * The plan sits above the actions: he says what the five minutes are for, and
 * the actions are how he spends them. An early tick may change it, and it has
 * to say why.
 */
function applyPlan(
  state: CreatureState,
  decision: Decision,
  actKey: string,
  acts: BlockAct[],
  now: Date,
  force: boolean,
): void {
  const at = now.toISOString()
  const plan = state.plan
  // less than 45 seconds left counts as over: the next five minutes start now,
  // so the page is never left with an empty block while it waits for a tick
  const left = plan ? Date.parse(plan.endsAt) - now.getTime() : 0
  const running = Boolean(plan && plan.outcome === 'running' && left > 45_000)

  if (!force && decision.outcome === 'keep' && running && plan) {
    if (decision.after) plan.after = decision.after
    if (decision.goal) plan.goal = decision.goal
    if (acts.length) {
      const changed = (plan.acts ?? []).map((a) => `${a.at}|${a.do}`).join('>') !== acts.map((a) => `${a.at}|${a.do}`).join('>')
      plan.acts = acts
      plan.steps = acts.map((a) => a.do)
      if (changed) plan.note = decision.review || 'changed the actions'
    }
    if (decision.review) plan.note = decision.review
    if (plan.note) {
      state.memory.push({ at, kind: 'plan', text: `carried on with "${plan.goal}": ${plan.note}` })
    }
    return
  }

  if (plan && plan.outcome === 'running') {
    const outcome: PlanOutcome =
      decision.outcome && decision.outcome !== 'keep' ? decision.outcome : 'partly'
    plan.outcome = outcome
    plan.note = decision.review || (force ? 'cut short and planned again' : 'the five minutes ran out')
    state.lastReview = { at, outcome, text: plan.note }
    state.memory.push({
      at,
      kind: 'plan',
      text: `the block "${plan.goal}" was ${outcome}${plan.note ? `: ${plan.note}` : ''}`,
    })
  }

  const goal = decision.goal || (acts[0] ? clean(acts[0].do, 6) : 'the next five minutes')
  state.plan = {
    goal,
    steps: acts.map((a) => a.do),
    step: 0,
    move: actKey,
    startedAt: at,
    endsAt: new Date(now.getTime() + PLAN_MINUTES * 60_000).toISOString(),
    outcome: 'running',
    after: decision.after || '',
    note: force ? 'asked for a different five minutes' : '',
    acts,
  }
  state.memory.push({
    at,
    kind: 'plan',
    text: `started a block: "${goal}", first ${acts[0]?.do ?? 'nothing yet'}`,
  })
}

/** What he feels, after the thing he did. */
function feel(
  state: CreatureState,
  options: { actKey?: string; finished?: boolean; failed?: boolean },
): void {
  const f = state.feelings ?? (state.feelings = seedFeelings(state))
  const act = options.actKey ? actOf(options.actKey) : undefined

  if (act) {
    if (act.needs?.rest) f.fullness = clamp01(f.fullness + 0.06)
    if (act.sleeps || act.key === 'calm_down' || act.key === 'rest_lamp' || act.key === 'sit_bench' || act.key === 'sit_porch') {
      f.calm = clamp01(f.calm + 0.1)
    }
    if (act.key === 'look_pool' || act.key === 'wander' || act.key === 'make_post' || act.dresses) {
      f.wonder = clamp01(f.wonder + 0.08)
    }
    if (act.needs?.making) f.joy = clamp01(f.joy + 0.05)
    if (act.needs?.curiosity) f.wonder = clamp01(f.wonder + 0.03)
  }
  if (options.finished) {
    f.joy = clamp01(f.joy + 0.13)
    f.wonder = clamp01(f.wonder + 0.03)
  }
  if (options.failed) f.calm = clamp01(f.calm - 0.14)
  f.energy = state.energy
  state.mood = clamp01(state.mood + (f.joy - 0.5) * 0.05 + (f.calm - 0.5) * 0.03)
}

/** One line about the sky, for the memory and the state file. */
const weatherLine = (weather: Weather): string => {
  if (weather === 'rain') return 'brought the rain in across the water'
  if (weather === 'storm') return 'let a storm come in'
  if (weather === 'mist') return 'put mist down as far as the rail'
  if (weather === 'cloud') return 'pulled flat cloud over the island'
  return 'cleared the sky'
}

const near = (n: number): number => Math.round(n * 100) / 100

/** Keep a spot on the island, so nothing he makes lands in the sea. */
const onIsland = (x: number, z: number): Spot => {
  const limit = 2.3
  const d = Math.hypot(x, z)
  if (d > limit) {
    const k = limit / d
    return { x: near(x * k), z: near(z * k) }
  }
  return { x: near(x), z: near(z) }
}

/** One change to his world, applied. Returns the line for the state file, or null. */
function applyWorldChange(state: CreatureState, change: NonNullable<Decision['world']>, now: Date): string | null {
  const world = state.world ?? (state.world = seedWorld(state))
  const at = now.toISOString()
  let line: string | null = null

  if (change.weather) {
    world.weather = change.weather
    line = weatherLine(change.weather)
  }
  if (typeof change.light === 'number') {
    world.light = clamp01(change.light)
    line = line ?? (change.light > 0.6 ? 'turned the light up' : 'drew the light down')
  }
  if (change.raise) {
    world.raised = [
      ...world.raised,
      {
        id: `r${world.raised.length + 1}-${at.slice(11, 16)}`,
        at,
        spot: onIsland(change.raise.x, change.raise.z),
        r: change.raise.r,
        h: change.raise.h,
      },
    ].slice(-8)
    line = line ?? 'lifted a low mound out of the ground'
  }
  if (change.plant) {
    const plant: Plant = {
      id: `p${world.plants.length + 1}-${at.slice(11, 16)}`,
      at,
      kind: change.plant.kind,
      spot: onIsland(change.plant.x, change.plant.z),
      grown: 0.15,
    }
    world.plants = [...world.plants, plant].slice(-24)
    line = line ?? `planted a ${change.plant.kind}`
  }
  if (change.build) {
    world.builds = [
      ...world.builds,
      {
        id: `b${world.builds.length + 1}-${at.slice(11, 16)}`,
        at,
        kind: change.build.kind,
        spot: onIsland(change.build.x, change.build.z),
        rot: near(((world.builds.length * 0.37) % 1) * Math.PI),
        done: 0.35,
      },
    ].slice(-12)
    line = line ?? `put up ${change.build.kind}`
  }
  if (change.tend) {
    if (world.plants.length) {
      world.plants = world.plants.map((p) => ({ ...p, grown: clamp01(Math.min(1, p.grown + 0.18)) }))
    }
    if (world.builds.length) {
      world.builds = world.builds.map((b) => ({ ...b, done: clamp01(Math.min(1, b.done + 0.22)) }))
    }
    line = line ?? (world.plants.length || world.builds.length ? 'tended what he had put in the ground' : null)
  }

  if (line) world.last = line
  return line
}

/** The big thing he is making: a new one, the steps done, or the last stone set. */
function applyProject(state: CreatureState, decision: Decision, now: Date): string | null {
  const at = now.toISOString()

  if (decision.project) {
    const fresh = decision.project
    const same = state.project && state.project.name.toLowerCase() === fresh.name.toLowerCase()
    if (!state.project || !same) {
      const project: Project = {
        key: fresh.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        name: fresh.name,
        line: fresh.line,
        unit: fresh.unit || 'steps',
        steps: fresh.steps.map((text) => ({ text, done: false })),
        startedDay: state.day,
      }
      state.project = project
      state.memory.push({ at, kind: 'plan', text: `took on a big thing: ${project.name}` })
      state.journal = [
        ...(state.journal ?? []),
        { at, day: state.day, block: 'the big thing', text: `took on ${project.name}` },
      ].slice(-40)
    }
  }

  const project = state.project
  if (!project) return null

  let done: string | null = null
  for (const name of decision.finished ?? []) {
    const wanted = name.toLowerCase()
    const step = project.steps.find(
      (s) =>
        !s.done &&
        (s.text.toLowerCase() === wanted ||
          s.text.toLowerCase().includes(wanted) ||
          wanted.includes(s.text.toLowerCase())),
    )
    if (!step) continue
    step.done = true
    step.at = at
    done = step.text
    state.memory.push({ at, kind: 'act', text: `${project.name}: ${step.text}` })
  }

  const left = project.steps.filter((s) => !s.done)
  if (!left.length) {
    const line = `set the last piece of ${project.name}`
    state.project = null
    state.finished = [...state.finished, { at, text: line }].slice(-8)
    state.journal = [
      ...(state.journal ?? []),
      { at, day: state.day, block: 'the big thing', text: `finished ${project.name}` },
    ].slice(-40)
    state.memory.push({ at, kind: 'act', text: `finished ${project.name}` })
    return line
  }

  return done
}

/** One short post, from his own head. */
function addThought(state: CreatureState, thought: NonNullable<Decision['thought']>, now: Date): void {
  const entry: Thought = {
    at: now.toISOString(),
    day: state.day,
    kind: thought.kind,
    text: thought.text,
  }
  state.thoughts = [...(state.thoughts ?? []), entry].slice(-12)
  state.memory.push({ at: entry.at, kind: 'act', text: `posted a ${thought.kind}: ${thought.text}` })
}

/** What he did at a place, so a tap on it can say something real. */
function logPlace(state: CreatureState, place: string, text: string, now: Date): void {
  const places = state.places ?? (state.places = {})
  const prev = places[place]
  places[place] = {
    lastAt: now.toISOString(),
    lastText: text,
    count: (prev?.count ?? 0) + 1,
  }
}

export function applyTick(
  stateIn: CreatureState,
  decision: Decision | null,
  now: Date,
  options: { reset?: boolean } = {},
): TickOutcome {
  const state: CreatureState = structuredClone(stateIn)
  const minutes = minutesSince(state.lastTick, now)
  const reset = Boolean(options.reset)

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
  if (!Array.isArray(state.thoughts)) state.thoughts = []
  if (!state.places || typeof state.places !== 'object') state.places = {}
  if (typeof state.nickname !== 'string') state.nickname = ''
  if (!state.feelings) state.feelings = seedFeelings(state)
  if (typeof state.frustration !== 'number') state.frustration = 0
  if (!('project' in state)) state.project = null

  let repairFixed: string | undefined
  let wishDone: Wish | undefined
  let projectDone: string | undefined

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

  // his world is seeded once, after his own clock, so the light is right
  if (!state.world) state.world = seedWorld(state)

  state.ticks += 1
  state.lastTick = now.toISOString()
  state.resting = false

  // sleep is its own circuit: no model call, no line, memory gets shorter
  if (state.sleeping) {
    state.energy = clamp01(state.energy + 0.028 * (minutes / 5))
    state.needs.rest = clamp01(state.needs.rest - 0.04 * (minutes / 5))
    state.memory = state.memory.slice(-3)
    state.activity = 'asleep on the cot in the bunk room'
    stand('bunk')
    feel(state, {})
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

  // the page asked for a different five minutes: the rest of the block is dropped
  if (reset && state.plan && state.plan.outcome === 'running') {
    settlePlan(state, now, 'asked for a different five minutes', 'abandoned')
  }

  // no decision (the model did not answer): he carries on with the block he has
  if (!decision) {
    state.resting = true
    state.frustration = clamp01((state.frustration ?? 0) + 0.2)
    feel(state, { failed: true })
    if (!state.activity || state.activity === 'resting. Nothing came through') {
      state.activity = state.plan && state.plan.outcome === 'running' ? 'carrying on with what he had' : 'resting'
    }
    state.memory.push({
      at: now.toISOString(),
      kind: 'quiet',
      text: 'the signal was quiet. He carried on with the five minutes he had',
    })
    state.memory = state.memory.slice(-10)
    return {
      state,
      result: 'Carried on',
      refused: true,
      slept: false,
      woke: false,
      planLine: state.plan && state.plan.outcome === 'running' ? state.plan.goal : 'resting',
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
    state.frustration = clamp01((state.frustration ?? 0) + 0.1)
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

  // the five minutes, as an ordered list of small actions
  const acts = actsFromDecision(decision, act.at, clean(act.activity, 8))
  for (const entry of acts) logPlace(state, entry.at, entry.do, now)
  applyPlan(state, decision, act.key, acts, now, reset)
  state.memory = state.memory.slice(-12)

  // where the block starts: the first action, so the page puts him right
  if (acts[0]) {
    stand(acts[0].at)
    state.activity = acts[0].do
    state.lastResult = `${acts[0].do}${acts[0].tool ? `, with ${acts[0].tool}` : ''}`
  }

  // his world: one change at a time, and it is written down
  const worldLine = decision.world ? applyWorldChange(state, decision.world, now) : null
  if (worldLine) {
    state.memory.push({ at: now.toISOString(), kind: 'act', text: worldLine })
  }

  // the big thing, and the steps of it that are done
  projectDone = applyProject(state, decision, now) ?? undefined

  // his own short post
  if (decision.thought) addThought(state, decision.thought, now)
  else if (decision.say) addThought(state, { kind: 'thought', text: clean(decision.say, 16) }, now)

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

  // how the five minutes left him: a bad day is allowed, and so is a good one
  feel(state, {
    actKey: act.key,
    finished: Boolean(repairFixed || wishDone || projectDone),
    failed: false,
  })
  if (act.key === 'calm_down') {
    state.frustration = clamp01(Math.max(0, (state.frustration ?? 0) - 0.34))
  } else if (decision.filler && !projectDone && !repairFixed && !wishDone) {
    state.frustration = clamp01((state.frustration ?? 0) + 0.05)
  } else if (projectDone || repairFixed || wishDone) {
    state.frustration = clamp01(Math.max(0, (state.frustration ?? 0) - 0.09))
  }

  return {
    state,
    result: act.label,
    refused: false,
    slept: Boolean(act.sleeps),
    woke: false,
    planLine: state.plan ? state.plan.goal : '',
    wishDone,
    repairFixed,
    projectDone,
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

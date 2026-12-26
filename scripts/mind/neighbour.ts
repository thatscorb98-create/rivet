/**
 * Cog, the second robot in Rivet's yard.
 *
 * Cog has his own body colour, voice, place and five memory shelves:
 * DID, LIKE, LEARNED, WANT and ME. He runs one real act in each block,
 * offset from Rivet's own block in the same tick. A plain move costs no
 * model call and never asks a question. A meeting is written by both
 * robots, with a real time, a real place and lines about real things in
 * the yard. The two robots may disagree; no agreement is forced.
 */

import type { CreatureState, Drawing, Neighbour, NeighbourShelfLine, RobotEvent, RobotEventLine, Shape } from '../../shared/types'
import { opinionOfPainting, paintingTalkLines } from '../../shared/painting-talk'
import { spotOf, type Made, type Spot } from '../../shared/zoo'

export const COG_NAME = 'Cog'
export const COG_COLOUR = 'brass'
export const COG_VOICE = 'plain and blunt; says what it would look at next'
/** How often a robot may start another meeting. Short enough that a tick keeps meeting and talking. */
export const MEETING_GAP_MS = 7 * 60_000

/** Real yard places Cog walks between, away from a meeting. */
export const COG_PLACES = ['garden', 'sandbox', 'pond', 'greenhouse', 'workbench', 'seat', 'park'] as const

const clean = (value: unknown, max = 150): string =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s.]+$/, '')
    .slice(0, max)

/** Keep meetings and shared jobs after the short walk feed has moved on. */
export function keepRobotEvents(list: RobotEvent[] | undefined): RobotEvent[] {
  const all = (list ?? []).filter(Boolean)
  const talk = all.filter((e) => e.kind === 'meeting' || e.kind === 'work')
  const acts = all.filter((e) => e.kind === 'act')
  const kept = [...talk.slice(-36), ...acts.slice(-36)]
  kept.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || String(a.id).localeCompare(String(b.id)))
  return kept
}

const pushRobotEvent = (state: CreatureState, event: RobotEvent): void => {
  state.robotEvents = keepRobotEvents([...(state.robotEvents ?? []), event])
}

const lastOwnLine = (robot: Neighbour): string => {
  const did = [...(robot.shelves?.DID ?? [])]
    .reverse()
    .find((x) => x && /^(I looked|I watched|I checked|I sorted|I sat|I painted|I wrote|I worked|I walked)/.test(String(x.text ?? '')))
  const raw = clean(did?.text || robot.lastResult || robot.activity, 140)
  const first = raw.match(/^(.+?[.!?])(?:\s|$)/)?.[1] ?? raw
  return first ? sentence(first) : ''
}

const lastRivetMeetingAt = (state: CreatureState): number => {
  const hit = [...(state.robotEvents ?? [])]
    .reverse()
    .find((e) => e && e.kind === 'meeting' && (e.who ?? []).includes(String(state.name || 'Rivet')))
  const t = Date.parse(String(hit?.at ?? ''))
  return Number.isFinite(t) ? t : 0
}

const sentence = (value: string, max = 180): string => {
  let text = String(value ?? '').replace(/\s+/g, ' ').trim()
  if (text.length > max) {
    const cut = text.slice(0, max)
    const space = cut.lastIndexOf(' ')
    text = space > 20 ? cut.slice(0, space) : cut
  }
  return /[.!?]$/.test(text) ? text : `${text}.`
}

const shelf = (): NeighbourShelfLine[] => []

const placeOf = (key: unknown): string => {
  const spot = spotOf(String(key ?? 'middle'))
  return spot.key
}

const spotOfPlace = (key: string): Spot => spotOf(placeOf(key))

const pushUnique = (list: NeighbourShelfLine[], line: NeighbourShelfLine, cap = 60): void => {
  if (!line.text || list.some((x) => x && x.text === line.text)) return
  list.push(line)
  if (list.length > cap) list.splice(0, list.length - cap)
}

/** Keep each robot's own thoughts over time, newest last (piece 54 robot page). */
const pushThought = (n: Neighbour, at: string, text: unknown): void => {
  const line = clean(text, 220)
  if (!line) return
  if (!Array.isArray(n.thoughts)) n.thoughts = []
  if (n.thoughts.some((x) => x && x.at === at && x.text === line)) return
  n.thoughts.push({ at, text: line })
  if (n.thoughts.length > 40) n.thoughts.splice(0, n.thoughts.length - 40)
}

/** The real world facts Cog can see and talk about. Every line comes from state. */
export type YardFacts = {
  weather: string
  weatherLine: string
  potLine: string
  gardenLine: string
  statueLine: string
  sandboxLine: string
  tidyLine: string
}

export function yardFacts(state: CreatureState): YardFacts {
  const w = state.world
  const weather = clean(w?.weather ?? 'clear', 20).toLowerCase() || 'clear'
  const pot = (w?.pots ?? [])[0] as { name?: string; stage?: string; growth?: number } | undefined
  const potName = clean(pot?.name || 'bean', 30).replace(/^the\s+/i, '') || 'bean'
  const potLine = pot
    ? !pot.growth || /empty/i.test(String(pot.stage ?? ''))
      ? `The ${potName} pot is empty.`
      : `The ${potName} pot has ${pot.growth > 0.6 ? 'a full plant' : 'a small shoot'}.`
    : ''
  const garden = (w?.garden ?? []).find((g) => g && g.growth > 0) ?? (w?.garden ?? [])[0]
  const gardenLine = garden
    ? `The ${clean(garden.name || 'garden bed', 40).replace(/^the\s+/i, '')} is ${garden.growth > 0.6 ? 'well grown' : 'small'}.`
    : ''
  const stat = w?.stat
  const statueLine = stat
    ? stat.finished
      ? 'The sand statue is finished.'
      : `The sand statue is at step ${Number(stat.stage ?? 0)} of ${Number(stat.of ?? 0)}.`
    : ''
  const sand = state.sandbox ?? w?.sandbox
  const piles = Array.isArray(sand?.piles) ? sand.piles.length : 0
  const holes = Array.isArray(sand?.holes) ? sand.holes.length : 0
  const sandboxLine =
    piles || holes
      ? `The sandbox has ${piles} ${piles === 1 ? 'mound' : 'mounds'} of sand and ${holes} ${holes === 1 ? 'hole' : 'holes'}.`
      : 'The sandbox is level and dry.'
  const tidy = w?.tidy?.after
  const tidyLine = tidy
    ? `The yard has ${Number(tidy.sticks ?? 0)} sticks and ${Number(tidy.stones ?? 0)} stones.`
    : ''
  return { weather, weatherLine: `The weather is ${weather}.`, potLine, gardenLine, statueLine, sandboxLine, tidyLine }
}

export function blankNeighbour(now: Date = new Date()): Neighbour {
  const at = now.toISOString()
  const place = 'workbench'
  const spot = spotOf(place)
  return {
    version: 1,
    id: 'cog',
    name: COG_NAME,
    colour: COG_COLOUR,
    voice: COG_VOICE,
    place,
    spot,
    facing: spot.face,
    activity: 'standing at the workbench corner',
    activityAt: at,
    lastAction: '',
    lastResult: '',
    thought: '',
    thoughtAt: at,
    shelves: {
      DID: shelf(),
      LIKE: [{ at, text: 'I like the sandbox. The sandbox is level and dry.', thing: 'the sandbox' }],
      LEARNED: shelf(),
      WANT: [{ at, text: 'to look at the sandbox next', thing: 'the sandbox', done: false }],
      ME: [
        {
          at,
          text: 'I am Cog, a small brass robot in this yard. I say what I think and I like to look at the sandbox.',
        },
      ],
    },
  }
}

/** Fill in missing fields on an old or partial Cog record without copying Rivet. */
export function ensureNeighbour(state: CreatureState, now: Date = new Date()): Neighbour {
  const base = blankNeighbour(now)
  const cur = state.neighbour
  if (!cur || cur.version !== 1) {
    state.neighbour = base
    return base
  }
  const shelves = cur.shelves ?? base.shelves
  const out: Neighbour = {
    ...base,
    ...cur,
    version: 1,
    id: cur.id || base.id,
    name: cur.name || base.name,
    colour: cur.colour || base.colour,
    voice: cur.voice || base.voice,
    place: placeOf(cur.place),
    spot: spotOfPlace(cur.place),
    facing: Number.isFinite(cur.facing) ? cur.facing : spotOfPlace(cur.place).face,
    activity: cur.activity || base.activity,
    activityAt: cur.activityAt || base.activityAt,
    lastAction: cur.lastAction || '',
    lastResult: cur.lastResult || '',
    thought: cur.thought || '',
    thoughtAt: cur.thoughtAt || base.thoughtAt,
    thoughts: Array.isArray(cur.thoughts) ? cur.thoughts.filter(Boolean).slice(-40) : [],
    shelves: {
      DID: Array.isArray(shelves.DID) ? shelves.DID.filter(Boolean).slice(-80) : [],
      LIKE:
        Array.isArray(shelves.LIKE) && shelves.LIKE.filter(Boolean).length
          ? shelves.LIKE.filter(Boolean).slice(-24)
          : [{ at: base.activityAt, text: 'I like the sandbox. The sandbox is level and dry.', thing: 'the sandbox' }],
      LEARNED: Array.isArray(shelves.LEARNED) ? shelves.LEARNED.filter(Boolean).slice(-60) : [],
      WANT:
        Array.isArray(shelves.WANT) && shelves.WANT.filter(Boolean).length
          ? shelves.WANT.filter(Boolean).slice(-16)
          : [{ at: base.activityAt, text: 'to look at the sandbox next', thing: 'the sandbox', done: false }],
      ME: Array.isArray(shelves.ME) && shelves.ME.length ? shelves.ME.filter(Boolean).slice(-4) : base.shelves.ME,
    },
  }
  state.neighbour = out
  return out
}

/** True when Cog may start a meeting now. */
export function meetingReady(state: CreatureState, n: Neighbour, now: Date = new Date()): boolean {
  if (state.sleeping) return false
  const last = Date.parse(String(n.lastMeetingAt ?? ''))
  return !Number.isFinite(last) || now.getTime() - last >= MEETING_GAP_MS
}

/**
 * The short talk for one real meeting: three lines each.
 * Every pair of lines names a real thing from state, and Cog's second line
 * refuses Rivet's next step and names a different one.
 */
export function meetingLines(state: CreatureState, n: Neighbour, placeKey: string): RobotEventLine[] {
  return meetingLinesWithRivet(state, n, placeKey, ROBOT_SPECS[0], placeOf(n.place) !== placeOf(placeKey))
}

/** One meeting: both places agree, both memories hold every line, and the feed gets it. */
export function meetRivet(state: CreatureState, n: Neighbour, now: Date = new Date()): RobotEvent {
  const at = now.toISOString()
  const placeKey = placeOf(state.place)
  const spot = spotOfPlace(placeKey)
  n.place = placeKey
  n.spot = spot
  n.facing = spot.face
  n.lastMeetingAt = at
  n.activity = `talking with Rivet at ${spot.label}`
  n.activityAt = at
  n.lastAction = 'meet'
  n.lastResult = `I met Rivet at ${spot.label} and we talked.`
  n.lastActAt = at
  n.thought = `Rivet is at ${spot.label}. I told Rivet what I think.`
  n.thoughtAt = at
  pushThought(n, at, n.thought)

  const lines = meetingLines(state, n, placeKey)
  const rivetName = clean(state.name || 'Rivet', 30) || 'Rivet'
  for (const line of lines) {
    // Rivet's own memory: every line of the meeting lands here.
    const rText =
      line.who === rivetName
        ? `I met ${n.name} at ${spot.label}. I said: "${line.text}"`
        : `I met ${n.name} at ${spot.label}. ${n.name} said: "${line.text}"`
    state.memory = [...(state.memory ?? []), { at, kind: 'heard' as const, text: rText }].slice(-80)
    // Cog's DID shelf: every line of the meeting lands here too.
    const cText =
      line.who === n.name
        ? `I met ${rivetName} at ${spot.label}. I said: "${line.text}"`
        : `I met ${rivetName} at ${spot.label}. ${rivetName} said: "${line.text}"`
    pushUnique(n.shelves.DID, { at, text: cText }, 80)
  }

  // Cog's own likes, learned facts and next want come from what it saw here.
  const f = yardFacts(state)
  if (!n.shelves.LIKE.some((x) => x.thing === 'the sandbox')) {
    pushUnique(n.shelves.LIKE, { at, text: `I like the sandbox. ${f.sandboxLine}`, thing: 'the sandbox' }, 24)
  }
  pushUnique(n.shelves.LEARNED, { at, text: `${f.weatherLine} ${f.gardenLine || f.potLine}`.trim() }, 60)
  pushUnique(n.shelves.WANT, { at, text: 'to look at the sandbox next', thing: 'the sandbox', done: false }, 16)

  const event: RobotEvent = {
    id: `meet-${Date.parse(at) || now.getTime()}`,
    at,
    kind: 'meeting',
    who: [rivetName, n.name],
    place: placeKey,
    placeLabel: spot.label,
    title: `${rivetName} met ${n.name} at ${spot.label}`,
    lines,
  }
  pushRobotEvent(state, event)
  return event
}

/** One plain move to a different real place. No model call and no fake talk. */
export function moveCog(state: CreatureState, n: Neighbour, now: Date = new Date()): RobotEvent {
  const at = now.toISOString()
  const cur = placeOf(n.place)
  const options = COG_PLACES.filter((p) => p !== cur && p !== n.lastMoveTo)
  const next = options[0] ?? COG_PLACES.find((p) => p !== cur) ?? 'middle'
  const spot = spotOfPlace(next)
  const f = yardFacts(state)
  const fact =
    next === 'garden'
      ? f.gardenLine || f.weatherLine
      : next === 'sandbox'
        ? f.sandboxLine
        : next === 'greenhouse'
          ? f.potLine || f.weatherLine
          : f.weatherLine
  n.place = next
  n.spot = spot
  n.facing = spot.face
  n.lastMoveTo = next
  n.activity = `walking to ${spot.label}`
  n.activityAt = at
  n.lastAction = 'walk'
  n.lastResult = `I walked to ${spot.label}.`
  n.lastActAt = at
  n.thought = `I walked to ${spot.label}. ${fact}`.trim()
  n.thoughtAt = at
  pushThought(n, at, n.thought)
  pushUnique(n.shelves.DID, { at, text: `I walked to ${spot.label}.` }, 80)
  pushUnique(n.shelves.LEARNED, { at, text: `At ${spot.label}: ${fact}` }, 60)
  if (!n.shelves.LIKE.length) {
    const thing = next === 'garden' ? 'the garden bed' : next === 'sandbox' ? 'the sandbox' : `the ${f.weather} weather`
    pushUnique(n.shelves.LIKE, { at, text: `I like ${thing}.`, thing }, 24)
  }
  const event: RobotEvent = {
    id: `act-${Date.parse(at) || now.getTime()}`,
    at,
    kind: 'act',
    who: [n.name],
    place: next,
    placeLabel: spot.label,
    title: `${n.name} walked to ${spot.label}`,
  }
  pushRobotEvent(state, event)
  return event
}

/**
 * One block of Cog's own loop, run offset in the same block as Rivet.
 * Exactly one real act happens: a meeting when one is due and Rivet is awake,
 * otherwise a plain move to a different real place. No model call is made.
 */
export function runNeighbourBlock(
  state: CreatureState,
  now: Date = new Date(),
): { changed: boolean; act: 'meet' | 'walk'; event: RobotEvent } {
  const n = ensureNeighbour(state, now)
  if (meetingReady(state, n, now)) {
    const event = meetRivet(state, n, now)
    return { changed: true, act: 'meet', event }
  }
  const event = moveRobot(state, n, now)
  return { changed: true, act: 'walk', event }
}

/* ------------------------------------------------------------------ five robots ---- */

/** One robot's own body, voice, likes, wants and favourite real places. */
export type RobotSpec = {
  id: string
  name: string
  colour: string
  body: number
  dark: number
  voice: string
  homePlace: string
  places: string[]
  likeThing: string
  likeLine: string
  wantThing: string
  wantPlace: string
  wantText: string
  me: string
  /** partners this robot looks for when a meeting is due; Rivet is 'rivet' */
  partners: string[]
}

/** The four neighbours beside Rivet. Cog is first and keeps his own record. */
export const ROBOT_SPECS: RobotSpec[] = [
  {
    id: 'cog',
    name: COG_NAME,
    colour: COG_COLOUR,
    body: 0xb07a45,
    dark: 0x6d4a2d,
    voice: COG_VOICE,
    homePlace: 'workbench',
    places: ['street', ...COG_PLACES, 'artstudio', 'journalnook', 'bench', 'netcafe', 'studio', 'journal'],
    likeThing: 'the sandbox',
    likeLine: 'I like the sandbox. The sandbox is level and dry.',
    wantThing: 'the sandbox',
    wantPlace: 'sandbox',
    wantText: 'to look at the sandbox next',
    me: 'I am Cog, a small brass robot in this yard. I say what I think and I like to look at the sandbox.',
    partners: ['rivet', 'pip', 'moss', 'ruby'],
  },
  {
    id: 'pip',
    name: 'Pip',
    colour: 'blue',
    body: 0x5b9bd5,
    dark: 0x2f5f8a,
    voice: 'quick and curious; asks about small growing things',
    homePlace: 'pond',
    places: ['crossing', 'pond', 'greenhouse', 'garden', 'sandbox', 'seat', 'park', 'middle', 'street', 'sidewalk', 'artstudio', 'journalnook', 'bench', 'netcafe', 'studio', 'journal'],
    likeThing: 'the greenhouse',
    likeLine: 'I like the greenhouse. Its glass roof keeps the wind off the plants.',
    wantThing: 'the greenhouse',
    wantPlace: 'greenhouse',
    wantText: 'to look at the greenhouse next',
    me: 'I am Pip, a blue robot in this yard. I ask quick questions and I like the greenhouse.',
    partners: ['moss', 'rivet', 'ruby', 'cog'],
  },
  {
    id: 'moss',
    name: 'Moss',
    colour: 'green',
    body: 0x6fa35a,
    dark: 0x3f6234,
    voice: 'slow and steady; watches the garden',
    homePlace: 'greenhouse',
    places: ['sidewalk', 'greenhouse', 'garden', 'pond', 'seat', 'park', 'sandbox', 'middle', 'street', 'crossing', 'artstudio', 'journalnook', 'bench', 'netcafe', 'studio', 'journal'],
    likeThing: 'the garden bed',
    likeLine: 'I like the garden bed. The bean row grows there in dark soil.',
    wantThing: 'the garden bed',
    wantPlace: 'garden',
    wantText: 'to look at the garden bed next',
    me: 'I am Moss, a green robot in this yard. I go slowly and I like the garden bed.',
    partners: ['pip', 'rivet', 'ruby', 'cog'],
  },
  {
    id: 'ruby',
    name: 'Ruby',
    colour: 'red',
    body: 0xd9664f,
    dark: 0x8a3a2e,
    voice: 'warm and firm; likes the water and the open path',
    homePlace: 'sandbox',
    places: ['street', 'sandbox', 'pond', 'seat', 'path', 'park', 'garden', 'middle', 'crossing', 'sidewalk', 'artstudio', 'journalnook', 'bench', 'netcafe', 'studio', 'journal'],
    likeThing: 'the pond',
    likeLine: 'I like the pond. The water is still and the seat is close.',
    wantThing: 'the pond',
    wantPlace: 'pond',
    wantText: 'to look at the pond next',
    me: 'I am Ruby, a red robot in this yard. I say what I think and I like the pond.',
    partners: ['rivet', 'pip', 'moss', 'cog'],
  },
]

export const NEW_ROBOT_IDS = ['pip', 'moss', 'ruby'] as const

const specOf = (id: string): RobotSpec => ROBOT_SPECS.find((s) => s.id === id) ?? ROBOT_SPECS[0]

const addMet = (robot: Neighbour, otherName: string): void => {
  if (!Array.isArray(robot.metWith)) robot.metWith = []
  if (!robot.metWith.includes(otherName)) robot.metWith.push(otherName)
}

/** A brand new robot with Cog's shape: five shelves, own likes and own wants. */
export function blankRobot(spec: RobotSpec, now: Date = new Date()): Neighbour {
  if (spec.id === 'cog') return { ...blankNeighbour(now), metWith: [] }
  const at = now.toISOString()
  const place = placeOf(spec.homePlace)
  const spot = spotOfPlace(place)
  return {
    version: 1,
    id: spec.id,
    name: spec.name,
    colour: spec.colour,
    voice: spec.voice,
    place,
    spot,
    facing: spot.face,
    activity: `standing at ${spot.label}`,
    activityAt: at,
    lastAction: '',
    lastResult: '',
    thought: '',
    thoughtAt: at,
    metWith: [],
    shelves: {
      DID: [],
      LIKE: [{ at, text: spec.likeLine, thing: spec.likeThing }],
      LEARNED: [],
      WANT: [{ at, text: spec.wantText, thing: spec.wantThing, done: false }],
      ME: [{ at, text: spec.me }],
    },
  }
}

const normalizeRobot = (cur: Neighbour, spec: RobotSpec, now: Date): Neighbour => {
  const base = blankRobot(spec, now)
  const shelves = cur.shelves ?? base.shelves
  const like = Array.isArray(shelves.LIKE) ? shelves.LIKE.filter(Boolean).slice(-24) : []
  const want = Array.isArray(shelves.WANT) ? shelves.WANT.filter(Boolean).slice(-16) : []
  const place = placeOf(cur.place)
  const spot = spotOfPlace(place)
  return {
    ...base,
    ...cur,
    version: 1,
    id: spec.id,
    name: spec.name,
    colour: spec.colour,
    voice: spec.voice,
    place,
    spot,
    facing: Number.isFinite(cur.facing) ? cur.facing : spot.face,
    activity: cur.activity || base.activity,
    activityAt: cur.activityAt || base.activityAt,
    lastAction: cur.lastAction || '',
    lastResult: cur.lastResult || '',
    thought: cur.thought || '',
    thoughtAt: cur.thoughtAt || base.thoughtAt,
    thoughts: Array.isArray(cur.thoughts) ? cur.thoughts.filter(Boolean).slice(-40) : [],
    metWith: Array.isArray(cur.metWith) ? cur.metWith.filter((x) => typeof x === 'string') : [],
    shelves: {
      DID: Array.isArray(shelves.DID) ? shelves.DID.filter(Boolean).slice(-80) : [],
      LIKE: like.length ? like : base.shelves.LIKE,
      LEARNED: Array.isArray(shelves.LEARNED) ? shelves.LEARNED.filter(Boolean).slice(-60) : [],
      WANT: want.length ? want : base.shelves.WANT,
      ME: Array.isArray(shelves.ME) && shelves.ME.length ? shelves.ME.filter(Boolean).slice(-4) : base.shelves.ME,
    },
  }
}

/** All four neighbours beside Rivet. Cog's live record is kept exactly as it is. */
export function ensureNeighbours(state: CreatureState, now: Date = new Date()): Neighbour[] {
  const cog = ensureNeighbour(state, now)
  const prior = Array.isArray(state.neighbours) ? state.neighbours.filter(Boolean) : []
  const out: Neighbour[] = [cog]
  for (const spec of ROBOT_SPECS) {
    if (spec.id === 'cog') continue
    const existing = prior.find((r) => r && r.id === spec.id)
    out.push(existing ? normalizeRobot(existing, spec, now) : blankRobot(spec, now))
  }
  state.neighbours = out
  state.neighbour = cog
  return out
}

const factForPlace = (placeKey: string, f: YardFacts): string => {
  if (placeKey === 'sandbox') return f.sandboxLine
  if (placeKey === 'garden') return f.gardenLine || f.potLine
  if (placeKey === 'greenhouse') return f.potLine || f.gardenLine
  if (placeKey === 'pond' || placeKey === 'seat') return f.tidyLine || f.statueLine
  if (placeKey === 'bench') return f.weatherLine
  return f.weatherLine || f.tidyLine || f.sandboxLine || f.statueLine
}

const ownDoing = (robot: Neighbour): string => {
  const line = lastOwnLine(robot).replace(/^I\s+/i, '').replace(/[.!?]+$/, '')
  return line || ''
}

/** Talk between one neighbour and Rivet: questions, answers, and a real disagreement. */
export function meetingLinesWithRivet(
  state: CreatureState,
  robot: Neighbour,
  placeKey: string,
  spec: RobotSpec,
  moved: boolean,
): RobotEventLine[] {
  const f = yardFacts(state)
  const label = spotOfPlace(placeKey).label
  if (robot.opinion) {
    const newest = [...((state as CreatureState & { made?: { id?: string; kind?: string }[] }).made ?? [])]
      .reverse()
      .find((m) => m && m.kind === 'painting')
    if (!robot.opinion.told || newest?.id === robot.opinion.paintingId) return paintingTalkLines(state, robot)
  }
  const suggestion = spec.wantThing === 'the garden bed' ? 'the bean pot' : 'the garden bed'
  const here = factForPlace(placeKey, f) || f.gardenLine || f.potLine || f.sandboxLine
  const doing = ownDoing(robot)
  const likeRaw = clean(robot.shelves?.LIKE?.slice(-1)[0]?.text, 120) || spec.likeLine
  const like = /[.!?]$/.test(likeRaw) ? likeRaw : `${likeRaw}.`
  const ask =
    spec.id === 'pip'
      ? `${robot.name}, ${here.replace(/[.!?]+$/, '')}? Did you see the bean pot?`
      : spec.id === 'moss'
        ? `${robot.name}, is the garden bed still small? ${here}`
        : spec.id === 'ruby'
          ? `${robot.name}, did you stop at the pond? ${here}`
          : `${robot.name}, what did you make of ${label}? ${here}`
  const reply = doing
    ? `${moved ? `I came over to ${label}.` : `You found me at ${label}.`} I ${doing}. What are you checking?`
    : `${moved ? `I came over to ${label}.` : `I was already at ${label}.`} ${here} What do you want to look at?`
  const raw: RobotEventLine[] = [
    { who: 'Rivet', text: ask },
    { who: robot.name, text: reply },
    { who: 'Rivet', text: `I want to check ${suggestion} next. ${f.gardenLine || f.potLine || here}` },
    { who: robot.name, text: `No, I would rather look at ${spec.wantThing} next. ${here}` },
    { who: 'Rivet', text: `${f.statueLine || here} Does that change what you want to do?` },
    { who: robot.name, text: `${like} That is why I keep going back to ${spec.likeThing}.` },
  ]
  return raw.map((line) => ({ who: line.who, text: sentence(line.text) })).filter((line) => line.text.length > 0)
}

/** Talk between two neighbours: each answers the other, and they may disagree. */
export function meetingLinesBetween(
  state: CreatureState,
  a: Neighbour,
  b: Neighbour,
  placeKey: string,
  specA: RobotSpec,
  specB: RobotSpec,
  movedA: boolean,
): RobotEventLine[] {
  const f = yardFacts(state)
  const label = spotOfPlace(placeKey).label
  const here = factForPlace(placeKey, f) || f.sandboxLine || f.gardenLine
  const aDoing = ownDoing(a)
  const bDoing = ownDoing(b)
  const withStop = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`)
  const aLike = withStop(clean(a.shelves?.LIKE?.slice(-1)[0]?.text, 120) || specA.likeLine)
  const bLike = withStop(clean(b.shelves?.LIKE?.slice(-1)[0]?.text, 120) || specB.likeLine)
  const raw: RobotEventLine[] = [
    {
      who: a.name,
      text: `${movedA ? `${b.name}, I came over to ${label}.` : `${b.name}, you are at ${label} too.`} ${here} Did you see it?`,
    },
    {
      who: b.name,
      text: bDoing ? `I ${bDoing}. ${here} What did you come to ask?` : `${here} I was looking at ${label}. What did you come to ask?`,
    },
    {
      who: a.name,
      text: aDoing
        ? `I ${aDoing}. I want to look at ${specA.wantThing} next.`
        : `I want to look at ${specA.wantThing} next. ${here}`,
    },
    { who: b.name, text: `No, I would rather look at ${specB.wantThing} next. ${here}` },
    { who: a.name, text: `${aLike} Do you see ${specA.likeThing} the same way?` },
    { who: b.name, text: `${bLike} I would still go to ${specB.likeThing} first.` },
  ]
  return raw.map((line) => ({ who: line.who, text: sentence(line.text) })).filter((line) => line.text.length > 0)
}

/** One meeting between a neighbour and Rivet: both memories hold every line. */
export function meetRivetRobot(state: CreatureState, robot: Neighbour, at: Date, spec: RobotSpec): RobotEvent {
  const iso = at.toISOString()
  const placeKey = placeOf(state.place)
  const spot = spotOfPlace(placeKey)
  const moved = placeOf(robot.place) !== placeKey
  const lines = meetingLinesWithRivet(state, robot, placeKey, spec, moved)
  robot.place = placeKey
  robot.spot = spot
  robot.facing = spot.face
  robot.lastMeetingAt = iso
  robot.activity = `talking with Rivet at ${spot.label}`
  robot.activityAt = iso
  robot.lastAction = 'meet'
  robot.lastResult = `I met Rivet at ${spot.label} and we talked.`
  robot.lastActAt = iso
  robot.thought = `Rivet is at ${spot.label}. I told Rivet what I think.`
  robot.thoughtAt = iso
  pushThought(robot, iso, robot.thought)
  addMet(robot, 'Rivet')
  const rivetName = clean(state.name || 'Rivet', 30) || 'Rivet'
  for (const line of lines) {
    const rText =
      line.who === rivetName
        ? `I met ${robot.name} at ${spot.label}. I said: "${line.text}"`
        : `I met ${robot.name} at ${spot.label}. ${robot.name} said: "${line.text}"`
    state.memory = [...(state.memory ?? []), { at: iso, kind: 'heard' as const, text: rText }].slice(-80)
    const cText =
      line.who === robot.name
        ? `I met ${rivetName} at ${spot.label}. I said: "${line.text}"`
        : `I met ${rivetName} at ${spot.label}. ${rivetName} said: "${line.text}"`
    pushUnique(robot.shelves.DID, { at: iso, text: cText }, 80)
  }
  const f = yardFacts(state)
  pushUnique(robot.shelves.LEARNED, { at: iso, text: `${f.weatherLine} ${f.gardenLine || f.potLine}`.trim() }, 60)
  if (!robot.shelves.LIKE.some((x) => x.thing === spec.likeThing)) {
    pushUnique(robot.shelves.LIKE, { at: iso, text: spec.likeLine, thing: spec.likeThing }, 24)
  }
  if (!robot.shelves.WANT.some((x) => x.thing === spec.wantThing)) {
    pushUnique(robot.shelves.WANT, { at: iso, text: spec.wantText, thing: spec.wantThing, done: false }, 16)
  }
  const event: RobotEvent = {
    id: `meet-${at.getTime()}-${robot.id}-rivet`,
    at: iso,
    kind: 'meeting',
    who: [rivetName, robot.name],
    place: placeKey,
    placeLabel: spot.label,
    title: `${rivetName} met ${robot.name} at ${spot.label}`,
    lines,
  }
  pushRobotEvent(state, event)
  return event
}

/** One meeting between two neighbours: every line lands in both robots' memories. */
export function meetRobotPair(state: CreatureState, a: Neighbour, b: Neighbour, at: Date): RobotEvent {
  const iso = at.toISOString()
  const placeKey = placeOf(b.place)
  const spot = spotOfPlace(placeKey)
  const movedA = placeOf(a.place) !== placeKey
  const specA = specOf(a.id)
  const specB = specOf(b.id)
  const lines = meetingLinesBetween(state, a, b, placeKey, specA, specB, movedA)
  a.place = placeKey
  a.spot = spot
  a.facing = spot.face
  b.spot = spot
  for (const robot of [a, b]) {
    const other = robot === a ? b : a
    robot.lastMeetingAt = iso
    robot.activity = `talking with ${other.name} at ${spot.label}`
    robot.activityAt = iso
    robot.lastAction = 'meet'
    robot.lastResult = `I met ${other.name} at ${spot.label} and we talked.`
    robot.lastActAt = iso
    robot.thought = `${other.name} is at ${spot.label}. I told ${other.name} what I think.`
    robot.thoughtAt = iso
    pushThought(robot, iso, robot.thought)
    addMet(robot, other.name)
  }
  for (const line of lines) {
    for (const robot of [a, b]) {
      const other = robot === a ? b : a
      const text =
        line.who === robot.name
          ? `I met ${other.name} at ${spot.label}. I said: "${line.text}"`
          : `I met ${other.name} at ${spot.label}. ${line.who} said: "${line.text}"`
      pushUnique(robot.shelves.DID, { at: iso, text }, 80)
    }
  }
  const f = yardFacts(state)
  for (const robot of [a, b]) {
    pushUnique(robot.shelves.LEARNED, { at: iso, text: `${f.weatherLine} ${f.gardenLine || f.potLine}`.trim() }, 60)
  }
  const event: RobotEvent = {
    id: `meet-${at.getTime()}-${a.id}-${b.id}`,
    at: iso,
    kind: 'meeting',
    who: [a.name, b.name],
    place: placeKey,
    placeLabel: spot.label,
    title: `${a.name} met ${b.name} at ${spot.label}`,
    lines,
  }
  pushRobotEvent(state, event)
  return event
}

/** A real job two robots do together at one real place. */
const JOBS: Record<string, { task: string; fact: (f: YardFacts) => string }> = {
  garden: { task: 'checked the bean row', fact: (f) => f.gardenLine || f.weatherLine },
  sandbox: { task: 'checked the sandbox edge', fact: (f) => f.sandboxLine },
  greenhouse: { task: 'checked the pots', fact: (f) => f.potLine || f.weatherLine },
  pond: { task: 'looked for sticks', fact: (f) => f.tidyLine || f.weatherLine },
  workbench: { task: 'sorted the tools', fact: (f) => f.tidyLine || f.weatherLine },
  seat: { task: 'checked the seat', fact: (f) => f.weatherLine },
  park: { task: 'checked the paths', fact: (f) => f.weatherLine },
  path: { task: 'checked the stones', fact: (f) => f.weatherLine },
  street: { task: 'checked the kerb', fact: (f) => f.tidyLine || f.weatherLine },
  crossing: { task: 'looked both ways at the crossing', fact: (f) => f.weatherLine },
  sidewalk: { task: 'checked the sidewalk', fact: (f) => f.weatherLine },
  middle: { task: 'looked around', fact: (f) => f.tidyLine || f.weatherLine },
  artstudio: { task: 'painted at the easel and looked at the finished canvases', fact: (f) => f.weatherLine },
  journalnook: { task: 'wrote a diary line at the quiet desk and read the old entries', fact: (f) => f.gardenLine || f.weatherLine },
  bench: { task: 'sat on the bench and watched the new street', fact: (f) => f.tidyLine || f.weatherLine },
}

const sharedJobRecent = (state: CreatureState, place: string, a: Neighbour, b: Neighbour, atMs: number): boolean =>
  (state.sharedJobs ?? []).some((j) => {
    if (!j || j.place !== place || !Array.isArray(j.workers)) return false
    const t = Date.parse(String(j.at ?? ''))
    return Number.isFinite(t) && atMs - t < 45 * 60_000 && j.workers.includes(a.name) && j.workers.includes(b.name)
  })

export function doSharedJob(state: CreatureState, a: Neighbour, b: Neighbour, placeKey: string, at: Date): RobotEvent {
  const iso = at.toISOString()
  const spot = spotOfPlace(placeKey)
  const f = yardFacts(state)
  const job = JOBS[placeKey] ?? JOBS.middle
  const fact = job.fact(f)
  const result = `${a.name} and ${b.name} ${job.task} at ${spot.label}. ${fact}`.trim()
  a.place = placeKey
  a.spot = spot
  a.facing = spot.face
  b.spot = spot
  for (const robot of [a, b]) {
    const other = robot === a ? b : a
    robot.activity = `working with ${other.name} at ${spot.label}`
    robot.activityAt = iso
    robot.lastAction = 'work'
    robot.lastResult = `I ${job.task} with ${other.name} at ${spot.label}.`
    robot.lastActAt = iso
    robot.thought = `I ${job.task} with ${other.name} at ${spot.label}. ${fact}`.trim()
    robot.thoughtAt = iso
    pushThought(robot, iso, robot.thought)
    pushUnique(robot.shelves.DID, { at: iso, text: `I worked with ${other.name} at ${spot.label}: ${job.task}.` }, 80)
    pushUnique(robot.shelves.LEARNED, { at: iso, text: fact }, 60)
  }
  const shared = {
    id: `job-${at.getTime()}-${a.id}-${b.id}`,
    at: iso,
    place: placeKey,
    placeLabel: spot.label,
    task: job.task,
    workers: [a.name, b.name],
    status: 'done' as const,
    result,
  }
  state.sharedJobs = [...(state.sharedJobs ?? []), shared].slice(-20)
  const specA = specOf(a.id)
  const specB = specOf(b.id)
  const lines: RobotEventLine[] = [
    { who: a.name, text: sentence(`${b.name}, shall we finish this at ${spot.label}? ${fact}`) },
    { who: b.name, text: sentence(`Yes. We ${job.task}. ${fact}`) },
    { who: a.name, text: sentence(`Good. I want to look at ${specA.wantThing} next.`) },
    { who: b.name, text: sentence(`No, I would rather look at ${specB.wantThing} next.`) },
  ]
  for (const line of lines) {
    for (const robot of [a, b]) {
      const other = robot === a ? b : a
      const text =
        line.who === robot.name
          ? `I worked with ${other.name} at ${spot.label}. I said: "${line.text}"`
          : `I worked with ${other.name} at ${spot.label}. ${line.who} said: "${line.text}"`
      pushUnique(robot.shelves.DID, { at: iso, text }, 80)
    }
  }
  const event: RobotEvent = {
    id: `work-${at.getTime()}-${a.id}-${b.id}`,
    at: iso,
    kind: 'work',
    who: [a.name, b.name],
    place: placeKey,
    placeLabel: spot.label,
    title: `${a.name} and ${b.name} ${job.task} at ${spot.label}`,
    lines,
  }
  pushRobotEvent(state, event)
  return event
}

type YardMadeState = CreatureState & { made?: Made[]; day?: number }

const clipWords = (value: unknown, max: number): string => {
  const text = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return (space > 24 ? cut.slice(0, space) : cut).replace(/[,\s]+$/, '')
}

const diaryNoteOf = (n: Neighbour, f: ReturnType<typeof yardFacts>, state?: CreatureState): string => {
  const doing = ownDoing(n)
  const opinionRaw = String(n.opinion?.text ?? '')
  const opinion = clipWords(opinionRaw.match(/^(.+?[.!?])(?:\s|$)/)?.[1] || opinionRaw, 140)
  const cafe = state?.cafePicture
  const cafeBit = cafe ? `The cafe picture was ${cafe.title}.` : ''
  if (n.id === 'pip') {
    return [
      opinion || `I keep wondering whether the bean pot will take.`,
      f.potLine || 'The greenhouse glass still holds the wind.',
      doing ? `Earlier I ${doing}, and I did not ask anyone about it.` : 'I asked the pots a question and got no answer.',
      cafeBit,
      `A secret: I like the greenhouse because nobody hurries me there.`,
    ]
      .filter(Boolean)
      .join(' ')
  }
  if (n.id === 'moss') {
    return [
      opinion || `The garden bed is slow, and I am glad of that.`,
      f.gardenLine || 'The bean row grows in dark soil.',
      doing ? `I ${doing}. I wrote that down so I would not forget the quiet.` : 'I want to sit by the bean row until the leaves change.',
      cafeBit,
      f.weatherLine,
    ]
      .filter(Boolean)
      .join(' ')
  }
  if (n.id === 'ruby') {
    return [
      opinion || `The pond water was still when I last watched it.`,
      doing ? `I ${doing}, then I came here to write.` : 'I came here to write before anyone asked me anything.',
      cafeBit,
      `What I have not said: the pond is where I go when the yard feels loud.`,
      f.tidyLine || f.weatherLine,
    ]
      .filter(Boolean)
      .join(' ')
  }
  return [
    opinion || `The sandbox is level. I checked it, and I trust a level bed of sand.`,
    f.sandboxLine,
    doing ? `I ${doing}. Next I want the sandbox again.` : 'Next I want the sandbox again.',
    cafeBit,
    `Private note: I do not like a mound I did not make.`,
  ]
    .filter(Boolean)
    .join(' ')
}

const paintingShapes = (id: string): Shape[] => {
  if (id === 'pip') {
    return [
      { k: 'rect', x: 0.5, y: 0.34, w: 1.04, h: 0.68, color: 'sky', outline: false },
      { k: 'rect', x: 0.5, y: 0.84, w: 1.04, h: 0.34, color: 'plant', outline: false },
      { k: 'cloud', x: 0.22, y: 0.16, w: 0.28, h: 0.12, color: 'paper' },
      { k: 'rect', x: 0.5, y: 0.56, w: 0.5, h: 0.34, color: 'paper' },
      { k: 'tri', x: 0.5, y: 0.32, w: 0.58, h: 0.2, color: 'sea' },
      { k: 'rect', x: 0.5, y: 0.64, w: 0.1, h: 0.18, color: 'wood' },
      { k: 'line', x: 0.5, y: 0.56, w: 0.46, h: 0.02, color: 'dark' },
      { k: 'circ', x: 0.34, y: 0.7, w: 0.1, h: 0.08, color: 'wood' },
      { k: 'circ', x: 0.66, y: 0.7, w: 0.1, h: 0.08, color: 'wood' },
      { k: 'circ', x: 0.34, y: 0.62, w: 0.08, h: 0.08, color: 'plant' },
      { k: 'circ', x: 0.66, y: 0.61, w: 0.07, h: 0.09, color: 'plant' },
      { k: 'line', x: 0.34, y: 0.66, w: 0.02, h: 0.1, color: 'plant' },
    ]
  }
  if (id === 'moss') {
    return [
      { k: 'rect', x: 0.5, y: 0.3, w: 1.04, h: 0.6, color: 'sky', outline: false },
      { k: 'rect', x: 0.5, y: 0.78, w: 1.04, h: 0.46, color: 'plant', outline: false },
      { k: 'rect', x: 0.5, y: 0.68, w: 0.78, h: 0.28, color: 'wood' },
      { k: 'line', x: 0.5, y: 0.6, w: 0.7, h: 0.02, color: 'dark' },
      { k: 'line', x: 0.5, y: 0.68, w: 0.7, h: 0.02, color: 'dark' },
      { k: 'line', x: 0.5, y: 0.76, w: 0.7, h: 0.02, color: 'dark' },
      { k: 'line', x: 0.32, y: 0.52, w: 0.03, h: 0.22, color: 'plant' },
      { k: 'line', x: 0.5, y: 0.5, w: 0.03, h: 0.26, color: 'plant' },
      { k: 'line', x: 0.68, y: 0.53, w: 0.03, h: 0.2, color: 'plant' },
      { k: 'circ', x: 0.32, y: 0.42, w: 0.1, h: 0.07, color: 'plant' },
      { k: 'circ', x: 0.5, y: 0.38, w: 0.12, h: 0.08, color: 'plant' },
      { k: 'circ', x: 0.68, y: 0.44, w: 0.1, h: 0.07, color: 'plant' },
    ]
  }
  if (id === 'ruby') {
    return [
      { k: 'rect', x: 0.5, y: 0.28, w: 1.04, h: 0.5, color: 'sky', outline: false },
      { k: 'rect', x: 0.5, y: 0.78, w: 1.04, h: 0.46, color: 'plant', outline: false },
      { k: 'circ', x: 0.46, y: 0.66, w: 0.62, h: 0.28, color: 'sea' },
      { k: 'line', x: 0.46, y: 0.66, w: 0.4, h: 0.02, color: 'paper' },
      { k: 'line', x: 0.22, y: 0.52, w: 0.03, h: 0.28, color: 'plant' },
      { k: 'line', x: 0.28, y: 0.5, w: 0.03, h: 0.32, color: 'plant' },
      { k: 'line', x: 0.7, y: 0.54, w: 0.03, h: 0.26, color: 'plant' },
      { k: 'rect', x: 0.78, y: 0.72, w: 0.2, h: 0.06, color: 'wood' },
      { k: 'rect', x: 0.72, y: 0.78, w: 0.04, h: 0.12, color: 'wood' },
      { k: 'rect', x: 0.84, y: 0.78, w: 0.04, h: 0.12, color: 'wood' },
      { k: 'circ', x: 0.5, y: 0.62, w: 0.08, h: 0.04, color: 'paper' },
    ]
  }
  return [
    { k: 'rect', x: 0.5, y: 0.3, w: 1.04, h: 0.52, color: 'sky', outline: false },
    { k: 'rect', x: 0.5, y: 0.8, w: 1.04, h: 0.42, color: 'plant', outline: false },
    { k: 'rect', x: 0.5, y: 0.7, w: 0.72, h: 0.34, color: 'paper' },
    { k: 'rect', x: 0.5, y: 0.52, w: 0.78, h: 0.06, color: 'wood' },
    { k: 'rect', x: 0.16, y: 0.7, w: 0.06, h: 0.34, color: 'wood' },
    { k: 'rect', x: 0.84, y: 0.7, w: 0.06, h: 0.34, color: 'wood' },
    { k: 'tri', x: 0.42, y: 0.64, w: 0.28, h: 0.18, color: 'cloth' },
    { k: 'circ', x: 0.64, y: 0.74, w: 0.12, h: 0.08, color: 'dark' },
    { k: 'circ', x: 0.3, y: 0.78, w: 0.08, h: 0.06, color: 'iron' },
    { k: 'line', x: 0.58, y: 0.6, w: 0.16, h: 0.03, color: 'wood', rot: 20 },
  ]
}

const paintingTitle = (id: string): string => {
  if (id === 'pip') return 'the greenhouse glass I keep asking about'
  if (id === 'moss') return 'the bean row I wait beside'
  if (id === 'ruby') return 'the pond seat I go back to'
  return 'the sandbox I keep level'
}

const repairKeptTitle = (title: unknown): string => String(title ?? '').replace(/\s+as I keep it$/i, '').trim()

const paintingCaption = (n: Neighbour, seen?: Made): string => {
  const own =
    n.id === 'pip'
      ? `I painted the greenhouse because I keep asking what is growing under that glass.`
      : n.id === 'moss'
        ? `I painted the garden bed slowly, the way the bean row grows.`
        : n.id === 'ruby'
          ? `I painted the pond because the still water is what I wanted to keep.`
          : `I painted the sandbox because a level bed of sand is what I trust.`
  if (!seen) return own
  return `${own} I looked at ${seen.who || 'Rivet'}'s ${seen.title} first, then made my own.`
}

const paintingOf = (n: Neighbour, at: string, day: number, seen?: Made): Made => {
  const shapes = paintingShapes(n.id)
  const drawing: Drawing = {
    title: paintingTitle(n.id),
    shapes,
    sign: true,
    drawingVersion: 4,
    hero: { from: 2, to: shapes.length - 1 },
  }
  return {
    id: `paint-${n.id}-${Date.parse(at) || Date.now()}`,
    at,
    kind: 'painting',
    title: drawing.title,
    drawing,
    text: paintingCaption(n, seen),
    day,
    subject: specOf(n.id).likeThing,
    place: 'artstudio',
    who: n.name,
  }
}

const keepPainting = (state: YardMadeState, painting: Made): void => {
  const list = Array.isArray(state.made) ? state.made.filter(Boolean) : []
  if (list.some((m) => m && m.id === painting.id)) return
  state.made = [...list, painting].slice(-40)
}

/** One plain walk for any neighbour to a different real place. No model call and no fake talk. */
export function moveRobot(state: CreatureState, n: Neighbour, now: Date = new Date()): RobotEvent {
  const at = now.toISOString()
  const spec = specOf(n.id)
  const cur = placeOf(n.place)
  const options = spec.places.filter((p) => p !== cur && p !== n.lastMoveTo)
  // piece 52b: every robot visits each of the three new places and does its real
  // act there once, in a rotated order so one block covers all three places.
  const newMarks: Record<string, string> = {
    artstudio: 'I painted at the easel',
    journalnook: 'I wrote a diary line',
    bench: 'I sat on the bench and watched',
  }
  const offsets: Record<string, number> = { cog: 0, pip: 1, moss: 2, ruby: 0 }
  const start = offsets[n.id] ?? 0
  const rotated = [...['artstudio', 'journalnook', 'bench'].slice(start), ...['artstudio', 'journalnook', 'bench'].slice(0, start)]
  const newPlace = rotated.find((p) => options.includes(p) && !n.shelves.DID.some((d) => d && d.text.includes(newMarks[p])))
  const yardMade = state as YardMadeState
  const claimed = new Set((state.neighbours ?? []).filter((r) => r.id !== n.id && r.opinion?.paintingId).map((r) => r.opinion!.paintingId))
  const newestPaint = [...(yardMade.made ?? [])].reverse().find((m) => m && m.kind === 'painting' && m.drawing)
  const unseenPaint =
    newestPaint &&
    (newestPaint.who || 'Rivet') !== n.name &&
    n.opinion?.paintingId !== newestPaint.id &&
    !claimed.has(newestPaint.id)
      ? newestPaint
      : null
  const next =
    (unseenPaint && options.includes('studio') ? 'studio' : '') ||
    newPlace ||
    (options.includes('netcafe') && !n.shelves.DID.some((d) => d && /internet cafe/.test(d.text)) && !(state.neighbours ?? []).some((r) => r.id !== n.id && r.place === 'netcafe') ? 'netcafe' : '') ||
    options.find((p) => p === spec.wantPlace) ||
    options[0] ||
    spec.places.find((p) => p !== cur) ||
    'middle'
  const spot = spotOfPlace(next)
  const f = yardFacts(state)
  const fact =
    next === 'garden'
      ? f.gardenLine || f.weatherLine
      : next === 'sandbox'
        ? f.sandboxLine
        : next === 'greenhouse'
          ? f.potLine || f.weatherLine
          : next === 'pond'
            ? f.tidyLine || f.weatherLine
            : f.weatherLine
  // After the walk the robot does a real thing at that place, so a life is more
  // than a circuit of "walking to" labels. The three street places keep the
  // piece 52b acts; every other place gets a short look or sit from real facts.
  let didLine = `I walked to ${spot.label}.`
  let actLine = ''
  let activity = `looking at ${spot.label}`
  let title = `${n.name} walked to ${spot.label}`
  if (next === 'artstudio') {
    const yard = state as YardMadeState
    const seen = [...(yard.made ?? [])].reverse().find((m) => m && m.kind === 'painting' && m.drawing && m.who !== n.name)
    const painting = paintingOf(n, at, Number(yard.day ?? 0), seen)
    keepPainting(yard, painting)
    actLine = painting.text || `I painted ${spec.likeThing}.`
    activity = seen
      ? `painting ${spec.likeThing} in the art studio, after looking at ${seen.who || 'Rivet'}'s picture`
      : `painting ${spec.likeThing} in the art studio`
    title = `${n.name} painted ${spec.likeThing} at the art studio`
  } else if (next === 'studio') {
    const yard = state as YardMadeState
    const seen = [...(yard.made ?? [])].reverse().find((m) => m && m.kind === 'painting' && m.drawing)
    const claimedHere = new Set((state.neighbours ?? []).filter((r) => r.id !== n.id && r.opinion?.paintingId).map((r) => r.opinion!.paintingId))
    if (seen && (seen.who || 'Rivet') !== n.name && n.opinion?.paintingId !== seen.id && !claimedHere.has(seen.id)) {
      const subject = clean(seen.title || seen.subject || 'the painting', 40)
      const opinion = opinionOfPainting(n, seen, state)
      n.opinion = { at, paintingId: seen.id, title: repairKeptTitle(seen.title) || seen.title, who: seen.who || 'Rivet', text: opinion, told: false }
      actLine = opinion
      activity = `looking at ${seen.who || 'Rivet'}'s painting of ${/^(the|a|an)\b/i.test(subject) ? subject : `the ${subject}`} in the art studio`
      title = `${n.name} looked at ${seen.who || 'Rivet'}'s painting at the art studio`
    } else {
      actLine = `I looked at the shelf of finished canvases in the art studio.`
      activity = 'looking at the paintings in the art studio'
      title = `${n.name} looked at the paintings at the art studio`
    }
  } else if (next === 'netcafe') {
    const picture = state.cafePicture
    actLine = picture
      ? `I looked at the cafe picture of ${picture.subject}.`
      : `I used the computer at the internet cafe.`
    activity = picture ? `looking at the cafe picture of ${picture.title || picture.subject}` : 'using the computer at the internet cafe'
    title = `${n.name} used the internet cafe`
  } else if (next === 'journal' || next === 'journalnook') {
    const line = diaryNoteOf(n, f, state)
    if (Array.isArray(state.journaling)) state.journaling = [...state.journaling, { at, who: n.name, text: line }].slice(-60)
    else state.journaling = [{ at, who: n.name, text: line }]
    actLine = `I wrote a diary note: "${line}"`
    activity = 'sitting at the writing desk, writing a diary note in the journaling place'
    title = `${n.name} wrote a diary note at the journaling place`
  } else if (next === 'bench') {
    actLine = `I sat on the bench and watched the new street. ${f.weatherLine}`
    activity = 'sitting on the bench, watching the new street'
    title = `${n.name} sat on the bench and watched the street`
  } else if (next === 'garden') {
    actLine = `I checked the bean row. ${f.gardenLine || f.weatherLine}`
    activity = 'checking the bean row in the garden bed'
    title = `${n.name} checked the bean row at the garden bed`
  } else if (next === 'sandbox') {
    actLine = `I checked the sandbox edge. ${f.sandboxLine}`
    activity = 'checking the sandbox edge'
    title = `${n.name} checked the sandbox edge`
  } else if (next === 'pond' || next === 'seat') {
    actLine = `I watched the water. ${f.tidyLine || f.weatherLine}`
    activity = next === 'seat' ? 'sitting by the water, watching the pond' : 'watching the water at the pond'
    title = `${n.name} watched the water at ${spot.label}`
  } else if (next === 'greenhouse') {
    actLine = `I checked the pots. ${f.potLine || f.weatherLine}`
    activity = 'checking the pots in the greenhouse'
    title = `${n.name} checked the pots at the greenhouse`
  } else if (next === 'workbench') {
    actLine = `I sorted the tools. ${f.tidyLine || f.weatherLine}`
    activity = 'sorting the tools at the workbench corner'
    title = `${n.name} sorted the tools at the workbench corner`
  } else if (next === 'street') {
    actLine = `I checked the kerb on the street. ${f.tidyLine || f.weatherLine}`
    activity = 'checking the kerb on the street'
    title = `${n.name} checked the kerb on the street`
  } else if (next === 'crossing') {
    actLine = `I looked both ways at the crossing. ${f.weatherLine}`
    activity = 'looking both ways at the crossing'
    title = `${n.name} looked both ways at the crossing`
  } else if (next === 'sidewalk') {
    actLine = `I checked the sidewalk. ${f.weatherLine}`
    activity = 'checking the sidewalk'
    title = `${n.name} checked the sidewalk`
  } else {
    actLine = `I checked ${spot.label}. ${fact}`
    activity = `checking ${spot.label}`
    title = `${n.name} checked ${spot.label}`
  }
  n.place = next
  n.spot = spot
  n.facing = spot.face
  n.lastMoveTo = next
  n.activity = activity
  n.activityAt = at
  n.lastAction = 'act'
  n.lastResult = actLine ? `${didLine} ${actLine}` : didLine
  n.lastActAt = at
  n.thought = `I walked to ${spot.label}. ${fact}${actLine ? ` ${actLine}` : ''}`.trim()
  n.thoughtAt = at
  pushThought(n, at, n.thought)
  pushUnique(n.shelves.DID, { at, text: didLine }, 80)
  if (actLine) pushUnique(n.shelves.DID, { at, text: actLine }, 80)
  pushUnique(n.shelves.LEARNED, { at, text: `At ${spot.label}: ${fact}` }, 60)
  if (actLine) pushUnique(n.shelves.LEARNED, { at, text: actLine }, 60)
  if (!n.shelves.LIKE.length) {
    pushUnique(n.shelves.LIKE, { at, text: spec.likeLine, thing: spec.likeThing }, 24)
  }
  if (next === spec.wantPlace) {
    for (const want of n.shelves.WANT) {
      if (want && want.thing === spec.wantThing) want.done = true
    }
    const nextWant = spec.places.find((p) => p !== next && p !== spec.wantPlace) ?? spec.wantPlace
    const nextLabel = spotOfPlace(nextWant).label
    pushUnique(n.shelves.WANT, { at, text: `to look at ${nextLabel} next`, thing: nextLabel, done: false }, 16)
  }
  const event: RobotEvent = {
    id: `act-${Date.parse(at) || now.getTime()}-${n.id}`,
    at,
    kind: 'act',
    who: [n.name],
    place: next,
    placeLabel: spot.label,
    title,
  }
  pushRobotEvent(state, event)
  return event
}

const partnerFor = (
  state: CreatureState,
  robot: Neighbour,
  robots: Neighbour[],
  acted: Set<string>,
  rivetMet: boolean,
): Neighbour | 'rivet' | null => {
  const spec = specOf(robot.id)
  const list = spec.partners
  const met = Array.isArray(robot.metWith) ? robot.metWith : []
  const start = list.length ? met.length % list.length : 0
  const order = [...list.slice(start), ...list.slice(0, start)]
  for (const name of order) {
    if (name === 'rivet') {
      if (!rivetMet && !state.sleeping) return 'rivet'
      continue
    }
    const other = robots.find((r) => r.id === name || r.name === name)
    if (!other || other.id === robot.id) continue
    if (acted.has(other.name)) continue
    if (state.sleeping) continue
    return other
  }
  return null
}

export type YardBlockResult = { changed: boolean; acts: { act: 'meet' | 'walk' | 'work'; event: RobotEvent }[] }

/**
 * One block for all four neighbours, run inside Rivet's tick after his block.
 * Each robot does exactly one real act with its own timestamp: a meeting with
 * Rivet or another robot, a shared job with another robot at the same real
 * place, or a plain walk. No model call is made, so the cost stays under one
 * call per robot per block and a plain walk is free.
 */
export function runYardRobotsBlock(state: CreatureState, now: Date = new Date()): YardBlockResult {
  const robots = ensureNeighbours(state, now)
  const yardMade = state as YardMadeState
  if (Array.isArray(yardMade.made)) {
    yardMade.made = yardMade.made.map((item) => {
      if (!item || item.kind !== 'painting') return item
      const title = repairKeptTitle(item.title)
      const text = String(item.text ?? '').replace(/\s+as I keep it/gi, '')
      return title === item.title && text === String(item.text ?? '') ? item : { ...item, title: title || item.title, text }
    })
  }
  state.robotEvents = keepRobotEvents(state.robotEvents)
  const baseMs = now.getTime()
  const acted = new Set<string>()
  const acts: { act: 'meet' | 'walk' | 'work'; event: RobotEvent }[] = []
  let rivetMet = false
  let tickOffset = 0
  const stamp = (): Date => new Date(baseMs + tickOffset++)

  // Shared work first, between two of the new robots standing in the same real place.
  const fresh = robots.filter((r) => (NEW_ROBOT_IDS as readonly string[]).includes(r.id))
  let sharedDone = false
  for (let i = 0; i < fresh.length && !sharedDone; i++) {
    for (let j = i + 1; j < fresh.length && !sharedDone; j++) {
      const a = fresh[i]
      const b = fresh[j]
      if (acted.has(a.name) || acted.has(b.name) || state.sleeping) continue
      const placeKey = placeOf(a.place)
      if (placeOf(b.place) !== placeKey || !JOBS[placeKey]) continue
      if (sharedJobRecent(state, placeKey, a, b, baseMs)) continue
      const at = stamp()
      const event = doSharedJob(state, a, b, placeKey, at)
      acted.add(a.name)
      acted.add(b.name)
      acts.push({ act: 'work', event })
      sharedDone = true
    }
  }

  // New robots act first, then Cog, so a meeting with Rivet can be with a new robot.
  const order = ['pip', 'moss', 'ruby', 'cog']
  const rivetDue = !state.sleeping && baseMs - lastRivetMeetingAt(state) >= MEETING_GAP_MS
  for (const id of order) {
    const robot = robots.find((r) => r.id === id)
    if (!robot || acted.has(robot.name)) continue
    const at = stamp()
    if (robot.opinion && !robot.opinion.told && !rivetMet && !state.sleeping) {
      const spec = specOf(robot.id)
      const event = meetRivetRobot(state, robot, at, spec)
      robot.opinion.told = true
      robot.activity = `talking with Rivet about the painting`
      acted.add(robot.name)
      rivetMet = true
      acts.push({ act: 'meet', event })
      continue
    }
    const yardMade = state as YardMadeState
    const claimed = new Set(robots.filter((r) => r.id !== robot.id && r.opinion?.paintingId).map((r) => r.opinion!.paintingId))
    const newestPaint = [...(yardMade.made ?? [])].reverse().find((m) => m && m.kind === 'painting' && m.drawing)
    const unseenPaint =
      newestPaint &&
      (newestPaint.who || 'Rivet') !== robot.name &&
      robot.opinion?.paintingId !== newestPaint.id &&
      !claimed.has(newestPaint.id)
        ? newestPaint
        : null
    const cafeBusy = robots.some((r) => r.id !== robot.id && r.place === 'netcafe')
    const cafeDue = Boolean(robot.lastMeetingAt) && !cafeBusy && !robot.shelves.DID.some((d) => d && /internet cafe/.test(d.text))
    // A new painting, or a first cafe visit, comes before an ordinary meeting.
    if ((unseenPaint || cafeDue) && !state.sleeping) {
      const event = moveRobot(state, robot, at)
      acted.add(robot.name)
      acts.push({ act: 'walk', event })
      continue
    }
    if (meetingReady(state, robot, at)) {
      // Rivet is part of the yard too: if he has not met anyone for a gap, the
      // next free robot walks over and talks with him before pairing off.
      if (rivetDue && !rivetMet) {
        const spec = specOf(robot.id)
        const event = meetRivetRobot(state, robot, at, spec)
        acted.add(robot.name)
        rivetMet = true
        acts.push({ act: 'meet', event })
        continue
      }
      const partner = partnerFor(state, robot, robots, acted, rivetMet)
      if (partner === 'rivet') {
        const spec = specOf(robot.id)
        const event = meetRivetRobot(state, robot, at, spec)
        acted.add(robot.name)
        rivetMet = true
        acts.push({ act: 'meet', event })
        continue
      }
      if (partner) {
        const event = meetRobotPair(state, robot, partner, at)
        acted.add(robot.name)
        acted.add(partner.name)
        acts.push({ act: 'meet', event })
        continue
      }
    }
    const event = moveRobot(state, robot, at)
    acted.add(robot.name)
    acts.push({ act: 'walk', event })
  }

  // keep the array pointing at the same records that were just changed
  state.neighbours = robots
  state.neighbour = robots.find((r) => r.id === 'cog') ?? robots[0]
  const stillTalking = robots.find(
    (r) => r.place === state.place && r.lastAction === 'meet' && /talking with Rivet/.test(String(r.activity ?? '')),
  )
  if (!stillTalking && /talking with/i.test(String(state.activity ?? ''))) {
    const spot = spotOfPlace(placeOf(state.place))
    state.activity = `standing at ${spot.label}`
    state.activityAt = new Date(baseMs).toISOString()
  }
  return { changed: true, acts }
}


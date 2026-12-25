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

import type { CreatureState, Neighbour, NeighbourShelfLine, RobotEvent, RobotEventLine } from '../../shared/types'
import { spotOf, type Spot } from '../../shared/zoo'

export const COG_NAME = 'Cog'
export const COG_COLOUR = 'brass'
export const COG_VOICE = 'plain and blunt; says what it would look at next'
/** How often Cog may start another meeting. */
export const MEETING_GAP_MS = 15 * 60_000

/** Real yard places Cog walks between, away from a meeting. */
export const COG_PLACES = ['garden', 'sandbox', 'pond', 'greenhouse', 'workbench', 'seat', 'park'] as const

const clean = (value: unknown, max = 150): string =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s.]+$/, '')
    .slice(0, max)

const firstClause = (value: unknown, max = 100): string => {
  let text = clean(value, 320)
  text = text.split(/(?<=[.!?])\s+/)[0] ?? text
  if (text.length > max) {
    // stop at a real word or clause, never in the middle of a word
    const comma = text.indexOf(', ')
    if (comma > 12) text = text.slice(0, comma)
    else {
      const cut = text.slice(0, max)
      const space = cut.lastIndexOf(' ')
      text = space > 20 ? cut.slice(0, space) : cut
    }
  }
  return text.replace(/[\s,.;:]+$/, '')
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

/** The real world facts Cog can see and talk about. Every line comes from state. */
export type YardFacts = {
  weather: string
  weatherLine: string
  potLine: string
  gardenLine: string
  statueLine: string
  sandboxLine: string
  tidyLine: string
  rivetLine: string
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
  const rawAct = firstClause(state.activity || state.lastResult)
  let rivetLine = ''
  if (rawAct && !/^[a-z_]+"\s*:/i.test(rawAct)) {
    const act = rawAct.replace(/^You\s+/, 'I ')
    rivetLine = /^I\b/.test(act) ? act : /^\w+ing\b/i.test(act) ? `I am ${act}` : `I ${act}`
  }
  return { weather, weatherLine: `The weather is ${weather}.`, potLine, gardenLine, statueLine, sandboxLine, tidyLine, rivetLine }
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
      LIKE: shelf(),
      LEARNED: shelf(),
      WANT: shelf(),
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
    shelves: {
      DID: Array.isArray(shelves.DID) ? shelves.DID.filter(Boolean).slice(-80) : [],
      LIKE: Array.isArray(shelves.LIKE) ? shelves.LIKE.filter(Boolean).slice(-24) : [],
      LEARNED: Array.isArray(shelves.LEARNED) ? shelves.LEARNED.filter(Boolean).slice(-60) : [],
      WANT: Array.isArray(shelves.WANT) ? shelves.WANT.filter(Boolean).slice(-16) : [],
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
  const f = yardFacts(state)
  const label = spotOfPlace(placeKey).label
  const rivetLine = f.rivetLine || `I am at ${label}`
  const rivetThing = f.gardenLine || f.potLine || f.weatherLine
  const cogThing = f.sandboxLine
  const rivetLast = f.statueLine || f.weatherLine
  const raw: RobotEventLine[] = [
    { who: 'Rivet', text: `${rivetLine}.` },
    { who: n.name, text: `I came over to ${label}. ${f.tidyLine || f.potLine || f.weatherLine}` },
    { who: 'Rivet', text: `${rivetThing} I want to check ${f.gardenLine ? 'the garden bed' : 'the bean pot'} next.` },
    { who: n.name, text: `${cogThing} No, I would rather look at the sandbox next.` },
    { who: 'Rivet', text: `${rivetLast}` },
    { who: n.name, text: `${f.weatherLine} I like the sandbox.` },
  ]
  return raw.map((line) => ({ who: line.who, text: sentence(line.text) })).filter((line) => line.text.length > 0)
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
  state.robotEvents = [...(state.robotEvents ?? []), event].slice(-30)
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
  state.robotEvents = [...(state.robotEvents ?? []), event].slice(-30)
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
  const event = moveCog(state, n, now)
  return { changed: true, act: 'walk', event }
}

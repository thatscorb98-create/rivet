/**
 * Robots use the yard amenities on their own, with no model call.
 *
 * The internet cafe computer reads one public page and keeps a picture subject
 * from that page. It does not download an image file. Rivet then paints that
 * subject at the art studio. A neighbour can look at the painting, form an
 * opinion, and talk to Rivet about it.
 */

import type { CreatureState, Neighbour } from '../../shared/types'
import { compose, lookForSubject } from '../../shared/subjects'
import { spotOf, type Made } from '../../shared/zoo'
import { ensureNeighbours, keepRobotEvents, meetRivetRobot, ROBOT_SPECS } from './neighbour'

type YardMade = CreatureState & { made?: Made[]; day?: number; hour?: number }

const clean = (value: unknown, max = 160): string =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

const idleRivet = (state: CreatureState): boolean =>
  /standing still|did nothing|standing at/i.test(String(state.activity ?? '')) || !String(state.activity ?? '').trim()

const subjectFromText = (text: string): string => {
  const look = lookForSubject(text)
  if (look && look !== 'generic') return look
  const word = clean(text, 40).split(/\s+/).find((w) => w.length > 3 && !/^(the|and|from|with|that|this|wikipedia)$/i.test(w))
  return word || 'cat'
}

/** The picture the cafe keeps. A real lookup title is used when one is already in state. */
export function cafePictureOf(state: CreatureState, now: Date = new Date()): NonNullable<CreatureState['cafePicture']> {
  const lookup = [...(state.lookups ?? [])].reverse().find((row) => row && (row.title || row.learned))
  const title = clean(lookup?.title || lookup?.learned || 'a cat', 80) || 'a cat'
  const subject = subjectFromText(`${title} ${lookup?.learned ?? ''} ${lookup?.topic ?? ''}`)
  const named = subject === 'greenhouse' ? 'the greenhouse' : subject === 'cat' ? 'a cat' : subject
  const lines = (lookup?.lines ?? []).map((line) => clean(line, 140)).filter(Boolean).slice(0, 3)
  return {
    at: now.toISOString(),
    subject,
    title: named === 'a cat' ? 'a cat' : named,
    lines: lines.length ? lines : [`The cafe computer showed a picture of ${named}.`],
    painted: false,
    imageFetched: false,
  }
}

const placeRivet = (state: CreatureState, place: string, activity: string, result: string, at: string): void => {
  const spot = spotOf(place)
  state.place = spot.key
  state.spot = spot
  state.facing = spot.face
  state.activity = activity
  state.activityAt = at
  state.lastAction = place === 'studio' ? 'paint' : 'lookup'
  state.lastResult = result
  state.thought = result
  state.thoughtAt = at
}

/** Rivet uses the cafe, then the studio, when he is free to choose his own next act. */
export function runRivetAmenityStep(state: CreatureState, now: Date = new Date(), force = false): { changed: boolean; step: string } {
  if (state.sleeping) return { changed: false, step: '' }
  const at = now.toISOString()
  const yard = state as YardMade
  const picture = state.cafePicture
  if (picture && !picture.painted) {
    const drawing = compose(picture.subject, picture.title, { count: (yard.made ?? []).length, hour: Number(yard.hour ?? 12), day: Number(yard.day ?? 1) })
    const painting: Made = {
      id: `paint-rivet-cafe-${now.getTime()}`,
      at,
      kind: 'painting',
      title: picture.title,
      drawing,
      text: `I painted ${picture.title} after the internet cafe showed me a picture of it.`,
      day: Number(yard.day ?? 0),
      subject: picture.subject,
      place: 'studio',
      who: 'Rivet',
    }
    yard.made = [...(yard.made ?? []), painting].slice(-40)
    state.cafePicture = { ...picture, painted: true }
    placeRivet(state, 'studio', `painting ${picture.title} at the art studio, from the cafe picture`, painting.text || '', at)
    state.memory = [...(state.memory ?? []), { at, kind: 'act' as const, text: `I painted ${picture.title} at the art studio.` }].slice(-80)
    return { changed: true, step: 'paint' }
  }
  if (!force && !idleRivet(state)) return { changed: false, step: '' }
  const next = cafePictureOf(state, now)
  state.cafePicture = next
  placeRivet(
    state,
    'netcafe',
    `looking at a picture of ${next.title} at the internet cafe`,
    `I looked at a picture of ${next.title} at the internet cafe. ${next.lines[0] ?? ''}`.trim(),
    at,
  )
  state.memory = [...(state.memory ?? []), { at, kind: 'act' as const, text: `I looked at a picture of ${next.title} at the internet cafe.` }].slice(-80)
  return { changed: true, step: 'cafe' }
}

const opinionOf = (robot: Neighbour, painting: Made): string => {
  const subject = clean(painting.title || painting.subject || 'the painting', 40)
  const thing = /^(the|a|an)\b/i.test(subject) ? subject : `the ${subject}`
  if (robot.id === 'pip') return `I like ${thing}, and I want to ask Rivet why he painted it.`
  if (robot.id === 'moss') return `${thing[0].toUpperCase()}${thing.slice(1)} is quiet. I would have put it nearer the garden.`
  if (robot.id === 'ruby') return `${thing[0].toUpperCase()}${thing.slice(1)} looks awake. I want to talk with Rivet about that idea.`
  return `${thing[0].toUpperCase()}${thing.slice(1)} is too plain. Rivet should paint the edges more clearly.`
}

/** A neighbour at the studio looks at the newest painting by someone else and keeps an opinion. */
export function noticePainting(state: CreatureState, robot: Neighbour, now: Date = new Date()): Made | null {
  const yard = state as YardMade
  const painting = [...(yard.made ?? [])]
    .reverse()
    .find((m) => m && m.kind === 'painting' && m.drawing && (m.who || 'Rivet') !== robot.name)
  if (!painting) return null
  if (robot.opinion?.paintingId === painting.id) return painting
  const text = opinionOf(robot, painting)
  robot.opinion = {
    at: now.toISOString(),
    paintingId: painting.id,
    title: painting.title,
    who: painting.who || 'Rivet',
    text,
    told: false,
  }
  robot.thought = text
  robot.thoughtAt = now.toISOString()
  robot.activity = `looking at ${painting.who || 'Rivet'}'s painting of ${painting.title || painting.subject} in the art studio`
  robot.activityAt = now.toISOString()
  robot.lastAction = 'act'
  robot.lastResult = text
  robot.place = 'studio'
  robot.spot = spotOf('studio')
  robot.facing = spotOf('studio').face
  return painting
}

/** If a neighbour has an opinion about Rivet's painting, that robot goes and talks to him. */
export function talkAboutPainting(state: CreatureState, now: Date = new Date()): Neighbour | null {
  const robots = ensureNeighbours(state, now)
  const speaker = robots.find((r) => r.opinion && !r.opinion.told && (r.opinion.who === 'Rivet' || !r.opinion.who))
  if (!speaker || state.sleeping) return null
  const spec = ROBOT_SPECS.find((s) => s.id === speaker.id) ?? ROBOT_SPECS[0]
  meetRivetRobot(state, speaker, now, spec)
  if (speaker.opinion) speaker.opinion.told = true
  speaker.activity = `talking with Rivet about the painting`
  state.activity = `talking with ${speaker.name} about the painting`
  state.activityAt = now.toISOString()
  state.neighbours = robots
  state.neighbour = robots.find((r) => r.id === 'cog') ?? robots[0]
  state.robotEvents = keepRobotEvents(state.robotEvents)
  return speaker
}

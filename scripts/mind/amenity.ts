/**
 * Robots use the yard amenities on their own, with no model call.
 *
 * The internet cafe keeps the last public page already in state, including the
 * photograph that page shows. Rivet paints that subject at the art studio. A
 * neighbour can look at the painting, form an opinion, and talk to Rivet.
 */

import { spawnSync } from 'node:child_process'
import type { CreatureState, Neighbour } from '../../shared/types'
import { cafePageUrl, imageUrlFromWikiHtml, lastLookupOf, wikiTitleOf } from '../../shared/cafe-picture'
import { opinionOfPainting } from '../../shared/painting-talk'
import { compose, lookForSubject } from '../../shared/subjects'
import { spotOf, type Made } from '../../shared/zoo'
import { ensureNeighbours, keepRobotEvents, meetRivetRobot, ROBOT_SPECS } from './neighbour'

type YardMade = CreatureState & { made?: Made[]; day?: number; hour?: number }

const clean = (value: unknown, max = 160): string =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

const subjectFromText = (text: string): string => {
  const look = lookForSubject(text)
  if (look && look !== 'generic') return look
  const word = clean(text, 40)
    .split(/\s+/)
    .find((w) => w.length > 3 && !/^(the|and|from|with|that|this|wikipedia)$/i.test(w))
  return word || 'cat'
}

const seenLine = (picture: NonNullable<CreatureState['cafePicture']>): string => {
  const raw = clean(picture.lines[1] || picture.lines[0] || '', 180)
  const first = raw.match(/^(.+?[.!?])(?:\s|$)/)?.[1] ?? ''
  if (first && first.length <= 150) return first
  return `The page is about ${picture.title}.`
}

/** The picture the cafe keeps. A real lookup title is used when one is already in state. */
export function cafePictureOf(state: CreatureState, now: Date = new Date()): NonNullable<CreatureState['cafePicture']> {
  const lookup = lastLookupOf(state)
  const wikiTitle = wikiTitleOf(lookup) || clean(lookup?.title || lookup?.learned || 'a cat', 80) || 'a cat'
  const title = wikiTitle.replace(/\s+-\s+Wikipedia$/i, '')
  const subject = subjectFromText(`${title} ${lookup?.learned ?? ''} ${lookup?.topic ?? ''}`)
  const clip = (value: string, max: number): string => {
    const text = clean(value, max + 40)
    if (text.length <= max) return text
    const cut = text.slice(0, max)
    const space = cut.lastIndexOf(' ')
    return (space > 24 ? cut.slice(0, space) : cut).replace(/[,\s]+$/, '')
  }
  const lines = (lookup?.lines ?? []).map((line: string) => clip(line, 140)).filter(Boolean).slice(0, 3)
  return {
    at: now.toISOString(),
    subject,
    title,
    lines: lines.length ? lines : [`The cafe computer showed a picture of ${title}.`],
    painted: false,
    imageFetched: false,
    pageUrl: cafePageUrl(lookup) || undefined,
    wikiTitle: title,
  }
}

const placeRivet = (state: CreatureState, place: string, activity: string, result: string, at: string): void => {
  const spot = spotOf(place)
  state.place = spot.key
  state.spot = spot
  state.facing = spot.face
  state.activity = activity
  state.activityAt = at
  state.lastAction = place === 'artstudio' || place === 'studio' ? 'paint' : 'lookup'
  state.lastResult = result
  state.thought = result
  state.thoughtAt = at
}

const talkingNow = (state: CreatureState): boolean => /talking with/i.test(String(state.activity ?? ''))

/** Read the public page and keep the photograph address. Image bytes stay on the web. */
export function fillCafePictureImage(state: CreatureState): boolean {
  const picture = state.cafePicture
  if (!picture || picture.imageUrl) return false
  const page = picture.pageUrl || (picture.wikiTitle ? `https://en.wikipedia.org/wiki/${encodeURIComponent(picture.wikiTitle.replace(/ /g, '_'))}` : '')
  if (!page) return false
  try {
    const marker = '\n__RIVET_HTTP__'
    const out = spawnSync(
      'curl',
      ['-sS', '-L', '--max-time', '8', '--max-filesize', '400000', '--proto', '=https', '--max-redirs', '2', '-A', 'RivetLookup/1.0 (read only)', '-w', `${marker}%{http_code}`, page],
      { encoding: 'utf8', timeout: 10000, maxBuffer: 500000 },
    )
    const raw = typeof out.stdout === 'string' ? out.stdout : ''
    const at = raw.lastIndexOf(marker)
    const html = at >= 0 ? raw.slice(0, at) : raw
    const imageUrl = imageUrlFromWikiHtml(html)
    if (!imageUrl) return false
    state.cafePicture = { ...picture, imageUrl }
    return true
  } catch {
    return false
  }
}

/** Rivet uses the cafe, then the studio. A waiting picture is painted even after his mind block. */
export function runRivetAmenityStep(state: CreatureState, now: Date = new Date(), force = false): { changed: boolean; step: string } {
  if (state.sleeping) return { changed: false, step: '' }
  const at = now.toISOString()
  const yard = state as YardMade
  const picture = state.cafePicture
  if (picture && !picture.painted) {
    const look = lookForSubject(`${picture.title} ${picture.subject}`)
    const drawing = compose(look === 'generic' ? picture.subject : look, picture.title, { count: (yard.made ?? []).length, hour: Number(yard.hour ?? 12), day: Number(yard.day ?? 1) }, undefined, undefined, look === 'generic' ? undefined : { look })
    const painting: Made = {
      id: `paint-rivet-cafe-${now.getTime()}`,
      at,
      kind: 'painting',
      title: picture.title,
      drawing,
      text: `I painted ${picture.title} after the internet cafe showed me a picture of it. ${seenLine(picture)}`,
      day: Number(yard.day ?? 0),
      subject: picture.subject,
      place: 'artstudio',
      who: 'Rivet',
      cafeImageUrl: picture.imageUrl,
      cafeTitle: picture.wikiTitle || picture.title,
    }
    yard.made = [...(yard.made ?? []), painting].slice(-40)
    state.cafePicture = { ...picture, painted: true }
    placeRivet(state, 'artstudio', `painting ${picture.title} at the art studio, from the cafe picture`, painting.text || '', at)
    state.memory = [...(state.memory ?? []), { at, kind: 'act' as const, text: `I painted ${picture.title} at the art studio.` }].slice(-80)
    return { changed: true, step: 'paint' }
  }
  if (talkingNow(state) && !force) return { changed: false, step: '' }
  const lastAt = Date.parse(String(picture?.at ?? ''))
  const cooled = !Number.isFinite(lastAt) || now.getTime() - lastAt >= 12 * 60_000
  if (!force && picture?.painted && !cooled) return { changed: false, step: '' }
  const next = cafePictureOf(state, now)
  state.cafePicture = next
  placeRivet(
    state,
    'netcafe',
    `looking at a picture of ${next.title} at the internet cafe`,
    `I looked at a picture of ${next.title} at the internet cafe. ${seenLine(next)}`.trim(),
    at,
  )
  state.memory = [...(state.memory ?? []), { at, kind: 'act' as const, text: `I looked at a picture of ${next.title} at the internet cafe.` }].slice(-80)
  return { changed: true, step: 'cafe' }
}

const opinionOf = (robot: Neighbour, painting: Made, state: CreatureState): string => opinionOfPainting(robot, painting, state)

/** A neighbour at the studio looks at the newest painting by someone else and keeps an opinion. */
export function noticePainting(state: CreatureState, robot: Neighbour, now: Date = new Date()): Made | null {
  const yard = state as YardMade
  const painting = [...(yard.made ?? [])].reverse().find((m) => m && m.kind === 'painting' && m.drawing)
  if (painting && (painting.who || 'Rivet') === robot.name) return null
  if (!painting) return null
  if (robot.opinion?.paintingId === painting.id) return painting
  const text = opinionOf(robot, painting, state)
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
  robot.place = 'artstudio'
  robot.spot = spotOf('artstudio')
  robot.facing = spotOf('artstudio').face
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

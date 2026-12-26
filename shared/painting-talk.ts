/**
 * What a neighbour notices in a painting, and the talk that follows.
 * The lines use the painting, the cafe picture, and that robot's own likes.
 * No model call is made.
 */

import type { CreatureState, Neighbour, RobotEventLine } from './types'
import type { Made } from './zoo'

const clean = (value: unknown, max = 160): string =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

const sentence = (value: string, max = 220): string => {
  let text = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length > max) {
    const cut = text.slice(0, max)
    const space = cut.lastIndexOf(' ')
    text = space > 20 ? cut.slice(0, space) : cut
  }
  return /[.!?]$/.test(text) ? text : `${text}.`
}

const thingOf = (painting: Made): string => {
  const subject = clean(painting.title || painting.subject || 'the painting', 60).replace(/^a picture of\s+/i, '')
  return /^(the|a|an)\b/i.test(subject) ? subject : `the ${subject}`
}

const cafeSeen = (state: CreatureState | undefined, painting: Made): string => {
  const picture = state?.cafePicture
  const title = clean(picture?.title || painting.cafeTitle || painting.title || '', 60)
  if (title) return title
  return thingOf(painting)
}

const likeOf = (robot: Neighbour): string => {
  if (robot.id === 'pip') return 'the greenhouse'
  if (robot.id === 'moss') return 'the garden bed'
  if (robot.id === 'ruby') return 'the pond'
  return 'the sandbox'
}

/** One neighbour's own reaction to this painting. */
export function opinionOfPainting(robot: Neighbour, painting: Made, state?: CreatureState): string {
  const thing = thingOf(painting)
  const seen = cafeSeen(state, painting)
  const like = likeOf(robot)
  const who = painting.who || 'Rivet'
  if (robot.id === 'pip') {
    return `I like ${thing}. I keep asking about ${like}, and I want ${who} to say why he painted the cafe picture of ${seen}.`
  }
  if (robot.id === 'moss') {
    return `${thing[0].toUpperCase()}${thing.slice(1)} feels quiet to me. I would have put ${like} nearer the front. The cafe showed ${seen}.`
  }
  if (robot.id === 'ruby') {
    return `${thing[0].toUpperCase()}${thing.slice(1)} looks awake, but I wanted more of ${like} in it. ${who} painted what the cafe showed.`
  }
  return `${thing[0].toUpperCase()}${thing.slice(1)} is too plain at the edges. I trust ${like} more than a soft outline, and I would have drawn ${seen} more clearly.`
}

/** Talk after a neighbour has looked at Rivet's painting. */
export function paintingTalkLines(
  state: CreatureState,
  robot: Neighbour,
  painting?: Made | null,
): RobotEventLine[] {
  const made = painting ?? [...((state as CreatureState & { made?: Made[] }).made ?? [])]
    .reverse()
    .find((m) => m && m.id === robot.opinion?.paintingId)
  const thing = made ? thingOf(made) : thingOf({ id: '', at: '', kind: 'painting', title: robot.opinion?.title || 'the painting' })
  const seen = cafeSeen(state, made ?? { id: '', at: '', kind: 'painting', title: thing })
  const opinion = clean(robot.opinion?.text, 240) || (made ? opinionOfPainting(robot, made, state) : `I looked at ${thing}.`)
  const like = likeOf(robot)
  const change =
    robot.id === 'pip'
      ? `I would add the wet glass from the cafe picture of ${seen}.`
      : robot.id === 'moss'
        ? `I would put ${like} nearer the front of ${thing}, because the cafe showed ${seen}.`
        : robot.id === 'ruby'
          ? `I would bring ${like} into ${thing}. The cafe picture of ${seen} felt too dry to me.`
          : `I would draw the edges of ${thing} as clearly as the cafe picture of ${seen}.`
  const keep =
    robot.id === 'pip'
      ? `I would keep the cafe picture of ${seen}.`
      : robot.id === 'moss'
        ? `I would keep the quiet part of ${thing}, the cafe picture of ${seen}.`
        : robot.id === 'ruby'
          ? `I would keep ${seen} in the painting, even though I still miss ${like}.`
          : `I would keep the outline of ${thing}. The cafe picture of ${seen} is the part I can still see.`
  const raw: RobotEventLine[] = [
    { who: robot.name, text: opinion },
    { who: 'Rivet', text: `I painted ${thing} after the cafe showed me a picture of ${seen}.` },
    { who: robot.name, text: change },
    { who: 'Rivet', text: `What in ${thing} would you keep?` },
    { who: robot.name, text: keep },
    { who: 'Rivet', text: `I will look at ${thing} again with that in mind.` },
  ]
  return raw.map((line) => ({ who: line.who, text: sentence(line.text, 240) })).filter((line) => line.text.length > 0)
}

/** Older gallery titles used "as I keep it". Show the painting's own name. */
export function galleryTitleOf(title: unknown): string {
  return clean(title, 80).replace(/\s+as I keep it$/i, '').trim()
}

export function galleryCaptionOf(item: { title?: string; text?: string; who?: string; subject?: string }): string {
  const title = galleryTitleOf(item.title || item.subject || '')
  const caption = clean(item.text, 220).replace(/\s+as I keep it/gi, '')
  if (caption) return caption
  if (item.who && item.who !== 'Rivet' && title) return `${item.who} painted ${title}.`
  return title ? `He painted ${title}.` : ''
}

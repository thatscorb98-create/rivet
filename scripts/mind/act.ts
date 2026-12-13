import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { ActionResult, BlockAct, CreatureState, Need } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { compose, figureKey, uniqueTitle, SUBJECT_KEYS } from '../../shared/subjects'
import { shortLine } from '../../shared/words'
import { spotOf, type Made, type SpotKey } from '../../shared/zoo'
import {
  thingNamed as thingInYard,
  movableNamed,
  addableNamed,
  colorNamed,
  removableNamed,
  removableThings,
  STAND_PLACES,
  ADDABLE,
  PAINT_COLORS,
} from '../../shared/yard'
import { localDateKey, localHour } from './apply'
import { pageHtml, slugOf } from './brief'
import {
  bodyFor,
  placeNamed,
  yardPlaceOf,
  YARD_PLACES,
  thingNamed,
  factsOf,
  type ActionName,
  type YardPlaceKey,
  type WorldView,
} from './manifest'
import { labelOf, lapLegs, lapSecs, readWork, workOf } from './work'
import {
  BUILDS,
  buildOf,
  builtOf,
  plantPot,
  potLine,
  waterPot,
  type BuildSpec,
  type WishLive,
} from '../../shared/mind'
import { newWish } from './wishes'

/**
 * The world's answer.
 *
 * One action goes in, the state really changes, and one `ActionResult` comes
 * back: whether it worked, what happened in words, which fields changed, and
 * what he can see now because of it. If nothing changed, the message says that
 * nothing changed. A move is never reported as done on the strength of the
 * model having said it.
 */

export type ActArgs = {
  state: CreatureState
  soul: Soul
  action: string
  params: Record<string, string>
  now: Date
  /** where his own pages are written */
  madeDir: string
  /** how many seconds of the block this act takes */
  secs: number
}

const round3 = (n: number): number => Math.round(n * 1000) / 1000
const round2 = (n: number): number => Math.round(n * 100) / 100

/**
 * A true line about what he just did, and never the same words twice running.
 *
 * The variants are all true of the same act at the same place: they are ways of
 * saying it, not different events. The one he used last is remembered in his own
 * file, so a line cannot come back in the next act either. When there is only
 * one variant, that variant is the answer.
 */
export function lineFor(state: CreatureState, variants: string[]): string {
  const clean = variants.filter(Boolean)
  if (!clean.length) return ''
  const last = state.lastLine ?? ''
  const i = clean.indexOf(last)
  const pick = clean[(i + 1) % clean.length]
  state.lastLine = pick
  return pick
}

/** The next spot a new thing stands on, so two additions never share a place. */
const standSpot = (state: CreatureState, x: number, z: number): { x: number; z: number } => {
  const n = (state.moved ?? []).filter((m) => m.kind === 'add').length
  const ang = n * 2.399 + 0.6
  const r = 0.9 + (n % 3) * 0.4
  return { x: round2(x + Math.cos(ang) * r), z: round2(z + Math.sin(ang) * r) }
}
const clamp01 = (n: number): number => Math.max(0, Math.min(1, round3(n)))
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

const drift = (state: CreatureState, moved: Partial<Record<Need, number>>, energy: number): void => {
  const needs: Record<Need, number> = { ...state.needs }
  for (const [k, v] of Object.entries(moved) as [Need, number][]) needs[k] = clamp01(needs[k] + v)
  state.needs = needs
  state.energy = Math.max(0.15, round3(state.energy + energy))
  const n = state.needs
  state.feelings = {
    fullness: clamp01(0.3 + 0.5 * state.energy + 0.2 * (1 - n.making)),
    energy: clamp01(state.energy),
    wonder: clamp01(0.15 + 0.8 * n.curiosity),
    joy: clamp01(0.2 + 0.7 * state.mood),
    calm: clamp01(0.55 * n.quiet + 0.45 * (1 - n.rest)),
  }
}

/** His clock is the owner's clock, read local. Stored times stay UTC. */
export function tickClock(state: CreatureState, now: Date): void {
  const key = localDateKey(now)
  if (state.localDate && key !== state.localDate) {
    state.day += 1
    state.mood = clamp01(state.mood + 0.02)
  }
  state.localDate = key
  state.hour = localHour(now)
}

function remember(state: CreatureState, text: string, now: Date): void {
  state.memory = [...state.memory, { at: now.toISOString(), kind: 'act' as const, text }].slice(-16)
}

/** The made list, as the page reads it. */
const madeOf = (state: CreatureState): Made[] => ((state as unknown as { made?: Made[] }).made ?? []) as Made[]

function put(state: CreatureState, item: Made): void {
  const made = madeOf(state)
  const host = state as unknown as { made?: Made[] }
  host.made = [...made, item].slice(-40)
}

const esc = (s: string): string => s.replace(/[<>]/g, '')

export function perform(args: ActArgs): ActionResult {
  const { state, soul, now, secs } = args
  const name = args.action as ActionName
  const params = args.params
  const at = now.toISOString()
  tickClock(state, now)
  const place: YardPlaceKey = yardPlaceOf(state.place).key
  const ok = (message: string, changes: Record<string, string | number | boolean>, observations: string[] = []): ActionResult => {
    const result: ActionResult = { success: true, action: name, message, changes, observations, timestamp: at, secs }
    state.last = result
    state.lastResult = message
    remember(state, message, now)
    return result
  }
  /** The pot he built at this place: the empty one to plant in, or the thirstiest. */
  const potHere = (forPlanting: boolean): WishLive | null => {
    const pots = builtOf(state).filter(
      (w) => buildOf(w.build)?.key === 'pot' && buildOf(w.build)?.place === place,
    )
    if (!pots.length) return null
    if (forPlanting) return pots.find((w) => !w.pot || w.pot.dead) ?? null
    const planted = pots.filter((w) => w.pot && !w.pot.dead)
    if (!planted.length) return null
    return planted.sort((a, b) => Date.parse(a.pot!.lastWateredAt ?? a.pot!.plantedAt) - Date.parse(b.pot!.lastWateredAt ?? b.pot!.plantedAt))[0]
  }

  const no = (message: string): ActionResult => {
    const result: ActionResult = { success: false, action: name, message, changes: {}, observations: [], timestamp: at, secs }
    state.last = result
    state.lastResult = message
    remember(state, message, now)
    return result
  }

  /** His feet at a place, and the walk that put them there, in his own file. */
  const standAtPlace = (key: SpotKey, text: string): void => {
    const spot = yardPlaceOf(key).spot
    state.place = key
    state.spot = { x: spot.x, z: spot.z }
    state.facing = spot.face
    state.indoors = false
    state.lastAction = key
    state.places = {
      ...(state.places ?? {}),
      [key]: { lastAt: at, lastText: text, count: ((state.places ?? {})[key]?.count ?? 0) + 1 },
    }
  }

  if (name === 'walk') {
    const key = (placeNamed(String(params.to ?? 'middle')) ?? 'middle') as SpotKey
    const to = yardPlaceOf(key)
    standAtPlace(key, `walked to ${to.name}`)
    state.activity = `walking to ${to.name}`
    const near = factsOf({ state, soul }).things.slice(0, 2)
    drift(state, { curiosity: -0.02 }, -0.003)
    return ok(
      lineFor(state, [
        `You walked to ${to.name}. ${to.line.charAt(0).toUpperCase()}${to.line.slice(1)}.`,
        `Your feet took you across the yard to ${to.name}, and you stopped there.`,
        `You crossed the grass to ${to.name}. ${to.line.charAt(0).toUpperCase()}${to.line.slice(1)}.`,
      ]),
      { place: to.key },
      near.length ? [`Close by: ${near.map((t) => `${t.name}, ${t.note}`).join('; ')}.`] : [],
    )
  }

  if (name === 'lap') {
    // the whole yard, in order, as one walk. Every leg puts his feet somewhere
    // real, so the page walks him from place to place and he ends at the house
    const legs = lapLegs()
    const passed: string[] = []
    for (const leg of legs) {
      standAtPlace(leg.place, `walked the lap to ${labelOf(leg.place)}`)
      passed.push(labelOf(leg.place))
    }
    state.activity = 'walking a lap of the yard'
    drift(state, { curiosity: -0.05, rest: 0.02, quiet: -0.04 }, -0.012)
    return ok(
      `You walked one lap of the yard: ${passed.join(', then ')}. ${Math.round(lapSecs() / 60)} minutes of walking, and you are back at the house.`,
      { lap: passed.length, route: passed.join(' > ') },
      [`You passed ${passed.slice(0, -1).join(', ')} on the way, and looked at each of them.`],
    )
  }

  if (name === 'follow') {
    const thing = thingInYard(String(params.at ?? ''))
    if (!thing) return no(`There is nothing in the yard called "${params.at ?? 'that'}" to follow.`)
    const near = [...YARD_PLACES].sort(
      (a, b) =>
        Math.hypot(a.spot.x - thing.x, a.spot.z - thing.z) - Math.hypot(b.spot.x - thing.x, b.spot.z - thing.z),
    )[0]
    standAtPlace(near.key, `followed ${thing.name} from ${near.name}`)
    // he faces the thing itself, not the place
    state.facing = Math.atan2(thing.x - state.spot.x, thing.z - state.spot.z)
    state.activity = `following ${thing.name}`
    state.discoveries = [...(state.discoveries ?? []), { at, text: `${thing.name} — ${thing.note}.`, place: near.key }].slice(-20)
    drift(state, { curiosity: -0.12, quiet: -0.02 }, -0.006)
    return ok(
      `You went to ${thing.name}, from ${near.name}. ${thing.note.charAt(0).toUpperCase()}${thing.note.slice(1)}.`,
      { followed: thing.name, place: near.key },
      [`You are close enough to see it properly now.`],
    )
  }

  if (name === 'arrange') {
    const thing = movableNamed(String(params.what ?? ''))
    if (!thing)
      return no(
        `There is nothing you can move called "${params.what ?? 'that'}". You can move ${[...new Set(['the loose stones', 'the watering can', 'the stack of boards', 'the clay pot', 'the wheelbarrow', 'the old bench'])].join(', ')}.`,
      )
    const key = placeNamed(String(params.to ?? ''))
    if (!key) return no(`"${params.to ?? 'that place'}" is not a place in the yard.`)
    const spot = yardPlaceOf(key).spot
    // it goes beside the place, not on top of his own feet
    const x = Math.round((spot.x + 0.9) * 100) / 100
    const z = Math.round((spot.z + 0.7) * 100) / 100
    state.moved = [
      // an older move of this same thing is replaced; his additions, removals
      // and paint stay in the list, because the page still needs them
      ...(state.moved ?? []).filter((m) => (m.kind ?? 'move') !== 'move' || m.what !== thing.name),
      { at, what: thing.name, x, z, place: key, kind: 'move' as const },
    ].slice(-60)
    state.activity = `moving ${thing.name} to ${labelOf(key)}`
    drift(state, { curiosity: -0.04, making: -0.05, rest: 0.02 }, -0.006)
    return ok(
      lineFor(state, [
        `You picked up ${thing.name} and put it down by ${labelOf(key)}. It is not where it was.`,
        `${thing.name} is in your hands and then on the ground by ${labelOf(key)}. The old place is empty.`,
        `You carried ${thing.name} across the grass and set it by ${labelOf(key)}.`,
      ]),
      { moved: thing.name, to: key, kind: 'move' },
      [`${thing.name} now stands by ${labelOf(key)}; the page draws it there.`],
    )
  }

  if (name === 'addthing') {
    // a small thing he makes with his own hands and stands where he is
    const spec = addableNamed(String(params.what ?? ''))
    if (!spec)
      return no(
        `You have nothing in mind to make called "${params.what ?? 'that'}". You can make ${ADDABLE.map(
          (a) => a.name,
        ).join(', ')}.`,
      )
    if (!(STAND_PLACES as readonly string[]).includes(place))
      return no(`There is no bare ground for a thing to stand on at ${yardPlaceOf(place).name}.`)
    const here = yardPlaceOf(place).spot
    const spot = standSpot(state, here.x, here.z)
    state.moved = [
      ...(state.moved ?? []),
      { at, what: spec.name, x: spot.x, z: spot.z, place, kind: 'add' as const },
    ].slice(-60)
    state.activity = `making ${spec.name} and standing it at ${labelOf(place)}`
    state.discoveries = [...(state.discoveries ?? []), { at, text: `${spec.name} — ${spec.note}.`, place }].slice(-20)
    drift(state, { making: -0.09, curiosity: -0.03, quiet: -0.02 }, -0.006)
    state.mood = clamp01(state.mood + 0.02)
    return ok(
      lineFor(state, [
        `You made ${spec.name} and stood it at ${labelOf(place)}. It is in the yard now, where it was not before.`,
        `${spec.name} is in your hands, then on the ground at ${labelOf(place)}. ${spec.note.charAt(0).toUpperCase()}${spec.note.slice(1)}.`,
        `You put ${spec.name} down at ${labelOf(place)} and stood back to see it. It stays there.`,
      ]),
      { added: spec.name, at: place, kind: 'add' },
      [`${spec.name} now stands at ${labelOf(place)}; the page draws it after a refresh.`],
    )
  }

  if (name === 'removething') {
    const asked = String(params.what ?? '')
    const addedHere = (state.moved ?? []).filter((m) => m.kind === 'add').reverse().find((m) => m.what.toLowerCase() === asked.trim().toLowerCase())
    const yardThing = removableNamed(asked)
    if (!addedHere && !yardThing)
      return no(
        `There is nothing loose called "${asked || 'that'}" that you may take away. You may take ${removableThings()
          .map((t) => t.name)
          .join(', ')}.`,
      )
    const name_ = addedHere ? addedHere.what : (yardThing as { name: string }).name
    const x = addedHere ? addedHere.x : (yardThing as { x: number }).x
    const z = addedHere ? addedHere.z : (yardThing as { z: number }).z
    state.moved = [
      ...(state.moved ?? []).filter((m) => !(m.kind === 'add' && m.what === name_)),
      { at, what: name_, x, z, place, kind: 'remove' as const },
    ].slice(-60)
    state.activity = `taking ${name_} away`
    drift(state, { making: -0.03, curiosity: -0.03, quiet: -0.03 }, -0.004)
    return ok(
      lineFor(state, [
        `You picked ${name_} up and carried it inside. The yard has one less thing in it.`,
        `${name_} is gone from the yard. You kept it, and the ground where it stood is empty.`,
        `You took ${name_} away and the place it stood is bare now.`,
      ]),
      { removed: name_, kind: 'remove' },
      [`${name_} is no longer drawn in the yard; the page takes it away after a refresh.`],
    )
  }

  if (name === 'paintthing') {
    const asked = String(params.what ?? '')
    const colour = colorNamed(String(params.color ?? ''))
    if (!colour)
      return no(
        `You had no colour in mind. The colours you have are ${PAINT_COLORS.map((c) => c.name).join(', ')}.`,
      )
    const near = thingNamed(factsOf({ state, soul }), asked)
    const added = (state.moved ?? []).filter((m) => m.kind === 'add').reverse().find((m) => m.what.toLowerCase() === asked.trim().toLowerCase())
    if (!near && !added)
      return no(`There is nothing called "${asked || 'that'}" close enough to paint.`)
    if (near && (near.kind === 'sky' || near.kind === 'animal'))
      return no(`You cannot paint ${near.name}. It is not a thing that stays still.`)
    const name_ = near ? near.name : (added as { what: string }).what
    const x = near ? near.x : (added as { x: number }).x
    const z = near ? near.z : (added as { z: number }).z
    const before = (state.moved ?? []).filter((m) => m.kind === 'paint' && m.what === name_).slice(-1)[0]
    if (before?.color === colour.hex) return no(`${name_} is already ${colour.name}. That would change nothing.`)
    state.moved = [
      ...(state.moved ?? []).filter((m) => !(m.kind === 'paint' && m.what === name_)),
      { at, what: name_, x, z, place, kind: 'paint' as const, color: colour.hex },
    ].slice(-60)
    state.activity = `painting ${name_} ${colour.name}`
    state.discoveries = [...(state.discoveries ?? []), { at, text: `${name_} — painted ${colour.name}.`, place }].slice(-20)
    drift(state, { making: -0.08, curiosity: -0.02 }, -0.005)
    state.mood = clamp01(state.mood + 0.02)
    return ok(
      lineFor(state, [
        `You painted ${name_} ${colour.name}. It is a different colour now, and it will stay that way.`,
        `${name_} takes the new colour, ${colour.name}, in two passes. It is not the thing it was this morning.`,
        `You worked ${colour.name} into ${name_} until it took. The yard looks different there.`,
      ]),
      { painted: name_, colour: colour.name, kind: 'paint' },
      [`${name_} is now ${colour.name}; the page draws it that way after a refresh.`],
    )
  }

  if (name === 'pots') {
    const pots = builtOf(state).filter((w) => buildOf(w.build)?.key === 'pot')
    if (!pots.length) return no('You have not built a pot, so there is nothing in one to check.')
    const lines = pots.map((w) => potLine(w, now))
    state.activity = 'looking in the pots'
    state.discoveries = [...(state.discoveries ?? []), { at, text: lines[0], place }].slice(-20)
    drift(state, { curiosity: -0.04, quiet: -0.04 }, -0.002)
    return ok(`You looked in the pots. ${lines.join(' ')}`, { pots: pots.length }, lines)
  }

  if (name === 'obey') {
    // the person's words, turned into work the yard really has
    const ask = workOf(state)[0]
    if (!ask) return no('The person has not asked you for anything that is still waiting.')
    const said = esc(String(params.say ?? '')).slice(0, 160)
    const close = (answer: string, did: string): void => {
      ask.answer = answer
      ask.doneAt = at
      // a whole line, cut at a space, so the page never shows half a word
      ask.did = did ? shortLine(did, 180) : ''
      if (said) ask.said = said
    }
    const read = readWork(ask.text)
    if (!read) {
      close('couldnot', '')
      ask.said = said || 'There is nothing in the yard that does that.'
      state.activity = 'telling him the yard cannot do that'
      return ok(
        `He asked for "${ask.text}". The yard has no action for that, so you did nothing and told him so. The request is closed.`,
        { request: 'could not' },
        [`What he asked for is closed with your reason: "${ask.said ?? ''}".`],
      )
    }
    // a picture needs a subject, and it is the first one he has not just painted
    const innerParams: Record<string, string> = { ...read.params }
    if (read.action === 'paint' && !innerParams.subject) {
      const painted = madeOf(state)
        .filter((m) => m.kind === 'painting')
        .slice(-3)
        .map((m) => (m.subject ?? '').toLowerCase())
      innerParams.subject = SUBJECT_KEYS.find((k) => !painted.includes(k)) ?? SUBJECT_KEYS[0]
    }
    if (read.place && read.action !== 'lap' && read.place !== state.place)
      standAtPlace(read.place, `walked to ${labelOf(read.place)} for him`)
    const inner = perform({ ...args, action: read.action, params: innerParams })
    if (!inner.success) {
      close('couldnot', inner.message)
      if (!said) ask.said = 'That could not be done where I was standing.'
      state.activity = 'telling him why that could not be done'
      return ok(
        `He asked for "${ask.text}". You tried, and the world said no: ${inner.message} The request is closed with that reason.`,
        { request: 'could not' },
        [`What he asked for is closed. Your line about it: "${ask.said ?? ''}".`],
      )
    }
    close('done', inner.message.replace(/^You /, ''))
    state.activity = `doing what he asked: ${read.what}`
    return ok(
      `He asked for "${ask.text}", and you did it: ${inner.message} The request is closed, and the page says so.`,
      { request: 'done', ...inner.changes },
      [`On your page it now reads: he asked "${ask.text}", and you ${ask.did ?? ''}.`],
    )
  }

  if (name === 'paint') {
    if (place !== 'easel') return no('The canvas is on the easel, and you are not at it.')
    const subject = (params.subject ?? '').toLowerCase()
    const earlier = madeOf(state).filter((m) => m.kind === 'painting')
    const lastTitles = earlier.slice(-3).map((m) => m.title)
    // the real hour, the day and how many pictures he has already made decide
    // the view, the light and the small detail, so the same subject comes out
    // as a different picture, and a title never repeats one he has just used
    const when = { hour: state.hour, day: state.day, count: earlier.length }
    const title = uniqueTitle((params.title ?? `${subject} in the yard`).slice(0, 40), lastTitles, when)
    const drawing = compose(subject, title, when)
    const key = figureKey(drawing)
    if (earlier.slice(-4).some((m) => m.drawing && figureKey(m.drawing) === key))
      return no(`That would be the picture you already have of ${subject}, the same blocks in the same place. Change the view or the light and paint it again.`)
    const id = `painting-${now.getTime()}`
    put(state, { id, at, kind: 'painting', title, drawing, subject, day: state.day })
    state.picture = id
    state.activity = `painting ${subject} at the easel`
    state.lastAction = 'easel'
    const colours = new Set(drawing.shapes.map((s) => s.color))
    drift(state, { making: -0.14, curiosity: -0.03, quiet: 0.01 }, -0.012)
    state.mood = clamp01(state.mood + 0.02)
    return ok(
      `You painted "${title}": ${subject}, ${drawing.shapes.length} shapes in ${colours.size} colours, on the canvas.`,
      { painting: title, subject, shapes: drawing.shapes.length, colours: colours.size },
      [`The canvas now shows ${title}. Step back and look at it when you are ready.`],
    )
  }

  if (name === 'examine') {
    if (place !== 'easel') return no('The picture is on the easel, and you are not standing at it.')
    const painting = [...madeOf(state)].reverse().find((m) => m.kind === 'painting')
    if (!painting) return no('There is no finished picture on the easel yet.')
    state.activity = `standing back from "${painting.title}"`
    drift(state, { curiosity: 0.01, quiet: -0.02 }, -0.002)
    const note = painting.note
    return ok(
      note
        ? `You stood back from "${painting.title}". The older painter said: works "${note.works}", weak "${note.weak}", next "${note.next}".`
        : `You stood back from "${painting.title}". Nobody has looked at it closely yet, so there is no note on it.`,
      { examined: painting.title },
      note ? ['The note is about the picture in front of you, not about any other.'] : [],
    )
  }

  if (name === 'write') {
    if (place !== 'desk') return no('The paper and the pencil are on the desk, and you are not there.')
    const text = esc(params.words ?? '').slice(0, 400)
    if (!text) return no('You sat with the pencil, but there were no words to write.')
    const block = state.intention?.title ?? state.plan?.goal ?? 'today'
    state.journal = [...(state.journal ?? []), { at, day: state.day, block, text }].slice(-24)
    state.activity = 'writing at the desk'
    drift(state, { making: -0.05, quiet: -0.03 }, -0.004)
    return ok(`You wrote this in your journal: "${text}"`, { journal: text.slice(0, 80) })
  }

  if (name === 'page') {
    if (place !== 'desk') return no('A page is written at the desk, and you are not there.')
    const title = (params.title ?? 'a page').slice(0, 40)
    const text = esc(params.words ?? '').slice(0, 900)
    if (!title || text.split(' ').length < 20) return no('The page had no title or too few words, so nothing was put up.')
    const slug = slugOf(title, now)
    const file = resolve(args.madeDir, slug, 'index.html')
    try {
      mkdirSync(dirname(file), { recursive: true })
      const when = `day ${state.day}, ${Math.floor(state.hour)}:${String(Math.round((state.hour % 1) * 60)).padStart(2, '0')}`
      writeFileSync(file, pageHtml(title, text, when), 'utf8')
    } catch (err) {
      return no(`The page could not be written to the site: ${err instanceof Error ? err.message : String(err)}`)
    }
    const id = `page-${now.getTime()}`
    put(state, { id, at, kind: 'page', title, text, href: `made/${slug}/index.html`, day: state.day })
    state.activity = 'writing a page of my own'
    drift(state, { making: -0.12, quiet: -0.02 }, -0.01)
    return ok(
      `You wrote a page called "${title}" and put it up where the person can open it.`,
      { page: title, words: text.split(/\s+/).length },
      [`It is live at made/${slug}/index.html.`],
    )
  }

  if (name === 'pin') {
    if (place !== 'board') return no('The notice board is across the yard, and you are not at it.')
    const text = esc(params.words ?? '').slice(0, 140)
    if (!text) return no('You stood at the board with nothing to pin up.')
    const board = state.board ?? []
    const last = board[board.length - 1]
    if (last && last.text.toLowerCase() === text.toLowerCase()) return no('That line is already on the board.')
    state.board = [...board, { at, text, read: false }]
    state.activity = 'pinning a line on the board'
    drift(state, { company: -0.06 }, -0.002)
    return ok(`You pinned this line on the board: "${text}"`, { board: text }, ['The person will see it when he looks.'])
  }

  if (name === 'ask') {
    const text = esc(params.words ?? '').slice(0, 160)
    if (!text) return no('You meant to ask for something but there were no words for it.')
    const kind = ['thing', 'change', 'permission'].includes(params.kind ?? '') ? params.kind : 'thing'
    const asks = state.requests ?? []
    const low = text.toLowerCase()
    if (asks.some((a) => (a.answer ?? 'open') === 'open' && a.text.toLowerCase() === low))
      return no('You already have that request open with the person.')
    if (asks.some((a) => a.answer === 'no' && a.text.toLowerCase() === low && now.getTime() - Date.parse(a.at) < 7 * 86_400_000))
      return no('The person said no to that in the last week. You do not ask again.')
    const dire = params.dire === 'true' || params.dire === 'yes'
    // the open question is the thing he wants an answer to, in his own words:
    // the page shows it, and the person can answer it however he likes
    const question = esc(params.question ?? '').slice(0, 160) || text
    const askId = `r-${now.getTime()}`
    // only one question waits on him: the older unanswered one closes here, so
    // the page never shows two things waiting at once
    for (const old of asks) {
      if ((old.answer ?? 'open') === 'open') {
        old.answer = 'closed'
        old.note = old.note || 'he asked something else'
      }
    }
    state.requests = [
      ...asks,
      { id: askId, at, text, kind: kind as string, dire, answer: 'open', from: 'him', question },
    ].slice(-40)
    // a thing he wants becomes a wish with a life: asked, approved, built
    if (kind === 'thing' || kind === 'change') newWish(state, text, 'you asked the person for it', now, askId)
    drift(state, { company: -0.04 }, -0.001)
    return ok(
      `You asked the person for this: "${text}"`,
      { request: text },
      ['It waits until he answers. If he says yes, it is built into the yard and you can use it.'],
    )
  }

  if (name === 'sit') {
    if (place !== 'seat' && place !== 'house') return no('There is nothing to sit on where you are standing.')
    state.activity = place === 'seat' ? 'sitting on the seat, facing the water' : 'sitting on the step of the house'
    drift(state, { quiet: -0.12, rest: -0.08 }, 0.006)
    state.mood = clamp01(state.mood + 0.01)
    return ok(
      lineFor(state, [
        `You sat at ${yardPlaceOf(place).name} and stayed still. The light is ${lightWords(state.hour)}. Nothing changed except the time.`,
        `You sat down at ${yardPlaceOf(place).name}. The ${lightWords(state.hour)} stayed on the ground and you let it.`,
        `Nothing happened at ${yardPlaceOf(place).name} except that you sat in the ${lightWords(state.hour)} and breathed.`,
      ]),
      { sat: true },
      [
        place === 'seat' ? 'The water is in front of you and does nothing at all.' : 'The yard is in front of you and nobody is in it.',
      ],
    )
  }

  if (name === 'think') {
    const q = esc(params.question ?? '').slice(0, 120)
    if (!q) return no('There was no question to turn over.')
    const known = soul.interests.find((i) => i.q.toLowerCase() === q.toLowerCase())
    if (known) known.heat = clamp01(known.heat + 0.1)
    else soul.interests = [...soul.interests, { q, at, heat: 0.6 }].slice(-6)
    state.activity = 'standing and thinking'
    drift(state, { curiosity: -0.06, quiet: -0.02 }, -0.002)
    return ok(`You turned this over: "${q}". It is on your mind now.`, { question: q }, ['You do not have an answer to it yet.'])
  }

  if (name === 'look') {
    const thing = thingNamed(factsOf({ state, soul }), params.at ?? '')
    if (!thing) return no(`There is nothing called "${params.at ?? 'that'}" close enough to look at.`)
    const seen = state.places?.[place]?.count ?? 0
    const line = `${thing.name}: ${thing.note}. You stood in front of it in the ${lightWords(state.hour)}.`
    state.discoveries = [...(state.discoveries ?? []), { at, text: `${thing.name} — ${thing.note}.`, place }].slice(-20)
    state.activity = `looking at ${thing.name}`
    drift(state, { curiosity: -0.1 }, -0.003)
    const note = `${thing.note.charAt(0).toUpperCase()}${thing.note.slice(1)}`
    return ok(
      lineFor(state, [
        `You looked closely at ${thing.name}. ${note}.`,
        `You stood in front of ${thing.name} and gave it your whole attention. ${note}.`,
        `${thing.name}, up close, in the ${lightWords(state.hour)}: ${note}.`,
      ]),
      { looked: thing.name },
      [line, seen > 1 ? `You have stood here ${seen} times before, and it looks the same and different.` : ''].filter(Boolean),
    )
  }

  if (name === 'plant') {
    const wish = potHere(true)
    if (!wish) {
      const any = builtOf(state).some((w) => buildOf(w.build)?.key === 'pot')
      if (!any) return no('You have no seed pot. There is nothing here to plant in.')
      const spec = buildOf('pot')!
      return no(`The seed pot is at ${yardPlaceOf(spec.place).name}, and you are not there.`)
    }
    const seed = esc(params.seed ?? '').slice(0, 40).replace(/\s+/g, ' ').trim()
    if (!seed) return no('You stood at the pot with nothing to put in it. Say what the seed is.')
    plantPot(wish, seed, now, state.day)
    state.activity = `planting ${seed} in the seed pot`
    state.discoveries = [...(state.discoveries ?? []), { at, text: `${seed} in the seed pot — day ${state.day}`, place }].slice(-20)
    drift(state, { curiosity: -0.04, making: -0.06, quiet: -0.03 }, -0.004)
    state.mood = clamp01(state.mood + 0.02)
    return ok(
      `You planted ${seed} in the seed pot and watered it in. It is 0 of 100 grown, and it will need water again.`,
      { planted: seed, grown: 0 },
      [potLine(wish, now)],
    )
  }

  if (name === 'water') {
    const wish = potHere(false)
    if (!wish || !wish.pot) {
      if (potHere(true)) return no('There is nothing planted in the pot yet. Put a seed in first.')
      return no('There is no seed pot here with anything in it.')
    }
    const pot = waterPot(wish, now)
    if (!pot) return no('There is no seed pot here with anything in it.')
    state.activity = 'watering the seed pot'
    drift(state, { quiet: -0.06, making: -0.02 }, -0.003)
    state.mood = clamp01(state.mood + 0.01)
    const grown = Math.round(pot.growth * 100)
    return ok(
      `You watered the seed pot until the can was empty. It has been watered ${pot.waterings} times and is ${grown} of 100 grown.`,
      { watered: pot.waterings, grown },
      [potLine(wish, now)],
    )
  }

  if (name === 'use') {
    const target = (params.what ?? '').toLowerCase().replace(/^the /, '').trim()
    const wish = builtOf(state).find((w) => {
      const spec = buildOf(w.build)
      if (!spec) return false
      const bare = spec.name.replace(/^a /, '').toLowerCase()
      return target === spec.key || bare.includes(target) || target.includes(bare)
    })
    const spec = wish ? buildOf(wish.build) : null
    if (!wish || !spec) return no(`You have not built anything called "${params.what ?? 'that'}" yet.`)
    if (spec.place !== place) return no(`${spec.name} is at ${yardPlaceOf(spec.place).name}, and you are not there.`)
    wish.uses = (wish.uses ?? 0) + 1
    wish.usedAt = at
    if (spec.key === 'pot') {
      // tending the pot is looking at what he planted, and how it is doing
      state.activity = 'standing over the seed pot'
      drift(state, { curiosity: -0.03, quiet: -0.05 }, -0.002)
      state.mood = clamp01(state.mood + 0.01)
      const line = potLine(wish, now)
      state.discoveries = [...(state.discoveries ?? []), { at, text: line, place }].slice(-20)
      return ok(line, { tended: spec.name, grown: Math.round((wish.pot?.growth ?? 0) * 100) }, [line])
    }
    state.activity = spec.verb
    state.discoveries = [...(state.discoveries ?? []), { at, text: `${spec.name} — ${spec.gives}`, place }].slice(-20)
    drift(state, { curiosity: -0.05, quiet: -0.05 }, -0.005)
    state.mood = clamp01(state.mood + 0.01)
    return ok(spec.done, { used: spec.verb, times: wish.uses }, [spec.gives])
  }

  return no(`"${name}" is not something you can do.`)
}

/** One act of the block, from what the world answered. */
export function blockActOf(action: string, params: Record<string, string>, place: string, doing: string, secs: number): BlockAct {
  // a thing he built decides how his body answers it; everything else has one body
  const built = action === 'use' ? specOf(params.what ?? '') : null
  const body = built
    ? { anim: built.anim, tool: built.tool, look: built.look }
    : bodyFor(action as ActionName, yardPlaceOf(params.to ?? place).key)
  return {
    at: action === 'walk' ? yardPlaceOf(params.to ?? place).key : place,
    do: doing || body.look,
    secs: Math.max(20, Math.round(secs)),
    anim: body.anim,
    tool: body.tool,
    look: body.look,
  }
}

/** The build a spoken name points at. */
function specOf(what: string): BuildSpec | null {
  const t = what.toLowerCase().replace(/^the /, '').trim()
  if (!t) return null
  return (
    BUILDS.find((b) => t.includes(b.key) || t.includes(b.name.replace(/^a /, '').toLowerCase())) ??
    BUILDS.find((b) => b.name.replace(/^a /, '').toLowerCase().includes(t)) ??
    null
  )
}

/**
 * The legs of a lap, as the page plays them: one act per place, each one a real
 * walk, in the order of the loop. They add up to the seconds the act took, so
 * the page's clock and his block end together.
 */
export function lapActsOf(doing: string, total: number): BlockAct[] {
  const legs = lapLegs()
  const sum = legs.reduce((n, leg) => n + leg.secs, 0) || 1
  const scale = Math.max(0.4, Math.min(1.6, total / sum))
  return legs.map((leg) => ({
    at: leg.place,
    do: `walking the lap to ${labelOf(leg.place)}${doing ? `, ${doing}` : ''}`,
    secs: Math.max(10, Math.round(leg.secs * scale)),
    anim: 'walk',
    tool: '',
    look: labelOf(leg.place),
  }))
}

/** The spot he stands at for a place key, so the page puts him there. */
export const standPoint = (key: string): { x: number; z: number; face: number } => {
  const s = spotOf(key)
  return { x: s.x, z: s.z, face: s.face }
}

/** The world as the offer list sees it. */
export const worldOf = (state: CreatureState, soul: Soul): WorldView => ({ state, soul })

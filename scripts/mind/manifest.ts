import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { SPOTS, type Spot } from '../../shared/zoo'
import { SUBJECT_KEYS, SUBJECT_NOTES, type SubjectKey } from '../../shared/subjects'
import { seenFrom, type YardThing } from '../../shared/yard'
import { builtOf, buildOf, wishesOf, type PotState } from '../../shared/mind'

/**
 * The world manifest: what is here, and every move that is really possible.
 *
 * Same idea as Pino's manifest, with one rule that matters: the world decides
 * what can be done, not the language model. A move whose place, tool or subject
 * is missing is not offered at all. It goes on the `cannot` list with the reason,
 * for the log and for the page, and never into the choices.
 *
 * The places here are the live yard (`shared/zoo.ts`): easel, desk, board, seat,
 * house, middle. The manor places live in `manor.ts`, which nothing live uses.
 */

export type YardPlaceKey = 'easel' | 'desk' | 'board' | 'seat' | 'house' | 'middle'

export type YardPlace = {
  key: YardPlaceKey
  /** in words, for the model. Never an id. */
  name: string
  /** what it is for, in one line */
  line: string
  spot: Spot
}

export const YARD_PLACES: YardPlace[] = SPOTS.map((spot) => ({
  key: spot.key as YardPlaceKey,
  name: spot.label,
  line:
    spot.key === 'easel'
      ? 'an easel with a canvas on it, a tray of crayons under it'
      : spot.key === 'desk'
        ? 'a writing desk with paper, a pencil and a small lamp'
        : spot.key === 'board'
          ? 'a notice board where you pin a line for the person'
          : spot.key === 'seat'
            ? 'a wooden seat facing the water'
            : spot.key === 'house'
              ? 'the door of your house, and the step in front of it'
              : 'open ground in the middle of the yard',
  spot,
}))

export const yardPlaceOf = (key: string): YardPlace =>
  YARD_PLACES.find((p) => p.key === key) ?? YARD_PLACES[YARD_PLACES.length - 1]

export type ActionName =
  | 'walk'
  | 'paint'
  | 'look'
  | 'examine'
  | 'write'
  | 'page'
  | 'pin'
  | 'ask'
  | 'sit'
  | 'think'
  /** use a thing he wished for and the person approved: a railway, a swing */
  | 'use'
  /** put a seed in the pot he built */
  | 'plant'
  /** water the pot he built */
  | 'water'

/** One thing he built, as the offer list needs it. */
export type Built = {
  key: string
  what: string
  place: string
  verb: string
  line: string
  secs: number
  /** the seed pot's own state, when this build is the pot */
  pot?: PotState | null
}

export type WorldView = { state: CreatureState; soul: Soul }

/** One move that is on offer this moment, with its real parameters. */
export type Offer = {
  name: ActionName
  /** a few words for the log and the page */
  label: string
  /** the line the model reads, parameters included */
  line: string
  /** how many seconds of the block it takes */
  secs: number
  /** true when it needs a parameter the model must choose */
  needsParam: boolean
}

export type Cannot = { name: ActionName; why: string }

export type Offers = { can: Offer[]; cannot: Cannot[] }

const clip = (text: string, words: number): string =>
  text
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .slice(0, words)
    .join(' ')

/**
 * Everything needed to judge what is possible, from what really happened. No
 * model call, no invention: it reads the state and his soul.
 */
export type Facts = {
  place: YardPlaceKey
  /** the paintings he made most recently, oldest first */
  paintedSubjects: string[]
  /** actions he took in the last few decisions, newest last */
  recent: string[]
  /** the newest board line, if any */
  boardAt: string | null
  /** texts of requests still open */
  openAsks: string[]
  /** texts of requests the person refused in the last week */
  refusedAsks: string[]
  /** the last time he asked for anything */
  askedAt: string | null
  /** when he last finished a painting */
  lastPaintAt: string | null
  painting: { id: string; title: string; subject?: string; note?: { works: string; weak: string; next: string } } | null
  things: YardThing[]
  /** what he has built and can use, from his own wishes */
  built: Built[]
  hour: number
  energy: number
}

const MADE = (state: CreatureState): { kind?: string; subject?: string; title?: string; at?: string; id?: string; note?: unknown }[] =>
  ((state as unknown as { made?: unknown[] }).made ?? []) as { kind?: string; subject?: string; title?: string; at?: string; id?: string; note?: unknown }[]

export function factsOf({ state }: WorldView): Facts {
  const made = MADE(state)
  const paintings = made.filter((m) => m.kind === 'painting')
  const lastPaint = [...paintings].reverse().find((m) => m.subject)
  const place = yardPlaceOf(state.place)
  const recent = (state.decisions ?? []).slice(-4).map((d) => `${d.action}:${d.params?.at ?? d.params?.subject ?? ''}`)
  const board = (state.board ?? []).slice(-1)[0]
  const asks = state.requests ?? []
  const now = Date.now()
  return {
    place: place.key,
    paintedSubjects: paintings
      .slice(-3)
      .map((m) => (m.subject ?? m.title ?? '').toLowerCase())
      .filter(Boolean),
    recent,
    boardAt: board?.at ?? null,
    openAsks: asks.filter((a) => (a.answer ?? 'open') === 'open').map((a) => a.text.toLowerCase()),
    refusedAsks: asks
      .filter((a) => a.answer === 'no' && now - Date.parse(a.at) < 7 * 86_400_000)
      .map((a) => a.text.toLowerCase()),
    askedAt: [...asks].reverse()[0]?.at ?? null,
    lastPaintAt: [...paintings].reverse()[0]?.at ?? null,
    painting: lastPaint
      ? {
          id: String(lastPaint.id ?? ''),
          title: String(lastPaint.title ?? 'a painting'),
          subject: lastPaint.subject,
          note: (lastPaint.note as { works: string; weak: string; next: string } | undefined) ?? undefined,
        }
      : null,
    things: seenFrom(place.spot.x, place.spot.z, 9),
    built: builtOf(state).flatMap((w) => {
      const spec = buildOf(w.build)
      if (!spec) return []
      return [
        {
          key: spec.key,
          what: spec.name,
          place: spec.place,
          verb: spec.verb,
          line: spec.line,
          secs: spec.secs,
          pot: w.pot ?? null,
        },
      ]
    }),
    hour: state.hour,
    energy: state.energy,
  }
}

const within = (mins: number, iso: string | null): boolean =>
  Boolean(iso) && Date.now() - Date.parse(iso as string) < mins * 60_000

/**
 * The moves on offer now. Anything that cannot be done is left out of `can`
 * and explained in `cannot`.
 */
export function offersOf(view: WorldView): Offers {
  const { state } = view
  const f = factsOf(view)
  const can: Offer[] = []
  const cannot: Cannot[] = []
  const at = (key: YardPlaceKey): boolean => f.place === key
  const lastThing = (name: string): boolean => f.recent[f.recent.length - 1]?.startsWith(`${name}:`) ?? false

  // walk: anywhere but where he stands
  const walks = YARD_PLACES.filter((p) => p.key !== f.place)
  for (const p of walks) {
    can.push({
      name: 'walk',
      label: `walk to ${p.name}`,
      line: `walk to ${p.name} (${p.line})`,
      secs: 25,
      needsParam: true,
    })
  }
  if (!walks.length) cannot.push({ name: 'walk', why: 'there is nowhere else to go' })

  if (at('easel')) {
    if (lastThing('paint')) cannot.push({ name: 'paint', why: 'you have just put a picture on the canvas' })
    else if (within(4, f.lastPaintAt))
      cannot.push({ name: 'paint', why: 'you finished a picture less than four minutes ago; let this one stand' })
    else
      can.push({
        name: 'paint',
        label: 'paint a picture',
        line: `paint one subject on the canvas. Subjects: ${SUBJECT_KEYS.join(', ')}. Say which in "subject" and the moment in "title"`,
        secs: 60,
        needsParam: true,
      })
    if (!f.painting) cannot.push({ name: 'examine', why: 'there is no finished picture to look at yet' })
    else if (lastThing('examine')) cannot.push({ name: 'examine', why: 'you have just read the note on it' })
    else
      can.push({
        name: 'examine',
        label: 'look at his last picture',
        line: `stand back from "${f.painting.title}" and read what it says to you`,
        secs: 25,
        needsParam: false,
      })
  } else {
    cannot.push({ name: 'paint', why: `you are not at the easel, you are at ${yardPlaceOf(f.place).name}` })
    cannot.push({ name: 'examine', why: 'the picture is on the easel' })
  }

  if (at('desk')) {
    can.push({
      name: 'write',
      label: 'write in his journal',
      line: 'write one line in your journal, in "words", 12 to 40 words, only what you saw or did',
      secs: 40,
      needsParam: true,
    })
    can.push({
      name: 'page',
      label: 'make a page of his own',
      line: 'write a page of your own, "title" in 3 words and "words" of 40 to 90, in your own voice',
      secs: 60,
      needsParam: true,
    })
  } else {
    cannot.push({ name: 'write', why: 'the paper and the pencil are at the desk' })
    cannot.push({ name: 'page', why: 'a page is written at the desk' })
  }

  if (at('board')) {
    if (within(10, f.boardAt)) cannot.push({ name: 'pin', why: 'you pinned a line less than ten minutes ago' })
    else
      can.push({
        name: 'pin',
        label: 'pin a line on the board',
        line: 'pin one short line for the person on the board, in "words", 20 words or fewer',
        secs: 25,
        needsParam: true,
      })
  } else cannot.push({ name: 'pin', why: 'the board is on the other side of the yard' })

  const lastAsk = f.askedAt
  if (within(30, lastAsk)) cannot.push({ name: 'ask', why: 'you asked for something less than half an hour ago' })
  else
    can.push({
      name: 'ask',
      label: 'ask the person for something',
      line: 'ask the person for one thing, in "words", 16 words or fewer, and "kind": thing, change or permission',
      secs: 20,
      needsParam: true,
    })

  if (at('seat') || at('house'))
    can.push({ name: 'sit', label: 'sit down', line: 'sit where you are and stay still for a while', secs: 50, needsParam: false })
  else cannot.push({ name: 'sit', why: 'there is nothing to sit on here' })

  // what he wished for and the person approved: a real thing, with a real use
  for (const b of f.built) {
    if (b.place !== f.place) {
      cannot.push({ name: 'use', why: `${b.what} is at ${yardPlaceOf(b.place).name}` })
      if (b.key === 'pot') {
        cannot.push({ name: 'plant', why: `the seed pot is at ${yardPlaceOf(b.place).name}` })
        cannot.push({ name: 'water', why: `the seed pot is at ${yardPlaceOf(b.place).name}` })
      }
      continue
    }
    const what = b.what.replace(/^a /, 'the ')
    can.push({ name: 'use', label: b.verb, line: `${b.line}. Put it in \"what\": ${what}`, secs: b.secs, needsParam: true })
    if (b.key !== 'pot') continue
    // the pot has two actions of its own: put a seed in, and water it
    if (!b.pot || b.pot.dead)
      can.push({
        name: 'plant',
        label: 'plant a seed in the pot',
        line: `plant one seed in the seed pot, in \"what\": ${what} and \"seed\": what you are putting in it, four words or fewer`,
        secs: 30,
        needsParam: true,
      })
    if (b.pot && !b.pot.dead)
      can.push({
        name: 'water',
        label: 'water the seed pot',
        line: `water the seed pot until the can is empty, in \"what\": ${what}`,
        secs: 20,
        needsParam: true,
      })
  }
  if (!f.built.length && wishesOf(state).some((w) => w.status === 'approved'))
    cannot.push({ name: 'use', why: 'the thing the person approved is not built yet; the next run builds it' })

  can.push({
    name: 'think',
    label: 'turn a question over',
    line: 'turn a question over in your head, in "question", 12 words or fewer',
    secs: 30,
    needsParam: true,
  })

  if (f.things.length)
    can.push({
      name: 'look',
      label: 'look closely at something',
      line: `look closely at one thing near you, in "at": ${f.things
        .slice(0, 5)
        .map((t) => t.name)
        .join(', ')}`,
      secs: 25,
      needsParam: true,
    })
  else cannot.push({ name: 'look', why: 'nothing is close enough to look at' })

  return { can, cannot }
}

/** The subjects he could paint now, with the reason for any he should not. */
export function subjectView(f: Facts): { subject: SubjectKey; note: string; blocked: string | null }[] {
  return SUBJECT_KEYS.map((subject) => {
    const blocked = f.paintedSubjects.includes(subject)
      ? 'you have just painted this one; the picture would be a copy of your own'
      : null
    return { subject, note: SUBJECT_NOTES[subject], blocked }
  })
}

/** The nearest real thing to a place, by the name the model gave. */
export function thingNamed(f: Facts, name: string): YardThing | null {
  const bare = name.toLowerCase().replace(/^the /, '').trim()
  if (!bare) return null
  const exact = f.things.find((t) => t.name.toLowerCase().replace(/^the /, '') === bare)
  if (exact) return exact
  const loose = f.things.find(
    (t) => t.name.toLowerCase().includes(bare) || bare.includes(t.name.toLowerCase().replace(/^the /, '')),
  )
  return loose ?? null
}

/** A place, read back from words. Never from an id. */
export function placeNamed(name: string): YardPlaceKey | null {
  const bare = name.toLowerCase().replace(/^the /, '').trim()
  if (!bare) return null
  const exact = YARD_PLACES.find((p) => p.key === bare || p.name.toLowerCase().replace(/^the /, '') === bare)
  if (exact) return exact.key
  if (/easel|canvas|paint/.test(bare)) return 'easel'
  if (/desk|paper|pencil|write/.test(bare)) return 'desk'
  if (/board|pin|notice/.test(bare)) return 'board'
  if (/seat|water|bench|sit/.test(bare)) return 'seat'
  if (/house|door|step|inside/.test(bare)) return 'house'
  if (/middle|yard|ground|stand/.test(bare)) return 'middle'
  return null
}

export const shortTitle = (text: string): string => clip(text, 8)

/** Where his body should be for an action, and what it does there. */
export function bodyFor(name: ActionName, place: YardPlaceKey): { anim: string; tool: string; look: string } {
  if (name === 'walk') return { anim: 'walk', tool: '', look: yardPlaceOf(place).name }
  if (name === 'paint') return { anim: 'paint', tool: 'a crayon', look: 'the canvas' }
  if (name === 'examine') return { anim: 'look', tool: '', look: 'the picture' }
  if (name === 'write' || name === 'page') return { anim: 'write', tool: 'a pencil', look: 'the paper' }
  if (name === 'pin') return { anim: 'reach', tool: 'a pin', look: 'the board' }
  if (name === 'sit') return { anim: 'sit', tool: '', look: 'the water' }
  if (name === 'look') return { anim: 'look', tool: '', look: 'the thing in front of you' }
  if (name === 'think') return { anim: 'think', tool: '', look: 'nothing in particular' }
  if (name === 'use') return { anim: 'look', tool: '', look: 'the thing you built' }
  if (name === 'plant') return { anim: 'reach', tool: 'a seed', look: 'the soil in the pot' }
  if (name === 'water') return { anim: 'reach', tool: 'a watering can', look: 'the soil in the pot' }
  return { anim: 'stand', tool: '', look: 'the yard' }
}

/* ---------------------------------------------------------------- legacy --
 * The manor world of the old one-call loop: porch, kitchen, workshop, bunk,
 * tide pool and the six house repairs. Nothing live uses it any more (the tick
 * is a loop now), but the old files still compile against these names, so they
 * are passed through from `manor.ts` until those files are removed. The live
 * world is above, under the yard names.
 */
export {
  ACTS,
  actOf,
  garments,
  onOffer,
  placeOf,
  PLACES,
  resolvePlace,
  type Act,
  type HouseView,
  type Place,
  type PlaceKey,
} from './manor'

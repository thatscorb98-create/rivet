import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { SPOTS, type Spot, type SpotKey } from '../../shared/zoo'
import { SUBJECT_KEYS, SUBJECT_NOTES, type SubjectKey } from '../../shared/subjects'
import { seenFrom, type YardThing } from '../../shared/yard'
import { builtOf, buildOf, builtPlaceOf, wishesOf, type PotState } from '../../shared/mind'
import { STATUE_STAGES, statueMayScrape, statueOf, statueReadyForNew, statueWords } from '../../shared/statue'
import { CATALOGUE, type ChangeKind } from '../../shared/changes'
import { LANDMARK_JOBS_AT, LANDMARK_JOB_NAMES } from '../../shared/landmarks'
import { KEEPSAKE_JOBS_AT, keepsakesOf } from '../../shared/keepsakes'
import { TIDY_ACTION_SET, TIDY_JOBS, tidyOfferFor } from '../../shared/tidy'
import { lastRequestAt, waitingRequest } from '../../shared/requests'
import { askRows } from '../../shared/asks'
import { sandboxOf } from '../../shared/sandbox'
import { worldChangeBlockAt } from '../../shared/repeat'
import { LAP_ROUTE, labelOf, lapSecs, readWork, workOf } from './work'
import { goalAction, isWorkPlace, loopReason, MAKING, needsMaking, placeFor, placeHeavy, realActs, refuseReason, SETTLES_MAKING, workAt } from './rhythm'
import { plainActPhrase, sayLineBad } from '../../shared/say'
import { comparePlaceSpread, dayBalance, isHighMakingNeed, isRealChangeAct, REAL_WORK } from './day'
import { BED_THIRST_HOURS, bedLine, bedRipe, bedsOf, dryBedHours, wetOf } from '../../shared/world'
import { heldMoodOf } from '../../shared/mood'
import { feelingLean } from '../../shared/feelings'
import { noticeOf } from './notice'
import { repeatedWonder, stallOf, thoughtful } from './pondering'
import { activeWonder, isTryAct, openWonders, recentWonderTryAt, wonderPlaceOf, wonderTryBlocked, WONDER_MAX_OPEN } from '../../shared/wonders'
import { LOOKUP_CAP_WHY, lookupCapReached, lookupIdeaOf } from '../../shared/questions'
import { CHORE_ACTIONS, CHORE_COOLDOWN_WHY, choreDoneTwiceToday } from '../../shared/dayacts'
import { paintPendingBlocks } from '../../shared/painting'
import { plainWriting } from '../../shared/words'
import { freshWonderChoice } from './more'
import { journalHasBlockEntry } from './journal-window'

/**
 * The world manifest: what is here, and every move that is really possible.
 *
 * Same idea as Pino's manifest, with one rule that matters: the world decides
 * what can be done, not the language model. A move whose place, tool or subject
 * is missing is not offered at all. It goes on the `cannot` list with the reason,
 * for the log and for the page, and never into the choices.
 *
 * The places here are the live open park and street (`shared/zoo.ts`): the work
 * props, the house, the middle, and the real places round it (the pond, the
 * reeds, the big tree, the open park, the garden bed, the stone path, the loose
 * stones, the street fronts and the street bench).
 */

export type YardPlaceKey = SpotKey

export type YardPlace = {
  key: YardPlaceKey
  /** in words, for the model. Never an id. */
  name: string
  /** what it is for, in one line */
  line: string
  spot: Spot
}

/** One line about each place, for the prompt. */
const PLACE_LINES: Record<string, string> = {
  easel: 'an easel with a canvas on it, a tray of crayons under it',
  desk: 'a writing desk with paper, a pencil and a small lamp',
  board: 'a notice board where you pin a line for the person',
  seat: 'a wooden seat facing the water',
  house: 'the door of your house, and the step in front of it',
  porch: 'the porch of the house, with a real chair that faces out over the yard',
  parkbench: 'the bench in the open park, facing the pond',
  middle: 'open ground in the middle of the yard',
  pond: 'still water with the sky lying in it, a stone shore, reeds at one end',
  reeds: 'thin green reeds in the shallow end, moving when the air moves',
  pondtree: 'a tree leaning over the water, its leaves moving on the surface',
  tree: 'a wide crown and a low branch you can stand under',
  park: 'open grass with the pond, the garden and the trees in view',
  garden: 'dark soil with two named rows, a seed and a can by the bed',
  path: 'flat flags worn from the door to the seat',
  stones: 'a worn patch of gravel at the edge of the open park',
  sandbox: 'a wooden frame full of sand, past the old edge of the yard',
  studio: 'an open room on the street with an easel and canvas inside it and an open door',
  journal: 'an open room on the street with a desk, a stool, a notebook and an open door',
  netcafe: 'an open room on the street with a computer desk, a screen, a keyboard, a tower, a chair and an open door; one read-only look up there',
  streetbench: 'a plain wooden bench on the paving, between the two fronts',
  artstudio: 'a small storefront on the new street with an easel, paint pots and a shelf of finished canvases inside, and an open door',
  journalnook: 'a quiet nook on the new street with a writing desk, a stool, a small lamp and a small sign, where any robot leaves a diary line',
  bench: 'one crayon bench on the east lot of the new street, facing the road, with a small tree beside it',
  street: 'the new small street beside the yard, with a hand-drawn road of patchwork slabs, pale sidewalks, kerbs, lamps and drain covers',
  crossing: 'the crossing on the new small street, where the path from the yard meets the road',
  sidewalk: 'the pale sidewalk beside the new small street, clear of the road and the empty lots',
  greenhouse: 'a glass greenhouse with a seed tray, a door and green shoots inside',
  workbench: 'a sturdy workbench with a vice, a saw and a board of tools',
  footbridge: 'a plank footbridge over the pond, with rails on both sides',
  parkboard: 'a roofed park notice board with pinned notices for the park',
  jetty: 'a small wooden jetty over the pond, with a rope and a tied skiff',
  firepit: 'a ring of stones with crossed logs and a small warm fire',
}

export const YARD_PLACES: YardPlace[] = SPOTS.map((spot) => ({
  key: spot.key as YardPlaceKey,
  name: spot.label,
  line: PLACE_LINES[spot.key] ?? 'open ground',
  spot,
}))

export const yardPlaceOf = (key: string): YardPlace =>
  YARD_PLACES.find((p) => p.key === key) ?? (YARD_PLACES.find((p) => p.key === 'middle') as YardPlace)

export type ActionName =
  | 'walk'
  | 'paint'
  | 'lookup'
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
  /** take a ripe plant off the pot or the row, and leave the ground bare */
  | 'pick'
  /** loosen the soil around a growing row of the garden bed */
  | 'tend'
  /** the whole yard, walked in order, as one long walk */
  | 'lap'
  /** go to a thing he noticed and stand where it is */
  | 'follow'
  /**
   * Retired, and never offered: these four changed his own yard and the person
   * does that now, by code. They stay in the type only so the words in an old
   * file and an old line of code still compile.
   */
  | 'arrange'
  | 'addthing'
  | 'removething'
  | 'paintthing'
  /** look at what is in the pots and how it is doing */
  | 'pots'
  /** work the statue in the sand, one step at a time */
  | 'sculpt'
  /** real work in the sandbox: carry the bucket, dig, pile, push the barrow, smooth */
  | 'bucket'
  | 'digsand'
  | 'pilesand'
  | 'pushbarrow'
  | 'smoothsand'
  /** change his own yard: build something there */
  | 'build'
  /** change his own yard: carry a thing to a new place */
  | 'shift'
  /** change his own yard: put a seed in the ground */
  | 'sow'
  /** change his own yard: mend the house */
  | 'mend'
  /** change his own yard: work the ground */
  | 'dig'
  /** ask his world for one small thing, in his own words */
  | 'request'
  /** settle his own request: agree to it or refuse it, with his reason */
  | 'settle'
  /** do what the person asked, in his own words on the page */
  | 'obey'
  /** the wider set of small acts, from item 8b: moods, and no loop */
  | 'turn'
  | 'tidy'
  | 'readback'
  | 'insert'
  | 'strike'
  | 'prune'
  | 'potmove'
  | 'pickup'
  | 'carry'
  | 'scrape'
  | 'readboard'
  | 'unpin'
  | 'sun'
  | 'sky'
  | 'roost'
  /** stand and think, with nothing to show for it */
  | 'ponder'
  | 'weed'
  | 'rake'
  | 'stack'
  | 'porch'
  | 'lakeside'
  | 'line'
  /** wonder about one real thing */
  | 'wonder'
  /** stand where he is */
  | 'stand'
  /** the small keepsake acts at the places he visits */
  | 'carve'
  | 'cairn'
  | 'pinmark'
  | 'floatboat'
  | 'skipstone'
  | 'tendfire'
  | 'weave'
  | 'hangswing'
  | 'hangfeeder'
  | 'touchwater'
  | 'sweepflags'
  /** the six new landmarks: three code jobs at each place */
  | 'sowtray'
  | 'mist'
  | 'pickgreens'
  | 'planeboard'
  | 'sawboard'
  | 'tightenvice'
  | 'crossbridge'
  | 'sweepbridge'
  | 'mendbridge'
  | 'readnotice'
  | 'postnotice'
  | 'sortnotice'
  | 'bailjetty'
  | 'coilrope'
  | 'mendplank'
  | 'gatherkindling'
  | 'sweepash'
  /** the yard tidy acts: pick up sticks, pick up stones, pull weeds, sweep the path */
  | 'picksticks'
  | 'pickstones'
  | 'pullweeds'
  | 'sweeppath'
  | 'layfire'
  /** piece 52b: the real acts at the three new street lots */
  | 'readentries'
  | 'watchstreet'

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
  /** the place or subject this offer is about, so a repeat can be told apart */
  param?: string
  /** how long a fairness walk's place has been absent, in milliseconds */
  fairAbsentMs?: number
  /** the real reason from his own state for this act */
  because?: string
  /** short real facts about this act and its place right now */
  facts?: string[]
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
  /** the text of the one question he has open with the person, if any */
  openAsks: string[]
  /** texts of requests the person refused in the last week */
  refusedAsks: string[]
  /** the last time he asked for anything */
  askedAt: string | null
  /** when he last finished a painting */
  lastPaintAt: string | null
  painting: { id: string; title: string; subject?: string; note?: { works: string; weak: string; next: string; fixes?: string[] } } | null
  things: YardThing[]
  /** what he has built and can use, from his own wishes */
  built: Built[]
  /** the actions he has really done, one name each, from what he has tried */
  tries: string[]
  hour: number
  energy: number
}

const MADE = (state: CreatureState): {
  kind?: string
  subject?: string
  subjectKey?: string
  source?: { subject?: string; shelf?: string; imagined?: boolean }
  title?: string
  at?: string
  id?: string
  note?: unknown
}[] =>
  ((state as unknown as { made?: unknown[] }).made ?? []) as {
    kind?: string
    subject?: string
    subjectKey?: string
    source?: { subject?: string; shelf?: string; imagined?: boolean }
    title?: string
    at?: string
    id?: string
    note?: unknown
  }[]

export function factsOf({ state }: WorldView): Facts {
  const made = MADE(state)
  const paintings = made.filter((m) => m.kind === 'painting')
  const lastPaint = [...paintings].reverse().find((m) => m.subject)
  const place = yardPlaceOf(state.place)
  const recent = (state.decisions ?? []).slice(-4).map((d) => `${d.action}:${d.params?.at ?? d.params?.subject ?? ''}`)
  const board = (state.board ?? []).slice(-1)[0]
  // his own asks live in `hisAsks` (and the older `state.ask` / chat line);
  // `requests` holds only jobs the person gave him, and a job is not an ask
  const asks = askRows(state)
  return {
    place: place.key,
    paintedSubjects: paintings
      .slice(-3)
      .map((m) => (m.source?.subject ?? m.subjectKey ?? m.subject ?? m.title ?? '').toLowerCase())
      .filter(Boolean),
    recent,
    boardAt: board?.at ?? null,
    openAsks: asks.filter((a) => a.status === 'open').map((a) => a.text.toLowerCase()),
    refusedAsks: [],
    askedAt: asks.map((a) => a.at).filter(Boolean).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null,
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
      const benchLine =
        spec.key === 'bench'
          ? `${spec.line}. Stage ${Math.max(0, Number(w.bench?.stage) || 0)} of ${w.bench?.total || 3} is built; each use sets the next real stage`
          : spec.line
      return [
        {
          key: spec.key,
          what: spec.name,
          // the place he really built it, not the place the plan first named: the
          // pot's plan said the house and the pot stands at the seat, so its
          // offers were made at a place he could never be
          place: builtPlaceOf(w) as typeof spec.place,
          verb: spec.verb,
          line: benchLine,
          secs: spec.secs,
          pot: w.pot ?? null,
        },
      ]
    }),
    tries: (state.tries ?? []).map((t) => t.action),
    hour: state.hour,
    energy: state.energy,
  }
}

const within = (mins: number, iso: string | null): boolean =>
  Boolean(iso) && Date.now() - Date.parse(iso as string) < mins * 60_000

const withinAt = (now: Date, mins: number, iso: string | null): boolean =>
  Boolean(iso) && now.getTime() - Date.parse(iso as string) < mins * 60_000

const decisionPlace = (d: { action?: string; changes?: Record<string, unknown>; params?: Record<string, string> }): string => {
  const own = String(d.changes?.place ?? '')
  if (own) return own
  if (d.action === 'walk' || d.action === 'follow' || d.action === 'obey') return String(d.params?.to ?? '')
  return ''
}

/** The real reason the act guard would refuse this try here now, or ''. */
export function tryBlockedAt(state: CreatureState, place: string, action: string, now: Date = new Date()): string {
  if (!isTryAct(action)) return ''
  const openHere = openWonders(state, now).find((w) => (w.place || wonderPlaceOf(w.what)) === place)
  if (openHere && wonderTryBlocked(state, openHere.what, action, now))
    return `You already tried ${action} for ${openHere.what} in the last six hours. Try something else there.`
  const prior = recentWonderTryAt(state, place, action, now)
  if (prior) return `You already tried ${action} for ${prior.what} in the last six hours. Try something else there.`
  return ''
}

/** The world already holds this act's change, so doing it again changes nothing. */
function hungBlockAt(state: CreatureState, action: string): string {
  return worldChangeBlockAt(state, action)
}

/** The plain facts of a place that matter to what can be done there now. */
export function placeFactsOf(state: CreatureState, place: string, now: Date = new Date()): string[] {
  const facts: string[] = []
  if (place === 'garden') {
    const beds = bedsOf(state)
    if (beds.length) {
      const bare = beds.filter((b) => !b.seed)
      if (bare.length) facts.push(`${bare[0].name} is bare soil, ready for a seed.`)
      else facts.push(`both rows are planted. ${beds.map((b) => bedLine(b, now)).join(' ')}`)
      const ripe = beds.find(bedRipe)
      facts.push(ripe ? `${ripe.name} is ripe and ready to pick.` : 'nothing in the garden bed is ripe yet.')
      const dry = beds.find((b) => b.seed && dryBedHours(b, now) >= 6)
      facts.push(dry ? `${dry.name} is dry and needs a can.` : 'no row in the garden bed is dry.')
    }
  }
  if (place === 'studio') {
    if (paintPendingBlocks(state, now)) facts.push('the easel is waiting for the eyes; a new painting is not possible yet.')
    else {
      const paints = (state.decisions ?? []).filter((d) => d.ok !== false && d.action === 'paint')
      const last = paints[paints.length - 1]
      if (last && withinAt(now, 20, String(last.at ?? ''))) facts.push('you painted less than twenty minutes ago.')
      const painted = [...((state as unknown as { made?: { kind?: string; title?: string }[] }).made ?? [])].reverse().find((m) => m.kind === 'painting')
      if (painted) facts.push(`a finished painting is on the easel: "${clip(String(painted.title ?? 'a painting'), 6)}".`)
      else facts.push('no finished painting is on the easel yet.')
    }
  }
  if (place === 'tree') {
    const hang = keepsakesOf(state).tree?.hang
    if (hang?.kind === 'feeder') facts.push('a bird feeder is already hung on the big tree.')
    else if (hang?.kind === 'swing') facts.push('a swing is already hung on the big tree.')
    else facts.push('no swing or feeder is hung on the big tree yet.')
    const swingWhy = tryBlockedAt(state, 'tree', 'hangswing', now)
    if (swingWhy) facts.push(`hangswing is blocked: ${swingWhy}`)
    const feederWhy = tryBlockedAt(state, 'tree', 'hangfeeder', now)
    if (feederWhy) facts.push(`hangfeeder is blocked: ${feederWhy}`)
    const held = worldChangeBlockAt(state, 'hangfeeder') || worldChangeBlockAt(state, 'hangswing')
    if (held) facts.push(`hanging is already done there: ${held}`)
  }
  if (place === 'reeds') {
    const woven = keepsakesOf(state).reeds?.woven
    facts.push(woven ? 'a woven mat is already lying by the reeds.' : 'no woven mat lies by the reeds yet.')
    const done = worldChangeBlockAt(state, 'weave')
    if (done) facts.push(`weaving is already done there: ${done}`)
  }
  if (place === 'sandbox') {
    const sb = sandboxOf(state)
    facts.push(`the sand holds ${sb.holes.length} ${sb.holes.length === 1 ? 'hole' : 'holes'} and ${sb.piles.length} ${sb.piles.length === 1 ? 'mound' : 'mounds'}.`)
    for (const act of ['bucket', 'pilesand', 'pushbarrow']) {
      const done = worldChangeBlockAt(state, act)
      if (done) facts.push(`${act} is already done there: ${done}`)
    }
  }
  for (const w of builtOf(state)) {
    if (buildOf(w.build)?.key !== 'pot' || builtPlaceOf(w) !== place) continue
    const pot = w.pot ?? null
    if (pot && !pot.dead && pot.seed) {
      const seed = String(pot.seed).replace(/^the /, '')
      facts.push(`the ${seed} is already planted in the seed pot (${Math.round((pot.growth ?? 0) * 100)} of 100 grown).`)
    } else if (pot?.dead) facts.push('the plant in the seed pot is dead.')
    else facts.push('the seed pot is empty soil, ready for a seed.')
  }
  return facts
}

/** The last failed act at a place (or for one action there) in the last six hours. */
function failedFactOf(state: CreatureState, place: string, now: Date, action?: string): string {
  const cutoff = now.getTime() - 6 * 3_600_000
  const list = [...(state.decisions ?? [])].reverse()
  for (const d of list) {
    if (!d || d.ok !== false || !String(d.result ?? '').trim()) continue
    if (action && d.action !== action) continue
    if (decisionPlace(d) !== place) continue
    const at = Date.parse(String(d.at ?? ''))
    if (Number.isFinite(at) && at < cutoff) continue
    return `the last ${d.action} failed there: ${clip(String(d.result), 18)}`
  }
  return ''
}

/** One short list of real facts for this offer now, from the state only. */
export function offerFactsOf(view: WorldView, offer: Offer, now: Date = new Date()): string[] {
  const { state } = view
  const f = factsOf(view)
  const place = offer.name === 'walk' && offer.param ? String(offer.param) : String(f.place)
  const out: string[] = []
  for (const fact of placeFactsOf(state, place, now)) if (!out.includes(fact)) out.push(fact)
  const failed = failedFactOf(state, place, now, offer.name) || failedFactOf(state, place, now)
  if (failed && !out.includes(failed)) out.push(failed)
  if (offer.name === 'paint' && out.length === 0) out.push('the easel is at the art studio.')
  if (!out.length) out.push(`${offer.label} is possible at ${yardPlaceOf(place).name} now.`)
  return out.slice(0, 4)
}

/**
 * How long between one question of his and the next.
 *
 * Blocks are five minutes, so twenty-five minutes is several blocks of real
 * things before he asks again. Asking is the last thing a block does, and only
 * sometimes: it must never be the thing he spends his life on.
 */
const ASK_EVERY_MINS = 25

/** How long between one request of his own and the next. */
const REQUEST_EVERY_MINS = 20

/**
 * The moves on offer now. Anything that cannot be done is left out of `can`
 * and explained in `cannot`.
 */
export const PLACE_JOBS: Record<string, { name: ActionName; label: string; line: string; secs: number }[]> = {
  studio: [
    { name: 'paint', label: 'paint a picture', line: 'paint one subject on the canvas, chosen by the easel from his own thoughts, memories, wonders, likes, learned things, wishes, what Corbin said, himself and earlier pictures; the subject can be anything, not only the yard; leave subject empty and the moment is chosen with it', secs: 60 },
    { name: 'examine', label: 'look at the picture', line: 'stand back and look at the picture on the canvas', secs: 25 },
    { name: 'tidy', label: 'tidy the brushes', line: 'set the brushes in order by the canvas', secs: 30 },
    { name: 'line', label: 'add a line to the picture', line: 'add one more line to the picture on the canvas', secs: 40 },
  ],
  artstudio: [
    { name: 'paint', label: 'paint at the easel', line: 'paint one subject on the canvas at the easel in the art studio, chosen from your own thoughts, memories and real things; leave subject empty and the moment is chosen with it', secs: 60 },
    { name: 'examine', label: 'look at the finished canvases', line: 'look at the shelf of finished canvases in the art studio and see what is on it', secs: 25 },
    { name: 'tidy', label: 'tidy the paint', line: 'wipe the paint pots and set them in a row by the easel', secs: 30 },
  ],
  journalnook: [
    { name: 'write', label: 'sit and write a diary line', line: 'sit on the stool at the writing desk and write one diary line in "words", 12 to 40 words, only what you saw or did', secs: 40 },
    { name: 'readentries', label: 'read the old entries left here', line: 'read the old diary lines other robots left at this desk before', secs: 25 },
    { name: 'examine', label: 'look at the writing desk', line: 'look at the writing desk, the stool, the lamp and the small sign', secs: 25 },
    { name: 'tidy', label: 'square the paper', line: 'square the paper and lay the pencil straight beside the lamp', secs: 30 },
  ],
  bench: [
    { name: 'watchstreet', label: 'watch the street from the bench', line: 'sit on the bench and watch the new street, and keep an honest thought of what you see', secs: 45 },
    { name: 'examine', label: 'look at the bench and the street', line: 'look at the bench, the small tree beside it and the street it faces', secs: 25 },
  ],
  netcafe: [
    {
      name: 'lookup',
      label: 'use the computer to look something up',
      line: 'sit at the computer and look up one thing, in "query": a web address or a few words. One read-only page from Wikipedia or DuckDuckGo is read, a few plain lines are kept, and you learn one real line from it',
      secs: 40,
    },
    { name: 'look', label: 'look at the computer', line: 'look at the computer on the desk and the screen', secs: 25 },
  ],
  journal: [
    { name: 'write', label: 'write in his journal', line: 'write one line in your journal, in "words", 12 to 40 words, only what you saw or did', secs: 40 },
    { name: 'readback', label: 'read an older note back', line: 'read back a note you wrote days ago, out loud to yourself', secs: 40 },
    { name: 'page', label: 'writing a new page', line: 'write a page of your own, "title" in 3 words and "words" of 40 to 90', secs: 45 },
    { name: 'examine', label: 'look at the notebook', line: 'look at the notebook and read what the last page holds', secs: 25 },
    { name: 'tidy', label: 'square the notebook', line: 'square the notebook and lay the pencil straight beside it', secs: 30 },
  ],
  house: [
    { name: 'porch', label: 'sit on the porch', line: 'go sit on the porch of the house and rest for a while', secs: 60 },
    { name: 'tidy', label: 'tidy the porch', line: 'sweep the porch clear and set the mat straight', secs: 30 },
    { name: 'examine', label: 'look at the porch', line: 'look at the porch and the yard beyond it', secs: 25 },
  ],
  garden: [
    { name: 'plant', label: 'plant a seed in the bed', line: 'plant a seed in a bare row of the garden bed', secs: 40 },
    { name: 'water', label: 'water the bed', line: 'water a dry row of the garden bed', secs: 35 },
    { name: 'tend', label: 'tend the growing row', line: 'loosen the soil around a growing row of the garden bed', secs: 35 },
    { name: 'pick', label: 'pick what is ripe', line: 'pick what is ripe from the garden bed', secs: 35 },
    { name: 'weed', label: 'weed the garden bed', line: 'pull the weeds from the garden bed', secs: 40 },
    { name: 'rake', label: 'rake the garden bed', line: 'rake the garden bed smooth around the rows', secs: 40 },
    { name: 'stack', label: 'stack wood by the garden', line: 'carry wood and stack it neat by the garden', secs: 50 },
    { name: 'examine', label: 'look at the garden bed', line: 'look at the garden bed and its rows, and see how each one stands', secs: 25 },
  ],
  sandbox: [
    { name: 'bucket', label: 'filling the bucket and carrying it', line: 'fill the bucket with sand from the sandbox and carry it along the wooden edge', secs: 45 },
    { name: 'digsand', label: 'digging a hole in the sand', line: 'dig one real hole in the sand and leave the hole in the sandbox', secs: 45 },
    { name: 'pilesand', label: 'piling the sand up', line: 'pile the sand into a mound and leave the mound standing in the sandbox', secs: 45 },
    { name: 'pushbarrow', label: 'loading the wheelbarrow and pushing it', line: 'load the wheelbarrow and push it to a new spot on the sandbox plot, with the mound moving too', secs: 50 },
    { name: 'smoothsand', label: 'smoothing the sand flat', line: 'smooth the sand flat again and clear the holes and mounds you made', secs: 50 },
    { name: 'sculpt', label: 'work the statue', line: 'cut the stone in the sand one step further', secs: 50 },
    { name: 'scrape', label: 'scrape the stone', line: 'scrape the chisel along the side of the stone', secs: 40 },
    { name: 'examine', label: 'look at the statue', line: 'look at the stone in the sand and see where it stands', secs: 25 },
  ],
  streetbench: [
    { name: 'stack', label: 'stack wood by the street', line: 'carry wood and stack it neat by the street', secs: 50 },
    { name: 'sit', label: 'sit on the street bench', line: 'sit on the street bench and rest for a while', secs: 45 },
    { name: 'examine', label: 'look at the bench', line: 'look at the street bench and the row it faces', secs: 25 },
  ],
  porch: [
    { name: 'sit', label: 'sit on the porch chair', line: 'sit on the porch chair and rest for a while', secs: 50 },
    { name: 'porch', label: 'sit on the porch', line: 'go sit on the porch of the house and rest for a while', secs: 60 },
    { name: 'examine', label: 'look out from the porch', line: 'look out from the porch over the organised yard', secs: 25 },
  ],
  parkbench: [
    { name: 'sit', label: 'sit on the park bench', line: 'sit on the park bench in the park and ponder', secs: 50 },
    { name: 'examine', label: 'look at the park bench', line: 'look at the park bench under the tree and the pond it faces', secs: 25 },
  ],
  ...Object.fromEntries(
    [...new Set([...Object.keys(LANDMARK_JOBS_AT), ...Object.keys(KEEPSAKE_JOBS_AT)])].map((place) => [
      place,
      [...(LANDMARK_JOBS_AT[place] ?? []), ...(KEEPSAKE_JOBS_AT[place] ?? [])].map((j) => ({
        name: j.name as ActionName,
        label: j.label,
        line: j.line,
        secs: j.secs,
      })),
    ]),
  ),
}

/** The names of the real jobs the place's table holds. */
export const placeJobNames = (place: string): string[] => (PLACE_JOBS[place] ?? []).map((j) => j.name)

/** Every action name the yard really knows, including jobs that belong to a place. */
const KNOWN_ACTION_NAMES = new Set<string>([
  ...Object.values(PLACE_JOBS).flatMap((jobs) => jobs.map((j) => j.name)),
  ...YARD_PLACES.flatMap((p) => workAt(p.key)),
  'walk', 'paint', 'lookup', 'look', 'examine', 'write', 'page', 'pin', 'ask', 'sit', 'think', 'use',
  'plant', 'water', 'pick', 'tend', 'lap', 'follow', 'pots', 'sculpt', 'bucket', 'digsand', 'pilesand',
  'pushbarrow', 'smoothsand', 'build', 'shift', 'sow', 'mend', 'dig', 'request', 'settle', 'obey', 'turn',
  'tidy', 'readback', 'insert', 'strike', 'prune', 'potmove', 'pickup', 'carry', 'scrape', 'readboard',
  'unpin', 'sun', 'sky', 'roost', 'ponder', 'weed', 'rake', 'stack', 'porch', 'lakeside', 'line', 'wonder',
  'stand', 'carve', 'cairn', 'pinmark', 'floatboat', 'skipstone', 'tendfire', 'weave', 'hangswing',
  'hangfeeder', 'touchwater', 'sweepflags', 'sowtray', 'mist', 'pickgreens', 'planeboard', 'sawboard',
  'tightenvice', 'crossbridge', 'sweepbridge', 'mendbridge', 'readnotice', 'postnotice', 'sortnotice',
  'bailjetty', 'coilrope', 'mendplank', 'gatherkindling', 'sweepash', 'layfire',
  'readentries', 'watchstreet',
])

/** True when the name is a real act in this yard, even if it is not offered here. */
export const isKnownAction = (name: string): boolean => KNOWN_ACTION_NAMES.has(String(name ?? '').toLowerCase())

const changeWordsFor = (name: string, text: string): boolean =>
  name === 'shift'
    ? /\b(?:move|moving|carry|carrying|shift|shifting|lift|haul|stone|stones|stump|pot|bench|place|rearrange|clear)\b/i.test(text)
    : /\b(?:mend|mending|repair|repairing|fix|patch|house|home|worn|loose|board|roof|porch|wall)\b/i.test(text)

const changePlanWords = (name: string, text: string): boolean =>
  changeWordsFor(name, text) ||
  /\b(?:make|making|work|working|tend|tending|hands|yard|garden|build|repair|house|fix|patch)\b/i.test(text)

const clipReason = (raw: string): string => {
  const line = plainWriting(String(raw ?? '').replace(/[.!?]+$/g, '')).replace(/\s+/g, ' ').trim()
  return line.split(' ').filter(Boolean).slice(0, 16).join(' ')
}

/** What he would really move or mend now, from his own yard record. */
export function changeWhatOf(state: CreatureState, name: 'shift' | 'mend', soul?: Soul): string {
  if (name === 'mend') return String(state.place ?? '') === 'house' ? 'house' : ''
  if (name !== 'shift') return ''
  const f = factsOf({ state, soul: soul ?? ({} as Soul) })
  const movable = f.things.filter((t) => /stone|stump|pot|bench/i.test(t.name))
  return movable[0]?.name ?? ''
}

/** A real reason for shift or mend from his own state, or blank when none exists. */
export function changeReasonOf(state: CreatureState, name: string, now: Date = new Date()): string {
  if (name !== 'shift' && name !== 'mend') return ''
  const open = activeWonder(state, now)
  if (open?.what) {
    const where = open.place || wonderPlaceOf(open.what)
    if (where === String(state.place ?? '') || changeWordsFor(name, open.what)) return clipReason(`I keep wondering about ${open.what}`)
  }
  const proj = state.project as unknown as { status?: string; name?: string; line?: string; steps?: { text?: string; done?: boolean; status?: string }[] } | null | undefined
  if (proj && proj.status !== 'done' && proj.status !== 'dropped') {
    const step = (proj.steps ?? []).find((s) => s && !s.done && s.status !== 'done')
    const text = [proj.name, proj.line, step?.text].filter(Boolean).join(' ')
    if (step?.text && changeWordsFor(name, text)) {
      const line = clipReason(step.text)
      if (line) return /^i\b/i.test(line) ? line : clipReason(`I want to ${line}`)
    }
  }
  const wants = (state.wants ?? []) as unknown as { text?: string; why?: string; done?: boolean; dropped?: boolean; status?: string }[]
  for (const w of [...wants].reverse()) {
    if (!w || w.done || w.dropped || w.status === 'done' || w.status === 'dropped') continue
    const text = [w.text, w.why].filter(Boolean).join(' ')
    if (!changeWordsFor(name, text)) continue
    const line = clipReason(String(w.text ?? ''))
    if (line) return /^i\b/i.test(line) ? line : clipReason(`I want to ${line}`)
  }
  const intent = state.intention as unknown as { title?: string } | null | undefined
  if (intent?.title && (goalAction(intent.title) === name || changeWordsFor(name, intent.title))) {
    const line = clipReason(`I am in the middle of ${intent.title}`)
    if (line) return line
  }
  const hour = Number.isFinite(Number(state.hour)) ? Number(state.hour) : now.getHours()
  const parts = state.plan?.parts ?? []
  const part =
    parts.find(
      (p) =>
        p &&
        !['done', 'dropped', 'missed'].includes(String((p as { status?: string }).status ?? '')) &&
        Number.isFinite(Number(p.startHour)) &&
        Number.isFinite(Number(p.endHour)) &&
        hour >= Number(p.startHour) &&
        hour < Number(p.endHour),
    ) ?? parts[Math.max(0, Number(state.plan?.part ?? -1))]
  if (part?.what && changePlanWords(name, `${part.what} ${part.why ?? ''}`)) {
    const what = clipReason(part.what)
    if (what) return clipReason(/^(?:make|work|tend|sit|watch|read|walk|build|repair|mend|move|plant|paint|write)\b/i.test(what) ? `I want to ${what}` : `I am keeping to ${what}`)
  }
  const making = Number(state.needs?.making ?? 0)
  if (making >= 0.9) return 'the making want is loud and I want to make something'
  if (making >= 0.5) return 'the making want is still pulling'
  const thoughtCandidates: { text?: string; at?: string }[] = []
  if (state.thought) thoughtCandidates.push({ text: String(state.thought), at: String(state.thoughtAt ?? '') })
  for (const t of [...(state.thoughtLog ?? [])].reverse()) if (t?.text) thoughtCandidates.push({ text: String(t.text), at: String(t.at ?? '') })
  for (const t of thoughtCandidates) {
    const text = String(t.text ?? '').replace(/\s+/g, ' ').trim()
    if (!text) continue
    const at = Date.parse(String(t.at ?? ''))
    if (Number.isFinite(at) && now.getTime() - at > 6 * 3_600_000) continue
    if (!changeWordsFor(name, text)) continue
    const line = clipReason(text)
    if (line) return /^i\b/i.test(line) ? line : clipReason(`I keep thinking about ${line}`)
  }
  return ''
}

export function offersOf(view: WorldView, now: Date = new Date()): Offers {
  const { state } = view
  const f = factsOf(view)
  const can: Offer[] = []
  const cannot: Cannot[] = []
  const at = (key: YardPlaceKey): boolean => f.place === key
  const lastThing = (name: string): boolean => f.recent[f.recent.length - 1]?.startsWith(`${name}:`) ?? false

  // The person's own words come first. While one of his requests is waiting it
  // is the only thing on offer: he does it in this block, or he says plainly why
  // he cannot and it is closed. A request of his never sits past one block.
  const work = workOf(state)
  if (work.length) {
    const ask = work[0]
    const read = readWork(ask.text)
    const waiting = (
      ['walk', 'paint', 'write', 'page', 'pin', 'ask', 'sit', 'look', 'think', 'lap', 'follow', 'pots', 'use', 'plant', 'water'] as ActionName[]
    ).map((name) => ({ name, why: 'the person asked you something and it is still waiting. Do that first' }))
    return {
      can: [
        {
          name: 'obey',
          label: `what he asked: ${clip(ask.text, 6)}`,
          line: read
            ? `the person asked you this and it is still waiting: "${ask.text}". Do it now: ${read.what}. Say what you did in "narration"`
            : `the person asked you this and it is still waiting: "${ask.text}". Nothing in the yard does that. Touch nothing, and say plainly why in "narration"`,
          secs: read?.action === 'lap' ? lapSecs() : 60,
          needsParam: false,
        },
      ],
      cannot: waiting,
    }
  }

  // A walk must go somewhere with a reason: to a thing he noticed, or to what his
  // mood and his numbers lean to. Corbin's words: 15 of his last 20 acts were
  // walks. A walk to fill time is not offered, and he may simply stand.
  // the tidy job: while it is active, the next real tidy act is offered on its
  // own so the yard really gets clean across blocks, with no model words needed
  const tidyAct = tidyOfferFor(state)
  if (tidyAct) {
    const spec = TIDY_JOBS.find((j) => j.name === tidyAct) as (typeof TIDY_JOBS)[number]
    can.push({ name: tidyAct as ActionName, label: spec.label, line: spec.line, secs: spec.secs, needsParam: false })
  }

  const noticeNow = noticeOf(state)
  const feeling = feelingLean(state)
  const wonder = repeatedWonder(state)
  const openW = activeWonder(state)
  const openPlace = openW ? openW.place || wonderPlaceOf(openW.what) : ''
  const wanted = [...(noticeNow?.want ?? []), ...feeling.prefer, ...(wonder?.acts ?? [])]
  const lastWalkTo = (() => {
    const walks = (state.decisions ?? []).filter((d) => d.ok !== false && d.action === 'walk')
    const last = walks[walks.length - 1]
    return String(last?.params?.to ?? '')
  })()
  // what each place is good for, so a walk names the act that is really there
  const actsAtPlace = (key: string): string[] => {
    if (key === 'studio' || key === 'artstudio') return ['paint', 'examine', 'tidy']
    if (key === 'journal') return ['write', 'page', 'readback', 'strike', 'insert']
    if (key === 'journalnook') return ['write', 'readentries', 'examine', 'tidy']
    if (key === 'bench') return ['sit', 'ponder', 'watchstreet', 'examine']
    if (key === 'netcafe') return ['lookup', 'look', 'ponder', 'wonder']
    if (key === 'streetbench') return ['sit', 'ponder', 'sky']
    if (key === 'board') return ['pin', 'readboard', 'unpin']
    if (key === 'house') return ['porch', 'tidy', 'examine', 'roost']
    if (key === 'porch') return ['sit', 'ponder', 'porch', 'look']
    if (key === 'parkbench') return ['sit', 'ponder', 'look']
    if (key === 'sandbox') return ['bucket', 'digsand', 'pilesand', 'pushbarrow', 'smoothsand', 'sculpt', 'scrape', 'look']
    if (key === 'garden') return ['plant', 'water', 'tend', 'pick', 'look']
    if (key === 'greenhouse') return ['pots', 'plant', 'water', 'pick', 'sowtray', 'mist', 'pickgreens', 'prune']
    if (key === 'park') return ['look', 'ponder', 'wonder', 'sky']
    if (key === 'seat') return ['sit', 'sun', 'sky', 'ponder']
    if (key === 'reeds') return ['weave', 'lakeside', 'look']
    if (key === 'tree') return ['hangswing', 'hangfeeder', 'look']
    if (key === 'pondtree') return ['touchwater', 'look']
    if (key === 'path') return ['sweepflags', 'look']
    if (key === 'stones') return ['cairn', 'look']
    if (key === 'board') return ['pinmark', 'pin', 'readboard', 'unpin']
    if (key === 'parkbench') return ['sit', 'ponder', 'look']
    if (key === 'porch') return ['sit', 'ponder', 'porch', 'look']
    if (key === 'house') return ['porch', 'tidy', 'examine', 'roost']
    if (LANDMARK_JOBS_AT[key] || KEEPSAKE_JOBS_AT[key])
      return [...(LANDMARK_JOBS_AT[key] ?? []).map((j) => j.name), ...(KEEPSAKE_JOBS_AT[key] ?? []).map((j) => j.name), 'look']
    return ['look', 'ponder', 'wonder', 'sky']
  }
  const plainAct = (thing: string): string => {
    const map: Record<string, string> = {
      paint: 'paint',
      examine: 'look closely',
      turn: 'turn it over',
      tidy: 'tidy up',
      write: 'write a page',
      page: 'read the page',
      readback: 'read back my notes',
      strike: 'cross out a line',
      insert: 'add a line',
      lookup: 'look something up',
      look: 'look around',
      ponder: 'think it over',
      wonder: 'follow a wonder',
      sit: 'sit down',
      sky: 'look at the sky',
      porch: 'sit on the porch',
      roost: 'rest',
    }
    return map[thing] ?? thing
  }
  const whyWalkTo = (key: string): string => {
    // While three lookups already sit in the past hour, no walk to the cafe is
    // offered for a lookup that would be refused.
    if (key === 'netcafe' && lookupCapReached(state, now)) return ''
    // The pot and the rows are the two things in the yard that really change, so
    // a ripe plant or a dry row is a reason to cross the yard. Without this the
    // yard walked to the easel and the desk and never to the thing that was ripe.
    // one place for the pot: where he really built it, which is the place its
    // offers are made at. The build's own plan said the house and the pot stands
    // at the seat, so the reason and the offers pointed at two different places.
    const potWish = builtOf(state).find((w) => w.build === 'pot' && w.pot && !w.pot.dead)
    const pot = potWish?.pot
    if (pot && !pot.dead && potWish && builtPlaceOf(potWish) === key) {
      const seed = String(pot.seed ?? '').replace(/^(?:the|a|an)\s+/i, '')
      if (pot.growth >= 0.9) return `the ${seed} in the seed pot is ripe and ready to pick`
      if (wetOf(pot.lastWateredAt, new Date()) < 0.9) return `the seed pot is dry and the ${seed} is thirsty`
    }
    // the stone in the sand is a real reason to cross the yard: an unfinished
    // statue is work waiting, and a sandbox with no statue is the first cut
    if (key === 'sandbox') {
      const stone = statueOf(state)
      if (!stone) return 'there is no statue in the sand yet, and the stone is waiting for its first cut'
      if (stone.stage < STATUE_STAGES)
        return `the statue of ${stone.subject} is at step ${stone.stage} of ${STATUE_STAGES}, and the next cut is waiting`
      if (statueReadyForNew(stone, now))
        return `the statue of ${stone.subject} has stood finished, and the sand is ready for a new one of his own choosing`
    }
    if (key === 'garden') {
      const beds = bedsOf(state)
      const ripe = beds.find(bedRipe)
      if (ripe) return `${ripe.seed} in ${ripe.name} is ripe and ready to pick`
      const bare = beds.find((b) => !b.seed)
      if (bare) return `${bare.name} is bare soil, waiting for a seed`
      const dry = beds.find((b) => b.seed && dryBedHours(b, now) >= 6)
      if (dry) return `${dry.name} is dry and needs a can`
      const growing = beds.find(
        (b) => b.seed && !bedRipe(b) && dryBedHours(b, now) <= BED_THIRST_HOURS &&
          !(b.lastTendedAt && withinAt(now, 60, b.lastTendedAt)),
      )
      if (growing) return `${growing.name} can be tended now`
    }
    if (key === 'tree') {
      const hang = keepsakesOf(state).tree?.hang
      if (hang) return `looking at ${hang.name} on the big tree`
    }
    if (key === 'reeds') {
      const woven = keepsakesOf(state).reeds?.woven
      if (woven) return 'looking at the woven mat by the reeds'
    }
    if (key === 'studio') {
      const opts: string[] = []
      if (!paintPendingBlocks(state, now) && !lastThing('paint') && !(f.lastPaintAt && withinAt(now, 20, f.lastPaintAt))) opts.push('painting')
      if (f.painting) opts.push('adding a line or looking at the picture')
      if (opts.length) return `${opts.join(' or ')} in the art studio`
    }
    if (wonder?.place === key) return `the thing you keep wondering about is there: ${wonder.what}`
    const thing = actsAtPlace(key).find((a) => wanted.includes(a))
    if (thing) return `I want to ${plainAct(thing)} there`
    // a place with a real job is always a reason to cross the yard, and the
    // walk names the job that waits there
    const job = key === 'garden' || key === 'tree' || key === 'studio' ? '' : JOB_AT[key]
    if (job) return `a real job waits there: ${job}`
    return ''
  }
  const JOB_AT: Record<string, string> = {
    studio: 'painting, or adding a line to the picture',
    artstudio: 'painting at the easel, looking at the finished canvases or tidying the paint',
    journal: 'writing a new page',
    journalnook: 'sitting to write a diary line or reading the old entries left at the desk',
    bench: 'sitting on the bench to ponder or watch the street',
    netcafe: 'using the computer at the internet cafe to look something up',
    garden: 'planting, watering, tending or picking the garden bed',
    pond: 'thinking by the water',
    reeds: 'cutting reeds and weaving one small thing',
    seat: 'thinking by the water',
    house: 'sitting on the porch',
    porch: 'sitting on the porch chair and resting',
    parkbench: 'sitting on the park bench in the park and pondering',
    park: 'walking the open park and looking out at the street',
    streetbench: 'stacking wood or sitting on the bench',
    greenhouse: 'sowing a tray, watering the seedlings or picking greens',
    workbench: 'whittling a piece, planing or sawing a board, or tightening the vice',
    footbridge: 'crossing the bridge, sweeping the planks or mending the rail',
    parkboard: 'pinning a pebble, reading, posting or straightening the park notices',
    jetty: 'floating a leaf boat, skipping a stone, bailing the planks, coiling the rope or mending a plank',
    firepit: 'tending the fire, gathering kindling, sweeping the ash or laying the fire',
    sandbox: 'digging, piling, carrying the bucket, pushing the wheelbarrow or smoothing the sand',
    tree: 'hanging a swing or a bird feeder on the big tree',
    pondtree: 'touching the water under the tree',
    path: 'sweeping the flat stone path',
    stones: 'adding a stone to the cairn at the loose stones',
    board: 'pinning a card on the notice board',
  }
  // Fairness from his trace: a place with real work that has not been visited
  // for 4 hours or more gets a plain walk offer near the top of the walk list.
  // At most two such walks are added, longest absent first. A lookup is real
  // evidence of a visit to the internet cafe when the trace has no cafe line.
  const lastVisitAt: Record<string, number> = {}
  for (const t of ((state as unknown as { trace?: { at?: string; place?: string; refused?: boolean }[] }).trace ?? [])) {
    if (!t || t.refused) continue
    const key = String(t.place ?? '')
    const atMs = Date.parse(String(t.at ?? ''))
    if (!key || !Number.isFinite(atMs)) continue
    if (lastVisitAt[key] === undefined || atMs > lastVisitAt[key]) lastVisitAt[key] = atMs
  }
  if (lastVisitAt.netcafe === undefined) {
    const lastLookup = (state.lookups ?? []).map((l) => Date.parse(String(l?.at ?? ''))).filter((t) => Number.isFinite(t)).sort((a, b) => a - b).slice(-1)[0]
    if (lastLookup !== undefined) lastVisitAt.netcafe = lastLookup
  }
  const fairWalks = YARD_PLACES.filter(
    (p) =>
      p.key !== f.place &&
      p.key !== lastWalkTo &&
      Boolean(JOB_AT[p.key]) &&
      !(p.key === 'netcafe' && lookupCapReached(state, now)),
  )
    .map((p) => ({ p, absent: lastVisitAt[p.key] === undefined ? NaN : now.getTime() - lastVisitAt[p.key] }))
    .filter((x) => Number.isFinite(x.absent) && x.absent >= 4 * 60 * 60_000)
    .sort((a, b) => b.absent - a.absent)
    .slice(0, 2)
  const fairReason = (item: { p: YardPlace; absent: number }): string => {
    const hours = Math.max(1, Math.floor(item.absent / 3_600_000))
    return `you have not been to ${item.p.name} for ${hours} hours`
  }
  const fairKeys = new Set(fairWalks.map((x) => x.p.key))
  const walkPlaces = YARD_PLACES.filter(
    (p) => p.key !== f.place && p.key !== lastWalkTo && !fairKeys.has(p.key) && whyWalkTo(p.key),
  )
  const walkChoices = [
    ...fairWalks.map((x) => ({
      p: x.p,
      line: `walk to ${x.p.name} (${x.p.line}). The reason: ${fairReason(x)}`,
      fairAbsentMs: x.absent,
    })),
    ...walkPlaces.map((p) => ({
      p,
      line: `walk to ${p.name} (${p.line}). The reason: ${whyWalkTo(p.key)}`,
      fairAbsentMs: undefined,
    })),
  ]
  // a tired day walks once or twice, and only to the nearest place
  const here = state.spot ?? { x: 0, z: 0 }
  const tired = (state.feelings?.energy ?? state.energy) < 0.3
  const near = (key: string): number => {
    const spot = SPOTS.find((p: Spot) => p.key === key) ?? SPOTS[0]
    return Math.hypot(spot.x - here.x, spot.z - here.z)
  }
  const allowedWalks = tired
    ? [...walkChoices].sort((a, b) => near(a.p.key) - near(b.p.key)).slice(0, 2)
    : walkChoices
  for (const w of allowedWalks) {
    const p = w.p
    can.push({
      name: 'walk',
      label: `walk to ${p.name}`,
      line: w.line,
      secs: 25,
      needsParam: true,
      param: p.key,
      ...(w.fairAbsentMs !== undefined ? { fairAbsentMs: w.fairAbsentMs } : {}),
    })
  }
  // The real thing in front of him comes first: a ripe plant to pick, a bare row
  // to seed, a dry row to water. These offers exist only when the act would
  // really change the world, so the top of the list is never a no-op.
  const realFirst = can.filter((o) => o.name === 'pick' || o.name === 'plant' || o.name === 'water')
  if (realFirst.length) {
    const rest = can.filter((o) => !realFirst.includes(o))
    can.length = 0
    can.push(...realFirst, ...rest)
  }
  // The road to a real change comes first in the list he reads. Fifteen equal
  // walks left the ripe pot at the house while he walked to the desk and the
  // board; the reason that is real now is the one at the top.
  const needFirst = can.filter(
    (o) => o.name === 'walk' && /ripe|dry|bare|thirsty|waiting for a seed/.test(String(o.line ?? '')),
  )
  if (needFirst.length) {
    const rest = can.filter((o) => !needFirst.includes(o))
    can.length = 0
    can.push(...needFirst, ...rest)
  }
  // A loud making want always has a way to the work. When nothing here makes a
  // real thing, the two nearest places where work is really done are on offer,
  // even if he walked there last and even if he is tired. This is the way out of
  // the staring day: the want pulls, and the yard puts the road in front of him.
  const madeHere = can.some((o) => REAL_WORK.has(o.name))
  if ((state.needs?.making ?? 0) >= 0.5 && !madeHere) {
    const workPlaces = YARD_PLACES.filter(
      (p) => p.key !== f.place && actsAtPlace(p.key).some((a) => REAL_WORK.has(a)),
    )
      .sort((a, b) => near(a.key) - near(b.key))
      .slice(0, 2)
    for (const p of workPlaces) {
      if (allowedWalks.some((w) => w.p.key === p.key)) continue
      const done = actsAtPlace(p.key).filter((a) => REAL_WORK.has(a)).join(', ')
      can.unshift({
        name: 'walk',
        label: `walk to ${p.name}`,
        line: `walk to ${p.name} (${p.line}). You have made nothing for a while and the work is there: ${done}`,
        secs: 25,
        needsParam: true,
        param: p.key,
      })
    }
    if (workPlaces.length) {
      for (let i = cannot.length - 1; i >= 0; i--) if (cannot[i].name === 'walk') cannot.splice(i, 1)
    }
  }
  if (!can.some((o) => o.name === 'walk'))
    cannot.push({
      name: 'walk',
      why: tired
        ? 'you are tired. Nothing out there is worth the walk right now, so stand where you are'
        : 'nowhere out there has a reason to go to it. Stand where you are, or think',
    })

  if (at('studio') || at('artstudio')) {
    if (paintPendingBlocks(state, now))
      cannot.push({
        name: 'paint',
        why: 'the picture on the easel is still waiting for the eyes. Do not start another painting yet',
      })
    else if (lastThing('paint'))
      cannot.push({ name: 'paint', why: 'you painted just now. One picture at a time, and never twice running' })
    else if (within(20, f.lastPaintAt))
      cannot.push({
        name: 'paint',
        why: 'you painted less than twenty minutes ago. The canvas is one thing you do, not the thing you do',
      })
    else
      can.push({
        name: 'paint',
        label: 'paint a picture',
        line: `paint one subject on the canvas. The subject can be anything: a thought from today, a dream, a wondering, a thing noticed on the map, a picture made up on purpose, your own thoughts, memories, what you saw or read, the sky, yourself, or a real yard thing (${SUBJECT_KEYS.join(', ')}). Say which in "subject" and the moment in "title"`,
        secs: 60,
        needsParam: true,
      })
    // A visit to the easel ends in a painting. Reading the last picture is only on
    // offer when the canvas cannot be painted now (it is wet, or too soon after
    // the last one), so a visit never turns into standing and looking.
    if (!f.painting && at('studio')) cannot.push({ name: 'examine', why: 'there is no finished picture to look at yet' })
    else if (lastThing('examine')) cannot.push({ name: 'examine', why: 'you have just read the note on it' })
    else
      can.push({
        name: 'examine',
        label: 'look at his last picture',
        line: `stand back from "${f.painting?.title ?? 'the picture'}" and read what it says to you`,
        secs: 25,
        needsParam: false,
      })
  } else {
    cannot.push({ name: 'paint', why: `the canvas is in the art studio, and you are at ${yardPlaceOf(f.place).name}` })
  }

  if (at('journal')) {
    if (journalHasBlockEntry(state, now.toISOString())) {
      cannot.push({ name: 'write', why: 'this part of the day already has its one journal line. Leave the pencil down until the next part' })
    } else {
      can.push({
        name: 'write',
        label: 'write in his journal',
        line: 'write one line in your journal, in "words", 12 to 40 words, only what you saw or did',
        secs: 40,
        needsParam: true,
      })
    }
    can.push({
      name: 'page',
      label: 'writing a new page',
      line: 'write a page of your own, "title" in 3 words and "words" of 40 to 90, in your own voice',
      secs: 60,
      needsParam: true,
    })
  } else if (at('journalnook')) {
    can.push({
      name: 'write',
      label: 'sit and write a diary line',
      line: 'sit on the stool at the writing desk and write one diary line in "words", 12 to 40 words, only what you saw or did; it stays at the desk for the next robot to read',
      secs: 40,
      needsParam: true,
    })
  } else {
    cannot.push({ name: 'write', why: 'the paper and the pencil are in the journaling place' })
    cannot.push({ name: 'page', why: 'a page is written in the journaling place' })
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

  // one open question at a time, put in his own words, so the answer is too
  const openAsk = f.openAsks[0] ?? null
  const lastAsk = f.askedAt
  if (openAsk)
    cannot.push({
      name: 'ask',
      why: `you have a question open with him: "${openAsk}". One at a time, until he answers`,
    })
  // An ask is rare. It may run once every several blocks, never every block, so
  // he does real things with his time and asks only when he really wants a thing.
  else if (within(ASK_EVERY_MINS, lastAsk))
    cannot.push({
      name: 'ask',
      why: `you asked him something less than ${ASK_EVERY_MINS} minutes ago. Do a real thing for a few blocks first`,
    })
  else
    can.push({
      name: 'ask',
      // The strip and the desk note show this, never the instruction to ask.
      // What he is really doing is writing one question down for the person.
      label: 'writing one question for the person',
      line: `ask Corbin for one thing you really want that is not in your world yet, in ONE plain open question, 20 words or fewer, ending with a question mark, starting with how, what, why, where, which, who or when. Tie it to what you are doing right now (${(state.activity || 'standing in the yard').replace(/\s+/g, ' ').trim()} at ${f.place}): ask for a tool, a change, a new activity or a thing in your world that would really help with that. It can be a change to your code, a better way to talk with him, or a thing in your world. Never a riddle and nothing about meaning. "words": what you want, 12 words or fewer. "kind": thing or change. "question": the question itself, in your own words`,
      secs: 20,
      needsParam: true,
    })

  if (at('seat') || at('house') || at('streetbench') || at('porch') || at('parkbench') || at('bench'))
    can.push({ name: 'sit', label: at('bench') ? 'sit on the bench' : 'sit down', line: at('bench') ? 'sit on the bench facing the street and stay still for a while' : 'sit where you are and stay still for a while', secs: 50, needsParam: false })
  else cannot.push({ name: 'sit', why: 'there is nothing to sit on here' })

  // ---- real work at the places, his own choice with no words needed -------
  if (at('garden')) {
    can.push({ name: 'weed', label: 'weeding the garden bed', line: 'pull the weeds out of the dark soil of the garden bed by hand', secs: 45, needsParam: false })
    can.push({ name: 'rake', label: 'raking the garden bed', line: 'rake the garden bed smooth around the rows', secs: 45, needsParam: false })
    can.push({ name: 'stack', label: 'stacking wood by the garden', line: 'carry wood and stack it neat by the garden', secs: 50, needsParam: false })
    can.push({ name: 'examine', label: 'looking at the garden bed', line: 'look at the garden bed and its rows, and see how each one stands', secs: 25, needsParam: false })
  }
  if (at('house') || at('porch')) {
    can.push({ name: 'porch', label: 'sitting on the porch', line: 'go sit on the porch of the house and rest for a while', secs: 60, needsParam: false })
    can.push({ name: 'examine', label: 'looking at the porch', line: 'look at the porch and the yard beyond it', secs: 25, needsParam: false })
    can.push({ name: 'tidy', label: 'tidying the porch', line: 'sweep the porch clear and set the mat straight', secs: 30, needsParam: false })
  }
  if (at('parkbench')) {
    can.push({ name: 'examine', label: 'looking at the park bench', line: 'look at the park bench under the tree and the pond it faces', secs: 25, needsParam: false })
  }
  if (at('studio'))
    can.push({ name: 'tidy', label: 'tidying the brushes', line: 'set the brushes in order by the canvas', secs: 30, needsParam: false })
  if (at('artstudio'))
    can.push({ name: 'tidy', label: 'tidying the paint', line: 'wipe the paint pots and set them in a row by the easel', secs: 30, needsParam: false })
  if (at('journalnook')) {
    can.push({ name: 'examine', label: 'looking at the writing desk', line: 'look at the writing desk, the stool, the lamp and the small sign', secs: 25, needsParam: false })
    can.push({ name: 'tidy', label: 'squaring the paper', line: 'square the paper and lay the pencil straight beside the lamp', secs: 30, needsParam: false })
    can.push({ name: 'readentries', label: 'reading the old entries left here', line: 'read the old diary lines other robots left at this desk before', secs: 25, needsParam: false })
  }
  if (at('bench')) {
    can.push({ name: 'watchstreet', label: 'watching the street from the bench', line: 'sit on the bench and watch the new street, and keep an honest thought of what you see', secs: 45, needsParam: false })
    can.push({ name: 'examine', label: 'looking at the bench and the street', line: 'look at the bench, the small tree beside it and the street it faces', secs: 25, needsParam: false })
  }
  if (at('streetbench')) {
    can.push({ name: 'examine', label: 'looking at the bench', line: 'look at the street bench and the row it faces', secs: 25, needsParam: false })
    can.push({ name: 'stack', label: 'stacking wood by the street', line: 'carry wood and stack it neat by the street', secs: 50, needsParam: false })
  }
  if (at('sandbox')) {
    can.push({ name: 'examine', label: 'looking at the statue', line: 'look at the stone in the sand and see where it stands', secs: 25, needsParam: false })
    const sand = sandboxOf(state)
    if (!sand.holes.length && !sand.piles.length)
      cannot.push({ name: 'smoothsand', why: 'the sand is already flat, with no holes or mounds to smooth' })
  }
  if (at('pond') || at('reeds') || at('seat'))
    can.push({ name: 'lakeside', label: 'thinking by the water', line: 'relax by the water and think over one real thing', secs: 60, needsParam: false })
  if (at('studio') && f.painting)
    can.push({ name: 'line', label: 'adding a line to the picture', line: 'add one more line to the picture on the canvas in the studio', secs: 40, needsParam: false })

  // ---- the yard itself, which is not a workstation --------------------

  // one lap of the whole yard, every place in order, as one long walk
  can.push({
    name: 'lap',
    label: 'walk one lap of the yard',
    line: `walk one lap of the whole yard, in order: ${LAP_ROUTE.map((k) => labelOf(k)).join(', then ')}. One long walk, about ${Math.round(
      lapSecs() / 60,
    )} minutes, and you end at the house`,
    secs: lapSecs(),
    needsParam: false,
  })

  // something he noticed: he goes to where it really is and stands in front of it
  const noticed = f.things.filter((t) => t.kind !== 'sky' && t.kind !== 'light')
  if (noticed.length)
    can.push({
      name: 'follow',
      label: 'follow something you noticed',
      line: `go to where one thing you can see really is, in "at": ${noticed
        .slice(0, 4)
        .map((t) => t.name)
        .join(', ')}`,
      secs: 40,
      needsParam: true,
    })
  else cannot.push({ name: 'follow', why: 'nothing is close enough to follow' })

  // The yard is the person's to change now, by code. He is not offered a move,
  // an addition, a removal or a repaint of his own: the place stays as it is.

  // the pots he built, and what is really in them
  const pots = builtOf(state).filter((w) => buildOf(w.build)?.key === 'pot')
  if (pots.length) {
    const potAt = builtPlaceOf(pots[0]) as YardPlaceKey
    // A check of a ripe pot changes nothing, and Corbin saw it done instead of the
    // pick. When the plant is ripe the real act is the pick, so the check is not
    // offered at all.
    const ripePot = pots.find((w) => (w.pot?.growth ?? 0) >= 0.9 && !w.pot?.dead)
    const seedWord = String(ripePot?.pot?.seed ?? 'plant').replace(/^the /, '')
    if (at(potAt) && ripePot)
      cannot.push({ name: 'pots', why: `the ${seedWord} in the pot is ripe. Pick it, and the pot is bare soil again` })
    else if (at(potAt))
      can.push({
        name: 'pots',
        label: 'check the pots',
        line: 'look in the pots you built and see how each plant is really doing',
        secs: 25,
        needsParam: false,
      })
    else cannot.push({ name: 'pots', why: `the pots are at ${yardPlaceOf(potAt).name}` })
  }

  // the garden bed: real ground with two named rows. A bare row takes a seed, a
  // dry row takes a can, and a ripe row is picked and left bare. An act that
  // would change nothing is never offered, so the day has no empty watering in it.
  if (at('garden')) {
    const beds = bedsOf(state)
    const bare = beds.find((b) => !b.seed)
    const ripe = beds.find(bedRipe)
    const dry = beds.filter((b) => b.seed && dryBedHours(b, new Date()) >= 6)[0]
    const growing = beds.find(
      (b) => b.seed && !bedRipe(b) && dryBedHours(b, new Date()) <= BED_THIRST_HOURS &&
        !(b.lastTendedAt && within(60, b.lastTendedAt)),
    )
    const lines = beds.map((b) => bedLine(b, new Date())).join(' ')
    if (bare)
      can.push({
        name: 'plant',
        label: `planting a seed in ${bare.name}`,
        line: `${bare.name} is bare soil. Put one seed in it, in \"seed\": what it is, four words or fewer, and \"where\": ${bare.name}`,
        secs: 50,
        needsParam: true,
        param: bare.name,
      })
    else cannot.push({ name: 'plant', why: `both rows are planted. ${lines}` })
    if (dry)
      can.push({
        name: 'water',
        label: `watering ${dry.name}`,
        line: `${bedLine(dry, new Date())} Water that row until the can is empty, in \"where\": ${dry.name}`,
        secs: 40,
        needsParam: true,
        param: dry.name,
      })
    else cannot.push({ name: 'water', why: `no row in the garden bed is dry. ${lines}` })
    if (ripe)
      can.push({
        name: 'pick',
        label: `picking ${ripe.seed} from ${ripe.name}`,
        line: `${bedLine(ripe, new Date())} Take it off, in \"where\": ${ripe.name}. The row is left bare and ready for the next seed`,
        secs: 40,
        needsParam: true,
        param: ripe.name,
      })
    else cannot.push({ name: 'pick', why: `nothing in the garden bed is ripe yet. ${lines}` })
    if (growing)
      can.push({
        name: 'tend',
        label: `tending ${growing.name}`,
        line: `${bedLine(growing, new Date())} Loosen the soil around it and set the plant steady, in \"where\": ${growing.name}`,
        secs: 35,
        needsParam: false,
        param: growing.name,
      })
    else cannot.push({ name: 'tend', why: `no growing row needs tending right now. ${lines}` })
  } else {
    cannot.push({ name: 'plant', why: 'the garden bed is across the yard, and you are not there' })
    cannot.push({ name: 'tend', why: 'the garden bed is across the yard, and you are not there' })
  }

  // the statue in the sand. He names the thing himself, from his own memory,
  // likes and thoughts, and the reason in his own words: this offer never
  // suggests a subject. One act is one step of the work, and the other acts are
  // not held back while the stone is unfinished.
  const statue = statueOf(state)
  if (at('sandbox')) {
    if (statue && statue.stage >= STATUE_STAGES && !statueReadyForNew(statue, now))
      cannot.push({
        name: 'sculpt',
        why: `the statue of ${statue.subject} is finished. It stands in the sand and does not need another hand`,
      })
    else if (!statue || (statue.stage >= STATUE_STAGES && statueReadyForNew(statue, now)))
      can.push({
        name: 'sculpt',
        label: statue ? 'beginning a new statue in the sand' : 'beginning a statue in the sand',
        line: 'begin a statue in the sand: "subject" is the one thing you choose to honour, in your own words, taken from what you really remember, like or have thought about. "because" is why you chose it, in your own words, one sentence. Nothing is suggested to you and nothing is filled in for you: with no words of your own there is no statue',
        secs: 40,
        needsParam: true,
      })
    else
      can.push({
        name: 'sculpt',
        label: `working on the statue of ${statue.subject}`,
        line: `go on with the statue of ${statue.subject}, step ${statue.stage} of ${STATUE_STAGES}: ${statueWords(statue.stage)}. One act works one step. Put the subject in \"subject": ${statue.subject}`,
        secs: 40,
        needsParam: true,
        param: statue.subject,
      })
  } else
    cannot.push({ name: 'sculpt', why: 'the statue stands in the sand, and you are not there' })

  // ---- his own yard, which is his to change ------------------------------
  //
  // Corbin's sixth item: the yard is his. Each of these is one real change he
  // chooses, with his own reason in "why", and it is kept in its own file. They
  // are offered beside his other acts, so a build never takes the place of a
  // painting, a note, a turn of thought or the stone.
  const words = (kind: ChangeKind): string => CATALOGUE[kind].map((e) => `${e.key} (${e.name})`).join(', ')
  // The open ground is where the yard is built, dug and sown. These changes are
  // gated to the middle: an ungated build or dig at any place let a word-less
  // pick reach the model and fail with no reason.
  if (at('middle')) {
    can.push({
      name: 'build',
      label: 'building something in the yard',
      line: `build one thing here, in "what": ${words('build')}. "why" is why you want it, in your own words, two words or more`,
      secs: 90,
      needsParam: true,
    })
    can.push({
      name: 'dig',
      label: 'working the ground',
      line: `work the ground here, in "what": ${words('work')}. "why" is why, in your own words`,
      secs: 60,
      needsParam: true,
    })
    can.push({
      name: 'sow',
      label: 'planting a seed in the ground',
      line: 'put one seed in the ground, in "seed": what it is, four words or fewer, and "why": why here, in your own words',
      secs: 50,
      needsParam: true,
    })
  } else {
    cannot.push({ name: 'build', why: 'building is done on the open ground in the middle of the yard' })
    cannot.push({ name: 'dig', why: 'digging is done on the open ground in the middle of the yard' })
    cannot.push({ name: 'sow', why: 'sowing is done on the open ground in the middle of the yard' })
  }
  const mendWhy = changeReasonOf(state, 'mend', now)
  const mendWhat = changeWhatOf(state, 'mend', view.soul)
  if (!at('house')) cannot.push({ name: 'mend', why: 'the house is the thing you can mend, and you are not at the house' })
  else if (!mendWhy || !mendWhat)
    cannot.push({ name: 'mend', why: mendWhat ? 'you have no real reason to mend the house just now. Choose another act' : 'there is nothing here that you can mend' })
  else
    can.push({
      name: 'mend',
      label: 'mending what is worn',
      line: `mend one thing here, in "what": ${words('repair')}. "why" is why, in your own words. Your own real reason now: "${mendWhy}"`,
      secs: 60,
      needsParam: true,
    })
  const movable = f.things.filter((t) => /stone|stump|pot|bench/i.test(t.name))
  const shiftWhy = changeReasonOf(state, 'shift', now)
  const shiftWhat = changeWhatOf(state, 'shift', view.soul)
  if (!movable.length) cannot.push({ name: 'shift', why: 'there is nothing close enough to carry' })
  else if (!shiftWhy || !shiftWhat)
    cannot.push({ name: 'shift', why: shiftWhat ? 'you have no real reason to move something just now. Choose another act' : 'there is nothing here that you can carry' })
  else
    can.push({
      name: 'shift',
      label: 'moving something to a new place',
      line: `carry one thing that is here to a new place, in "what": ${movable
        .slice(0, 4)
        .map((t) => t.name)
        .join(', ')}. "why" is why, in your own words. Your own real reason now: "${shiftWhy}"`,
      secs: 50,
      needsParam: true,
    })

  // one request of his own, in his own words; it waits for Corbin, never self-answered
  const live = waitingRequest(state)
  if (live)
    cannot.push({
      name: 'request',
      why: `one request of yours is still waiting for Corbin: "${clip(live.text, 8)}". Wait for his answer before you ask again`,
    })
  else if (within(REQUEST_EVERY_MINS, lastRequestAt(state)))
    cannot.push({
      name: 'request',
      why: `you asked your yard for something less than ${REQUEST_EVERY_MINS} minutes ago. One at a time`,
    })
  else
    can.push({
      name: 'request',
      label: 'asking his yard for one thing',
      line: 'ask your world for one small real thing you really want in your yard, in your own words, eighteen words or fewer: a thing you can stand next to, a change to the yard, or something you need there. Put the request itself in "text". No question mark, and nothing asked of the person. Choose this when you have a real want for your yard',
      secs: 20,
      needsParam: true,
    })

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
    if (b.pot && !b.pot.dead) {
      if (wetOf(b.pot.lastWateredAt, new Date()) > 0.9)
        cannot.push({ name: 'water', why: 'the seed pot was watered a moment ago and the soil is still dark. It does not need another can yet' })
      else
        can.push({
          name: 'water',
          label: 'water the seed pot',
          line: `water the seed pot until the can is empty, in \"what\": ${what}`,
          secs: 20,
          needsParam: true,
          param: b.pot.name ?? 'the bean',
        })
      if (b.pot.growth >= 0.9)
        can.push({
          name: 'pick',
          label: 'picking what is ripe in the seed pot',
          line: `the seed pot holds ${b.pot.seed}, ripe. Take it off in \"what\": ${b.pot.seed}. The pot is left empty soil, ready for a seed`,
          secs: 30,
          needsParam: false,
        })
      else cannot.push({ name: 'pick', why: `nothing in the seed pot is ripe yet: ${b.pot.seed} is ${Math.round(b.pot.growth * 100)} of 100 grown` })
    }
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

  // ---- the wider set of small acts --------------------------------------
  // Corbin's words: three places and four acts, over and over. Each of these is
  // real, each changes something a person can see or read later, and each is
  // only on offer when it can really happen here.
  const journal = ((state as unknown as { journal?: { at: string; text: string; struck?: boolean }[] }).journal ?? [])
  const board = ((state as unknown as { board?: { at: string; text: string }[] }).board ?? [])
  const carried = (state as unknown as { carrying?: { what: string } | null }).carrying ?? null
  const crayons = (state as unknown as { crayons?: { at?: string; times?: number } }).crayons
  const potWish = builtOf(state).find((w) => buildOf(w.build)?.key === 'pot')
  const potLive = potWish?.pot && !potWish.pot.dead ? potWish.pot : null
  const stone = statueOf(state)
  const add = (name: ActionName, label: string, line: string, secs: number): void => {
    can.push({ name, label, line, secs, needsParam: false })
  }

  if (at('easel')) {
    const picture = [...(((state as unknown as { made?: { kind: string; title?: string; at: string }[] }).made ?? []))].reverse().find((m) => m.kind === 'painting')
    if (picture) add('turn', 'turn the picture round', `turn "${picture.title}" round to face you, the right way up`, 20)
    else cannot.push({ name: 'turn', why: 'there is no picture on the easel to turn' })
    if (crayons?.at && Date.now() - Date.parse(crayons.at) < 3_600_000)
      cannot.push({ name: 'tidy', why: 'the crayons are already in order. You tidied them less than an hour ago' })
    else add('tidy', 'put the crayons in order', 'put the crayons in the tray in order, dark to light', 30)
  } else {
    cannot.push({ name: 'turn', why: 'the picture is on the easel' })
    cannot.push({ name: 'tidy', why: 'the crayons are at the easel' })
  }

  if (at('journal')) {
    can.push({ name: 'examine', label: 'looking at the notebook', line: 'look at the notebook and read what the last page holds', secs: 25, needsParam: false })
    can.push({ name: 'tidy', label: 'squaring the notebook', line: 'square the notebook and lay the pencil straight beside it', secs: 30, needsParam: false })
    if (journal.length >= 3) add('readback', 'read an older note back', 'read back a note you wrote days ago, out loud to yourself', 40)
    else cannot.push({ name: 'readback', why: 'there are not enough notes yet to read an older one back' })
    if (journal.some((j) => !j.struck)) add('strike', 'cross a line out', 'draw one line through the last note you wrote, and leave it there', 25)
    else cannot.push({ name: 'strike', why: 'there is no line in your notes to cross out' })
    add('insert', 'start a new page', 'slide a new insert into the notebook and rule one line at the top', 35)
  } else {
    cannot.push({ name: 'readback', why: 'your notes are in the journaling place' })
    cannot.push({ name: 'strike', why: 'your notes are in the journaling place' })
    cannot.push({ name: 'insert', why: 'the notebook is in the journaling place' })
  }

  const potHere = potWish && f.place === 'greenhouse'
  if (potHere && potLive) {
    const hours = potLive.lastPrunedAt ? (Date.now() - Date.parse(potLive.lastPrunedAt)) / 3_600_000 : 99
    if (hours < 8) cannot.push({ name: 'prune', why: 'you pruned it less than eight hours ago. It needs to grow back first' })
    else add('prune', 'prune the plant', `pinch the dry leaves off ${potLive.seed}`, 35)
  } else cannot.push({ name: 'prune', why: 'the plant is in its pot in the greenhouse, and you are not there' })
  cannot.push({ name: 'potmove', why: 'the pot stays in the greenhouse where it grows' })

  if (carried) add('carry', 'set down what you carry', `set down ${carried.what} where you stand`, 15)
  else add('pickup', 'pick something up', 'pick up one real thing within reach and hold it', 20)

  if (at('sandbox') && stone && statueMayScrape(stone, now)) add('scrape', 'scrape the stone', 'scrape the chisel along the side of the stone, a small mark that stays', 40)
  else if (at('sandbox') && stone) cannot.push({ name: 'scrape', why: 'you scraped the stone less than six hours ago. Leave the marks to settle' })
  else if (stone) cannot.push({ name: 'scrape', why: 'the stone is in the sandbox' })
  else cannot.push({ name: 'scrape', why: 'there is no stone in the sandbox yet' })

  if (at('board')) {
    if (board.length) add('readboard', 'read the board', 'read the lines you pinned yourself, newest first', 30)
    else cannot.push({ name: 'readboard', why: 'the board is empty' })
    if (board.length >= 2) add('unpin', 'take a line down', 'take the newest line off the board and hold it', 20)
    else cannot.push({ name: 'unpin', why: 'there is one line on the board. Leave it there' })
  } else {
    cannot.push({ name: 'readboard', why: 'the board is across the yard' })
    cannot.push({ name: 'unpin', why: 'the board is across the yard' })
  }

  if (f.hour >= 6 && f.hour <= 20) add('sun', 'stand in the sun', 'stand still in the sun until the cold goes out of my hands', 45)
  else cannot.push({ name: 'sun', why: 'the sun is down' })
  add('sky', 'look at the sky', 'look up at the sky and say what it is', 25)
  // he may simply stand, and he may just think. A quiet day of mostly thinking is
  // correct, so these are offered first when he is low or thoughtful.
  add('stand', 'stand where you are', 'stand still where you are and do nothing at all', 30)
  const openWonderCount = openWonders(state).length
  const freshWonder = openWonderCount < WONDER_MAX_OPEN ? freshWonderChoice(state, view.soul, f.place, now) : null
  const canWonder = Boolean(freshWonder)
  if (thoughtful(state)) {
    add('ponder', 'stand and think', 'stand still and turn over one real thing, with nothing to show for it', 45)
    if (canWonder) add('wonder', 'wonder about something', 'wonder about one real thing from the last day with ONE plain curious question, one sentence ending with ?, answerable by Corbin or a test you could run; joined to something real from the last day (your bean, the sandbox, a painting judged bad, the edge of the map, Corbin not answering); never a bare place-only question, never I want to know more about, never a feathered animal, never a question asked in the last 14 days; params: {"what":"the thing","question":"one plain question in your own words ending with ?"}. Never "what is the <thing>?" and then try something about it', 40)
    else cannot.push({ name: 'wonder', why: openWonderCount >= WONDER_MAX_OPEN ? 'two wonderings are already open. Try something about one of them first' : 'there is nothing fresh to wonder about just now. Look, ponder or rest instead' })
  } else {
    add('ponder', 'stand and think', 'stand still and turn over one real thing, with nothing to show for it', 45)
    if (canWonder) add('wonder', 'wonder about something', 'wonder about one real thing from the last day with ONE plain curious question, one sentence ending with ?, answerable by Corbin or a test you could run; joined to something real from the last day (your bean, the sandbox, a painting judged bad, the edge of the map, Corbin not answering); never a bare place-only question, never I want to know more about, never a feathered animal, never a question asked in the last 14 days; params: {"what":"the thing","question":"one plain question in your own words ending with ?"}. Never "what is the <thing>?" and then try something about it', 40)
    else cannot.push({ name: 'wonder', why: openWonderCount >= WONDER_MAX_OPEN ? 'two wonderings are already open. Try something about one of them first' : 'there is nothing fresh to wonder about just now. Look, ponder or rest instead' })
  }
  const piled = (state.thoughtLog ?? []).filter((t) => Date.now() - Date.parse(t.at) < 3_600_000).length
  if (piled >= 6) add('roost', 'go up to the roost', `go up to the roost with your back to the wall and let ${piled} thoughts thin out`, 60)
  else cannot.push({ name: 'roost', why: 'your thoughts are not piled up. You do not need the roost yet' })

  // ---- the shape of what he has really done -----------------------------
  // Corbin read a block of "sit down; check the pots" nine times. Three rules end
  // that: no act comes back inside his last five, no pair takes turns twice, and
  // the time goes on work rather than on sitting and looking. A rule never
  // empties the list: when an act is the only thing left, it stays.
  const acts = realActs(state)
  // behind on real work, by his record or by a want that has gone loud. The want
  // is the one that says "I have made nothing and it is nagging me", and it is
  // what pulls a staring day back to the easel.
  const loudWant = (state.needs?.making ?? 0) >= 0.5
  const behind = needsMaking(acts) || loudWant
  const makesNow = (o: Offer): boolean => MAKING.has(o.name) || (o.name === 'walk' && isWorkPlace(o.param ?? ''))
  const mood = heldMoodOf(state)
  // the list before any rule takes one off, so a still act can always be put back
  const shapeStart = [...can]
  const refuseByRhythm = (o: Offer): void => {
    if (o.name === 'obey' || o.name === 'request' || TIDY_ACTION_SET.has(String(o.name))) return
    // the two loop rules: never the same kind in the same place twice running, and
    // never three of one kind in a row
    const loop = loopReason(acts, o.name, o.name === 'walk' ? (o.param ?? '') : f.place)
    const why = loop ?? refuseReason(acts, o.name, o.param ?? '', can.length === 1)
    if (!why) return
    const at = can.indexOf(o)
    if (at >= 0 && can.length > 1) {
      can.splice(at, 1)
      cannot.push({ name: o.name, why })
    }
  }
  for (const o of [...can]) refuseByRhythm(o)

  // what his numbers do not want is taken off the list, not just put last: a tired
  // day must not offer thirteen walks. One act of every kind always stays, so the
  // list can never empty and he is never left with nothing.
  const unwanted = new Set([...feeling.avoid, ...mood.avoid])
  const wantedNow = new Set([...feeling.prefer, ...mood.lean])
  // the list never falls below five things to do: a tired day is quieter, not empty
  const floor = Math.max(5, Math.min(8, can.length))
  if (unwanted.size && can.length > floor) {
    for (const o of [...can]) {
      if (can.length <= floor) break
      if (o.name === 'obey' || TIDY_ACTION_SET.has(String(o.name)) || !unwanted.has(o.name) || wantedNow.has(o.name)) continue
      // a loud making want is never taken off the list: this is the line the
      // staring day needed, because a tired man's numbers do not want the walk
      // to the easel and so he never arrived at it again
      if (loudWant && makesNow(o)) continue
      const at = can.indexOf(o)
      if (at < 0) continue
      can.splice(at, 1)
      cannot.push({ name: o.name, why: 'your numbers do not want that now. It is not the day for it' })
    }
  }

  // behind on real work: making something comes first, and a walk that goes to a
  // work place is the way to get there. A lap or a sit never takes the place of
  // the thing he is behind on.
  // Behind on real work means the walks and the filler go first - never the quiet
  // acts. Corbin's words: a quiet day of mostly thinking is correct. His still
  // things and his thinking stay on the list whatever his record says.
  const STILL = new Set<string>([
    'ponder',
    'wonder',
    'stand',
    'sit',
    'sky',
    'roost',
    'look',
    'readback',
    'readboard',
    'think',
    'ask',
  ])
  if (behind && can.length > 1) {
    for (const o of [...can]) {
      // a ripe plant to pick, a row to seed, a dry row to water: that is real work
      // too, and Corbin's tenth rule made it the work of the day. It never counts
      // as the filler a loud want takes off the list.
      if (o.name === 'obey' || o.name === 'request' || MAKING.has(o.name) || STILL.has(o.name)) continue
      if (['pick', 'plant', 'water', 'sculpt', 'weed', 'rake', 'stack', 'porch', 'lakeside'].includes(o.name)) continue
      if (LANDMARK_JOB_NAMES.has(o.name)) continue
      // a walk is how he reaches anything at all: it is never the filler that a
      // loud making want takes off the list, or the yard places close to him
      if (o.name === 'walk') continue
      const at = can.indexOf(o)
      if (at < 0) continue
      if (can.length <= 3) break
      can.splice(at, 1)
      cannot.push({ name: o.name, why: 'you are behind on real work. Make something first' })
    }
  }

  // A block needs one act it can do without a word from the model. The rules
  // above can take every still act off the list - he just stood, just wondered,
  // just looked - and then the yard closes the block on one act and says it has
  // nothing to do. Corbin saw ten blocks do that in twenty seconds. A still act
  // is always possible where he stands, so one of them always stays on the list,.
  const QUIET_OK = new Set<string>(['stand', 'ponder', 'wonder', 'sky', 'sit', 'roost'])
  const quietOk = (o: Offer): boolean => !o.needsParam && QUIET_OK.has(o.name)
  const lastDo = acts[acts.length - 1]?.action ?? ''
  const back = shapeStart.filter(quietOk).sort((a, b) => Number(a.name === lastDo) - Number(b.name === lastDo))
  // two still acts, so a still block is not the same single act again and again
  while (can.filter(quietOk).length < 2 && back.length) {
    const next = back.find((o) => !can.some((h) => h.name === o.name))
    if (!next) break
    can.push(next)
    for (let i = cannot.length - 1; i >= 0; i--) if (cannot[i].name === next.name) cannot.splice(i, 1)
  }

  // a place that already holds too much of his time is walked to last, not first
  const heavy = (o: Offer): boolean => o.name === 'walk' && placeHeavy(acts, o.param ?? '')

  // what he has never done comes first in the list, so a new thing is the one
  // his eye falls on. The count is his own record, never a guess.
  const count = (name: string): number => f.tries.filter((t) => t === name).length
  // what the mood leans towards comes first, what it does not want goes last, and
  // a thing he has never done still comes before a thing he has done often
  const lean = (o: Offer): number => {
    // an open wondering comes first: its try is the next real act there
    if (openW && f.place === openPlace && isTryAct(o.name)) return -1
    if (openW && o.name === 'walk' && openPlace && o.param === openPlace) return -1
    // a repeated wonder comes first: that is how a ponder ends in something
    if (wonder?.acts.includes(o.name as ActionName)) return 0
    if (o.name === 'walk' && wonder?.place && o.param === wonder.place) return 0
    if (feeling.avoid.includes(o.name) || mood.avoid.includes(o.name)) return 3
    if (feeling.prefer.includes(o.name) || mood.lean.includes(o.name)) return 0
    // a loud making want comes first: the making acts and the walk that reaches
    // them. Ranking only, so the list order still moves with his own record.
    if (loudWant && makesNow(o)) return -1
    return 1
  }
  // ---- one table of the real jobs at his place -------------------------
  // Each place offers its own jobs, from this table, whatever else the yard
  // sections did. A job is offered only when its handler can run there.
  const mine = PLACE_JOBS[f.place] ?? []
  for (const j of mine) {
    // the computer allows at most three lookups in any rolling hour
    if (j.name === 'lookup') {
      if (lookupCapReached(state, now)) {
        cannot.push({ name: 'lookup', why: LOOKUP_CAP_WHY })
        continue
      }
      const idea = lookupIdeaOf(state, now)
      if (!idea) {
        cannot.push({ name: 'lookup', why: 'there is nothing real to look up yet. Look, ponder or wonder here instead' })
        continue
      }
      can.push({
        name: 'lookup',
        label: j.label,
        line: `sit at the computer and look up one thing from your own words: "${idea.source}". Type "${idea.query}" in "query", or a web address or a few words. One read-only page from Wikipedia or DuckDuckGo is read, a few plain lines are kept, and you learn one real line from it`,
        secs: j.secs,
        needsParam: true,
      })
      continue
    }
    if (j.name === 'write') continue
    // a thing that is not there is not offered: paint after paint, water on a
    // wet row, sculpt on a finished statue
    if (['paint', 'water', 'sculpt', 'pick', 'plant', 'tend', 'stack', 'weed', 'rake', 'smoothsand'].includes(j.name) && cannot.some((c) => c.name === j.name)) continue
    // nothing to pick or stack: not offered
    if (j.name === 'pick') {
      const potNow = builtOf(state).find((w) => w.build === 'pot' && w.pot && !w.pot.dead)?.pot
      const potRipe = Boolean(potNow && potNow.growth >= 0.9)
      const rowRipe = typeof bedRipe === 'function' && typeof bedsOf === 'function' && bedsOf(state).some((b) => bedRipe(b))
      if (f.place === 'garden' ? !rowRipe : f.place === 'greenhouse' ? !potRipe : true) continue
    }
    if (j.name === 'stack' && Number((((state.world ?? {}) as unknown as Record<string, unknown>).wood ?? 0)) < 1) continue
    if (j.name === 'paint' && (lastThing('paint') || (f.lastPaintAt && within(20, f.lastPaintAt)))) continue
    if (j.name === 'examine' && at('studio') && !f.painting) continue
    if (j.name === 'readback' && !((state.journal ?? []).length >= 3)) continue
    if (j.name === 'line' && !f.painting) continue
    if (!can.some((o) => o.name === j.name && !o.needsParam)) {
      // acts that need words: the model may pick them and give the words; the
      // yard's own no-word pool never does
      // paint and write take their words from his own record (loop fills them), so
      // the yard's pool may pick them; page, plant and sculpt still need his words
      const wordJob = ['page', 'plant', 'sculpt', 'lookup'].includes(j.name)
      can.push({ name: j.name, label: j.label, line: j.line, secs: j.secs, needsParam: wordJob } as Offer)
    }
  }

  // A chore done twice today stops being fresh: it is not offered again and the
  // plain reason is kept in cannot. Creative and inner acts stay on the list.
  for (let i = can.length - 1; i >= 0; i--) {
    const name = String(can[i].name)
    if (!CHORE_ACTIONS.has(name) || !choreDoneTwiceToday(state, name, now)) continue
    can.splice(i, 1)
  }
  for (const name of CHORE_ACTIONS) {
    if (!choreDoneTwiceToday(state, name, now)) continue
    if (!cannot.some((c) => c.name === name && c.why === CHORE_COOLDOWN_WHY)) {
      for (let i = cannot.length - 1; i >= 0; i--) if (cannot[i].name === name) cannot.splice(i, 1)
      cannot.push({ name: name as ActionName, why: CHORE_COOLDOWN_WHY })
    }
  }

  // Ask/ponder/think/wonder must not outnumber the real work acts he did today.
  const balance = dayBalance(state)
  if (balance.capped) {
    for (let i = can.length - 1; i >= 0; i--) {
      const name = can[i].name
      if (!['ask', 'ponder', 'think', 'wonder'].includes(name)) continue
      if (can.length <= 1) break
      cannot.push({ name, why: 'you have thought as much as you have worked today. Do a real thing first' })
      can.splice(i, 1)
    }
  }

  // A stalled act is taken off the list for half an hour: two empty ponders on
  // the same thing, two refusals for the same reason, or a refusal for having
  // no reason of his own. It is named in cannot so the next decision sees why.
  for (let i = can.length - 1; i >= 0; i--) {
    const o = can[i]
    const where = o.name === 'walk' ? String(o.param ?? f.place) : f.place
    const block = stallOf(state, o.name, where, now)
    if (!block) continue
    if (!cannot.some((c) => c.name === o.name && c.why === block.why)) cannot.push({ name: o.name, why: block.why })
    can.splice(i, 1)
  }

  // An act the world would refuse now is not offered: a repeat blocked by the
  // six-hour wonder guard, or a keepsake that is already hanging there. The real
  // reason goes on cannot so the model reads it and does not pick it.
  for (let i = can.length - 1; i >= 0; i--) {
    const o = can[i]
    if (o.name === 'walk' || o.name === 'obey') continue
    const block = tryBlockedAt(state, f.place, String(o.name), now) || hungBlockAt(state, String(o.name))
    if (!block) continue
    can.splice(i, 1)
    if (!cannot.some((c) => c.name === o.name && c.why === block)) cannot.push({ name: o.name, why: block })
  }

  // Creative and inner acts lead at the places that hold them. A chore may be
  // offered there, but it never sits above a fresh subject or a quiet thought.
  const LEAD_AT: Record<string, Set<string>> = {
    studio: new Set(['paint', 'examine', 'line']),
    artstudio: new Set(['paint', 'examine']),
    journal: new Set(['write', 'readback', 'page']),
    journalnook: new Set(['write', 'readentries']),
    bench: new Set(['sit', 'ponder', 'watchstreet']),
    netcafe: new Set(['lookup']),
    parkbench: new Set(['ponder', 'sit', 'look', 'sky', 'wonder']),
    seat: new Set(['ponder', 'sit', 'look', 'sky', 'wonder']),
    porch: new Set(['ponder', 'sit', 'look', 'sky', 'wonder']),
    house: new Set(['ponder', 'sit', 'look', 'sky', 'wonder']),
    sandbox: new Set(['ponder', 'sit', 'look', 'sky', 'wonder']),
    streetbench: new Set(['ponder', 'sit', 'look', 'sky', 'wonder']),
  }
  const lead = (o: Offer): number => (LEAD_AT[f.place]?.has(String(o.name)) ? 0 : 1)
  const fairFirst = (o: Offer): number => (o.name === 'walk' && typeof o.fairAbsentMs === 'number' ? 0 : 1)
  const fairAge = (o: Offer): number => (o.name === 'walk' && typeof o.fairAbsentMs === 'number' ? o.fairAbsentMs : 0)
  const pressing = isHighMakingNeed(state)
  const quietStep = new Set(['walk', 'examine', 'stand', 'sit', 'like', 'ponder', 'wonder', 'look', 'sky', 'think', 'roost'])
  const needRank = (o: Offer): number => {
    if (!pressing) return 0
    if (isRealChangeAct(o.name)) return 0
    if (o.name === 'walk' && o.param && actsAtPlace(o.param).some((a) => isRealChangeAct(a))) return 1
    return quietStep.has(String(o.name)) ? 3 : 2
  }
  const walkSpread = (a: Offer, b: Offer): number => {
    if (!pressing || a.name !== 'walk' || b.name !== 'walk' || !a.param || !b.param) return 0
    return comparePlaceSpread(state, String(a.param), String(b.param))
  }
  const ordered = can.map((o, i) => ({ o, i, n: count(o.name), l: lean(o), p: lead(o), r: needRank(o) }))
  ordered.sort(
    (a, b) =>
      a.r - b.r ||
      a.p - b.p ||
      walkSpread(a.o, b.o) ||
      fairFirst(a.o) - fairFirst(b.o) ||
      fairAge(b.o) - fairAge(a.o) ||
      a.l - b.l ||
      Number(heavy(a.o)) - Number(heavy(b.o)) ||
      a.n - b.n ||
      a.i - b.i,
  )
  return {
    can: ordered.map((e) => ({
      ...e.o,
      because: e.o.because || stateBecauseOf(state, e.o, now),
      facts: offerFactsOf(view, e.o, now),
    })),
    cannot,
  }
}

const QUIET_FILLER = new Set(['ponder', 'look', 'sky', 'sit', 'stand', 'roost', 'wonder', 'examine', 'think', 'rest', 'sleep', 'reflect'])
const REST_FILLER = new Set(['sit', 'roost', 'ponder', 'stand', 'sky', 'rest', 'sleep', 'reflect', 'look'])

/** A quiet line from his held mood, for a stand or a rest with no other ask. */
export function quietBecauseOf(state: CreatureState): string {
  return heldMoodOf(state).line
}

/**
 * What his own state asks for right now, in a plain reason, or ''.
 * Only real state counts: an open wondering, an intention, a mood, a feeling
 * or a need. Nothing here rotates places or jobs.
 */
export function stateAskOf(state: CreatureState, offer: Offer, now: Date = new Date()): string {
  const here = String(state.place ?? '')
  const w = activeWonder(state, now)
  if (w) {
    const wp = w.place || wonderPlaceOf(w.what, here)
    if (offer.name === 'walk' && offer.param && offer.param === wp && wp !== here) return `I keep wondering about ${w.what}`
    if (offer.name !== 'walk' && isTryAct(offer.name) && wp === here) return `I keep wondering about ${w.what}`
  }
  const intent = state.intention
  if (intent) {
    const act = goalAction(intent.title)
    if (act && act === offer.name && offer.name !== 'walk') return `I am in the middle of ${intent.title}`
    if (offer.name === 'walk' && act && placeFor(act) === offer.param) return `I am in the middle of ${intent.title}`
  }
  const mood = heldMoodOf(state, now)
  if (!mood.avoid.includes(offer.name) && mood.lean.includes(offer.name)) return mood.line
  const f = state.feelings
  const energy = f?.energy ?? state.energy ?? 0.5
  const wonder = f?.wonder ?? 0.5
  const joy = f?.joy ?? 0.5
  const calm = f?.calm ?? 0.5
  const quietAct = QUIET_FILLER.has(offer.name)
  if (energy < 0.3 && quietAct) return 'I am tired and I want to take it slow'
  if (energy > 0.7 && ['build', 'dig', 'lap', 'walk', 'sow', 'shift'].includes(offer.name))
    return 'I feel good and I want to use it'
  if (wonder > 0.6 && ['look', 'examine', 'sky', 'ponder', 'wonder', 'follow', 'scrape'].includes(offer.name))
    return 'my curiosity is up and I want to look closer'
  if (joy < 0.3 && quietAct) return 'I feel low and I want something gentle'
  if (joy > 0.7 && ['paint', 'sun', 'build', 'pin', 'sow'].includes(offer.name))
    return 'I feel good and I want to use it'
  if (calm > 0.7 && ['prune', 'tidy', 'readback', 'strike', 'insert', 'scrape', 'pots'].includes(offer.name))
    return 'I feel calm and I want to keep it gentle'
  if (calm < 0.3 && ['walk', 'stand', 'sky', 'sit'].includes(offer.name)) return 'I feel restless and I want to settle'
  const needs = state.needs
  if (needs) {
    if ((needs.rest ?? 0) >= 0.7 && REST_FILLER.has(offer.name)) return 'my body is tired and I want to rest'
    if ((needs.quiet ?? 0) >= 0.7 && quietAct) return 'I want a quiet minute'
    if ((needs.curiosity ?? 0) >= 0.7 && ['look', 'examine', 'wonder', 'sky', 'readboard', 'lookup', 'follow'].includes(offer.name))
      return 'my curiosity is up and I want to find out'
    if ((needs.company ?? 0) >= 0.7 && ['write', 'readback', 'pin', 'ask'].includes(offer.name))
      return 'I want someone near just now'
    if ((needs.making ?? 0) >= 0.9 && (SETTLES_MAKING.has(offer.name) || offer.name === 'walk'))
      return 'the making want is loud and I want to make something'
    if ((needs.making ?? 0) >= 0.5 && (SETTLES_MAKING.has(offer.name) || offer.name === 'walk'))
      return 'the making want is still pulling'
  }
  return ''
}

/** The clauses of a reason line, so a repeated opening or half-line is caught. */
export function reasonClauses(line: unknown): string[] {
  const text = plainWriting(String(line ?? ''))
    .replace(/[.?!]+$/g, '')
    .trim()
    .toLowerCase()
  if (!text) return []
  return [...new Set(text.split(/\s*,\s*and\s+|\s*;\s*|\s*,\s+/).map((c) => c.trim()).filter(Boolean))]
}

/** True when a reason repeats a used sentence or any used clause. */
export function reasonRepeats(line: string, used: string[]): boolean {
  const key = plainWriting(String(line ?? '')).trim().toLowerCase()
  if (!key) return false
  const clauses = reasonClauses(line)
  return used.some((u) => {
    const other = plainWriting(String(u ?? '')).trim().toLowerCase()
    if (!other) return false
    if (other === key) return true
    const otherClauses = reasonClauses(u)
    return clauses.some((c) => otherClauses.includes(c))
  })
}

/** A real reason from his state for any act, never a blank line. */
export function stateBecauseOf(state: CreatureState, offer: Offer, now: Date = new Date(), used: string[] = []): string {
  const keyOf = (s: unknown): string => plainWriting(String(s ?? '')).trim().toLowerCase()
  const taken = new Set(used.filter(Boolean).map(keyOf))
  const takenClauses = new Set(used.filter(Boolean).flatMap((u) => reasonClauses(u)))
  const free = (line: string): boolean => {
    if (sayLineBad(line)) return false
    const key = keyOf(line)
    if (!key || taken.has(key)) return false
    const clauses = reasonClauses(line)
    return clauses.length > 0 && clauses.every((c) => !takenClauses.has(c))
  }
  const asked = stateAskOf(state, offer, now)
  if (free(asked)) return asked
  if (offer.name === 'walk') {
    const m = /The reason: (.+)$/.exec(offer.line)
    if (m && m[1] && free(m[1])) return m[1]
  }
  if (offer.name === 'paint' && offer.param && free(`I want to paint ${offer.param}`)) return `I want to paint ${offer.param}`
  const mood = heldMoodOf(state, now).line
  if ((offer.name === 'write' || offer.name === 'page') && free(mood)) return mood
  if (free(mood)) return mood
  // The stock mood line has already been used by another act. Name what the
  // real state makes him want, in plain words, never a meter reading.
  const f = state.feelings
  const needs = state.needs
  const extra: string[] = []
  const push = (line: string): void => {
    const l = plainWriting(line)
    if (l && !extra.includes(l)) extra.push(l)
  }
  const open = activeWonder(state, now)
  if (open?.what) {
    push(`I keep wondering about ${open.what}`)
    push(`I still want to know about ${open.what}`)
  }
  const making = needs?.making ?? 0
  if (making >= 0.9) {
    push('the making want is loud and I want to make something')
    push('the making want is still pulling')
  } else if (making >= 0.5 && (SETTLES_MAKING.has(offer.name) || offer.name === 'walk')) {
    push('the making want is still pulling')
    push('I want to make something with my hands')
  }
  if ((needs?.rest ?? 0) >= 0.7) push('my body is tired and I want to rest')
  if ((needs?.quiet ?? 0) >= 0.7) {
    push('I want a quiet minute')
    push('I want somewhere calm for a moment')
  }
  if ((needs?.curiosity ?? 0) >= 0.7) {
    push('my curiosity is up and I want to find out')
    push('I want to find out what happens')
  }
  if ((needs?.company ?? 0) >= 0.7) {
    push('I want someone near just now')
    push('I would like a little company')
  }
  const joy = f?.joy ?? 0.5
  const energy = f?.energy ?? state.energy ?? 0.5
  const wonder = f?.wonder ?? 0.5
  const calm = f?.calm ?? 0.5
  if (joy > 0.7) {
    push('I feel good and I want to use it')
    push('I feel bright and I want to make something of it')
  }
  if (energy > 0.7) {
    push('I have the energy and I want to move')
    push('I feel lively and I want to do something')
  }
  if (wonder > 0.6) {
    push('my curiosity is up and I want to look closer')
    push('I want to follow what has caught my eye')
  }
  if (calm > 0.7) {
    push('I feel calm and I want to keep it gentle')
    push('I feel settled and I want to take it slow')
  }
  if (joy < 0.3) {
    push('I feel low and I want something gentle')
    push('I feel flat and I want something kind')
  }
  if (energy < 0.3) {
    push('I am tired and I want to take it slow')
    push('I feel worn out and I want to rest')
  }
  if (calm < 0.3) {
    push('I feel restless and I want to settle')
    push('I feel on edge and I want something steady')
  }
  const where = yardPlaceOf(String(state.place ?? '')).name
  const label = plainWriting(String((offer as unknown as { label?: string }).label ?? '')).trim()
  const param = String((offer as unknown as { param?: string }).param ?? '').trim()
  const actPhrase = plainActPhrase(offer.name, { to: param, at: param, what: param })
  if (actPhrase) {
    push(`I want to ${actPhrase}`)
    push(`I am ready to ${actPhrase} just now`)
    push(`I want to ${actPhrase} and see what comes of it`)
    push(`I want to ${actPhrase} while the day is open`)
  }
  if (param) push(`I want to see ${param} again`)
  push(`I want to look after what is here at ${where}`)
  const freshExtra = extra.filter((line) => free(line))
  const fresh = freshExtra[0]
  if (fresh) return fresh
  // In a busy hour even the plain lines can have been used. Join two fresh real
  // wants so a repeated clause never comes back.
  for (let i = 0; i < freshExtra.length; i++)
    for (let j = i + 1; j < freshExtra.length; j++) {
      const pair = `${freshExtra[i]}, and ${freshExtra[j]}`
      if (free(pair)) return pair
    }
  for (let i = 0; i < freshExtra.length; i++)
    for (let j = i + 1; j < freshExtra.length; j++)
      for (let k = j + 1; k < freshExtra.length; k++) {
        const three = `${freshExtra[i]}, ${freshExtra[j]}, and ${freshExtra[k]}`
        if (free(three)) return three
      }
  if (joy >= 0.3 && joy <= 0.7 && free('I feel steady and I want to take things as they come'))
    return 'I feel steady and I want to take things as they come'
  if (energy >= 0.3 && energy <= 0.7 && free('I have enough energy and I want to take it steadily'))
    return 'I have enough energy and I want to take it steadily'
  const bases = [
    actPhrase ? `I want to ${actPhrase}` : '',
    actPhrase ? `I am ready to ${actPhrase} for now` : 'I am ready for what is here now',
    `I want to see what ${actPhrase || label || 'this'} brings`,
    asked,
    mood,
    quietBecauseOf(state),
  ].map((x) => plainWriting(x)).filter(Boolean)
  const suffixes = ['just now', 'right now', 'for now', 'this time', 'at this hour', 'as it comes', 'for a moment', 'while I can', 'before the light turns', 'as the day goes', 'in my own way', 'with care']
  for (const base of bases) {
    for (const suffix of suffixes) {
      const line = `${base} ${suffix}`
      if (free(line)) return line
    }
  }
  const base = asked || mood || quietBecauseOf(state)
  if (free(base)) return base
  if (free(`${base} at ${where}`)) return `${base} at ${where}`
  return `${base} near ${where}`
}

/** Reason lines (because and planWhy) already used in this window or just before. */
export function recentBecauseLines(state: CreatureState, action: string, now: Date = new Date()): string[] {
  void action
  const cutoff = now.getTime() - 60 * 60_000
  const all = state.decisions ?? []
  const out: string[] = []
  for (const d of all) {
    const at = Date.parse(String(d.at ?? ''))
    if (Number.isFinite(at) && at < cutoff) continue
    for (const raw of [d.because, (d as unknown as { planWhy?: string }).planWhy]) {
      const line = String(raw ?? '').trim()
      if (line && !out.some((x) => x.toLowerCase() === line.toLowerCase())) out.push(line)
    }
  }
  return out
}

/** True when this exact line was already used by the same act in the last hour. */
export function becauseUsedForSameAct(
  state: CreatureState,
  action: string,
  line: string,
  now: Date = new Date(),
): boolean {
  const cleanLine = String(line ?? '').trim().toLowerCase()
  if (!cleanLine) return false
  const cutoff = now.getTime() - 60 * 60_000
  return (state.decisions ?? []).some((d) => {
    if (d.action !== action) return false
    if (String(d.because ?? '').trim().toLowerCase() !== cleanLine) return false
    const at = Date.parse(String(d.at ?? ''))
    return !Number.isFinite(at) || at >= cutoff
  })
}

/** A model `because` that repeats a used sentence or clause is treated as blank. */
export function chooseBecause(
  state: CreatureState,
  action: string,
  offer: Offer,
  line: string,
  now: Date = new Date(),
): { because: string; repeated: boolean } {
  const raw = plainWriting(String(line ?? '').trim())
  const clean = raw && !sayLineBad(raw) ? raw : ''
  const used = recentBecauseLines(state, action, now)
  const repeated = Boolean(clean) && reasonRepeats(clean, used)
  if (repeated) return { because: stateBecauseOf(state, offer, now, [...used, clean]), repeated: true }
  return { because: clean || stateBecauseOf(state, offer, now, used), repeated: false }
}

/**
 * The only local acts allowed after the first act of a block.
 *
 * A filler act runs only when it continues the choice just made (a wondering
 * stays with looking, pondering or resting) or when his own state asks for it.
 * With no ask it returns null: empty time is allowed, and the next block decides.
 */
export function fillerOfferOf(args: {
  state: CreatureState
  soul?: Soul
  can: Offer[]
  prev: { action: string; doing?: string }
  now?: Date
  done?: string[]
  lastTraceName?: string
  quietUsed?: boolean
  workUsed?: boolean
}): { offer: Offer; because: string; quiet: boolean } | null {
  const now = args.now ?? new Date()
  const done = new Set(args.done ?? [])
  const prevName = args.prev.action
  const quietFamily =
    ['wonder', 'ponder', 'look', 'sky', 'sit', 'stand', 'roost', 'examine', 'think', 'sleep', 'rest'].includes(prevName)
  const paintingFamily = ['paint', 'line', 'turn', 'tidy'].includes(prevName)
  const writingFamily = ['write', 'page', 'readback', 'strike', 'insert'].includes(prevName)
  const continues = (name: string): boolean => {
    if (quietFamily) return QUIET_FILLER.has(name)
    if (paintingFamily) return ['paint', 'line', 'examine', 'turn', 'tidy'].includes(name)
    if (writingFamily) return ['write', 'page', 'readback', 'examine', 'strike', 'insert', 'tidy'].includes(name)
    return QUIET_FILLER.has(name)
  }
  const ready = (o: Offer): boolean => {
    if (done.has(o.name) || o.name === args.lastTraceName) return false
    if (o.name === 'obey' || o.name === 'ask' || o.name === 'lap') return false
    if (o.needsParam) {
      // The yard can fill a garden row's seed and where itself. A pot plant or
      // greenhouse water has no row and no seed in its offer, so the filler
      // must not pick it with empty params.
      if (o.name === 'plant' || o.name === 'water') return Boolean(o.param && / row$/.test(o.param))
      if (!['paint', 'write', 'sculpt', 'lookup', 'page'].includes(o.name)) return false
    }
    return true
  }
  const offered = args.can.filter(ready)
  const conts: { offer: Offer; because: string; quiet: boolean }[] = []
  const asks: { offer: Offer; because: string; quiet: boolean }[] = []
  for (const o of offered) {
    const quiet = QUIET_FILLER.has(o.name)
    if (continues(o.name) && !(quiet && args.quietUsed) && !(!quiet && args.workUsed)) {
      conts.push({
        offer: o,
        because: `I am still with what I chose: ${args.prev.doing || prevName}`,
        quiet,
      })
    }
    const ask = stateAskOf(args.state, o, now)
    if (ask && !(!quiet && args.workUsed)) asks.push({ offer: o, because: ask, quiet })
  }
  return conts[0] ?? asks[0] ?? null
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
  // the long names first, so "the seat by the water" is not read as the water
  const words = [...YARD_PLACES]
    .sort((a, b) => b.name.length - a.name.length)
    .find((p) => bare.includes(p.name.toLowerCase().replace(/^the /, '')))
  if (words) return words.key
  if (/street bench|bench on the street|streetbench/.test(bare)) return 'streetbench'
  if (/greenhouse|glasshouse|potting shed/.test(bare)) return 'greenhouse'
  if (/workbench|work bench|work corner/.test(bare)) return 'workbench'
  if (/footbridge|foot bridge/.test(bare)) return 'footbridge'
  if (/park notice|park board|parkboard/.test(bare)) return 'parkboard'
  if (/jetty|pier|dock/.test(bare)) return 'jetty'
  if (/fire pit|firepit/.test(bare)) return 'firepit'
  if (/journal|notebook|note/.test(bare)) return 'journal'
  if (/internet cafe|net cafe|netcafe|cyber cafe|computer/.test(bare)) return 'netcafe'
  if (/studio/.test(bare)) return 'studio'
  if (/easel|canvas|crayon/.test(bare)) return 'easel'
  if (/desk|paper|pencil|write/.test(bare)) return 'journal'
  if (/board|pin|notice/.test(bare)) return 'board'
  if (/pond|water|ripple/.test(bare)) return 'pond'
  if (/reed|shallow/.test(bare)) return 'reeds'
  if (/seat|bench|sit/.test(bare)) return 'seat'
  if (/tree|branch|crown/.test(bare)) return 'tree'
  if (/park|grass|lawn|field/.test(bare)) return 'park'
  if (/garden|soil|bean|green/.test(bare)) return 'garden'
  if (/path|flag/.test(bare)) return 'path'
  if (/stone|rock/.test(bare)) return 'stones'
  if (/house|door|step|porch|inside/.test(bare)) return 'house'
  if (/middle|centre|center|ground|stand/.test(bare)) return 'middle'
  return null
}

export const shortTitle = (text: string): string => clip(text, 8)

/** Where his body should be for an action, and what it does there. */
export function bodyFor(name: ActionName, place: YardPlaceKey): { anim: string; tool: string; look: string } {
  if (name === 'walk') return { anim: 'walk', tool: '', look: yardPlaceOf(place).name }
  if (name === 'paint') return { anim: 'paint', tool: 'a crayon', look: 'the canvas' }
  if (name === 'examine') return { anim: 'look', tool: '', look: 'the picture' }
  if (name === 'write' || name === 'page') return { anim: 'sit', tool: 'a pencil', look: 'the paper on the desk' }
  if (name === 'pin') return { anim: 'reach', tool: 'a pin', look: 'the board' }
  if (name === 'sit') return { anim: 'sit', tool: '', look: 'the water' }
  if (name === 'look') return { anim: 'look', tool: '', look: 'the thing in front of you' }
  if (name === 'think') return { anim: 'think', tool: '', look: 'nothing in particular' }
  if (name === 'use') return { anim: 'look', tool: '', look: 'the thing you built' }
  if (name === 'plant') return { anim: 'reach', tool: 'a seed', look: 'the dark soil' }
  if (name === 'water') return { anim: 'reach', tool: 'a watering can', look: 'the soil' }
  if (name === 'tend') return { anim: 'reach', tool: '', look: 'the growing plant' }
  if (name === 'pick') return { anim: 'reach', tool: '', look: 'the ripe plant' }
  if (name === 'lap') return { anim: 'walk', tool: '', look: 'the next place on the loop' }
  if (name === 'follow') return { anim: 'walk', tool: '', look: 'the thing you noticed' }
  if (name === 'ask') return { anim: 'write', tool: 'a pencil', look: 'the paper' }
  if (name === 'pots') return { anim: 'reach', tool: '', look: 'the soil in the pot' }
  if (name === 'sculpt') return { anim: 'reach', tool: 'a chisel', look: 'the statue in the sand' }
  if (name === 'bucket') return { anim: 'reach', tool: 'a bucket', look: 'the bucket and the sand' }
  if (name === 'digsand') return { anim: 'reach', tool: 'a spade', look: 'the sand in the sandbox' }
  if (name === 'pilesand') return { anim: 'reach', tool: 'a spade', look: 'the mound of sand' }
  if (name === 'pushbarrow') return { anim: 'walk', tool: 'the wheelbarrow', look: 'the wheelbarrow on the plot' }
  if (name === 'smoothsand') return { anim: 'reach', tool: 'a board', look: 'the flat sand' }
  if (name === 'build' || name === 'mend') return { anim: 'reach', tool: 'a hammer', look: 'the work in front of you' }
  if (name === 'shift') return { anim: 'reach', tool: '', look: 'the thing you are moving' }
  if (name === 'sow') return { anim: 'reach', tool: 'a seed', look: 'the soil' }
  if (name === 'dig') return { anim: 'reach', tool: 'a spade', look: 'the ground' }
  if (name === 'request') return { anim: 'write', tool: 'a pencil', look: 'the paper' }
  if (name === 'settle') return { anim: 'think', tool: '', look: 'his own words' }
  if (name === 'obey') return { anim: 'walk', tool: '', look: 'the yard' }
  if (name === 'sowtray' || name === 'mist' || name === 'pickgreens') return { anim: 'reach', tool: 'a watering can', look: 'the seed trays in the greenhouse' }
  if (name === 'planeboard' || name === 'sawboard' || name === 'tightenvice') return { anim: 'reach', tool: 'a hammer', look: 'the workbench and the board' }
  if (name === 'crossbridge' || name === 'sweepbridge' || name === 'mendbridge') return { anim: 'reach', tool: '', look: 'the planks of the footbridge' }
  if (name === 'readnotice' || name === 'postnotice' || name === 'sortnotice') return { anim: 'write', tool: 'a pin', look: 'the notices on the park board' }
  if (name === 'bailjetty' || name === 'coilrope' || name === 'mendplank') return { anim: 'reach', tool: '', look: 'the planks and rope of the jetty' }
  if (name === 'gatherkindling' || name === 'sweepash' || name === 'layfire' || name === 'tendfire') return { anim: 'reach', tool: '', look: 'the ring and logs of the fire pit' }
  if (name === 'carve') return { anim: 'reach', tool: 'a knife', look: 'the small piece in your hand' }
  if (name === 'cairn') return { anim: 'reach', tool: '', look: 'the cairn at the loose stones' }
  if (name === 'pinmark') return { anim: 'reach', tool: 'a pin', look: 'the notice board' }
  if (name === 'floatboat' || name === 'skipstone') return { anim: 'reach', tool: '', look: 'the water by the jetty' }
  if (name === 'weave') return { anim: 'reach', tool: '', look: 'the reeds in your hands' }
  if (name === 'hangswing' || name === 'hangfeeder') return { anim: 'reach', tool: 'a rope', look: 'the low branch of the big tree' }
  if (name === 'touchwater') return { anim: 'reach', tool: '', look: 'the water under the tree' }
  if (name === 'sweepflags') return { anim: 'reach', tool: 'a broom', look: 'the flat stone path' }
  return { anim: 'stand', tool: '', look: 'the yard' }
}

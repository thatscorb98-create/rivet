import type { ActionResult, CreatureState } from '../../shared/types'
import { spotOf, type SpotKey, type Made } from '../../shared/zoo'
import { seenFrom } from '../../shared/yard'
import { builtOf, buildOf } from '../../shared/mind'
import { statueMayScrape, statueOf } from '../../shared/statue'
import { LANDMARK_JOBS, LANDMARK_JOB_NAMES, runLandmarkJob } from '../../shared/landmarks'
import { KEEPSAKE_JOBS, runKeepsakeJob } from '../../shared/keepsakes'
import { TIDY_JOBS, runTidyAct } from '../../shared/tidy'
import type { Soul } from '../../shared/soul'
import { moodOf } from '../../shared/mood'
import { cleanObservationLines } from '../../shared/events'
import { activeAspirations, openDreams } from '../../shared/inner-life'
import { extractThing, tidySubject } from '../../shared/painting'
import { addWonder, cleanWonderWhat, isWonderQuestionLine, placeAllDone, placeAllDoneToday, recentWonderOf, wonderHasTimePhrase, wonderIsHereThing, wonderIsPlaceThing, wonderIsTemplatePlace, wonderKey, wonderNameOk, wonderPlaceOf, wonderQuestionFault } from '../../shared/wonders'
import { plainWriting } from '../../shared/words'
import { carryQuestion, lookupMatchesThought, lookupRepeatsWonder } from '../../shared/questions'
import { isOutsideWorldScienceQuestion, isWorthwhileQuestion, isWorldScienceTopicName, READ_TOPIC, topicFromQuestion } from '../../shared/thought-topics'
import { ponderedKey, recentPonders, PONDER_REPEAT_MS } from './pondering'

/**
 * The wider set of small, real acts.
 *
 * Corbin's words: he had three places and four acts, and the day read as a loop.
 * Each act here changes something a person can see or read later: a thing turned,
 * a tin of crayons put in order, an old note read back, a line crossed out, a new
 * page started, a plant pruned, a pot carried into the sun, a thing picked up,
 * the stone scraped, an old pin taken down, a minute in the sun, the sky read,
 * or a roost when his thoughts pile up.
 *
 * Nothing here is decoration: every handler writes a real change into his own
 * file or into the yard, and nothing is done when the change cannot really
 * happen.
 */

export type MoreArgs = {
  state: CreatureState
  /** his memory, soul and likes, for a wonder that starts from his inner life */
  soul?: Soul
  /** where he really stands */
  place: SpotKey
  params: Record<string, string>
  now: Date
  /** the real yard file, so old clutter jobs change the yard record */
  yard?: import('../../shared/changes').YardFile
}

export type MoreResult = {
  message: string
  changes: Record<string, string | number | boolean>
  observations?: string[]
}

type Host = CreatureState & Record<string, unknown>

const placeLabel = (key: string): string => spotOf((key as SpotKey) ?? 'middle').label

/** The journal lines, newest last. */
const journalOf = (state: CreatureState): { at: string; text: string; struck?: boolean }[] =>
  ((state as unknown as { journal?: { at: string; text: string; struck?: boolean }[] }).journal ?? [])

/** The newest board lines, oldest first. */
const boardOf = (state: CreatureState): { at: string; text: string }[] =>
  ((state as unknown as { board?: { at: string; text: string }[] }).board ?? [])

const madeOf = (state: CreatureState): Made[] => ((state as unknown as { made?: Made[] }).made ?? []) as Made[]

const discovered = (state: CreatureState, at: string, text: string, place: string): void => {
  state.discoveries = [...(state.discoveries ?? []), { at, text, place }].slice(-20)
}

const note = (state: CreatureState, key: string, value: unknown): void => {
  ;(state as unknown as Host)[key] = value
}

/** Turn the painting on the easel so it faces him, or turn it back out. */
function turn(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const painting = [...madeOf(state)].reverse().find((m) => m.kind === 'painting')
  if (!painting) return 'There is no picture on the easel to turn.'
  const host = state as unknown as { easelTurn?: { facing: 'him' | 'out'; at: string } }
  const facing: 'him' | 'out' = host.easelTurn?.facing === 'him' ? 'out' : 'him'
  note(state, 'easelTurn', { facing, at: now.toISOString(), painting: painting.title })
  const words =
    facing === 'him'
      ? `You turned "${painting.title}" round to face you, and looked at it the right way up.`
      : `You turned "${painting.title}" back to face the yard.`
  return {
    message: words,
    changes: { facing, painting: painting.title ?? '' },
    observations: [facing === 'him' ? 'The picture is in front of you now, not the other way round.' : 'The picture faces out again.'],
  }
}

/** Put the crayons in order by colour, in the tray under the easel. */
function tidy(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const tins = (state as unknown as { crayons?: { at?: string; times?: number; order?: string } }).crayons
  if (tins?.at && Date.now() - Date.parse(tins.at) < 3_600_000)
    return 'The crayons are already in order. You tidied them less than an hour ago.'
  const times = (tins?.times ?? 0) + 1
  note(state, 'crayons', { at: now.toISOString(), times, order: 'dark to light' })
  return {
    message: `You put the crayons in order, dark to light, and closed the tin. That is the ${times === 1 ? 'first' : `${times}th`} time you have done it.`,
    changes: { crayons: times, order: 'dark to light' },
    observations: ['The tray is flat again and you can see every colour at once.'],
  }
}

/** Read back an older note of his own, out loud to himself. */
function readback(args: MoreArgs): MoreResult | string {
  const { state, at } = { ...args, at: args.now.toISOString() }
  const lines = journalOf(state).filter((j) => !j.struck)
  if (lines.length < 3) return 'There are not enough notes yet to read an older one back.'
  const older = lines[lines.length - 3]
  discovered(state, at, `read back: "${older.text.slice(0, 90)}"`, args.place)
  return {
    message: `You read back an older note of yours: "${older.text.slice(0, 120)}"`,
    changes: { readback: older.at },
    observations: ['It is in your own words, from another day.'],
  }
}

/** Start a new paper insert, which is a real page in what he made. */
function insert(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const at = now.toISOString()
  const last = madeOf(state).filter((m) => m.kind === 'page').slice(-1)[0]
  if (last?.at && now.getTime() - Date.parse(last.at) < 2 * 3_600_000)
    return 'You started a new page less than two hours ago, and it is still blank.'
  const id = `insert-${now.getTime()}`
  const made: Made = {
    id,
    at,
    kind: 'page',
    title: `a new insert, day ${state.day}`,
  } as Made
  note(state, 'made', [...madeOf(state), made])
  discovered(state, at, 'put a new insert in the notebook', args.place)
  return {
    message: 'You slid a new insert into the notebook and ruled one line at the top.',
    changes: { insert: id },
    observations: ['The page is blank and it is yours.'],
  }
}

/** Cross out the last line in his notes. */
function strike(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const lines = journalOf(state)
  const last = [...lines].reverse().find((j) => !j.struck)
  if (!last) return 'There is no line in your notes to cross out.'
  last.struck = true
  note(state, 'journal', lines)
  discovered(state, now.toISOString(), `crossed out: "${last.text.slice(0, 80)}"`, args.place)
  return {
    message: `You drew one line through the last note: "${last.text.slice(0, 90)}". It is still there, crossed out.`,
    changes: { struck: last.at },
    observations: ['A crossed line is not gone. It is a line you changed your mind about.'],
  }
}

/** Prune the plant in the pot. */
function prune(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const pots = builtOf(state).filter((w) => buildOf(w.build)?.key === 'pot' && w.pot && !w.pot.dead)
  const pot = pots.find((w) => (buildOf(w.build)?.place ?? 'house') === args.place) ?? pots[0]
  if (!pot?.pot) return 'There is nothing growing here to prune.'
  const hours = pot.pot.lastPrunedAt ? (now.getTime() - Date.parse(pot.pot.lastPrunedAt)) / 3_600_000 : 99
  if (hours < 8) return 'You pruned it less than eight hours ago. It needs to grow back first.'
  pot.pot.lastPrunedAt = now.toISOString()
  pot.pot.pruned = (pot.pot.pruned ?? 0) + 1
  // a pruned plant puts its strength into what is left
  pot.pot.growth = Math.min(1, pot.pot.growth + 0.02)
  discovered(state, now.toISOString(), `pruned ${pot.pot.seed}, ${Math.round(pot.pot.growth * 100)} of 100 grown`, args.place)
  return {
    message: `You pinched the dry leaves off ${pot.pot.seed} and put them in a bucket. It stands straighter now.`,
    changes: { pruned: pot.pot.pruned, grown: Math.round(pot.pot.growth * 100) },
    observations: ['What is left has more room.'],
  }
}

/** Carry the pot into the sun, to the seat. */
function potmove(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const potWish = builtOf(state).find((w) => buildOf(w.build)?.key === 'pot')
  if (!potWish) return 'You have no pot to move.'
  const spec = buildOf(potWish.build)
  const from = potWish.place ?? spec?.place ?? 'house'
  if (from === 'seat') return 'The pot is already by the seat, in the sun.'
  potWish.place = 'seat'
  potWish.movedAt = now.toISOString()
  discovered(state, now.toISOString(), 'carried the pot into the sun by the seat', args.place)
  return {
    message: 'You carried the pot from the house to the seat, where the light stays longest, and set it down.',
    changes: { pot: 'seat', from },
    observations: ['The pot stands in the sun now, and it is heavy when it is full.'],
  }
}

/** Pick something up and carry it. */
function pickup(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const holding = (state as unknown as { carrying?: { what: string; at: string } | null }).carrying
  if (holding) return `You are already carrying ${holding.what}. Put it somewhere first.`
  const spot = spotOf(args.place)
  const thing = seenFrom(spot.x, spot.z, 8).filter((t) => t.kind !== 'sky' && t.kind !== 'light')[0]
  if (!thing) return 'There is nothing within reach to pick up.'
  note(state, 'carrying', { what: thing.name, at: now.toISOString() })
  discovered(state, now.toISOString(), `picked up ${thing.name}`, args.place)
  return {
    message: `You picked up ${thing.name} and held it. It is heavier than it looked.`,
    changes: { carrying: thing.name },
    observations: ['It is in your hand now.'],
  }
}

/** Scrape at the stone with the chisel, without taking a step of the figure. */
function scrape(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const statue = statueOf(state)
  if (!statue) return 'There is no stone in the sand to scrape.'
  if (args.place !== 'sandbox') return 'The stone is in the sandbox, and you are not there.'
  if (!statueMayScrape(statue, now)) return 'You scraped the stone less than six hours ago. Leave the marks to settle.'
  statue.log = [...statue.log, { at: now.toISOString(), stage: statue.stage, words: 'a scrape of the chisel along the side' }].slice(-12)
  statue.scrapes = (statue.scrapes ?? 0) + 1
  discovered(state, now.toISOString(), `scraped the stone, ${statue.scrapes} times now`, args.place)
  return {
    message: `You scraped the chisel along the side of the stone. The marks are small and they stay.`,
    changes: { scrapes: statue.scrapes, stage: statue.stage },
    observations: ['The stone is a little smoother where you went over it.'],
  }
}

/** Carry a stone from the sand into the yard, as a real change. */
function carry(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const holding = (state as unknown as { carrying?: { what: string; at: string } | null }).carrying
  if (!holding) return 'Your hands are empty. Pick something up first.'
  note(state, 'carrying', null)
  discovered(state, now.toISOString(), `set down ${holding.what} where you stood`, args.place)
  return {
    message: `You set ${holding.what} down where you stand, at ${placeLabel(args.place)}, and it stays there.`,
    changes: { set: holding.what, place: args.place },
    observations: ['It is in the yard now, not in your hand.'],
  }
}

/** Read the lines already pinned on the board. */
function readboard(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const lines = boardOf(state)
  if (!lines.length) return 'The board is empty. There is nothing pinned to read.'
  const shown = lines.slice(-3).reverse()
  discovered(state, now.toISOString(), `read the board: "${shown[0].text.slice(0, 80)}"`, args.place)
  return {
    message: `You read the board, newest first: ${shown.map((l) => `"${l.text.slice(0, 70)}"`).join(', ')}.`,
    changes: { read: shown.length },
    observations: ['These are the lines you pinned yourself.'],
  }
}

/** Take the newest line down from the board. */
function unpin(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const lines = boardOf(state)
  if (lines.length < 2) return 'There is only one line on the board. Leave it there.'
  const taken = lines[lines.length - 1]
  note(state, 'board', lines.slice(0, -1))
  discovered(state, now.toISOString(), `took a line down: "${taken.text.slice(0, 70)}"`, args.place)
  return {
    message: `You took your own line down: "${taken.text.slice(0, 90)}". It is in your hand now, not on the board.`,
    changes: { unpinned: taken.at },
    observations: ['The board has one fewer line on it.'],
  }
}

/** Stand in the sun for a while. */
function sun(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  if (state.hour < 6 || state.hour > 20) return 'The sun is down. There is no sun to stand in.'
  state.energy = Math.min(1, state.energy + 0.04)
  if (state.feelings) state.feelings = { ...state.feelings, energy: state.energy }
  discovered(state, now.toISOString(), `stood in the sun at ${placeLabel(args.place)}`, args.place)
  return {
    message: `I stood still in the sun at ${placeLabel(args.place)} until the cold went out of my hands.`,
    changes: { energy: Math.round(state.energy * 100) },
    observations: ['The light is on your face and you do not have to do anything.'],
  }
}

/** Look at the sky. */
function sky(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const hour = state.hour
  const what =
    hour < 6 ? 'a dark sky with a few stars left in it' : hour < 9 ? 'a low pale sky with the light coming across it' : hour < 16 ? 'a wide blue sky with nothing in it' : hour < 20 ? 'a sky going orange at one edge' : 'a black sky with the moon in it'
  discovered(state, now.toISOString(), `looked at the sky: ${what}`, args.place)
  return {
    message: `You looked up. It is ${what}.`,
    changes: { sky: what },
    observations: ['You did nothing else for a minute.'],
  }
}

/** Go to the roost when his thoughts pile up. */
function roost(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const hourAgo = now.getTime() - 3_600_000
  const piled = (state.thoughtLog ?? []).filter((t) => Date.parse(t.at) >= hourAgo).length
  if (piled < 6) return `Your thoughts are not piled up (${piled} in the last hour). You do not need the roost.`
  state.place = 'house'
  state.spot = { x: spotOf('house').x, z: spotOf('house').z }
  if (state.feelings) state.feelings = { ...state.feelings, calm: Math.min(1, state.feelings.calm + 0.06) }
  discovered(state, now.toISOString(), `went up to the roost with ${piled} thoughts in the hour`, 'house')
  return {
    message: `You went up to the roost over the porch and sat with your back to the wall until the thoughts thinned out. ${piled} of them in an hour.`,
    changes: { roost: piled, place: 'house' },
    observations: ['From up here the yard is one shape.'],
  }
}

/** What he says he is doing while the act runs, in his own plain words. */
export const ACTIVITY_OF: Record<string, string> = {
  turn: 'turning a picture round to look at it',
  tidy: 'putting the crayons in order',
  readback: 'reading an old note back',
  insert: 'starting a new insert',
  strike: 'crossing a line out',
  prune: 'pruning the plant',
  potmove: 'carrying the pot into the sun',
  pickup: 'picking something up',
  carry: 'setting something down',
  scrape: 'scraping the stone',
  readboard: 'reading the board',
  unpin: 'taking a line off the board',
  sun: 'standing in the sun',
  sky: 'looking at the sky',
  roost: 'up in the roost',
  ponder: 'standing and thinking',
  wonder: 'wondering about something',
  stand: 'standing still',
  readentries: 'reading the old entries at the journaling place',
  watchstreet: 'watching the new street from the bench',
}

/** One honest thought at the bench, built only from real facts in his state. */
export function benchThought(state: CreatureState, now: Date): string {
  const hour = Number.isFinite(Number(state.hour)) ? Number(state.hour) : now.getHours()
  const part = hour < 6 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 21 ? 'evening' : 'night'
  const seen = seenFrom(35.32, 0, 9).filter((t) => t.kind !== 'sky' && t.kind !== 'light' && t.name !== 'the bench')
  const near = seen[0]?.name ?? 'the road'
  const robots = [...(state.neighbours ?? [])]
    .filter((r) => r && r.place && r.place !== 'middle')
    .slice(0, 3)
    .map((r) => `${r.name} is at ${placeLabel(String(r.place))}`)
  const firstSentence = (raw: unknown): string => {
    const t = String(raw ?? '').replace(/^You\s+/i, '').replace(/\s+/g, ' ').trim()
    const one = (t.split(/(?<=[.!?])\s+/)[0] ?? t).replace(/[.!?]+$/, '')
    return one.length > 140 ? `${one.slice(0, 137).trim()}...` : one
  }
  const last = firstSentence(state.lastResult || state.activity || '')
  const rawCarry = firstSentence(state.thought ?? '')
  const carry = /^From the bench/i.test(rawCarry) ? '' : rawCarry
  const parts = [
    `From the bench on day ${state.day}, in the ${part}, I look at ${near} and the new street.`,
    robots.length ? `${robots.join('; ')}.` : 'No other robot is close to the street just now.',
    last ? `Before this I did this: ${last}.` : '',
    carry && carry !== last ? `What stays with me is this: ${carry}.` : 'What stays with me is the quiet of the road.',
  ]
  return parts.filter(Boolean).join(' ')
}

/** Read the real diary lines other robots left at the journaling place. */
function readEntries(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  if (args.place !== 'journalnook') return 'The old entries are kept at the journaling place on the new street, and you are not there.'
  const rows = [...(state.journaling ?? [])].filter((e) => e && e.text)
  const at = now.toISOString()
  if (!rows.length) {
    discovered(state, at, 'read the empty desk at the journaling place; no robot has left a line yet', args.place)
    return {
      message: 'You read the old entries at the desk. The page is still clean; no robot has left a line at the journaling place yet.',
      changes: { readEntries: 0 },
      observations: ['The desk is quiet and the paper waits for the first line.'],
    }
  }
  const last = rows[rows.length - 1]
  const lines = rows.slice(-3).map((e) => `${e.who}: "${e.text}"`)
  state.activity = 'reading the old entries at the journaling place'
  discovered(state, at, `read ${rows.length} old entries at the journaling place`, args.place)
  return {
    message: `You read the old entries left at the desk. There are ${rows.length}. The newest is from ${last.who}: "${last.text}"`,
    changes: { readEntries: rows.length, newestEntry: `${last.who}: ${last.text}`.slice(0, 120) },
    observations: lines,
  }
}

/** Sit on the bench and watch the street; the thought is built from real state. */
function watchstreet(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  if (args.place !== 'bench') return 'The bench faces the new street, and you are not sitting at it.'
  const at = now.toISOString()
  const line = benchThought(state, now)
  state.sitting = { chair: 'the bench', place: 'bench', at, pondering: false }
  state.activity = 'sitting on the bench, watching the street'
  state.thought = line
  state.thoughtAt = at
  state.thoughtLog = [...(state.thoughtLog ?? []), { at, text: line, from: 'him' as const }].slice(-40)
  state.thoughts = [...(state.thoughts ?? []), { at, day: state.day, kind: 'thought' as const, text: line }].slice(-12)
  discovered(state, at, 'sat on the bench and watched the new street', args.place)
  return {
    message: `You sat on the bench and watched the street. ${line}`,
    changes: { watched: 'the street', thought: line, sitting: true, chair: 'the bench', bench: 'the bench', place: 'bench' },
    observations: ['The road stays empty and the lamps stand still.'],
  }
}

/**
 * Standing where he is and thinking, with nothing to show for it.
 *
 * Corbin's words: he must be able to just think, and a quiet day of mostly
 * thinking is correct. The line names a real thing near him, and the act changes
 * him a little: calm up, a little wonder. No output is asked of it.
 */
function ponder(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  if (args.place === 'bench') {
    const at = now.toISOString()
    const hostB = state as unknown as { ponders?: { at: string; what: string }[] }
    hostB.ponders = [...(hostB.ponders ?? []), { at, what: 'the street from the bench' }].slice(-12)
    const line = benchThought(state, now)
    state.sitting = state.sitting?.place === 'bench' ? { ...state.sitting, pondering: true } : { chair: 'the bench', place: 'bench', at, pondering: true }
    state.activity = 'sitting on the bench, pondering'
    state.thought = line
    state.thoughtAt = at
    state.thoughtLog = [...(state.thoughtLog ?? []), { at, text: line, from: 'him' as const }].slice(-40)
    state.thoughts = [...(state.thoughts ?? []), { at, day: state.day, kind: 'thought' as const, text: line }].slice(-12)
    discovered(state, at, 'sat on the bench and pondered the street', args.place)
    return {
      message: `You sat on the bench and turned the street over until it settled. ${line}`,
      changes: { pondered: 'the street from the bench', sitting: true, chair: 'the bench', bench: 'the bench', thought: line, place: 'bench', station: 'the bench' },
      observations: ['There is nothing to show for this, and nothing is needed.'],
    }
  }
  const spot = spotOf(args.place)
  const near = seenFrom(spot.x, spot.z, 12).filter((t) => t.kind !== 'sky' && t.kind !== 'light')
  const host = state as unknown as { ponders?: { at: string; what: string }[] }
  const sitting = state.sitting && state.sitting.place === args.place ? state.sitting : null
  const prior = String(state.thought ?? '')
  // while he sits the thing he turns over is one he is not already looking at,
  // so the thought really changes from the one before
  // Do not turn the same thing over again inside half an hour: choose another
  // real thing nearby, or refuse when there is nothing fresh left to ponder.
  const recent = recentPonders(state, now, PONDER_REPEAT_MS)
  const recentKeys = new Set(recent.map((p) => ponderedKey(p.what)))
  const freshNear = near.filter((t) => !recentKeys.has(ponderedKey(t.name)))
  const thing =
    (sitting ? freshNear.find((t) => !prior.includes(t.name)) : null) ??
    freshNear.find((t) => !prior.includes(t.name)) ??
    freshNear[0]
  const what = thing?.name ?? ''
  if (!what) {
    const last = recent[recent.length - 1]?.what
    return `You have already turned ${last || 'that thing'} over here in the last half hour. Choose something else to do, or go somewhere else.`
  }
  const at = now.toISOString()
  host.ponders = [...(host.ponders ?? []), { at, what }].slice(-12)
  if (sitting) {
    const chair = sitting.chair
    const options = [
      `Sitting on ${chair}, I turn ${what} over and let it be.`,
      `Still on ${chair}, my mind goes to ${what}.`,
      `From ${chair} I watch ${what} and think about nothing else.`,
    ]
    const line = options.find((t) => t !== prior) ?? options[0]
    sitting.pondering = true
    state.sitting = sitting
    state.thought = line
    state.thoughtAt = at
    state.thoughtLog = [...(state.thoughtLog ?? []), { at, text: line, from: 'him' as const }].slice(-40)
    state.thoughts = [...(state.thoughts ?? []), { at, day: state.day, kind: 'thought' as const, text: line }].slice(-12)
    discovered(state, at, `sat on ${chair} and pondered ${what}`, args.place)
    return {
      message: `You stayed sitting on ${chair} and turned ${what} over until it settled. ${line}`,
      changes: { pondered: what, sitting: true, chair, bench: chair, thought: line, place: args.place, station: chair },
      observations: ['There is nothing to show for this, and nothing is needed.'],
    }
  }
  discovered(state, at, `stood and thought about ${what}`, args.place)
  return {
    message: `You stood still at ${placeLabel(args.place)} and turned ${what} over. Nothing came of it, and that was the point.`,
    changes: { pondered: what, place: args.place },
    observations: ['There is nothing to show for this, and nothing is needed.'],
  }
}

/** What a wonder may start from, in order: inner life first, nearby things last. */
type WonderSource = 'thought' | 'reading' | 'person' | 'memory' | 'like' | 'imagined' | 'mood' | 'sky' | 'made' | 'note' | 'statue' | 'near'
export type WonderOption = { name: string; detail: string; source: WonderSource; place: string }

const WONDER_GENERIC = /^(?:the\s+)?(?:picture|painting|drawing|image|photo|story|song|poem|something|anything|nothing|everything)\b/i
const IN_WORLD_WONDER_ART = /\b(?:water band|paint(?:ing|ed|s)?|canvas|brush(?:es)?|easel|drawing|picture|sky and sea)\b/i

const wonderThing = (raw: string, state: CreatureState, preferWorld = true): string => {
  const text = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return ''
  // A question keeps its own object phrase before extractThing can cut a
  // subject+verb fragment such as "the person write" out of it.
  if (isWonderQuestionLine(text)) {
    const direct = cleanWonderWhat(text)
    if (direct && !WONDER_GENERIC.test(direct) && wonderNameOk(direct)) return direct
  }
  const found = extractThing(text, state, { preferWorld, verbs: true })
  const name = cleanWonderWhat(found)
  return name && !WONDER_GENERIC.test(name) && wonderNameOk(name) ? name : ''
}

/**
 * Build the real things he may wonder about from his own record. Nothing is
 * invented: every name comes from a thought, read, Corbin line, memory, like,
 * dream, mood, sky, or a thing in the yard. Inner life comes first; yard and
 * map objects are allowed but are last.
 */
function buildWonderOptions(state: CreatureState, soul: Soul | undefined, place: SpotKey, now: Date): WonderOption[] {
  const out: WonderOption[] = []
  const seen = new Set<string>()
  const add = (raw: string, detail: string, source: WonderSource, forcedPlace?: string): void => {
    const name = cleanWonderWhat(raw)
    if (!name || WONDER_GENERIC.test(name)) return
    if (wonderIsTemplatePlace(name) || wonderHasTimePhrase(name) || wonderHasTimePhrase(raw)) return
    if (isWorldScienceTopicName(name) || isOutsideWorldScienceQuestion(name) || isOutsideWorldScienceQuestion(detail)) return
    const key = wonderKey(name)
    if (!key || key.length < 3 || seen.has(key)) return
    if (!wonderNameOk(name) || wonderIsHereThing(state, name, place)) return
    const where = forcedPlace || wonderPlaceOf(name, place)
    if (placeAllDone(state, where, now)) return
    if (wonderIsPlaceThing(name, where) && placeAllDoneToday(state, where, now)) return
    if (source !== 'reading' && lookupRepeatsWonder(state, name, detail, now)) return
    seen.add(key)
    out.push({
      name,
      detail: String(detail || name).replace(/\s+/g, ' ').trim().slice(0, 120),
      source,
      place: where,
    })
  }
  const host = state as unknown as {
    chat?: { at?: string; from?: string; text?: string }[]
    lookups?: { at?: string; title?: string; lines?: string[]; learned?: string; topic?: string; question?: string; fallback?: boolean; fromWonder?: { what?: string } }[]
  }

  // 1. His own thoughts, newest first. A lookup note is read as a reading below.
  const thoughts: { at?: string; text?: string; from?: string; source?: string }[] = []
  if (state.thought) thoughts.push({ at: state.thoughtAt ?? undefined, text: state.thought, from: 'him' })
  for (const t of [...(state.thoughtLog ?? [])].reverse()) {
    if (!t?.text || t.source === 'lookup') continue
    thoughts.push(t)
  }
  for (const t of thoughts.slice(0, 14)) {
    const fromPerson = t.from === 'person'
    if (isOutsideWorldScienceQuestion(String(t.text ?? '')) && !IN_WORLD_WONDER_ART.test(String(t.text ?? ''))) continue
    const subject = wonderThing(String(t.text ?? ''), state, !fromPerson)
    if (!subject) continue
    add(
      subject,
      fromPerson ? `Corbin said: "${String(t.text).slice(0, 80)}"` : `you were thinking: "${String(t.text).slice(0, 80)}"`,
      fromPerson ? 'person' : 'thought',
    )
  }

  // 2. What he read at the internet cafe.
  for (const l of [...(host.lookups ?? [])].reverse().slice(0, 8)) {
    if (!l || l.fallback) continue
    if (lookupMatchesThought(state, l, now)) continue
    const title = String(l.title ?? '')
      .replace(/\s*[-–—|]\s*(?:Wikipedia|DuckDuckGo).*$/i, '')
      .trim()
    const topic = String(l.topic ?? '').trim()
    const rawList = [
      /^(?:what he read|a thing he read|question about the world)$/i.test(topic) ? '' : topic,
      title,
      String(l.question ?? ''),
      String(l.learned ?? ''),
      ...(l.lines ?? []).slice(0, 2).map(String),
    ]
    let subject = ''
    for (let i = 0; i < rawList.length; i++) {
      const raw = rawList[i]
      if (!raw) continue
      const found = i <= 1 ? tidySubject(raw, 4) || wonderThing(raw, state, false) : wonderThing(raw, state, false)
      if (found && !WONDER_GENERIC.test(found)) {
        subject = found
        break
      }
    }
    if (!subject) continue
    add(subject, `you read about it at the computer: "${String(l.learned || l.title || l.question || '').slice(0, 80)}"`, 'reading')
  }

  // 3. Things Corbin said to him: chat, letters, park notices, his lines in the log.
  const personLines: { at?: string; text?: string }[] = []
  for (const c of host.chat ?? []) if (c?.from === 'person' && c.text) personLines.push({ at: c.at, text: c.text })
  for (const l of (state.letters ?? []) as unknown as { at?: string; text?: string }[]) if (l?.text) personLines.push({ at: l.at, text: l.text })
  if (state.parkboard?.by === 'corbin' && state.parkboard.text)
    personLines.push({ at: state.parkboard.at, text: state.parkboard.text })
  for (const t of state.thoughtLog ?? []) if (t?.from === 'person' && t.text) personLines.push({ at: t.at, text: t.text })
  for (const line of [...personLines].reverse().slice(0, 12)) {
    const text = String(line.text ?? '').trim()
    const subject = wonderThing(text, state, true)
    if (!subject) continue
    add(subject, `Corbin said: "${text.slice(0, 80)}"`, 'person')
  }

  // 4. Memories.
  for (const m of [...(state.memory ?? [])].reverse().slice(0, 10)) {
    const text = String(m?.text ?? '').trim()
    const subject = wonderThing(text, state, true)
    if (!subject) continue
    add(subject, `you remember it: "${text.slice(0, 80)}"`, 'memory')
  }

  // 5. Things he liked.
  for (const like of [...(soul?.memory?.likes ?? [])].reverse().slice(0, 8)) {
    const subject =
      tidySubject(like.thing ?? '', 5) ||
      wonderThing(like.words || '', state, false) ||
      wonderThing(like.act || '', state, false)
    if (!subject) continue
    add(subject, `you liked it: "${String(like.words || like.thing || like.act || '').slice(0, 80)}"`, 'like')
  }

  // 6. Things he imagined: his open dreams and aspirations, in his own words.
  const inner = soul?.memory?.innerLife
  for (const d of [...openDreams(inner)].reverse().slice(0, 5)) {
    const subject = wonderThing(d.words, state, false) || tidySubject(d.words, 4)
    if (!subject) continue
    add(subject, `you dream of it: "${d.words.slice(0, 80)}"`, 'imagined')
  }
  for (const a of [...activeAspirations(inner)].reverse().slice(0, 3)) {
    const subject = wonderThing(a.words, state, false) || tidySubject(a.words, 4)
    if (!subject) continue
    add(subject, `you want it: "${a.words.slice(0, 80)}"`, 'imagined')
  }

  // 7. His mood and his feelings.
  const mood = moodOf(state, now)
  add(`my ${mood.key} mood`, mood.line, 'mood')

  // 8. The sky and the time of day.
  const hour = Number.isFinite(state.hour) ? state.hour : now.getUTCHours()
  const part = hour < 5 ? 'night' : hour < 8 ? 'dawn' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 21 ? 'evening' : 'night'
  const weather = String(state.world?.weather ?? '').toLowerCase()
  const skyWord =
    weather === 'rain' ? 'rainy' : weather === 'storm' ? 'stormy' : weather === 'mist' ? 'misty' : weather === 'cloud' ? 'cloudy' : weather === 'clear' ? 'clear' : ''
  const skyName = skyWord ? `the ${skyWord} ${part} sky` : `the ${part} sky`
  add(skyName, `the sky is ${weather || 'open'} in the ${part}`, 'sky', 'middle')

  // 9. His own work: the last picture, a note, the stone.
  const painting = [...madeOf(state)].reverse().find((m) => m.kind === 'painting')
  if (painting) add(painting.title ?? 'the last picture', 'it is still wet in one corner', 'made')
  const note = [...journalOf(state)].reverse().find((j) => !j.struck)
  if (note) add('my own note', `it says: ${note.text.slice(0, 60)}`, 'note')
  const statue = statueOf(state)
  if (statue) add(`the stone, ${statue.stage} of five steps done`, 'the dust in the chisel groove', 'statue')

  // 10. Nearby yard objects: allowed, but the last choice.
  const spot = spotOf(place)
  const near = seenFrom(spot.x, spot.z, 16).filter((t) => t.kind !== 'light')
  for (const t of near) add(t.name, t.note, 'near')
  return out
}

/** One fresh real thing to wonder about now, respecting the same six-hour window. */
export function freshWonderChoice(
  state: CreatureState,
  soul: Soul | undefined,
  place: string,
  now: Date = new Date(),
): WonderOption | null {
  const options = buildWonderOptions(state, soul, place as SpotKey, now)
  const fresh = options.filter((o) => !recentWonderOf(state, o.name, now))
  return fresh.find((o) => !wonderHasTimePhrase(`${o.name} ${o.detail}`)) ?? fresh[0] ?? null
}

/**
 * Wondering about one real thing.
 *
 * A wonder starts from his own thoughts, what he read, Corbin's words, a
 * memory, a like, a dream, his mood, the sky or time of day; nearby yard
 * objects are allowed but last. A thing already open or closed in the last six
 * hours is left alone, and a different fresh subject is chosen. Every wonder
 * keeps one real question in his own words, never a bare "what is the thing?".
 */
function wonder(args: MoreArgs): MoreResult | string {
  const { state, now, soul } = args
  const options = buildWonderOptions(state, soul, args.place, now)
  const askedRaw = String(args.params.what ?? '').replace(/\s+/g, ' ').trim()
  const askedQ = String(args.params.question ?? '').replace(/\s+/g, ' ').trim()
  const asked = cleanWonderWhat(askedRaw)
  // A real-world science question is not a wonder in his small computer world.
  // Save it for the internet cafe computer so it can be looked up there, even
  // when its thing name would not pass the plain wonder-name check.
  if (askedQ && isOutsideWorldScienceQuestion(askedQ) && !IN_WORLD_WONDER_ART.test(askedQ)) {
    if (isWorthwhileQuestion(askedQ)) {
      carryQuestion(state, {
        at: now.toISOString(),
        question: askedQ,
        query: askedQ.replace(/\?/g, '').trim(),
        topic: READ_TOPIC,
      })
    }
    return 'That is a real-world fact, not a wonder in your yard or your world. Take it to the internet cafe computer and look it up there.'
  }
  if (askedRaw && !asked) return `"${askedRaw}" is not a clean thing to wonder about. Name one real thing in a few plain words.`
  if (asked && isWorldScienceTopicName(asked))
    return 'That is a real-world science topic, not a thing in your yard or your world. Take a real question to the internet cafe computer and look it up there.'
  const askedHere = Boolean(asked && wonderIsHereThing(state, asked, args.place))
  if (asked) {
    const askedPlace = wonderPlaceOf(asked, args.place)
    if (placeAllDone(state, askedPlace, now) || (wonderIsPlaceThing(asked, askedPlace) && placeAllDoneToday(state, askedPlace, now)))
      return `You have just done everything to try at ${placeLabel(askedPlace)}, so there is nothing left to try for "${asked}". Choose a different thing to wonder about.`
    if (!askedHere && lookupRepeatsWonder(state, asked, askedQ || askedRaw, now, true))
      return `You already looked up "${asked}" in the last six hours. Choose a different thing to wonder about.`
  }
  if (!options.length) return 'There is nothing near enough to wonder about.'
  const askedKey = askedHere ? '' : wonderKey(asked)
  const askedBlocked = Boolean(askedKey && recentWonderOf(state, asked, now))
  const fresh = options.filter((o) => !recentWonderOf(state, o.name, now))
  const matches = (o: WonderOption): boolean =>
    Boolean(askedKey) && (wonderKey(o.name) === askedKey || askedKey.includes(wonderKey(o.name)) || wonderKey(o.name).includes(askedKey))
  let picked: WonderOption | undefined = askedKey ? fresh.find(matches) : undefined
  if (!picked && askedKey && !askedBlocked) {
    // a real asked thing he named in his own record, even when the short form missed
    const host = state as unknown as { chat?: { from?: string; text?: string }[]; lookups?: { title?: string; learned?: string; question?: string }[] }
    const lines = [
      state.thought,
      ...(state.thoughtLog ?? []).map((t) => t.text),
      ...(host.chat ?? []).filter((c) => c.from === 'person').map((c) => c.text ?? ''),
      ...(host.lookups ?? []).map((l) => [l.title, l.learned, l.question].filter(Boolean).join(' ')),
      ...(state.memory ?? []).map((m) => m.text),
      ...(state.letters ?? []).map((l) => l.text ?? ''),
      ...(soul?.memory?.likes ?? []).map((l) => [l.thing, l.words, l.act].filter(Boolean).join(' ')),
    ]
      .filter(Boolean)
      .join(' \n ')
      .toLowerCase()
    const bare = wonderKey(asked)
    if (bare && lines.includes(bare)) {
      picked = { name: asked, detail: 'it was on your mind', source: 'thought', place: wonderPlaceOf(asked, args.place) }
    }
  }
  if (!picked) {
    const innerSources = new Set<WonderSource>(['thought', 'reading', 'person', 'memory', 'like', 'imagined', 'mood', 'sky'])
    const innerFresh = fresh.filter((o) => innerSources.has(o.source))
    picked = (innerFresh.length ? innerFresh : fresh)[0]
  }
  if (!picked) {
    return askedHere
      ? `You are standing at ${placeLabel(args.place)}; a wonder about that place or the thing under you cannot be tried there. Choose another thing to wonder about.`
      : 'You have already wondered about everything on your mind and nearby in the last six hours. Let one of them rest.'
  }
  if (wonderIsHereThing(state, picked.name, args.place))
    return `You are standing at ${placeLabel(args.place)}; you cannot wonder about the place you stand at or the thing under you. Choose another thing to wonder about.`
  const where = picked.place || wonderPlaceOf(picked.name, args.place)
  if (placeAllDone(state, where, now) || (wonderIsPlaceThing(picked.name, where) && placeAllDoneToday(state, where, now)))
    return `You have just done everything to try at ${placeLabel(where)}, so there is nothing left to try for "${picked.name}". Let it rest.`
  // A wonder keeps one plain question joined to something real from the last day.
  const question = plainWriting(askedQ)
  if (!question) return 'A wonder needs one plain question in params.question, ending with a question mark, joined to a real thing from the last day.'
  const fromDay = plainWriting(args.params.fromDay ?? '')
  const qFault = wonderQuestionFault(state, question, now, { what: picked.name, ...(fromDay ? { fromDay } : {}) })
  if (qFault) return `The wonder was refused: ${qFault}.`
  if (lookupRepeatsWonder(state, picked.name, question, now))
    return `You already looked up that question in the last six hours. Choose a different thing to wonder about.`
  const rec = addWonder(state, { what: picked.name, place: where, at: now.toISOString(), question, ...(fromDay ? { fromDay } : {}) }, now)
  if (!rec) return `You have already wondered about ${picked.name} recently. Let it rest for now.`
  // the stored wonder and the decision params say the same thing
  args.params.what = picked.name
  if (question) {
    const topic = topicFromQuestion(question)
    const log = state.thoughtLog ?? []
    if (!log.slice(-3).some((t) => t.text.trim().toLowerCase() === question.toLowerCase())) {
      state.thoughtLog = [...log, { at: now.toISOString(), text: question, from: 'him' as const, topic, source: 'wonder' as const }].slice(-400)
    }
  }
  discovered(state, now.toISOString(), `wondered about ${picked.name}`, where || args.place)
  return {
    message: `You wondered about ${picked.name}: ${picked.detail}.${question ? ` The question you keep: "${question}"` : ''} You will try something about it at ${placeLabel(where || args.place)}.`,
    changes: { wondered: picked.name, wonderPlace: where || args.place, ...(question ? { wonderQuestion: question } : {}) },
    observations: ['A wondering ends in a try at the place where the thing is.'],
  }
}

/** Stand where he is, and do nothing at all. */
function stand(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  discovered(state, now.toISOString(), `stood at ${placeLabel(args.place)} and did nothing`, args.place)
  return {
    message: `You stood at ${placeLabel(args.place)} and did nothing at all for a while.`,
    changes: { stood: args.place },
    observations: ['The yard goes on around you.'],
  }
}

/** Every small act, by name. */
export const MORE: Record<string, (args: MoreArgs) => MoreResult | string> = {
  turn,
  tidy,
  readback,
  insert,
  strike,
  prune,
  potmove,
  pickup,
  carry,
  scrape,
  readboard,
  unpin,
  sun,
  sky,
  roost,
  ponder,
  readentries: readEntries,
  watchstreet,
  wonder,
  stand,
}

// the six new landmarks each have three real jobs, all worded and run by code
for (const job of LANDMARK_JOBS) {
  ACTIVITY_OF[job.name] = job.activity
  MORE[job.name] = (args: MoreArgs) => runLandmarkJob(job.name, args.state, args.now, args.place)
}
void LANDMARK_JOB_NAMES

// the small keepsake acts: whittle, cairn, pin a mark, float a boat, tend the
// fire, weave reeds, hang a swing or feeder, touch the water, sweep the flags
for (const job of KEEPSAKE_JOBS) {
  ACTIVITY_OF[job.name] = job.activity
  MORE[job.name] = (args: MoreArgs) => runKeepsakeJob(job.name, args.state, args.now, args.place)
}

// the yard tidy acts: pick up sticks, pick up stones, pull weeds, sweep the path
// each one removes real items from state.world.tidy and updates its counts
for (const job of TIDY_JOBS) {
  ACTIVITY_OF[job.name] = job.activity
  MORE[job.name] = (args: MoreArgs) => {
    const out = runTidyAct(job.name, args.state, args.now, args.yard)
    if (!out.ok) return out.why
    return { message: out.message, changes: out.changes, observations: out.observations }
  }
}

export const MORES = Object.keys(MORE)

/** An act that did not happen is not an act. */
export type MoreOutcome = { ok: true; result: MoreResult } | { ok: false; why: string }

export function runMore(name: string, args: MoreArgs): MoreOutcome {
  const handler = MORE[name]
  if (!handler) return { ok: false, why: `"${name}" is not something you can do.` }
  const out = handler(args)
  if (typeof out === 'string') return { ok: false, why: out }
  return { ok: true, result: { ...out, observations: cleanObservationLines(out.observations) } }
}

/** Kept so a caller can build the action result without repeating the shape. */
export const moreResult = (name: string, out: MoreResult, at: string, secs: number): ActionResult => ({
  success: true,
  action: name,
  message: out.message,
  changes: out.changes,
  observations: cleanObservationLines(out.observations),
  timestamp: at,
  secs,
})

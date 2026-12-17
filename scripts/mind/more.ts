import type { ActionResult, CreatureState } from '../../shared/types'
import { spotOf, type SpotKey, type Made } from '../../shared/zoo'
import { seenFrom } from '../../shared/yard'
import { builtOf, buildOf } from '../../shared/mind'
import { statueOf } from '../../shared/statue'
import { LANDMARK_JOBS, LANDMARK_JOB_NAMES, runLandmarkJob } from '../../shared/landmarks'
import { KEEPSAKE_JOBS, runKeepsakeJob } from '../../shared/keepsakes'
import { TIDY_JOBS, runTidyAct } from '../../shared/tidy'
import { addWonder, wonderPlaceOf } from '../../shared/wonders'
import { isWorthwhileQuestion, topicFromQuestion } from '../../shared/thought-topics'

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
    message: `You stood still in the sun at ${placeLabel(args.place)} until the cold went out of your hands.`,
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
  const spot = spotOf(args.place)
  const near = seenFrom(spot.x, spot.z, 12).filter((t) => t.kind !== 'sky' && t.kind !== 'light')
  const host = state as unknown as { ponders?: { at: string; what: string }[] }
  const sitting = state.sitting && state.sitting.place === args.place ? state.sitting : null
  const prior = String(state.thought ?? '')
  // while he sits the thing he turns over is one he is not already looking at,
  // so the thought really changes from the one before
  const thing = (sitting ? near.find((t) => !prior.includes(t.name)) : null) ?? near[0]
  const what = thing?.name ?? spotOf(args.place).label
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

/**
 * Wondering about one real thing.
 *
 * A wonder must name something that is really there: a thing in the yard, one of
 * his own pictures, his notes, the stone, or the person. Nothing is invented, and
 * the wonder is remembered so that two or three of them can become one act.
 */
function wonder(args: MoreArgs): MoreResult | string {
  const { state, now } = args
  const spot = spotOf(args.place)
  const near = seenFrom(spot.x, spot.z, 16).filter((t) => t.kind !== 'light')
  const painting = [...madeOf(state)].reverse().find((m) => m.kind === 'painting')
  const note = [...journalOf(state)].reverse().find((j) => !j.struck)
  const statue = statueOf(state)
  const asked = (args.params.what ?? '').toLowerCase().trim()
  const options: { name: string; detail: string }[] = [
    ...near.map((t) => ({ name: t.name, detail: t.note })),
    ...(painting ? [{ name: painting.title ?? 'the last picture', detail: 'it is still wet in one corner' }] : []),
    ...(note ? [{ name: 'my own note', detail: `it says: ${note.text.slice(0, 60)}` }] : []),
    ...(statue ? [{ name: `the stone, ${statue.stage} of five steps done`, detail: 'the dust in the chisel groove' }] : []),
  ]
  if (!options.length) return 'There is nothing near enough to wonder about.'
  const picked =
    (asked ? options.find((o) => o.name.toLowerCase().includes(asked) || asked.includes(o.name.toLowerCase())) : null) ??
    options[(state.decisions ?? []).length % options.length]
  const where = wonderPlaceOf(picked.name, args.place)
  // A wondering can carry one real question in his own words. A bare thing
  // name is not a question, and no template question is built from it.
  const askedQ = String(args.params.question ?? '').replace(/\s+/g, ' ').trim()
  const question = isWorthwhileQuestion(askedQ) ? askedQ : ''
  addWonder(state, { what: picked.name, place: where, at: now.toISOString(), ...(question ? { question } : {}) }, now)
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
  return { ok: true, result: out }
}

/** Kept so a caller can build the action result without repeating the shape. */
export const moreResult = (name: string, out: MoreResult, at: string, secs: number): ActionResult => ({
  success: true,
  action: name,
  message: out.message,
  changes: out.changes,
  observations: out.observations ?? [],
  timestamp: at,
  secs,
})

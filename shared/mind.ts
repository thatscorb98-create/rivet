import type { CreatureState, Wish } from './types'
import { isActLabel } from './words'

/**
 * The four things that make him a person rather than a task runner, and the
 * rules for all four. Everything here is read from his file: the wishes he made,
 * the thing he is on for days, how deep he chose to think, and the day he is
 * having. Nothing is invented, and nothing here needs a model call.
 */

/* ---------------------------------------------------------------- wishes -- */

/**
 * A wish goes: he asks on his page -> the person says yes -> the next run builds
 * it into the yard -> he can use it, from the world's own list of actions.
 *
 * A wish is never gated behind the person when he can already reach it: the
 * build for a wish that is only paint or paper is the thing he already has.
 */
export type WishStatus = 'wished' | 'approved' | 'built' | 'dropped'

export type WishLive = Wish & {
  status?: WishStatus
  /** the request on his page this wish came from */
  ask?: string
  /** what was built, a key from the catalogue below */
  build?: string
  /** where it stands, and the action he uses on it */
  place?: string
  action?: string
  builtAt?: string
  /** when he carried it to another place */
  movedAt?: string
  usedAt?: string
  /** how many times he has used it */
  uses?: number
  /** the seed pot, when this wish is a pot */
  pot?: PotState
  /** how many ripe plants he has taken off it, and when */
  pickedCount?: number
  pickedAt?: string
  /** a short word about it, when it was not built or not planted for a reason */
  note?: string
  /** the stone bench, built in real stages on his plot: 0 to 3 */
  bench?: { stage: number; total: number; lastAt?: string; doneAt?: string; doneLine?: string }
  /** one plain line what now exists, when a built wish is closed */
  doneLine?: string
  /** his own plain drop line, and why, when an old wish was let go */
  dropLine?: string
  droppedAt?: string
  droppedWhy?: string
}

export type BuildKey = 'railway' | 'garden' | 'swing' | 'radio' | 'telescope' | 'monument' | 'pot' | 'bench'

export type BuildSpec = {
  key: BuildKey
  /** what it is, in his words */
  name: string
  /** where it stands, from the yard's own places */
  place: 'easel' | 'desk' | 'board' | 'seat' | 'house' | 'middle' | 'garden' | 'greenhouse'
  /** the verb, for the log and the page */
  verb: string
  /** what the model reads when it is on offer */
  line: string
  /** what it really gives him when he uses it */
  gives: string
  /** what happened, in the past, for the world's answer */
  done: string
  /** seconds one use takes */
  secs: number
  /** what his body does */
  anim: string
  tool: string
  /** what he faces */
  look: string
}

/**
 * The catalogue. Each one is a real thing with a real action, not a picture of
 * one: a railway you can ride, a garden you can water, a swing you can sit on.
 */
export const BUILDS: BuildSpec[] = [
  {
    key: 'pot',
    name: 'a seed pot you can plant in',
    place: 'greenhouse',
    verb: 'tend the seed pot',
    line: 'tend the seed pot in the greenhouse: plant a seed in it with "seed", or water it',
    gives: 'The soil is dark from the can and the stem stands a little taller than it did.',
    done: 'You tended the seed pot and set it back in the light.',
    secs: 30,
    anim: 'reach',
    tool: '',
    look: 'the seed pot',
  },
  {
    key: 'railway',
    name: 'a railway you can ride',
    place: 'middle',
    verb: 'ride the railway',
    line: 'ride the little railway round the yard, in "what": the railway',
    gives: 'The open park and the street go past at the speed of walking, with the pond and the trees in view.',
    done: 'You rode the railway once round the yard, slowly, and it did not jump the track.',
    secs: 45,
    anim: 'sit',
    tool: '',
    look: 'the track ahead',
  },
  {
    key: 'garden',
    name: 'a garden bed you can water',
    place: 'garden',
    verb: 'tend the garden',
    line: 'tend the garden bed at the garden, in "what": the garden',
    gives: 'The soil is dark where the water went, and one stem that was flat is standing up.',
    done: 'You watered the garden bed until the can was empty.',
    secs: 40,
    anim: 'reach',
    tool: 'a watering can',
    look: 'the garden bed',
  },
  {
    key: 'swing',
    name: 'a swing you can sit on',
    place: 'seat',
    verb: 'swing on the swing',
    line: 'swing on the swing by the water, in "what": the swing',
    gives: 'The seat goes out over the grass and comes back with the same small complain.',
    done: 'You swung out over the grass until the swing slowed by itself.',
    secs: 30,
    anim: 'sit',
    tool: '',
    look: 'the water going up and down',
  },
  {
    key: 'radio',
    name: 'a radio you can listen to',
    place: 'desk',
    verb: 'listen to the radio',
    line: 'listen to the radio on the desk, in "what": the radio',
    gives: 'It hums before it finds anything, then holds one station with a low string in it.',
    done: 'You listened to the radio until the string stopped.',
    secs: 30,
    anim: 'sit',
    tool: '',
    look: 'the small dial',
  },
  {
    key: 'telescope',
    name: 'a telescope you can look through',
    place: 'seat',
    verb: 'look through the telescope',
    line: 'look through the telescope by the water, in "what": the telescope',
    gives: 'One thing comes close and everything else goes quiet behind it.',
    done: 'You looked through the telescope and held it still on one thing.',
    secs: 35,
    anim: 'look',
    tool: '',
    look: 'the far side of the water',
  },
  {
    key: 'monument',
    name: 'a stone monument with your mark on it',
    place: 'middle',
    verb: 'stand at your monument',
    line: 'stand at your own monument in the middle of the yard, in "what": the monument',
    gives: 'Your own mark is cut into the stone, and the light comes off it unevenly.',
    done: 'You stood at your monument and put your hand on the cold side of it.',
    secs: 20,
    anim: 'look',
    tool: '',
    look: 'the stone',
  },
  {
    key: 'bench',
    name: 'a stone bench',
    place: 'garden',
    verb: 'build the stone bench',
    line: 'build the next real stage of the stone bench on the garden plot, in "what": the stone bench',
    gives: 'The stone bench grows one real stage: legs, then seat, then back.',
    done: 'You set the next stone stage of the bench on the garden plot.',
    secs: 40,
    anim: 'reach',
    tool: 'a chisel',
    look: 'the stone bench',
  },
]

export const BENCH_STAGES = 3

export const benchStageLine = (stage: number): string => {
  if (stage <= 1) return 'You set the two stone legs of the bench on the garden plot. The first stage stands in the grass.'
  if (stage === 2) return 'You laid the stone seat across the legs on the garden plot. The bench has a seat now.'
  return 'You set the stone back on the seat and the stone bench stands finished on the garden plot.'
}

export const buildOf = (key?: string | null): BuildSpec | null =>
  BUILDS.find((b) => b.key === key) ?? null

/**
 * What a wish turns into. The words are his, so this reads them plainly: a pot,
 * a track, a garden, a swing, a radio, a lens, or, if he asked for a thing to
 * look at, a monument. An unmade wish still becomes something he can use, never
 * a promise.
 */
export function pickBuild(text: string): BuildSpec {
  const t = text.toLowerCase()
  // a pot is a pot before it is a seed: "the dark blue pot" is pottery
  if (/\bpot\b|pottery|clay vase|terracotta/.test(t)) return buildOf('pot')!
  if (/\bbench\b/.test(t)) return buildOf('bench')!
  if (/rail|train|track|tram|locomotiv|carriage/.test(t)) return buildOf('railway')!
  if (/garden|flower|seed|plant|grow|soil|herb|vegetable/.test(t)) return buildOf('garden')!
  if (/\b(?:swing|rope|hammock)\b/.test(t)) return buildOf('swing')!
  if (/radio|music|song|sound|listen|speaker|record/.test(t)) return buildOf('radio')!
  if (/telescope|lens|star|moon|sky|look far|distance/.test(t)) return buildOf('telescope')!
  return buildOf('monument')!
}

export const wishesOf = (state: CreatureState): WishLive[] => (state.wishes ?? []) as WishLive[]

/** The things he has built and can use now. */
export const builtOf = (state: CreatureState): WishLive[] => wishesOf(state).filter((w) => w.status === 'built')

/**
 * Where a built thing really belongs. Old files still carry the pot's first plan
 * at the house; growing happens only at the garden and the greenhouse, so a pot
 * always reads at the greenhouse and a built garden bed at the garden.
 */
export const builtPlaceOf = (w: WishLive): string => {
  const spec = buildOf(w.build)
  if (spec?.key === 'pot') return 'greenhouse'
  if (spec?.key === 'garden') return 'garden'
  return spec?.place ?? w.place ?? 'middle'
}

/* ------------------------------------------------------------ obsessions -- */

/** An interest he took up, which stays with him for days and then fades. */
export type Obsession = {
  id: string
  /** what it is, in his words */
  what: string
  /** why he took it up */
  why: string
  at: string
  /** after this moment it is gone, unless he takes it up again */
  until: string
}

export const OBSESSION_DAYS = 3

export const obsessionsOf = (state: CreatureState): Obsession[] =>
  (state as unknown as { obsessions?: Obsession[] }).obsessions ?? []

export const setObsessions = (state: CreatureState, list: Obsession[]): void => {
  ;(state as unknown as { obsessions?: Obsession[] }).obsessions = list.slice(-3)
}

/**
 * A question, not a recipe. A model sometimes writes its next steps into what it
 * calls a question, and a set of instructions is not something to be on for days.
 * This is checked on what is stored, not only on what is new.
 */
export function isQuestion(text: string): boolean {
  const t = text.trim()
  if (!t) return false
  if (t.includes('?')) return true
  if (/^(what|why|how|whether|if|does|do|is|are|can|could|when|where|who|which)\b/i.test(t)) return true
  // a set of steps: several clauses, and the verbs that start them
  const clauses = t
    .split(/[—–,;]|\bthen\b/i)
    .map((c) => c.trim())
    .filter(Boolean)
  const order =
    /^(reach|pick|draw|put|take|stop|start|look|walk|write|paint|water|plant|open|close|move|hold|turn|set|go|make|add|cut|fix|check|erase|begin|finish|sit|stand)\b/i
  const steps = clauses.filter((c) => order.test(c)).length
  if (clauses.length >= 3 && steps >= 2) return false
  if (t.includes('—') && steps >= 1) return false
  return true
}

/** The ones still alive at this moment, and still questions. */
export const liveObsessions = (state: CreatureState, now: Date): Obsession[] =>
  obsessionsOf(state).filter((o) => Date.parse(o.until) > now.getTime() && o.what.trim() && isQuestion(o.what))

/* ------------------------------------------------------------------- pot -- */

/**
 * The seed pot: soil, a seed, water, and days of world time. Nothing here is
 * scripted: the growth is the hours that really passed while the pot had water,
 * and a pot left dry for a long time loses its plant.
 */
/**
 * The one pot by the house, and its name.
 *
 * Corbin's list: keep the pot named "the bean" and take "a bean" out of his
 * file. The pot is one thing and it has a name; the seed is what he put in it,
 * in his own words, and it is kept beside the name. An old file that has no name
 * on its pot reads as this one.
 */
export const POT_NAME = 'the bean'

export type PotState = {
  /** the pot's own name: there is one pot, and it is the bean */
  name?: string
  /** what he put in it, in his words */
  seed: string
  plantedAt: string
  plantedDay: number
  /** 0 to 1, and the page and the mesh both read this number */
  growth: number
  /** hours of world time credited while the pot had water */
  hoursGrown: number
  waterings: number
  /** how many times he has pinched the dry leaves off it */
  pruned?: number
  lastPrunedAt?: string | null
  lastWateredAt: string | null
  /** when the growth was last brought up to date */
  at: string
  dead: boolean
}

/** how many hours of world time one watering lasts */
export const POT_WATER_HOURS = 26
/** after this many dry hours the plant stops growing and starts to suffer */
export const POT_THIRST_HOURS = 34
/** after this many dry hours the plant is dead */
export const POT_DEATH_HOURS = 72
/** growth per watered hour: a full plant in about seven hours, not days */
export const POT_GROWTH_PER_HOUR = 0.15

export const potOf = (wish: WishLive): PotState | null => wish.pot ?? null

export function plantPot(wish: WishLive, seed: string, now: Date, day: number): PotState {
  const pot: PotState = {
    name: POT_NAME,
    seed: seed.replace(/\s+/g, ' ').trim().slice(0, 40) || 'a seed',
    plantedAt: now.toISOString(),
    plantedDay: day,
    growth: 0,
    hoursGrown: 0,
    waterings: 1,
    lastWateredAt: now.toISOString(),
    at: now.toISOString(),
    dead: false,
  }
  wish.pot = pot
  return pot
}

export function waterPot(wish: WishLive, now: Date): PotState | null {
  const pot = wish.pot ?? null
  if (!pot) return null
  pot.waterings += 1
  pot.lastWateredAt = now.toISOString()
  return pot
}

/** How long the pot has been without water, in hours, at this moment. */
export function dryHours(pot: PotState, now: Date): number {
  const from = pot.lastWateredAt ?? pot.plantedAt
  return Math.max(0, (now.getTime() - Date.parse(from)) / 3_600_000)
}

/**
 * Bring the growth up to date with the time that really passed. Only hours with
 * water in the pot count, and a plant that has been dry too long dies.
 */
export function growPot(pot: PotState, now: Date): PotState {
  const since = Math.max(0, (now.getTime() - Date.parse(pot.at)) / 3_600_000)
  pot.at = now.toISOString()
  if (pot.dead || since <= 0) return pot
  const dry = dryHours(pot, now)
  if (dry >= POT_DEATH_HOURS) {
    pot.dead = true
    pot.growth = Math.max(0, Math.round((pot.growth - 0.2) * 100) / 100)
    return pot
  }
  if (dry > POT_THIRST_HOURS) return pot
  if (dry > POT_WATER_HOURS) {
    // it drinks what is left, more slowly
    pot.growth = Math.min(1, pot.growth + since * POT_GROWTH_PER_HOUR * 0.4)
    pot.hoursGrown += since
    return pot
  }
  pot.growth = Math.min(1, pot.growth + since * POT_GROWTH_PER_HOUR)
  pot.hoursGrown += since
  return pot
}

/** What the pot is doing, in one line, for the observation and the page. */
export function potLine(wish: WishLive, now: Date): string {
  const pot = wish.pot
  if (!pot) return 'The pot is empty and there is nothing in it yet.'
  const grown = Math.round(pot.growth * 100)
  if (pot.dead) return `The seed pot is dead. What you planted ("${pot.seed}") went dry for too long.`
  const dry = Math.round(dryHours(pot, now))
  const state = dry > POT_THIRST_HOURS ? 'and it is suffering from the dry' : dry > POT_WATER_HOURS ? 'and it is getting dry' : 'and the soil is still dark'
  return `The seed pot: "${pot.seed}", grown ${grown} of 100, watered ${pot.waterings} times, ${dry} hours since the last water ${state}.`
}

/** Take one up. The same words do not stack; the newest three are kept. */
export function startObsession(state: CreatureState, what: string, why: string, now: Date): Obsession | null {
  const text = what.replace(/\s+/g, ' ').trim().slice(0, 90)
  if (text.split(' ').length < 2) return null
  const live = obsessionsOf(state)
  if (live.some((o) => o.what.toLowerCase() === text.toLowerCase())) return null
  const made: Obsession = {
    id: `o-${now.getTime()}`,
    what: text,
    why: why.replace(/\s+/g, ' ').trim().slice(0, 90),
    at: now.toISOString(),
    until: new Date(now.getTime() + OBSESSION_DAYS * 86_400_000).toISOString(),
  }
  setObsessions(state, [...live, made])
  return made
}

/** Drop the ones whose time is up. Returns what went, for the log. */
export function fadeObsessions(state: CreatureState, now: Date): Obsession[] {
  const all = obsessionsOf(state)
  const gone = all.filter((o) => Date.parse(o.until) <= now.getTime())
  if (gone.length) setObsessions(state, all.filter((o) => Date.parse(o.until) > now.getTime()))
  return gone
}

/* --------------------------------------------------------- thought limit -- */

export type ThoughtLimit = 'short' | 'normal' | 'deep'

export type LimitRule = {
  /** the word he chose */
  word: string
  /** what it means for the block */
  line: string
  /** seconds added to every act: fewer decisions when it is positive */
  addSecs: number
  /** the most decisions a block may have at this pace */
  maxDecisions: number
}

export const LIMITS: Record<ThoughtLimit, LimitRule> = {
  short: {
    word: 'short',
    line: 'You chose short thinking this week: few decisions, and each one lasts. Do the thing in front of you and stay with it.',
    addSecs: 25,
    maxDecisions: 5,
  },
  normal: {
    word: 'normal',
    line: 'You chose ordinary thinking: a decision every half minute or so, as it comes.',
    addSecs: 0,
    maxDecisions: 12,
  },
  deep: {
    word: 'deep',
    line: 'You chose deep thinking: short acts, more of them, and you look before you move. A thought may take longer.',
    addSecs: -8,
    maxDecisions: 15,
  },
}

const isLimit = (v: unknown): v is ThoughtLimit => v === 'short' || v === 'normal' || v === 'deep'

export const thoughtLimitOf = (state: CreatureState): ThoughtLimit => {
  const raw = (state as unknown as { thoughtLimit?: unknown }).thoughtLimit
  return isLimit(raw) ? raw : 'normal'
}

export const setThoughtLimit = (state: CreatureState, limit: ThoughtLimit): void => {
  ;(state as unknown as { thoughtLimit?: ThoughtLimit }).thoughtLimit = limit
}

export const limitRuleOf = (state: CreatureState): LimitRule => LIMITS[thoughtLimitOf(state)]

/* --------------------------------------------------------------- low day -- */

/** A day that is simply low. It is in the numbers before it is in the words. */
export type LowDay = {
  day: number
  at: string
  /** 0 to 1: how low the numbers are */
  level: number
  /** the numbers it came from, in plain words */
  note: string
}

export const lowDayOf = (state: CreatureState): LowDay | null =>
  ((state as unknown as { lowDay?: LowDay | null }).lowDay ?? null)

export const setLowDay = (state: CreatureState, low: LowDay | null): void => {
  ;(state as unknown as { lowDay?: LowDay | null }).lowDay = low
}

/**
 * Read the day from his own feelings. Only the numbers decide: joy and calm low
 * together make a low day, and nothing else does. No model, no guess.
 */
export function readLowDay(state: CreatureState, now: Date): LowDay | null {
  const f = state.feelings
  if (!f) return null
  const level = Math.round((0.45 * (1 - f.joy) + 0.3 * (1 - f.calm) + 0.25 * (1 - f.energy)) * 100) / 100
  if (level < 0.45) return null
  return {
    day: state.day,
    at: now.toISOString(),
    level,
    note: `joy ${Math.round(f.joy * 100)}, calm ${Math.round(f.calm * 100)}, energy ${Math.round(f.energy * 100)}, out of 100`,
  }
}

export const lowDayLine = (low: LowDay): string =>
  `Today is one of the low ones (${low.note}). It is not a reason to stop. You may be flat, short, or quiet, and you may say so. Do not dress it up as a good day.`

/* ------------------------------------------------- thoughts and actions --- */

export type HisEntry = { at: string; kind: 'thought' | 'action'; text: string; topic?: string; source?: string }

const msAt = (iso: string): number => {
  const t = Date.parse(iso)
  return Number.isFinite(t) ? t : 0
}

/**
 * His thoughts and his actions, in one list, in true time order, newest last.
 *
 * A thought is a line he wrote in his own log. An action is a thing the world
 * confirmed he did, in the world's own words. The two are merged by their own
 * timestamps, never by the order they happen to sit in the file, and the same
 * line at the same second is kept once. A line the person wrote is not his
 * thought and is not in this list.
 */
export function hisList(state: CreatureState, max = 60): HisEntry[] {
  const out: HisEntry[] = []
  const seen = new Set<string>()
  const push = (e: HisEntry): void => {
    const key = `${e.at}|${e.kind}|${e.text}`
    if (seen.has(key)) return
    seen.add(key)
    out.push(e)
  }
  for (const t of state.thoughtLog ?? []) {
    const text = (t.text ?? '').replace(/\s+/g, ' ').trim()
    if (!text || t.from === 'person') continue
    // the name of an act is not a thought, and it is never shown as one
    if (isActLabel(text)) continue
    push({
      at: t.at,
      kind: 'thought',
      text,
      ...(t.topic ? { topic: t.topic } : {}),
      ...(t.source ? { source: t.source } : {}),
    })
  }
  // A note is his thought, written down at the desk. It is read from the note
  // itself, so the list shows the same words at the same time the notepad shows
  // them, and never a second version of the line in the world's words.
  for (const j of state.journal ?? []) {
    const text = (j.text ?? '').replace(/\s+/g, ' ').trim()
    if (!text || isActLabel(text)) continue
    push({ at: j.at, kind: 'thought', text })
  }
  for (const d of (state.decisions ?? []) as { at?: string; result?: string; ok?: boolean; action?: string }[]) {
    if (d.ok === false) continue
    // the act of writing is the note: one line, in his words, already in the list
    if (d.action === 'write') continue
    const text = (d.result ?? '').replace(/\s+/g, ' ').trim().slice(0, 160)
    if (!text || !d.at) continue
    push({ at: d.at, kind: 'action', text })
  }
  out.sort((a, b) => msAt(a.at) - msAt(b.at))
  // the same thing said or done again and again is one line in the list: the
  // newest of the run stands for it, so a repeated act cannot fill the sheet
  const kept: HisEntry[] = []
  for (const e of out) {
    const before = kept[kept.length - 1]
    if (before && before.kind === e.kind && before.text === e.text) {
      kept[kept.length - 1] = e
      continue
    }
    kept.push(e)
  }
  return kept.slice(-max)
}

/**
 * How long ago something really happened, in plain words.
 *
 * Corbin saw every line in the thoughts and actions list say "0 s ago". The
 * reason was the clock: an act carried the block's own time, which can stand in
 * the future of the wall clock while the page is still playing the block, and a
 * negative age was shown as zero. An age is never negative and never rounded
 * into a lie here: a time ahead of now is "just now", and past it the line
 * counts in minutes, hours and days.
 */
export function timeAgo(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return 'no time'
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return 'no time'
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 45) return 'just now'
  if (s < 90) return '1 min ago'
  const min = Math.round(s / 60)
  if (min < 60) return `${min} min ago`
  const hours = Math.round(min / 60)
  if (hours < 24) return hours === 1 ? '1 h ago' : `${hours} h ago`
  const days = Math.round(hours / 24)
  return days === 1 ? '1 day ago' : `${days} days ago`
}

/**
 * The clock on the page, from the hour in his file and the time since the page
 * loaded that hour. Never anchored to the newest write, so it ticks every second
 * even when his file sits still for ten minutes.
 *
 * One hour of his day is one real hour, so a real second is a second of his, and
 * the header shows the seconds: the person can see it move.
 */
export function clockAt(
  hour: number,
  day: number,
  msSince: number,
  dayHours: number = 24,
): { day: number; hh: number; mm: number; ss: number } {
  const rate = Number.isFinite(dayHours) && dayHours > 0 ? 24 / dayHours : 1
  const h = (Number.isFinite(hour) ? hour : 12) + (Math.max(0, Number.isFinite(msSince) ? msSince : 0) / 3_600_000) * rate
  let d = Number.isFinite(day) ? day : 1
  // whole seconds, read from the total: a float hour of 18.15 is 18:09:00
  let secs = Math.round(h * 3600)
  while (secs >= 86_400) {
    secs -= 86_400
    d += 1
  }
  while (secs < 0) {
    secs += 86_400
    d -= 1
  }
  return { day: d, hh: Math.floor(secs / 3600), mm: Math.floor(secs / 60) % 60, ss: secs % 60 }
}

import type { CreatureState, Wish } from './types'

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
export type WishStatus = 'wished' | 'approved' | 'built'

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
  usedAt?: string
  /** how many times he has used it */
  uses?: number
}

export type BuildKey = 'railway' | 'garden' | 'swing' | 'radio' | 'telescope' | 'monument'

export type BuildSpec = {
  key: BuildKey
  /** what it is, in his words */
  name: string
  /** where it stands, from the yard's own places */
  place: 'easel' | 'desk' | 'board' | 'seat' | 'house' | 'middle'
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
    key: 'railway',
    name: 'a railway you can ride',
    place: 'middle',
    verb: 'ride the railway',
    line: 'ride the little railway round the yard, in "what": the railway',
    gives: 'The yard goes past at the speed of walking, and the fence counts itself off in posts.',
    done: 'You rode the railway once round the yard, slowly, and it did not jump the track.',
    secs: 45,
    anim: 'sit',
    tool: '',
    look: 'the track ahead',
  },
  {
    key: 'garden',
    name: 'a garden bed you can water',
    place: 'house',
    verb: 'tend the garden',
    line: 'tend the garden by the house, in "what": the garden',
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
]

export const buildOf = (key?: string | null): BuildSpec | null =>
  BUILDS.find((b) => b.key === key) ?? null

/**
 * What a wish turns into. The words are his, so this reads them plainly: a track,
 * a garden, a swing, a radio, a lens, or, if he asked for a thing to look at, a
 * monument. An unmade wish still becomes something he can use, never a promise.
 */
export function pickBuild(text: string): BuildSpec {
  const t = text.toLowerCase()
  if (/rail|train|track|tram|locomotiv|carriage/.test(t)) return buildOf('railway')!
  if (/garden|flower|seed|plant|grow|soil|herb|vegetable/.test(t)) return buildOf('garden')!
  if (/swing|rope|hammock/.test(t)) return buildOf('swing')!
  if (/radio|music|song|sound|listen|speaker|record/.test(t)) return buildOf('radio')!
  if (/telescope|lens|star|moon|sky|look far|distance/.test(t)) return buildOf('telescope')!
  return buildOf('monument')!
}

export const wishesOf = (state: CreatureState): WishLive[] => (state.wishes ?? []) as WishLive[]

/** The things he has built and can use now. */
export const builtOf = (state: CreatureState): WishLive[] => wishesOf(state).filter((w) => w.status === 'built')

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

/** The ones still alive at this moment. */
export const liveObsessions = (state: CreatureState, now: Date): Obsession[] =>
  obsessionsOf(state).filter((o) => Date.parse(o.until) > now.getTime() && o.what.trim())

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

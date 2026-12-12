export type Need = 'rest' | 'curiosity' | 'company' | 'making' | 'quiet'

export const NEEDS: Need[] = ['rest', 'curiosity', 'company', 'making', 'quiet']

export const NEED_LABELS: Record<Need, string> = {
  rest: 'rest',
  curiosity: 'curiosity',
  company: 'company',
  making: 'making',
  quiet: 'quiet',
}

export type GarmentKey = 'none' | 'apron' | 'raincoat' | 'partyhat' | 'scarf'

export type Garment = {
  key: GarmentKey
  name: string
  /** one line for the model, in the manifest */
  line: string
}

export const WARDROBE: Garment[] = [
  { key: 'none', name: 'nothing', line: 'bare metal, as he was made' },
  { key: 'apron', name: 'the work apron', line: 'canvas apron, pockets full of screws' },
  { key: 'raincoat', name: 'the rain coat', line: 'a long oilskin coat, hood up when it storms' },
  { key: 'partyhat', name: 'the party hat', line: 'a paper cone with a bobble on top, for no reason at all' },
  { key: 'scarf', name: 'the scarf', line: 'a knit scarf, one end always loose' },
]

export type MemoryKind = 'act' | 'quiet' | 'sleep' | 'wake' | 'heard' | 'dress' | 'plan'

export type MemoryEntry = {
  at: string
  kind: MemoryKind
  text: string
}

export type Letter = {
  at: string
  from: 'owner'
  text: string
  /** null until the workflow has answered */
  reply: string | null
  repliedAt?: string
}

/** The six repairs in the house. Each one is a thing in the 3D scene. */
export type RepairKey =
  | 'benchscrew'
  | 'wireends'
  | 'porchjoint'
  | 'doorhinge'
  | 'windowpane'
  | 'downpipe'

export type Repair = {
  key: RepairKey
  fixed: boolean
  /** UTC ISO of the moment it was fixed, or null */
  at: string | null
}

/** One finished thing, for the page's list. Written by the tick only. */
export type Done = {
  at: string
  text: string
  /** true when it was one of the house repairs */
  repair?: boolean
}

/** Where he stands, in the world's own coordinates. Written by the tick. */
export type Spot = { x: number; z: number }

/** How a block of ten minutes went. `running` is the only one the page counts down. */
export type PlanOutcome = 'running' | 'done' | 'partly' | 'abandoned'

/**
 * A block of time: a goal, a few small steps, and the move he starts with.
 * The moves are still the real actions. This is the plan above them.
 */
export type Plan = {
  /** what the ten minutes are for, in a few words */
  goal: string
  /** two or three small steps, in order */
  steps: string[]
  /** the step he is on */
  step: number
  /** the move he plans to use, by key */
  move: string
  /** UTC ISO. Timestamps are always UTC; only the reading of them is local */
  startedAt: string
  endsAt: string
  outcome: PlanOutcome
  /** what he means to do after this block, in his own few words. Empty when he did not say */
  after?: string
  /** the review line, or why the plan changed */
  note: string
}

export type Review = { at: string; outcome: PlanOutcome; text: string }

export type CreatureState = {
  version: 1
  name: string
  born: string
  day: number
  mood: number
  energy: number
  needs: Record<Need, number>
  wearing: GarmentKey
  /** short phrase, shown on the page and read out to the model */
  activity: string
  /** which place on the island he stands at */
  place: string
  /** the same place as world coordinates, so the page puts him exactly there */
  spot: Spot
  /** true when that place is inside the house */
  indoors: boolean
  /** the house: which of the six repairs are done */
  house: { repairs: Repair[] }
  /** the last few things he finished, newest last */
  finished: Done[]
  facing: number
  /** the hour of his day, 0-23, in his own time zone */
  hour: number
  /** his local date, YYYY-MM-DD, so the day turns over at his midnight */
  localDate: string
  /** the action he took on the last tick, which rests for a while after */
  lastAction: string
  /** what the world answered, in words. Also what he remembers. */
  lastResult: string
  /** what he last said. Empty when he has not spoken since waking. */
  thought: string
  thoughtAt: string | null
  /** true when the last model call did not answer. The page shows this, not a made-up line. */
  resting: boolean
  sleeping: boolean
  lastTick: string
  ticks: number
  /** what he last wore, so a change can be noticed */
  wornSince?: string
  plan: Plan | null
  lastReview: Review | null
  memory: MemoryEntry[]
  letters: Letter[]
}

export type Decision = {
  consider: string
  action: string
  dress?: GarmentKey
  because: string
  say: string
  /** how the last block went, in his words */
  review?: string
  outcome?: PlanOutcome | 'keep'
  /** the next block, or a changed one */
  goal?: string
  steps?: string[]
  /** what he means to do after this block */
  after?: string
}

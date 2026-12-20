import type { CreatureState } from './types'
import { buildOf, builtOf, potLine, POT_GROWTH_PER_HOUR, POT_THIRST_HOURS, POT_WATER_HOURS } from './mind'
import { statueOf, statueParts, statueWords, STATUE_STAGES } from './statue'
import type { LandmarkState } from './landmarks'
import type { LookupRecord } from './lookup'
import type { KeepsakeState } from './keepsakes'
import { initialTidy, type TidyRecord } from './tidy'
import { sandboxCopy, sandboxOf, type SandboxWork } from './sandbox'
import { SPOTS } from './zoo'
import { THINGS } from './yard'

/**
 * The world he has really changed, in one record the page reads.
 *
 * Corbin's tenth piece: every real change is stored, is visible on a phone, and
 * stays. The things themselves still live where they are made (the statue in the
 * sand, the pot on the wish it was built from, the beds in this record), and this
 * file keeps the true picture of all of them in `state.world`, written in the
 * same act that changed them. Nothing here is a copy that only lives for one
 * block: it is written into his file by the save that follows every act.
 */

/** One ripe thing he took off a row: what it was and when, kept with the row. */
export type BedHarvest = { what: string; at: string; bed: string; grown: number }

/** One row of the garden. It holds one plant at a time and it really grows. */
export type BedState = {
  /** the row's own name, so a line about it names it */
  name: string
  /** what is planted, in his words. Empty when the row is bare */
  seed: string
  plantedAt: string | null
  growth: number
  hoursGrown: number
  waterings: number
  lastWateredAt: string | null
  /** how many times he has tended the row and when the last tend was */
  tends: number
  lastTendedAt: string | null
  /** when the growth was last brought up to date */
  at: string
  /** how many times he has taken a ripe plant off this row */
  picked: number
  pickedAt: string | null
  /** every picked thing from this row: what was taken and when */
  harvests: BedHarvest[]
}

/** The two rows that stand at the garden bed, in the yard's own words. */
export const BED_NAMES = ['the bean row', 'the green row']

/** After this many dry hours a row stops growing and starts to suffer. */
export const BED_THIRST_HOURS = POT_THIRST_HOURS
/** A row left dry this long loses what it had. */
export const BED_LOSE_HOURS = 96
/** Growth this far means the plant is ripe and may be picked. */
export const RIPE_AT = 0.9
/**
 * The real stages of a garden row, in wet growing hours. Seeded lasts one wet
 * hour, sprout lasts two, grown lasts three, and at six wet hours the plant is
 * ripe. A ripe plant holds on the row until he picks it.
 */
export const GARDEN_STAGE_HOURS = { seeded: 1, sprout: 2, grown: 3 } as const
/** One tend loosens the soil and moves the plant about half an hour along. */
export const GARDEN_TEND_HOURS = 0.5
/** Growth added by one real tend. */
export const GARDEN_TEND_BOOST = Math.round(POT_GROWTH_PER_HOUR * GARDEN_TEND_HOURS * 1000) / 1000
/** The stage a row is in: bare, seeded, sprout, grown or ripe. */
export type BedStageKey = 'bare' | 'seeded' | 'sprout' | 'grown' | 'ripe'

export type WorldPot = {
  name: string
  seed: string
  /** the stage in words, as the page and the pot itself show it */
  stage: string
  growth: number
  /** the water in the soil, 0 to 1, from the hours since the last can */
  wet: number
  ripe: boolean
  dead: boolean
  picked: number
}

export type WorldStatue = {
  subject: string
  reason: string
  stage: number
  of: number
  /** what the stone looks like now, in his own words */
  words: string
  height: number
  pieces: number
  head: boolean
  arms: boolean
  finished: boolean
  doneAt: string | null
}

export type WorldBed = BedState & { stage: BedStageKey; stageWords: string; ripe: boolean }

export type WorldRecord = {
  weather: string
  light: number
  raised: unknown[]
  plants: unknown[]
  builds: { key: string; name: string; place: string }[]
  last: string
  /** the statue in the sand: its step, its shape and whether it is finished */
  stat: WorldStatue | null
  /** the rows of the garden bed, each with its stage, its growth and its harvests */
  garden: WorldBed[]
  /** the seed pots, each with its plant, its water and whether it is ripe */
  pots: WorldPot[]
  /** when this record was last written from what really happened */
  at: string
  /** real work done at the places, newest last: weed, rake, stack, porch, lakeside, line */
  work?: { at: string; act: string; place: string; note: string }[]
  /** today's chore counts, keyed by the calendar day so lifetime counters never close a chore */
  choresToday?: { day: string; counts: Record<string, number> }
  /** how many pieces of wood lie stacked by the garden */
  wood?: number
  /** how many lines he has added to a picture on the studio canvas */
  lines?: number
  /** the six new landmarks: each job changes its own counters and flags here */
  landmarks?: LandmarkState
  /** the small things he makes and keeps at the places he visits */
  keepsakes?: KeepsakeState
  /** the real clutter in the yard and the tidy job that clears it */
  tidy?: TidyRecord
  /** the sandbox work, mirrored from state.sandbox with holes, mounds and tools */
  sandbox?: SandboxWork
  /** the real place list, written from SPOTS so chat and tests read it from state */
  places?: { key: string; label: string }[]
  /** the real object names, written from THINGS so chat never invents one */
  objects?: string[]
  /** what he looked up at the internet cafe, newest last */
  lookups?: LookupRecord[]
}

const host = (state: CreatureState): { beds?: BedState[]; bedPicks?: number } => state as unknown as { beds?: BedState[] }

/** The rows of the garden, made once and kept after that. */
export function bedsOf(state: CreatureState): BedState[] {
  const h = host(state)
  if (!Array.isArray(h.beds) || !h.beds.length) {
    h.beds = BED_NAMES.map((name) => ({
      name,
      seed: '',
      plantedAt: null,
      growth: 0,
      hoursGrown: 0,
      waterings: 0,
      lastWateredAt: null,
      tends: 0,
      lastTendedAt: null,
      at: new Date(0).toISOString(),
      picked: 0,
      pickedAt: null,
      harvests: [],
    }))
  }
  // an older saved row has no tend count or harvest record yet
  for (const bed of h.beds) {
    if (typeof bed.tends !== 'number') bed.tends = 0
    if (bed.lastTendedAt === undefined) bed.lastTendedAt = null
    if (!Array.isArray(bed.harvests)) bed.harvests = []
  }
  return h.beds
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, Math.round(n * 1000) / 1000))
const hours = (from: string | null, now: Date): number =>
  from ? Math.max(0, (now.getTime() - Date.parse(from)) / 3_600_000) : Number.POSITIVE_INFINITY

/** The water in a row or a pot, 0 when the soil is dry and 1 just after a can. */
export function wetOf(lastWateredAt: string | null, now: Date): number {
  const dry = hours(lastWateredAt, now)
  if (!Number.isFinite(dry)) return 0
  return clamp01(1 - dry / (POT_WATER_HOURS * 1.5))
}

/** How long a row has been dry, in hours. */
export const dryBedHours = (bed: BedState, now: Date): number => {
  const h = hours(bed.lastWateredAt ?? bed.plantedAt, now)
  return Number.isFinite(h) ? h : 0
}

/** Bring a row's growth up to date with the time that really passed. */
export function growBed(bed: BedState, now: Date): BedState {
  const since = Math.max(0, (now.getTime() - Date.parse(bed.at || new Date(0).toISOString())) / 3_600_000)
  bed.at = now.toISOString()
  if (!bed.seed || since <= 0) return bed
  const dry = dryBedHours(bed, now)
  if (dry >= BED_LOSE_HOURS) {
    bed.growth = Math.max(0, Math.round((bed.growth - 0.35) * 100) / 100)
    return bed
  }
  if (dry > BED_THIRST_HOURS) return bed
  const rate = dry > POT_WATER_HOURS ? 0.4 : 1
  bed.growth = Math.min(1, bed.growth + since * POT_GROWTH_PER_HOUR * rate)
  bed.hoursGrown += since
  return bed
}

/** True when the row holds a plant that is ready to be taken. */
export const bedRipe = (bed: BedState): boolean => Boolean(bed.seed) && bed.growth >= RIPE_AT

/** What the row is doing, in one line that would read differently before and after. */
export function bedLine(bed: BedState, now: Date): string {
  if (!bed.seed) return `${bed.name} is bare soil, ready for a seed.`
  const grown = Math.round(bed.growth * 100)
  if (bedRipe(bed)) return `${bed.name}: ${bed.seed}, ripe and ready to pick (${grown} of 100).`
  const dry = Math.round(dryBedHours(bed, now))
  const thirst = dry > BED_THIRST_HOURS ? 'the soil is dry and it has stopped growing' : dry > POT_WATER_HOURS ? 'the soil is getting dry' : 'the soil is still dark'
  return `${bed.name}: ${bed.seed}, grown ${grown} of 100, and ${thirst}.`
}

/** The stage of a row, as a key the page and the record can both read. */
export function bedStageKey(bed: BedState): BedStageKey {
  if (!bed.seed) return 'bare'
  if (bed.growth >= RIPE_AT) return 'ripe'
  if (bed.growth >= 0.45) return 'grown'
  if (bed.growth >= 0.15) return 'sprout'
  return 'seeded'
}

/** The stage of a row's plant, in words: the page and the record name the same thing. */
export function bedStageOf(bed: BedState): string {
  switch (bedStageKey(bed)) {
    case 'bare':
      return 'bare soil'
    case 'ripe':
      return 'ripe, with the food ready to pick'
    case 'grown':
      return 'a leafy plant standing up'
    case 'sprout':
      return 'a sprout with two leaves open'
    default:
      return 'a seed under the soil'
  }
}

/** Put one seed in a named row. */
export function plantBed(bed: BedState, seed: string, now: Date): BedState {
  bed.seed = seed.replace(/\s+/g, ' ').trim().slice(0, 40) || 'a seed'
  bed.plantedAt = now.toISOString()
  bed.growth = 0
  bed.hoursGrown = 0
  bed.waterings = 1
  bed.lastWateredAt = now.toISOString()
  bed.tends = 0
  bed.lastTendedAt = null
  bed.at = now.toISOString()
  return bed
}

/** One can over a row. */
export function waterBed(bed: BedState, now: Date): BedState {
  bed.waterings += 1
  bed.lastWateredAt = now.toISOString()
  bed.at = now.toISOString()
  return bed
}

/** Tending loosens the soil and moves a growing plant a little along. */
export function tendBed(bed: BedState, now: Date): BedState {
  growBed(bed, now)
  bed.tends += 1
  bed.lastTendedAt = now.toISOString()
  const dry = dryBedHours(bed, now)
  if (bed.seed && bed.growth < RIPE_AT && dry <= BED_THIRST_HOURS) {
    bed.growth = Math.min(1, Math.round((bed.growth + GARDEN_TEND_BOOST) * 1000) / 1000)
    bed.hoursGrown += GARDEN_TEND_HOURS
  }
  bed.at = now.toISOString()
  return bed
}

/** Take the ripe plant off a row and leave the soil bare and ready again. */
export function pickBed(bed: BedState, now: Date): BedState {
  if (bed.seed) {
    bed.harvests = bed.harvests ?? []
    bed.harvests.push({ what: bed.seed, at: now.toISOString(), bed: bed.name, grown: bed.growth })
  }
  bed.picked += 1
  bed.pickedAt = now.toISOString()
  bed.seed = ''
  bed.growth = 0
  bed.hoursGrown = 0
  bed.plantedAt = null
  bed.tends = 0
  bed.lastTendedAt = null
  bed.at = now.toISOString()
  return bed
}

/** The stage of a pot's plant in words, from its own growth. */
export function potStageWords(growth: number): string {
  const g = Number.isFinite(growth) ? growth : 0
  if (g >= 0.9) return 'pods with beans filling them'
  if (g >= 0.7) return 'pods hanging on the stalk'
  if (g >= 0.45) return 'a stalk with buds'
  if (g >= 0.2) return 'two leaves open'
  if (g > 0.02) return 'one green shoot'
  return 'a seed under the wet soil'
}

/** The statue, as the record keeps it: the step, the shape and the finish. */
export function statueRecord(state: CreatureState): WorldStatue | null {
  const statue = statueOf(state)
  if (!statue) return null
  const stage = Math.max(0, Math.min(STATUE_STAGES, Math.floor(statue.stage)))
  const parts = statueParts(stage)
  return {
    subject: statue.subject ?? '',
    reason: statue.reason ?? '',
    stage,
    of: STATUE_STAGES,
    words: statueWords(stage),
    height: parts.height,
    pieces: parts.pieces,
    head: parts.head,
    arms: parts.arms,
    finished: stage >= STATUE_STAGES,
    doneAt: statue.doneAt ?? null,
  }
}

/**
 * Write the true world into `state.world`, from the things themselves.
 *
 * Called at the end of every act that really happened, and once when a run
 * starts, so the page always reads a record that was written after the change
 * and never a number that only lived for one block.
 */
export function syncWorld(state: CreatureState, now: Date, last = ''): WorldRecord {
  const beds = bedsOf(state)
  for (const bed of beds) {
    growBed(bed, now)
    const wb = bed as WorldBed
    wb.stage = bedStageKey(bed)
    wb.stageWords = bedStageOf(bed)
    wb.ripe = bedRipe(bed)
  }
  const garden: WorldBed[] = beds as WorldBed[]
  const pots: WorldPot[] = builtOf(state)
    .filter((w) => buildOf(w.build)?.key === 'pot')
    .map((w) => ({
      name: w.pot?.name ?? 'the bean',
      seed: w.pot?.seed ?? '',
      stage: w.pot ? potStageWords(w.pot.growth) : 'empty pot',
      growth: w.pot?.growth ?? 0,
      wet: wetOf(w.pot?.lastWateredAt ?? null, now),
      ripe: Boolean(w.pot) && (w.pot?.growth ?? 0) >= RIPE_AT && !w.pot?.dead,
      dead: Boolean(w.pot?.dead),
      picked: w.pickedCount ?? 0,
    }))
  const old = state.world
  const record: WorldRecord = {
    weather: old?.weather ?? 'clear',
    light: old?.light ?? 0.5,
    raised: old?.raised ?? [],
    plants: old?.plants ?? [],
    builds: builtOf(state).map((w) => {
      const spec = buildOf(w.build)
      return { key: w.build ?? '', name: spec?.name ?? '', place: spec?.place ?? w.place ?? '' }
    }),
    last: last || old?.last || '',
    stat: statueRecord(state),
    garden,
    pots,
    at: now.toISOString(),
    work: (old as unknown as WorldRecord | undefined)?.work ?? [],
    choresToday: (old as unknown as WorldRecord | undefined)?.choresToday,
    wood: (old as unknown as WorldRecord | undefined)?.wood ?? 0,
    lines: (old as unknown as WorldRecord | undefined)?.lines ?? 0,
    landmarks: (old as unknown as WorldRecord | undefined)?.landmarks ?? {},
    keepsakes: (old as unknown as WorldRecord | undefined)?.keepsakes ?? {},
    tidy: (old as unknown as WorldRecord | undefined)?.tidy ?? initialTidy(),
    sandbox: sandboxCopy(sandboxOf(state)),
    places: SPOTS.map((s) => ({ key: s.key, label: s.label })),
    objects: THINGS.map((t) => t.name),
    lookups: state.lookups ?? (old as unknown as WorldRecord | undefined)?.lookups ?? [],
  }
  state.world = record as unknown as CreatureState['world']
  return record
}

/** The pot's own line, for the world's answer about it. */
export const potRecordLine = (pot: WorldPot): string =>
  pot.seed
    ? `The pot holds ${pot.seed}, at ${Math.round(pot.growth * 100)} of 100,${pot.ripe ? ' ripe and ready to pick' : ` water ${Math.round(pot.wet * 100)} of 100`}.`
    : 'The pot is empty, and the soil is ready for a seed.'

/** Kept for callers that need the plain pot words without the wish. */
export const potWordsOf = potLine

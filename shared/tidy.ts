import type { SpotKey } from './zoo'

/**
 * The yard's real clutter, and the tidy job that clears it.
 *
 * Corbin said on 2026-12-15: "he has a garden but he's planting he's seeds
 * anywhere which is okay but when I told him to clean his yard up he isn't".
 * This is the yard record behind "clean the yard": real sticks, stones and weeds
 * at real positions, a path that is either dirty or swept, and four acts that
 * remove the things and change the record. The page draws the remaining items
 * from this same record, so the picture and the state agree.
 */

export type TidyKind = 'stick' | 'stone' | 'weed'

export type TidyItem = {
  id: string
  kind: TidyKind
  /** the place it lies at, so a line can name where it was picked up */
  place: SpotKey
  x: number
  z: number
}

export type TidyCounts = {
  sticks: number
  stones: number
  weeds: number
  pathSwept: boolean
}

export type TidyJob = {
  active: boolean
  /** who asked for it: 'person' when Corbin typed the chat line */
  by: string
  /** his own line, exactly as it came in */
  text: string
  startedAt: string
  doneAt: string | null
  /** real tidy acts done for this job */
  acts: number
  /** blocks that did a tidy act for this job */
  blocks: number
  /** the block startedAt of the last tidy act, so one block does one */
  block: string
}

export type TidyRecord = {
  /** what the yard held before the first tidy act */
  before: TidyCounts
  /** what the yard holds now, written after every real act */
  after: TidyCounts
  /** every piece still on the ground; each cleared item is really removed */
  items: TidyItem[]
  cleared: { sticks: number; stones: number; weeds: number }
  pathSwept: boolean
  sweptAt: string | null
  lastAt: string | null
  job: TidyJob | null
}

export const TIDY_ACTS = ['picksticks', 'pickstones', 'pullweeds', 'sweeppath'] as const
export type TidyActName = (typeof TIDY_ACTS)[number]
export const TIDY_ACTION_SET = new Set<string>(TIDY_ACTS)

export const TIDY_JOBS: { name: TidyActName; label: string; line: string; secs: number; activity: string }[] = [
  {
    name: 'picksticks',
    label: 'pick up the sticks',
    line: 'pick up every loose stick from the flat stone path and the open park',
    secs: 35,
    activity: 'picking up sticks in the yard',
  },
  {
    name: 'pickstones',
    label: 'pick up the stones',
    line: 'pick up every loose stone from the flat stone path and the middle of the yard',
    secs: 35,
    activity: 'picking up stones in the yard',
  },
  {
    name: 'pullweeds',
    label: 'pull the yard weeds',
    line: 'pull the weeds from the middle of the yard and the open park, leaving the garden bed alone',
    secs: 35,
    activity: 'pulling weeds in the yard',
  },
  {
    name: 'sweeppath',
    label: 'sweep the flat stone path',
    line: 'sweep the flat stone path clean from the porch step to the seat by the water',
    secs: 40,
    activity: 'sweeping the flat stone path',
  },
]

/** The six sticks, six stones and six weeds the yard starts with. Real places. */
export const TIDY_ITEMS: TidyItem[] = [
  // sticks along the flat stone path and in the open park
  { id: 'stick-1', kind: 'stick', place: 'path', x: -0.75, z: 2.2 },
  { id: 'stick-2', kind: 'stick', place: 'path', x: 0.7, z: -0.5 },
  { id: 'stick-3', kind: 'stick', place: 'path', x: -0.45, z: 4.0 },
  { id: 'stick-4', kind: 'stick', place: 'park', x: -11.3, z: 0.9 },
  { id: 'stick-5', kind: 'stick', place: 'park', x: -9.8, z: -0.3 },
  { id: 'stick-6', kind: 'stick', place: 'park', x: -10.1, z: 1.4 },
  // stones along the path and in the middle of the yard
  { id: 'stone-1', kind: 'stone', place: 'path', x: 0.75, z: 2.6 },
  { id: 'stone-2', kind: 'stone', place: 'path', x: -0.8, z: 0.3 },
  { id: 'stone-3', kind: 'stone', place: 'path', x: 0.35, z: 4.5 },
  { id: 'stone-4', kind: 'stone', place: 'middle', x: 1.3, z: 3.2 },
  { id: 'stone-5', kind: 'stone', place: 'middle', x: -0.4, z: 3.3 },
  { id: 'stone-6', kind: 'stone', place: 'middle', x: 1.0, z: 1.9 },
  // weeds in the middle of the yard and the open park, not the garden bed
  { id: 'weed-1', kind: 'weed', place: 'middle', x: 0.9, z: 2.1 },
  { id: 'weed-2', kind: 'weed', place: 'middle', x: -0.2, z: 1.8 },
  { id: 'weed-3', kind: 'weed', place: 'middle', x: 1.4, z: 2.9 },
  { id: 'weed-4', kind: 'weed', place: 'park', x: -11.5, z: 0.1 },
  { id: 'weed-5', kind: 'weed', place: 'park', x: -9.7, z: 0.9 },
  { id: 'weed-6', kind: 'weed', place: 'park', x: -10.9, z: 1.2 },
]

export const countTidy = (items: TidyItem[]): { sticks: number; stones: number; weeds: number } => ({
  sticks: items.filter((i) => i.kind === 'stick').length,
  stones: items.filter((i) => i.kind === 'stone').length,
  weeds: items.filter((i) => i.kind === 'weed').length,
})

export const initialTidy = (): TidyRecord => {
  const items = TIDY_ITEMS.map((i) => ({ ...i }))
  const c = countTidy(items)
  return {
    before: { ...c, pathSwept: false },
    after: { ...c, pathSwept: false },
    items,
    cleared: { sticks: 0, stones: 0, weeds: 0 },
    pathSwept: false,
    sweptAt: null,
    lastAt: null,
    job: null,
  }
}

type TidyHost = { world?: { tidy?: TidyRecord } }

/** The tidy record in his world, or null when it was never written. Never creates. */
export function readTidy(state: unknown): TidyRecord | null {
  const host = state as TidyHost | null
  const t = host?.world?.tidy
  if (!t || !Array.isArray(t.items) || !t.before || !t.after) return null
  return t
}

/** The tidy record, made once from the real initial clutter and kept after that. */
export function ensureTidy(state: unknown): TidyRecord {
  const host = (state ?? {}) as TidyHost
  if (!host.world) host.world = {}
  if (!host.world.tidy) host.world.tidy = initialTidy()
  return host.world.tidy
}

/** True when every stick, stone and weed is gone and the path is swept. */
export const tidyClean = (t: TidyRecord | null | undefined): boolean =>
  Boolean(t && t.after.sticks === 0 && t.after.stones === 0 && t.after.weeds === 0 && t.pathSwept)

/** The next real tidy act for the yard: sticks, then stones, then weeds, then the path. */
export function nextTidyAct(t: TidyRecord | null | undefined): TidyActName | null {
  if (!t) return null
  if (t.after.sticks > 0) return 'picksticks'
  if (t.after.stones > 0) return 'pickstones'
  if (t.after.weeds > 0) return 'pullweeds'
  if (!t.pathSwept) return 'sweeppath'
  return null
}

/**
 * The tidy act the yard should offer now, or null.
 *
 * One tidy act per block. The job records the startedAt of the block that did
 * its act, so a single block never clears the whole yard and stops: the job
 * runs across several blocks until every thing is gone and the path is swept.
 */
export function tidyOfferFor(state: unknown): TidyActName | null {
  const s = state as { plan?: { startedAt?: string } } | null
  const t = readTidy(s)
  if (!t || !t.job?.active) return null
  const block = String(s?.plan?.startedAt ?? '')
  if (block && t.job.block === block) return null
  return nextTidyAct(t)
}

/** Start the real tidy job from Corbin's chat line. */
export function startTidyJob(state: unknown, text: string, now: Date): TidyJob {
  const t = ensureTidy(state)
  const job: TidyJob = {
    active: true,
    by: 'person',
    text: String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'clean the yard',
    startedAt: now.toISOString(),
    doneAt: null,
    acts: 0,
    blocks: 0,
    block: '',
  }
  t.job = job
  return job
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

const syncAfter = (t: TidyRecord): void => {
  const c = countTidy(t.items)
  t.after = { ...c, pathSwept: Boolean(t.pathSwept) }
  t.cleared = {
    sticks: Math.max(0, t.before.sticks - c.sticks),
    stones: Math.max(0, t.before.stones - c.stones),
    weeds: Math.max(0, t.before.weeds - c.weeds),
  }
}

export type TidyOutcome =
  | { ok: true; message: string; changes: Record<string, string | number | boolean>; observations: string[] }
  | { ok: false; why: string }

const placesIn = (items: TidyItem[]): string => {
  const labels: Record<string, string> = {
    path: 'the flat stone path',
    park: 'the open park',
    middle: 'the middle of the yard',
  }
  const keys = [...new Set(items.map((i) => i.place))]
  return keys.map((k) => labels[k] ?? k).join(' and ')
}

/** One real tidy act: it removes the real things from the yard record. */
export function runTidyAct(name: TidyActName, state: unknown, now: Date): TidyOutcome {
  const t = ensureTidy(state)
  const at = now.toISOString()
  let message = ''
  let observation = ''
  let removed = 0

  const was = countTidy(t.items)
  if (name === 'picksticks') {
    const gone = t.items.filter((i) => i.kind === 'stick')
    if (!gone.length) return { ok: false, why: 'There are no loose sticks left in the yard to pick up.' }
    removed = gone.length
    t.items = t.items.filter((i) => i.kind !== 'stick')
    const nowCount = countTidy(t.items)
    message = `You picked up ${plural(removed, 'stick', 'sticks')} from ${placesIn(gone)} and carried them out of the way. ${plural(was.sticks, 'stick', 'sticks')} were on the ground before this act, and ${plural(nowCount.sticks, 'stick', 'sticks')} remain now.`
    observation = `The ground where the sticks lay is clear. ${nowCount.sticks} sticks are still on the ground.`
  } else if (name === 'pickstones') {
    const gone = t.items.filter((i) => i.kind === 'stone')
    if (!gone.length) return { ok: false, why: 'There are no loose stones left in the yard to pick up.' }
    removed = gone.length
    t.items = t.items.filter((i) => i.kind !== 'stone')
    const nowCount = countTidy(t.items)
    message = `You picked up ${plural(removed, 'stone', 'stones')} from ${placesIn(gone)} and set them aside. ${plural(was.stones, 'stone', 'stones')} were on the ground before this act, and ${plural(nowCount.stones, 'stone', 'stones')} remain now.`
    observation = `The grass and flags where the stones lay are clear. ${nowCount.stones} stones are still on the ground.`
  } else if (name === 'pullweeds') {
    const gone = t.items.filter((i) => i.kind === 'weed')
    if (!gone.length) return { ok: false, why: 'There are no loose yard weeds left to pull.' }
    removed = gone.length
    t.items = t.items.filter((i) => i.kind !== 'weed')
    const nowCount = countTidy(t.items)
    message = `You pulled ${plural(removed, 'weed', 'weeds')} from ${placesIn(gone)}, roots and all, and left the garden bed alone. ${plural(was.weeds, 'weed', 'weeds')} were growing before this act, and ${plural(nowCount.weeds, 'weed', 'weeds')} remain now.`
    observation = `The open ground where the weeds grew is clear. ${nowCount.weeds} yard weeds are still growing.`
  } else if (name === 'sweeppath') {
    if (t.pathSwept) return { ok: false, why: 'The flat stone path is already swept clean.' }
    t.pathSwept = true
    t.sweptAt = at
    removed = 1
    message = 'You swept the flat stone path clean from the porch step to the seat by the water. The flags show pale and clear, with no grit or leaves left on them.'
    observation = 'The flat stone path is swept clean and lighter underfoot.'
  } else {
    return { ok: false, why: `"${String(name)}" is not a tidy act.` }
  }

  t.lastAt = at
  syncAfter(t)
  if (t.job?.active) {
    const job = t.job
    job.acts = (job.acts ?? 0) + 1
    const block = String((state as { plan?: { startedAt?: string } } | null)?.plan?.startedAt ?? '')
    if (block && job.block !== block) {
      job.block = block
      job.blocks = (job.blocks ?? 0) + 1
    }
    if (!nextTidyAct(t)) {
      job.active = false
      job.doneAt = at
      message += ` The yard is clean: ${t.after.sticks} sticks, ${t.after.stones} stones, ${t.after.weeds} weeds, and the path is swept.`
      observation = 'The yard is clean, and the path is swept from the porch to the seat.'
    }
  }
  return {
    ok: true,
    message,
    changes: {
      tidy: name,
      removed,
      sticks: t.after.sticks,
      stones: t.after.stones,
      weeds: t.after.weeds,
      pathSwept: t.pathSwept,
      clearedSticks: t.cleared.sticks,
      clearedStones: t.cleared.stones,
      clearedWeeds: t.cleared.weeds,
    },
    observations: [observation],
  }
}

/** One plain line about what is left, for chat and for the job record. */
export function tidyLeftLine(t: TidyRecord): string {
  const bits: string[] = []
  if (t.after.sticks) bits.push(plural(t.after.sticks, 'stick', 'sticks'))
  if (t.after.stones) bits.push(plural(t.after.stones, 'stone', 'stones'))
  if (t.after.weeds) bits.push(plural(t.after.weeds, 'weed', 'weeds'))
  if (!t.pathSwept) bits.push('the path to sweep')
  return bits.length ? bits.join(', ') : 'nothing left to clean'
}

export const tidyJobTask = (text: string): string => (/tidy/i.test(text) ? 'tidying up the yard' : 'cleaning up the yard')

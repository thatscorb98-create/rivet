import type { CreatureState, DecisionRecord } from './types'
import { placeLabelOf } from './places'

/**
 * The real acts of one day, read from what the world confirmed.
 *
 * Used by the chat and his inner answer so what he says comes from what he
 * really did that day and where he did it, never a loop about walking paths.
 */
export const THOUGHT_ACTS = new Set(['ask', 'ponder', 'think', 'wonder'])

const NOT_DOING = new Set([
  ...THOUGHT_ACTS,
  'walk',
  'lap',
  'follow',
  'obey',
  'nothing',
  'stand',
  'sky',
  'roost',
  'rest',
  'reflect',
  'look',
  'examine',
])

const dateKey = (iso: string | undefined): string => String(iso ?? '').slice(0, 10)

/** The plain reason a chore is refused once it has already been done twice today. */
export const CHORE_COOLDOWN_WHY = 'you already did this twice today'

/** Tidying, repair, hauling and upkeep acts: real work, but not fresh all day. */
export const CHORE_ACTIONS = new Set([
  'bailjetty',
  'coilrope',
  'mendplank',
  'sweepbridge',
  'mendbridge',
  'crossbridge',
  'planeboard',
  'sawboard',
  'tightenvice',
  'pickgreens',
  'sowtray',
  'mist',
  'postnotice',
  'sortnotice',
  'pinmark',
  'stack',
  'rake',
  'weed',
  'tidy',
  'water',
  'tend',
  'picksticks',
  'pickstones',
  'pullweeds',
  'sweeppath',
  'gatherkindling',
  'sweepash',
  'layfire',
  'tendfire',
  'sweepflags',
])

const LANDMARK_CHORE_COUNTERS: Record<string, [string, string]> = {
  sowtray: ['greenhouse', 'sown'],
  mist: ['greenhouse', 'watered'],
  pickgreens: ['greenhouse', 'picked'],
  planeboard: ['workbench', 'planed'],
  sawboard: ['workbench', 'sawn'],
  tightenvice: ['workbench', 'fixed'],
  crossbridge: ['footbridge', 'crossed'],
  sweepbridge: ['footbridge', 'swept'],
  mendbridge: ['footbridge', 'mended'],
  postnotice: ['parkboard', 'posted'],
  sortnotice: ['parkboard', 'tidied'],
  bailjetty: ['jetty', 'bailed'],
  coilrope: ['jetty', 'coiled'],
  mendplank: ['jetty', 'mended'],
  gatherkindling: ['firepit', 'kindled'],
  sweepash: ['firepit', 'swept'],
  layfire: ['firepit', 'lit'],
}

const KEEPSAKE_CHORE_COUNTERS: Record<string, [string, string]> = {
  tendfire: ['firepit', 'tended'],
  sweepflags: ['path', 'swept'],
}

const countOf = (value: unknown): number => {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * How many times this chore has really been done, from his own state.
 *
 * The world keeps lifetime counters for landmark and keepsake jobs, and for
 * tidying, stacked wood and cleared clutter. Today's decision, try and work
 * records fill the rest. Nothing is invented and nothing is written here.
 */
export function choreCountToday(state: CreatureState, action: string, now: Date = new Date()): number {
  const day = dateKey(now.toISOString())
  const world = ((state.world ?? {}) as unknown) as Record<string, unknown>
  let real = 0
  const marks = (world.landmarks ?? {}) as Record<string, Record<string, unknown>>
  const keeps = (world.keepsakes ?? {}) as Record<string, Record<string, unknown>>
  const landmark = LANDMARK_CHORE_COUNTERS[action]
  if (landmark) real = Math.max(real, countOf(marks[landmark[0]]?.[landmark[1]]))
  const keepsake = KEEPSAKE_CHORE_COUNTERS[action]
  if (keepsake) real = Math.max(real, countOf(keeps[keepsake[0]]?.[keepsake[1]]))
  if (action === 'tidy') real = Math.max(real, countOf(world.tidied))
  if (action === 'stack') real = Math.max(real, countOf(world.wood))
  const tidy = (world.tidy ?? {}) as { cleared?: Record<string, unknown>; pathSwept?: boolean }
  if (action === 'picksticks') real = Math.max(real, countOf(tidy.cleared?.sticks))
  if (action === 'pickstones') real = Math.max(real, countOf(tidy.cleared?.stones))
  if (action === 'pullweeds') real = Math.max(real, countOf(tidy.cleared?.weeds))
  if (action === 'sweeppath' && tidy.pathSwept) real = Math.max(real, 1)

  let today = 0
  for (const d of state.decisions ?? []) {
    if (d && d.ok !== false && d.action === action && dateKey(d.at) === day) today += 1
  }
  for (const t of ((state.tries ?? []) as unknown as { at?: string; action?: string; ok?: boolean }[])) {
    if (t && t.ok !== false && t.action === action && dateKey(t.at) === day) today += 1
  }
  const works = Array.isArray(world.work) ? (world.work as { at?: string; act?: string }[]) : []
  for (const w of works) {
    if (w && w.act === action && dateKey(w.at) === day) today += 1
  }
  return Math.max(real, today)
}

/** A chore stops being fresh after it has really been done twice today. */
export function choreDoneTwiceToday(state: CreatureState, action: string, now: Date = new Date()): boolean {
  return CHORE_ACTIONS.has(action) && choreCountToday(state, action, now) >= 2
}

/** The calendar day his clock is on now. */
export function dayKeyOf(state: CreatureState): string {
  return String(state.localDate ?? '').slice(0, 10) || dateKey(state.lastTick) || new Date().toISOString().slice(0, 10)
}

/** Successful acts from one day, oldest first. */
export function actsToday(state: CreatureState, key: string = dayKeyOf(state)): DecisionRecord[] {
  return (state.decisions ?? []).filter((d) => {
    if (!d || d.ok === false || !d.action) return false
    if (d.action === 'nothing') return false
    return dateKey(d.at) === key
  })
}

export type TodayDoing = {
  action: string
  at: string
  place: string
  placeLabel: string
  /** what he did, after "I", in plain words from the world's own line */
  what: string
}

/** Real things he did today, newest last, with the place he did them in. */
export function todayDoings(state: CreatureState, key: string = dayKeyOf(state)): TodayDoing[] {
  const out: TodayDoing[] = []
  for (const d of actsToday(state, key)) {
    if (NOT_DOING.has(d.action)) continue
    const raw = String(d.result ?? '').replace(/\s+/g, ' ').trim()
    if (!raw) continue
    const place = String(d.changes?.place ?? d.params?.to ?? '').trim()
    const what = raw.replace(/^You\b/i, 'I').replace(/^I\s+/i, '').replace(/[.!]+$/, '').trim()
    if (!what) continue
    out.push({
      action: d.action,
      at: d.at,
      place,
      placeLabel: place ? placeLabelOf(state, place) : '',
      what,
    })
  }
  return out
}

/** Distinct places he really worked or did something today, newest last. */
export function todayPlaces(state: CreatureState, key: string = dayKeyOf(state)): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const d of [...todayDoings(state, key)].reverse()) {
    if (!d.place || seen.has(d.place)) continue
    seen.add(d.place)
    out.push(d.place)
  }
  return out
}

// ---- truth from the trace -------------------------------------------------

/** Trace lines are `{ at, action, place }`; old files may carry extra fields. */
export type TraceLine = {
  at?: string
  action?: string
  place?: string
  refused?: boolean
  pondered?: string
  wondered?: string
}

const TRACE_WALK = new Set(['walk', 'lap', 'follow'])
const TRACE_REST = new Set(['sit', 'porch', 'lakeside', 'stand', 'roost', 'rest', 'reflect', 'sleep'])
const TRACE_QUIET = new Set(['look', 'sky', 'think'])
const TRACE_META = new Set([
  'answer',
  'like',
  'interest',
  'interest-drop',
  'memory',
  'event',
  'thought',
  'ask',
  'nothing',
  'obey',
  'request',
  'settle',
  'sleep',
  'wake',
  'error',
  'retry',
])

/** The time of the person's last chat line; his own lines do not cut the window. */
export function lastMessageAt(state: CreatureState): string {
  const chat = ((state as unknown as { chat?: { at?: string; from?: string }[] }).chat ?? []).filter((c) => c && c.at)
  return [...chat].reverse().find((c) => c.from === 'person')?.at ?? ''
}

export type TraceTruth = {
  /** the cutoff used, empty when there was no chat message to cut from */
  since: string
  hasCutoff: boolean
  entries: { at: string; action: string; place: string; pondered?: string; wondered?: string }[]
  walks: number
  rests: number
  real: { action: string; place: string; at: string }[]
  actions: Set<string>
}

/** Real acts and pure moves since a cutoff, read only from the trace. */
export function traceTruth(state: CreatureState, since?: string): TraceTruth {
  const cutoff = since ?? lastMessageAt(state)
  const raw = (((state as unknown as { trace?: TraceLine[] }).trace ?? []).filter(
    (x): x is TraceLine & { at: string; action: string } => Boolean(x && !x.refused && x.action && x.at),
  )) as (TraceLine & { at: string; action: string })[]
  const from = cutoff ? Date.parse(cutoff) : 0
  const entries = raw
    .filter((x) => (!cutoff || Date.parse(x.at) > from))
    .map((x) => ({
      at: x.at,
      action: x.action,
      place: String(x.place ?? ''),
      ...(x.pondered ? { pondered: x.pondered } : {}),
      ...(x.wondered ? { wondered: x.wondered } : {}),
    }))
  const walks = entries.filter((x) => TRACE_WALK.has(x.action)).length
  const rests = entries.filter((x) => TRACE_REST.has(x.action)).length
  const real: { action: string; place: string; at: string }[] = []
  for (const x of entries) {
    if (TRACE_WALK.has(x.action) || TRACE_REST.has(x.action) || TRACE_META.has(x.action)) continue
    if (x.action === 'ponder' && !x.pondered) continue
    if (x.action === 'wonder' && !x.wondered) continue
    if (TRACE_QUIET.has(x.action)) continue
    real.push({ action: x.action, place: x.place, at: x.at })
  }
  return {
    since: cutoff,
    hasCutoff: Boolean(cutoff),
    entries,
    walks,
    rests,
    real,
    actions: new Set(entries.map((x) => x.action)),
  }
}

const ACT_WORDS: Record<string, string> = {
  paint: 'painted a picture',
  line: 'added a line to a picture',
  write: 'wrote in my journal',
  page: 'wrote a page',
  journal: 'wrote in my journal',
  examine: 'examined something closely',
  tend: 'tended a garden row',
  plant: 'planted a seed',
  water: 'watered',
  pick: 'picked what was ripe',
  weed: 'weeded the garden bed',
  rake: 'raked the garden bed',
  stack: 'stacked wood',
  pondered: 'sat and pondered',
  ponder: 'pondered',
  wonder: 'wondered about something',
  pots: 'checked the seed pot',
  lookup: 'looked something up at the computer',
  tidy: 'tidied up',
  sculpt: 'worked the statue',
  scrape: 'scraped the stone',
  carve: 'whittled at the workbench',
  cairn: 'built the cairn',
  pinmark: 'pinned a mark on the board',
  pin: 'pinned a line on the board',
  readnotice: 'read the notice board',
  postnotice: 'posted a notice',
  sortnotice: 'sorted the notices',
  weave: 'wove a mat from the reeds',
  floatboat: 'floated a leaf boat',
  skipstone: 'skipped a stone',
  bailjetty: 'bailed the jetty',
  coilrope: 'coiled the rope',
  mendplank: 'mended the jetty plank',
  tendfire: 'tended the fire',
  gatherkindling: 'gathered kindling',
  sweepash: 'swept the ash',
  layfire: 'laid a fire',
  hangswing: 'hung a swing',
  hangfeeder: 'hung a feeder',
  touchwater: 'touched the water',
  sweepflags: 'swept the flagstone path',
  bucket: 'carried sand in the bucket',
  digsand: 'dug a hole in the sand',
  pilesand: 'piled the sand',
  pushbarrow: 'pushed the wheelbarrow',
  smoothsand: 'smoothed the sand',
  picksticks: 'picked up sticks',
  pickstones: 'picked up stones',
  pullweeds: 'pulled weeds',
  sweeppath: 'swept the path',
  picklegacy: 'cleared old clutter',
  shift: 'moved something',
  build: 'built something',
  mend: 'mended something',
  dig: 'dug',
}

const actPhrase = (action: string): string => ACT_WORDS[action] ?? `did ${action.replace(/_/g, ' ')}`

/**
 * One plain sentence about what really happened since the last message.
 *
 * It reads only the trace. A walk or a rest is named as that, and an act is
 * named only when its trace line is really there. When the window holds walks
 * and rests and nothing else, the line says exactly that.
 */
export function traceSummaryLine(state: CreatureState, since?: string): string {
  const t = traceTruth(state, since)
  if (!t.entries.length) return 'I have not done anything since your last message.'
  const prefix = 'Since your last message, '
  if (!t.real.length) {
    if (t.walks && t.rests) return `${prefix}I only walked and rested.`
    if (t.walks) return `${prefix}I only walked.`
    if (t.rests) return `${prefix}I only rested.`
    return `${prefix}I only sat and thought.`
  }
  const parts: string[] = []
  if (t.walks) parts.push(`walked ${t.walks === 1 ? 'once' : `${t.walks} times`}`)
  if (t.rests) parts.push(`rested ${t.rests === 1 ? 'once' : `${t.rests} times`}`)
  const seen = new Map<string, { phrase: string; place: string; count: number }>()
  for (const r of t.real) {
    const key = `${r.action}|${r.place}`
    const found = seen.get(key)
    if (found) found.count += 1
    else seen.set(key, { phrase: actPhrase(r.action), place: r.place, count: 1 })
  }
  for (const v of seen.values()) {
    const label = v.place ? placeLabelOf(state, v.place) : ''
    const where = label && !v.phrase.includes(label) ? ` at ${label}` : ''
    parts.push(`${v.phrase}${where}${v.count > 1 ? ` ${v.count} times` : ''}`)
  }
  const last = parts.pop() as string
  return `${prefix}I ${parts.length ? `${parts.join(', ')}, and ` : ''}${last}.`
}

/**
 * The first act a line claims that is not in the trace, or null when every
 * claim is backed by a real trace line. Catches past-tense claims in chat and
 * inner answers so a model cannot add an act that never happened.
 */
export function untracedClaim(text: string, truth: TraceTruth): string | null {
  const line = String(text ?? '').toLowerCase()
  const has = (...names: string[]): boolean => names.some((n) => truth.actions.has(n))
  const checks: { re: RegExp; names: string[]; label: string }[] = [
    { re: /\b(painted|painting|drew|drawn|sketched)\b/, names: ['paint'], label: 'paint' },
    { re: /\b(?:added|put)\b[^.]{0,30}\bline\b/, names: ['line', 'paint'], label: 'add a line' },
    { re: /\b(ordered|tidied|sorted)\b[^.]{0,25}\bbrush/, names: ['tidy'], label: 'order brushes' },
    { re: /\b(?:set|put)\b[^.]{0,25}\bbrushes\b[^.]{0,20}\b(?:in order|straight)/, names: ['tidy'], label: 'tidy brushes' },
    { re: /\b(wrote|written|writing)\b/, names: ['write', 'page'], label: 'write' },
    { re: /\b(planted|sowed|seeded)\b/, names: ['plant', 'sow'], label: 'plant' },
    { re: /\b(watered|watering)\b/, names: ['water'], label: 'water' },
    { re: /\b(tended|tending)\b/, names: ['tend', 'tendfire'], label: 'tend' },
    { re: /\b(picked|harvested)\b/, names: ['pick'], label: 'pick' },
    { re: /\bweeded\b/, names: ['weed'], label: 'weed' },
    { re: /\braked\b/, names: ['rake'], label: 'rake' },
    { re: /\bstacked\b/, names: ['stack'], label: 'stack' },
    { re: /\b(examined|inspected|studied|looked closely|looked over|looked around)\b/, names: ['examine', 'look'], label: 'examine' },
    { re: /\b(checked the (?:seed )?pots?)\b/, names: ['pots', 'examine'], label: 'check pots' },
    { re: /\b(looked (?:something )?up|searched|read about)\b/, names: ['lookup'], label: 'lookup' },
    { re: /\b(cleaned|swept|squared)\b/, names: ['tidy', 'sweepflags', 'sweepbridge', 'sweepash', 'sweeppath'], label: 'tidy' },
    { re: /\b(whittled|carved)\b/, names: ['carve'], label: 'carve' },
    { re: /\b(wove|weaved)\b/, names: ['weave'], label: 'weave' },
    { re: /\b(built)\b/, names: ['build', 'cairn'], label: 'build' },
    { re: /\b(mended|fixed)\b/, names: ['mend', 'mendplank', 'mendbridge'], label: 'mend' },
    { re: /\b(pinned)\b/, names: ['pin', 'pinmark'], label: 'pin' },
    { re: /\b(floated|skipped)\b/, names: ['floatboat', 'skipstone'], label: 'water job' },
    { re: /\b(hung|tied)\b/, names: ['hangswing', 'hangfeeder'], label: 'hang' },
    { re: /\b(touched the water)\b/, names: ['touchwater'], label: 'touch water' },
    { re: /\b(rested|sat down|sat on|sat by|sitting on|resting on)\b/, names: ['sit', 'porch', 'lakeside', 'rest', 'stand'], label: 'rest' },
    { re: /\b(walked|strolled|went for a walk|paced)\b/, names: ['walk', 'lap', 'follow'], label: 'walk' },
    { re: /\b(picture|canvas)\b/, names: ['paint', 'line'], label: 'picture' },
    { re: /\bbrushes\b/, names: ['tidy', 'paint', 'line'], label: 'brushes' },
  ]
  for (const c of checks) {
    if (c.re.test(line) && !has(...c.names)) return c.label
  }
  return null
}

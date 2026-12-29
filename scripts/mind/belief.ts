/**
 * Piece 80: customs, beliefs and cults, made only from real yard events.
 *
 * A custom is a repeated shared act at one place, by two or more circle
 * members, on two or more separate days. Two live customs let a circle state a
 * belief that quotes them. A belief held by a majority for two more days makes
 * a cult with a plain name and two to four real rites. No model call is made
 * here: every sentence is built from stored events, ids, days and names.
 */
import type {
  Belief,
  BeliefPosition,
  Circle,
  CreatureState,
  Cult,
  Custom,
  CustomOccurrence,
  IdeaCategory,
  Religion,
  Rite,
  RiteConflict,
  RiteDayLog,
  RiteEvent,
  RiteMemberDay,
  RiteMemberStatus,
  RobotEvent,
  RuleAct,
  SocietyHistoryLine,
  SocietyRef,
} from '../../shared/types'
import { isFillerNameText, isValidBeliefName, isValidReligionName, needsShortBelief, shortBeliefPhrase } from '../../shared/religion'
import { spotOf } from '../../shared/zoo'
import { canonicalName, pushEvent, remember, setActor } from './ideas'
import { ruleActiveNow } from './politics'

export const MAX_CUSTOMS = 20
export const MAX_BELIEFS = 10
export const MAX_CULTS = 4
export const MAX_RELIGIONS = 4
export const RELIGION_MIN_HOLDERS = 3
export const MAX_SOCIETY_HISTORY = 60
export const MAX_RITES_PER_CULT = 1
export const MAX_RITE_LOG = 120
export const MAX_RITE_EVENTS = 200
export const RITE_MIN_KEPT_DAYS = 2
export const RITE_COUNT_NOTE = 'A rite only counts once it is kept on 2 or more real days.'
export const CUSTOM_QUIET_DAYS = 4
export const CULT_MAJORITY_DAYS = 2
export const CULT_NO_RITE_DAYS = 3

const clean = (v: unknown, max = 200): string =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

const slug = (s: string): string =>
  clean(s, 80)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item'

const isoOf = (at: Date | string): string => (at instanceof Date ? at.toISOString() : new Date(at).toISOString())
const dayOf = (state: CreatureState): number => Number(state.day) || 0

function labelOf(place: string): string {
  try {
    return spotOf(place as Parameters<typeof spotOf>[0]).label
  } catch {
    return place || 'the yard'
  }
}

/** The day number of a stored event, from its UTC date and the state's local date. */
function dayOfAt(state: CreatureState, at: string): number | null {
  const ms = Date.parse(String(at ?? ''))
  if (!Number.isFinite(ms)) return null
  const currentKey = clean(state.localDate, 10) || clean(state.lastTick, 10)
  const key = clean(at, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(currentKey) && /^\d{4}-\d{2}-\d{2}$/.test(key)) {
    const cur = Date.parse(`${currentKey}T00:00:00Z`)
    const then = Date.parse(`${key}T00:00:00Z`)
    if (Number.isFinite(cur) && Number.isFinite(then)) return dayOf(state) - Math.round((cur - then) / 86_400_000)
  }
  const last = Date.parse(String(state.lastTick ?? ''))
  if (Number.isFinite(last)) return dayOf(state) - Math.floor((last - ms) / 86_400_000)
  return dayOf(state)
}

const PLACE_CATEGORY: Record<string, IdeaCategory> = {
  pond: 'pond',
  garden: 'garden',
  greenhouse: 'greenhouse',
  sandbox: 'sandbox',
  bench: 'bench',
  artstudio: 'paint',
  netcafe: 'netcafe',
}

const PLACE_NAME: Record<string, string> = {
  pond: 'Pond',
  garden: 'Garden',
  greenhouse: 'Greenhouse',
  sandbox: 'Sandbox',
  bench: 'Bench',
  artstudio: 'Easel',
  journalnook: 'Quiet Desk',
  workbench: 'Workbench',
  sidewalk: 'Sidewalk',
  middle: 'Yard',
  park: 'Park',
  house: 'House',
}

function categoryForPlace(place: string, fallback: IdeaCategory): IdeaCategory {
  return PLACE_CATEGORY[place] ?? fallback
}

function presentVerb(word: string): string {
  const map: Record<string, string> = {
    checked: 'check',
    painted: 'paint',
    sat: 'sit',
    wrote: 'write',
    looked: 'look',
    cleaned: 'clean',
    watered: 'water',
    swept: 'sweep',
    built: 'build',
    dug: 'dig',
    read: 'read',
    planted: 'plant',
    fixed: 'fix',
    carried: 'carry',
    tended: 'tend',
    watched: 'watch',
    walked: 'walk',
    made: 'make',
    sorted: 'sort',
    gathered: 'gather',
  }
  return map[word] ?? word
}

function taskWords(task: string, placeLabel: string): string {
  const first = clean(task, 80).split(' and ')[0]?.replace(/[.!?]+$/, '') ?? ''
  const words = first.split(' ')
  if (!words[0]) return `we do a shared act at ${placeLabel}`
  words[0] = presentVerb(words[0].toLowerCase())
  return `we ${words.join(' ')} together at ${placeLabel}`
}

function circleCustomWords(circle: Circle, place: string): string {
  switch (circle.category) {
    case 'pond':
      return /night|dark/i.test(`${circle.custom} ${circle.ideaWords}`)
        ? 'we sit at the pond at night'
        : 'we sit at the pond together'
    case 'garden':
      return 'we tend the bean row together'
    case 'greenhouse':
      return 'we tend the greenhouse pots together'
    case 'sandbox':
      return 'we dig at the sandbox together'
    case 'bench':
      return 'we sit on the bench together'
    default:
      return place === 'artstudio' ? 'we paint the same subject together' : `we ${circle.custom || 'do our custom'} together`
  }
}

function rulePlace(rule: { category: IdeaCategory }, kind: 'follow' | 'break'): string {
  if (kind === 'follow') {
    switch (rule.category) {
      case 'pond':
      case 'paint':
        return 'pond'
      case 'garden':
        return 'garden'
      case 'greenhouse':
        return 'greenhouse'
      case 'sandbox':
        return 'sandbox'
      default:
        return 'bench'
    }
  }
  switch (rule.category) {
    case 'garden':
      return 'pond'
    case 'pond':
    case 'paint':
    case 'greenhouse':
    case 'sandbox':
    default:
      return 'artstudio'
  }
}

export function ensurePiece80(state: CreatureState, _now: Date = new Date()): boolean {
  let changed = false
  if (!(Number(state.version) >= 4)) {
    state.version = 4
    changed = true
  }
  for (const key of ['customs', 'beliefs', 'cults', 'societyHistory'] as const) {
    const value = (state as unknown as Record<string, unknown>)[key]
    if (!Array.isArray(value)) {
      ;(state as unknown as Record<string, unknown>)[key] = []
      changed = true
    } else if (value.some((x) => !x || typeof x !== 'object')) {
      ;(state as unknown as Record<string, unknown>)[key] = value.filter((x) => x && typeof x === 'object')
      changed = true
    }
  }
  for (const custom of state.customs ?? []) {
    if (!Array.isArray(custom.occurrences)) {
      custom.occurrences = []
      changed = true
    }
    if (!Array.isArray(custom.refs)) {
      custom.refs = []
      changed = true
    }
    if (!Array.isArray(custom.days)) {
      custom.days = []
      changed = true
    }
  }
  for (const belief of state.beliefs ?? []) {
    if (!Array.isArray(belief.positions)) {
      belief.positions = []
      changed = true
    }
    if (!Array.isArray(belief.customIds)) {
      belief.customIds = []
      changed = true
    }
    if (!Array.isArray(belief.customs)) {
      belief.customs = []
      changed = true
    }
    if (!Array.isArray(belief.refs)) {
      belief.refs = []
      changed = true
    }
  }
  for (const cult of state.cults ?? []) {
    if (!Array.isArray(cult.members)) {
      cult.members = []
      changed = true
    }
    if (!Array.isArray(cult.left)) {
      cult.left = []
      changed = true
    }
    if (!Array.isArray(cult.rites)) {
      cult.rites = []
      changed = true
    }
    if (!Array.isArray(cult.refs)) {
      cult.refs = []
      changed = true
    }
    for (const rite of cult.rites ?? []) {
      if (!Array.isArray(rite.kept)) {
        rite.kept = []
        changed = true
      }
      if (!Array.isArray(rite.missed)) {
        rite.missed = []
        changed = true
      }
      if (!Array.isArray(rite.conflicts)) {
        rite.conflicts = []
        changed = true
      }
      if (!Array.isArray(rite.refs)) {
        rite.refs = []
        changed = true
      }
    }
  }
  return changed
}

function riteActionOf(wordsRaw: unknown): string {
  let s = clean(wordsRaw, 140)
  s = s.replace(/^we\s+/i, '').replace(/\s+at\s+the\s+[a-z ]+$/i, '').replace(/[.!?]+$/g, '').trim()
  if (!s) s = 'keep the custom together'
  return `we ${s}`.replace(/\bwe we\b/i, 'we').trim()
}

function riteHourOf(_state: CreatureState, custom: Custom | undefined, at?: string): number {
  const stamp = custom?.occurrences?.[custom.occurrences.length - 1]?.at || at || ''
  const h = Date.parse(stamp)
  if (Number.isFinite(h)) return new Date(h).getUTCHours()
  return 6
}

function normalizeRite(state: CreatureState, cult: Cult, rite: Rite, iso: string, day: number): void {
  const custom = (state.customs ?? []).find((c) => c && c.id === rite.customId)
  const belief = (state.beliefs ?? []).find((b) => b && b.id === cult.beliefId)
  if (!Number.isFinite(Number(rite.hour))) rite.hour = riteHourOf(state, custom, iso)
  rite.hour = Math.max(0, Math.min(23, Math.floor(Number(rite.hour))))
  if (!rite.action || !String(rite.action).trim()) rite.action = riteActionOf(rite.words)
  if (!rite.beliefWords && belief?.words) rite.beliefWords = belief.words
  if (!Array.isArray(rite.kept)) rite.kept = []
  if (!Array.isArray(rite.missed)) rite.missed = []
  if (!Array.isArray(rite.conflicts)) rite.conflicts = []
  if (!Array.isArray(rite.breaks)) rite.breaks = []
  if (!Array.isArray(rite.refs)) rite.refs = []
  if (!Array.isArray(rite.daysKept)) rite.daysKept = []
  if (typeof rite.counts !== 'boolean') rite.counts = false
  if (!rite.note) rite.note = RITE_COUNT_NOTE
  void day
}

/** True only when a live cult has its one real rite with place, hour and action. */
export function cultHasRealRite(cult: Cult | null | undefined): boolean {
  if (!cult || cult.status !== 'live') return false
  const rite = (cult.rites ?? []).slice(0, MAX_RITES_PER_CULT).find((r) => Boolean(r))
  if (!rite || rite.status === 'ended') return false
  if (!clean(rite.words, 200) || !clean(rite.place, 60)) return false
  if (!clean(rite.action, 120)) return false
  const hour = Number(rite.hour)
  return Number.isFinite(hour) && hour >= 0 && hour <= 23
}

export function liveCults(state: CreatureState): Cult[] {
  return (state.cults ?? []).filter((c) => c && cultHasRealRite(c))
}

export function riteKeptDays(state: CreatureState, cultId: string, rite: Rite): number[] {
  const days = new Set<number>()
  for (const e of state.riteLog ?? []) {
    if (e && e.cultId === cultId && e.riteId === rite.id && e.kept?.length) days.add(Number(e.day))
  }
  for (const k of rite.kept ?? []) if (k && k.names?.length) days.add(Number(k.day))
  return Array.from(days).filter((d) => Number.isFinite(d)).sort((a, b) => a - b)
}

export function riteDayCount(state: CreatureState, cultId: string, rite: Rite): number {
  return riteKeptDays(state, cultId, rite).length
}

export function updateRiteCounts(state: CreatureState, cultId: string, rite: Rite): boolean {
  const days = riteKeptDays(state, cultId, rite)
  rite.daysKept = days
  rite.counts = days.length >= RITE_MIN_KEPT_DAYS
  rite.note = rite.counts
    ? `This rite counts: it was kept on ${days.length} real days.`
    : `${RITE_COUNT_NOTE} Kept on ${days.length} real day(s) so far.`
  return rite.counts
}

function pushRiteEvent(state: CreatureState, event: Omit<RiteEvent, 'id'> & { id?: string }): RiteEvent {
  const base = event.id || `rite-event-${Date.parse(event.at) || Date.now()}-${slug(event.kind)}-${slug(event.who || event.cultId)}`
  let id = base
  let n = 1
  while ((state.riteEvents ?? []).some((e) => e && e.id === id)) {
    id = `${base}-${++n}`
  }
  const full: RiteEvent = { ...event, id }
  state.riteEvents = [...(state.riteEvents ?? []), full].slice(-MAX_RITE_EVENTS)
  return full
}

function pushRiteLog(state: CreatureState, entry: RiteDayLog): void {
  const kept = (state.riteLog ?? []).filter(
    (e) => e && !(e.cultId === entry.cultId && e.riteId === entry.riteId && Number(e.day) === Number(entry.day)),
  )
  state.riteLog = [entry, ...kept]
    .filter((e) => e && typeof e === 'object')
    .sort((a, b) => Number(b.day) - Number(a.day) || Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
    .slice(0, MAX_RITE_LOG)
}

export function enforceRiteCaps(state: CreatureState): void {
  for (const cult of state.cults ?? []) {
    if (!cult || !Array.isArray(cult.rites)) continue
    if (cult.rites.length > MAX_RITES_PER_CULT) cult.rites = cult.rites.slice(0, MAX_RITES_PER_CULT)
  }
  if (Array.isArray(state.riteLog)) {
    state.riteLog = [...state.riteLog]
      .filter((e) => e && typeof e === 'object' && Number.isFinite(Number(e.day)))
      .sort((a, b) => Number(b.day) - Number(a.day) || Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
      .slice(0, MAX_RITE_LOG)
  }
  if (Array.isArray(state.riteEvents)) {
    state.riteEvents = [...state.riteEvents].filter((e) => e && typeof e === 'object').slice(-MAX_RITE_EVENTS)
  }
}

/** Piece 84 migration: schema version 8 with safe defaults. Keeps old live data. */
export function ensurePiece84(state: CreatureState, now: Date = new Date()): boolean {
  const iso = isoOf(now)
  let changed = ensurePiece80(state, now)
  if (Number(state.version) < 8) {
    state.version = 8
    changed = true
  }
  for (const key of ['riteLog', 'riteEvents'] as const) {
    const value = (state as unknown as Record<string, unknown>)[key]
    if (!Array.isArray(value)) {
      ;(state as unknown as Record<string, unknown>)[key] = []
      changed = true
    } else if (value.some((x) => !x || typeof x !== 'object')) {
      ;(state as unknown as Record<string, unknown>)[key] = value.filter((x) => x && typeof x === 'object')
      changed = true
    }
  }
  const day = dayOf(state)
  for (const cult of state.cults ?? []) {
    if (!cult || typeof cult !== 'object') continue
    if (!Array.isArray(cult.members)) cult.members = []
    if (!Array.isArray(cult.left)) cult.left = []
    if (!Array.isArray(cult.rites)) cult.rites = []
    if (!Array.isArray(cult.refs)) cult.refs = []
    for (const rite of cult.rites) {
      if (!rite) continue
      const before = JSON.stringify([rite.hour, rite.action, rite.beliefWords, rite.daysKept, rite.counts, rite.note])
      normalizeRite(state, cult, rite, iso, day)
      const after = JSON.stringify([rite.hour, rite.action, rite.beliefWords, rite.daysKept, rite.counts, rite.note])
      if (before !== after) changed = true
    }
    if (cult.rites.length > MAX_RITES_PER_CULT) {
      const circle = (state.circles ?? []).find((c) => c && c.id === cult.circleId)
      const pick = cult.rites.find((r) => r && circle && r.category === circle.category) || cult.rites.find((r) => r && r.status === 'live') || cult.rites[0]
      cult.rites = pick ? [pick] : []
      changed = true
    }
    if (cult.status === 'live' && !cultHasRealRite(cult)) {
      // A cult without one real rite does not count as a cult.
      cult.status = 'dissolved'
      cult.dissolvedDay = day
      cult.dissolvedAt = iso
      cult.dissolveReason = 'no real rite with a place, hour and action'
      for (const r of cult.rites) if (r) r.status = 'ended'
      changed = true
    }
    for (const rite of cult.rites) {
      if (!rite) continue
      const known = new Set((state.riteLog ?? []).filter((e) => e && e.cultId === cult.id && e.riteId === rite.id).map((e) => Number(e.day)))
      for (const k of rite.kept ?? []) {
        if (!k || known.has(Number(k.day))) continue
        const names = (k.names ?? []).map((n) => canonicalName(state, n)).filter(Boolean)
        const members: RiteMemberDay[] = names.map((name) => ({ name, status: 'kept', reason: 'kept the rite', at: k.at }))
        const entry: RiteDayLog = {
          at: k.at || iso,
          day: Number(k.day),
          cultId: cult.id,
          cultName: cult.name,
          riteId: rite.id,
          riteWords: rite.words,
          place: rite.place,
          placeLabel: rite.placeLabel,
          hour: Number(rite.hour),
          action: String(rite.action),
          members,
          kept: names,
          skipped: [],
          absent: [],
          counts: false,
          note: RITE_COUNT_NOTE,
          refs: k.refs ?? [],
        }
        pushRiteLog(state, entry)
        known.add(Number(k.day))
        changed = true
      }
      for (const m of rite.missed ?? []) {
        if (!m || known.has(Number(m.day))) continue
        const names = (m.names ?? []).map((n) => canonicalName(state, n)).filter(Boolean)
        const listed = names.length ? names : cult.members.map((n) => canonicalName(state, n)).filter(Boolean)
        const members: RiteMemberDay[] = listed.map((name) => ({ name, status: 'skipped', reason: m.why || 'missed the rite', at: m.at }))
        const entry: RiteDayLog = {
          at: m.at || iso,
          day: Number(m.day),
          cultId: cult.id,
          cultName: cult.name,
          riteId: rite.id,
          riteWords: rite.words,
          place: rite.place,
          placeLabel: rite.placeLabel,
          hour: Number(rite.hour),
          action: String(rite.action),
          members,
          kept: [],
          skipped: listed,
          absent: [],
          counts: false,
          note: RITE_COUNT_NOTE,
          refs: m.refs ?? [],
        }
        pushRiteLog(state, entry)
        known.add(Number(m.day))
        changed = true
      }
      updateRiteCounts(state, cult.id, rite)
    }
  }
  enforceRiteCaps(state)
  return changed
}

function pushHistory(state: CreatureState, line: Omit<SocietyHistoryLine, 'at' | 'day'> & { at?: string; day?: number }): void {
  const entry: SocietyHistoryLine = {
    at: line.at ?? new Date().toISOString(),
    day: line.day ?? dayOf(state),
    kind: line.kind,
    text: clean(line.text, 320),
    ...(line.who ? { who: line.who } : {}),
    ...(line.reason ? { reason: clean(line.reason, 240) } : {}),
    refs: line.refs ?? [],
  }
  state.societyHistory = [...(state.societyHistory ?? []), entry].slice(-MAX_SOCIETY_HISTORY)
}

export function enforceCaps(state: CreatureState): void {
  ensurePiece80(state)
  state.customs = [...(state.customs ?? [])]
    .sort((a, b) => Number(b.status === 'live') - Number(a.status === 'live') || Number(b.lastDay) - Number(a.lastDay))
    .slice(0, MAX_CUSTOMS)
  state.beliefs = [...(state.beliefs ?? [])]
    .sort((a, b) => Number(b.status === 'live') - Number(a.status === 'live') || Number(b.day) - Number(a.day))
    .slice(0, MAX_BELIEFS)
  state.cults = [...(state.cults ?? [])]
    .sort((a, b) => Number(b.status === 'live') - Number(a.status === 'live') || Number(b.day) - Number(a.day))
    .slice(0, MAX_CULTS)
  if (Array.isArray(state.religions)) {
    state.religions = [...state.religions]
      .sort((a, b) => Number(b.status === 'live') - Number(a.status === 'live') || Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
      .slice(0, MAX_RELIGIONS)
  }
  state.societyHistory = [...(state.societyHistory ?? [])].slice(-MAX_SOCIETY_HISTORY)
}

export function liveCustoms(state: CreatureState): Custom[] {
  return (state.customs ?? []).filter((c) => c && c.status === 'live')
}

function customsOfCircle(state: CreatureState, circleId: string): Custom[] {
  return liveCustoms(state)
    .filter((c) => c.circleId === circleId)
    .sort((a, b) => Number(b.count) - Number(a.count) || b.lastDay - a.lastDay)
}

function refForOccurrence(occ: CustomOccurrence): SocietyRef {
  return {
    source: occ.source,
    id: occ.sourceId,
    at: occ.at,
    day: occ.day,
    text: occ.text,
    names: [...occ.names],
  }
}

type Group = {
  circle: Circle
  kindKey: string
  place: string
  placeLabel: string
  category: IdeaCategory
  words: string
  occurrences: CustomOccurrence[]
}

/**
 * Build and refresh live customs from real shared jobs, circle customs and
 * passed-rule acts. Nothing is created without real events on two days.
 */
export function deriveCustoms(state: CreatureState, now: Date = new Date()): Custom[] {
  ensurePiece80(state)
  const day = dayOf(state)
  const iso = isoOf(now)
  const groups = new Map<string, Group>()
  const add = (
    circle: Circle,
    kindKey: string,
    place: string,
    category: IdeaCategory,
    words: string,
    occ: CustomOccurrence,
  ): void => {
    if (!occ.at || !Number.isFinite(occ.day) || !occ.names.length) return
    const key = `${circle.id}|${kindKey}`
    let g = groups.get(key)
    if (!g) {
      g = { circle, kindKey, place, placeLabel: labelOf(place), category, words, occurrences: [] }
      groups.set(key, g)
    }
    if (!g.occurrences.some((x) => x.at === occ.at && x.sourceId === occ.sourceId && x.day === occ.day)) {
      g.occurrences.push(occ)
    }
  }

  for (const circle of (state.circles ?? []).filter((c) => c && c.status === 'live')) {
    const members = new Set(circle.members)
    // Real shared customs already done by a circle.
    for (const entry of circle.customs ?? []) {
      if (!entry) continue
      const names = (entry.names ?? []).filter((n) => members.has(n))
      if (names.length < 2) continue
      const d = Number(entry.day)
      if (!Number.isFinite(d) || !entry.at) continue
      const place = entry.place || (circle.category === 'paint' ? 'artstudio' : circle.category)
      const category = entry.category || categoryForPlace(place, circle.category)
      add(circle, `circle:${category}:${place}`, place, category, circleCustomWords(circle, place), {
        at: entry.at,
        day: d,
        names,
        source: 'circle',
        sourceId: entry.id || `circle-${circle.id}-${entry.at}`,
        text: clean(entry.text, 220) || `${names.join(' and ')} did the custom of ${circle.name}.`,
      })
    }
    // Real shared jobs by two or more members at one place.
    for (const job of state.sharedJobs ?? []) {
      if (!job || job.status !== 'done') continue
      const workers = (job.workers ?? []).filter((n) => members.has(n))
      if (workers.length < 2) continue
      const d = typeof job.day === 'number' && Number.isFinite(job.day) ? job.day : dayOfAt(state, job.at)
      if (d === null || !job.at) continue
      const place = job.place || 'middle'
      const category = categoryForPlace(place, circle.category)
      const words = taskWords(job.task || job.result || '', labelOf(place))
      add(circle, `job:${place}:${slug(clean(job.task, 60))}`, place, category, words, {
        at: job.at,
        day: d,
        names: workers,
        source: 'sharedJob',
        sourceId: job.id || `job-${job.at}`,
        text: clean(job.result || job.task, 220),
      })
    }
    // A passed rule really followed or broken by circle members feeds a custom.
    for (const rule of state.rules ?? []) {
      if (!rule || rule.passedDay === undefined) continue
      for (const kind of ['follow', 'break'] as const) {
        const acts = kind === 'follow' ? rule.followed ?? [] : rule.broken ?? []
        if (!acts.length) continue
        const place = acts.find((a) => a && a.place)?.place || rulePlace(rule, kind)
        const category = categoryForPlace(place, rule.category)
        const words =
          kind === 'follow'
            ? `we follow the rule "${rule.words}" together`
            : `we break the rule "${rule.words}" together`
        const byDay = new Map<number, { at: string; names: string[]; text: string }>()
        for (const act of acts) {
          if (!act) continue
          const name = canonicalName(state, act.name)
          if (!name || !members.has(name)) continue
          const d = Number(act.day)
          if (!Number.isFinite(d)) continue
          const cur = byDay.get(d) ?? { at: act.at, names: [], text: act.text || words }
          if (!cur.names.includes(name)) cur.names.push(name)
          if (Date.parse(String(act.at ?? '')) > Date.parse(cur.at ?? '')) cur.at = act.at
          byDay.set(d, cur)
        }
        for (const [d, info] of byDay) {
          add(circle, `rule:${kind}:${rule.category}:${place}:${slug(rule.words)}`, place, category, words, {
            at: info.at,
            day: d,
            names: info.names,
            source: 'rule',
            sourceId: rule.id,
            text: clean(info.text, 220),
          })
        }
      }
    }
  }

  const byId = new Map((state.customs ?? []).map((c) => [c.id, c]))
  for (const g of groups.values()) {
    const days = Array.from(new Set(g.occurrences.map((o) => o.day))).sort((a, b) => a - b)
    const members = Array.from(new Set(g.occurrences.flatMap((o) => o.names))).sort()
    if (members.length < 2 || days.length < 2) continue
    const id = `custom-${g.circle.id}-${slug(g.kindKey)}`
    const existing = byId.get(id)
    // A dead custom does not revive; it faded after four quiet days.
    if (existing && existing.status === 'dead') continue
    const occurrences = [...(existing?.occurrences ?? []), ...g.occurrences]
      .filter((o, i, all) => all.findIndex((x) => x.at === o.at && x.sourceId === o.sourceId && x.day === o.day) === i)
      .sort((a, b) => a.day - b.day || Date.parse(a.at) - Date.parse(b.at))
      .slice(-60)
    const occDays = Array.from(new Set(occurrences.map((o) => o.day))).sort((a, b) => a - b)
    const occMembers = Array.from(new Set(occurrences.flatMap((o) => o.names))).sort()
    const firstDay = occDays[0]
    const lastDay = occDays[occDays.length - 1]
    const custom: Custom = {
      id: existing?.id ?? id,
      circleId: g.circle.id,
      circleName: g.circle.name,
      words: g.words,
      place: g.place,
      placeLabel: g.placeLabel,
      category: g.category,
      kindKey: g.kindKey,
      members: occMembers,
      memberCount: occMembers.length,
      firstDay,
      lastDay,
      count: occurrences.length,
      days: occDays,
      status: 'live',
      createdDay: existing?.createdDay ?? firstDay,
      occurrences,
      refs: occurrences.map(refForOccurrence).slice(-30),
    }
    if (existing) Object.assign(existing, custom)
    else {
      state.customs = [...(state.customs ?? []), custom]
      byId.set(custom.id, custom)
    }
  }

  // Four quiet days: the custom fades and dies.
  for (const custom of state.customs ?? []) {
    if (!custom || custom.status !== 'live') continue
    if (day - Number(custom.lastDay) >= CUSTOM_QUIET_DAYS) {
      custom.status = 'dead'
      custom.fadedDay = day
      custom.fadedAt = iso
      const reason = `no one did it for ${CUSTOM_QUIET_DAYS} days`
      pushHistory(state, {
        at: iso,
        day,
        kind: 'fade',
        who: custom.circleName,
        reason,
        text: `The custom "${custom.words}" of ${custom.circleName} faded and died after four quiet days.`,
        refs: [{ source: 'custom', id: custom.id, at: custom.fadedAt, day, text: custom.words }, ...(custom.refs ?? []).slice(-2)],
      })
    }
  }
  enforceCaps(state)
  return liveCustoms(state)
}

function recomputeBelief(state: CreatureState, belief: Belief, circle: Circle, iso: string, day: number): void {
  const positions = belief.positions ?? []
  const agree = positions.filter((p) => p && p.stance === 'agree').length
  const disagree = positions.filter((p) => p && p.stance === 'disagree').length
  const memberCount = circle.members.length
  const was = belief.status
  belief.support = agree
  belief.disagree = disagree
  belief.memberCount = memberCount
  if (agree * 2 > memberCount) {
    belief.status = 'live'
    if (belief.majoritySinceDay === undefined) belief.majoritySinceDay = day
    belief.quietDay = undefined
  } else {
    belief.status = 'quiet'
    if (belief.quietDay === undefined) belief.quietDay = day
    belief.majoritySinceDay = undefined
  }
  if (was !== belief.status) {
    if (belief.status === 'quiet') {
      const line = `The belief "${belief.words}" of ${circle.name} went quiet: ${agree} of ${memberCount} members agree.`
      pushEvent(state, 'belief', line, circle.members, iso, customsOfCircle(state, circle.id)[0]?.place ?? 'middle', labelOf(customsOfCircle(state, circle.id)[0]?.place ?? 'middle'))
      pushHistory(state, {
        at: iso,
        day,
        kind: 'belief',
        who: circle.name,
        reason: `support is ${agree} of ${memberCount}, below a majority`,
        text: line,
        refs: [{ source: 'belief', id: belief.id, at: iso, day, text: belief.words }],
      })
    } else {
      const line = `The circle ${circle.name} holds: ${belief.words} ${agree} of ${memberCount} members agree.`
      pushEvent(
        state,
        'belief',
        line,
        circle.members,
        iso,
        customsOfCircle(state, circle.id)[0]?.place ?? 'middle',
        labelOf(customsOfCircle(state, circle.id)[0]?.place ?? 'middle'),
        positions.map((p) => ({ who: p.name, text: `${p.stance === 'agree' ? 'I agree' : 'I disagree'}: ${p.why}` })),
      )
    }
  }
}

function quotedCustoms(customs: Custom[]): string {
  const quoted = customs.map((c) => `"${c.words}"`)
  return quoted.length === 1 ? quoted[0] : `${quoted.slice(0, -1).join(', ')} and ${quoted[quoted.length - 1]}`
}

function positionForMember(state: CreatureState, customs: Custom[], name: string, iso: string, day: number): BeliefPosition | null {
  for (const custom of customs) {
    const occ = (custom.occurrences ?? []).find((o) => o.names.includes(name))
    if (occ) {
      const ref = refForOccurrence(occ)
      return {
        name,
        at: iso,
        day,
        stance: 'agree',
        why: `I did "${custom.words}" on day ${occ.day} (${occ.source} ${occ.sourceId}).`,
        refs: [
          { source: 'custom', id: custom.id, at: occ.at, day: occ.day, text: custom.words, names: occ.names },
          ref,
        ],
      }
    }
  }
  const top = customs[0]
  for (const rule of state.rules ?? []) {
    if (!rule) continue
    const vote = (rule.votes ?? []).find((v) => v && v.name === name && v.vote === 'no')
    if (!vote) continue
    if (rule.category !== top.category) continue
    return {
      name,
      at: iso,
      day,
      stance: 'disagree',
      why: `I voted no on the rule "${rule.words}" on day ${rule.day}, so I do not hold "${top.words}" true.`,
      refs: [
        { source: 'rule', id: rule.id, at: vote.at ?? rule.at, day: rule.day, text: rule.words, names: [name] },
        { source: 'custom', id: top.id, at: iso, day, text: top.words },
      ],
    }
  }
  return null
}

/** Make or refresh a circle's belief when it has two or more live customs. */
export function ensureBeliefs(state: CreatureState, now: Date = new Date()): Belief[] {
  ensurePiece80(state)
  const iso = isoOf(now)
  const day = dayOf(state)
  for (const circle of (state.circles ?? []).filter((c) => c && c.status === 'live')) {
    const customs = customsOfCircle(state, circle.id).slice(0, 4)
    if (customs.length < 2) continue
    let belief = (state.beliefs ?? []).find((b) => b && b.circleId === circle.id)
    const isNew = !belief
    const shortRule = Number(state.version) >= 11
    if (!belief) {
      const source = `We hold it true that ${quotedCustoms(customs)}.`
      const nameContext = { subject: circle.subject, ideaWords: circle.ideaWords, category: circle.category }
      const words = shortRule ? (shortBeliefPhrase(customs.map((c) => c.words), source, nameContext) || source) : source
      belief = {
        id: `belief-${circle.id}`,
        circleId: circle.id,
        at: iso,
        day,
        words,
        ...(shortRule ? { source } : {}),
        customIds: customs.map((c) => c.id),
        customs: customs.map((c) => c.words),
        status: 'quiet',
        support: 0,
        disagree: 0,
        memberCount: circle.members.length,
        positions: [],
        formedDay: day,
        refs: [
          { source: 'custom', id: customs[0].id, at: iso, day, text: customs[0].words },
          ...customs.flatMap((c) => (c.refs ?? []).slice(-1)),
        ],
      }
      state.beliefs = [...(state.beliefs ?? []), belief]
    }
    const fullSource = `We hold it true that ${quotedCustoms(customs)}.`
    if (shortRule) {
      belief.source = fullSource
      const nameContext = { subject: circle.subject, ideaWords: circle.ideaWords, category: circle.category }
      const short = shortBeliefPhrase(customs.map((c) => c.words), fullSource, nameContext)
      if (short) belief.words = short
    } else {
      belief.words = fullSource
    }
    belief.customs = customs.map((c) => c.words)
    belief.customIds = customs.map((c) => c.id)
    belief.memberCount = circle.members.length
    belief.refs = [
      ...customs.map((c) => ({ source: 'custom' as const, id: c.id, at: iso, day, text: c.words })),
      ...customs.flatMap((c) => (c.refs ?? []).slice(-1)),
    ]
    for (const name of circle.members) {
      if (belief.positions.some((p) => p && p.name === name)) continue
      const pos = positionForMember(state, customs, name, iso, day)
      if (pos) belief.positions.push(pos)
    }
    recomputeBelief(state, belief, circle, iso, day)
    if (isNew && belief.status === 'live' && !(state.societyHistory ?? []).some((h) => h && h.kind === 'belief' && h.who === circle.name && h.reason === undefined && h.refs.some((r) => r.id === belief!.id))) {
      // first formation is kept in the history too
      pushHistory(state, {
        at: iso,
        day,
        kind: 'belief',
        who: circle.name,
        text: `The circle ${circle.name} stated the belief: ${belief.words}`,
        refs: [{ source: 'belief', id: belief.id, at: iso, day, text: belief.words }],
      })
    }
  }
  // Announce new live beliefs once (the first call leaves status quiet then live).
  enforceCaps(state)
  return state.beliefs ?? []
}

function setPosition(
  state: CreatureState,
  beliefId: string,
  nameRaw: string,
  stance: 'agree' | 'disagree',
  whyRaw: string,
  at: Date | string = new Date(),
): Belief | null {
  ensurePiece80(state)
  const belief = (state.beliefs ?? []).find((b) => b && b.id === beliefId)
  if (!belief) return null
  const circle = (state.circles ?? []).find((c) => c && c.id === belief.circleId)
  if (!circle || circle.status !== 'live') return null
  const name = canonicalName(state, nameRaw)
  const why = clean(whyRaw, 220)
  const known = Boolean(
    name &&
      (canonicalName(state, String(state.name || 'Rivet')) === name ||
        (state.neighbours ?? []).some((n) => n && canonicalName(state, n.name) === name)),
  )
  if (!name || !why || !known) return null
  const iso = isoOf(at)
  const day = dayOf(state)
  const pos: BeliefPosition = {
    name,
    at: iso,
    day,
    stance,
    why,
    refs: [
      { source: 'belief', id: belief.id, at: iso, day, text: belief.words },
      { source: 'day', id: `day:${day}`, at: iso, day },
    ],
  }
  belief.positions = [...belief.positions.filter((p) => p && p.name !== name), pos]
  const line = `${name} ${stance === 'agree' ? 'agreed' : 'disagreed'} with the belief "${belief.words}": "${why}".`
  pushEvent(state, 'belief', line, [name], iso, customsOfCircle(state, circle.id)[0]?.place ?? 'middle', labelOf(customsOfCircle(state, circle.id)[0]?.place ?? 'middle'))
  remember(state, name, iso, line)
  recomputeBelief(state, belief, circle, iso, day)
  return belief
}

export function agreeBelief(state: CreatureState, beliefId: string, name: string, why: string, at: Date | string = new Date()): Belief | null {
  return setPosition(state, beliefId, name, 'agree', why, at)
}

export function disagreeBelief(state: CreatureState, beliefId: string, name: string, why: string, at: Date | string = new Date()): Belief | null {
  return setPosition(state, beliefId, name, 'disagree', why, at)
}

export function generateCultName(circle: Circle, customs: Custom[]): string {
  const place = customs[0]?.place ?? 'middle'
  const raw = PLACE_NAME[place] ?? (clean(circle.subject, 24) || 'Yard')
  // Piece 85: never double the leading article ("The the pond Circle").
  const plain = raw.replace(/^(?:the\s+)+/i, '').trim() || 'Yard'
  const base = `The ${plain} Circle`
  return base.length <= 32 ? base : `The ${plain.slice(0, 20)} Circle`
}

function makeRite(
  state: CreatureState,
  cultId: string,
  custom: Custom,
  iso: string,
  day: number,
  beliefWords?: string,
): Rite {
  const hour = riteHourOf(state, custom, iso)
  return {
    id: `rite-${slug(cultId)}-1-${slug(custom.id)}`,
    customId: custom.id,
    words: clean(custom.words, 220),
    place: custom.place,
    placeLabel: custom.placeLabel,
    category: custom.category,
    status: 'live',
    kept: [],
    missed: [],
    conflicts: [],
    breaks: [],
    refs: [
      { source: 'custom', id: custom.id, at: iso, day, text: custom.words },
      ...(custom.refs ?? []).slice(-2),
    ],
    hour,
    action: riteActionOf(custom.words),
    ...(beliefWords ? { beliefWords } : {}),
    daysKept: [],
    counts: false,
    note: RITE_COUNT_NOTE,
  }
}

/** A circle whose belief held a majority for two more days becomes a cult. */
export function maybeFormCults(state: CreatureState, now: Date = new Date()): Cult[] {
  ensurePiece80(state)
  const iso = isoOf(now)
  const day = dayOf(state)
  for (const belief of state.beliefs ?? []) {
    if (!belief || belief.status !== 'live') continue
    const circle = (state.circles ?? []).find((c) => c && c.id === belief.circleId && c.status === 'live')
    if (!circle) continue
    if (belief.support * 2 <= circle.members.length) continue
    if (belief.majoritySinceDay === undefined) belief.majoritySinceDay = day
    if (day - Number(belief.majoritySinceDay) < CULT_MAJORITY_DAYS) continue
    if ((state.cults ?? []).some((c) => c && c.circleId === circle.id && c.status === 'live')) continue
    const customs = customsOfCircle(state, circle.id)
    if (customs.length < 2) continue
    const topCustom = customs.find((c) => c.category === circle.category) || customs[0]
    if (!topCustom || !clean(topCustom.words) || !clean(topCustom.place)) continue
    const topPlace = topCustom.place
    const name = generateCultName(circle, customs)
    let id = `cult-${circle.id}-${day}`
    let n = 1
    while ((state.cults ?? []).some((c) => c && c.id === id)) id = `cult-${circle.id}-${day}-${++n}`
    const rites = [makeRite(state, id, topCustom, iso, day, belief.words)]
    const cult: Cult = {
      id,
      circleId: circle.id,
      beliefId: belief.id,
      name,
      at: iso,
      day,
      formedDay: day,
      status: 'live',
      members: [...circle.members],
      left: [],
      rites,
      checkedDay: day,
      refs: [
        { source: 'belief', id: belief.id, at: iso, day, text: belief.words },
        ...customs.map((c) => ({ source: 'custom' as const, id: c.id, at: iso, day, text: c.words })),
      ],
    }
    state.cults = [...(state.cults ?? []), cult]
    pushRiteEvent(state, {
      at: iso,
      day,
      kind: 'formed',
      cultId: cult.id,
      riteId: rites[0].id,
      text: `${name} formed with one rite from its belief: ${rites[0].action} at ${rites[0].placeLabel} at ${rites[0].hour}:00.`,
      reason: `belief "${belief.words}"`, 
      refs: [{ source: 'rite', id: rites[0].id, at: iso, day, text: rites[0].words, names: [...circle.members] }, { source: 'cult', id: cult.id, at: iso, day, text: name }],
    })
    const place = topPlace
    pushEvent(
      state,
      'cult',
      `The circle ${circle.name} became the cult ${name}. ${circle.members.length} members joined.`,
      circle.members,
      iso,
      place,
      labelOf(place),
      belief.positions.map((p) => ({ who: p.name, text: `${p.stance === 'agree' ? 'I agree' : 'I disagree'}: ${p.why}` })),
    )
    for (const nameMember of circle.members) {
      const reason = `held the belief "${belief.words}" with ${belief.support} of ${belief.memberCount} members agreeing`
      pushHistory(state, {
        at: iso,
        day,
        kind: 'join',
        who: nameMember,
        reason,
        text: `${nameMember} joined ${name} on day ${day}: ${reason}.`,
        refs: [
          { source: 'cult', id: cult.id, at: iso, day, text: name },
          { source: 'belief', id: belief.id, at: iso, day, text: belief.words },
        ],
      })
      remember(state, nameMember, iso, `I joined ${name} on day ${day} because I hold the belief "${belief.words}".`)
    }
  }
  enforceCaps(state)
  return state.cults ?? []
}

export function ruleForbidsRite(rule: { status?: string; words?: string; category?: IdeaCategory }, rite: { category?: IdeaCategory; place?: string; words?: string }): boolean {
  if (!rule || rule.status !== 'passed') return false
  const words = clean(rule.words, 200).toLowerCase()
  const forbids = /\bno\b|\bmust not\b|\bforbid|\bnever\b|\bnot allowed\b/.test(words)
  if (!forbids) return false
  const wordsText = clean(rite.words, 120).toLowerCase()
  // A rule that names a real action forbids only that action, not another
  // custom that happens to share the circle's old category label.
  const action = words.match(/\b(?:no|never|must not|forbid(?:s|den)?|not allowed)\s+(?:more\s+)?(painting|paint|sitting|sit|digging|dig|tending|tend|walking|walk|talking|talk|checking|check|looking|look)\b/)
  if (action) {
    const stems: Record<string, string> = {
      painting: 'paint', paint: 'paint', sitting: 'sit', sit: 'sit',
      digging: 'dig', dig: 'dig', tending: 'tend', tend: 'tend',
      walking: 'walk', walk: 'walk', talking: 'talk', talk: 'talk',
      checking: 'check', check: 'check', looking: 'look', look: 'look',
    }
    const stem = stems[action[1]] || action[1]
    return new RegExp(`\\b${stem}(?:ing|ed|s|es)?\\b`).test(wordsText)
  }
  if (rule.category && rite.category && rule.category === rite.category) return true
  const placeWord = rite.place ? PLACE_NAME[rite.place]?.toLowerCase() ?? rite.place : ''
  if (placeWord && words.includes(placeWord)) return true
  return false
}


function robotNamesLocal(state: CreatureState): string[] {
  const out: string[] = []
  const add = (n: unknown) => {
    const v = canonicalName(state, String(n ?? ''))
    if (v && !out.includes(v)) out.push(v)
  }
  add(state.name || 'Rivet')
  for (const n of state.neighbours ?? []) add(n?.name)
  add(state.neighbour?.name)
  return out
}

function robotPlaceLocal(state: CreatureState, nameRaw: string): string {
  const name = canonicalName(state, nameRaw)
  if (name === canonicalName(state, String(state.name || 'Rivet'))) return String(state.place || 'middle')
  const n = (state.neighbours ?? []).find((r) => r && canonicalName(state, r.name) === name) ?? (state.neighbour && canonicalName(state, state.neighbour.name) === name ? state.neighbour : null)
  return String(n?.place || 'middle')
}

type RecordRiteDayOpts = {
  cultId: string
  day?: number
  at?: Date | string
  members?: { name: string; status: RiteMemberStatus; reason?: string; at?: string }[]
  seenBy?: string[]
  ruleId?: string
  missWhy?: string
}

/** Record one real day of a rite for every member: kept, skipped, or absent with a reason. */
export function recordRiteDay(state: CreatureState, opts: RecordRiteDayOpts): { log?: RiteDayLog; why?: string } {
  ensurePiece84(state, opts.at ? new Date(opts.at) : new Date())
  const cult = (state.cults ?? []).find((c) => c && c.id === opts.cultId && cultHasRealRite(c))
  if (!cult) return { why: 'there is no live cult with a real rite' }
  const rite = (cult.rites ?? [])[0]
  if (!rite) return { why: 'that cult has no real rite' }
  const now = opts.at ? new Date(opts.at) : new Date()
  const iso = isoOf(now)
  const day = Number.isFinite(Number(opts.day)) ? Number(opts.day) : dayOf(state)
  const already = (state.riteLog ?? []).find((e) => e && e.cultId === cult.id && e.riteId === rite.id && Number(e.day) === day)
  if (already) return { log: already, why: 'that rite day is already recorded' }
  const memberNames = Array.from(new Set([...cult.members.map((n) => canonicalName(state, n)).filter(Boolean), ...(opts.members ?? []).map((m) => canonicalName(state, m.name)).filter(Boolean)]))
  const given = new Map<string, { status: RiteMemberStatus; reason: string; at?: string }>()
  for (const m of opts.members ?? []) {
    const name = canonicalName(state, m.name)
    if (!name) continue
    const status: RiteMemberStatus = m.status === 'kept' || m.status === 'skipped' || m.status === 'absent' ? m.status : 'absent'
    const fallback = status === 'kept' ? 'kept the rite' : status === 'skipped' ? 'skipped the rite' : 'was absent'
    const reason = clean(m.reason, 220) || fallback
    given.set(name, { status, reason, ...(m.at ? { at: m.at } : {}) })
  }
  const members: RiteMemberDay[] = memberNames.map((name) => {
    const m = given.get(name)
    if (m) return { name, status: m.status, reason: m.reason, ...(m.at ? { at: m.at } : {}) }
    return { name, status: 'absent' as const, reason: 'no record for this member that day', at: iso }
  })
  const kept = members.filter((m) => m.status === 'kept').map((m) => m.name)
  const skipped = members.filter((m) => m.status === 'skipped').map((m) => m.name)
  const absent = members.filter((m) => m.status === 'absent').map((m) => m.name)
  const keptDays = new Set<number>()
  for (const e of state.riteLog ?? []) if (e && e.cultId === cult.id && e.riteId === rite.id && e.kept?.length) keptDays.add(Number(e.day))
  if (kept.length) keptDays.add(day)
  const counts = keptDays.size >= RITE_MIN_KEPT_DAYS
  const note = counts
    ? `This rite counts: it was kept on ${keptDays.size} real days.`
    : `${RITE_COUNT_NOTE} Kept on ${keptDays.size} real day(s) so far.`
  const refs: SocietyRef[] = [
    { source: 'rite', id: rite.id, at: iso, day, text: rite.words, names: [...cult.members] },
    { source: 'cult', id: cult.id, at: iso, day, text: cult.name, names: [...cult.members] },
    { source: 'custom', id: rite.customId, at: iso, day, text: rite.words },
    { source: 'belief', id: cult.beliefId, at: iso, day },
    { source: 'day', id: `day:${day}`, at: iso, day },
  ]
  const log: RiteDayLog = {
    at: iso,
    day,
    cultId: cult.id,
    cultName: cult.name,
    riteId: rite.id,
    riteWords: rite.words,
    place: rite.place,
    placeLabel: rite.placeLabel,
    hour: Number(rite.hour ?? 6),
    action: String(rite.action || rite.words),
    members,
    kept,
    skipped,
    absent,
    counts,
    note,
    ...(opts.seenBy?.length ? { seenBy: opts.seenBy.map((n) => canonicalName(state, n)).filter(Boolean) } : {}),
    refs,
  }
  pushRiteLog(state, log)
  if (kept.length) {
    rite.kept = [...(rite.kept ?? []).filter((k) => k && Number(k.day) !== day), { at: iso, day, names: kept, refs }]
    cult.lastKeptDay = Math.max(Number(cult.lastKeptDay ?? 0), day)
    for (const name of kept) {
      const belief = (state.beliefs ?? []).find((b) => b && b.id === cult.beliefId)
      if (belief) agreeBelief(state, belief.id, name, `I kept the rite "${rite.words}" on day ${day}.`, now)
      remember(state, name, iso, `I kept the rite "${rite.words}" with ${cult.name} at ${rite.placeLabel} on day ${day}.`)
    }
    const title = `${kept.join(' and ')} kept the rite "${rite.words}" at ${rite.placeLabel} for ${cult.name}.`
    pushEvent(state, 'rite', title, kept, iso, rite.place, labelOf(rite.place))
    pushRiteEvent(state, {
      at: iso,
      day,
      kind: 'kept',
      cultId: cult.id,
      riteId: rite.id,
      who: kept.join(', '),
      text: title,
      reason: skipped.length || absent.length ? `partly kept; skipped: ${skipped.join(', ') || 'none'}; absent: ${absent.join(', ') || 'none'}` : 'all members kept it',
      refs,
    })
    for (const name of kept) {
      setActor(state, name, iso, {
        place: rite.place,
        activity: `keeping the rite: ${rite.words}`,
        lastAction: 'ritual',
        lastResult: `${name} kept the rite "${rite.words}" at ${rite.placeLabel}.`,
        thought: `${name} kept the rite "${rite.words}" at ${rite.placeLabel}.`,
      })
    }
  } else {
    const why = opts.missWhy || [...skipped, ...absent].map((n) => `${n}: ${members.find((m) => m.name === n)?.reason || 'missed'}`).join('; ') || 'no member kept the rite that day'
    const title = `No member kept the rite "${rite.words}" at ${rite.placeLabel} for ${cult.name}: ${why}.`
    pushEvent(state, 'rite', title, [...skipped, ...absent], iso, rite.place, labelOf(rite.place))
    pushRiteEvent(state, {
      at: iso,
      day,
      kind: skipped.length ? 'skipped' : 'absent',
      cultId: cult.id,
      riteId: rite.id,
      who: [...skipped, ...absent].join(', '),
      text: title,
      reason: why,
      refs,
    })
  }
  const missNames = skipped
  if (missNames.length || !kept.length) {
    const why = opts.missWhy || skipped.map((n) => members.find((m) => m.name === n)?.reason || 'skipped the rite').join('; ') || 'no member kept the rite that day'
    rite.missed = [...(rite.missed ?? []).filter((m) => m && Number(m.day) !== day), { at: iso, day, names: missNames, why, ...(opts.ruleId ? { ruleId: opts.ruleId } : {}), refs }]
  }
  updateRiteCounts(state, cult.id, rite)
  // A member who skips twice may be cast out with its recorded cause.
  for (const name of skipped) {
    const skipCount = (state.riteLog ?? []).filter(
      (e) => e && e.cultId === cult.id && e.riteId === rite.id && e.members?.some((m) => m.name === name && m.status === 'skipped'),
    ).length
    if (skipCount >= 2) {
      const reasons = (state.riteLog ?? [])
        .filter((e) => e && e.cultId === cult.id && e.riteId === rite.id && e.members?.some((m) => m.name === name && m.status === 'skipped'))
        .map((e) => `${e.day}: ${e.members.find((m) => m.name === name)?.reason || 'skipped'}`)
        .join('; ')
      castOutCultMember(state, cult.id, name, `skipped the rite "${rite.words}" twice (${reasons})`, now)
    }
  }
  enforceRiteCaps(state)
  return { log }
}

/** Cast a twice-skipping member out of the cult with its real cause. */
export function castOutCultMember(
  state: CreatureState,
  cultId: string,
  nameRaw: string,
  whyRaw: string,
  at: Date | string = new Date(),
): Cult | null {
  ensurePiece80(state)
  const cult = (state.cults ?? []).find((c) => c && c.id === cultId && c.status === 'live')
  if (!cult) return null
  const name = canonicalName(state, nameRaw)
  const why = clean(whyRaw, 240)
  if (!name || !why || !cult.members.includes(name)) return null
  const iso = isoOf(at)
  const day = dayOf(state)
  const rite = cult.rites?.[0]
  const refs: SocietyRef[] = [
    { source: 'cult', id: cult.id, at: iso, day, text: cult.name, names: [name] },
    { source: 'belief', id: cult.beliefId, at: iso, day },
    ...(rite ? [{ source: 'rite' as const, id: rite.id, at: iso, day, text: rite.words }] : []),
  ]
  cult.members = cult.members.filter((m) => m !== name)
  cult.left.push({ name, at: iso, day, why, cause: 'skipped the rite twice', castOut: true, refs })
  const line = `${name} was cast out of ${cult.name} on day ${day}: "${why}".`
  pushEvent(state, 'cult', line, [name], iso, rite?.place ?? 'middle', labelOf(rite?.place ?? 'middle'))
  remember(state, name, iso, line)
  pushHistory(state, { at: iso, day, kind: 'leave', who: name, reason: why, text: line, refs })
  if (rite) {
    pushRiteEvent(state, { at: iso, day, kind: 'cast-out', cultId: cult.id, riteId: rite.id, who: name, text: line, reason: why, refs })
  }
  return cult
}

/** An outsider who sees the rite kept starts doing it; this is a real custom under piece 80. */
export function copyRiteAsCustom(
  state: CreatureState,
  opts: { cultId: string; by: string; at?: Date | string; sawDay?: number; saw?: boolean },
): { custom: Custom | null; why: string } {
  ensurePiece84(state, opts.at ? new Date(opts.at) : new Date())
  const cult = (state.cults ?? []).find((c) => c && c.id === opts.cultId && cultHasRealRite(c))
  if (!cult) return { custom: null, why: 'there is no live cult with a real rite to copy' }
  const by = canonicalName(state, opts.by)
  if (!by) return { custom: null, why: 'a copying robot is missing' }
  if (cult.members.includes(by)) return { custom: null, why: 'a cult member already keeps the rite' }
  const rite = (cult.rites ?? [])[0]
  if (!rite) return { custom: null, why: 'that cult has no real rite to copy' }
  const keptEntry = (state.riteLog ?? []).find(
    (e) =>
      e &&
      e.cultId === cult.id &&
      e.riteId === rite.id &&
      e.kept?.length > 0 &&
      (opts.sawDay === undefined || Number(e.day) === Number(opts.sawDay)),
  )
  if (!keptEntry) return { custom: null, why: 'no real day of this rite was kept yet' }
  const sawAtPlace = robotPlaceLocal(state, by) === rite.place
  const sawRecorded = Boolean(keptEntry.seenBy?.includes(by))
  if (!opts.saw && !sawAtPlace && !sawRecorded) {
    return { custom: null, why: `${by} did not see the rite kept` }
  }
  const existing = (state.customs ?? []).find(
    (c) => c && c.copiedFrom && c.copiedFrom.cultId === cult.id && c.copiedFrom.riteId === rite.id && c.copiedFrom.by === by,
  )
  if (existing) return { custom: existing, why: '' }
  const now = opts.at ? new Date(opts.at) : new Date()
  const iso = isoOf(now)
  const day = dayOf(state)
  let id = `custom-rite-${slug(cult.id)}-${slug(rite.id)}-${slug(by)}`
  let n = 1
  while ((state.customs ?? []).some((c) => c && c.id === id)) id = `custom-rite-${slug(cult.id)}-${slug(rite.id)}-${slug(by)}-${++n}`
  const refs: SocietyRef[] = [
    { source: 'rite', id: rite.id, at: iso, day, text: rite.words, names: [by, ...cult.members] },
    { source: 'cult', id: cult.id, at: iso, day, text: cult.name, names: [by, ...cult.members] },
    { source: 'belief', id: cult.beliefId, at: iso, day },
    { source: 'day', id: `day:${keptEntry.day}`, at: keptEntry.at, day: Number(keptEntry.day) },
  ]
  const custom: Custom = {
    id,
    circleId: cult.circleId,
    circleName: cult.name,
    words: rite.words,
    place: rite.place,
    placeLabel: rite.placeLabel,
    category: rite.category,
    kindKey: `rite-copy:${rite.id}`,
    members: [by],
    memberCount: 1,
    firstDay: day,
    lastDay: day,
    count: 1,
    days: [day],
    status: 'live',
    createdDay: day,
    occurrences: [
      {
        at: iso,
        day,
        names: [by],
        source: 'rite',
        sourceId: `${cult.id}:${rite.id}`,
        text: `${by} copied the rite "${rite.words}" from ${cult.name} after seeing it kept on day ${keptEntry.day}.`,
      },
    ],
    refs,
    copiedFrom: {
      kind: 'rite',
      cultId: cult.id,
      riteId: rite.id,
      cultName: cult.name,
      riteWords: rite.words,
      by,
      day,
      sawKeptDay: Number(keptEntry.day),
      at: iso,
    },
  }
  state.customs = [...(state.customs ?? []), custom]
  remember(state, by, iso, `I saw ${cult.name} keep the rite "${rite.words}" on day ${keptEntry.day}, so I started doing it too.`)
  pushRiteEvent(state, {
    at: iso,
    day,
    kind: 'copied',
    cultId: cult.id,
    riteId: rite.id,
    who: by,
    text: `${by} copied the rite "${rite.words}" from ${cult.name} after seeing it kept on day ${keptEntry.day}.`,
    reason: `saw it kept on day ${keptEntry.day}`,
    refs,
  })
  pushHistory(state, {
    at: iso,
    day,
    kind: 'rite',
    who: by,
    reason: `copied from ${cult.name} day ${keptEntry.day}`,
    text: `${by} copied the rite "${rite.words}" from ${cult.name} and started a custom.`,
    refs,
  })
  enforceCaps(state)
  return { custom, why: '' }
}

/**
 * Keep the cult's live rites once a day. A rule conflict is not resolved in
 * silence: each member either breaks the rule and keeps the rite, or misses
 * the rite, and both choices are stored with real ids and the day.
 */
export function keepRites(
  state: CreatureState,
  now: Date = new Date(),
  opts: { isBusy?: (name: string) => boolean; onAct?: (name: string) => void; waitForHour?: boolean } = {},
): RobotEvent[] {
  ensurePiece84(state, now)
  const before = (state.robotEvents ?? []).length
  const iso = isoOf(now)
  const day = dayOf(state)
  const resolved = (rite: Rite): boolean =>
    (state.riteLog ?? []).some((e) => e && e.cultId && e.riteId === rite.id && Number(e.day) === day) ||
    (rite.kept ?? []).some((k) => k && Number(k.day) === day) ||
    (rite.missed ?? []).some((m) => m && Number(m.day) === day) ||
    (rite.conflicts ?? []).some((c) => c && Number(c.day) === day)

  for (const cult of liveCults(state)) {
    if (state.sleeping) continue
    // A hardened cult starts its own rite the day after it forms.
    if (cult.religionId && Number(cult.formedDay) >= day) continue
    const rite = (cult.rites ?? [])[0]
    if (!rite || rite.status !== 'live' || resolved(rite)) continue
    if (opts.waitForHour !== false && Number(state.hour) < Number(rite.hour ?? 0)) continue
    const conflictRule = (state.rules ?? []).find((r) => r && r.status === 'passed' && ruleForbidsRite(r, rite))
    const memberNames = cult.members.map((n) => canonicalName(state, n)).filter(Boolean)
    const free = memberNames.filter((n) => !opts.isBusy?.(n))
    if (!free.length && !conflictRule) continue
    const members: { name: string; status: RiteMemberStatus; reason: string }[] = []
    const baseRefs: SocietyRef[] = [
      { source: 'rite', id: rite.id, at: iso, day, text: rite.words, names: memberNames },
      { source: 'cult', id: cult.id, at: cult.at, day: cult.day, text: cult.name, names: memberNames },
      { source: 'custom', id: rite.customId, at: iso, day, text: rite.words },
    ]
    if (conflictRule) {
      const noVoters = free.filter((n) => (conflictRule.votes ?? []).some((v) => v && v.name === n && v.vote === 'no'))
      const obeyers = free.filter((n) => !noVoters.includes(n))
      const conflict = (member: string, choice: RiteConflict['choice'], why: string): void => {
        const refsWithRule: SocietyRef[] = [
          { source: 'rule', id: conflictRule.id, at: conflictRule.at || iso, day: Number.isFinite(Number(conflictRule.day)) ? Number(conflictRule.day) : day, text: conflictRule.words },
          ...baseRefs,
        ]
        rite.conflicts = [...(rite.conflicts ?? []), { at: iso, day, ruleId: conflictRule.id, ruleWords: conflictRule.words, riteId: rite.id, member, choice, why, refs: refsWithRule }]
        pushHistory(state, {
          at: iso,
          day,
          kind: 'conflict',
          who: member,
          reason: `the rule "${conflictRule.words}" forbids the rite "${rite.words}"`,
          text: why,
          refs: baseRefs,
        })
      }
      if (noVoters.length) {
        for (const name of noVoters) {
          const text = `${name} broke the rule "${conflictRule.words}" to keep the rite "${rite.words}".`
          const act = { at: iso, day, name, text, place: rite.place }
          conflictRule.broken.push(act)
          if (conflictRule.broken.length > 60) conflictRule.broken.splice(0, conflictRule.broken.length - 60)
          conflict(name, 'broke-rule', text)
          members.push({ name, status: 'kept', reason: `broke the rule "${conflictRule.words}" to keep the rite` })
        }
        for (const name of obeyers) {
          const why = `${name} obeyed the rule "${conflictRule.words}" and missed the rite "${rite.words}".`
          conflict(name, 'missed-rite', why)
          members.push({ name, status: 'skipped', reason: `obeyed the rule "${conflictRule.words}"` })
        }
        for (const name of memberNames) {
          if (!members.some((m) => m.name === name)) members.push({ name, status: 'absent', reason: 'was busy with another act' })
        }
        recordRiteDay(state, { cultId: cult.id, day, at: now, members, ruleId: conflictRule.id, seenBy: [] })
        for (const m of members) if (m.status === 'kept') opts.onAct?.(m.name)
      } else {
        for (const name of memberNames) {
          if (obeyers.includes(name)) {
            const why = `${name} missed the rite "${rite.words}" because the rule "${conflictRule.words}" forbids it.`
            conflict(name, 'missed-rite', why)
            members.push({ name, status: 'skipped', reason: `the rule "${conflictRule.words}" forbids the rite` })
          } else if (free.includes(name)) {
            members.push({ name, status: 'missed-rite' as never, reason: '' })
          } else {
            members.push({ name, status: 'absent', reason: 'was busy with another act' })
          }
        }
        for (const m of members) if ((m.status as string) === 'missed-rite') m.status = 'skipped'
        recordRiteDay(state, {
          cultId: cult.id,
          day,
          at: now,
          members,
          ruleId: conflictRule.id,
          missWhy: `the rule "${conflictRule.words}" forbade the rite "${rite.words}"`,
          seenBy: [],
        })
      }
      continue
    }
    const memberStatus = (name: string): { status: RiteMemberStatus; reason: string } => {
      if (opts.isBusy?.(name)) return { status: 'absent', reason: `${name} was busy with another act.` }
      const rec = (state.neighbours ?? []).find((r) => r && canonicalName(state, r.name) === name)
      const lastAction = rec?.lastAction || (name === canonicalName(state, String(state.name || 'Rivet')) ? state.lastAction : '')
      const place = robotPlaceLocal(state, name)
      if (lastAction && !['walk', 'ritual', ''].includes(lastAction) && place !== rite.place) {
        const act = rec?.activity || lastAction
        return { status: 'skipped', reason: `${name} stayed at ${labelOf(place)} for ${act}` }
      }
      return { status: 'kept', reason: 'kept the rite' }
    }
    const seenBy = robotNamesLocal(state).filter((n) => !memberNames.includes(n) && robotPlaceLocal(state, n) === rite.place)
    for (const name of memberNames) members.push({ name, ...memberStatus(name) })
    const keptNames = members.filter((m) => m.status === 'kept').map((m) => m.name)
    if (!keptNames.length && members.every((m) => m.status === 'absent')) continue
    recordRiteDay(state, { cultId: cult.id, day, at: now, members, seenBy })
    for (const name of keptNames) opts.onAct?.(name)
  }
  enforceCaps(state)
  enforceRiteCaps(state)
  return (state.robotEvents ?? []).slice(before)
}

function dissolveCult(state: CreatureState, cult: Cult, day: number, iso: string): void {
  cult.status = 'dissolved'
  cult.dissolvedDay = day
  cult.dissolvedAt = iso
  cult.dissolveReason = `no live rite was kept for ${CULT_NO_RITE_DAYS} days`
  for (const rite of cult.rites ?? []) {
    if (rite && rite.status === 'live') rite.status = 'ended'
  }
  const line = `${cult.name} dissolved back to a plain circle on day ${day}: no live rite was kept for three days.`
  pushEvent(state, 'cult', line, cult.members, iso, cult.rites[0]?.place ?? 'middle', labelOf(cult.rites[0]?.place ?? 'middle'))
  for (const name of cult.members) remember(state, name, iso, line)
  pushHistory(state, {
    at: iso,
    day,
    kind: 'dissolve',
    who: cult.name,
    reason: cult.dissolveReason,
    text: line,
    refs: [
      { source: 'cult', id: cult.id, at: iso, day, text: cult.name },
      { source: 'belief', id: cult.beliefId, at: iso, day },
    ],
  })
}

/** Mark missed days and dissolve a cult after three days with no rite kept. */
export function checkCultDays(state: CreatureState, now: Date = new Date()): Cult[] {
  ensurePiece84(state, now)
  const iso = isoOf(now)
  const day = dayOf(state)
  for (const cult of (state.cults ?? []).filter((c) => c && c.status === 'live' && cultHasRealRite(c))) {
    const checked = Number.isFinite(Number(cult.checkedDay)) ? Number(cult.checkedDay) : Number(cult.formedDay)
    for (let d = checked; d < day; d++) {
      for (const rite of cult.rites ?? []) {
        if (!rite || rite.status !== 'live') continue
        const already =
          (state.riteLog ?? []).some((e) => e && e.cultId === cult.id && e.riteId === rite.id && Number(e.day) === d) ||
          (rite.kept ?? []).some((k) => k && Number(k.day) === d) ||
          (rite.missed ?? []).some((m) => m && Number(m.day) === d) ||
          (rite.conflicts ?? []).some((c) => c && Number(c.day) === d)
        if (already) continue
        const members = cult.members.map((n) => ({
          name: n,
          status: 'absent' as RiteMemberStatus,
          reason: 'no member kept the rite that day',
        }))
        recordRiteDay(state, { cultId: cult.id, day: d, at: now, members, missWhy: 'no member kept the rite that day' })
      }
    }
    cult.checkedDay = day
    const base = Number.isFinite(Number(cult.lastKeptDay)) ? Number(cult.lastKeptDay) : Number(cult.formedDay)
    if (day - base >= CULT_NO_RITE_DAYS) dissolveCult(state, cult, day, iso)
  }
  enforceRiteCaps(state)
  return state.cults ?? []
}

/** A member leaves the cult and says why; the leave and reason stay in history. */
export function leaveCult(state: CreatureState, cultId: string, nameRaw: string, whyRaw: string, at: Date | string = new Date()): Cult | null {
  ensurePiece80(state)
  const cult = (state.cults ?? []).find((c) => c && c.id === cultId && c.status === 'live')
  if (!cult) return null
  const name = canonicalName(state, nameRaw)
  const why = clean(whyRaw, 220)
  if (!name || !why || !cult.members.includes(name)) return null
  const iso = isoOf(at)
  const day = dayOf(state)
  const refs: SocietyRef[] = [
    { source: 'cult', id: cult.id, at: iso, day, text: cult.name },
    { source: 'belief', id: cult.beliefId, at: iso, day },
  ]
  cult.members = cult.members.filter((m) => m !== name)
  cult.left.push({ name, at: iso, day, why, refs })
  const line = `${name} left ${cult.name} on day ${day}: "${why}".`
  pushEvent(state, 'cult', line, [name], iso, cult.rites[0]?.place ?? 'middle', labelOf(cult.rites[0]?.place ?? 'middle'))
  remember(state, name, iso, line)
  pushHistory(state, { at: iso, day, kind: 'leave', who: name, reason: why, text: line, refs })
  return cult
}

/* ------------------------------------------------------------ religion ---- */

const RELIGION_STOP = new Set([
  'the', 'a', 'an', 'we', 'our', 'i', 'it', 'this', 'that', 'these', 'those',
  'hold', 'holds', 'true', 'together', 'and', 'or', 'at', 'in', 'on', 'by',
  'with', 'for', 'to', 'of', 'from', 'as', 'is', 'are', 'was', 'were', 'be',
  'looks', 'look', 'grow', 'grows', 'sit', 'sits', 'check', 'checks', 'paint',
  'paints', 'tend', 'tends', 'dig', 'digs', 'read', 'reads', 'make', 'makes',
  'keep', 'keeps', 'best', 'night', 'day', 'every', 'some', 'all', 'more',
  'same', 'subject', 'thing', 'things', 'something', 'unknown', 'whatever', 'stuff',
])

function phraseFromReligionText(raw: string): string {
  let text = clean(raw, 260)
    .toLowerCase()
    .replace(/["\u201c\u201d'.!?,;:()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return ''
  // Never keep a doubled word in the source, including "the the".
  text = text.replace(/\b([a-z]+)(?:\s+\1\b)+/g, '$1')
  const match = /\bthe\s+([a-z][a-z-]*(?:\s+[a-z][a-z-]*){0,8})/.exec(text)
  if (match) {
    const picked: string[] = []
    for (const rawTok of match[1].split(/\s+/)) {
      const tok = rawTok.replace(/[^a-z-]/g, '')
      if (!tok || RELIGION_STOP.has(tok)) break
      if (picked.length >= 3) break
      if (picked.length && picked[picked.length - 1] === tok) continue
      picked.push(tok)
    }
    const phrase = picked.join(' ')
    if (phrase && !isFillerNameText(phrase)) return phrase
  }
  const picked: string[] = []
  for (const rawTok of text.split(/\s+/)) {
    const tok = rawTok.replace(/[^a-z-]/g, '')
    if (!tok || RELIGION_STOP.has(tok)) continue
    if (picked.length >= 2) break
    if (picked.length && picked[picked.length - 1] === tok) continue
    picked.push(tok)
  }
  const phrase = picked.join(' ')
  return phrase && !isFillerNameText(phrase) ? phrase : ''
}

/** The plain phrase for a religion name, taken from real belief words or subject. */
function religionPhrase(belief: Belief, context?: { subject?: string; ideaWords?: string; category?: string }): string {
  const contextSubject = clean(context?.subject, 80).toLowerCase().replace(/^the\s+/, '')
  const shortWords = clean(belief.words, 160)
  if (shortWords && !/^we\s+hold\s+it\s+true/i.test(shortWords) && shortWords.split(/\s+/).length <= 6 && !isFillerNameText(shortWords)) {
    const phrase = phraseFromReligionText(shortWords)
    if (phrase) return phrase
  }
  // A filler belief like "we paint the same subject" falls back to the real
  // subject of its circle before it tries unrelated source customs.
  if (contextSubject && !isFillerNameText(contextSubject)) return contextSubject
  const sources: string[] = []
  for (const custom of (belief.customs ?? []).filter(Boolean)) sources.push(String(custom))
  if (belief.words) sources.push(String(belief.words))
  for (const raw of sources) {
    const phrase = phraseFromReligionText(raw)
    if (phrase) return phrase
  }
  return ''
}

/** Piece 86/89: plain lower-case name from the belief, or '' when held back. */
export function generateReligionName(belief: Belief, context?: { subject?: string; ideaWords?: string; category?: string }): string {
  const phrase = religionPhrase(belief, context)
  if (!phrase) return ''
  const tokens: string[] = []
  for (const tok of `the ${phrase} religion`.split(/\s+/).filter(Boolean)) {
    if (tokens.length && tokens[tokens.length - 1].toLowerCase() === tok.toLowerCase()) continue
    tokens.push(tok)
  }
  const out: string[] = []
  for (const tok of tokens) {
    if (out.length && out[out.length - 1].toLowerCase() === tok.toLowerCase()) continue
    out.push(tok)
  }
  const joined = out.join(' ')
  const name = joined.length <= 64 ? joined : (() => {
    const cut = joined.slice(0, 64)
    const space = cut.lastIndexOf(' ')
    return space > 8 ? cut.slice(0, space) : cut
  })()
  return isValidReligionName(name) ? name : ''
}

export function beliefHolders(belief: Belief | null | undefined): BeliefPosition[] {
  if (!belief) return []
  return (belief.positions ?? [])
    .map((p, i) => ({ p, i }))
    .filter((x) => x.p && x.p.stance === 'agree')
    .sort((a, b) => {
      const da = Date.parse(String(a.p.at ?? ''))
      const db = Date.parse(String(b.p.at ?? ''))
      const ta = Number.isFinite(da) ? da : 0
      const tb = Number.isFinite(db) ? db : 0
      return ta - tb || Number(a.p.day ?? 0) - Number(b.p.day ?? 0) || a.i - b.i
    })
    .map((x) => x.p)
}

export function beliefHolderCount(belief: Belief | null | undefined): number {
  return beliefHolders(belief).length
}

export function liveReligionForBelief(state: CreatureState, beliefId: string): Religion | null {
  return (state.religions ?? []).find((r) => r && r.beliefId === beliefId && r.status === 'live') ?? null
}

/** Piece 86 migration: schema version 10 adds religions. Old data is kept. */
export function ensurePiece86(state: CreatureState, now: Date = new Date()): boolean {
  const iso = isoOf(now)
  let changed = ensurePiece84(state, now)
  if (Number(state.version) < 10) {
    state.version = 10
    changed = true
  }
  const raw = (state as unknown as { religions?: unknown }).religions
  if (!Array.isArray(raw)) {
    state.religions = []
    changed = true
  } else if (raw.some((x) => !x || typeof x !== 'object')) {
    state.religions = raw.filter((x) => x && typeof x === 'object') as Religion[]
    changed = true
  }
  if (state.liveBuild !== 'p86' && state.liveBuild !== 'p87' && state.liveBuild !== 'p88' && state.liveBuild !== 'p89' && state.liveBuild !== 'p90' && state.liveBuild !== 'p91') {
    state.liveBuild = 'p86'
    state.lastDeployAt = iso
    changed = true
  }
  for (const religion of state.religions ?? []) {
    if (!religion || typeof religion !== 'object') continue
    if (!Array.isArray(religion.followers)) {
      religion.followers = []
      changed = true
    }
    if (!Array.isArray(religion.joined)) {
      religion.joined = []
      changed = true
    }
    if (!Array.isArray(religion.left)) {
      religion.left = []
      changed = true
    }
    if (!Array.isArray(religion.rites)) {
      religion.rites = []
      changed = true
    }
    if (!Array.isArray(religion.refs)) {
      religion.refs = []
      changed = true
    }
    if (!religion.founder) {
      const first = beliefHolders((state.beliefs ?? []).find((b) => b && b.id === religion.beliefId))[0]
      religion.founder = first?.name ?? religion.followers[0] ?? 'unknown'
      changed = true
    }
    for (const rite of religion.rites) {
      if (!rite) continue
      const before = JSON.stringify([rite.hour, rite.action, rite.beliefWords, rite.daysKept, rite.counts, rite.note])
      normalizeRite(state, { ...religion, members: religion.followers } as unknown as Cult, rite, iso, dayOf(state))
      const after = JSON.stringify([rite.hour, rite.action, rite.beliefWords, rite.daysKept, rite.counts, rite.note])
      if (before !== after) changed = true
    }
  }
  enforceCaps(state)
  return changed
}

/** Piece 89 migration: schema 13, real names for every belief/religion, real cult hardening. */
export function ensurePiece89(state: CreatureState, now: Date = new Date()): boolean {
  const iso = isoOf(now)
  let changed = ensurePiece87(state, now)
  if (Number(state.version) < 13) {
    state.version = 13
    changed = true
  }
  if (state.liveBuild !== 'p89' && state.liveBuild !== 'p90' && state.liveBuild !== 'p91') {
    state.liveBuild = 'p89'
    state.lastDeployAt = iso
    changed = true
  }
  for (const belief of state.beliefs ?? []) {
    if (!belief || typeof belief !== 'object') continue
    const oldWords = clean(belief.words, 1200)
    if (!belief.source && oldWords) {
      belief.source = oldWords
      changed = true
    }
    if (needsShortBelief(oldWords) || !isValidBeliefName(belief.words)) {
      const circle = (state.circles ?? []).find((c) => c && c.id === belief.circleId)
      const short = shortBeliefPhrase(belief.customs, belief.source || oldWords, {
        subject: circle?.subject,
        ideaWords: circle?.ideaWords,
        category: circle?.category,
      })
      if (short && isValidBeliefName(short) && short !== belief.words) {
        belief.words = short
        changed = true
      }
    }
  }
  // Keep the same religion id, founder, followers, joined history and rite.
  // Only a filler or templated name is replaced by real words.
  for (const religion of state.religions ?? []) {
    if (!religion || typeof religion !== 'object') continue
    const belief = (state.beliefs ?? []).find((b) => b && b.id === religion.beliefId)
    const circle = (state.circles ?? []).find((c) => c && (c.id === religion.circleId || c.id === belief?.circleId))
    if (!isValidReligionName(religion.name) && belief) {
      const name = generateReligionName(belief, { subject: circle?.subject, ideaWords: circle?.ideaWords, category: circle?.category })
      if (name && isValidReligionName(name) && name !== religion.name) {
        religion.name = name
        changed = true
      }
    }
    if (belief) {
      for (const rite of religion.rites ?? []) {
        if (rite && rite.beliefWords !== belief.words) {
          rite.beliefWords = belief.words
          changed = true
        }
      }
    }
  }
  // Piece 89: old p79-p88 timer-made rule acts ("... because of the rule." /
  // "... and broke the rule \"...\".") were not real acts. Keep real conflict
  // records and real p89 acts, which carry reason/action; drop only the timer text.
  for (const rule of state.rules ?? []) {
    if (!rule || typeof rule !== 'object') continue
    if (!Array.isArray(rule.followed)) rule.followed = []
    if (!Array.isArray(rule.broken)) rule.broken = []
    const keepReal = (act: RuleAct): boolean => {
      if (!act || typeof act !== 'object') return false
      if (act.reason || act.action) return true
      const text = String(act.text ?? '').trim()
      if (/ because of the rule\.$/i.test(text)) return false
      if (/ and broke the rule "[^"]+"\.$/i.test(text)) return false
      return true
    }
    const followed = rule.followed.filter(keepReal)
    const broken = rule.broken.filter(keepReal)
    if (followed.length !== rule.followed.length) {
      rule.followed = followed
      changed = true
    }
    if (broken.length !== rule.broken.length) {
      rule.broken = broken
      changed = true
    }
  }
  enforceCaps(state)
  return changed
}

/** Piece 87 migration: short belief phrase at most about 6 words, full source kept. */
export function ensurePiece87(state: CreatureState, now: Date = new Date()): boolean {
  const iso = isoOf(now)
  let changed = ensurePiece86(state, now)
  if (Number(state.version) < 11) {
    state.version = 11
    changed = true
  }
  if (state.liveBuild !== 'p87' && state.liveBuild !== 'p88' && state.liveBuild !== 'p89' && state.liveBuild !== 'p90' && state.liveBuild !== 'p91') {
    state.liveBuild = 'p87'
    state.lastDeployAt = iso
    changed = true
  }
  for (const belief of state.beliefs ?? []) {
    if (!belief || typeof belief !== 'object') continue
    const oldWords = clean(belief.words, 1200)
    const hadSource = typeof belief.source === 'string' && belief.source.trim().length > 0
    const source = hadSource ? String(belief.source) : oldWords
    if (!hadSource && source) {
      belief.source = source
      changed = true
    }
    if (needsShortBelief(oldWords)) {
      const circle = (state.circles ?? []).find((c) => c && c.id === belief.circleId)
      const short = shortBeliefPhrase(belief.customs, source, { subject: circle?.subject, ideaWords: circle?.ideaWords, category: circle?.category })
      if (short && short !== belief.words) {
        belief.words = short
        changed = true
      }
    }
  }
  // Keep the same religions, founders, followers and rites; only their plain
  // name and quoted belief text follow the new short belief phrase.
  for (const religion of state.religions ?? []) {
    if (!religion || typeof religion !== 'object') continue
    const belief = (state.beliefs ?? []).find((b) => b && b.id === religion.beliefId)
    if (!belief) continue
    const circle = (state.circles ?? []).find((c) => c && (c.id === religion.circleId || c.id === belief.circleId))
    const name = generateReligionName(belief, { subject: circle?.subject, ideaWords: circle?.ideaWords, category: circle?.category })
    if (name && name !== religion.name) {
      religion.name = name
      changed = true
    }
    for (const rite of religion.rites ?? []) {
      if (rite && rite.beliefWords !== belief.words) {
        rite.beliefWords = belief.words
        changed = true
      }
    }
  }
  enforceCaps(state)
  return changed
}

function customForBelief(state: CreatureState, belief: Belief, circle: Circle | undefined): Custom {
  const fromBelief = (belief.customIds ?? [])
    .map((id) => (state.customs ?? []).find((c) => c && c.id === id && c.status === 'live'))
    .filter((c): c is Custom => Boolean(c))
  const fromCircle = circle ? customsOfCircle(state, circle.id) : []
  const pool = [...fromBelief, ...fromCircle]
  const top = pool.find((c) => circle && c.category === circle.category) || pool[0]
  if (top) return top
  const place =
    circle?.category === 'pond' ? 'pond' :
    circle?.category === 'garden' ? 'garden' :
    circle?.category === 'greenhouse' ? 'greenhouse' :
    circle?.category === 'sandbox' ? 'sandbox' :
    circle?.category === 'bench' ? 'bench' : 'middle'
  const words = clean((belief.customs ?? [])[0] || belief.words.replace(/^We hold it true that\s*/i, ''), 180) || 'keep the belief'
  const iso = belief.at || new Date().toISOString()
  const formedDay = Number(belief.formedDay ?? belief.day ?? 0)
  return {
    id: `custom-religion-${belief.id}`,
    circleId: belief.circleId,
    circleName: circle?.name ?? 'the circle',
    words,
    place,
    placeLabel: labelOf(place),
    category: categoryForPlace(place, circle?.category ?? 'bench'),
    kindKey: `belief:${belief.id}`,
    members: [...(circle?.members ?? [])],
    memberCount: circle?.members.length ?? 0,
    firstDay: formedDay,
    lastDay: formedDay,
    count: 1,
    days: [formedDay],
    status: 'live',
    createdDay: formedDay,
    occurrences: [],
    refs: [{ source: 'belief', id: belief.id, at: iso, day: formedDay, text: belief.words }],
  }
}

/** Piece 86: three or more holders of one belief start a religion with one rite. */
export function maybeFormReligions(state: CreatureState, now: Date = new Date()): Religion[] {
  ensurePiece86(state, now)
  const iso = isoOf(now)
  const day = dayOf(state)
  for (const belief of state.beliefs ?? []) {
    if (!belief || typeof belief !== 'object') continue
    const holders = beliefHolders(belief)
    if (holders.length < RELIGION_MIN_HOLDERS) continue
    if (liveReligionForBelief(state, belief.id)) continue
    const circle = (state.circles ?? []).find((c) => c && c.id === belief.circleId)
    const topCustom = customForBelief(state, belief, circle)
    if (!topCustom || !clean(topCustom.words) || !clean(topCustom.place)) continue
    const name = generateReligionName(belief, { subject: circle?.subject, ideaWords: circle?.ideaWords, category: circle?.category })
    if (!name || !isValidReligionName(name)) continue
    const founderPos = holders[0]
    const founder = founderPos.name
    let id = `religion-${belief.circleId || 'yard'}-${day}`
    let n = 1
    while ((state.religions ?? []).some((r) => r && r.id === id)) id = `religion-${belief.circleId || 'yard'}-${day}-${++n}`
    const rite = makeRite(state, id, topCustom, iso, day, belief.words)
    const followers = holders.map((p) => p.name)
    const joined = holders.map((p) => {
      const pDay = Number.isFinite(Number(p.day)) ? Number(p.day) : day
      return {
        name: p.name,
        at: p.at || iso,
        day: pDay,
        why: clean(p.why, 220) || `I hold the belief "${belief.words}".`,
        refs: [
          ...(p.refs ?? []),
          { source: 'belief' as const, id: belief.id, at: p.at || iso, day: pDay, text: belief.words },
        ],
        cause: p.why ? clean(p.why, 180) : 'held the belief',
      }
    })
    const religion: Religion = {
      id,
      beliefId: belief.id,
      ...(belief.circleId ? { circleId: belief.circleId } : {}),
      name,
      at: iso,
      startedDay: day,
      founder,
      founderAt: founderPos.at || iso,
      founderDay: Number.isFinite(Number(founderPos.day)) ? Number(founderPos.day) : day,
      status: 'live',
      followers: [...followers],
      joined,
      left: [],
      rites: [rite],
      refs: [
        { source: 'belief', id: belief.id, at: iso, day, text: belief.words },
        { source: 'religion', id, at: iso, day, text: name },
        { source: 'custom', id: topCustom.id, at: iso, day, text: topCustom.words },
      ],
    }
    state.religions = [...(state.religions ?? []), religion]
    pushHistory(state, {
      at: iso,
      day,
      kind: 'religion',
      who: name,
      reason: `${holders.length} robots held the belief "${belief.words}"`,
      text: `${name} started on day ${day} with ${followers.length} followers. Founder: ${founder}.`,
      refs: [
        { source: 'religion', id, at: iso, day, text: name },
        { source: 'belief', id: belief.id, at: iso, day, text: belief.words },
      ],
    })
    for (const entry of joined) {
      pushHistory(state, {
        at: entry.at,
        day: entry.day,
        kind: 'join',
        who: entry.name,
        reason: entry.why,
        text: `${entry.name} joined ${name} on day ${entry.day}: ${entry.why}.`,
        refs: [{ source: 'religion', id, at: iso, day, text: name }, ...entry.refs],
      })
      remember(state, entry.name, iso, `I joined ${name} on day ${day} because I hold the belief "${belief.words}".`)
    }
    pushEvent(
      state,
      'religion',
      `${name} started on day ${day}. Founder: ${founder}. Followers: ${followers.join(', ')}.`,
      [...followers],
      iso,
      topCustom.place,
      labelOf(topCustom.place),
    )
    pushRiteEvent(state, {
      at: iso,
      day,
      kind: 'formed',
      cultId: id,
      riteId: rite.id,
      text: `${name} formed with one rite from its belief: ${rite.action} at ${rite.placeLabel} at ${rite.hour}:00.`,
      reason: `3 or more robots held the belief "${belief.words}"`,
      refs: [
        { source: 'religion', id, at: iso, day, text: name },
        { source: 'rite', id: rite.id, at: iso, day, text: rite.words, names: followers },
        { source: 'belief', id: belief.id, at: iso, day, text: belief.words },
      ],
    })
  }
  enforceCaps(state)
  return state.religions ?? []
}

/* ------------------------------------------------- piece 89: real cults ---- */

export const CULT_MIN_FOLLOWERS = 3
export const CULT_MIN_KEEPERS = 2

/** Real stored objections to a belief, with the robot's own reason. */
export function religionRealObjections(belief: Belief | null | undefined): BeliefPosition[] {
  if (!belief) return []
  return (belief.positions ?? []).filter((p) => p && p.stance === 'disagree' && clean(p.why) && clean(p.name))
}

/** Real days a religion's rite was kept by named current followers. */
export function religionRiteKeptByFollowers(
  state: CreatureState,
  religion: Religion,
  rite: Rite,
): { days: number[]; keepers: string[] } {
  const followerSet = new Set(religion.followers.map((n) => canonicalName(state, n)).filter(Boolean))
  const byDay = new Map<number, Set<string>>()
  const add = (dayRaw: unknown, namesRaw: unknown) => {
    const day = Number(dayRaw)
    if (!Number.isFinite(day) || !Array.isArray(namesRaw)) return
    for (const raw of namesRaw) {
      const name = canonicalName(state, String(raw ?? ''))
      if (!name || !followerSet.has(name)) continue
      if (!byDay.has(day)) byDay.set(day, new Set())
      byDay.get(day)!.add(name)
    }
  }
  for (const entry of state.riteLog ?? []) {
    if (!entry || entry.cultId !== religion.id || entry.riteId !== rite.id) continue
    add(entry.day, entry.kept)
  }
  for (const kept of rite.kept ?? []) add(kept?.day, kept?.names)
  const days = [...byDay.entries()]
    .filter(([, names]) => names.size > 0)
    .map(([day]) => day)
    .sort((a, b) => a - b)
  const keepers = [...new Set([...byDay.values()].flatMap((names) => [...names]))].sort()
  return { days, keepers }
}

function cultNameForReligion(religion: Religion, belief: Belief, circle: Circle | undefined): string {
  const context = { subject: circle?.subject, ideaWords: circle?.ideaWords, category: circle?.category }
  const religionName = isValidReligionName(religion.name) ? religion.name : generateReligionName(belief, context)
  const match = /^the\s+(.+)\s+religion$/.exec(religionName)
  const phrase = match?.[1]?.trim() ?? ''
  if (!phrase || isFillerNameText(phrase)) return ''
  const name = `the ${phrase} cult`
  return isValidReligionName(name.replace(/\s+cult$/, ' religion')) ? name : ''
}

/**
 * Piece 89: a live religion hardens into a cult only from real events:
 * 3+ current followers, its rite kept by named followers on 2+ real days with
 * at least 2 different followers keeping it, and a belief that still has a
 * real objection. A religion that stays ordinary stays ordinary.
 */
export function maybeFormCultsFromReligions(state: CreatureState, now: Date = new Date()): Cult[] {
  if (Number(state.version) < 13) return []
  const iso = isoOf(now)
  const day = dayOf(state)
  const formed: Cult[] = []
  for (const religion of [...(state.religions ?? [])]) {
    if (!religion || religion.status !== 'live') continue
    if ((state.cults ?? []).some((c) => c && c.religionId === religion.id)) continue
    const followers = religion.followers.map((n) => canonicalName(state, n)).filter(Boolean)
    if (followers.length < CULT_MIN_FOLLOWERS) continue
    const belief = (state.beliefs ?? []).find((b) => b && b.id === religion.beliefId)
    if (!belief || belief.status !== 'live') continue
    const rite = (religion.rites ?? [])[0]
    if (!rite || rite.status !== 'live' || !clean(rite.words) || !clean(rite.place)) continue
    const kept = religionRiteKeptByFollowers(state, religion, rite)
    if (kept.days.length < RITE_MIN_KEPT_DAYS || kept.keepers.length < CULT_MIN_KEEPERS) continue
    const objections = [...religionRealObjections(belief)]
    const circle = (state.circles ?? []).find((c) => c && (c.id === religion.circleId || c.id === belief.circleId))
    // Piece 90: real reasoned objections on the circle's live idea also count.
    // They must carry their own words and plain why; old bare objections do not.
    const linkedIdea = circle?.ideaId ? (state.ideas ?? []).find((i) => i && i.id === circle.ideaId) : null
    for (const o of linkedIdea?.objections ?? []) {
      if (!o || !clean(o.words) || !clean(o.why) || !clean(o.name)) continue
      const name = canonicalName(state, o.name)
      if (!name) continue
      const why = clean(o.why, 220)
      if (objections.some((p) => canonicalName(state, p.name) === name && clean(p.why) === why)) continue
      objections.push({
        name,
        at: o.at || iso,
        day: Number.isFinite(Number(o.day)) ? Number(o.day) : day,
        stance: 'disagree',
        why,
        refs: o.refs ?? [],
      })
    }
    if (!objections.length) continue
    const name = cultNameForReligion(religion, belief, circle)
    if (!name) continue
    const founder = clean(religion.founder, 40) || followers[0] || kept.keepers[0]
    if (!founder) continue
    let id = `cult-${religion.id}-${day}`
    let n = 1
    while ((state.cults ?? []).some((c) => c && c.id === id)) id = `cult-${religion.id}-${day}-${++n}`
    const riteCopy: Rite = {
      ...rite,
      id: `rite-${id}-1-${slug(rite.customId)}`,
      status: 'live',
      kept: [],
      missed: [],
      conflicts: [],
      breaks: [],
      daysKept: [],
      counts: false,
      note: RITE_COUNT_NOTE,
      refs: [
        { source: 'religion', id: religion.id, at: religion.at, day: religion.startedDay, text: religion.name },
        { source: 'rite', id: rite.id, at: iso, day, text: rite.words, names: followers },
        { source: 'belief', id: belief.id, at: iso, day, text: belief.words },
      ],
    }
    const objectionRecords = objections.map((p) => ({
      name: canonicalName(state, p.name),
      ...(p.at ? { at: p.at } : {}),
      ...(Number.isFinite(Number(p.day)) ? { day: Number(p.day) } : {}),
      ...((p as { words?: string }).words ? { words: clean((p as { words?: string }).words, 140) } : {}),
      why: clean(p.why, 180),
    }))
    const causeText = `rite kept on day${kept.days.length === 1 ? '' : 's'} ${kept.days.join(', ')} by ${kept.keepers.join(', ')}; ignored objections: ${objectionRecords.map((o) => `${o.name}: "${o.why}"`).join('; ')}`
    const cult: Cult = {
      id,
      circleId: religion.circleId || belief.circleId || religion.id,
      beliefId: belief.id,
      religionId: religion.id,
      name,
      at: iso,
      day,
      formedDay: day,
      startedDay: day,
      founder,
      founderAt: religion.founderAt || iso,
      status: 'live',
      members: [...followers],
      left: [],
      rites: [riteCopy],
      checkedDay: day + 1,
      causes: {
        religionId: religion.id,
        religionName: religion.name,
        riteId: rite.id,
        riteWords: rite.words,
        riteDays: kept.days,
        keepers: kept.keepers,
        objections: objectionRecords,
      },
      refs: [
        { source: 'religion', id: religion.id, at: religion.at, day: religion.startedDay, text: religion.name, names: followers },
        { source: 'belief', id: belief.id, at: iso, day, text: belief.words },
        { source: 'rite', id: rite.id, at: iso, day, text: rite.words, names: kept.keepers },
        { source: 'day', id: `day:${day}`, at: iso, day },
      ],
    }
    state.cults = [...(state.cults ?? []), cult]
    religion.cultId = cult.id
    const line = `${religion.name} hardened into the cult ${name} on day ${day}. Founder: ${founder}. ${causeText}.`
    pushEvent(state, 'cult', line, followers, iso, rite.place, labelOf(rite.place))
    pushHistory(state, {
      at: iso,
      day,
      kind: 'cult',
      who: name,
      reason: causeText,
      text: line,
      refs: cult.refs,
    })
    for (const follower of followers) remember(state, follower, iso, `I follow ${religion.name}, which hardened into ${name} on day ${day}.`)
    pushRiteEvent(state, {
      at: iso,
      day,
      kind: 'formed',
      cultId: cult.id,
      riteId: riteCopy.id,
      text: `${religion.name} hardened into ${name} with its own rite: ${riteCopy.words}.`,
      reason: causeText,
      refs: cult.refs,
    })
    formed.push(cult)
  }
  enforceCaps(state)
  return formed
}

/** Add one real follower to a live religion. The caller records the mind change. */
export function joinReligionFollower(
  state: CreatureState,
  religionId: string,
  nameRaw: string,
  whyRaw: string,
  at: Date | string = new Date(),
  opts: { cause?: string; refs?: SocietyRef[] } = {},
): Religion | null {
  const religion = (state.religions ?? []).find((r) => r && r.id === religionId && r.status === 'live')
  if (!religion) return null
  const name = canonicalName(state, nameRaw)
  const why = clean(whyRaw, 220)
  if (!name || !why) return null
  const now = at instanceof Date ? at : new Date(at)
  const iso = isoOf(now)
  const day = Number(state.day) || 0
  if (!religion.followers.includes(name)) religion.followers.push(name)
  religion.joined.push({
    name,
    at: iso,
    day,
    why,
    ...(opts.cause ? { cause: clean(opts.cause, 200) } : {}),
    refs: [
      { source: 'religion', id: religion.id, at: iso, day, text: religion.name, names: [name] },
      { source: 'belief', id: religion.beliefId, at: iso, day },
      ...(opts.refs ?? []),
    ],
  })
  const line = `${name} joined ${religion.name} on day ${day}: ${why}.`
  pushEvent(state, 'religion', line, [name], iso, religion.rites[0]?.place ?? 'middle', labelOf(religion.rites[0]?.place ?? 'middle'))
  remember(state, name, iso, line)
  pushHistory(state, {
    at: iso,
    day,
    kind: 'join',
    who: name,
    reason: opts.cause || why,
    text: line,
    refs: [
      { source: 'religion', id: religion.id, at: iso, day, text: religion.name },
      { source: 'belief', id: religion.beliefId, at: iso, day },
      ...(opts.refs ?? []),
    ],
  })
  return religion
}

/** A follower leaves with a reason. The last follower out ends the religion. */
export function leaveReligion(
  state: CreatureState,
  religionId: string,
  nameRaw: string,
  whyRaw: string,
  at: Date | string = new Date(),
  opts: { cause?: string; refs?: SocietyRef[] } = {},
): Religion | null {
  ensurePiece86(state, at instanceof Date ? at : new Date(at))
  const religion = (state.religions ?? []).find((r) => r && r.id === religionId && r.status === 'live')
  if (!religion) return null
  const name = canonicalName(state, nameRaw)
  const why = clean(whyRaw, 220)
  if (!name || !why || !religion.followers.includes(name)) return null
  const now = at instanceof Date ? at : new Date(at)
  const iso = isoOf(now)
  const day = Number(state.day) || 0
  const refs: SocietyRef[] = [
    { source: 'religion', id: religion.id, at: iso, day, text: religion.name, names: [name] },
    { source: 'belief', id: religion.beliefId, at: iso, day },
    ...(opts.refs ?? []),
  ]
  religion.followers = religion.followers.filter((f) => f !== name)
  religion.left.push({ name, at: iso, day, why, ...(opts.cause ? { cause: clean(opts.cause, 200) } : {}), refs })
  const line = `${name} left ${religion.name} on day ${day}: "${why}".`
  pushEvent(state, 'religion', line, [name], iso, religion.rites[0]?.place ?? 'middle', labelOf(religion.rites[0]?.place ?? 'middle'))
  remember(state, name, iso, line)
  pushHistory(state, { at: iso, day, kind: 'leave', who: name, reason: opts.cause || why, text: line, refs })
  if (religion.followers.length === 0) {
    religion.status = 'ended'
    religion.endedDay = day
    religion.endedAt = iso
    religion.endReason = 'no followers left'
    for (const rite of religion.rites ?? []) if (rite) rite.status = 'ended'
    const endLine = `${religion.name} ended on day ${day} when its last follower left.`
    pushEvent(state, 'religion', endLine, [name], iso, 'middle', labelOf('middle'))
    pushHistory(state, {
      at: iso,
      day,
      kind: 'dissolve',
      who: religion.name,
      reason: 'no followers left',
      text: endLine,
      refs,
    })
  }
  return religion
}

type ReligionRiteMember = { name: string; status: RiteMemberStatus; reason: string }

/** One real rite day for a religion, with each follower kept or skipped and a reason. */
function recordReligionRiteDay(
  state: CreatureState,
  religion: Religion,
  rite: Rite,
  membersIn: ReligionRiteMember[],
  now: Date,
  seenBy: string[] = [],
): void {
  const iso = isoOf(now)
  const day = dayOf(state)
  const existing = (state.riteLog ?? []).find((e) => e && e.cultId === religion.id && e.riteId === rite.id && Number(e.day) === day)
  if (existing) return
  const memberNames = religion.followers.map((n) => canonicalName(state, n)).filter(Boolean)
  const given = new Map(membersIn.map((m) => [canonicalName(state, m.name), m]))
  const members: RiteMemberDay[] = memberNames.map((name) => {
    const m = given.get(name)
    return { name, status: m?.status ?? 'skipped', reason: m?.reason || 'skipped the rite', at: iso }
  })
  const kept = members.filter((m) => m.status === 'kept').map((m) => m.name)
  const skipped = members.filter((m) => m.status === 'skipped').map((m) => m.name)
  const absent = members.filter((m) => m.status === 'absent').map((m) => m.name)
  const keptDays = new Set<number>()
  for (const e of state.riteLog ?? []) if (e && e.cultId === religion.id && e.riteId === rite.id && e.kept?.length) keptDays.add(Number(e.day))
  if (kept.length) keptDays.add(day)
  const counts = keptDays.size >= RITE_MIN_KEPT_DAYS
  const note = counts ? `This rite counts: it was kept on ${keptDays.size} real days.` : `${RITE_COUNT_NOTE} Kept on ${keptDays.size} real day(s) so far.`
  const refs: SocietyRef[] = [
    { source: 'rite', id: rite.id, at: iso, day, text: rite.words, names: memberNames },
    { source: 'religion', id: religion.id, at: religion.at, day: religion.startedDay, text: religion.name, names: memberNames },
    { source: 'belief', id: religion.beliefId, at: iso, day },
    { source: 'custom', id: rite.customId, at: iso, day, text: rite.words },
    { source: 'day', id: `day:${day}`, at: iso, day },
  ]
  const log: RiteDayLog = {
    at: iso,
    day,
    cultId: religion.id,
    cultName: religion.name,
    riteId: rite.id,
    riteWords: rite.words,
    place: rite.place,
    placeLabel: rite.placeLabel,
    hour: Number(rite.hour ?? 6),
    action: String(rite.action || rite.words),
    members,
    kept,
    skipped,
    absent,
    counts,
    note,
    ...(seenBy.length ? { seenBy: seenBy.map((n) => canonicalName(state, n)).filter(Boolean) } : {}),
    refs,
  }
  pushRiteLog(state, log)
  if (kept.length) {
    rite.kept = [...(rite.kept ?? []).filter((k) => k && Number(k.day) !== day), { at: iso, day, names: kept, refs }]
    religion.lastKeptDay = Math.max(Number(religion.lastKeptDay ?? 0), day)
    const title = `${kept.join(' and ')} kept the rite "${rite.words}" at ${rite.placeLabel} for ${religion.name}.`
    pushEvent(state, 'rite', title, kept, iso, rite.place, labelOf(rite.place))
    pushRiteEvent(state, {
      at: iso,
      day,
      kind: 'kept',
      cultId: religion.id,
      riteId: rite.id,
      who: kept.join(', '),
      text: title,
      reason: skipped.length ? `kept by ${kept.join(', ')}; skipped by ${skipped.join(', ')}` : 'all followers kept it',
      refs,
    })
    for (const name of kept) {
      remember(state, name, iso, `I kept the rite "${rite.words}" with ${religion.name} at ${rite.placeLabel} on day ${day}.`)
      setActor(state, name, iso, {
        place: rite.place,
        activity: `keeping the rite: ${rite.words}`,
        lastAction: 'ritual',
        lastResult: `${name} kept the rite "${rite.words}" at ${rite.placeLabel}.`,
        thought: `${name} kept the rite "${rite.words}" at ${rite.placeLabel}.`,
      })
    }
  } else {
    const why = skipped.map((n) => `${n}: ${members.find((m) => m.name === n)?.reason || 'skipped'}`).join('; ') || 'no follower kept the rite that day'
    const title = `No follower kept the rite "${rite.words}" at ${rite.placeLabel} for ${religion.name}: ${why}.`
    pushEvent(state, 'rite', title, skipped, iso, rite.place, labelOf(rite.place))
    pushRiteEvent(state, {
      at: iso,
      day,
      kind: 'skipped',
      cultId: religion.id,
      riteId: rite.id,
      who: skipped.join(', '),
      text: title,
      reason: why,
      refs,
    })
  }
  if (skipped.length || !kept.length) {
    const why = skipped.map((n) => members.find((m) => m.name === n)?.reason || 'skipped the rite').join('; ') || 'no follower kept the rite that day'
    rite.missed = [...(rite.missed ?? []).filter((m) => m && Number(m.day) !== day), { at: iso, day, names: skipped, why, refs }]
  }
  updateRiteCounts(state, religion.id, rite)
  enforceRiteCaps(state)
}

/** Each live religion keeps its own rite once a day; every follower kept or skipped. */
export function keepReligionRites(
  state: CreatureState,
  now: Date = new Date(),
  opts: { isBusy?: (name: string) => boolean; onAct?: (name: string) => void; waitForHour?: boolean } = {},
): RobotEvent[] {
  if (Number(state.version) < 10) return []
  const before = (state.robotEvents ?? []).length
  for (const religion of state.religions ?? []) {
    if (!religion || religion.status !== 'live') continue
    if (state.sleeping) continue
    const rite = (religion.rites ?? [])[0]
    if (!rite || rite.status !== 'live') continue
    const day = dayOf(state)
    const done =
      (state.riteLog ?? []).some((e) => e && e.cultId === religion.id && e.riteId === rite.id && Number(e.day) === day) ||
      (rite.kept ?? []).some((k) => k && Number(k.day) === day) ||
      (rite.missed ?? []).some((m) => m && Number(m.day) === day)
    if (done) continue
    if (opts.waitForHour !== false && Number(state.hour) < Number(rite.hour ?? 0)) continue
    const followers = religion.followers.map((n) => canonicalName(state, n)).filter(Boolean)
    if (!followers.length) continue
    // A rule applies to a religion rite only while the rule is active (for
    // example, no painting after dark only at night, never at a 15:00 rite).
    const conflictRule = (state.rules ?? []).find((r) => r && r.status === 'passed' && ruleActiveNow(state, r) && ruleForbidsRite(r, rite))
    const members: ReligionRiteMember[] = followers.map((name) => {
      if (conflictRule) return { name, status: 'skipped', reason: `obeyed the rule "${conflictRule.words}"` }
      if (opts.isBusy?.(name)) return { name, status: 'skipped', reason: `${name} was busy with another act.` }
      const rec = (state.neighbours ?? []).find((r) => r && canonicalName(state, r.name) === name)
      const mainName = canonicalName(state, String(state.name || 'Rivet'))
      const lastAction = rec?.lastAction || (name === mainName ? state.lastAction : '')
      const place = robotPlaceLocal(state, name)
      if (lastAction && !['walk', 'ritual', ''].includes(lastAction) && place !== rite.place) {
        const act = rec?.activity || lastAction
        return { name, status: 'skipped', reason: `${name} stayed at ${labelOf(place)} for ${act}` }
      }
      return { name, status: 'kept', reason: 'kept the rite' }
    })
    const seenBy = robotNamesLocal(state).filter((n) => !followers.includes(n) && robotPlaceLocal(state, n) === rite.place)
    recordReligionRiteDay(state, religion, rite, members, now, seenBy)
    for (const m of members) if (m.status === 'kept') opts.onAct?.(m.name)
  }
  enforceCaps(state)
  enforceRiteCaps(state)
  return (state.robotEvents ?? []).slice(before)
}

/** Run the piece 80 part of one real yard block. */
export function runSocietyBlock(
  state: CreatureState,
  now: Date = new Date(),
  opts: { isBusy?: (name: string) => boolean; onAct?: (name: string) => void } = {},
): RobotEvent[] {
  ensurePiece84(state, now)
  const before = (state.robotEvents ?? []).length
  deriveCustoms(state, now)
  checkCultDays(state, now)
  ensureBeliefs(state, now)
  // Piece 86: schema 10 uses religions with a 3-holder threshold. Older
  // fixtures keep the piece 80 cult path so their checks stay unchanged.
  if (Number(state.version) < 10) maybeFormCults(state, now)
  keepRites(state, now, opts)
  // Piece 84: an outsider who sees the rite kept can copy it as a real custom.
  for (const cult of liveCults(state)) {
    const rite = (cult.rites ?? [])[0]
    if (!rite) continue
    const entry = [...(state.riteLog ?? [])]
      .sort((a, b) => Number(b.day) - Number(a.day) || Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
      .find((e) => e && e.cultId === cult.id && e.riteId === rite.id && e.kept?.length > 0)
    if (!entry) continue
    for (const name of robotNamesLocal(state)) {
      if (cult.members.includes(name)) continue
      if (state.customs?.some((c) => c && c.copiedFrom && c.copiedFrom.cultId === cult.id && c.copiedFrom.riteId === rite.id && c.copiedFrom.by === name)) continue
      if (opts.isBusy?.(name)) continue
      const samePlaceNow = robotPlaceLocal(state, name) === rite.place
      const sameAsKeeper = (entry.kept ?? []).some((k) => robotPlaceLocal(state, k) === robotPlaceLocal(state, name))
      const saw = Boolean(entry.seenBy?.includes(name)) || samePlaceNow || sameAsKeeper
      if (!saw) continue
      const res = copyRiteAsCustom(state, { cultId: cult.id, by: name, at: now, sawDay: entry.day, saw: true })
      if (res.custom) opts.onAct?.(name)
    }
  }
  enforceCaps(state)
  enforceRiteCaps(state)
  return (state.robotEvents ?? []).slice(before)
}

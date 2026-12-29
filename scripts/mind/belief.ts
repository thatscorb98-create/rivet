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
  Rite,
  RiteConflict,
  RobotEvent,
  SocietyHistoryLine,
  SocietyRef,
} from '../../shared/types'
import { spotOf } from '../../shared/zoo'
import { canonicalName, pushEvent, remember, setActor } from './ideas'

export const MAX_CUSTOMS = 20
export const MAX_BELIEFS = 10
export const MAX_CULTS = 4
export const MAX_SOCIETY_HISTORY = 60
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
  if (state.version !== 4 && state.version !== 5 && state.version !== 6 && state.version !== 7) {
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
    if (!belief) {
      const words = `We hold it true that ${quotedCustoms(customs)}.`
      belief = {
        id: `belief-${circle.id}`,
        circleId: circle.id,
        at: iso,
        day,
        words,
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
    belief.words = `We hold it true that ${quotedCustoms(customs)}.`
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
  if (!name || !why || !circle.members.includes(name)) return null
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

function generateCultName(circle: Circle, customs: Custom[]): string {
  const place = customs[0]?.place ?? 'middle'
  const plain = PLACE_NAME[place] ?? clean(circle.subject, 24) ?? 'Yard'
  const base = `The ${plain} Circle`
  return base.length <= 32 ? base : `The ${plain.slice(0, 20)} Circle`
}

function makeRite(cultId: string, custom: Custom, i: number, iso: string, day: number): Rite {
  return {
    id: `rite-${slug(cultId)}-${i + 1}-${slug(custom.id)}`,
    customId: custom.id,
    words: custom.words,
    place: custom.place,
    placeLabel: custom.placeLabel,
    category: custom.category,
    status: 'live',
    kept: [],
    missed: [],
    conflicts: [],
    refs: [
      { source: 'custom', id: custom.id, at: iso, day, text: custom.words },
      ...(custom.refs ?? []).slice(-2),
    ],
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
    const topPlace = customs[0].place
    const name = generateCultName(circle, customs)
    let id = `cult-${circle.id}-${day}`
    let n = 1
    while ((state.cults ?? []).some((c) => c && c.id === id)) id = `cult-${circle.id}-${day}-${++n}`
    const rites = customs.slice(0, 4).map((c, i) => makeRite(id, c, i, iso, day))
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
  if (rule.category && rite.category && rule.category === rite.category) return true
  const placeWord = rite.place ? PLACE_NAME[rite.place]?.toLowerCase() ?? rite.place : ''
  const wordsText = clean(rite.words, 120).toLowerCase()
  if (placeWord && words.includes(placeWord)) return true
  if (/\bno\s+(painting|paint|sitting|sit|digging|dig|tending|tend)\b/.test(words)) {
    if (/\b(paint|sitting|sit|digging|dig|tend)/.test(wordsText)) return true
  }
  return false
}

/**
 * Keep the cult's live rites once a day. A rule conflict is not resolved in
 * silence: each member either breaks the rule and keeps the rite, or misses
 * the rite, and both choices are stored with real ids and the day.
 */
export function keepRites(
  state: CreatureState,
  now: Date = new Date(),
  opts: { isBusy?: (name: string) => boolean; onAct?: (name: string) => void } = {},
): RobotEvent[] {
  ensurePiece80(state)
  const before = (state.robotEvents ?? []).length
  const iso = isoOf(now)
  const day = dayOf(state)
  const resolved = (rite: Rite): boolean =>
    rite.kept.some((k) => k && Number(k.day) === day) ||
    rite.missed.some((m) => m && Number(m.day) === day) ||
    rite.conflicts.some((c) => c && Number(c.day) === day)

  for (const cult of (state.cults ?? []).filter((c) => c && c.status === 'live')) {
    const free = cult.members.map((n) => canonicalName(state, n)).filter((n) => n && !opts.isBusy?.(n))
    if (free.length < 2) continue
    for (const rite of cult.rites ?? []) {
      if (!rite || rite.status !== 'live' || resolved(rite)) continue
      const conflictRule = (state.rules ?? []).find((r) => r && r.status === 'passed' && ruleForbidsRite(r, rite))
      if (conflictRule) {
        const noVoters = free.filter((n) => (conflictRule.votes ?? []).some((v) => v && v.name === n && v.vote === 'no'))
        const obeyers = free.filter((n) => !noVoters.includes(n))
        const baseRefs: SocietyRef[] = [
          { source: 'rule', id: conflictRule.id, at: conflictRule.at, day: conflictRule.day, text: conflictRule.words },
          { source: 'rite', id: rite.id, at: iso, day, text: rite.words },
          { source: 'custom', id: rite.customId, at: iso, day, text: rite.words },
        ]
        const conflict = (member: string, choice: RiteConflict['choice'], why: string): void => {
          rite.conflicts.push({ at: iso, day, ruleId: conflictRule.id, ruleWords: conflictRule.words, riteId: rite.id, member, choice, why, refs: baseRefs })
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
            setActor(state, name, iso, {
              place: rite.place,
              activity: `keeping the rite: ${rite.words}`,
              lastAction: 'ritual',
              lastResult: text,
              thought: text,
            })
            const act = { at: iso, day, name, text, place: rite.place }
            conflictRule.broken.push(act)
            if (conflictRule.broken.length > 60) conflictRule.broken.splice(0, conflictRule.broken.length - 60)
            conflict(name, 'broke-rule', text)
            remember(state, name, iso, text)
            pushEvent(state, 'rite', text, [name], iso, rite.place, labelOf(rite.place))
            opts.onAct?.(name)
          }
          for (const name of obeyers) {
            const why = `${name} obeyed the rule "${conflictRule.words}" and missed the rite "${rite.words}".`
            conflict(name, 'missed-rite', why)
            remember(state, name, iso, why)
          }
          rite.kept.push({ at: iso, day, names: noVoters, refs: baseRefs })
          cult.lastKeptDay = Math.max(Number(cult.lastKeptDay ?? 0), day)
        } else {
          for (const name of obeyers) {
            const why = `${name} missed the rite "${rite.words}" because the rule "${conflictRule.words}" forbids it.`
            conflict(name, 'missed-rite', why)
            remember(state, name, iso, why)
          }
          rite.missed.push({
            at: iso,
            day,
            names: obeyers,
            why: `the rule "${conflictRule.words}" forbade the rite "${rite.words}"`,
            ruleId: conflictRule.id,
            refs: baseRefs,
          })
        }
        continue
      }
      if (free.length < 2) continue
      for (const name of free) {
        setActor(state, name, iso, {
          place: rite.place,
          activity: `keeping the rite: ${rite.words}`,
          lastAction: 'ritual',
          lastResult: `${name} kept the rite "${rite.words}" at ${rite.placeLabel}.`,
          thought: `${name} kept the rite "${rite.words}" at ${rite.placeLabel}.`,
        })
        remember(state, name, iso, `I kept the rite "${rite.words}" with ${cult.name} at ${rite.placeLabel}.`)
        opts.onAct?.(name)
      }
      const title = `${free.join(' and ')} kept the rite "${rite.words}" at ${rite.placeLabel} for ${cult.name}.`
      const refs: SocietyRef[] = [
        { source: 'rite', id: rite.id, at: iso, day, text: rite.words },
        { source: 'custom', id: rite.customId, at: iso, day, text: rite.words },
        { source: 'cult', id: cult.id, at: cult.at, day: cult.day, text: cult.name },
      ]
      rite.kept.push({ at: iso, day, names: free, refs })
      cult.lastKeptDay = Math.max(Number(cult.lastKeptDay ?? 0), day)
      pushEvent(state, 'rite', title, free, iso, rite.place, labelOf(rite.place))
    }
  }
  enforceCaps(state)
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
  ensurePiece80(state)
  const iso = isoOf(now)
  const day = dayOf(state)
  for (const cult of (state.cults ?? []).filter((c) => c && c.status === 'live')) {
    const checked = Number.isFinite(Number(cult.checkedDay)) ? Number(cult.checkedDay) : Number(cult.formedDay)
    for (let d = checked; d < day; d++) {
      for (const rite of cult.rites ?? []) {
        if (!rite || rite.status !== 'live') continue
        const already =
          rite.kept.some((k) => k && Number(k.day) === d) ||
          rite.missed.some((m) => m && Number(m.day) === d) ||
          rite.conflicts.some((c) => c && Number(c.day) === d)
        if (already) continue
        rite.missed.push({
          at: iso,
          day: d,
          names: [],
          why: 'no member kept the rite that day',
          refs: [
            { source: 'rite', id: rite.id, at: iso, day: d, text: rite.words },
            { source: 'day', id: `day:${d}`, at: iso, day: d },
          ],
        })
      }
    }
    cult.checkedDay = day
    const base = Number.isFinite(Number(cult.lastKeptDay)) ? Number(cult.lastKeptDay) : Number(cult.formedDay)
    if (day - base >= CULT_NO_RITE_DAYS) dissolveCult(state, cult, day, iso)
  }
  enforceCaps(state)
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

/** Run the piece 80 part of one real yard block. */
export function runSocietyBlock(
  state: CreatureState,
  now: Date = new Date(),
  opts: { isBusy?: (name: string) => boolean; onAct?: (name: string) => void } = {},
): RobotEvent[] {
  ensurePiece80(state, now)
  const before = (state.robotEvents ?? []).length
  deriveCustoms(state, now)
  checkCultDays(state, now)
  ensureBeliefs(state, now)
  maybeFormCults(state, now)
  keepRites(state, now, opts)
  enforceCaps(state)
  return (state.robotEvents ?? []).slice(before)
}

/**
 * Piece 78: show and tell, ideas and circles.
 *
 * All of this is built from real state only: paintings in `made`, robots' own
 * thoughts and the real yard facts. No model call is made to store, spread or
 * argue an idea. Every record says who did it, what they said, why and the day.
 */

import type {
  Circle,
  CreatureState,
  Idea,
  IdeaCategory,
  IdeaObjection,
  IdeaObjectionAnswer,
  IdeaPosition,
  Neighbour,
  RobotEvent,
  RobotEventLine,
  SharedIdea,
  Showing,
  SocietyHistoryLine,
  SocietyRef,
} from '../../shared/types'
import { spotOf } from '../../shared/zoo'
import { changeMind, SAME_TARGET_COOLDOWN_DAYS } from './copies'
import { noteAnswer, noteObjection } from './usage'

export const MAX_LIVE_IDEAS = 3
export const MAX_SHOWINGS_PER_DAY = 1
/** Piece 88: three holders of one idea start a shared idea with followers. */
export const SHARED_IDEA_MIN_HOLDERS = 3
export const MAX_SHARED_IDEAS = 8
export const MAX_IDEA_HISTORY = 80

type Painting = {
  id: string
  at: string
  kind: string
  title?: string
  subject?: string
  place?: string
  by?: string
  note?: { works?: string; weak?: string; next?: string; verdict?: string; reads?: string }
}

const ROBOT_IDS = ['rivet', 'cog', 'pip', 'moss', 'ruby'] as const
const ROBOT_NAMES: Record<string, string> = { rivet: 'Rivet', cog: 'Cog', pip: 'Pip', moss: 'Moss', ruby: 'Ruby' }
const AFFINITY: Record<string, IdeaCategory> = { cog: 'sandbox', pip: 'greenhouse', moss: 'garden', ruby: 'pond' }
const LIKE_DEFAULT: Record<string, string> = {
  rivet: 'the yard',
  cog: 'the sandbox',
  pip: 'the greenhouse',
  moss: 'the garden bed',
  ruby: 'the pond',
}

const clean = (v: unknown, max = 200): string =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

const sentence = (v: unknown, max = 360): string => {
  const text = clean(v, max).replace(/[\s,;:]+$/, '')
  if (!text) return ''
  return /[.!?]$/.test(text) ? text : `${text}.`
}

const hash = (s: string): number => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

const slug = (s: string): string =>
  clean(s, 60)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'idea'

const isoOf = (at: Date | string): string => (at instanceof Date ? at.toISOString() : new Date(at).toISOString())
const dayOf = (state: CreatureState): number => Number(state.day) || 0

export function idOfName(state: CreatureState, name: string): string {
  const low = clean(name, 40).toLowerCase()
  if (low === 'rivet' || low === clean(state.name || 'Rivet', 40).toLowerCase()) return 'rivet'
  const found = (state.neighbours ?? []).find((r) => r && (r.id === low || r.name.toLowerCase() === low))
  if (found) return found.id
  if (low === 'cog' && state.neighbour) return 'cog'
  return low
}

export function canonicalName(state: CreatureState, name: string): string {
  const id = idOfName(state, name)
  if (id === 'rivet') return clean(state.name || 'Rivet', 40) || 'Rivet'
  const found = (state.neighbours ?? []).find((r) => r && r.id === id)
  return found?.name || ROBOT_NAMES[id] || clean(name, 40)
}

export function neighbourOf(state: CreatureState, name: string): Neighbour | null {
  const id = idOfName(state, name)
  if (id === 'rivet') return null
  const found = (state.neighbours ?? []).find((r) => r && r.id === id)
  if (found) return found
  return id === 'cog' ? state.neighbour ?? null : null
}

export function likeThingOf(state: CreatureState, name: string): string {
  const id = idOfName(state, name)
  const robot = neighbourOf(state, name)
  if (id === 'rivet') return LIKE_DEFAULT.rivet
  if (robot) {
    const like = (robot.shelves?.LIKE ?? []).find((l) => l && clean(l.thing || l.text))
    if (like?.thing) return clean(like.thing, 40)
    if (like?.text) return clean(like.text.replace(/^I like\s+/i, '').split('.')[0], 40)
  }
  return LIKE_DEFAULT[id] || 'the yard'
}

const madeOf = (state: CreatureState): Painting[] =>
  (((state as unknown as { made?: Painting[] }).made ?? []) as Painting[]).filter((m) => m && m.kind === 'painting')

/** The robot that painted a made row. Old Rivet rows have no robot in their id. */
export function paintingOwnerId(state: CreatureState, p: Painting): string {
  if (p.by) return idOfName(state, p.by)
  const m = /^painting-([a-z]+)(?:-|$)/.exec(String(p.id ?? ''))
  if (m && (ROBOT_IDS as readonly string[]).includes(m[1])) return m[1]
  void state
  return 'rivet'
}

/** Plain words for the real subject of a painting. */
export function subjectOfPainting(p: Painting): string {
  let raw = clean(p.title || p.subject || '', 100)
  raw = raw.replace(/^[A-Z][a-z]+ painted\s+/i, '').replace(/[.!?]+$/, '')
  if (raw.length < 3) raw = clean(p.subject || '', 100).replace(/[.!?]+$/, '')
  if (!raw) raw = 'what I painted'
  raw = raw.charAt(0).toLowerCase() + raw.slice(1)
  if (/^(the|a|an|my|this|that|some|another|other|one)\b/i.test(raw)) return raw
  return `the ${raw}`
}

/** Which real thing an idea is about, from its words. */
export function categoryOfText(text: string): IdeaCategory | null {
  const t = clean(text, 300).toLowerCase()
  if (!t) return null
  if (/\b(pond|water|footbridge|jetty|stream)\b/.test(t)) return 'pond'
  if (/\b(greenhouse|glasshouse)\b/.test(t)) return 'greenhouse'
  if (/\b(garden|bean|row|seed|soil|flower|bush|weed|sprout|plant)\b/.test(t)) return 'garden'
  if (/\b(sandbox|sand|mound|bucket|spade)\b/.test(t)) return 'sandbox'
  if (/\b(bench|street|sidewalk|crossing|kerb|road|path)\b/.test(t)) return 'bench'
  if (/\b(paint|painted|painting|easel|canvas|picture|art|weather|house|sky|sun|cloud|rain|wind|porch)\b/.test(t)) return 'paint'
  return null
}

function subjectForCategory(category: IdeaCategory): string {
  switch (category) {
    case 'pond':
      return 'the pond'
    case 'garden':
      return 'the garden bed'
    case 'greenhouse':
      return 'the greenhouse'
    case 'sandbox':
      return 'the sandbox'
    case 'bench':
      return 'the bench on the new street'
    default:
      return 'the easel'
  }
}

function isNight(state: CreatureState): boolean {
  const hour = Number(state.hour)
  return Number.isFinite(hour) && (hour >= 19 || hour < 6)
}

function ideaWordsFor(category: IdeaCategory, subject: string, state?: CreatureState): string {
  switch (category) {
    case 'pond':
      return state && isNight(state) ? 'the pond looks best at night' : 'the pond is the best place to sit'
    case 'garden':
      return 'we should tend the garden bed'
    case 'greenhouse':
      return 'we should look after the greenhouse'
    case 'sandbox':
      return 'we should dig in the sandbox'
    case 'bench':
      return 'we should sit on the bench and watch'
    default:
      return subject === 'the easel' ? 'we should paint together at the easel' : `we should paint ${subject}`
  }
}

function circleNameFor(category: IdeaCategory): string {
  switch (category) {
    case 'pond':
      return 'The Pond Circle'
    case 'garden':
      return 'The Garden Circle'
    case 'greenhouse':
      return 'The Greenhouse Circle'
    case 'sandbox':
      return 'The Sandbox Circle'
    case 'bench':
      return 'The Bench Circle'
    default:
      return 'The Easel Circle'
  }
}

function circleCustomFor(state: CreatureState, category: IdeaCategory): string {
  switch (category) {
    case 'pond':
      return isNight(state) ? 'sit at the pond at night' : 'sit by the pond together'
    case 'garden':
      return 'tend one bed together'
    case 'greenhouse':
      return 'tend the pots together'
    case 'sandbox':
      return 'dig at one mound together'
    case 'bench':
      return 'sit on the bench together'
    default:
      return 'paint the same subject'
  }
}

function customSentence(circle: Circle): string {
  switch (circle.category) {
    case 'paint':
      return `${circle.members.join(' and ')} paint the same subject, ${circle.subject}`
    case 'garden':
      return `${circle.members.join(' and ')} tend one bed together`
    case 'greenhouse':
      return `${circle.members.join(' and ')} tend the pots together`
    case 'pond':
      return isNightPlaceholder(circle)
        ? `${circle.members.join(' and ')} sit at the pond at night`
        : `${circle.members.join(' and ')} sit by the pond together`
    case 'sandbox':
      return `${circle.members.join(' and ')} dig at one mound together`
    default:
      return `${circle.members.join(' and ')} sit on the bench together`
  }
}

// The custom text itself says whether it is the night custom.
const isNightPlaceholder = (circle: Circle): boolean => circle.custom === 'sit at the pond at night'

function pushUniqueLine(list: { at: string; text: string }[], at: string, text: string, cap = 80): void {
  const line = clean(text, 300)
  if (!line) return
  if (list.some((x) => x && x.text === line)) return
  list.push({ at, text: line })
  if (list.length > cap) list.splice(0, list.length - cap)
}

function pushRobotThought(robot: Neighbour, at: string, text: string): void {
  const line = clean(text, 220)
  if (!line) return
  if (!Array.isArray(robot.thoughts)) robot.thoughts = []
  if (robot.thoughts.some((x) => x && x.at === at && x.text === line)) return
  robot.thoughts.push({ at, text: line })
  if (robot.thoughts.length > 40) robot.thoughts.splice(0, robot.thoughts.length - 40)
}

/** Keep one real exchange in a robot's own memory: DID and thoughts, or Rivet's memory. */
export function remember(state: CreatureState, name: string, at: string, text: string): void {
  const line = clean(text, 300)
  if (!line) return
  const id = idOfName(state, name)
  if (id === 'rivet') {
    state.memory = [...(state.memory ?? []), { at, kind: 'heard' as const, text: line }].slice(-80)
    return
  }
  const robot = neighbourOf(state, name)
  if (!robot) return
  if (!Array.isArray(robot.shelves.DID)) robot.shelves.DID = []
  pushUniqueLine(robot.shelves.DID, at, line, 80)
  pushRobotThought(robot, at, line)
}

export function pushEvent(
  state: CreatureState,
  kind: 'showing' | 'idea' | 'circle' | 'rule' | 'belief' | 'rite' | 'cult' | 'religion' | 'copy' | 'mind-change',
  title: string,
  who: string[],
  at: Date | string,
  place: string,
  placeLabel: string,
  lines?: RobotEventLine[],
): RobotEvent {
  const iso = isoOf(at)
  const list = state.robotEvents ?? []
  let id = `${kind}-${Date.parse(iso)}-${slug(who.join('-'))}`
  let n = 1
  while (list.some((e) => e && e.id === id)) id = `${kind}-${Date.parse(iso)}-${slug(who.join('-'))}-${++n}`
  const event: RobotEvent = {
    id,
    at: iso,
    day: Number(state.day) || 0,
    kind,
    who,
    place,
    placeLabel,
    title: sentence(title),
    ...(lines && lines.length ? { lines } : {}),
  }
  state.robotEvents = [...list, event].slice(-80)
  return event
}

/** Set a robot's place and current activity, whether it is Rivet or a neighbour. */
export function setActor(
  state: CreatureState,
  name: string,
  at: string,
  opts: { place?: string; activity: string; lastAction: string; lastResult: string; thought: string },
): void {
  const id = idOfName(state, name)
  const placeKey = opts.place || ''
  if (id === 'rivet') {
    if (placeKey) {
      const spot = spotOf(placeKey)
      state.place = placeKey
      state.spot = { x: spot.x, z: spot.z }
      state.facing = spot.face
    }
    state.activity = clean(opts.activity, 180)
    state.activityAt = at
    state.lastAction = opts.lastAction
    state.lastResult = clean(opts.lastResult, 300)
    state.thought = clean(opts.thought, 300)
    state.thoughtAt = at
    return
  }
  const robot = neighbourOf(state, name)
  if (!robot) return
  if (placeKey) {
    const spot = spotOf(placeKey)
    robot.place = placeKey
    robot.spot = { x: spot.x, z: spot.z }
    robot.facing = spot.face
  }
  robot.activity = clean(opts.activity, 180)
  robot.activityAt = at
  robot.lastAction = opts.lastAction
  robot.lastResult = clean(opts.lastResult, 300)
  robot.thought = clean(opts.thought, 300)
  robot.thoughtAt = at
  robot.lastActAt = at
  pushRobotThought(robot, at, opts.thought)
}

/** Add the piece 78 fields with a safe default for an old file. Returns true when it changed. */
export function ensurePiece78(state: CreatureState, _now: Date = new Date()): boolean {
  let changed = false
  // Older files move to version 2. A newer version 3 stays at 3.
  if (!(Number(state.version) >= 2)) {
    state.version = 2
    changed = true
  }
  if (!Array.isArray(state.showings)) {
    state.showings = []
    changed = true
  } else if (state.showings.some((s) => !s || typeof s !== 'object')) {
    state.showings = state.showings.filter((s) => s && typeof s === 'object')
    changed = true
  }
  if (!Array.isArray(state.ideas)) {
    state.ideas = []
    changed = true
  } else if (state.ideas.some((i) => !i || typeof i !== 'object')) {
    state.ideas = state.ideas.filter((i) => i && typeof i === 'object')
    changed = true
  }
  if (!Array.isArray(state.circles)) {
    state.circles = []
    changed = true
  } else if (state.circles.some((c) => !c || typeof c !== 'object')) {
    state.circles = state.circles.filter((c) => c && typeof c === 'object')
    changed = true
  }
  return changed
}

/* ------------------------------------------------------------------ ideas ---- */

export function liveIdeas(state: CreatureState): Idea[] {
  return (state.ideas ?? []).filter((i) => i && i.active)
}

export function liveIdeaCount(state: CreatureState, name: string): number {
  const n = canonicalName(state, name)
  return liveIdeas(state).filter((i) => i.holders.some((h) => h && h.name === n)).length
}

export function liveIdeaByKey(state: CreatureState, subjectKey: string): Idea | null {
  return liveIdeas(state).find((i) => i.subjectKey === subjectKey) ?? null
}

export function liveCircleOfIdea(state: CreatureState, ideaId: string): Circle | null {
  return (state.circles ?? []).find((c) => c && c.ideaId === ideaId && c.status === 'live') ?? null
}

export function liveCircles(state: CreatureState): Circle[] {
  return (state.circles ?? []).filter((c) => c && c.status === 'live')
}

/* ------------------------------------------------- piece 88: idea life ---- */

function dayAtIso(state: CreatureState, at: string): number {
  const currentKey = clean(state.localDate, 10) || clean(state.lastTick, 10)
  const key = clean(at, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(currentKey) && /^\d{4}-\d{2}-\d{2}$/.test(key)) {
    const cur = Date.parse(`${currentKey}T00:00:00Z`)
    const then = Date.parse(`${key}T00:00:00Z`)
    if (Number.isFinite(cur) && Number.isFinite(then)) return dayOf(state) - Math.round((cur - then) / 86_400_000)
  }
  return dayOf(state)
}

function ideaPlace(state: CreatureState): { place: string; label: string } {
  const place = String(state.place ?? 'middle')
  return { place, label: spotOf(place as Parameters<typeof spotOf>[0]).label }
}

function pushIdeaHistory(state: CreatureState, line: Omit<SocietyHistoryLine, 'at' | 'day'> & { at?: string; day?: number }): void {
  const entry: SocietyHistoryLine = {
    at: line.at ?? new Date().toISOString(),
    day: line.day ?? dayOf(state),
    kind: line.kind,
    text: clean(line.text, 320),
    ...(line.who ? { who: line.who } : {}),
    ...(line.reason ? { reason: clean(line.reason, 240) } : {}),
    refs: line.refs ?? [],
  }
  state.societyHistory = [...(state.societyHistory ?? []), entry].slice(-MAX_IDEA_HISTORY)
}

function ideaPositionOf(idea: Idea, name: string): IdeaPosition | undefined {
  return (idea.positions ?? []).find((p) => p && p.name === name)
}

function ideaAgreeNames(idea: Idea): string[] {
  if (Array.isArray(idea.positions)) {
    return idea.positions
      .filter((p) => p && p.stance === 'agree')
      .sort((a, b) => Date.parse(String(a.at ?? '')) - Date.parse(String(b.at ?? '')) || Number(a.day ?? 0) - Number(b.day ?? 0))
      .map((p) => p.name)
  }
  return (idea.holders ?? []).map((h) => h.name)
}

function ideaDisagreeNames(idea: Idea): string[] {
  if (Array.isArray(idea.positions)) return idea.positions.filter((p) => p && p.stance === 'disagree').map((p) => p.name)
  return (idea.objections ?? []).map((o) => o.name)
}

function syncIdeaCounts(idea: Idea): void {
  const positions = idea.positions ?? []
  idea.support = positions.filter((p) => p && p.stance === 'agree').length
  idea.disagree = positions.filter((p) => p && p.stance === 'disagree').length
  idea.memberCount = new Set(positions.map((p) => p && p.name).filter(Boolean)).size
}

/** A plain lower-case name for a shared idea, taken from its subject or words. */
export function generateSharedIdeaName(idea: Idea): string {
  const stop = new Set(['the', 'a', 'an', 'we', 'should', 'our', 'i', 'it', 'this', 'that', 'and', 'or', 'at', 'in', 'on', 'by', 'with', 'for', 'to', 'of', 'from', 'as', 'is', 'are', 'best', 'night', 'too', 'paint', 'look', 'looks'])
  for (const raw of [idea.subject, idea.words]) {
    let text = clean(raw, 120).toLowerCase().replace(/["\u201c\u201d'.!?,;:()]/g, ' ').replace(/\s+/g, ' ').trim()
    if (!text) continue
    text = text.replace(/\b([a-z]+)(?:\s+\1\b)+/g, '$1')
    const picked: string[] = []
    for (const tok of text.split(/\s+/)) {
      const w = tok.replace(/[^a-z0-9-]/g, '')
      if (!w || stop.has(w)) continue
      if (picked.length && picked[picked.length - 1] === w) continue
      picked.push(w)
      if (picked.length >= 3) break
    }
    if (picked.length) {
      const name = `the ${picked.join(' ')} idea`.replace(/\b([a-z]+)(?:\s+\1\b)+/g, '$1')
      return name.length <= 64 ? name : `${name.slice(0, 64).replace(/\s+\S*$/, '')}`
    }
  }
  return 'the yard idea'
}

/** Relate a robot's page reading words to an idea subject or words. */
export function ideaMatchesText(idea: Idea, textRaw: unknown): boolean {
  const text = clean(textRaw, 2000).toLowerCase()
  if (!text) return false
  const words = `${idea.subject || ''} ${idea.words || ''}`.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/)
  const keys = Array.from(new Set(words.filter((w) => w.length >= 3 && !['the', 'and', 'should', 'about', 'with', 'from', 'this', 'that', 'have', 'were', 'they', 'them'].includes(w))))
  return keys.some((w) => text.includes(w))
}

export function sharedIdeaFor(state: CreatureState, ideaId: string): SharedIdea | null {
  return (state.sharedIdeas ?? []).find((s) => s && s.ideaId === ideaId && s.status === 'live') ?? null
}

function sharedFollowersFromIdea(state: CreatureState, idea: Idea): { name: string; at: string; day: number; why: string; refs: SocietyRef[] }[] {
  const pos = (idea.positions ?? []).filter((p) => p && p.stance === 'agree')
  if (pos.length) {
    return pos
      .slice()
      .sort((a, b) => Date.parse(String(a.at ?? '')) - Date.parse(String(b.at ?? '')) || Number(a.day ?? 0) - Number(b.day ?? 0))
      .map((p) => ({
        name: p.name,
        at: p.at,
        day: Number.isFinite(Number(p.day)) ? Number(p.day) : dayOf(state),
        why: clean(p.why, 180) || `I hold the idea "${idea.words}".`,
        refs: p.refs ?? [{ source: 'idea', id: idea.id, at: p.at, day: Number(p.day) || dayOf(state), text: idea.words, names: [p.name] }],
      }))
  }
  return (idea.holders ?? []).map((h) => ({
    name: h.name,
    at: h.at,
    day: Number.isFinite(Number(dayAtIso(state, h.at))) ? dayAtIso(state, h.at) : dayOf(state),
    why: clean(h.words, 180) || `I hold the idea "${idea.words}".`,
    refs: [{ source: 'idea', id: idea.id, at: h.at, day: dayAtIso(state, h.at), text: idea.words, names: [h.name] }],
  }))
}

/** Start or update a shared idea once enough real holders agree. */
export function maybeFormSharedIdeas(state: CreatureState, now: Date = new Date(), opts: { migrated?: boolean } = {}): SharedIdea[] {
  const iso = opts.migrated ? '' : isoOf(now)
  for (const idea of state.ideas ?? []) {
    if (!idea || !idea.active) continue
    const followersRows = sharedFollowersFromIdea(state, idea)
    if (followersRows.length < SHARED_IDEA_MIN_HOLDERS) continue
    const shared = sharedIdeaFor(state, idea.id)
    if (!shared) {
      const followers = followersRows.map((f) => f.name)
      const founderPos = followersRows.find((f) => f.name === idea.by) ?? followersRows[0]
      const founder = founderPos.name
      const at = opts.migrated ? (founderPos.at || idea.at) : (iso || founderPos.at || idea.at)
      const day = opts.migrated ? (Number.isFinite(Number(idea.day)) ? Number(idea.day) : founderPos.day) : dayOf(state)
      const name = generateSharedIdeaName(idea)
      let id = `shared-idea-${idea.id}-${day}`
      let n = 1
      while ((state.sharedIdeas ?? []).some((s) => s && s.id === id)) id = `shared-idea-${idea.id}-${day}-${++n}`
      const joined = followersRows.map((f) => ({
        name: f.name,
        at: f.at,
        day: f.day,
        why: f.why,
        cause: opts.migrated ? 'held the idea before piece 88' : 'agreed with the idea',
        refs: f.refs,
      }))
      const created: SharedIdea = {
        id,
        ideaId: idea.id,
        name,
        at,
        day,
        startedDay: day,
        founder,
        founderAt: founderPos.at || at,
        founderDay: founderPos.day,
        status: 'live',
        followers: [...followers],
        joined,
        left: [],
        refs: [
          { source: 'idea', id: idea.id, at: founderPos.at || at, day: founderPos.day, text: idea.words, names: followers },
          { source: 'sharedIdea', id, at, day, text: name, names: followers },
        ],
      }
      state.sharedIdeas = [...(state.sharedIdeas ?? []), created].slice(-MAX_SHARED_IDEAS)
      idea.sharedIdeaId = id
      pushIdeaHistory(state, {
        at,
        day,
        kind: 'idea',
        who: founder,
        reason: `${followers.length} robots held the idea "${idea.words}"`,
        text: opts.migrated
          ? `${name} was recorded as a shared idea on day ${day} from ${followers.length} stored holders. Founder: ${founder}.`
          : `${name} started as a shared idea on day ${day} with ${followers.length} followers. Founder: ${founder}.`,
        refs: created.refs,
      })
      if (!opts.migrated) {
        const p = ideaPlace(state)
        pushEvent(state, 'idea', `${name} started as a shared idea with followers ${followers.join(', ')}. Founder: ${founder}.`, followers, at, p.place, p.label)
      }
      continue
    }
    for (const f of followersRows) {
      if (shared.followers.includes(f.name)) continue
      const fAt = opts.migrated ? f.at : iso || f.at
      const fDay = opts.migrated ? f.day : dayOf(state)
      shared.followers.push(f.name)
      shared.joined.push({ name: f.name, at: fAt, day: fDay, why: f.why, cause: 'agreed with the idea', refs: f.refs })
      pushIdeaHistory(state, {
        at: fAt,
        day: fDay,
        kind: 'idea',
        who: f.name,
        reason: f.why,
        text: `${f.name} joined the shared idea ${shared.name}.`,
        refs: shared.refs,
      })
      if (!opts.migrated) {
        const p = ideaPlace(state)
        pushEvent(state, 'idea', `${f.name} joined the shared idea ${shared.name}.`, [f.name, shared.founder], fAt, p.place, p.label)
      }
    }
  }
  for (const idea of state.ideas ?? []) if (idea && Array.isArray(idea.positions)) syncIdeaCounts(idea)
  return state.sharedIdeas ?? []
}

function removeSharedFollower(state: CreatureState, idea: Idea, name: string, why: string, at: string): void {
  const shared = sharedIdeaFor(state, idea.id)
  if (!shared || !shared.followers.includes(name)) return
  const day = dayOf(state)
  shared.followers = shared.followers.filter((f) => f !== name)
  shared.left.push({ name, at, day, why: clean(why, 180) || 'I no longer hold the idea.', refs: [{ source: 'idea', id: idea.id, at, day, text: idea.words, names: [name] }] })
  pushIdeaHistory(state, {
    at,
    day,
    kind: 'idea',
    who: name,
    reason: clean(why, 180) || 'I no longer hold the idea.',
    text: `${name} left the shared idea ${shared.name}.`,
    refs: shared.refs,
  })
  if (!shared.followers.length) {
    shared.status = 'ended'
    shared.endedDay = day
    shared.endedAt = at
    shared.endReason = 'no followers left'
    pushIdeaHistory(state, {
      at,
      day,
      kind: 'idea',
      who: shared.name,
      reason: 'no followers left',
      text: `${shared.name} ended on day ${day} when its last follower left.`,
      refs: shared.refs,
    })
  }
}

/** Piece 88 migration: schema 12, idea positions/counts, shared ideas and today feed. */
export function ensurePiece88(state: CreatureState, now: Date = new Date()): boolean {
  const iso = isoOf(now)
  let changed = ensurePiece78(state)
  if (Number(state.version) < 12) {
    state.version = 12
    changed = true
  }
  if (state.liveBuild !== 'p88' && state.liveBuild !== 'p89' && state.liveBuild !== 'p90' && state.liveBuild !== 'p91') {
    state.liveBuild = 'p88'
    state.lastDeployAt = iso
    changed = true
  }
  const rawShared = (state as unknown as { sharedIdeas?: unknown }).sharedIdeas
  if (!Array.isArray(rawShared)) {
    state.sharedIdeas = []
    changed = true
  } else if (rawShared.some((x) => !x || typeof x !== 'object')) {
    state.sharedIdeas = rawShared.filter((x) => x && typeof x === 'object') as SharedIdea[]
    changed = true
  }
  let migrated = false
  for (const idea of state.ideas ?? []) {
    if (!idea || typeof idea !== 'object') continue
    if (!Array.isArray(idea.holders)) {
      idea.holders = []
      changed = true
    }
    if (!Array.isArray(idea.objections)) {
      idea.objections = []
      changed = true
    }
    if (!Array.isArray(idea.positions)) {
      const positions: IdeaPosition[] = []
      for (const h of idea.holders) {
        if (!h || !h.name) continue
        const at = h.at || idea.at || iso
        positions.push({
          name: h.name,
          at,
          day: Number.isFinite(Number(dayAtIso(state, at))) ? dayAtIso(state, at) : Number(idea.day) || dayOf(state),
          stance: 'agree',
          why: clean(h.words, 180) || `I hold the idea "${idea.words}".`,
          cause: 'migration',
          refs: [{ source: 'idea', id: idea.id, at, day: dayAtIso(state, at), text: idea.words, names: [h.name] }],
        })
      }
      for (const o of idea.objections) {
        if (!o || !o.name) continue
        const at = o.at || idea.at || iso
        positions.push({
          name: o.name,
          at,
          day: Number.isFinite(Number(dayAtIso(state, at))) ? dayAtIso(state, at) : Number(idea.day) || dayOf(state),
          stance: 'disagree',
          why: clean(o.words, 180) || `I disagree with the idea "${idea.words}".`,
          cause: 'migration',
          refs: [{ source: 'idea', id: idea.id, at, day: dayAtIso(state, at), text: idea.words, names: [o.name] }],
        })
      }
      idea.positions = positions
      changed = true
      migrated = true
    }
    const before = JSON.stringify([idea.support, idea.disagree, idea.memberCount])
    syncIdeaCounts(idea)
    if (JSON.stringify([idea.support, idea.disagree, idea.memberCount]) !== before) changed = true
  }
  const beforeShared = (state.sharedIdeas ?? []).length
  for (const s of maybeFormSharedIdeas(state, now, { migrated: true })) {
    if (s && s.ideaId && (state.ideas ?? []).some((i) => i && i.id === s.ideaId && !i.sharedIdeaId)) changed = true
  }
  if ((state.sharedIdeas ?? []).length !== beforeShared || migrated) changed = true
  return changed
}

/** Piece 90 migration: schema 14 adds reasoned idea objections, answers and argument feed lines. */
export function ensurePiece90(state: CreatureState, now: Date = new Date()): boolean {
  const iso = isoOf(now)
  let changed = ensurePiece88(state, now)
  if (Number(state.version) < 14) {
    state.version = 14
    changed = true
  }
  if (state.liveBuild !== 'p90' && state.liveBuild !== 'p91') {
    state.liveBuild = 'p90'
    state.lastDeployAt = iso
    changed = true
  }
  for (const idea of state.ideas ?? []) {
    if (!idea || typeof idea !== 'object') continue
    if (!Array.isArray(idea.objections)) {
      idea.objections = []
      changed = true
    }
    if (!Array.isArray(idea.positions)) {
      idea.positions = []
      changed = true
    }
    const before = JSON.stringify([idea.support, idea.disagree, idea.memberCount])
    syncIdeaCounts(idea)
    if (JSON.stringify([idea.support, idea.disagree, idea.memberCount]) !== before) changed = true
  }
  return changed
}

export type AgreeIdeaOpts = {
  cause?: IdeaPosition['cause']
  sourceId?: string
  refs?: SocietyRef[]
  ownWords?: string
  /** piece 90: plain objection words kept apart from its why */
  words?: string
  why?: string
}

/** Piece 88: one robot agrees with an idea and keeps its real reason on the idea. */
export function agreeIdea(
  state: CreatureState,
  ideaId: string,
  byName: string,
  whyRaw: string,
  at: Date | string = new Date(),
  opts: AgreeIdeaOpts = {},
): Idea | null {
  ensurePiece78(state)
  const idea = (state.ideas ?? []).find((i) => i && i.id === ideaId && i.active)
  if (!idea) return null
  const by = canonicalName(state, byName)
  if (!by) return null
  const pos = ideaPositionOf(idea, by)
  if (pos && pos.stance === 'agree') return null
  if ((idea.holders ?? []).some((h) => h && h.name === by)) return null
  if (liveIdeaCount(state, by) >= MAX_LIVE_IDEAS) return null
  const iso = isoOf(at)
  const day = dayOf(state) || dayAtIso(state, iso)
  const reason = clean(whyRaw, 180) || `I agree with the idea "${idea.words}".`
  const own = clean(opts.ownWords, 90).replace(/[.!?]+$/, '') || ownWordsFor(state, idea)
  idea.holders = idea.holders ?? []
  idea.objections = (idea.objections ?? []).filter((o) => o && o.name !== by)
  idea.ignored = (idea.ignored ?? []).filter((x) => x && x.name !== by)
  idea.holders.push({ name: by, at: iso, words: own, creditedTo: idea.by })
  idea.positions = (idea.positions ?? []).filter((p) => p && p.name !== by)
  const refs: SocietyRef[] = [
    { source: 'idea', id: idea.id, at: iso, day, text: idea.words, names: [by] },
    ...(opts.refs ?? []),
  ]
  idea.positions.push({ name: by, at: iso, day, stance: 'agree', why: reason, cause: opts.cause ?? 'held', ...(opts.sourceId ? { sourceId: opts.sourceId } : {}), refs })
  syncIdeaCounts(idea)
  const p = ideaPlace(state)
  remember(state, by, iso, `I agreed with the idea "${idea.words}": ${reason}`)
  pushEvent(state, 'idea', `${by} agreed with the idea "${idea.words}": "${reason}"`, [by, idea.by], iso, p.place, p.label, [{ who: by, text: reason }])
  pushIdeaHistory(state, {
    at: iso,
    day,
    kind: 'idea',
    who: by,
    reason,
    text: `${by} agreed with the idea "${idea.words}" on day ${day}: ${reason}`,
    refs,
  })
  const circle = liveCircleOfIdea(state, idea.id)
  if (circle) {
    if (!circle.members.includes(by)) {
      circle.members.push(by)
      pushEvent(state, 'circle', `${by} joined ${circle.name}`, [by, ...circle.members.filter((m) => m !== by)], iso, p.place, p.label)
    }
  } else if (idea.holders.length >= 2) {
    maybeFormCircle(state, idea, iso)
  }
  maybeFormSharedIdeas(state, Number(state.version) >= 12 ? (at instanceof Date ? at : new Date(at)) : new Date(iso), { migrated: Number(state.version) < 12 })
  return idea
}

/** Piece 88: one robot disagrees with an idea and keeps its real reason on the idea. */
export function disagreeIdea(
  state: CreatureState,
  ideaId: string,
  byName: string,
  whyRaw: string,
  at: Date | string = new Date(),
  opts: AgreeIdeaOpts = {},
): Idea | null {
  ensurePiece78(state)
  const idea = (state.ideas ?? []).find((i) => i && i.id === ideaId && i.active)
  if (!idea) return null
  const by = canonicalName(state, byName)
  if (!by) return null
  if ((idea.holders ?? []).some((h) => h && h.name === by)) return null
  if (Number(state.version) >= 14 && ideaDroppedOnDay(state, idea, by)) return null
  const pos = ideaPositionOf(idea, by)
  const existing = (idea.objections ?? []).find((o) => o && o.name === by)
  if (Number(state.version) < 14) {
    if (pos && pos.stance === 'disagree') return null
    if (existing) return null
  } else if (existing && clean(existing.why)) {
    // Piece 90: a reasoned objection already stands; do not loop or dupe it.
    return null
  } else if (pos && pos.stance === 'disagree' && !existing) {
    if (clean(pos.why)) return null
  }
  const iso = isoOf(at)
  const day = dayOf(state) || dayAtIso(state, iso)
  const reason = clean(whyRaw, 220) || objectionFor(state, by, idea)
  const words = clean(opts.words, 140) || reason
  const why = Number(state.version) >= 14 ? clean(opts.why, 220) || reason : clean(opts.why, 220) || undefined
  const cause = opts.cause ?? 'argued'
  const refs: SocietyRef[] = [
    { source: 'idea', id: idea.id, at: iso, day, text: idea.words, names: [by] },
    ...(opts.refs ?? []),
  ]
  const objection: IdeaObjection = {
    name: by,
    at: iso,
    ...(Number(state.version) >= 14 ? { day } : {}),
    words,
    ...(why ? { why } : {}),
    ...(Number(state.version) >= 14 ? { cause } : {}),
    ...(opts.sourceId ? { sourceId: opts.sourceId } : {}),
    ...(Number(state.version) >= 14 ? { refs } : {}),
    ...(existing?.answer ? { answer: existing.answer } : {}),
  }
  idea.objections = (idea.objections ?? []).filter((o) => !(o && o.name === by))
  idea.objections.push(objection)
  idea.ignored = (idea.ignored ?? []).filter((x) => x && x.name !== by)
  idea.positions = (idea.positions ?? []).filter((p) => !(p && p.name === by))
  idea.positions.push({
    name: by,
    at: iso,
    day,
    stance: 'disagree',
    why: reason,
    cause,
    ...(opts.sourceId ? { sourceId: opts.sourceId } : {}),
    refs,
  })
  syncIdeaCounts(idea)
  const p = ideaPlace(state)
  const strongWhy = why || reason
  remember(state, by, iso, `I objected to the idea "${idea.words}": "${words}" because ${strongWhy}`)
  remember(state, idea.by, iso, `${by} objected to my idea "${idea.words}": "${words}" because ${strongWhy}`)
  const eventTitle =
    Number(state.version) >= 14
      ? `${by} objected to the idea "${idea.words}": "${words}" because ${strongWhy}`
      : `${by} disagreed with the idea "${idea.words}": "${reason}"`
  pushEvent(state, 'idea', eventTitle, [by, idea.by], iso, p.place, p.label, [{ who: by, text: words }])
  if (Number(state.version) >= 14 && clean(why)) noteObjection(state, by)
  pushIdeaHistory(state, {
    at: iso,
    day,
    kind: 'idea',
    who: by,
    reason: strongWhy,
    text: `${by} disagreed with the idea "${idea.words}" on day ${day}: "${words}" because ${strongWhy}`,
    refs,
  })
  return idea
}

/** Piece 90: true only for an objection with its own words and a plain why. */
export function ideaHasReasonedObjection(idea: Idea, name: string): boolean {
  return (idea.objections ?? []).some((o) => o && o.name === name && clean(o.words) && clean(o.why))
}

/** Piece 90: true when the robot just held and dropped this idea on the current day. */
function ideaDroppedOnDay(state: CreatureState, idea: Idea, name: string): boolean {
  const day = dayOf(state)
  if ((idea.dropped ?? []).some((d) => d && d.name === name && Number(d.day) === day)) return true
  return (state.mindChanges ?? []).some(
    (c) =>
      c &&
      canonicalName(state, c.who) === name &&
      c.kind === 'idea-drop' &&
      String(c.targetId) === idea.id &&
      Number(c.day) === day,
  )
}

/** Piece 90: a robot can hear this idea when it does not hold it and did not just drop it. */
function ideaCanHearForObjection(state: CreatureState, idea: Idea, name: string): boolean {
  if (!idea.active) return false
  if (ideaAgreeNames(idea).includes(name)) return false
  if ((idea.holders ?? []).some((h) => h && h.name === name)) return false
  if (ideaDroppedOnDay(state, idea, name)) return false
  if (Number(state.version) >= 14 && ideaHasReasonedObjection(idea, name)) return false
  return true
}

/** Piece 90: a robot's own real difference, used as a plain objection reason. */
function ownDifferenceFor(state: CreatureState, name: string, idea: Idea): { words: string; why: string } | null {
  const ownIdea = liveIdeas(state).find(
    (i) =>
      i &&
      i.id !== idea.id &&
      (i.holders ?? []).some((h) => h && h.name === name) &&
      clean(i.words),
  )
  if (ownIdea) {
    const row = (ownIdea.holders ?? []).find((h) => h && h.name === name)
    const whyBase = clean(row?.words, 160) || clean(ownIdea.why, 180)
    return {
      words: `I would rather stick with my own idea: "${clean(ownIdea.words, 90)}".`,
      why: `I hold the idea "${clean(ownIdea.words, 90)}"${whyBase ? `: ${whyBase}` : ' because of what I saw'}.`,
    }
  }
  const ownBelief = (state.beliefs ?? []).find(
    (b) =>
      b &&
      b.status === 'live' &&
      (b.positions ?? []).some((p) => p && p.name === name && p.stance === 'agree' && clean(p.why)) &&
      clean(b.words),
  )
  if (ownBelief) {
    const pos = (ownBelief.positions ?? []).find((p) => p && p.name === name && p.stance === 'agree')
    return {
      words: `I would rather keep to my belief: "${clean(ownBelief.words, 90)}".`,
      why: `I hold the belief "${clean(ownBelief.words, 90)}": ${clean(pos?.why, 180)}.`,
    }
  }
  return null
}

/** Piece 90: plain objection words and why from one real cause. */
function objectionFromCause(
  state: CreatureState,
  by: string,
  idea: Idea,
  cause: { kind: 'telling' | 'page-read' | 'showing'; refId: string; why?: string },
): { words: string; why: string } {
  let causeLine = clean(cause.why, 200)
  if (!causeLine) {
    if (cause.kind === 'page-read') {
      const l = (state.computer?.learnings ?? []).find((x) => x && x.id === cause.refId)
      if (l) causeLine = `I read on the shared computer: "${clean(l.title, 80)}": "${clean(l.words || l.excerpt || l.title, 160)}".`
    } else if (cause.kind === 'showing') {
      const s = (state.showings ?? []).find((x) => x && x.id === cause.refId)
      if (s) causeLine = `I saw ${s.from} show "${clean(s.title, 80)}".`
    } else if (cause.kind === 'telling') {
      const ev = (state.robotEvents ?? []).find((e) => e && e.id === cause.refId)
      if (ev) {
        const names = (ev.who ?? []).map((n) => canonicalName(state, n)).filter(Boolean)
        const speaker = names.find((n) => n !== by) || names[0] || 'another robot'
        causeLine = `I heard ${speaker} tell me about the idea "${clean(idea.words, 90)}".`
      }
    }
  }
  if (!causeLine) causeLine = `I heard about the idea "${clean(idea.words, 90)}".`
  const own = ownDifferenceFor(state, by, idea)
  if (own) return { words: own.words, why: `${own.why} ${causeLine}` }
  return { words: `I do not agree with the idea "${clean(idea.words, 90)}".`, why: causeLine }
}

/** Piece 88: a holder passes an idea on to another robot in a real meeting or cafe turn. */
export function tellIdea(
  state: CreatureState,
  ideaId: string,
  fromRaw: string,
  toRaw: string,
  at: Date | string = new Date(),
  placeOverride?: string,
): RobotEvent | null {
  ensurePiece78(state)
  const idea = (state.ideas ?? []).find((i) => i && i.id === ideaId && i.active)
  if (!idea) return null
  const from = canonicalName(state, fromRaw)
  const to = canonicalName(state, toRaw)
  if (!from || !to || from === to) return null
  if (!ideaAgreeNames(idea).includes(from)) return null
  if (Number(state.version) >= 14) {
    // Piece 90: old ignored lists no longer block a later real talk; a robot
    // that disagrees without a plain why can hear the idea again and object.
    if (!ideaCanHearForObjection(state, idea, to)) return null
  } else {
    if (ideaAgreeNames(idea).includes(to) || ideaDisagreeNames(idea).includes(to)) return null
    if ((idea.ignored ?? []).some((x) => x && x.name === to)) return null
  }
  const iso = isoOf(at)
  const day = dayOf(state) || dayAtIso(state, iso)
  const title = `${from} told ${to} about the idea "${idea.words}"`
  const existing = (state.robotEvents ?? []).find(
    (e) =>
      e &&
      e.kind === 'idea' &&
      e.title === `${title}.` &&
      Array.isArray(e.who) &&
      e.who.includes(from) &&
      e.who.includes(to) &&
      (Number.isFinite(Number(e.day)) ? Number(e.day) : dayAtIso(state, e.at)) === day,
  )
  if (existing && Number(state.version) < 15) return existing
  const placeKey = placeOverride || String(state.place ?? 'middle')
  const label = spotOf(placeKey as Parameters<typeof spotOf>[0]).label
  const event = pushEvent(
    state,
    'idea',
    title,
    [from, to],
    iso,
    placeKey,
    label,
    [{ who: from, text: `I hold the idea "${idea.words}". ${to}, what do you think?` }],
  )
  remember(state, from, iso, `I told ${to} about the idea "${idea.words}".`)
  pushIdeaHistory(state, {
    at: iso,
    day,
    kind: 'idea',
    who: from,
    reason: `told ${to}`,
    text: `${from} told ${to} about the idea "${idea.words}" on day ${day}.`,
    refs: [
      { source: 'idea', id: idea.id, at: iso, day, text: idea.words, names: [from, to] },
      { source: 'tell', id: event.id, at: iso, day, text: idea.words, names: [from, to] },
    ],
  })
  return event
}

/** Piece 88: a robot takes a stance on an idea from a real cause (heard, read or saw). */
export function reactToIdeaWithCause(
  state: CreatureState,
  ideaId: string,
  byName: string,
  at: Date | string,
  cause: { kind: 'telling' | 'page-read' | 'showing'; refId: string; why?: string },
): 'adopt' | 'argue' | 'ignore' | 'none' {
  ensurePiece78(state)
  const idea = (state.ideas ?? []).find((i) => i && i.id === ideaId && i.active)
  if (!idea) return 'none'
  const by = canonicalName(state, byName)
  if (!by) return 'none'
  const iso = isoOf(at)
  if (Number(state.version) < 12) {
    const stance = autoStance(state, by, idea)
    if (stance === 'adopt') return adoptIdea(state, ideaId, by, iso) ? 'adopt' : 'ignore'
    if (stance === 'argue') return argueIdea(state, ideaId, by, objectionFor(state, by, idea), iso) ? 'argue' : 'ignore'
    ignoreIdea(state, ideaId, by, iso)
    return 'ignore'
  }
  if (Number(state.version) >= 14) {
    // Piece 90: a real cause produces a plain objection with words and why,
    // or a real agreement. No quota and no objection after holding/dropping.
    if (!ideaCanHearForObjection(state, idea, by)) return 'none'
    const existing = (idea.objections ?? []).find((o) => o && o.name === by)
    const own = ownDifferenceFor(state, by, idea)
    const roll = hash(`${idOfName(state, by)}:${idea.subjectKey}:${cause.kind}:${cause.refId}`) % 2
    const choice: 'adopt' | 'argue' = existing && !clean(existing.why) ? 'argue' : own ? 'argue' : roll === 0 ? 'argue' : 'adopt'
    if (choice === 'adopt') {
      const why = clean(cause.why, 220) || `I heard about the idea "${idea.words}" from a real cause and chose to agree.`
      const res = changeMind(state, {
        who: by,
        kind: 'idea-agree',
        targetId: idea.id,
        why,
        cause: { kind: cause.kind, refId: cause.refId },
        at: iso,
      })
      return res.change ? 'adopt' : 'none'
    }
    const objection = objectionFromCause(state, by, idea, cause)
    const res = changeMind(state, {
      who: by,
      kind: 'idea-disagree',
      targetId: idea.id,
      why: objection.why,
      objectionWords: objection.words,
      cause: { kind: cause.kind, refId: cause.refId },
      at: iso,
    })
    return res.change ? 'argue' : 'none'
  }
  const choice = autoStance(state, by, idea)
  if (choice === 'ignore') {
    ignoreIdea(state, ideaId, by, iso)
    return 'ignore'
  }
  const kind = choice === 'adopt' ? 'idea-agree' : 'idea-disagree'
  const why =
    clean(cause.why, 220) ||
    (choice === 'adopt'
      ? `I heard about the idea "${idea.words}" from a real cause and chose to agree.`
      : `I disagreed with the idea "${idea.words}": ${objectionFor(state, by, idea)}`)
  const res = changeMind(state, {
    who: by,
    kind,
    targetId: idea.id,
    why,
    cause: { kind: cause.kind, refId: cause.refId },
    at: iso,
  })
  if (res.change) return choice
  return 'none'
}


/** Piece 88: a cafe turn passes an idea from a holder to another robot at the netcafe. */
export function exchangeIdeasAtCafe(
  state: CreatureState,
  namesRaw: string[],
  at: Date | string = new Date(),
): RobotEvent[] {
  if (Number(state.version) < 12) return []
  const people = Array.from(new Set(namesRaw.map((n) => canonicalName(state, n)).filter(Boolean)))
  if (people.length < 2) return []
  const before = (state.robotEvents ?? []).length
  let exchanges = 0
  for (const from of people) {
    for (const to of people) {
      if (from === to || exchanges >= 2) continue
      const idea = liveIdeas(state).find(
        (i) =>
          ideaAgreeNames(i).includes(from) &&
          (Number(state.version) >= 14
            ? ideaCanHearForObjection(state, i, to)
            : !ideaAgreeNames(i).includes(to) && !ideaDisagreeNames(i).includes(to) && !(i.ignored ?? []).some((x) => x && x.name === to)),
      )
      if (!idea) continue
      const told = tellIdea(state, idea.id, from, to, at, 'netcafe')
      if (!told) continue
      reactToIdeaWithCause(state, idea.id, to, at, { kind: 'telling', refId: told.id })
      exchanges += 1
    }
  }
  if (Number(state.version) >= 14) answerIdeaObjectionsInTalk(state, people, at, 'netcafe')
  return (state.robotEvents ?? []).slice(before)
}

/** Piece 88: a robot picks up an idea it read about on the shared computer. */
export function pickUpIdeaFromPage(
  state: CreatureState,
  byName: string,
  learningId: string,
  at: Date | string = new Date(),
): RobotEvent | null {
  if (Number(state.version) < 12) return null
  const by = canonicalName(state, byName)
  if (!by) return null
  const learning = (state.computer?.learnings ?? []).find((l) => l && l.id === learningId)
  if (!learning || canonicalName(state, learning.robot) !== by) return null
  const text = `${learning.title || ''} ${learning.excerpt || ''} ${learning.words || ''} ${learning.question || ''}`
  if (Number(state.version) >= 14) {
    const idea = liveIdeas(state).find(
      (i) => ideaMatchesText(i, text) && ideaCanHearForObjection(state, i, by),
    )
    if (!idea) return null
    const before = (state.robotEvents ?? []).length
    const got = reactToIdeaWithCause(state, idea.id, by, at, {
      kind: 'page-read',
      refId: learning.id,
      why: `I read on the shared computer: "${clean(learning.title, 80)}": "${clean(learning.words || learning.title, 140)}".`,
    })
    if (got === 'none' || got === 'ignore') return null
    return (state.robotEvents ?? []).slice(before)[0] ?? null
  }
  const idea = liveIdeas(state).find(
    (i) =>
      ideaMatchesText(i, text) &&
      !ideaAgreeNames(i).includes(by) &&
      !ideaDisagreeNames(i).includes(by) &&
      !(i.ignored ?? []).some((x) => x && x.name === by),
  )
  if (!idea) return null
  const res = changeMind(state, {
    who: by,
    kind: 'idea-agree',
    targetId: idea.id,
    why: `I read on the shared computer: "${clean(learning.words || learning.title, 140)}", and I agreed with the idea "${idea.words}".`,
    cause: { kind: 'page-read', refId: learning.id },
    at,
  })
  return res.event ?? null
}

export type FormIdeaArgs = {
  by: string
  words: string
  why: string
  subject: string
  subjectKey: string
  category: IdeaCategory
  sourceKind: 'showing' | 'painting' | 'thought'
  sourceId?: string
  at?: Date | string
}

/** Put one short idea into a robot's own record. A robot holds only a few live ideas at once. */
export function formIdea(state: CreatureState, args: FormIdeaArgs): Idea | null {
  ensurePiece78(state)
  const by = canonicalName(state, args.by)
  if (!by) return null
  if (liveIdeaCount(state, by) >= MAX_LIVE_IDEAS) return null
  const words = clean(args.words, 90).replace(/[.!?]+$/, '')
  if (!words) return null
  const subjectKey = clean(args.subjectKey, 100) || slug(args.subject)
  if (liveIdeaByKey(state, subjectKey)) return null
  const at = args.at ? isoOf(args.at) : new Date().toISOString()
  const idea: Idea = {
    id: `idea-${Date.parse(at)}-${slug(by)}-${slug(subjectKey)}`,
    at,
    day: dayOf(state),
    by,
    words,
    why: clean(args.why, 200),
    subjectKey,
    subject: clean(args.subject, 80),
    category: args.category,
    sourceKind: args.sourceKind,
    ...(args.sourceId ? { sourceId: args.sourceId } : {}),
    holders: [{ name: by, at, words, creditedTo: by }],
    objections: [],
    ignored: [],
    active: true,
  }
  if (Number(state.version) >= 12) {
    const day = idea.day
    idea.positions = [{
      name: by,
      at,
      day,
      stance: 'agree',
      why: idea.why || `I had the idea "${words}".`,
      cause: 'held',
      refs: [{ source: 'idea', id: idea.id, at, day, text: words, names: [by] }],
    }]
    idea.support = 1
    idea.disagree = 0
    idea.memberCount = 1
  }
  state.ideas = [...(state.ideas ?? []), idea].slice(-60)
  remember(state, by, at, `I had an idea: "${words}" because ${idea.why || 'of what I saw'}`)
  pushEvent(
    state,
    'idea',
    `${by} had an idea: "${words}"`,
    [by],
    at,
    String(state.place ?? 'middle'),
    spotOf(String(state.place ?? 'middle')).label,
    [{ who: by, text: words }],
  )
  return idea
}

export function ownWordsFor(state: CreatureState, idea: Idea): string {
  switch (idea.category) {
    case 'paint':
      return idea.subject === 'the easel' ? 'I want to paint at the easel too' : `I want to paint ${idea.subject}`
    case 'garden':
      return 'I want to tend the garden bed too'
    case 'pond':
      return isNight(state) ? 'I agree, the pond looks best at night' : 'I want to sit by the pond too'
    case 'greenhouse':
      return 'I want to look after the greenhouse too'
    case 'sandbox':
      return 'I want to dig in the sandbox too'
    default:
      return 'I want to sit on the bench and watch too'
  }
}

export function objectionFor(state: CreatureState, name: string, idea: Idea): string {
  const like = likeThingOf(state, name)
  if (idea.category === 'paint') return `I would rather paint ${like}`
  return `I would rather look at ${like}`
}

/** Another robot adopts the idea in its own words, credited to who said it first. */
export function adoptIdea(
  state: CreatureState,
  ideaId: string,
  byName: string,
  at: Date | string = new Date(),
  words?: string,
): boolean {
  ensurePiece78(state)
  const idea = (state.ideas ?? []).find((i) => i && i.id === ideaId && i.active)
  if (!idea) return false
  const by = canonicalName(state, byName)
  if (!by) return false
  if (Number(state.version) >= 12) {
    const own = clean(words, 90) || ownWordsFor(state, idea)
    return Boolean(agreeIdea(state, ideaId, by, own, at, { cause: 'held', ownWords: clean(words, 90) || undefined }))
  }
  if (idea.holders.some((h) => h.name === by)) return false
  if (liveIdeaCount(state, by) >= MAX_LIVE_IDEAS) return false
  const iso = isoOf(at)
  const own = clean(words, 90).replace(/[.!?]+$/, '') || ownWordsFor(state, idea)
  idea.holders.push({ name: by, at: iso, words: own, creditedTo: idea.by })
  idea.objections = (idea.objections ?? []).filter((o) => o.name !== by)
  idea.ignored = (idea.ignored ?? []).filter((x) => x.name !== by)
  remember(state, by, iso, `I took up ${idea.by}'s idea in my own words: "${own}" (first said by ${idea.by})`)
  remember(state, idea.by, iso, `${by} took up my idea: "${own}"`)
  pushEvent(
    state,
    'idea',
    `${by} took up ${idea.by}'s idea "${idea.words}" in ${by}'s own words: "${own}"`,
    [by, idea.by],
    iso,
    String(state.place ?? 'middle'),
    spotOf(String(state.place ?? 'middle')).label,
    [{ who: by, text: own }],
  )
  const circle = liveCircleOfIdea(state, idea.id)
  if (circle) {
    if (!circle.members.includes(by)) {
      circle.members.push(by)
      pushEvent(
        state,
        'circle',
        `${by} joined ${circle.name}`,
        [by, ...circle.members.filter((m) => m !== by)],
        iso,
        String(state.place ?? 'middle'),
        spotOf(String(state.place ?? 'middle')).label,
      )
    }
  } else if (idea.holders.length >= 2) {
    maybeFormCircle(state, idea, iso)
  }
  return true
}

/** A real objection, kept on the idea. */
export function argueIdea(
  state: CreatureState,
  ideaId: string,
  byName: string,
  objection: string,
  at: Date | string = new Date(),
): boolean {
  ensurePiece78(state)
  const idea = (state.ideas ?? []).find((i) => i && i.id === ideaId && i.active)
  if (!idea) return false
  const by = canonicalName(state, byName)
  if (!by) return false
  if (idea.holders.some((h) => h.name === by)) return false
  const words = clean(objection, 120).replace(/[.!?]+$/, '')
  if (!words) return false
  if (idea.objections.some((o) => o.name === by)) return false
  if (Number(state.version) >= 12) {
    return Boolean(disagreeIdea(state, ideaId, by, words, at, { cause: 'argued' }))
  }
  const iso = isoOf(at)
  idea.objections.push({ name: by, at: iso, words })
  idea.ignored = (idea.ignored ?? []).filter((x) => x.name !== by)
  remember(state, by, iso, `I argued against the idea "${idea.words}": "${words}"`)
  remember(state, idea.by, iso, `${by} argued against my idea "${idea.words}": "${words}"`)
  pushEvent(
    state,
    'idea',
    `${by} argued against the idea "${idea.words}": "${words}"`,
    [by, idea.by],
    iso,
    String(state.place ?? 'middle'),
    spotOf(String(state.place ?? 'middle')).label,
    [{ who: by, text: words }],
  )
  return true
}

/** A robot saw or heard the idea and did not take it up. */
export function ignoreIdea(
  state: CreatureState,
  ideaId: string,
  byName: string,
  at: Date | string = new Date(),
): boolean {
  ensurePiece78(state)
  const idea = (state.ideas ?? []).find((i) => i && i.id === ideaId && i.active)
  if (!idea) return false
  const by = canonicalName(state, byName)
  if (!by) return false
  if (idea.holders.some((h) => h.name === by) || idea.objections.some((o) => o.name === by)) return false
  const iso = isoOf(at)
  if (!idea.ignored) idea.ignored = []
  if (idea.ignored.some((x) => x.name === by)) return false
  idea.ignored.push({ name: by, at: iso })
  return true
}

export function maybeFormCircle(state: CreatureState, idea: Idea, at: string): Circle | null {
  const live = liveCircleOfIdea(state, idea.id)
  if (live) {
    for (const holder of idea.holders) if (!live.members.includes(holder.name)) live.members.push(holder.name)
    return live
  }
  const members = idea.holders.map((h) => h.name)
  if (members.length < 2) return null
  const circle: Circle = {
    id: `circle-${Date.parse(at)}-${slug(idea.by)}-${slug(idea.subjectKey)}`,
    at,
    day: dayOf(state),
    name: circleNameFor(idea.category),
    ideaId: idea.id,
    ideaWords: idea.words,
    members,
    custom: circleCustomFor(state, idea.category),
    category: idea.category,
    subject: idea.subject,
    status: 'live',
    left: [],
    customs: [],
  }
  idea.circleId = circle.id
  state.circles = [...(state.circles ?? []), circle].slice(-30)
  const placeKey = String(state.place ?? 'middle')
  for (const name of members) {
    remember(state, name, at, `I formed ${circle.name} with ${members.filter((m) => m !== name).join(', ')}. We ${circle.custom}.`)
  }
  pushEvent(
    state,
    'circle',
    `${circle.name} formed around the idea "${idea.words}". ${customSentence(circle)}`,
    members,
    at,
    placeKey,
    spotOf(placeKey).label,
  )
  return circle
}

/** A robot leaves a circle and says why. The circle ends when its last member leaves. */
export function leaveCircle(
  state: CreatureState,
  circleId: string,
  byName: string,
  why: string,
  at: Date | string = new Date(),
): { ok: boolean; ended: boolean; why: string } {
  ensurePiece78(state)
  const circle = (state.circles ?? []).find((c) => c && c.id === circleId)
  if (!circle) return { ok: false, ended: false, why: 'there is no such circle' }
  if (circle.status !== 'live') return { ok: false, ended: false, why: 'the circle has already ended' }
  const by = canonicalName(state, byName)
  if (!circle.members.includes(by)) return { ok: false, ended: false, why: `${by} is not in this circle` }
  const reason = clean(why, 140).replace(/[.!?]+$/, '') || 'I chose something else'
  const iso = isoOf(at)
  circle.members = circle.members.filter((m) => m !== by)
  circle.left.push({ name: by, at: iso, why: reason })
  const idea = (state.ideas ?? []).find((i) => i && i.id === circle.ideaId)
  if (idea) {
    idea.holders = idea.holders.filter((h) => h.name !== by)
    if (Number(state.version) >= 12) {
      idea.positions = (idea.positions ?? []).filter((p) => p && p.name !== by)
      syncIdeaCounts(idea)
      removeSharedFollower(state, idea, by, reason, iso)
      pushIdeaHistory(state, {
        at: iso,
        day: dayOf(state),
        kind: 'idea',
        who: by,
        reason,
        text: `${by} left the idea "${idea.words}" on day ${dayOf(state)}: ${reason}`,
        refs: [{ source: 'idea', id: idea.id, at: iso, day: dayOf(state), text: idea.words, names: [by] }],
      })
    }
  }
  remember(state, by, iso, `I left ${circle.name}: ${reason}`)
  const placeKey = String(state.place ?? 'middle')
  pushEvent(
    state,
    'circle',
    `${by} left ${circle.name}: ${reason}.`,
    [by, ...circle.members],
    iso,
    placeKey,
    spotOf(placeKey).label,
  )
  if (circle.members.length === 0) {
    circle.status = 'ended'
    circle.endedAt = iso
    if (idea) {
      idea.active = false
      idea.endedAt = iso
    }
    pushEvent(
      state,
      'circle',
      `${circle.name} ended when its last member left.`,
      [by],
      iso,
      placeKey,
      spotOf(placeKey).label,
    )
    return { ok: true, ended: true, why: '' }
  }
  return { ok: true, ended: false, why: '' }
}

/** A robot drops an idea that has no circle yet, with its reason. */
export function dropIdea(
  state: CreatureState,
  ideaId: string,
  byName: string,
  why: string,
  at: Date | string = new Date(),
): boolean {
  ensurePiece78(state)
  const idea = (state.ideas ?? []).find((i) => i && i.id === ideaId && i.active)
  if (!idea) return false
  const by = canonicalName(state, byName)
  if (!idea.holders.some((h) => h.name === by)) return false
  const circle = liveCircleOfIdea(state, ideaId)
  if (circle) return leaveCircle(state, circle.id, by, why, at).ok
  const iso = isoOf(at)
  const reason = clean(why, 140).replace(/[.!?]+$/, '') || 'I chose something else'
  idea.holders = idea.holders.filter((h) => h.name !== by)
  if (Number(state.version) >= 12) {
    idea.positions = (idea.positions ?? []).filter((p) => !(p && p.name === by && p.stance === 'agree'))
    syncIdeaCounts(idea)
    removeSharedFollower(state, idea, by, reason, iso)
    pushIdeaHistory(state, {
      at: iso,
      day: dayOf(state),
      kind: 'idea',
      who: by,
      reason,
      text: `${by} dropped the idea "${idea.words}" on day ${dayOf(state)}: ${reason}`,
      refs: [{ source: 'idea', id: idea.id, at: iso, day: dayOf(state), text: idea.words, names: [by] }],
    })
  }
  if (!idea.holders.length) {
    idea.active = false
    idea.endedAt = iso
  }
  remember(state, by, iso, `I dropped the idea "${idea.words}": ${reason}`)
  return true
}

/* -------------------------------------------------------------- reactions ---- */

export type Stance = 'adopt' | 'argue' | 'ignore'

/** What a robot really does when it hears an idea: adopt, argue or ignore. */
export function autoStance(state: CreatureState, byName: string, idea: Idea): Stance {
  const name = canonicalName(state, byName)
  const id = idOfName(state, name)
  if (!idea.active) return 'ignore'
  if (idea.holders.some((h) => h.name === name)) return 'ignore'
  if (idea.objections.some((o) => o.name === name)) return 'ignore'
  if ((idea.ignored ?? []).some((x) => x.name === name)) return 'ignore'
  if (liveIdeaCount(state, name) >= MAX_LIVE_IDEAS) return 'ignore'
  const affinity = AFFINITY[id]
  if (affinity && affinity === idea.category) return 'adopt'
  const h = hash(`${id}:${idea.subjectKey}`) % 3
  if (idea.category === 'paint') return (['adopt', 'argue', 'ignore'] as const)[h]!
  if (affinity && affinity !== idea.category) return h === 0 ? 'adopt' : 'argue'
  return (['adopt', 'argue', 'ignore'] as const)[h]!
}

/** Does the real state have another robot to react to an idea right now? */
export function reactToIdea(
  state: CreatureState,
  ideaId: string,
  byName: string,
  at: Date | string = new Date(),
  stance?: Stance,
): Stance {
  const idea = (state.ideas ?? []).find((i) => i && i.id === ideaId && i.active)
  if (!idea) return 'ignore'
  const by = canonicalName(state, byName)
  const choice = stance ?? autoStance(state, by, idea)
  const iso = isoOf(at)
  if (choice === 'adopt') {
    if (adoptIdea(state, ideaId, by, iso)) return 'adopt'
    ignoreIdea(state, ideaId, by, iso)
    return 'ignore'
  }
  if (choice === 'argue') {
    if (argueIdea(state, ideaId, by, objectionFor(state, by, idea), iso)) return 'argue'
    ignoreIdea(state, ideaId, by, iso)
    return 'ignore'
  }
  ignoreIdea(state, ideaId, by, iso)
  return 'ignore'
}

/** An exchange at a real meeting: one idea one robot holds reaches the other. */
export function exchangeIdeasAtMeeting(
  state: CreatureState,
  names: string[],
  at: Date | string,
): RobotEvent[] {
  ensurePiece78(state)
  const people = names.map((n) => canonicalName(state, n)).filter(Boolean)
  if (people.length < 2) return []
  const before = (state.robotEvents ?? []).length
  let exchanges = 0
  if (Number(state.version) >= 12) {
    for (const speaker of people) {
      for (const listener of people) {
        if (speaker === listener || exchanges >= 2) continue
        const idea = liveIdeas(state).find(
          (i) =>
            ideaAgreeNames(i).includes(speaker) &&
            (Number(state.version) >= 14
              ? ideaCanHearForObjection(state, i, listener)
              : !ideaAgreeNames(i).includes(listener) && !ideaDisagreeNames(i).includes(listener) && !(i.ignored ?? []).some((x) => x.name === listener)),
        )
        if (!idea) continue
        const told = tellIdea(state, idea.id, speaker, listener, at)
        if (!told) continue
        reactToIdeaWithCause(state, idea.id, listener, at, { kind: 'telling', refId: told.id })
        exchanges += 1
      }
    }
    if (Number(state.version) >= 14) answerIdeaObjectionsInTalk(state, people, at)
    // Piece 91: a real talk is kept even when no mind changes. If no idea was
    // passed on, the holder still tells the listener what it holds, plainly.
    if (Number(state.version) >= 15 && exchanges === 0) {
      for (const speaker of people) {
        const idea = liveIdeas(state).find((i) => ideaAgreeNames(i).includes(speaker))
        if (!idea) continue
        const listener = people.find((x) => x !== speaker)
        if (!listener) continue
        const iso = isoOf(at)
        const day = dayOf(state) || dayAtIso(state, iso)
        const placeKey = String(state.place ?? 'middle')
        const label = spotOf(placeKey as Parameters<typeof spotOf>[0]).label
        pushEvent(
          state,
          'idea',
          `${speaker} told ${listener} about the idea "${idea.words}" again`,
          [speaker, listener],
          iso,
          placeKey,
          label,
          [{ who: speaker, text: `I still hold the idea "${idea.words}". ${listener}, we talked about it again.` }],
        )
        remember(state, speaker, iso, `I talked with ${listener} about the idea "${idea.words}" again.`)
        remember(state, listener, iso, `${speaker} talked with me about the idea "${idea.words}" again.`)
        void day
        exchanges += 1
        break
      }
    }
    return (state.robotEvents ?? []).slice(before)
  }
  for (const speaker of people) {
    for (const listener of people) {
      if (speaker === listener || exchanges >= 2) continue
      const idea = liveIdeas(state).find(
        (i) =>
          i.holders.some((h) => h.name === speaker) &&
          !i.holders.some((h) => h.name === listener) &&
          !i.objections.some((o) => o.name === listener) &&
          !(i.ignored ?? []).some((x) => x.name === listener),
      )
      if (!idea) continue
      reactToIdea(state, idea.id, listener, at)
      exchanges += 1
    }
  }
  return (state.robotEvents ?? []).slice(before)
}

/** Piece 90: a holder can drop this idea today under the one-change-a-day rule. */
function holderCanDropToday(state: CreatureState, who: string, ideaId: string): boolean {
  const day = dayOf(state)
  const hist = (state.mindChanges ?? []).filter((c) => c && canonicalName(state, c.who) === who)
  if (hist.some((c) => Number(c.day) === day)) return false
  const recentSame = hist
    .filter((c) => String(c.targetId) === ideaId)
    .sort((a, b) => Number(b.day) - Number(a.day))[0]
  if (recentSame && day - Number(recentSame.day) < SAME_TARGET_COOLDOWN_DAYS) return false
  return true
}

/**
 * Piece 90: in a real talk, a holder answers one reasoned objection.
 * The answer is kept next to the objection: hold firm with a reason, change
 * its mind, or drop the idea. One answer per objection, so it never loops.
 */
export function answerIdeaObjectionsInTalk(
  state: CreatureState,
  namesRaw: string[],
  at: Date | string = new Date(),
  placeOverride?: string,
  opts: { choice?: IdeaObjectionAnswer['kind'] } = {},
): RobotEvent[] {
  if (Number(state.version) < 14) return []
  ensurePiece78(state)
  const people = Array.from(new Set((namesRaw ?? []).map((n) => canonicalName(state, n)).filter(Boolean)))
  if (people.length < 2) return []
  const iso = isoOf(at)
  const day = dayOf(state)
  const before = (state.robotEvents ?? []).length
  for (const idea of liveIdeas(state)) {
    const holders = ideaAgreeNames(idea)
    const obj = (idea.objections ?? []).find(
      (o) => o && people.includes(o.name) && clean(o.words) && clean(o.why) && !o.answer,
    )
    if (!obj) continue
    const holder = holders.find((h) => h !== obj.name && people.includes(h))
    if (!holder) continue
    const holderRow = (idea.holders ?? []).find((h) => h && h.name === holder)
    const holderPos = (idea.positions ?? []).find((p) => p && p.name === holder && p.stance === 'agree')
    const holderReason =
      clean(idea.why, 180) || clean(holderPos?.why, 180) || clean(holderRow?.words, 150) || `I still think "${clean(idea.words, 90)}" is right`
    const roll = hash(`${holder}:${obj.name}:${idea.id}:answer`) % 4
    const canDrop = holderCanDropToday(state, holder, idea.id)
    const picked: IdeaObjectionAnswer['kind'] = opts.choice ?? (roll === 0 ? 'change' : roll === 1 ? 'drop' : 'hold')
    const kind: IdeaObjectionAnswer['kind'] = !canDrop ? 'hold' : picked
    const placeKey = placeOverride || String(state.place ?? 'middle')
    const placeLabel = spotOf(placeKey as Parameters<typeof spotOf>[0]).label
    let words = `I still hold the idea "${clean(idea.words, 90)}" because ${holderReason}.`
    let why = holderReason
    if (kind === 'change') {
      words = `I changed my mind and no longer hold the idea "${clean(idea.words, 90)}" after ${obj.name} objected: "${clean(obj.words, 110)}".`
      why = `I changed my mind after ${obj.name} objected: "${clean(obj.words, 110)}" because ${clean(obj.why, 170)}`
    } else if (kind === 'drop') {
      words = `I dropped the idea "${clean(idea.words, 90)}" after ${obj.name} objected: "${clean(obj.words, 110)}".`
      why = `I dropped the idea after ${obj.name} objected: "${clean(obj.words, 110)}" because ${clean(obj.why, 170)}`
    }
    let event: RobotEvent | null = null
    let finalKind = kind
    if (kind === 'change' || kind === 'drop') {
      event = pushEvent(
        state,
        'idea',
        `${holder} answered ${obj.name}'s objection to the idea "${idea.words}": "${words}"`,
        [holder, obj.name],
        iso,
        placeKey,
        placeLabel,
        [{ who: holder, text: words }],
      )
      const res = changeMind(state, {
        who: holder,
        kind: 'idea-drop',
        targetId: idea.id,
        why,
        cause: { kind: 'telling', refId: event.id },
        at: iso,
      })
      if (!res.change) {
        // Could not make a real change today: answer honestly by holding firm.
        finalKind = 'hold'
        words = `I still hold the idea "${clean(idea.words, 90)}" because ${holderReason}.`
        why = holderReason
        event.title = `${holder} answered ${obj.name}'s objection to the idea "${idea.words}": "${words}"`
        event.lines = [{ who: holder, text: words }]
      }
    }
    if (!event) {
      event = pushEvent(
        state,
        'idea',
        `${holder} answered ${obj.name}'s objection to the idea "${idea.words}": "${words}"`,
        [holder, obj.name],
        iso,
        placeKey,
        placeLabel,
        [{ who: holder, text: words }],
      )
    }
    const answer: IdeaObjectionAnswer = {
      name: holder,
      at: iso,
      day,
      kind: finalKind,
      words: clean(words, 220),
      why: clean(why, 220),
      refs: [
        { source: 'idea', id: idea.id, at: iso, day, text: idea.words, names: [holder, obj.name] },
        { source: 'mindChange', id: event.id, at: iso, day, text: words, names: [holder, obj.name] },
      ],
    }
    obj.answer = answer
    noteAnswer(state, holder)
    remember(state, holder, iso, `I answered ${obj.name}'s objection: ${words}`)
    remember(state, obj.name, iso, `${holder} answered my objection: ${words}`)
    pushIdeaHistory(state, {
      at: iso,
      day,
      kind: 'idea',
      who: holder,
      reason: why,
      text: `${holder} answered ${obj.name}'s objection to the idea "${idea.words}" on day ${day} (${finalKind}): "${words}"`,
      refs: answer.refs ?? [],
    })
    break
  }
  return (state.robotEvents ?? []).slice(before)
}

/* --------------------------------------------------------------- showings ---- */

export function showingsToday(state: CreatureState, name?: string): Showing[] {
  const day = dayOf(state)
  const list = (state.showings ?? []).filter((s) => s && Number(s.day) === day)
  if (!name) return list
  const who = canonicalName(state, name)
  return list.filter((s) => s.from === who || s.to === who)
}

export function showingUsedToday(state: CreatureState, name: string): boolean {
  return showingsToday(state, name).length >= MAX_SHOWINGS_PER_DAY
}

/** The newest finished painting a robot made and can carry to show. */
export function paintingToShow(state: CreatureState, name: string): Painting | null {
  const id = idOfName(state, name)
  const list = madeOf(state)
    .filter((m) => m && paintingOwnerId(state, m) === id)
    .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
  return list[0] ?? null
}

function ideaFromPainting(state: CreatureState, p: Painting): { words: string; why: string; subject: string; subjectKey: string; category: IdeaCategory } {
  const subject = subjectOfPainting(p)
  const category = categoryOfText(subject) ?? 'paint'
  const subjectKey = `${category}:${slug(subject)}`
  return {
    words: ideaWordsFor('paint', subject, state),
    why: `I painted "${clean(p.title || p.subject || subject, 80)}"`,
    subject,
    subjectKey,
    category: 'paint',
  }
}

/** Predict how a target will react to a painting before the showing happens. */
export function predictPaintingStance(state: CreatureState, toName: string, p: Painting): Stance {
  const subject = subjectOfPainting(p)
  const fakeIdea: Idea = {
    id: 'preview',
    at: '',
    day: dayOf(state),
    by: '',
    words: ideaWordsFor('paint', subject, state),
    why: '',
    subjectKey: `paint:${slug(subject)}`,
    subject,
    category: 'paint',
    sourceKind: 'painting',
    holders: [],
    objections: [],
    ignored: [],
    active: true,
  }
  return autoStance(state, toName, fakeIdea)
}

function responseFor(state: CreatureState, to: string, p: Painting, subject: string): { saw: string; likes: boolean; change: string; response: string } {
  const note = p.note ?? {}
  const saw = clean(note.reads, 70) || subject
  const verdict = String(note.verdict ?? '')
  let likes: boolean
  if (verdict === 'good') likes = true
  else if (verdict === 'failed') likes = false
  else {
    const likeCore = slug(likeThingOf(state, to).replace(/^the\s+/i, ''))
    const subjectCore = slug(subject.replace(/^the\s+/i, ''))
    likes = Boolean(likeCore && subjectCore.includes(likeCore)) || hash(`${idOfName(state, to)}:${p.id}:like`) % 2 === 0
  }
  const next = clean(note.next, 70)
  const weak = clean(note.weak, 70)
  const change = next
    ? `I would ${next.replace(/[.!?]+$/, '')}`
    : weak
      ? `I would change ${weak.replace(/[.!?]+$/, '')}`
      : `I would paint ${likeThingOf(state, to)} beside it`
  const response = sentence(`I see ${saw}. I ${likes ? 'like' : 'do not like'} it. ${change}`, 300)
  return { saw, likes, change, response }
}

export type ShowResult = { showing: Showing | null; why: string }

/**
 * One robot carries its finished painting to another and shows it.
 * The answer is real: what it sees, whether it likes it, one thing it would change.
 * Refusal or a busy robot is a real outcome. One showing per robot per day at most.
 */
export function showPainting(
  state: CreatureState,
  opts: { from: string; to: string; paintingId?: string; at?: Date | string; refuse?: boolean },
): ShowResult {
  ensurePiece78(state)
  const from = canonicalName(state, opts.from)
  const to = canonicalName(state, opts.to)
  if (!from || !to) return { showing: null, why: 'a robot is missing' }
  if (from === to) return { showing: null, why: 'a robot cannot show itself' }
  if (showingUsedToday(state, from)) return { showing: null, why: `${from} already had a showing today` }
  const painting = opts.paintingId
    ? madeOf(state).find((m) => m.id === opts.paintingId) ?? null
    : paintingToShow(state, from)
  if (!painting) return { showing: null, why: `${from} has no finished painting to show` }
  if (paintingOwnerId(state, painting) !== idOfName(state, from)) {
    return { showing: null, why: `${from} did not paint that picture` }
  }
  const atDate = opts.at ? new Date(opts.at) : new Date()
  const iso = isoOf(atDate)
  const day = dayOf(state)
  const title = clean(painting.title || painting.subject || subjectOfPainting(painting), 100) || subjectOfPainting(painting)
  const subject = subjectOfPainting(painting)
  const category = categoryOfText(subject) ?? 'paint'
  const subjectKey = `${category}:${slug(subject)}`
  const toRobot = neighbourOf(state, to)
  const fromRobot = neighbourOf(state, from)
  const placeKey = toRobot?.place ? String(toRobot.place) : String(state.place ?? 'middle')
  const placeLabel = spotOf(placeKey).label
  const make = (extra: Partial<Showing>): Showing => ({
    id: `showing-${Date.parse(iso)}-${slug(from)}-${slug(to)}`,
    at: iso,
    day,
    from,
    to,
    paintingId: painting.id,
    title,
    subject,
    subjectKey,
    category,
    place: placeKey,
    placeLabel,
    outcome: 'shown',
    ...extra,
  })

  // Busy: the other robot already had its one showing today, or the yard sleeps.
  if (showingUsedToday(state, to) || state.sleeping) {
    const showing = make({ outcome: 'busy', reaction: 'none' })
    state.showings = [...(state.showings ?? []), showing].slice(-40)
    remember(state, from, iso, `I wanted to show ${to} "${title}", but ${to} was busy.`)
    pushEvent(state, 'showing', `${from} wanted to show ${to} "${title}", but ${to} was busy.`, [from, to], iso, placeKey, placeLabel)
    return { showing, why: '' }
  }

  // Refused: a real answer, kept as the outcome.
  if (opts.refuse) {
    const showing = make({ outcome: 'refused', reaction: 'none' })
    state.showings = [...(state.showings ?? []), showing].slice(-40)
    remember(state, from, iso, `I showed ${to} "${title}". ${to} refused to look.`)
    remember(state, to, iso, `${from} asked me to look at "${title}". I refused.`)
    pushEvent(state, 'showing', `${from} showed ${to} "${title}". ${to} refused to look.`, [from, to], iso, placeKey, placeLabel)
    return { showing, why: '' }
  }

  // A real showing: carry the painting to the other robot and answer.
  remember(state, from, iso, `I carried "${title}" to ${placeLabel} to show ${to}.`)
  setActor(state, from, iso, {
    place: placeKey,
    activity: `showing ${to} my painting "${title}"`,
    lastAction: 'showing',
    lastResult: `I showed ${to} my painting "${title}" at ${placeLabel}.`,
    thought: `I showed ${to} "${title}" at ${placeLabel}.`,
  })
  if (!fromRobot) state.place = placeKey

  const answer = responseFor(state, to, painting, subject)

  // One idea can come out of the showing, in the painter's own words.
  const seenEventIds = new Set((state.robotEvents ?? []).map((e) => e.id))
  let idea: Idea | null = null
  const existing = liveIdeaByKey(state, subjectKey)
  const fromIdea = { ...ideaFromPainting(state, painting), subjectKey }
  if (existing && existing.holders.some((h) => h.name === from)) idea = existing
  else if (existing && liveIdeaCount(state, from) < MAX_LIVE_IDEAS) {
    if (adoptIdea(state, existing.id, from, iso)) idea = existing
  } else if (!existing && liveIdeaCount(state, from) < MAX_LIVE_IDEAS) {
    idea = formIdea(state, {
      by: from,
      words: fromIdea.words,
      why: fromIdea.why,
      subject: fromIdea.subject,
      subjectKey: fromIdea.subjectKey,
      category: 'paint',
      sourceKind: 'showing',
      sourceId: painting.id,
      at: iso,
    })
  }
  let reaction: Showing['reaction'] = 'none'
  let objection = ''
  let preliminaryShowing: Showing | null = null
  if (idea) {
    if (Number(state.version) >= 12) {
      preliminaryShowing = make({ outcome: 'shown', ideaId: idea.id })
      state.showings = [...(state.showings ?? []), preliminaryShowing].slice(-40)
      const got = reactToIdeaWithCause(state, idea.id, to, iso, { kind: 'showing', refId: preliminaryShowing.id })
      reaction = got === 'none' ? 'none' : got
    } else {
      const stance = autoStance(state, to, idea)
      reaction = reactToIdea(state, idea.id, to, iso, stance)
    }
    if (reaction === 'argue') {
      objection = (state.ideas ?? []).find((i) => i.id === idea.id)?.objections.find((o) => o.name === to)?.words ?? ''
    }
  }
  const reactionSentence =
    reaction === 'adopt'
      ? `${to} took up the idea.`
      : reaction === 'argue'
        ? `${to} argued: "${objection}".`
        : reaction === 'ignore'
          ? `${to} did not take up the idea.`
          : ''
  const showing = preliminaryShowing ?? make({})
  Object.assign(showing, {
    outcome: 'shown',
    saw: answer.saw,
    likes: answer.likes,
    change: answer.change,
    response: answer.response,
    ...(idea ? { ideaId: idea.id } : {}),
    reaction,
    ...(objection ? { objection } : {}),
  })
  if (!preliminaryShowing) state.showings = [...(state.showings ?? []), showing].slice(-40)

  const feedTitle = `${from} showed ${to} "${title}". ${to} said: ${answer.response}${reactionSentence ? ` ${reactionSentence}` : ''}`
  const eventsBefore = (state.robotEvents ?? []).filter((e) => seenEventIds.has(e.id))
  const eventsAfterReaction = (state.robotEvents ?? []).filter((e) => !seenEventIds.has(e.id))
  // The showing sentence reads before the idea lines it caused.
  const showingEvent: RobotEvent = {
    id: `showing-${Date.parse(iso)}-${slug(from)}-${slug(to)}-feed`,
    at: iso,
    kind: 'showing',
    who: [from, to],
    place: placeKey,
    placeLabel,
    title: sentence(feedTitle, 420),
    lines: [
      { who: to, text: `${answer.response}${reactionSentence ? ` ${reactionSentence}` : ''}` },
    ],
  }
  state.robotEvents = [...eventsBefore, showingEvent, ...eventsAfterReaction].slice(-80)

  // Both keep the exchange in memory.
  remember(state, from, iso, `I showed ${to} "${title}" at ${placeLabel}. ${to} said: ${answer.response}${reactionSentence ? ` ${reactionSentence}` : ''}`)
  remember(state, to, iso, `I looked at ${from}'s painting "${title}" at ${placeLabel}. I said: ${answer.response}${reactionSentence ? ` ${reactionSentence}` : ''}`)
  setActor(state, to, iso, {
    activity: `looking at ${from}'s painting "${title}"`,
    lastAction: 'look',
    lastResult: `I looked at ${from}'s painting "${title}". I said: ${answer.response}`,
    thought: `${from} showed me "${title}". I said: ${answer.response}`,
  })
  void fromRobot
  return { showing, why: '' }
}

/* --------------------------------------------------------- ideas from thought ---- */

/**
 * After a real thought, a robot can put one short idea into its own words.
 * The topic must come from the thought or a real thing in it; one new idea a day.
 */
export function formIdeaFromRobot(
  state: CreatureState,
  byName: string,
  at: Date | string = new Date(),
): Idea | null {
  ensurePiece78(state)
  const by = canonicalName(state, byName)
  const id = idOfName(state, by)
  if (state.ideas?.some((i) => i.by === by && Number(i.day) === dayOf(state))) return null
  let source = ''
  if (id === 'rivet') {
    source = clean(state.thought, 240)
    if (!source) {
      const last = [...(state.thoughtLog ?? [])].reverse().find((t) => t && clean(t.text))
      source = clean(last?.text, 240)
    }
  } else {
    const robot = neighbourOf(state, by)
    if (!robot) return null
    source = clean(robot.thought, 240)
    if (!source) source = clean(robot.thoughts?.[robot.thoughts.length - 1]?.text, 240)
    if (!source) source = clean(robot.shelves?.DID?.[robot.shelves.DID.length - 1]?.text, 240)
  }
  if (!source) return null
  const category = categoryOfText(source)
  if (!category) return null
  let subject = subjectForCategory(category)
  if (category === 'paint') {
    const painted = paintingToShow(state, by)
    if (painted) subject = subjectOfPainting(painted)
  }
  const words = ideaWordsFor(category, subject, state)
  const subjectKey = `${category}:${slug(subject)}`
  if (liveIdeaByKey(state, subjectKey)) return null
  if (liveIdeaCount(state, by) >= MAX_LIVE_IDEAS) return null
  return formIdea(state, {
    by,
    words,
    why: `I thought: "${clean(source, 110)}"`,
    subject,
    subjectKey,
    category,
    sourceKind: 'thought',
    sourceId: `${id}-${Date.parse(isoOf(at))}`,
    at,
  })
}

/* ------------------------------------------------------------- circle custom ---- */

/** Members of a live circle really do their custom together at a real place. */
export function doCircleCustom(
  state: CreatureState,
  circleId: string,
  names: string[],
  at: Date | string = new Date(),
): RobotEvent | null {
  ensurePiece78(state)
  const circle = (state.circles ?? []).find((c) => c && c.id === circleId && c.status === 'live')
  if (!circle) return null
  const people = names.map((n) => canonicalName(state, n)).filter((n) => circle.members.includes(n))
  if (people.length < 2) return null
  const day = dayOf(state)
  if (circle.customs.some((c) => Number(c.day) === day)) return null
  const iso = isoOf(at)
  let placeKey = 'artstudio'
  let title = ''
  let verb = ''
  switch (circle.category) {
    case 'garden':
      placeKey = 'garden'
      verb = 'tended the bean row together'
      break
    case 'greenhouse':
      placeKey = 'greenhouse'
      verb = 'tended the pots together'
      break
    case 'pond':
      placeKey = 'pond'
      verb = isNight(state) ? 'sat at the pond at night' : 'sat by the pond together'
      break
    case 'sandbox':
      placeKey = 'sandbox'
      verb = 'dug at one mound together'
      break
    case 'bench':
      placeKey = 'bench'
      verb = 'sat on the bench together'
      break
    default:
      placeKey = 'artstudio'
      verb = `painted "${circle.subject}" together`
  }
  title = `${people.join(' and ')} ${verb} for ${circle.name}.`
  const spot = spotOf(placeKey)
  for (const name of people) {
    const other = people.find((p) => p !== name) || people[0]
    setActor(state, name, iso, {
      place: placeKey,
      activity: `${verb.replace(/^tended|^sat|^dug|^painted/, (m) => ({ tended: 'tending', sat: 'sitting', dug: 'digging', painted: 'painting' }[m] || m))} with ${other} for ${circle.name}`,
      lastAction: 'circle',
      lastResult: title,
      thought: title,
    })
    remember(state, name, iso, `I ${verb} with ${other} at ${spot.label} for ${circle.name}.`)
  }
  const event = pushEvent(state, 'circle', title, people, iso, placeKey, spot.label)
  circle.customs.push({ id: `custom-${circle.id}-${Date.parse(iso)}`, at: iso, day, names: people, text: event.title, place: placeKey, category: circle.category })
  return event
}

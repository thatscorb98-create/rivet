/**
 * Piece 81: the shared computer at the internet cafe.
 *
 * One machine, one robot at a time. A robot takes its own live question from a
 * real cause in its state, goes to the netcafe, waits if another robot is
 * sitting there, and reads one real public page through the same safe lookup
 * path the yard already uses. Every learning keeps the real URL, page title,
 * fetch time and excerpt; a failed or junk page is a plain miss with a reason.
 * Other robots learn by real tellings, at most two hops. No model call is made.
 */
import type {
  ComputerCause,
  ComputerChainLink,
  ComputerDisagreement,
  ComputerLearning,
  ComputerLearningOutcome,
  ComputerQuestion,
  ComputerSession,
  ComputerState,
  ComputerTell,
  CreatureState,
  Custom,
  CustomOccurrence,
  RobotEvent,
  SocietyRef,
} from '../../shared/types'
import { spotOf } from '../../shared/zoo'
import {
  cleanLookupQuery,
  lookupFetchPage,
  lookupFromHtml,
  lookupPlan,
  safeLookupUrl,
  webpageText,
  type LookupFetchResult,
} from '../../shared/lookup'
import { canonicalName, liveCircles, remember } from './ideas'
import { ensurePiece80, ensureBeliefs, liveCustoms } from './belief'

export const MAX_MACHINE_SESSIONS = 40
export const MAX_LEARNINGS = 40
export const MAX_TELLS = 60
export const MAX_DISAGREEMENTS = 20
export const MAX_SCREEN_HISTORY = 200
export const MAX_QUESTIONS = 40
export const MAX_TELL_HOPS = 2

const clean = (v: unknown, max = 220): string =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

const slug = (s: string): string =>
  clean(s, 80)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item'

const isoOf = (at: Date | string): string => {
  const d = at instanceof Date ? at : new Date(at)
  return Number.isFinite(d.getTime()) ? d.toISOString() : new Date().toISOString()
}
const dayOf = (state: CreatureState, at?: Date | string): number => {
  if (!at) return Number(state.day) || 0
  // when the state day is explicitly stepped by tests and simulation, trust it
  return Number(state.day) || 0
}

const emptyComputer = (): ComputerState => ({
  at: null,
  waiting: [],
  screen: null,
  questions: [],
  sessions: [],
  learnings: [],
  tells: [],
  disagreements: [],
  screenHistory: [],
  lastQuestionDay: {},
})

/** Piece 81 migration: schema version 5 with safe defaults. Never drops old fields. */
export function ensurePiece81(state: CreatureState, _now: Date = new Date()): boolean {
  let changed = false
  if (state.version !== 5) {
    state.version = 5
    changed = true
  }
  const raw = (state as unknown as { computer?: unknown }).computer
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    state.computer = emptyComputer()
    changed = true
  }
  const c = state.computer as ComputerState
  for (const key of ['questions', 'sessions', 'learnings', 'tells', 'disagreements', 'screenHistory', 'waiting'] as const) {
    const value = (c as unknown as Record<string, unknown>)[key]
    if (!Array.isArray(value)) {
      ;(c as unknown as Record<string, unknown>)[key] = []
      changed = true
    } else if (value.some((x) => !x || typeof x !== 'object')) {
      ;(c as unknown as Record<string, unknown>)[key] = value.filter((x) => x && typeof x === 'object')
      changed = true
    }
  }
  if (c.at !== null && c.at !== undefined && (typeof c.at !== 'object' || !c.at.name || !c.at.sessionId)) {
    c.at = null
    changed = true
  }
  if (c.at === undefined) {
    c.at = null
    changed = true
  }
  if (c.screen === undefined) {
    c.screen = null
    changed = true
  }
  if (!c.lastQuestionDay || typeof c.lastQuestionDay !== 'object') {
    c.lastQuestionDay = {}
    changed = true
  }
  for (const q of c.questions) {
    if (!q.id || !q.who || !q.cause || !q.cause.kind || !q.cause.ref) {
      // keep the record shape safe; no question is invented here
      if (q && !q.id) q.id = `question-${slug(q.who || 'robot')}-${Date.parse(q.at || '') || 0}`
    }
  }
  enforceComputerCaps(state)
  return changed
}

export function enforceComputerCaps(state: CreatureState): void {
  ensureCapsOnly(state)
}

function ensureCapsOnly(state: CreatureState): void {
  const c = state.computer
  if (!c) return
  if (c.questions.length > MAX_QUESTIONS) c.questions = c.questions.slice(-MAX_QUESTIONS)
  if (c.sessions.length > MAX_MACHINE_SESSIONS) c.sessions = c.sessions.slice(-MAX_MACHINE_SESSIONS)
  if (c.learnings.length > MAX_LEARNINGS) c.learnings = c.learnings.slice(-MAX_LEARNINGS)
  if (c.tells.length > MAX_TELLS) c.tells = c.tells.slice(-MAX_TELLS)
  if (c.disagreements.length > MAX_DISAGREEMENTS) c.disagreements = c.disagreements.slice(-MAX_DISAGREEMENTS)
  if (c.screenHistory.length > MAX_SCREEN_HISTORY) c.screenHistory = c.screenHistory.slice(-MAX_SCREEN_HISTORY)
}

function comp(state: CreatureState): ComputerState {
  if (!state.computer) state.computer = emptyComputer()
  return state.computer
}

function pushScreen(
  state: CreatureState,
  at: string,
  text: string,
  extra: { who?: string; sessionId?: string; url?: string; title?: string } = {},
): void {
  const c = comp(state)
  c.screenHistory.push({ at, text: clean(text, 260), ...extra })
  ensureCapsOnly(state)
}

function pushComputerEvent(
  state: CreatureState,
  title: string,
  who: string[],
  at: string,
  extra: { lines?: { who: string; text: string }[]; place?: string } = {},
): RobotEvent {
  const list = state.robotEvents ?? []
  const place = extra.place ?? 'netcafe'
  let label = 'internet cafe'
  try {
    label = spotOf(place as Parameters<typeof spotOf>[0]).label
  } catch {
    label = 'internet cafe'
  }
  let id = `computer-${Date.parse(at) || Date.now()}-${slug(who.join('-'))}`
  let n = 1
  while (list.some((e) => e && e.id === id)) id = `computer-${Date.parse(at) || Date.now()}-${slug(who.join('-'))}-${++n}`
  const event: RobotEvent = {
    id,
    at,
    kind: 'computer',
    who,
    place,
    placeLabel: label,
    title,
    ...(extra.lines?.length ? { lines: extra.lines } : {}),
  }
  state.robotEvents = [...list, event].slice(-80)
  return event
}

/* -------------------------------------------------------------- robots ---- */

export function robotNames(state: CreatureState): string[] {
  const names: string[] = []
  const add = (n?: string) => {
    const v = clean(n, 40)
    if (v && !names.includes(v)) names.push(v)
  }
  add(state.name || 'Rivet')
  for (const r of state.neighbours ?? []) add(r?.name)
  if (state.neighbour) add(state.neighbour.name)
  return names
}

export function robotPlace(state: CreatureState, nameRaw: string): string | null {
  const name = canonicalName(state, nameRaw)
  if (name === clean(state.name || 'Rivet', 40)) return String(state.place || '') || null
  const n = (state.neighbours ?? []).find((r) => r && r.name === name) ?? (state.neighbour && state.neighbour.name === name ? state.neighbour : null)
  return n ? String(n.place || '') || null : null
}

function moveRobotTo(state: CreatureState, nameRaw: string, placeKey: string, at: string): void {
  const name = canonicalName(state, nameRaw)
  const spot = spotOf(placeKey as Parameters<typeof spotOf>[0])
  if (name === clean(state.name || 'Rivet', 40)) {
    state.place = placeKey
    state.spot = { x: spot.x, z: spot.z }
    state.facing = spot.face
    state.activityAt = at
    return
  }
  const n = (state.neighbours ?? []).find((r) => r && r.name === name) ?? (state.neighbour && state.neighbour.name === name ? state.neighbour : null)
  if (!n) return
  n.place = placeKey
  n.spot = spot
  n.facing = spot.face
  n.activity = `walking to ${spot.label} to use the shared computer`
  n.activityAt = at
  n.lastAction = 'walk'
  n.lastMoveTo = placeKey
}

/* ------------------------------------------------------------ questions ---- */

const STOP = new Set([
  'the', 'and', 'for', 'with', 'what', 'why', 'how', 'does', 'are', 'from', 'into', 'that', 'this', 'about',
  'when', 'where', 'who', 'which', 'did', 'was', 'were', 'our', 'its', 'they', 'them', 'their', 'have',
  'has', 'had', 'not', 'but', 'you', 'your', 'can', 'could', 'would', 'should', 'there', 'here', 'then',
  'than', 'too', 'very', 'really', 'just', 'like', 'one', 'two', 'more', 'most', 'some', 'any', 'all',
])

export function contentWords(text: string): string[] {
  return Array.from(
    new Set(
      String(text ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !STOP.has(w)),
    ),
  )
}

const ownJournalLines = (state: CreatureState, name: string): { at: string; text: string }[] => {
  const out: { at: string; text: string }[] = []
  const main = clean(state.name || 'Rivet', 40)
  if (name === main) {
    for (const j of state.journal ?? []) {
      if (j && j.text && j.text.length > 0) out.push({ at: String(j.at || ''), text: clean(j.text, 300) })
    }
  }
  for (const j of state.journaling ?? []) {
    if (j && j.who === name && j.text) out.push({ at: String(j.at || ''), text: clean(j.text, 300) })
  }
  return out
}

const looksLikeQuestion = (text: string): boolean => /\?/.test(text) || /\b(wonder\w*|why|unanswered|not know|don'?t know|unsure|not sure|what if)\b/i.test(text)

type CauseCandidate = { words: string; query: string; cause: ComputerCause; refs: SocietyRef[]; score?: number }

function candidateFor(state: CreatureState, name: string, at: string): CauseCandidate | null {
  const day = dayOf(state, at)
  const main = clean(state.name || 'Rivet', 40)
  const isMain = name === main
  // 1. An unanswered thing in its own journal.
  const jlines = ownJournalLines(state, name)
    .filter((l) => l.at && looksLikeQuestion(l.text))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  for (const j of jlines) {
    const words = j.text.endsWith('?') ? j.text : `I wrote in my journal: "${j.text}" What does that mean?`
    const query = cleanLookupQuery(j.text) || j.text.slice(0, 100)
    return {
      words: clean(words, 220),
      query,
      cause: { kind: 'journal', ref: `journal:${j.at}`, at: j.at, day, text: j.text },
      refs: [{ source: 'journal', id: `journal:${j.at}`, at: j.at, day, text: j.text }],
    }
  }
  // 2. A belief someone disagreed with.
  const circles = (state.circles ?? []).filter((c) => c && c.status === 'live' && c.members.includes(name))
  for (const circle of circles) {
    for (const belief of (state.beliefs ?? []).filter((b) => b && b.circleId === circle.id)) {
      const dis = (belief.positions ?? []).find((p) => p && p.stance === 'disagree')
      if (!dis) continue
      const words = clean(`Why did ${dis.name} disagree with the belief "${belief.words}"?`, 220)
      const query = cleanLookupQuery(belief.customs?.[0] || belief.words) || belief.words.slice(0, 100)
      return {
        words,
        query,
        cause: { kind: 'belief-disagreement', ref: `${belief.id}:${dis.name}`, at: dis.at || belief.at, day: dis.day ?? belief.day, text: dis.why },
        refs: [
          { source: 'belief', id: belief.id, at: belief.at, day: belief.day, text: belief.words },
          { source: 'day', id: `day:${dis.day ?? day}`, at: dis.at || belief.at, day: dis.day ?? day, text: dis.why },
        ],
      }
    }
  }
  // 3. A doubt about a rule: a no vote, a broken rule, or a failed rule it voted on.
  for (const rule of (state.rules ?? []).filter((r) => r && typeof r === 'object')) {
    const vote = (rule.votes ?? []).find((v) => v && v.name === name)
    const broke = (rule.broken ?? []).some((b) => b && b.name === name)
    if (vote?.vote === 'no' || broke) {
      const words = broke
        ? clean(`Why did I break the rule "${rule.words}"?`, 220)
        : clean(`Is the rule "${rule.words}" right when I voted no: "${vote?.why || 'I was not sure'}"?`, 220)
      const query = cleanLookupQuery(rule.words) || rule.words.slice(0, 100)
      return {
        words,
        query,
        cause: { kind: 'rule-doubt', ref: rule.id, at: vote?.at || rule.at || at, day: rule.day ?? day, text: rule.words },
        refs: [{ source: 'rule', id: rule.id, at: rule.at || at, day: rule.day ?? day, text: rule.words, names: [name] }],
      }
    }
  }
  // 4. A live custom it does not understand: its own circle's, else any live one.
  const live = liveCustoms(state)
  const order = [...live].sort((a, b) => {
    const am = a.circleId && circles.some((c) => c.id === a.circleId) ? 1 : 0
    const bm = b.circleId && circles.some((c) => c.id === b.circleId) ? 1 : 0
    return bm - am || Number(b.count) - Number(a.count)
  })
  for (const custom of order) {
    const mine = circles.some((c) => c.id === custom.circleId)
    const lead = /^we\s+/i.test(custom.words) ? 'Why do ' : 'Why do we '
    const words = mine ? clean(`${lead}${custom.words}?`, 220) : clean(`Why does ${custom.circleName} do this: ${custom.words}?`, 220)
    const query = cleanLookupQuery(custom.words) || custom.words.slice(0, 100)
    return {
      words,
      query,
      cause: { kind: 'custom', ref: custom.id, at: custom.occurrences?.[custom.occurrences.length - 1]?.at || at, day: custom.lastDay ?? day, text: custom.words },
      refs: [
        { source: 'custom', id: custom.id, at: custom.occurrences?.[custom.occurrences.length - 1]?.at || at, day: custom.lastDay ?? day, text: custom.words, names: custom.members },
        ...(custom.refs ?? []).slice(-1),
      ],
    }
  }
  // 5. A wonder it already wrote.
  if (isMain) {
    const wonders = (state.wonders ?? [])
      .filter((w) => w && (w.question || w.what) && Date.parse(w.at || '') > 0)
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    for (const w of wonders) {
      const text = clean(w.question || w.what, 220)
      if (!text) continue
      const words = /\?$/.test(text) ? text : clean(`${text}?`, 220)
      const query = cleanLookupQuery(w.question || w.what) || clean(w.what, 100)
      return {
        words,
        query,
        cause: { kind: 'wonder', ref: w.id || `wonder:${w.at}`, at: w.at, day, text: clean(w.question || w.what, 220) },
        refs: [{ source: 'wonder', id: w.id || `wonder:${w.at}`, at: w.at, day, text: clean(w.question || w.what, 220) }],
      }
    }
  }
  return null
}

/**
 * The robot's real question of the day, from its own live state. A question is
 * chosen at most once per robot per day; calling again the same day returns
 * the same question. No cause means no question and no machine use.
 */
export function questionForRobot(state: CreatureState, nameRaw: string, now: Date = new Date()): ComputerQuestion | null {
  ensurePiece81(state, now)
  ensurePiece80(state, now)
  const c = comp(state)
  const name = canonicalName(state, nameRaw)
  const day = dayOf(state, now)
  const today = c.questions.find((q) => q && q.who === name && Number(q.day) === day)
  if (today) return today
  if (Number(c.lastQuestionDay?.[name]) === day) return null
  const iso = isoOf(now)
  const cand = candidateFor(state, name, iso)
  if (!cand) return null
  let id = `question-${Date.parse(iso) || Date.now()}-${slug(name)}`
  let n = 1
  while (c.questions.some((q) => q && q.id === id)) id = `question-${Date.parse(iso) || Date.now()}-${slug(name)}-${++n}`
  const q: ComputerQuestion = {
    id,
    who: name,
    at: iso,
    day,
    words: clean(cand.words, 240),
    query: clean(cand.query, 140),
    cause: cand.cause,
    refs: cand.refs,
  }
  c.questions.push(q)
  c.lastQuestionDay = { ...(c.lastQuestionDay ?? {}), [name]: day }
  ensureCapsOnly(state)
  return q
}

/* --------------------------------------------------------------- lookup ---- */

/** True when the page excerpt shares real content words with the question. */
export function outcomeFor(question: string, excerpt: string, title = ''): ComputerLearningOutcome {
  const qw = contentWords(question)
  const text = `${title} ${excerpt}`.toLowerCase()
  if (!qw.length) return 'unanswered'
  const hit = qw.filter((w) => text.includes(w)).length
  if (hit === 0) return 'unanswered'
  if (qw.length <= 1) return hit >= 1 && excerpt.length >= 40 ? 'answered' : 'partly'
  if (hit >= Math.min(qw.length, 2)) return 'answered'
  return 'partly'
}

export function learningWords(title: string, excerpt: string, outcome: ComputerLearningOutcome): string {
  const answer =
    outcome === 'answered'
      ? 'It answered my question.'
      : outcome === 'partly'
        ? 'It only partly answered my question.'
        : 'It did not answer my question.'
  return clean(`I read on "${clean(title, 120)}" that "${clean(excerpt, 200)}". ${answer}`, 400)
}

export type ComputerFetch = (url: string) => LookupFetchResult

export type ComputerOpts = {
  /** test hook: return recorded page text for a safe address, like the yard lookup */
  lookupText?: (url: string) => string | null
  /** test hook: full fetch result for a safe address */
  fetchPage?: ComputerFetch
  /** optional reason carried from a failed fetch */
  forceMiss?: string
  /** a circle, cult or rule that sends a robot to the machine */
  use?: { kind: 'circle' | 'cult' | 'rule'; id: string; words: string; members: string[] }
}

const defaultFetch: ComputerFetch = (url) => lookupFetchPage(url)

function fetchFor(opts: ComputerOpts): ComputerFetch {
  if (opts.fetchPage) return opts.fetchPage
  if (opts.lookupText) {
    return (url) => {
      const text = opts.lookupText!(url)
      return { text, status: text == null ? 0 : 200, bytes: text == null ? 0 : Buffer.byteLength(text, 'utf8') }
    }
  }
  return defaultFetch
}

/** Clear the finished occupant so one robot at a time can take the next turn. */
export function releaseComputer(state: CreatureState): void {
  const c = comp(state)
  if (!c.at) return
  const session = c.sessions.find((s) => s && s.id === c.at!.sessionId)
  if (!session || session.status !== 'active') {
    c.at = null
  }
}

/**
 * One robot takes a turn at the shared computer. It must already be at the
 * netcafe. If another robot sits there, this robot is recorded as waiting with
 * the time and does not touch the screen or fetch anything.
 */
export function takeComputerTurn(
  state: CreatureState,
  nameRaw: string,
  now: Date = new Date(),
  opts: ComputerOpts & { question?: ComputerQuestion; place?: string } = {},
): { status: 'done' | 'miss' | 'waiting' | 'no-question' | 'not-here' | 'busy'; session?: ComputerSession; question?: ComputerQuestion; waiting?: boolean } {
  ensurePiece81(state, now)
  ensurePiece80(state, now)
  const c = comp(state)
  const name = canonicalName(state, nameRaw)
  const iso = isoOf(now)
  const day = dayOf(state, now)
  const place = opts.place ?? robotPlace(state, name)
  if (place !== 'netcafe') return { status: 'not-here' }

  const q = opts.question ?? questionForRobot(state, name, now)
  if (!q) return { status: 'no-question' }

  // Piece 81: only one robot may sit at the computer at once.
  if (c.at && c.at.name !== name) {
    const existing = c.waiting.find((w) => w && w.name === name)
    if (existing) {
      if (!existing.questionId) existing.questionId = q.id
    } else {
      c.waiting.push({ name, since: iso, questionId: q.id })
    }
    // keep the waiting time on the session record once the waiter gets a turn
    pushScreen(state, iso, `${name} is waiting for the computer since ${iso}.`, { who: name, title: c.at.name })
    return { status: 'waiting', question: q, waiting: true }
  }
  // If this robot is already sitting at it, do not start a second turn.
  if (c.at && c.at.name === name) {
    const existing = c.sessions.find((s) => s && s.id === c.at!.sessionId)
    if (existing && existing.status === 'active') return { status: 'busy', question: q, session: existing }
    releaseComputer(state)
  }

  const waitIndex = c.waiting.findIndex((w) => w && w.name === name)
  const waitedSince = waitIndex >= 0 ? c.waiting[waitIndex].since : undefined
  if (waitIndex >= 0) c.waiting.splice(waitIndex, 1)

  let sid = `session-${Date.parse(iso) || Date.now()}-${slug(name)}`
  let n = 1
  while (c.sessions.some((s) => s && s.id === sid)) sid = `session-${Date.parse(iso) || Date.now()}-${slug(name)}-${++n}`
  const session: ComputerSession = {
    id: sid,
    robot: name,
    startedAt: iso,
    day,
    status: 'active',
    questionId: q.id,
    question: q.words,
    cause: q.cause,
    ...(waitedSince ? { waitedSince } : {}),
    ...(opts.use ? { use: opts.use } : {}),
    refs: [
      { source: 'session', id: sid, at: iso, day, text: q.words, names: [name] },
      { source: 'question', id: q.id, at: q.at, day: q.day, text: q.words },
      ...q.refs,
    ],
  }
  c.sessions.push(session)
  c.at = { name, since: iso, sessionId: sid, screen: q.words }
  c.screen = { questionId: q.id, who: name, at: iso, text: q.words, tone: 'question' }
  pushScreen(state, iso, `${name} sat down and asked: "${q.words}"`, { who: name, sessionId: sid })
  if (waitedSince) pushScreen(state, iso, `${name} stopped waiting after ${Math.max(0, Date.parse(iso) - Date.parse(waitedSince))} ms and took the turn.`, { who: name, sessionId: sid })

  // A real lookup through the same safe allowlist path as the yard lookups.
  const plan = lookupPlan(q.query || q.words)
  const safe = plan ? safeLookupUrl(plan.url) : null
  if (!plan || !safe) {
    finishMiss(state, session, q, iso, { url: plan?.url || '', title: plan?.topic || q.words, fetchedAt: iso }, 'I did not have a clear thing to look up on the computer.')
    return { status: 'miss', session, question: q }
  }
  c.screen = { questionId: q.id, who: name, at: iso, url: safe, title: plan.topic, text: `opening ${safe}`, tone: 'fetch' }
  c.at.screen = `opening ${safe}`
  const got = opts.forceMiss ? { text: null, status: null, bytes: 0 } : fetchFor(opts)(safe)
  const status = got.status ?? null
  const bytes = got.bytes ?? 0
  if (opts.forceMiss || got.text == null || !String(got.text).trim() || (status !== null && status >= 400)) {
    const reason =
      opts.forceMiss ||
      (status !== null && status >= 400
        ? `the page answered with HTTP ${status}`
        : status === null || status === 0
          ? 'the fetch failed or timed out'
          : 'the page returned nothing')
    finishMiss(state, session, q, iso, { url: safe, title: plan.topic, fetchedAt: iso, httpStatus: status, bytes }, reason)
    return { status: 'miss', session, question: q }
  }

  // Parse only real page text through the existing lookup parser.
  const rec = lookupFromHtml({
    at: iso,
    text: q.query || q.words,
    html: got.text,
    finalUrl: safe,
    question: q.words,
  })
  let usedLines = rec.lines ?? []
  let usedTitle = rec.title || plan.topic
  let usedUrl = rec.url || safe
  if (rec.fallback || !usedLines.length) {
    // The existing lookup parser only keeps pages that fit. A real readable
    // page that does not fit is still a real page: keep its real title and
    // excerpt and mark it unanswered. A junk page with no lines is a miss.
    const pageText = webpageText(got.text)
    if (pageText.lines.length) {
      usedLines = pageText.lines
      usedTitle = pageText.title || plan.topic
      usedUrl = safe
    } else {
      const why = clean(rec.learned || '', 200)
        .replace(/^I tried to look up .*? on the computer, but /i, '')
        .replace(/\. I did not make up an answer\.?$/i, '')
      const reason = why || 'the page had no readable lines'
      finishMiss(state, session, q, iso, { url: rec.url || safe, title: rec.title || plan.topic, fetchedAt: iso, httpStatus: status, bytes }, reason)
      return { status: 'miss', session, question: q }
    }
  }

  const title = clean(usedTitle || plan.topic, 140)
  const titleKey = title.toLowerCase().replace(/\s*-\s*wikipedia.*$/i, '').trim()
  const excerptLine =
    usedLines.find((line) => {
      const low = line.toLowerCase()
      return line.length >= 28 && low !== title.toLowerCase() && !(titleKey && low.startsWith(`${titleKey} - wikipedia`))
    }) || usedLines[0]
  const excerpt = clean(excerptLine, 240)
  const url = usedUrl
  const outcome = outcomeFor(q.words, excerpt, title)
  const words = learningWords(title, excerpt, outcome)
  let lid = `learning-${sid}`
  let ln = 1
  while (c.learnings.some((l) => l && l.id === lid)) lid = `learning-${sid}-${++ln}`
  const learning: ComputerLearning = {
    id: lid,
    robot: name,
    at: iso,
    day,
    sessionId: sid,
    questionId: q.id,
    question: q.words,
    words,
    excerpt,
    url,
    title,
    fetchedAt: iso,
    httpStatus: status,
    outcome,
    refs: [
      { source: 'learning', id: lid, at: iso, day, text: words, names: [name] },
      { source: 'page', id: url, at: iso, day, text: title, names: [name] },
      { source: 'question', id: q.id, at: q.at, day: q.day, text: q.words },
      ...q.refs,
      ...(opts.use ? [{ source: 'computer' as const, id: opts.use.id, at: iso, day, text: opts.use.words, names: opts.use.members }] : []),
    ],
  }
  c.learnings.push(learning)
  session.status = 'done'
  session.endedAt = iso
  session.outcome = outcome
  session.learningId = lid
  session.page = { url, title, fetchedAt: iso, httpStatus: status, bytes, excerpt, lines: usedLines }
  c.screen = { questionId: q.id, who: name, at: iso, url, title, text: words, tone: 'learning' }
  if (c.at && c.at.sessionId === sid) c.at = { ...c.at, screen: words }
  pushScreen(state, iso, `${name} read "${title}" (${url}): ${words}`, { who: name, sessionId: sid, url, title })
  pushComputerEvent(state, `${name} asked "${q.words}" at the shared computer and read "${title}"`, [name], iso, {
    lines: [{ who: name, text: words }],
  })
  remember(state, name, iso, words)
  ensureCapsOnly(state)
  return { status: 'done', session, question: q }
}

function finishMiss(
  state: CreatureState,
  session: ComputerSession,
  q: ComputerQuestion,
  iso: string,
  page: { url: string; title: string; fetchedAt: string; httpStatus?: number | null; bytes?: number },
  reason: string,
): void {
  const c = comp(state)
  const cleanReason = clean(reason, 200) || 'the page gave nothing useful to read'
  session.status = 'miss'
  session.endedAt = iso
  session.outcome = 'miss'
  session.page = { ...page, missReason: cleanReason }
  const text = `I tried to look up "${q.query || q.words}" on the computer, but I found nothing useful to read (${cleanReason}). I did not make up an answer.`
  c.screen = { questionId: q.id, who: session.robot, at: iso, ...(page.url ? { url: page.url } : {}), ...(page.title ? { title: page.title } : {}), text, tone: 'miss' }
  if (c.at && c.at.sessionId === session.id) c.at = { ...c.at, screen: text }
  pushScreen(state, iso, `${session.robot} got a miss: ${text}`, { who: session.robot, sessionId: session.id, ...(page.url ? { url: page.url } : {}), ...(page.title ? { title: page.title } : {}) })
  pushComputerEvent(state, `${session.robot} found nothing useful for "${q.words}" on the shared computer`, [session.robot], iso, {
    lines: [{ who: session.robot, text }],
  })
  remember(state, session.robot, iso, text)
  ensureCapsOnly(state)
}

/* -------------------------------------------------------------- tellings ---- */

export function knownRoots(state: CreatureState): Map<string, Set<string>> {
  const c = comp(state)
  const out = new Map<string, Set<string>>()
  const add = (root: string, name: string) => {
    if (!out.has(root)) out.set(root, new Set())
    out.get(root)!.add(name)
  }
  for (const l of c.learnings) {
    if (l && l.id) add(l.id, l.robot)
  }
  for (const t of c.tells) {
    if (!t || !t.rootLearningId) continue
    add(t.rootLearningId, t.from)
    add(t.rootLearningId, t.to)
  }
  return out
}

/** A telling chain from the origin robot to this one, at most 2 hops. */
export function tellChainTo(state: CreatureState, learningId: string, name: string): { root: string; hop: number; chain: ComputerChainLink[]; lastFrom?: string } | null {
  ensurePiece81(state)
  const c = comp(state)
  const learning = c.learnings.find((l) => l && l.id === learningId)
  if (!learning) return null
  const root = learning.id
  if (learning.robot === name) return { root, hop: 0, chain: [] }
  const incoming = c.tells.filter((t) => t && t.rootLearningId === root)
  // find a chain ending at name
  const walk = (target: string, seen: Set<string>): ComputerChainLink[] | null => {
    for (const t of incoming) {
      if (!t || t.to !== target) continue
      if (seen.has(t.id)) continue
      const next = new Set(seen)
      next.add(t.id)
      const chain: ComputerChainLink = {
        hop: t.hop,
        from: t.from,
        to: t.to,
        at: t.at,
        day: t.day,
        pageUrl: t.url,
        pageTitle: t.title,
        tellId: t.id,
      }
      const before = walk(t.from, next)
      if (before) return [...before, chain]
      if (t.from === learning.robot) return [chain]
    }
    return null
  }
  const chain = walk(name, new Set())
  if (!chain) return null
  if (chain.length > MAX_TELL_HOPS) return null
  return { root, hop: chain.length, chain, lastFrom: chain[chain.length - 1]?.from }
}

/** True when a robot has learned a root fact directly or through a real telling. */
export function robotKnows(state: CreatureState, name: string, learningOrTellId: string): boolean {
  const roots = knownRoots(state)
  const c = comp(state)
  const tell = c.tells.find((t) => t && t.id === learningOrTellId)
  const root = tell?.rootLearningId ?? learningOrTellId
  const set = roots.get(root)
  return Boolean(set && set.has(name))
}

/**
 * One robot tells another what it learned, in its own words. Both must be at
 * the same place or at a meeting. The listener can pass it on once more, so a
 * chain is at most 2 hops; the whole chain is stored with the telling.
 */
export function tellLearning(
  state: CreatureState,
  fromRaw: string,
  toRaw: string,
  learningOrTellId: string,
  now: Date = new Date(),
  opts: { atMeeting?: boolean; place?: string; why?: string } = {},
): ComputerTell | null {
  ensurePiece81(state, now)
  const c = comp(state)
  const from = canonicalName(state, fromRaw)
  const to = canonicalName(state, toRaw)
  if (!from || !to || from === to) return null
  const learning = c.learnings.find((l) => l && l.id === learningOrTellId)
  const tellSource = c.tells.find((t) => t && t.id === learningOrTellId)
  const root = learning ?? c.learnings.find((l) => l && l.id === tellSource?.rootLearningId)
  if (!root) return null
  // Must be at the same real place or at a real meeting.
  const pf = opts.place ?? robotPlace(state, from)
  const pt = opts.place ?? robotPlace(state, to)
  const samePlace = Boolean(pf && pt && pf === pt)
  if (!samePlace && !opts.atMeeting) return null
  // Who is telling: the origin, or a listener who has the fact and can pass it once.
  let chainPrev: ComputerChainLink[] = []
  let hop = 1
  if (root.robot !== from) {
    const incoming = tellChainTo(state, root.id, from)
    if (!incoming || incoming.hop < 1) return null
    hop = incoming.hop + 1
    if (hop > MAX_TELL_HOPS) return null
    chainPrev = incoming.chain
  }
  // Do not tell someone who already knows the fact, and never tell it back to the origin.
  if (to === root.robot || robotKnows(state, to, root.id)) return null
  const iso = isoOf(now)
  const day = dayOf(state, now)
  let id = `tell-${Date.parse(iso) || Date.now()}-${slug(from)}-${slug(to)}`
  let n = 1
  while (c.tells.some((t) => t && t.id === id)) id = `tell-${Date.parse(iso) || Date.now()}-${slug(from)}-${slug(to)}-${++n}`
  const link: ComputerChainLink = {
    hop,
    from,
    to,
    at: iso,
    day,
    pageUrl: root.url,
    pageTitle: root.title,
    tellId: id,
  }
  const chain = [...chainPrev, link]
  const words =
    hop === 1
      ? clean(`I told ${to} what I read on "${root.title}": "${root.excerpt}". ${opts.why ? clean(opts.why, 120) : root.outcome === 'partly' ? 'It only partly answered my question.' : root.outcome === 'unanswered' ? 'It did not answer my question.' : 'It answered my question.'}`, 400)
      : clean(`I passed on to ${to} what ${chainPrev[chainPrev.length - 1]?.from || 'another robot'} told me from "${root.title}": "${root.excerpt}".`, 400)
  const tell: ComputerTell = {
    id,
    at: iso,
    day,
    from,
    to,
    hop,
    learningId: learning ? root.id : tellSource!.id,
    rootLearningId: root.id,
    originRobot: root.robot,
    sessionId: root.sessionId,
    questionId: root.questionId,
    words,
    excerpt: root.excerpt,
    url: root.url,
    title: root.title,
    chain,
    refs: [
      { source: 'tell', id, at: iso, day, text: words, names: [from, to] },
      { source: 'learning', id: root.id, at: root.at, day: root.day, text: root.words, names: [root.robot] },
      { source: 'page', id: root.url, at: root.at, day: root.day, text: root.title },
      ...chainPrev.map((x) => ({ source: 'tell' as const, id: x.tellId, at: x.at, day: x.day, text: x.pageTitle, names: [x.from, x.to] })),
    ],
  }
  c.tells.push(tell)
  pushScreen(state, iso, `${from} told ${to} what it read on "${root.title}": "${root.excerpt}" (hop ${hop}).`, { who: from, url: root.url, title: root.title })
  pushComputerEvent(state, `${from} told ${to} what it read on "${root.title}" (hop ${hop})`, [from, to], iso, {
    lines: [{ who: from, text: words }],
  })
  remember(state, from, iso, words)
  remember(state, to, iso, `${from} told me what it read on "${root.title}": "${root.excerpt}".`)
  ensureCapsOnly(state)
  return tell
}

/** Pass one fact between robots who meet in the yard. */
export function exchangeComputerAtMeeting(state: CreatureState, names: string[], now: Date = new Date()): ComputerTell[] {
  ensurePiece81(state, now)
  const c = comp(state)
  const out: ComputerTell[] = []
  if (!names || names.length < 2) return out
  const roots = Array.from(knownRoots(state).keys())
  for (const id of names) {
    for (const root of roots) {
      if (!robotKnows(state, id, root)) continue
      const learning = c.learnings.find((l) => l && l.id === root)
      if (!learning) continue
      for (const to of names) {
        if (to === id || robotKnows(state, to, root)) continue
        const t = tellLearning(state, id, to, root, now, { atMeeting: true })
        if (t) {
          out.push(t)
          break
        }
      }
    }
  }
  return out
}

/* ---------------------------------------------------------- disagreements ---- */

const OPPOSITES: [RegExp, RegExp][] = [
  [/\bnot\b|\bnever\b|\bno\b|\bisn't\b|\bdoesn't\b|\bdon't\b|\bcannot\b|\bcan't\b/i, /\bis\b|\bare\b|\bdoes\b|\bcan\b/i],
  [/\bmore\b/i, /\bless\b/i],
  [/\bincrease[sd]?\b/i, /\bdecrease[sd]?\b/i],
  [/\balways\b/i, /\bnever\b/i],
  [/\bwet\b/i, /\bdry\b/i],
  [/\bhot\b/i, /\bcold\b/i],
  [/\bsafe\b/i, /\bdangerous\b/i],
  [/\balive\b/i, /\bdead\b/i],
]

function sideText(side: { title: string; excerpt: string }): string {
  return `${side.title} ${side.excerpt}`
}

/** True when two real pages from different addresses disagree in plain words. */
export function pagesDisagree(
  a: { question?: string; title: string; excerpt: string; url: string },
  b: { question?: string; title: string; excerpt: string; url: string },
): boolean {
  if (!a || !b) return false
  if (a.url && b.url && a.url === b.url) return false
  const qa = contentWords(a.question || '')
  const qb = contentWords(b.question || '')
  const sharedQ = qa.filter((w) => qb.includes(w))
  const ta = sideText(a).toLowerCase()
  const tb = sideText(b).toLowerCase()
  const sharedText = contentWords(sideText(a)).filter((w) => contentWords(sideText(b)).includes(w))
  if (sharedQ.length < 1 && sharedText.length < 2) return false
  // numbers that differ for the same thing
  const na = (sideText(a).match(/\b\d+(?:\.\d+)?\b/g) ?? []).join(',')
  const nb = (sideText(b).match(/\b\d+(?:\.\d+)?\b/g) ?? []).join(',')
  if (na && nb && na !== nb) return true
  // one page says no and the other does not, about shared words
  const neg = /\b(?:not|never|no|isn't|doesn't|don't|cannot|can't)\b/i
  if (neg.test(ta) !== neg.test(tb) && (sharedText.length >= 1 || sharedQ.length >= 1)) return true
  for (const [reA, reB] of OPPOSITES) {
    const aA = reA.test(ta)
    const aB = reB.test(ta)
    const bA = reA.test(tb)
    const bB = reB.test(tb)
    if ((aA && bB && !aB && !bA) || (aB && bA && !aA && !bB)) return true
  }
  return false
}

export function findDisagreements(state: CreatureState, now: Date = new Date()): ComputerDisagreement[] {
  ensurePiece81(state, now)
  ensureBeliefs(state, now)
  const c = comp(state)
  const out: ComputerDisagreement[] = []
  const recent = c.learnings.slice(-20)
  for (let i = 0; i < recent.length; i++) {
    for (let j = i + 1; j < recent.length; j++) {
      const a = recent[i]
      const b = recent[j]
      if (!a || !b || a.robot === b.robot || a.url === b.url) continue
      if (!pagesDisagree({ question: a.question, title: a.title, excerpt: a.excerpt, url: a.url }, { question: b.question, title: b.title, excerpt: b.excerpt, url: b.url })) continue
      const pair = [a.id, b.id].sort().join('|')
      if (c.disagreements.some((d) => d && [d.a.learningId, d.b.learningId].sort().join('|') === pair)) continue
      const d = recordDisagreement(state, a.id, b.id, now)
      if (d) out.push(d)
    }
  }
  return out
}

/** Record two different pages that disagree. No winner is picked. */
export function recordDisagreement(state: CreatureState, learningAId: string, learningBId: string, now: Date = new Date()): ComputerDisagreement | null {
  ensurePiece81(state, now)
  const c = comp(state)
  const a = c.learnings.find((l) => l && l.id === learningAId)
  const b = c.learnings.find((l) => l && l.id === learningBId)
  if (!a || !b || a.id === b.id || a.url === b.url) return null
  const pair = [a.id, b.id].sort().join('|')
  const existing = c.disagreements.find((d) => d && [d.a.learningId, d.b.learningId].sort().join('|') === pair)
  if (existing) return existing
  const iso = isoOf(now)
  const day = dayOf(state, now)
  const shared = contentWords(a.question).filter((w) => contentWords(b.question).includes(w))
  const topic = shared.slice(0, 4).join(' ') || a.title || b.title || 'what the pages say'
  let id = `disagree-${Date.parse(iso) || Date.now()}-${slug(a.robot)}-${slug(b.robot)}`
  let n = 1
  while (c.disagreements.some((d) => d && d.id === id)) id = `disagree-${Date.parse(iso) || Date.now()}-${slug(a.robot)}-${slug(b.robot)}-${++n}`
  const d: ComputerDisagreement = {
    id,
    at: iso,
    day,
    topic: clean(topic, 140),
    a: { robot: a.robot, learningId: a.id, words: a.words, excerpt: a.excerpt, url: a.url, title: a.title, at: a.at },
    b: { robot: b.robot, learningId: b.id, words: b.words, excerpt: b.excerpt, url: b.url, title: b.title, at: b.at },
    holds: [],
    refs: [
      { source: 'disagreement', id, at: iso, day, text: topic, names: [a.robot, b.robot] },
      { source: 'learning', id: a.id, at: a.at, day: a.day, text: a.words, names: [a.robot] },
      { source: 'page', id: a.url, at: a.at, day: a.day, text: a.title },
      { source: 'learning', id: b.id, at: b.at, day: b.day, text: b.words, names: [b.robot] },
      { source: 'page', id: b.url, at: b.at, day: b.day, text: b.title },
    ],
  }
  c.disagreements.push(d)
  pushScreen(state, iso, `Two pages disagree: ${a.robot} read "${a.title}" and ${b.robot} read "${b.title}". Neither page wins yet.`, { who: a.robot })
  pushComputerEvent(state, `${a.robot} and ${b.robot} found two pages that disagree: "${a.title}" and "${b.title}"`, [a.robot, b.robot], iso, {
    lines: [
      { who: a.robot, text: a.words },
      { who: b.robot, text: b.words },
    ],
  })
  ensureCapsOnly(state)
  return d
}

/** A robot says which page it holds, in its own words with a reason. No winner is chosen by the yard. */
export function holdDisagreement(
  state: CreatureState,
  disagreementId: string,
  nameRaw: string,
  holds: 'a' | 'b' | 'neither' | 'both',
  whyRaw: string,
  now: Date = new Date(),
): ComputerDisagreement | null {
  ensurePiece81(state, now)
  const c = comp(state)
  const d = c.disagreements.find((x) => x && x.id === disagreementId)
  if (!d) return null
  const name = canonicalName(state, nameRaw)
  const why = clean(whyRaw, 220)
  if (!name || !why) return null
  const iso = isoOf(now)
  const entry = { name, holds, why, at: iso }
  d.holds = [...d.holds.filter((h) => h && h.name !== name), entry]
  const line = `${name} holds ${holds === 'a' ? `what "${d.a.title}" says` : holds === 'b' ? `what "${d.b.title}" says` : holds === 'both' ? 'both pages' : 'neither page'}: "${why}".`
  pushScreen(state, iso, line, { who: name })
  pushComputerEvent(state, line, [name], iso, { lines: [{ who: name, text: line }] })
  remember(state, name, iso, line)
  return d
}

/* ----------------------------------------------------- society feeding ---- */

function rootKnowers(state: CreatureState, rootId: string): { names: string[]; tellIds: string[] } {
  const c = comp(state)
  const learning = c.learnings.find((l) => l && l.id === rootId)
  const names: string[] = []
  const tellIds: string[] = []
  if (learning) {
    if (!names.includes(learning.robot)) names.push(learning.robot)
  }
  for (const t of c.tells) {
    if (!t || t.rootLearningId !== rootId) continue
    tellIds.push(t.id)
    for (const n of [t.from, t.to]) if (n && !names.includes(n)) names.push(n)
  }
  return { names, tellIds }
}

/**
 * Piece 80 rules for a computer fact: when telling chains carry one page to two
 * or more robots in a live circle on two or more days, it becomes a live custom
 * with the chain as evidence, and feeds the circle's belief.
 */
export function feedSocietyFromComputer(state: CreatureState, now: Date = new Date()): Custom[] {
  ensurePiece81(state, now)
  ensurePiece80(state, now)
  const c = comp(state)
  const out: Custom[] = []
  const day = dayOf(state, now)
  for (const learning of c.learnings.slice(-20)) {
    if (!learning || learning.outcome === 'unanswered') continue
    const { names, tellIds } = rootKnowers(state, learning.id)
    if (names.length < 2 || tellIds.length < 1) continue
    const tells = c.tells.filter((t) => t && t.rootLearningId === learning.id)
    for (const circle of liveCircles(state)) {
      const members = new Set(circle.members)
      const circleKnowers = names.filter((n) => members.has(n))
      if (circleKnowers.length < 2) continue
      const occurrences: CustomOccurrence[] = []
      const rootRefs: SocietyRef[] = []
      const rootDay = learning.day
      const rootNames = [learning.robot]
      occurrences.push({
        at: learning.at,
        day: rootDay,
        names: rootNames,
        source: 'computer',
        sourceId: learning.sessionId,
        text: `read "${learning.title}": "${learning.excerpt}"`,
      })
      rootRefs.push({ source: 'learning', id: learning.id, at: learning.at, day: learning.day, text: learning.words, names: [learning.robot] })
      rootRefs.push({ source: 'page', id: learning.url, at: learning.at, day: learning.day, text: learning.title })
      for (const t of tells) {
        occurrences.push({
          at: t.at,
          day: t.day,
          names: [t.from, t.to],
          source: 'tell',
          sourceId: t.id,
          text: `told from "${t.title}": "${t.excerpt}"`,
        })
        rootRefs.push({ source: 'tell', id: t.id, at: t.at, day: t.day, text: t.words, names: [t.from, t.to] })
      }
      const days = Array.from(new Set(occurrences.map((o) => o.day).filter((n) => Number.isFinite(n)))).sort((a, b) => a - b)
      if (days.length < 2) continue
      const memberNames = Array.from(new Set(occurrences.flatMap((o) => o.names).filter((n) => members.has(n))))
      if (memberNames.length < 2) continue
      const cid = `custom-${circle.id}-computer-${slug(learning.id)}`
      let custom = (state.customs ?? []).find((x) => x && x.id === cid)
      if (custom && custom.status !== 'live') continue
      // Keep one live computer custom per circle so old piece 80 customs stay.
      if (!custom && (state.customs ?? []).some((x) => x && x.status === 'live' && x.circleId === circle.id && /-computer-/.test(x.id))) continue
      const words = clean(`we look things up at the cafe computer and tell each other that "${learning.excerpt}"`, 180)
      if (!custom) {
        custom = {
          id: cid,
          circleId: circle.id,
          circleName: circle.name,
          words,
          place: 'netcafe',
          placeLabel: 'internet cafe',
          category: 'netcafe',
          kindKey: `computer:${learning.id}`,
          members: memberNames,
          memberCount: memberNames.length,
          firstDay: days[0],
          lastDay: days[days.length - 1],
          count: occurrences.length,
          days,
          status: 'live',
          createdDay: day,
          occurrences: [],
          refs: [],
        }
        state.customs = [...(state.customs ?? []), custom].slice(-20)
      }
      for (const occ of occurrences) {
        if (!custom.occurrences.some((x) => x.sourceId === occ.sourceId && x.day === occ.day)) custom.occurrences.push(occ)
      }
      custom.days = days
      custom.firstDay = days[0]
      custom.lastDay = days[days.length - 1]
      custom.count = custom.occurrences.length
      custom.members = Array.from(new Set([...custom.members, ...memberNames]))
      custom.memberCount = custom.members.length
      custom.refs = [...rootRefs, ...(custom.refs ?? []).filter((r) => r.source === 'custom' || r.source === 'day')].slice(-20)
      out.push(custom)

      // Feed the circle's belief with the chain as evidence.
      let belief = (state.beliefs ?? []).find((b) => b && b.circleId === circle.id && b.status === 'live')
      if (belief) {
        if (!belief.customIds.includes(custom.id) && belief.customIds.length < 4) {
          belief.customIds.push(custom.id)
          belief.customs.push(custom.words)
          belief.words = `We hold it true that ${belief.customs.map((w) => `"${w}"`).join(', ')}.`.replace(/, "([^"]*)"\.$/, ' and "$1".')
          belief.refs = [...belief.refs, ...rootRefs.slice(-4)]
        } else {
          belief.refs = [...belief.refs, ...rootRefs.slice(-4)]
        }
      } else {
        // Existing piece 80 rules make a belief only from two or more live customs.
        ensureBeliefs(state, now)
      }
    }
  }
  return out
}

/* ---------------------------------------------------- circle, cult, rule ---- */

function usedGroupToday(state: CreatureState, kind: 'circle' | 'cult' | 'rule', id: string): boolean {
  const c = comp(state)
  const day = dayOf(state)
  return c.sessions.some((s) => s && s.use && s.use.kind === kind && s.use.id === id && Number(s.day) === day)
}

/**
 * A live circle or cult uses the machine together for one question, or a passed
 * rule sends a robot to settle something. Recorded like any other session, with
 * the group named and its members kept.
 */
export function useMachineForGroup(
  state: CreatureState,
  kind: 'circle' | 'cult' | 'rule',
  id: string,
  now: Date = new Date(),
  opts: ComputerOpts = {},
): { session?: ComputerSession; question?: ComputerQuestion; status?: string; skipped?: string } {
  ensurePiece81(state, now)
  ensurePiece80(state, now)
  if (usedGroupToday(state, kind, id)) return { skipped: 'already used the machine today' }
  const iso = isoOf(now)
  let words = ''
  let members: string[] = []
  let circleId = ''
  if (kind === 'rule') {
    const rule = (state.rules ?? []).find((r) => r && r.id === id)
    if (!rule || rule.status !== 'passed') return { skipped: 'no passed rule' }
    words = clean(rule.words, 180)
    members = [rule.by, ...(rule.votes ?? []).filter((v) => v && v.vote === 'yes').map((v) => v.name)].filter(Boolean)
  } else if (kind === 'cult') {
    const cult = (state.cults ?? []).find((c) => c && c.id === id && c.status === 'live')
    if (!cult) return { skipped: 'no live cult' }
    circleId = cult.circleId
    words = clean(cult.name, 120)
    members = [...cult.members]
  } else {
    const circle = (state.circles ?? []).find((c) => c && c.id === id && c.status === 'live')
    if (!circle) return { skipped: 'no live circle' }
    circleId = circle.id
    words = clean(circle.name, 120)
    members = [...circle.members]
  }
  members = Array.from(new Set(members.map((n) => canonicalName(state, n)).filter(Boolean)))
  if (!members.length) return { skipped: 'no members' }
  // Choose the first member who is not busy if the caller says so.
  const free = members.find((n) => !(opts as { isBusy?: (n: string) => boolean }).isBusy?.(n)) ?? members[0]
  moveRobotTo(state, free, 'netcafe', iso)
  // A group question comes from its own live custom, belief, or rule words.
  const cause: ComputerCause = {
    kind: kind === 'rule' ? 'rule-doubt' : 'custom',
    ref: id,
    at: iso,
    day: dayOf(state, now),
    text: words,
  }
  let query = words
  const groupCustom = circleId ? liveCustoms(state).find((x) => x && x.circleId === circleId) : undefined
  if (groupCustom) query = groupCustom.words
  const question: ComputerQuestion = {
    id: `question-${Date.parse(iso) || Date.now()}-${slug(kind)}-${slug(id)}`,
    who: free,
    at: iso,
    day: dayOf(state, now),
    words:
      kind === 'rule'
        ? clean(`The rule "${words}" was passed. Is it right?`, 240)
        : kind === 'cult'
          ? clean(`Our cult ${words} reads the computer together. What do we hold true?`, 240)
          : clean(`Our circle ${words} reads the computer together. What do we hold true?`, 240),
    query: cleanLookupQuery(query) || clean(words, 140),
    cause,
    refs: [
      { source: 'computer', id, at: iso, day: dayOf(state, now), text: words, names: members },
      ...(groupCustom ? [{ source: 'custom' as const, id: groupCustom.id, at: iso, day: groupCustom.lastDay, text: groupCustom.words }] : []),
    ],
  }
  // The group's question lives on the session and screen, not in the robot's
  // own once-a-day question slot.
  const turn = takeComputerTurn(state, free, now, {
    ...opts,
    place: 'netcafe',
    question,
    use: { kind, id, words, members },
  })
  return { session: turn.session, question, status: turn.status }
}

/* --------------------------------------------------------------- block ---- */

export type ComputerBlockResult = {
  acts: { act: 'computer'; event: RobotEvent }[]
  sessions: ComputerSession[]
}

/**
 * One piece 81 block inside the yard's robot block: release last turn, let
 * robots at the netcafe take turns in order with real waiting, pass learnings
 * on at the same place, record disagreements, and let a circle, cult or passed
 * rule use the machine once a day.
 */
export function runComputerBlock(
  state: CreatureState,
  now: Date = new Date(),
  opts: ComputerOpts & {
    isBusy?: (name: string) => boolean
    onAct?: (name: string) => void
    autoGroupUse?: boolean
  } = {},
): ComputerBlockResult {
  ensurePiece81(state, now)
  ensurePiece80(state, now)
  const c = comp(state)
  releaseComputer(state)
  const before = (state.robotEvents ?? []).length
  const sessions: ComputerSession[] = []
  const busy = (name: string) => Boolean(opts.isBusy?.(name))
  const mark = (name: string) => opts.onAct?.(name)
  const names = robotNames(state)
  const isoNow = isoOf(now)
  const dayNow = dayOf(state, now)
  // A robot with a real question goes to the internet cafe. It can only use the
  // computer by being there, so move it there first and keep the walk real.
  let cafeNow = names.filter((n) => robotPlace(state, n) === 'netcafe')
  if (cafeNow.length < 2) {
    for (const name of names) {
      if (cafeNow.includes(name) || busy(name)) continue
      if (c.sessions.some((s) => s && s.robot === name && Number(s.day) === dayNow)) continue
      const q = questionForRobot(state, name, now)
      if (!q) continue
      moveRobotTo(state, name, 'netcafe', isoNow)
      pushComputerEvent(state, `${name} walked to the internet cafe with a question: "${q.words}"`, [name], isoNow, {
        lines: [{ who: name, text: `I went to the internet cafe to ask: "${q.words}"` }],
      })
      cafeNow.push(name)
      break
    }
  }
  const atCafe = names.filter((n) => robotPlace(state, n) === 'netcafe')

  // Each robot at the netcafe takes one turn today; if another is sitting there,
  // it is recorded as waiting and gets its turn on a later block.
  for (const name of atCafe) {
    if (busy(name)) continue
    const day = dayOf(state, now)
    const hadSession = c.sessions.some((s) => s && s.robot === name && Number(s.day) === day)
    if (hadSession) continue
    // a waiting robot should get its turn even if its question was chosen today
    const q = questionForRobot(state, name, now)
    if (!q) continue
    const res = takeComputerTurn(state, name, now, { ...opts, question: q })
    if (res.status === 'done' || res.status === 'miss') {
      mark(name)
      if (res.session) sessions.push(res.session)
    } else if (res.status === 'waiting') {
      mark(name)
      pushComputerEvent(state, `${name} is waiting for the shared computer at the internet cafe`, [name], isoOf(now), {
        lines: [{ who: name, text: `I waited for the computer since ${now.toISOString()}.` }],
      })
    }
  }

  // Real telling at the same place: one robot at the netcafe or a meeting can
  // tell another what it learned; the listener can pass it on once more.
  for (const from of atCafe) {
    for (const to of atCafe) {
      if (from === to) continue
      const roots = Array.from(knownRoots(state).keys())
      for (const root of roots) {
        if (!robotKnows(state, from, root)) continue
        if (robotKnows(state, to, root)) continue
        const learning = c.learnings.find((l) => l && l.id === root)
        if (!learning) continue
        const chain = tellChainTo(state, root, from)
        if (!chain || chain.hop >= MAX_TELL_HOPS) continue
        tellLearning(state, from, to, root, now, { place: 'netcafe' })
      }
    }
  }

  // Two pages that disagree are recorded; the two robots say which they hold.
  for (const d of findDisagreements(state, now)) {
    for (const side of [d.a, d.b] as const) {
      if (d.holds.some((h) => h.name === side.robot)) continue
      const which = side === d.a ? 'a' : 'b'
      holdDisagreement(state, d.id, side.robot, which, `I read on "${side.title}" that "${side.excerpt}"`, now)
    }
  }

  // A live circle, live cult or passed rule can use the machine once a day.
  if (opts.autoGroupUse !== false) {
    const day = dayOf(state, now)
    const tryGroup = (kind: 'circle' | 'rule' | 'cult', id: string) => {
      if (usedGroupToday(state, kind, id)) return
      const res = useMachineForGroup(state, kind, id, now, {
        ...opts,
        isBusy: (n: string) => busy(n),
      } as ComputerOpts)
      if (res.session) {
        mark(res.session.robot)
        sessions.push(res.session)
        pushComputerEvent(state, `${kind === 'rule' ? 'The passed rule' : kind === 'cult' ? 'The cult' : 'The circle'} used the shared computer: ${res.question?.words || ''}`, res.session.use?.members ?? [res.session.robot], isoOf(now))
      }
      void day
    }
    for (const cult of state.cults ?? []) if (cult && cult.status === 'live') tryGroup('cult', cult.id)
    for (const circle of liveCircles(state)) tryGroup('circle', circle.id)
    for (const rule of state.rules ?? []) if (rule && rule.status === 'passed') tryGroup('rule', rule.id)
  }

  feedSocietyFromComputer(state, now)
  ensureCapsOnly(state)
  const events = (state.robotEvents ?? []).slice(before).map((event) => ({ act: 'computer' as const, event }))
  return { acts: events, sessions }
}

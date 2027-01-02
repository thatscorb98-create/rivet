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
  ComputerAttempt,
  ComputerAttemptSource,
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
  searchResultLinks,
  webpageText,
  type LookupFetchResult,
} from '../../shared/lookup'
import { canonicalName, exchangeIdeasAtCafe, liveCircles, pickUpIdeaFromPage, remember } from './ideas'
import { cultHasRealRite, ensurePiece80, ensurePiece84, ensureBeliefs, liveCustoms } from './belief'
import { shortBeliefPhrase } from '../../shared/religion'

export const MAX_MACHINE_SESSIONS = 40
export const MAX_LEARNINGS = 40
export const MAX_TELLS = 60
export const MAX_DISAGREEMENTS = 20
export const MAX_SCREEN_HISTORY = 200
export const MAX_QUESTIONS = 40
export const MAX_TELL_HOPS = 2
export const MAX_ATTEMPTS_PER_SESSION = 6


const clean = (v: unknown, max = 220): string => {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim()
  if (s.length <= max) return s
  const cut = s.slice(0, max + 1)
  const at = cut.lastIndexOf(' ')
  return (at > 0 ? cut.slice(0, at) : cut).replace(/[\s,.;:]+$/, '').trim()
}

/** Cut at a full sentence when it fits; never cut inside a word or a sentence. */
const wholeSentenceClip = (v: unknown, max = 600): string => {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim()
  if (s.length <= max) return s
  const sentences = s.match(/[^.!?]+[.!?]+/g) ?? [s]
  let out = ''
  for (const raw of sentences) {
    const part = raw.trim()
    if (!part) continue
    const trial = out ? `${out} ${part}` : part
    if (trial.length > max) break
    out = trial
  }
  return out || clean(s, max)
}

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

/** Piece 81 migration: schema version 5 with safe defaults. Never drops old fields or downgrades version 6. */
export function ensurePiece81(state: CreatureState, _now: Date = new Date()): boolean {
  let changed = false
  if (state.version < 5) {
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

/**
 * Piece 82 migration: schema version 6. Adds the short asked phrase and the
 * attempt log with safe defaults. It keeps every existing v5 question, session,
 * screen line, learning, tell and disagreement intact.
 */
export function ensurePiece82(state: CreatureState, now: Date = new Date()): boolean {
  const before = state.version
  let changed = ensurePiece81(state, now)
  if (state.version < 6) {
    state.version = 6
    changed = true
  }
  const c = comp(state)
  for (const q of c.questions) {
    if (!q || typeof q !== 'object') continue
    const oldQ = q as unknown as { asked?: string; query?: string; words?: string; cause?: ComputerCause }
    // Piece 84: prefer the full cause text, never a cut-off query tail.
    const phrase = shortSearchPhrase(oldQ.cause?.text || oldQ.query || oldQ.words || '') || clean(oldQ.cause?.text || oldQ.query || oldQ.words || '', 120)
    if (typeof oldQ.asked !== 'string' || !oldQ.asked.trim() || oldQ.asked === 'pressed row' || oldQ.asked !== phrase) {
      oldQ.asked = phrase
      changed = true
    }
  }
  for (const session of c.sessions) {
    if (!session || typeof session !== 'object') continue
    const oldS = session as unknown as {
      asked?: string
      attempts?: ComputerAttempt[]
      question?: string
      questionId?: string
      cause?: ComputerCause
    }
    if (!Array.isArray(oldS.attempts)) {
      oldS.attempts = []
      changed = true
    } else if (oldS.attempts.length > MAX_ATTEMPTS_PER_SESSION) {
      oldS.attempts = oldS.attempts.slice(-MAX_ATTEMPTS_PER_SESSION)
      changed = true
    }
    const oldUntried = !Array.isArray(oldS.attempts) || oldS.attempts.length === 0
    if (oldUntried) {
      const q = c.questions.find((x) => x && (x.id === oldS.questionId || x.words === oldS.question))
      const desired = q?.asked || shortSearchPhrase(oldS.cause?.text || oldS.question || '') || clean(oldS.cause?.text || oldS.question || '', 120)
      if (typeof oldS.asked !== 'string' || !oldS.asked.trim() || oldS.asked !== desired) {
        oldS.asked = desired
        changed = true
      }
    }
  }
  enforceComputerCaps(state)
  return changed || before !== state.version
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
  for (const session of c.sessions) {
    if (session && Array.isArray(session.attempts) && session.attempts.length > MAX_ATTEMPTS_PER_SESSION) {
      session.attempts = session.attempts.slice(-MAX_ATTEMPTS_PER_SESSION)
    }
  }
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

const PHRASE_STOP = new Set(
  (
    'a an the and or but if then than so as of in on at to from by with without into onto about for over under near up down out off through across after before during while ' +
    'i me my mine myself we us our ours you your yours he she it its they them their theirs this that these those am is are was were be been being have has had do does did doing done ' +
    'will would shall should can could may might must not no yes just only also very more most some any all each every other another such own same new old one two three four five six seven eight nine ten ' +
    'what which who whom whose why how when where know knows knew known think thinks thought feel feels felt seem seems seemed look looks looked looking really actually simply maybe perhaps still even ever never always ' +
    'today tonight yesterday tomorrow now day days hour hours minute minutes second seconds morning evening time ' +
    'wrote written write writes journal says said say mean means meaning wonder wonders wondering understand understands ' +
    'little small tiny big own world robot robots want wants wanted see sees seeing choose chooses chose stay stays stayed mind strongest ahead return returns returning something doing because ' +
    'press pressed pressing look looked looking'
  ).split(/\s+/),
)

const PHRASE_ACTION =
  /\b(?:pressed|painted|walked|checked|watered|planted|built|made|dug|swept|tended|sat|stood|wrote|read|found|saw|carried|picked|mended|cleaned|put|took|gathered|filled|stacked|weeded|raked)\b/i
const PHRASE_GENERIC_START = /^(?:i\s+am|i'm|what\s+stays|what\s+is\s+ahead|right\s+now|i\s+want|i\s+will|i\s+hope|i\s+wonder|i\s+feel|ahead\s+of\s+me|i\s+think|i\s+need|my\s+)/i

/** True when the text ends in a cut single letter or a dangling joining word. */
export function looksCutFragment(text: string): boolean {
  const raw = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (!raw) return true
  const tail = raw.split(' ').pop()?.replace(/[^a-z0-9]/gi, '') ?? ''
  if (!tail) return true
  if (tail.length === 1) return true
  return /^(?:the|a|an|of|to|and|or|but|if|then|than|in|on|at|for|with|by|from|as|when|while|because|into|onto|over|under|that|which|who)$/i.test(tail)
}

/** A plain guard: a question phrase needs 2 real whole words and no cut thought. */
export function askableSearchPhrase(phrase: string): boolean {
  const text = String(phrase ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return false
  const words = text.split(' ').map((w) => w.replace(/[^a-z0-9]/gi, '')).filter(Boolean)
  if (words.length < 2) return false
  if (looksCutFragment(text)) return false
  const last = words[words.length - 1].toLowerCase()
  if (last.length < 2 || PHRASE_STOP.has(last)) return false
  if (words.some((w) => w.length < 2)) return false
  return true
}

function phraseTokensOfSentence(sentence: string): string[] {
  let s = sentence.toLowerCase()
  s = s
    .replace(/\bat\s+\d{1,2}:\d{2}(?:\s*(?:am|pm))?\b/g, ' ')
    .replace(/\b\d{1,2}:\d{2}(?:\s*(?:am|pm))?\b/g, ' ')
    .replace(/\b(?:on\s+)?day\s+\d+\b/g, ' ')
    .replace(/\b(?:today|tonight|yesterday|tomorrow|right now|this morning|this evening)\b/g, ' ')
    .replace(/\b(?:i\s+am|i'm)\s+rivet\b/g, ' ')
    .replace(/\b(?:(?:a|an)\s+)?(?:[a-z]+\s+){0,2}robot\s+in\s+(?:my|this|a|the)\s+(?:[a-z]+\s+){0,2}world\b/g, ' ')
    .replace(/\b(?:a|an)\s+(?:small|little|tiny)\s+robot\b/g, ' ')
    .replace(/\bin\s+my\s+(?:little\s+|small\s+)?world\b/g, ' ')
    .replace(/\bmy\s+(?:little\s+|small\s+)?world\b/g, ' ')
    .replace(/\bmy\s+own\s+day\b/g, ' ')
    .replace(/\bmy\s+own\b/g, ' ')
    .replace(/\b(?:i\s+am|i'm)\s+(?:looking|thinking|wondering|asking|writing|reading|sitting|standing|walking|working|playing)\s*(?:at|about|on|in|of|for)?\b/g, ' ')
    .replace(/\b(?:i\s+am|i'm|i\s+was|i've|i'd|i'll)\b/g, ' ')
    .replace(/\bi\s+write\s+in\s+my\s+journal\s*:?/g, ' ')
    .replace(/\bwhat\s+does\s+that\s+mean\b/g, ' ')
    .replace(/\bdoes\s+not\s+understand\b/g, ' ')
  const out: string[] = []
  for (const raw of s.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)) {
    if (raw.length < 2 || PHRASE_STOP.has(raw) || /^\d+$/.test(raw)) continue
    if (!out.includes(raw)) out.push(raw)
  }
  return out
}

/**
 * Piece 84: build a short search phrase from the part of the cause that names
 * the real thing. It splits real sentences, prefers a concrete action sentence
 * over self-description or wishes, and keeps whole words only. It never keeps a
 * cut-off tail and never cuts through a word.
 */
export function shortSearchPhrase(text: string): string {
  const address = String(text ?? '').trim()
  if (/^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?(?:\/[^\s]*)?$/i.test(address)) return address.toLowerCase().slice(0, 120)
  const raw = String(text ?? '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, ' ')
    .replace(/\[truncated\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!raw) return ''
  const sentences = raw.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean)
  let best: string[] = []
  let bestScore = -Infinity
  for (const sentence of sentences) {
    const tokens = phraseTokensOfSentence(sentence)
    if (!tokens.length) continue
    let score = tokens.length
    if (/\b(?:today|yesterday)\b/i.test(sentence)) score += 3
    if (PHRASE_ACTION.test(sentence)) score += 3
    if (PHRASE_GENERIC_START.test(sentence.trim())) score -= 6
    if (/^(?:what|why|how)\b/i.test(sentence.trim())) score -= 2
    if (tokens.length >= 2 && score > bestScore) {
      best = tokens
      bestScore = score
    } else if (!best.length && tokens.length >= 1 && score > bestScore) {
      best = tokens
      bestScore = score
    }
  }
  return best.slice(0, 6).join(' ').replace(/["'`]/g, '').trim()
}

const ownJournalLines = (state: CreatureState, name: string): { at: string; text: string }[] => {
  const out: { at: string; text: string }[] = []
  const main = clean(state.name || 'Rivet', 40)
  if (name === main) {
    for (const j of state.journal ?? []) {
      if (j && j.text && j.text.length > 0) out.push({ at: String(j.at || ''), text: wholeSentenceClip(j.text, 600) })
    }
  }
  for (const j of state.journaling ?? []) {
    if (j && j.who === name && j.text) out.push({ at: String(j.at || ''), text: wholeSentenceClip(j.text, 600) })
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
    const query = shortSearchPhrase(j.text) || cleanLookupQuery(j.text)
    return {
      words: clean(words, 220),
      query,
      cause: { kind: 'journal', ref: `journal:${j.at}`, at: j.at, day, text: j.text },
      refs: [{ source: 'journal', id: `journal:${j.at}`, at: j.at, day, text: j.text }],
    }
  }
  // 1b. A real want that names a real thing, without waiting for a rare event.
  const wantLines: { id: string; at: string; day?: number; text: string; thing?: string }[] = []
  if (isMain) {
    for (const w of state.wants ?? []) {
      if (!w || w.done) continue
      const text = clean(w.text, 220)
      if (text) wantLines.push({ id: w.id || `want:${w.at}`, at: String(w.at || ''), day: w.day, text })
    }
  }
  const self = (state.neighbours ?? []).find((r) => r && r.name === name)
  for (const w of self?.shelves?.WANT ?? []) {
    if (!w || w.done) continue
    const text = clean(w.text || w.thing || '', 220)
    if (text) wantLines.push({ id: `want:${name}:${String(w.at || '')}:${slug(text)}`, at: String(w.at || ''), text, thing: clean(w.thing, 80) })
  }
  wantLines.sort((a, b) => Date.parse(b.at || '') - Date.parse(a.at || ''))
  for (const w of wantLines) {
    const raw = w.text || w.thing || ''
    const query = shortSearchPhrase(raw) || cleanLookupQuery(raw)
    if (!askableSearchPhrase(query)) continue
    return {
      words: clean(`What can I learn about this want: "${w.text}"?`, 220),
      query,
      cause: { kind: 'want', ref: w.id, at: w.at || at, day: w.day ?? day, text: w.text },
      refs: [{ source: 'wonder', id: w.id, at: w.at || at, day: w.day ?? day, text: w.text, names: [name] }],
    }
  }
  // 2. A belief someone disagreed with.
  const circles = (state.circles ?? []).filter((c) => c && c.status === 'live' && c.members.includes(name))
  for (const circle of circles) {
    for (const belief of (state.beliefs ?? []).filter((b) => b && b.circleId === circle.id)) {
      const dis = (belief.positions ?? []).find((p) => p && p.stance === 'disagree')
      if (!dis) continue
      const words = clean(`Why did ${dis.name} disagree with the belief "${belief.words}"?`, 220)
      const query = shortSearchPhrase(belief.customs?.[0] || belief.words) || cleanLookupQuery(belief.customs?.[0] || belief.words)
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
      const query = shortSearchPhrase(rule.words) || cleanLookupQuery(rule.words)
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
    const words = mine
      ? clean(`What does our custom "${custom.words}" mean?`, 240)
      : clean(`What does the custom "${custom.words}" of ${custom.circleName} mean?`, 240)
    const query = shortSearchPhrase(custom.words) || cleanLookupQuery(custom.words)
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
  // 4b. What a live cult rite means, from the real rite in the robot's own live cult.
  for (const cult of (state.cults ?? []).filter((c) => c && cultHasRealRite(c) && c.members.includes(name))) {
    for (const rite of (cult.rites ?? []).slice(0, 1).filter((r) => r && r.status === 'live')) {
      const text = clean(rite.words, 300)
      if (!text) continue
      const lastKept = rite.kept?.[rite.kept.length - 1]
      const lastMissed = rite.missed?.[rite.missed.length - 1]
      const atRite = lastKept?.at || lastMissed?.at || cult.at || at
      const dayRite = lastKept?.day ?? lastMissed?.day ?? cult.day ?? day
      const words = clean(`What does the rite "${text}" of ${cult.name} mean?`, 240)
      const query = shortSearchPhrase(text)
      return {
        words,
        query,
        cause: { kind: 'rite', ref: `${cult.id}:${rite.id}`, at: atRite, day: dayRite, text },
        refs: [
          { source: 'rite', id: `${cult.id}:${rite.id}`, at: atRite, day: dayRite, text, names: [...cult.members] },
          { source: 'cult', id: cult.id, at: cult.at || at, day: cult.day ?? day, text: cult.name, names: [...cult.members] },
        ],
      }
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
      const query = shortSearchPhrase(w.question || w.what) || cleanLookupQuery(w.question || w.what)
      return {
        words,
        query,
        cause: { kind: 'wonder', ref: w.id || `wonder:${w.at}`, at: w.at, day, text: clean(w.question || w.what, 220) },
        refs: [{ source: 'wonder', id: w.id || `wonder:${w.at}`, at: w.at, day, text: clean(w.question || w.what, 220) }],
      }
    }
  }
  // 7. A journal line that names a real thing, even when it is not a question.
  const plainJournal = ownJournalLines(state, name)
    .filter((l) => l.at && clean(l.text))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  for (const j of plainJournal.slice(0, 12)) {
    const named = wholeSentenceClip(j.text, 600)
      .replace(/^.*?\bsat at the quiet desk and wrote:\s*/i, '')
      .replace(/^.*?\bwrote:\s*/i, '')
      .trim()
    const query = shortSearchPhrase(named) || cleanLookupQuery(named)
    if (!askableSearchPhrase(query)) continue
    return {
      words: clean(`What does my journal line "${clean(named, 180)}" mean?`, 220),
      query,
      cause: { kind: 'journal', ref: `journal:${j.at}`, at: j.at, day, text: j.text },
      refs: [{ source: 'journal', id: `journal:${j.at}`, at: j.at, day, text: j.text, names: [name] }],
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
  ensurePiece82(state, now)
  ensurePiece84(state, now)
  const c = comp(state)
  const name = canonicalName(state, nameRaw)
  const day = dayOf(state, now)
  const today = c.questions.find((q) => q && q.who === name && Number(q.day) === day)
  if (today) return askableSearchPhrase(String(today.asked || '')) ? today : null
  if (Number(c.lastQuestionDay?.[name]) === day) return null
  const iso = isoOf(now)
  const cand = candidateFor(state, name, iso)
  if (!cand) return null
  let id = `question-${Date.parse(iso) || Date.now()}-${slug(name)}`
  let n = 1
  while (c.questions.some((q) => q && q.id === id)) id = `question-${Date.parse(iso) || Date.now()}-${slug(name)}-${++n}`
  const asked = shortSearchPhrase(cand.cause.text) || shortSearchPhrase(cand.query || cand.words) || clean(cand.query, 140)
  // Piece 84 guard: ask nothing rather than ask a wrong or cut phrase.
  if (!askableSearchPhrase(asked)) return null
  const q: ComputerQuestion = {
    id,
    who: name,
    at: iso,
    day,
    words: clean(cand.words, 240),
    asked,
    query: asked,
    cause: { ...cand.cause, text: String(cand.cause.text ?? '') },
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
  const stem = (w: string): string => w.replace(/(?:ies|ing|ed|es|s)$/i, '')
  const tokens = text.split(/[^a-z0-9]+/).filter(Boolean)
  const stems = tokens.map(stem)
  const hit = qw.filter((w) => {
    if (text.includes(w)) return true
    const s = stem(w)
    if (s.length < 4) return false
    return stems.some((t) => t === s) || tokens.some((t) => t.length >= 4 && (t.startsWith(s) || s.startsWith(t)))
  }).length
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

/* ----------------------------------------------------- piece 82 sources ---- */

export const SOURCE_LABELS: Record<ComputerAttemptSource, string> = {
  'wikipedia-summary': 'wikipedia summary',
  'wikipedia-search': 'wikipedia search',
  'general-search': 'general search',
}

export function wikipediaSummaryUrl(phrase: string): string {
  const title = clean(phrase, 120).replace(/\s+/g, '_')
  return `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
}

export function wikipediaSearchUrl(phrase: string): string {
  return `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(clean(phrase, 120))}&format=json&srlimit=1`
}

const clipWords = (v: unknown, max = 220): string => {
  const text = String(v ?? '').replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const at = cut.lastIndexOf(' ')
  return (at > 0 ? cut.slice(0, at) : cut).trim()
}

const stripTags = (html: unknown): string =>
  String(html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

type FoundPage = {
  url: string
  title: string
  excerpt: string
  lines: string[]
  source: ComputerAttemptSource
  status: number | null
  bytes: number
}

function recordAttempt(
  session: ComputerSession,
  at: string,
  source: ComputerAttemptSource,
  url: string,
  got: LookupFetchResult,
  ok: boolean,
  reason?: string,
  title?: string,
): ComputerAttempt {
  const attempt: ComputerAttempt = {
    at,
    source,
    url,
    status: got.status ?? null,
    bytes: got.bytes ?? 0,
    ok,
    ...(reason ? { reason: clean(reason, 180) } : {}),
    ...(title ? { title: clean(title, 140) } : {}),
  }
  session.attempts = [...(session.attempts ?? []), attempt].slice(-MAX_ATTEMPTS_PER_SESSION)
  return attempt
}

function attemptWhy(got: LookupFetchResult, extra?: string): string {
  const status = got.status ?? null
  if (status !== null && status >= 400) return `HTTP ${status}`
  if (status === null || status === 0) return 'the fetch failed or timed out'
  if (!got.text || !String(got.text).trim()) return 'the page returned nothing'
  return extra || 'the page had nothing readable'
}

function pickExcerpt(lines: string[], title: string): string {
  const titleKey = clean(title, 140).toLowerCase().replace(/\s*-\s*wikipedia.*$/i, '').trim()
  const line =
    lines.find((x) => {
      const low = x.toLowerCase()
      return x.length >= 28 && low !== title.toLowerCase() && !(titleKey && low.startsWith(`${titleKey} - wikipedia`))
    }) ||
    lines.find((x) => x.length >= 20) ||
    lines[0] ||
    ''
  return clipWords(line, 170)
}

function parseSummaryResponse(text: string, fallbackTitle: string): { title: string; lines: string[]; url: string } | null {
  if (!text || !text.trim()) return null
  if (text.trim().startsWith('{')) {
    try {
      const j = JSON.parse(text) as { title?: unknown; extract?: unknown; content_urls?: { desktop?: { page?: unknown } } }
      const extract = typeof j?.extract === 'string' ? j.extract.trim() : ''
      if (!extract) return null
      const page = webpageText(text)
      const lines = page.lines.length ? page.lines : [clipWords(extract, 170)]
      const title = clean(String(j.title ?? fallbackTitle), 140) || clean(fallbackTitle, 140)
      const rawUrl = typeof j?.content_urls?.desktop?.page === 'string' ? j.content_urls.desktop.page : ''
      const safePage = rawUrl ? safeLookupUrl(rawUrl) : null
      const url = safePage || `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`
      return { title, lines, url }
    } catch {
      return null
    }
  }
  // A recorded Wikipedia article page also reads as a summary page, but a
  // search-result page or an ad snippet is not a Wikipedia summary.
  const titleMatch = text.match(/<title[^>]*>\s*([^<]+?)\s*<\/title>/i)
  if (!titleMatch || !/\bWikipedia\b/i.test(titleMatch[1])) return null
  const page = webpageText(text)
  if (!page.lines.length) return null
  const title = clean(page.title || fallbackTitle, 140)
  const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`
  return { title, lines: page.lines, url }
}

function parseSearchResponse(text: string): { title: string; snippet: string } | null {
  if (!text || !text.trim().startsWith('{')) return null
  try {
    const j = JSON.parse(text) as { query?: { search?: { title?: unknown; snippet?: unknown }[] } }
    const first = j?.query?.search?.[0]
    if (!first || typeof first.title !== 'string' || !first.title.trim()) return null
    return { title: clean(first.title, 140), snippet: clipWords(stripTags(first.snippet), 170) }
  } catch {
    return null
  }
}

/**
 * Piece 82 fetch order with a hard two-source limit:
 *   1. Wikipedia REST summary (the proven path).
 *   2. Wikipedia search API to find the right title, then its REST summary.
 *   3. The existing general search page as the last resort.
 * Wikipedia (summary + search API) is one source family; general search is the
 * second. Every attempt, including every failure, is stored on the session.
 */
function runComputerSources(
  asked: string,
  session: ComputerSession,
  opts: ComputerOpts,
  iso: string,
): { page?: FoundPage; missReason?: string } {
  const phrase = shortSearchPhrase(asked) || clean(asked, 120)
  const fetch = fetchFor(opts)
  const get = (url: string): LookupFetchResult => (opts.forceMiss ? { text: null, status: null, bytes: 0 } : fetch(url))
  const reasons: string[] = []

  const asksHumanCheck = (text: unknown): boolean =>
    /unfortunately,? bots use duckduckgo too|confirm this search was made by a human|select all squares containing|complete the following challenge/i.test(String(text ?? ''))
  const humanCheckReason = 'the search asked for a human check'

  // Source family 1, attempt 1: Wikipedia REST summary for the phrase itself.
  const summarySafe = safeLookupUrl(wikipediaSummaryUrl(phrase))
  if (summarySafe) {
    const got = get(summarySafe)
    if (got.status === 200 && asksHumanCheck(got.text)) {
      recordAttempt(session, iso, 'wikipedia-summary', summarySafe, got, false, humanCheckReason)
      return { missReason: humanCheckReason }
    }
    const parsed = got.status === 200 && got.text ? parseSummaryResponse(got.text, phrase) : null
    if (parsed) {
      recordAttempt(session, iso, 'wikipedia-summary', summarySafe, got, true, undefined, parsed.title)
      const excerpt = pickExcerpt(parsed.lines, parsed.title)
      if (excerpt) {
        return {
          page: { url: parsed.url, title: parsed.title, excerpt, lines: parsed.lines, source: 'wikipedia-summary', status: got.status, bytes: got.bytes },
        }
      }
      recordAttempt(session, iso, 'wikipedia-summary', summarySafe, got, false, 'no readable excerpt')
      reasons.push('wikipedia summary: no readable excerpt')
    } else {
      const why = attemptWhy(got, 'no summary for that exact title')
      const after = session.attempts?.[session.attempts.length - 1]
      if (after && after.source === 'wikipedia-summary' && after.url === summarySafe) {
        after.ok = false
        after.reason = clean(why, 180)
      } else {
        recordAttempt(session, iso, 'wikipedia-summary', summarySafe, got, false, why)
      }
      reasons.push(`wikipedia summary ${got.status ?? 'no reply'}`)
    }
  }

  // Source family 1, attempt 2: Wikipedia search API to find the right title.
  const searchSafe = safeLookupUrl(wikipediaSearchUrl(phrase))
  if (searchSafe) {
    const got = get(searchSafe)
    if (got.status === 200 && asksHumanCheck(got.text)) {
      recordAttempt(session, iso, 'wikipedia-search', searchSafe, got, false, humanCheckReason)
      return { missReason: humanCheckReason }
    }
    const parsed = got.status === 200 && got.text ? parseSearchResponse(got.text) : null
    const searchWhy = parsed ? undefined : attemptWhy(got, 'no search result title')
    recordAttempt(session, iso, 'wikipedia-search', searchSafe, got, Boolean(parsed), searchWhy, parsed?.title)
    if (parsed) {
      const foundTitle = parsed.title
      // Fetch the REST summary of the title the search API found, if attempts remain.
      if ((session.attempts?.length ?? 0) < MAX_ATTEMPTS_PER_SESSION) {
        const titleUrl = safeLookupUrl(wikipediaSummaryUrl(foundTitle))
        if (titleUrl) {
          const gotTitle = get(titleUrl)
          if (gotTitle.status === 200 && asksHumanCheck(gotTitle.text)) {
            recordAttempt(session, iso, 'wikipedia-summary', titleUrl, gotTitle, false, humanCheckReason)
            return { missReason: humanCheckReason }
          }
          const parsedTitle = gotTitle.status === 200 && gotTitle.text ? parseSummaryResponse(gotTitle.text, foundTitle) : null
          recordAttempt(
            session,
            iso,
            'wikipedia-summary',
            titleUrl,
            gotTitle,
            Boolean(parsedTitle),
            parsedTitle ? undefined : attemptWhy(gotTitle, 'summary of the found title was not readable'),
            parsedTitle?.title || foundTitle,
          )
          if (parsedTitle) {
            const excerpt = pickExcerpt(parsedTitle.lines, parsedTitle.title || foundTitle)
            if (excerpt && outcomeFor(phrase, excerpt, parsedTitle.title || foundTitle) !== 'unanswered') {
              return {
                page: {
                  url: parsedTitle.url,
                  title: parsedTitle.title || foundTitle,
                  excerpt,
                  lines: parsedTitle.lines,
                  source: 'wikipedia-search',
                  status: gotTitle.status,
                  bytes: gotTitle.bytes,
                },
              }
            }
          }
        }
      }
      // If the title summary gave nothing readable, the real search snippet itself
      // can carry the answer, as long as it shares a real content word with the phrase.
      if (parsed.snippet.length >= 20 && outcomeFor(phrase, parsed.snippet, parsed.title) !== 'unanswered') {
        return {
          page: {
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(parsed.title.replace(/\s+/g, '_'))}`,
            title: parsed.title,
            excerpt: clipWords(parsed.snippet, 170),
            lines: [parsed.title, parsed.snippet],
            source: 'wikipedia-search',
            status: got.status,
            bytes: got.bytes,
          },
        }
      }
      reasons.push(`wikipedia search found "${parsed.title}" but no readable match`)
    } else {
      reasons.push(`wikipedia search ${got.status ?? 'no reply'}`)
    }
  }

  // Source family 2: the existing general search page as the last resort.
  if ((session.attempts?.length ?? 0) < MAX_ATTEMPTS_PER_SESSION) {
    const plan = lookupPlan(phrase)
    const generalSafe = plan ? safeLookupUrl(plan.url) : null
    if (generalSafe) {
      const got = get(generalSafe)
      if (got.status === 200 && asksHumanCheck(got.text)) {
        recordAttempt(session, iso, 'general-search', generalSafe, got, false, humanCheckReason)
        return { missReason: humanCheckReason }
      }
      if (got.status === 200 && got.text && String(got.text).trim()) {
        const rec = lookupFromHtml({
          at: iso,
          text: phrase,
          html: got.text,
          finalUrl: generalSafe,
          question: phrase,
        })
        const lines = rec.fallback ? [] : rec.lines ?? []
        const title = rec.title || phrase
        const links = lines.length ? searchResultLinks(got.text) : []
        const picked = links.find((l) => clean(l.title, 140).toLowerCase() === clean(title, 140).toLowerCase())
        const url = picked?.url || rec.url || generalSafe
        if (lines.length) {
          recordAttempt(session, iso, 'general-search', generalSafe, got, true, undefined, title)
          const excerpt = pickExcerpt(lines, title)
          if (excerpt) {
            return {
              page: { url, title: clean(title, 140), excerpt, lines, source: 'general-search', status: got.status, bytes: got.bytes },
            }
          }
          recordAttempt(session, iso, 'general-search', generalSafe, got, false, 'no readable excerpt')
          reasons.push('general search: no readable excerpt')
        } else {
          const why = attemptWhy(got, 'the page had no readable lines')
          // replace the last recorded attempt if nothing was recorded yet for this URL
          const last = session.attempts?.[session.attempts.length - 1]
          if (last && last.source === 'general-search' && last.url === generalSafe) {
            last.ok = false
            last.reason = clean(why, 180)
          } else {
            recordAttempt(session, iso, 'general-search', generalSafe, got, false, why)
          }
          reasons.push(`general search ${got.status ?? 'no reply'}`)
        }
      } else {
        const why = attemptWhy(got)
        recordAttempt(session, iso, 'general-search', generalSafe, got, false, why)
        reasons.push(`general search ${got.status ?? 'no reply'}`)
      }
    }
  }

  const statusReason = (session.attempts ?? [])
    .map((a) => `${SOURCE_LABELS[a.source] || a.source} ${a.status ?? 'no reply'}${a.reason ? ` (${a.reason})` : ''}`)
    .join('; ')
  return { missReason: clean(statusReason || reasons.join('; ') || 'the fetch failed or timed out', 220) }
}

/**
 * Piece 84: every robot lookup, including Rivet's own `lookup` act, runs
 * through the new fetch path and keeps its real attempts on a session.
 * Wikipedia summary comes first, Wikipedia search second, general search last.
 */
export function lookupThroughComputer(
  state: CreatureState,
  opts: {
    name: string
    text: string
    question?: string
    now?: Date
    fetchPage?: ComputerFetch
    lookupText?: (url: string) => string | null
  },
): {
  ok: boolean
  asked: string
  why?: string
  page?: FoundPage
  missReason?: string
  attempts: ComputerAttempt[]
  session?: ComputerSession
  question?: ComputerQuestion
} {
  const now = opts.now ?? new Date()
  ensurePiece81(state, now)
  ensurePiece82(state, now)
  ensurePiece80(state, now)
  const c = comp(state)
  const name = canonicalName(state, opts.name)
  const iso = isoOf(now)
  const day = dayOf(state, now)
  const text = clean(opts.text, 400)
  const questionText = clean(opts.question || text, 300)
  if (!name || !text) return { ok: false, asked: '', why: 'there is no real thing to look up', attempts: [] }
  const directPlan = lookupPlan(text)
  const directUrl = directPlan?.kind === 'wiki' && /^https?:\/\//i.test(text) ? safeLookupUrl(directPlan.url) : null
  const asked = directUrl ? cleanLookupQuery(text) : shortSearchPhrase(questionText) || shortSearchPhrase(text) || cleanLookupQuery(text)
  if (!asked) return { ok: false, asked: '', why: 'there is no real thing to look up', attempts: [] }
  let qid = `question-${Date.parse(iso) || Date.now()}-${slug(name)}-lookup`
  let qn = 1
  while (c.questions.some((q) => q && q.id === qid)) qid = `question-${Date.parse(iso) || Date.now()}-${slug(name)}-lookup-${++qn}`
  const q: ComputerQuestion = {
    id: qid,
    who: name,
    at: iso,
    day,
    words: clean(questionText, 240),
    asked,
    query: asked,
    cause: {
      kind: 'wonder',
      ref: `action:lookup:${iso}`,
      at: iso,
      day,
      text: questionText,
    },
    refs: [{ source: 'wonder', id: `action:lookup:${iso}`, at: iso, day, text: questionText, names: [name] }],
  }
  let sid = `session-${Date.parse(iso) || Date.now()}-${slug(name)}-lookup`
  let sn = 1
  while (c.sessions.some((s) => s && s.id === sid)) sid = `session-${Date.parse(iso) || Date.now()}-${slug(name)}-lookup-${++sn}`
  const session: ComputerSession = {
    id: sid,
    robot: name,
    startedAt: iso,
    day,
    status: 'active',
    questionId: q.id,
    question: q.words,
    asked,
    attempts: [],
    cause: q.cause,
    refs: [
      { source: 'session', id: sid, at: iso, day, text: q.words, names: [name] },
      { source: 'question', id: q.id, at: q.at, day: q.day, text: q.words },
      ...q.refs,
    ],
  }
  c.questions.push(q)
  c.sessions.push(session)
  c.screen = { questionId: q.id, who: name, at: iso, text: `looking up "${asked}"`, tone: 'fetch' }
  const fetch = fetchFor({ fetchPage: opts.fetchPage, lookupText: opts.lookupText })
  let found: { page?: FoundPage; missReason?: string }
  if (directUrl) {
    const got = fetch(directUrl)
    const rec = lookupFromHtml({ at: iso, text, html: got.text, finalUrl: directUrl, question: questionText })
    if (!rec.fallback && (rec.lines?.length ?? 0) > 0) {
      const page: FoundPage = {
        url: rec.url || directUrl,
        title: rec.title || asked,
        excerpt: pickExcerpt(rec.lines ?? [], rec.title || asked),
        lines: rec.lines ?? [],
        source: 'wikipedia-summary',
        status: got.status,
        bytes: got.bytes,
      }
      recordAttempt(session, iso, 'wikipedia-summary', directUrl, got, true, undefined, page.title)
      found = { page }
    } else {
      const why = rec.fallback && /human check/i.test(rec.learned ?? '') ? 'the page asked for a human check' : attemptWhy(got)
      recordAttempt(session, iso, 'wikipedia-summary', directUrl, got, false, why)
      found = { missReason: why }
    }
  } else {
    found = runComputerSources(asked, session, { fetchPage: opts.fetchPage, lookupText: opts.lookupText }, iso)
  }
  if (found.page) {
    const page = found.page
    const outcome = outcomeFor(asked, page.excerpt, page.title)
    const words = learningWords(page.title, page.excerpt, outcome)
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
      asked,
      source: page.source,
      words,
      excerpt: page.excerpt,
      url: page.url,
      title: page.title,
      fetchedAt: iso,
      httpStatus: page.status,
      outcome,
      refs: [
        { source: 'learning', id: lid, at: iso, day, text: words, names: [name] },
        { source: 'page', id: page.url, at: iso, day, text: page.title, names: [name] },
        { source: 'question', id: q.id, at: q.at, day: q.day, text: q.words },
        ...q.refs,
      ],
    }
    c.learnings.push(learning)
    session.status = 'done'
    session.endedAt = iso
    session.outcome = outcome
    session.learningId = lid
    session.page = { url: page.url, title: page.title, fetchedAt: iso, httpStatus: page.status, bytes: page.bytes, excerpt: page.excerpt, lines: page.lines, source: page.source }
    c.screen = { questionId: q.id, who: name, at: iso, url: page.url, title: page.title, text: words, tone: 'learning' }
    pushScreen(state, iso, `${name} asked "${q.words}" (looked up "${asked}") and read "${page.title}" (${page.url}): ${words}`, {
      who: name,
      sessionId: sid,
      url: page.url,
      title: page.title,
    })
    ensureCapsOnly(state)
    return { ok: true, asked, page, attempts: [...(session.attempts ?? [])], session, question: q }
  }
  const missReason = found.missReason || 'the fetch failed or timed out'
  const lastAttempt = session.attempts?.[session.attempts.length - 1]
  session.status = 'miss'
  session.endedAt = iso
  session.outcome = 'miss'
  session.page = {
    url: lastAttempt?.url || '',
    title: lastAttempt?.title || clean(asked, 140),
    fetchedAt: iso,
    httpStatus: lastAttempt?.status ?? null,
    bytes: lastAttempt?.bytes ?? 0,
    missReason: clean(missReason, 220),
    ...(lastAttempt ? { source: lastAttempt.source } : {}),
  }
  c.screen = { questionId: q.id, who: name, at: iso, text: `I tried to look up "${asked}" on the computer, but I found nothing useful to read (${clean(missReason, 200)}).`, tone: 'miss' }
  pushScreen(state, iso, `${name} got a miss: ${c.screen.text}`, { who: name, sessionId: sid })
  ensureCapsOnly(state)
  return { ok: false, asked, missReason, attempts: [...(session.attempts ?? [])], session, question: q }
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
  ensurePiece82(state, now)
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
    asked: q.asked || q.query,
    attempts: [],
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

  // Piece 82: real lookup through the safe path, with short asked words,
  // Wikipedia first, search API fallback, general search last, and every
  // attempt recorded on the session.
  const asked = shortSearchPhrase(q.asked || q.cause.text || q.query || q.words) || clean(q.asked || q.query || '', 120)
  session.asked = asked
  session.attempts = []
  c.screen = { questionId: q.id, who: name, at: iso, text: `looking up "${asked}"`, tone: 'fetch' }
  c.at.screen = `looking up "${asked}"`
  const found = runComputerSources(asked, session, opts, iso)
  if (!found.page) {
    const lastAttempt = session.attempts?.[session.attempts.length - 1]
    finishMiss(
      state,
      session,
      q,
      iso,
      {
        url: lastAttempt?.url || '',
        title: lastAttempt?.title || clean(asked, 140),
        fetchedAt: iso,
        httpStatus: lastAttempt?.status ?? null,
        bytes: lastAttempt?.bytes ?? 0,
      },
      found.missReason || 'the fetch failed or timed out',
    )
    return { status: 'miss', session, question: q }
  }

  const page = found.page
  const title = clean(page.title || asked, 140)
  const excerpt = page.excerpt
  const url = page.url
  const outcome = outcomeFor(asked, excerpt, title)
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
    asked,
    source: page.source,
    words,
    excerpt,
    url,
    title,
    fetchedAt: iso,
    httpStatus: page.status,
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
  session.page = { url, title, fetchedAt: iso, httpStatus: page.status, bytes: page.bytes, excerpt, lines: page.lines, source: page.source }
  c.screen = { questionId: q.id, who: name, at: iso, url, title, text: words, tone: 'learning' }
  if (c.at && c.at.sessionId === sid) c.at = { ...c.at, screen: words }
  pushScreen(state, iso, `${name} asked "${q.words}" (looked up "${asked}") and read "${title}" (${url}): ${words}`, {
    who: name,
    sessionId: sid,
    url,
    title,
  })
  pushComputerEvent(state, `${name} asked "${q.words}" (looked up "${asked}") at the shared computer and read "${title}"`, [name], iso, {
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
  const cleanReason = clean(reason, 220) || 'the page gave nothing useful to read'
  session.status = 'miss'
  session.endedAt = iso
  session.outcome = 'miss'
  session.page = { ...page, missReason: cleanReason }
  const lastAttempt = session.attempts?.[session.attempts.length - 1]
  if (lastAttempt) session.page.source = lastAttempt.source
  const text = `I tried to look up "${session.asked || q.asked || q.query || q.words}" on the computer, but I found nothing useful to read (${cleanReason}). I did not make up an answer.`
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
  ensurePiece82(state)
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
  ensurePiece82(state, now)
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
  ensurePiece82(state, now)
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
  ensurePiece82(state, now)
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
  ensurePiece82(state, now)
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
  ensurePiece82(state, now)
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
  ensurePiece82(state, now)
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
          const fullSource = `We hold it true that ${belief.customs.map((w) => `"${w}"`).join(', ')}.`.replace(/, "([^"]*)"\.$/, ' and "$1".')
          if (Number(state.version) >= 11) {
            belief.source = fullSource
            const nameCircle = (state.circles ?? []).find((c) => c && c.id === belief.circleId)
            const short = shortBeliefPhrase(belief.customs, fullSource, {
              subject: nameCircle?.subject,
              ideaWords: nameCircle?.ideaWords,
              category: nameCircle?.category,
            })
            if (short) belief.words = short
          } else {
            belief.words = fullSource
          }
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
  ensurePiece82(state, now)
  ensurePiece80(state, now)
  if (usedGroupToday(state, kind, id)) return { skipped: 'already used the machine today' }
  const iso = isoOf(now)
  let words = ''
  let members: string[] = []
  let circleId = ''
  let ruleWords = ''
  let liveRite: { id: string; words: string } | null = null
  let cultObjId = ''
  if (kind === 'rule') {
    const rule = (state.rules ?? []).find((r) => r && r.id === id)
    if (!rule || rule.status !== 'passed') return { skipped: 'no passed rule' }
    words = clean(rule.words, 180)
    ruleWords = words
    members = [rule.by, ...(rule.votes ?? []).filter((v) => v && v.vote === 'yes').map((v) => v.name)].filter(Boolean)
  } else if (kind === 'cult') {
    const cult = (state.cults ?? []).find((c) => c && c.id === id && c.status === 'live')
    if (!cult) return { skipped: 'no live cult' }
    circleId = cult.circleId
    cultObjId = cult.id
    words = clean(cult.name, 120)
    const rite = (cult.rites ?? []).find((r) => r && r.status === 'live' && r.words)
    if (rite) liveRite = { id: rite.id, words: clean(rite.words, 300) }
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
  // A group question comes from its own live custom, live rite, belief or rule words.
  const groupCustom = circleId ? liveCustoms(state).find((x) => x && x.circleId === circleId) : undefined
  const causeText = kind === 'rule' ? ruleWords : liveRite ? liveRite.words : groupCustom ? groupCustom.words : words
  const cause: ComputerCause = {
    kind: kind === 'rule' ? 'rule-doubt' : liveRite ? 'rite' : 'custom',
    ref: kind === 'rule' ? id : liveRite ? `${cultObjId}:${liveRite.id}` : id,
    at: iso,
    day: dayOf(state, now),
    text: causeText,
  }
  const asked = shortSearchPhrase(causeText) || shortSearchPhrase(words) || clean(words, 120)
  if (!askableSearchPhrase(asked)) return { skipped: 'the group has no clear real words to look up' }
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
    asked,
    query: asked,
    cause,
    refs: [
      { source: 'computer', id, at: iso, day: dayOf(state, now), text: words, names: members },
      ...(liveRite ? [{ source: 'rite' as const, id: `${cultObjId}:${liveRite.id}`, at: iso, day: dayOf(state, now), text: liveRite.words, names: members }] : []),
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
  ensurePiece82(state, now)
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
  // Piece 86: every robot with a real question and no turn today gets its
  // turn in order. Move one free robot per block; once a robot has a stored
  // attempt today it is skipped, so the next block moves the next robot. The
  // old cap of two at the cafe could leave the other robots without a turn.
  const servedToday = (name: string): boolean =>
    c.sessions.some(
      (s) => s && s.robot === name && Number(s.day) === dayNow && Array.isArray(s.attempts) && s.attempts.length > 0,
    )
  for (const name of names) {
    if (busy(name) || servedToday(name)) continue
    if (robotPlace(state, name) === 'netcafe') continue
    const q = questionForRobot(state, name, now)
    if (!q) continue
    moveRobotTo(state, name, 'netcafe', isoNow)
    pushComputerEvent(state, `${name} walked to the internet cafe with a question: "${q.words}"`, [name], isoNow, {
      lines: [{ who: name, text: `I went to the internet cafe to ask: "${q.words}"` }],
    })
    break
  }
  const atCafe = names.filter((n) => robotPlace(state, n) === 'netcafe')

  // Each robot at the netcafe takes one turn today; if another is sitting there,
  // it is recorded as waiting and gets its turn on a later block.
  for (const name of atCafe) {
    if (busy(name)) continue
    const day = dayOf(state, now)
    // Piece 84: an old session with no fetch attempts is not a real turn on the
    // new path. Every lookup must store attempts, so let that robot try again.
    const hadSession = c.sessions.some(
      (s) => s && s.robot === name && Number(s.day) === day && Array.isArray(s.attempts) && s.attempts.length > 0,
    )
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

  // Piece 88: a cafe turn passes ideas between robots at the netcafe and a
  // robot can pick up an idea it read about, with the real page as its cause.
  if (Number(state.version) >= 12) {
    exchangeIdeasAtCafe(state, atCafe, now)
    for (const name of atCafe) {
      const learning = [...c.learnings]
        .filter((l) => l && canonicalName(state, l.robot) === name && Number(l.day) === dayNow)
        .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))[0]
      if (learning) pickUpIdeaFromPage(state, name, learning.id, now)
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

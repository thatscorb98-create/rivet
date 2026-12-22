import type { CreatureState, QuestionCarry } from './types'
import { wondersOf, WONDER_REPEAT_MS, type WonderRecord } from './wonders'
import { isWorthwhileQuestion, plainTopicName, topicFromQuestion } from './thought-topics'
import { cleanLookupQuery } from './lookup'

/**
 * The real question Rivet carries to the internet cafe.
 *
 * It comes only from a real question in his own words: a question in his
 * thought log (his own line or Corbin's), a wondering that really asks one, or
 * a real question in Corbin's recent chat or letters. No question is built from
 * a topic or a thing name. If there is no real question, there is no cafe visit.
 * Nothing is invented, and a question he has just looked up is left alone for a
 * while.
 */

const HOUR = 60 * 60 * 1000
const QUESTION_FRESH_MS = 48 * HOUR
const LOOKUP_QUIET_MS = 5 * 60 * 1000
const FAILED_RETRY_GAP_MS = 10 * 60 * 1000

/** The computer allows at most this many lookups in any rolling 60 minutes. */
export const LOOKUP_HOURLY_CAP = 3
const LOOKUP_WINDOW_MS = HOUR
/** The honest refusal when the rolling-hour cap is already reached. */
export const LOOKUP_CAP_WHY = 'three lookups in the past hour already, so the computer can wait'
export const LOOKUP_CAP_LINE = `${LOOKUP_CAP_WHY.charAt(0).toUpperCase()}${LOOKUP_CAP_WHY.slice(1)}.`

const ms = (iso?: string): number => {
  const t = Date.parse(String(iso ?? ''))
  return Number.isFinite(t) ? t : 0
}

const lookupTimes = (state: CreatureState): number[] =>
  (state.lookups ?? [])
    .map((l) => ms(l?.at))
    .filter((t) => t > 0)
    .sort((a, b) => a - b)

/** How many recorded lookups fall inside the rolling 60 minutes ending at `now`. */
export function lookupsInLastHour(state: CreatureState, now: Date = new Date()): number {
  const cutoff = now.getTime() - LOOKUP_WINDOW_MS
  return lookupTimes(state).filter((t) => t > cutoff).length
}

/**
 * How long until a lookup can start again: zero when fewer than three recorded
 * lookups sit inside the rolling hour, otherwise the time until the third
 * newest record is 60 minutes old and drops out of the window. Every recorded
 * try counts, including a failed or fallback try.
 */
export function lookupCapWaitMs(state: CreatureState, now: Date = new Date()): number {
  const times = lookupTimes(state)
  if (times.length < LOOKUP_HOURLY_CAP) return 0
  const unlockAt = times[times.length - LOOKUP_HOURLY_CAP] + LOOKUP_WINDOW_MS
  return Math.max(0, unlockAt - now.getTime())
}

/** True when three lookups already sit inside the rolling hour. */
export function lookupCapReached(state: CreatureState, now: Date = new Date()): boolean {
  return lookupCapWaitMs(state, now) > 0
}

const clean = (text: unknown): string => String(text ?? '').replace(/\s+/g, ' ').trim()

const KEY_STOP = new Set([
  'the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'with', 'for', 'from', 'into', 'by', 'and', 'or', 'but', 'that', 'this', 'it', 'its',
  'what', 'why', 'how', 'where', 'when', 'who', 'which', 'would', 'could', 'should', 'do', 'does', 'did', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'has', 'have', 'had', 'as', 'about', 'know', 'knows', 'knew', 'think', 'thinks', 'thought', 'deep',
])

const keyWords = (raw: unknown): string[] =>
  clean(raw)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !KEY_STOP.has(w))
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))

const sharesKey = (a: unknown, b: unknown): boolean => {
  const left = keyWords(a)
  if (!left.length) return false
  const right = new Set(keyWords(b))
  return left.some((w) => right.has(w))
}

const normQuestion = (raw: unknown): string =>
  clean(raw).toLowerCase().replace(/[?!.]+$/g, '').replace(/\s+/g, ' ').trim()

const thoughtLines = (state: CreatureState): string[] =>
  [
    clean(state.thought),
    ...(state.thoughtLog ?? []).filter((t) => t && t.source !== 'lookup').map((t) => clean(t.text)),
  ].filter(Boolean)

/** True when a wonder repeats a thought or question looked up in the last six hours. */
export function lookupRepeatsWonder(
  state: CreatureState,
  what: string,
  question = '',
  now: Date = new Date(),
  matchKey = false,
): boolean {
  const words = `${clean(what)} ${clean(question)}`.trim()
  if (!keyWords(words).length) return false
  const cutoff = now.getTime() - WONDER_REPEAT_MS
  const recent = (state.lookups ?? []).filter((l) => l && ms(l.at) > cutoff)
  if (!recent.length) return false
  const q = normQuestion(question)
  const thoughts = thoughtLines(state)
  for (const l of recent) {
    const lq = clean(l.question)
    const lw = clean(l.fromWonder?.what ?? '')
    if (q && ((lq && normQuestion(lq) === q) || (lw && normQuestion(lw) === q))) return true
    const asked = [lq, lw].filter(Boolean).join(' ')
    const all = [asked, clean(l.topic ?? ''), clean(l.title ?? '')].join(' ')
    if (!asked || !sharesKey(words, all)) continue
    if (matchKey) return true
    if (thoughts.some((t) => sharesKey(t, asked))) return true
  }
  return false
}

/** True when a recent lookup's question was already a thought of his. */
export function lookupMatchesThought(
  state: CreatureState,
  lookup: { at?: string; question?: string; fromWonder?: { what?: string } },
  now: Date = new Date(),
): boolean {
  if (!lookup || ms(lookup.at) <= now.getTime() - WONDER_REPEAT_MS) return false
  const asked = [clean(lookup.question), clean(lookup.fromWonder?.what ?? '')].filter(Boolean).join(' ')
  if (!asked) return false
  return thoughtLines(state).some((t) => sharesKey(t, asked))
}

/** One real, worthwhile question from a line of his or Corbin's words. */
function questionInText(text: unknown): string {
  const raw = clean(text)
  if (!raw) return ''
  if (isWorthwhileQuestion(raw)) return raw
  for (const part of raw.split(/(?<=[.!?])\s+/)) {
    const q = clean(part)
    if (isWorthwhileQuestion(q)) return q
  }
  return ''
}

/** One candidate question, from a real thought, a real wondering or Corbin. */
export type QuestionCandidate = QuestionCarry & { origin: 'thought' | 'wonder' | 'person' }

function fromWonder(w: WonderRecord, now: number): QuestionCandidate | null {
  const at = ms(w.at)
  if (!at || now - at > QUESTION_FRESH_MS) return null
  // Only an explicit question in his own words counts. A bare thing name is
  // not a question: never build "what is the <thing>?" from it.
  const explicit = clean((w as { question?: string }).question)
  if (!isWorthwhileQuestion(explicit)) return null
  const topic = plainTopicName((w as { topic?: string }).topic ?? '') || topicFromQuestion(explicit)
  return {
    at: new Date(at).toISOString(),
    question: explicit,
    query: explicit.replace(/\?/g, '').trim(),
    topic,
    fromWonder: { ...(w.id ? { id: w.id } : {}), at: w.at, what: w.what },
    origin: 'wonder',
  }
}

/**
 * The next real question he would look up, or null. A carried question comes
 * first; then a real question in his thought log or Corbin's words; then a
 * recent wondering that really asks one; then a real question in Corbin's
 * recent chat or letters. There is no fallback built from a topic name.
 */
export function nextQuestion(state: CreatureState, now: Date = new Date()): QuestionCandidate | null {
  const nowMs = now.getTime()
  // The rolling-hour cap comes first, even before a carried question: while
  // three lookups already sit in the past hour he does not walk to the cafe for
  // a lookup that would be refused.
  if (lookupCapReached(state, now)) return null
  const carry = state.questionCarry
  if (
    carry?.question &&
    carry?.topic &&
    isWorthwhileQuestion(carry.question) &&
    nowMs - ms(carry.at) <= 2 * HOUR
  ) {
    return { ...carry, origin: carry.fromWonder ? 'wonder' : 'thought' }
  }

  // Leave a short gap after a lookup so one visit is enough for a block, then
  // let a new real question pull him again; the same question stays skipped
  // below for two days.
  const lastLookupAt = ms(state.lookups?.slice(-1)[0]?.at)
  if (lastLookupAt && nowMs - lastLookupAt < LOOKUP_QUIET_MS) return null
  // A failed read (fallback) is not an answer: the same real question stays
  // open and can be tried again, including with the Wikipedia fallback.
  const lookedUp = new Set(
    (state.lookups ?? [])
      .filter((l) => l && !l.fallback && nowMs - ms(l.at) < QUESTION_FRESH_MS)
      .flatMap((l) => [clean(l.question).toLowerCase(), clean(l.fromWonder?.what ?? '').toLowerCase(), clean(l.topic ?? '').toLowerCase()])
      .filter(Boolean),
  )
  // A recent failed try is left alone for a few minutes, then it is open
  // again; meanwhile another failed real question can get its try.
  const recentFailed = new Set(
    (state.lookups ?? [])
      .filter((l) => l && l.fallback && nowMs - ms(l.at) < FAILED_RETRY_GAP_MS)
      .flatMap((l) => [clean(l.question).toLowerCase(), clean(l.fromWonder?.what ?? '').toLowerCase(), clean(l.topic ?? '').toLowerCase()])
      .filter(Boolean),
  )
  const blocked = (value: string): boolean => {
    const key = clean(value).toLowerCase()
    return Boolean(key) && (lookedUp.has(key) || recentFailed.has(key))
  }

  // 1. A real question in his own thought log (his line or Corbin's), newest first.
  const thoughtLog = [...(state.thoughtLog ?? [])].reverse()
  for (const t of thoughtLog) {
    if (!t) continue
    const question = questionInText(t.text)
    if (!question) continue
    const at = ms(t.at)
    if (!at || nowMs - at > QUESTION_FRESH_MS) continue
    if (blocked(question)) continue
    const topic = plainTopicName(t.topic ?? '') || topicFromQuestion(question)
    if (blocked(topic)) continue
    return {
      at: t.at,
      question,
      query: question.replace(/\?/g, '').trim(),
      topic,
      origin: t.from === 'person' ? 'person' : 'thought',
    }
  }

  // 2. A recent wondering that holds a real question in his own words.
  const wonders = wondersOf(state)
    .slice()
    .sort((a, b) => ms(b.at) - ms(a.at))
  for (const w of wonders) {
    const cand = fromWonder(w, nowMs)
    if (!cand) continue
    if (blocked(cand.question) || blocked(cand.topic) || blocked(w.what ?? '')) continue
    if (lookedUp.has(clean(w.what).toLowerCase())) continue
    return cand
  }

  // 3. A real world question in Corbin's recent chat or letters.
  const messages: { at: string; text: string }[] = []
  for (const c of (state as unknown as { chat?: { at?: string; from?: string; text?: string }[] }).chat ?? []) {
    if (c?.from === 'person' && c.at && c.text) messages.push({ at: c.at, text: c.text })
  }
  for (const l of state.letters ?? []) {
    if (l && l.at && l.text && (l as { from?: string }).from !== 'him') messages.push({ at: l.at, text: l.text })
  }
  messages.sort((a, b) => ms(b.at) - ms(a.at))
  for (const m of messages) {
    const at = ms(m.at)
    if (!at || nowMs - at > QUESTION_FRESH_MS) continue
    const question = questionInText(m.text)
    if (!question) continue
    if (blocked(question)) continue
    const topic = topicFromQuestion(question)
    if (blocked(topic)) continue
    return {
      at: new Date(at).toISOString(),
      question,
      query: question.replace(/\?/g, '').trim(),
      topic,
      origin: 'person',
    }
  }
  return null
}

/** Something real he can take to the computer: a question, or his own wondering or thought words. */
export type LookupIdea = {
  query: string
  question?: string
  topic?: string
  fromWonder?: { id?: string; at?: string; what?: string }
  source: string
  origin: 'thought' | 'wonder' | 'person'
}

/**
 * What he can really look up now, even without a prepared question.
 *
 * First a real question from nextQuestion. If there is none, a recent open
 * wondering or a recent real thought gives its own words, cleaned by
 * cleanLookupQuery. Nothing is invented; with no real words it returns null.
 */
export function lookupIdeaOf(state: CreatureState, now: Date = new Date()): LookupIdea | null {
  if (lookupCapReached(state, now)) return null
  const q = nextQuestion(state, now)
  if (q) {
    const query = cleanLookupQuery(String(q.query ?? q.question ?? ''))
    if (query) {
      return {
        query,
        ...(q.question ? { question: q.question } : {}),
        ...(q.topic ? { topic: q.topic } : {}),
        ...(q.fromWonder ? { fromWonder: q.fromWonder } : {}),
        source: String(q.question || query),
        origin: q.origin,
      }
    }
  }
  const nowMs = now.getTime()
  const lastLookupAt = ms(state.lookups?.slice(-1)[0]?.at)
  if (lastLookupAt && nowMs - lastLookupAt < LOOKUP_QUIET_MS) return null

  // A recent open wondering gives its own words, with no made-up question.
  const recentWonders = wondersOf(state)
    .slice()
    .sort((a, b) => ms(b.at) - ms(a.at))
  for (const w of recentWonders) {
    if (w.status && w.status !== 'open') continue
    const at = ms(w.at)
    if (!at || nowMs - at > QUESTION_FRESH_MS) continue
    const words = clean(w.what)
    const explicit = clean((w as { question?: string }).question)
    const asked = explicit && isWorthwhileQuestion(explicit) ? explicit : ''
    const source = asked || words || explicit
    const query = cleanLookupQuery(source)
    if (!query) continue
    if (lookupRepeatsWonder(state, words || source, explicit, now, true)) continue
    const topic = (asked ? topicFromQuestion(asked) : '') || plainTopicName(words) || query
    return {
      query,
      ...(asked ? { question: asked } : {}),
      topic,
      fromWonder: { ...(w.id ? { id: w.id } : {}), at: w.at, what: w.what },
      source,
      origin: 'wonder',
    }
  }

  // A recent real thought he already kept can also be looked up in its own words.
  const recentThoughts = [...(state.thoughtLog ?? [])]
    .filter((t) => Boolean(t && t.source !== 'lookup' && clean(t.text)))
    .sort((a, b) => ms(b.at) - ms(a.at))
  for (const t of recentThoughts) {
    const at = ms(t.at)
    if (at && nowMs - at > QUESTION_FRESH_MS) continue
    const source = clean(t.text)
    const query = cleanLookupQuery(source)
    if (!query || query.length < 2) continue
    const topic = plainTopicName(t.topic ?? '') || plainTopicName(query) || query
    if (lookupRepeatsWonder(state, source, '', now, true)) continue
    return { query, topic, source, origin: 'thought' }
  }
  return null
}

/**
 * Keep a real question he already thought in a recent decision but which was
 * not copied into the thought log. Only his exact words count, and only a
 * worthwhile question about the world.
 */
export function rescueThoughtQuestions(state: CreatureState, now: Date = new Date()): number {
  const decisions = (state.decisions ?? []) as { at?: string; think?: string; ok?: boolean }[]
  const calls = ((state as unknown as { calls?: { at?: string; response?: string }[] }).calls ?? []).slice(-6)
  const log = [...(state.thoughtLog ?? [])]
  const seen = new Set(log.map((t) => clean(t?.text).toLowerCase()))
  const cutoff = now.getTime() - QUESTION_FRESH_MS
  let added = 0
  const add = (raw: unknown, when: unknown): void => {
    const at = ms(String(when ?? ''))
    if (!at || at < cutoff) return
    const question = clean(raw)
    if (!isWorthwhileQuestion(question)) return
    const key = question.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    log.push({
      at: new Date(at).toISOString(),
      text: question,
      from: 'him',
      topic: topicFromQuestion(question),
      source: 'wonder',
    })
    added += 1
  }
  for (const d of decisions) {
    if (!d || d.ok === false) continue
    add(d.think, d.at)
  }
  // A question the model wrote in its thought line is his own even when the
  // chosen action was refused and the yard took another act.
  for (const c of calls) {
    if (!c || !c.at) continue
    try {
      const parsed = JSON.parse(String(c.response ?? '')) as { think?: unknown }
      add(parsed?.think, c.at)
    } catch {
      // not a JSON answer: nothing to keep
    }
  }
  if (added) {
    log.sort((a, b) => ms(a.at) - ms(b.at))
    state.thoughtLog = log.slice(-400)
  }
  return added
}

export function carryQuestion(state: CreatureState, q: QuestionCarry): QuestionCarry {
  state.questionCarry = {
    at: q.at,
    question: q.question,
    query: q.query,
    topic: q.topic,
    ...(q.fromWonder ? { fromWonder: q.fromWonder } : {}),
    ...(q.fromTopic ? { fromTopic: q.fromTopic } : {}),
  }
  return state.questionCarry
}

export function clearQuestionCarry(state: CreatureState): void {
  state.questionCarry = null
}

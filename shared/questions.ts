import type { CreatureState, QuestionCarry } from './types'
import { wondersOf, type WonderRecord } from './wonders'
import { isWorthwhileQuestion, plainTopicName, topicFromQuestion } from './thought-topics'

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

const ms = (iso?: string): number => {
  const t = Date.parse(String(iso ?? ''))
  return Number.isFinite(t) ? t : 0
}

const clean = (text: unknown): string => String(text ?? '').replace(/\s+/g, ' ').trim()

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

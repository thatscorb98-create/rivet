import type { CreatureState, QuestionCarry } from './types'
import { wondersOf, type WonderRecord } from './wonders'
import {
  OTHER_TOPIC,
  READ_TOPIC,
  WORLD_QUESTION_TOPIC,
  groupThoughts,
  isQuestionThought,
  liveThoughtsOf,
  plainTopicName,
  topicFromLookup,
  topicFromQuestion,
} from './thought-topics'

/**
 * The real question Rivet carries to the internet cafe.
 *
 * It comes only from what he really thinks or wonders: a question in his own
 * thought log, a wondering he wrote, or the real-life topic at the top of his
 * mind. A normal day's small things (the workbench, the notice board) never
 * become a question. Nothing is invented, and a question he has just looked up
 * is left alone for a while.
 */

const HOUR = 60 * 60 * 1000
const QUESTION_FRESH_MS = 48 * HOUR
const LOOKUP_QUIET_MS = 5 * 60 * 1000

const ms = (iso?: string): number => {
  const t = Date.parse(String(iso ?? ''))
  return Number.isFinite(t) ? t : 0
}

const clean = (text: unknown): string => String(text ?? '').replace(/\s+/g, ' ').trim()

/** A plain question for a real-life topic, using only the topic's own name. */
export function questionOfTopic(topic: string): string {
  const name = plainTopicName(topic) || clean(topic).toLowerCase()
  const known: Record<string, string> = {
    'the sky': 'why does the sky change color?',
    'the weather': 'what makes the weather change?',
    'the rain': 'where does the rain go?',
    'the snow': 'why does snow fall?',
    'the wind': 'where does the wind come from?',
    'the clouds': 'what are clouds made of?',
    'the water': 'where does the water go?',
    'the lake': 'what lives in the lake?',
    'the pond': 'what lives in a pond?',
    'the sea': 'why does the sea move?',
    'the river': 'where does a river go?',
    'the tree': 'how do trees grow?',
    'the garden': 'what makes a garden grow?',
    'the flowers': 'why do flowers open?',
    'the plants': 'how do plants drink water?',
    'the soil': 'what is soil made of?',
    'the birds': 'where do birds go at night?',
    'the animals': 'how do animals live through winter?',
    'the insects': 'what do bees do all day?',
    'the fish': 'how do fish breathe under water?',
    'the fox': 'where do foxes sleep?',
    'the cat': 'why do cats sleep so much?',
    'the dog': 'why do dogs bark?',
    'the house': 'how is a house built?',
    'the fire': 'how does a fire keep burning?',
    'the moon': 'why does the moon change shape?',
    'the sun': 'how does the sun move across the sky?',
    'the stars': 'why do stars shine at night?',
    'the night': 'why is the night dark?',
    'the seasons': 'why do the seasons change?',
    'the town': 'what do people do in a town?',
    'the people': 'why do people live together?',
    'the world': 'how big is the world?',
    'the mountains': 'how do mountains form?',
    'the forest': 'what lives in a forest?',
    'the grass': 'why is grass green?',
    'the reeds': 'why do reeds grow by water?',
    'the stones': 'where do stones come from?',
    'the food': 'where does bread come from?',
    'the music': 'why does music make me feel calm?',
    'the books': 'how is a story written?',
    'the letters': 'how does a letter travel?',
  }
  if (known[name]) return known[name]
  if (name === WORLD_QUESTION_TOPIC) return 'why is the sky blue?'
  return `what is there to know about ${name}?`
}

/** The plain real-life topic a wondering is about, or '' when it is furniture. */
export function wonderTopicOf(w: { what?: string; text?: string }): string {
  const what = clean(w.what || w.text)
  if (!what) return ''
  const topic = topicFromLookup(what)
  if (!topic || topic === READ_TOPIC || topic === WORLD_QUESTION_TOPIC) return ''
  return topic
}

/** One candidate question, from his real thoughts or wonderings. */
export type QuestionCandidate = QuestionCarry & { origin: 'thought' | 'wonder' | 'topic' }

function fromWonder(w: WonderRecord, now: number): QuestionCandidate | null {
  const at = ms(w.at)
  if (!at || now - at > QUESTION_FRESH_MS) return null
  const explicit = clean((w as { question?: string }).question)
  if (explicit && isQuestionThought(explicit)) {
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
  const what = clean(w.what || w.text)
  if (!isQuestionThought(what)) {
    const topic = wonderTopicOf(w)
    if (!topic) return null
    return {
      at: new Date(at).toISOString(),
      question: `what is ${what}?`,
      query: what.replace(/^the\s+/i, '').trim(),
      topic,
      fromWonder: { ...(w.id ? { id: w.id } : {}), at: w.at, what: w.what },
      origin: 'wonder',
    }
  }
  return null
}

/**
 * The next real question he would look up, or null. A carried question comes
 * first; then a question in his thought log; then a recent wondering about a
 * real thing; then the real-life topic at the top of his list.
 */
export function nextQuestion(state: CreatureState, now: Date = new Date()): QuestionCandidate | null {
  const nowMs = now.getTime()
  const carry = state.questionCarry
  if (carry?.question && carry?.topic && nowMs - ms(carry.at) <= 2 * HOUR) {
    return { ...carry, origin: carry.fromWonder ? 'wonder' : carry.fromTopic ? 'topic' : 'thought' }
  }

  // Leave a short gap after a lookup so one visit is enough for a block, then
  // let a new real question pull him again; the same question stays skipped
  // below for two days.
  const lastLookupAt = ms(state.lookups?.slice(-1)[0]?.at)
  if (lastLookupAt && nowMs - lastLookupAt < LOOKUP_QUIET_MS) return null
  const lookedUp = new Set(
    (state.lookups ?? [])
      .filter((l) => l && nowMs - ms(l.at) < QUESTION_FRESH_MS)
      .flatMap((l) => [clean(l.question).toLowerCase(), clean(l.fromWonder?.what ?? '').toLowerCase(), clean(l.topic ?? '').toLowerCase()])
      .filter(Boolean),
  )

  // 1. A real question in his own thought log, newest first.
  const thoughtLog = [...(state.thoughtLog ?? [])].reverse()
  for (const t of thoughtLog) {
    if (!t || t.from === 'person' || !isQuestionThought(t.text ?? '')) continue
    const at = ms(t.at)
    if (!at || nowMs - at > QUESTION_FRESH_MS) continue
    const question = clean(t.text)
    if (lookedUp.has(question.toLowerCase())) continue
    const topic = plainTopicName(t.topic ?? '') || topicFromQuestion(question)
    if (lookedUp.has(topic.toLowerCase())) continue
    return {
      at: t.at,
      question,
      query: question.replace(/\?/g, '').trim(),
      topic,
      origin: 'thought',
    }
  }

  // 2. A recent wondering of his about a real thing, newest first.
  const wonders = wondersOf(state)
    .slice()
    .sort((a, b) => ms(b.at) - ms(a.at))
  for (const w of wonders) {
    if (lookedUp.has(clean(w.what).toLowerCase())) continue
    const cand = fromWonder(w, nowMs)
    if (!cand) continue
    if (lookedUp.has(cand.topic.toLowerCase()) && !cand.fromWonder) continue
    if (state.lookups?.some((l) => l.fromWonder?.what && clean(l.fromWonder.what).toLowerCase() === clean(w.what).toLowerCase())) continue
    return cand
  }

  // 3. The real-life topic at the top of his list.
  const topics = groupThoughts(state, liveThoughtsOf(state, now), undefined, now)
  for (const top of topics) {
    if (top.name === OTHER_TOPIC) continue
    const real = topicFromLookup(top.name) === top.name
    if (!real) continue
    if (lookedUp.has(top.name.toLowerCase())) continue
    return {
      at: now.toISOString(),
      question: questionOfTopic(top.name),
      query: top.name.replace(/^the\s+/i, '').trim(),
      topic: top.name,
      fromTopic: top.name,
      origin: 'topic',
    }
  }
  return null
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

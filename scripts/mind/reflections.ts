import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { askNvidia, lineStopped, type ModelCall } from './model'
import {
  OTHER_TOPIC,
  TOPIC_FADE_MS,
  groupThoughts,
  liveThoughtsOf,
  setTopicReflection,
  topicRecordOf,
  touchTopic,
  type ThoughtTopic,
} from '../../shared/thought-topics'

/**
 * The short reflection on a topic.
 *
 * When a topic reaches the top of his list, or once a day for the top one,
 * Rivet writes one line in his own words about why it keeps coming back. The
 * model sees only real thoughts from that topic. Every word of its line is
 * checked against those thoughts; an invented thing is refused. If the model
 * cannot answer, the line is made from his own newest thought on the topic,
 * quoted exactly, so the reflection is never made up.
 */

const DAY_MS = 24 * 60 * 60 * 1000

const ms = (iso?: string): number => {
  const t = Date.parse(String(iso ?? ''))
  return Number.isFinite(t) ? t : 0
}

const clean = (text: unknown): string => String(text ?? '').replace(/\s+/g, ' ').trim()

const STOP = new Set(
  (
    'the a an and or but so for of in on at to from by with as that this these those it its is are was were be been ' +
    'being has have had do does did will would can could may might must shall should still not no i me my we our you ' +
    'your he she they them his her their there here when where what who how why if then than while after before over ' +
    'under near up down out off into onto about through across just only also very more most some any all each every ' +
    'other another such own same new old one two'
  ).split(/\s+/),
)

/** A rough stem, so "returns" matches "return" and "changing" matches "change". */
function stem(word: string): string {
  let w = word.toLowerCase().replace(/[^a-z]/g, '')
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3)
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2)
  else if (w.length > 4 && w.endsWith('es')) w = w.slice(0, -2)
  else if (w.length > 3 && w.endsWith('s')) w = w.slice(0, -1)
  return w
}

const stemsOf = (text: string): string[] =>
  clean(text)
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map(stem)
    .filter(Boolean)

/** Common words a reflection can use without inventing anything. */
const COMMON = new Set(
  (
    'keep keeps kept keeping come comes coming came back return returns returning again always still every time often ' +
    'why because think thinking thought notice notices noticed draw draws drawn pull pulls toward towards remind reminds ' +
    'reminded feel feels felt make makes made look looks looking see sees saw watch watching want wants wonder wonders ' +
    'wondering thing things something nothing more than when where there here same way ways first last lately again ' +
    'about with from into that this these those they them their it its and but for because so then than as at in on to'
  )
    .split(/\s+/)
    .map(stem),
)

/**
 * True when a reflection is short, plain, in first person, and every real word
 * in it comes from his own thoughts about the topic.
 */
export function reflectionIsGrounded(line: string, topic: string, thoughts: { text: string }[]): boolean {
  const text = clean(line).replace(/^["'`]+|["'`]+$/g, '')
  if (!text) return false
  if (text.length < 12 || text.length > 220) return false
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length < 4 || words.length > 32) return false
  if (/\?\s*$/.test(text)) return false
  if (/\b(as an ai|language model|i am an ai|i'm an ai|assistant)\b/i.test(text)) return false
  if (/\b(meaning of life|my purpose)\b/i.test(text)) return false
  const source = new Set<string>([...stemsOf(topic)])
  for (const t of thoughts) {
    for (const s of stemsOf(t.text)) source.add(s)
  }
  const realThoughts = new Set<string>()
  for (const t of thoughts) for (const s of stemsOf(t.text)) realThoughts.add(s)
  if (!realThoughts.size) return false
  let touchesThought = false
  for (const w of words) {
    const s = stem(w)
    if (!s || s.length < 3 || STOP.has(w.toLowerCase())) continue
    if (COMMON.has(s)) continue
    if (!source.has(s)) return false
    if (realThoughts.has(s)) touchesThought = true
  }
  return touchesThought
}

/** His own newest line on the topic, quoted exactly, when no model line is safe. */
export function reflectionFallback(topic: string, thoughts: { text: string }[]): string {
  const last = clean(thoughts[0]?.text ?? '')
  if (!last) return `I keep coming back to ${topic}.`
  const quoted = last.length > 120 ? `${last.slice(0, last.lastIndexOf(' ', 120)).replace(/[,;:]+$/, '')}` : last.replace(/[.!?]+$/, '')
  return `I keep coming back to ${topic}. Lately I wrote: "${quoted}."`.slice(0, 220)
}

export function reflectionPrompt(topic: string, thoughts: { text: string }[]): { system: string; user: string } {
  const list = thoughts
    .slice(0, 6)
    .map((t, i) => `${i + 1}. ${clean(t.text)}`)
    .join('\n')
  return {
    system:
      'You are Rivet, a quiet robot Pino-bird who lives in a small computer world and thinks plainly about his yard and his life. You write one short line in your own first-person voice ' +
      'about why a topic keeps coming back to you. Use ONLY the real thoughts given below. Do not invent events, facts or feelings. ' +
      'Do not write as an assistant. Reply with JSON only: {"reflection":"one short sentence, 28 words or fewer"}.',
    user: `Topic: ${topic}\nYour real thoughts about it, newest first:\n${list}\n\nWhy does this keep coming back to you? Write one short line in your own words, from these thoughts only.`,
  }
}

function jsonOf(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const got = JSON.parse(raw.slice(start, end + 1)) as unknown
    return got && typeof got === 'object' ? (got as Record<string, unknown>) : null
  } catch {
    return null
  }
}

type AskFn = (system: string, user: string, kind: 'decision') => Promise<Pick<ModelCall, 'text' | 'error' | 'tokens' | 'model'>>

export type ReflectionResult = {
  topic: string
  reflection: string
  source: 'model' | 'own'
  count: number
}

/** The topic that needs a new reflection now, if any: new top, or once a day. */
export function topicNeedingReflection(
  state: CreatureState,
  now: Date,
  topics?: ThoughtTopic[],
): { topic: ThoughtTopic; reason: 'top' | 'daily' } | null {
  const list = topics ?? groupThoughts(state, liveThoughtsOf(state, now), undefined, now)
  const top = list.find((t) => t.name !== OTHER_TOPIC)
  if (!top) return null
  const rec = topicRecordOf(state, top.name)
  const changed = state.topTopic !== top.name
  const missing = !rec?.reflection || !rec?.reflectionAt
  const stale = !rec?.reflectionAt || now.getTime() - ms(rec.reflectionAt) >= DAY_MS
  if (changed || missing) return { topic: top, reason: 'top' }
  if (stale) return { topic: top, reason: 'daily' }
  return null
}

/** Keep the topic records in step with the real thoughts, dropping faded ones. */
export function syncTopicRecords(state: CreatureState, now: Date): void {
  const lines = liveThoughtsOf(state, now)
  const topics = groupThoughts(state, lines, undefined, now)
  const cutoff = now.getTime() - TOPIC_FADE_MS
  if (Array.isArray(state.topics)) {
    state.topics = state.topics.filter((t) => t && (!ms(t.lastAt) || ms(t.lastAt) > cutoff))
  } else {
    state.topics = []
  }
  for (const t of topics) {
    if (t.name === OTHER_TOPIC) continue
    touchTopic(state, t.name, t.latestAt)
  }
}

/**
 * Reflect once when the top topic is new, or once a day. The model line is
 * accepted only when it is grounded in his real thoughts; otherwise his own
 * newest thought on the topic is quoted, exactly, and no line is invented.
 */
export async function refreshTopicReflections(
  state: CreatureState,
  soul: Soul,
  now: Date,
  deps: { ask?: AskFn } = {},
): Promise<ReflectionResult | null> {
  syncTopicRecords(state, now)
  const lines = liveThoughtsOf(state, now)
  const topics = groupThoughts(state, lines, undefined, now)
  const need = topicNeedingReflection(state, now, topics)
  if (!need) return null
  const topic = need.topic
  let line = ''
  let source: ReflectionResult['source'] = 'own'
  const prompt = reflectionPrompt(topic.name, topic.thoughts)
  const ask = deps.ask ?? ((system, user, kind) => askNvidia(system, user, kind))
  let call: Pick<ModelCall, 'text' | 'error' | 'tokens' | 'model'> | null = null
  try {
    call = await ask(prompt.system, prompt.user, 'decision')
  } catch (err) {
    call = { text: null, error: String((err as Error)?.message ?? err), tokens: undefined, model: null }
  }
  if (lineStopped() || call?.error === 'dropped for a line') return null
  if (call?.tokens) {
    soul.runs.tokensIn += call.tokens.in ?? 0
    soul.runs.tokensOut += call.tokens.out ?? 0
  }
  if (call?.model) soul.runs.lastModel = call.model
  if (call?.text) {
    const got = jsonOf(call.text)
    const raw = typeof got?.reflection === 'string' ? clean(got.reflection) : ''
    if (raw && reflectionIsGrounded(raw, topic.name, topic.thoughts)) {
      line = raw
      source = 'model'
    } else {
      console.log(`::warning::reflection on ${topic.name} was refused: not grounded in his real thoughts. Using his own line.`)
    }
  }
  if (!line) line = reflectionFallback(topic.name, topic.thoughts)
  const rec = setTopicReflection(state, topic.name, line, now.toISOString(), topic.count)
  if (!rec) return null
  state.topTopic = topic.name
  state.events = [
    ...(state.events ?? []),
    {
      at: now.toISOString(),
      kind: 'memory' as const,
      text: `reflection on ${topic.name} (${need.reason}, ${source}): ${line}`,
    },
  ].slice(-80)
  return { topic: topic.name, reflection: line, source, count: topic.count }
}

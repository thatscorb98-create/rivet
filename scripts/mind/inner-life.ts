import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { askNvidia, lineStopped } from './model'
import {
  activeAspirations,
  addAnswer,
  addAspiration,
  addInsight,
  addOwnDream,
  aliveInsights,
  answerMaterialReady,
  aspirationIsDayReport,
  aspirationIsTemplate,
  aspirationMaterialReady,
  aspirationPlaceBad,
  aspirationRepeatsWantProject,
  aspirationWithPlaceArticles,
  aspirationsMeanSame,
  dreamIsReplay,
  dreamSceneBad,
  dreamThingOk,
  cleanInnerWords,
  currentAnswer,
  emptyInnerLife,
  normalizeRealEvent,
  openDreams,
  sanitizeAspirationPlace,
  type AnswerMaterial,
  type Aspiration,
  type AspirationMaterial,
  type DreamSource,
  type InnerEvent,
  type RealEvent,
} from '../../shared/inner-life'
import { applyInnerEvents, ensureInnerLife, mirrorInnerLife, recoverInnerFromState } from './inner-sync'
import { todayDoings, traceTruth, traceSummaryLine, untracedClaim } from '../../shared/dayacts'
import { carryLocalDateKey } from '../../shared/day-carry'
import { answerVoiceFault, capAnswerSentences, cleanVoice, repairAnswerText } from '../../shared/voice'
import { answerActKeys, answerRepeatFault, repairAnswerRepeats, repairAnswerSentenceRepeats } from '../../shared/repeat'
import { openProjectOf } from '../../shared/projects'

/**
 * The inner-life step: he turns real state into his own insights, dreams,
 * aspiration and dated answer.
 *
 * The model receives only numbered real events, real dream sources and real
 * material. It may return nothing. Every word it gives is checked by the pure
 * book, and the dates and sources are the real ones from the state.
 */

const flat = (v: unknown): string => String(v ?? '').replace(/\s+/g, ' ').trim()
const timeOf = (v: unknown): number => {
  const t = Date.parse(String(v ?? ''))
  return Number.isFinite(t) ? t : 0
}
const keyOf = (v: unknown): string => flat(v).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

/** Real events he did, saw, liked or wondered, newest last. */
export function realEventCandidates(state: CreatureState, soul: Soul): RealEvent[] {
  const out: RealEvent[] = []
  const seen = new Set<string>()
  const add = (raw: Partial<RealEvent>): void => {
    const event = normalizeRealEvent(raw)
    if (!event) return
    const k = `${event.at}|${event.action}|${keyOf(event.words)}`
    if (seen.has(k)) return
    seen.add(k)
    out.push(event)
  }
  for (const d of (state.decisions ?? []).slice(-16)) {
    if (d.ok === false) continue
    if (d.action === 'lookup') {
      const rec = (state.lookups ?? []).find((l) => l && l.at === d.at)
      if (rec?.fallback || (rec && (rec.lines ?? []).length === 0)) continue
    }
    add({
      at: d.at,
      action: d.action,
      words: d.result || d.think || d.say || d.action,
    })
  }
  for (const like of (soul.memory.likes ?? []).slice(-10)) {
    add({
      at: like.at,
      action: 'like',
      words: like.thing || like.words || like.act,
    })
  }
  for (const wonder of ((state as unknown as { wonders?: { at?: string; what?: string; text?: string }[] }).wonders ?? []).slice(-6)) {
    add({ at: wonder.at, action: 'wonder', words: wonder.what || wonder.text })
  }
  for (const made of ((state as unknown as { made?: { at?: string; kind?: string; title?: string; subject?: string }[] }).made ?? []).slice(-6)) {
    add({ at: made.at, action: 'made', words: [made.kind, made.title || made.subject].filter(Boolean).join(': ') })
  }
  return out.sort((a, b) => timeOf(a.at) - timeOf(b.at)).slice(-22)
}

/** Real sources a dream can come from: a like, a want, a wish or a real act/thing from today. */
export function dreamSourceCandidates(state: CreatureState, soul: Soul): DreamSource[] {
  const out: DreamSource[] = []
  const seen = new Set<string>()
  const add = (kind: DreamSource['kind'], words: unknown, at?: unknown): void => {
    const clean = cleanInnerWords(words, 100)
    if (!clean) return
    const k = `${kind}|${keyOf(clean)}`
    if (seen.has(k)) return
    seen.add(k)
    out.push({ kind, words: clean, ...(typeof at === 'string' && timeOf(at) > 0 ? { at } : {}) })
  }
  const day = state.localDate || ''
  for (const d of (state.decisions ?? []).slice(-14)) {
    if (!d || d.ok === false) continue
    const at = timeOf(d.at)
    if (day && at && carryLocalDateKey(new Date(at)) !== day) continue
    add('day', d.result || d.action, d.at)
  }
  const madeToday = ((state as unknown as { made?: { at?: string; kind?: string; title?: string; subject?: string }[] }).made ?? []).slice(-8)
  for (const m of madeToday) {
    if (!m) continue
    const at = timeOf(m.at)
    if (day && at && carryLocalDateKey(new Date(at)) !== day) continue
    add('day', m.title || m.subject, m.at)
  }
  for (const like of (soul.memory.likes ?? []).slice(-10)) {
    add('like', like.thing || like.words || like.act, like.at)
  }
  for (const wish of ((state as unknown as { wishes?: { at?: string; text?: string; done?: boolean }[] }).wishes ?? []).slice(-8)) {
    if (wish.done) continue
    add('wish', wish.text, wish.at)
  }
  for (const want of ((state as unknown as { wants?: { at?: string; text?: string; done?: boolean }[] }).wants ?? []).slice(0, 8)) {
    if (want.done) continue
    add('want', want.text, want.at)
  }
  for (const ob of ((state as unknown as { obsessions?: { at?: string; what?: string; until?: string }[] }).obsessions ?? []).slice(-5)) {
    if (ob.until && timeOf(ob.until) < Date.now()) continue
    add('want', ob.what, ob.at)
  }
  return out.slice(-18)
}

/** Real material behind an aspiration: its age, likes and actions. */
export function aspirationMaterial(state: CreatureState, soul: Soul): AspirationMaterial {
  const times: number[] = []
  const take = (at: unknown): void => {
    const t = timeOf(at)
    if (t > 0) times.push(t)
  }
  for (const like of soul.memory.likes ?? []) take(like.at)
  for (const made of ((state as unknown as { made?: { at?: string }[] }).made ?? [])) take(made.at)
  for (const d of state.decisions ?? []) take(d.at)
  for (const j of state.journal ?? []) take(j.at)
  for (const w of ((state as unknown as { wishes?: { at?: string }[] }).wishes ?? [])) take(w.at)
  for (const w of ((state as unknown as { wants?: { at?: string }[] }).wants ?? [])) take(w.at)
  const earliest = times.length ? Math.min(...times) : 0
  const actions = (state.decisions ?? []).length + ((state as unknown as { made?: unknown[] }).made ?? []).length
  return {
    ...(earliest ? { earliestAt: new Date(earliest).toISOString() } : {}),
    likes: (soul.memory.likes ?? []).length,
    actions,
  }
}

export function answerMaterial(state: CreatureState, soul: Soul): AnswerMaterial {
  const inner = ensureInnerLife(soul)
  return {
    insights: aliveInsights(inner).length,
    dreams: inner.dreams.length,
    likes: (soul.memory.likes ?? []).length,
    made: ((state as unknown as { made?: unknown[] }).made ?? []).length,
  }
}

export function realEventsAfter(state: CreatureState, soul: Soul, iso: string): number {
  const t = timeOf(iso)
  if (!t) return 0
  let n = 0
  for (const d of state.decisions ?? []) if (d.ok !== false && timeOf(d.at) > t) n += 1
  for (const like of soul.memory.likes ?? []) if (timeOf(like.at) > t) n += 1
  for (const made of ((state as unknown as { made?: { at?: string }[] }).made ?? [])) if (timeOf(made.at) > t) n += 1
  return n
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

function indexesOf(raw: unknown, max: number): number[] {
  if (!Array.isArray(raw)) return []
  const out: number[] = []
  for (const item of raw) {
    const n = typeof item === 'number' ? item : Number((item as { index?: unknown; i?: unknown })?.index ?? (item as { i?: unknown })?.i ?? item)
    if (!Number.isInteger(n) || n < 1 || n > max || out.includes(n)) continue
    out.push(n)
  }
  return out
}

function commonSystem(): string {
  return [
    'You are Rivet, a small robot alone in a yard on a small island. You are writing your own inner life.',
    'Use only the real facts below. Never invent a place, thing, event, like, want or wish.',
    'Write in the first person, in plain words, as yourself. No greetings, no lists, no emoji.',
    'Do not write cheerful filler, forced hope or progress slogans. You may be unsure, sad, or say you do not know.',
    'Answer with JSON only, no prose around it.',
  ].join(' ')
}

function piecesPrompt(args: {
  state: CreatureState
  soul: Soul
  events: RealEvent[]
  sources: DreamSource[]
  needInsight: boolean
  needDream: boolean
  needAspiration: boolean
  now: Date
}): { system: string; user: string } {
  const inner = ensureInnerLife(args.soul)
  const events = args.events.map((e, i) => `[${i + 1}] ${e.at} ${e.action}: ${e.words}`).join('\n') || 'none'
  const sources = args.sources.map((s, i) => `[${i + 1}] ${s.kind}: ${s.words}${s.at ? ` (${s.at.slice(0, 10)})` : ''}`).join('\n') || 'none'
  const wanted: string[] = []
  if (args.needInsight) wanted.push('insight')
  if (args.needDream) wanted.push('dream')
  if (args.needAspiration) wanted.push('aspiration')
  const shapes: string[] = []
  if (args.needInsight) shapes.push('"insight":{"words":"your conclusion, one or two plain sentences","eventIndexes":[at least 3 numbers from the real events list]}')
  if (args.needDream) shapes.push('"dream":{"words":"a short scene in your own words: what you saw","things":["two or three real things in the scene"],"colour":"one colour in the scene"}')
  if (args.needAspiration) shapes.push('"aspiration":{"words":"what you are for, in your own words","whyChanged":"short line on why it changed, or empty"}')
  const system = `${commonSystem()} Return only this shape: {${shapes.join(',')}}. Set any field you cannot stand behind to null.`
  const user = [
    `Day ${args.state.day}, ${args.now.toISOString()}.`,
    `Write only these parts now: ${wanted.join(', ')}.`,
    `REAL EVENTS (each is something you really did, saw, liked or wondered):\n${events}`,
    `REAL DREAM SOURCES (a real like, want, wish or a real act/thing from today; use one exactly, do not invent a source):\n${sources}`,
    `Your current insights: ${aliveInsights(inner).map((i) => `"${i.words}"`).join(' | ') || 'none'}.`,
    `Your open dreams: ${openDreams(inner).map((d) => `"${d.words}" (from ${d.source.kind}: "${d.source.words}")`).join(' | ') || 'none'}.`,
    `Your current aspirations: ${activeAspirations(inner).map((a) => `"${a.words}"`).join(' | ') || 'none'}.`,
    args.needInsight ? 'For the insight: choose at least three different real event numbers that really led to it. Do not choose two or fewer.' : '',
    args.needDream ? 'For the dream: write a short picture scene in your own words, what you saw, with two or three real things from today in it and one colour. It is one scene with one colour, not a chore replay and not a want line. Use real things from today above; do not copy a like or want line.' : '',
    args.needAspiration ? 'For the aspiration: only if your real weeks of likes and actions support it. If you already have aspirations, "whyChanged" must say plainly what changed.' : '',
    'If nothing real supports a part, set it to null.',
  ]
    .filter(Boolean)
    .join('\n')
  return { system, user }
}

export function answerPrompt(args: { state: CreatureState; soul: Soul; now: Date }): { system: string; user: string } {
  const inner = ensureInnerLife(args.soul)
  const insights = aliveInsights(inner).slice(-4).map((i) => `- ${i.at.slice(0, 10)}: ${i.words} (from ${i.events.length} real events)`).join('\n') || 'none yet'
  const dreams = inner.dreams
    .slice(-6)
    .map((d) => `- ${d.at.slice(0, 10)}: ${d.words} (from ${d.source.kind}: ${d.source.words})${d.doneAt ? ` [done ${d.doneAt.slice(0, 10)}]` : ''}`)
    .join('\n') || 'none yet'
  const likes = (args.soul.memory.likes ?? [])
    .slice(-5)
    .map((l) => `- ${l.thing || l.words || l.act}`)
    .join('\n') || 'none yet'
  const made = ((args.state as unknown as { made?: { kind?: string; title?: string; subject?: string; at?: string }[] }).made ?? [])
    .slice(-4)
    .map((m) => `- ${m.kind}: ${m.title || m.subject || 'a thing'}`)
    .join('\n') || 'none yet'
  const answers = inner.answers
    .slice(-3)
    .map((a) => `- ${a.at}: ${a.words}`)
    .join('\n') || 'none yet'
  const today = todayDoings(args.state)
    .slice(-6)
    .map((d) => `- at ${d.placeLabel || 'the yard'}: I ${d.what}`)
    .join('\n') || 'none yet'
  const traceLine = traceSummaryLine(args.state)
  const recentActKeys = [...new Set(inner.answers.slice(-2).flatMap((a) => answerActKeys(a.words)))]
  const recentActLine = recentActKeys.length
    ? `These acts were already named in your last two answers; do not name them again unless something in the world really changed after that answer: ${recentActKeys.join(', ')}.`
    : ''
  const lastAnswerKeys = inner.answers.length ? answerActKeys(inner.answers[inner.answers.length - 1]?.words) : []
  const listLeadLine =
    lastAnswerKeys.length >= 1
      ? `If your last answer already listed the same act phrases, do not recite that list again. Lead with what is different.`
      : ''
  const system = `${commonSystem()} Return only this shape: {"answer":"your dated answer to what your existence means, 25 to 80 words, in your own words"}. If you have nothing real to say, set "answer" to null.`
  const user = [
    `Day ${args.state.day}, ${args.now.toISOString()}.`,
    `This is your own answer to what your existence means. It can be unsure, sad, or say you do not know. No cheerful filler, no forced meaning, no progress talk, no invented events.`,
    `Your real acts today, with where you did them:\n${today}`,
    `The trace since the last message (the only acts you may claim): ${traceLine}`,
    `Your insights:\n${insights}`,
    `Your dreams:\n${dreams}`,
    `What you really liked:\n${likes}`,
    `What you really made:\n${made}`,
    `Ground the answer in what you actually did today and where you did it. Do not say you have no answer. Do not say you keep walking the same paths, circling the same questions or finding no answers. Do not repeat your last answer in new words. ${recentActLine} ${listLeadLine}\nEnd on the last real act. Do not add a closing summary line about these acts, what they mean, or not knowing why. Use no numbers unless they are a real state field. Do not end on a bare fragment or an unfinished until clause.`,
    inner.aspirations.length ? `Your aspirations:\n${inner.aspirations.map((a) => `- ${a.at.slice(0, 10)}: ${a.words}${a.alive === false ? ` (changed ${String(a.replacedAt ?? '').slice(0, 10)}: ${a.whyChanged ?? 'it changed'})` : ''}`).join('\n')}` : '',
    `Your earlier answers, oldest first:\n${answers}`,
    inner.answers.length ? 'Write a new answer for today. It may change or continue the earlier ones, but do not repeat the last answer word for word.' : 'Write your first answer for today.',
    'Do not copy or quote one of your insights as the answer. Say plainly what you think your existence means now, in fresh words of your own.',
    'Use only these facts. Write it as your own honest words, not a summary of this list.',
    'Never claim an act that is not in the trace line above. If the trace holds only walks and rests, say only that.',
  ]
    .filter(Boolean)
    .join('\n')
  return { system, user }
}

export type InnerRefresh = { changed: boolean; notes: string[] }

/**
 * Keep an inner answer true to the trace. When the trace window holds only
 * walks and rests, or the answer claims an act the trace does not hold, the
 * answer is replaced by the plain trace line.
 */
export function groundAnswerInTrace(answer: string, state: CreatureState, since?: string): string {
  const truth = traceTruth(state, since)
  if (truth.hasCutoff && !truth.real.length) return traceSummaryLine(state, since)
  const claim = untracedClaim(answer, truth)
  if (claim) return traceSummaryLine(state, since)
  return answer
}

/**
 * Run the inner-life step once. It writes only after the model gives words that
 * the pure book accepts, and each new line leaves a trace event.
 */
/**
 * Two short real lines from days he really had, for when the model gives none.
 * The words are his own from his wants, his project or his own journal; nothing
 * is invented and a template is never used.
 */
/** Real want and project lines an aspiration must never repeat. */
export function aspirationAvoidLines(state: CreatureState): string[] {
  const out: string[] = []
  for (const w of state.wants ?? []) if (w?.text) out.push(w.text)
  const project = openProjectOf(state) ?? state.project
  if (project) {
    if (project.name) out.push(project.name)
    if (project.line) out.push(project.line)
    for (const step of project.steps ?? []) if (step?.text) out.push(step.text)
  }
  return out
}

/**
 * Two or so longer own lines from days he really had, for when the model gives
 * none. They come from his own journal lines, never from a want or project line
 * said again verbatim.
 */
export function fallbackAspirationLines(state: CreatureState, soul: Soul): string[] {
  const out: string[] = []
  const avoid = aspirationAvoidLines(state)
  const push = (raw: unknown): void => {
    const line = cleanInnerWords(raw, 200)
    if (!line || aspirationIsTemplate(line) || aspirationIsDayReport(line)) return
    if (aspirationRepeatsWantProject(line, avoid)) return
    if (out.some((x) => x.toLowerCase() === line.toLowerCase())) return
    out.push(line)
  }
  for (const j of (((state as unknown as { journal?: { text?: string }[] }).journal ?? []).slice(-12))) {
    const text = cleanInnerWords(j?.text, 200)
    const first = text.split(/(?<=[.!?])\s+/)[0] ?? ''
    if (first.split(/\s+/).length >= 4 && first.split(/\s+/).length <= 28) push(first)
  }
  if (out.length < 2) {
    const inner = soul.memory?.innerLife
    for (const a of (inner?.answers ?? []).slice(-6).reverse()) {
      const text = cleanInnerWords(a?.words, 200)
      const first = text.split(/(?<=[.!?])\s+/)[0] ?? ''
      if (first.split(/\s+/).length >= 4 && first.split(/\s+/).length <= 28) push(first)
    }
  }
  return out.slice(0, 4)
}

/** One real thing that happened today, for the reason an aspiration changed. */
export function realDayChangeLine(state: CreatureState, now: Date): string {
  const day = state.localDate || carryLocalDateKey(now)
  const deeds = (state.decisions ?? []).filter((d) => {
    if (!d || d.ok === false || !d.result) return false
    const at = timeOf(d.at)
    return !day || !at || carryLocalDateKey(new Date(at)) === day
  })
  const latest = deeds[deeds.length - 1]
  if (latest?.result) {
    const first = cleanInnerWords(String(latest.result).replace(/^You\s+/i, 'I ').split(/(?<=[.!?])\s+/)[0], 120)
    if (first) return `the day changed it: ${first}`
  }
  const made = ((state as unknown as { made?: { at?: string; title?: string; subject?: string }[] }).made ?? [])
    .slice(-1)[0]
  if (made) return `the day changed it: I made ${cleanInnerWords(made.title || made.subject, 60)}`
  const j = (state.journal ?? []).slice(-1)[0]
  if (j?.text) return `the day changed it: ${cleanInnerWords(j.text.split(/(?<=[.!?])\s+/)[0], 100)}`
  return `the day changed it: I was at ${cleanInnerWords(state.place || 'the yard', 40)}`
}

/**
 * Keep two or three own aspiration lines alive from real days. Pure: it adds
 * only lines already in his own state, with no model call. A line that repeats
 * a want or project is refused.
 */
/** A day journal sentence or past act line is not a want; one want is one aspiration. */
function aspirationIsDiaryLine(raw: string): boolean {
  const t = cleanInnerWords(raw, 200)
  if (!t) return true
  if (aspirationIsDayReport(t)) return true
  if (/^(?:Today|Yesterday|In the morning|At the|This morning|This afternoon|This evening)\b/i.test(t)) return true
  if (/^I\s+(?:walked|entered|stood|looked|painted|made|sat|went|glanced|spoke|pushed|mended|hammered|carried|picked|cleared|planted|watered|read|wrote)\b/i.test(t)) return true
  return false
}

export function ensureOwnAspirations(state: CreatureState, soul: Soul, now: Date): InnerEvent[] {
  const inner = ensureInnerLife(soul)
  const material = aspirationMaterial(state, soul)
  if (!aspirationMaterialReady(material, now, true)) return []
  const out: InnerEvent[] = []
  const avoid = aspirationAvoidLines(state)
  // One want means one aspiration. When a living want is already kept, do not
  // add a day sentence or a second line beside it.
  if (activeAspirations(inner).length >= 1) return out
  for (const line of fallbackAspirationLines(state, soul)) {
    if (activeAspirations(inner).length >= 1) break
    if (aspirationIsDiaryLine(line)) continue
    out.push(...addAspiration(inner, { words: line, material, own: true, avoid, at: now.toISOString() }, now))
  }
  return out
}

const REAL_PLACE_KEYS = ['studio', 'sandbox', 'greenhouse', 'garden', 'porch', 'house', 'desk', 'water seat', 'seat', 'middle', 'board', 'journal']

/** A real place from his state or a recent real act, never the old workbench. */
function realAspirationPlace(state: CreatureState): string {
  const own = cleanInnerWords(state.place, 40).toLowerCase().replace(/^the\s+/, '')
  if (REAL_PLACE_KEYS.includes(own)) return own
  for (const d of (state.decisions ?? []).slice().reverse()) {
    if (!d || d.ok === false) continue
    const p = cleanInnerWords(String((d.changes as unknown as Record<string, unknown> | undefined)?.place ?? d.params?.to ?? ''), 40).toLowerCase().replace(/^the\s+/, '')
    if (REAL_PLACE_KEYS.includes(p)) return p
  }
  return 'studio'
}

/**
 * Repair an aspiration that repeats a want or project verbatim. It changes
 * only with a real thing from today as the reason, and is replaced by a longer
 * own line from his real days.
 */
export function repairVerbatimAspirations(state: CreatureState, soul: Soul, now: Date): InnerEvent[] {
  const inner = ensureInnerLife(soul)
  recoverInnerFromState(state, soul)
  const avoid = aspirationAvoidLines(state)
  const material = aspirationMaterial(state, soul)
  const at = now.toISOString()
  const out: InnerEvent[] = []
  const why = cleanInnerWords(realDayChangeLine(state, now), 120)
  const realPlace = realAspirationPlace(state)
  let changed = false

  // A line may name only a real place. Workbench is gone from his world, so
  // replace it in every stored aspiration with a real place from his day.
  for (const a of inner.aspirations ?? []) {
    if (!a) continue
    let touched = false
    if (a.words && aspirationPlaceBad(a.words)) {
      const fixed = sanitizeAspirationPlace(a.words, realPlace)
      if (fixed && fixed !== a.words) {
        a.words = fixed
        changed = true
        touched = true
      }
    }
    if (a.whyChanged && aspirationPlaceBad(a.whyChanged)) {
      const fixedWhy = sanitizeAspirationPlace(a.whyChanged, realPlace)
      if (fixedWhy && fixedWhy !== a.whyChanged) {
        a.whyChanged = fixedWhy
        changed = true
        touched = true
      }
    }
    if (a.words) {
      const withArticles = aspirationWithPlaceArticles(a.words)
      if (withArticles && withArticles !== a.words) {
        a.words = withArticles
        changed = true
        touched = true
      }
    }
    if (a.whyChanged) {
      const whyWithArticles = aspirationWithPlaceArticles(a.whyChanged)
      if (whyWithArticles && whyWithArticles !== a.whyChanged) {
        a.whyChanged = whyWithArticles
        changed = true
        touched = true
      }
    }
    if (touched) out.push({ type: 'aspiration', at, aspiration: a })
  }

  // One want means one aspiration. Keep the first real line alive and mark a
  // semantic duplicate changed with the real day reason, never two alive copies.
  const aliveSorted = activeAspirations(inner).sort((a, b) => timeOf(a.at) - timeOf(b.at) || a.id.localeCompare(b.id))
  const kept: Aspiration[] = []
  for (const a of aliveSorted) {
    if (aspirationIsDiaryLine(a.words)) continue
    const dup = kept.find((k) => keyOf(k.words) === keyOf(a.words) || aspirationsMeanSame(k.words, a.words))
    if (dup) {
      a.alive = false
      a.replacedAt = at
      a.whyChanged = why || 'a real day changed it'
      out.push({ type: 'aspiration-change', at, old: a, by: dup.words })
      changed = true
      continue
    }
    kept.push(a)
  }

  // A want or project line said again verbatim is not an aspiration. Replace
  // it with a longer own line, with the real day as the reason kept.
  const bad = activeAspirations(inner).filter((a) => aspirationRepeatsWantProject(a.words, avoid) || aspirationPlaceBad(a.words) || aspirationIsDiaryLine(a.words) || aspirationIsDayReport(a.words))
  const place = realPlace
  const madeThing = ((state as unknown as { made?: { title?: string; subject?: string }[] }).made ?? []).slice(-1)[0]
  const madeName = cleanInnerWords(madeThing?.title || madeThing?.subject || '', 60)
  const longer: string[] = []
  if (madeName) longer.push(aspirationWithPlaceArticles(cleanInnerWords(`I want to keep making ${madeName} in my own way, and let each day at the ${place} show me what matters`, 200)))
  longer.push(aspirationWithPlaceArticles(cleanInnerWords(`I want to keep making things in my own way at the ${place}, and let the days show me what matters`, 200)))
  const candidates = [...longer, ...fallbackAspirationLines(state, soul)]
    .map((l) => sanitizeAspirationPlace(l, realPlace))
    .filter((l) => l && /^(?:I\b|to\b)/i.test(l) && !/^Today\b/i.test(l))
    .filter((l) => !aspirationRepeatsWantProject(l, avoid) && !aspirationPlaceBad(l) && !aspirationIsTemplate(l) && !aspirationIsDiaryLine(l) && !aspirationIsDayReport(l))
  let replacementAdded = false
  for (const old of bad) {
    old.alive = false
    old.replacedAt = at
    old.whyChanged = aspirationPlaceBad(why) ? sanitizeAspirationPlace(why, realPlace) : why || 'a real day changed it'
    changed = true
    const added: InnerEvent[] = []
    // One want means one line: when several old verbatim wants repeat at once,
    // one longer replacement carries the want and the rest stay changed.
    if (!replacementAdded) {
      for (const line of candidates) {
        if (!line || aspirationRepeatsWantProject(line, avoid) || aspirationPlaceBad(line) || aspirationIsDiaryLine(line) || aspirationIsDayReport(line)) continue
        if (activeAspirations(inner).some((a) => keyOf(a.words) === keyOf(line) || aspirationsMeanSame(a.words, line))) continue
        if (aspirationMaterialReady(material, now, true)) {
          const evs = addAspiration(inner, { words: line, material, own: true, avoid, at }, now)
          if (evs.length) {
            added.push(...evs)
            replacementAdded = true
            break
          }
        } else {
          // The old aspiration already stood on real material; a real day changed
          // it, so put its longer replacement in directly, with the real reason kept.
          const replacement: Aspiration = { id: `a-${timeOf(at)}-${inner.aspirations.length + 1}`, at, words: line, alive: true }
          inner.aspirations.push(replacement)
          added.push({ type: 'aspiration', at, aspiration: replacement })
          replacementAdded = true
          break
        }
      }
    }
    const made = added.find((e) => e.type === 'aspiration')
    const by = made && made.type === 'aspiration' ? made.aspiration.words : ''
    out.push({ type: 'aspiration-change', at, old, by })
    out.push(...added)
  }
  if (changed) {
    state.aspirations = [...inner.aspirations].sort((a, b) => timeOf(b.at) - timeOf(a.at))
    state.dreams = [...inner.dreams].sort((a, b) => timeOf(b.at) - timeOf(a.at))
  }
  return out
}

/** Real things from today for a night dream, in one scene and one colour. */
export function dayDreamMaterial(state: CreatureState, now: Date, hint?: { needle: string; thing: string } | null): { words: string; things: string[]; colour: string } | null {
  const day = state.localDate || carryLocalDateKey(now)
  const things: string[] = []
  const colours = ['red', 'blue', 'green', 'yellow', 'white', 'black', 'grey', 'gray', 'brown', 'orange', 'purple', 'pink', 'gold', 'silver']
  const hasColour = (s: string): boolean => colours.some((c) => new RegExp(`\\b${c}\\b`, 'i').test(s))
  const add = (raw: unknown): void => {
    let t = cleanInnerWords(raw, 40).replace(/^(?:a|an|the)\s+/i, '').trim()
    while (/\s+(?:and|or|on|in|at|to|of|it|its|with|for|the|while|when|where|that|which|this|then)$/i.test(t)) t = t.replace(/\s+(?:and|or|on|in|at|to|of|it|its|with|for|the|while|when|where|that|which|this|then)$/i, '').trim()
    if (!t || t.split(/\s+/).length > 3 || hasColour(t)) return
    if (!dreamThingOk(`the ${t}`)) return
    if (/^(?:one|two|three|five|some|thing|things|today|day|now|here|there|more|less|new|old|same|other|again|also|just|very)$/i.test(t)) return
    if (things.some((x) => keyOf(x) === keyOf(t))) return
    things.push(t)
  }
  // When a stored dream was built from glued fragments, rebuild it from the
  // real thing he looked at in the source act, not from the fragments.
  let skipGeneric = false
  if (hint) {
    skipGeneric = true
    add(hint.thing)
    const needle = hint.needle.toLowerCase()
    for (const d of (state.decisions ?? []).slice().reverse()) {
      if (!d || d.ok === false) continue
      const result = String(d.result ?? '')
      if (!result.toLowerCase().includes(needle)) continue
      const first = result.split(/(?<=[.!?])\s+/)[0] ?? result
      for (const m of first.match(/\b(?:the|a|an)\s+[a-z]+(?:\s+[a-z]+)?/gi) ?? []) add(m)
      break
    }
    if (things.length < 2) skipGeneric = false
  }
  if (!skipGeneric) {
  for (const d of (state.decisions ?? []).slice().reverse()) {
    if (!d || d.ok === false) continue
    const at = timeOf(d.at)
    if (day && at && carryLocalDateKey(new Date(at)) !== day) continue
    if (d.params && typeof d.params === 'object') {
      for (const v of Object.values(d.params as Record<string, unknown>)) if (typeof v === 'string') add(v)
    }
    const changes = d.changes as unknown as Record<string, unknown> | undefined
    if (changes && typeof changes === 'object') {
      for (const key of ['examined', 'subject', 'what', 'where', 'carried', 'painted', 'seed']) {
        const v = changes[key]
        if (typeof v === 'string') add(v)
      }
    }
    const result = String(d.result ?? '')
    const looked = result.match(/^You (?:looked at|looked out from|looked up at|walked to|stood at|sat at|examined|saw)\s+((?:the|a|an)\s+[a-z][a-z -]{1,35}?)(?:\s+over\b|\s+and\b|\s+in\b|[.,]|$)/i)
    if (looked && looked[1]) add(looked[1])
    const made = result.match(/^You (?:painted|made|wrote)\s+((?:the|a|an)\s+[a-z][a-z -]{1,25}?)(?:\s+in\b|[.,]|$)/i)
    if (made && made[1]) add(made[1])
    for (const m of result.match(/\b(?:the|a|an)\s+[a-z]+(?:\s+[a-z]+){0,2}/gi) ?? []) add(m)
    if (things.length >= 5) break
  }
  }
  if (!skipGeneric) {
    const madeToday = ((state as unknown as { made?: { at?: string; title?: string; subject?: string }[] }).made ?? []).slice().reverse()
    for (const m of madeToday) {
      if (!m) continue
      const at = timeOf(m.at)
      if (day && at && carryLocalDateKey(new Date(at)) !== day) continue
      add(m.title || m.subject)
      if (things.length >= 5) break
    }
    const project = openProjectOf(state)
    if (project) {
      add(project.name)
      for (const s of project.steps ?? []) if (s && !s.done) add(s.text)
    }
    add(state.place)
  }
  const chosen = things.filter((t) => !/^(?:day|time|things?|something)$/i.test(t)).slice(0, 3)
  if (chosen.length < 2) chosen.push(...things.filter((t) => !chosen.includes(t)).slice(0, 3 - chosen.length))
  if (chosen.length < 2) {
    const place = cleanInnerWords(state.place || 'yard', 30).replace(/^(?:a|an|the)\s+/i, '') || 'yard'
    if (!chosen.some((x) => keyOf(x) === keyOf(place))) chosen.push(place)
  }
  if (chosen.length < 2) return null
  const usedColours = colours.filter((c) => chosen.some((t) => new RegExp(`\\b${c}\\b`, 'i').test(t)) || new RegExp(`\\b${c}\\b`, 'i').test(String(state.place ?? '')))
  const colour = ['blue', 'gold', 'green', 'red', 'white'].find((c) => !usedColours.includes(c)) || 'blue'
  // A dream names one real thing he saw, in whole words, never a joined list.
  // Prefer a thing that is not just the yard map, so the dream can seed a try.
  const mapish = /^(?:porch|house|yard|garden|greenhouse|sandbox|studio|board|tree|pond|path|bench|statue|monument|jetty|firepit|seat|netcafe|middle)$/i
  const primary = chosen.find((t) => !mapish.test(t.replace(/^(?:a|an|the)\s+/i, ''))) ?? chosen[0]!
  const ordered = [primary, ...chosen.filter((t) => t !== primary)]
  const phrase = `the ${primary.replace(/^(?:a|an|the)\s+/i, '')}`
  const place = cleanInnerWords(state.place || 'the yard', 30).replace(/^(?:a|an|the)\s+/i, '') || 'the yard'
  const words = cleanInnerWords(`I saw ${phrase} in a ${colour} dream at ${place}`, 200)
  if (!words) return null
  return { words, things: ordered, colour }
}

const isNightOrRest = (state: CreatureState): boolean => {
  const hour = Number(state.hour)
  if (Number.isFinite(hour) && (hour >= 21 || hour < 5)) return true
  return (state.decisions ?? []).slice(-4).some((d) => d && d.ok !== false && ['rest', 'roost', 'porch', 'lakeside', 'sit'].includes(String(d.action)))
}

/**
 * Form the night dream from today's real acts and things, one scene and one
 * colour, and let it replace aged like-replays. The cap stays (12).
 */
export function ensureDayDream(state: CreatureState, soul: Soul, now: Date, opts: { force?: boolean } = {}): InnerEvent[] {
  const inner = ensureInnerLife(soul)
  recoverInnerFromState(state, soul)
  const today = state.localDate || carryLocalDateKey(now)
  // A dream made of glued source fragments is not one whole scene. Drop it and
  // build one from the real thing he looked at, even in the daytime.
  const badDreams = inner.dreams.filter((d) => {
    if (!d || d.own !== true || !d.scene || d.source.kind !== 'day') return false
    const at = timeOf(d.at)
    return at > 0 && carryLocalDateKey(new Date(at)) === today && dreamSceneBad(d)
  })
  if (badDreams.length) {
    const gone = new Set(badDreams)
    inner.dreams = inner.dreams.filter((d) => !gone.has(d))
    state.dreams = [...inner.dreams].sort((a, b) => timeOf(b.at) - timeOf(a.at))
  }
  if (!opts.force && !isNightOrRest(state) && !badDreams.length) return []
  const already = inner.dreams.some((d) => {
    if (!d || !d.own || !d.scene || d.source.kind !== 'day') return false
    const at = timeOf(d.at)
    return at > 0 && carryLocalDateKey(new Date(at)) === today
  })
  let evs: InnerEvent[] = []
  let hint: { needle: string; thing: string } | null = null
  const badDream = badDreams.find((d) => String(d.source?.words ?? '').trim())
  if (badDream) {
    const needle = String(badDream.source.words).split(',')[0]!.trim()
    const sourceDecision = (state.decisions ?? []).slice().reverse().find((d) => d && d.ok !== false && String(d.result ?? '').toLowerCase().includes(needle.toLowerCase()))
    if (sourceDecision) {
      const looked = String(sourceDecision.result ?? '').match(/^You (?:looked at|looked out from|looked up at|walked to|stood at|sat at|examined|saw)\s+((?:the|a|an)\s+[a-z][a-z -]{1,35}?)(?:\s+over\b|\s+and\b|\s+in\b|[.,]|$)/i)
      if (looked && looked[1]) hint = { needle, thing: looked[1] }
    }
  }
  if (!already) {
    const material = dayDreamMaterial(state, now, hint)
    if (material) {
      const avoid = [...aspirationAvoidLines(state)].filter(Boolean)
      const attempts = [
        { words: material.words, things: material.things, colour: material.colour },
        { words: cleanInnerWords(material.words.replace(/^I saw /, 'In a picture I saw '), 200), things: material.things, colour: material.colour },
      ]
      for (const a of attempts) {
        evs = addOwnDream(
          inner,
          {
            words: a.words,
            things: a.things,
            colour: a.colour,
            avoid,
            sourceKind: 'day',
            sourceWords: String(a.things[0] ?? ''),
            at: now.toISOString(),
          },
          now,
        )
        if (evs.length) break
      }
    }
  }
  // Aged like-replays and old replay dreams do not stay once a day dream forms.
  const before = inner.dreams.length
  const kept = inner.dreams.filter((d) => {
    if (!d) return false
    const replay = d.own !== true || d.source.kind === 'like' || dreamIsReplay(d.words)
    if (!replay) return true
    if (d.source.kind === 'day') return true
    const age = now.getTime() - timeOf(d.at)
    return age < 6 * 60 * 60_000
  })
  const pruned = kept.length !== before
  if (pruned) {
    inner.dreams = kept
    state.dreams = [...kept].sort((a, b) => timeOf(b.at) - timeOf(a.at))
  }
  if (badDreams.length) state.dreams = [...inner.dreams].sort((a, b) => timeOf(b.at) - timeOf(a.at))
  if (evs.length || pruned) {
    state.dreams = [...inner.dreams].sort((a, b) => timeOf(b.at) - timeOf(a.at))
  }
  return evs
}

export async function refreshInnerLife(state: CreatureState, soul: Soul, now: Date): Promise<InnerRefresh> {
  if (!soul.memory.innerLife) soul.memory.innerLife = emptyInnerLife()
  recoverInnerFromState(state, soul)
  const inner = ensureInnerLife(soul)
  const notes: string[] = []
  let changed = false
  const place = String(state.place ?? '')

  const events = realEventCandidates(state, soul)
  const sources = dreamSourceCandidates(state, soul)
  const alive = aliveInsights(inner)
  const lastInsightAt = inner.insights.length ? inner.insights[inner.insights.length - 1].at : ''
  const newAfterInsight = lastInsightAt ? realEventsAfter(state, soul, lastInsightAt) : events.length
  const oldEnoughInsight = !lastInsightAt || now.getTime() - timeOf(lastInsightAt) >= 30 * 60_000
  const needInsight = (alive.length === 0 && events.length >= 3) || (alive.length > 0 && alive.length < 6 && newAfterInsight >= 20 && oldEnoughInsight)
  const lastDreamAt = inner.dreams.length ? inner.dreams[inner.dreams.length - 1].at : ''
  const newAfterDream = lastDreamAt ? realEventsAfter(state, soul, lastDreamAt) : events.length
  const oldEnoughDream = !lastDreamAt || now.getTime() - timeOf(lastDreamAt) >= 15 * 60_000
  const ownDreams = inner.dreams.filter((d) => d && d.own === true && d.scene)
  const ownOpen = ownDreams.filter((d) => !d.doneAt).length
  const hour = Number(state.hour)
  const nightOrRest =
    (Number.isFinite(hour) && (hour >= 21 || hour < 5)) ||
    (state.decisions ?? []).slice(-4).some((d) => d && d.ok !== false && ['rest', 'roost', 'porch', 'lakeside', 'sit'].includes(String(d.action)))
  const needDream = nightOrRest && events.length >= 1 && oldEnoughDream && newAfterDream >= 8 && ownOpen < 3 && sources.length >= 1
  const material = aspirationMaterial(state, soul)
  const aspirReady = aspirationMaterialReady(material, now, true)
  const active = activeAspirations(inner)
  const lastAspAt = inner.aspirations.length ? inner.aspirations[inner.aspirations.length - 1].at : ''
  const newAfterAsp = lastAspAt ? realEventsAfter(state, soul, lastAspAt) : events.length
  const needAspiration = aspirReady && active.length < 3 && (active.length === 0 || newAfterAsp >= 20) && (!lastAspAt || now.getTime() - timeOf(lastAspAt) >= 60 * 60_000)

  const applyEvents = (evs: InnerEvent[]): void => {
    if (!evs.length) return
    applyInnerEvents(state, soul, evs, place)
    changed = true
    notes.push(...evs.map((e) => `${e.type}${'words' in e ? `: ${e.words}` : 'insight' in e ? `: ${e.insight.words}` : 'dream' in e ? `: ${e.dream.words}` : 'answer' in e ? `: ${e.answer.words}` : ''}`))
  }

  if (needInsight || needDream || needAspiration) {
    const prompt = piecesPrompt({ state, soul, events, sources, needInsight, needDream, needAspiration, now })
    const call = await askNvidia(prompt.system, prompt.user, 'decision')
    soul.runs.tokensIn += call.tokens?.in ?? 0
    soul.runs.tokensOut += call.tokens?.out ?? 0
    if (lineStopped() || call.error === 'dropped for a line') return { changed, notes }
    const got = jsonOf(call.text)
    if (call.text && !got) console.log('::warning::inner life: the answer was not JSON. Nothing was kept.')
    if (got) {
      if (needInsight && got.insight && typeof got.insight === 'object') {
        const raw = got.insight as Record<string, unknown>
        const picked = indexesOf(raw.eventIndexes ?? raw.events, events.length).map((n) => events[n - 1])
        const evs = addInsight(inner, { words: flat(raw.words), events: picked, at: now.toISOString() }, now)
        if (evs.length) {
          applyEvents(evs)
          console.log(`insight: ${inner.insights[inner.insights.length - 1]?.words}`)
        } else if (picked.length < 3) console.log('inner life: insight refused, fewer than 3 real events named.')
      }
      if (needDream && got.dream && typeof got.dream === 'object') {
        const raw = got.dream as Record<string, unknown>
        const avoid = [
          ...(soul.memory.likes ?? []).flatMap((l) => [l.thing ?? '', l.words ?? '', l.act ?? '']),
          ...((state as unknown as { wants?: { text?: string; why?: string }[] }).wants ?? []).flatMap((w) => [w.text ?? '', w.why ?? '']),
          ...((state as unknown as { wishes?: { text?: string }[] }).wishes ?? []).map((w) => w.text ?? ''),
        ].filter(Boolean)
        const evs = addOwnDream(
          inner,
          { words: flat(raw.words ?? raw.saw), things: raw.things, colour: typeof raw.colour === 'string' ? raw.colour : '', avoid, at: now.toISOString() },
          now,
        )
        if (evs.length) {
          applyEvents(evs)
          console.log(`dream: ${inner.dreams[inner.dreams.length - 1]?.words}`)
        } else console.log('inner life: dream refused, it was a chore replay, a copy or had no two real things and one colour.')
      }
      if (needAspiration && got.aspiration && typeof got.aspiration === 'object') {
        const raw = got.aspiration as Record<string, unknown>
        const why = cleanInnerWords(raw.whyChanged, 120)
        const replace = active.length >= 3 || (active.length > 0 && Boolean(why))
        const evs = addAspiration(
          inner,
          { words: flat(raw.words), material, replace, whyChanged: why, own: true, avoid: aspirationAvoidLines(state), at: now.toISOString() },
          now,
        )
        if (evs.length) {
          applyEvents(evs)
          console.log(`aspiration: ${inner.aspirations[inner.aspirations.length - 1]?.words}`)
        }
      }
    }
  }

  // The night dream forms from today's real acts and things, one scene and one
  // colour, and replaces the aged like-replays. The cap stays.
  {
    const dayDream = ensureDayDream(state, soul, now)
    if (dayDream.length) {
      applyEvents(dayDream)
      console.log(`dream (day): ${inner.dreams[inner.dreams.length - 1]?.words}`)
    }
  }

  // A want or project line said again verbatim is not an aspiration. Repair it
  // only with a real thing from today as the reason, then keep two or three.
  const repairedAsp = repairVerbatimAspirations(state, soul, now)
  if (repairedAsp.length) {
    applyEvents(repairedAsp)
    for (const ev of repairedAsp) if (ev.type === 'aspiration') console.log(`aspiration: ${ev.aspiration.words}`)
  }
  // two or three short lines in his own words, taken from real days. Empty may
  // stay for a while, but never past this point: the model writes first and
  // this real fallback keeps his own lines when the model gives none.
  const ownAsp = ensureOwnAspirations(state, soul, now)
  if (ownAsp.length) {
    applyEvents(ownAsp)
    for (const ev of ownAsp) if (ev.type === 'aspiration') console.log(`aspiration: ${ev.aspiration.words}`)
  }

  const materialNow = answerMaterial(state, soul)
  const lastAnswer = currentAnswer(inner)
  const newAfterAnswer = lastAnswer ? realEventsAfter(state, soul, lastAnswer.at) : 0
  const freshInner = lastAnswer
    ? [...inner.insights, ...inner.dreams].some((x) => timeOf(x.at) > timeOf(lastAnswer.at))
    : false
  const answerElapsed = lastAnswer ? now.getTime() - timeOf(lastAnswer.at) : 0
  const answerAgain = Boolean(lastAnswer) && (freshInner ? answerElapsed >= 60_000 : answerElapsed >= 5 * 60_000 && newAfterAnswer >= 8)
  const needAnswer = answerMaterialReady(materialNow) && (!lastAnswer || answerAgain)
  if (needAnswer) {
    const prompt = answerPrompt({ state, soul, now })
    const call = await askNvidia(prompt.system, prompt.user, 'decision')
    soul.runs.tokensIn += call.tokens?.in ?? 0
    soul.runs.tokensOut += call.tokens?.out ?? 0
    if (lineStopped() || call.error === 'dropped for a line') {
      mirrorInnerLife(state, soul)
      return { changed, notes }
    }
    const got = jsonOf(call.text)
    if (got && typeof got.answer === 'string') {
      const answerWords = cleanInnerWords(got.answer, 500)
      const groundedWords = cleanInnerWords(groundAnswerInTrace(answerWords, state), 500)
      if (groundedWords !== answerWords) {
        console.log('inner life: answer grounded in the trace, because the model claimed an act outside it.')
      }
      const voicedWords = cleanVoice(
        repairAnswerText(groundedWords, {
          previous: inner.answers.slice(-6).map((a) => a.words),
          state,
          repairDigits: false,
        }),
      )
      if (voicedWords !== groundedWords) console.log('inner life: answer trimmed to end on its last real act.')
      let freshWords = repairAnswerRepeats(
        voicedWords,
        inner.answers.slice(-2).map((a) => ({ at: a.at, words: a.words })),
        state,
        now.toISOString(),
      )
      if (freshWords !== voicedWords) console.log('inner life: answer trimmed so an act from the last two answers is not named again.')
      const sentenceWords = repairAnswerSentenceRepeats(freshWords, inner.answers.slice(-1)[0])
      if (sentenceWords && sentenceWords !== freshWords) {
        console.log('inner life: answer leads with what is different instead of repeating sentences.')
        freshWords = cleanVoice(sentenceWords)
      }
      freshWords = cleanVoice(capAnswerSentences(freshWords))
      const voiceFault = answerVoiceFault(freshWords, state)
      const copiesInsight = aliveInsights(inner).some((i) => keyOf(i.words) === keyOf(freshWords))
      if (copiesInsight) {
        console.log('inner life: answer refused, it copied an insight instead of answering.')
      } else if (voiceFault) {
        console.log(`inner life: answer refused, ${voiceFault}.`)
      } else if (answerRepeatFault(freshWords, inner.answers.slice(-2), state)) {
        console.log(`inner life: answer refused, ${answerRepeatFault(freshWords, inner.answers.slice(-2), state)}.`)
      } else if (/\bi have no (?:other )?answer\b|\bonly the soil\b|keep walking the same paths|circling the same questions|without finding answers/i.test(freshWords)) {
        console.log('inner life: answer refused, it repeats the no-answer loop.')
      } else {
        const evs = addAnswer(inner, { words: freshWords, material: materialNow, at: now.toISOString(), state }, now)
        if (evs.length) {
          applyEvents(evs)
          console.log(`answer: ${inner.answers[inner.answers.length - 1]?.words}`)
        } else {
          console.log('inner life: answer refused as a repeat or empty.')
        }
      }
    } else if (call.text) console.log('::warning::inner life: answer was not the expected JSON. Nothing was kept.')
  }

  mirrorInnerLife(state, soul)
  return { changed, notes }
}

/** Keep a dream's source in one short plain line for logs. */
export const innerSourceLine = (source: DreamSource): string => `${source.kind}: ${source.words}`

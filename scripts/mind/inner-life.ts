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
  aspirationIsTemplate,
  aspirationMaterialReady,
  cleanInnerWords,
  currentAnswer,
  emptyInnerLife,
  normalizeRealEvent,
  openDreams,
  type AnswerMaterial,
  type AspirationMaterial,
  type DreamSource,
  type InnerEvent,
  type RealEvent,
} from '../../shared/inner-life'
import { applyInnerEvents, ensureInnerLife, mirrorInnerLife } from './inner-sync'
import { todayDoings, traceTruth, traceSummaryLine, untracedClaim } from '../../shared/dayacts'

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

/** Real sources a dream can come from: a like, a want or a wish. */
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
    `REAL DREAM SOURCES (a real like, want or wish; use one exactly, do not invent a source):\n${sources}`,
    `Your current insights: ${aliveInsights(inner).map((i) => `"${i.words}"`).join(' | ') || 'none'}.`,
    `Your open dreams: ${openDreams(inner).map((d) => `"${d.words}" (from ${d.source.kind}: "${d.source.words}")`).join(' | ') || 'none'}.`,
    `Your current aspirations: ${activeAspirations(inner).map((a) => `"${a.words}"`).join(' | ') || 'none'}.`,
    args.needInsight ? 'For the insight: choose at least three different real event numbers that really led to it. Do not choose two or fewer.' : '',
    args.needDream ? 'For the dream: write a short picture scene in your own words, what you saw, with two or three real things in it and one colour. It is not a chore and not a want line. Use real things from the events and sources above; do not copy a like or want line.' : '',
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
    `Ground the answer in what you actually did today and where you did it. Do not say you have no answer. Do not say you keep walking the same paths, circling the same questions or finding no answers. Do not repeat your last answer in new words.`,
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
export function fallbackAspirationLines(state: CreatureState, soul: Soul): string[] {
  const out: string[] = []
  const push = (raw: unknown): void => {
    const line = cleanInnerWords(raw, 200)
    if (!line || aspirationIsTemplate(line)) return
    if (out.some((x) => x.toLowerCase() === line.toLowerCase())) return
    out.push(line)
  }
  for (const w of (state.wants ?? []).slice(0, 4)) push(w?.text)
  push(state.project?.line)
  for (const j of (((state as unknown as { journal?: { text?: string }[] }).journal ?? []).slice(-12))) {
    const text = cleanInnerWords(j?.text, 200)
    const first = text.split(/(?<=[.!?])\s+/)[0] ?? ''
    if (first.split(/\s+/).length >= 4 && first.split(/\s+/).length <= 24) push(first)
  }
  const inner = soul.memory?.innerLife
  for (const a of (inner?.answers ?? []).slice(-3)) push(a?.words)
  if (out.length < 2) {
    const made = ((state as unknown as { made?: { title?: string; subject?: string }[] }).made ?? []).slice(-6).reverse()
    for (const m of made) {
      const thing = cleanInnerWords(m?.title || m?.subject, 60)
      if (thing) push(`I want to keep making ${thing} in my own way`)
    }
  }
  return out.slice(0, 4)
}

/**
 * Keep two or three own aspiration lines alive from real days. Pure: it adds
 * only lines already in his own state, with no model call.
 */
export function ensureOwnAspirations(state: CreatureState, soul: Soul, now: Date): InnerEvent[] {
  const inner = ensureInnerLife(soul)
  const material = aspirationMaterial(state, soul)
  if (!aspirationMaterialReady(material, now, true)) return []
  const out: InnerEvent[] = []
  if (activeAspirations(inner).length >= 2) return out
  for (const line of fallbackAspirationLines(state, soul)) {
    if (activeAspirations(inner).length >= 2) break
    out.push(...addAspiration(inner, { words: line, material, own: true, at: now.toISOString() }, now))
  }
  return out
}

export async function refreshInnerLife(state: CreatureState, soul: Soul, now: Date): Promise<InnerRefresh> {
  if (!soul.memory.innerLife) soul.memory.innerLife = emptyInnerLife()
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
          { words: flat(raw.words), material, replace, whyChanged: why, own: true, at: now.toISOString() },
          now,
        )
        if (evs.length) {
          applyEvents(evs)
          console.log(`aspiration: ${inner.aspirations[inner.aspirations.length - 1]?.words}`)
        }
      }
    }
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
      const copiesInsight = aliveInsights(inner).some((i) => keyOf(i.words) === keyOf(groundedWords))
      if (copiesInsight) {
        console.log('inner life: answer refused, it copied an insight instead of answering.')
      } else if (/\bi have no answer\b|\bonly the soil\b|keep walking the same paths|circling the same questions|without finding answers/i.test(groundedWords)) {
        console.log('inner life: answer refused, it repeats the no-answer loop.')
      } else {
        const evs = addAnswer(inner, { words: groundedWords, material: materialNow, at: now.toISOString() }, now)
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

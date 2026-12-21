/**
 * The day around the five-minute blocks.
 *
 * Four small pieces of a life, all read from the real state and none of them a
 * meter or a panel:
 *
 *   - a loose plan for the day (three to five parts with a time and a why),
 *     stored on `state.plan.day` and `state.plan.parts`;
 *   - a high need that can replan the current part, with a reason naming it;
 *   - mood pulling back a few real memories, wonders and paintings for a block;
 *   - a short night reflection on the real day, fed into the next morning's plan.
 */

import type { CreatureState, DayPart, DayReflection, DroppedPart, Feeling, Plan } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import type { ModelCall } from './model'
import { askNvidia, lineStopped } from './model'
import { localDateKey } from './apply'

/** A need at or past this mark is loud enough to change the plan. */
export const HIGH_NEED = 0.6
/** The day plan never grows past this many visible parts. */
export const MAX_PLAN_PARTS = 5
/** How many dropped parts are kept as a short record for the reflection. */
export const MAX_DROPPED_PARTS = 6
/** The one filler part allowed for an open day, at most once. */
export const FILLER_PART_TEXT = 'take the day as it comes'

export type PlanChoice = 'follow' | 'break' | 'revise' | 'drop' | 'add' | 'replan'

export type MemorySource = 'memory' | 'wonder' | 'painting' | 'journal' | 'board' | 'ask' | 'discovery' | 'ponder' | 'lookup'

export type RetrievedMemory = {
  kind: 'memory' | 'wonder' | 'painting'
  text: string
  why: string
  /** which of his five feelings pulled this memory back */
  feeling: Feeling
  /** where the real line came from in his state */
  source: MemorySource
}

export type MemoryPull = {
  key: 'quiet' | 'curiosity' | 'worked' | 'steady'
  feeling: Feeling
  line: string
}

export type MoodPull = MemoryPull & {
  /** a second high feeling gets a slot when two are high */
  second?: MemoryPull
}

export type DayPlanPrompt = { system: string; user: string }

type AskDay = (
  system: string,
  user: string,
  kind: 'decision' | 'reply',
) => Promise<Pick<ModelCall, 'text' | 'error' | 'tokens' | 'model'>>

type WithMade = CreatureState & {
  made?: {
    at?: string
    kind?: string
    title?: string
    subject?: string
    note?: { works?: string; weak?: string; next?: string; verdict?: string }
  }[]
}

const clean = (value: unknown, maxWords = 24): string => {
  if (typeof value !== 'string') return ''
  return value
    .replace(/```[a-z]*|```/gi, '')
    .replace(/[<>]/g, '')
    .replace(/[*_#`]/g, '')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, maxWords)
    .join(' ')
    .replace(/[\s,;:]+$/, '')
    .trim()
}

const cleanSentence = (value: unknown, maxWords = 22): string => {
  const line = clean(value, maxWords)
  return line ? line.replace(/^[-•]\s*/, '') : ''
}

const tokens = (text: string): Set<string> => {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under', 'about', 'after',
    'before', 'while', 'where', 'when', 'what', 'your', 'you', 'his', 'her', 'its', 'our', 'are', 'was',
    'were', 'been', 'being', 'have', 'has', 'had', 'not', 'but', 'all', 'any', 'can', 'one', 'two',
    'some', 'more', 'most', 'just', 'now', 'today', 'day', 'real', 'small', 'something', 'thing', 'things',
    'out', 'off', 'down', 'again', 'still', 'very', 'own', 'here', 'there', 'then', 'than', 'too',
  ])
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stop.has(w)),
  )
}

const hourNow = (state: CreatureState): number => (Number.isFinite(state.hour) ? state.hour : 12)

/** A plain time word for the loose part added now. */
export function timeWord(hour: number = 12): string {
  const h = Math.max(0, Math.min(23.99, Number.isFinite(hour) ? hour : 12))
  if (h < 5) return 'night'
  if (h < 9) return 'morning'
  if (h < 12) return 'late morning'
  if (h < 15) return 'midday'
  if (h < 18) return 'afternoon'
  if (h < 21) return 'evening'
  return 'night'
}

/** Roughly what hour of the day a part's time names. */
const partHour = (at: string): number => {
  const clockHour = at.match(/(\d{1,2})(?::(\d{2}))?/)
  if (clockHour) {
    const h = Number(clockHour[1])
    const m = clockHour[2] ? Number(clockHour[2]) : 0
    if (h >= 0 && h <= 24) return Math.min(23.99, h + m / 60)
  }
  const lower = at.toLowerCase()
  if (/late night|deep night/.test(lower)) return 23
  if (/\bnight\b/.test(lower)) return 22
  if (/early morning|dawn|daybreak/.test(lower)) return 6
  if (/late morning/.test(lower)) return 11
  if (/\bmorning\b/.test(lower)) return 9
  if (/midday|noon|lunch/.test(lower)) return 12.5
  if (/late afternoon/.test(lower)) return 17
  if (/\bafternoon\b/.test(lower)) return 14.5
  if (/evening|sunset|dusk/.test(lower)) return 19
  return 12
}

const normPartText = (value: unknown): string => String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
const partIsOpen = (p: DayPart): boolean => p.status !== 'dropped' && p.status !== 'done'

const choosePartIndex = (parts: DayPart[], hour: number): number => {
  if (!parts.length) return 0
  const open = parts.map((p, i) => ({ p, i })).filter(({ p }) => partIsOpen(p))
  const notDropped = parts.map((p, i) => ({ p, i })).filter(({ p }) => p.status !== 'dropped')
  const pool = open.length ? open : notDropped.length ? notDropped : parts.map((p, i) => ({ p, i }))
  let best = pool[0].i
  let bestScore = Number.POSITIVE_INFINITY
  for (const { p, i } of pool) {
    const t = partHour(p.at)
    let score = Math.abs(t - hour)
    if (t <= hour) score -= 0.05
    if (score < bestScore) {
      bestScore = score
      best = i
    }
  }
  return best
}

/** One line for a part, so the prompt and the records read the same. */
export function planPartText(part: DayPart | null | undefined): string {
  if (!part) return ''
  return `${part.at}: ${part.what} — because ${part.why}`
}

const dropRecord = (part: DayPart, why: string, now: Date): DroppedPart => ({
  at: part.at,
  what: part.what,
  why: plainPlanWhy(part.why) || part.why,
  note: plainPlanWhy(why) || why,
  droppedAt: now.toISOString(),
})

const addDropped = (log: DroppedPart[], part: DayPart, why: string, now: Date): DroppedPart[] => {
  const key = normPartText(part.what)
  const rec = dropRecord(part, why, now)
  return [...log.filter((r) => normPartText(r.what) !== key), rec].slice(-MAX_DROPPED_PARTS)
}

/**
 * Keep the visible day plan small and unique: at most five parts, one entry for
 * any text, dropped parts moved into a short record for the night reflection.
 * Finished parts stay visible; open parts stay ahead of him.
 */
export function sanitizePlanParts(
  rawParts: DayPart[],
  rawDropped: DroppedPart[] = [],
  state: CreatureState,
  _now: Date = new Date(),
): { parts: DayPart[]; droppedParts: DroppedPart[]; part: number | null; openTime: boolean } {
  let dropped: DroppedPart[] = [...(rawDropped ?? [])]
  const byText = new Map<string, DayPart>()
  for (const raw of rawParts ?? []) {
    if (!raw || !normPartText(raw.what)) continue
    const p = { ...raw }
    const key = normPartText(p.what)
    const prev = byText.get(key)
    if (!prev) {
      byText.set(key, p)
      continue
    }
    const prevDropped = prev.status === 'dropped'
    const pDropped = p.status === 'dropped'
    if (prevDropped && !pDropped) {
      dropped = addDropped(dropped, prev, prev.note || prev.why, new Date(prev.revisedAt ?? Date.now()))
      byText.set(key, p)
    } else if (!prevDropped && pDropped) {
      dropped = addDropped(dropped, p, p.note || p.why, new Date(p.revisedAt ?? Date.now()))
    } else if (!prevDropped && !pDropped) {
      byText.set(key, p)
    } else {
      dropped = addDropped(dropped, prev, prev.note || prev.why, new Date(prev.revisedAt ?? Date.now()))
      byText.set(key, p)
    }
  }
  const unique = [...byText.values()]
  const visible = unique.filter((p) => p.status !== 'dropped')
  const overflow = visible.slice(MAX_PLAN_PARTS)
  for (const extra of overflow) {
    dropped = addDropped(dropped, extra, extra.note || 'more than the plan needs', new Date(extra.revisedAt ?? Date.now()))
  }
  const kept = visible.slice(0, MAX_PLAN_PARTS)
  for (const p of unique.filter((x) => x.status === 'dropped')) {
    dropped = addDropped(dropped, p, p.note || p.why, new Date(p.revisedAt ?? Date.now()))
  }
  const visibleKeys = new Set(kept.map((p) => normPartText(p.what)))
  const seenDrop = new Set<string>()
  const shortLog: DroppedPart[] = []
  for (const r of [...dropped].reverse()) {
    const key = normPartText(r.what) + '|' + normPartText(r.note)
    if (visibleKeys.has(normPartText(r.what)) || seenDrop.has(key)) continue
    seenDrop.add(key)
    shortLog.push(r)
    if (shortLog.length >= MAX_DROPPED_PARTS) break
  }
  dropped = shortLog.reverse()
  const hasOpen = kept.some(partIsOpen)
  return {
    parts: kept,
    droppedParts: dropped,
    part: hasOpen ? choosePartIndex(kept, hourNow(state)) : null,
    openTime: !hasOpen,
  }
}

/** Three real parts from his own state, used only when the morning call fails. */
export function fallbackPlanParts(state: CreatureState): DayPart[] {
  const openWonders = (state.wonders ?? []).filter((w) => (w.status ?? 'open') === 'open')
  const wonder = openWonders[openWonders.length - 1]
  const paintings = ((state as WithMade).made ?? []).filter((m) => m.kind === 'painting')
  const painting = paintings[paintings.length - 1]
  const lastTry = (state.tries ?? []).slice(-1)[0]
  const parts: DayPart[] = []
  if (wonder?.what) {
    parts.push({
      at: 'morning',
      what: `look into ${clean(wonder.what, 6)}`,
      why: 'it has been on my mind',
      status: 'planned',
    })
  } else {
    parts.push({
      at: 'morning',
      what: 'look after the small things in the yard',
      why: 'the yard is where the day starts',
      status: 'planned',
    })
  }
  if (painting?.subject || painting?.title) {
    parts.push({
      at: 'afternoon',
      what: `paint ${clean(painting.subject || painting.title, 6)}`,
      why: 'the easel and the light are there for it',
      status: 'planned',
    })
  } else if (lastTry?.what) {
    parts.push({
      at: 'afternoon',
      what: clean(lastTry.what, 8),
      why: 'it is something real I have done before',
      status: 'planned',
    })
  } else {
    parts.push({
      at: 'afternoon',
      what: 'make or mend one thing here',
      why: 'the making need is still pulling',
      status: 'planned',
    })
  }
  parts.push({
    at: 'evening',
    what: 'rest and watch the light change',
    why: 'the day winds down toward night',
    status: 'planned',
  })
  return parts.map((p) => ({ ...p, why: plainPlanWhy(p.why) || p.why }))
}

/** The prompt for the morning's one plan call. All facts come from his state. */
export function dayPlanPrompt(state: CreatureState, today: string): DayPlanPrompt {
  const f = state.feelings
  const feelings = f
    ? `fullness ${Math.round(f.fullness * 100)}, energy ${Math.round(f.energy * 100)}, wonder ${Math.round(f.wonder * 100)}, joy ${Math.round(f.joy * 100)}, calm ${Math.round(f.calm * 100)}`
    : `mood ${Math.round(state.mood * 100)}, energy ${Math.round(state.energy * 100)}`
  const needs = state.needs
    ? `rest ${Math.round(state.needs.rest * 100)}, curiosity ${Math.round(state.needs.curiosity * 100)}, company ${Math.round(state.needs.company * 100)}, making ${Math.round(state.needs.making * 100)}, quiet ${Math.round(state.needs.quiet * 100)}`
    : ''
  void needs
  const memories = (state.memory ?? [])
    .slice(-6)
    .map((m) => `- ${clean(m.text, 28)}`)
  const deeds = (state.decisions ?? [])
    .slice(-8)
    .map((d) => `- ${d.action}: ${clean(d.result || d.because, 24)}${d.ok === false ? ' (it did not work)' : ''}`)
  const wonders = (state.wonders ?? [])
    .filter((w) => (w.status ?? 'open') === 'open')
    .slice(-3)
    .map((w) => `- ${clean(w.text || w.question || w.what, 20)}`)
  const pictures = ((state as WithMade).made ?? [])
    .filter((m) => m.kind === 'painting')
    .slice(-2)
    .map((m) => `- ${clean(m.title || m.subject, 8)}`)
  const lastNight = clean(state.dayReflection?.text, 100)

  const system =
    'You are Rivet, a robot Pino-bird who lives in a small computer world. Your world is your yard and its map. ' +
    'Each morning you write yourself a small loose plan for the day: three to five parts, each with a time of day, one plain sentence for what you might do, and one first-person plain sentence for why. ' +
    'It is not a schedule and it does not lock you in: during the day a part can be changed or dropped, a break does not add a new part, and a pressing need replans the one part it needs. ' +
    'Never write the same part text twice; take the day as it comes may appear at most once. ' +
    'Use only real things from your own state and memories below. Do not invent places, objects, events or feelings. ' +
    'Plain first-person words, no lists inside a sentence, no emoji, no headings, no "as an AI". ' +
    'If last night\'s reflection is here, let it feed today\'s plan in your own way; do not quote it back word for word. ' +
    'Answer with JSON only, no code fence, no greeting: {"parts":[{"at":"late morning","what":"look after the bean pot","why":"the bean has waited"}]} with three to five parts.'

  const user = [
    `Today is your local day ${today} (day ${state.day}), ${timeWord(hourNow(state))} ${Math.floor(hourNow(state))}:${String(Math.round((hourNow(state) % 1) * 60)).padStart(2, '0')}. You are at ${String(state.place ?? 'your yard')}.`,
    `How you feel out of 100: ${feelings}.`,
    needs ? `Your needs out of 100: ${needs}.` : '',
    memories.length ? `What you remember from your own day:\n${memories.join('\n')}` : '',
    deeds.length ? `Real things you did lately:\n${deeds.join('\n')}` : '',
    wonders.length ? `Open wonders of yours:\n${wonders.join('\n')}` : '',
    pictures.length ? `Pictures you made before:\n${pictures.join('\n')}` : '',
    lastNight ? `Last night you wrote this reflection on the day before:\n"${lastNight}"\nLet it feed today's loose plan.` : '',
    'Write three to five loose parts for today now, each with a time, what and why. JSON only.',
  ]
    .filter(Boolean)
    .join('\n')
  return { system, user }
}

const parsePlan = (raw: string | null): DayPart[] | null => {
  if (!raw) return null
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>
  } catch {
    return null
  }
  const list = Array.isArray(parsed.parts) ? parsed.parts : []
  const parts: DayPart[] = []
  const seenText = new Set<string>()
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const at = clean(row.at ?? row.time, 6)
    const what = clean(row.what ?? row.do, 14)
    const why = plainPlanWhy(row.why ?? row.because)
    if (!at || !what || !why) continue
    if (/[{}]|https?:|as an ai|json/i.test(`${at} ${what} ${why}`)) continue
    if (normPartText(what) === normPartText(FILLER_PART_TEXT) && seenText.has(normPartText(FILLER_PART_TEXT))) continue
    if (seenText.has(normPartText(what))) continue
    seenText.add(normPartText(what))
    parts.push({ at, what, why, status: 'planned' })
    if (parts.length === MAX_PLAN_PARTS) break
  }
  return parts.length >= 3 ? parts : null
}

/**
 * Once for each local day: one model call writes the loose plan; if it fails or
 * answers badly, three real parts from state fill in so no block is without one.
 * A second call is never made on the same day.
 */
export async function ensureDayPlan(args: {
  state: CreatureState
  soul?: Soul
  now: Date
  ask?: AskDay
}): Promise<{ made: boolean; source: 'model' | 'own' | null; call?: Pick<ModelCall, 'text' | 'error' | 'tokens' | 'model'> | null }> {
  const { state, soul, now } = args
  const today = state.localDate || localDateKey(now)
  if (state.plan?.day === today && (state.plan.parts?.length ?? 0) > 0 && state.plan.dayMadeAt) {
    return { made: false, source: null, call: null }
  }
  const prompt = dayPlanPrompt(state, today)
  const ask = args.ask ?? ((system, user, kind) => askNvidia(system, user, kind))
  let call: Pick<ModelCall, 'text' | 'error' | 'tokens' | 'model'> | null = null
  try {
    call = await ask(prompt.system, prompt.user, 'decision')
  } catch (err) {
    call = { text: null, error: String((err as Error)?.message ?? err), tokens: undefined, model: null }
  }
  if (lineStopped() || call?.error === 'dropped for a line') {
    return { made: false, source: null, call }
  }
  if (soul && call?.tokens) {
    soul.runs.tokensIn += call.tokens.in ?? 0
    soul.runs.tokensOut += call.tokens.out ?? 0
  }
  if (soul && call?.model) soul.runs.lastModel = call.model
  let parts: DayPart[] | null = null
  let source: 'model' | 'own' = 'own'
  if (call?.text) {
    parts = parsePlan(call.text)
    if (parts) source = 'model'
  }
  if (!parts) parts = fallbackPlanParts(state)
  const prior = state.plan
  const base: Plan = prior
    ? { ...prior }
    : {
        goal: 'the loose plan for today',
        steps: [],
        step: 0,
        move: '',
        startedAt: now.toISOString(),
        endsAt: now.toISOString(),
        outcome: 'done',
        note: '',
      }
  const sanitized = sanitizePlanParts(parts, [], state, now)
  state.plan = {
    ...base,
    day: today,
    parts: sanitized.parts,
    part: sanitized.part,
    openTime: sanitized.openTime,
    droppedParts: [],
    partNote: '',
    daySource: source,
    dayMadeAt: now.toISOString(),
    replan: null,
    ...(state.dayReflection?.text
      ? { fromReflection: clean(state.dayReflection.text, 120), fromReflectionAt: state.dayReflection.at }
      : {}),
  }
  state.events = [
    ...(state.events ?? []),
    {
      at: now.toISOString(),
      kind: 'memory' as const,
      text: `today's loose plan (${source}): ${sanitized.parts.map((p) => `${p.at}: ${p.what} because ${p.why}`).join('; ')}`,
    },
    ...(state.dayReflection?.text
      ? [{
          at: now.toISOString(),
          kind: 'memory' as const,
          text: `last night's reflection fed today's plan: ${clean(state.dayReflection.text, 40)}`,
        }]
      : []),
  ].slice(-80)
  return { made: true, source, call }
}

/**
 * Make sure the block has a real day plan and a current part, without calling a
 * model. Used by tests and as the safety net inside the loop if the morning call
 * was dropped for a line from the person.
 */
export function ensureBlockPlan(
  state: CreatureState,
  now: Date = new Date(),
): { day: string; parts: DayPart[]; part: number | null; droppedParts: DroppedPart[]; openTime: boolean } {
  const today = state.localDate || localDateKey(now)
  const prior = state.plan
  const sameDay = prior?.day === today && (prior.parts?.length ?? 0) > 0
  if (!sameDay) {
    const fresh = sanitizePlanParts(fallbackPlanParts(state), [], state, now)
    return { day: today, parts: fresh.parts, part: fresh.part, droppedParts: [], openTime: fresh.openTime }
  }
  const rawParts = prior!.parts ?? []
  const stored = typeof prior!.part === 'number' && prior!.part >= 0 && prior!.part < rawParts.length ? rawParts[prior!.part] : null
  const res = sanitizePlanParts(rawParts, prior!.droppedParts ?? [], state, now)
  if (res.openTime || prior!.openTime || prior!.part === null) {
    return { day: today, parts: res.parts, part: res.openTime ? null : res.part, droppedParts: res.droppedParts, openTime: res.openTime }
  }
  let part = res.part
  if (stored && stored.status !== 'dropped' && stored.status !== 'done') {
    const found = res.parts.findIndex((p) => normPartText(p.what) === normPartText(stored.what) && partIsOpen(p))
    if (found >= 0) part = found
  }
  return { day: today, parts: res.parts, part, droppedParts: res.droppedParts, openTime: part === null }
}

/** The prompt lines that put the loose plan and the current part in front of him. */
export function planPromptOf(state: CreatureState): string {
  const plan = state.plan
  const parts = plan?.parts ?? []
  const open = plan?.openTime === true || plan?.part === null
  if (!parts.length && !open) return ''
  const stored = typeof plan?.part === 'number' && plan.part >= 0 && plan.part < parts.length ? plan.part : -1
  const active = parts.findIndex((p) => partIsOpen(p))
  const idx = open ? -1 : stored >= 0 && parts[stored] && partIsOpen(parts[stored]) ? stored : active
  const rows = parts.map((p, i) => {
    const mark = i === idx ? '[this block] ' : ''
    const stateNote = p.status && p.status !== 'planned' ? ` (${p.status}${p.note ? `: ${p.note}` : ''})` : ''
    return `- ${mark}${p.at}: ${p.what} — because ${p.why}${stateNote}`
  })
  const planHead = `Your loose plan for today (${plan?.day ?? state.localDate}):\n${rows.length ? rows.join('\n') : '- no parts left ahead'}`
  if (idx < 0) {
    return (
      `${planHead}\n` +
      `There is no plan part in front of you now: this is open time. You may choose freely, or add one real part if there is room. ` +
      `The day plan stays small: at most five parts, and no part text is ever written twice.`
    )
  }
  const nowPart = parts[idx]
  return (
    `${planHead}\n` +
    `The plan part in front of you now: "${planPartText(nowPart)}". Let it be one of the things you choose from. ` +
    `You may follow it, or break from it with a real reason. A break leaves the current part and does not add a new part. ` +
    `If nothing else is planned, the time is open. You are never locked in.`
  )
}

/** The loudest need past the high mark, when one is. */
export function pressingNeedOf(state: CreatureState): { need: 'rest' | 'curiosity' | 'company' | 'making' | 'quiet'; value: number } | null {
  const needs = state.needs
  if (!needs) return null
  const order: ('rest' | 'curiosity' | 'company' | 'making' | 'quiet')[] = [
    'rest',
    'curiosity',
    'company',
    'making',
    'quiet',
  ]
  let best: { need: (typeof order)[number]; value: number } | null = null
  for (const need of order) {
    const value = Number(needs[need])
    if (!Number.isFinite(value) || value < HIGH_NEED) continue
    if (!best || value > best.value) best = { need, value }
  }
  return best
}

export type NeedKey = 'rest' | 'curiosity' | 'company' | 'making' | 'quiet'

const NEED_ORDER: NeedKey[] = ['rest', 'curiosity', 'company', 'making', 'quiet']

const NEED_PLAN: Record<NeedKey, string> = {
  rest: 'take a real rest and let my body settle',
  curiosity: 'look into one thing I have been wondering about',
  company: 'be near the person or leave a line for him',
  making: 'make something real with my hands',
  quiet: 'keep things quiet and slow for a while',
}

const needReason = (need: string): string => {
  const what = NEED_PLAN[need as NeedKey] ?? 'change what I am doing'
  return `my ${need} need is high, so the plan changes: ${what}`
}

const needsAboveMark = (state: CreatureState): { need: NeedKey; value: number }[] => {
  const needs = state.needs
  if (!needs) return []
  const high: { need: NeedKey; value: number }[] = []
  for (const need of NEED_ORDER) {
    const value = Number(needs[need])
    if (Number.isFinite(value) && value >= HIGH_NEED) high.push({ need, value })
  }
  return high
}

/**
 * A pressing need may change the current part once. The need is marked handled
 * while it stays past the high mark; it can replan again only after it falls
 * below the mark and rises again, or when a different need is high. One replan
 * per need per block at most.
 */
export function applyHighNeedReplan(
  state: CreatureState,
  now: Date = new Date(),
): { need: string; why: string } | null {
  if (!state.plan || (!state.plan.parts?.length && !state.plan.droppedParts?.length)) return null
  const above = needsAboveMark(state)
  const handled = (state.plan.needsHandled ?? []).filter((n) => above.some((a) => a.need === n))
  state.plan.needsHandled = handled
  if (!above.length) return null
  const block = String(state.plan.startedAt ?? '')
  if (state.plan.replan && state.plan.replan.block === block) return null
  const next = above
    .filter((a) => !handled.includes(a.need))
    .sort((a, b) => b.value - a.value)[0]
  if (!next) return null
  const parts = (state.plan.parts ?? []).map((p) => ({ ...p }))
  let dropped = [...(state.plan.droppedParts ?? [])]
  const why = needReason(next.need)
  const needWhat = NEED_PLAN[next.need]
  const needKey = normPartText(needWhat)
  const stored = typeof state.plan.part === 'number' && state.plan.part >= 0 && state.plan.part < parts.length ? state.plan.part : -1
  const activeIdx = stored >= 0 && partIsOpen(parts[stored]) ? stored : parts.findIndex((p) => partIsOpen(p))
  let idx = parts.findIndex((p) => normPartText(p.what) === needKey)
  const droppedNeed = dropped.find((r) => normPartText(r.what) === needKey)
  if (idx < 0 && droppedNeed) {
    dropped = dropped.filter((r) => normPartText(r.what) !== needKey)
    if (parts.length < MAX_PLAN_PARTS) {
      parts.push({
        at: droppedNeed.at,
        what: needWhat,
        why,
        status: 'changed',
        note: why,
        revisedAt: now.toISOString(),
      })
      idx = parts.length - 1
    } else if (activeIdx >= 0) {
      idx = activeIdx
      parts[idx] = { ...parts[idx], what: needWhat, why, status: 'changed', note: why, revisedAt: now.toISOString() }
    } else {
      idx = 0
      parts[idx] = { ...parts[idx], what: needWhat, why, status: 'changed', note: why, revisedAt: now.toISOString() }
    }
  } else if (idx >= 0) {
    parts[idx] = { ...parts[idx], why, status: 'changed', note: why, revisedAt: now.toISOString() }
  } else if (activeIdx >= 0) {
    idx = activeIdx
    parts[idx] = { ...parts[idx], what: needWhat, why, status: 'changed', note: why, revisedAt: now.toISOString() }
  } else if (parts.length < MAX_PLAN_PARTS) {
    parts.push({ at: timeWord(hourNow(state)), what: needWhat, why, status: 'changed', note: why, revisedAt: now.toISOString() })
    idx = parts.length - 1
  } else if (parts.length) {
    idx = 0
    parts[idx] = { ...parts[idx], what: needWhat, why, status: 'changed', note: why, revisedAt: now.toISOString() }
  }
  if (idx < 0) return null
  dropped = dropped.filter((r) => normPartText(r.what) !== needKey)
  state.plan.parts = parts
  state.plan.droppedParts = dropped
  state.plan.part = idx
  state.plan.openTime = false
  state.plan.partNote = why
  state.plan.needsHandled = [...handled, next.need]
  state.plan.replan = { at: now.toISOString(), need: next.need, why, block }
  return { need: next.need, why }
}

export type PlanAct = {
  action: string
  doing?: string
  params?: Record<string, string>
  say?: string
  think?: string
  next?: string
  because?: string
  notice?: string
  consider?: string
  interest?: string
  planChoice?: string
  planWhy?: string
  planPart?: { at?: string; what?: string; why?: string }
}

export type PlanDecision = {
  choice: PlanChoice
  why: string
  partText: string
}

const planFitsAct = (part: DayPart, chosen: PlanAct): boolean => {
  const partWords = tokens(part.what)
  if (!partWords.size) return true
  const actText = [
    chosen.action,
    chosen.doing ?? '',
    ...Object.values(chosen.params ?? {}),
    chosen.next ?? '',
    chosen.say ?? '',
  ].join(' ')
  const actWords = tokens(actText)
  for (const w of partWords) if (actWords.has(w)) return true
  return false
}

const isCarriedLine = (line: string): boolean => /^I am still with what I chose\b/i.test(line.trim())

/** Every plan why is plain first-person words in his own voice. */
const plainPlanWhy = (raw: unknown): string => {
  let line = cleanSentence(raw, 22)
  if (!line || isCarriedLine(line)) return ''
  if (/^(that is where|that's where|this is where|there is where)\b/i.test(line)) return ''
  if (/\blean to now\b/i.test(line)) return ''
  if (/\b(json|schema|token|tokens|prompt|output|valid|machine)\b/i.test(line)) return ''
  line = line
    .replace(/\byourself\b/gi, 'myself')
    .replace(/\byour\b/gi, 'my')
    .replace(/\byou\b/gi, 'I')
  if (!/\b(I|I'm|I've|I'd|I'll|my|me|mine|myself)\b/i.test(line)) {
    if (/^to\b/i.test(line)) line = `I want ${line}`
    else if (/^(the|a|an|it|this|that|there)\b/i.test(line)) line = `I notice ${line}`
    else line = `I want to ${line}`
  }
  return cleanSentence(line, 24)
}

/** A fresh reason from this block's own words, never the carried line, and always first person. */
const freshPullWhy = (chosen: PlanAct, fallback: string): string => {
  for (const raw of [
    chosen.planWhy,
    chosen.notice,
    chosen.think,
    chosen.consider,
    chosen.interest,
    chosen.next,
    chosen.because,
  ]) {
    const line = plainPlanWhy(raw)
    if (line) return line
  }
  return plainPlanWhy(fallback) || 'I wanted to follow what pulled me'
}

/**
 * Record how this pick used the plan. A break must leave a fresh plain reason
 * from this block and the part revised or dropped; add/revise/drop are always
 * open. Once a part is dropped it stays dropped for this block; the next pick
 * works on an active part. A high-need replan wins the first pick of its block.
 */
export function applyPlanDecision(args: {
  state: CreatureState
  chosen: PlanAct
  now: Date
  firstDecision?: boolean
  replan?: { need: string; why: string } | null
}): PlanDecision {
  const { state, chosen, now } = args
  if (!state.plan) return { choice: 'follow', why: '', partText: '' }
  const plan = state.plan
  const parts: DayPart[] = (plan.parts ?? []).map((p) => ({ ...p }))
  let dropped: DroppedPart[] = [...(plan.droppedParts ?? [])]
  const hour = hourNow(state)
  const stored = typeof plan.part === 'number' && plan.part >= 0 && plan.part < parts.length ? plan.part : -1
  let idx = stored >= 0 && partIsOpen(parts[stored]) ? stored : parts.findIndex((p) => partIsOpen(p))
  const open = plan.openTime === true || plan.part === null || idx < 0
  if (open) idx = -1
  const part = idx >= 0 ? parts[idx] : null
  const partText = part ? planPartText(part) : ''
  const explicitRaw = String(chosen.planChoice ?? '').trim().toLowerCase()
  const explicit = ['follow', 'break', 'revise', 'drop', 'add'].includes(explicitRaw)
    ? (explicitRaw as 'follow' | 'break' | 'revise' | 'drop' | 'add')
    : ''
  const plainWhy = (fallback: string): string => freshPullWhy(chosen, fallback)

  const commit = (): void => {
    plan.parts = parts
    plan.droppedParts = dropped
  }
  const logDrop = (p: DayPart, why: string): void => {
    dropped = addDropped(dropped, p, why, now)
  }
  const setOpenTime = (why: string): void => {
    const active = parts.findIndex((p) => partIsOpen(p))
    if (active >= 0) {
      plan.part = choosePartIndex(parts, hour)
      plan.openTime = false
    } else {
      plan.part = null
      plan.openTime = true
    }
    plan.partNote = why
    commit()
  }
  const reopen = (i: number, why: string): void => {
    if (!parts[i]) return
    if (parts[i].status === 'dropped') {
      parts[i] = { ...parts[i], status: 'changed', note: why, revisedAt: now.toISOString() }
    }
    dropped = dropped.filter((r) => normPartText(r.what) !== normPartText(parts[i].what))
    plan.part = i
    plan.openTime = false
    plan.partNote = why
  }
  const addOrReopen = (what: string, at: string, why: string, partWhy: string): number => {
    const existing = parts.findIndex((p) => normPartText(p.what) === normPartText(what))
    if (existing >= 0) {
      reopen(existing, why)
      return existing
    }
    if (parts.length >= MAX_PLAN_PARTS) {
      plan.partNote = why
      return -1
    }
    const logIdx = dropped.findIndex((r) => normPartText(r.what) === normPartText(what))
    if (logIdx >= 0) {
      const rec = dropped[logIdx]
      dropped = dropped.filter((_, i) => i !== logIdx)
      parts.push({
        at: at || rec.at,
        what: rec.what || what,
        why: partWhy || why || rec.why,
        status: 'changed',
        note: why,
        revisedAt: now.toISOString(),
      })
    } else {
      parts.push({
        at: at || timeWord(hourNow(state)),
        what,
        why: partWhy || why,
        status: 'added',
        note: why,
        revisedAt: now.toISOString(),
      })
    }
    const i = parts.length - 1
    plan.part = i
    plan.openTime = false
    plan.partNote = why
    return i
  }

  // A pressing need changed the plan before the pick; the first pick of the
  // block carries that replan and the reason naming the need.
  if (args.replan && args.firstDecision) {
    commit()
    plan.partNote = args.replan.why
    return { choice: 'replan', why: args.replan.why, partText }
  }

  if (!explicit) {
    if (args.firstDecision && part && idx >= 0) {
      if (planFitsAct(part, chosen)) return { choice: 'follow', why: '', partText }
      const why = plainWhy('something in front of me pulled me another way')
      parts[idx] = { ...part, status: 'dropped', note: why, revisedAt: now.toISOString() }
      logDrop(parts[idx], why)
      setOpenTime(why)
      return { choice: 'break', why, partText }
    }
    return { choice: 'follow', why: '', partText }
  }

  if (explicit === 'follow') {
    if (!part || idx < 0) return { choice: 'follow', why: '', partText }
    if (planFitsAct(part, chosen)) return { choice: 'follow', why: plainPlanWhy(chosen.planWhy) || '', partText }
    // The model said follow but its act clearly belongs to something else: it
    // is a real break, and it still leaves a fresh reason and a dropped part.
    const why = plainWhy('something in front of me pulled me another way')
    parts[idx] = { ...part, status: 'dropped', note: why, revisedAt: now.toISOString() }
    logDrop(parts[idx], why)
    setOpenTime(why)
    return { choice: 'break', why, partText }
  }

  if (explicit === 'break') {
    const why = plainWhy('something in front of me pulled me another way')
    const newWhat = clean(chosen.planPart?.what, 14)
    const at = clean(chosen.planPart?.at, 6)
    const newWhy = plainPlanWhy(chosen.planPart?.why)
    if (newWhat) {
      if (part && idx >= 0) {
        const dup = parts.findIndex((p, i) => i !== idx && normPartText(p.what) === normPartText(newWhat))
        if (dup >= 0) {
          parts[idx] = { ...part, status: 'dropped', note: why, revisedAt: now.toISOString() }
          logDrop(parts[idx], why)
          reopen(dup, why)
          dropped = dropped.filter((r) => normPartText(r.what) !== normPartText(parts[dup].what))
        } else {
          parts[idx] = {
            ...part,
            at: at || part.at,
            what: newWhat,
            why: newWhy || plainPlanWhy(part.why) || why,
            status: 'changed',
            note: why,
            revisedAt: now.toISOString(),
          }
          dropped = dropped.filter((r) => normPartText(r.what) !== normPartText(newWhat))
          plan.part = idx
          plan.openTime = false
          plan.partNote = why
        }
      } else {
        addOrReopen(newWhat, at, why, newWhy)
      }
      commit()
      return { choice: 'break', why, partText }
    }
    if (part && idx >= 0) {
      parts[idx] = { ...part, status: 'dropped', note: why, revisedAt: now.toISOString() }
      logDrop(parts[idx], why)
    }
    setOpenTime(why)
    return { choice: 'break', why, partText }
  }

  if (explicit === 'revise') {
    const why = plainWhy('I changed the plan to fit what is real now')
    const newWhat = clean(chosen.planPart?.what, 14)
    const at = clean(chosen.planPart?.at, 6)
    const newWhy = plainPlanWhy(chosen.planPart?.why)
    if (!part || idx < 0) {
      if (newWhat) addOrReopen(newWhat, at, why, newWhy)
      commit()
      return { choice: 'revise', why, partText }
    }
    const dup = newWhat ? parts.findIndex((p, i) => i !== idx && normPartText(p.what) === normPartText(newWhat)) : -1
    if (dup >= 0) {
      reopen(dup, why)
    } else {
      parts[idx] = {
        ...part,
        at: at || part.at,
        what: newWhat || part.what,
        why: newWhy || plainPlanWhy(part.why) || why,
        status: 'changed',
        note: why,
        revisedAt: now.toISOString(),
      }
      if (newWhat) dropped = dropped.filter((r) => normPartText(r.what) !== normPartText(newWhat))
      plan.part = idx
      plan.openTime = false
      plan.partNote = why
    }
    commit()
    return { choice: 'revise', why, partText }
  }

  if (explicit === 'drop') {
    const why = plainWhy('I am letting that part go')
    if (part && idx >= 0) {
      parts[idx] = { ...part, status: 'dropped', note: why, revisedAt: now.toISOString() }
      logDrop(parts[idx], why)
    }
    setOpenTime(why)
    return { choice: 'drop', why, partText }
  }

  // explicit === 'add'
  const why = plainWhy('I want to make room for what came up today')
  const what = clean(chosen.planPart?.what, 14)
  const at = clean(chosen.planPart?.at, 6)
  const partWhy = plainPlanWhy(chosen.planPart?.why)
  if (!what) {
    commit()
    plan.partNote = why
    return { choice: 'add', why, partText }
  }
  addOrReopen(what, at, why, partWhy)
  commit()
  return { choice: 'add', why, partText }
}

/** What his feelings pull back into view now: quiet things, curiosities or what worked. */
export function moodPullOf(state: CreatureState): MoodPull {
  const f = state.feelings
  const joy = Number.isFinite(f?.joy) ? Number(f?.joy) : Number.isFinite(state.mood) ? state.mood : 0.5
  const wonder = Number.isFinite(f?.wonder) ? Number(f?.wonder) : 0.5
  const calm = Number.isFinite(f?.calm) ? Number(f?.calm) : 0.5
  const energy = Number.isFinite(f?.energy) ? Number(f?.energy) : Number.isFinite(state.energy) ? state.energy : 0.5
  const fullness = Number.isFinite(f?.fullness) ? Number(f?.fullness) : 0.5
  const lowFeeling: Feeling | null = joy < 0.35 ? 'joy' : calm < 0.3 ? 'calm' : energy < 0.3 ? 'energy' : null
  if (lowFeeling) {
    return {
      key: 'quiet',
      feeling: lowFeeling,
      line: `my ${lowFeeling} is low now, so quiet, dim things come back into view`,
    }
  }
  const high: { spec: MemoryPull; value: number }[] = []
  if (wonder >= 0.6) {
    high.push({
      spec: {
        key: 'curiosity',
        feeling: 'wonder',
        line: 'my wonder is high now, so the things I keep wondering about come back into view',
      },
      value: wonder,
    })
  }
  if (joy >= 0.6) {
    high.push({
      spec: { key: 'worked', feeling: 'joy', line: 'I feel joy now, so what worked before comes back into view' },
      value: joy,
    })
  }
  if (calm >= 0.75) {
    high.push({
      spec: { key: 'quiet', feeling: 'calm', line: 'I feel calm now, so quiet, dim things come back into view' },
      value: calm,
    })
  }
  high.sort((a, b) => b.value - a.value)
  if (high.length) {
    return { ...high[0].spec, ...(high[1] ? { second: high[1].spec } : {}) }
  }
  const values: [Feeling, number][] = [
    ['wonder', wonder],
    ['joy', joy],
    ['calm', calm],
    ['energy', energy],
    ['fullness', fullness],
  ]
  const top = values.sort((a, b) => b[1] - a[1])[0][0]
  return { key: 'steady', feeling: top, line: 'these real things sit close to how I feel now' }
}

const quietWords = /\b(quiet|dim|dusk|dark|low|slow|soft|still|rest|rested|tired|alone|grey|gray|sleep|night|lamp|flat|calm|gentle|watched|sat|stood|faded)\b/i

type Candidate = { kind: RetrievedMemory['kind']; text: string; why: string; source: MemorySource }

const interleaveGroups = (groups: Candidate[][]): Candidate[] => {
  const max = Math.max(0, ...groups.map((g) => g.length))
  const out: Candidate[] = []
  for (let i = 0; i < max; i++) {
    for (const group of groups) {
      const item = group[i]
      if (item) out.push(item)
    }
  }
  return out
}

const candidateList = (key: MemoryPull['key'], state: CreatureState): Candidate[] => {
  const raw = (value: unknown): string => String(value ?? '').replace(/\s+/g, ' ').trim()
  const reverse = <T,>(list: T[]): T[] => [...list].reverse()
  const mk = (
    source: MemorySource,
    kind: RetrievedMemory['kind'],
    lines: unknown[],
    why: string,
  ): Candidate[] =>
    lines.map((line) => raw(line)).filter(Boolean).map((text) => ({ kind, text, why, source }))

  const memories = reverse(state.memory ?? []).map((m) => raw(m.text)).filter(Boolean)
  const journal = reverse(state.journal ?? []).map((j) => raw(j.text)).filter(Boolean)
  const board = [
    ...reverse(state.board ?? []).map((b) => raw(b.text)),
    ...(state.parkboard?.text ? [raw(state.parkboard.text)] : []),
  ].filter(Boolean)
  const asks = [
    ...reverse(state.hisAsks ?? []).map((a) => raw(a.text)),
    ...reverse(state.requests ?? [])
      .filter((r) => r.answer === 'open' || !r.answer)
      .map((r) => raw(r.question || r.text)),
  ].filter(Boolean)
  const discoveries = reverse(state.discoveries ?? []).map((d) => raw(d.text)).filter(Boolean)
  const ponders = reverse(state.ponders ?? []).map((p) => raw(p.what)).filter(Boolean)
  const lookups = reverse(state.lookups ?? [])
    .map((l) => raw(l.learned || l.title || (l.lines && l.lines[0]) || ''))
    .filter(Boolean)
  const wonders = reverse(state.wonders ?? []).filter((w) => raw(w.text || w.question || w.what))
  const wonderText = (w: NonNullable<CreatureState['wonders']>[number]): string => raw(w.text || w.question || w.what)
  const unvisitedWonders = wonders.filter(
    (w) => (w.status ?? 'open') === 'open' && !w.triedAt && !(w as unknown as { lookedAt?: string }).lookedAt,
  )
  const revisitedWonders = wonders.filter((w) => !unvisitedWonders.includes(w))
  const paintings = reverse((state as WithMade).made ?? [])
    .filter((m) => m.kind === 'painting' && raw(m.note?.works || m.title))
    .map((m) => raw(m.note?.works || m.title))
  const tries = reverse(state.tries ?? [])
    .filter((t) => raw(t.what || t.action))
    .map((t) => raw(t.what || t.action))
  const goodTries = reverse(state.tries ?? [])
    .filter((t) => {
      const felt = t.felt ?? ({} as Record<string, number>)
      return (
        (Number(felt.joy ?? 0) >= 60 || Number(felt.calm ?? 0) >= 60 || Number(felt.wonder ?? 0) >= 75) &&
        Boolean(raw(t.what || t.action))
      )
    })
    .map((t) => raw(t.what || t.action))
  const deedResults = reverse(state.decisions ?? [])
    .filter((d) => d.ok !== false && raw(d.result))
    .map((d) => raw(d.result))

  const allSources = (why: (source: MemorySource) => string, filter: (line: string) => boolean = () => true): Candidate[][] => {
    const build = (source: MemorySource, kind: RetrievedMemory['kind'], lines: string[]): Candidate[] =>
      mk(source, kind, lines, why(source)).filter((c) => filter(c.text))
    return [
      build('memory', 'memory', memories),
      build('journal', 'memory', journal),
      build('board', 'memory', board),
      build('ask', 'memory', asks),
      build('discovery', 'memory', discoveries),
      build('ponder', 'memory', ponders),
      build('lookup', 'memory', lookups),
      build('wonder', 'wonder', unvisitedWonders.map(wonderText)),
      build('wonder', 'wonder', revisitedWonders.map(wonderText)),
      build('painting', 'painting', paintings),
      build('memory', 'memory', tries),
      build('memory', 'memory', deedResults),
    ]
  }

  let groups: Candidate[][]
  if (key === 'quiet') {
    const why = (s: MemorySource): string =>
      s === 'painting' ? 'it is a quiet picture, like I feel now' : s === 'wonder' ? 'it is a quiet wondering, like I feel now' : 'it is quiet and dim, like I feel now'
    const quietGroups = allSources(why, (line) => quietWords.test(line))
    const quietCount = quietGroups.reduce((n, g) => n + g.length, 0)
    groups = quietCount >= 3 ? quietGroups : [...quietGroups, ...allSources(() => 'it is a quiet thing that stays close now')]
  } else if (key === 'curiosity') {
    const why = (s: MemorySource): string => {
      if (s === 'journal') return 'it is a line from my own journal'
      if (s === 'board') return 'it is a note from the board'
      if (s === 'ask') return 'it is a question I asked or kept'
      if (s === 'discovery') return 'it is something I found in the yard'
      if (s === 'ponder') return 'it is something I stood and thought about'
      if (s === 'lookup') return 'it is something I read and kept'
      if (s === 'wonder') return 'it is a curiosity I keep coming back to'
      if (s === 'painting') return 'it is something I looked at closely and want to look at again'
      return 'it is a real thing I keep turning over'
    }
    const build = (source: MemorySource, kind: RetrievedMemory['kind'], lines: string[], lineWhy: string): Candidate[] =>
      mk(source, kind, lines, lineWhy)
    groups = [
      build('wonder', 'wonder', unvisitedWonders.map(wonderText), 'it is a curiosity I have not gone back to yet'),
      build('lookup', 'memory', lookups, why('lookup')),
      build('journal', 'memory', journal, why('journal')),
      build('ponder', 'memory', ponders, why('ponder')),
      build('discovery', 'memory', discoveries, why('discovery')),
      build('board', 'memory', board, why('board')),
      build('ask', 'memory', asks, why('ask')),
      build('wonder', 'wonder', revisitedWonders.map(wonderText), why('wonder')),
      build('memory', 'memory', memories, why('memory')),
      build('painting', 'painting', paintings, why('painting')),
      build('memory', 'memory', tries, why('memory')),
      build('memory', 'memory', deedResults, why('memory')),
    ]
  } else if (key === 'worked') {
    const why = (s: MemorySource): string => {
      if (s === 'painting') return 'it came out well before and it feels good to remember'
      if (s === 'journal') return 'it is a line I wrote on a day that stayed with me'
      if (s === 'discovery') return 'it is something that worked in the yard'
      if (s === 'lookup') return 'it is something I read that stayed with me'
      if (s === 'board') return 'it is a note that stood out to me'
      if (s === 'ask') return 'it is something I asked and kept'
      if (s === 'ponder') return 'it is something I thought through'
      if (s === 'wonder') return 'it is a curiosity that stayed with me'
      return 'it went well before and sits close now'
    }
    const build = (source: MemorySource, kind: RetrievedMemory['kind'], lines: string[], lineWhy: string): Candidate[] =>
      mk(source, kind, lines, lineWhy)
    groups = [
      build('painting', 'painting', paintings, why('painting')),
      build('memory', 'memory', goodTries, 'it felt good when I did it before'),
      build('journal', 'memory', journal, why('journal')),
      build('discovery', 'memory', discoveries, why('discovery')),
      build('memory', 'memory', deedResults, why('memory')),
      build('lookup', 'memory', lookups, why('lookup')),
      build('board', 'memory', board, why('board')),
      build('ask', 'memory', asks, why('ask')),
      build('ponder', 'memory', ponders, why('ponder')),
      build('wonder', 'wonder', [...unvisitedWonders, ...revisitedWonders].map(wonderText), why('wonder')),
      build('memory', 'memory', memories, why('memory')),
      build('memory', 'memory', tries, 'it is something I tried before'),
    ]
  } else {
    groups = allSources(() => 'these real things sit close to how I feel now')
  }
  const out: Candidate[] = []
  const seen = new Set<string>()
  for (const c of interleaveGroups(groups)) {
    const k = `${c.kind}|${c.text.toLowerCase()}`
    if (seen.has(k)) continue
    seen.add(k)
    out.push(c)
  }
  return out
}

/** The memories that came back in the previous block, so they do not freeze. */
const previousBlockKeys = (state: CreatureState): Set<string> => {
  const decisions = (state.decisions ?? []).filter((d) => Array.isArray(d.memories) && d.memories.length > 0)
  const keys = new Set<string>()
  if (!decisions.length) return keys
  const start = Date.parse(String(state.plan?.startedAt ?? ''))
  const end = Date.parse(String(state.plan?.endsAt ?? ''))
  let prev = decisions.filter(
    (d) =>
      Number.isFinite(start) &&
      Date.parse(String(d.at ?? '')) >= start - 1000 &&
      (!Number.isFinite(end) || Date.parse(String(d.at ?? '')) <= end + 5000),
  )
  if (!prev.length) prev = [decisions[decisions.length - 1]]
  for (const d of prev) {
    for (const m of d.memories ?? []) {
      if (m?.text) keys.add(`${m.kind}|${String(m.text).toLowerCase()}`)
    }
  }
  return keys
}

/**
 * Pick up to three real things from state for the current mood. The returned
 * text is always copied from a real state entry, never made up. Memories from
 * the previous block are skipped so the pull moves; two high feelings share
 * the slots; each item names the feeling that pulled it.
 */
export function retrieveMemories(
  state: CreatureState,
  _now: Date = new Date(),
): { pull: MoodPull; items: RetrievedMemory[] } {
  const pull = moodPullOf(state)
  const prev = previousBlockKeys(state)
  const items: RetrievedMemory[] = []
  const seen = new Set<string>()
  const addFrom = (spec: MemoryPull, max: number, allowPrev: boolean): void => {
    let added = 0
    for (const c of candidateList(spec.key, state)) {
      if (items.length >= 3 || added >= max) break
      const key = `${c.kind}|${c.text.toLowerCase()}`
      if (seen.has(key)) continue
      if (!allowPrev && prev.has(key)) continue
      seen.add(key)
      items.push({ ...c, feeling: spec.feeling })
      added += 1
    }
  }
  addFrom(pull, pull.second ? 2 : 3, false)
  if (pull.second) addFrom(pull.second, 3 - items.length, false)
  if (items.length < 3) addFrom(pull, 3 - items.length, false)
  if (items.length < 3 && pull.second) addFrom(pull.second, 3 - items.length, false)
  // If no fresh line exists at all, bring back at most one old line so the
  // next block still differs in at least two of its three memories.
  if (!items.length) {
    addFrom(pull, 1, true)
    if (pull.second && items.length < 1) addFrom(pull.second, 1, true)
  }
  return { pull, items }
}

/** The prompt for the one short reflection at his night. */
export function reflectionPrompt(state: CreatureState, today: string): DayPlanPrompt {
  const deeds = (state.decisions ?? []).filter((d) => d && (d.action || d.result))
  const todayDeeds = deeds.filter((d) => {
    const at = Date.parse(String(d.at ?? ''))
    return Number.isFinite(at) && localDateKey(new Date(at)) === today
  })
  const real = (todayDeeds.length ? todayDeeds : deeds.slice(-12)).slice(-18)
  const deedLines = real.map((d) => {
    const detail = String(d.result || d.because || '').replace(/\s+/g, ' ').trim()
    const head = `${String(d.at ?? '').slice(11, 16)} ${d.action}${d.params?.what ? ` (${d.params.what})` : ''}`
    return `- ${head}: ${detail}${d.ok === false ? ' (it did not work)' : ''}`
  })
  const wonderLines = (state.wonders ?? [])
    .filter((w) => {
      const at = Date.parse(String(w.at ?? ''))
      return Number.isFinite(at) && localDateKey(new Date(at)) === today
    })
    .slice(-4)
    .map((w) => `- ${w.text || w.question || w.what}`)
  const pictureLines = ((state as WithMade).made ?? [])
    .filter((m) => {
      const at = Date.parse(String(m.at ?? ''))
      return m.kind === 'painting' && (!Number.isFinite(at) || localDateKey(new Date(at)) === today)
    })
    .slice(-3)
    .map((m) => `- ${m.title || m.subject || 'a painting'}`)
  const planLines = (state.plan?.parts ?? []).map((p) => `- ${p.at} ${p.what}${p.status && p.status !== 'planned' ? ` (${p.status}${p.note ? `: ${p.note}` : ''})` : ''}`)
  const droppedLines = (state.plan?.droppedParts ?? []).map((p) => `- ${p.at} ${p.what} (let go: ${p.note || p.why})`)
  const reflectionPlan = [
    planLines.length ? `Your loose plan for today was:\n${planLines.join('\n')}` : '',
    droppedLines.length ? `Parts you let go of today:\n${droppedLines.join('\n')}` : '',
  ].filter(Boolean)
  const f = state.feelings
  const feelingLine = f
    ? `fullness ${Math.round(f.fullness * 100)}, energy ${Math.round(f.energy * 100)}, wonder ${Math.round(f.wonder * 100)}, joy ${Math.round(f.joy * 100)}, calm ${Math.round(f.calm * 100)}`
    : `mood ${Math.round(state.mood * 100)}`

  const system =
    'You are Rivet, a robot Pino-bird in a small computer world. At your night you write a short reflection on the day that really happened. ' +
    'Write in the first person, plain words, two or three short sentences. Use only the real events below. Do not invent things you did not do, places you did not go, or feelings you did not have. ' +
    'No list, no heading, no emoji, no JSON, no greeting, no advice to the reader. Do not write as an assistant. ' +
    'This reflection will be read tomorrow morning before you write your loose plan for the day, so keep it true and short. Answer with the reflection only.'
  const user = [
    `It is night at the end of day ${state.day} (${today}).`,
    `How you feel now out of 100: ${feelingLine}.`,
    deedLines.length ? `Real things you did today, oldest first:\n${deedLines.join('\n')}` : 'Today you did not do a thing you can name.',
    wonderLines.length ? `What you wondered about today:\n${wonderLines.join('\n')}` : '',
    pictureLines.length ? `Pictures you made today:\n${pictureLines.join('\n')}` : '',
    ...reflectionPlan,
    'Write two or three plain sentences on how this day really went. Reflection only.',
  ]
    .filter(Boolean)
    .join('\n')
  return { system, user }
}

const cleanReflection = (raw: string | null): string => {
  if (!raw) return ''
  let text = raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/^(here is|this is)\b[^:]*:\s*/i, '')
    .replace(/[#*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return ''
  if (/[{}]|https?:|\bjson\b|\bas an ai\b|\baction\s*:/i.test(text)) return ''
  const sentences = text.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [text.trim()]
  if (sentences.length > 4) text = sentences.slice(0, 4).join(' ')
  text = text.slice(0, 600).trim()
  return text
}

const fallbackReflection = (state: CreatureState): string => {
  const real = (state.decisions ?? []).filter((d) => d && d.ok !== false && d.result).slice(-3)
  if (!real.length) return 'Today was quiet and I stayed with small things. I will carry that steadiness into tomorrow.'
  const lines = real.map((d) => String(d.result).replace(/\bYou\b/g, 'I').replace(/\byou\b/g, 'I').replace(/\s+/g, ' ').trim())
  const short = lines.slice(-2).join(' ')
  return `${short}${/[.!?]$/.test(short) ? '' : '.'} I want to carry that into tomorrow.`.slice(0, 600)
}

/**
 * At his night, once for the day: one model call writes a short reflection from
 * the real events. The reflection is stored in `state.dayReflection` and is fed
 * into the next morning's plan prompt.
 */
export async function reflectOnDay(args: {
  state: CreatureState
  soul?: Soul
  now: Date
  ask?: AskDay
  force?: boolean
}): Promise<{ made: boolean; source: 'model' | 'own' | null; text?: string; reason?: string }> {
  const { state, soul, now } = args
  const today = state.localDate || localDateKey(now)
  if (!args.force) {
    if (state.dayReflection?.day === today) return { made: false, source: null, reason: 'already reflected' }
    const hour = hourNow(state)
    if (!(hour >= 21 || hour < 5)) return { made: false, source: null, reason: 'not night' }
  }
  const prompt = reflectionPrompt(state, today)
  const ask = args.ask ?? ((system, user, kind) => askNvidia(system, user, kind))
  let call: Pick<ModelCall, 'text' | 'error' | 'tokens' | 'model'> | null = null
  try {
    call = await ask(prompt.system, prompt.user, 'reply')
  } catch (err) {
    call = { text: null, error: String((err as Error)?.message ?? err), tokens: undefined, model: null }
  }
  if (lineStopped() || call?.error === 'dropped for a line') {
    return { made: false, source: null, reason: 'dropped for a line' }
  }
  if (soul && call?.tokens) {
    soul.runs.tokensIn += call.tokens.in ?? 0
    soul.runs.tokensOut += call.tokens.out ?? 0
  }
  if (soul && call?.model) soul.runs.lastModel = call.model
  let text = ''
  let source: 'model' | 'own' = 'own'
  if (call?.text) {
    const got = cleanReflection(call.text)
    if (got && got.split(/\s+/).filter(Boolean).length >= 5) {
      text = got
      source = 'model'
    }
  }
  if (!text) text = fallbackReflection(state)
  const record: DayReflection = { day: today, text, at: now.toISOString(), source }
  state.dayReflection = record
  state.events = [
    ...(state.events ?? []),
    { at: now.toISOString(), kind: 'memory' as const, text: `night reflection (${source}): ${text}` },
  ].slice(-80)
  return { made: true, source, text }
}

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

import type { CreatureState, DayPart, DayReflection, Feeling, Plan } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import type { ModelCall } from './model'
import { askNvidia, lineStopped } from './model'
import { localDateKey } from './apply'

/** A need at or past this mark is loud enough to change the plan. */
export const HIGH_NEED = 0.6

export type PlanChoice = 'follow' | 'break' | 'revise' | 'drop' | 'add' | 'replan'

export type RetrievedMemory = {
  kind: 'memory' | 'wonder' | 'painting'
  text: string
  why: string
  /** which of his five feelings pulled this memory back */
  feeling: Feeling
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

const choosePartIndex = (parts: DayPart[], hour: number): number => {
  if (!parts.length) return 0
  const active = parts.map((p, i) => ({ p, i })).filter(({ p }) => p.status !== 'dropped')
  const pool = active.length ? active : parts.map((p, i) => ({ p, i }))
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

const openPart = (state: CreatureState, now: Date): DayPart => ({
  at: timeWord(hourNow(state)),
  what: 'take the day as it comes',
  why: 'the earlier plan was dropped and the day is open',
  status: 'added',
  note: 'added after an earlier part was dropped',
  revisedAt: now.toISOString(),
})

const ensureActivePart = (parts: DayPart[], state: CreatureState, now: Date): void => {
  if (parts.some((p) => p.status !== 'dropped')) return
  parts.push(openPart(state, now))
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
  return parts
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
    'Each morning you write yourself a loose plan for the day: three to five parts, each with a time of day, one plain sentence for what you might do, and one plain sentence for why. ' +
    'It is not a schedule and it does not lock you in: during the day a part can be changed, dropped or added, and a pressing need can replan the block. ' +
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
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const at = clean(row.at ?? row.time, 6)
    const what = clean(row.what ?? row.do, 14)
    const why = cleanSentence(row.why ?? row.because, 22)
    if (!at || !what || !why) continue
    if (/[{}]|https?:|as an ai|json/i.test(`${at} ${what} ${why}`)) continue
    parts.push({ at, what, why, status: 'planned' })
    if (parts.length === 5) break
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
  state.plan = {
    ...base,
    day: today,
    parts,
    part: choosePartIndex(parts, hourNow(state)),
    partNote: '',
    daySource: source,
    dayMadeAt: now.toISOString(),
    replan: null,
    ...(state.dayReflection?.text ? { fromReflection: clean(state.dayReflection.text, 120) } : {}),
  }
  state.events = [
    ...(state.events ?? []),
    {
      at: now.toISOString(),
      kind: 'memory' as const,
      text: `today's loose plan (${source}): ${parts.map((p) => `${p.at}: ${p.what} because ${p.why}`).join('; ')}`,
    },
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
): { day: string; parts: DayPart[]; part: number } {
  const today = state.localDate || localDateKey(now)
  const prior = state.plan
  const sameDay = prior?.day === today && (prior.parts?.length ?? 0) > 0
  const parts = sameDay
    ? (prior!.parts ?? []).map((p) => ({ ...p }))
    : fallbackPlanParts(state).map((p) => ({ ...p }))
  ensureActivePart(parts, state, now)
  return { day: today, parts, part: choosePartIndex(parts, hourNow(state)) }
}

/** The prompt lines that put the loose plan and the current part in front of him. */
export function planPromptOf(state: CreatureState): string {
  const plan = state.plan
  const parts = plan?.parts ?? []
  if (!parts.length) return ''
  const stored = typeof plan?.part === 'number' && plan.part >= 0 && plan.part < parts.length ? plan.part : -1
  const active = parts.findIndex((p) => p.status !== 'dropped')
  const idx = stored >= 0 && parts[stored]?.status !== 'dropped' ? stored : active >= 0 ? active : choosePartIndex(parts, hourNow(state))
  const rows = parts.map((p, i) => {
    const mark = i === idx ? '[this block] ' : ''
    const stateNote = p.status && p.status !== 'planned' ? ` (${p.status}${p.note ? `: ${p.note}` : ''})` : ''
    return `- ${mark}${p.at}: ${p.what} — because ${p.why}${stateNote}`
  })
  const nowPart = parts[idx]
  return (
    `Your loose plan for today (${plan?.day ?? state.localDate}):\n${rows.join('\n')}\n` +
    `The plan part in front of you now: "${planPartText(nowPart)}". Let it be one of the things you choose from. ` +
    `You may follow it, or break from it with a real reason; then the part is revised with that reason or dropped, and you may always add a part. You are never locked in.`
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
  if (!state.plan?.parts?.length) return null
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
  const parts = state.plan.parts.map((p) => ({ ...p }))
  const stored = typeof state.plan.part === 'number' && state.plan.part >= 0 && state.plan.part < parts.length ? state.plan.part : -1
  let idx = stored >= 0 && parts[stored].status !== 'dropped' ? stored : choosePartIndex(parts, hourNow(state))
  if (!parts[idx] || parts[idx].status === 'dropped') {
    parts.push(openPart(state, now))
    idx = parts.length - 1
  }
  const why = needReason(next.need)
  parts[idx] = {
    ...parts[idx],
    what: NEED_PLAN[next.need],
    why,
    status: 'changed',
    note: why,
    revisedAt: now.toISOString(),
  }
  state.plan.parts = parts
  state.plan.part = idx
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

/** A fresh reason from this block's own words, never the carried line. */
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
    const line = cleanSentence(raw, 22)
    if (line && !isCarriedLine(line)) return line
  }
  return fallback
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
  if (!state.plan?.parts?.length) {
    return { choice: 'follow', why: '', partText: '' }
  }
  const parts = state.plan.parts.map((p) => ({ ...p }))
  const hour = hourNow(state)
  const stored = typeof state.plan.part === 'number' && state.plan.part >= 0 && state.plan.part < parts.length ? state.plan.part : -1
  let idx = stored >= 0 && parts[stored].status !== 'dropped' ? stored : choosePartIndex(parts, hour)
  if (!parts[idx] || parts[idx].status === 'dropped') {
    parts.push(openPart(state, now))
    idx = parts.length - 1
  }
  const part = parts[idx]
  const partText = planPartText(part)
  const explicitRaw = String(chosen.planChoice ?? '').trim().toLowerCase()
  const explicit = ['follow', 'break', 'revise', 'drop', 'add'].includes(explicitRaw)
    ? (explicitRaw as 'follow' | 'break' | 'revise' | 'drop' | 'add')
    : ''
  const plainWhy = (fallback: string): string => freshPullWhy(chosen, fallback)

  state.plan.part = idx

  // A pressing need changed the plan before the pick; the first pick of the
  // block carries that replan and the reason naming the need.
  if (args.replan && args.firstDecision) {
    state.plan.parts = parts
    state.plan.partNote = args.replan.why
    return { choice: 'replan', why: args.replan.why, partText }
  }

  if (!explicit) {
    if (args.firstDecision) {
      if (planFitsAct(part, chosen)) return { choice: 'follow', why: '', partText }
      const why = plainWhy('something in front of me pulled me another way')
      parts[idx] = { ...part, status: 'dropped', note: why, revisedAt: now.toISOString() }
      ensureActivePart(parts, state, now)
      state.plan.parts = parts
      state.plan.part = choosePartIndex(parts, hour)
      state.plan.partNote = why
      return { choice: 'break', why, partText }
    }
    return { choice: 'follow', why: '', partText }
  }

  if (explicit === 'follow') {
    if (planFitsAct(part, chosen)) return { choice: 'follow', why: cleanSentence(chosen.planWhy, 22), partText }
    // The model said follow but its act clearly belongs to something else: it
    // is a real break, and it still leaves a fresh reason and a dropped part.
    const why = plainWhy('something in front of me pulled me another way')
    parts[idx] = { ...part, status: 'dropped', note: why, revisedAt: now.toISOString() }
    ensureActivePart(parts, state, now)
    state.plan.parts = parts
    state.plan.part = choosePartIndex(parts, hour)
    state.plan.partNote = why
    return { choice: 'break', why, partText }
  }

  if (explicit === 'break') {
    const why = plainWhy('something in front of me pulled me another way')
    const newWhat = clean(chosen.planPart?.what, 14)
    if (newWhat) {
      parts[idx] = {
        ...part,
        at: clean(chosen.planPart?.at, 6) || part.at,
        what: newWhat,
        why: cleanSentence(chosen.planPart?.why, 22) || freshPullWhy(chosen, part.why),
        status: 'changed',
        note: why,
        revisedAt: now.toISOString(),
      }
      state.plan.part = idx
    } else {
      parts[idx] = { ...part, status: 'dropped', note: why, revisedAt: now.toISOString() }
      ensureActivePart(parts, state, now)
      state.plan.part = choosePartIndex(parts, hour)
    }
    state.plan.parts = parts
    state.plan.partNote = why
    return { choice: 'break', why, partText }
  }

  if (explicit === 'revise') {
    const why = plainWhy('the plan changed to fit what is real now')
    parts[idx] = {
      ...part,
      at: clean(chosen.planPart?.at, 6) || part.at,
      what: clean(chosen.planPart?.what, 14) || part.what,
      why: cleanSentence(chosen.planPart?.why, 22) || freshPullWhy(chosen, part.why),
      status: 'changed',
      note: why,
      revisedAt: now.toISOString(),
    }
    state.plan.parts = parts
    state.plan.part = idx
    state.plan.partNote = why
    return { choice: 'revise', why, partText }
  }

  if (explicit === 'drop') {
    const why = plainWhy('that part no longer fits the day')
    parts[idx] = { ...part, status: 'dropped', note: why, revisedAt: now.toISOString() }
    ensureActivePart(parts, state, now)
    state.plan.parts = parts
    state.plan.part = choosePartIndex(parts, hour)
    state.plan.partNote = why
    return { choice: 'drop', why, partText }
  }

  // explicit === 'add'
  const why = plainWhy('it came up during the day')
  const what = clean(chosen.planPart?.what, 14)
  const added: DayPart = what
    ? {
        at: clean(chosen.planPart?.at, 6) || timeWord(hourNow(state)),
        what,
        why: cleanSentence(chosen.planPart?.why, 22) || freshPullWhy(chosen, 'it came up during the day'),
        status: 'added',
        note: why,
        revisedAt: now.toISOString(),
      }
    : { ...openPart(state, now), note: why }
  parts.push(added)
  state.plan.parts = parts
  state.plan.partNote = why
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
const curiousWords = /\b(wonder|wondered|wondering|why|how|question|curious|maybe|what lives|under|sky|branch|fire|pond|reeds)\b/i

type Candidate = { kind: RetrievedMemory['kind']; text: string; why: string }

const candidateList = (key: MemoryPull['key'], state: CreatureState): Candidate[] => {
  const out: Candidate[] = []
  const seen = new Set<string>()
  const add = (kind: RetrievedMemory['kind'], text: unknown, why: string): void => {
    const line = String(text ?? '').trim()
    if (!line) return
    const k = `${kind}|${line.toLowerCase()}`
    if (seen.has(k)) return
    seen.add(k)
    out.push({ kind, text: line, why })
  }
  const memories = (state.memory ?? []).filter((m) => String(m.text ?? '').trim())
  const wonders = (state.wonders ?? []).filter((w) => String(w.text || w.question || w.what || '').trim())
  const wonderText = (w: NonNullable<CreatureState['wonders']>[number]): string =>
    String(w.text || w.question || w.what || '').trim()
  const paintings = ((state as WithMade).made ?? []).filter(
    (m) => m.kind === 'painting' && String(m.note?.works || m.title || '').trim(),
  )
  const paintingText = (p: NonNullable<WithMade['made']>[number]): string =>
    String(p.note?.works || p.title || '').trim()
  const tries = (state.tries ?? []).filter((t) => String(t.what || t.action || '').trim())

  if (key === 'quiet') {
    for (const m of [...memories].reverse()) {
      if (quietWords.test(m.text)) add('memory', m.text, 'it is quiet and dim, like I feel now')
    }
    for (const p of [...paintings].reverse()) {
      if (quietWords.test(paintingText(p))) add('painting', paintingText(p), 'it is a quiet picture, like I feel now')
    }
    for (const w of [...wonders].reverse()) {
      if (quietWords.test(wonderText(w))) add('wonder', wonderText(w), 'it is a quiet wondering, like I feel now')
    }
    if (!out.length) {
      for (const m of [...memories].reverse()) add('memory', m.text, 'it is a quiet memory that stays close now')
    }
    if (!out.length) {
      for (const p of [...paintings].reverse()) add('painting', paintingText(p), 'it is a quiet picture that stays close now')
    }
  } else if (key === 'curiosity') {
    const ordered = [
      ...wonders.filter((w) => (w.status ?? 'open') === 'open').reverse(),
      ...wonders.filter((w) => w.status === 'tried').reverse(),
    ]
    for (const w of ordered) add('wonder', wonderText(w), 'it is one of the curiosities I keep coming back to')
    for (const m of [...memories].reverse()) {
      if (curiousWords.test(m.text)) add('memory', m.text, 'it holds a question I keep turning over')
    }
    for (const p of [...paintings].reverse()) {
      add('painting', paintingText(p), 'it is something I looked at closely and want to look at again')
    }
    if (!out.length) for (const m of [...memories].reverse()) add('memory', m.text, 'it is real and it stays with me now')
  } else if (key === 'worked') {
    for (const p of [...paintings].reverse()) add('painting', paintingText(p), 'it came out well before and it feels good to remember')
    for (const t of [...tries].reverse()) {
      const felt = t.felt ?? ({} as Record<string, number>)
      if (
        (Number(felt.joy ?? 0) >= 60 || Number(felt.calm ?? 0) >= 60 || Number(felt.wonder ?? 0) >= 75) &&
        (t.what || t.action)
      ) {
        add('memory', t.what || t.action, 'it felt good when I did it before')
      }
    }
    for (const d of [...(state.decisions ?? [])].reverse()) {
      if (d.ok !== false && String(d.result ?? '').trim()) add('memory', d.result, 'it went well before')
    }
  } else {
    for (const m of [...memories].reverse()) add('memory', m.text, 'it is a real thing close to how I feel now')
    for (const w of [...wonders].reverse()) add('wonder', wonderText(w), 'it is a curiosity close to how I feel now')
    for (const p of [...paintings].reverse()) add('painting', paintingText(p), 'it is a picture close to how I feel now')
  }
  if (!out.length) {
    for (const m of [...memories].reverse()) add('memory', m.text, 'it is a real memory that is close now')
    for (const w of [...wonders].reverse()) add('wonder', wonderText(w), 'it is a real wondering that is close now')
    for (const p of [...paintings].reverse()) add('painting', paintingText(p), 'it is a real picture that is close now')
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
  if (!items.length) {
    addFrom(pull, 3, true)
    if (pull.second && items.length < 3) addFrom(pull.second, 3 - items.length, true)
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
    planLines.length ? `Your loose plan for today was:\n${planLines.join('\n')}` : '',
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

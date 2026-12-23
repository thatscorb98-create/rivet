import type { CreatureState, DayCarry, DayMoodBand, DayReflection, DayPart, Feeling, Plan } from './types'
import { openProjectOf } from './projects'
import { openWants } from './wants'
import { plainActPhrase } from './say'
import { filterAnswerRecentSay } from './recent-say'
import { meterFault, repairMeterText } from './meter'

/**
 * One day carrying into the next.
 *
 * The close is kept in the existing day reflection shape, with one to three
 * short plain lines that name real acts or things from that day. The next
 * morning opens the plan on what was left open, the open project step and any
 * open want, and the first reason quotes yesterday's own words. Mood comes
 * straight from the close: no bump, no forced cheer.
 */

const TZ = 'America/New_York'
const dateFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function carryLocalDateKey(date: Date): string {
  const parts = dateFmt.formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, Math.round(n * 1000) / 1000))
const arr = <T>(v: T[] | undefined | null): T[] => (Array.isArray(v) ? v : [])
const cleanLine = (s: unknown, max = 220): string =>
  String(s ?? '')
    .replace(/[#*_`]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\"'“”]+|[\"'“”]+$/g, '')
    .trim()
    .slice(0, max)

const STOP = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under', 'about', 'after',
  'before', 'while', 'where', 'when', 'what', 'your', 'you', 'his', 'her', 'its', 'our', 'are', 'was',
  'were', 'been', 'being', 'have', 'has', 'had', 'not', 'but', 'all', 'any', 'can', 'one', 'two',
  'some', 'more', 'most', 'just', 'now', 'today', 'day', 'did', 'does', 'doing', 'done', 'still',
  'out', 'off', 'down', 'again', 'very', 'own', 'here', 'there', 'then', 'than', 'too', 'felt',
  'feel', 'feeling', 'i', 'my', 'me', 'a', 'an', 'to', 'of', 'in', 'on', 'at', 'it', 'is', 'as',
  'left', 'open', 'simple', 'small', 'things', 'thing', 'something', 'kept', 'carry', 'tomorrow',
])

const tokensOf = (text: string): Set<string> =>
  new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  )

const closeDayMatch = (at: unknown, day: string): boolean => {
  const raw = String(at ?? '')
  const ms = Date.parse(raw)
  if (!Number.isFinite(ms)) return false
  return raw.slice(0, 10) === day || carryLocalDateKey(new Date(ms)) === day
}

type CloseFact = { at: string; ms: number; sentence: string; key: string }

/** Real trace acts and made paintings for the day, with optional upper time. */
const closeFactsOf = (state: CreatureState, day: string, untilMs = Number.POSITIVE_INFINITY): CloseFact[] => {
  const out: CloseFact[] = []
  const trace = ((state as unknown as { trace?: { at?: string; action?: string; place?: string; refused?: boolean; params?: Record<string, unknown> }[] }).trace ?? [])
  for (const t of trace) {
    if (!t || !t.at || t.refused === true) continue
    const ms = Date.parse(String(t.at))
    if (!Number.isFinite(ms) || ms > untilMs || !closeDayMatch(t.at, day)) continue
    const action = cleanLine(t.action).toLowerCase()
    if (!action || action === 'walk') continue
    const place = cleanLine(t.place)
    let phrase = cleanLine(plainActPhrase(action, (t.params ?? {}) as Record<string, unknown>, place)).replace(/[.!?]+$/g, '').trim()
    if (!phrase || /\b(?:what I picked up|something|what is in front of me|where I am)\b/i.test(phrase)) continue
    const sentence = `I ${phrase}.`
    out.push({ at: String(t.at), ms, sentence, key: sentence.toLowerCase() })
  }
  const made = ((state as unknown as { made?: { at?: string; kind?: string; title?: string; subject?: string }[] }).made ?? [])
  for (const m of made) {
    if (!m || m.kind !== 'painting' || !m.at) continue
    const ms = Date.parse(String(m.at))
    if (!Number.isFinite(ms) || ms > untilMs || !closeDayMatch(m.at, day)) continue
    const title = cleanLine(m.title || m.subject).replace(/[.!?]+$/g, '').trim()
    if (!title || title.split(/\s+/).length > 7) continue
    const name = /^(?:a|an|the|my|myself)\b/i.test(title) ? title : `the ${title}`
    const sentence = `I paint ${name}.`
    out.push({ at: String(m.at), ms, sentence, key: sentence.toLowerCase() })
  }
  out.sort((a, b) => a.ms - b.ms)
  return out
}

/** Every real trace act and made painting that belongs to the given day. */
export function dayCloseEvidence(state: CreatureState, day: string): { text: string; tokens: Set<string> } {
  const parts: string[] = []
  const add = (v: unknown): void => {
    const s = cleanLine(v, 300)
    if (s) parts.push(s)
  }
  for (const f of closeFactsOf(state, day)) add(f.sentence)
  const trace = ((state as unknown as { trace?: { at?: string; action?: string; place?: string; refused?: boolean; params?: Record<string, unknown> }[] }).trace ?? [])
  for (const t of trace) {
    if (!t || !t.at || t.refused === true || !closeDayMatch(t.at, day)) continue
    add(t.action)
    add(t.place)
  }
  const made = ((state as unknown as { made?: { at?: string; kind?: string; title?: string; subject?: string }[] }).made ?? [])
  for (const m of made) {
    if (!m || m.kind !== 'painting' || !m.at || !closeDayMatch(m.at, day)) continue
    add(m.title)
    add(m.subject)
  }
  const text = parts.join(' . ')
  return { text, tokens: tokensOf(text) }
}

const CLOSE_IMPERATIVE = /^(?:Finish|Make|Do|Find|Go|Walk|Sit|Stand|Look|Paint|Tidy|Plant|Read|Write|Carry|Scrape|Weave|Whittle|Pile|Smooth|Mend|Touch|Pick|Water|Weed|Rake|Dig|Stack|Build|Sculpt|Keep|Take|Set)\b/

/** True when one close line is a whole sentence grounded in trace or made acts. */
export function dayCloseLineGrounded(state: CreatureState, line: string, day: string): boolean {
  const clean = cleanLine(line, 180)
  if (!clean || clean.split(/\s+/).length < 3) return false
  if (!/^[A-Z]/.test(clean) || !/[.!?]$/.test(clean) || /\?/.test(clean)) return false
  if (meterFault(clean)) return false
  if (/[:;]/.test(clean)) return false
  if (clean.split(/(?<=[.!?])\s+/).filter(Boolean).length !== 1) return false
  if (CLOSE_IMPERATIVE.test(clean.replace(/^[^A-Za-z]+/, ''))) return false
  if (/^(?:today was|the day was|it was (?:a|an) (?:good|quiet|calm|plain|simple) day|i (?:felt|feel) (?:good|calm|low|steady|fine)\.?)$/i.test(clean)) return false
  if (!/\bI\b/.test(clean)) return false
  const evidence = dayCloseEvidence(state, day)
  const lineTokens = tokensOf(clean)
  if (!lineTokens.size) return false
  for (const t of lineTokens) if (!evidence.tokens.has(t)) return false
  return true
}

/** The truthful band of how the day now feels. No invented cheer. */
export function moodBandOf(state: CreatureState): DayMoodBand {
  const f = state.feelings
  const mood = Number.isFinite(state.mood) ? state.mood : 0.5
  const joy = f?.joy ?? mood
  const calm = f?.calm ?? 0.5
  const energy = f?.energy ?? state.energy ?? 0.5
  if (mood <= 0.35 || (joy <= 0.28 && energy <= 0.45)) return 'low'
  if (calm >= 0.62 && calm >= joy - 0.06) return 'calm'
  if (joy >= 0.65 || mood >= 0.78) return 'good'
  return 'steady'
}

/** Split a model answer into at most three plain lines. */
export function splitCloseLines(raw: string | null | undefined): string[] {
  const text = String(raw ?? '').replace(/```[\s\S]*?```/g, ' ').trim()
  if (!text) return []
  const rawLines = text
    .split(/\n+/)
    .map((s) => cleanLine(s.replace(/^[-*•]\s*/, ''), 220))
    .filter(Boolean)
  let lines = rawLines
  if (lines.length === 1) {
    lines = (lines[0]!.match(/[^.!?]+[.!?]+/g) ?? [lines[0]!]).map((s) => cleanLine(s, 220)).filter(Boolean)
  }
  return lines.slice(0, 2)
}

/**
 * Build at most two short close lines. Every line names only a real trace act
 * or a painting made that day, as one whole sentence with no colon tail, step
 * text or imperative. Model lines are kept only when they meet the same rule.
 */
export function buildDayCloseLines(
  state: CreatureState,
  opts: { day?: string; now?: Date; modelText?: string | null; recordRecentSay?: boolean } = {},
): string[] {
  const day = opts.day ?? state.localDate ?? carryLocalDateKey(opts.now ?? new Date())
  const untilMs = opts.now ? opts.now.getTime() : Number.POSITIVE_INFINITY
  const at = (opts.now ?? new Date()).toISOString()
  const record = opts.recordRecentSay !== false
  const fresh = (line: string): string => filterAnswerRecentSay(state, line, { at, record: false })
  const facts = closeFactsOf(state, day, untilMs)
  const seen = new Set<string>()
  const own: string[] = []
  for (const fact of [...facts].reverse()) {
    if (seen.has(fact.key)) continue
    if (!dayCloseLineGrounded(state, fact.sentence, day)) continue
    const line = fresh(fact.sentence)
    if (!line) continue
    seen.add(fact.key)
    own.push(line)
    if (own.length >= 2) break
  }
  const rawModel = splitCloseLines(opts.modelText)
    .map((line) => repairMeterText(line))
    .filter(Boolean)
  const modelLines = rawModel
    .filter((line) => dayCloseLineGrounded(state, line, day))
    .map((line) => fresh(line))
    .filter(Boolean)
    .slice(0, 2)
  const picked =
    rawModel.length >= 1 && rawModel.length <= 2 && modelLines.length === rawModel.length ? modelLines : own.slice(0, 2)
  if (record && picked.length) {
    for (const line of picked) filterAnswerRecentSay(state, line, { at, record: true })
  }
  return picked
}

/** True only for a stored close with real text and at least one real line. */
export function dayCloseHasContent(r: DayReflection | null | undefined): boolean {
  if (!r || !r.day) return false
  if (!String(r.text ?? '').trim()) return false
  return Array.isArray(r.lines) && r.lines.some((l) => typeof l === 'string' && l.trim())
}

/**
 * Drop every empty day close from state at tick start. No text is invented.
 * The live 2026-12-22 close came out as text "" with lines [], so it is removed
 * from dayCloses, dayReflections and the current dayReflection slot.
 */
export function dropEmptyDayCloses(state: CreatureState): number {
  let dropped = 0
  const cleanList = (list: DayReflection[] | undefined): DayReflection[] | undefined => {
    if (!Array.isArray(list)) return list
    const kept = list.filter((r) => dayCloseHasContent(r))
    dropped += list.length - kept.length
    return kept
  }
  if (Array.isArray(state.dayCloses)) state.dayCloses = cleanList(state.dayCloses)
  if (Array.isArray(state.dayReflections)) state.dayReflections = cleanList(state.dayReflections)
  if (state.dayReflection && !dayCloseHasContent(state.dayReflection)) {
    state.dayReflection = null
    dropped += 1
  }
  return dropped
}

/** The close history, newest last, last five days only. */
export function closeHistoryOf(state: CreatureState): DayReflection[] {
  const raw = arr(state.dayCloses).length ? arr(state.dayCloses) : arr(state.dayReflections)
  const byDay = new Map<string, DayReflection>()
  for (const r of raw) {
    if (!dayCloseHasContent(r)) continue
    const prev = byDay.get(r.day)
    if (!prev || Date.parse(r.at) >= Date.parse(prev.at)) byDay.set(r.day, r)
  }
  return [...byDay.values()].sort((a, b) => String(a.day).localeCompare(String(b.day)) || Date.parse(a.at) - Date.parse(b.at)).slice(-5)
}

function keepCloseHistory(state: CreatureState, record: DayReflection): DayReflection[] {
  const map = new Map<string, DayReflection>()
  for (const r of [...closeHistoryOf(state).filter((c) => c.day !== record.day), record]) {
    if (r && r.day) map.set(r.day, r)
  }
  const list = [...map.values()]
    .sort((a, b) => String(a.day).localeCompare(String(b.day)) || Date.parse(a.at) - Date.parse(b.at))
    .slice(-5)
  state.dayCloses = list
  state.dayReflections = list
  return list
}

/** Store one close for the day, keep the last five, and make it the current reflection. */
export function recordDayClose(
  state: CreatureState,
  now: Date,
  source: 'model' | 'own',
  modelText?: string | null,
): DayReflection {
  const day = state.localDate || carryLocalDateKey(now)
  const lines = buildDayCloseLines(state, { day, now, modelText })
  const text = lines.join(' ')
  const record: DayReflection = {
    day,
    text,
    at: now.toISOString(),
    source,
    lines,
    mood: clamp01(Number.isFinite(state.mood) ? state.mood : 0.5),
    moodBand: moodBandOf(state),
    ...(state.feelings ? { feelings: { ...state.feelings } } : {}),
    ...(lines[1] ? { leftOpen: lines[1] } : {}),
  }
  // Never store a close with no real lines and no text. Do not invent one.
  if (!lines.length || !text.trim()) return record
  keepCloseHistory(state, record)
  state.dayReflection = record
  return record
}

/** The newest close from a day before today. */
export function latestCloseBefore(state: CreatureState, today: string): DayReflection | null {
  const history = closeHistoryOf(state)
  const seen = new Set(history.map((c) => c.day))
  const legacy = state.dayReflection && state.dayReflection.day && !seen.has(state.dayReflection.day) ? [state.dayReflection] : []
  const all = [...history, ...legacy].filter((c) => c && c.day && c.day < today)
  if (!all.length) return null
  all.sort((a, b) => String(a.day).localeCompare(String(b.day)) || Date.parse(a.at) - Date.parse(b.at))
  return all[all.length - 1] ?? null
}

/** Apply the real close mood and feelings to the new morning. No bump. */
export function applyCloseMood(state: CreatureState, close: DayReflection | null | undefined): boolean {
  if (!close) return false
  let changed = false
  if (typeof close.mood === 'number' && Number.isFinite(close.mood)) {
    const next = clamp01(close.mood)
    if (state.mood !== next) {
      state.mood = next
      changed = true
    }
  }
  if (close.feelings && typeof close.feelings === 'object' && state.feelings) {
    const next: Record<Feeling, number> = { ...state.feelings }
    for (const key of Object.keys(next) as Feeling[]) {
      const v = close.feelings[key]
      if (typeof v === 'number' && Number.isFinite(v)) next[key] = clamp01(v)
    }
    if (JSON.stringify(next) !== JSON.stringify(state.feelings)) {
      state.feelings = next
      changed = true
    }
  }
  return changed
}

/** On the day roll, carry the previous day's close mood instead of bumping it. */
export function carryMoodForNewDay(state: CreatureState, prevDay: string, nextDay: string): boolean {
  const close = latestCloseBefore(state, nextDay) ?? closeHistoryOf(state).filter((c) => c.day === prevDay).slice(-1)[0]
  return applyCloseMood(state, close)
}

/** Build the carry for today from yesterday's close and what is still open. */
export function openDayCarry(state: CreatureState, now: Date = new Date()): DayCarry | null {
  const today = state.localDate || carryLocalDateKey(now)
  if (state.dayCarry && state.dayCarry.day === today) return state.dayCarry
  const close = latestCloseBefore(state, today)
  if (!close) {
    state.dayCarry = null
    if (state.plan?.day === today) state.plan.carry = null
    return null
  }
  let lines = arr(close.lines).filter(Boolean)
  if (!lines.length) {
    const fromText = splitCloseLines(close.text)
    lines = fromText.length ? fromText : buildDayCloseLines(state, { day: close.day, now })
  }
  const quote = cleanLine(lines[0] || close.text, 200)
  const project = openProjectOf(state)
  const projectStep = project ? cleanLine(arr(project.steps).find((s) => s && !s.done)?.text ?? '', 120) : ''
  const want = cleanLine(openWants(state)[0]?.text ?? '', 120)
  const leftOpen = cleanLine(lines[1] || close.leftOpen || '', 200)
  const because = `Because yesterday I wrote: "${quote}"${/[.!?]$/.test(quote) ? '' : '.'}`
  const carry: DayCarry = {
    day: today,
    closedDay: close.day,
    quote,
    closeLines: lines.slice(0, 3),
    leftOpen,
    ...(projectStep ? { projectStep } : {}),
    ...(want ? { want } : {}),
    ...(typeof close.mood === 'number' ? { mood: close.mood, moodBand: close.moodBand ?? moodBandOf(state) } : {}),
    because,
    used: false,
    at: now.toISOString(),
  }
  state.dayCarry = carry
  applyCloseMood(state, close)
  if (state.plan?.day === today) {
    state.plan.carry = carry
    applyCarryToPlan(state)
  }
  return carry
}

/** Make today's plan open on what was left open: the project step, want or close line. */
export function applyCarryToPlan(state: CreatureState, plan: Plan | null = state.plan): boolean {
  const carry = state.dayCarry
  if (!carry || !plan || plan.day !== carry.day) return false
  const parts = arr(plan.parts)
  const first = [...parts]
    .filter((p) => p && p.status !== 'done' && p.status !== 'dropped' && p.status !== 'missed')
    .sort((a, b) => Number(a.startHour ?? 24) - Number(b.startHour ?? 24))[0] as DayPart | undefined
  if (!first) return false
  const what = carry.projectStep || carry.want || carry.leftOpen || first.what
  if (!what) return false
  const changed = first.what !== what || first.why !== carry.because || first.note !== (first.note ?? '')
  first.what = what
  first.why = carry.because
  if (carry.leftOpen || carry.want) {
    const bits = [carry.leftOpen, carry.projectStep && carry.want ? `want: ${carry.want}` : ''].filter(Boolean)
    first.note = bits.join(' | ')
  }
  plan.carry = carry
  plan.goal = carry.projectStep || carry.want || carry.leftOpen || plan.goal
  return changed
}

/** The one first-decision reason that quotes yesterday's own words. */
export function dayCarryBecause(state: CreatureState, now: Date = new Date()): string {
  const today = state.localDate || carryLocalDateKey(now)
  const carry = state.dayCarry && state.dayCarry.day === today ? state.dayCarry : state.plan?.carry && state.plan.carry.day === today ? state.plan.carry : null
  if (!carry || carry.used) return ''
  return carry.because
}

export function markDayCarryUsed(state: CreatureState, at: string): void {
  for (const carry of [state.dayCarry, state.plan?.carry]) {
    if (carry && !carry.used) {
      carry.used = true
      carry.usedAt = at
    }
  }
}

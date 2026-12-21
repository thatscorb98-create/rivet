import type { CreatureState, DayCarry, DayMoodBand, DayReflection, DayPart, Feeling, Plan } from './types'
import { openProjectOf } from './projects'
import { openWants } from './wants'
import { ownNoticesOn } from './own-things'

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

const FEEL_WORDS = /\b(?:feel|felt|feels|low|calm|steady|good|flat|tired|quiet|sad|glad|bright|heavy|light|restless|settled|lively|worn|uneasy|okay)\b/i
const UNFINISHED_WORDS = /\b(?:not finish|did not|didn't|unfinished|left|still|wait|open|half)\b/i

const plainAct = (result: unknown): string => {
  const text = cleanLine(result, 260)
  if (!text) return ''
  const first = text.split(/(?<=[.!?])\s+/)[0] ?? text
  return first
    .replace(/^You\s+/i, 'I ')
    .replace(/^I\s+/, 'I ')
    .replace(/^i\s+/, 'I ')
    .trim()
}

const firstSentence = (text: unknown): string => cleanLine(text, 300).split(/(?<=[.!?])\s+/)[0] ?? ''

const placeName = (state: CreatureState): string => {
  const p = String(state.place ?? '').replace(/^the\s+/i, '').trim()
  return p || 'the yard'
}

/** Every real act and thing that belongs to the given local day. */
export function dayCloseEvidence(state: CreatureState, day: string): { text: string; tokens: Set<string> } {
  const parts: string[] = []
  const add = (v: unknown): void => {
    const s = cleanLine(v, 300)
    if (s) parts.push(s)
  }
  add(state.place)
  add(placeName(state))
  for (const d of arr(state.decisions)) {
    if (!d || d.ok === false) continue
    const at = Date.parse(String(d.at ?? ''))
    if (!Number.isFinite(at) || carryLocalDateKey(new Date(at)) !== day) continue
    add(d.action)
    add(d.result)
    add(d.because)
    add(d.say)
    add(d.think)
    if (d.params && typeof d.params === 'object') {
      for (const v of Object.values(d.params as Record<string, unknown>)) add(v)
    }
  }
  const made = ((state as unknown as { made?: { at?: string; kind?: string; title?: string; subject?: string; note?: Record<string, unknown> }[] }).made ?? [])
  for (const m of made) {
    if (!m) continue
    const at = Date.parse(String(m.at ?? ''))
    if (Number.isFinite(at) && carryLocalDateKey(new Date(at)) !== day) continue
    add(m.title)
    add(m.subject)
    add(m.kind)
    if (m.note) for (const v of Object.values(m.note)) add(v)
  }
  const listOf = (list: unknown): unknown[] => (Array.isArray(list) ? list : [])
  const dated = (list: unknown, fields: string[]): void => {
    for (const item of listOf(list)) {
      if (!item || typeof item !== 'object') continue
      const rec = item as Record<string, unknown>
      const at = Date.parse(String(rec.at ?? ''))
      if (Number.isFinite(at) && carryLocalDateKey(new Date(at)) !== day) continue
      for (const f of fields) add(rec[f])
    }
  }
  dated(state.journal, ['text'])
  dated(state.board, ['text'])
  dated(state.discoveries, ['text'])
  dated(state.wonders, ['what', 'text', 'question', 'found', 'thought'])
  dated(state.ponders, ['what'])
  dated(state.thoughts, ['text'])
  dated(state.lookups, ['title', 'learned'])
  const plan = state.plan
  if (plan) {
    for (const p of arr(plan.parts)) {
      if (!p) continue
      add(p.what)
      add(p.why)
      add(p.note)
      add(p.resultLine)
    }
    for (const p of arr(plan.droppedParts)) {
      if (!p) continue
      add(p.what)
      add(p.note)
    }
    for (const e of arr(plan.rhythm?.log)) {
      if (!e || (e.day && e.day !== day)) continue
      add(e.line)
    }
  }
  const project = openProjectOf(state)
  if (project) {
    add(project.name)
    add(project.line)
    for (const s of arr(project.steps)) if (s && !s.done) add(s.text)
  }
  for (const w of openWants(state)) add(w.text)
  for (const n of ownNoticesOn(state, day)) {
    add(n.line)
    add(n.itemName)
    add(n.place)
    add(n.madeDate)
    add(n.feelsNow)
  }
  const text = parts.join(' . ')
  return { text, tokens: tokensOf(text) }
}

/** True when a close line names a real act or real thing from that day. */
export function dayCloseLineGrounded(state: CreatureState, line: string, day: string): boolean {
  const clean = cleanLine(line, 260)
  if (!clean || clean.split(/\s+/).length < 3) return false
  if (/^(?:today was|the day was|it was (?:a|an) (?:good|quiet|calm|plain|simple) day|i (?:felt|feel) (?:good|calm|low|steady|fine)\.?)$/i.test(clean)) return false
  const evidence = dayCloseEvidence(state, day)
  const lineTokens = tokensOf(clean)
  for (const t of lineTokens) if (evidence.tokens.has(t)) return true
  const place = placeName(state).toLowerCase()
  if (place && clean.toLowerCase().includes(place)) return true
  return false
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

const moodWordOf = (band: DayMoodBand): string => band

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
  return lines.slice(0, 3)
}

/**
 * Build one to three short plain close lines: what he did, what he did not
 * finish, one thing he noticed and how he felt. Every line names a real act or
 * real thing from the day. Model lines are kept only when they pass that rule
 * and cover the four things; otherwise real lines come straight from the day.
 */
export function buildDayCloseLines(
  state: CreatureState,
  opts: { day?: string; now?: Date; modelText?: string | null } = {},
): string[] {
  const day = opts.day ?? state.localDate ?? carryLocalDateKey(opts.now ?? new Date())
  const band = moodBandOf(state)
  const moodWord = moodWordOf(band)

  const dayDeeds = arr(state.decisions)
    .filter((d) => {
      if (!d || d.ok === false || !d.result) return false
      const at = Date.parse(String(d.at ?? ''))
      return Number.isFinite(at) && carryLocalDateKey(new Date(at)) === day
    })
  const latestDeed = dayDeeds[dayDeeds.length - 1]
  let did = latestDeed ? plainAct(latestDeed.result) : ''
  if (!did) {
    const made = ((state as unknown as { made?: { at?: string; title?: string; subject?: string }[] }).made ?? [])
      .filter((m) => {
        const at = Date.parse(String(m?.at ?? ''))
        return !Number.isFinite(at) || carryLocalDateKey(new Date(at)) === day
      })
      .reverse()
      .find((m) => m && (m.title || m.subject))
    if (made) did = `I made ${cleanLine(made.title || made.subject, 60)}.`
  }
  if (!did) {
    const journal = arr(state.journal)
      .filter((j) => {
        const at = Date.parse(String(j?.at ?? ''))
        return Number.isFinite(at) && carryLocalDateKey(new Date(at)) === day
      })
      .reverse()
      .find((j) => j?.text)
    if (journal) did = plainAct(journal.text)
  }
  if (!did) did = `I stayed at ${placeName(state)}.`
  if (!/[.!?]$/.test(did)) did += '.'

  const project = openProjectOf(state)
  const openStep = project ? arr(project.steps).find((s) => s && !s.done) : undefined
  const want = openWants(state)[0]
  const openPlanPart = arr(state.plan?.parts).find((p) => p && p.status && !['done', 'dropped', 'missed'].includes(p.status))
  const droppedPart = arr(state.plan?.droppedParts).slice(-1)[0]
  let unfinished = ''
  if (project && openStep) unfinished = `I did not finish ${project.name}: ${cleanLine(openStep.text, 90)}.`
  else if (project) unfinished = `I did not finish ${project.name} yet.`
  else if (want) unfinished = `I did not finish this want: ${cleanLine(want.text, 100)}.`
  else if (openPlanPart) unfinished = `I did not finish ${cleanLine(openPlanPart.what, 90)}.`
  else if (droppedPart) unfinished = `I left ${cleanLine(droppedPart.what, 90)} for another day.`
  else {
    const thing = latestDeed?.params
      ? cleanLine(Object.values(latestDeed.params as Record<string, unknown>).find((v) => typeof v === 'string' && String(v).trim()) ?? '', 60)
      : ''
    unfinished = thing ? `I did not finish with ${thing} today.` : `I did not finish my walk at ${placeName(state)} today.`
  }

  let noticed = ''
  if (latestDeed) {
    const r = firstSentence(latestDeed.result)
    const m = /^You\s+(?:looked at|examined|saw|noticed|found|heard)\s+(.+)$/i.exec(r)
    if (m && m[1]) noticed = cleanLine(m[1].replace(/[.!?]+$/, ''), 120)
  }
  const discovery = arr(state.discoveries).slice(-1)[0]
  const wonder = arr(state.wonders).slice(-1)[0]
  const board = arr(state.board).slice(-1)[0]
  if (!noticed && discovery?.text) noticed = cleanLine(discovery.text, 120).replace(/^read the board:\s*/i, '')
  else if (!noticed && (wonder?.what || wonder?.text)) noticed = cleanLine(wonder.what || wonder.text, 120)
  else if (!noticed && board?.text) noticed = cleanLine(board.text, 120)
  if (!noticed && latestDeed) {
    const r = firstSentence(latestDeed.result)
    noticed = r.replace(/^You\s+/i, 'I ').replace(/[.!?]+$/, '')
  }
  if (!noticed) noticed = `where I stood at ${placeName(state)}`
  noticed = noticed.replace(/^I\s+/i, '').replace(/["'“”]+$/g, '').trim()
  const felt = `I noticed ${noticed.charAt(0).toLowerCase() + noticed.slice(1)}; I felt ${moodWord}.`

  // one true notice of his own work can be how the day ends, in his own line
  const ownClose = ownNoticesOn(state, day).slice(-1)[0]
  const ownNoticed = ownClose && dayCloseLineGrounded(state, ownClose.line, day) ? ownClose.line : ''
  const fallback = [did, unfinished, ownNoticed || felt]
  const modelLines = splitCloseLines(opts.modelText)
  const modelOk =
    modelLines.length >= 1 &&
    modelLines.length <= 3 &&
    modelLines.every((line) => dayCloseLineGrounded(state, line, day)) &&
    modelLines.some((line) => FEEL_WORDS.test(line)) &&
    modelLines.some((line) => UNFINISHED_WORDS.test(line))
  if (modelOk) {
    if (ownNoticed && !modelLines.some((l) => l.includes(ownNoticed))) {
      return [...modelLines.slice(0, 2), ownNoticed].filter(Boolean).slice(0, 3)
    }
    return modelLines.slice(0, 3)
  }
  return fallback.filter((l) => l && dayCloseLineGrounded(state, l, day)).slice(0, 3)
}

/** The close history, newest last, last five days only. */
export function closeHistoryOf(state: CreatureState): DayReflection[] {
  const raw = arr(state.dayCloses).length ? arr(state.dayCloses) : arr(state.dayReflections)
  const byDay = new Map<string, DayReflection>()
  for (const r of raw) {
    if (!r || !r.day || !r.text) continue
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
  const cleanModel = cleanLine(modelText, 600)
  const text = cleanModel && cleanModel.split(/\s+/).length >= 5 ? cleanModel : lines.join(' ')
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
    ...(lines[2] ? { noticed: lines[2], felt: lines[2].split(';').slice(-1)[0]?.trim() ?? '' } : {}),
  }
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

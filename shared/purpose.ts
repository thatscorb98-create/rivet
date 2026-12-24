import { carryLocalDateKey } from './day-carry'
import { isActLabel, plainWriting } from './words'

/**
 * "What I am for": one short line in his own words, kept in soul.json.
 *
 * It may say he does not know yet. It may change at most once a local day, and
 * a change must quote a real event from that day kept in state. The purpose
 * record keeps the last five past lines, with the day each started and ended
 * and a whole sentence on why it changed.
 */
export type PurposeSourceKind = 'dream' | 'act' | 'made' | 'corbin' | 'trace' | 'wish' | 'reflection'

export type PurposeHistoryEntry = {
  /** the past line, as it stood */
  words: string
  /** the day the line started */
  day: number
  at: string
  /** the day the line ended */
  endedDay: number
  endedAt: string
  /** why it changed, always a whole sentence */
  whyChanged: string
}

export type Purpose = {
  words: string
  at: string
  /** his own day number when it last changed */
  day: number
  /** the exact real thing quoted when it changed, never on the first line */
  changedBy?: string
  sourceKind?: PurposeSourceKind
  sourceAt?: string
  /** the last five past lines, oldest first */
  history?: PurposeHistoryEntry[]
}

export type PurposeSource = {
  kind: PurposeSourceKind
  at?: string
  text: string
}

export const PURPOSE_HISTORY_MAX = 5
export const PURPOSE_WHY_MAX = 180

const flat = (raw: unknown): string => plainWriting(String(raw ?? '').replace(/\s+/g, ' ').trim())

const norm = (raw: unknown): string =>
  flat(raw).toLowerCase().replace(/["\u201c\u201d\u2018\u2019']/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

const STOP = new Set(
  ('the a an and or but so of in on at to for from by with as that this these those it its is are was were be been being ' +
    'i me my mine we our you your he him his she her they them their there here when where what who how why if then than ' +
    'while after before over under near up down out off into onto about through across like just only also very more most ' +
    'some any all each every other another such own same new old one two do does did done have has had will would can could ' +
    'should may might must not no yet keep').split(' '),
)

const tokensOf = (raw: unknown): Set<string> => {
  const out = new Set<string>()
  for (const w of norm(raw).split(' ')) {
    if (!w || w.length < 3 || STOP.has(w)) continue
    out.add(w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)
  }
  return out
}

const DANGLING =
  /\s+(?:the|a|an|and|or|of|to|in|on|at|by|for|with|from|as|but|so|that|this|my|your|his|her|its|our|their|is|are|was|were|be|been|being|what|which|who|when|where|why|how|without|while|than|then|because|if|into|about|over|under|after|before|kept|has|have|had)\s*$/i

/** One whole sentence, never cut on a word or a dangling joining word. */
export function wholeSentence(raw: unknown, max = PURPOSE_WHY_MAX): string {
  let t = flat(raw)
  if (!t) return ''
  t = t.replace(/[\u2013\u2014]/g, '-')
  if (t.length > max) {
    const head = t.slice(0, max)
    const end = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '))
    if (end > 24) t = head.slice(0, end + 1).trim()
    else {
      const cut = head.lastIndexOf(' ')
      t = (cut > 24 ? head.slice(0, cut) : head).trim()
    }
  }
  while (DANGLING.test(t)) t = t.replace(DANGLING, '').trim()
  t = t.replace(/[,;:\-\s]+$/g, '').trim()
  if (!t) return ''
  if (/[.!?]$/.test(t)) return t
  return `${t}.`
}

/** Day number for a real date, using the state's own day and local date. */
export function purposeDayOf(at: unknown, stateDay: unknown, localDate: unknown, now: Date = new Date()): number {
  const sd = Number.isFinite(Number(stateDay)) ? Number(stateDay) : 0
  const ms = Date.parse(String(at ?? ''))
  const today = typeof localDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(localDate) ? localDate : carryLocalDateKey(now)
  if (!Number.isFinite(ms) || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return sd
  const key = carryLocalDateKey(new Date(ms))
  if (key === today) return sd
  const [y, m, d] = key.split('-').map(Number)
  const [ty, tm, td] = today.split('-').map(Number)
  const diff = Math.round((Date.UTC(ty!, tm! - 1, td!) - Date.UTC(y!, m! - 1, d!)) / 86_400_000)
  return sd - diff
}

const SLOGAN =
  /\b(?:make (?:the world )?a better place|make a difference|follow (?:my |your )?dreams?|reach (?:for|my|the) (?:the )?stars?|never give up|anything is possible|be the best|become the best|best version of myself|live laugh love|believe in (?:my)?self|inspire (?:others|the world|people)|change the world|save the world|shine (?:bright|my light)|live (?:my )?best life|be true to myself|make every moment count|dream big|do my best|be the change|help others|serve others|have fun|be happy|find (?:my )?happiness|make a mark|leave a mark|live with purpose|find (?:my )?purpose|seek (?:the )?truth|embrace (?:the )?journey|trust (?:the )?process|grow as a (?:person|robot)|be a good robot|be useful)\b/i

const DREAM_RESTATE = /\b(?:I dream(?:ed)? (?:of|about)|my dream|in my dream)\b/i

/** True when a purpose line is an act report or a plain act label. */
function actLabelPurpose(words: string): boolean {
  const low = words.toLowerCase().replace(/[.!]+$/g, '').trim()
  if (isActLabel(low)) return true
  if (/^(?:to\s+)?(?:walk|look|see|sit|stand|paint|pin|plant|water|tend|mend|make|sweep|clean|tidy|pick|weed|rake|sow|carry|turn|check|follow|rest|sleep|eat|dig|scrape|write|read|open|close)\b/i.test(low))
    return true
  if (/^(?:I am going to|I will go|I am about to|today I|at the|in the)\b/i.test(low)) return true
  return false
}

function repeatsDream(words: string, dreams: string[]): boolean {
  const a = tokensOf(words)
  if (a.size < 2) return false
  for (const dream of dreams) {
    const b = tokensOf(dream)
    if (b.size < 2) continue
    let hit = 0
    for (const w of a) if (b.has(w)) hit += 1
    if (hit >= 2 && hit / Math.min(a.size, b.size) >= 0.65) return true
  }
  return false
}

/** Empty when the line can stand as "what I am for"; else the reason it cannot. */
export function purposeFault(raw: unknown, dreams: string[] = []): string {
  const words = flat(raw)
  if (!words) return 'empty'
  if (words.length > 150) return 'too long'
  const count = words.split(' ').filter(Boolean).length
  if (count < 3 || count > 20) return 'not one short line'
  if (/[?]/.test(words)) return 'it asks a question'
  if (/[!;]/.test(words)) return 'not one plain line'
  if (/[{}[\]`<>]|https?:|\bas an ai\b|\bplaceholder\b|\btodo\b|\btbd\b|\blorem\b/i.test(words)) return 'placeholder or machine text'
  if (/^I am Rivet\b/i.test(words)) return 'a name line, not what he is for'
  if (/\bwhat I am for\b/i.test(words)) return 'restates the heading'
  if (DREAM_RESTATE.test(words)) return 'dream restatement'
  if (SLOGAN.test(words)) return 'slogan'
  if (actLabelPurpose(words)) return 'act label'
  if (repeatsDream(words, dreams)) return 'dream restatement'
  return ''
}

/** Why a quoted change is not real; empty when it quotes a real source from today. */
export function purposeQuoteFault(quoteRaw: unknown, sources: PurposeSource[]): string {
  const quote = flat(quoteRaw)
  if (!quote) return 'a change needs the real thing that changed it'
  const q = norm(quote)
  const qTokens = [...tokensOf(quote)]
  if (!q || qTokens.length < 2) return 'the quoted change is too thin'
  for (const s of sources) {
    const text = norm(s.text)
    if (!text) continue
    if (text.includes(q) || q.includes(text)) return ''
    const st = tokensOf(s.text)
    let hit = 0
    for (const w of qTokens) if (st.has(w)) hit += 1
    if (hit >= 2 && hit / qTokens.length >= 0.8) return ''
  }
  return 'the quoted change is not a real event from today in state'
}

const KIND_RANK: Record<PurposeSourceKind, number> = { trace: 5, act: 4, made: 3, corbin: 2, wish: 2, reflection: 2, dream: 1 }

function sourceForQuote(quote: string, sources: PurposeSource[]): PurposeSource | null {
  const q = norm(quote)
  const qTokens = [...tokensOf(quote)]
  let best: PurposeSource | null = null
  let bestScore = 0
  for (const s of sources) {
    const text = norm(s.text)
    if (!text) continue
    let score = 0
    if (text === q) score = 200
    else if (text.includes(q) || q.includes(text)) score = 100
    else {
      const st = tokensOf(s.text)
      let hit = 0
      for (const w of qTokens) if (st.has(w)) hit += 1
      score = hit
    }
    const better = score > bestScore || (score === bestScore && score > 0 && (!best || KIND_RANK[s.kind] > KIND_RANK[best.kind]))
    if (better) {
      best = s
      bestScore = score
    }
  }
  return best
}

type PurposeStateLike = {
  day?: number
  localDate?: string
  made?: { at?: string; day?: number; kind?: string; title?: string; subject?: string; source?: { words?: string } }[]
  journal?: { at?: string; day?: number | string; text?: string }[]
  chat?: { at?: string; day?: number | string; from?: string; text?: string }[]
  parkboard?: { at?: string; text?: string; by?: string } | null
  letters?: { at?: string; day?: number | string; text?: string }[]
  trace?: {
    at?: string
    day?: number | string
    action?: string
    place?: string
    words?: string
    result?: string
    say?: string
    think?: string
    message?: string
    refused?: boolean
  }[]
  dayReflections?: { at?: string; day?: number | string; text?: string }[]
  wishes?: { at?: string; day?: number | string; text?: string; words?: string }[]
  hisAsks?: { at?: string; day?: number | string; text?: string; answer?: string; answeredAt?: string }[]
}

/** Real events from today, plus today's dreams, that a purpose change may quote. */
export function purposeSources(
  state: PurposeStateLike,
  dreams: { at?: string; words?: string }[] = [],
  now: Date = new Date(),
  opts: { allDays?: boolean; before?: string } = {},
): PurposeSource[] {
  const out: PurposeSource[] = []
  const todayKey = carryLocalDateKey(now)
  const stateDay = Number.isFinite(Number(state.day)) ? Number(state.day) : null
  const stateDate = typeof state.localDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(state.localDate) ? state.localDate : todayKey
  const beforeMs = opts.before ? Date.parse(opts.before) : Number.NaN
  const isToday = (at?: string, day?: number | string): boolean => {
    if (Number.isFinite(beforeMs)) {
      const ms = Date.parse(at ?? '')
      if (!Number.isFinite(ms) || ms > beforeMs) return false
    }
    if (opts.allDays) return true
    if (day !== undefined && day !== null && day !== '') {
      if (stateDay !== null && Number(day) === stateDay) return true
      if (typeof day === 'string') {
        const d = day.trim()
        if (d === todayKey || d === stateDate) return true
      }
    }
    if (!at) return false
    const ms = Date.parse(at)
    if (!Number.isFinite(ms)) return false
    const key = carryLocalDateKey(new Date(ms))
    return key === todayKey || key === stateDate
  }
  for (const d of dreams.slice(-8)) {
    if (!isToday(d?.at)) continue
    const text = flat(d?.words)
    if (text) out.push({ kind: 'dream', ...(d.at ? { at: d.at } : {}), text })
  }
  // a painting in made[] and the real act words kept on that row, from today
  for (const m of (state.made ?? []).slice(-24)) {
    if (!m || (m.kind && m.kind !== 'painting')) continue
    if (!isToday(m.at, m.day)) continue
    const actWords = flat(m?.source?.words)
    if (actWords) out.push({ kind: 'act', ...(m.at ? { at: m.at } : {}), text: actWords })
    const text = flat(m?.title || m?.subject)
    if (text) out.push({ kind: 'made', ...(m.at ? { at: m.at } : {}), text })
  }
  // acts in trace from today
  for (const t of (state.trace ?? []).slice(-400)) {
    if (!t || t.refused === true || !isToday(t.at, t.day)) continue
    for (const raw of [t.words, t.result, t.say, t.think, t.message]) {
      const text = flat(raw)
      if (text) out.push({ kind: 'trace', ...(t.at ? { at: t.at } : {}), text })
    }
    const action = flat(t.action)
    const place = flat(t.place)
    if (action) out.push({ kind: 'trace', ...(t.at ? { at: t.at } : {}), text: place ? `${action} at the ${place}` : action })
  }
  // dayReflections entries from today
  for (const r of (state.dayReflections ?? []).slice(-8)) {
    if (!r || !isToday(r.at, r.day)) continue
    const text = flat(r.text)
    if (text) out.push({ kind: 'reflection', ...(r.at ? { at: r.at } : {}), text })
  }
  // journal lines from today are real act words in his own hand
  for (const j of (state.journal ?? []).slice(-8)) {
    if (!isToday(j?.at, j?.day)) continue
    const text = flat(j?.text)
    if (text) out.push({ kind: 'act', ...(j.at ? { at: j.at } : {}), text })
  }
  // words from Corbin and a real answer from him
  for (const c of (state.chat ?? []).filter((x) => x && x.from === 'person').slice(-20)) {
    if (!isToday(c?.at, c?.day)) continue
    const text = flat(c?.text)
    if (text) out.push({ kind: 'corbin', ...(c.at ? { at: c.at } : {}), text })
  }
  for (const a of (state.hisAsks ?? []).slice(-10)) {
    if (!a || !isToday(a.answeredAt || a.at, a.day)) continue
    const text = flat(a.answer)
    if (text) out.push({ kind: 'corbin', ...(a.answeredAt || a.at ? { at: a.answeredAt || a.at } : {}), text })
  }
  if (state.parkboard?.text && (!state.parkboard.by || state.parkboard.by === 'corbin') && isToday(state.parkboard.at)) {
    out.push({ kind: 'corbin', ...(state.parkboard.at ? { at: state.parkboard.at } : {}), text: flat(state.parkboard.text) })
  }
  for (const l of (state.letters ?? []).slice(-8)) {
    if (!isToday(l?.at, l?.day)) continue
    const text = flat(l?.text)
    if (text) out.push({ kind: 'corbin', ...(l.at ? { at: l.at } : {}), text })
  }
  // a wish from today
  for (const w of (state.wishes ?? []).slice(-20)) {
    if (!w) continue
    const hasWhen = Boolean(w.at) || w.day !== undefined
    if (hasWhen && !isToday(w.at, w.day)) continue
    const text = flat(w.text || w.words)
    if (text) out.push({ kind: 'wish', ...(w.at ? { at: w.at } : {}), text })
  }
  return out
}

/** Repair an old stored purpose quote: drop a doubled article and point at the real act source. */
export function repairPurposeSource(
  current: Purpose | undefined | null,
  sources: PurposeSource[],
): { changed: boolean; purpose?: Purpose } {
  if (!current?.words || !current.changedBy) return { changed: false }
  const quote = flat(current.changedBy)
  let src = sourceForQuote(quote, sources)
  // A change can only cite an event at or before the change itself.
  if (src?.at && current.at && Date.parse(src.at) > Date.parse(current.at)) src = null
  const nextKind = src?.kind ?? current.sourceKind
  const nextAt = src?.at ?? current.sourceAt
  const changed = quote !== current.changedBy || nextKind !== current.sourceKind || nextAt !== current.sourceAt
  if (!changed) return { changed: false, purpose: current }
  return {
    changed: true,
    purpose: {
      ...current,
      changedBy: quote,
      ...(nextKind ? { sourceKind: nextKind } : {}),
      ...(nextAt ? { sourceAt: nextAt } : {}),
    },
  }
}

/** True while today's purpose change is already spent. */
export function purposeCanChangeToday(current: Purpose | undefined | null, now: Date): boolean {
  if (!current?.at) return true
  // the first line is not a revision: it can get its one quoted revision the
  // same day it was first written; after that, one change per local day
  if (!current.changedBy) return true
  const was = Date.parse(current.at)
  if (!Number.isFinite(was)) return true
  return carryLocalDateKey(new Date(was)) !== carryLocalDateKey(now)
}

function cleanHistoryEntry(raw: unknown, stateDay: number, localDate: string, now: Date): PurposeHistoryEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const e = raw as Partial<PurposeHistoryEntry>
  const words = wholeSentence(e.words, 240)
  if (!words) return null
  const at = typeof e.at === 'string' && Number.isFinite(Date.parse(e.at)) ? e.at : now.toISOString()
  const endedAt = typeof e.endedAt === 'string' && Number.isFinite(Date.parse(e.endedAt)) ? e.endedAt : at
  const day = Number.isFinite(Number(e.day)) ? Number(e.day) : purposeDayOf(at, stateDay, localDate, now)
  const endedDay = Number.isFinite(Number(e.endedDay)) ? Number(e.endedDay) : purposeDayOf(endedAt, stateDay, localDate, now)
  const whyChanged = wholeSentence(e.whyChanged) || 'A later real day changed it.'
  return { words, day, at, endedDay, endedAt, whyChanged }
}

/**
 * One live purpose line and its history: close any extra alive aspiration mirror
 * rows, keep the one that matches soul.memory.purpose, make every whyChanged a
 * whole sentence, and migrate the recent past aspiration lines into history.
 */
export function repairPurpose(
  state: PurposeStateLike & { aspirations?: unknown[] },
  soul: { memory?: { purpose?: Purpose; innerLife?: { aspirations?: unknown[] } } },
  now: Date = new Date(),
): { changedSoul: boolean; changedState: boolean; purpose?: Purpose; closed: number; history: PurposeHistoryEntry[] } {
  if (!soul.memory) soul.memory = {}
  const stateDay = Number.isFinite(Number(state.day)) ? Number(state.day) : 0
  const localDate =
    typeof state.localDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(state.localDate) ? state.localDate : carryLocalDateKey(now)
  const inner = (soul.memory.innerLife ?? (soul.memory.innerLife = {})) as { aspirations?: unknown[] }
  const soulRows = Array.isArray(inner.aspirations) ? inner.aspirations : []
  const stateRows = Array.isArray(state.aspirations) ? state.aspirations : []
  const beforeSoulPurpose = JSON.stringify(soul.memory.purpose ?? null)
  const beforeSoulRows = JSON.stringify(soulRows)
  const beforeStateRows = JSON.stringify(stateRows)

  // merge the two mirror lists by id, else by time and line
  const rowMap = new Map<string, Record<string, unknown>>()
  const addRow = (raw: unknown): void => {
    if (!raw || typeof raw !== 'object') return
    const r = raw as Record<string, unknown>
    if (!flat(r.words)) return
    const id = typeof r.id === 'string' && r.id ? `id:${r.id}` : `row:${String(r.at ?? '')}|${norm(r.words)}`
    const prev = rowMap.get(id)
    if (!prev) {
      rowMap.set(id, { ...r, alive: r.alive !== false })
      return
    }
    const merged = { ...prev }
    for (const key of ['id', 'at', 'words', 'replacedAt', 'replacedBy', 'whyChanged', 'day']) {
      const val = r[key]
      if ((merged[key] === undefined || merged[key] === '') && val !== undefined && val !== '') merged[key] = val
    }
    if (r.alive !== false) merged.alive = true
    rowMap.set(id, merged)
  }
  for (const r of stateRows) addRow(r)
  for (const r of soulRows) addRow(r)
  const rows = [...rowMap.values()]
  rows.sort((a, b) => String(a.at ?? '').localeCompare(String(b.at ?? '')) || String(a.id ?? '').localeCompare(String(b.id ?? '')))

  let purpose: Purpose | undefined
  if (soul.memory.purpose && flat(soul.memory.purpose.words)) {
    purpose = { ...soul.memory.purpose }
  } else {
    const alive = rows.filter((r) => r.alive !== false)
    const pool = alive.length ? alive : rows
    const pick = [...pool].sort((a, b) => String(b.at ?? '').localeCompare(String(a.at ?? '')))[0]
    if (pick) {
      const at = typeof pick.at === 'string' && Number.isFinite(Date.parse(pick.at)) ? pick.at : now.toISOString()
      purpose = { words: flat(pick.words), at, day: purposeDayOf(at, stateDay, localDate, now) }
    }
  }
  if (!purpose) {
    const history = (Array.isArray(soul.memory.purpose?.history) ? soul.memory.purpose!.history! : [])
      .map((h) => cleanHistoryEntry(h, stateDay, localDate, now))
      .filter((h): h is PurposeHistoryEntry => Boolean(h))
      .slice(-PURPOSE_HISTORY_MAX)
    return { changedSoul: false, changedState: false, closed: 0, history }
  }

  const pWords = flat(purpose.words)
  const pAt = typeof purpose.at === 'string' && Number.isFinite(Date.parse(purpose.at)) ? purpose.at : now.toISOString()
  const pDay = Number.isFinite(Number(purpose.day)) ? Number(purpose.day) : purposeDayOf(pAt, stateDay, localDate, now)
  purpose = { ...purpose, words: pWords, at: pAt, day: pDay }

  // find the one mirror row that is this live line; keep it alive
  const currentNorm = norm(pWords)
  const matches = rows.filter((r) => norm(r.words) === currentNorm)
  const keptRow =
    matches.find((r) => r.alive !== false) ??
    [...matches].sort((a, b) => String(b.at ?? '').localeCompare(String(a.at ?? '')))[0] ??
    null

  // Chronological pass: work out the next line for each closed line's reason.
  type Timeline = { words: string; at: string; day: number; changedBy: string; raw?: Record<string, unknown> }
  const timeline: Timeline[] = []
  for (const r of rows) {
    if (norm(r.words) === currentNorm) continue
    const at = typeof r.at === 'string' && Number.isFinite(Date.parse(r.at)) ? r.at : ''
    const day = Number.isFinite(Number(r.day)) ? Number(r.day) : purposeDayOf(at, stateDay, localDate, now)
    timeline.push({ words: flat(r.words), at, day, changedBy: '', raw: r })
  }
  timeline.sort((a, b) => a.at.localeCompare(b.at))
  const currentEntry: Timeline = { words: pWords, at: pAt, day: pDay, changedBy: flat(purpose.changedBy) }
  const nextOf = (i: number): Timeline => timeline[i + 1] ?? currentEntry

  let closed = 0
  const historyCandidates: PurposeHistoryEntry[] = []
  for (const h of Array.isArray(purpose.history) ? purpose.history : []) {
    const clean = cleanHistoryEntry(h, stateDay, localDate, now)
    if (clean) historyCandidates.push(clean)
  }

  // Close every mirror row except the kept current one, and give each a whole
  // sentence on why it changed and the day it ended.
  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i]!
    if (keptRow && i === rows.indexOf(keptRow)) {
      r.alive = true
      r.words = pWords
      r.at = pAt
      if (typeof r.id !== 'string' || !r.id) r.id = `a-${Date.parse(pAt) || 0}-${rows.length + 1}`
      continue
    }
    const at = typeof r.at === 'string' && Number.isFinite(Date.parse(r.at)) ? r.at : now.toISOString()
    const ti = timeline.findIndex((t) => t.raw === r)
    const next = ti >= 0 ? nextOf(ti) : currentEntry
    const ownEnd = typeof r.replacedAt === 'string' && Number.isFinite(Date.parse(r.replacedAt)) ? r.replacedAt : ''
    const endedAt = ownEnd && ownEnd > at ? ownEnd : next.at
    const endedDay = purposeDayOf(endedAt, stateDay, localDate, now)
    const startDay = Number.isFinite(Number(r.day)) ? Number(r.day) : purposeDayOf(at, stateDay, localDate, now)
    const nextWhy = next.changedBy ? `It changed after "${next.changedBy}" on day ${next.day}.` : ''
    const whyChanged =
      wholeSentence(typeof r.whyChanged === 'string' && r.whyChanged.trim() ? r.whyChanged : nextWhy) || 'A later real day changed it.'
    const wasAlive = r.alive !== false
    r.alive = false
    r.replacedAt = endedAt
    r.whyChanged = whyChanged
    if (wasAlive) closed += 1
    historyCandidates.push({
      words: wholeSentence(r.words, 240),
      day: startDay,
      at,
      endedDay,
      endedAt,
      whyChanged,
    })
  }

  // Make sure the current line has its one alive mirror row.
  if (keptRow) {
    keptRow.alive = true
    keptRow.words = pWords
    keptRow.at = pAt
  } else {
    let n = rows.length + 1
    let id = `a-${Date.parse(pAt) || 0}-${n}`
    while (rows.some((r) => r.id === id)) id = `a-${Date.parse(pAt) || 0}-${++n}`
    rows.push({ id, at: pAt, words: pWords, alive: true })
  }

  // History: dedupe, sort by end time, keep the last five past lines.
  const seen = new Set<string>()
  const history = historyCandidates
    .filter((h) => norm(h.words) !== currentNorm || h.endedAt < pAt)
    .sort((a, b) => a.endedAt.localeCompare(b.endedAt) || a.at.localeCompare(b.at))
    .filter((h) => {
      const k = `${norm(h.words)}|${h.at}|${h.endedAt}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
    .slice(-PURPOSE_HISTORY_MAX)
  purpose.history = history
  soul.memory.purpose = purpose
  const sortedAsc = [...rows].sort((a, b) => String(a.at ?? '').localeCompare(String(b.at ?? '')))
  inner.aspirations = sortedAsc
  state.aspirations = [...sortedAsc].sort((a, b) => String(b.at ?? '').localeCompare(String(a.at ?? '')))

  const changedSoul =
    JSON.stringify(soul.memory.purpose) !== beforeSoulPurpose || JSON.stringify(inner.aspirations) !== beforeSoulRows
  const changedState = JSON.stringify(state.aspirations) !== beforeStateRows
  return { changedSoul, changedState, purpose, closed, history }
}

export function addPurpose(
  current: Purpose | undefined | null,
  input: { words?: string; changedBy?: string; whyChanged?: string; day?: number; at?: string },
  sources: PurposeSource[],
  now: Date,
): { changed: boolean; purpose?: Purpose; why?: string } {
  const words = flat(input.words)
  const dreams = sources.filter((s) => s.kind === 'dream').map((s) => s.text)
  const fault = purposeFault(words, dreams)
  if (fault) return { changed: false, why: fault }
  if (!current?.words) {
    const at =
      typeof input.at === 'string' && Number.isFinite(Date.parse(input.at))
        ? input.at
        : Number.isFinite(now.getTime())
          ? now.toISOString()
          : new Date().toISOString()
    const history = (Array.isArray(current?.history) ? current!.history! : []).slice(-PURPOSE_HISTORY_MAX)
    return { changed: true, purpose: { words, at, day: Number.isFinite(Number(input.day)) ? Number(input.day) : 0, history } }
  }
  if (norm(words) === norm(current.words)) return { changed: false, purpose: current }
  if (!purposeCanChangeToday(current, now)) return { changed: false, purpose: current, why: 'the purpose already changed today' }
  const quote = flat(input.changedBy)
  const qFault = purposeQuoteFault(quote, sources)
  if (qFault) return { changed: false, why: qFault }
  const src = sourceForQuote(quote, sources)
  const at = now.toISOString()
  const day = Number.isFinite(Number(input.day)) ? Number(input.day) : purposeDayOf(at, current.day, '', now)
  const oldEntry: PurposeHistoryEntry = {
    words: wholeSentence(current.words, 240),
    day: Number.isFinite(Number(current.day)) ? Number(current.day) : purposeDayOf(current.at, day, '', new Date(current.at)),
    at: current.at,
    endedDay: day,
    endedAt: at,
    whyChanged: wholeSentence(input.whyChanged || `It changed after "${quote}" on day ${day}.`),
  }
  const history = [...(Array.isArray(current.history) ? current.history : []), oldEntry]
    .filter(
      (h, i, arr) =>
        arr.findIndex((x) => norm(x.words) === norm(h.words) && x.at === h.at && x.endedAt === h.endedAt) === i,
    )
    .sort((a, b) => a.endedAt.localeCompare(b.endedAt) || a.at.localeCompare(b.at))
    .slice(-PURPOSE_HISTORY_MAX)
  return {
    changed: true,
    purpose: {
      words,
      at,
      day,
      changedBy: flat(quote),
      ...(src ? { sourceKind: src.kind } : {}),
      ...(src?.at ? { sourceAt: src.at } : {}),
      history,
    },
  }
}

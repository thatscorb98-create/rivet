import { carryLocalDateKey } from './day-carry'
import { isActLabel, plainWriting } from './words'

/**
 * "What I am for": one short line in his own words, kept in soul.json.
 *
 * It may say he does not know yet. It may change at most once a local day, and
 * a change must quote the real dream, finished thing or line from Corbin that
 * changed it. An act label, a dream said again or a slogan is refused.
 */
export type Purpose = {
  words: string
  at: string
  /** his own day number when it last changed */
  day: number
  /** the exact real thing quoted when it changed, never on the first line */
  changedBy?: string
  sourceKind?: 'dream' | 'act' | 'made' | 'corbin'
  sourceAt?: string
}

export type PurposeSource = {
  kind: 'dream' | 'act' | 'made' | 'corbin'
  at?: string
  text: string
}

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

/** Why a quoted change is not real; empty when it quotes a real source. */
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
  return 'the quoted change is not a real act today, finished thing, dream or word from Corbin'
}

const KIND_RANK: Record<PurposeSource['kind'], number> = { act: 4, made: 3, corbin: 2, dream: 1 }

function sourceForQuote(quote: string, sources: PurposeSource[]): PurposeSource | null {
  const q = norm(quote)
  const qTokens = [...tokensOf(quote)]
  let best: PurposeSource | null = null
  let bestScore = 0
  for (const s of sources) {
    const text = norm(s.text)
    if (!text) continue
    let score = 0
    if (text.includes(q) || q.includes(text)) score = 100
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

/** The real acts today, finished things, dreams and words from Corbin a change may quote. */
export function purposeSources(
  state: {
    day?: number
    made?: { at?: string; title?: string; subject?: string; day?: number; source?: { words?: string } }[]
    journal?: { at?: string; day?: number; text?: string }[]
    chat?: { at?: string; from?: string; text?: string }[]
    parkboard?: { at?: string; text?: string; by?: string } | null
    letters?: { at?: string; text?: string }[]
  },
  dreams: { at?: string; words?: string }[] = [],
  now: Date = new Date(),
): PurposeSource[] {
  const out: PurposeSource[] = []
  const todayKey = carryLocalDateKey(now)
  const stateDay = Number.isFinite(Number(state.day)) ? Number(state.day) : null
  const isToday = (at?: string, day?: number): boolean => {
    if (stateDay !== null && day !== undefined && Number(day) === stateDay) return true
    if (!at) return false
    const ms = Date.parse(at)
    return Number.isFinite(ms) && carryLocalDateKey(new Date(ms)) === todayKey
  }
  for (const d of dreams.slice(-8)) {
    const text = flat(d?.words)
    if (text) out.push({ kind: 'dream', ...(d.at ? { at: d.at } : {}), text })
  }
  // real acts from today first: what he made and the act words on that row
  for (const m of (state.made ?? []).slice(-12)) {
    const actWords = flat(m?.source?.words)
    // the act words kept on a finished row are real words for what he did
    if (actWords) out.push({ kind: 'act', ...(m.at ? { at: m.at } : {}), text: actWords })
    const text = flat(m?.title || m?.subject)
    if (text) out.push({ kind: 'made', ...(m.at ? { at: m.at } : {}), text })
  }
  // journal lines from today are real act words in his own hand
  for (const j of (state.journal ?? []).slice(-8)) {
    if (!isToday(j?.at, j?.day)) continue
    const text = flat(j?.text)
    if (text) out.push({ kind: 'act', ...(j.at ? { at: j.at } : {}), text })
  }
  for (const c of (state.chat ?? []).filter((x) => x && x.from === 'person').slice(-20)) {
    const text = flat(c?.text)
    if (text) out.push({ kind: 'corbin', ...(c.at ? { at: c.at } : {}), text })
  }
  if (state.parkboard?.text && (!state.parkboard.by || state.parkboard.by === 'corbin')) {
    out.push({ kind: 'corbin', ...(state.parkboard.at ? { at: state.parkboard.at } : {}), text: flat(state.parkboard.text) })
  }
  for (const l of (state.letters ?? []).slice(-8)) {
    const text = flat(l?.text)
    if (text) out.push({ kind: 'corbin', ...(l.at ? { at: l.at } : {}), text })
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
  const src = sourceForQuote(quote, sources)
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

export function addPurpose(
  current: Purpose | undefined | null,
  input: { words?: string; changedBy?: string; day?: number; at?: string },
  sources: PurposeSource[],
  now: Date,
): { changed: boolean; purpose?: Purpose; why?: string } {
  const words = flat(input.words)
  const dreams = sources.filter((s) => s.kind === 'dream').map((s) => s.text)
  const fault = purposeFault(words, dreams)
  if (fault) return { changed: false, why: fault }
  if (!current?.words) {
    const at = typeof input.at === 'string' && Number.isFinite(Date.parse(input.at)) ? input.at : (Number.isFinite(now.getTime()) ? now.toISOString() : new Date().toISOString())
    return { changed: true, purpose: { words, at, day: Number.isFinite(Number(input.day)) ? Number(input.day) : 0 } }
  }
  if (norm(words) === norm(current.words)) return { changed: false, purpose: current }
  if (!purposeCanChangeToday(current, now)) return { changed: false, why: 'the purpose already changed today' }
  const quote = flat(input.changedBy)
  const qFault = purposeQuoteFault(quote, sources)
  if (qFault) return { changed: false, why: qFault }
  const src = sourceForQuote(quote, sources)
  const at = now.toISOString()
  return {
    changed: true,
    purpose: {
      words,
      at,
      day: Number.isFinite(Number(input.day)) ? Number(input.day) : 0,
      changedBy: flat(quote),
      ...(src ? { sourceKind: src.kind } : {}),
      ...(src?.at ? { sourceAt: src.at } : {}),
    },
  }
}

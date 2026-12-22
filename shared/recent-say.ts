import type { CreatureState } from './types'
import { cleanVoice } from './voice'
import { meterFault, repairMeterText } from './meter'
import { answerActKeys } from './repeat'
import { plainActPhrase } from './say'
import { placeLabelOf } from './places'

/**
 * Recent sentences he said, newest first, kept to sixty.
 *
 * A non-act sentence (a closing observation, mood, project, need or wonder
 * line) is not said again while it is still in this list. When no unused
 * candidate is left, the sentence is left out: an answer of only real act
 * lines is correct. Real act lines come from real trace rows, never from a
 * invented fact.
 */

export type RecentSay = { at: string; sentence: string }
export const RECENT_SAY_CAP = 60

const TIME_TAIL =
  /(?:\s+while it is\s+(?:deep night|first light|early morning|morning|midday|noon|late afternoon|afternoon|evening|dusk|dawn|sunset|twilight|night)|[\s,]+(?:in|at|on)\s+(?:the\s+)?(?:deep night|first light|early morning|morning|midday|noon|late afternoon|afternoon|evening|dusk|dawn|sunset|twilight|night))\s*$/i

/** Lowercase, strip punctuation and the time-of-day tail, for comparison only. */
export function normalizeSaySentence(raw: unknown): string {
  const text = cleanVoice(raw).replace(/[.!?]+$/g, '').replace(TIME_TAIL, ' ')
  return text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const REFUSAL_LINE_RE =
  /\b(?:you gave no reason of your own|you already wrote one line in this window|you already wrote nearly that line|you have already wondered about .+ recently|lookup miss: the page did not fit the question|i did something else instead|there is nothing called .* close enough to look at)\b/i

/** True when a line is an old guard refusal, never his own spoken line. */
export function isRefusalLine(raw: unknown): boolean {
  return REFUSAL_LINE_RE.test(cleanVoice(raw))
}

export function splitSaySentences(raw: unknown): string[] {
  const text = cleanVoice(raw)
  if (!text) return []
  return (text.match(/[^.!?]+[.!?]?/g) ?? [text])
    .map((s) => repairMeterText(cleanVoice(s)))
    .filter((s) => Boolean(s) && !isRefusalLine(s) && !meterFault(s))
}

const ACT_WORDS_RE =
  /\b(?:walked|went|stood|sat|rested|slept|woke|looked|examined|watched|swept|bailed|coiled|skipped|floated|dug|piled|smoothed|carried|pushed|tipped|whittled|carved|wove|watered|weeded|planted|picked|raked|stacked|built|mended|fixed|hung|pinned|wrote|read|painted|made|found|saw|heard|opened|closed|turned|filled|poured|cut|lit|burned|tended|cleaned|tidied|sorted|crossed|tied|reached|touched|cleared|lifted|scraped|knelt|climbed|stepped|moved|paint|write|read|water|weed|plant|pick|carve|weave|hang|mend|build|sculpt|rake|dig|stack|sow|pin|sweep|bail|coil|float|pile|smooth|carry|push|tip|whittle|tidy|clean|sort|cross|tend|rest|sit|stand|look|examine|watch|sleep|wake|walk)\b/i

/**
 * True for a sentence that states a real act he did, so its own words may
 * come from the trace. Everything else is a non-act sentence and is compared
 * with recentSay.
 */
export function isActSentence(raw: unknown): boolean {
  const s = cleanVoice(raw)
  if (!s) return false
  if (answerActKeys(s).length > 0) return true
  if (!ACT_WORDS_RE.test(s)) return false
  return /^(?:(?:today|then|so|but|and|now|once|again|later|finally|next)\s+)?(?:at\s+[^,]{1,40}\s+|in\s+[^,]{1,40}\s+|on\s+[^,]{1,40}\s+)?i(?:\b|')/i.test(s)
}

export function recentSayOf(state: CreatureState | null | undefined): RecentSay[] {
  const raw = (state as unknown as { recentSay?: unknown } | null | undefined)?.recentSay
  if (!Array.isArray(raw)) return []
  return raw
    .filter((x): x is RecentSay => Boolean(x && typeof x === 'object' && typeof (x as RecentSay).at === 'string' && typeof (x as RecentSay).sentence === 'string'))
    .slice(0, RECENT_SAY_CAP)
}

export function recentSayUsed(state: CreatureState | null | undefined, sentence: unknown): boolean {
  const key = normalizeSaySentence(sentence)
  if (!key) return false
  return recentSayOf(state).some((e) => normalizeSaySentence(e.sentence) === key)
}

/** Add sentences he just said, newest first, and keep the cap. */
export function rememberRecentSay(state: CreatureState | null | undefined, sentences: unknown[], at: string): void {
  if (!state) return
  const clean = sentences.map((s) => repairMeterText(cleanVoice(s))).filter((s) => Boolean(s) && !isRefusalLine(s) && !meterFault(s))
  if (!clean.length) return
  const when = String(at ?? '') || new Date().toISOString()
  const added = clean.map((sentence) => ({ at: when, sentence })).reverse()
  const next = [...added, ...recentSayOf(state)].slice(0, RECENT_SAY_CAP)
  ;(state as unknown as { recentSay?: RecentSay[] }).recentSay = next
}

/** Seed recentSay from his newest answers, newest sentence first, cap 60. */
export function seedRecentSay(state: CreatureState, rows?: { at?: string; words?: string }[]): void {
  const list = (rows ?? state.answers ?? []).filter((a) => a && typeof a.at === 'string' && typeof a.words === 'string')
  const ordered = list
    .map((row, idx) => ({ row, idx, ms: Date.parse(String(row.at ?? '')) || 0 }))
    .sort((a, b) => b.ms - a.ms || a.idx - b.idx)
  const out: RecentSay[] = []
  for (const { row } of ordered) {
    const sentences = splitSaySentences(row.words)
    for (let i = sentences.length - 1; i >= 0; i -= 1) {
      const sentence = sentences[i]!
      if (!normalizeSaySentence(sentence)) continue
      out.push({ at: String(row.at ?? ''), sentence })
      if (out.length >= RECENT_SAY_CAP) break
    }
    if (out.length >= RECENT_SAY_CAP) break
  }
  ;(state as unknown as { recentSay?: RecentSay[] }).recentSay = out
}

/**
 * Filter one answer sentence by sentence: no sentence twice in one answer, and
 * no non-act sentence already held in recentSay. Real act lines stay.
 */
/** Drop any old guard-refusal sentence from a stored spoken or written line. */
export function stripRefusalLines(raw: unknown): string {
  const text = cleanVoice(raw)
  if (!text) return ''
  return splitSaySentences(text).join(' ')
}

export function filterAnswerRecentSay(
  state: CreatureState | null | undefined,
  raw: unknown,
  opts: { at?: string; record?: boolean } = {},
): string {
  const sentences = splitSaySentences(raw)
  const seen = new Set<string>()
  const kept: string[] = []
  for (const sentence of sentences) {
    const key = normalizeSaySentence(sentence)
    if (!key || seen.has(key)) continue
    seen.add(key)
    if (!isActSentence(sentence) && recentSayUsed(state, sentence)) continue
    kept.push(sentence)
  }
  if (opts.record !== false && state && kept.length) rememberRecentSay(state, kept, opts.at ?? new Date().toISOString())
  return kept.join(' ')
}

/** True when every non-act sentence in this candidate is unused and at least one sentence is left. */
export function recentSayCandidateAllowed(state: CreatureState | null | undefined, raw: unknown): boolean {
  const sentences = splitSaySentences(raw)
  if (!sentences.length) return false
  const seen = new Set<string>()
  for (const sentence of sentences) {
    const key = normalizeSaySentence(sentence)
    if (!key || seen.has(key)) continue
    seen.add(key)
    if (!isActSentence(sentence) && recentSayUsed(state, sentence)) return false
  }
  return seen.size > 0
}

/** Pick the first candidate whose non-act sentences are unused; omit when none is left. */
export function pickRecentSayCandidate(
  state: CreatureState | null | undefined,
  candidates: unknown[],
  opts: { at?: string; record?: boolean } = {},
): string {
  for (const raw of candidates ?? []) {
    const sentences = splitSaySentences(raw)
    if (!sentences.length) continue
    const seen = new Set<string>()
    const kept: string[] = []
    let skip = false
    for (const sentence of sentences) {
      const key = normalizeSaySentence(sentence)
      if (!key || seen.has(key)) continue
      seen.add(key)
      if (!isActSentence(sentence) && recentSayUsed(state, sentence)) {
        skip = true
        break
      }
      kept.push(sentence)
    }
    if (skip || !kept.length) continue
    if (opts.record !== false && state) rememberRecentSay(state, kept, opts.at ?? new Date().toISOString())
    return kept.join(' ')
  }
  return ''
}

const META_TRACE = new Set([
  'answer',
  'insight',
  'insight-drop',
  'dream',
  'dream-done',
  'like',
  'interest',
  'interest-drop',
  'memory',
  'event',
  'thought',
  'ask',
  'nothing',
  'obey',
  'request',
  'settle',
  'sleep',
  'wake',
  'error',
  'retry',
  'intention',
  'page',
])

/** A real act sentence from a trace row near this time, never one already used. */
function realTraceSentenceNear(state: CreatureState, at: string, avoid: Set<string>): string {
  const atMs = Date.parse(at) || 0
  const rows = (((state as unknown as { trace?: { at?: string; action?: string; place?: string; refused?: boolean; params?: Record<string, unknown> }[] }).trace) ?? [])
    .filter((t) => t && !t.refused && typeof t.at === 'string' && typeof t.action === 'string' && !META_TRACE.has(t.action))
    .map((t) => ({ t, ms: Date.parse(String(t.at ?? '')) || 0 }))
    .sort((a, b) => Math.abs(a.ms - atMs) - Math.abs(b.ms - atMs))
  for (const { t } of rows) {
    const action = String(t.action ?? '')
    const place = String(t.place ?? '')
    let phrase = cleanVoice(plainActPhrase(action, (t.params ?? {}) as Record<string, unknown>, place)).replace(/[.!?]+$/g, '')
    if (action === 'walk' && place) phrase = `walk to ${placeLabelOf(state, place)}`
    if (!phrase || /\b(?:what is in front of me|where I am|something|stuff)\b/i.test(phrase)) continue
    const sentence = `I ${phrase}.`
    if (!isActSentence(sentence)) continue
    if (avoid.has(normalizeSaySentence(sentence))) continue
    return sentence
  }
  return ''
}

/**
 * Repair stored answers that repeat a neighbour's sentence in the newest 120.
 * A repeated non-act sentence is dropped. A repeated final act sentence is
 * rewritten from a real trace row near its own time, or dropped when none is
 * left. Real act sentences, row ids and timestamps stay.
 */
export function repairRecentTailRows(
  rows: { id?: string; at?: string; words?: string }[] | undefined,
  state: CreatureState,
): { changed: number; dropped: number } {
  if (!Array.isArray(rows) || !rows.length) return { changed: 0, dropped: 0 }
  const indexed = rows.map((row, idx) => ({ row, idx, ms: Date.parse(String(row?.at ?? '')) || 0 }))
  const firstMs = Date.parse(String(rows[0]?.at ?? '')) || 0
  const lastMs = Date.parse(String(rows[rows.length - 1]?.at ?? '')) || 0
  const newestFirst = firstMs >= lastMs
  const chronological = indexed
    .filter((x) => x.row && typeof x.row.words === 'string')
    .sort((a, b) => a.ms - b.ms || (newestFirst ? b.idx - a.idx : a.idx - b.idx))
  const window = chronological.slice(-120)
  let changed = 0
  const droppedRows: number[] = []
  for (let i = 0; i < window.length; i += 1) {
    const row = window[i]!.row
    const before = String(row.words ?? '')
    const prev = window.slice(Math.max(0, i - 6), i)
    const prevFinal = new Set<string>()
    const prevAll = new Set<string>()
    for (const p of prev) {
      const ss = splitSaySentences(p.row.words)
      for (const s of ss) prevAll.add(normalizeSaySentence(s))
      const last = ss[ss.length - 1]
      if (last) prevFinal.add(normalizeSaySentence(last))
    }
    const seen = new Set<string>()
    let kept: string[] = []
    for (const sentence of splitSaySentences(before)) {
      const key = normalizeSaySentence(sentence)
      if (!key || seen.has(key)) continue
      seen.add(key)
      if (!isActSentence(sentence) && prevAll.has(key)) continue
      kept.push(sentence)
    }
    if (kept.length && prevFinal.has(normalizeSaySentence(kept[kept.length - 1]!))) {
      const last = kept[kept.length - 1]!
      if (isActSentence(last)) {
        const avoid = new Set<string>([...prevFinal, ...kept.map((s) => normalizeSaySentence(s))])
        const repl = realTraceSentenceNear(state, String(row.at ?? ''), avoid)
        if (repl) kept[kept.length - 1] = repl
        else kept.pop()
      } else {
        kept.pop()
      }
    }
    if (!kept.length) {
      const avoid = new Set<string>(prevFinal)
      const repl = realTraceSentenceNear(state, String(row.at ?? ''), avoid)
      if (repl) kept = [repl]
    }
    if (!kept.length) {
      droppedRows.push(indexed.findIndex((x) => x.row === row))
      continue
    }
    const next = kept.join(' ')
    if (next !== before) {
      row.words = next
      changed += 1
    }
  }
  if (droppedRows.length) {
    for (let i = droppedRows.length - 1; i >= 0; i -= 1) {
      const idx = droppedRows[i]!
      if (idx >= 0) rows.splice(idx, 1)
    }
  }
  return { changed, dropped: droppedRows.length }
}

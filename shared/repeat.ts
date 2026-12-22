import type { CreatureState } from './types'
import { keepsakesOf } from './keepsakes'
import { sandboxOf } from './sandbox'
import { cleanVoice, isSummaryCloserSentence, isTrailingCloserSentence, isSelfCommentSentence, normalizeAnswerTense } from './voice'

/**
 * Repeat guards for the world and for his answers.
 *
 * An act that already changed the world is not offered again as fresh work: the
 * keepsake and sandbox records already hold the change, so the offer guard reads
 * them and says why the act is done. For answers, an act phrase named in either
 * of his last two answers is not named again unless a real change happened after
 * that answer. No new state field is needed for either rule.
 */

/** Why the world already holds this act's change, or '' when it is fresh. */
export function worldChangeBlockAt(state: CreatureState, action: string): string {
  const k = keepsakesOf(state)
  const sb = sandboxOf(state)
  if (action === 'hangfeeder' || action === 'hangswing') {
    const hang = k.tree?.hang
    if (!hang) return ''
    if (action === 'hangfeeder' && hang.kind === 'feeder') return 'a small bird feeder is already hung on the big tree.'
    if (action === 'hangswing' && hang.kind === 'swing') return 'a small rope swing is already hung on the big tree.'
    return `the big tree already holds ${hang.name}, so there is nothing new to hang there.`
  }
  if (action === 'weave') {
    const woven = k.reeds?.woven
    if (woven) return 'a reed mat is already woven and lies by the reeds.'
    return ''
  }
  if (action === 'pilesand') {
    const n = sb.piles.length
    if (n > 0) return `the sandbox already holds ${n} ${n === 1 ? 'mound' : 'mounds'}, so there is nothing new to pile; look at the mound or smooth the sand.`
    return ''
  }
  if (action === 'bucket') {
    if (sb.bucket.carries > 0)
      return `the bucket has already been carried along the sandbox edge and sits ${sb.bucket.full ? 'full' : 'empty'} there.`
    return ''
  }
  if (action === 'pushbarrow') {
    if (sb.barrow.pushes > 0)
      return `the wheelbarrow has already been pushed across the sandbox plot and stands ${sb.barrow.loaded ? 'loaded' : 'empty'} there.`
    return ''
  }
  return ''
}

/** One kind of act phrase an answer can name. */
export type AnswerActPattern = { key: string; label: string; re: RegExp }

export const ANSWER_ACT_PATTERNS: AnswerActPattern[] = [
  { key: 'feeder', label: 'the bird feeder', re: /\b(?:bird\s+)?feeder\b/i },
  { key: 'swing', label: 'the swing', re: /\bswing\b/i },
  { key: 'mat', label: 'the woven mat', re: /\b(?:wove|weave|woven|weaving)\b|\b(?:reed|woven|small)\s+mat\b|\bcut\s+reeds?\b/i },
  { key: 'bucket', label: 'the bucket', re: /\bbucket\b/i },
  { key: 'pile', label: 'the sand mounds', re: /\b(?:piled|pile|piling|heaped|mounds?)\b/i },
  { key: 'barrow', label: 'the wheelbarrow', re: /\b(?:wheelbarrow|barrow)\b/i },
  { key: 'dig', label: 'the sand hole', re: /\b(?:dug|digging|dig)\b[^.]{0,40}\b(?:sand|hole)\b|\bhole\b[^.]{0,20}\bsand\b/i },
  { key: 'porch_sit', label: 'sitting at the porch or bench', re: /\b(?:sat|sit|sitting)\b[^.]{0,45}\b(?:porch|bench|house|seat)\b|\b(?:porch|bench|house|seat)\b[^.]{0,40}\b(?:sat|sit|sitting|looked|watched)\b/i },
  { key: 'paint', label: 'painting', re: /\b(?:painted|paint|painting)\b/i },
  { key: 'write', label: 'writing', re: /\b(?:wrote|write|writing|wrote a page|read back)\b[^.]{0,30}\b(?:journal|page|note|desk)?\b/i },
  { key: 'pin', label: 'pinning on the board', re: /\b(?:pinned|pin|pinning)\b/i },
  { key: 'carve', label: 'whittling', re: /\b(?:carved|carving|whittled|whittle|whittling)\b/i },
  { key: 'cairn', label: 'the cairn', re: /\bcairn\b/i },
  { key: 'fire', label: 'the fire pit', re: /\b(?:tended|tend|fire\s*pit|kindling)\b/i },
  { key: 'weed', label: 'weeding', re: /\b(?:weeded|weed|weeding|pulled weeds)\b/i },
  { key: 'water', label: 'watering', re: /\b(?:watered|watering)\b/i },
  { key: 'seedtray', label: 'the seed tray', re: /\b(?:sowed|sow|sowing|pressed)\b[^.]{0,45}\b(?:tray|greenhouse)\b|\b(?:seed tray|warm tray)\b/i },
  { key: 'plant', label: 'planting or picking', re: /\b(?:planted|planting|picked)\b/i },
  { key: 'statue', label: 'the statue in the sand', re: /\b(?:statue|scraped|scrape|sculpt)\b/i },
  { key: 'path', label: 'sweeping', re: /\b(?:swept|sweep|sweeping)\b[^.]{0,30}\b(?:path|flags|bridge|porch)\b/i },
  { key: 'jetty', label: 'the jetty work', re: /\b(?:bailed|bail|coiled|coil|skipped|float|floated|jetty)\b/i },
  { key: 'crossbridge', label: 'crossing the footbridge', re: /\bcross(?:ed|ing)?\s+(?:the\s+)?(?:foot)?bridge\b|\bthe footbridge\b/i },
  { key: 'read', label: 'reading a note or board', re: /\b(?:read|read back)\b[^.]{0,40}\b(?:note|page|board|book|notice)\b/i },
]

/** Act keys named in one answer line. */
export function answerActKeys(raw: unknown): string[] {
  const text = cleanVoice(raw)
  if (!text) return []
  return ANSWER_ACT_PATTERNS.filter((p) => p.re.test(text)).map((p) => p.key)
}

const KEY_ACTIONS: Record<string, string[]> = {
  feeder: ['hangfeeder'],
  swing: ['hangswing'],
  mat: ['weave'],
  bucket: ['bucket'],
  pile: ['pilesand', 'smoothsand'],
  barrow: ['pushbarrow'],
  dig: ['digsand'],
  paint: ['paint', 'line'],
  write: ['write', 'page'],
  pin: ['pin', 'pinmark'],
  carve: ['carve'],
  cairn: ['cairn'],
  fire: ['tendfire', 'gatherkindling', 'layfire', 'sweepash'],
  weed: ['weed', 'tend'],
  water: ['water'],
  seedtray: ['sowtray'],
  plant: ['plant', 'pick', 'sow'],
  statue: ['sculpt', 'scrape'],
  path: ['sweepflags', 'sweepbridge', 'sweepash'],
  jetty: ['floatboat', 'skipstone', 'bailjetty', 'coilrope', 'mendplank'],
  crossbridge: ['crossbridge'],
  read: [],
  porch_sit: [],
}

/** Timestamp of his latest real change for an act key, or 0. */
export function latestChangeAt(state: CreatureState | null | undefined, key: string): number {
  if (!state) return 0
  const actions = new Set(KEY_ACTIONS[key] ?? [])
  let latest = 0
  for (const d of state.decisions ?? []) {
    if (!d || d.ok === false || !d.at || !actions.has(String(d.action ?? ''))) continue
    const t = Date.parse(String(d.at))
    if (Number.isFinite(t) && t > latest) latest = t
  }
  if (latest > 0) return latest
  // A synthetic state may hold the change without a decision row.
  const k = keepsakesOf(state)
  const sb = sandboxOf(state)
  const take = (at: unknown): void => {
    const t = Date.parse(String(at ?? ''))
    if (Number.isFinite(t) && t > latest) latest = t
  }
  if (key === 'feeder' || key === 'swing') take(k.tree?.hang?.at)
  if (key === 'mat') take(k.reeds?.woven?.at)
  if (key === 'bucket') take(sb.bucket.at)
  if (key === 'barrow') take(sb.barrow.at)
  if (key === 'pile') {
    take(sb.smoothedAt)
    for (const p of sb.piles) take(p.at)
  }
  if (key === 'dig') {
    take(sb.smoothedAt)
    for (const h of sb.holes) take(h.at)
  }
  return latest
}

const timeOf = (row: { at?: unknown }): number => {
  const t = Date.parse(String(row.at ?? ''))
  return Number.isFinite(t) ? t : 0
}

/** Keys in this answer that repeat either of the last two answers without a real change. */
export function repeatedAnswerActs(
  raw: unknown,
  previous: { at?: string; words?: string }[],
  state?: CreatureState | null,
): string[] {
  const keys = answerActKeys(raw)
  if (!keys.length) return []
  const prev = (previous ?? []).slice(-2)
  const out: string[] = []
  for (const key of keys) {
    let lastNamed = -1
    for (const row of prev) {
      if (!answerActKeys(row.words).includes(key)) continue
      const t = timeOf(row)
      if (t > lastNamed) lastNamed = t
    }
    if (lastNamed < 0) continue
    if (latestChangeAt(state, key) > lastNamed) continue
    out.push(key)
  }
  return out
}

/** Keys from the previous answer that this answer lists again as a multi-act recitation. */
export function repeatedActListKeys(raw: unknown, previousAnswer?: { at?: string; words?: string } | null): string[] {
  if (!previousAnswer) return []
  const cur = answerActKeys(raw)
  if (cur.length !== 2) return []
  const prev = answerActKeys(previousAnswer.words)
  return cur.filter((k) => prev.includes(k))
}

/** A plain reason when the answer repeats the previous answer's multi-act list. */
export function answerListRepeatFault(raw: unknown, previousAnswer?: { at?: string; words?: string } | null): string {
  const repeated = repeatedActListKeys(raw, previousAnswer)
  if (!repeated.length) return ''
  const labels = repeated.map((k) => ANSWER_ACT_PATTERNS.find((p) => p.key === k)?.label ?? k)
  return `answer repeats the act list from the previous answer: ${labels.join(', ')}`
}

/** A plain reason when the answer repeats an act from the last two answers. */
export function answerRepeatFault(
  raw: unknown,
  previous: { at?: string; words?: string }[],
  state?: CreatureState | null,
): string {
  const repeated = repeatedAnswerActs(raw, previous, state)
  if (repeated.length) {
    const labels = repeated.map((k) => ANSWER_ACT_PATTERNS.find((p) => p.key === k)?.label ?? k)
    return `answer names an act from the last two answers: ${labels.join(', ')}`
  }
  return ''
}

const splitAnswerClauses = (raw: unknown): string[] => {
  const text = cleanVoice(raw)
  if (!text) return []
  const sentences = text.match(/[^.!?]+[.!?]?/g) ?? [text]
  const out: string[] = []
  for (const sentence of sentences) {
    const parts = sentence.split(/,\s*(?:and\s+)?|;\s*|\s+(?:and then|then)\s+/i)
    for (const rawPart of parts) {
      const part = cleanVoice(rawPart).replace(/^[,;]\s*/, '')
      if (part) out.push(part)
    }
  }
  return out
}

const splitAndGroups = (clause: string): string[] => {
  const rawParts = clause.split(/\s+and\s+/i)
  const groups: string[] = []
  let pending = ''
  for (const rawPart of rawParts) {
    let part = cleanVoice(rawPart)
    if (!part) continue
    if (!answerActKeys(part).length) {
      pending = pending ? `${pending} and ${part}` : part
      continue
    }
    if (pending) {
      part = `${pending} and ${part}`
      pending = ''
    }
    groups.push(part)
  }
  if (pending) {
    if (groups.length) groups[groups.length - 1] = `${groups[groups.length - 1]} and ${pending}`
    else groups.push(pending)
  }
  return groups.length ? groups : [clause]
}

const tidyClause = (raw: string): string => {
  let s = cleanVoice(raw)
    .replace(/^(?:and\s+|then\s+|so\s+|but\s+)+/i, '')
    .replace(/[.!?]+$/g, '')
    .trim()
  if (!s || !/[A-Za-z]/.test(s)) return ''
  if (/^(?:filled|carried|wove|hung|piled|sat|cut|pushed|read|weeded|crossed|painted|wrote|pinned|carved|tended|watered|planted|scraped|swept|bailed|dug|smoothed|walked|stood|looked|watched)\b/i.test(s)) s = `I ${s}`
  else if (/^(?:a|an|the)\b/i.test(s)) {
    const keys = answerActKeys(s)
    if (keys.includes('feeder') || keys.includes('swing')) s = `I hung ${s}`
    else if (keys.includes('mat')) s = `I wove ${s}`
  }
  s = s.charAt(0).toUpperCase() + s.slice(1)
  return `${s}.`
}

const lightPhaseAt = (atMs: number): string => {
  if (!Number.isFinite(atMs) || atMs <= 0) return 'day'
  const h = new Date(atMs).getUTCHours()
  if (h < 5) return 'night'
  if (h < 8) return 'early morning'
  if (h < 12) return 'morning'
  if (h < 17) return 'afternoon'
  if (h < 21) return 'evening'
  return 'night'
}

/** A place-only line for an answer whose every clause repeated an older act. */
function fallbackAnswerLine(state: CreatureState | null | undefined, atMs: number): string {
  let place = String(state?.place ?? '').trim()
  if (state) {
    const rows = [...(state.decisions ?? [])].filter((d) => d && d.ok !== false && d.at)
    for (let i = rows.length - 1; i >= 0; i -= 1) {
      const d = rows[i]!
      const t = Date.parse(String(d.at))
      if (atMs > 0 && Number.isFinite(t) && t > atMs) continue
      const p = String(d.changes?.place ?? d.params?.to ?? '').trim()
      if (p) {
        place = p
        break
      }
    }
  }
  const where = place ? place.replace(/_/g, ' ') : 'the yard'
  return `I spent the ${lightPhaseAt(atMs)} at the ${where}.`
}

/** One real decision result sentence after the previous answer, for a fresh lead. */
function differentTraceClause(
  state: CreatureState | null | undefined,
  previous: { at?: string; words?: string }[],
  sinceMs: number,
  atMs: number,
): string {
  const rows = [...(state?.decisions ?? [])].filter((d) => {
    if (!d || d.ok === false || !d.at || !d.result) return false
    const t = Date.parse(String(d.at))
    if (!Number.isFinite(t)) return false
    if (sinceMs > 0 && t <= sinceMs) return false
    if (atMs > 0 && t > atMs) return false
    return true
  })
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const first = cleanVoice(String(rows[i]!.result ?? '')).split(/(?<=[.!?])\s+/)[0] ?? ''
    if (!/^You\b/i.test(first) || /\d/.test(first)) continue
    const sentence = cleanVoice(first.replace(/^You\b/i, 'I'))
    if (!sentence || isSummaryCloserSentence(sentence)) continue
    const keys = answerActKeys(sentence)
    if (!keys.length || answerRepeatFault(sentence, previous, state)) continue
    return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`
  }
  return ''
}

const sentenceParts = (raw: unknown): { text: string; key: string }[] => {
  const text = cleanVoice(raw)
  if (!text) return []
  return (text.match(/[^.!?]+[.!?]?/g) ?? [text])
    .map((x) => cleanVoice(x))
    .filter(Boolean)
    .map((x) => ({
      text: x,
      key: x
        .toLowerCase()
        .replace(/^today\s+/, '')
        .replace(/[^a-z0-9 ]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    }))
    .filter((x) => x.key)
}

/** Normalized sentences shared by this answer and the previous one. */
export function sharedAnswerSentences(raw: unknown, previousAnswer?: { at?: string; words?: string } | null): string[] {
  if (!previousAnswer) return []
  const prev = new Set(sentenceParts(previousAnswer.words).map((s) => s.key))
  return sentenceParts(raw).filter((s) => prev.has(s.key)).map((s) => s.text)
}

/** A plain reason when the answer shares two or more sentences with the previous answer. */
export function answerSentenceRepeatFault(raw: unknown, previousAnswer?: { at?: string; words?: string } | null): string {
  const shared = sharedAnswerSentences(raw, previousAnswer)
  if (shared.length < 2) return ''
  return `answer shares ${shared.length} sentences with the previous answer`
}

/**
 * Compare sentences with the previous answer, not just act phrases. When two
 * or more sentences repeat, lead with the different sentences and keep at most
 * one repeated deed. A full duplicate keeps one real sentence.
 */
export function repairAnswerSentenceRepeats(
  raw: unknown,
  previousAnswer?: { at?: string; words?: string } | null,
): string {
  const original = normalizeAnswerTense(cleanVoice(raw))
  if (!original || !previousAnswer) return original
  const parts = sentenceParts(original)
  const prev = new Set(sentenceParts(previousAnswer.words).map((s) => s.key))
  const shared = parts.filter((s) => prev.has(s.key))
  if (shared.length < 2) return original
  const different = parts.filter((s) => !prev.has(s.key))
  const sharedDeed = shared.find((s) => !isSummaryCloserSentence(s.text) && !isSelfCommentSentence(s.text))
  if (different.length) {
    return normalizeAnswerTense(cleanVoice([...different.map((s) => s.text), sharedDeed?.text].filter(Boolean).join(' ')))
  }
  const pick = sharedDeed ?? shared.find((s) => !isTrailingCloserSentence(s.text)) ?? shared[0]
  return normalizeAnswerTense(cleanVoice(pick?.text ?? original))
}

/**
 * Drop clauses that name an act from his last two answers when nothing real
 * changed after that answer. Every other clause is kept as his own words.
 * When a multi-act answer repeats the previous answer's list, drop the
 * repeated clauses so the answer leads with what is different instead.
 */
export function repairAnswerRepeats(
  raw: unknown,
  previous: { at?: string; words?: string }[],
  state?: CreatureState | null,
  at?: string,
  allowList = true,
): string {
  const original = normalizeAnswerTense(cleanVoice(raw))
  if (!original) return ''
  const clauses = splitAnswerClauses(original)
  if (!clauses.length) return original
  const prevLast = previous?.length ? previous[previous.length - 1] : undefined
  const listRepeated = allowList ? repeatedActListKeys(original, prevLast) : []
  const dropsRepeat = clauses.some((clause) => {
    const keys = answerActKeys(clause)
    if (!keys.length) return false
    return Boolean(answerRepeatFault(`${clause}.`, previous, state))
  })
  if (!dropsRepeat && !listRepeated.length) return original
  const kept: string[] = []
  const blockedByList = (keys: string[]): boolean => keys.length > 0 && keys.some((k) => listRepeated.includes(k))
  for (const clause of clauses) {
    const keys = answerActKeys(clause)
    if (!keys.length) {
      const line = tidyClause(clause)
      if (line) kept.push(line)
      continue
    }
    if (blockedByList(keys)) continue
    const probe = { at: at ?? '', words: `${clause}.` }
    if (!answerRepeatFault(probe.words, previous, state)) {
      const line = tidyClause(clause)
      if (line) kept.push(line)
      continue
    }
    for (const group of splitAndGroups(clause)) {
      const gkeys = answerActKeys(group)
      if (!gkeys.length) {
        const line = tidyClause(group)
        if (line) kept.push(line)
        continue
      }
      if (blockedByList(gkeys) || answerRepeatFault(`${group}.`, previous, state)) continue
      const line = tidyClause(group)
      if (line) kept.push(line)
    }
  }
  if (kept.length) return normalizeAnswerTense(cleanVoice(kept.join(' ')))
  if (listRepeated.length) {
    const sinceMs = timeOf(prevLast ?? {})
    const fresh = differentTraceClause(state, previous, sinceMs, timeOf({ at }))
    if (fresh) return normalizeAnswerTense(fresh)
  }
  return normalizeAnswerTense(fallbackAnswerLine(state, timeOf({ at })))
}

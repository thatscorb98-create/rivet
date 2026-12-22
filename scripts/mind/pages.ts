import { localDateKey } from './apply'
import { isTraceAct, TRACE_SIDE } from './trace'
import { pageTitleGood, plainActPhrase, plainJournalText } from '../../shared/say'
import { plainWriting } from '../../shared/words'

/**
 * A page is his real day.
 *
 * The words come only from the real trace acts and the made rows of that day,
 * in time order. Each sentence names a real thing he did or saw. There are no
 * wonder lines, no fragments and no filler. A thin day gives no page at all.
 */

type PageState = {
  trace?: { at?: string; action?: string; place?: string; refused?: boolean }[]
  made?: { at?: string; kind?: string; title?: string; subject?: string; place?: string; day?: number }[]
  wonders?: { what?: string; text?: string }[]
  day?: number
  localDate?: string
}

type DayEvent = {
  at: string
  ms: number
  phrase: string
  sentence: string
  made: boolean
}

export type RealDayPage = {
  text: string
  title: string
  sentences: string[]
}

const clean = (value: unknown): string => String(value ?? '').replace(/\s+/g, ' ').trim()

const flat = (value: unknown): string =>
  clean(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const stripArticle = (value: string): string => value.toLowerCase().replace(/^(?:a|an|the)\s+/i, '').trim()

const FILLER_ACTS = new Set([
  'answer',
  'like',
  'interest',
  'interest-drop',
  'interest-fade',
  'insight',
  'insight-drop',
  'dream',
  'dream-done',
  'ask',
  'obey',
  'request',
  'settle',
  'sleep',
  'wake',
  'retry',
  'nothing',
  'intention',
  'event',
  'memory',
  'error',
  'thought',
  // these are real acts, but a page of only standing and looking is filler
  'stand',
  'sit',
  'ponder',
  'rest',
  'think',
  'wonder',
  'look',
  'examine',
  'sky',
  'sun',
  'page',
])

const GENERIC_PHRASE =
  /\b(?:what is in front of me|what is here|where I am|somewhere real|what I can reach|something|stuff|things?)\b/i

const sessionWord = (title: string): string => {
  const s = clean(title).replace(/[.!?,;:]+$/g, '').toLowerCase()
  if (!s) return ''
  return s
}

const bareWonderSet = (state: PageState): Set<string> => {
  const out = new Set<string>()
  for (const w of state.wonders ?? []) {
    const what = clean(w?.what)
    if (!what) continue
    out.add(flat(what))
    out.add(flat(stripArticle(what)))
  }
  return out
}

const pageTitleBanned = (line: string): boolean =>
  /\b(?:and|at)\b/i.test(line) || /\bin the studio\b/i.test(line) || /^a page$/i.test(line)

const titleIsRealDayAction = (title: string, events: DayEvent[], wonders: Set<string>): boolean => {
  const line = clean(title).replace(/[.,;:!?]+$/, '')
  if (!line || !pageTitleGood(line)) return false
  if (pageTitleBanned(line)) return false
  if (wonders.has(flat(line)) || wonders.has(flat(stripArticle(line)))) return false
  // the title is an act phrase from the same real day, never a bare wonder thing
  const key = flat(line)
  return events.some((e) => {
    const phrase = flat(e.phrase)
    return phrase === key || phrase.includes(key)
  })
}

/** A page title names one plain thing he did, with no glued place or time tail. */
const pageTitleCandidate = (phrase: string): string => {
  let raw = clean(phrase).replace(/[.!?,;:]+$/g, '').trim().toLowerCase()
  // A painting title can carry a place or time tail: paint the statue at dusk
  // in the studio is paint the statue. Strip those tails, never the thing.
  raw = raw
    .replace(/\s+in the (?:art )?studio\b.*$/i, '')
    .replace(/\s+at\s+(?:the\s+)?(?:dawn|sunrise|morning|midday|noon|afternoon|late afternoon|evening|dusk|sunset|night|deep night)\b.*$/i, '')
    .replace(/\s+from the right\b.*$/i, '')
    .replace(/\s+on the board\b.*$/i, '')
    .replace(/\s+and\s+.*$/i, '')
    .replace(/[.!?,;:]+$/g, '')
    .trim()
  if (raw.length > 40) {
    const words = raw.split(' ')
    while (words.length > 1 && words.join(' ').length > 40) words.pop()
    raw = words.join(' ')
  }
  return raw
}

/** Two to five whole sentences of prose from the real events, in time order. */
const proseSentences = (events: DayEvent[]): string[] => {
  const n = events.length
  if (!n) return []
  const target = Math.min(5, Math.max(2, Math.ceil(n / 2)))
  const base = Math.floor(n / target)
  const extra = n % target
  const sizes: number[] = []
  for (let i = 0; i < target; i += 1) sizes.push(base + (i < extra ? 1 : 0))
  const out: string[] = []
  let index = 0
  for (const size of sizes) {
    const group = events.slice(index, index + size)
    index += size
    if (!group.length) continue
    const clauses = group.map((e) => clean(e.sentence).replace(/^I\s+/i, '').replace(/[.!?]+$/g, '').trim())
    if (clauses.some((c) => !c)) continue
    const body = clauses.length === 1 ? clauses[0] : `${clauses[0]} and ${clauses.slice(1).join(', then ')}`
    const sentence = plainWriting(`I ${body}.`)
    if (!sentence) continue
    out.push(sentence)
  }
  return out
}

const makeSentence = (phrase: string): string => {
  const p = clean(phrase).replace(/[.!?]+$/g, '')
  if (!p) return ''
  const s = plainWriting(`I ${p}.`)
  if (!/^[A-Z]/.test(s) || !/[.!?]$/.test(s)) return ''
  if (s.split(/\s+/).filter(Boolean).length < 4) return ''
  if (/[\"\u201c\u201d]/.test(s) || /\?/.test(s)) return ''
  if (/\b(?:I wonder about|I am curious about|I keep thinking about)\b/i.test(s)) return ''
  if (/\b(?:nothing came of it|that was the point)\b/i.test(s)) return ''
  if (/\s+(?:and|or|but|the|a|an|to|of|in|on|at|with|for)$/i.test(s.replace(/[.!?]+$/, ''))) return ''
  return s
}

const tracePhrase = (action: string, place: string): string => {
  if (!action || FILLER_ACTS.has(action)) return ''
  if (action === 'paint') return 'paint a picture'
  const phrase = plainActPhrase(action, {}, place || '')
  const p = clean(phrase).replace(/[.!?]+$/g, '')
  if (!p || GENERIC_PHRASE.test(p)) return ''
  // an unknown action falls through the plain phrase table to a generic line
  if (/^look at what is in front of me$/i.test(p)) return ''
  return p
}

const madePhrase = (title: string, place: string): string => {
  const name = sessionWord(title)
  if (!name) return ''
  const where = clean(place).replace(/^the\s+/i, '')
  const base = /^(?:myself|self[- ]?portrait|my own face)$/i.test(name)
    ? 'paint myself'
    : /^(?:me|himself|herself|yourself)$/i.test(name)
      ? `paint ${name}`
      : /^(?:a|an|the|my)\b/i.test(name)
        ? `paint ${name}`
        : `paint the ${name}`
  const phrase = where ? `${base} in the ${where}` : base
  if (GENERIC_PHRASE.test(phrase)) return ''
  return phrase
}

const sameLocalDay = (at: string, dayKey: string): boolean => {
  const ms = Date.parse(at)
  return Number.isFinite(ms) && localDateKey(new Date(ms)) === dayKey
}

const pageEvents = (state: PageState, dayKey: string, cutoffMs: number): DayEvent[] => {
  const out: DayEvent[] = []
  const madePaintings = (state.made ?? []).filter((m) => {
    if (!m || m.kind !== 'painting' || typeof m.at !== 'string') return false
    const ms = Date.parse(m.at)
    return Number.isFinite(ms) && ms <= cutoffMs && sameLocalDay(m.at, dayKey)
  })
  for (const m of madePaintings) {
    const at = String(m.at ?? '')
    const ms = Date.parse(at)
    const phrase = madePhrase(String(m.title ?? m.subject ?? ''), String(m.place ?? 'studio'))
    const sentence = makeSentence(phrase)
    if (!phrase || !sentence) continue
    out.push({ at, ms, phrase, sentence, made: true })
  }
  const madePaintMs = madePaintings.map((m) => Date.parse(String(m.at ?? ''))).filter(Number.isFinite)
  for (const t of state.trace ?? []) {
    if (!t || typeof t.at !== 'string') continue
    const action = String(t.action ?? '')
    if (!isTraceAct(t as never) || TRACE_SIDE.has(action)) continue
    if (action === 'paint' && madePaintMs.some((ms) => Math.abs(ms - Date.parse(t.at ?? '')) <= 120_000)) continue
    const ms = Date.parse(t.at)
    if (!Number.isFinite(ms) || ms > cutoffMs || !sameLocalDay(t.at, dayKey)) continue
    const place = clean(t.place)
    const phrase = tracePhrase(action, place)
    const sentence = makeSentence(phrase)
    if (!phrase || !sentence) continue
    out.push({ at: t.at, ms, phrase, sentence, made: false })
  }
  out.sort((a, b) => a.ms - b.ms || Number(a.made) - Number(b.made))
  return out
}

/**
 * Build the real day page for a time in his day, or null when the day is thin.
 * The cutoff keeps a repaired old page to what had happened by its own time.
 */
export function buildRealDayPage(
  state: PageState,
  cutoffAt: string | Date = new Date(),
  opts: { excludeId?: string } = {},
): RealDayPage | null {
  void opts
  const cutoffMs = typeof cutoffAt === 'string' ? Date.parse(cutoffAt) : cutoffAt.getTime()
  if (!Number.isFinite(cutoffMs)) return null
  const dayKey = localDateKey(new Date(cutoffMs))
  const events = pageEvents(state, dayKey, cutoffMs)
  if (events.length < 3) return null

  // Keep the newest concrete events of that day, in their real time order.
  const unique: DayEvent[] = []
  const seen = new Set<string>()
  for (const e of events) {
    const key = flat(e.sentence)
    if (!key || seen.has(key)) continue
    seen.add(key)
    unique.push(e)
  }
  if (unique.length < 3) return null
  let chosen = unique.slice(-10)
  let sentences = proseSentences(chosen)
  while (sentences.length > 2 && plainWriting(sentences.join(' ')).length > 900) {
    chosen = chosen.slice(1)
    sentences = proseSentences(chosen)
  }
  const text = plainWriting(sentences.join(' '))
  if (sentences.length < 2 || sentences.length > 5) return null
  if (text.length > 900) {
    // never cut a sentence: keep only whole sentences that fit
    const kept: string[] = []
    let len = 0
    for (const sent of sentences) {
      const add = (kept.length ? 1 : 0) + sent.length
      if (len + add > 900) break
      kept.push(sent)
      len += add
    }
    if (kept.length < 2) return null
    return finishPage(state, kept, chosen)
  }
  if (text.split(/\s+/).filter(Boolean).length < 20) return null
  return finishPage(state, sentences, chosen)
}

const finishPage = (state: PageState, sentences: string[], chosen: DayEvent[]): RealDayPage | null => {
  const text = plainWriting(sentences.join(' '))
  const wonders = bareWonderSet(state)
  // The title names a real thing he did that day. Prefer a made thing, then a
  // concrete act that is not only a walk.
  const candidates = [
    ...chosen.filter((e) => e.made).reverse(),
    ...chosen.filter((e) => !e.made && !/^(?:walk|go|head|step)\b/i.test(e.phrase)).reverse(),
    ...chosen.slice().reverse(),
  ]
  let title = ''
  for (const e of candidates) {
    const raw = pageTitleCandidate(e.phrase)
    if (!titleIsRealDayAction(raw, chosen, wonders)) continue
    title = raw
    break
  }
  if (!title) {
    const fallback = pageTitleCandidate(chosen[chosen.length - 1]?.phrase ?? '')
    if (!fallback || !pageTitleGood(fallback) || pageTitleBanned(fallback) || wonders.has(flat(fallback))) return null
    title = fallback.slice(0, 40).trim()
  }
  if (!title || !text || text.split(/\s+/).filter(Boolean).length < 20) return null
  return { text, title, sentences }
}

/** True when a stored page is exactly the real day for its own time. */
export function pageIsRealDay(state: PageState, page: { at?: string; title?: string; text?: string }): boolean {
  const built = buildRealDayPage(state, String(page.at ?? ''))
  if (!built) return false
  return String(page.text ?? '') === built.text && String(page.title ?? '') === built.title
}

/** True when the state has any real trace or made painting for that local day. */
export function dayHasRealRows(state: PageState, at: string | Date): boolean {
  const ms = typeof at === 'string' ? Date.parse(at) : at.getTime()
  if (!Number.isFinite(ms)) return false
  const dayKey = localDateKey(new Date(ms))
  if ((state.trace ?? []).some((t) => t && typeof t.at === 'string' && isTraceAct(t as never) && sameLocalDay(t.at, dayKey))) return true
  return (state.made ?? []).some((m) => m && m.kind === 'painting' && typeof m.at === 'string' && sameLocalDay(m.at, dayKey))
}

/** True when a title is a real action from his day, never a bare wonder or "a page". */
export function pageTitleIsRealDay(state: PageState, title: string, at: string): boolean {
  const built = buildRealDayPage(state, at)
  if (!built) return false
  const wonders = bareWonderSet(state)
  const key = flat(title)
  if (!key || pageTitleBanned(clean(title)) || wonders.has(key) || wonders.has(flat(stripArticle(clean(title))))) return false
  return titleIsRealDayAction(title, pageEvents(state, localDateKey(new Date(at)), Date.parse(at)), wonders)
}

/**
 * Rebuild a refused journal fragment once from his own trace into one whole
 * sentence in his words. Returns '' when the trace cannot give a real line.
 */
export function journalLineFromTrace(
  state: PageState & { journal?: { at?: string; text?: string }[] },
  at: string | Date,
): string {
  const cutoffMs = typeof at === 'string' ? Date.parse(at) : at.getTime()
  if (!Number.isFinite(cutoffMs)) return ''
  const dayKey = localDateKey(new Date(cutoffMs))
  const recent = (state.journal ?? []).slice(-3).map((j) => flat(j?.text))
  const wonderKeys = bareWonderSet(state)
  const phrases: string[] = []
  const trace = state.trace ?? []
  for (let i = trace.length - 1; i >= 0 && phrases.length < 6; i -= 1) {
    const t = trace[i]
    if (!t || typeof t.at !== 'string') continue
    const action = String(t.action ?? '')
    if (!isTraceAct(t as never) || TRACE_SIDE.has(action)) continue
    if (action === 'write' || action === 'page' || action === 'intention' || action === 'wonder') continue
    const ms = Date.parse(t.at)
    if (!Number.isFinite(ms) || ms > cutoffMs || !sameLocalDay(t.at, dayKey)) continue
    const place = clean(t.place)
    const raw = plainActPhrase(action, {}, place)
    const phrase = clean(raw).replace(/[.!?]+$/g, '')
    if (!phrase || GENERIC_PHRASE.test(phrase) || /^look at what is in front of me$/i.test(phrase)) continue
    if (phrases.some((p) => flat(p) === flat(phrase))) continue
    phrases.push(phrase)
  }
  if (!phrases.length) return ''
  const tryLine = (list: string[]): string => {
    const joined = list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`
    const line = plainJournalText(`Today I ${joined}.`)
    if (!line || !/^[A-Z]/.test(line) || !/[.!?]$/.test(line)) return ''
    if (line.split(/\s+/).filter(Boolean).length < 4) return ''
    if (/\b(?:I wonder about|I am curious about|I keep thinking about)\b/i.test(line)) return ''
    const key = flat(line)
    if (wonderKeys.has(key) || recent.includes(key)) return ''
    if (recent.some((r) => r && (r.includes(key) || key.includes(r)))) return ''
    return line
  }
  for (let n = Math.min(3, phrases.length); n >= 1; n -= 1) {
    const line = tryLine(phrases.slice(0, n).reverse())
    if (line) return line
  }
  return ''
}

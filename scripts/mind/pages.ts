import { localDateKey } from './apply'
import { isTraceAct, TRACE_SIDE } from './trace'
import { pageTitleGood, plainActPhrase, plainJournalText } from '../../shared/say'
import { plainWriting } from '../../shared/words'

/**
 * A page is his real day.
 *
 * The words come only from the real trace acts and the made rows of that day,
 * in time order. Each sentence names a real thing he did or saw, in prose:
 * a walk that leads to an act becomes the setting of that act, place and time
 * tails are stripped, and the sentences say what came of the acts. There are
 * no wonder lines, no fragments and no filler. A thin day gives no page at all.
 */

type PageState = {
  trace?: { at?: string; action?: string; place?: string; refused?: boolean; params?: Record<string, unknown> }[]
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
  /** The un-tailed act key, so two paints of the same thing still collapse. */
  key: string
  made: boolean
  action?: string
  place?: string
  setting?: string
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
  'readback',
  'lakeside',
  'porch',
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

const FILLER_PHRASE =
  /\b(?:what is in front of me|what is here|where I am|somewhere real|look closely|look around|read back what I wrote|stand and look|sit and think|what I wrote)\b/i

const BAD_TAIL =
  /\b(?:in the (?:art )?studio|from the right|on the board|at (?:the )?(?:dawn|sunrise|morning|midday|noon|afternoon|late afternoon|evening|dusk|sunset|night|deep night))\b/i

const PLACE_TAILS = [
  'art studio',
  'studio',
  'workbench corner',
  'workbench',
  'garden bed',
  'sandbox',
  'footbridge',
  'pond tree',
  'seat',
  'board',
  'street bench',
  'journaling place',
  'journal',
  'house',
  'porch',
  'fire pit',
  'greenhouse',
  'reeds',
  'park board',
  'parkboard',
  'computer',
  'easel',
  'kitchen',
  'table',
  'desk',
  'bed',
]

/** Strip a place or time tail from one act clause, never the real thing. */
const stripTails = (raw: unknown): string => {
  let s = clean(raw)
  const placeAlt = PLACE_TAILS.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  const placeTail = new RegExp(`\\s+at\\s+the\\s+(?:${placeAlt})\\b.*$`, 'i')
  const inPlaceTail = new RegExp(`\\s+in\\s+the\\s+(?:art\\s+studio|studio|garden(?:\\s+bed)?|greenhouse|sandbox|journaling\\s+place|journal|house|kitchen|yard)\\b.*$`, 'i')
  let prev = ''
  while (s !== prev) {
    prev = s
    s = s
      .replace(/\s+in\s+the\s+(?:art\s+)?studio\b.*$/i, '')
      .replace(/\s+from\s+the\s+right\b.*$/i, '')
      .replace(/\s+on\s+the\s+board\b.*$/i, '')
      .replace(/\s+at\s+(?:the\s+)?(?:dawn|sunrise|morning|midday|noon|afternoon|late afternoon|evening|dusk|sunset|night|deep night)\b.*$/i, '')
      .replace(/\s+in\s+the\s+(?:morning|evening|afternoon|night|day)\b.*$/i, '')
      .replace(placeTail, '')
      .replace(inPlaceTail, '')
      .replace(/[.,;:!?]+$/g, '')
      .trim()
  }
  return s
}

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
  let raw = stripTails(phrase).toLowerCase()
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

/** True for a whole plain sentence about a real act, never filler or a tail. */
const sentenceGood = (raw: string): string => {
  const s = plainWriting(clean(raw))
  if (!s) return ''
  if (!/^[A-Z]/.test(s) || !/[.!?]$/.test(s)) return ''
  if (s.split(/\s+/).filter(Boolean).length < 3) return ''
  if (/[\"\u201c\u201d]/.test(s) || /\?/.test(s)) return ''
  if (/\b(?:I wonder about|I am curious about|I keep thinking about)\b/i.test(s)) return ''
  if (/\b(?:nothing came of it|that was the point)\b/i.test(s)) return ''
  if (FILLER_PHRASE.test(s)) return ''
  if (BAD_TAIL.test(s)) return ''
  if (/\bI walk to\b/i.test(s)) return ''
  if (/\s+(?:and|or|but|the|a|an|to|of|in|on|at|with|for)$/i.test(s.replace(/[.!?]+$/, ''))) return ''
  return s
}

const basicSentence = (raw: string): string => {
  const s = plainWriting(clean(raw))
  if (!/^[A-Z]/.test(s) || !/[.!?]$/.test(s)) return ''
  if (s.split(/\s+/).filter(Boolean).length < 3) return ''
  if (/[\"\u201c\u201d]/.test(s) || /\?/.test(s)) return ''
  return s
}

const makeSentence = (phrase: string): string => {
  const p = clean(phrase).replace(/[.!?]+$/g, '')
  if (!p) return ''
  return sentenceGood(`I ${p}.`)
}

const traceRawPhrase = (action: string, place: string): string => {
  if (!action || FILLER_ACTS.has(action)) return ''
  if (action === 'paint') return 'paint a picture'
  const phrase = plainActPhrase(action, {}, place || '')
  const p = clean(phrase).replace(/[.!?]+$/g, '')
  if (!p || GENERIC_PHRASE.test(p)) return ''
  if (/^look at what is in front of me$/i.test(p)) return ''
  if (/^look closely at what is in front of me$/i.test(p)) return ''
  return p
}

const madeRawPhrase = (title: string): string => {
  const name = sessionWord(title)
  if (!name) return ''
  const base = /^(?:myself|self[- ]?portrait|my own face)$/i.test(name)
    ? 'paint myself'
    : /^(?:me|himself|herself|yourself)$/i.test(name)
      ? `paint ${name}`
      : /^(?:a|an|the|my)\b/i.test(name)
        ? `paint ${name}`
        : `paint the ${name}`
  if (GENERIC_PHRASE.test(base)) return ''
  return base
}

const sameLocalDay = (at: string, dayKey: string): boolean => {
  const ms = Date.parse(at)
  return Number.isFinite(ms) && localDateKey(new Date(ms)) === dayKey
}

const placeNorm = (value: unknown): string => {
  const p = flat(value)
  if (p === 'art studio') return 'studio'
  if (p === 'pondtree') return 'pond tree'
  if (p === 'parkboard') return 'park board'
  if (p === 'streetbench') return 'street bench'
  if (p === 'workbenchcorner') return 'workbench'
  if (p === 'journalingplace') return 'journal'
  return p
}

const samePlace = (a: unknown, b: unknown): boolean => {
  const x = placeNorm(a)
  const y = placeNorm(b)
  return Boolean(x && y && x === y)
}

const placeLabelOf = (place: unknown): string => {
  const key = placeNorm(place)
  const fixed: Record<string, string> = {
    journal: 'the journaling place',
    studio: 'the art studio',
    netcafe: 'the internet cafe',
    parkboard: 'the park board',
    streetbench: 'the street bench',
    firepit: 'the fire pit',
    pondtree: 'the pond tree',
    smalljetty: 'the small jetty',
    workbench: 'the workbench',
  }
  if (fixed[key]) return fixed[key]
  const label = clean(plainActPhrase('walk', { to: clean(place) }, '')).replace(/^walk to\s+/i, '')
  return label || `the ${clean(place) || 'yard'}`
}

const settingForPlace = (place: unknown): string => {
  const key = placeNorm(place)
  const label = placeLabelOf(place)
  if (key === 'studio' || key === 'journal' || key === 'house' || key === 'netcafe') return `In ${label}`
  if (key === 'porch') return `On ${label}`
  return `At ${label}`
}

const removePlaceFromAct = (clause: string, place: unknown): string => {
  let c = clean(clause)
  const key = placeNorm(place)
  const rewrites: Record<string, [RegExp, string][]> = {
    footbridge: [[/\bfootbridge\s+/i, '']],
    board: [[/\s+board\b/i, '']],
    'pond tree': [[/\bpond tree\s*/i, '']],
    reeds: [[/\s+from the reeds\b/i, '']],
    garden: [[/\s+in the garden(?:\s+bed)?\b/i, '']],
    greenhouse: [[/\s+in the greenhouse\b/i, '']],
    workbench: [[/\s+at the workbench(?:\s+corner)?\b/i, '']],
    sandbox: [[/\s+in the sandbox\b/i, '']],
    house: [[/\s+in the house\b/i, '']],
    journal: [[/\s+in the journaling place\b/i, '']],
    studio: [[/\s+in the (?:art )?studio\b/i, '']],
  }
  for (const [re, to] of rewrites[key] ?? []) c = c.replace(re, to)
  return clean(c)
}

export const pageEvents = (state: PageState, dayKey: string, cutoffMs: number): DayEvent[] => {
  const out: DayEvent[] = []
  const madePaintings = (state.made ?? []).filter((m) => {
    if (!m || m.kind !== 'painting' || typeof m.at !== 'string') return false
    const ms = Date.parse(m.at)
    return Number.isFinite(ms) && ms <= cutoffMs && sameLocalDay(m.at, dayKey)
  })
  for (const m of madePaintings) {
    const at = String(m.at ?? '')
    const ms = Date.parse(at)
    const rawTitle = String(m.title ?? m.subject ?? '')
    const rawPhrase = madeRawPhrase(rawTitle)
    const phrase = stripTails(rawPhrase)
    const sentence = makeSentence(phrase)
    if (!phrase || !sentence) continue
    out.push({
      at,
      ms,
      phrase,
      sentence,
      key: flat(rawPhrase) || flat(sentence),
      made: true,
      action: 'paint',
      place: clean(m.place || 'studio'),
    })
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
    const rawPhrase = traceRawPhrase(action, place)
    const phrase = stripTails(rawPhrase)
    const sentence = action === 'walk' ? basicSentence(`I ${phrase}.`) : makeSentence(phrase)
    if (!phrase || !sentence) continue
    // A walk is kept for pairing with the act it leads to, never for its own sentence.
    out.push({ at: t.at, ms, phrase, sentence, key: flat(rawPhrase), made: false, action, place })
  }
  out.sort((a, b) => a.ms - b.ms || Number(a.made) - Number(b.made))
  return out
}

/** Turn a walk into the setting of the act it leads to; drop a lonely walk. */
const mergeWalks = (events: DayEvent[]): DayEvent[] => {
  const out: DayEvent[] = []
  for (let i = 0; i < events.length; i += 1) {
    const e = events[i]!
    const isWalk = e.action === 'walk' || /^walk to\b/i.test(e.phrase)
    if (!isWalk) {
      out.push(e)
      continue
    }
    const next = events[i + 1]
    if (!next || next.action === 'walk' || /^walk to\b/i.test(next.phrase)) continue
    if (!samePlace(e.place, next.place)) continue
    // "write in my journal" already names its place; the walk stays out of prose.
    if (next.action === 'write' && placeNorm(e.place) === 'journal') continue
    const setting = settingForPlace(e.place)
    const actClause = removePlaceFromAct(clean(next.sentence).replace(/^I\s+/i, '').replace(/[.!?]+$/g, ''), e.place)
    const sentence = sentenceGood(`${setting} I ${actClause}.`)
    out.push({
      ...next,
      at: e.at,
      ms: e.ms,
      key: next.key,
      setting,
      sentence: sentence || next.sentence,
    })
    i += 1
  }
  return out
}

const lowerLead = (s: string): string => (s.startsWith('I ') || s === 'I' ? s : s.charAt(0).toLowerCase() + s.slice(1))

type Clause = { setting: string | null; body: string }

const parseClause = (sentence: string): Clause => {
  const line = clean(sentence).replace(/[.!?]+$/g, '')
  const setting = line.match(/^((?:At|In|On)\s+the\s+[^,]+?)\s+I\s+(.+)$/i)
  if (setting) return { setting: setting[1]!, body: setting[2]! }
  const simple = line.match(/^I\s+(.+)$/i)
  if (simple) return { setting: null, body: simple[1]! }
  return { setting: null, body: line }
}

/** Join two real act clauses as prose, sharing a verb or giving each its setting. */
const joinTwo = (a: string, b: string): string => {
  const A = parseClause(a)
  const B = parseClause(b)
  let out = ''
  if (A.setting && B.setting) {
    out = `${A.setting} I ${A.body}, and ${lowerLead(B.setting)} I ${B.body}.`
  } else if (!A.setting && !B.setting) {
    const verbA = A.body.split(/\s+/)[0] ?? ''
    const verbB = B.body.split(/\s+/)[0] ?? ''
    if (verbA && verbA.toLowerCase() === verbB.toLowerCase()) {
      const objA = A.body.slice(verbA.length).trim()
      const objB = B.body.slice(verbB.length).trim()
      if (objA && objB) out = `I ${verbA} ${objA} and ${objB}.`
    }
    if (!out) out = `I ${A.body} and ${B.body}.`
  } else if (A.setting) {
    out = `${A.setting} I ${A.body}, and I ${B.body}.`
  } else {
    out = `I ${A.body}, and ${lowerLead(B.setting!)} I ${B.body}.`
  }
  return sentenceGood(out) || sentenceGood(a) || sentenceGood(b)
}

const openingKey = (sentence: string): string =>
  flat(sentence).split(/\s+/).slice(0, 3).join(' ')

const OPENING_PREFIXES = ['Next, ', 'Then, ', 'After that, ', 'Later, ', 'In turn, ', 'After this, ', 'Soon, ']

/** No two sentences open with the same three words. */
const distinctOpenings = (sentences: string[]): string[] => {
  const used = new Set<string>()
  const out: string[] = []
  for (const sentence of sentences) {
    let pick = sentence
    let key = openingKey(pick)
    if (used.has(key)) {
      for (const prefix of OPENING_PREFIXES) {
        const candidate = prefix + lowerLead(sentence)
        const k = openingKey(candidate)
        if (used.has(k)) continue
        if (!sentenceGood(candidate)) continue
        pick = candidate
        key = k
        break
      }
    }
    used.add(key)
    out.push(pick)
  }
  return out
}

/** One to five whole sentences of prose from the real events, in time order. */
const proseSentences = (events: DayEvent[], opts: { max?: number; min?: number } = {}): string[] => {
  const n = events.length
  if (!n) return []
  const maxCount = opts.max ?? 5
  const minCount = opts.min ?? 2
  const target = Math.min(maxCount, Math.max(minCount, Math.ceil(n / 2)))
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
    if (group.length === 1) {
      const one = sentenceGood(group[0]!.sentence)
      if (one) out.push(one)
      continue
    }
    let sentence = joinTwo(group[0]!.sentence, group[1]!.sentence)
    for (let g = 2; g < group.length; g += 1) {
      const c = sentenceGood(group[g]!.sentence)
      if (c) sentence = joinTwo(sentence, c)
    }
    if (sentence) out.push(sentence)
  }
  return distinctOpenings(out).filter((s) => sentenceGood(s))
}

const finishPage = (state: PageState, sentences: string[], chosen: DayEvent[]): RealDayPage | null => {
  const fixed = distinctOpenings(sentences.filter((s) => sentenceGood(s)))
  const text = plainWriting(fixed.join(' '))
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
  if (!title || !text || text.split(/\s+/).filter(Boolean).length < 8) return null
  return { text, title, sentences: fixed }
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
  // The key uses the untailed act so a paint at dusk is not lost beside a
  // morning paint of the same thing, while two identical paints still merge.
  const unique: DayEvent[] = []
  const seen = new Set<string>()
  for (const e of events) {
    const key = e.key || flat(e.sentence)
    if (!key || seen.has(key)) continue
    seen.add(key)
    unique.push(e)
  }
  if (unique.length < 3) return null
  let chosen = mergeWalks(unique.slice(-10))
  if (chosen.length < 2) return null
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
  if (text.split(/\s+/).filter(Boolean).length < 8) return null
  return finishPage(state, sentences, chosen)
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

const recentJournalEvents = (state: PageState, cutoffMs: number, dayKey: string): DayEvent[] => {
  const all = pageEvents(state, dayKey, cutoffMs)
  const recent = all.filter((e) => e.ms >= cutoffMs - 2 * 60 * 60 * 1000)
  let pool = mergeWalks(recent)
  if (!pool.length) pool = mergeWalks(all)
  const latest = new Map<string, DayEvent>()
  for (const e of pool) latest.set(flat(e.sentence), e)
  return [...latest.values()].sort((a, b) => a.ms - b.ms).slice(-4)
}

const lineLooksBad = (text: string): boolean => {
  const line = clean(text)
  if (!line) return true
  if (FILLER_PHRASE.test(line)) return true
  if (/\bI walk to\b|\bwalk to the\b/i.test(line)) return true
  if (/\b(?:water band edge|flat watercolou?r wash)\b/i.test(line)) return true
  if (BAD_TAIL.test(line)) return true
  if (/^(?:Today|In the (?:morning|midday|afternoon|evening|night)(?:\s+work)?)\s+I\b/i.test(line)) return true
  if (/,\s*then\b/i.test(line)) return true
  if (/\b(?:did what I could|kept to my day in the yard|Today I worked on this)\b/i.test(line)) return true
  const sentences = line.split(/(?<=[.!?])\s+/).filter(Boolean)
  const seen = new Set<string>()
  for (const s of sentences) {
    const k = openingKey(s)
    if (!k || seen.has(k)) return true
    seen.add(k)
  }
  return false
}

/** True when a stored journal line still has the old log, filler or tail fault. */
export function journalLineNeedsProseFix(text: unknown): boolean {
  return lineLooksBad(clean(text))
}

const journalLineFromEvents = (state: PageState, events: DayEvent[], cutoffMs: number, ignoreRecent = false): string => {
  if (!events.length) return ''
  const sentences = proseSentences(events, { max: 2, min: 1 })
  if (!sentences.length) return ''
  const line = plainJournalText(sentences.join(' '))
  if (!line || !/^[A-Z]/.test(line) || !/[.!?]$/.test(line)) return ''
  if (line.split(/\s+/).filter(Boolean).length < 4) return ''
  if (FILLER_PHRASE.test(line) || BAD_TAIL.test(line) || /\bI walk to\b/i.test(line)) return ''
  if (lineLooksBad(line)) return ''
  const wonders = bareWonderSet(state)
  const key = flat(line)
  if (wonders.has(key)) return ''
  const recent = (state as PageState & { journal?: { at?: string; text?: string }[] }).journal ?? []
  const recentKeys = ignoreRecent
    ? []
    : recent
        .filter((j) => {
          const ms = Date.parse(String(j?.at ?? ''))
          return !Number.isFinite(ms) || ms < cutoffMs
        })
        .slice(-3)
        .map((j) => flat(j?.text))
  if (recentKeys.includes(key)) return ''
  if (recentKeys.some((r) => r && (r.includes(key) || key.includes(r)))) return ''
  return line
}

/**
 * Rebuild a refused journal fragment once from his own trace into a short
 * whole prose line about his real acts. Returns '' when the trace cannot give
 * a real line.
 */
export function journalLineFromTrace(
  state: PageState & { journal?: { at?: string; text?: string }[] },
  at: string | Date,
  opts: { ignoreRecent?: boolean } = {},
): string {
  const cutoffMs = typeof at === 'string' ? Date.parse(at) : at.getTime()
  if (!Number.isFinite(cutoffMs)) return ''
  const dayKey = localDateKey(new Date(cutoffMs))
  const events = recentJournalEvents(state, cutoffMs, dayKey)
  const built = journalLineFromEvents(state, events, cutoffMs, opts.ignoreRecent === true)
  if (built) return built
  // A recent block of only walks and looking has no outcome yet: widen to the
  // day's newest concrete acts before giving up.
  const all = pageEvents(state, dayKey, cutoffMs)
  const widened = mergeWalks(all)
  const latest = new Map<string, DayEvent>()
  for (const e of widened) latest.set(flat(e.sentence), e)
  const chosen = [...latest.values()].sort((a, b) => a.ms - b.ms).slice(-4)
  return journalLineFromEvents(state, chosen, cutoffMs, opts.ignoreRecent === true)
}

/**
 * Build one short journal line from a list of real acts (decisions or trace).
 * It follows the same prose rules as a page: settings for walks, no tails, no
 * filler, and whole sentences that say what came of the acts.
 */
export function journalLineFromActs(
  acts: { at?: string; action?: string; place?: string; params?: Record<string, unknown> }[],
  opts: { wonders?: { what?: string; text?: string }[] } = {},
): string {
  const events: DayEvent[] = []
  for (const act of acts) {
    const action = clean(act.action).toLowerCase()
    if (!action || FILLER_ACTS.has(action)) continue
    const place = clean(act.place)
    const rawPhrase = clean(plainActPhrase(action, act.params ?? {}, place)).replace(/[.!?]+$/g, '')
    const phrase = stripTails(rawPhrase)
    const sentence = action === 'walk' ? basicSentence(`I ${phrase}.`) : makeSentence(phrase)
    if (!phrase || !sentence) continue
    if (GENERIC_PHRASE.test(phrase)) continue
    const ms = Date.parse(String(act.at ?? ''))
    events.push({
      at: String(act.at ?? ''),
      ms: Number.isFinite(ms) ? ms : events.length,
      phrase,
      sentence,
      key: flat(rawPhrase) || flat(sentence),
      made: action === 'paint',
      action,
      place,
    })
  }
  events.sort((a, b) => a.ms - b.ms)
  const merged = mergeWalks(events)
  const latest = new Map<string, DayEvent>()
  for (const e of merged) latest.set(flat(e.sentence), e)
  const chosen = [...latest.values()].sort((a, b) => a.ms - b.ms).slice(-4)
  return journalLineFromEvents({ wonders: opts.wonders ?? [] }, chosen, Number.POSITIVE_INFINITY)
}

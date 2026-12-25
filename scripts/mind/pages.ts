import { localDateKey } from './apply'
import { isTraceAct, TRACE_SIDE } from './trace'
import { pageTitleGood, plainActPhrase, plainJournalText } from '../../shared/say'
import { plainWriting } from '../../shared/words'
import { paintColourName } from '../../shared/painting'
import { normalizeSaySentence } from '../../shared/recent-say'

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
  made?: {
    at?: string
    kind?: string
    title?: string
    subject?: string
    subjectKey?: string
    place?: string
    day?: number
    source?: { words?: string; seeing?: string; look?: string; why?: string; at?: string }
    drawing?: { title?: string; shapes?: { color?: string }[]; composition?: { colors?: string[] } }
  }[]
  wonders?: { what?: string; text?: string }[]
  day?: number
  localDate?: string
  sandbox?: { work?: { at?: string; act?: string; note?: string }[]; barrow?: { loaded?: boolean; pushes?: number } }
  world?: { keepsakes?: unknown; sandbox?: unknown }
  statue?: { log?: { at?: string }[]; scrapes?: number }
  board?: { at?: string; text?: string }[]
  parkboard?: { text?: string } | null
}

type PaintingFacts = {
  title: string
  subject: string
  count: number
  colours: string[]
  top: string
  ground: string
  seeing: string
  /** true when this is a sky painting: blue sky and clouds, never iron or wall words */
  sky: boolean
  /** true when the sky also carries small pale stars beside its clouds */
  stars: boolean
}

type DayEvent = {
  at: string
  ms: number
  phrase: string
  sentence: string
  /** The real outcome of the act, in a clause that follows the act phrase. */
  outcome?: string
  /** The name of the outcome frame used, so no frame repeats in one entry. */
  outcomeFrame?: string
  /** Facts held by a made painting row, or null when the row lacks them. */
  paintFacts?: PaintingFacts | null
  /** The entry cutoff, so frame choice varies between entries. */
  entrySeed?: number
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

// Daily sandbox labour and desk writing are real acts, but a page has room for
// only a few sentences. Keep the made and marked acts when there is a choice;
// a thin day may still fall back to these.
const ROUTINE_PAGE_ACTS = new Set(['write', 'bucket', 'pilesand', 'pushbarrow'])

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

const capFirst = (value: string): string => (value ? value.charAt(0).toUpperCase() + value.slice(1) : value)

const seeingClauseOf = (raw: unknown): string => {
  const text = clean(raw)
  const m = text.match(/\bas\s+([^.!?]+?)(?:[.!?]|$)/i)
  if (!m) return ''
  const clause = clean(m[1]).replace(/\ba ([aeiou])/gi, 'an $1')
  if (!clause || clause.split(/\s+/).length < 2 || /["\u201c\u201d?]/.test(clause)) return ''
  return clause
}

/** Facts the made row really holds for a painting outcome, or null. */
const paintingFactsOf = (m: NonNullable<PageState['made']>[number]): PaintingFacts | null => {
  const drawing = m.drawing
  const shapes = Array.isArray(drawing?.shapes) ? drawing.shapes : []
  if (!shapes.length) return null
  const colours: string[] = []
  for (const shape of shapes) {
    const name = paintColourName(shape?.color)
    if (name && !colours.includes(name)) colours.push(name)
  }
  if (!colours.length) return null
  const comp = Array.isArray(drawing?.composition?.colors) ? drawing.composition.colors : []
  const top = paintColourName(comp[0])
  const ground = paintColourName(comp[1])
  if (!top || !ground) return null
  const subject = clean(m.subject || m.subjectKey)
  const title = clean(m.title || subject)
  if (!subject || !title) return null
  const shaped = shapes as unknown as { k?: string; color?: string; outline?: boolean; w?: number; h?: number }[]
  const sky = shaped.some((s) => s?.k === 'cloud') || shaped.some((s) => s?.k === 'rect' && s?.color === 'sky' && s?.outline === false && Number(s?.w ?? 0) >= 0.9 && Number(s?.h ?? 0) >= 0.9)
  const stars = sky && shaped.some((s) => s?.k === 'circ' && s?.outline === false && Number(s?.w ?? 1) <= 0.05 && Number(s?.h ?? 1) <= 0.05)
  return { title, subject, count: shapes.length, colours, top, ground, seeing: seeingClauseOf(m.source?.seeing), sky, stars }
}

/** Outcome frames. Each uses only the top and ground colours of the row. */
const OUTCOME_FRAMES: { name: string; needsSeeing?: boolean; text: (f: PaintingFacts) => string }[] = [
  { name: 'top-above-ground-below', text: (f) => `, ${f.top} above and ${f.ground} below` },
  { name: 'top-across-ground-along', text: (f) => ` with ${f.top} across the top and ${f.ground} along the ground` },
  { name: 'top-over-ground', text: (f) => `, ${f.top} over ${f.ground}` },
  { name: 'in-top-and-ground', text: (f) => ` in ${f.top} and ${f.ground}` },
  { name: 'top-and-ground', text: (f) => `, ${f.top} and ${f.ground}` },
  { name: 'with-top-above-ground-below', text: (f) => ` with ${f.top} above and ${f.ground} below` },
  { name: 'ground-below-top-above', text: (f) => `, ${f.ground} below and ${f.top} above` },
  { name: 'with-top-and-ground', text: (f) => ` with ${f.top} and ${f.ground}` },
  { name: 'top-ground-at-ends', text: (f) => `, ${f.top} at the top and ${f.ground} at the ground` },
  { name: 'top-above-in-ground', text: (f) => ` in ${f.top} above ${f.ground}` },
  { name: 'with-top-over-ground', text: (f) => ` with ${f.top} over ${f.ground}` },
  { name: 'top-high-ground-low', text: (f) => `, ${f.top} up high and ${f.ground} down low` },
  { name: 'ground-along-top-across', text: (f) => ` with ${f.ground} along the ground and ${f.top} across the top` },
  { name: 'top-against-ground', text: (f) => `, ${f.top} against ${f.ground}` },
]

const frameStartIndex = (f: PaintingFacts, seedExtra = ''): number => {
  const seed = `${f.title}|${f.subject}|${f.count}|${f.colours.join(',')}|${f.top}|${f.ground}`
  let h = 2166136261
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  const entry = Number(seedExtra) || 0
  const offset = Math.floor(entry / 3600000)
  return (((h >>> 0) % OUTCOME_FRAMES.length) + offset) % OUTCOME_FRAMES.length
}

/** True when a painting sentence names more than two colours or uses a data dump word. */
const OUTCOME_COLOURS = ['pale wall', 'brown wood', 'dark grey', 'iron grey', 'warm gold', 'leaf green', 'deep red', 'sky blue', 'sea blue', 'soft white'] as const
export const outcomeSentenceFault = (sentence: string): string => {
  const s = clean(sentence)
  if (!/^I paint\b/i.test(s)) return ''
  const found = new Set<string>()
  for (const name of OUTCOME_COLOURS) if (new RegExp(`\\b${name}\\b`, 'i').test(s)) found.add(name)
  if (found.size > 2) return 'picture outcome names more than two colours'
  if (/\b(?:use|uses|used|using)\b/i.test(s)) return 'picture outcome uses use'
  if (/\bholds?\s+\d+\s+shapes\b/i.test(s) || /\b\d+\s+shapes\b/i.test(s) || /\bshapes?\b/i.test(s)) return 'picture outcome holds shapes'
  return ''
}

/** Plain words for a sky page: it names the sky and its clouds, and stars only when drawn. */
export const skyOutcomeClause = (stars: boolean): string =>
  stars ? ' with a blue sky, white clouds and small pale stars' : ' with a blue sky and white clouds'

/** Pick one frame for a painting event, or null when it cannot be said cleanly. */
const outcomeForPaintingEvent = (event: DayEvent): { outcome: string; frame: string } | null => {
  const facts = event.paintFacts
  if (!facts) return null
  // The sky's own plain words: it names the blue sky and its clouds, and never
  // says iron or wall just because the old composition colours did.
  if (facts.sky) {
    const outcome = skyOutcomeClause(facts.stars)
    const sentence = renderActSentence(event.phrase, outcome, event.setting)
    if (sentence && !placeRepeatFault(sentence)) return { outcome, frame: facts.stars ? 'sky-clouds-stars' : 'sky-clouds' }
  }
  const start = frameStartIndex(facts, String(event.entrySeed ?? ''))
  for (let i = 0; i < OUTCOME_FRAMES.length; i += 1) {
    const frame = OUTCOME_FRAMES[(start + i) % OUTCOME_FRAMES.length]!
    if (frame.needsSeeing && !facts.seeing) continue
    const outcome = frame.text(facts)
    const sentence = renderActSentence(event.phrase, outcome, event.setting)
    if (!sentence || placeRepeatFault(sentence)) continue
    return { outcome, frame: frame.name }
  }
  return null
}

/**
 * A trace row holds only the action and place. It holds no result, so no
 * outcome clause may be added for a trace act. Plain is honest.
 */
const outcomeForAction = (_state: PageState | null, _action: string, _place: string, _at: string): string => ''

const attachOutcome = (body: string, outcome?: string): string => {
  const b = clean(body).replace(/[.!?]+$/g, '')
  const o = clean(outcome).replace(/[.!?]+$/g, '')
  if (!o) return `I ${b}.`
  return o.startsWith(',') ? `I ${b}${o}.` : `I ${b} ${o}.`
}

const renderActSentence = (phrase: string, outcome?: string, setting?: string): string => {
  const body = clean(phrase).replace(/[.!?]+$/g, '')
  if (!body) return ''
  const plainText = attachOutcome(body, outcome)
  if (setting) {
    const withSetting = sentenceGood(`${setting} ${plainText}`)
    if (withSetting) return withSetting
  }
  return sentenceGood(plainText)
}

/** The place phrases that may appear only once in a page or journal line. */
const PLACE_PHRASES: { key: string; re: RegExp }[] = [
  { key: 'sandbox', re: /\bthe sandbox\b/gi },
  { key: 'footbridge', re: /\bthe footbridge\b/gi },
  { key: 'pondtree', re: /\bthe pond tree\b/gi },
  { key: 'board', re: /\bthe (?:notice )?board\b/gi },
  { key: 'workbench', re: /\bthe workbench\b/gi },
  { key: 'reeds', re: /\bthe reeds\b/gi },
  { key: 'studio', re: /\bthe (?:art )?studio\b/gi },
  { key: 'journal', re: /\bthe journaling place\b/gi },
  { key: 'garden', re: /\bthe garden(?:\s+bed)?\b/gi },
  { key: 'greenhouse', re: /\bthe greenhouse\b/gi },
  { key: 'house', re: /\bthe house\b/gi },
  { key: 'porch', re: /\bthe porch\b/gi },
  { key: 'firepit', re: /\bthe fire pit\b/gi },
  { key: 'jetty', re: /\bthe (?:small )?jetty\b/gi },
  { key: 'streetbench', re: /\bthe street bench\b/gi },
  { key: 'parkboard', re: /\bthe park (?:notice )?board\b/gi },
]

const placeOccurrences = (text: string, re: RegExp): number => (clean(text).match(re) ?? []).length

/** True when a place phrase appears more than once anywhere in the text. */
const placeRepeatFault = (text: string): string => {
  for (const p of PLACE_PHRASES) {
    if (placeOccurrences(text, p.re) > 1) return `place phrase repeated: ${p.key}`
  }
  return ''
}

/** Strip or drop a repeated place so no place phrase appears twice in one page or line. */
const uniquePlaceSentences = (sentences: string[]): string[] => {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of sentences) {
    let sentence = sentenceGood(raw)
    if (!sentence) continue
    for (const p of PLACE_PHRASES) {
      let n = placeOccurrences(sentence, p.re)
      if (!n) continue
      if (seen.has(p.key)) {
        // Remove a leading setting ("At the sandbox I ...") and any place tail.
        sentence = clean(
          sentence
            .replace(/^(?:At|In|On)\s+the\s+[^,]{1,30}?\s+(?=I\b)/i, '')
            .replace(/\s+(?:in|at|on|from)\s+the\s+(?:sandbox|footbridge|pond tree|notice board|board|workbench|reeds|art studio|studio|journaling place|garden|greenhouse|house|porch|fire pit|small jetty|jetty|street bench|park board)\b/gi, ''),
        )
        n = placeOccurrences(sentence, p.re)
      }
      if (n > 1) {
        // Remove any second place tail inside the same sentence.
        sentence = clean(
          sentence.replace(/\s+(?:in|at|on|from)\s+the\s+(?:sandbox|footbridge|pond tree|reeds|workbench|board|notice board|garden|greenhouse|house|porch|fire pit|small jetty|jetty|street bench|park board|art studio|studio|journaling place)\b/gi, ''),
        )
        n = placeOccurrences(sentence, p.re)
      }
      if (n) seen.add(p.key)
    }
    if (!sentenceGood(sentence)) continue
    if (placeRepeatFault(sentence)) continue
    out.push(sentence)
  }
  return out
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
    const sentence = renderActSentence(phrase, '')
    if (!phrase || !sentence) continue
    out.push({
      at,
      ms,
      phrase,
      sentence,
      outcome: '',
      paintFacts: paintingFactsOf(m),
      entrySeed: cutoffMs,
      key: flat(rawPhrase) || flat(sentence),
      made: true,
      action: 'paint',
      place: clean(m.place || 'studio'),
    })
  }
  const madePaintMs = madePaintings.map((m) => Date.parse(String(m.at ?? ''))).filter(Number.isFinite)
  for (const t of state.trace ?? []) {
    if (!t || typeof t.at !== 'string' || t.refused === true) continue
    const action = String(t.action ?? '')
    if (!isTraceAct(t as never) || TRACE_SIDE.has(action)) continue
    if (action === 'paint' && madePaintMs.some((ms) => Math.abs(ms - Date.parse(t.at ?? '')) <= 120_000)) continue
    const ms = Date.parse(t.at)
    if (!Number.isFinite(ms) || ms > cutoffMs || !sameLocalDay(t.at, dayKey)) continue
    const place = clean(t.place)
    const rawPhrase = traceRawPhrase(action, place)
    const phrase = stripTails(rawPhrase)
    const outcome = outcomeForAction(state, action, place, t.at)
    const sentence = action === 'walk' ? basicSentence(`I ${phrase}.`) : renderActSentence(phrase, outcome)
    if (!phrase || !sentence) continue
    // A walk is kept for pairing with the act it leads to, never for its own sentence.
    out.push({ at: t.at, ms, phrase, sentence, outcome, entrySeed: cutoffMs, key: flat(rawPhrase), made: false, action, place })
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
    const body = clean(removePlaceFromAct(next.phrase, e.place))
    const sentence = renderActSentence(body || next.phrase, next.outcome, setting)
    out.push({
      ...next,
      at: e.at,
      ms: e.ms,
      key: next.key,
      phrase: body || next.phrase,
      setting,
      sentence: sentence || next.sentence,
    })
    i += 1
  }
  return out
}

const openingKey = (sentence: string): string =>
  flat(sentence).split(/\s+/).slice(0, 3).join(' ')

/** Move the outcome in front of the act, a natural second opening with no glue word. */
const outcomeFirst = (sentence: string, used: Set<string>): string => {
  const paint = sentence.match(/^I (.+?) and it comes out as (.+)\.$/)
  if (paint) {
    const candidate = sentenceGood(`${capFirst(clean(paint[2]!))} comes out when I ${paint[1]}.`)
    if (candidate && !used.has(openingKey(candidate))) return candidate
  }
  return ''
}

/** No two sentences open with the same three words, and no temporal glue. */
const distinctOpenings = (sentences: string[]): string[] => {
  const used = new Set<string>()
  const out: string[] = []
  for (const sentence of sentences) {
    let pick = sentenceGood(sentence)
    if (!pick) continue
    let key = openingKey(pick)
    if (used.has(key)) {
      const flipped = outcomeFirst(pick, used)
      if (flipped) {
        pick = flipped
        key = openingKey(pick)
      }
    }
    used.add(key)
    out.push(pick)
  }
  return out
}

const uniqueActPlaceEvents = (events: DayEvent[]): DayEvent[] => {
  const seen = new Set<string>()
  const out: DayEvent[] = []
  for (const e of events) {
    if (!e.action || e.action === 'paint') {
      out.push(e)
      continue
    }
    const key = `${e.action}|${placeNorm(e.place ?? '')}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(e)
  }
  return out
}

/** One to five whole sentences, one real event per sentence, in time order. */
const proseSentences = (events: DayEvent[], opts: { max?: number; min?: number } = {}): string[] => {
  if (!events.length) return []
  const maxCount = opts.max ?? 5
  const picked = uniqueActPlaceEvents(events.slice(-maxCount))
  const paintings = picked.filter((e) => e.made && e.action === 'paint')
  let outcomeEvent: DayEvent | null = null
  let outcomeText = ''
  // Every painting in one entry must have its row facts before any of them can
  // state an outcome. At most one painting sentence states the outcome.
  if (paintings.length && paintings.every((e) => e.paintFacts)) {
    for (let i = paintings.length - 1; i >= 0; i -= 1) {
      const chosen = paintings[i]!
      const got = outcomeForPaintingEvent(chosen)
      if (got) {
        outcomeEvent = chosen
        outcomeText = got.outcome
        chosen.outcomeFrame = got.frame
        break
      }
    }
  }
  let out = picked.map((e) => {
    if (e === outcomeEvent && outcomeText) return renderActSentence(e.phrase, outcomeText, e.setting)
    return e.sentence
  }).map((s) => sentenceGood(s)).filter(Boolean)
  out = uniquePlaceSentences(out)
  out = distinctOpenings(out)
  const seenSentence = new Set<string>()
  out = out.filter((s) => {
    const key = normalizeSaySentence(s)
    if (!key || seenSentence.has(key)) return false
    seenSentence.add(key)
    return true
  })
  return out.filter((s) => sentenceGood(s))
}

const finishPage = (state: PageState, sentences: string[], chosen: DayEvent[]): RealDayPage | null => {
  const seenSentence = new Set<string>()
  const fixed = distinctOpenings(sentences.filter((s) => sentenceGood(s))).filter((s) => {
    const key = normalizeSaySentence(s)
    if (!key || seenSentence.has(key)) return false
    seenSentence.add(key)
    return true
  })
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

  // Keep the newest real act for each untailed key, with all walks still
  // present so a walk can become the setting of the act it leads to.
  const latestByKey = new Map<string, DayEvent>()
  for (const e of events) {
    if (e.action === 'walk') continue
    const key = e.key || flat(e.sentence)
    if (!key) continue
    latestByKey.set(key, e)
  }
  const concrete = [...latestByKey.values()]
  const walks = events.filter((e) => e.action === 'walk')
  const allWalked = [...concrete, ...walks].sort((a, b) => a.ms - b.ms)
  const withSettings = mergeWalks(allWalked)
  // Pages show the made and marked acts first; daily sandbox labour and desk
  // writing are kept when there is not enough else to fill two sentences.
  let pool = withSettings.filter((e) => !ROUTINE_PAGE_ACTS.has(e.action ?? ''))
  if (pool.length < 2) pool = withSettings
  let chosen = pool.slice(-5)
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

const pickJournalPool = (state: PageState, dayKey: string, cutoffMs: number, all: boolean): DayEvent[] => {
  const events = pageEvents(state, dayKey, cutoffMs).filter((e) => e.action !== 'write')
  const recent = all ? events : events.filter((e) => e.ms >= cutoffMs - 2 * 60 * 60 * 1000)
  const merged = mergeWalks(recent.length ? recent : events).sort((a, b) => a.ms - b.ms)
  if (!merged.length) return []
  const nonRoutine = merged.filter((e) => !ROUTINE_PAGE_ACTS.has(e.action ?? ''))
  if (!nonRoutine.length) return merged
  const latestNon = nonRoutine[nonRoutine.length - 1]!
  const latestAny = merged[merged.length - 1]!
  const picks = latestAny !== latestNon ? [latestNon, latestAny] : [latestNon]
  const picksAt = picks.map((e) => e.ms)
  const earliestPick = picksAt.length ? Math.min(...picksAt) : Number.POSITIVE_INFINITY
  const earlier = merged.filter((e) => e !== latestNon && e !== latestAny && e.ms < earliestPick).slice(-2)
  return [...earlier, ...picks].sort((a, b) => a.ms - b.ms)
}

const recentJournalEvents = (state: PageState, cutoffMs: number, dayKey: string): DayEvent[] => {
  const pool = pickJournalPool(state, dayKey, cutoffMs, false)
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
  if (/\bI\b[^.]*,\s*(?:I\s+)?(?:walk|stand|look|sit|push|paint|write|read|plant|pick|tidy|scrape|mend|weave|whittle|pile|smooth|touch|examine|answer|ponder|wonder|rest|think|carry|water|weed|rake|dig|stack|build|sculpt)\b/i.test(line))
    return true
  if (forbiddenOutcomeFault(line)) return true
  if (placeRepeatFault(line)) return true
  const sentences = line.split(/(?<=[.!?])\s+/).filter(Boolean)
  for (const s of sentences) {
    if (outcomeSentenceFault(s)) return true
  }
  const seen = new Set<string>()
  for (const s of sentences) {
    if (/^(?:Next|Then|After that|Finally|Later|After this|Soon|In turn),/i.test(s)) return true
    const k = openingKey(s)
    if (!k || (seen.has(k) && !/^I paint\b/i.test(s))) return true
    seen.add(k)
  }
  return false
}

/**
 * Old outcome wording that no row holds. It must not come back in a page or
 * journal line. Plain sentences are fine; these clauses are invented.
 */
const FORBIDDEN_OUTCOME =
  /\b(?:that now exists|so it holds|sits on the shelf|rings spread|lines I pinned|marks stay|line stays|comes up full|tips onto the mound|new mound|mound stands higher|load and the mound|load moves with it|seed is in the garden bed|comes off in my hand|soil turns dark|stands steady|notice is still pinned|hangs straight|stone sits on the cairn|mark hangs straight|leaf boat floats|fire catches|skips across the water|path is clear|planks are clear|stone ring is clean|yard is tidy|picture now exists|comes out as a barrow of sand|barrow of sand comes out|comes out (?:as|when))\b/i

/** True when a line still carries an invented outcome clause from the old prose. */
const forbiddenOutcomeFault = (text: unknown): boolean => FORBIDDEN_OUTCOME.test(clean(text))

/** True when a line still carries an old invented outcome clause that tidy must repair. */
export function journalLineNeedsOutcomeFix(text: unknown): boolean {
  return forbiddenOutcomeFault(text)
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
  const widened = pickJournalPool(state, dayKey, cutoffMs, true)
  const latest = new Map<string, DayEvent>()
  for (const e of widened) latest.set(flat(e.sentence), e)
  const chosen = [...latest.values()].sort((a, b) => a.ms - b.ms).slice(-4)
  const builtWide = journalLineFromEvents(state, chosen, cutoffMs, opts.ignoreRecent === true)
  if (builtWide) return builtWide
  // A journal line written just after midnight belongs to the day that just
  // ended: allow the previous local day's real acts in the short window.
  const prevKey = localDateKey(new Date(cutoffMs - 6 * 3600 * 1000))
  if (prevKey !== dayKey) {
    const prevEvents = recentJournalEvents(state, cutoffMs, prevKey)
    const prevBuilt = journalLineFromEvents(state, prevEvents, cutoffMs, opts.ignoreRecent === true)
    if (prevBuilt) return prevBuilt
    const prevWide = pickJournalPool(state, prevKey, cutoffMs, true)
    const prevLatest = new Map<string, DayEvent>()
    for (const e of prevWide) prevLatest.set(flat(e.sentence), e)
    const prevChosen = [...prevLatest.values()].sort((a, b) => a.ms - b.ms).slice(-4)
    const prevBuiltWide = journalLineFromEvents(state, prevChosen, cutoffMs, opts.ignoreRecent === true)
    if (prevBuiltWide) return prevBuiltWide
  }
  return ''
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
    const outcome = outcomeForAction(null, action, place, String(act.at ?? ''))
    const sentence = action === 'walk' ? basicSentence(`I ${phrase}.`) : renderActSentence(phrase, outcome)
    if (!phrase || !sentence) continue
    if (GENERIC_PHRASE.test(phrase)) continue
    const ms = Date.parse(String(act.at ?? ''))
    events.push({
      at: String(act.at ?? ''),
      ms: Number.isFinite(ms) ? ms : events.length,
      phrase,
      sentence,
      outcome,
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

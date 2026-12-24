import type { CreatureState } from './types'
import { tidySubject } from './painting'
import { choreDoneTwiceToday } from './dayacts'
import { plainWriting } from './words'
import { recentSayUsed, rememberRecentSay } from './recent-say'
import { repairOwnBodyOwnership } from './voice'
import { isWorthwhileQuestion } from './thought-topics'

/**
 * One thing he is wondering about, with a real end.
 *
 * Corbin's words: wondering should lead to a try, not another question. A
 * wondering is opened with a real thing and a real place, the next real act
 * there is the try, and the try closes it with what changed. A wondering left
 * alone is let go after a set time, and only a small number can be open at once.
 */
export type WonderStatus = 'open' | 'tried' | 'letgo'

export type WonderRecord = {
  id?: string
  at: string
  what: string
  text?: string
  /** one plain question about it in his own words, ending with ? */
  question?: string
  /** the real thing from his last day that started the question */
  fromDay?: string
  /** where the thing really is, and where he will try */
  place?: string
  /** when he walked to the wonder's own place after it opened */
  walkedAt?: string
  /** when the loop really looked for a fitting try at the wonder's own place */
  lookedAt?: string
  lookedPlace?: string
  status?: WonderStatus
  triedAt?: string
  triedAction?: string
  /** what the try found or changed, in his own words */
  found?: string
  /** the thought he keeps after the try */
  thought?: string
  closedAt?: string
  closedWhy?: string
}

export const WONDER_MAX_OPEN = 2
export const WONDER_LETGO_MS = 30 * 60_000
/** A wonder about one thing rests this long after it opens or closes. */
export const WONDER_REPEAT_MS = 24 * 60 * 60_000

/** The normalized thing a wonder names, so "The house." and "the house" match. */
export function wonderKey(raw: string): string {
  const words = String(raw ?? '')
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:the|a|an)\s+/, '')
    .split(' ')
    .filter(Boolean)
  if (words.length) {
    const last = words[words.length - 1]
    if (last.length > 3 && /[^s]s$/.test(last) && !/ss$/.test(last)) words[words.length - 1] = last.slice(0, -1)
  }
  return words.join(' ').trim()
}

const WONDER_STOP = new Set([
  'the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'with', 'for', 'from', 'into', 'by', 'and', 'or', 'but', 'that', 'this', 'it', 'its',
  'what', 'why', 'how', 'where', 'when', 'who', 'which', 'would', 'could', 'should', 'do', 'does', 'did', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'has', 'have', 'had', 'as', 'about', 'from', 'would', 'might', 'may', 'must',
])

const WONDER_VERB_TAIL = new Set([
  'know', 'knows', 'knew', 'think', 'thinks', 'thought', 'feel', 'feels', 'felt', 'want', 'wants', 'need', 'needs',
  'grow', 'grows', 'grew', 'live', 'lives', 'lived', 'happen', 'happens', 'happened', 'do', 'does', 'did', 'is', 'are',
  'was', 'were', 'be', 'been', 'has', 'have', 'had', 'make', 'makes', 'made', 'go', 'goes', 'went', 'see', 'sees', 'saw',
  'look', 'looks', 'looked', 'say', 'says', 'said', 'become', 'becomes', 'became', 'stay', 'stays', 'stayed',
])

/** Auxiliary and doing words that must never sit in a wonder name. */
const WONDER_AUX = new Set([
  'do', 'does', 'did', 'would', 'could', 'should', 'can', 'will', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'has', 'have', 'had', 'might', 'may', 'must',
])

const WONDER_VERB_WORDS = new Set([
  'write', 'writes', 'wrote', 'written',
  'go', 'goes', 'went', 'gone',
  'know', 'knows', 'knew', 'known',
  'need', 'needs',
  'pin', 'pins', 'pinned',
  'read', 'reads',
  'make', 'makes', 'made',
  'say', 'says', 'said',
  'see', 'sees', 'saw', 'seen',
  'watch', 'watches', 'watched',
  'look', 'looks', 'looked',
  'sit', 'sits', 'sat',
  'stand', 'stands', 'stood',
  'walk', 'walks', 'walked',
  'do', 'does', 'did', 'done',
  'be', 'is', 'are', 'was', 'were', 'been', 'being',
  'have', 'has', 'had',
  'might', 'should', 'would', 'could',
  'think', 'thinks', 'thought',
  'feel', 'feels', 'felt',
  'want', 'wants',
  'grow', 'grows', 'grew', 'grown',
  'live', 'lives', 'lived',
  'happen', 'happens', 'happened',
  'stay', 'stays', 'stayed',
  'become', 'becomes', 'became',
  'keep', 'keeps', 'kept',
  'help', 'helps', 'helped',
  'settle', 'settles', 'settled',
  'hold', 'holds', 'held',
  'turn', 'turns', 'turned',
  'flash', 'flashes', 'flashed',
  'pull', 'pulls', 'pulled',
  'seem', 'seems', 'seemed',
  'show', 'shows', 'showed', 'shown',
  'tell', 'tells', 'told',
  'ask', 'asks', 'asked',
  'use', 'uses', 'used',
  'find', 'finds', 'found',
  'wait', 'waits', 'waited', 'float', 'floats', 'floated', 'fade', 'fades', 'faded',
  'move', 'moves', 'moved', 'ring', 'rings', 'ringed', 'go', 'goes', 'went',
])

/** Real nouns ending in -ing or -ed that are allowed in a wonder name. */
const WONDER_ING_ED_NOUNS = new Set([
  'seed', 'seeds', 'reed', 'reeds', 'bed', 'beds', 'shed', 'sheds', 'weed', 'weeds', 'feed', 'speed',
  'red', 'hundred', 'hundreds', 'ring', 'rings', 'wing', 'wings', 'king', 'kings', 'string', 'strings',
  'spring', 'springs', 'swing', 'swings', 'thing', 'things', 'morning', 'mornings', 'evening', 'evenings',
  'painting', 'paintings', 'drawing', 'drawings', 'writing', 'writings', 'reading', 'readings',
  'building', 'buildings', 'meeting', 'meetings', 'ceiling', 'ceilings', 'wedding', 'weddings',
  'bedding', 'clothing', 'cooking', 'pudding', 'puddings', 'kindling', 'landing', 'landings',
  'mooring', 'moorings', 'watering', 'railing', 'railings', 'awning', 'awnings', 'feeling', 'feelings',
  'opening', 'openings', 'covering', 'coverings', 'setting', 'settings', 'topping', 'toppings',
  'dressing', 'dressings', 'paving', 'roofing',
])

const WONDER_ING_ED_PHRASES: string[][] = [
  ['watering', 'can'],
  ['mooring', 'rope'],
  ['walking', 'stick'],
  ['sitting', 'room'],
  ['reading', 'room'],
  ['waiting', 'room'],
  ['dining', 'room'],
  ['meeting', 'place'],
  ['sewing', 'kit'],
  ['cooking', 'pot'],
  ['kindling', 'wood'],
  ['drawing', 'board'],
  ['painting', 'room'],
  ['writing', 'desk'],
  ['landing', 'stage'],
]

const wonderWordsOf = (raw: string): string[] =>
  String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

const knownPhraseIndices = (words: string[]): Set<number> => {
  const out = new Set<number>()
  for (const phrase of WONDER_ING_ED_PHRASES) {
    for (let i = 0; i + phrase.length <= words.length; i++) {
      if (phrase.every((p, j) => words[i + j] === p)) {
        for (let j = 0; j < phrase.length; j++) out.add(i + j)
      }
    }
  }
  return out
}

/** A time phrase is not a thing to wonder about. */
export const wonderHasTimePhrase = (raw: unknown): boolean => {
  const text = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return false
  return /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|sixty|\d+)[\s-]+(?:second|seconds|minute|minutes|hour|hours|day|days|week|weeks|month|months)\b/i.test(text) || /\b(?:full\s+)?five[\s-]?minutes?\b/i.test(text)
}

/** A bare place label is a template, not a thing or question to wonder about. */
const WONDER_TEMPLATE_PLACES = new Set(['yard', 'house', 'garden', 'garden bed', 'park', 'street', 'porch', 'middle of yard', 'middle of the yard', 'the middle of the yard'])
export const wonderIsTemplatePlace = (raw: unknown): boolean => {
  const key = wonderKey(String(raw ?? ''))
  return Boolean(key && WONDER_TEMPLATE_PLACES.has(key))
}

const WONDER_PRONOUN_WORDS = new Set([
  'you', 'your', 'yours', 'yourself', 'i', 'me', 'mine', 'myself', 'we', 'us', 'ours',
  'they', 'them', 'theirs', 'he', 'him', 'his', 'she', 'her', 'hers', 'itself',
])

/** A wonder name must be a short noun phrase with no verb, pronoun fragment or made-up doing word. */
export function wonderNameOk(raw: string): boolean {
  const text = String(raw ?? '').trim()
  if (!text || wonderHasTimePhrase(text)) return false
  const words = wonderWordsOf(raw)
  if (!words.length || words.length > 6) return false
  if (words[words.length - 1]!.length === 1) return false
  if (words.includes('along')) return false
  if (words.every((w) => WONDER_STOP.has(w))) return false
  // a cut from another person's sentence ("the you like") is not a thing
  if (words.some((w) => WONDER_PRONOUN_WORDS.has(w))) return false
  // checked the same way a painting subject is: a real thing he can see and draw
  if (!tidySubject(text, 6)) return false
  const known = knownPhraseIndices(words)
  for (let i = 0; i < words.length; i++) {
    if (known.has(i)) continue
    const w = words[i]
    if (WONDER_VERB_WORDS.has(w)) return false
    if (/(?:ing|ed)$/.test(w) && !WONDER_ING_ED_NOUNS.has(w)) return false
  }
  return true
}

/**
 * One plain wonder line from his own words, never a quoted fragment.
 * A stored "I was thinking \"looking at the notebook\"" is not a wonder; the
 * wonder is the real thing he wonders about, in a plain line.
 */
export function plainWonderText(what: unknown, raw: unknown): string {
  const line = plainWriting(raw)
  const name = plainWriting(what).replace(/["\u201c\u201d]/g, '').trim()
  if (!line) return ''
  if (/["\u201c\u201d]/.test(line) || /^I was thinking\b/i.test(line) || /^I remember\b/i.test(line) || /^Corbin said\b/i.test(line) || /^I read in my note\b/i.test(line)) {
    return name ? `I wonder about ${name}.` : ''
  }
  const plain = line.replace(/["\u201c\u201d]/g, '').replace(/\s+/g, ' ').trim()
  if (/^I wonder\b/i.test(plain) || /^I am curious\b/i.test(plain) || /^I keep thinking\b/i.test(plain)) return plain
  return plain && name ? `I wonder about ${name}.` : plain
}

const WONDER_FRAME_WORDS = /^I wonder about\b/i

/** True when a wonder line uses the plain fixed frame "I wonder about the X." */
export function wonderLineIsFrame(raw: unknown): boolean {
  return WONDER_FRAME_WORDS.test(plainWriting(raw))
}

const wonderDetailLine = (raw: string): string => {
  let d = plainWriting(String(raw ?? '').replace(/["\u201c\u201d]/g, ' ')).replace(/\s+/g, ' ').trim()
  if (!d) return ''
  d = d
    .replace(/^you were thinking:\s*/i, 'I keep thinking that ')
    .replace(/^you remember it:\s*/i, 'I remember ')
    .replace(/^you liked it:\s*/i, 'I liked ')
    .replace(/^you dream of it:\s*/i, 'I dream of ')
    .replace(/^you want it:\s*/i, 'I want ')
    .replace(/^you read about it at the computer:\s*/i, 'I read at the computer ')
    .replace(/^Corbin said:\s*/i, 'Corbin said ')
    .replace(/^the sky is\s*/i, 'I see the sky is ')
    .replace(/^it says:\s*/i, 'I read in my note ')
    .replace(/^it is still wet/i, 'I see it is still wet')
  if (/^you\b/i.test(d)) d = `I${d.slice(3)}`
  d = d.replace(/\byour\b/gi, 'my').replace(/\byours\b/gi, 'mine')
  d = d.replace(/\s+/g, ' ').trim()
  if (!d) return ''
  if (!/^(?:I|My|Corbin)\b/.test(d)) d = `I see ${d}`
  const first = d.split(/(?<=[.!?])\s+/)[0] || d
  let line = first.replace(/[.!?]+$/g, '').trim()
  if (line.length > 140) line = line.slice(0, 140).replace(/\s+\S*$/, '').replace(/[,;:]$/, '').trim()
  // never leave a dangling joining word or pronoun at the cut
  while (/\s+(?:and|but|or|so|because|that|which|how|what|when|while|as|of|to|in|on|at|with|for|from|by|the|a|an|my|i)\s*$/i.test(line)) {
    line = line.replace(/\s+\S+\s*$/, '').replace(/[,;:]$/, '').trim()
  }
  return line
}

const WONDER_OWN_FORMS = [
  'I keep looking at {name} and want to know how it is.',
  'I saw {name} and it stays on my mind.',
  'I want to know more about {name}.',
  'There is more to {name} than I can see from here.',
  'My eyes keep going back to {name}.',
  'I looked at {name} and something about it stays with me.',
  'I wonder about {name}.',
  'I keep thinking about {name} and what it is like.',
]

/**
 * One own-voice wonder line, varied from what he did and saw. The fixed frame
 * "I wonder about the X." is used now and then, never twice in a row and never
 * for every wonder.
 */
export function ownWonderLine(
  what: unknown,
  raw: unknown,
  opts: { seed?: number; prevFrame?: boolean; prevText?: string; detail?: string; found?: string; state?: CreatureState; at?: string } = {},
): string {
  const name = plainWriting(what).replace(/["\u201c\u201d]/g, '').trim()
  if (!name) return ''
  const rawText = String(raw ?? '').replace(/["\u201c\u201d]/g, '').replace(/\s+/g, ' ').trim()
  const rawLine = plainWriting(rawText).trim()
  const badRaw =
    !rawLine ||
    wonderLineIsFrame(rawLine) ||
    /^I was thinking\b/i.test(rawLine) ||
    /^I remember\b/i.test(rawLine) ||
    /^Corbin said\b/i.test(rawLine) ||
    /^I read in my note\b/i.test(rawLine) ||
    /^I read at the computer\b/i.test(rawLine) ||
    /,\s*(?:and|but)\s+I,\s*(?:and|but)\s+I\b/i.test(rawLine)
  const seed = Math.abs(Number.isFinite(opts.seed) ? Number(opts.seed) : 0)
  const prevFrame = Boolean(opts.prevFrame)
  const state = opts.state
  const at = opts.at ?? new Date().toISOString()
  const finish = (line: string): string => {
    if (line && state) rememberRecentSay(state, [line], at)
    return line
  }
  const unused = (line: string): boolean => !state || !recentSayUsed(state, line)
  if (!badRaw && !(prevFrame && wonderLineIsFrame(rawLine)) && unused(rawLine)) return finish(rawLine)
  // now and then the plain frame is fine, never twice in a row
  if (seed % 8 === 6 && !prevFrame && unused(`I wonder about ${name}.`)) return finish(`I wonder about ${name}.`)
  const detail = wonderDetailLine(opts.detail || opts.found || '')
  const prev = String(opts.prevText ?? '').trim().toLowerCase()
  const pickBase = (offset = 0): string => {
    let i = (seed + offset) % WONDER_OWN_FORMS.length
    if (i === 6 && (prevFrame || seed % 11 !== 6)) i = (i + 1) % WONDER_OWN_FORMS.length
    return WONDER_OWN_FORMS[i]!.replace('{name}', name)
  }
  const candidates: string[] = []
  if (detail) {
    candidates.push(`${detail}, and I want to know more about ${name}.`)
    candidates.push(`${detail}. That is what I keep wondering about.`)
  }
  candidates.push(pickBase(0), pickBase(1), pickBase(2))
  if (detail) candidates.push(pickBase(3))
  for (const c of candidates) {
    const line = plainWriting(c).replace(/\s+/g, ' ').trim()
    if (!line) continue
    if (prevFrame && wonderLineIsFrame(line)) continue
    if (prev && line.toLowerCase() === prev) continue
    if (!unused(line)) continue
    return finish(line)
  }
  return unused(`I want to know more about ${name}.`) ? finish(`I want to know more about ${name}.`) : ''
}

/** True when this line is a question rather than a plain name. */
export const isWonderQuestionLine = (raw: string): boolean => {
  const text = String(raw ?? '').trim()
  return /^(?:what|why|how|where|when|who|which)\b/i.test(text) || /\?\s*$/.test(text)
}

const wonderTokens = (text: string): { word: string; start: number; end: number }[] => {
  const out: { word: string; start: number; end: number }[] = []
  for (const m of text.matchAll(/[a-z]+(?:'[a-z]+)?/gi)) {
    const start = m.index ?? 0
    out.push({ word: m[0].toLowerCase(), start, end: start + m[0].length })
  }
  return out
}

const tidyWonderName = (raw: string): string => {
  let name = tidySubject(raw, 5)
  let words = name.split(' ').filter(Boolean)
  while (words.length > 1 && WONDER_VERB_TAIL.has(words[words.length - 1])) words.pop()
  while (words.length > 1 && WONDER_STOP.has(words[0]) && !['the', 'a', 'an'].includes(words[0])) words.shift()
  while (words.length > 1 && WONDER_STOP.has(words[words.length - 1])) words.pop()
  name = words.join(' ').trim()
  if (!name) return ''
  if (/^(?:a|an)\s+/i.test(name)) name = name.replace(/^(?:a|an)\s+/i, 'the ')
  if (/^(?:the|a|an)$/i.test(name)) return ''
  if (!wonderNameOk(name)) return ''
  return name
}

const wonderVerbTokens = (text: string): { word: string; start: number; end: number }[] => {
  const known = knownPhraseIndices(wonderWordsOf(text))
  const tokens = wonderTokens(text)
  const out: { word: string; start: number; end: number }[] = []
  let pos = 0
  for (const t of tokens) {
    const isKnown = known.has(pos)
    pos += 1
    if (WONDER_AUX.has(t.word)) continue
    if (WONDER_VERB_WORDS.has(t.word)) {
      out.push(t)
      continue
    }
    if (!isKnown && /(?:ing|ed)$/.test(t.word) && !WONDER_ING_ED_NOUNS.has(t.word)) out.push(t)
  }
  return out
}

const wonderObjectAfter = (text: string, verb: { end: number }): string => {
  const rest = text.slice(verb.end)
  const m = rest.match(
    /^\s+(?:(?:on|in|at|of|for|from|with|about|into|onto|inside|under|over|near|by|to)\s+)?((?:the|a|an|my|our|this|that)\s+[a-z][a-z-]*(?:\s+[a-z][a-z-]*){0,4})/i,
  )
  if (!m) return ''
  return tidyWonderName(m[1])
}

const wonderSubjectBefore = (text: string, verbStart: number): string => {
  const before = text.slice(0, verbStart)
  const matches = [...before.matchAll(/\b((?:the|a|an|my|our|this|that)\s+[a-z][a-z-]*(?:\s+[a-z][a-z-]*){0,4})/gi)]
  for (const m of matches.reverse()) {
    const name = tidyWonderName(m[1])
    if (name) return name
  }
  return ''
}

/** A clean noun phrase for a wonder, never a dangling verb or stop word. */
export function cleanWonderWhat(raw: string): string {
  const text = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return ''
  const question = isWonderQuestionLine(text)
  const stripped = text.replace(
    /^(?:what|why|how|where|when|who|which)\s+(?:(?:would|could|should|do|does|did|can|will|is|are|was|were|might|may|must|has|have|had)\s+)?/i,
    '',
  )
  // "how deep does a bean go" cuts at "does" to a bare adjective, not a thing;
  // let the question fallback below read the real noun phrase instead.
  const howDegreeQuestion =
    /^how\s+[a-z-]+\s+(?:do|does|did|is|are|was|were|can|will|would|could|should|might|may|must)\b/i.test(text)
  const cut = howDegreeQuestion ? '' : tidyWonderName(stripped)
  if (cut) return cut
  if (!question) return ''
  // A question never keeps a subject+verb cut such as "the person write".
  // Use the object phrase after its main verb, or another clean noun phrase.
  const verbs = wonderVerbTokens(text)
  if (!verbs.length) return ''
  const first = verbs[0]
  const obj = wonderObjectAfter(text, first)
  if (obj) return obj
  const subj = wonderSubjectBefore(text, first.start)
  if (subj) return subj
  for (const verb of verbs.slice(1)) {
    const later = wonderObjectAfter(text, verb)
    if (later) return later
  }
  for (const verb of verbs.slice(1)) {
    const earlier = wonderSubjectBefore(text, verb.start)
    if (earlier) return earlier
  }
  return ''
}

/** The canonical thing key: "the new notice", "the newest notice" and "the notice board" are one notice. */
export function wonderThingKey(raw: string): string {
  const key = wonderKey(raw)
  if (!key) return ''
  const words = key.split(' ').filter(Boolean)
  if (!words.length) return ''
  const stripped = words.filter((w) => !['new', 'newest', 'latest', 'old', 'oldest', 'park'].includes(w))
  if (stripped.includes('notice')) {
    const rest = stripped.filter((w) => w !== 'notice')
    if (!rest.length || (rest.length === 1 && rest[0] === 'board')) return 'notice'
  }
  return key
}

/** True when two wonder names mean the same thing, including a short name inside a longer one. */
export function sameWonderThing(a: string, b: string): boolean {
  const x = wonderThingKey(a)
  const y = wonderThingKey(b)
  if (!x || !y) return false
  if (x === y) return true
  const long = x.length >= y.length ? x : y
  const short = x.length >= y.length ? y : x
  return short.length >= 4 && ` ${long} `.includes(` ${short} `)
}

/** The thing a wonder names, read from its own words when `what` is missing. */
export function wonderWhat(w: { what?: string; text?: string }): string {
  const direct = String(w.what ?? '').trim()
  if (direct) return direct
  const m = String(w.text ?? '').match(/wondered about\s+(.+?)(?::|\.|$)/i)
  return m ? m[1].trim() : ''
}

/** Where the thing he is wondering about really lives in the yard. */
export function wonderPlaceOf(what: string, fallback = ''): string {
  const t = ` ${String(what ?? '').toLowerCase().replace(/^the\s+/, '')} `
  const has = (re: RegExp): boolean => re.test(t)
  if (has(/\b(footbridge|foot bridge|bridge|stream)\b/)) return 'footbridge'
  if (has(/\b(park notices?|park board|parkboard|new notice)\b/)) return 'parkboard'
  if (has(/\b(internet cafe|internet|net cafe|netcafe|computer|screen|keyboard|website|web page|look ?up|online)\b/)) return 'netcafe'
  if (has(/\b(jetty|skiff|pier|dock)\b/)) return 'jetty'
  if (has(/\b(fire ?pit|fire|flames|kindling|ashes)\b/)) return 'firepit'
  if (has(/\b(reeds?|woven|weaving|mat)\b/)) return 'reeds'
  if (has(/\b(tree by the pond|pond tree|pondtree|leaning tree)\b/)) return 'pondtree'
  if (has(/\b(big tree|tree|crown|branch|leaves)\b/)) return 'tree'
  if (has(/\b(stepping stones?|flat stone|flagstones?|path|flags?)\b/)) return 'path'
  if (has(/\b(loose stones?|cairn|gravel)\b/)) return 'stones'
  if (has(/\b(park bench|bench in the park)\b/)) return 'parkbench'
  if (has(/\b(street bench|bench on the street)\b/)) return 'streetbench'
  if (has(/\b(workbench|work bench|wood crates?|crates?|vice|saw|tools?)\b/)) return 'workbench'
  if (has(/\b(notice board|board|pinned|pin)\b/)) return 'board'
  if (has(/\b(porch|door step|step)\b/)) return 'porch'
  if (has(/\b(seed pot|pot|pots|greenhouse|glasshouse|seed tray|shoots?|greens)\b/)) return 'greenhouse'
  if (has(/\b(garden|garden bed|soil|row|rows|bean|beans|seed|seeds)\b/)) return 'garden'
  if (has(/\b(sandbox|statue|sand|chisel)\b/)) return 'sandbox'
  if (has(/\b(easel|painting|canvas|picture|crayons?)\b/)) return 'studio'
  if (has(/\b(journal|notebook|note|notes|paper|pencil|desk)\b/)) return 'journal'
  if (has(/\b(seat by the water|water seat|seat)\b/)) return 'seat'
  if (has(/\b(pond|water|ripples?|lily)\b/)) return 'pond'
  if (has(/\b(house|home|walls?|roof)\b/)) return 'house'
  if (has(/\b(grass|field|open park|park)\b/)) return 'park'
  if (has(/\b(sky|moon|sun|light|clouds?)\b/)) return 'middle'
  return fallback
}

/** True when the wonder names the place itself ("the greenhouse", "the pond"). */
export function wonderIsPlaceThing(what: string, place = ''): boolean {
  const pk = wonderKey(place)
  return Boolean(pk && wonderKey(what) === pk)
}

const HERE_ALIASES: Record<string, string[]> = {
  seat: ['seat by the water', 'water seat', 'seat'],
  porch: ['porch of the house', 'porch chair', 'porch'],
  parkbench: ['park bench', 'bench in the park', 'bench'],
  streetbench: ['street bench', 'bench on the street', 'streetbench'],
  middle: ['middle of the yard', 'yard middle', 'middle'],
  house: ['house', 'home'],
}

/**
 * True when the thing is the place he stands at or the seat or item under him.
 * A wonder about that is closed at once, so it must never be made.
 */
export function wonderIsHereThing(
  state: CreatureState,
  what: string,
  place: string = String(state.place ?? ''),
): boolean {
  const key = wonderKey(what)
  const here = String(place ?? '').trim()
  if (!key || !here) return false
  if ((HERE_ALIASES[here] ?? []).some((n) => wonderKey(n) === key)) return true
  const sitting = (state as unknown as { sitting?: { chair?: string } | null }).sitting
  if (sitting?.chair && wonderKey(sitting.chair) === key) return true
  return false
}

const ms = (iso: string | undefined): number => {
  const t = Date.parse(String(iso ?? ''))
  return Number.isFinite(t) ? t : 0
}

/** All wonder records on the state, in the old shape or the new one. */
export function wondersOf(state: CreatureState): WonderRecord[] {
  const host = state as unknown as { wonders?: WonderRecord[] }
  return (host.wonders ?? [])
    .map((w) => ({ ...w, what: wonderWhat(w) }))
    .filter((w) => Boolean(w.what))
}

/** True when this wonder still has no end and has not timed out. */
export function wonderIsOpen(w: WonderRecord, now: Date): boolean {
  if (!w.what || !w.at) return false
  if (w.status === 'tried' || w.status === 'letgo') return false
  if (w.status === 'open') return now.getTime() - ms(w.at) <= WONDER_LETGO_MS
  // old records before the lifecycle: open only while fresh
  return now.getTime() - ms(w.at) <= WONDER_LETGO_MS
}

/** The open wonderings he carries now, newest first. */
export function openWonders(state: CreatureState, now: Date = new Date()): WonderRecord[] {
  return wondersOf(state)
    .filter((w) => wonderIsOpen(w, now))
    .sort((a, b) => ms(b.at) - ms(a.at))
}

/** The newest open wondering, or null. */
export function activeWonder(state: CreatureState, now: Date = new Date()): WonderRecord | null {
  return openWonders(state, now)[0] ?? null
}

/**
 * The recent wonder about the same thing, if there is one: still open, or
 * closed in the last six hours. A thing already wondered about is done for
 * this stretch, whether it was tried or let go.
 */
export function recentWonderOf(
  state: CreatureState,
  what: string,
  now: Date = new Date(),
  windowMs: number = WONDER_REPEAT_MS,
): WonderRecord | null {
  const key = wonderKey(what)
  if (!key) return null
  const cutoff = now.getTime() - windowMs
  const list = [...wondersOf(state)].reverse()
  for (const w of list) {
    if (!sameWonderThing(w.what, what)) continue
    if (w.status === 'open' || wonderIsOpen(w, now)) return w
    const closed = ms(w.closedAt ?? w.triedAt ?? w.at)
    if (closed > cutoff) return w
  }
  return null
}

export function wonderBlocked(state: CreatureState, what: string, now: Date = new Date()): boolean {
  return Boolean(recentWonderOf(state, what, now))
}

/**
 * The recent closed try of the same action on the same thing, within six hours.
 * A tried and closed wondering does not use the same try again in that stretch.
 */
export function recentWonderTryOf(
  state: CreatureState,
  what: string,
  action: string,
  now: Date = new Date(),
  windowMs: number = WONDER_REPEAT_MS,
): WonderRecord | null {
  const key = wonderKey(what)
  const act = String(action ?? '').toLowerCase().trim()
  if (!key || !act) return null
  const cutoff = now.getTime() - windowMs
  const list = [...wondersOf(state)].reverse()
  for (const w of list) {
    if (!sameWonderThing(w.what, what)) continue
    if (String(w.triedAction ?? '').toLowerCase().trim() !== act) continue
    const when = ms(w.triedAt ?? w.closedAt ?? w.at)
    if (when > cutoff) return w
  }
  return null
}

export function wonderTryBlocked(state: CreatureState, what: string, action: string, now: Date = new Date()): boolean {
  return Boolean(recentWonderTryOf(state, what, action, now))
}

/** The recent closed try of an action at a place, for a direct act guard. */
export function recentWonderTryAt(
  state: CreatureState,
  place: string,
  action: string,
  now: Date = new Date(),
  windowMs: number = WONDER_REPEAT_MS,
): WonderRecord | null {
  const act = String(action ?? '').toLowerCase().trim()
  if (!act || !place) return null
  const cutoff = now.getTime() - windowMs
  const list = [...wondersOf(state)].reverse()
  for (const w of list) {
    if (String(w.triedAction ?? '').toLowerCase().trim() !== act) continue
    const where = w.place || wonderPlaceOf(w.what)
    if (where !== place) continue
    const when = ms(w.triedAt ?? w.closedAt ?? w.at)
    if (when > cutoff) return w
  }
  return null
}

/**
 * Close old wonderings: an old record without a status is history, and an open
 * wondering left alone past the set time is let go.
 */
export function expireWonders(state: CreatureState, now: Date = new Date()): WonderRecord[] {
  const host = state as unknown as { wonders?: WonderRecord[] }
  const list = host.wonders ?? []
  const letGo: WonderRecord[] = []
  for (const w of list) {
    if (!w) continue
    if (!w.status) {
      // records from before Part C are history, never open work
      w.status = 'letgo'
      w.closedAt = w.closedAt ?? w.at
      w.closedWhy = w.closedWhy ?? 'an older wondering, let go'
    } else if (w.status === 'open' && now.getTime() - ms(w.at) > WONDER_LETGO_MS) {
      w.status = 'letgo'
      w.closedAt = now.toISOString()
      w.closedWhy = 'let go after waiting too long'
      letGo.push(w)
    }
  }
  return letGo
}

export const WONDER_REPEAT_DAYS = 14

const QUESTION_STOP = new Set(
  ('the a an and or but so of in on at to for from by with as that this these those it its is are was were be been being ' +
    'i me my mine we our you your he him his she her they them their there here when where what who how why if then than ' +
    'while after before over under near up down out off into onto about through across like just only also very more most ' +
    'some any all each every other another such own same new old one two do does did done have has had will would can could ' +
    'should may might must not no yet does whats happen happens really still').split(' '),
)

const questionKey = (raw: unknown): string =>
  plainWriting(raw).toLowerCase().replace(/["\u201c\u201d\u2018\u2019']/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

const questionTokens = (raw: unknown): Set<string> => {
  const out = new Set<string>()
  for (const w of questionKey(raw).split(' ')) {
    if (!w || w.length < 3 || QUESTION_STOP.has(w)) continue
    out.add(w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)
  }
  return out
}

export type WonderDaySource = {
  kind: 'act' | 'made' | 'journal' | 'corbin' | 'world'
  at?: string
  text: string
}

const withinDay = (at: unknown, now: Date): boolean => {
  const t = Date.parse(String(at ?? ''))
  return Number.isFinite(t) && now.getTime() - t <= 24 * 60 * 60_000 && now.getTime() - t >= -5 * 60_000
}

/** Real things from his last day a wonder question can be joined to. */
export function wonderDaySources(state: CreatureState, now: Date = new Date()): WonderDaySource[] {
  const host = state as unknown as {
    trace?: { at?: string; action?: string; place?: string; words?: string; message?: string; subject?: string }[]
    made?: { at?: string; title?: string; subject?: string; words?: string }[]
    journal?: { at?: string; text?: string }[]
    chat?: { at?: string; from?: string; text?: string }[]
    thought?: string
    thoughtLog?: { at?: string; text?: string }[]
    lookups?: { at?: string; title?: string; learned?: string; question?: string }[]
    ask?: { at?: string; text?: string; answer?: string }
    parkboard?: { at?: string; text?: string; by?: string }
    hisAsks?: { at?: string; text?: string; answer?: string; status?: string }[]
  }
  const out: WonderDaySource[] = []
  const placeNow = plainWriting(String(state.place ?? ''))
  if (placeNow) out.push({ kind: 'act', text: `I am at the ${placeNow} today` })
  const thoughtNow = plainWriting(host.thought ?? '')
  if (thoughtNow) out.push({ kind: 'act', text: `I keep thinking: ${thoughtNow}` })
  for (const th of (host.thoughtLog ?? []).filter((x) => x && x.text && withinDay(x.at, now)).slice(-5)) {
    out.push({ kind: 'act', ...(th.at ? { at: th.at } : {}), text: plainWriting(th.text) })
  }
  for (const lk of (host.lookups ?? []).filter((x) => x && withinDay(x.at, now)).slice(-3)) {
    const t = plainWriting([lk.title, lk.learned, lk.question].filter(Boolean).join(' '))
    if (t) out.push({ kind: 'act', ...(lk.at ? { at: lk.at } : {}), text: t })
  }
  const traceRecent = (host.trace ?? []).filter((e) => e && withinDay(e.at, now)).slice(-10)
  const traceList = traceRecent.length ? traceRecent : (host.trace ?? []).filter(Boolean).slice(-6)
  for (const e of traceList) {
    const words = plainWriting(e.words || e.message || e.subject || e.action || '')
    const action = plainWriting(e.action || '')
    const place = plainWriting(e.place || '')
    const text = [action && `I ${action}`, place && `at the ${place}`, words && `: ${words}`].filter(Boolean).join(' ').trim()
    if (text && text !== 'I') out.push({ kind: 'act', ...(e.at ? { at: e.at } : {}), text })
  }
  for (const m of (host.made ?? []).filter((x) => x && withinDay(x.at, now)).slice(-6)) {
    const text = plainWriting(m.title || m.subject || m.words || '')
    if (text) out.push({ kind: 'made', ...(m.at ? { at: m.at } : {}), text: `I made ${text}` })
  }
  for (const j of (host.journal ?? []).filter((x) => x && withinDay(x.at, now)).slice(-3)) {
    const text = plainWriting(j.text || '')
    if (text) out.push({ kind: 'journal', ...(j.at ? { at: j.at } : {}), text })
  }
  for (const c of (host.chat ?? []).filter((x) => x && x.from === 'person' && withinDay(x.at, now)).slice(-5)) {
    const text = plainWriting(c.text || '')
    if (text) out.push({ kind: 'corbin', ...(c.at ? { at: c.at } : {}), text: `Corbin said: ${text}` })
  }
  if (host.parkboard?.text && withinDay(host.parkboard.at, now)) {
    out.push({ kind: 'corbin', ...(host.parkboard.at ? { at: host.parkboard.at } : {}), text: `Corbin pinned this notice on the park notice board: ${plainWriting(host.parkboard.text)}` })
  }
  const openAsk = host.ask && host.ask.text && !host.ask.answer
  const waitingAsk = (host.hisAsks ?? []).some((a) => a && a.text && !a.answer && a.status !== 'answered') || Boolean(openAsk)
  if (waitingAsk) {
    const q = plainWriting(openAsk ? host.ask!.text : (host.hisAsks ?? []).find((a) => a && a.text && !a.answer)?.text || '')
    out.push({ kind: 'corbin', text: `Corbin has not answered my question${q ? `: ${q}` : ''}` })
  }
  // The edge of the map and what is outside it is always a real edge of his world.
  out.push({ kind: 'world', text: 'the edge of the map and what is outside it' })
  const seen = new Set<string>()
  return out.filter((s) => {
    const k = questionKey(s.text)
    if (!k || seen.has(k)) return false
    seen.add(k)
    return true
  })
}

const PLACE_ONLY = new Set([
  'house', 'porch', 'studio', 'sandbox', 'greenhouse', 'greenhouse bench', 'bench', 'garden', 'garden bed', 'pond', 'yard', 'park',
  'seat', 'water seat', 'desk', 'journal', 'board', 'parkboard', 'notice board', 'map', 'edge', 'outside', 'world', 'screen',
  'fence', 'wall', 'path', 'easel', 'workbench', 'tree', 'water', 'sky', 'flower bed', 'path', 'gate', 'door', 'window', 'room',
  'shelf', 'shelves', 'table', 'chair', 'corner', 'ground', 'grass', 'stone', 'stones', 'pot', 'bean pot', 'soil', 'bed',
])

const placeOnlyQuestion = (question: string): boolean => {
  const t = questionKey(question)
  if (!t) return false
  const words = t.split(' ').filter((w) => w && w.length > 2)
  const content = words.filter((w) => !QUESTION_STOP.has(w) && !['where', 'there', 'here', 'thing', 'place', 'outside', 'inside'].includes(w))
  if (!content.length) return true
  return content.every((w) => PLACE_ONLY.has(w) || PLACE_ONLY.has(w.replace(/s$/, '')))
}

/** Empty when the line is one plain wonder question; else the reason. */
export function wonderQuestionShapeFault(raw: unknown): string {
  const q = plainWriting(raw)
  if (!q) return 'the wonder needs a plain question'
  if (/\bbirds?\b/i.test(q)) return 'the wonder cannot be about a bird'
  if (/\bi\s+want\s+to\s+know\s+more\s+about\b/i.test(q) || /\bwant\s+to\s+know\s+more\s+about\b/i.test(q))
    return 'the wonder needs a real question, not "I want to know more about"'
  if (!/\?$/.test(q)) return 'the wonder needs a question mark'
  if ((q.match(/\?/g) ?? []).length !== 1) return 'the wonder needs one question'
  if (/[.!]\s/.test(q) || /[.!]$/.test(q)) return 'the wonder needs one sentence'
  const count = q.split(/\s+/).filter(Boolean).length
  if (count < 4 || count > 22) return 'the wonder needs one short sentence'
  if (!/^(?:why|how|what|when|where|who|which|would|could|can|does|do|did|is|are|will|should|has|have)\b/i.test(q))
    return 'the wonder needs a real question word'
  if (placeOnlyQuestion(q)) return 'the wonder cannot be only about a place'
  if (!isWorthwhileQuestion(q)) return 'the wonder needs a real question about a thing'
  return ''
}

export type RecentWonderQuestion = { at: string; question: string; what?: string }

/** Every wonder question or ask he already asked in the last 14 days. */
export function recentWonderQuestions(state: CreatureState, now: Date = new Date(), days: number = WONDER_REPEAT_DAYS): RecentWonderQuestion[] {
  const cutoff = now.getTime() - days * 24 * 60 * 60_000
  const host = state as unknown as {
    wonders?: WonderRecord[]
    ask?: { at?: string; text?: string }
    hisAsks?: { at?: string; text?: string }[]
    asks?: { at?: string; text?: string }[]
  }
  const out: RecentWonderQuestion[] = []
  for (const w of host.wonders ?? []) {
    if (!w) continue
    const q = plainWriting(w.question || (String(w.text ?? '').trim().endsWith('?') ? w.text : ''))
    if (!q) continue
    const t = Date.parse(String(w.at ?? ''))
    if (Number.isFinite(t) && t > cutoff) out.push({ at: String(w.at), question: q, ...(w.what ? { what: w.what } : {}) })
  }
  for (const a of [...(host.hisAsks ?? []), ...(host.asks ?? []), ...(host.ask ? [host.ask] : [])]) {
    if (!a || typeof a !== 'object' || typeof a.text !== 'string') continue
    const q = plainWriting(a.text)
    if (!q || !/\?$/.test(q)) continue
    const t = Date.parse(String(a.at ?? ''))
    if (Number.isFinite(t) && t > cutoff) out.push({ at: String(a.at), question: q })
  }
  return out
}

/** True when two questions ask the same thing, allowing small word changes. */
export function sameWonderQuestion(a: string, b: string): boolean {
  const ka = questionKey(a)
  const kb = questionKey(b)
  if (!ka || !kb) return false
  if (ka === kb) return true
  if (ka.length > 12 && kb.length > 12 && (ka.includes(kb) || kb.includes(ka))) return true
  const A = questionTokens(a)
  const B = questionTokens(b)
  if (!A.size || !B.size) return false
  let hit = 0
  for (const w of A) if (B.has(w)) hit += 1
  return hit >= 2 && hit / Math.min(A.size, B.size) >= 0.65
}

/** Empty when the question was not already asked in the last 14 days; else why. */
export function wonderQuestionRepeatFault(state: CreatureState, question: string, now: Date = new Date(), days: number = WONDER_REPEAT_DAYS): string {
  for (const old of recentWonderQuestions(state, now, days)) {
    if (sameWonderQuestion(question, old.question)) return 'this question was already asked in the last 14 days'
  }
  return ''
}

/** The real thing from the last day the question is joined to, or null. */
export function wonderJoinOf(
  question: string,
  state: CreatureState,
  now: Date = new Date(),
  fromDay?: string,
): { source: WonderDaySource; quote: string } | null {
  const sources = wonderDaySources(state, now)
  const qTokens = questionTokens(question)
  const quote = plainWriting(fromDay ?? '').slice(0, 140)
  if (quote) {
    const qKey = questionKey(quote)
    const qT = questionTokens(quote)
    for (const s of sources) {
      const sKey = questionKey(s.text)
      if (!sKey) continue
      if (sKey.includes(qKey) || qKey.includes(sKey)) return { source: s, quote }
      let hit = 0
      for (const w of qT) if (questionTokens(s.text).has(w)) hit += 1
      if (qT.size && hit >= Math.max(1, Math.ceil(qT.size * 0.6))) return { source: s, quote }
    }
    return null
  }
  let best: WonderDaySource | null = null
  let bestHit = 0
  for (const s of sources) {
    const st = questionTokens(s.text)
    let hit = 0
    for (const w of qTokens) if (w.length >= 4 && st.has(w)) hit += 1
    if (hit > bestHit) {
      best = s
      bestHit = hit
    }
  }
  if (!best || bestHit < 1) return null
  return { source: best, quote: plainTextSource(best.text) }
}

const plainTextSource = (text: string): string => plainWriting(text).slice(0, 140)

/** Full check for one new wonder question: shape, 14-day repeat and last-day join. */
export function wonderQuestionFault(
  state: CreatureState,
  questionRaw: unknown,
  now: Date = new Date(),
  opts: { what?: string; fromDay?: string } = {},
): string {
  const q = plainWriting(questionRaw)
  const shape = wonderQuestionShapeFault(q)
  if (shape) return shape
  const repeat = wonderQuestionRepeatFault(state, q, now)
  if (repeat) return `the wonder repeats: ${repeat}`
  if (opts.what && wonderQuestionShapeFault(q)) return 'the wonder needs a plain question'
  if (opts.what && /\bbirds?\b/i.test(String(opts.what))) return 'the wonder cannot be about a bird'
  if (opts.what && wonderIsTemplatePlace(opts.what)) return 'the wonder cannot be only about a place'
  if (!wonderJoinOf(q, state, now, opts.fromDay)) return 'the wonder needs a real thing from the last day to hold on to'
  return ''
}

/**
 * Open a wondering about one real thing. Only WONDER_MAX_OPEN can stay open; if
 * he asks a new one while carrying two, the oldest is let go with a date.
 */
export function addWonder(
  state: CreatureState,
  args: { what: string; place?: string; at?: string; text?: string; question?: string; fromDay?: string },
  now: Date = new Date(),
): WonderRecord | null {
  const host = state as unknown as { wonders?: WonderRecord[] }
  expireWonders(state, now)
  const at = args.at ?? now.toISOString()
  const rawWhat = String(args.what ?? '').trim()
  if (/\b[a-z]$/i.test(rawWhat) || wonderHasTimePhrase(rawWhat) || wonderIsTemplatePlace(rawWhat)) return null
  const what = cleanWonderWhat(args.what)
  if (!what || !wonderNameOk(what) || wonderIsTemplatePlace(what)) return null
  const question = plainWriting(args.question ?? '')
  const qFault = wonderQuestionFault(state, question, now, { what, fromDay: args.fromDay })
  if (qFault) return null
  const join = wonderJoinOf(question, state, now, args.fromDay)
  if (!join) return null
  const fromDay = plainWriting(args.fromDay ?? '').slice(0, 140) || join.quote
  const list = host.wonders ?? []
  if (recentWonderOf(state, what, now)) return null
  const place = args.place || wonderPlaceOf(what)
  if (placeAllDone(state, place, now)) return null
  if (wonderIsPlaceThing(what, place) && placeAllDoneToday(state, place, now)) return null
  const open = list.filter((w) => w?.status === 'open')
  while (open.length >= WONDER_MAX_OPEN) {
    const oldest = open.shift()!
    oldest.status = 'letgo'
    oldest.closedAt = at
    oldest.closedWhy = 'let go to make room for a new wondering'
  }
  const made: WonderRecord = {
    id: `w-${at}-${list.length + 1}`,
    at,
    what: plainWriting(what),
    ...(place ? { place } : {}),
    text: question,
    question,
    fromDay,
    status: 'open',
  }
  host.wonders = [...list, made].slice(-40)
  return made
}

/** His own first-person line from the world's result of the try. */
export function ownWordsOfResult(message: string): string {
  const line = String(message ?? '').replace(/\s+/g, ' ').trim()
  if (!line) return ''
  return repairOwnBodyOwnership(line.replace(/^You\b/, 'I').replace(/^you\b/, 'i'))
}

const TRY_STOP = new Set([
  'the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'with', 'for', 'from', 'into', 'by', 'and', 'or', 'but', 'that', 'this', 'it', 'its',
  'what', 'why', 'how', 'where', 'when', 'who', 'which', 'would', 'could', 'should', 'do', 'does', 'did', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'has', 'have', 'had', 'about', 'know', 'knows', 'knew', 'think', 'thinks', 'thought', 'deep',
])

const tryKeys = (raw: unknown): string[] =>
  String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !TRY_STOP.has(w))
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))

/** True when a real try action shares a real thing word with the wonder. */
export function wonderTryFits(
  wonder: { what?: string; question?: string; text?: string },
  info: {
    action?: string
    params?: Record<string, unknown>
    changes?: Record<string, unknown>
    message?: string
    words?: string
    label?: string
    line?: string
  },
): boolean {
  const action = String(info.action ?? '').toLowerCase().trim()
  // chores alone do not answer a wonder: the words or the thing acted on must fit
  if (['weed', 'water', 'tidy', 'sweep', 'clean'].includes(action)) return false
  const target = tryKeys([wonder.what, wonder.question, wonder.text].filter(Boolean).join(' '))
  if (!target.length) return false
  const parts: string[] = [action, info.message ?? '', info.words ?? '', info.label ?? '', info.line ?? '']
  for (const key of ['seed', 'what', 'where', 'bed', 'subject', 'thing', 'title', 'words']) {
    const v = info.params?.[key]
    if (typeof v === 'string' || typeof v === 'number') parts.push(String(v))
  }
  for (const [key, v] of Object.entries(info.changes ?? {})) {
    if (['place', 'station', 'done', 'tidied', 'activity'].includes(key)) continue
    if (typeof v === 'string' || typeof v === 'number') parts.push(String(v))
  }
  const seen = new Set(tryKeys(parts.join(' ')))
  return target.some((w) => seen.has(w))
}

/** Real recent tries at one place, inside the recent window. */
export function recentTriesAt(
  state: CreatureState,
  place: string,
  now: Date = new Date(),
  windowMs: number = WONDER_LETGO_MS,
): string[] {
  const cutoff = now.getTime() - windowMs
  return [...new Set(
    (state.tries ?? [])
      .filter((t) => t && t.place === place && ms(t.at) > cutoff)
      .map((t) => String(t.action ?? '')),
  )]
}

const PLACE_TRY_ACTS: Record<string, string[]> = {
  parkboard: ['pinmark', 'readnotice', 'postnotice', 'sortnotice'],
  porch: ['porch', 'sit'],
  house: ['porch', 'tidy', 'pots', 'plant', 'water', 'pick'],
  garden: ['plant', 'water', 'tend', 'pick', 'weed', 'rake', 'stack'],
  studio: ['paint', 'turn', 'tidy'],
  journal: ['write', 'page', 'readback', 'strike', 'insert'],
  board: ['pinmark', 'pin', 'readboard', 'unpin'],
  workbench: ['carve', 'planeboard', 'sawboard', 'tightenvice'],
  footbridge: ['crossbridge', 'sweepbridge', 'mendbridge'],
  jetty: ['floatboat', 'skipstone', 'bailjetty', 'coilrope', 'mendplank'],
  firepit: ['tendfire', 'gatherkindling', 'sweepash', 'layfire'],
  sandbox: ['digsand', 'pilesand', 'bucket', 'pushbarrow', 'smoothsand', 'sculpt'],
  greenhouse: ['sowtray', 'mist', 'pickgreens', 'prune'],
  pond: ['lakeside'],
}

/** True when every real try action at the place was just done, from recent tries. */
export function placeAllDone(state: CreatureState, place: string, now: Date = new Date()): boolean {
  const needed = (PLACE_TRY_ACTS[place] ?? []).filter((a) => isTryAct(a))
  if (!needed.length) return false
  const done = new Set(recentTriesAt(state, place, now))
  return needed.every((a) => done.has(a))
}

const PLACE_TODAY_ACTS: Record<string, string[]> = {
  greenhouse: ['sowtray', 'mist', 'pickgreens'],
  pond: ['lakeside'],
}

/** True when every real try action at the place was already done today. */
export function placeAllDoneToday(state: CreatureState, place: string, now: Date = new Date()): boolean {
  const needed = (PLACE_TODAY_ACTS[place] ?? PLACE_TRY_ACTS[place] ?? []).filter((a) => isTryAct(a))
  if (!needed.length) return false
  const day = now.toISOString().slice(0, 10)
  const done = new Set<string>()
  for (const t of state.tries ?? []) {
    if (!t || t.place !== place || String(t.at ?? '').slice(0, 10) !== day) continue
    done.add(String(t.action ?? ''))
  }
  for (const d of state.decisions ?? []) {
    if (!d || d.ok === false) continue
    const atPlace = String(d.changes?.place ?? d.params?.to ?? '')
    if (atPlace !== place || String(d.at ?? '').slice(0, 10) !== day) continue
    done.add(String(d.action ?? ''))
  }
  return needed.every((a) => done.has(a) || choreDoneTwiceToday(state, a, now))
}

/**
 * Clean the stored wonder list: drop time phrases, lone letters, glued verb
 * fragments and bare place templates, drop any repeat of a topic, keep the
 * newest first history under the 40 cap, and plain-write every shown line.
 */
export function tidyWonders(state: CreatureState, now: Date = new Date()): string[] {
  void now
  const host = state as unknown as { wonders?: WonderRecord[] }
  const list = Array.isArray(host.wonders) ? host.wonders : []
  const changes: string[] = []
  const keptDesc: WonderRecord[] = []
  const seenTopics = new Set<string>()
  for (const w of [...list].sort((a, b) => ms(a.at) - ms(b.at)).reverse()) {
    if (!w) continue
    const what0 = plainWriting(String(w.what ?? '').trim())
    const question0 = plainWriting(w.question ?? '')
    const rawText0 = plainWriting(String(w.text ?? '').trim())
    // Old "I want to know more about ..." rows are not wonders and are dropped.
    const bad =
      !question0 ||
      wonderQuestionShapeFault(question0) !== '' ||
      !what0 ||
      /["\u201c\u201d]/.test(what0) ||
      /^I was thinking\b/i.test(what0) ||
      !wonderNameOk(what0) ||
      wonderIsTemplatePlace(what0) ||
      wonderHasTimePhrase(what0)
    if (bad) {
      changes.push(`dropped old wonder "${String(w.question || w.what || w.text || '')}"`)
      continue
    }
    const key = wonderThingKey(what0)
    if (seenTopics.has(key)) {
      changes.push(`merged duplicate topic wonder "${what0}"`)
      continue
    }
    seenTopics.add(key)
    keptDesc.push({
      ...w,
      what: what0,
      question: question0,
      text: question0,
      ...(w.fromDay ? { fromDay: plainWriting(w.fromDay) } : {}),
      ...(w.thought ? { thought: plainWriting(w.thought) } : {}),
      ...(w.found ? { found: plainWriting(w.found) } : {}),
      ...(w.closedWhy ? { closedWhy: plainWriting(w.closedWhy) } : {}),
    })
    if (rawText0 && rawText0 !== question0) changes.push(`rewrote wonder line "${what0}"`)
  }
  const out = keptDesc.reverse().slice(-40)
  if (out.length !== list.length || changes.length) host.wonders = out
  return changes
}

/**
 * Close one open wondering with the real act he tried there. The thought he
 * keeps says what he wondered about and what the try found or changed.
 */
export function closeWonderWithTry(
  state: CreatureState,
  wonder: WonderRecord,
  args: { action: string; place: string; at: string; message: string },
): WonderRecord | null {
  if (!wonderTryFits(wonder, { action: args.action, message: args.message })) return null
  const host = state as unknown as { wonders?: WonderRecord[] }
  const list = host.wonders ?? []
  const found = ownWordsOfResult(args.message).slice(0, 180)
  const rec =
    list.find((w) => w && w.id === wonder.id) ??
    [...list].reverse().find((w) => w && w.status === 'open' && wonderWhat(w).toLowerCase() === wonder.what.toLowerCase()) ??
    null
  if (!rec) return null
  const first = found.split(/(?<=[.!?])\s+/)[0] || found
  const prefix = `I tried ${wonder.what}.`
  const room = Math.max(5, 24 - prefix.split(/\s+/).filter(Boolean).length)
  const short = first.split(/\s+/).filter(Boolean).slice(0, room).join(' ').replace(/[,;:]$/, '')
  const thought = `${prefix} ${short}`.trim().slice(0, 200)
  rec.status = 'tried'
  rec.triedAt = args.at
  rec.triedAction = args.action
  rec.found = found
  rec.thought = thought
  rec.closedAt = args.at
  rec.closedWhy = 'answered by what he tried'
  if (args.place && !rec.place) rec.place = args.place
  return rec
}

/** Mark the real walk to the wonder's own place, on the stored record. */
export function markWonderWalked(state: CreatureState, wonder: WonderRecord, at: string): WonderRecord | null {
  const host = state as unknown as { wonders?: WonderRecord[] }
  const rec = (host.wonders ?? []).find(
    (w) =>
      w &&
      ((wonder.id && w.id === wonder.id) || (w.status === 'open' && wonderWhat(w) === wonder.what)),
  )
  if (!rec) return null
  rec.walkedAt = at
  return rec
}

/** Mark that the loop looked for a fitting try at the wonder's own place. */
export function markWonderLooked(
  state: CreatureState,
  wonder: WonderRecord,
  at: string,
  place = '',
): WonderRecord | null {
  const host = state as unknown as { wonders?: WonderRecord[] }
  const rec = (host.wonders ?? []).find(
    (w) =>
      w &&
      ((wonder.id && w.id === wonder.id) || (w.status === 'open' && wonderWhat(w) === wonder.what)),
  )
  if (!rec) return null
  rec.lookedAt = at
  if (place) rec.lookedPlace = place
  return rec
}

/** Let one wondering go because there is nothing left to try there. */
export function letGoWonder(state: CreatureState, wonder: WonderRecord, at: string, why: string): WonderRecord | null {
  const host = state as unknown as { wonders?: WonderRecord[] }
  const rec =
    (host.wonders ?? []).find((w) => w && (w.id === wonder.id || (w.status === 'open' && wonderWhat(w) === wonder.what))) ?? null
  if (!rec) return null
  rec.status = 'letgo'
  rec.closedAt = at
  rec.closedWhy = why
  return rec
}

/** Acts that are only thinking or moving, never a try at a place. */
export const NOT_TRY_ACTS = new Set([
  'walk',
  'lap',
  'follow',
  'obey',
  'nothing',
  'ask',
  'ponder',
  'think',
  'wonder',
  'stand',
  'sky',
  'roost',
  'rest',
  'reflect',
  'look',
  'examine',
])

export function isTryAct(action: string): boolean {
  return Boolean(action) && !NOT_TRY_ACTS.has(action)
}

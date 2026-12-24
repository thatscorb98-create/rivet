import { SPOTS } from './zoo'
import { cleanInterestWords } from './interests'
import type { CreatureState } from './types'
import { answerVoiceFault, capAnswerSentences, cleanVoice, repairAnswerText } from './voice'
import { answerRepeatFault, repairAnswerRepeats } from './repeat'
import { filterAnswerRecentSay, rememberRecentSay, splitSaySentences } from './recent-say'
import { noBirdIdentity } from './words'

/**
 * His inner life, built only from real state.
 *
 * An insight is a conclusion he reaches after at least three real events.
 * A dream is something he wants and has not done, from a real like, want or
 * wish. An aspiration is a longer want about what he is for, formed only after
 * several real weeks of his own likes and actions. His answer on existence is
 * his own dated answer, written only when there is enough real material.
 *
 * Nothing here invents words. Every function keeps the words it is given and
 * refuses empty or placeholder text, and every source is a real item passed in.
 */

export type InnerEventKind =
  | 'insight'
  | 'insight-drop'
  | 'dream'
  | 'dream-drop'
  | 'dream-done'
  | 'aspiration'
  | 'aspiration-change'
  | 'answer'

export type RealEvent = {
  at: string
  action: string
  words: string
}

export type Insight = {
  id: string
  at: string
  words: string
  events: RealEvent[]
  alive: boolean
  replacedAt?: string
  replacedBy?: string
}

export type DreamSource = {
  kind: 'like' | 'want' | 'wish' | 'dream' | 'day'
  words: string
  at?: string
}

export type DreamScene = {
  /** what he saw, the short scene itself */
  saw: string
  /** two or three real things in the scene */
  things: string[]
  /** one colour in the scene */
  colour: string
}

export type Dream = {
  id: string
  at: string
  words: string
  source: DreamSource
  doneAt?: string
  /** his own picture dream: what he saw, real things and one colour */
  scene?: DreamScene
  /** true for an own scene dream, false or absent for older copies */
  own?: boolean
  /** the real thing from his day that started the dream */
  fromDay?: string
}

export type Aspiration = {
  id: string
  at: string
  words: string
  alive: boolean
  replacedAt?: string
  whyChanged?: string
}

export type ExistAnswer = {
  id: string
  at: string
  words: string
}

export type InnerLife = {
  insights: Insight[]
  dreams: Dream[]
  aspirations: Aspiration[]
  answers: ExistAnswer[]
}

export type AspirationMaterial = {
  earliestAt?: string
  likes?: number
  actions?: number
}

export type AnswerMaterial = {
  insights: number
  dreams: number
  likes: number
  made: number
}

export type InnerEvent =
  | { type: 'insight'; at: string; insight: Insight }
  | { type: 'insight-drop'; at: string; words: string; by: string }
  | { type: 'dream'; at: string; dream: Dream }
  | { type: 'dream-drop'; at: string; dream: Dream; why: string }
  | { type: 'dream-done'; at: string; dream: Dream }
  | { type: 'aspiration'; at: string; aspiration: Aspiration }
  | { type: 'aspiration-change'; at: string; old: Aspiration; by: string }
  | { type: 'answer'; at: string; answer: ExistAnswer }

export const INSIGHT_MIN_EVENTS = 3
export const INSIGHT_MAX = 6
export const DREAM_MAX_OPEN = 3
export const ASPIRATION_MAX = 3
export const ASPIRATION_MIN_DAYS = 21
export const ASPIRATION_MIN_LIKES = 3
export const ASPIRATION_MIN_ACTIONS = 10
export const ANSWER_MIN_LIKES = 3
export const ANSWER_MIN_MADE = 1
export const REAL_EVENT_MAX = 120

export const emptyInnerLife = (): InnerLife => ({
  insights: [],
  dreams: [],
  aspirations: [],
  answers: [],
})

const flat = (raw: unknown): string =>
  String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()

/** Plain words only: keep his exact words, refuse empty or placeholder text. */
export function cleanInnerWords(raw: unknown, max = 280): string {
  let words = noBirdIdentity(flat(raw))
  if (!words) return ''
  const low = words.toLowerCase()
  if (/^(none|nothing|null|undefined|n\/a|na|tbd|placeholder|example|sample|untitled)(?:\b|[.!?]?$)/i.test(low) && words.split(' ').length <= 3) return ''
  if (/^(placeholder|example|sample|untitled|tbd)\b/i.test(low)) return ''
  if (/<[^>]+>|\{\{|\bTODO\b/i.test(words)) return ''
  words = words.replace(/\s+/g, ' ').trim()
  // a cut at the limit can leave a bare article or joining word at the end
  const trimCut = (text: string): string =>
    text
      .replace(/[\s,;:\-]+$/g, '')
      .replace(/\s+(?:the|a|an|and|or|of|to|in|on|at|by|for|with|from|as|but|so|that|this|my|your|his|her|its|our|their|is|are|was|were|be|been|being)\s*$/i, '')
      .replace(/[\s,;:\-]+$/g, '')
      .trim()
  if (words.length > max) {
    const head = words.slice(0, max)
    const cut = head.lastIndexOf(' ')
    words = trimCut((cut > 24 ? head.slice(0, cut) : head).trim())
  } else if (words.length >= max - 24) {
    words = trimCut(words)
  }
  return words
}

const rankWords = (raw: unknown): string =>
  flat(raw)
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const timeOf = (raw: unknown): number => {
  const t = Date.parse(String(raw ?? ''))
  return Number.isFinite(t) ? t : 0
}

const idOf = (prefix: string, at: string, n: number): string => `${prefix}-${timeOf(at) || 0}-${n}`

const eventKey = (e: RealEvent): string => `${e.at}|${e.action}|${rankWords(e.words)}`

export function normalizeRealEvent(raw: unknown): RealEvent | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<RealEvent>
  const at = typeof r.at === 'string' && timeOf(r.at) > 0 ? r.at : ''
  const action = flat(r.action).toLowerCase().slice(0, 40)
  const words = cleanInnerWords(r.words, REAL_EVENT_MAX)
  if (!at || !action || !words) return null
  return { at, action, words }
}

/** At least three real, dated events, each once, oldest first. */
export function realEvents(raw: unknown): RealEvent[] {
  if (!Array.isArray(raw)) return []
  const out: RealEvent[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    const e = normalizeRealEvent(item)
    if (!e) continue
    const k = eventKey(e)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(e)
  }
  return out.sort((a, b) => timeOf(a.at) - timeOf(b.at)).slice(-20)
}

export function aliveInsights(inner: InnerLife | undefined): Insight[] {
  return (inner?.insights ?? []).filter((i) => i && i.alive !== false && i.events.length >= INSIGHT_MIN_EVENTS)
}

export function openDreams(inner: InnerLife | undefined): Dream[] {
  return (inner?.dreams ?? []).filter((d) => d && !d.doneAt)
}

export function activeAspirations(inner: InnerLife | undefined): Aspiration[] {
  return (inner?.aspirations ?? []).filter((a) => a && a.alive !== false)
}

export function currentAnswer(inner: InnerLife | undefined): ExistAnswer | null {
  const list = inner?.answers ?? []
  return list.length ? list[list.length - 1] : null
}

/**
 * Add one insight. It needs his own words and at least three real events.
 * At most six stay alive. A new one can replace the weakest (fewest events,
 * then oldest) only when it has at least as much real support.
 */
export function addInsight(inner: InnerLife, input: { words?: string; events?: unknown; at?: string }, now: Date): InnerEvent[] {
  const words = cleanInnerWords(input.words, 240)
  const events = realEvents(input.events)
  if (!words || events.length < INSIGHT_MIN_EVENTS) return []
  const at = input.at && timeOf(input.at) > 0 ? input.at : now.toISOString()
  const key = rankWords(words)
  if (inner.insights.some((i) => i.alive !== false && rankWords(i.words) === key)) return []
  const made: Insight = { id: idOf('i', at, inner.insights.length + 1), at, words, events, alive: true }
  const out: InnerEvent[] = []
  const alive = aliveInsights(inner)
  if (alive.length >= INSIGHT_MAX) {
    const weakest = [...alive].sort((a, b) => {
      if (a.events.length !== b.events.length) return a.events.length - b.events.length
      const ta = timeOf(a.at)
      const tb = timeOf(b.at)
      if (ta !== tb) return ta - tb
      return a.id.localeCompare(b.id)
    })[0]
    const better = events.length > weakest.events.length || (events.length === weakest.events.length && timeOf(at) > timeOf(weakest.at))
    if (!better) return []
    weakest.alive = false
    weakest.replacedAt = at
    weakest.replacedBy = made.id
    out.push({ type: 'insight-drop', at, words: weakest.words, by: words })
  }
  inner.insights.push(made)
  // dead insights are kept only as a short history
  const dead = inner.insights.filter((i) => i.alive === false)
  if (dead.length > 18) {
    const drop = new Set(dead.slice(0, dead.length - 18).map((i) => i.id))
    inner.insights = inner.insights.filter((i) => !drop.has(i.id))
  }
  out.unshift({ type: 'insight', at, insight: made })
  return out
}

const DREAM_COLOURS = ['red', 'blue', 'green', 'yellow', 'white', 'black', 'grey', 'gray', 'brown', 'orange', 'purple', 'pink', 'gold', 'silver']

/** True when a dream line is a chore replay, a want line or a template. */
export function dreamIsReplay(words: string): boolean {
  const t = cleanInnerWords(words, 200)
  if (!t) return true
  const low = t.toLowerCase()
  if (/^(?:i want to|i will|i need to|return to|walk to|go to|then)\b/i.test(low)) return true
  if (/\bthen\b|\bsomething not done yet\b|\bcomplete the\b|\breturn to the\b/i.test(low)) return true
  if (/\b(?:walk|mend|sweep|water|weed|tend|rake|tidy|plant the|plant a|sow|pick|bail|fill the bowl)\b/i.test(low) && !/\b(?:saw|dream|picture|imagine)\b/i.test(low)) return true
  if (/\b(?:i am choosing to|i choose to|placeholder|todo|tbd|as an ai)\b|<[^>]+>|\{\{/i.test(low)) return true
  return false
}

function lineCopy(a: string, b: string): boolean {
  const x = flat(a).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  const y = flat(b).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!x || !y) return false
  if (x === y) return true
  const A = new Set(x.split(' ').filter((w) => w.length > 2))
  const B = new Set(y.split(' ').filter((w) => w.length > 2))
  if (!A.size || !B.size) return false
  let hit = 0
  for (const w of A) if (B.has(w)) hit += 1
  return hit / Math.min(A.size, B.size) >= 0.7
}

/** A real thing in a dream scene: a whole short name, not a glued fragment. */
export function dreamThingOk(raw: unknown): boolean {
  const t = cleanInnerWords(raw, 40)
  if (!t) return false
  if (/[,;]/.test(t)) return false
  const words = t.toLowerCase().replace(/^(?:a|an|the)\s+/, '').split(/\s+/).filter(Boolean)
  if (!words.length || words.length > 3) return false
  const FRAGMENT = /\b(?:over|below|under|above|faces|lies|sits|stands|waits|falls|turns|runs|grows|looks)\b/i
  if (FRAGMENT.test(words.join(' '))) return false
  if (['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'at', 'with'].includes(words[words.length - 1]!)) return false
  return true
}

/** True when a dream is glued fragments, more than one place, or not one scene. */
export function dreamSceneBad(dream: { words?: string; scene?: { saw?: string; things?: string[]; colour?: string } } | null | undefined): boolean {
  if (!dream || !dream.scene) return false
  const words = cleanInnerWords(dream.words, 200)
  if (!words) return true
  const atCount = (words.match(/\bat\s+(?:the\s+)?[a-z]/gi) ?? []).length
  if (atCount > 1) return true
  const things = Array.isArray(dream.scene.things) ? dream.scene.things : []
  if (things.length < 2 || things.length > 4) return true
  if (things.some((t) => !dreamThingOk(t))) return true
  // A dream names one real thing, in whole words. Do not glue source words
  // with "and" or commas.
  const sawPart = words.split(/\bin a\b/i)[0] ?? words
  if (/\band\b|,/.test(sawPart) && /\bin a\b/i.test(words) && /\bdream\b/i.test(words)) return true
  if (!things.some((t) => words.toLowerCase().includes(t.toLowerCase().replace(/^(?:a|an|the)\s+/i, '')))) return true
  return false
}

/** Real places a line may name. Workbench is not one of them. */
const REAL_ASPIRATION_PLACES = ['studio', 'sandbox', 'greenhouse', 'garden', 'porch', 'house', 'desk', 'water seat', 'seat', 'middle', 'board', 'journal']
const INVALID_ASPIRATION_PLACES = ['workbench', 'netcafe', 'footbridge', 'jetty', 'firepit', 'pond', 'reeds', 'parkboard', 'streetbench', 'parkbench', 'park bench']

/** True when an aspiration names a place that is not real in his world. */
export function aspirationPlaceBad(words: string): boolean {
  const t = flat(words).toLowerCase()
  if (!t) return false
  for (const bad of INVALID_ASPIRATION_PLACES) {
    if (new RegExp(`\\b${bad.replace(/\s+/g, '\\s+')}\\b`, 'i').test(t)) return true
  }
  return false
}

/** Every real place in an aspiration line carries its article: "at the house". */
export function aspirationWithPlaceArticles(words: string): string {
  let out = cleanInnerWords(words, 200)
  if (!out) return out
  const places = [...REAL_ASPIRATION_PLACES].sort((a, b) => b.length - a.length)
  for (const place of places) {
    const esc = place.replace(/\s+/g, '\\s+')
    out = out.replace(new RegExp(`\\b(at|to|in|on)\\s+(?!the\\s+)(${esc})\\b`, 'gi'), (_m, prep: string, p: string) => `${prep} the ${p.toLowerCase()}`)
  }
  return cleanInnerWords(out, 200)
}

/** Put a real place word in an aspiration line, keeping his words. */
export function sanitizeAspirationPlace(words: string, fallbackPlace: string): string {
  let out = cleanInnerWords(words, 200)
  if (!out) return out
  const fb = (REAL_ASPIRATION_PLACES.find((x) => x === fallbackPlace) ?? 'studio').replace(/^the\s+/i, '')
  const label = fb === 'middle' || fb === 'board' || fb === 'garden' ? `the ${fb}` : fb === 'studio' ? 'the studio' : `the ${fb}`
  for (const bad of INVALID_ASPIRATION_PLACES) {
    out = out.replace(new RegExp(`\\b(?:the\\s+)?${bad.replace(/\s+/g, '\\s+')}(?:\\s+corner)?\\b`, 'gi'), label)
  }
  out = out.replace(/\bworkbench\b/gi, fb)
  return aspirationWithPlaceArticles(cleanInnerWords(out.replace(/\s+/g, ' '), 200))
}

const DUP_STOP = new Set([
  'the', 'to', 'a', 'an', 'and', 'then', 'for', 'in', 'at', 'on', 'of', 'my', 'own', 'from', 'i', 'want', 'will',
  'would', 'like', 'that', 'this', 'with', 'into', 'about', 'after', 'before', 'while', 'is', 'are', 'was', 'be',
  'been', 'it', 'its', 'as', 'or', 'but', 'so', 'up', 'out', 'more', 'some',
  'what', 'show', 'matters', 'let', 'each', 'day', 'days', 'way', 'me', 'things', 'thing',
])
const dupTokens = (text: string): Set<string> => {
  const out = new Set<string>()
  for (const raw of cleanInnerWords(text, 220).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) {
    if (!raw || raw.length <= 2 || DUP_STOP.has(raw)) continue
    out.add(raw.endsWith('s') && raw.length > 3 ? raw.slice(0, -1) : raw)
  }
  return out
}

/** True when two aspiration lines mean the same thing, even in different words. */
export function aspirationsMeanSame(a: string, b: string): boolean {
  const A = dupTokens(a)
  const B = dupTokens(b)
  if (!A.size || !B.size) return false
  let hit = 0
  for (const w of A) if (B.has(w)) hit += 1
  if (hit < 3) return false
  if (hit / Math.min(A.size, B.size) >= 0.6) return true
  const pair = (x: Set<string>, y: Set<string>) => x.has('keep') && x.has('making') && y.has('keep') && y.has('making')
  return pair(A, B) && (A.has('workbench') || B.has('workbench') || A.has('wheelbarrow') || B.has('wheelbarrow'))
}

const DREAM_BANNED_DAY = /\b(?:today|yesterday|this morning|this afternoon|this evening|tonight|day \d+|block \d+|this block|the weather|weather sheet)\b/i
const DREAM_BANNED_WEATHER = /\b(?:weather|rains?|raining|rainy|winds?|windy|sunny|sunlight|moonlight|clouds?|iron grey above|leaf green below|the sky is|sky turns)\b/i
const DREAM_OLD_TEMPLATE = /\bin a\s+(?:red|blue|green|yellow|white|black|grey|gray|brown|orange|purple|pink|gold|silver)\s+dream\s+at\b|\bi saw\b.+\bdream\b/i
const DREAM_PAST = /\b(?:walked|looked|painted|watered|mended|swept|planted|picked|carried|turned|watched|jumped|stepped|pushed|pulled|touched|moved|opened|closed|started|stopped|wanted|needed|played|worked|called|asked|answered|reached|passed|poured|filled|emptied|seemed|appeared|became|sat|stood|saw|heard|felt|found|took|gave|made|kept|left|came|went|ran|grew|wrote|said|told|thought|knew|got|put|cut|dug|hung|tied|fixed|built|ate|drank|slept|woke|forgot|lost|met|sent|held|brought|caught|bought|sold|taught|fought|won|wore|chose|broke|spoke|drove|flew|threw|swam|sang|sank|rose|fell|hid|bit|shook|stole|struck|swung|tore|wound|bent|lent|meant|dealt|dreamed|dreamt|scraped|carved|raked|weeded|sowed|cooked|cleaned|tidied|tapped|knocked|rang|lit|fed|led|slid|rode|shone|shot|sped|spent|spilt|spread|stuck|stung|strung|swore|trod|understood|upset|wove|wrung|was|were|had|did)\b/i
const DREAM_PLACES = ['porch', 'studio', 'sandbox', 'greenhouse', 'garden', 'pond', 'house', 'water seat', 'seat', 'desk', 'parkboard', 'notice board', 'journal', 'easel', 'workbench', 'path', 'yard', 'park', 'map edge', 'edge of the map']
const DREAM_MOTIF = /\b(?:plate|plates|joint|joints|charge|charged|charger|battery|fan|servo|bolt|screw|gear|gears|motor|wire|wires|cable|arm|arms|hand|hands|leg|legs|foot|feet|wheel|chest|head|eye|eyes|lens|voice|speaker|body|shell|casing|hinge|rust|oil|squeak|stick|sticks|code|file|files|folder|memory|memories|state|log|save|saved|delete|error|loop|line|lines|script|screen|text|word|words|record|row|data|zero|key|lock|off|switched|switch|dark|reboot|boot|start|starts|wake|wakes|asleep|sleep|sleeps|standby|power|restart|shutdown|empty|Corbin|voice|hand|hour|hours|minute|minutes|day|days|night|nights|week|weeks|winter|dust|time|pass|passes|wait|waits|still|clock|edge|map|outside|beyond|wall|walls|border|fence|void|world|teeth|tooth|upward|grow|grows|growing|bloom|blooms|float|floats|melt|melts|pour|pours|bend|bends|twist|twists|speak|speaks|answer|answers|bite|bites|swallow|swallows|mirror|mirrors|repeat|repeats|reverse|backward|inside out|too|never|always|again|impossible|wrong|strange|dream|dreams)\b/i

/** Why a line is not a dream yet; empty when it can stand as one. */
export function dreamFault(raw: unknown, avoid: string[] = []): string {
  const words = cleanInnerWords(raw, 320)
  if (!words) return 'empty'
  if (/[{}[\]`<>]|https?:|\bas an ai\b|\bplaceholder\b|\btodo\b|\btbd\b/i.test(words)) return 'placeholder or machine text'
  if (!/\b(?:I|my|me|myself)\b/i.test(words)) return 'not first person'
  if (DREAM_OLD_TEMPLATE.test(words)) return 'old day recap template'
  if (DREAM_BANNED_DAY.test(words)) return 'day recap or diary wording'
  if (DREAM_BANNED_WEATHER.test(words)) return 'weather sheet wording'
  const sentences = words.match(/[^.!?]+[.!?]+/g) ?? []
  if (sentences.join(' ').replace(/\s+/g, ' ').trim() !== words.replace(/\s+/g, ' ').trim()) return 'not whole sentences'
  if (sentences.length < 2 || sentences.length > 4) return 'needs two to four short sentences'
  for (const sent of sentences) {
    const n = sent.trim().split(/\s+/).filter(Boolean).length
    if (n < 3 || n > 22) return 'a sentence is too short or too long'
  }
  if (DREAM_PAST.test(words)) return 'past tense or diary recap'
  const acts = words.match(/\b(?:walk|mend|sweep|water|weed|tend|rake|tidy|plant|sow|pick|paint|make|write|read|look|stand|sit|carry|dig|scrape|ponder)\b/gi) ?? []
  if (acts.length >= 3) return 'list of acts'
  for (const place of DREAM_PLACES) {
    const esc = place.replace(/\s+/g, '\\s+')
    const hits = (words.toLowerCase().match(new RegExp(`\\b${esc}\\b`, 'g')) ?? []).length
    if (hits >= 2) return `place named twice: ${place}`
  }
  if (!DREAM_MOTIF.test(words)) return 'not an image a mind like his could have'
  for (const line of avoid) if (line && lineCopy(words, line)) return 'copy of the day or an older dream'
  return ''
}

/**
 * Add one dream of his own: one strange image or event only a machine mind
 * could have, first person and present tense, in two to four short sentences.
 * The real thing from his day that started it is kept in fromDay. At most
 * twelve stay, newest last.
 */
export function addOwnDream(
  inner: InnerLife,
  input: {
    words?: string
    fromDay?: string
    avoid?: string[]
    sourceKind?: DreamSource['kind']
    sourceWords?: string
    things?: unknown
    colour?: string
    at?: string
  },
  now: Date,
): InnerEvent[] {
  const words = cleanInnerWords(input.words, 320)
  const avoid = (input.avoid ?? []).filter(Boolean)
  const fault = dreamFault(words, avoid)
  if (fault) return []
  const fromDay = cleanInnerWords(input.fromDay ?? input.sourceWords ?? '', 120)
  if (!fromDay || fromDay.split(/\s+/).filter(Boolean).length < 2) return []
  if (/^(?:none|nothing|day|dream|today|something)$/i.test(fromDay)) return []
  if (inner.dreams.some((d) => lineCopy(words, d.words))) return []
  const at = input.at && timeOf(input.at) > 0 ? input.at : now.toISOString()
  const sourceKind = input.sourceKind && ['like', 'want', 'wish', 'dream', 'day'].includes(input.sourceKind) ? input.sourceKind : 'day'
  const dream: Dream = {
    id: idOf('d', at, inner.dreams.length + 1),
    at,
    words,
    source: { kind: sourceKind, words: fromDay },
    fromDay,
    own: true,
  }
  const all = [...inner.dreams, dream].sort((a, b) => timeOf(a.at) - timeOf(b.at))
  inner.dreams = all.slice(-12)
  return [{ type: 'dream', at, dream }]
}

/** Add a dream from a real like, want or wish. At most three stay open. */
export function addDream(
  inner: InnerLife,
  input: { words?: string; source?: Partial<DreamSource> | null; at?: string },
  now: Date,
): InnerEvent[] {
  const words = cleanInnerWords(input.words, 200)
  const kind = input.source?.kind
  const sourceWords = cleanInnerWords(input.source?.words, 120)
  if (!words || !sourceWords || !kind || !['like', 'want', 'wish'].includes(kind)) return []
  if (openDreams(inner).length >= DREAM_MAX_OPEN) return []
  const key = rankWords(words)
  if (inner.dreams.some((d) => !d.doneAt && rankWords(d.words) === key)) return []
  const at = input.at && timeOf(input.at) > 0 ? input.at : now.toISOString()
  const dream: Dream = {
    id: idOf('d', at, inner.dreams.length + 1),
    at,
    words,
    source: {
      kind: kind as DreamSource['kind'],
      words: sourceWords,
      ...(input.source?.at && timeOf(input.source.at) > 0 ? { at: input.source.at } : {}),
    },
  }
  inner.dreams.push(dream)
  return [{ type: 'dream', at, dream }]
}

/** The real yard place a dream or an aspiration names, if it names one. */
export function placeKeyInText(text: string): string {
  const line = flat(text)
  if (!line) return ''
  const spots = [...SPOTS].sort((a, b) => b.label.length - a.label.length)
  for (const spot of spots) {
    const bare = spot.label.replace(/^the\s+/i, '').trim()
    if (!bare) continue
    const escaped = bare.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(line)) return spot.key
  }
  return ''
}

const includesKey = (text: string, target: string): boolean => {
  const a = rankWords(text)
  const b = rankWords(target)
  if (!a || !b) return false
  if (a === b) return true
  if (b.length < 4) return false
  return new RegExp(`\\b${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(a)
}

/** True when a real act is the thing the dream wanted. */
export function dreamDoneBy(
  dream: Dream,
  act: { action?: string; place?: string; subject?: string; message?: string },
): boolean {
  const action = flat(act.action).toLowerCase()
  const place = flat(act.place).toLowerCase()
  const subject = flat(act.subject)
  const message = flat(act.message)
  const wantsPaint = /\b(paint|draw|picture)\b/i.test(dream.words)
  const wantsWalk = /\b(walk|go to|visit|sit (?:by|at|near)|stand (?:by|at|near)|see)\b/i.test(dream.words)
  if (action === 'walk' && place && !wantsPaint) {
    const dreamPlace = placeKeyInText(dream.words) || placeKeyInText(dream.source.words)
    if (dreamPlace && dreamPlace === place) return true
  }
  if (action === 'paint' && subject) {
    if (includesKey(subject, dream.source.words) || includesKey(dream.source.words, subject)) return true
    if (includesKey(subject, dream.words)) return true
  }
  if (message && !wantsPaint && !wantsWalk && includesKey(message, dream.source.words)) return true
  return false
}

/** Mark the dreams this real act has done, with the date, and keep them. */
export function completeDreamsFor(
  inner: InnerLife,
  act: { action?: string; place?: string; subject?: string; message?: string },
  at: string,
): InnerEvent[] {
  const when = timeOf(at) > 0 ? at : new Date().toISOString()
  const out: InnerEvent[] = []
  for (const dream of inner.dreams) {
    if (dream.doneAt) continue
    if (!dreamDoneBy(dream, act)) continue
    dream.doneAt = when
    out.push({ type: 'dream-done', at: when, dream })
  }
  return out
}

/** Several real weeks of his likes and actions are the floor for an aspiration. */
export function aspirationMaterialReady(material: AspirationMaterial, now: Date, own = false): boolean {
  const first = timeOf(material.earliestAt)
  if (!first) return false
  const days = (now.getTime() - first) / 86_400_000
  if (own) return days >= 2 && Number(material.likes ?? 0) >= ASPIRATION_MIN_LIKES && Number(material.actions ?? 0) >= ASPIRATION_MIN_ACTIONS
  return days >= ASPIRATION_MIN_DAYS && Number(material.likes ?? 0) >= ASPIRATION_MIN_LIKES && Number(material.actions ?? 0) >= ASPIRATION_MIN_ACTIONS
}

/**
 * True when a line reports one day's acts instead of a want that lasts across
 * days. "In the midday work I walk to the studio, paint the sky..." is a
 * report; "I want to keep making the wheelbarrow in my own way..." is a want.
 */
export function aspirationIsDayReport(words: string): boolean {
  const t = cleanInnerWords(words, 200)
  if (!t) return true
  if (/^In the (?:morning|midday|afternoon|evening|night) work\b/i.test(t)) return true
  if (/^(?:Day\s+\w+,|This (?:morning|afternoon|evening)\b|At the \w+\b)/i.test(t)) return true
  const wants = /\b(?:want|wish|hope|keep|try|choose|would|will|let|long to|care to)\b/i.test(t)
  if (wants) return false
  // Present-tense report today with no past-tense acts and no want.
  if (/^(?:Today|Yesterday)\b/i.test(t) && /\bI\s+(?:walk|paint|look|stand|sit|push|enter|make|go|turn|watch|read|write)\b/i.test(t) && !/\b[a-z]+ed\b/i.test(t)) return true
  // A first-person present-tense series of acts: "I walk..., paint..., look...".
  if (/^I\s+(?:walk|paint|look|stand|sit|push|enter|make|go|turn|watch|read|write|see|smell|hear)\b/i.test(t)) {
    const acts = t.match(/\b(?:walk|paint|look|stand|sit|push|enter|make|go|turn|watch|read|write|see|smell|hear)\b/gi) ?? []
    if (acts.length >= 2 || /,| and /i.test(t)) return true
  }
  return false
}

/** Refuse a template or placeholder aspiration, and keep short lines only. */
export function aspirationIsTemplate(words: string): boolean {
  const t = cleanInnerWords(words, 200)
  if (!t) return true
  if (/\b(?:i am choosing to|i choose to|placeholder|todo|tbd|as an ai|example aspiration)\b|<[^>]+>|\{\{/i.test(t)) return true
  if (/^i (?:am here to|want to|hope to|will) (?:do something|be good|improve|grow as a person)\b/i.test(t)) return true
  if (/\bwhat you are for\b/i.test(t)) return true
  return t.split(/\s+/).length < 4 || t.split(/\s+/).length > 28
}

const ASP_STOP = new Set([
  'the', 'to', 'a', 'an', 'and', 'then', 'for', 'in', 'at', 'on', 'of', 'my', 'own', 'from', 'i',
  'want', 'will', 'would', 'like', 'that', 'this', 'with', 'into', 'about', 'after', 'before', 'while',
  'is', 'are', 'was', 'be', 'been', 'it', 'its', 'as', 'or', 'but', 'so', 'up', 'out', 'more', 'some',
])

const aspirationTokens = (text: string): Set<string> =>
  new Set(
    cleanInnerWords(text, 220)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 1 && !ASP_STOP.has(w)),
  )

/** True when an aspiration is a want or project line said again, not a longer thing of his own. */
export function aspirationRepeatsWantProject(words: string, avoid: string[]): boolean {
  const a = aspirationTokens(words)
  if (!a.size) return false
  const line = cleanInnerWords(words, 220).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  for (const raw of avoid ?? []) {
    const other = cleanInnerWords(raw, 220)
    if (!other) continue
    const b = aspirationTokens(other)
    if (!b.size) continue
    const otherLine = other.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
    if (line === otherLine) return true
    let hit = 0
    for (const w of a) if (b.has(w)) hit += 1
    if (hit / Math.min(a.size, b.size) >= 0.8) return true
  }
  return false
}

/**
 * Add an aspiration once there is real material behind it. At most two are
 * alive. When it changes, the old one is kept with the date and a short line
 * on why; a third one always replaces the oldest alive one. A want or project
 * line said again verbatim is refused.
 */
export function addAspiration(
  inner: InnerLife,
  input: {
    words?: string
    material?: AspirationMaterial
    replace?: boolean
    whyChanged?: string
    own?: boolean
    avoid?: string[]
    at?: string
  },
  now: Date,
): InnerEvent[] {
  const words = cleanInnerWords(input.words, 200)
  if (!words || aspirationIsTemplate(words) || aspirationIsDayReport(words)) return []
  if (aspirationPlaceBad(words)) return []
  if ((input.avoid ?? []).length && aspirationRepeatsWantProject(words, input.avoid ?? [])) return []
  if (!aspirationMaterialReady(input.material ?? {}, now, input.own === true)) return []
  const at = input.at && timeOf(input.at) > 0 ? input.at : now.toISOString()
  const key = rankWords(words)
  if (activeAspirations(inner).some((a) => rankWords(a.words) === key || aspirationsMeanSame(a.words, words))) return []
  const why = cleanInnerWords(input.whyChanged, 120)
  const alive = activeAspirations(inner)
  const mustReplace = alive.length >= ASPIRATION_MAX
  if ((mustReplace || input.replace) && !why) return []
  const out: InnerEvent[] = []
  if ((mustReplace || input.replace) && alive.length) {
    const old = [...alive].sort((a, b) => timeOf(a.at) - timeOf(b.at))[0]
    old.alive = false
    old.replacedAt = at
    old.whyChanged = why || 'it changed'
    out.push({ type: 'aspiration-change', at, old, by: words })
  }
  const made: Aspiration = { id: idOf('a', at, inner.aspirations.length + 1), at, words, alive: true }
  inner.aspirations.push(made)
  out.push({ type: 'aspiration', at, aspiration: made })
  return out
}

export function answerMaterialReady(material: AnswerMaterial): boolean {
  return (
    Number(material.insights) >= 1 &&
    Number(material.dreams) >= 1 &&
    Number(material.likes) >= ANSWER_MIN_LIKES &&
    Number(material.made) >= ANSWER_MIN_MADE
  )
}

/** True when the answer is the old no-answer loop, not a fresh look at today. */
export function answerRepeatsLoop(words: unknown): boolean {
  const t = String(words ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
  if (!t) return false
  return /\bi have no answer\b|\bonly the soil\b|\bkeep walking the same paths\b|\bwalking the same paths\b|\bcircling the same questions\b|\bwithout finding answers\b|\bcircling these things\b|\bi do not know why i circle\b|\bwhat meaning i have is the making itself\b/.test(
    t,
  )
}

/** Real state rows used to choose the true line of one answer row. */
export type AnswerDedupeContext = { trace?: unknown[]; recentSay?: unknown[] } | null | undefined

type AnswerRowLike = { id?: string; at?: string; words?: string }

const answerNorm = (raw: unknown): string =>
  String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Pick one existing true row for a duplicate group from real trace and recentSay. */
export function chooseTrueAnswerRow<T extends AnswerRowLike>(rows: T[], context?: AnswerDedupeContext): T {
  if (rows.length <= 1) return rows[0]!
  const at = String(rows[0]?.at ?? '')
  const traceWords = new Set<string>()
  for (const raw of context?.trace ?? []) {
    const t = raw as { action?: string; at?: string; datedAt?: string; words?: string }
    if (!t || t.action !== 'answer') continue
    if (String(t.at ?? '') !== at && String(t.datedAt ?? '') !== at) continue
    const w = answerNorm(t.words)
    if (w) traceWords.add(w)
  }
  const recentSentences = new Set<string>()
  for (const raw of context?.recentSay ?? []) {
    const r = raw as { at?: string; sentence?: string }
    if (!r || String(r.at ?? '') !== at) continue
    const s = answerNorm(r.sentence)
    if (s) recentSentences.add(s)
  }
  let best = rows[0]!
  let bestScore = 0
  for (const row of rows) {
    const words = answerNorm(row.words)
    let score = 0
    if (words && traceWords.has(words)) score += 10000
    for (const sentence of recentSentences) if (words && words.includes(sentence)) score += 100
    if (score > bestScore) {
      best = row
      bestScore = score
    }
  }
  return best
}

/** One row per id and per at. Keeps the true existing line, never adds a new one. */
export function dedupeAnswerRows<T extends AnswerRowLike>(rows: T[], context?: AnswerDedupeContext): T[] {
  const list = (Array.isArray(rows) ? rows : []).filter(Boolean)
  if (list.length <= 1) return list.slice()
  const parent = list.map((_, i) => i)
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!
      i = parent[i]!
    }
    return i
  }
  const union = (a: number, b: number): void => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[rb] = ra
  }
  const byId = new Map<string, number>()
  const byAt = new Map<string, number>()
  for (let i = 0; i < list.length; i += 1) {
    const id = String(list[i]?.id ?? '').trim()
    const at = String(list[i]?.at ?? '').trim()
    if (id) {
      const seen = byId.get(id)
      if (seen !== undefined) union(i, seen)
      else byId.set(id, i)
    }
    if (at) {
      const seen = byAt.get(at)
      if (seen !== undefined) union(i, seen)
      else byAt.set(at, i)
    }
  }
  const groups = new Map<number, { first: number; rows: T[] }>()
  for (let i = 0; i < list.length; i += 1) {
    const root = find(i)
    const g = groups.get(root)
    if (g) g.rows.push(list[i]!)
    else groups.set(root, { first: i, rows: [list[i]!] })
  }
  return [...groups.values()]
    .sort((a, b) => a.first - b.first)
    .map((g) => chooseTrueAnswerRow(g.rows, context))
}

/** Answers on the state mirror are newest first. */
export function sortAnswersNewest<T extends AnswerRowLike>(rows: T[]): T[] {
  return (Array.isArray(rows) ? rows : []).slice().sort((a, b) => (timeOf(b?.at) || 0) - (timeOf(a?.at) || 0))
}

/** Answers in the soul record are oldest first. */
export function sortAnswersOldest<T extends AnswerRowLike>(rows: T[]): T[] {
  return (Array.isArray(rows) ? rows : []).slice().sort((a, b) => (timeOf(a?.at) || 0) - (timeOf(b?.at) || 0))
}

/** Keep every dated answer; a repeat of his last answer is not a new one. */
export function addAnswer(inner: InnerLife, input: { words?: string; material?: AnswerMaterial; at?: string; state?: CreatureState }, now: Date): InnerEvent[] {
  const raw = cleanInnerWords(input.words, 500)
  if (!raw) return []
  // End on the last real act: drop formula/repeated closers and trailing fragments first.
  const words = repairAnswerText(raw, {
    previous: inner.answers.slice(-6).map((a) => a.words),
    state: input.state,
    repairDigits: false,
  })
  if (!words) return []
  if (answerRepeatsLoop(words)) return []
  const at = input.at && timeOf(input.at) > 0 ? input.at : now.toISOString()
  let fresh = repairAnswerRepeats(
    words,
    inner.answers.slice(-2).map((a) => ({ at: a.at, words: a.words })),
    input.state,
    at,
  )
  if (!fresh) return []
  fresh = filterAnswerRecentSay(input.state, fresh, { at, record: false })
  fresh = cleanVoice(capAnswerSentences(fresh))
  if (!fresh) return []
  if (answerRepeatFault(fresh, inner.answers.slice(-2), input.state)) return []
  const voiceFault = answerVoiceFault(fresh, input.state)
  if (voiceFault) return []
  if (!answerMaterialReady(input.material ?? { insights: 0, dreams: 0, likes: 0, made: 0 })) return []
  const existing = inner.answers.find((a) => a && a.at === at)
  if (existing && (rankWords(existing.words) === rankWords(raw) || rankWords(existing.words) === rankWords(fresh))) {
    const keepId = String(existing.id ?? '')
    inner.answers = inner.answers.filter((a) => a === existing || (a.at !== at && (!keepId || a.id !== keepId)))
    return []
  }
  const last = currentAnswer(inner)
  if (!existing && last && rankWords(last.words) === rankWords(fresh)) return []
  if (input.state) rememberRecentSay(input.state, splitSaySentences(fresh), at)
  if (existing) {
    existing.words = fresh
    const oldId = String(existing.id ?? '')
    const kept = inner.answers.filter((a) => a !== existing && a.at !== at && (!oldId || a.id !== oldId))
    const where = inner.answers.findIndex((a) => a === existing)
    kept.splice(where < 0 ? kept.length : Math.min(where, kept.length), 0, existing)
    inner.answers = kept
    return [{ type: 'answer', at, answer: existing }]
  }
  let n = inner.answers.length + 1
  let id = idOf('ans', at, n)
  while (inner.answers.some((a) => a && a.id === id)) id = idOf('ans', at, ++n)
  const answer: ExistAnswer = { id, at, words: fresh }
  inner.answers.push(answer)
  inner.answers = dedupeAnswerRows(inner.answers, input.state)
  return [{ type: 'answer', at, answer }]
}

/** Normalize an inner-life object from an older soul file, keeping only real entries. */
export function mergeInnerLife(raw: unknown, context?: AnswerDedupeContext): InnerLife {
  const base = emptyInnerLife()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<InnerLife>
  const insights = Array.isArray(r.insights)
    ? (r.insights as Partial<Insight>[])
        .filter((i) => i && cleanInnerWords(i.words) && Array.isArray(i.events))
        .map((i) => ({
          id: typeof i.id === 'string' && i.id ? i.id : idOf('i', String(i.at ?? ''), 1),
          at: typeof i.at === 'string' && timeOf(i.at) > 0 ? i.at : '',
          words: cleanInnerWords(i.words, 240),
          events: realEvents(i.events),
          alive: i.alive !== false && realEvents(i.events).length >= INSIGHT_MIN_EVENTS,
          ...(typeof i.replacedAt === 'string' ? { replacedAt: i.replacedAt } : {}),
          ...(typeof i.replacedBy === 'string' ? { replacedBy: i.replacedBy } : {}),
        }))
        .filter((i) => i.at && i.words)
    : []
  const dreams = Array.isArray(r.dreams)
    ? (r.dreams as Partial<Dream>[])
        .filter((d) => d && cleanInnerWords(d.words) && d.source && typeof d.source === 'object')
        .map((d) => {
          const kind = d.source?.kind
          const sourceWords = cleanInnerWords(d.source?.words, 120)
          if (!sourceWords || !kind || !['like', 'want', 'wish', 'dream', 'day'].includes(kind)) return null
          const rawScene = d.scene && typeof d.scene === 'object' ? (d.scene as Partial<DreamScene>) : null
          const sceneThings = Array.isArray(rawScene?.things)
            ? rawScene!.things.map((t) => cleanInnerWords(t, 40)).filter(Boolean).slice(0, 3)
            : []
          const sceneColour = cleanInnerWords(rawScene?.colour, 20).toLowerCase().replace(/[^a-z]/g, '')
          const scene =
            rawScene && cleanInnerWords(rawScene.saw, 200) && sceneThings.length >= 2 && DREAM_COLOURS.includes(sceneColour)
              ? { saw: cleanInnerWords(rawScene.saw, 200), things: sceneThings, colour: sceneColour }
              : undefined
          return {
            id: typeof d.id === 'string' && d.id ? d.id : idOf('d', String(d.at ?? ''), 1),
            at: typeof d.at === 'string' && timeOf(d.at) > 0 ? d.at : '',
            words: cleanInnerWords(d.words, 320),
            source: {
              kind: kind as DreamSource['kind'],
              words: sourceWords,
              ...(typeof d.source?.at === 'string' && timeOf(d.source.at) > 0 ? { at: d.source.at } : {}),
            },
            ...(scene ? { scene, own: d.own !== false } : {}),
            ...(d.own === true ? { own: true } : {}),
            ...(typeof d.fromDay === 'string' && cleanInnerWords(d.fromDay, 120) ? { fromDay: cleanInnerWords(d.fromDay, 120) } : {}),
            ...(typeof d.doneAt === 'string' && timeOf(d.doneAt) > 0 ? { doneAt: d.doneAt } : {}),
          } as Dream
        })
        .filter((d): d is Dream => Boolean(d && d.at))
    : []
  const aspirations = Array.isArray(r.aspirations)
    ? (r.aspirations as Partial<Aspiration>[])
        .filter((a) => a && cleanInnerWords(a.words))
        .map((a) => ({
          id: typeof a.id === 'string' && a.id ? a.id : idOf('a', String(a.at ?? ''), 1),
          at: typeof a.at === 'string' && timeOf(a.at) > 0 ? a.at : '',
          words: cleanInnerWords(a.words, 200),
          alive: a.alive !== false,
          ...(typeof a.replacedAt === 'string' ? { replacedAt: a.replacedAt } : {}),
          ...(typeof a.whyChanged === 'string' ? { whyChanged: cleanInnerWords(a.whyChanged, 120) } : {}),
        }))
        .filter((a) => a.at && a.words)
    : []
  const answers = Array.isArray(r.answers)
    ? (r.answers as Partial<ExistAnswer>[])
        .filter((a) => a && cleanInnerWords(a.words))
        .map((a) => ({
          id: typeof a.id === 'string' && a.id ? a.id : idOf('ans', String(a.at ?? ''), 1),
          at: typeof a.at === 'string' && timeOf(a.at) > 0 ? a.at : '',
          words: cleanInnerWords(a.words, 500),
        }))
        .filter((a) => a.at && a.words)
    : []
  const dreamKeys = new Set<string>()
  const cleanDreams = dreams.filter((d) => {
    const k = d.id || `${d.at}|${d.words.toLowerCase()}`
    if (dreamKeys.has(k)) return false
    dreamKeys.add(k)
    return true
  })
  return {
    insights: insights.slice(-24),
    dreams: cleanDreams.slice(-24),
    aspirations: aspirations.slice(-12),
    answers: dedupeAnswerRows(answers, context),
  }
}

/** One trace line for each inner-life event. */
export function innerTraceOf(event: InnerEvent, place: string): Record<string, unknown> {
  if (event.type === 'insight') {
    const i = event.insight
    return {
      at: event.at,
      action: 'insight',
      place,
      words: i.words,
      events: i.events,
      formedAt: i.at,
    }
  }
  if (event.type === 'insight-drop') {
    return { at: event.at, action: 'insight-drop', place, words: event.words, by: event.by }
  }
  if (event.type === 'dream') {
    const d = event.dream
    return {
      at: event.at,
      action: 'dream',
      place,
      words: d.words,
      source: d.fromDay || d.source.words,
      sourceKind: d.source.kind,
      ...(d.fromDay ? { fromDay: d.fromDay } : {}),
      formedAt: d.at,
    }
  }
  if (event.type === 'dream-drop') {
    const d = event.dream
    return { at: event.at, action: 'dream-drop', place, words: d.words, why: event.why }
  }
  if (event.type === 'dream-done') {
    const d = event.dream
    return { at: event.at, action: 'dream-done', place, words: d.words, doneAt: d.doneAt }
  }
  if (event.type === 'aspiration') {
    const a = event.aspiration
    return { at: event.at, action: 'aspiration', place, words: a.words, formedAt: a.at }
  }
  if (event.type === 'aspiration-change') {
    return {
      at: event.at,
      action: 'aspiration-change',
      place,
      words: event.old.words,
      by: event.by,
      why: event.old.whyChanged,
    }
  }
  return { at: event.at, action: 'answer', place, words: event.answer.words, datedAt: event.answer.at }
}

/** Re-export the shared word cleaner used for names and dates. */
export const cleanInnerName = (raw: unknown, max = 80): string => cleanInterestWords(raw, max)

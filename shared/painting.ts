import type { CreatureState, PaletteKey } from './types'
import type { Soul } from './soul'
import { isActLabel } from './words'
import { moodOf } from './mood'
import { worldPlaces, worldObjects, placeLabelOf } from './places'
import {
  SUBJECT_KEYS,
  SUBJECT_WORDS,
  isCoreSubject,
  isPaintLook,
  lookForSubject,
  isMapSceneSubject,
  isGenericMapSubject,
  paintTimeFitsHour,
  type PaintLook,
} from './subjects'
import type { Made, PaintStop } from './zoo'

export { isMapSceneSubject, isGenericMapSubject } from './subjects'

/**
 * What he paints, and where the subject came from.
 *
 * Corbin's words: "also his art should be up to him not just what he can see on
 * the map have him draw what he's thinking about or what he likes". The place
 * list is one source among several, and never the default. Before a painting the
 * easel reads his own inner shelves, in his own words:
 *
 *   thought  his current thought and his last few thoughts (thoughtLog)
 *   wonder   what he wondered about (the wonders shelf)
 *   like     what he liked, and why (the LIKE shelf)
 *   learned  what he found out and tried, and how it felt (the LEARNED shelf)
 *   want     his wishes, and what he asked for (the WANT shelf)
 *   person   things Corbin said to him that stuck
 *   art      earlier paintings he judged well (and ones to leave alone)
 *   yard     the map: the last resort, not the first choice
 *
 * Nothing here is random or invented. Every candidate is a real line from the
 * state or the soul, cut to a short subject in his words. A thing that is not
 * in the yard state is marked `imagined: true`, and the crayon draws it as he
 * imagines it. The repeat rule is here: if the last three came from the same
 * shelf, that shelf is blocked, and any subject or look already painted in the
 * last eight paintings is left alone when a fresh subject exists. Yard and map
 * objects are the last choice, after the inner shelves.
 */

export type PaintShelf = 'thought' | 'dream' | 'self' | 'wonder' | 'memory' | 'like' | 'learned' | 'want' | 'person' | 'art' | 'yard' | 'own'

export type PaintSource = {
  shelf: PaintShelf
  /** the real shelf line, thought, wish or words he used */
  words: string
  /** why he chose it, in his own words or the shelf's own reason */
  why: string
  /** true when the thing is not in the yard state; drawn as he imagines it */
  imagined: boolean
  /** the subject as it will be named on the painting, from his own words */
  subject: string
  /** the shape family the crayon draws it as */
  look: PaintLook
  /** true when the subject is himself */
  self?: boolean
  /** one or two plain sentences of what he saw in his head before drawing */
  seeing?: string
  /** the plan he wrote before drawing: the shapes that make the subject read */
  plan?: string[]
  /** his own keep or drop choice on an unjudged picture, with his reason */
  decision?: { choice: 'keep' | 'drop'; reason: string; at: string }
  at?: string
  mood?: string
  feeling?: string
}

export type SubjectChoice = PaintSource & {
  mood: string
  moodLine: string
  feeling: string
  felt: Record<string, number>
}

export const PAINT_SHELVES: PaintShelf[] = ['thought', 'dream', 'self', 'wonder', 'memory', 'like', 'learned', 'want', 'person', 'art', 'yard', 'own']

const SHELF_ORDER: PaintShelf[] = ['thought', 'dream', 'self', 'wonder', 'memory', 'like', 'learned', 'want', 'person', 'art', 'yard', 'own']

const SHELF_BASE: Record<PaintShelf, number> = {
  thought: 95,
  dream: 92,
  self: 40,
  wonder: 90,
  memory: 84,
  like: 84,
  learned: 80,
  want: 76,
  person: 72,
  art: 62,
  yard: 12,
  own: 0,
}

type Raw = {
  shelf: PaintShelf
  subject: string
  words: string
  why: string
  at?: string
  look?: PaintLook
  imagined?: boolean
  self?: boolean
  rank?: number
}

const cleanLine = (raw: unknown): string =>
  typeof raw === 'string' ? raw.replace(/\s+/g, ' ').replace(/^["'“”]+|["'“”]+$/g, '').trim() : ''

const flatWords = (raw: string): string =>
  cleanLine(raw)
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const stripArticle = (raw: string): string => raw.replace(/^(?:a|an|the)\s+/i, '').trim()

const singular = (word: string): string => (word.length > 3 && /[^s]s$/.test(word) && !/ss$/.test(word) ? word.slice(0, -1) : word)

const wordTokens = (raw: string): string[] =>
  stripArticle(flatWords(raw))
    .split(' ')
    .filter(Boolean)
    .map((w, i, all) => (i === all.length - 1 ? singular(w) : w))

const sameWords = (a: string, b: string): boolean => {
  const x = wordTokens(a).join(' ')
  const y = wordTokens(b).join(' ')
  return Boolean(x && y && x === y)
}

const subjectKeyOf = (raw: string): string => wordTokens(raw).join(' ') || flatWords(raw)

/** Yard and map things: real, but the last choice for a painting subject. */
const YARD_MAP_WORDS = new Set([
  'yard',
  'journal',
  'journaling',
  'netcafe',
  'cafe',
  'internet',
  'house',
  'porch',
  'board',
  'noticeboard',
  'jetty',
  'seat',
  'bench',
  'workbench',
  'pond',
  'tree',
  'garden',
  'studio',
  'greenhouse',
  'fire',
  'pit',
  'crate',
  'roost',
  'rope',
  'mooring',
  'path',
  'footbridge',
  'bridge',
  'street',
  'park',
  'sandbox',
  'reed',
  'stone',
  'pot',
  'ladder',
])

/** A failed subject+look is stopped for the rest of the day after two failed tries. */
export function paintSubjectKey(raw: string): string {
  const tidy = tidySubject(raw, 5)
  return subjectKeyOf(tidy || raw)
}

export function paintFailuresToday(
  state: CreatureState,
  subject: string,
  look: string,
  now: Date = new Date(),
): number {
  const day = now.toISOString().slice(0, 10)
  const key = paintSubjectKey(subject)
  return (state.paintTries ?? []).filter(
    (t) =>
      t &&
      !t.passed &&
      t.outcome !== 'unjudged' &&
      t.verdict !== 'unjudged' &&
      String(t.at ?? '').slice(0, 10) === day &&
      paintSubjectKey(t.subject ?? '') === key &&
      String(t.look ?? '') === String(look ?? ''),
  ).length
}

export function paintBlockedToday(
  state: CreatureState,
  subject: string,
  look: string,
  now: Date = new Date(),
): boolean {
  return paintFailuresToday(state, subject, look, now) >= 2
}

/** How many same-subject pictures missed their blind name today. */
export function paintBlindMissesToday(
  state: CreatureState,
  subject: string,
  now: Date = new Date(),
): number {
  const day = now.toISOString().slice(0, 10)
  const key = paintSubjectKey(subject)
  const made = ((state as unknown as { made?: Made[] }).made ?? []) as Made[]
  return made.filter(
    (m) =>
      m &&
      m.kind === 'painting' &&
      paintSubjectKey(String(m.source?.subject ?? m.subject ?? m.title ?? '')) === key &&
      m.drawing?.named === false &&
      String(m.at ?? '').slice(0, 10) === day,
  ).length
}

/** True once a subject has missed its blind name three times today. */
export function paintStoppedByBlind(
  state: CreatureState,
  subject: string,
  now: Date = new Date(),
): boolean {
  return paintBlindMissesToday(state, subject, now) >= 3
}

/** The readable stop record for one subject today, if it is stopped. */
export function paintStopToday(
  state: CreatureState,
  subject: string,
  now: Date = new Date(),
): PaintStop | null {
  const key = paintSubjectKey(subject)
  const date = now.toISOString().slice(0, 10)
  return (state.paintStops ?? []).find((s) => s && s.subjectKey === key && s.date === date) ?? null
}

/** Write one readable stop record into the state, once per subject per day. */
export function recordPaintStop(
  state: CreatureState,
  subject: string,
  now: Date = new Date(),
  opts: { misses?: number; lastGuess?: string; lastTitle?: string; instead?: string; reason?: string } = {},
): PaintStop {
  const date = now.toISOString().slice(0, 10)
  const key = paintSubjectKey(subject)
  const made = ((state as unknown as { made?: Made[] }).made ?? []) as Made[]
  const rows = [...made].reverse().filter(
    (m) =>
      m &&
      m.kind === 'painting' &&
      paintSubjectKey(String(m.source?.subject ?? m.subject ?? m.title ?? '')) === key &&
      m.drawing?.named === false &&
      String(m.at ?? '').slice(0, 10) === date,
  )
  const last = rows[0]
  const stop: PaintStop = {
    at: now.toISOString(),
    ...(typeof state.day === 'number' ? { day: state.day } : {}),
    date,
    subject: tidySubject(subject, 5) || subject,
    subjectKey: key,
    misses: Math.max(3, Math.floor(Number(opts.misses ?? rows.length)) || rows.length),
    lastGuess: String(opts.lastGuess ?? last?.drawing?.guess ?? ''),
    ...(opts.lastTitle ?? last?.title ? { lastTitle: String(opts.lastTitle ?? last?.title) } : {}),
    reason: opts.reason ?? `three blind misses in a row; ${tidySubject(subject, 5) || subject} is out for the rest of the day`,
    ...(opts.instead ? { instead: opts.instead } : {}),
  }
  const list = [...(state.paintStops ?? [])]
  const idx = list.findIndex((s) => s && s.subjectKey === key && s.date === date)
  if (idx >= 0) list[idx] = { ...list[idx], ...stop }
  else list.push(stop)
  state.paintStops = list.slice(-30)
  return idx >= 0 ? list[idx]! : stop
}

/** At tick start, write stop records for subjects already three misses deep today. */
export function repairPaintStops(state: CreatureState, now: Date = new Date()): PaintStop[] {
  const date = now.toISOString().slice(0, 10)
  const made = ((state as unknown as { made?: Made[] }).made ?? []) as Made[]
  const keys = new Map<string, string>()
  for (const m of made) {
    if (!m || m.kind !== 'painting' || String(m.at ?? '').slice(0, 10) !== date) continue
    if (m.drawing?.named !== false) continue
    const subject = String(m.source?.subject ?? m.subject ?? m.title ?? '')
    const key = paintSubjectKey(subject)
    if (key) keys.set(key, subject)
  }
  const written: PaintStop[] = []
  for (const subject of keys.values()) {
    if (paintBlindMissesToday(state, subject, now) < 3) continue
    if (paintStopToday(state, subject, now)) continue
    written.push(recordPaintStop(state, subject, now))
  }
  return written
}

/** After the eyes do not answer, no new paint try starts during this wait. */
export const PAINT_EYES_COOLDOWN_MS = 35 * 60_000

/** A picture that waits longer than this on the easel is cleared, never kept forever. */
export const PAINT_PENDING_MAX_MS = 45 * 60_000

/** The most drawings kept while the judge is unreachable. */
export const PAINT_QUEUE_MAX = 10
/** The first wait before the judge retries the oldest queued drawing. */
export const PAINT_QUEUE_BASE_MS = 20 * 60_000
/** The longest wait between queued judge tries. */
export const PAINT_QUEUE_MAX_GAP_MS = 2 * 60 * 60_000

/** True while the eyes are down and the wait for them has not ended yet. */
export function paintEyesPaused(state: CreatureState, now: Date = new Date()): boolean {
  const until = Date.parse(String(state.paintWaitUntil ?? ''))
  return Number.isFinite(until) && until > now.getTime()
}

/** True once a pending drawing has waited its full 45 minutes for the eyes. */
export function paintPendingExpired(state: CreatureState, now: Date = new Date()): boolean {
  const pending = state.paintPending
  if (!pending?.drawing) return false
  const at = Date.parse(String(pending.at ?? ''))
  return Number.isFinite(at) && now.getTime() - at >= PAINT_PENDING_MAX_MS
}

/** True while a pending picture or the eyes' wait really blocks the easel. */
export function paintPendingBlocks(state: CreatureState, now: Date = new Date()): boolean {
  if (state.paintPending?.drawing) return !paintPendingExpired(state, now)
  return paintEyesPaused(state, now)
}

function isYardMapSubject(raw: string, _look?: string): boolean {
  if (isMapSceneSubject(raw)) return true
  const tokens = wordTokens(raw)
  return tokens.some((word) => YARD_MAP_WORDS.has(word))
}

const GENERIC = new Set([
  'a',
  'an',
  'the',
  'it',
  'that',
  'this',
  'thing',
  'things',
  'something',
  'anything',
  'nothing',
  'stuff',
  'lot',
  'lots',
  'bit',
  'picture',
  'pictures',
  'painting',
  'paintings',
  'image',
  'images',
  'drawing',
  'drawings',
  'photo',
  'canvas',
  'row',
  'pile',
  'stack',
  'act',
  'action',
  'step',
  'job',
  'task',
  'move',
  'lap',
  'turn',
  'time',
  'way',
  'part',
  'one',
  'kind',
  'sort',
  'look',
  'space',
  'place',
  'here',
  'there',
  'something from',
  'examine',
  'follow',
  'ponder',
  'wonder',
  'scrape',
  'shift',
  'mend',
  'picklegacy',
  'sweepash',
  'pickgreens',
  'walk',
  'sit',
  'write',
  'tidy',
  'carry',
  'pickup',
  'sculpt',
  'lookup',
  'readback',
  'pots',
])

/** Verb and doing words never belong in a paint subject, the same as a wonder name. */
const PAINT_VERB_WORDS = new Set([
  'write', 'writes', 'wrote', 'written',
  'go', 'goes', 'went', 'gone', 'going',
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
  'back', 'backs', 'backed',
  'move', 'moves', 'moved', 'moving',
  'spread', 'spreads', 'spreading',
  'get', 'gets', 'getting', 'got', 'gotten',
  'straight',
  'change', 'changes', 'changed', 'changing',
  'shift', 'shifts', 'shifted', 'shifting',
  'sway', 'sways', 'swayed', 'swaying',
  'stir', 'stirs', 'stirred', 'stirring',
  'glow', 'glows', 'glowed', 'glowing',
  'shine', 'shines', 'shone', 'shining',
  'fall', 'falls', 'fell', 'fallen', 'falling',
  'rise', 'rises', 'rose', 'risen', 'rising',
  'drift', 'drifts', 'drifted', 'drifting',
  'bend', 'bends', 'bent', 'bending',
  'wave', 'waves', 'waved', 'waving',
  'flutter', 'flutters', 'fluttered', 'fluttering',
  'tremble', 'trembles', 'trembled', 'trembling',
  'shake', 'shakes', 'shook', 'shaken', 'shaking',
  'bloom', 'blooms', 'bloomed', 'blooming',
  'fade', 'fades', 'faded', 'fading',
  'flicker', 'flickers', 'flickered', 'flickering',
  'shimmer', 'shimmers', 'shimmered', 'shimmering',
  'sparkle', 'sparkles', 'sparkled', 'sparkling',
  'flow', 'flows', 'flowed', 'flowing',
  'roll', 'rolls', 'rolled', 'rolling',
  'spin', 'spins', 'spun', 'spinning',
  'dance', 'dances', 'danced', 'dancing',
  'breathe', 'breathes', 'breathed', 'breathing',
  'wake', 'wakes', 'woke', 'woken', 'waking',
  'darken', 'darkens', 'darkened', 'darkening',
  'brighten', 'brightens', 'brightened', 'brightening',
  'begin', 'begins', 'began', 'begun', 'beginning',
  'start', 'starts', 'started', 'starting',
  'stop', 'stops', 'stopped', 'stopping',
  'continue', 'continues', 'continued', 'continuing',
  'appear', 'appears', 'appeared', 'appearing',
  'disappear', 'disappears', 'disappeared', 'disappearing',
  'melt', 'melts', 'melted', 'melting',
  'freeze', 'freezes', 'froze', 'frozen', 'freezing',
  'burn', 'burns', 'burned', 'burnt', 'burning',
  'break', 'breaks', 'broke', 'broken', 'breaking',
  'hide', 'hides', 'hid', 'hidden', 'hiding',
  'sing', 'sings', 'sang', 'sung', 'singing',
  'hum', 'hums', 'hummed', 'humming',
  'push', 'pushes', 'pushed', 'pushing',
  'run', 'runs', 'ran', 'running',
  'fly', 'flies', 'flew', 'flown', 'flying',
  'play', 'plays', 'played', 'playing',
  'wait', 'waits', 'waited', 'waiting',
])

/** Real nouns ending in -ing or -ed that are allowed in a paint subject. */
const PAINT_ING_ED_NOUNS = new Set([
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

const PAINT_ING_ED_PHRASES: string[][] = [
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

const paintKnownIndices = (words: string[]): Set<number> => {
  const out = new Set<number>()
  for (const phrase of PAINT_ING_ED_PHRASES) {
    for (let i = 0; i + phrase.length <= words.length; i++) {
      if (phrase.every((p, j) => words[i + j] === p)) {
        for (let j = 0; j < phrase.length; j++) out.add(i + j)
      }
    }
  }
  return out
}

/** Things that are only a medium, a look, a gesture or a place, never a thing to draw. */
const PAINT_NOT_A_THING = new Set([
  'place', 'time', 'way', 'part', 'thing', 'things', 'lot', 'bit', 'row', 'pile', 'stack', 'lap', 'turn',
  'moment', 'day', 'days', 'morning', 'evening', 'night', 'act', 'acts', 'picture', 'pictures', 'painting', 'paintings',
  'drawing', 'drawings', 'image', 'images', 'photo', 'photos', 'canvas', 'look', 'looks', 'watercolor',
  'watercolour', 'colour', 'color', 'paint', 'art', 'artwork',
])

/** Material, wash, colour and picture-part words never name the thing painted. */
const PAINT_MATERIAL_OR_PART = new Set([
  'wash', 'washes', 'watercolor', 'watercolors', 'watercolour', 'watercolours',
  'colour', 'colours', 'color', 'colors', 'pigment', 'pigments', 'ink', 'inks', 'paint', 'paints',
  'band', 'bands', 'edge', 'edges', 'patch', 'patches', 'part', 'parts', 'piece', 'pieces',
  'section', 'sections', 'strip', 'strips', 'stripe', 'stripes', 'area', 'areas',
])

const PAINT_COLOUR_WORDS = new Set([
  'red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'white', 'black', 'grey', 'gray',
  'brown', 'gold', 'golden', 'silver', 'violet', 'indigo', 'turquoise',
])

/** Event and abstraction heads are never a thing he can see and draw. */
const PAINT_ABSTRACT_HEADS = new Set([
  'change', 'changes', 'changing', 'movement', 'motion', 'event', 'events', 'instant', 'second', 'minute',
  'hour', 'times', 'point', 'points', 'quiet', 'silence', 'stillness', 'peace', 'calm', 'calmness', 'beauty',
  'truth', 'meaning', 'reason', 'reasons', 'idea', 'ideas', 'thought', 'thoughts', 'memory', 'memories',
  'feeling', 'feelings', 'mood', 'moods', 'hope', 'hopes', 'joy', 'wonder', 'curiosity', 'love', 'dream',
  'dreams', 'wish', 'wishes', 'story', 'stories', 'question', 'questions', 'answer', 'answers', 'life',
  'death', 'space', 'nothing', 'everything', 'sound', 'sounds', 'noise', 'noises', 'smell', 'smells',
  'taste', 'warmth', 'cold', 'coolness', 'darkness', 'brightness', 'energy', 'power', 'force', 'magic',
  'spirit', 'soul', 'mind', 'heart', 'amount', 'level', 'glow', 'flicker', 'shimmer', 'sparkle', 'shift',
  'dawn', 'midday', 'noon', 'afternoon', 'dusk', 'sunrise', 'sunset',
])

/** Trailing doing words that can be cut from a stored subject without losing the thing. */
const PAINT_TRAILING_VERBS = new Set([
  'move', 'moves', 'sway', 'sways', 'stir', 'stirs', 'glow', 'glows', 'shine', 'shines', 'fall', 'falls',
  'rise', 'rises', 'drift', 'drifts', 'bend', 'bends', 'wave', 'waves', 'flutter', 'flutters', 'tremble',
  'trembles', 'shake', 'shakes', 'bloom', 'blooms', 'dance', 'dances', 'flicker', 'flickers', 'shimmer',
  'shimmers', 'sparkle', 'sparkles', 'flow', 'flows', 'roll', 'rolls', 'spin', 'spins', 'play', 'plays',
  'sing', 'sings', 'hum', 'hums', 'wait', 'waits', 'grow', 'grows',
  'spread', 'spreads', 'straight', 'get', 'gets', 'got',
  'give', 'gives', 'gave',
])

const isGenericSubject = (raw: string): boolean => {
  const words = stripArticle(flatWords(raw)).split(' ').filter(Boolean)
  if (!words.length) return true
  if (words.every((w) => GENERIC.has(w))) return true
  if (GENERIC.has(words[0]) && words.length <= 2) return true
  return false
}

/** Link words that leave a subject hanging when they end a phrase. */
const SUBJECT_LINKS = new Set([
  'of', 'in', 'on', 'at', 'to', 'with', 'for', 'from', 'into', 'onto', 'by', 'and', 'or', 'but', 'that', 'this',
  'as', 'along', 'across', 'around', 'round', 'through', 'toward', 'towards', 'over', 'under', 'behind', 'beside',
  'near', 'inside', 'outside', 'without', 'within', 'beyond', 'past', 'before', 'after', 'while', 'when', 'because',
])

/** Heads that make no whole subject without their own object, like "the line". */
const SUBJECT_NEEDS_OBJECT = new Set([
  'line', 'edge', 'top', 'bottom', 'side', 'middle', 'centre', 'center', 'end', 'part', 'piece', 'kind', 'type', 'sort',
])

/** Things that take "the" as their simple article when no article was spoken. */
const SUBJECT_UNIQUE = new Set([
  'water', 'sky', 'rain', 'snow', 'sand', 'soil', 'earth', 'grass', 'ground', 'sun', 'moon', 'wind', 'pond', 'lake',
  'sea', 'river', 'street', 'yard', 'park', 'garden', 'house', 'studio', 'journal', 'greenhouse', 'workbench', 'jetty',
])

/** One simple article for a whole noun phrase when his words left it out. */
const withSimpleArticle = (raw: string): string => {
  const text = cleanLine(raw).toLowerCase()
  if (!text) return ''
  if (/^(?:a|an|the)\s+/.test(text)) return text
  const words = text.split(' ').filter(Boolean)
  const first = words[0] ?? ''
  if (!first) return ''
  const plural = first.length > 3 && /[^s]s$/.test(first) && !/ss$/.test(first)
  if (SUBJECT_UNIQUE.has(first) || plural) return `the ${text}`
  return `${/^[aeiou]/i.test(first) ? 'an' : 'a'} ${text}`
}

/**
 * A whole short subject phrase: a full noun phrase with a simple article, no
 * dangling link word, and no made-up head. It cuts to the real phrase, adds only
 * a missing article or a known complement ("a bucket full of sand"), and never
 * returns a fragment such as "the line", "a full bucket along" or
 * "common type of sand".
 */
export function tidySubject(raw: unknown, maxWords = 4, objectHint = ''): string {
  let line = cleanLine(raw).toLowerCase()
  if (!line) return ''
  line = line.replace(/[.!?,;:]+$/g, '')
  // A self portrait is a real subject in his own word, never "a myself".
  if (/^(?:(?:a|an|the)\s+)?(?:myself|self[- ]?portrait|my own face)\b/i.test(line)) return 'myself'
  // A wonder or question fragment ("how the light falls", "a how the light")
  // is not a thing; the caller extracts the real thing inside it instead.
  if (/^(?:(?:a|an|the)\s+)?(?:how|what|why|when|where|who|which)\b/i.test(line)) return ''
  line = line.split(/[,.;:!?·|]/)[0]
  // "the yard as the sun went down" cuts at the joining word "as" too
  line = line.split(/\s+as\b\s+.*$/i)[0]
  // "I walked the yard" keeps only the noun phrase, never the telling verb
  if (/^(?:i|we|he|she|they|you)\s+\S+\b/i.test(line)) {
    const phrase = line.match(/\b((?:a|an|the)\s+[a-z][a-z-]*(?:\s+[a-z][a-z-]*){0,3})/)
    if (phrase) line = phrase[1]
  }
  // an action phrase ("carried a full bucket along the edge") starts at its thing
  if (!/^(?:a|an|the)\s+/.test(line)) {
    const first = line.split(' ')[0] ?? ''
    if (PAINT_VERB_WORDS.has(first) || /(?:ed|ing)$/.test(first)) {
      const phrase = line.match(/\b((?:a|an|the)\s+[a-z][a-z-]*(?:\s+[a-z][a-z-]*){0,4})/)
      if (phrase) line = phrase[1]
    }
  }
  // a clause after a verb or a joining word is not the thing itself
  line = line.split(
    /\s+(?:in|into|onto|on|at|with|for|from|to|until|by|and|but|that|which|where|while|when|because|out|under|over|behind|beside|along|across|past|through|toward|towards|before|after|again|around|round|near|inside|outside|without|within|beyond)\b\s+.*$/i,
  )[0]
  // a thing followed by what it is or does ("the seed is small") is only the thing
  line = line.split(
    /\s+(?:is|are|was|were|be|been|being|has|have|had|will|would|can|could|should|may|might|must|do|does|did|looks?|seems?|feels?|sits?|stands?|grows?|growing|lying|sitting|standing)\b\s+.*$/i,
  )[0]
  line = line
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''))
    .filter(Boolean)
    .join(' ')
  // "to a new place", "in the pot": a place phrase is not a thing to paint
  if (/^(?:to|in|into|on|at|from|with|for|by|over|under|near|beside|behind|across|through|around|about|of)\b/i.test(line)) return ''
  const filler = new Set([
    'a',
    'an',
    'the',
    'my',
    'of',
    'as',
    'in',
    'on',
    'at',
    'to',
    'with',
    'for',
    'and',
    'or',
    'but',
    'from',
    'into',
    'by',
    'that',
    'this',
    'is',
    'was',
    'are',
    'were',
    'it',
    'its',
    'along',
    'onto',
    'toward',
    'towards',
    'near',
    'inside',
    'outside',
    'without',
    'within',
    'beyond',
  ])
  let words = line.split(' ').filter(Boolean)
  while (words.length > 1 && filler.has(words[words.length - 1])) words.pop()
  // a leading joining word or preposition left by the cut is not the subject
  const leading = new Set(['as', 'at', 'of', 'and', 'in', 'to', 'with', 'on', 'for', 'from', 'into', 'by', 'but', 'or', 'that', 'this', 'along', 'onto', 'toward', 'towards', 'near', 'inside', 'outside', 'without', 'within', 'beyond'])
  while (words.length > 1 && leading.has(words[0])) words.shift()
  while (words.length > 1 && filler.has(words[words.length - 1])) words.pop()
  // trailing time and manner words are not part of the thing
  const tail = new Set(['today', 'tonight', 'tomorrow', 'yesterday', 'now', 'next', 'then', 'again', 'too', 'only', 'still', 'just', 'very', 'quite', 'really', 'some', 'any', 'more', 'most', 'here', 'there', 'soon', 'later', 'once', 'twice'])
  while (words.length > 1 && tail.has(words[words.length - 1])) words.pop()
  if (words.length && words.every((w) => filler.has(w) || ['as', 'today', 'tonight', 'tomorrow', 'yesterday', 'now', 'here', 'there'].includes(w))) return ''
  // a trailing doing word that only describes the thing ("the reeds swaying")
  // is dropped so the thing itself stays; a doing word inside the phrase is
  // refused, the same way a wonder name refuses a verb
  const known = paintKnownIndices(words)
  while (words.length > 1) {
    const last = words[words.length - 1]
    if (/(?:ing|ed)$/.test(last) && !PAINT_ING_ED_NOUNS.has(last) && !known.has(words.length - 1)) words.pop()
    else break
  }
  // a verb word ends the noun phrase: a clause after it is cut off when a real
  // thing still follows ("a paper boat hold a candle" keeps "a paper boat").
  // A phrase that ends on a verb ("the block needs", "a closer look") is refused.
  for (let i = 0; i < words.length; i++) {
    if (known.has(i)) continue
    const w = words[i]
    if (!PAINT_VERB_WORDS.has(w) && !(/(?:ing|ed)$/.test(w) && !PAINT_ING_ED_NOUNS.has(w))) continue
    const rest = words.slice(i + 1).filter((x) => !filler.has(x) && !['as', 'today', 'tonight', 'tomorrow', 'yesterday', 'now', 'here', 'there'].includes(x))
    if (!rest.length) return ''
    words = words.slice(0, i)
    break
  }
  if (maxWords > 0 && words.length > maxWords) {
    // never cut inside the thing's own "of ..." tail: the last word must not be
    // a link such as "the" or "of"
    let width = maxWords
    while (
      width < words.length &&
      width < maxWords + 2 &&
      (SUBJECT_LINKS.has(words[width - 1]) || filler.has(words[width - 1]))
    )
      width += 1
    words = words.slice(0, width)
  }
  while (words.length > 1 && (filler.has(words[words.length - 1]) || SUBJECT_LINKS.has(words[words.length - 1]))) words.pop()
  // "a full bucket" is a whole thing with its sand: "a bucket full of sand"
  const full = words.join(' ').match(/^(a|an|the)\s+full\s+([a-z-]+)$/)
  if (full) {
    const hint = stripArticle(cleanLine(objectHint).toLowerCase())
    const cleanHint = hint && hint.split(' ').length <= 2 && !/\b(?:edge|mound|sandbox)\b/.test(hint) ? hint : ''
    const noun = full[2]
    const ofWhat = noun === 'bucket' ? cleanHint || 'sand' : cleanHint
    if (ofWhat) words = `${full[1]} ${noun} full of ${ofWhat}`.split(' ').map((w) => w.trim()).filter(Boolean)
  }
  let out = words.join(' ').trim()
  if (!out) return ''
  // a material, a wash, a colour, a band, an edge, a patch or a part of a
  // picture is not the thing he painted.
  if (words.some((w) => PAINT_MATERIAL_OR_PART.has(w))) return ''
  // a bare head waiting for its object ("the line") is not a whole subject
  const bareWords = stripArticle(out).split(' ').filter(Boolean)
  if (bareWords.length && bareWords.every((w) => PAINT_COLOUR_WORDS.has(w) || filler.has(w))) return ''
  if (PAINT_COLOUR_WORDS.has(bareWords[bareWords.length - 1] ?? '')) return ''
  if (bareWords.length === 1 && SUBJECT_NEEDS_OBJECT.has(bareWords[0])) return ''
  // a head word like "place", "time" or "thing" is not a thing to paint;
  // the drawn library's compound names (a bean row, a seed tray) are real things
  const compound = bareWords.join(' ')
  const allowCompound = compound === 'bean row' || compound === 'seed tray'
  const head = bareWords[bareWords.length - 1] ?? ''
  if (!allowCompound && (PAINT_NOT_A_THING.has(head) || PAINT_ABSTRACT_HEADS.has(head))) return ''
  // a phrase that starts with a bare noun gets one simple article
  if (!/^(a|an|the)\s+/i.test(out)) out = withSimpleArticle(out)
  if (isGenericSubject(out)) return ''
  const bare = stripArticle(out)
  if (!bare || bare.length < 2) return ''
  if (!/^(a|an|the)\s+/i.test(out) && /^(wondered|paint|drew|looked|look|saw|see|watched|made|built)\b/i.test(out)) return ''
  return out
}

/** Adjectives and view words that are not part of a thing's plain name. */
const STRAY_PAINT_WORDS = new Set([
  'wide', 'close', 'up', 'low', 'down', 'left', 'right', 'above', 'dark', 'bright', 'dim', 'pale', 'high',
])

/** A plain name of the thing he drew: no trailing count, view word or mark. */
export function cleanPaintName(raw: unknown): string {
  let text = cleanLine(raw)
    .replace(/\bCurbin\b/g, 'Corbin')
    .replace(/\bcurbin\b/g, 'Corbin')
    .replace(/[*_#`"]/g, '')
    .replace(/[.,;:!?]+$/g, '')
    .replace(/^(?:from\s+(?:the\s+)?(?:left|right|above|low down|low|below|high|away)|close up|wide)\s+/i, '')
    .replace(/\s+in a wide(?:\s+in a wide)+(?:\s+view)?(?:\s+with\s+(?:a|an|the)\s+[a-z]+)?$/i, '')
    .replace(/\s+in a wide$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  let words = text.split(/\s+/).filter(Boolean)
  words = words.filter((w) => !/^\d+$/.test(w))
  while (words.length > 2 && STRAY_PAINT_WORDS.has(words[0]!.toLowerCase()) && /^(?:the|a|an)$/i.test(words[1]!)) words.shift()
  while (
    words.length >= 3 &&
    /^(?:the|a|an)$/i.test(words[0]!) &&
    STRAY_PAINT_WORDS.has(words[1]!.toLowerCase()) &&
    !STRAY_PAINT_WORDS.has(words[words.length - 1]!.toLowerCase())
  ) {
    words.splice(1, 1)
  }
  return words.join(' ').replace(/\s+/g, ' ').trim()
}

/**
 * True when a raw name is a short noun phrase for a real thing. Verb clauses,
 * glued article fragments ("a how ...", "a common type of ..."), adjectives
 * with no noun, dangling view words and bare numbers are refused before storage.
 */
export function paintNameAccepted(raw: unknown, maxWords = 6): boolean {
  const line = cleanLine(raw).replace(/[*_#`"]/g, '').replace(/[.,;:!?]+$/g, '').trim()
  if (!line) return false
  const lower = line.toLowerCase()
  if (/\b\d+\b/.test(lower)) return false
  if (/^(?:i|we|he|she|they|you)\b/i.test(lower)) return false
  if (/^(?:(?:a|an|the)\s+)?(?:how|what|why|when|where|who|which)\b/i.test(lower)) return false
  if (/^(?:wide|close|low|high|dark|bright|dim|pale|some|few|many|several|most|all)\b/i.test(lower)) return false
  if (/\b(?:type|kind|sort)\s+of\b/i.test(lower)) return false
  const words = lower.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)
  const last = words[words.length - 1] ?? ''
  if (words.length === 2 && /^(?:a|an|the)$/i.test(words[0] ?? '') && new Set(['common', 'new', 'old', 'big', 'small', 'red', 'blue', 'green', 'dark', 'full', 'empty', 'nice', 'good', 'bad', 'real', 'plain', 'little', 'young', 'long', 'short', 'quiet', 'still', 'warm', 'cold']).has(last))
    return false
  if (words.length > 1 && (SUBJECT_LINKS.has(last) || PAINT_VERB_WORDS.has(last) || PAINT_TRAILING_VERBS.has(last))) return false
  const tidy = tidySubject(line, maxWords)
  if (tidy) return true
  const cleaned = cleanPaintName(line)
  if (!cleaned || cleaned === line) return false
  const cleanedTidy = tidySubject(cleaned, maxWords)
  return Boolean(cleanedTidy)
}

/** A strict drawable subject from a raw phrase, or empty when refused. */
export function paintSubjectAccepted(raw: unknown, maxWords = 5): string {
  const line = cleanLine(raw)
  if (!line) return ''
  if (!paintNameAccepted(line, maxWords)) return ''
  const tidy = tidySubject(line, maxWords)
  return tidy && paintNameAccepted(tidy, maxWords) ? tidy : ''
}

/**
 * Repair a stored or captured phrase into a plain accepted name from its own
 * words: strips a glued wh fragment, a pronoun clause, a type/kind phrase, a
 * trailing verb or view word, and bare counts. Returns empty when no real thing
 * is left ("some days", "few acts").
 */
export function repairPaintName(raw: unknown, maxWords = 5): string {
  let line = cleanPaintName(raw)
  if (!line) return ''
  line = line.replace(/^(?:a|an|the)?\s*(?:how|what|why|when|where|who|which)\s+/i, '').trim()
  line = line.replace(/^(?:i|we|he|she|they|you)\s+(?:get|gets|got|have|has|had|take|took|see|saw|watch|watched|paint|painted|make|made|draw|drew|find|found)\s+/i, '').trim()
  line = line.replace(/^(?:(?:a|an|the)\s+)?(?:common\s+)?(?:type|kind|sort)\s+of\s+/i, '').trim()
  // a clause after a joining word is not part of the thing
  line = line.split(/\s+(?:in|on|at|with|from|to|into|by|across|along|under|over|through|while|when|as|and|but|that|which)\b\s+.*$/i)[0].trim() || line
  line = line.replace(/\s+(?:in|on|at|with|from|to|into|by|across|along|under|over|through|while|when|as|and|but|that|which|the|a|an)\s*$/i, '').trim()
  let words = line.split(/\s+/).filter(Boolean)
  const badTail = new Set([...PAINT_TRAILING_VERBS, 'straight', 'spread', 'spreads', 'change', 'changes', 'along', 'get', 'gets', 'got'])
  while (words.length > 2 && badTail.has(words[words.length - 1]!.toLowerCase())) words.pop()
  if (!words.length) return ''
  const candidate = words.join(' ')
  if (paintNameAccepted(candidate, maxWords)) {
    const tidy = tidySubject(candidate, maxWords)
    if (tidy && paintNameAccepted(tidy, maxWords)) return tidy
  }
  const direct = repairPaintSubject(candidate, maxWords)
  if (direct && paintNameAccepted(direct, maxWords)) return direct
  return ''
}

/** Rewrite the picture sentence so it leads with the same accepted subject. */
export function rewritePaintSeeingSubject(seeing: unknown, subject: unknown): string {
  const line = cleanLine(seeing)
  const subj = cleanLine(subject)
  if (!line || !subj) return ''
  if (!/^I picture\b/i.test(line)) return line
  const fixed = line.replace(/^I picture\s+.*?\s+(?:in the middle\s+)?as\s+/i, `I picture ${subj} in the middle as `)
  return fixed
}

/**
 * The seeing sentence always names the accepted subject, never a bad title
 * fragment, and always reads "I picture <thing> in the middle as ...".
 */
export function paintSeeingLine(
  existing: unknown,
  subject: string,
  look: PaintLook,
  comp?: { colors?: PaletteKey[] },
): string {
  const line = cleanLine(existing)
  if (line && /^I picture\b/i.test(line)) {
    const fixed = rewritePaintSeeingSubject(line, subject)
    if (fixed && /^I picture\b.*\bin the middle as\b/i.test(fixed)) return fixed
  }
  return imaginePicture({ subject, look }, comp)
}

/**
 * Repair a stored subject clause like "the green reeds move" to its plain noun
 * phrase "the green reeds". A verb or an event phrase that cannot keep a real
 * thing ("the light change") returns empty so the caller picks a real subject.
 */
export function repairPaintSubject(raw: unknown, maxWords = 5): string {
  const direct = tidySubject(raw, maxWords)
  if (direct) return direct
  const words = cleanLine(raw)
    .replace(/[.!?,;:]+$/g, '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
  const before = words.length
  while (words.length > 2 && PAINT_TRAILING_VERBS.has(words[words.length - 1] ?? '')) words.pop()
  if (words.length === before) return ''
  return tidySubject(words.join(' '), maxWords)
}

/** Known subject words that name the same real thing, for a key from the subject. */
const PAINT_KEY_ALIASES: Array<[string, string[]]> = [
  ['pond', ['pond', 'ponds', 'water', 'waters', 'lake', 'lakes', 'pool', 'pools', 'reed', 'reeds', 'cattail', 'cattails', 'lily', 'lilies']],
  ['tree', ['tree', 'trees', 'branch', 'branches', 'trunk', 'trunks', 'crown', 'crowns', 'leaf', 'leaves', 'forest']],
  ['ladder', ['ladder', 'ladders', 'rung', 'rungs']],
  ['house', ['house', 'houses', 'home', 'homes', 'cottage', 'cottages', 'cabin', 'cabins', 'roof', 'roofs', 'door', 'doors', 'window', 'windows', 'chimney', 'chimneys']],
  ['workbench', ['workbench', 'workbenches', 'toolbench', 'toolbenches']],
  ['bench', ['bench', 'benches', 'seat', 'seats', 'chair', 'chairs', 'stool', 'stools']],
  ['path', ['path', 'paths', 'road', 'roads', 'trail', 'trails', 'stepping', 'footpath', 'footpaths']],
  ['rain', ['rain', 'raindrop', 'raindrops']],
  ['pot', ['pot', 'pots', 'planter', 'planters', 'vase', 'vases', 'jar', 'jars']],
  ['railway', ['railway', 'railways', 'train', 'trains', 'track', 'tracks']],
  ['bird', ['bird', 'birds', 'owl', 'owls', 'robin', 'robins', 'wren', 'wrens', 'swallow', 'swallows', 'wing', 'wings']],
  ['dog', ['dog', 'dogs', 'puppy', 'puppies', 'hound', 'hounds']],
  ['cat', ['cat', 'cats', 'kitten', 'kittens']],
  ['duck', ['duck', 'ducks', 'goose', 'geese']],
  ['rabbit', ['rabbit', 'rabbits', 'hare', 'hares', 'bunny', 'bunnies']],
  ['giraffe', ['giraffe', 'giraffes']],
  ['seed', ['seed', 'seeds', 'bean', 'beans', 'sprout', 'sprouts', 'seedling', 'seedlings']],
  ['sky', ['sky', 'skies']],
  ['cloud', ['cloud', 'clouds']],
  ['sun', ['sun', 'suns', 'sunrise', 'sunrise', 'sunset']],
  ['moon', ['moon', 'moons']],
  ['star', ['star', 'stars', 'planet', 'planets']],
  ['boat', ['boat', 'boats', 'ship', 'ships', 'canoe', 'canoes', 'sailboat', 'sailboats', 'ark']],
  ['fish', ['fish', 'fishes', 'whale', 'whales', 'dolphin', 'dolphins']],
  ['mountain', ['mountain', 'mountains', 'hill', 'hills', 'peak', 'peaks', 'volcano', 'volcanoes']],
  ['flower', ['flower', 'flowers', 'rose', 'roses', 'daisy', 'daisies', 'tulip', 'tulips', 'blossom', 'blossoms']],
  ['fire', ['fire', 'fires', 'flame', 'flames', 'ember', 'embers', 'smoke']],
  ['book', ['book', 'books', 'notebook', 'notebooks', 'journal', 'journals', 'letter', 'letters', 'page', 'pages', 'poem', 'poems']],
  ['lamp', ['lamp', 'lamps', 'lantern', 'lanterns', 'candle', 'candles']],
  ['bridge', ['bridge', 'bridges', 'footbridge', 'jetty', 'dock', 'pier']],
  ['rope', ['rope', 'ropes', 'mooring', 'coil', 'coils']],
  ['statue', ['statue', 'statues', 'monument', 'monuments', 'sculpture', 'sculptures']],
  ['wheelbarrow', ['wheelbarrow', 'wheelbarrows', 'barrow', 'barrows', 'handcart', 'cart']],
  ['greenhouse', ['greenhouse', 'greenhouses', 'glasshouse']],
  ['porch', ['porch', 'porches']],
  ['crate', ['crate', 'crates', 'box', 'boxes']],
  ['stone', ['stone', 'stones', 'rock', 'rocks', 'pebble', 'pebbles']],
  ['sand', ['sand', 'sands']],
  ['soil', ['soil', 'soils', 'dirt', 'earth', 'mud']],
  ['board', ['board', 'boards', 'notice', 'notices', 'noticeboard', 'noticeboards', 'sign', 'signs', 'signpost']],
]

/**
 * The key of a painting comes from its subject phrase, never from the look,
 * palette or place. A known thing gives its plain key (the house gives house,
 * the water gives pond, the easel gives easel); another drawable subject gives
 * a plain key from its own words, never generic.
 */
export function paintKeyForSubject(raw: unknown): string {
  const rawText = typeof raw === 'string' ? raw : String(raw ?? '')
  const tidy: string = repairPaintSubject(rawText, 5) || tidySubject(rawText, 5) || cleanLine(rawText).toLowerCase()
  const bare = stripArticle(flatWords(tidy || rawText))
  if (!bare) return 'picture'
  const words = bare.split(' ').filter(Boolean)
  if (/\b(?:myself|yourself|himself|self[- ]?portrait|my own face|portrait)\b/.test(bare)) return 'myself'
  for (const [key, aliases] of PAINT_KEY_ALIASES) {
    if (words.some((w) => aliases.includes(w))) return key
  }
  const fallback = subjectKeyOf(tidy || rawText)
  if (!fallback || fallback === 'generic') return words.join(' ') || 'picture'
  return fallback
}

/** True when a title is only a shorter cut of its own subject phrase. */
export function paintTitleCutsSubject(title: unknown, subject: unknown): boolean {
  const t = stripArticle(flatWords(cleanLine(title)))
  const s = stripArticle(flatWords(cleanLine(subject)))
  if (!t || !s) return false
  const tw = t.split(' ').filter(Boolean)
  const sw = s.split(' ').filter(Boolean)
  if (tw.length && tw.length < sw.length && tw.every((w, i) => w === sw[i])) return true
  // "a new picture of a common": a wrapped cut of its own subject is still a cut
  const wrapped = t.match(/^(?:new picture of|another view of)\s+(.+)$/)
  if (wrapped) {
    const ww = stripArticle(wrapped[1] ?? '').split(' ').filter(Boolean)
    if (ww.length && ww.length < sw.length && ww.every((w, i) => w === sw[i])) return true
  }
  // same bare words, but the title dropped the subject's article: a fragment
  if (tw.length === sw.length && tw.every((w, i) => w === sw[i])) {
    const hasArticle = (x: string): boolean => /^(?:a|an|the)\s+/i.test(cleanLine(x).toLowerCase())
    if (!hasArticle(cleanLine(title)) && hasArticle(cleanLine(subject))) return true
  }
  return false
}

const PAINT_HOUR_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/New_York',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** His local hour at an instant, the same clock the header reads. */
export function paintLocalHour(value: unknown, fallback = 12): number {
  const ms = value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(String(value ?? ''))
  if (!Number.isFinite(ms)) return fallback
  const parts = PAINT_HOUR_FMT.formatToParts(new Date(ms))
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
  return Math.round((h + m / 60) * 100) / 100
}

/** True when the hour is really that part of the day with a one-hour margin. */
export function paintTimeWordFitsHour(word: unknown, hour: number): boolean {
  return paintTimeFitsHour(cleanLine(word).toLowerCase(), hour)
}

/** The plain word for a palette colour key, or empty when the key is unknown. */
export function paintColourName(key: unknown): string {
  const k = cleanLine(key).toLowerCase()
  return COLOR_WORD[k as PaletteKey] ?? ''
}

/** The older, looser time windows, kept only to spot a word that just fit. */
function paintTimeWordFitsOldHour(word: unknown, hour: number): boolean {
  const w = cleanLine(word).toLowerCase()
  const h = ((Number.isFinite(hour) ? hour : 12) % 24 + 24) % 24
  if (!w) return true
  if (w === 'dawn' || w === 'sunrise') return h >= 4.5 && h < 8
  if (w === 'morning' || w === 'early morning') return h >= 5 && h < 12
  if (w === 'midday' || w === 'noon') return h >= 12 && h < 13.5
  if (w === 'afternoon') return h >= 12 && h < 18
  if (w === 'late afternoon') return h >= 15 && h < 18
  if (w === 'evening' || w === 'dusk' || w === 'sunset') return h >= 18 && h < 21
  if (w === 'night') return h >= 21 || h < 5
  if (w === 'deep night') return h < 5
  return true
}

/** Drop a time phrase from a title unless his own hour is that part of the day. */
export function dropWrongPaintTimeWord(title: unknown, hour: number): string {
  let out = cleanLine(title)
  if (!out) return ''
  const words = 'dawn|early morning|morning|midday|noon|afternoon|late afternoon|evening|dusk|sunset|sunrise|night|deep night'
  out = out.replace(new RegExp(`\\s+(?:at|in|during|by)\\s+(?:the\\s+)?(${words})\\b`, 'gi'), (m, w: string) =>
    paintTimeWordFitsHour(w, hour) ? m : '',
  )
  out = out.replace(/\s+/g, ' ').replace(/\s+(?:at|in|during|by)$/i, '').trim()
  return out
}

/** Drop only a time word that fit the old loose edge but fails the new margin. */
export function dropMarginPaintTimeWord(title: unknown, hour: number): string {
  let out = cleanLine(title)
  if (!out) return ''
  const words = 'dawn|early morning|morning|midday|noon|afternoon|late afternoon|evening|dusk|sunset|sunrise|night|deep night'
  out = out.replace(new RegExp(`\\s+(?:at|in|during|by)\\s+(?:the\\s+)?(${words})\\b`, 'gi'), (m, w: string) =>
    paintTimeWordFitsHour(w, hour) || !paintTimeWordFitsOldHour(w, hour) ? m : '',
  )
  out = out.replace(/\s+/g, ' ').replace(/\s+(?:at|in|during|by)$/i, '').trim()
  return out
}

/**
 * Build a whole short subject from an act and its object.
 *
 * A bare relation ("the line") takes its object ("the line of the jetty"), and a
 * full bucket names what fills it ("a bucket full of sand"). Anything still a
 * fragment is refused, so the caller can choose another real subject.
 */
export function subjectPhrase(act: unknown, object: unknown = '', maxWords = 5): string {
  const a = cleanLine(act)
  if (!a) return ''
  const o = cleanLine(object)
  const direct = tidySubject(a, maxWords, o)
  if (direct) return direct
  if (!o) return ''
  const shortObject = o.split(/\s+/).filter(Boolean).length <= 4 && !/[.!?;]/.test(o)
  if (!shortObject) return ''
  const head = stripArticle(a.toLowerCase()).split(/\s+/)[0] ?? ''
  if (!head) return ''
  const art = /^(?:a|an|the)\s+/i.test(a) ? '' : 'the '
  const obj = withSimpleArticle(o)
  return tidySubject(`${art}${a} of ${obj}`, maxWords, o)
}

function worldLabels(state: CreatureState): string[] {
  const labels = new Set<string>()
  for (const p of worldPlaces(state)) if (p.label) labels.add(p.label)
  for (const o of worldObjects(state)) if (o) labels.add(o)
  // things he really built are in the yard too
  for (const w of state.wishes ?? []) {
    const live = w as unknown as { text?: unknown; build?: unknown; status?: unknown; done?: unknown }
    if (typeof live.build === 'string' && live.build && (live.status === 'built' || live.done === true)) {
      const text = cleanLine(live.text)
      if (text) labels.add(/^(a|an|the)\s+/i.test(text) ? text : `the ${text}`)
    }
  }
  return [...labels]
}

/** A real thing from his world that the crayon can draw, for a paint fallback. */
export function realWorldPaintSubject(state: CreatureState): { subject: string; look: PaintLook; words: string; why: string } {
  const here = placeLabelOf(state, state.place)
  const labels = [here, ...worldObjects(state), ...worldPlaces(state).map((p) => p.label), ...worldLabels(state)].filter(Boolean)
  for (const label of labels) {
    const subject = tidySubject(label, 5)
    if (!subject) continue
    const look = lookForSubject(subject)
    if (!isCoreSubject(look)) continue
    return { subject, look, words: label, why: `it is in my yard, near ${here}` }
  }
  return { subject: 'the pond', look: 'pond', words: 'the pond', why: `it is in my yard, near ${here}` }
}

function findWorldThing(text: string, state: CreatureState): string {
  const hay = ` ${flatWords(text)} `
  if (hay.trim().length < 2) return ''
  let best = ''
  for (const label of worldLabels(state)) {
    const bare = flatWords(stripArticle(label))
    if (bare.length < 3) continue
    if (hay.includes(` ${bare} `) && bare.length > flatWords(stripArticle(best)).length) best = label
    // a plural on either side is the same thing: "pots" and "the clay pot"
    const single = bare
      .split(' ')
      .map(singular)
      .join(' ')
    if (single.length >= 3 && hay.includes(` ${single} `) && single.length > flatWords(stripArticle(best)).length) best = label
  }
  return best
}

/**
 * True when the thing is in the world state: a place, an object, the weather,
 * or a thing he really built. Anything else is imagined and is drawn as he
 * imagines it.
 */
export function subjectInWorld(state: CreatureState, subject: string): boolean {
  const bare = wordTokens(subject).join(' ')
  if (!bare || bare.length < 2) return false
  const labels = worldLabels(state)
  const stops = new Set(['the', 'a', 'an', 'of', 'at', 'in', 'on', 'by', 'with', 'and', 'to', 'from', 'near', 'under', 'over'])
  const content = (raw: string): string[] =>
    flatWords(raw)
      .split(' ')
      .filter((w) => w && !stops.has(w))
      .map(singular)
      .filter(Boolean)
  const b = content(subject)
  for (const label of labels) {
    const l = content(label)
    if (!b.length || !l.length) continue
    // the exact thing, or a shorter true prefix of its real name ("the reeds"
    // for "the reeds at the pond"); "a proper stone bench" is not "the old bench"
    if (b.join(' ') === l.join(' ')) return true
    if (b.length < l.length && b.every((w, i) => w === l[i])) return true
  }
  // the sky is over the yard whenever the weather is recorded
  if (bare === 'sky' && state.world?.weather) return true
  // weather is part of the real world state
  if (bare === 'rain' && (state.world?.weather === 'rain' || state.world?.weather === 'storm')) return true
  if (bare === 'cloud' && ['cloud', 'storm', 'rain'].includes(String(state.world?.weather ?? ''))) return true
  if (bare === 'mist' && state.world?.weather === 'mist') return true
  // the garden rows are real things in his world too
  for (const bed of state.world?.garden ?? []) {
    const name = bareOf(bed.name ?? '')
    const seed = bareOf(bed.seed ?? '')
    if (name && (bare === name || name.endsWith(` ${bare}`) || bare.endsWith(` ${name}`))) return true
    if (seed && (bare === seed || seed.endsWith(` ${bare}`) || bare.endsWith(` ${seed}`))) return true
  }
  return false
}

const bareOf = (raw: string): string => wordTokens(raw).join(' ')

export function extractThing(raw: string, state: CreatureState, opts: { preferWorld?: boolean; verbs?: boolean } = {}): string {
  const full = cleanLine(raw)
  if (!full) return ''
  // a clause after "as" is not the thing itself: "walked the yard as the sun went down"
  const text = full.split(/\s+as\b\s+.*$/i)[0].trim() || full
  if (opts.preferWorld !== false) {
    const world = findWorldThing(text, state)
    if (world) return tidySubject(world, 5)
  }
  if (opts.verbs !== false) {
    // a wonder sentence about how something looks names the thing after "how",
    // never the question fragment itself: "how the light falls" -> "the light"
    const how = text.match(/\bhow\s+((?:a|an|the)\s+[a-z][a-z-]*(?:\s+[a-z][a-z-]*){0,3})/i)
    if (how) {
      const rawThing = repairPaintName(how[1] ?? '', 5)
      if (rawThing && !isGenericSubject(rawThing)) return rawThing
    }
    const patterns: RegExp[] = [
      /\b(?:wondered|wonders?|wondering)\s+about\s+([^:.!?]+)/i,
      /\b(?:paint(?:ed|ing)?|draw(?:ing|n)?|imagin(?:e|ed|ing))\s+(?:me\s+|us\s+|a\s+)?([^,.;!?]+)/i,
      /\b(?:make|made|making|build|built|building|carve|carved)\s+([^,.;!?]+)/i,
      /\b(?:read|learned|found out)\s*(?:that|:)\s*["']?([^"'.;!?]+)/i,
      /\b(?:looked at|look at|watching|watched|see|saw|think about|thinking about|thought about|dream(?:ed|ing)? (?:of|about)|remember(?:ed|ing)?)\s+([^,.;!?]+)/i,
      /\b(?:gathered|laid|watered|swept|checked|pressed|picked|planted|carried|turned|moved)\s+([^,.;!?]+)/i,
    ]
    for (const re of patterns) {
      const m = text.match(re)
      if (!m) continue
      // "paint a picture" is not a subject, and "paint me a cat" keeps "a cat"
      const rawThing = cleanLine(m[1]).replace(/^(?:picture|painting|drawing|image|something|anything)\b.*$/i, '')
      const thing = tidySubject(rawThing)
      if (thing && !isGenericSubject(thing)) return thing
    }
  }
  if (opts.preferWorld === false) {
    const world = findWorldThing(text, state)
    if (world) return tidySubject(world, 5)
  }
  // a plain article phrase near the front: "the dark blue pot", "a proper stone bench"
  const m = text.match(/\b((?:a|an|the)\s+[a-z][a-z-]*(?:\s+[a-z][a-z-]*){0,8})/i)
  if (m) {
    const thing = tidySubject(m[1])
    if (thing && !isGenericSubject(thing)) return thing
  }
  return ''
}

function subjectFromAsk(text: string, state: CreatureState): string {
  const raw = cleanLine(text)
  if (!raw) return ''
  // a quoted line from the person's words is the part that stuck
  const quoted = raw.match(/"([^"]{2,180})"/)
  const line = quoted ? cleanLine(quoted[1]) : raw
  return extractThing(line, state, { preferWorld: true, verbs: true })
}

function makeRaw(state: CreatureState, shelf: PaintShelf, subjectRaw: string, wordsRaw: string, whyRaw: string, extra: Partial<Raw> = {}): Raw | null {
  const subject = paintSubjectAccepted(subjectRaw, 5)
  if (!subject || isGenericSubject(subject)) return null
  const words = cleanLine(wordsRaw) || subject
  const look = extra.look && isPaintLook(extra.look) ? extra.look : isCoreSubject(subject) ? subject : lookForSubject(subject)
  const imagined = extra.imagined ?? !subjectInWorld(state, subject)
  return {
    shelf,
    subject,
    words,
    why: cleanLine(whyRaw) || words,
    at: extra.at,
    look,
    imagined,
    ...(extra.self ? { self: true } : {}),
    rank: extra.rank ?? 0,
  }
}

function candidatesFromDream(state: CreatureState): Raw[] {
  const out: Raw[] = []
  const seen = new Set<string>()
  const dreams = [...(state.dreams ?? [])]
  // open dreams first, then the rest, newest first inside each
  const ordered = dreams
    .map((d, i) => ({ d, i }))
    .sort((a, b) => Number(Boolean(b.d?.own)) - Number(Boolean(a.d?.own)) || Number(Boolean(a.d?.doneAt)) - Number(Boolean(b.d?.doneAt)) || a.i - b.i)
    .map((x) => x.d)
  ordered.forEach((d, i) => {
    const words = cleanLine(d?.words)
    if (!words || isActLabel(words)) return
    // an own picture dream names a real thing, preferring one not tied to the yard map
    const sceneThings = d?.scene?.things?.length ? d.scene.things.map((t) => tidySubject(t, 5)).filter(Boolean) : []
    const lowWords = words.toLowerCase()
    const named = sceneThings.find((t) => lowWords.includes(t.toLowerCase().replace(/^(?:a|an|the)\s+/i, '')))
    const sceneThing = named || sceneThings.find((t) => !isYardMapSubject(t)) || sceneThings[0] || ''
    const subjects: string[] = []
    const pushSubject = (raw: string | undefined | null) => {
      let sub = tidySubject(raw ?? '', 5)
      sub = sub.replace(/^a\s+my\b/i, 'the').replace(/^a\s+our\b/i, 'the')
      if (!sub || cleanLine(sub).length < 3) return
      if (seen.has(flatWords(sub))) return
      if (!subjects.some((x) => flatWords(x) === flatWords(sub))) subjects.push(sub)
    }
    pushSubject(sceneThing)
    pushSubject(extractThing(words, state, { preferWorld: true, verbs: true }))
    pushSubject(subjectPhrase(words, d?.source?.words ?? '', 5))
    for (const m of words.matchAll(/\b(?:my|the)\s+(fan|plates|joints|servo|charge|file|code|memory|edge of the map)\b/gi)) {
      pushSubject(`the ${m[1]}`)
      if (subjects.length >= 3) break
    }
    if (!subjects.length) return
    for (const subject of subjects) {
      seen.add(flatWords(subject))
      const raw = makeRaw(state, 'dream', subject, words, 'I saw it in a dream I kept', {
        at: typeof d?.at === 'string' ? d.at : undefined,
        rank: 26 - i,
      })
      if (raw) out.push(raw)
    }
  })
  return out
}

const INVENTED_PICTURES: { subject: string; look: PaintLook }[] = [
  { subject: 'a tin boat with a red sail', look: 'boat' },
  { subject: 'a silver fish with a gold fin', look: 'fish' },
  { subject: 'a moon with a small door', look: 'moon' },
  { subject: 'a blue bird with a long tail', look: 'bird' },
  { subject: 'a warm star with a little lamp', look: 'star' },
  { subject: 'a small mountain with a red flag', look: 'mountain' },
  { subject: 'a quiet flower with a clock face', look: 'flower' },
  { subject: 'a little bridge over a silver sea', look: 'bridge' },
]

function candidatesFromInvent(state: CreatureState): Raw[] {
  // He may make up a picture on purpose, in his own plain words. The set turns
  // with the day and the number of pictures already made so it is never the
  // same made-up thing twice running.
  const prior = priorPaintings(state).length
  const start = (Math.max(0, Number(state.day) || 1) + prior) % INVENTED_PICTURES.length
  const out: Raw[] = []
  INVENTED_PICTURES.forEach((_pic, i) => {
    const at = (start + i) % INVENTED_PICTURES.length
    const subject = tidySubject(INVENTED_PICTURES[at].subject, 5)
    if (!subject) return
    const raw = makeRaw(state, 'own', subject, `I made up ${subject} in my head`, 'I made it up on purpose', {
      look: INVENTED_PICTURES[at].look,
      imagined: true,
      rank: 18 - i,
    })
    if (raw) out.push(raw)
  })
  return out
}

function candidatesFromSelf(state: CreatureState): Raw[] {
  // He may paint himself on purpose. The subject is a real one, drawn as a
  // small figure, and the record says it is a picture of himself.
  const raw: Raw = {
    shelf: 'self',
    subject: 'myself',
    words: 'myself, from where I stand',
    why: 'I want to paint myself on purpose',
    look: 'friend',
    imagined: false,
    self: true,
    rank: 2,
  }
  void state
  return [raw]
}

function candidatesFromThought(state: CreatureState): Raw[] {
  const out: Raw[] = []
  const lines: { at?: string; text: string }[] = []
  const current = cleanLine(state.thought)
  if (current && !isActLabel(current)) lines.push({ at: state.thoughtAt ?? undefined, text: current })
  const log = [...(state.thoughtLog ?? [])].reverse().slice(0, 12)
  for (const t of log) {
    if (t.from === 'person') continue
    const text = cleanLine(t.text)
    if (!text || isActLabel(text)) continue
    lines.push({ at: t.at, text })
  }
  const seen = new Set<string>()
  lines.slice(0, 9).forEach((t, i) => {
    const subject = extractThing(t.text, state, { preferWorld: true, verbs: true })
    if (!subject || seen.has(flatWords(subject))) return
    seen.add(flatWords(subject))
    const raw = makeRaw(state, 'thought', subject, t.text, 'it was on my mind', { at: t.at, rank: 30 - i })
    if (raw) out.push(raw)
  })
  return out
}

function candidatesFromMemory(state: CreatureState): Raw[] {
  const out: Raw[] = []
  const seen = new Set<string>()
  const list = [...(state.memory ?? [])].reverse().slice(0, 8)
  list.forEach((m, i) => {
    const text = cleanLine(m.text)
    if (!text || isActLabel(text)) return
    const subject =
      extractThing(text, state, { preferWorld: false, verbs: true }) ||
      extractThing(text, state, { preferWorld: true, verbs: true })
    if (!subject || seen.has(flatWords(subject))) return
    seen.add(flatWords(subject))
    const raw = makeRaw(state, 'memory', subject, text, 'I remember it from what I really did', { at: m.at, rank: 18 - i })
    if (raw) out.push(raw)
  })
  return out
}

function candidatesFromWonder(state: CreatureState): Raw[] {
  const out: Raw[] = []
  const list = [...((state as unknown as { wonders?: { text?: string; what?: string; at?: string; place?: string }[] }).wonders ?? [])].reverse()
  const seen = new Set<string>()
  list.slice(0, 12).forEach((w, i) => {
    const what = cleanLine(w.what)
    const text = cleanLine(w.text)
    const subject = what ? tidySubject(what) : extractThing(text, state, { preferWorld: true, verbs: true })
    if (!subject || seen.has(flatWords(subject))) return
    seen.add(flatWords(subject))
    const words = text || what
    const raw = makeRaw(state, 'wonder', subject, words, 'I wondered about it and do not have the answer', {
      at: w.at,
      rank: 28 - i,
    })
    if (raw) out.push(raw)
  })
  return out
}

function candidatesFromLike(soul: Soul, state: CreatureState): Raw[] {
  const out: Raw[] = []
  const likes = soul.memory?.likes ?? []
  const seen = new Set<string>()
  ;[...likes].reverse().slice(0, 10).forEach((like, i) => {
    const act = cleanLine(like.act)
    const words = cleanLine(like.words)
    const subject =
      extractThing(act, state, { preferWorld: false, verbs: true }) ||
      subjectPhrase(act, like.thing || words, 5) ||
      extractThing(words, state, { preferWorld: false, verbs: true })
    if (!subject || seen.has(flatWords(subject))) return
    seen.add(flatWords(subject))
    const shelfWords = words ? `${act} · ${words}` : act
    const why = words || act
    const raw = makeRaw(state, 'like', subject, shelfWords, why, { at: like.at, rank: 24 - i })
    if (raw) out.push(raw)
  })
  return out
}

function candidatesFromLearned(soul: Soul, state: CreatureState): Raw[] {
  const out: Raw[] = []
  const seen = new Set<string>()
  const discoveries = [...(state.discoveries ?? [])].reverse().slice(0, 8)
  discoveries.forEach((d, i) => {
    const subject = extractThing(d.text, state, { preferWorld: false, verbs: true }) || findWorldThing(d.text, state)
    if (!subject || seen.has(flatWords(subject))) return
    seen.add(flatWords(subject))
    const raw = makeRaw(state, 'learned', subject, d.text, `I looked at it closely in ${placeLabelOf(state, d.place)}`, {
      at: d.at,
      rank: 20 - i,
    })
    if (raw) out.push(raw)
  })
  const tries = [...(state.tries ?? [])].reverse().slice(0, 6)
  tries.forEach((t, i) => {
    const text = cleanLine(t.said) || cleanLine(t.what)
    const subject = extractThing(text, state, { preferWorld: false, verbs: true }) || findWorldThing(text, state)
    if (!subject || seen.has(flatWords(subject))) return
    seen.add(flatWords(subject))
    const raw = makeRaw(state, 'learned', subject, text, t.said ? t.said : `I tried it at ${placeLabelOf(state, t.place)}`, {
      at: t.at,
      rank: 16 - i,
    })
    if (raw) out.push(raw)
  })
  const log = (soul.memory?.log ?? []).slice(-8).reverse()
  log.forEach((m, i) => {
    const text = cleanLine(m.did)
    const subject = extractThing(text, state, { preferWorld: false, verbs: true }) || findWorldThing(text, state)
    if (!subject || seen.has(flatWords(subject))) return
    seen.add(flatWords(subject))
    const why = m.liked === false ? 'I tried it and did not like it' : m.liked === true ? 'I tried it and liked it' : 'I tried it and this is what happened'
    const raw = makeRaw(state, 'learned', subject, text, why, { at: m.at, rank: 12 - i })
    if (raw) out.push(raw)
  })
  return out
}

function candidatesFromWant(state: CreatureState): Raw[] {
  const out: Raw[] = []
  const seen = new Set<string>()
  const ownWants = [...(state.wants ?? [])].slice(0, 8)
  ownWants.forEach((want, i) => {
    const text = cleanLine(want?.text)
    const why = cleanLine(want?.why)
    if (!text || want?.done) return
    const subject = extractThing(text, state, { preferWorld: true, verbs: true })
    if (!subject || seen.has(flatWords(subject))) return
    seen.add(flatWords(subject))
    const raw = makeRaw(state, 'want', subject, text, why || 'I want it', { at: want.at, rank: 32 - i })
    if (raw) out.push(raw)
  })
  const wishes = [...(state.wishes ?? [])].reverse().slice(0, 10)
  wishes.forEach((wish, i) => {
    const full = wish as unknown as { text?: string; why?: string; at?: string; done?: boolean; status?: string }
    const text = cleanLine(full.text)
    if (!text) return
    const subject = extractThing(text, state, { preferWorld: true, verbs: true })
    if (!subject || seen.has(flatWords(subject))) return
    seen.add(flatWords(subject))
    const raw = makeRaw(state, 'want', subject, text, full.why ? cleanLine(full.why) : 'I wished for it', {
      at: full.at,
      rank: 14 - i,
    })
    if (raw) out.push(raw)
  })
  const ask = (state as unknown as { ask?: { at?: string; text?: string } | null }).ask
  if (ask?.text) {
    const text = cleanLine(ask.text)
    const subject = extractThing(text, state, { preferWorld: true, verbs: true })
    if (subject && !seen.has(flatWords(subject))) {
      seen.add(flatWords(subject))
      const raw = makeRaw(state, 'want', subject, text, 'I asked him about it', { at: ask.at, rank: 10 })
      if (raw) out.push(raw)
    }
  }
  return out
}

function candidatesFromPerson(state: CreatureState): Raw[] {
  const out: Raw[] = []
  const seen = new Set<string>()
  const lines: { at?: string; text: string }[] = []
  const heard = [...(state.heard ?? [])].reverse().slice(0, 6)
  for (const h of heard) {
    const text = cleanLine(h)
    if (text) lines.push({ text })
  }
  const requests = [...(state.requests ?? [])].reverse().slice(0, 8)
  for (const r of requests) {
    if (r && typeof r.at === 'string' && typeof r.text === 'string' && cleanLine(r.text)) lines.push({ at: r.at, text: r.text })
  }
  const log = [...(state.thoughtLog ?? [])].reverse().filter((t) => t.from === 'person').slice(0, 6)
  for (const t of log) lines.push({ at: t.at, text: t.text })
  const chat = [...((state as unknown as { chat?: { at?: string; from?: string; text?: string }[] }).chat ?? [])]
    .reverse()
    .filter((c) => c.from === 'person')
    .slice(0, 6)
  for (const c of chat) if (c.text) lines.push({ at: c.at, text: c.text })

  lines.slice(0, 14).forEach((line, i) => {
    const subject = subjectFromAsk(line.text, state)
    if (!subject || seen.has(flatWords(subject))) return
    seen.add(flatWords(subject))
    // keep the person's own words, without the wrapper around a quoted line
    const quoted = cleanLine(line.text).match(/"([^"]{2,180})"/)
    const words = quoted ? cleanLine(quoted[1]) : cleanLine(line.text)
    const raw = makeRaw(state, 'person', subject, words, 'Corbin said it to me', { at: line.at, rank: 20 - i })
    if (raw) out.push(raw)
  })
  return out
}

function candidatesFromArt(soul: Soul, state: CreatureState, avoid: Set<string>): Raw[] {
  const out: Raw[] = []
  const made = ((state as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
  const notes = soul.art?.notes ?? []
  const byId = new Map(made.map((m) => [m.id, m]))
  const seen = new Set<string>()
  ;[...notes].reverse().slice(0, 6).forEach((note, i) => {
    if (note.verdict === 'failed' || note.verdict === 'mixed') {
      const item = byId.get(note.id)
      const subj = note.subject || item?.source?.subject || item?.subject || ''
      if (subj) avoid.add(flatWords(subj))
      return
    }
    if (note.verdict !== 'good') return
    const item = byId.get(note.id)
    const subj =
      item?.source?.subject ||
      (isCoreSubject(note.subject) ? SUBJECT_WORDS[note.subject as keyof typeof SUBJECT_WORDS] : note.subject) ||
      item?.subject ||
      ''
    if (!subj || seen.has(flatWords(subj))) return
    seen.add(flatWords(subj))
    const raw = makeRaw(state, 'art', subj, item?.title || subj, `I judged this picture good: ${note.works}`.slice(0, 180), {
      at: note.at,
      look: item?.source?.look ?? (isPaintLook(String(item?.subjectKey ?? '')) ? (item?.subjectKey as PaintLook) : undefined),
      rank: 12 - i,
    })
    if (raw) out.push(raw)
  })
  return out
}

function candidatesFromYard(state: CreatureState): Raw[] {
  const out: Raw[] = []
  const labels = worldLabels(state)
  const seen = new Set<string>()
  // current place first, then the objects and places in the state's own order
  const here = placeLabelOf(state, state.place)
  const ordered = [here, ...worldObjects(state), ...worldPlaces(state).map((p) => p.label), ...labels].filter(Boolean)
  ordered.forEach((label, i) => {
    const subject = tidySubject(label, 5)
    if (!subject || seen.has(flatWords(subject))) return
    // a room or a place on the map is not a subject he can draw: the yard shelf
    // only offers real things (a pond, a bench, a tree, a pot), never "the art studio"
    const look = lookForSubject(subject)
    if (!isCoreSubject(look)) return
    seen.add(flatWords(look))
    const raw = makeRaw(state, 'yard', look, label, `it is in my yard, near ${here}`, {
      look,
      imagined: false,
      rank: 4 - Math.min(4, Math.floor(i / 4)),
    })
    if (raw) out.push(raw)
  })
  return out
}

/** All real subject candidates, newest/strongest first in each shelf. */
function collectCandidates(state: CreatureState, soul: Soul, avoid: Set<string>): Raw[] {
  const all = [
    ...candidatesFromThought(state),
    ...candidatesFromDream(state),
    ...candidatesFromSelf(state),
    ...candidatesFromWonder(state),
    ...candidatesFromInvent(state),
    ...candidatesFromMemory(state),
    ...candidatesFromLike(soul, state),
    ...candidatesFromLearned(soul, state),
    ...candidatesFromWant(state),
    ...candidatesFromPerson(state),
    ...candidatesFromArt(soul, state, avoid),
    ...candidatesFromYard(state),
  ]
  // one candidate per shelf + subject; the newest in a shelf wins
  const seen = new Set<string>()
  return all.filter((c) => {
    const key = `${c.shelf}:${flatWords(c.subject)}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

type PaintingInfo = {
  shelf: PaintShelf | 'unknown'
  subject: string
  look?: string
}

function priorPaintings(state: CreatureState): PaintingInfo[] {
  const made = ((state as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
  return made.map((m) => {
    const source = m.source
    const shelf: PaintShelf | 'unknown' = source?.shelf && PAINT_SHELVES.includes(source.shelf) ? source.shelf : 'unknown'
    return {
      shelf,
      subject: cleanLine(source?.subject || m.subject || m.title),
      look: source?.look || m.subjectKey || (isCoreSubject(m.subject ?? '') ? m.subject : undefined),
    }
  })
}

function strongestFeeling(feel: Record<string, number>): string {
  const order = ['wonder', 'joy', 'calm', 'energy', 'fullness']
  let best = ''
  let high = -Infinity
  for (const k of order) {
    const v = Number(feel[k])
    if (Number.isFinite(v) && v > high) {
      high = v
      best = k
    }
  }
  return best
}

function toChoice(raw: Raw, state: CreatureState, mood: string, moodLine: string, feeling: string): SubjectChoice {
  const felt = (state.feelings ?? {}) as Record<string, number>
  const look: PaintLook = raw.look && isPaintLook(raw.look) ? raw.look : isCoreSubject(raw.subject) ? raw.subject : lookForSubject(raw.subject)
  return {
    shelf: raw.shelf,
    words: raw.words,
    why: raw.why,
    imagined: raw.imagined ?? !subjectInWorld(state, raw.subject),
    subject: raw.subject,
    look,
    ...(raw.self ? { self: true } : {}),
    at: raw.at,
    mood,
    moodLine,
    feeling,
    felt: { ...felt },
  }
}

/**
 * Choose the subject for the next painting from his inner life, deterministically.
 *
 * A subject from a shelf whose last three paintings all came from that same
 * shelf is refused. A subject or look painted in the last eight paintings is
 * left alone when a fresh subject exists. Yard and map objects are the last
 * choice, after the inner shelves. Mood and the five plain feelings steer which
 * shelf is strongest now, and nothing is random: the same state gives the same
 * subject.
 */
export function chooseSubject(state: CreatureState, soul: Soul, now: Date = new Date()): SubjectChoice {
  const mood = moodOf(state, now)
  const felt = (state.feelings ?? {}) as Record<string, number>
  const feeling = strongestFeeling(felt)
  const avoid = new Set<string>()
  const prior = priorPaintings(state)
  const last3 = prior.slice(-3)
  const last8 = prior.slice(-8)
  const last = prior[prior.length - 1]
  const blockedShelf =
    last3.length >= 3 && last3[0].shelf !== 'unknown' && last3.every((p) => p.shelf === last3[0].shelf) ? last3[0].shelf : null
  const recentSubjects = new Set(last8.map((p) => subjectKeyOf(p.subject)).filter(Boolean))
  const recentLooks = new Set(last8.map((p) => p.look).filter(Boolean) as string[])
  const recentShelves = new Set(last8.map((p) => p.shelf).filter((s) => s !== 'unknown') as string[])
  const candidates = collectCandidates(state, soul, avoid)
  // failed or mixed paintings: leave those subjects alone when something else exists
  const avoidWords = new Set<string>()
  const addAvoid = (raw: string): void => {
    if (!raw) return
    avoidWords.add(flatWords(raw))
    avoidWords.add(subjectKeyOf(raw))
  }
  for (const raw of avoid) addAvoid(raw)
  for (const note of [...(soul.art?.notes ?? [])].slice(-4)) {
    if (note.verdict === 'failed' || note.verdict === 'mixed') {
      if (note.subject) addAvoid(note.subject)
      const item = ((state as unknown as { made?: Made[] }).made ?? []).find((m) => m.id === note.id)
      if (item?.source?.subject) addAvoid(item.source.subject)
    }
  }

  const yardMap = (c: Raw): boolean => c.shelf === 'yard' || isYardMapSubject(c.subject, c.look)
  const genericMap = (c: Raw): boolean => isGenericMapSubject(c.subject, c.look ?? lookForSubject(c.subject))
  const blockedToday = (c: Raw): boolean =>
    paintBlockedToday(state, c.subject, c.look ?? lookForSubject(c.subject), now) ||
    paintStoppedByBlind(state, c.subject, now)

  const tangible = (c: Raw): boolean => {
    const key = subjectKeyOf(c.subject)
    const subj = flatWords(c.subject)
    const look = c.look ?? ''
    if (!key || !subj) return false
    if (genericMap(c) || blockedToday(c)) return false
    if (blockedShelf && c.shelf === blockedShelf) return false
    if (recentSubjects.has(key) || recentSubjects.has(subj)) return false
    if ((avoidWords.has(subj) || avoidWords.has(key)) && c.shelf !== 'art') return false
    if (look && recentLooks.has(look)) return false
    return true
  }

  const fresh = candidates.filter(tangible)
  const freshInner = fresh.filter((c) => c.shelf !== 'yard' && c.shelf !== 'self' && c.shelf !== 'own' && !yardMap(c))
  const freshSelf = fresh.filter((c) => c.shelf === 'self' && !yardMap(c))
  const freshInvent = fresh.filter((c) => c.shelf === 'own' && !yardMap(c))
  const freshYard = fresh.filter(yardMap)
  const fallbackPool = candidates.filter((c) => {
    const key = subjectKeyOf(c.subject)
    if (!key) return false
    if (genericMap(c) || blockedToday(c)) return false
    if (blockedShelf && c.shelf === blockedShelf) return false
    return true
  })
  // every fresh subject is a repeat: prefer a non-map subject from a shelf that
  // has not been painted recently, rather than the same house again
  const freshShelfPool = fallbackPool.filter(
    (c) => c.shelf !== 'yard' && c.shelf !== 'own' && !yardMap(c) && !recentShelves.has(c.shelf),
  )

  const rotation = prior.length % SHELF_ORDER.length
  const scoreOf = (c: Raw): number => {
    let score = (SHELF_BASE[c.shelf] ?? 0) + (c.rank ?? 0)
    const usedRecent = last8.some((p) => p.shelf === c.shelf)
    const todayThought = c.shelf === 'thought' && (c.rank ?? 0) >= 30
    if (!usedRecent || todayThought) score += 24
    if (last && last.shelf === c.shelf) score -= 45
    if (yardMap(c)) score -= 40
    const imagined = c.imagined === true
    if (mood.key === 'curious' || (felt.wonder ?? 0) > 0.7) {
      if (c.shelf === 'wonder' || c.shelf === 'learned' || c.shelf === 'thought') score += 8
      if (imagined) score += 4
    }
    if (mood.key === 'tired' || (felt.energy ?? 1) < 0.35) {
      if (c.shelf === 'like' || c.shelf === 'learned') score += 8
    }
    if (mood.key === 'glad' || (felt.joy ?? 0) > 0.7) {
      if (c.shelf === 'thought' || c.shelf === 'like' || c.shelf === 'want') score += 6
      if (imagined) score += 3
    }
    if (mood.key === 'low') {
      if (c.shelf === 'like' || c.shelf === 'learned') score += 8
    }
    if (mood.key === 'restless') {
      if (c.shelf === 'learned' || c.shelf === 'want') score += 5
    }
    const pos = (SHELF_ORDER.indexOf(c.shelf) - rotation + SHELF_ORDER.length) % SHELF_ORDER.length
    score += (SHELF_ORDER.length - pos) * 0.05
    return score
  }

  const pickFrom = (list: Raw[]): Raw | null => {
    if (!list.length) return null
    let best = list[0]
    let high = scoreOf(best)
    for (let i = 1; i < list.length; i++) {
      const s = scoreOf(list[i])
      if (s > high) {
        best = list[i]
        high = s
      }
    }
    return best
  }

  let picked =
    pickFrom(freshInner) ??
    pickFrom(freshSelf) ??
    pickFrom(freshShelfPool) ??
    pickFrom(freshYard) ??
    pickFrom(freshInvent) ??
    pickFrom(fallbackPool)
  // still nothing (for example only the yard had anything and it is blocked):
  // take a real inner shelf line even if it is the same subject, never the blocked shelf
  if (!picked) {
    picked = candidates.find((c) => c.shelf !== blockedShelf && !genericMap(c) && !blockedToday(c)) ?? null
  }
  if (!picked) {
    // an empty draft still has the world: take a real thing from the yard
    const real = realWorldPaintSubject(state)
    picked = {
      shelf: 'yard',
      subject: real.subject,
      words: real.words,
      why: real.why,
      look: real.look,
      imagined: false,
    }
  }
  return toChoice(picked, state, mood.key, mood.line, feeling)
}

/** Up to four real candidates from his inside, for the observation prompt. */
export function subjectHints(state: CreatureState, soul: Soul, now: Date = new Date()): SubjectChoice[] {
  const avoid = new Set<string>()
  const prior = priorPaintings(state)
  const recent = prior.slice(-8)
  const recentSubjects = new Set(recent.map((p) => subjectKeyOf(p.subject)).filter(Boolean))
  const recentLooks = new Set(recent.map((p) => p.look).filter(Boolean) as string[])
  const all = collectCandidates(state, soul, avoid).filter((c) => c.shelf !== 'yard')
  const fresh = all.filter((c) => !recentSubjects.has(subjectKeyOf(c.subject)) && !(c.look && recentLooks.has(c.look)))
  const pool = fresh.length ? fresh : all
  const nonMap = pool.filter((c) => !isYardMapSubject(c.subject, c.look))
  const candidates = nonMap.length ? nonMap : pool
  const seen = new Set<string>()
  const out: SubjectChoice[] = []
  const mood = moodOf(state, now)
  const feeling = strongestFeeling((state.feelings ?? {}) as Record<string, number>)
  for (const shelf of ['thought', 'dream', 'self', 'wonder', 'memory', 'like', 'learned', 'want', 'person', 'art'] as PaintShelf[]) {
    const c = candidates.find((x) => x.shelf === shelf && !seen.has(flatWords(x.subject)))
    if (!c) continue
    seen.add(flatWords(c.subject))
    out.push(toChoice(c, state, mood.key, mood.line, feeling))
    if (out.length >= 4) break
  }
  return out
}

/** Parse a choice passed in action params; null when it is not a real record. */
export function readPaintSource(raw: unknown): SubjectChoice | null {
  if (typeof raw !== 'string' || !raw.trim()) return null
  try {
    const value = JSON.parse(raw) as Partial<SubjectChoice>
    if (!value || typeof value !== 'object') return null
    if (typeof value.shelf !== 'string' || !PAINT_SHELVES.includes(value.shelf as PaintShelf)) return null
    if (typeof value.subject !== 'string' || !value.subject.trim()) return null
    if (!tidySubject(value.subject, 5)) return null
    if (typeof value.words !== 'string' || !value.words.trim()) return null
    if (typeof value.why !== 'string') return null
    if (typeof value.imagined !== 'boolean') return null
    const look = typeof value.look === 'string' && isPaintLook(value.look) ? value.look : lookForSubject(value.subject)
    return {
      shelf: value.shelf as PaintShelf,
      subject: tidySubject(value.subject, 5),
      words: cleanLine(value.words),
      why: cleanLine(value.why),
      imagined: value.imagined,
      look,
      ...(value.self === true ? { self: true } : {}),
      ...(typeof value.seeing === 'string' && value.seeing.trim() ? { seeing: cleanLine(value.seeing) } : {}),
      ...(value.decision && typeof value.decision === 'object' ? { decision: value.decision } : {}),
      at: typeof value.at === 'string' ? value.at : undefined,
      mood: typeof value.mood === 'string' ? value.mood : '',
      moodLine: typeof value.moodLine === 'string' ? value.moodLine : '',
      feeling: typeof value.feeling === 'string' ? value.feeling : '',
      felt: value.felt && typeof value.felt === 'object' ? (value.felt as Record<string, number>) : {},
    }
  } catch {
    return null
  }
}

/**
 * A source for a subject named directly (a person's command, or a direct call).
 * It looks for the subject on his real shelves first, so the record stays true;
 * when it is only a direct instruction, that is recorded as his own choice.
 */
export function sourceForSubject(
  state: CreatureState,
  soul: Soul,
  subjectRaw: string,
  askText = '',
): PaintSource & { mood: string; moodLine: string; feeling: string; felt: Record<string, number> } {
  const now = new Date()
  const mood = moodOf(state, now)
  const felt = (state.feelings ?? {}) as Record<string, number>
  const feeling = strongestFeeling(felt)
  const asked = cleanLine(askText)
  const subjectKey = cleanLine(subjectRaw).toLowerCase()
  let subject = isCoreSubject(subjectKey) ? subjectKey : tidySubject(subjectRaw, 5)
  let look: PaintLook = isCoreSubject(subject) ? subject : lookForSubject(subject)
  let fallbackReal = false
  if (!subject) {
    const real = realWorldPaintSubject(state)
    subject = real.subject
    look = real.look
    fallbackReal = true
  }
  const imagined = fallbackReal ? false : !subjectInWorld(state, subject)
  const selfAsk = /\b(self[- ]?portrait|yourself|himself|myself|my own face|your own face)\b/i.test(`${asked} ${subjectRaw}`)

  if (selfAsk) {
    return {
      shelf: 'self',
      words: asked || subject,
      why: 'I want to paint myself on purpose',
      imagined: false,
      subject: subject || 'myself',
      look: 'friend',
      self: true,
      mood: mood.key,
      moodLine: mood.line,
      feeling,
      felt: { ...felt },
    }
  }

  if (asked) {
    return {
      shelf: 'person',
      words: asked,
      why: 'Corbin asked for it',
      imagined,
      subject,
      look,
      mood: mood.key,
      moodLine: mood.line,
      feeling,
      felt: { ...felt },
    }
  }

  // look for matching real source lines in his own shelves
  const avoid = new Set<string>()
  const match = collectCandidates(state, soul, avoid).find((c) => {
    if (c.shelf === 'yard' || c.shelf === 'own') return false
    return sameWords(c.subject, subject) || c.subject === subjectKey || (isCoreSubject(subject) && c.look === subject)
  })
  if (match) return toChoice(match, state, mood.key, mood.line, feeling)

  const shelf: PaintShelf = imagined ? 'own' : 'yard'
  const where = placeLabelOf(state, state.place)
  return {
    shelf,
    words: subject,
    why: imagined ? 'I chose it at the easel' : `it is in my yard, near ${where}`,
    imagined,
    subject,
    look,
    mood: mood.key,
    moodLine: mood.line,
    feeling,
    felt: { ...felt },
  }
}

const COLOR_WORD: Record<PaletteKey, string> = {
  wall: 'pale wall',
  wood: 'brown wood',
  dark: 'dark grey',
  iron: 'iron grey',
  glow: 'warm gold',
  plant: 'leaf green',
  cloth: 'deep red',
  sky: 'sky blue',
  sea: 'sea blue',
  paper: 'soft white',
  snow: 'cloud white',
}

const LOOK_SHAPE: Record<string, string> = {
  pond: 'oval pool',
  tree: 'tall tree',
  ladder: 'ladder',
  house: 'small house',
  bench: 'bench',
  path: 'winding path',
  rain: 'curtain of rain',
  pot: 'round pot',
  railway: 'rail line',
  bird: 'small bird',
  dog: 'small dog',
  cat: 'small cat',
  duck: 'small duck',
  rabbit: 'small rabbit',
  giraffe: 'tall giraffe',
  sea: 'strip of sea',
  boat: 'boat',
  moon: 'round moon',
  star: 'bright star',
  sun: 'round sun',
  board: 'flat board',
  mountain: 'mountain',
  flower: 'round flower',
  seed: 'small seed',
  fire: 'small fire',
  book: 'open book',
  lamp: 'lamp',
  bridge: 'small bridge',
  fish: 'fish',
  friend: 'small figure',
  stone: 'round stone',
  wheelbarrow: 'wheelbarrow',
  statue: 'statue',
  cloud: 'soft cloud',
  sky: 'wide sky',
  rope: 'loop of rope',
  porch: 'porch',
  crate: 'crate',
  workbench: 'workbench',
  greenhouse: 'greenhouse',
  generic: 'simple shape',
}

/**
 * The seeing step before a drawing: one or two plain sentences of what he
 * pictures, in his own words: shapes, colours, one thing in the middle.
 * It comes from the subject, the look and the real colours of the picture.
 */
export function imaginePicture(
  source: { subject?: string; look?: string | null },
  comp?: { colors?: PaletteKey[] },
): string {
  const subject = cleanLine(source.subject) || 'the picture'
  if (String(source.look ?? '') === 'sky') {
    return `I picture ${subject} in the middle as a blue sky with soft white and grey clouds.`
  }
  const shape = LOOK_SHAPE[String(source.look ?? '')] || 'simple shape'
  const colours = (comp?.colors ?? []).map((c) => COLOR_WORD[c] ?? String(c)).filter(Boolean)
  const picked = colours.length ? colours : ['sky blue', 'leaf green', 'warm gold']
  const main = picked[2] ?? picked[0]
  const sky = picked[0]
  const ground = picked[1] ?? picked[0]
  const first = `I picture ${subject} in the middle as a ${shape} in ${main}.`
  const second = `I see ${sky} across the top and ${ground} along the ground, with small shapes along the edge.`
  return `${first} ${second}`.replace(/\s+/g, ' ').trim()
}

/** Making need high enough to take free time at the easel. */
export const PAINT_MAKING_NEED_HIGH = 0.6

/**
 * True when free time, high making need and a clear easel call for a painting.
 * One painting at a time: a pending picture, a blocked paint act or a picture
 * made in the last twenty minutes keeps the easel closed.
 */
export function freeTimePaintDue(state: CreatureState, now: Date = new Date()): boolean {
  if (!state.plan?.rhythm || !state.plan?.openTime) return false
  if (Number(state.needs?.making ?? 0) < PAINT_MAKING_NEED_HIGH) return false
  if (paintPendingBlocks(state, now)) return false
  const blocked = ((state as unknown as { blockedActs?: { action?: string; place?: string }[] }).blockedActs ?? []).some(
    (b) => b && b.action === 'paint' && (!b.place || b.place === 'studio'),
  )
  if (blocked) return false
  const stateMade = (((state as unknown as { made?: Made[] }).made ?? []) as Made[])
  const lastPaint = [...stateMade].reverse().find((m) => m.kind === 'painting')
  const at = Date.parse(String(lastPaint?.at ?? ''))
  if (Number.isFinite(at) && now.getTime() - at < 20 * 60_000) return false
  return true
}

/** A short line for the trace: what shelf and subject he chose. */
export const paintTraceLine = (source: Pick<PaintSource, 'shelf' | 'subject' | 'imagined'>): string =>
  `${source.subject} from ${source.shelf}${source.imagined ? ' (imagined)' : ''}`

export { SUBJECT_KEYS }

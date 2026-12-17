import type { CreatureState } from './types'
import { tidySubject } from './painting'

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
  /** a real question about it in his own words, when he asked one */
  question?: string
  /** where the thing really is, and where he will try */
  place?: string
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
export const WONDER_REPEAT_MS = 6 * 60 * 60_000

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

/** A clean noun phrase for a wonder, never a dangling verb or stop word. */
export function cleanWonderWhat(raw: string): string {
  let text = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return ''
  text = text.replace(
    /^(?:what|why|how|where|when|who|which)\s+(?:(?:would|could|should|do|does|did|can|will|is|are|was|were|might|may|must|has|have|had)\s+)?/i,
    '',
  )
  let name = tidySubject(text, 5)
  let words = name.split(' ').filter(Boolean)
  while (words.length > 1 && WONDER_VERB_TAIL.has(words[words.length - 1])) words.pop()
  while (words.length > 1 && WONDER_STOP.has(words[0]) && !['the', 'a', 'an'].includes(words[0])) words.shift()
  while (words.length > 1 && WONDER_STOP.has(words[words.length - 1])) words.pop()
  name = words.join(' ').trim()
  if (!name) return ''
  if (/^(?:a|an)\s+/i.test(name)) name = name.replace(/^(?:a|an)\s+/i, 'the ')
  if (/^(?:the|a|an)$/i.test(name)) return ''
  if (name.split(' ').every((w) => WONDER_STOP.has(w))) return ''
  return name
}

/** True when two wonder names mean the same thing, including a short name inside a longer one. */
export function sameWonderThing(a: string, b: string): boolean {
  const x = wonderKey(a)
  const y = wonderKey(b)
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
  if (has(/\b(park notices?|park board|parkboard)\b/)) return 'parkboard'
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

/**
 * Open a wondering about one real thing. Only WONDER_MAX_OPEN can stay open; if
 * he asks a new one while carrying two, the oldest is let go with a date.
 */
export function addWonder(
  state: CreatureState,
  args: { what: string; place?: string; at?: string; text?: string; question?: string },
  now: Date = new Date(),
): WonderRecord | null {
  const host = state as unknown as { wonders?: WonderRecord[] }
  expireWonders(state, now)
  const at = args.at ?? now.toISOString()
  const what = cleanWonderWhat(args.what)
  if (!what) return null
  const place = args.place || wonderPlaceOf(what)
  const list = host.wonders ?? []
  // The same thing is left alone while it is open or for six hours after it
  // closed. A wonder already tried or let go is done for this stretch.
  const repeat = recentWonderOf(state, what, now)
  if (repeat) return null
  if (placeAllDone(state, place, now)) return null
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
    what,
    ...(place ? { place } : {}),
    ...(args.text ? { text: args.text } : {}),
    ...(args.question ? { question: args.question } : {}),
    status: 'open',
  }
  host.wonders = [...list, made].slice(-40)
  return made
}

/** His own first-person line from the world's result of the try. */
export function ownWordsOfResult(message: string): string {
  const line = String(message ?? '').replace(/\s+/g, ' ').trim()
  if (!line) return ''
  return line.replace(/^You\b/, 'I').replace(/^you\b/, 'i')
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
}

/** True when every real try action at the place was just done, from recent tries. */
export function placeAllDone(state: CreatureState, place: string, now: Date = new Date()): boolean {
  const needed = (PLACE_TRY_ACTS[place] ?? []).filter((a) => isTryAct(a))
  if (!needed.length) return false
  const done = new Set(recentTriesAt(state, place, now))
  return needed.every((a) => done.has(a))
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

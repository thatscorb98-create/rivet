import { SPOTS } from './zoo'
import { THINGS } from './yard'
import type { LikeLine, Soul } from './soul'
import type { CreatureState } from './types'
import { likeThingVoiceFault, repairLikeThing } from './voice'

/**
 * His own interests, built only from real likes.
 *
 * An interest is not a score, a trait or a guess: it is one thing he really
 * liked at least three times, in the exact words he used. This module is plain
 * counting from real LIKE shelf entries and real likes he records. Nothing here
 * asks a model, and no line is invented to fill a list.
 */

export type LikeKind = 'place' | 'thing' | 'sight' | 'subject'
export const LIKE_KINDS: LikeKind[] = ['place', 'thing', 'sight', 'subject']

/** One real like behind an interest. The words are always his own. */
export type InterestLike = {
  at: string
  words: string
  kind?: LikeKind
}

/** One current interest, kept in his own words. */
export type Interest = {
  /** the thing he likes, in the exact words he used */
  thing: string
  /** his own line for it (the same words, kept plain) */
  words: string
  /** how many real likes made it; never shown as a rank or a meter */
  likeCount: number
  firstLikeAt: string
  lastLikeAt: string
  /** the last real like or mention; it fades after 14 days without one */
  lastSeenAt: string
  formedAt: string
  /** the real likes behind it, oldest first */
  likes: InterestLike[]
}

/** Real likes that have not reached three yet. Hidden; not an interest. */
export type InterestSeed = {
  key: string
  thing: string
  words: string
  likes: InterestLike[]
}

export type InterestEvent =
  | { type: 'like'; at: string; thing: string; words: string; kind?: LikeKind; source?: string }
  | { type: 'form'; at: string; interest: Interest }
  | { type: 'drop'; at: string; thing: string; by: string }
  | { type: 'fade'; at: string; thing: string }

export type InterestBook = {
  interests: Interest[]
  seeds: InterestSeed[]
}

export const INTEREST_MIN_LIKES = 3
export const INTEREST_MAX = 6
export const INTEREST_FADE_DAYS = 14
export const INTEREST_FADE_MS = INTEREST_FADE_DAYS * 24 * 60 * 60 * 1000

/** Plain words only: trim, collapse spaces, refuse empty or placeholder text. */
export function cleanInterestWords(raw: unknown, max = 80): string {
  if (typeof raw !== 'string') return ''
  const words = raw.replace(/\s+/g, ' ').trim()
  if (!words) return ''
  if (/^(none|nothing|null|undefined|n\/a|na|tbd|placeholder|example|sample|untitled)\b/i.test(words)) return ''
  if (/<[^>]+>|\{\{|\bTODO\b/i.test(words)) return ''
  if (words.length > max) {
    const head = words.slice(0, max)
    const cut = head.lastIndexOf(' ')
    return (cut > 24 ? head.slice(0, cut) : head).trim()
  }
  return words
}

/** The key used to tell whether two real likes are about the same thing. */
export function interestKey(raw: string): string {
  return cleanInterestWords(raw, 120)
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:a|an|the)\s+/, '')
    .trim()
}

const flat = (raw: string): string =>
  raw
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const timeOf = (raw: string | undefined | null): number => {
  const t = Date.parse(raw ?? '')
  return Number.isFinite(t) ? t : 0
}

const later = (a: string, b: string): string => (timeOf(b) >= timeOf(a) ? b : a)
const earlier = (a: string, b: string): string => (timeOf(b) < timeOf(a) ? b : a)

/** Real named places and things he can name, longest phrase first. */
const KNOWN_NAMES: string[] = [
  ...SPOTS.map((s) => s.label),
  ...THINGS.map((t) => t.name),
]
  .map((s) => s.replace(/\s+/g, ' ').trim())
  .filter(Boolean)
  .filter((s, i, all) => all.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i)
  .sort((a, b) => b.split(/\s+/).length - a.split(/\s+/).length || b.length - a.length)

/**
 * The exact real name he used inside a LIKE shelf line, when it names one of
 * the yard's real places or things. Only a real name already in his line counts;
 * nothing is added, and the longest real name wins so "the tree by the pond" is
 * not shortened to "the pond".
 */
export function namedThingIn(text: string): string {
  const line = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (!line) return ''
  for (const name of KNOWN_NAMES) {
    const bare = name.replace(/^(?:the|a|an)\s+/i, '')
    const words = bare
      .split(/\s+/)
      .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
      .filter(Boolean)
    if (!words.length) continue
    const re = new RegExp(`\\b(?:(?:the|a|an)\\s+)?${words.join('\\s+')}\\b`, 'i')
    const m = line.match(re)
    if (m) return cleanInterestWords(m[0]) || name
  }
  return ''
}

/** The exact real words of a LIKE shelf entry, or '' when it has none. */
export function thingOfLike(like: Pick<LikeLine, 'thing' | 'act' | 'words'>): string {
  const explicit = cleanInterestWords(like.thing)
  if (explicit) return explicit
  // An older shelf entry has only the act he liked. Its own line may name a real
  // place or thing; that exact name is kept. With no named thing, his own act
  // words stay as they are, cut before the trailing "· next" part.
  const act = cleanInterestWords(String(like.act ?? '').replace(/\s*·\s*next\b.*$/i, ''))
  const named = namedThingIn(act)
  if (named) return named
  if (act) return act
  return cleanInterestWords(like.words)
}

export const emptyBook = (): InterestBook => ({ interests: [], seeds: [] })

/**
 * Add one real like. Before three likes of the same thing there is no interest.
 * The third like forms it; a seventh drops the weakest (fewest real likes, then
 * oldest last-seen). Nothing is counted twice and nothing is guessed.
 */
export function addRealLike(
  book: InterestBook,
  input: { at?: string; thing?: string; words?: string; kind?: string; source?: string },
  now: Date,
): InterestEvent[] {
  const thing = repairLikeThing(cleanInterestWords(input.thing ?? input.words), null)
  if (likeThingVoiceFault(thing, null)) return []
  const key = interestKey(thing)
  if (!thing || !key) return []
  const at = input.at || now.toISOString()
  const kind = LIKE_KINDS.includes(input.kind as LikeKind) ? (input.kind as LikeKind) : undefined
  const like: InterestLike = kind ? { at, words: thing, kind } : { at, words: thing }

  const already = book.interests.find((i) => interestKey(i.thing) === key)
  if (already) {
    already.likeCount += 1
    already.lastLikeAt = later(already.lastLikeAt, at)
    already.lastSeenAt = later(already.lastSeenAt, at)
    already.likes = [...already.likes, like].slice(-20)
    return [{ type: 'like', at, thing: already.thing, words: thing, kind, source: input.source }]
  }

  let seed = book.seeds.find((s) => s.key === key)
  if (!seed) {
    seed = { key, thing, words: thing, likes: [] }
    book.seeds.push(seed)
  }
  seed.likes.push(like)
  const events: InterestEvent[] = [{ type: 'like', at, thing: seed.thing, words: thing, kind, source: input.source }]
  if (seed.likes.length < INTEREST_MIN_LIKES) return events

  const firstLikeAt = seed.likes.reduce((min, l) => earlier(l.at, min), seed.likes[0].at)
  const lastLikeAt = seed.likes.reduce((max, l) => later(l.at, max), seed.likes[0].at)
  const formed: Interest = {
    thing: seed.thing,
    words: seed.thing,
    likeCount: seed.likes.length,
    firstLikeAt,
    lastLikeAt,
    lastSeenAt: lastLikeAt,
    formedAt: now.toISOString(),
    likes: seed.likes.slice(-20),
  }
  book.seeds = book.seeds.filter((s) => s.key !== key)
  book.interests.push(formed)
  events.push({ type: 'form', at: now.toISOString(), interest: formed })

  if (book.interests.length > INTEREST_MAX) {
    const weakest = [...book.interests].sort((a, b) => {
      if (a.likeCount !== b.likeCount) return a.likeCount - b.likeCount
      const ta = timeOf(a.lastSeenAt || a.lastLikeAt || a.formedAt)
      const tb = timeOf(b.lastSeenAt || b.lastLikeAt || b.formedAt)
      if (ta !== tb) return ta - tb
      const fa = timeOf(a.formedAt)
      const fb = timeOf(b.formedAt)
      if (fa !== fb) return fa - fb
      return a.thing.localeCompare(b.thing)
    })[0]
    if (weakest) {
      book.interests = book.interests.filter((i) => i !== weakest)
      events.push({ type: 'drop', at: now.toISOString(), thing: weakest.thing, by: formed.thing })
    }
  }
  return events
}

/** Fade current interests after 14 days with no real like or mention. */
export function fadeBook(book: InterestBook, now: Date): InterestEvent[] {
  const events: InterestEvent[] = []
  const cutoff = now.getTime() - INTEREST_FADE_MS
  book.interests = book.interests.filter((i) => {
    const seen = timeOf(i.lastSeenAt || i.lastLikeAt || i.formedAt)
    if (seen > 0 && seen <= cutoff) {
      events.push({ type: 'fade', at: now.toISOString(), thing: i.thing })
      return false
    }
    return true
  })
  // Unformed likes older than the fade window do not wait around to combine
  // with a like from a later month. A new run starts clean.
  book.seeds = book.seeds.filter((s) => {
    const last = s.likes.reduce((max, l) => later(l.at, max), s.likes[0]?.at ?? '')
    const seen = timeOf(last)
    return !(seen > 0 && seen <= cutoff)
  })
  return events
}

const likeId = (like: LikeLine): string =>
  `${like.at ?? ''}|${like.kind ?? ''}|${cleanInterestWords(like.thing) || cleanInterestWords(like.act, 120)}|${cleanInterestWords(like.words, 120)}`

/** Process every unmarked real LIKE shelf entry once, then fade stale interests. */
export function syncSoulInterests(soul: Soul, now: Date): InterestEvent[] {
  const memory = soul.memory
  const book: InterestBook = {
    interests: Array.isArray(memory.interests) ? memory.interests : [],
    seeds: Array.isArray(memory.interestSeeds) ? memory.interestSeeds : [],
  }
  const events = fadeBook(book, now)
  const marks = new Set(Array.isArray(memory.interestMarks) ? memory.interestMarks : [])
  for (const like of memory.likes ?? []) {
    const id = likeId(like)
    if (marks.has(id)) continue
    marks.add(id)
    const thing = thingOfLike(like)
    if (!thing) continue
    events.push(...addRealLike(book, { at: like.at, thing, kind: like.kind, source: 'shelf' }, now))
  }
  memory.interests = book.interests
  memory.interestSeeds = book.seeds
  memory.interestMarks = [...marks].slice(-200)
  return events
}

/** His current interests, newest first, real words only. Never anything else. */
export function currentInterests(soul: Soul): Interest[] {
  const list = Array.isArray(soul.memory?.interests) ? soul.memory.interests : []
  return list
    .filter((i) => i.likeCount >= INTEREST_MIN_LIKES && Boolean(cleanInterestWords(i.thing)))
    .map((i) => ({ ...i, thing: cleanInterestWords(i.thing, 120), words: cleanInterestWords(i.words || i.thing, 120) }))
    .sort((a, b) => timeOf(b.formedAt || b.lastLikeAt) - timeOf(a.formedAt || a.lastLikeAt))
}

/** When his own decision line mentions an interest, its last-seen time moves. */
export function mentionInterests(soul: Soul, text: string, now: Date): Interest[] {
  const said = flat(text)
  if (!said) return []
  const at = now.toISOString()
  const touched: Interest[] = []
  for (const interest of soul.memory?.interests ?? []) {
    if (interest.likeCount < INTEREST_MIN_LIKES) continue
    const key = interestKey(interest.thing)
    if (!key) continue
    const re = new RegExp(`(?:^| )${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: |$)`)
    if (!re.test(said)) continue
    if (timeOf(at) >= timeOf(interest.lastSeenAt)) interest.lastSeenAt = at
    touched.push(interest)
  }
  return touched
}

/** The real yard place an interest names, when it names one. */
export function placeForInterest(thing: string): { key: string; name: string } | null {
  const key = interestKey(thing)
  if (!key) return null
  for (const spot of SPOTS) {
    if (key === interestKey(spot.key) || key === interestKey(spot.label)) return { key: spot.key, name: spot.label }
  }
  return null
}

/** True when two real names are the same thing (article and case ignored). */
export function sameThingName(a: string, b: string): boolean {
  const ka = interestKey(a)
  return Boolean(ka) && ka === interestKey(b)
}

/** Validate a like he records in a decision against what really happened. */
export function verifyLikedRecord(
  rec: { kind?: string; words?: string } | null | undefined,
  evidence: {
    action?: string
    subject?: string
    placeName?: string
    placeKey?: string
    roomName?: string
    message?: string
    observations?: string[]
  },
  state?: CreatureState | null,
): { kind: LikeKind; thing: string } | null {
  if (!rec || typeof rec.words !== 'string') return null
  const kind = rec.kind as LikeKind
  if (!LIKE_KINDS.includes(kind)) return null
  const thing = repairLikeThing(cleanInterestWords(rec.words), state)
  const fault = likeThingVoiceFault(thing, state)
  if (fault) return null
  const key = interestKey(thing)
  if (!thing || !key) return null
  const corpus = flat(
    [
      evidence.message ?? '',
      ...(evidence.observations ?? []),
      evidence.subject ?? '',
      evidence.placeName ?? '',
      evidence.placeKey ?? '',
      evidence.roomName ?? '',
    ].join(' '),
  )
  const normalizedCorpus = corpus.replace(/^(?:a|an|the) /, '')
  const inCorpus = (value: string): boolean => {
    const k = interestKey(value)
    return Boolean(k) && (` ${normalizedCorpus} `.includes(` ${k} `) || key === k)
  }
  if (kind === 'subject') {
    const subjects = [evidence.subject ?? ''].map((s) => s.trim()).filter(Boolean)
    if (!subjects.some((s) => sameThingName(s, thing) || inCorpus(s))) return null
    return { kind, thing }
  }
  if (kind === 'place') {
    const places = [evidence.placeName ?? '', evidence.placeKey ?? '', evidence.roomName ?? ''].filter(Boolean)
    if (!places.some((p) => sameThingName(p, thing) || inCorpus(p))) return null
    return { kind, thing }
  }
  // a thing or a sight must appear in what the world really answered
  if (!corpus.includes(key)) return null
  return { kind, thing }
}

/** Validate what the judge says he liked against the facts of the block. */
export function verifyJudgeLike(
  likedThing: unknown,
  likedKind: unknown,
  facts: unknown,
): { kind: LikeKind; thing: string } | null {
  const thing = repairLikeThing(cleanInterestWords(likedThing), null)
  const fault = likeThingVoiceFault(thing, null)
  if (fault) return null
  const key = interestKey(thing)
  if (!thing || !key) return null
  const given = LIKE_KINDS.includes(likedKind as LikeKind) ? (likedKind as LikeKind) : null
  if (facts && typeof facts === 'object') {
    const f = facts as Record<string, unknown>
    const acts = Array.isArray(f.acts)
      ? (f.acts as { do?: unknown }[]).map((a) => String(a?.do ?? '')).join(' ')
      : ''
    const art = f.art && typeof f.art === 'object' ? (f.art as Record<string, unknown>) : {}
    const corpus = flat(
      [
        String(f.goal ?? ''),
        String(f.madeTitle ?? ''),
        String(f.subject ?? ''),
        acts,
        String(art.works ?? ''),
        String(art.weak ?? ''),
        String(art.next ?? ''),
        Array.isArray(f.obsessions) ? (f.obsessions as unknown[]).join(' ') : '',
      ].join(' '),
    )
    if (!corpus.includes(key)) return null
    const subject = flat(String(f.subject ?? ''))
    let kind: LikeKind = given ?? 'thing'
    if (subject.includes(key)) kind = 'subject'
    else if (placeForInterest(thing)) kind = 'place'
    return { kind, thing }
  }
  return { kind: given ?? 'thing', thing }
}

/** A short plain line about a real like, for the trace. */
export function interestTraceOf(event: InterestEvent, place: string): Record<string, unknown> {
  if (event.type === 'like') {
    return {
      at: event.at,
      action: 'like',
      place,
      thing: event.thing,
      words: event.words,
      ...(event.kind ? { kind: event.kind } : {}),
      ...(event.source ? { source: event.source } : {}),
    }
  }
  if (event.type === 'form') {
    const i = event.interest
    return {
      at: event.at,
      action: 'interest',
      place,
      thing: i.thing,
      words: i.words,
      firstLikeAt: i.firstLikeAt,
      lastLikeAt: i.lastLikeAt,
      lastSeenAt: i.lastSeenAt,
      formedAt: i.formedAt,
      likes: i.likes.map((l) => ({ at: l.at, words: l.words })),
    }
  }
  if (event.type === 'drop') return { at: event.at, action: 'interest-drop', place, thing: event.thing, by: event.by }
  return { at: event.at, action: 'interest-fade', place, thing: event.thing }
}

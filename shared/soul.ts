/**
 * The small part of him that outlasts one block.
 *
 * It used to hold a character, a set of scores, questions with a heat, skills
 * and drives, all built by a step that judged every act. That step is gone: a
 * mind that scores itself into a person was never the thing Corbin asked for.
 * What is left is one plain memory — what he did, and if he liked it — his art
 * notes from looking at his own pictures, and the counters the worker needs.
 *
 * It is one small file in the repo, `state/soul.json`, so a restart or a new
 * runner finds him as he was. Every field is written by the tick from something
 * that really happened. Nothing here is made up at load time.
 */

import type { Interest, InterestSeed, LikeKind } from './interests'
import { emptyInnerLife, mergeInnerLife, type InnerLife } from './inner-life'
import { cleanRecallLine } from './say'
import type { Purpose } from './purpose'

export type Verdict = 'good' | 'mixed' | 'failed'

export type ArtNote = {
  at: string
  id: string
  subject: string
  works: string
  weak: string
  next: string
  verdict: Verdict
  /** does the real canvas read as the thing, to a stranger with no caption */
  reads?: 'yes' | 'partly' | 'no'
  /** the concrete wrong things the judge named, counted for next time */
  fixes?: string[]
  /** true when the note is about a picture of himself */
  self?: boolean
}

export type ArtRule = { key: string; text: string }

/**
 * One plain memory: what he did, and if he liked it.
 *
 * `liked` is true when he said he liked it, false when he said he did not, and
 * null when he did not say. It is never inferred from a score.
 */
export type MemoryLine = {
  at: string
  did: string
  liked: boolean | null
}

/** One thing he really liked: the act, and his own words for it. */
export type LikeLine = {
  at: string
  /** the act he liked: paint, write, pots, walk, sculpt, and so on */
  act: string
  /** his own line for it, cut to one plain sentence */
  words: string
  /** the exact thing he liked, when he named one (a place, thing, sight or subject) */
  thing?: string
  /** which kind of real thing that was */
  kind?: LikeKind
}

export type Memory = {
  /** what he is in the middle of, one line. Empty when he is not in the middle of anything */
  ongoing: string
  /** the few plain lines he keeps, oldest first */
  log: MemoryLine[]
  /** the LIKE shelf: what he said he liked, in his own words, newest last */
  likes: LikeLine[]
  /** current interests, formed by real likes; empty until something is really liked three times */
  interests?: Interest[]
  /** real likes not yet at three; hidden from him and the page */
  interestSeeds?: InterestSeed[]
  /** LIKE shelf entries already counted once, so no like is counted twice */
  interestMarks?: string[]
  /** his own inner life: insights, dreams, aspirations and dated answers */
  innerLife?: InnerLife
  /** what he is for, one short line in his own words, with the day it last changed */
  purpose?: Purpose
}

export type Runs = {
  cycles: number
  failures: number
  tokensIn: number
  tokensOut: number
  lastCycleAt: string | null
  lastError: string | null
  lastModel: string | null
  lastVerdict: Verdict | null
}

export type Soul = {
  version: 1
  memory: Memory
  art: {
    rules: ArtRule[]
    notes: ArtNote[]
    /** things he has looked at in the yard */
    noticed: string[]
    /** things he has already painted, so he tries something new */
    painted: string[]
  }
  runs: Runs
}

/** How many plain lines he keeps. Enough for days, small enough to read. */
export const MEMORY_LINES = 40

/** How many likes his shelf keeps. A shelf, not a ledger. */
export const LIKE_LINES = 16

/** The drawing rulebook he starts with. He may edit any line of it. */
export const START_RULES: ArtRule[] = [
  { key: 'ground', text: 'Start with the ground: one wide shape low on the canvas, from edge to edge.' },
  { key: 'big', text: 'One big shape first, then small ones. Never a picture of small things only.' },
  { key: 'light', text: 'Keep the light in one corner. The side away from it goes darker.' },
  { key: 'count', text: 'Six to fourteen shapes. Fewer looks empty, more looks like mud.' },
  { key: 'colour', text: 'Three colours, and one of them used twice as much as the others.' },
  { key: 'spacing', text: 'Leave a gap between shapes, so the eye can stop.' },
  { key: 'seen', text: 'Draw only what I stood in front of today. Not what I remember from nowhere.' },
  { key: 'edge', text: 'Let one shape run off the canvas. A picture is a window, not a badge.' },
]

export const defaultSoul = (): Soul => ({
  version: 1,
  memory: { ongoing: '', log: [], likes: [], interests: [], interestSeeds: [], interestMarks: [], innerLife: emptyInnerLife() },
  art: { rules: START_RULES.map((r) => ({ ...r })), notes: [], noticed: [], painted: [] },
  runs: {
    cycles: 0,
    failures: 0,
    tokensIn: 0,
    tokensOut: 0,
    lastCycleAt: null,
    lastError: null,
    lastModel: null,
    lastVerdict: null,
  },
})

/** An old file kept its memory as bare strings. They become plain lines. */
const lineOf = (raw: unknown): MemoryLine | null => {
  if (typeof raw === 'string') {
    const did = raw.replace(/\s+/g, ' ').trim().slice(0, 200)
    return did ? { at: '', did, liked: null } : null
  }
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<MemoryLine>
  const did = typeof r.did === 'string' ? r.did.replace(/\s+/g, ' ').trim().slice(0, 200) : ''
  if (!did) return null
  return {
    at: typeof r.at === 'string' ? r.at : '',
    did,
    liked: r.liked === true ? true : r.liked === false ? false : null,
  }
}

/**
 * Fill in anything an older file is missing, so a restart never breaks him.
 *
 * The old character, questions, drives and skills are dropped here, not carried
 * forward: they are not part of him any more. The memory lines are kept, as
 * plain lines, because they are things that really happened.
 */
export function mergeSoul(raw: unknown): Soul {
  const base = defaultSoul()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as {
    memory?: {
      ongoing?: unknown
      log?: unknown
      likes?: unknown
      interests?: unknown
      interestSeeds?: unknown
      interestMarks?: unknown
      innerLife?: unknown
      purpose?: unknown
    }
    art?: Partial<Soul['art']>
    runs?: Partial<Runs>
  }
  const log = Array.isArray(r.memory?.log) ? (r.memory.log.map(lineOf).filter(Boolean) as MemoryLine[]) : []
  // the shelf is filled from the likes he said out loud. An older file has none,
  // and the lines it kept that say "liked it" are put on it once, here.
  const kept = Array.isArray(r.memory?.likes)
    ? (r.memory.likes as { at?: unknown; act?: unknown; words?: unknown; thing?: unknown; kind?: unknown }[])
        .map((l) => ({
          at: typeof l?.at === 'string' ? l.at : '',
          act: typeof l?.act === 'string' ? l.act.trim().toLowerCase() : '',
          words: typeof l?.words === 'string' ? l.words.slice(0, 120) : '',
          ...(typeof l?.thing === 'string' && l.thing.trim() ? { thing: l.thing.replace(/\s+/g, ' ').trim().slice(0, 80) } : {}),
          ...(l?.kind === 'place' || l?.kind === 'thing' || l?.kind === 'sight' || l?.kind === 'subject'
            ? { kind: l.kind }
            : {}),
        }))
        .filter((l) => l.act)
    : log
        .filter((l) => l.liked === true)
        .map((l) => ({ at: l.at, act: (l.did.split(':')[0] ?? '').trim().toLowerCase(), words: '' }))
        .filter((l) => l.act)
  const interests = Array.isArray(r.memory?.interests)
    ? (r.memory.interests as Interest[])
        .filter((i) => i && typeof i.thing === 'string' && typeof i.likeCount === 'number' && i.likeCount >= 3)
        .map((i) => ({
          thing: i.thing,
          words: typeof i.words === 'string' ? i.words : i.thing,
          likeCount: i.likeCount,
          firstLikeAt: String(i.firstLikeAt ?? ''),
          lastLikeAt: String(i.lastLikeAt ?? ''),
          lastSeenAt: String(i.lastSeenAt ?? ''),
          formedAt: String(i.formedAt ?? ''),
          likes: Array.isArray(i.likes) ? i.likes.slice(-20) : [],
        }))
        .slice(-6)
    : []
  const seeds = Array.isArray(r.memory?.interestSeeds)
    ? (r.memory.interestSeeds as InterestSeed[])
        .filter((s) => s && typeof s.thing === 'string' && Array.isArray(s.likes))
        .slice(-40)
    : []
  const marks = Array.isArray(r.memory?.interestMarks)
    ? (r.memory.interestMarks as unknown[]).filter((m): m is string => typeof m === 'string').slice(-200)
    : []
  const pRaw = r.memory?.purpose && typeof r.memory.purpose === 'object' ? (r.memory.purpose as Partial<Purpose>) : null
  const purposeKinds = ['dream', 'act', 'made', 'corbin', 'trace', 'wish', 'reflection']
  const purposeHistory = Array.isArray(pRaw?.history)
    ? (pRaw.history as { words?: string; day?: number; at?: string; endedDay?: number; endedAt?: string; whyChanged?: string }[])
        .filter((h) => h && typeof h.words === 'string' && h.words.trim() && typeof h.whyChanged === 'string' && h.whyChanged.trim())
        .map((h) => ({
          words: h.words!.trim(),
          day: Number.isFinite(Number(h.day)) ? Number(h.day) : 0,
          at: typeof h.at === 'string' ? h.at : '',
          endedDay: Number.isFinite(Number(h.endedDay)) ? Number(h.endedDay) : 0,
          endedAt: typeof h.endedAt === 'string' ? h.endedAt : '',
          whyChanged: h.whyChanged!.trim(),
        }))
        .slice(-5)
    : []
  const purpose: Purpose | undefined =
    pRaw && typeof pRaw.words === 'string' && pRaw.words.trim() && typeof pRaw.at === 'string' && typeof pRaw.day === 'number'
      ? {
          words: pRaw.words.trim(),
          at: pRaw.at,
          day: pRaw.day,
          ...(typeof pRaw.changedBy === 'string' && pRaw.changedBy.trim() ? { changedBy: pRaw.changedBy.trim() } : {}),
          ...(pRaw.sourceKind && purposeKinds.includes(pRaw.sourceKind) ? { sourceKind: pRaw.sourceKind } : {}),
          ...(typeof pRaw.sourceAt === 'string' ? { sourceAt: pRaw.sourceAt } : {}),
          ...(purposeHistory.length ? { history: purposeHistory } : { history: [] }),
        }
      : undefined
  return {
    version: 1,
    memory: {
      ongoing: typeof r.memory?.ongoing === 'string' ? r.memory.ongoing : base.memory.ongoing,
      log: log.slice(-MEMORY_LINES),
      likes: kept.slice(-LIKE_LINES),
      interests,
      interestSeeds: seeds,
      interestMarks: marks,
      innerLife: mergeInnerLife(r.memory?.innerLife),
      ...(purpose ? { purpose } : {}),
    },
    art: {
      rules: Array.isArray(r.art?.rules) && r.art.rules.length ? r.art.rules : base.art.rules,
      notes: Array.isArray(r.art?.notes) ? r.art.notes : base.art.notes,
      noticed: Array.isArray(r.art?.noticed) ? r.art.noticed : base.art.noticed,
      painted: Array.isArray(r.art?.painted) ? r.art.painted : base.art.painted,
    },
    runs: { ...base.runs, ...(r.runs ?? {}) },
  }
}

/** Put one real like on the LIKE shelf, in his own words. */
export function addLike(soul: Soul, like: LikeLine): void {
  if (!like.act) return
  soul.memory.likes = [...(soul.memory.likes ?? []), like].slice(-LIKE_LINES)
}

/** One plain line into his memory: what he did, and if he liked it. */
export function logLine(
  soul: Soul,
  text: string,
  liked: boolean | null = null,
  at = '',
  named?: { thing?: string; kind?: LikeKind },
): void {
  const did = cleanRecallLine(text).slice(0, 200)
  if (!did) return
  soul.memory.log = [...soul.memory.log, { at, did, liked }].slice(-MEMORY_LINES)
  // a thing he really liked goes on the LIKE shelf, in his own words: the act he
  // did first, then the line he said about it. Nothing he did not say is here.
  if (liked === true) {
    const act = (did.split(':')[0] ?? '').trim().toLowerCase()
    const thing = named?.thing?.replace(/\s+/g, ' ').trim().slice(0, 80) || ''
    const words = thing || did.slice(Math.min(did.length, act.length + 2)).trim().slice(0, 120)
    if (act) {
      const line: LikeLine = { at, act, words }
      if (thing) {
        line.thing = thing
        if (named?.kind) line.kind = named.kind
      }
      addLike(soul, line)
    }
  }
}

/** A word out of a picture note or a line of his, read as a like or a dislike. */
export const likedWord = (word: unknown): boolean | null => {
  if (typeof word !== 'string') return null
  const w = word.trim().toLowerCase()
  if (['yes', 'true', 'liked', 'good', 'glad'].includes(w)) return true
  if (['no', 'false', 'disliked', 'failed', 'bad'].includes(w)) return false
  return null
}

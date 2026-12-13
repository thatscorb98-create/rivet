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

export type Verdict = 'good' | 'mixed' | 'failed'

export type ArtNote = {
  at: string
  id: string
  subject: string
  works: string
  weak: string
  next: string
  verdict: Verdict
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

export type Memory = {
  /** what he is in the middle of, one line. Empty when he is not in the middle of anything */
  ongoing: string
  /** the few plain lines he keeps, oldest first */
  log: MemoryLine[]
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
  memory: { ongoing: '', log: [] },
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
    memory?: { ongoing?: unknown; log?: unknown }
    art?: Partial<Soul['art']>
    runs?: Partial<Runs>
  }
  const log = Array.isArray(r.memory?.log) ? (r.memory.log.map(lineOf).filter(Boolean) as MemoryLine[]) : []
  return {
    version: 1,
    memory: {
      ongoing: typeof r.memory?.ongoing === 'string' ? r.memory.ongoing : base.memory.ongoing,
      log: log.slice(-MEMORY_LINES),
    },
    art: {
      rules: (r.art?.rules ?? base.art.rules).length ? r.art!.rules! : base.art.rules,
      notes: Array.isArray(r.art?.notes) ? r.art!.notes! : base.art.notes,
      noticed: Array.isArray(r.art?.noticed) ? r.art!.noticed! : base.art.noticed,
      painted: Array.isArray(r.art?.painted) ? r.art!.painted! : base.art.painted,
    },
    runs: { ...base.runs, ...(r.runs ?? {}) },
  }
}

/** One plain line into his memory: what he did, and if he liked it. */
export function logLine(soul: Soul, text: string, liked: boolean | null = null, at = ''): void {
  const did = text.replace(/\s+/g, ' ').trim().slice(0, 200)
  if (!did) return
  soul.memory.log = [...soul.memory.log, { at, did, liked }].slice(-MEMORY_LINES)
}

/** A word out of a picture note or a line of his, read as a like or a dislike. */
export const likedWord = (word: unknown): boolean | null => {
  if (typeof word !== 'string') return null
  const w = word.trim().toLowerCase()
  if (['yes', 'true', 'liked', 'good', 'glad'].includes(w)) return true
  if (['no', 'false', 'disliked', 'failed', 'bad'].includes(w)) return false
  return null
}

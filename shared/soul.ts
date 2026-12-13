/**
 * The parts of him that outlast one block: his character, what he is curious
 * about, what pulls him, what he remembers, what he has learned to do, and how
 * his pictures have been going.
 *
 * It is one small file in the repo, `state/soul.json`, so a restart or a new
 * runner finds him as he was. Every field is written by the tick from
 * something that really happened. Nothing here is made up at load time.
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

export type Identity = {
  traits: string[]
  opinions: string[]
  habits: string[]
  goodAt: string[]
  badAt: string[]
}

export type Interest = {
  /** his own question, in his words */
  q: string
  at: string
  /** 0 to 1, falls when it is answered or dropped */
  heat: number
}

export type Drives = {
  curiosity: number
  creativity: number
  energy: number
  interest: number
  confidence: number
  social: number
  /** what is on his mind, in one or two words */
  preoccupation: string
}

export type Skill = {
  id: string
  /** what it draws or makes: 'a tree', 'a page' */
  what: string
  /** his own short code or recipe */
  code: string
  uses: number
  wins: number
  fails: number
  note: string
}

export type Kept = { at: string; text: string; weight: number }

export type Memory = {
  /** the full log: short lines, newest last, capped */
  log: string[]
  /** what he is in the middle of, one line */
  ongoing: string
  /** the curated set: few, heavy, rewritten by the nightly pass */
  kept: Kept[]
  lastReflectAt: string | null
  linesSinceReflect: number
  lastConsolidateAt: string | null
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
  identity: Identity
  interests: Interest[]
  drives: Drives
  skills: Skill[]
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
  /** what he means to look into next */
  next: string
}

/** A reflection is written when this many things have happened, not on a timer. */
export const REFLECT_AFTER = 6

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

/** The first skills. He adds to these and edits them from what went wrong. */
export const START_SKILLS: Skill[] = [
  {
    id: 'tree',
    what: 'a tree',
    code: 'trunk: one tall thin rect, dark wood. crown: three circles, the biggest in the middle, two greens. shadow: one flat dark shape at the foot, on the side away from the light.',
    uses: 0,
    wins: 0,
    fails: 0,
    note: 'started from the big tree by the fence',
  },
  {
    id: 'page',
    what: 'a page of my own',
    code: 'a title line, then four or five short paragraphs of one or two sentences. One small drawing at the top. No menu, no header, no footer.',
    uses: 0,
    wins: 0,
    fails: 0,
    note: 'the shape a page takes',
  },
]

export const defaultSoul = (): Soul => ({
  version: 1,
  identity: {
    traits: ['quiet', 'stubborn about small things', 'likes to look before he acts'],
    opinions: [],
    habits: [],
    goodAt: [],
    badAt: [],
  },
  interests: [],
  drives: {
    curiosity: 0.6,
    creativity: 0.5,
    energy: 0.7,
    interest: 0.5,
    confidence: 0.4,
    social: 0.3,
    preoccupation: 'the light on the yard',
  },
  skills: START_SKILLS.map((s) => ({ ...s })),
  memory: {
    log: [],
    ongoing: '',
    kept: [],
    lastReflectAt: null,
    linesSinceReflect: 0,
    lastConsolidateAt: null,
  },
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
  next: '',
})

const clamp01 = (n: number): number => Math.max(0, Math.min(1, Math.round(n * 100) / 100))

/** Fill in anything an older file is missing, so a restart never breaks him. */
export function mergeSoul(raw: unknown): Soul {
  const base = defaultSoul()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<Soul>
  const m = (a: unknown, b: unknown) => (Array.isArray(a) ? a : b)
  return {
    version: 1,
    identity: {
      traits: m(r.identity?.traits, base.identity.traits) as string[],
      opinions: m(r.identity?.opinions, base.identity.opinions) as string[],
      habits: m(r.identity?.habits, base.identity.habits) as string[],
      goodAt: m(r.identity?.goodAt, base.identity.goodAt) as string[],
      badAt: m(r.identity?.badAt, base.identity.badAt) as string[],
    },
    interests: m(r.interests, base.interests) as Interest[],
    drives: { ...base.drives, ...(r.drives ?? {}) },
    skills: (m(r.skills, base.skills) as Skill[]).length ? (r.skills as Skill[]) : base.skills,
    memory: { ...base.memory, ...(r.memory ?? {}) },
    art: {
      rules: (r.art?.rules ?? base.art.rules).length ? r.art!.rules : base.art.rules,
      notes: m(r.art?.notes, base.art.notes) as ArtNote[],
      noticed: m(r.art?.noticed, base.art.noticed) as string[],
      painted: m(r.art?.painted, base.art.painted) as string[],
    },
    runs: { ...base.runs, ...(r.runs ?? {}) },
    next: typeof r.next === 'string' ? r.next : base.next,
  }
}

/** One line into the full log, and count it toward the next reflection. */
export function logLine(soul: Soul, text: string): void {
  const line = text.replace(/\s+/g, ' ').trim().slice(0, 200)
  if (!line) return
  soul.memory.log = [...soul.memory.log, line].slice(-300)
  soul.memory.linesSinceReflect += 1
}

export const reflectionDue = (soul: Soul): boolean => soul.memory.linesSinceReflect >= REFLECT_AFTER

/**
 * The nightly pass: fold the log into the kept set, drop the trivial and the
 * repeats, and rewrite the keepers short.
 */
export function consolidate(soul: Soul, now: Date, keepLines: string[]): void {
  const clean = (t: string) => t.replace(/\s+/g, ' ').trim()
  const same = (a: string, b: string) => {
    const A = new Set(clean(a).toLowerCase().split(' ').filter((w) => w.length > 3))
    const B = new Set(clean(b).toLowerCase().split(' ').filter((w) => w.length > 3))
    if (!A.size || !B.size) return false
    let hit = 0
    for (const w of A) if (B.has(w)) hit++
    return hit / Math.min(A.size, B.size) > 0.6
  }
  const kept: Kept[] = []
  for (const text of keepLines) {
    const t = clean(text).slice(0, 160)
    if (t.length < 8) continue
    if (kept.some((k) => same(k.text, t))) continue
    kept.push({ at: now.toISOString(), text: t, weight: 2 })
  }
  for (const old of soul.memory.kept) {
    if (kept.some((k) => same(k.text, old.text))) continue
    if (old.weight < 2) continue
    kept.push({ ...old, weight: Math.max(1, old.weight - 1) })
  }
  soul.memory.kept = kept.slice(-12)
  soul.memory.log = soul.memory.log.slice(-60)
  soul.memory.lastConsolidateAt = now.toISOString()
  soul.memory.linesSinceReflect = 0
}

/** What is pulling him now, for the prompt and the page. */
export const driveLine = (d: Drives): string =>
  `curiosity ${Math.round(d.curiosity * 100)}, creativity ${Math.round(d.creativity * 100)}, ` +
  `energy ${Math.round(d.energy * 100)}, interest ${Math.round(d.interest * 100)}, ` +
  `confidence ${Math.round(d.confidence * 100)}, company ${Math.round(d.social * 100)}. ` +
  `On my mind: ${d.preoccupation || 'nothing in particular'}.`

type Dir = 'easel' | 'desk' | 'board' | 'seat'

/** Which of the four spots the drives point at most. */
export function pullToward(d: Drives): Dir {
  const scores: [Dir, number][] = [
    ['easel', d.creativity * 1.2 + d.confidence * 0.4],
    ['desk', 0.5 + d.interest * 0.5],
    ['board', d.social * 1.1 + 0.2],
    ['seat', d.energy < 0.4 ? 1.3 : 0.35 + d.curiosity * 0.2],
  ]
  scores.sort((a, b) => b[1] - a[1])
  return scores[0][0]
}

export const nudge = (v: number, by: number): number => clamp01(v + by)

import { SPOTS, spotOf, YARD, type SpotKey } from './zoo'

/**
 * The changes he makes to his own yard.
 *
 * Corbin's sixth item: the yard is his to change. He moves a stone, builds a
 * wall, plants a seed, mends the fence, digs a hole, and each of those is his own
 * choice in the loop, made from what he can see and what he wants. Nothing here
 * chooses for him, and nothing invents a reason:
 *
 * - what he changed, where it stands, and why are all kept, in his own words;
 * - a change lives in its own file (`state/yard.json`), so the file the tick
 *   writes every ten minutes cannot fight a build;
 * - a plant grows with the days that really pass, read from its own time, so
 *   nothing has to be written while it grows.
 */

export type ChangeKind = 'build' | 'move' | 'plant' | 'repair' | 'work'

/** One change he really made: the thing, its place, and his reason. */
export type YardChange = {
  id: string
  kind: ChangeKind
  /** the thing itself, from the catalogue: 'wall', 'stone', 'hole', a seed */
  what: string
  /** what it is in words, for the page and the log */
  name: string
  /** why he did it, in his own words, exactly as he said it */
  why: string
  /** where it stands, in the yard's own numbers */
  x: number
  z: number
  /** where he stood when he made it */
  place: string
  /** when he made it */
  at: string
  day: number
}

export type YardFile = { changes: YardChange[] }

/** The file the yard lives in. Its own file, never his own. */
export const YARD_FILE = 'state/yard.json'

/** Where the file is in the repo, for the page. */
export const YARD_URL = 'https://raw.githubusercontent.com/thatscorb98-create/rivet/main/state/yard.json'

export type CatalogueEntry = {
  /** what the model names, and what is stored */
  key: string
  /** what it really is, in the world's words */
  name: string
  /** how the model is told what it can make */
  line: string
  /** how many seconds the work takes */
  secs: number
}

/**
 * Everything he can really make, by the kind of change it is.
 *
 * Each thing is drawn on the page by `src/yard.ts`, so a change a person cannot
 * see is not in this list.
 */
export const CATALOGUE: Record<ChangeKind, CatalogueEntry[]> = {
  build: [
    { key: 'wall', name: 'a low wall of stones', line: 'a low wall of stones, knee high', secs: 90 },
    { key: 'stack', name: 'a stack of stones', line: 'a stack of stones, balanced', secs: 60 },
    { key: 'shelter', name: 'a small shelter', line: 'a small shelter with two posts and a roof', secs: 110 },
    { key: 'path', name: 'a line of flat flags', line: 'a line of flat flags on the ground', secs: 70 },
  ],
  move: [
    { key: 'stone', name: 'a stone', line: 'a loose stone, carried and set down again', secs: 40 },
    { key: 'stump', name: 'a stump', line: 'an old stump, rolled to a new place', secs: 60 },
    { key: 'pot', name: 'a pot', line: 'a clay pot, moved to where you want it', secs: 40 },
    { key: 'bench', name: 'a bench', line: 'a wooden bench, dragged where you want it', secs: 70 },
  ],
  plant: [
    { key: 'seed', name: 'a seed in the ground', line: 'a seed you put in the soil, with its own name in "seed"', secs: 50 },
  ],
  repair: [
    { key: 'fence', name: 'the loose rail on the fence', line: 'the loose rail on the fence, nailed back', secs: 60 },
    { key: 'house', name: 'a patch on the house', line: 'a board over the worn edge of the house', secs: 70 },
  ],
  work: [
    { key: 'dig', name: 'a hole in the ground', line: 'a hole dug in the ground', secs: 60 },
    { key: 'rake', name: 'raked soil', line: 'the ground raked into lines', secs: 40 },
    { key: 'clear', name: 'a cleared patch', line: 'a patch cleared of weeds and loose stones', secs: 50 },
  ],
}

export const entriesOf = (kind: ChangeKind): CatalogueEntry[] => CATALOGUE[kind] ?? []

/** The entry a spoken word points at, inside one kind. Never a guess across kinds. */
export function entryNamed(kind: ChangeKind, word: string): CatalogueEntry | null {
  const bare = String(word ?? '')
    .toLowerCase()
    .replace(/^(a|an|the)\s+/, '')
    .trim()
  if (!bare) return null
  const list = entriesOf(kind)
  const exact = list.find((e) => e.key === bare)
  if (exact) return exact
  return (
    list.find((e) => bare.includes(e.key) || e.name.toLowerCase().includes(bare)) ??
    list.find((e) => e.key.includes(bare)) ??
    null
  )
}

export const emptyYard = (): YardFile => ({ changes: [] })

const cleanWords = (text: string, max: number): string =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

/**
 * Read the yard file back, tolerantly.
 *
 * A file that was cut off, or a row the page cannot draw, is dropped and never
 * guessed at: a change that cannot be read is not a change.
 */
export function parseYard(raw: unknown): YardFile {
  const rows = (raw as { changes?: unknown })?.changes
  if (!Array.isArray(rows)) return emptyYard()
  const kinds: ChangeKind[] = ['build', 'move', 'plant', 'repair', 'work']
  const changes: YardChange[] = []
  for (const row of rows) {
    const r = row as Partial<YardChange>
    if (!r || typeof r !== 'object') continue
    if (!kinds.includes(r.kind as ChangeKind)) continue
    if (typeof r.x !== 'number' || typeof r.z !== 'number') continue
    if (!Number.isFinite(r.x) || !Number.isFinite(r.z)) continue
    if (!r.what || !r.why || !r.at) continue
    changes.push({
      id: String(r.id ?? `c-${changes.length}`),
      kind: r.kind as ChangeKind,
      what: String(r.what),
      name: String(r.name ?? r.what),
      why: String(r.why),
      x: r.x,
      z: r.z,
      place: String(r.place ?? 'middle'),
      at: String(r.at),
      day: Number.isFinite(r.day as number) ? (r.day as number) : 1,
    })
  }
  return { changes }
}

/** The file as it is written: one small file, newest last. */
export const serializeYard = (yard: YardFile): string =>
  `${JSON.stringify({ changes: (yard.changes ?? []).slice(-200) }, null, 2)}\n`

/** Where a change stands: in front of him, inside the ground he can walk. */
export function spotForChange(place: string, side = 0): { x: number; z: number } {
  const key = (SPOTS.some((s) => s.key === place) ? place : 'middle') as SpotKey
  const spot = spotOf(key)
  // a little to the side, so two changes at one place do not stand in each other
  const turn = spot.face + (side % 2 === 0 ? 0.25 : -0.25)
  const reach = 1.7 + (side % 3) * 0.55
  const x = spot.x + Math.sin(turn) * reach
  const z = spot.z + Math.cos(turn) * reach
  // the sandbox is outside the old edge, and the rest is the walkable ground
  const limX = key === 'sandbox' ? YARD.w / 2 + 8 : YARD.w / 2 - 0.8
  const limZ = key === 'sandbox' ? YARD.d / 2 + 8 : YARD.d / 2 - 0.8
  return { x: Math.max(-limX, Math.min(limX, round2(x))), z: Math.max(-limZ, Math.min(limZ, round2(z))) }
}

const round2 = (n: number): number => Math.round(n * 100) / 100

/**
 * Add one change.
 *
 * Both the thing and his reason are needed: a change with no words of his is a
 * thing done by nobody, and it is refused. The newest change at the same spot is
 * replaced rather than stacked, so a wall built twice is one wall.
 */
export function addChange(
  yard: YardFile,
  draft: { kind: ChangeKind; what: string; name: string; why: string; x: number; z: number; place: string },
  now: Date,
  day: number,
): YardChange | null {
  const why = cleanWords(draft.why, 160)
  // his own words, not a label and not one word with no reason in it
  if (why.split(' ').filter(Boolean).length < 2) return null
  const name = cleanWords(draft.name, 60)
  if (!name) return null
  const change: YardChange = {
    id: `c-${now.getTime()}-${(yard.changes?.length ?? 0) + 1}`,
    kind: draft.kind,
    what: cleanWords(draft.what, 30),
    name,
    why,
    x: round2(draft.x),
    z: round2(draft.z),
    place: draft.place,
    at: now.toISOString(),
    day,
  }
  const changes = (yard.changes ?? []).filter(
    (c) => !(c.kind === change.kind && c.what === change.what && Math.abs(c.x - change.x) < 0.3 && Math.abs(c.z - change.z) < 0.3),
  )
  yard.changes = [...changes, change].slice(-200)
  return change
}

/** How much a planted seed has really grown: 0 at planting, 1 after three days. */
export const PLANT_DAYS = 3

export function growthOf(change: YardChange, now: Date): number {
  if (change.kind !== 'plant') return 1
  const hours = (now.getTime() - Date.parse(change.at)) / 3_600_000
  if (!Number.isFinite(hours) || hours <= 0) return 0
  return Math.max(0, Math.min(1, hours / (PLANT_DAYS * 24)))
}

/** What a plant is doing now, in the world's own words. */
export function growthWords(change: YardChange, now: Date): string {
  const g = growthOf(change, now)
  if (g < 0.08) return 'nothing shows yet but the turned soil'
  if (g < 0.35) return 'a green shoot is up'
  if (g < 0.7) return 'a small plant with two leaves'
  if (g < 1) return 'a plant standing up, in leaf'
  return `a full plant, grown from the ${change.what === 'seed' ? 'seed' : change.what} he planted`
}

/** One line about a change, for the log, the observation and the page. */
export function changeLine(change: YardChange, now: Date): string {
  const where = SPOTS.find((s) => s.key === change.place)?.label ?? 'the yard'
  if (change.kind === 'plant') return `${change.name} at ${where}: ${growthWords(change, now)}.`
  return `${change.name} at ${where}.`
}

/** The changes that stand near a place, for the observation. */
export const changesNear = (yard: YardFile, place: string, max = 5): YardChange[] =>
  (yard.changes ?? []).filter((c) => c.place === place).slice(-max)

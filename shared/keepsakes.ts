import type { CreatureState } from './types'

/**
 * Small things Rivet makes and keeps at the places he visits.
 *
 * Every act here leaves one tidy, lasting mark in `state.world.keepsakes`.
 * Each place has one fixed spot and a fixed small number of slots: a new piece
 * replaces an old one instead of piling up on the grass. Nothing here asks a
 * model and nothing here invents a change that the page cannot draw.
 */

export type KeepsakeMark = { kind: string; name: string; at: string }

export type KeepsakeState = {
  /** the small shelf over the workbench: at most three finished carvings */
  workbench?: { shelf: KeepsakeMark[] }
  /** the one fixed cairn spot at the loose stones: at most five stones */
  stones?: { pieces: string[]; at: string | null }
  /** one pinned card or painted pebble on the notice board */
  board?: { mark: KeepsakeMark | null }
  /** one pinned card or painted pebble on the park notice board */
  parkboard?: { mark: KeepsakeMark | null }
  /** one leaf boat at the jetty, and the count of skipped stones */
  jetty?: { boat: KeepsakeMark | null; skips: number; lastSkipAt: string | null }
  /** one woven thing at the reeds */
  reeds?: { woven: KeepsakeMark | null }
  /** one swing or bird feeder on the big tree */
  tree?: { hang: KeepsakeMark | null }
  /** the fire pit he tends: burning or cold, and how many times tended */
  firepit?: { tended: number; burning: boolean; lastAt: string | null }
  /** rings touched into the water under the tree by the pond */
  pondtree?: { ripples: number; lastAt: string | null }
  /** the flat stone path swept clean, with one neat leaf pile at its edge */
  path?: { swept: number; lastAt: string | null }
}

export const KEEPSAKE_SLOTS = {
  workbenchShelf: 3,
  stones: 5,
  board: 1,
  parkboard: 1,
  jettyBoat: 1,
  reeds: 1,
  tree: 1,
} as const

export type KeepsakeJob = {
  name: string
  place: string
  label: string
  line: string
  secs: number
  activity: string
}

export const KEEPSAKE_JOBS: KeepsakeJob[] = [
  { name: 'carve', place: 'workbench', label: 'whittle a small piece', line: 'whittle one small piece at the workbench and set it on the shelf', secs: 45, activity: 'whittling a small piece at the workbench' },
  { name: 'cairn', place: 'stones', label: 'add a stone to the cairn', line: 'set one stone on the cairn at the loose stones, in the one fixed spot', secs: 35, activity: 'building the cairn at the loose stones' },
  { name: 'pinmark', place: 'board', label: 'pin a card on the notice board', line: 'pin one small card or painted pebble on the notice board, in its one slot', secs: 30, activity: 'pinning a card on the notice board' },
  { name: 'pinmark', place: 'parkboard', label: 'pin a painted pebble on the park board', line: 'pin one painted pebble or card on the park notice board, in its one slot', secs: 30, activity: 'pinning a painted pebble on the park board' },
  { name: 'floatboat', place: 'jetty', label: 'float a leaf boat from the jetty', line: 'fold a leaf boat and float it on the pond from the small jetty', secs: 35, activity: 'floating a leaf boat from the jetty' },
  { name: 'skipstone', place: 'jetty', label: 'skip a stone from the jetty', line: 'skip one flat stone across the pond from the small jetty', secs: 30, activity: 'skipping a stone from the jetty' },
  { name: 'tendfire', place: 'firepit', label: 'tend the fire pit', line: 'tend the small fire in the fire pit and leave it burning warm', secs: 40, activity: 'tending the fire pit' },
  { name: 'weave', place: 'reeds', label: 'cut reeds and weave one small thing', line: 'cut a few reeds at the pond edge and weave one small mat', secs: 45, activity: 'weaving a small mat from the reeds' },
  { name: 'hangswing', place: 'tree', label: 'hang a swing on the big tree', line: 'hang a small rope swing from the low branch of the big tree', secs: 45, activity: 'hanging a swing on the big tree' },
  { name: 'hangfeeder', place: 'tree', label: 'hang a bird feeder on the big tree', line: 'hang a small bird feeder from the low branch of the big tree', secs: 40, activity: 'hanging a bird feeder on the big tree' },
  { name: 'touchwater', place: 'pondtree', label: 'touch the water under the tree', line: 'dip a hand in the pond under the tree and watch the rings spread', secs: 30, activity: 'touching the water under the tree' },
  { name: 'sweepflags', place: 'path', label: 'sweep the flat stone path', line: 'sweep the flat stone path clean and leave one neat pile of leaves at its edge', secs: 35, activity: 'sweeping the flat stone path' },
]

export const KEEPSAKE_JOB_NAMES: Set<string> = new Set(KEEPSAKE_JOBS.map((j) => j.name))
export const KEEPSAKE_JOBS_AT: Record<string, KeepsakeJob[]> = KEEPSAKE_JOBS.reduce(
  (out, job) => {
    ;(out[job.place] ??= []).push(job)
    return out
  },
  {} as Record<string, KeepsakeJob[]>,
)

type WorldHost = {
  world?: { keepsakes?: KeepsakeState } & Record<string, unknown>
}

/** The keepsakes part of his world record, made once and changed in place. */
export function keepsakesOf(state: CreatureState): KeepsakeState {
  const host = state as unknown as WorldHost
  if (!host.world || typeof host.world !== 'object') host.world = {}
  if (!host.world.keepsakes || typeof host.world.keepsakes !== 'object') host.world.keepsakes = {}
  return host.world.keepsakes
}

const clean = (text: string, max: number): string =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

/** A short real word from his own record, so the piece is his and not a default. */
function ownWord(state: CreatureState, fallback: string): string {
  const host = state as unknown as {
    wonders?: { what?: string; text?: string }[]
    made?: { kind?: string; title?: string; subject?: string }[]
    journal?: { text?: string }[]
    thoughtLog?: { text?: string }[]
  }
  const pool: string[] = []
  // a real thing he is wondering about or painted is the cleanest name for a piece
  const namedWondering = [...(host.wonders ?? [])].reverse().find((w) => clean(String(w.what ?? ''), 40))
  if (namedWondering?.what) return clean(namedWondering.what, 40)
  for (const m of host.made ?? []) {
    if (m.kind !== 'painting') continue
    const s = clean(String(m.subject ?? m.title ?? ''), 40)
    if (s) pool.push(s)
  }
  // an act line or a long sentence makes an odd carving name; keep short real phrases
  const short = (text: string | undefined): string => {
    const s = clean(String(text ?? ''), 40)
    if (!s) return ''
    if (/^(walked|walking|standing|stood|sat|sitting|looked|wondered|picked|made|set|swept|cleared|whittled|carved|you)\b/i.test(s)) return ''
    return s.split(/\s+/).length <= 5 ? s : ''
  }
  for (const j of host.journal ?? []) {
    const s = short(j.text)
    if (s) pool.push(s)
  }
  for (const t of host.thoughtLog ?? []) {
    const s = short(t.text)
    if (s) pool.push(s)
  }
  if (!pool.length) return fallback
  const pick = pool[(state.decisions?.length ?? 0) % pool.length]
  const words = pick.split(/\s+/).filter(Boolean).slice(0, 3).join(' ')
  return words || fallback
}

export type KeepsakeResult = {
  message: string
  changes: Record<string, string | number | boolean>
  observations?: string[]
}

/**
 * Do one keepsake act, for real.
 *
 * The act must belong to the place where he stands. Every branch changes the
 * bounded keepsake record and says what changed in the world's own words.
 */
export function runKeepsakeJob(name: string, state: CreatureState, now: Date, place: string): KeepsakeResult | string {
  const job = KEEPSAKE_JOBS.find((j) => j.name === name && j.place === place)
  if (!job) {
    const other = KEEPSAKE_JOBS.find((j) => j.name === name)
    if (!other) return `"${name}" is not something you can make here.`
    return `That is done at ${other.place}, and you are standing at ${place}.`
  }
  const at = now.toISOString()
  const k = keepsakesOf(state)
  const done = (message: string, changes: Record<string, string | number | boolean>, observation: string): KeepsakeResult => ({
    message,
    changes: { ...changes, place: job.place, station: job.label },
    observations: [observation],
  })

  switch (name) {
    case 'carve': {
      const word = ownWord(state, 'a small bird')
      const piece = `a carving of ${word}`
      const shelf = [...(k.workbench?.shelf ?? [])]
      shelf.push({ kind: 'carving', name: piece, at })
      while (shelf.length > KEEPSAKE_SLOTS.workbenchShelf) shelf.shift()
      k.workbench = { shelf }
      return done(
        `You whittled ${piece} at the workbench and set it on the shelf. The shelf holds ${shelf.length} of ${KEEPSAKE_SLOTS.workbenchShelf} pieces, newest last.`,
        { carved: piece, shelf: shelf.length },
        'The shavings are swept into one small pile and the shelf stays tidy.',
      )
    }
    case 'cairn': {
      const word = ownWord(state, 'the pond')
      const pieces = [...(k.stones?.pieces ?? [])]
      pieces.push(word)
      while (pieces.length > KEEPSAKE_SLOTS.stones) pieces.shift()
      k.stones = { pieces, at }
      return done(
        `You set one stone on the cairn at the loose stones. The cairn is ${pieces.length} of ${KEEPSAKE_SLOTS.stones} stones high, all in the one fixed spot.`,
        { cairn: pieces.length, stones: pieces.length },
        'The stones balance and the grass around the spot stays clear.',
      )
    }
    case 'pinmark': {
      const word = ownWord(state, 'the pond')
      const pebble = place === 'parkboard'
      const mark: KeepsakeMark = {
        kind: pebble ? 'pebble' : 'card',
        name: pebble ? `a painted pebble with ${word}` : `a card with ${word}`,
        at,
      }
      if (place === 'parkboard') k.parkboard = { mark }
      else k.board = { mark }
      return done(
        pebble
          ? `You pinned ${mark.name} on the park notice board, in its one slot. The old one came down first.`
          : `You pinned ${mark.name} on the notice board, in its one slot. The old one came down first.`,
        { pinned: mark.name, slot: 1 },
        'It hangs straight under the pin and nothing else is added to the board.',
      )
    }
    case 'floatboat': {
      const word = ownWord(state, 'the reeds')
      const boat: KeepsakeMark = { kind: 'leafboat', name: `a leaf boat folded from ${word}`, at }
      k.jetty = { boat, skips: k.jetty?.skips ?? 0, lastSkipAt: k.jetty?.lastSkipAt ?? null }
      return done(
        `You folded ${boat.name} and floated it on the pond from the small jetty. It sits on the water by the end of the planks.`,
        { boat: boat.name, slot: 1 },
        'The leaf boat turns slowly on the water and stays close to the jetty.',
      )
    }
    case 'skipstone': {
      const skips = Math.min(99, (k.jetty?.skips ?? 0) + 1)
      k.jetty = { boat: k.jetty?.boat ?? null, skips, lastSkipAt: at }
      return done(
        `You skipped a flat stone across the pond from the small jetty. It jumped ${2 + (skips % 3)} times and left rings on the water. That is ${skips} ${skips === 1 ? 'skip' : 'skips'} from the jetty.`,
        { skips, slot: 1 },
        'The rings widen and fade, and the jetty stays clear.',
      )
    }
    case 'tendfire': {
      const tended = (k.firepit?.tended ?? 0) + 1
      k.firepit = { tended, burning: true, lastAt: at }
      return done(
        `You tended the fire pit: you set the logs straight and coaxed the small flame up. The fire is burning, tended ${tended} ${tended === 1 ? 'time' : 'times'}.`,
        { tended, burning: true },
        'The flame catches the dry wood and the stone ring holds the warmth.',
      )
    }
    case 'weave': {
      const word = ownWord(state, 'the pond')
      const woven: KeepsakeMark = { kind: 'woven', name: `a small woven mat of reeds and ${word}`, at }
      k.reeds = { woven }
      return done(
        `You cut a few reeds at the pond edge and wove ${woven.name}. It lies in the one fixed spot by the reeds.`,
        { woven: woven.name, slot: 1 },
        'The reeds are cut clean and the mat lies flat, not scattered.',
      )
    }
    case 'hangswing': {
      const hang: KeepsakeMark = { kind: 'swing', name: 'a small rope swing', at }
      k.tree = { hang }
      return done(
        `You hung a small rope swing from the low branch of the big tree. It hangs straight over the grass and replaces anything that was there before.`,
        { hang: 'swing', slot: 1 },
        'The rope is knotted tight and the seat hangs level.',
      )
    }
    case 'hangfeeder': {
      const hang: KeepsakeMark = { kind: 'feeder', name: 'a small bird feeder', at }
      k.tree = { hang }
      return done(
        `You hung a small bird feeder from the low branch of the big tree. It hangs straight and replaces anything that was there before.`,
        { hang: 'feeder', slot: 1 },
        'The feeder sways a little and the seed sits in its tray.',
      )
    }
    case 'touchwater': {
      const ripples = Math.min(99, (k.pondtree?.ripples ?? 0) + 1)
      k.pondtree = { ripples, lastAt: at }
      return done(
        `You dipped a hand in the pond under the tree and watched the rings spread. That is ${ripples} ${ripples === 1 ? 'ring' : 'rings'} on the water.`,
        { ripples },
        'The water is cool and the rings widen out under the leaves.',
      )
    }
    case 'sweepflags': {
      const swept = Math.min(99, (k.path?.swept ?? 0) + 1)
      k.path = { swept, lastAt: at }
      return done(
        `You swept the flat stone path clean and left one neat pile of leaves at its edge. The flags are clear, swept ${swept} ${swept === 1 ? 'time' : 'times'}.`,
        { swept },
        'The flags show pale and the leaf pile sits tidy at the path edge.',
      )
    }
    default:
      return `"${name}" is not something you can make here.`
  }
}

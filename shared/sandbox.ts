import type { CreatureState } from './types'

/**
 * The sandbox on its own plot: its ground, its box, its loose tools and the
 * real work he does in the sand.
 *
 * One source for the mind, the checks and the page. Every number here is in the
 * yard's own coordinates, so a hole, a mound, the bucket and the wheelbarrow can
 * be read straight from the state file and drawn in the same place.
 *
 * Nothing here asks a model and nothing here is decoration: digging cuts a real
 * hole, piling raises a real mound, the bucket carries sand and the wheelbarrow
 * moves with its load. Smoothing clears only the holes and mounds he made.
 */

export const SANDBOX = {
  cx: 13.55,
  cz: 9.55,
  /** the plot's own ground and edge, clear of the fire pit and the journal plot */
  plot: { x0: 10.72, x1: 16.42, z0: 7.95, z1: 11.95 },
  /** the wooden box: outer edge, wall thickness, inner sand and heights */
  outerW: 3.6,
  outerD: 2.5,
  wallT: 0.24,
  wallH: 0.72,
  innerW: 3.12,
  innerD: 2.02,
  baseY: 0.06,
  wallTop: 0.78,
  sandY: 0.46,
  floorY: 0.08,
  maxHoleDepth: 0.34,
  /** the statue stands on the plot just south of the box, as it always has */
  statue: { x: 13.55, z: 11.33 },
} as const

export type SandSpot = { x: number; z: number }

export type SandHole = {
  id: string
  /** yard coordinates of the hole's centre */
  x: number
  z: number
  radius: number
  /** how far the sand drops below its surface, in yard units */
  depth: number
  /** the day he dug it */
  day: number
  date: string
  at: string
}

export type SandPile = {
  id: string
  /** yard coordinates of the mound's centre */
  x: number
  z: number
  radius: number
  /** how high the mound stands above the sand, in yard units */
  height: number
  /** the day he last piled or moved it */
  day: number
  date: string
  at: string
  movedDay?: number
}

export type SandboxBucket = {
  /** yard coordinates: one of the four edges of the wooden box */
  x: number
  z: number
  full: boolean
  carries: number
  day: number
  date: string
  at: string
}

export type SandboxBarrow = {
  /** yard coordinates: one of the spots on the sandbox plot */
  x: number
  z: number
  loaded: boolean
  pushes: number
  loads: number
  day: number
  date: string
  at: string
}

export type SandLogLine = {
  at: string
  day: number
  act: SandAction
  note: string
  from?: SandSpot
  to?: SandSpot
  holeId?: string
  pileId?: string
}

export type SandboxWork = {
  /** every hole he dug, with the day and the depth */
  holes: SandHole[]
  /** every mound he piled or moved, with the day and the height */
  piles: SandPile[]
  /** the bucket on the edge: where it sits, whether it is full, and the day */
  bucket: SandboxBucket
  /** the wheelbarrow on the plot: where it sits, whether it is loaded, and the day */
  barrow: SandboxBarrow
  /** when he last smoothed the sand flat, and the day */
  smoothedAt?: string
  smoothedDay?: number
  /** what he did at the sandbox, newest last */
  work: SandLogLine[]
  at: string
}

export type SandAction = 'bucket' | 'digsand' | 'pilesand' | 'pushbarrow' | 'smoothsand'

export const SAND_ACTIONS: SandAction[] = ['bucket', 'digsand', 'pilesand', 'pushbarrow', 'smoothsand']

export const isSandAction = (name: string): name is SandAction => (SAND_ACTIONS as string[]).includes(name)

/** The four places on the wooden edge where the bucket can sit. */
export const BUCKET_SPOTS: SandSpot[] = [
  { x: 14.55, z: SANDBOX.cz - SANDBOX.outerD / 2 },
  { x: SANDBOX.cx + SANDBOX.outerW / 2, z: 9.25 },
  { x: 12.55, z: SANDBOX.cz + SANDBOX.outerD / 2 },
  { x: SANDBOX.cx - SANDBOX.outerW / 2, z: 9.95 },
]

/** Six places on the plot beside the box where the wheelbarrow can stand. */
export const BARROW_SPOTS: (SandSpot & { pile: SandSpot })[] = [
  { x: 11.24, z: 10.15, pile: { x: 12.36, z: 9.55 } },
  { x: 11.24, z: 8.95, pile: { x: 13.15, z: 8.9 } },
  { x: 15.92, z: 8.95, pile: { x: 14.74, z: 8.9 } },
  { x: 15.92, z: 10.15, pile: { x: 14.74, z: 10.2 } },
]

/** The clear cells in the sand for holes and mounds, in a checkerboard. */
export const DIG_SPOTS: SandSpot[] = [
  { x: 12.36, z: 8.9 },
  { x: 13.95, z: 8.9 },
  { x: 13.15, z: 9.55 },
  { x: 14.74, z: 9.55 },
  { x: 12.36, z: 10.2 },
  { x: 13.95, z: 10.2 },
]

export const PILE_SPOTS: SandSpot[] = [
  { x: 13.15, z: 8.9 },
  { x: 14.74, z: 8.9 },
  { x: 12.36, z: 9.55 },
  { x: 13.95, z: 9.55 },
  { x: 13.15, z: 10.2 },
  { x: 14.74, z: 10.2 },
]

export const BUCKET_HOME: SandSpot = BUCKET_SPOTS[0]
export const BARROW_HOME: SandSpot = { x: BARROW_SPOTS[0].x, z: BARROW_SPOTS[0].z }

/** True when a point lies inside the sand, not on the wooden wall or the plot. */
export const onSand = (x: number, z: number): boolean =>
  Math.abs(x - SANDBOX.cx) <= SANDBOX.innerW / 2 + 0.02 && Math.abs(z - SANDBOX.cz) <= SANDBOX.innerD / 2 + 0.02

export const defaultSandbox = (day = 0, at = ''): SandboxWork => ({
  holes: [],
  piles: [],
  bucket: { ...BUCKET_HOME, full: false, carries: 0, day, date: '', at },
  barrow: { ...BARROW_HOME, loaded: false, pushes: 0, loads: 0, day, date: '', at },
  work: [],
  at,
})

const host = (state: CreatureState): { sandbox?: SandboxWork } => state as unknown as { sandbox?: SandboxWork }

/** His sandbox record, made once and kept after that. Older files gain the defaults. */
export function sandboxOf(state: CreatureState): SandboxWork {
  const h = host(state)
  if (!h.sandbox || typeof h.sandbox !== 'object') {
    h.sandbox = defaultSandbox(Number.isFinite(state.day) ? state.day : 0, state.lastTick ?? '')
  }
  const sb = h.sandbox
  if (!Array.isArray(sb.holes)) sb.holes = []
  if (!Array.isArray(sb.piles)) sb.piles = []
  if (!Array.isArray(sb.work)) sb.work = []
  if (!sb.bucket || typeof sb.bucket !== 'object') sb.bucket = defaultSandbox().bucket
  if (!sb.barrow || typeof sb.barrow !== 'object') sb.barrow = defaultSandbox().barrow
  if (!Number.isFinite(sb.bucket.x) || !Number.isFinite(sb.bucket.z)) {
    sb.bucket.x = BUCKET_HOME.x
    sb.bucket.z = BUCKET_HOME.z
  }
  if (!Number.isFinite(sb.barrow.x) || !Number.isFinite(sb.barrow.z)) {
    sb.barrow.x = BARROW_HOME.x
    sb.barrow.z = BARROW_HOME.z
  }
  if (typeof sb.at !== 'string') sb.at = state.lastTick ?? ''
  return sb
}

/** A plain copy for `state.world.sandbox`, so the page can read either record. */
export const sandboxCopy = (work: SandboxWork): SandboxWork => JSON.parse(JSON.stringify(work)) as SandboxWork

/** One plain line about the sand, the bucket and the wheelbarrow. */
export function sandboxLine(work: SandboxWork): string {
  const nh = work.holes.length
  const np = work.piles.length
  const sand =
    nh === 0 && np === 0
      ? 'The sand is level and smooth.'
      : `The sand holds ${nh} ${nh === 1 ? 'hole' : 'holes'} and ${np} ${np === 1 ? 'mound' : 'mounds'}.`
  return `${sand} The bucket is ${work.bucket.full ? 'full' : 'empty'} on the edge, and the wheelbarrow is ${work.barrow.loaded ? 'loaded' : 'empty'} on the plot.`
}

const isoDate = (now: Date): string => now.toISOString().slice(0, 10)
const round = (n: number): number => Math.round(n * 100) / 100

const nearestSpot = (spots: SandSpot[], at: SandSpot): number => {
  let best = 0
  let dist = Infinity
  spots.forEach((s, i) => {
    const d = Math.hypot(s.x - at.x, s.z - at.z)
    if (d < dist) {
      dist = d
      best = i
    }
  })
  return best
}

const freeSpot = (spots: SandSpot[], holes: SandHole[], piles: SandPile[], gap = 0.24): SandSpot | null =>
  spots.find(
    (s) =>
      !holes.some((h) => Math.hypot(h.x - s.x, h.z - s.z) < gap) &&
      !piles.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < gap),
  ) ?? null

const addLog = (sb: SandboxWork, line: SandLogLine): void => {
  sb.work = [...sb.work, line].slice(-60)
}

const newHole = (sb: SandboxWork, spot: SandSpot, now: Date, day: number): SandHole => {
  const hole: SandHole = {
    id: `hole-${now.getTime()}-${sb.holes.length + 1}`,
    x: round(spot.x),
    z: round(spot.z),
    radius: 0.3,
    depth: 0.22,
    day,
    date: isoDate(now),
    at: now.toISOString(),
  }
  sb.holes.push(hole)
  return hole
}

const newPile = (sb: SandboxWork, spot: SandSpot, now: Date, day: number, height = 0.38): SandPile => {
  const pile: SandPile = {
    id: `pile-${now.getTime()}-${sb.piles.length + 1}`,
    x: round(spot.x),
    z: round(spot.z),
    radius: 0.32,
    height,
    day,
    date: isoDate(now),
    at: now.toISOString(),
  }
  sb.piles.push(pile)
  return pile
}

export type SandboxResult =
  | {
      ok: true
      message: string
      activity: string
      note: string
      changes: Record<string, string | number | boolean>
      observations: string[]
    }
  | { ok: false; why: string }

/** One real act at the sandbox. Null-safe work, all of it stored in state.sandbox. */
export function runSandboxAct(state: CreatureState, act: SandAction, now: Date): SandboxResult {
  const sb = sandboxOf(state)
  const day = Number.isFinite(state.day) ? state.day : 0
  const date = isoDate(now)
  const at = now.toISOString()

  if (act === 'digsand') {
    let hole: SandHole
    let deepened = false
    const spot = freeSpot(DIG_SPOTS, sb.holes, sb.piles)
    if (spot) {
      hole = newHole(sb, spot, now, day)
    } else if (sb.holes.length) {
      // every clear cell is taken: the next spade goes deeper in the newest hole
      hole = sb.holes[sb.holes.length - 1]
      hole.depth = round(Math.min(SANDBOX.maxHoleDepth, hole.depth + 0.04))
      hole.day = day
      hole.date = date
      hole.at = at
      deepened = true
    } else {
      hole = newHole(sb, DIG_SPOTS[0], now, day)
    }
    sb.at = at
    const note = `${deepened ? 'dug the hole deeper' : 'dug a new hole in the sand'} (${sb.holes.length} ${sb.holes.length === 1 ? 'hole' : 'holes'})`
    addLog(sb, { at, day, act, note, holeId: hole.id, to: { x: hole.x, z: hole.z } })
    return {
      ok: true,
      activity: 'digging a hole in the sand',
      note,
      message: deepened
        ? `You dug the hole deeper. It is now ${hole.depth} deep, and the sandbox holds ${sb.holes.length} holes.`
        : `You dug a hole in the sand. There are now ${sb.holes.length} ${sb.holes.length === 1 ? 'hole' : 'holes'} in the sandbox.`,
      changes: {
        sandbox: 'digsand',
        hole: hole.id,
        holes: sb.holes.length,
        depth: hole.depth,
        holeX: hole.x,
        holeZ: hole.z,
        place: 'sandbox',
        station: 'the sandbox',
      },
      observations: ['The hole stays in the sand, and the darker sand inside it shows how deep it goes.'],
    }
  }

  if (act === 'pilesand') {
    let pile: SandPile
    let grew = false
    const spot = freeSpot(PILE_SPOTS, sb.holes, sb.piles)
    if (spot) {
      pile = newPile(sb, spot, now, day)
    } else if (sb.piles.length) {
      pile = sb.piles[sb.piles.length - 1]
      pile.height = round(Math.min(0.9, pile.height + 0.06))
      pile.day = day
      pile.date = date
      pile.at = at
      grew = true
    } else {
      pile = newPile(sb, PILE_SPOTS[0], now, day)
    }
    sb.at = at
    const note = `${grew ? 'piled the mound higher' : 'piled up a new mound of sand'} (${sb.piles.length} ${sb.piles.length === 1 ? 'mound' : 'mounds'})`
    addLog(sb, { at, day, act, note, pileId: pile.id, to: { x: pile.x, z: pile.z } })
    return {
      ok: true,
      activity: 'piling the sand up',
      note,
      message: grew
        ? `You piled more sand on the mound. It stands ${pile.height} high, and the sandbox holds ${sb.piles.length} mounds.`
        : `You piled the sand up into a mound. There are now ${sb.piles.length} ${sb.piles.length === 1 ? 'mound' : 'mounds'} in the sandbox.`,
      changes: {
        sandbox: 'pilesand',
        pile: pile.id,
        piles: sb.piles.length,
        height: pile.height,
        pileX: pile.x,
        pileZ: pile.z,
        place: 'sandbox',
        station: 'the sandbox',
      },
      observations: ['The mound stays where you piled it and stands above the flat sand.'],
    }
  }

  if (act === 'smoothsand') {
    if (!sb.holes.length && !sb.piles.length)
      return { ok: false, why: 'The sand is already flat. There are no holes or mounds to smooth.' }
    const holes = sb.holes.length
    const piles = sb.piles.length
    sb.holes = []
    sb.piles = []
    sb.smoothedAt = at
    sb.smoothedDay = day
    sb.at = at
    const note = `smoothed the sand flat (${holes} holes and ${piles} mounds cleared)`
    addLog(sb, { at, day, act, note })
    return {
      ok: true,
      activity: 'smoothing the sand flat',
      note,
      message: `You smoothed the sand flat again. ${holes} ${holes === 1 ? 'hole' : 'holes'} and ${piles} ${piles === 1 ? 'mound' : 'mounds'} are gone.`,
      changes: {
        sandbox: 'smoothsand',
        holes: 0,
        piles: 0,
        holesCleared: holes,
        pilesCleared: piles,
        place: 'sandbox',
        station: 'the sandbox',
      },
      observations: ['The bucket and the wheelbarrow stay where they are, and the sand is level again.'],
    }
  }

  if (act === 'bucket') {
    const b = sb.bucket
    const from = { x: b.x, z: b.z }
    const idx = nearestSpot(BUCKET_SPOTS, b)
    const to = BUCKET_SPOTS[(idx + 1) % BUCKET_SPOTS.length]
    let hole: SandHole | undefined
    let pile: SandPile | undefined
    let filled = false
    if (!b.full) {
      filled = true
      const free = freeSpot(DIG_SPOTS, sb.holes, sb.piles)
      if (free) hole = newHole(sb, free, now, day)
      else if (sb.holes.length) {
        hole = sb.holes[sb.holes.length - 1]
        hole.depth = round(Math.min(SANDBOX.maxHoleDepth, hole.depth + 0.04))
        hole.day = day
        hole.date = date
        hole.at = at
      } else {
        hole = newHole(sb, DIG_SPOTS[0], now, day)
      }
      b.full = true
    } else {
      // carry the full bucket and tip it on a mound, growing the pile for real
      const last = sb.piles[sb.piles.length - 1]
      if (last) {
        pile = last
        pile.height = round(Math.min(0.9, pile.height + 0.06))
        pile.day = day
        pile.date = date
        pile.at = at
      } else {
        const free = freeSpot(PILE_SPOTS, sb.holes, sb.piles, 0.24) ?? PILE_SPOTS[PILE_SPOTS.length - 1]
        pile = newPile(sb, free, now, day, 0.36)
      }
      b.full = false
    }
    b.x = to.x
    b.z = to.z
    b.carries += 1
    b.day = day
    b.date = date
    b.at = at
    sb.at = at
    const note = filled
      ? `filled the bucket from the sand and carried it to a new edge spot (${hole ? 'hole ' + hole.id : 'sand'})`
      : `carried the full bucket and tipped the sand onto ${pile ? 'mound ' + pile.id : 'a mound'}`
    addLog(sb, {
      at,
      day,
      act,
      note,
      from,
      to: { x: b.x, z: b.z },
      ...(hole ? { holeId: hole.id } : {}),
      ...(pile ? { pileId: pile.id } : {}),
    })
    return {
      ok: true,
      activity: 'filling the bucket and carrying it',
      note,
      message: filled
        ? `You filled the bucket with sand${hole ? ' from the sand' : ''} and carried it along the edge. The bucket is full.`
        : `You carried the full bucket along the edge and tipped it onto the mound. The bucket is empty and the mound is higher.`,
      changes: {
        sandbox: 'bucket',
        full: b.full,
        carries: b.carries,
        bucketX: b.x,
        bucketZ: b.z,
        side: idx === 0 ? 'north' : idx === 1 ? 'east' : idx === 2 ? 'south' : 'west',
        ...(hole ? { hole: hole.id, holes: sb.holes.length } : {}),
        ...(pile ? { pile: pile.id, piles: sb.piles.length, pileHeight: pile.height } : {}),
        place: 'sandbox',
        station: 'the sandbox',
      },
      observations: [
        filled
          ? 'A hole is left in the sand, the bucket sits full on the edge, and the day is kept with it.'
          : 'The bucket is light again, and the mound grew by the sand it carried.',
      ],
    }
  }

  if (act === 'pushbarrow') {
    const b = sb.barrow
    const from = { x: b.x, z: b.z }
    const idx = nearestSpot(BARROW_SPOTS, b)
    let nextIdx = (idx + 1) % BARROW_SPOTS.length
    let pile = sb.piles[sb.piles.length - 1]
    // the mound must really move with the barrow, so skip a spot whose mound
    // is already where the pile stands
    if (pile && Math.hypot(pile.x - BARROW_SPOTS[nextIdx].pile.x, pile.z - BARROW_SPOTS[nextIdx].pile.z) < 0.05)
      nextIdx = (nextIdx + 1) % BARROW_SPOTS.length
    const next = BARROW_SPOTS[nextIdx]
    let pileFrom: SandSpot | null = null
    if (pile) {
      pileFrom = { x: pile.x, z: pile.z }
      pile.x = next.pile.x
      pile.z = next.pile.z
      pile.day = day
      pile.date = date
      pile.at = at
      pile.movedDay = day
    } else {
      // the first load comes off the sand, leaving a small hole behind
      const free = freeSpot(DIG_SPOTS, sb.holes, sb.piles)
      if (free) newHole(sb, free, now, day)
      pile = newPile(sb, next.pile, now, day, 0.34)
    }
    b.x = next.x
    b.z = next.z
    b.loaded = true
    b.pushes += 1
    b.loads += 1
    b.day = day
    b.date = date
    b.at = at
    sb.at = at
    const note = `loaded the wheelbarrow and pushed it from (${from.x}, ${from.z}) to (${b.x}, ${b.z}); ${pile ? 'mound ' + pile.id : 'a mound'} moved with it`
    addLog(sb, { at, day, act, note, from, to: { x: b.x, z: b.z }, ...(pile ? { pileId: pile.id } : {}) })
    return {
      ok: true,
      activity: 'loading the wheelbarrow and pushing it',
      note,
      message: `You loaded the wheelbarrow and pushed it to a new spot on the sandbox plot. The load and the mound moved with it.`,
      changes: {
        sandbox: 'pushbarrow',
        barrowX: b.x,
        barrowZ: b.z,
        barrowFromX: from.x,
        barrowFromZ: from.z,
        loaded: 1,
        pushes: b.pushes,
        ...(pile
          ? { pile: pile.id, pileX: pile.x, pileZ: pile.z, pileFromX: pileFrom?.x ?? pile.x, pileFromZ: pileFrom?.z ?? pile.z }
          : {}),
        place: 'sandbox',
        station: 'the sandbox',
      },
      observations: ['The wheelbarrow stands at its new spot on the plot, and the sand mound moved to the same side.'],
    }
  }

  return { ok: false, why: `"${String(act)}" is not something you can do at the sandbox.` }
}

/** A stable signature for the page pulse, so a real change paints and a poll does not. */
export const sandboxSignature = (work?: SandboxWork | null): string => {
  if (!work) return ''
  return [
    work.holes.map((h) => `${h.id}:${h.x}:${h.z}:${h.depth}:${h.day}`).join(','),
    work.piles.map((p) => `${p.id}:${p.x}:${p.z}:${p.height}:${p.day}`).join(','),
    `${work.bucket?.x},${work.bucket?.z},${work.bucket?.full ? 1 : 0},${work.bucket?.carries ?? 0},${work.bucket?.day ?? 0}`,
    `${work.barrow?.x},${work.barrow?.z},${work.barrow?.loaded ? 1 : 0},${work.barrow?.pushes ?? 0},${work.barrow?.day ?? 0}`,
    work.smoothedAt ?? '',
  ].join('|')
}

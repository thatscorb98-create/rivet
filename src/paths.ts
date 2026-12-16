import { SPOTS, YARD, type Spot } from '../shared/zoo'
import { ROOMS, roomOfPlace, roomStandFor, roomWallBlocked } from '../shared/rooms'

/**
 * The way he walks: a route round the house, not through it.
 *
 * The yard is one flat place. The house takes the back middle of it, and that
 * box is the only thing in the way. A small grid covers the rest, and a route
 * is the shortest line of free cells between two points. The line is then pulled
 * tight, so he goes straight and does not zigzag from cell to cell.
 *
 * Nothing here knows about the camera or the page: it gives points in the yard.
 */

/** Where the house walls are, in the yard's own coordinates. */
export const HOUSE = { x0: ROOMS.house.x0, x1: ROOMS.house.x1, z0: ROOMS.house.z0, z1: ROOMS.house.z1 }

const CELL = 0.5

/** How far right the walkable ground goes: the park, the street and its plots. */
const STREET_X1 = 26

const LIMIT = {
  x0: -YARD.w / 2 + 1.0,
  // one open map: his feet go from the park onto the street and into the fronts
  x1: STREET_X1,
  z0: -YARD.d / 2 + 1.0,
  z1: YARD.d / 2 - 1.0,
}

const NX = Math.floor((LIMIT.x1 - LIMIT.x0) / CELL) + 1
const NZ = Math.floor((LIMIT.z1 - LIMIT.z0) / CELL) + 1

/** The things in the yard he must walk round, not through. The rooms have real
 *  walls, so the three room places are kept out of this list: a wall blocks
 *  them and the doorway lets him in. */
const PROPS = SPOTS.filter((s) => s.key !== 'middle' && !roomOfPlace(s.key)).map((s) => ({
  key: s.key,
  x: s.x,
  z: s.z,
}))

/** His middle stays this far from a prop, so he never stands inside one. */
const PROP_PAD = 0.95

/** Where he stops short of a prop: in front of it, not in it. */
const STAND_OFF = 1.05

/** the prop he is walking to now. He may come close to that one and no other */
let headingFor = ''

/**
 * The pond and the stream that feeds it, in yard coordinates. The footbridge
 * deck is the only dry way across the stream; its two landings sit on the banks.
 */
export const BRIDGE = {
  x: 7.0,
  z: 9.0,
  // u runs along the stream, v along the deck (from south landing to north)
  ux: 0.9553,
  uz: 0.2955,
  vx: -0.2955,
  vz: 0.9553,
  north: { x: 6.53, z: 10.53 },
  south: { x: 7.55, z: 7.45 },
}

const POND = { x: 3.4, z: 7.2, rx: 2.7, rz: 1.82 }
const STREAM = {
  ax: 4.8,
  az: 8.32,
  bx: 9.77,
  bz: 9.86,
  half: 0.56,
}

const inPond = (x: number, z: number): boolean => {
  const dx = (x - POND.x) / POND.rx
  const dz = (z - POND.z) / POND.rz
  return dx * dx + dz * dz < 1
}

const streamDist = (x: number, z: number): number => {
  const dx = STREAM.bx - STREAM.ax
  const dz = STREAM.bz - STREAM.az
  const len = dx * dx + dz * dz
  const t = Math.max(0, Math.min(1, ((x - STREAM.ax) * dx + (z - STREAM.az) * dz) / len))
  return Math.hypot(x - (STREAM.ax + dx * t), z - (STREAM.az + dz * t))
}

/** True while his feet are on the plank deck over the stream. */
export const onBridge = (x: number, z: number): boolean => {
  const dx = x - BRIDGE.x
  const dz = z - BRIDGE.z
  const across = dx * BRIDGE.ux + dz * BRIDGE.uz
  const along = dx * BRIDGE.vx + dz * BRIDGE.vz
  return Math.abs(across) <= 0.8 && Math.abs(along) <= 2.15
}

/** true when his middle can stand there */
const freeAt = (x: number, z: number): boolean => {
  // the real walls, with only the open doorway cut through them
  if (roomWallBlocked(x, z)) return false
  // he cannot walk into the pond, or into the stream except over the bridge deck
  if (inPond(x, z)) return false
  if (streamDist(x, z) < STREAM.half && !onBridge(x, z)) return false
  for (const p of PROPS) {
    if (p.key === headingFor) continue
    if (Math.hypot(x - p.x, z - p.z) < PROP_PAD) return false
  }
  return true
}

/** true when a point is free of walls and props, for a check of a real route */
export const walkableAt = (x: number, z: number): boolean => freeAt(x, z)

/** the point he stands at to work at a spot: inside its room, or a step back */
export function standAt(spot: Spot): { x: number; z: number } {
  // the studio and the journaling place are open rooms: he works inside, at
  // the easel and at the desk. The house stands him in its front room.
  const inside = roomStandFor(spot.key)
  if (inside) return { x: inside.x, z: inside.z }
  // two real seats need their feet on the near side of the chair or bed
  if (spot.key === 'garden') return { x: -7.4, z: -0.55 }
  if (spot.key === 'porch') return { x: 19.05, z: -9.45 }
  // the bridge landing on the far bank: walking there crosses the whole deck
  if (spot.key === 'footbridge') return { x: BRIDGE.south.x, z: BRIDGE.south.z }
  return { x: spot.x - Math.sin(spot.face) * STAND_OFF, z: spot.z - Math.cos(spot.face) * STAND_OFF }
}

const cellX = (ix: number) => LIMIT.x0 + ix * CELL
const cellZ = (iz: number) => LIMIT.z0 + iz * CELL
const nearX = (x: number) => Math.max(0, Math.min(NX - 1, Math.round((x - LIMIT.x0) / CELL)))
const nearZ = (z: number) => Math.max(0, Math.min(NZ - 1, Math.round((z - LIMIT.z0) / CELL)))

/** The nearest free cell to a point, so a route can start where his feet are. */
function snap(x: number, z: number): { ix: number; iz: number } {
  let best = { ix: nearX(x), iz: nearZ(z) }
  if (freeAt(cellX(best.ix), cellZ(best.iz))) return best
  let bestD = Infinity
  for (let r = 1; r <= 8; r++) {
    for (let ix = best.ix - r; ix <= best.ix + r; ix++) {
      for (let iz = best.iz - r; iz <= best.iz + r; iz++) {
        if (ix < 0 || iz < 0 || ix >= NX || iz >= NZ) continue
        const px = cellX(ix)
        const pz = cellZ(iz)
        if (!freeAt(px, pz)) continue
        const d = Math.hypot(px - x, pz - z)
        if (d < bestD) {
          bestD = d
          best = { ix, iz }
        }
      }
    }
    if (bestD < Infinity) return best
  }
  return best
}

/** A straight line between two points that keeps him off the walls. */
function lineClear(ax: number, az: number, bx: number, bz: number): boolean {
  const d = Math.hypot(bx - ax, bz - az)
  const n = Math.max(2, Math.ceil(d / 0.2))
  for (let i = 1; i < n; i++) {
    const k = i / n
    if (!freeAt(ax + (bx - ax) * k, az + (bz - az) * k)) return false
  }
  return true
}

const neighbours = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const

/**
 * The shortest route of free cells. Eight ways round, but never past a corner
 * on the bias: a diagonal step needs both of its side cells free, so he cannot
 * catch a corner of the house.
 */
function cellRoute(
  start: { ix: number; iz: number },
  goal: { ix: number; iz: number },
): { x: number; z: number }[] {
  const count = NX * NZ
  const at = (ix: number, iz: number) => iz * NX + ix
  const gx = goal.ix
  const gz = goal.iz
  const gScore = new Float64Array(count).fill(Infinity)
  const fScore = new Float64Array(count).fill(Infinity)
  const came = new Int32Array(count).fill(-1)
  const open: number[] = []
  const inOpen = new Uint8Array(count)

  const h = (ix: number, iz: number) => Math.hypot(ix - gx, iz - gz)
  const s = at(start.ix, start.iz)
  gScore[s] = 0
  fScore[s] = h(start.ix, start.iz)
  open.push(s)
  inOpen[s] = 1

  while (open.length) {
    let bi = 0
    for (let i = 1; i < open.length; i++) if (fScore[open[i]] < fScore[open[bi]]) bi = i
    const cur = open.splice(bi, 1)[0]
    inOpen[cur] = 0
    const cix = cur % NX
    const ciz = Math.floor(cur / NX)
    if (cix === gx && ciz === gz) {
      const out: { x: number; z: number }[] = []
      let node = cur
      while (node !== -1) {
        out.unshift({ x: cellX(node % NX), z: cellZ(Math.floor(node / NX)) })
        node = came[node]
      }
      return out
    }
    for (const [dx, dz] of neighbours) {
      const ix = cix + dx
      const iz = ciz + dz
      if (ix < 0 || iz < 0 || ix >= NX || iz >= NZ) continue
      if (!freeAt(cellX(ix), cellZ(iz))) continue
      if (dx !== 0 && dz !== 0) {
        // no cutting a corner he cannot fit past
        if (!freeAt(cellX(cix + dx), cellZ(ciz)) || !freeAt(cellX(cix), cellZ(ciz + dz))) continue
      }
      const step = Math.hypot(dx, dz)
      const n = at(ix, iz)
      const tentative = gScore[cur] + step
      if (tentative >= gScore[n]) continue
      came[n] = cur
      gScore[n] = tentative
      fScore[n] = tentative + h(ix, iz)
      if (!inOpen[n]) {
        open.push(n)
        inOpen[n] = 1
      }
    }
  }
  return []
}

/** The points he walks through to get from here to there, corners only. */
export function route(
  from: { x: number; z: number },
  to: { x: number; z: number },
): { x: number; z: number }[] {
  const a = snap(from.x, from.z)
  const b = snap(to.x, to.z)
  const cells = cellRoute(a, b)
  if (!cells.length) return [{ x: to.x, z: to.z }]

  // pull the line tight: keep only the points where the straight way is blocked
  const out: { x: number; z: number }[] = []
  let ax = from.x
  let az = from.z
  let i = 0
  while (i < cells.length) {
    let j = cells.length - 1
    while (j > i && !lineClear(ax, az, cells[j].x, cells[j].z)) j--
    if (j <= i) j = i
    out.push(cells[j])
    ax = cells[j].x
    az = cells[j].z
    i = j + 1
  }
  const last = out[out.length - 1]
  if (!last || Math.hypot(last.x - to.x, last.z - to.z) > 0.15) {
    if (lineClear(ax, az, to.x, to.z)) out.push({ x: to.x, z: to.z })
  }
  return out
}

export type Walker = {
  /** the next point to aim at, for his feet at px, pz */
  next: (px: number, pz: number, spot: Spot) => { x: number; z: number }
}

/** A path to the footbridge that always crosses the deck from one bank to the other. */
const bridgePath = (from: { x: number; z: number }, goal: { x: number; z: number }): { x: number; z: number }[] => {
  const out = route(from, BRIDGE.north)
  const push = (p: { x: number; z: number }): void => {
    const last = out[out.length - 1]
    if (!last || Math.hypot(last.x - p.x, last.z - p.z) > 0.2) out.push(p)
  }
  push(BRIDGE.north)
  push({ x: BRIDGE.x, z: BRIDGE.z })
  push(BRIDGE.south)
  push(goal)
  return out
}

/**
 * One walk at a time. When the block sends him to a new place, the route is
 * found from where he stands, so he never jumps and never walks the long way
 * round for nothing. Points he has reached are dropped as he passes them.
 */
export function makeWalker(): Walker {
  let key = ''
  let path: { x: number; z: number }[] = []
  let i = 0
  let still = 0

  return {
    next(px, pz, spot) {
      const goal = standAt(spot)
      const nextKey = `${spot.key}:${spot.x}:${spot.z}`
      if (nextKey !== key) {
        key = nextKey
        still = 0
        headingFor = spot.key
        path = spot.key === 'footbridge' ? bridgePath({ x: px, z: pz }, goal) : route({ x: px, z: pz }, goal)
        i = 0
      }
      if (Math.hypot(px - goal.x, pz - goal.z) < 0.22) {
        still++
        // if he cannot get to the last step, take the route again rather than grind
        if (still > 120) {
          path = spot.key === 'footbridge' ? bridgePath({ x: px, z: pz }, goal) : route({ x: px, z: pz }, goal)
          i = 0
          still = 0
        }
        return goal
      }
      while (i < path.length - 1 && Math.hypot(path[i].x - px, path[i].z - pz) < 0.5) i++
      return path[i] ?? goal
    },
  }
}

/**
 * The organised yard map: plots, grouped props and clear walks.
 *
 * One source for the page and the checks. Every loose prop has a home inside
 * one plot group with a grass margin around it. Nothing with no job is listed
 * here; the old loose stones and floating fence posts are gone.
 *
 * The street runs straight down the centre with a branch to the right at
 * mid-height. The house is top-left, the art studio top-right, the journaling
 * place middle-left, the garden bottom-left and the lake bottom-right. Every
 * other attraction has its own plot with a gap of ground around it.
 */

import { BARROW_HOME, SANDBOX } from './sandbox'

export type PlotBox = { x0: number; x1: number; z0: number; z1: number }

export type PropHome = {
  /** the thing's name in shared/yard.ts */
  name: string
  /** the plot group it belongs to */
  group: string
  x: number
  z: number
  /** footprint half-width along x and half-depth along z, in yard units */
  rx: number
  rz: number
  /** how far the prop reaches round its centre, for the walkway check */
  r: number
}

export type PlotGroup = {
  key: string
  label: string
  bounds: PlotBox
  /** the building or place the group belongs to */
  with: string
}

/** The clear walks: a flagstone row with a point every step, and its width. */
export type Walk = {
  key: string
  label: string
  width: number
  points: { x: number; z: number }[]
}

const row = (x0: number, z0: number, x1: number, z1: number, step: number): { x: number; z: number }[] => {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / step) + 1)
  const out: { x: number; z: number }[] = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    out.push({ x: Math.round((x0 + (x1 - x0) * t) * 100) / 100, z: Math.round((z0 + (z1 - z0) * t) * 100) / 100 })
  }
  return out
}

/**
 * The clear walks: one main walk on the left of the street, a right walk
 * below the workbench, board and fire pit, and straight branches to each plot.
 * The street and its right branch are paving, not flagstones.
 */
export const WALKS: Walk[] = [
  {
    key: 'main',
    label: 'the main walk',
    width: 0.62,
    points: row(-13.0, 0.0, -1.25, 0.0, 0.81),
  },
  {
    key: 'greenhouse',
    label: 'the greenhouse walk',
    width: 0.6,
    points: row(-13.05, 0.0, -13.05, -5.15, 0.76),
  },
  {
    key: 'house',
    label: 'the house walk',
    width: 0.5,
    points: row(-1.25, -15.35, -8.58, -15.35, 0.68),
  },
  {
    key: 'studio',
    label: 'the studio walk',
    width: 0.5,
    points: row(1.25, -13.9, 3.7, -13.9, 0.8),
  },
  {
    key: 'journal',
    label: 'the journaling walk',
    width: 0.5,
    points: row(-1.25, -7.0, -4.15, -7.0, 0.62),
  },
  {
    key: 'netcafe',
    label: 'the internet cafe walk',
    width: 0.5,
    points: row(1.25, -5.8, 3.7, -5.8, 0.62),
  },
  {
    key: 'park',
    label: 'the park walk',
    width: 0.62,
    points: row(-1.25, 4.9, -6.5, 4.9, 0.72),
  },
  {
    key: 'streetbench',
    label: 'the street bench walk',
    width: 0.5,
    points: row(-1.25, 3.4, -2.0, 3.4, 0.75),
  },
  {
    key: 'sandbox',
    label: 'the sandbox walk',
    width: 0.6,
    points: row(-1.25, 9.1, -4.3, 9.1, 0.72),
  },
  {
    key: 'garden',
    label: 'the garden walk',
    width: 0.62,
    points: row(-1.25, 16.0, -12.1, 16.0, 0.8),
  },
  {
    key: 'right',
    label: 'the right walk',
    width: 0.62,
    points: row(1.25, 7.0, 13.55, 7.0, 0.8),
  },
  {
    key: 'workbench',
    label: 'the workbench walk',
    width: 0.6,
    points: row(1.25, 5.0, 4.5, 5.0, 0.72),
  },
  {
    key: 'board',
    label: 'the notice board walk',
    width: 0.6,
    points: row(9.6, 7.0, 9.6, 4.45, 0.72),
  },
  {
    key: 'firepit',
    label: 'the fire pit walk',
    width: 0.6,
    points: row(13.55, 7.0, 13.55, 5.05, 0.72),
  },
  {
    key: 'seat',
    label: 'the lakeside walk',
    width: 0.56,
    points: row(1.25, 14.5, 3.45, 14.5, 0.68),
  },
]

/** The plot around each place: a building or feature with grass all round. */
export const PLOT_GROUPS: PlotGroup[] = [
  {
    key: 'house',
    label: 'the house plot',
    with: 'house',
    bounds: { x0: -15.5, x1: -2.0, z0: -18.5, z1: -10.5 },
  },
  {
    key: 'studio',
    label: 'the art studio plot',
    with: 'studio',
    bounds: { x0: 2.0, x1: 9.6, z0: -18.25, z1: -10.75 },
  },
  {
    key: 'journal',
    label: 'the journaling place plot',
    with: 'journal',
    bounds: { x0: -10.3, x1: -2.0, z0: -10.0, z1: -2.8 },
  },
  {
    key: 'netcafe',
    label: 'the internet cafe plot',
    with: 'netcafe',
    bounds: { x0: 2.0, x1: 9.6, z0: -10.0, z1: -2.8 },
  },
  {
    key: 'greenhouse',
    label: 'the greenhouse plot',
    with: 'greenhouse',
    bounds: { x0: -15.5, x1: -10.8, z0: -10.0, z1: -2.8 },
  },
  {
    key: 'garden',
    label: 'the garden plot',
    with: 'garden',
    bounds: { x0: -15.5, x1: -8.65, z0: 12.0, z1: 16.1 },
  },
  {
    key: 'board',
    label: 'the notice board plot',
    with: 'board',
    bounds: { x0: 8.1, x1: 11.1, z0: 2.0, z1: 4.8 },
  },
  {
    key: 'workbench',
    label: 'the workbench plot',
    with: 'workbench',
    bounds: { x0: 2.0, x1: 7.6, z0: 2.0, z1: 5.9 },
  },
  {
    key: 'pond',
    label: 'the lake plot',
    with: 'pond',
    bounds: { x0: 1.7, x1: 14.1, z0: 11.0, z1: 18.2 },
  },
  {
    key: 'park',
    label: 'the park plot',
    with: 'parkboard',
    bounds: { x0: -15.5, x1: -5.5, z0: 2.0, z1: 7.0 },
  },
  {
    key: 'firepit',
    label: 'the fire pit plot',
    with: 'firepit',
    bounds: { x0: 11.6, x1: 15.5, z0: 2.0, z1: 6.0 },
  },
  {
    key: 'sandbox',
    label: 'the sandbox plot',
    with: 'sandbox',
    bounds: { ...SANDBOX.plot },
  },
  {
    key: 'streetbench',
    label: 'the street bench plot',
    with: 'streetbench',
    bounds: { x0: -4.5, x1: -2.0, z0: 2.0, z1: 4.4 },
  },
]

/** Every loose prop with a job, grouped with the place it belongs to. */
export const PROP_HOMES: PropHome[] = [
  // the house plot: a clean pot by the porch wall, out of the door walk
  { name: 'the clay pot', group: 'house', x: -7.0, z: -12.8, rx: 0.35, rz: 0.35, r: 0.35 },
  // the art studio: one pot by the step, aligned with the wall
  { name: 'the studio door pot', group: 'studio', x: 2.85, z: -12.75, rx: 0.32, rz: 0.32, r: 0.32 },
  // the journaling place: one pot by its step
  { name: 'the journal door pot', group: 'journal', x: -3.3, z: -7.95, rx: 0.32, rz: 0.32, r: 0.32 },
  // the workbench corner: tools and timber squared up in one row with the bench
  { name: 'the wood crates', group: 'workbench', x: 2.6, z: 3.7, rx: 0.4, rz: 0.65, r: 0.78 },
  { name: 'the stack of boards', group: 'workbench', x: 6.2, z: 3.95, rx: 0.25, rz: 1.3, r: 1.25 },
  { name: 'the leaning ladder', group: 'workbench', x: 6.95, z: 3.95, rx: 0.45, rz: 0.45, r: 0.45 },
  // the sandbox plot: the wheelbarrow sits beside the sandbox box
  { name: 'the wheelbarrow', group: 'sandbox', x: BARROW_HOME.x, z: BARROW_HOME.z, rx: 0.35, rz: 0.78, r: 0.82 },
  // the garden: the can and pots kept in one row along the north side of the bed
  { name: 'the watering can', group: 'garden', x: -9.5, z: 12.5, rx: 0.32, rz: 0.32, r: 0.32 },
  { name: 'the garden pots', group: 'garden', x: -11.8, z: 12.5, rx: 1.05, rz: 0.35, r: 1.05 },
  // greenhouse: the seedlings and bench sit clear of the door walk
  { name: 'the greenhouse bench', group: 'greenhouse', x: -11.8, z: -3.9, rx: 0.85, rz: 0.85, r: 0.85 },
  { name: 'the potted seedlings', group: 'greenhouse', x: -11.4, z: -6.3, rx: 0.4, rz: 0.95, r: 0.95 },
  // park: the board, lamp and bench stand in one row facing the pond
  { name: 'the park bench', group: 'park', x: -8.2, z: 4.9, rx: 0.95, rz: 0.85, r: 0.95 },
  { name: 'the park lamp post', group: 'park', x: -9.7, z: 4.9, rx: 0.25, rz: 0.25, r: 0.25 },
  // lake: the signpost and lamp stand on the lake plot, clear of the water and walks
  { name: 'the signpost', group: 'pond', x: 3.0, z: 12.5, rx: 0.35, rz: 0.85, r: 0.85 },
  { name: 'the lake lamp post', group: 'pond', x: 5.35, z: 15.9, rx: 0.25, rz: 0.25, r: 0.25 },
  // lake and fireside benches stay with their place
  { name: 'the seat by the water', group: 'pond', x: 4.5, z: 14.5, rx: 0.45, rz: 0.95, r: 0.6 },
  { name: 'the fireside bench', group: 'firepit', x: 14.8, z: 4.0, rx: 0.35, rz: 0.8, r: 0.82 },
]

const segDist = (px: number, pz: number, a: { x: number; z: number }, b: { x: number; z: number }): number => {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const len = dx * dx + dz * dz
  const t = len ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / len)) : 0
  return Math.hypot(px - (a.x + dx * t), pz - (a.z + dz * t))
}

/** Distance from a point to the nearest clear walk centre line. */
export function walkDistance(x: number, z: number): number {
  let best = Infinity
  for (const walk of WALKS) {
    for (let i = 1; i < walk.points.length; i++) {
      const d = segDist(x, z, walk.points[i - 1], walk.points[i])
      if (d < best) best = d
    }
  }
  return best
}

/** True when a prop stays off every walkway, with its whole footprint clear. */
export function propOffWalk(x: number, z: number, r: number): boolean {
  for (const walk of WALKS) {
    const clear = r + walk.width / 2 + 0.08
    for (let i = 1; i < walk.points.length; i++) {
      if (segDist(x, z, walk.points[i - 1], walk.points[i]) < clear) return false
    }
  }
  return true
}

/** True when a point lies inside a plot box with a small grass margin. */
export const inPlot = (group: PlotGroup, x: number, z: number, margin = 0): boolean =>
  x >= group.bounds.x0 + margin && x <= group.bounds.x1 - margin && z >= group.bounds.z0 + margin && z <= group.bounds.z1 - margin

/** True when a prop's whole footprint lies inside its plot with a grass margin. */
export const propInPlot = (p: PropHome, group: PlotGroup, margin = 0.15): boolean =>
  p.x - p.rx >= group.bounds.x0 + margin &&
  p.x + p.rx <= group.bounds.x1 - margin &&
  p.z - p.rz >= group.bounds.z0 + margin &&
  p.z + p.rz <= group.bounds.z1 - margin

/** The plot around a building, for the margin check. */
export const plotOf = (key: string): PlotGroup | undefined => PLOT_GROUPS.find((p) => p.key === key)

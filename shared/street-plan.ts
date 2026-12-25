/**
 * Piece 52a: the small street beside Rivet's yard, on the right.
 *
 * The old house, yard and its places keep their own numbers in shared/zoo.ts.
 * The whole old yard is drawn a little smaller and moved left, and this street
 * is added on the clear ground to its right. Every number here is in the old
 * yard's coordinates, the same space as SPOTS and the walk grid, so the robots
 * walk onto the new street through the same real paths.
 *
 * The street runs straight north to south: a road, a kerb, a sidewalk on each
 * side, two lamps and two drain covers, all drawn in the same warm look as the
 * rest of the yard.
 *
 * Empty lots ready for piece 52b (no building, prop, spot or robot stands in
 * any lot; every lot is clear ground with its own earth pad and corner posts):
 *
 *   artStudioLot   west side, north:  x 16.80 .. 24.55, z -14.50 .. -3.50
 *                  centre (20.68, -9.00), 7.75 wide by 11.00 deep
 *                  for the art studio storefront in 52b.
 *   journalingLot  west side, south:  x 16.80 .. 24.55, z   2.00 .. 13.00
 *                  centre (20.68,  7.50), 7.75 wide by 11.00 deep
 *                  for the journaling storefront in 52b.
 *   benchLot       east side, middle: x 31.45 .. 39.20, z  -4.50 ..   4.50
 *                  centre (35.32,  0.00), 7.75 wide by  9.00 deep
 *                  for the bench to sit at and ponder in 52b.
 *
 * There is a clear gap in the west lots at z -3.50 .. 2.00, across from the
 * crossing spot, so a path from the old yard reaches the road and crosses it.
 * The east lot keeps the sidewalk and the crossing clear on its west side.
 */

export type StreetLot = {
  /** code name 52b can use to find the lot */
  key: 'artStudioLot' | 'journalingLot' | 'benchLot'
  /** what 52b will build there, in plain words */
  what: string
  label: string
  side: 'west' | 'east'
  /** clear inside box in yard coordinates */
  x0: number
  x1: number
  z0: number
  z1: number
  w: number
  d: number
  cx: number
  cz: number
}

export const SMALL_STREET = {
  /** centre line of the new road, in yard coordinates */
  x: 28,
  z0: -15.5,
  z1: 15.5,
  /** half the width of the road surface */
  roadHalf: 1.8,
  /** width of the pale sidewalk on each side */
  walkW: 1.3,
  /** width of the low kerb between road and sidewalk */
  kerbW: 0.16,
  /** sidewalk centre lines and the clear outer edges */
  walkWest: 25.45,
  walkEast: 30.55,
  edgeWest: 24.8,
  edgeEast: 31.2,
} as const

/** Street lamps on the two sidewalks. They are solid, so paths go round them. */
export const STREET_LAMPS = [
  { x: 25.15, z: -10.5, side: 'west' as const },
  { x: 30.85, z: 10.5, side: 'east' as const },
]

/** Flat drain covers set into the road near its two kerbs. */
export const STREET_DRAINS = [
  { x: 26.9, z: -7.2 },
  { x: 29.1, z: 7.2 },
]

/** The three clear lots for piece 52b. Built entirely inside these boxes. */
export const STREET_LOTS: StreetLot[] = [
  {
    key: 'artStudioLot',
    what: 'the art studio',
    label: 'the art studio lot',
    side: 'west',
    x0: 16.8,
    x1: 24.55,
    z0: -14.5,
    z1: -3.5,
    w: 7.75,
    d: 11,
    cx: 20.675,
    cz: -9,
  },
  {
    key: 'journalingLot',
    what: 'the journaling place',
    label: 'the journaling place lot',
    side: 'west',
    x0: 16.8,
    x1: 24.55,
    z0: 2,
    z1: 13,
    w: 7.75,
    d: 11,
    cx: 20.675,
    cz: 7.5,
  },
  {
    key: 'benchLot',
    what: 'the bench to sit at and ponder',
    label: 'the bench lot',
    side: 'east',
    x0: 31.45,
    x1: 39.2,
    z0: -4.5,
    z1: 4.5,
    w: 7.75,
    d: 9,
    cx: 35.325,
    cz: 0,
  },
]

/** What piece 52b built on the three lots, and the fixed spot of each. */
export const STREET_PLACES = {
  artstudio: { key: 'artstudio', label: 'the art studio', x: 20.68, z: -9.0, face: Math.PI / 2 },
  journalnook: { key: 'journalnook', label: 'the journaling place', x: 20.68, z: 7.5, face: Math.PI / 2 },
  bench: { key: 'bench', label: 'the bench', x: 35.32, z: 0.0, face: Math.PI / 2 },
} as const

/** The small tree beside the bench on the east lot. It is solid. */
export const BENCH_TREE = { x: 37.1, z: 2.1 } as const

/** The ground the page may pan over once the new street is part of the map. */
export const MAP_BOUNDS = { x0: -16, x1: 40.5, z0: -19, z1: 19 } as const

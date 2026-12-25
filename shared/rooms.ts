import type { SpotKey } from './zoo'

/**
 * The open rooms he can really walk into: the art studio, the journaling place,
 * the internet cafe and the house. One map for the page, the walk grid and his
 * file.
 *
 * Every number is in the yard's own coordinates, the same space as `SPOTS`.
 * A room has walls, one doorway, a floor height and a real point where he
 * stands to work. The doorway is the only way through a wall.
 */

export type RoomKey = 'studio' | 'journal' | 'netcafe' | 'house' | 'artstudio' | 'journalnook'

export type Doorway = {
  /** the point in the middle of the open doorway, on the wall line */
  x: number
  z: number
  /** half the clear width of the doorway */
  half: number
  /** which wall the doorway cuts: the front wall is at x = x0, the right wall at x = x1 */
  side: 'front' | 'left' | 'right'
}

export type RoomDef = {
  key: RoomKey
  place: SpotKey
  /** what the room is, in words */
  room: string
  /** what he works at inside it, in words */
  station: string
  /** the outer wall lines in yard coordinates */
  x0: number
  x1: number
  z0: number
  z1: number
  door: Doorway
  /** top of the floor, in yard units */
  floorY: number
  /** how high the seat of a bench or stool is */
  sitY: number
  /** where he stands inside to work, and the way he faces */
  stand: { x: number; z: number; face: number }
  /** where the park bench itself stands, for sitting on it */
  sit?: { x: number; z: number; y: number; face: number }
}

/** The walk grid keeps his middle this far from a wall line. */
export const WALL_T = 0.34

/**
 * The house is drawn turned a quarter and scaled in `src/house.ts`; its walls
 * are kept here as the same world rectangle. The studio and the internet cafe
 * face west onto the centre street; the journaling place and the house face
 * east onto it.
 */
export const ROOMS: Record<RoomKey, RoomDef> = {
  studio: {
    key: 'studio',
    place: 'studio',
    room: 'the art studio',
    station: 'the easel',
    x0: 3.7,
    x1: 7.9,
    z0: -17.3,
    z1: -11.7,
    door: { x: 3.7, z: -13.9, half: 0.64, side: 'front' },
    floorY: 0.08,
    sitY: 0.32,
    stand: { x: 5.8, z: -14.5, face: Math.PI / 2 },
  },
  journal: {
    key: 'journal',
    place: 'journal',
    room: 'the journaling place',
    station: 'the desk',
    x0: -8.35,
    x1: -4.15,
    z0: -9.2,
    z1: -3.6,
    door: { x: -4.15, z: -7.0, half: 0.64, side: 'right' },
    floorY: 0.08,
    sitY: 0.36,
    stand: { x: -6.25, z: -6.4, face: -Math.PI / 2 },
    sit: { x: -6.31, z: -6.4, y: 0.38, face: -Math.PI / 2 },
  },
  netcafe: {
    key: 'netcafe',
    place: 'netcafe',
    room: 'the internet cafe',
    station: 'the computer desk',
    x0: 3.7,
    x1: 7.9,
    z0: -9.2,
    z1: -3.6,
    door: { x: 3.7, z: -5.8, half: 0.64, side: 'front' },
    floorY: 0.08,
    sitY: 0.36,
    stand: { x: 5.8, z: -6.4, face: Math.PI / 2 },
    sit: { x: 5.86, z: -6.4, y: 0.38, face: Math.PI / 2 },
  },
  // piece 52b: the storefronts on the three lots of the new street. Both face
  // east onto that street, so their open doorway is the right wall at x1.
  artstudio: {
    key: 'artstudio',
    place: 'artstudio',
    room: 'the art studio',
    station: 'the easel',
    x0: 17.2,
    x1: 22.0,
    z0: -11.2,
    z1: -6.8,
    door: { x: 22.0, z: -9.0, half: 0.64, side: 'right' },
    floorY: 0.08,
    sitY: 0.32,
    stand: { x: 20.68, z: -9.0, face: Math.PI / 2 },
  },
  journalnook: {
    key: 'journalnook',
    place: 'journalnook',
    room: 'the journaling place',
    station: 'the writing desk',
    x0: 17.2,
    x1: 22.0,
    z0: 5.3,
    z1: 9.7,
    door: { x: 22.0, z: 7.5, half: 0.64, side: 'right' },
    floorY: 0.08,
    sitY: 0.36,
    stand: { x: 20.68, z: 7.5, face: Math.PI / 2 },
    sit: { x: 20.68, z: 7.5, y: 0.38, face: Math.PI / 2 },
  },
  house: {
    key: 'house',
    place: 'house',
    room: 'the kitchen',
    station: 'the table',
    x0: -11.83,
    x1: -8.58,
    z0: -16.59,
    z1: -12.41,
    door: { x: -8.58, z: -15.35, half: 0.5, side: 'right' },
    floorY: 0.53,
    sitY: 0.42,
    stand: { x: -9.5, z: -13.45, face: 1.24 },
  },
}

/** The park bench by the water: the seat he sits on to ponder. */
export const PARK_BENCH = {
  x: 4.5,
  z: 14.5,
  y: 0.35,
  face: Math.PI / 2,
  name: 'the park bench by the water',
  key: 'seat',
}

/** The porch chair on the house deck, facing east out over the yard. */
export const PORCH_CHAIR = {
  x: -8.02,
  z: -13.65,
  y: 0.93,
  face: Math.PI / 2,
  name: 'the porch chair',
  key: 'porch',
}

/** The real bench in the park, under the tree, facing the pond. */
export const PARK_BENCH_PARK = {
  x: -8.2,
  z: 4.9,
  y: 0.35,
  face: Math.PI / 2,
  name: 'the park bench',
  key: 'parkbench',
}

/** The bench on the east lot of the new street. */
export const NEW_BENCH = {
  x: 35.62,
  z: 0.0,
  y: 0.35,
  face: Math.PI / 2,
  name: 'the bench',
  key: 'bench',
}

/** The street bench on its small plot beside the centre street. */
export const STREET_BENCH = {
  x: -3.25,
  z: 3.4,
  y: 0.33,
  face: Math.PI / 2,
  name: 'the street bench',
  key: 'streetbench',
}

/** The real chair or bench a sit uses at a place, or null when there is none. */
export function benchFor(place: string): { key: string; name: string; x: number; z: number; y: number; face: number } | null {
  if (place === 'netcafe') return { key: 'netcafe', name: 'the computer chair', x: 5.86, z: -6.4, y: 0.38, face: Math.PI / 2 }
  if (place === 'bench') return NEW_BENCH
  if (place === 'seat') return PARK_BENCH
  if (place === 'streetbench') return STREET_BENCH
  if (place === 'porch' || place === 'house') return PORCH_CHAIR
  if (place === 'parkbench' || place === 'park') return PARK_BENCH_PARK
  return null
}

export const roomOfPlace = (place: string): RoomDef | null =>
  place === 'studio' || place === 'journal' || place === 'netcafe' || place === 'house' || place === 'artstudio' || place === 'journalnook'
    ? ROOMS[place]
    : null

/** True when a point lies inside the clear floor of a room. */
export function roomInside(x: number, z: number, inset = 0.08): RoomDef | null {
  for (const room of Object.values(ROOMS)) {
    if (x > room.x0 + inset && x < room.x1 - inset && z > room.z0 + inset && z < room.z1 - inset) return room
  }
  return null
}

/** The room at a point, or null when the point is outside every room. */
export const roomAt = (x: number, z: number): RoomDef | null => roomInside(x, z, 0.05)

/** The room name for a place key, for his file and the trace. */
export const roomNameOf = (place: string): string | null => roomOfPlace(place)?.room ?? null

/** The top of the floor at a point in the yard, for his feet. */
export function floorAt(x: number, z: number): number {
  const room = roomInside(x, z, 0.02)
  return room ? room.floorY : 0
}

/** Where he stands to work at a place: inside its room when it has one. */
export function roomStandFor(place: string): { x: number; z: number; face: number } | null {
  const room = roomOfPlace(place)
  return room ? room.stand : null
}

/**
 * True when his middle cannot pass a wall at this point. A wall is a band
 * around each room's outer line; the open doorway is not a wall.
 */
export function roomWallBlocked(x: number, z: number): boolean {
  for (const room of Object.values(ROOMS)) {
    const { x0, x1, z0, z1, door } = room
    if (x < x0 - WALL_T || x > x1 + WALL_T || z < z0 - WALL_T || z > z1 + WALL_T) continue
    // the front wall at x0, with its doorway cut clear
    if (Math.abs(x - x0) <= WALL_T) {
      if (door.side === 'front' && Math.abs(z - door.z) <= door.half) continue
      return true
    }
    // the right wall at x1, with its doorway cut clear
    if (Math.abs(x - x1) <= WALL_T) {
      if (door.side === 'right' && Math.abs(z - door.z) <= door.half) continue
      return true
    }
    // the back wall and the two side walls
    if (Math.abs(z - z0) <= WALL_T || Math.abs(z - z1) <= WALL_T) return true
  }
  // the solid desk and easel inside the two new street rooms: his middle cannot
  // pass through the furniture, only walk round it to the work spot
  if (x > 17.45 && x < 18.55 && z > -10.2 && z < -7.8) return true
  if (x > 17.5 && x < 19.1 && z > 6.1 && z < 8.9) return true
  // inside the house, the wall between the kitchen and the workshop, with its
  // open way through near the front door
  if (Math.abs(z - -14.58) <= 0.24 && x > -11.83 && x < -9.2) return true
  // the wall between the front rooms and the bunk room, with its two ways
  const house = ROOMS.house
  if (Math.abs(x - -10.13) <= 0.24) {
    const openGap = (z > -13.91 && z < -13.03) || (z > -16.24 && z < -15.28)
    if (!openGap && z > house.z0 && z < house.z1) return true
  }
  return false
}

/** True when a point is within the clear opening of a room's doorway. */
export function inDoorway(x: number, z: number, room: RoomDef): boolean {
  return Math.abs(x - room.door.x) <= 0.5 && Math.abs(z - room.door.z) <= room.door.half
}

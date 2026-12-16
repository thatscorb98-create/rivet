import type { SpotKey } from './zoo'

/**
 * The open rooms he can really walk into: the art studio, the journaling place
 * and the house. One map for the page, the walk grid and his file.
 *
 * Every number is in the yard's own coordinates, the same space as `SPOTS`.
 * A room has walls, one doorway, a floor height and a real point where he
 * stands to work. The doorway is the only way through a wall.
 */

export type RoomKey = 'studio' | 'journal' | 'netcafe' | 'house'

export type Doorway = {
  /** the point in the middle of the open doorway, on the wall line */
  x: number
  z: number
  /** half the clear width of the doorway */
  half: number
  /** which wall the doorway cuts: the front wall is at x = x0 */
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
 * are kept here as the same world rectangle.
 */
export const ROOMS: Record<RoomKey, RoomDef> = {
  studio: {
    key: 'studio',
    place: 'studio',
    room: 'the art studio',
    station: 'the easel',
    x0: 19.3,
    x1: 23.5,
    z0: -2.8,
    z1: 2.8,
    door: { x: 19.3, z: 0.6, half: 0.64, side: 'front' },
    floorY: 0.08,
    sitY: 0.32,
    stand: { x: 21.45, z: 0, face: Math.PI / 2 },
  },
  journal: {
    key: 'journal',
    place: 'journal',
    room: 'the journaling place',
    station: 'the desk',
    x0: 19.3,
    x1: 23.5,
    z0: 4.6,
    z1: 10.2,
    door: { x: 19.3, z: 8.0, half: 0.64, side: 'front' },
    floorY: 0.08,
    sitY: 0.36,
    stand: { x: 21.72, z: 7.2, face: Math.PI / 2 },
    sit: { x: 21.78, z: 7.2, y: 0.38, face: Math.PI / 2 },
  },
  netcafe: {
    key: 'netcafe',
    place: 'netcafe',
    room: 'the internet cafe',
    station: 'the computer desk',
    x0: 19.3,
    x1: 23.5,
    z0: 11.8,
    z1: 17.4,
    door: { x: 19.3, z: 15.2, half: 0.64, side: 'front' },
    floorY: 0.08,
    sitY: 0.36,
    stand: { x: 21.72, z: 14.6, face: Math.PI / 2 },
    sit: { x: 21.78, z: 14.6, y: 0.38, face: Math.PI / 2 },
  },
  house: {
    key: 'house',
    place: 'house',
    room: 'the kitchen',
    station: 'the table',
    x0: 20.38,
    x1: 23.63,
    z0: -10.69,
    z1: -6.51,
    door: { x: 20.38, z: -7.7475, half: 0.5, side: 'front' },
    floorY: 0.53,
    sitY: 0.42,
    stand: { x: 21.3, z: -9.65, face: -1.9 },
  },
}

/** The park bench by the water: the seat he sits on to ponder. */
export const PARK_BENCH = {
  x: -2.0,
  z: 6.2,
  y: 0.35,
  face: Math.PI / 2,
  name: 'the park bench by the water',
  key: 'seat',
}

/** The porch chair on the house deck, facing west out over the yard. */
export const PORCH_CHAIR = {
  x: 19.82,
  z: -9.45,
  y: 0.93,
  face: -Math.PI / 2,
  name: 'the porch chair',
  key: 'porch',
}

/** The real bench in the park, under the tree, facing the pond. */
export const PARK_BENCH_PARK = {
  x: -8.8,
  z: 2.8,
  y: 0.35,
  face: Math.PI / 2,
  name: 'the park bench',
  key: 'parkbench',
}

/** The street bench on the paving between the two fronts. */
export const STREET_BENCH = {
  x: 16.45,
  z: 3.7,
  y: 0.33,
  face: Math.PI / 2,
  name: 'the street bench',
  key: 'streetbench',
}

/** The real chair or bench a sit uses at a place, or null when there is none. */
export function benchFor(place: string): { key: string; name: string; x: number; z: number; y: number; face: number } | null {
  if (place === 'netcafe') return { key: 'netcafe', name: 'the computer chair', x: 21.78, z: 14.6, y: 0.38, face: Math.PI / 2 }
  if (place === 'seat') return PARK_BENCH
  if (place === 'streetbench') return STREET_BENCH
  if (place === 'porch' || place === 'house') return PORCH_CHAIR
  if (place === 'parkbench' || place === 'park') return PARK_BENCH_PARK
  return null
}

export const roomOfPlace = (place: string): RoomDef | null =>
  place === 'studio' || place === 'journal' || place === 'netcafe' || place === 'house' ? ROOMS[place] : null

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
    // the front wall, with its doorway cut clear
    if (Math.abs(x - x0) <= WALL_T) {
      if (Math.abs(z - door.z) > door.half) return true
      continue
    }
    // the back wall and the two side walls
    if (Math.abs(x - x1) <= WALL_T) return true
    if (Math.abs(z - z0) <= WALL_T || Math.abs(z - z1) <= WALL_T) return true
  }
  // inside the house, the wall between the kitchen and the workshop, with its
  // open way through near the front door (world x < 21.15 is open)
  if (Math.abs(z - -8.52) <= 0.24 && x > 21.0 && x < 23.63) return true
  // the wall between the front rooms and the bunk room, with its two ways
  const house = ROOMS.house
  if (Math.abs(x - 21.93) <= 0.24) {
    const openGap = (z > -10.07 && z < -9.19) || (z > -7.825 && z < -6.864)
    if (!openGap && z > house.z0 && z < house.z1) return true
  }
  return false
}

/** True when a point is within the clear opening of a room's doorway. */
export function inDoorway(x: number, z: number, room: RoomDef): boolean {
  return Math.abs(x - room.door.x) <= 0.5 && Math.abs(z - room.door.z) <= room.door.half
}

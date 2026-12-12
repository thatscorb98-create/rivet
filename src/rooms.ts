import * as THREE from 'three'
import { HOUSE } from './house'

/**
 * The shell of the house: the walls, the rafters and the tin. When the person
 * locks the camera on Rivet and he is indoors, only the room he is in opens up.
 * The rest of the house stays where it is, so it still looks like his house.
 *
 * The shell is found by the colour of the house's own materials, so the house
 * file does not need to know about this one.
 */

export type RoomKey = 'kitchen' | 'workshop' | 'bunk'

export type Shell = {
  /** open one room, or put the whole house back */
  show: (room: RoomKey | 'all') => void
}

/** The rooms, as ground plans. A wall that touches a room belongs to it. */
const ROOMS: Record<RoomKey, { x0: number; x1: number; z0: number; z1: number }> = {
  kitchen: { x0: HOUSE.x0, x1: HOUSE.split, z0: HOUSE.backSplit, z1: HOUSE.z1 },
  workshop: { x0: HOUSE.split, x1: HOUSE.x1, z0: HOUSE.backSplit, z1: HOUSE.z1 },
  bunk: { x0: HOUSE.x0, x1: HOUSE.x1, z0: HOUSE.z0, z1: HOUSE.backSplit },
}

/** Which room he is in, from the place in his file. */
export const roomOf = (place: string): RoomKey | 'none' =>
  place === 'kitchen' || place === 'workshop' || place === 'bunk' ? place : 'none'

/**
 * A steady view of each room: the middle of the room at eye height, and the
 * camera in front of it at a fixed distance. Not too high, not too close, so
 * the room reads square.
 */
export const ROOM_VIEW: Record<RoomKey, { at: [number, number, number]; eye: [number, number, number] }> = {
  kitchen: { at: [-0.7, 0.55, -0.8], eye: [-3.0, 1.9, -0.7] },
  workshop: { at: [0.8, 0.5, -0.7], eye: [-1.5, 1.7, -0.95] },
  bunk: { at: [-0.25, 0.5, -1.75], eye: [2.5, 1.5, -1.75] },
}

/** wall, inner wall, beam and tin */
const SHELL_COLOURS = new Set([0x565b53, 0x474c46, 0x3f3830, 0x49504f])

const MARGIN = 0.07

export function makeRoomShell(group: THREE.Group): Shell {
  group.updateMatrixWorld(true)

  const bounds = new Map<THREE.Object3D, THREE.Box3>()
  const shell: THREE.Object3D[] = []

  group.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return
    const material = mesh.material as THREE.MeshStandardMaterial
    const colour = material?.color?.getHex?.()
    if (colour === undefined || !SHELL_COLOURS.has(colour)) return
    shell.push(mesh)
    bounds.set(mesh, new THREE.Box3().setFromObject(mesh))
  })

  /** the rooms a piece of the shell touches */
  const homes = new Map<THREE.Object3D, Set<RoomKey>>()
  for (const piece of shell) {
    const box = bounds.get(piece)
    if (!box) continue
    const set = new Set<RoomKey>()
    for (const key of Object.keys(ROOMS) as RoomKey[]) {
      const room = ROOMS[key]
      const touches =
        box.max.x > room.x0 - MARGIN &&
        box.min.x < room.x1 + MARGIN &&
        box.max.z > room.z0 - MARGIN &&
        box.min.z < room.z1 + MARGIN
      if (touches) set.add(key)
    }
    homes.set(piece, set)
  }

  let shown: RoomKey | 'all' | null = null

  const show = (room: RoomKey | 'all'): void => {
    if (room === shown) return
    shown = room
    for (const piece of shell) {
      if (room === 'all') {
        piece.visible = true
        continue
      }
      const set = homes.get(piece)
      piece.visible = !set || !set.has(room)
    }
  }

  show('all')

  return { show }
}

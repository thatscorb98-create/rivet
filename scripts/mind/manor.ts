import type { GarmentKey, Need, RepairKey } from '../../shared/types'
import { WARDROBE } from '../../shared/types'

/**
 * The manor world, kept only because the old one-call loop still compiles
 * against it.
 *
 * This used to be `manifest.ts`: the porch, the kitchen, the workshop, the bunk
 * room, the tide pool, the mirror, and the six house repairs, with one move per
 * thing that was wrong. The live Rivet does not use any of it: the yard is
 * `scripts/mind/manifest.ts` (easel, desk, board, seat, house, middle) and the
 * house is finished. The symbols here exist so the dead old files keep
 * compiling, and so the record of what was is not thrown away.
 *
 * Nothing live imports this file.
 */

export type PlaceKey =
  | 'yard'
  | 'porch'
  | 'kitchen'
  | 'workshop'
  | 'bunk'
  | 'eastside'
  | 'lamp'
  | 'pool'
  | 'bench'
  | 'rail'
  | 'mirror'

export type Place = {
  key: PlaceKey
  name: string
  line: string
  pos: [number, number, number]
  indoors?: boolean
}

export const PLACES: Place[] = [
  { key: 'yard', name: 'the middle of the yard', line: 'open ground in front of the house', pos: [0.1, 0, 1.75] },
  { key: 'porch', name: 'the porch', line: 'a plank deck under the front of the house', pos: [-0.55, 0, 0.3] },
  { key: 'kitchen', name: 'the kitchen', line: 'a sink, a shelf, a stove, a window', pos: [-0.75, 0, -0.6], indoors: true },
  { key: 'workshop', name: 'the workshop', line: 'the workbench, the drawer of screws', pos: [0.8, 0, -0.6], indoors: true },
  { key: 'bunk', name: 'the bunk room', line: 'the cot, a chest, a small lamp', pos: [0.1, 0, -1.6], indoors: true },
  { key: 'eastside', name: 'the east side of the house', line: 'the wall on the sea side', pos: [1.75, 0, -1.15] },
  { key: 'lamp', name: 'the lamp post', line: 'an iron post with a warm bulb', pos: [-1.85, 0, 1.1] },
  { key: 'pool', name: 'the tide pool', line: 'a shallow pool in the rock', pos: [2.0, 0, 1.3] },
  { key: 'bench', name: 'the bench', line: 'a slab of stone facing the water', pos: [-1.45, 0, 2.35] },
  { key: 'rail', name: 'the rail at the edge', line: 'a low rail on the cliff edge', pos: [1.3, 0, 2.6] },
  { key: 'mirror', name: 'the mirror', line: 'a standing mirror, bolted to the rock', pos: [-2.05, 0, 0.35] },
]

export const placeOf = (key: string): Place => PLACES.find((p) => p.key === key) ?? PLACES[0]

export function resolvePlace(text: string): PlaceKey | null {
  const bare = text.toLowerCase().trim()
  const found = PLACES.find((p) => p.key === bare || p.name.toLowerCase().replace(/^the /, '') === bare)
  return found ? found.key : null
}

export type Act = {
  key: string
  label: string
  activity: string
  description: string
  at: PlaceKey
  needs?: Partial<Record<Need, number>>
  energy?: number
  mood?: number
  sleeps?: boolean
  dresses?: boolean
  repair?: RepairKey
}

/** No moves. The manor moves went with the manor. */
export const ACTS: Act[] = []

export const actOf = (key: string): Act | undefined => ACTS.find((a) => a.key === key)

export type HouseView = { fixed?: Record<string, boolean> }

export const onOffer = (_state: {
  energy: number
  hour: number
  lastAction: string
  house?: HouseView
}): Act[] => []

export function garments(): { key: GarmentKey; name: string; line: string }[] {
  return WARDROBE.map((g) => ({ key: g.key, name: g.name, line: g.line }))
}

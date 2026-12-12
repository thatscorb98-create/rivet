import type { GarmentKey, Need } from '../../shared/types'
import { WARDROBE } from '../../shared/types'

/**
 * The manifest. What exists on the island, and every move Rivet can make.
 * Same idea as Pino's manifest: the mind is told what the world has, and only
 * the moves that are on offer this tick go into the prompt.
 */

export type PlaceKey = 'lamp' | 'pool' | 'bench' | 'shed' | 'rail' | 'mirror' | 'yard'

export type Place = {
  key: PlaceKey
  /** in words, for the model. Never an id. */
  name: string
  line: string
  /** where it stands in the 3D scene */
  pos: [number, number, number]
}

export const PLACES: Place[] = [
  {
    key: 'yard',
    name: 'the middle of the yard',
    line: 'open ground, worn smooth, where you can stand and turn around',
    pos: [0.2, 0, 0.3],
  },
  {
    key: 'lamp',
    name: 'the lamp post',
    line: 'an iron post with a warm bulb. The only light after dark',
    pos: [-1.75, 0, 1.35],
  },
  {
    key: 'pool',
    name: 'the tide pool',
    line: 'a shallow pool in the rock. It keeps what the sea leaves',
    pos: [2.1, 0, -0.55],
  },
  {
    key: 'bench',
    name: 'the bench',
    line: 'a slab of stone facing the water. Good for doing nothing',
    pos: [-2.1, 0, -0.85],
  },
  {
    key: 'shed',
    name: 'the shed',
    line: 'a tin hut with a workbench, a drawer of screws, and a cot',
    pos: [0.35, 0, -2.25],
  },
  {
    key: 'rail',
    name: 'the rail at the edge',
    line: 'a low rail on the cliff edge. The far light shows there at night',
    pos: [-0.85, 0, -2.15],
  },
  {
    key: 'mirror',
    name: 'the mirror',
    line: 'a standing mirror, bolted to the rock so the wind cannot take it. Next to it, the wardrobe',
    pos: [-2.15, 0, 0.35],
  },
]

export const placeOf = (key: string): Place => PLACES.find((p) => p.key === key) ?? PLACES[0]

export type Act = {
  key: string
  /** in words, for memory and the page. No ids. */
  label: string
  activity: string
  description: string
  at: PlaceKey
  /** negative means the need is answered */
  needs?: Partial<Record<Need, number>>
  energy?: number
  mood?: number
  sleeps?: boolean
  dresses?: boolean
}

export const ACTS: Act[] = [
  {
    key: 'rest_lamp',
    label: 'sat under the lamp and let the battery settle',
    activity: 'sitting under the lamp',
    description:
      'Sit under the lamp post and let the battery settle. The light is warm. Nobody needs anything.',
    at: 'lamp',
    needs: { rest: -0.3, quiet: -0.08 },
    energy: 0.05,
    mood: 0.02,
  },
  {
    key: 'sleep',
    label: 'powered down on the cot',
    activity: 'asleep on the cot in the shed',
    description:
      'Power down on the cot in the shed. Worth it when the charge is low or the light has gone.',
    at: 'shed',
    needs: { rest: -0.5 },
    energy: 0.2,
    sleeps: true,
  },
  {
    key: 'look_pool',
    label: 'knelt at the tide pool and looked at what the water left',
    activity: 'kneeling at the tide pool',
    description:
      'Kneel at the tide pool and look closely at what the water left behind: shells, grit, a bit of green.',
    at: 'pool',
    needs: { curiosity: -0.32, quiet: -0.06 },
    energy: -0.02,
    mood: 0.05,
  },
  {
    key: 'sit_bench',
    label: 'sat on the bench and did nothing at all',
    activity: 'sitting on the bench, facing the water',
    description: 'Sit on the bench and do nothing. The sea does the talking.',
    at: 'bench',
    needs: { quiet: -0.32, company: -0.05 },
    energy: 0.03,
    mood: 0.03,
  },
  {
    key: 'watch_rail',
    label: 'stood at the rail and watched for the far light',
    activity: 'standing at the rail, watching the water',
    description:
      'Stand at the rail and watch the water for the ferry light. Nobody is coming, probably.',
    at: 'rail',
    needs: { company: -0.3 },
    energy: -0.02,
    mood: 0.04,
  },
  {
    key: 'tinker',
    label: 'worked at the bench on something that half works',
    activity: 'working at the bench in the shed',
    description:
      'Work at the bench in the shed. Screws, wire, a thing that half works. It does not have to be useful.',
    at: 'shed',
    needs: { making: -0.35, curiosity: -0.06 },
    energy: -0.06,
    mood: 0.07,
  },
  {
    key: 'tidy',
    label: 'straightened the stones in the yard',
    activity: 'straightening the stones in the yard',
    description: 'Pick up the yard. Straighten the stones. Small order, done properly.',
    at: 'yard',
    needs: { making: -0.15, quiet: -0.1 },
    energy: -0.03,
    mood: 0.02,
  },
  {
    key: 'dress',
    label: 'stood at the mirror and chose what to wear',
    activity: 'standing at the mirror, choosing what to wear',
    description:
      'Stand at the mirror and pick one thing from the wardrobe. You decide. You may also choose to wear nothing.',
    at: 'mirror',
    needs: { curiosity: -0.08 },
    energy: -0.02,
    mood: 0.05,
    dresses: true,
  },
  {
    key: 'wander',
    label: 'walked a slow loop of the island',
    activity: 'walking a slow loop of the island',
    description: 'Walk a slow loop of the island and see what changed since last time.',
    at: 'yard',
    needs: { curiosity: -0.1 },
    energy: -0.03,
    mood: 0.02,
  },
  {
    key: 'wait',
    label: 'stood still',
    activity: 'standing still',
    description: 'Stand where you are. Nothing is owed. Let the time pass.',
    at: 'yard',
  },
]

export const actOf = (key: string): Act | undefined => ACTS.find((a) => a.key === key)

const isNight = (hour: number) => hour >= 21 || hour < 6

/** What is on offer this tick. Anything not in this list is not in the prompt. */
export function onOffer(state: { energy: number; hour: number; lastAction: string }): Act[] {
  return ACTS.filter((act) => {
    if (act.key === state.lastAction) return false
    if (act.sleeps) return state.energy < 0.55 || isNight(state.hour)
    if (act.key === 'watch_rail') return true
    return true
  })
}

export function garments(): { key: GarmentKey; name: string; line: string }[] {
  return WARDROBE.map((g) => ({ key: g.key, name: g.name, line: g.line }))
}

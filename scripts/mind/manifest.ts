import type { GarmentKey, Need, RepairKey } from '../../shared/types'
import { WARDROBE } from '../../shared/types'
import { REPAIRS } from '../../shared/house'

/**
 * The manifest. What exists on the island, and every move Rivet can make.
 * Same idea as Pino's manifest: the mind is told what the world has, and only
 * the moves that are on offer this tick go into the prompt.
 *
 * The island now has a house on it: a porch, a kitchen, a workshop and a bunk
 * room, with six things in it that need fixing before the rain comes.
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
  /** in words, for the model. Never an id. */
  name: string
  line: string
  /** where he stands in the 3D scene */
  pos: [number, number, number]
  /** true when the place is inside the house */
  indoors?: boolean
}

export const PLACES: Place[] = [
  {
    key: 'yard',
    name: 'the middle of the yard',
    line: 'open ground in front of the house, worn smooth, where you can stand and turn around',
    pos: [0.1, 0, 1.75],
  },
  {
    key: 'porch',
    name: 'the porch',
    line: 'a plank deck under the front of the house. The front door, the step, the rail',
    pos: [-0.55, 0, 0.3],
  },
  {
    key: 'kitchen',
    name: 'the kitchen',
    line: 'one room of the house: a sink, a shelf, a stove, a window over the sink',
    pos: [-0.75, 0, -0.6],
    indoors: true,
  },
  {
    key: 'workshop',
    name: 'the workshop',
    line: 'one room of the house: the workbench, the drawer of screws, the tool wall',
    pos: [0.8, 0, -0.6],
    indoors: true,
  },
  {
    key: 'bunk',
    name: 'the bunk room',
    line: 'the back room of the house: the cot, a chest, a small lamp',
    pos: [0.1, 0, -1.6],
    indoors: true,
  },
  {
    key: 'eastside',
    name: 'the east side of the house',
    line: 'the outside wall on the sea side, where the downpipe runs',
    pos: [1.75, 0, -1.15],
  },
  {
    key: 'lamp',
    name: 'the lamp post',
    line: 'an iron post with a warm bulb. The only light after dark',
    pos: [-1.85, 0, 1.1],
  },
  {
    key: 'pool',
    name: 'the tide pool',
    line: 'a shallow pool in the rock. It keeps what the sea leaves',
    pos: [2.0, 0, 1.3],
  },
  {
    key: 'bench',
    name: 'the bench',
    line: 'a slab of stone facing the water. Good for doing nothing',
    pos: [-1.45, 0, 2.35],
  },
  {
    key: 'rail',
    name: 'the rail at the edge',
    line: 'a low rail on the cliff edge. The far light shows there at night',
    pos: [1.3, 0, 2.6],
  },
  {
    key: 'mirror',
    name: 'the mirror',
    line: 'a standing mirror, bolted to the rock so the wind cannot take it. Next to it, the wardrobe',
    pos: [-2.05, 0, 0.35],
  },
]

export const placeOf = (key: string): Place => PLACES.find((p) => p.key === key) ?? PLACES[0]

/**
 * A place, read back from words. The model is asked for a place by name, never
 * by key, so its answer is matched here. Null when nothing matches.
 */
export function resolvePlace(text: string): PlaceKey | null {
  const raw = text.toLowerCase().trim()
  if (!raw) return null
  const bare = raw.replace(/^the /, '').replace(/[.,;:!?]+$/g, '')
  const exact = PLACES.find((p) => p.key === raw || p.key === bare)
  if (exact) return exact.key
  const named = PLACES.find((p) => {
    const name = p.name.toLowerCase().replace(/^the /, '')
    return name === bare || name.startsWith(bare) || bare.startsWith(name)
  })
  if (named) return named.key
  const loose = PLACES.find((p) => bare.includes(p.name.toLowerCase().replace(/^the /, '')))
  return loose ? loose.key : null
}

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
  /** the repair this move finishes, when it is a house job */
  repair?: RepairKey
}

/** One move for each thing that is wrong with the house. */
const repairActs: Act[] = REPAIRS.map((r) => ({
  key: r.act,
  label: r.done,
  activity: r.activity,
  description: r.line,
  at: r.place as PlaceKey,
  needs: { making: -0.32, curiosity: -0.05 },
  energy: -0.05,
  mood: 0.09,
  repair: r.key,
}))

export const ACTS: Act[] = [
  {
    key: 'calm_down',
    label: 'stopped, and let the temper go',
    activity: 'sitting still, letting the temper go',
    description:
      'Stop what you are doing and sit down. Breathe. Let the thing that went wrong stay wrong for now. Worth it when the day has got on top of you.',
    at: 'porch',
    needs: { quiet: -0.34, rest: -0.14 },
    energy: 0.04,
    mood: 0.14,
  },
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
    activity: 'asleep on the cot in the bunk room',
    description:
      'Power down on the cot in the bunk room. Worth it when the charge is low or the light has gone.',
    at: 'bunk',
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
    key: 'sit_porch',
    label: 'sat on the porch step and watched the yard',
    activity: 'sitting on the porch step',
    description: 'Sit on the porch step with your hands on your knees and watch the yard.',
    at: 'porch',
    needs: { quiet: -0.2, rest: -0.1 },
    energy: 0.04,
    mood: 0.03,
  },
  {
    key: 'tinker',
    label: 'worked at the bench on something that half works',
    activity: 'working at the bench in the workshop',
    description:
      'Work at the bench in the workshop. Screws, wire, a thing that half works. It does not have to be useful.',
    at: 'workshop',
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
  {
    key: 'visit',
    label: 'walked to a room of his own choosing',
    activity: 'standing in the room he chose',
    description:
      'Walk to one room or place and stay there. Name where you go in "room": the kitchen, the workshop, the bunk room, the porch, the yard, the east side of the house, the lamp post, the tide pool, the bench, the rail at the edge, or the mirror.',
    at: 'yard',
    needs: { curiosity: -0.08 },
    energy: -0.02,
  },
  {
    key: 'make_post',
    label: 'made a picture and put it in his own feed',
    activity: 'drawing a picture of where he is',
    description:
      'Make a small picture of the room you are in, or of something you fixed, and put it in your own feed where the person can see it. You draw it with real shapes and the colours of the house. Give it a caption in "post", in your own words.',
    at: 'workshop',
    needs: { making: -0.3 },
    energy: -0.04,
    mood: 0.08,
  },
  ...repairActs,
]

export const actOf = (key: string): Act | undefined => ACTS.find((a) => a.key === key)

const isNight = (hour: number) => hour >= 21 || hour < 6

/** What the tick knows about the house: which repairs are already done. */
export type HouseView = { fixed?: Record<string, boolean> }

/**
 * What is on offer this tick. Anything not in this list is not in the prompt.
 * A repair is only offered while it is still broken, so a fixed thing is not
 * done twice.
 */
export function onOffer(state: {
  energy: number
  hour: number
  lastAction: string
  house?: HouseView
}): Act[] {
  return ACTS.filter((act) => {
    if (act.key === state.lastAction) return false
    if (act.repair && state.house?.fixed?.[act.repair]) return false
    if (act.sleeps) return state.energy < 0.55 || isNight(state.hour)
    return true
  })
}

export function garments(): { key: GarmentKey; name: string; line: string }[] {
  return WARDROBE.map((g) => ({ key: g.key, name: g.name, line: g.line }))
}

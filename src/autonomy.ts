/**
 * Autonomous robot behavior engine.
 */

import type { RobotKey } from './map2d'
import type { RobotSoul } from './ai-talk'
import {
  robotConversation,
  foundReligion,
  foundPoliticalParty,
  evolveBeliefs,
  randomTopic,
} from './ai-talk'

export type RobotState = {
  key: RobotKey
  name: string
  colour: string
  place: string
  activity: string
  mood: RobotSoul['mood']
  beliefs: string[]
  religion?: RobotSoul['religion']
  party?: RobotSoul['party']
  conversationCount: number
  evolvedTraits: string[]
  lastTick?: string
}

const AMENITIES = [
  { key: 'easel', label: 'easel', action: 'paint', mood: 'joyful' as const },
  { key: 'desk', label: 'desk', action: 'write', mood: 'contemplative' as const },
  { key: 'workbench', label: 'workbench', action: 'make', mood: 'curious' as const },
  { key: 'garden', label: 'garden', action: 'tend', mood: 'joyful' as const },
  { key: 'sandbox', label: 'sandbox', action: 'dig', mood: 'curious' as const },
  { key: 'firepit', label: 'firepit', action: 'sit', mood: 'somber' as const },
  { key: 'bench', label: 'bench', action: 'rest', mood: 'contemplative' as const },
  { key: 'statue', label: 'statue', action: 'carve', mood: 'zealous' as const },
  { key: 'notice board', label: 'notice board', action: 'post', mood: 'angry' as const },
  { key: 'pond', label: 'pond', action: 'watch', mood: 'somber' as const },
]

const MOODS: RobotState['mood'][] = [
  'contemplative', 'zealous', 'doubtful', 'joyful', 'somber', 'angry', 'curious',
]

export function loadRobotState(key: RobotKey, name: string, colour: string): RobotState {
  const existing = localStorage.getItem(`rivet-soul-${key}`)
  if (existing) {
    try {
      return JSON.parse(existing)
    } catch {
      // fall through
    }
  }
  return {
    key,
    name,
    colour,
    place: 'middle',
    activity: 'standing',
    mood: 'curious',
    beliefs: [],
    conversationCount: 0,
    evolvedTraits: [],
    lastTick: new Date().toISOString(),
  }
}

export function saveRobotState(state: RobotState): void {
  state.lastTick = new Date().toISOString()
  localStorage.setItem(`rivet-soul-${state.key}`, JSON.stringify(state))
}

function pickAmenity(robot: RobotState): typeof AMENITIES[number] | null {
  const matching = AMENITIES.filter((a) => a.mood === robot.mood)
  const pool = matching.length > 0 ? matching : AMENITIES
  return pool[Math.floor(Math.random() * pool.length)]
}

function activityLine(amenity: typeof AMENITIES[number]): string {
  const lines: Record<string, string[]> = {
    paint: ['mixing colours at the easel', 'putting brush to canvas', 'watching paint dry'],
    write: ['writing in the journal at the desk', 'scribbling thoughts', 'filling a page'],
    make: ['building something at the workbench', 'hammering wood', 'shaping metal'],
    tend: ['watering the bean row', 'tending the green row', 'pulling weeds in the garden'],
    dig: ['digging a hole in the sandbox', 'building a sand mound', 'sifting sand'],
    sit: ['sitting by the firepit', 'watching the flames', 'warming metal hands'],
    rest: ['sitting on the bench', 'closing eyes for a moment', 'watching clouds'],
    carve: ['carving stone at the statue', 'chiselling a face', 'polishing stone'],
    post: ['pinning a notice to the board', 'reading the bulletin', 'taking down an old notice'],
    watch: ['watching the pond', 'watching ripples', 'watching fish swim'],
  }
  const pool = lines[amenity.action] ?? [`at the ${amenity.label}`]
  return pool[Math.floor(Math.random() * pool.length)]
}

export async function tickRobot(robot: RobotState, others: RobotState[]): Promise<string> {
  const amenity = pickAmenity(robot)
  if (!amenity) return `${robot.name} idles.`

  robot.place = amenity.key
  robot.activity = activityLine(amenity)
  robot.mood = amenity.mood

  const nearby = others.filter((o) => o.key !== robot.key && o.place === robot.place)
  if (nearby.length > 0 && Math.random() < 0.4) {
    const other = nearby[Math.floor(Math.random() * nearby.length)]
    try {
      const soulA: RobotSoul = {
        name: robot.name,
        colour: robot.colour,
        place: robot.place,
        activity: robot.activity,
        beliefs: robot.beliefs,
        mood: robot.mood,
        conversationCount: robot.conversationCount,
        evolvedTraits: robot.evolvedTraits,
      }
      const soulB: RobotSoul = {
        name: other.name,
        colour: other.colour,
        place: other.place,
        activity: other.activity,
        beliefs: other.beliefs,
        mood: other.mood,
        conversationCount: other.conversationCount,
        evolvedTraits: other.evolvedTraits,
      }

      const topic = randomTopic()
      const { speakerReply, listenerReply } = await robotConversation(soulA, soulB, topic)

      robot.beliefs = evolveBeliefs(soulA, speakerReply + ' ' + listenerReply, topic)
      other.beliefs = evolveBeliefs(soulB, listenerReply + ' ' + speakerReply, topic)

      robot.conversationCount++
      other.conversationCount++

      if (robot.conversationCount % 5 === 0 && Math.random() < 0.3) {
        const religion = await foundReligion(soulA, [])
        if (religion) {
          robot.religion = religion
          robot.evolvedTraits.push(`founded ${religion.name}`)
        }
      }

      if (robot.conversationCount % 7 === 0 && Math.random() < 0.3) {
        const party = await foundPoliticalParty(soulA, [])
        if (party) {
          robot.party = party
          robot.evolvedTraits.push(`founded ${party.name}`)
        }
      }

      saveRobotState(robot)
      saveRobotState(other)

      return `${robot.name} talked with ${other.name} about "${topic}": "${speakerReply}"`
    } catch {
      // AI failed
    }
  }

  saveRobotState(robot)
  return `${robot.name} is ${robot.activity} at the ${amenity.label}.`
}

export async function tickAll(robots: RobotState[]): Promise<string[]> {
  const logs: string[] = []
  for (const robot of robots) {
    const log = await tickRobot(robot, robots)
    logs.push(log)
  }
  return logs
}

export function driftMood(robot: RobotState): void {
  if (Math.random() < 0.1) {
    robot.mood = MOODS[Math.floor(Math.random() * MOODS.length)]
    robot.evolvedTraits.push(`mood: ${robot.mood}`)
  }
}

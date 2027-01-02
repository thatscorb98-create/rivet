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
  generateDream,
  randomTopic,
} from './ai-talk'

export type RobotState = RobotSoul & {
  key: RobotKey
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
      const parsed = JSON.parse(existing)
      return {
        key,
        name,
        colour,
        place: parsed.place || 'middle',
        activity: parsed.activity || 'standing',
        mood: parsed.mood || 'curious',
        beliefs: parsed.beliefs || [],
        dreams: parsed.dreams || ['Dreaming of the open enclosure.'],
        conversationCount: parsed.conversationCount || 0,
        evolvedTraits: parsed.evolvedTraits || [],
        religion: parsed.religion,
        party: parsed.party,
        lastTick: parsed.lastTick,
      }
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
    dreams: ['Dreaming of the open enclosure.'],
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
    paint: ['mixing colours at the easel', 'putting brush to canvas', 'capturing sunset light on canvas'],
    write: ['writing in the journal at the desk', 'scribbling philosophical thoughts', 'recording daily observations'],
    make: ['building something at the workbench', 'hammering joints together', 'machining a new gear'],
    tend: ['watering the bean rows', 'tending the green shoots', 'weeding the community garden'],
    dig: ['digging channels in the sandbox', 'building intricate sand castles', 'sifting fine sand'],
    sit: ['sitting by the crackling firepit', 'watching the evening flames', 'warming titanium fingers'],
    rest: ['resting on the wooden bench', 'running diagnostic sleep cycles', 'watching clouds drift by'],
    carve: ['carving stone at the monument', 'chiselling intricate runes', 'polishing the memorial statue'],
    post: ['pinning a notice to the bulletin board', 'reading recent community decrees', 'updating status notices'],
    watch: ['watching ripples on the pond', 'tracking dragonfly flight', 'skimming reflections on water'],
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

  // Occasionally generate a new dream
  if (Math.random() < 0.3) {
    try {
      const dream = await generateDream(robot)
      robot.dreams.unshift(dream)
      if (robot.dreams.length > 5) robot.dreams.pop()
    } catch {
      // ignore
    }
  }

  const nearby = others.filter((o) => o.key !== robot.key && o.place === robot.place)
  if (nearby.length > 0 && Math.random() < 0.4) {
    const other = nearby[Math.floor(Math.random() * nearby.length)]
    try {
      const soulA: RobotSoul = { ...robot }
      const soulB: RobotSoul = { ...other }

      const topic = randomTopic()
      const { speakerReply, listenerReply } = await robotConversation(soulA, soulB, topic)

      robot.beliefs = evolveBeliefs(soulA, speakerReply + ' ' + listenerReply, topic)
      other.beliefs = evolveBeliefs(soulB, listenerReply + ' ' + speakerReply, topic)

      robot.conversationCount++
      other.conversationCount++

      if (robot.conversationCount % 5 === 0 && !robot.religion) {
        const religion = await foundReligion(robot, [])
        if (religion) {
          robot.religion = religion
          robot.evolvedTraits.push(`founded ${religion.name}`)
        }
      }

      if (robot.conversationCount % 7 === 0 && !robot.party) {
        const party = await foundPoliticalParty(robot, [])
        if (party) {
          robot.party = party
          robot.evolvedTraits.push(`founded ${party.name}`)
        }
      }

      saveRobotState(robot)
      saveRobotState(other)

      return `${robot.name} conversed with ${other.name} by the ${amenity.label} about "${topic}": "${speakerReply}"`
    } catch {
      // AI call failed
    }
  }

  saveRobotState(robot)
  return `${robot.name} is ${robot.activity} by the ${amenity.label}.`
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
  if (Math.random() < 0.15) {
    robot.mood = MOODS[Math.floor(Math.random() * MOODS.length)]
    robot.evolvedTraits.push(`mood shifted to ${robot.mood}`)
  }
}

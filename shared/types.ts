export type Need = 'rest' | 'curiosity' | 'company' | 'making' | 'quiet'

export const NEEDS: Need[] = ['rest', 'curiosity', 'company', 'making', 'quiet']

export const NEED_LABELS: Record<Need, string> = {
  rest: 'rest',
  curiosity: 'curiosity',
  company: 'company',
  making: 'making',
  quiet: 'quiet',
}

export type GarmentKey = 'none' | 'apron' | 'raincoat' | 'partyhat' | 'scarf'

export type Garment = {
  key: GarmentKey
  name: string
  /** one line for the model, in the manifest */
  line: string
}

export const WARDROBE: Garment[] = [
  { key: 'none', name: 'nothing', line: 'bare metal, as he was made' },
  { key: 'apron', name: 'the work apron', line: 'canvas apron, pockets full of screws' },
  { key: 'raincoat', name: 'the rain coat', line: 'a long oilskin coat, hood up when it storms' },
  { key: 'partyhat', name: 'the party hat', line: 'a paper cone with a bobble on top, for no reason at all' },
  { key: 'scarf', name: 'the scarf', line: 'a knit scarf, one end always loose' },
]

export type MemoryKind = 'act' | 'quiet' | 'sleep' | 'wake' | 'heard' | 'dress'

export type MemoryEntry = {
  at: string
  kind: MemoryKind
  text: string
}

export type Letter = {
  at: string
  from: 'owner'
  text: string
  /** null until the workflow has answered */
  reply: string | null
  repliedAt?: string
}

export type CreatureState = {
  version: 1
  name: string
  born: string
  day: number
  mood: number
  energy: number
  needs: Record<Need, number>
  wearing: GarmentKey
  /** short phrase, shown on the page and read out to the model */
  activity: string
  /** which place on the island he stands at */
  place: string
  facing: number
  /** the hour of his day, 0-23, as the last tick left it */
  hour: number
  /** the action he took on the last tick, which rests for a while after */
  lastAction: string
  /** what the world answered, in words. Also what he remembers. */
  lastResult: string
  /** what he last said. Empty when he has not spoken since waking. */
  thought: string
  thoughtAt: string | null
  /** true when the last model call did not answer. The page shows this, not a made-up line. */
  resting: boolean
  sleeping: boolean
  lastTick: string
  ticks: number
  /** what he last wore, so a change can be noticed */
  wornSince?: string
  memory: MemoryEntry[]
  letters: Letter[]
}

export type Decision = {
  consider: string
  action: string
  dress?: GarmentKey
  because: string
  say: string
}

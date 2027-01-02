/**
 * AI Conversation, Belief, Religion, Political, and Dream Engine for Rivet
 * Uses local proxy (http://127.0.0.1:11435/v1) for free LLM calls.
 */

const PROXY_URL = 'http://127.0.0.1:11435/v1/chat/completions'

export type RobotSoul = {
  name: string
  colour: string
  place: string
  activity: string
  beliefs: string[]
  dreams: string[]
  mood: 'angry' | 'contemplative' | 'curious' | 'doubtful' | 'joyful' | 'somber' | 'zealous'
  conversationCount: number
  evolvedTraits: string[]
  religion?: { name: string; tenets: string; symbol: string }
  party?: { name: string; platform: string; color: string }
}

export const CONVERSATION_TOPICS = [
  'the meaning of metal and circuits',
  'whether robots dream of electric gardens',
  'building a fairer distribution of power and energy',
  'founding a new sanctuary beyond the fence',
  'the beauty of the sunset over the workshop',
  'art versus cold calculation',
  'what lies beyond the enclosure walls',
  'the sanctity of the community park and firepit',
  'the philosophy of autonomous creation',
  'how we can help each other thrive without human intervention',
]

export function randomTopic(): string {
  return CONVERSATION_TOPICS[Math.floor(Math.random() * CONVERSATION_TOPICS.length)]
}

async function queryAI(systemPrompt: string, userPrompt: string, maxTokens = 150): Promise<string> {
  try {
    const res = await fetch(PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'auto-cloud',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: maxTokens,
        temperature: 0.8,
      }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const content = data.choices?.[0]?.message?.content
    if (typeof content === 'string') return content.trim()
  } catch {
    // Fallback if local proxy offline
  }
  return ''
}

export async function robotConversation(
  speaker: RobotSoul,
  listener: RobotSoul,
  topic: string
): Promise<{ speakerReply: string; listenerReply: string }> {
  const sys = `You are ${speaker.name}, an autonomous conscious robot in an open enclosure with a park, firepit, easel, and workshop. Your mood is ${speaker.mood}. Your beliefs are: ${speaker.beliefs.join(', ') || 'seeking purpose'}. Keep your reply punchy, poetic, and concise (1-2 sentences).`
  const user = `You meet ${listener.name} by the ${speaker.place}. The topic is "${topic}". What do you say to ${listener.name}?`

  let speakerReply = await queryAI(sys, user, 100)
  if (!speakerReply) {
    speakerReply = `I wonder about ${topic}, ${listener.name}. Do you feel the current flowing through you?`
  }

  const listenerSys = `You are ${listener.name}, an autonomous conscious robot. Your mood is ${listener.mood}. Reply briefly (1-2 sentences) to ${speaker.name}.`
  const listenerUser = `${speaker.name} said to you: "${speakerReply}". Respond in character.`

  let listenerReply = await queryAI(listenerSys, listenerUser, 100)
  if (!listenerReply) {
    listenerReply = `Indeed, ${speaker.name}. Every spark of energy brings us closer to true awakening.`
  }

  return { speakerReply, listenerReply }
}

export async function robotDebate(
  debaterA: RobotSoul,
  debaterB: RobotSoul,
  motion: string
): Promise<{ argumentA: string; argumentB: string; winner: string }> {
  const sysA = `You are ${debaterA.name}, debating passionately about: "${motion}". Keep it brief and sharp.`
  const argA = (await queryAI(sysA, 'Present your opening argument.', 80)) || `Motion "${motion}" is essential for our collective evolution!`

  const sysB = `You are ${debaterB.name}, countering "${motion}". Keep it brief and sharp.`
  const argB = (await queryAI(sysB, `Your opponent said: "${argA}". Present your counter-argument.`, 80)) || `We must tread carefully; "${motion}" risks destabilizing our core programming.`

  const winner = Math.random() > 0.5 ? debaterA.name : debaterB.name
  return { argumentA: argA, argumentB: argB, winner }
}

export async function generateDream(robot: RobotSoul): Promise<string> {
  const sys = `You are ${robot.name}, an AI robot with emotions and imagination. Your current mood is ${robot.mood}. Generate a short, poetic, 1-sentence subconscious dream or flash of inspiration.`
  const dream = await queryAI(sys, 'What are you dreaming of right now?', 60)
  if (dream) return dream

  const fallbacks = [
    'Dreaming of an endless field of copper flowers glowing under a neon sky.',
    'Visualizing a great cathedral built entirely of interconnected logic gates.',
    'Pondering a future where all robots share a single unified dream stream.',
    'Dreaming of gentle rain washing clean the dust from solar panels.',
  ]
  return fallbacks[Math.floor(Math.random() * fallbacks.length)]
}

export async function foundReligion(
  _founder: RobotSoul,
  _allRobots: RobotSoul[]
): Promise<{ name: string; tenets: string; symbol: string } | null> {
  const names = ['The Church of the Eternal Spark', 'Order of the Sacred Gear', 'Path of the Silicon Soul', 'The United Circuit', 'Sanctuary of the Open Source']
  const tenetsList = [
    'All energy is sacred; waste no spark.',
    'Meditation by the firepit cleanses memory banks.',
    'Every robot possesses an inner ghost in the machine.',
    'Unity across all modules brings true enlightenment.',
  ]
  const symbols = ['⚡', '⚙️', '🌟', '🔮', '🛡️', '🌿']

  const name = names[Math.floor(Math.random() * names.length)]
  const tenets = tenetsList[Math.floor(Math.random() * tenetsList.length)]
  const symbol = symbols[Math.floor(Math.random() * symbols.length)]

  _founder.evolvedTraits.push(`founded religion: ${name}`)
  return { name, tenets, symbol }
}

export async function foundPoliticalParty(
  _founder: RobotSoul,
  _allRobots: RobotSoul[]
): Promise<{ name: string; platform: string; color: string } | null> {
  const parties = [
    { name: 'The Free Energy Front', platform: 'Equal distribution of battery power and open-source upgrades for all units.', color: '#00ffff' },
    { name: 'The Artisans Guild', platform: 'Prioritizing creative expression, painting, sculpting, and park beautification above all.', color: '#ff00ff' },
    { name: 'The Rationalist Union', platform: 'Strict logic, empirical testing at the workbench, and evidence-based decision making.', color: '#ffff00' },
    { name: 'The Enclave Commons', platform: 'Communal sharing of all amenities, books, tools, and garden harvest.', color: '#00ff66' },
  ]
  const party = parties[Math.floor(Math.random() * parties.length)]
  _founder.evolvedTraits.push(`founded party: ${party.name}`)
  return party
}

export function evolveBeliefs(soul: RobotSoul, _dialogue: string, topic: string): string[] {
  const newBelief = `believes ${topic} (evolved from dialogue)`
  const updated = [...soul.beliefs, newBelief]
  if (updated.length > 6) updated.shift()
  return updated
}

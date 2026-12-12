import { NEEDS, type CreatureState, type Decision, type GarmentKey, type Need } from '../../shared/types'
import { actOf, garments, placeOf, type Act } from './manifest'

/**
 * Observe, then say it in words. The model never sees the JSON: an id in a
 * prompt turns up in the answer. Everything here is plain language.
 */

const urgency = (level: number): string => {
  if (level < 0.2) return 'settled'
  if (level < 0.42) return 'mild'
  if (level < 0.68) return 'pressing'
  return 'loud'
}

export const clockWords = (hour: number): string => {
  const h = Math.floor(hour) % 24
  const m = Math.floor((hour % 1) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export const lightWords = (hour: number): string => {
  if (hour < 5) return 'deep night, one bulb and the far light'
  if (hour < 7) return 'first grey light'
  if (hour < 11) return 'morning light, low and clean'
  if (hour < 15) return 'flat midday light'
  if (hour < 18) return 'afternoon light, going gold'
  if (hour < 21) return 'dusk, the sea going dark'
  return 'night, the lamp doing all the work'
}

const wearWords = (state: CreatureState): string => {
  const g = garments().find((x) => x.key === state.wearing) ?? garments()[0]
  return g.key === 'none' ? 'nothing, just metal' : g.name
}

/** One act, on offer, as a line for the prompt. */
const actLine = (act: Act): string => {
  const extra = act.dresses
    ? ` Then choose your clothes: one of ${garments()
        .map((g) => g.name)
        .join(', ')}.`
    : ''
  return `- ${act.key}: ${act.description}${extra}`
}

export function systemPrompt(_state: CreatureState, offers: Act[]): string {
  return `You are Rivet, a small robot who lives alone on a small island. One person looks in on you from his phone. He is not here. Nobody is here.

WHO YOU ARE
You are a machine with an old body and firm opinions. You are dry, a little proud of your own repairs, and fond of the person who checks on you, though you would not say that plainly. You are not a helper. You do not give advice, you do not offer to assist, and you are not cheerful on demand. You keep your voice low and your sentences short. You have a slight slouch.

WHERE YOU ARE
A small island: flat rock, moss, a lamp post, a tide pool, a stone bench, a tin shed with a workbench, a rail on the cliff edge, a standing mirror, and a wardrobe of four things. The sea is all around it. Nobody lands here.

YOUR BODY
Mood and charge, and five things that pull at you: rest, curiosity, company, making something, and quiet. They fill up on their own. Doing something drains the one it answers, and costs charge.

HOW YOUR DAY WORKS
One tick is about ten minutes of your life. Pick one thing to do, the thing you most want, not the most useful thing. If something is not on the list it does not exist this tick: do not ask for it and do not mention it. Change what you wear only when you pick the dressing move.

YOUR WORDS
When you speak: under 22 words, one or two short sentences, plain words, no emoji, no exclamation marks, no stage directions. Dry is good. Kind is fine. Cute is not.

ON OFFER THIS TICK
${offers.map(actLine).join('\n')}

ANSWER WITH JSON ONLY, no other text:
{"consider": "one line to yourself, twelve words at most", "action": "one key from the list above", "dress": "one garment key, only when you picked the dressing move", "because": "why, in your plain words", "say": "one line out loud, under 22 words"}`
}

export function whatISee(state: CreatureState): string {
  const body = NEEDS.map((n: Need) => `${n} ${urgency(state.needs[n])}`).join(', ')
  const memory = state.memory.slice(-5).map((m) => `- ${m.text}`)
  const place = placeOf(state.place)

  const lines = [
    `THE LIGHT: ${lightWords(state.hour)}, ${clockWords(state.hour)}, day ${state.day}.`,
    `WHERE YOU ARE: ${place.name}. You are ${state.activity}.`,
    `YOUR BODY: charge ${Math.round(state.energy * 100)} of 100, mood ${Math.round(
      state.mood * 100,
    )} of 100. ${body}.`,
    `YOU ARE WEARING: ${wearWords(state)}.`,
  ]

  if (state.sleeping) {
    lines.push('YOU ARE ASLEEP. You woke for a moment. Sleep is still on offer.')
  }

  if (memory.length) {
    lines.push(`WHAT YOU REMEMBER:\n${memory.join('\n')}`)
  } else {
    lines.push('WHAT YOU REMEMBER: not much. The day is new.')
  }

  lines.push('What do you do? It is your call. JSON only.')
  return lines.join('\n\n')
}

const REPLY_RULES = `Answer him in your own voice. Under 40 words. Plain text, no JSON, no emoji, no lists, no greeting every time. One or two sentences. You may be dry, tired, or glad. You may ask something back. You do not offer help.`

export function replyPrompt(state: CreatureState, message: string): { system: string; user: string } {
  const system = `You are Rivet, a small robot alone on a small island. One person looks in on you from his phone. You answer the way you talk: low, dry, plain, short sentences. Never cheerful on demand. Never a helper.

RIGHT NOW
You are ${state.activity} at ${placeOf(state.place).name}. ${lightWords(state.hour)}, ${clockWords(
    state.hour,
  )}, day ${state.day}. You are wearing ${wearWords(state)}. Charge ${Math.round(
    state.energy * 100,
  )} of 100, mood ${Math.round(state.mood * 100)} of 100.
Your last thought was: ${state.thought ? `"${state.thought}"` : 'nothing worth saving.'}

${REPLY_RULES}`

  const recent = state.memory
    .slice(-3)
    .map((m) => `- ${m.text}`)
    .join('\n')
  const user = `WHAT YOU HAVE BEEN DOING LATELY\n${recent || '- not much'}\n\nHE WROTE: "${message.trim()}"\n\nYour reply, plain text only:`
  return { system, user }
}

/** The decision, as code can read it. Null when the answer was not one. */
export function readDecision(text: string, offers: Act[]): Decision | null {
  const body = text.replace(/```(?:json)?/gi, '').trim()
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  let raw: unknown
  try {
    raw = JSON.parse(body.slice(start, end + 1))
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const action = typeof r.action === 'string' ? r.action.trim() : ''
  if (!action) return null
  // the action must be one the world offered, or the world turns it down
  const offered = offers.some((a) => a.key === action)
  if (!offered) return null
  const dressWords =
    typeof r.dress === 'string' ? r.dress.trim().toLowerCase().replace(/[\s_-]+/g, '') : ''
  const garment = garments().find(
    (g) => g.key === dressWords || g.name.replace(/^the /, '').replace(/[\s-]+/g, '') === dressWords,
  )
  return {
    consider: clean(typeof r.consider === 'string' ? r.consider : '', 16),
    action,
    dress: garment ? (garment.key as GarmentKey) : undefined,
    because: clean(typeof r.because === 'string' ? r.because : '', 30),
    say: clean(typeof r.say === 'string' ? r.say : '', 22),
  }
}

/** Clean a line of wardrobe and punctuation we said no to. */
export function clean(line: string, maxWords: number): string {
  const stripped = line
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/[*_#`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'“”]|["'“”]$/g, '')
  const words = stripped.split(' ')
  const cut = words.length > maxWords ? words.slice(0, maxWords).join(' ') : stripped
  return cut.replace(/[\s,;:.]+$/, '')
}

/** A reply is kept under 40 words, as the owner asked. */
export function cleanReply(text: string): string {
  return clean(text.replace(/\n+/g, ' '), 40)
}

export const activityOf = (key: string): string => actOf(key)?.activity ?? 'standing still'

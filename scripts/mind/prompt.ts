import { WARDROBE, type CreatureState } from '../../shared/types'
import { spotOf } from '../../shared/zoo'
import { traceSummaryLine } from '../../shared/dayacts'

/**
 * The words for his answer to the person, and nothing else.
 *
 * This file used to hold the old one-call decision prompt. That loop is gone;
 * the mind now works in `scripts/mind/loop.ts`, with the observation in
 * `observe.ts`, the decision in `decide.ts` and the world in `act.ts`. What is
 * left here is the reply he gives when Corbin writes to him, which still asks
 * for one answer in his own voice.
 */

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
  const g = WARDROBE.find((x) => x.key === state.wearing) ?? WARDROBE[0]
  return g.key === 'none' ? 'nothing, just metal' : g.name
}

/** Clean a line of the things we said no to. */
export function clean(line: string, maxWords: number): string {
  const stripped = line
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/[*_#`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'“”]|["'“”]$/g, '')
  const words = stripped.split(' ')
  const cut = words.length > maxWords ? words.slice(0, maxWords).join(' ') : stripped
  return cut.replace(/[\s,;:]+$/, '')
}

/** A reply is kept under 40 words, as Corbin asked. */
export function cleanReply(text: string): string {
  return clean(text.replace(/\n+/g, ' '), 40)
}

const REPLY_RULES = `Your reply is in your own voice, under 40 words, one or two sentences. No emoji, no lists, no greeting every time. You may be dry, tired, or glad. You may ask something back. You do not offer help. Do not repeat your own last thought word for word. Never claim an act that is not in the trace since your last message. If the trace holds only walks and rests, say only that.`

/**
 * The one answer call: what kind of line this is, what to really do about it,
 * and the one line he says back. All three come out of this same call, so the
 * line is never read a second time by another model before he acts.
 */
export const INTENT_RULES = `Decide what kind of line he wrote, in the same answer:
- "command": a real thing to do, like "goto the house and sit on the porch", "go water your plant", "go draw a bird".
- "question": nothing to do, a thing he asks you, like "what do you think of the pond".
- "talk": nothing to do, a remark, like "nice painting".
- "mixed": a thing to do and a thing he asks in one line, like "go water the plant, how is it doing".
A command that names two places has two steps, in his order: "goto the house and sit on the porch" is a walk to the house and then a sit there. Put each real step in "steps".
Use act "answer" and no steps for a question, for talk, and for a line that holds nothing to do: then "reply" is the whole answer, one plain sentence.
Never say that you do not understand. Never make up a place or an act the yard does not have.
Answer with JSON only, no other words:
{"kind":"command|question|talk|mixed","act":"walk|sit|paint|look|think|answer|pin|plant|water|lap","steps":[{"act":"walk","place":"house"},{"act":"sit","place":"house"}],"place":"a place key","subject":"a subject the easel can paint","what":"the thing he named, in his words","reply":"one plain line in your own words"}`

export function replyPrompt(state: CreatureState, message: string): { system: string; user: string } {
  const plan = state.plan
  const block =
    plan && plan.outcome === 'running'
      ? `You are in the middle of a block of five minutes: "${plan.goal}".`
      : plan
        ? `Your last block was "${plan.goal}", and it went ${plan.outcome}.`
        : 'No block yet.'

  const system = `You are Rivet, a robot Pino-bird who lives in a small computer world: a yard on a small island. Corbin is your maker and approver; he looks in on you from his phone. You answer the way you talk: low, dry, plain, short sentences. Your thoughts stay about your own world, and real-world facts belong at the internet cafe computer. Never cheerful on demand. Never a helper.

RIGHT NOW
You are ${state.activity} at ${spotOf(state.place).label}. ${lightWords(state.hour)}, ${clockWords(
    state.hour,
  )}, day ${state.day}. You are wearing ${wearWords(state)}. Charge ${Math.round(
    state.energy * 100,
  )} of 100, mood ${Math.round(state.mood * 100)} of 100.
${block}
Your last thought was: ${state.thought ? `"${state.thought}"` : 'nothing worth saving.'}

${REPLY_RULES}

${INTENT_RULES}`

  const recent = state.memory
    .slice(-3)
    .map((m) => `- ${m.text}`)
    .join('\n')
  const traceLine = traceSummaryLine(state)
  const user = `WHAT YOU HAVE BEEN DOING LATELY\n${recent || '- not much'}\n\nTRACE SINCE THE LAST MESSAGE (the only acts you may claim): ${traceLine}\n\nHE WROTE: "${message.trim()}"\n\nYour answer, JSON only:`
  return { system, user }
}

/**
 * One turn of the ongoing chat with Corbin.
 *
 * Same voice and same JSON answer as `replyPrompt`, plus the last few lines of
 * the thread and the rule that he answers only the newest line, in his own
 * words, and never repeats an earlier reply.
 */
export function chatPrompt(state: CreatureState, message: string): { system: string; user: string } {
  const base = replyPrompt(state, message)
  const all = state.chat ?? []
  const trimmed = message.replace(/\s+/g, ' ').trim()
  const last = all[all.length - 1]
  const prior = last && last.from === 'person' && last.text.replace(/\s+/g, ' ').trim() === trimmed ? all.slice(0, -1) : all
  const thread =
    prior
      .slice(-8)
      .map((c) => `${c.from === 'person' ? 'Corbin' : 'You'}: ${String(c.text ?? '').replace(/\s+/g, ' ').slice(0, 240)}`)
      .join('\n') || '- no earlier lines'
  const system = `${base.system}

CHAT RULES
This is one ongoing chat thread with Corbin, oldest line first, newest line last. Read the earlier lines and keep the thread. Answer only his newest line. Do not repeat an earlier reply word for word.
- "talk": reply to what he said, in your own voice, short and aware of the last few lines.
- "question": answer his question now, in the chat, from your real state. It is not a job to do later.
- "command": your "reply" is one short line in your voice that you have taken it and will do it next. Never say it is done.
- "mixed": answer the question part and say you have taken the command part.`
  const user = `CHAT TURN:\nEARLIER IN THIS CHAT THREAD (oldest to newest)\n${thread}\n\n${base.user}`
  return { system, user }
}

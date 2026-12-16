/**
 * Check 116: a command is a command, and it is done with one short line.
 * Check 117: a question is answered from his real state, and he never moves.
 * Check 118: plain talk gets a short warm line, and no act starts.
 * Check 119: a mixed line does its one command and answers the greeting too.
 * Check 120: a wrong kind cannot slip through, and a mixed line never does two acts.
 * Check 121: the reply stays short and in his own voice.
 *
 * Every line is read from its own words, before any model call.
 */

import { blank, check } from './testkit'
import { defaultSoul } from '../shared/soul'
import { perform } from './mind/act'
import { localIntent } from './mind/intent'
import { lineReply } from './mind/work'
import { kindOf } from '../shared/lines'
import { questionAnswer } from '../shared/answers'
import { buildWishes } from './mind/wishes'
import { offersOf } from './mind/manifest'
import type { Ask } from '../shared/types'

const soul = defaultSoul()
const at = new Date('2026-12-14T12:00:00.000Z')

/** A state with a seed pot he really built, and a person's line waiting on him. */
function ready(text: string): ReturnType<typeof blank> {
  const s = blank()
  s.requests = [{ id: 'r-one', at: at.toISOString(), text: 'a seed pot', kind: 'thing', answer: 'yes', from: 'him' }]
  buildWishes(s, soul, at)
  // the pot only holds water once there is a seed in it: the world's own rule.
  // Growing happens in the greenhouse, never in the house.
  s.place = 'greenhouse'
  perform({ state: s, soul, action: 'plant', params: { seed: 'a bean' }, now: at, madeDir: '/tmp/rivet-test-made', secs: 30 })
  s.requests = [
    { id: 'you-1', at: at.toISOString(), text, kind: 'change', answer: 'open', from: 'person' } as Ask,
  ]
  return s
}

const obey = (s: ReturnType<typeof blank>, line: string, now = at) => {
  const intent = localIntent(line, s)
  if (!intent) return { ok: false, message: 'no reading', intent: null }
  const r = perform({
    state: s,
    soul,
    action: 'obey',
    params: { intent: JSON.stringify(intent), say: intent.reply ?? '' },
    now,
    madeDir: '/tmp/rivet-test-made',
    secs: 60,
    yard: { changes: [] },
  })
  return { ok: r.success, message: r.message, intent }
}

/**
 * The pot as it really is when a can is worth carrying: watered hours ago, not a
 * moment ago. Corbin's tenth piece: an act that would change nothing is refused,
 * so a command to water a pot that was just watered is not a real change.
 */
const ageThePot = (s: ReturnType<typeof blank>): void => {
  const wishes = (s as unknown as { wishes?: { pot?: { lastWateredAt?: string } }[] }).wishes ?? []
  for (const w of wishes) if (w.pot) w.pot.lastWateredAt = new Date(at.getTime() - 8 * 3_600_000).toISOString()
}

check(116, 'a command is done at once and answered in one short line', () => {
  if (kindOf('go water your plant') !== 'command') return `"go water your plant" reads as ${kindOf('go water your plant')}`
  if (kindOf('sit down') !== 'command') return `"sit down" reads as ${kindOf('sit down')}`
  if (kindOf('paint me a fox') !== 'command') return `"paint me a fox" reads as ${kindOf('paint me a fox')}`
  if (kindOf('stop') !== 'command') return `"stop" reads as ${kindOf('stop')}`
  const s = ready('go water your plant')
  ageThePot(s)
  const read = localIntent('go water your plant', s)
  if (!read) return 'the command was not read at all'
  if (read.act !== 'water') return `the command was read as ${read.act}`
  if ((read.steps ?? []).length !== 1) return `${(read.steps ?? []).length} steps in one command`
  // no promise line for a command: the act's own words are its line
  const reply = lineReply('go water your plant', s)
  if (reply) return `the command got a promise line: "${reply}"`
  const r = obey(s, 'go water your plant')
  if (!r.ok) return `the command was not done: ${r.message}`
  const said = ((s as unknown as { chat?: { from: string; text: string }[] }).chat ?? []).filter((c) => c.from === 'him')
  if (!said.length) return 'the command left no line in the chat'
  if (!/water/i.test(said[said.length - 1].text)) return `his line is not what he did: "${said[said.length - 1].text}"`
  const pot = ((s as unknown as { wishes?: { pot?: { waterings?: number } }[] }).wishes ?? []).map((w) => w.pot).find(Boolean)
  if (!pot) return 'there is no pot in his state'
  if ((pot.waterings ?? 0) < 2) return `the pot was watered ${pot.waterings ?? 0} times`
  return null
})

check(117, 'a question is answered from his real state and he never moves', () => {
  for (const line of ['what are you doing', 'what is in your yard', 'how do you feel'])
    if (kindOf(line) !== 'question') return `"${line}" reads as ${kindOf(line)}`
  const s = ready('what are you doing')
  s.place = 'pond'
  s.activity = 'watching the reeds'
  const before = JSON.stringify({ place: s.place, spot: s.spot })
  const read = localIntent('what are you doing', s)
  if (!read) return 'the question was not read'
  if (read.act !== 'answer') return `the question was read as ${read.act}`
  if ((read.steps ?? []).length) return 'a question came with steps'
  if (read.kind !== 'question') return `the question reads as ${read.kind}`
  if (!read.reply || !read.reply.includes('the pond')) return `the answer does not name where he is: "${read.reply}"`
  if (!read.reply.includes('watching the reeds')) return `the answer does not say what he is doing: "${read.reply}"`
  const r = obey(s, 'what are you doing')
  if (!r.ok) return `the answer failed: ${r.message}`
  if (JSON.stringify({ place: s.place, spot: s.spot }) !== before)
    return 'he moved because of a question'
  // the only thing a question may change is that he is answering it
  if (!/answer/i.test(s.activity ?? '')) return `a question started an act: "${s.activity}"`
  // the yard answer is made of the things he really has
  const yard = questionAnswer('what is in your yard', s)
  if (!/house/.test(yard)) return `the yard answer names nothing real: "${yard}"`
  const feel = questionAnswer('how do you feel', s)
  if (!/quiet|glad|flat|middle|tired/i.test(feel)) return `the feeling answer says nothing real: "${feel}"`
  return null
})

check(118, 'plain talk gets a short warm line and starts no act', () => {
  for (const line of ['good morning', 'you did well today'])
    if (kindOf(line) !== 'talk') return `"${line}" reads as ${kindOf(line)}`
  const s = ready('good morning')
  s.place = 'house'
  const before = JSON.stringify({ place: s.place, spot: s.spot })
  const read = localIntent('good morning', s)
  if (!read) return 'the greeting was not read'
  if (read.act !== 'answer') return `the greeting was read as ${read.act}`
  if (read.kind !== 'talk') return `the greeting reads as ${read.kind}`
  if (!read.reply || !/morning/i.test(read.reply)) return `the greeting was not answered: "${read.reply}"`
  if (!/house/.test(read.reply ?? '')) return `the answer has no real thing in it: "${read.reply}"`
  const r = obey(s, 'good morning')
  if (!r.ok) return `the greeting failed: ${r.message}`
  if (JSON.stringify({ place: s.place, spot: s.spot }) !== before) return 'a greeting started an act'
  const praise = localIntent('you did well today', s)
  if (praise?.kind !== 'talk') return `praise reads as ${praise?.kind}`
  return null
})

check(119, 'a mixed line does its one command and answers the greeting too', () => {
  const line = 'morning, can you water the bean too?'
  if (kindOf(line) !== 'mixed') return `"${line}" reads as ${kindOf(line)}`
  const s = ready(line)
  ageThePot(s)
  const read = localIntent(line, s)
  if (!read) return 'the mixed line was not read'
  if (read.kind !== 'mixed') return `the mixed line reads as ${read.kind}`
  if ((read.steps ?? []).length !== 1) return `${(read.steps ?? []).length} acts in one mixed line`
  if (read.act !== 'water') return `the mixed line was read as ${read.act}`
  const reply = read.reply ?? ''
  if (!/morning/i.test(reply)) return `the reply does not answer the greeting: "${reply}"`
  if (!/water/i.test(reply)) return `the reply does not answer the command: "${reply}"`
  const r = obey(s, line)
  if (!r.ok) return `the mixed line was not done: ${r.message}`
  const pot = ((s as unknown as { wishes?: { pot?: { waterings?: number } }[] }).wishes ?? []).map((w) => w.pot).find(Boolean)
  if ((pot?.waterings ?? 0) < 2) return `the pot was watered ${pot?.waterings ?? 0} times`
  return null
})

check(120, 'a wrong kind cannot slip through, and a mixed line never does two acts', () => {
  // a question never becomes a command, whatever words it has in it
  const s = ready('what is in your yard')
  s.place = 'middle'
  const q = localIntent('what is in your yard', s)
  if (q?.act !== 'answer' || (q?.steps ?? []).length) return 'a question about the yard became an act'
  // a command never gets a question's answer
  const c = ready('go water your plant')
  const cmd = localIntent('go water your plant', c)
  if (!cmd || cmd.act !== 'water') return 'the command did not read as water'
  const cmdReply = lineReply('go water your plant', c)
  if (/^In the yard there is/i.test(cmdReply)) return 'the command was answered as a question about the yard'
  // "what are you doing" said with a polite verb is still a question
  if (kindOf('can you tell me what you are doing') !== 'question')
    return `"can you tell me what you are doing" reads as ${kindOf('can you tell me what you are doing')}`
  // a mixed line is one act, and the tape is one turn: the act count in his state
  // grows by one, not two
  const m = ready('morning, can you water the bean too?')
  const before = (m.decisions ?? []).length
  obey(m, 'morning, can you water the bean too?')
  const grew = (m.decisions ?? []).length - before
  if (grew > 2) return `${grew} decisions were written for one mixed line`
  const acted = (m.decisions ?? []).slice(before).filter((d) => d.ok !== false)
  if (acted.length > 1) return `${acted.length} acts came out of one mixed line`
  return null
})

check(121, 'every reply stays short and in his own voice', () => {
  const lines = ['good morning', 'what are you doing', 'how do you feel', 'you did well today', 'what is in your yard', 'morning, can you water the bean too?']
  const s = ready('good morning')
  s.place = 'pond'
  s.activity = 'watching the reeds'
  for (const line of lines) {
    const reply = lineReply(line, s)
    if (!reply) return `"${line}" has no reply`
    if (reply.length > 140) return `the reply to "${line}" is ${reply.length} characters`
    if (reply.split(/(?<=[.!?])\s+/).filter(Boolean).length > 2) return `the reply to "${line}" is more than two sentences`
    if (/as an ai|language model|i apologi|sorry|unfortunately|happy to help|great question/i.test(reply))
      return `the reply to "${line}" is not in his voice: "${reply}"`
    if (/!/.test(reply)) return `the reply to "${line}" is cheerful filler: "${reply}"`
  }
  // and a mixed line is still offered as one act, never dropped
  const offers = offersOf({ state: { ...s, requests: [] }, soul })
  if (!offers.can.some((o) => o.name === 'think')) return 'his own acts are gone from the offers'
  if (offers.cannot.some((c) => c.name === 'obey')) return 'obey is refused in the yard'
  return null
})

export async function run(): Promise<void> {
  return
}

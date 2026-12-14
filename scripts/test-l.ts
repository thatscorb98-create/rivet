/** Check 85: a note and his thought are one record: the same words, the same time.
 *  Check 86: a line is read as a command, a question, talk or mixed, and a
 *            two-place command carries both steps.
 *  Check 87: a command that names two places really walks and then sits.
 *  Check 88: a line with nothing to do gets one plain reply and no act at all.
 *  Check 89: a note is written at the desk and nowhere else.
 *
 * The rule in each case is read from his own record, never guessed at.
 */

import { join } from 'node:path'
import { blank, check, root } from './testkit'
import { defaultSoul } from '../shared/soul'
import { hisList } from '../shared/mind'
import { perform } from './mind/act'
import { fixIntent, parseIntent } from './mind/intent'

/** A person's line, waiting on him, the way the chat leaves it. */
const personLine = (text: string): ReturnType<typeof blank> => {
  const s = blank()
  s.requests = [{ id: 'you-l', at: new Date().toISOString(), text, kind: 'change', answer: 'open', from: 'person' }]
  return s
}

const obey = (s: ReturnType<typeof blank>, intent: Record<string, unknown>) =>
  perform({
    state: s,
    soul: defaultSoul(),
    action: 'obey',
    params: { intent: JSON.stringify(intent) },
    now: new Date(),
    madeDir: join(root, 'made'),
    secs: 60,
  })

const write = (s: ReturnType<typeof blank>, words: string, at: Date) =>
  perform({
    state: s,
    soul: defaultSoul(),
    action: 'write',
    params: { words },
    now: at,
    madeDir: join(root, 'made'),
    secs: 40,
  })

export async function run(): Promise<void> {
  check(85, 'a note is his thought: one record, the same words, the same time', () => {
    const s = blank()
    s.place = 'desk'
    const at = new Date('2026-12-14T11:20:00.000Z')
    const r = write(s, 'the light on the water is flat and the reeds stand still', at)
    if (!r.success) return `the note was refused: ${r.message}`
    const note = (s.journal ?? []).at(-1)
    if (!note) return 'no note was stored'
    if (note.text !== 'the light on the water is flat and the reeds stand still') return `the note says "${note.text}"`
    if (note.at !== at.toISOString()) return `the note carries ${note.at}, not the time it was written ${at.toISOString()}`
    const list = hisList(s)
    const thoughts = list.filter((e) => e.kind === 'thought' && e.text === note.text)
    if (thoughts.length !== 1) return `${thoughts.length} thought lines carry the note, not one`
    if (thoughts[0].at !== note.at) return `the list says ${thoughts[0].at}, the note says ${note.at}`
    // the act of writing is not a second line in other words
    if (list.some((e) => e.kind === 'action' && e.text.includes(note.text)))
      return 'the note is also in the action list, in other words'
    if ((s.journal ?? []).length !== 1) return `${(s.journal ?? []).length} notes were stored for one act`
    return null
  })

  check(86, 'a line is read as a command, a question, talk or mixed', () => {
    const cases: { line: string; json: Record<string, unknown>; kind: string; act: string }[] = [
      {
        line: 'goto the house and sit on the porch',
        json: { kind: 'command', act: 'sit', place: 'house', steps: [{ act: 'walk', place: 'house' }, { act: 'sit', place: 'house' }] },
        kind: 'command',
        act: 'sit',
      },
      { line: 'go water your plant', json: { kind: 'command', act: 'water' }, kind: 'command', act: 'water' },
      { line: 'go draw a bird', json: { kind: 'command', act: 'paint', subject: 'bird', what: 'a bird' }, kind: 'command', act: 'paint' },
      {
        line: 'what do you think of the pond',
        json: { kind: 'question', act: 'answer', reply: 'It is flat and brown and I like the reeds at the edge.' },
        kind: 'question',
        act: 'answer',
      },
      { line: 'nice painting', json: { kind: 'talk', act: 'answer', reply: 'The light was good.' }, kind: 'talk', act: 'answer' },
      {
        line: 'go water the plant, how is it doing',
        json: { kind: 'mixed', act: 'water', reply: 'It is doing all right. Green, and not dry.' },
        kind: 'mixed',
        act: 'water',
      },
      { line: 'the sky is a bit grey today', json: { kind: 'talk', act: 'answer', reply: 'Grey suits it.' }, kind: 'talk', act: 'answer' },
    ]
    for (const c of cases) {
      const read = parseIntent(JSON.stringify(c.json))
      if (!read) return `"${c.line}" was not read at all`
      if (read.kind !== c.kind) return `"${c.line}" was read as ${read.kind}, not ${c.kind}`
      if (read.act !== c.act) return `"${c.line}" was read as the act ${read.act}, not ${c.act}`
    }
    // two places in one line are two real steps, in his order
    const two = parseIntent(
      JSON.stringify({ kind: 'command', act: 'sit', place: 'house', steps: [{ act: 'walk', place: 'house' }, { act: 'sit', place: 'house' }] }),
    )
    if (!two || (two.steps ?? []).length !== 2) return `the two-place line carries ${(two?.steps ?? []).length} steps`
    if (two.steps?.[0].act !== 'walk' || two.steps?.[1].act !== 'sit') return 'the steps are not a walk and then a sit'
    // a kind the answer left out is read from the line itself
    const noKind = parseIntent(JSON.stringify({ act: 'answer', reply: 'What is at the far end of the path?' }))
    if (noKind?.kind !== 'question') return `a question with no kind was read as ${noKind?.kind}`
    const talkish = parseIntent(JSON.stringify({ act: 'answer', reply: 'The painting is fine.' }))
    if (talkish?.kind !== 'talk') return `a remark with no kind was read as ${talkish?.kind}`
    // a line with nothing to do is never a command with an act made up
    const nothing = parseIntent(JSON.stringify({ kind: 'talk', act: 'answer', reply: 'I do not mind the grey.' }))
    if (!nothing || (nothing.steps ?? []).length !== 0) return 'a talk line was given a step'
    // a reading that names the wrong act is thrown away for the words in the line
    const misread = parseIntent(JSON.stringify({ kind: 'command', act: 'walk', place: 'desk', reply: 'on my way to the desk' }))
    const fixed = fixIntent('go water your plant', misread)
    if (fixed?.act !== 'water') return `"go water your plant" came back as ${fixed?.act}`
    if (fixed?.place !== 'house') return `the water is at ${fixed?.place}`
    if (fixed?.reply) return `the wrong line back was kept: "${fixed.reply}"`
    const painted = fixIntent('go draw a bird', parseIntent(JSON.stringify({ kind: 'command', act: 'walk', place: 'house' })))
    if (painted?.act !== 'paint' || painted?.subject !== 'bird') return `"go draw a bird" came back as ${painted?.act} ${painted?.subject ?? ''}`
    const question = fixIntent('what do you think of the pond', parseIntent(JSON.stringify({ kind: 'question', act: 'answer', reply: 'It is flat.' })))
    if (question?.act !== 'answer') return `a question was turned into the act ${question?.act}`
    return null
  })

  check(87, 'a command that names two places really walks and then sits', () => {
    const s = personLine('goto the house and sit on the porch')
    s.place = 'pond'
    const r = obey(s, {
      kind: 'command',
      act: 'sit',
      place: 'house',
      steps: [{ act: 'walk', place: 'house' }, { act: 'sit', place: 'house' }],
    })
    if (!r.success) return `the two-step command failed: ${r.message}`
    if (s.place !== 'house') return `he ended at ${s.place}, not the house`
    const said = r.message.toLowerCase()
    if (!said.includes('walked')) return `the walk is not in what he did: ${r.message.slice(0, 120)}`
    if (!said.includes('sat')) return `the sit is not in what he did: ${r.message.slice(0, 120)}`
    if (!/at the house|in the house/i.test(r.message)) return `the sit does not say where: ${r.message.slice(0, 140)}`
    const ask = (s.requests ?? [])[0]
    if (ask.answer !== 'done') return `the line is ${ask.answer}, not done`
    if (!ask.did || !/walked/i.test(ask.did) || !/sat/i.test(ask.did)) return `the page says "${ask.did ?? ''}"`
    return null
  })

  check(88, 'a line with nothing to do gets one plain reply and no act', () => {
    for (const intent of [
      { kind: 'talk', act: 'answer', reply: 'The painting is fine. I am in no hurry.' },
      { kind: 'question', act: 'answer', reply: 'The pond is flat and brown and the reeds hold the light.' },
    ]) {
      const s = personLine('what do you think of the pond')
      s.place = 'pond'
      const before = s.place
      const r = obey(s, intent)
      if (!r.success) return `the line failed: ${r.message}`
      if (s.place !== before) return `an answer moved him from ${before} to ${s.place}`
      const chat = ((s as unknown as { chat?: { from: string; text: string }[] }).chat ?? []).filter((c) => c.from === 'him')
      if (chat.length !== 1) return `${chat.length} lines were said back, not one`
      if (chat[0].text !== intent.reply) return `he said "${chat[0].text}", not his own answer`
      if (!r.message.includes('no act')) return `the act does not say it held no act: ${r.message.slice(0, 120)}`
    }
    return null
  })

  check(89, 'a note is written at the desk and nowhere else', () => {
    const far = blank()
    far.place = 'pond'
    const refused = write(far, 'the reeds are still and the water holds the sky', new Date())
    if (refused.success) return 'a note was written away from the desk'
    if ((far.journal ?? []).length) return 'the refused note was stored anyway'
    const near = blank()
    near.place = 'desk'
    const kept = write(near, 'the reeds are still and the water holds the sky', new Date())
    if (!kept.success) return `the note at the desk was refused: ${kept.message}`
    if ((near.journal ?? []).length !== 1) return 'the note at the desk was not stored'
    return null
  })
}

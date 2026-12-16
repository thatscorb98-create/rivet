/** Check 85: a note and his thought are one record: the same words, the same time.
 *  Check 86: a line is read as a command, a question, talk or mixed, and a
 *            two-place command carries both steps.
 *  Check 87: a command that names two places really walks and then sits.
 *  Check 88: a line with nothing to do gets one plain reply and no act at all.
 *  Check 89: a note is written at the desk and nowhere else.
 *  Check 90: the six lines Corbin named, read with no model.
 *  Check 91: a question and a remark do not move him and do not paint.
 *  Check 92: a thought is stored as the note, same words, same time.
 *  Check 93: night is dark and the lamp is on; noon is not.
 *  Check 94: the sandbox is a real place outside the old yard edge.
 *  Check 95: a second seed is refused while one is growing.
 *  Check 96: the next act is not the next row of a fixed list.
 *  Check 97: the page has no counters.
 *
 * The rule in each case is read from his own record, never guessed at.
 */

import { questionAnswer, talkAnswer } from '../shared/answers'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { blank, check, root } from './testkit'
import { defaultSoul } from '../shared/soul'
import { hisList } from '../shared/mind'
import { lightFor } from '../shared/yard'
import { YARD, spotOf } from '../shared/zoo'
import { perform } from './mind/act'
import { fixIntent, localIntent, parseIntent } from './mind/intent'
import { keepThought } from './mind/loop'
import { pickOffer } from './mind/rhythm'
import { buildWishes } from './mind/wishes'
import { takeLines } from './mind/work'
import { timeAgo, POT_NAME } from '../shared/mind'
import { tidyGallery } from './mind/tidy'
import { compose, titleFits } from '../shared/subjects'
import { measure, readingOf } from '../shared/reads'
import type { Made } from '../shared/zoo'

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
    s.place = 'journal'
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
    const misread = parseIntent(JSON.stringify({ kind: 'command', act: 'walk', place: 'journal', reply: 'on my way to the studio' }))
    const fixed = fixIntent('go water your plant', misread)
    if (fixed?.act !== 'water') return `"go water your plant" came back as ${fixed?.act}`
    if (fixed?.place !== 'garden') return `the water is at ${fixed?.place}`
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
    if (s.place !== 'porch') return `he ended at ${s.place}, not on the porch`
    const said = r.message.toLowerCase()
    if (!said.includes('walked')) return `the walk is not in what he did: ${r.message.slice(0, 120)}`
    if (!said.includes('sat')) return `the sit is not in what he did: ${r.message.slice(0, 120)}`
    if (!/at the porch|on the porch/i.test(r.message)) return `the sit does not say where: ${r.message.slice(0, 140)}`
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
      // the answer he owes is built from his state at the moment he answers
      const owed = questionAnswer('what do you think of the pond', s)
      const warm = talkAnswer('what do you think of the pond', s)
      const r = obey(s, intent)
      if (!r.success) return `the line failed: ${r.message}`
      if (s.place !== before) return `an answer moved him from ${before} to ${s.place}`
      const chat = ((s as unknown as { chat?: { from: string; text: string }[] }).chat ?? []).filter((c) => c.from === 'him')
      if (chat.length !== 1) return `${chat.length} lines were said back, not one`
      // the model's own "reply" is never his answer to a question or a remark:
      // the answer is built from his real state, so a reading like "on my way to
      // the middle" cannot reach the chat
      if (chat[0].text !== owed && chat[0].text !== warm) return `he said "${chat[0].text}", not his own answer "${owed}"`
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
    near.place = 'journal'
    const kept = write(near, 'the reeds are still and the water holds the sky', new Date())
    if (!kept.success) return `the note at the desk was refused: ${kept.message}`
    if ((near.journal ?? []).length !== 1) return 'the note at the desk was not stored'
    return null
  })

  check(90, 'the six lines are a command, a question, talk or mixed, with no model', () => {
    const house = localIntent('goto the house and sit on the porch')
    if (!house || house.kind !== 'command' || (house.steps ?? []).length !== 2) return 'the house and the porch are not two steps'
    if (house.steps?.[0].act !== 'walk' || house.steps?.[0].place !== 'house') return 'the first step is not a walk to the house'
    if (house.steps?.[1].act !== 'sit') return 'the second step is not a sit'
    const water = localIntent('go water your plant')
    if (water?.act !== 'water' || water.place !== 'garden' || water.kind !== 'command') return `water was ${water?.kind} ${water?.act}`
    const bird = localIntent('go draw a bird')
    if (bird?.act !== 'paint' || bird.subject !== 'bird') return `a bird was ${bird?.act} ${bird?.subject ?? ''}`
    const pond = localIntent('what do you think of the pond')
    if (pond?.kind !== 'question' || pond.act !== 'answer' || (pond.steps ?? []).length !== 0) return `the pond question was ${pond?.kind} ${pond?.act}`
    if (!pond.reply || /understand/i.test(pond.reply)) return `the pond reply was "${pond.reply ?? ''}"`
    const nice = localIntent('nice painting')
    if (nice?.kind !== 'talk' || nice.act !== 'answer' || (nice.steps ?? []).length !== 0) return `nice painting was ${nice?.kind} ${nice?.act}`
    const mixed = localIntent('go water the plant, how is it doing')
    if (mixed?.kind !== 'mixed' || mixed.act !== 'water') return `the mixed line was ${mixed?.kind} ${mixed?.act}`
    const wrong = fixIntent('nice painting', parseIntent(JSON.stringify({ kind: 'command', act: 'walk', place: 'pond' })))
    if (wrong?.act !== 'answer') return `a remark the model called a walk stayed ${wrong?.act}`
    const miswater = fixIntent('go water the plant, how is it doing', parseIntent(JSON.stringify({ kind: 'command', act: 'walk', place: 'journal' })))
    if (miswater?.act !== 'water' || miswater.kind !== 'mixed') return `mixed water came back as ${miswater?.kind} ${miswater?.act}`
    return null
  })

  check(91, 'a question and a remark do not move him and do not paint', () => {
    for (const line of ['what do you think of the pond', 'nice painting']) {
      const s = personLine(line)
      s.place = 'middle'
      const r = obey(s, {})
      if (!r.success) return `${line} failed: ${r.message}`
      if (s.place !== 'middle') return `${line} moved him to ${s.place}`
      const made = ((s as unknown as { made?: { kind: string }[] }).made ?? []).filter((m) => m.kind === 'painting')
      if (made.length) return `${line} painted`
      const chat = ((s as unknown as { chat?: { text: string }[] }).chat ?? [])
      if (chat.length !== 1) return `${line} said ${chat.length} lines`
      if (/understand/i.test(chat[0].text)) return `${line} said "${chat[0].text}"`
    }
    const s = personLine('goto the house and sit on the porch')
    s.place = 'pond'
    const r = obey(s, {})
    if (s.place !== 'porch') return `with no model he ended at ${s.place}`
    if (!/walked/i.test(r.message) || !/sat/i.test(r.message)) return r.message.slice(0, 140)
    return null
  })

  check(92, 'a thought is stored as the note, the same words at the same time', () => {
    const s = blank()
    s.day = 4
    const at = '2026-12-14T15:00:00.000Z'
    const words = 'the reeds are still and the water is flat'
    keepThought(s, at, words)
    const note = (s.journal ?? []).at(-1)
    if (!note) return 'the thought was not written in the notes'
    if (note.text !== words || note.at !== at) return `the note is "${note.text}" at ${note.at}`
    const thoughts = hisList(s).filter((e) => e.kind === 'thought' && e.text === words)
    if (thoughts.length !== 1 || thoughts[0].at !== at) return 'the list does not show that one line at that time'
    return null
  })

  check(93, 'night is dark with the lamp on, and noon is not', () => {
    const night = lightFor(3.42)
    const noon = lightFor(12)
    if (!night.lamp || night.dayness >= 0.2) return `night is dayness ${night.dayness}, lamp ${night.lamp}`
    if (noon.lamp || noon.dayness < 0.8) return `noon is dayness ${noon.dayness}, lamp ${noon.lamp}`
    if (lightFor(21).lamp !== true || lightFor(8).lamp !== false) return 'the lamp hours are wrong'
    return null
  })

  check(94, 'the sandbox is a place outside the old edge of the yard', () => {
    const sand = spotOf('sandbox')
    if (sand.key !== 'sandbox') return 'there is no sandbox'
    const old = Math.abs(sand.x) <= 13 && Math.abs(sand.z) <= 9
    if (old) return `the sandbox is inside the old 26 by 18 yard, at ${sand.x}, ${sand.z}`
    if (Math.abs(sand.x) > YARD.w / 2 - 1 || Math.abs(sand.z) > YARD.d / 2 - 1)
      return `the sandbox is outside the ground he can walk, yard ${YARD.w} by ${YARD.d}`
    const s = blank()
    s.place = 'middle'
    const r = perform({
      state: s,
      soul: defaultSoul(),
      action: 'walk',
      params: { to: 'sandbox' },
      now: new Date(),
      madeDir: join(root, 'made'),
      secs: 20,
    })
    if (!r.success || s.place !== 'sandbox') return `the walk failed: ${r.message}, place ${s.place}`
    return null
  })

  check(95, 'a second seed is refused while one is already growing', () => {
    const s = blank()
    s.place = 'greenhouse'
    const now = new Date()
    s.requests = [{ id: 'r-one', at: now.toISOString(), text: 'a seed pot', kind: 'thing', answer: 'yes', from: 'him' }]
    buildWishes(s, defaultSoul(), now)
    const first = perform({
      state: s,
      soul: defaultSoul(),
      action: 'plant',
      params: { seed: 'a bean' },
      now,
      madeDir: join(root, 'made'),
      secs: 20,
    })
    if (!first.success) return `the first seed failed: ${first.message}`
    const second = perform({
      state: s,
      soul: defaultSoul(),
      action: 'plant',
      params: { seed: 'another bean' },
      now,
      madeDir: join(root, 'made'),
      secs: 20,
    })
    if (second.success) return 'a second seed was planted'
    if (!/one pot, one seed/i.test(second.message)) return second.message
    const living = (s.wishes ?? []).filter((w) => (w as { pot?: { dead?: boolean } }).pot && !(w as { pot?: { dead?: boolean } }).pot?.dead)
    if (living.length !== 1) return `${living.length} pots are growing`
    return null
  })

  check(96, 'the next act is not the first row of a fixed list', () => {
    const offers = [
      { name: 'walk', param: 'journal' },
      { name: 'walk', param: 'pond' },
      { name: 'walk', param: 'tree' },
    ]
    const s = blank()
    s.thoughtLog = [{ at: '2026-12-14T12:00:00.000Z', text: 'I keep looking at the pond', from: 'him' }]
    s.decisions = []
    if (pickOffer(s, offers).param !== 'pond') return `a thought about the pond picked ${pickOffer(s, offers).param}`
    const plain = [
      { name: 'paint', param: 'bird' },
      { name: 'write' },
      { name: 'pots' },
    ]
    const a = blank()
    a.decisions = []
    const b = blank()
    b.decisions = [{ at: '2026-12-14T12:00:00.000Z', action: 'look', params: {}, ok: true } as never]
    if (pickOffer(a, plain).name === pickOffer(b, plain).name) return 'two different histories picked the same first offer'
    return null
  })

  check(103, 'the pot by the house is one pot, and it is the bean', () => {
    // a draft with the two pots his file really had: the repair leaves one pot,
    // named the bean, and it changes nothing the second time
    const s = blank()
    s.wishes = [
      { id: 'w-old', text: 'one more pot of dark blue', pot: { seed: 'a bean', growth: 0.97 } },
      { id: 'w-new', text: 'the bean pot', pot: { seed: 'the bean', growth: 0.89 } },
    ] as never
    const first = tidyGallery(s)
    const pots = ((s.wishes ?? []) as unknown as { id: string; pot?: { name?: string; seed?: string } }[]).filter((w) => w.pot)
    if (pots.length !== 1) return `${pots.length} pots stand by the house after the repair`
    if (pots[0].id !== 'w-new') return `the pot that stayed is ${pots[0].id}`
    if (pots[0].pot?.name !== POT_NAME) return `the pot is called "${pots[0].pot?.name ?? ''}"`
    if (!first.length) return 'the repair said nothing about the pot'
    if (tidyGallery(s).length) return 'the second repair changed the pot again'
    return null
  })

  check(104, 'a title that lies or repeats is renamed to what he really drew, once', () => {
    const s = blank()
    const at = '2026-12-14T08:13:50.369Z'
    const painting = (id: string, subject: string, title: string): Made =>
      ({ id, at, day: 8, kind: 'painting', subject, title, drawing: compose(subject, title, { hour: 3, day: 8, count: 0 }) })
    ;(s as unknown as { made?: Made[] }).made = [
      painting('p1', 'tree', 'a rabbit at night'),
      painting('p2', 'tree', 'a rabbit at night'),
      painting('p3', 'dog', 'a picture'),
    ]
    const changed = tidyGallery(s)
    const made = ((s as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
    const seen = new Set<string>()
    for (const p of made) {
      const key = p.subject === 'dog' ? 'dog' : 'tree'
      if (!titleFits(p.title ?? '', key)) return `"${p.title}" does not name the ${key} he drew`
      if (seen.has((p.title ?? '').toLowerCase())) return `two pictures are called "${p.title}"`
      seen.add((p.title ?? '').toLowerCase())
    }
    if (changed.length < 3) return `the repair changed ${changed.length} of 3 titles`
    if (tidyGallery(s).length) return 'the second repair changed a title again'
    return null
  })

  check(105, 'a separate reader reads the thing on the paper, not the title', () => {
    for (const subject of ['duck', 'dog', 'pond', 'tree', 'rabbit', 'bird', 'cat', 'ladder', 'house', 'bench', 'pot']) {
      for (const count of [0, 3, 6]) {
        const drawing = compose(subject, 'x', { hour: 12, day: 4, count })
        const read = readingOf(drawing, subject)
        if (!read.ok) return `the ${subject} at count ${count} reads as ${read.key ?? 'nothing'}: ${read.why}`
      }
    }
    // a title is not evidence: a pond drawn and called a rabbit still reads as a pond
    const pond = compose('pond', 'a rabbit', { hour: 12, day: 4, count: 1 })
    const lied = readingOf(pond, 'rabbit')
    if (lied.ok) return 'a reader took the title for the picture'
    return null
  })

  check(106, 'a title that names another thing is thrown out for the drawn one', () => {
    if (titleFits('a rabbit at night', 'tree')) return 'a tree may be called a rabbit'
    if (!titleFits('a tree at night', 'tree')) return 'a tree may not be called a tree'
    if (!titleFits('still water at dawn', 'pond')) return 'a pond may not be called water'
    const s = blank()
    s.place = 'studio'
    const r = perform({
      state: s,
      soul: defaultSoul(),
      action: 'paint',
      params: { subject: 'tree', title: 'a rabbit at night' },
      now: new Date('2026-12-14T16:00:00.000Z'),
      madeDir: join(root, 'made'),
      secs: 40,
    })
    if (!r.success) return `the paint failed: ${r.message}`
    const made = ((s as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
    if (made.length !== 1) return `${made.length} pictures were made`
    if (!titleFits(made[0].title ?? '', 'tree')) return `the picture of a tree is called "${made[0].title}"`
    return null
  })

  check(107, 'his own note changes the next picture, and the change is measured', () => {
    const at = new Date('2026-12-14T17:00:00.000Z')
    const paint = (state: ReturnType<typeof blank>) =>
      perform({
        state,
        soul: defaultSoul(),
        action: 'paint',
        params: { subject: 'tree' },
        now: at,
        madeDir: join(root, 'made'),
        secs: 40,
      })
    const s = blank()
    s.place = 'studio'
    const first = paint(s)
    if (!first.success) return `the first paint failed: ${first.message}`
    const made = (): Made[] => ((s as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
    const one = made()[0]
    if (!one.drawing) return 'the first picture has no drawing'
    const before = measure(one.drawing)
    // his own note on the picture, the way the painter's note is kept with it
    one.note = { works: 'the crown is one mass', weak: 'he used more colours than he needed', next: 'use three colours next time' }
    const second = paint(s)
    if (!second.success) return `the second paint failed: ${second.message}`
    const two = made()[1]
    const after = two?.drawing ? measure(two.drawing) : null
    if (!two?.followed) return 'the second picture does not say what his note changed'
    if (two.followed.rule !== 'three colours') return `his note asked for three colours, the code read "${two.followed.rule}"`
    if (!after || after.colours !== 3) return `the second picture has ${after?.colours ?? 0} colours, not three`
    if (before.colours <= 3) return `the first picture already had ${before.colours} colours, so nothing changed`
    if (two.followed.after.colours !== after.colours) return 'the stored numbers do not match the picture'
    // and the picture still reads as the thing he painted
    const read = readingOf(two.drawing!, 'tree')
    if (!read.ok) return `the second tree reads as ${read.key ?? 'nothing'}`
    return null
  })

  check(108, 'a time on a line reads in minutes, hours and days, never as 0 s', () => {
    const now = Date.parse('2026-12-14T18:00:00.000Z')
    const at = (msAgo: number): string => new Date(now - msAgo).toISOString()
    const cases: [string, string][] = [
      [at(-90_000), 'just now'],
      [at(20_000), 'just now'],
      [at(4 * 60_000), '4 min ago'],
      [at(3 * 3_600_000), '3 h ago'],
      [at(2 * 86_400_000), '2 days ago'],
      ['not a time', 'no time'],
    ]
    for (const [iso, want] of cases) {
      const got = timeAgo(iso, now)
      if (got !== want) return `${iso} reads "${got}", not "${want}"`
      if (/\b0 s\b/.test(got)) return `${iso} reads "${got}"`
    }
    return null
  })

  check(97, 'the page shows no counters and no worker line', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8')
    for (const id of ['numActs', 'numThoughts', 'numMade', 'chatCount', 'workerState']) {
      if (html.includes(id)) return `the page still has ${id}`
    }
    if (!html.includes('id="chatBtn"') || !html.includes('id="thoughtBtn"') || !html.includes('id="moreBtn"'))
      return 'one of the three buttons is gone'
    if (!html.includes('id="noteList"')) return 'his notes are not in his work'
    return null
  })
}

/*
 * Check 146: a question is answered once.
 *
 * Corbin saw his answer to the tree question twice in a row, word for word: the
 * line is answered when it is taken, and the act that obeys it answered it again.
 * Two writers were keeping the same sentence in the chat.
 */
check(146, 'a question is answered once, never the same sentence twice in a row', () => {
  const s = personLine('what do you think of the pond')
  s.place = 'pond'
  const took = takeLines(s, new Date().toISOString())
  if (!took.taken) return 'the line was not taken at all'
  const host = s as unknown as { chat?: { at: string; from: string; text: string }[] }
  host.chat = [...(host.chat ?? []), ...took.chat].slice(-80)
  const him = (): { text: string }[] => (host.chat ?? []).filter((c) => c.from === 'him')
  if (him().length !== 1) return `${him().length} lines when the line was taken, not one`
  const r = obey(s, { kind: 'question', act: 'answer', reply: 'on my way to the pond' })
  if (!r.success) return `the line failed: ${r.message}`
  if (him().length !== 1) return `${him().length} lines back, not one: ${JSON.stringify(him().map((c) => c.text))}`
  const norm = (t: string): string => t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  for (let i = 1; i < him().length; i++) {
    if (norm(him()[i].text) === norm(him()[i - 1].text)) return 'the same sentence twice in a row'
  }
  if (/on my way/i.test(him()[0].text)) return `the reading reached the chat: "${him()[0].text}"`
  return null
})

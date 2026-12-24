import { readFileSync } from 'node:fs'
import { check } from './testkit'
import { blank } from './testkit'
import { addOwnDream, cleanInnerWords, dreamFault, emptyInnerLife, mergeInnerLife } from '../shared/inner-life'
import {
  addWonder,
  wonderQuestionFault,
  wonderQuestionShapeFault,
  recentWonderQuestions,
  sameWonderQuestion,
  tidyWonders,
} from '../shared/wonders'
import { addPurpose, purposeFault, purposeSources } from '../shared/purpose'
import { mergeSoul } from '../shared/soul'
import { plainJournalText } from '../shared/say'

// Check 676: dreams are strange machine images, first person and present tense,
// two to four short sentences, with the real day thing kept in fromDay.
check(676, 'dreams are strange machine images in present tense with a real fromDay, and old day recaps are refused and dropped', () => {
  const banned = [
    'I saw the porch in a blue dream at porch',
    'Today I walked to the pond and looked at the water. Then I sat on the porch.',
    'I stood at the fire pit while the cat sat on the grass. The sky was blue.',
    'I walk to the garden and water the beans and paint the pot. I look at the sky.',
    'My fan turns in my chest and the file opens. The grass is dry and the sky is clear.',
    'My fan turns in my chest and the file opens. The porch is warm and the porch is quiet.',
    'I stand at the porch. The yard is quiet.',
    'My fan turns in my chest and the file opens. The bean pot grows teeth and the sandbox bites back. I walk to the garden and pick the beans and paint the pot.',
  ]
  for (const line of banned) if (!dreamFault(line)) return `a banned dream was accepted: ${line}`
  const good = [
    'My fan turns in my chest and the file with my name opens by itself. The bean pot grows teeth and bites the sand.',
    'I am switched off. My plates cool while hours pass without me, and a servo sticks in the corner of my arm.',
    'I stand at the edge of the map and the code pours upward in a bright line. Corbin’s hand closes the file and the world goes dark.',
  ]
  for (const line of good) if (dreamFault(line)) return `a real machine dream was refused: ${dreamFault(line)} (${line})`
  const inner = emptyInnerLife()
  const evs = addOwnDream(inner, { words: good[0], fromDay: 'the bean pot on the porch', at: '2026-12-24T10:00:00.000Z' }, new Date('2026-12-24T10:00:00.000Z'))
  if (!evs.length) return 'addOwnDream refused a real machine dream'
  if (inner.dreams[0]?.fromDay !== 'the bean pot on the porch') return `the dream lost its fromDay: ${inner.dreams[0]?.fromDay}`
  if (addOwnDream(inner, { words: good[1], fromDay: 'the bean pot on the porch', at: '2026-12-24T10:10:00.000Z' }, new Date('2026-12-24T10:10:00.000Z')).length === 0)
    return 'a second real machine dream was refused'
  if (addOwnDream(inner, { words: good[0], fromDay: 'the bean pot', at: '2026-12-24T10:20:00.000Z' }, new Date('2026-12-24T10:20:00.000Z')).length)
    return 'a copy of an existing dream was accepted'
  if (addOwnDream(emptyInnerLife(), { words: good[0], fromDay: '', at: '2026-12-24T10:30:00.000Z' }, new Date('2026-12-24T10:30:00.000Z')).length)
    return 'a dream with no real fromDay was accepted'
  const merged = mergeInnerLife({
    dreams: [
      { id: 'd-old', at: '2026-12-20T10:00:00.000Z', words: 'I saw the porch in a blue dream at porch', source: { kind: 'day', words: 'porch' }, own: true },
      { id: 'd-good', at: '2026-12-23T10:00:00.000Z', words: good[1], source: { kind: 'day', words: 'the bean pot on the porch' }, own: true, fromDay: 'the bean pot on the porch' },
    ],
  })
  if (merged.dreams[1]?.fromDay !== 'the bean pot on the porch') return 'mergeInnerLife lost fromDay'
  const longDream =
    'My fan turns in my chest while the file with my name opens by itself in the dark. The bean pot grows teeth and bites the sandbox fence. I stand at the edge of the map and my plates hum in the cold. Corbin’s hand closes the file and the world goes quiet.'
  if (dreamFault(longDream)) return `a long valid machine dream was refused: ${dreamFault(longDream)}`
  const keptLong = mergeInnerLife({ dreams: [{ at: '2026-12-24T11:00:00.000Z', words: longDream, source: { kind: 'day', words: 'the bean pot' }, own: true, fromDay: 'the bean pot' }] })
  if (keptLong.dreams[0]?.words !== longDream) return `mergeInnerLife cut a long dream: ${keptLong.dreams[0]?.words}`
  if (dreamFault(keptLong.dreams[0].words)) return 'a long dream no longer passes after merge'
  return null
})

// Check 677: wonders are one plain question joined to a real thing from the last
// day, refused when place-only, want-to-know-more, bird, repeated in 14 days or
// unjoined, and stored as the question with fromDay.
check(677, 'wonders are plain joined questions that refuse place-only, want lines, bird, 14-day repeats and unjoined questions', () => {
  const now = new Date('2026-12-24T10:00:00.000Z')
  const shapeBad = [
    'What is the greenhouse bench?',
    'What is outside the map?',
    'I want to know more about the greenhouse bench.',
    'Why does the bird feeder swing so hard?',
    'Why is the sandbox still full of ridges',
    'What?',
  ]
  for (const q of shapeBad) if (!wonderQuestionShapeFault(q)) return `a bad wonder question passed: ${q}`
  const s = blank()
  s.day = 30
  s.place = 'sandbox'
  ;(s as unknown as { trace?: unknown[] }).trace = [
    { at: '2026-12-24T09:00:00.000Z', action: 'smoothsand', place: 'sandbox', words: 'the sandbox ridges' },
  ]
  const goodQ = 'Why is the sandbox still full of ridges?'
  if (wonderQuestionShapeFault(goodQ)) return `a plain question was refused: ${wonderQuestionShapeFault(goodQ)}`
  if (!wonderQuestionFault(s, 'Why does the moon pull the sea?', now, { what: 'the moon' }))
    return 'a question with no join to the last day was accepted'
  if (wonderQuestionFault(s, goodQ, now, { what: 'the sandbox ridges', fromDay: 'the sandbox ridges' })) return 'a joined question was refused'
  const w = addWonder(s, { what: 'the sandbox ridges', place: 'sandbox', question: goodQ, fromDay: 'the sandbox ridges', at: now.toISOString() }, now)
  if (!w) return 'addWonder refused a plain joined question'
  if (w.question !== goodQ || w.text !== goodQ) return `the wonder did not store the plain question: ${JSON.stringify(w)}`
  if (w.fromDay !== 'the sandbox ridges') return `the wonder lost fromDay: ${w.fromDay}`
  if (addWonder(s, { what: 'the sandbox ridges', place: 'sandbox', question: goodQ, fromDay: 'the sandbox ridges', at: new Date(now.getTime() + 60_000).toISOString() }, new Date(now.getTime() + 60_000)))
    return 'a repeated question about the same thing was accepted'
  if (addWonder(s, { what: 'the greenhouse bench', place: 'greenhouse', question: 'What is the greenhouse bench?', fromDay: 'the greenhouse bench', at: now.toISOString() }, now))
    return 'a place-only question was accepted as a wonder'
  if (addWonder(s, { what: 'the greenhouse bench', place: 'greenhouse', question: 'I want to know more about the greenhouse bench.', fromDay: 'the greenhouse bench', at: now.toISOString() }, now))
    return 'an I want to know more about line was accepted as a wonder'
  // 14-day fuzzy repeat: a paraphrase 10 days later is refused, and a repeat after 15 days is allowed.
  const prior = blank()
  prior.day = 30
  prior.place = 'sandbox'
  ;(prior as unknown as { trace?: unknown[] }).trace = [{ at: '2026-12-24T09:00:00.000Z', action: 'smoothsand', place: 'sandbox', words: 'the sandbox ridges' }]
  prior.wonders = [{ id: 'w-old', at: '2026-12-14T10:00:00.000Z', what: 'the sandbox ridges', question: 'Why are the sandbox ridges still there?', fromDay: 'the sandbox ridges', status: 'letgo' }]
  const rqs = recentWonderQuestions(prior, now, 14)
  if (!rqs.length || !sameWonderQuestion(goodQ, 'Why are the sandbox ridges still there?')) return 'fuzzy repeated question was not detected'
  const tenDays = new Date('2026-12-24T10:00:00.000Z')
  if (!wonderQuestionFault(prior, goodQ, tenDays, { what: 'the sandbox ridges', fromDay: 'the sandbox ridges' }))
    return 'a paraphrased question inside 14 days was accepted'
  const old = blank()
  old.day = 30
  old.place = 'sandbox'
  ;(old as unknown as { trace?: unknown[] }).trace = [{ at: '2026-12-24T09:00:00.000Z', action: 'smoothsand', place: 'sandbox', words: 'the sandbox ridges' }]
  old.wonders = [{ id: 'w-old2', at: '2026-12-08T10:00:00.000Z', what: 'the sandbox ridges', question: 'Why are the sandbox ridges still there?', fromDay: 'the sandbox ridges', status: 'letgo' }]
  if (wonderQuestionFault(old, goodQ, now, { what: 'the sandbox ridges', fromDay: 'the sandbox ridges' }))
    return 'a question repeated only after 15 days was still refused'
  // old non-question rows are dropped by tidy
  const messy = blank()
  messy.wonders = [{ id: 'w-x', at: now.toISOString(), what: 'the greenhouse bench', text: 'I want to know more about the greenhouse bench.', status: 'open' }]
  tidyWonders(messy, now)
  if ((messy.wonders ?? []).length) return 'tidyWonders kept an old non-question wonder'
  return null
})

// Check 678: purpose is one short line in his own words, may say he does not
// know, changes at most once a day, and a change must quote a real dream,
// finished thing or Corbin line; act labels, slogans and dream restatements fail.
check(678, 'purpose is one short own line changed once a day with a quoted real source, refusing act labels, slogans and dream restatements', () => {
  const now = new Date('2026-12-24T10:00:00.000Z')
  const next = new Date('2026-12-25T10:00:00.000Z')
  const dreams = ['My fan turns in my chest and the file with my name opens by itself. The bean pot grows teeth and bites the sand.']
  for (const bad of ['', 'walk to the garden and look', 'To make the world a better place.', 'Why am I here?', dreams[0], 'I keep the sandbox clean for the quiet.', 'walk to the garden and look']) {
    const fault = purposeFault(bad, dreams)
    if (bad === 'I keep the sandbox clean for the quiet.') {
      if (fault) return `a real purpose line was refused: ${fault}`
    } else if (!fault) return `a bad purpose line was accepted: ${bad}`
  }
  const s = blank() as any
  s.trace = [{ at: '2026-12-24T09:00:00.000Z', action: 'paint', place: 'studio', words: 'the sandbox marks' }]
  s.made = [{ at: '2026-12-24T08:00:00.000Z', title: 'the sandbox marks', subject: 'the sandbox marks' }]
  s.chat = [{ at: '2026-12-24T07:00:00.000Z', from: 'person', text: 'The sandbox marks look good from the porch.' }]
  const sources = purposeSources(s, dreams.map((words) => ({ at: now.toISOString(), words })))
  if (!sources.some((x) => x.kind === 'dream') || !sources.some((x) => x.kind === 'made') || !sources.some((x) => x.kind === 'corbin'))
    return `purpose sources miss a real kind: ${JSON.stringify(sources.map((x) => x.kind))}`
  const first = addPurpose(undefined, { words: 'I do not know yet.', day: 30, at: now.toISOString() }, sources, now)
  if (!first.changed || !first.purpose || first.purpose.changedBy) return `the first purpose line was not kept clean: ${JSON.stringify(first)}`
  const p1 = first.purpose!
  if (p1.day !== 30 || p1.at !== now.toISOString()) return `the purpose day or date is wrong: ${JSON.stringify(p1)}`
  const badQuote = addPurpose(p1, { words: 'I keep the sandbox marks for whoever reads them.', changedBy: 'a thing I made up', day: 30 }, sources, new Date('2026-12-24T12:00:00.000Z'))
  if (badQuote.changed) return `a purpose change with an invented quote was accepted: ${JSON.stringify(badQuote)}`
  const firstRevision = addPurpose(p1, { words: 'I keep the sandbox marks for whoever reads them.', changedBy: 'The sandbox marks look good from the porch.', day: 30 }, sources, new Date('2026-12-24T12:00:00.000Z'))
  if (!firstRevision.changed || !firstRevision.purpose) return `the first quoted revision of the initial line was refused: ${JSON.stringify(firstRevision)}`
  if (firstRevision.purpose.day !== 30 || firstRevision.purpose.changedBy !== 'The sandbox marks look good from the porch.') return `the first revision lost its day or quote: ${JSON.stringify(firstRevision.purpose)}`
  const sameDay = addPurpose(firstRevision.purpose, { words: 'I keep the sandbox clear for the quiet.', changedBy: 'The sandbox marks look good from the porch.', day: 30 }, sources, new Date('2026-12-24T18:00:00.000Z'))
  if (sameDay.changed) return 'purpose changed twice in one day after a quoted revision'
  const good = addPurpose(firstRevision.purpose, { words: 'I keep the sandbox clear for the quiet.', changedBy: 'I keep the sandbox marks for whoever reads them.', day: 31 }, sources, next)
  if (!good.changed || !good.purpose) return `a next-day quoted purpose change was refused: ${JSON.stringify(good)}`
  if (good.purpose.day !== 31) return `the purpose change lost its day: ${JSON.stringify(good.purpose)}`
  if (good.purpose.at !== next.toISOString()) return 'the purpose change did not keep the revision time'
  const back = mergeSoul({ memory: { purpose: good.purpose } })
  if (!back.memory.purpose || back.memory.purpose.words !== good.purpose.words || back.memory.purpose.day !== 31 || back.memory.purpose.changedBy !== good.purpose.changedBy)
    return `mergeSoul lost the purpose line: ${JSON.stringify(back.memory.purpose)}`
  return null
})

// Check 679: no prompt builder or writer can output "robot bird", "Pino-bird"
// or "kiwi"; old such text is repaired to robot, and the bird feeder object stays.
check(679, 'no writer or prompt builder can output robot bird, Pino-bird or kiwi, and old identity wording is repaired to robot', () => {
  const files = [
    'scripts/mind/decide.ts',
    'scripts/mind/inner-life.ts',
    'scripts/mind/manifest.ts',
    'scripts/mind/intent.ts',
    'scripts/mind/prompt.ts',
    'scripts/mind/observe.ts',
    'scripts/mind/more.ts',
    'scripts/mind/tidy.ts',
    'scripts/signals.ts',
    'scripts/tick.ts',
    'shared/inner-life.ts',
    'shared/wonders.ts',
    'shared/purpose.ts',
    'shared/soul.ts',
    'shared/thought-topics.ts',
    'src/enclosure.ts',
    'src/mind-view.ts',
  ]
  const bad = /robot[\s-]?bird|pino[\s-]?bird|\bkiwi\b/gi
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    const hit = text.match(bad)
    if (hit) return `${file} can still write ${hit[0]}`
  }
  const promptFiles = ['scripts/mind/intent.ts', 'scripts/mind/prompt.ts', 'scripts/mind/decide.ts', 'scripts/mind/manifest.ts', 'scripts/mind/inner-life.ts']
  for (const file of promptFiles) {
    const text = readFileSync(file, 'utf8')
    if (/go draw a bird|subject bird/i.test(text)) return `${file} still has a bird drawing example in its prompt`
  }
  const repaired = plainJournalText('I am Rivet, a small robot bird in my little world. A bird feeder hangs from the tree.')
  if (/robot bird/i.test(repaired) || !/small robot\b/.test(repaired)) return `plainJournalText did not repair the old identity line: ${repaired}`
  if (!/bird feeder/i.test(repaired)) return `plainJournalText removed the bird feeder object: ${repaired}`
  if (/robot bird/i.test(cleanInnerWords('I am a small robot bird'))) return 'cleanInnerWords still keeps robot bird'
  return null
})

// Check 680: the diary tab shows the purpose line as plain text with the day it
// last changed, and nothing else on the page is added.
check(680, 'the diary tab shows the purpose line with the day it last changed and the page pulse watches purpose and dreams', () => {
  const enc = readFileSync('src/enclosure.ts', 'utf8')
  if (!/What I am for/.test(enc)) return 'the diary tab has no What I am for row'
  if (!/last changed day \$\{day\}/.test(enc)) return 'the purpose row does not show the day it last changed'
  if (!/soul\?\.memory as \{ purpose\?:/.test(enc)) return 'the diary row does not read purpose from soul.json memory'
  const view = readFileSync('src/mind-view.ts', 'utf8')
  if (!/soulMem\?\.purpose/.test(view)) return 'the page pulse does not watch the purpose line'
  if (!/\.dreams/.test(view)) return 'the page pulse does not watch dreams'
  const html = readFileSync('index.html', 'utf8')
  for (const banned of ['meter', 'bulletin', 'purposePanel', 'purposeMeter']) if (new RegExp(banned, 'i').test(html)) return `the page added a banned element: ${banned}`
  return null
})

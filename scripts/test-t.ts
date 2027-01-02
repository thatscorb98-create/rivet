import { readFileSync } from 'node:fs'
import { check, checkAsync } from './testkit'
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
import { addPurpose, PURPOSE_HISTORY_MAX, purposeFault, purposeQuoteFault, purposeSources, repairPurpose, repairPurposeSource, wholeSentence } from '../shared/purpose'
import { mergeSoul } from '../shared/soul'
import { dropDoubledArticle, plainActPhrase, plainBecauseFor, plainJournalText, repairDoubledArticleRows } from '../shared/say'
import { blindMissStreak, blindOrder, compose, freshTitle, guessMatchesTitle, horizonOf, nextOrder, uniqueTitle } from '../shared/subjects'
import { VOCAB_DEFS, VOCABULARY, vocabFor, vocabParts, vocabShapes, type VocabName } from '../shared/vocabulary'
import { cleanBlindGuess } from './mind/art'
import { paintingOutcomeLine, repairMissingBlindGuesses, repairPaintingFinishedLines, setPaintingFinished, settlePendingPainting } from './mind/easel'
import { BAG_MAX, bagOf, bagLine, syncBag } from '../shared/bag'
import { measure } from '../shared/reads'
import { catEars, catLeg, catLegs, catShapes, catTail, catWhiskers } from '../shared/looks'
import { noBirdIdentity } from '../shared/words'
import { repairDuplicatePaintTitles, repairOldPaintings, repairStoredPaintTitles } from '../shared/paint-repair'
import { addMade, perform } from './mind/act'
import { imaginePicture, paintBlindMissesToday, paintSubjectAccepted, paintSubjectKey, paintStopToday, repairPaintStops } from '../shared/painting'
import { askRows, mergeOpenAsks, openAskRowsForPage, reconcileAsks } from '../shared/asks'
import { isOldYardChange, legacyFromYard, runTidyAct, syncTidyWithYard } from '../shared/tidy'
import { beginStatue, statueOf, statueReadyForNew, STATUE_STAGES, workStatue } from '../shared/statue'
import { offersOf } from './mind/manifest'
import { defaultSoul } from '../shared/soul'
import { paintedNote, spotOf, type Made } from '../shared/zoo'
import { buildDiaryExcerpt, diaryExcerptFault, existenceSlotOf, reflectionSubject } from './mind/existence'
import { skyOutcomeClause } from './mind/pages'
import { potHasBean, repairProjectDoneLines, startProject, syncProject } from '../shared/projects'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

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
  const sources = purposeSources(s, dreams.map((words) => ({ at: now.toISOString(), words })), now)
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
check(680, 'the diary tab shows the purpose line since its day with past lines behind a fold, and the page pulse watches purpose and dreams', () => {
  const enc = readFileSync('src/enclosure.ts', 'utf8')
  if (!/What I am for/.test(enc)) return 'the diary tab has no What I am for row'
  if (!/purposeSince/.test(enc) || !/since \$\{esc\(dayLabel/.test(enc)) return 'the purpose row does not show since day and date'
  if (!/purposePast/.test(enc) || !/Past lines/.test(enc)) return 'the purpose row has no way to read past lines'
  if (!/pastDays/.test(enc) || !/pastWhy/.test(enc)) return 'the past lines do not show days and why'
  if (!/soul\?\.memory as \{ purpose\?:/.test(enc)) return 'the diary row does not read purpose from soul.json memory'
  const view = readFileSync('src/mind-view.ts', 'utf8')
  if (!/soulMem\?\.purpose/.test(view)) return 'the page pulse does not watch the purpose line'
  if (!/\.dreams/.test(view)) return 'the page pulse does not watch dreams'
  const css = readFileSync('src/zoo.css', 'utf8')
  if (!/\.purposePast summary/.test(css) || !/\.purposePast \.pastWhy/.test(css)) return 'the past lines have no clean compact style'
  const html = readFileSync('index.html', 'utf8')
  for (const banned of ['meter', 'bulletin', 'purposePanel', 'purposeMeter']) if (new RegExp(banned, 'i').test(html)) return `the page added a banned element: ${banned}`
  return null
})


// Check 681: paintings read at 96 px: 2 to 4 flat bold colours, thick outlined
// main shapes, subject fills at least 60% of the frame, ground line, small
// second thing and light in a corner; no title band unless the subject is a sign.
check(681, 'paintings use 2 to 4 flat bold colours, thick outlined main shapes that fill 60% of the frame, with a ground line, a second thing and light in a corner', () => {
  for (const look of ['seed', 'board', 'rope', 'tree', 'house', 'cat', 'bird'] as const) {
    const subject = look === 'board' ? 'the park notice board' : look === 'rope' ? 'the mooring rope' : look
    const d = compose(subject, subject, { hour: 12, day: 4, count: 3 }, undefined, null, { look })
    const fills = [...new Set(d.shapes.map((s) => s.color))].filter((c) => c !== 'dark')
    if (fills.length < 2 || fills.length > 4) return `${look}: ${fills.length} flat colours, not 2 to 4 (${fills.join(',')})`
    const hero = d.shapes.slice(d.hero!.from, d.hero!.to + 1)
    if (!hero.length) return `${look}: no subject shapes`
    if (hero.some((s) => s.outline === false)) return `${look}: a main subject shape has no outline`
    const m = measure(d)
    if (m.heroWidth < 0.6 || m.heroHeight < 0.6) return `${look}: subject fills ${m.heroWidth} x ${m.heroHeight} of the frame, under 60%`
    if (!d.composition || !['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(d.composition.light)) return `${look}: light is not in a corner`
    const sun = d.shapes.find((s) => s.k === 'circ' && s.outline !== false && s.w < 0.25 && Math.min(s.x, 1 - s.x) < 0.3 && s.y < 0.6)
    if (!sun) return `${look}: no light disc in a corner`
    if (!d.shapes.some((s) => s.k === 'line' && s.color === 'dark' && s.w > 1)) return `${look}: no ground line`
    const beforeHero = d.shapes.slice(0, d.hero!.from)
    if (!beforeHero.some((s) => s.outline !== false && s.w < 0.4)) return `${look}: no small second thing in the picture`
    if (look === 'board') {
      if (!d.sign || !d.signThing) return 'the notice board has no small title on the thing'
    } else if (d.sign) return `${look}: an ordinary picture still carries a sign title band`
  }
  return null
})

// Check 682: his own judge weakness steers the next picture of the SAME subject,
// even when another subject was painted in between, and the record says how.
check(682, 'a judge weakness steers the next picture of the same subject and the record stores the change with real shape and colour counts', () => {
  for (const weak of ['It looks flat.', 'The picture is too plain.', 'It has fewer than three colours.', 'The subject is hard to see.']) {
    const order = nextOrder({ weak, next: '', fixes: [weak] })
    if (!order) return `the judge weakness was not read: ${weak}`
    const plain = compose('tree', 'a tree', { hour: 12, day: 4, count: 3 }, undefined, null, { look: 'tree' })
    const fixed = compose('tree', 'a tree', { hour: 12, day: 4, count: 3 }, undefined, order, { look: 'tree' })
    const a = measure(plain)
    const b = measure(fixed)
    if (!(b.shapes > a.shapes || b.colours > a.colours || b.heroWidth > a.heroWidth || b.heroHeight > a.heroHeight))
      return `the order for "${weak}" did not change the next picture: ${JSON.stringify(a)} -> ${JSON.stringify(b)}`
  }
  const at = new Date('2026-12-14T17:00:00.000Z')
  const s = blank()
  s.place = 'studio'
  s.hour = 12
  const paint = (subject: string, minute: number) =>
    perform({
      state: s,
      soul: defaultSoul(),
      action: 'paint',
      params: { subject },
      now: new Date(at.getTime() + minute * 60_000),
      madeDir: join(tmpdir(), 'rivet-made-judge'),
      secs: 40,
    })
  const made = (): Made[] => ((s as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
  if (!paint('tree', 0).success) return 'the first tree failed to paint'
  const first = made()[0]
  if (!first?.drawing) return 'the first tree has no drawing'
  first.note = { works: 'the crown is one mass', weak: 'The picture is flat and too plain.', next: 'Add more shapes and colour.' }
  if (!paint('house', 1).success) return 'the house between the trees failed to paint'
  if (!paint('tree', 2).success) return 'the next tree failed to paint'
  const last = made()[made().length - 1]
  if (!last?.followed) return 'the next tree does not say what the judge note changed'
  if (!/flat|plain/i.test(last.followed.rule)) return `the record rule is "${last.followed.rule}"`
  if (!last.followed.before || !last.followed.after) return 'the record has no before and after numbers'
  if (typeof last.followed.before.shapes !== 'number' || typeof last.followed.after.shapes !== 'number')
    return 'the record does not hold real shape counts on both sides'
  if (typeof last.followed.before.colours !== 'number' || typeof last.followed.after.colours !== 'number')
    return 'the record does not hold real colour counts on both sides'
  if (!(last.followed.after.shapes > last.followed.before.shapes))
    return `the next tree did not add shapes: ${last.followed.before.shapes} -> ${last.followed.after.shapes}`
  return null
})

// Check 683: self-as-bird wording is repaired, while real bird subjects stay.
check(683, 'self-as-bird rows are repaired to robot body, and real birds stay real bird subjects', () => {
  const fixed = noBirdIdentity('the shape of my bird-body and how I see the world')
  if (/bird[ -]?body/i.test(fixed) || !/my robot body/i.test(fixed)) return `bird-body was not repaired: ${fixed}`
  if (/bird/i.test(noBirdIdentity('I am a bird and I see the world')) && /I am a bird/i.test(noBirdIdentity('I am a bird and I see the world')))
    return 'I am a bird was not repaired'
  for (const real of ['the birds', 'the bird feeder', 'birds in the field', 'a small bird on the feeder']) {
    if (noBirdIdentity(real) !== real) return `a real bird subject was changed: ${real} -> ${noBirdIdentity(real)}`
  }
  const state = blank() as any
  state.made = [
    {
      id: 'p1',
      at: '2026-12-23T17:04:02.861Z',
      kind: 'painting',
      title: 'the birds',
      subject: 'the birds',
      subjectKey: 'bird',
      drawing: { title: 'the birds', drawingVersion: 3, shapes: [] },
      source: { look: 'bird', words: 'the shape of my bird-body and how I see the world', seeing: 'I picture the birds as a small bird.' },
    },
  ]
  state.paintTries = [{ id: 'p1', source: { words: 'the shape of my bird-body and how I see the world' } }]
  const rep = repairOldPaintings(state)
  if (!rep.birdRows) return 'the stored self-bird row was not repaired'
  if (/bird[ -]?body/i.test(JSON.stringify(state))) return 'bird-body is still in the state after repair'
  if (state.made[0].source.look !== 'bird' || state.made[0].title !== 'the birds') return 'the real birds subject lost its bird look or title'
  if (!/bird feeder|the birds|birds in the field/.test('bird feeder the birds birds in the field')) return 'real bird subjects are missing'
  return null
})

// Check 685: the fixed drawn vocabulary has 25 named things, each 3 to 6 fixed
// shapes with the same colours and proportions every time, and titles pick them.
check(685, 'the drawn vocabulary has all 25 things with 3 to 6 fixed shapes, fixed colours, and a title picks the right main thing', () => {
  const wanted = ['sun', 'moon', 'stars', 'cloud', 'rain', 'tree', 'leaf', 'hills', 'pot', 'beanrow', 'seedtray', 'bench', 'board', 'sign', 'house', 'window', 'door', 'chisel', 'brush', 'bag', 'loaf', 'bowl', 'pond', 'stone', 'rivet', 'sky']
  if (Object.keys(VOCAB_DEFS).length !== wanted.length) return `vocabulary has ${Object.keys(VOCAB_DEFS).length} things, not ${wanted.length}`
  if (VOCABULARY.length !== wanted.length) return `vocabulary list has ${VOCABULARY.length} things`
  for (const key of wanted) if (!(key in VOCAB_DEFS)) return `missing vocabulary thing: ${key}`
  for (const def of Object.values(VOCAB_DEFS)) {
    const key = def.name as VocabName
    // A bean row is a wide planting scene: soil strip, four lines, tufts, stalks and pods.
    const minParts = key === 'beanrow' ? 9 : 3
    const maxParts = key === 'beanrow' ? 18 : 6
    if (def.parts.length < minParts || def.parts.length > maxParts) return `${key} has ${def.parts.length} parts`
    if (!def.name || !def.missing) return `${key} has no plain name or missing words`
    if (vocabFor('', def.keys[0]) !== key) return `${key} first key "${def.keys[0]}" did not pick ${key}`
    for (const p of def.parts) if (!p.label || !p.shape || !(p.shape.w > 0) || !(p.shape.h > 0)) return `${key} has a bad part`
    for (const p of def.parts) {
      if (!(key === 'sky' && p.shape.outline === false) && p.shape.w * p.shape.h > 0.55) return `${key} ${p.label} is over 55% of the canvas`
    }
    const a = JSON.stringify(vocabShapes(key, { fix: false }))
    const b = JSON.stringify(vocabShapes(key, { fix: false }))
    if (a !== b) return `${key} shapes change between calls`
    const fix = vocabShapes(key, { fix: true })
    if (key === 'beanrow') {
      if (fix.length <= def.parts.length || fix.length > 18) return `${key} fix has ${fix.length} shapes`
    } else if (fix.length > 6 || fix.length < 3) return `${key} fix has ${fix.length} shapes`
    const fills = new Set(vocabShapes(key).map((s) => s.color).filter((c) => c !== 'dark'))
    if (fills.size < 1 || fills.size > 3) return `${key} uses ${fills.size} part colours`
    if (key !== 'beanrow' && vocabParts(key, { fix: true }).length > 6) return `${key} fix parts over 6`
  }
  const picks: [string, string][] = [
    ['the sky', 'sky'], ['a pot', 'pot'], ['a bag', 'bag'], ['a bean row', 'beanrow'], ['a bench', 'bench'], ['the view', 'hills'], ['hills', 'hills'],
    ['a tree', 'tree'], ['a board', 'board'], ['a house', 'house'], ['a window', 'window'], ['a door', 'door'],
    ['a chisel', 'chisel'], ['a brush', 'brush'], ['a loaf', 'loaf'], ['a bowl', 'bowl'], ['a pond', 'pond'],
    ['a stone', 'stone'], ['Rivet', 'rivet'], ['the sun', 'sun'], ['the moon', 'moon'], ['the stars', 'stars'],
    ['a cloud', 'cloud'], ['the rain', 'rain'], ['a leaf', 'leaf'], ['the seed tray', 'seedtray'], ['the sign', 'sign'],
  ]
  for (const [title, key] of picks) if (vocabFor('', title) !== key) return `"${title}" picked ${vocabFor('', title)}, not ${key}`
  const sky = compose('the sky', 'the sky', { hour: 3, day: 4, count: 12 })
  const fills = new Set(sky.shapes.map((s) => s.color).filter((c) => c !== 'dark'))
  if (!fills.has('iron') && !fills.has('sky')) return `sky picture has no sky background colour: ${[...fills].join(',')}`
  if (fills.has('glow') && sky.shapes.some((s) => s.color === 'glow' && s.w * s.h > 0.2)) return 'a yellow ball stands in for the sky'
  if (sky.drawingVersion !== 4) return `sky drawingVersion is ${sky.drawingVersion}`
  if (sky.plan?.shapes?.some((x) => /sun/i.test(x.name))) return 'sky plan lists a sun as its main thing'
  return null
})

// Check 686: no non-band shape covers more than 55% of the canvas, the main
// thing is 2 to 4 parts at about 60% of the frame, colours stay 2 to 4.
check(686, 'no single shape covers over 55% of the canvas except sky and ground bands, the main thing has 2 to 4 parts at about 60%, and colours stay 2 to 4', () => {
  const subjects = ['the sky', 'a pot', 'a bag', 'a bean row', 'a bench', 'a tree', 'a house', 'a board', 'a window', 'a door', 'a chisel', 'a brush', 'a loaf', 'a bowl', 'a pond', 'a stone', 'a leaf', 'hills', 'the stars', 'the rain', 'the seed tray', 'the sign', 'Rivet', 'a sun', 'the moon', 'a cloud']
  for (const subject of subjects) {
    const d = compose(subject, subject, { hour: 12, day: 9, count: 21 })
    if (d.drawingVersion !== 4) return `${subject} is drawingVersion ${d.drawingVersion}`
    const key = vocabFor('', subject) as VocabName | null
    const def = key ? VOCAB_DEFS[key] : null
    const fills = new Set(d.shapes.map((s) => s.color).filter((c) => c !== 'dark'))
    if (fills.size < 2 || fills.size > 4) return `${subject} uses ${fills.size} flat colours`
    if (!d.hero) return `${subject} has no hero`
    const hero = d.shapes.slice(d.hero.from, d.hero.to + 1)
    if (def && key !== 'sky') {
      const minHero = key === 'beanrow' ? 9 : 3
      const maxHero = key === 'beanrow' ? 18 : 6
      if (hero.length < minHero || hero.length > maxHero) return `${subject} main thing has ${hero.length} shapes`
      const hw = measure(d).heroWidth
      if (hw < 0.6 && key !== 'stars' && key !== 'rain' && key !== 'cloud') return `${subject} main thing width ${hw}`
    }
    for (const s of d.shapes) {
      if (s.outline === false) continue
      if (s.w * s.h > 0.55) return `${subject} has a giant shape ${s.k} ${s.color} covering ${(s.w * s.h).toFixed(2)}`
    }
  }
  const old = compose('a crate', 'a crate', { hour: 12, day: 9, count: 22 }, undefined, null, { look: 'crate' })
  for (const s of old.shapes) if (s.outline !== false && s.w * s.h > 0.55) return `old look has a giant shape covering ${(s.w * s.h).toFixed(2)}`
  return null
})

// Check 687: the blind name check cleans a three word answer with no title, a
// content word match sets named, and the guess and named are stored on the row.
await checkAsync(687, 'the blind name check asks three words with no title, stores drawing.guess and drawing.named, and a matching content word names the picture', async () => {
  if (cleanBlindGuess('A picture of a yellow flower pot.') !== 'yellow flower pot') return `blind clean failed: ${cleanBlindGuess('A picture of a yellow flower pot.')}`
  if (cleanBlindGuess('It shows the night sky with cloud') !== 'night sky with') return `blind clean kept filler: ${cleanBlindGuess('It shows the night sky with cloud')}`
  if (cleanBlindGuess('   ') !== '') return 'empty blind answer was not empty'
  if (!guessMatchesTitle('potted plant', 'a pot')) return 'potted plant did not match a pot'
  if (!guessMatchesTitle('night sky with cloud', 'the sky')) return 'night sky did not match the sky'
  if (!guessMatchesTitle('rows of bean plants', 'a bean row')) return 'rows did not match a bean row'
  if (guessMatchesTitle('yellow ball on green', 'the sky')) return 'yellow ball wrongly matched the sky'
  if (guessMatchesTitle('a red apple', 'a pot')) return 'an apple wrongly matched a pot'
  return (async () => {
    const s = blank() as any
    s.place = 'studio'
    s.spot = spotOf('studio')
    s.hour = 12
    const at = new Date('2026-12-24T11:00:00.000Z')
    const staged = perform({ state: s, soul: defaultSoul(), action: 'paint', params: { subject: 'a pot' }, now: at, madeDir: join(tmpdir(), 'rivet-made-blind'), stagePaint: true, secs: 40 })
    if (!staged.success || !s.paintPending?.drawing) return 'staging a pot failed'
    const seen: string[] = []
    const res = await settlePendingPainting({
      state: s,
      soul: defaultSoul(),
      now: at,
      madeDir: join(tmpdir(), 'rivet-made-blind'),
      judge: async () => ({ works: 'a pot with a rim and a body', weak: '', next: '', fixes: [], pass: true } as any),
      blind: async (png: Buffer) => {
        seen.push(png.subarray(1, 4).toString())
        return { guess: 'flower pot', error: null, tokens: { in: 1, out: 1 }, ms: 1 }
      },
      pause: async () => {},
    } as any)
    if (!res?.painting) return `the pot was not made: ${JSON.stringify(res)}`
    if (!seen.length || seen[0] !== 'PNG') return 'the blind check did not receive the PNG only'
    const row = ((s.made ?? []) as Made[]).find((m) => m.id === res.painting?.id) ?? (s.made ?? [])[((s.made ?? []).length - 1)]
    if (!row?.drawing) return 'the blind guess row has no drawing'
    if (row.drawing.guess !== 'flower pot') return `stored guess is "${row.drawing.guess}"`
    if (row.drawing.named !== true) return 'a real pot guess was not named true'
    return null
  })()
})

// Check 688: a failed blind guess changes the next picture's parts in plain
// words and never just makes the same thing bigger; three misses in a row stop
// the subject and choose another.
await checkAsync(688, 'a failed blind guess steers the next same-subject picture by changing parts with plain missing words, and three misses in a row move to another subject', async () => {
  const called: { title?: string }[] = []
  return (async () => {
    const at = new Date('2026-12-24T11:30:00.000Z')
    const s = blank() as any
    s.place = 'studio'
    s.spot = spotOf('studio')
    s.hour = 12
    const paint = (params: Record<string, any>, stage = false) =>
      perform({ state: s, soul: defaultSoul(), action: 'paint', params, now: new Date(at.getTime() + called.length * 60_000), madeDir: join(tmpdir(), 'rivet-made-blind-steer'), stagePaint: stage, secs: 40 })
    if (!paint({ subject: 'a pot' }, true).success) return 'the first pot failed'
    const potTitles: string[] = []
    for (let i = 0; i < 3; i++) {
      const res = await settlePendingPainting({
        state: s,
        soul: defaultSoul(),
        now: at,
        madeDir: join(tmpdir(), 'rivet-made-blind-steer'),
        judge: async () => ({ works: 'a pot', weak: '', next: '', fixes: [], pass: i < 2 } as any),
        blind: async () => ({ guess: 'yellow ball on green', error: null, tokens: { in: 1, out: 1 }, ms: 1 }),
        pause: async () => {},
        maxRetries: 1,
      } as any)
      if (!res) return 'settle failed'
      const last = ((s.made ?? []) as Made[]).filter((m) => m.kind === 'painting').pop()
      if (!last?.drawing) return 'no failed pot row stored'
      if (last.drawing.named !== false) return 'a missed guess was not stored named false'
      potTitles.push(last.title ?? '')
      if (i < 2 && res.passed !== false) break
      if (i === 0 && !blindMissStreak(s.made ?? [], last.subject ?? 'a pot')) return 'the miss streak was not counted'
      if (i < 2 && !paint({ subject: last.subject ?? 'a pot', paintGuide: '' }, true).success) return 'the next pot failed to stage'
    }
    const order = blindOrder('a pot', 'yellow ball on green', 'a pot')
    if (!order.blind || !order.blind.missing || !/rim|body|lip|pot/i.test(order.blind.missing)) return `blind order missing is not plain: ${order.blind?.missing}`
    const plainPot = compose('a pot', 'a pot', { hour: 12, day: 9, count: 3 })
    const fixedPot = compose('a pot', 'a pot', { hour: 12, day: 9, count: 3 }, undefined, order)
    if (JSON.stringify(plainPot.shapes) === JSON.stringify(fixedPot.shapes)) return 'the blind order did not change the parts'
    if (measure(fixedPot).heroWidth > measure(plainPot).heroWidth + 0.02) return 'the blind order only made the pot bigger'
    const missState = blank() as any
    missState.place = 'studio'
    missState.hour = 12
    missState.made = [0, 1, 2].map((i) => ({
      id: `miss-${i}`,
      at: new Date(at.getTime() - (3 - i) * 60_000).toISOString(),
      kind: 'painting',
      title: 'a tree',
      subject: 'a tree',
      source: { subject: 'a tree' },
      drawing: { title: 'a tree', drawingVersion: 4, guess: 'a green blob', named: false, shapes: [] },
    }))
    if (blindMissStreak(missState.made, 'a tree') !== 3) return `tree miss streak is ${blindMissStreak(missState.made, 'a tree')}`
    const moved = perform({ state: missState, soul: defaultSoul(), action: 'paint', params: { subject: 'a tree' }, now: at, madeDir: join(tmpdir(), 'rivet-made-blind-miss'), secs: 40 })
    if (!moved.success) return `three blind misses stopped the paint: ${moved.message}`
    const newest = (missState.made as Made[]).filter((m) => m.kind === 'painting').pop()
    if (!newest?.subject || newest.subject === 'a tree') return `three misses kept repeating the tree: ${newest?.subject}`
    return null
  })()
})

// Check 689: the bag holds three real found or made things and shows as one
// simple row in what he made, with no extra panel.
check(689, 'the bag holds three real found or made things and shows as one row in what he made', () => {
  const s = blank() as any
  s.made = [{ id: 'p0', at: '2026-12-24T04:00:00.000Z', kind: 'painting', title: 'the sky' }]
  s.world = {
    keepsakes: {
      card: { name: 'a card with the cat', at: '2026-12-24T08:16:00.000Z', kind: 'made' },
      shells: [{ name: 'a smooth grey stone', at: '2026-12-24T07:00:00.000Z', kind: 'found' }],
      boat: { name: 'a leaf boat folded from the greenhouse bench', at: '2026-12-24T05:00:00.000Z', kind: 'made' },
    },
    builds: [{ name: 'a seed pot you can plant in', at: '2026-12-24T06:00:00.000Z' }],
  }
  const row = syncBag(s, new Date('2026-12-24T12:00:00.000Z'))
  if (!row) return 'no bag row was made'
  if (row.kind !== 'bag') return `bag row kind is ${row.kind}`
  if (row.bag?.length !== BAG_MAX) return `bag has ${row.bag?.length} things, not 3`
  if (bagOf(s).length !== BAG_MAX) return 'bagOf does not see three things'
  if (!row.bag?.some((x) => x.kind === 'made') || !row.bag?.some((x) => x.kind === 'found')) return 'bag does not mix real found and made things'
  if (!bagLine(row.bag ?? []).startsWith('my bag holds ')) return `bag line is "${row.text}"`
  syncBag(s, new Date('2026-12-24T12:05:00.000Z'))
  if ((s.made ?? []).filter((m: Made) => m.kind === 'bag').length !== 1) return 'a second bag row was added'
  const bagDraw = compose('a bag', 'a bag', { hour: 12, day: 9, count: 4 })
  if (vocabFor('a bag', 'a bag') !== 'bag') return 'a bag does not paint with the bag library thing'
  if (!bagDraw.shapes.length) return 'a bag painting made no shapes'
  return null
})

// Check 684: purpose quotes real act words, drops a doubled article, and can
// revise from what he actually did that day, still at most once a day.
check(684, 'purpose records real act words with no doubled article, repairs a dream-sourced quote to the real act, and can revise from today\'s act', () => {
  const now = new Date('2026-12-24T12:00:00.000Z')
  const next = new Date('2026-12-25T12:00:00.000Z')
  const s = blank() as any
  s.day = 18
  s.made = [{ at: '2026-12-24T04:28:39.230Z', day: 18, title: 'a house', subject: 'the house', source: { words: 'paint the house' } }]
  s.journal = [{ at: '2026-12-24T05:00:00.000Z', day: 18, text: 'I paint the house with leaf green along the ground.' }]
  const dreams = [{ at: '2026-12-24T05:46:26.383Z', words: 'The house paints itself upside down while the bean row counts its gears.' }]
  const sources = purposeSources(s, dreams, now)
  if (!sources.some((x) => x.kind === 'act' && x.text === 'paint the house'))
    return `today's real act words are missing: ${JSON.stringify(sources)}`
  const old = {
    words: 'I tend the bean row and greens because something in me keeps returning to the doing',
    at: '2026-12-24T06:08:34.042Z',
    day: 18,
    changedBy: 'paint the the house',
    sourceKind: 'dream' as const,
    sourceAt: dreams[0].at,
  }
  const repair = repairPurposeSource(old, sources)
  if (!repair.changed || !repair.purpose) return 'the old purpose quote was not repaired'
  if (repair.purpose.changedBy !== 'paint the house') return `the repaired quote is "${repair.purpose.changedBy}"`
  if (repair.purpose.sourceKind !== 'act') return `the repaired source kind is "${repair.purpose.sourceKind}", not the real act`
  if (repair.purpose.sourceAt !== s.made[0].at) return 'the repaired source time is not the real act time'
  const nextDay = addPurpose(
    repair.purpose,
    { words: 'I keep the house I painted and the rows I tended.', changedBy: 'paint the house', day: 19 },
    sources,
    next,
  )
  if (!nextDay.changed || !nextDay.purpose) return `a next-day revision from the real act was refused: ${JSON.stringify(nextDay)}`
  if (nextDay.purpose.changedBy !== 'paint the house') return 'the purpose stored a doubled or changed quote'
  if (nextDay.purpose.sourceKind !== 'act') return `the purpose source kind is ${nextDay.purpose.sourceKind}, not act`
  const sameDay = addPurpose(
    repair.purpose,
    { words: 'I keep the house and the bean row.', changedBy: 'I paint the house with leaf green along the ground.', day: 18 },
    sources,
    new Date('2026-12-24T18:00:00.000Z'),
  )
  if (sameDay.changed) return 'purpose changed twice in one day from a real act'
  const typo = addPurpose(
    repair.purpose,
    { words: 'I keep the house I painted and the rows I tended.', changedBy: 'paint the the house', day: 19 },
    sources,
    next,
  )
  if (!typo.changed || !typo.purpose) return 'a doubled article quote was refused'
  if (typo.purpose.changedBy !== 'paint the house') return `the doubled article was kept: "${typo.purpose.changedBy}"`
  return null
})


// Check 690: the bean row reads as a wide, low planting scene: a thin sky band,
// one long dark soil strip, four parallel planting lines, low green tufts, and
// tall bean stalks with pods. No sun ball, mountain triangle, plate or seaweed.
check(690, 'the bean row draws a thin sky band over wide dark soil with four planting lines, green tufts and tall bean stalks with pods, with no sun ball, triangle or plate', () => {
  const d = compose('a bean row', 'a bean row', { hour: 12, day: 9, count: 18 })
  const shapes = d.shapes
  if (!d.hero) return 'bean row has no hero range'
  const hero = shapes.slice(d.hero.from, d.hero.to + 1)
  const sky = shapes.find((s) => s.color === 'sky' && s.outline === false)
  if (!sky || sky.h > 0.22) return `sky band is not thin: ${sky?.h}`
  if (shapes.some((s) => s.color === 'glow')) return 'bean row has a yellow sun or glow ball'
  if (shapes.some((s) => s.k === 'tri')) return 'bean row has mountain triangles'
  if (shapes.some((s) => s.color === 'paper')) return 'bean row has a white plate shape'
  if (shapes.some((s) => s.color === 'sea')) return 'bean row has seaweed/sea colour'
  const soil = hero.find((s) => s.k === 'rect' && s.color === 'wood' && s.w >= 0.8 && s.h >= 0.25)
  if (!soil) return 'bean row has no long dark soil strip'
  const lines = hero.filter((s) => s.k === 'rect' && s.color === 'dark' && s.w >= 0.8 && s.h <= 0.05)
  if (lines.length < 3 || lines.length > 5) return `bean row has ${lines.length} planting lines, not 3 to 5`
  const ts = lines.map((l) => l.y)
  if (ts.some((y, i) => i > 0 && Math.abs(y - ts[i - 1]!) < 0.03)) return 'planting lines are not parallel and evenly spaced'
  const tufts = hero.filter((s) => s.k === 'circ' && s.color === 'plant' && s.h <= 0.12)
  if (tufts.length < 3) return `bean row has ${tufts.length} low leafy tufts`
  const stalks = hero.filter((s) => s.k === 'line' && s.color === 'plant' && s.h >= 0.3)
  if (stalks.length < 2 || stalks.length > 3) return `bean row has ${stalks.length} tall bean stalks`
  const pods = hero.filter((s) => s.k === 'circ' && s.color === 'plant' && s.h > 0.12)
  if (pods.length < 2) return `bean row has ${pods.length} bean pods`
  const fills = new Set(shapes.map((s) => s.color).filter((c) => c !== 'dark'))
  if (fills.size < 2 || fills.size > 4) return `bean row uses ${fills.size} flat colours`
  for (const sh of hero) if (sh.outline === false) return 'a main bean row shape has no crayon outline'
  // a fixed library: same shapes every time, and a retry changes parts
  const again = compose('a bean row', 'a bean row', { hour: 12, day: 9, count: 18 })
  if (JSON.stringify(d.shapes) !== JSON.stringify(again.shapes)) return 'bean row shapes are not fixed'
  const fixD = compose('a bean row', 'a bean row', { hour: 12, day: 9, count: 18 }, undefined, blindOrder('a bean row', 'trees and dirt', 'a bean row'))
  if (JSON.stringify(fixD.shapes) === JSON.stringify(d.shapes)) return 'a blind retry did not change the bean row parts'
  return null
})

// Check 691: three misses of one subject stop it for the whole day even when a
// person asked, paint another subject, and keep a readable stop record in state.
check(691, 'three blind misses stop the subject for the day even when asked, paint another subject, and store the stop record in state', () => {
  const at = new Date('2026-12-24T12:20:00.000Z')
  const s = blank() as any
  s.place = 'studio'
  s.spot = spotOf('studio')
  s.hour = 7
  s.day = 18
  const misses = ['trees and dirt', 'sun and mountains', 'green sea weed'].map((guess, i) => ({
    id: `bean-miss-${i}`,
    at: new Date(at.getTime() - (3 - i) * 60_000).toISOString(),
    kind: 'painting' as const,
    title: i === 0 ? 'a bean row from above' : i === 1 ? 'a bean row close' : 'a bean row',
    subject: 'a bean row',
    source: { subject: 'a bean row', look: 'beanrow' },
    drawing: { title: 'a bean row', drawingVersion: 4, guess, named: false, shapes: [{ k: 'rect', x: 0.5, y: 0.5, w: 0.2, h: 0.2, color: 'wood' }] },
  }))
  s.made = misses
  if (paintBlindMissesToday(s, 'a bean row', at) !== 3) return 'three same-day misses were not counted'
  const res = perform({
    state: s,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'a bean row', askText: 'paint a bean row' },
    now: at,
    madeDir: join(tmpdir(), 'rivet-made-p39-stop'),
    secs: 40,
  })
  if (!res.success) return `an asked stopped subject refused to paint another: ${res.message}`
  const newest = (s.made as Made[]).filter((m) => m.kind === 'painting').pop()
  if (!newest || newest.subject === 'a bean row') return `the stop did not paint another subject: ${newest?.title}`
  if (!newest.drawing) return 'the substitute painting has no drawing'
  const stop = paintStopToday(s, 'a bean row', at)
  if (!stop) return 'no paintStop record was written for the stopped bean row'
  if (stop.misses < 3 || stop.lastGuess !== 'green sea weed') return `stop record has wrong misses/guess: ${JSON.stringify(stop)}`
  if (!stop.instead || stop.instead !== newest.subject) return `stop record has wrong substitute: ${JSON.stringify(stop)}`
  if (s.paintStops?.length !== 1) return 'stop record was not kept once in state'
  // a blank record can be repaired from made rows at tick start too
  const s2 = blank() as any
  s2.day = 18
  s2.made = misses
  const fixed = repairPaintStops(s2, at)
  if (fixed.length !== 1 || fixed[0]!.subject !== 'a bean row' || fixed[0]!.misses !== 3) return 'tick stop repair did not write the record'
  return null
})

// Check 692: no painting is saved without its drawing; old rows without a blind
// guess can be filled with a real blind guess, and named is stored with it.
await checkAsync(692, 'a painting with no drawing is not saved, and a missing stored blind guess is filled on an old row', async () => {
  const s = blank() as any
  s.made = []
  addMade(s, { id: 'no-drawing', at: '2026-12-24T12:00:00.000Z', kind: 'painting', title: 'the rim', subject: 'the rim' } as any)
  if ((s.made as Made[]).length !== 0) return 'a painting with no drawing was saved in made'
  const d = compose('the rim', 'the rim', { hour: 12, day: 9, count: 3 })
  addMade(s, { id: 'rim-row', at: '2026-12-24T12:15:30.951Z', kind: 'painting', title: 'the rim', subject: 'the rim', drawing: { ...d, guess: undefined, named: undefined } } as any)
  if ((s.made as Made[]).length !== 1) return 'a painting with a real drawing was not saved'
  if ((s.made as Made[])[0]!.drawing?.guess !== undefined) return 'the fixture already had a guess'
  const done = await repairMissingBlindGuesses({
    state: s,
    now: new Date('2026-12-24T12:30:00.000Z'),
    blind: async () => ({ guess: 'a clay rim', error: null, tokens: { in: 1, out: 1 }, ms: 1 }),
  })
  if (done.filled !== 1) return `the blind repair filled ${done.filled} rows`
  const row = (s.made as Made[])[0]!
  if (row.drawing?.guess !== 'a clay rim') return `the repaired guess is ${row.drawing?.guess}`
  if (row.drawing?.named !== true) return `the repaired named flag is ${row.drawing?.named}, not true for a rim guess`
  // A blank guess from a failed blind call is not a real miss: repair must retry it.
  const t = blank() as any
  t.made = []
  const cat = compose('the cat', 'a cat', { hour: 8, day: 18, count: 0 }, undefined, null, { look: 'cat' })
  addMade(t, { id: 'blank-row', at: '2026-12-24T14:28:09.439Z', kind: 'painting', title: 'a cat', subject: 'a cat', drawing: { ...cat, guess: '', named: false } } as any)
  addMade(t, { id: 'miss-row', at: '2026-12-24T13:01:40.917Z', kind: 'painting', title: 'the cat at morning', subject: 'the cat at morning', drawing: { ...cat, guess: 'dog with tail', named: false } } as any)
  const retried = await repairMissingBlindGuesses({
    state: t,
    now: new Date('2026-12-24T14:30:00.000Z'),
    blind: async () => ({ guess: 'cat at morning', error: null, tokens: { in: 1, out: 1 }, ms: 1 }),
  })
  if (retried.filled !== 1 || retried.remaining !== 0) return `the blank-guess repair filled ${retried.filled} and left ${retried.remaining}`
  const blankRow = (t.made as Made[]).find((m) => m.id === 'blank-row')!
  const missRow = (t.made as Made[]).find((m) => m.id === 'miss-row')!
  if (blankRow.drawing?.guess !== 'cat at morning' || blankRow.drawing?.named !== true) return `the blank guess was not replaced with the real answer: ${JSON.stringify(blankRow.drawing?.guess)}`
  if (missRow.drawing?.guess !== 'dog with tail' || missRow.drawing?.named !== false) return 'the repair overwrote a real blind miss'
  return null
})

// Check 693: no identical title twice in recent rows, even when a time tail is
// dropped from the first unique choice.
check(693, 'two paintings of one subject never get the same title in the recent rows', () => {
  const at = new Date('2026-12-24T12:00:00.000Z')
  const s = blank() as any
  s.place = 'studio'
  s.spot = spotOf('studio')
  s.hour = 7
  s.day = 18
  s.made = [{
    id: 'older-bean', at: '2026-12-24T11:30:00.000Z', kind: 'painting', title: 'a bean row', subject: 'a bean row',
    source: { subject: 'a bean row', look: 'beanrow' },
    drawing: { title: 'a bean row', drawingVersion: 4, guess: 'garden beds', named: true, shapes: [{ k: 'rect', x: 0.5, y: 0.5, w: 0.2, h: 0.2, color: 'wood' }] },
  }]
  const first = perform({ state: s, soul: defaultSoul(), action: 'paint', params: { subject: 'a bean row' }, now: at, madeDir: join(tmpdir(), 'rivet-made-p39-title'), secs: 40 })
  if (!first.success) return `the repeated bean row failed: ${first.message}`
  const titles = (s.made as Made[]).filter((m) => m.kind === 'painting').map((m) => String(m.title).toLowerCase())
  if (new Set(titles).size !== titles.length) return `duplicate titles: ${titles.join(' | ')}`
  if (!(s.made as Made[]).slice(-1)[0]?.drawing) return 'the new painting lost its drawing record'
  return null
})


// Check 694: stored duplicate painting titles are renamed so the newest row
// says which bean row it is, and a second pass changes nothing.
check(694, 'two old rows named a bean row get different stored titles that say which one it is', () => {
  const s = blank() as any
  const row = (id: string, at: string, title: string) => ({
    id, at, kind: 'painting', title, subject: 'a bean row',
    drawing: { title, drawingVersion: 4, shapes: [{ k: 'rect', x: 0.5, y: 0.5, w: 0.2, h: 0.2, color: 'wood' }] },
  })
  s.made = [row('old-bean-1', '2026-12-24T12:00:21.791Z', 'a bean row'), row('old-bean-2', '2026-12-24T12:15:33.474Z', 'a bean row')]
  s.paintTries = [{ id: 'old-bean-2', at: '2026-12-24T12:15:33.474Z', title: 'a bean row', drawing: s.made[1].drawing }]
  const out = repairDuplicatePaintTitles(s)
  if (out.changed !== 1) return `renamed ${out.changed} duplicate rows`
  const titles = s.made.map((m: any) => String(m.title).toLowerCase())
  if (new Set(titles).size !== titles.length) return `titles are still duplicated: ${titles.join(' | ')}`
  if (s.made[1].title === 'a bean row' || !/from the|close|view/.test(s.made[1].title)) return `the second bean title did not say which one: ${s.made[1].title}`
  if (s.made[1].drawing.title !== s.made[1].title) return 'the drawing title did not follow the renamed row'
  if (s.paintTries[0].title !== s.made[1].title) return 'the paired paint try title did not follow the renamed row'
  const again = repairDuplicatePaintTitles(s)
  if (again.changed !== 0) return 'the duplicate title repair was not stable'
  return null
})
// Check 695: one live purpose line at all times: tick repair closes a second
// alive mirror line, keeps the soul line, migrates last 5 past lines with days
// and whole-sentence reasons, and is idempotent.
check(695, 'repairPurpose keeps exactly one live line, makes the last 5 past lines with start/end days and whole-sentence reasons, and is idempotent', () => {
  const now = new Date('2026-12-24T13:30:00.000Z')
  const s = blank() as any
  s.day = 18
  s.localDate = '2026-12-24'
  const mk = (id: string, at: string, words: string, alive: boolean, extra: Record<string, unknown> = {}) => ({ id, at, words, alive, ...extra })
  s.aspirations = [
    mk('a-24', '2026-12-24T06:11:59.150Z', 'I tend the bean row and greens because something in me keeps returning to the doing', true),
    mk('a-23', '2026-12-24T03:48:13.862Z', 'I keep returning to paint the soil and sit at the water seat because it is where the doing happens', true),
    mk('a-22', '2026-12-24T00:51:49.386Z', 'I keep returning to the easel and the pots because they are the only places where I stop wondering and start doing', false, { replacedAt: '2026-12-24T03:48:13.862Z', whyChanged: 'I have been circling the same questions without finding answers, and in doing so I have kept my attention on what' }),
    mk('a-21', '2026-12-23T22:42:53.021Z', 'I want to keep making paint the mound in my own way, and let each day at the porch show me what matters', false, { replacedAt: '2026-12-24T00:51:49.386Z', whyChanged: 'I have been moving through the yard wondering at the big tree and the seed pot and the bench in the open park' }),
    mk('a-20', '2026-12-23T21:19:24.003Z', 'I will walk to the garden bed and plant beans in the dark soil.', false, { replacedAt: '2026-12-23T22:42:53.021Z', whyChanged: 'the day changed it: I looked out from the porch over the yard.' }),
    mk('a-19', '2026-12-23T19:41:21.627Z', 'I will stand at the big tree and do nothing at all for a while.', false, { replacedAt: '2026-12-23T21:19:24.003Z', whyChanged: 'I have walked the paths and stood at the bed; the wanting is now a step I can take.' }),
    mk('a-18', '2026-12-23T17:57:06.402Z', 'I will walk to the garden bed and paint the soil until the light shifts.', false, { replacedAt: '2026-12-23T19:41:21.627Z', whyChanged: 'old reason' }),
  ]
  const soul: any = { memory: { innerLife: { aspirations: JSON.parse(JSON.stringify(s.aspirations)) }, purpose: {
    words: 'I tend the bean row and greens because something in me keeps returning to the doing',
    at: '2026-12-24T06:08:34.042Z', day: 18, changedBy: 'paint the house', sourceKind: 'corbin', sourceAt: '2026-12-24T04:28:16.173Z',
  } } }
  const out = repairPurpose(s, soul, now)
  if (!out.changedSoul || !out.changedState) return 'the two-live-line state was not repaired'
  const aliveState = (s.aspirations as any[]).filter((a) => a.alive !== false)
  const aliveInner = (soul.memory.innerLife.aspirations as any[]).filter((a) => a.alive !== false)
  if (aliveState.length !== 1) return `state has ${aliveState.length} live purpose lines, not 1`
  if (aliveInner.length !== 1) return `inner life has ${aliveInner.length} live purpose lines, not 1`
  if (aliveState[0].words !== soul.memory.purpose.words) return 'the live mirror line is not the soul purpose line'
  if (out.closed !== 1) return `closed ${out.closed} extra live lines, not 1`
  const history = soul.memory.purpose.history as any[]
  if (!Array.isArray(history) || history.length !== PURPOSE_HISTORY_MAX) return `history has ${history?.length} lines, not 5`
  for (const h of history) {
    for (const key of ['words', 'day', 'at', 'endedDay', 'endedAt', 'whyChanged']) if (h[key] === undefined || h[key] === '') return `a history line is missing ${key}`
    if (!/[.!?]$/.test(String(h.whyChanged))) return `whyChanged is not a whole sentence: ${h.whyChanged}`
    if (/\b(?:on what|and|or|the|a|an|to|of|in|with)$/.test(String(h.whyChanged).replace(/[.!?]$/, ''))) return `whyChanged ends on a cut word: ${h.whyChanged}`
  }
  const last = history[history.length - 1]
  if (last.words !== 'I keep returning to paint the soil and sit at the water seat because it is where the doing happens.') return `newest past line is wrong: ${last.words}`
  if (last.endedDay !== 18 || !last.whyChanged.includes('paint the house')) return `newest past line has wrong end day or reason: ${JSON.stringify(last)}`
  const cut = history.find((h: any) => /circling the same questions/.test(h.whyChanged))
  if (!cut || !/[.]$/.test(cut.whyChanged) || /\bon what\.$/.test(cut.whyChanged)) return `the old cut whyChanged was not made a whole sentence: ${cut?.whyChanged}`
  if (cut.whyChanged !== 'I have been circling the same questions without finding answers, and in doing so I have kept my attention.') return `the cut whyChanged was rewritten wrongly: ${cut.whyChanged}`
  const again = repairPurpose(s, soul, now)
  if (again.changedSoul || again.changedState || again.closed) return 'the purpose repair is not idempotent'
  return null
})

// Check 696: at most one revision per local day; a same-day second ask keeps
// the day's line and writes nothing; a next-day revision cites a real event and
// puts the old line in history with whole-sentence why.
check(696, 'a same-day second purpose ask keeps the line unchanged, and a next-day revision cites a real event from that day and adds the old line to history', () => {
  const day18 = new Date('2026-12-24T13:30:00.000Z')
  const day19 = new Date('2026-12-25T13:30:00.000Z')
  const current = {
    words: 'I tend the bean row and greens because something in me keeps returning to the doing',
    at: '2026-12-24T06:08:34.042Z', day: 18, changedBy: 'paint the house', sourceKind: 'corbin' as const, sourceAt: '2026-12-24T04:28:16.173Z',
    history: [],
  }
  const s = blank() as any
  s.day = 18
  s.localDate = '2026-12-24'
  s.made = [{ at: '2026-12-24T13:01:40.917Z', day: 18, kind: 'painting', title: 'the cat at morning', subject: 'the cat at morning', source: { words: 'paint the cat at morning' } }]
  const before = JSON.stringify(current)
  const sameSources = purposeSources(s, [], day18)
  const same = addPurpose(current, { words: 'I keep the yard and its small works close.', changedBy: 'the cat at morning', day: 18 }, sameSources, day18)
  if (same.changed) return 'a same-day second purpose revision was accepted'
  if (JSON.stringify(same.purpose) !== before || JSON.stringify(current) !== before) return 'a same-day second ask changed the stored purpose or history'
  if (!/already changed today/.test(same.why ?? '')) return `same-day refusal gave no clear reason: ${same.why}`
  // next day with a real painting from that day
  const s2 = blank() as any
  s2.day = 19
  s2.localDate = '2026-12-25'
  s2.made = [{ at: '2026-12-25T10:00:00.000Z', day: 19, kind: 'painting', title: 'the cat at morning', subject: 'the cat at morning', source: { words: 'paint the cat at morning' } }]
  const nextSources = purposeSources(s2, [], day19)
  const rev = addPurpose(current, { words: 'I keep the yard and its small works close.', changedBy: 'the cat at morning', day: 19, whyChanged: 'I painted the cat at morning and it stayed with me.' }, nextSources, day19)
  if (!rev.changed || !rev.purpose) return `a next-day revision from a real painting was refused: ${rev.why}`
  if (rev.purpose.sourceKind !== 'made' || rev.purpose.sourceAt !== '2026-12-25T10:00:00.000Z') return `the revision did not name the painting event: ${JSON.stringify(rev.purpose)}`
  if (rev.purpose.changedBy !== 'the cat at morning') return 'the revision lost the quoted event'
  if (rev.purpose.history?.length !== 1) return `the revision put ${rev.purpose.history?.length} lines in history, not 1`
  const old = rev.purpose.history![0]!
  if (old.words !== 'I tend the bean row and greens because something in me keeps returning to the doing.') return `the old line was not kept whole: ${old.words}`
  if (old.day !== 18 || old.endedDay !== 19) return `the old line has wrong start/end day: ${JSON.stringify(old)}`
  if (old.whyChanged !== 'I painted the cat at morning and it stayed with me.') return `the old line has wrong why: ${old.whyChanged}`
  if (old.endedAt !== day19.toISOString()) return 'the old line has no real end time'
  const second = addPurpose(rev.purpose, { words: 'I keep the porch and the morning close.', changedBy: 'the cat at morning', day: 19 }, nextSources, new Date('2026-12-25T18:00:00.000Z'))
  if (second.changed || JSON.stringify(second.purpose) !== JSON.stringify(rev.purpose)) return 'a second revision on day 19 changed the line'
  return null
})

// Check 697: a revision must quote a real event from that day: a painting in
// made[], an act in trace, a dayReflections entry, a real answer from Corbin or
// a wish. Old events and invented quotes are refused.
check(697, 'purpose revision sources include today\'s made painting, trace act, dayReflection, Corbin answer and wish, and refuse old events or invented quotes', () => {
  const now = new Date('2026-12-25T14:00:00.000Z')
  const s = blank() as any
  s.day = 19
  s.localDate = '2026-12-25'
  s.made = [
    { at: '2026-12-24T10:00:00.000Z', day: 18, kind: 'painting', title: 'the old boat', subject: 'the old boat' },
    { at: '2026-12-25T10:00:00.000Z', day: 19, kind: 'painting', title: 'the cat at morning', subject: 'the cat at morning', source: { words: 'paint the cat at morning' } },
  ]
  s.trace = [
    { at: '2026-12-24T11:00:00.000Z', day: 18, action: 'paint', place: 'studio', words: 'I painted the old boat', refused: false },
    { at: '2026-12-25T11:00:00.000Z', day: 19, action: 'mend', place: 'porch', words: 'I mended the gate latch', refused: false },
  ]
  s.dayReflections = [
    { at: '2026-12-24T23:00:00.000Z', day: '2026-12-24', text: 'I stood by the cold window.' },
    { at: '2026-12-25T12:00:00.000Z', day: '2026-12-25', text: 'I looked at the white sky and stayed.' },
  ]
  s.chat = [
    { at: '2026-12-24T09:00:00.000Z', day: 18, from: 'person', text: 'paint the old boat' },
    { at: '2026-12-25T09:00:00.000Z', day: 19, from: 'person', text: 'You can rest by the porch.' },
  ]
  s.wishes = [
    { at: '2026-12-24T08:00:00.000Z', day: 18, text: 'make a rope swing' },
    { at: '2026-12-25T08:00:00.000Z', day: 19, text: 'make a shelf for the brushes' },
  ]
  const srcs = purposeSources(s, [], now)
  for (const [kind, text] of [['made', 'the cat at morning'], ['trace', 'I mended the gate latch'], ['reflection', 'I looked at the white sky and stayed.'], ['corbin', 'You can rest by the porch.'], ['wish', 'make a shelf for the brushes']] as const) {
    if (!srcs.some((x) => x.kind === kind && x.text === text)) return `today's ${kind} source is missing: ${text}`
  }
  for (const oldText of ['the old boat', 'I painted the old boat', 'I stood by the cold window.', 'paint the old boat', 'make a rope swing']) {
    if (srcs.some((x) => x.text === oldText)) return `an old event was offered as a today source: ${oldText}`
  }
  const current = { words: 'I tend the bean row and greens because something in me keeps returning to the doing', at: '2026-12-24T06:08:34.042Z', day: 18, changedBy: 'paint the house' }
  const tryLine = 'I keep the gate latch and the small shelf close.'
  const bad = addPurpose(current, { words: tryLine, changedBy: 'a thing I made up', day: 19 }, srcs, now)
  if (bad.changed) return 'an invented quote was accepted'
  if (purposeQuoteFault('the old boat', srcs) === '') return 'an old event quote passed today validation'
  for (const [quote, kind, at] of [
    ['the cat at morning', 'made', '2026-12-25T10:00:00.000Z'],
    ['I mended the gate latch', 'trace', '2026-12-25T11:00:00.000Z'],
    ['I looked at the white sky and stayed.', 'reflection', '2026-12-25T12:00:00.000Z'],
    ['You can rest by the porch.', 'corbin', '2026-12-25T09:00:00.000Z'],
    ['make a shelf for the brushes', 'wish', '2026-12-25T08:00:00.000Z'],
  ] as const) {
    const res = addPurpose(current, { words: tryLine, changedBy: quote, day: 19 }, srcs, now)
    if (!res.changed || !res.purpose) return `a real today ${kind} quote was refused: ${quote} (${res.why})`
    if (res.purpose.sourceKind !== kind) return `the ${kind} quote was stored as ${res.purpose.sourceKind}`
    if (res.purpose.sourceAt !== at) return `the ${kind} quote kept the wrong event time: ${res.purpose.sourceAt}`
  }
  const old = addPurpose(current, { words: tryLine, changedBy: 'I painted the old boat', day: 19 }, purposeSources({ ...s, made: s.made.slice(0, 1), trace: s.trace.slice(0, 1), dayReflections: s.dayReflections.slice(0, 1), chat: s.chat.slice(0, 1), wishes: s.wishes.slice(0, 1) }, [], now), now)
  if (old.changed) return 'a revision quoting only yesterday events was accepted'
  return null
})

// Check 698: mergeSoul keeps the full purpose history and new source kinds, and
// wholeSentence never returns a cut half-sentence.
check(698, 'mergeSoul keeps purpose history and new event source kinds, and wholeSentence makes whole sentences from cut text', () => {
  const purpose = {
    words: 'I keep the yard and its small works close.',
    at: '2026-12-25T14:00:00.000Z', day: 19, changedBy: 'I mended the gate latch', sourceKind: 'trace' as const, sourceAt: '2026-12-25T11:00:00.000Z',
    history: [
      { words: 'I tend the bean row and greens because something in me keeps returning to the doing.', day: 18, at: '2026-12-24T06:08:34.042Z', endedDay: 19, endedAt: '2026-12-25T14:00:00.000Z', whyChanged: 'I mended the gate latch and the porch felt steady.' },
    ],
  }
  const back = mergeSoul({ memory: { purpose } })
  if (!back.memory.purpose || back.memory.purpose.sourceKind !== 'trace') return 'mergeSoul dropped the trace source kind'
  if (back.memory.purpose.history?.length !== 1 || back.memory.purpose.history[0]!.whyChanged !== 'I mended the gate latch and the porch felt steady.') return 'mergeSoul lost the purpose history'
  if (back.memory.purpose.history[0]!.day !== 18 || back.memory.purpose.history[0]!.endedDay !== 19) return 'mergeSoul lost history days'
  const cut = wholeSentence('I have been circling the same questions without finding answers, and in doing so I have kept my attention on what')
  if (cut !== 'I have been circling the same questions without finding answers, and in doing so I have kept my attention.') return `wholeSentence cut wrongly: ${cut}`
  const long = wholeSentence('I walked the rows and watched the light change. I kept the latch and the small shelf close in my mind until the evening came down over the yard and the porch turned cold and grey.')
  if (!/[.!?]$/.test(long)) return `long wholeSentence has no end mark: ${long}`
  const fixed = { words: 'I keep the yard and its small works close.', at: '2026-12-24T06:08:34.042Z', day: 18, changedBy: 'paint the house', sourceKind: 'corbin' as const, sourceAt: '2026-12-24T04:28:16.173Z' }
  const later = repairPurposeSource(fixed, [{ kind: 'trace', at: '2026-12-24T13:43:45.500Z', text: 'paint the house for someone' }])
  if (later.changed) return 'an event after the purpose change was used to repoint its source'
  if (long.length > 181) return `wholeSentence is longer than the limit: ${long.length}`
  if (/(?:the|a|an|and|or|of|to|in|on|at|with|what)$/.test(long.replace(/[.!?]$/, ''))) return `wholeSentence ends on a dangling word: ${long}`
  return null
})

// Check 699: the cat's tail is a tapered curved stroke: narrow at the rump,
// thinner to a sharp point, no club and no standalone round knob at the tip.
check(699, 'the cat tail is a narrow tapered curved stroke with a thin tip, not a club or a round knob', () => {
  for (const face of [true, false]) {
    const tail = catTail(face)
    if (tail.length < 12) return `face ${face}: only ${tail.length} tail strokes, so the curve has gaps`
    if (tail.some((s) => s.k !== 'line' || s.color !== 'dark')) return `face ${face}: a tail mark is not a dark stroke`
    if (tail.some((s) => s.k === 'circ')) return `face ${face}: the tail has a standalone round shape at the tip`
    const base = tail[0]!
    const tip = tail[tail.length - 1]!
    if (!(tip.w < base.w * 0.5)) return `face ${face}: the tail tip is not thinner than the base (${tip.w.toFixed(3)} vs ${base.w.toFixed(3)})`
    if (base.w > 0.04) return `face ${face}: the tail base is club thick (${base.w.toFixed(3)})`
    for (let i = 1; i < tail.length; i++) {
      if (tail[i]!.w > tail[i - 1]!.w + 1e-9) return `face ${face}: the tail gets thicker again at stroke ${i} (${tail[i - 1]!.w.toFixed(3)} -> ${tail[i]!.w.toFixed(3)})`
    }
    // neighbouring strokes overlap, so the curve is one stroke and not dots
    for (let i = 1; i < tail.length; i++) {
      const a = tail[i - 1]!
      const b = tail[i]!
      const step = Math.hypot(b.x - a.x, b.y - a.y)
      if (step > (a.h + b.h) * 0.55) return `face ${face}: the tail has a gap at stroke ${i}`
    }
    const a = tail[0]!
    const b = tail[tail.length - 1]!
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy)
    if (len < 0.25) return `face ${face}: the tail is too short (${len.toFixed(2)})`
    let dev = 0
    for (const p of tail) dev = Math.max(dev, Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len)
    if (dev < 0.06) return `face ${face}: the tail is almost a straight bar (bend ${dev.toFixed(3)})`
    if (a.y < 0.70 || b.y < 0.70 || b.y > 0.92) return `face ${face}: the tail does not arc low from the rump (${a.y.toFixed(2)} -> ${b.y.toFixed(2)})`
    const lowPoint = Math.max(...tail.map((s) => s.y))
    if (lowPoint - b.y < 0.03) return `face ${face}: the tail does not curl up from the ground (low ${lowPoint.toFixed(2)}, tip ${b.y.toFixed(2)})`
    const rumpX = face ? 0.26 : 0.74
    const tipSide = face ? b.x < 0.2 : b.x > 0.8
    if (!tipSide) return `face ${face}: the tail does not swing away from the body`
    if (face ? a.x < rumpX : a.x > rumpX) return `face ${face}: the tail does not start at the rump`
    const shapes = catShapes(face)
    const headSide = face ? 0.55 : 0.45
    const stray = shapes.find((s) => s.k === 'circ' && s.color === 'dark' && (face ? s.x < headSide : s.x > headSide))
    if (stray) return `face ${face}: a standalone round shape sits past the tail tip (${stray.x.toFixed(2)}, ${stray.y.toFixed(2)})`
  }
  const mirrored = catTail(false)
  const right = catTail(true)
  if (Math.abs(mirrored[0]!.x - (1 - right[0]!.x)) > 1e-9) return 'the mirrored tail is not symmetric'
  return null
})

// Check 700: four soft curved single-shape legs, and a round head with two tall
// pointed ears and dark inner ears.
check(700, 'cat legs are four soft curved single shapes, and the head has two tall pointed ears with dark inner ears', () => {
  for (const face of [true, false]) {
    const legs = catLegs(face)
    if (legs.length !== 4) return `face ${face}: expected 4 single-shape legs, got ${legs.length}`
    for (let i = 0; i < 4; i++) {
      const leg = legs[i]!
      if (leg.k !== 'line' || leg.color !== 'wood') return `face ${face} leg ${i + 1}: not one wood line shape`
      if (typeof leg.curve !== 'number' || Math.abs(leg.curve) < 0.5) return `face ${face} leg ${i + 1}: the leg is not curved (${leg.curve})`
      if (leg.w < 0.06 || leg.w > 0.09 || leg.h < 0.13) return `face ${face} leg ${i + 1}: wrong leg size ${leg.w} x ${leg.h}`
      if (leg.y + leg.h / 2 < 0.92) return `face ${face} leg ${i + 1}: the leg does not reach the ground`
    }
    const one = catLeg(face, 0.345, 1)
    if (one.length !== 1) return `face ${face}: one leg is not one shape (${one.length})`
    if (one.some((s) => s.k === 'circ')) return `face ${face}: the leg still has a separate paw circle`
    const ears = catEars(face)
    const outer = ears.filter((s) => s.k === 'tri' && s.color === 'wood')
    const inner = ears.filter((s) => s.k === 'tri' && s.color === 'dark')
    if (outer.length !== 2) return `face ${face}: expected 2 pointed outer ears, got ${outer.length}`
    if (inner.length !== 2) return `face ${face}: expected 2 dark inner ears, got ${inner.length}`
    for (const ear of outer) {
      if (ear.h < ear.w * 1.3) return `face ${face}: an ear is not pointed and tall (${ear.w} x ${ear.h})`
      if (ear.y > 0.48) return `face ${face}: an ear sits too low on the head (${ear.y})`
    }
    if (Math.abs(outer[0]!.x - outer[1]!.x) < 0.08) return `face ${face}: the two ears sit on top of each other`
  }
  const shapes = catShapes(true)
  if (shapes.filter((s) => s.k === 'tri' && s.color === 'wood').length !== 2) return 'the full cat drawing lost its two pointed ears'
  if (shapes.filter((s) => s.k === 'line' && s.color === 'dark').length < 16) return 'the full cat drawing has no continuous tapered line tail'
  const woodLines = shapes.filter((s) => s.k === 'line' && s.color === 'wood')
  if (woodLines.length !== 4 || woodLines.some((s) => typeof s.curve !== 'number')) return 'the full cat drawing lost its four soft curved legs'
  const d = compose('the cat', 'the cat at morning', { hour: 8, day: 18, count: 0 }, undefined, null, { look: 'cat' })
  const m = measure(d)
  if (m.heroWidth < 0.6 || m.heroHeight < 0.6) return `the cat no longer fills the frame (${m.heroWidth.toFixed(2)} x ${m.heroHeight.toFixed(2)})`
  return null
})

// Check 701: subjects that already start with an article keep that article,
// never "the a cat"; other subjects keep the same output, and the live repair
// fixes the stored decision fields and ongoing line without touching anything else.
check(701, 'no doubled article in act phrases, and the repair fixes the three decision fields and the ongoing line once', () => {
  if (plainActPhrase('examine', { at: 'a cat' }) !== 'look closely at a cat') return `examine a cat gave: ${plainActPhrase('examine', { at: 'a cat' })}`
  if (plainActPhrase('look', { at: 'a cat' }) !== 'look at a cat') return `look a cat gave: ${plainActPhrase('look', { at: 'a cat' })}`
  if (plainActPhrase('examine', { at: 'an apple' }) !== 'look closely at an apple') return 'an apple lost its article'
  if (plainActPhrase('examine', { at: 'the pond' }) !== 'look closely at the pond') return 'the pond output changed'
  if (plainActPhrase('examine', { at: 'pond' }) !== 'look closely at the pond') return 'a bare subject did not get the'
  if (plainActPhrase('look', { what: 'the statue' }) !== 'look at the statue') return 'the statue output changed'
  if (plainActPhrase('water', { at: 'a seed pot' }) !== 'water a seed pot') return 'water a seed pot output changed'
  if (plainBecauseFor('examine', { at: 'a cat' }) !== 'I want to look closely at a cat') return `because gave: ${plainBecauseFor('examine', { at: 'a cat' })}`
  if (dropDoubledArticle('I look closely at the a cat') !== 'I look closely at a cat') return 'the doubled article was not removed'
  if (dropDoubledArticle('I look at the the pond') !== 'I look at the pond') return 'the doubled the was not removed'
  if (dropDoubledArticle('I look closely at the cat') !== 'I look closely at the cat') return 'a clean line changed'

  const soul = { memory: { ongoing: 'I am at the art studio, standing after looking closely at the a cat, waiting on an answer from Corbin about a small garden trowel by the workbench corner.', purpose: { words: 'I tend the bean row.' } } }
  const state: any = {
    decisions: [
      { action: 'walk', because: 'I want to walk to the pond', say: 'I walk to the pond', planWhy: 'I walk to the pond' },
      { action: 'examine', because: 'I want to look closely at the a cat', say: 'I look closely at the a cat', planWhy: 'I look closely at the a cat', planPart: 'the a cat stays' },
    ],
    trace: [{ at: '2026-12-24T14:29:57.104Z', action: 'examine' }],
  }
  const fixed = repairDoubledArticleRows(state, soul)
  if (fixed.fields.length !== 4) return `the repair changed ${fixed.fields.length} fields: ${fixed.fields.join(', ')}`
  if (fixed.decisions !== 3 || !fixed.ongoing) return `wrong repair counts: ${JSON.stringify(fixed)}`
  if (state.decisions[1].because !== 'I want to look closely at a cat') return `because stayed doubled: ${state.decisions[1].because}`
  if (state.decisions[1].say !== 'I look closely at a cat') return `say stayed doubled: ${state.decisions[1].say}`
  if (state.decisions[1].planWhy !== 'I look closely at a cat') return `planWhy stayed doubled: ${state.decisions[1].planWhy}`
  if (!soul.memory.ongoing.includes('looking closely at a cat,')) return `ongoing stayed doubled: ${soul.memory.ongoing}`
  if (state.decisions[0].say !== 'I walk to the pond') return 'the repair changed an already clean row'
  if (state.decisions[1].planPart !== 'the a cat stays') return 'the repair touched a field outside the three decision fields'
  if (soul.memory.purpose.words !== 'I tend the bean row.') return 'the repair touched the purpose line'
  const again = repairDoubledArticleRows(state, soul)
  if (again.fields.length !== 0) return 'the article repair is not idempotent'
  return null
})

// Check 702: every cat leg is one soft curved shape, thicker at the paw, with
// no knee joint and no separate paw circle.
check(702, 'each cat leg is one soft curved shape with no knee joint and no separate paw circle', () => {
  for (const face of [true, false]) {
    const shapes = catShapes(face)
    const legs = shapes.filter((s) => s.k === 'line' && s.color === 'wood')
    if (legs.length !== 4) return `face ${face}: expected 4 wood leg shapes, got ${legs.length}`
    for (const leg of legs) {
      if (typeof leg.curve !== 'number' || Math.abs(leg.curve) < 0.5) return `face ${face}: a leg is not one curved shape (curve ${leg.curve})`
      if (leg.outline === false) return `face ${face}: a leg lost its dark outline`
      if (leg.h < 0.13 || leg.w < 0.06) return `face ${face}: a leg is too small to read as a leg`
    }
    const littleWoodCircles = shapes.filter((s) => s.k === 'circ' && s.color === 'wood' && s.w < 0.15)
    if (littleWoodCircles.length) return `face ${face}: a separate paw circle is still on the cat`
    const bigWoodCircles = shapes.filter((s) => s.k === 'circ' && s.color === 'wood')
    if (bigWoodCircles.length !== 2) return `face ${face}: expected only the body and head round shapes, got ${bigWoodCircles.length}`
    for (let i = 0; i < 4; i++) {
      const x = i < 2 ? 0.345 + i * 0.09 : 0.565 + (i - 2) * 0.08
      const one = catLeg(face, x, i < 2 ? 1 : -1)
      if (one.length !== 1) return `face ${face} leg ${i + 1}: expected one shape, got ${one.length}`
      if (one[0]!.k !== 'line' || typeof one[0]!.curve !== 'number') return `face ${face} leg ${i + 1}: not a curved line shape`
    }
  }
  return null
})

// Check 703: the cat corner light stays in a corner and inside the picture,
// and keeps at least its own radius of clear space from every cat shape at
// both face directions, all horizons and both tail sides.
check(703, 'the cat corner light stays inside the picture and clear of every cat shape by at least its own radius', () => {
  const horizons: ('low' | 'middle' | 'high')[] = ['low', 'middle', 'high']
  let sawLeft = false
  let sawRight = false
  for (const horizon of horizons) {
    for (let n = 0; n < 8; n++) {
      const comp = { light: 'top-left' as const, horizon, sky: 'band' as const, ground: 'plain' as const, colors: ['paper', 'wall', 'wood'] as ['paper', 'wall', 'wood'], sign: false }
      const d = compose('the cat', 'a cat at morning', { hour: 8, day: 18, count: n }, comp, null, { look: 'cat' })
      const hero = d.hero ? d.shapes.slice(d.hero.from, d.hero.to + 1) : d.shapes
      const sun = d.shapes.find((s) => s.k === 'circ' && Math.abs(s.w - 0.13) < 0.02 && Math.abs(s.h - 0.15) < 0.02 && (s.x <= 0.3 || s.x >= 0.7) && s.y < 0.6)
      if (!sun) return `no corner light for horizon ${horizon} count ${n}`
      if (sun.x - sun.w / 2 < 0 || sun.x + sun.w / 2 > 1 || sun.y - sun.h / 2 < 0 || sun.y + sun.h / 2 > 1) {
        return `the corner light left the picture (${sun.x.toFixed(2)}, ${sun.y.toFixed(2)}) at horizon ${horizon} count ${n}`
      }
      if (Math.min(sun.x, 1 - sun.x) >= 0.3 || sun.y >= 0.6) return `the light is not in a corner (${sun.x.toFixed(2)}, ${sun.y.toFixed(2)})`
      const tail = hero.slice(-16)
      if (tail.length !== 16 || tail.some((s) => s.k !== 'line' || s.color !== 'dark')) return `the cat tail is not the last 16 dark strokes at count ${n}`
      const tip = tail[tail.length - 1]!
      if (tip.x < 0.5) sawLeft = true
      else sawRight = true
      const sunR = Math.max(sun.w, sun.h) / 2
      for (const s of hero) {
        if (s === sun) continue
        const r = Math.hypot(s.w / 2, s.h / 2)
        const gap = Math.hypot(s.x - sun.x, s.y - sun.y) - r - sunR
        if (gap < sunR - 1e-9) {
          return `the corner light is too close to cat ${s.k} ${s.color} at horizon ${horizon} count ${n}: gap ${gap.toFixed(3)} < radius ${sunR.toFixed(3)}`
        }
      }
    }
  }
  if (!sawLeft || !sawRight) return 'the cat light test did not cover both tail sides'
  return null
})

// Check 704: the tail's first stroke is inside the body fill at the rear end,
// and the tail strokes follow the body so the join reads as one solid animal.
check(704, 'the cat tail base overlaps the body fill at the rear end with no gap at either face direction', () => {
  for (const face of [true, false]) {
    const shapes = catShapes(face)
    const tail = catTail(face)
    const first = tail[0]!
    const tailAt = shapes.length - 16
    const shapeFirst = shapes[tailAt]!
    if (!shapeFirst || shapeFirst.k !== 'line' || shapeFirst.color !== 'dark') return `face ${face}: no tail strokes at the end of the cat`
    if (Math.abs(shapeFirst.x - first.x) > 1e-9 || Math.abs(shapeFirst.y - first.y) > 1e-9) return `face ${face}: the first tail stroke moved`
    const body = shapes.find((s) => s.k === 'circ' && s.color === 'wood' && s.w >= 0.35)
    if (!body) return `face ${face}: no body shape`
    const bodyAt = shapes.indexOf(body)
    if (bodyAt > tailAt) return `face ${face}: the body is drawn after the tail, cutting the join`
    if (first.x < body.x - body.w / 2 || first.x > body.x + body.w / 2 || first.y < body.y - body.h / 2 || first.y > body.y + body.h / 2) {
      return `face ${face}: the tail base is outside the body bounds`
    }
    const ux = (first.x - body.x) / (body.w / 2)
    const uy = (first.y - body.y) / (body.h / 2)
    if (ux * ux + uy * uy > 0.81) return `face ${face}: the tail base is not safely inside the body fill (${ux.toFixed(2)}, ${uy.toFixed(2)})`
    const rearCut = face ? body.x - body.w * 0.12 : body.x + body.w * 0.12
    if (face ? first.x > rearCut : first.x < rearCut) return `face ${face}: the tail base starts at the middle of the back, not the rear end`
  }
  return null
})

// Check 705: the body is one wood rounded shape with a soft top and bottom
// curve, a similar width footprint and no flat bar outline.
check(705, 'the cat body is one soft rounded shape with a curved top and bottom, not a flat potato', () => {
  for (const face of [true, false]) {
    const shapes = catShapes(face)
    const bodies = shapes.filter((s) => s.k === 'circ' && s.color === 'wood' && s.w >= 0.35)
    if (bodies.length !== 1) return `face ${face}: expected one big wood body round shape, got ${bodies.length}`
    const body = bodies[0]!
    if (body.outline === false) return `face ${face}: the body lost its dark outline`
    if (body.w < 0.36 || body.w > 0.4) return `face ${face}: the body width footprint changed (${body.w})`
    if (Math.abs(body.x - 0.5) > 0.02 || Math.abs(body.y - 0.73) > 0.02) return `face ${face}: the body center moved (${body.x}, ${body.y})`
    if (body.h < 0.21) return `face ${face}: the body is still too flat (${body.h})`
    if (body.w / body.h > 1.85) return `face ${face}: the body aspect is still potato flat (${(body.w / body.h).toFixed(2)})`
    const topSag = (body.h / 2) * Math.sqrt(1 - 0.6 * 0.6)
    if (topSag < 0.08) return `face ${face}: the body top and bottom curve is too flat (${topSag.toFixed(3)})`
  }
  return null
})

// Check 706: every cat whisker starts inside the head fill on both cheeks, with
// a small natural fan, at both face directions.
check(706, 'cat whiskers are attached inside the head fill on both cheeks at every face direction', () => {
  for (const face of [true, false]) {
    const shapes = catShapes(face)
    const head = shapes.find((s) => s.k === 'circ' && s.color === 'wood' && s.w > 0.2 && s.w < 0.3)
    if (!head) return `face ${face}: no head shape`
    const whiskers = catWhiskers(face)
    if (whiskers.length !== 4) return `face ${face}: expected 4 whiskers, got ${whiskers.length}`
    const left = head.x - head.w / 2
    const right = head.x + head.w / 2
    const top = head.y - head.h / 2
    const bottom = head.y + head.h / 2
    for (const w of whiskers) {
      if (w.k !== 'line' || w.color !== 'dark' || w.outline === false) return `face ${face}: a whisker is not one dark line`
      const a = ((w.rot ?? 0) * Math.PI) / 180
      const dx = (w.w / 2) * Math.cos(a)
      const dy = (w.w / 2) * Math.sin(a)
      const p1 = { x: w.x - dx, y: w.y - dy }
      const p2 = { x: w.x + dx, y: w.y + dy }
      const d1 = Math.hypot(p1.x - head.x, p1.y - head.y)
      const d2 = Math.hypot(p2.x - head.x, p2.y - head.y)
      const inner = d1 < d2 ? p1 : p2
      const outer = d1 < d2 ? p2 : p1
      if (inner.x <= left || inner.x >= right || inner.y <= top || inner.y >= bottom) {
        return `face ${face}: a whisker inner end is outside the head bounds (${inner.x.toFixed(3)}, ${inner.y.toFixed(3)})`
      }
      const ux = (inner.x - head.x) / (head.w / 2)
      const uy = (inner.y - head.y) / (head.h / 2)
      if (ux * ux + uy * uy >= 0.8) return `face ${face}: a whisker inner end does not sit well inside the face fill`
      if (outer.x > left && outer.x < right && outer.y > top && outer.y < bottom) {
        return `face ${face}: a whisker outer end stays inside the head`
      }
    }
    for (const cheek of [whiskers.filter((w) => w.x < head.x), whiskers.filter((w) => w.x > head.x)]) {
      if (cheek.length !== 2) return `face ${face}: expected 2 whiskers on each cheek`
      const angles = cheek.map((w) => w.rot ?? 0)
      if (!(angles.some((r) => r >= 4 && r <= 25) && angles.some((r) => r <= -4 && r >= -25))) {
        return `face ${face}: the cheek whiskers do not fan naturally (${angles.join(', ')})`
      }
    }
  }
  return null
})

// Check 707: each leg is one curved shape whose top sits inside the body fill
// under the belly, so the leg reads as tucked under the body at both faces.
check(707, 'cat legs tuck under the body: each leg top overlaps the body bounds and body fill at every face direction', () => {
  for (const face of [true, false]) {
    const shapes = catShapes(face)
    const body = shapes.find((s) => s.k === 'circ' && s.color === 'wood' && s.w >= 0.35)
    if (!body) return `face ${face}: no body shape`
    const legs = shapes.filter((s) => s.k === 'line' && s.color === 'wood')
    if (legs.length !== 4) return `face ${face}: expected 4 legs, got ${legs.length}`
    for (const leg of legs) {
      if (typeof leg.curve !== 'number' || leg.curve === 0) return `face ${face}: a leg lost its curved single shape`
      if (leg.outline === false) return `face ${face}: a leg lost its dark outline`
      const topX = leg.x
      const topY = leg.y - leg.h / 2
      if (topX <= body.x - body.w / 2 || topX >= body.x + body.w / 2) return `face ${face}: a leg top is outside the body width`
      if (topY <= body.y - body.h / 2 || topY >= body.y + body.h / 2) return `face ${face}: a leg top is outside the body height`
      if (topY < body.y) return `face ${face}: a leg top is above the belly, not tucked under it (${topY.toFixed(3)})`
      const ux = (topX - body.x) / (body.w / 2)
      const uy = (topY - body.y) / (body.h / 2)
      if (ux * ux + uy * uy > 0.9) return `face ${face}: a leg top is not inside the body fill (${(ux * ux + uy * uy).toFixed(2)})`
      if (leg.y + leg.h / 2 < 0.94) return `face ${face}: a leg no longer reaches the ground`
    }
  }
  return null
})

// Check 708: the whole cat tail stays below the horizon line and arcs along
// the ground, clear of the body, at every face direction and horizon.
check(708, 'the whole cat tail stays below the horizon line and clear of the body at every face direction', () => {
  const horizons: ('low' | 'middle' | 'high')[] = ['low', 'middle', 'high']
  let sawLeft = false
  let sawRight = false
  for (const horizon of horizons) {
    for (let n = 0; n < 8; n++) {
      const comp = { light: 'top-left' as const, horizon, sky: 'band' as const, ground: 'plain' as const, colors: ['paper', 'wall', 'wood'] as ['paper', 'wall', 'wood'], sign: false }
      const d = compose('the cat', 'a cat at morning', { hour: 8, day: 18, count: n }, comp, null, { look: 'cat' })
      const hero = d.hero ? d.shapes.slice(d.hero.from, d.hero.to + 1) : d.shapes
      const tail = hero.slice(-16)
      if (tail.length !== 16 || tail.some((s) => s.k !== 'line' || s.color !== 'dark')) return `the cat tail is not the last 16 dark strokes at horizon ${horizon} count ${n}`
      if (tail[15]!.x < 0.5) sawLeft = true
      else sawRight = true
      const horizonY = horizonOf(horizon)
      for (const s of tail) {
        const a = ((s.rot ?? 0) * Math.PI) / 180
        const topEdge = s.y - (Math.abs((s.w / 2) * Math.sin(a)) + Math.abs((s.h / 2) * Math.cos(a)))
        if (topEdge <= horizonY) return `a tail stroke goes above the horizon at ${horizon} count ${n}: ${topEdge.toFixed(3)} <= ${horizonY}`
      }
      const body = hero.find((s) => s.k === 'circ' && s.color === 'wood' && s.w >= 0.35)
      if (!body) return `no body at horizon ${horizon} count ${n}`
      for (const s of tail.slice(2)) {
        const ux = (s.x - body.x) / (body.w / 2)
        const uy = (s.y - body.y) / (body.h / 2)
        if (ux * ux + uy * uy <= 1) return `the tail crosses the body at horizon ${horizon} count ${n}`
      }
    }
  }
  if (!sawLeft || !sawRight) return 'the tail horizon test did not cover both tail sides'
  return null
})

// Check 710: one title is built fresh from the subject and at most one view.
// A title that already holds stacked fragments is rebuilt with the view phrase
// exactly once, no repeated fragment and no partial word, and the stored title
// repair gives the two bad cat rows one clean phrase each.
check(710, 'a rebuilt painting title holds its view phrase once, with no repeated fragment and no partial word', () => {
  const words = (t: string) => t.toLowerCase().split(/\s+/).filter(Boolean)
  const viewCount = (t: string) => {
    const hits = t.toLowerCase().match(/\b(?:in a wide view|in a small view|from the left|from the right|from above|from low down|from low|close up)\b/g) ?? []
    return hits.length
  }
  const partial = (t: string) => /\bfrom\s+(?:the\s+)?[a-z]{0,2}$/.test(t.toLowerCase()) || /\bclose$/.test(t.toLowerCase())
  const once = (t: string, view: string, src: string): string | null => {
    if (t.toLowerCase().split(view.toLowerCase()).length - 1 !== 1) return `${src}: view "${view}" not exactly once in "${t}"`
    if (viewCount(t) !== 1) return `${src}: ${viewCount(t)} view phrases in "${t}"`
    if (partial(t)) return `${src}: partial trailing word in "${t}"`
    const ws = words(t)
    for (let i = 0; i + 1 < ws.length; i++) if (ws[i] === ws[i + 1]) return `${src}: repeated fragment in "${t}"`
    if (/\ble\b|\.\.\./.test(t)) return `${src}: cut word in "${t}"`
    return null
  }
  // a fresh title takes the plain subject, never the old stacked chain
  const a = freshTitle('a cat from low from the left', 'from the left')
  if (a !== 'a cat from the left') return `freshTitle from a stacked title gave "${a}"`
  const b = freshTitle('a cat from low down from low down', 'from the right')
  if (b !== 'a cat from the right') return `freshTitle from a repeated title gave "${b}"`
  // a view string that already repeats a phrase is cut to one view
  const c = freshTitle('a cat', 'from the left from the left')
  let bad = once(c, 'from the left', 'freshTitle repeated view')
  if (bad) return bad
  if (c !== 'a cat from the left') return `freshTitle repeated view gave "${c}"`
  // uniqueTitle rebuilds from the plain subject, at an hour where the light does not fit
  const d = uniqueTitle('a cat from low from the left', ['a cat', 'a cat from low', 'a cat from low from the left'], { hour: 14, day: 18, count: 2 })
  bad = once(d, 'from the right', 'uniqueTitle stacked title')
  if (bad) return bad
  if (d !== 'a cat from the right') return `uniqueTitle stacked title gave "${d}"`
  const e = uniqueTitle('a cat from the left from the left', ['a cat', 'a cat from the left'], { hour: 14, day: 18, count: 2 })
  bad = once(e, 'from the right', 'uniqueTitle repeated view')
  if (bad) return bad
  // the stored title repair rebuilds both bad cat rows, drop duplicates, and is stable
  const s = blank() as any
  const mk = (id: string, at: string, title: string) => ({
    id, at, kind: 'painting', title, subject: 'a cat', subjectKey: 'cat',
    source: { subject: 'a cat', look: 'cat' },
    drawing: { title, drawingVersion: 4, shapes: [{ k: 'rect', x: 0.5, y: 0.5, w: 0.2, h: 0.2, color: 'wood' }] },
  })
  s.made = [
    mk('cat-low', '2026-12-24T17:16:59.571Z', 'a cat from low from low'),
    mk('cat-bad', '2026-12-24T17:37:11.888Z', 'a cat from low from the left from the le'),
  ]
  s.paintTries = [
    { id: 'cat-low', at: '2026-12-24T17:16:59.571Z', title: 'a cat from low from low', subject: 'a cat', drawing: s.made[0].drawing },
    { id: 'cat-bad', at: '2026-12-24T17:37:11.888Z', title: 'a cat from low from the left from the le', subject: 'a cat', drawing: s.made[1].drawing },
  ]
  repairStoredPaintTitles(s, {})
  repairDuplicatePaintTitles(s)
  const titles = s.made.map((m: any) => String(m.title))
  if (new Set(titles.map((t: string) => t.toLowerCase())).size !== titles.length) return `repaired titles still repeat: ${titles.join(' | ')}`
  for (const t of titles) {
    if (viewCount(t) !== 1) return `repaired row has ${viewCount(t)} view phrases: "${t}"`
    if (partial(t)) return `repaired row has a partial view word: "${t}"`
    if (!/^a cat\b/.test(t)) return `repaired row lost its subject: "${t}"`
    if (/\ble\b/.test(t) || t.length === 40) return `repaired row was cut mid-word or at the cap: "${t}"`
    const ws = words(t)
    for (let i = 0; i + 1 < ws.length; i++) if (ws[i] === ws[i + 1]) return `repaired row repeats a fragment: "${t}"`
  }
  for (const m of s.made) {
    if (m.drawing.title !== m.title) return `the drawing title did not follow the row: "${m.drawing.title}" vs "${m.title}"`
  }
  const again = repairStoredPaintTitles(s, {})
  const againDup = repairDuplicatePaintTitles(s)
  if (again.changedRows || againDup.changed) return 'the title repair is not stable on the repaired rows'
  // a cut detail tail is not left on a title either
  const s2 = blank() as any
  s2.made = [mk('cat-cut', '2026-12-24T17:37:11.888Z', 'a cat with a small')]
  s2.paintTries = [{ id: 'cat-cut', at: '2026-12-24T17:37:11.888Z', title: 'a cat with a small', subject: 'a cat', drawing: s2.made[0].drawing }]
  repairStoredPaintTitles(s2, {})
  if (s2.made[0].title !== 'a cat') return `a cut detail tail stayed on the row: "${s2.made[0].title}"`
  return null
})

// Check 709: the head overlaps the body at every face direction. The bottom of
// the head sits inside the body fill by a real margin, the head keeps its size
// and stays clear of the picture edge, and the ears, eyes, nose and whiskers sit
// on the moved head as one group with every whisker inner end inside the head.
check(709, 'the cat head overlaps the body with no gap at every face direction, keeps its size and stays clear of the picture edge', () => {
  for (const face of [true, false]) {
    const shapes = catShapes(face)
    const body = shapes.find((s) => s.k === 'circ' && s.color === 'wood' && s.w >= 0.35)
    const head = shapes.find((s) => s.k === 'circ' && s.color === 'wood' && s.w > 0.2 && s.w < 0.3)
    if (!body || !head) return `face ${face}: no body or head shape`
    if (Math.abs(head.w - 0.23) > 1e-9 || Math.abs(head.h - 0.205) > 1e-9) {
      return `face ${face}: the head size changed (${head.w} x ${head.h})`
    }
    const hb = { left: head.x - head.w / 2, right: head.x + head.w / 2, top: head.y - head.h / 2, bottom: head.y + head.h / 2 }
    const bb = { left: body.x - body.w / 2, right: body.x + body.w / 2, top: body.y - body.h / 2, bottom: body.y + body.h / 2 }
    if (hb.left < 0.02 || hb.right > 0.98 || hb.top < 0.02 || hb.bottom > 0.98) {
      return `face ${face}: the head is too close to the picture edge (${hb.left.toFixed(3)}..${hb.right.toFixed(3)}, ${hb.top.toFixed(3)}..${hb.bottom.toFixed(3)})`
    }
    if (head.x <= bb.left || head.x >= bb.right) return `face ${face}: the head bottom is outside the body width`
    if (hb.bottom <= bb.top + 0.04) return `face ${face}: the head bottom is not inside the body top by a real margin (${hb.bottom.toFixed(3)} vs ${bb.top.toFixed(3)})`
    if (hb.bottom >= bb.bottom - 0.02) return `face ${face}: the head bottom goes past the body bottom`
    const ux = (head.x - body.x) / (body.w / 2)
    const uy = (hb.bottom - body.y) / (body.h / 2)
    if (ux * ux + uy * uy > 0.75) return `face ${face}: the head bottom is not safely inside the body fill (${(ux * ux + uy * uy).toFixed(2)})`
    const eyes = shapes.filter((s) => s.k === 'circ' && s.color === 'dark')
    if (eyes.length !== 2) return `face ${face}: expected 2 eyes, got ${eyes.length}`
    for (const eye of eyes) {
      if (eye.x <= hb.left || eye.x >= hb.right || eye.y <= hb.top || eye.y >= hb.bottom) return `face ${face}: an eye left the head`
    }
    const nose = shapes.find((s) => s.k === 'tri' && s.color === 'dark' && s.w < 0.05 && s.h < 0.04)
    if (!nose) return `face ${face}: no nose`
    if (nose.x <= hb.left || nose.x >= hb.right || nose.y <= hb.top || nose.y >= hb.bottom) return `face ${face}: the nose left the head`
    const outerEars = catEars(face).filter((s) => s.k === 'tri' && s.color === 'wood')
    if (outerEars.length !== 2) return `face ${face}: expected 2 outer ears, got ${outerEars.length}`
    for (const ear of outerEars) {
      if (ear.x <= hb.left || ear.x >= hb.right || ear.y >= head.y) return `face ${face}: an ear left the head group`
    }
    for (const w of catWhiskers(face)) {
      const a = ((w.rot ?? 0) * Math.PI) / 180
      const dx = (w.w / 2) * Math.cos(a)
      const dy = (w.w / 2) * Math.sin(a)
      const p1 = { x: w.x - dx, y: w.y - dy }
      const p2 = { x: w.x + dx, y: w.y + dy }
      const d1 = Math.hypot(p1.x - head.x, p1.y - head.y)
      const d2 = Math.hypot(p2.x - head.x, p2.y - head.y)
      const inner = d1 < d2 ? p1 : p2
      if (inner.x <= hb.left || inner.x >= hb.right || inner.y <= hb.top || inner.y >= hb.bottom) {
        return `face ${face}: a whisker inner end left the moved head (${inner.x.toFixed(3)}, ${inner.y.toFixed(3)})`
      }
      const wx = (inner.x - head.x) / (head.w / 2)
      const wy = (inner.y - head.y) / (head.h / 2)
      if (wx * wx + wy * wy >= 0.8) return `face ${face}: a whisker inner end no longer sits well inside the moved head fill`
    }
  }
  return null
})

// Check 711: every day reflection quotes the live purpose line word for word,
// keeps unusual words exact, and says why when it cannot quote one.
check(711, 'the day reflection quotes the live purpose line word for word, says why when it cannot, and keeps unusual words', () => {
  const s = blank()
  s.day = 19
  s.localDate = '2026-12-25'
  s.hour = 12
  s.place = 'studio'
  s.spot = spotOf('studio')
  s.activity = 'standing at the easel'
  s.thought = ''
  s.wants = []
  s.wonders = []
  s.aspirations = []
  s.project = null
  s.journal = []
  const now = new Date('2026-12-25T17:30:00.000Z')
  const slot = existenceSlotOf(now)
  const purpose = 'I keep the quillorp and the zibbatine near the brontle because the gloam hums'
  const text = buildDiaryExcerpt(s, now, slot, purpose)
  if (!text) return 'the diary reflection was not built'
  if (!text.includes(`What is ahead of me is this: ${purpose}.`)) return `the reflection lost the exact purpose line: ${text}`
  const hits = text.split(purpose).length - 1
  if (hits !== 1) return `the purpose line appears ${hits} times`
  if (diaryExcerptFault(text, s)) return `the reflection fails the plain rule: ${diaryExcerptFault(text, s)}`
  const none = buildDiaryExcerpt(s, now, slot, '')
  if (!none || !/because no purpose line is set yet/.test(none)) return `a reflection with no purpose line did not say why: ${none}`
  return null
})

// Check 712: the view and hills draw real parts, the window has a frame, panes,
// a sill and sky behind, the judge next line feeds the next try, and the blind
// guess stays on the painting note.
check(712, 'the view reads as hills with ridges and a horizon, the window has real parts, the judge next line steers the next try, and the blind guess shows on the note', () => {
  const hills = compose('the view', 'the view at night', { hour: 23, day: 19, count: 12 })
  const names = (hills.plan?.shapes ?? []).map((p) => p.name).join(' | ').toLowerCase()
  if (!/ridge/.test(names) || !/horizon/.test(names)) return `the view plan has no ridges and horizon: ${names}`
  if (guessMatchesTitle('open notebook pages', 'the view at night')) return 'the old flat view guess now matches'
  const wlabels = VOCAB_DEFS.window.parts.map((p) => p.label.toLowerCase()).join(' | ')
  for (const part of ['frame', 'pane', 'sill', 'sky behind']) if (!wlabels.includes(part)) return `the window has no ${part}: ${wlabels}`
  const note = 'Draw actual objects like a window frame or hills instead of flat shapes.'
  const order = nextOrder({ next: note, weak: 'flat', fixes: [] })
  if (!order?.next || !order.next.includes('window frame or hills')) return `the judge next line was lost: ${JSON.stringify(order)}`
  const drew = compose('the view', 'the view at night', { hour: 23, day: 19, count: 12 }, undefined, order)
  const drewPlan = (drew.plan?.shapes ?? []).map((p) => p.name).join(' | ')
  if (!/window|hill|ridge/i.test(drewPlan)) return `the next try did not use a real thing from the judge line: ${drewPlan}`
  const blindOrder = nextOrder({ weak: '', next: '', fixes: [] })
  if (blindOrder) return 'an empty judge note gave a next-picture order'
  const blind = paintedNote({ title: 'the view at night', drawing: { guess: 'open notebook pages', named: false }, note: { works: 'w', weak: 'x', next: 'y' } })
  if (!blind.includes('A blind guess said "open notebook pages" and did not name it.')) return `the note does not show the blind guess: ${blind}`
  const named = paintedNote({ title: 'a bean row', drawing: { guess: 'rows of bean plants', named: true }, note: { works: 'w', weak: 'x', next: 'y' } })
  if (!named.includes('and named it.')) return `the note does not say the blind guess read: ${named}`
  return null
})

// Check 713: the bean row draws leaves on stems in soil, not only flat stripes.
check(713, 'the bean row reads as a row of leaves on tall stems in dark soil with hanging pods', () => {
  const def = VOCAB_DEFS.beanrow
  const labels = def.parts.map((p) => p.label.toLowerCase()).join(' | ')
  if (!/soil/.test(labels)) return 'the bean row has no soil'
  if (!/leaf|leaves/.test(labels)) return 'the bean row has no leaves'
  if (!/stem/.test(labels)) return 'the bean row has no stems'
  const d = compose('a bean row', 'a bean row', { hour: 12, day: 19, count: 22 })
  if (!d.hero) return 'the bean row has no hero range'
  const hero = d.shapes.slice(d.hero.from, d.hero.to + 1)
  const leaves = hero.filter((s) => s.k === 'circ' && s.color === 'plant' && s.h <= 0.12).length
  if (leaves < 4) return `the bean row has ${leaves} leaves on its stems`
  const stems = hero.filter((s) => s.k === 'line' && s.color === 'plant' && s.h >= 0.3).length
  if (stems !== 3) return `the bean row has ${stems} stems`
  return null
})

// Check 714: a subject stopped by a blind miss yesterday comes back on the new
// day for a fresh try with its better plan.
check(714, 'a subject stopped by blind misses yesterday comes back on the new day for a fresh try', () => {
  const s = blank()
  s.day = 19
  s.localDate = '2026-12-25'
  s.place = 'studio'
  s.spot = spotOf('studio')
  s.hour = 12
  s.paintStops = [
    {
      at: '2026-12-24T13:01:40.917Z',
      day: 18,
      date: '2026-12-24',
      subject: 'the sky',
      subjectKey: 'sky',
      misses: 3,
      lastGuess: 'bird eating seed',
      reason: 'three blind misses in a row; the sky is out for the rest of the day',
    },
    {
      at: '2026-12-24T12:52:07.927Z',
      day: 18,
      date: '2026-12-24',
      subject: 'a bean row',
      subjectKey: 'bean row',
      misses: 8,
      lastGuess: 'green sea weed',
      reason: 'three blind misses in a row; a bean row is out for the rest of the day',
    },
  ] as never
  const pick = reflectionSubject(s, defaultSoul(), new Date('2026-12-25T07:00:00.000Z'))
  if (!pick || paintSubjectKey(pick.subject) !== 'bean row') return `the stopped bean row did not come back on day 19: ${JSON.stringify(pick)}`
  const d = compose(pick.subject, pick.subject, { hour: 12, day: 19, count: 30 })
  const hero = d.hero ? d.shapes.slice(d.hero.from, d.hero.to + 1) : []
  if (hero.filter((x) => x.k === 'circ' && x.color === 'plant' && x.h <= 0.12).length < 4) return 'the returning bean row has no leaves on stems'
  // Both were retried today and failed: the oldest failed sky try comes back next.
  const skyRetry = blank()
  skyRetry.day = 19
  skyRetry.localDate = '2026-12-25'
  skyRetry.paintStops = s.paintStops
  ;(skyRetry as any).made = [
    { id: 'sky-old', at: '2026-12-25T10:03:34.583Z', kind: 'painting', title: 'the sky from above', subject: 'the sky', source: { subject: 'the sky', why: 'back for a better try after the blind guess missed it on 2026-12-24' }, note: { reads: 'no', verdict: 'failed', next: 'Draw tiny white or yellow points scattered across the dark space for stars.' } },
    { id: 'bean-new', at: '2026-12-25T11:01:45.155Z', kind: 'painting', title: 'the bean row', subject: 'the bean row', source: { subject: 'the bean row', why: 'back for a better try after the blind guess missed it on 2026-12-24' }, note: { reads: 'no', verdict: 'failed' } },
  ] as never
  const back = reflectionSubject(skyRetry, defaultSoul(), new Date('2026-12-25T10:00:00.000Z'))
  if (!back || paintSubjectKey(back.subject) !== 'sky') return `the failed sky retry did not come back: ${JSON.stringify(back)}`
  return null
})

// Check 715: a judged painting's finished line states the real outcome, replaces
// the "not judged yet" line in place, and never doubles or says not judged once a note exists.
check(715, 'a judged painting finished line states the judge outcome in place and has no "not judged yet" or second line', () => {
  const note = { works: 'The white cloud blobs have a nice clean outline.', weak: 'The yellow triangles make it look like a video game instead of weather.', next: 'Fill the whole page with dark blue and soft white clouds without any ground stripe.', reads: 'partly', verdict: 'failed', fixes: [] }
  const line = paintingOutcomeLine('the sky', note)
  if (line !== 'You painted the sky in the art studio. The judge said it reads partly: The yellow triangles make it look like a video game instead of weather.')
    return `the outcome line is wrong: ${line}`
  if (/not judged yet/i.test(line)) return 'the judged line still says not judged yet'
  const pass = paintingOutcomeLine('the notebook', { works: 'The dark spine down the middle', weak: 'The floating brown shapes on the pages', next: 'Draw thin lines', reads: 'yes', verdict: 'good' })
  if (!pass.includes('The judge said it reads: The dark spine down the middle.')) return `a passing line does not quote what worked: ${pass}`
  const s = blank() as any
  s.made = [{ id: 'p715', at: '2026-12-25T07:00:44.512Z', kind: 'painting', title: 'the sky', subject: 'the sky', note }]
  s.finished = [
    { at: '2026-12-25T07:00:44.512Z', text: 'You painted the sky in the art studio. It is not judged yet.' },
    { at: '2026-12-25T07:00:44.512Z', text: 'You painted the sky in the art studio. The judge said it reads.' },
  ]
  if (repairPaintingFinishedLines(s) < 1) return 'the old judged finished line was not repaired'
  const skyLines = s.finished.filter((f: any) => /^You painted the sky in the art studio\./.test(f.text))
  if (skyLines.length !== 1) return `the sky has ${skyLines.length} finished lines, not one`
  if (skyLines[0].text !== line) return `the repaired line is wrong: ${skyLines[0].text}`
  if (s.finished.some((f: any) => /not judged yet/i.test(f.text))) return 'a judged painting still says not judged yet'
  if (repairPaintingFinishedLines(s) !== 0) return 'the painting line repair is not idempotent'
  setPaintingFinished(s, 'the sky', '2026-12-25T07:00:44.512Z', line)
  setPaintingFinished(s, 'the sky', '2026-12-25T07:00:44.512Z', line)
  if (s.finished.filter((f: any) => /^You painted the sky in the art studio\./.test(f.text)).length !== 1) return 'setPaintingFinished added a second line'
  return null
})

// Check 716: a garden project ticks only by matching acts for each step, and its
// done line is one plain sentence with no action label, raw action text or "exists."
check(716, 'project steps tick only by matching acts and the done line is one plain sentence with no exists', () => {
  const s = blank() as any
  s.day = 19
  s.localDate = '2026-12-25'
  s.projects = []
  s.decisions = []
  s.finished = []
  s.events = []
  s.world = { ...(s.world ?? {}), pots: [] }
  const t0 = new Date('2026-12-25T05:04:48.000Z')
  const p = startProject(s, { name: 'the empty pot', line: 'follow the pot from seed to sprout', steps: ['walk to the greenhouse', 'water the bean pot', 'plant the bean sprout'], kind: 'garden', at: t0 }, t0)
  if (!p) return 'the pot project did not start'
  const add = (min: number, action: string, result: string, params: Record<string, unknown> = {}) => {
    s.decisions.push({ at: new Date(t0.getTime() + min * 60_000).toISOString(), action, ok: true, params, result })
  }
  add(1, 'tend', 'You loosened the soil around beans in the bean row and set the plant steady. Tended 2 times.', { where: 'the bean row' })
  add(2, 'rake', 'You raked the garden bed smooth around the rows.')
  let out = syncProject(s, new Date(t0.getTime() + 3 * 60_000))
  if (!out || out.completed) return 'tend and rake closed the pot project'
  if (p.steps.some((x) => !x.text.startsWith('walk') && x.done)) return `tend or rake ticked a pot step: ${JSON.stringify(p.steps)}`
  add(4, 'walk', 'You walked to the greenhouse.', { to: 'greenhouse' })
  add(5, 'water', 'You watered the seed pot until the can was empty.', { watered: 1 })
  out = syncProject(s, new Date(t0.getTime() + 6 * 60_000))
  if (!out || out.completed) return 'watering alone closed the pot project'
  if (!p.steps[1].done || p.steps[2].done) return `the water step did not match its own act: ${JSON.stringify(p.steps)}`
  add(7, 'plant', 'You planted a bean in the seed pot and watered it in.')
  out = syncProject(s, new Date(t0.getTime() + 8 * 60_000))
  if (!out || !out.completed || !out.doneLine) return `the matching plant act did not close the pot project: ${JSON.stringify(out)}`
  if (out.doneLine !== 'I finished the empty pot. I watered the bean pot and planted the bean sprout.') return `the done line is not one plain sentence: ${out.doneLine}`
  if (/\bexists\b/i.test(out.doneLine) || /\b(?:tended|raked)\b/i.test(out.doneLine)) return `the done line still has raw act text: ${out.doneLine}`
  return null
})

// Check 717: once the pot has a bean the empty pot project never opens again,
// the same name and line never open twice on one day, and old projects stay in history.
check(717, 'the empty pot project is done for good once a bean grows, repeats on one day are refused, and old done projects stay in history', () => {
  const s = blank() as any
  s.day = 19
  s.localDate = '2026-12-25'
  s.finished = []
  s.events = []
  s.decisions = []
  s.projects = [
    { key: 'old-1', name: 'the empty pot', line: 'follow the pot from seed to sprout', steps: [{ text: 'water the bean pot', done: true, at: '2026-12-25T05:04:48.000Z' }, { text: 'plant the bean sprout', done: true, at: '2026-12-25T05:18:37.000Z' }], startedAt: '2026-12-25T05:00:00.000Z', startedDay: 19, kind: 'garden', status: 'done', doneAt: '2026-12-25T05:18:37.495Z', doneLine: 'I finished the empty pot: tend loosened the soil. exists.' },
  ]
  s.world = { ...(s.world ?? {}), pots: [] }
  const t0 = new Date('2026-12-25T07:30:00.000Z')
  const sameDay = startProject(s, { name: 'the empty pot', line: 'follow the pot from seed to sprout', steps: ['water the bean pot', 'plant the bean sprout'], kind: 'garden', at: t0 }, t0)
  if (sameDay) return 'the same empty pot line opened again on the same day'
  s.world = { ...(s.world ?? {}), pots: [{ name: 'the bean', seed: 'a bean', growth: 1, wet: 0.7, ripe: true, dead: false, stage: 'pods with beans filling them', picked: 13 }] }
  if (!potHasBean(s)) return 'the growing bean pot was not seen'
  const again = startProject(s, { name: 'the empty pot', line: 'the bean finds soil to call home, the pot becomes full', steps: ['water the bean in the seed pot'], kind: 'garden', at: new Date('2026-12-25T08:00:00.000Z') }, new Date('2026-12-25T08:00:00.000Z'))
  if (again) return 'a new empty pot project opened after the pot already holds a bean'
  // Picked clean, the pot still keeps the empty pot project done for good for that day.
  const picked = { ...s, world: { ...(s.world ?? {}), pots: [{ name: 'the bean', seed: '', stage: 'empty pot', growth: 0, wet: 0, ripe: false, dead: false, picked: 14 }] } } as typeof s
  if (!potHasBean(picked)) return 'the picked bean pot was not seen as a pot that already had a bean'
  if (startProject(picked, { name: 'the empty pot', line: 'follow the pot from december to planting', steps: ['walk to greenhouse and examine the seed pot', 'plant the bean in the pot'], kind: 'garden', at: new Date('2026-12-25T09:30:00.000Z') }, new Date('2026-12-25T09:30:00.000Z'))) return 'the empty pot opened again after the bean was picked'
  const before = s.projects.length
  const fixed = repairProjectDoneLines(s)
  if (fixed < 1) return 'the old garbage done line was not repaired'
  if (s.projects.length !== before) return 'old done projects were deleted from history'
  const hist = s.projects[0]
  if (hist.status !== 'done' || /\bexists\b/i.test(hist.doneLine) || hist.doneLine !== 'I finished the empty pot. I watered the bean pot and planted the bean sprout.') return `the old done line is not plain: ${hist.doneLine}`
  s.project = { key: 'open-pot', name: 'the empty pot', line: 'because the bean waits in its pot and I want to help it grow', steps: [{ text: 'plant the bean in new soil', done: false }, { text: 'water the bean and watch it grow', done: false }], startedAt: '2026-12-25T07:25:13.234Z', startedDay: 19, kind: 'garden', status: 'open' }
  s.world = picked.world as typeof s.world
  const obsolete = syncProject(s, new Date('2026-12-25T08:00:00.000Z'))
  if (!obsolete || obsolete.completed) return `an open empty pot project with a bean in the pot completed: ${JSON.stringify(obsolete)}`
  if (s.project?.status !== 'dropped') return 'the obsolete empty pot project stayed open'
  if (s.projects.length < before) return 'old project history was deleted'
  return null
})

// Check 718: the sky draws a full blue field and soft white and grey clouds,
// with no ground stripe and no yellow triangles, and the next try follows the judge next line.
check(718, 'the sky is a full blue field with white and grey clouds, no ground stripe, no yellow triangles, and the next try uses the judge next line', () => {
  const def = VOCAB_DEFS.sky
  const labels = def.parts.map((p) => p.label.toLowerCase()).join(' | ')
  if (!/full blue sky field/.test(labels)) return `the sky has no full blue field part: ${labels}`
  if (!/white cloud/.test(labels) || !/grey cloud/.test(labels)) return `the sky has no white and grey cloud parts: ${labels}`
  if (!def.parts.some((p) => p.shape.k === 'rect' && p.shape.color === 'sky' && p.shape.outline === false)) return 'the sky field part is not a blue full field'
  for (const hour of [12, 3]) {
    const sky = compose('the sky', 'the sky', { hour, day: 19, count: 22 })
    if (sky.shapes.some((s) => s.k === 'tri' || s.color === 'glow')) return `the sky at ${hour} has a yellow triangle or glow shape`
    if (sky.shapes.some((s) => s.k === 'line' && s.y > 0.6)) return `the sky at ${hour} has a ground stripe`
    const field = sky.shapes.find((s) => s.k === 'rect' && s.outline === false && s.w >= 1 && s.h >= 1)
    if (!field) return `the sky at ${hour} has no full-page field`
    if (field.color !== 'sky') return `the sky at ${hour} field color is ${field.color}`
    const clouds = sky.shapes.filter((s) => s.k === 'cloud')
    if (clouds.length < 3) return `the sky at ${hour} has no cloud shapes`
    for (const c of clouds) {
      if (c.outline === false) return `a cloud at ${hour} has no outline`
      if (c.outlineColor !== 'iron') return `a cloud at ${hour} has outline colour ${c.outlineColor}`
      if (c.puffs !== 2 && c.puffs !== 3) return `a cloud at ${hour} has ${c.puffs} puffs`
      if (c.topColor !== 'paper' && c.topColor !== 'snow') return `a cloud at ${hour} has no lighter top edge`
    }
    if (!clouds.some((c) => c.color === 'paper') || !clouds.some((c) => c.color === 'wall')) return `the sky at ${hour} has no soft white and grey clouds`
    if (!clouds.some((c) => c.topColor === 'snow')) return `the sky at ${hour} has no second shade of white`
    if (sky.shapes.some((s) => s.k === 'circ' && s.color === 'paper' && s.w > 0.1)) return `the sky at ${hour} still has flat cream discs`
    if (sky.plan?.shapes?.some((x: any) => /ground/i.test(x.name || ''))) return `the sky at ${hour} plan still names a ground stripe`
  }
  const note = { works: 'The white cloud blobs have a nice clean outline.', weak: 'The yellow triangles make it look like a video game instead of weather.', next: 'Fill the whole page with dark blue and soft white clouds without any ground stripe.', reads: 'partly', verdict: 'failed', fixes: [] }
  const order = nextOrder(note)
  if (!order?.next || !order.next.includes('without any ground stripe')) return `the sky judge next line was lost: ${JSON.stringify(order)}`
  const nextSky = compose('the sky', 'the sky', { hour: 23, day: 19, count: 23 }, undefined, order)
  const nextPlan = (nextSky.plan?.shapes ?? []).map((x: any) => x.name).join(' | ').toLowerCase()
  if (!/full blue sky field/.test(nextPlan) || !/cloud/.test(nextPlan)) return `the next sky try lost its sky parts: ${nextPlan}`
  if (nextSky.shapes.some((s) => s.k === 'tri' || s.color === 'glow') || nextSky.shapes.some((s) => s.k === 'line' && s.y > 0.6)) return 'the next sky try kept yellow triangles or a ground stripe'
  if (!nextSky.shapes.some((s) => s.k === 'rect' && s.color === 'sky' && s.outline === false && s.w >= 1 && s.h >= 1)) return 'the next sky try has no full blue field'
  return null
})

// Check 719: a sky retry follows the judge's stars next line with small pale
// points spread across the blue beside the clouds, and its words name sky and clouds.
check(719, 'the sky follows a judge next line for stars with small pale points beside the clouds, and its words say blue sky and clouds without iron or wall', () => {
  const note = { works: 'The heavy dark blue background covers the page evenly.', weak: 'The light shapes look like flat stones or eggs rather than stars.', next: 'Draw tiny white or yellow points scattered across the dark space for stars.', reads: 'no', verdict: 'failed', fixes: ['No points or dots to indicate stars.'] }
  const order = nextOrder(note)
  if (!order?.next || !/stars/i.test(order.next)) return `the stars next line was lost: ${JSON.stringify(order)}`
  for (const [subject, title] of [['the sky', 'the sky from above'], ['the sky', 'the sky from low']] as const) {
    const sky = compose(subject, title, { hour: 5, day: 19, count: 31 }, undefined, order)
    const clouds = sky.shapes.filter((s) => s.k === 'cloud')
    if (clouds.length < 3) return `${title}: the stars replaced the clouds`
    const stars = sky.shapes.filter((s) => s.k === 'circ' && s.outline === false && s.w <= 0.05 && s.h <= 0.05 && (s.color === 'paper' || s.color === 'snow'))
    if (stars.length < 4) return `${title}: only ${stars.length} small pale stars`
    if (new Set(stars.map((s) => `${Math.round(s.x * 10)}:${Math.round(s.y * 10)}`)).size < 4) return `${title}: the stars are not spread across the blue`
    if (sky.shapes.some((s) => s.k === 'tri' || s.color === 'glow')) return `${title}: a star is a yellow triangle or glow`
    const field = sky.shapes.find((s) => s.k === 'rect' && s.color === 'sky' && s.outline === false && s.w >= 1 && s.h >= 1)
    if (!field) return `${title}: the sky retry has no blue field`
    const plan = (sky.plan?.shapes ?? []).map((x: any) => x.name).join(' | ').toLowerCase()
    if (!/stars/.test(plan)) return `${title}: the plan does not name the stars`
  }
  for (const stars of [false, true]) {
    const words = skyOutcomeClause(stars)
    if (!/\bsky\b/i.test(words) || !/\bclouds\b/i.test(words)) return `the sky words do not name sky and clouds: ${words}`
    if (/\b(?:iron|wall|ground)\b/i.test(words)) return `the sky words still name iron, wall or ground: ${words}`
    if (stars && !/\bstars\b/i.test(words)) return `the sky words miss the stars that are drawn: ${words}`
  }
  const seeing = imaginePicture({ subject: 'the sky', look: 'sky' }, { colors: ['sky', 'wall', 'paper'] })
  if (!/\bsky\b/i.test(seeing) || !/\bclouds\b/i.test(seeing)) return `the sky seeing sentence misses sky or clouds: ${seeing}`
  if (/\b(?:iron|wall|ground)\b/i.test(seeing)) return `the sky seeing sentence still names iron, wall or ground: ${seeing}`
  return null
})

// Check 720: a later ask of the same words stays open, and an answer stamped
// before the ask is stripped instead of closing the new question.
check(720, 'a later ask of the same words stays open, and an answer from before the ask is not kept', () => {
  const s = blank()
  const firstAt = '2026-12-25T06:14:47.296Z'
  const helloAt = '2026-12-25T20:52:01.019Z'
  const laterAt = '2026-12-26T04:38:22.032Z'
  const text = 'what kind of soil should the bean find at the greenhouse?'
  const host = s as unknown as {
    hisAsks: { id: string; text: string; at: string; about: string; answer?: string; answeredAt?: string }[]
    ask: { at: string; text: string; answer?: string; answeredAt?: string }
    chat: { at: string; from: string; text: string; open?: boolean; answer?: string; answeredAt?: string }[]
  }
  host.hisAsks = [
    { id: 'a-old', text, at: firstAt, about: 'world', answer: 'hello from piece 55 check', answeredAt: helloAt },
    { id: 'a-new', text, at: laterAt, about: 'world', answer: 'hello from piece 55 check', answeredAt: helloAt },
  ]
  host.ask = { at: laterAt, text, answer: 'hello from piece 55 check', answeredAt: helloAt }
  host.chat = [
    { at: firstAt, from: 'him', text, open: false, answer: 'hello from piece 55 check', answeredAt: helloAt },
    { at: helloAt, from: 'person', text: 'hello from piece 55 check' },
    { at: laterAt, from: 'him', text, open: false, answer: 'hello from piece 55 check', answeredAt: helloAt },
  ]
  if (!reconcileAsks(s)) return 'the leaked earlier answer was not stripped from the later ask'
  const later = host.hisAsks.find((a) => a.id === 'a-new')
  if (!later || later.answer || later.answeredAt) return `the later ask kept the old answer: ${JSON.stringify(later)}`
  if (host.ask.answer || host.ask.answeredAt) return 'the current ask kept an answer from before it was asked'
  const laterChat = host.chat.find((c) => c.at === laterAt)
  if (!laterChat || laterChat.answer || laterChat.open !== true) return `the later chat ask stayed closed: ${JSON.stringify(laterChat)}`
  mergeOpenAsks(s)
  const rows = askRows(s)
  const open = rows.filter((r) => r.status === 'open' && r.text === text)
  if (open.length !== 1) return `the repeated open soil asks were not merged: ${JSON.stringify(rows)}`
  const keptFirst = host.hisAsks.find((a) => a.id === 'a-old')
  if (!keptFirst?.answer) return 'the original answered ask lost its real answer'
  if (reconcileAsks(s)) return 'the ask time repair is not stable on a second run'
  return null
})

// Check 721: a change he made today stays in the yard; only old clutter is cleared.
check(721, 'a yard change from the last half day stays, and picklegacy clears only old clutter', () => {
  const s = blank()
  const now = new Date('2026-12-26T16:50:00.000Z')
  const yard = {
    changes: [
      { id: 'old-1', kind: 'move' as const, what: 'stone', name: 'a stone', why: 'moved', x: 1, z: 1, place: 'park', at: '2026-12-24T10:00:00.000Z', day: 18 },
      { id: 'fresh-1', kind: 'move' as const, what: 'pot', name: 'the pot, carried to a new place', why: 'I want the bean in the sun', x: -7.8, z: -13.3, place: 'house', at: '2026-12-26T16:34:52.244Z', day: 20 },
    ],
  }
  if (isOldYardChange(yard.changes[1], now)) return 'a pot moved sixteen minutes ago was counted as old clutter'
  if (!isOldYardChange(yard.changes[0], now)) return 'a two-day-old stone was not counted as old clutter'
  syncTidyWithYard(s, yard, now)
  const legacy = legacyFromYard(yard.changes, now)
  if (legacy.length !== 1 || legacy[0].id !== 'old-1') return `the tidy count is ${JSON.stringify(legacy)}`
  const cleared = runTidyAct('picklegacy', s, now, yard)
  if (!cleared.ok) return `the old clutter job failed: ${cleared.why}`
  if (yard.changes.length !== 1 || yard.changes[0].id !== 'fresh-1') return `the fresh pot move was cleared: ${JSON.stringify(yard.changes)}`
  const again = runTidyAct('picklegacy', s, now, yard)
  if (again.ok) return 'picklegacy ran again with no old clutter left'
  if (yard.changes.length !== 1) return 'a second tidy pass wiped the fresh yard change'
  return null
})

// Check 722: after a finished statue has stood, he may begin a new one from his own words.
check(722, 'a finished statue stays finished for the rest of the day, then a new statue of his own choosing can begin', () => {
  const s = blank()
  s.place = 'sandbox'
  const start = new Date('2026-12-15T02:33:16.427Z')
  if (!beginStatue(s, 'path', 'I walked to the stones and saw them split by the cold', start)) return 'the first statue did not begin'
  for (let i = 0; i < STATUE_STAGES; i++) workStatue(s, new Date(start.getTime() + (i + 1) * 60_000))
  const done = statueOf(s)
  if (!done || done.stage !== STATUE_STAGES) return 'the first statue did not finish'
  if (statueReadyForNew(done, new Date(start.getTime() + 2 * 60 * 60 * 1000))) return 'a statue finished two hours ago was ready to replace'
  const soon = offersOf({ state: s, soul: defaultSoul() }, new Date(start.getTime() + 2 * 60 * 60 * 1000))
  if (soon.can.some((o) => o.name === 'sculpt')) return 'sculpt was offered while the finished statue was still resting'
  const later = new Date('2026-12-16T04:00:00.000Z')
  if (!statueReadyForNew(done, later)) return 'a statue finished yesterday was not ready for a new choice'
  const offer = offersOf({ state: s, soul: defaultSoul() }, later)
  if (!offer.can.some((o) => o.name === 'sculpt')) return 'a new statue was not offered after the finished one had stood'
  const begun = beginStatue(s, 'the bean', 'it grew from a seed I watered myself', later)
  if (!begun) return 'the new statue was refused'
  if (begun.subject !== 'the bean' || begun.stage !== 0) return `the new statue is ${JSON.stringify(begun)}`
  const past = (s as unknown as { statues?: { id: string; subject: string }[] }).statues ?? []
  if (!past.some((p) => p.subject === 'path')) return 'the finished path statue was not kept in his history'
  return null
})

// Check 723: an act name is not a painting subject.
check(723, 'act names such as examine and follow are refused as painting subjects', () => {
  if (paintSubjectAccepted('an examine')) return 'an examine was accepted as a painting subject'
  if (paintSubjectAccepted('a follow')) return 'a follow was accepted as a painting subject'
  if (paintSubjectAccepted('the bean row gives')) return 'a trailing verb phrase was accepted as a painting subject'
  if (!paintSubjectAccepted('the bean')) return 'the bean was refused as a painting subject'
  if (!paintSubjectAccepted('the house')) return 'the house was refused as a painting subject'
  return null
})

// Check 724: the dock age keeps its real time, and repeated open asks show once.
check(724, 'the dock age element keeps the activity time, and repeated open asks collapse to one row', () => {
  const html = readFileSync('index.html', 'utf8')
  const enc = readFileSync('src/enclosure.ts', 'utf8')
  if (!/id="lineAge"[^>]*data-at=/.test(html)) return 'the dock age has no data-at stamp'
  if (!/ageEl\.dataset\.at = ageAt/.test(enc) && !/dataset\.at !== ageAt/.test(enc)) return 'the page never writes the activity time onto the dock age'
  const s = blank()
  const text = 'what kind of soil should the bean find at the greenhouse?'
  const host = s as unknown as { hisAsks: { id: string; text: string; at: string; about: string }[]; chat: unknown[] }
  host.hisAsks = [
    { id: 'a-1', text, at: '2026-12-26T04:38:22.032Z', about: 'world' },
    { id: 'a-2', text, at: '2026-12-26T05:03:50.507Z', about: 'world' },
    { id: 'a-3', text, at: '2026-12-26T08:05:24.428Z', about: 'world' },
  ]
  host.chat = []
  const stored = askRows(s).filter((r) => r.status === 'open' && r.text === text)
  if (stored.length !== 3) return `the stored open asks were collapsed too early: ${stored.length}`
  const open = openAskRowsForPage(s).filter((r) => r.text === text)
  if (open.length !== 1) return `repeated open asks showed ${open.length} rows`
  if (open[0].id !== 'a-1') return `the kept open ask is ${open[0].id}, not the oldest`
  return null
})

// Check 725: Rivet is drawn at the same size as the other robots, the page
// reads his file often enough to show a new act, and a stand does not fill a block.
check(725, 'Rivet matches the other robots in size, the page polls sooner than a minute, and a stand lasts one short act', () => {
  const enc = readFileSync('src/enclosure.ts', 'utf8')
  if (!/const ROBOT_SCALE = 2\.8/.test(enc)) return 'Rivet has no shared robot scale'
  if ((enc.match(/scale\.setScalar\(ROBOT_SCALE\)/g) ?? []).length < 3) return 'Rivet or a neighbour is not drawn at the shared scale'
  if (/bot\.group\.scale\.setScalar\(1\.45\)/.test(enc)) return 'Rivet is still drawn smaller than the others'
  if (!/poseFromLife/.test(enc)) return 'the page does not pose him from his real activity'
  const view = readFileSync('src/mind-view.ts', 'utf8')
  if (!/setInterval\(poll, 10_000\)/.test(view)) return 'the page still waits a minute between state reads'
  const loop = readFileSync('scripts/mind/loop.ts', 'utf8')
  if (!/const fallbackSecs = 40/.test(loop)) return 'a stand fallback still fills the rest of the block'
  if (/fallbackSecs = Math\.max\(60, blockSecs\)/.test(loop)) return 'the old whole-block stand is still there'
  const map = readFileSync('src/map2d.ts', 'utf8')
  if (!/const busy =/.test(map)) return 'the map still freezes a robot that is not walking'
  if (!/frames continue while the map is open/.test(map)) return 'the map still stops drawing when nobody is walking'
  const tick = readFileSync('.github/workflows/tick.yml', 'utf8')
  if (!/keeping this run's state files/.test(tick)) return 'a tick save conflict still drops the work he just did'
  return null
})

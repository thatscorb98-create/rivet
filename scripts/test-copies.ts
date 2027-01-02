/**
 * Piece 83 checks: stored gallery, copies that need a real seen painting and a
 * real cause, own versions that really differ, copy take-lines told at most two
 * hops, mind changes with before/after and real rate limits, cult rite break or
 * leave, v6 to v7 migration and every cap.
 */
import assert from 'node:assert/strict'
import type { CreatureState, Drawing, GalleryEntry, MindChange, PaintingCopy } from '../shared/types'
import {
  changeMind,
  copyPainting,
  enforcePiece83Caps,
  ensurePiece83,
  lookAtGallery,
  MAX_COPIES,
  MAX_COPY_TELLS,
  MAX_GALLERY,
  MAX_GALLERY_LOOKS,
  MAX_MIND_CHANGES,
  measureDrawingDifference,
  resolveMindCause,
  tellCopy,
} from './mind/copies'
import { ensurePiece78 } from './mind/ideas'
import { ensurePiece79 } from './mind/politics'
import { ensurePiece80 } from './mind/belief'
import { ensurePiece81, ensurePiece82 } from './mind/computer'

const DAY = 23
const T0 = new Date('2026-12-29T10:20:00Z')
const ISO = T0.toISOString()
const atDay = (day: number, hour = 10): Date => new Date(`2026-12-${String(day + 5).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00Z`)

const drawing = (title: string, colorA: 'sky' | 'plant' | 'cloth' = 'sky', colorB: 'glow' | 'wood' | 'sea' = 'glow'): Drawing => ({
  title,
  drawingVersion: 4,
  shapes: [
    { k: 'rect', x: 0.5, y: 0.7, w: 0.8, h: 0.32, color: colorA, outline: false },
    { k: 'circ', x: 0.28, y: 0.28, w: 0.2, h: 0.2, color: colorB },
    { k: 'line', x: 0.5, y: 0.48, w: 0.6, h: 0.02, color: 'dark', outline: false },
  ],
})

const painting = (id: string, title: string, subject: string, caption?: string, colorA: 'sky' | 'plant' | 'cloth' = 'sky') => ({
  id,
  at: ISO,
  kind: 'painting' as const,
  title,
  subject,
  caption,
  drawing: drawing(title, colorA),
  place: 'artstudio',
})

const shelves = () => ({ DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] })

const fresh = (over: Partial<CreatureState> = {}): CreatureState =>
  ({
    version: 6,
    name: 'Rivet',
    day: DAY,
    hour: 10,
    localDate: '2026-12-29',
    lastTick: ISO,
    place: 'artstudio',
    sleeping: false,
    memory: [],
    neighbours: [
      { id: 'cog', name: 'Cog', colour: 'brass', place: 'artstudio', shelves: shelves() },
      { id: 'pip', name: 'Pip', colour: 'blue', place: 'greenhouse', shelves: shelves() },
      { id: 'moss', name: 'Moss', colour: 'green', place: 'garden', shelves: shelves() },
      { id: 'ruby', name: 'Ruby', colour: 'red', place: 'pond', shelves: shelves() },
    ],
    robotEvents: [],
    showings: [],
    ideas: [],
    circles: [],
    rules: [],
    customs: [],
    beliefs: [],
    cults: [],
    societyHistory: [],
    computer: {
      at: null,
      waiting: [],
      screen: null,
      questions: [],
      sessions: [],
      learnings: [],
      tells: [],
      disagreements: [],
      screenHistory: [],
      lastQuestionDay: {},
    },
    made: [
      painting('painting-pip-1', 'the pond at morning', 'the pond', 'the pond at morning', 'sky'),
      painting('painting-rivet-1', 'the bean row', 'the bean row', 'the bean row in the evening', 'plant'),
    ],
    ...over,
  }) as unknown as CreatureState

const circle = () => ({
  id: 'circle-1',
  at: ISO,
  day: DAY,
  name: 'The Pond Circle',
  ideaId: 'idea-1',
  ideaWords: 'the pond looks best at night',
  members: ['Moss', 'Pip'],
  custom: 'we check the pond together',
  category: 'pond' as const,
  subject: 'the pond',
  status: 'live' as const,
  left: [],
  customs: [],
})

const custom = (over: Record<string, unknown> = {}) => ({
  id: 'custom-1',
  circleId: 'circle-1',
  circleName: 'The Pond Circle',
  words: 'we check the pond together',
  place: 'pond',
  placeLabel: 'the pond',
  category: 'pond' as const,
  kindKey: 'job:pond:check',
  members: ['Moss', 'Pip'],
  memberCount: 2,
  firstDay: 22,
  lastDay: 23,
  count: 2,
  days: [22, 23],
  status: 'live' as const,
  createdDay: 22,
  occurrences: [],
  refs: [],
  left: [],
  ...over,
})

const cult = () => ({
  id: 'cult-1',
  circleId: 'circle-1',
  beliefId: 'belief-1',
  name: 'The Pond Circle',
  at: ISO,
  day: DAY,
  formedDay: DAY,
  status: 'live' as const,
  members: ['Moss', 'Pip'],
  left: [],
  rites: [
    {
      id: 'rite-1',
      customId: 'custom-1',
      words: 'we check the pond together',
      place: 'pond',
      placeLabel: 'the pond',
      category: 'pond' as const,
      status: 'live' as const,
      kept: [],
      missed: [],
      conflicts: [],
      refs: [],
      breaks: [],
    },
  ],
  checkedDay: DAY,
  refs: [],
})

const belief = () => ({
  id: 'belief-1',
  circleId: 'circle-1',
  at: ISO,
  day: DAY,
  words: 'We hold it true that "we check the pond together".',
  customIds: ['custom-1'],
  customs: ['we check the pond together'],
  status: 'live' as const,
  support: 2,
  disagree: 0,
  memberCount: 2,
  positions: [
    { name: 'Moss', at: ISO, day: DAY, stance: 'agree' as const, why: 'I saw it with Pip', refs: [] },
    { name: 'Pip', at: ISO, day: DAY, stance: 'agree' as const, why: 'I saw it with Moss', refs: [] },
  ],
  formedDay: DAY,
  refs: [],
})

const idea = () => ({
  id: 'idea-1',
  at: ISO,
  day: 22,
  by: 'Moss',
  words: 'we should paint the pond at night',
  why: 'I painted the pond',
  subjectKey: 'pond:the-pond',
  subject: 'the pond',
  category: 'pond' as const,
  sourceKind: 'painting' as const,
  holders: [{ name: 'Moss', at: ISO, words: 'I want to paint the pond at night', creditedTo: 'Moss' }],
  objections: [],
  ignored: [],
  active: true,
  dropped: [],
})

const socialState = (over: Partial<CreatureState> = {}): CreatureState =>
  fresh({
    circles: [circle()],
    customs: [custom()],
    beliefs: [belief()],
    cults: [cult()],
    ideas: [idea()],
    rules: [
      {
        id: 'rule-1',
        at: ISO,
        day: 22,
        by: 'Pip',
        words: 'we keep the pond quiet',
        why: 'the pond is for quiet sitting',
        subjectKey: 'pond:the-pond',
        subject: 'the pond',
        category: 'pond',
        status: 'passed',
        votes: [],
        tally: { yes: 3, no: 0, none: 0, voted: 3 },
        decidedAt: ISO,
        decidedDay: 22,
        passedDay: 22,
        followed: [],
        broken: [{ at: ISO, day: DAY, name: 'Moss', text: 'Moss broke the rule "we keep the pond quiet" at the pond.' }],
      },
    ],
    computer: {
      at: null,
      waiting: [],
      screen: null,
      questions: [],
      sessions: [],
      learnings: [
        {
          id: 'l-1',
          robot: 'Moss',
          at: ISO,
          day: DAY,
          sessionId: 's-1',
          questionId: 'q-1',
          question: 'why is the pond quiet?',
          words: 'I read on "Pond" that the pond is quiet at night.',
          excerpt: 'The pond is quiet at night.',
          url: 'https://en.wikipedia.org/wiki/Pond',
          title: 'Pond',
          fetchedAt: ISO,
          httpStatus: 200,
          outcome: 'answered',
          refs: [],
        },
        {
          id: 'l-2',
          robot: 'Pip',
          at: ISO,
          day: DAY,
          sessionId: 's-2',
          questionId: 'q-2',
          question: 'what lives in the pond?',
          words: 'I read on "Pond life" that frogs live in the pond.',
          excerpt: 'Frogs live in the pond.',
          url: 'https://en.wikipedia.org/wiki/Pond_life',
          title: 'Pond life',
          fetchedAt: ISO,
          httpStatus: 200,
          outcome: 'answered',
          refs: [],
        },
      ],
      tells: [
        {
          id: 'tell-1',
          at: ISO,
          day: DAY,
          from: 'Pip',
          to: 'Moss',
          hop: 1,
          learningId: 'l-2',
          rootLearningId: 'l-2',
          originRobot: 'Pip',
          sessionId: 's-2',
          questionId: 'q-2',
          words: 'I told Moss what I read on "Pond life": "Frogs live in the pond."',
          excerpt: 'Frogs live in the pond.',
          url: 'https://en.wikipedia.org/wiki/Pond_life',
          title: 'Pond life',
          chain: [{ hop: 1, from: 'Pip', to: 'Moss', at: ISO, day: DAY, pageUrl: 'https://en.wikipedia.org/wiki/Pond_life', pageTitle: 'Pond life', tellId: 'tell-1' }],
          refs: [],
        },
      ],
      disagreements: [
        {
          id: 'disagree-1',
          at: ISO,
          day: DAY,
          topic: 'the pond at night',
          a: { robot: 'Moss', learningId: 'l-1', words: 'The pond is quiet at night.', excerpt: 'The pond is quiet at night.', url: 'https://en.wikipedia.org/wiki/Pond', title: 'Pond', at: ISO },
          b: { robot: 'Pip', learningId: 'l-2', words: 'Frogs are loud in the pond.', excerpt: 'Frogs are loud in the pond.', url: 'https://en.wikipedia.org/wiki/Pond_life', title: 'Pond life', at: ISO },
          holds: [
            { name: 'Moss', holds: 'a', why: 'I read it on Pond', at: ISO },
            { name: 'Pip', holds: 'b', why: 'I read it on Pond life', at: ISO },
          ],
          refs: [],
        },
      ],
      screenHistory: [],
      lastQuestionDay: {},
    },
    ...over,
  })

/* ------------------------------------------------------------------ run ---- */
export function run(): void {
  // 1. Every painting is kept with maker, day, hour, shapes, colours and caption.
  {
    const s = fresh()
    assert.equal(ensurePiece83(s, T0), true, 'v6 file migrates to v7')
    assert.equal(s.version, 7, 'version is bumped to 7')
    assert.equal(s.gallery!.length, 2, 'both made paintings are in the gallery')
    const pip = s.gallery!.find((g) => g.paintingId === 'painting-pip-1')!
    assert.equal(pip.by, 'Pip', 'maker is kept from the real painting id')
    assert.equal(pip.day, DAY, 'day is kept')
    assert.equal(pip.hour, 10, 'hour is kept')
    assert.equal(pip.caption, 'the pond at morning', 'own caption is kept')
    assert.equal(pip.shapeCount, 3, 'shape count is stored')
    assert.deepEqual(pip.colors.sort(), ['dark', 'glow', 'sky'], 'colours are stored')
    assert.deepEqual(pip.drawing.shapes, painting('painting-pip-1', 'the pond at morning', 'the pond').drawing.shapes, 'stored picture shapes are kept exactly')
    assert.equal(pip.drawing.shapes.length, 3, 'stored picture is shown from the gallery record')
    assert.equal(ensurePiece83(s, T0), false, 'migrated state is left alone on a second pass')
  }

  // 2. Copying needs a really seen painting and a real cause.
  {
    const s = fresh()
    ensurePiece83(s, T0)
    const noShow = copyPainting(s, { by: 'Moss', originalPaintingId: 'painting-pip-1', source: { kind: 'showing', id: 'showing-1' }, at: T0 })
    assert.equal(noShow.copy, null, 'no copy without a real showing')
    assert.match(noShow.why, /not really seen|no real/, 'refusal names the missing seen painting')
    const noLook = copyPainting(s, { by: 'Moss', originalPaintingId: 'painting-pip-1', source: { kind: 'gallery' }, at: T0 })
    assert.equal(noLook.copy, null, 'no copy from the gallery without a real look')
    assert.equal(s.copies!.length, 0, 'nothing stored without a real seen painting')
    const refusedShowing: CreatureState = fresh({
      showings: [
        {
          id: 'showing-refused',
          at: ISO,
          day: DAY,
          from: 'Pip',
          to: 'Moss',
          paintingId: 'painting-pip-1',
          title: 'the pond at morning',
          subject: 'the pond',
          subjectKey: 'pond:the-pond',
          category: 'pond',
          place: 'greenhouse',
          placeLabel: 'greenhouse',
          outcome: 'refused',
          reaction: 'none',
        },
      ],
    })
    const refused = copyPainting(refusedShowing, { by: 'Moss', originalPaintingId: 'painting-pip-1', source: { kind: 'showing', id: 'showing-refused' }, at: T0 })
    assert.equal(refused.copy, null, 'a refused showing is not a real seen painting')
    const own = (() => {
      const look = lookAtGallery(s, { by: 'Pip', paintingId: 'painting-pip-1', at: T0 })
      assert.ok(look.look, 'a gallery look is recorded for a real painting')
      return copyPainting(s, { by: 'Pip', originalPaintingId: 'painting-pip-1', source: { kind: 'gallery', id: look.look!.id }, at: T0 })
    })()
    assert.equal(own.copy, null, 'a robot cannot copy its own painting')
    const looked = fresh()
    ensurePiece83(looked, T0)
    const look = lookAtGallery(looked, { by: 'Cog', paintingId: 'painting-pip-1', at: T0 })
    assert.ok(look.look, 'real gallery look recorded')
    const copy = copyPainting(looked, { by: 'Cog', originalPaintingId: 'painting-pip-1', source: { kind: 'gallery', id: look.look!.id }, at: T0 })
    assert.ok(copy.copy, 'a real gallery look lets a robot copy the painting')
    assert.equal(copy.copy!.source.kind, 'gallery', 'copy records the gallery look cause')
    assert.equal(copy.copy!.source.id, look.look!.id, 'copy cause refs the real look id')
    const shown: CreatureState = fresh({
      showings: [
        {
          id: 'showing-1',
          at: ISO,
          day: DAY,
          from: 'Pip',
          to: 'Moss',
          paintingId: 'painting-pip-1',
          title: 'the pond at morning',
          subject: 'the pond',
          subjectKey: 'pond:the-pond',
          category: 'pond',
          place: 'greenhouse',
          placeLabel: 'greenhouse',
          outcome: 'shown',
          saw: 'water',
          likes: true,
          change: 'add reeds',
          response: 'I see water. I like it.',
          reaction: 'none',
        },
      ],
    })
    const fromShow = copyPainting(shown, { by: 'Moss', originalPaintingId: 'painting-pip-1', source: { kind: 'showing', id: 'showing-1' }, at: T0 })
    assert.ok(fromShow.copy, 'a real showing lets a robot copy the painting')
    assert.equal(fromShow.copy!.source.kind, 'showing', 'copy records the showing cause')
    assert.equal(fromShow.copy!.source.id, 'showing-1', 'copy cause refs the real showing id')
    assert.equal(fromShow.copy!.originalBy, 'Pip', 'copy records who made the original')
    assert.equal(fromShow.copy!.day, DAY, 'copy records its day')
  }

  // 3. One copy a day; a copy is its own and differs in measured shapes and colours.
  {
    const s = fresh({
      showings: [
        {
          id: 'showing-1',
          at: ISO,
          day: DAY,
          from: 'Pip',
          to: 'Moss',
          paintingId: 'painting-pip-1',
          title: 'the pond at morning',
          subject: 'the pond',
          subjectKey: 'pond:the-pond',
          category: 'pond',
          place: 'greenhouse',
          placeLabel: 'greenhouse',
          outcome: 'shown',
          saw: 'water',
          likes: true,
          change: 'add reeds',
          response: 'I see water. I like it.',
          reaction: 'none',
        },
      ],
    })
    ensurePiece83(s, T0)
    const first = copyPainting(s, { by: 'Moss', originalPaintingId: 'painting-pip-1', source: { kind: 'showing', id: 'showing-1' }, at: T0 })
    assert.ok(first.copy, 'first copy works')
    const c = first.copy!
    assert.ok(c.difference.shapesDiffer > 0, 'stored difference shows shapes differ')
    assert.ok(c.difference.colorsDiffer > 0, 'stored difference shows colours differ')
    assert.deepEqual(c.difference, measureDrawingDifference(s.gallery!.find((g) => g.paintingId === 'painting-pip-1')!.drawing, c.drawing), 'stored difference matches the real measured difference')
    assert.notDeepEqual(c.drawing.shapes, s.gallery!.find((g) => g.paintingId === 'painting-pip-1')!.drawing.shapes, 'copy is not a duplicate of the original picture')
    assert.equal(c.subject, 'the garden bed', 'copy uses the copier own subject')
    assert.ok(c.takeLine.includes('"the pond at morning"'), 'take-line quotes the original caption')
    assert.ok(!/beautiful picture/i.test(c.takeLine), 'take-line is not a generic line')
    assert.ok(c.takeLine.includes(String(c.difference.shapesDiffer)), 'take-line names the measured shape change')
    assert.ok(c.takeLine.includes(String(c.difference.colorsDiffer)), 'take-line names the measured colour change')
    const second = copyPainting(s, { by: 'Moss', originalPaintingId: 'painting-pip-1', source: { kind: 'showing', id: 'showing-1' }, at: T0 })
    assert.equal(second.copy, null, 'one copy a day is the limit')
    assert.match(second.why, /already copied/, 'refusal says the daily copy was already made')
    s.day = 24
    const look = lookAtGallery(s, { by: 'Moss', paintingId: 'painting-pip-1', at: atDay(24) })
    const nextDay = copyPainting(s, { by: 'Moss', originalPaintingId: 'painting-pip-1', source: { kind: 'gallery', id: look.look!.id }, at: atDay(24) })
    assert.ok(nextDay.copy, 'a new day allows another copy')
    assert.equal(nextDay.copy!.day, 24, 'new copy records the new day')
    // identical first draft is repainted with its own choices
    const ruby = fresh()
    ensurePiece83(ruby, T0)
    const rlook = lookAtGallery(ruby, { by: 'Ruby', paintingId: 'painting-pip-1', at: T0 })
    const original = ruby.gallery!.find((g) => g.paintingId === 'painting-pip-1')!.drawing
    const draft = JSON.parse(JSON.stringify(original)) as Drawing
    const repainted = copyPainting(ruby, {
      by: 'Ruby',
      originalPaintingId: 'painting-pip-1',
      source: { kind: 'gallery', id: rlook.look!.id },
      at: T0,
      draft,
    })
    assert.ok(repainted.copy, 'identical draft still yields a saved copy after repaint')
    assert.equal(repainted.copy!.repainted, true, 'identical copy records that it was repainted')
    assert.match(repainted.copy!.repaintedNote || '', /identical/, 'record says the copy came out identical')
    assert.ok(repainted.copy!.difference.shapesDiffer > 0 && repainted.copy!.difference.colorsDiffer > 0, 'repainted copy differs in shapes and colours')
    assert.equal(repainted.copy!.subject, 'the pond', 'Rubys own subject is used')
  }

  // 4. Copy take-line can be told under the piece 81 hop rules.
  {
    const s = fresh()
    ensurePiece83(s, T0)
    const look = lookAtGallery(s, { by: 'Cog', paintingId: 'painting-pip-1', at: T0 })
    const copy = copyPainting(s, { by: 'Cog', originalPaintingId: 'painting-pip-1', source: { kind: 'gallery', id: look.look!.id }, at: T0 }).copy!
    const hop1 = tellCopy(s, copy.id, 'Cog', 'Moss', atDay(23, 11))
    assert.ok(hop1.tell, 'origin tells copy story at hop 1')
    assert.equal(hop1.tell!.hop, 1, 'first telling is hop 1')
    assert.ok(hop1.tell!.words.includes('the pond at morning'), 'telling quotes the original caption')
    const back = tellCopy(s, hop1.tell!.id, 'Moss', 'Cog', atDay(23, 11))
    assert.equal(back.tell, null, 'copy story is not told back to its maker')
    const again = tellCopy(s, hop1.tell!.id, 'Cog', 'Moss', atDay(23, 11))
    assert.equal(again.tell, null, 'a robot is not told the same copy story twice')
    const notHeard = tellCopy(s, hop1.tell!.id, 'Ruby', 'Pip', atDay(23, 11))
    assert.equal(notHeard.tell, null, 'a robot that did not hear it cannot pass it on')
    const hop2 = tellCopy(s, hop1.tell!.id, 'Moss', 'Ruby', atDay(23, 12))
    assert.ok(hop2.tell, 'a listener can pass the copy story on at hop 2')
    assert.equal(hop2.tell!.hop, 2, 'second telling is hop 2')
    assert.equal(hop2.tell!.chain.length, 2, 'two-hop chain is stored')
    const hop3 = tellCopy(s, hop2.tell!.id, 'Ruby', 'Pip', atDay(23, 13))
    assert.equal(hop3.tell, null, 'copy story stops after two hops')
    assert.match(hop3.why, /two hops/, 'refusal explains the two-hop limit')
    assert.equal(s.copyTells!.length, 2, 'only the two real tellings are stored')
  }

  // 5. Mind changes need a real cause, store before and after, and obey rate limits.
  {
    const s = socialState()
    ensurePiece83(s, T0)
    const beforeCount = s.mindChanges!.length
    const empty = changeMind(s, { who: 'Moss', kind: 'belief-flip', targetId: 'belief-1', cause: { kind: 'page-read', refId: 'missing' }, at: T0 })
    assert.equal(empty.change, null, 'a mind change with no real cause is refused')
    assert.equal(s.mindChanges!.length, beforeCount, 'refused change is not stored')
    const wrongOwner = changeMind(s, { who: 'Moss', kind: 'idea-drop', targetId: 'idea-1', cause: { kind: 'page-read', refId: 'l-2' }, at: T0 })
    assert.equal(wrongOwner.change, null, 'a page read by another robot is not a real cause for this robot')
    const flipped = changeMind(s, {
      who: 'Moss',
      kind: 'belief-flip',
      targetId: 'belief-1',
      why: 'the pond page showed me it is quiet at night',
      cause: { kind: 'page-read', refId: 'l-1' },
      at: T0,
    })
    assert.ok(flipped.change, 'belief flip with a real page read is stored')
    const ch = flipped.change!
    assert.ok(ch.before.includes('agreed'), 'before position is stored')
    assert.ok(ch.after.includes('disagree'), 'after position is stored')
    assert.equal(ch.day, DAY, 'change day is stored')
    assert.equal(ch.cause.kind, 'page-read', 'cause kind is stored')
    assert.equal(ch.cause.refId, 'l-1', 'cause event id is stored')
    assert.equal(ch.why, 'the pond page showed me it is quiet at night', 'reason is stored')
    const pos = s.beliefs![0].positions.find((p) => p.name === 'Moss')!
    assert.equal(pos.stance, 'disagree', 'belief position really switched agree to disagree')
    const sameDay = changeMind(s, { who: 'Moss', kind: 'idea-drop', targetId: 'idea-1', cause: { kind: 'telling', refId: 'tell-1' }, at: T0 })
    assert.equal(sameDay.change, null, 'one mind change a day is the limit')
    assert.match(sameDay.why, /already changed/, 'refusal says one change a day was used')
    s.day = 24
    const dropped = changeMind(s, { who: 'Moss', kind: 'idea-drop', targetId: 'idea-1', why: 'the pond is enough without a night painting', cause: { kind: 'telling', refId: 'tell-1' }, at: atDay(24) })
    assert.ok(dropped.change, 'idea can be dropped next day for a real telling')
    assert.ok(!s.ideas![0].holders.some((h) => h.name === 'Moss'), 'idea holder is really removed')
    assert.equal(s.ideas![0].dropped!.length, 1, 'dropped reason stays on the idea')
    assert.ok(dropped.change!.before.includes('pushed') || dropped.change!.before.includes('held'), 'idea before is stored')
    assert.ok(dropped.change!.after.includes('dropped'), 'idea after is stored')
    s.day = 25
    const tooSoon = changeMind(s, { who: 'Moss', kind: 'belief-flip', targetId: 'belief-1', cause: { kind: 'page-read', refId: 'l-1' }, at: atDay(25) })
    assert.equal(tooSoon.change, null, 'same thing cannot change twice within 3 days')
    assert.match(tooSoon.why, /same thing/, 'refusal names the 3-day cooldown')
    s.day = 26
    const threeDaysLater = changeMind(s, { who: 'Moss', kind: 'belief-flip', targetId: 'belief-1', cause: { kind: 'page-read', refId: 'l-1' }, at: atDay(26) })
    assert.ok(threeDaysLater.change, 'same thing can change after three full days')
    assert.equal(s.beliefs![0].positions.find((p) => p.name === 'Moss')!.stance, 'agree', 'belief flipped back after cooldown')
    assert.equal(s.mindChanges!.length, 3, 'old changes stay in history')
    assert.ok(s.mindChanges!.every((c) => c.before && c.after && c.why && c.cause && c.day > 0), 'every stored change has before, after, reason, cause and day')
  }

  // 6. Other turns: disagreement switch, custom left, cult rite break / leave and every cause kind.
  {
    const s = socialState()
    ensurePiece83(s, T0)
    for (const [kind, refId] of [
      ['disagreement', 'disagree-1'],
      ['telling', 'tell-1'],
      ['rule-passed', 'rule-1'],
      ['rule-broken', 'rule-1'],
      ['page-read', 'l-1'],
    ] as const) {
      const resolved = resolveMindCause(s, 'Moss', { kind, refId })
      assert.ok(resolved.cause, `real cause kind is accepted: ${kind}`)
    }
    const copyCauseState = socialState()
    ensurePiece83(copyCauseState, T0)
    const look = lookAtGallery(copyCauseState, { by: 'Moss', paintingId: 'painting-pip-1', at: T0 })
    const copy = copyPainting(copyCauseState, { by: 'Moss', originalPaintingId: 'painting-pip-1', source: { kind: 'gallery', id: look.look!.id }, at: T0 }).copy!
    assert.ok(resolveMindCause(copyCauseState, 'Moss', { kind: 'copy', refId: copy.id }).cause, 'a copy made by the robot is a real cause')
    // disagreement switch
    const switched = changeMind(s, { who: 'Pip', kind: 'disagreement-switch', targetId: 'disagree-1', why: 'the other page sounds right', cause: { kind: 'rule-passed', refId: 'rule-1' }, at: T0 })
    assert.ok(switched.change, 'disagreement page switch is stored')
    assert.ok(switched.change!.before.includes('Pond life'), 'before page is stored')
    assert.ok(switched.change!.after.includes('Pond'), 'after page is stored')
    assert.equal(s.computer!.disagreements[0].holds.find((h) => h.name === 'Pip')!.holds, 'a', 'page position really switched b to a')
    // custom left
    s.day = 24
    const left = changeMind(s, { who: 'Pip', kind: 'custom-left', targetId: 'custom-1', why: 'I do not want to check it any more', cause: { kind: 'disagreement', refId: 'disagree-1' }, at: atDay(24) })
    assert.ok(left.change, 'custom left is stored')
    assert.ok(left.change!.before.includes('kept the custom'), 'custom before is stored')
    assert.ok(left.change!.after.includes('left the custom'), 'custom after is stored')
    assert.ok(!s.customs![0].members.includes('Pip'), 'member is really removed from the custom')
    assert.equal(s.customs![0].left!.length, 1, 'custom keeps the real leave record')
    // cult rite break and leave, on fresh states
    const breakS = socialState()
    ensurePiece83(breakS, T0)
    const broke = changeMind(breakS, { who: 'Moss', kind: 'cult-rite-break', targetId: 'rite-1', why: 'I no longer believe the rite helps', cause: { kind: 'copy', refId: copy.id }, at: T0 })
    // the copy above lives on copyCauseState, so give breakS its own copy cause
    assert.equal(broke.change, null, 'copy from another state is not a cause')
    const blook = lookAtGallery(breakS, { by: 'Moss', paintingId: 'painting-pip-1', at: T0 })
    const bcopy = copyPainting(breakS, { by: 'Moss', originalPaintingId: 'painting-pip-1', source: { kind: 'gallery', id: blook.look!.id }, at: T0 }).copy!
    const brokenRite = changeMind(breakS, { who: 'Moss', kind: 'cult-rite-break', targetId: 'rite-1', why: 'I no longer believe the rite helps', cause: { kind: 'copy', refId: bcopy.id }, at: T0 })
    assert.ok(brokenRite.change, 'cult rite break is stored for a real cause')
    assert.ok(brokenRite.change!.before.includes('kept the rite'), 'rite before is stored')
    assert.ok(brokenRite.change!.after.includes('broke the rite'), 'rite after is stored')
    assert.equal(breakS.cults![0].rites[0].breaks!.length, 1, 'rite break is recorded in the cult record')
    assert.equal(breakS.cults![0].rites[0].breaks![0].names[0], 'Moss', 'rite break names the member')
    assert.ok(breakS.mindChanges!.some((c) => c.kind === 'cult-rite-break'))
    const leaveS = socialState()
    ensurePiece83(leaveS, T0)
    const leftCult = changeMind(leaveS, { who: 'Pip', kind: 'cult-leave', targetId: 'cult-1', why: 'the rite is not for me now', cause: { kind: 'rule-broken', refId: 'rule-1' }, at: T0 })
    // rule-1 broken by Moss, not Pip, so use a passed rule cause for Pip
    assert.equal(leftCult.change, null, 'a broken rule by another robot is not this robot cause')
    const leftCultOk = changeMind(leaveS, { who: 'Pip', kind: 'cult-leave', targetId: 'cult-1', why: 'the rite is not for me now', cause: { kind: 'rule-passed', refId: 'rule-1' }, at: T0 })
    assert.ok(leftCultOk.change, 'cult leave is stored under the piece 80 rules')
    assert.ok(leftCultOk.change!.before.includes('member'), 'cult leave before is stored')
    assert.ok(leftCultOk.change!.after.includes('left'), 'cult leave after is stored')
    assert.ok(!leaveS.cults![0].members.includes('Pip'), 'member is really removed from the cult')
    assert.ok(leaveS.cults![0].left!.some((l) => l.name === 'Pip'), 'piece 80 leave record is kept')
    assert.ok(leaveS.societyHistory!.some((h) => h.kind === 'leave' && h.who === 'Pip'), 'society history keeps the leave')
    // own idea by Pip / another holder drop works too
    const idea2 = socialState()
    idea2.ideas![0].holders.push({ name: 'Moss', at: ISO, words: 'me too', creditedTo: 'Cog' })
    idea2.ideas![0].by = 'Cog'
    ensurePiece83(idea2, T0)
    const drop2 = changeMind(idea2, { who: 'Moss', kind: 'idea-drop', targetId: 'idea-1', cause: { kind: 'rule-broken', refId: 'rule-1' }, at: T0 })
    assert.ok(drop2.change, 'a robot can drop a held idea pushed by another robot')
    assert.ok(drop2.change!.before.includes('held'), 'held idea before is stored')
  }

  // 7. v6 to v7 migration keeps every existing live field, including win messages.
  {
    const old = socialState()
    old.version = 6
    old.showings = [
      {
        id: 'showing-live',
        at: ISO,
        day: DAY,
        from: 'Pip',
        to: 'Moss',
        paintingId: 'painting-pip-1',
        title: 'the pond at morning',
        subject: 'the pond',
        subjectKey: 'pond:the-pond',
        category: 'pond',
        place: 'greenhouse',
        placeLabel: 'greenhouse',
        outcome: 'shown',
        reaction: 'none',
      },
    ]
    ;(old as unknown as { winMessages: string[] }).winMessages = ['one real win message']
    old.computer!.questions = [{ id: 'q-live', who: 'Rivet', at: ISO, day: DAY, words: 'why is the pond quiet?', asked: 'pond quiet', query: 'pond quiet', cause: { kind: 'journal', ref: 'j1', at: ISO, day: DAY, text: 'journal line' }, refs: [] }]
    old.computer!.sessions = [{ id: 's-live', robot: 'Rivet', startedAt: ISO, day: DAY, status: 'done', asks: [], refs: [] } as never]
    old.computer!.tells = old.computer!.tells
    old.computer!.disagreements = old.computer!.disagreements
    ;(old as unknown as { gallery?: unknown }).gallery = undefined
    ;(old as unknown as { copies?: unknown }).copies = undefined
    ;(old as unknown as { mindChanges?: unknown }).mindChanges = undefined
    const questionsBefore = old.computer!.questions.length
    const sessionsBefore = old.computer!.sessions.length
    const learningsBefore = old.computer!.learnings.length
    const tellsBefore = old.computer!.tells.length
    const disagreementsBefore = old.computer!.disagreements.length
    const customsBefore = old.customs!.length
    const beliefsBefore = old.beliefs!.length
    const cultsBefore = old.cults!.length
    const rulesBefore = old.rules!.length
    const ideasBefore = old.ideas!.length
    const showingsBefore = old.showings!.length
    const madeBefore = (old as unknown as { made?: unknown[] }).made!.length
    assert.equal(ensurePiece83(old, T0), true, 'v6 file migrates to v7')
    assert.equal(old.version, 7, 'migrated file is version 7')
    assert.equal(old.computer!.questions.length, questionsBefore, 'questions kept')
    assert.equal(old.computer!.sessions.length, sessionsBefore, 'sessions kept')
    assert.equal(old.computer!.learnings.length, learningsBefore, 'learnings kept')
    assert.equal(old.computer!.tells.length, tellsBefore, 'tells kept')
    assert.equal(old.computer!.disagreements.length, disagreementsBefore, 'disagreements kept')
    assert.equal(old.customs!.length, customsBefore, 'customs kept')
    assert.equal(old.beliefs!.length, beliefsBefore, 'beliefs kept')
    assert.equal(old.cults!.length, cultsBefore, 'cults kept')
    assert.equal(old.rules!.length, rulesBefore, 'rules kept')
    assert.equal(old.ideas!.length, ideasBefore, 'ideas kept')
    assert.equal(old.showings!.length, showingsBefore, 'showings kept')
    assert.equal((old as unknown as { made?: unknown[] }).made!.length, madeBefore, 'made paintings kept')
    assert.deepEqual((old as unknown as { winMessages: string[] }).winMessages, ['one real win message'], 'win messages kept')
    assert.equal(old.gallery!.length, 2, 'old paintings become real gallery entries')
    assert.equal(old.copies!.length, 0, 'copies list starts safe and empty')
    assert.equal(old.mindChanges!.length, 0, 'mind changes list starts safe and empty')
    assert.equal(old.cults![0].rites[0].breaks!.length, 0, 'old rites get safe empty breaks list')
    assert.equal(ensurePiece83(old, T0), false, 'second migration pass changes nothing')
    ensurePiece78(old, T0)
    ensurePiece79(old, T0)
    ensurePiece80(old, T0)
    ensurePiece81(old, T0)
    ensurePiece82(old, T0)
    assert.equal(old.version, 7, 'older migrators never downgrade version 7')
  }

  // 8. Every cap holds and keeps the newest records.
  {
    const s = socialState()
    ensurePiece83(s, T0)
    const base = s.gallery![0]
    for (let i = 0; i < MAX_GALLERY + 15; i++) {
      s.gallery!.push({ ...base, id: `g-${i}`, paintingId: `p-${i}`, at: new Date(Date.UTC(2027, 0, 1, 0, 0, i)).toISOString() } as GalleryEntry)
    }
    for (let i = 0; i < MAX_COPIES + 12; i++) {
      s.copies!.push({ ...({} as PaintingCopy), id: `c-${i}`, at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString() } as PaintingCopy)
    }
    for (let i = 0; i < MAX_MIND_CHANGES + 18; i++) {
      s.mindChanges!.push({ ...({} as MindChange), id: `m-${i}`, day: i + 1, at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString() } as MindChange)
    }
    for (let i = 0; i < MAX_COPY_TELLS + 9; i++) s.copyTells!.push({ id: `ct-${i}`, at: ISO } as never)
    for (let i = 0; i < MAX_GALLERY_LOOKS + 9; i++) s.galleryLooks!.push({ id: `gl-${i}`, at: ISO } as never)
    enforcePiece83Caps(s)
    assert.equal(s.gallery!.length, MAX_GALLERY, 'gallery is capped at 200 newest')
    assert.equal(s.gallery![0].id, `g-${MAX_GALLERY + 14}`, 'gallery keeps the newest entries')
    assert.equal(s.copies!.length, MAX_COPIES, 'copies are capped at 60')
    assert.equal(s.copies![0].id, 'c-12', 'copy cap keeps the newest')
    assert.equal(s.mindChanges!.length, MAX_MIND_CHANGES, 'mind changes are capped at 100')
    assert.equal(s.mindChanges![0].id, 'm-18', 'mind change cap keeps the newest')
    assert.equal(s.copyTells!.length, MAX_COPY_TELLS, 'copy tellings stay bounded')
    assert.equal(s.galleryLooks!.length, MAX_GALLERY_LOOKS, 'gallery looks stay bounded')
  }

  console.log(
    'piece 83 checks passed: painting kept with maker day hour shapes colours caption, copying needs a real seen painting and real cause, one copy a day, identical copy repainted, measured shape and colour difference stored, take-line quotes original, copy told at most two hops, mind change needs a real cause, before and after stored, one change a day and same target not within 3 days, belief flip, idea dropped, custom left, disagreement switch, cult rite break and leave, history kept, v6 to v7 migration keeps live data, every cap holds',
  )
}

/**
 * Piece 90 focused checks: real reasoned objections from real causes,
 * one mind change a day, a holder's one answer, the argument feed line and
 * the existing cult condition using a real reasoned idea objection.
 * Deterministic fixtures only; no network and no live state writes.
 */
import { strict as assert } from 'node:assert'
import type { Belief, BeliefPosition, Circle, CreatureState, Idea, Neighbour, Religion, Rite } from '../shared/types'
import { ensureNeighbours } from './mind/neighbour'
import {
  agreeIdea,
  answerIdeaObjectionsInTalk,
  disagreeIdea,
  ensurePiece90,
  exchangeIdeasAtMeeting,
  formIdea,
  ideaHasReasonedObjection,
  pickUpIdeaFromPage,
  reactToIdeaWithCause,
} from './mind/ideas'
import { changeMind } from './mind/copies'
import { maybeFormCultsFromReligions } from './mind/belief'
import { todayFeed } from '../shared/today'
import { tickCadence } from './mind/apply'

const DAY = 25
const T0 = new Date('2026-12-29T05:25:00.000Z')
const at = (ms: number): Date => new Date(T0.getTime() + ms)

const makeFresh = (): CreatureState => {
  const s = {
    version: 13,
    liveBuild: 'p89',
    name: 'Rivet',
    day: DAY,
    hour: 22,
    place: 'garden',
    sleeping: false,
    thought: 'the pond looks best at night',
    activity: 'standing in the garden',
    memory: [],
    robotEvents: [],
    mindChanges: [],
    ideas: [],
    beliefs: [],
    circles: [],
    religions: [],
    cults: [],
    rules: [],
    customs: [],
    computer: { learnings: [], tells: [], disagreements: [], sessions: [], questions: [] },
    world: {
      weather: 'clear',
      pots: [{ name: 'the bean', stage: 'empty pot', growth: 0 }],
      garden: [{ name: 'the bean row', growth: 0.3 }],
      stat: { subject: 'path', stage: 5, of: 5, finished: true },
      tidy: { after: { sticks: 0, stones: 0, weeds: 0, pathSwept: true } },
    },
    sandbox: { piles: [{}, {}, {}], holes: [{}] },
    made: [],
  } as unknown as CreatureState
  ensureNeighbours(s, T0)
  ensurePiece90(s, T0)
  return s
}

const robot = (s: CreatureState, id: string): Neighbour => {
  const n = (s.neighbours ?? []).find((r) => r && r.id === id)
  assert.ok(n, `robot ${id} exists`)
  return n!
}

function seedIdea(s: CreatureState, by: string, subject: string, key: string, category: Idea['category'], words: string, why: string): Idea {
  const idea = formIdea(s, { by, words, why, subject, subjectKey: key, category, sourceKind: 'thought', at: T0 })
  assert.ok(idea, `idea formed for ${subject}`)
  return idea!
}

function addLearning(s: CreatureState, id: string, who: string, title: string, words: string, when: Date): string {
  const learning = {
    id,
    robot: who,
    at: when.toISOString(),
    day: s.day,
    sessionId: 'session-p90',
    questionId: 'q-p90',
    question: 'what does the page say?',
    words,
    excerpt: words,
    url: 'https://example.test/page',
    title,
    fetchedAt: when.toISOString(),
    outcome: 'answered' as const,
    refs: [],
  }
  const c = (s.computer ??= {} as NonNullable<CreatureState['computer']>)
  c.learnings = [...(c.learnings ?? []), learning]
  return id
}

const cultFixture = (ideaObjection?: { words: string; why?: string }): CreatureState => {
  const s = makeFresh()
  s.day = 26
  s.hour = 10
  const circle: Circle = {
    id: 'circle-pond',
    at: T0.toISOString(),
    day: 23,
    name: 'The Pond Circle',
    ideaId: 'idea-pond',
    ideaWords: 'the pond looks best at night',
    members: ['Moss', 'Pip', 'Cog', 'Ruby'],
    custom: 'sit at the pond at night',
    category: 'pond',
    subject: 'the pond',
    status: 'live',
    left: [],
    customs: [],
  }
  s.circles = [circle]
  const idea: Idea = {
    id: 'idea-pond',
    at: T0.toISOString(),
    day: 23,
    by: 'Ruby',
    words: 'the pond looks best at night',
    why: 'I remember the water at night',
    subjectKey: 'pond:the-pond',
    subject: 'the pond',
    category: 'pond',
    sourceKind: 'thought',
    holders: [{ name: 'Ruby', at: T0.toISOString(), words: 'I want to sit by the pond at night', creditedTo: 'Ruby' }],
    objections: ideaObjection
      ? [{ name: 'Moss', at: T0.toISOString(), day: 25, words: ideaObjection.words, ...(ideaObjection.why ? { why: ideaObjection.why } : {}) }]
      : [],
    positions: [
      { name: 'Ruby', at: T0.toISOString(), day: 23, stance: 'agree', why: 'I remember the water at night', cause: 'held', refs: [] },
      ...(ideaObjection
        ? [{ name: 'Moss', at: T0.toISOString(), day: 25, stance: 'disagree' as const, why: ideaObjection.why || ideaObjection.words, cause: 'heard' as const, refs: [] }]
        : []),
    ],
    active: true,
    circleId: circle.id,
  }
  s.ideas = [idea]
  const followers = ['Rivet', 'Cog', 'Pip', 'Moss']
  const positions: BeliefPosition[] = followers.map((name) => ({
    name,
    at: T0.toISOString(),
    day: 23,
    stance: 'agree',
    why: 'I did sit at the pond at night.',
    refs: [],
  }))
  const belief: Belief = {
    id: 'belief-pond',
    circleId: circle.id,
    at: T0.toISOString(),
    day: 23,
    words: 'we sit at the pond',
    source: 'We hold it true that "the pond looks best at night".',
    customIds: ['custom-pond'],
    customs: ['sit at the pond at night'],
    status: 'live',
    support: followers.length,
    disagree: 0,
    memberCount: 4,
    positions,
    formedDay: 23,
    refs: [],
  }
  s.beliefs = [belief]
  const rite: Rite = {
    id: 'rite-pond-1-custom-pond',
    customId: 'custom-pond',
    category: 'pond',
    words: 'we sit at the pond at night',
    place: 'pond',
    placeLabel: 'the pond',
    hour: 12,
    action: 'sit at the pond',
    beliefWords: belief.words,
    status: 'live',
    kept: [
      { at: '2026-12-29T06:00:00.000Z', day: 24, names: ['Cog', 'Pip'], refs: [] },
      { at: '2026-12-30T06:00:00.000Z', day: 25, names: ['Pip'], refs: [] },
    ],
    missed: [],
    conflicts: [],
    breaks: [],
    daysKept: [24, 25],
    counts: true,
    refs: [],
  }
  const religion: Religion = {
    id: 'religion-pond',
    beliefId: belief.id,
    circleId: circle.id,
    name: 'the pond religion',
    at: T0.toISOString(),
    startedDay: 23,
    founder: 'Ruby',
    founderAt: T0.toISOString(),
    founderDay: 23,
    followers,
    joined: followers.map((name) => ({ name, at: T0.toISOString(), day: 23, why: 'I hold the pond belief', refs: [] })),
    left: [],
    status: 'live',
    rites: [rite],
    refs: [],
  }
  s.religions = [religion]
  return s
}

export function run(): void {
  // 1. Migration keeps old idea data and adds schema 14 / p90 once.
  const mig = makeFresh()
  assert.equal(mig.version, 14)
  assert.equal(mig.liveBuild, 'p90')
  assert.equal(ensurePiece90(mig, T0), false, 'p90 migration is idempotent')

  // 2. Real meeting objection from the robot's own different idea, with words and why.
  {
    const s = makeFresh()
    const pond = seedIdea(s, 'Pip', 'the pond', 'pond:the-pond', 'pond', 'the pond looks best at night', 'I thought about the pond at night')
    seedIdea(s, 'Moss', 'the garden bed', 'garden:the-garden-bed', 'garden', 'we should tend the garden bed', 'I thought about the garden bed')
    const events = exchangeIdeasAtMeeting(s, ['Pip', 'Moss'], at(60_000))
    assert.ok(events.length > 0, 'meeting talk creates real records')
    const told = (s.robotEvents ?? []).find((e) => e.kind === 'idea' && /^Pip told Moss about the idea/.test(e.title))
    assert.ok(told, 'real telling event exists')
    assert.ok(ideaHasReasonedObjection(pond, 'Moss'), 'Moss has a reasoned objection on the pond idea')
    const obj = pond.objections.find((o) => o.name === 'Moss')!
    assert.equal(obj.day, DAY, 'objection stores its day')
    assert.match(obj.words, /own idea|we should tend the garden bed/, 'objection words come from Mosss own different idea')
    assert.match(obj.why || '', /we should tend the garden bed/, 'objection why names the real cause')
    assert.match(obj.why || '', /heard Pip|Pip told/i, 'objection why records the real talk')
    const pos = (pond.positions ?? []).find((p) => p.name === 'Moss')!
    assert.equal(pos.stance, 'disagree')
    assert.equal(pos.cause, 'heard')
    assert.equal(pos.sourceId, told!.id, 'heard cause points at the real telling event')
    const change = (s.mindChanges ?? []).find((c) => c.who === 'Moss' && c.kind === 'idea-disagree')
    assert.ok(change, 'one mind change is stored')
    assert.equal(change!.cause.kind, 'telling')
    assert.equal(change!.cause.refId, told!.id)
    assert.match(change!.why, /we should tend the garden bed/, 'mind change keeps the plain why')
    const feed = todayFeed(s)
    assert.ok(feed.some((line) => line.kind === 'argument' && /Moss objected to the idea/.test(line.text) && /we should tend the garden bed/.test(line.text)), 'today feed has a real objection line')
  }

  // 3. No objection when the robot already holds the idea, and no second mind change a day.
  {
    const s = makeFresh()
    const pond = seedIdea(s, 'Pip', 'the pond', 'pond:the-pond', 'pond', 'the pond looks best at night', 'I thought about the pond')
    seedIdea(s, 'Moss', 'the garden bed', 'garden:the-garden-bed', 'garden', 'we should tend the garden bed', 'I thought about the garden')
    exchangeIdeasAtMeeting(s, ['Pip', 'Moss'], at(60_000))
    assert.equal(pond.objections.length, 1)
    // Holder Pip cannot object to its own idea.
    const holderReact = reactToIdeaWithCause(s, pond.id, 'Pip', at(120_000), { kind: 'telling', refId: (s.robotEvents ?? []).find((e) => /told/.test(e.title))!.id })
    assert.notEqual(holderReact, 'argue')
    assert.ok(!pond.objections.some((o) => o.name === 'Pip'), 'a holder never objects to its own idea')
    // Moss already used its one mind change today; a new idea cannot add a second objection.
    const gh = seedIdea(s, 'Pip', 'the greenhouse', 'greenhouse:the-greenhouse', 'greenhouse', 'we should look after the greenhouse', 'I thought about the greenhouse')
    exchangeIdeasAtMeeting(s, ['Pip', 'Moss'], at(180_000))
    assert.ok(!ideaHasReasonedObjection(gh, 'Moss'), 'one mind change a day blocks a second objection')
    assert.equal((s.mindChanges ?? []).filter((c) => c.who === 'Moss' && c.kind === 'idea-disagree').length, 1)
  }

  // 4. No objection when the robot just dropped that idea today.
  {
    const s = makeFresh()
    const pond = seedIdea(s, 'Pip', 'the pond', 'pond:the-pond', 'pond', 'the pond looks best at night', 'I thought about the pond')
    // Make Moss a real holder first through a real page cause.
    const learn = addLearning(s, 'learn-drop-page', 'Moss', 'the pond at night', 'the pond looks best at night', at(10_000))
    assert.ok(agreeIdea(s, pond.id, 'Moss', 'I read about the pond at night and agree.', at(10_000), { cause: 'read', sourceId: learn }))
    assert.ok((pond.holders ?? []).some((h) => h.name === 'Moss'), 'Moss really holds the idea before dropping it')
    const drop = changeMind(s, {
      who: 'Moss',
      kind: 'idea-drop',
      targetId: pond.id,
      why: 'I changed my mind about the pond',
      cause: { kind: 'page-read', refId: learn },
      at: at(20_000),
    })
    assert.ok(drop.change, 'Moss dropped the idea with a real cause')
    // Same day, a holder tells Moss the idea again: no objection because it just dropped it.
    const told = exchangeIdeasAtMeeting(s, ['Pip', 'Moss'], at(30_000))
    assert.ok(!ideaHasReasonedObjection(pond, 'Moss'), 'no objection on the day the robot dropped the idea')
    assert.equal(pond.objections.filter((o) => o.name === 'Moss').length, 0)
    void told
  }

  // 5. Real page read creates an objection with words and why.
  {
    const s = makeFresh()
    const pond = seedIdea(s, 'Pip', 'the pond', 'pond:the-pond', 'pond', 'the pond looks best at night', 'I thought about the pond')
    seedIdea(s, 'Cog', 'the sandbox', 'sandbox:the-sandbox', 'sandbox', 'we should dig at the sandbox', 'I thought about the sandbox')
    const readAt = at(60_000)
    const learning = addLearning(s, 'learn-p90-pond', 'Cog', 'Pond Heron at dusk', 'A pond heron sits still at dusk near the reeds and the pond looks best at night.', readAt)
    const ev = pickUpIdeaFromPage(s, 'Cog', learning, readAt)
    assert.ok(ev, 'a page read records a real objection')
    assert.ok(ideaHasReasonedObjection(pond, 'Cog'), 'Cog reasoned objection stored')
    const obj = pond.objections.find((o) => o.name === 'Cog')!
    assert.match(obj.words, /own idea|sandbox/, 'objection words come from Cogss own idea')
    assert.match(obj.why || '', /read on the shared computer/i, 'objection why names the real page')
    const pos = (pond.positions ?? []).find((p) => p.name === 'Cog')!
    assert.equal(pos.cause, 'read')
    assert.equal(pos.sourceId, learning)
    const feed = todayFeed(s)
    assert.ok(feed.some((line) => line.kind === 'argument' && /Cog objected to the idea/.test(line.text) && /Pond Heron at dusk/.test(line.text)), 'today feed has the page objection line')
  }

  // 6. A holder answers an objection in a real talk: hold, change, drop; one answer only.
  for (const choice of ['hold', 'change', 'drop'] as const) {
    const s = makeFresh()
    const idea = seedIdea(s, 'Pip', 'the pond', 'pond:the-pond', 'pond', 'the pond looks best at night', 'I thought about the pond')
    seedIdea(s, 'Moss', 'the garden bed', 'garden:the-garden-bed', 'garden', 'we should tend the garden bed', 'I thought about the garden')
    // Make Ruby a second holder with a real page cause, then Moss objects.
    const learn = addLearning(s, 'learn-hold-ruby-' + choice, 'Ruby', 'pond', 'the pond looks best at night', at(5_000))
    assert.ok(agreeIdea(s, idea.id, 'Ruby', 'I read about the pond at night and agree.', at(5_000), { cause: 'read', sourceId: learn }))
    assert.equal((idea.holders ?? []).length, 2, 'two holders exist')
    assert.equal((idea.holders ?? []).length, 2, 'two holders exist')
    assert.ok(
      disagreeIdea(s, idea.id, 'Moss', 'I hold the idea "we should tend the garden bed": I thought about the garden.', at(10_000), {
        words: 'I would rather stick with my own idea: "we should tend the garden bed".',
        why: 'I hold the idea "we should tend the garden bed": I thought about the garden. I heard Pip tell me about the idea "the pond looks best at night".',
        cause: 'heard',
      }),
      'Moss objected with a real reason',
    )
    assert.ok(ideaHasReasonedObjection(idea, 'Moss'), 'Moss objected')
    const ansEvents = answerIdeaObjectionsInTalk(s, ['Ruby', 'Moss'], at(20_000), undefined, { choice })
    assert.ok(ansEvents.length > 0, `answer event exists for ${choice}`)
    const obj = idea.objections.find((o) => o.name === 'Moss')!
    assert.ok(obj.answer, `answer stored next to objection for ${choice}`)
    assert.equal(obj.answer!.name, 'Ruby')
    assert.equal(obj.answer!.kind, choice)
    assert.equal(obj.answer!.day, DAY)
    assert.ok(obj.answer!.words && obj.answer!.why, 'answer has words and why')
    if (choice === 'hold') {
      assert.ok((idea.holders ?? []).some((h) => h.name === 'Ruby'), 'holding firm keeps Ruby as holder')
    } else {
      assert.ok(!(idea.holders ?? []).some((h) => h.name === 'Ruby'), `${choice} removes Ruby from holders`)
      assert.equal((idea.positions ?? []).filter((p) => p.name === 'Ruby' && p.stance === 'agree').length, 0)
    }
    const again = answerIdeaObjectionsInTalk(s, ['Ruby', 'Moss'], at(30_000))
    assert.equal(again.length, 0, 'one answer per objection, no loop')
    const feed = todayFeed(s)
    assert.ok(feed.some((line) => line.kind === 'argument' && /answered Moss's objection/.test(line.text)), 'today feed has the answer line')
  }

  // 7. Cult condition accepts a real reasoned idea objection, never a bare one.
  {
    const ready = cultFixture({ words: 'I would rather look at the garden bed', why: 'I hold the idea "we should tend the garden bed": I thought about the garden' })
    const formed = maybeFormCultsFromReligions(ready, new Date('2026-12-30T10:00:00.000Z'))
    assert.equal(formed.length, 1, 'real reasoned idea objection lets the live religion harden')
    assert.equal(formed[0].name, 'the pond cult')
    assert.equal(formed[0].causes?.objections[0]?.name, 'Moss')
    assert.match(formed[0].causes?.objections[0]?.why || '', /tend the garden bed/, 'cult causes carry the real objection why')
    const bare = cultFixture({ words: 'I would rather look at the garden bed' })
    assert.equal(maybeFormCultsFromReligions(bare, new Date('2026-12-30T10:00:00.000Z')).length, 0, 'bare objection without why stays ordinary')
    const none = cultFixture()
    assert.equal(maybeFormCultsFromReligions(none, new Date('2026-12-30T10:00:00.000Z')).length, 0, 'no objection stays ordinary')
  }

  // 8. Small honest rate numbers for the current live cadence.
  const cadence = tickCadence()
  assert.equal(cadence.dayHours, 2)
  assert.equal(cadence.robots, 5)
  assert.ok(cadence.ticksPerDay > 12 && cadence.ticksPerDay < 15, 'live day is about 13.7 ticks')
  assert.ok(cadence.enoughForEveryRobot, 'every robot gets real turns each day')

  assert.ok(robot(makeFresh(), 'pip'))
  console.log('piece 90 checks passed: reasoned objections from real talks and pages with words and why, no objection when holding or just dropped, one mind change a day, holder answers hold/change/drop with one answer per objection, argument feed lines, cult gate uses reasoned idea objections only, rate numbers')
}

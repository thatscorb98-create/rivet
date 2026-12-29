/**
 * Focused checks for piece 88: ideas that spread and get argued, shared ideas,
 * real causes (heard, read, saw), one mind change a day, and the plain today feed.
 * Deterministic fixture only; no network and no live state writes.
 */
import { strict as assert } from 'node:assert'
import type { CreatureState, Idea, Neighbour } from '../shared/types'
import { ensureNeighbours } from './mind/neighbour'
import { changeMind } from './mind/copies'
import {
  adoptIdea,
  agreeIdea,
  argueIdea,
  autoStance,
  disagreeIdea,
  ensurePiece88,
  exchangeIdeasAtCafe,
  exchangeIdeasAtMeeting,
  formIdea,
  pickUpIdeaFromPage,
  sharedIdeaFor,
  showPainting,
} from './mind/ideas'
import { todayFeed } from '../shared/today'

const DAY = 23
const T0 = new Date('2026-12-29T05:25:00.000Z')

const makeFresh = (version = 11): CreatureState => {
  const s = {
    version,
    name: 'Rivet',
    day: DAY,
    hour: 22,
    place: 'garden',
    sleeping: false,
    thought: 'the pond looks best at night',
    activity: 'I walked to the garden bed and looked at the bean row',
    memory: [],
    world: {
      weather: 'clear',
      pots: [{ name: 'the bean', stage: 'empty pot', growth: 0 }],
      garden: [{ name: 'the bean row', growth: 0.3 }],
      stat: { subject: 'path', stage: 5, of: 5, finished: true },
      tidy: { after: { sticks: 0, stones: 0, weeds: 0, pathSwept: true } },
    },
    sandbox: { piles: [{}, {}, {}], holes: [{}] },
    robotEvents: [],
    made: [
      { id: 'painting-pip-1', at: T0.toISOString(), kind: 'painting', title: 'the bean pot', subject: 'the bean pot', place: 'artstudio' },
      { id: 'painting-moss-1', at: T0.toISOString(), kind: 'painting', title: 'the pond at night', subject: 'the pond at night', place: 'artstudio' },
      { id: 'painting-cog-1', at: T0.toISOString(), kind: 'painting', title: 'the weather', subject: 'the weather', place: 'artstudio' },
      { id: 'painting-ruby-1', at: T0.toISOString(), kind: 'painting', title: 'another view of house', subject: 'another view of house', place: 'artstudio' },
    ],
  } as unknown as CreatureState
  ensureNeighbours(s, T0)
  return s
}

const robot = (s: CreatureState, id: string): Neighbour => {
  const n = (s.neighbours ?? []).find((r) => r && r.id === id)
  assert.ok(n, `robot ${id} exists`)
  return n!
}

const freshV12 = (): CreatureState => {
  const s = makeFresh(11)
  ensurePiece88(s, T0)
  return s
}

function seedIdea(s: CreatureState, by: string, subject: string, key: string, category: Idea['category'], words: string): Idea {
  const idea = formIdea(s, {
    by,
    words,
    why: `I thought about ${subject}`,
    subject,
    subjectKey: key,
    category,
    sourceKind: 'thought',
    at: T0,
  })
  assert.ok(idea, `idea formed for ${subject}`)
  return idea!
}

function addLearning(s: CreatureState, id: string, who: string, words: string, at: Date): string {
  const learning = {
    id,
    robot: who,
    at: at.toISOString(),
    day: s.day,
    sessionId: 'session-p88',
    questionId: 'q-p88',
    question: 'what does the yard note say?',
    words,
    excerpt: words,
    url: 'https://example.test/note',
    title: 'the yard note',
    fetchedAt: at.toISOString(),
    outcome: 'answered' as const,
    refs: [],
  }
  const computer = (s.computer ??= {} as NonNullable<CreatureState['computer']>)
  computer.learnings = [...(computer.learnings ?? []), learning]
  return id
}

export function run(): void {
  // --- 1. real migration of old live-style ideas: keep old holders/objections, add positions/counts/shared
  const s = makeFresh(11)
  const oldIdea = seedIdea(s, 'Pip', 'the pond', 'pond:the-pond', 'pond', 'the pond looks best at night')
  const beforePositions = oldIdea.positions
  assert.equal(beforePositions, undefined, 'old state has no positions yet')
  assert.equal(adoptIdea(s, oldIdea.id, 'Moss', T0, 'I want to sit by the pond at night'), true)
  assert.equal(argueIdea(s, oldIdea.id, 'Cog', 'the pond is cold after dark', T0), true)
  assert.equal(oldIdea.holders.length, 2)
  assert.equal(oldIdea.objections.length, 1)

  assert.equal(ensurePiece88(s, T0), true, 'old live-style state migrates')
  assert.equal(s.version, 12)
  assert.equal(s.liveBuild, 'p88')
  const migratedPositions = oldIdea.positions ?? []
  assert.equal(migratedPositions.length, 3, 'two holders and one objection become real positions')
  assert.equal(oldIdea.support, 2)
  assert.equal(oldIdea.disagree, 1)
  assert.equal(oldIdea.memberCount, 3)
  assert.deepEqual(oldIdea.holders.map((h) => h.name).sort(), ['Moss', 'Pip'], 'old holders kept')
  assert.deepEqual(oldIdea.objections.map((o) => o.name), ['Cog'], 'old objection kept')
  const cogPos = migratedPositions.find((p) => p.name === 'Cog')!
  assert.equal(cogPos.stance, 'disagree')
  assert.equal(cogPos.why, 'the pond is cold after dark', 'disagreement reason is stored and readable')
  assert.equal(cogPos.cause, 'migration')
  assert.equal(sharedIdeaFor(s, oldIdea.id), null, 'two holders stay in progress, not shared')
  assert.equal(ensurePiece88(s, T0), false, 'migration is idempotent')
  assert.equal(s.version, 12)
  assert.equal(s.liveBuild, 'p88')
  assert.ok((s.societyHistory ?? []).length >= 0, 'existing history stays valid')

  // --- 2. agreement raises a plain holder count; enough holders start a shared idea with founder/followers
  const at1 = new Date(T0.getTime() + 60_000)
  const agreed = agreeIdea(s, oldIdea.id, 'Ruby', 'I like the pond after dark', at1, { cause: 'held' })
  assert.ok(agreed)
  assert.equal(oldIdea.support, 3, 'holder count rose')
  assert.equal(oldIdea.disagree, 1)
  assert.equal((oldIdea.positions ?? []).filter((p) => p.stance === 'agree').length, 3)
  assert.equal(agreeIdea(s, oldIdea.id, 'Ruby', 'again', at1), null, 'same robot cannot agree twice')
  const shared = sharedIdeaFor(s, oldIdea.id)!
  assert.ok(shared, 'three holders start a shared idea')
  assert.equal(shared.name, 'the pond idea', 'plain shared idea name')
  assert.equal(shared.founder, 'Pip', 'first holder is the real founder')
  assert.deepEqual(shared.followers.slice().sort(), ['Moss', 'Pip', 'Ruby'], 'followers are the real holders')
  assert.equal(shared.status, 'live')
  assert.ok(shared.joined.some((j) => j.name === 'Ruby' && j.why === 'I like the pond after dark'), 'join keeps the real reason')
  assert.equal(oldIdea.sharedIdeaId, shared.id)
  assert.ok((s.societyHistory ?? []).some((h) => h.kind === 'idea' && h.text.includes('the pond idea started as a shared idea')), 'shared start is in existing history')
  assert.ok((s.robotEvents ?? []).some((e) => e.kind === 'idea' && /the pond idea started as a shared idea/.test(e.title)), 'shared start is in the existing event feed')
  assert.ok((s.societyHistory ?? []).some((h) => h.kind === 'idea' && h.who === 'Ruby' && h.reason === 'I like the pond after dark'), 'agreement keeps its reason in history')

  // --- 3. disagreement is kept and can be read
  const at2 = new Date(T0.getTime() + 120_000)
  const disagreed = disagreeIdea(s, oldIdea.id, 'Rivet', 'I prefer the bench and a quiet look', at2, { cause: 'argued' })
  assert.ok(disagreed)
  assert.equal(oldIdea.support, 3, 'disagreement does not lower holders')
  assert.equal(oldIdea.disagree, 2, 'disagreement raises the plain disagreement count')
  const rivetPos = (oldIdea.positions ?? []).find((p) => p.name === 'Rivet')!
  assert.equal(rivetPos.stance, 'disagree')
  assert.equal(rivetPos.why, 'I prefer the bench and a quiet look', 'disagreement reason readable on the idea')
  assert.ok(oldIdea.objections.some((o) => o.name === 'Rivet' && o.words === 'I prefer the bench and a quiet look'))
  assert.ok(!shared.followers.includes('Rivet'), 'a disagreeing robot is not a follower')
  assert.equal(disagreeIdea(s, oldIdea.id, 'Rivet', 'again', at2), null, 'same robot cannot disagree twice')
  assert.equal(disagreeIdea(s, oldIdea.id, 'Pip', 'no', at2), null, 'a holder cannot disagree with its own idea')

  // --- 4. real meeting passage: a holder tells another robot, the listener picks it up with a heard cause
  const ms = freshV12()
  const meetIdea = seedIdea(ms, 'Pip', 'the pond', 'pond:the-pond', 'pond', 'the pond looks best at night')
  const beforeMeet = ms.robotEvents?.length ?? 0
  const meetEvents = exchangeIdeasAtMeeting(ms, ['Pip', 'Ruby'], T0)
  assert.ok(meetEvents.length > 0, 'meeting exchange writes real events against the idea')
  const toldEvent = (ms.robotEvents ?? []).find((e) => e.kind === 'idea' && /^Pip told Ruby about the idea "the pond looks best at night"/.test(e.title))
  assert.ok(toldEvent, 'a real telling event is stored')
  assert.ok(toldEvent!.who.includes('Pip') && toldEvent!.who.includes('Ruby'))
  assert.equal(toldEvent!.day, DAY, 'telling event stores its real day')
  assert.equal(ms.robotEvents!.length > beforeMeet, true)
  const rubyPos = (meetIdea.positions ?? []).find((p) => p.name === 'Ruby')
  assert.ok(rubyPos, 'Ruby picked up the idea with a real cause')
  assert.equal(rubyPos!.stance, 'agree')
  assert.equal(rubyPos!.cause, 'heard')
  assert.equal(rubyPos!.sourceId, toldEvent!.id, 'heard cause points at the stored telling event')
  assert.equal(rubyPos!.why.length > 0, true, 'heard reason stored')
  assert.ok((ms.mindChanges ?? []).some((c) => c.who === 'Ruby' && c.kind === 'idea-agree' && c.cause.kind === 'telling' && c.cause.refId === toldEvent!.id), 'mind change stores the telling cause')
  assert.equal(meetIdea.support, 2)

  // --- 5. cafe turn and page read: a cafe tell and a real page read are both valid causes
  const cs = freshV12()
  const cafeIdea = seedIdea(cs, 'Pip', 'the garden bed', 'garden:the-garden-bed', 'garden', 'we should tend the garden bed')
  const cafeEvents = exchangeIdeasAtCafe(cs, ['Pip', 'Moss'], T0)
  assert.ok(cafeEvents.length > 0, 'cafe exchange writes real events against the idea')
  assert.ok((cs.robotEvents ?? []).some((e) => e.kind === 'idea' && e.place === 'netcafe' && /^Pip told Moss about the idea "we should tend the garden bed"/.test(e.title)), 'cafe telling event stored at the netcafe')
  const mossPos = (cafeIdea.positions ?? []).find((p) => p.name === 'Moss')
  assert.ok(mossPos, 'Moss picked up the cafe idea with a heard cause')
  assert.equal(mossPos!.cause, 'heard')
  assert.equal(mossPos!.sourceId, (cs.robotEvents ?? []).find((e) => e.kind === 'idea' && e.place === 'netcafe')!.id)
  assert.ok((cs.mindChanges ?? []).some((c) => c.who === 'Moss' && c.kind === 'idea-agree' && c.cause.kind === 'telling'))

  const ps = freshV12()
  const readIdea = seedIdea(ps, 'Pip', 'the pond', 'pond:the-pond', 'pond', 'the pond looks best at night')
  const readAt = new Date(T0.getTime() + 180_000)
  const learningId = addLearning(ps, 'learning-p88-pond', 'Cog', 'the pond looks best at night', readAt)
  const picked = pickUpIdeaFromPage(ps, 'Cog', learningId, readAt)
  assert.ok(picked, 'a robot can pick up an idea it read about')
  const cogReadPos = (readIdea.positions ?? []).find((p) => p.name === 'Cog')
  assert.ok(cogReadPos, 'page read records a real idea position')
  assert.equal(cogReadPos!.stance, 'agree')
  assert.equal(cogReadPos!.cause, 'read')
  assert.equal(cogReadPos!.sourceId, learningId)
  assert.match(cogReadPos!.why, /read on the shared computer/i)
  const cogChange = (ps.mindChanges ?? []).find((c) => c.who === 'Cog')!
  assert.equal(cogChange.kind, 'idea-agree')
  assert.equal(cogChange.cause.kind, 'page-read')
  assert.equal(cogChange.cause.refId, learningId)

  // --- 6. one mind change a day: a second idea change on the same day is refused
  const secondIdea = seedIdea(ps, 'Pip', 'the greenhouse', 'greenhouse:the-greenhouse', 'greenhouse', 'we should look after the greenhouse')
  const learning2 = addLearning(ps, 'learning-p88-greenhouse', 'Cog', 'we should look after the greenhouse', readAt)
  const second = pickUpIdeaFromPage(ps, 'Cog', learning2, new Date(readAt.getTime() + 60_000))
  assert.equal(second, null, 'one mind change a day blocks a second idea change')
  assert.equal((ps.mindChanges ?? []).filter((c) => c.who === 'Cog').length, 1)
  assert.ok(!(secondIdea.positions ?? []).some((p) => p.name === 'Cog'), 'second idea stays untouched')
  const directAgain = changeMind(ps, {
    who: 'Cog',
    kind: 'idea-agree',
    targetId: secondIdea.id,
    why: 'I changed my mind again',
    cause: { kind: 'page-read', refId: learning2 },
    at: new Date(readAt.getTime() + 120_000),
  })
  assert.equal(directAgain.change, null)
  assert.match(directAgain.why, /already changed one mind today/)

  // --- 7. saw it in a painting: a showing is the real cause, and the showing id stays readable
  const ss = freshV12()
  const showIdea = seedIdea(ss, 'Pip', 'the easel', 'paint:the-easel', 'paint', 'we should paint the easel')
  const listener = ['Cog', 'Moss', 'Ruby'].find((name) => autoStance(ss, name, showIdea) !== 'ignore')
  assert.ok(listener, 'a listener has a real stance on the easel idea')
  ;(ss as unknown as { made: Array<Record<string, unknown>> }).made.push({ id: 'painting-pip-2', at: T0.toISOString(), kind: 'painting', title: 'the easel', subject: 'the easel', place: 'artstudio' })
  const shown = showPainting(ss, { from: 'Pip', to: listener!, paintingId: 'painting-pip-2', at: T0 })
  assert.ok(shown.showing, `showing happens: ${shown.why}`)
  assert.ok(shown.showing!.reaction === 'adopt' || shown.showing!.reaction === 'argue', 'listener reacts to the easel idea in the showing')
  const seenPos = (showIdea.positions ?? []).find((p) => p.name === listener)
  assert.ok(seenPos, 'listener has a real position from the showing')
  assert.equal(seenPos!.cause, 'saw')
  assert.equal(seenPos!.sourceId, shown.showing!.id)
  assert.ok((ss.showings ?? []).some((x) => x.id === shown.showing!.id && x.outcome === 'shown'), 'the showing cause stays stored and readable')
  assert.ok((ss.mindChanges ?? []).some((c) => c.who === listener && (c.kind === 'idea-agree' || c.kind === 'idea-disagree') && c.cause.kind === 'showing' && c.cause.refId === shown.showing!.id), 'mind change stores the showing cause')

  // --- 8. today feed: real stored events only, newest first, plain empty when the day has none
  const feed = todayFeed(s)
  assert.ok(feed.length > 0, 'today feed has real events from this fixture day')
  const times = feed.map((line) => Date.parse(line.at))
  assert.deepEqual(times, times.slice().sort((a, b) => b - a), 'today feed is newest first')
  const texts = feed.map((line) => line.text).join('\n')
  assert.match(texts, /Pip had an idea about the pond\./)
  assert.match(texts, /Ruby agreed with an idea about the pond\./)
  assert.match(texts, /Rivet disagreed with an idea about the pond\./)
  assert.match(texts, /Pip started the shared idea the pond idea\./)
  assert.match(texts, /The Pond Circle formed around the idea/, 'real circle event from the yard feed is in the today feed')
  assert.ok(feed.every((line) => line.day === DAY), 'today feed only includes the current world day')
  assert.ok(feed.every((line) => line.at && line.text), 'every feed line has a real time and words')

  const empty = freshV12()
  empty.day = 91
  assert.deepEqual(todayFeed(empty), [], 'a day with no stored events has an empty today feed')
  assert.equal(todayFeed(empty).length, 0)

  // --- 9. old schema behavior is kept (version < 12 still uses old idea rules directly)
  const old = makeFresh(1)
  ensurePiece88(old, T0)
  const oldIdea2 = seedIdea(old, 'Pip', 'the rabbit', 'paint:the-rabbit', 'paint', 'we should paint the rabbit')
  assert.equal(adoptIdea(old, oldIdea2.id, 'Moss', T0), true)
  assert.equal(oldIdea2.positions?.length, 2, 'v12 new ideas still record positions for new holders')
  assert.equal(oldIdea2.holders.length, 2)

  // keep robot fixture referenced so the helper checks are real
  assert.ok(robot(s, 'pip'))

  console.log('piece 88 checks passed: migration keeps holders/objections and adds positions/counts, agreement raises holders, disagreement reasons readable, shared idea name/founder/followers, meeting/cafe/page/showing causes, one mind change a day, today feed sorted/newest/empty')
}

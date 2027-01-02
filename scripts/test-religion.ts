/**
 * Piece 86 focused checks: religion start at 3 holders, belief in progress at
 * 2 holders, founder first holder, real-cause joins with one mind change a day,
 * recorded leaves and dissolution, kept/skipped rites, plain names, tick
 * cadence and schema 9 to 10 migration. No network or model call is made.
 */
import { strict as assert } from 'node:assert'
import type { Belief, BeliefPosition, Circle, CreatureState, Custom, SharedJob } from '../shared/types'
import { religionProgress } from '../shared/religion'
import {
  beliefHolderCount,
  ensurePiece86,
  generateReligionName,
  joinReligionFollower,
  keepReligionRites,
  leaveReligion,
  maybeFormReligions,
  RELIGION_MIN_HOLDERS,
} from './mind/belief'
import { changeMind } from './mind/copies'
import { exchangeReligionAtMeeting } from './mind/religion'
import { ensurePiece78 } from './mind/ideas'
import { ensurePiece79 } from './mind/politics'
import { ensurePiece81 } from './mind/computer'
import { ensurePiece85, tickCadence } from './mind/apply'

const DAY = 23
const T0 = new Date('2026-12-29T06:30:00.000Z')
const at = (minute = 0): Date => new Date(T0.getTime() + minute * 60_000)

const pos = (name: string, minute: number, stance: 'agree' | 'disagree' = 'agree', why = 'I did the custom on day 23.'): BeliefPosition => ({
  name,
  at: at(minute).toISOString(),
  day: DAY,
  stance,
  why,
  refs: [],
})

const custom = (): Custom => ({
  id: 'custom-pond',
  circleId: 'circle-pond',
  circleName: 'The Pond Circle',
  words: 'the pond looks best at night',
  place: 'pond',
  placeLabel: 'the pond',
  category: 'pond',
  kindKey: 'job:pond',
  members: ['Rivet', 'Moss', 'Pip'],
  memberCount: 3,
  firstDay: 22,
  lastDay: 23,
  count: 2,
  days: [22, 23],
  status: 'live',
  createdDay: 22,
  occurrences: [
    { at: at(-1440).toISOString(), day: 22, names: ['Moss', 'Pip'], source: 'sharedJob', sourceId: 'job-pond-22', text: 'Moss and Pip sat by the pond.' },
    { at: T0.toISOString(), day: 23, names: ['Moss', 'Pip'], source: 'sharedJob', sourceId: 'job-pond-23', text: 'Moss and Pip sat by the pond.' },
  ],
  refs: [
    { source: 'sharedJob', id: 'job-pond-22', at: at(-1440).toISOString(), day: 22, text: 'Moss and Pip sat by the pond.', names: ['Moss', 'Pip'] },
    { source: 'sharedJob', id: 'job-pond-23', at: T0.toISOString(), day: 23, text: 'Moss and Pip sat by the pond.', names: ['Moss', 'Pip'] },
  ],
})

const circle = (): Circle => ({
  id: 'circle-pond',
  at: T0.toISOString(),
  day: DAY,
  name: 'The Pond Circle',
  ideaId: 'idea-pond',
  ideaWords: 'the pond looks best at night',
  members: ['Rivet', 'Moss', 'Pip'],
  custom: 'sit at the pond at night',
  category: 'pond',
  subject: 'the pond',
  status: 'live',
  left: [],
  customs: [],
})

const belief = (positions: BeliefPosition[]): Belief => ({
  id: 'belief-pond',
  circleId: 'circle-pond',
  at: T0.toISOString(),
  day: DAY,
  words: 'We hold it true that "the pond looks best at night".',
  customIds: ['custom-pond'],
  customs: ['the pond looks best at night'],
  status: 'live',
  support: positions.filter((p) => p.stance === 'agree').length,
  disagree: positions.filter((p) => p.stance === 'disagree').length,
  memberCount: 3,
  positions,
  formedDay: DAY,
  majoritySinceDay: DAY,
  refs: [{ source: 'custom', id: 'custom-pond', at: T0.toISOString(), day: DAY, text: 'the pond looks best at night' }],
})

const fresh = (positions: BeliefPosition[] = [pos('Moss', 0), pos('Pip', 1), pos('Rivet', 2)]): CreatureState => {
  const state = {
    version: 9,
    name: 'Rivet',
    day: DAY,
    hour: 10,
    localDate: '2026-12-29',
    lastTick: T0.toISOString(),
    ticks: 1,
    place: 'pond',
    sleeping: false,
    thought: '',
    activity: 'standing at the pond',
    lastAction: 'walk',
    memory: [],
    neighbours: [
      { id: 'cog', name: 'Cog', place: 'house', lastAction: 'walk', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'pip', name: 'Pip', place: 'pond', lastAction: 'walk', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'moss', name: 'Moss', place: 'pond', lastAction: 'walk', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'ruby', name: 'Ruby', place: 'garden', lastAction: 'walk', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
    ],
    robotEvents: [],
    showings: [],
    ideas: [],
    circles: [circle()],
    rules: [],
    sharedJobs: [] as SharedJob[],
    customs: [custom()],
    beliefs: [belief(positions)],
    cults: [],
    religions: [],
    societyHistory: [],
    riteLog: [],
    riteEvents: [],
    lookups: [],
    wants: [],
    journal: [],
  } as unknown as CreatureState
  ensurePiece86(state, T0)
  ensurePiece81(state, T0)
  return state
}

const setDayHour = (s: CreatureState, day: number, hour: number): void => {
  s.day = day
  s.hour = hour
  s.localDate = new Date(Date.UTC(2026, 11, 29 + (day - DAY))).toISOString().slice(0, 10)
  s.lastTick = new Date(Date.UTC(2026, 11, 29 + (day - DAY), Math.floor(hour))).toISOString()
}

export function run(): void {
  // 1. Two holders stay a belief in progress, and the page text says how many more are needed.
  {
    const two = fresh([pos('Moss', 0), pos('Pip', 1)])
    assert.equal(beliefHolderCount(two.beliefs![0]), 2, 'two real holders')
    maybeFormReligions(two, at(2))
    assert.equal((two.religions ?? []).filter((r) => r.status === 'live').length, 0, 'two holders do not start a religion')
    const prog = religionProgress(two.beliefs![0])
    assert.equal(prog.holders, 2, 'page says two holders')
    assert.equal(prog.need, 1, 'page says one more is needed')
    assert.match(prog.text, /2 holders · needs 1 more/, 'page text says how many more are needed')
    assert.equal(RELIGION_MIN_HOLDERS, 3, 'the real threshold is three holders')

    // 2. A third holder starts a religion with a plain name, founder, followers, day and rite.
    const three = fresh([pos('Pip', 2), pos('Moss', 0), pos('Rivet', 1)])
    const religions = maybeFormReligions(three, at(3))
    const rel = religions.find((r) => r.status === 'live')!
    assert.ok(rel, 'three holders start a religion')
    assert.equal(rel.name, 'the pond religion', 'name is built in plain words from the belief')
    assert.equal(rel.founder, 'Moss', 'founder is the first holder, not the array order')
    assert.deepEqual(rel.followers, ['Moss', 'Rivet', 'Pip'], 'followers are the real holders')
    assert.equal(rel.startedDay, DAY, 'started day is stored')
    assert.equal(rel.rites.length, 1, 'religion has its own rite')
    const rite = rel.rites[0]
    assert.ok(rite.words && rite.place && rite.action && Number.isFinite(Number(rite.hour)), 'rite has words, place, hour and action')
    assert.ok(rel.refs.some((r) => r.source === 'belief' && r.id === 'belief-pond'), 'religion references the real belief')
    assert.ok(three.societyHistory!.some((h) => h.kind === 'religion' && h.text.includes('the pond religion')), 'founding is in history')
    assert.ok(three.societyHistory!.some((h) => h.kind === 'join' && h.who === 'Moss'), 'join history lines exist')
  }

  // 3. A telling join records a mind change with a real stored cause, and one mind change a day holds.
  {
    const s = fresh()
    maybeFormReligions(s, at(3))
    const rel = s.religions!.find((r) => r.status === 'live')!
    assert.equal(rel.followers.includes('Cog'), false, 'Cog is not a holder yet')
    const events = exchangeReligionAtMeeting(s, ['Moss', 'Cog'], at(10))
    assert.ok(events.some((e) => e.kind === 'religion' && e.who.includes('Moss') && e.who.includes('Cog')), 'a real telling event is stored')
    const telling = s.robotEvents!.find((e) => e.kind === 'religion' && e.who.includes('Cog'))!
    assert.ok(telling && telling.id, 'telling event has a real id')
    assert.ok(s.beliefs![0].positions.some((p) => p.name === 'Cog' && p.stance === 'agree'), 'Cog now holds the belief')
    assert.ok(rel.followers.includes('Cog'), 'Cog is now a follower')
    assert.ok(rel.joined.some((j) => j.name === 'Cog' && j.why.includes('Moss')), 'join is recorded with its real reason')
    const change = s.mindChanges!.find((c) => c.who === 'Cog')
    assert.ok(change, 'join records one mind change')
    assert.equal(change!.kind, 'belief-join', 'mind change kind is belief join')
    assert.equal(change!.cause.kind, 'telling', 'cause is the real telling')
    assert.equal(change!.cause.refId, telling.id, 'cause references the stored telling event id')
    assert.ok(change!.before.includes('did not hold') && change!.after.includes('hold the belief'), 'before and after are stored')
    assert.ok(s.societyHistory!.some((h) => h.kind === 'join' && h.who === 'Cog'), 'join history line is stored')

    const again = changeMind(s, {
      who: 'Cog',
      kind: 'belief-join',
      targetId: 'belief-pond',
      why: 'I changed my mind again today',
      cause: { kind: 'telling', refId: telling.id },
      at: at(11),
    })
    assert.equal(again.change, null, 'a robot cannot change two minds in one day')
    assert.match(again.why, /already changed one mind today/, 'refusal explains the one-change-a-day rule')
    assert.equal(s.mindChanges!.filter((c) => c.who === 'Cog').length, 1, 'refused change is not stored')

    // A real page read can also make a join with its real cause.
    const s2 = fresh()
    maybeFormReligions(s2, at(3))
    s2.computer!.learnings.push({
      id: 'learn-1',
      robot: 'Ruby',
      at: at(4).toISOString(),
      day: DAY,
      sessionId: 's-1',
      questionId: 'q-1',
      question: 'What is the pond like at night?',
      words: 'I read on "Pond" that the pond is quiet at night.',
      excerpt: 'The pond is quiet at night.',
      url: 'https://en.wikipedia.org/wiki/Pond',
      title: 'Pond',
      fetchedAt: at(4).toISOString(),
      httpStatus: 200,
      outcome: 'answered',
      refs: [],
    } as never)
    const pageJoin = changeMind(s2, {
      who: 'Ruby',
      kind: 'belief-join',
      targetId: 'belief-pond',
      why: 'I read that the pond is quiet at night, so I hold the belief.',
      cause: { kind: 'page-read', refId: 'learn-1' },
      at: at(5),
    })
    assert.ok(pageJoin.change, 'a real page read allows a belief join')
    assert.equal(pageJoin.change!.cause.kind, 'page-read', 'page read cause is stored')
    assert.ok(s2.religions![0].followers.includes('Ruby'), 'the page reader becomes a follower')

    // A real showing can also make a join with its real cause.
    const s3 = fresh()
    maybeFormReligions(s3, at(3))
    s3.showings!.push({
      id: 'showing-1',
      at: at(4).toISOString(),
      day: DAY,
      from: 'Moss',
      to: 'Cog',
      paintingId: 'painting-pond',
      title: 'The pond at night',
      subject: 'the pond',
      subjectKey: 'pond:the-pond',
      category: 'pond',
      place: 'pond',
      placeLabel: 'the pond',
      outcome: 'shown',
    } as never)
    const showJoin = changeMind(s3, {
      who: 'Cog',
      kind: 'belief-join',
      targetId: 'belief-pond',
      why: 'I saw the painting of the pond at night and I hold the belief.',
      cause: { kind: 'showing', refId: 'showing-1' },
      at: at(5),
    })
    assert.ok(showJoin.change, 'a real showing allows a belief join')
    assert.equal(showJoin.change!.cause.kind, 'showing', 'showing cause is stored')

    // A real rule vote can also make a join with its real cause.
    const s4 = fresh()
    maybeFormReligions(s4, at(3))
    s4.rules!.push({
      id: 'rule-pond',
      at: at(4).toISOString(),
      day: DAY,
      by: 'Moss',
      words: 'the pond edge is for sitting quietly',
      why: 'the pond looks best at night',
      subjectKey: 'rule:pond',
      subject: 'the pond',
      category: 'pond',
      status: 'passed',
      passedDay: DAY,
      votes: [{ name: 'Cog', vote: 'yes', why: 'I agree with the pond rule', at: at(4).toISOString() }],
      followed: [],
      broken: [],
    } as never)
    const voteJoin = changeMind(s4, {
      who: 'Cog',
      kind: 'belief-join',
      targetId: 'belief-pond',
      why: 'I voted yes on the pond rule and I hold the belief.',
      cause: { kind: 'rule-vote', refId: 'rule-pond' },
      at: at(5),
    })
    assert.ok(voteJoin.change, 'a real rule vote allows a belief join')
    assert.equal(voteJoin.change!.cause.kind, 'rule-vote', 'rule vote cause is stored')
    assert.ok(s4.religions![0].followers.includes('Cog'), 'the voter becomes a follower')
  }

  // 4. A follower can leave with a recorded reason, and the last leave ends the religion in history.
  {
    const s = fresh()
    maybeFormReligions(s, at(3))
    const rel = s.religions![0]
    joinReligionFollower(s, rel.id, 'Cog', 'Moss told me about the pond religion.', at(4), { cause: 'telling' })
    const left = leaveReligion(s, rel.id, 'Cog', 'I no longer feel the pond religion is mine.', at(5), { cause: 'I chose a different path', refs: [{ source: 'religion', id: rel.id, at: at(5).toISOString(), day: DAY, text: rel.name }] })!
    assert.ok(left, 'a follower can leave')
    assert.equal(left.followers.includes('Cog'), false, 'leaver is removed from followers')
    assert.ok(left.left.some((l) => l.name === 'Cog' && l.why.includes('no longer feel')), 'leave keeps its reason')
    assert.ok(left.left[0].refs.some((r) => r.source === 'religion' && r.id === rel.id), 'leave references the religion')
    assert.ok(s.societyHistory!.some((h) => h.kind === 'leave' && h.who === 'Cog' && h.reason), 'leave history line has its reason')
    assert.ok(s.robotEvents!.some((e) => e.kind === 'religion' && e.who.includes('Cog') && e.title.includes('left')), 'leave event is recorded')
    assert.equal(rel.status, 'live', 'religion with followers stays live')

    // The last follower out dissolves the religion and keeps it in history as ended.
    // First add Cog back so we can remove the exact set of followers in this test.
    joinReligionFollower(s, rel.id, 'Cog', 'I returned to the pond religion.', at(6), { cause: 'telling' })
    const names = [...rel.followers]
    let last: typeof rel | null = null
    for (let i = 0; i < names.length; i++) {
      last = leaveReligion(s, rel.id, names[i], `I left on purpose (${i}).`, at(10 + i), { cause: 'a real disagreement' })
    }
    assert.ok(last, 'leaves return the religion')
    assert.equal(rel.followers.length, 0, 'no followers remain')
    assert.equal(rel.status, 'ended', 'empty religion ends')
    assert.equal(rel.endedDay, DAY, 'ended day is stored')
    assert.equal(rel.endReason, 'no followers left', 'end reason is stored')
    assert.ok(rel.rites.every((r) => r.status === 'ended'), 'its rite ends with it')
    assert.ok(s.religions!.includes(rel), 'ended religion stays in the state history')
    assert.equal(s.religions!.filter((r) => r.status === 'live').length, 0, 'ended religion is not live')
    const dissolved = s.societyHistory!.find((h) => h.kind === 'dissolve' && h.who === rel.name)
    assert.ok(dissolved && dissolved.text.includes('ended'), 'dissolve history line is stored')
    assert.equal(dissolved!.reason, 'no followers left', 'dissolve history keeps its reason')
  }

  // 5. Each follower keeps or skips the rite, with a reason, and two real kept days count as a rite.
  {
    const s = fresh()
    maybeFormReligions(s, at(3))
    const rel = s.religions![0]
    setDayHour(s, DAY, 23)
    // Rivet and Moss can keep; Pip is at another place after another act and skips.
    const pip = s.neighbours!.find((n) => n.name === 'Pip')!
    pip.place = 'garden'
    pip.lastAction = 'act'
    pip.activity = 'painting at the easel'
    keepReligionRites(s, new Date('2026-12-29T23:10:00.000Z'))
    const log1 = s.riteLog!.find((e) => e.cultId === rel.id && e.day === DAY)!
    assert.ok(log1, 'rite day is logged')
    assert.equal(log1.members.length, 3, 'every follower has a part in the rite day')
    for (const m of log1.members) {
      assert.ok(m.status === 'kept' || m.status === 'skipped', `follower ${m.name} is kept or skipped`)
      assert.ok(m.reason && m.reason.length > 0, `follower ${m.name} has a real reason`)
    }
    assert.ok(log1.kept.includes('Rivet') && log1.kept.includes('Moss'), 'free followers at the rite place keep the rite')
    assert.ok(log1.skipped.includes('Pip'), 'the follower who stayed elsewhere skips the rite')
    assert.ok(log1.members.find((m) => m.name === 'Pip')!.reason.includes('garden'), 'skip reason names the real place')
    assert.equal(log1.counts, false, 'one kept day is not yet a counted rite')

    // Next day Pip is back; all three keep it, so the rite counts on two real days.
    setDayHour(s, DAY + 1, 23)
    pip.place = 'pond'
    pip.lastAction = 'walk'
    pip.activity = 'walking'
    keepReligionRites(s, new Date('2026-12-30T23:10:00.000Z'))
    const log2 = s.riteLog!.find((e) => e.cultId === rel.id && e.day === DAY + 1)!
    assert.ok(log2, 'second rite day is logged')
    assert.deepEqual(log2.kept.sort(), ['Moss', 'Pip', 'Rivet'], 'all followers keep on the second day')
    assert.equal(log2.counts, true, 'kept on two days counts as a rite')
    assert.ok(rel.rites[0].daysKept!.length >= 2, 'rite stores two kept days')
  }

  // 6. A name never doubles a word, stays lower-case, and uses only words from the belief.
  {
    const cases = [
      { words: 'We hold it true that "the pond looks best at night".', customs: ['the pond looks best at night'], want: 'the pond religion' },
      { words: 'We hold it true that "the warm seeds grow in the greenhouse".', customs: ['the warm seeds grow in the greenhouse'], want: 'the warm seeds religion' },
      { words: 'We hold it true that "the the pond pond looks best".', customs: ['the the pond pond looks best'], want: 'the pond religion' },
    ]
    for (const c of cases) {
      const b = { ...belief([]), words: c.words, customs: c.customs } as Belief
      const name = generateReligionName(b)
      assert.ok(!/\b([a-z]+)\s+\1\b/i.test(name), `no doubled word in name: ${name}`)
      assert.ok(name.startsWith('the ') && name.endsWith(' religion'), `plain religion name: ${name}`)
      assert.equal(name, name.toLowerCase(), `no proper nouns invented: ${name}`)
      assert.equal(name, c.want, `expected plain name: ${name}`)
      for (const tok of name.split(' ')) {
        if (tok === 'the' || tok === 'religion') continue
        assert.ok(c.words.toLowerCase().includes(tok), `name word ${tok} comes from the belief words`)
      }
    }
  }

  // 7. The tick cadence gives every robot a turn in one live day.
  {
    const cadence = tickCadence(2, 526_000, 5)
    assert.equal(cadence.enoughForEveryRobot, true, 'measured tick cadence is enough for every robot')
    assert.ok(cadence.ticksPerHour > 6.8 && cadence.ticksPerHour < 6.9, 'measured ticks per hour is real')
    assert.ok(cadence.ticksPerDay > 13.6, 'a 2 hour day has more than 13 ticks')
    assert.ok(cadence.ticksPerRobotPerDay >= 1, 'each robot has at least one tick per day')
    assert.ok(cadence.minutesForOneTurnEach <= 120, 'five robot turns fit inside the 2 hour day')
    const worst = tickCadence(2, 12 * 60_000, 5)
    assert.equal(worst.enoughForEveryRobot, true, 'even the 12 minute job timeout leaves enough ticks for all five robots')
    const oldDay = tickCadence(24, 526_000, 5)
    assert.ok(oldDay.ticksPerDay > cadence.ticksPerDay, 'a longer day has more ticks')
  }

  // 8. Schema 9 to 10 migration keeps old data and older migrators do not downgrade it.
  {
    const old = fresh()
    old.version = 9 as never
    delete (old as unknown as { religions?: unknown }).religions
    const keptCult = { id: 'cult-old', status: 'live', name: 'The old Circle', members: ['Moss'] }
    old.cults = [keptCult as never]
    const beforeCircle = old.circles!.length
    const beforeCustom = old.customs!.length
    const beforeBelief = old.beliefs!.length
    const changed = ensurePiece86(old, at(20))
    assert.equal(changed, true, 'v9 migrates to religion fields')
    assert.equal(old.version, 10, 'schema version becomes 10')
    assert.ok(Array.isArray(old.religions), 'religions list exists')
    assert.equal(old.circles!.length, beforeCircle, 'old circles kept')
    assert.equal(old.customs!.length, beforeCustom, 'old customs kept')
    assert.equal(old.beliefs!.length, beforeBelief, 'old beliefs kept')
    assert.equal(old.cults![0].id, 'cult-old', 'old cult data kept unchanged')
    assert.equal(old.liveBuild, 'p86', 'piece 86 build marker is stored')
    ensurePiece78(old, at(21))
    ensurePiece79(old, at(21))
    ensurePiece85(old, at(21))
    ensurePiece86(old, at(21))
    assert.equal(old.version, 10, 'older migrators never downgrade schema 10')
    assert.equal(ensurePiece86(old, at(21)), false, 'a second migration pass leaves state alone')
  }

  console.log('piece 86 checks passed: 3 holders start a religion, 2 holders stay in progress with holders/needs on page, founder is first holder, telling/page-read/showing/rule-vote joins record one mind change and real cause a day, leave recorded, empty religion ends in history, rite kept or skipped per follower and counts on 2 days, plain name never doubles, tick cadence fits every robot in a day, v9 to v10 migration keeps old data')
}

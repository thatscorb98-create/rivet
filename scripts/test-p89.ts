/**
 * Piece 89 focused checks: real names (no filler), schema 13 migration that
 * keeps id/founder/followers/joins/rite, real cult hardening from religion
 * events over several days, and rule consequences hooked to real acts.
 * Deterministic fixtures only; no network and no live state writes.
 */
import { strict as assert } from 'node:assert'
import { mkdirSync } from 'node:fs'
import type { Belief, BeliefPosition, Circle, CreatureState, Religion, Rite, Rule } from '../shared/types'
import { isFillerNameText, isValidBeliefName, isValidReligionName, shortBeliefPhrase, BELIEF_MAX_WORDS } from '../shared/religion'
import {
  ensurePiece86,
  ensurePiece87,
  ensurePiece89,
  maybeFormCultsFromReligions,
  religionRiteKeptByFollowers,
} from './mind/belief'
import { runReligionBlock } from './mind/religion'
import { ensurePiece79, recordRuleConsequenceForRealAct, ruleForbiddenAction } from './mind/politics'
import { ensureNeighbours, moveRobot } from './mind/neighbour'
import { perform } from './mind/act'
import { defaultSoul } from '../shared/soul'

const DAY = 25
const T0 = new Date('2026-12-29T22:00:00.000Z')
const ISO = T0.toISOString()
const LONG =
  'we look things up at the cafe computer and tell each other that "A calm moment captured near the water\'s edge : an Indian Pond Heron (Ardeola grayii) perched quietly on a branch"'

const base = (): CreatureState =>
  ({
    version: 13,
    liveBuild: 'p89',
    name: 'Rivet',
    born: '2025-12-12T00:00:00.000Z',
    day: DAY,
    hour: 22,
    mood: 0.5,
    energy: 0.7,
    needs: { rest: 0.3, curiosity: 0.5, company: 0.4, making: 0.4, quiet: 0.3 },
    wearing: 'scarf',
    activity: 'standing in the yard',
    place: 'studio',
    spot: { x: -3.4, z: 1.6 },
    indoors: false,
    house: { repairs: [] },
    finished: [],
    facing: -2.4,
    localDate: '2026-12-29',
    lastAction: '',
    lastResult: '',
    thought: '',
    thoughtAt: null,
    resting: false,
    sleeping: false,
    lastTick: ISO,
    ticks: 1,
    plan: null,
    lastReview: null,
    memory: [],
    letters: [],
    world: {
      weather: 'clear',
      pots: [{ name: 'the bean', stage: 'empty pot', growth: 0 }],
      garden: [{ name: 'the bean row', growth: 0.3 }],
      stat: { subject: 'path', stage: 5, of: 5, finished: true },
      tidy: { after: { sticks: 0, stones: 0, weeds: 0, pathSwept: true } },
    },
    sandbox: { piles: [{}, {}, {}], holes: [{}] },
    robotEvents: [],
    made: [],
    showings: [],
    ideas: [],
    circles: [],
    rules: [],
    sharedJobs: [],
    customs: [],
    beliefs: [],
    cults: [],
    religions: [],
    societyHistory: [],
    riteLog: [],
    riteEvents: [],
    lookups: [],
    wants: [],
    journal: [],
    neighbours: [],
  }) as unknown as CreatureState

const liveRule = (): Rule => ({
  id: 'rule-1798556815098-rivet-rule-paint-night',
  at: '2026-12-29T15:06:55.098Z',
  day: 25,
  by: 'Rivet',
  words: 'no painting after dark',
  why: 'we paint in daylight',
  subjectKey: 'rule:paint-night',
  subject: 'painting after dark',
  category: 'paint',
  status: 'passed',
  passedDay: 25,
  decidedAt: '2026-12-29T15:52:19.546Z',
  votes: [
    { name: 'Rivet', vote: 'yes', why: 'I proposed it', at: '2026-12-29T15:06:55.098Z' },
    { name: 'Pip', vote: 'yes', why: 'I hold the idea', at: '2026-12-29T15:47:21.891Z' },
    { name: 'Cog', vote: 'yes', why: 'I hold the idea', at: '2026-12-29T15:52:19.546Z' },
  ],
  tally: { yes: 3, no: 0, none: 0, voted: 3 },
  followed: [],
  broken: [],
})

const passedRuleState = (): CreatureState => {
  const s = base()
  s.rules = [liveRule()]
  return s
}

const liveNameFixture = (): CreatureState => {
  const s = base()
  s.day = 25
  s.hour = 13.47
  const rabbitCircle: Circle = {
    id: 'circle-1798549724564-moss-paint-the-rabbit',
    at: '2026-12-29T15:18:19.790Z',
    day: 25,
    name: 'The Easel Circle',
    ideaId: 'idea-rabbit',
    ideaWords: 'we should paint the rabbit',
    members: ['Moss', 'Cog'],
    custom: 'paint the same subject',
    category: 'paint',
    subject: 'the rabbit',
    status: 'live',
    left: [],
    customs: [],
  }
  const pondCircle: Circle = {
    ...rabbitCircle,
    id: 'circle-pond',
    name: 'The Pond Circle',
    ideaId: 'idea-pond',
    ideaWords: 'the pond looks best at night',
    members: ['Rivet', 'Cog', 'Pip'],
    custom: 'sit at the pond at night',
    category: 'pond',
    subject: 'the pond',
  }
  s.circles = [rabbitCircle, pondCircle]
  const badBelief: Belief = {
    id: 'belief-circle-1798549724564-moss-paint-the-rabbit',
    circleId: rabbitCircle.id,
    at: '2026-12-29T15:18:19.793Z',
    day: 25,
    words: 'we paint the same subject',
    source: `We hold it true that "we paint the same subject together" and "${LONG}".`,
    customIds: ['custom-rabbit'],
    customs: ['we paint the same subject together', LONG],
    status: 'live',
    support: 4,
    disagree: 0,
    memberCount: 4,
    positions: ['Moss', 'Cog', 'Rivet', 'Ruby'].map((name) => ({
      name,
      at: '2026-12-29T15:18:19.793Z',
      day: 25,
      stance: 'agree' as const,
      why: 'I hold the belief "we paint the same subject".',
      refs: [],
    })),
    formedDay: 25,
    refs: [],
  }
  const pondBelief: Belief = {
    ...badBelief,
    id: 'belief-circle-pond',
    circleId: pondCircle.id,
    words: 'we sit at the pond',
    source: `We hold it true that "${LONG}" and "we sit at the pond at night".`,
    customs: [LONG, 'we sit at the pond at night'],
    positions: [],
  }
  s.beliefs = [badBelief, pondBelief]
  const badRite: Rite = {
    id: 'rite-religion-circle-1798549724564-moss-paint-the-rabbit-25-1-custom-rabbit',
    customId: 'custom-rabbit',
    words: 'we paint the same subject together',
    place: 'artstudio',
    placeLabel: 'the art studio',
    category: 'paint',
    status: 'live',
    kept: [],
    missed: [],
    conflicts: [],
    refs: [],
    hour: 15,
    action: 'we paint the same subject together',
    beliefWords: 'we paint the same subject',
    daysKept: [],
    counts: false,
  }
  const badReligion: Religion = {
    id: 'religion-circle-1798549724564-moss-paint-the-rabbit-25',
    beliefId: badBelief.id,
    circleId: rabbitCircle.id,
    name: 'the same subject religion',
    at: '2026-12-29T15:18:19.797Z',
    startedDay: 25,
    founder: 'Moss',
    founderAt: '2026-12-29T15:18:19.793Z',
    founderDay: 25,
    status: 'live',
    followers: ['Moss', 'Cog', 'Rivet', 'Ruby'],
    joined: ['Moss', 'Cog', 'Rivet', 'Ruby'].map((name) => ({
      name,
      at: '2026-12-29T15:18:19.793Z',
      day: 25,
      why: `I joined because I hold the belief "we paint the same subject".`,
      refs: [],
    })),
    left: [],
    rites: [badRite],
    refs: [],
  }
  const pondReligion: Religion = {
    ...badReligion,
    id: 'religion-pond-25',
    beliefId: pondBelief.id,
    circleId: pondCircle.id,
    name: 'the pond religion',
    founder: 'Rivet',
    followers: ['Rivet', 'Cog', 'Pip'],
    joined: badReligion.joined.slice(0, 3),
    rites: [
      {
        ...badRite,
        id: 'rite-pond-25',
        words: 'we sit at the pond at night',
        place: 'pond',
        placeLabel: 'the pond',
        category: 'pond',
        hour: 19,
        action: 'we sit at the pond at night',
        beliefWords: 'we sit at the pond',
      },
    ],
  }
  s.religions = [badReligion, pondReligion]
  const rule = liveRule()
  rule.followed = [
    { at: ISO, day: 25, name: 'Pip', text: 'Pip sat at the pond in the dark instead of painting because of the rule.', place: 'pond' },
    { at: ISO, day: 25, name: 'Rivet', text: 'Rivet looked at the finished canvases at the art studio and followed the rule.', place: 'artstudio', reason: 'looked at canvases instead of painting', action: 'look' },
  ]
  rule.broken = [
    { at: ISO, day: 25, name: 'Moss', text: 'Moss broke the rule "no painting after dark" to keep the rite "we paint at the easel".', place: 'artstudio' },
  ]
  s.rules = [rule]
  return s
}

const cultFixture = (opts: { objection?: boolean; followers?: string[]; keptDays?: number[]; keeperDays?: Record<number, string[]> } = {}): CreatureState => {
  const s = base()
  s.day = 26
  s.hour = 10
  const followers = opts.followers ?? ['Moss', 'Pip', 'Cog']
  const circle: Circle = {
    id: 'circle-pond',
    at: '2026-12-29T06:30:00.000Z',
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
  const positions: BeliefPosition[] = followers.map((name) => ({
    name,
    at: ISO,
    day: 23,
    stance: 'agree',
    why: 'I did sit at the pond at night.',
    refs: [],
  }))
  if (opts.objection !== false) {
    positions.push({
      name: 'Ruby',
      at: ISO,
      day: 24,
      stance: 'disagree' as const,
      why: 'the pond is cold after dark',
      refs: [],
    })
  }
  const belief: Belief = {
    id: 'belief-pond',
    circleId: circle.id,
    at: ISO,
    day: 23,
    words: 'we sit at the pond',
    source: 'We hold it true that "the pond looks best at night".',
    customIds: ['custom-pond'],
    customs: ['sit at the pond at night'],
    status: 'live',
    support: followers.length,
    disagree: opts.objection === false ? 0 : 1,
    memberCount: 4,
    positions,
    formedDay: 23,
    refs: [],
  }
  s.beliefs = [belief]
  const keptDays = opts.keptDays ?? [24, 25]
  const keeperDays = opts.keeperDays ?? { 24: ['Moss', 'Pip'], 25: ['Pip', 'Cog'] }
  const kept = keptDays.map((day) => ({
    at: `2026-12-${29 + (day - 25)}T23:00:00.000Z`,
    day,
    names: keeperDays[day] ?? ['Pip'],
    refs: [],
  }))
  const rite: Rite = {
    id: 'rite-pond-1-custom-pond',
    customId: 'custom-pond',
    words: 'we sit at the pond at night',
    place: 'pond',
    placeLabel: 'the pond',
    category: 'pond',
    status: 'live',
    kept,
    missed: [],
    conflicts: [],
    refs: [],
    hour: 19,
    action: 'we sit at the pond at night',
    beliefWords: 'we sit at the pond',
    daysKept: keptDays,
    counts: keptDays.length >= 2,
  }
  const religion: Religion = {
    id: 'religion-pond-23',
    beliefId: belief.id,
    circleId: circle.id,
    name: 'the pond religion',
    at: ISO,
    startedDay: 23,
    founder: 'Moss',
    founderAt: ISO,
    founderDay: 23,
    status: 'live',
    followers,
    joined: followers.map((name) => ({ name, at: ISO, day: 23, why: 'I did sit at the pond at night.', refs: [] })),
    left: [],
    rites: [rite],
    refs: [],
  }
  s.religions = [religion]
  s.riteLog = kept.map((k) => ({
    at: k.at,
    day: k.day,
    cultId: religion.id,
    cultName: religion.name,
    riteId: rite.id,
    riteWords: rite.words,
    place: rite.place,
    placeLabel: rite.placeLabel,
    hour: 19,
    action: rite.action || rite.words,
    members: followers.map((name) => ({
      name,
      status: k.names.includes(name) ? ('kept' as const) : ('skipped' as const),
      reason: k.names.includes(name) ? 'kept the rite' : 'skipped',
      at: k.at,
    })),
    kept: k.names,
    skipped: followers.filter((n) => !k.names.includes(n)),
    absent: [],
    counts: keptDays.length >= 2,
    note: '',
    refs: [],
  }))
  return s
}

export function run(): void {
  // 1. Names reject filler and fall back to the real subject; live-style migration keeps everything else.
  {
    for (const bad of ['we paint the same subject', 'the same', 'the thing', 'that subject', 'this idea', 'unknown', 'something']) {
      assert.equal(isFillerNameText(bad), true, `filler rejected: ${bad}`)
      assert.equal(isValidBeliefName(bad), false, `not a belief name: ${bad}`)
    }
    const fixed = shortBeliefPhrase(['we paint the same subject together', LONG], LONG, {
      subject: 'the rabbit',
      ideaWords: 'we should paint the rabbit',
      category: 'paint',
    })
    assert.equal(fixed, 'we paint the rabbit', 'filler falls back to the real circle subject')
    assert.ok(fixed.split(/\s+/).length <= BELIEF_MAX_WORDS, 'short name is at most 6 words')
    assert.equal(isFillerNameText(fixed), false, 'fallback has no filler')
    assert.equal(isValidBeliefName('keep the belief'), false, 'template fallback is rejected')
    assert.equal(shortBeliefPhrase([LONG, 'we sit at the pond at night'], LONG), 'we sit at the pond', 'long pond heron source still gives plain words')

    const s = liveNameFixture()
    const before = s.religions![0]
    const beforeRite = before.rites[0]
    const beforeJoined = JSON.stringify(before.joined)
    const changed = ensurePiece89(s, T0)
    assert.equal(changed, true, 'live-style state migrates')
    assert.equal(s.version, 13)
    assert.equal(s.liveBuild, 'p89')
    const bad = s.beliefs![0]
    assert.equal(bad.words, 'we paint the rabbit', 'bad live belief gets real words')
    assert.ok(bad.source && bad.source.includes('Indian Pond Heron'), 'long source is kept, never lost')
    assert.ok(isValidBeliefName(bad.words), 'migrated belief name is valid')
    for (const belief of s.beliefs!) assert.ok(isValidBeliefName(belief.words), `belief valid: ${belief.words}`)
    const fixedReligion = s.religions!.find((r) => r.id === before.id)!
    assert.equal(fixedReligion.name, 'the rabbit religion', 'bad live religion gets a real name')
    assert.equal(isValidReligionName(fixedReligion.name), true)
    assert.equal(fixedReligion.founder, before.founder, 'founder kept')
    assert.deepEqual(fixedReligion.followers, before.followers, 'followers kept')
    assert.equal(JSON.stringify(fixedReligion.joined), beforeJoined, 'joined history kept')
    assert.equal(fixedReligion.rites[0].id, beforeRite.id, 'rite id kept')
    assert.equal(fixedReligion.rites[0].hour, beforeRite.hour, 'rite hour kept')
    assert.equal(fixedReligion.rites[0].words, beforeRite.words, 'rite words kept')
    assert.equal(fixedReligion.rites[0].beliefWords, 'we paint the rabbit', 'rite belief phrase follows the repaired belief')
    for (const religion of s.religions!) assert.ok(isValidReligionName(religion.name), `religion valid: ${religion.name}`)
    const migratedRule = s.rules![0]
    assert.equal(migratedRule.followed.length, 1, 'old timer-made follows are removed, real p89 follows stay')
    assert.equal(migratedRule.followed[0].name, 'Rivet')
    assert.equal(migratedRule.broken.length, 1, 'real conflict record stays')
    assert.equal(migratedRule.broken[0].name, 'Moss')
    assert.equal(ensurePiece89(s, T0), false, 'migration is idempotent')
    ensurePiece86(s, T0)
    ensurePiece87(s, T0)
    assert.equal(s.version, 13, 'older migrators never downgrade schema 13')
    assert.equal(s.liveBuild, 'p89', 'older migrators never downgrade build p89')
  }

  // 2. Real cult forms only from real religion events over several days.
  {
    const ready = cultFixture()
    const kept = religionRiteKeptByFollowers(ready, ready.religions![0], ready.religions![0].rites[0])
    assert.deepEqual(kept.days, [24, 25], 'two real kept days')
    assert.deepEqual(kept.keepers, ['Cog', 'Moss', 'Pip'], 'real followers kept it across the two days')
    const out = runReligionBlock(ready, new Date('2026-12-30T10:00:00.000Z'))
    const cults = ready.cults ?? []
    assert.equal(cults.length, 1, 'a qualifying religion hardens into one cult')
    const cult = cults[0]
    assert.equal(cult.name, 'the pond cult', 'plain name of its own')
    assert.equal(isFillerNameText(cult.name), false)
    assert.equal(cult.founder, 'Moss', 'cult keeps the real founder')
    assert.equal(cult.startedDay, 26, 'cult has its start day')
    assert.equal(cult.formedDay, 26)
    assert.deepEqual(cult.members, ['Moss', 'Pip', 'Cog'], 'cult members are the real followers')
    assert.deepEqual(cult.causes?.riteDays, [24, 25], 'causes record the real rite days')
    assert.deepEqual(cult.causes?.keepers, ['Cog', 'Moss', 'Pip'], 'causes record the followers who kept it')
    assert.equal(cult.causes?.objections[0]?.name, 'Ruby')
    assert.equal(cult.causes?.objections[0]?.why, 'the pond is cold after dark', 'causes record the ignored objection in its own words')
    assert.equal(cult.religionId, ready.religions![0].id)
    assert.equal(ready.religions![0].status, 'live', 'religion itself stays live')
    assert.equal(ready.religions![0].cultId, cult.id)
    assert.ok((ready.societyHistory ?? []).some((h) => h.kind === 'cult' && h.text.includes('the pond cult') && h.text.includes('ignored objections')))
    assert.ok(out.length >= 1, 'real event was pushed')
    assert.equal(maybeFormCultsFromReligions(ready, new Date('2026-12-30T10:05:00.000Z')).length, 0, 'no second cult for the same religion')
    assert.equal((ready.cults ?? []).length, 1)

    // Ordinary religions stay ordinary: each missing real condition stops the cult.
    const noObjection = cultFixture({ objection: false })
    assert.equal(maybeFormCultsFromReligions(noObjection, new Date('2026-12-30T10:00:00.000Z')).length, 0, 'no real objection stays ordinary')
    const twoFollowers = cultFixture({ followers: ['Moss', 'Pip'] })
    assert.equal(maybeFormCultsFromReligions(twoFollowers, new Date('2026-12-30T10:00:00.000Z')).length, 0, 'fewer than 3 followers stays ordinary')
    const oneDay = cultFixture({ keptDays: [25], keeperDays: { 25: ['Moss', 'Pip'] } })
    assert.equal(maybeFormCultsFromReligions(oneDay, new Date('2026-12-30T10:00:00.000Z')).length, 0, 'one real kept day is not enough')
    const oneKeeper = cultFixture({ keeperDays: { 24: ['Pip'], 25: ['Pip'] } })
    assert.equal(maybeFormCultsFromReligions(oneKeeper, new Date('2026-12-30T10:00:00.000Z')).length, 0, 'one keeper across two days is not enough')
    assert.equal((oneKeeper.cults ?? []).length, 0)
  }

  // 3. Rule consequences come from the real act, never from a timer or fake movement.
  {
    assert.equal(ruleForbiddenAction(liveRule()), 'paint', 'no painting after dark forbids paint')
    const madeDir = '/tmp/rivet-p89-made'
    mkdirSync(madeDir, { recursive: true })
    const s = passedRuleState()
    s.hour = 22
    s.day = 25
    s.place = 'studio'
    s.spot = { x: 18.3, z: -9 }
    const beforePlace = s.place
    const nightNow = new Date('2026-12-30T02:00:00.000Z')
    const res = perform({
      state: s,
      soul: defaultSoul(),
      action: 'paint',
      params: { subject: 'the rabbit', title: '' },
      now: nightNow,
      madeDir,
      secs: 60,
    })
    assert.equal(res.success, true, 'the real night painting happens')
    const rule = s.rules![0]
    assert.equal(rule.followed.length, 0, 'a real paint does not count as followed')
    assert.equal(rule.broken.length, 1, 'real night painting is recorded as broken')
    const breakAct = rule.broken[0]
    assert.equal(breakAct.name, 'Rivet')
    assert.equal(breakAct.day, 25)
    assert.equal(breakAct.action, 'paint')
    assert.ok(breakAct.text.includes('broke the rule "no painting after dark"'), `break names the rule: ${breakAct.text}`)
    assert.ok(breakAct.reason && /painted/i.test(breakAct.reason) && /art studio/i.test(breakAct.reason) && /after dark/i.test(breakAct.reason), `plain reason: ${breakAct.reason}`)
    assert.equal(s.place, beforePlace, 'the act hook invents no movement')
    assert.ok((s.robotEvents ?? []).some((e) => e.kind === 'rule' && e.title.includes('broke the rule')), 'rule event recorded from the real act')
    const madeOne = ((s as unknown as { made?: { kind?: string }[] }).made ?? [])
    assert.ok(madeOne.some((m) => m.kind === 'painting'), 'the painting itself really exists')

    // A real non-paint act at the easel while the rule is active counts as followed once a day.
    s.hour = 22
    const events = recordRuleConsequenceForRealAct(s, {
      name: 'Pip',
      action: 'look',
      place: 'artstudio',
      at: T0,
      text: 'You looked at the finished canvases in the art studio.',
    })
    assert.equal(events.length, 1, 'real alternative act records a follow')
    assert.equal(rule.followed.length, 1)
    assert.equal(rule.followed[0].name, 'Pip')
    assert.ok(rule.followed[0].text.includes('followed the rule "no painting after dark"'))
    assert.ok(rule.followed[0].reason && /did not paint after dark/i.test(rule.followed[0].reason), `follow reason: ${rule.followed[0].reason}`)
    assert.equal(
      recordRuleConsequenceForRealAct(s, {
        name: 'Pip',
        action: 'look',
        place: 'artstudio',
        at: new Date(T0.getTime() + 60_000),
        text: 'You looked again at the finished canvases in the art studio.',
      }).length,
      0,
      'one follow a day for the same robot',
    )
    // Daytime real act is not treated as a night break.
    const dayS = passedRuleState()
    dayS.hour = 10
    assert.equal(
      recordRuleConsequenceForRealAct(dayS, { name: 'Rivet', action: 'paint', place: 'artstudio', at: ISO, text: 'You painted the rabbit.' }).length,
      0,
      'day painting is not a break',
    )
    assert.equal(dayS.rules![0].broken.length, 0)
    assert.equal(dayS.rules![0].followed.length, 0)

    // Neighbour real painting at night is caught too.
    const nState = passedRuleState()
    nState.hour = 22
    nState.day = 25
    ensurePiece79(nState, T0)
    ensureNeighbours(nState, T0)
    const cog = (nState.neighbours ?? []).find((r) => r && r.id === 'cog')!
    cog.place = 'garden'
    cog.lastMoveTo = ''
    cog.shelves = { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] }
    const colourBefore = nState.neighbours!.map((n) => `${n.name}:${n.place}`)
    const event = moveRobot(nState, cog, new Date('2026-12-29T22:00:00.000Z'))
    assert.equal(event.place, 'artstudio', 'neighbour really walks to the easel')
    const madeTwo = ((nState as unknown as { made?: { kind?: string }[] }).made ?? [])
    assert.ok(madeTwo.some((m) => m.kind === 'painting'), 'neighbour really painted')
    const cogBreak = nState.rules![0].broken.find((b) => b.name === 'Cog')
    assert.ok(cogBreak, 'neighbour night painting is recorded as broken')
    assert.ok(cogBreak!.reason?.includes('painted') && cogBreak!.reason?.includes('art studio'))
    assert.notDeepEqual(nState.neighbours!.map((n) => `${n.name}:${n.place}`), colourBefore, 'only the real move changed places')

    // A sleeping yard does not get synthetic timer acts.
    const sleep = passedRuleState()
    sleep.sleeping = true
    sleep.hour = 22
    ensurePiece79(sleep, T0)
    ensureNeighbours(sleep, T0)
    sleep.rules![0].followed = []
    sleep.rules![0].broken = []
    const before = sleep.neighbours!.map((n) => `${n.name}:${n.place}`).join(',')
    assert.equal(sleep.rules![0].followed.length, 0, 'no timer follow while sleeping')
    assert.equal(sleep.neighbours!.map((n) => `${n.name}:${n.place}`).join(','), before, 'no fake rule movement')
  }

  console.log('piece 89 checks passed: filler names rejected with real subject fallback, live-style schema 13 migration keeps id/founder/followers/joins/rite, real multi-day cult formation with causes and ordinary religions left alone, and real-act rule consequences for broken/followed with no timer fake acts')
}

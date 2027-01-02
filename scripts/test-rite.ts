/**
 * Focused checks for piece 84: one real rite per cult, the daily rite log,
 * real effects, outsider copies, the phrase guard, the new fetch path and the
 * v7 to v8 migration. No network or model call is made.
 */
import { strict as assert } from 'node:assert'
import type { Belief, Circle, CreatureState, Cult, Custom, Rite, RiteDayLog, RiteEvent, SharedJob } from '../shared/types'
import {
  copyRiteAsCustom,
  cultHasRealRite,
  deriveCustoms,
  enforceRiteCaps,
  ensureBeliefs,
  ensurePiece80,
  ensurePiece84,
  liveCults,
  maybeFormCults,
  recordRiteDay,
  RITE_COUNT_NOTE,
  MAX_RITE_LOG,
  MAX_RITE_EVENTS,
  MAX_RITES_PER_CULT,
} from './mind/belief'
import {
  askableSearchPhrase,
  questionForRobot,
  looksCutFragment,
  lookupThroughComputer,
  shortSearchPhrase,
} from './mind/computer'
import { ensurePiece82 } from './mind/computer'

const DAY = 23
const T0 = new Date('2026-12-29T06:30:00.000Z')
const atDay = (day: number, hour = 6): Date => new Date(T0.getTime() + (day - DAY) * 86_400_000 + (hour - 6) * 3_600_000)

const circle = (over: Partial<Circle> = {}): Circle => ({
  id: 'circle-easel',
  at: T0.toISOString(),
  day: DAY,
  name: 'The Easel Circle',
  ideaId: 'idea-artstudio',
  ideaWords: 'we should paint the artstudio',
  members: ['Rivet', 'Moss', 'Pip'],
  custom: 'paint the same subject',
  category: 'paint',
  subject: 'the artstudio',
  status: 'live',
  left: [],
  customs: [],
  ...over,
})

const job = (id: string, day: number, place: string, workers: string[], task: string): SharedJob => ({
  id,
  at: atDay(day).toISOString(),
  day,
  place,
  placeLabel: place,
  task,
  workers,
  status: 'done',
  result: `${workers.join(' and ')} ${task} at ${place}.`,
})

const fresh = (jobs: SharedJob[] = [], circles: Circle[] = [circle()], over: Partial<CreatureState> = {}): CreatureState =>
  ({
    version: 8,
    name: 'Rivet',
    day: DAY,
    hour: 6,
    localDate: '2026-12-29',
    lastTick: T0.toISOString(),
    place: 'artstudio',
    sleeping: false,
    thought: 'we paint the same subject',
    activity: 'painting at the easel',
    memory: [],
    neighbours: [
      { id: 'cog', name: 'Cog', place: 'artstudio', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'pip', name: 'Pip', place: 'artstudio', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'moss', name: 'Moss', place: 'artstudio', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'ruby', name: 'Ruby', place: 'pond', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
    ],
    robotEvents: [],
    showings: [],
    ideas: [],
    circles,
    rules: [],
    sharedJobs: jobs,
    customs: [],
    beliefs: [],
    cults: [],
    societyHistory: [],
    riteLog: [],
    riteEvents: [],
    ...over,
  }) as unknown as CreatureState

const twoCustomJobs = (): SharedJob[] => [
  job('job-g-1', 23, 'garden', ['Moss', 'Pip'], 'checked the bean row'),
  job('job-g-2', 24, 'garden', ['Moss', 'Pip'], 'checked the bean row'),
  job('job-a-1', 23, 'artstudio', ['Moss', 'Pip'], 'painted at the easel and looked at the finished canvases'),
  job('job-a-2', 24, 'artstudio', ['Moss', 'Pip'], 'painted at the easel and looked at the finished canvases'),
]

const makeCultState = (): { state: CreatureState; belief: Belief; cult: Cult } => {
  const state = fresh(twoCustomJobs())
  state.day = DAY
  deriveCustoms(state, atDay(DAY))
  const beliefs = ensureBeliefs(state, atDay(DAY))
  const belief = beliefs.find((b) => b.circleId === 'circle-easel')!
  assert.ok(belief, 'belief formed')
  state.day = DAY + 2
  const cults = maybeFormCults(state, atDay(DAY + 2))
  const cult = cults.find((c) => c && c.status === 'live' && c.circleId === 'circle-easel')!
  assert.ok(cult, 'cult formed after two more days of majority support')
  return { state, belief, cult }
}

const custom = (id: string, words: string): Custom => ({
  id,
  circleId: 'circle-easel',
  circleName: 'The Easel Circle',
  words,
  place: 'artstudio',
  placeLabel: 'art studio',
  category: 'paint',
  kindKey: `job:${id}`,
  members: ['Rivet', 'Moss', 'Pip'],
  memberCount: 3,
  firstDay: 22,
  lastDay: 23,
  count: 6,
  days: [22, 23],
  status: 'live',
  createdDay: 22,
  occurrences: [
    { at: atDay(22).toISOString(), day: 22, names: ['Rivet', 'Moss', 'Pip'], source: 'sharedJob', sourceId: `job-${id}-1`, text: words },
    { at: atDay(23).toISOString(), day: 23, names: ['Rivet', 'Moss', 'Pip'], source: 'sharedJob', sourceId: `job-${id}-2`, text: words },
  ],
  refs: [
    { source: 'sharedJob', id: `job-${id}-1`, at: atDay(22).toISOString(), day: 22, text: words, names: ['Rivet', 'Moss', 'Pip'] },
    { source: 'sharedJob', id: `job-${id}-2`, at: atDay(23).toISOString(), day: 23, text: words, names: ['Rivet', 'Moss', 'Pip'] },
  ],
})

export function run(): void {
  const FULL_LIVE =
    'I am Rivet, a small robot in my little world, and at 00:30 on day 23 I am looking at my own day. Today I pressed a row of bean seeds into a warm tray in the greenhouse, and I looked up. I want to see what the easel will choose. What stays on my mind is the view. Right now wonder is the strongest of '
  const CUT_LIVE =
    'I am Rivet, a small robot in my little world, and at 00:30 on day 23 I am looking at my own day. Today I pressed a row o'

  // 1. A cult without a real rite does not count.
  {
    const badRite: Rite = {
      id: 'rite-bad',
      customId: 'custom-bad',
      words: '',
      place: '',
      placeLabel: '',
      category: 'paint',
      status: 'live',
      kept: [],
      missed: [],
      conflicts: [],
      refs: [],
    }
    const badCult = {
      id: 'cult-bad',
      circleId: 'circle-easel',
      beliefId: 'belief-bad',
      name: 'The Empty Circle',
      at: T0.toISOString(),
      day: DAY,
      formedDay: DAY,
      status: 'live',
      members: ['Rivet', 'Moss'],
      left: [],
      rites: [badRite],
      checkedDay: DAY,
      refs: [],
    } as unknown as Cult
    const state = fresh([], [], { circles: [], customs: [], beliefs: [], cults: [badCult] })
    assert.equal(cultHasRealRite(badCult), false, 'a cult with no real rite does not count')
    assert.equal(liveCults(state).length, 0, 'no live real cults in the state')
    const changed = ensurePiece84(state, atDay(DAY))
    assert.equal(changed, true, 'migration changes the no-rite cult')
    assert.equal(badCult.status, 'dissolved', 'a live cult without a real rite is dissolved')
    assert.equal(changed && cultHasRealRite(badCult), false, 'dissolved cult cannot count')
    assert.equal(questionForRobot(state, 'Moss', T0), null, 'a no-rite cult cannot invent a computer question')
  }

  // 2. One real rite names place, hour and action, and comes from the belief.
  {
    const { cult, belief } = makeCultState()
    assert.equal(cult.rites.length, MAX_RITES_PER_CULT, 'a cult has exactly one real rite')
    const rite = cult.rites[0]
    assert.equal(cultHasRealRite(cult), true, 'the formed cult counts')
    assert.ok(rite.place && rite.placeLabel, 'the rite names a real place')
    assert.ok(Number.isInteger(Number(rite.hour)) && Number(rite.hour) >= 0 && Number(rite.hour) <= 23, 'the rite names a real hour')
    assert.ok(rite.action && rite.action.length > 3, 'the rite names a real action')
    assert.ok(rite.words.length > 3, 'the rite is written in plain words')
    assert.equal(rite.beliefWords, belief.words, 'the rite keeps the words of the belief that started the cult')
    assert.ok(rite.refs.some((r) => r.source === 'custom' && r.id === rite.customId), 'the rite references its real custom')
  }

  // 3. Keeping and skipping are recorded per member per day with a reason; a partly kept day is valid.
  {
    const { state, cult } = makeCultState()
    const result = recordRiteDay(state, {
      cultId: cult.id,
      day: 25,
      at: atDay(25),
      members: [
        { name: 'Rivet', status: 'kept', reason: 'kept the rite' },
        { name: 'Moss', status: 'kept', reason: 'kept the rite' },
        { name: 'Pip', status: 'skipped', reason: 'was at work at the artstudio' },
      ],
    })
    assert.ok(result.log, 'a partly kept day is recorded')
    const log = result.log!
    assert.equal(log.day, 25, 'the log keeps the real day')
    assert.deepEqual(log.kept, ['Rivet', 'Moss'], 'the keepers are recorded')
    assert.deepEqual(log.skipped, ['Pip'], 'the skipper is recorded')
    assert.equal(log.members.find((m) => m.name === 'Pip')?.status, 'skipped', 'Pip has status skipped')
    assert.equal(log.members.find((m) => m.name === 'Pip')?.reason, 'was at work at the artstudio', 'the skipper keeps its real reason')
    assert.ok(log.members.every((m) => m.status === 'kept' || m.status === 'skipped' || m.status === 'absent'), 'every member has a known status')
    assert.ok(log.refs.some((r) => r.source === 'rite') && log.refs.some((r) => r.source === 'day'), 'the log references real records')
    assert.equal(state.riteLog![0].day, 25, 'the rite log holds the new day')
  }

  // 4. One kept day is not yet a rite; two kept days are, and the record says so.
  {
    const { state, cult } = makeCultState()
    const one = recordRiteDay(state, {
      cultId: cult.id,
      day: 25,
      at: atDay(25),
      members: [
        { name: 'Rivet', status: 'kept' },
        { name: 'Moss', status: 'kept' },
        { name: 'Pip', status: 'skipped', reason: 'was at work at the artstudio' },
      ],
    })
    assert.ok(one.log, 'day 25 kept')
    assert.equal(one.log!.counts, false, 'one kept day is not yet a rite')
    assert.ok(one.log!.note.includes(RITE_COUNT_NOTE), 'the record says a rite needs 2 or more real days')
    const rite = cult.rites[0]
    assert.deepEqual(rite.daysKept, [25], 'one kept day stored')
    assert.equal(rite.counts, false, 'the rite does not count after one day')
    assert.equal(recordRiteDay(state, { cultId: cult.id, day: 25, at: atDay(25), members: [] }).log?.day, 25, 'same day is not recorded twice')
    assert.equal(state.riteLog!.filter((e) => e.day === 25).length, 1, 'only one log line for the day')
  }

  // 5. Two kept days count; a twice-skipper is cast out with a recorded cause.
  {
    const { state, cult, belief } = makeCultState()
    recordRiteDay(state, {
      cultId: cult.id,
      day: 25,
      at: atDay(25),
      members: [
        { name: 'Rivet', status: 'kept' },
        { name: 'Moss', status: 'kept' },
        { name: 'Pip', status: 'skipped', reason: 'was at work at the artstudio' },
      ],
    })
    const beforeMembers = [...cult.members]
    const second = recordRiteDay(state, {
      cultId: cult.id,
      day: 26,
      at: atDay(26),
      members: [
        { name: 'Rivet', status: 'kept' },
        { name: 'Moss', status: 'kept' },
        { name: 'Pip', status: 'skipped', reason: 'was at work at the artstudio' },
      ],
    })
    assert.ok(second.log, 'day 26 partly kept')
    assert.equal(second.log!.counts, true, 'two kept days make a real rite')
    assert.ok(second.log!.note.includes('counts') && second.log!.note.includes('2 real days'), 'the log says the rite counts on 2 real days')
    const rite = cult.rites[0]
    assert.deepEqual(rite.daysKept, [25, 26], 'both kept days stored')
    assert.equal(rite.counts, true, 'the rite counts after two days')
    assert.equal(state.riteLog![0].day, 26, 'rite log is newest first')
    assert.equal(state.riteLog![1].day, 25, 'older day comes after the newest')
    assert.equal(cult.members.includes('Pip'), false, 'the twice-skipper is cast out of the cult')
    assert.ok(beforeMembers.includes('Pip'), 'Pip started in the cult')
    const left = cult.left.find((l) => l.name === 'Pip')!
    assert.ok(left, 'the cast-out member is recorded')
    assert.equal(left.castOut, true, 'the leave record marks a cast-out')
    assert.ok((left.cause || '').includes('skipped the rite twice'), 'the cast-out records its cause')
    assert.ok(left.why.includes('was at work'), 'the cast-out reason keeps the real skips')
    assert.ok((state.riteEvents ?? []).some((e) => e.kind === 'cast-out' && e.who === 'Pip'), 'the cast-out has a rite event')
    // Keeping changes belief strength for real, and skipping changed membership.
    assert.ok((belief.positions ?? []).some((p) => p.name === 'Rivet' && p.stance === 'agree' && p.why.includes('I kept the rite')), 'keeping the rite adds a real belief position')
    assert.ok((belief.support ?? 0) >= 2, 'the belief strength reflects real keepers')
  }

  // 6. An outsider who sees the rite kept copies it as a real custom with who and from what.
  {
    const { state, cult } = makeCultState()
    recordRiteDay(state, {
      cultId: cult.id,
      day: 25,
      at: atDay(25),
      members: [
        { name: 'Rivet', status: 'kept' },
        { name: 'Moss', status: 'kept' },
        { name: 'Pip', status: 'kept' },
      ],
      seenBy: ['Cog'],
    })
    const rite = cult.rites[0]
    // An outsider who did not see it and is not at the place cannot copy it.
    const ruby = state.neighbours!.find((n) => n && n.name === 'Ruby')!
    ruby.place = rite.place === 'pond' ? 'garden' : 'pond'
    const refused = copyRiteAsCustom(state, { cultId: cult.id, by: 'Ruby', at: atDay(26), sawDay: 25 })
    assert.equal(refused.custom, null, 'an outsider who did not see the rite cannot copy it')
    assert.ok(refused.why.includes('did not see'), 'the refusal gives the real reason')
    const cog = state.neighbours!.find((n) => n && n.name === 'Cog')!
    cog.place = rite.place
    const copied = copyRiteAsCustom(state, { cultId: cult.id, by: 'Cog', at: atDay(26), sawDay: 25 })
    assert.ok(copied.custom, 'the outsider who saw it kept copies the rite')
    const c = copied.custom!
    assert.equal(c.status, 'live', 'the copied custom is live')
    assert.deepEqual(c.members, ['Cog'], 'the copying robot is the custom member')
    assert.equal(c.words, rite.words, 'the copied custom keeps the real rite words')
    assert.equal(c.copiedFrom?.kind, 'rite', 'the custom records what it copied')
    assert.equal(c.copiedFrom?.cultId, cult.id, 'the copied custom names the source cult')
    assert.equal(c.copiedFrom?.riteId, rite.id, 'the copied custom names the source rite')
    assert.equal(c.copiedFrom?.riteWords, rite.words, 'the copied custom quotes the source rite words')
    assert.equal(c.copiedFrom?.by, 'Cog', 'the copied custom records who copied it')
    assert.equal(c.copiedFrom?.sawKeptDay, 25, 'the copied custom records the kept day it saw')
    assert.ok(c.occurrences.some((o) => o.source === 'rite' && o.names.includes('Cog')), 'the copy occurrence has real rite source')
    assert.ok(c.refs.some((r) => r.source === 'rite' && r.id === rite.id), 'the custom references the real rite')
    assert.ok((state.riteEvents ?? []).some((e) => e.kind === 'copied' && e.who === 'Cog'), 'a copy event is recorded')
    const again = copyRiteAsCustom(state, { cultId: cult.id, by: 'Cog', at: atDay(27), sawDay: 25, saw: true })
    assert.equal(again.custom?.id, c.id, 'copying again returns the same custom')
    assert.equal((state.customs ?? []).filter((x) => x && x.copiedFrom?.cultId === cult.id).length, 1, 'no duplicate copy custom')
  }

  // 7. Caps hold: 1 rite per cult, 120 rite log lines, 200 rite events, newest first.
  {
    const { state, cult } = makeCultState()
    const rite = cult.rites[0]
    const extra: Rite = { ...rite, id: 'rite-extra', words: 'another rite' }
    cult.rites.push(extra)
    for (let i = 0; i < MAX_RITE_LOG + 15; i++) {
      state.riteLog!.push({
        at: atDay(DAY, 6).toISOString(),
        day: DAY + i,
        cultId: cult.id,
        cultName: cult.name,
        riteId: rite.id,
        riteWords: rite.words,
        place: rite.place,
        placeLabel: rite.placeLabel,
        hour: rite.hour ?? 6,
        action: rite.action ?? 'keep',
        members: [],
        kept: [],
        skipped: [],
        absent: [],
        counts: false,
        note: RITE_COUNT_NOTE,
        refs: [],
      } as RiteDayLog)
    }
    for (let i = 0; i < MAX_RITE_EVENTS + 25; i++) {
      state.riteEvents!.push({
        id: `ev-${i}`,
        at: atDay(DAY, 6).toISOString(),
        day: DAY + i,
        kind: 'kept',
        cultId: cult.id,
        riteId: rite.id,
        text: `event ${i}`,
        refs: [],
      } as RiteEvent)
    }
    enforceRiteCaps(state)
    assert.equal(cult.rites.length, 1, 'one rite per cult after cap')
    assert.equal(state.riteLog!.length, MAX_RITE_LOG, 'rite log capped at 120 lines')
    assert.equal(state.riteEvents!.length, MAX_RITE_EVENTS, 'rite events capped at 200 lines')
    assert.ok(Number(state.riteLog![0].day) > Number(state.riteLog![1].day), 'rite log is newest first after cap')
    assert.equal(state.riteEvents![state.riteEvents!.length - 1].id, `ev-${MAX_RITE_EVENTS + 24}`, 'rite event cap keeps the newest events')
  }

  // 8. The phrase bug: exact live string makes a garden-row phrase, fragments ask nothing.
  {
    const phrase = shortSearchPhrase(FULL_LIVE)
    assert.equal(phrase, 'row bean seeds warm tray greenhouse', 'the live cause makes a garden-row phrase')
    assert.ok(!/record|pressed row|row o/.test(phrase), 'the phrase is not about records or a cut word')
    assert.equal(askableSearchPhrase(phrase), true, 'a two-or-more real-word phrase can be asked')
    assert.equal(askableSearchPhrase(shortSearchPhrase(CUT_LIVE)), false, 'the cut live string asks nothing')
    assert.equal(looksCutFragment(CUT_LIVE), true, 'the cut live string looks like a cut fragment')
    assert.equal(askableSearchPhrase('row'), false, 'one real word asks nothing')
    assert.equal(askableSearchPhrase(shortSearchPhrase('pressed row')), false, 'the old broken phrase from a cut cause asks nothing')
    assert.equal(askableSearchPhrase('the end of'), false, 'a fragment ending in a joining word asks nothing')

    const liveState = fresh([], [], { circles: [], customs: [custom('custom-live', FULL_LIVE)] })
    const q = questionForRobot(liveState, 'Moss', T0)
    assert.ok(q, 'the full live cause gives a real question')
    assert.equal(q!.asked, 'row bean seeds warm tray greenhouse', 'the question asks the garden-row phrase')
    const cutState = fresh([], [], { circles: [], customs: [custom('custom-cut', CUT_LIVE)] })
    assert.equal(questionForRobot(cutState, 'Moss', T0), null, 'a cut cause asks nothing at all')
  }

  // 9. Every robot goes through the new fetch path and stores its attempts.
  {
    const names = ['Rivet', 'Moss', 'Cog', 'Pip', 'Ruby']
    for (const name of names) {
      const state = fresh([], [], { circles: [], customs: [], beliefs: [], place: 'netcafe' })
      ensurePiece82(state, T0)
      const urls: string[] = []
      const summary = JSON.stringify({
        title: 'Bean row',
        extract: 'A bean row is a garden row where bean seeds grow in warm soil.',
        content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Bean_row' } },
      })
      const fetchPage = (url: string) => {
        urls.push(url)
        return { text: summary, status: 200, bytes: Buffer.byteLength(summary, 'utf8') }
      }
      const res = lookupThroughComputer(state, {
        name,
        text: 'bean row garden seeds',
        question: 'What does the bean row in the garden mean?',
        now: T0,
        fetchPage,
      })
      assert.equal(res.ok, true, `${name} looks up through the new path`)
      assert.equal(res.attempts.length, 1, `${name} stores one real attempt`)
      assert.equal(res.session?.attempts?.length, 1, `${name} session stores the attempt`)
      assert.equal(res.attempts[0].source, 'wikipedia-summary', `${name} tried Wikipedia summary first`)
      assert.ok(res.session?.page?.source === 'wikipedia-summary', `${name} session page records the source`)
      assert.equal(state.computer!.learnings.length, 1, `${name} keeps one real learning`)
      assert.equal(state.computer!.learnings[0].robot, name, `${name} learning is by the real robot`)
      assert.ok(urls[0] && urls[0].startsWith('https://en.wikipedia.org/api/rest_v1/page/summary/'), `${name} fetched the new summary URL first`)
    }
  }

  // 10. v7 to v8 migration keeps old live data and adds safe defaults.
  {
    const oldData = fresh([], [], {
      version: 7 as never,
      riteLog: undefined as never,
      riteEvents: undefined as never,
      customs: [custom('custom-old', 'we check the old sidewalk')],
      circles: [circle()],
      computer: {
        at: null,
        waiting: [],
        screen: null,
        screenHistory: [],
        questions: [],
        sessions: [],
        learnings: [],
        tells: [],
        disagreements: [],
        lastQuestionDay: {},
      } as never,
      lookups: [{ at: T0.toISOString(), url: 'https://en.wikipedia.org/wiki/Old', address: 'Old', title: 'Old', lines: ['An old line.'], learned: 'I read an old line.' }] as never,
      showings: [{ id: 'show-old' } as never],
      ideas: [{ id: 'idea-old' } as never],
      rules: [{ id: 'rule-old' } as never],
      journal: [{ at: T0.toISOString(), text: 'An old journal line.' }] as never,
    })
    const { cult } = makeCultState()
    // Put an old v7 cult with two rites and old kept/missed days into the old file.
    const oldRiteA: Rite = {
      ...cult.rites[0],
      id: 'rite-old-a',
      kept: [{ at: atDay(23).toISOString(), day: 23, names: ['Rivet', 'Moss'], refs: [] }],
      missed: [{ at: atDay(24).toISOString(), day: 24, names: [], why: 'no member kept the rite that day', refs: [] }],
    }
    const oldRiteB: Rite = { ...oldRiteA, id: 'rite-old-b' }
    const oldCult: Cult = { ...cult, id: 'cult-old', status: 'live', members: ['Rivet', 'Moss'], rites: [oldRiteA, oldRiteB] }
    ;(oldData as unknown as { cults: Cult[] }).cults = [oldCult]
    ;(oldData as unknown as { beliefs: Belief[] }).beliefs = []
    const changed = ensurePiece84(oldData, atDay(DAY))
    assert.equal(changed, true, 'v7 state migrates to v8')
    assert.equal(oldData.version, 8, 'schema version becomes 8')
    assert.ok(Array.isArray(oldData.riteLog) && Array.isArray(oldData.riteEvents), 'safe empty lists exist for rite log and rite events')
    assert.equal(oldData.customs!.length >= 1, true, 'old customs are kept')
    assert.equal(oldData.lookups!.length, 1, 'old lookups are kept')
    assert.equal(oldData.showings!.length, 1, 'old showings are kept')
    assert.equal(oldData.ideas!.length, 1, 'old ideas are kept')
    assert.equal(oldData.rules!.length, 1, 'old rules are kept')
    assert.equal(oldData.journal!.length, 1, 'old journal is kept')
    assert.equal(oldCult.rites.length, 1, 'old multiple rites are capped to one real rite')
    assert.ok(oldRiteA.hour !== undefined && oldRiteA.action && oldRiteA.beliefWords !== undefined, 'old rite receives safe hour, action and belief words')
    assert.ok(oldData.riteLog!.some((e) => e.cultId === 'cult-old' && e.day === 23 && e.kept.length === 2), 'old kept day migrates into the rite log')
    assert.ok(oldData.riteLog!.some((e) => e.cultId === 'cult-old' && e.day === 24 && e.skipped.length > 0), 'old missed day migrates into the rite log')
    assert.equal(ensurePiece84(oldData, atDay(DAY)), false, 'migrated v8 state is left alone on a second pass')
    ensurePiece80(oldData, atDay(DAY))
    assert.equal(oldData.version, 8, 'older migrators never downgrade version 8')
  }

  console.log(
    'piece 84 checks passed: no-rite cult does not count, one rite with place/hour/action from belief, per-member kept/skipped/absent with reasons, partly kept day valid, one day not yet a rite and two days count, twice-skipper cast out with cause, outsider copy becomes custom, caps hold, exact live string makes garden phrase and fragments ask nothing, every robot uses the new fetch path with attempts, v7 to v8 migration keeps live data',
  )
}

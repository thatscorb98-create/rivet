/**
 * Focused checks for piece 81: the shared computer at the netcafe.
 * Fetch tests use recorded local pages only; no live network and no model call.
 */
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Circle, CreatureState, Cult, Custom, Rule } from '../shared/types'
import {
  ensurePiece81,
  enforceComputerCaps,
  findDisagreements,
  holdDisagreement,
  questionForRobot,
  releaseComputer,
  takeComputerTurn,
  tellLearning,
  useMachineForGroup,
  feedSocietyFromComputer,
  MAX_MACHINE_SESSIONS,
  MAX_LEARNINGS,
  MAX_TELLS,
  MAX_DISAGREEMENTS,
  MAX_SCREEN_HISTORY,
} from './mind/computer'
import { ensurePiece78 } from './mind/ideas'
import { ensurePiece79 } from './mind/politics'
import { ensureBeliefs, ensurePiece80 } from './mind/belief'

const DAY = 23
const T0 = new Date('2026-12-29T06:30:00.000Z')
const ISO = T0.toISOString()
const atDay = (day: number, hour = 6): Date => new Date(T0.getTime() + (day - DAY) * 86_400_000 + (hour - 6) * 3_600_000)

const fixture = (name: string): string => readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)), 'utf8')
const sidewalkHtml = fixture('p81-sidewalk.html')
const partlyHtml = fixture('p81-sidewalk-partly.html')
const volcanoHtml = fixture('p81-volcano.html')
const wetYes = fixture('p81-wet-yes.html')
const wetNo = fixture('p81-wet-no.html')

const circle = (over: Partial<Circle> = {}): Circle => ({
  id: 'circle-easel',
  at: ISO,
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

const custom = (id: string, words: string, over: Partial<Custom> = {}): Custom => ({
  id,
  circleId: 'circle-easel',
  circleName: 'The Easel Circle',
  words,
  place: 'sidewalk',
  placeLabel: 'sidewalk',
  category: 'bench',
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
  ...over,
})

const fresh = (over: Partial<CreatureState> = {}): CreatureState =>
  ({
    version: 4,
    name: 'Rivet',
    day: DAY,
    hour: 6,
    localDate: '2026-12-29',
    lastTick: ISO,
    place: 'netcafe',
    sleeping: false,
    thought: '',
    activity: 'at the internet cafe',
    memory: [],
    neighbours: [
      { id: 'cog', name: 'Cog', place: 'netcafe', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'pip', name: 'Pip', place: 'netcafe', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'moss', name: 'Moss', place: 'netcafe', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'ruby', name: 'Ruby', place: 'netcafe', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
    ],
    robotEvents: [],
    showings: [],
    ideas: [],
    circles: [circle()],
    rules: [],
    sharedJobs: [],
    customs: [custom('custom-sidewalk', 'we check the sidewalk together at the sidewalk')],
    beliefs: [],
    cults: [],
    societyHistory: [],
    ...over,
  }) as unknown as CreatureState

const withLookup = (html: string) => ({ lookupText: () => html })

export function run(): void {
  // 1. v4 to v5 migration with safe defaults, old fields kept, no downgrade.
  {
    const old = fresh()
    old.version = 4
    delete (old as unknown as { computer?: unknown }).computer
    old.showings = [{ id: 'show-1', at: ISO, day: DAY, paintingId: 'p1', from: 'Moss', to: 'Pip', outcome: 'adopt', response: 'I like it' } as never]
    old.ideas = [{ id: 'idea-1', at: ISO, day: DAY, by: 'Moss', words: 'we paint', why: 'I saw it', subjectKey: 'artstudio', subject: 'the artstudio', category: 'paint', sourceKind: 'painting', holders: [], objections: [], ignored: [], active: true } as never]
    old.lookups = [{ at: ISO, url: 'https://en.wikipedia.org/wiki/Sidewalk', address: 'Sidewalk', title: 'Sidewalk', lines: ['A sidewalk is a path.'], learned: 'I read that a sidewalk is a path.' }]
    const changed = ensurePiece81(old, T0)
    assert.equal(changed, true, 'migration reports a change')
    assert.equal(old.version, 5, 'version 4 migrates to version 5')
    assert.ok(old.computer, 'computer state created safely')
    assert.equal(old.computer!.at, null, 'nobody sits at the machine by default')
    assert.deepEqual(old.computer!.waiting, [], 'no waiter by default')
    assert.equal(old.computer!.screen, null, 'empty screen by default')
    for (const key of ['questions', 'sessions', 'learnings', 'tells', 'disagreements', 'screenHistory'] as const) {
      assert.ok(Array.isArray(old.computer![key]) && old.computer![key].length === 0, `${key} safe empty list`)
    }
    assert.equal(old.showings!.length, 1, 'old showings kept')
    assert.equal(old.ideas!.length, 1, 'old ideas kept')
    assert.equal(old.circles!.length, 1, 'old circles kept')
    assert.equal(old.customs!.length, 1, 'old customs kept')
    assert.equal(old.lookups!.length, 1, 'old lookups kept')
    ensurePiece78(old, T0)
    ensurePiece79(old, T0)
    ensurePiece80(old, T0)
    assert.equal(old.version, 5, 'older migrators never downgrade version 5')
    assert.equal(ensurePiece81(old, T0), false, 'a migrated state is left alone')
  }

  // 2. A question needs a real live cause; it updates at most once per robot per day.
  {
    const empty = fresh({ circles: [], customs: [], beliefs: [], rules: [], wonders: [] })
    assert.equal(questionForRobot(empty, 'Moss', T0), null, 'no live cause means no question')
    const none = takeComputerTurn(empty, 'Moss', T0, withLookup(sidewalkHtml))
    assert.equal(none.status, 'no-question', 'no question means no turn at the machine')
    assert.equal(empty.computer!.sessions.length, 0, 'no session is written without a cause')

    const state = fresh()
    const q1 = questionForRobot(state, 'Moss', T0)
    assert.ok(q1, 'a live custom gives a real question')
    assert.equal(q1!.cause.kind, 'custom', 'cause is the live custom')
    assert.equal(q1!.cause.ref, 'custom-sidewalk', 'cause keeps the real custom id')
    assert.ok(q1!.refs.length > 0, 'question keeps refs to the cause')
    const q2 = questionForRobot(state, 'Moss', T0)
    assert.equal(q2!.id, q1!.id, 'same robot and day returns the same question')
    assert.equal(state.computer!.questions.length, 1, 'question is not updated twice in one day')
    state.day = DAY + 1
    const q3 = questionForRobot(state, 'Moss', atDay(DAY + 1))
    assert.ok(q3 && q3.id !== q1!.id, 'a new day can choose one new question')
    assert.equal(state.computer!.questions.length, 2, 'one question per robot per day')
  }

  // 3. One robot at a time; a second robot is recorded as waiting with the time.
  {
    const state = fresh()
    const first = takeComputerTurn(state, 'Moss', T0, withLookup(sidewalkHtml))
    assert.equal(first.status, 'done', 'Moss gets a real turn')
    assert.equal(state.computer!.at!.name, 'Moss', 'Moss sits at the computer now')
    assert.equal(state.computer!.sessions.length, 1, 'one session so far')
    const second = takeComputerTurn(state, 'Pip', T0, withLookup(sidewalkHtml))
    assert.equal(second.status, 'waiting', 'Pip cannot use the machine at the same time')
    assert.equal(state.computer!.sessions.length, 1, 'no second session starts while Moss sits there')
    assert.equal(state.computer!.at!.name, 'Moss', 'Moss keeps the machine')
    assert.equal(state.computer!.learnings.length, 1, 'Pip did not fetch or learn yet')
    const waiter = state.computer!.waiting.find((w) => w.name === 'Pip')
    assert.ok(waiter && waiter.since === ISO, 'the waiter is recorded with the real waiting time')
    releaseComputer(state)
    assert.equal(state.computer!.at, null, 'the finished turn is released')
    const pipTurn = takeComputerTurn(state, 'Pip', new Date(T0.getTime() + 60_000), withLookup(sidewalkHtml))
    assert.equal(pipTurn.status, 'done', 'the waiter gets the next turn')
    assert.equal(pipTurn.session!.waitedSince, ISO, 'the session keeps the real waiting time')
    assert.equal(state.computer!.waiting.length, 0, 'Pip is no longer waiting')
    assert.equal(state.computer!.at!.name, 'Pip', 'Pip sits at the machine now')
    assert.equal(state.computer!.sessions.length, 2, 'two real sessions, one at a time')
  }

  // 4. A failed fetch or junk page is a plain miss with a reason and no invented answer.
  {
    const state = fresh()
    const miss = takeComputerTurn(state, 'Moss', T0, { fetchPage: () => ({ text: null, status: null, bytes: 0 }) })
    assert.equal(miss.status, 'miss', 'failed fetch is a miss')
    const session = state.computer!.sessions[0]
    assert.equal(session.status, 'miss', 'session records the miss')
    assert.equal(session.outcome, 'miss', 'outcome is miss')
    assert.ok(/fetch failed|timed out/i.test(session.page!.missReason || ''), 'miss keeps the plain reason')
    assert.equal(state.computer!.learnings.length, 0, 'no learning is written for a failed fetch')
    assert.ok(state.computer!.screen!.text.includes('did not make up an answer'), 'screen says no answer was made up')
    assert.ok(!state.computer!.screen!.text.includes('I read on'), 'no page answer is invented')

    const junk = fresh()
    const junkRes = takeComputerTurn(junk, 'Moss', T0, { fetchPage: () => ({ text: '<html><body>   </body></html>', status: 200, bytes: 27 }) })
    assert.equal(junkRes.status, 'miss', 'a junk page with no readable lines is a miss')
    assert.equal(junk.computer!.learnings.length, 0, 'junk page writes no learning')
    assert.ok((junk.computer!.sessions[0].page!.missReason || '').length > 0, 'junk miss has a plain reason')

    const bad = fresh()
    const badRes = takeComputerTurn(bad, 'Moss', T0, { fetchPage: () => ({ text: 'denied', status: 403, bytes: 6 }) })
    assert.equal(badRes.status, 'miss', 'HTTP failure is a miss')
    assert.ok(/403/.test(bad.computer!.sessions[0].page!.missReason || ''), 'HTTP status kept in the miss reason')
  }

  // 5. A real learning quotes its excerpt; answered, partly and unanswered are kept honestly.
  {
    const answered = fresh()
    const done = takeComputerTurn(answered, 'Moss', T0, withLookup(sidewalkHtml))
    assert.equal(done.status, 'done', 'a real recorded page makes a learning')
    const l = answered.computer!.learnings[0]
    assert.equal(l.outcome, 'answered', 'page with enough shared words answered the question')
    assert.ok(l.excerpt.includes('People check the sidewalk together'), 'excerpt is the real page line')
    assert.ok(l.words.includes(`"${l.excerpt}"`), 'own sentence quotes the exact excerpt')
    assert.ok(l.url.startsWith('https://en.wikipedia.org/'), 'real safe Wikipedia URL kept')
    assert.ok(l.title.includes('Sidewalk'), 'real page title kept')
    assert.equal(l.fetchedAt, ISO, 'fetch time kept')
    assert.equal(l.httpStatus, 200, 'real HTTP status kept')
    assert.equal(answered.computer!.sessions[0].status, 'done', 'session is done')
    assert.equal(answered.computer!.at!.name, 'Moss', 'screen records who is sitting there')
    assert.ok(answered.computer!.screen!.text.includes('Sidewalk'), 'screen shows the real page title')

    const partly = fresh()
    takeComputerTurn(partly, 'Moss', T0, withLookup(partlyHtml))
    const pl = partly.computer!.learnings[0]
    assert.equal(pl.outcome, 'partly', 'page sharing one real word is recorded as partly answered')
    assert.ok(pl.excerpt.toLowerCase().includes('sidewalk'), 'partly learning keeps real excerpt')
    assert.ok(pl.words.includes('partly answered'), 'own words say partly answered')

    const unanswered = fresh()
    takeComputerTurn(unanswered, 'Moss', T0, withLookup(volcanoHtml))
    const ul = unanswered.computer!.learnings[0]
    assert.ok(ul, 'a real readable page that did not answer is still a learning, not hidden')
    assert.equal(ul.outcome, 'unanswered', 'unrelated real page is recorded as unanswered')
    assert.ok(ul.excerpt.includes('volcano is an opening'), 'unanswered learning quotes the real page')
    assert.ok(ul.words.includes('did not answer my question'), 'own words show it as unanswered')
    assert.ok(!ul.words.includes('It answered my question'), 'unanswered is not smoothed over')
  }

  // 6. Telling is a real event at the same place or a meeting, limited to 2 hops, with the chain stored.
  {
    const state = fresh()
    const res = takeComputerTurn(state, 'Rivet', T0, withLookup(sidewalkHtml))
    assert.equal(res.status, 'done', 'Rivet reads a page')
    const learning = state.computer!.learnings[0]
    // Not at the same place and not at a meeting: no telling.
    ;(state.neighbours!.find((n) => n.name === 'Moss')!).place = 'pond'
    assert.equal(tellLearning(state, 'Rivet', 'Moss', learning.id, T0), null, 'different places with no meeting cannot tell')
    ;(state.neighbours!.find((n) => n.name === 'Moss')!).place = 'netcafe'
    const t1 = tellLearning(state, 'Rivet', 'Moss', learning.id, new Date(T0.getTime() + 60_000))
    assert.ok(t1, 'Rivet tells Moss at the same place')
    assert.equal(t1!.hop, 1, 'first telling is hop 1')
    assert.equal(t1!.chain.length, 1, 'hop 1 chain has one link')
    assert.equal(t1!.chain[0].from, 'Rivet', 'chain keeps who told')
    assert.equal(t1!.chain[0].to, 'Moss', 'chain keeps whom they told')
    assert.equal(t1!.chain[0].at, new Date(T0.getTime() + 60_000).toISOString(), 'chain keeps when')
    assert.equal(t1!.chain[0].pageUrl, learning.url, 'chain keeps which page')
    assert.ok(t1!.words.includes(learning.excerpt), 'telling is in the teller own words and quotes what was learned')

    const t2 = tellLearning(state, 'Moss', 'Pip', learning.id, new Date(T0.getTime() + 120_000))
    assert.ok(t2, 'Moss passes it on once more')
    assert.equal(t2!.hop, 2, 'second telling is hop 2')
    assert.equal(t2!.chain.length, 2, 'hop 2 chain has both links')
    assert.equal(t2!.chain[1].from, 'Moss', 'second link from Moss')
    assert.equal(t2!.chain[1].to, 'Pip', 'second link to Pip')
    assert.equal(t2!.chain[1].pageUrl, learning.url, 'second link still names the page')
    assert.ok(t2!.words.includes('passed on'), 'listener passes it on in own voice')

    const t3 = tellLearning(state, 'Pip', 'Ruby', learning.id, new Date(T0.getTime() + 180_000))
    assert.equal(t3, null, 'a third hop is refused: at most 2 hops')
    assert.equal(state.computer!.tells.length, 2, 'only two real telling links are stored')
    assert.equal(tellLearning(state, 'Rivet', 'Moss', learning.id, new Date(T0.getTime() + 240_000)), null, 'same telling is not repeated')
    // A meeting allows telling even when places differ.
    const meet = fresh()
    takeComputerTurn(meet, 'Rivet', T0, withLookup(sidewalkHtml))
    ;(meet.neighbours!.find((n) => n.name === 'Ruby')!).place = 'pond'
    const mt = tellLearning(meet, 'Rivet', 'Ruby', meet.computer!.learnings[0].id, T0, { atMeeting: true })
    assert.ok(mt, 'a real meeting allows telling at different places')
  }

  // 7. A fact that reaches 2 robots feeds a custom and a belief under piece 80 rules.
  {
    const state = fresh()
    state.customs = [
      custom('custom-sidewalk', 'we check the sidewalk together at the sidewalk', { count: 6 }),
      custom('custom-sweep', 'we sweep the path together at the park', { id: 'custom-sweep', count: 1, kindKey: 'job:sweep' }),
    ]
    ensureBeliefs(state, T0)
    assert.ok((state.beliefs ?? []).some((b) => b.circleId === 'circle-easel' && b.status === 'live'), 'circle belief exists before computer fact')
    takeComputerTurn(state, 'Rivet', T0, withLookup(sidewalkHtml))
    const l = state.computer!.learnings[0]
    assert.equal(l.outcome, 'answered', 'Rivet learned a real answer')
    tellLearning(state, 'Rivet', 'Moss', l.id, atDay(23, 7))
    state.day = 24
    state.localDate = '2026-12-30'
    tellLearning(state, 'Moss', 'Pip', l.id, atDay(24, 8))
    const fed = feedSocietyFromComputer(state, atDay(24, 9))
    assert.ok(fed.length >= 1, 'two robots in a circle with the fact on two days feeds a custom')
    const compCustom = (state.customs ?? []).find((c) => c.id.includes('-computer-'))
    assert.ok(compCustom, 'computer custom exists')
    assert.equal(compCustom!.status, 'live', 'computer custom is live')
    assert.ok(compCustom!.days.length >= 2, 'custom rests on two real days')
    assert.ok(compCustom!.memberCount >= 2, 'custom has at least two circle members')
    assert.ok(compCustom!.occurrences.some((o) => o.source === 'computer'), 'custom has the real session occurrence')
    assert.ok(compCustom!.occurrences.some((o) => o.source === 'tell'), 'custom has the real telling occurrence')
    assert.ok(compCustom!.refs.some((r) => r.source === 'learning'), 'custom refs the learning')
    assert.ok(compCustom!.refs.some((r) => r.source === 'tell'), 'custom refs the telling chain as evidence')
    const belief = (state.beliefs ?? []).find((b) => b.circleId === 'circle-easel' && b.status === 'live')
    assert.ok(belief, 'circle belief stays live')
    assert.ok(belief!.customIds.includes(compCustom!.id), 'computer custom feeds the circle belief')
    assert.ok(belief!.customs.some((w) => w.includes('cafe computer')), 'belief sentence quotes the computer custom')
    assert.ok(belief!.refs.some((r) => r.source === 'tell' || r.source === 'learning'), 'belief has the chain as evidence')
  }

  // 8. Two real pages that disagree are stored with both pages; robots say which they hold with a reason.
  {
    const circleA = circle({ id: 'circle-rain', name: 'The Rain Circle', members: ['Rivet', 'Pip'] })
    const circleB = circle({ id: 'circle-paint', name: 'The Paint Circle', members: ['Moss', 'Cog'] })
    const state = fresh({
      circles: [circleA, circleB],
      customs: [
        custom('custom-rain', 'we check the sidewalk after rain', { circleId: 'circle-rain', circleName: 'The Rain Circle', members: ['Rivet', 'Pip'], memberCount: 2 }),
        custom('custom-paint', 'we paint at the easel together', { circleId: 'circle-paint', circleName: 'The Paint Circle', members: ['Moss', 'Cog'], memberCount: 2 }),
      ],
    })
    const fetchPage = (url: string) => {
      const text = (url.includes('paint') ? wetNo : wetYes).replace(
        /Sidewalk after rain/g,
        url.includes('paint') ? 'Sidewalk after dry weather' : 'Sidewalk after rain',
      )
      return { text, status: 200, bytes: Buffer.byteLength(text, 'utf8') }
    }
    const one = takeComputerTurn(state, 'Rivet', T0, { fetchPage })
    assert.equal(one.status, 'done', 'Rivet learned from one real page')
    releaseComputer(state)
    const two = takeComputerTurn(state, 'Moss', T0, { fetchPage })
    assert.equal(two.status, 'done', 'Moss learned from a different real page')
    const l1 = state.computer!.learnings.find((l) => l.robot === 'Rivet')!
    const l2 = state.computer!.learnings.find((l) => l.robot === 'Moss')!
    assert.notEqual(l1.url, l2.url, 'the two learnings came from different pages')
    const ds = findDisagreements(state, T0)
    assert.equal(ds.length, 1, 'the disagreeing pages are recorded')
    const d = ds[0]
    assert.equal(d.a.url, l1.url, 'disagreement keeps first page URL')
    assert.equal(d.b.url, l2.url, 'disagreement keeps second page URL')
    assert.ok(d.a.excerpt && d.b.excerpt, 'both pages keep their real excerpts')
    assert.equal(d.holds.length, 0, 'the yard does not pick a winner itself')
    const h1 = holdDisagreement(state, d.id, 'Rivet', 'a', 'I read on the page that the sidewalk is wet after rain.', atDay(23, 7))
    assert.ok(h1 && h1.holds.length === 1, 'Rivet says which page it holds')
    const h2 = holdDisagreement(state, d.id, 'Moss', 'b', 'I read on the other page that the sidewalk is not wet after rain.', atDay(23, 8))
    assert.equal(h2!.holds.length, 2, 'Moss says which page it holds')
    const rivetHold = h2!.holds.find((h) => h.name === 'Rivet')!
    const mossHold = h2!.holds.find((h) => h.name === 'Moss')!
    assert.equal(rivetHold.holds, 'a', 'Rivet holds the first page')
    assert.equal(mossHold.holds, 'b', 'Moss holds the second page')
    assert.ok(rivetHold.why.length > 0 && mossHold.why.length > 0, 'each holds a page with a real reason')
    assert.equal(findDisagreements(state, atDay(23, 9)).length, 0, 'the same disagreement is not stored twice')
    assert.equal(state.computer!.disagreements.length, 1, 'only one disagreement record exists')
    assert.equal(state.computer!.disagreements.length, 1, 'one disagreement record kept')
  }

  // 9. A cult or circle uses the machine together, and a passed rule sends a robot to settle something.
  {
    const cultState = fresh()
    const cult: Cult = {
      id: 'cult-easel',
      circleId: 'circle-easel',
      beliefId: 'belief-1',
      name: 'The Easel Circle',
      at: ISO,
      day: DAY,
      formedDay: 22,
      status: 'live',
      members: ['Rivet', 'Moss', 'Pip'],
      left: [],
      rites: [],
      checkedDay: DAY,
      refs: [{ source: 'belief', id: 'belief-1', at: ISO, day: DAY, text: 'we check the sidewalk' }],
    }
    cultState.cults = [cult]
    const cultUse = useMachineForGroup(cultState, 'cult', cult.id, T0, withLookup(sidewalkHtml))
    assert.ok(cultUse.session, 'cult use writes a real session')
    assert.equal(cultUse.session!.use!.kind, 'cult', 'session records cult use')
    assert.equal(cultUse.session!.use!.id, cult.id, 'session records which cult')
    assert.deepEqual(cultUse.session!.use!.members, ['Rivet', 'Moss', 'Pip'], 'cult use records all its members')
    assert.equal(cultUse.question!.cause.ref, cult.id, 'cult question keeps the real cause')
    assert.equal(cultUse.status, 'done', 'cult use did a real lookup')
    const again = useMachineForGroup(cultState, 'cult', cult.id, new Date(T0.getTime() + 60_000), withLookup(sidewalkHtml))
    assert.ok(again.skipped, 'same cult uses the machine only once a day')

    const circleState = fresh()
    const circleUse = useMachineForGroup(circleState, 'circle', 'circle-easel', T0, withLookup(sidewalkHtml))
    assert.equal(circleUse.session!.use!.kind, 'circle', 'circle use recorded on the session')
    assert.equal(circleUse.status, 'done', 'circle use did a real lookup')

    const ruleState = fresh()
    const rule: Rule = {
      id: 'rule-1',
      at: ISO,
      day: DAY,
      by: 'Rivet',
      words: 'no painting after dark',
      why: 'we paint in daylight',
      subjectKey: 'rule:paint',
      subject: 'the paint',
      category: 'paint',
      status: 'passed',
      votes: [
        { name: 'Rivet', at: ISO, vote: 'yes', why: 'I proposed it' },
        { name: 'Moss', at: ISO, vote: 'yes', why: 'I agree' },
        { name: 'Pip', at: ISO, vote: 'yes', why: 'I agree' },
      ],
      tally: { yes: 3, no: 0, none: 0, voted: 3 },
      passedDay: DAY,
      followed: [],
      broken: [],
    }
    ruleState.rules = [rule]
    const ruleUse = useMachineForGroup(ruleState, 'rule', rule.id, T0, withLookup(sidewalkHtml))
    assert.equal(ruleUse.session!.use!.kind, 'rule', 'passed rule use recorded on the session')
    assert.equal(ruleUse.session!.use!.id, rule.id, 'session records which passed rule')
    assert.equal(ruleUse.question!.cause.kind, 'rule-doubt', 'rule use question keeps the rule cause')
    assert.equal(ruleUse.question!.cause.ref, rule.id, 'rule cause refs the real rule id')
    assert.ok(ruleUse.session!.page?.url, 'rule use keeps the real page it read')
  }

  // 10. Every state cap holds.
  {
    const state = fresh()
    ensurePiece81(state, T0)
    const c = state.computer!
    for (let i = 0; i < MAX_MACHINE_SESSIONS + 12; i++) c.sessions.push({ id: `s${i}`, robot: 'Moss', startedAt: ISO, day: DAY, status: 'done', refs: [] })
    for (let i = 0; i < MAX_LEARNINGS + 12; i++) c.learnings.push({ id: `l${i}`, robot: 'Moss', at: ISO, day: DAY, sessionId: 's', questionId: 'q', question: 'q', words: 'w', excerpt: 'e', url: 'u', title: 't', fetchedAt: ISO, outcome: 'answered', refs: [] })
    for (let i = 0; i < MAX_TELLS + 12; i++) c.tells.push({ id: `t${i}`, at: ISO, day: DAY, from: 'A', to: 'B', hop: 1, learningId: 'l', rootLearningId: 'l', originRobot: 'A', sessionId: 's', words: 'w', excerpt: 'e', url: 'u', title: 't', chain: [], refs: [] })
    for (let i = 0; i < MAX_DISAGREEMENTS + 12; i++) c.disagreements.push({ id: `d${i}`, at: ISO, day: DAY, topic: 'topic', a: { robot: 'A', learningId: 'l1', words: 'w', excerpt: 'e', url: 'u1', title: 't', at: ISO }, b: { robot: 'B', learningId: 'l2', words: 'w', excerpt: 'e', url: 'u2', title: 't', at: ISO }, holds: [], refs: [] })
    for (let i = 0; i < MAX_SCREEN_HISTORY + 25; i++) c.screenHistory.push({ at: ISO, text: `screen ${i}` })
    enforceComputerCaps(state)
    assert.equal(c.sessions.length, MAX_MACHINE_SESSIONS, 'machine sessions capped at 40')
    assert.equal(c.learnings.length, MAX_LEARNINGS, 'learnings capped at 40')
    assert.equal(c.tells.length, MAX_TELLS, 'telling links capped at 60')
    assert.equal(c.disagreements.length, MAX_DISAGREEMENTS, 'disagreements capped at 20')
    assert.equal(c.screenHistory.length, MAX_SCREEN_HISTORY, 'screen history capped at 200')
    assert.equal(c.sessions[0].id, 's12', 'caps keep the newest records')
    assert.equal(c.screenHistory[0].text, 'screen 25', 'caps keep the newest screen lines')
  }

  console.log('piece 81 checks passed: one robot at a time and waiter time, real cause for every question, failed fetch miss with no invented answer, quoted excerpt, answered/partly/unanswered, telling 2-hop chain, fact feeds custom and belief, disagreement with reasons, cult/circle/rule use, v4 to v5 migration, all caps')
}

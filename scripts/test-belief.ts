/**
 * Focused checks for piece 80: customs, beliefs, cults, rites, conflicts,
 * migration and caps. No network or model call is made.
 */
import { strict as assert } from 'node:assert'
import type { Belief, Circle, CreatureState, Cult, Custom, SharedJob } from '../shared/types'
import {
  agreeBelief,
  checkCultDays,
  deriveCustoms,
  disagreeBelief,
  enforceCaps,
  ensureBeliefs,
  ensurePiece80,
  keepRites,
  leaveCult,
  liveCustoms,
  maybeFormCults,
  runSocietyBlock,
  MAX_BELIEFS,
  MAX_CULTS,
  MAX_CUSTOMS,
  MAX_SOCIETY_HISTORY,
} from './mind/belief'
import { ensurePiece78 } from './mind/ideas'
import { ensurePiece79, pickRuleProposal } from './mind/politics'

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

const fresh = (jobs: SharedJob[] = [], circles: Circle[] = [circle()]): CreatureState =>
  ({
    version: 3,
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

export function run(): void {
  // 1. A custom needs two members and two separate days.
  {
    const state = fresh(twoCustomJobs())
    deriveCustoms(state, atDay(24))
    const live = liveCustoms(state)
    assert.equal(live.length, 2, 'two real shared patterns become two live customs')
    const garden = live.find((c) => c.place === 'garden')!
    assert.ok(garden, 'garden custom exists')
    assert.equal(garden.memberCount, 2, 'custom has two members')
    assert.equal(garden.firstDay, 23, 'first real day kept')
    assert.equal(garden.lastDay, 24, 'last real day kept')
    assert.deepEqual(garden.days, [23, 24], 'two separate days')
    assert.equal(garden.count, 2, 'count is the real number of times done')
    assert.ok(garden.refs.some((r) => r.id === 'job-g-1') && garden.refs.some((r) => r.id === 'job-g-2'), 'custom references the real job ids')

    const oneMember = fresh([
      job('j1', 23, 'garden', ['Moss'], 'checked the bean row'),
      job('j2', 24, 'garden', ['Moss'], 'checked the bean row'),
    ])
    deriveCustoms(oneMember, atDay(24))
    assert.equal(liveCustoms(oneMember).length, 0, 'one member on two days is not a custom')

    const sameDay = fresh([
      job('j1', 23, 'garden', ['Moss', 'Pip'], 'checked the bean row'),
      job('j2', 23, 'garden', ['Moss', 'Pip'], 'checked the bean row'),
    ])
    deriveCustoms(sameDay, atDay(23))
    assert.equal(liveCustoms(sameDay).length, 0, 'two members on one day only is not a custom')

    // A real circle custom entry repeated on two days also feeds a custom.
    const cState = fresh([], [
      circle({
        customs: [
          { at: atDay(23).toISOString(), day: 23, names: ['Moss', 'Pip'], text: 'Moss and Pip painted the artstudio together for The Easel Circle.', place: 'artstudio', category: 'paint' },
          { at: atDay(24).toISOString(), day: 24, names: ['Moss', 'Pip'], text: 'Moss and Pip painted the artstudio together for The Easel Circle.', place: 'artstudio', category: 'paint' },
        ],
      }),
    ])
    deriveCustoms(cState, atDay(24))
    assert.equal(liveCustoms(cState).length, 1, 'circle custom history on two days becomes a custom')
    assert.ok(liveCustoms(cState)[0].refs.some((r) => r.id.includes('circle-easel')), 'circle custom reference kept')
  }

  // 2. A custom fades after four quiet days and dies.
  {
    const state = fresh(twoCustomJobs())
    deriveCustoms(state, atDay(25))
    assert.ok(liveCustoms(state).length >= 1, 'custom live on day 25')
    state.day = 27
    deriveCustoms(state, atDay(27))
    assert.ok(state.customs!.every((c) => c.lastDay === 24 ? c.status === 'live' : true), 'three quiet days do not fade (day 27 - 24 = 3)')
    state.day = 28
    deriveCustoms(state, atDay(28))
    const faded = state.customs!.find((c) => c.place === 'garden')!
    assert.equal(faded.status, 'dead', 'four quiet days kill the custom')
    assert.equal(faded.fadedDay, 28, 'fade day recorded')
    assert.ok(state.societyHistory!.some((h) => h.kind === 'fade' && h.reason?.includes('4 days')), 'fade history has the reason')
    assert.equal(liveCustoms(state).some((c) => c.id === faded.id), false, 'dead custom is not live')
  }

  // 3. A belief needs two live customs, and its sentence quotes them.
  {
    const one = fresh([
      job('job-g-1', 23, 'garden', ['Moss', 'Pip'], 'checked the bean row'),
      job('job-g-2', 24, 'garden', ['Moss', 'Pip'], 'checked the bean row'),
    ])
    deriveCustoms(one, atDay(24))
    assert.equal(one.customs!.filter((c) => c.status === 'live').length, 1, 'one live custom')
    ensureBeliefs(one, atDay(24))
    assert.equal((one.beliefs ?? []).length, 0, 'one live custom is not enough for a belief')

    const state = fresh(twoCustomJobs())
    deriveCustoms(state, atDay(24))
    const beliefs = ensureBeliefs(state, atDay(24))
    const belief = beliefs.find((b) => b.circleId === 'circle-easel')!
    assert.ok(belief, 'two live customs make a belief')
    assert.ok(belief.customIds.length >= 2, 'belief rests on two or more customs')
    const live = liveCustoms(state).filter((c) => belief.customIds.includes(c.id))
    for (const c of live) {
      assert.ok(belief.words.includes(`"${c.words}"`), `belief quotes the custom "${c.words}"`)
    }
    assert.ok(belief.refs.some((r) => r.source === 'custom'), 'belief references real custom ids')
  }

  // 4. Majority support keeps a belief live; below a majority it goes quiet.
  {
    const state = fresh(twoCustomJobs())
    state.day = 24
    deriveCustoms(state, atDay(24))
    const belief = ensureBeliefs(state, atDay(24)).find((b) => b.circleId === 'circle-easel')!
    assert.equal(belief.memberCount, 3, 'circle has three members')
    assert.equal(belief.support, 2, 'two members who did the customs agree')
    assert.equal(belief.status, 'live', 'two of three is a majority')
    const quiet = disagreeBelief(state, belief.id, 'Moss', 'I do not want to paint at the easel every day.', atDay(24))!
    assert.equal(quiet.support, 1, 'disagreement lowers support count')
    assert.equal(quiet.status, 'quiet', 'support below majority goes quiet')
    assert.equal(quiet.quietDay, 24, 'quiet day stored')
    assert.ok(quiet.positions.some((p) => p.name === 'Moss' && p.stance === 'disagree' && p.why.includes('paint at the easel')), 'disagreement keeps its reason')
    assert.ok(quiet.positions.find((p) => p.name === 'Moss')!.refs.some((r) => r.id === belief.id), 'disagreement references the belief')
    const again = agreeBelief(state, belief.id, 'Moss', 'I did paint at the easel with the circle on day 24.', atDay(24))!
    assert.equal(again.support, 2, 'agreement raises support again')
    assert.equal(again.status, 'live', 'majority support revives the belief')
  }

  // 5. A cult needs majority support for two more days, with 2 to 4 rites and a plain name.
  {
    const state = fresh(twoCustomJobs())
    deriveCustoms(state, atDay(23))
    const belief = ensureBeliefs(state, atDay(23)).find((b) => b.circleId === 'circle-easel')!
    assert.equal(belief.status, 'live', 'majority on day 23')
    assert.equal(belief.majoritySinceDay, 23, 'majority begins on day 23')
    state.day = 24
    maybeFormCults(state, atDay(24))
    assert.equal((state.cults ?? []).filter((c) => c.status === 'live').length, 0, 'one more day is not enough')
    state.day = 25
    const cults = maybeFormCults(state, atDay(25))
    const cult = cults.find((c) => c.status === 'live' && c.circleId === 'circle-easel')!
    assert.ok(cult, 'two more days of majority support make a cult')
    assert.equal(cult.rites.length, 1, 'cult has one real rite')
    assert.ok(cult.rites[0].words && cult.rites[0].place && Number.isFinite(cult.rites[0].hour) && cult.rites[0].action, 'the rite names a place, an hour and an action')
    assert.ok(cult.rites[0].beliefWords && cult.rites[0].beliefWords.includes('paint'), 'the rite comes from the starting belief in plain words')
    assert.ok(cult.name.startsWith('The ') && cult.name.endsWith(' Circle') && cult.name.length <= 32, `plain short name: ${cult.name}`)
    assert.deepEqual(cult.members, ['Rivet', 'Moss', 'Pip'], 'cult starts with the circle members')
    assert.ok(cult.refs.some((r) => r.id === belief.id), 'cult references its belief')
    const joins = state.societyHistory!.filter((h) => h.kind === 'join')
    assert.equal(joins.length, 3, 'each member has a join line')
    for (const j of joins) {
      assert.ok(j.reason && j.reason.includes('belief'), 'join reason names the belief')
      assert.ok(j.refs.some((r) => r.source === 'cult') && j.refs.some((r) => r.source === 'belief'), 'join references real ids')
    }
  }

  // 6. A rite is kept once a day by real members, and a skipped day is a recorded miss.
  {
    const { state, cult } = makeCultState()
    const events = keepRites(state, atDay(25))
    assert.ok(events.length >= 1, 'kept rite writes a real event')
    for (const rite of cult.rites) {
      const kept = rite.kept.find((k) => k.day === 25)
      assert.ok(kept, `rite kept on day 25: ${rite.words}`)
      assert.ok(kept.names.length >= 2, 'two or more members really did the rite')
      assert.ok(kept.refs.some((r) => r.source === 'rite' && r.id === rite.id), 'kept rite references the rite id')
    }
    assert.equal(cult.lastKeptDay, 25, 'last kept day marked')
    state.day = 27
    checkCultDays(state, atDay(27))
    for (const rite of cult.rites) {
      assert.ok(rite.missed.some((m) => m.day === 26 && m.why.includes('no member kept')), 'skipped day 26 is recorded as a miss')
      assert.equal(rite.missed.some((m) => m.day === 25), false, 'kept day 25 is not a miss')
    }
    assert.equal(cult.status, 'live', 'cult is still live after two days since last kept')
  }

  // 7. Dissent and leaving with a reason.
  {
    const { state, cult } = makeCultState()
    const belief = state.beliefs!.find((b) => b.id === cult.beliefId)!
    const left = leaveCult(state, cult.id, 'Rivet', 'I do not agree with the belief.', atDay(25))!
    assert.ok(left, 'member can leave the cult')
    assert.equal(left.members.includes('Rivet'), false, 'leaver is removed from the cult')
    assert.equal(left.left.length, 1, 'leave is recorded')
    assert.equal(left.left[0].why, 'I do not agree with the belief.', 'leave keeps the reason')
    assert.ok(left.left[0].refs.some((r) => r.id === belief.id), 'leave references the belief')
    const line = state.societyHistory!.find((h) => h.kind === 'leave' && h.who === 'Rivet')!
    assert.ok(line, 'leave history line exists')
    assert.equal(line.reason, 'I do not agree with the belief.', 'history has leave reason')
    assert.ok(line.text.includes(cult.name), 'leave line names the cult')
    // A member who disagrees can say so on the belief with a reason.
    const dis = disagreeBelief(state, belief.id, 'Moss', 'I would rather paint alone.', atDay(25))!
    assert.ok(dis.positions.some((p) => p.name === 'Moss' && p.stance === 'disagree' && p.why === 'I would rather paint alone.'), 'dissent is stored with its reason')
  }

  // 8. A cult with no live rite for three days dissolves back to a plain circle.
  {
    const { state, cult } = makeCultState()
    state.day = 26
    checkCultDays(state, atDay(26))
    assert.equal(cult.status, 'live', 'one day without a rite does not dissolve')
    state.day = 27
    checkCultDays(state, atDay(27))
    assert.equal(cult.status, 'live', 'two days without a rite do not dissolve')
    state.day = 28
    checkCultDays(state, atDay(28))
    assert.equal(cult.status, 'dissolved', 'three days without a live rite dissolve the cult')
    assert.equal(cult.dissolvedDay, 28, 'dissolve day stored')
    assert.ok(cult.rites.every((r) => r.status === 'ended'), 'rites end when the cult dissolves')
    const hist = state.societyHistory!.find((h) => h.kind === 'dissolve')!
    assert.ok(hist, 'dissolve history exists')
    assert.ok(hist.reason?.includes('rite'), 'dissolve reason names the missing rite')
    assert.equal(state.circles![0].status, 'live', 'circle remains a plain live circle')
    const missed = cult.rites.flatMap((r) => r.missed)
    assert.ok([25, 26, 27].every((d) => missed.some((m) => m.day === d)), 'each missed day was recorded before dissolve')
  }

  // 9. A passed rule that forbids a rite makes a real recorded conflict.
  {
    const state = fresh(twoCustomJobs())
    state.day = 23
    deriveCustoms(state, atDay(23))
    ensureBeliefs(state, atDay(23))
    state.day = 25
    const cult = maybeFormCults(state, atDay(25)).find((c) => c.status === 'live')!
    assert.ok(cult, 'cult ready for conflict')
    state.rules = [
      {
        id: 'rule-no-paint',
        at: atDay(24).toISOString(),
        day: 24,
        by: 'Ruby',
        words: 'no painting after dark',
        why: 'the studio is quiet at night',
        subjectKey: 'rule:paint-night',
        subject: 'painting after dark',
        category: 'paint',
        status: 'passed',
        passedDay: 24,
        votes: [
          { name: 'Moss', vote: 'no', why: 'I paint when I like', at: atDay(24).toISOString() },
          { name: 'Pip', vote: 'yes', why: 'the night is for rest', at: atDay(24).toISOString() },
          { name: 'Rivet', vote: 'yes', why: 'the night is for rest', at: atDay(24).toISOString() },
        ],
        followed: [],
        broken: [],
      },
    ]
    state.day = 26
    keepRites(state, atDay(26))
    const paintRite = cult.rites.find((r) => r.category === 'paint')!
    assert.ok(paintRite, 'paint rite exists')
    assert.ok(paintRite.conflicts.length >= 2, 'conflict choices are recorded, not hidden')
    assert.ok(paintRite.conflicts.some((c) => c.member === 'Moss' && c.choice === 'broke-rule' && c.ruleId === 'rule-no-paint'), 'no voter breaks the rule and keeps the rite')
    assert.ok(paintRite.conflicts.some((c) => c.member === 'Pip' && c.choice === 'missed-rite' && c.ruleId === 'rule-no-paint'), 'yes voter misses the rite')
    assert.ok(paintRite.conflicts.some((c) => c.member === 'Rivet' && c.choice === 'missed-rite'), 'other yes voter misses the rite')
    assert.ok(paintRite.kept.some((k) => k.day === 26 && k.names.includes('Moss')), 'the rite really happened for the member who broke the rule')
    assert.ok(state.rules![0].broken.some((a) => a.name === 'Moss' && a.place === paintRite.place), 'real rule break is stored with the real place')
    assert.ok(state.societyHistory!.some((h) => h.kind === 'conflict' && h.reason?.includes('no painting after dark')), 'conflict history names the rule')
    assert.ok(paintRite.conflicts.every((c) => c.refs.some((r) => r.source === 'rule' && r.id === 'rule-no-paint')), 'conflict references the real rule id')

    // If every free member obeys the rule, the rite is a recorded miss.
    const s2 = fresh(twoCustomJobs())
    s2.day = 23
    deriveCustoms(s2, atDay(23))
    ensureBeliefs(s2, atDay(23))
    s2.day = 25
    const c2 = maybeFormCults(s2, atDay(25)).find((c) => c.status === 'live')!
    s2.rules = [
      {
        id: 'rule-no-paint-2',
        at: atDay(24).toISOString(),
        day: 24,
        by: 'Ruby',
        words: 'no painting after dark',
        why: 'the studio is quiet at night',
        subjectKey: 'rule:paint-night',
        subject: 'painting after dark',
        category: 'paint',
        status: 'passed',
        passedDay: 24,
        votes: [
          { name: 'Moss', vote: 'yes', why: 'the night is for rest', at: atDay(24).toISOString() },
          { name: 'Pip', vote: 'yes', why: 'the night is for rest', at: atDay(24).toISOString() },
          { name: 'Rivet', vote: 'yes', why: 'the night is for rest', at: atDay(24).toISOString() },
        ],
        followed: [],
        broken: [],
      },
    ]
    s2.day = 26
    keepRites(s2, atDay(26))
    const pr2 = c2.rites.find((r) => r.category === 'paint')!
    assert.ok(pr2.missed.some((m) => m.day === 26 && m.ruleId === 'rule-no-paint-2'), 'forbidden rite is a recorded miss when members obey')
    assert.ok(pr2.conflicts.some((c) => c.choice === 'missed-rite' && c.member === 'Moss'), 'each member missing the rite is recorded')
    assert.equal(s2.rules![0].broken.length, 0, 'no rule break when all obey')
  }

  // 10. Version 3 to version 4 migration keeps old fields and safe defaults; caps hold.
  {
    const old = fresh(twoCustomJobs())
    old.showings = [{ id: 'show-old', day: 23 } as never]
    old.ideas = [{ id: 'idea-old', holders: [], objections: [] } as never]
    ;(old as unknown as { version: number }).version = 3
    delete (old as unknown as Record<string, unknown>).customs
    delete (old as unknown as Record<string, unknown>).beliefs
    delete (old as unknown as Record<string, unknown>).cults
    delete (old as unknown as Record<string, unknown>).societyHistory
    old.rules = [
      {
        id: 'old-rule',
        at: T0.toISOString(),
        day: 23,
        by: 'Ruby',
        words: 'the pond edge is for sitting quietly',
        why: 'I hold the pond idea',
        subjectKey: 'rule:pond',
        subject: 'the pond',
        category: 'pond',
        status: 'failed',
        votes: [],
        followed: [],
        broken: [],
      },
    ]
    const changed = ensurePiece80(old)
    assert.equal(changed, true, 'migration reports a change')
    assert.equal(old.version, 4, 'version 3 migrates to 4')
    assert.equal(old.customs!.length, 0, 'customs safe empty list')
    assert.equal(old.beliefs!.length, 0, 'beliefs safe empty list')
    assert.equal(old.cults!.length, 0, 'cults safe empty list')
    assert.equal(old.societyHistory!.length, 0, 'history safe empty list')
    assert.equal(old.showings!.length, 1, 'old showings kept')
    assert.equal(old.ideas!.length, 1, 'old ideas kept')
    assert.equal(old.circles!.length, 1, 'old circles kept')
    assert.equal(old.rules!.length, 1, 'old rules kept')
    assert.equal(old.sharedJobs!.length, 4, 'old shared jobs kept')
    ensurePiece78(old)
    ensurePiece79(old)
    assert.equal(old.version, 4, 'older migrators do not downgrade version 4')

    const now = Date.now()
    for (let i = 0; i < MAX_CUSTOMS + 8; i++) {
      old.customs!.push({ id: `c${i}`, status: i % 2 ? 'live' : 'dead', lastDay: i } as unknown as Custom)
    }
    for (let i = 0; i < MAX_BELIEFS + 5; i++) {
      old.beliefs!.push({ id: `b${i}`, status: 'live', day: now + i } as unknown as Belief)
    }
    for (let i = 0; i < MAX_CULTS + 5; i++) {
      old.cults!.push({ id: `k${i}`, status: i % 2 ? 'live' : 'dissolved', day: now + i } as unknown as Cult)
    }
    for (let i = 0; i < MAX_SOCIETY_HISTORY + 20; i++) {
      old.societyHistory!.push({ at: T0.toISOString(), day: i, kind: 'join', text: `join ${i}`, refs: [] })
    }
    enforceCaps(old)
    assert.equal(old.customs!.length, MAX_CUSTOMS, 'customs capped at 20')
    assert.equal(old.beliefs!.length, MAX_BELIEFS, 'beliefs capped at 10')
    assert.equal(old.cults!.length, MAX_CULTS, 'cults capped at 4')
    assert.equal(old.societyHistory!.length, MAX_SOCIETY_HISTORY, 'history capped at 60')
    assert.ok(old.customs!.some((c) => c.status === 'live'), 'caps keep live records first')
  }

  // 11. A live custom can feed a new rule proposal and the run block wires it all.
  {
    const state = fresh(twoCustomJobs())
    deriveCustoms(state, atDay(24))
    const pick = pickRuleProposal(state)
    assert.ok(pick && pick.custom, 'a live custom feeds a new rule proposal')
    assert.ok(pick!.custom!.refs.length > 0, 'the custom keeps its real refs')

    const out = fresh(twoCustomJobs())
    out.day = 23
    runSocietyBlock(out, atDay(23))
    out.day = 24
    runSocietyBlock(out, atDay(24))
    out.day = 25
    const events = runSocietyBlock(out, atDay(25))
    assert.ok(events.length >= 1, 'society block writes real belief/cult/rite events')
    assert.equal(out.version, 8, 'block ensures version 8')
    assert.ok((out.beliefs ?? []).length >= 1, 'block forms a belief from real customs')
    assert.ok((out.cults ?? []).some((c) => c.status === 'live'), 'block forms a cult after two more days')
  }

  console.log('piece 80 checks passed: customs 2 members/2 days, fade 4 days, belief 2 customs and quoted wording, majority support and quiet, cult majority 2 days, rites kept and missed, dissent and leave, dissolve 3 days, rule-rite conflict, v3 to v4 migration, caps, custom feeds rule')
}

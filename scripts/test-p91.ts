import assert from 'node:assert/strict'
import type { CreatureState, Neighbour } from '../shared/types'
import { defaultSoul } from '../shared/soul'
import { runBlock } from './mind/loop'
import { drainModelUse, resetPendingModelUse } from './mind/model'
import { ensurePiece91, noteTalk, recordModelUse } from './mind/usage'
import { MEETING_GAP_MS, meetingReady } from './mind/neighbour'
import { disagreeIdea, ensurePiece90, exchangeIdeasAtMeeting } from './mind/ideas'

const T0 = new Date('2026-12-29T18:00:00.000Z')
const at = (ms: number): Date => new Date(T0.getTime() + ms)

function baseState(): CreatureState {
  return {
    version: 14,
    name: 'Rivet',
    born: '2025-12-12T00:00:00.000Z',
    day: 26,
    hour: 12,
    localDate: '2026-12-29',
    mood: 0.5,
    energy: 0.7,
    needs: { rest: 0.3, curiosity: 0.5, company: 0.4, making: 0.4, quiet: 0.3 },
    wearing: 'scarf',
    activity: 'standing in the yard',
    place: 'pond',
    spot: { x: 0, z: 0 },
    indoors: false,
    house: { repairs: [] },
    finished: [],
    facing: 0,
    lastAction: '',
    lastResult: '',
    thought: '',
    thoughtAt: null,
    resting: false,
    sleeping: false,
    lastTick: T0.toISOString(),
    ticks: 0,
    plan: null,
    memory: [],
    events: [],
    decisions: [],
    ideas: [],
    robotEvents: [],
    mindChanges: [],
    beliefs: [],
    circles: [],
    rules: [],
    customs: [],
    cults: [],
    religions: [],
    made: [],
    journal: [],
    tickTimes: [],
    liveBuild: 'p90',
  } as unknown as CreatureState
}

function withPlan(s: CreatureState): void {
  s.plan = {
    goal: 'walk around the pond',
    steps: [],
    step: 0,
    move: '',
    startedAt: T0.toISOString(),
    endsAt: at(100_000).toISOString(),
    outcome: 'running',
    after: '',
    note: '',
    acts: [],
    decided: 0,
    day: '2026-12-29',
    parts: [
      {
        at: 'midday work',
        what: 'walk around the pond and look at the water',
        why: 'I want to see the pond in the light',
        status: 'planned',
        startHour: 11,
        endHour: 15,
      },
    ],
    part: 0,
    openTime: false,
  } as unknown as CreatureState['plan']
}

function fresh(version = 15): CreatureState {
  const s = baseState()
  ensurePiece90(s, T0)
  if (version >= 15) ensurePiece91(s, T0)
  return s
}

export async function run(): Promise<void> {
  // 1. Migration adds cheap dayUse and talkUse counters, idempotent.
  {
    const s = baseState()
    assert.equal(ensurePiece91(s, T0), true)
    assert.equal(s.version, 15)
    assert.equal(s.liveBuild, 'p91')
    assert.equal((s.dayUse ?? []).length, 0)
    assert.equal((s.talkUse ?? []).length, 0)
    noteTalk(s, 'Pip', 'Moss', 4)
    recordModelUse(s, 'Rivet', { calls: 2, promptBytes: 1234, tokensIn: 100, tokensOut: 50 })
    assert.equal(ensurePiece91(s, T0), false)
    const rows: NonNullable<CreatureState['dayUse']> = s.dayUse ?? []
    const talks: NonNullable<CreatureState['talkUse']> = s.talkUse ?? []
    const rivet = rows.find((r) => r.robot === 'Rivet')!
    assert.equal(rivet.modelCalls, 2)
    assert.equal(rivet.promptBytes, 1234)
    const pip = rows.find((r) => r.robot === 'Pip')!
    assert.equal(pip.talks, 1)
    assert.equal(talks.length, 1)
    assert.equal(talks[0].pair, 'Moss & Pip')
    assert.equal(talks[0].lines, 4)
  }

  // 2. Small acts under a known hour plan make zero model calls.
  {
    resetPendingModelUse()
    const s = fresh()
    withPlan(s)
    const out = await runBlock({
      state: s,
      soul: defaultSoul(),
      now: T0,
      madeDir: '/tmp/p91-made',
      blockSecs: 120,
      budgetMs: 10_000,
      checkpoint: () => {},
      log: () => {},
    })
    assert.ok(out.decisions >= 1, 'the block took a real small act')
    assert.equal(out.calls, 0, 'a small act under a known plan makes zero model calls')
    assert.equal(drainModelUse().filter((u) => u.calls > 0).length, 0, 'no HTTP model call was counted either')
    const row = (s.dayUse ?? []).find((r) => r.day === s.day && r.robot === 'Rivet')
    assert.ok(row && row.turns >= 1, 'the robot turn is counted per robot per day')
    assert.ok((s.events ?? []).some((e) => /no model call/.test(e.text ?? '')), 'the stored line says the act used no model call')
  }

  // 3. Talks happen again without another mind change; meeting gap is 4 minutes.
  {
    const s = fresh()
    s.ideas = [
      {
        id: 'idea-p91-pond',
        at: T0.toISOString(),
        day: 26,
        by: 'Pip',
        words: 'the pond looks best at night',
        why: 'I looked at the pond in the evening',
        subjectKey: 'pond:the-pond',
        subject: 'the pond',
        category: 'pond',
        holders: [{ name: 'Pip', at: T0.toISOString(), words: 'I hold the pond idea' }],
        objections: [],
        ignored: [],
        positions: [{ name: 'Pip', at: T0.toISOString(), day: 26, stance: 'agree', why: 'I looked at the pond in the evening', cause: 'origin' }],
        active: true,
      } as unknown as NonNullable<CreatureState['ideas']>[number],
    ]
    s.mindChanges = [
      { id: 'mc-pip', at: T0.toISOString(), day: 26, who: 'Pip', kind: 'belief-join', targetId: 'b1', why: 'real', cause: { kind: 'telling', refId: 'x' } },
      { id: 'mc-moss', at: T0.toISOString(), day: 26, who: 'Moss', kind: 'belief-join', targetId: 'b1', why: 'real', cause: { kind: 'telling', refId: 'x' } },
    ] as unknown as CreatureState['mindChanges']
    const mindBefore = (s.mindChanges ?? []).length
    const one = exchangeIdeasAtMeeting(s, ['Pip', 'Moss'], at(60_000))
    const two = exchangeIdeasAtMeeting(s, ['Pip', 'Moss'], at(240_000))
    const says = (s.robotEvents ?? []).filter((e) => e.kind === 'idea' && e.who.includes('Pip') && e.who.includes('Moss'))
    assert.ok(one.length >= 1 && two.length >= 1, 'both real talks leave a talk event')
    assert.ok(says.length >= 2, 'a robot can tell and another listen several times a day')
    assert.equal((s.mindChanges ?? []).length, mindBefore, 'talks without another mind change do not add mind changes')
    assert.ok(!(s.mindChanges ?? []).some((c) => c.kind === 'idea-agree' || c.kind === 'idea-disagree'), 'no new idea stance is forced')
    assert.equal(MEETING_GAP_MS, 4 * 60_000)
    const n = { id: 'moss', name: 'Moss', lastMeetingAt: T0.toISOString() } as unknown as Neighbour
    assert.equal(meetingReady(s, n, at(3 * 60_000)), false, 'a 3 minute gap is still cooling')
    assert.equal(meetingReady(s, n, at(4 * 60_000)), true, 'a 4 minute gap allows another talk')
  }

  // 4. Objections and answers are counted per robot/day.
  {
    const s = fresh()
    s.ideas = [
      {
        id: 'idea-p91-count',
        at: T0.toISOString(),
        day: 26,
        by: 'Pip',
        words: 'we should paint the artstudio',
        why: 'I want to paint there',
        subjectKey: 'paint:the-artstudio',
        subject: 'the artstudio',
        category: 'paint',
        holders: [{ name: 'Pip', at: T0.toISOString(), words: 'I hold the artstudio idea' }],
        objections: [],
        ignored: [],
        positions: [{ name: 'Pip', at: T0.toISOString(), day: 26, stance: 'agree', why: 'I want to paint there', cause: 'origin' }],
        active: true,
      } as unknown as NonNullable<CreatureState['ideas']>[number],
    ]
    assert.ok(disagreeIdea(s, 'idea-p91-count', 'Moss', 'I hold another idea', at(10_000), { words: 'I would rather paint the pond', why: 'I hold the pond idea more', cause: 'heard' }))
    const rows2: NonNullable<CreatureState['dayUse']> = s.dayUse ?? []
    const row = rows2.find((r) => r.day === 26 && r.robot === 'Moss')!
    assert.equal(row.objections, 1)
  }
}

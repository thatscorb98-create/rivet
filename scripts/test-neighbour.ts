/**
 * Focused checks for piece 48a: Cog, the second robot, his own shelves,
 * one real act per block, a real meeting written into both memories, a
 * disagreement, and a shared feed newest first.
 */
import { strict as assert } from 'node:assert'
import type { CreatureState } from '../shared/types'
import { ensureNeighbour, meetingReady, runNeighbourBlock } from './mind/neighbour'

const fixture = (): CreatureState =>
  ({
    version: 1,
    name: 'Rivet',
    place: 'garden',
    sleeping: false,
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
    neighbour: undefined,
  }) as unknown as CreatureState

const state = fixture()
const t0 = new Date('2026-12-25T14:00:00.000Z')
const r1 = runNeighbourBlock(state, t0)
const n = ensureNeighbour(state, t0)

assert.equal(r1.act, 'meet', 'first block has a real meeting')
assert.equal(r1.event.kind, 'meeting')
assert.equal(r1.event.place, state.place, 'meeting place is the real shared place')
assert.equal(state.neighbour?.place, state.place, 'both robots are in the same place after the meeting')
assert.deepEqual(r1.event.who, ['Rivet', 'Cog'])
assert.equal(r1.event.placeLabel, 'the garden bed')

// 2 or 3 lines each, alternating, every line a real thought about the yard.
const lines = r1.event.lines ?? []
assert.equal(lines.length, 6)
assert.equal(lines.filter((l) => l.who === 'Rivet').length, 3)
assert.equal(lines.filter((l) => l.who === 'Cog').length, 3)
assert.ok(lines.every((l) => l.text.trim().length > 8))
assert.ok(lines.some((l) => /sandbox|garden bed|bean pot|statue|weather|yard|painting/i.test(l.text)))
assert.ok(lines.some((l) => l.who === 'Cog' && /No, I would rather/.test(l.text)), 'Cog can disagree')
assert.ok(lines.some((l) => l.who === 'Rivet' && /want to check/.test(l.text)), 'Rivet names a next step')

// Every line lands in both robots' memories.
const rivetMem = state.memory.map((m) => m.text).join('\n')
const cogDid = n.shelves.DID.map((m) => m.text).join('\n')
for (const line of lines) {
  assert.ok(rivetMem.includes(line.text), `Rivet remembers: ${line.text}`)
  assert.ok(cogDid.includes(line.text), `Cog remembers: ${line.text}`)
}

// Cog's own five shelves, same shape as Rivet's, never copied from Rivet.
assert.deepEqual(Object.keys(n.shelves).sort(), ['DID', 'LEARNED', 'LIKE', 'ME', 'WANT'])
for (const key of ['DID', 'LIKE', 'LEARNED', 'WANT', 'ME'] as const) {
  assert.ok(Array.isArray(n.shelves[key]) && n.shelves[key].length > 0, `shelf ${key} has its own line`)
}
assert.ok(n.shelves.LIKE.some((l) => l.thing === 'the sandbox'))
assert.ok(n.shelves.WANT.some((l) => l.thing === 'the sandbox' && l.done === false))
assert.ok(n.shelves.ME.some((l) => /I am Cog/.test(l.text)))
assert.notEqual(n.name, 'Rivet')
assert.notEqual(n.colour, 'grey')
assert.ok(n.voice.length > 0)
assert.ok(!JSON.stringify(n.shelves.LIKE).includes('Rivet'))

// One act per block: feed gets exactly one new event, newest last.
assert.equal(state.robotEvents?.length, 1)
assert.equal(r1.event.id, state.robotEvents?.[0].id)
const between = new Date('2026-12-25T14:05:00.000Z')
const r2 = runNeighbourBlock(state, between)
assert.equal(r2.act, 'walk', 'no second meeting inside the gap')
assert.equal(state.robotEvents?.length, 2, 'one new event for one new block')
assert.notEqual(r2.event.place, r1.event.place, 'plain move changes the real place')
assert.ok(state.neighbour!.thought.includes('walked to'), 'thought is written from the real result')
assert.ok(state.neighbour!.shelves.DID.some((l) => l.text.includes('I walked to')))
const r3 = runNeighbourBlock(state, new Date('2026-12-25T14:06:00.000Z'))
assert.equal(r3.act, 'walk')
assert.notEqual(r3.event.place, r2.event.place, 'no repeated place on the next move')
assert.ok(!(r3.event.lines ?? []).length, 'plain move has no fake talk')
assert.equal(state.robotEvents?.length, 3)

// After the gap Cog can meet again; the newest meeting is first in the feed.
assert.equal(meetingReady(state, state.neighbour!, new Date('2026-12-25T14:20:00.000Z')), true)
const r4 = runNeighbourBlock(state, new Date('2026-12-25T14:20:00.000Z'))
assert.equal(r4.act, 'meet')
const feed = [...(state.robotEvents ?? [])].reverse()
const times = feed.map((e) => Date.parse(e.at))
assert.deepEqual(times, [...times].sort((a, b) => b - a), 'feed newest first')
assert.equal(feed[0].kind, 'meeting')

// A sleeping Rivet is never made to talk.
const sleepy = fixture()
sleepy.sleeping = true
const beforeMem = sleepy.memory.length
const rs = runNeighbourBlock(sleepy, t0)
assert.equal(rs.act, 'walk')
assert.equal(sleepy.memory.length, beforeMem)

console.log('neighbour checks passed: 48a meeting, shelves, disagreement, one act, feed newest first')

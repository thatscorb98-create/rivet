/**
 * Check 109: a change to his yard survives a reload.
 * Check 110: a change keeps his own words, exactly as he said them.
 * Check 111: he cannot change the yard without words of his own.
 * Check 112: a planted seed grows with the days that really pass.
 * Check 113: a request keeps his exact words, and the tab puts the open one first.
 * Check 114: he settles his own request, and his reason is saved as he said it.
 * Check 115: a demand on the person is not a request of his world.
 *
 * The rule in each case is read from his own record, never guessed at.
 */

export async function run(): Promise<void> {
  return
}

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { blank, check } from './testkit'
import { defaultSoul } from '../shared/soul'
import { perform } from './mind/act'
import { emptyYard, growthOf, serializeYard, type YardChange } from '../shared/changes'
import { readYardFile, saveYardFile } from './mind/yard-file'
import { answerRequest, requestRows, smallRequest } from '../shared/requests'
import { offersOf } from './mind/manifest'

const soul = defaultSoul()
const at = new Date('2026-12-14T12:00:00.000Z')

const change = (state: ReturnType<typeof blank>, yard: ReturnType<typeof emptyYard>, action: string, params: Record<string, string>, when = at) =>
  perform({ state, soul, action, params, now: when, madeDir: '/tmp/rivet-test-made', secs: 60, yard })

check(109, 'a change to his yard survives a reload, in its own file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rivet-yard-'))
  const file = join(dir, 'yard.json')
  try {
    const s = blank()
    s.place = 'pond'
    const yard = emptyYard()
    const r = change(s, yard, 'build', { what: 'wall', why: 'the wind comes off the water here' })
    if (!r.success) return `the wall was refused: ${r.message}`
    if (!saveYardFile(yard, file)) return 'the yard file was not written'
    // a reload reads the file back, and the change is the same change
    const back = readYardFile(file)
    if (back.changes.length !== 1) return `${back.changes.length} changes came back, not 1`
    const got = back.changes[0]
    if (got.what !== 'wall') return `the change came back as "${got.what}"`
    if (got.why !== 'the wind comes off the water here') return `the reason came back as "${got.why}"`
    if (Math.abs(got.x - yard.changes[0].x) > 0.001 || Math.abs(got.z - yard.changes[0].z) > 0.001)
      return 'the change came back in another place'
    // and the change itself is not kept in his own file: the tick that writes
    // his file every ten minutes cannot take a wall down
    if ((s as unknown as { yard?: unknown }).yard) return 'the yard was attached to his own state'
    if (JSON.stringify((s as unknown as { decisions?: unknown[] }).decisions ?? []).includes('"kind":"build"'))
      return 'the change record was written into his decisions'
    // a second save with nothing new writes nothing
    if (saveYardFile(back, file)) return 'an unchanged yard was written again'
    return null
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

check(110, 'a change keeps his own words, exactly as he said them', () => {
  const s = blank()
  s.place = 'garden'
  const yard = emptyYard()
  const why = 'the beans fall over when the wind is from the north'
  const r = change(s, yard, 'mend', { what: 'house', why }, at)
  if (s.place === 'garden') {
    // the house is mended at the house, so he walks there first
    s.place = 'house'
  }
  const ok = change(s, yard, 'mend', { what: 'house', why })
  if (!ok.success) return `the mend was refused: ${ok.message}`
  const got = yard.changes[yard.changes.length - 1]
  if (got.why !== why) return `the reason was changed to "${got.why}"`
  if (r.success && r.message === ok.message) return 'two acts gave the same line'
  return null
})

check(111, 'he cannot change the yard without words of his own', () => {
  const s = blank()
  s.place = 'middle'
  const yard = emptyYard()
  const none = change(s, yard, 'build', { what: 'wall', why: '' })
  if (none.success) return 'a wall was built with no reason'
  const one = change(s, yard, 'dig', { what: 'hole', why: 'because' })
  if (one.success) return 'a hole was dug with one empty word'
  if (yard.changes.length) return 'the yard changed anyway'
  // an empty reason is not a reason, and nothing was filled in for him
  if (none.message.includes('built')) return 'a failed act was reported as built'
  return null
})

check(112, 'a planted seed grows with the days that really pass', () => {
  const s = blank()
  s.place = 'garden'
  const yard = emptyYard()
  const r = change(s, yard, 'sow', { seed: 'climbing bean', why: 'the bed is bare at this end' })
  if (!r.success) return `the seed was refused: ${r.message}`
  const seed = yard.changes[0]
  if (!seed) return 'the seed is not in the yard'
  const days: [number, number][] = [
    [0, 0],
    [36, 0.5],
    [72, 1],
  ]
  for (const [hours, want] of days) {
    const now = new Date(Date.parse(seed.at) + hours * 3_600_000)
    const got = growthOf(seed as YardChange, now)
    if (Math.abs(got - want) > 0.01) return `after ${hours} h the plant is ${got}, not ${want}`
  }
  // a seed is not written again while it grows: the file is the same one
  const before = serializeYard(yard)
  const again = new Date(Date.parse(seed.at) + 60 * 3_600_000)
  growthOf(seed as YardChange, again)
  if (serializeYard(yard) !== before) return 'the plant was written while it grew'
  return null
})

check(113, 'a request keeps his exact words, and the open one is at the top', () => {
  const s = blank()
  const words = 'A low wall of stones where the wind comes off the water'
  const first = change(s, emptyYard(), 'request', { text: words })
  if (!first.success) return `the request was refused: ${first.message}`
  const rows = requestRows(s)
  if (rows.length !== 1) return `${rows.length} rows in the tab, not 1`
  if (rows[0].text !== words) return `the words came back as "${rows[0].text}"`
  if (rows[0].status !== 'waiting') return `the open request reads as ${rows[0].status}`
  // a second request is refused while one waits: one at a time
  const second = change(s, emptyYard(), 'request', { text: 'a bench under the tree' })
  if (second.success) return 'a second request was made while one was waiting'
  // older ones go under it, newest at the top
  const live = (s as unknown as { hisRequests?: { status: string; answer?: string; answeredAt?: string }[] }).hisRequests ?? []
  const settled = live[0]
  if (settled) {
    settled.status = 'answered'
    settled.answer = 'the wind is worse at the fence'
    settled.answeredAt = '2026-12-14T12:05:00.000Z'
    ;(settled as { answeredBy?: string }).answeredBy = 'Corbin'
  }
  const third = change(s, emptyYard(), 'request', { text: 'a jug for the watering can' }, new Date('2026-12-14T12:10:00.000Z'))
  if (!third.success) return `the third request was refused: ${third.message}`
  const rows2 = requestRows(s)
  if (rows2[0].text !== 'a jug for the watering can') return `the top row is "${rows2[0].text}"`
  if (rows2[1].text !== words) return `the second row is "${rows2[1].text}"`
  if (rows2[1].status !== 'answered') return 'the answered request is not marked'
  return null
})

check(114, 'a request stays waiting for Corbin, and Corbin\'s answer is kept in his words', () => {
  const s = blank()
  const words = 'a flat stone by the pond to stand on'
  const made = change(s, emptyYard(), 'request', { text: words })
  if (!made.success) return `the request was refused: ${made.message}`
  // he cannot settle his own request any more
  const self = change(s, emptyYard(), 'settle', { verdict: 'agree', why: 'the ground there is soft' }, new Date('2026-12-14T12:20:00.000Z'))
  if (self.success) return 'he was allowed to answer his own request'
  const waiting = requestRows(s)[0]
  if (waiting.status !== 'waiting') return `after settle the request reads as ${waiting.status}`
  if (waiting.answer) return 'a self-answer was kept on the waiting request'
  // Corbin answers it by id, in his own words
  const answer = 'use the flat stone by the reeds'
  const answered = answerRequest(s, waiting.id, answer, new Date('2026-12-14T12:30:00.000Z'))
  if (!answered) return 'Corbin\'s answer was refused'
  const row = requestRows(s)[0]
  if (row.status !== 'answered') return `it reads as ${row.status}`
  if (row.text !== words) return `his words changed to "${row.text}"`
  if (row.answer !== answer) return `Corbin\'s answer was saved as "${row.answer}"`
  if (row.answeredBy !== 'Corbin') return `the answer was credited to "${row.answeredBy}"`
  if (row.answeredDay !== '2026-12-14') return `the answer day is "${row.answeredDay}"`
  // a second answer to the same request does nothing
  if (answerRequest(s, waiting.id, 'a different answer', new Date('2026-12-14T12:40:00.000Z')))
    return 'a second answer was accepted for the same request'
  if (requestRows(s)[0].answer !== answer) return 'the first answer was overwritten'
  return null
})

check(115, 'a demand on the person is not a request of his world', () => {
  const bad = [
    'please code a deeper loop for me',
    'send me money for crayons',
    'can I have a new website?',
    'a thing',
  ]
  for (const line of bad) if (smallRequest(line)) return `"${line}" was taken as a small request`
  const good = ['a low wall of stones by the pond', 'a jug for the watering can', 'a plank shelf inside the house']
  for (const line of good) if (!smallRequest(line)) return `"${line}" was refused as a small request`
  // the offers put his own request in front of him, and never one he did not make
  const s = blank()
  s.place = 'middle'
  change(s, emptyYard(), 'request', { text: 'a low wall of stones by the pond' })
  const offers = offersOf({ state: s, soul })
  const settle = offers.can.find((o) => o.name === 'settle')
  if (settle) return 'his own request is still offered to settle himself'
  if (offers.can.some((o) => o.name === 'request')) return 'a second request is on offer while one waits'
  // and a yard change is on offer beside his other acts, not instead of them
  const names = offers.can.map((o) => o.name)
  for (const name of ['build', 'dig', 'sow'] as const)
    if (!names.includes(name)) return `${name} is not on offer in the yard`
  if (!names.includes('think')) return 'his other acts were pushed out by the yard work'
  return null
})

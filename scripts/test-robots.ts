/**
 * Focused checks for piece 48b: five robots in the yard.
 * Three new robots beside Rivet and Cog, each with Cog's shelves, own likes
 * and wants, real meetings between any two, a shared job with both names,
 * one real act each per block, and no model or network call.
 */
import { strict as assert } from 'node:assert'
import type { CreatureState } from '../shared/types'
import { ensureNeighbours, runYardRobotsBlock } from './mind/neighbour'
import { noticePainting, runRivetAmenityStep, talkAboutPainting } from './mind/amenity'
import { speechLine } from '../src/map2d'
import { personalDiaryText } from '../src/diary'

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
    neighbours: undefined,
    sharedJobs: undefined,
  }) as unknown as CreatureState

const originalFetch = globalThis.fetch
globalThis.fetch = (async () => {
  throw new Error('a yard robot must not make a network call')
}) as typeof fetch

const state = fixture()
const t0 = new Date('2026-12-25T18:00:00.000Z')
const first = runYardRobotsBlock(state, t0)

// Five robots: Rivet plus four neighbours, each new robot has Cog's five shelves.
const robots = state.neighbours ?? []
assert.equal(robots.length, 4)
assert.deepEqual(robots.map((r) => r.name), ['Cog', 'Pip', 'Moss', 'Ruby'])
for (const robot of robots) {
  assert.deepEqual(Object.keys(robot.shelves).sort(), ['DID', 'LEARNED', 'LIKE', 'ME', 'WANT'])
  for (const key of ['DID', 'LIKE', 'LEARNED', 'WANT', 'ME'] as const) {
    if (key === 'DID' || key === 'LEARNED') continue
    assert.ok(Array.isArray(robot.shelves[key]) && robot.shelves[key].length > 0, `${robot.name} has own ${key}`)
  }
  assert.ok(robot.voice.length > 0)
  assert.ok(robot.colour.length > 0)
}
const newRobots = robots.filter((r) => r.id !== 'cog')
assert.equal(newRobots.length, 3)
assert.equal(new Set(robots.map((r) => r.name)).size, 4)
assert.equal(new Set(robots.map((r) => r.colour)).size, 4)
assert.equal(new Set(robots.map((r) => r.voice)).size, 4)
assert.equal(new Set(newRobots.map((r) => r.shelves.WANT[0].thing)).size, 3)
assert.equal(new Set(newRobots.map((r) => r.shelves.LIKE[0].thing)).size, 3)
for (const r of newRobots) assert.ok(!JSON.stringify(r.shelves.LIKE).includes('Rivet'))

// First block: one meeting between two new robots and one meeting with Rivet.
const meetings = first.acts.filter((a) => a.act === 'meet').map((a) => a.event)
const newNew = meetings.find((e) => !e.who.includes('Rivet'))
const withRivet = meetings.find((e) => e.who.includes('Rivet') && e.who.some((n) => n === 'Pip' || n === 'Moss' || n === 'Ruby'))
assert.ok(newNew, 'two new robots meet in the first block')
assert.ok(withRivet, 'a new robot meets Rivet in the first block')
for (const e of [newNew, withRivet]) {
  assert.equal(e.kind, 'meeting')
  assert.equal(e.lines?.length, 6)
  const names = e.who
  for (const name of names) assert.equal(e.lines?.filter((l) => l.who === name).length, 3, `${name} has three lines`)
  assert.ok(e.lines?.some((l) => /No, I would rather/.test(l.text)), 'disagreement is possible')
  assert.ok(e.lines?.some((l) => /sandbox|garden bed|bean pot|bean row|statue|weather|yard|greenhouse|pond|sticks|stones|painting|picture/i.test(l.text)))
  assert.ok(e.lines?.every((l) => !/standing still|looking along/i.test(l.text)))
  assert.ok(e.at && e.place && e.placeLabel)
}
// Every line in both memories of the new-new meeting.
const pairNames = newNew.who
for (const line of newNew.lines ?? []) {
  for (const name of pairNames) {
    const robot = robots.find((r) => r.name === name)!
    assert.ok(robot.shelves.DID.some((d) => d.text.includes(line.text)), `${name} remembers: ${line.text}`)
  }
}
// Every line in both memories of the meeting with Rivet.
for (const line of withRivet.lines ?? []) {
  assert.ok(state.memory.some((m) => m.text.includes(line.text)), `Rivet remembers: ${line.text}`)
  const robotName = withRivet.who.find((n) => n !== 'Rivet')!
  const robot = robots.find((r) => r.name === robotName)!
  assert.ok(robot.shelves.DID.some((d) => d.text.includes(line.text)), `${robotName} remembers: ${line.text}`)
}

// One act per robot per block, with their own timestamp, and no two act twice.
const involved = new Map<string, number>()
for (const one of first.acts) {
  for (const name of one.event.who) involved.set(name, (involved.get(name) ?? 0) + 1)
}
for (const name of ['Rivet', 'Cog', 'Pip', 'Moss', 'Ruby']) {
  assert.equal(involved.get(name), 1, `${name} had exactly one act in the block`)
}
assert.equal(new Set(first.acts.map((a) => a.event.at)).size, first.acts.length, 'acts have their own timestamps')
assert.equal(new Set(first.acts.map((a) => a.event.id)).size, first.acts.length, 'acts have their own ids')
for (const robot of robots) assert.ok(robot.thought.length > 0, `${robot.name} wrote a thought from the real result`)

// Second block, five minutes later: two new robots in the same place share a real job.
const t1 = new Date('2026-12-25T18:05:00.000Z')
const second = runYardRobotsBlock(state, t1)
const work = second.acts.find((a) => a.act === 'work')
assert.ok(work, 'two robots take a shared job together')
assert.equal(work!.event.kind, 'work')
assert.equal(work!.event.who.length, 2)
assert.ok(work!.event.who.every((n) => n === 'Pip' || n === 'Moss' || n === 'Ruby'))
assert.ok(state.sharedJobs && state.sharedJobs.length === 1)
const job = state.sharedJobs![0]
assert.deepEqual(job.workers, work!.event.who)
assert.equal(job.place, work!.event.place)
assert.equal(job.status, 'done')
assert.ok(job.result.includes(job.workers[0]) && job.result.includes(job.workers[1]))
for (const name of job.workers) {
  const robot = (state.neighbours ?? []).find((r) => r.name === name)!
  const other = name === job.workers[0] ? job.workers[1] : job.workers[0]
  assert.ok(robot.shelves.DID.some((d) => d.text.includes(`I worked with ${other}`)))
  assert.equal(robot.place, job.place)
}
for (const one of second.acts) {
  if (one.act === 'walk') {
    assert.equal(one.event.lines?.length ?? 0, 0, 'a plain walk has no fake talk')
    assert.equal(one.event.kind, 'act')
  }
}

// A later block after the meeting gap can meet again; own wants and likes differ.
const t2 = new Date('2026-12-25T18:25:00.000Z')
const third = runYardRobotsBlock(state, t2)
assert.ok(third.acts.length >= 1)
assert.ok(state.robotEvents!.length >= 8)
const feed = state.robotEvents!.slice()
const sorted = [...feed].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
assert.deepEqual(feed.map((e) => e.id), sorted.map((e) => e.id), 'feed is oldest to newest, page reverses it')

// Arrived lives: a walk ends in a real look or sit, not a stuck "walking to" label.
for (const robot of state.neighbours ?? []) {
  assert.ok(!/^walking to /.test(robot.activity), `${robot.name} still reads as walking after the act: ${robot.activity}`)
  assert.ok(robot.thought.includes('I walked to') || robot.lastAction === 'meet' || robot.lastAction === 'work', `${robot.name} kept a real thought`)
}

// Meetings talk from each robot's own last act, and shared jobs carry talk.
const laterMeet = (state.robotEvents ?? []).filter((e) => e.kind === 'meeting').slice(-1)[0]
assert.ok(laterMeet?.lines?.some((l) => /\?|No, I would rather|I want to/.test(l.text)), 'a later meeting is a conversation')
assert.ok(!(laterMeet?.lines ?? []).some((l) => /standing still|looking along|I am standing still/.test(l.text)), 'meeting talk is not a status line')
assert.ok(!(laterMeet?.lines ?? []).some((l) => /The weather is clear\.\s+The weather is clear\./.test(l.text)), 'a meeting line says the weather once')
assert.ok(!(laterMeet?.lines ?? []).some((l) => /[^.!?]\s+The (weather|sandbox|bean|yard)/.test(l.text)), 'a meeting line keeps a stop between two facts')
const workTalk = (state.robotEvents ?? []).find((e) => e.kind === 'work' && (e.lines ?? []).length)
assert.ok(workTalk, 'a shared job keeps the talk the two robots had')
assert.ok((state.robotEvents ?? []).some((e) => e.kind === 'meeting' && e.who.includes('Rivet')), 'Rivet meetings stay in the yard feed')
const spoken = (state.robotEvents ?? []).filter((e) => e.kind === 'meeting' && (e.lines ?? []).length).slice(-1)[0]
assert.ok(spoken, 'a meeting keeps the lines the map can show')
const spokenAt = Date.parse(spoken!.at)
const heard = spoken!.who.map((name) => speechLine(state, name, spokenAt + 100)).filter(Boolean)
assert.ok(heard.length >= 1, 'a map bubble reads a real meeting line')
assert.ok(spoken!.lines!.some((line) => heard.includes(line.text)), 'the bubble text is one of the meeting lines')
const walker = (state.neighbours ?? []).find((r) => spoken!.who.includes(r.name))
assert.ok(walker, 'a speaker is still in the yard')
const stayed = walker!.place
walker!.place = stayed === 'garden' ? 'pond' : 'garden'
assert.equal(speechLine(state, walker!.name, spokenAt + 100), '', 'a robot that left the meeting place stops showing that talk')
walker!.place = stayed

const kept = personalDiaryText(
  'I am Rivet, a small robot in my little world, and at 07:30 on day 20 I am looking at my own day. Today I moved the pot. What stays on my mind is the view close up. Right now wonder is the strongest of what I feel.',
)
assert.ok(/what stays on my mind/i.test(kept), 'the diary keeps the personal note')
assert.ok(!/Today I moved the pot/.test(kept), 'the diary does not show the action log')
assert.equal(personalDiaryText('Pip sat at the quiet desk and wrote: The bean row is well grown.'), '', 'an old yard-fact desk note is not shown as a diary note')
assert.equal(personalDiaryText('I wanted to keep this: The bean row is well grown.'), '', 'a copied yard fact is not a kept diary note')

let guard = 0
while (guard++ < 12) {
  const painted = ((state as { made?: { kind?: string; who?: string; drawing?: unknown }[] }).made ?? []).filter((m) => m.kind === 'painting' && m.who && m.drawing)
  const notes = (state.journaling ?? []).filter((j) => j && j.who && j.who !== 'Rivet' && String(j.text ?? '').trim())
  if (painted.length && notes.length) break
  runYardRobotsBlock(state, new Date(Date.parse('2026-12-25T18:25:00.000Z') + guard * 8 * 60_000))
}
const gallery = ((state as { made?: { kind?: string; who?: string; drawing?: unknown; text?: string }[] }).made ?? []).filter((m) => m.kind === 'painting' && m.drawing)
assert.ok(gallery.some((m) => m.who && m.who !== 'Rivet'), 'a neighbour painting is in the gallery')
assert.ok(gallery.some((m) => /I painted/.test(String(m.text ?? ''))), 'a neighbour painting has a caption of why it was made')
assert.ok((state.journaling ?? []).some((j) => j.who !== 'Rivet' && String(j.text ?? '').trim()), 'a neighbour diary note is personal writing')

const loop = fixture()
loop.activity = 'I walked to the art studio, in through its open door, and stopped inside at the easel'
loop.lookups = [
  {
    at: '2026-12-25T18:50:00.000Z',
    url: 'https://en.wikipedia.org/wiki/Seawater_greenhouse',
    address: 'https://en.wikipedia.org/wiki/Seawater_greenhouse',
    title: 'Seawater greenhouse',
    lines: ['Greenhouse technology for arid regions', 'A seawater greenhouse grows crops and makes fresh water in dry land.'],
    learned: 'I looked up a seawater greenhouse.',
  },
]
const cafe = runRivetAmenityStep(loop, new Date('2026-12-25T19:00:00.000Z'))
assert.equal(cafe.step, 'cafe')
assert.equal(loop.place, 'netcafe')
assert.ok(loop.cafePicture && loop.cafePicture.imageFetched === false, 'the cafe keeps a picture subject and does not store image bytes')
assert.match(String(loop.cafePicture?.title), /Seawater greenhouse/i)
assert.match(String(loop.activity), /internet cafe/)
const painted = runRivetAmenityStep(loop, new Date('2026-12-25T19:01:00.000Z'))
assert.equal(painted.step, 'paint')
assert.equal(loop.place, 'studio')
const rivetPaint = ((loop as { made?: { who?: string; subject?: string; drawing?: unknown; text?: string; title?: string }[] }).made ?? []).find((m) => m.who === 'Rivet' && m.drawing)
assert.ok(rivetPaint, 'Rivet painted the cafe picture')
assert.match(String(rivetPaint?.text), /Seawater greenhouse|cafe showed/i)
const loopRobots = ensureNeighbours(loop, new Date('2026-12-25T19:02:00.000Z'))
const watcher = loopRobots.find((r) => r.id === 'pip') ?? loopRobots[0]
assert.ok(watcher, 'a neighbour is in the yard')
watcher!.place = 'studio'
noticePainting(loop, watcher!, new Date('2026-12-25T19:02:00.000Z'))
assert.ok(watcher!.opinion && !watcher!.opinion.told, 'the neighbour formed an opinion of the painting')
assert.match(String(watcher!.opinion?.text), /greenhouse|cafe|seawater/i)
assert.doesNotMatch(String(watcher!.opinion?.text), /That is my opinion of the painting/)
const talker = talkAboutPainting(loop, new Date('2026-12-25T19:03:00.000Z'))
assert.ok(talker, 'the neighbour went to talk to Rivet')
const opinionMeet = (loop.robotEvents ?? []).filter((e) => e.kind === 'meeting' && e.who.includes('Rivet')).slice(-1)[0]
assert.ok(opinionMeet?.lines?.some((l) => /painting|picture|painted|cafe|greenhouse|seawater/i.test(l.text)), 'the talk is about the painting')
assert.ok(!opinionMeet?.lines?.some((l) => /That is my opinion of the painting/.test(l.text)), 'the talk does not use the old opinion template')
assert.ok(!opinionMeet?.lines?.some((l) => /\bthe p,|\bgree\b/.test(l.text)), 'the talk does not cut a cafe line mid-word')
const opinionAt = Date.parse(opinionMeet!.at)
assert.ok(speechLine(loop, talker!.name, opinionAt + 100), 'the painting talk shows in a speech bubble')

globalThis.fetch = originalFetch
console.log('five-robot checks passed: 4 neighbours + Rivet, meetings, shared job, shelves, one act, no network call')

/**
 * The tests for the loop, run against the fake model.
 *
 *   npx tsx scripts/selftest.ts
 *
 * These cover the checks in the roadmap where they can run without GitHub: the
 * clock, the decision frequency, the world changing, the world's answer
 * reaching the next observation, a failure being remembered, an impossible move
 * being refused, repeats being caught, memory across a restart, an intention
 * being changed, a silent model, two workers, his paintings and pages, the
 * wishes he was granted, the things he is on for days, the depth he chose, a
 * low day, his journal, and the seed pot. The last one (Actions commits the
 * state) can only be seen on a real run, and this file says so.
 *
 * Nothing here touches state/creature.json or state/soul.json: every path is a
 * temporary one.
 */

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { CreatureState } from '../shared/types'
import { defaultSoul } from '../shared/soul'
import type { PotState } from '../shared/mind'

const PORT = 8899
const root = mkdtempSync(join(tmpdir(), 'rivet-test-'))
const modeFile = join(root, 'mode.txt')
writeFileSync(modeFile, 'normal')
process.env.FAKE_MODE_FILE = modeFile
process.env.NVIDIA_API_URL = `http://127.0.0.1:${PORT}/v1/chat/completions`
process.env.NVIDIA_API_KEY = 'test'
process.env.SOUL_PATH = join(root, 'soul.json')

const fake = spawn('node', ['scripts/fake-model.mjs'], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: 'ignore',
})

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
await wait(900)

// imported after the environment is set, because the model module reads it once
const { applyRest } = await import('./mind/step')
const { tickClock, perform } = await import('./mind/act')
const { offersOf, factsOf, yardPlaceOf } = await import('./mind/manifest')
const { observeOf } = await import('./mind/observe')
const { validate } = await import('./mind/decide')
const { runBlock, claimWorker } = await import('./mind/loop')
const { saveSoul, loadSoul } = await import('./mind/soul')
const { localDateKey } = await import('./mind/apply')
const { newWish, buildWishes, upkeepObsessions } = await import('./mind/wishes')
const { entryFor } = await import('./mind/journal')
const { fadeObsessions, growPot, limitRuleOf, liveObsessions, readLowDay, setThoughtLimit, startObsession, thoughtLimitOf } =
  await import('../shared/mind')

/** A small, valid state. Never the real one. */
const blank = (): CreatureState => ({
  version: 1,
  name: 'Rivet',
  born: '2025-12-12T00:00:00.000Z',
  day: 3,
  mood: 0.5,
  energy: 0.7,
  needs: { rest: 0.3, curiosity: 0.5, company: 0.4, making: 0.4, quiet: 0.3 },
  wearing: 'scarf',
  activity: 'standing in the yard',
  place: 'easel',
  spot: { x: -3.4, z: 1.6 },
  indoors: false,
  house: { repairs: [] },
  finished: [],
  facing: -2.4,
  hour: 12,
  localDate: '2026-12-13',
  lastAction: '',
  lastResult: '',
  thought: '',
  thoughtAt: null,
  resting: false,
  sleeping: false,
  lastTick: '2026-12-13T00:00:00.000Z',
  ticks: 0,
  plan: null,
  lastReview: null,
  memory: [],
  letters: [],
})

const made = (s: CreatureState): { title?: string; href?: string }[] =>
  ((s as unknown as { made?: { title?: string; href?: string }[] }).made ?? [])

let passed = 0
let failed = 0
const ok = (n: number, name: string): void => {
  passed += 1
  console.log(`ok ${n} — ${name}`)
}
const check = (n: number, name: string, fn: () => string | null): void => {
  try {
    const why = fn()
    if (why) {
      failed += 1
      console.log(`not ok ${n} — ${name}: ${why}`)
    } else ok(n, name)
  } catch (err) {
    failed += 1
    console.log(`not ok ${n} — ${name}: ${err instanceof Error ? err.message : String(err)}`)
  }
}

/* 1 — the clock advances without a model request */
check(1, 'the clock advances without a model request', () => {
  const a = blank()
  const first = a.hour
  tickClock(a, new Date('2026-12-13T17:30:00.000Z'))
  return a.hour !== first ? null : `hour did not move (${first} -> ${a.hour})`
})

/* 2 — the clock survives midnight */
check(2, 'the clock survives midnight', () => {
  const a = blank()
  a.localDate = '2026-12-12'
  a.day = 3
  tickClock(a, new Date('2026-12-13T04:59:00.000Z')) // 23:59 in New York
  const before = a.day
  tickClock(a, new Date('2026-12-13T05:01:00.000Z')) // 00:01 the next day
  if (a.day !== before + 1) return `day did not roll over (${before} -> ${a.day})`
  if (localDateKey(new Date('2026-12-13T05:01:00.000Z')) !== a.localDate) return 'local date key is wrong'
  if (a.hour > 1) return `the hour did not wrap to just after midnight (${a.hour})`
  return null
})

/* 3 — several decisions inside one five-minute block */
const state = blank()
const soul = defaultSoul()
const block = await runBlock({
  state,
  soul,
  now: new Date(),
  madeDir: join(root, 'made'),
  blockSecs: 300,
  budgetMs: 60_000,
  checkpoint: () => {},
  log: () => {},
})

check(3, 'several decisions happen inside one five-minute block', () => {
  if (block.decisions < 3) return `only ${block.decisions} decisions in the block`
  const acts = state.plan?.acts ?? []
  const total = acts.reduce((n, a) => n + a.secs, 0)
  if (total !== block.covered) return `the acts add to ${total}, the block says ${block.covered}`
  if (block.covered > 300) return 'the block runs past its five minutes'
  const bad = acts.map((a) => a.secs).find((s) => s < 20 || s > 60)
  if (bad) return `an act is ${bad} seconds, outside 20 to 60`
  return null
})

/* 4 — an action changes the world */
check(4, 'an action changes the world', () => {
  const a = blank()
  const s = defaultSoul()
  a.place = 'easel'
  const before = made(a).length
  const r = perform({
    state: a,
    soul: s,
    action: 'paint',
    params: { subject: 'pond', title: 'still water' },
    now: new Date(),
    madeDir: join(root, 'made'),
    secs: 60,
  })
  if (!r.success) return `the world refused the painting: ${r.message}`
  if (made(a).length !== before + 1) return 'no painting was added'
  if (!a.picture) return 'his picture id did not move'
  if (!r.changes.painting) return 'the answer does not say what changed'
  return null
})

/* 5 — the next observation reflects that change */
check(5, 'the next observation reflects the change', () => {
  const a = blank()
  const s = defaultSoul()
  const world = { state: a, soul: s }
  perform({
    state: a,
    soul: s,
    action: 'paint',
    params: { subject: 'tree', title: 'the tree at noon' },
    now: new Date(),
    madeDir: join(root, 'made'),
    secs: 60,
  })
  const { can, cannot } = offersOf(world)
  const seen = observeOf({ view: world, can, cannot, now: new Date(), blockLeft: 240, last: a.last ?? null })
  if (!seen.text.includes('the tree at noon')) return 'the painting he just made is not in the observation'
  if (!seen.text.includes('The last thing you did')) return 'the last action is not in the observation'
  return null
})

/* 6 — a failed action is remembered */
const failedBlock = blank()
writeFileSync(modeFile, 'bad-json')
await runBlock({
  state: failedBlock,
  soul: defaultSoul(),
  now: new Date(),
  madeDir: join(root, 'made'),
  blockSecs: 300,
  budgetMs: 40_000,
  checkpoint: () => {},
  log: () => {},
})
writeFileSync(modeFile, 'normal')

check(6, 'a failed action is remembered', () => {
  const decisions = failedBlock.decisions ?? []
  if (!decisions.some((d) => !d.ok)) return 'nothing was recorded as a failure'
  const a = blank()
  a.decisions = decisions
  const world = { state: a, soul: defaultSoul() }
  const { can, cannot } = offersOf(world)
  const seen = observeOf({ view: world, can, cannot, now: new Date(), blockLeft: 200, last: null })
  if (!seen.text.includes('gone wrong')) return 'the observation does not carry the failure'
  return null
})

/* 7 — an unavailable action cannot be executed */
check(7, 'an unavailable action cannot be executed', () => {
  const a = blank()
  a.place = 'desk'
  const world = { state: a, soul: defaultSoul() }
  const { can } = offersOf(world)
  const answer = JSON.stringify({
    consider: 'the desk is here',
    notice: 'paper',
    interest: 'nothing',
    action: { name: 'paint', params: { subject: 'pond', title: 'a pond' } },
    doing: 'reaching for a canvas that is not here',
    because: 'I want to paint',
    narration: 'I want to paint the pond.',
    think: 'there is no canvas at the desk',
    next_intention: 'walk to the easel',
    intention: 'keep',
  })
  const seen = validate(answer, can, world)
  if (seen.decision) return 'a move that is not on offer was accepted'
  if (!/not one of the actions/.test(seen.why)) return `the reason is unclear: ${seen.why}`
  return null
})

/* 8 — repetitive behaviour is detected */
check(8, 'repetitive behaviour is detected', () => {
  const a = blank()
  const s = defaultSoul()
  perform({
    state: a,
    soul: s,
    action: 'paint',
    params: { subject: 'pond', title: 'still water' },
    now: new Date(),
    madeDir: join(root, 'made'),
    secs: 60,
  })
  const world = { state: a, soul: s }
  const { can, cannot } = offersOf(world)
  if (can.some((o) => o.name === 'paint')) return 'paint is still on offer right after painting'
  if (!cannot.some((c) => c.name === 'paint')) return 'the repeat is not explained in the cannot list'
  const answer = JSON.stringify({
    consider: 'the water',
    notice: 'the water',
    interest: 'nothing',
    action: { name: 'paint', params: { subject: 'pond', title: 'still water again' } },
    doing: 'painting the pond again',
    because: 'it is what I know',
    narration: 'The pond again, then.',
    think: 'the same picture twice is not a picture',
    next_intention: 'the reeds',
    intention: 'keep',
  })
  const seen = validate(answer, can, world)
  if (seen.decision) return 'the same subject was accepted as a second picture'
  return null
})

/* 9 — memory survives a restart */
check(9, 'memory survives a worker restart', () => {
  const s = defaultSoul()
  s.memory.kept = [{ at: new Date().toISOString(), text: 'the water went flat before the rain came', weight: 3 }]
  s.memory.ongoing = 'keeping at the pond'
  saveSoul(s)
  const back = loadSoul()
  if (back.fresh) return 'the soul was read as fresh'
  if (!back.soul.memory.kept.length) return 'the kept memory is gone'
  if (back.soul.memory.ongoing !== 'keeping at the pond') return 'what he was in the middle of is gone'
  return null
})

/* 10 — a task can be interrupted and reconsidered */
check(10, 'a task can be interrupted and reconsidered', () => {
  const a = blank()
  a.intention = { title: 'the old thing', step: 2, of: 4, at: new Date().toISOString() }
  const world = { state: a, soul: defaultSoul() }
  const { can } = offersOf(world)
  const answer = JSON.stringify({
    consider: 'this is not what I wanted to be doing',
    notice: 'the light has moved',
    interest: 'the fence',
    action: { name: 'walk', params: { to: 'the notice board' } },
    doing: 'leaving the easel',
    because: 'the old thing has gone cold',
    narration: 'I am putting this down for a while.',
    think: 'it went cold two blocks ago',
    next_intention: 'look at the fence rail',
    intention: 'change',
    task: { title: 'the fence rail', step: 1, of: 2 },
  })
  const seen = validate(answer, can, world)
  if (!seen.decision) return `the change was refused: ${seen.why}`
  if (seen.decision.intention !== 'change') return 'the intention change was dropped'
  if (seen.decision.task?.title !== 'the fence rail') return 'the new task is missing'
  return null
})

/* 11 — a silent model does not freeze the system */
writeFileSync(modeFile, 'quiet')
const quiet = blank()
const quietOut = await runBlock({
  state: quiet,
  soul: defaultSoul(),
  now: new Date(),
  madeDir: join(root, 'made'),
  blockSecs: 300,
  budgetMs: 25_000,
  checkpoint: () => {},
  log: () => {},
})
writeFileSync(modeFile, 'normal')

check(11, 'a model timeout does not freeze the whole system', () => {
  if (quietOut.decisions !== 0) return `decisions were made with a silent model (${quietOut.decisions})`
  if (quietOut.stopped !== 'no-model') return `the stop reason is ${quietOut.stopped}`
  if (!quiet.plan?.startedAt) return 'no block was recorded at all'
  const rested = applyRest(quiet, new Date(), 'the model was quiet')
  if (!rested.lastTick) return 'his clock did not move after a silent run'
  if (rested.plan && rested.plan.outcome === 'running') return 'a block with nothing in it was left running'
  return null
})

/* 12 — two workers cannot decide at once */
check(12, 'two workers cannot overwrite each other', () => {
  const a = blank()
  a.worker = { run: 'run-a', at: new Date().toISOString() }
  const held = claimWorker(a, 'run-b', new Date())
  if (held.ok) return 'a second worker was allowed into a fresh claim'
  const same = claimWorker(a, 'run-a', new Date())
  if (!same.ok) return 'the worker that holds the claim was locked out of its own block'
  const stale = claimWorker(a, 'run-b', new Date(Date.now() + 200_000))
  if (!stale.ok) return 'a claim left by a dead worker is never released'
  return null
})

/* 13 — paintings, pages, journal, requests and the gallery still work */
check(13, 'his paintings, pages, journal, requests and gallery still work', () => {
  const a = blank()
  const s = defaultSoul()
  const now = new Date()
  perform({
    state: a,
    soul: s,
    action: 'paint',
    params: { subject: 'pond', title: 'still water' },
    now,
    madeDir: join(root, 'made'),
    secs: 60,
  })
  a.place = 'desk'
  const page = perform({
    state: a,
    soul: s,
    action: 'page',
    params: {
      title: 'what the yard did',
      words:
        'I wrote this down at the desk, with the paper cold under my hand and the light going off the water. ' +
        'The yard did nothing at all today and I am still writing about it, which is the way it goes. I do not mind.',
    },
    now,
    madeDir: join(root, 'made'),
    secs: 60,
  })
  if (!page.success) return `the page failed: ${page.message}`
  const write = perform({
    state: a,
    soul: s,
    action: 'write',
    params: { words: 'the paper was cold and the pencil was where I left it' },
    now,
    madeDir: join(root, 'made'),
    secs: 40,
  })
  if (!write.success) return `the journal failed: ${write.message}`
  a.place = 'board'
  const pin = perform({
    state: a,
    soul: s,
    action: 'pin',
    params: { words: 'the water went flat before the rain came' },
    now,
    madeDir: join(root, 'made'),
    secs: 25,
  })
  if (!pin.success) return `the board failed: ${pin.message}`
  const ask = perform({
    state: a,
    soul: s,
    action: 'ask',
    params: { words: 'a second blue crayon', kind: 'thing' },
    now,
    madeDir: join(root, 'made'),
    secs: 20,
  })
  if (!ask.success) return `the request failed: ${ask.message}`
  const facts = factsOf({ state: a, soul: s })
  if (!facts.painting) return 'the last painting is not in the facts'
  if (!(a.journal ?? []).length) return 'the journal is empty'
  if (!(a.board ?? []).length) return 'the board is empty'
  if (!(a.requests ?? []).length) return 'the request list is empty'
  if (!made(a).some((m) => m.href)) return 'the page has no path in the site'
  if (yardPlaceOf(a.place).key !== 'board') return 'the place is not the one he walked to'
  return null
})

/* 14 — a wish the person approved is built, and he can use it */
check(14, 'a wish the person approved is built and can be used', () => {
  const a = blank()
  a.place = 'middle'
  const s = defaultSoul()
  const now = new Date()
  a.requests = [{ id: 'r-1', at: now.toISOString(), text: 'a railway you can ride', kind: 'thing', answer: 'yes', from: 'him' }]
  newWish(a, 'a railway you can ride', 'to go round the yard', now, 'r-1')
  if (!buildWishes(a, s, now).length) return 'nothing was built'
  const wish = (a.wishes ?? [])[0] as { status?: string; build?: string; uses?: number }
  if (wish.status !== 'built') return `the wish is ${wish.status}`
  const { can } = offersOf({ state: a, soul: s })
  if (!can.some((o) => o.name === 'use')) return 'the railway is not on offer where it stands'
  const r = perform({ state: a, soul: s, action: 'use', params: { what: 'the railway' }, now, madeDir: join(root, 'made'), secs: 45 })
  if (!r.success) return `the use failed: ${r.message}`
  if ((wish.uses ?? 0) !== 1) return 'the use was not counted'
  if (!r.observations.length) return 'the world gave him nothing to see'
  return null
})

/* 15 — an obsession lasts days and then fades on its own */
check(15, 'an obsession lasts days and fades on its own', () => {
  const a = blank()
  const now = new Date()
  if (!startObsession(a, 'what the pond does at night', 'it keeps coming back', now)) return 'it was not taken up'
  if (liveObsessions(a, now).length !== 1) return 'it is not live now'
  const later = new Date(now.getTime() + 2 * 86_400_000)
  if (liveObsessions(a, later).length !== 1) return 'it faded too soon'
  const muchLater = new Date(now.getTime() + 4 * 86_400_000)
  if (liveObsessions(a, muchLater).length !== 0) return 'it never faded'
  const gone = fadeObsessions(a, muchLater)
  if (gone.length !== 1) return 'the faded one was not recorded'
  return null
})

/* 16 — the depth he chose sticks, and it changes the block */
check(16, 'his thought limit sticks and changes the block', () => {
  const a = blank()
  a.place = 'desk'
  setThoughtLimit(a, 'short')
  const back = JSON.parse(JSON.stringify(a)) as CreatureState
  if (thoughtLimitOf(back) !== 'short') return 'the choice did not survive a write and a read'
  if (limitRuleOf(back).addSecs <= 0) return 'short thinking does not lengthen an act'
  if (limitRuleOf(blank()).maxDecisions <= limitRuleOf(back).maxDecisions) return 'short thinking does not allow fewer decisions'
  return null
})

/* 17 — a low day is real, and it never stops him */
check(17, 'a low day is real and never pauses him', () => {
  const a = blank()
  a.feelings = { fullness: 0.5, energy: 0.3, wonder: 0.4, joy: 0.1, calm: 0.2 }
  const low = readLowDay(a, new Date())
  if (!low) return 'the numbers say a low day and nothing was read'
  if (low.level < 0.45) return `the level is ${low.level}`
  if (!/joy/.test(low.note)) return 'the low day does not say what it came from'
  return null
})

/* 18 — his journal entry is never lost for being close, and has a fallback */
check(18, 'the journal entry is kept, and has a fallback', () => {
  const say = 'the water is black glass tonight and I am not going in'
  const prose = `I sat by the water for a while. ${say}. Then I went back up the path with the lamp still on behind me and the night held its one colour over the reeds and the bank.`
  const near = entryFor({ prose, own: null, lastProse: prose, say })
  if (!near || near.source !== 'glm') return 'a close entry was thrown away'
  if (!near.note) return 'a close entry was not marked'
  const fallback = entryFor({ prose: null, own: 'I have nothing much to say about today.', lastProse: null, say })
  if (!fallback || fallback.source !== 'own') return 'there is no fallback when the prose is missing'
  if (entryFor({ prose: null, own: null, lastProse: null, say })) return 'an empty entry was written anyway'
  return null
})

/* 19 — the pot grows from the hours that passed, and dies when it dries */
check(19, 'the seed pot grows from real time and dies when it dries', () => {
  const a = blank()
  a.place = 'house'
  const s = defaultSoul()
  const now = new Date()
  a.requests = [{ id: 'r-pot', at: now.toISOString(), text: 'the dark blue pot', kind: 'thing', answer: 'yes', from: 'him' }]
  buildWishes(a, s, now)
  const wish = (a.wishes ?? [])[0] as { build?: string }
  if (wish.build !== 'pot') return `the approved request built ${wish.build ?? 'nothing'}`
  const { can } = offersOf({ state: a, soul: s })
  if (!can.some((o) => o.name === 'plant')) return 'plant is not on offer at the pot'
  if ((wish as { pot?: unknown }).pot) return 'the pot came with a plant in it already'
  const r = perform({ state: a, soul: s, action: 'plant', params: { seed: 'a broad bean' }, now, madeDir: join(root, 'made'), secs: 30 })
  if (!r.success) return `planting failed: ${r.message}`
  const pot = (wish as { pot?: PotState }).pot
  if (!pot || pot.growth !== 0) return 'the pot did not start at nothing'
  // four watered world hours: 4 * 0.035 = 0.14
  growPot(pot, new Date(now.getTime() + 4 * 3_600_000))
  if (Math.abs(pot.growth - 0.14) > 0.02) return `after four hours the growth is ${pot.growth}`
  growPot(pot, new Date(now.getTime() + 80 * 3_600_000))
  if (!pot.dead) return 'a pot left dry for eighty hours is still alive'
  return null
})

/* 20 — a stored set of steps is not an obsession */
check(20, 'a stored set of steps is not one of his obsessions', () => {
  const a = blank()
  const s = defaultSoul()
  const now = new Date()
  ;(a as unknown as { obsessions?: unknown[] }).obsessions = [
    {
      id: 'o-1',
      what: 'pondStart — reach easel, pick up darkest blue, draw one wide low shape',
      why: 'the rule is clear but the habit is stronger',
      at: now.toISOString(),
      until: new Date(now.getTime() + 3 * 86_400_000).toISOString(),
    },
  ]
  if (liveObsessions(a, now).length) return 'the recipe is treated as an obsession'
  const lines = upkeepObsessions(a, s, now)
  if (((a as unknown as { obsessions?: unknown[] }).obsessions ?? []).length) return 'the recipe is still stored'
  if (!lines.some((l) => /set of steps/.test(l))) return 'the drop was not recorded'
  return null
})

/* 21 — the same words asked twice build one thing */
check(21, 'the same words asked twice build one thing', () => {
  const a = blank()
  const now = new Date()
  a.requests = [
    { id: 'r-a', at: now.toISOString(), text: 'the dark blue pot', kind: 'thing', answer: 'yes', from: 'him' },
    { id: 'r-b', at: now.toISOString(), text: 'The Dark Blue Pot!', kind: 'thing', answer: 'open', from: 'him' },
  ]
  const built = buildWishes(a, defaultSoul(), now)
  if (built.length !== 1) return `${built.length} things were built from the same words`
  if ((a.requests ?? [])[1].answer !== 'yes') return 'the duplicate was not answered the way the first one was'
  if ((a.wishes ?? []).length !== 1) return `${(a.wishes ?? []).length} wishes for one thing`
  return null
})

console.log('skip 22 — GitHub Actions commits the state: checked on the live run, not here')

fake.kill()
const total = passed + failed
console.log(`\n${passed} of ${total} checks passed`)
if (failed) process.exitCode = 1
try {
  rmSync(root, { recursive: true, force: true })
} catch {
  // a leftover temp directory is not a failure
}

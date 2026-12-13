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
 * low day, his journal, the seed pot, and the commit the tick makes. The last
 * one commits a state file to a bare remote in a temporary directory, with no
 * login prompt, the way the tick's commit step does. It does not dispatch a
 * GitHub workflow, and it does not claim to.
 *
 * Nothing here touches state/creature.json or state/soul.json: every path is a
 * temporary one.
 */

import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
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

/**
 * The shared kit for the checks in `scripts/selftest.ts`.
 *
 * Imported first, so the fake model and the temporary paths exist before any
 * module that reads `process.env` is loaded. Nothing here touches
 * `state/creature.json` or `state/soul.json`: every path is under a temporary
 * directory made for this run.
 */

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { CreatureState } from '../shared/types'

export const PORT = 8899

export const root = mkdtempSync(join(tmpdir(), 'rivet-test-'))
export const modeFile = join(root, 'mode.txt')

export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

writeFileSync(modeFile, 'normal')
process.env.FAKE_MODE_FILE = modeFile
process.env.NVIDIA_API_URL = `http://127.0.0.1:${PORT}/v1/chat/completions`
process.env.NVIDIA_API_KEY = 'test'
process.env.SOUL_PATH = join(root, 'soul.json')

export const fake = spawn('node', ['scripts/fake-model.mjs'], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: 'ignore',
})

// the model takes a moment to listen, and the first check that asks it a
// question must not beat it there
{
  const until = Date.now() + 10_000
  let up = false
  while (Date.now() < until) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/v1/models`)
      if (res.ok) {
        up = true
        break
      }
    } catch {
      // the server is not listening yet
    }
    await wait(50)
  }
  if (!up) throw new Error('the fake model did not start in time')
}

let passed = 0
let failed = 0

export const ok = (n: number, name: string): void => {
  passed += 1
  console.log(`ok ${n} — ${name}`)
}

export const check = (n: number, name: string, fn: () => string | null): void => {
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

/** The same, for a check that has to wait on a real promise. */
export const checkAsync = async (
  n: number,
  name: string,
  fn: () => Promise<string | null>,
): Promise<void> => {
  try {
    const why = await fn()
    if (why) {
      failed += 1
      console.log(`not ok ${n} — ${name}: ${why}`)
    } else ok(n, name)
  } catch (err) {
    failed += 1
    console.log(`not ok ${n} — ${name}: ${err instanceof Error ? err.message : String(err)}`)
  }
}

/** A small, valid state. Never the real one. */
export const blank = (): CreatureState => ({
  version: 1,
  name: 'Rivet',
  born: '2025-12-12T00:00:00.000Z',
  day: 3,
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

export const made = (s: CreatureState): { title?: string; href?: string }[] =>
  ((s as unknown as { made?: { title?: string; href?: string }[] }).made ?? [])

/** Say how it went, stop the fake model, and remove the temporary directory. */
export const summary = (): void => {
  fake.kill()
  const total = passed + failed
  console.log(`\n${passed} of ${total} checks passed`)
  if (failed) process.exitCode = 1
  try {
    rmSync(root, { recursive: true, force: true })
  } catch {
    // a leftover temp directory is not a failure
  }
}

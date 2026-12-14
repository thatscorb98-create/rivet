/**
 * The deadline probe, run by check 155.
 *
 * The checks in the suite are synchronous, so the promises this file tests are
 * tested here, in a small process of their own. It prints one line per rule and
 * exits 0 when all of them hold.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { finishRun, runCommand, withTimeout } from './deadline'

const say = (ok: boolean, text: string): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`)
  if (!ok) process.exit(1)
}

const began = Date.now()

// 1. a promise that never settles comes back at its deadline
const slow = await withTimeout(new Promise<string>(() => {}), 150, 'the call')
const took = Date.now() - began
say(!slow.ok && /timed out/.test(slow.why), `a promise that never settles comes back: ${slow.ok ? 'it did not' : slow.why}`)
say(took >= 140, `the deadline was waited for: ${took} ms`)

// 2. a fast call comes back with its answer
const fast = await withTimeout(Promise.resolve('done'), 5_000, 'the call')
say(fast.ok && fast.value === 'done', 'a fast call comes back with its answer')

// 3. a command that never returns is killed at its deadline
const t0 = Date.now()
const bad = await runCommand('bash', ['-c', 'sleep 30'], 400)
say(!bad.ok && /killed at its deadline/.test(bad.why), `a sleeping command is stopped: ${bad.why}`)
say(Date.now() - t0 < 5_000, `the stop was quick: ${Date.now() - t0} ms`)

// 4. RUN_INFO is written with the block count, before any exit
const info = '/tmp/rivet-run-info-probe.txt'
writeFileSync(info, '', 'utf8')
finishRun(info, 3)
const written = readFileSync(info, 'utf8').trim()
say(written === '3', `RUN_INFO holds the block count: "${written}"`)

process.exit(0)

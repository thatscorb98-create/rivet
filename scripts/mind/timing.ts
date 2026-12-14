import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { CreatureState } from '../../shared/types'
import { kindOf } from '../../shared/lines'
import { localIntent, readIntent } from './intent'
import { lineReply } from './work'
import type { Soul } from '../../shared/soul'
import { yardPlaceOf } from './manifest'

/**
 * The real time a line takes, before and after the fast path.
 *
 * Corbin's eighth item: a short line must be answered in a few seconds. The only
 * honest way to show it is to time real lines through the same code a phone's
 * line goes through, with the real model on the other end.
 *
 * - `before` is what every line used to wait for: one model call to read the
 *   line (`readIntent`, the plan model), which is where the reply's words came
 *   from for a question or a mixed line.
 * - `after` is the new path: the kind is read from the words, and the answer is
 *   built from his own state, with no model call at all.
 *
 * The result is written as one small file so a person can read the numbers
 * themselves. Nothing here writes to the signal table, and nothing here touches
 * his own state.
 */

export type TimingRow = { line: string; kind: string; beforeMs: number; afterMs: number; model: string }

export type TimingResult = {
  at: string
  lines: number
  before: { mean: number; median: number; max: number }
  after: { mean: number; median: number; max: number }
  calls: string[]
  rows: TimingRow[]
}

/** Twenty real lines a person would write: five of each kind. */
export const TIMING_LINES: string[] = [
  // commands
  'go water your plant',
  'sit down',
  'paint me a fox',
  'go have a look at the pond',
  'walk to the big tree',
  // questions
  'what are you doing',
  'what is in your yard',
  'how do you feel',
  'where are you',
  'what did you make today',
  // plain talk
  'good morning',
  'you did well today',
  'hello',
  'thanks',
  'nice painting',
  // mixed
  'morning, can you water the bean too?',
  'hey, go sit on the bench and tell me how the water is',
  'evening, go look at the pond',
  'hi, paint me a duck please',
  'good morning, what is in your yard',
]

const stats = (values: number[]): { mean: number; median: number; max: number } => {
  const sorted = [...values].sort((a, b) => a - b)
  const sum = sorted.reduce((n, v) => n + v, 0)
  const mid = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0
  return {
    mean: sorted.length ? Math.round(sum / sorted.length) : 0,
    median: Math.round(mid),
    max: sorted.length ? Math.round(sorted[sorted.length - 1]) : 0,
  }
}

/**
 * Run the twenty lines, both ways, on this machine and with the real model.
 * Returns the numbers and writes them to `out`.
 */
export async function runTiming(state: CreatureState, soul: Soul, out: string): Promise<TimingResult> {
  const when = `day ${state.day}, about ${Math.floor(state.hour)}`
  const where = yardPlaceOf(state.place).name
  const rows: TimingRow[] = []
  const calls: string[] = []
  for (const line of TIMING_LINES) {
    // before: the model call every line used to wait for, with its real time
    const t0 = Date.now()
    const read = await readIntent(line, where, when)
    const beforeMs = Date.now() - t0
    const before = read ?? null
    if (before) calls.push(`${line} -> ${before.kind} ${before.act}`)
    // after: the kind from the words, and the answer from his own state
    const t1 = Date.now()
    const kind = kindOf(line)
    const intent = localIntent(line, state)
    const reply = lineReply(line, state)
    if (intent && reply) void intent
    const afterMs = Date.now() - t1
    rows.push({ line, kind, beforeMs, afterMs, model: before ? 'the plan model' : 'no answer' })
  }
  const result: TimingResult = {
    at: new Date().toISOString(),
    lines: rows.length,
    before: stats(rows.map((r) => r.beforeMs)),
    after: stats(rows.map((r) => r.afterMs)),
    calls,
    rows,
  }
  void soul
  try {
    mkdirSync(dirname(resolve(out)), { recursive: true })
    writeFileSync(resolve(out), `${JSON.stringify(result, null, 2)}\n`, 'utf8')
  } catch {
    // a timing file that cannot be written must not stop the run
  }
  return result
}

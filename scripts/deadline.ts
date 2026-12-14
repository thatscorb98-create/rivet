import { execFile } from 'node:child_process'
import { writeFileSync } from 'node:fs'

/**
 * Nothing in a run may wait forever.
 *
 * The tick hung for fifty minutes inside one step: a git push that never
 * returned. The call was synchronous, so the whole Node thread stopped, and the
 * watchdog in `tick.ts` (a timer) never got its turn to save him and end the
 * run. Two runs in a row stopped in the same step, and nothing was saved.
 *
 * This file is the small set of rules that stop that:
 *  - every external call runs with a deadline;
 *  - a call that misses its deadline is killed and said out loud;
 *  - a run writes what it made and ends on purpose.
 */

/** A call that took too long, or the answer it gave. */
export type Answer<T> = { ok: true; value: T } | { ok: false; why: string }

/**
 * Wait for a promise, but never longer than `ms`.
 *
 * A promise that never settles is the other way a run can hang. This returns
 * `{ ok: false, why: 'timeout' }` at the deadline, and the caller carries on.
 * The promise itself is left to settle or not; nothing waits on it again.
 */
export async function withTimeout<T>(work: Promise<T>, ms: number, label = 'call'): Promise<Answer<T>> {
  let timer: NodeJS.Timeout | null = null
  const waited = new Promise<Answer<T>>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false, why: `${label} timed out after ${Math.round(ms / 1000)} s` }), ms)
  })
  try {
    const value = await Promise.race([work.then((v) => ({ ok: true as const, value: v })), waited])
    return value
  } catch (e) {
    return { ok: false, why: `${label} failed: ${String((e as Error)?.message ?? e).slice(0, 160)}` }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/** One external command, run off the thread, killed at its deadline. */
export async function runCommand(
  bin: string,
  args: string[],
  ms = 60_000,
): Promise<{ ok: boolean; why: string; ms: number }> {
  const started = Date.now()
  const label = `${bin} ${args.slice(0, 2).join(' ')}`.trim()
  return await new Promise((resolve) => {
    execFile(bin, args, { timeout: ms, killSignal: 'SIGKILL', maxBuffer: 8 * 1024 * 1024 }, (error, _out, err) => {
      const took = Date.now() - started
      if (!error) {
        console.log(`cmd: ${label} ok in ${took} ms`)
        return resolve({ ok: true, why: '', ms: took })
      }
      const killed = (error as { killed?: boolean }).killed
      const why = killed
        ? `${label} was killed at its deadline of ${Math.round(ms / 1000)} s`
        : `${label} failed: ${String((error as { stderr?: string; message?: string }).stderr ?? (error as Error).message).replace(/\s+/g, ' ').slice(0, 160)}`
      console.log(`cmd: ${why} (${took} ms)`)
      void err
      resolve({ ok: false, why, ms: took })
    })
  })
}

/**
 * The end of a run: what it made is written down, and the run ends on purpose.
 *
 * `RUN_INFO` holds the number of blocks, because the workflow reads it to know
 * whether this run must start the next one. It is written here, before the exit,
 * so a run that ends by error still hands the chain on.
 */
export function finishRun(infoPath: string | undefined, blocks: number): void {
  if (!infoPath) return
  try {
    writeFileSync(infoPath, String(blocks), 'utf8')
    console.log(`run info: ${blocks} blocks written to ${infoPath}`)
  } catch (e) {
    console.log(`run info: could not be written (${String((e as Error)?.message ?? e).slice(0, 120)})`)
  }
}

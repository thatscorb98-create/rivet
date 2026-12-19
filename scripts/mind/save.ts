import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { promisify } from 'node:util'

/**
 * The one way his file is written and pushed.
 *
 * A tick, a chat answer and an act all touch the same checkout. If two pushes
 * overlap, git can leave conflict markers inside state/creature.json and the
 * page falls back to an empty day one. So every local save goes through one
 * queue, and every commit is checked before and after git touches it.
 */

const execFileAsync = promisify(execFile)

/** Git conflict markers at the start of a line. */
const MARKER = /^(<<<<<<<|=======|>>>>>>>)(?:\s|$)/m

export type GitAnswer = { ok: boolean; why: string; ms?: number }
export type GitRunner = (bin: string, args: string[], ms?: number) => Promise<GitAnswer>
export type PublishResult = { ok: boolean; why: string; stateOk: boolean; committed: boolean }

/** Why a state file is unusable, or null when it is clean JSON. */
export function stateProblem(text: string): string | null {
  if (!text || !text.trim()) return 'the state file is empty'
  if (MARKER.test(text)) return 'the state file has a git conflict marker'
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (e) {
    return `the state file is not valid JSON: ${String((e as Error)?.message ?? e).slice(0, 120)}`
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 'the state file is not a JSON object'
  return null
}

/** Why the state file on disk is unusable, or null when it is clean JSON. */
export function stateFileProblem(path: string): string | null {
  try {
    return stateProblem(readFileSync(path, 'utf8'))
  } catch (e) {
    return `the state file cannot be read: ${String((e as Error)?.message ?? e).slice(0, 120)}`
  }
}

export function stateText(state: unknown): string {
  return `${JSON.stringify(state, null, 2)}\n`
}

/** Write clean JSON with a rename, so a crash never leaves half a file. */
export function writeStateText(path: string, text: string): void {
  const problem = stateProblem(text)
  if (problem) throw new Error(`refusing to write the state: ${problem}`)
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.${process.pid}.tmp`
  writeFileSync(tmp, text, 'utf8')
  renameSync(tmp, path)
}

export function writeStateJson(path: string, state: unknown): void {
  writeStateText(path, stateText(state))
}

/** One writer at a time, in the order the calls arrived. */
export class SaveQueue {
  private tail: Promise<unknown> = Promise.resolve()

  run<T>(work: () => Promise<T>): Promise<T> {
    const next = this.tail.then(work, work)
    this.tail = next.then(
      () => undefined,
      () => undefined,
    )
    return next
  }
}

/** The blob sha of a file in a commit, or '' when git cannot say. */
export async function gitFileSha(cwd: string, spec: string): Promise<string> {
  try {
    const { stdout } = await execFileAsync('git', ['rev-parse', spec], { cwd, timeout: 10_000 })
    return String(stdout).trim()
  } catch {
    return ''
  }
}

/**
 * Commit and push the state, one try at a time.
 *
 * The file is refused if it is not clean JSON or has conflict markers. After a
 * failed pull the rebase is aborted and the tracked state is restored, so a
 * conflict can never be committed or pushed. A rejected push is retried after
 * pulling the newest remote state.
 */
export async function publishStateGit(opts: {
  run: GitRunner
  statePath: string
  message: string
  attempts?: number
  pause?: (ms: number) => Promise<void>
  gitPath?: string
  /** repo paths committed together with the state, so a made page is never a dead link */
  paths?: string[]
}): Promise<PublishResult> {
  const attempts = Math.max(1, opts.attempts ?? 4)
  const pause = opts.pause ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const gitPath = opts.gitPath ?? 'state/creature.json'
  const check = () => stateFileProblem(opts.statePath)
  const restoreState = async () => {
    await opts.run('git', ['checkout', 'HEAD', '--', gitPath], 20_000)
  }

  let problem = check()
  if (problem) return { ok: false, why: problem, stateOk: false, committed: false }

  const stage = (opts.paths ?? ['state']).filter((p) => p && existsSync(p))
  if (!stage.length) stage.push('state')
  const add = await opts.run('git', ['add', '-A', '--', ...stage])
  if (!add.ok) return { ok: false, why: add.why, stateOk: check() === null, committed: false }

  const commit = await opts.run('git', [
    '-c',
    'user.name=rivet',
    '-c',
    'user.email=rivet@users.noreply.github.com',
    'commit',
    '-m',
    opts.message.slice(0, 60),
  ])
  problem = check()
  if (problem) return { ok: false, why: problem, stateOk: false, committed: commit.ok }

  let lastWhy = 'the push did not run'
  for (let n = 1; n <= attempts; n++) {
    const pull = await opts.run('git', ['pull', '--rebase', '--autostash'], 20_000)
    if (!pull.ok) {
      lastWhy = pull.why || 'the pull failed'
      await opts.run('git', ['rebase', '--abort'], 20_000)
      if (check()) await restoreState()
      if (check()) return { ok: false, why: `${lastWhy}; the state file is still not valid`, stateOk: false, committed: true }
      if (/conflict|diverg|would be overwritten|could not apply/i.test(lastWhy)) {
        return { ok: false, why: lastWhy, stateOk: true, committed: true }
      }
      if (n < attempts) await pause(200 * n)
      continue
    }

    problem = check()
    if (problem) {
      await restoreState()
      return { ok: false, why: problem, stateOk: check() === null, committed: true }
    }

    const push = await opts.run('git', ['push', 'origin', 'HEAD:main'], 25_000)
    if (push.ok) return { ok: true, why: '', stateOk: true, committed: true }
    lastWhy = push.why || 'the push failed'
    if (n < attempts) await pause(400 * n)
  }
  return { ok: false, why: lastWhy, stateOk: check() === null, committed: true }
}

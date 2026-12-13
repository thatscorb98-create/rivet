/**
 * Check 22: the state a block writes is committed and pushed.
 *
 * This is the tick's own commit step, run against a bare remote in a temporary
 * directory: init, add `state/creature.json`, commit, push, and read the file
 * back out of the remote. `GIT_TERMINAL_PROMPT=0` makes a missing login fail
 * instead of waiting for one, which is what a runner needs.
 *
 * It does not dispatch a GitHub workflow, and it does not claim to. Only the
 * live run can show that.
 */

import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { blank, check, root } from './testkit'
import type { CreatureState } from '../shared/types'
import { tickClock } from './mind/act'

export const run = (): void => {
  check(22, 'the state a block writes is committed and pushed to the remote', () => {
    const dir = join(root, 'git')
    const remote = join(dir, 'remote.git')
    const work = join(dir, 'work')
    const git = (cwd: string, args: string[]): string => {
      const r = spawnSync('git', args, {
        cwd,
        encoding: 'utf8',
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: 'rivet test',
          GIT_AUTHOR_EMAIL: 'test@example.invalid',
          GIT_COMMITTER_NAME: 'rivet test',
          GIT_COMMITTER_EMAIL: 'test@example.invalid',
          GIT_TERMINAL_PROMPT: '0',
        },
      })
      if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${(r.stderr ?? '').trim().slice(0, 200)}`)
      return r.stdout
    }
    mkdirSync(work, { recursive: true })
    git(dir, ['init', '--bare', '-q', remote])
    git(work, ['init', '-q'])
    git(work, ['checkout', '-q', '-b', 'main'])

    // a block that really closed: the file carries the time it closed
    const a = blank()
    tickClock(a, new Date('2026-12-13T12:05:00.000Z'))
    a.lastTick = '2026-12-13T12:05:00.000Z'
    a.ticks = 1
    mkdirSync(join(work, 'state'), { recursive: true })
    writeFileSync(join(work, 'state', 'creature.json'), JSON.stringify(a, null, 2))
    git(work, ['add', 'state/creature.json'])
    git(work, ['commit', '-q', '-m', 'tick 2026-12-13 12:05'])
    git(work, ['push', '-q', remote, 'HEAD:main'])

    // read it back from the remote, not from the working copy
    const back = JSON.parse(git(dir, ['--git-dir', remote, 'show', 'main:state/creature.json'])) as CreatureState
    if (back.lastTick !== '2026-12-13T12:05:00.000Z') return `the remote holds lastTick ${back.lastTick}`
    if ((back.ticks ?? 0) !== 1) return `the remote holds ticks ${back.ticks}`
    if (git(work, ['status', '--porcelain']).trim()) return 'the state file was left uncommitted in the working copy'
    return null
  })
}

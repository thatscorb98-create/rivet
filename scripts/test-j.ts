/**
 * Check 32: a state write is committed and pushed, the way a tick does it.
 * Check 33: a key is taken out of a stored model call, and ordinary words stay.
 *
 * Check 32 is the roadmap's part 11, item 14. It is not a mock of Actions: it is
 * a real bare remote, a real clone, a real commit and a real push, and then the
 * file is read back out of the remote. What it cannot prove is that GitHub ran
 * the workflow; that is the tick commits in the Actions tab. What it proves is
 * that the state a run writes is committed and reaches the remote, which is the
 * part that used to go wrong silently.
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { check } from './testkit'
import { redact } from '../shared/redact'

type Run = (args: string[], cwd: string) => string

const git: Run = (args, cwd) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

const hasGit = (): boolean => {
  try {
    execFileSync('git', ['--version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

/** The state a run writes, and the moment it says it wrote it. */
const AT = '2026-12-13T14:05:00.000Z'
const state = { day: 3, hour: 9.1, lastTick: AT, thought: 'the pond is flat this morning' }

export const run = (): void => {
  /* 32 - the state is committed and pushed, as a tick does */
  if (!hasGit()) {
    // not a pass and not a failure: this machine has no git to test with
    console.log('skip 32 — git is not installed here, so the commit cannot be checked')
  } else {
    check(32, 'the state is committed and pushed, as a tick does', () => {
      const dir = mkdtempSync(join(tmpdir(), 'rivet-git-'))
      const bare = join(dir, 'remote.git')
      const work = join(dir, 'work')
      try {
        git(['init', '--bare', '-q', bare], dir)
        git(['clone', '-q', bare, work], dir)
        // the remote starts empty, so the first branch is made here
        git(['checkout', '-q', '-b', 'main'], work)
        mkdirSync(join(work, 'state'), { recursive: true })
        writeFileSync(join(work, 'state', 'creature.json'), `${JSON.stringify(state, null, 2)}\n`)

        git(['add', '-A'], work)
        git(
          ['-c', 'user.name=rivet', '-c', 'user.email=rivet@users.noreply.github.com', 'commit', '-q', '-m', 'tick'],
          work,
        )
        git(['push', '-q', '-u', 'origin', 'main'], work)

        // read it back out of the remote itself, not out of the working copy
        const back = git(['--git-dir', bare, 'show', 'main:state/creature.json'], dir)
        let read: { lastTick?: string; thought?: string }
        try {
          read = JSON.parse(back) as { lastTick?: string; thought?: string }
        } catch {
          return 'the file on the remote is not the JSON that was written'
        }
        if (read.lastTick !== AT) return `the remote says lastTick ${read.lastTick ?? 'nothing'}`
        if (read.thought !== state.thought) return `the remote says the thought is "${read.thought ?? 'nothing'}"`

        // and the commit it sits in is on the remote branch
        const log = git(['--git-dir', bare, 'log', '--format=%s', 'main'], dir)
        if (!log.includes('tick')) return `the remote log reads "${log}"`
        return null
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    })
  }

  /* 33 - a key is taken out of the stored call, and the words are left alone */
  check(33, 'a key is taken out of a stored model call and no word is changed', () => {
    const said = 'the pond is flat this morning and I drew the far bank twice'
    if (redact(said) !== said) return `plain words changed: "${redact(said)}"`

    const provider = 'key sk-live-9f8e7d6c5b4a3210 was sent'
    if (redact(provider).includes('sk-live-9f8e7d6c5b4a3210')) return `the provider key is still there: ${redact(provider)}`
    if (!redact(provider).includes('[key]')) return `no mark where the key was: ${redact(provider)}`

    const github = 'token ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 in the header'
    if (redact(github).includes('ghp_')) return `the github token is still there: ${redact(github)}`

    const named = 'api_key=abcdef1234567890abcdef and then the yard'
    const out = redact(named)
    if (out.includes('abcdef1234567890abcdef')) return `the named key is still there: ${out}`
    if (!out.endsWith('and then the yard')) return `the words after the key were cut: "${out}"`

    const bearer = 'Authorization: Bearer abcdef1234567890xyz'
    if (redact(bearer).includes('abcdef1234567890xyz')) return `the bearer token is still there: ${redact(bearer)}`
    return null
  })
}

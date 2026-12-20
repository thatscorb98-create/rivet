/**
 * Real judge proof on a copy of the live state.
 *
 * Never point --state at state/creature.json: copy it first, then run this
 * script so the real vision judge looks at the pending drawing and the result
 * is written only into the copy.
 *
 *   cp state/creature.json /tmp/creature-copy.json
 *   npx tsx scripts/once/proof-judge.ts --state /tmp/creature-copy.json
 *
 * It prints the real request result, the judge verdict text, and exactly what
 * it wrote into paintTries and made (the updated copy is saved as *.after.json).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { settlePendingPainting } from '../mind/easel'
import { critique } from '../mind/art'
import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import type { Made, PaintTry } from '../../shared/zoo'

const argv = process.argv.slice(2)
const flag = (name: string, fallback = ''): string => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? (argv[i + 1] ?? fallback) : fallback
}

const statePath = resolve(flag('state'))
if (!flag('state')) {
  console.error('give --state with a copy of the live state, never state/creature.json itself')
  process.exit(2)
}
if (statePath === resolve('state/creature.json')) {
  console.error('refusing to run on the live state file; copy it first')
  process.exit(2)
}
const soulPath = resolve(flag('soul', 'state/soul.json'))
const madeDir = resolve(flag('made', 'tmp/judge-proof-made'))
const outPath = resolve(flag('out', statePath.replace(/\.json$/i, '') + '.after.json'))

const state = JSON.parse(readFileSync(statePath, 'utf8')) as CreatureState
const soul = JSON.parse(readFileSync(soulPath, 'utf8')) as Soul
if (!state.paintPending?.drawing) {
  console.error('the copied state has no pending drawing on the easel to judge')
  process.exit(2)
}

const realNow = new Date()
const waitMs = Date.parse(state.paintWaitUntil ?? '')
const atFlag = flag('at')
const now =
  atFlag && Number.isFinite(Date.parse(atFlag))
    ? new Date(atFlag)
    : new Date(Number.isFinite(waitMs) && waitMs > realNow.getTime() ? waitMs + 1000 : realNow.getTime())

const beforeTries = [...(state.paintTries ?? [])]
const beforeMade = [...((state as unknown as { made?: Made[] }).made ?? [])]
const beforeMadeIds = new Set(beforeMade.map((m) => m.id))
const before = {
  pendingId: state.paintPending.id,
  pendingSubject: state.paintPending.subject,
  pendingTitle: state.paintPending.title,
  judgeOutcome: state.paintPending.judgeOutcome ?? null,
  judgeReason: state.paintPending.judgeReason ?? null,
  judgeAttempts: state.paintPending.judgeAttempts ?? null,
  judgeClosed: state.paintPending.judgeClosed ?? null,
  paintWaitUntil: state.paintWaitUntil ?? null,
  paintTriesCount: beforeTries.length,
  madeCount: beforeMade.length,
  keySet: Boolean(process.env.NVIDIA_API_KEY?.trim()),
  now: now.toISOString(),
}
console.log('proof before:', JSON.stringify(before, null, 2))
console.log('calling the real vision judge (no mock)...')

const result = await settlePendingPainting({
  state,
  soul,
  now,
  madeDir,
  judge: critique,
  log: (line) => console.log(`  ${line}`),
})

writeFileSync(outPath, JSON.stringify(state, null, 2) + '\n', 'utf8')
const newTries: PaintTry[] = (state.paintTries ?? []).slice(beforeTries.length)
const afterMade = ((state as unknown as { made?: Made[] }).made ?? [])
const newMade = afterMade.filter((m) => !beforeMadeIds.has(m.id))
const pendingAfter = state.paintPending
  ? {
      id: state.paintPending.id,
      subject: state.paintPending.subject,
      title: state.paintPending.title,
      judgeOutcome: state.paintPending.judgeOutcome ?? null,
      judgeReason: state.paintPending.judgeReason ?? null,
      judgeAttempts: state.paintPending.judgeAttempts ?? null,
      judgeAt: state.paintPending.judgeAt ?? null,
      judgeClosed: state.paintPending.judgeClosed ?? null,
    }
  : null

console.log(
  'proof result:',
  JSON.stringify(
    {
      request: {
        endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions',
        keySet: before.keySet,
        model: result.model ?? null,
        status: result.status ?? null,
        tokens: result.tokens,
      },
      result: {
        outcome: result.outcome,
        passed: result.passed,
        unjudged: result.unjudged,
        error: result.error,
        reason: result.reason,
        attempts: result.attempts,
        verdictText: result.note
          ? {
              reads: result.note.reads,
              verdict: result.note.verdict,
              works: result.note.works,
              weak: result.note.weak,
              next: result.note.next,
              fixes: result.note.fixes,
            }
          : null,
      },
      wrote: {
        paintTriesAdded: newTries.length,
        paintTries: newTries,
        madeAdded: newMade.length,
        made: newMade,
        pending: pendingAfter,
        paintWaitUntil: state.paintWaitUntil ?? null,
        lastResult: state.lastResult ?? '',
      },
      savedCopy: outPath,
    },
    null,
    2,
  ),
)

/** Check 25: the clock folds his log too, not only a reflection he offered. */

import { blank, check } from './testkit'
import { defaultSoul, REFLECT_AFTER } from '../shared/soul'
import { applyJudgement, parseJudgement } from './mind/judge'

const plan = () => ({
  goal: 'paint',
  steps: [],
  step: 0,
  move: '',
  startedAt: '2026-12-13T12:00:00.000Z',
  endsAt: '2026-12-13T12:05:00.000Z',
  outcome: 'running' as const,
  note: '',
  acts: [],
  decided: 3,
})

export const run = (): void => {
  /* 25 - a long stretch with no reflection is still folded by the clock */
  check(25, 'the log is folded when the clock says so, even with no reflection', () => {
    const a = blank()
    a.plan = plan()
    const s = defaultSoul()
    s.memory.linesSinceReflect = REFLECT_AFTER * 3
    s.memory.log = ['painted the pond', 'walked to the desk', 'tried the tree again', 'sat by the water']
    const j = parseJudgement(JSON.stringify({ verdict: 'good', next: 'paint the tree' }))
    if (!j) return 'the answer was thrown away'
    applyJudgement(a, s, j, new Date('2026-12-13T12:05:00.000Z'), null)
    if (s.memory.linesSinceReflect !== 0) return `the counter stayed at ${s.memory.linesSinceReflect}`
    if (!s.memory.lastConsolidateAt) return 'nothing was folded'
    if (!s.memory.kept.length) return 'his kept set came out empty'
    if (s.memory.kept.some((k) => !k.text || k.text.length < 8)) return 'a kept line is too thin to be a memory'

    const b = blank()
    b.plan = plan()
    const s2 = defaultSoul()
    s2.memory.linesSinceReflect = REFLECT_AFTER
    s2.memory.log = ['painted the pond']
    applyJudgement(b, s2, j, new Date('2026-12-13T12:10:00.000Z'), null)
    if (s2.memory.lastConsolidateAt) return 'it folded before the clock said to'
    return null
  })
}

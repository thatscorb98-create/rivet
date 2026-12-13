/** Checks 23 and 24: what nothing reads is dropped, and a verdict he did not give stays unsaid. */

import { blank, check } from './testkit'
import { defaultSoul } from '../shared/soul'
import { buildWishes } from './mind/wishes'
import { applyJudgement } from './mind/judge'
import { parseJudgement } from './mind/judge-parse'

export const run = (): void => {
  /* 23 — a place key from the old house does not stay in his file */
  check(23, 'a place key nothing reads is dropped from his file', () => {
    const a = blank()
    const old = { lastAt: '2025-12-13T00:00:00.000Z', lastText: 'lit it', count: 1 }
    a.places = { easel: { lastAt: '2026-12-13T00:00:00.000Z', lastText: 'walked to the easel', count: 3 }, lamp: old, bunk: old }
    buildWishes(a, defaultSoul(), new Date('2026-12-13T12:00:00.000Z'))
    const keys = Object.keys(a.places ?? {})
    if (keys.includes('lamp') || keys.includes('bunk')) return `the old keys are still there: ${keys.join(', ')}`
    if (!keys.includes('easel')) return 'the easel log went too'
    return null
  })

  /* 24 — a verdict he did not give is no verdict */
  check(24, 'an unclear verdict leaves his last real verdict standing', () => {
    const j = parseJudgement(
      JSON.stringify({
        mood: 'quiet',
        goal: 'the easel',
        made: 'nothing',
        look: 'the canvas is bare',
        verdict: 'unsure',
        say: '',
        next: 'paint the pond',
        ongoing: '',
      }),
    )
    if (!j) return 'the whole answer was thrown away'
    if (j.verdict !== null) return `an unclear verdict became ${j.verdict}`
    const a = blank()
    a.plan = {
      goal: 'paint',
      steps: [],
      step: 0,
      move: '',
      startedAt: '2026-12-13T12:00:00.000Z',
      endsAt: '2026-12-13T12:05:00.000Z',
      outcome: 'running',
      note: '',
      acts: [],
      decided: 3,
    }
    const s = defaultSoul()
    s.runs.lastVerdict = 'good'
    applyJudgement(a, s, j, new Date('2026-12-13T12:05:00.000Z'), null)
    if (s.runs.lastVerdict !== 'good') return `the last verdict became ${s.runs.lastVerdict}`
    if (!/no verdict/.test(a.plan.note)) return `the note says "${a.plan.note}"`
    const said = parseJudgement(JSON.stringify({ verdict: 'failed' }))
    if (said?.verdict !== 'failed') return 'a real verdict was not read'
    return null
  })
}

/** Check 25: the clock folds his log too, not only a reflection he offered.
 *  Check 26: one rule edit replaces one rule's text and cuts at a word. */

import { blank, check } from './testkit'
import { defaultSoul, REFLECT_AFTER } from '../shared/soul'
import { applyJudgement, oneRuleText, parseJudgement } from './mind/judge'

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

  /* 26 - a rule edit is one line, and a long line is cut at a word */
  check(26, 'a rule edit replaces one rule only and never cuts a word', () => {
    const a = blank()
    a.plan = plan()
    const s = defaultSoul()
    const before = s.art.rules.map((r) => ({ key: r.key, text: r.text }))
    const j = parseJudgement(
      JSON.stringify({
        verdict: 'mixed',
        look: 'the shapes were fat',
        ruleEdit: {
          key: 'big',
          text: 'ground: start with the ground, edge to edge | big: One big shape first, then the small ones | light: keep the light in one corner',
        },
      }),
    )
    if (!j) return 'the answer was thrown away'
    applyJudgement(a, s, j, new Date('2026-12-13T12:15:00.000Z'), null)

    if (s.art.rules.length !== before.length) return `the rulebook grew to ${s.art.rules.length}`
    const big = s.art.rules.find((r) => r.key === 'big')
    if (!big) return 'the big rule is gone'
    if (big.text !== 'One big shape first, then the small ones') return `the big rule reads "${big.text}"`
    for (const old of before) {
      if (old.key === 'big') continue
      const now = s.art.rules.find((r) => r.key === old.key)
      if (!now || now.text !== old.text) return `the ${old.key} rule was changed too`
    }

    // the key is not case sensitive, and an empty text leaves the rule alone
    const b = blank()
    b.plan = plan()
    const s2 = defaultSoul()
    const j2 = parseJudgement(JSON.stringify({ verdict: 'good', ruleEdit: { key: 'Big', text: '' } }))
    if (!j2) return 'the second answer was thrown away'
    applyJudgement(b, s2, j2, new Date('2026-12-13T12:20:00.000Z'), null)
    if (s2.art.rules.length !== before.length) return `an empty edit made a second rule (${s2.art.rules.length})`
    const big2 = s2.art.rules.find((r) => r.key === 'big')!
    if (big2.text !== before.find((r) => r.key === 'big')!.text) return 'an empty edit changed the rule text'

    // a very long line ends on a real word of the model's own sentence
    const words = Array.from({ length: 80 }, (_, i) => `word${i}`)
    const long = words.join(' ')
    const cut = oneRuleText(long, 'count')
    if (cut.length > 160) return `the long rule was not cut (${cut.length})`
    if (!words.includes(cut.split(' ').pop() ?? '')) return `the long rule ends mid word: "${cut.slice(-20)}"`
    if (!long.startsWith(cut)) return 'the cut line is not the start of what was sent'
    return null
  })
}

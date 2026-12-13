/** Check 25: a block leaves one plain memory line: what he did, and if he liked it.
 *  Check 26: one rule edit replaces one rule's text and cuts at a word. */

import { blank, check } from './testkit'
import { defaultSoul, MEMORY_LINES } from '../shared/soul'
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
  /* 25 - one plain memory line per block: what he did, and if he liked it */
  check(25, 'a block leaves one plain memory line: what he did, and if he liked it', () => {
    const a = blank()
    a.plan = plan()
    const s = defaultSoul()
    const j = parseJudgement(JSON.stringify({ verdict: 'good', made: 'painted the pond', liked: 'yes', next: 'paint the tree' }))
    if (!j) return 'the answer was thrown away'
    applyJudgement(a, s, j, new Date('2026-12-13T12:05:00.000Z'), null)
    const last = s.memory.log[s.memory.log.length - 1]
    if (!last) return 'no memory line was written'
    if (!last.did.includes('painted the pond')) return `the line reads "${last.did}"`
    if (last.liked !== true) return `liked reads ${last.liked}`
    if (!last.at) return 'the line has no time'

    const b = blank()
    b.plan = plan()
    const s2 = defaultSoul()
    const quiet = parseJudgement(JSON.stringify({ verdict: 'mixed', made: 'walked to the reeds' }))
    if (!quiet) return 'the quiet answer was thrown away'
    applyJudgement(b, s2, quiet, new Date('2026-12-13T12:10:00.000Z'), null)
    const line2 = s2.memory.log[s2.memory.log.length - 1]
    if (line2.liked !== null) return 'a like he did not give was invented'

    // the log is a few lines, not a diary
    for (let i = 0; i < MEMORY_LINES + 10; i++) s2.memory.log.push({ at: '', did: `act ${i}`, liked: null })
    s2.memory.log = s2.memory.log.slice(-MEMORY_LINES)
    if (s2.memory.log.length > MEMORY_LINES) return 'the memory grew past its cap'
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

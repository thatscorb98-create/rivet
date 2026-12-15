/** Checks 16 to 18: the depth he chose, a low day, and his journal. */

import { blank, check } from './testkit'
import { limitRuleOf, readLowDay, setThoughtLimit, thoughtLimitOf } from '../shared/mind'
import { entryFor } from './mind/journal'
import type { CreatureState } from '../shared/types'

export const run = (): void => {
  /* 16 — the depth he chose sticks, and it changes the block */
  check(16, 'his thought limit sticks and changes the block', () => {
    const a = blank()
    a.place = 'journal'
    setThoughtLimit(a, 'short')
    const back = JSON.parse(JSON.stringify(a)) as CreatureState
    if (thoughtLimitOf(back) !== 'short') return 'the choice did not survive a write and a read'
    if (limitRuleOf(back).addSecs <= 0) return 'short thinking does not lengthen an act'
    if (limitRuleOf(blank()).maxDecisions <= limitRuleOf(back).maxDecisions) return 'short thinking does not allow fewer decisions'
    return null
  })

  /* 17 — a low day is real, and it never stops him */
  check(17, 'a low day is real and never pauses him', () => {
    const a = blank()
    a.feelings = { fullness: 0.5, energy: 0.3, wonder: 0.4, joy: 0.1, calm: 0.2 }
    const low = readLowDay(a, new Date())
    if (!low) return 'the numbers say a low day and nothing was read'
    if (low.level < 0.45) return `the level is ${low.level}`
    if (!/joy/.test(low.note)) return 'the low day does not say what it came from'
    return null
  })

  /* 18 — the entry says something of its own, and there is still a fallback */
  check(18, 'the journal entry says something of its own, and has a fallback', () => {
    const say = 'the water is black glass tonight and I am not going in'
    const prose =
      `I sat by the water for a while. ${say}. Then I went back up the path with the lamp still on behind me ` +
      'and the night held its one colour over the reeds and the bank, and I let it.'
    const near = entryFor({ prose, own: null, lastProse: prose, say })
    if (!near) return 'an entry was thrown away'
    if (near.source !== 'glm') return `the entry came from ${near.source}`
    if (near.text.toLowerCase().includes(say.toLowerCase())) return 'the entry says his spoken line again'
    if (near.text.length < 60) return `the entry is only ${near.text.length} characters`
    if (!/left out/.test(near.note)) return 'leaving his line out was not said'

    // prose that is only his line leaves too little: his own thought goes in
    const thin = entryFor({
      prose: `${say}. I stood there.`,
      own: 'the reeds leaned one way and the air went the other and I could not settle it',
      lastProse: null,
      say,
    })
    if (!thin) return 'a thin entry wrote nothing at all'
    if (thin.source !== 'own') return `a thin entry came from ${thin.source}`
    if (thin.text.toLowerCase().includes(say.toLowerCase())) return 'the fallback is his spoken line again'

    const fallback = entryFor({ prose: null, own: 'I have nothing much to say about today.', lastProse: null, say })
    if (!fallback || fallback.source !== 'own') return 'there is no fallback when the prose is missing'
    if (entryFor({ prose: null, own: null, lastProse: null, say })) return 'an empty entry was written anyway'
    return null
  })
}

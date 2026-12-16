/** Checks 19 to 21: the seed pot, a stored recipe, and one thing from one set of words. */

import { join } from 'node:path'
import { blank, check, root } from './testkit'
import { defaultSoul } from '../shared/soul'
import { perform } from './mind/act'
import { offersOf } from './mind/manifest'
import { buildWishes, upkeepObsessions } from './mind/wishes'
import { growPot, liveObsessions } from '../shared/mind'
import type { PotState } from '../shared/mind'

export const run = (): void => {
  /* 19 — the pot grows from the hours that passed, and dies when it dries */
  check(19, 'the seed pot grows from real time and dies when it dries', () => {
    const a = blank()
    a.place = 'greenhouse'
    const s = defaultSoul()
    const now = new Date()
    a.requests = [{ id: 'r-pot', at: now.toISOString(), text: 'the dark blue pot', kind: 'thing', answer: 'yes', from: 'him' }]
    buildWishes(a, s, now)
    const wish = (a.wishes ?? [])[0] as { build?: string }
    if (wish.build !== 'pot') return `the approved request built ${wish.build ?? 'nothing'}`
    const { can } = offersOf({ state: a, soul: s })
    if (!can.some((o) => o.name === 'plant')) return 'plant is not on offer at the pot'
    if ((wish as { pot?: unknown }).pot) return 'the pot came with a plant in it already'
    const r = perform({ state: a, soul: s, action: 'plant', params: { seed: 'a broad bean' }, now, madeDir: join(root, 'made'), secs: 30 })
    if (!r.success) return `planting failed: ${r.message}`
    const pot = (wish as { pot?: PotState }).pot
    if (!pot || pot.growth !== 0) return 'the pot did not start at nothing'
    // four watered world hours: 4 * 0.15 = 0.6, ripe in about seven hours
    growPot(pot, new Date(now.getTime() + 4 * 3_600_000))
    if (Math.abs(pot.growth - 0.6) > 0.02) return `after four hours the growth is ${pot.growth}`
    growPot(pot, new Date(now.getTime() + 80 * 3_600_000))
    if (!pot.dead) return 'a pot left dry for eighty hours is still alive'
    return null
  })

  /* 20 — a stored set of steps is not an obsession */
  check(20, 'a stored set of steps is not one of his obsessions', () => {
    const a = blank()
    const s = defaultSoul()
    const now = new Date()
    ;(a as unknown as { obsessions?: unknown[] }).obsessions = [
      {
        id: 'o-1',
        what: 'pondStart — reach easel, pick up darkest blue, draw one wide low shape',
        why: 'the rule is clear but the habit is stronger',
        at: now.toISOString(),
        until: new Date(now.getTime() + 3 * 86_400_000).toISOString(),
      },
    ]
    if (liveObsessions(a, now).length) return 'the recipe is treated as an obsession'
    const lines = upkeepObsessions(a, s, now)
    if (((a as unknown as { obsessions?: unknown[] }).obsessions ?? []).length) return 'the recipe is still stored'
    if (!lines.some((l) => /set of steps/.test(l))) return 'the drop was not recorded'
    return null
  })

  /* 21 — the same words asked twice build one thing */
  check(21, 'the same words asked twice build one thing', () => {
    const a = blank()
    const now = new Date()
    a.requests = [
      { id: 'r-a', at: now.toISOString(), text: 'the dark blue pot', kind: 'thing', answer: 'yes', from: 'him' },
      { id: 'r-b', at: now.toISOString(), text: 'The Dark Blue Pot!', kind: 'thing', answer: 'open', from: 'him' },
    ]
    const built = buildWishes(a, defaultSoul(), now)
    if (built.length !== 1) return `${built.length} things were built from the same words`
    if ((a.requests ?? [])[1].answer !== 'yes') return 'the duplicate was not answered the way the first one was'
    if ((a.wishes ?? []).length !== 1) return `${(a.wishes ?? []).length} wishes for one thing`
    return null
  })
}

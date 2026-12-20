/** Checks 1 to 6: the clock, the block, and the world answering. */

import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { blank, check, made, modeFile, root } from './testkit'
import { defaultSoul } from '../shared/soul'
import { tickClock, perform } from './mind/act'
import { offersOf } from './mind/manifest'
import { observeOf } from './mind/observe'
import { runBlock } from './mind/loop'
import { localDateKey } from './mind/apply'

export const run = async (): Promise<void> => {
  /* 1 — the clock advances without a model request */
  check(1, 'the clock advances without a model request', () => {
    const a = blank()
    const first = a.hour
    tickClock(a, new Date('2026-12-13T17:30:00.000Z'))
    return a.hour !== first ? null : `hour did not move (${first} -> ${a.hour})`
  })

  /* 2 — the clock survives midnight */
  check(2, 'the clock survives midnight', () => {
    const a = blank()
    a.localDate = '2026-12-12'
    a.day = 3
    tickClock(a, new Date('2026-12-13T04:59:00.000Z')) // 23:59 in New York
    const before = a.day
    tickClock(a, new Date('2026-12-13T05:01:00.000Z')) // 00:01 the next day
    if (a.day !== before + 1) return `day did not roll over (${before} -> ${a.day})`
    if (localDateKey(new Date('2026-12-13T05:01:00.000Z')) !== a.localDate) return 'local date key is wrong'
    if (a.hour > 1) return `the hour did not wrap to just after midnight (${a.hour})`
    return null
  })

  /* 3 — several decisions inside one five-minute block */
  const state = blank()
  const soul = defaultSoul()
  const block = await runBlock({
    state,
    soul,
    now: new Date(),
    madeDir: join(root, 'made'),
    blockSecs: 300,
    budgetMs: 60_000,
    checkpoint: () => {},
    log: () => {},
  })

  check(3, 'more than one decision happens inside one five-minute block', () => {
    if (block.decisions < 2) return `only ${block.decisions} decision(s) in the block`
    const acts = state.plan?.acts ?? []
    const total = acts.reduce((n, a) => n + a.secs, 0)
    if (total !== block.covered) return `the acts add to ${total}, the block says ${block.covered}`
    if (block.covered > 300) return 'the block runs past its five minutes'
    // a lap is one long walk cut into short legs (loop.ts: lapActsOf); a leg is
    // under 20 s by design, so the rule is on the ordinary acts only
    const bad = acts
      .filter((a) => !/^walking the lap to /.test(String(a.do ?? '')))
      .map((a) => a.secs)
      .find((s) => s < 20 || s > 60)
    if (bad) return `an act is ${bad} seconds, outside 20 to 60`
    return null
  })

  /* 4 — an action changes the world */
  check(4, 'an action changes the world', () => {
    const a = blank()
    const s = defaultSoul()
    a.place = 'studio'
    const before = made(a).length
    const r = perform({
      state: a,
      soul: s,
      action: 'paint',
      params: { subject: 'pond', title: 'still water' },
      now: new Date(),
      madeDir: join(root, 'made'),
      secs: 60,
    })
    if (!r.success) return `the world refused the painting: ${r.message}`
    if (made(a).length !== before + 1) return 'no painting was added'
    if (!a.picture) return 'his picture id did not move'
    if (!r.changes.painting) return 'the answer does not say what changed'
    return null
  })

  /* 5 — the next observation reflects that change */
  check(5, 'the next observation reflects the change', () => {
    const a = blank()
    const s = defaultSoul()
    const world = { state: a, soul: s }
    perform({
      state: a,
      soul: s,
      action: 'paint',
      params: { subject: 'tree', title: 'the tree at noon' },
      now: new Date(),
      madeDir: join(root, 'made'),
      secs: 60,
    })
    const { can, cannot } = offersOf(world)
    const seen = observeOf({ view: world, can, cannot, now: new Date(), blockLeft: 240, last: a.last ?? null })
    if (!seen.text.includes('the tree at noon')) return 'the painting he just made is not in the observation'
    if (!seen.text.includes('The last thing you did')) return 'the last action is not in the observation'
    return null
  })

  /* 6 — a failed action is remembered */
  // The yard no longer offers an act that needs a word it has no word for, so a
  // failure is made here the way the world makes one: a real act on the world
  // that cannot be done, kept in the record with what the world answered.
  const failedBlock = blank()
  const s6 = defaultSoul()
  const refused = perform({
    state: failedBlock,
    soul: s6,
    action: 'follow',
    params: {},
    now: new Date(),
    madeDir: join(root, 'made'),
    secs: 20,
  })
  failedBlock.decisions = [
    {
      at: new Date().toISOString(),
      consider: '',
      notice: '',
      interest: '',
      action: 'follow',
      params: {},
      because: '',
      say: '',
      think: '',
      next: '',
      ok: refused.success,
      result: refused.message.slice(0, 160),
      secs: 20,
      model: null,
    },
  ]
  writeFileSync(modeFile, 'normal')

  check(6, 'a failed action is remembered', () => {
    const decisions = failedBlock.decisions ?? []
    if (!decisions.some((d) => !d.ok)) return 'nothing was recorded as a failure'
    const a = blank()
    a.decisions = decisions
    const world = { state: a, soul: defaultSoul() }
    const { can, cannot } = offersOf(world)
    const seen = observeOf({ view: world, can, cannot, now: new Date(), blockLeft: 200, last: null })
    if (!seen.text.includes('gone wrong')) return 'the observation does not carry the failure'
    return null
  })
}

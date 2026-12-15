/** Check 80: an act never comes back inside his last five real acts.
 *  Check 81: two acts may not take turns, and a walk is told apart by its place.
 *  Check 82: over thirty acts the work is common, no place holds too much, and
 *            sitting or looking is not the thing he does.
 *  Check 83: a goal that names no real thing is not set, and a real one is read.
 *  Check 84: every act has a real start and end time, and no two ever share one.
 *
 * The rule in each case is counted from his own record, never guessed at.
 */

import { join } from 'node:path'
import { blank, check, root } from './testkit'
import { defaultSoul } from '../shared/soul'
import { goalAction, goalIsReal, makesAlternation, needsMaking, placeHeavy, refuseReason, tally, type Act } from './mind/rhythm'
import { runBlock } from './mind/loop'

const iso = '2026-12-13T03:00:00.000Z'

const act = (action: string, place = 'house', param = ''): Act => ({
  at: iso,
  action,
  key: param ? `${action}:${param}` : action,
  place,
})

const many = (n: number, action: string, place: string, param = ''): Act[] =>
  Array.from({ length: n }, () => act(action, place, param))

export async function run(): Promise<void> {
  check(80, 'an act never comes back inside his last five real acts', () => {
    const history = [act('sit', 'seat'), act('pots'), act('look', 'pond'), act('think', 'house'), act('sit', 'seat')]
    if (!refuseReason(history, 'sit', 'seat')) return 'a sit was offered again inside the last five acts'
    if (refuseReason(history, 'paint', 'pond')) return 'a painting was refused though it was not in the window'
    if (refuseReason(history, 'walk', 'pond')) return 'a walk to the pond was refused though it had not been done'
    const walks = [act('walk', 'pond', 'pond'), act('paint', 'studio')]
    if (!refuseReason(walks, 'walk', 'pond')) return 'the same walk ran twice in a row'
    if (refuseReason(walks, 'walk', 'tree')) return 'a different walk was refused'
    return null
  })

  check(81, 'two acts may not take turns', () => {
    if (!makesAlternation([act('sit'), act('pots'), act('sit')], 'pots')) return 'ABAB was not seen as taking turns'
    if (makesAlternation([act('sit'), act('pots'), act('walk')], 'pots')) return 'a normal walk was taken for a loop'
    const loop = [act('sit', 'seat'), act('pots'), act('sit', 'seat'), act('pots')]
    if (!refuseReason(loop, 'sit', 'seat') && !refuseReason(loop, 'pots')) return 'the fourth act of a loop was allowed'
    return null
  })

  check(82, 'over thirty acts the work is common and no place holds too much', () => {
    const good = [
      ...many(8, 'paint', 'studio'),
      ...many(4, 'write', 'journal'),
      ...many(3, 'pots', 'house'),
      ...many(6, 'walk', 'pond', 'pond'),
      ...many(6, 'plant', 'house'),
      ...many(3, 'think', 'middle'),
    ]
    const t = tally(good)
    if (t.total !== 30) return `the window is ${t.total} acts, not 30`
    if (t.making < 6) return `only ${t.making} of the thirty acts made something`
    const heavy = Object.entries(t.places).find(([, n]) => n / t.total > 0.4)
    if (heavy) return `${heavy[0]} holds ${heavy[1]} of 30 acts`
    if (t.quiet > 2) return `${t.quiet} of the acts were a sit or a look`
    if (needsMaking(good)) return 'work is behind on a block that is full of it'
    const sitty = [
      ...many(12, 'sit', 'house'),
      ...many(9, 'look', 'pond'),
      ...many(6, 'think', 'middle'),
      ...many(3, 'paint', 'studio'),
    ]
    if (!needsMaking(sitty)) return 'three making acts in thirty was not seen as behind'
    if (!placeHeavy([...many(18, 'sit', 'house'), ...many(2, 'paint', 'studio')], 'house')) return 'a house holding eighteen of twenty was not heavy'
    if (!refuseReason(many(2, 'sit', 'house'), 'sit', 'house')) return 'a third sit in thirty was allowed'
    return null
  })

  check(83, 'a goal that names no real thing is not set', () => {
    const st = blank()
    if (goalAction('plant the bean') !== 'plant') return `"plant the bean" reads as ${goalAction('plant the bean')}`
    if (goalAction('paint the pond at dusk') !== 'paint') return 'a painting goal does not read as a painting'
    const real = goalIsReal('paint the pond', [], st)
    if (!real.ok) return `a real painting goal was refused: ${real.why}`
    const made = goalIsReal('dance a jig', [], st)
    if (made.ok) return 'a goal he cannot do was accepted'
    if (!made.why) return 'the refused goal has no reason'
    return null
  })

  const state = blank()
  state.place = 'studio'
  const block = await runBlock({
    state,
    soul: defaultSoul(),
    now: new Date(),
    madeDir: join(root, 'made'),
    blockSecs: 300,
    budgetMs: 60_000,
    checkpoint: () => {},
    log: () => {},
  })

  check(84, 'every act has a real start and end, and no two share a time', () => {
    const acts = state.plan?.acts ?? []
    if (acts.length < 3) return `only ${acts.length} acts in the block`
    const seen = new Set<string>()
    const times = acts.map((a) => {
      if (!a.startedAt || !a.endedAt) return 'an act has no start or end time'
      const from = Date.parse(a.startedAt)
      const to = Date.parse(a.endedAt)
      if (!(to > from)) return `an act ends at ${a.endedAt}, not after ${a.startedAt}`
      if (to - from !== a.secs * 1000) return `an act says ${a.secs} s but lasts ${(to - from) / 1000} s`
      if (seen.has(a.endedAt)) return `two acts end at the same time ${a.endedAt}`
      seen.add(a.endedAt)
      return ''
    })
    const bad = times.find(Boolean)
    if (bad) return bad
    const record = (state.decisions ?? []).slice(-block.decisions)
    const stray = record.find((d) => !d.endedAt || !d.startedAt)
    if (stray) return `a decision has no real time: ${stray.action}`
    const thought = record.filter((d) => d.think).find((d) => !d.ok)
    if (thought) return `a thought was kept for an act that did not run: ${thought.action}`
    return null
  })
}

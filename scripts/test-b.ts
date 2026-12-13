/** Checks 7 to 12: refusals, repeats, memory, a change of mind, a quiet model, two workers. */

import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { blank, check, modeFile, root } from './testkit'
import { defaultSoul } from '../shared/soul'
import { perform } from './mind/act'
import { offersOf } from './mind/manifest'
import { validate } from './mind/decide'
import { runBlock, claimWorker } from './mind/loop'
import { saveSoul, loadSoul } from './mind/soul'
import { applyRest } from './mind/step'

export const run = async (): Promise<void> => {
  /* 7 — an unavailable action cannot be executed */
  check(7, 'an unavailable action cannot be executed', () => {
    const a = blank()
    a.place = 'desk'
    const world = { state: a, soul: defaultSoul() }
    const { can } = offersOf(world)
    const answer = JSON.stringify({
      consider: 'the desk is here',
      notice: 'paper',
      interest: 'nothing',
      action: { name: 'paint', params: { subject: 'pond', title: 'a pond' } },
      doing: 'reaching for a canvas that is not here',
      because: 'I want to paint',
      narration: 'I want to paint the pond.',
      think: 'there is no canvas at the desk',
      next_intention: 'walk to the easel',
      intention: 'keep',
    })
    const seen = validate(answer, can, world)
    if (seen.decision) return 'a move that is not on offer was accepted'
    if (!/not one of the actions/.test(seen.why)) return `the reason is unclear: ${seen.why}`
    return null
  })

  /* 8 — repetitive behaviour is detected */
  check(8, 'repetitive behaviour is detected', () => {
    const a = blank()
    const s = defaultSoul()
    perform({
      state: a,
      soul: s,
      action: 'paint',
      params: { subject: 'pond', title: 'still water' },
      now: new Date(),
      madeDir: join(root, 'made'),
      secs: 60,
    })
    const world = { state: a, soul: s }
    const { can, cannot } = offersOf(world)
    if (can.some((o) => o.name === 'paint')) return 'paint is still on offer right after painting'
    if (!cannot.some((c) => c.name === 'paint')) return 'the repeat is not explained in the cannot list'
    const answer = JSON.stringify({
      consider: 'the water',
      notice: 'the water',
      interest: 'nothing',
      action: { name: 'paint', params: { subject: 'pond', title: 'still water again' } },
      doing: 'painting the pond again',
      because: 'it is what I know',
      narration: 'The pond again, then.',
      think: 'the same picture twice is not a picture',
      next_intention: 'the reeds',
      intention: 'keep',
    })
    const seen = validate(answer, can, world)
    if (seen.decision) return 'the same subject was accepted as a second picture'
    return null
  })

  /* 9 — memory survives a restart */
  check(9, 'memory survives a worker restart', () => {
    const s = defaultSoul()
    s.memory.kept = [{ at: new Date().toISOString(), text: 'the water went flat before the rain came', weight: 3 }]
    s.memory.ongoing = 'keeping at the pond'
    saveSoul(s)
    const back = loadSoul()
    if (back.fresh) return 'the soul was read as fresh'
    if (!back.soul.memory.kept.length) return 'the kept memory is gone'
    if (back.soul.memory.ongoing !== 'keeping at the pond') return 'what he was in the middle of is gone'
    return null
  })

  /* 10 — a task can be interrupted and reconsidered */
  check(10, 'a task can be interrupted and reconsidered', () => {
    const a = blank()
    a.intention = { title: 'the old thing', step: 2, of: 4, at: new Date().toISOString() }
    const world = { state: a, soul: defaultSoul() }
    const { can } = offersOf(world)
    const answer = JSON.stringify({
      consider: 'this is not what I wanted to be doing',
      notice: 'the light has moved',
      interest: 'the fence',
      action: { name: 'walk', params: { to: 'the notice board' } },
      doing: 'leaving the easel',
      because: 'the old thing has gone cold',
      narration: 'I am putting this down for a while.',
      think: 'it went cold two blocks ago',
      next_intention: 'look at the fence rail',
      intention: 'change',
      task: { title: 'the fence rail', step: 1, of: 2 },
    })
    const seen = validate(answer, can, world)
    if (!seen.decision) return `the change was refused: ${seen.why}`
    if (seen.decision.intention !== 'change') return 'the intention change was dropped'
    if (seen.decision.task?.title !== 'the fence rail') return 'the new task is missing'
    return null
  })

  /* 11 — a silent model does not freeze the system */
  writeFileSync(modeFile, 'quiet')
  const quiet = blank()
  const quietOut = await runBlock({
    state: quiet,
    soul: defaultSoul(),
    now: new Date(),
    madeDir: join(root, 'made'),
    blockSecs: 300,
    budgetMs: 25_000,
    checkpoint: () => {},
    log: () => {},
  })
  writeFileSync(modeFile, 'normal')

  check(11, 'a model timeout does not freeze the whole system', () => {
    if (quietOut.decisions !== 0) return `decisions were made with a silent model (${quietOut.decisions})`
    if (quietOut.stopped !== 'no-model') return `the stop reason is ${quietOut.stopped}`
    if (!quiet.plan?.startedAt) return 'no block was recorded at all'
    const rested = applyRest(quiet, new Date(), 'the model was quiet')
    if (!rested.lastTick) return 'his clock did not move after a silent run'
    if (rested.plan && rested.plan.outcome === 'running') return 'a block with nothing in it was left running'
    return null
  })

  /* 12 — two workers cannot decide at once */
  check(12, 'two workers cannot overwrite each other', () => {
    const a = blank()
    a.worker = { run: 'run-a', at: new Date().toISOString() }
    const held = claimWorker(a, 'run-b', new Date())
    if (held.ok) return 'a second worker was allowed into a fresh claim'
    const same = claimWorker(a, 'run-a', new Date())
    if (!same.ok) return 'the worker that holds the claim was locked out of its own block'
    const stale = claimWorker(a, 'run-b', new Date(Date.now() + 200_000))
    if (!stale.ok) return 'a claim left by a dead worker is never released'
    return null
  })
}

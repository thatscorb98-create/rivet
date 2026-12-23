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
    a.place = 'journal'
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
    if (!seen.decision) return `a real act at the wrong place was dropped: ${seen.why}`
    if (seen.decision.action !== 'walk' || seen.decision.params?.to !== 'studio')
      return `the wrong-place paint was not turned into a walk to the studio: ${JSON.stringify(seen.decision)}`
    if (seen.decision.afterWalkAction !== 'paint' || seen.decision.wrongPlace?.wanted !== 'paint')
      return `the wrong-place walk lost the act to do at the studio: ${JSON.stringify(seen.decision)}`
    if (/the answer could not be used|not one of the actions|You can do:/i.test(String(seen.decision.say ?? '')))
      return `the visible sentence kept internal refusal words: ${seen.decision.say}`
    const bad = JSON.stringify({
      consider: 'the desk is here',
      notice: 'paper',
      interest: 'nothing',
      action: { name: 'teleport', params: {} },
      doing: 'going nowhere',
      because: 'I want to go',
      narration: 'I want to go.',
      think: 'there is no way to go',
      next_intention: '',
      intention: 'keep',
    })
    const refused = validate(bad, can, world)
    if (refused.decision) return 'a move that is not on offer was accepted'
    if (!/not one of the actions/.test(refused.why)) return `the reason is unclear: ${refused.why}`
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
    s.memory.log = [{ at: new Date().toISOString(), did: 'the water went flat before the rain came', liked: true }]
    s.memory.ongoing = 'keeping at the pond'
    saveSoul(s)
    const back = loadSoul()
    if (back.fresh) return 'the soul was read as fresh'
    if (!back.soul.memory.log.length) return 'the plain memory of what he did is gone'
    if (back.soul.memory.log[0].liked !== true) return 'what he liked about it is gone'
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
      interest: 'the pond',
      action: { name: 'walk', params: { to: 'the notice board' } },
      doing: 'leaving the easel',
      because: 'the old thing has gone cold',
      narration: 'I walk to the notice board.',
      think: 'it went cold two blocks ago',
      next_intention: 'look at the pond reeds',
      intention: 'change',
      task: { title: 'the pond reeds', step: 1, of: 2 },
    })
    const seen = validate(answer, can, world)
    if (!seen.decision) return `the change was refused: ${seen.why}`
    if (seen.decision.intention !== 'change') return 'the intention change was dropped'
    if (seen.decision.task?.title !== 'the pond reeds') return 'the new task is missing'
    return null
  })

  /* 11 — a silent model does not freeze the system */
  writeFileSync(modeFile, 'quiet')
  // a place with no work in it (the pond now has a real job, the rest by the
  // water, so the tree is the place with nothing to do there): the block is a
  // walk to a job, so it must not spend a call on a silent model
  const quiet = blank()
  quiet.place = 'tree'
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
    // A block asks the model once, even when the yard's first pick is a move,
    // so a silent model is no reason for him to stand still. What it must never
    // do is invent work that only the model could have chosen.
    if (quietOut.calls > 2) return `a walking block asked the silent model ${quietOut.calls} times`
    if (quietOut.decisions < 1) return 'he did not move at all with a silent model'
    for (const d of quiet.decisions ?? []) {
      // every act must carry the world's own answer, never a line only a model
      // could have written
      if (!d.result) return `"${d.action}" was taken with no answer from the world`
      if (!(d.secs > 0)) return `"${d.action}" took no time`
    }
    if (!quiet.plan?.startedAt) return 'no block was recorded at all'
    const rested = applyRest(quiet, new Date(), 'the model was quiet')
    if (!rested.lastTick) return 'his clock did not move after a silent run'
    if (rested.plan && rested.plan.outcome === 'running') return 'a block with nothing in it was left running'
    return null
  })

  /* 47 — one model call for a block, at the very most */
  writeFileSync(modeFile, 'normal')
  const oneCall = blank()
  oneCall.place = 'pond'
  oneCall.requests = [
    {
      id: 'you-47',
      at: new Date().toISOString(),
      text: 'can you do a lap around the yard',
      kind: 'change',
      answer: 'open',
      from: 'person',
    },
  ]
  const callOut = await runBlock({
    state: oneCall,
    soul: defaultSoul(),
    now: new Date(),
    madeDir: join(root, 'made'),
    blockSecs: 300,
    budgetMs: 40_000,
    checkpoint: () => {},
    log: () => {},
  })

  check(47, 'a block asks a model once at most, and a walking block asks once so he chooses', () => {
    // one decision per block. The only second ask allowed anywhere is decide()'s
    // single repair round when the first answer cannot be used at all.
    if (callOut.calls > 2) return `the block used ${callOut.calls} model calls`
    const model = (oneCall.events ?? []).filter((e) => e.kind === 'model')
    if (model.length > 2) return `the events show ${model.length} model calls in one block`
    if (callOut.decisions < 1) return 'the block with a waiting request took no act'
    if (quietOut.calls === 0) return 'a block of walking gave him no choice of his own'
    if (quietOut.calls > 2) return `a walking block used ${quietOut.calls} model calls`
    if (callOut.calls === 0) return 'a block with a person waiting made no call at all'
    // and the acts after the first cost nothing
    if (callOut.decisions > 1 && model.length > 2) return 'a later act asked the model again'
    return null
  })

  /* 48 — the ask is one plain question, or it is not an ask */
  check(48, 'the ask is one plain question, and nothing else is shown for it', () => {
    const a = blank()
    a.place = 'journal'
    const world = { state: a, soul: defaultSoul() }
    const { can } = offersOf(world)
    const offer = can.find((o) => o.name === 'ask')
    if (!offer) return 'the ask is not on offer at all'
    if (/ask the person one thing/i.test(offer.label)) return 'the offer label is still the instruction to ask'

    const make = (question: string, doing = 'asking the person one thing') =>
      JSON.stringify({
        consider: 'the water will not stay where I put it',
        notice: 'the pond edge',
        interest: 'how he would keep the water',
        action: { name: 'ask', params: { words: 'a longer pond edge', kind: 'change', question } },
        doing,
        because: 'I cannot settle it alone',
        narration: 'I write to him about the pond edge.',
        think: 'the edge is where the water leaves',
        next_intention: 'the pond edge',
        intention: 'keep',
      })

    const bad = [
      'I want to know about the pond',
      'What would you do about the pond edge. And where would the reeds go?',
      'Can I have a stone for the pond edge?',
      'What would you do about the pond edge? Would you dig it deeper?',
    ]
    for (const q of bad) {
      const seen = validate(make(q), can, world)
      if (seen.decision) return `a question that is not one plain question was accepted: "${q}"`
      if (!/^the ask needs/.test(seen.why)) return `the reason does not say the ask is wrong: ${seen.why}`
    }
    const good = validate(make('Where would you put the reeds if the pond edge moved?'), can, world)
    if (!good.decision) return `one plain question was refused: ${good.why}`
    if (good.decision.params.question !== 'Where would you put the reeds if the pond edge moved?')
      return `the question was rewritten: "${good.decision.params.question}"`
    if (/ask the person one thing/i.test(good.decision.doing)) return 'the strip would still show the instruction to ask'
    if (!/writing one question/i.test(good.decision.doing)) return `the strip says "${good.decision.doing}" for the ask`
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

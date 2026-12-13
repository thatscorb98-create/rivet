import type { BlockAct, CreatureState, Plan, Thought } from '../../shared/types'
import { REPAIRS } from '../../shared/house'
import { spotOf, type Made } from '../../shared/zoo'
import { localDateKey, localHour } from './apply'
import type { RichPlan } from './brief'

/**
 * One rich answer, put into his state.
 *
 * Nothing here asks a model for anything, and nothing here can make him sleep:
 * he is always in the middle of something. The houses are finished, the work
 * list is gone, and the only things that change are the block he is in, the
 * words in his head and the thing he made.
 */

const round3 = (n: number): number => Math.round(n * 1000) / 1000
const clamp01 = (n: number): number => Math.max(0, Math.min(1, round3(n)))

type StateWithMade = CreatureState & { made?: Made[] }

export type Applied = {
  state: CreatureState
  made: Made
  /** the words of his page, when he made one */
  page: { title: string; text: string } | null
}

export function applyRich(stateIn: CreatureState, rich: RichPlan, now: Date): Applied {
  const state = structuredClone(stateIn) as StateWithMade
  const at = now.toISOString()

  // time, in his own clock
  const dateKey = localDateKey(now)
  if (state.localDate && dateKey !== state.localDate) state.day += 1
  state.localDate = dateKey
  state.hour = localHour(now)

  // the block before this one is over. He never idles between them.
  if (state.plan) {
    state.plan.outcome = 'done'
    state.plan.note = state.plan.note || 'the five minutes ran out'
  }

  // no sleep, no chores, and a charge that never stops him
  state.sleeping = false
  state.resting = false
  state.energy = Math.max(0.2, round3(state.energy - 0.012))
  state.needs = {
    ...state.needs,
    rest: clamp01(state.needs.rest + 0.004),
    curiosity: clamp01(state.needs.curiosity - 0.012),
    making: clamp01(state.needs.making - 0.01),
    quiet: clamp01(state.needs.quiet + 0.006),
    company: clamp01(state.needs.company - 0.004),
  }
  const n = state.needs
  state.feelings = {
    fullness: clamp01(0.3 + 0.5 * state.energy + 0.2 * (1 - n.making)),
    energy: clamp01(state.energy),
    wonder: clamp01(0.15 + 0.8 * n.curiosity),
    joy: clamp01(0.2 + 0.7 * state.mood),
    calm: clamp01(0.55 * n.quiet + 0.45 * (1 - n.rest)),
  }

  // the five minutes, as an ordered walk round the yard
  const acts: BlockAct[] = rich.acts.map((a) => ({
    at: a.at,
    do: a.do,
    secs: a.secs,
    tool: a.tool,
    anim: a.anim,
    look: a.look,
  }))
  const total = acts.reduce((s, a) => s + a.secs, 0)
  const plan: Plan = {
    goal: rich.title,
    steps: acts.map((a) => a.do),
    step: 0,
    move: acts[0].at,
    startedAt: at,
    endsAt: new Date(now.getTime() + total * 1000).toISOString(),
    outcome: 'running',
    after: '',
    note: '',
    acts,
    task: rich.task,
  }
  state.plan = plan

  // the board: one short line he pins, and the person can mark it read
  if (rich.board) {
    const board = state.board ?? []
    const last = board[board.length - 1]
    // one line, once: he does not pin the same words two blocks running
    if (!last || last.text.toLowerCase() !== rich.board.toLowerCase()) {
      state.board = [...board, { at, text: rich.board, read: false }].slice(-40)
    }
  }

  // a request, unless he is asking again for the same thing or for a thing
  // the person said no to in the last week
  if (rich.request) {
    const word = rich.request.text.toLowerCase()
    const same = (state.requests ?? []).filter((r) => r.text.toLowerCase() === word)
    const open = same.find((r) => (r.answer ?? 'open') === 'open')
    const refused = same.find((r) => r.answer === 'no' && now.getTime() - Date.parse(r.at) < 7 * 86_400_000)
    if (!open && !refused) {
      state.requests = [
        ...(state.requests ?? []),
        { id: `r-${now.getTime()}`, at, text: rich.request.text, kind: rich.request.kind, dire: rich.request.dire, answer: 'open', from: 'him' },
      ].slice(-40)
    }
  }

  // where he starts, so the page puts him there at once
  const first = spotOf(acts[0].at)
  state.place = first.key
  state.spot = { x: first.x, z: first.z }
  state.facing = first.face
  state.indoors = false
  state.activity = acts[0].do
  state.lastAction = first.key

  // the words
  state.thought = rich.think || rich.say || rich.title
  state.thoughtAt = at
  const thought: Thought = { at, day: state.day, kind: 'thought', text: state.thought }
  state.thoughts = [...(state.thoughts ?? []), thought].slice(-12)

  // the thing he made
  const id = `${rich.make.kind}-${now.getTime()}`
  const made: Made = {
    id,
    at,
    kind: rich.make.kind,
    title: rich.make.title,
    ...(rich.make.kind === 'painting' ? { drawing: rich.make.drawing } : { text: rich.make.text }),
  }
  state.made = [...(state.made ?? []), made].slice(-40)
  if (rich.make.kind === 'painting') state.picture = id

  const verb = rich.make.kind === 'painting' ? 'painted' : rich.make.kind === 'page' ? 'put up a page' : 'wrote'
  state.finished = [
    ...(state.finished ?? []),
    { at, text: `${verb} "${rich.make.title}"` },
  ].slice(-24)
  state.lastResult = `${verb} "${rich.make.title}"`
  state.journal = [
    ...(state.journal ?? []),
    { at, day: state.day, block: rich.title, text: rich.think || rich.say || rich.title },
  ].slice(-24)
  state.memory = [
    ...state.memory,
    { at, kind: 'act' as const, text: `started a block: "${rich.title}", first ${acts[0].do}` },
    { at, kind: 'act' as const, text: `${verb} "${rich.make.title}"` },
  ].slice(-12)

  // what he last did at a place, so a tap can say something real
  state.places = {
    ...(state.places ?? {}),
    [first.key]: {
      lastAt: at,
      lastText: acts[0].do,
      count: ((state.places ?? {})[first.key]?.count ?? 0) + 1,
    },
  }

  // the house is finished and stays finished. No repairs, no build, no project.
  state.house = {
    repairs: REPAIRS.map((repair) => {
      const had = state.house?.repairs?.find((r) => r.key === repair.key)
      return { key: repair.key, fixed: true, at: had?.at ?? at }
    }),
  }
  state.project = null
  state.ticks = (state.ticks ?? 0) + 1
  state.lastTick = at
  state.wearing = state.wearing ?? 'scarf'

  return {
    state: state as CreatureState,
    made,
    page: rich.make.kind === 'page' ? { title: rich.make.title, text: rich.make.text } : null,
  }
}

/** A tick that got no usable answer still moves his clock, and says so plainly. */
export function applyRest(stateIn: CreatureState, now: Date, why: string): CreatureState {
  const state = structuredClone(stateIn) as StateWithMade
  const at = now.toISOString()
  const dateKey = localDateKey(now)
  if (state.localDate && dateKey !== state.localDate) state.day += 1
  state.localDate = dateKey
  state.hour = localHour(now)
  state.sleeping = false
  state.energy = Math.max(0.2, round3(state.energy - 0.006))
  state.ticks = (state.ticks ?? 0) + 1
  state.lastTick = at
  state.lastResult = `nothing new: ${why}`
  if (state.plan) state.plan.outcome = 'running'
  return state as CreatureState
}

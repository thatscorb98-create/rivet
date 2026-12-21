import type { CreatureState } from '../../shared/types'
import { placeLabelOf } from '../../shared/places'
import { localDateKey, localHour } from './apply'
import { carryMoodForNewDay } from '../../shared/day-carry'

/**
 * What a worker that got nothing does.
 *
 * The old `applyRich` lived here: it put one whole 300-second answer into the
 * state. That is the thing this change removes, so what is left is the honest
 * fallback. A run with no usable decision still moves his clock, still says so
 * in his file, and never marks a block as running when it is not.
 */

/**
 * How long a quiet stand lasts when nothing fresh is left anywhere.
 *
 * A block that cannot take a real or still act stands quietly for its whole
 * length instead of writing a new decision every forty-five seconds.
 */
export const quietWaitSecs = (blockSecs: number): number => Math.max(60, blockSecs)

export function applyRest(stateIn: CreatureState, now: Date, why: string): CreatureState {
  const state = structuredClone(stateIn)
  const at = now.toISOString()
  const key = localDateKey(now)
  if (state.localDate && key !== state.localDate) {
    const prevDay = state.localDate
    state.day += 1
    carryMoodForNewDay(state, prevDay, key)
  }
  state.localDate = key
  state.hour = localHour(now)
  state.sleeping = false
  state.energy = Math.max(0.15, Math.round((state.energy - 0.004) * 1000) / 1000)
  state.ticks = (state.ticks ?? 0) + 1
  state.lastTick = at
  state.lastResult = `nothing new: ${why}`
  state.activity = `resting quietly at ${placeLabelOf(state, state.place)}`
  state.activityAt = at
  state.worker = null
  // nothing happened, so the block says so and stops counting down
  if (state.plan) {
    state.plan.outcome = 'partly'
    state.plan.endsAt = state.plan.startedAt
    state.plan.note = `no decision: ${why}`
    state.plan.partial = true
  }
  state.events = [...(state.events ?? []), { at, kind: 'error' as const, text: `no decision this run: ${why}` }].slice(-40)
  return state
}

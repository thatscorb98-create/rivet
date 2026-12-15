import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import type { Chosen } from './decide'
import type { Offer } from './manifest'
import { factsOf } from './manifest'
import { spotOf } from '../../shared/zoo'
import { seenFrom } from '../../shared/yard'
import { currentInterests, interestKey, placeForInterest, sameThingName } from '../../shared/interests'

/**
 * A current interest can pull one real act toward it.
 *
 * This only acts when the action he already chose can carry the pull: a walk
 * can go to the place, a look or a wonder can name the near thing, and a
 * painting can take the thing as its subject. It never runs in a fixed routine
 * and never on every act: after one pull the next few acts are his own.
 */
export type PullKind = 'walk' | 'look' | 'wonder' | 'paint'

export type InterestPull = {
  interest: string
  pull: PullKind
  chosen: Chosen
}

export function pullRecordOf(chosen: Pick<Chosen, 'pull' | 'pulledInterest'>): { interest: string; pull: PullKind } | null {
  if (!chosen.pull || !chosen.pulledInterest) return null
  const pull = chosen.pull as PullKind
  if (!['walk', 'look', 'wonder', 'paint'].includes(pull)) return null
  return { interest: chosen.pulledInterest, pull }
}

export function pullWithInterest(args: {
  state: CreatureState
  soul: Soul
  chosen: Chosen
  can: Offer[]
}): InterestPull | null {
  const { state, soul, chosen, can } = args
  const list = currentInterests(soul)
  if (!list.length) return null
  const host = state as unknown as { trace?: { pull?: string }[] }
  // Not every action: no second pull in the shadow of the last one.
  if ((host.trace ?? []).slice(-4).some((t) => t && t.pull)) return null

  const offset = (state.decisions ?? []).length % list.length
  const ordered = [...list.slice(offset), ...list.slice(0, offset)]

  for (const interest of ordered) {
    const thing = interest.thing
    if (!thing) continue
    if (chosen.action === 'walk') {
      const place = placeForInterest(thing)
      if (!place) continue
      if (String(state.place ?? '') === place.key) continue
      // the yard's walk offer is the action he chose; the real place itself is
      // always walkable, whether the narrowed offer list named it or not
      if (!can.some((o) => o.name === 'walk')) continue
      return {
        interest: thing,
        pull: 'walk',
        chosen: {
          ...chosen,
          params: { ...(chosen.params ?? {}), to: place.key },
          doing: `walking to ${place.name}`,
          pulledInterest: thing,
          pull: 'walk',
        },
      }
    }
    if (chosen.action === 'look') {
      const near = factsOf({ state, soul }).things
      const match = near.find((t) => sameThingName(t.name, thing))
      if (!match) continue
      if (interestKey(String(chosen.params?.at ?? '')) === interestKey(match.name)) continue
      return {
        interest: thing,
        pull: 'look',
        chosen: {
          ...chosen,
          params: { ...(chosen.params ?? {}), at: match.name },
          doing: `looking at ${match.name}`,
          pulledInterest: thing,
          pull: 'look',
        },
      }
    }
    if (chosen.action === 'wonder') {
      const spot = spotOf(String(state.place ?? ''))
      const near = seenFrom(spot.x, spot.z, 16).filter((t) => t.kind !== 'light')
      const match = near.find((t) => sameThingName(t.name, thing))
      if (!match) continue
      if (interestKey(String(chosen.params?.what ?? '')) === interestKey(match.name)) continue
      return {
        interest: thing,
        pull: 'wonder',
        chosen: {
          ...chosen,
          params: { ...(chosen.params ?? {}), what: match.name },
          doing: `wondering about ${match.name}`,
          pulledInterest: thing,
          pull: 'wonder',
        },
      }
    }
    if (chosen.action === 'paint') {
      if (thing.split(/\s+/).filter(Boolean).length > 8) continue
      if (interestKey(String(chosen.params?.subject ?? '')) === interestKey(thing)) continue
      const params = { ...(chosen.params ?? {}) }
      delete params.paintSource
      delete params.title
      params.subject = thing
      return {
        interest: thing,
        pull: 'paint',
        chosen: {
          ...chosen,
          params,
          doing: `painting ${thing}`,
          pulledInterest: thing,
          pull: 'paint',
        },
      }
    }
  }
  return null
}

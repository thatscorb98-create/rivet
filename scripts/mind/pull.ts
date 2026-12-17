import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import type { Chosen } from './decide'
import type { Offer } from './manifest'
import { factsOf } from './manifest'
import { spotOf } from '../../shared/zoo'
import { seenFrom } from '../../shared/yard'
import { currentInterests, interestKey, placeForInterest, sameThingName } from '../../shared/interests'
import { carryQuestion, lookupCapReached, nextQuestion } from '../../shared/questions'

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

/** The pull toward a real question he keeps wondering about. */
export type QuestionPull = {
  question: string
  topic: string
  pull: 'walk' | 'lookup'
  fromWonder?: string
  fromTopic?: string
  chosen: Chosen
}

export function questionPullRecordOf(
  chosen: Pick<Chosen, 'pulledQuestion' | 'questionTopic' | 'questionPull' | 'fromWonder' | 'fromTopic'>,
): { question: string; topic: string; pull: 'walk' | 'lookup'; fromWonder?: string; fromTopic?: string } | null {
  if (!chosen.pulledQuestion || !chosen.questionTopic || !chosen.questionPull) return null
  if (chosen.questionPull !== 'walk' && chosen.questionPull !== 'lookup') return null
  return {
    question: chosen.pulledQuestion,
    topic: chosen.questionTopic,
    pull: chosen.questionPull,
    ...(chosen.fromWonder ? { fromWonder: chosen.fromWonder } : {}),
    ...(chosen.fromTopic ? { fromTopic: chosen.fromTopic } : {}),
  }
}

/**
 * A real question he carries pulls him to the internet cafe.
 *
 * It never replaces the person's line or an ask. At the cafe it becomes the
 * lookup at the computer, with the question kept; anywhere else it becomes a
 * walk to the internet cafe with the question carried until he sits down. It
 * is not every act: after one question pull the next few acts are his own, and
 * a question he has just looked up is left alone for two hours.
 */
export function pullWithQuestion(args: {
  state: CreatureState
  chosen: Chosen
  can: Offer[]
  now?: Date
}): QuestionPull | null {
  const { state, chosen, can } = args
  const now = args.now ?? new Date()
  // While three lookups already sit in the past hour, no question pull starts:
  // he does not walk to the cafe and does not sit down for a refused lookup.
  if (lookupCapReached(state, now)) return null
  if (chosen.action === 'obey' || chosen.action === 'ask') return null
  const host = state as unknown as {
    trace?: { question?: string; questionTopic?: string; questionPull?: string }[]
    questionCarry?: { at?: string } | null
  }
  const carryFresh = Boolean(host.questionCarry?.at) && now.getTime() - Date.parse(String(host.questionCarry?.at)) <= 2 * 60 * 60_000
  // Not every action: no second question pull in the shadow of the last one,
  // unless he is already carrying a question to the cafe.
  if (!carryFresh && (host.trace ?? []).slice(-4).some((t) => t && (t.questionPull || t.question || t.questionTopic))) return null
  const cand = nextQuestion(state, now)
  if (!cand) return null
  const here = String(state.place ?? '')
  const meta = {
    pulledQuestion: cand.question,
    questionTopic: cand.topic,
    questionQuery: cand.query,
    fromWonder: cand.fromWonder?.what ?? '',
    fromWonderAt: cand.fromWonder?.at ?? '',
    fromWonderId: cand.fromWonder?.id ?? '',
    fromTopic: cand.fromTopic ?? '',
  }
  if (here === 'netcafe') {
    if (!can.some((o) => o.name === 'lookup')) return null
    const params: Record<string, string> = {
      query: cand.query,
      question: cand.question,
      topic: cand.topic,
    }
    if (meta.fromWonder) {
      params.fromWonder = meta.fromWonder
      if (meta.fromWonderAt) params.fromWonderAt = meta.fromWonderAt
      if (meta.fromWonderId) params.fromWonderId = meta.fromWonderId
    }
    if (meta.fromTopic) params.fromTopic = meta.fromTopic
    return {
      question: cand.question,
      topic: cand.topic,
      pull: 'lookup',
      ...(meta.fromWonder ? { fromWonder: meta.fromWonder } : {}),
      ...(meta.fromTopic ? { fromTopic: meta.fromTopic } : {}),
      chosen: {
        ...chosen,
        action: 'lookup',
        params,
        doing: `looking up ${cand.topic} at the computer`,
        because: `I kept wondering: ${cand.question}`,
        say: `looking up ${cand.question}`,
        think: '',
        next: '',
        interest: `looking up ${cand.question}`,
        task: null,
        ...meta,
        questionPull: 'lookup',
      },
    }
  }
  carryQuestion(state, { ...cand, at: now.toISOString() })
  return {
    question: cand.question,
    topic: cand.topic,
    pull: 'walk',
    ...(meta.fromWonder ? { fromWonder: meta.fromWonder } : {}),
    ...(meta.fromTopic ? { fromTopic: meta.fromTopic } : {}),
    chosen: {
      ...chosen,
      action: 'walk',
      params: { to: 'netcafe' },
      doing: `walking to the internet cafe to look up ${cand.topic}`,
      because: `I kept wondering: ${cand.question}`,
      say: `walking to the internet cafe to look up ${cand.question}`,
      think: '',
      next: '',
      interest: `looking up ${cand.question}`,
      task: null,
      ...meta,
      questionPull: 'walk',
    },
  }
}

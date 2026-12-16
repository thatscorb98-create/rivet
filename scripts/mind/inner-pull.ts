import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import type { Chosen } from './decide'
import type { Offer } from './manifest'
import { placeNamed, YARD_PLACES } from './manifest'
import {
  activeAspirations,
  aliveInsights,
  cleanInnerWords,
  openDreams,
  placeKeyInText,
  type Dream,
} from '../../shared/inner-life'
import { ensureInnerLife } from './inner-sync'

/**
 * Inner life changing what he does.
 *
 * A dream can start a walk to its real place or start a painting of its real
 * subject. An aspiration can steer him toward the place it names. An insight
 * can change the thought he carries through an act. Each link is recorded on
 * the act's changes and trace line; none of them runs on every act.
 */

export type InnerRecord = {
  insight?: string
  thought?: string
  dream?: string
  pull?: string
  aspiration?: string
}

export function innerRecordOf(chosen: Pick<Chosen, 'insightThought' | 'think' | 'pulledDream' | 'dreamPull' | 'steeredAspiration' | 'aspirationPull'>): InnerRecord | null {
  const out: InnerRecord = {}
  if (chosen.insightThought) {
    out.insight = chosen.insightThought
    out.thought = chosen.think || chosen.insightThought
  }
  if (chosen.pulledDream && chosen.dreamPull) {
    out.dream = chosen.pulledDream
    out.pull = chosen.dreamPull
  }
  if (chosen.steeredAspiration && chosen.aspirationPull) {
    out.aspiration = chosen.steeredAspiration
    if (!out.pull) out.pull = chosen.aspirationPull
  }
  return Object.keys(out).length ? out : null
}

export type DreamPull = {
  dream: string
  pull: 'walk' | 'paint'
  chosen: Chosen
}

// placeNamed keeps a few old words for the art studio that are not yard keys
const PLACE_ALIASES: Record<string, string> = { easel: 'studio', canvas: 'studio', crayon: 'studio' }

function placeFromText(text: string) {
  const raw = placeKeyInText(text) || placeNamed(text)
  const key = raw && PLACE_ALIASES[raw] ? PLACE_ALIASES[raw] : raw
  return key ? YARD_PLACES.find((p) => p.key === key) ?? null : null
}

function placeTarget(dream: Dream, state: CreatureState): { key: string; name: string } | null {
  for (const text of [dream.words, dream.source.words]) {
    const place = placeFromText(text)
    if (!place || place.key === String(state.place ?? '')) continue
    return { key: place.key, name: place.name }
  }
  return null
}

function paintSubjectOf(dream: Pick<Dream, 'words' | 'source'>): string {
  for (const raw of [dream.source.words, dream.words]) {
    const words = cleanInnerWords(raw, 80)
    if (!words) continue
    if (words.split(/\s+/).length > 8) continue
    return words
  }
  return ''
}

const START_WALK_ACTS = new Set(['ponder', 'stand', 'look', 'wonder', 'sit', 'sky', 'roost'])

export function pullWithDream(args: { state: CreatureState; soul: Soul; chosen: Chosen; can: Offer[] }): DreamPull | null {
  const { state, soul, chosen, can } = args
  const inner = ensureInnerLife(soul)
  const dreams = openDreams(inner)
  if (!dreams.length) return null
  const host = state as unknown as { trace?: { pull?: string; dream?: string; aspiration?: string }[] }
  // not every act: no second pull in the shadow of the last one
  if ((host.trace ?? []).slice(-4).some((t) => t && (t.pull || t.dream || t.aspiration))) return null
  if (['ask', 'obey', 'lap'].includes(chosen.action)) return null

  const offset = (state.decisions ?? []).length % dreams.length
  const ordered = [...dreams.slice(offset), ...dreams.slice(0, offset)]

  for (const dream of ordered) {
    const place = placeTarget(dream, state)
    if (place && can.some((o) => o.name === 'walk')) {
      if (chosen.action === 'walk') {
        if (String(chosen.params?.to ?? '') === place.key) continue
        return {
          dream: dream.words,
          pull: 'walk',
          chosen: {
            ...chosen,
            params: { ...(chosen.params ?? {}), to: place.key },
            doing: `walking to ${place.name}`,
            pulledDream: dream.words,
            dreamPull: 'walk',
          },
        }
      }
      if (START_WALK_ACTS.has(chosen.action)) {
        return {
          dream: dream.words,
          pull: 'walk',
          chosen: {
            ...chosen,
            action: 'walk',
            params: { to: place.key },
            doing: `walking to ${place.name}`,
            because: `I want to see ${place.name}`,
            say: '',
            pulledDream: dream.words,
            dreamPull: 'walk',
          },
        }
      }
    }
    if (chosen.action === 'paint') {
      const subject = paintSubjectOf(dream)
      if (!subject) continue
      if (String(chosen.params?.subject ?? '').toLowerCase() === subject.toLowerCase()) continue
      const params = { ...(chosen.params ?? {}) }
      delete params.paintSource
      delete params.title
      params.subject = subject
      return {
        dream: dream.words,
        pull: 'paint',
        chosen: {
          ...chosen,
          params,
          doing: `painting ${subject}`,
          pulledDream: dream.words,
          dreamPull: 'paint',
        },
      }
    }
  }
  return null
}

export type AspirationSteer = {
  aspiration: string
  pull: 'walk' | 'paint'
  chosen: Chosen
}

export function steerWithAspiration(args: { state: CreatureState; soul: Soul; chosen: Chosen; can: Offer[] }): AspirationSteer | null {
  const { state, soul, chosen, can } = args
  const inner = ensureInnerLife(soul)
  const list = activeAspirations(inner)
  if (!list.length) return null
  const host = state as unknown as { trace?: { pull?: string; dream?: string; aspiration?: string }[] }
  if ((host.trace ?? []).slice(-6).some((t) => t && (t.pull || t.dream || t.aspiration))) return null
  if (['ask', 'obey', 'lap'].includes(chosen.action)) return null

  const offset = (state.decisions ?? []).length % list.length
  const ordered = [...list.slice(offset), ...list.slice(0, offset)]
  for (const aspiration of ordered) {
    const place = placeFromText(aspiration.words)
    if (place && place.key !== String(state.place ?? '') && can.some((o) => o.name === 'walk')) {
      if (chosen.action === 'walk') {
        if (String(chosen.params?.to ?? '') === place.key) continue
        return {
          aspiration: aspiration.words,
          pull: 'walk',
          chosen: {
            ...chosen,
            params: { ...(chosen.params ?? {}), to: place.key },
            doing: `walking to ${place.name}`,
            steeredAspiration: aspiration.words,
            aspirationPull: 'walk',
          },
        }
      }
      if (START_WALK_ACTS.has(chosen.action)) {
        return {
          aspiration: aspiration.words,
          pull: 'walk',
          chosen: {
            ...chosen,
            action: 'walk',
            params: { to: place.key },
            doing: `walking to ${place.name}`,
            because: 'this is what my day is for',
            say: '',
            steeredAspiration: aspiration.words,
            aspirationPull: 'walk',
          },
        }
      }
    }
    if (chosen.action === 'paint') {
      const subject = paintSubjectOf({ words: aspiration.words, source: { kind: 'want', words: aspiration.words } })
      if (!subject) continue
      if (String(chosen.params?.subject ?? '').toLowerCase() === subject.toLowerCase()) continue
      const params = { ...(chosen.params ?? {}) }
      delete params.paintSource
      delete params.title
      params.subject = subject
      return {
        aspiration: aspiration.words,
        pull: 'paint',
        chosen: {
          ...chosen,
          params,
          doing: `painting ${subject}`,
          steeredAspiration: aspiration.words,
          aspirationPull: 'paint',
        },
      }
    }
  }
  return null
}

/** One living insight can become the thought he carries through this act. */
export function applyInsightThought(args: { state: CreatureState; soul: Soul; chosen: Chosen }): { insight: string; chosen: Chosen } | null {
  const { state, soul, chosen } = args
  const inner = ensureInnerLife(soul)
  const list = aliveInsights(inner)
  if (!list.length) return null
  const host = state as unknown as { trace?: { insight?: string }[] }
  // not every act: an insight stays in the background after one long stretch
  if ((host.trace ?? []).slice(-24).some((t) => t && t.insight)) return null
  if (skipThought(chosen)) return null
  const offset = (state.decisions ?? []).length % list.length
  const picked = list[offset]
  if (!picked || !picked.words) return null
  if (cleanInnerWords(chosen.think, 240).toLowerCase() === picked.words.toLowerCase()) return null
  return {
    insight: picked.words,
    chosen: { ...chosen, think: picked.words, insightThought: picked.words },
  }
}

const skipThought = (chosen: Chosen): boolean => chosen.action === 'ask' || chosen.action === 'obey'

import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { logLine } from '../../shared/soul'
import {
  OBSESSION_DAYS,
  fadeObsessions,
  liveObsessions,
  pickBuild,
  startObsession,
  wishesOf,
  type WishLive,
} from '../../shared/mind'

/**
 * Wishes and obsessions, put into the world for real.
 *
 * A wish the person said yes to is built on the next run: a thing in the yard
 * with an action he can take. A wish he can already reach is not gated. An
 * interest he has been carrying for days becomes an obsession with a date on it,
 * and when that date passes it fades on its own.
 */

/** One new wish, from something he asked for on his page. */
export function newWish(state: CreatureState, text: string, why: string, now: Date, askId: string): WishLive {
  const wish: WishLive = {
    id: `w-${now.getTime()}`,
    at: now.toISOString(),
    day: state.day,
    text: text.replace(/\s+/g, ' ').trim().slice(0, 120),
    why: why.replace(/\s+/g, ' ').trim().slice(0, 90),
    done: false,
    status: 'wished',
    ask: askId,
  }
  state.wishes = [...wishesOf(state), wish].slice(-20)
  return wish
}

/**
 * Build what the person approved. Returns one line per thing built, for the log
 * and for his own file. Nothing is built that was not asked for and approved.
 */
export function buildWishes(state: CreatureState, soul: Soul, now: Date): string[] {
  const built: string[] = []
  const asks = state.requests ?? []
  const list = wishesOf(state)

  for (const wish of list) {
    // approved: the person said yes to the request this wish came from
    if (!wish.status || wish.status === 'wished') {
      const ask = asks.find((a) => a.id === wish.ask)
      if (ask?.answer === 'yes') {
        wish.status = 'approved'
      } else if (ask?.answer === 'no') {
        wish.status = undefined
        wish.done = true
        wish.doneAt = now.toISOString()
        wish.doneDay = state.day
        built.push(`The person said no to "${wish.text}", so it is not built.`)
      }
    }
  }

  for (const wish of list) {
    if (wish.status !== 'approved') continue
    const spec = pickBuild(wish.text)
    wish.status = 'built'
    wish.build = spec.key
    wish.place = spec.place
    wish.action = 'use'
    wish.builtAt = now.toISOString()
    wish.done = false
    wish.uses = 0
    state.finished = [
      ...(state.finished ?? []),
      { at: now.toISOString(), text: `built ${spec.name}, at ${spec.place} in the yard` },
    ].slice(-24)
    logLine(soul, `built ${spec.name} for wish "${wish.text}"`)
    built.push(`You built ${spec.name}. It stands at ${spec.place}, and you can use it whenever you are there.`)
  }

  state.wishes = list.slice(-20)
  return built
}

/**
 * A question, not a recipe. A model sometimes writes its next steps into a
 * question, and those words are not something to be on for days.
 */
export function isQuestion(text: string): boolean {
  const t = text.trim()
  if (t.includes('?')) return true
  return /^(what|why|how|whether|if|does|do|is|are|can|could|when|where|who|which)\b/i.test(t)
}

/**
 * The long interest: fade what is done, take up what has been on his mind long
 * enough. An interest becomes an obsession when it is warm and he already has a
 * question in his own words for it.
 */
export function upkeepObsessions(state: CreatureState, soul: Soul, now: Date): string[] {
  const lines: string[] = []
  for (const gone of fadeObsessions(state, now)) {
    lines.push(`The thing you were on for days has faded: "${gone.what}".`)
    logLine(soul, `let go of "${gone.what}"`)
  }
  const live = liveObsessions(state, now)
  if (!live.length) {
    const warm = [...soul.interests].sort((a, b) => b.heat - a.heat).find((i) => isQuestion(i.q))
    if (warm && warm.heat >= 0.7) {
      const made = startObsession(state, warm.q, 'it has been on your mind for days', now)
      if (made) {
        lines.push(`You are taken with something for the next ${OBSESSION_DAYS} days: "${made.what}".`)
        logLine(soul, `took up "${made.what}" for days`)
      }
    }
  }
  return lines
}

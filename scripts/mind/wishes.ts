import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { logLine } from '../../shared/soul'
import {
  OBSESSION_DAYS,
  buildOf,
  builtOf,
  fadeObsessions,
  growPot,
  isQuestion,
  liveObsessions,
  obsessionsOf,
  pickBuild,
  setObsessions,
  startObsession,
  wishesOf,
  type WishLive,
} from '../../shared/mind'
import { prunePlaces } from './tidy'

/**
 * Wishes and obsessions, put into the world for real.
 *
 * A wish the person said yes to is built on the next run: a thing in the yard
 * with an action he can take. A wish he can already reach is not gated. An
 * interest he has been carrying for days becomes an obsession with a date on it,
 * and when that date passes it fades on its own.
 */

/** The words of a request or a wish, for telling one from another. */
const wordsOf = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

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
 * What the person approved, built. Returns one line per thing built, for the log
 * and for his own file. Nothing is built that was not asked for and approved.
 *
 * A request he made on his page that the person answered yes is a wish, whether
 * or not he ever wrote it down as one: asking is the wish. The same words asked
 * twice are one thing, not two.
 */
export function buildWishes(state: CreatureState, soul: Soul, now: Date): string[] {
  const built: string[] = []
  const asks = state.requests ?? []

  // the run starts with a tidy file: a place key from the old house is not a
  // place he can walk to any more, so it is dropped here
  for (const gone of prunePlaces(state)) logLine(soul, `dropped a place nothing reads: ${gone}`)

  // 1. the answer reaches the wish that came from that request
  for (const wish of wishesOf(state)) {
    if (wish.status && wish.status !== 'wished') continue
    const ask = asks.find((a) => a.id === wish.ask)
    if (ask?.answer === 'yes') wish.status = 'approved'
    else if (ask?.answer === 'no') {
      wish.status = undefined
      wish.done = true
      wish.doneAt = now.toISOString()
      wish.doneDay = state.day
      built.push(`The person said no to "${wish.text}", so it is not built.`)
    }
  }

  // 2. an approved request with no wish is a wish: saying yes is the approval
  for (const ask of asks) {
    if (ask.answer !== 'yes') continue
    const key = wordsOf(ask.text)
    if (!key) continue
    const known = wishesOf(state).some((w) => wordsOf(w.text) === key)
    if (known) continue
    const wish = newWish(state, ask.text, 'you asked the person for it', new Date(ask.at), ask.id)
    wish.status = 'approved'
  }

  // 3. the same words asked again are answered the way the first one was
  for (const ask of asks) {
    if ((ask.answer ?? 'open') !== 'open') continue
    const key = wordsOf(ask.text)
    const twin = asks.find(
      (a) => a.id !== ask.id && Boolean(a.answer) && a.answer !== 'open' && wordsOf(a.text) === key,
    )
    if (twin?.answer) {
      ask.answer = twin.answer
      ask.note = 'the same thing, already answered'
    }
  }

  // 4. build it, once per set of words
  const seen = new Set<string>()
  for (const wish of wishesOf(state)) {
    if (wish.status !== 'approved') continue
    const key = wordsOf(wish.text)
    if (seen.has(key)) {
      wish.status = 'built'
      wish.done = true
      wish.note = 'the same thing, already built'
      continue
    }
    seen.add(key)
    const spec = pickBuild(wish.text)
    wish.status = 'built'
    wish.build = spec.key
    wish.place = spec.place
    wish.action = 'use'
    wish.builtAt = now.toISOString()
    wish.done = false
    wish.uses = 0
    // a pot starts empty: he plants the seed himself, and the growth is his
    if (spec.key === 'pot') wish.pot = undefined
    state.finished = [
      ...(state.finished ?? []),
      { at: now.toISOString(), text: `built ${spec.name}, at ${spec.place} in the yard` },
    ].slice(-24)
    logLine(soul, `built ${spec.name} for wish "${wish.text}"`)
    built.push(`You built ${spec.name}. It stands at ${spec.place}, and you can use it whenever you are there.`)
  }

  state.wishes = wishesOf(state).slice(-20)
  return built
}

/** A question he put to the person waits this long before he lets it go. */
const ASK_OPEN_MINS = 6 * 60
/** how many of his questions the page keeps, the open one included */
const KEEP_ASKS = 12

/**
 * His questions, brought up to date.
 *
 * An answered question closes so it stops taking room in the list, and a
 * question no one answered is let go after six hours: he asked it once and he
 * does not beg. The open one is always kept, and the newest closed ones stay for
 * the page, so there is always room for the next thing he asks.
 */
export function closeAsks(state: CreatureState, soul: Soul, now: Date): string[] {
  const lines: string[] = []
  const asks = state.requests ?? []
  for (const ask of asks) {
    const answer = ask.answer ?? 'open'
    const age = now.getTime() - Date.parse(ask.at)
    if (!Number.isFinite(age)) continue
    if (answer === 'open' && age > ASK_OPEN_MINS * 60_000) {
      ask.answer = 'expired'
      ask.note = ask.note || 'no answer came'
      lines.push(`You asked him "${ask.question ?? ask.text}" and no answer came. Let it go.`)
      logLine(soul, `let go of a question no one answered: "${ask.text}"`)
    } else if (answer !== 'open' && answer !== 'expired' && age > 12 * 3_600_000) {
      ask.answer = 'closed'
    }
  }
  const open = asks.filter((a) => (a.answer ?? 'open') === 'open')
  const done = asks.filter((a) => (a.answer ?? 'open') !== 'open')
  const kept = done.slice(-Math.max(0, KEEP_ASKS - open.length))
  state.requests = [...kept, ...open].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  return lines
}

/** The pots, brought up to today. Growth is the world time that really passed. */
export function growPots(state: CreatureState, soul: Soul, now: Date): string[] {
  const lines: string[] = []
  for (const wish of builtOf(state)) {
    if (buildOf(wish.build)?.key !== 'pot' || !wish.pot) continue
    const wasDead = wish.pot.dead
    growPot(wish.pot, now)
    if (wish.pot.dead && !wasDead) {
      lines.push(`The thing you planted in the pot went dry for too long, and it has died. You can plant again.`)
      logLine(soul, `the pot died: "${wish.pot.seed}"`)
    }
  }
  return lines
}

/**
 * The long interest: fade what is done, take up what has been on his mind long
 * enough. An interest becomes an obsession when it is warm and he already has a
 * question in his own words for it. A set of steps is not a question, and is let
 * go whatever its date says.
 */
export function upkeepObsessions(state: CreatureState, soul: Soul, now: Date): string[] {
  const lines: string[] = []

  const all = obsessionsOf(state)
  const steps = all.filter((o) => !isQuestion(o.what))
  if (steps.length) {
    setObsessions(state, all.filter((o) => isQuestion(o.what)))
    for (const gone of steps) {
      lines.push(`Let go of "${gone.what}": it was a set of steps, not a question.`)
      logLine(soul, `let go of a set of steps, not a question: "${gone.what}"`)
    }
  }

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

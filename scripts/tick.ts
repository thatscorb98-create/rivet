/**
 * The tick, or an answer.
 *
 *   tick  : read the inbox -> observe -> decide (one model call) -> act -> post -> mail -> save
 *   reply : the owner wrote something -> one model call -> save the answer
 *
 * Run:  npx tsx scripts/tick.ts --mode tick
 *       npx tsx scripts/tick.ts --mode reply --message "morning"
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { CreatureState, Decision } from '../shared/types'
import { onOffer, placeOf } from './mind/manifest'
import { askNvidia, BIG_MODEL } from './mind/model'
import { applyReply, applyTick, garmentWords, houseView, TZ } from './mind/apply'
import { drawPrompt, readDrawing } from './mind/draw'
import { postId, writePost } from './post'
import { fromOwner, mailReady, readInbox, sendMail } from './mail'
import {
  clean,
  cleanReply,
  lightWords,
  readDecision,
  replyPrompt,
  systemPrompt,
  whatISee,
  clockWords,
} from './mind/prompt'

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

const mode = arg('mode', process.env.MODE ?? 'tick')
const statePath = resolve(arg('state', process.env.STATE_PATH ?? 'state/creature.json'))
const now = new Date(process.env.NOW ? process.env.NOW : Date.now())

// the page can cut a block short and ask for a fresh five minutes
const resetArg = arg('reset', process.env.RESET ?? '')
const reset = Boolean(resetArg) && resetArg !== '0' && resetArg.toLowerCase() !== 'false'

/**
 * Only his goal for the day and his wishes, from a short answer. readDecision
 * wants a full move, and this answer carries none: nothing else is read here.
 */
function readDayPlan(text: string): { goal: string; wishes: { text: string; why: string }[] } | null {
  const body = text.replace(/```(?:json)?/gi, '')
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const raw = JSON.parse(body.slice(start, end + 1)) as Record<string, unknown>
    const goal = typeof raw.dayGoal === 'string' ? clean(raw.dayGoal, 6) : ''
    const wishes = Array.isArray(raw.wishes)
      ? raw.wishes
          .map((w) => (w && typeof w === 'object' ? (w as Record<string, unknown>) : null))
          .filter((w): w is Record<string, unknown> => Boolean(w))
          .map((w) => ({
            text: typeof w.text === 'string' ? clean(w.text, 12) : '',
            why: typeof w.why === 'string' ? clean(w.why, 6) : '',
          }))
          .filter((w) => w.text)
          .slice(0, 2)
      : []
    return goal ? { goal, wishes } : null
  } catch {
    return null
  }
}

const read = (): CreatureState => JSON.parse(readFileSync(statePath, 'utf8')) as CreatureState
const write = (state: CreatureState): void => {
  mkdirSync(dirname(statePath), { recursive: true })
  writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
}

/** Letters from the person go into his memory before he decides anything. */
async function readPost(state: CreatureState): Promise<number> {
  if (!mailReady()) return 0
  const letters = await readInbox()
  if (!letters.length) return 0

  const seen = new Set(state.mailSeen ?? [])
  let fresh = 0
  for (const letter of letters) {
    if (seen.has(letter.id)) continue
    seen.add(letter.id)
    if (!fromOwner(letter)) continue
    fresh++
    const at = letter.at || now.toISOString()
    state.memory = [
      ...state.memory,
      { at, kind: 'heard' as const, text: `the person wrote to him: ${letter.text.slice(0, 160)}` },
    ].slice(-12)
    state.letters = [
      ...(state.letters ?? []),
      { at, from: 'owner' as const, text: letter.text.slice(0, 400), reply: null },
    ].slice(-8)
  }
  state.mailSeen = [...seen].slice(-40)
  return fresh
}

async function tick(): Promise<void> {
  // a missing key is a setup problem, not a quiet mind: say so and change nothing
  if (!process.env.NVIDIA_API_KEY?.trim()) {
    console.log(
      '::error::NVIDIA_API_KEY is not set. Add it in Settings > Secrets and variables > Actions, named exactly NVIDIA_API_KEY. Nothing was written.',
    )
    process.exit(1)
  }

  const state = read()
  const letters = await readPost(state)
  if (letters) console.log(`inbox: ${letters} new letter(s) from the person`)

  const offers = onOffer({
    energy: state.energy,
    hour: state.hour,
    lastAction: state.lastAction,
    house: houseView(state),
  })
  console.log(
    `tick ${state.ticks + 1}: day ${state.day} ${clockWords(state.hour)} ${TZ}, charge ${state.energy}, wearing ${state.wearing}`,
  )
  if (state.plan) {
    console.log(`block: "${state.plan.goal}" (${state.plan.outcome}), ends ${state.plan.endsAt}`)
    if (state.plan.acts?.length) {
      console.log(`actions: ${state.plan.acts.map((a) => `${a.at} ${a.secs}s ${a.do}`).join(' | ')}`)
    }
  }
  if (reset) console.log('asked for a different five minutes: the block starts again')

  if (state.sleeping) {
    const outcome = applyTick(state, null, now)
    write(outcome.state)
    console.log(`asleep: ${outcome.result}. charge now ${outcome.state.energy}`)
    return
  }

  // the first tick of his own day gets the strong model: he sets the day and his wishes
  const firstOfDay = !state.dayGoal || state.dayGoal.day !== state.day
  const call = await askNvidia(
    systemPrompt(state, offers),
    whatISee(state, now.getTime()),
    firstOfDay ? 'big' : 'decision',
  )
  if (firstOfDay) {
    const asked = call.model && call.model === BIG_MODEL ? BIG_MODEL : `${BIG_MODEL} first, then ${call.model ?? 'no model'}`
    console.log(`first tick of the day: ${asked}`)
  }

  let decision: Decision | null = call.text ? readDecision(call.text, offers) : null

  if (call.text && !decision) {
    console.log(`::warning::the answer was not a decision the mind could read. Resting this tick.`)
  }

  // The first tick of his own day carries his goal and his wishes. A small
  // model often leaves them out of a long answer, so if they are missing he is
  // asked once more, plainly, for only those. Nothing is written for him.
  if (decision && firstOfDay && !decision.dayGoal) {
    const ask = `${whatISee(state, now.getTime())}\n\nYou have no goal for today. Answer with JSON only, and nothing else:\n{"dayGoal": "your goal for today, six words at most", "wishes": [{"text": "something you want to make or change, twelve words at most", "why": "why, in six words at most"}]}`
    const again = await askNvidia(systemPrompt(state, offers), ask, 'decision')
    const extra = again.text ? readDayPlan(again.text) : null
    if (extra) {
      console.log(`the day: asking again for his goal worked (${again.model ?? 'a model'})`)
      decision = {
        ...decision,
        dayGoal: extra.goal,
        wishes: decision.wishes?.length ? decision.wishes : extra.wishes,
      }
    } else {
      console.log(`::warning::no goal for the day came back (${again.error ?? 'no words'}). It stays unset.`)
    }
  }

  // The words are their own job. The planner says what the five minutes are;
  // the writer says the thought, the line out loud and the caption. A writer
  // that is slow or silent never holds up the block: the plan's own lines stand.
  if (decision) {
    const wordsIn = `WHAT YOU SEE NOW\n${whatISee(state, now.getTime())}\n\nThe block just started: "${
      decision.goal || decision.acts?.[0]?.do || 'five minutes'
    }".\n\nWrite the lines he would write about it. JSON only, nothing else:\n{"thought": {"kind": "thought" or "want" or "worry", "text": "under 16 words"}, "say": "under 22 words, plain, what he says out loud", "post": "a caption under 20 words for a picture of this place, or empty"}`
    const words = await askNvidia(
      `You write the short lines Rivet says for the block he is in. Rivet is a small robot alone on a small island. Low, dry, plain, short sentences, first person, his own opinions. Never cheerful on demand, never a helper. No emoji, no lists, no greeting.`,
      wordsIn,
      'prose',
    )
    let written = false
    if (words.text) {
      try {
        const raw = JSON.parse(words.text) as {
          thought?: { kind?: string; text?: string }
          say?: string
          post?: string
        }
        const target = decision as { thought?: Decision['thought']; say?: string; post?: string }
        const thoughtText = typeof raw.thought?.text === 'string' ? raw.thought.text.trim() : ''
        if (thoughtText) {
          const kind = raw.thought?.kind
          target.thought = {
            kind: kind === 'want' || kind === 'worry' ? kind : 'thought',
            text: thoughtText.slice(0, 140),
          }
          written = true
        }
        if (typeof raw.say === 'string' && raw.say.trim()) {
          target.say = raw.say.trim().slice(0, 160)
          written = true
        }
        if (typeof raw.post === 'string' && raw.post.trim()) {
          target.post = raw.post.trim().slice(0, 160)
          written = true
        }
        console.log(`words: ${words.model ?? 'a model'} (${words.ms} ms)${written ? '' : ' - nothing usable'}`)
      } catch {
        console.log('::warning::the writing answer was not JSON. The plan\'s own lines stand.')
      }
    } else {
      console.log(`::warning::no words came back (${words.error ?? 'nothing'}). The plan's own lines stand.`)
    }
  }

  const outcome = applyTick(state, decision, now, { reset })

  // his own feed: a picture he drew of where he is. Nothing is made up for him.
  let posted: string | null = null
  if (decision && decision.action === 'make_post') {
    const place = placeOf(outcome.state.place)
    const ask = drawPrompt(
      place.name,
      outcome.state.activity,
      outcome.state.day,
      lightWords(outcome.state.hour),
    )
    const drawn = await askNvidia(ask.system, ask.user, 'draw')
    const drawing = drawn.text ? readDrawing(drawn.text) : null
    const caption = decision.post?.trim() ?? ''
    if (drawing && caption) {
      const post = {
        id: postId(now),
        at: now.toISOString(),
        day: outcome.state.day,
        caption,
        place: outcome.state.place,
        drawing,
      }
      writePost(post)
      posted = caption
      outcome.state.memory.push({ at: now.toISOString(), kind: 'act', text: `posted a picture: ${caption}` })
    } else {
      outcome.state.lastResult = 'tried to make a picture. Nothing came out of it'
      outcome.state.memory.push({
        at: now.toISOString(),
        kind: 'quiet',
        text: 'the picture came out wrong, so nothing was posted',
      })
    }
    outcome.state.memory = outcome.state.memory.slice(-12)
  }

  // one short mail a day, and only when the day had something real in it
  const sentToday = (outcome.state.mail ?? []).some((m) => m.day === outcome.state.day)
  const somethingReal = Boolean(outcome.repairFixed || outcome.wishDone || outcome.projectDone || posted)
  let mailed = false
  // one line to the person, when the day has something in it. A worry in his
  // own posts may go as well: that is the one he would not say out loud.
  const worry =
    decision?.thought?.kind === 'worry' && decision.thought.text ? decision.thought.text : ''
  const letter = decision?.mail || (somethingReal ? worry : '')
  if (letter && !sentToday && mailReady()) {
    const subject = `rivet, day ${outcome.state.day}`
    const sent = await sendMail(subject, letter)
    if (sent.ok) {
      mailed = true
      outcome.state.mail = [
        ...(outcome.state.mail ?? []),
        { at: now.toISOString(), day: outcome.state.day, subject },
      ]
      outcome.state.memory.push({ at: now.toISOString(), kind: 'act', text: 'wrote to the person' })
      outcome.state.memory = outcome.state.memory.slice(-12)
    }
  }

  write(outcome.state)

  const repairs = outcome.state.house?.repairs ?? []
  if (repairs.length) {
    const done = repairs.filter((r) => r.fixed)
    console.log(`house: ${done.length} of ${repairs.length} repairs done`)
  }
  if (outcome.wishDone) console.log(`wish done: ${outcome.wishDone.id} ${outcome.wishDone.text}`)
  if (outcome.projectDone) console.log(`project: ${outcome.projectDone}`)
  if (outcome.state.project) {
    const p = outcome.state.project
    console.log(
      `big thing: ${p.name}, ${p.steps.filter((s) => s.done).length} of ${p.steps.length} ${p.unit}`,
    )
  }
  if (outcome.state.thoughts?.length) {
    const last = outcome.state.thoughts[outcome.state.thoughts.length - 1]
    console.log(`post (${last.kind}): ${last.text}`)
  }
  if (posted) console.log(`posted: ${posted}`)
  if (mailed) console.log(`mail: sent one line to the person`)

  if (decision) {
    console.log(
      `did: ${outcome.result}\nbecause: ${decision.because || '(none given)'}\nsaid: ${decision.say || '(nothing)'}${
        outcome.state.wearing !== state.wearing
          ? `\nwearing: ${garmentWords(outcome.state.wearing)}`
          : ''
      }`,
    )
    const plan = outcome.state.plan
    if (plan) {
      console.log(
        `block now: "${plan.goal}" (${plan.outcome})${plan.note ? ` - ${plan.note}` : ''}\nsteps: ${plan.steps
          .map((s, i) => `${i === plan.step ? '>' : ' '}${s}`)
          .join(' | ')}\nends: ${plan.endsAt}`,
      )
      if (plan.acts?.length) {
        console.log(
          `the five minutes: ${plan.acts
            .map((a) => `${a.at} ${a.secs}s "${a.do}"${a.tool ? ` (${a.tool})` : ''}`)
            .join('  then  ')}`,
        )
      }
    }
    const wishes = (outcome.state.wishes ?? []).filter((w) => !w.done)
    if (wishes.length) {
      console.log(`wishes open: ${wishes.map((w) => `${w.id} ${w.text}`).join(' | ')}`)
    }
  } else {
    console.log(`rested. ${call.error ? `(${call.error})` : ''} no line was made up.`)
  }
}

async function reply(): Promise<void> {
  const state = read()
  const message = (
    arg('message', process.env.MESSAGE ?? '') ||
    (process.env.MESSAGE_FILE ? readFileSync(process.env.MESSAGE_FILE, 'utf8') : '')
  ).trim()

  if (!message) {
    console.log('::warning::no message to answer. Nothing written.')
    return
  }

  const prompt = replyPrompt(state, message)
  const call = await askNvidia(prompt.system, prompt.user, 'reply')
  const answer = call.text ? cleanReply(call.text) : null
  const next = applyReply(state, message, answer, now)
  write(next)

  const outFile = arg('out', process.env.REPLY_OUT ?? '')
  if (outFile) {
    mkdirSync(dirname(resolve(outFile)), { recursive: true })
    writeFileSync(resolve(outFile), `${answer ?? ''}\n`, 'utf8')
  }

  console.log(answer ? `answered: ${answer}` : `no answer (${call.error ?? 'quiet'}). He rested.`)
}

if (mode === 'reply') {
  await reply()
} else {
  await tick()
}

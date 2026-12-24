import type { CreatureState } from '../../shared/types'
import { type Soul } from '../../shared/soul'
import { yardPlaceOf, factsOf, type Cannot, type Offer, type WorldView } from './manifest'
import { subjectHints } from '../../shared/painting'
import { currentInterests } from '../../shared/interests'
import { nextQuestion } from '../../shared/questions'
import { activeAspirations, aliveInsights, currentAnswer } from '../../shared/inner-life'
import { recentWonderQuestions } from '../../shared/wonders'
import { openWants } from '../../shared/wants'
import { openProjectOf, projectProgress } from '../../shared/projects'
import { buildOf, builtOf, limitRuleOf, liveObsessions, lowDayLine, lowDayOf, potLine } from '../../shared/mind'
import { readWork, workOf } from './work'
import { heldMoodOf } from '../../shared/mood'
import { cleanRecallLine } from '../../shared/say'
import { noticeOf } from './notice'
import type { ActionResult } from '../../shared/types'
import { moodPullOf, planPromptOf, type RetrievedMemory } from './dayplan'

/**
 * The observation.
 *
 * Before every decision he is told where he is and what just happened, in plain
 * words: the light, the place, the result of the last thing he did, what he
 * noticed, what he remembers, what he feels, what he can do now and what he
 * cannot. Everything in here comes from the state or the soul. Nothing is
 * guessed, and no id ever reaches the model.
 */

const clock = (hour: number): string => {
  const h = Math.floor(hour) % 24
  const m = Math.floor((hour % 1) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

const light = (hour: number): string => {
  if (hour < 5) return 'deep night, one bulb and the far light'
  if (hour < 7) return 'first grey light'
  if (hour < 11) return 'morning light, low and clean'
  if (hour < 15) return 'flat midday light'
  if (hour < 18) return 'afternoon light, going gold'
  if (hour < 21) return 'dusk, the sea going dark'
  return 'night, the lamp doing all the work'
}

const weather = (state: CreatureState): string => {
  const w = state.world?.weather
  // no record of the sky is not the same as a clear sky
  if (!w) return 'the weather is not recorded'
  if (w === 'rain') return 'rain is coming across the water'
  if (w === 'storm') return 'a storm, and the tin working'
  if (w === 'mist') return 'mist down to the rail'
  if (w === 'cloud') return 'flat cloud, no sun in it'
  return 'clear, the sea doing its one colour'
}

const secs = (n: number): string => `${Math.max(0, Math.round(n))} seconds`

export type Observation = { text: string; recall: string }

/** What he remembers, in plain lines: what he did, and if he liked it. */
export function recallOf(soul: Soul, state: CreatureState): string {
  const staleAct = /\b(?:moved a pot|moving the pot|carried to a new place|taking the pot|moved something to a new place|moving something to a new place)\b/i
  const log = soul.memory.log
    .slice(-5)
    .map((m) => ({ did: cleanRecallLine(m.did), liked: m.liked }))
    .filter((m) => m.did && !staleAct.test(m.did))
    .map((m) => `- ${m.did}${m.liked === true ? ' (liked it)' : m.liked === false ? ' (did not like it)' : ''}`)
  const person = (state.heard ?? []).slice(-2)
  const liked = (soul.memory.likes ?? [])
    .slice(-3)
    .map((l) => ({ act: cleanRecallLine(l.act), words: cleanRecallLine(l.words) }))
    .filter((l) => l.act || l.words)
    .map((l) => `- ${l.act}: ${l.words || 'liked it'}`)
  const dayMemories = state.memory
    .slice(-3)
    .map((m) => cleanRecallLine(m.text))
    .filter((m) => m && !staleAct.test(m))
  return [
    liked.length ? `What you liked, in your own words (your LIKE shelf):\n${liked.join('\n')}` : '',
    dayMemories.length ? `What you remember from your own day:\n${dayMemories.map((m) => `- ${m}`).join('\n')}` : '',
    log.length ? `What you did lately:\n${log.join('\n')}` : '',
    person.length ? `The person, since your last block: ${person.join(' | ')}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

export function observeOf(args: {
  view: WorldView
  can: Offer[]
  cannot: Cannot[]
  now: Date
  blockLeft: number
  last: ActionResult | null
  /** the few real memories the current mood pulled back for this block */
  recalled?: RetrievedMemory[]
}): Observation {
  const { view, can, cannot, now, blockLeft, last } = args
  const { state, soul } = view
  const place = yardPlaceOf(state.place)
  const f = factsOf(view)
  const intention = state.intention
  const needs = state.needs
  const feelings = state.feelings

  const failed = (state.decisions ?? []).filter((d) => !d.ok).slice(-2)
  const hints = subjectHints(state, soul, now)

  const lines = [
    `It is day ${state.day}, ${clock(state.hour)}. The light is ${light(state.hour)}. ${weather(state)}.`,
    `You are at ${place.name}. ${place.line.charAt(0).toUpperCase()}${place.line.slice(1)}.`,
    'You are Rivet, a small robot in a small computer world. This yard and its map are your world, and your thoughts and wonders are about it. Real-world facts belong at the internet cafe computer.',

    last
      ? last.success
        ? `The last thing you did: ${last.message}`
        : `The last thing you tried did not work: ${last.message}`
      : 'You have not done anything yet this block.',
    last?.observations?.length ? `What you can see because of it: ${last.observations.join(' ')}` : '',

    (() => {
      const found = (state.discoveries ?? [])
        .slice(-3)
        .map((d) => cleanRecallLine(d.text))
        .filter((t) => t && !/\bcarried to a new place\b|\b\d+\s+times now\b/i.test(t))
      return found.length ? `Things you have looked at closely: ${found.join(' ')}` : ''
    })(),

    intention
      ? `You are in the middle of something: "${intention.title}"${intention.doneWhen ? `, and it is finished when: ${intention.doneWhen}` : ''}, step ${intention.step} of ${intention.of}. You may keep it or drop it.`
      : 'You are not in the middle of anything. Choose what this is for.',

    // the thing he has been on for days: it colours a choice, it does not make it
    (() => {
      const live = liveObsessions(state, args.now)
      if (!live.length) return ''
      return live
        .map(
          (o) =>
            `For days now you have been on this: "${o.what}" (since ${o.at.slice(0, 10)}, it fades after ${o.until.slice(
              0,
              10,
            )}). It is yours to follow or leave.`,
        )
        .join(' ')
    })(),

    // the depth he chose, which is his and sticks
    `How deep you chose to think: ${limitRuleOf(state).word}. ${limitRuleOf(state).line}`,

    // a low day, from his own numbers, never paused for
    (() => {
      const low = lowDayOf(state)
      return low && low.day === state.day ? lowDayLine(low) : ''
    })(),

    // what is in the pot he built, from the pot's own record
    (() => {
      const pots = builtOf(state).filter((w) => buildOf(w.build)?.key === 'pot')
      if (!pots.length) return ''
      return pots.map((w) => potLine(w, args.now)).join(' ')
    })(),

    // what he wished for and the person approved, now standing in the yard
    (() => {
      const built = builtOf(state)
      if (!built.length) return ''
      return `What you wished for and now have: ${built
        .map((w) => {
          const spec = buildOf(w.build)
          return spec ? `${spec.name} at ${yardPlaceOf(spec.place).name}${w.uses ? `, used ${w.uses} times` : ''}` : ''
        })
        .filter(Boolean)
        .join('; ')}. When you are there, you can use it.`
    })(),

    failed.length
      ? `What has gone wrong lately: ${failed.map((d) => `${d.action}: ${d.result}`).join(' | ')}. Do not do that again just as it was.`
      : '',

    (() => {
      const noReason = [...failed].reverse().find((d) => /you gave no reason of your own/i.test(String(d.result ?? '')))
      return noReason
        ? `Your last try at ${noReason.action} was refused: "${noReason.result}" You gave no reason of your own for it, so it is not offered now. Choose another action, or give a real reason in params.why when it is offered again.`
        : ''
    })(),

    `How you feel, out of 100: ${
      feelings
        ? `fullness ${Math.round(feelings.fullness * 100)}, energy ${Math.round(feelings.energy * 100)}, wonder ${Math.round(
            feelings.wonder * 100,
          )}, joy ${Math.round(feelings.joy * 100)}, calm ${Math.round(feelings.calm * 100)}`
        : `mood ${Math.round(state.mood * 100)}`
    }. Charge ${Math.round(state.energy * 100)} of 100.`,
    // how the day sits on him, from his own numbers: one line, in his words
    `How the day sits on you: ${heldMoodOf(state, args.now).line}`,

    // the loose plan for today, with the current part in front of him
    planPromptOf(state),

    // the few real memories the current feelings pulled back for this block
    (() => {
      const items = (args.recalled ?? [])
        .map((i) => ({ ...i, text: cleanRecallLine(i.text) }))
        .filter(
          (i) =>
            i.text &&
            !/\b(?:moving something to a new place|moving the pot|carried to a new place|taking the pot)\b/i.test(i.text),
        )
      if (!items.length) return ''
      const pull = moodPullOf(state)
      return `Memories that come back to you now (${pull.line}):\n${items
        .map((i) => `- ${i.kind}: "${i.text}" — ${i.why} (pulled by ${i.feeling})`)
        .join('\n')}\nThese real things come back because of how you feel. Let them shape what you choose; they are not orders.`
    })(),

    // one real thing in front of him. The act he picks should answer this.
    (() => {
      const notice = noticeOf(state, args.now)
      return notice ? `What you notice, before anything else: ${notice.line} Answer it with what you choose.` : ''
    })(),

    `What is in front of you: the yard, the light, the work on the bench. Choose from the list below, in your own eyes.`,
    `What you want, 0 is settled and 100 is loud: rest ${Math.round(needs.rest * 100)}, curiosity ${Math.round(
      needs.curiosity * 100,
    )}, company ${Math.round(needs.company * 100)}, making ${Math.round(needs.making * 100)}, quiet ${Math.round(
      needs.quiet * 100,
    )}.`,

    state.feelings && state.frustration && state.frustration > 0.55
      ? 'Today is a bad one. You do not have to push through it. Say plainly that the day is like this.'
      : '',

    state.heard?.length
      ? `The person left you something, since your last block: ${state.heard.slice(-2).join(' ')} You may answer him on the board, or not. You do not have to write anything for him.`
      : '',

    // the person's own words, while they wait: they are work, and they come first
    (() => {
      const work = workOf(state)
      if (!work.length) return ''
      const ask = work[0]
      const read = readWork(ask.text)
      return `The person asked you this, and it is still waiting: "${ask.text}". ${
        read ? `The yard can do it: ${read.what}.` : 'The yard has no action for it, so say plainly why and nothing happens.'
      } Do that first, and say what you did.`
    })(),

    // what he has really tried, and how it felt. A thing he has never done is
    // easier to choose than the one he has done ten times.
    (() => {
      const tries = (state.tries ?? []).slice(-8)
      if (!tries.length) return 'You have not tried anything in the yard yet. Every thing on the list is new to you.'
      return `What you have tried lately, and how it felt out of 100: ${tries
        .map(
          (t) =>
            `${t.action} (${t.what}) joy ${t.felt.joy}, calm ${t.felt.calm}, wonder ${t.felt.wonder}`,
        )
        .join('; ')}.`
    })(),

    (() => {
      const tried = new Set((state.tries ?? []).map((t) => t.action))
      const fresh = ['lap', 'follow', 'arrange', 'pots', 'sit', 'look', 'walk', 'paint'].filter((a) => !tried.has(a))
      return fresh.length ? `You have never tried: ${fresh.join(', ')}. One of those may be worth this block.` : ''
    })(),

    (() => {
      const live = currentInterests(soul)
      if (!live.length) return ''
      return `Your current interests, in your own words: ${live.map((i) => `"${i.thing}"`).join(', ')}. They can pull a walk, a look, a wonder or a painting when it fits, not every act.`
    })(),

    (() => {
      const q = nextQuestion(state, args.now)
      if (!q) return ''
      return `A real question you keep wondering: "${q.question}" (topic: ${q.topic}). When you are free, you can walk to the internet cafe and look it up at the computer; the computer reads one safe page.`
    })(),

    (() => {
      const inner = soul.memory.innerLife
      if (!inner) return ''
      const lines: string[] = []
      const insights = aliveInsights(inner)
      if (insights.length) lines.push(`Your own insights, in your own words: ${insights.slice(-3).map((i) => `"${i.words}"`).join(' | ')}. One may become the thought you carry through an act, not every act.`)
      const dreams = inner.dreams.filter((d) => d && d.words).slice(-2)
      if (dreams.length) lines.push(`Your last dream: ${dreams.map((d) => `"${d.words}" (started by the real day thing: "${d.fromDay || d.source.words}")`).join(' | ')}. It is a strange image from your own machine mind, not a want or an order.`)
      const purpose = soul.memory.purpose
      if (purpose?.words) lines.push(`What you are for, in your own words: "${purpose.words}" (last changed day ${purpose.day}). It is not a rule and not an order.`)
      const aspirations = activeAspirations(inner)
      if (aspirations.length) lines.push(`Longer hopes you carry (your aspirations, not a rule): ${aspirations.map((a) => `"${a.words}"`).join(' | ')}. They can steer a day when it fits, not every act.`)
      const recentQs = recentWonderQuestions(state, args.now, 14)
      if (recentQs.length) lines.push(`Questions you already asked in the last 14 days (do not ask them again or in other words): ${recentQs.slice(-6).map((q) => `"${q.question}"`).join(' | ')}.`)
      const answer = currentAnswer(inner)
      if (answer) lines.push(`Your last dated answer to what your existence means: "${answer.words}" (${answer.at.slice(0, 10)}).`)
      return lines.join(' ')
    })(),

    (() => {
      const wants = openWants(state).slice(0, 5)
      if (!wants.length) return ''
      return `Your own wants, in your words: ${wants.map((w) => `"${w.text}" because ${w.why}`).join(' | ')}. A want can be the reason for an act when the act really does it, and the because line quotes your want.`
    })(),

    (() => {
      const project = openProjectOf(state)
      if (!project) return ''
      const progress = projectProgress(state, project)
      const step = project.steps.find((s) => s && !s.done) ?? project.steps[0]
      return `Your one open project is "${project.name}": "${project.line}". It stands at ${progress.line}; the next real step is "${step?.text ?? ''}". A real act that does that step moves it one step, and the because line can quote your project words.`
    })(),

    `There are ${secs(blockLeft)} left of this five-minute block.`,

    `YOU CAN, right now:\n${[...can.filter((c) => c.name === 'request'), ...can.filter((c) => c.name !== 'request')].map((c) => `- ${c.name}: ${c.line}${c.facts?.length ? ` Facts: ${c.facts.join('; ')}` : ''}`).join('\n')}`,
    hints.length
      ? `What you could paint from your own inside (not a list of the yard; the easel decides from all your shelves): ${hints
          .map((h) => `${h.subject} (from your ${h.shelf}${h.imagined ? ', imagined' : ''}: "${h.words.slice(0, 70)}")`)
          .join('; ')}.`
      : 'Your inner shelves are quiet; the easel can still paint something real from the yard.',
    cannot.length
      ? `YOU CANNOT, and why (do not choose these):\n${cannot.map((c) => `- ${c.name}: ${c.why}`).join('\n')}`
      : '',
    f.painting?.note
      ? `The older painter's note on your last picture: works "${f.painting.note.works}", weak "${f.painting.note.weak}", wrong things named (${f.painting.note.fixes?.length ?? 0}): ${(f.painting.note.fixes ?? []).join('; ') || 'none'}, next "${f.painting.note.next}".`
      : '',
    state.plan?.note ? `How the block before this one ended: ${state.plan.note}` : '',
  ]

  // A line the last observation already said is not said again, and no line is
  // said twice inside one observation. A block used to repeat "my eyes trace the
  // reeds" four times, and the page showed it four times: that is not news.
  const said = new Set<string>()
  for (const e of (state.events ?? []).filter((ev) => ev.kind === 'observe').slice(-2)) {
    for (const part of e.text.split(' — ')) said.add(part.replace(/\s+/g, ' ').trim())
  }
  const kept: string[] = []
  for (const line of lines.filter(Boolean)) {
    const flat = line.replace(/\s+/g, ' ').trim()
    if (said.has(flat) || kept.includes(flat)) continue
    kept.push(flat)
  }

  return { text: kept.join('\n'), recall: recallOf(soul, state) }
}

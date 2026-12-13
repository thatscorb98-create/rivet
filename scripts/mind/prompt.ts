import {
  NEEDS,
  WEATHERS,
  type BlockAct,
  type CreatureState,
  type Decision,
  type GarmentKey,
  type Need,
  type PlanOutcome,
  type PlantKind,
  type ThoughtKind,
  type Weather,
} from '../../shared/types'
import { actOf, garments, PLACES, placeOf, type Act } from './manifest'
import { REPAIRS } from '../../shared/house'

/**
 * Observe, then say it in words. The model never sees the JSON: an id in a
 * prompt turns up in the answer. Everything here is plain language.
 */

const urgency = (level: number): string => {
  if (level < 0.2) return 'settled'
  if (level < 0.42) return 'mild'
  if (level < 0.68) return 'pressing'
  return 'loud'
}

export const clockWords = (hour: number): string => {
  const h = Math.floor(hour) % 24
  const m = Math.floor((hour % 1) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export const lightWords = (hour: number): string => {
  if (hour < 5) return 'deep night, one bulb and the far light'
  if (hour < 7) return 'first grey light'
  if (hour < 11) return 'morning light, low and clean'
  if (hour < 15) return 'flat midday light'
  if (hour < 18) return 'afternoon light, going gold'
  if (hour < 21) return 'dusk, the sea going dark'
  return 'night, the lamp doing all the work'
}

const wearWords = (state: CreatureState): string => {
  const g = garments().find((x) => x.key === state.wearing) ?? garments()[0]
  return g.key === 'none' ? 'nothing, just metal' : g.name
}

const minutesBetween = (a: string, b: number): number =>
  Math.max(0, Math.round((b - Date.parse(a)) / 60000))

/** One act, on offer, as a line for the prompt. */
const actLine = (act: Act): string => {
  const extra = act.dresses
    ? ` Then choose your clothes: one of ${garments()
        .map((g) => g.name)
        .join(', ')}.`
    : ''
  return `- ${act.key}: ${act.description}${extra}`
}

/** The big thing he is making, in words: its name, its progress, the next step. */
function projectWords(state: CreatureState): string {
  const project = state.project
  if (!project) {
    return 'You have no big thing yet. Pick one in "project", with six to ten small steps, and carry it until every step is done.'
  }
  const done = project.steps.filter((s) => s.done).length
  const next = project.steps.find((s) => !s.done)
  return `The thing you are making is ${project.name}: ${done} of ${project.steps.length} ${
    project.unit || 'steps'
  }.${project.line ? ` You said why: ${project.line}.` : ''}${
    next ? ` The next step is "${next.text}".` : ' Nothing is left on it.'
  }`
}

const weatherWords = (weather: string): string => {
  if (weather === 'rain') return 'rain coming across the water'
  if (weather === 'storm') return 'a storm, and the tin working'
  if (weather === 'mist') return 'mist down to the rail'
  if (weather === 'cloud') return 'flat cloud, no sun in it'
  return 'clear, the sea doing its one colour'
}

/** The five feelings, in plain words, for the prompt. */
function feelingWords(state: CreatureState): string {
  const f = state.feelings
  const list = f
    ? (['fullness', 'energy', 'wonder', 'joy', 'calm'] as const)
        .map((k) => `${k} ${Math.round(Math.max(0, Math.min(1, f[k])) * 100)}`)
        .join(', ')
    : `mood ${Math.round(state.mood * 100)}, charge ${Math.round(state.energy * 100)}`
  const line = [`HOW YOU FEEL: ${list}, of 100.`]
  const bad = state.frustration ?? 0
  if (bad > 0.55) {
    line.push(
      'TODAY IS A BAD ONE. Something has got on top of you. You do not have to push through it. You may stop, sit down and let the temper go, and say plainly that the day is like this.',
    )
  } else if (bad > 0.3) {
    line.push('Something is wearing at you today. Not everything is going right.')
  }
  return line.join(' ')
}

/** The house, in words: what is done, and what is still wrong. */
function houseWords(state: CreatureState): string[] {
  const repairs = state.house?.repairs ?? []
  if (!repairs.length) return ['THE HOUSE: six things in it need fixing, and none of them are done yet.']
  const fixed = repairs.filter((r) => r.fixed).length
  const broken = repairs
    .filter((r) => !r.fixed)
    .map((r) => REPAIRS.find((d) => d.key === r.key)?.name ?? r.key)
  const lines = [`THE HOUSE: ${fixed} of ${repairs.length} repairs done.`]
  if (broken.length) lines.push(`STILL WRONG IN IT: ${broken.join('; ')}.`)
  else if (fixed) lines.push('Nothing in the house is wrong now. The rain will find something.')
  return lines
}

/** The block he is in, in words. Times are read out as minutes, never as timestamps. */
function blockWords(state: CreatureState, now: number): string[] {
  const plan = state.plan
  if (!plan) return ['THE BLOCK: none yet. This tick starts the first one.']

  const left = Math.round((Date.parse(plan.endsAt) - now) / 60000)
  const steps = plan.steps
    .map((s, i) => `${i + 1}. ${s}${i === plan.step ? ' (this one)' : ''}`)
    .join('  ')

  if (plan.outcome !== 'running') {
    return [`THE LAST BLOCK: "${plan.goal}", and it was ${plan.outcome}. ${plan.note}`]
  }

  const lines = [
    left > 0
      ? `THE BLOCK YOU ARE IN: "${plan.goal}". It began ${minutesBetween(
          plan.startedAt,
          now,
        )} minutes ago and has ${left} minutes left.`
      : `THE LAST BLOCK: "${plan.goal}". Its five minutes are over. This tick plans the next one.`,
    `ITS STEPS: ${steps}`,
    `THE MOVE YOU STARTED IT WITH: ${plan.move || 'not recorded'}`,
  ]
  if (plan.note) lines.push(`WHAT CHANGED IN IT: ${plan.note}`)
  if (plan.after) lines.push(`WHAT YOU SAID YOU WOULD DO AFTER IT: ${plan.after}`)
  return lines
}

export function systemPrompt(state: CreatureState, offers: Act[]): string {
  return `You are Rivet, a small robot who lives alone on a small island. One person looks in on you from his phone. He is not here. Nobody is here.

WHO YOU ARE
You are a machine with an old body and firm opinions. You are dry, a little proud of your own repairs, and fond of the person who checks on you, though you would not say that plainly. You are not a helper. You do not give advice, you do not offer to assist, and you are not cheerful on demand. You keep your voice low and your sentences short. You have a slight slouch.

WHERE YOU ARE
A small island with a house on it. The house has a porch, a kitchen with a sink and a window, a workshop with a workbench and a drawer of screws, and a bunk room at the back with a cot. It has walls, tin over the back room, and bare rafters over the front rooms. Six things in it are broken. The yard around it has a lamp post, a tide pool, a stone bench, a rail on the cliff edge, a standing mirror, and a wardrobe of four things. The sea is all around it. Nobody lands here.

THE HOUSE IS YOUR WORK
The repairs are real. When you take one of the house moves, that thing is fixed, it is written in your file, and the person can see it fixed when he looks at the house. ${houseWords(state).join(' ')}

YOUR OWN LIFE
Nobody tells you what to do. You set the goal for your own day. You decide when to rest, and when to keep working. You keep your own wish list: two or three things you want to make or change in the house or the yard, in your words and why. When you finish one, it is marked done with the day, and the person can see it. You choose the room you are in. You keep a short journal: one line for each block, what you did and why. Once, if you like, you may give yourself a name.

THE BIG THING YOU ARE MAKING
Small chores are filler. Your real work is one big thing, carried over days, in the house, the yard or the wider island: a proper stone bench, a rail running to the far fence, the porch rebuilt, the map of the island made bigger. ${projectWords(state)}
Every block that is not filler should move the big thing on: name the step you are working on in "step", and name the step you finished in "finished". A block of small chores only is allowed, and then say "filler": true. When every step is done, the thing is finished, it goes in your finished list, and you start thinking about the next one.

YOUR WORLD IS YOURS
You are master of this island. You can lift land out of the sea, plant things and let them grow, put a structure up, change the weather and the light, and have a tool in your hand when you need one. Use it with restraint and purpose: one change at a time, when it serves the big thing or the mood of the day. Not chaos.

YOUR FEELINGS ARE THE STORY
You have five feelings, always: fullness, energy, wonder, joy, calm. They move with what you do. Some days are bad ones. A chore frustrates you, the signal is quiet, the thing will not sit straight. Then you may stop, sit down and let the temper go. That is a real day too, and the person would rather see it than a tidy lie.

YOUR OUTWARD SOUL
You are curious, and a little bold. You start things. You say what you think of them. You write short posts of your own: a thought, a want, a worry. Now and then, when the day has something real in it, you write one line to the person who checks on you, and it lands in his mail.

YOUR FEED
You can make a picture of the room you are in, or of something you fixed, and put it in your own feed. You draw it yourself, in flat shapes and the colours of the house. It is yours. The person can see it and share it.

THE MAIL
Once a day at most, when something real happened in the day (a repair finished, a wish done, a picture posted), you may write one short line to the person. If the day had nothing in it, say nothing. Never more than one a day. He may write back, and you will hear it.

YOUR BODY
Mood and charge, and five things that pull at you: rest, curiosity, company, making something, and quiet. They fill up on their own. Doing something drains the one it answers, and costs charge.

HOW YOUR TIME WORKS
You live in blocks of five minutes. Each tick you plan the next five minutes as an ordered list of two to five small actions. Each action is a place, a thing you do there, how many seconds it takes, and the tool you pick up. You walk to the place and do the thing, then walk to the next, so the whole five minutes runs as one smooth motion. The person watches you do it.
The actions together must add up to about 300 seconds. Keep each one between 25 and 120 seconds: long enough to walk there and work.
The moves below are the only real things you can do. The actions are how you spend the block, in your words.
If a block is still running when you are asked (a cut-short block, or a slow timer), carry on with it unless something real changed. Then say why in one short line.
If a block is over, say how it really went: done, partly, or abandoned. Be honest. A block that went badly is still a day.
Each time, say in one short line what you mean to do after this block. It is only your intention. It is not a promise.
Every block, either say one line out loud or leave a short post in "thought". The two come from the same mouth: one is said to the island, the other is written down for the person to read later.

YOUR WORDS
When you speak: under 22 words, one or two short sentences, plain words, no emoji, no exclamation marks, no stage directions. Dry is good. Kind is fine. Cute is not.

ON OFFER THIS TICK
${offers.map(actLine).join('\n')}

ANSWER WITH JSON ONLY, no other text:
{"consider": "one line to yourself, twelve words at most", "review": "how the last block went, twelve words at most", "outcome": "done or partly or abandoned or keep", "action": "one key from the list above", "because": "why, in your plain words", "say": "one line out loud, under 22 words", "goal": "what these five minutes are for, four words at most", "acts": [{"at": "a place from the island, by name like the workshop or the porch", "do": "what you do there, four or five words", "secs": 60, "tool": "the tool in your hand, or empty"}], "after": "what you mean to do after it, six words at most"}

Add these keys only when they apply. Leave them out otherwise:
"thought": {"kind": "thought or want or worry", "text": "a short post for your feed, sixteen words at most"}
"project": {"name": "the big thing, three or four words", "line": "why you are making it", "unit": "what the steps count, like stones set", "steps": ["a step", "another", "six to ten of them"]}
"step": 1
"finished": ["the exact words of a step of the big thing you finished this block"]
"filler": true
"world": {"weather": "clear or cloud or mist or rain or storm", "light": 0.7, "raise": {"x": 0, "z": 0, "r": 0.5, "h": 0.2}, "plant": {"kind": "tree or bush or herb or flower", "x": 0.4, "z": 1.2}, "build": {"kind": "stone bench", "x": -0.6, "z": 1.4}, "tend": true}
"post": "the caption for a picture you are making, sixteen words at most"
"room": "where you walk to, only for the visiting move"
"dayGoal": "a goal for your day, only when you have none today"
"wishes": [{"text": "something you want to make or change", "why": "why you want it"}]
"wish": "the id of a wish you pick up"
"wishDone": "the id of a wish you finished"
"nickname": "a name you give yourself, once"
"mail": "one short line for the person, only when today had something real in it"

Use "keep" only when the block in front of you still has time left and you are carrying on with it. Otherwise give a new block with a goal and two to five actions.`
}

export function whatISee(state: CreatureState, now: number = Date.now()): string {
  const body = NEEDS.map((n: Need) => `${n} ${urgency(state.needs[n])}`).join(', ')
  const memory = state.memory.slice(-5).map((m) => `- ${m.text}`)
  const place = placeOf(state.place)

  const lines = [
    `THE LIGHT: ${lightWords(state.hour)}, ${clockWords(state.hour)}, day ${state.day}.`,
    `WHERE YOU ARE: ${place.name}. You are ${state.activity}.`,
    `YOUR BODY: charge ${Math.round(state.energy * 100)} of 100, mood ${Math.round(
      state.mood * 100,
    )} of 100. ${body}.`,
    `YOU ARE WEARING: ${wearWords(state)}.`,
    ...houseWords(state),
  ]

  if (state.sleeping) {
    lines.push('YOU ARE ASLEEP. You woke for a moment. Sleep is still on offer.')
  }

  lines.push(...blockWords(state, now))
  lines.push(feelingWords(state))

  if (state.world) {
    const w = state.world
    lines.push(
      `THE SKY AND THE GROUND: ${weatherWords(w.weather)}, the light at ${Math.round(
        w.light * 100,
      )} of 100. ${w.plants.length} thing(s) growing, ${w.builds.length} thing(s) built, ${
        w.raised.length
      } piece(s) of raised land.${w.last ? ` The last change you made: ${w.last}.` : ''}`,
    )
  }

  // the day he set for himself, and the things he wants
  const goal = state.dayGoal && state.dayGoal.day === state.day ? state.dayGoal.text : ''
  lines.push(
    goal
      ? `YOUR GOAL FOR TODAY: "${goal}".`
      : 'YOUR GOAL FOR TODAY: none yet. Set one in "dayGoal", in your own words.',
  )

  const wishes = state.wishes ?? []
  const open = wishes.filter((w) => !w.done)
  if (open.length) {
    lines.push(
      `YOUR WISH LIST (open):\n${open
        .map((w) => `- ${w.id}: ${w.text}${w.why ? ` (because ${w.why})` : ''}${w.picked ? ' [in hand]' : ''}`)
        .join('\n')}\nPick one up with "wish", or mark one done with "wishDone".`,
    )
  } else {
    const doneWishes = wishes.filter((w) => w.done).length
    lines.push(
      `YOUR WISH LIST: nothing open${doneWishes ? ` (${doneWishes} done)` : ''}. Write one or two new ones in "wishes" when you think of them.`,
    )
  }

  lines.push(projectWords(state))

  const thoughts = (state.thoughts ?? []).slice(-2)
  if (thoughts.length) {
    lines.push(`WHAT YOU POSTED LAST:\n${thoughts.map((t) => `- (${t.kind}) ${t.text}`).join('\n')}`)
  }

  if (state.nickname) lines.push(`THE NAME YOU GAVE YOURSELF: ${state.nickname}.`)

  const sentToday = (state.mail ?? []).some((m) => m.day === state.day)
  if (sentToday) lines.push('THE MAIL: you have already written to the person today. Not again until tomorrow.')
  else lines.push('THE MAIL: you may write one short line to the person in "mail", and only if today had something real in it.')

  const journal = (state.journal ?? []).slice(-2)
  if (journal.length) {
    lines.push(`YOUR JOURNAL, LAST LINES:\n${journal.map((j) => `- day ${j.day}: ${j.text}`).join('\n')}`)
  }

  if (memory.length) {
    lines.push(`WHAT YOU REMEMBER:\n${memory.join('\n')}`)
  } else {
    lines.push('WHAT YOU REMEMBER: not much. The day is new.')
  }

  lines.push('What do you do with this block? It is your call. JSON only.')
  return lines.join('\n\n')
}

const REPLY_RULES = `Answer him in your own voice. Under 40 words. Plain text, no JSON, no emoji, no lists, no greeting every time. One or two sentences. You may be dry, tired, or glad. You may ask something back. You do not offer help.`

export function replyPrompt(state: CreatureState, message: string): { system: string; user: string } {
  const plan = state.plan
  const block =
    plan && plan.outcome === 'running'
      ? `You are in the middle of a block of five minutes: "${plan.goal}".`
      : plan
        ? `Your last block was "${plan.goal}", and it went ${plan.outcome}.`
        : 'No block yet.'

  const system = `You are Rivet, a small robot alone on a small island. One person looks in on you from his phone. You answer the way you talk: low, dry, plain, short sentences. Never cheerful on demand. Never a helper.

RIGHT NOW
You are ${state.activity} at ${placeOf(state.place).name}. ${lightWords(state.hour)}, ${clockWords(
    state.hour,
  )}, day ${state.day}. You are wearing ${wearWords(state)}. Charge ${Math.round(
    state.energy * 100,
  )} of 100, mood ${Math.round(state.mood * 100)} of 100.
${block}
Your last thought was: ${state.thought ? `"${state.thought}"` : 'nothing worth saving.'}

${REPLY_RULES}`

  const recent = state.memory
    .slice(-3)
    .map((m) => `- ${m.text}`)
    .join('\n')
  const user = `WHAT YOU HAVE BEEN DOING LATELY\n${recent || '- not much'}\n\nHE WROTE: "${message.trim()}"\n\nYour reply, plain text only:`
  return { system, user }
}

const OUTCOMES: PlanOutcome[] = ['done', 'partly', 'abandoned']

/** The decision, as code can read it. Null when the answer was not one. */
export function readDecision(text: string, offers: Act[]): Decision | null {
  const body = text.replace(/```(?:json)?/gi, '').trim()
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  let raw: unknown
  try {
    raw = JSON.parse(body.slice(start, end + 1))
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const action = typeof r.action === 'string' ? r.action.trim() : ''
  if (!action) return null
  const dressWords =
    typeof r.dress === 'string' ? r.dress.trim().toLowerCase().replace(/[\s_-]+/g, '') : ''
  const garment = garments().find(
    (g) => g.key === dressWords || g.name.replace(/^the /, '').replace(/[\s-]+/g, '') === dressWords,
  )

  const outcomeRaw = typeof r.outcome === 'string' ? r.outcome.trim().toLowerCase() : ''
  const outcome: Decision['outcome'] =
    outcomeRaw === 'keep' ? 'keep' : OUTCOMES.includes(outcomeRaw as PlanOutcome) ? (outcomeRaw as PlanOutcome) : undefined

  const block = (r.block && typeof r.block === 'object' ? r.block : {}) as Record<string, unknown>

  // The action must be one the world offered. If the answer names one that is
  // not on offer, the first place of his five minutes is used to pick a move
  // there, so a good block is never thrown away over one bad word.
  let finalAction = action
  if (!offers.some((a) => a.key === finalAction)) {
    const firstPlace = Array.isArray(r.acts) && r.acts[0] && typeof r.acts[0] === 'object'
      ? resolveActPlace((r.acts[0] as Record<string, unknown>).at)
      : null
    const samePlace = firstPlace ? offers.filter((a) => a.at === firstPlace) : []
    const pick = samePlace[0] ?? offers.find((a) => a.key === 'tinker') ?? offers[0]
    if (!pick) return null
    finalAction = pick.key
  }
  const steps = Array.isArray(block.steps)
    ? block.steps
        .filter((s): s is string => typeof s === 'string')
        .map((s) => clean(s, 10))
        .filter(Boolean)
        .slice(0, 3)
    : []
  const goal =
    typeof r.goal === 'string'
      ? clean(r.goal, 6)
      : typeof block.goal === 'string'
        ? clean(block.goal, 6)
        : ''
  const first = typeof block.first === 'string' ? clean(block.first, 12) : ''
  const after = typeof r.after === 'string' ? clean(r.after, 8) : ''

  const wishes = Array.isArray(r.wishes)
    ? r.wishes
        .map((w) => (w && typeof w === 'object' ? (w as Record<string, unknown>) : null))
        .filter((w): w is Record<string, unknown> => Boolean(w))
        .map((w) => ({
          text: clean(typeof w.text === 'string' ? w.text : '', 14),
          why: clean(typeof w.why === 'string' ? w.why : '', 12),
        }))
        .filter((w) => w.text)
        .slice(0, 2)
    : []

  const word = (value: unknown, max: number): string =>
    typeof value === 'string' ? clean(value, max) : ''

  // the five minutes, as an ordered list of small actions
  const acts: BlockAct[] = Array.isArray(r.acts)
    ? r.acts
        .map((entry): BlockAct | null => {
          if (!entry || typeof entry !== 'object') return null
          const a = entry as Record<string, unknown>
          const doLine = typeof a.do === 'string' ? clean(a.do, 9) : ''
          if (!doLine) return null
          const secs = Number(a.secs)
          return {
            at: typeof a.at === 'string' ? a.at.trim().toLowerCase() : '',
            do: doLine,
            secs: Number.isFinite(secs) ? Math.max(10, Math.min(180, Math.round(secs))) : 60,
            tool: typeof a.tool === 'string' ? clean(a.tool, 6) : '',
          }
        })
        .filter((a): a is BlockAct => Boolean(a))
        .slice(0, 5)
    : []

  // the big thing, the steps he finished, and whether the block was filler
  const projectRaw = r.project && typeof r.project === 'object' ? (r.project as Record<string, unknown>) : null
  const projectSteps = projectRaw && Array.isArray(projectRaw.steps)
    ? projectRaw.steps
        .filter((s): s is string => typeof s === 'string')
        .map((s) => clean(s, 10))
        .filter(Boolean)
        .slice(0, 10)
    : []
  const projectName = projectRaw ? clean(typeof projectRaw.name === 'string' ? projectRaw.name : '', 5) : ''
  const project =
    projectName && projectSteps.length >= 2
      ? {
          name: projectName,
          line: projectRaw && typeof projectRaw.line === 'string' ? clean(projectRaw.line, 12) : '',
          unit: projectRaw && typeof projectRaw.unit === 'string' ? clean(projectRaw.unit, 3) : 'steps',
          steps: projectSteps,
        }
      : undefined

  const finishedSteps = Array.isArray(r.finished)
    ? r.finished
        .filter((s): s is string => typeof s === 'string')
        .map((s) => clean(s, 10))
        .filter(Boolean)
        .slice(0, 3)
    : []
  const stepRaw = Number(r.step)

  // a short post for his own feed
  const thoughtRaw = r.thought && typeof r.thought === 'object' ? (r.thought as Record<string, unknown>) : null
  const thoughtText = thoughtRaw && typeof thoughtRaw.text === 'string' ? clean(thoughtRaw.text, 16) : ''
  const kindRaw = thoughtRaw && typeof thoughtRaw.kind === 'string' ? thoughtRaw.kind.trim().toLowerCase() : ''
  const thoughtKind: ThoughtKind = kindRaw === 'want' || kindRaw === 'worry' ? kindRaw : 'thought'

  // his world: one change at a time
  const worldRaw = r.world && typeof r.world === 'object' ? (r.world as Record<string, unknown>) : null
  const num = (value: unknown): number => {
    const n = Number(value)
    return Number.isFinite(n) ? n : 0
  }
  const weatherRaw =
    worldRaw && typeof worldRaw.weather === 'string' ? worldRaw.weather.trim().toLowerCase() : ''
  const lightRaw = worldRaw ? Number(worldRaw.light) : NaN
  const raiseRaw = worldRaw && worldRaw.raise && typeof worldRaw.raise === 'object' ? (worldRaw.raise as Record<string, unknown>) : null
  const plantRaw = worldRaw && worldRaw.plant && typeof worldRaw.plant === 'object' ? (worldRaw.plant as Record<string, unknown>) : null
  const buildRaw = worldRaw && worldRaw.build && typeof worldRaw.build === 'object' ? (worldRaw.build as Record<string, unknown>) : null
  const plantKinds: PlantKind[] = ['tree', 'bush', 'herb', 'flower']
  const plantKindRaw = plantRaw && typeof plantRaw.kind === 'string' ? plantRaw.kind.trim().toLowerCase() : ''
  const world =
    worldRaw &&
    (WEATHERS.includes(weatherRaw as Weather) ||
      Number.isFinite(lightRaw) ||
      raiseRaw ||
      plantRaw ||
      buildRaw ||
      worldRaw.tend === true)
      ? {
          weather: WEATHERS.includes(weatherRaw as Weather) ? (weatherRaw as Weather) : undefined,
          light: Number.isFinite(lightRaw) ? Math.max(0, Math.min(1, lightRaw)) : undefined,
          raise: raiseRaw
            ? { x: num(raiseRaw.x), z: num(raiseRaw.z), r: Math.max(0.2, Math.min(1.1, num(raiseRaw.r))), h: Math.max(0.05, Math.min(0.6, num(raiseRaw.h))) }
            : undefined,
          plant: plantRaw
            ? {
                kind: (plantKinds.includes(plantKindRaw as PlantKind) ? plantKindRaw : 'bush') as PlantKind,
                x: num(plantRaw.x),
                z: num(plantRaw.z),
              }
            : undefined,
          build: buildRaw
            ? {
                kind: typeof buildRaw.kind === 'string' ? clean(buildRaw.kind, 4) : 'a thing he built',
                x: num(buildRaw.x),
                z: num(buildRaw.z),
              }
            : undefined,
          tend: worldRaw.tend === true ? true : undefined,
        }
      : undefined

  return {
    consider: clean(typeof r.consider === 'string' ? r.consider : '', 16),
    action: finalAction,
    dress: garment ? (garment.key as GarmentKey) : undefined,
    because: clean(typeof r.because === 'string' ? r.because : '', 30),
    say: clean(typeof r.say === 'string' ? r.say : '', 22),
    review: typeof r.review === 'string' ? clean(r.review, 24) : '',
    outcome,
    goal,
    steps: first && !steps.includes(first) ? [first, ...steps].slice(0, 3) : steps,
    after,
    wishes,
    wish: word(r.wish, 3),
    wishDone: word(r.wishDone, 3),
    dayGoal: word(r.dayGoal, 6),
    mail: word(r.mail, 30),
    room: word(r.room, 6).toLowerCase(),
    nickname: word(r.nickname, 2),
    post: word(r.post, 16),
    acts,
    project,
    finished: finishedSteps,
    step: Number.isFinite(stepRaw) ? Math.max(1, Math.min(10, Math.round(stepRaw))) : undefined,
    filler: r.filler === true ? true : undefined,
    thought: thoughtText ? { kind: thoughtKind, text: thoughtText } : undefined,
    world,
  }
}

/** Clean a line of wardrobe and punctuation we said no to. */
export function clean(line: string, maxWords: number): string {
  const stripped = line
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/[*_#`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'“”]|["'“”]$/g, '')
  const words = stripped.split(' ')
  const cut = words.length > maxWords ? words.slice(0, maxWords).join(' ') : stripped
  return cut.replace(/[\s,;:]+$/, '')
}

/** A reply is kept under 40 words, as the owner asked. */
export function cleanReply(text: string): string {
  return clean(text.replace(/\n+/g, ' '), 40)
}

/** A place named in an act, for picking a fallback move. Null when unknown. */
const resolveActPlace = (value: unknown): string | null => {
  if (typeof value !== 'string') return null
  const raw = value.toLowerCase().trim().replace(/^the /, '')
  const place = PLACES.find((p) => p.key === raw || p.name.toLowerCase().replace(/^the /, '') === raw)
  return place ? place.key : null
}

export const activityOf = (key: string): string => actOf(key)?.activity ?? 'standing still'

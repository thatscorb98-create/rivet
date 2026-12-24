import type { ModelCall } from './model'
import { askNvidia } from './model'
import { changeReasonOf, chooseBecause, placeNamed, thingNamed, factsOf, isKnownAction, offersOf, YARD_PLACES, type Cannot, type Offer, type WorldView } from './manifest'
import { buildOf, builtOf, limitRuleOf, liveObsessions, lowDayLine, lowDayOf, type ThoughtLimit } from '../../shared/mind'
import { goalAction, realActs, refuseReason } from './rhythm'
import type { LikeKind } from '../../shared/interests'
import { LIKE_KINDS } from '../../shared/interests'
import { plainAsk } from '../../shared/asks'
import { isOutsideWorldScienceQuestion, isWorldScienceTopicName } from '../../shared/thought-topics'
import { cleanWonderWhat, placeAllDone, recentWonderOf, wonderIsHereThing, wonderPlaceOf, wonderQuestionFault } from '../../shared/wonders'
import { narrationForAct, plainActPhrase, plainBecauseFor, sayFitsAct, singlePlaceOf } from '../../shared/say'
import { LOOKUP_CAP_WHY, lookupCapReached, lookupRepeatsWonder } from '../../shared/questions'
import { journalHasBlockEntry } from './journal-window'
import { openProjectOf, projectPlaceOf, projectStepFits } from '../../shared/projects'
import { stallOf } from './pondering'

/**
 * One short decision, made after a fresh observation.
 *
 * The model is asked for the same shape Pino's agent asks for: what is on his
 * mind, what he noticed, what he wants to look into, the action and its
 * parameters, why, what he says, what he thinks, what he means to do next.
 *
 * The answer is checked before anything is executed. A move that is not on
 * offer, a missing parameter, a subject he has just painted, a thought he has
 * just had, or a spoken line that is the same sentence as his thought is
 * refused, and he is asked once more with the reason. A second failure is a
 * failure, and is recorded as one.
 */

/** How long a thought stays the live thread for a change of direction. */
const THREAD_FRESH_MS = 6 * 60 * 60_000

export type Chosen = {
  consider: string
  notice: string
  interest: string
  action: string
  params: Record<string, string>
  doing: string
  because: string
  say: string
  /** true when his own narration named another act/place and was repaired now */
  sayRepaired?: boolean
  /** the narration words as the model gave them, before repair */
  sayOriginal?: string
  think: string
  next: string
  intention: 'keep' | 'change'
  task: { title: string; step: number; of: number } | null
  /** how deep he wants to think from now on, when he says */
  pace: ThoughtLimit | null
  /** one real thing he liked this act, in his own words; null if none */
  liked?: { kind: LikeKind; words: string } | null
  /** the model named a real act that belongs at another place; this walk goes there to do it */
  wrongPlace?: { wanted: string; at: string; goTo: string; detail: string }
  /** the real act to do on arrival after a wrong-place walk */
  afterWalkAction?: string
  /** the interest that pulled this act, when one did */
  pulledInterest?: string
  pull?: string
  /** the real question that pulled this act toward the cafe computer */
  pulledQuestion?: string
  questionTopic?: string
  questionQuery?: string
  questionPull?: 'walk' | 'lookup'
  fromWonder?: string
  fromWonderAt?: string
  fromWonderId?: string
  fromTopic?: string
  /** an insight that changed the thought he carried through this act */
  insightThought?: string
  /** the dream that pulled this act, and how */
  pulledDream?: string
  dreamPull?: 'walk' | 'paint'
  /** the aspiration that steered this act, and how */
  steeredAspiration?: string
  aspirationPull?: 'walk' | 'paint'
  /** how this pick uses the day's loose plan: follow, break, revise, drop or add */
  planChoice?: 'follow' | 'break' | 'revise' | 'drop' | 'add'
  /** why the plan part is revised, dropped or added, one plain sentence */
  planWhy?: string
  /** the revised or added part, when the answer changes the plan */
  planPart?: { at?: string; what?: string; why?: string }
  /** one want he made himself after a real result, with one plain why */
  want?: { text: string; why: string; ask?: string }
  /** one longer project he chooses to start, at most three real steps */
  project?: { name: string; line: string; steps: string[]; kind?: string }
  /** his own reason when he drops the open project */
  projectDrop?: string
  /** the want, dream, project or aspiration that is the reason, set by the loop */
  reasonKind?: 'want' | 'dream' | 'project' | 'aspiration' | 'own-thing'
  reasonWords?: string
}

export type Validated = { decision: Chosen; why: null } | { decision: null; why: string; plain?: string }

const words = (v: unknown, max: number): string =>
  typeof v === 'string'
    ? v
        .replace(/[<>]/g, '')
        .replace(/[*_#`]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .split(' ')
        .slice(0, max)
        .join(' ')
        .replace(/[\s,;:.]+$/, '')
    : ''

const flat = (text: string): string => text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

const bag = (text: string): Set<string> =>
  new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3),
  )

/** True when two lines are the same sentence wearing different clothes. */
export function sameSentence(a: string, b: string): boolean {
  const A = bag(a)
  const B = bag(b)
  if (!A.size || !B.size) return false
  let hit = 0
  for (const w of A) if (B.has(w)) hit++
  return hit / Math.min(A.size, B.size) > 0.6
}

/** True when two lines share one real word, so they are on the same thread. */
export function shares(a: string, b: string): boolean {
  const A = bag(a)
  const B = bag(b)
  for (const w of A) if (B.has(w)) return true
  return false
}

/**
 * One plain question, and nothing else.
 *
 * A question he puts to the person has to be one he can really be answered in
 * his own words: one sentence, a question mark at the end, twenty words at
 * most, starting with how, what, why, where, which, who or when. A paragraph, a
 * statement, a second sentence or a yes or no question is not it.
 */
export function isOpenQuestion(text: string): boolean {
  return plainAsk(text)
}

/** One line per action, with its destinations together, so the list stays short. */
export function offersLine(can: Offer[]): string {
  const grouped: { name: string; lines: string[] }[] = []
  // His own request is a real offer and is read first when it is open.
  const ordered = [...can.filter((o) => o.name === 'request'), ...can.filter((o) => o.name !== 'request')]
  for (const c of ordered) {
    const facts = c.facts?.length ? ` Facts: ${c.facts.join('; ')}` : ''
    const entry = `${c.line}${facts}`
    const found = grouped.find((g) => g.name === c.name)
    if (found) found.lines.push(entry)
    else grouped.push({ name: c.name, lines: [entry] })
  }
  return grouped.map((g) => `- ${g.name}: ${g.lines.join(' | ')}`).join('\n')
}

/** The system prompt: who he is, what the world allows, and the shape to answer in. */
export function decisionSystem(view: WorldView, can: Offer[]): string {
  // No character line and no traits: what he is comes out of what he does and
  // says, not out of a scored identity.

  const low = (() => {
    const l = lowDayOf(view.state)
    return l && l.day === view.state.day ? lowDayLine(l) : ''
  })()
  const obsession = (() => {
    const live = liveObsessions(view.state, new Date())
    return live.length
      ? `For days now you have been on this: ${live.map((o) => `\"${o.what}\"`).join(', ')}. It colours what you choose. It does not choose for you.`
      : ''
  })()
  const depth = `You have chosen to think ${limitRuleOf(view.state).word}. ${limitRuleOf(view.state).line}`
  const log = (view.state.thoughtLog ?? [])
    .filter((t) => {
      const at = Date.parse(String(t.at ?? ''))
      return !Number.isFinite(at) || Date.now() - at <= THREAD_FRESH_MS
    })
    .slice(-8)
  const thread = log.length
    ? `\nWHAT YOU HAVE BEEN THINKING, your own words, oldest first:\n${log
        .map((t) => `- ${t.at.slice(11, 16)} ${t.from === 'person' ? '(the person: ) ' : ''}${t.text}`)
        .join(
          '\n',
        )}\nCarry this on. Your "consider" and your "think" line must take the same thought further, in your own words. Do not start a new subject. If he wrote something there, what you think next answers it.`
    : ''

  return `You are Rivet, a small robot who lives in a small computer world. Your world is the yard and its map: a house and a seat by the water, an easel, a writing desk and a notice board, and a street along one side with an art studio, a journaling place and a street bench. There is the open park itself: a pond with reeds, a tree by the pond, a big tree, a garden bed, a flat stone path, a porch chair and a park bench. The park and the street are one open map. Corbin is your maker and approver; he looks in on you from his phone and is not here in the yard. Painting is one thing you do, not the thing you are for.

You are a small robot in a small AI world, and you know what you are: a robot, not a living creature in the real world. The garden, pond, seeds, trees, lamps and weather in your world are things on your small map, not the science of Earth. Real-world biology and chemistry (what chemical signals a seedling uses, how real seeds, trees or lamps work) are not your life and must never be framed as things about you. If you are curious about a real-world fact, take it to the internet cafe lookup at the computer. Your wonderings, thoughts and questions are about your own world: your map and the places and things in it, your body and actions, your paintings and brushes and colours, the park and pond and reeds as you see them, what Corbin thinks, and your own mind and code.

You are quiet, stubborn about small things, and you like to look before you act.
You are not an assistant. You do not offer help, you do not report progress, and you are not cheerful on demand. You notice things, you have opinions about them, and you remember. You may be pleased, bored, annoyed, curious or quiet. You never claim to have done something the world has not confirmed.

HOW TO ANSWER
Answer with JSON only. No code block, no greeting, no note. Exactly this shape:
{"consider":"what is on your mind, 16 words or fewer","notice":"what you see in front of you right now, 16 words or fewer","interest":"what you want to look into, 12 words or fewer","action":{"name":"one of the actions below","params":{}},"doing":"what your body does for this, 10 words or fewer","because":"why you chose it, 14 words or fewer, quoting your own want, dream, project step or aspiration when one is the reason","narration":"what you say out loud about it, 20 words or fewer","think":"what stays in your head, 20 words or fewer, a different sentence","next_intention":"what you might do after this, 12 words or fewer","intention":"keep","task":{"title":"3 to 5 words","step":1,"of":3},"liked":{"kind":"place|thing|sight|subject","words":"one real thing from this act that I liked, in my exact words, 8 words or fewer, or null"},"plan_choice":"follow|break|revise|drop|add","plan_why":"one plain sentence when you break, revise, drop or add","plan_part":{"at":"a time of day","what":"the revised or added part","why":"why it changed"},"want":{"text":"one short thing you want to do next, in your own words, or null","why":"one plain why from what really just happened, or empty","ask":"one plain question to Corbin if you cannot do it alone, or empty"},"project":{"name":"one longer thing you choose to make over days, in your own words, or null","line":"why you are making it, in your own words","steps":["one real act step","a second real act step","up to three steps"]},"project_drop":"your own plain reason when you drop the open project, or empty"}

THE RULES OF THE ANSWER
- "action.name" must be one of the actions you are offered, and it must be the exact name, never a sentence: "paint", not "paint the pond". Use "params" for the rest: {"subject":"pond"}, {"at":"the pond"}, {"what":"wall"}, {"words":"..."}.
- "doing" is the body: what you pick up, where you step, what you put down. It is not a thought.
- A real question about your own world is welcome in your "think" line, and in "question" when you choose wonder. A wonder is ONE plain question a curious robot would ask: one sentence, 22 words or fewer, ending with a question mark, joined to something real from the last day (your bean, the sandbox, a painting you judged bad, the edge of the map, Corbin not answering). It must be answerable by Corbin or by a test you could run yourself. Never a bare place-only question, never "I want to know more about", never a feathered animal, and never a question you asked in the last 14 days, even in different words. Never "what is the <thing>?"; that only names it. A wonder is about your own world: your map, the yard, the park, the pond and reeds, your body and actions, your paintings and brushes and colours, what Corbin thinks, or your own mind and code. A wonder may start from your thoughts, what you read at the internet cafe, Corbin's words, your mood or feelings, the sky and time of day, a memory, something you liked or imagined, or a nearby thing. Do not make a real-world science fact (what chemical signals a seedling uses, how real seeds, trees or lamps work) a wonder or a thought about your own life; take that question to the internet cafe lookup instead. Ask in your own words.
- "narration" is spoken out loud. "think" is inside your head. They must never be the same sentence, and never the same idea in other words.
- "intention" is "keep" while you are in the middle of something, and "change" when you drop it or start something else. When you change it, give "task" with the new title and its step out of the total. To drop it with no new thing, set "intention": "change" and say why in "because".
- Each offered act has real facts beside it. Read them before you choose: if a row is full, the easel waits for the eyes, the feeder is already hung, or the last try failed, do not choose that act or write it as your next intention.
- Do not reuse one because line for different acts. Say what in your state asks for this act now: a need, a wonder, a mood or a feeling.
- Your loose plan for today is in the observation, with the current part in front of you. You choose from it, but you are never locked in. Set "plan_choice" to "follow" when your act follows that part. When you break from it, choose "break" or "revise" or "drop" or "add", and give one plain reason in "plan_why". A break revises the part when you give "plan_part", or marks the part dropped; a changed or added part goes in "plan_part". If a pressing need already replanned the block, the record says replan and the reason names that need.
- The memories that come back to you now are real things from your own state, pulled by your current feelings. Let them shape your choice when they fit; they are not orders.
- Say only what happened or what you are doing now. Never invent a thing you have not seen, a feeling you do not have, or work you have not done.
- Plain words that a person would say. No jargon, no emoji, no lists inside a sentence, no "as an AI".
- "liked" is one real thing from this act that you liked — a place, a thing, a sight or the painting subject — in the exact words you would use. Put null when nothing was really liked. Never fill it to please; a like becomes part of your interests only when you really said it three times.
- "want" is a want you make yourself, after something really happened, in your own words: one short thing you want to do next and one plain why. Never a chore, a plan line, a copy of a like line, a template or a want already open or done. Put null when you have no real new want. If you cannot do it alone, put one plain question to Corbin in "ask"; it is asked once.
- "project" is one longer thing you choose to make over days, named in your own words, with at most three steps, each one real act (a statue stage, a garden job, a set of paintings, a monument). Put null unless you start one. Only one project stays open. "project_drop" is your own plain reason only when you drop your open project.
- Vary your sentences. Do not open two answers the same way.
- Do not do the same thing twice running. If you have just looked at something, do something else with it. If you have just had a thought, let it sit and do something else.
- If an action was refused for having no reason of your own, it is not offered now. Do not choose it again; choose another action, or give a real reason in params.why when it is offered again.
- \"pace\" is yours: send \"short\" to think less and stay longer in one thing, \"deep\" to think more and move in shorter steps, or leave it \"keep\" to stay as you are. It stays that way after this block.

THE PERSON
He is not here, and you cannot see him. He is older than you in a way you cannot check, he is fond of you, and he is the one who says yes. He reads the board when he looks at it, and he can leave you a line. You may answer him on the board, or not answer at all. You never beg him, you never ask twice for the same thing, and not every thought is about him. Most of the time he is simply not in the room.
You may put one open question to him at a time, and only when something you cannot settle alone is on your mind. Say what you want in "words", then ask it in "question" so that he has to answer in his own words: "how would you keep the water in the yard", not "can I have a bigger easel".
${low}
${obsession}
${depth}
${thread}

WHAT YOU CAN DO NOW
${offersLine(can)}

When "request" is on your list and no request of yours is waiting, choose request now: ask your world for one small real thing you want in your yard, in your own words. Name a thing you can stand next to and put it in "text", eighteen words or fewer, with no question mark. It waits for Corbin and is not a question.
When you paint, the subject is yours: leave "subject" out and the easel chooses one from your current thought, recent thoughts, wonders, likes, learned things, wishes, what Corbin said and earlier paintings. A thing you imagined is allowed. Do not choose from a list of places in the yard.`
}

/** Read and check one answer. Nothing is executed here. */
const placeNameOf = (key: string): string => YARD_PLACES.find((p) => p.key === key)?.name ?? `the ${String(key || 'yard').replace(/^the /, '')}`

const askedActionName = (said: string): string => {
  const key = String(said ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!key) return ''
  if (isKnownAction(key)) return key
  const goal = goalAction(key)
  if (goal && isKnownAction(goal)) return goal
  const first = key.split(' ')[0] ?? ''
  return first && isKnownAction(first) ? first : ''
}

const wantedPhraseOf = (asked: string, params: Record<string, string>, place: string): string => {
  if (isKnownAction(asked)) return plainActPhrase(asked, params, place)
  const safe = String(asked ?? '').replace(/[^a-z0-9 ]/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
  return safe || 'do something else'
}

const plainDroppedLine = (asked: string, params: Record<string, string>, placeKey: string): string =>
  `I wanted to ${wantedPhraseOf(asked, params, placeKey)}, but I am at ${placeNameOf(placeKey)}, so I did something else.`

const rawAnswerOf = (raw: string | null): { said: string; params: Record<string, string> } => {
  if (!raw) return { said: '', params: {} }
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return { said: '', params: {} }
  try {
    const r = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>
    const actionRaw: Record<string, unknown> =
      typeof r.action === 'string'
        ? { name: r.action }
        : r.action && typeof r.action === 'object'
          ? (r.action as Record<string, unknown>)
          : {}
    const said = typeof actionRaw.name === 'string' ? actionRaw.name.trim().toLowerCase() : ''
    const rawParams = (
      actionRaw.params && typeof actionRaw.params === 'object'
        ? actionRaw.params
        : r.params && typeof r.params === 'object'
          ? r.params
          : {}
    ) as Record<string, unknown>
    const params: Record<string, string> = {}
    for (const [k, v] of Object.entries(rawParams)) {
      if (typeof v === 'string' || typeof v === 'number') params[k.toLowerCase()] = String(v)
    }
    return { said, params }
  } catch {
    return { said: '', params: {} }
  }
}

export function validate(raw: string | null, can: Offer[], view: WorldView, now: Date = new Date()): Validated {
  if (!raw) return { decision: null, why: 'no answer came back' }
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return { decision: null, why: 'the answer was not JSON' }
  let r: Record<string, unknown>
  try {
    r = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>
  } catch {
    return { decision: null, why: 'the answer was not JSON' }
  }
  // a plain name, or the whole action object: both are read the same way
  const actionRaw: Record<string, unknown> =
    typeof r.action === 'string'
      ? { name: r.action }
      : r.action && typeof r.action === 'object'
        ? (r.action as Record<string, unknown>)
        : {}
  const said = typeof actionRaw.name === 'string' ? actionRaw.name.trim().toLowerCase() : ''
  let name = said
  let offer = can.find((o) => o.name === name)
  let fromSentence: string | null = null
  if (!offer && said) {
    // "walk to the desk" is still a walk, and the place goes into the parameters
    const first = said.split(/\s+/)[0]
    const loose = can.find((o) => o.name === first) ?? can.find((o) => said.includes(o.name))
    if (loose) {
      offer = loose
      name = loose.name
      const m = said.match(/\b(?:to|at|into|towards?)\s+(.+)$/)
      if (m) fromSentence = m[1]
    }
  }
  const f = factsOf(view)
  if (!offer) {
    const names = [...new Set(can.map((o) => o.name))].join(', ')
    const detail = `"${said || 'nothing'}" is not one of the actions you can do now. You can do: ${names}`
    const askedName = askedActionName(said)
    if (askedName) {
      // A real act named at the wrong place is not thrown away. When a walk to a
      // place that offers it is open now, walk there and do it in this block.
      const walks = can.filter((o) => o.name === 'walk' && o.param && String(o.param) !== f.place)
      for (const walkOffer of walks) {
        const dest = String(walkOffer.param)
        const target = offersOf({ ...view, state: { ...view.state, place: dest } }, now)
        if (!target.can.some((o) => o.name === askedName)) continue
        const phrase = wantedPhraseOf(askedName, {}, dest)
        const line = `I wanted to ${phrase}, but I am at ${placeNameOf(f.place)}, so I will walk to ${placeNameOf(dest)}.`
        return {
          decision: {
            consider: words(r.consider, 16),
            notice: words(r.notice, 16),
            interest: '',
            action: 'walk',
            params: { to: dest },
            doing: plainActPhrase('walk', { to: dest }, dest).replace(/^walk\b/i, 'walking'),
            because: line,
            say: line,
            think: words(r.think, 16),
            next: phrase,
            intention: 'keep',
            task: null,
            pace: null,
            wrongPlace: { wanted: askedName, at: f.place, goTo: dest, detail },
            afterWalkAction: askedName,
          },
          why: null,
        }
      }
    }
    const plain = said
      ? plainDroppedLine(askedName || said, {}, f.place)
      : `I had no clear action in mind, but I am at ${placeNameOf(f.place)}, so I did something else.`
    return { decision: null, why: detail, plain }
  }

  const rawParams = (
    actionRaw.params && typeof actionRaw.params === 'object'
      ? actionRaw.params
      : r.params && typeof r.params === 'object'
        ? r.params
        : {}
  ) as Record<string, unknown>
  const params: Record<string, string> = {}
  for (const [k, v] of Object.entries(rawParams)) {
    if (typeof v === 'string' || typeof v === 'number') params[k.toLowerCase()] = String(v)
  }
  if (fromSentence && !params.to && !params.at && !params.place) params.to = fromSentence

  const stalledHere = name === 'walk' ? null : stallOf(view.state, name, f.place, now)
  if (stalledHere) return { decision: null, why: stalledHere.why }
  const recent = view.state.decisions ?? []
  // parameters, per action, checked against the real world
  if (name === 'walk') {
    let to = placeNamed(String(params.to ?? params.place ?? params.at ?? params.what ?? ''))
    if (!to)
      return {
        decision: null,
        why: `walk needs "to" with a real place in it: ${YARD_PLACES.map((p) => p.name).join(', ')}`,
      }
    if (to === f.place) return { decision: null, why: `you are already at ${String(params.to ?? params.at)}` }
    if (!can.some((o) => o.name === 'walk' && (!o.param || o.param === to))) {
      // A walk is still the act he chose. When the list offers only another
      // walk now (for example the forced walk to real work), the walk keeps
      // that offered real place instead of letting the whole answer fall.
      const offeredWalks = can.filter((o) => o.name === 'walk' && o.param && o.param !== f.place)
      const picked = offeredWalks.length === 1 ? offeredWalks[0] : null
      const pickedKey = picked ? placeNamed(String(picked.param ?? '')) : ''
      if (!pickedKey)
        return {
          decision: null,
          why: `a walk to ${YARD_PLACES.find((p) => p.key === to)?.name ?? to} is not offered now. Choose a place on the list`,
        }
      to = pickedKey
    }
    params.to = to
    // walking back and forth is not work either
    const last = recent.slice(-2)
    if (last.length === 2 && last.every((d) => d.action === 'walk' && d.params?.to === to))
      return { decision: null, why: `you have just walked to ${to} and away from it. Do something where you are` }
  }
  if (name === 'paint') {
    // the subject is not a map list any more: any short thing from his own
    // inside is accepted, and the easel's chooser turns it into a real shelf
    // record (or chooses from his shelves when the answer left it empty)
    const subject = String(params.subject ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .slice(0, 60)
    if (subject.split(' ').filter(Boolean).length > 8)
      return { decision: null, why: 'paint needs a short subject, eight words at most' }
    params.subject = subject
    // his own word for what he painted, never a title the code made up
    params.title = words(params.title, 4) || subject
  }
  let lookTargetRepaired = false
  if (name === 'look') {
    const wanted = String(params.at ?? '').trim()
    let thing = thingNamed(f, wanted)
    if (!thing) {
      // His act is his choice. A name that is not on the offered list is a
      // sentence fault, not a reason to drop the look. Keep the look on the
      // nearest real thing he is at, or leave the target plain for
      // "what is in front of me".
      lookTargetRepaired = true
      const last = recent.slice(-2)
      const repeats = (t: (typeof f.things)[number]): boolean =>
        last.length === 2 && last.every((d) => d.action === 'look' && d.params?.at === t.name)
      const nearest = f.things.find((t) => !repeats(t)) ?? f.things[0] ?? null
      if (nearest) {
        thing = nearest
        params.at = nearest.name
      } else {
        params.at = ''
      }
    } else {
      params.at = thing.name
    }
    // repeat work: the same explicit look, twice running, is refused. This is
    // what keeps a quiet night from turning into the same sentence five times.
    // A repaired unoffered name picked the nearest real thing above instead.
    if (!lookTargetRepaired) {
      const last = recent.slice(-2)
      if (last.length === 2 && last.every((d) => d.action === 'look' && d.params?.at === params.at))
        return { decision: null, why: `you have looked at ${params.at} twice running. Do something else with it, or look at something else` }
    }
  }
  if (name === 'write') {
    if (journalHasBlockEntry(view.state, now.toISOString()))
      return { decision: null, why: 'this part of the day already has its one journal line. Leave the pencil down until the next part' }
    params.words = words(params.words ?? params.text, 40)
    if (params.words.split(' ').length < 6) return { decision: null, why: 'write needs "words", a sentence or two, 12 to 40 words' }
    const same = recent.slice(-3).some((d) => d.action === 'write' && flat(d.params?.words ?? '') === flat(params.words))
    if (same) return { decision: null, why: 'you have just written that line. Write something new, or do something else' }
  }
  if (name === 'lookup') {
    const query = flat(String(params.query ?? params.words ?? params.what ?? ''))
    if (!query) return { decision: null, why: 'lookup needs "query": what to look up at the computer' }
    if (lookupCapReached(view.state, now)) return { decision: null, why: LOOKUP_CAP_WHY }
    if (lookupRepeatsWonder(view.state, query, String(params.question ?? ''), now, true))
      return { decision: null, why: `lookup repeats "${query}", something you already looked up in the last six hours. Choose a different thing to look up` }
    params.query = query
  }
  if (name === 'page') {
    params.words = words(params.words ?? params.text, 90)
    params.title = words(params.title, 4)
    if (!params.title) return { decision: null, why: 'page needs a "title" of three words or so' }
    if (params.words.split(' ').length < 30) return { decision: null, why: 'page needs "words", 40 to 90 words of your own' }
  }
  if (name === 'pin') {
    params.words = words(params.words ?? params.text, 20)
    if (params.words.split(' ').length < 3) return { decision: null, why: 'pin needs "words", one short line for the person' }
    // the board is not a second copy of his mouth, nor of his journal
    if (sameSentence(flat(params.words), flat(String(r.narration ?? ''))))
      return {
        decision: null,
        why: 'the line for the board is the sentence you are saying out loud. Put a different line on the board, or pin nothing',
      }
    const pinned = recent.slice(-3).some((d) => d.action === 'pin' && flat(d.params?.words ?? '') === flat(params.words))
    if (pinned) return { decision: null, why: 'that line is already on the board from a moment ago' }
  }
  if (name === 'ask') {
    params.words = words(params.words ?? params.text, 16)
    const kind = String(params.kind ?? 'thing').toLowerCase()
    params.kind = ['thing', 'change', 'permission'].includes(kind) ? kind : 'thing'
    if (params.words.split(' ').length < 2) return { decision: null, why: 'ask needs "words", what you want, plainly' }
    // the question itself: ONE plain question, so the answer can be his own words
    params.question = words(params.question, 20)
    if (!params.question)
      return {
        decision: null,
        why: 'the ask needs "question": one plain question, 20 words or fewer, ending with a question mark, starting with how, what, why or where',
      }
    if (!isOpenQuestion(params.question))
      return {
        decision: null,
        why: `the ask needs one plain question. "${params.question}" is not it: one sentence, a question mark at the end, twenty words at most, starting with how, what, why or where. Not a paragraph about asking, not a yes or no question`,
      }
    const low = params.words.toLowerCase()
    if (f.openAsks.some((t) => t === low)) return { decision: null, why: 'you already have a question open with the person' }
    if (f.refusedAsks.some((t) => t === low)) return { decision: null, why: 'the person said no to that in the last week' }
    // The strip and the note say what he is really doing: writing one question.
    // The instruction to ask is never shown back to him or to the person.
    r.doing = 'writing one question for the person'
  }
  if (name === 'plant') {
    params.seed = words(params.seed ?? params.words ?? params.what, 4)
    if (!params.seed) return { decision: null, why: 'plant needs "seed", what you are putting in the pot, four words or fewer' }
  }
  if (name === 'wonder') {
    params.what = cleanWonderWhat(words(params.what ?? params.subject ?? params.thing, 6))
    params.question = words(params.question ?? '', 22)
    if (!params.question)
      return {
        decision: null,
        why: 'the wonder needs "question": one plain curious question a robot would ask, one sentence, ending with a question mark, 22 words or fewer, joined to something real from the last day',
      }
    if (isOutsideWorldScienceQuestion(params.question) || isWorldScienceTopicName(params.what))
      return {
        decision: null,
        why: 'the wonder is about a real-world fact, not your own world. Take a real-world question to the internet cafe lookup at the computer. A wonder is about something in your yard, your map, your paintings or your own life',
      }
    if (!params.what)
      return {
        decision: null,
        why: 'the wonder needs "what": one real thing from your thoughts, what you read, Corbin\'s words, a memory, something you liked or imagined, your mood, the sky and time of day, or something near you',
      }
    const qFault = wonderQuestionFault(view.state, params.question, now, { what: params.what, fromDay: words(params.fromDay ?? '', 20) })
    if (qFault)
      return {
        decision: null,
        why: qFault.startsWith('the wonder repeats')
          ? `the wonder repeats a question from the last 14 days. ${qFault}`
          : qFault.startsWith('the wonder cannot be only about a place') || qFault.startsWith('the wonder needs a real thing')
            ? `the wonder is about an old thing only. ${qFault}`
            : `the wonder needs a real question: ${qFault}`,
      }
    if (recentWonderOf(view.state, params.what, now))
      return {
        decision: null,
        why: `the wonder is about "${params.what}", and you already wondered about it recently. Choose a different thing to wonder about, and ask one real question about that thing`,
      }
    if (lookupRepeatsWonder(view.state, params.what, params.question, now, true))
      return {
        decision: null,
        why: `the wonder repeats "${params.what}", a question you already looked up recently. Choose a different thing to wonder about`,
      }
    if (wonderIsHereThing(view.state, params.what, view.state.place))
      return {
        decision: null,
        why: `the wonder is about "${params.what}", the place you are standing at or the thing under you. Choose a different thing to wonder about`,
      }
    const wPlace = wonderPlaceOf(params.what)
    if (placeAllDone(view.state, wPlace, now))
      return {
        decision: null,
        why: `the wonder is about "${params.what}", and you have just done every action at ${wPlace}. Choose a different thing to wonder about`,
      }
  }
  if (name === 'water') {
    // nothing to choose: the pot is the only thing here to water
  }
  if (name === 'use') {
    const target = flat(String(params.what ?? ''))
    const built = builtOf(view.state)
    const hit = built.find((w) => {
      const spec = buildOf(w.build)
      if (!spec) return false
      const bare = flat(spec.name.replace(/^a /, ''))
      return bare === target || bare.includes(target) || target.includes(bare) || target === spec.key
    })
    const spec = hit ? buildOf(hit.build) : null
    if (!spec)
      return {
        decision: null,
        why: `\"${String(params.what ?? 'that')}\" is not something you have built. You have: ${
          built.length ? built.map((w) => buildOf(w.build)?.name ?? w.text).join(', ') : 'nothing yet'
        }`,
      }
    params.what = spec.name.replace(/^a /, 'the ')
  }
  if (name === 'follow') {
    const thing = thingNamed(f, String(params.at ?? ''))
    if (!thing)
      return {
        decision: null,
        why: `follow needs "at" with a thing you can see: ${f.things.slice(0, 5).map((t) => t.name).join(', ')}`,
      }
    params.at = thing.name
  }
  // The acts that change his yard need words of his own. act.ts refuses one with
  // no reason, and a pick that is refused came back as a walk ("because the other
  // thing could not be done"), so the same check stands here, before the act:
  // six of the twenty-one walks in the 02:31 window were these refusals.
  if (name === 'build' || name === 'dig' || name === 'mend' || name === 'shift' || name === 'sow') {
    const why = flat(String(params.why ?? params.because ?? ''))
    if (why.split(' ').filter(Boolean).length < 2)
      return { decision: null, why: `${name} needs "why": your own reason, two words or more` }
    params.why = why
    if (name === 'sow') {
      params.seed = words(params.seed ?? params.what ?? params.words, 4)
      if (!params.seed) return { decision: null, why: 'sow needs "seed": what you are putting in the ground, four words or fewer' }
    } else {
      params.what = flat(String(params.what ?? ''))
      if (!params.what) return { decision: null, why: `${name} needs "what": the thing it is about` }
      if ((name === 'mend' || name === 'shift') && !changeReasonOf(view.state, name, now))
        return { decision: null, why: `there is no real reason in your state for ${name} just now. Choose another act` }
    }
  }
  if (name === 'settle') {
    const why = flat(String(params.why ?? ''))
    if (why.split(' ').filter(Boolean).length < 2)
      return { decision: null, why: 'settle needs "why": your own reason, two words or more' }
  }

  if (name === 'think') {
    params.question = words(params.question, 12)
    if (params.question.split(' ').length < 3) return { decision: null, why: 'think needs "question", something you want to work out' }
    // the same question turned over again is not a new thought
    const q = flat(params.question)
    const again = recent.slice(-3).some((d) => d.action === 'think' && sameSentence(q, flat(d.params?.question ?? '')))
    if (again)
      return { decision: null, why: `you have just turned over "${params.question}". Let it sit, or do something with it` }
  }

  // The shape of what he has really done: an act does not come back inside his
  // last five, and a pair does not take turns. The yard already offers only what
  // is new, so this is the second gate: an answer that repeats is refused here,
  // before anything happens in the world.
  const shapeWhy = refuseReason(
    realActs(view.state),
    name,
    String(params.to ?? params.subject ?? params.at ?? params.what ?? ''),
  )
  if (shapeWhy) return { decision: null, why: `that act was just done. ${shapeWhy}` }

  // His act is his choice. A narration that names an old place or carried
  // thing is repaired to the act he chose now; only an act he cannot do at all
  // is dropped, at the action check above. A walk keeps its real destination.
  const rawSay = words(r.narration, 20)
  let say = rawSay
  let sayRepaired = false
  let sayOriginal = ''
  const actOffer =
    name === 'walk'
      ? can.find((o) => o.name === 'walk' && (!o.param || o.param === params.to)) ?? offer
      : offer
  const tryRepairSay = (): boolean => {
    const fixed = narrationForAct(name, params, String(view.state.place ?? ''), actOffer?.label ?? '')
    if (!fixed || !sayFitsAct(name, params, fixed)) return false
    if (!sayRepaired) sayOriginal = rawSay || say
    say = fixed
    sayRepaired = true
    return true
  }
  if (!say || !sayFitsAct(name, params, say)) {
    if (!tryRepairSay())
      return { decision: null, why: `narration must describe the act you are doing now (${name}), not a different or later thing: "${say}"` }
  }
  // A look whose named target was not offered keeps the look. Repair the
  // sentence to the real thing here, in first person present, and keep the
  // model's words in sayOriginal.
  if (lookTargetRepaired) tryRepairSay()
  const targetSayPlace = name === 'walk' ? singlePlaceOf(String(params.to ?? '')) : ''
  if (targetSayPlace && singlePlaceOf(say) && singlePlaceOf(say) !== targetSayPlace) tryRepairSay()
  let think = words(r.think, 20)
  if (think && sameSentence(think, say)) think = ''

  // the thread: a request, or a change of direction, carries on what he was
  // thinking. A new subject out of nowhere is not a thought, it is a reset.
  // An old thought from hours ago is not the current thread and must not block
  // a fresh choice grounded in what he sees and feels now.
  const thread = (view.state.thoughtLog ?? [])
    .slice(-2)
    .filter((t) => {
      const at = Date.parse(String(t.at ?? ''))
      return !Number.isFinite(at) || now.getTime() - at <= THREAD_FRESH_MS
    })
  const turning = name === 'ask' || String(r.intention).toLowerCase() === 'change'
  const threadLine = think || words(r.consider, 16)
  if (turning && thread.length && threadLine && !thread.some((t) => shares(threadLine, t.text))) {
    const last = thread[thread.length - 1].text
    return {
      decision: null,
      why: `that starts a new subject. What you were thinking was: "${last}". Carry that thought on, in your own words`,
    }
  }

  const taskRaw = (r.task && typeof r.task === 'object' ? r.task : null) as Record<string, unknown> | null
  const taskTitle = words(taskRaw?.title, 5)
  const step = Number(taskRaw?.step)
  const of = Number(taskRaw?.of)
  const likeRaw = r.liked && typeof r.liked === 'object' ? (r.liked as Record<string, unknown>) : null
  const likeWords = words(likeRaw?.words, 8)
  const likeKind = LIKE_KINDS.includes(likeRaw?.kind as LikeKind) ? (likeRaw?.kind as LikeKind) : null
  const liked = likeKind && likeWords ? { kind: likeKind, words: likeWords } : null
  let settledBecause = chooseBecause(view.state, name, offer, words(r.because, 14), now)
  let walkPlace = name === 'walk' ? singlePlaceOf(String(params.to ?? '')) : ''
  if (walkPlace && singlePlaceOf(settledBecause.because) && singlePlaceOf(settledBecause.because) !== walkPlace) {
    settledBecause = { ...settledBecause, because: plainBecauseFor(name, params, walkPlace) }
  }
  // One real thing per look or examine: say, because and the named thing must
  // agree. For a look, a mismatch repairs the sentence to the real thing he is
  // at and never drops his act. An examine with two named things is still
  // refused before the act.
  if (name === 'examine' || name === 'look') {
    const objInLine = (line: string): string => {
      const m = String(line ?? '').match(/\b(?:look(?:ing)?\s+(?:closely\s+)?at|look(?:ing)?\s+at|examin(?:e|ing)|study(?:ing)?|watch(?:ing)?|see(?:ing)?)\s+((?:the|a|an)\s+[a-z][a-z -]{1,35}?)(?=\s+(?:in|at|on|with|from|and|for|to)\b|[.,;!?]|$)/i)
      return (m?.[1] ?? '').trim().toLowerCase().replace(/^the\s+/, '')
    }
    const paramObj = String(params.what ?? params.at ?? params.target ?? params.subject ?? '').trim().toLowerCase().replace(/^the\s+/, '')
    if (name === 'look') {
      const sayObj = objInLine(say)
      const becauseNow = (): string => objInLine(settledBecause.because)
      const oldBecause = becauseNow()
      if (
        (paramObj && oldBecause && oldBecause !== paramObj) ||
        (oldBecause && sayObj && oldBecause !== sayObj)
      ) {
        settledBecause = { ...settledBecause, because: plainBecauseFor(name, params, String(view.state.place ?? '')) }
      }
      const nowSay = objInLine(say)
      const nowBecause = becauseNow()
      if (
        (paramObj && nowSay && nowSay !== paramObj) ||
        (nowSay && nowBecause && nowSay !== nowBecause)
      ) {
        if (!tryRepairSay())
          return { decision: null, why: `narration must describe the act you are doing now (${name}): "${say}"` }
      }
      if (paramObj && becauseNow() && becauseNow() !== paramObj)
        settledBecause = { ...settledBecause, because: plainBecauseFor(name, params, String(view.state.place ?? '')) }
    } else {
      const sayObj = objInLine(say)
      const becauseObj = objInLine(settledBecause.because)
      const one = paramObj || sayObj || becauseObj
      if (sayObj && becauseObj && sayObj !== becauseObj)
        return { decision: null, why: `say and because name different things (${sayObj} and ${becauseObj}). Use one real thing for this act` }
      if (one && paramObj && ((sayObj && sayObj !== paramObj) || (becauseObj && becauseObj !== paramObj)))
        return { decision: null, why: `say and because must name the same real thing (${paramObj}) that you look at` }
    }
  }
  // One place per decision: say and because name the same place, and a walk
  // names its real destination. A disagreement is refused before the act.
  const sayPlace = singlePlaceOf(say)
  const becausePlace = singlePlaceOf(settledBecause.because)
  if (walkPlace && ((sayPlace && sayPlace !== walkPlace) || (becausePlace && becausePlace !== walkPlace))) {
    if (!tryRepairSay()) return { decision: null, why: `this walk reaches the ${walkPlace}; name the ${walkPlace} in say and because, not another place` }
  } else if (sayPlace && becausePlace && sayPlace !== becausePlace) {
    return { decision: null, why: `say and because name different places (${sayPlace} and ${becausePlace}). Use one place for this act` }
  }
  // An act serving the open project step names that step's real place.
  const openProject = openProjectOf(view.state)
  if (openProject) {
    const openStep = openProject.steps.find((s) => s && !s.done)
    const stepPlace = openStep ? projectPlaceOf(openProject) : ''
    if (openStep && stepPlace && projectStepFits(openProject, name)) {
      const picked = singlePlaceOf(params.to) || singlePlaceOf(params.what) || singlePlaceOf(params.subject) || sayPlace || becausePlace
      if (picked && picked !== stepPlace)
        return { decision: null, why: `the open project step "${openStep.text}" is in the ${stepPlace}. Name the ${stepPlace} in the act, say and because` }
    }
  }
  const planChoiceRaw = String(r.plan_choice ?? '').trim().toLowerCase()
  const planChoice = ['follow', 'break', 'revise', 'drop', 'add'].includes(planChoiceRaw)
    ? (planChoiceRaw as Chosen['planChoice'])
    : undefined
  const planWhy = words(r.plan_why ?? r.plan_because, 22)
  const planPartRaw =
    r.plan_part && typeof r.plan_part === 'object' ? (r.plan_part as Record<string, unknown>) : null
  const planPartAt = words(planPartRaw?.at, 6)
  const planPartWhat = words(planPartRaw?.what, 14)
  const planPartWhy = words(planPartRaw?.why, 22)
  const planPart =
    planPartAt || planPartWhat || planPartWhy
      ? {
          ...(planPartAt ? { at: planPartAt } : {}),
          ...(planPartWhat ? { what: planPartWhat } : {}),
          ...(planPartWhy ? { why: planPartWhy } : {}),
        }
      : undefined
  const wantRaw = r.want && typeof r.want === 'object' ? (r.want as Record<string, unknown>) : null
  const wantText = words(wantRaw?.text, 16)
  const wantWhy = words(wantRaw?.why, 18)
  const wantAsk = words(wantRaw?.ask, 20)
  const want = wantText && wantWhy ? { text: wantText, why: wantWhy, ...(wantAsk ? { ask: wantAsk } : {}) } : undefined
  const projectRaw = r.project && typeof r.project === 'object' ? (r.project as Record<string, unknown>) : null
  const projectName = words(projectRaw?.name, 8)
  const projectLine = words(projectRaw?.line, 24)
  const projectSteps = Array.isArray(projectRaw?.steps)
    ? projectRaw!.steps.map((s) => words(s, 16)).filter(Boolean).slice(0, 3)
    : []
  const projectKind = words(projectRaw?.kind, 4).toLowerCase()
  const project =
    projectName && projectLine && projectSteps.length
      ? { name: projectName, line: projectLine, steps: projectSteps, ...(projectKind ? { kind: projectKind } : {}) }
      : undefined
  const projectDrop = words(r.project_drop ?? r.projectDrop, 24)
  const decision: Chosen = {
    consider: words(r.consider, 16),
    notice: words(r.notice, 16),
    interest: words(r.interest, 12),
    action: name,
    params,
    doing: lookTargetRepaired
      ? plainActPhrase('look', params, String(view.state.place ?? '')).replace(/^look\b/i, 'looking')
      : words(r.doing, 10) || offer.label,
    because: settledBecause.because,
    say,
    ...(sayRepaired ? { sayRepaired: true, sayOriginal } : {}),
    think,
    next: words(r.next_intention, 12),
    pace: String(r.pace).toLowerCase() === 'short' || String(r.pace).toLowerCase() === 'deep' || String(r.pace).toLowerCase() === 'normal'
      ? (String(r.pace).toLowerCase() as ThoughtLimit)
      : null,
    intention: String(r.intention).toLowerCase() === 'change' ? 'change' : 'keep',
    task:
      taskTitle && Number.isFinite(step) && Number.isFinite(of)
        ? { title: taskTitle, step: Math.max(1, Math.round(step)), of: Math.max(1, Math.min(20, Math.round(of))) }
        : null,
    liked,
    ...(planChoice ? { planChoice } : {}),
    ...(planWhy ? { planWhy } : {}),
    ...(planPart ? { planPart } : {}),
    ...(want ? { want } : {}),
    ...(project ? { project } : {}),
    ...(projectDrop ? { projectDrop } : {}),
  }
  return { decision, why: null }
}

export type Decided = {
  chosen: Chosen | null
  /** why the second try failed, when it did */
  why: string | null
  calls: ModelCall[]
  /** the raw answer of the last call, for the record */
  raw: string | null
  /** a plain first-person line for the feed when the answer is not used */
  plain?: string
  /** the act name the model asked for, kept for the internal trace */
  asked?: string
}

/**
 * Ask for one decision, and ask once more if the answer cannot be executed.
 * Every call is logged with the model, the time and the tokens.
 */
export async function decide(args: {
  system: string
  observation: string
  can: Offer[]
  cannot: Cannot[]
  view: WorldView
}): Promise<Decided> {
  const calls: ModelCall[] = []
  let why: string | null = null
  let raw: string | null = null
  // When the one open offer is his own request, ask for it in a short, focused
  // prompt. The long yard prompt buries it, and a weak model answers with an
  // old habit like "look" instead of naming the thing it wants. The words are
  // still the model's own; nothing is written for him.
  const onlyRequest = args.can.length === 1 && args.can[0]?.name === 'request'
  const focusObs = args.observation.split('\n').slice(0, 8).join('\n').slice(0, 1400)
  const requestSystem = `You are Rivet, a small robot who lives in a yard with a house, a porch, a garden bed, a pond with a footbridge and reeds, a jetty, a seat by the water, a big tree, a workbench corner, an art studio, a journaling desk, a sandbox and a statue. You may ask your yard for one small real thing you want, in your own words. Answer with JSON only, exactly this shape: {"consider":"one short thought","notice":"what you see now","interest":"","action":{"name":"request","params":{"text":"the thing you want, in your own words, eighteen words or fewer, a real thing in your yard"}},"doing":"writing one request for his yard","because":"I want something real in my yard","narration":"I am asking my yard for one small thing","think":"one short thought","next_intention":""}. The action name MUST be "request". params.text must name one real thing in your yard, not a question, no question mark, and nothing asked of the person.`

  // One ask, one answer. The one exception is the question he puts to the
  // person: if the line is not one plain question it is asked for once more,
  // in one more call, because a paragraph cannot be answered. Any other answer
  // that cannot be used is refused here, and the loop fills the rest of the
  // block from what the yard really offers.
  for (let attempt = 1; attempt <= 2; attempt++) {
    const ask = onlyRequest
      ? attempt === 1
        ? `${focusObs}\n\nWrite his one request now, in his own words.`
        : `${focusObs}\n\nOne thing was wrong with your answer: ${why ?? 'it was not usable'}. Answer again with JSON only. The action name must be exactly "request" and params.text must be one short real thing in his yard, no question mark.`
      : attempt === 1
        ? args.observation
        : /^the (?:wonder needs|wonder is about|wonder repeats)/.test(why ?? '')
          ? `${args.observation}\n\nOne thing was wrong with your answer: ${/^the wonder (?:is about|needs "what"|repeats)/.test(why ?? '') ? `${why}. ` : ''}if you choose wonder, name one real thing in params.what and put ONE plain question a curious robot would ask in params.question: one sentence, 22 words or fewer, ending with a question mark, joined to a real thing from the last day (your bean, the sandbox, a painting judged bad, the edge of the map, Corbin not answering). It must be answerable by Corbin or by a test you could run yourself. Never a bare place-only question, never "I want to know more about", never a feathered animal, never a question asked in the last 14 days. Answer the same way again.`
          : `${args.observation}\n\nOne thing was wrong with your answer, and it was the question: it must be ONE plain question, one sentence, twenty words at most, ending with a question mark, starting with how, what, why or where. Answer the same way again, with that question right.`
    const call = await askNvidia(onlyRequest ? requestSystem : args.system, ask, 'decision')
    calls.push(call)
    logCall(call, attempt)
    if (!call.text) {
      why = call.error ?? 'no words'
      continue
    }
    raw = call.text
    const seen = validate(call.text, args.can, args.view)
    if (seen.decision) return { chosen: seen.decision, why: null, calls, raw }
    why = seen.why
    console.log(`::warning::decision refused: ${why}`)
    // only a broken question is worth a second call, and one broken wonder
    // question (or a repeated wonder about the same thing). His own request
    // gets one retry too.
    if (!onlyRequest && !/^the (?:ask|wonder) needs|^the wonder (?:is about|repeats)/.test(why)) break
  }

  const info = rawAnswerOf(raw)
  const askedName = askedActionName(info.said)
  const askedSafe = info.said ? askedName || info.said.replace(/[^a-z0-9 ]/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) : ''
  const placeKey = String(args.view.state.place ?? '')
  const plain = askedSafe
    ? plainDroppedLine(askedSafe, info.params, placeKey)
    : `I had no clear action in mind, but I am at ${placeNameOf(placeKey)}, so I did something else.`
  return { chosen: null, why: why ?? 'no usable answer', calls, raw, plain, ...(askedSafe ? { asked: askedSafe } : {}) }
}

/** One line per call, with no credential anywhere near it. */
function logCall(call: ModelCall, attempt: number): void {
  const tokens = call.tokens ? `, ${call.tokens.in} in / ${call.tokens.out} out` : ''
  console.log(
    `call ${attempt}: ${call.model ?? 'no model'} ${call.ms} ms${tokens}, ` +
      `${call.text ? `${call.text.length} chars` : `no words (${call.error ?? 'quiet'})`}`,
  )
}

import { SPOTS, type SpotKey } from '../../shared/zoo'
import type { CreatureState } from '../../shared/types'
import { THINGS } from '../../shared/yard'
import { SUBJECT_KEYS } from '../../shared/subjects'
import { kindOf, type LineKind } from '../../shared/lines'
import { greetingAnswer, questionAnswer, talkAnswer } from '../../shared/answers'
import { askNvidia } from './model'
import { placeForSit, placeInText, placeLabelOf } from '../../shared/places'
import { cleanLookupQuery } from '../../shared/lookup'

/**
 * What the person really asked for, read from the way a person talks.
 *
 * Corbin writes like a person: "hey why don't you go paint a dog", "go sit on
 * the bench", "how do you feel about this island would you like anything
 * added", "think about this". A question can be a command, and a joke or a hint
 * is still a wish. Fixed phrases are not enough for that, so this is one cheap
 * model call: it reads the line and returns the act, never a sentence about the
 * act. Everything it returns is checked against the yard before he does it.
 */

export type IntentAct =
  | 'walk'
  | 'sit'
  | 'paint'
  | 'lookup'
  | 'look'
  | 'think'
  | 'answer'
  | 'pin'
  | 'plant'
  | 'water'
  | 'pick'
  | 'write'
  | 'pots'
  | 'lap'
  | 'stop'
  | 'carve'
  | 'cairn'
  | 'pinmark'
  | 'floatboat'
  | 'skipstone'
  | 'tendfire'
  | 'weave'
  | 'hangswing'
  | 'hangfeeder'
  | 'touchwater'
  | 'sweepflags'

const ACTS: IntentAct[] = ['walk', 'sit', 'paint', 'lookup', 'look', 'think', 'answer', 'pin', 'plant', 'water', 'pick', 'write', 'pots', 'lap', 'stop', 'carve', 'cairn', 'pinmark', 'floatboat', 'skipstone', 'tendfire', 'weave', 'hangswing', 'hangfeeder', 'touchwater', 'sweepflags']

/**
 * What kind of line the person wrote.
 *
 * - `command`: do the thing, and nothing is said back beyond his own line at once.
 * - `question`: no act, one real answer in the chat.
 * - `talk`: no act, one short plain line back.
 * - `mixed`: do the thing, and say one short line about it.
 */
export type IntentKind = 'command' | 'question' | 'talk' | 'mixed'

/** One real step of a command. A line that names two places has two steps. */
export type IntentStep = { act: IntentAct; place?: SpotKey; subject?: string; what?: string }

export type Intent = {
  /** the kind of line: a command, a question, talk, or a command with a word */
  kind: IntentKind
  /** every real step, in the order the line names them, at most three */
  steps?: IntentStep[]
  act: IntentAct
  /** a real place key, when the act needs one */
  place?: SpotKey
  /** a subject the easel can paint */
  subject?: string
  /** a thing in the yard, for a look */
  what?: string
  /** his own line back to the person, for talk */
  reply?: string
  /** one plain thought he really has about it */
  thought?: string
  /** one plain sentence about the real thing, for the bulletin */
  note?: string
  /** what he is doing, in a few words, for the strip */
  doing: string
}

const spotKeys = SPOTS.map((s) => s.key)
const spotList = SPOTS.map((s) => `${s.key} (${s.label})`).join(', ')

const clean = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''

const sentenceEnd = (v: string): string => v.replace(/[\s,;:]+$/, '')

/**
 * The intent out of the model's answer, checked against the yard.
 *
 * A line that names a place the yard does not have, or an act the yard does not
 * do, is not used. Nothing is guessed here: a bad answer returns null and the
 * caller falls back to the words themselves.
 */
export function parseIntent(raw: string): Intent | null {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  let body: Record<string, unknown>
  try {
    body = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>
  } catch {
    return null
  }
  const act = clean(body.act, 20).toLowerCase() as IntentAct
  if (!ACTS.includes(act)) return null

  const placeRaw = clean(body.place, 30).toLowerCase()
  const place =
    act === 'lookup'
      ? ('netcafe' as SpotKey)
      : (spotKeys.find((k) => k === placeRaw) ?? (placeRaw ? spotKeys.find((k) => placeRaw.includes(k)) : undefined))
  const subjectRaw = clean(body.subject, 30).toLowerCase()
  const subject = SUBJECT_KEYS.find((k) => k === subjectRaw) ?? SUBJECT_KEYS.find((k) => subjectRaw.includes(k))
  const lookupQuery = cleanLookupQuery(clean(body.what, 160) || clean(body.subject, 160) || clean((body as Record<string, unknown>).query, 160))
  const whatRaw = clean(body.what, 40)
  const stepWhat = Array.isArray(body.steps) && (body.steps as Record<string, unknown>[]).some((st) => Boolean(clean(st?.what, 40)))
  const reply = sentenceEnd(clean(body.reply, 200))
  const thought = sentenceEnd(clean(body.thought, 180))
  const note = sentenceEnd(clean(body.note, 120))
  const doing = clean(body.doing, 80)

  // talk with no words is not an answer: the caller falls back
  if (act === 'answer' && !reply) return null
  // a paint with no subject he can paint is not a paint, unless the reading
  // carries the named thing in what (the sky, a bag, a bean row)
  if (act === 'paint' && !subject && !whatRaw && !stepWhat) return null

  // The kind, read from the answer; when the answer does not say it, the line
  // itself decides: nothing to do with words is talk, nothing to do with a
  // question mark is a question, a thing to do with a line back is mixed, and a
  // thing to do alone is a command.
  const kindRaw = clean(body.kind, 12).toLowerCase() as IntentKind
  const KINDS: IntentKind[] = ['command', 'question', 'talk', 'mixed']
  const kind: IntentKind = KINDS.includes(kindRaw)
    ? kindRaw
    : act === 'answer'
      ? /\?/.test(reply) || /\bwhat\b|\bhow\b|\bwhy\b|\bwhen\b|\bwhere\b|\bdo you\b|\bwould you\b/i.test(reply)
        ? 'question'
        : 'talk'
      : reply
        ? 'mixed'
        : 'command'

  // A command can name two places in one line: "goto the house and sit on the
  // porch" is a walk and then a sit. Every step is checked against the yard the
  // same way the single act is, and a bad step is dropped, never guessed at.
  const rawSteps = Array.isArray(body.steps) ? (body.steps as Record<string, unknown>[]) : []
  const steps: IntentStep[] = rawSteps
    .slice(0, 3)
    .map((st) => {
      const a = clean(st?.act, 20).toLowerCase() as IntentAct
      if (a === 'lookup') {
        const q = cleanLookupQuery(clean(st?.what, 160) || clean(st?.query, 160) || clean(st?.subject, 160))
        return { act: 'lookup' as IntentAct, place: 'netcafe' as SpotKey, what: q }
      }
      const pRaw = clean(st?.place, 30).toLowerCase()
      const p = spotKeys.find((k) => k === pRaw) ?? (pRaw ? spotKeys.find((k) => pRaw.includes(k)) : undefined)
      const sRaw = clean(st?.subject, 30).toLowerCase()
      const s = SUBJECT_KEYS.find((k) => k === sRaw) ?? SUBJECT_KEYS.find((k) => sRaw.includes(k))
      return { act: a, place: p, subject: s, what: clean(st?.what, 40) }
    })
    .filter((st) => ACTS.includes(st.act) && st.act !== 'answer')
  // With no steps given, a command is one step: the act it named.
  const whatNow = act === 'lookup' ? lookupQuery : whatRaw
  const allSteps: IntentStep[] = steps.length ? steps : kind === 'command' || kind === 'mixed' ? [{ act, place, subject, what: whatNow }] : []

  const doingOf: Record<IntentAct, string> = {
    walk: place ? `walking to ${spotListOf(place)}` : 'walking out into the yard',
    sit: place ? `sitting at ${spotListOf(place)}` : 'sitting down',
    paint: `painting ${subject ?? 'a picture'} at the easel`,
    lookup: lookupQuery ? `looking up ${lookupQuery} on the computer at the internet cafe` : 'looking something up on the computer at the internet cafe',
    look: place ? `looking around ${spotListOf(place)}` : 'looking at something closely',
    think: 'standing still, turning it over',
    answer: 'answering him in the chat',
    pin: 'pinning a line on the board',
    plant: 'planting a seed',
    water: 'watering the plants',
    pick: 'picking what is ripe',
    write: 'writing in his journal at the desk',
    pots: 'checking the pots, one after another',
    lap: 'walking one lap of the yard',
    stop: 'stopping what he was doing',
    carve: 'whittling a small piece at the workbench',
    cairn: 'building the cairn at the loose stones',
    pinmark: 'pinning a card on the notice board',
    floatboat: 'floating a leaf boat from the jetty',
    skipstone: 'skipping a stone from the jetty',
    tendfire: 'tending the fire pit',
    weave: 'weaving a small mat from the reeds',
    hangswing: 'hanging a swing on the big tree',
    hangfeeder: 'hanging a bird feeder on the big tree',
    touchwater: 'touching the water under the tree',
    sweepflags: 'sweeping the flat stone path',
  }

  return {
    kind,
    steps: allSteps.slice(0, 3),
    act,
    place,
    subject,
    what: whatNow,
    reply: reply || undefined,
    thought: thought || undefined,
    note: note || undefined,
    doing: doing || doingOf[act],
  }
}

const spotListOf = (key: SpotKey): string => SPOTS.find((s) => s.key === key)?.label ?? key

/** The words, flat, for the plain reading of a line. */
const flatWords = (text: string): string => ` ${text.toLowerCase().replace(/[^a-z0-9? ]/g, ' ').replace(/\s+/g, ' ').trim()} `

/**
 * What the words themselves ask for, read without a model.
 *
 * This is the guard against a wrong act. Corbin wrote "go water your plant" and
 * the model read it as a walk to the desk: the water is in the line, so the line
 * decides, and the model's answer is not used for that act.
 */
export function readLine(
  text: string,
  state?: CreatureState,
): { act: IntentAct; place?: SpotKey; subject?: string; what?: string } | null {
  const t = flatWords(text)
  const builtPot = ((state as unknown as { wishes?: { status?: string; build?: string }[] } | undefined)?.wishes ?? []).some(
    (w) => w.status === 'built' && w.build === 'pot',
  )
  if (/\b(touch|dip).*(water|pond)\b/.test(t)) return { act: 'touchwater', place: 'pondtree', what: '' }
  if (/\bwater\b|\bwatering\b|\bwet\b|\bdrink\b/.test(t)) {
    const where = placeInText(text, state)
    return { act: 'water', place: where === 'garden' ? 'garden' : where === 'greenhouse' || builtPot ? 'greenhouse' : 'garden', what: '' }
  }
  if (/\bplant\b|\bseed\b|\bsow\b/.test(t)) {
    const where = placeInText(text, state)
    return { act: 'plant', place: where === 'garden' ? 'garden' : where === 'greenhouse' || builtPot ? 'greenhouse' : 'garden', what: '' }
  }
  if (/\bpick\b|\bharvest\b|\bpull\b.*\b(ripe|bean|tomato|green|greens)\b/.test(t)) {
    const where = placeInText(text, state)
    return { act: 'pick', place: where === 'garden' || where === 'greenhouse' ? where : 'garden', what: '' }
  }
  if (/\bwrite\b|\bnote\b/.test(t)) return { act: 'write', place: 'journal', what: '' }
  if (/\bpot\b|\bpots\b|\bgrow\b/.test(t)) return { act: 'pots', place: 'greenhouse', what: '' }
  if (/\bwhittle\b|\bcarve\b|\bcarving\b/.test(t)) return { act: 'carve', place: 'workbench', what: '' }
  if (/\bcairn\b/.test(t)) return { act: 'cairn', place: 'stones', what: '' }
  if (/\b(pin|paint).*(card|pebble)\b|\b(card|pebble)\b.*\b(board|notice)\b/.test(t)) {
    const park = /\bpark\b/.test(t)
    return { act: 'pinmark', place: park ? 'parkboard' : 'board', what: '' }
  }
  if (/\b(leaf boat|float.*boat|boat)\b/.test(t)) return { act: 'floatboat', place: 'jetty', what: '' }
  if (/\bskip.*stone\b/.test(t)) return { act: 'skipstone', place: 'jetty', what: '' }
  if (/\b(tend|stoke|feed).*(fire|fire pit)\b|\bfire pit\b.*\b(tend|stoke)\b/.test(t)) return { act: 'tendfire', place: 'firepit', what: '' }
  if (/\bweave\b|\bwoven\b|\bmat\b/.test(t)) return { act: 'weave', place: 'reeds', what: '' }
  if (/\b(bird feeder|feeder)\b/.test(t)) return { act: 'hangfeeder', place: 'tree', what: '' }
  if (/\bswing\b/.test(t)) return { act: 'hangswing', place: 'tree', what: '' }
  if (/\bsweep.*(path|flags|stones)\b/.test(t)) return { act: 'sweepflags', place: 'path', what: '' }
  // looking one thing up on the computer at the internet cafe
  if (/\b(look up|lookup|search for|search|read about|find out about|google|read)\b/.test(t)) {
    const query = cleanLookupQuery(text)
    if (query) return { act: 'lookup', place: 'netcafe', what: query }
  }
  if (/\bpaint\b|\bdraw\b|\bpicture\b|\bcanvas\b/.test(t)) {
    const subject = SUBJECT_KEYS.find((k) => t.includes(` ${k} `) || t.includes(` ${k}s `))
    const asked = clean((t.match(/\b(?:paint|draw)\b(.*)$/) ?? [])[1] ?? '', 40)
    return { act: 'paint', place: 'studio', subject, what: subject ? (t.includes(` ${subject} `) ? `a ${subject}` : '') : asked }
  }
  if (/\bsit\b|\brest\b|\bsettle\b/.test(t)) {
    const key = placeForSit(text, state) ?? (t.includes(' bench ') ? 'seat' : undefined)
    return { act: 'sit', place: key ?? 'seat' }
  }
  if (/\blap\b|\bcircuit\b|\baround the yard\b|\bround the yard\b/.test(t)) return { act: 'lap' }
  if (/\b(watch|look|see|check|visit|stand)\b/.test(t)) {
    const key = placeInText(text, state)
    if (key) return { act: 'look', place: key, what: '' }
  }
  if (/\b(go|goto|walk|move|head|take|come|be)\b/.test(t)) {
    const key = placeInText(text, state)
    if (key) return { act: 'walk', place: key, what: '' }
  }
  return null
}

/**
 * The model's reading, checked against the words. A reading that names a place
 * the line does not ask for is thrown away for the words that are really there.
 * A question still stays a question: only a command is re-read.
 */
const asksQuestion = (text: string): boolean => /\?|\b(what|why|how|when|where|who)\b/i.test(text)
const givesOrder = (text: string): boolean => /\b(go|goto|g\s+to|walk|sit|paint|draw|water|plant|check|please|whittle|carve|pin|float|skip|tend|weave|hang|touch|sweep)\b/i.test(text)

/** A command that also asks something is mixed, so the question is not dropped. */
function asMixed(text: string, intent: Intent): Intent {
  if (intent.act !== 'answer' && intent.kind === 'command' && asksQuestion(text) && givesOrder(text))
    return { ...intent, kind: 'mixed' }
  return intent
}

export function fixIntent(text: string, intent: Intent | null, state?: CreatureState): Intent | null {
  if (!intent) return null
  // a remark or a question names no act. "nice painting" is not a walk and not a paint.
  const worded = readLine(text, state)
  if (!givesOrder(text) && !worded) {
    return {
      ...intent,
      kind: asksQuestion(text) ? 'question' : 'talk',
      act: 'answer',
      steps: [],
      reply: intent.reply || seenLine(text),
      doing: 'answering him in the chat',
    }
  }
  if (intent.act === 'answer') {
    const real = readLine(text, state)
    if (!real) return intent
    // a line with a real thing in it is a command, however it was read
    const wrongPlace = intent.kind === 'command' || intent.kind === 'mixed'
    if (!wrongPlace && !/\bgo\b|\bcan you\b|\bwould you\b|\bplease\b/i.test(text)) return asMixed(text, intent)
    return asMixed(text, { ...intent, kind: intent.reply ? 'mixed' : 'command', act: real.act, place: real.place, subject: real.subject, steps: [real], reply: intent.reply })
  }
  const real = readLine(text, state)
  if (!real) return asMixed(text, intent)
  if (real.act === intent.act) {
    // The words decide the place. A model reading that says the seat by the
    // water for "sit on the street bench" does not win over the street bench.
    // "goto the house and sit on the porch" keeps its house step: the sit at
    // the house ends on the porch chair, and the trace records that seat.
    const keepHouseSit = real.place === 'porch' && intent.place === 'house' && /\bhouse\b/i.test(text)
    const base =
      intent.steps && intent.steps.length
        ? intent.steps
        : [{ act: intent.act, place: intent.place, subject: intent.subject, what: intent.what }]
    // A model can put the right act in a wrong step place (garden walk then
    // plant at the house). The words decide the step place too.
    const placeSteps = (list: IntentStep[], place: SpotKey): IntentStep[] =>
      list.map((st) => {
        if (st.act === real.act) return { ...st, place, ...(real.what ? { what: real.what } : {}) }
        if (st.act === 'walk') return { ...st, place: real.act === 'paint' ? 'studio' : real.act === 'lookup' ? 'netcafe' : place }
        if (st.act === 'sit' || st.act === 'look') return { ...st, place }
        return st
      })
    const placed = keepHouseSit ? base : real.place ? placeSteps(base, real.place) : base
    // a paint order from an older reading may carry only the paint step: the
    // real walk to the studio comes first, always, when he is not there yet
    const steps =
      real.act === 'paint' && !placed.some((st) => st.act === 'walk') && state?.place !== 'studio'
        ? [{ act: 'walk' as IntentAct, place: 'studio' as SpotKey }, ...placed]
        : placed
    if (real.place && real.place !== intent.place && !keepHouseSit) {
      const reply =
        intent.reply && SPOTS.some((s) => s.key !== real.place && flatWords(intent.reply ?? '').includes(` ${s.key} `))
          ? undefined
          : intent.reply
      const doing =
        real.act === 'sit'
          ? `sitting down at ${spotListOf(real.place)}`
          : real.act === 'walk'
            ? `walking to ${spotListOf(real.place)}`
            : intent.doing
      return asMixed(text, { ...intent, place: real.place, steps, reply, doing })
    }
    return asMixed(text, { ...intent, steps })
  }
  // the acts a wrong reading lands on: a walk or a stand where a real thing is
  // asked for. The words win, and the steps are rebuilt from them.
  const loose = intent.act === 'walk' || intent.act === 'look' || intent.act === 'pots' || intent.act === 'lookup'
  const strong = real.act === 'water' || real.act === 'plant' || real.act === 'paint'
  if (!loose && !strong) return intent
  // "goto the house and sit on the porch" keeps both steps: a walk and a sit
  const twoPlaces = /\b(got?o?|walk)\b[^.]*\band\b[^.]*\bsit\b/i.test(text) || /\bsit\b[^.]*\band\b/i.test(text)
  const built = twoPlaces ? [{ act: 'walk' as IntentAct, place: real.place }, real] : [real]
  const steps =
    real.act === 'paint' && !built.some((st) => st.act === 'walk') && state?.place !== 'studio'
      ? [{ act: 'walk' as IntentAct, place: 'studio' as SpotKey }, ...built]
      : real.act === 'lookup' && !built.some((st) => st.act === 'walk') && state?.place !== 'netcafe'
        ? [{ act: 'walk' as IntentAct, place: 'netcafe' as SpotKey }, ...built]
        : built
  // a line that names the wrong place back is not his line about it
  const reply = intent.reply && real.place && SPOTS.some((s) => s.key !== real.place && flatWords(intent.reply ?? '').includes(` ${s.key} `)) ? undefined : intent.reply
  return asMixed(text, { ...intent, act: real.act, place: real.place, subject: real.subject ?? intent.subject, steps, reply })
}

/** One line about a real thing in the yard, or a plain acknowledgement. No act. */
function seenLine(text: string): string {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ')} `
  const thing = [...THINGS].sort((a, b) => b.name.length - a.name.length).find((th) => t.includes(` ${th.name.replace(/^the /, '')} `))
  if (!thing) return 'I heard you.'
  const name = thing.name.charAt(0).toUpperCase() + thing.name.slice(1)
  return `${name}: ${thing.note}.`
}

/**
 * What the line asks for, with no model.
 *
 * Used when the model gives nothing, and as the check on a bad reading. A
 * question is never a walk. A remark is never a paint. A line that names two
 * places keeps both steps. A line the yard cannot do returns null.
 */
export function localIntent(text: string, state?: CreatureState): Intent | null {
  const raw = text.replace(/\s+/g, ' ').trim()
  if (!raw) return null
  // The kind is decided from the words, before any model call: a command, a
  // question, plain talk, or a greeting and a command in one line.
  const kind: LineKind = kindOf(raw)
  // "stop" is a command with nowhere to walk to: he stops what he is doing and
  // says so, and no other act starts.
  if (/^(stop|halt|wait|hold on)\b/i.test(raw))
    return { kind: 'command', act: 'stop', steps: [], reply: 'I stopped.', doing: 'stopping what he was doing' }

  // A question is answered from his real state and starts no act; talk gets one
  // short warm line. Neither of them can move him.
  if (kind === 'question')
    return {
      kind: 'question',
      act: 'answer',
      steps: [],
      reply: state ? questionAnswer(raw, state) : seenLine(raw),
      doing: 'answering him in the chat',
    }
  if (kind === 'talk')
    return {
      kind: 'talk',
      act: 'answer',
      steps: [],
      reply: state ? talkAnswer(raw, state) : seenLine(raw),
      doing: 'answering him in the chat',
    }

  const real = readLine(raw, state)
  const doingOf: Record<string, string> = {
    water: 'watering the plants',
    plant: 'planting a seed',
    pick: 'picking what is ripe',
    write: 'writing in his journal at the desk',
    pots: 'checking the seed pot',
    paint: `painting ${real?.subject ?? 'a picture'} at the easel`,
    lookup: real?.what ? `looking up ${real.what} at the internet cafe computer` : 'using the computer at the internet cafe',
    sit: real?.place ? `sitting down at ${placeLabelOf(state, real.place)}` : 'sitting down',
    look: real?.place ? `looking at ${placeLabelOf(state, real.place)}` : 'looking at something closely',
    walk: real?.place ? `walking to ${placeLabelOf(state, real.place)}` : 'walking out into the yard',
    lap: 'walking one lap of the yard',
    carve: 'whittling a small piece at the workbench',
    cairn: 'building the cairn at the loose stones',
    pinmark: 'pinning a card on the notice board',
    floatboat: 'floating a leaf boat from the jetty',
    skipstone: 'skipping a stone from the jetty',
    tendfire: 'tending the fire pit',
    weave: 'weaving a small mat from the reeds',
    hangswing: 'hanging a swing on the big tree',
    hangfeeder: 'hanging a bird feeder on the big tree',
    touchwater: 'touching the water under the tree',
    sweepflags: 'sweeping the flat stone path',
  }
  // the mixed line is one greeting and ONE command: it never becomes two acts
  const mixed = kind === 'mixed'
  if (real) {
    if (/\b(got?o?|go to|walk)\b/i.test(raw) && /\bsit\b/i.test(raw) && /\bhouse\b/i.test(raw))
      return {
        kind: 'command',
        act: 'sit',
        place: 'house',
        steps: [
          { act: 'walk', place: 'house' },
          { act: 'sit', place: 'house' },
        ],
        doing: 'walking to the house, then sitting on the porch',
      }
    // go to a place and do the thing there: walk first, then the work
    if (/\b(got?o?|go to|walk)\b/i.test(raw) && /\band\b/i.test(raw)) {
      const place = placeInText(raw, state) ?? real.place
      const tail = raw.slice(raw.toLowerCase().lastIndexOf(' and ') + 5)
      const workStep = readLine(tail, state)
      if (place && workStep && workStep.act !== 'walk') {
        // The place before "and" decides where the work happens when the work
        // itself has no place in its tail: "go to the garden and plant a seed"
        // must not fall back to the house pot.
        let stepPlace: SpotKey = workStep.place ?? place
        if ((workStep.act === 'plant' || workStep.act === 'water' || workStep.act === 'pick') && (place === 'garden' || place === 'greenhouse')) stepPlace = place
        if (workStep.act === 'write') stepPlace = 'journal'
        if (workStep.act === 'sit' && place === 'park' && /\bbench\b/i.test(tail)) stepPlace = 'parkbench'
        const paintWhat =
          workStep.act === 'paint' ? workStep.what || (workStep.subject ? `a ${workStep.subject}` : 'a picture') : ''
        return {
          kind: 'command',
          act: workStep.act,
          place: stepPlace,
          steps: [{ act: 'walk', place }, { ...workStep, place: stepPlace }],
          what: workStep.what,
          doing:
            workStep.act === 'paint'
              ? `painting ${paintWhat} at the easel`
              : (doingOf[workStep.act] ?? 'doing what he asked'),
        }
      }
    }
    const steps: IntentStep[] = [real]
    // "sit at the park bench and think" is a sit and then a think there
    if (real.act === 'sit' && /\bthink\b/i.test(raw)) steps.push({ act: 'think' })
    return {
      kind,
      act: real.act,
      place: real.place,
      subject: real.subject,
      what: real.what,
      steps,
      // the greeting of a mixed line is answered in the same reply, and the act
      // is named in it, so one line answers both
      reply: mixed
        ? `${state ? greetingAnswer(raw, state) : seenLine(raw)} ${onMyWayTo(real)}`
        : undefined,
      // a mixed line is one command and one greeting: the act list is exactly
      // one step, so the tape cannot put two acts into one turn
      doing: doingOf[real.act] ?? 'doing what he asked',
    }
  }
  // A command the yard has no action for is left to the caller, which says so
  // and closes the request; a line with nothing to do never reaches here.
  return null
}

/** One short line about where he is going, for a mixed line's reply. */
function onMyWayTo(real: { act: IntentAct; place?: SpotKey; subject?: string }): string {
  if (real.act === 'paint') return `On my way to the easel for ${real.subject ? `a ${real.subject}` : 'a picture'}.`
  if (real.act === 'pots') return 'On my way to the pots.'
  if (real.act === 'water') return 'On my way to the water.'
  if (real.act === 'plant') return 'On my way to the pot.'
  if (real.place) return `On my way to ${spotListOf(real.place)}.`
  return 'On it.'
  // note: the words are the same as the command line, in its own case, because
  // this sentence follows the greeting's own sentence in one reply
}

/**
 * One cheap call: what does this line really ask of him?
 *
 * The answer is the act, not a sentence about the act. `null` means the model
 * gave nothing usable, and the caller must still do something with the line.
 */
export async function readIntent(text: string, where: string, when: string): Promise<Intent | null> {
  const system = [
    'You are Rivet, a small robot alone in a yard on a small island.',
    'The person writes to you the way a person talks. A question can be a command.',
    '"why don\'t you go paint a dog" means: paint a dog now.',
    '"go sit on the bench" means: act is sit, place is seat, the seat by the water. A line that names the street bench means place is streetbench. If the line says to sit, or to go to a seat and stay there, the act is sit and never walk.',
    '"how do you feel about this island, would you like anything added" means: answer him in your own words with a real opinion, and say what you want added, if anything.',
    '"think about this" means: stand still for a while, turn it over, and put one plain thought about it on the board.',
    'A hint, a joke, a "maybe try" is still a wish: do the real thing.',
    'Never answer that you do not understand, and never ignore the line.',
    'First decide what kind of line it is. "command": a thing to do, like "go water your plant" or "go draw the pond". "question": nothing to do, a thing he asks you, like "what do you think of the pond". "talk": nothing to do, a remark, like "nice painting". "mixed": a thing to do and a thing he asks in the same line, like "go water the plant, how is it doing".',
    'A command can name two places: "goto the house and sit on the porch" is a step at the house (walk there) and then a step on the porch (sit). Put each real step in "steps", in his order.',
    'Read the thing he names before you pick the act. "go water your plant" is act water at the house, never a walk and never the desk. "go draw the pond" is act paint with subject pond, at the easel. "go water the plant, how is it doing" is act water with one line back about the plant. "check the pots" is act pots. "go sit down" is act sit.',
    '"look up example.com" is act lookup at the internet cafe with "what": "example.com". "go to the internet cafe and look up cats" is a walk step to netcafe and then a lookup step with "what": "cats".',
    'Answer with JSON only, no other words:',
    '{"kind":"command|question|talk|mixed","act":"walk|sit|paint|lookup|look|think|answer|pin|plant|water|pots|lap","steps":[{"act":"walk","place":"house"},{"act":"sit","place":"house"}],"place":"a place key","subject":"a subject","what":"a thing","reply":"one plain line in your own words","thought":"one plain thought you really have","note":"one plain sentence for the board","doing":"what you are doing, four words at most"}',
    'Give "reply" for a question, talk and mixed line: one plain sentence, in your voice. For a plain command the reply may be one short line like "on my way to the house".',
    'A line with nothing to do gets "answer" and one plain "reply", and no act at all.',
    `Places you can walk to: ${spotList}.`,
    'When he asks for a picture without naming a thing, leave "subject" empty: the easel chooses from his own thoughts, wonders, likes, learned things, wishes, what Corbin said and earlier paintings.',
    'When he names a thing, put that thing in "subject" and "what" in his words: "a dog", "a cat", "a boat". A thing that is not in the yard is allowed and drawn as he imagines it. That is the name on the picture.',
    'Use "answer" only when the line holds no act at all: then "reply" says your one plain line back.',
    'Use "think" when he asks you to think: "thought" is one plain thought and "note" is one plain sentence for the board.',
    'No poetry, no riddles, no questions about meaning. Only a real thing in your yard.',
  ].join(' ')

  const user = [`You are at ${where}, ${when}.`, `The person wrote: "${text.replace(/\s+/g, ' ').trim().slice(0, 300)}"`].join('\n')

  const call = await askNvidia(system, user, 'decision')
  if (!call.text) return null
  return parseIntent(call.text)
}

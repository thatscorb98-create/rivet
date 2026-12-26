import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { ActionResult, BlockAct, CreatureState, DecisionRecord, Need } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { cleanObservationLines } from '../../shared/events'
import {
  compose,
  figureKey,
  nextOrder,
  blindOrder,
  blindMissStreak,
  pickComposition,
  sameComposition,
  subjectTitle,
  titleFitsPaint,
  isCoreSubject,
  LOOK_NOTES,
  planLines,
  uniqueTitle,
  freshTitle,
  SUBJECT_NOTES,
  isMapSceneSubject,
  isPaintLook,
  lookForSubject,
  type SubjectKey,
  type PaintLook,
} from '../../shared/subjects'
import {
  chooseSubject,
  dropWrongPaintTimeWord,
  paintBlockedToday,
  paintFailuresToday,
  paintBlindMissesToday,
  paintStoppedByBlind,
  recordPaintStop,
  paintPendingBlocks,
  paintPendingExpired,
  paintSubjectKey,
  readPaintSource,
  realWorldPaintSubject,
  repairPaintName,
  repairPaintSubject,
  sourceForSubject,
  paintKeyForSubject,
  paintTitleCutsSubject,
  extractThing,
  paintNameAccepted,
  paintSeeingLine,
  paintSubjectAccepted,
  type PaintSource,
  type SubjectChoice,
} from '../../shared/painting'
import { measure, readingOf } from '../../shared/reads'
import { beginStatue, statueOf, statueReadyForNew, statueWords, STATUE_STAGES, workStatue } from '../../shared/statue'
import { isSandAction, runSandboxAct, sandboxLine, sandboxOf } from '../../shared/sandbox'
import {
  addChange,
  changeLine,
  emptyYard,
  entryNamed,
  growthWords,
  spotForChange,
  type ChangeKind,
  type YardFile,
} from '../../shared/changes'
import { addRequest, smallRequest } from '../../shared/requests'
import { FAILED_LOOKUP_NOTE, FOUND_LOOKUP_NOTE, FOUND_PART_NOTE, askLookupNote, hasOpenAsk, noteOnAsk, openHisAsks, plainAsk, recordAsk, sameAskSubject } from '../../shared/asks'
import { capWholeWords, isActLabel, shortLine } from '../../shared/words'
import { cannotLineFor, questionAnswer, talkAnswer, varyOpening } from '../../shared/answers'
import { placeLabelOf } from '../../shared/places'
import { repairMemoryRow, repairOwnBodyOwnership } from '../../shared/voice'
import { appendTrace, storeDecision } from './trace'
import { kindOf } from '../../shared/lines'
import { isSelfPicture, spotOf, type Made, type PendingPainting, type SpotKey } from '../../shared/zoo'
import { seenFrom, thingNamed as thingInYard } from '../../shared/yard'
import { localDateKey, localHour } from './apply'
import { carryMoodForNewDay } from '../../shared/day-carry'
import { currentPlanPartWhat } from './dayplan'
import { paintingTitleGood, plainJournalBlock, plainJournalText, plainPaintingName } from '../../shared/say'
import { journalEntryAllowed, journalSentenceGood, retainJournal } from './journal'
import { pageHtml, slugOf } from './brief'
import { buildRealDayPage, journalLineFromTrace } from './pages'
import {
  bodyFor,
  placeNamed,
  yardPlaceOf,
  YARD_PLACES,
  thingNamed,
  factsOf,
  type ActionName,
  type YardPlaceKey,
  type WorldView,
} from './manifest'
import { labelOf, lapLegs, lapSecs, newestWork, readWork, thingToPaint } from './work'
import { fixIntent, localIntent, parseIntent } from './intent'
import {
  BENCH_STAGES,
  BUILDS,
  benchStageLine,
  buildOf,
  builtOf,
  builtPlaceOf,
  dryHours,
  plantPot,
  potLine,
  POT_THIRST_HOURS,
  POT_WATER_HOURS,
  waterPot,
  type BuildSpec,
  type WishLive,
} from '../../shared/mind'
import { ACTIVITY_OF, MORE, benchThought, runMore } from './more'
import { SETTLES_MAKING } from './rhythm'
import { CHORE_ACTIONS, CHORE_COOLDOWN_WHY, choreDoneTwiceToday, recordChoreToday } from '../../shared/dayacts'
import { KEEPSAKE_JOBS, KEEPSAKE_JOB_NAMES, keepsakesOf } from '../../shared/keepsakes'
import { applyEffect } from '../../shared/feelings'
import { BED_THIRST_HOURS, bedLine, bedRipe, bedStageKey, bedStageOf, bedsOf, dryBedHours, growBed, pickBed, plantBed, syncWorld, tendBed, waterBed, wetOf } from '../../shared/world'
import { ensureTidy, startTidyJob, tidyClean, tidyLeftLine } from '../../shared/tidy'
import { PORCH_CHAIR, benchFor, roomNameOf, roomOfPlace } from '../../shared/rooms'
import {
  LOOKUP_FEELINGS,
  fallbackLookup,
  lookupFromFetchedPage,
  lookupFromHtml,
  lookupPageFits,
  lookupPlan,
  safeLookupUrl,
  searchNeedsReference,
  searchResultLinks,
  wikiSearchHtmlFromJson,
  wikiSearchUrl,
  type LookupRecord,
} from '../../shared/lookup'
import {
  isActivityRecap,
  isBareThingLabel,
  isInternalThoughtLine,
  isObjectCaption,
  plainTopicName,
  referenceQueryFor,
  topicFromLookup,
  topicFromQuestion,
} from '../../shared/thought-topics'
import { LOOKUP_CAP_LINE, lookupCapReached } from '../../shared/questions'
import { isTryAct, openWonders, recentWonderTryAt, wonderPlaceOf, wonderTryBlocked } from '../../shared/wonders'
import type { Feeling } from '../../shared/types'

/** The acts that take something out of him, so their cost is not one small step. */
const HARD_ACTIONS = new Set(['paint', 'build', 'dig', 'lap', 'mend', 'shift', 'sculpt'])
/** His one open question, and the chat thread, as the page and the person read them. */
type AskRecord = { at: string; text: string; answer?: string; answeredAt?: string }
type ChatRecord = { at: string; from: 'person' | 'him'; text: string; open?: boolean; answer?: string; answeredAt?: string }

/**
 * The world's answer.
 *
 * One action goes in, the state really changes, and one `ActionResult` comes
 * back: whether it worked, what happened in words, which fields changed, and
 * what he can see now because of it. If nothing changed, the message says that
 * nothing changed. A move is never reported as done on the strength of the
 * model having said it.
 */

export type ActArgs = {
  state: CreatureState
  soul: Soul
  action: string
  params: Record<string, string>
  now: Date
  /** where his own pages are written */
  madeDir: string
  /** how many seconds of the block this act takes */
  secs: number
  /**
   * The yard he has changed, in its own file.
   *
   * A change is written here and saved by the worker, never into his own file,
   * so the tick that writes his file cannot fight a build.
   */
  yard?: YardFile
  /** test hook: replace the read-only page fetch for one safe address */
  lookupText?: (url: string) => string | null
  /** true for the live loop: a painting waits on the easel for the vision judge */
  stagePaint?: boolean
}

type LookupFetch = { text: string | null; status: number | null; bytes: number }

/** One read-only page fetch for the internet cafe computer. Six seconds at most. */
function curlLookup(url: string): LookupFetch {
  const safe = safeLookupUrl(url)
  if (!safe) return { text: null, status: null, bytes: 0 }
  try {
    const marker = '\n__RIVET_HTTP__'
    const out = spawnSync(
      'curl',
      ['-sS', '-L', '--max-time', '6', '--max-filesize', '240000', '--proto', '=https', '--max-redirs', '2', '-A', 'RivetLookup/1.0 (read only)', '-w', `${marker}%{http_code}`, safe],
      { encoding: 'utf8', timeout: 8000, maxBuffer: 300000 },
    )
    const raw = typeof out.stdout === 'string' ? out.stdout : ''
    const at = raw.lastIndexOf(marker)
    const body = at >= 0 ? raw.slice(0, at) : raw
    const code = at >= 0 ? Number(raw.slice(at + marker.length).trim()) : NaN
    const status = Number.isFinite(code) && code > 0 ? code : null
    const bytes = Buffer.byteLength(body, 'utf8')
    if (out.status !== 0 || !body.trim()) return { text: null, status, bytes }
    return { text: body, status, bytes }
  } catch {
    return { text: null, status: null, bytes: 0 }
  }
}

const round3 = (n: number): number => Math.round(n * 1000) / 1000

/**
 * A true line about what he just did, and never the same words twice running.
 *
 * The variants are all true of the same act at the same place: they are ways of
 * saying it, not different events. The one he used last is remembered in his own
 * file, so a line cannot come back in the next act either. When there is only
 * one variant, that variant is the answer.
 */
export function lineFor(state: CreatureState, variants: string[]): string {
  const clean = variants.filter(Boolean)
  if (!clean.length) return ''
  const last = state.lastLine ?? ''
  const i = clean.indexOf(last)
  const pick = clean[(i + 1) % clean.length]
  state.lastLine = pick
  return pick
}

/**
 * At most two short sentences, cut at a word, so a note never becomes a
 * paragraph. Used for anything of his that the person reads on the page.
 */
export function twoSentences(text: string, max = 200): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  const parts = clean.split(/(?<=[.!?])\s+/).filter(Boolean)
  const kept = parts.slice(0, 2).join(' ').trim()
  if (kept.length <= max) return kept
  const cut = kept.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return `${(space > 40 ? cut.slice(0, space) : cut).replace(/[\s,;:]+$/, '')}`
}

/**
 * One plain question about a real want, in his own words.
 *
 * A riddle, an abstract question, or a question about meaning is refused: the
 * person cannot answer it, and it is not something Rivet wants. What is left is
 * the shape of a real want — a thing, a change, a permission — or a question
 * about a real thing in the yard.
 */
const ABSTRACT = /\b(meaning|means|mean|meant|beyond|purpose|point of|philosophy|really|shape fades|feel about|think about|opinion|matter)\b/i

export function isAskQuestion(text: string): boolean {
  // The act and the list must agree: an ask accepted here has to pass the same
  // open-question rule the "what he asks for" list uses, or it is refused here
  // and the tab stays empty. One rule, in shared/asks.ts.
  void ABSTRACT
  return plainAsk(text)
}
const clamp01 = (n: number): number => Math.max(0, Math.min(1, round3(n)))
const lightWords = (hour: number): string =>
  hour < 5
    ? 'deep night'
    : hour < 7
      ? 'first light'
      : hour < 11
        ? 'morning'
        : hour < 15
          ? 'midday'
          : hour < 18
            ? 'late afternoon'
            : hour < 21
              ? 'dusk'
              : 'night'

/**
 * The slow pull of his needs, and the one place his charge is kept.
 *
 * Corbin's words: his numbers must change because of what he actually does, not
 * on a timer. So the needs only pull the five feelings a small step towards what
 * his wants suggest; the act itself is what moves them, in `applyEffect`. Charge
 * and `feelings.energy` are one number here, never two that disagree.
 */
/**
 * A body gets a little back as the act passes, and a want he has not met gets
 * louder with each act.
 *
 * Corbin saw the other half of it: his charge was 0.15 for an hour and his making
 * want read 0 while he had made nothing since 19:57. Charge only fell, because
 * every act carried a small cost and a hard floor sat under it; and the making
 * want only fell, because the one line that moved it was the one that settled it.
 * A number that can only go one way is not a feeling, it is a trap. These two
 * constants are the way back: real time gives a little, and an unmet want grows.
 */
const REST_PER_ACT = 0.02
/** A want rises slowly when he makes nothing, and settles when he really makes something. */
const WANT_RISE = 0.015
const MAKING_SETTLE = 0.09
const pull = (now: number, want: number, step = 0.01): number => clamp01(now + Math.max(-step, Math.min(step, want - now)))
const drift = (state: CreatureState, moved: Partial<Record<Need, number>>, energy: number): void => {
  const needs: Record<Need, number> = { ...state.needs }
  for (const [k, v] of Object.entries(moved) as [Need, number][]) needs[k] = clamp01(needs[k] + v)
  state.needs = needs
  const cur = state.feelings ?? {
    fullness: 0.5,
    energy: state.energy,
    wonder: 0.5,
    joy: 0.5,
    calm: 0.5,
  }
  const charge = Math.max(0.15, round3((cur.energy || state.energy) + energy + REST_PER_ACT))
  state.energy = charge
  const n = state.needs
  state.feelings = {
    fullness: pull(cur.fullness, 0.3 + 0.5 * charge + 0.2 * (1 - n.making)),
    energy: clamp01(charge),
    wonder: pull(cur.wonder, 0.15 + 0.8 * n.curiosity),
    joy: pull(cur.joy, 0.2 + 0.7 * state.mood),
    calm: pull(cur.calm, 0.55 * n.quiet + 0.45 * (1 - n.rest)),
  }
}

/** His clock is the owner's clock, read local. Stored times stay UTC. */
export function tickClock(state: CreatureState, now: Date): void {
  const key = localDateKey(now)
  if (state.localDate && key !== state.localDate) {
    const prevDay = state.localDate
    state.day += 1
    carryMoodForNewDay(state, prevDay, key)
  }
  state.localDate = key
  state.hour = localHour(now)
}

function remember(state: CreatureState, text: string, now: Date): void {
  state.memory = [...state.memory, { at: now.toISOString(), kind: 'act' as const, text: repairMemoryRow(text) }].slice(-16)
}

/** The made list, as the page reads it. */
const madeOf = (state: CreatureState): Made[] => ((state as unknown as { made?: Made[] }).made ?? []) as Made[]

function put(state: CreatureState, item: Made): void {
  // A painting must carry its real drawing record. Never save an empty one.
  const shapeList = (item as unknown as { drawing?: { shapes?: unknown } }).drawing?.shapes
  if (item.kind === 'painting' && (!Array.isArray(shapeList) || shapeList.length === 0)) return
  const list = [...madeOf(state), item]
  // the 40-item cut drops the oldest ordinary piece. A picture of himself is
  // never dropped, so the kept self portrait and every self picture stay.
  while (list.length > 40) {
    const oldest = list.findIndex((m) => !isSelfPicture(m))
    if (oldest < 0) break
    list.splice(oldest, 1)
  }
  const host = state as unknown as { made?: Made[] }
  host.made = list
}

/** Add one accepted made work, with the same 40-item cut. Used by the easel judge. */
export function addMade(state: CreatureState, item: Made): void {
  put(state, item)
}

const esc = (s: string): string => s.replace(/[<>]/g, '')

/**
 * A riddle is not a thought he can put on the board.
 *
 * A line about "meaning", "beyond", a shape that fades, or the water that does
 * not move is not about the real thing he just did or saw. It is refused, and a
 * plain sentence about a real thing takes its place.
 */
const RIDDLE = /\b(meaning|means more|beyond|fades|purpose|philosophy|shape stays|pulls me|the water is still|matters?)\b/i

/**
 * The stage he can really see in the seed pot, in words.
 *
 * The growth is a number from 0 to 1, and the page and the mesh both read it, so
 * the words for the plant come from that same number: a seed under the soil, one
 * shoot, two leaves, a stalk with buds, pods, and beans filling the pods. A dry
 * pot and a dead plant are stages too, and they are named as such. This is what
 * a check of the pots says, so it is never "I looked in the pots" with nothing
 * behind it.
 */
export function potStageOf(wish: WishLive, now: Date, withSoil = true): string {
  const pot = wish.pot
  if (!pot) return 'the pot is empty and there is nothing planted in it'
  const seed = pot.seed.replace(/\s+/g, ' ').trim() || 'a seed'
  if (pot.dead) return `${seed} died in the dry soil`
  const grow = Math.max(0, Math.min(1, pot.growth))
  const plant =
    grow < 0.05
      ? `${seed} is still under the wet soil, with nothing up yet`
      : grow < 0.2
        ? `${seed} has one green shoot up`
        : grow < 0.45
          ? `${seed} has two leaves open`
          : grow < 0.7
            ? `${seed} is a stalk with buds on it`
            : grow < 0.9
              ? `${seed} has pods hanging on the stalk`
              : `${seed} has pods with beans filling them`
  if (!withSoil) return plant
  const dry = dryHours(pot, now)
  if (dry > POT_THIRST_HOURS) return `${plant}, and the soil is dry and it is suffering`
  if (dry > POT_WATER_HOURS) return `${plant}, and the soil is getting dry`
  return `${plant}, and the soil is still dark with water`
}

/** One plain sentence about a real thing, twenty words at most. */
export function plainBoardLine(text: string): boolean {
  const line = text.replace(/\s+/g, ' ').trim()
  if (!line) return false
  if (line.endsWith('?')) return false
  if (RIDDLE.test(line)) return false
  const words = line.split(/\s+/).filter(Boolean)
  if (words.length < 3 || words.length > 20) return false
  return true
}

/**
 * A thought is one plain sentence about a real thing.
 *
 * "the pond means more than its shape while I walk" is not a thought: it says
 * nothing about what he did or saw, and the person cannot check it. A riddle
 * about meaning is refused, and a plain line about the pond in front of him is
 * what is kept.
 */
const RIDDLE_THOUGHT =
  /\b(means? more|means? beyond|holds? more|holds? beyond|holds? what|keeps? what|meaning|is not just|isn'?t just|doesn'?t just|does not just|not only|knows|worth|soul|philosophy|shape changes|shapes change|beyond|absorbs?|transforms?|reflects?|asks?|breathes?|tells? me about|wonder|question|cannot speak|monument|meant|the person asked|thread through|holds the sky and|stones remember)\b/i

/** The words a line leans on when it wants to sound deep instead of plain. */
const DEEP = /\b(shape|shapes|wait|waits|mean|means|warmth|patience|time|quiet|stillness|truth|deep|light|shadow)\b/i

export function plainThought(text: string): boolean {
  const line = text.replace(/\s+/g, ' ').trim()
  if (!line) return false
  if (line.endsWith('?')) return false
  // an object-description caption, a bare prop label, an activity recap and an
  // internal walk/yard note are not his thoughts
  if (isObjectCaption(line) || isBareThingLabel(line) || isActivityRecap(line) || isInternalThoughtLine(line)) return false
  // a bare thing name ("the wheelbarrow") is a label, not a thought; a short
  // line with a real verb ("the pond is low today") still is one
  if (/^the\s+[a-z][a-z '-]{1,28}$/i.test(line)) {
    const verbs = new Set(
      'is are was were has have had needs need holds hold sits sit stands stand grows grow moves move shines shine rests rest waits wait falls fall fades fade creaks creak swings swing opens open closes close turns turn watches watch feels feel looks look stays stay lives live works work keeps keep runs run flows flow blows blow'.split(
        ' ',
      ),
    )
    if (!line.toLowerCase().split(/\s+/).slice(1).some((w) => verbs.has(w))) return false
  }
  if (RIDDLE_THOUGHT.test(line)) return false
  // "what the beans mean to the pond": a question about meaning in other words
  if (/\bwhat\b[^.]{0,40}\bmeans?\b/i.test(line)) return false
  if (/\bmeans? to\b/i.test(line)) return false
  // A line that opens with how, what or why is a question with no mark on it
  if (/^(how|what|why|where|when|who|which)\b/i.test(line)) return false
  // A line that tells him what to do, or answers the person, is not a thought
  // about a real thing: it is an instruction or a chat line.
  if (/^(stand|walk|look|go|check|tend|water|write|turn|sit|paint|plant|dig|open|close)\b/i.test(line)) return false
  if (/^(okay|ok\b|yes|sure)\b/i.test(line)) return false
  // an act label is the name of an action, not a thought
  if (isActLabel(line)) return false
  // "X, but Y means Z" is the shape of the template, not a line about a thing
  if (/,\s*(and|but)\b[^.]*\bmeans?\b/i.test(line)) return false
  // two abstract things paired with "but" to sound deep: a shape that changes,
  // but the seed waits for warmth. A plain line about what happened has no such
  // pair, so it is kept.
  const but = line.match(/,\s*but\b\s*(.+)$/i)
  if (but && DEEP.test(but[1]) && DEEP.test(line.slice(0, line.search(/,\s*but\b/i)))) return false
  // a wish or a request is not a thought: "More tools would be nice", "I want
  // easier ways to start". He may ask the person for a thing on his page, but the
  // thought log holds what he did and saw, and an ask is neither
  if (/\bwould be (nice|good|great|better)\b/i.test(line)) return false
  if (/\bi (want|need|wish|would like|'d like|like to have)\b/i.test(line)) return false
  if (/\b(can|could|may) (i|we) have\b/i.test(line)) return false
  if (/\b(give|make|build|add|code) me\b/i.test(line)) return false
  if (/^(more|another|some more)\b/i.test(line) && /\b(would|nice|please|want)\b/i.test(line)) return false
  // "the pond is not the bean, it is more": a thing set against another thing to
  // sound deep. A plain comparison about a real thing is kept
  if (/\bis more\b/i.test(line)) return false
  if (/\bis not (the|a|an)\b[^.]{0,60},\s*it is\b/i.test(line)) return false
  if (/,?\s*not (the|a|an)\b[^.]{0,40},\s*it is (more|something)\b/i.test(line)) return false
  // "while I walk" tacked on the end of a thing is a template too
  if (/\bwhile (i|he) (walk|paint|sit|look|stand)/i.test(line)) return false
  const words = line.split(/\s+/).filter(Boolean)
  if (words.length < 3 || words.length > 24) return false
  return true
}

/**
 * The words for a painting: its title, or its real subject, or its place.
 *
 * A title can come back empty, and the old line left an empty quote and a hanging
 * colon: `You painted "": , 16 shapes in 6 colours`. A paint message always names
 * the real thing he painted, in plain words, with no quotes round it.
 */
export function paintedWordsOf(title: string, subject: string, place: string): string {
  const clean = (v: string): string =>
    (v ?? '')
      .replace(/^["'“”\s]+|["'“”\s]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  const t = clean(title)
  if (t) return t
  const s = clean(subject)
  if (s) return /^(a|an|the)\b/i.test(s) ? s : `a ${s}`
  const p = clean(place).replace(/\s+in the yard$/i, '')
  if (!p) return 'a picture'
  return /^(a|an|the)\b/i.test(p) ? p : `the ${p}`
}

/**
 * A paint line with the quotes and the empty subject taken out.
 * `You painted "in the yard a house": , 16 shapes in 6 colours` becomes
 * `You painted in the yard a house: 16 shapes in 6 colours`.
 */
export function fixPaintLine(text: string): string {
  const line = (text ?? '').replace(/\s+/g, ' ').trim()
  const m = line.match(/^((?:I|You) painted)\s+"([^"]*)"\s*:\s*([^,]*),\s*(\d+ shapes? in \d+ colou?rs.*)$/i)
  if (!m) return line
  return `${m[1]} ${paintedWordsOf(m[2], m[3], '')}: ${m[4]}`
}

/**
 * An act label: an order to his own body, not a thought.
 *
 * "look at his last picture", "paint a picture", "walk to the pond", "sit on the
 * bench". These are the names of actions, and they were written into his
 * thoughts, his last line and the strip. They are refused everywhere.
 */
export { isActLabel } from '../../shared/words'

/** The small thoughts array, with the act labels taken out. In place, no call. */
export function plainNotes<T extends { text?: string }>(lines: T[]): T[] {
  return lines.filter((t) => !isActLabel(t.text ?? ''))
}

/** A stored last line that is an order is not a line he said: it is dropped. */
export const plainLastLine = (text: string): string => (isActLabel(text) ? '' : text)

/** "Yes, please." alone says nothing: it is not an answer on its own. */
/**
 * One line, never the same sentence twice in a row.
 *
 * Corbin got "on my way to the middle" twice running. When the last thing he said
 * is the same sentence again, a second true sentence about where he is goes with
 * it, so the chat never reads as a stuck tape.
 */
export function freshLine(state: CreatureState, text: string): string {
  const line = (text ?? '').replace(/\s+/g, ' ').trim()
  if (!line) return ''
  const chat = (state as unknown as { chat?: { from?: string; text?: string }[] }).chat ?? []
  const last = [...chat].reverse().find((c) => c.from === 'him')?.text ?? ''
  if (!last) return line
  const norm = (t: string): string => t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  if (norm(last) !== norm(line) && !closeTo(line, [last], 2) && !sameThing(line, last)) return line
  const here = spotOf(state.place).label
  const second = `I am still at ${here}.`
  return sameThing(line, second) ? line : `${line} ${second}`
}

export const isBareAgreement = (text: string): boolean =>
  /^(yes|yeah|yep|sure|okay|ok|alright|of course)[\s,.!]*(please)?[\s,.!]*$/i.test((text ?? '').trim())

/** Most of the words of two lines are the same words. */
export function sharesWords(a: string, b: string, part = 0.6): boolean {
  const words = (t: string): Set<string> =>
    new Set(
      t
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2),
    )
  const A = words(a)
  const B = words(b)
  if (A.size < 3 || B.size < 3) return false
  let shared = 0
  for (const w of A) if (B.has(w)) shared += 1
  return shared / Math.min(A.size, B.size) >= part
}

/** The act's own words, in his own voice: "You walked to X" is "I walked to X". */
export function ownWordsOf(message: string): string {
  const line = repairOwnBodyOwnership(
    message
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^You /, 'I ')
      .replace(/^Your /, 'My '),
  )
  const first = line.split(/(?<=\.)\s/)[0] ?? line
  return first.replace(/[.:;,\s]+$/, '')
}

/** True when two lines are about the same thing: most of their long words match. */
export function sameThing(a: string, b: string): boolean {
  // "You stood at the easel and did nothing at all for a while" and "I stood at
  // the easel and did nothing at all for a while" are the same sentence: Corbin
  // saw the act and the thought printed one under the other, and the check missed
  // it because the pronoun and the full stop differed. So the pronouns are read as
  // one word here, and the punctuation is dropped.
  const words = (t: string): Set<string> =>
    new Set(
      t
        .toLowerCase()
        .replace(/\b(you|your|yours|yourself)\b/g, 'i')
        .replace(/\b(my|mine|myself)\b/g, 'i')
        .replace(/[^a-z ]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 3),
    )
  const A = words(a)
  const B = words(b)
  if (!A.size || !B.size) return false
  let shared = 0
  for (const w of A) if (B.has(w)) shared += 1
  return shared / Math.min(A.size, B.size) >= 0.6
}

/** How many single-letter steps turn one line into another. */
export function editsBetween(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = row
  }
  return prev[b.length]
}

/**
 * True when a line is one of these lines again, or a small edit away.
 *
 * Corbin's words: his notes must stop repeating the same sentence. A line two
 * letters from one of the last three is the same sentence wearing a hat, so it
 * counts as the same and he has to say something else or write nothing.
 */
export function closeTo(text: string, recent: string[], max = 2): boolean {
  const norm = (t: string): string => t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  const a = norm(text)
  if (!a) return true
  return recent
    .map(norm)
    .filter(Boolean)
    .some((b) => a === b || editsBetween(a, b) <= max || sameThing(a, b))
}

export function perform(args: ActArgs): ActionResult {
  const { state, soul, now, secs } = args
  const name = args.action as ActionName
  const params = args.params
  const at = now.toISOString()
  tickClock(state, now)
  const place: YardPlaceKey = yardPlaceOf(state.place).key
  // sitting is a real state: any act but a sit, a ponder or the computer gets him up again
  if (name !== 'sit' && name !== 'ponder' && name !== 'lookup') state.sitting = null
  const makingAtStart = state.needs?.making ?? 0
  const ok = (message: string, changes: Record<string, string | number | boolean>, observations: string[] = []): ActionResult => {
    // Every act result is assembled here. A future builder cannot put a blank
    // or whitespace-only line into the visible observe feed.
    const cleanObservations = cleanObservationLines(observations)
    // The making want moves with what he really did: a real making act settles
    // it at least by MAKING_SETTLE, and every other act lets it rise slowly.
    if (SETTLES_MAKING.has(name)) {
      state.needs.making = clamp01(Math.min(state.needs.making, makingAtStart - MAKING_SETTLE))
    } else {
      state.needs.making = clamp01(state.needs.making + WANT_RISE)
    }
    // what this act really did to him: every act carries its own effect, so his
    // numbers move because of what he did and never because a timer ran
    const hard = secs >= 55 || HARD_ACTIONS.has(name)
    applyEffect(state, name, hard)
    // and what it really did to his world, in the same act: the statue's step,
    // the row's growth, the pot's water. The page reads this record, and it is
    // saved with his file by the checkpoint that follows every act
    syncWorld(state, now, message)
    recordChoreToday(state, name, now)
    const result: ActionResult = { success: true, action: name, message, changes, observations: cleanObservations, timestamp: at, secs }
    state.last = result
    state.lastResult = message
    remember(state, message, now)
    return result
  }
  /** The pot he built at this place: the empty one to plant in, or the thirstiest. */
  const potHere = (forPlanting: boolean): WishLive | null => {
    // the place he really built the pot, not the place the plan first named: the
    // pot's plan said the house and the pot stands at the seat, so every pot act
    // was refused here with "there is no seed pot here" while he stood at it
    const pots = builtOf(state).filter((w) => buildOf(w.build)?.key === 'pot' && builtPlaceOf(w) === place)
    if (!pots.length) return null
    if (forPlanting) return pots.find((w) => !w.pot || w.pot.dead) ?? null
    const planted = pots.filter((w) => w.pot && !w.pot.dead)
    if (!planted.length) return null
    return planted.sort((a, b) => Date.parse(a.pot!.lastWateredAt ?? a.pot!.plantedAt) - Date.parse(b.pot!.lastWateredAt ?? b.pot!.plantedAt))[0]
  }

  const no = (message: string): ActionResult => {
    const result: ActionResult = { success: false, action: name, message, changes: {}, observations: [], timestamp: at, secs }
    state.last = result
    state.lastResult = message
    remember(state, message, now)
    return result
  }

  // A chore done twice today is not fresh: refuse the third try plainly, before
  // any model words or side effect, and never change the real counter.
  if (CHORE_ACTIONS.has(name) && choreDoneTwiceToday(state, name, now)) {
    state.activity = 'finding that it cannot be done just now'
    return no(CHORE_COOLDOWN_WHY)
  }

  /** His feet at a place, and the walk that put them there, in his own file. */
  // A try is not repeated: if the same action on the same thing was already
  // tried and closed in the last six hours, refuse it honestly.
  if (isTryAct(name)) {
    const openHere = openWonders(state, now).find((w) => (w.place || wonderPlaceOf(w.what)) === place)
    const blocked = openHere
      ? wonderTryBlocked(state, openHere.what, name, now)
        ? openHere
        : null
      : recentWonderTryAt(state, place, name, now)
    if (blocked) {
      state.activity = 'finding that it cannot be done just now'
      return no(`You already tried ${name} for ${blocked.what} in the last six hours. Try something else there.`)
    }
  }

  const standAtPlace = (key: SpotKey, text: string): void => {
    const spot = yardPlaceOf(key).spot
    state.place = key
    state.spot = { x: spot.x, z: spot.z }
    state.facing = spot.face
    // the open rooms: a walk into the studio, the journaling place or the house
    // ends inside that room. Anywhere else is open ground.
    state.indoors = Boolean(roomOfPlace(key))
    state.room = roomNameOf(key)
    state.sitting = null
    state.lastAction = key
    state.places = {
      ...(state.places ?? {}),
      [key]: { lastAt: at, lastText: text, count: ((state.places ?? {})[key]?.count ?? 0) + 1 },
    }
  }

  // the wider set of small acts: turning a picture, tidying the crayons, reading
  // an old note back, crossing a line out, a new insert, pruning, carrying the pot
  // into the sun, picking something up, scraping the
  // stone, reading the board, taking a line down, the sun, the sky, the roost
  // the three new tidies (studio brushes, house porch, journal paper) are below,
  // each on its own; the crayons tidy stays where it was, at the easel only
  if (MORE[name] && !(name === 'tidy' && (place === 'studio' || place === 'house' || place === 'journal' || place === 'artstudio' || place === 'journalnook'))) {
    const out = runMore(name, { state, soul, place, params: params as Record<string, string>, now, yard: args.yard })
    if (!out.ok) {
      state.activity = 'finding that it cannot be done just now'
      return no(out.why)
    }
    // no pinned card is announced unless the keepsake record really holds the
    // mark this act just put there
    if (name === 'pinmark') {
      const k = keepsakesOf(state)
      const mark = place === 'parkboard' ? k.parkboard?.mark : k.board?.mark
      if (!mark || mark.at !== at) {
        state.activity = 'finding that it cannot be done just now'
        return no('Nothing was pinned on the notice board just now.')
      }
    }
    const seated = name === 'ponder' && state.sitting && state.sitting.place === place
    // some job names exist at two places (pinmark is a card on the notice board
    // and a pebble on the park board); the activity comes from the place he is at
    const keepsakeJob = KEEPSAKE_JOB_NAMES.has(name) ? KEEPSAKE_JOBS.find((j) => j.name === name && j.place === place) : undefined
    state.activity = seated
      ? `sitting on ${state.sitting!.chair}, pondering`
      : (keepsakeJob?.activity ?? ACTIVITY_OF[name] ?? `doing something at the ${place}`)
    drift(state, { curiosity: -0.01 }, -0.001)
    return ok(out.result.message, out.result.changes, out.result.observations ?? [])
  }

  if (name === 'lookup') {
    // the internet cafe computer: one read-only page, a few plain lines, and a
    // note in his own words. Nothing is invented when the page gives nothing.
    // At most three lookups in any rolling hour: a cap hit is refused honestly,
    // with no fetch and no fake try written to the reading log.
    if (lookupCapReached(state, now)) {
      state.activity = 'finding that it cannot be done just now'
      return no(LOOKUP_CAP_LINE)
    }
    if (place !== 'netcafe') return no('The computer is in the internet cafe, and you are not there.')
    const asked = String(params.query ?? params.address ?? params.what ?? params.subject ?? '')
    const plan = lookupPlan(asked)
    if (!plan) return no('You did not say what to look up at the computer.')
    const safe = safeLookupUrl(plan.url)
    if (!safe) return no('That address is not on the read-only safe list, so the computer will not open it.')
    const question = esc(String(params.question ?? '').replace(/\s+/g, ' ').trim()).slice(0, 160)
    const fromWonderWhat = String(params.fromWonder ?? '').replace(/\s+/g, ' ').trim().slice(0, 120)
    const fromWonder = fromWonderWhat
      ? {
          what: fromWonderWhat,
          ...(params.fromWonderAt ? { at: String(params.fromWonderAt) } : {}),
          ...(params.fromWonderId ? { id: String(params.fromWonderId) } : {}),
        }
      : undefined
    const topic =
      plainTopicName(params.topic ?? '') ||
      (question ? topicFromQuestion(question) : topicFromLookup(plan.topic))
    // One of the five plain feelings he really has now; the read says how it left him.
    const feelings = state.feelings
    let feeling: Feeling = 'wonder'
    let bestVal = -1
    for (const name of LOOKUP_FEELINGS) {
      const v = feelings?.[name] ?? 0
      if (v > bestVal) {
        bestVal = v
        feeling = name
      }
    }
    const pageFor = (u: string): LookupFetch => {
      if (args.lookupText) {
        const text = args.lookupText(u)
        return { text, status: text == null ? 0 : 200, bytes: text == null ? 0 : Buffer.byteLength(text, 'utf8') }
      }
      return curlLookup(u)
    }
    const q = referenceQueryFor(question || asked, topic)
    const wikiUrl = safeLookupUrl(wikiSearchUrl(q))
    const context = {
      ...(question ? { question } : {}),
      topic,
      feeling,
      ...(fromWonder ? { fromWonder } : {}),
      ...(params.fromTopic ? { fromTopic: String(params.fromTopic) } : {}),
    }
    const makeRec = (page: string | null, address: string, info?: LookupFetch): LookupRecord =>
      lookupFromHtml({
        at,
        text: asked,
        html: page,
        finalUrl: address,
        ...context,
        ...(info ? { httpStatus: info.status, bytes: info.bytes } : {}),
      })
    // A search page with safe result links is read past the snippets: fetch the
    // result page, compare its title and first lines with the question words.
    // A misfit is left behind and the next result is tried once. If no result
    // fits, the lookup is recorded as a miss with the real reason; no page that
    // answered another question is ever kept as a reading.
    const fitQuestion = question || asked
    const readTopResult = (searchHtml: string, address: string, info: LookupFetch): LookupRecord => {
      const links = searchResultLinks(searchHtml)
      if (!links.length) return makeRec(searchHtml, address, info)
      let last: LookupRecord | null = null
      let reason = 'the result page gave nothing useful to read'
      for (const link of links.slice(0, 2)) {
        let rec: LookupRecord | null = null
        for (let attempt = 0; attempt < 2; attempt++) {
          const got = pageFor(link.url)
          rec = lookupFromFetchedPage({
            at,
            text: asked,
            html: got.text,
            finalUrl: link.url,
            resultTitle: link.title,
            ...context,
            httpStatus: got.status,
            bytes: got.bytes,
          })
          if (!rec.fallback) break
        }
        last = rec
        if (!rec) continue
        if (rec.fallback) {
          reason = /human check/i.test(rec.learned ?? '')
            ? 'the page asked for a human check'
            : 'the result page gave nothing useful to read'
          continue
        }
        const firstLines = (rec.lines ?? []).slice(0, 2).join(' ')
        if (lookupPageFits(rec.title, firstLines, fitQuestion, plan.query || asked)) return rec
        reason = 'the page did not share words with the question'
      }
      // A readable search snippet can still answer when the result page gave no
      // readable lines, but only when the snippet fits the question words.
      const snippet = makeRec(searchHtml, address, info)
      if (
        !snippet.fallback &&
        lookupPageFits(snippet.title, (snippet.lines ?? []).slice(0, 2).join(' '), fitQuestion, plan.query || asked)
      ) return snippet
      const miss = fallbackLookup(at, asked, last?.url || address, reason, {
        ...context,
        httpStatus: info.status,
        bytes: info.bytes,
      })
      return miss
    }
    const readSearch = (searchHtml: string, address: string, info: LookupFetch): LookupRecord => readTopResult(searchHtml, address, info)
    let primary = pageFor(safe)
    let html = primary.text ?? ''
    let fetchedUrl = safe
    let fetchInfo = primary
    let triedReference = false
    // A live search page that gives nothing or asks for a human check is not a
    // result. Try one reference search on Wikipedia for the plain topic
    // instead; if that gives nothing, the honest failure is recorded as before.
    if (plan.kind === 'search' && searchNeedsReference(html)) {
      if (wikiUrl) {
        triedReference = true
        const wikiFetch = pageFor(wikiUrl)
        const whtml = wikiSearchHtmlFromJson(wikiFetch.text)
        if (whtml) {
          html = whtml
          fetchedUrl = wikiUrl
          fetchInfo = wikiFetch
        }
      }
    }
    let rec = readSearch(html, fetchedUrl, fetchInfo)
    // Every failed real question gets one reference try: if the search page
    // had no readable result (empty, ads, shops or a human check), run the
    // Wikipedia search fallback now so a real wondering still gets a reading.
    if (rec.fallback && plan.kind === 'search' && !triedReference && wikiUrl) {
      triedReference = true
      const wikiFetch = pageFor(wikiUrl)
      const whtml = wikiSearchHtmlFromJson(wikiFetch.text)
      if (whtml) {
        const wikiRec = readSearch(whtml, wikiUrl, wikiFetch)
        if (!wikiRec.fallback) rec = wikiRec
      }
    }
    const host = state as unknown as { lookups?: LookupRecord[] }
    host.lookups = [...(host.lookups ?? []), rec].slice(-40)
    // The question he carried is now answered or honestly tried: it is let go.
    state.questionCarry = null
    state.sitting = { chair: 'the computer chair', place: 'netcafe', at, pondering: false }
    drift(state, { curiosity: -0.04 }, -0.004)
    // A lookup never closes his stored ask. Only Corbin's own reply in the chat
    // marks an ask answered. A failed read leaves a plain note and keeps the ask
    // open so it can be asked again later.
    for (const ask of openHisAsks(state)) {
      if (sameAskSubject(ask.text, asked) || asked.includes(ask.text) || ask.text.includes(asked)) {
        const note = askLookupNote(host.lookups, ask.text) ?? (rec.fallback ? FAILED_LOOKUP_NOTE : FOUND_LOOKUP_NOTE)
        noteOnAsk(state, ask.id, note, now)
        if (state.plan?.parts) {
          const idx = state.plan.parts.findIndex((p) => p && p.what.includes(ask.id) && p.what.includes(ask.text))
          if (idx >= 0) {
            state.plan.parts[idx] = {
              ...state.plan.parts[idx],
              status: 'paused',
              revisedAt: at,
              note: note === FOUND_LOOKUP_NOTE ? FOUND_PART_NOTE : FAILED_LOOKUP_NOTE,
            }
          }
        }
      }
    }
    // A failed read is recorded in the reading log only: no thought, no topic,
    // no feeling, no learned line.
    if (rec.fallback) {
      state.activity = `sitting at the computer in the internet cafe, after finding nothing useful for ${rec.title}`
      return ok(
        rec.learned,
        {
          address: rec.address,
          url: rec.url,
          lookedUp: rec.title,
          lines: 0,
          learned: rec.learned,
          fallback: true,
          chair: 'the computer chair',
          ...(rec.question ? { question: rec.question } : {}),
          ...(rec.fromWonder?.what ? { fromWonder: rec.fromWonder.what } : {}),
          ...(rec.fromTopic ? { fromTopic: rec.fromTopic } : {}),
        },
        ['The page gave nothing useful to read.'],
      )
    }
    const took = `looked up ${plan.topic} on the computer and read: ${rec.lines[0].slice(0, 120)}`
    state.discoveries = [...(state.discoveries ?? []), { at, text: took, place: 'netcafe' }].slice(-20)
    state.thought = rec.learned
    state.thoughtAt = at
    state.thoughtLog = [
      ...(state.thoughtLog ?? []),
      { at, text: rec.learned, from: 'him' as const, ...(rec.topic ? { topic: rec.topic } : {}), source: 'lookup' as const },
    ].slice(-400)
    state.activity = `sitting at the computer in the internet cafe, looking up ${plan.topic}`
    return ok(
      rec.learned,
      {
        address: rec.address,
        url: rec.url,
        lookedUp: rec.title,
        lines: rec.lines.length,
        learned: rec.learned,
        fallback: false,
        chair: 'the computer chair',
        ...(rec.topic ? { topic: rec.topic } : {}),
        ...(rec.feeling ? { feeling: rec.feeling } : {}),
        ...(rec.question ? { question: rec.question } : {}),
        ...(rec.fromWonder?.what ? { fromWonder: rec.fromWonder.what } : {}),
        ...(rec.fromTopic ? { fromTopic: rec.fromTopic } : {}),
      },
      rec.lines.map((line) => `On the screen: ${line}`),
    )
  }

  if (name === 'walk') {
    const key = (placeNamed(String(params.to ?? 'middle')) ?? 'middle') as SpotKey
    const to = yardPlaceOf(key)
    standAtPlace(key, `walked to ${to.name}`)
    state.activity = `walking to ${to.name}`
    const near = factsOf({ state, soul }).things.slice(0, 2)
    drift(state, { curiosity: -0.02 }, -0.003)
    const insideRoom = roomOfPlace(key)
    return ok(
      insideRoom
        ? `You walked to ${to.name}, in through its open door, and stopped inside at ${insideRoom.station}. ${to.line.charAt(0).toUpperCase()}${to.line.slice(1)}.`
        : lineFor(state, [
            `You walked to ${to.name}. ${to.line.charAt(0).toUpperCase()}${to.line.slice(1)}.`,
            `Your feet took you across the yard to ${to.name}, and you stopped there.`,
            `You crossed the grass to ${to.name}. ${to.line.charAt(0).toUpperCase()}${to.line.slice(1)}.`,
          ]),
      insideRoom
        ? { place: to.key, room: insideRoom.room, station: insideRoom.station, indoors: true, entered: true, via: 'door' }
        : { place: to.key },
      near.length ? [`Close by: ${near.map((t) => `${t.name}, ${t.note}`).join('; ')}.`] : [],
    )
  }

  if (name === 'lap') {
    // the whole yard, in order, as one walk. Every leg puts his feet somewhere
    // real, so the page walks him from place to place and he ends at the house
    const legs = lapLegs()
    const passed: string[] = []
    for (const leg of legs) {
      standAtPlace(leg.place, `walked the lap to ${labelOf(leg.place)}`)
      passed.push(labelOf(leg.place))
    }
    state.activity = 'walking a lap of the yard'
    drift(state, { curiosity: -0.05, rest: 0.02, quiet: -0.04 }, -0.012)
    return ok(
      `You walked one lap of the yard: ${passed.join(', then ')}. ${Math.round(lapSecs() / 60)} minutes of walking, and you are back at the house.`,
      { lap: passed.length, route: passed.join(' > ') },
      [`You passed ${passed.slice(0, -1).join(', ')} on the way, and looked at each of them.`],
    )
  }

  if (name === 'follow') {
    const thing = thingInYard(String(params.at ?? ''))
    if (!thing) return no(`There is nothing in the yard called "${params.at ?? 'that'}" to follow.`)
    const near = [...YARD_PLACES].sort(
      (a, b) =>
        Math.hypot(a.spot.x - thing.x, a.spot.z - thing.z) - Math.hypot(b.spot.x - thing.x, b.spot.z - thing.z),
    )[0]
    standAtPlace(near.key, `followed ${thing.name} from ${near.name}`)
    // he faces the thing itself, not the place
    state.facing = Math.atan2(thing.x - state.spot.x, thing.z - state.spot.z)
    state.activity = `following ${thing.name}`
    state.discoveries = [...(state.discoveries ?? []), { at, text: `${thing.name} — ${thing.note}.`, place: near.key }].slice(-20)
    drift(state, { curiosity: -0.12, quiet: -0.02 }, -0.006)
    return ok(
      `You went to ${thing.name}, from ${near.name}. ${thing.note.charAt(0).toUpperCase()}${thing.note.slice(1)}.`,
      { followed: thing.name, place: near.key },
      [`You are close enough to see it properly now.`],
    )
  }

  if (name === 'pots') {
    const pots = builtOf(state).filter((w) => buildOf(w.build)?.key === 'pot')
    if (!pots.length) return no('You have not built a pot, so there is nothing in one to check.')
    const lines = pots.map((w) => potLine(w, now))
    // what he really sees, in words: the stage of the plant, from the same number
    // the page and the mesh read. A check of the pots always names the stage.
    const stages = pots.map((w) => potStageOf(w, now))
    const planted = pots.filter((w) => w.pot && !w.pot.dead)
    state.activity = 'checking the seed pot'
    // checking the pot is real work on a real thing, so it eases the making want
    // a little: a want that no work act can settle is the other half of a trap
    drift(state, { making: -0.03 }, 0)
    state.discoveries = [...(state.discoveries ?? []), { at, text: stages[0], place }].slice(-20)
    drift(state, { curiosity: -0.04, quiet: -0.04 }, -0.002)
    const cap = (t: string): string => `${t.charAt(0).toUpperCase()}${t.slice(1)}`
    const said =
      pots.length === 1
        ? `You checked the seed pot. ${cap(stages[0])}.`
        : `You checked the pots, one after another. ${stages.map((s, i) => `${i === 0 ? 'The first' : 'The next'}: ${s}.`).join(' ')}`
    // the numbers are added only for a pot that really has something in it: an
    // empty pot says so once, not twice
    const numbers = pots.map((w, i) => (w.pot ? lines[i] : '')).filter(Boolean)
    return ok(
      `${said}${numbers.length ? ` ${numbers.join(' ')}` : ''}`,
      { pots: pots.length, planted: planted.length, stage: stages.join('; ').slice(0, 160) },
      lines,
    )
  }

  if (name === 'obey') {
    // the person's words, turned into work the yard really has
    const ask = newestWork(state)
    if (!ask) return no('The person has not asked you for anything that is still waiting.')
    const said = esc(String(params.say ?? '')).slice(0, 160)
    const close = (answer: string, did: string): void => {
      ask.answer = answer
      ask.doneAt = at
      // a whole line, cut at a space, so the page never shows half a word
      ask.did = did ? shortLine(did, 180) : ''
      if (said) ask.said = said
    }
    // One plain line back to the person, in his chat. Every message of his gets
    // one: an act with no words of its own says what it really did.
    const sayChat = (text: string): void => {
      const line = (text ?? '').replace(/\s+/g, ' ').trim()
      if (!line) return
      const host = state as unknown as { chat?: ChatRecord[] }
      const chat = host.chat ?? []
      // A line that repeats the last one changes its opening first, so the chat
      // never reads as a stuck tape; freshLine adds a second true sentence when
      // the words are still too close to what he just said.
      const opened = varyOpening(state, line)
      const fresh = freshLine(state, opened)
      if (!fresh) return
      host.chat = [...chat, { at, from: 'him' as const, text: fresh.slice(0, 500) }].slice(-80)
    }
    // The line, read by one cheap model call: what he really asked for. That is
    // what happens, always. The ask never runs while a line is waiting.
    // the model's reading, checked against the words he really wrote: a line
    // that says "water" is not a walk, whatever the answer said
    const intent =
      (params.intent ? fixIntent(ask.text, parseIntent(String(params.intent)), state) : null) ?? localIntent(ask.text, state)
    // the reading of the line is kept with it, so the page and the record can say
    // what kind of line it was without sending the same words to a model again
    if (intent && !ask.intent) ask.intent = String(params.intent)
    if (intent && intent.act === 'stop') {
      // A stop is a command like any other: he stops. The rest of the block's
      // acts are dropped, and one short line says so. No other act starts.
      const plan = state.plan
      if (plan?.acts?.length) {
        const keep = plan.acts.filter((a) => Date.parse(a.startedAt ?? '') <= now.getTime())
        plan.acts = keep
      }
      state.activity = 'standing still'
      state.discoveries = [...(state.discoveries ?? []), { at, text: 'stopped at the person\'s word', place }].slice(-20)
      drift(state, { quiet: 0.04 }, -0.002)
      return ok('You stopped what you were doing, at his word, and stood still.', { stopped: true }, [
        'The rest of what you had planned is gone.',
      ])
    }

    if (intent) {
      const done: string[] = []
      const stepResults: { act: string; ok: boolean; message: string }[] = []
      let real = false
      let satAt = ''
      let walkedNow = false
      let walkedTo: SpotKey | '' = ''
      let lastActivity = ''
      // One step at a time inside a request too: the walk is stamped where it
      // happens, and the act it was for starts one real gap later.
      let stepMs = now.getTime()
      const stepNow = (): Date => new Date(stepMs)
      let lastStepAt = now.toISOString()
      const fromAct: Record<string, string | number | boolean> = {}
      const sayInChat = sayChat
      // A walk that really happened is written into the state before the act:
      // its own trace line and its own decision, so the page and the record
      // never show an arrival without the walk that put him there.
      const markWalk = (key: SpotKey, message: string, walkedAt = stepNow().toISOString()): void => {
        walkedNow = true
        walkedTo = key
        lastActivity = state.activity
        lastStepAt = walkedAt
        appendTrace(state, { at: walkedAt, action: 'walk', place: key })
        const rec: DecisionRecord = {
          at: walkedAt,
          startedAt: walkedAt,
          endedAt: walkedAt,
          consider: '',
          notice: '',
          interest: '',
          action: 'walk',
          params: { to: key },
          because: 'the person asked me to go there',
          say: '',
          think: '',
          next: '',
          ok: true,
          result: message.slice(0, 160),
          changes: { ...fromAct, place: key },
          secs: 20,
          model: state.lastCall?.model ?? null,
        }
        storeDecision(state, rec)
      }
      const run = (action: string, p: Record<string, string> = {}): ActionResult => {
        const result = perform({ ...args, action, params: p, now: stepNow() })
        if (result.success) {
          lastStepAt = result.timestamp
          const ms = Date.parse(result.timestamp)
          const gap = Math.max(20, Math.min(60, Math.round(result.secs ?? 30)))
          if (Number.isFinite(ms)) stepMs = Math.max(stepMs, ms + gap * 1000)
        }
        Object.assign(fromAct, result.changes)
        return result
      }
      // Getting somewhere is a real walk with its own words, so a line that names
      // two places shows the walk and then the thing he did there.
      const go = (key: SpotKey): void => {
        if (state.place === key) return
        const walked = run('walk', { to: key })
        if (walked.success) {
          real = true
          lastActivity = state.activity
          done.push(walked.message)
          markWalk(key, walked.message, walked.timestamp)
        }
      }

      // The kind of line decides where his words come from. A question or a remark
      // is answered from his real state, never from the model's reading of it: a
      // reading can be a line about walking, and Corbin got "on my way to the
      // middle" for a question about the tree. A command gets no line here at
      // all: its line is the act's own words, said once the act has really run.
      const lineKind = kindOf(ask.text)
      const computedLine =
        lineKind === 'question'
          ? questionAnswer(ask.text, state)
          : lineKind === 'talk'
            ? talkAnswer(ask.text, state)
            : ''
      const answerLine = ask.replied || computedLine
      if (answerLine) {
        // the answer was already given when the line was taken: one question, one
        // answer, never the same sentence twice in a row
        if (!ask.replied) sayInChat(answerLine)
        done.push(`You answered him in your own words: "${answerLine}"`)
      }

      // One real step of the line. A line that names two places has two steps,
      // and each one is done and written down the same way a single act is.
      const stepDo = (step: { act: string; place?: SpotKey; subject?: string; what?: string }): void => {
        if (step.act === 'sit' && step.place === 'house') {
          // the old two-step line "goto the house and sit on the porch" ends with
          // him at the house on its porch chair; the sit keeps the real chair
          go('house')
          // the walk into the house record is not part of the porch sit trace
          delete fromAct.room
          delete fromAct.via
          delete fromAct.entered
          delete fromAct.indoors
          const r = run('sit')
          real = r.success || real
          if (r.success) satAt = placeLabelOf(state, state.place)
          if (r.success) lastActivity = state.activity
          stepResults.push({ act: 'sit', ok: r.success, message: r.message })
          done.push(r.message)
        } else if (step.act === 'think') {
          const r = run('think', { question: intent.thought || ask.text })
          real = r.success || real
          if (r.success) lastActivity = state.activity
          stepResults.push({ act: 'think', ok: r.success, message: r.message })
          done.push(r.message)
          // one plain thought about it goes on the board, because he asked him to think
          if (intent.note && plainBoardLine(intent.note)) {
            go('board')
            const p = run('pin', { words: intent.note })
            if (p.success) done.push(p.message)
          }
        } else if (step.act === 'walk') {
          const to = (step.place ?? 'middle') as SpotKey
          if (state.place !== to) {
            const r = run('walk', { to })
            real = r.success || real
            stepResults.push({ act: 'walk', ok: r.success, message: r.message })
            done.push(r.message)
            if (r.success) markWalk(to, r.message, r.timestamp)
          }
          // a seat is for sitting on: he does not stop at the bench and leave
          if (to === 'seat') {
            const sat = run('sit')
            if (sat.success) {
              lastActivity = state.activity
              satAt = placeLabelOf(state, 'seat')
              stepResults.push({ act: 'sit', ok: true, message: sat.message })
              done.push(sat.message)
            }
          }
        } else if (step.act === 'sit') {
          const to = (step.place ?? 'seat') as SpotKey
          go(to)
          const r = run('sit')
          stepResults.push({ act: 'sit', ok: r.success, message: r.message })
          if (!r.success) {
            // do not pretend he sat at the seat by the water when he was sent to
            // a place that has nothing to sit on
            done.push(r.message)
            return
          }
          real = true
          lastActivity = state.activity
          satAt = placeLabelOf(state, to)
          done.push(r.message)
        } else if (step.act === 'paint') {
          go('studio')
          // a named thing is painted; a plain picture gets his own subject choice
          const askedThing = thingToPaint(ask.text)
          const explicit = step.subject || askedThing
          if (explicit) {
            const named = step.what || askedThing || explicit
            const r = run('paint', { subject: explicit, title: named, askText: ask.text })
            real = r.success || real
            if (r.success) lastActivity = state.activity
            stepResults.push({ act: 'paint', ok: r.success, message: r.message })
            done.push(r.message)
          } else {
            const choice = chooseSubject(state, soul, stepNow())
            const r = run('paint', { subject: choice.subject, title: choice.subject, paintSource: JSON.stringify(choice) })
            real = r.success || real
            if (r.success) lastActivity = state.activity
            stepResults.push({ act: 'paint', ok: r.success, message: r.message })
            done.push(r.message)
          }
        } else if (step.act === 'look') {
          const to = (step.place ?? 'pond') as SpotKey
          go(to)
          const look = run('look', { at: yardPlaceOf(to).name })
          real = look.success || real
          if (look.success) lastActivity = state.activity
          stepResults.push({ act: 'look', ok: look.success, message: look.message })
          done.push(look.message)
        } else if (step.act === 'lap') {
          const r = run('lap')
          real = r.success || real
          if (r.success) lastActivity = state.activity
          stepResults.push({ act: 'lap', ok: r.success, message: r.message })
          done.push(r.message)
        } else if (step.act === 'plant') {
          const to = step.place === 'greenhouse' ? 'greenhouse' : 'garden'
          go(to)
          const r = run('plant', { seed: step.what || 'a bean seed' })
          real = r.success || real
          if (r.success) lastActivity = state.activity
          stepResults.push({ act: 'plant', ok: r.success, message: r.message })
          done.push(r.message)
        } else if (step.act === 'water') {
          const to = step.place === 'greenhouse' ? 'greenhouse' : 'garden'
          go(to)
          const r = run('water')
          real = r.success || real
          if (r.success) lastActivity = state.activity
          stepResults.push({ act: 'water', ok: r.success, message: r.message })
          done.push(r.message)
        } else if (step.act === 'pick') {
          const to = step.place === 'greenhouse' ? 'greenhouse' : 'garden'
          go(to)
          const r = run('pick', {})
          real = r.success || real
          if (r.success) lastActivity = state.activity
          stepResults.push({ act: 'pick', ok: r.success, message: r.message })
          done.push(r.message)
        } else if (step.act === 'write') {
          go('journal')
          const wonders = ((state as unknown as { wonders?: { text?: string }[] }).wonders ?? []).filter((w) => w?.text)
          const words =
            step.what ||
            String(wonders[wonders.length - 1]?.text ?? '').trim() ||
            String(state.thought ?? '').trim() ||
            'I sat at the desk and wrote one plain line about the yard today.'
          const r = run('write', { words })
          real = r.success || real
          done.push(r.message)
        } else if (step.act === 'pin') {
          go('board')
          const line = intent.note || intent.reply || ask.text
          const r = run('pin', { words: plainBoardLine(line) ? line : '' })
          real = r.success || real
          done.push(r.message)
        } else if (step.act === 'lookup') {
          // one read-only look up at the internet cafe computer: walk there first
          // when the cap allows a try, sit at the computer, read one page and
          // keep a few real lines
          if (!lookupCapReached(state, now)) go('netcafe')
          const r = run('lookup', { query: step.what || intent.what || ask.text })
          real = r.success || real
          if (r.success) lastActivity = state.activity
          stepResults.push({ act: 'lookup', ok: r.success, message: r.message })
          done.push(r.message)
        } else if (KEEPSAKE_JOB_NAMES.has(step.act)) {
          const to = (step.place ?? state.place) as SpotKey
          go(to)
          const r = run(step.act, {})
          real = r.success || real
          if (r.success) lastActivity = state.activity
          stepResults.push({ act: step.act, ok: r.success, message: r.message })
          done.push(r.message)
        }
      }

      // the steps in his order: a two-place line really walks and then sits
      const wantedSteps =
        intent.steps && intent.steps.length
          ? intent.steps
          : [{ act: intent.act, place: intent.place, subject: intent.subject, what: intent.what }]
      // A lookup refused by the rolling-hour cap must not drag him to the cafe
      // first: drop a walk to the cafe that only leads into that lookup.
      const list = lookupCapReached(state, now)
        ? wantedSteps.filter(
            (st, i) =>
              !(st.act === 'walk' && st.place === 'netcafe' && wantedSteps.slice(i + 1).some((x) => x.act === 'lookup')),
          )
        : wantedSteps
      for (const step of list) stepDo(step)

      // A failed act is never covered by a made-up walk: if he tried the act
      // and it failed, the reply says so and why. Only a command with no step
      // at all falls back to a real walk.
      if (!real && !stepResults.length && intent.act === 'walk' && intent.place) {
        // A walk is travel for a reason: only the walk the person asked for
        // is taken here. A failed command is not covered by a walk to the pond.
        const r = run('walk', { to: intent.place })
        if (r.success) {
          real = true
          lastActivity = state.activity
          done.push(r.message)
        }
      }

      // every line of the person's gets a line back. A command's line is built
      // from the real steps that ran, in order: the walk and then the act, or
      // the failure and its reason. Never the first message alone.
      let chatLine = ''
      if (lineKind === 'command' || lineKind === 'mixed') {
        const thinkStep = list.some((st) => st.act === 'think')
        const walkedStep = walkedNow
        const acts = stepResults.filter((s) => s.act !== 'walk' && s.act !== 'answer')
        const lastAct = acts[acts.length - 1]
        const here = placeLabelOf(state, state.place)
        const blankText = (s: string): string => s.replace(/\s+/g, ' ').trim().replace(/\.+$/, '')
        const actWord = (a: string): string =>
          a === 'paint'
            ? 'paint'
            : a === 'sit'
              ? 'sit down'
              : a === 'lookup'
                ? 'look up'
              : a === 'look'
                ? 'look around'
                : a === 'write'
                  ? 'write'
                  : a === 'pin'
                    ? 'pin a line'
                    : a === 'lap'
                      ? 'walk a lap'
                      : KEEPSAKE_JOB_NAMES.has(a)
                        ? a
                        : a
        if (real && satAt) {
          chatLine = walkedStep
            ? `I walked to ${satAt} and sat down${thinkStep ? ' to think' : ''}.`
            : `I sat down at ${satAt}${thinkStep ? ' and thought about it' : ''}.`
        } else if (lastAct && !lastAct.ok) {
          const why = blankText(lastAct.message)
          chatLine = walkedNow
            ? `I walked to ${here}, but I did not ${actWord(lastAct.act)}: ${why}`
            : `I did not ${actWord(lastAct.act)}: ${why}`
        } else if (walkedNow && lastAct && lastAct.ok) {
          let what = ownWordsOf(lastAct.message).replace(/^I\s+/i, '')
          const suffix = ` in ${here}`
          if (what.endsWith(suffix)) what = what.slice(0, -suffix.length)
          chatLine = `I walked to ${here} and ${what}.`
          if (/came out simple/i.test(lastAct.message)) chatLine += ' It came out simple.'
        } else if (real && walkedNow && !acts.length) {
          chatLine = `I walked to ${here}.`
        } else if (real && list.length === 1 && list[0].act === 'walk') {
          chatLine = `I walked to ${here}.`
        } else if (real) {
          const first = done.find((d) => d && !d.startsWith('You answered him'))
          if (first) chatLine = ownWordsOf(first)
        }
        if (chatLine) sayInChat(chatLine)
      }
      const did = done.join(' ').replace(/\s+/g, ' ').trim()
      const didShort = chatLine ? chatLine.replace(/^I /, 'You ') : did
      const lastStep = stepResults[stepResults.length - 1]
      if (real) {
        if (lastActivity) state.activity = lastActivity
        if (lastStep && !lastStep.ok) state.activity = `standing in ${placeLabelOf(state, state.place)}`
        fromAct.activity = state.activity
        if (walkedNow && walkedTo) fromAct.walkedTo = walkedTo
        if (intent.act !== 'walk') {
          appendTrace(state, { at: lastStepAt, action: intent.act, place: state.place })
        }
        close('done', didShort)
        return ok(`${did} The request is closed, and the page says so.`, { request: 'done', intent: intent.act, ...fromAct }, [
          `On your page it now reads: he asked "${ask.text}", and you ${ask.did ?? ''}.`,
        ])
      }
      close('done', didShort)
      state.activity =
        lastStep && !lastStep.ok
          ? `standing in ${placeLabelOf(state, state.place)}`
          : lastActivity ||
            (intent.place === 'seat' && intent.act === 'walk' ? 'sitting at the seat by the water' : intent.doing)
      return ok(`${did} There was no act in that line, so you said so in one line.`, { request: 'done', intent: intent.act, ...fromAct }, [])
    }

    const read = readWork(ask.text, state)
    if (!read) {
      // One honest line, said once: when the line was already answered while it
      // was taken, obey does not say the same refusal again.
      const refused = ask.replied || said || cannotLineFor(ask.text, state)
      close('couldnot', '')
      ask.said = refused
      if (!ask.replied) sayChat(refused)
      state.activity = 'telling him what I can really do nearby'
      return ok(
        `He asked for "${ask.text}". The yard has no action for that, so you did nothing and told him so. The request is closed.`,
        { request: 'could not' },
        [`What he asked for is closed with your reason: "${ask.said ?? ''}".`],
      )
    }
    // "clean the yard" is the real tidy job: it starts the job that removes the
    // real sticks, stones and weeds and sweeps the path, one real act per block
    // until the yard is clean. It never runs one act and stops.
    if (read.action === 'cleanyard') {
      const tidy = ensureTidy(state)
      const oldLeft = tidy.legacy?.length ?? 0
      if (tidyClean(tidy)) {
        close('done', 'the yard is already clean')
        sayChat('The yard is clean: no sticks, stones, weeds or old clutter left, and the path is swept. I walked the yard and checked; everything sits with its building and the paths are clear.')
        state.activity = 'standing in the clean yard'
        return ok(
          'The yard is clean: no sticks, stones, weeds or old clutter are left, and the path is swept. Nothing stands out of place.',
          { request: 'done', intent: 'cleanyard', tidy: 'clean' },
          ['There is nothing left to clean in the yard.'],
        )
      }
      if (!tidy.job?.active) startTidyJob(state, ask.text, now)
      const left = tidyLeftLine(tidy)
      close('done', `started cleaning the yard; still to clean: ${left}`)
      sayChat(
        oldLeft
          ? `I looked over the yard: there are ${oldLeft} old pieces of clutter still out of place, and I will clear them and put them away with the real tidy work. Still to clean: ${left}.`
          : `I started cleaning the yard. I will pick up the sticks, stones and weeds, then sweep the path. Still to clean: ${left}.`,
      )
      state.activity = 'cleaning up the yard'
      return ok(
        `He asked for "${ask.text}". You started cleaning the yard: still to clean are ${left}. You will keep at it across the next blocks until the yard is clean.`,
        { request: 'done', intent: 'cleanyard', tidy: 'started', sticks: tidy.after.sticks, stones: tidy.after.stones, weeds: tidy.after.weeds, pathSwept: tidy.pathSwept, legacy: oldLeft },
        [`The tidy job is open with ${left}. One real tidy act happens in each block until the yard is clean.`],
      )
    }
    // a picture needs a subject, and it is the first one he has not just painted
    const innerParams: Record<string, string> = { ...read.params }
    if (read.action === 'paint') {
      // a named thing keeps his person's words; a plain "paint a picture" is
      // his own subject decision from his inner life, never a map default
      const askedThing = thingToPaint(ask.text)
      if (innerParams.subject) {
        if (!innerParams.title) innerParams.title = askedThing || innerParams.subject
        innerParams.askText = ask.text
      } else if (askedThing) {
        innerParams.subject = askedThing
        if (!innerParams.title) innerParams.title = askedThing
        innerParams.askText = ask.text
      } else {
        const choice = chooseSubject(state, soul, now)
        innerParams.subject = choice.subject
        innerParams.title = choice.subject
        innerParams.paintSource = JSON.stringify(choice)
      }
    }
    let walkedForWork = false
    let innerAt = now
    if (
      read.place &&
      read.action !== 'lap' &&
      read.place !== state.place &&
      !(read.action === 'lookup' && lookupCapReached(state, now))
    ) {
      // A real walk first, with its own trace line and decision, so a picture
      // never appears at the studio without the walk that took him there.
      const walkedAt = now.toISOString()
      const walked = perform({ ...args, action: 'walk', params: { to: read.place }, now: new Date(walkedAt) })
      if (!walked.success) {
        close('couldnot', walked.message)
        if (!said) ask.said = 'I could not walk there just now.'
        sayChat(ask.said ?? '')
        state.activity = 'telling him why that could not be done'
        return ok(
          `He asked for "${ask.text}". You tried to walk there, and the world said no: ${walked.message} The request is closed with that reason.`,
          { request: 'could not' },
          [`What he asked for is closed. Your line about it: "${ask.said ?? ''}".`],
        )
      }
      walkedForWork = true
      appendTrace(state, { at: walked.timestamp, action: 'walk', place: read.place })
      const rec: DecisionRecord = {
        at: walked.timestamp,
        startedAt: walked.timestamp,
        endedAt: walked.timestamp,
        consider: '',
        notice: '',
        interest: '',
        action: 'walk',
        params: { to: read.place },
        because: 'the person asked me to go there',
        say: '',
        think: '',
        next: '',
        ok: true,
        result: walked.message.slice(0, 160),
        changes: { place: read.place },
        secs: 20,
        model: state.lastCall?.model ?? null,
      }
      storeDecision(state, rec)
      const walkMs = Date.parse(walked.timestamp)
      innerAt = new Date((Number.isFinite(walkMs) ? walkMs : now.getTime()) + 20_000)
    }
    const inner = perform({ ...args, action: read.action, params: innerParams, now: innerAt })
    if (!inner.success) {
      close('couldnot', inner.message)
      if (!said)
        ask.said =
          read.action === 'lookup' && lookupCapReached(state, now)
            ? `I did not look up: ${inner.message}`
            : 'I cannot do that right now. I will try again when I can.'
      sayChat(ask.said ?? '')
      state.activity = 'telling him why that could not be done'
      return ok(
        `He asked for "${ask.text}". You tried, and the world said no: ${inner.message} The request is closed with that reason.`,
        { request: 'could not' },
        [`What he asked for is closed. Your line about it: "${ask.said ?? ''}".`],
      )
    }
    appendTrace(state, { at: inner.timestamp, action: read.action, place: state.place })
    close('done', inner.message.replace(/^You /, ''))
    if (!said) {
      const doneWords = ownWordsOf(inner.message).replace(/^I\s+/i, '')
      const line =
        read.action === 'walk'
          ? `I walked to ${placeLabelOf(state, state.place)}.`
          : walkedForWork
            ? `I walked to ${placeLabelOf(state, read.place!)} and ${doneWords}.`
            : ownWordsOf(inner.message)
      sayChat(line)
    }
    state.activity = `doing what he asked: ${read.what}`
    return ok(
      `He asked for "${ask.text}", and you did it: ${inner.message} The request is closed, and the page says so.`,
      { request: 'done', ...inner.changes },
      [`On your page it now reads: he asked "${ask.text}", and you ${ask.did ?? ''}.`],
    )
  }

  if (name === 'paint') {
    if (place !== 'studio' && place !== 'artstudio') return no('The canvas is in the art studio, and you are not there.')
    // the live rule: he must stand at the easel spot itself, not just be in the room
    const easelSpot = spotOf(place)
    if (args.stagePaint && Math.hypot((state.spot?.x ?? 0) - easelSpot.x, (state.spot?.z ?? 0) - easelSpot.z) > 0.5)
      return no('You are not standing at the easel in the art studio.')
    const earlier = madeOf(state).filter((m) => m.kind === 'painting')
    // every title in the gallery, not the last three: two pictures may not carry
    // the same title
    const lastTitles = earlier.map((m) => m.title)
    // the real hour, the day and how many pictures he has already made decide
    // the view, the light and the small detail, so the same subject comes out
    // as a different picture, and a title never repeats one he has just used
    const when = { hour: state.hour, day: state.day, count: earlier.length }
    // the subject decision: the loop's real choice from his inner life, or a
    // thing a person named, or the direct choice of a test/direct call. Never a
    // silent fallback to a pond.
    const asked = String(params.subject ?? '').trim()
    let titleAsk = String(params.title ?? '').trim()
    const retryNo = Math.max(0, Math.floor(Number(params.retry ?? 0)))
    // A drawing that waits for the eyes is not replaced or added to during the wait.
    // A redraw from the judge in the same sitting is the one allowed retry.
    if (retryNo === 0 && paintPendingExpired(state, now)) {
      state.paintPending = null
      state.paintWaitUntil = null
    }
    if (retryNo === 0 && paintPendingBlocks(state, now))
      return no('The picture on the easel is still waiting for the eyes. Do not paint another one yet.')
    // a subject a person asked for keeps their words; a repeat chosen by Rivet
    // falls through to a fresh subject below instead of ending at a refusal
    const personAsked = Boolean(String(params.askText ?? '').trim())
    const passed = readPaintSource(params.paintSource)
    let source: SubjectChoice
    if (passed) {
      source = passed
    } else if (asked) {
      source = sourceForSubject(state, soul, asked, String(params.askText ?? ''))
    } else {
      source = chooseSubject(state, soul, now)
    }
    let subject = source.subject
    let look: PaintLook = source.look
    // A painted subject is a whole noun phrase for a thing he can draw, never a
    // clause, verb, event or abstraction. The fallback order is: a real trace
    // subject, then the wonder or interest thing in his own words, then the
    // real place, and only then a real thing from his world. Never a fragment
    // such as "a how the light".
    const selfSubject = source.self === true || /^myself$/i.test(subject)
    if (subject && !isCoreSubject(subject) && !selfSubject) {
      const fixedSubject = paintSubjectAccepted(subject, 5) || repairPaintName(subject, 5)
      if (fixedSubject) {
        subject = fixedSubject
        source = { ...source, subject: fixedSubject }
      } else {
        subject = ''
      }
    }
    if (!subject) {
      const nowMs = Date.parse(at)
      const traceRows = ((state as unknown as { trace?: { at?: string; action?: string; subject?: string }[] }).trace ?? [])
      const traceThing = [...traceRows]
        .reverse()
        .filter((e) => String(e.action ?? '').toLowerCase() === 'paint')
        .map((e) => {
          const ms = Date.parse(String(e.at ?? ''))
          return { e, gap: Number.isFinite(ms) && Number.isFinite(nowMs) ? Math.abs(nowMs - ms) : Infinity }
        })
        .filter((x) => x.gap <= 2 * 60_000)
        .map((x) => paintSubjectAccepted(String(x.e.subject ?? ''), 5))
        .find(Boolean)
      const interestThing = extractThing(String(source.words ?? ''), state, { preferWorld: true, verbs: true })
      const placeThing = paintSubjectAccepted(placeLabelOf(state, state.place), 5)
      if (traceThing) {
        subject = traceThing
        source = { ...source, subject: traceThing }
      } else if (interestThing) {
        const fixedInterest = repairPaintName(interestThing, 5) || paintSubjectAccepted(interestThing, 5) || repairPaintSubject(interestThing, 5)
        if (fixedInterest) {
          subject = fixedInterest
          source = { ...source, subject: fixedInterest }
        }
      } else if (placeThing) {
        subject = placeThing
        source = { ...source, subject: placeThing }
      }
      if (!subject) {
        const real = realWorldPaintSubject(state)
        source = { ...source, shelf: 'yard', words: real.words, why: real.why, imagined: false, subject: real.subject, look: real.look }
        subject = real.subject
        look = real.look
      } else if (!isCoreSubject(look)) {
        look = lookForSubject(subject)
        source = { ...source, look }
      } else if (source.look === 'generic' || !isPaintLook(look)) {
        look = lookForSubject(subject)
        source = { ...source, look }
      }
    }
    // A place or scene has no scattered generic layout. Refuse that choice and
    // take another fresh subject instead; a subject that already failed twice
    // today with the same look is also left alone.
    const genericMap = look === 'generic' && isMapSceneSubject(subject)
    const failedToday = paintBlockedToday(state, subject, look, now)
    // The judge asked for a sky retry (stars next to the clouds), so allow one
    // more sky try today even after two failed tries with the same look.
    const skyJudgeRetry = Boolean(passed) && paintSubjectKey(subject) === 'sky' && /back for a better try/i.test(String(source.why ?? ''))
    const blockedToday = failedToday && !(skyJudgeRetry && paintFailuresToday(state, subject, look, now) < 3)
    if (!subject || genericMap || (!personAsked && blockedToday && (retryNo === 0 || look === 'generic' || isMapSceneSubject(subject)))) {
      const alt = chooseSubject(state, soul, now)
      const same = paintSubjectKey(alt.subject) === paintSubjectKey(subject) && alt.look === look
      const altGenericMap = alt.look === 'generic' && isMapSceneSubject(alt.subject)
      const checkedAlt = paintSubjectAccepted(alt.subject, 5)
      if (!checkedAlt || same || altGenericMap)
        return no(`The crayon has no real scene layout for ${subject || 'that subject'}, and no other fresh subject is ready today. Choose another subject.`)
      source = { ...alt, subject: checkedAlt }
      subject = checkedAlt
      look = alt.look
    }
    // A subject that missed its blind name three times today is out for the
    // rest of the day: paint another subject instead of trying it again. This
    // also holds when Corbin asked for it; the stop and the substitute are
    // written into state.paintStops so the stop can be read back.
    const missStreak = blindMissStreak(earlier, subject)
    const blindStopped = retryNo === 0 && Boolean(subject) && (missStreak >= 3 || paintStoppedByBlind(state, subject, now))
    if (blindStopped) {
      const stoppedSubject = subject
      const stoppedRows = [...earlier]
        .reverse()
        .filter((m) => paintSubjectKey(String(m.source?.subject ?? m.subject ?? m.title ?? '')) === paintSubjectKey(stoppedSubject))
      const lastMiss = stoppedRows.find((m) => m.drawing?.named === false)
      const misses = Math.max(missStreak, paintBlindMissesToday(state, stoppedSubject, now))
      recordPaintStop(state, stoppedSubject, now, {
        misses,
        lastGuess: String(lastMiss?.drawing?.guess ?? ''),
        ...(lastMiss?.title ? { lastTitle: lastMiss.title } : {}),
      })
      const alt = chooseSubject(state, soul, now)
      const altKey = paintSubjectKey(alt.subject)
      const sameBlocked = !alt.subject || !altKey || altKey === paintSubjectKey(stoppedSubject)
      const altBlocked =
        sameBlocked ||
        paintBlockedToday(state, alt.subject, alt.look, now) ||
        paintStoppedByBlind(state, alt.subject, now) ||
        (alt.look === 'generic' && isMapSceneSubject(alt.subject))
      const checkedAlt = paintSubjectAccepted(alt.subject, 5)
      if (!altBlocked && checkedAlt) {
        recordPaintStop(state, stoppedSubject, now, {
          misses,
          lastGuess: String(lastMiss?.drawing?.guess ?? ''),
          ...(lastMiss?.title ? { lastTitle: lastMiss.title } : {}),
          instead: checkedAlt,
        })
        source = { ...alt, subject: checkedAlt }
        subject = checkedAlt
        look = alt.look
        titleAsk = ''
      } else {
        return no(`The blind guess missed ${stoppedSubject} three times in a row, so it is out for today, and no other fresh subject is ready today. Choose another subject.`)
      }
    }
    // A paint that repeats a subject from his last eight paintings moves to the
    // next fresh subject from his shelves, with chooseSubject and its map rules,
    // so the attempt ends in a picture rather than a refusal and a walk away.
    const recentSubjectKeys = new Set(
      earlier
        .slice(-8)
        .map((m) => paintSubjectKey(String(m.source?.subject ?? m.subject ?? m.title ?? '')))
        .filter(Boolean),
    )
    // A judge note on this subject asks for the next picture of the SAME
    // subject, so an asked repeat stays and follows the note.
    const subjectKeyForNote = paintSubjectKey(subject)
    const sameSubjectRows = earlier.filter(
      (m) =>
        m.kind === 'painting' &&
        paintSubjectKey(String(m.source?.subject ?? m.subject ?? m.title ?? '')) === subjectKeyForNote,
    )
    const lastSame = sameSubjectRows[sameSubjectRows.length - 1]
    const blindMiss = lastSame?.drawing?.named === false ? lastSame : null
    const hasJudgeSteer = earlier.some(
      (m) =>
        m.kind === 'painting' &&
        paintSubjectKey(String(m.source?.subject ?? m.subject ?? m.title ?? '')) === subjectKeyForNote &&
        Boolean(m.note && (m.note.weak || m.note.next || (m.note.fixes && m.note.fixes.length))),
    )
    const hasBlindSteer = Boolean(blindMiss)
    if (retryNo === 0 && !personAsked && !hasJudgeSteer && !hasBlindSteer && recentSubjectKeys.has(paintSubjectKey(subject))) {
      const alt = chooseSubject(state, soul, now)
      const altKey = paintSubjectKey(alt.subject)
      const altBlocked = !alt.subject || !altKey || recentSubjectKeys.has(altKey) || paintBlockedToday(state, alt.subject, alt.look, now)
      const altMap = alt.look === 'generic' && isMapSceneSubject(alt.subject)
      const checkedAlt = paintSubjectAccepted(alt.subject, 5)
      if (!altBlocked && !altMap && checkedAlt) {
        source = { ...alt, subject: checkedAlt }
        subject = checkedAlt
        look = alt.look
        titleAsk = ''
      }
    }
    // The subject and the title are plain names of the thing on the paper:
    // no trailing count and no stray view or mood adjective. The look, which is
    // the stable subject key, is kept as it is so gallery order does not move.
    const core = isCoreSubject(subject)
    if (core || selfSubject) subject = plainPaintingName(subject) || subject
    else subject = paintSubjectAccepted(subject, 5) || repairPaintName(subject, 5) || subject
    const coreFinal = isCoreSubject(subject)
    const lookCore = isCoreSubject(look) ? look : null
    const rawNamed = titleAsk || (coreFinal ? paintedWordsOf('', subject, labelOf(spotOf(state.place).key)) : subject)
    const paintHour = Number.isFinite(Number(state.hour)) ? Number(state.hour) : 12
    const namedRaw = dropWrongPaintTimeWord(capWholeWords(plainPaintingName(rawNamed), 40), paintHour)
    // A title is a plain name of the thing drawn: never I-start, mid capital
    // or a memory/act sentence. A bad candidate falls back to the subject.
    const named = paintingTitleGood(namedRaw) ? namedRaw : ''
    const subjectPlain = plainPaintingName(subject) || plainPaintingName(subjectTitle(subject, when))
    // a title has to name the thing that is really on the paper, real or imagined
    const fits = titleFitsPaint(named, subject, look, source.imagined)
    const words = capWholeWords(fits && named ? named : subjectPlain, 40)
    const picked = dropWrongPaintTimeWord(plainPaintingName(uniqueTitle(words, lastTitles, when)) || words, paintHour)
    let title = paintTitleCutsSubject(picked, subjectPlain)
      ? capWholeWords(subjectPlain, 40)
      : paintingTitleGood(picked)
        ? picked
        : capWholeWords(subjectPlain, 40)
    if (!paintingTitleGood(title)) title = capWholeWords(subjectPlain, 40)
    if (!paintNameAccepted(title, 6)) title = capWholeWords(subjectPlain, 40)
    if (!paintingTitleGood(title)) title = paintSubjectAccepted(subject, 5)
    // A tail such as a time word can be dropped after the unique pick; never
    // let that leave two recent pictures with the same title. Each new title is
    // built fresh from the plain subject and one view or detail, never appended
    // onto the old title string, and the cap falls on a whole word.
    const usedTitles = new Set(lastTitles.map((t) => String(t ?? '').trim().toLowerCase()).filter(Boolean))
    if (usedTitles.has(title.trim().toLowerCase())) {
      const viewTail = ['from the left', 'from the right', 'from above', 'from low down', 'close up', 'in a wide view']
      const tails = [...viewTail, 'with a small detail', ...viewTail.map((v) => `with a small detail ${v}`)]
      const base = subjectPlain || plainPaintingName(title)
      for (const tail of tails) {
        const candidate = capWholeWords(plainPaintingName(freshTitle(base, tail)), 40)
        if (paintingTitleGood(candidate) && !usedTitles.has(candidate.trim().toLowerCase())) {
          title = candidate
          break
        }
      }
      if (usedTitles.has(title.trim().toLowerCase())) {
        const candidate = capWholeWords(plainPaintingName(freshTitle(base, 'again')), 40)
        if (paintingTitleGood(candidate) && !usedTitles.has(candidate.trim().toLowerCase())) title = candidate
      }
    }
    // his own note on the last picture asks for one concrete change, and this
    // picture makes it: three colours when he said the picture carried too many,
    // the thing off the middle when he said it sat there, a bigger thing when he
    // said it did not read. The numbers either side are kept with the picture.
    // His judge steers the next picture of the SAME subject: find the latest
    // picture of this subject that carries a judge note, even when other
    // subjects were painted in between.
    const subjectKeyNow = paintSubjectKey(subject)
    const lastOverall = earlier[earlier.length - 1]
    const steered = [...earlier]
      .reverse()
      .find(
        (m) =>
          m.kind === 'painting' &&
          paintSubjectKey(String(m.source?.subject ?? m.subject ?? m.title ?? '')) === subjectKeyNow &&
          Boolean(m.note && (m.note.weak || m.note.next || (m.note.fixes && m.note.fixes.length))),
      )
    const before = blindMiss ?? steered ?? lastOverall
    // a redraw in the same sitting follows the judge's note for this subject;
    // a failed blind guess on the last picture of this subject changes its parts,
    // and the judge's next line is still fed into the next try for the subject
    const redrawGuide = String(params.paintGuide ?? '').replace(/\s+/g, ' ').trim().slice(0, 180)
    const judgeNext = String(steered?.note?.next ?? steered?.note?.weak ?? '').replace(/\s+/g, ' ').trim().slice(0, 180)
    const redraw = retryNo > 0
    const order = redraw
      ? nextOrder({ next: redrawGuide, weak: redrawGuide, fixes: [] })
      : blindMiss
        ? blindOrder(subject, String(blindMiss.drawing?.guess ?? ''), blindMiss.title ?? '', judgeNext)
        : nextOrder(steered?.note)
    const guide = redraw ? redrawGuide : String(order?.next ?? judgeNext).slice(0, 180)
    const lastComp = before?.drawing?.composition ?? null
    const lastPick = redraw ? null : lastComp
    const avoidCentre = order?.rule === 'light in a corner'
    const compCount = when.count + retryNo * 3
    const comp = pickComposition(compCount, lastPick, { avoidCentre })
    if (!redraw && sameComposition(comp, lastComp))
      return no('That would be the same picture as the last one, the same light, the same ground and the same colours. Change one of them and paint it again.')
    let drawing = compose(subject, title, when, comp, order, { look, imagined: source.imagined, retry: retryNo, guide })
    // a fitted palette can land on the same colours as the last picture: move
    // the pick on until the real painted composition is different
    for (let tries = 1; tries < 6 && !redraw && sameComposition(drawing.composition, lastComp); tries++) {
      const other = pickComposition(compCount + tries, lastPick, { avoidCentre })
      drawing = compose(subject, title, when, other, order, { look, imagined: source.imagined, retry: retryNo, guide })
    }
    if (!redraw && sameComposition(drawing.composition, lastComp))
      return no('That would be the same picture as the last one, the same light, the same ground and the same colours. Change one of them and paint it again.')
    // what a reader makes of the picture, from the picture alone
    const seen = lookCore ? readingOf(drawing, lookCore) : { key: null, ok: false, why: 'imagined', read: false }
    const after = measure(drawing)
    const steeredFrom = redraw ? lastOverall : before
    const was = steeredFrom?.drawing ? measure(steeredFrom.drawing) : null
    const key = figureKey(drawing)
    if (!redraw && earlier.slice(-4).some((m) => m.drawing && figureKey(m.drawing) === key))
      return no(`That would be the picture you already have of ${subject}, the same blocks in the same place. Change the view or the light and paint it again.`)
    const id = `painting-${now.getTime()}${redraw ? `-r${retryNo + 1}` : ''}`
    const self = source.self === true || /\b(self[- ]?portrait|myself|my own face|my face)\b/i.test(`${title} ${subject} ${source.words}`)
    const coreUsed = coreFinal || self
    // the seeing step: one or two plain sentences of what he pictures before drawing,
    // always with the same accepted subject as the try and the made row
    const seeing = paintSeeingLine(source.seeing, subject, look, drawing.composition)
    // the plan he made before drawing: the three to five shapes that make it read
    const plan = planLines(drawing.plan)
    const planText = plan.join('; ')
    const stored: PaintSource = {
      shelf: source.shelf,
      words: source.words,
      why: source.why,
      imagined: source.imagined,
      subject,
      look,
      ...(self ? { self: true } : {}),
      seeing,
      ...(plan.length ? { plan } : {}),
      ...(source.decision ? { decision: source.decision } : {}),
      ...(source.at ? { at: source.at } : {}),
      ...(source.mood ? { mood: source.mood } : {}),
      ...(source.feeling ? { feeling: source.feeling } : {}),
    }
    const madeItem: Made = {
      id,
      at,
      kind: 'painting',
      title,
      drawing,
      subject,
      subjectKey: paintKeyForSubject(subject),
      place,
      ...(self ? { self: true } : {}),
      source: stored,
      day: state.day,
      ...(order
        ? {
            followed: {
              rule: order.rule,
              because: order.because,
              before: was,
              after,
              ...(order.blind ? { guess: order.blind.guess, missing: order.blind.missing } : {}),
              ...(order.next ? { next: order.next } : {}),
            },
          }
        : {}),
    }
    const colours = new Set(drawing.shapes.filter((s) => s.color !== 'dark').map((s) => s.color))
    drift(state, { making: -0.14, curiosity: -0.03, quiet: 0.01 }, -0.012)
    state.mood = clamp01(state.mood + 0.02)
    const drewShape = lookCore
      ? SUBJECT_NOTES[lookCore]
      : (LOOK_NOTES[look as keyof typeof LOOK_NOTES] ?? 'a thing drawn as you imagine it')
    const drew = source.imagined && !coreUsed ? `${drewShape}, drawn as you imagine it` : drewShape
    const simple = !lookCore && look === 'generic'
    const simpleLine = simple ? ` The crayon only has a simple shape for ${subject}, so it came out simple.` : ''
    state.room = roomNameOf(place)
    state.lastAction = 'easel'
    if (args.stagePaint) {
      // The drawing waits on the easel. It is not in made, not the new picture,
      // and not called painted until the vision judge passes it in this sitting.
      const pending: PendingPainting = {
        ...madeItem,
        try: retryNo + 1,
        guide,
        station: 'the easel',
      }
      state.paintPending = pending
      state.activity = `drawing ${subject} at the easel`
      return ok(
        `You drew ${words} at the easel in the art studio. It is on the canvas, waiting for the judge. ${drawing.shapes.length} shapes in ${colours.size} colours.${simpleLine}`,
        {
          pending: true,
          drawing: title,
          attempt: retryNo + 1,
          place,
          station: roomOfPlace(place)?.station ?? 'the easel',
          easel: true,
          subject,
          source: source.shelf,
          imagined: source.imagined,
          self,
          seeing,
          shapes: drawing.shapes.length,
          colours: colours.size,
          reads: source.imagined && !core ? 'imagined' : (seen.key ?? 'nothing'),
          simple,
          room: roomNameOf(place) ?? 'the art studio',
          indoors: true,
          activity: `drawing ${subject} at the easel`,
          ...(order ? { change: `${order.rule}, ${order.because}` } : {}),
        },
        [
          ...(planText ? [`Before you drew it you planned: ${planText}.`] : []),
          `Before you drew it you saw: "${seeing}"`,
          `The subject came from your ${source.shelf} shelf: "${source.words.slice(0, 120)}".${source.imagined ? ' You drew it as you imagined it.' : ''}`,
          'The drawing waits on the easel for the judge. It is kept once the judge has looked at it.',
        ],
      )
    }
    put(state, madeItem)
    state.picture = id
    // where he really painted: inside the art studio at the easel
    const where = place === 'studio' || place === 'artstudio' ? ' in the art studio' : ''
    state.activity = place === 'studio' || place === 'artstudio' ? `painting ${subject} in the art studio` : `painting ${subject} at the easel`
    return ok(
      `You painted ${words}${where}. It is ${drew}. ${drawing.shapes.length} shapes in ${colours.size} colours, on the canvas.${simpleLine}`,
      {
        painting: title,
        place,
        subject,
        source: source.shelf,
        imagined: source.imagined,
        self,
        seeing,
        shapes: drawing.shapes.length,
        colours: colours.size,
        reads: source.imagined && !core ? 'imagined' : (seen.key ?? 'nothing'),
        simple,
        room: roomNameOf(place) ?? 'the art studio',
        station: roomOfPlace(place)?.station ?? 'the easel',
        indoors: true,
        ...(order ? { change: `${order.rule}, ${order.because}` } : {}),
      },
      [
        ...(planText ? [`Before you drew it you planned: ${planText}.`] : []),
        `Before you drew it you saw: "${seeing}"`,
        `The subject came from your ${source.shelf} shelf: "${source.words.slice(0, 120)}".${source.imagined ? ' You drew it as you imagined it.' : ''}`,
        `The canvas now shows ${title}. Step back and look at it when you are ready.`,
      ],
    )
  }

  if (name === 'examine' && place === 'artstudio') {
    const pics = madeOf(state).filter((m) => m.kind === 'painting' && m.drawing).slice(-3).reverse()
    state.activity = 'looking at the finished canvases in the art studio'
    drift(state, { curiosity: 0.01, quiet: -0.02 }, -0.002)
    return ok(
      pics.length
        ? `You looked at the shelf of finished canvases in the art studio. ${pics.length === 1 ? 'One canvas hangs there' : `${pics.length} canvases hang there`}: ${pics.map((p) => `"${p.title}"`).join(', ')}.`
        : 'You looked at the shelf of finished canvases in the art studio. The shelf is ready, with bare canvases waiting for the first picture.',
      { examined: 'the finished canvases', canvases: pics.length },
    )
  }
  if (name === 'examine' && place === 'journalnook') {
    state.activity = 'looking at the writing desk in the journaling place'
    return ok('You looked at the writing desk in the journaling place. The paper is squared under a small lamp, the stool waits beside it and the quill sign points to the door.', { examined: 'the writing desk' })
  }
  if (name === 'examine' && place === 'bench') {
    state.activity = 'looking at the bench and the new street'
    drift(state, { curiosity: 0.01, quiet: -0.02 }, -0.002)
    return ok('You looked at the bench on the east lot. It is one wooden bench facing the new street, and a small tree stands beside it.', { examined: 'the bench' })
  }
  if (name === 'examine' && place === 'journal') {
    const last = [...(state.journal ?? [])].reverse().find((j) => j.text)
    state.activity = 'looking at the notebook'
    return ok(last ? `You looked at the notebook. The last line you wrote: "` + String(last.text).slice(0, 120) + `".` : 'You looked at the notebook. It lies open at a clean page, with no line on it yet.', { examined: 'the notebook' })
  }
  if (name === 'examine' && place === 'garden') {
    const beds = bedsOf(state)
    state.activity = 'looking at the garden bed'
    return ok(`You looked at the garden bed. ${beds.map((b) => bedLine(b, new Date())).join(' ')}`, { examined: 'the garden bed' })
  }
  if (name === 'examine' && place === 'sandbox') {
    const st = statueOf(state)
    const sand = sandboxLine(sandboxOf(state))
    state.activity = st ? 'looking at the statue' : 'looking at the sandbox'
    return ok(
      st
        ? `You looked at the statue of ${st.subject}. It is at step ${st.stage} of ${STATUE_STAGES}. ${sand}`
        : `You looked at the sandbox. ${sand} There is no stone in it yet.`,
      { examined: st ? 'the statue' : 'the sandbox' },
    )
  }
  if (name === 'examine' && place === 'streetbench') {
    state.activity = 'looking at the street bench'
    return ok('You looked at the street bench. The slats are straight and dry, and it faces the row of buildings.', { examined: 'the bench' })
  }
  if (name === 'examine' && place === 'house') {
    const pot = builtOf(state).find((w) => w.build === 'pot' && w.pot && !w.pot.dead)?.pot
    state.activity = 'looking at the porch and the pot'
    return ok(pot ? `You looked at the porch and the pot on it. ${pot.seed} grows in it, ${Math.round(pot.growth * 100)} of 100 grown.` : 'You looked at the porch. The boards are swept and bare, and there is no pot on it yet.', { examined: 'the porch' })
  }
  if (name === 'examine' && place === 'porch') {
    state.activity = 'looking out from the porch'
    drift(state, { curiosity: 0.01, quiet: -0.02 }, -0.002)
    return ok('You looked out from the porch over the yard. The chair faces the open grass and the path lies below.', { examined: 'the porch' })
  }
  if (name === 'examine' && place === 'parkbench') {
    state.activity = 'looking at the park bench'
    drift(state, { curiosity: 0.01, quiet: -0.02 }, -0.002)
    return ok('You looked at the bench in the open park. It faces the pond, and the water lies flat beyond it.', { examined: 'the park bench' })
  }
  if (name === 'tidy' && (place === 'studio' || place === 'house' || place === 'journal' || place === 'artstudio' || place === 'journalnook')) {
    const said: Record<string, { note: string; line: string; act: string }> = {
      studio: { note: 'the brushes stand in order by the canvas', line: 'You set the brushes in order by the canvas, clean and head up.', act: 'tidying the brushes' },
      artstudio: { note: 'the paint pots are wiped and set in a row by the easel', line: 'You wiped the paint pots clean and set them in a row by the easel.', act: 'tidying the paint' },
      house: { note: 'the porch is swept clear', line: 'You swept the porch clear and set the mat straight.', act: 'tidying the porch' },
      journal: { note: 'the notebook is squared and the pencil laid straight', line: 'You squared the notebook and laid the pencil straight beside it.', act: 'squaring the notebook' },
      journalnook: { note: 'the paper is squared and the pencil laid straight beside the lamp', line: 'You squared the paper and laid the pencil straight beside the small lamp.', act: 'squaring the paper' },
    }
    const w = (state.world ?? {}) as unknown as Record<string, unknown>
    const list = Array.isArray(w.work) ? (w.work as unknown[]) : []
    w.work = [...list, { at: now.toISOString(), act: 'tidy', place, note: said[place].note }].slice(-20)
    w.tidied = Number(w.tidied ?? 0) + 1
    state.world = w as unknown as CreatureState['world']
    state.activity = said[place].act
    drift(state, { quiet: -0.04 }, 0.002)
    return ok(said[place].line, { tidied: place })
  }
  if (name === 'examine') {
    if (place !== 'studio') return no('The picture is in the art studio, and you are not standing there.')
    const painting = [...madeOf(state)].reverse().find((m) => m.kind === 'painting')
    if (!painting) return no('There is no finished picture on the easel yet.')
    state.activity = `standing back from "${painting.title}"`
    drift(state, { curiosity: 0.01, quiet: -0.02 }, -0.002)
    const note = painting.note
    // the picture he made is named by the record of what was drawn on it, not by
    // whatever the note happens to see
    const look = painting.source?.look ?? painting.subjectKey
    const drew = look
      ? (SUBJECT_NOTES[look as SubjectKey] ?? LOOK_NOTES[look as keyof typeof LOOK_NOTES] ?? painting.subject ?? '')
      : (painting.subject ?? '')
    const of = drew ? ` You painted ${painting.subject}: ${drew}.` : ''
    return ok(
      note
        ? `You stood back from "${painting.title}".${of} The older painter said: works "${note.works}", weak "${note.weak}", next "${note.next}".`
        : `You stood back from "${painting.title}".${of} Nobody has looked at it closely yet, so there is no note on it.`,
      { examined: painting.title },
      note ? ['The note is about the picture in front of you, not about any other.'] : [],
    )
  }

  if (name === 'sculpt') {
    // The statue is his: he names what the stone is for and says why, in his own
    // words, and both are kept with it. Nothing here picks the subject for him,
    // and nothing writes a reason he did not give.
    if (place !== 'sandbox') return no('The stone stands in the sand, and you are not there.')
    const live = statueOf(state)
    if (!live || (live.stage >= STATUE_STAGES && statueReadyForNew(live, now))) {
      const started = beginStatue(state, params.subject ?? '', params.because ?? '', now)
      if (!started)
        return no(
          'You have not said what the stone is, or why. Name the thing you want to honour and say why, in your own words.',
        )
      state.activity = `beginning a statue of ${started.subject}`
      drift(state, { making: -0.1, quiet: -0.02 }, -0.01)
      return ok(
        `You began a statue of ${started.subject}. In your own words, you are making it because ${started.reason} Right now it is ${statueWords(0)}.`,
        { statue: started.subject, stage: 0 },
        [`The sand holds ${statueWords(0)}. It will take several sessions to stand up.`],
      )
    }
    if (live.stage >= STATUE_STAGES)
      return no(`The statue of ${live.subject} is finished, and the stone will not take another cut. Stand and look at it instead.`)
    const step = workStatue(state, now)
    if (!step) return no('The stone did not change, so nothing was cut this time.')
    state.activity = `working on the statue of ${step.statue.subject}`
    drift(state, { making: -0.1 }, -0.012)
    return ok(
      `You worked the statue of ${step.statue.subject}. Now it is ${step.words}.`,
      { statue: step.statue.subject, stage: step.stage },
      [
        step.done
          ? `The statue of ${step.statue.subject} is finished: ${step.words}.`
          : `Step ${step.stage} of ${STATUE_STAGES}: ${step.words}.`,
      ],
    )
  }

  if (name === 'write') {
    if (place !== 'journal' && place !== 'journalnook')
      return no('The paper and the pencil are on the desk and in the journaling place, and you are not there.')
    const nook = place === 'journalnook'
    let text = plainJournalText(esc(params.words ?? '')).slice(0, 400)
    let rebuilt = false
    // A refused fragment gets one rebuild from his own trace into a whole
    // sentence in his words, and then it is written.
    if (!text || !journalSentenceGood(text)) {
      const built = journalLineFromTrace(state, at)
      if (built) {
        text = built
        rebuilt = true
      } else if (!text) {
        return no('You sat with the pencil, but there were no words to write.')
      } else {
        return no('A journal line is a whole sentence with a capital, not a fragment.')
      }
    }
    const recent = (state.journal ?? []).slice(-3).map((j) => j.text)
    if (!rebuilt && closeTo(text, recent))
      return no('You already wrote nearly that line. Say something else, or leave the pencil down.')
    const exactKey = (v: unknown): string => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    if ((state.journal ?? []).some((j) => exactKey(j.text) === exactKey(text)))
      return no('You already wrote nearly that line. Say something else, or leave the pencil down.')
    if (!rebuilt && !nook && !journalEntryAllowed({ day: state.day, journal: state.journal, plan: state.plan, wonders: state.wonders }, text, at))
      return no('You already wrote one line in this window. Say something else later, or leave the pencil down.')
    if (nook && (state.journaling ?? []).some((e) => e && e.text.toLowerCase() === text.toLowerCase()))
      return no('That diary line is already on the desk at the journaling place. Say something else, or leave the pencil down.')
    const block = plainJournalText(plainJournalBlock(currentPlanPartWhat(state.plan) || state.intention?.title || state.plan?.goal || 'today'))
    state.journal = retainJournal([...(state.journal ?? []), { at, day: state.day, block, text, source: 'own' as const }], state)
    if (nook) {
      state.journaling = [...(state.journaling ?? []), { at, who: state.name || 'Rivet', text }].slice(-60)
    }
    state.activity = nook ? 'sitting on the stool, writing a diary line at the desk in the journaling place' : place === 'journal' ? 'writing in my journal at the desk in the journaling place' : 'writing at the desk'
    state.room = roomNameOf(place)
    drift(state, { making: -0.05, quiet: -0.03 }, -0.004)
    return ok(nook ? `You sat at the writing desk in the journaling place and wrote this diary line: "${text}" It stays on the desk for the next robot to read.` : `You wrote this in your journal: "${text}"`, {
      journal: text.slice(0, 80),
      ...(nook ? { journaling: text.slice(0, 80) } : {}),
      place,
      room: roomNameOf(place) ?? 'the journaling place',
      station: roomOfPlace(place)?.station ?? 'the desk',
      indoors: true,
    })
  }

  if (name === 'page') {
    if (place !== 'journal') return no('A page is written in the journaling place, and you are not there.')
    // A page is his real day: the text and title come only from the real trace
    // and made rows of this day, never from wonder lines or model words. A
    // thin day has no page yet.
    const built = buildRealDayPage(state, now)
    if (!built) return no('The day has too few real things in it for a page yet. Let the day fill first.')
    const text = built.text
    const title = built.title
    // A second page with the same words on the same day is refused; say what is different.
    const dayKey = localDateKey(now)
    const textKey = (raw: unknown): string => String(raw ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    const sameDayPage = madeOf(state).some((m) => {
      if (!m || m.kind !== 'page' || !textKey(m.text)) return false
      const at = Date.parse(String(m.at ?? ''))
      const sameDay = (Number.isFinite(at) && localDateKey(new Date(at)) === dayKey) || (state.day !== undefined && String(m.day ?? '') === String(state.day))
      return sameDay && textKey(m.text) === textKey(text)
    })
    if (sameDayPage) return no('A page with these same words is already made today. Write what is different, or leave the page as it is.')
    if (!title || text.split(/\s+/).length < 8) return no('The page had no title or too few real words, so nothing was put up.')
    const slug = slugOf(title, now)
    const file = resolve(args.madeDir, slug, 'index.html')
    try {
      mkdirSync(dirname(file), { recursive: true })
      const when = `day ${state.day}, ${Math.floor(state.hour)}:${String(Math.round((state.hour % 1) * 60)).padStart(2, '0')}`
      writeFileSync(file, pageHtml(title, text, when), 'utf8')
    } catch (err) {
      return no(`The page could not be written to the site: ${err instanceof Error ? err.message : String(err)}`)
    }
    // A made entry is a link the person can tap. If the file is not really on
    // disk, the entry is saved as words only, with no dead href.
    const saved = existsSync(file)
    const id = `page-${now.getTime()}`
    put(state, { id, at, kind: 'page', title, text, ...(saved ? { href: `made/${slug}/index.html` } : {}), day: state.day })
    state.activity = 'writing a new page at the desk in the journaling place'
    state.room = roomNameOf('journal')
    drift(state, { making: -0.12, quiet: -0.02 }, -0.01)
    return ok(
      `You wrote a page called "${title}" and put it up where the person can open it.`,
      {
        page: title,
        words: text.split(/\s+/).length,
        room: roomNameOf('journal') ?? 'the journaling place',
        station: roomOfPlace('journal')?.station ?? 'the desk',
        indoors: true,
      },
      [`It is live at made/${slug}/index.html.`],
    )
  }

  if (name === 'pin') {
    if (place !== 'board') return no('The notice board is across the yard, and you are not at it.')
    const text = esc(params.words ?? '').slice(0, 140)
    if (!text) return no('You stood at the board with nothing to pin up.')
    // one plain sentence about a real thing, never a riddle about meaning
    if (!plainBoardLine(text))
      return no(
        `"${text}" is not one plain line about a real thing. Say what you did or saw, in one sentence, in your own words.`,
      )
    const board = state.board ?? []
    const last = board[board.length - 1]
    if (last && last.text.toLowerCase() === text.toLowerCase()) return no('That line is already on the board.')
    if (last && sameThing(last.text, text)) return no('That is the same thing you said last time. Say something else you saw.')
    if (closeTo(text, board.slice(-3).map((b) => b.text)))
      return no('That is nearly one of your last three lines on the board. Say something else, or leave it off.')
    state.board = [...board, { at, text, read: false }]
    state.activity = 'pinning a line on the board'
    drift(state, { company: -0.06 }, -0.002)
    return ok(`You pinned this line on the board: "${text}"`, { board: text }, ['The person will see it when he looks.'])
  }

  if (name === 'ask') {
    // One plain question, in his own words: one sentence, a question mark at the
    // end, twenty words at most. That is what the person can answer in the chat.
    // A line that is not a question is refused here, so the ask never reaches
    // him as a paragraph, and the ask waits for the next block instead.
    const question = twoSentences(esc(params.question ?? '').trim())
    if (!question) return no('You meant to ask a question, but there were no words for it.')
    if (!isAskQuestion(question))
      return no(`"${question}" is not one plain question. Ask it in one sentence, twenty words at most, ending with a question mark.`)
    // the person's own sentence given back with words added is not his want
    const thread = (state as unknown as { chat?: ChatRecord[] }).chat ?? []
    const lastPerson = [...thread].reverse().find((c) => c.from === 'person')?.text ?? ''
    if (lastPerson && sharesWords(question, lastPerson))
      return no('That is the person\'s own sentence handed back. Ask for something you want, in your own words, or ask about a thing in the yard.')
    if (hasOpenAsk(state))
      return no('You already have a question open with the person. One at a time, until he answers it.')
    const host = state as unknown as { ask?: AskRecord; chat?: ChatRecord[] }
    // keep every real ask in state, so an answered ask stays listed and never
    // reads as open again. Old direct calls keep the plain state.ask fallback.
    const rec = recordAsk(state, question, now)
    if (!rec) host.ask = { at, text: question }
    // A repeat of an open ask bumps that ask instead of adding a second chat line.
    if (!rec || rec.at === at) {
      host.chat = [...(host.chat ?? []), { at, from: 'him' as const, text: question, open: true }].slice(-80)
    }
    state.activity = 'writing one question for the person'
    drift(state, { company: -0.04 }, -0.001)
    return ok(
      `You wrote one question for the person: "${question}"`,
      { ask: question },
      ['It waits in the chat until he answers it, in his own words.'],
    )
  }

  // ---- real work at the places: no words needed, a real change in the record --
  if (name === 'weed' || name === 'rake' || name === 'stack' || name === 'porch' || name === 'lakeside' || name === 'line') {
    const need: Record<string, string> = { weed: 'garden', rake: 'garden', stack: 'garden', porch: 'house', lakeside: 'pond', line: 'studio' }
    const lakeHere = place === 'pond' || place === 'reeds' || place === 'seat'
    const okHere = name === 'porch' ? place === 'house' || place === 'porch' : name === 'stack' ? place === 'garden' || place === 'streetbench' : name === 'lakeside' ? lakeHere : place === need[name]
    if (!okHere) return no(`That is not done where you stand.`)
    const w = (state.world ?? {}) as unknown as Record<string, unknown>
    const list = Array.isArray(w.work) ? (w.work as unknown[]) : []
    const said: Record<string, { note: string; line: string }> = {
      weed: { note: 'the garden bed is weeded, the soil clean around the rows', line: 'You weeded the garden bed. The dark soil is clean around the rows.' },
      rake: { note: 'the garden bed is raked smooth', line: 'You raked the garden bed smooth around the rows.' },
      stack: { note: 'one more piece of wood is stacked by the garden', line: 'You stacked wood by the garden, square and neat.' },
      porch: { note: 'sat on the porch of the house and rested', line: 'You sat on the porch of the house and rested.' },
      lakeside: { note: 'sat by the water and thought', line: 'You sat by the water, relaxed, and turned one thing over in your head.' },
      line: { note: 'added one line to the picture on the canvas', line: 'You added one line to the picture on the canvas.' },
    }
    w.work = [...list, { at: now.toISOString(), act: name, place, note: said[name].note }].slice(-20)
    if (name === 'stack') w.wood = Number(w.wood ?? 0) + 1
    if (name === 'line') w.lines = Number(w.lines ?? 0) + 1
    state.world = w as unknown as CreatureState['world']
    state.activity = name === 'weed' ? 'weeding the garden bed' : name === 'rake' ? 'raking the garden bed' : name === 'stack' ? 'stacking wood by the garden' : name === 'porch' ? 'sitting on the porch' : name === 'lakeside' ? 'thinking by the water' : 'adding a line to the picture'
    if (name === 'porch') {
      // Sitting on the porch is being at the porch, outdoors, not still inside
      // the house room. The header, the line and his file all say the porch.
      const porchSpot = spotOf('porch')
      state.place = 'porch'
      state.spot = { x: porchSpot.x, z: porchSpot.z }
      state.facing = porchSpot.face
      state.indoors = false
      state.room = null
      state.sitting = { chair: PORCH_CHAIR.name, place: 'porch', at, pondering: true }
    }
    drift(state, { quiet: -0.06, rest: name === 'porch' || name === 'lakeside' ? -0.1 : -0.03 }, 0.004)
    state.mood = clamp01(state.mood + 0.01)
    return ok(
      said[name].line,
      name === 'porch'
        ? { done: name, place: 'porch', station: PORCH_CHAIR.name, chair: PORCH_CHAIR.name, bench: PORCH_CHAIR.name, sitting: true }
        : { done: name, place },
      [said[name].note],
    )
  }

  // ---- real work in the sandbox: holes, mounds, the bucket and the barrow --
  if (isSandAction(name)) {
    if (place !== 'sandbox') return no('The sandbox is on its own plot, and you are not standing there.')
    const r = runSandboxAct(state, name, now)
    if (!r.ok) return no(r.why)
    state.activity = r.activity
    drift(state, { quiet: -0.05, making: -0.02 }, 0.003)
    state.mood = clamp01(state.mood + 0.01)
    return ok(r.message, r.changes, r.observations)
  }

  if (name === 'sit') {
    if (place !== 'seat' && place !== 'house' && place !== 'streetbench' && place !== 'porch' && place !== 'parkbench' && place !== 'bench')
      return no('There is nothing to sit on where you are standing.')
    const chair = benchFor(place)?.name ?? 'the porch of the house'
    // sitting at the house is sitting on its porch chair, outdoors. He really
    // moves to the porch place, so the header, the line and his spot agree.
    const seatPlace = place === 'house' ? 'porch' : place
    if (place === 'house' || place === 'porch') {
      const porchSpot = spotOf('porch')
      state.place = 'porch'
      state.spot = { x: porchSpot.x, z: porchSpot.z }
      state.facing = porchSpot.face
      state.indoors = false
      state.room = null
    }
    state.sitting = { chair, place: seatPlace, at, pondering: true }
    state.activity =
      place === 'seat' || place === 'parkbench'
        ? `sitting on ${chair}, pondering`
        : place === 'bench'
          ? 'sitting on the bench, pondering'
          : place === 'streetbench'
            ? 'sitting on the street bench, pondering'
            : 'sitting on the porch, pondering'
    drift(state, { quiet: -0.12, rest: -0.08 }, 0.006)
    state.mood = clamp01(state.mood + 0.01)
    // sitting is real: while he sits he ponders, and his thought changes to what
    // he sees from the bench. The chair is recorded with him.
    const where = yardPlaceOf(seatPlace).name
    const light = lightWords(state.hour)
    const seatSpot = spotOf(seatPlace)
    const near = seenFrom(seatSpot.x, seatSpot.z, 12).filter((t) => t.kind !== 'sky' && t.kind !== 'light')[0]
    const thing = near?.name ?? where
    const options = [
      `Sitting on ${chair}, I watch the light on ${thing}.`,
      `From ${chair} the yard is quiet in the ${light}. I turn ${thing} over.`,
      `I am sitting on ${chair}, and ${thing} is what my eyes rest on.`,
    ]
    const thought = place === 'bench' ? benchThought(state, now) : (options.find((line) => line !== state.thought) ?? options[0])
    state.thought = thought
    state.thoughtAt = at
    state.thoughtLog = [...(state.thoughtLog ?? []), { at, text: thought, from: 'him' as const }].slice(-40)
    state.thoughts = [...(state.thoughts ?? []), { at, day: state.day, kind: 'thought' as const, text: thought }].slice(-12)
    return ok(
      lineFor(state, [
        `You sat at ${where} and looked out over the yard in the ${light}.`,
        `You sat down at ${where} and stayed there through the ${light}.`,
        `You are sitting at ${where} now, in the ${light}, watching the ground in front of you.`,
      ]),
      { sat: true, chair, bench: chair, place: seatPlace, station: chair, thought, sitting: true },
      [
        place === 'seat'
          ? 'The water is in front of you and does nothing at all.'
          : place === 'streetbench'
            ? 'The street is in front of you, empty, with two fronts along it.'
            : place === 'parkbench'
              ? 'The pond and the open park are in front of you and nobody is in them.'
              : place === 'porch' || place === 'house'
                ? 'The yard lies out beyond the porch rail and nobody is in it.'
                : place === 'bench'
                ? 'The new street lies in front of you, and the road is quiet.'
                : 'The yard is in front of you and nobody is in it.',
      ],
    )
  }

  if (name === 'think') {
    const q = esc(params.question ?? '').slice(0, 120)
    if (!q) return no('There was no question to turn over.')
    // No score, no trait, no interest list: the question he turned over is kept
    // as a plain memory of what he did, and passes through the thought log.
    state.activity = 'standing and thinking'
    drift(state, { curiosity: -0.06, quiet: -0.02 }, -0.002)
    return ok(`You turned this over: "${q}". It is on your mind now.`, { question: q }, ['You do not have an answer to it yet.'])
  }

  if (name === 'look') {
    const thing = thingNamed(factsOf({ state, soul }), params.at ?? '')
    if (!thing) return no(`There is nothing called "${params.at ?? 'that'}" close enough to look at.`)
    const seen = state.places?.[place]?.count ?? 0
    const line = `${thing.name}: ${thing.note}. You stood in front of it in the ${lightWords(state.hour)}.`
    state.discoveries = [...(state.discoveries ?? []), { at, text: `${thing.name} — ${thing.note}.`, place }].slice(-20)
    state.activity = `looking at ${thing.name}`
    drift(state, { curiosity: -0.1 }, -0.003)
    const note = `${thing.note.charAt(0).toUpperCase()}${thing.note.slice(1)}`
    return ok(
      lineFor(state, [
        `You looked closely at ${thing.name}. ${note}.`,
        `You stood in front of ${thing.name} and gave it your whole attention. ${note}.`,
        `${thing.name}, up close, in the ${lightWords(state.hour)}: ${note}.`,
      ]),
      { looked: thing.name },
      [line, seen > 1 ? `You have stood here ${seen} times before, and it looks the same and different.` : ''].filter(Boolean),
    )
  }

  if (name === 'plant' && place === 'garden') {
    // the garden bed is real ground with two named rows, and a seed goes in a
    // row that is bare. A row that already holds a plant is not planted again.
    const beds = bedsOf(state)
    const named = String(params.where ?? params.bed ?? '').toLowerCase().trim()
    const bed = beds.find((b) => named && b.name.toLowerCase().includes(named)) ?? beds.find((b) => !b.seed)
    if (!bed) return no(`Both rows are planted. ${beds.map((b) => bedLine(b, now)).join(' ')}`)
    if (bed.seed) return no(`${bed.name} already holds ${bed.seed}. One plant to a row.`)
    const seed = esc(params.seed ?? '').slice(0, 40).replace(/\s+/g, ' ').trim()
    if (!seed) return no('You stood at the garden bed with nothing to put in it. Say what the seed is.')
    plantBed(bed, seed, now)
    state.activity = `planting ${seed} in ${bed.name}`
    drift(state, { curiosity: -0.04, making: -0.06, quiet: -0.03 }, -0.004)
    state.mood = clamp01(state.mood + 0.02)
    return ok(
      `You planted ${seed} in ${bed.name} and watered it in. The ground is dark and the seed is under it, 0 of 100 grown.`,
      { planted: seed, bed: bed.name, grown: 0, stage: bedStageOf(bed), place: 'garden', station: 'the garden bed' },
      [bedLine(bed, now)],
    )
  }

  if (name === 'plant') {
    if (place === 'house' || place === 'porch')
      return no('Nothing grows in the house. Growing happens at the garden bed and in the greenhouse.')
    const potsHere = builtOf(state).filter((w) => buildOf(w.build)?.key === 'pot' && builtPlaceOf(w) === place)
    if (potsHere.some((w) => w.pot && !w.pot.dead))
      return no('The seed pot already has a seed in it. One pot, one seed.')
    const wish = potHere(true)
    if (!wish) {
      const any = builtOf(state).some((w) => buildOf(w.build)?.key === 'pot')
      if (!any) return no('You have no seed pot. There is nothing here to plant in.')
      const spec = buildOf('pot')!
      return no(`The seed pot is at ${yardPlaceOf(spec.place).name}, and you are not there.`)
    }
    const seed = esc(params.seed ?? '').slice(0, 40).replace(/\s+/g, ' ').trim()
    if (!seed) return no('You stood at the pot with nothing to put in it. Say what the seed is.')
    plantPot(wish, seed, now, state.day)
    state.activity = `planting ${seed} in the seed pot`
    state.discoveries = [...(state.discoveries ?? []), { at, text: `${seed} in the seed pot — day ${state.day}`, place }].slice(-20)
    drift(state, { curiosity: -0.04, making: -0.06, quiet: -0.03 }, -0.004)
    state.mood = clamp01(state.mood + 0.02)
    // the pot is real now, and the message says what is in it: a seed in wet soil
    const stage = potStageOf(wish, now, false)
    return ok(
      `You planted ${seed} in the seed pot and watered it in. ${stage.charAt(0).toUpperCase()}${stage.slice(1)}. It is 0 of 100 grown, and it will need water again.`,
      { planted: seed, grown: 0, stage, place, station: place === 'greenhouse' ? 'the seed trays' : 'the seed pot' },
      [potLine(wish, now)],
    )
  }

  if (name === 'water' && place === 'garden') {
    const beds = bedsOf(state)
    const planted = beds.filter((b) => b.seed)
    if (!planted.length) return no('Both rows are bare. There is nothing in the garden bed to water.')
    const named = String(params.where ?? params.bed ?? '').toLowerCase().trim()
    const bed = planted
      .filter((b) => !named || b.name.toLowerCase().includes(named))
      .sort((a, b) => dryBedHours(b, now) - dryBedHours(a, now))[0]
    if (!bed) return no(`There is no row called ${named}. The rows are ${beds.map((b) => b.name).join(' and ')}.`)
    if (dryBedHours(bed, now) < 6)
      return no(`${bed.name} was watered a moment ago and the soil is still dark. Water something else, or do something else.`)
    waterBed(bed, now)
    state.activity = `watering ${bed.name}`
    drift(state, { quiet: -0.06, making: -0.02 }, -0.003)
    state.mood = clamp01(state.mood + 0.01)
    const grown = Math.round(bed.growth * 100)
    return ok(
      `You watered ${bed.name} until the can was empty. The soil is dark now, and ${bed.seed} is ${bedStageOf(bed)}, ${grown} of 100 grown.`,
      { watered: bed.name, wet: Math.round(wetOf(bed.lastWateredAt, now) * 100), grown, stage: bedStageOf(bed), place: 'garden', station: 'the garden bed' },
      [bedLine(bed, now)],
    )
  }

  if (name === 'tend') {
    if (place !== 'garden') return no('Tending is done at the garden bed.')
    const beds = bedsOf(state)
    const named = String(params.where ?? params.bed ?? '').toLowerCase().trim()
    const growing = beds
      .filter((b) => b.seed && !bedRipe(b))
      .filter((b) => !named || b.name.toLowerCase().includes(named))
    const bed = growing[0]
    if (!bed) return no(`Nothing in the garden bed is growing now. ${beds.map((b) => bedLine(b, now)).join(' ')}`)
    growBed(bed, now)
    if (dryBedHours(bed, now) > BED_THIRST_HOURS)
      return no(`${bed.name} is too dry to tend. Water it first, then loosen the soil.`)
    if (bed.lastTendedAt && now.getTime() - Date.parse(bed.lastTendedAt) < 3_600_000)
      return no(`${bed.name} was tended a moment ago. Give it an hour to settle before tending again.`)
    const before = bedStageKey(bed)
    tendBed(bed, now)
    const stage = bedStageKey(bed)
    state.activity = `tending ${bed.name}`
    drift(state, { curiosity: -0.03, making: -0.03, quiet: -0.03 }, -0.003)
    state.mood = clamp01(state.mood + 0.015)
    const grown = Math.round(bed.growth * 100)
    return ok(
      `You loosened the soil around ${bed.seed} in ${bed.name} and set the plant steady. Tended ${bed.tends} times, ${grown} of 100 grown, and it is ${bedStageOf(bed)}.`,
      { tended: bed.name, tends: bed.tends, grown, stage, stageKey: stage, was: before, place: 'garden', station: 'the garden bed' },
      [bedLine(bed, now)],
    )
  }

  if (name === 'water') {
    if (place === 'house' || place === 'porch')
      return no('Nothing grows in the house. Growing happens at the garden bed and in the greenhouse.')
    const wish = potHere(false)
    const dryPot = wish?.pot ? (now.getTime() - Date.parse(wish.pot.lastWateredAt ?? wish.pot.plantedAt)) / 3_600_000 : 0
    if (wish?.pot && dryPot < 4)
      return no(`The seed pot was watered a moment ago and the soil is still dark to the touch. Water something else, or do something else.`)
    if (!wish || !wish.pot) {
      if (potHere(true)) return no('There is nothing planted in the pot yet. Put a seed in first.')
      return no('There is no seed pot here with anything in it.')
    }
    const pot = waterPot(wish, now)
    if (!pot) return no('There is no seed pot here with anything in it.')
    state.activity = 'watering the seed pot'
    drift(state, { quiet: -0.06, making: -0.02 }, -0.003)
    state.mood = clamp01(state.mood + 0.01)
    const grown = Math.round(pot.growth * 100)
    // the stage he sees after the water goes in, so a watering is never just a count
    const stage = potStageOf(wish, now)
    return ok(
      `You watered the seed pot until the can was empty. ${stage.charAt(0).toUpperCase()}${stage.slice(1)}. It has been watered ${pot.waterings} times and is ${grown} of 100 grown.`,
      { watered: pot.waterings, grown, stage, place, station: place === 'greenhouse' ? 'the seed trays' : 'the seed pot' },
      [potLine(wish, now)],
    )
  }

  if (name === 'pick') {
    // The ripe thing comes off and the ground is left bare and ready. There is no
    // picking of a green plant: that would change nothing, so it is refused here
    // and it is never offered.
    if (place === 'house' || place === 'porch')
      return no('Nothing grows in the house. Growing happens at the garden bed and in the greenhouse.')
    if (place === 'garden') {
      const beds = bedsOf(state)
      const ripe = beds.filter(bedRipe)
      if (!ripe.length)
        return no(`Nothing in the garden bed is ripe yet. ${beds.map((b) => bedLine(b, now)).join(' ')}`)
      const bed = ripe[0]
      const what = bed.seed
      const grown = Math.round(bed.growth * 100)
      growBed(bed, now)
      pickBed(bed, now)
      state.activity = `picking ${what} from ${bed.name}`
      drift(state, { making: -0.05, quiet: -0.02 }, -0.003)
      state.mood = clamp01(state.mood + 0.02)
      return ok(
        `You picked ${what} from ${bed.name}. It came off in your hand, ${grown} of 100 grown, and the row is bare soil again, ready for the next seed.`,
        { picked: what, at: now.toISOString(), bed: bed.name, grown, left: 'bare soil', place: 'garden', station: 'the garden bed' },
        [bedLine(bed, now)],
      )
    }
    const wish = potHere(false)
    if (!wish?.pot || wish.pot.dead || wish.pot.growth < 0.9)
      return no('Nothing in the seed pot is ripe. Leave it to grow and water it again another day.')
    const what = wish.pot.seed
    const grown = Math.round(wish.pot.growth * 100)
    wish.pickedCount = (wish.pickedCount ?? 0) + 1
    wish.pickedAt = now.toISOString()
    wish.pot = undefined
    state.activity = `picking ${what} from the seed pot`
    drift(state, { making: -0.05, quiet: -0.02 }, -0.003)
    state.mood = clamp01(state.mood + 0.02)
    return ok(
      `You picked ${what} from the seed pot. It came off in your hand, ${grown} of 100 grown, and the pot is empty soil again, ready for a seed.`,
      { picked: what, grown, left: 'an empty pot', place, station: place === 'greenhouse' ? 'the seed trays' : 'the seed pot' },
      ['The pot is empty and the soil is ready for the next seed.'],
    )
  }

  /** The yard he is changing, in its own file. Nothing here is written to his own. */
  const yardNow = (): YardFile => {
    if (!args.yard) args.yard = emptyYard()
    if (!Array.isArray(args.yard.changes)) args.yard.changes = []
    return args.yard
  }

  /**
   * A change to his own yard: he moves something, builds something, plants
   * something, mends something, or works the ground.
   *
   * Corbin's sixth item. The change is his: what it is, where it stands and why
   * he did it are kept, and the why is in his own words. A change with no words
   * of his is refused, and nothing is chosen for him.
   */
  const changeKindOf: Record<string, ChangeKind | undefined> = {
    build: 'build',
    shift: 'move',
    sow: 'plant',
    mend: 'repair',
    dig: 'work',
  }
  const changeKind = changeKindOf[name]
  if (changeKind) {
    const why = String(params.why ?? '').replace(/\s+/g, ' ').trim()
    if (why.split(' ').filter(Boolean).length < 2)
      return no('You gave no reason of your own. Say why you are doing it, or leave the yard as it is.')
    if (changeKind === 'repair' && place !== 'house')
      return no('The house is the thing you can mend, and you are not at the house.')
    let what = ''
    let thingName = ''
    if (changeKind === 'plant') {
      const seed = String(params.seed ?? params.what ?? '')
        .replace(/\s+/g, ' ')
        .trim()
      if (!seed) return no('You put nothing in the ground. Say what the seed is, in four words or fewer.')
      if (seed.split(' ').length > 4) return no('That is too many words for one seed. Four words or fewer.')
      what = seed
      thingName = `${seed} in the ground`
    } else {
      const entry = entryNamed(changeKind, String(params.what ?? ''))
      if (!entry)
        return no(
          `There is nothing called "${params.what ?? 'that'}" that you can ${changeKind === 'build' ? 'build' : changeKind === 'move' ? 'move' : changeKind === 'repair' ? 'mend' : 'do'} here.`,
        )
      what = entry.key
      thingName = entry.name
    }
    if (changeKind === 'move') {
      const near = factsOf({ state, soul })
        .things.map((t) => t.name.toLowerCase())
        .join(' ')
      const bare = what.replace(/^the /, '')
      if (!near.includes(bare))
        return no(`There is no ${bare} close enough to move from where you stand. Walk to one first.`)
      thingName = `the ${bare}, carried to a new place`
    }
    const yard = yardNow()
    const spot = spotForChange(place, yard.changes.length)
    const change = addChange(
      yard,
      { kind: changeKind, what, name: thingName, why, x: spot.x, z: spot.z, place },
      now,
      state.day,
    )
    if (!change) return no('The yard did not change. Say what you are making and why, in your own words.')
    const where = yardPlaceOf(place).name
    const doing =
      changeKind === 'build'
        ? `building ${thingName}`
        : changeKind === 'move'
          ? `moving ${thingName}`
          : changeKind === 'plant'
            ? `planting ${what}`
            : changeKind === 'repair'
              ? `mending ${thingName}`
              : 'working the ground'
    state.activity = doing
    state.discoveries = [...(state.discoveries ?? []), { at, text: changeLine(change, now), place }].slice(-20)
    drift(state, { making: -0.08, curiosity: -0.03, quiet: -0.02 }, -0.006)
    state.mood = clamp01(state.mood + 0.02)
    const done =
      changeKind === 'build'
        ? `You built ${thingName} at ${where}, because ${why}`
        : changeKind === 'move'
          ? `You moved ${thingName} at ${where}, because ${why}`
          : changeKind === 'plant'
            ? `You planted ${what} at ${where}, because ${why}`
            : changeKind === 'repair'
              ? `You mended ${thingName} at ${where}, because ${why}`
              : `You worked the ground at ${where} (${what}), because ${why}`
    const observations = [changeLine(change, now)]
    if (changeKind === 'plant') observations.push(`So far: ${growthWords(change, now)}.`)
    return ok(
      `${done}. It stays there when you go.`,
      { changed: thingName, kind: changeKind, x: change.x, z: change.z },
      observations.filter((line) => line.trim()),
    )
  }

  /**
   * He asks his world for one small thing, in his own words.
   *
   * One at a time, and his: the words are kept exactly as he said them and no
   * other writer touches them. Nothing here writes a request he did not make.
   */
  if (name === 'request') {
    const text = String(params.text ?? '')
    if (!smallRequest(text))
      return no(
        'A request of yours is small and in your yard: name a thing you can stand next to, in eighteen words or fewer, with nothing asked of the person.',
      )
    const made = addRequest(state, text, now)
    if (!made)
      return no('One request at a time. Wait for Corbin\'s answer before you ask for another.')
    state.activity = 'writing one request for his yard'
    drift(state, { curiosity: -0.04, quiet: -0.02 }, -0.004)
    return ok(`You asked for one thing: "${made.text}". It waits for Corbin\'s answer.`, { request: made.text }, [
      `The request stands in your own words: "${made.text}". It waits for Corbin.`,
    ])
  }

  /**
   * He no longer settles his own request: it stays waiting for Corbin.
   *
   * Kept as a refusal for old model answers, so no path can self-answer.
   */
  if (name === 'settle') {
    return no('A request stays waiting for Corbin. You do not answer your own request.')
  }

  if (name === 'use') {
    const target = (params.what ?? '').toLowerCase().replace(/^the /, '').trim()
    const wish = builtOf(state).find((w) => {
      const spec = buildOf(w.build)
      if (!spec) return false
      const bare = spec.name.replace(/^a /, '').toLowerCase()
      return target === spec.key || bare.includes(target) || target.includes(bare)
    })
    const spec = wish ? buildOf(wish.build) : null
    if (!wish || !spec) return no(`You have not built anything called "${params.what ?? 'that'}" yet.`)
    if (spec.place !== place) return no(`${spec.name} is at ${yardPlaceOf(spec.place).name}, and you are not there.`)
    wish.uses = (wish.uses ?? 0) + 1
    wish.usedAt = at
    if (spec.key === 'pot') {
      // tending the pot is looking at what he planted, and how it is doing
      state.activity = 'standing over the seed pot'
      drift(state, { curiosity: -0.03, quiet: -0.05 }, -0.002)
      state.mood = clamp01(state.mood + 0.01)
      const line = potLine(wish, now)
      state.discoveries = [...(state.discoveries ?? []), { at, text: line, place }].slice(-20)
      return ok(line, { tended: spec.name, grown: Math.round((wish.pot?.growth ?? 0) * 100) }, [line])
    }
    if (spec.key === 'bench') {
      // the stone bench grows one real stage per act: legs, seat, back
      const bench = wish.bench ?? (wish.bench = { stage: 0, total: BENCH_STAGES })
      bench.total = bench.total || BENCH_STAGES
      const stage = Math.min(bench.total, Math.max(0, Number(bench.stage) || 0) + 1)
      bench.stage = stage
      bench.lastAt = at
      const line = benchStageLine(stage)
      state.activity = stage >= bench.total ? 'standing back from the stone bench' : 'setting a stone of the bench'
      drift(state, { curiosity: -0.03, quiet: -0.04 }, -0.004)
      state.mood = clamp01(state.mood + 0.01)
      state.discoveries = [...(state.discoveries ?? []), { at, text: line, place }].slice(-20)
      if (stage >= bench.total) {
        bench.doneAt = at
        bench.doneLine = 'I finished the stone bench: three real stone stages stand on the garden plot.'
        wish.done = true
        wish.doneAt = at
        wish.doneDay = state.day
        wish.doneLine = bench.doneLine
        state.finished = [...(state.finished ?? []), { at, text: bench.doneLine }].slice(-24)
      }
      return ok(line, { built: spec.name, benchStage: stage, benchTotal: bench.total, stage }, [line])
    }
    state.activity = spec.verb
    state.discoveries = [...(state.discoveries ?? []), { at, text: `${spec.name} — ${spec.gives}`, place }].slice(-20)
    drift(state, { curiosity: -0.05, quiet: -0.05 }, -0.005)
    state.mood = clamp01(state.mood + 0.01)
    return ok(spec.done, { used: spec.verb, times: wish.uses }, [spec.gives])
  }

  return no(`"${name}" is not something you can do.`)
}

/** One act of the block, from what the world answered. */
export function blockActOf(action: string, params: Record<string, string>, place: string, doing: string, secs: number): BlockAct {
  // a thing he built decides how his body answers it; everything else has one body
  const built = action === 'use' ? specOf(params.what ?? '') : null
  const body = built
    ? { anim: built.anim, tool: built.tool, look: built.look }
    : bodyFor(action as ActionName, yardPlaceOf(params.to ?? place).key)
  return {
    at: action === 'walk' ? yardPlaceOf(params.to ?? place).key : place,
    do: doing || body.look,
    secs: Math.max(20, Math.round(secs)),
    anim: body.anim,
    tool: body.tool,
    look: body.look,
  }
}

/**
 * The page acts of an order that really walks first and then does the work:
 * one walk leg to the place, then the act at that place. The block's seconds are
 * split across the steps so the page plays the walk before the paint, and the
 * state carries both. A single-step order is left to blockActOf.
 */
export function orderActsOf(
  params: Record<string, string>,
  place: string,
  doing: string,
  secs: number,
): BlockAct[] | null {
  if (!params?.intent) return null
  let intent: { steps?: { act?: string; place?: string }[] } | null = null
  try {
    intent = JSON.parse(String(params.intent)) as { steps?: { act?: string; place?: string }[] }
  } catch {
    return null
  }
  const steps = (intent?.steps ?? []).filter((st) => st && typeof st.act === 'string')
  if (steps.length < 2 || steps[0].act !== 'walk') return null
  const n = steps.length
  const total = Math.max(1, Math.round(secs))
  const weights = steps.map((st) => (st.act === 'walk' ? 0.35 : 1))
  const sumW = weights.reduce((a, b) => a + b, 0) || 1
  // blockActOf rounds every act up to at least 20 seconds; split the block so the
  // walk and the act both keep a real share and the total still adds up to secs
  const each = total >= 20 * n ? 20 : 1
  let extra = total - each * n
  let remainW = sumW
  const out: BlockAct[] = []
  for (let i = 0; i < n; i++) {
    const st = steps[i]
    const add = i === n - 1 ? extra : Math.floor((extra * weights[i]) / remainW)
    const share = each + add
    remainW -= weights[i]
    extra -= add
    const act = String(st.act ?? '')
    const dest = (st.place ?? (act === 'walk' ? 'middle' : place)) as SpotKey
    const at = act === 'walk' ? dest : (place as SpotKey)
    const doLine = act === 'walk' ? `walking to ${yardPlaceOf(dest).name}` : doing
    out.push(blockActOf(act, act === 'walk' ? { to: dest } : {}, at, doLine, share))
  }
  return out
}

/** The build a spoken name points at. */
function specOf(what: string): BuildSpec | null {
  const t = what.toLowerCase().replace(/^the /, '').trim()
  if (!t) return null
  return (
    BUILDS.find((b) => t.includes(b.key) || t.includes(b.name.replace(/^a /, '').toLowerCase())) ??
    BUILDS.find((b) => b.name.replace(/^a /, '').toLowerCase().includes(t)) ??
    null
  )
}

/**
 * The legs of a lap, as the page plays them: one act per place, each one a real
 * walk, in the order of the loop. They add up to the seconds the act took, so
 * the page's clock and his block end together.
 */
export function lapActsOf(doing: string, total: number): BlockAct[] {
  const legs = lapLegs()
  const sum = legs.reduce((n, leg) => n + leg.secs, 0) || 1
  const scale = Math.max(0.4, Math.min(1.6, total / sum))
  return legs.map((leg) => ({
    at: leg.place,
    do: `walking the lap to ${labelOf(leg.place)}${doing ? `, ${doing}` : ''}`,
    secs: Math.max(10, Math.round(leg.secs * scale)),
    anim: 'walk',
    tool: '',
    look: labelOf(leg.place),
  }))
}

/** The spot he stands at for a place key, so the page puts him there. */
export const standPoint = (key: string): { x: number; z: number; face: number } => {
  const s = spotOf(key)
  return { x: s.x, z: s.z, face: s.face }
}

/** The world as the offer list sees it. */
export const worldOf = (state: CreatureState, soul: Soul): WorldView => ({ state, soul })

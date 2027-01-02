import type {
  ActionResult,
  BlockAct,
  CognitiveEvent,
  CreatureState,
  DecisionRecord,
  EventKind,
  Feeling,
  Intention,
  LastCall,
  Plan,
} from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { addLike, defaultSoul, logLine } from '../../shared/soul'
import { syncPlanGoalSteps } from '../../shared/voice'
import { mentionInterests, verifyLikedRecord } from '../../shared/interests'
import { mirrorInterests, syncStateInterests } from './interest-sync'
import { mirrorInnerLife, completeDreamsForAct } from './inner-sync'
import { applyInsightThought, innerRecordOf, pullWithDream, steerWithAspiration } from './inner-pull'
import { addOwnWant, askWantOfCorbin, completeWant, openWants } from '../../shared/wants'
import { dayCarryBecause, markDayCarryUsed } from '../../shared/day-carry'
import { dropProject, startProject, syncProject } from '../../shared/projects'
import { reasonForAct as ownReasonForAct, reasonRecord, wantMatchesAct } from '../../shared/reasons'
import { pullRecordOf, pullWithInterest, pullWithQuestion, questionPullRecordOf } from './pull'
import { carryQuestion, lookupCapReached, lookupIdeaOf, nextQuestion } from '../../shared/questions'
import { redact } from '../../shared/redact'
import { dropBlankEventRows, moveInternalEventRows } from '../../shared/events'
import {
  becauseUsedForSameAct,
  changeReasonOf,
  changeWhatOf,
  chooseBecause,
  factsOf,
  fillerOfferOf,
  offersOf,
  placeJobNames,
  placeNamed,
  quietBecauseOf,
  shortTitle,
  stateBecauseOf,
  YARD_PLACES,
  type ActionName,
  type Cannot,
  type Offer,
} from './manifest'
import { LANDMARK_JOBS_AT, LANDMARK_JOB_NAMES } from '../../shared/landmarks'
import { KEEPSAKE_JOBS_AT, KEEPSAKE_JOB_NAMES } from '../../shared/keepsakes'
import { readTidy, TIDY_ACTION_SET, TIDY_JOBS } from '../../shared/tidy'
import { fixIntent, localIntent, parseIntent } from './intent'
import { moodOf } from '../../shared/mood'
import { thoughtLine } from '../../shared/answers'
import { noticeOf } from './notice'
import { markOwnNoticeFollowed, recordOwnThingNotice } from '../../shared/own-things'
import {
  activeWonder,
  closeWonderWithTry,
  expireWonders,
  isTryAct,
  letGoWonder,
  markWonderLooked,
  markWonderWalked,
  wonderPlaceOf,
  wonderTryBlocked,
  wonderTryFits,
} from '../../shared/wonders'
import { observeOf } from './observe'
import { stallOf } from './pondering'
import { decide, decisionSystem, type Chosen } from './decide'
import { blockActOf, closeTo, isActLabel, lapActsOf, orderActsOf, ownWordsOf, perform, plainThought, sameThing, tickClock } from './act'
import { isOutsideWorldScienceQuestion, isQuestionThought, isWorthwhileQuestion, READ_TOPIC, sourceTopicFor } from '../../shared/thought-topics'
import { settlePendingPainting, type JudgeFn } from './easel'
import { newestWork, readWork, takeLines, workOf } from './work'
import { goalAction, pickOffer, placeFor, realActs, workAt } from './rhythm'
import { blockIsFull, comparePlaceSpread, isHighMakingNeed, isRealChangeAct, narrowedToWork, owesMaking, pacingToday, REAL_WORK, stillRunReason, STILL } from './day'
import { ensureWorkflow, freeTimeActs, noteWorkflowFailure, noteWorkflowSuccess, skipBlockedAct } from './workflow'
import { STATUE_STAGES, statueOf } from '../../shared/statue'
import { likeLean, likeWeight, nextSmallGoal } from './likes'
import { limitRuleOf, setThoughtLimit } from '../../shared/mind'
import { chooseSubject, dropWrongPaintTimeWord, freeTimePaintDue, paintLocalHour, paintTraceLine } from '../../shared/painting'
import { SPOTS } from '../../shared/zoo'
import type { SpotKey } from '../../shared/zoo'
import type { Made } from '../../shared/zoo'
import type { YardFile } from '../../shared/changes'
import { appendTrace, latestActMs, normalizeActLog, storeDecision, TRACE_SIDE } from './trace'
import { freshWonderChoice } from './more'
import { journalEntryAllowed, journalHasBlockEntry } from './journal'
import { capWholeWords, plainWriting } from '../../shared/words'
import { clueActFor, plainActPhrase, plainBecauseFor, plainDoneWhen, plainIntentionDrop, plainIntentionTitle, plainPlanWhyFor, plainSay, sayLineBad, varyRepeatReason } from '../../shared/say'
import { askMayRetry, openHisAsks } from '../../shared/asks'
import { noteLabor, noteTurn } from './usage'
import {
  applyHighNeedReplan,
  applyPlanDecision,
  currentPlanPartWhat,
  ensureBlockPlan,
  freshPlanWhy,
  openAskForPart,
  openPartFamilyFor,
  openPartSentence,
  planGoalFor,
  planPartText,
  planWindowOfTime,
  reasonForAct,
  reasonMatchesWhat,
  retrieveMemories,
  type PlanDecision,
} from './dayplan'

/** The real start and end of an act on the block's own clock. */
const timedOf = (a: { secs: number }, from: Date): { startedAt: string; endedAt: string } => ({
  startedAt: from.toISOString(),
  endedAt: new Date(from.getTime() + a.secs * 1000).toISOString(),
})

/**
 * The loop, inside one worker run.
 *
 *   OBSERVE -> RECALL -> THINK -> DECIDE -> VALIDATE -> ACT -> WORLD ANSWER
 *   -> MEMORY -> OBSERVE AGAIN
 *
 * One short decision every 20 to 60 seconds of block time, and every decision
 * after a fresh observation that carries the real result of the one before it.
 * The five minutes are one block and one clock: `plan.startedAt` never moves,
 * and every act he really took is added to it as he takes it.
 *
 * An action he has taken inside his last five real acts is not offered again
 * this turn, and a pair of actions may not take turns. The world decides what is
 * possible; the model only chooses from it. That is what stops a quiet ten
 * minutes becoming "sit down; check the pots" nine times.
 *
 * The block's goal is checked against the real state before the block opens, it
 * is the first thing the block does, and the note says plainly whether it was
 * done. Every act carries the real start and end time it had on the block clock.
 *
 * One step at a time: every act is stamped on the block's own paced clock, and
 * the live tick waits the real gap before the next act starts. The gap is the
 * act's own 20 to 60 seconds, so a walk, the thing it was for, and the pause
 * after it land in different seconds and read as a life, not a burst.
 *
 * Nothing is written that the world did not confirm. If the model goes quiet, or
 * the answers cannot be executed, the loop stops, says why, and the block is
 * marked with the seconds it really has.
 */

/**
 * The claim. One worker at a time decides; a second worker that finds a fresh
 * claim leaves the mind alone. A claim older than `staleMs` may be taken over,
 * because a run that died must not stop him for ever.
 */
export function claimWorker(
  state: CreatureState,
  runId: string,
  now: Date,
  staleMs = 150_000,
): { ok: boolean; why: string } {
  const held = state.worker ?? null
  if (!held) return { ok: true, why: 'no other worker' }
  if (held.run === runId) return { ok: true, why: 'this worker already has it' }
  const age = now.getTime() - Date.parse(held.at)
  if (Number.isFinite(age) && age < staleMs) return { ok: false, why: `worker ${held.run} is ${Math.round(age / 1000)} s into its block` }
  return { ok: true, why: `worker ${held.run} left it ${Math.round(age / 1000)} s ago` }
}

export type LoopOut = {
  decisions: number
  /** seconds of the block that really happened */
  covered: number
  /** how many model calls this block used. Never more than one */
  calls: number
  stopped: 'full' | 'budget' | 'invalid' | 'no-model' | 'nowhere' | 'empty'
  /** the last world answer, for the critic and the judge */
  last: ActionResult | null
  /** why it stopped, in words, for the log */
  why: string
}

export type LoopArgs = {
  state: CreatureState
  soul: Soul
  now: Date
  /** where his own pages go */
  madeDir: string
  /** the yard he has changed, in its own file, so a build is saved apart from his file */
  yard?: YardFile
  /** seconds in one block. Five minutes */
  blockSecs: number
  /** wall-clock budget for the whole loop, in milliseconds */
  budgetMs: number
  /** write the state and the soul to disk, so a restart keeps the block */
  checkpoint: () => void
  log: (line: string) => void
  /** the vision judge for a staged drawing at the easel */
  judge?: JudgeFn
  /** test hook: replace the read-only page fetch for one safe address */
  lookupText?: (url: string) => string | null
  /** read the chat and apply anything new. Called before every act */
  check?: () => Promise<void>
  /**
   * Resolves the moment a line of the person's is waiting. The one decision call
   * of the block is raced with it, so a slow model never holds a line back.
   */
  preempt?: () => Promise<unknown>
  /**
   * Wait a real gap between acts. The live tick passes a timer; a simulated block
   * leaves it out and the same paced clock advances at once for the checks.
   */
  wait?: (ms: number) => Promise<void>
}

/**
 * True while a painting is on the easel.
 *
 * A line from the person stops anything he is in the middle of, but not
 * half-drawn art: the drawing pass finishes, capped at fifteen seconds, the
 * painting is saved as a real painting, and the line is taken straight after.
 */
let painting = false
export const paintRunning = (): boolean => painting

/** A promise that gives up after a while, so no single call holds a line back. */
const orNull = <T>(p: Promise<T>, ms: number, stop?: () => Promise<unknown>): Promise<T | null> =>
  Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms)), (stop ? stop() : new Promise<never>(() => {})).then(() => null)])

const MAX_EVENTS = 40
// Thirty real acts have to be readable in order, and they have to span a real
// stretch of the day: painting is allowed once every twenty minutes, so thirty
// acts of twelve a block reach back over several blocks. The record keeps eighty.
/** How many model exchanges the page can look back through. */
const KEEP_CALLS = 4
/** how many of his thoughts are kept. Enough for days of thread, small enough to read */
const MAX_THOUGHTS = 400

function event(state: CreatureState, kind: EventKind, text: string, extra: Partial<CognitiveEvent> = {}): void {
  const line = text.replace(/\s+/g, ' ').trim().slice(0, 240)
  if (!line) return
  const at = new Date().toISOString()
  state.events = [...(state.events ?? []), { at, kind, text: line, ...extra }].slice(-MAX_EVENTS)
}

/** Scheduler or worker bookkeeping: kept for debugging, never in the visible feed. */
function internalEvent(state: CreatureState, kind: EventKind, text: string, extra: Partial<CognitiveEvent> = {}): void {
  const line = text.replace(/\s+/g, ' ').trim().slice(0, 240)
  if (!line) return
  const at = new Date().toISOString()
  const row: CognitiveEvent = {
    at,
    kind,
    text: line,
    internal: true,
    ...extra,
  }
  state.internalEvents = [...(state.internalEvents ?? []), row].slice(-80)
}

/**
 * One event, unless it says exactly what the last one of its kind said.
 *
 * A block that stood still used to write "my eyes trace the reeds" four times in
 * a row, and the page showed it four times. The same words, twice running, are
 * not news: the second one is dropped.
 */
function eventOnce(state: CreatureState, kind: EventKind, text: string): void {
  const line = text.replace(/\s+/g, ' ')
  const events = state.events ?? []
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i].kind !== kind) continue
    if (events[i].text === line) return
    break
  }
  event(state, kind, line)
}

/**
 * The actions that are only a move: no work in them, no model needed.
 *
 * When the thing he is about to do is one of these and nobody is waiting on him,
 * the whole block runs without asking a model at all. Walking across your own
 * yard does not cost a call.
 */
export const PLAIN_MOVES = new Set<ActionName>([
  'walk',
  'follow',
  'sit',
  'look',
  'lap',
  // the small acts are worded by the world itself, so they cost no call either:
  // a turned picture, a tidied tin, an old note read back, a crossed line, a
  // pruned plant, a pot in the sun, a thing picked up,
  // the stone scraped, the board read, a line taken down, the sun, the sky, a
  // roost. Corbin wanted more of what he can do, not more words about it.
  'turn',
  'tidy',
  'readback',
  'insert',
  'strike',
  'prune',
  'potmove',
  'pickup',
  'carry',
  'scrape',
  'readboard',
  'unpin',
  'sun',
  'sky',
  'roost',
  // standing, thinking and wondering are worded by the world too, so a quiet day
  // of mostly thinking costs no model call at all
  'ponder',
  'wonder',
  'stand',
  // real work whose words the yard can fill from his own record: a painting,
  // a journal line, garden work, the porch, the lake and a line on the canvas
  'paint',
  'write',
  'weed',
  'rake',
  'porch',
  'lakeside',
  'line',
  'stack',
  // the six new landmarks: all worded by the yard itself, so they cost no call
  ...LANDMARK_JOB_NAMES,
  // the small keepsake acts: worded by the yard itself, so they cost no call
  ...KEEPSAKE_JOB_NAMES,
  // the yard tidy acts: real work worded by the yard itself, no model call
  ...TIDY_JOBS.map((j) => j.name),
  // real sandbox work: every act is worded by the yard itself, so no model call
  'bucket',
  'digsand',
  'pilesand',
  'pushbarrow',
  'smoothsand',
] as ActionName[])

/**
 * Piece 91: small acts the world can do with no model call when the hour plan
 * is already known. Painting subject, lookup, new idea, talk, objection, answer,
 * vote and rite stay real choices and can still call the model.
 */
export const SMALL_LOCAL_ACTS = new Set<string>(
  Array.from(PLAIN_MOVES as Set<string>).filter(
    (n) => !['paint', 'write', 'line', 'page', 'sculpt', 'build', 'dig', 'sow', 'plant', 'water', 'pick'].includes(n),
  ),
)
SMALL_LOCAL_ACTS.add('examine')

/**
 * The acts that need no word from the model and can be done where he stands.
 *
 * A quiet day is made of these, so they are the block's last resort: a block may
 * never end because his own last five acts were quiet ones.
 */
const STILL_ACTS = new Set<ActionName>(['stand', 'ponder', 'wonder', 'roost', 'sky', 'look'])

/** Rests and quiet fillers. At most one of these may happen in a block. */
const REST_ACTIONS = new Set<string>(['sit', 'porch', 'lakeside', 'stand', 'roost', 'rest', 'sleep', 'reflect'])
const QUIET_ACTIONS = new Set<string>(['sky', 'look', 'think', 'wonder'])
const FILLER_ACTIONS = new Set<string>([...REST_ACTIONS, ...QUIET_ACTIONS])
/** Acts that are travel, words, checks or empty and never count as a real act. */
const NON_REAL_ACTIONS = new Set<string>([
  'walk', 'lap', 'ask', 'obey', 'follow', 'check', 'pots', 'nothing', 'shift', 'mend', 'use', 'carry', 'pickup', 'trash',
])
const isRealName = (name: string): boolean => !FILLER_ACTIONS.has(name) && !NON_REAL_ACTIONS.has(name)

/** Acts the yard can do whole with no model words. */
const YARD_WHOLE = new Set([
  'paint', 'write', 'page', 'lookup', 'water', 'pick', 'plant', 'sculpt', 'weed', 'rake', 'stack', 'porch', 'lakeside', 'line',
  ...LANDMARK_JOB_NAMES,
  ...KEEPSAKE_JOB_NAMES,
  ...TIDY_JOBS.map((j) => j.name),
])
const YARD_NEEDS: Record<string, string[]> = {
  plant: ['seed', 'where'],
  water: ['where'],
  sculpt: ['subject', 'because'],
  paint: ['subject', 'title'],
  write: ['words'],
  page: ['title', 'words'],
  lookup: ['query'],
}
/** Trace entries that are side notes, not acts in the yard. */
const realTraceName = (trace: { action: string; refused?: boolean }[]): string => {
  for (let i = trace.length - 1; i >= 0; i--) {
    const x = trace[i]
    if (!x || x.refused || !x.action || TRACE_SIDE.has(x.action)) continue
    return x.action
  }
  return ''
}

/**
 * A goal title from his own words, or '' when the words name only a move.
 *
 * "walking to the easel" is a body line, not a goal. Corbin saw it stored as the
 * next goal and then refused by the goal check on the next block, so a move is
 * never stored as a goal, and a goal is only ever a real act.
 */
export function goalTitleOf(text: string): string {
  const action = goalAction(text)
  if (!action) return ''
  if (action === 'walk' || action === 'sit' || action === 'look' || action === 'stand') return ''
  return shortTitle(text)
}

/** How long a carried intention can wait before it is dropped as cold. */
const INTENTION_STALE_MS = 90 * 60_000

/** The real action an intention names, including standing, sitting or looking. */
export function intentionActionOf(text: string): string | null {
  const t = (text ?? '').toLowerCase().trim()
  if (!t) return null
  const goal = goalAction(t)
  // The concrete title spellings win: readboard, hangfeeder, hangswing and
  // lookup are real acts, and must not be read as generic look, pin or use.
  if (goal && ['readboard', 'hangfeeder', 'hangswing', 'lookup'].includes(goal)) return goal
  if (/\blook\s+up\b|\blookup\b|\blooked\s+up\b/.test(t)) return 'lookup'
  if (/\b(stand|standing|stood)\b/.test(t)) return 'stand'
  if (/\b(sit|sitting|sat|rest|resting)\b/.test(t)) return 'sit'
  if (/\b(look|looking|watch|watching|study|studying)\b/.test(t)) return 'look'
  return goal
}

/** Every real act that fulfils a title, with the title's own primary act first. */
export function intentionActionsOf(text: string): string[] {
  const t = (text ?? '').toLowerCase().trim()
  const primary = intentionActionOf(t)
  if (!primary) return []
  if (primary === 'readboard') return /\b(look|looks|looking|looked|see|seeing|saw)\b/.test(t) ? ['readboard', 'look'] : ['readboard']
  if (primary === 'plant') return ['plant', 'sow']
  if (primary === 'write') return ['write', 'page']
  return [primary]
}

/** The action the title names; a stale stored action never overrides its title. */
export const resolvedIntentionAction = (intent: { title: string; action?: string }): string | null =>
  intentionActionOf(intent.title) || intent.action || null

const doneWhenFor = (action: string, title: string, target?: string): string => plainDoneWhen(action, title, target)

/** A carried intention from what he just chose, or null when nothing is unfinished. */
/** A real place key; work aliases like the easel and desk become their rooms. */
export function canonicalPlace(place: unknown): string {
  const raw = String(place ?? '').trim()
  if (!raw) return ''
  if (raw === 'easel') return 'studio'
  if (raw === 'desk') return 'journal'
  if (YARD_PLACES.some((p) => p.key === raw)) return raw
  const named = placeNamed(raw)
  if (!named) return ''
  if (named === 'easel') return 'studio'
  if (named === 'desk') return 'journal'
  return YARD_PLACES.some((p) => p.key === named) ? named : ''
}

export function newIntentionFromChoice(args: {
  chosen: Chosen
  result: ActionResult
  state: CreatureState
  now: Date
  skipTitle?: string
}): Intention | null {
  const { chosen, result, state, now } = args
  if (!result.success) return null
  const at = result.timestamp || now.toISOString()
  const params = (chosen.params ?? {}) as Record<string, string>
  const same = (title: string): boolean =>
    Boolean(args.skipTitle) && title.toLowerCase().trim() === String(args.skipTitle).toLowerCase().trim()

  // A lookup that found nothing useful is not finished: carry what to look up.
  if (chosen.action === 'lookup' && result.changes?.fallback === true) {
    const query = String(params.query ?? result.changes?.question ?? chosen.doing ?? chosen.because ?? '').trim()
    if (!query) return null
    const title = plainIntentionTitle(`look up ${query}`, 'lookup')
    if (same(title)) return null
    return {
      title,
      step: 1,
      of: 2,
      at,
      doneWhen: doneWhenFor('lookup', title, query),
      action: 'lookup',
      place: 'netcafe',
      target: query,
    }
  }

  // A wrong-place choice was turned into a walk to the place that does it.
  // When that walk lands, carry the real act he asked for, not a generic stop.
  if (chosen.afterWalkAction && chosen.action === 'walk' && result.success) {
    const afterWalk = String(chosen.afterWalkAction)
    const dest = canonicalPlace(String(result.changes?.place ?? state.place ?? ''))
    const actionPlace = canonicalPlace(placeFor(afterWalk))
    const place = actionPlace || dest
    if (place) {
      const targetOffers = offersOf({ state: { ...state, place }, soul: defaultSoul() }, now)
      if (targetOffers.can.some((o) => o.name === afterWalk)) {
        const phrase = plainActPhrase(afterWalk, {}, place)
        const title = plainIntentionTitle(phrase, afterWalk, place)
        const step = Math.max(1, chosen.task?.step ?? 1)
        const of = Math.max(step, chosen.task?.of ?? 1)
        return {
          title,
          step,
          of,
          at,
          doneWhen: doneWhenFor(afterWalk, title),
          action: afterWalk,
          place,
        }
      }
    }
  }

  const taskTitle = String(chosen.task?.title ?? '').trim()
  const nextTitle = String(chosen.next ?? '').trim()
  const raw =
    taskTitle && !/the thing i am in the middle of/i.test(taskTitle) && intentionActionOf(taskTitle)
      ? taskTitle
      : nextTitle
  if (!raw) return null
  const action = intentionActionOf(raw)
  if (!action || action === 'walk' || action === 'ask') return null
  const fallbackPlace =
    chosen.action === 'walk' && result.success ? String(result.changes?.place ?? state.place ?? '') : String(state.place ?? '')
  const namedPlace = canonicalPlace(placeNamed(raw))
  const actionPlace = canonicalPlace(placeFor(action))
  const roomAction = ['paint', 'examine', 'write', 'page', 'pin', 'readboard', 'hangfeeder', 'hangswing'].includes(action)
  const place =
    action === 'lookup'
      ? 'netcafe'
      : namedPlace ||
        (roomAction ? actionPlace : '') ||
        canonicalPlace(fallbackPlace) ||
        (action === 'plant' || action === 'water' ? 'garden' : actionPlace) ||
        ''
  if ((action === 'stand' || action === 'sit' || action === 'look') && !place) return null
  const title = plainIntentionTitle(raw, action, place)
  if (same(title)) return null
  const outcomes = (state as unknown as { intentionOutcomes?: { day?: number; title?: string; change?: string }[] }).intentionOutcomes ?? []
  const dayNow = Number(state.day) || 0
  const blockedToday = outcomes.some(
    (o) =>
      o &&
      Number(o.day) === dayNow &&
      (o.change === 'dropped' || o.change === 'finished') &&
      String(o.title ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim() ===
        title.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(),
  )
  if (blockedToday) return null
  const target =
    action === 'lookup'
      ? raw.replace(/^look\s+up\s+/i, '')
      : action === 'stand' || action === 'sit' || action === 'look'
        ? (YARD_PLACES.find((p) => p.key === place)?.name ?? raw)
        : undefined
  // An intention the world cannot do where it must be done is not carried. The
  // real offers at that place decide: both rows full means no plant, the easel
  // waiting for eyes means no paint, and so on.
  if (place) {
    const targetOffers = offersOf({ state: { ...state, place }, soul: defaultSoul() }, now)
    if (!targetOffers.can.some((o) => o.name === action)) return null
  }
  const step = Math.max(1, chosen.task?.step ?? 1)
  const of = Math.max(step, chosen.task?.of ?? 1)
  return {
    title,
    step,
    of,
    at,
    doneWhen: doneWhenFor(action, raw, target),
    action,
    place,
    ...(target ? { target } : {}),
  }
}

/** What happens to the carried intention after one real act. */
export function intentionAfterAct(args: {
  previous: Intention | null
  chosen: Chosen
  result: ActionResult
  state: CreatureState
  now: Date
}): {
  next: Intention | null
  notes: { change: 'took' | 'finished' | 'dropped' | 'kept'; title: string; doneWhen?: string; because: string }[]
} {
  const { previous, chosen, result, state, now } = args
  const notes: { change: 'took' | 'finished' | 'dropped' | 'kept'; title: string; doneWhen?: string; because: string }[] = []
  const at = result.timestamp || now.toISOString()

  // A wrong-place choice walks first and then does the act he asked for. That
  // act replaces any old intention, with a plain note of the change.
  if (chosen.afterWalkAction && chosen.action === 'walk' && result.success) {
    const made = newIntentionFromChoice({ chosen, result, state, now })
    if (made) {
      if (previous) {
        notes.push({
          change: 'dropped',
          title: previous.title,
          doneWhen: previous.doneWhen,
          because: `I chose to go and ${made.title}`,
        })
      }
      notes.push({ change: 'took', title: made.title, doneWhen: made.doneWhen, because: made.doneWhen || made.title })
      return { next: made, notes }
    }
  }

  if (!previous) {
    if (!result.success) return { next: null, notes }
    const made = newIntentionFromChoice({ chosen, result, state, now })
    if (made) {
      notes.push({ change: 'took', title: made.title, doneWhen: made.doneWhen, because: made.doneWhen || made.title })
      return { next: made, notes }
    }
    return { next: null, notes }
  }

  // He drops it on purpose, with his own reason.
  if (chosen.intention === 'change') {
    const why = String(chosen.because || chosen.think || chosen.say || '').trim() || 'I chose something else'
    notes.push({ change: 'dropped', title: previous.title, doneWhen: previous.doneWhen, because: why })
    const made = result.success ? newIntentionFromChoice({ chosen, result, state, now, skipTitle: previous.title }) : null
    if (made) {
      notes.push({ change: 'took', title: made.title, doneWhen: made.doneWhen, because: made.doneWhen || made.title })
      return { next: made, notes }
    }
    return { next: null, notes }
  }

  const mapped = intentionActionOf(previous.title)
  const accepted = new Set(intentionActionsOf(previous.title))
  if (!accepted.size && previous.action) accepted.add(previous.action)
  const prevAction = resolvedIntentionAction(previous)
  const donePlace = String(result.changes?.place ?? state.place ?? '')
  const placeOk = !previous.place || donePlace === previous.place
  const lookupNothing = chosen.action === 'lookup' && result.changes?.fallback === true
  const finished =
    result.success && Boolean(prevAction) && accepted.has(chosen.action) && placeOk && !lookupNothing
  const normalized: Intention = mapped && mapped !== previous.action ? { ...previous, action: mapped } : previous

  if (finished) {
    notes.push({
      change: 'finished',
      title: previous.title,
      doneWhen: previous.doneWhen,
      because: `I did what I set out to do${previous.doneWhen ? `: ${previous.doneWhen}` : `: ${previous.title}`}`,
    })
    const made = newIntentionFromChoice({ chosen, result, state, now, skipTitle: previous.title })
    if (made) {
      notes.push({ change: 'took', title: made.title, doneWhen: made.doneWhen, because: made.doneWhen || made.title })
      return { next: made, notes }
    }
    return { next: null, notes }
  }

  if (chosen.action === 'lookup' && prevAction === 'lookup' && lookupNothing) {
    notes.push({ change: 'kept', title: previous.title, doneWhen: previous.doneWhen, because: 'the lookup found nothing useful yet' })
    return { next: { ...normalized, lastAt: at }, notes }
  }

  if (chosen.task && chosen.task.title && chosen.task.title.toLowerCase() === previous.title.toLowerCase()) {
    return {
      next: {
        ...normalized,
        step: Math.max(previous.step, chosen.task.step),
        of: Math.max(previous.of, chosen.task.of),
        lastAt: at,
      },
      notes,
    }
  }
  return { next: normalized, notes }
}

/**
 * The next thing to do, chosen from the world only: no model, no invented words.
 *
 * The order is the world's own: the person's waiting request first, then a thing
 * he has never tried, then the thing he has done least recently, then the first
 * offer. Every word comes from the offer, so a line is always tied to the act.
 */
function chooseLocal(state: CreatureState, soul: Soul, can: Offer[]): Offer {
  const ask = workOf(state)[0]
  if (ask) {
    const obey = can.find((o) => o.name === 'obey')
    if (obey) return obey
  }
  // one real thing he noticed, answered before anything else: Corbin asked for it
  const notice = noticeOf(state)
  const mood = moodOf(state)
  const answer = notice ? can.filter((o) => notice.want.includes(o.name) && !mood.avoid.includes(o.name)) : []
  if (answer.length) return answer[(state.decisions ?? []).length % answer.length]
  const tried = new Set((state.tries ?? []).map((t) => t.action))
  const fresh = can.find((o) => !tried.has(o.name) && !mood.avoid.includes(o.name))
  if (fresh) return fresh
  // least-recent by action name made every walk a tie, so the offer list was a ring
  // what he said he liked comes up more often, in plain weighting: one extra
  // copy in the pool per like, two at most. No number is shown anywhere.
  return pickOffer(state, can, [...mood.lean, ...likeLean(soul)], mood.avoid, likeWeight(soul))
}

/** One act from an offer, in the world's own words. Used when there is no call. */
export function localChosen(offer: Offer, state: CreatureState, soul?: Soul, now: Date = new Date()): Chosen {
  // A painting is the one worded act the yard can make whole: the subject is a
  // real thing in the yard, and the title is that subject in his own word. A
  // visit to the easel therefore ends in a painting even without a call.
  const params: Record<string, string> = offer.name === 'walk' && offer.param ? { to: offer.param } : {}
  // A row of the garden bed is a real place with a real name, so the yard can
  // take a seed to it, water it or pick it with no words from the model: the
  // bean row takes beans, and the row's own name says what is in it.
  const rowName = offer.param && / row$/.test(offer.param) ? offer.param : ''
  if (rowName && offer.name === 'plant') {
    const base = rowName.replace(/^the /, '').replace(/ row$/, '')
    params.seed = /s$/.test(base) ? base : `${base}s`
    params.where = rowName
  }
  if (rowName && offer.name === 'water') params.where = rowName
  if (rowName && offer.name === 'pick') params.where = rowName
  // The stone is worked with no model words, the same way a row is seeded. The
  // subject is a thing he already made or already keeps coming back to, and the
  // reason is a line he already wrote: nothing new is put in his mouth.
  if (offer.name === 'sculpt') {
    const live = statueOf(state)
    if (live && live.stage < STATUE_STAGES) params.subject = live.subject
    else {
      const painted = ((state as unknown as { made?: Made[] }).made ?? []).filter(
        (m) => m.kind === 'painting' && m.subject,
      )
      const kept = ((state as unknown as { obsessions?: string[] }).obsessions ?? [])[0]
      const subject = String(painted.slice(-1)[0]?.subject ?? kept ?? 'the pond')
      const said = String(state.thought ?? '').trim()
      const wrote = String((state.journal ?? []).slice(-1)[0]?.text ?? '').trim()
      params.subject = subject
      params.because = said || wrote || 'it is the thing I keep coming back to'
    }
  }
  if (offer.name === 'write') {
    const atNow = now.toISOString()
    if (!journalHasBlockEntry(state, atNow)) {
      const recent = (state.journal ?? []).slice(-3).map((j) => j.text)
      const wonders = ((state as unknown as { wonders?: { text?: string; what?: string }[] }).wonders ?? [])
        .slice()
        .reverse()
        .map((w) => String(w.text ?? w.what ?? '').trim())
        .filter(Boolean)
      const results = (state.decisions ?? [])
        .slice()
        .reverse()
        .filter((d) => d.ok !== false && d.result)
        .map((d) => String(d.result).replace(/^You /, 'I ').trim())
        .filter(Boolean)
      const tried = (state.thoughtLog ?? [])
        .slice()
        .reverse()
        .map((t) => String(t.text ?? '').trim())
        .filter(Boolean)
      const line = [...wonders, ...results, ...tried].find(
        (t) => t && !closeTo(t, recent) && journalEntryAllowed(state, t.slice(0, 200), atNow),
      )
      if (line) params.words = line.slice(0, 200)
    }
  }
  if (offer.name === 'page') {
    const recent = (state.journal ?? []).slice(-3).map((j) => j.text)
    const wonders = ((state as unknown as { wonders?: { text?: string; what?: string }[] }).wonders ?? [])
      .slice()
      .reverse()
      .map((w) => String(w.text ?? w.what ?? '').trim())
      .filter(Boolean)
    const results = (state.decisions ?? [])
      .slice()
      .reverse()
      .filter((d) => d.ok !== false && d.result)
      .map((d) => String(d.result).replace(/^You /, 'I ').trim())
      .filter(Boolean)
    const tried = (state.thoughtLog ?? [])
      .slice()
      .reverse()
      .map((t) => String(t.text ?? '').trim())
      .filter(Boolean)
    const joined = [...wonders, ...results, ...tried]
      .filter((t) => t && !closeTo(t, recent))
      .slice(0, 3)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (joined.split(' ').length >= 20) {
      params.words = joined.slice(0, 600)
      params.title = capWholeWords(joined.split(' ').slice(0, 4).join(' '), 40)
    }
  }
  if (offer.name === 'lookup') {
    const idea = lookupIdeaOf(state, now)
    if (idea) {
      params.query = String(idea.query ?? '').trim()
      if (idea.question) params.question = String(idea.question).trim()
      if (idea.topic) params.topic = String(idea.topic)
      if (idea.fromWonder && typeof idea.fromWonder === 'object') {
        const fw = idea.fromWonder as { what?: string; at?: string; id?: string }
        if (fw.what) params.fromWonder = String(fw.what)
        if (fw.at) params.fromWonderAt = String(fw.at)
        if (fw.id) params.fromWonderId = String(fw.id)
      }
    }
  }
  if (offer.name === 'paint') {
    // the subject is his own decision from his inner life, never a map default
    const choice = chooseSubject(state, soul ?? defaultSoul())
    params.subject = choice.subject
    params.title = choice.subject
    params.paintSource = JSON.stringify(choice)
  }
  if (offer.name === 'look') {
    const f = factsOf({ state, soul: soul ?? defaultSoul() })
    const named = offer.param ? f.things.find((t) => t.name === offer.param) : undefined
    const target = named ?? f.things[0]
    if (target) params.at = target.name
  }
  if (offer.name === 'wonder') {
    const picked = freshWonderChoice(state, soul, String(state.place ?? ''), now)
    if (picked) params.what = picked.name
  }
  if (offer.name === 'shift' || offer.name === 'mend') {
    const what = changeWhatOf(state, offer.name, soul)
    const why = changeReasonOf(state, offer.name, now)
    if (what) params.what = what
    if (why) params.why = why
  }
  // never the same words twice running: the offer's longer line says the same
  // true thing in other words
  const say = offer.label === state.lastLine ? offer.line.trim() : offer.label
  return {
    consider: '',
    notice: '',
    interest: '',
    action: offer.name,
    params,
    doing: offer.label,
    because:
      offer.name === 'shift' || offer.name === 'mend'
        ? params.why || offer.because || stateBecauseOf(state, offer, now)
        : offer.because || stateBecauseOf(state, offer, now),
    say,
    think: '',
    next: '',
    intention: 'keep',
    task: null,
    pace: null,
  }
}

/**
 * Keep one thought he had, exactly as he wrote it, with the time.
 *
 * This is the log the next block reads back to him: his own words, in order,
 * never a summary and never rewritten. A line the person wrote is kept the same
 * way, marked `person`, so the thread shows who said what.
 */
export function keepThought(
  state: CreatureState,
  at: string,
  text: string,
  from: 'him' | 'person' = 'him',
  since?: string,
): void {
  const line = text.replace(/\s+/g, ' ').trim()
  if (!line) return
  // a real question about the world is a thought too, even when it is only a
  // wondering and not a statement; keep it with its plain topic
  const question = isQuestionThought(line)
  // A real-world science question is not a thought about his own life. Keep it
  // for the internet cafe computer instead, where real facts are looked up.
  if (from === 'him' && question && isOutsideWorldScienceQuestion(line)) {
    if (isWorthwhileQuestion(line) && !state.questionCarry) {
      carryQuestion(state, { at, question: line, query: line.replace(/\?/g, '').trim(), topic: READ_TOPIC })
    }
    return
  }
  // a riddle about meaning is not a thought: it says nothing about what he did
  // or saw, and the person cannot check it
  if (!question && !plainThought(line)) return
  // the act's own line is not a thought about a thing: it has its own card
  if (sameThing(line, state.activity ?? '')) return
  // the same thought in other words is the same thought: it stays out of the log
  if ((state.thoughtLog ?? []).slice(-24).some((t) => sameThing(t.text ?? '', line))) return
  // the same words again in one block are not a new thought: they are dropped,
  // so the log fills with real lines instead of the same line eight times
  if (since) {
    const seen = (state.thoughtLog ?? []).some(
      (t) => t.at >= since && t.text.toLowerCase() === line.toLowerCase(),
    )
    if (seen) return
  }
  // a line that echoes the shape of the answer is not a thought: a key and a
  // colon in it means the model wrote the form, not his words
  if (/"[a-z_]+\s*"\s*:/i.test(line) || /\b(words|because|kind|question)"\s*:/i.test(line)) return
  const tagged = from === 'him' ? sourceTopicFor(state, line, at) : {}
  const entry = {
    at,
    text: line,
    from,
    ...(tagged.topic ? { topic: tagged.topic } : {}),
    ...(tagged.source ? { source: tagged.source } : {}),
  }
  state.thoughtLog = [...(state.thoughtLog ?? []), entry].slice(-MAX_THOUGHTS)
  // The journal is written by the memory writer, not copied from every thought.
}

/** The two lines of the observation that say where he is and what he sees. */
const headOf = (observation: string): string =>
  observation
    .split('\n')
    .filter((line) => line.trim())
    .slice(0, 2)
    .join(' — ')

/** The first real memory in the recall block, not its header. */
const memoryOf = (recall: string): string =>
  recall
    .split('\n')
    .map((line) => line.replace(/^[-*·\s]+/, '').trim())
    .find((line) => line && !line.endsWith(':')) ?? 'nothing came to mind'


/** ONE LIST: acts that need words or a reason of his own. The pool and the alt
 * fallback never pick them; only the model's own answer can. */
export const WORD_ACTS = new Set<string>(['page', 'build', 'dig', 'sow', 'plant', 'sculpt'])

/** True when he walked to this place inside the last two minutes (real clock). */
export function walkCooled(trace: { at: string; action: string; place: string; refused?: boolean }[] | undefined, dest: string, now = Date.now()): boolean {
  const lw = [...(trace ?? [])].reverse().find((x) => !x.refused && x.action === 'walk' && x.place === dest)
  return Boolean(lw && now - Date.parse(lw.at) < 2 * 60_000)
}

/**
 * Settle a staged painting right where it was drawn, before the block can walk
 * away from the easel. The judge's honest result becomes the act's result: a
 * pass is the made painting, and a rejection is an honest failed act that is
 * not in made.
 */
export async function settleLoopPaint(
  staged: ActionResult,
  args: {
    state: CreatureState
    soul: Soul
    now: Date
    madeDir: string
    judge: JudgeFn
    log?: (line: string) => void
  },
): Promise<ActionResult> {
  const { state, soul, now, madeDir, judge, log } = args
  // the loop writes this act's own decision after the result returns; never
  // rewrite an older decision's result here
  const settled = await settlePendingPainting({ state, soul, now, madeDir, judge, log, markDecision: false })
  soul.runs.tokensIn += settled.tokens.in
  soul.runs.tokensOut += settled.tokens.out
  const message = state.lastResult || staged.message
  const observations = state.last?.observations ?? []
  const common = {
    ...(staged.changes ?? {}),
    pending: false,
    settledPaint: true,
    attempts: settled.attempts,
    activity: state.activity,
    place: 'studio',
    station: 'the easel',
  }
  if (settled.painting && !settled.unjudged) {
    return {
      ...staged,
      success: true,
      message,
      timestamp: settled.painting.at,
      changes: {
        ...common,
        accepted: true,
        painting: settled.painting.title,
        ...(settled.passed ? {} : { keptBetter: true, couldTell: settled.note?.couldTell ?? 'no' }),
      },
      observations,
    }
  }
  // The judge did not answer: the drawing still lands in made with its PNG and
  // is not judged yet. This is not a failed act; the block moves on.
  if (settled.unjudged) {
    const painting = settled.painting
    return {
      ...staged,
      success: true,
      message,
      timestamp: painting?.at ?? state.last?.timestamp ?? staged.timestamp,
      changes: {
        ...common,
        ...(painting
          ? { accepted: true, painting: painting.title, unjudged: true, notJudgedYet: true }
          : { unjudged: true }),
      },
      observations,
    }
  }
  return {
    ...staged,
    success: false,
    message,
    timestamp: state.last?.timestamp ?? staged.timestamp,
    changes: { ...common, rejected: true },
    observations,
  }
}

const openPartKeyOf = (state: CreatureState): string =>
  currentPlanPartWhat(state.plan) || String(state.plan?.goal ?? '').trim()

/** True when an act is already blocked for this place and the open part. */
export function isActBlocked(state: CreatureState, action: string, place = String(state.place ?? '')): boolean {
  const part = openPartKeyOf(state)
  return (state.blockedActs ?? []).some((b) => b && b.action === action && b.place === place && b.part === part)
}

/** Mark one act used for this place and part after an "already tried" refusal. */
export function markBlockedAct(state: CreatureState, action: string, place: string, why: string, at: string): void {
  if (!action || !place) return
  const part = openPartKeyOf(state)
  const list = [...(state.blockedActs ?? [])]
  if (!list.some((b) => b.action === action && b.place === place && b.part === part)) {
    list.push({ action, place, part, at: at || state.lastTick || new Date().toISOString(), why })
    state.blockedActs = list.slice(-60)
  }
}

/** Recover blocked acts from recent "already tried" refusals in the open part. */
export function collectBlockedActs(state: CreatureState): number {
  const part = openPartKeyOf(state)
  if (!part) return 0
  const place = String(state.place ?? '')
  let added = 0
  const before = (state.blockedActs ?? []).length
  for (const d of (state.decisions ?? []).slice(-30)) {
    if (!d || d.ok !== false || !d.action || !/already tried/i.test(String(d.result ?? ''))) continue
    const dp = String(d.changes?.place ?? d.params?.to ?? place)
    if (dp !== place) continue
    const planPart = String(d.planPart ?? '').toLowerCase()
    if (planPart && !planPart.includes(part.toLowerCase().slice(0, 25))) continue
    markBlockedAct(state, String(d.action), dp, String(d.result ?? ''), String(d.at ?? ''))
  }
  added = (state.blockedActs ?? []).length - before
  return added
}

export async function runBlock(args: LoopArgs): Promise<LoopOut> {
  const { state, soul, now, blockSecs } = args
  // Piece 91: the hour plan counts as known only when a stored plan already
  // exists on a p91 state. Older schema fixtures keep the old model-call path.
  const planWasStored = (Number(state.version ?? 0) >= 15 || state.liveBuild === 'p91') && Boolean((state.plan?.parts ?? []).length)
  // The record is always oldest to newest before a block reads or adds to it.
  normalizeActLog(state)
  // Old scheduler and worker rows stay in his file for debugging, but move
  // beside the visible feed so they never show there again. Old blank rows say
  // nothing and leave the visible feed for good.
  moveInternalEventRows(state)
  dropBlankEventRows(state)
  // A repeated "already tried" refusal in this open part stays blocked across
  // blocks, so the same act is never picked again for the rest of the part.
  collectBlockedActs(state)
  const realWait = typeof args.wait === 'function'
  const MIN_GAP_MS = 20_000
  const lastAct = latestActMs(state)
  const nowMs = Math.max(now.getTime(), realWait ? Date.now() : 0)
  let clockMs = lastAct > 0 ? Math.max(nowMs, lastAct + MIN_GAP_MS) : nowMs
  /** The block's paced clock: real wall time in the tick, virtual in a test. */
  const clockNow = (): Date => new Date(realWait ? Math.max(clockMs, Date.now()) : clockMs)
  const paceTo = async (target: number): Promise<void> => {
    const ms = Math.max(target, clockMs)
    if (realWait) {
      const delay = ms - Date.now()
      if (delay > 0 && args.wait) await args.wait(delay)
      clockMs = Math.max(ms, Date.now())
    } else {
      clockMs = ms
    }
  }
  let nextAllowedMs = clockMs
  const blockStart = new Date(clockMs)
  // the act names done in this block: one act happens once in a block
  const doneNames = new Set<string>()
  // wonders made during this block are never let go in this same block
  const bornWonders = new Set<string>()
  const wonderBornKey = (w: { id?: string; what?: string }): string => String(w?.id ?? w?.what ?? '')
  let stoodBlock = false
  const began = Date.now()
  // The old fenced yard had a place called the fence line. Its ground is the
  // open park now, so an old file standing there stands in the park.
  if (String(state.place ?? '') === 'fence') {
    state.place = 'park'
    const sp = SPOTS.find((q) => q.key === 'park')
    if (sp) state.spot = { x: sp.x, z: sp.z }
  }

  tickClock(state, blockStart)
  syncStateInterests(state, soul, blockStart)
  mirrorInnerLife(state, soul)
  const previousNote = state.plan?.note ?? (state.plan ? `"${state.plan.goal}" ended ${state.plan.outcome}.` : '')

  let intention: Intention | null = state.intention ?? null
  const noteIntention = (
    change: 'took' | 'finished' | 'dropped' | 'kept' | 'carried',
    title: string,
    because: string,
    doneWhen?: string,
    atMs: number = clockNow().getTime(),
  ): void => {
    const actNow = intentionActionOf(title) || intention?.action || ''
    const plainTitle = plainIntentionTitle(title, actNow, intention?.place ?? '')
    const plainDone = doneWhen ? plainDoneWhen(actNow, plainTitle, intention?.target ?? '') : ''
    const plainWhy =
      change === 'carried'
        ? 'I have not finished it yet'
        : plainSay(because, change === 'finished' ? 'I did what I set out to do' : plainIntentionDrop(actNow, because, plainTitle))
    appendTrace(
      state,
      {
        at: new Date(atMs).toISOString(),
        action: 'intention',
        place: String(state.place ?? ''),
        change,
        title: plainTitle,
        ...(plainDone ? { doneWhen: plainDone } : {}),
        ...(plainWhy ? { because: plainWhy } : {}),
      },
      { side: true },
    )
    event(state, 'intention', `${change}: ${plainTitle}${plainWhy ? ` because ${plainWhy}` : ''}`)
    args.log(`intention ${change}: "${plainTitle}"${plainWhy ? ` (${plainWhy})` : ''}`)
    if (change === 'dropped' || change === 'finished') {
      const host = state as unknown as { intentionOutcomes?: { at: string; day: number; title: string; change: string; because: string }[] }
      const list = host.intentionOutcomes ?? []
      const when = new Date(atMs).toISOString()
      if (!list.some((o) => o && o.at === when && o.title === plainTitle && o.change === change)) {
        host.intentionOutcomes = [...list, { at: when, day: Number(state.day) || 0, title: plainTitle, change, because: plainWhy }].slice(-40)
      }
    }
  }
  // The carried intention is checked against the real state before the block
  // opens. A thing already finished is not carried; cold or impossible ones are
  // dropped with their real reason. The next block sees a live one first.
  if (intention) {
    const mappedAction = intentionActionOf(intention.title)
    const action = mappedAction || intention.action
    const savedPlace = canonicalPlace(intention.place)
    const namedPlace = canonicalPlace(placeNamed(intention.title))
    const actionPlace = action === 'lookup' ? 'netcafe' : canonicalPlace(placeFor(action || ''))
    const roomAction = ['paint', 'examine', 'write', 'page', 'pin', 'readboard', 'hangfeeder', 'hangswing'].includes(String(action ?? ''))
    const place: string =
      namedPlace ||
      (roomAction ? actionPlace : '') ||
      savedPlace ||
      actionPlace ||
      canonicalPlace(state.place) ||
      ''
    const age = blockStart.getTime() - Date.parse(String(intention.at ?? ''))
    let dropWhy = ''
    if (!action || action === 'walk' || action === 'ask') dropWhy = 'it does not name a real thing I can finish'
    else if (!place) dropWhy = 'there is nowhere real to continue it'
    else if (Number.isFinite(age) && age > INTENTION_STALE_MS)
      dropWhy = `it has waited since ${String(intention.at ?? '').slice(11, 16)} UTC and I have not finished it`
    if (!dropWhy && action && place) {
      const targetState = place === String(state.place ?? '') ? state : { ...state, place }
      const targetOffers = offersOf({ state: targetState, soul }, blockStart)
      if (!targetOffers.can.some((o) => o.name === action)) {
        const blocked = targetOffers.cannot.find((c) => c.name === action)
        dropWhy = blocked?.why || 'the yard does not offer it there now'
      }
    }
    if (dropWhy || !action || !place) {
      noteIntention(
        'dropped',
        intention.title,
        plainIntentionDrop(action || '', dropWhy || 'it cannot be continued now', intention.title),
        intention.doneWhen,
        blockStart.getTime(),
      )
      intention = null
      state.intention = null
    } else {
      const filled: Intention = {
        ...intention,
        action,
        place,
        doneWhen:
          mappedAction && mappedAction !== intention.action
            ? doneWhenFor(mappedAction, intention.title, intention.target)
            : intention.doneWhen || doneWhenFor(action, intention.title, intention.target),
      }
      intention = filled
      state.intention = filled
      noteIntention('carried', filled.title, 'I have not finished it yet', filled.doneWhen, blockStart.getTime())
    }
  }
  /** the action the block's goal names, when it names one he can do */
  let goalNow = intention ? resolvedIntentionAction(intention) || goalAction(intention.title) : null
  let goalText = intention?.title ?? ''
  const prevDaily = state.plan
  const daily = ensureBlockPlan(state, blockStart)
  const recalledBlock = retrieveMemories(state, blockStart)
  const startStored =
    daily.part !== null && daily.part >= 0 && daily.part < daily.parts.length ? daily.parts[daily.part] : null
  const partAtStart =
    startStored && startStored.status !== 'dropped' && startStored.status !== 'missed' && startStored.status !== 'done'
      ? startStored
      : daily.parts.find((p) => p.status !== 'dropped' && p.status !== 'missed' && p.status !== 'done') ?? null
  const startGoal = plainWriting(partAtStart?.what ?? '') || plainWriting(intention?.title ?? '') || 'open time'
  const plan: Plan = {
    goal: '',
    ...(intention ? { sideIntention: plainWriting(intention.title) } : {}),
    steps: [],
    step: 0,
    move: '',
    startedAt: blockStart.toISOString(),
    endsAt: new Date(blockStart.getTime() + blockSecs * 1000).toISOString(),
    outcome: 'running',
    after: '',
    note: '',
    acts: [],
    task: intention
      ? { title: intention.title, minutes: Math.max(1, Math.round(blockSecs / 60)), step: intention.step, of: intention.of }
      : undefined,
    decided: 0,
    day: daily.day,
    parts: daily.parts,
    part: daily.part,
    ...(daily.openTime ? { openTime: true } : {}),
    droppedParts: prevDaily?.day === daily.day ? [...(daily.droppedParts ?? [])] : [],
    partNote: '',
    daySource: prevDaily?.day === daily.day ? prevDaily.daySource ?? 'own' : 'own',
    ...(prevDaily?.day === daily.day && prevDaily?.dayMadeAt ? { dayMadeAt: prevDaily.dayMadeAt } : {}),
    ...(prevDaily?.day === daily.day && prevDaily?.carry ? { carry: prevDaily.carry } : {}),
    ...(prevDaily?.day === daily.day && prevDaily?.fromReflection ? { fromReflection: prevDaily.fromReflection } : {}),
    ...(prevDaily?.day === daily.day && prevDaily?.fromReflectionAt ? { fromReflectionAt: prevDaily.fromReflectionAt } : {}),
    ...(prevDaily?.day === daily.day
      ? {
          planWrites: prevDaily.planWrites?.length
            ? [...prevDaily.planWrites]
            : prevDaily.dayMadeAt
              ? [{ at: prevDaily.dayMadeAt, window: planWindowOfTime(prevDaily.dayMadeAt, Number(state.hour) || 12).at }]
              : [],
        }
      : {}),
    replan: null,
    needsHandled: prevDaily?.day === daily.day ? [...(prevDaily.needsHandled ?? [])] : [],
    ...(prevDaily?.day === daily.day && prevDaily.rhythm ? { rhythm: prevDaily.rhythm } : {}),
  }
  state.plan = plan
  if (plan.rhythm) {
    tickClock(state, blockStart)
    ensureWorkflow(state, blockStart)
    plan.parts = state.plan.parts ?? plan.parts
    plan.part = state.plan.part ?? null
    plan.openTime = state.plan.openTime
    plan.goal = state.plan.goal || plan.goal
  }
  const planHour = (): number => (Number.isFinite(state.hour) ? Number(state.hour) : 12)
  const goalFromOpenPart = (fallback = ''): string =>
    openPartSentence(state.plan ?? plan, planHour()) || planGoalFor(state, state.plan ?? plan, fallback)
  const blockReplan = applyHighNeedReplan(state, blockStart)
  if (blockReplan) {
    plan.parts = state.plan?.parts ?? plan.parts
    plan.part = state.plan?.part ?? plan.part
    plan.partNote = blockReplan.why
    plan.replan = state.plan?.replan ?? plan.replan
    plan.needsHandled = state.plan?.needsHandled ?? plan.needsHandled
    state.plan = plan
    event(state, 'intention', `the plan replanned: ${blockReplan.why}`)
    args.log(`plan replanned: ${blockReplan.why}`)
  }
  state.sleeping = false
  state.resting = false
  state.worker = { run: state.worker?.run ?? 'local', at: blockStart.toISOString() }

  internalEvent(state, 'worker', `the worker started a block of ${blockSecs} seconds`)
  args.log(`block ${plan.startedAt}: ${plan.goal}`)
  args.checkpoint()

  let covered = 0
  let decisions = 0
  // the act this block did last: the need-walk guard reads the block itself, not
  // the history from before it
  let blockLast = ''
  // acts done since the last walk: a place gives a run before he moves on
  let sinceWalk = 2
  /** how many model calls this block has used. The rule is one, at the most */
  let modelCalls = 0
  let last: ActionResult | null = null
  let stopped: LoopOut['stopped'] = 'budget'
  let why = 'the wall-clock budget ran out'
  let strikes = 0
  /** how many acts this block could not do at all */
  let failed = 0
  /** an act that could not be done is not offered again in this block */
  const banned = new Set<string>()
  /** true once the block's own goal really happened */
  let goalDone = false
  /** why the goal did not happen, in plain words, when it did not */
  let goalWhyNot = 'the block filled with other real work first'
  /** the last act he really did, and whether he walked there first */
  let lastAction = ''
  let lastActGoal = ''
  let lastWasWalk = false
  /** true once this block has spent its one rest or quiet filler */
  let restedThisBlock = false
  /** the act he chose last in this block, and what the filler already spent */
  let blockPrev: Chosen | null = null
  let fillerQuietUsed = false
  let fillerWorkUsed = false
  let blockRealDone = false
  let planPickDone = false
  const currentPlanPartLine = (): string => {
    const parts = state.plan?.parts ?? []
    if (!parts.length) return ''
    if (state.plan?.openTime || state.plan?.part === null) return ''
    const idx =
      typeof state.plan?.part === 'number' && state.plan.part >= 0 && state.plan.part < parts.length ? state.plan.part : 0
    return planPartText(parts[idx])
  }
  const withPlanFields = (
    choice: PlanDecision['choice'] = 'follow',
    why = '',
    partText = currentPlanPartLine(),
    because = '',
  ): {
    planPart: string
    planChoice: PlanDecision['choice']
    planWhy: string
    memories: { kind: 'memory' | 'wonder' | 'painting'; text: string; why: string; feeling: Feeling; source?: string }[]
  } => {
    const part = partText || currentPlanPartLine()
    const finalWhy =
      plainWriting(why) ||
      freshPlanWhy({
        state,
        choice,
        partText: part,
        partWhat: currentPlanPartWhat(state.plan),
        chosen: { because } as Parameters<typeof freshPlanWhy>[0]['chosen'],
        now: clockNow(),
      })
    return {
      planPart: part,
      planChoice: choice,
      planWhy: finalWhy,
      memories: recalledBlock.items.map((m) => ({ kind: m.kind, text: m.text, why: m.why, feeling: m.feeling, source: m.source })),
    }
  }

  while (covered < blockSecs) {
    const remaining = blockSecs - covered
    if (Date.now() - began > args.budgetMs) {
      stopped = 'budget'
      why = `the worker had run for ${Math.round((Date.now() - began) / 1000)} s`
      break
    }
    // One step at a time: wait the gap before the next act starts.
    await paceTo(nextAllowedMs)
    if (Date.now() - began > args.budgetMs) {
      stopped = 'budget'
      why = `the worker had run for ${Math.round((Date.now() - began) / 1000)} s`
      break
    }
    // The chat is read before every act, not once a block: a message of the
    // person's becomes the very next thing he does, in seconds.
    if (args.check) await args.check()
    if (decisions >= limitRuleOf(state).maxDecisions) {
      const acts = plan.acts ?? []
      const tail = acts[acts.length - 1]
      if (tail) tail.secs = Math.max(5, Math.min(60, tail.secs + (blockSecs - covered)))
      covered = blockSecs
      stopped = 'full'
      why = `you chose ${limitRuleOf(state).word} thinking, so the last act ran to the end`
      break
    }
    if (remaining < 20) {
      // the last sliver of the block is given to the act he is already in
      const acts = plan.acts ?? []
      const tail = acts[acts.length - 1]
      if (tail) tail.secs = Math.max(5, Math.min(60, tail.secs + remaining))
      covered = blockSecs
      stopped = 'full'
      why = 'the block was filled'
      break
    }

    // A wondering left alone past its time is let go before the next choice.
    expireWonders(state, clockNow())
    const view = { state, soul }
    const offered = offersOf(view, clockNow())
    // The shape of what he has really done, not a guess: the yard has already
    // dropped every act he did in his last five and every pair that would take
    // turns. This is the second gate, for the one act that failed earlier in the
    // block and for the person's line.
    const history = realActs(state)
    const cannot: Cannot[] = [...offered.cannot]
    const traceNow = ((state as unknown as { trace?: { at: string; action: string; place: string; refused?: boolean }[] }).trace ?? [])
    const lastReal = history[history.length - 1]
    // One walk is travel to a real act. After a walk he does the thing there,
    // or rests there on purpose; he never walks straight on to another place.
    const justWalked: boolean = lastWasWalk || lastReal?.action === 'walk' || lastReal?.action === 'lap'
    const highMaking = isHighMakingNeed(state)
    const lastTraceName = realTraceName(traceNow)
    const localReady = (o: Offer, st: CreatureState = state): boolean => {
      const atNow = clockNow()
      if (o.name === 'walk') return true
      if (o.name === 'write') {
        if (journalHasBlockEntry(st, atNow.toISOString())) return false
        return Boolean(String(localChosen(o, st, soul, atNow).params.words ?? '').trim())
      }
      if (o.name === 'wonder') return Boolean(localChosen(o, st, soul, atNow).params.what)
      if (o.name === 'look') return Boolean(String(localChosen(o, st, soul, atNow).params.at ?? '').trim())
      if (o.name === 'shift' || o.name === 'mend') {
        const p = localChosen(o, st, soul, atNow).params
        return Boolean(String(p.what ?? '').trim() && String(p.why ?? '').trim())
      }
      if (!o.needsParam) return true
      if (!YARD_WHOLE.has(o.name)) return false
      if (o.name === 'lookup' && !lookupIdeaOf(st, atNow)) return false
      const made = localChosen(o, st, soul, atNow).params as Record<string, string>
      return (YARD_NEEDS[o.name] ?? []).every((k) => String(made[k] ?? '').trim().length > 0)
    }
    /**
     * Real acts that can really run at a place right now. A quiet look, a sky
     * or a plain sit is not a reason to cross the yard: those can be done where
     * he stands. Cooldowns at the destination are applied here as well, so a
     * walk is never sent to a place whose only work is still cooling.
     */
    const realOffersAt = (dest: string): Offer[] => {
      if (dest === String(state.place ?? '')) return []
      const atDest: CreatureState = { ...state, place: dest }
      const off = offersOf({ state: atDest, soul }, clockNow()).can
      const out: Offer[] = []
      for (const o of off) {
        if (!isRealName(o.name)) continue
        if (banned.has(o.name) || doneNames.has(o.name)) continue
        if (isActBlocked(state, o.name, dest)) continue
        if (!localReady(o, atDest)) continue
        if (stallOf(state, o.name, dest)) continue
        if (o.name === 'lookup' && !lookupIdeaOf(atDest, clockNow())) continue
        const recent = [...traceNow].reverse().find((x) => !x.refused && x.action === o.name && x.place === dest)
        const coolMs = o.name === 'examine' ? 3_600_000 : o.name === 'water' ? 0 : 10 * 60_000
        if (coolMs && recent && clockNow().getTime() - Date.parse(recent.at) < coolMs) continue
        if (!out.some((x) => x.name === o.name)) out.push(o)
      }
      return out
    }
    /** True when a real act at the destination is ready, not a quiet filler. */
    const freshAt = (dest: string, _need = 1): boolean => realOffersAt(dest).length >= 1
    /** One purposeful crossing to the nearest place with real work ready. */
    const bestWalkOffer = (): Offer | null => {
      if (justWalked) return null
      const here = String(state.place ?? '')
      // A fairness walk from the yard's offers goes first when real work waits
      // there: the oldest absent place the yard named, at most two per block.
      const fair = offered.can
        .filter(
          (o) =>
            o.name === 'walk' &&
            typeof o.fairAbsentMs === 'number' &&
            Boolean(o.param) &&
            o.param !== here &&
            !walkCooled(traceNow, String(o.param)),
        )
        .sort((a, b) => Number(b.fairAbsentMs ?? 0) - Number(a.fairAbsentMs ?? 0))
      for (const o of fair) {
        const dest = String(o.param)
        const allActs = realOffersAt(dest)
        const acts = highMaking ? allActs.filter((x) => isRealChangeAct(x.name)) : allActs
        if (!acts.length) continue
        const act = acts.find((x) => x.name !== 'pots') ?? acts[0]
        return {
          name: 'walk',
          label: o.label || `walk to ${dest} to ${act.label}`,
          line: o.line,
          secs: 20,
          needsParam: false,
          param: dest,
          fairAbsentMs: o.fairAbsentMs,
        } as Offer
      }
      const spotHere = state.spot ?? { x: 0, z: 0 }
      const lastVisit = (dest: string): number => {
        const lw = [...traceNow].reverse().find((x) => !x.refused && x.action === 'walk' && x.place === dest)
        return lw ? Date.parse(lw.at) || 0 : 0
      }
      const dist = (dest: string): number => {
        const sp = SPOTS.find((q: { key: string }) => q.key === dest)
        return sp ? Math.hypot(sp.x - spotHere.x, sp.z - spotHere.z) : 1e9
      }
      const choices = YARD_PLACES.map((p) => p.key)
        .filter((d) => d !== here && !walkCooled(traceNow, d))
        .map((d) => ({ d, acts: realOffersAt(d) }))
        .filter((x) => x.acts.length > 0)
        .filter((x) => !highMaking || x.acts.some((o) => isRealChangeAct(o.name)))
      if (!choices.length) return null
      const weight = (acts: Offer[]): number => acts.filter((o) => o.name !== 'pots').length * 10 + acts.length
      if (highMaking) {
        choices.sort(
          (a, b) =>
            comparePlaceSpread(state, a.d, b.d) ||
            lastVisit(a.d) - lastVisit(b.d) ||
            dist(a.d) - dist(b.d),
        )
      } else {
        choices.sort((a, b) => weight(b.acts) - weight(a.acts) || lastVisit(a.d) - lastVisit(b.d) || dist(a.d) - dist(b.d))
      }
      const pick = choices[0]
      const act = highMaking
        ? pick.acts.find((o) => isRealChangeAct(o.name)) ?? pick.acts[0]
        : pick.acts.find((o) => o.name !== 'pots') ?? pick.acts[0]
      const spot = YARD_PLACES.find((q) => q.key === pick.d) ?? YARD_PLACES.find((q) => q.key === 'middle')
      const placeName = spot?.name ?? pick.d
      const placeLine = spot?.line ?? 'open ground'
      return {
        name: 'walk',
        label: `walk to ${placeName} to ${act.label}`,
        line: `walk to ${placeName} (${placeLine}). The reason: real work waits there: ${act.label}`,
        secs: 20,
        needsParam: false,
        param: pick.d,
      } as unknown as Offer
    }
    // short refusal: an act is refused only if he did it twice in this block, or
    // twice in a row just before. His older record never closes a place.
    const doneInBlock = (name: string): number => (doneNames.has(name) ? 1 : 0)
    // NO REPEAT IN A BLOCK: one act happens once in a block, stills included.
    // If nothing new is left, the block ends rather than repeats.
    let can: Offer[] = offered.can.filter((o) => {
      if (banned.has(o.name)) return false
      if (o.name === 'obey') return true
      if (isActBlocked(state, o.name, String(state.place ?? ''))) {
        cannot.push({ name: o.name, why: 'you already tried this for this place and part. Do a different thing' })
        return false
      }
      // A stalled action is not offered again until its half hour is over.
      const stalledHere = stallOf(state, o.name, o.name === 'walk' ? String(o.param ?? '') : String(state.place ?? ''))
      if (stalledHere) {
        cannot.push({ name: o.name, why: stalledHere.why })
        return false
      }
      // One rest or quiet filler per block at most.
      if (FILLER_ACTIONS.has(o.name) && restedThisBlock) {
        cannot.push({ name: o.name, why: 'this block has already had its one rest' })
        return false
      }
      // Never the same action twice in a row in the trace, except a fresh real
      // question: the computer paces its own lookups and must not be hidden just
      // because the last lookup was the act before this one.
      const freshQuestionLookup = o.name === 'lookup' && Boolean(nextQuestion(state, clockNow()))
      if (lastTraceName === o.name && !freshQuestionLookup) {
        cannot.push({ name: o.name, why: 'that was the act just before this one. Do a different thing' })
        return false
      }
      // ONE WALK RULE, IN THE PICK: a place walked to inside 2 minutes is not in
      // the list at all, so the pick can never offer a refused walk.
      if (o.name === 'walk') {
        if (justWalked) {
          cannot.push({ name: 'walk', why: 'he just walked; one walk is travel to an act, not another walk' })
          return false
        }
        const trw = ((state as unknown as { trace?: { at: string; action: string; place: string; refused?: boolean }[] }).trace ?? [])
        if (walkCooled(trw, String(o.param ?? ''))) {
          cannot.push({ name: 'walk', why: `you walked to ${o.param} inside two minutes` })
          return false
        }
      }
      if (doneInBlock(o.name) >= 1) {
        cannot.push({ name: o.name, why: 'you have done that in this block. Do something new' })
        return false
      }
      // a short cool-down: an act that just ran at this place is not offered
      // again for 10 minutes (real clock, from the trace). Care acts keep their
      // own longer rules.
      // A question pull paces the lookup with its own rules (a short gap after
      // each read, and the same question skipped for two days), so the generic
      // ten-minute act cool-down must not hide the computer when a new real
      // question is ready.
      const questionLookup = o.name === 'lookup' && Boolean(nextQuestion(state, clockNow()))
      if (!questionLookup && !['water', 'check', 'walk'].includes(o.name)) {
        const trc = ((state as unknown as { trace?: { at: string; action: string; place: string }[] }).trace ?? [])
        const recent = [...trc].reverse().find((x) => x.action === o.name && x.place === String(state.place ?? ''))
        if (recent && clockNow().getTime() - Date.parse(recent.at) < 10 * 60_000) {
          cannot.push({ name: o.name, why: 'you just did that here. Wait or go somewhere else' })
          return false
        }
      }
      // examine is real only once: not the same place twice in an hour
      if (o.name === 'examine') {
        const trAll = ((state as unknown as { trace?: { at: string; action: string; place: string }[] }).trace ?? [])
        const lastEx = [...trAll].reverse().find((x) => x.action === 'examine')
        if (lastEx && lastEx.place === String(state.place ?? '') && clockNow().getTime() - Date.parse(lastEx.at) < 3_600_000) {
          cannot.push({ name: 'examine', why: 'you have already looked at this place in the last hour' })
          return false
        }
      }
      if (o.name === 'walk' && !freshAt(String(o.param ?? ''))) {
        cannot.push({ name: 'walk', why: `nothing real is ready at ${String(o.param ?? '')}` })
        return false
      }
      return true
    })
    /** every act the yard offers here, before a visit narrows it to one thing */
    const allCan = can
    // A still act may not run twice in a row, and may not fill the day: a block
    // of looks is what Corbin saw and asked to stop. It is dropped only while a
    // real act is still open where he stands, so a quiet corner is never a block
    // with nothing at all in it.
    const isStill = (name: string): boolean => (STILL_ACTS as Set<string>).has(name) || STILL.has(name)
    // On arrival at a place whose work is a quiet act (the open park's look or
    // ponder), that act stays so the visit is a real act there, not a pass-through.
    const arrivedForWork = justWalked && workAt(String(state.place ?? '')).length > 0
    if (!arrivedForWork && can.some((o) => !isStill(o.name))) {
      const kept = can.filter((o) => {
        const why = stillRunReason(history, o.name)
        if (why) {
          cannot.push({ name: o.name, why })
          return false
        }
        return true
      })
      if (kept.length) can = kept
    }
    // The saved rhythm advances at the real block clock, so a part closes at its
    // end hour even inside one block and the next part starts at its own time.
    if (state.plan?.rhythm) {
      tickClock(state, clockNow())
      if (ensureWorkflow(state, clockNow())) {
        plan.parts = state.plan.parts ?? plan.parts
        plan.part = state.plan.part ?? null
        plan.openTime = state.plan.openTime
        plan.goal = state.plan.goal || plan.goal
      }
    }
    // Inside an open part, act choice comes from that part's own act family.
    // A making part picks make acts first; a reading part picks read or examine.
    // Walking and standing are fillers between real acts, never the whole block.
    const partFamRaw = openPartFamilyFor(state, Number(state.hour) || 12)
    // A person's tidy job is a direct request and stays the work of the block.
    const partFam = readTidy(state)?.job?.active ? null : partFamRaw
    const famSet = new Set(partFam?.acts ?? [])
    const famAct = (o: Offer): boolean => famSet.has(String(o.name))
    const destHasFam = (dest: string): boolean => realOffersAt(dest).some((o) => famAct(o))
    const famWalk = (o: Offer): boolean => o.name === 'walk' && destHasFam(String(o.param ?? ''))
    if (partFam) {
      const famCan = can.filter((o) => famAct(o) || o.name === 'obey' || famWalk(o) || o.name === 'request')
      if (famCan.length) {
        // A rhythm part skips blocked acts to the next act in its own closed list.
        if (partFam.rhythm) {
          const order = partFam.acts
          can = famCan
            .map((o, i) => ({ o, i }))
            .sort((a, b) => {
              const ai = order.indexOf(String(a.o.name))
              const bi = order.indexOf(String(b.o.name))
              return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a.i - b.i
            })
            .map((x) => x.o)
        } else can = famCan
      } else {
        // No family act is left here (for example after a blocked lookup): go to
        // the next place that still has a remaining act of this part's family.
        const dest = YARD_PLACES.map((p) => p.key).find((d) => d !== String(state.place ?? '') && destHasFam(d))
        if (dest) {
          const w =
            offered.can.find((o) => o.name === 'walk' && o.param === dest) ??
            ({ name: 'walk', label: `walk to ${dest}`, line: `walk to ${dest}`, secs: 20, needsParam: false, param: dest } as Offer)
          can = [w]
        }
      }
    } else if (state.plan?.rhythm) {
      // Free time: when making need is high and paint is clear, the easel comes
      // first. At the studio that is the painting; elsewhere he walks there.
      if (freeTimePaintDue(state, clockNow())) {
        const paintNow = can.find((o) => o.name === 'paint')
        const walkStudio = can.find((o) => o.name === 'walk' && o.param === 'studio')
        const requestOff = can.filter((o) => o.name === 'request')
        if (paintNow) can = [...requestOff, paintNow]
        else if (walkStudio) can = [...requestOff, walkStudio]
      }
      if (can.length !== 1 || can[0].name !== 'paint') {
        // Free time: always-open acts that fit the current part, never a made-up next step.
        const free = freeTimeActs(state, Number(state.hour) || 12)
        const freeCan = can.filter((o) => free.includes(String(o.name)) || o.name === 'obey' || o.name === 'request')
        if (freeCan.length) can = freeCan
      }
    }
    // A visit to a work place ends in the work there: the easel in a painting,
    // the desk in a note, the board in a line, the pots in a real check. He does
    // not walk to the easel and then sit down.
    const carriedHere =
      intention &&
      (!intention.place || intention.place === String(state.place ?? '')) &&
      resolvedIntentionAction(intention) !== 'walk' &&
      resolvedIntentionAction(intention) !== 'lookup'
    if (justWalked && !carriedHere) {
      const mustDo = [...new Set([...placeJobNames(state.place), ...workAt(state.place)])]
      if (mustDo.length) {
        const job = can.filter((o) => mustDo.includes(o.name) || TIDY_ACTION_SET.has(String(o.name)))
        const requestOff = can.filter((o) => o.name === 'request' && !job.includes(o))
        const possible = [...job, ...requestOff]
        if (possible.length) can = possible
        else goalWhyNot = `there was nothing to do at ${state.place} when he got there`
      }
    }
    // When a need is above its threshold, the next act is a real change act at
    // the place where that act works. Walking, looking, standing, sitting and
    // pondering never fill that step while real work is ready here.
    const changeHere = highMaking ? allCan.filter((o) => o.name === 'request' || (isRealChangeAct(String(o.name)) && localReady(o))) : []
    if (changeHere.length) {
      can = changeHere
      const pressure =
        Number(state.needs?.making ?? 0) >= 0.6
          ? 'the making need is high'
          : (() => {
              const p = pacingToday(state)
              return `the day has been mostly pacing (${p.quiet}/${p.rows} quiet, share ${p.share.toFixed(2)}, ${p.realChange} real change)`
            })()
      eventOnce(state, 'intention', `${pressure}, so the act is real work here: ${can.map((o) => o.name).join(', ')}`)
    }
    // The forced walk is an offered act too, not only a fallback after a refusal.
    // Put the same walk the pacing push will take into the prompt act list, with
    // the place name and params the validator expects.
    const forcedWalk = highMaking && !justWalked ? bestWalkOffer() : null
    if (forcedWalk && !can.some((o) => o.name === 'walk' && (!o.param || o.param === forcedWalk.param))) {
      can = [...can, forcedWalk]
    }
    // A rest where he stands is the honest fallback, used once in a block and
    // only when no real act anywhere is ready. It is never repeated in a row.
    const restHereOffer = (): Offer | null => {
      if (restedThisBlock) return null
      const quiet = can.find(
        (o) =>
          FILLER_ACTIONS.has(o.name) &&
          !o.needsParam &&
          !doneNames.has(o.name) &&
          o.name !== lastTraceName,
      )
      if (quiet) return quiet
      if (doneNames.has('stand') || lastTraceName === 'stand') return null
      return {
        name: 'stand',
        label: 'rest quietly where he is',
        line: 'rest quietly where you are',
        secs: 40,
        needsParam: false,
      } as unknown as Offer
    }
    if (!can.length) {
      const fb = bestWalkOffer() ?? restHereOffer()
      if (!fb) {
        stopped = 'nowhere'
        why = 'every real act on the map is in cool-down'
        event(state, 'decide', why)
        break
      }
      can = [fb]
    }
    // the active tidy job comes first among the ordinary acts: one real tidy
    // act in this block, with the yard's own words and no model call
    const tidyGo = can.find((o) => TIDY_ACTION_SET.has(String(o.name)))

    // The world decides first whether this block is worth a model at all. A
    // plain move — a walk, a sit, a look, a lap — is not: the offers already say
    // what the yard will do, and the words come from them. That is the whole of
    // the rule: one call for a block, none for a block that is only a move.
    // The yard never picks the ask. A question needs the model's words, so an
    // ask chosen without a call is a block spent on nothing: it failed eight
    // times in one second before this line existed.
    // The yard never picks the ask, and never picks an act that needs a word it
    // does not have: that is how "follow something you noticed" failed at an
    // empty yard, and why the ask ran with no question in it.
    // A lap is a long walk of the whole yard, so the yard leaves it to a real
    // choice, not to its own turn-taking.
    // A walk is runnable without a model: the offer carries the place. Every
    // other worded act is not, and a fallback that picked one wrote a failed act
    // with no words in it ("there is nothing called \"that\" to follow").
    // Work the yard can do whole on its own is on its list: a walk, and a painting
    // when he is behind on making things. Everything else needs his words.
    // The yard can do a few real things whole, with no words it does not have: a
    // walk, a painting (the subject is a real thing and the title is its name), a
    // watering of the real pot, and a check of it. Every other worded act waits
    // for his own words, so the yard never puts a word in his mouth.
    const yardReady = (o: Offer): boolean => localReady(o, state)
    /** A real act ready right here: paint, write, page, line, examine, ponder, tend, read, look up, and the rest. */
    const realHereOffer = (): Offer | undefined => {
      const list = can.filter(
        (o) =>
          isRealName(o.name) &&
          o.name !== 'walk' &&
          o.name !== 'lap' &&
          o.name !== 'ask' &&
          o.name !== 'obey' &&
          o.name !== 'follow' &&
          !doneNames.has(o.name) &&
          o.name !== lastTraceName &&
          yardReady(o),
      )
      return list[0]
    }
    // On arrival after a walk the next act is at this place: a real act if
    // one can run here, else an honest rest once. Never another walk.
    const arrivalOffer = (): Offer | undefined => realHereOffer() ?? restHereOffer() ?? undefined
    /** The real act that continues a carried intention, or null when it cannot now. */
    const carriedChoice = (intent: Intention | null): Chosen | null => {
      if (!intent) return null
      const act = resolvedIntentionAction(intent)
      if (!act || act === 'walk' || act === 'ask') return null
      const here = String(state.place ?? '')
      const fixedPlace = ['paint', 'examine', 'write', 'page', 'pin', 'readboard', 'hangfeeder', 'hangswing'].includes(act)
      const dest = (fixedPlace ? canonicalPlace(placeFor(act)) : '') || intent.place || (act === 'lookup' ? 'netcafe' : '')
      if (dest && here !== dest) {
        const wp = YARD_PLACES.find((p) => p.key === dest)
        if (!wp) return null
        const walkOffer =
          offered.can.find((o) => o.name === 'walk' && o.param === dest) ??
          ({ name: 'walk', label: `walk to ${wp.name}`, line: `walk to ${wp.name}`, secs: 20, needsParam: false, param: dest } as Offer)
        const chosen = localChosen(walkOffer, state, soul, clockNow())
        chosen.because = `I am still with what I chose: ${intent.title}`
        return chosen
      }
      const offer = offered.can.find((o) => o.name === act)
      if (!offer) return null
      if (act === 'wonder' && !freshWonderChoice(state, soul, state.place as SpotKey, clockNow())) return null
      if (offer.needsParam && !['think'].includes(act) && !localReady(offer)) return null
      const base = localChosen(offer, state, soul, clockNow())
      const params = { ...(base.params ?? {}) } as Record<string, string>
      if (act === 'look' && !params.at) {
        const hereThings = factsOf({ state, soul: soul ?? defaultSoul() }).things
        const target = hereThings.find((t) => t.name === (intent.target || '')) ?? hereThings[0]
        if (!target) return null
        params.at = target.name
      }
      if (act === 'think' && !params.question) params.question = intent.target || intent.title
      if (act === 'wonder' && !params.what) params.what = intent.target || intent.title
      if (act === 'lookup' && !params.query) {
        if (!intent.target) return null
        params.query = intent.target
        if (/\?$|\b(how|what|why|when|where|does|do|is|are|can)\b/i.test(intent.target)) params.question = intent.target
      }
      return {
        ...base,
        params,
        because: `I am still with what I chose: ${intent.title}`,
      }
    }
    const yardList = can.filter((o) => o.name !== 'ask' && o.name !== 'lap' && yardReady(o))
    const noAsk = can.filter((o) => o.name !== 'ask' && !o.needsParam)
    // If the only thing the yard can offer is the ask, the block takes the plain
    // walk at its close instead. The ask needs the model's words, and a block with
    // no call must never spend itself on a question it cannot write.
    // A visit to a work place narrows the offers to the work there, and none of
    // that work can be said without a word. The yard's pool then falls back to
    // every place he can walk to, so the block is never a block of nothing.
    let localPool = yardList.length ? yardList : noAsk.length ? noAsk : allCan.filter((o) => o.name === 'walk')
    if (!localPool.length) {
      // Only a real act or a purposeful walk can fill a quiet corner. A rest
      // comes later, once per block, and never as a repeated stand.
      const realHere = realHereOffer()
      const go = justWalked ? null : bestWalkOffer()
      localPool = realHere ? [realHere] : go ? [go] : []
    }
    // A loud making want narrows what the yard does on its own to real work, here
    // or one walk away. Corbin saw the other half: a want that could only lead to
    // a stare. It narrows the yard's own pool, never the list the model reads, so
    // a worded act is not taken away from him before he can choose it.
    let workPool = narrowedToWork(localPool, state.needs?.making ?? 0)
    if (workPool !== localPool) eventOnce(state, 'intention', `the making want is loud, so he goes to work: ${workPool.map((o) => o.name).join(', ')}`)
    // Travel is not work. No walk comes straight after a walk, and two walks in
    // the last five acts take walking off the yard's list: he does the thing in
    // front of him instead. Corbin saw 58 of his acts in twenty minutes be walks.
    const lastAct = history[history.length - 1]
    const walkedLately = history.slice(-5).filter((a) => a.action === 'walk').length
    if (walkedLately >= 1) {
      const still = workPool.filter((o) => o.name !== 'walk' || lastAct?.action !== 'walk')
      if (still.length) workPool = still
    }
    if (walkedLately >= 2) {
      const noWalk = workPool.filter((o) => o.name !== 'walk')
      if (noWalk.length) workPool = noWalk
    }
    // One act may not be more than three tenths of a block, and no thing is the
    // target of two acts running. The yard's pool is what is left after both
    // rules, so a pot is not watered twice and a row is not checked to death.
    const sofarAll = (plan.acts ?? []).map((a) => String(a.do ?? ''))
    // Count by the act's first word as well as by its goal: the plan's text is
    // "walk to the house" and goalAction does not read a walk from it, so the
    // three-tenths rule never saw a walk and four walks filled a block.
    const firstWord = (d: string): string => String(d).trim().toLowerCase().split(/\s+/)[0]
    const countOfName = (name: string): number =>
      sofarAll.filter((d) => firstWord(d) === name || (goalAction(d) ?? '') === name).length
    const share = workPool.filter((o) => !sofarAll.length || countOfName(o.name) / Math.max(1, sofarAll.length) < 0.3)
    if (share.length) workPool = share
    const lastKey = lastAct ? `${lastAct.action}:${(lastAct.key.split(':')[1] ?? '').toLowerCase()}` : ''
    if (lastKey) {
      const notSame = workPool.filter((o) => `${o.name}:${String(o.param ?? '').toLowerCase()}` !== lastKey)
      if (notSame.length) workPool = notSame
    }
    // A real change in the world comes before anything else the yard can do on
    // its own. The offers for a pick, a seed and a can exist only when that act
    // would really change something, so this list is never a no-op: a ripe pot is
    // picked, a bare row takes a seed, a dry row takes a can. Corbin saw a ripe
    // pot checked five times while the yard walked to the desk and back.
    // Read from the whole yard list, not from the narrowed one: a loud making want
    // dropped the road to the ripe pot (the pot stands at the seat, not at a work
    // place), and he walked to the house and the desk instead, three blocks running.
    const worldFirst = localPool.filter((o) => o.name === 'pick' || o.name === 'plant' || o.name === 'water')
    // and when the ripe pot, the dry row or the unfinished stone is across the
    // yard, the walk to it is the one the yard takes, so the loop really closes
    const needWalk = workPool.filter(
      (o) =>
        o.name === 'walk' &&
        /ripe|is dry|needs a can|thirsty|next cut is waiting/.test(String(o.line ?? '')),
    )
    // The smallest real acts that change the world. A walk is never the filler:
    // when the narrowed pool comes back empty he paints, works the stone, or
    // seeds a row, and he never crosses the yard to fill a block.
    const realSmall = workPool.filter(
      (o) => o.name === 'paint' || o.name === 'sculpt' || o.name === 'plant' || o.name === 'water' || o.name === 'pick',
    )
    const noWalk = (list: typeof localPool): typeof localPool => list.filter((o) => o.name !== 'walk')
    const stillPool = noWalk(workPool)
    const stillLocal = noWalk(localPool)
    // a worded act is never chosen by the yard on its own: it would run with no
    // words and be refused, and that refusal was one of the walks' causes
    const stillCan = noWalk(can).filter((o) => !o.needsParam)
    let pool = worldFirst.length
      ? worldFirst
      : realSmall.length
        ? realSmall
        : needWalk.length
          ? needWalk
          : stillPool.length
            ? stillPool
            : stillLocal.length
              ? stillLocal
              : stillCan.length
                ? stillCan
                : localPool
    // The three-tenths rule on the final pool, walks and still acts together:
    // when the walk share is over it, a still act in front of him wins, and the
    // yard stops crossing itself. Four walks in five acts came from the fallback
    // below this line, which put the walks straight back.
    // Counted over his real last acts, not over the block's own plan: the plan is
    // written act by act and a fresh block starts with none, so the cap never saw
    // the walks of the block before it. Two walks in the last five acts is enough:
    // one walk can never follow another, and the still act in front of him wins.
    // The caps read the block's own acts as well as the blocks before it. The
    // history is read once at the top of the block, so a block of four walks was
    // invisible to every cap and the ring house, desk, easel, board ran on.
    const blockActs = (plan.acts ?? []).map((a) => firstWord(String(a.do ?? '')))
    const recentActs = [...history.map((a) => a.action), ...blockActs].slice(-10)
    const lastBlockDo = String((plan.acts ?? []).slice(-1)[0]?.do ?? '')
    // Never the same place twice in a row.
    const lastWalk = [...history].reverse().find((a) => a.action === 'walk')
    const lastPlace = lastWalk ? String(lastWalk.key.split(':')[1] ?? '').toLowerCase() : ''
    const blockWalkPlace = /^walk to the (.+)$/i.exec(lastBlockDo)?.[1]?.toLowerCase() ?? ''
    if (lastPlace || blockWalkPlace) {
      const other = pool.filter((o) => {
        if (o.name !== 'walk') return true
        const key = String(o.param ?? '').toLowerCase()
        if (lastPlace && key === lastPlace) return false
        if (blockWalkPlace && (blockWalkPlace.includes(key) || key.includes(blockWalkPlace))) return false
        return true
      })
      if (other.length) pool = other
    }
    // No walk straight after a walk, and one act at most a fifth of his last ten.
    if (recentActs[recentActs.length - 1] === 'walk') {
      const notWalk = noWalk(pool)
      if (notWalk.length) pool = notWalk
    }
    if (recentActs.length >= 5) {
      const shareOf = (name: string): number => recentActs.filter((a) => a === name).length / recentActs.length
      const under = pool.filter((o) => shareOf(o.name) < 0.2)
      if (under.length) pool = under
    }
    // A walk is travel, never filler. When a real act or a still act stands in
    // the pool, the walk waits: Corbin's rule is under 35 % walks, and the pool
    // of places is always larger than the pool of acts, so without this line
    // the pick leaned to the road.
    const quietPool = noWalk(pool)
    // the real jobs: the place rules in rhythm.ts, plus the new acts there
    // ONE RULE FOR A JOB: any no-word offer that is not a walk, a lap, an ask
    // or a still act. sky, ponder, wonder, stand, look and roost are stills;
    // examine and sit do real work here and count. No list of act names.
    const NOT_JOBS = new Set<string>([
      ...[...STILL_ACTS].filter((n) => n !== 'examine' && n !== 'sit').map(String),
      'walk', 'lap', 'ask',
    ])
    void REAL_WORK
    const isJobName = (n: string): boolean => !NOT_JOBS.has(n)
    const spotHere = state.spot ?? { x: 0, z: 0 }
    const distTo = (key: string): number => {
      const sp = SPOTS.find((q: { key: string }) => q.key === key)
      return sp ? Math.hypot(sp.x - spotHere.x, sp.z - spotHere.z) : 1e9
    }
    // the nearest place where a real job waits, from the place rules alone
    // nearest place with a job; a place with more jobs wins when it is close
    const jobsAt = (key: string): string[] => workAt(key).filter(isJobName)
    // the studio pulls when he has not painted for a while, or a wish waits:
    // scored, not forced. It is still one place among the others.
    const lastPaint = [...(state.decisions ?? [])].reverse().find((x) => x.action === 'paint' && x.ok !== false)
    const noPaintLong = !lastPaint || clockNow().getTime() - Date.parse(lastPaint.at) > 45 * 60_000
    const hasWish = Boolean((state as unknown as { wish?: unknown; wants?: unknown[]; ask?: unknown }).wish || (state as unknown as { wants?: unknown[] }).wants?.length || (state as unknown as { ask?: unknown }).ask)
    const studioPull = noPaintLong || hasWish ? 14 : 0
    // Every real place of work keeps its own last time from his record. The
    // stalest place pulls hardest, so a morning spreads across the studio, the
    // journaling place, the garden, the porch, the lake and the open park.
    const doneActs = (state.decisions ?? []).filter((d) => d.ok !== false && d.action && d.action !== 'walk')
    const actPlace = (d: DecisionRecord): string => String(d.changes?.place ?? '')
    const latest = (test: (d: DecisionRecord) => boolean): number => {
      for (let i = doneActs.length - 1; i >= 0; i--) if (test(doneActs[i])) return Date.parse(doneActs[i].at) || 0
      return 0
    }
    const lastTarget: Record<string, number> = {
      studio: latest((d) => d.action === 'paint'),
      journal: latest((d) => d.action === 'write'),
      garden: latest((d) => ['weed', 'rake', 'plant', 'water', 'pick', 'stack'].includes(d.action) && actPlace(d) === 'garden'),
      house: latest((d) => d.action === 'porch' && actPlace(d) === 'house'),
      lake: latest((d) => d.action === 'lakeside' && ['pond', 'reeds', 'seat'].includes(actPlace(d))),
      park: latest((d) => actPlace(d) === 'park'),
      greenhouse: latest((d) => LANDMARK_JOB_NAMES.has(d.action) && actPlace(d) === 'greenhouse'),
      workbench: latest((d) => LANDMARK_JOB_NAMES.has(d.action) && actPlace(d) === 'workbench'),
      footbridge: latest((d) => LANDMARK_JOB_NAMES.has(d.action) && actPlace(d) === 'footbridge'),
      parkboard: latest((d) => LANDMARK_JOB_NAMES.has(d.action) && actPlace(d) === 'parkboard'),
      jetty: latest((d) => LANDMARK_JOB_NAMES.has(d.action) && actPlace(d) === 'jetty'),
      firepit: latest((d) => LANDMARK_JOB_NAMES.has(d.action) && actPlace(d) === 'firepit'),
    }
    const targetOf = (key: string): string =>
      key === 'studio'
        ? 'studio'
        : key === 'journal'
          ? 'journal'
          : key === 'garden'
            ? 'garden'
            : key === 'house'
              ? 'house'
              : key === 'pond' || key === 'reeds' || key === 'seat'
                ? 'lake'
                : key === 'park'
                  ? 'park'
                  : LANDMARK_JOB_NAMES.has(LANDMARK_JOBS_AT[key]?.[0]?.name ?? '') || KEEPSAKE_JOB_NAMES.has(KEEPSAKE_JOBS_AT[key]?.[0]?.name ?? '')
                    ? key
                    : ''
    const stalePull = (key: string): number => {
      const t = targetOf(key)
      if (!t) return 0
      const at = lastTarget[t]
      if (!at) return 40
      return Math.min(40, ((clockNow().getTime() - at) / 60_000) * 1.5)
    }
    const walkScore = (key: string): number => distTo(key) - 8 * jobsAt(key).length - (key === 'studio' ? studioPull : 0) - stalePull(key) * 6
    const walkTrace = ((state as unknown as { trace?: { at: string; action: string; place: string; refused?: boolean }[] }).trace ?? [])
    void walkTrace
    void walkScore
    const jobWalk = !justWalked ? bestWalkOffer() : null
    const theJobWalk: Offer[] = jobWalk && blockLast !== 'walk' ? [jobWalk] : []
    // the real jobs offered here, whatever the chain's filters kept: a place
    // must be able to give a run of its jobs, not one act and a road
    // only acts the chain list carries here: offered.can may hold an act the
    // yard cannot really start from this place (pickup with nothing in reach)
    // and the garden's no-param duplicate of a row watering has no row named,
    // so it is left to the model's row offer.
    const chainNames = new Set([...can, ...allCan].map((o) => o.name))
    void chainNames
    // the block fits its time: prefer an act whose length fits the seconds
    // left; when none fits, take the shortest, so the block closes on time
    const fits = (o: Offer): boolean => Number(o.secs ?? 25) <= remaining
    const fitFirst = (list: Offer[]): Offer[] => {
      const ok = list.filter(fits)
      if (ok.length) return ok
      const sorted = [...list].sort((a, b) => Number(a.secs ?? 25) - Number(b.secs ?? 25))
      return sorted.slice(0, 1)
    }
    const realHereNow = realHereOffer()
    const freshJobs = realHereNow ? fitFirst([realHereNow]) : []
    // what each place is for: the real work comes first in the pool there
    const WORK_FIRST: Record<string, string[]> = {
      studio: ['paint'],
      journal: ['write'],
      garden: ['weed', 'rake', 'plant', 'water', 'pick'],
      house: ['porch'],
      seat: ['lakeside'],
      pond: ['lakeside'],
      reeds: ['weave', 'lakeside'],
      park: ['look', 'ponder', 'wonder', 'sky'],
      greenhouse: ['sowtray', 'mist', 'pickgreens'],
      workbench: ['carve', 'planeboard', 'sawboard', 'tightenvice'],
      footbridge: ['crossbridge', 'sweepbridge', 'mendbridge'],
      parkboard: ['pinmark', 'readnotice', 'postnotice', 'sortnotice'],
      jetty: ['floatboat', 'skipstone', 'bailjetty', 'coilrope', 'mendplank'],
      firepit: ['tendfire', 'gatherkindling', 'sweepash', 'layfire'],
      sandbox: ['digsand', 'pilesand', 'bucket', 'pushbarrow', 'smoothsand'],
      stones: ['cairn'],
      board: ['pinmark', 'pin', 'readboard'],
      tree: ['hangswing', 'hangfeeder'],
      pondtree: ['touchwater'],
      path: ['sweepflags'],
    }
    const firstHere = WORK_FIRST[String(state.place ?? '')] ?? []
    const firstRank = (o: Offer): number => {
      const i = firstHere.indexOf(o.name)
      return i < 0 ? 99 : i
    }
    if (freshJobs.length) pool = freshJobs
    else if (theJobWalk.length) pool = fitFirst(theJobWalk)
    else {
      // No real act here and no real act elsewhere: rest once, or stop the block.
      const go = justWalked ? null : bestWalkOffer()
      if (go) {
        if (!can.some((o) => o.name === 'walk' && o.param === go.param)) can = [...can, go]
        pool = [go]
      } else {
        const rest = justWalked ? null : restHereOffer()
        pool = rest ? [rest] : []
      }
    }
    if (firstHere.length) {
      const first = pool.filter((o) => firstRank(o) < 99)
      if (first.length) pool = [...first].sort((a, b) => firstRank(a) - firstRank(b))
    }
    if (partFam) {
      const famPool = pool.filter((o) => famAct(o) || famWalk(o) || o.name === 'obey')
      if (famPool.length) pool = famPool
      else {
        const walkToFam = can.find((o) => famWalk(o))
        if (walkToFam) pool = [walkToFam]
      }
    }
    void quietPool
    const local = pool.length ? chooseLocal(state, soul, pool) : null
    // The block is a real choice whatever the yard would have picked first:
    // he chooses from every offered act, including walks, rest and thinking.
    // Once Corbin has answered one of his requests, the next eligible request
    // must not be buried beside thirty walks when it comes round again.
    const answeredBefore = (state.hisRequests ?? []).some((r) => r.status === 'answered')
    const requestNow = answeredBefore ? can.find((o) => o.name === 'request') : undefined
    if (requestNow) can = [requestNow]
    const observation = observeOf({ view, can, cannot, now: clockNow(), blockLeft: remaining, last, recalled: recalledBlock.items })
    // a true notice of one of his own real things is kept once for the day
    {
      const shown = noticeOf(state, clockNow())
      if (shown?.about === 'own-thing') recordOwnThingNotice(state, clockNow())
    }
    const ifNull = previousNote ? `\n\nThe block before this one ended like this: ${previousNote}` : ''
    // Every act the yard offers here is on his list, walks, rest and thinking
    // included. Word-less acts are his too, not only the ones that need a word.
    const shownCan = can.filter((o) => o.name !== 'lap')
    const system = decisionSystem(view, shownCan)
    // a line the last one already said is not written again
    eventOnce(state, 'observe', headOf(observation.text))
    eventOnce(state, 'recall', memoryOf(observation.recall))

    args.log(`observe: ${observation.text.split('\n').slice(0, 3).join(' / ').slice(0, 300)}`)

    // Piece 91: when the hour plan is already stored, a small act here needs no
    // model call at all. The world chooses from the small acts it already offers.
    const hourPlanKnown = planWasStored && Boolean(currentPlanPartWhat(state.plan))
    const smallLocal = !hourPlanKnown
      ? []
      : (() => {
          // localReady checks the real words/destination for a walk or look; small
          // acts never need the model just to pick a known place or the hour plan.
          const ok = (o: Offer): boolean => SMALL_LOCAL_ACTS.has(String(o.name)) && localReady(o)
          const inPool = pool.filter(ok)
          if (inPool.length) return inPool
          return localPool.filter(ok)
        })()
    // A line from the person is not a suggestion. When one is waiting, the act of
    // this decision IS that line: one cheap call reads what he really asked for,
    // and the ask never runs while a line waits. His own pick never replaces it.
    const waiting = newestWork(state)

    let chosenNow: Chosen | null = null
    let askOverride = false
    // His one stored ask is answered for real: walk to the computer, then look
    // up its exact stored words. No invented ask can take this place.
    const askNow = openHisAsks(state).find((a) => askMayRetry(a, clockNow()) && !isActBlocked(state, 'lookup', 'netcafe'))
    const askPartNow = askNow ? openAskForPart(state, currentPlanPartLine()) : null
    // A block with real time left and no goal does not stand about: he gives
    // himself a small goal from his LIKE shelf, or tries a real thing he has not
    // done lately. This is the rule that keeps a day full. It picks from what the
    // yard really offers, and it never asks a model.
    const sofar = (plan.acts ?? []).map((a) => goalAction(String(a.do ?? '')) ?? '')
    if (!waiting && remaining >= 40) {
      const owed = owesMaking(state, covered, blockSecs)
      if (owed || (!goalNow && sofar.length >= 2 && !blockIsFull(sofar))) {
        const actsNow = can.filter((o) => !o.needsParam || o.name === 'walk').map((o) => o.name)
        const wanted = goalNow ? null : nextSmallGoal(soul, actsNow, sofar.slice(-4))
        if (wanted && wanted.action !== goalNow) {
          goalNow = wanted.action
          goalText = wanted.title
          if (plan) plan.sideIntention = wanted.title
          event(state, 'intention', `the block has ${Math.round(remaining)} seconds left and no goal, so he takes up "${wanted.title}"`)
          args.log(`small goal: ${wanted.title}`)
        }
      }
    }
    // The block was set for its goal, so the goal is the first thing it does: the
    // act itself when he already stands where it happens, a walk there when he
    // does not. The yard's own words are used, so no model call is spent on it.
    const carriedNow: Chosen | null =
      !waiting && (plan.decided === 0 || (justWalked && intention && (!intention.place || intention.place === String(state.place ?? ''))))
        ? carriedChoice(intention)
        : null
    let carriedAct = false
    const goalOffer = goalNow ? can.find((o) => o.name === goalNow) : undefined
    const goalPlace = goalNow ? intention?.place || placeFor(goalNow) : ''
    const goalWalk = !goalOffer && goalPlace ? can.find((o) => o.name === 'walk' && o.param === goalPlace) : undefined
    if (waiting) {
      // The line is taken HERE, once, before the act starts: the same line can
      // never start a second act, an older line waiting beside it is answered in
      // one plain line of the chat, and his reply is in the chat at once, so the
      // person sees a result in seconds even when the act takes a little longer.
      const took = takeLines(state, clockNow().toISOString())
      if (took.chat.length) {
        state.chat = [...(state.chat ?? []), ...took.chat].slice(-80)
        args.log(`took the person's line: ${took.chat[took.chat.length - 1].text.slice(0, 80)}`)
      }
      // A line already read by the answer call carries its own reading, so it is
      // used as it is: the same words are never sent to a model twice. A line
      // that came in with no reading is read once, here.
      //
      // No model call reads a person's line. Corbin's eighth item: a line is read
      // from its own words, its kind is decided first (command, question, talk
      // or mixed), and the answer is built from his real state. That takes the
      // 20-second reading call out of the path of every short line.
      const stored = waiting.intent ? fixIntent(waiting.text, parseIntent(waiting.intent), state) : null
      const intent = stored ?? fixIntent(waiting.text, localIntent(waiting.text, state), state) ?? localIntent(waiting.text, state)
      const seen = observeOf({ view, can, cannot, now, blockLeft: remaining, last, recalled: recalledBlock.items })
      eventOnce(state, 'observe', headOf(seen.text))
      chosenNow = {
        consider: '',
        notice: '',
        interest: '',
        action: 'obey',
        params: intent ? { intent: JSON.stringify(intent), say: intent.reply ?? '' } : {},
        doing: intent?.doing || 'doing what he asked',
        because: 'the person asked for it',
        say: intent?.reply ?? '',
        think: intent?.thought ?? '',
        next: '',
        intention: 'keep',
        task: null,
        pace: null,
      }
      event(state, 'decide', `obey: the person's line is the act (${intent?.act ?? 'the words themselves'})`)
      args.log(`the person's line: "${waiting.text.slice(0, 60)}" -> ${intent?.act ?? 'the words themselves'}`)
    } else if (tidyGo) {
      // the tidy job the person started is a real want: it takes the next real
      // tidy act here, worded by the yard, with no model call
      chosenNow = localChosen(tidyGo, state, soul, clockNow())
      event(state, 'decide', `${chosenNow.action}: the yard is being cleaned, no model call`)
      args.log(`the tidy job: ${chosenNow.action}`)
    } else if (askPartNow && state.place === 'netcafe' && !lookupCapReached(state, clockNow())) {
      chosenNow = {
        consider: '',
        notice: '',
        interest: '',
        action: 'lookup',
        params: { query: askPartNow.text, question: askPartNow.text },
        doing: 'looking up an answer to my question',
        because: 'I want to find an answer to my question at the computer',
        say: '',
        think: '',
        next: '',
        intention: 'keep',
        task: null,
        pace: null,
      }
      askOverride = true
      event(state, 'decide', 'lookup: looking for an answer to my question')
      args.log(`answering stored ask ${askPartNow.id}`)
    } else if (askPartNow && state.place !== 'netcafe') {
      chosenNow = {
        consider: '',
        notice: '',
        interest: '',
        action: 'walk',
        params: { to: 'netcafe' },
        doing: 'walking to the computer to look for an answer to my question',
        because: 'I want to go to the computer to find an answer to my question',
        say: '',
        think: '',
        next: '',
        intention: 'keep',
        task: null,
        pace: null,
      }
      askOverride = true
      event(state, 'decide', 'walk: going to the computer for an answer to my question')
      args.log(`walk to netcafe for stored ask ${askPartNow.id}`)
    } else if (carriedNow && intention) {
      chosenNow = carriedNow
      carriedAct = true
      event(state, 'decide', `intention continues: "${intention.title}" -> ${carriedNow.action}`)
      args.log(`intention continues: "${intention.title}" -> ${carriedNow.action} (${carriedNow.because})`)
    } else if (plan.decided === 0 && (goalOffer || (goalWalk && !justWalked))) {
      chosenNow = localChosen((goalOffer ?? goalWalk) as Offer, state, soul, clockNow())
      event(state, 'decide', `${chosenNow.action}: the block is for "${goalText}", so this comes first`)
      args.log(`the first act is the block's goal: ${chosenNow.action}`)
    } else if (justWalked) {
      const arrive = arrivalOffer()
      if (arrive) {
        chosenNow = localChosen(arrive, state, soul, clockNow())
        event(state, 'decide', `arrival: ${chosenNow.action} at ${String(state.place ?? '')}`)
        args.log(`arrival act after the walk: ${chosenNow.action}`)
      }
    } else if (decisions === 0 && needWalk.length && !worldFirst.length && blockLast !== 'walk' && !justWalked) {
      // A real need in the world is not left to a model call. When the ripe pot
      // or the bare row is across the yard, the yard takes that road with its own
      // words, so the loop of seed, water and pick really closes.
      chosenNow = localChosen(needWalk[0] as Offer, state, soul, clockNow())
      event(state, 'decide', `${chosenNow.action}: the world needs it, no model call`)
      args.log(`the road to a real change: ${chosenNow.action}`)
    } else if (hourPlanKnown && !waiting && smallLocal.length) {
      // Piece 91: the hour plan is known and a small act is offered here. No
      // model call is spent on a walk, a look, a sit, a move or simple work.
      chosenNow = localChosen(chooseLocal(state, soul, smallLocal), state, soul, clockNow())
      event(state, 'decide', `${chosenNow.action}: the hour plan is known, no model call`)
      args.log(`the hour plan is known; the act is ${chosenNow.action} (no model call)`)
    } else if (modelCalls === 0) {
      // the one call of this block
      modelCalls += 1
      const pick = await orNull(decide({ system, observation: observation.text + ifNull, can: shownCan, cannot, view }), 90_000, args.preempt)
      if (!pick) {
        const preempted = Boolean((args.preempt as unknown as { aborted?: boolean } | undefined)?.aborted)
        if (preempted) {
          // the person wrote: the block closes here with what it really did,
          // and his line is the next act
          stopped = 'full'
          why = 'a line of the person ended the block here'
          args.log(`block closed: ${why}`)
          break
        }
        // the model gave nothing (no model, a slow call, a junk answer): the
        // block does not close. The yard picks from its own pool by the same
        // rule, and the loop carries on while real things are left.
        const own = noWalk(pool).length ? noWalk(pool) : pool.length ? pool : noWalk(localPool).length ? noWalk(localPool) : localPool
        if (!own.length) {
          stopped = 'full'
          why = 'the model gave nothing and the yard has nothing left'
          args.log(`block closed: ${why}`)
          break
        }
        chosenNow = localChosen(chooseLocal(state, soul, own), state, soul, clockNow())
        event(state, 'decide', 'I had no answer in mind, so I did what the yard offered.')
        args.log(`the model gave nothing; the act is ${chosenNow.action}`)
      } else {
      // count what was really spent: decide() re-asks once when the answer cannot
      // be used, and that second ask is a call like any other
      modelCalls += Math.max(1, pick.calls.length) - 1
      for (const call of pick.calls) {
        soul.runs.tokensIn += call.tokens?.in ?? 0
        soul.runs.tokensOut += call.tokens?.out ?? 0
        if (call.model) soul.runs.lastModel = call.model
        event(
          state,
          'model',
          `asked ${call.model ?? 'a model'} (${call.ms} ms, ${(call.tokens?.in ?? 0) + (call.tokens?.out ?? 0)} tokens)`,
          { model: call.model ?? undefined, ms: call.ms, tokens: (call.tokens?.in ?? 0) + (call.tokens?.out ?? 0) },
        )
      }
      // the real exchange, with any key taken out of it: this is what the page
      // shows when the person opens the last thing he was asked
      const lastCall: LastCall = {
        at: new Date().toISOString(),
        model: pick.calls[pick.calls.length - 1]?.model ?? null,
        ms: pick.calls.reduce((n, c) => n + c.ms, 0),
        tokens: pick.calls.reduce((n, c) => n + (c.tokens?.in ?? 0) + (c.tokens?.out ?? 0), 0),
        request: redact(`${system}\n\n---\n\n${observation.text}`),
        response: redact(pick.raw ?? '(no answer)'),
      }
      state.lastCall = lastCall
      state.calls = [...(state.calls ?? []), lastCall].slice(-KEEP_CALLS)
      chosenNow = pick.chosen
      if (chosenNow?.wrongPlace) {
        const wp = chosenNow.wrongPlace
        appendTrace(
          state,
          {
            at: clockNow().toISOString(),
            action: wp.wanted,
            place: wp.at,
            refused: true,
            why: `${wp.detail} Walking to ${wp.goTo} to do it.`,
            goTo: wp.goTo,
          },
          { side: true },
        )
        args.log(`wrong place: ${wp.detail} -> walk to ${wp.goTo}`)
      }
      if (chosenNow?.sayRepaired) {
        event(state, 'decide', `${chosenNow.action}: narration repaired from "${chosenNow.sayOriginal ?? ''}" to "${chosenNow.say}"`)
        args.log(`narration repaired: "${chosenNow.sayOriginal ?? ''}" -> "${chosenNow.say}"`)
      }

      // A request of the person's is never left waiting on a quiet model. When
      // the answer cannot be used and his request is still open, the yard does
      // it and the request is closed, with or without a line from him.
      if (!chosenNow) {
        const ask = workOf(state)[0]
        if (ask) {
          const read = readWork(ask.text)
          chosenNow = {
            consider: '',
            notice: '',
            interest: '',
            action: 'obey',
            params: {},
            doing: read ? read.what : 'doing what he asked',
            because: 'he asked for it',
            say: '',
            think: '',
            next: '',
            intention: 'keep',
            task: null,
            pace: null,
          }
          event(state, 'decide', 'I want to answer Corbin first, so I will do what he asked.')
        }
      }

      // An answer that cannot be used does not stop the block. The yard has real
      // acts that need no words, so it takes one of those and the block stays a
      // block of real things. Only when the yard has nothing runs is it a strike.
      if (!chosenNow) {
        const own = noWalk(pool).length ? noWalk(pool) : pool.length ? pool : noWalk(localPool).length ? noWalk(localPool) : localPool
        if (own.length) {
          chosenNow = localChosen(chooseLocal(state, soul, own), state, soul, clockNow())
          const plainDrop =
            pick.plain ??
            `I wanted to do something else, but I am at ${YARD_PLACES.find((p) => p.key === String(state.place ?? ''))?.name ?? String(state.place ?? 'the yard')}, so I did something else.`
          event(state, 'decide', plainDrop)
          appendTrace(
            state,
            {
              at: clockNow().toISOString(),
              action: pick.asked ?? 'nothing',
              place: String(state.place ?? ''),
              refused: true,
              why: pick.why ?? 'no reason given',
            },
            { side: true },
          )
          args.log(`the model's answer was refused (${pick.why ?? 'no reason'}); the act is ${chosenNow.action}`)
        }
      }

      if (!chosenNow) {
        const noWords = pick.calls.every((c) => !c.text)
        why = pick.why ?? 'no usable answer'
        strikes += 1
        const plainDrop =
          pick.plain ??
          `I had no clear action in mind, but I am at ${YARD_PLACES.find((p) => p.key === String(state.place ?? ''))?.name ?? String(state.place ?? 'the yard')}, so I did something else.`
        // a failed decision is remembered as a failure, so the next observation
        // carries it and he does not try the same unusable thing again
        storeDecision(state, {
          at: clockNow().toISOString(),
          consider: '',
          notice: '',
          interest: '',
          action: 'nothing',
          params: {},
          because: '',
          say: '',
          think: '',
          next: '',
          ok: false,
          result: why.slice(0, 160),
          ...withPlanFields('follow', '', currentPlanPartLine()),
          secs: 0,
          model: state.lastCall?.model ?? null,
        })
        event(state, 'error', plainDrop)
        appendTrace(
          state,
          {
            at: clockNow().toISOString(),
            action: pick.asked ?? 'nothing',
            place: String(state.place ?? ''),
            refused: true,
            why,
          },
          { side: true },
        )
        args.log(`no decision: ${why}`)
        if (noWords || strikes >= 2) {
          stopped = noWords ? 'no-model' : 'invalid'
          break
        }
        continue
      }
      }
    } else if (decisions > 0 && blockPrev) {
      // After the first act only what continues his own choice or his own
      // state may run. Empty time is allowed; the next block decides again.
      const next = fillerOfferOf({
        state,
        soul,
        can,
        prev: blockPrev,
        now: clockNow(),
        done: [...doneNames],
        lastTraceName,
        quietUsed: fillerQuietUsed,
        workUsed: fillerWorkUsed,
      })
      if (next) {
        chosenNow = localChosen(next.offer, state, soul, clockNow())
        chosenNow.because = next.because || chosenNow.because
        if (next.quiet) fillerQuietUsed = true
        else fillerWorkUsed = true
        event(state, 'decide', `${chosenNow.action}: continues his own choice or state`)
        args.log(`filler from his own state: ${chosenNow.action} (${next.because})`)
      } else {
        // A block that has only walked, rested or looked has not done a real
        // thing yet. Give it one fresh real act here, or one purposeful walk to
        // where fresh work waits, before it closes on empty time.
        let fallbackNext: Offer | null = null
        if (!blockRealDone) {
          const recentHere = new Set(
            traceNow
              .filter(
                (x) =>
                  x &&
                  !x.refused &&
                  x.place === String(state.place ?? '') &&
                  clockNow().getTime() - Date.parse(x.at) < 10 * 60_000,
              )
              .map((x) => x.action),
          )
          const here = can.find(
            (o) =>
              isRealName(o.name) &&
              o.name !== 'walk' &&
              o.name !== 'lap' &&
              o.name !== 'ask' &&
              o.name !== 'obey' &&
              o.name !== 'follow' &&
              !doneNames.has(o.name) &&
              o.name !== lastTraceName &&
              !recentHere.has(o.name) &&
              localReady(o),
          )
          fallbackNext = here ?? (justWalked ? null : bestWalkOffer())
        }
        if (fallbackNext) {
          chosenNow = localChosen(fallbackNext, state, soul, clockNow())
          if (fallbackNext.name === 'walk' && !chosenNow.because)
            chosenNow.because = `walking to ${String(fallbackNext.param)} where something real is ready`
          event(state, 'decide', `${chosenNow.action}: a real thing to do in this block`)
          args.log(`real act before empty time: ${chosenNow.action}`)
        } else {
          stopped = 'empty'
          why = 'empty time: nothing in his state asks for another act'
          internalEvent(state, 'decide', why)
          break
        }
      }
    } else {
      // no call: the yard's own pick, said in the yard's own words
      if (local) {
        chosenNow = localChosen(local, state, soul, clockNow())
        event(state, 'decide', `${chosenNow.action}: no model call, the yard offered it`)
      }
    }
    if (highMaking && chosenNow && chosenNow.action !== 'obey' && !isRealChangeAct(chosenNow.action)) {
      const walkedTo = String((chosenNow.params as Record<string, string> | undefined)?.to ?? '')
      const walkingToWork =
        chosenNow.action === 'walk' &&
        Boolean(walkedTo) &&
        realOffersAt(walkedTo).some((o) => isRealChangeAct(o.name))
      if (!walkingToWork) {
        if (changeHere.length) {
          const forced = chooseLocal(state, soul, changeHere)
          chosenNow = localChosen(forced, state, soul, clockNow())
          event(state, 'decide', `high making need: ${chosenNow.action} is a real change act at ${String(state.place ?? '')}`)
          args.log(`high making need forced real work: ${chosenNow.action}`)
        } else if (!justWalked) {
          const go = bestWalkOffer()
          const dest = String(go?.param ?? '')
          if (go && dest && dest !== String(state.place ?? '')) {
            chosenNow = localChosen(go, state, soul, clockNow())
            eventOnce(state, 'intention', `the day has been mostly pacing, so the next step is the walk to real work at ${dest}`)
            event(state, 'decide', `mostly pacing: walk to ${dest} for real work`)
            args.log(`mostly pacing forced walk to real work: ${dest}`)
          }
        }
      }
    }
    strikes = 0

    // paint and write take their words from his own record: the last thing he
    // wondered about, in his own words. Nothing is invented.
    // The painting's subject is always his own decision from his inner life:
    // current thoughts, wonders, likes, learned things, wants, Corbin's words
    // and earlier paintings. The yard map is the last resort, never the first.
    if (chosenNow && chosenNow.action === 'paint') {
      const p = { ...(chosenNow.params ?? {}) } as Record<string, string>
      if (!p.paintSource) {
        const choice = chooseSubject(state, soul, clockNow())
        chosenNow = {
          ...chosenNow,
          params: { ...p, subject: choice.subject, title: choice.subject, paintSource: JSON.stringify(choice) },
        }
        event(state, 'decide', `paint subject: ${paintTraceLine(choice)}`)
        args.log(`paint subject: ${paintTraceLine(choice)}`)
      }
    }
    // write takes the last thing he wondered about, in his own words
    if (chosenNow && chosenNow.action === 'write') {
      const p = { ...(chosenNow.params ?? {}) } as Record<string, string>
      const wlAll = ((state as unknown as { wonders?: { text?: string; at?: string; place?: string }[] }).wonders ?? [])
      const wl = wlAll.filter((x) => typeof x?.text === 'string' && x.text)
      const wi = wl.length - 1
      const w = wi >= 0 ? (wl[wi] as { text: string; at: string; place: string }) : null
      const what = w ? String(w.text) : ''
      if (chosenNow.action === 'write' && !p.words && what) {
        chosenNow = { ...chosenNow, params: { ...p, words: what.slice(0, 120) } }
      }
    }
    // COOL-DOWN AT THE PICK: filter, pool and model all pass here. A refusal
    // writes a line in the trace, marked refused, so it is not hidden.
    type Tr = { at: string; action: string; place: string; refused?: boolean; why?: string }
    const traceOf = (): Tr[] => ((state as unknown as { trace?: Tr[] }).trace ?? [])
    const coolDown = (name: string, place: string): Tr | null => {
      if (['pots', 'water', 'check', 'obey', 'walk', 'stand', 'ponder'].includes(name)) return null
      const recent = [...traceOf()].reverse().find((x) => !x.refused && x.action === name && x.place === place)
      return recent && clockNow().getTime() - Date.parse(recent.at) < 10 * 60_000 ? recent : null
    }
    // A question pull uses the computer even inside the generic 10-minute act
    // cool-down: nextQuestion already leaves a gap after each lookup and skips
    // the same question for two days, so he does not walk to the cafe for a
    // lookup the cooldown then refuses.
    if (chosenNow && !chosenNow.pulledQuestion && coolDown(chosenNow.action, String(state.place ?? ''))) {
      const recent = coolDown(chosenNow!.action, String(state.place ?? ''))!
      const why = `cool-down: ${chosenNow.action} at ${String(state.place ?? '')} under 10 minutes (last ${recent.at.slice(11, 19)})`
      appendTrace(state, { at: clockNow().toISOString(), action: chosenNow.action, place: String(state.place ?? ''), refused: true, why }, { side: true })
      args.log(`refused: ${why}`)
      const alt = can.find((o) => o.name !== chosenNow!.action && !WORD_ACTS.has(o.name) && !coolDown(o.name, String(state.place ?? '')))
      chosenNow = alt ? localChosen(alt, state, soul, clockNow()) : null
    }
    // WONDERING LEADS TO A TRY: the next own act after a wonder is something
    // real at the wonder's own place. A wonder made this block stays open, and
    // one with no fitting try yet stays open for a lookup or a later try.
    const wonderNow = activeWonder(state, clockNow())
    if (wonderNow && chosenNow && chosenNow.action !== 'obey' && !waiting) {
      const here = String(state.place ?? '')
      const wPlace = wonderNow.place || wonderPlaceOf(wonderNow.what, here)
      const valid = YARD_PLACES.some((p) => p.key === wPlace)
      const bornNow = bornWonders.has(wonderBornKey(wonderNow))
      const storedNow = ((state as unknown as { wonders?: { id?: string; what?: string; walkedAt?: string }[] }).wonders ?? []).find(
        (w) => w && wonderBornKey(w) === wonderBornKey(wonderNow),
      )
      const madeMs = Date.parse(String(wonderNow.at ?? ''))
      const progressed =
        Boolean(storedNow?.walkedAt) ||
        (state.tries ?? []).some(
          (t) =>
            t &&
            t.place === wPlace &&
            Date.parse(String(t.at ?? '')) >= madeMs &&
            (t.action === 'walk' || isTryAct(String(t.action ?? ''))),
        )
      const allowLetGo = !bornNow && progressed
      const chosenName = String(chosenNow.action ?? '')
      const chosenTo = String(chosenNow.params?.to ?? '')
      const thisTry =
        here === wPlace &&
        isTryAct(chosenName) &&
        wonderTryFits(wonderNow, {
          action: chosenName,
          params: chosenNow.params,
          words: chosenNow.doing,
          message: chosenNow.say,
        })
      const walkThere = chosenName === 'walk' && chosenTo === wPlace
      // A try already used on this thing in the last six hours is not used again.
      const tryBlocked = (actionName: string): boolean => wonderTryBlocked(state, wonderNow.what, actionName, clockNow())
      const safeTry = (o: Offer, skip?: string): boolean =>
        isTryAct(o.name) &&
        wonderTryFits(wonderNow, { action: o.name, params: {}, label: o.label, line: o.line, words: o.param }) &&
        o.name !== skip &&
        !tryBlocked(o.name) &&
        !stallOf(state, o.name, wPlace) &&
        !WORD_ACTS.has(o.name) &&
        !o.needsParam &&
        yardReady(o)
      const fittingRaw = (o: Offer): boolean =>
        isTryAct(o.name) &&
        wonderTryFits(wonderNow, { action: o.name, params: {}, label: o.label, line: o.line, words: o.param }) &&
        !WORD_ACTS.has(o.name) &&
        !o.needsParam &&
        yardReady(o)
      const rawFitsAt = (dest: string): Offer[] =>
        offersOf({ state: { ...state, place: dest }, soul }, clockNow()).can.filter(fittingRaw)
      // The fitting-try search only counts at the wonder's own place, never at
      // the place he happened to stand when the wonder started.
      if (here === wPlace) markWonderLooked(state, wonderNow, clockNow().toISOString(), wPlace)
      if (!valid) {
        if (allowLetGo) {
          letGoWonder(state, wonderNow, clockNow().toISOString(), 'there is nowhere real to try it')
          args.log(`wonder let go: there is nowhere real to try ${wonderNow.what}`)
        }
      } else if (thisTry && tryBlocked(chosenName)) {
        const altTry = can.find((o) => safeTry(o, chosenName))
        if (altTry) {
          chosenNow = localChosen(altTry, state, soul, clockNow())
          event(state, 'decide', `wonder try: ${chosenNow.action} at ${wPlace}`)
          args.log(`wonder try: ${chosenNow.action} at ${wPlace}`)
        } else if (allowLetGo) {
          letGoWonder(state, wonderNow, clockNow().toISOString(), 'the same tries have already been used there')
          const realOffer = can.find((o) => !o.needsParam && !WORD_ACTS.has(o.name) && o.name !== chosenName)
          if (realOffer) chosenNow = localChosen(realOffer, state, soul, clockNow())
          args.log(`wonder let go: no fresh try left at ${wPlace}`)
        } else {
          const otherOffer = can.find(
            (o) => o.name !== chosenName && !o.needsParam && !WORD_ACTS.has(o.name) && isTryAct(o.name),
          )
          if (otherOffer) chosenNow = localChosen(otherOffer, state, soul, clockNow())
          args.log(`wonder stays open: no walk or try there yet (${wonderNow.what})`)
        }
      } else if (!thisTry && !walkThere) {
        if (here === wPlace) {
          const tryOffer = can.find((o) => safeTry(o))
          if (tryOffer) {
            chosenNow = localChosen(tryOffer, state, soul, clockNow())
            event(state, 'decide', `wonder try: ${chosenNow.action} at ${wPlace}`)
            args.log(`wonder try: ${chosenNow.action} at ${wPlace}`)
          } else {
            const fittingHere = rawFitsAt(wPlace)
            if (allowLetGo && fittingHere.length > 0) {
              letGoWonder(state, wonderNow, clockNow().toISOString(), 'nothing left to try there')
              args.log(`wonder let go: nothing left to try at ${wPlace}`)
            } else {
              args.log(`wonder stays open: no fitting try ready at ${wPlace} (${wonderNow.what})`)
            }
          }
        } else if (!justWalked) {
          const walkOffer = can.find((o) => o.name === 'walk' && o.param === wPlace)
          if (walkOffer) {
            chosenNow = localChosen(walkOffer, state, soul, clockNow())
            event(state, 'decide', `wonder walk: ${wPlace}`)
            args.log(`wonder walk: ${wPlace}`)
          }
        }
      }
    }

    // WALK CAP: a walk never takes the block over 33 % of its acts. Once the
    // block has three acts, a walk that would cross the cap waits, and a still
    // act here takes its place. A block that opened on travel still gets its
    // three acts before the cap holds.
    const actsNow = (plan.acts ?? []).length
    const walksNow = (plan.acts ?? []).filter((a) => /^walk\b/i.test(String(a.do ?? ''))).length
    const capWalk = actsNow >= 2 && (walksNow + 1) * 100 > 34 * (actsNow + 1)
    let walkCapped = false
    if (!askOverride && chosenNow && chosenNow.action === 'walk' && justWalked) {
      // One walk is travel to an act. It is never followed by another walk;
      // the fallback below does something real here or rests once.
      chosenNow = null
    }
    if (!askOverride && chosenNow && chosenNow.action === 'walk' && capWalk && actsNow >= 4 && !chosenNow.pulledQuestion) {
      const stillHere = can.find((o) => o.name !== 'walk' && STILL_ACTS.has(o.name) && !o.needsParam && !WORD_ACTS.has(o.name))
      if (stillHere) {
        chosenNow = localChosen(stillHere, state, soul, clockNow())
        walkCapped = true
      } else {
        chosenNow = null
        walkCapped = true
      }
    }
    if (!askOverride && chosenNow && !can.length) chosenNow = null
    // If the pick fell through, use a real act here, then a quiet rest here,
    // then one purposeful walk to a place where something real is ready. Never
    // a filler walk, and never a walk straight after another walk.
    if (!chosenNow && !walkCapped) {
      if (justWalked) {
        const arrive = arrivalOffer()
        if (arrive) {
          if (!can.includes(arrive)) can = [...can, arrive]
          chosenNow = localChosen(arrive, state, soul, clockNow())
          const verb = isRealName(arrive.name) ? 'arrival' : 'rest after the walk'
          event(state, 'decide', `${verb}: ${chosenNow.action} at ${String(state.place ?? '')}`)
        }
      } else {
        const here = String(state.place ?? '')
        const realHere = realHereOffer()
        if (realHere) {
          chosenNow = localChosen(realHere, state, soul, clockNow())
        } else {
          const go = bestWalkOffer()
          if (go) {
            if (!can.some((o) => o.name === 'walk' && o.param === go.param)) can = [...can, go]
            chosenNow = localChosen(go, state, soul, clockNow())
            if (!chosenNow.because) chosenNow.because = `walking to ${String(go.param)} where something real is ready`
            args.log(`one purposeful walk from ${here}: ${String(go.param)}`)
          } else {
            const rest = restHereOffer()
            if (rest) {
              if (!can.includes(rest)) can = [...can, rest]
              chosenNow = localChosen(rest, state, soul, clockNow())
              event(state, 'decide', `rest where he is: ${chosenNow.action}`)
            }
          }
        }
      }
    }
    if (!chosenNow) {
      stopped = 'nowhere'
      why = 'every act here is in cool-down'
      event(state, 'decide', why)
      break
    }
    // A fairness walk to a neglected place is not redirected by an interest or
    // dream pull back to the same few places.
    const fairWalkChosen =
      chosenNow?.action === 'walk' &&
      can.some(
        (o) =>
          o.name === 'walk' &&
          typeof o.fairAbsentMs === 'number' &&
          o.param === String(chosenNow?.params?.to ?? ''),
      )
    // a current interest can pull the act he already chose toward itself, when
    // that act can carry it and not on every act. The pull is recorded below
    // on the act, in both the changes and the trace.
    if (!askOverride && chosenNow && !fairWalkChosen && !carriedAct) {
      const pulled = pullWithInterest({ state, soul, chosen: chosenNow, can })
      if (pulled) {
        chosenNow = pulled.chosen
        event(state, 'decide', `interest pull: ${pulled.interest} -> ${pulled.pull}`)
        args.log(`interest pull: ${pulled.interest} -> ${pulled.pull}`)
      }
    }
    if (!askOverride && chosenNow && !fairWalkChosen && !carriedAct && !chosenNow.pulledInterest) {
      const dream = pullWithDream({ state, soul, chosen: chosenNow, can })
      if (dream) {
        chosenNow = dream.chosen
        event(state, 'decide', `dream pull: ${dream.dream} -> ${dream.pull}`)
        args.log(`dream pull: ${dream.dream} -> ${dream.pull}`)
      }
    }
    if (!askOverride && chosenNow && !fairWalkChosen && !carriedAct && !chosenNow.pulledInterest && !chosenNow.pulledDream) {
      const steer = steerWithAspiration({ state, soul, chosen: chosenNow, can })
      if (steer) {
        chosenNow = steer.chosen
        event(state, 'decide', `aspiration steer: ${steer.aspiration} -> ${steer.pull}`)
        args.log(`aspiration steer: ${steer.aspiration} -> ${steer.pull}`)
      }
    }
    if (!askOverride && chosenNow && !carriedAct) {
      const inside = applyInsightThought({ state, soul, chosen: chosenNow })
      if (inside) {
        chosenNow = inside.chosen
        event(state, 'decide', `insight thought: ${inside.insight}`)
        args.log(`insight thought: ${inside.insight.slice(0, 80)}`)
      }
    }
    // a real question he keeps wondering pulls him to the internet cafe, then
    // to the lookup at the computer. It never replaces the person's line or an
    // ask, and it is recorded on the act in both the changes and the trace.
    if (!askOverride && chosenNow && !carriedAct) {
      const qp = pullWithQuestion({ state, chosen: chosenNow, can, now: clockNow() })
      if (qp) {
        chosenNow = qp.chosen
        event(state, 'decide', `question pull: ${qp.question} -> ${qp.pull}`)
        args.log(`question pull: ${qp.topic} -> ${qp.pull}`)
      }
    }
    // A "for a clue" act must be a look or examine, never sun, sweepash, layfire
    // or any other action. The line and the act always match.
    if (!askOverride && chosenNow && !carriedAct) {
      const clueText = [chosenNow.because, chosenNow.doing, chosenNow.planWhy, chosenNow.think, chosenNow.say, chosenNow.next]
        .filter(Boolean)
        .join(' ')
      const clueName = clueActFor(chosenNow.action, clueText)
      if (clueName !== chosenNow.action) {
        const before = chosenNow.action
        const alt = can.find((o) => o.name === clueName) ?? allCan.find((o) => o.name === clueName) ?? offered.can.find((o) => o.name === clueName)
        const fixed = alt ? localChosen(alt, state, soul, clockNow()) : ({ ...chosenNow, action: clueName as Chosen['action'], params: {} } as Chosen)
        chosenNow = {
          ...fixed,
          planChoice: chosenNow.planChoice,
          ...(chosenNow.planPart ? { planPart: chosenNow.planPart } : {}),
          because: chosenNow.because || fixed.because,
          ...(chosenNow.planWhy ? { planWhy: chosenNow.planWhy } : {}),
          ...(chosenNow.think ? { think: chosenNow.think } : {}),
          ...(chosenNow.say ? { say: chosenNow.say } : {}),
          ...(chosenNow.next ? { next: chosenNow.next } : {}),
        }
        event(state, 'decide', `clue act: ${chosenNow.action} instead of ${before}`)
        args.log(`clue act: ${before} -> ${chosenNow.action}`)
      }
    }
    if (!askOverride && chosenNow && !carriedAct) {
      const whyNow = ownReasonForAct(state, soul, {
        action: chosenNow.action,
        params: chosenNow.params,
        doing: chosenNow.doing,
        because: chosenNow.because,
        pulledDream: chosenNow.pulledDream,
        steeredAspiration: chosenNow.steeredAspiration,
      })
      if (whyNow) {
        chosenNow = { ...chosenNow, because: whyNow.line, ...reasonRecord(whyNow) }
        event(state, 'decide', `reason ${whyNow.kind}: ${whyNow.words}`)
      }
    }
    if (chosenNow) {
      const carryLineNow = dayCarryBecause(state, clockNow())
      if (carryLineNow && chosenNow.reasonKind !== 'own-thing') {
        chosenNow = { ...chosenNow, because: carryLineNow }
        event(state, 'decide', 'yesterday\'s close gives the first reason')
      }
    }
    const chosen: Chosen = chosenNow
    // Every shown line goes through the plain-writing pass before it is stored.
    {
      const rawBecause = plainWriting(chosen.because ?? '')
      chosen.because = rawBecause && !sayLineBad(rawBecause) ? rawBecause : ''
    }
    chosen.doing = plainWriting(chosen.doing ?? '')
    chosen.think = plainWriting(chosen.think ?? '')
    chosen.say = plainWriting(chosen.say ?? '')
    chosen.next = plainWriting(chosen.next ?? '')
    let decisionPlan: PlanDecision | null = null
    // the act is always one the yard offers, here or in the wider list: a visit
    // that narrows the offers must not leave the chosen act without its seconds
    const wantTo = chosen.action === 'walk' ? String(chosen.params?.to ?? '') : ''
    const sameWalk = (o: Offer): boolean => o.name !== 'walk' || !wantTo || String(o.param ?? '') === wantTo
    const offer = (can.find((o) => o.name === chosen.action && sameWalk(o)) ??
      allCan.find((o) => o.name === chosen.action && sameWalk(o)) ??
      offered.can.find((o) => o.name === chosen.action && sameWalk(o)) ??
      (chosen.action === 'walk'
        ? ({ name: 'walk', label: `walk to ${wantTo || String(state.place ?? '')}`, secs: 20, needsParam: false } as unknown as Offer)
        : chosen.action === 'lookup' && askOverride
          ? ({ name: 'lookup', label: 'look something up at the computer', secs: 45, needsParam: true } as unknown as Offer)
          : undefined)) as Offer
    if (!offer) {
      stopped = 'nowhere'
      why = `the yard does not offer ${chosen.action} here`
      event(state, 'error', why)
      break
    }
    if (!chosen.because) chosen.because = plainSay(stateBecauseOf(state, offer, clockNow()) || quietBecauseOf(state), plainBecauseFor(chosen.action, chosen.params ?? {}))
    const carryReasonNow = /^Because yesterday I wrote:/i.test(chosen.because ?? '')
    const ownReasonNow = chosen.reasonKind === 'own-thing' || /^Because of what I noticed that is mine:/i.test(chosen.because ?? '')
    // While following a plan part, the because must belong to the act he really
    // does, never another candidate's reason carried from the plan text.
    if (!ownReasonNow && !carryReasonNow && state.plan && !planPickDone && !askOverride && (!chosen.planChoice || chosen.planChoice === 'follow')) {
      const actPhrase = [chosen.doing, offer.label, chosen.action].filter(Boolean).join(' ')
      if (actPhrase && !reasonMatchesWhat(chosen.because, actPhrase)) {
        const freshActWhy = reasonForAct(actPhrase, chosen.because)
        if (freshActWhy) chosen.because = freshActWhy
      }
    }
    // A carried reason goes through the same repeat guard when that same act
    // used the line in the last hour. A fresh carried line for another act of
    // the same intention is left as it is.
    const carriedLine = /^I am still with what I chose:/i.test(chosen.because)
    const guardLine = !ownReasonNow && !carryReasonNow && (!carriedLine || becauseUsedForSameAct(state, chosen.action, chosen.because, clockNow()))
    if (guardLine) {
      const guardedBecause = chooseBecause(state, chosen.action, offer, chosen.because, clockNow())
      if (guardedBecause.repeated && guardedBecause.because !== chosen.because)
        event(state, 'decide', `because line was already used in the last hour, so his state gives: ${guardedBecause.because}`)
      chosen.because = guardedBecause.because
    }
    chosen.because = plainSay(chosen.because, plainBecauseFor(chosen.action, chosen.params ?? {}))
    blockPrev = chosen
    // the depth he chose: it is his, and it lasts past this block
    if (chosen.pace && chosen.pace !== limitRuleOf(state).word) {
      setThoughtLimit(state, chosen.pace)
      event(state, 'intention', `he chose ${chosen.pace} thinking from now on`)
    }
    const pace = limitRuleOf(state)
    // one picture, one act, or a walk of the whole yard: a lap is long on purpose
    const longWalk = chosen.action === 'lap' || (chosen.action === 'obey' && offer.secs > 120)
    // an act lasts a minute at the most, so the page never shows one block act
    // running past the minute it was given. A lap is the one long walk
    let secs = Math.min(longWalk ? blockSecs : 60, Math.max(20, Math.round(offer.secs + pace.addSecs)))
    if (remaining - secs > 0 && remaining - secs < 20) secs = Math.min(longWalk ? blockSecs : 60, remaining)
    if (secs > remaining) secs = remaining

    if (chosen.notice) event(state, 'observe', `caught his eye: ${chosen.notice}`)
    event(state, 'decide', chosen.wrongPlace ? chosen.because || chosen.say : `${chosen.action}: ${chosen.because || chosen.say}`, { model: state.lastCall?.model ?? undefined })
    event(state, 'validate', `${chosen.action} is allowed now, ${secs} seconds`)

    // The real moment of this act on the paced block clock: it starts after the
    // previous act's gap, and its own secs are the gap before the next one. Two
    // acts can never share a second, and the trace guard refuses any that try.
    const actStart = clockNow()
    clockMs = Math.max(clockMs, actStart.getTime())
    const planPartBefore = currentPlanPartLine()
    const firstPlanPick = !planPickDone
    if (carryReasonNow) markDayCarryUsed(state, actStart.toISOString())
    // his own line about the person's request goes with it, so the page can say
    // what he said when he did it
    const params = chosen.action === 'obey' && chosen.say ? { ...chosen.params, say: chosen.say } : chosen.params
    const beforeActivity = state.activity
    lastActGoal = chosen.doing || plainWriting(offer.label || '') || chosen.action
    {
      const openGoal = openPartSentence(plan, Number(state.hour) || 12)
      syncPlanGoalSteps(plan, openGoal || goalFromOpenPart(lastActGoal))
    }
    if (chosen.action === 'paint') painting = true
    let result = perform({
      state,
      soul,
      action: chosen.action,
      params,
      now: actStart,
      madeDir: args.madeDir,
      secs,
      yard: args.yard,
      ...(args.lookupText ? { lookupText: args.lookupText } : {}),
      // live drawings wait on the easel for the judge; they are not made yet
      stagePaint: true,
    })
    // The judge and both retries happen now, while he still stands at the easel.
    // Settling after the whole block let the block walk away first, so a retry
    // was refused at the wrong place and never drawn.
    if (result.success && result.changes?.pending === true && state.paintPending?.drawing && args.judge) {
      result = await settleLoopPaint(result, {
        state,
        soul,
        now: clockNow(),
        madeDir: args.madeDir,
        judge: args.judge,
        log: args.log,
      })
    }
    // A desk visit never ends having done nothing. If the write still cannot
    // stand after its one trace rebuild, he does a real alternate act there and
    // the thought says plainly that nothing was written.
    if (!result.success && chosen.action === 'write') {
      const altOffer =
        can.find((o) => o.name === 'readback' && !o.needsParam) ??
        can.find((o) => (o.name === 'examine' || o.name === 'look' || o.name === 'stand') && !o.needsParam) ??
        can.find((o) => o.name !== 'write' && !o.needsParam && !WORD_ACTS.has(o.name))
      if (altOffer) {
        const altNow = new Date(Math.max(clockNow().getTime(), actStart.getTime() + 1000))
        const altParams: Record<string, string> = altOffer.name === 'examine' || altOffer.name === 'look' ? { what: 'the desk' } : {}
        const altResult = perform({
          state,
          soul,
          action: altOffer.name,
          params: altParams,
          now: altNow,
          madeDir: args.madeDir,
          secs: Math.min(secs, 30),
          yard: args.yard,
        })
        if (altResult.success) {
          chosen.action = altOffer.name
          chosen.params = altParams
          chosen.doing = altOffer.label
          chosen.say = 'I could not write a whole line, so nothing was written.'
          chosen.think = 'I could not write a whole line, so nothing was written.'
          result = altResult
          result.changes = { ...(result.changes ?? {}), nothingWritten: true }
        }
      }
    }
    if (result.message) result.message = plainWriting(result.message)
    if (state.lastResult) state.lastResult = plainWriting(state.lastResult)
    if (chosen.action === 'obey') {
      const lastTrace = latestActMs(state)
      if (lastTrace > Date.parse(result.timestamp)) result = { ...result, timestamp: new Date(lastTrace).toISOString() }
    }
    if (chosen.action === 'paint') painting = false
    last = result
    lastAction = chosen.action
    lastWasWalk = result.success && (chosen.action === 'walk' || chosen.action === 'lap')
    if (result.success && FILLER_ACTIONS.has(chosen.action)) restedThisBlock = true
    if (result.success && isRealName(String(chosen.action))) blockRealDone = true
    // the goal is done only when the act that does it really ran
    if (result.success && goalNow && chosen.action === goalNow && !(carriedAct && chosen.action === 'lookup' && result.changes?.fallback === true))
      goalDone = true
    if (!result.success && goalNow && chosen.action === goalNow) goalWhyNot = result.message.slice(0, 120)

    // A failed act is not an act. It does not fill the block, it does not write a
    // thought, and the same offer is not tried again in this block. Without this
    // the mind spins: fourteen "acts" of nothing, all inside one second.
    let wonderThought = ''
    if (result.success) {
      const openNow = activeWonder(state, clockNow())
      const actPlace = String(result.changes?.place ?? state.place ?? '')
      if (openNow && chosen.action === 'walk' && actPlace === (openNow.place || wonderPlaceOf(openNow.what, actPlace))) {
        markWonderWalked(state, openNow, result.timestamp)
      }
      if (
        openNow &&
        isTryAct(chosen.action) &&
        actPlace === (openNow.place || wonderPlaceOf(openNow.what, actPlace)) &&
        wonderTryFits(openNow, { action: chosen.action, params: chosen.params, changes: result.changes, message: result.message })
      ) {
        const closed = closeWonderWithTry(state, openNow, {
          action: chosen.action,
          place: actPlace,
          at: result.timestamp,
          message: result.message,
        })
        if (closed?.thought) wonderThought = closed.thought
      }
      if (chosen.action === 'wonder' && typeof result.changes?.wondered === 'string' && result.changes.wondered) {
        chosen.params.what = result.changes.wondered
        const newborn = [...((state as unknown as { wonders?: { id?: string; what?: string; status?: string }[] }).wonders ?? [])]
          .reverse()
          .find((w) => w && w.status === 'open' && w.what === result.changes?.wondered)
        if (newborn) bornWonders.add(wonderBornKey(newborn))
      }
    }
    if (!result.success) {
      event(state, 'error', result.message)
      logLine(soul, `${chosen.action}: ${result.message}`)
      const failedPlace = String(result.changes?.place ?? state.place ?? '')
      const alreadyTried = /already tried/i.test(result.message)
      const failedChoice: PlanDecision['choice'] = firstPlanPick && blockReplan ? 'replan' : 'follow'
      const failedWhy = firstPlanPick && blockReplan ? blockReplan.why : ''
      const failedSay = plainSay('', `I ${plainActPhrase(chosen.action, (chosen.params ?? {}) as Record<string, unknown>, failedPlace)}`)
      storeDecision(state, {
        at: result.timestamp,
        startedAt: result.timestamp,
        endedAt: result.timestamp,
        changes: { ...(result.changes ?? {}), place: failedPlace },
        consider: chosen.consider,
        notice: chosen.notice,
        interest: chosen.interest,
        action: chosen.action,
        params: chosen.params,
        because: chosen.because,
        say: failedSay,
        think: '',
        next: '',
        ok: false,
        result: result.message.slice(0, 160),
        ...withPlanFields(failedChoice, failedWhy, planPartBefore),
        secs,
        model: state.lastCall?.model ?? null,
      })
      appendTrace(state, { at: result.timestamp, action: chosen.action, place: failedPlace, refused: true, why: result.message.slice(0, 160) }, { side: true })
      soul.runs.cycles += 1
      soul.runs.lastError = result.message.slice(0, 120)
      args.log(`${decisions}. ${chosen.action} -> FAILED: ${result.message.slice(0, 140)}`)
      if (alreadyTried) {
        // A blocked act skips to the next act in the part list. It never raises
        // frustration, never counts as a failed real act, and never adds a wait.
        markBlockedAct(state, chosen.action, failedPlace, result.message, result.timestamp)
        skipBlockedAct(state, chosen.action, result.message, result.timestamp)
      } else {
        noteWorkflowFailure(state, true, result.timestamp)
        failed += 1
      }
      banned.add(chosen.action)
      decisions += 1
      plan.decided = decisions
      args.checkpoint()
      if (!alreadyTried) nextAllowedMs = Math.max(nextAllowedMs, actStart.getTime() + secs * 1000)
      if (failed >= 2) {
        stopped = 'invalid'
        why = 'two acts running could not be done at all'
        break
      }
      // A failed act is not turned into a walk. The walk that used to stand
      // here was the top act of the 02:31 window (6 of 39). The block goes on
      // to the next real act that is offered, and the failed one stays banned.
      continue
    }
    if (state.plan) {
      // Every real act is checked against the open part. It either serves the
      // part, or the plan carries a fresh plain first-person reason for leaving
      // it; an open-window part is paused, never dropped.
      decisionPlan = applyPlanDecision({
        state,
        chosen,
        now: actStart,
        firstDecision: firstPlanPick,
        replan: firstPlanPick ? blockReplan : null,
      })
      if (firstPlanPick) planPickDone = true
      if (state.plan) {
        plan.parts = state.plan.parts ?? plan.parts
        plan.part = state.plan.part === null ? null : state.plan.part ?? plan.part
        plan.openTime = state.plan.openTime ?? plan.openTime
        plan.droppedParts = state.plan.droppedParts ?? plan.droppedParts
        plan.partNote = state.plan.partNote ?? plan.partNote
        syncPlanGoalSteps(plan, goalFromOpenPart(lastActGoal))
        state.plan = plan
      }
      if (state.plan?.rhythm) {
        noteWorkflowSuccess(state, chosen.action, (chosen.params ?? {}) as Record<string, unknown>, result.timestamp, clockNow())
        plan.parts = state.plan.parts ?? plan.parts
        plan.part = state.plan.part ?? null
        plan.openTime = state.plan.openTime
        syncPlanGoalSteps(plan, state.plan.goal || goalFromOpenPart(lastActGoal))
      }
      if (decisionPlan.choice !== 'follow') {
        event(state, 'decide', `plan ${decisionPlan.choice}: ${decisionPlan.why}`)
        args.log(`plan ${decisionPlan.choice}: ${decisionPlan.why}`)
      }
    }
    // his own lines in this decision keep a current interest warm: a mention is
    // a real mention, never a guess from the world text around him
    const ownWords = [chosen.consider, chosen.notice, chosen.interest, chosen.because, chosen.say, chosen.think, chosen.next]
      .filter(Boolean)
      .join(' ')
    mentionInterests(soul, ownWords, new Date(result.timestamp))
    mirrorInterests(state, soul)
    const doneDreams = completeDreamsForAct(
      state,
      soul,
      {
        action: chosen.action,
        place: String(result.changes?.place ?? state.place ?? ''),
        subject: String(result.changes?.subject ?? chosen.params?.subject ?? ''),
        message: result.message,
      },
      result.timestamp,
    )
    if (doneDreams.length) args.log(`dream done: ${doneDreams.filter((e) => e.type === 'dream-done').map((e) => (e.type === 'dream-done' ? e.dream.words : '')).join(' | ')}`)
    // a real like he named in this decision is kept only when the world's own
    // answer holds that place, thing, sight or subject
    const hereSpot = SPOTS.find((p) => p.key === state.place)
    const named = verifyLikedRecord(chosen.liked, {
      action: chosen.action,
      subject: String(result.changes?.subject ?? chosen.params?.subject ?? ''),
      placeName: hereSpot?.label ?? String(state.place ?? ''),
      placeKey: String(state.place ?? ''),
      roomName: String(result.changes?.room ?? state.room ?? ''),
      message: result.message,
      observations: result.observations ?? [],
    }, state)
    if (named) {
      addLike(soul, {
        at: result.timestamp,
        act: chosen.action,
        words: named.thing,
        thing: named.thing,
        kind: named.kind,
      })
      syncStateInterests(state, soul, new Date(result.timestamp))
      event(state, 'memory', `liked: ${named.thing}`)
      args.log(`liked: ${named.thing} (${named.kind})`)
    }
    const pullNow = pullRecordOf(chosen)
    if (pullNow) result.changes = { ...(result.changes ?? {}), interest: pullNow.interest, pull: pullNow.pull }
    const questionNow = questionPullRecordOf(chosen)
    if (questionNow) {
      result.changes = {
        ...(result.changes ?? {}),
        question: questionNow.question,
        questionTopic: questionNow.topic,
        questionPull: questionNow.pull,
        ...(questionNow.fromWonder ? { fromWonder: questionNow.fromWonder } : {}),
        ...(questionNow.fromTopic ? { fromTopic: questionNow.fromTopic } : {}),
      }
    }
    const innerNow = innerRecordOf(chosen)
    if (innerNow) result.changes = { ...(result.changes ?? {}), ...innerNow }
    // a lap is one walk with every place in it, so the page plays each leg
    const walked = chosen.action === 'lap' || (chosen.action === 'obey' && Boolean(result.changes.lap))
    const orderActs =
      chosen.action === 'obey' && !walked ? orderActsOf(chosen.params, state.place, chosen.doing, secs) : null
    const fresh = walked
      ? lapActsOf(chosen.doing, secs)
      : (orderActs ?? [blockActOf(chosen.action, chosen.params, state.place, chosen.doing, secs)])
    // a lap is cut into whole-second legs: their rounding must not add a second
    // the block does not have, or the block closes past its five minutes
    if (fresh.length > 1) {
      const legSum = fresh.reduce((n, a) => n + a.secs, 0)
      if (legSum !== secs) {
        const lastLeg = fresh[fresh.length - 1]
        fresh[fresh.length - 1] = { ...lastLeg, secs: Math.max(1, lastLeg.secs + secs - legSum) }
      }
    }
    // every act carries the real start and end time it had on the block clock
    let walkFrom = actStart
    const timedActs: BlockAct[] = fresh.map((a) => {
      const out: BlockAct = { ...a, ...timedOf(a, walkFrom) }
      walkFrom = new Date(walkFrom.getTime() + a.secs * 1000)
      return out
    })
    plan.acts = [...(plan.acts ?? []), ...timedActs]
    syncPlanGoalSteps(plan, plan.goal || startGoal)
    doneNames.add(chosen.action)
    plan.move = plan.move || timedActs[0].at
    blockLast = chosen.action
    sinceWalk = chosen.action === 'walk' ? 0 : sinceWalk + 1
    covered += secs
    const resultMs = Date.parse(result.timestamp)
    nextAllowedMs = Math.max(actStart.getTime() + secs * 1000, Number.isFinite(resultMs) ? resultMs + Math.min(60, Math.max(20, secs)) * 1000 : 0)
    decisions += 1
    plan.decided = decisions
    if (['paint', 'write', 'page', 'weed', 'rake', 'plant', 'water', 'pick', 'sculpt', 'build', 'dig', 'sow', 'stack', 'porch', 'lakeside', 'line'].includes(chosen.action)) {
      noteLabor(state, state.name || 'Rivet')
    }

    // one line, and never the same one twice running: his words stay tied to
    // the thing he is really doing
    const say = chosen.say === state.lastLine ? offer.label : chosen.say
    // an act label is not a line he said: it never becomes his last line, his
    // thought on the page, or a note in the small thoughts array
    const spoken = say && !isActLabel(say) ? plainWriting(say) : ''
    if (spoken) state.lastLine = spoken

    // what he said and what he thought, kept apart
    if (spoken) {
      state.thought = spoken
      state.thoughtAt = result.timestamp
      state.thoughts = [
        ...(state.thoughts ?? []),
        { at: result.timestamp, day: state.day, kind: 'thought' as const, text: spoken },
      ].slice(-12)
    }
    // and the thought itself, in his own words, in the log the next block reads.
    // The ask is not an act: it writes nothing there. A real act writes one line,
    // never the same words twice in one block.
    if (chosen.action !== 'ask' && chosen.action !== 'lookup') {
      const label = chosen.doing || offer.label || chosen.action
      const own = chosen.think?.trim() || (say && say !== label ? say : '')
      // A thought never restates the act. Corbin saw ACTION "You stood at the
      // easel and did nothing at all for a while" with THOUGHT "I stood at the
      // easel and did nothing at all for a while": the act's own line, with You
      // turned into I. So a line that says the act again is not a thought, and a
      // real one comes from his state instead. No new call for the words.
      const fresh = own && (plainThought(own) || isQuestionThought(own)) && !sameThing(own, result.message) && !sameThing(own, label)
      const line = wonderThought || (fresh ? own : thoughtLine(state))
      if (line) keepThought(state, result.timestamp, line, 'him', plan.startedAt)
    }

    // The bulletin is his own: only the pin act puts a line on it. Nothing here
    // posts a line for him, so the person reads the thoughts he chose to show.

    // the intention: carried, finished, dropped on purpose, or taken up when
    // the act leaves something real unfinished
    if (result.success) {
      const out = intentionAfterAct({ previous: intention, chosen, result, state, now: clockNow() })
      for (const note of out.notes) {
        noteIntention(
          note.change,
          note.title,
          note.because,
          note.doneWhen,
          Date.parse(result.timestamp) || clockNow().getTime(),
        )
      }
      intention = out.next
      state.intention = intention
      if (intention) {
        plan.sideIntention = plainWriting(intention.title)
        plan.task = {
          title: intention.title,
          minutes: Math.max(1, Math.round(blockSecs / 60)),
          step: intention.step,
          of: intention.of,
        }
        plan.goal = goalFromOpenPart(intention.title)
      }
      if (carriedAct && out.notes.some((n) => n.change === 'finished')) goalDone = true
    } else if (intention) {
      state.intention = intention
    }

    // every act carries the place it really happened in, so the record can be
    // counted by place: a walk says the place it arrived at, and every other act
    // says where he stood when he did it
    const doneAt = String(result.changes?.place ?? state.place ?? '')
    const paramsOfAct = (chosen.params ?? {}) as Record<string, unknown>
    const prevDecisions = (state.decisions ?? []).slice(-2)
    const keptCarried = /still with what I chose/i.test(String(chosen.because ?? ''))
    const ownBecauseNow = chosen.reasonKind === 'own-thing' || /^Because of what I noticed that is mine:/i.test(chosen.because ?? '')
    let recordBecause = ownBecauseNow
      ? plainSay(chosen.because, plainBecauseFor(chosen.action, paramsOfAct, doneAt)) || plainBecauseFor(chosen.action, paramsOfAct, doneAt)
      : keptCarried
        ? plainSay(chosen.because, plainBecauseFor(chosen.action, paramsOfAct, doneAt)) || plainBecauseFor(chosen.action, paramsOfAct, doneAt)
        : plainBecauseFor(chosen.action, paramsOfAct, doneAt)
    if (!ownBecauseNow) {
      recordBecause = varyRepeatReason(
        recordBecause,
        prevDecisions.map((d) => String(d?.because ?? '')),
        chosen.action,
        paramsOfAct,
        'because',
      )
    }
    const recChoice = decisionPlan?.choice ?? 'follow'
    const recPartText = decisionPlan?.partText || planPartBefore
    // The displayed plan line comes from this act alone: one plain first-person
    // sentence that names the thing or the part. No fixed tail is added.
    let recPlanWhy = plainPlanWhyFor(chosen.action, paramsOfAct, currentPlanPartWhat(state.plan), recChoice, doneAt)
    if (recChoice === 'replan' && decisionPlan?.why) {
      const needWhy = plainSay(decisionPlan.why, recPlanWhy)
      if (needWhy && !sayLineBad(needWhy) && !/\band I am pausing my plan\b/i.test(needWhy)) recPlanWhy = needWhy
    }
    recPlanWhy = varyRepeatReason(
      recPlanWhy,
      prevDecisions.map((d) => String(d?.planWhy ?? '')),
      chosen.action,
      paramsOfAct,
      'why',
    )
    if (!recPlanWhy || sayLineBad(recPlanWhy) || !/^I\b/.test(recPlanWhy.trim())) {
      recPlanWhy = `I ${plainActPhrase(chosen.action, paramsOfAct, doneAt)}`
    }
    if (recPlanWhy.trim().toLowerCase() === recordBecause.trim().toLowerCase()) {
      recPlanWhy = varyRepeatReason(
        recPlanWhy,
        [...prevDecisions.map((d) => String(d?.planWhy ?? '')), recordBecause],
        chosen.action,
        paramsOfAct,
        'why',
      )
      if (recPlanWhy.trim().toLowerCase() === recordBecause.trim().toLowerCase()) {
        recPlanWhy = `I ${plainActPhrase(chosen.action, paramsOfAct, doneAt)}`
      }
    }
    const recParams: Record<string, string> = { ...chosen.params }
    if (chosen.action === 'paint' && result.success) {
      const rc = (result.changes ?? {}) as Record<string, unknown>
      const actualSubject = typeof rc.subject === 'string' ? rc.subject : ''
      const actualTitle = typeof rc.painting === 'string' ? rc.painting : ''
      if (actualSubject) recParams.subject = actualSubject
      if (actualTitle) recParams.title = dropWrongPaintTimeWord(actualTitle, paintLocalHour(result.timestamp, 12))
    }
    const record: DecisionRecord = {
      at: result.timestamp,
      startedAt: result.timestamp,
      endedAt: result.timestamp,
      changes: { ...(result.changes ?? {}), place: doneAt },
      consider: chosen.consider,
      notice: chosen.notice,
      interest: chosen.interest,
      action: chosen.action,
      params: recParams,
      because: recordBecause,
      // every real act has a real line in its record, even when the yard took
      // the act without words. No feeling and no new act is invented here.
      say: plainWriting(say) || plainSay('', `I ${plainActPhrase(chosen.action, paramsOfAct, doneAt)}`),
      ...(chosen.sayRepaired ? { sayRepaired: true, sayFrom: chosen.sayOriginal ?? '' } : {}),
      // a thought is kept only for an act that really ran, and it is his own
      // words. An act the yard took without words says what the world answered,
      // so every real act reads as itself in the log and none of them lies.
      think: plainWriting(chosen.think || wonderThought || (result.success ? thoughtLine(state).slice(0, 120) : '')),
      next: plainWriting(chosen.next),
      ok: result.success,
      result: plainWriting(result.message).slice(0, 160),
      learned: result.observations[0] ? result.observations[0].slice(0, 160) : undefined,
      intention: intention?.title ?? '',
      ...withPlanFields(recChoice, recPlanWhy, recPartText, recordBecause),
      ...(chosen.reasonKind && chosen.reasonWords ? { reasonKind: chosen.reasonKind, reasonWords: chosen.reasonWords } : {}),
      secs,
      model: state.lastCall?.model ?? null,
    }
    storeDecision(state, record)
    if (result.success) {
      // a real act that followed the notice is kept with the notice, and its
      // reason quotes his own line
      if (ownBecauseNow) markOwnNoticeFollowed(state, chosen.action, result.timestamp, recordBecause, clockNow())
      const doneWant = openWants(state).find((w) => wantMatchesAct(w, { action: chosen.action, params: chosen.params, doing: chosen.doing, because: chosen.because }))
      if (doneWant) completeWant(state, doneWant.id, result.timestamp)
      if (chosen.projectDrop) {
        const dropped = dropProject(state, chosen.projectDrop, clockNow())
        if (dropped) args.log(`project dropped: ${dropped.name} because ${chosen.projectDrop}`)
      }
      if (chosen.project) {
        const started = startProject(state, { ...chosen.project, at: clockNow() }, clockNow())
        if (started) {
          event(state, 'intention', `project started: ${started.name}`)
          args.log(`project started: ${started.name} (${started.steps.length} steps)`)
        }
      }
      if (chosen.want) {
        const added = addOwnWant(state, soul, { text: chosen.want.text, why: chosen.want.why, seen: result.message, at: result.timestamp }, clockNow())
        if (added) {
          event(state, 'intention', `want: ${added.text} because ${added.why}`)
          if (chosen.want.ask) {
            const asked = askWantOfCorbin(state, added, chosen.want.ask, clockNow())
            if (asked) event(state, 'intention', `asked Corbin for the want once: ${asked.text}`)
          }
        }
      }
      const projNow = syncProject(state, clockNow())
      if (projNow?.completed && projNow.doneLine) {
        event(state, 'intention', `project done: ${projNow.doneLine}`)
        args.log(`project done: ${projNow.doneLine}`)
      } else if (projNow?.advanced) {
        args.log(`project step done: ${projNow.project.name}`)
      }
    }
    // a true trace for a 20-minute window: the decisions list caps at 80.
    // A painting line carries the subject, its source shelf and whether it was
    // imagined, so the subject decision is checkable in the trace too.
    type TraceExtra = {
      subject?: string
      source?: string
      imagined?: boolean
      room?: string
      station?: string
      entered?: boolean
      via?: string
      indoors?: boolean
      chair?: string
      bench?: string
      thought?: string
      sitting?: boolean
      pondered?: string
      interest?: string
      pull?: string
      question?: string
      questionTopic?: string
      questionFrom?: string
      questionPull?: string
      insight?: string
      dream?: string
      aspiration?: string
      refused?: boolean
      lookupMiss?: boolean
      why?: string
    }
    const extra: TraceExtra = {}
    if (chosen.action === 'lookup' && result.changes?.fallback === true) extra.lookupMiss = true
    for (const key of [
      'subject',
      'source',
      'room',
      'station',
      'via',
      'chair',
      'bench',
      'thought',
      'pondered',
      'looked',
      'interest',
      'pull',
      'question',
      'questionTopic',
      'questionPull',
      'fromWonder',
      'fromTopic',
      'insight',
      'dream',
      'aspiration',
    ] as const) {
      if (typeof result.changes?.[key] === 'string') {
        if (key === 'question' && (askOverride || /\ba-\d+\b|[?"\u201c\u201d]/.test(String(result.changes[key])))) continue
        if (key === 'thought') continue
        ;(extra as Record<string, unknown>)[key] = result.changes[key]
      }
    }
    for (const key of ['imagined', 'entered', 'indoors', 'sitting'] as const) {
      if (typeof result.changes?.[key] === 'boolean') (extra as Record<string, unknown>)[key] = result.changes[key]
    }
    if (intention?.title) (extra as Record<string, unknown>).intention = intention.title
    appendTrace(state, { at: record.at, action: record.action, place: String(doneAt || state.place || ''), ...extra })

    // What the strip says comes only from what the act really recorded. The
    // model's own "doing" line is never the strip: it could announce a card or
    // a painting that the world record does not hold.
    const reported = typeof result.changes?.activity === 'string' ? result.changes.activity.replace(/\s+/g, ' ').trim().slice(0, 120) : ''
    if ((chosen.action === 'sit' || chosen.action === 'ponder' || chosen.action === 'obey') && state.sitting) {
      state.activity = `sitting on ${state.sitting.chair}, pondering`
    } else if (reported) {
      state.activity = reported
    } else if (!state.activity || state.activity === beforeActivity || typeof result.changes?.room === 'string') {
      // the act did not write an activity of its own: its real answer is the line
      state.activity = ownWordsOf(result.message).slice(0, 120)
    }
    state.activityAt = result.timestamp
    event(state, 'act', `${chosen.doing || offer.label} (${secs} s)`)
    event(state, result.success ? 'result' : 'error', result.message)
    for (const line of result.observations) event(state, 'observe', line)
    event(state, 'memory', `kept: ${result.message.slice(0, 120)}`)
    logLine(soul, `${chosen.action}: ${result.message}`)

    // his own words in his own file, so the page and the journal agree. A settled
    // drawing is already recorded by the judge loop, so it is not added twice.
    if (result.success && result.changes?.pending !== true && result.changes?.settledPaint !== true && (chosen.action === 'paint' || chosen.action === 'page' || chosen.action === 'pin')) {
      state.finished = [...(state.finished ?? []), { at: result.timestamp, text: result.message.slice(0, 120) }].slice(-24)
    }

    // what he has tried, and how it really felt when it was done. The numbers
    // are his own feelings after the act, out of 100, never made up.
    if (result.success) {
      const f = state.feelings
      const out = (v?: number): number => Math.round(Math.max(0, Math.min(1, v ?? 0)) * 100)
      state.tries = [
        ...(state.tries ?? []),
        {
          at: result.timestamp,
          action: chosen.action,
          what: (chosen.doing || offer.label).slice(0, 60),
          place: state.place,
          felt: {
            fullness: out(f?.fullness),
            energy: out(f?.energy ?? state.energy),
            wonder: out(f?.wonder),
            joy: out(f?.joy ?? state.mood),
            calm: out(f?.calm),
          },
          said: say ? say.slice(0, 120) : undefined,
        },
      ].slice(-40)
    }

    soul.runs.cycles += 1
    soul.runs.lastError = result.success ? null : result.message.slice(0, 120)
    args.log(`${decisions}. ${chosen.action} ${secs}s -> ${result.success ? 'ok' : 'FAILED'}: ${result.message.slice(0, 140)}`)
    args.checkpoint()
  }

  if (covered >= blockSecs) {
    stopped = 'full'
    why = 'the block was filled'
  }

  // No block is a block of nothing. If nothing could be done at all, he stands
  // where he is and says so. Corbin read "walked to the easel, so the block is
  // not nothing" as a walk that covered for an empty yard: a walk with no reason
  // is not what fills a block, and a still block is the honest answer.
  const lastTraceBeforeFallback = realTraceName(((state as unknown as { trace?: { action: string; refused?: boolean }[] }).trace ?? []))
  if (!(plan.acts ?? []).length && !stoodBlock && !restedThisBlock && lastTraceBeforeFallback !== 'stand') {
    stoodBlock = true // one stand per block at most
    // Nothing fresh was left anywhere: he does not ponder in place again. He
    // stands quietly for the rest of the block, a longer wait than a decision
    // every forty-five seconds.
    const fallbackAction = 'stand'
    const fallbackSecs = 40
    await paceTo(Math.max(nextAllowedMs, latestActMs(state) + MIN_GAP_MS))
    const at2 = clockNow()
    const r = perform({ state, soul, action: fallbackAction, params: {}, now: at2, madeDir: args.madeDir, secs: fallbackSecs, yard: args.yard })
    last = r
    const only = blockActOf(fallbackAction, {}, state.place, 'standing quietly', fallbackSecs)
    plan.acts = [{ ...only, ...timedOf(only, at2) }]
    state.activity = 'standing still'
    state.activityAt = r.timestamp
    covered = Math.max(covered, fallbackSecs)
    decisions += 1
    // the stand is a real act and it is written down like any other: the commit
    // says what he did, so the decisions must hold it too
    storeDecision(state, {
      at: r.timestamp,
      startedAt: r.timestamp,
      endedAt: r.timestamp,
      changes: { ...(r.changes ?? {}), place: String(r.changes?.place ?? state.place ?? '') },
      consider: '',
      notice: '',
      interest: '',
      action: fallbackAction,
      params: {},
      because: quietBecauseOf(state),
      say: '',
      think: '',
      next: '',
      ok: r.success,
      result: r.message.slice(0, 160),
      ...withPlanFields('follow', '', currentPlanPartLine()),
      secs: fallbackSecs,
      model: state.lastCall?.model ?? null,
    })
    appendTrace(state, { at: r.timestamp, action: fallbackAction, place: String(state.place ?? '') })
    event(state, 'act', r.success ? `stood quietly for a while, so the block is not nothing` : 'stood still, so the block is not nothing')
  }

  // close the block on what really happened
  const acts = plan.acts ?? []
  // the books balance the other way round: the block lasts exactly what its acts
  // last, so the page never shows more time than it can name
  if (acts.length) covered = acts.reduce((n, a) => n + a.secs, 0)
  plan.steps = acts.map((a) => a.do).filter(Boolean)
  if (!plan.steps.length) plan.goal = ''
  plan.outcome = covered >= blockSecs ? 'done' : 'partly'
  plan.decided = decisions
  plan.after = state.decisions?.[state.decisions.length - 1]?.next ?? ''
  const lastTimed = acts.length ? acts[acts.length - 1] : null
  plan.endsAt = lastTimed?.endedAt ?? new Date(Date.parse(plan.startedAt) + Math.min(covered, blockSecs) * 1000).toISOString()
  if (covered < blockSecs) plan.partial = true
  const summary = acts.length
    ? `${acts.length} acts over ${covered} of ${blockSecs} seconds: ${plan.steps.join('; ')}`
    : 'no act was taken'
  // The note says what really happened, and it says plainly whether the goal was
  // done. A goal that was not done is never carried into the next block as if it
  // had been: he takes up the thing he really did instead.
  const goalLine = goalNow
    ? goalDone
      ? ` The goal was done: ${goalText}.`
      : ` The goal was not done: ${goalText}. ${goalWhyNot}.`
    : ''
  plan.note = `${summary}. It stopped because ${why}.${goalLine}`
  if (intention) {
    state.intention = intention
    plan.sideIntention = plainWriting(intention.title)
    plan.task = {
      title: intention.title,
      minutes: Math.max(1, Math.round(blockSecs / 60)),
      step: intention.step,
      of: intention.of,
    }
    syncPlanGoalSteps(plan, goalFromOpenPart(lastActGoal))
  } else {
    state.intention = null
    syncPlanGoalSteps(plan, goalFromOpenPart(lastActGoal))
  }
  if (lastAction && goalNow && !goalDone) args.log(`the goal was not done; the last real act was ${lastAction}`)
  if (decisions > 0) noteTurn(state, state.name || 'Rivet')
  // The strip keeps the activity written by the last real act. The block's
  // planned line is only a plan and never overwrites what really happened.
  state.ticks = (state.ticks ?? 0) + 1
  tickClock(state, clockNow())
  state.lastTick = clockNow().toISOString()
  internalEvent(state, 'worker', `the block closed: ${summary}`)

  return { decisions, covered, calls: modelCalls, stopped, last, why }
}

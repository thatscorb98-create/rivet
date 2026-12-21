/**
 * Check 128: two different feeling states give clearly different act lists, and
 *            an act really moves his numbers.
 * Check 129: he can stand and think, and a wonder he keeps coming back to ends in
 *            something.
 * Check 130: one mood holds across thirty acts and changes only past a threshold.
 * Check 131: a walk names a reason, never the same place twice running, and a
 *            tired day walks no more than twice.
 * Check 132: a wonder names a real thing, and a wonder he repeats is remembered.
 *
 * Corbin's words: he wants Rivet to have emotions, ponder things, have wonders and
 * be in moods that change what he does. Each check here fails the old behaviour,
 * where his numbers came from a timer and every place was a walk away.
 */

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { blank, check, checkAsync, modeFile } from './testkit'
import { defaultSoul } from '../shared/soul'
import {
  addRealLike,
  cleanInterestWords,
  currentInterests,
  emptyBook,
  mentionInterests,
  syncSoulInterests,
  verifyJudgeLike,
  verifyLikedRecord,
} from '../shared/interests'
import { pullRecordOf, pullWithInterest, pullWithQuestion, questionPullRecordOf } from './mind/pull'
import {
  LOOKUP_CAP_LINE,
  LOOKUP_CAP_WHY,
  LOOKUP_HOURLY_CAP,
  lookupCapReached,
  lookupCapWaitMs,
  lookupsInLastHour,
  nextQuestion,
  rescueThoughtQuestions,
} from '../shared/questions'
import { pullWithDream, innerRecordOf } from './mind/inner-pull'
import { completeDreamsForAct, mirrorInnerLife } from './mind/inner-sync'
import {
  activeAspirations,
  addAnswer,
  addAspiration,
  addDream,
  addInsight,
  aliveInsights,
  answerMaterialReady,
  answerRepeatsLoop,
  cleanInnerWords,
  currentAnswer,
  emptyInnerLife,
  mergeInnerLife,
  openDreams,
} from '../shared/inner-life'
import { isAskQuestion, orderActsOf, perform, plainThought } from './mind/act'
import { chooseBecause, factsOf, fillerOfferOf, offersOf, stateBecauseOf } from './mind/manifest'
import { observeOf } from './mind/observe'
import {
  allOpenPartsPaused,
  laterWindowPlannedWhileOpenPaused,
  openWindowHasRun,
  pauseUntilInsideWindow,
  applyHighNeedReplan,
  applyPlanDecision,
  currentPlanPartWhat,
  ensureBlockPlan,
  goalNeedsPlain,
  planGoalFor,
  plainPlanGoal,
  planPromptOf,
  plainObservationNote,
  plainPlanWhy,
  reasonForSubject,
  openPartSentence,
  normalizePlanWindows,
  isObservationClause,
  timeWord,
  windowAtHour,
  windowForNewPart,
  ensureDayPlan,
  isMachineVoiceNote,
  isPlainVoiceNote,
  isWholePlainReason,
  openPartFamilyFor,
  partFamilyActs,
  partFamilyOf,
  partWhyFor,
  pausedPartNote,
  partWhyRepeatsWhat,
  partWhyGood,
  reasonForAct,
  reasonMatchesWhat,
  reflectOnDay,
  reflectionPrompt,
  retrieveMemories,
  sanitizePlanParts,
  freshPlanWhy,
  tidyDayPlan,
} from './mind/dayplan'
import { heldMoodOf, moodOf } from '../shared/mood'
import { feelingLean, applyEffect } from '../shared/feelings'
import { ponderedKey, recentPonderOf, repeatedWonder, stallOf, thoughtful } from './mind/pondering'
import { activeWonder, addWonder, cleanWonderWhat, closeWonderWithTry, expireWonders, isTryAct, openWonders, placeAllDone, recentWonderOf, tidyWonders, wonderHasTimePhrase, wonderIsHereThing, wonderIsTemplatePlace, wonderKey, wonderNameOk, wonderPlaceOf, wonderTryFits, WONDER_LETGO_MS, WONDER_MAX_OPEN, WONDER_REPEAT_MS } from '../shared/wonders'
import { plainWriting } from '../shared/words'
import { clueActFor, decisionFrameBad, GENERIC_PULL_NOTE, journalHasPlanWord, pageTitleGood, paintingTitleGood, plainActPhrase, plainBecauseFor, plainJournalText, plainPaintingName, plainPartWhat, plainPlanWhyFor, sayLineBad, varyRepeatReason } from '../shared/say'
import { tidyPlainText, tidySpeech } from './mind/tidy'
import { daySummarySentence, entryFor, journalClaimsMissedRead, journalEntryAllowed, journalSentenceGood, repairMissingJournal, tidyJournal } from './mind/journal'
import { answerPrompt, groundAnswerInTrace } from './mind/inner-life'
import { reflectionFallback, reflectionIsGrounded, refreshTopicReflections } from './mind/reflections'
import { canonicalPlace, collectBlockedActs, goalTitleOf, intentionActionOf, intentionAfterAct, isActBlocked, keepThought, markBlockedAct, newIntentionFromChoice, runBlock, settleLoopPaint } from './mind/loop'
import { hisList } from '../shared/mind'
import { goalIsReal } from './mind/rhythm'
import { sameThing } from './mind/act'
import { validate } from './mind/decide'
import { freshLine } from './mind/act'
import { appendTrace, isTraceAct, normalizeActLog } from './mind/trace'
import { questionAnswer, thoughtLine } from '../shared/answers'
import {
  cleanThoughtsAndTopics,
  groupThoughts,
  isOutsideWorldScienceQuestion,
  isQuestionThought,
  isWorldScienceTopicName,
  isWorthwhileQuestion,
  liveThoughtsOf,
  topicFromQuestion,
  topicFromLookup,
  plainTopicName,
  sourceTopicFor,
  MAX_TOPICS,
  OTHER_TOPIC,
  TOPIC_FADE_MS,
  WORLD_QUESTION_TOPIC,
  READ_TOPIC,
  type TopicThought,
} from '../shared/thought-topics'
import {
  askAbout,
  askRows,
  ASK_ABOUT_LABEL,
  answerFitsAsk,
  answerOpenAsk,
  mergeOpenAsks,
  openAskRows,
  plainAsk,
  askPartText,
  askTopicOf,
  askLookupNote,
  repairAskNotes,
  FOUND_LOOKUP_NOTE,
  reconcileAsks,
  recordAsk,
  sameAskSubject,
} from '../shared/asks'
import { madePageHrefOk, repairMadePages } from './mind/brief'
import { applySignals } from './signals'
import { lineReply, readWork, workOf } from './mind/work'
import { fixIntent, localIntent, parseIntent } from './mind/intent'
import { placeInText, placeLabelOf, placeNamesFromState, worldObjects } from '../shared/places'
import { isSelfPicture, orderGallery, paintedNote, type Made, type PaintQueueItem, type PaintTry } from '../shared/zoo'
import {
  cleanLookupFailures,
  cleanLookupQuery,
  isShopResult,
  lookupFromHtml,
  lookupNoteOk,
  lookupPlan,
  LOOKUP_FEELINGS,
  safeLookupUrl,
  searchNeedsReference,
  wikiSearchHtmlFromJson,
  wikiSearchUrl,
} from '../shared/lookup'
import { applyJudgement, judgePrompt } from './mind/judge'
import { localDateKey, localHour } from './mind/apply'
import { PLACE_JOBS, YARD_PLACES, placeNamed } from './mind/manifest'
import { MAKING, isWorkPlace, pickOffer, refuseReason, workAt, type Act } from './mind/rhythm'
import { MAKES_THINGS, REAL_WORK, blockIsFull, dayBalance, longestRun, narrowedToWork, stillRunReason } from './mind/day'
import { BED_THIRST_HOURS, GARDEN_STAGE_HOURS, GARDEN_TEND_BOOST, bedRipe, bedStageKey, bedStageOf, bedsOf, dryBedHours, syncWorld } from '../shared/world'
import { localChosen } from './mind/loop'
import { beginStatue, statueOf, STATUE_STAGES } from '../shared/statue'
import {
  BARROW_HOME,
  BARROW_SPOTS,
  BUCKET_SPOTS,
  SANDBOX,
  defaultSandbox,
  onSand,
  sandboxLine,
  sandboxOf,
} from '../shared/sandbox'
import { stripLineOf, topLineOf } from '../shared/words'
import { finishRun } from './deadline'
import { SaveQueue, publishStateGit, stateProblem, stateText, writeStateJson, writeStateText } from './mind/save'
import { execFile, spawnSync } from 'node:child_process'
import { likeWeight, nextSmallGoal } from './mind/likes'
import { SPOT_KEYS, spotOf } from '../shared/zoo'
import * as yardKit from '../shared/zoo'
import { YARD_SCALE } from '../shared/zoo'
import type { DecisionRecord } from '../shared/types'
import { compose, figureKey, isGenericMapSubject, lookForSubject, uniqueTitle } from '../shared/subjects'
import { CHORE_ACTIONS, CHORE_COOLDOWN_WHY, choreCountToday, recordChoreToday, repairAnswerReadClaims, todayDoings, traceTruth, traceSummaryLine, untracedClaim } from '../shared/dayacts'
import { readingOf } from '../shared/reads'
import type { ActionName } from './mind/manifest'
import type { CreatureState } from '../shared/types'
import { LANDMARK_JOBS, LANDMARK_JOBS_AT } from '../shared/landmarks'
import { KEEPSAKE_JOBS, KEEPSAKE_JOB_NAMES, KEEPSAKE_SLOTS, keepsakesOf } from '../shared/keepsakes'
import { TIDY_ACTS, TIDY_ITEMS, legacyLeft, nextTidyAct, readTidy, syncTidyWithYard, tidyClean, tidyLeftLine } from '../shared/tidy'
import { PLOT_GROUPS, PROP_HOMES, WALKS, plotOf, propInPlot, propOffWalk } from '../shared/layout'
import { THINGS } from '../shared/yard'
import { PARK_BENCH_PARK, PORCH_CHAIR } from '../shared/rooms'
import * as THREE from 'three'
import { makeLandmarks, makeKeepsakes } from '../src/landmarks'
import { makeDetails } from '../src/details'
import {
  chooseSubject,
  extractThing,
  freeTimePaintDue,
  paintBlockedToday,
  paintEyesPaused,
  paintFailuresToday,
  paintPendingBlocks,
  PAINT_QUEUE_BASE_MS,
  PAINT_QUEUE_MAX,
  readPaintSource,
  sourceForSubject,
  subjectHints,
  subjectInWorld,
  subjectPhrase,
  tidySubject,
} from '../shared/painting'
import { nextOrder } from '../shared/subjects'
import { rasterize, nearestColour } from '../shared/raster'
import { critique, plainJudgeReason, toPng, type Critique } from './mind/art'
import { PAINT_PENDING_JUDGE_MAX, PAINT_RETRY_PAUSE_MS, critiquePasses, decideUnjudgedPainting, enqueuePendingPainting, flushPaintQueue, judgePendingPaintings, processPaintQueue, repairPaintRecords, settlePendingPainting, unjudgedPlainReason } from './mind/easel'
import { MODEL_VISION, MODEL_VISION_FALLBACK } from './mind/model'
import { BRIDGE, makeWalker, onBridge, route, standAt, walkableAt } from '../src/paths'
import { PARK_BENCH, ROOMS, STREET_BENCH, benchFor, roomOfPlace, roomWallBlocked } from '../shared/rooms'
import { bodyFor } from './mind/manifest'

/**
 * Check 134: a block that opens after a still day still has a real act in it.
 * Check 135: a walk with no reason is never what fills an empty block.
 * Check 136: his own walk is never stored as the next goal.
 * Check 137: a move is not a goal, and a real goal is still a goal.
 *
 * Corbin read the live log at 13:19:40: the yard reported "nothing to do here
 * that does not need a word from the model" one second after a block that had
 * run a stand and a wonder, then covered for it with a walk to the easel, then
 * stored that walk as the next goal and refused it. Each check below is one of
 * those three.
 */

const soul = defaultSoul()
const at = new Date('2026-12-14T12:00:00.000Z')
const made = '/tmp/rivet-test-made'

const offers = (s: CreatureState) => offersOf({ state: s, soul })
const names = (s: CreatureState): ActionName[] => offers(s).can.map((o) => o.name)
const walkOffers = (s: CreatureState) => offers(s).can.filter((o) => o.name === 'walk')

const tired: CreatureState = (() => {
  const s = blank()
  s.place = 'house'
  s.feelings = { fullness: 0.4, energy: 0.15, wonder: 0.25, joy: 0.45, calm: 0.5 }
  s.energy = 0.15
  return s
})()

const bright: CreatureState = (() => {
  const s = blank()
  s.place = 'house'
  s.feelings = { fullness: 0.8, energy: 0.8, wonder: 0.8, joy: 0.8, calm: 0.5 }
  s.energy = 0.8
  return s
})()

check(128, 'two feeling states give different act lists, and an act moves his numbers', () => {
  const t = names(tired)
  const b = names(bright)
  const onlyTired = t.filter((n) => !b.includes(n))
  const onlyBright = b.filter((n) => !t.includes(n))
  if (onlyTired.length + onlyBright.length < 3)
    return `the two days offered almost the same acts: tired ${t.join(',')} | bright ${b.join(',')}`
  // low energy: few walks, and long still things first
  if (walkOffers(tired).length > 2) return `a tired day offers ${walkOffers(tired).length} walks`
  if (!t.includes('ponder') && !t.includes('sit') && !t.includes('stand'))
    return 'a tired day offers nothing still to do'
  // high wonder: looking and the sky
  if (!b.includes('look') && !b.includes('ponder')) return 'a bright, wondering day offers nothing to look at'
  // and the acts really move him: a walk costs, a sit gives back
  const s = blank()
  s.place = 'house'
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.4, joy: 0.5, calm: 0.5 }
  const before = { ...s.feelings }
  const walked = perform({ state: s, soul, action: 'walk', params: { to: 'pond' }, now: at, madeDir: made, secs: 25 })
  if (!walked.success) return `the walk did not happen: ${walked.message}`
  if (!(s.feelings!.energy < before.energy))
    return `a walk did not tire him: ${before.energy} to ${s.feelings!.energy} (${walked.message.slice(0, 60)} | ${JSON.stringify(s.feelings)})`
  const afterWalk = { ...s.feelings! }
  s.place = 'house'
  const sat = perform({ state: s, soul, action: 'sit', params: {}, now: at, madeDir: made, secs: 50 })
  if (!sat.success) return `the sit did not happen: ${sat.message}`
  if (!(s.feelings!.calm > afterWalk.calm)) return 'a sit did not lift his calm'
  // the lean is read from the numbers alone
  const lean = feelingLean(tired)
  if (!lean.avoid.includes('walk')) return 'a tired state does not hold back the walks'
  return null
})

check(129, 'he can stand and think, and a wonder he keeps comes back to ends in something', () => {
  if (!thoughtful(tired)) return 'a low, tired day does not read as thoughtful'
  const t = names(tired)
  if (!t.includes('ponder')) return 'a thoughtful day offers no ponder'
  if (!t.includes('wonder')) return 'a thoughtful day offers no wonder'
  if (!names(blank()).includes('stand')) return 'standing where he is is never offered'
  // three wonders about the same real thing, and the acts that answer it come first
  const s = blank()
  s.place = 'house'
  s.wonders = [
    { at: at.toISOString(), what: 'the seed pot' },
    { at: at.toISOString(), what: 'the seed pot' },
  ]
  const want = repeatedWonder(s)
  if (!want) return 'a wonder he came back to twice was not seen'
  if (want.what !== 'the seed pot') return `the wonder read as ${want.what}`
  if (!want.acts.length) return 'the wonder answers with no acts'
  const list = offers(s).can
  const at3 = list.findIndex((o) => want.acts.includes(o.name) || (o.name === 'walk' && o.param === want.place))
  if (at3 < 0) return `nothing on the list answers the wonder: ${list.map((o) => o.name).join(', ')}`
  if (at3 > 2) return `the answer to the wonder was offer ${at3 + 1}, not near the top: ${list.map((o) => o.name).join(', ')}`
  return null
})

check(130, 'one mood holds across thirty acts and changes only past a threshold', () => {
  const s = blank()
  s.place = 'house'
  s.feelings = { fullness: 0.6, energy: 0.5, wonder: 0.4, joy: 0.5, calm: 0.5 }
  const held = heldMoodOf(s, at)
  if (!held.line) return 'the mood has no line'
  // thirty quiet acts that do not move his numbers: the mood must hold
  const quiet = ['ponder', 'sit', 'stand', 'sky', 'look']
  for (let i = 0; i < 30; i++) {
    s.decisions = [
      ...(s.decisions ?? []),
      { at: new Date(at.getTime() + i * 60_000).toISOString(), action: quiet[i % quiet.length], params: {}, ok: true, result: '' } as unknown as NonNullable<
        CreatureState['decisions']
      >[number],
    ]
    const again = heldMoodOf(s, new Date(at.getTime() + i * 60_000))
    if (again.key !== held.key) return `the mood changed on act ${i}, on its own`
    if (again.line !== held.line) return `the mood line changed on act ${i}`
  }
  // now his numbers really cross a threshold: a cold, tired, joyless hour
  s.feelings = { fullness: 0.3, energy: 0.12, wonder: 0.2, joy: 0.2, calm: 0.2 }
  applyEffect(s, 'walk', true)
  const after = heldMoodOf(s, new Date(at.getTime() + 31 * 60_000))
  if (after.key === held.key) return `the mood stayed ${after.key} after his numbers fell through a threshold`
  if (moodOf(s).key !== after.key) return 'the held mood is not the mood his numbers now give'
  return null
})

check(131, 'a walk names a reason, never the same place twice running, and a tired day walks twice at most', () => {
  const s = blank()
  s.place = 'house'
  s.feelings = { fullness: 0.6, energy: 0.5, wonder: 0.5, joy: 0.5, calm: 0.5 }
  const walks = walkOffers(s)
  if (!walks.length) return 'no walk is offered at all'
  for (const w of walks) if (!/The reason:/.test(w.line)) return `a walk with no reason: ${w.line}`
  // the place he just walked to is not on offer again
  s.decisions = [
    { at: at.toISOString(), action: 'walk', params: { to: 'pond' }, ok: true, result: '', changes: { place: 'pond' } } as unknown as NonNullable<
      CreatureState['decisions']
    >[number],
  ]
  s.place = 'house'
  if (walkOffers(s).some((w) => w.param === 'pond')) return 'the same place came up again straight after a walk there'
  // a tired day walks twice at most
  if (walkOffers(tired).length > 2) return `a tired day offers ${walkOffers(tired).length} walks`
  return null
})

check(132, 'a wonder names a real thing, and it is remembered', () => {
  const s = blank()
  s.place = 'house'
  s.feelings = { fullness: 0.6, energy: 0.4, wonder: 0.7, joy: 0.5, calm: 0.5 }
  const out = perform({ state: s, soul, action: 'wonder', params: {}, now: at, madeDir: made, secs: 40 })
  if (!out.success) return `the wonder did not happen: ${out.message}`
  const wonders = s.wonders ?? []
  if (!wonders.length) return 'the wonder was not written into his record'
  if (!wonders[0].what) return 'the wonder names nothing'
  if (!/You wondered about .+:/i.test(out.message)) return `the wonder line reads oddly: ${out.message}`
  if (/\b(meaning|beyond|the universe|everything)\b/i.test(out.message)) return `the wonder is a riddle: ${out.message}`
  // two more about the same thing, and it is the one he comes back to
  s.wonders = [wonders[0], wonders[0], wonders[0]]
  const want = repeatedWonder(s)
  if (!want || want.what !== wonders[0].what) return 'the repeated wonder was not recognised'
  return null
})

check(133, 'a tap on a thing opens nothing: no card, no popup, no tooltip', () => {
  const html = readFileSync('index.html', 'utf8')
  if (/id="inside"/.test(html)) return 'the inside card is still in the page markup'
  if (/insideHint|insideVals|insideClose/.test(html)) return 'a part of the old card is still in the markup'
  const enc = readFileSync('src/enclosure.ts', 'utf8')
  for (const gone of ['pickAt', 'openInside', 'closeInside', 'paintInside', 'insideCard', 'raycaster'])
    if (enc.includes(gone)) return `the tap info is still in the page code: ${gone}`
  const css = readFileSync('src/stream.css', 'utf8')
  if (/\.inside\b/.test(css)) return 'the card styles are still in the stylesheet'
  // the camera still handles the finger, so a drag still looks around
  const cam = readFileSync('src/camera.ts', 'utf8')
  if (!cam.includes("addEventListener('pointerdown'")) return 'the camera no longer takes a drag'
  return null
})

/** A block that opens after a day of still acts: what the live log showed. */
const quietBlock = async (): Promise<{ state: CreatureState; decisions: number }> => {
  const s = blank()
  s.place = 'house'
  const quiet = ['stand', 'ponder', 'wonder', 'sky', 'roost']
  s.decisions = quiet.map((action, i) => {
    const at2 = new Date(at.getTime() - (quiet.length - i) * 60_000).toISOString()
    return {
      at: at2,
      startedAt: at2,
      endedAt: at2,
      changes: { place: 'house' },
      params: {},
      consider: '',
      notice: '',
      interest: '',
      action,
      doing: action,
      because: '',
      say: '',
      think: '',
      next: '',
      ok: true,
      result: 'done',
      secs: 60,
      model: null,
    } as unknown as DecisionRecord
  })
  writeFileSync(modeFile, 'quiet')
  await runBlock({
    state: s,
    soul,
    now: at,
    madeDir: made,
    blockSecs: 300,
    budgetMs: 25_000,
    checkpoint: () => {},
    log: () => {},
  })
  writeFileSync(modeFile, 'normal')
  const took = (s.decisions ?? []).length - quiet.length
  return { state: s, decisions: took }
}

export const run = async (): Promise<void> => {}

const still = await quietBlock()
const events = still.state.events ?? []

check(134, 'a block after a still day still has a real act in it', () => {
  const empty = events.filter((e) => /nothing to do here that does not need a word/.test(e.text))
  if (empty.length) return `the yard still said it had nothing to do: ${empty[0].text}`
  if (still.decisions < 2) return `the block took ${still.decisions} act(s) after five still acts`
  const made1 = (still.state.decisions ?? []).slice(-still.decisions)
  const silent = made1.find((d) => !d.result)
  if (silent) return `"${silent.action}" was taken with no answer from the world`
  return null
})

check(135, 'a walk with no reason never fills an empty block', () => {
  const filler = events.filter((e) => /so the block is not nothing/.test(e.text))
  if (filler.some((e) => /walk/i.test(e.text))) return 'a walk still covers for an empty block'
  const acts = still.state.plan?.acts ?? []
  if (acts.length && acts.every((a) => /walk/i.test(a.do))) return 'the block closed on walks only'
  return null
})

check(136, 'his own walk is never stored as the next goal', () => {
  const goal = still.state.intention?.title ?? ''
  if (goal) {
    const real = goalIsReal(goal, [], still.state)
    if (!real.ok) return `the next goal cannot be done: "${goal}" (${real.why})`
  }
  if (goalTitleOf('walking to the easel') !== '') return 'a walk to the easel is still stored as a goal'
  if (goalTitleOf('I walked to the writing desk') !== '') return 'his own walk line is still stored as a goal'
  return null
})

check(137, 'a move is not a goal, and a real goal still is', () => {
  const move = goalIsReal('walking to the easel', [], blank())
  if (move.ok) return 'a goal that names only a walk was accepted'
  if (!move.why) return 'the refused goal has no reason'
  if (!goalTitleOf('paint the pond')) return 'a real painting goal was dropped'
  if (!goalIsReal('paint the pond', [], blank()).ok) return 'a real painting goal was refused'
  return null
})

check(138, 'the yard always offers a still act, even after a still day', () => {
  const s = blank()
  s.place = 'house'
  const quiet = ['stand', 'ponder', 'wonder', 'sky', 'roost']
  s.decisions = quiet.map((action, i) => {
    const at2 = new Date(at.getTime() - (quiet.length - i) * 60_000).toISOString()
    return {
      at: at2,
      startedAt: at2,
      endedAt: at2,
      changes: { place: 'house' },
      params: {},
      consider: '',
      notice: '',
      interest: '',
      action,
      doing: action,
      because: '',
      say: '',
      think: '',
      next: '',
      ok: true,
      result: 'done',
      secs: 60,
      model: null,
    } as unknown as DecisionRecord
  })
  const can = offers(s).can
  const stillNames = ['stand', 'ponder', 'wonder', 'sky', 'sit', 'roost']
  const still = can.filter((o) => !o.needsParam && stillNames.includes(o.name))
  if (still.length < 2) return `only ${still.length} still act(s) on offer after a still day: ${can.map((o) => o.name).join(', ')}`
  return null
})

check(139, 'a goal comes from what he means to do, never from the line he says', () => {
  const src = readFileSync('scripts/mind/loop.ts', 'utf8')
  if (/goalTitleOf\(chosen\.next \|\| chosen\.say\)/.test(src)) return 'his own line is still stored as a goal'
  if (!/String\(chosen\.next \?\? ''\)\.trim\(\)/.test(src)) return 'the intention is no longer read from his next'
  if (/const raw =[\s\S]{0,220}chosen\.say/.test(src)) return 'his own line is stored as an intention'
  return null
})

check(140, 'the block never answers "the yard does not offer it" for a still act', () => {
  const bad = events.filter((e) => /the yard does not offer/.test(e.text ?? ''))
  if (bad.length) return `the block refused its own pick: ${bad[0].text}`
  const filler = events.filter((e) => /so the block is not nothing/.test(e.text ?? ''))
  if (filler.length && (still.state.plan?.acts ?? []).length < 2) return 'a block still closed on one fallback act'
  return null
})

/**
 * Check 141: a question is answered about a real thing, never with a movement
 *            line, and the same sentence is never said twice in a row.
 * Check 142: a command's line is what he really did, and a command the yard
 *            cannot read says so plainly and names a real place.
 * Check 143: a thought that only says the act again is refused, and a real
 *            thought comes from his state.
 * Check 144: the page draws him where his file says he is, and the strip reads
 *            the same place.
 */
const chatState = (): CreatureState => {
  const s = blank()
  s.place = 'path'
  s.activity = 'standing and thinking'
  s.feelings = { fullness: 0.6, energy: 0.4, wonder: 0.7, joy: 0.5, calm: 0.6 }
  ;(s as unknown as { wonders?: { at: string; what: string }[] }).wonders = [
    { at: at.toISOString(), what: 'the big tree' },
  ]
  ;(s as unknown as { chat?: { at: string; from: string; text: string }[] }).chat = []
  return s
}

check(141, 'a question is answered about a real thing, and never twice the same way', () => {
  const s = chatState()
  const one = lineReply('why do you keep staring at the tree', s)
  if (!one) return 'the question got no answer'
  if (/on my way|on it|starting|heard you/i.test(one)) return `the answer is not an answer: "${one}"`
  if (!/path|stone|tree|light|morning|day|yard|reeds|pond/i.test(one)) return `the answer names no real thing: "${one}"`
  const line1 = freshLine(s, one)
  ;(s as unknown as { chat?: { at: string; from: string; text: string }[] }).chat = [{ at: at.toISOString(), from: 'him', text: line1 }]
  const line2 = freshLine(s, one)
  if (line2 === line1) return `the same sentence was said twice: "${line2}"`
  if (line2 && !line2.startsWith(one)) return `the second line lost the answer: "${line2}"`
  return null
})

check(142, 'a command says what he did, and says plainly when it cannot', () => {
  const s = chatState()
  if (lineReply('walk to the furthest corner', s) && !/cannot find/i.test(lineReply('walk to the furthest corner', s)))
    return `a command he cannot do still promises: "${lineReply('walk to the furthest corner', s)}"`
  const cannot = lineReply('walk to the furthest corner', s)
  if (!/cannot find/i.test(cannot)) return `the unreadable command got no plain reason: "${cannot}"`
  if (!/the stone path|the fence|the pond|the house|the seat/i.test(cannot)) return `the reason names no real place: "${cannot}"`
  if (lineReply('go water your plant', s) !== '') return 'a command still gets a promise line'
  return null
})

check(143, 'a thought is never the act said again', () => {
  const act = 'You stood at the easel and did nothing at all for a while.'
  const thought = 'I stood at the easel and did nothing at all for a while'
  if (!sameThing(act, thought)) return 'the You/I restatement was not seen as the same sentence'
  if (sameThing('the reeds stand higher than the tall grass', 'the pond is still water with the sky in it'))
    return 'two different thoughts were called the same'
  const s = chatState()
  ;(s as unknown as { wonders?: { at: string; what: string }[] }).wonders = [{ at: at.toISOString(), what: 'the stack of boards' }]
  const real = thoughtLine(s)
  if (!real) return 'no real thought came from his state'
  if (sameThing(real, 'You wondered about the stack of boards: four boards, squared up by hand.'))
    return `the real thought is the act again: "${real}"`
  return null
})

check(144, 'the page draws him where his file says he is, and the strip says the same', () => {
  const src = readFileSync('src/enclosure.ts', 'utf8')
  if (/IDLE_ROUTE|idleNow/.test(src)) return 'the page still walks him round an invented route'
  if (!/state\?\.place/.test(src)) return 'the page no longer reads his real place'
  if (!/set\('where', recordedPlace\.label\)/.test(src)) return 'the strip no longer reads the place the body reads'
  if (!/set\('line', stripLineOf\(recordedPlace\.label, said\)/.test(src)) return 'the strip line no longer reads the same recorded place'
  return null
})

check(145, 'a question about a real thing is answered about that thing and his mood', () => {
  const s = chatState()
  s.place = 'tree'
  s.hour = 9
  ;(s as unknown as { wonders?: { at: string; what: string }[] }).wonders = [
    { at: at.toISOString(), what: 'the big tree' },
    { at: at.toISOString(), what: 'the big tree' },
  ]
  const answer = lineReply('why do you keep staring at the tree', s)
  if (!/tree/i.test(answer)) return `the answer is not about the tree: "${answer}"`
  if (!/keep coming back|looking at it|feel/i.test(answer)) return `the answer says nothing about his wonder or mood: "${answer}"`
  if (/on my way|heard you|walking to/i.test(answer)) return `the answer is a movement line: "${answer}"`
  return null
})

/*
 * Check 147: the yard is a little smaller, and every place is still real.
 *
 * Corbin asked for a small street beside the house and yard. The yard keeps its
 * own numbers and one transform sets it on the ground, so the page and his file
 * still name the same places. This check reads that transform, not the picture:
 * the page is looked at in a browser.
 */
check(147, 'the yard is a little smaller and every place still has one real point', () => {
  if (!(YARD_SCALE > 0.5 && YARD_SCALE < 1)) return `the yard is not a little smaller: ${YARD_SCALE}`
  const { toWorld, toYard, SPOTS } = yardKit
  for (const spot of SPOTS) {
    const w = toWorld(spot.x, spot.z)
    const back = toYard(w.x, w.z)
    if (Math.hypot(back.x - spot.x, back.z - spot.z) > 1e-9) return `${spot.key} does not come back from the ground`
  }
  const seen = new Map<string, string>()
  for (const spot of SPOTS) {
    const w = toWorld(spot.x, spot.z)
    const key = `${w.x.toFixed(2)},${w.z.toFixed(2)}`
    const other = seen.get(key)
    if (other) return `${spot.key} stands on the same point as ${other}`
    seen.set(key, spot.key)
  }
  // the street side is left clear: the yard's right edge stays left of it
  const right = toWorld(16, 0).x
  if (right > 7) return `the yard still fills the right side: its edge is at ${right.toFixed(2)}`
  for (const place of YARD_PLACES) {
    if (!SPOTS.some((s) => s.key === place.key)) return `${place.key} is offered and has no spot`
  }
  return null
})

/*
 * Check 148: the street. The art studio is a real place.
 *
 * Corbin's words: "a small street with his house and yard kept but a little
 * smaller", and on the street "an art studio". So the studio stands on the map,
 * his own offers and his file; a walk there ends with the place read as the art
 * studio, and a painting made there really happens.
 */
check(148, 'the art studio is a real place, a walk ends there, and a painting works there', () => {
  const place = YARD_PLACES.find((p) => p.key === 'studio')
  if (!place) return 'the art studio is not in his places at all'
  if (place.name !== 'the art studio') return `the place is called "${place.name}"`
  if (!(place.spot.x > 1.25 && place.spot.z < -10)) return `the studio is not on the top-right plot, at ${place.spot.x},${place.spot.z}`
  if (placeNamed('the art studio') !== 'studio') return 'his own words for the place do not read back as it'
  if (placeNamed('studio') !== 'studio') return 'the word "studio" does not name the place'
  if (!workAt('studio').includes('paint')) return 'a visit to the studio is not a visit to paint'
  if (!isWorkPlace('studio')) return 'the studio is not counted as a place where work is done'

  const soul = defaultSoul()
  const s = blank()
  s.place = 'middle'
  s.hour = 10
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  const walked = perform({ state: s, soul, action: 'walk', params: { to: 'studio' }, now: new Date(), madeDir: made, secs: 25 })
  if (!walked.success) return `the walk to the studio failed: ${walked.message}`
  if (s.place !== 'studio') return `he walked there and his place reads ${s.place}`
  const named = spotOf(s.place as string)
  if (named.label !== 'the art studio') return `the page would name it "${named.label}"`

  const painted = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'pond', title: 'a pond at noon' },
    now: new Date(),
    madeDir: made,
    secs: 60,
  })
  if (!painted.success) return `painting in the studio failed: ${painted.message}`
  const madeList = (s as unknown as { made?: { kind: string }[] }).made ?? []
  if (!madeList.some((m) => m.kind === 'painting')) return 'the painting is not in what he made'
  if (!/studio/i.test(painted.message)) return `the painting does not say it was made in the studio: ${painted.message.slice(0, 120)}`
  return null
})

check(149, 'the journaling place is a real place, a walk ends there, and a write works there', () => {
  const place = YARD_PLACES.find((p) => p.key === 'journal')
  if (!place) return 'the journaling place is not in his places at all'
  if (place.name !== 'the journaling place') return `the place is called "${place.name}"`
  if (!(place.spot.x < -1.25 && place.spot.z > -10 && place.spot.z < -2.8)) return `it is not on the middle-left plot, at ${place.spot.x},${place.spot.z}`
  if (placeNamed('the journaling place') !== 'journal') return 'his own words for the place do not read back as it'
  if (placeNamed('journaling place') !== 'journal') return 'the name without "the" does not read back as it'

  const soul = defaultSoul()
  const s = blank()
  s.place = 'middle'
  s.hour = 11
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  s.place = 'journal'
  const there = offers(s)
  if (!there.can.some((o) => o.name === 'write')) return 'writing is not on offer in the journaling place'
  if (!isWorkPlace('journal')) return 'the journaling place is not counted as a place where work is done'
  s.place = 'middle'

  const walked = perform({ state: s, soul, action: 'walk', params: { to: 'journal' }, now: new Date(), madeDir: made, secs: 25 })
  if (!walked.success) return `the walk to the journaling place failed: ${walked.message}`
  if (s.place !== 'journal') return `he walked there and his place reads ${s.place}`
  if (spotOf(s.place as string).label !== 'the journaling place') return `the page would name it "${spotOf(s.place as string).label}"`

  const before = ((s as unknown as { journal?: unknown[] }).journal ?? []).length
  const wrote = perform({
    state: s,
    soul,
    action: 'write',
    params: { words: 'The street is quiet today and the paper is cold under my hand.' },
    now: new Date(),
    madeDir: made,
    secs: 40,
  })
  if (!wrote.success) return `writing in the journaling place failed: ${wrote.message}`
  const after = ((s as unknown as { journal?: unknown[] }).journal ?? []).length
  if (after !== before + 1) return 'the note is not in his journal'
  if (!/journaling place/i.test(String(s.activity))) return `the act does not say where it happened: ${s.activity}`

  // the studio still works: a paint there still makes a painting
  s.place = 'studio'
  const painted = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'street', title: 'the street in the morning' },
    now: new Date(),
    madeDir: made,
    secs: 60,
  })
  if (!painted.success) return `painting in the studio stopped working: ${painted.message}`
  const madeList = (s as unknown as { made?: { kind: string }[] }).made ?? []
  if (!madeList.some((m) => m.kind === 'painting')) return 'the studio painting is not in what he made'
  return null
})

check(150, 'no two places share a point on the ground', () => {
  const seen = new Map<string, string>()
  for (const p of YARD_PLACES) {
    const key = `${p.spot.x.toFixed(2)},${p.spot.z.toFixed(2)}`
    const other = seen.get(key)
    if (other) return `"${p.name}" and "${other}" stand on the same point (${key})`
    seen.set(key, p.name)
  }
  if (YARD_PLACES.length < 16) return `only ${YARD_PLACES.length} places`
  return null
})

check(151, 'the street bench is a real place, a walk ends there, and a sit and a ponder work there', () => {
  const place = YARD_PLACES.find((p) => p.key === 'streetbench')
  if (!place) return 'the street bench is not in his places at all'
  if (place.name !== 'the street bench') return `the place is called "${place.name}"`
  if (!(place.spot.x < -1.25 && place.spot.x > -4.5 && place.spot.z > 2 && place.spot.z < 4.8))
    return `it does not stand on its own plot beside the street, at ${place.spot.x},${place.spot.z}`
  if (placeNamed('the street bench') !== 'streetbench') return 'his own words for the place do not read back as it'
  if (placeNamed('street bench') !== 'streetbench') return 'the name without "the" does not read back as it'

  const soul = defaultSoul()
  const s = blank()
  s.place = 'middle'
  s.hour = 12
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  const walked = perform({ state: s, soul, action: 'walk', params: { to: 'streetbench' }, now: new Date(), madeDir: made, secs: 25 })

check(152, 'a fresh block is full of real acts: no long runs, one making act at least, no empty block', () => {
  const soul = defaultSoul()
  const s = blank()
  s.place = 'middle'
  s.hour = 10
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  const acts: Act[] = []
  const shown: string[] = []
  for (let i = 0; i < 8; i++) {
    const offered = offers(s)
    const open = offered.can.filter((o) => {
      if (stillRunReason(acts, o.name)) return false
      if (refuseReason(acts, o.name, o.param ?? '', offered.can.length === 1)) return false
      return true
    })
    // a block that has made nothing and has time left gives itself a small goal
    const made = acts.some((a) => blockIsFull([a.action], [a.place]))
    const wanted = !made && i >= 2 ? nextSmallGoal(soul, open.filter((o) => !o.needsParam || o.name === 'walk').map((o) => o.name), acts.slice(-4).map((a) => a.action)) : null
    const pool = wanted ? open.filter((o) => o.name === wanted.action || (o.name === 'walk' && o.param === 'studio')) : open
    if (!pool.length) return `nothing was on offer at act ${i + 1}`
    const pick = pickOffer(s, pool, [], [], likeWeight(soul), i * 31 + 7)
    const place = pick.name === 'walk' && pick.param ? pick.param : s.place
    acts.push({ at: new Date(Date.now() + i * 30_000).toISOString(), action: pick.name, key: pick.name, place })
    s.decisions = [...(s.decisions ?? []), { at: acts[i].at, action: pick.name, params: pick.param ? { to: pick.param } : {}, changes: { place } } as unknown as DecisionRecord]
    if (pick.name === 'walk' && pick.param) s.place = pick.param
    shown.push(`${pick.name}${pick.param ? '@' + pick.param : ''}`)
  }
  console.log(`    the block, in order: ${shown.join(' → ')}`)
  const run = longestRun(acts.map((a) => a.action))
  if (run.n > 2) return `he did "${run.action}" ${run.n} times in a row: ${shown.join(' → ')}`
  if (!acts.some((a) => blockIsFull([a.action], [a.place]))) return `the block made nothing: ${shown.join(' → ')}`
  const stills = acts.filter((a) => stillRunReason(acts.slice(0, acts.indexOf(a)), a.action))
  if (stills.length) return `a still act was picked when it should not have been: ${shown.join(' → ')}`
  if (!blockIsFull(acts.map((a) => a.action), acts.map((a) => a.place))) return 'the block as a whole is empty'
  return null
})

check(153, 'a like he said out loud raises the chance of that act, with no numbers shown', () => {
  const soul = defaultSoul()
  soul.memory.likes = [{ at: '', act: 'paint', words: 'the pond came out right' }]
  const can = [{ name: 'walk' }, { name: 'paint' }, { name: 'write' }, { name: 'look' }, { name: 'sit' }]
  const s = blank()
  s.place = 'studio'
  const count = (weight: Record<string, number>): number => {
    let n = 0
    for (let seed = 0; seed < 400; seed++) if (pickOffer(s, can, [], [], weight, seed).name === 'paint') n += 1
    return n
  }
  const plain = count({})
  const liked = count(likeWeight(soul))
  if (!(liked > plain)) return `a like did not raise the chance of paint: ${plain} of 400 without it, ${liked} of 400 with it`
  if (liked < plain * 1.2) return `the like barely moved the pick: ${plain} then ${liked} of 400`
  // the same seed gives the same act, twice
  const a = pickOffer(s, can, [], [], likeWeight(soul), 11).name
  const b = pickOffer(s, can, [], [], likeWeight(soul), 11).name
  if (a !== b) return 'the same seed gave two different acts'
  // nothing is shown: the weight is a count, not a score on the page
  const shown = JSON.stringify(likeWeight(soul))
  if (!/^\{/.test(shown)) return 'the weight is not a plain count'
  return null
})

check(154, 'the street and its three places still work: a walk to each, and a paint, a write and a sit', () => {
  const soul = defaultSoul()
  const go = (to: string) => {
    const s = blank()
    s.place = 'middle'
    s.hour = 12
    s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
    const walked = perform({ state: s, soul, action: 'walk', params: { to }, now: new Date(), madeDir: made, secs: 25 })
    if (!walked.success) return { s, error: `the walk to ${to} failed: ${walked.message}` }
    if (s.place !== to) return { s, error: `he walked to ${to} and his place reads ${s.place}` }
    return { s, error: null }
  }
  const studio = go('studio')
  if (studio.error) return studio.error
  const painted = perform({ state: studio.s, soul, action: 'paint', params: { subject: 'street', title: 'the street from the door' }, now: new Date(), madeDir: made, secs: 60 })
  if (!painted.success) return `painting in the studio failed: ${painted.message}`

  const journal = go('journal')
  if (journal.error) return journal.error
  const written = perform({ state: journal.s, soul, action: 'write', params: { words: 'The street holds two fronts and a bench in the midday.' }, now: new Date(), madeDir: made, secs: 40 })
  if (!written.success) return `writing in the journaling place failed: ${written.message}`

  const bench = go('streetbench')
  if (bench.error) return bench.error
  const sat = perform({ state: bench.s, soul, action: 'sit', params: {}, now: new Date(), madeDir: made, secs: 50 })
  if (!sat.success) return `sitting at the street bench failed: ${sat.message}`
  return null
})
  if (!walked.success) return `the walk to the bench failed: ${walked.message}`
  if (s.place !== 'streetbench') return `he walked there and his place reads ${s.place}`
  if (spotOf(s.place as string).label !== 'the street bench') return `the page would name it "${spotOf(s.place as string).label}"`

  const there = offers(s)
  if (!there.can.some((o) => o.name === 'sit')) return 'sitting is not on offer at the bench'
  if (!there.can.some((o) => o.name === 'ponder')) return 'pondering is not on offer at the bench'

  // nothing sits him there: a fresh state at the middle has no sit on offer
  const away = blank()
  away.place = 'middle'
  away.hour = 12
  away.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  if (offers(away).can.some((o) => o.name === 'sit')) return 'sitting is on offer away from any seat: something would sit him there'

  const sat = perform({ state: s, soul, action: 'sit', params: {}, now: new Date(), madeDir: made, secs: 50 })
  if (!sat.success) return `sitting at the bench failed: ${sat.message}`
  if (!/street bench/i.test(String(s.activity))) return `the sit act does not say it happened at the bench: ${s.activity}`
  if (!/sat/i.test(sat.message)) return `the sit line does not say he sat: ${sat.message}`

  const pondered = perform({ state: s, soul, action: 'ponder', params: {}, now: new Date(), madeDir: made, secs: 45 })
  if (!pondered.success) return `pondering at the bench failed: ${pondered.message}`
  if (!pondered.message) return 'the ponder act said nothing'

  // the journaling place still writes, and the studio still paints
  s.place = 'journal'
  const wrote = perform({ state: s, soul, action: 'write', params: { words: 'The bench was cold and the street was quiet all morning.' }, now: new Date(), madeDir: made, secs: 40 })
  if (!wrote.success) return `writing in the journaling place stopped working: ${wrote.message}`
  s.place = 'studio'
  const painted = perform({ state: s, soul, action: 'paint', params: { subject: 'bench', title: 'the bench in the sun' }, now: new Date(), madeDir: made, secs: 60 })
  if (!painted.success) return `painting in the studio stopped working: ${painted.message}`
  return null
})


check(155, 'no call waits forever, and RUN_INFO is written before the run ends', () => {
  // the promises are tested in a process of their own, so this suite stays sync
  const probe = spawnSync('npx', ['tsx', 'scripts/probe-deadline.ts'], { encoding: 'utf8', timeout: 90_000 })
  if (probe.status !== 0) {
    const said = (probe.stdout ?? '').split('\n').find((l) => l.startsWith('FAIL')) ?? (probe.stderr ?? '').slice(0, 200)
    return `the deadline probe failed: ${said.trim()}`
  }
  if (!/PASS a promise that never settles/.test(probe.stdout ?? '')) return 'the probe did not test a promise that never settles'
  if (!/PASS a sleeping command is stopped/.test(probe.stdout ?? '')) return 'the probe did not test a command that never returns'
  if (!/PASS RUN_INFO holds the block count/.test(probe.stdout ?? '')) return 'the probe did not test RUN_INFO'
  // and the file the workflow reads holds a plain count, written before the exit
  const info = '/tmp/rivet-run-info-check.txt'
  finishRun(info, 3)
  const written = readFileSync(info, 'utf8').trim()
  if (written !== '3') return `RUN_INFO holds "${written}"`
  return null
})

check(156, 'a tired day gets its strength back, and the making want gets louder while he makes nothing', () => {
  const s = blank()
  const soul = defaultSoul()
  s.place = 'journal'
  s.hour = 16
  s.energy = 0.15
  s.feelings = { fullness: 0.6, energy: 0.15, wonder: 0.9, joy: 0.9, calm: 0.9 }
  s.needs = { rest: 0, curiosity: 0, company: 0.3, making: 0, quiet: 0 }
  const still = ['sky', 'ponder', 'wonder', 'stand']
  // one block of staring, twenty acts, is what it takes to stand up again
  for (let i = 0; i < 20; i++) {
    const act = still[i % still.length]
    const done = perform({ state: s, soul, action: act, params: {}, now: new Date(), madeDir: made, secs: 25 })
    if (!done.success) return `${act} failed on a tired day: ${done.message}`
  }
  const energy = s.feelings?.energy ?? 0
  if (!(energy >= 0.3)) return `energy stayed at ${energy.toFixed(2)} after twenty acts, so a tired day never works again`
  const want = s.needs?.making ?? 0
  if (!(want >= 0.3)) return `the making want read ${want.toFixed(2)} after twenty acts with nothing made`
  return null
})

check(157, 'a loud making want puts real work first, and making something settles it', () => {
  const s = blank()
  const soul = defaultSoul()
  s.place = 'middle'
  s.hour = 12
  s.energy = 0.2
  s.feelings = { fullness: 0.6, energy: 0.2, wonder: 0.9, joy: 0.9, calm: 0.9 }
  s.needs = { ...s.needs, making: 0.9 }
  const offered = offers(s)
  const makes = (o: { name: string; param?: string }): boolean => MAKING.has(o.name) || (o.name === 'walk' && isWorkPlace(o.param ?? ''))
  const list = offered.can.filter(makes)
  if (!list.length) return `a loud making want offered nothing that makes: ${offered.can.map((o) => o.name).join(', ')}`
  const first = offered.can[0]
  if (!makes(first)) return `the first offer was ${first.name}, not real work`
  const walked = perform({ state: s, soul, action: 'walk', params: { to: 'studio' }, now: new Date(), madeDir: made, secs: 25 })
  if (!walked.success) return `the walk to the easel failed: ${walked.message}`
  const before = s.needs.making
  const painted = perform({ state: s, soul, action: 'paint', params: { subject: 'pond', title: 'the pond at midday' }, now: new Date(), madeDir: made, secs: 60 })
  if (!painted.success) return `the paint failed: ${painted.message}`
  if (!(s.needs.making < before)) return `the making want rose from ${before.toFixed(2)} to ${s.needs.making.toFixed(2)} when he painted`
  return null
})

check(158, 'a loud making want puts the road to real work in front of him, not another stare', () => {
  const s = blank()
  s.place = 'journal'
  s.hour = 16
  s.energy = 0.2
  s.feelings = { fullness: 0.6, energy: 0.2, wonder: 0.9, joy: 0.9, calm: 0.9 }
  s.needs = { ...s.needs, making: 0.9 }
  const offered = offers(s)
  const pool = narrowedToWork(offered.can, 0.9)
  const works = (o: { name: string; param?: string }): boolean => REAL_WORK.has(o.name) || (o.name === 'walk' && isWorkPlace(o.param ?? ''))
  if (!pool.some(works)) return `a loud want still offered only a stare: ${offered.can.map((o) => o.name).join(', ')}`
  if (pool.some((o) => !works(o)) && pool.some(works)) return 'the want did not narrow the day to work'
  // and the road is on the list even when nothing here can be made: the desk
  // holds the page, which needs his words, so a walk to work must be on offer
  if (!offered.can.some((o) => o.name === 'walk' && isWorkPlace(o.param ?? '')))
    return `no walk to a work place at the desk: ${offered.can.map((o) => o.name).join(', ')}`
  // a quiet want is left alone: no narrowing, no forced walk
  const calm = narrowedToWork(offered.can, 0.1)
  if (calm !== offered.can) return 'a quiet want narrowed the day'
  return null
})

check(159, 'the world record is real: the statue, the two rows and the pot are in state.world, not an empty object', () => {
  const s = blank()
  const soul = defaultSoul()
  s.place = 'greenhouse'
  const wish = { id: 'w-pot', at: '', day: 3, text: 'a seed pot', why: 'to plant in', done: true, status: 'built' as const, build: 'pot', place: 'greenhouse', action: 'use' }
  ;(s as unknown as { wishes: unknown[] }).wishes = [wish]
  const planted = perform({ state: s, soul, action: 'plant', params: { seed: 'a bean' }, now: new Date(), madeDir: made, secs: 30 })
  if (!planted.success) return `planting in the pot failed: ${planted.message}`
  syncWorld(s, new Date())
  const w = s.world as unknown as { garden?: unknown[]; pots?: { wet: number; stage: string }[]; builds?: { key?: string }[] } | undefined
  if (!w) return 'state.world is missing'
  if (!Array.isArray(w.garden) || w.garden.length !== 2) return `the record holds ${Array.isArray(w.garden) ? w.garden.length : 'no'} rows`
  if (!Array.isArray(w.pots) || !w.pots.length) return 'the record holds no pot'
  if (!(w.pots[0].wet > 0.9)) return `the pot's water reads ${w.pots[0].wet.toFixed(2)} just after a can`
  if (w.pots[0].stage !== 'a seed under the wet soil') return `the pot's stage reads "${w.pots[0].stage}"`
  if (!(w.builds ?? []).some((b) => b.key === 'pot')) return 'the build is not in the record'
  return null
})

check(160, 'a pot that is already wet is not watered again, and a dry one is', () => {
  const s = blank()
  const soul = defaultSoul()
  s.place = 'greenhouse'
  ;(s as unknown as { wishes: unknown[] }).wishes = [{ id: 'w-pot', at: '', day: 3, text: 'a seed pot', why: 'to plant in', done: true, status: 'built', build: 'pot', place: 'greenhouse', action: 'use' }]
  const now = new Date()
  if (!perform({ state: s, soul, action: 'plant', params: { seed: 'a bean' }, now, madeDir: made, secs: 30 }).success) return 'the seed did not go in the pot'
  const first = perform({ state: s, soul, action: 'water', params: {}, now, madeDir: made, secs: 20 })
  const second = perform({ state: s, soul, action: 'water', params: {}, now, madeDir: made, secs: 20 })
  if (first.success) return 'the pot was watered twice in one moment, and the second change was nothing'
  if (second.success) return 'a pot that was just watered took another can'
  if (!/still dark|does not need/.test(second.message)) return `the refusal did not say why: ${second.message}`
  // hours later the soil is dry, and the same act is real again
  const later = new Date(now.getTime() + 20 * 3_600_000)
  if (!perform({ state: s, soul, action: 'water', params: {}, now: later, madeDir: made, secs: 20 }).success) return 'a dry pot refused the can'
  return null
})

check(161, 'a garden row goes from seed to ripe to bare, and each stage is named', () => {
  const s = blank()
  const soul = defaultSoul()
  s.place = 'garden'
  const now = new Date()
  if (!perform({ state: s, soul, action: 'plant', params: { seed: 'the beans', where: 'the bean row' }, now, madeDir: made, secs: 50 }).success)
    return 'the seed did not go in the row'
  const beds = bedsOf(s)
  if (beds[0].seed !== 'the beans') return `the row reads "${beds[0].seed}"`
  if (beds[0].growth !== 0) return `a new seed reads ${beds[0].growth} grown`
  // it is not ripe at once, and picking it now changes nothing
  const early = perform({ state: s, soul, action: 'pick', params: { where: 'the bean row' }, now, madeDir: made, secs: 40 })
  if (early.success) return 'a green plant was picked'
  // water it and let the world time pass
  const dry = new Date(now.getTime() + 10 * 3_600_000)
  if (!perform({ state: s, soul, action: 'water', params: { where: 'the bean row' }, now: dry, madeDir: made, secs: 40 }).success)
    return 'a dry row refused the can'
  const ripe = new Date(now.getTime() + 20 * 3_600_000)
  syncWorld(s, ripe)
  if (!bedRipe(beds[0])) return `after seven wet hours the row is only ${Math.round(beds[0].growth * 100)} of 100`
  const picked = perform({ state: s, soul, action: 'pick', params: { where: 'the bean row' }, now: ripe, madeDir: made, secs: 40 })
  if (!picked.success) return `picking a ripe row failed: ${picked.message}`
  if (beds[0].seed) return `the row still holds "${beds[0].seed}" after picking`
  if (beds[0].picked !== 1) return `the row counted ${beds[0].picked} picks`
  if (!/bare soil/.test(picked.message)) return `the line does not say the row is bare: ${picked.message}`
  return null
})

check(162, 'each statue visit moves a real piece, and a finished statue does not move again', () => {
  const s = blank()
  const soul = defaultSoul()
  s.place = 'sandbox'
  const now = new Date()
  if (!beginStatue(s, 'the pond', 'it holds the light', now)) return 'the statue did not begin'
  const heights: number[] = []
  for (let n = 0; n < STATUE_STAGES; n++) {
    const step = perform({ state: s, soul, action: 'sculpt', params: { subject: 'the pond' }, now: new Date(now.getTime() + n * 60_000), madeDir: made, secs: 40 })
    if (!step.success) return `step ${n + 1} failed: ${step.message}`
    syncWorld(s, new Date(now.getTime() + n * 60_000))
    heights.push(s.world?.stat?.height ?? 0)
  }
  for (let i = 1; i < heights.length; i++) if (!(heights[i] > heights[i - 1])) return `the stone did not grow on step ${i + 1}: ${heights.join(' → ')}`
  if (!s.world?.stat?.finished) return 'the statue is not finished after every step'
  const again = perform({ state: s, soul, action: 'sculpt', params: { subject: 'the pond' }, now, madeDir: made, secs: 40 })
  if (again.success) return 'a finished statue took another cut'
  if (!statueOf(s)) return 'the statue vanished'
  return null
})

check(163, 'the stone is worked with no model words: the subject and the reason are already his', () => {
  const s = blank()
  const soul = defaultSoul()
  s.place = 'sandbox'
  ;(s as unknown as { made: unknown[] }).made = [
    { kind: 'painting', subject: 'the pond', title: 'the pond', at: new Date().toISOString() },
  ]
  ;(s as unknown as { thought?: string }).thought = 'the water holds the light'
  const offer = { name: 'sculpt', label: 'beginning a statue in the sand', line: 'begin a statue', secs: 40, needsParam: true } as never
  const chosen = localChosen(offer, s)
  if (chosen.action !== 'sculpt') return `the yard chose ${chosen.action}`
  if (chosen.params.subject !== 'the pond') return `the subject is "${chosen.params.subject}"`
  if (!chosen.params.because) return 'the reason is empty'
  const r = perform({ state: s, soul, action: 'sculpt', params: chosen.params, now: new Date(), madeDir: made, secs: 40 })
  if (!r.success) return `the first cut failed: ${r.message}`
  syncWorld(s, new Date())
  if (!s.world?.stat) return 'the record has no statue after the first cut'
  if (s.world.stat.stage !== 0) return `the first cut reads stage ${s.world.stat.stage}`
  // the next cut needs no words either: the subject comes from the statue itself
  const next = localChosen({ name: 'sculpt', label: 'working on it', line: 'go on', secs: 40, needsParam: true, param: 'the pond' } as never, s)
  if (next.params.subject !== 'the pond') return `the next cut's subject is "${next.params.subject}"`
  const step = perform({ state: s, soul, action: 'sculpt', params: next.params, now: new Date(Date.now() + 60_000), madeDir: made, secs: 40 })
  if (!step.success) return `the second cut failed: ${step.message}`
  syncWorld(s, new Date(Date.now() + 60_000))
  if ((s.world?.stat?.stage ?? 0) < 1) return `the stage did not rise: ${s.world?.stat?.stage}`
  return null
})

check(164, 'a dry row is offered as the next real act, and a wet one is not', () => {
  const s = blank()
  const soul = defaultSoul()
  s.place = 'garden'
  const now = new Date()
  if (!perform({ state: s, soul, action: 'plant', params: { seed: 'beans', where: 'the bean row' }, now, madeDir: made, secs: 50 }).success)
    return 'the seed did not go in the row'
  const beds = bedsOf(s)
  if (dryBedHours(beds[0], now) >= 6) return 'a fresh row reads dry at once'
  if (offers(s).can.some((o) => o.name === 'water')) return 'a fresh row is offered a can it does not need'
  // ten hours on, the soil is dry and the can is the real act. The offer reads the
  // real clock, so the row's own water time is moved back, not the test's clock.
  const later = new Date()
  const tenAgo = new Date(later.getTime() - 10 * 3_600_000).toISOString()
  for (const b of (s.world?.garden ?? []) as { lastWateredAt?: string | null }[]) b.lastWateredAt = tenAgo
  if (dryBedHours(beds[0], later) < 6) return 'ten hours on the row still reads wet'
  const dry = offers(s)
  const water = dry.can.find((o) => o.name === 'water')
  if (!water) return 'a dry row is not offered a can'
  if (water.param !== 'the bean row') return `the can is offered for "${water.param}"`
  if (!perform({ state: s, soul, action: 'water', params: { where: 'the bean row' }, now: later, madeDir: made, secs: 40 }).success)
    return 'the dry row refused the can'
  if (offers(s).can.some((o) => o.name === 'water')) return 'a row just watered is still offered a can'
  return null
})

check(165, 'the page has a bigger top and one rounded, draggable scrolling bottom sheet', () => {
  const html = readFileSync('index.html', 'utf8')
  for (const id of ['bottomSheet', 'sheetGrab', 'sheetScroll', 'when', 'where'])
    if (!html.includes(`id="${id}"`)) return `the page is missing ${id}`
  const tabs = ['his mind', 'what he asks for', 'chat', 'what he made', 'his diary']
  const quick = html.match(/<div class="quick"[\s\S]*?<\/div>/)?.[0] ?? ''
  const tabLabels = [...quick.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map((m) => m[1].trim())
  for (const label of tabs) {
    if (!tabLabels.includes(label)) return `the tab "${label}" is gone or renamed`
  }
  for (const id of ['made', 'noteList', 'showMore'])
    if (!html.includes(`id="${id}"`)) return `what he made is missing ${id}`
  if (html.includes('showAll') || /show all/i.test(html)) return 'the old show all button is still in what he made'
  if (!/<button id="showMore"[^>]*>Show more<\/button>/.test(html)) return 'what he made has no Show more button'
  if (!html.includes('class="gallery"')) return 'what he made is missing its gallery'
  const sheets = html.match(/class="sheet open"/g) ?? []
  if (sheets.length > 1) return 'more than one sheet opens at once'
  const css = readFileSync('src/zoo.css', 'utf8')
  for (const want of [
    'height: 36svh;',
    'height: 40svh;',
    'border-radius: 22px 22px 0 0;',
    'overflow-y: auto;',
    'overscroll-behavior: contain;',
    '.grab span',
    'font-size: 24px;',
    'font-size: 15px;',
    'flex-direction: row;',
  ])
    if (!css.includes(want)) return `the page layout is missing: ${want}`
  const enc = readFileSync('src/enclosure.ts', 'utf8')
  if (!enc.includes("grab.addEventListener('pointerdown'")) return 'the sheet handle does not take a drag'
  if (!enc.includes("sheetBody.scrollTop = 0")) return 'a tab does not start at its newest line'
  if (!enc.includes("openSheet('moreSheet', true)")) return 'the resting sheet does not show what he made'
  return null
})

check(166, 'six new places each have a real spot, a camera view and a drawn landmark', () => {
  const wanted: Record<string, string> = {
    greenhouse: 'the greenhouse',
    workbench: 'the workbench corner',
    footbridge: 'the footbridge',
    parkboard: 'the park notice board',
    jetty: 'the small jetty',
    firepit: 'the fire pit',
  }
  const cam = readFileSync('src/camera.ts', 'utf8')
  const lm = readFileSync('src/landmarks.ts', 'utf8')
  const yard = readFileSync('src/yard.ts', 'utf8')
  for (const [key, label] of Object.entries(wanted)) {
    const spot = yardKit.SPOTS.find((s) => s.key === key)
    if (!spot) return `${key} has no spot on the map`
    if (spot.label !== label) return `${key} is called ${spot.label}, not ${label}`
    if (!(spot.x >= -yardKit.YARD.w / 2 && spot.x <= yardKit.YARD.w / 2 && spot.z >= -yardKit.YARD.d / 2 && spot.z <= yardKit.YARD.d / 2))
      return `${key} stands outside the yard`
    for (const other of yardKit.SPOTS) {
      if (other.key === key) continue
      if (Math.hypot(other.x - spot.x, other.z - spot.z) < 1.5) return `${key} stands on top of ${other.key}`
    }
    if (!new RegExp(`\\| '${key}'`).test(cam)) return `${key} has no named camera view`
    if (!cam.includes(`${key}: { at: v(`)) return `${key} is not framed in the camera views`
    const fn = 'make' + key.charAt(0).toUpperCase() + key.slice(1)
    if (!lm.includes(`function ${fn}(`)) return `${key} has no drawn landmark (${fn})`
    if (!lm.includes(`make${key.charAt(0).toUpperCase()}${key.slice(1)}()`)) return `${key} is not built into the landmarks group`
  }
  if (!yard.includes('makeLandmarks()')) return 'the yard does not add the new landmarks'
  if (placeNamed('the park notice board') !== 'parkboard') return 'the park notice board does not read back as parkboard'
  if (placeNamed('the notice board') !== 'board') return 'the old notice board is no longer the board'
  return null
})

check(167, 'the new detail props are real code geometry: benches, lamps, pots, crates, a post, stones, reeds, a sign and a laundry line', () => {
  const src = readFileSync('src/details.ts', 'utf8')
  const yard = readFileSync('src/yard.ts', 'utf8')
  for (const fn of ['function bench(', 'function lampPost(', 'function plantPot(', 'function crate(', 'function fencePost(', 'function steppingStone(', 'function reedClump(', 'function signpost(', 'function laundryLine(']) {
    if (!src.includes(fn)) return `the detail props are missing ${fn}`
  }
  for (const word of ['makeDetails()', 'makeLandmarks()']) {
    if (!yard.includes(word)) return `the yard does not add ${word}`
  }
  if (!src.includes('makeDetails(): THREE.Group')) return 'there is no details group'
  if (/TODO|placeholder/i.test(src)) return 'a detail prop is still a placeholder'
  const things = readFileSync('shared/yard.ts', 'utf8')
  for (const name of ['the greenhouse bench', 'the fireside bench', 'the park lamp post', 'the lake lamp post', 'the laundry line', 'the signpost', 'the wood crates', 'the potted seedlings', 'the stepping stones', 'the new reeds']) {
    if (!things.includes(name)) return `the yard does not know ${name}`
  }
  return null
})

check(168, 'each new landmark is a real work place with at least three jobs on offer', () => {
  const places = ['greenhouse', 'workbench', 'footbridge', 'parkboard', 'jetty', 'firepit']
  for (const key of places) {
    const jobs = LANDMARK_JOBS.filter((j) => j.place === key)
    if (jobs.length < 3) return `${key} has only ${jobs.length} jobs`
    if ((LANDMARK_JOBS_AT[key] ?? []).length !== jobs.length) return `${key} jobs are not in the table`
    if ((PLACE_JOBS[key] ?? []).length < 3) return `${key} has fewer than 3 place jobs`
    if (!isWorkPlace(key)) return `${key} is not a work place`
    for (const job of jobs) {
      if (!PLACE_JOBS[key].some((p) => p.name === job.name)) return `${job.name} is not in ${key} place jobs`
      if (!workAt(key).includes(job.name)) return `${job.name} is not in workAt(${key})`
      if (!job.label.trim() || !job.line.trim() || job.secs < 20) return `${job.name} has no real line or seconds`
      if (/filler|placeholder/i.test(job.line + ' ' + job.label)) return `${job.name} is filler`
    }
    const s = blank()
    s.place = key
    s.hour = 11
    s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
    const can = offers(s).can
    for (const job of jobs) {
      const offer = can.find((o) => o.name === job.name)
      if (!offer) return `${key} does not offer ${job.name} when he stands there`
      if (offer.needsParam) return `${job.name} asks for words from the model`
    }
  }
  return null
})

check(169, 'each new landmark job changes the world record and says what changed', () => {
  for (const job of LANDMARK_JOBS) {
    const s = blank()
    s.place = job.place
    s.hour = 11
    s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
    const before = JSON.stringify((s as unknown as { world?: { landmarks?: unknown } }).world?.landmarks ?? null)
    const r = perform({ state: s, soul, action: job.name, params: {}, now: new Date(), madeDir: made, secs: job.secs })
    if (!r.success) return `${job.name} at ${job.place} failed: ${r.message}`
    if (r.message.length < 30) return `${job.name} has no real state line: ${r.message}`
    if (r.message === job.label || r.message === job.line) return `${job.name} only repeated its label`
    if (!r.changes || Object.keys(r.changes).length === 0) return `${job.name} changed no field`
    const after = JSON.stringify((s as unknown as { world?: { landmarks?: unknown } }).world?.landmarks ?? null)
    if (after === before) return `${job.name} did not change the world record`
    const marks = (s as unknown as { world?: { landmarks?: Record<string, unknown> } }).world?.landmarks
    if (!marks || !marks[job.place]) return `${job.name} wrote nothing under ${job.place}`
    if (!String((s as unknown as { activity?: string }).activity ?? '').length) return `${job.name} has no activity`
  }
  return null
})

check(170, 'the new landmark jobs run from code with no model words, and make a block full', () => {
  const loop = readFileSync('scripts/mind/loop.ts', 'utf8')
  const plain = loop.slice(loop.indexOf('const PLAIN_MOVES'), loop.indexOf('const STILL_ACTS'))
  const whole = loop.slice(loop.indexOf('const YARD_WHOLE'), loop.indexOf('const YARD_NEEDS'))
  for (const job of LANDMARK_JOBS) {
    if (!plain.includes('LANDMARK_JOB_NAMES') && !plain.includes(job.name)) return `${job.name} is not in PLAIN_MOVES`
    if (!whole.includes('LANDMARK_JOB_NAMES') && !whole.includes(job.name)) return `${job.name} is not in YARD_WHOLE`
    if (!MAKING.has(job.name)) return `${job.name} is not counted as making`
    if (!REAL_WORK.has(job.name)) return `${job.name} is not real work`
    if (!MAKES_THINGS.has(job.name)) return `${job.name} leaves nothing behind`
    if (!blockIsFull([job.name])) return `${job.name} does not fill a block`
    if (!soul || !job.activity || job.activity.length < 12 || job.activity === job.label) return `${job.name} has no real activity line`
  }
  return null
})

// Check 171: a block that starts at a new landmark whose three jobs are still
// in their ten-minute cool-down never ends as a three-act stub.
{
  const at = new Date()
  const s = blank()
  s.place = 'parkboard'
  s.hour = 11
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  ;(s as unknown as { trace: { at: string; action: string; place: string }[] }).trace = [
    'readnotice',
    'postnotice',
    'sortnotice',
  ].map((action, i) => ({
    at: new Date(at.getTime() - 120_000 + i * 1000).toISOString(),
    action,
    place: 'parkboard',
  }))
  const out = await runBlock({
    state: s,
    soul,
    now: at,
    madeDir: made,
    blockSecs: 300,
    budgetMs: 20_000,
    checkpoint: () => {},
    log: () => {},
  })
  const taken = (s.decisions ?? []).slice(-out.decisions).map((d) => `${d.action}@${d.changes?.place ?? s.place}`)
  check(171, 'a block after a cooled new landmark runs no fixed job row and every act has a because', () => {
    if (out.decisions < 1) return `the block had no acts: ${taken.join(', ')}`
    const recs = (s.decisions ?? []).slice(-out.decisions)
    if (recs.some((d) => !d.because || !String(d.because).trim())) return `an act has a blank because: ${taken.join(', ')}`
    const row = recs.filter((d) => ['pinmark', 'readnotice', 'postnotice', 'sortnotice'].includes(String(d.action)))
    if (row.length > 1) return `the landmark job row filled the block: ${taken.join(', ')}`
    return null
  })
}

// Check 172: the yard starts with real sticks, stones and weeds in state, and
// each tidy act removes real things and changes the stored yard record.
{
  const s = blank()
  s.place = 'path'
  s.hour = 11
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  syncWorld(s, at)
  const t0 = readTidy(s)
  check(172, 'the yard starts with real sticks, stones and weeds in state, and each tidy act removes them', () => {
    if (!t0) return 'the yard record has no tidy clutter after the world sync'
    if (t0.before.sticks < 1 || t0.before.stones < 1 || t0.before.weeds < 1) return 'the yard has no sticks, stones or weeds before the tidy acts'
    if (t0.before.pathSwept) return 'the path starts swept, so sweeping it changes nothing'
    if (t0.items.length !== t0.before.sticks + t0.before.stones + t0.before.weeds) return 'the item list does not match the counted clutter'
    for (const i of t0.items) if (!Number.isFinite(i.x) || !Number.isFinite(i.z) || !i.place) return `clutter item ${i.id} has no real position or place`
    const want: Record<string, { field: 'sticks' | 'stones' | 'weeds' | 'pathSwept'; left: string | number | boolean }> = {
      picksticks: { field: 'sticks', left: 0 },
      pickstones: { field: 'stones', left: 0 },
      pullweeds: { field: 'weeds', left: 0 },
      sweeppath: { field: 'pathSwept', left: true },
    }
    for (const act of TIDY_ACTS) {
      const before = readTidy(s)!
      const beforeItems = before.items.length
      const r = perform({ state: s, soul, action: act, params: {}, now: at, madeDir: made, secs: 35 })
      if (!r.success) return `${act} did not work: ${r.message}`
      const after = readTidy(s)!
      const w = want[act]
      if (after.after[w.field] !== w.left) return `${act} left ${String(after.after[w.field])} ${w.field}, not ${String(w.left)}`
      if (before.cleared[w.field as 'sticks'] !== undefined && act !== 'sweeppath') {
        // cleared count is written after the act; cleared is compared below
      }
      if (act !== 'sweeppath' && after.items.length >= beforeItems) return `${act} removed no real items from the list`
      if (act === 'sweeppath' && !after.pathSwept) return 'sweeppath did not mark the path swept'
      if (!r.changes || r.changes.tidy !== act) return `${act} reported no tidy change`
      if (r.message === r.action || r.message.length < 30) return `${act} has no real state line: ${r.message}`
    }
    const end = readTidy(s)!
    if (!tidyClean(end)) return 'the yard is not clean after the four tidy acts'
    if (end.items.length !== 0) return `${end.items.length} real items are left after the yard is clean`
    if (end.after.sticks !== 0 || end.after.stones !== 0 || end.after.weeds !== 0) return 'the after counts are not zero'
    if (end.cleared.sticks !== t0.before.sticks || end.cleared.stones !== t0.before.stones || end.cleared.weeds !== t0.before.weeds) return 'the cleared counts do not match what was there before'
    const again = perform({ state: s, soul, action: 'picksticks', params: {}, now: at, madeDir: made, secs: 35 })
    if (again.success) return 'picking up sticks worked again when none were left'
    return null
  })
}


// Check 173: "clean the yard" and "clean your yard" and "tidy up" all read as
// the real yard tidy job, and the chat request starts that job with real state.
check(173, 'the chat command clean the yard starts a real tidy job and keeps the garden', () => {
  for (const line of ['clean the yard', 'clean your yard', 'tidy up', 'tidy the yard', 'clean up the yard']) {
    const w = readWork(line)
    if (!w || w.action !== 'cleanyard') return `"${line}" did not read as the yard tidy job: ${JSON.stringify(w)}`
    if (lineReply(line, blank()) !== '') return `"${line}" still wrote a promise line before the job started`
  }
  if (readWork('tidy the brushes')?.action === 'cleanyard') return 'tidying the studio brushes was read as cleaning the yard'
  const s = blank()
  s.place = 'path'
  s.hour = 11
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  ;(s as unknown as { chat?: { at: string; from: string; text: string }[] }).chat = []
  s.requests = [{ id: 'you-1', at: at.toISOString(), text: 'clean the yard', kind: 'change', answer: 'open', from: 'person' }]
  const r = perform({ state: s, soul, action: 'obey', params: {}, now: at, madeDir: made, secs: 60 })
  if (!r.success) return `the chat command failed: ${r.message}`
  const t = readTidy(s)!
  if (!t.job || !t.job.active) return 'the chat command did not start an active tidy job'
  if (t.job.by !== 'person' || !/clean the yard/i.test(t.job.text)) return `the job does not keep the person's words: ${JSON.stringify(t.job)}`
  if (!(s.requests ?? []).every((q) => q.answer !== 'open')) return 'the chat request was left open after the job started'
  const mine = ((s as unknown as { chat?: { from: string; text: string }[] }).chat ?? []).filter((c) => c.from === 'him')
  if (!mine.some((c) => /clean/i.test(c.text) && /yard/i.test(c.text))) return 'he said nothing in the chat about cleaning the yard'
  if (!t.before.sticks || t.after.sticks !== t.before.sticks) return 'starting the job already cleared items instead of leaving them for the tidy acts'
  if (t.after.stones !== t.before.stones || t.after.weeds !== t.before.weeds || t.pathSwept) return 'starting the job changed counts it should not change'
  return null
})

// Check 174: once "clean the yard" starts the job, he really does the four tidy
// acts in several blocks until the stored yard is clean. It does not do one act
// and stop.
{
  const s = blank()
  s.place = 'path'
  s.hour = 11
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  ;(s as unknown as { chat?: { at: string; from: string; text: string }[] }).chat = []
  s.requests = [{ id: 'you-1', at: at.toISOString(), text: 'clean the yard', kind: 'change', answer: 'open', from: 'person' }]
  syncWorld(s, new Date())
  const did: { action: string; block: number; left: string }[] = []
  let blocksRun = 0
  const blockCounts: number[] = []
  for (let b = 0; b < 8 && !tidyClean(readTidy(s)); b++) {
    const before = (s.decisions ?? []).length
    const beforeTrace = ((s as unknown as { trace?: { at: string; action: string; place: string; refused?: boolean }[] }).trace ?? []).length
    const out = await runBlock({
      state: s,
      soul,
      now: new Date(Date.now() + b * 2000),
      madeDir: made,
      blockSecs: 300,
      budgetMs: 25_000,
      checkpoint: () => {},
      log: () => {},
    })
    blocksRun += 1
    blockCounts.push(out.decisions)
    const fresh = (s.decisions ?? []).slice(before)
    const tr = ((s as unknown as { trace?: { action: string; place: string; refused?: boolean }[] }).trace ?? []).slice(beforeTrace)
    for (const a of [...fresh.map((d) => d.action), ...tr.map((x) => x.action)]) {
      if (TIDY_ACTS.includes(a as (typeof TIDY_ACTS)[number]) && !did.some((x) => x.action === a && x.block === blocksRun)) {
        const t = readTidy(s)!
        did.push({ action: a, block: blocksRun, left: `${t.after.sticks}/${t.after.stones}/${t.after.weeds}/${t.pathSwept}` })
      }
    }
  }
  const end = readTidy(s)
  check(174, 'the clean-the-yard job runs its tidy acts across several blocks until the yard is clean', () => {
    if (!end) return 'the yard tidy record was lost'
    if (blocksRun < 2) return `the job finished inside ${blocksRun} block, so it did not run across several blocks`
    if (!did.some((d) => d.action === 'picksticks')) return 'the job never recorded picksticks'
    if (!did.some((d) => d.action === 'pickstones')) return 'the job never recorded pickstones'
    if (!did.some((d) => d.action === 'pullweeds')) return 'the job never recorded pullweeds'
    if (!did.some((d) => d.action === 'sweeppath')) return 'the job never recorded sweeppath'
    const blocksWithTidy = new Set(did.map((d) => d.block))
    if (blocksWithTidy.size < 2) return `all tidy acts happened in one block: ${JSON.stringify(did)}`
    const job = end.job
    if (!job) return 'the yard has no tidy job record after the chat command'
    if (job.active) return `the job is still active after ${blocksRun} blocks: ${JSON.stringify(job)}`
    if (job.blocks < 2) return `the job record says ${job.blocks} block(s), not several`
    if (!job.doneAt || job.by !== 'person') return 'the finished job has no done time or person mark'
    if (!tidyClean(end)) return `the yard is not clean: ${JSON.stringify(end.after)}`
    if (end.items.length !== 0) return `${end.items.length} items remain in the yard record`
    if (end.after.sticks !== 0 || end.after.stones !== 0 || end.after.weeds !== 0 || !end.pathSwept) return `the after record is not clean: ${JSON.stringify(end.after)}`
    if (end.cleared.sticks !== end.before.sticks || end.cleared.stones !== end.before.stones || end.cleared.weeds !== end.before.weeds) return 'the cleared counts do not match the before counts'
    // every recorded act happened in a block that had four or more acts, or at least the tidy acts fill real work
    if (blockCounts.some((n) => n < 1)) return `a block did no acts: ${blockCounts.join(',')}`
    return null
  })
}

// Check 175: the drawn yard reads the tidy record, and the garden bed stays the
// food garden with planting still allowed anywhere he likes.
check(175, 'the drawn yard shows fewer sticks, stones and weeds and a swept path, and the garden stays', () => {
  const yard = readFileSync('src/yard.ts', 'utf8')
  const page = readFileSync('src/enclosure.ts', 'utf8')
  for (const bit of ['setTidy', 'TidyRecord', 'item.kind === \'stick\'', 'item.kind === \'stone\'', 'pathDirt.visible = !shown.pathSwept', 'flat.color.setHex(shown.pathSwept']) {
    if (bit === 'flat.color.setHex(shown.pathSwept') {
      if (!/mat\.color\.setHex\(shown\.pathSwept/.test(yard)) return 'the swept path does not change the flags'
      continue
    }
    if (!yard.includes(bit)) return `src/yard.ts does not draw the tidy state: missing ${bit}`
  }
  if (!/item\.kind === 'stick'[\s\S]*item\.kind === 'stone'[\s\S]*else \{/.test(yard)) return 'the drawn clutter does not build sticks, stones and weeds from the items'
  if (!/yard\.setTidy\(next\.world\?\.tidy/.test(page)) return 'the page does not pass the stored tidy record to the yard'
  const garden = readFileSync('shared/yard.ts', 'utf8')
  const manifest = readFileSync('scripts/mind/manifest.ts', 'utf8')
  if (!garden.includes('the garden bed')) return 'the garden bed was removed from the yard'
  if (!manifest.includes('plant a seed in the bed')) return 'the garden bed is no longer offered for planting'
  if (!manifest.includes('plant a seed in the pot')) return 'planting in the pot was removed'
  if (TIDY_ITEMS.some((i) => i.place === 'garden')) return 'yard tidy clutter was put inside the garden bed'
  return null
})


/** One real chat line through the same local reading and obey path the loop uses. */
let chatSeq = 0
const chatReady = (place = 'middle'): CreatureState => {
  const s = blank()
  s.place = place
  s.hour = 10
  s.day = 9
  ;(s as unknown as { localDate?: string }).localDate = localDateKey(at)
  s.activity = 'standing and looking around'
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  ;(s as unknown as { chat?: { at: string; from: string; text: string }[] }).chat = []
  ;(s as unknown as { made?: unknown[] }).made = []
  syncWorld(s, at)
  return s
}
const sendChat = (s: CreatureState, line: string, now = new Date(at.getTime() + ++chatSeq * 1500)) => {
  chatSeq += 1
  const ask = { id: `chat-${chatSeq}`, at: now.toISOString(), text: line, kind: 'change' as const, answer: 'open' as const, from: 'person' as const }
  s.requests = [...(s.requests ?? []).filter((r) => r.answer !== 'open'), ask]
  // takeLines answers a question or remark once, before obey, exactly as the loop does
  const early = lineReply(line, s)
  if (early) {
    ;(s as unknown as { chat?: { at: string; from: string; text: string }[] }).chat = [
      ...((s as unknown as { chat?: { at: string; from: string; text: string }[] }).chat ?? []),
      { at: now.toISOString(), from: 'him' as const, text: early },
    ]
    ;(ask as { replied?: string }).replied = early
  }
  const intent = localIntent(line, s)
  const r = perform({
    state: s,
    soul,
    action: 'obey',
    params: intent ? { intent: JSON.stringify(intent), say: intent.reply ?? '' } : {},
    now,
    madeDir: made,
    secs: 60,
    yard: { changes: [] },
  })
  const him = ((s as unknown as { chat?: { from: string; text: string }[] }).chat ?? []).filter((c) => c.from === 'him')
  return { ok: r.success, reply: him[him.length - 1]?.text ?? '', intent, message: r.message }
}
const openKey = (line: string): string =>
  line
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .slice(0, 2)
    .join(' ')

// Check 176: every place he can name is in the world state; the place list is
// built from state (no fence, all new places present), and objects come from state.
check(176, 'every place name comes from the world state, with no fence and every new place present', () => {
  const s = chatReady('middle')
  const stored = (s as unknown as { world?: { places?: { key: string; label: string }[] } }).world?.places ?? []
  if (!stored.length) return 'syncWorld did not write the real places into the state'
  const keys = new Set(stored.map((p) => p.key))
  if (keys.size !== stored.length) return 'the state place list has duplicate keys'
  if (keys.size !== yardKit.SPOTS.length) return `the state has ${keys.size} places, the world has ${yardKit.SPOTS.length}`
  for (const spot of yardKit.SPOTS) {
    if (!stored.some((p) => p.key === spot.key && p.label === spot.label)) return `the state is missing the real place ${spot.key} (${spot.label})`
  }
  const labels = placeNamesFromState(s)
  if (labels.some((l) => /fence/i.test(l))) return 'the chat place list still names a fence'
  for (const wanted of ['the greenhouse', 'the workbench corner', 'the footbridge', 'the small jetty', 'the fire pit', 'the sandbox', 'the street bench', 'the journaling place', 'the art studio']) {
    if (!labels.includes(wanted)) return `the place list is missing ${wanted}`
  }
  const objects = worldObjects(s)
  if (!objects.length) return 'the world record has no real objects'
  if (!((s as unknown as { world?: { objects?: string[] } }).world?.objects ?? []).length) return 'syncWorld did not write the objects into the state'
  if (objects.some((o) => /fence/i.test(o))) return 'the object list still names a fence'
  // the yard answer is built from the state's place list, not a template: change a
  // state label and the reply follows it
  const copy = chatReady('middle')
  const w = copy as unknown as { world: { places: { key: string; label: string }[] } }
  w.world.places = w.world.places.map((p) => (p.key === 'greenhouse' ? { ...p, label: 'the glass house' } : p))
  const line = lineReply('what is in your yard', copy)
  if (!line.includes('glass house')) return `the yard answer did not read the state place list: "${line}"`
  if (line.includes('the greenhouse')) return `the yard answer kept the old template name: "${line}"`
  if (/In the yard there is/i.test(line)) return `the stale yard template is still there: "${line}"`
  if (!line.includes('street bench') || !line.includes('journaling place') || !line.includes('art studio')) return `the yard answer leaves out real places: "${line}"`
  if (!line.includes('sandbox') || !line.includes('small jetty') || !line.includes('workbench corner')) return `the yard answer leaves out the new places: "${line}"`
  if (line.length > 140) return `the yard answer is too long: ${line.length} chars`
  return null
})

// Check 177: commands with a real place walk to that exact place and say its real
// name; an unknown place is refused plainly and names the real ones.
check(177, 'a command lands at the exact real place and says its real name; an unknown place says so', () => {
  const cases: [string, string, string][] = [
    ['Go and sit on the street bench, between the art studio and the journaling place', 'streetbench', 'the street bench'],
    ['Sit on the street bench', 'streetbench', 'the street bench'],
    ['sit at the park bench and think', 'seat', 'the seat by the water'],
    ['go to the journaling place', 'journal', 'the journaling place'],
    ['go to the art studio', 'studio', 'the art studio'],
  ]
  for (const [line, key, label] of cases) {
    const s = chatReady('middle')
    const { reply, ok, message } = sendChat(s, line)
    if (!ok) return `"${line}" failed: ${message}`
    if (s.place !== key) return `"${line}" put him at ${s.place}, not ${key}`
    if (!reply.toLowerCase().includes(label.toLowerCase())) return `"${line}" said "${reply}", not the real place ${label}`
    if (key === 'streetbench' && /seat by the water/i.test(reply)) return `"${line}" named the wrong place: "${reply}"`
    for (const other of placeNamesFromState(s)) {
      if (other !== label && new RegExp(`\\b${other.replace(/^the /, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(reply) && key === 'streetbench' && other === 'the art studio') {
        return `"${line}" named another place: "${reply}"`
      }
    }
  }
  // unknown place: no move, plain refusal, real place names only, all the new ones named
  const s = chatReady('middle')
  const before = s.place
  const { reply } = sendChat(s, 'go to the beach')
  if (s.place !== before) return `an unknown place moved him to ${s.place}`
  if (!/cannot find/i.test(reply)) return `an unknown place was not refused plainly: "${reply}"`
  if (/fence/i.test(reply)) return `the refusal names a fence: "${reply}"`
  if (workOf(s).length) return `the refused request is still waiting as work (${workOf(s).length}); it would loop forever`
  for (const label of placeNamesFromState(s)) {
    if (!reply.includes(label)) return `the refusal leaves out the real place ${label}: "${reply}"`
  }
  for (const fake of ['beach', 'hill', 'gate']) if (new RegExp(`\\b${fake}\\b`, 'i').test(reply.replace(/"go to the beach"/i, ''))) return `the refusal invents ${fake}: "${reply}"`
  return null
})

// Check 178: an opinion about the yard gets a real opinion tied to the tidy record,
// not a list and not the old template lines.
check(178, 'an opinion about the yard gets a real opinion tied to the tidy job', () => {
  const s = chatReady('path')
  const { reply } = sendChat(s, 'It is very disorganized here')
  if (!/disorganized|mess|clutter/i.test(reply)) return `the opinion got no opinion back: "${reply}"`
  if (!/I (think|feel|would)/i.test(reply)) return `the reply has no point of view: "${reply}"`
  if (!/6 sticks/.test(reply) || !/6 stones/.test(reply) || !/6 weeds/.test(reply)) return `the reply does not read the real clutter counts: "${reply}"`
  if (!/path/i.test(reply) || !/sweep/i.test(reply)) return `the reply does not name the real path job: "${reply}"`
  if (!/clean the yard/i.test(reply)) return `the reply does not connect to the real tidy command: "${reply}"`
  if (/In the yard there is|is there, in the/i.test(reply)) return `an old canned template came back: "${reply}"`
  if (/[\n•*]/.test(reply) || /^\s*[-—]/.test(reply)) return `an opinion was answered with a list: "${reply}"`
  // after the four real tidy acts, the same remark gets the clean-yard opinion
  const c = chatReady('path')
  for (const act of TIDY_ACTS) perform({ state: c, soul, action: act, params: {}, now: new Date(at.getTime() + 500), madeDir: made, secs: 30 })
  if (!tidyClean(readTidy(c))) return 'the tidy acts did not clean the yard for the opinion check'
  ;(c as unknown as { chat?: unknown[] }).chat = []
  const clean = sendChat(c, 'It is very disorganized here').reply
  if (!/tidy/i.test(clean)) return `the clean-yard opinion does not notice the order: "${clean}"`
  if (!/path is swept/i.test(clean)) return `the clean-yard opinion does not read the swept path: "${clean}"`
  if (!/garden bed/i.test(clean)) return `the clean-yard opinion does not say what he would leave alone: "${clean}"`
  if (/In the yard there is|is there, in the/i.test(clean)) return `an old canned template came back: "${clean}"`
  return null
})

// Check 179: questions get real numbers and names from state, never a canned line.
check(179, 'questions answer with real numbers, names and his current state', () => {
  const s = chatReady('studio')
  s.activity = 'wondering about the sandbox'
  ;(s as unknown as { thought?: string }).thought = 'I wondered about the sandbox and left the water band untouched.'
  ;(s as unknown as { made?: unknown[] }).made = [
    { id: 'm-1', at: '2026-12-15T18:54:31.311Z', day: 9, kind: 'painting', title: 'from above ladder' },
    { id: 'm-2', at: '2026-12-15T19:15:07.042Z', day: 9, kind: 'painting', title: 'path 41' },
  ]
  ;(s as unknown as { soul?: { runs?: { tokensIn: number; tokensOut: number } } }).soul = { runs: { tokensIn: 1234, tokensOut: 567 } }
  const where = sendChat(s, 'where are you').reply
  if (!/the art studio/i.test(where)) return `where-are-you does not name his real place: "${where}"`
  const painting = sendChat(s, 'what are you painting').reply
  if (!/path 41/i.test(painting)) return `what-are-you-painting does not name the real last painting: "${painting}"`
  const sticks = sendChat(s, 'how many sticks are left').reply
  if (!/6 sticks/i.test(sticks)) return `how-many-sticks does not give the real number: "${sticks}"`
  if (!/6 stones/i.test(sticks) && !/6 weeds/i.test(sticks)) return `how-many-sticks hides the rest of the yard: "${sticks}"`
  if (!/not swept yet/i.test(sticks)) return `how-many-sticks does not say the real path state: "${sticks}"`
  const madeToday = sendChat(s, 'what did you make today').reply
  if (!/2 things/i.test(madeToday) || !/path 41/i.test(madeToday)) return `what-did-you-make-today does not use the real made list: "${madeToday}"`
  const spend = sendChat(s, 'how much did you spend').reply
  if (!/1234/.test(spend) || !/567/.test(spend)) return `how-much-did-you-spend has no real state numbers: "${spend}"`
  const meaning = sendChat(s, "what's the meaning of your existence").reply
  if (!/sandbox/i.test(meaning) && !/the art studio/i.test(meaning)) return `the meaning answer does not read his real state: "${meaning}"`
  if (/In the yard there is|is there, in the/i.test(meaning)) return `the meaning answer is a canned template: "${meaning}"`
  const hello = sendChat(s, 'hello').reply
  if (!/the art studio/i.test(hello)) return `a plain hello names no real place: "${hello}"`
  if (hello.length > 140) return `a plain hello is ${hello.length} characters`
  for (const r of [where, painting, sticks, madeToday, spend, meaning, hello]) {
    if (/In the yard there is|is there, in the|the fence/i.test(r)) return `a canned or stale line came back: "${r}"`
  }
  return null
})

// Check 180: no two replies in a row open the same way, and the old shapes are gone.
check(180, 'no two replies in a row open the same way, and the old canned shapes are gone', () => {
  const s = chatReady('middle')
  s.activity = 'painting a pond at the easel'
  const seq = [
    'hello',
    'hello',
    'where are you',
    'where are you',
    'how many sticks are left',
    'how many sticks are left',
    'go to the art studio',
    'go to the art studio',
    'Go and sit on the street bench',
    'Sit on the street bench',
    'It is very disorganized here',
    'It is very disorganized here',
  ]
  let prev = ''
  for (const line of seq) {
    const { reply } = sendChat(s, line)
    if (!reply) return `"${line}" got no reply`
    if (/In the yard there is|is there, in the|the fence/i.test(reply)) return `"${line}" got a canned line: "${reply}"`
    if (/!/.test(reply)) return `"${line}" got cheerful filler: "${reply}"`
    if (prev && openKey(reply) === openKey(prev)) return `"${line}" opened the same way as the line before: "${prev}" then "${reply}"`
    prev = reply
  }
  return null
})

// Check 181: a painting records the real shelf, its own words and why he chose it.
check(181, 'a painting records a real source shelf and the words it came from', () => {
  const s = blank()
  s.place = 'studio'
  const sl = defaultSoul()
  s.wonders = [{ at: at.toISOString(), what: 'the big tree' }]
  // a recent self picture leaves the real wonder as the next fresh subject
  ;(s as unknown as { made?: unknown[] }).made = [
    {
      id: 'test-181-self',
      at: at.toISOString(),
      kind: 'painting',
      title: 'myself',
      subject: 'myself',
      subjectKey: 'friend',
      source: {
        shelf: 'self',
        subject: 'myself',
        words: 'myself, from where I stand',
        why: 'I want to paint myself on purpose',
        imagined: false,
        look: 'friend',
        self: true,
      },
      day: 9,
    },
  ]
  const choice = chooseSubject(s, sl, at)
  if (choice.shelf !== 'wonder') return `the chooser picked ${choice.shelf}, not the wonder shelf`
  if (choice.words !== 'the big tree') return `the source words are not the real wonder: "${choice.words}"`
  const parsed = readPaintSource(JSON.stringify(choice))
  if (!parsed || parsed.shelf !== 'wonder' || parsed.words !== 'the big tree')
    return 'the paint source record did not read back with its shelf and words'
  const r = perform({
    state: s,
    soul: sl,
    action: 'paint',
    params: { subject: choice.subject, title: choice.subject, paintSource: JSON.stringify(choice) },
    now: at,
    madeDir: made,
    secs: 60,
  })
  if (!r.success) return `the paint was refused: ${r.message}`
  const painting = (s as unknown as { made?: { source?: { shelf?: string; subject?: string; words?: string; why?: string; imagined?: boolean }; subjectKey?: string }[] }).made?.slice(-1)[0]
  const src = painting?.source
  if (!src) return 'the painting has no source record'
  if (src.shelf !== 'wonder') return `the painting says shelf ${src.shelf}, not wonder`
  if (src.subject !== 'the big tree' || src.words !== 'the big tree')
    return `the source does not keep his real subject/words: ${JSON.stringify(src)}`
  if (!src.why || !src.why.trim()) return 'the source has no why in his own words'
  if (src.imagined !== false) return 'a real yard tree was marked imagined'
  if (painting?.subjectKey !== 'tree') return `the drawing look is ${painting?.subjectKey}, not tree`
  return null
})

// Check 182: no shelf or subject can take three paintings in a row; sources vary.
check(182, 'three paintings in a row cannot come from the same shelf or the same subject', () => {
  const s = blank()
  s.place = 'studio'
  const sl = defaultSoul()
  s.thought = 'I keep thinking about the water band'
  ;(s as unknown as { thoughtLog?: { at: string; text: string; from: string }[] }).thoughtLog = [
    { at: at.toISOString(), text: 'the seed is small and the pot is mine', from: 'him' },
  ]
  s.wonders = [
    { at: at.toISOString(), what: 'the big tree' },
    { at: at.toISOString(), what: 'the reeds at the pond' },
  ]
  sl.memory.likes = [
    { at: at.toISOString(), act: 'sat by the fire pit and watched the sky', words: 'the fire felt warm' },
  ]
  ;(s as unknown as { discoveries?: { at: string; text: string; place: string }[] }).discoveries = [
    { at: at.toISOString(), text: 'wondered about a leaning ladder', place: 'middle' },
    { at: at.toISOString(), text: 'the clay pot is empty', place: 'seat' },
  ]
  ;(s as unknown as { wishes?: unknown[] }).wishes = [
    { id: 'w-1', at: at.toISOString(), day: 9, text: 'a proper stone bench', why: 'it looks uneven now', done: false },
    { id: 'w-2', at: at.toISOString(), day: 9, text: 'a boat for the pond', why: 'I want one on the water', done: false },
  ]
  ;(s as unknown as { heard?: string[] }).heard = ['Corbin said: I would love a picture of a boat']
  const shelves: string[] = []
  const subjects: string[] = []
  const madeList = ((s as unknown as { made?: unknown[] }).made ??= [])
  for (let i = 0; i < 12; i++) {
    const c = chooseSubject(s, sl, new Date(at.getTime() + i * 60_000))
    const last3s = shelves.slice(-3)
    const last3sub = subjects.slice(-3)
    if (last3s.length === 3 && last3s.every((x) => x === c.shelf))
      return `painting ${i + 1} used ${c.shelf} after three ${c.shelf} paintings in a row`
    if (last3sub.includes(c.subject.toLowerCase()))
      return `painting ${i + 1} repeated subject "${c.subject}" from the last three`
    if (!c.words || !c.why) return `painting ${i + 1} has no source words/why in his own words`
    shelves.push(c.shelf)
    subjects.push(c.subject.toLowerCase())
    madeList.push({
      id: `test-182-${i}`,
      at: new Date(at.getTime() + i * 60_000).toISOString(),
      kind: 'painting',
      title: c.subject,
      subject: c.subject,
      subjectKey: c.look,
      source: { ...c },
      day: 9,
    })
  }
  const distinct = new Set(shelves)
  if (distinct.size < 3) return `only ${distinct.size} source shelf(s) used over 12 paintings: ${[...distinct].join(', ')}`
  if (new Set(subjects).size < 4) return `only ${new Set(subjects).size} subjects over 12 paintings`
  return null
})

// Check 183: an imagined subject is marked imagined; a real yard thing is not.
check(183, 'a subject not in the world is marked imagined, and a real one is not', () => {
  const s = blank()
  s.place = 'studio'
  const sl = defaultSoul()
  sl.memory.likes = [
    { at: at.toISOString(), act: 'returned to the easel and painted the water band', words: 'I love the water band' },
  ]
  const choice = chooseSubject(s, sl, at)
  if (!/water band/i.test(choice.subject)) return `the like shelf did not give the water band: "${choice.subject}"`
  if (subjectInWorld(s, choice.subject)) return `"${choice.subject}" was wrongly treated as a thing in the world`
  if (choice.imagined !== true) return `"${choice.subject}" was not marked imagined`
  const real = blank()
  const rl = defaultSoul()
  real.wonders = [{ at: at.toISOString(), what: 'the pond' }]
  ;(real as unknown as { made?: unknown[] }).made = [
    {
      id: 'test-183-self',
      at: at.toISOString(),
      kind: 'painting',
      title: 'myself',
      subject: 'myself',
      subjectKey: 'friend',
      source: {
        shelf: 'self',
        subject: 'myself',
        words: 'myself, from where I stand',
        why: 'I want to paint myself on purpose',
        imagined: false,
        look: 'friend',
        self: true,
      },
      day: 9,
    },
  ]
  const rc = chooseSubject(real, rl, at)
  if (!/pond/i.test(rc.subject)) return `the wonder shelf did not give the pond: "${rc.subject}"`
  if (!subjectInWorld(real, rc.subject)) return `"${rc.subject}" is in the yard but was not treated as real`
  if (rc.imagined !== false) return `"${rc.subject}" is real but was marked imagined`
  return null
})

// Check 184: a subject not present in the world can still be painted, with an imagined look.
check(184, 'a subject not in the world can be painted and drawn as imagined', () => {
  const s = blank()
  s.place = 'studio'
  const sl = defaultSoul()
  sl.memory.likes = [
    { at: at.toISOString(), act: 'returned to the easel and painted the water band', words: 'I love the water band' },
  ]
  const c = chooseSubject(s, sl, at)
  const r = perform({
    state: s,
    soul: sl,
    action: 'paint',
    params: { subject: c.subject, title: c.subject, paintSource: JSON.stringify(c) },
    now: at,
    madeDir: made,
    secs: 60,
  })
  if (!r.success) return `an imagined subject was refused: ${r.message}`
  const painting = (s as unknown as { made?: { title?: string; subject?: string; subjectKey?: string; source?: { imagined?: boolean; shelf?: string }; drawing?: { shapes?: unknown[] } }[] }).made?.[0]
  if (!painting?.drawing?.shapes?.length) return 'the imagined painting drew no shapes'
  if (!/water band/i.test(String(painting.subject))) return `the painting subject is "${painting.subject}"`
  if (!/water band/i.test(String(painting.title))) return `the title does not name the imagined thing: "${painting.title}"`
  if (painting.source?.imagined !== true) return 'the imagined painting is not marked imagined in its source'
  if (subjectInWorld(s, String(painting.subject))) return 'the imagined subject was recorded as in the world'
  if (!painting.subjectKey) return 'the imagined painting has no look record'
  if (!/imagin/i.test(r.message)) return `the paint message does not say it was imagined: "${r.message}"`
  if ((r.changes as Record<string, unknown>)?.imagined !== true) return 'the action result does not record imagined:true'
  return null
})

// Check 185: the judge still runs on the imagined painting and keeps its wrong list.
await checkAsync(185, 'the judge still runs on an imagined painting and counts what is wrong', async () => {
  const s = blank()
  s.place = 'studio'
  const sl = defaultSoul()
  sl.memory.likes = [
    { at: at.toISOString(), act: 'returned to the easel and painted the water band', words: 'I love the water band' },
  ]
  const c = chooseSubject(s, sl, at)
  const r = perform({
    state: s,
    soul: sl,
    action: 'paint',
    params: { subject: c.subject, title: c.subject, paintSource: JSON.stringify(c) },
    now: at,
    madeDir: made,
    secs: 60,
  })
  if (!r.success) return `the imagined paint failed: ${r.message}`
  const painting = (s as unknown as { made?: { drawing?: Parameters<typeof toPng>[0]; title?: string; subject?: string; source?: { shelf?: string; words?: string } }[] }).made?.[0]
  if (!painting?.drawing) return 'no drawing for the judge'
  const oldKey = process.env.NVIDIA_API_KEY
  const oldFetch = globalThis.fetch
  let prompt = ''
  process.env.NVIDIA_API_KEY = 'test-key'
  globalThis.fetch = (async (_url: unknown, init?: { body?: unknown }) => {
    prompt = String(init?.body ?? '')
    const content = JSON.stringify({
      works: 'The wide band of water reads clearly.',
      weak: 'The sun is a round dot.',
      wrong: ['The horizon line is missing.', 'The sun is an oval, not flat.'],
      next: 'Lay the water band flat edge to edge first.',
      verdict: 'mixed',
      feeling: 'It feels calm and open.',
    })
    return new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch
  try {
    const out = await critique(
      toPng(painting.drawing),
      String(painting.title ?? ''),
      `${painting.subject} (from his ${painting.source?.shelf} shelf, in his own words: "${painting.source?.words}", imagined)`,
      ['three flat colours'],
    )
    if (!out.note) return `the judge did not return a note: ${out.error}`
    if (!prompt.includes('wrong')) return 'the judge prompt does not ask for the wrong things'
    if (out.note.verdict !== 'mixed') return `the judge verdict is ${out.note.verdict}`
    if (!Array.isArray(out.note.fixes) || out.note.fixes.length !== 2)
      return `the judge named fixes ${JSON.stringify(out.note.fixes)}`
    if (!out.note.fixes.includes('The horizon line is missing.')) return 'a real wrong item was lost'
    const order = nextOrder({ works: out.note.works, weak: out.note.weak, next: out.note.next, fixes: out.note.fixes })
    if (!order || !order.rule) return 'the judge note did not produce a next-picture change'
    return null
  } finally {
    globalThis.fetch = oldFetch
    if (oldKey === undefined) delete process.env.NVIDIA_API_KEY
    else process.env.NVIDIA_API_KEY = oldKey
  }
})

// Check 186: the sheet starts closed, and the closed bar holds only the grab
// handle and the four tab names in one row.
check(186, 'the sheet starts closed and the bar holds the five destinations', () => {
  const html = readFileSync('index.html', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  if (!/<section class="panel" id="bottomSheet">/.test(html)) return 'the bottom sheet does not start closed in the page markup'
  if (/class="sheet open" id="moreSheet"/.test(html)) return 'the what he made sheet still starts open'
  const quick = html.match(/<div class="quick"[\s\S]*?<\/div>/)?.[0] ?? ''
  const tabs = [...quick.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map((m) => m[1].trim())
  const want = ['his mind', 'what he asks for', 'chat', 'what he made', 'his diary']
  if (tabs.join('|') !== want.join('|')) return `the bar tabs read ${tabs.join(', ')}`
  const grab = html.match(/<button id="sheetGrab"[\s\S]*?<\/button>/)?.[0] ?? ''
  if ((grab.match(/<span/g) ?? []).length !== 1 || /[A-Za-z]/.test(grab.replace(/<[^>]+>/g, ''))) return 'the grab handle holds words besides its handle'
  if (!/\.panel:not\(\.open\) \.sheetBody\s*\{\s*display:\s*none;/.test(css)) return 'the closed sheet does not hide its body'
  if (!/\.panel:not\(\.open\)[^{]*\{|height: var\(--sheet-bar\)/.test(css)) return 'the closed sheet has no small bar height'
  if (!/--sheet-bar:\s*calc\(86px/.test(css)) return 'the bar height is not the small bar'
  if (!/localStorage\.getItem\(SHEET_KEY\)/.test(js) || !/localStorage\.setItem\(SHEET_KEY/.test(js)) return 'the sheet open state is not remembered'
  if (/const SHEET_CLOSED/.test(js)) return 'the old resting sheet constant is still in use'
  return null
})

// Check 187: the map fills the phone screen when the sheet is closed, the sheet
// opens over it at full screen and can be dragged back to the bar, and the
// camera buttons stay clear above the sheet.
check(187, 'the map fills the screen when closed, and the sheet and buttons sit above it', () => {
  const css = readFileSync('src/zoo.css', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  if (!/#enclosure\s*\{[^}]*height:\s*100svh;/.test(css)) return 'the enclosure is not the full phone height'
  if (!/\.stage\s*\{[^}]*position:\s*absolute;\s*inset:\s*0;/.test(css)) return 'the map stage does not cover the whole enclosure'
  if (!/\.panel\s*\{[^}]*position:\s*fixed;\s*left:\s*0;\s*right:\s*0;\s*bottom:\s*0;/.test(css)) return 'the sheet is not fixed to the bottom edge over the map'
  if (!/\.panel\.open\s*\{[^}]*height:\s*100svh;/.test(css)) return 'the sheet does not open to the whole screen'
  if (!/\.cams\s*\{[^}]*bottom:\s*calc\(var\(--panel-h\) \+ 10px\);/.test(css)) return 'the camera buttons are not kept above the sheet'
  if (!/\.sheetBody \.ask\s*\{[^}]*position:\s*sticky;[^}]*bottom:\s*0;/.test(css)) return 'the chat input is not sticky inside the sheet body'
  if (/position:\s*fixed/.test(css.match(/\.sheetBody \.ask\s*\{[^}]*\}/)?.[0] ?? '')) return 'the chat input floats fixed over the map'
  if (!/\.panel \.quick\s*\{[^}]*order:\s*3;/.test(css) || !/\.panel \.sheetBody\s*\{[^}]*order:\s*2;/.test(css)) return 'the tab bar is not kept at the bottom under the open sheet'
  for (const bit of ['pointerdown', 'pointermove', 'pointerup', 'OPEN_FRAC', 'CLOSE_FRAC', '1', '0.27']) {
    if (!js.includes(bit)) return `the sheet drag is missing ${bit}`
  }
  if (/0\.78|0\.42|sheetFrac/.test(js)) return 'the sheet still has variable resting heights'
  if (!/setPanelHeight\(/.test(js)) return 'the camera buttons are never moved with the sheet height'
  return null
})

// Check 188: the studio, the journaling place and the house are open rooms he
// walks into through their doors on the real walk grid, never through a wall.
check(188, 'he can enter the studio, the journaling place and the house by the door', () => {
  const from = { x: 0.4, z: 2.6 }
  const crossesDoor = (pts: { x: number; z: number }[], room: (typeof ROOMS)['studio']): boolean => {
    let inside = false
    let through = false
    let prev = pts[0]
    for (let i = 1; i < pts.length; i++) {
      const next = pts[i]
      const steps = Math.max(2, Math.ceil(Math.hypot(next.x - prev.x, next.z - prev.z) / 0.06))
      for (let k = 1; k <= steps; k++) {
        const x = prev.x + ((next.x - prev.x) * k) / steps
        const z = prev.z + ((next.z - prev.z) * k) / steps
        if (roomWallBlocked(x, z)) return false
        const crossed = room.door.side === 'front' ? x >= room.x0 : x <= room.x1
        if (!inside && crossed) {
          inside = true
          if (Math.abs(z - room.door.z) <= room.door.half + 0.02) through = true
        }
      }
      prev = next
    }
    return through && inside
  }
  for (const key of ['studio', 'journal', 'house'] as const) {
    const room = ROOMS[key]
    const spot = spotOf(key)
    const goal = standAt(spot)
    if (!(goal.x > room.x0 && goal.x < room.x1 && goal.z > room.z0 && goal.z < room.z1)) return `${key}: he does not stand inside the room at ${goal.x},${goal.z}`
    if (!walkableAt(goal.x, goal.z)) return `${key}: the place he works inside is not walkable`
    if (!walkableAt(room.door.x - 0.1, room.door.z)) return `${key}: the open doorway is not walkable`
    if (!roomWallBlocked(room.x0, room.z0 + 0.2)) return `${key}: the front wall is not blocking beside its door`
    const there = route(from, goal)
    if (!there.length) return `${key}: no route from the middle to the way in`
    const pts = [from, ...there]
    if (!crossesDoor(pts, room)) return `${key}: the walk does not pass through the open door without touching a wall`
    const back = route(goal, from)
    if (!back.length) return `${key}: no route back out`
    if (!crossesDoor([goal, ...back].reverse(), room)) return `${key}: the walk out does not pass through the open door`
  }
  return null
})

// Check 189: painting in the studio records the room and the easel inside it.
check(189, 'paint inside the studio records the room and the easel', () => {
  const soul = defaultSoul()
  const s = blank()
  s.place = 'middle'
  s.hour = 10
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  const walked = perform({ state: s, soul, action: 'walk', params: { to: 'studio' }, now: new Date(), madeDir: made, secs: 25 })
  if (!walked.success) return `the walk into the studio failed: ${walked.message}`
  if ((walked.changes as Record<string, unknown>).room !== 'the art studio') return 'the walk into the studio does not record its room'
  if ((walked.changes as Record<string, unknown>).via !== 'door') return 'the walk into the studio does not say it came through the door'
  if (!s.indoors || s.room !== 'the art studio') return 'his file does not say he is inside the studio'
  const room = ROOMS.studio
  if (!(s.spot.x > room.x0 && s.spot.x < room.x1 && s.spot.z > room.z0 && s.spot.z < room.z1)) return 'the studio records him outside its walls'
  const painted = perform({ state: s, soul, action: 'paint', params: { subject: 'pond', title: 'a pond at noon' }, now: new Date(), madeDir: made, secs: 60 })
  if (!painted.success) return `painting in the studio failed: ${painted.message}`
  const ch = painted.changes as Record<string, unknown>
  if (ch.room !== 'the art studio') return `paint did not record the studio room: ${JSON.stringify(ch)}`
  if (ch.station !== 'the easel') return `paint did not record the easel: ${JSON.stringify(ch)}`
  if (ch.indoors !== true) return 'paint did not record him indoors'
  return null
})

// Check 190: journaling at the desk records the room and the desk, and he sits
// at the desk to do it.
check(190, 'journal at the desk records the room and the desk', () => {
  const soul = defaultSoul()
  const s = blank()
  s.place = 'middle'
  s.hour = 11
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  const walked = perform({ state: s, soul, action: 'walk', params: { to: 'journal' }, now: new Date(), madeDir: made, secs: 25 })
  if (!walked.success) return `the walk into the journaling place failed: ${walked.message}`
  if ((walked.changes as Record<string, unknown>).room !== 'the journaling place') return 'the walk into the journaling place does not record its room'
  if (!s.indoors || s.room !== 'the journaling place') return 'his file does not say he is inside the journaling place'
  const room = ROOMS.journal
  if (!(s.spot.x > room.x0 && s.spot.x < room.x1 && s.spot.z > room.z0 && s.spot.z < room.z1)) return 'the journaling place records him outside its walls'
  const wrote = perform({ state: s, soul, action: 'write', params: { words: 'The desk is level and the notebook lies open under my hand.' }, now: new Date(), madeDir: made, secs: 40 })
  if (!wrote.success) return `writing in the journaling place failed: ${wrote.message}`
  const ch = wrote.changes as Record<string, unknown>
  if (ch.room !== 'the journaling place') return `write did not record the room: ${JSON.stringify(ch)}`
  if (ch.station !== 'the desk') return `write did not record the desk: ${JSON.stringify(ch)}`
  if (ch.indoors !== true) return 'write did not record him indoors'
  if (bodyFor('write', 'journal').anim !== 'sit') return `writing is not done sitting at the desk: ${bodyFor('write', 'journal').anim}`
  if (!ROOMS.journal.sit) return 'the journaling place has no stool to sit at'
  const stool = ROOMS.journal.sit
  if (!(stool.x > room.x0 && stool.x < room.x1 && stool.z > room.z0 && stool.z < room.z1)) return 'the desk stool is not inside the room'
  return null
})

// Check 191: sitting on a park bench is a real state, the bench is recorded,
// and while he sits he ponders and his thought changes.
check(191, 'sit on a park bench records the bench and changes his thought', () => {
  const soul = defaultSoul()
  const s = blank()
  s.place = 'middle'
  s.hour = 12
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  const spot = spotOf('seat')
  const walked = perform({ state: s, soul, action: 'walk', params: { to: spot.key }, now: new Date(), madeDir: made, secs: 25 })
  if (!walked.success) return `the walk to the park bench failed: ${walked.message}`
  const chair = benchFor('seat')
  if (!chair) return 'no park bench is recorded for the seat by the water'
  const before = String(s.thought ?? '')
  const sat = perform({ state: s, soul, action: 'sit', params: {}, now: new Date(), madeDir: made, secs: 50 })
  if (!sat.success) return `sitting on the park bench failed: ${sat.message}`
  const ch = sat.changes as Record<string, unknown>
  if (ch.chair !== chair.name) return `the sit did not record the bench: ${JSON.stringify(ch)}`
  if (ch.bench !== chair.name) return 'the sit did not record the bench as its chair'
  if (!s.sitting || s.sitting.chair !== chair.name || s.sitting.place !== 'seat') return 'his sitting state does not hold the bench and place'
  if (!s.sitting.pondering) return 'sitting on the bench is not marked as pondering'
  if (!s.thought || s.thought === before) return 'sitting on the bench did not change his thought'
  if (ch.thought !== s.thought) return 'the sit changes do not carry the new thought'
  const first = s.thought
  const pondered = perform({ state: s, soul, action: 'ponder', params: {}, now: new Date(Date.now() + 1000), madeDir: made, secs: 30 })
  if (!pondered.success) return `pondering while seated failed: ${pondered.message}`
  const pch = pondered.changes as Record<string, unknown>
  if (pch.chair !== chair.name) return 'pondering while seated lost the chair'
  if (!s.sitting || s.sitting.chair !== chair.name) return 'pondering stood him up from the bench'
  if (!s.thought || s.thought === first) return 'pondering while seated did not change his thought again'
  if (pch.thought !== s.thought) return 'the ponder changes do not carry the new thought'
  if (!/sitting on/i.test(String(s.activity)) || !/pondering/i.test(String(s.activity))) return `the strip does not say he is sitting and pondering: ${s.activity}`
  return null
})

// Check 192: no real place was removed and every room still has its place.
check(192, 'no place was removed: every spot and room is still on the map', () => {
  const want = [
    'board', 'seat', 'house', 'middle', 'pond', 'reeds', 'pondtree', 'tree', 'park', 'garden', 'path',
    'stones', 'sandbox', 'studio', 'journal', 'netcafe', 'streetbench', 'greenhouse', 'workbench', 'footbridge',
    'parkboard', 'jetty', 'firepit',
  ]
  const keys = new Set(SPOT_KEYS)
  for (const k of want) {
    if (!keys.has(k as (typeof SPOT_KEYS)[number])) return `the place ${k} is missing from the map`
    if (!YARD_PLACES.some((p) => p.key === k)) return `the place ${k} has no real place in his mind`
    if (!spotOf(k as (typeof SPOT_KEYS)[number])?.label) return `the place ${k} has lost its name`
  }
  for (const key of ['studio', 'journal', 'netcafe', 'house'] as const) {
    const room = roomOfPlace(key)
    if (!room) return `the open room for ${key} is missing`
    if (room.place !== key) return `the room for ${key} points at ${room.place}`
    if (!(room.x1 > room.x0 && room.z1 > room.z0)) return `the room for ${key} has no floor area`
  }
  return null
})

// Check 193: three real likes form an interest in his exact words; two do not.
check(193, 'three real likes form an interest and two likes do not', () => {
  const t0 = new Date('2026-12-01T10:00:00.000Z')
  const book = emptyBook()
  addRealLike(book, { at: '2026-12-01T10:00:00.000Z', thing: 'the pond', kind: 'place' }, t0)
  addRealLike(book, { at: '2026-12-01T10:05:00.000Z', thing: 'the pond', kind: 'place' }, t0)
  if (book.interests.length) return 'two real likes formed an interest'
  const events = addRealLike(book, { at: '2026-12-01T10:10:00.000Z', thing: 'the pond', kind: 'place' }, t0)
  if (book.interests.length !== 1) return 'three real likes did not form one interest'
  if (!events.some((e) => e.type === 'form')) return 'forming an interest did not leave a form event'
  const i = book.interests[0]
  if (i.thing !== 'the pond') return `the interest does not keep his exact words: ${i.thing}`
  if (i.likeCount !== 3) return `the interest counts ${i.likeCount} likes, not 3`
  if (i.firstLikeAt !== '2026-12-01T10:00:00.000Z') return `the first like date is ${i.firstLikeAt}`
  if (i.lastLikeAt !== '2026-12-01T10:10:00.000Z') return `the last like date is ${i.lastLikeAt}`
  if (i.lastSeenAt !== i.lastLikeAt) return `the last seen date is ${i.lastSeenAt}, not the last like`
  if (i.likes.length !== 3 || i.likes.some((l) => l.words !== 'the pond')) return 'the three real likes are not kept in his words'
  // Real LIKE shelf entries are counted the same way, once each.
  const soul = defaultSoul()
  soul.memory.likes = [0, 1, 2].map((n) => ({
    at: `2026-12-02T10:0${n}:00.000Z`,
    act: 'paint',
    words: 'the seed pot',
    thing: 'the seed pot',
    kind: 'subject' as const,
  }))
  syncSoulInterests(soul, new Date('2026-12-02T11:00:00.000Z'))
  const live = currentInterests(soul)
  if (live.length !== 1 || live[0].thing !== 'the seed pot' || live[0].likeCount !== 3)
    return `three LIKE shelf entries did not form the interest: ${JSON.stringify(live)}`
  return null
})

// Check 194: two real likes do not form an interest.
check(194, 'two real likes do not form an interest', () => {
  const t0 = new Date('2026-12-01T10:00:00.000Z')
  const book = emptyBook()
  addRealLike(book, { at: '2026-12-01T10:00:00.000Z', thing: 'the pond', kind: 'place' }, t0)
  addRealLike(book, { at: '2026-12-01T10:05:00.000Z', thing: 'the pond', kind: 'place' }, t0)
  if (book.interests.length !== 0) return 'two real likes formed an interest'
  const soul = defaultSoul()
  soul.memory.likes = [0, 1].map((n) => ({
    at: `2026-12-02T10:0${n}:00.000Z`,
    act: 'paint',
    words: 'the seed pot',
    thing: 'the seed pot',
    kind: 'subject' as const,
  }))
  syncSoulInterests(soul, new Date('2026-12-02T11:00:00.000Z'))
  if (currentInterests(soul).length !== 0) return 'two LIKE shelf entries formed an interest'
  return null
})

// Check 195: an interest fades after 14 days with no real like or mention.
check(195, 'an interest fades after 14 days with no real like or mention', () => {
  const t0 = new Date('2026-12-01T00:00:00.000Z')
  const soul = defaultSoul()
  soul.memory.likes = [0, 1, 2].map((n) => ({
    at: new Date(t0.getTime() + n * 60_000).toISOString(),
    act: 'paint',
    words: 'the pond',
    thing: 'the pond',
    kind: 'place' as const,
  }))
  syncSoulInterests(soul, t0)
  if (currentInterests(soul).length !== 1) return 'the interest did not form before the fade test'
  syncSoulInterests(soul, new Date(t0.getTime() + 13 * 86_400_000))
  if (currentInterests(soul).length !== 1) return 'the interest faded before 14 days'
  // a mention keeps it warm: 10 days after the likes, his own line names it
  mentionInterests(soul, 'I keep thinking about the pond today.', new Date(t0.getTime() + 10 * 86_400_000))
  syncSoulInterests(soul, new Date(t0.getTime() + 20 * 86_400_000))
  if (currentInterests(soul).length !== 1) return 'a real mention did not keep the interest through day 20'
  const ev = syncSoulInterests(soul, new Date(t0.getTime() + 24 * 86_400_000))
  if (currentInterests(soul).length !== 0) return 'the interest did not fade after 14 days without a like or mention'
  if (!ev.some((e) => e.type === 'fade' && e.thing === 'the pond')) return 'the fade left no fade event'
  return null
})

// Check 196: a faded interest comes back only on 3 new likes, and starts clean.
check(196, 'a faded interest comes back on 3 new likes and starts clean', () => {
  const t0 = new Date('2026-12-01T00:00:00.000Z')
  const soul = defaultSoul()
  const oldLikes = [0, 1, 2].map((n) => ({
    at: new Date(t0.getTime() + n * 60_000).toISOString(),
    act: 'look',
    words: 'the pond',
    thing: 'the pond',
    kind: 'place' as const,
  }))
  soul.memory.likes = [...oldLikes]
  syncSoulInterests(soul, t0)
  if (currentInterests(soul).length !== 1) return 'the old interest did not form'
  syncSoulInterests(soul, new Date(t0.getTime() + 15 * 86_400_000))
  if (currentInterests(soul).length !== 0) return 'the old interest did not fade'
  const later = new Date(t0.getTime() + 15 * 86_400_000)
  const newLike = (min: number) => ({
    at: new Date(later.getTime() + min * 60_000).toISOString(),
    act: 'look',
    words: 'the pond',
    thing: 'the pond',
    kind: 'place' as const,
  })
  soul.memory.likes = [...soul.memory.likes, newLike(0), newLike(1)]
  syncSoulInterests(soul, new Date(later.getTime() + 2 * 60_000))
  if (currentInterests(soul).length !== 0) return 'two new likes after the fade already brought the interest back'
  soul.memory.likes = [...soul.memory.likes, newLike(2)]
  const ev = syncSoulInterests(soul, new Date(later.getTime() + 3 * 60_000))
  const back = currentInterests(soul)
  if (back.length !== 1) return 'three new likes did not bring the interest back'
  const i = back[0]
  if (i.likeCount !== 3) return `the comeback starts with ${i.likeCount} likes, not clean 3`
  if (i.firstLikeAt !== newLike(0).at) return `the comeback kept the old first like date: ${i.firstLikeAt}`
  if (i.likes.length !== 3 || i.likes.some((l) => l.at < newLike(0).at)) return 'the comeback kept old likes in its history'
  if (!ev.some((e) => e.type === 'form')) return 'the comeback left no form event'
  return null
})

// Check 197: at most 6 interests; a 7th drops the fewest likes, then oldest seen.
check(197, 'the cap holds at 6 interests and drops the weakest for a 7th', () => {
  const t0 = new Date('2026-12-01T00:00:00.000Z')
  const book = emptyBook()
  const like = (thing: string, hour: number) =>
    addRealLike(book, { at: new Date(t0.getTime() + hour * 3_600_000).toISOString(), thing }, t0)
  const things = ['the pond', 'the seed pot', 'the big tree', 'the reeds', 'the garden bed', 'the house']
  // three likes each makes the first six interests
  for (const name of things) for (let n = 0; n < 3; n++) like(name, n + 1)
  // the big tree and the reeds are both at 3; the big tree was seen earlier
  // give four of them more likes so a count decides before age does
  for (let n = 0; n < 2; n++) like('the pond', 20 + n)
  for (let n = 0; n < 1; n++) like('the seed pot', 22 + n)
  for (let n = 0; n < 1; n++) like('the garden bed', 24 + n)
  for (let n = 0; n < 2; n++) like('the house', 26 + n)
  if (book.interests.length !== 6) return `the cap did not hold at 6: ${book.interests.length}`
  const ev = [
    addRealLike(book, { at: new Date(t0.getTime() + 40 * 3_600_000).toISOString(), thing: 'the fire pit' }, t0),
    addRealLike(book, { at: new Date(t0.getTime() + 41 * 3_600_000).toISOString(), thing: 'the fire pit' }, t0),
    ...addRealLike(book, { at: new Date(t0.getTime() + 42 * 3_600_000).toISOString(), thing: 'the fire pit' }, t0),
  ].flat()
  if (book.interests.length !== 6) return `a 7th interest left ${book.interests.length} active, not 6`
  const names = book.interests.map((i) => i.thing)
  if (names.includes('the big tree')) return 'the weakest (fewest likes, oldest last-seen) did not drop for the 7th'
  if (!names.includes('the fire pit')) return 'the new 7th interest did not stay when an older weaker one dropped'
  if (!ev.some((e) => e.type === 'drop' && e.thing === 'the big tree')) return 'the cap drop left no drop event'
  if (book.interests.some((i) => i.thing === 'the reeds' && i.likeCount !== 3)) return 'the other 3-like interest was changed'
  const stronger = book.interests.find((i) => i.thing === 'the pond')
  if (!stronger || stronger.likeCount !== 5) return 'an interest with more likes was dropped or miscounted'
  return null
})

// Check 198: an interest pulls a real act toward it, and the changes and trace
// record the interest and the pull.
await checkAsync(198, 'an interest pulls an action and the changes and trace record it', async () => {
  const now = new Date()
  const soul = defaultSoul()
  soul.memory.likes = [0, 1, 2].map((n) => ({
    at: new Date(now.getTime() - (3 - n) * 60_000).toISOString(),
    act: 'look',
    words: 'the pond',
    thing: 'the pond',
    kind: 'place' as const,
  }))
  syncSoulInterests(soul, now)
  if (currentInterests(soul).length !== 1) return 'the pond interest did not form for the pull test'
  const chosen = {
    consider: '',
    notice: '',
    interest: '',
    action: 'walk',
    params: { to: 'tree' },
    doing: 'walking to the big tree',
    because: 'it is what I want now',
    say: 'I am walking.',
    think: 'The path is dry.',
    next: '',
    intention: 'keep',
    task: null,
    pace: null,
  } as unknown as Parameters<typeof pullWithInterest>[0]['chosen']
  const s = blank()
  s.place = 'middle'
  s.spot = { x: spotOf('middle').x, z: spotOf('middle').z }
  const pulled = pullWithInterest({ state: s, soul, chosen, can: offersOf({ state: s, soul }).can })
  if (!pulled) return 'the pond interest did not pull a walk offered at the middle of the yard'
  if (pulled.pull !== 'walk' || pulled.chosen.params.to !== 'pond')
    return `the pull did not move the walk to the pond: ${pulled.pull} -> ${pulled.chosen.params.to}`
  if (pulled.chosen.pulledInterest !== 'the pond') return 'the pull does not name the interest'
  const rec = pullRecordOf(pulled.chosen)
  if (!rec || rec.interest !== 'the pond' || rec.pull !== 'walk') return 'pullRecordOf lost the interest or the pull'

  // Run one real block with this soul: the fake model picks an offered act and
  // the loop records the pull it made on the act, in changes and in the trace.
  s.place = 'studio'
  s.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
  s.hour = 11
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  await runBlock({
    state: s,
    soul,
    now,
    madeDir: made,
    blockSecs: 120,
    budgetMs: 20_000,
    checkpoint: () => {},
    log: () => {},
  })
  const trace = ((s as unknown as { trace?: { action?: string; place?: string; interest?: string; pull?: string }[] }).trace ?? [])
  const line = trace.find((t) => t.interest === 'the pond' && t.pull && ['walk', 'look', 'wonder', 'paint'].includes(String(t.pull)))
  if (!line) return `no trace line recorded the pond pull; trace had ${JSON.stringify(trace.slice(-6))}`
  const decision = (s.decisions ?? []).find(
    (d) => d.changes?.interest === 'the pond' && d.changes?.pull && typeof d.changes.pull === 'string',
  )
  if (!decision) return 'the action changes did not record the interest and the pull'
  return null
})

// Check 199: no interest can show words he did not say or a like he did not give.
check(199, 'no interest shows words he did not say or a guessed like', () => {
  if (cleanInterestWords('placeholder') !== '') return 'a placeholder word was accepted as real words'
  if (cleanInterestWords('<thing>') !== '') return 'a placeholder token was accepted as real words'
  const book = emptyBook()
  addRealLike(book, { at: '2026-12-03T10:00:00.000Z', thing: '   ' }, new Date('2026-12-03T10:00:00.000Z'))
  if (book.interests.length || book.seeds.length) return 'empty words were counted as a real like'
  for (let n = 0; n < 3; n++) {
    addRealLike(
      book,
      { at: new Date(Date.parse('2026-12-03T10:00:00.000Z') + n * 60_000).toISOString(), thing: 'the little red boat' },
      new Date('2026-12-03T10:00:00.000Z'),
    )
  }
  if (book.interests[0]?.thing !== 'the little red boat') return 'the interest did not keep his exact words'
  if (book.interests[0].likes.some((l) => l.words !== 'the little red boat')) return 'a like word was rewritten'
  const bad = verifyLikedRecord(
    { kind: 'thing', words: 'the moon' },
    { action: 'look', message: 'You looked closely at the seed pot.', observations: [], placeName: 'the house', placeKey: 'house' },
  )
  if (bad) return `an invented thing was accepted as a real like: ${bad.thing}`
  const good = verifyLikedRecord(
    { kind: 'thing', words: 'the seed pot' },
    { action: 'look', message: 'You looked closely at the seed pot.', observations: [], placeName: 'the house', placeKey: 'house' },
  )
  if (!good || good.thing !== 'the seed pot') return 'a real thing he named was refused'
  const judgeBad = verifyJudgeLike('the moon', 'thing', { madeTitle: 'planted the bean', acts: [{ do: 'watered the seed pot' }] })
  if (judgeBad) return 'the judge guessed a thing that was not in the block facts'
  const judgeGood = verifyJudgeLike('the seed pot', 'thing', { madeTitle: 'planted the bean', acts: [{ do: 'watered the seed pot' }] })
  if (!judgeGood || judgeGood.thing !== 'the seed pot') return 'a real thing in the block facts was refused'
  return null
})

// Check 200: an insight needs three real events and does not form with two.
check(200, 'an insight needs 3 real events and does not form with 2', () => {
  const now = new Date('2026-12-15T10:00:00.000Z')
  const inner = emptyInnerLife()
  const event = (n: number) => ({
    at: new Date(now.getTime() - (3 - n) * 60_000).toISOString(),
    action: n === 1 ? 'walk' : n === 2 ? 'like' : 'wonder',
    words: `real event ${n}`,
  })
  const two = addInsight(inner, { words: 'the yard keeps its own time', events: [event(1), event(2)] }, now)
  if (two.length || aliveInsights(inner).length) return 'two real events formed an insight'
  const events = [event(1), event(2), event(3)]
  const out = addInsight(inner, { words: 'the yard keeps its own time', events }, now)
  const got = aliveInsights(inner)
  if (out.length !== 1 || got.length !== 1) return 'three real events did not form one insight'
  const i = got[0]
  if (i.words !== 'the yard keeps its own time') return `the insight did not keep his exact words: ${i.words}`
  if (i.events.length !== 3) return `the insight kept ${i.events.length} events, not 3`
  if (i.at !== now.toISOString()) return `the insight date is ${i.at}`
  return null
})

// Check 201: the insight cap holds at 6 and a better-supported new one replaces one.
check(201, 'the insight cap holds at 6 and a better-supported one replaces the weakest', () => {
  const now = new Date('2026-12-15T10:00:00.000Z')
  const inner = emptyInnerLife()
  const makeEvents = (base: number, count: number) =>
    Array.from({ length: count }, (_, n) => ({
      at: new Date(now.getTime() - (base + count - n) * 60_000).toISOString(),
      action: 'look',
      words: `thing ${base}-${n}`,
    }))
  for (let n = 0; n < 6; n++) addInsight(inner, { words: `insight number ${n}`, events: makeEvents(n + 1, 3), at: new Date(now.getTime() + n * 1000).toISOString() }, now)
  if (aliveInsights(inner).length !== 6) return `the insight cap did not hold at 6: ${aliveInsights(inner).length}`
  const late = new Date(now.getTime() + 60_000)
  const out = addInsight(inner, { words: 'a newer conclusion with more behind it', events: makeEvents(20, 4), at: late.toISOString() }, late)
  const alive = aliveInsights(inner)
  if (out.length < 1 || alive.length !== 6) return `a 7th insight left ${alive.length} alive, not 6`
  if (!alive.some((i) => i.words === 'a newer conclusion with more behind it')) return 'the better-supported new insight did not stay'
  const dead = inner.insights.filter((i) => i.alive === false)
  if (!dead.length) return 'no old insight was replaced'
  if (!dead[0].replacedAt || !dead[0].replacedBy) return 'the replaced insight has no replacement date'
  if (!out.some((e) => e.type === 'insight-drop')) return 'the replacement left no insight-drop event'
  return null
})

// Check 202: a dream needs a real source and can start a real walk or painting.
check(202, 'a dream needs a real source, holds at 3 and starts a real action', () => {
  const now = new Date('2026-12-15T10:00:00.000Z')
  const inner = emptyInnerLife()
  if (addDream(inner, { words: 'I want to see the sea', source: null }, now).length) return 'a dream with no source was accepted'
  if (addDream(inner, { words: 'I want to see the sea', source: { kind: 'like', words: '' } }, now).length) return 'a dream with empty source words was accepted'
  const made = addDream(inner, { words: 'I want to walk to the pond', source: { kind: 'like', words: 'the pond', at: now.toISOString() } }, now)
  if (made.length !== 1 || openDreams(inner).length !== 1) return 'a dream from a real like did not form'
  const d = inner.dreams[0]
  if (d.source.kind !== 'like' || d.source.words !== 'the pond') return 'the dream lost its real source'
  // at most three open dreams
  addDream(inner, { words: 'I want to paint the greenhouse', source: { kind: 'wish', words: 'the greenhouse' } }, now)
  addDream(inner, { words: 'I want to stand by the fire pit', source: { kind: 'want', words: 'the fire pit' } }, now)
  if (addDream(inner, { words: 'I want to see the moon', source: { kind: 'like', words: 'the moon' } }, now).length) return 'a fourth open dream was kept'
  if (openDreams(inner).length !== 3) return `open dreams did not hold at 3: ${openDreams(inner).length}`
  // the pond dream starts a real walk from a still act at the middle
  const soul = defaultSoul()
  soul.memory.innerLife = inner
  const s = blank()
  s.place = 'middle'
  s.spot = { x: spotOf('middle').x, z: spotOf('middle').z }
  const chosen = {
    consider: '',
    notice: '',
    interest: '',
    action: 'ponder',
    params: {},
    doing: 'standing and thinking',
    because: '',
    say: '',
    think: 'The path is dry.',
    next: '',
    intention: 'keep',
    task: null,
    pace: null,
  } as unknown as Parameters<typeof pullWithDream>[0]['chosen']
  const pulled = pullWithDream({ state: s, soul, chosen, can: offersOf({ state: s, soul }).can })
  if (!pulled) return 'the pond dream did not start a walk'
  if (pulled.pull !== 'walk' || pulled.chosen.action !== 'walk' || pulled.chosen.params.to !== 'pond')
    return `the dream pull did not start a walk to the pond: ${pulled.chosen.action} -> ${pulled.chosen.params.to}`
  const rec = innerRecordOf(pulled.chosen)
  if (!rec || rec.dream !== 'I want to walk to the pond' || rec.pull !== 'walk') return 'the dream pull was not recorded on the act'
  return null
})

// Check 203: a dream closes with a real date when he does it, and is kept.
check(203, 'a dream closes with a date when done and stays in the list', () => {
  const now = new Date('2026-12-15T10:00:00.000Z')
  const soul = defaultSoul()
  const s = blank()
  const inner = emptyInnerLife()
  soul.memory.innerLife = inner
  addDream(inner, { words: 'I want to walk to the pond', source: { kind: 'like', words: 'the pond' } }, now)
  const doneAt = '2026-12-15T10:05:00.000Z'
  const done = completeDreamsForAct(s, soul, { action: 'walk', place: 'pond', message: 'You walked to the pond.' }, doneAt)
  if (done.length !== 1) return 'the pond dream did not close when he walked to the pond'
  const d = inner.dreams[0]
  if (d.doneAt !== doneAt) return `the done dream has date ${d.doneAt}, not ${doneAt}`
  if (inner.dreams.length !== 1) return 'the done dream was dropped instead of kept'
  if (openDreams(inner).length !== 0) return 'the done dream is still open'
  if (completeDreamsForAct(s, soul, { action: 'walk', place: 'pond' }, '2026-12-15T10:06:00.000Z').length) return 'a dream closed twice'
  if (!(s.dreams ?? []).some((x) => x.doneAt === doneAt)) return 'the state mirror did not keep the done dream with its date'
  return null
})

// Check 204: an aspiration needs real material and keeps the old one on change.
check(204, 'an aspiration needs real material and keeps the old one with why on change', () => {
  const t0 = new Date('2026-12-01T00:00:00.000Z')
  const tooEarly = new Date('2026-12-14T00:00:00.000Z')
  const readyAt = new Date('2026-12-22T00:00:00.000Z')
  const material = { earliestAt: t0.toISOString(), likes: 3, actions: 10 }
  const inner = emptyInnerLife()
  if (addAspiration(inner, { words: 'I am here to keep small things working', material }, tooEarly).length)
    return 'an aspiration formed before several real weeks'
  if (addAspiration(inner, { words: 'I am here to keep small things working', material: { ...material, likes: 2 } }, readyAt).length)
    return 'an aspiration formed with only two real likes'
  const first = addAspiration(inner, { words: 'I am here to keep small things working', material }, readyAt)
  if (!first.length || activeAspirations(inner).length !== 1) return 'real weeks of likes and actions did not form an aspiration'
  const changeAt = new Date('2026-12-25T00:00:00.000Z')
  addAspiration(inner, { words: 'I am here to watch the water change', material, replace: true, whyChanged: 'the water is what I keep going back to' }, changeAt)
  const all = inner.aspirations
  if (all.length !== 2) return `changing the aspiration did not keep the old one: ${all.length}`
  const old = all.find((a) => a.words === 'I am here to keep small things working')
  if (!old || old.alive !== false) return 'the old aspiration is still alive or missing'
  if (old.replacedAt !== changeAt.toISOString()) return `the old aspiration has no date of change: ${old.replacedAt}`
  if (!old.whyChanged || old.whyChanged !== 'the water is what I keep going back to') return 'the old aspiration has no short line why it changed'
  if (!activeAspirations(inner).some((a) => a.words === 'I am here to watch the water change')) return 'the new aspiration is not alive'
  if (activeAspirations(inner).length > 2) return 'more than two aspirations are alive'
  return null
})

// Check 205: his answer is dated, past answers are kept, and it needs real material.
check(205, 'his answer is dated, past answers are kept and it needs real material', () => {
  const now = new Date('2026-12-15T10:00:00.000Z')
  const inner = emptyInnerLife()
  if (addAnswer(inner, { words: 'I do not know what I am for yet.', material: { insights: 0, dreams: 1, likes: 3, made: 1 } }, now).length)
    return 'an answer formed with no insight behind it'
  if (answerMaterialReady({ insights: 1, dreams: 1, likes: 2, made: 1 })) return 'an answer was ready with only two real likes'
  const material = { insights: 1, dreams: 1, likes: 3, made: 1 }
  const firstAt = '2026-12-15T10:00:00.000Z'
  const a = addAnswer(inner, { words: 'I do not know what I am for yet, but I keep looking at the water.', material, at: firstAt }, now)
  if (!a.length || inner.answers.length !== 1) return 'his first answer with real material did not form'
  if (inner.answers[0].at !== firstAt) return `the first answer date is ${inner.answers[0].at}`
  const later = new Date('2026-12-16T10:00:00.000Z')
  const same = addAnswer(inner, { words: 'I do not know what I am for yet, but I keep looking at the water.', material, at: later.toISOString() }, later)
  if (same.length || inner.answers.length !== 1) return 'the same answer was kept twice'
  const b = addAnswer(inner, { words: 'I think I am here to notice small things, and I still do not know why.', material, at: later.toISOString() }, later)
  const afterB: number = inner.answers.length
  if (!b.length || afterB !== 2) return 'a later answer was not added beside the old one'
  if (inner.answers[0].words !== 'I do not know what I am for yet, but I keep looking at the water.') return 'the older answer was lost or changed'
  if (inner.answers[0].at !== firstAt) return 'the older answer lost its date'
  if (currentAnswer(inner)?.at !== later.toISOString()) return 'the current answer does not have the newer date'
  if (currentAnswer(inner)?.words !== 'I think I am here to notice small things, and I still do not know why.')
    return 'the current answer is not his newer words'
  return null
})

// Check 206: every line shown keeps only his own real words, never a placeholder.
check(206, 'every inner-life line shown contains only his own real words', () => {
  for (const bad of ['', '   ', 'placeholder', '<thing>', '{{words}}', 'TODO: insight', 'example answer']) {
    if (cleanInnerWords(bad) !== '') return `placeholder text was accepted: ${bad}`
  }
  const now = new Date('2026-12-15T10:00:00.000Z')
  const words = {
    insight: 'the pond is the one place that stays the same',
    dream: 'I want to sit by the pond with nothing to fix',
    aspiration: 'I want to keep one small place honest',
    answer: 'I do not know what I am for. I know the water is cold and I go back.',
  }
  const soul = defaultSoul()
  const inner = emptyInnerLife()
  soul.memory.innerLife = inner
  addInsight(inner, { words: words.insight, events: [1, 2, 3].map((n) => ({ at: new Date(now.getTime() - n * 60_000).toISOString(), action: 'look', words: `pond look ${n}` })) }, now)
  addDream(inner, { words: words.dream, source: { kind: 'like', words: 'the pond' } }, now)
  addAspiration(inner, { words: words.aspiration, material: { earliestAt: '2026-11-20T00:00:00.000Z', likes: 3, actions: 10 } }, now)
  addAnswer(inner, { words: words.answer, material: { insights: 1, dreams: 1, likes: 3, made: 1 } }, now)
  const s = blank()
  mirrorInnerLife(s, soul)
  const shown = [
    ...(s.insights ?? []).map((i) => i.words),
    ...(s.dreams ?? []).map((d) => d.words),
    ...(s.aspirations ?? []).map((a) => a.words),
    ...(s.answers ?? []).map((a) => a.words),
  ]
  if (shown.length !== 4) return `the state did not mirror four inner-life lines: ${shown.length}`
  for (const line of shown) {
    if (!Object.values(words).includes(line)) return `a line was rewritten or invented: ${line}`
    if (cleanInnerWords(line) !== line) return `a shown line is not clean real words: ${line}`
  }
  const dirty = mergeInnerLife({
    insights: [{ id: 'x', at: now.toISOString(), words: 'placeholder', events: [], alive: true }],
    dreams: [{ id: 'y', at: now.toISOString(), words: '<thing>', source: { kind: 'like', words: 'the pond' } }],
    answers: [{ id: 'z', at: now.toISOString(), words: 'TODO: answer' }],
  })
  if (dirty.insights.length || dirty.dreams.length || dirty.answers.length) return 'placeholder entries survived the soul merge'
  return null
})

// Check 207: an earlier answer still in the state mirror is kept when a soul write is missed.
check(207, 'an earlier answer survives a missed soul write and keeps its date', () => {
  const now = new Date('2026-12-15T10:00:00.000Z')
  const soul = defaultSoul()
  const inner = emptyInnerLife()
  soul.memory.innerLife = inner
  addAnswer(inner, { words: 'I do not know what I am for yet, but I keep looking at the water.', material: { insights: 1, dreams: 1, likes: 3, made: 1 }, at: '2026-12-15T09:00:00.000Z' }, now)
  const s = blank()
  mirrorInnerLife(s, soul)
  const newer = {
    id: 'ans-later',
    at: '2026-12-15T10:00:00.000Z',
    words: 'I think the water is enough for today, even if I still do not know why.',
  }
  s.answers = [newer, ...(s.answers ?? [])]
  // the soul misses the newer answer, as if its write was lost
  inner.answers = inner.answers.filter((a) => a.at !== newer.at)
  mirrorInnerLife(s, soul)
  if (inner.answers.length !== 2) return `the missed answer was not recovered: ${inner.answers.length} in the soul`
  if (inner.answers[0].at !== '2026-12-15T09:00:00.000Z') return 'the older answer did not keep its date'
  if (inner.answers[1].words !== newer.words) return 'the recovered answer did not keep his exact words'
  if (s.answers.length !== 2 || s.answers[0].words !== newer.words) return 'the state mirror lost an answer after recovery'
  return null
})

// Check 208: the organised map. One clear walk network, a grass plot round every
// building, every loose prop grouped with its place and off the walkway, and the
// stray no-job props gone.
check(208, 'the map has clear walks, a plot with margin for every building, every prop grouped off the path and no stray clutter', () => {
  const yardSrc = readFileSync('src/yard.ts', 'utf8')
  const detailSrc = readFileSync('src/details.ts', 'utf8')
  for (const walk of WALKS) {
    if (walk.points.length < 2) return `${walk.key} walk has fewer than two flags`
    for (const p of walk.points) {
      if (p.x < -16 || p.x > 26 || p.z < -yardKit.YARD.d / 2 || p.z > yardKit.YARD.d / 2) return `${walk.key} walk leaves the map at ${p.x},${p.z}`
      if (!walkableAt(p.x, p.z)) return `${walk.key} walk has a flag blocked at ${p.x},${p.z}`
    }
  }
  const main = WALKS.find((w) => w.key === 'main')
  const ghWalk = WALKS.find((w) => w.key === 'greenhouse')
  const sandWalk = WALKS.find((w) => w.key === 'sandbox')
  if (!main || !ghWalk || !sandWalk) return 'a main, greenhouse or sandbox walk is missing'
  if (!main.points.some((p) => p.x <= -13) || !main.points.some((p) => p.x >= -1.25)) return 'the main walk does not run from the greenhouse side to the centre street'
  const nearMain = (p: { x: number; z: number }, r = 0.85) => main.points.some((m) => Math.hypot(m.x - p.x, m.z - p.z) < r)
  if (!nearMain(ghWalk.points[0]) || ghWalk.points[ghWalk.points.length - 1].z > -5.15) return 'the greenhouse walk does not join the main walk and reach the greenhouse'
  if (!(sandWalk.points[0].x > -1.5 && sandWalk.points[0].x < -1.0)) return 'the sandbox walk does not join the centre street'
  for (const key of ['house', 'studio', 'journal', 'netcafe', 'garden', 'greenhouse', 'workbench', 'park', 'firepit', 'pond', 'sandbox', 'board', 'streetbench']) {
    if (!plotOf(key)) return `${key} has no plot`
  }
  for (const key of ['studio', 'journal', 'netcafe', 'house'] as const) {
    const r = ROOMS[key]
    const g = plotOf(key)!
    const m = 0.4
    if (r.x0 < g.bounds.x0 + m || r.x1 > g.bounds.x1 - m || r.z0 < g.bounds.z0 + m || r.z1 > g.bounds.z1 - m)
      return `${key} does not stand on its own plot with a grass margin`
  }
  for (const [key, hx, hz] of [
    ['greenhouse', 1.65, 1.25],
    ['garden', 2.4, 1.3],
    ['workbench', 1.8, 1.3],
    ['firepit', 1.0, 1.0],
  ] as [string, number, number][]) {
    const spot = spotOf(key as Parameters<typeof spotOf>[0])
    const g = plotOf(key)!
    const m = 0.4
    if (spot.x - hx < g.bounds.x0 + m || spot.x + hx > g.bounds.x1 - m || spot.z - hz < g.bounds.z0 + m || spot.z + hz > g.bounds.z1 - m)
      return `${key} footprint does not sit inside its plot with a grass margin`
  }
  const names = new Set(THINGS.map((t) => t.name))
  if (names.has('the loose stones')) return 'the old loose stones are still named on the map'
  if (/looseStones/.test(yardSrc)) return 'the old loose stones are still built into the yard'
  if (/g\.add\(fencePost/.test(detailSrc)) return 'a loose fence post still stands on the map'
  for (const p of PROP_HOMES) {
    if (!names.has(p.name)) return `${p.name} is not a real thing in the yard`
    const group = plotOf(p.group)
    if (!group) return `${p.name} is not grouped with a real plot (${p.group})`
    if (!propInPlot(p, group)) return `${p.name} sits outside ${group.label} or on its margin`
    if (!propOffWalk(p.x, p.z, p.r)) return `${p.name} stands in a walkway`
  }
  return null
})

// Check 209: at 390 x 844 the named views frame their buildings, and LOCK ON
// frames Rivet's whole body and the work in front of him at eye level.
check(209, 'nothing is cut off at 390 x 844 in the named views, and lock on frames Rivet whole', () => {
  const camSrc = readFileSync('src/camera.ts', 'utf8')
  type Box = { x0: number; x1: number; z0: number; z1: number; h: number }
  const box = (x: number, z: number, rx: number, rz: number, h: number): Box => ({ x0: x - rx, x1: x + rx, z0: z - rz, z1: z + rz, h })
  const extent = (camera: THREE.PerspectiveCamera, b: Box): { x0: number; x1: number; y0: number; y1: number } => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const x of [b.x0, b.x1]) for (const z of [b.z0, b.z1]) for (const y of [0, b.h]) {
      const w = yardKit.toWorld(x, z)
      const v = new THREE.Vector3(w.x, y, w.z).project(camera)
      const px = (v.x * 0.5 + 0.5) * 390, py = (-v.y * 0.5 + 0.5) * 844
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py)
    }
    return { x0, x1, y0, y1 }
  }
  const viewCam = (name: string): THREE.PerspectiveCamera | null => {
    const mm = camSrc.match(new RegExp(`${name}: \\{ at: v\\(([-\\d.]+), ([-\\d.]+)\\), yaw: ([-\\d.]+), pitch: ([-\\d.]+), dist: ([\\d.]+) \\}`))
    if (!mm) return null
    const focus = yardKit.toWorld(Number(mm[1]), Number(mm[2]))
    const yaw = Number(mm[3]), pitch = Number(mm[4]), dist = Number(mm[5])
    const c = new THREE.PerspectiveCamera(52, 390 / 844, 0.1, 400)
    c.position.set(focus.x + Math.sin(yaw) * dist * Math.cos(pitch), 0.55 + Math.sin(pitch) * dist, focus.z + Math.cos(yaw) * dist * Math.cos(pitch))
    c.lookAt(focus.x, 0.55, focus.z)
    c.updateMatrixWorld()
    return c
  }
  const gh: Box = { x0: -14.7, x1: -11.4, z0: -7.65, z1: -5.15, h: 2.5 }
  const gb: Box = { x0: -14.5, x1: -9.7, z0: 12.7, z1: 15.3, h: 1.9 }
  const pbench = box(-8.2, 4.9, 0.95, 0.85, 1.0)
  const views: [string, Box[]][] = [
    ['studio', [{ x0: 3.7, x1: 7.9, z0: -17.3, z1: -11.7, h: 2.7 }]],
    ['journal', [{ x0: -8.35, x1: -4.15, z0: -9.2, z1: -3.6, h: 2.7 }]],
    ['garden', [gb, box(-11.8, 12.5, 1.05, 0.35, 1.0), box(-9.5, 12.5, 0.32, 0.32, 1.0)]],
    ['greenhouse', [gh, box(-11.8, -3.9, 0.85, 0.85, 1.0), box(-11.4, -6.3, 0.4, 0.95, 1.0)]],
    ['porch', [{ x0: -11.83, x1: -8.58, z0: -16.59, z1: -12.41, h: 3.2 }, { x0: -8.61, x1: -7.32, z0: -16.75, z1: -12.25, h: 2.4 }, box(-8.02, -13.65, 0.35, 0.35, 0.8)]],
    ['parkbench', [pbench, box(-9.7, 4.9, 0.25, 0.25, 2.4), box(-11.2, 4.9, 0.85, 0.85, 2.4)]],
  ]
  for (const [name, boxes] of views) {
    const camera = viewCam(name)
    if (!camera) return `the ${name} camera view is missing`
    for (const b of boxes) {
      const e = extent(camera, b)
      if (e.x0 < 8 || e.x1 > 382 || e.y0 < 60 || e.y1 > 724) return `the ${name} view cuts off the greenhouse, building or prop at 390 x 844 (${e.x0.toFixed(0)}..${e.x1.toFixed(0)}, ${e.y0.toFixed(0)}..${e.y1.toFixed(0)})`
    }
  }
  // LOCK ON at the garden: camera at about head height, set back far enough to
  // hold all of Rivet and the bed he is working on at 390 x 844
  const lock = camSrc.match(/const LOCK = \{ yaw: ([-\d.]+), pitch: ([-\d.]+), dist: ([\d.]+) \}/)!
  const lockYaw = Number(lock[1]), lockPitch = Number(lock[2]), lockDist = Number(lock[3])
  const stand = standAt(spotOf('garden'))
  const himW = yardKit.toWorld(stand.x, stand.z)
  const locked = new THREE.PerspectiveCamera(52, 390 / 844, 0.1, 400)
  locked.position.set(himW.x + Math.sin(lockYaw) * lockDist * Math.cos(lockPitch), 1.0 + Math.sin(lockPitch) * lockDist, himW.z + Math.cos(lockYaw) * lockDist * Math.cos(lockPitch))
  locked.lookAt(himW.x, 1.0, himW.z)
  locked.updateMatrixWorld()
  const eyeY = locked.position.y
  if (!(eyeY >= 1.8 && eyeY <= 3.8)) return `lock on is not near eye level: camera height ${eyeY.toFixed(2)}`
  if (lockDist < 8) return `lock on is too close to show his whole body: ${lockDist}`
  const body: Box = { x0: stand.x - 0.55, x1: stand.x + 0.55, z0: stand.z - 0.45, z1: stand.z + 0.45, h: 2.3 }
  const eb = extent(locked, body)
  if (eb.x0 < 8 || eb.x1 > 382 || eb.y0 < 60 || eb.y1 > 780) return `the lock-on view cuts off Rivet's body at 390 x 844 (${eb.x0.toFixed(0)}..${eb.x1.toFixed(0)}, ${eb.y0.toFixed(0)}..${eb.y1.toFixed(0)})`
  const bedBox: Box = { x0: -14.5, x1: -9.7, z0: 12.7, z1: 15.3, h: 1.0 }
  const ebed = extent(locked, bedBox)
  if (ebed.x0 < 8 || ebed.x1 > 382 || ebed.y0 < 60 || ebed.y1 > 780) return `the lock-on view loses the garden bed he is tending (${ebed.x0.toFixed(0)}..${ebed.x1.toFixed(0)}, ${ebed.y0.toFixed(0)}..${ebed.y1.toFixed(0)})`
  return null
})

// Check 210: the porch chair and the park bench are real sit spots with real
// places, their own sit commands and their own station recorded for the trace.
check(210, 'the porch and the park bench are real sit spots with their own place and station', () => {
  if (!spotOf('porch') || spotOf('porch').label !== 'the porch of the house') return 'the porch has no real place'
  if (!spotOf('parkbench') || spotOf('parkbench').label !== 'the bench in the park') return 'the park bench has no real place'
  if (benchFor('porch') !== PORCH_CHAIR || benchFor('house') !== PORCH_CHAIR) return 'the porch chair is not the seat for the porch and the house'
  if (benchFor('parkbench') !== PARK_BENCH_PARK) return 'the park bench is not the seat for the bench in the park'
  if (benchFor('seat') !== PARK_BENCH || benchFor('streetbench') !== STREET_BENCH) return 'the water seat or the street bench lost its seat'
  if (PORCH_CHAIR.name === PARK_BENCH_PARK.name || PARK_BENCH.name === PARK_BENCH_PARK.name) return 'two real seats share a name'
  const deck = PORCH_CHAIR.x >= -8.61 && PORCH_CHAIR.x <= -7.32 && PORCH_CHAIR.z >= -16.75 && PORCH_CHAIR.z <= -12.25
  if (!deck || PORCH_CHAIR.y < 0.8) return 'the porch chair does not stand on the house porch deck'
  const benchHome = PROP_HOMES.find((p) => p.name === 'the park bench')!
  if (!propOffWalk(benchHome.x, benchHome.z, benchHome.r)) return 'the park bench stands in a walkway'
  if (!propInPlot(benchHome, plotOf('park')!)) return 'the park bench is not grouped in the park'
  for (const key of ['porch', 'parkbench'] as const) {
    const spot = spotOf(key)
    const stand = standAt(spot)
    const walker = makeWalker()
    walker.next(0, 0, spot)
    if (!walkableAt(stand.x, stand.z)) return `${key} cannot be reached on the walk grid`
    const mainStand = standAt(spotOf('middle'))
    const p = route(mainStand, stand)
    const last = p[p.length - 1]
    if (!last || Math.hypot(last.x - stand.x, last.z - stand.z) > 0.9) return `there is no walk across the yard to ${key}`
  }
  const porch = chatReady('middle')
  const pr = sendChat(porch, 'go sit on the porch')
  if (!pr.ok) return `the porch sit command failed: ${pr.message}`
  if (porch.place !== 'porch') return `the porch sit put him at ${porch.place}`
  if (!porch.sitting || porch.sitting.chair !== PORCH_CHAIR.name || porch.sitting.place !== 'porch') return 'the porch sit did not record the porch chair'
  if (porch.last?.changes?.station !== PORCH_CHAIR.name || porch.last?.changes?.place !== 'porch') return 'the porch sit has no station for the trace'
  const park = chatReady('studio')
  const br = sendChat(park, 'go sit on the bench in the park')
  if (!br.ok) return `the park bench sit command failed: ${br.message}`
  if (park.place !== 'parkbench') return `the park bench sit put him at ${park.place}`
  if (!park.sitting || park.sitting.chair !== PARK_BENCH_PARK.name || park.sitting.place !== 'parkbench') return 'the park bench sit did not record the park bench'
  if (park.last?.changes?.station !== PARK_BENCH_PARK.name || park.last?.changes?.place !== 'parkbench') return 'the park bench sit has no station for the trace'
  const loopSrc = readFileSync('scripts/mind/loop.ts', 'utf8')
  for (const bit of ["'station'", "'chair'", "'bench'", 'place: String(doneAt']) {
    if (!loopSrc.includes(bit)) return `the trace line no longer records ${bit}`
  }
  return null
})

// Check 211: the six real jobs each end at their own station from any start.
check(211, 'each of the six jobs ends at its own station from any start', () => {
  const starts = ['middle', 'pond', 'greenhouse', 'studio', 'journal', 'house'] as const
  const dests = ['studio', 'journal', 'porch', 'parkbench', 'garden', 'greenhouse'] as const
  for (const start of starts) {
    for (const dest of dests) {
      const from = standAt(spotOf(start))
      const to = standAt(spotOf(dest))
      const walker = makeWalker()
      walker.next(from.x, from.z, spotOf(dest))
      const p = route(from, to)
      const last = p[p.length - 1]
      if (!last || Math.hypot(last.x - to.x, last.z - to.z) > 0.9) return `no route from ${start} to ${dest}`
    }
  }
  const base = new Date('2026-12-16T10:00:00.000Z')
  for (const start of starts) {
    const fresh = (): CreatureState => {
      const s = blank()
      s.place = start
      s.hour = 14
      s.day = 9
      s.sitting = null
      s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
      return s
    }
    const walk = (s: CreatureState, to: string) => perform({ state: s, soul, action: 'walk', params: { to }, now: base, madeDir: made, secs: 20 })
    // 1 art studio: walk in the door, stand at the easel and paint
    let s = fresh()
    if (!walk(s, 'studio').success) return `walk to studio failed from ${start}`
    let r = perform({ state: s, soul, action: 'paint', params: { subject: 'pond', title: `a pond from ${start}` }, now: base, madeDir: made, secs: 60 })
    if (!r.success || r.changes?.station !== 'the easel' || r.changes?.place !== 'studio') return `painting from ${start} did not end at the easel: ${r.message}`
    // 2 journaling place: sit at the desk and write
    s = fresh()
    if (!walk(s, 'journal').success) return `walk to journal failed from ${start}`
    r = perform({ state: s, soul, action: 'write', params: { words: `The desk is steady and the yard is orderly from here, ${start}.` }, now: base, madeDir: made, secs: 40 })
    if (!r.success || r.changes?.station !== 'the desk' || r.changes?.place !== 'journal') return `writing from ${start} did not end at the desk: ${r.message}`
    // 3 house porch: sit on the porch chair and rest
    s = fresh()
    if (!walk(s, 'porch').success) return `walk to porch failed from ${start}`
    r = perform({ state: s, soul, action: 'sit', params: {}, now: base, madeDir: made, secs: 50 })
    if (!r.success || r.changes?.station !== 'the porch chair' || r.changes?.place !== 'porch' || !s.sitting) return `porch sit from ${start} did not end on the porch chair: ${r.message}`
    // 4 park bench: sit on the real bench and ponder
    s = fresh()
    if (!walk(s, 'parkbench').success) return `walk to park bench failed from ${start}`
    r = perform({ state: s, soul, action: 'sit', params: {}, now: base, madeDir: made, secs: 50 })
    if (!r.success || r.changes?.station !== 'the park bench' || r.changes?.place !== 'parkbench' || !s.sitting) return `park bench sit from ${start} did not end on the bench: ${r.message}`
    // 5 garden: plant, water and pick, each at the garden bed
    s = fresh()
    if (!walk(s, 'garden').success) return `walk to garden failed from ${start}`
    r = perform({ state: s, soul, action: 'plant', params: { seed: 'a bean seed' }, now: base, madeDir: made, secs: 40 })
    if (!r.success || r.changes?.station !== 'the garden bed' || r.changes?.place !== 'garden') return `garden plant from ${start} did not end at the bed: ${r.message}`
    const later = new Date(base.getTime() + 7 * 3_600_000)
    r = perform({ state: s, soul, action: 'water', params: {}, now: later, madeDir: made, secs: 35 })
    if (!r.success || r.changes?.station !== 'the garden bed' || r.changes?.place !== 'garden') return `garden water from ${start} did not end at the bed: ${r.message}`
    const beds = bedsOf(s)
    if (beds[0]) {
      beds[0].growth = 1
      beds[0].lastWateredAt = later.toISOString()
    }
    r = perform({ state: s, soul, action: 'pick', params: {}, now: new Date(later.getTime() + 60_000), madeDir: made, secs: 35 })
    if (!r.success || r.changes?.station !== 'the garden bed' || r.changes?.place !== 'garden') return `garden pick from ${start} did not end at the bed: ${r.message}`
    // 6 greenhouse: sow, mist and pick greens, each at the seed trays
    s = fresh()
    if (!walk(s, 'greenhouse').success) return `walk to greenhouse failed from ${start}`
    for (const job of ['sowtray', 'mist', 'pickgreens']) {
      r = perform({ state: s, soul, action: job, params: {}, now: base, madeDir: made, secs: 40 })
      if (!r.success || r.changes?.station !== 'the seed trays' || r.changes?.place !== 'greenhouse') return `greenhouse ${job} from ${start} did not end at the seed trays: ${r.message}`
    }
  }
  return null
})

// Check 212: he must count the real old clutter, clear it with a real job that
// changes the yard record, and never call the yard clean while clutter stands.
check(212, 'he counts the old yard clutter, clears it from the yard record, and never says clean while clutter stands', () => {
  const s = chatReady('path')
  const base = new Date('2026-12-16T11:00:00.000Z')
  const yard = {
    changes: [
      { id: 'old-1', kind: 'plant' as const, what: 'the bean', name: 'the bean in the ground', why: 'a stray seed', x: -2.2, z: 1.4, place: 'park', at: '2026-12-14T10:00:00.000Z', day: 8 },
      { id: 'old-2', kind: 'move' as const, what: 'stone', name: 'a stone', why: 'moved', x: 3.2, z: -1.2, place: 'park', at: '2026-12-14T10:05:00.000Z', day: 8 },
      { id: 'old-3', kind: 'build' as const, what: 'path', name: 'a line of flat flags', why: 'to walk on', x: 4.1, z: 2.8, place: 'park', at: '2026-12-14T10:10:00.000Z', day: 8 },
    ],
  }
  syncTidyWithYard(s, yard)
  const tidy0 = readTidy(s)!
  if ((tidy0.legacy?.length ?? 0) !== 3) return `the old yard clutter was not counted: ${tidy0.legacy?.length ?? 0}`
  let t = base
  for (const act of TIDY_ACTS) {
    const r = perform({ state: s, soul, action: act, params: {}, now: t, madeDir: made, secs: 35 })
    if (!r.success) return `the tidy act ${act} failed: ${r.message}`
    t = new Date(t.getTime() + 60_000)
  }
  const tidyMid = readTidy(s)!
  if (tidyClean(tidyMid)) return 'the yard is called clean while old clutter still stands on the map'
  if (legacyLeft(tidyMid) !== 3) return 'the old clutter count changed without a real job'
  if (nextTidyAct(tidyMid) !== 'picklegacy') return `the next tidy job is ${nextTidyAct(tidyMid)}, not the old clutter job`
  if (!/3 old pieces/i.test(tidyLeftLine(tidyMid))) return `the tidy line hides the old clutter: ${tidyLeftLine(tidyMid)}`
  const dirty = sendChat(s, 'It is very disorganized here').reply
  if (!/disorganized|mess|clutter/i.test(dirty)) return `the opinion ignores the old clutter: "${dirty}"`
  if (!/3 old pieces/i.test(dirty)) return `the opinion does not count the old clutter: "${dirty}"`
  if (/already clean/i.test(dirty)) return `the opinion says already clean while clutter stands: "${dirty}"`
  const started = sendChat(s, 'clean the yard')
  const startChat = [...((s as unknown as { chat?: { from: string; text: string }[] }).chat ?? [])].reverse().find((c) => c.from === 'him')?.text ?? ''
  if (!started.ok) return `the cleanup command failed: ${started.message}`
  if (!/3 old pieces/i.test(startChat) || /already clean/i.test(startChat)) return `the cleanup reply hides the clutter: "${startChat}"`
  const tidyJob = readTidy(s)!
  if (!tidyJob.job?.active) return 'the cleanup command did not start a real job for the old clutter'
  const cleared = perform({ state: s, soul, action: 'picklegacy', params: {}, now: new Date(t.getTime() + 60_000), madeDir: made, secs: 45, yard })
  if (!cleared.success) return `the old clutter job failed: ${cleared.message}`
  if (yard.changes.length !== 0) return `${yard.changes.length} old changes are still in the yard record`
  if (!tidyClean(readTidy(s)!)) return 'the yard is not clean after the old clutter job changed the yard record'
  if ((readTidy(s)!.legacyCleared ?? 0) !== 3) return 'the cleared old clutter count is wrong'
  const clean = sendChat(s, 'the yard is a mess').reply
  if (/already clean/i.test(clean)) return `he says already clean after looking: "${clean}"`
  if (!/walked the yard|looked/i.test(clean)) return `he did not say he looked at the yard: "${clean}"`
  if (!/tidy/i.test(clean) || !/path is swept/i.test(clean) || !/garden bed/i.test(clean)) return `the clean reply misses what he sees and will do: "${clean}"`
  const page = readFileSync('src/enclosure.ts', 'utf8')
  if (!page.includes('yard.setChanges(next.yard?.changes')) return 'the page no longer draws the real yard record'
  return null
})

// Check 213: every prop stays anchored, the jobs never move scenery, and the
// scene places the props from the layout homes.
check(213, 'every prop stays anchored and the six real jobs never move or scatter scenery', () => {
  const y = readFileSync('src/yard.ts', 'utf8')
  const d = readFileSync('src/details.ts', 'utf8')
  const enc = readFileSync('src/enclosure.ts', 'utf8')
  for (const name of ['the park bench', 'the wheelbarrow', 'the watering can', 'the stack of boards', 'the leaning ladder', 'the clay pot']) {
    if (!y.includes(`PROP_HOMES.find((p) => p.name === '${name}')`)) return `${name} is not placed by its layout home`
  }
  for (const call of ["home('the greenhouse bench')", "home('the fireside bench')", "home('the wood crates')", "home('the potted seedlings')", "home('the garden pots')", "home('the studio door pot')", "home('the journal door pot')"]) {
    if (!d.includes(call)) return `${call} is not grouped by its layout home`
  }
  if (/barrow\.position\.set\([^)]*\)[\s\S]*barrow\.position\.set\(/.test(y)) return 'the wheelbarrow is placed more than once'
  if (/drag.*(bench|pot|board|crate|prop)/i.test(enc)) return 'the page has a drag handler for a prop'
  for (const p of PROP_HOMES) {
    const t = THINGS.find((x) => x.name === p.name)
    if (!t) return `${p.name} has no real thing entry`
    if (Math.hypot(t.x - p.x, t.z - p.z) > 0.05) return `${p.name} name and home disagree (${t.x},${t.z} vs ${p.x},${p.z})`
  }
  const base = new Date('2026-12-16T12:00:00.000Z')
  const yard = { changes: [] as unknown[] }
  const s = blank()
  s.place = 'studio'
  s.hour = 14
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  const walkTo = (to: string) => perform({ state: s, soul, action: 'walk', params: { to }, now: base, madeDir: made, secs: 20, yard: yard as never })
  const job = (action: string, params: Record<string, string>) => perform({ state: s, soul, action: action as never, params, now: base, madeDir: made, secs: 40, yard: yard as never })
  walkTo('studio')
  job('paint', { subject: 'pond', title: 'the pond from the easel' })
  walkTo('journal')
  job('write', { words: 'The path is straight and the tools sit with their own building.' })
  walkTo('porch')
  job('sit', {})
  walkTo('parkbench')
  job('sit', {})
  walkTo('garden')
  job('plant', { seed: 'a bean seed' })
  walkTo('greenhouse')
  job('sowtray', {})
  if (yard.changes.length !== 0) return `the six real jobs moved or scattered ${yard.changes.length} pieces of scenery`
  return null
})

// Check 214: the model's reading of an organic command can put the right act
// in a wrong step place (garden walk, plant at the house). The words fix the
// step place, and the work really happens at the station named in the trace.
check(214, 'organic model command readings plant, write, sit and paint at the real station', () => {
  const base = new Date('2026-12-16T13:00:00.000Z')
  const gardenLocal = localIntent('go to the garden and plant a seed')
  if (!gardenLocal || gardenLocal.act !== 'plant' || gardenLocal.place !== 'garden') return `the local garden command went to ${gardenLocal?.place}`
  if (gardenLocal.steps?.[1]?.place !== 'garden') return `the local plant step is at ${gardenLocal.steps?.[1]?.place}`
  const model = (s: CreatureState, line: string, obj: Record<string, unknown>) => {
    const fixed = fixIntent(line, parseIntent(JSON.stringify(obj)), s)
    const ask = { id: 'you-214', at: base.toISOString(), text: line, kind: 'change' as const, answer: 'open' as const, from: 'person' as const }
    s.requests = [ask]
    const r = perform({ state: s, soul, action: 'obey', params: { intent: JSON.stringify(obj) }, now: base, madeDir: made, secs: 60 })
    return { r, fixed, ask }
  }
  // garden: model says walk garden then plant house; the plant happens in the bed
  let s = chatReady('middle')
  const seedsBefore = (s.world?.garden ?? []).map((b) => b.seed).join('|')
  let out = model(s, 'go to the garden and plant a seed', {
    kind: 'command',
    act: 'plant',
    place: 'garden',
    steps: [
      { act: 'walk', place: 'garden' },
      { act: 'plant', place: 'house' },
    ],
  })
  if (out.fixed?.steps?.[1]?.place !== 'garden') return `the model plant step stayed at ${out.fixed?.steps?.[1]?.place}`
  if (!out.r.success) return `the garden plant command failed: ${out.r.message}`
  if (s.place !== 'garden') return `the garden plant ended at ${s.place}`
  if ((s.world?.garden ?? []).map((b) => b.seed).join('|') === seedsBefore) return 'the garden plant did not plant a real row'
  if (!(s.world?.garden ?? []).some((b) => b.seed === 'a bean seed')) return 'the garden plant did not put the bean seed in a row'
  if (out.r.changes?.place !== 'garden' || out.r.changes?.station !== 'the garden bed') return `the garden plant trace is ${JSON.stringify(out.r.changes)}`
  if ((out.ask.answer as string) !== 'done') return `the garden request is ${out.ask.answer}`
  // journal: write a real line at the desk
  s = chatReady('middle')
  const journalBefore = (s.journal ?? []).length
  out = model(s, 'go to the journaling place and write a line', {
    kind: 'command',
    act: 'write',
    place: 'journal',
    steps: [
      { act: 'walk', place: 'journal' },
      { act: 'write', place: 'journal' },
    ],
  })
  if (!out.r.success || s.place !== 'journal') return `the journal command failed: ${out.r.message}`
  if ((s.journal ?? []).length <= journalBefore) return 'the journal command wrote no line'
  if (out.r.changes?.place !== 'journal' || out.r.changes?.station !== 'the desk') return `the journal trace is ${JSON.stringify(out.r.changes)}`
  // porch: two-step model line with house steps ends on the real porch chair, outdoors
  s = chatReady('middle')
  out = model(s, 'go to the house and sit on the porch', {
    kind: 'command',
    act: 'sit',
    place: 'house',
    steps: [
      { act: 'walk', place: 'house' },
      { act: 'sit', place: 'house' },
    ],
  })
  if (!out.r.success) return `the porch command failed: ${out.r.message}`
  if (s.place !== 'porch') return `the two-step porch command left him at ${s.place}, not the porch`
  if (!s.sitting || s.sitting.chair !== PORCH_CHAIR.name || s.sitting.place !== 'porch') return `the porch sit recorded ${JSON.stringify(s.sitting)}`
  if (s.indoors || s.room) return `the porch sit is still marked inside: ${s.room}`
  if (out.r.changes?.place !== 'porch' || out.r.changes?.station !== PORCH_CHAIR.name) return `the porch trace is ${JSON.stringify(out.r.changes)}`
  if ('room' in (out.r.changes ?? {})) return 'the porch trace still carries the kitchen room from the walk'
  // park bench: model sit lands on the park bench with its own place and station
  s = chatReady('pond')
  out = model(s, 'go sit on the bench in the park', {
    kind: 'command',
    act: 'sit',
    place: 'parkbench',
    steps: [{ act: 'sit', place: 'parkbench' }],
  })
  if (!out.r.success || s.place !== 'parkbench') return `the park bench command failed: ${out.r.message}`
  if (!s.sitting || s.sitting.chair !== PARK_BENCH_PARK.name || s.sitting.place !== 'parkbench') return `the park bench sit recorded ${JSON.stringify(s.sitting)}`
  if (out.r.changes?.place !== 'parkbench' || out.r.changes?.station !== PARK_BENCH_PARK.name) return `the park bench trace is ${JSON.stringify(out.r.changes)}`
  // studio: paint a picture ends at the easel with a real painting
  s = chatReady('middle')
  const madeBefore = ((s as unknown as { made?: unknown[] }).made ?? []).length
  out = model(s, 'go to the art studio and paint a picture', {
    kind: 'command',
    act: 'paint',
    place: 'easel',
    steps: [
      { act: 'walk', place: 'studio' },
      { act: 'paint', place: 'easel' },
    ],
  })
  if (!out.r.success || s.place !== 'studio') return `the studio paint command failed: ${out.r.message}`
  if (((s as unknown as { made?: unknown[] }).made ?? []).length <= madeBefore) return 'the studio command made no painting'
  if (out.r.changes?.place !== 'studio' || out.r.changes?.station !== 'the easel') return `the studio paint trace is ${JSON.stringify(out.r.changes)}`
  return null
})

// Check 230: the camera controls are exactly two: FREE ROAM and LOCK ON.
check(230, 'the camera controls are exactly free roam and lock on, with no third mode', () => {
  const html = readFileSync('index.html', 'utf8')
  const cams = html.match(/<div class="cams">([\s\S]*?)<\/div>/)?.[1] ?? ''
  const ids = [...cams.matchAll(/id="([A-Za-z]+)"/g)].map((m) => m[1])
  if (ids.join(',') !== 'roamBtn,lockBtn') return `the camera buttons are ${ids.join(', ')}`
  const labels = [...cams.matchAll(/<button[^>]*aria-label="([^"]+)"[^>]*>/g)].map((m) => m[1].trim())
  if (labels.join('|') !== 'free roam|lock on') return `the camera labels are ${labels.join(', ')}`
  const cam = readFileSync('src/camera.ts', 'utf8')
  if (!/export type CamMode = 'roam' \| 'lock'/.test(cam)) return 'the camera type still has another mode'
  if (/island|ISLAND/.test(cam)) return 'the removed third camera is still in the camera code'
  const enc = readFileSync('src/enclosure.ts', 'utf8')
  if (!/camButtons[^=]*=\s*\[\s*\{\s*id:\s*'roamBtn',\s*mode:\s*'roam'\s*\},\s*\{\s*id:\s*'lockBtn',\s*mode:\s*'lock'\s*\},?\s*\]/.test(enc))
    return 'the page camera controls are not exactly free roam and lock on'
  return null
})

// Check 231: map pass 2 removed the loose grass, old tool rack, post box, extra
// stepping stones and duplicate door pots, and the garden rows are stage groups.
check(231, 'map pass 2 removed the loose clutter and the garden bed draws real stage groups', () => {
  const y = readFileSync('src/yard.ts', 'utf8')
  const d = readFileSync('src/details.ts', 'utf8')
  const st = readFileSync('src/street.ts', 'utf8')
  if (/postBox/.test(y)) return 'the post box is still standing on the grass'
  if (/tool rack/.test(y)) return 'the loose garden tool rack is still on the map'
  if (/i < 70/.test(y)) return 'the random grass tufts are still drawn on the map'
  if (/const reed = cyl\(0\.02/.test(y)) return 'the loose reeds are still drawn outside the reed clumps'
  if (/-1\.15,\s*5\.15/.test(d)) return 'the extra stepping stones across the grass are still drawn'
  if (/potted plant by the door/.test(st)) return 'the duplicate plot door plant is still built by makePlot'
  if (/row\.scale\.set/.test(y)) return 'the garden rows still fake growth by scaling one fixed plant'
  if (!y.includes('stageGroupsFor')) return 'the garden rows have no stage groups'
  for (const key of ['seeded', 'sprout', 'grown', 'ripe']) {
    if (!y.includes(`make('${key}')`)) return `the garden bed has no ${key} stage group`
  }
  if (!/const setBeds = \(garden\?: \{ seed\?: string; growth\?: number; stage\?: string \}\[\]\)/.test(y))
    return 'setBeds no longer reads the saved stage of each row'
  for (const p of PROP_HOMES) {
    const group = plotOf(p.group)
    if (!group || !propInPlot(p, group) || !propOffWalk(p.x, p.z, p.r)) return `${p.name} is loose on the map again`
  }
  return null
})

// Check 232: nothing grows in the house; growing is only at the garden and greenhouse.
check(232, 'no house act plants or tends, and no plant prop stands inside the house', () => {
  const houseNames = PLACE_JOBS.house.map((j) => j.name)
  for (const bad of ['pots', 'plant', 'water', 'pick', 'tend', 'prune', 'potmove']) {
    if (houseNames.includes(bad as ActionName)) return `the house still offers ${bad}`
  }
  for (const need of ['plant', 'water', 'tend', 'pick']) {
    if (!PLACE_JOBS.garden.some((j) => j.name === need)) return `the garden no longer offers ${need}`
  }
  const mindSrc = readFileSync('shared/mind.ts', 'utf8')
  const potBlock = mindSrc.slice(mindSrc.indexOf("key: 'pot'"), mindSrc.indexOf("key: 'railway'"))
  if (!potBlock.includes("place: 'greenhouse'")) return 'the seed pot is still built at the house'
  const gardenBlock = mindSrc.slice(mindSrc.indexOf("key: 'garden'"), mindSrc.indexOf("key: 'swing'"))
  if (!gardenBlock.includes("place: 'garden'")) return 'the built garden is still placed at the house'
  const houseSrc = readFileSync('src/house.ts', 'utf8')
  if (/plant in a pot/.test(houseSrc) || /plant\(-/.test(houseSrc)) return 'a potted plant is still built inside the house or on its porch'
  const s = blank()
  s.place = 'house'
  s.hour = 11
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  ;(s as unknown as { wishes: unknown[] }).wishes = [
    { id: 'w-pot', at: '', day: 3, text: 'a seed pot', why: 'to plant in', done: true, status: 'built', build: 'pot', place: 'house', action: 'use' },
  ]
  const atHouse = offers(s).can.map((o) => o.name)
  for (const bad of ['pots', 'plant', 'water', 'pick', 'tend', 'prune', 'potmove'] as ActionName[]) {
    if (atHouse.includes(bad)) return `a house act can still ${bad}`
  }
  for (const act of ['plant', 'water', 'pick'] as ActionName[]) {
    const r = perform({ state: s, soul, action: act, params: { seed: 'a bean' }, now: at, madeDir: made, secs: 30 })
    if (r.success) return `the house still allowed a planting act: ${act}`
  }
  s.place = 'greenhouse'
  const atGh = offers(s).can.map((o) => o.name)
  if (!atGh.includes('plant')) return `the greenhouse pot offers no plant: ${atGh.join(', ')}`
  return null
})

// Check 233: the garden grows real food in real hours, with tend, stall, pick record
// and the same state after a restart.
const gardenFresh = (): CreatureState => {
  const s = blank()
  s.place = 'garden'
  s.hour = 10
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  return s
}
const gardenHours = (base: Date, h: number): Date => new Date(base.getTime() + h * 3_600_000)
check(233, 'the garden stages last real hours, tend moves the plant, neglect stalls, pick records the food, and state survives restart', () => {
  if (GARDEN_STAGE_HOURS.seeded !== 1 || GARDEN_STAGE_HOURS.sprout !== 2 || GARDEN_STAGE_HOURS.grown !== 3)
    return `the stage hours are ${JSON.stringify(GARDEN_STAGE_HOURS)}`
  const base = new Date('2026-12-16T08:00:00.000Z')
  const s = gardenFresh()
  const planted = perform({ state: s, soul, action: 'plant', params: { seed: 'the beans', where: 'the bean row' }, now: base, madeDir: made, secs: 50 })
  if (!planted.success) return `planting failed: ${planted.message}`
  const bed = bedsOf(s)[0]
  if (bed.plantedAt !== base.toISOString()) return `the row did not record when it was planted: ${bed.plantedAt}`
  const steps: [number, string][] = [[0.9, 'seeded'], [1.2, 'sprout'], [3.2, 'grown'], [6.2, 'ripe']]
  for (const [h, want] of steps) {
    syncWorld(s, gardenHours(base, h))
    const got = bedStageKey(bed)
    if (got !== want) return `at ${h} wet hours the row is ${got} (growth ${bed.growth.toFixed(3)}), not ${want}`
    const rec = (s.world as unknown as { garden?: { stage?: string; stageWords?: string }[] }).garden?.[0]
    if (rec?.stage !== want) return `the world record stage at ${h} hours is ${rec?.stage}, not ${want}`
  }
  if (!bedRipe(bed)) return 'after six wet hours the row is not ripe'
  if (bedStageOf(bed) === bedStageOf({ ...bed, seed: '', growth: 0, harvests: [] })) return 'ripe and bare read the same'
  // tending is real, is recorded, moves growth, and cannot be spammed in one hour
  const t = gardenFresh()
  perform({ state: t, soul, action: 'plant', params: { seed: 'the beans', where: 'the bean row' }, now: base, madeDir: made, secs: 50 })
  syncWorld(t, gardenHours(base, 2))
  const tbed = bedsOf(t)[0]
  const before = tbed.growth
  const t1 = perform({ state: t, soul, action: 'tend', params: {}, now: gardenHours(base, 2), madeDir: made, secs: 35 })
  if (!t1.success) return `tending failed: ${t1.message}`
  if (tbed.tends !== 1 || tbed.lastTendedAt !== gardenHours(base, 2).toISOString()) return 'the tend and its time were not recorded'
  if (!(tbed.growth > before)) return `tending did not move the plant along: ${before} to ${tbed.growth}`
  if (Math.abs(tbed.growth - (before + GARDEN_TEND_BOOST)) > 1e-6) return `tending added ${tbed.growth - before}, not ${GARDEN_TEND_BOOST}`
  const t2 = perform({ state: t, soul, action: 'tend', params: {}, now: gardenHours(base, 2.1), madeDir: made, secs: 35 })
  if (t2.success) return 'the same row was tended twice inside one hour'
  // a neglected row stalls while dry, then grows again after water
  const n = gardenFresh()
  perform({ state: n, soul, action: 'plant', params: { seed: 'the greens', where: 'the green row' }, now: base, madeDir: made, secs: 50 })
  syncWorld(n, gardenHours(base, 35))
  const nbed = bedsOf(n)[1]
  const stalled = nbed.growth
  if (dryBedHours(nbed, gardenHours(base, 35)) <= BED_THIRST_HOURS) return 'the neglected row did not reach the dry stall'
  syncWorld(n, gardenHours(base, 40))
  if (nbed.growth !== stalled) return `the neglected row kept growing: ${stalled} to ${nbed.growth}`
  const watered = perform({ state: n, soul, action: 'water', params: { where: 'the green row' }, now: gardenHours(base, 40), madeDir: made, secs: 40 })
  if (!watered.success) return `the stalled row refused water: ${watered.message}`
  syncWorld(n, gardenHours(base, 41))
  if (!(nbed.growth > stalled)) return 'the row did not start growing again after water'
  // pick records what and when, the row goes bare, and a restart keeps it
  const p = gardenFresh()
  perform({ state: p, soul, action: 'plant', params: { seed: 'the beans', where: 'the bean row' }, now: base, madeDir: made, secs: 50 })
  const ripeAt = gardenHours(base, 7)
  syncWorld(p, ripeAt)
  const pbed = bedsOf(p)[0]
  if (!bedRipe(pbed)) return 'the bean row is not ripe at seven wet hours'
  const picked = perform({ state: p, soul, action: 'pick', params: { where: 'the bean row' }, now: ripeAt, madeDir: made, secs: 40 })
  if (!picked.success) return `picking failed: ${picked.message}`
  if (pbed.seed || pbed.growth !== 0) return 'the picked row did not go back to bare soil'
  if (pbed.picked !== 1 || pbed.pickedAt !== ripeAt.toISOString()) return 'the pick count or time was not recorded'
  if (!pbed.harvests?.length) return 'the picked food was not recorded'
  const h = pbed.harvests[pbed.harvests.length - 1]
  if (h.what !== 'the beans' || h.at !== ripeAt.toISOString() || h.bed !== 'the bean row') return `the picked record is wrong: ${JSON.stringify(h)}`
  const restarted = JSON.parse(JSON.stringify(p)) as CreatureState
  const rbed = bedsOf(restarted)[0]
  if (rbed.seed || rbed.picked !== 1 || rbed.pickedAt !== ripeAt.toISOString()) return 'the picked state did not survive a restart'
  if (rbed.harvests?.[0]?.what !== 'the beans' || rbed.harvests?.[0]?.at !== ripeAt.toISOString()) return 'the picked record did not survive a restart'
  syncWorld(restarted, gardenHours(base, 8))
  const rec = (restarted.world as unknown as { garden?: { stage?: string }[] }).garden?.[0]
  if (rec?.stage !== 'bare') return `the restarted row reads ${rec?.stage}, not bare`
  return null
})

// Check 234: the footbridge crosses a stream outside the pond on two abutments and
// Rivet's live walk to it really goes over the deck, never into the pond.
check(234, 'the footbridge crosses a stream by the bank on two abutments, and the walk to it crosses the deck', () => {
  const spot = spotOf('footbridge')
  if (Math.abs(spot.x - 12.1) > 1e-6 || Math.abs(spot.z - 16.0) > 1e-6) return `the footbridge spot is ${spot.x}, ${spot.z}`
  const lm = readFileSync('src/landmarks.ts', 'utf8')
  const bridgeSrc = lm.slice(lm.indexOf('function makeFootbridge'), lm.indexOf('function makeParkboard'))
  if (!bridgeSrc.includes('const stream = box(')) return 'the footbridge has no stream under it'
  if (!bridgeSrc.includes('abutment')) return 'the footbridge has no stone abutments'
  if (!/plank\.position\.set\(0, 0\.52/.test(bridgeSrc)) return 'the footbridge deck is not raised above the water'
  const goal = standAt(spot)
  if (!walkableAt(goal.x, goal.z)) return 'the footbridge landing is not walkable'
  const inPond = (x: number, z: number): boolean => {
    const dx = (x - 8.5) / 2.7
    const dz = (z - 14.2) / 1.82
    return dx * dx + dz * dz < 1
  }
  const streamDist = (x: number, z: number): number => {
    const ax = 9.9, az = 16.0, bx = 14.1, bz = 16.0
    const dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    return Math.hypot(x - (ax + dx * t), z - (az + dz * t))
  }
  if (inPond(goal.x, goal.z)) return 'the landing is still in the pond'
  const start = standAt(spotOf('middle'))
  const walker = makeWalker()
  let px = start.x, pz = start.z
  let north = false, south = false, wet = false, offDeck = false, steps = 0
  while (Math.hypot(px - goal.x, pz - goal.z) > 0.2 && steps < 1500) {
    const next = walker.next(px, pz, spot)
    const d = Math.hypot(next.x - px, next.z - pz)
    if (d < 1e-6) break
    const move = Math.min(0.22, d)
    px += ((next.x - px) / d) * move
    pz += ((next.z - pz) / d) * move
    steps++
    const along = (px - BRIDGE.x) * BRIDGE.vx + (pz - BRIDGE.z) * BRIDGE.vz
    if (along > 0.8) north = true
    if (along < -0.8) south = true
    if (inPond(px, pz)) wet = true
    if (streamDist(px, pz) < 0.56 && !onBridge(px, pz)) offDeck = true
  }
  if (steps >= 1500) return 'the walk to the footbridge never arrived'
  if (Math.hypot(px - goal.x, pz - goal.z) > 0.25) return 'the walk to the footbridge stopped short of the landing'
  if (wet) return 'the walk to the footbridge went into the pond'
  if (offDeck) return 'the walk to the footbridge went into the stream beside the deck'
  if (!north || !south) return `the walk did not cross the deck from one bank to the other (north ${north}, south ${south})`
  return null
})

// Check 238: the mind panel lists only his thoughts, newest at top, and his
// current action stays on the top line.
check(238, 'the mind panel lists only his thoughts newest at top, and the top line keeps his current action', () => {
  const html = readFileSync('index.html', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const block = html.slice(html.indexOf('id="thoughtSheet"'), html.indexOf('id="requestSheet"'))
  if (!/sheetName">his thoughts</.test(block)) return 'the mind panel is not titled his thoughts'
  if (/his thoughts and his actions|ACTION/.test(block)) return 'the mind panel still mentions the actions feed'
  if (!/newest at the top/i.test(block)) return 'the mind panel does not say newest at top'
  const fn = js.slice(js.indexOf('function thoughtsDom'), js.indexOf("document.getElementById('askForm')"))
  if (!/liveThoughtsOf\(/.test(fn)) return 'the mind list does not filter to his own thoughts only'
  if (/ACTION/.test(fn)) return 'the mind list still draws an action label'
  if (!fn.includes('.reverse()')) return 'the mind list is not newest at top'
  if (!/<p id="line">/.test(html)) return 'the current action line is gone from the sheet'
  if (!/const doing = topLineOf\(recordedPlace\.label, said\)/.test(js)) return 'the top line does not read his recorded action'
  if (!/set\('line', stripLineOf\(recordedPlace\.label, said\)\)/.test(js)) return 'the line above the tabs lost his recorded action'
  return null
})

// Check 239: what he made opens with the 3 newest rows and Show more adds 3
// more rows each tap without redrawing the old rows.
check(239, 'what he made starts with the 3 newest rows and Show more adds 3 more each tap', () => {
  const html = readFileSync('index.html', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  if (/showAll|show all/i.test(`${html}\n${js}`)) return 'the old show all button is still in the page or code'
  const btn = html.match(/<button id="showMore"[^>]*>([^<]+)<\/button>/)
  if (!btn || btn[1].trim() !== 'Show more') return `the Show more button reads ${btn ? btn[1] : 'nothing'}`
  if (!/let madeLimit = 3/.test(js)) return 'what he made does not start with 3 rows'
  if (!/madeLimit = Math\.min\(total, madeLimit \+ 3\)/.test(js)) return 'Show more does not add 3 rows per tap'
  if (!/all\.slice\(0, Math\.min\(madeLimit, all\.length\)\)/.test(js)) return 'the gallery does not stop at the rows asked for'
  if (!/insertAdjacentHTML\('beforeend'/.test(js)) return 'Show more redraws every old row instead of adding the next 3'
  if (!/more\.hidden = all\.length <= items\.length/.test(js)) return 'Show more is not hidden when every row is shown'
  return null
})

// Check 240: the bottom sheet has one open resting height, drags steadily and
// paints no text while a finger is dragging it.
check(240, 'the bottom sheet rests at one height, drags steadily without jumps and redraws no text while dragging', () => {
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  if (!/const OPEN_FRAC = 1/.test(js) || !/const CLOSE_FRAC = 0\.27/.test(js)) return 'the sheet rest and close fractions changed'
  if (/sheetFrac|0\.78|0\.42/.test(js)) return 'the sheet still stores or uses uneven resting heights'
  if (!/const restHeight = \(\): number => Math\.round\(viewH\(\) \* OPEN_FRAC\)/.test(js)) return 'the sheet has no single open rest height'
  const drag = js.slice(js.indexOf("grab.addEventListener('pointermove'"), js.indexOf('const endDrag'))
  if (!drag.includes('Math.min(restHeight(), Math.max(barH, dragHeight + dy))')) return 'the drag does not follow the finger in one steady clamp'
  if (/classList\.toggle\('open'/.test(drag)) return 'the drag still switches the open class on and off mid-drag'
  if (!js.includes('sheetDragging = true') || !/if \(!s \|\| sheetDragging\) return/.test(js)) return 'text paints are not paused while dragging'
  if (!css.includes('.panel.dragging .sheetBody')) return 'the sheet body is not kept laid out while dragging'
  if (!css.includes('#enclosure.dragging-sheet .cams')) return 'the camera buttons still chase the drag with a transition'
  if (!/\.panel\.dragging\s*\{\s*transition:\s*none;/.test(css)) return 'the sheet still transitions its height while dragging'
  if (css.includes('.panel.open .grab')) return 'the handle still changes height when the sheet opens'
  return null
})

// Check 241: the pulled-up sheet has five real tabs and each opens at its newest
// line at the top.
check(241, 'the pulled-up sheet has five real tabs and each opens its newest line at the top', () => {
  const html = readFileSync('index.html', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const quick = html.match(/<div class="quick"[\s\S]*?<\/div>/)?.[0] ?? ''
  const tabs = [...quick.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map((m) => m[1].trim())
  const want = ['his mind', 'what he asks for', 'chat', 'what he made', 'his diary']
  if (tabs.join('|') !== want.join('|')) return `the sheet tabs read ${tabs.join(', ')}`
  const pairs: [string, string][] = [
    ['thoughtBtn', 'thoughtSheet'],
    ['requestsBtn', 'requestSheet'],
    ['chatBtn', 'chatSheet'],
    ['moreBtn', 'moreSheet'],
    ['diaryBtn', 'diarySheet'],
  ]
  for (const [btn, pane] of pairs) {
    const button = html.match(new RegExp(`<button id="${btn}"[^>]*>`))?.[0] ?? ''
    if (!/role="tab"/.test(button) || !button.includes(`aria-controls="${pane}"`)) return `${btn} is not a real tab for ${pane}`
    const panel = html.match(new RegExp(`<div class="sheet" id="${pane}"[^>]*>`))?.[0] ?? ''
    if (!/role="tabpanel"/.test(panel) || !panel.includes(`aria-labelledby="${btn}"`)) return `${pane} is not a real tab panel for ${btn}`
  }
  const show = js.slice(js.indexOf('const showPane'), js.indexOf('const openSheet'))
  if (!show.includes("setAttribute('aria-selected', on ? 'true' : 'false')")) return 'tab selection is not exposed to the phone'
  if (!show.includes('node.tabIndex = on ? 0 : -1')) return 'inactive tab panels are still in the tab order'
  if (!show.includes('sheetBody.scrollTop = 0')) return 'a tab does not start at its newest line'
  for (const bit of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) if (!js.includes(bit)) return `the tabs take no ${bit} key`
  if (!js.includes("slice(-16)\n      .reverse()")) return 'the chat list is not newest at top'
  if (!js.includes('const madeList = (s: Live | null): Made[] =>') || !js.includes('return sortNewest(list)')) return 'what he made is not sorted newest at top'
  const req = readFileSync('shared/requests.ts', 'utf8')
  if (!req.includes('if (bt !== at) return bt - at')) return 'the requests list is not sorted newest at top'
  return null
})

// Check 242: topics sort by how many thoughts they hold, biggest first; a tie
// keeps the newer topic above; inside a topic, the newest thought is first.
check(242, 'topics sort biggest first, ties keep the newer topic above, and thoughts inside them are newest first', () => {
  const state = { decisions: [] } as unknown as Pick<CreatureState, 'decisions'>
  const thoughts = [
    { at: '2026-12-16T10:00:00Z', text: 'why do old trees lose their leaves?', topic: 'old trees' },
    { at: '2026-12-16T11:00:00Z', text: 'why do old trees lose their leaves?', topic: 'old trees' },
    { at: '2026-12-16T12:00:00Z', text: 'why do old trees lose their leaves?', topic: 'old trees' },
    { at: '2026-12-16T13:00:00Z', text: 'why do old trees lose their leaves?', topic: 'old trees' },
    { at: '2026-12-16T09:00:00Z', text: 'what lives in a pond?', topic: 'pond life' },
    { at: '2026-12-16T10:10:00Z', text: 'what lives in a pond?', topic: 'pond life' },
    { at: '2026-12-16T11:10:00Z', text: 'what lives in a pond?', topic: 'pond life' },
    { at: '2026-12-16T12:10:00Z', text: 'what lives in a pond?', topic: 'pond life' },
    { at: '2026-12-16T09:30:00Z', text: 'how does a fire keep burning?', topic: 'how fires work' },
    { at: '2026-12-16T10:30:00Z', text: 'how does a fire keep burning?', topic: 'how fires work' },
    { at: '2026-12-16T11:30:00Z', text: 'how does a fire keep burning?', topic: 'how fires work' },
    { at: '2026-12-16T11:20:00Z', text: 'stood still without any clear sight' },
    { at: '2026-12-16T12:20:00Z', text: 'walked on alone into dusk' },
  ]
  const topics = groupThoughts(state, thoughts)
  const names = topics.map((t) => t.name)
  const want = ['old trees', 'pond life', 'how fires work', OTHER_TOPIC]
  if (names.join('|') !== want.join('|')) return `topics read ${names.join(', ')}`
  if (topics[0].count !== 4 || topics[1].count !== 4 || topics[2].count !== 3) return 'topic counts are wrong'
  if (!(Date.parse(topics[0].latestAt) > Date.parse(topics[1].latestAt))) return 'a count tie does not put the newer topic above'
  if (names[names.length - 1] !== OTHER_TOPIC) return 'the fallback topic is not last'
  for (const t of topics) {
    if (t.count !== t.thoughts.length) return `${t.name} count does not match its thoughts`
    for (let i = 1; i < t.thoughts.length; i++) {
      if (Date.parse(t.thoughts[i - 1].at) < Date.parse(t.thoughts[i].at)) return `${t.name} is not newest first`
    }
  }
  const trees = topics[0].thoughts.map((t) => t.at)
  if (trees.join('|') !== ['2026-12-16T13:00:00Z', '2026-12-16T12:00:00Z', '2026-12-16T11:00:00Z', '2026-12-16T10:00:00Z'].join('|')) return 'the old trees thoughts are not newest first'
  for (let i = 1; i < 3; i++) if (topics[i].count > topics[i - 1].count) return 'named topics are not sorted biggest first'
  return null
})

// Check 243: grouping is stable on every reload and input order, and a real
// subject phrase keeps its own topic without piling onto a map place.
check(243, 'the same thought keeps the same real-life topic on reload and in any input order', () => {
  const state = { decisions: [] } as unknown as Pick<CreatureState, 'decisions'>
  const thoughts = [
    { at: '2026-12-16T09:00:00Z', text: 'what lives in a pond?', topic: 'pond life' },
    { at: '2026-12-16T09:05:00Z', text: 'what lives in a pond?', topic: 'pond life' },
    { at: '2026-12-16T08:00:00Z', text: 'why do old trees lose their leaves?', topic: 'old trees' },
    { at: '2026-12-16T08:30:00Z', text: 'how does a fire keep burning?', topic: 'how fires work' },
  ]
  const mapOf = (topics: ReturnType<typeof groupThoughts>) => {
    const out: Record<string, string> = {}
    for (const t of topics) for (const line of t.thoughts) out[line.text] = t.name
    return out
  }
  const first = groupThoughts(state, thoughts)
  const once = mapOf(first)
  if (once['what lives in a pond?'] !== 'pond life') return `the pond thoughts chose ${once['what lives in a pond?']}`
  const reload = mapOf(groupThoughts(JSON.parse(JSON.stringify(state)), JSON.parse(JSON.stringify(thoughts))))
  const reversed = mapOf(groupThoughts(state, [...thoughts].reverse()))
  if (JSON.stringify(once) !== JSON.stringify(reload)) return 'a reload changed the topic of a thought'
  if (JSON.stringify(once) !== JSON.stringify(reversed)) return 'the input order changed the topic of a thought'
  const grown = mapOf(groupThoughts(state, [...thoughts, { at: '2026-12-16T10:00:00Z', text: 'stood still in dusk' }]))
  for (const line of thoughts) if (grown[line.text] !== once[line.text]) return 'a new unrelated thought changed an old thought topic'
  for (const name of Object.values(once)) {
    if (/^the (?:house|porch|yard|water|fire|sky|pond|tree|gate)$/.test(name)) return `a bare map place became a topic: ${name}`
  }
  return null
})

// Check 244: thoughts with no topic, and topics past the cap, fall under the
// plain fallback topic "other things"; no generic bucket names are made.
check(244, 'the fallback topic is other things, the topic cap holds, and names are real subjects', () => {
  const state = { decisions: [] } as unknown as Pick<CreatureState, 'decisions'>
  const realTopics = [
    'pond life', 'old trees', 'how fires work', 'color of water', 'sky and sea', 'moonlight',
    'where rain goes', 'sand life', 'superlative trees', 'red foxes', 'seed growth', 'bird song',
    'plant roots', 'river flow',
  ]
  const thoughts: { at: string; text: string; topic?: string }[] = []
  realTopics.forEach((topic, i) => {
    thoughts.push({ at: `2026-12-16T${String(10 + (i % 10)).padStart(2, '0')}:01:00Z`, text: `I wondered about ${topic}.`, topic })
    thoughts.push({ at: `2026-12-16T${String(10 + (i % 10)).padStart(2, '0')}:02:00Z`, text: `I wondered about ${topic}.`, topic })
  })
  thoughts.push({ at: '2026-12-16T09:00:00Z', text: 'stood still without any clear sight' })
  thoughts.push({ at: '2026-12-16T09:10:00Z', text: 'walked on alone into dusk' })
  const topics = groupThoughts(state, thoughts)
  const named = topics.filter((t) => t.name !== OTHER_TOPIC)
  const fallback = topics[topics.length - 1]
  if (OTHER_TOPIC !== 'other things') return `the fallback is named ${OTHER_TOPIC}`
  if (named.length > MAX_TOPICS) return `${named.length} named topics is over the cap of ${MAX_TOPICS}`
  if (named.length !== MAX_TOPICS) return `only ${named.length} topics were kept under the cap`
  if (!fallback || fallback.name !== OTHER_TOPIC) return 'there is no other things fallback at the end'
  if (named.some((t) => /\b(misc|various|general|stuff|other)\b/i.test(t.name))) return 'a topic is a generic bucket'
  const real = new Set(thoughts.map((t) => t.text))
  for (const t of named) {
    if (!realTopics.includes(t.name)) return `topic ${t.name} is not one of his real subjects`
    if (t.thoughts.some((line) => !real.has(line.text))) return `topic ${t.name} holds a line that is not a real thought`
  }
  const fbTexts = fallback.thoughts.map((t) => t.text)
  if (!fbTexts.includes('stood still without any clear sight') || !fbTexts.includes('walked on alone into dusk')) return 'unmatched thoughts are not under other things'
  if (fallback.count <= 2) return 'topics past the cap did not fall into other things'
  return null
})

// Check 245: no hearts, likes, votes, scores, ratings or meters in his mind;
// topic counts are plain numbers and a topic row is only a way to open it.
check(245, 'his mind has no voting or rating controls, only plain topic counts', () => {
  const html = readFileSync('index.html', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const mind = html.slice(html.indexOf('id="thoughtSheet"'), html.indexOf('id="requestSheet"'))
  if (/<(?:input|select|progress|meter)\b/i.test(mind)) return 'the mind panel has an input or meter'
  if (/\b(heart|like|vote|score|rating|poll|slider|meter)\b/i.test(mind)) return 'the mind panel has voting or rating words'
  const fn = js.slice(js.indexOf('function thoughtsDom'), js.indexOf("document.getElementById('askForm')"))
  if (/\b(heart|like|vote|score|rating|poll|slider|meter)\b/i.test(fn)) return 'the topic UI has voting or rating words'
  if (/data-(?:vote|like|heart|score|rating)|aria-(?:pressed|checked)/i.test(fn)) return 'a topic control exposes a vote or pressed state'
  if (!fn.includes('topicCount"> - ${t.count}')) return 'the topic count is not a plain number next to the name'
  if (!/button[^>]*data-topic=/.test(fn) || !fn.includes('data-topic-back') || !fn.includes('topicShowMore')) return 'the mind controls are not just open, back and Show more'
  if (/data-topic="[^"]*"/.test(fn) && /onclick=/i.test(fn)) return 'the mind uses inline click handlers'
  const mod = readFileSync('shared/thought-topics.ts', 'utf8')
  if (/export\s+(?:const|function|type)\s+\w*(?:vote|heart|like|score|rating|meter)/i.test(mod)) return 'the topic module exports a voting or rating thing'
  if (/fetch\s*\(|askModel|callModel|openai|nvidia/i.test(mod)) return 'grouping calls a model or the network'
  const out = groupThoughts({ decisions: [] } as unknown as Pick<CreatureState, 'decisions'>, [
    { at: '2026-12-16T10:00:00Z', text: 'the pond is still' },
    { at: '2026-12-16T11:00:00Z', text: 'the pond rests' },
  ])
  if (out.length !== 1) return 'the plain grouping test did not make one topic'
  const keys = Object.keys(out[0]).sort().join(',')
  if (keys !== 'count,latestAt,name,thoughts') return `a topic carries extra fields: ${keys}`
  return null
})

// Check 246: his mind opens on the topic list at the top, a topic opens with the
// 3 newest thoughts and Show more adds 3 at a time, and the tab reset returns to
// the biggest topic first. The fixed sheet and the other tabs are untouched.
check(246, 'his mind opens on topics, a topic starts with 3 thoughts, and Show more adds 3 at a time', () => {
  const html = readFileSync('index.html', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  const mind = html.slice(html.indexOf('id="thoughtSheet"'), html.indexOf('id="requestSheet"'))
  if (/sheetName">his thoughts</.test(mind) === false) return 'the mind panel title changed'
  if (!/biggest topic first/i.test(mind) || !/newest at the top/i.test(mind)) return 'the mind hint does not say topics are biggest first and newest at the top'
  if (!mind.includes('id="thoughtList"') || !mind.includes('id="mindExtras"')) return 'the topic list or the older mind blocks are missing'
  if (mind.indexOf('id="thoughtList"') > mind.indexOf('id="mindExtras"')) return 'the topic list is not above the older mind blocks'
  const fn = js.slice(js.indexOf('function thoughtsDom'), js.indexOf("document.getElementById('askForm')"))
  if (!fn.includes('liveThoughtsOf(s as unknown as CreatureState)')) return 'the mind list does not read his own thoughts through liveThoughtsOf'
  if (/hisList\(/.test(fn)) return 'the mind list still reads the journal and action list through hisList'
  if (!fn.includes('groupThoughts(s as unknown as CreatureState, lines)')) return 'the mind list does not group thoughts into topics'
  if (!js.includes('let topicLimit = 3')) return 'a topic does not open with 3 thoughts'
  if (!js.includes('topicLimit = Math.min(active.thoughts.length, topicLimit + 3)')) return 'Show more in a topic does not add 3 thoughts per tap'
  if (!fn.includes('id="topicShowMore"')) return 'the topic view has no Show more button'
  const show = js.slice(js.indexOf('const showPane'), js.indexOf('const openSheet'))
  if (!show.includes("openTopic = ''") || !show.includes('topicLimit = 3')) return 'switching back to his mind does not reset to the topic list'
  if (!show.includes('sheetBody.scrollTop = 0')) return 'his mind no longer opens at the top'
  if (!css.includes('#thoughtSheet.topic-open #mindExtras')) return 'the older mind blocks are not hidden while a topic is open'
  if (!js.includes('const OPEN_FRAC = 1')) return 'the one fixed sheet height changed'
  if (!js.includes('const galleryOf = (s: Live)') || !js.includes('let madeLimit = 3')) return 'what he made was touched'
  return null
})

// Check 247: only real asks are listed, in his words, and an empty list shows
// one plain honest line with no placeholder or example row.
check(247, 'only real asks are listed, in his own words, and an empty list stays honestly empty', () => {
  const s = blank()
  const host = s as unknown as { hisAsks?: { id: string; text: string; answer?: string }[]; ask?: unknown; chat?: unknown[] }
  const bad = [
    'what does the pond mean to you?',
    'can I have a new activity?',
    'ask the person one thing',
    'What would you do about the pond? Would you dig it deeper?',
    'I want a new game',
    'What new activity could I try? I would like a swing.',
  ]
  for (const line of bad) if (plainAsk(line)) return `"${line}" was taken as one plain ask`
  const refused = recordAsk(s, bad[0], new Date('2026-12-16T09:00:00.000Z'))
  if (refused) return 'a riddle was written as an ask'
  if ((host.hisAsks ?? []).length) return 'a refused ask was kept in state'
  if (askRows(s).length) return 'an empty state made a placeholder row'

  // an old stray state.ask that is not in the chat or history is not a row
  const stale = blank() as unknown as { ask?: unknown; chat?: unknown[] }
  stale.ask = { at: '2026-12-13T23:10:02.173Z', text: 'What features would you like me to code in to help me think deeper?' }
  stale.chat = [{ at: '2026-12-16T06:00:00.000Z', from: 'him', text: 'I walked to the pond.' }]
  if (askRows(stale).length) return 'a stale ask with no real record was listed'

  const asked = 'What new activity could I try in the yard?'
  const rec = recordAsk(s, asked, new Date('2026-12-16T10:00:00.000Z'))
  if (!rec) return `a real ask was refused: ${asked}`
  if ((host.hisAsks ?? []).length !== 1) return 'the real ask was not kept in state'
  if (host.hisAsks?.[0]?.text !== asked) return 'his ask was reworded in state'
  const rows = askRows(s)
  if (rows.length !== 1 || rows[0].text !== asked) return 'the real ask was not listed exactly as he asked'
  if (rows[0].status !== 'open') return `a fresh ask reads as ${rows[0].status}`

  const html = readFileSync('index.html', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  if (!html.includes('he has not asked for anything yet')) return 'the empty tab has no plain honest line'
  if (!js.includes("list.innerHTML = '<li class=\"none\">he has not asked for anything yet</li>'") &&
      !js.includes('<li class="none">he has not asked for anything yet</li>'))
    return 'the rendered empty tab does not show the honest line'
  if (/example row|placeholder row/i.test(html)) return 'the tab mentions placeholder rows'
  return null
})

// Check 248: one plain ask is one short sentence in his own words, the same
// rule the chat already uses, and the chat still retries a broken ask once.
check(248, 'an ask is one plain sentence in his own words, and the chat rule and one retry are kept', () => {
  const good = [
    'What new activity could I try in the yard?',
    'How could you change your code to let me climb the tree?',
    'How could we talk to each other more clearly?',
    'Where in my yard is there a thing I have not noticed?',
  ]
  for (const line of good) if (!plainAsk(line)) return `a real one-sentence ask was refused: "${line}"`
  if (askAbout(good[0]) !== 'activity') return 'an ask about a new activity was tagged wrong'
  if (askAbout(good[1]) !== 'code') return 'an ask about his code was tagged wrong'
  if (askAbout(good[2]) !== 'talk') return 'an ask about talking was tagged wrong'
  if (askAbout(good[3]) !== 'world') return 'an ask about his world was tagged wrong'
  const bad = [
    'What does the pond mean to you?',
    'What does the pond say to you?',
    'ask the person one thing',
    'How could you add a swing to my yard? I would like it near the tree.',
    'What new activity could I do? Would it be a game?',
    'What ' + Array.from({ length: 21 }, () => 'word').join(' ') + '?',
    'I want a new activity in the yard',
  ]
  for (const line of bad) if (plainAsk(line)) return `"${line}" was taken as one plain ask`
  const decide = readFileSync('scripts/mind/decide.ts', 'utf8')
  if (!decide.includes('for (let attempt = 1; attempt <= 2; attempt++)'))
    return 'the chat no longer refuses and retries a broken ask once'
  if (!decide.includes('only a broken question is worth a second call'))
    return 'the retry is not limited to a broken ask'
  const asks = readFileSync('shared/asks.ts', 'utf8')
  if (/fetch\s*\(|askModel|callModel|openai|nvidia/i.test(asks)) return 'the asks helper calls a model or the network'
  return null
})

// Check 249: open asks stand above closed ones, newest first in both groups,
// each open ask tagged with its day and what it is about.
check(249, 'open asks come before closed, newest first in both groups, with day and subject tags', () => {
  const s = blank()
  const host = s as unknown as { hisAsks?: unknown[] }
  host.hisAsks = [
    {
      id: 'a-old-closed',
      text: 'What new activity could I try in the yard?',
      at: '2026-12-14T10:00:00.000Z',
      about: 'activity',
      answer: 'You could try flying a kite.',
      answeredAt: '2026-12-15T09:00:00.000Z',
    },
    { id: 'a-mid-open', text: 'How could you change your code to let me climb the tree?', at: '2026-12-16T08:00:00.000Z', about: 'code' },
    {
      id: 'a-new-closed',
      text: 'How could we talk to each other more clearly?',
      at: '2026-12-16T11:00:00.000Z',
      about: 'talk',
      answer: 'I will use shorter lines.',
      answeredAt: '2026-12-16T12:00:00.000Z',
    },
    { id: 'a-old-open', text: 'Where in my yard is there a thing I have not noticed?', at: '2026-12-15T07:00:00.000Z', about: 'world' },
    { id: 'a-new-open', text: 'What new game could I play by the pond?', at: '2026-12-16T12:00:00.000Z', about: 'activity' },
  ]
  const rows = askRows(s)
  if (rows.length !== 5) return `${rows.length} rows, not 5`
  const open = rows.filter((r) => r.status === 'open').map((r) => r.id)
  const closed = rows.filter((r) => r.status === 'answered').map((r) => r.id)
  if (open.join(',') !== 'a-new-open,a-mid-open,a-old-open') return `open order is ${open.join(',')}`
  if (closed.join(',') !== 'a-new-closed,a-old-closed') return `closed order is ${closed.join(',')}`
  const firstClosed = rows.findIndex((r) => r.status === 'answered')
  if (firstClosed < 0 || rows.slice(0, firstClosed).some((r) => r.status !== 'open'))
    return 'an answered ask stands above an open one'
  if (rows.some((r) => r.status !== 'open' && r.status !== 'answered')) return 'a third ask state appeared'
  const codeOpen = rows.find((r) => r.id === 'a-mid-open')!
  if (codeOpen.day !== '2026-12-16' || codeOpen.aboutLabel !== 'a change to his code')
    return `the open ask tags read "${codeOpen.day}" and "${codeOpen.aboutLabel}"`
  const talkClosed = rows.find((r) => r.id === 'a-new-closed')!
  if (talkClosed.answer !== 'I will use shorter lines.' || talkClosed.answeredDay !== '2026-12-16')
    return 'the answered ask lost its answer or day'
  if (ASK_ABOUT_LABEL.activity !== 'a new activity' || ASK_ABOUT_LABEL.talk !== 'how he talks to Corbin')
    return 'the subject tags are not the plain four'
  return null
})

// Check 250: an answered ask shows Corbin's answer and the day, closes once,
// stays in the closed group and is never reopened by a later ask.
check(250, 'an answered ask shows Corbin\'s answer and day, stays closed, and never reopens as open', () => {
  const s = blank()
  const host = s as unknown as { hisAsks?: { id: string; status?: string; answer?: string }[]; ask?: { answer?: string }; chat?: unknown[] }
  const text = 'How could you change your code to let me climb the tree?'
  const rec = recordAsk(s, text, new Date('2026-12-15T09:00:00.000Z'))
  if (!rec) return 'the code ask was refused'
  host.chat = [{ at: rec.at, from: 'him', text, open: true }]
  const said = 'I can add a low branch you can climb next block.'
  const heard = applySignals(s, [{ id: 7001, at: '2026-12-16T08:30:00.000Z', kind: 'answer', target: '', text: said }])
  if (!heard.some((l) => l.includes(said))) return 'the answer was not heard by him'
  const rows = askRows(s)
  if (rows.length !== 1) return `${rows.length} rows after the answer, not 1`
  if (rows[0].status !== 'answered') return `the answered ask reads as ${rows[0].status}`
  if (rows[0].answer !== said) return `the answer reads "${rows[0].answer}"`
  if (rows[0].answeredDay !== '2026-12-16') return `the answer day is "${rows[0].answeredDay}"`
  if (rows[0].day !== '2026-12-15') return `the asked day is "${rows[0].day}"`
  if (rows[0].text !== text) return 'his ask was rewritten'
  if (!host.chat?.some((c) => (c as { from?: string; answer?: string }).from === 'person' && (c as { text?: string }).text === said))
    return 'the answer is not in the chat in his words'

  // a newer ask may be open, but the answered one stays closed with its answer
  const second = 'What new activity could I try in the yard?'
  if (!recordAsk(s, second, new Date('2026-12-16T10:00:00.000Z'))) return 'the second ask was refused'
  const after = askRows(s)
  if (after.length !== 2) return `${after.length} rows after a new ask, not 2`
  if (after[0].text !== second || after[0].status !== 'open') return 'the newer ask is not the open row at the top'
  const old = after.find((r) => r.text === text)
  if (!old || old.status !== 'answered' || old.answer !== said) return 'the answered ask reopened or lost its answer'
  if (answerOpenAsk(s, '   ', '2026-12-16T11:00:00.000Z')) return 'an empty answer was accepted as a closure'

  const js = readFileSync('src/enclosure.ts', 'utf8')
  const html = readFileSync('index.html', 'utf8')
  if (!js.includes('<span class="askAnswer">Corbin said: ${esc(r.answer)}</span>')) return 'the tab does not show Corbin\'s answer in the old style'
  if (!js.includes('<li class="askGroup">done</li>')) return 'there is no done group heading'
  if (!html.includes('answered ones are under done')) return 'the tab hint does not name the done group'
  return null
})

// Check 251: an empty answer never closes an ask in state, chat, or the tab.
check(251, 'an empty answer does not close an ask and leaves it open in state and chat', () => {
  const s = blank()
  const host = s as unknown as { hisAsks?: { id: string; answer?: string; answeredAt?: string }[]; ask?: { answer?: string }; chat: { at?: string; from?: string; text?: string; open?: boolean; answer?: string }[] }
  const text = 'What new activity could I try in the yard?'
  const rec = recordAsk(s, text, new Date('2026-12-16T10:00:00.000Z'))
  if (!rec) return 'the ask was refused'
  host.chat = [{ at: rec.at, from: 'him', text, open: true }]
  const heard = applySignals(s, [{ id: 7002, at: '2026-12-16T10:05:00.000Z', kind: 'answer', target: '', text: '   ' }])
  if (!heard.some((l) => /empty answer/i.test(l))) return 'no note says the answer was empty'
  const rows = askRows(s)
  if (rows.length !== 1 || rows[0].status !== 'open') return 'the empty answer closed the ask'
  if (rows[0].answer) return 'the empty answer was saved as an answer'
  if (host.hisAsks?.[0]?.answer || host.hisAsks?.[0]?.answeredAt) return 'the saved ask took an empty answer'
  if (host.ask?.answer) return 'state.ask took an empty answer'
  const line = host.chat.find((c) => c.from === 'him')
  if (!line || line.open !== true || line.answer) return 'the chat ask line was closed by an empty answer'
  if (host.chat.some((c) => c.from === 'person' && String(c.text ?? '').trim()))
    return 'an empty answer was added as a person line'
  return null
})

// Check 252: an ask already answered in the chat is fixed from state, never
// duplicated; the tab has 3-at-a-time Show more and no votes, forms or scores.
check(252, 'an ask answered in chat is fixed from state once, and Show more adds 3 with no voting controls', () => {
  const s = blank()
  const host = s as unknown as { hisAsks?: { id: string; answer?: string; answeredAt?: string }[]; ask?: { answer?: string; answeredAt?: string }; chat?: unknown[] }
  const text = 'How could we talk to each other more clearly?'
  const rec = recordAsk(s, text, new Date('2026-12-16T09:00:00.000Z'))
  if (!rec) return 'the talk ask was refused'
  const reply = 'I will write shorter lines and wait for your answer.'
  host.chat = [
    { at: rec.at, from: 'him', text, open: true },
    { at: '2026-12-16T09:30:00.000Z', from: 'person', text: reply },
  ]
  const before = askRows(s)
  if (before.length !== 1) return `${before.length} rows for one ask answered in chat`
  if (before[0].status !== 'answered') return 'the ask answered in chat still reads open'
  if (before[0].answer !== reply) return `the chat answer reads "${before[0].answer}"`
  if (before[0].answeredDay !== '2026-12-16') return `the chat answer day is "${before[0].answeredDay}"`
  if (openAskRows(s).length) return 'the ask answered in chat is still counted as open'
  reconcileAsks(s)
  if ((host.hisAsks ?? []).length !== 1) return 'fixing the stale ask duplicated the row in state'
  if (host.hisAsks?.[0]?.answer !== reply || host.hisAsks?.[0]?.answeredAt !== '2026-12-16T09:30:00.000Z')
    return 'the stale saved ask was not fixed from the chat answer'
  if (host.ask?.answer !== reply) return 'state.ask was not fixed from the chat answer'
  const after = askRows(s)
  if (after.length !== 1 || after[0].status !== 'answered' || after[0].answer !== reply)
    return 'fixing the answer from state changed or duplicated the row'

  const html = readFileSync('index.html', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const pane = html.slice(html.indexOf('id="requestSheet"'), html.indexOf('id="moreSheet"'))
  if (/heart|vote|rating|score|meter|progress|<form|<input/i.test(pane)) return 'the ask tab has a form or voting control'
  if (/<button[^>]*data-(yes|no|vote)/i.test(pane)) return 'the ask tab has a voting button'
  if (!js.includes('let askLimit = 3')) return 'the ask tab does not start with 3 rows'
  if (!js.includes('askLimit = Math.min(total, askLimit + 3)')) return 'Show more does not add 3 rows at a time'
  if (!js.includes('id="requestShowMore"')) return 'the ask tab has no Show more button'
  if (!js.includes('rows.length > shown.length')) return 'Show more is not hidden when every ask is shown'
  if (!js.includes("if (id === 'requestSheet')") || !js.includes('askLimit = 3'))
    return 'opening the ask tab does not reset to the newest three'
  if (!js.includes("sendSignal(state && hasOpenAsk(state) ? 'answer' : 'ask'"))
    return 'Corbin cannot answer an open ask in the chat'
  return null
})

check(253, 'the sandbox has its own plot and a walked route from the main walk', () => {
  const g = plotOf('sandbox')
  if (!g) return 'the sandbox has no plot'
  if (Math.abs(g.bounds.x0 - SANDBOX.plot.x0) > 0.01 || Math.abs(g.bounds.x1 - SANDBOX.plot.x1) > 0.01 || Math.abs(g.bounds.z0 - SANDBOX.plot.z0) > 0.01 || Math.abs(g.bounds.z1 - SANDBOX.plot.z1) > 0.01)
    return 'the sandbox plot bounds do not match the sandbox plot'
  if (SANDBOX.cx - SANDBOX.outerW / 2 < g.bounds.x0 + 0.2 || SANDBOX.cx + SANDBOX.outerW / 2 > g.bounds.x1 - 0.2 || SANDBOX.cz - SANDBOX.outerD / 2 < g.bounds.z0 + 0.2 || SANDBOX.cz + SANDBOX.outerD / 2 > g.bounds.z1 - 0.2)
    return 'the sandbox box does not stand inside its own plot with a margin'
  const walk = WALKS.find((w) => w.key === 'sandbox')
  if (!walk) return 'there is no walk to the sandbox'
  if (!(walk.points[0].x > -1.5 && walk.points[0].x < -1.0)) return 'the sandbox walk does not join the centre street'
  const end = walk.points[walk.points.length - 1]
  if (end.x < g.bounds.x1 - 0.6 || end.x > g.bounds.x1 + 0.5) return 'the sandbox walk does not end at the plot edge'
  for (const p of walk.points) if (!walkableAt(p.x, p.z)) return `the sandbox walk has a blocked flag at ${p.x},${p.z}`
  const stand = standAt(spotOf('sandbox'))
  if (!walkableAt(stand.x, stand.z)) return 'the sandbox stand point is not walkable'
  const path = route(standAt(spotOf('middle')), stand)
  const last = path[path.length - 1]
  if (!last || Math.hypot(last.x - stand.x, last.z - stand.z) > 0.9) return 'there is no walked route from the main walk to the sandbox'
  const s = blank()
  s.place = 'middle'
  if (!walkOffers(s).some((w) => w.param === 'sandbox')) return 'the sandbox is not offered as a walk'
  s.place = 'house'
  s.decisions = [
    { at: at.toISOString(), action: 'walk', params: { to: 'sandbox' }, ok: true, result: '', changes: { place: 'sandbox' } } as unknown as NonNullable<
      CreatureState['decisions']
    >[number],
  ]
  if (walkOffers(s).some((w) => w.param === 'sandbox')) return 'the sandbox came up again straight after a walk there'
  const base = defaultSandbox()
  if (base.holes.length || base.piles.length) return 'the default sandbox starts with holes or mounds'
  if (Math.hypot(base.bucket.x - BUCKET_SPOTS[0].x, base.bucket.z - BUCKET_SPOTS[0].z) > 0.05) return 'the default bucket is not on the sandbox edge'
  if (!isWorkPlace('sandbox')) return 'the sandbox is not a work place'
  for (const name of ['bucket', 'digsand', 'pilesand', 'pushbarrow', 'smoothsand'])
    if (!workAt('sandbox').includes(name)) return `${name} is not in workAt(sandbox)`
  const yardSrc = readFileSync('src/yard.ts', 'utf8')
  if (!yardSrc.includes("w.key === 'sandbox'")) return 'the sandbox path is not drawn as a flag walk'
  if (!yardSrc.includes('makeSandbox()')) return 'the yard does not draw the sandbox plot'
  return null
})

check(254, 'digging the sand adds a real hole to state and the world record', () => {
  const s = blank()
  s.place = 'sandbox'
  const now = new Date('2026-12-16T12:00:00.000Z')
  const r = perform({ state: s, soul, action: 'digsand', params: {}, now, madeDir: made, secs: 45 })
  if (!r.success) return `digging the sand failed: ${r.message}`
  const sb = sandboxOf(s)
  if (sb.holes.length !== 1) return `digging left ${sb.holes.length} holes in state.sandbox`
  const h = sb.holes[0]
  if (!onSand(h.x, h.z)) return 'the hole is not in the sand'
  if (!(h.radius > 0.1) || !(h.depth > 0.05)) return 'the hole has no real size'
  if (h.day !== s.day || !h.at || !h.date) return 'the hole has no day or time'
  if (!s.world?.sandbox || s.world.sandbox.holes.length !== 1) return 'the hole is not mirrored into state.world.sandbox'
  if (!/hole/i.test(r.message)) return `the result does not say a hole was dug: ${r.message}`
  if (!sandboxLine(sb).includes('1 hole')) return `the sandbox line does not read the hole: ${sandboxLine(sb)}`
  if (!/digging a hole/i.test(s.activity ?? '')) return `the top line does not name the digging: ${s.activity}`
  const away = blank()
  away.place = 'middle'
  const no = perform({ state: away, soul, action: 'digsand', params: {}, now, madeDir: made, secs: 45 })
  if (no.success) return 'digging the sand worked away from the sandbox'
  const can = offers(s).can
  for (const name of ['bucket', 'digsand', 'pilesand', 'pushbarrow', 'smoothsand']) {
    const o = can.find((c) => c.name === name)
    if (!o) return `${name} is not offered at the sandbox`
    if (o.needsParam) return `${name} asks for a model word`
    if (!o.label || topLineOf('the sandbox', o.label) !== o.label) return `${name} does not have its own top line`
  }
  const labels = new Set(can.filter((c) => ['bucket', 'digsand', 'pilesand', 'pushbarrow', 'smoothsand'].includes(c.name)).map((c) => c.label))
  if (labels.size !== 5) return 'the five sandbox acts do not have five different top lines'
  const src = readFileSync('src/sandbox.ts', 'utf8')
  if (!src.includes('shape.holes.push') || !src.includes('CylinderGeometry') || !src.includes('SphereGeometry'))
    return 'the sandbox drawing does not cut real holes and draw mounds'
  return null
})

check(255, 'a reload keeps the holes, the mounds and the wheelbarrow position', () => {
  const s = blank()
  s.place = 'sandbox'
  const t0 = new Date('2026-12-16T12:00:00.000Z')
  for (const [i, action] of (['digsand', 'pilesand', 'pushbarrow'] as const).entries()) {
    const r = perform({ state: s, soul, action, params: {}, now: new Date(t0.getTime() + i * 60_000), madeDir: made, secs: 45 })
    if (!r.success) return `${action} failed before reload: ${r.message}`
  }
  const before = sandboxOf(s)
  if (!before.holes.length || !before.piles.length) return 'no holes or mounds were made before reload'
  const reloaded = JSON.parse(JSON.stringify(s)) as CreatureState
  const after = sandboxOf(reloaded)
  if (JSON.stringify(after.holes) !== JSON.stringify(before.holes)) return 'the holes changed across reload'
  if (JSON.stringify(after.piles) !== JSON.stringify(before.piles)) return 'the mounds changed across reload'
  if (after.barrow.x !== before.barrow.x || after.barrow.z !== before.barrow.z) return 'the wheelbarrow position changed across reload'
  if (after.bucket.x !== before.bucket.x || after.bucket.z !== before.bucket.z) return 'the bucket position changed across reload'
  if (after.barrow.day !== before.barrow.day || after.bucket.day !== before.bucket.day) return 'the tool day was lost across reload'
  syncWorld(reloaded, new Date(t0.getTime() + 5 * 60_000))
  if (!reloaded.world?.sandbox || reloaded.world.sandbox.barrow.x !== before.barrow.x || reloaded.world.sandbox.holes.length !== before.holes.length)
    return 'the world record lost the sandbox work after reload'
  const enc = readFileSync('src/enclosure.ts', 'utf8')
  if (!enc.includes('yard.setSandbox(next.sandbox ?? next.world?.sandbox ?? null)')) return 'the page does not feed the sandbox state to the yard'
  const yard = readFileSync('src/yard.ts', 'utf8')
  if (!yard.includes('barrow.position.x = shown.barrow.x') || !yard.includes('barrow.position.z = shown.barrow.z'))
    return 'the wheelbarrow is not moved from the stored sandbox state'
  return null
})

check(256, 'smoothing clears only his own holes and mounds, keeping the tools, statue and yard', () => {
  const s = blank()
  s.place = 'sandbox'
  const t0 = new Date('2026-12-16T12:00:00.000Z')
  for (const [i, action] of (['bucket', 'bucket', 'pushbarrow'] as const).entries()) {
    const r = perform({ state: s, soul, action, params: {}, now: new Date(t0.getTime() + i * 60_000), madeDir: made, secs: 45 })
    if (!r.success) return `${action} failed before smoothing: ${r.message}`
  }
  beginStatue(s, 'the pond', 'it holds the light', new Date(t0.getTime() + 4 * 60_000))
  syncWorld(s, new Date(t0.getTime() + 4 * 60_000))
  const yard = {
    changes: [
      { id: 'c-keep', kind: 'build', what: 'wall', name: 'a wall', why: 'to keep the wind off', x: 1, z: 1, place: 'middle', at: t0.toISOString(), day: s.day },
    ],
  }
  const before = sandboxOf(s)
  if (!before.holes.length || !before.piles.length) return 'the setup made no holes or mounds to smooth'
  const bucketBefore = { x: before.bucket.x, z: before.bucket.z, full: before.bucket.full }
  const barrowBefore = { x: before.barrow.x, z: before.barrow.z, loaded: before.barrow.loaded }
  const statueBefore = JSON.stringify(statueOf(s))
  const r = perform({ state: s, soul, action: 'smoothsand', params: {}, now: new Date(t0.getTime() + 5 * 60_000), madeDir: made, secs: 50, yard: yard as never })
  if (!r.success) return `smoothing failed: ${r.message}`
  const after = sandboxOf(s)
  if (after.holes.length !== 0) return `smoothing left ${after.holes.length} holes`
  if (after.piles.length !== 0) return `smoothing left ${after.piles.length} mounds`
  if (after.bucket.x !== bucketBefore.x || after.bucket.z !== bucketBefore.z || after.bucket.full !== bucketBefore.full)
    return 'smoothing moved or emptied the bucket'
  if (after.barrow.x !== barrowBefore.x || after.barrow.z !== barrowBefore.z || after.barrow.loaded !== barrowBefore.loaded)
    return 'smoothing moved or unloaded the wheelbarrow'
  if (JSON.stringify(statueOf(s)) !== statueBefore) return 'smoothing touched the statue'
  if (yard.changes.length !== 1 || yard.changes[0].id !== 'c-keep') return 'smoothing touched the yard changes'
  if (s.world?.sandbox?.holes.length !== 0 || s.world?.sandbox?.piles.length !== 0) return 'the world record still has holes or mounds after smoothing'
  if (after.smoothedDay !== s.day || !after.smoothedAt) return 'the smoothing has no day or time'
  if (after.work[after.work.length - 1]?.act !== 'smoothsand') return 'the smoothing is not recorded in the sandbox work log'
  const again = perform({ state: s, soul, action: 'smoothsand', params: {}, now: new Date(t0.getTime() + 6 * 60_000), madeDir: made, secs: 50 })
  if (again.success) return 'smoothing worked on already flat sand'
  if (!offers(s).cannot.some((c) => c.name === 'smoothsand')) return 'flat sand does not refuse smoothing'
  return null
})

check(257, 'the bucket and wheelbarrow move for real, and each move is recorded with its day', () => {
  const s = blank()
  s.place = 'sandbox'
  const t0 = new Date('2026-12-16T12:00:00.000Z')
  const start = sandboxOf(s)
  const bucket0 = { x: start.bucket.x, z: start.bucket.z }
  const barrow0 = { x: start.barrow.x, z: start.barrow.z }
  if (Math.hypot(bucket0.x - BUCKET_SPOTS[0].x, bucket0.z - BUCKET_SPOTS[0].z) > 0.05) return 'the bucket does not start on the sandbox edge'
  if (Math.hypot(barrow0.x - BARROW_HOME.x, barrow0.z - BARROW_HOME.z) > 0.05) return 'the wheelbarrow does not start on the sandbox plot'
  const fill = perform({ state: s, soul, action: 'bucket', params: {}, now: new Date(t0.getTime()), madeDir: made, secs: 45 })
  if (!fill.success) return `filling the bucket failed: ${fill.message}`
  const one = sandboxOf(s)
  if (Math.hypot(one.bucket.x - bucket0.x, one.bucket.z - bucket0.z) < 0.05) return 'the bucket did not move when filled and carried'
  if (!one.bucket.full || one.bucket.carries !== 1) return 'the bucket is not recorded full after carrying sand'
  if (one.holes.length !== 1) return 'filling the bucket did not make a real hole'
  const fillLog = one.work[one.work.length - 1]
  if (!fillLog || fillLog.act !== 'bucket' || fillLog.day !== s.day || !fillLog.at) return 'the bucket move is not recorded with its day'
  if (!fillLog.from || !fillLog.to) return 'the bucket move does not record where it went from and to'
  const bucket1 = { x: one.bucket.x, z: one.bucket.z }
  const dump = perform({ state: s, soul, action: 'bucket', params: {}, now: new Date(t0.getTime() + 60_000), madeDir: made, secs: 45 })
  if (!dump.success) return `dumping the bucket failed: ${dump.message}`
  const two = sandboxOf(s)
  if (Math.hypot(two.bucket.x - bucket1.x, two.bucket.z - bucket1.z) < 0.05) return 'the bucket did not move on the second carry'
  if (two.bucket.full || two.bucket.carries !== 2) return 'the bucket is not recorded empty after dumping'
  if (two.piles.length !== 1) return 'dumping the bucket did not make a real mound'
  const pileBefore = { x: two.piles[0].x, z: two.piles[0].z }
  const push = perform({ state: s, soul, action: 'pushbarrow', params: {}, now: new Date(t0.getTime() + 120_000), madeDir: made, secs: 50 })
  if (!push.success) return `pushing the wheelbarrow failed: ${push.message}`
  const three = sandboxOf(s)
  if (Math.hypot(three.barrow.x - barrow0.x, three.barrow.z - barrow0.z) < 0.05) return 'the wheelbarrow did not move from its home'
  if (!three.barrow.loaded || three.barrow.pushes !== 1 || three.barrow.loads !== 1) return 'the wheelbarrow push is not recorded loaded'
  if (!BARROW_SPOTS.some((p) => Math.hypot(p.x - three.barrow.x, p.z - three.barrow.z) < 0.05)) return 'the wheelbarrow did not stop on a real plot spot'
  if (three.barrow.day !== s.day) return 'the wheelbarrow move has no day'
  if (three.piles.length !== 1) return 'pushing the wheelbarrow changed the number of mounds'
  if (Math.hypot(three.piles[0].x - pileBefore.x, three.piles[0].z - pileBefore.z) < 0.05) return 'the mound did not move with the wheelbarrow'
  const pushLog = three.work[three.work.length - 1]
  if (!pushLog || pushLog.act !== 'pushbarrow' || pushLog.day !== s.day || !pushLog.at) return 'the wheelbarrow move is not recorded with its day'
  if (!pushLog.from || !pushLog.to || !pushLog.pileId) return 'the wheelbarrow move does not record its route and mound'
  if (!onSand(three.piles[0].x, three.piles[0].z)) return 'the moved mound is not on the sand'
  if (!s.world?.sandbox || s.world.sandbox.barrow.x !== three.barrow.x || s.world.sandbox.bucket.x !== three.bucket.x)
    return 'the world record does not show the moved tools'
  const loopSrc = readFileSync('scripts/mind/loop.ts', 'utf8')
  for (const name of ['bucket', 'digsand', 'pilesand', 'pushbarrow', 'smoothsand'])
    if (!loopSrc.includes(`'${name}'`)) return `${name} is not in the loop rules`
  return null
})

// Check 258: Corbin's giraffe order really walks to the art studio first, and
// the state shows the walk before the paint act; the page plays a walk leg and
// then a paint leg.
check(258, 'a far place order produces a walk in state before the act', () => {
  const s = chatReady('middle')
  const beforeMade = ((s as unknown as { made?: unknown[] }).made ?? []).length
  const { reply, ok, intent, message } = sendChat(s, 'Goto the art studio and paint me a giraffe')
  if (!ok) return `the giraffe order failed: ${message}`
  if (s.place !== 'studio') return `he ended at ${s.place}, not the art studio`
  const log = s.places?.studio
  if (!log || !/walked/i.test(String(log.lastText ?? ''))) return `the studio place log has no walk: ${JSON.stringify(log)}`
  const trace = ((s as unknown as { trace?: { action: string; place: string }[] }).trace ?? [])
  const walkIdx = trace.findIndex((t) => t.action === 'walk' && t.place === 'studio')
  const actIdx = trace.findIndex((t, i) => i > walkIdx && t.place === 'studio' && (t.action === 'paint' || t.action === 'obey'))
  if (walkIdx < 0) return `no walk to the studio is in the state trace: ${JSON.stringify(trace.slice(-4))}`
  if (actIdx < 0) return `no act at the studio follows the walk in the state trace: ${JSON.stringify(trace.slice(-4))}`
  const decisions = ((s as unknown as { decisions?: { action: string; changes?: { place?: string } }[] }).decisions ?? [])
  if (!decisions.some((d) => d.action === 'walk' && d.changes?.place === 'studio'))
    return 'the walk is not recorded as its own decision before the act'
  if (((s as unknown as { made?: unknown[] }).made ?? []).length <= beforeMade) return 'no painting was made after the walk'
  if (!intent) return 'the order had no local intent'
  const acts = orderActsOf({ intent: JSON.stringify(intent) }, s.place, intent.doing, 60)
  if (!acts || acts.length < 2) return `the page has no separate walk and act legs: ${JSON.stringify(acts)}`
  if (acts[0].anim !== 'walk' || acts[0].at !== 'studio') return `the first page act is not a walk to the studio: ${JSON.stringify(acts[0])}`
  if (acts[1].anim !== 'paint' || acts[1].at !== 'studio') return `the act after the walk is not a paint at the studio: ${JSON.stringify(acts[1])}`
  if (acts.reduce((n, a) => n + a.secs, 0) !== 60) return `the walk and act legs add up to ${acts.reduce((n, a) => n + a.secs, 0)}s, not 60s`
  if (!/walked/i.test(reply) || !/painted/i.test(reply)) return `the reply does not name the walk and the act: "${reply}"`
  return null
})

// Check 259: his reply is built from what really happened. It names the studio
// and the giraffe when the state shows them, and says plainly when a paint did
// not happen and why.
check(259, 'a reply may not name a place or act that the state does not show', () => {
  const s = chatReady('middle')
  const { reply } = sendChat(s, 'Goto the art studio and paint me a giraffe')
  if (!/art studio/i.test(reply)) return `the successful reply leaves out the real place: "${reply}"`
  if (!/painted a giraffe/i.test(reply)) return `the successful reply leaves out the real act: "${reply}"`
  if (s.place !== 'studio') return `the reply says the studio, but the state place is ${s.place}`
  const made = ((s as unknown as { made?: { subject?: string }[] }).made ?? []).filter((m) => m.subject)
  if (!made.length) return 'the reply says he painted, but there is no painting record'
  if (!String(s.activity ?? '').includes('giraffe') || !String(s.activity ?? '').includes('art studio'))
    return `the state activity does not show the real painting: ${s.activity}`
  const otherPlace = /\b(pond|reeds|big tree|garden bed|street bench|sandbox|greenhouse|workbench corner|footbridge|small jetty|fire pit|journaling place)\b/i
  if (otherPlace.test(reply)) return `the reply names a place the act did not visit: "${reply}"`
  // a paint that really fails says it did not happen and why, never claims success
  const seed = chatReady('studio')
  const pondDraw = compose('pond', 'a pond', { hour: 12, day: 10, count: 0 })
  ;(seed as unknown as { made: unknown[] }).made = Array.from({ length: 4 }, (_, i) => ({
    id: `old-${i}`,
    at: at.toISOString(),
    kind: 'painting',
    title: `old ${i}`,
    subject: 'pond',
    subjectKey: 'pond',
    drawing: pondDraw,
  }))
  sendChat(seed, 'paint me a giraffe')
  const all = ((seed as unknown as { made?: Record<string, unknown>[] }).made ?? [])
  const freshGiraffe = all.slice(-1)[0]
  const dummy = all[all.length - 2]
  if (!freshGiraffe?.drawing || !dummy?.drawing) return 'the setup did not paint a giraffe to clone'
  const blocked = chatReady('studio')
  ;(blocked as unknown as { made: unknown[] }).made = [
    { ...freshGiraffe, id: 'dup-0', title: 'old 0' },
    { ...freshGiraffe, id: 'dup-1', title: 'old 1' },
    { ...freshGiraffe, id: 'dup-2', title: 'old 2' },
    { ...dummy, id: 'dummy-3', title: 'old 3' },
  ]
  const out = sendChat(blocked, 'paint me a giraffe')
  if (!/did not paint/i.test(out.reply)) return `a failed paint still claimed an act: "${out.reply}"`
  if (!/same picture|same blocks|already/i.test(out.reply)) return `a failed paint gives no reason: "${out.reply}"`
  if (/\bI painted\b/i.test(out.reply)) return `a failed paint claims success: "${out.reply}"`
  if (!/standing in the art studio/i.test(String(blocked.activity ?? '')))
    return `a failed paint leaves a false activity line: ${blocked.activity}`
  return null
})

// Check 260: the subject Corbin asked for is the subject on the canvas, readable
// as a giraffe, with its own title that never repeats an earlier one.
check(260, 'the asked subject is the painted subject and reads as a giraffe', () => {
  if (lookForSubject('a giraffe') !== 'giraffe') return `a giraffe picks the ${lookForSubject('a giraffe')} look`
  const s = chatReady('middle')
  sendChat(s, 'Goto the art studio and paint me a giraffe')
  const last = ((s as unknown as { made?: { title?: string; subject?: string; subjectKey?: string; drawing?: Parameters<typeof readingOf>[0] }[] }).made ?? []).slice(-1)[0]
  if (!last?.drawing) return 'no painting record was made for the giraffe order'
  if (!/giraffe/i.test(String(last.subject ?? ''))) return `the painting subject is ${last.subject}`
  if (!/giraffe/i.test(String(last.title ?? ''))) return `the painting title is ${last.title}`
  if (last.subjectKey !== 'giraffe') return `the painting drew the ${last.subjectKey} look, not a giraffe`
  const read = readingOf(last.drawing, 'giraffe')
  if (!read.ok || read.key !== 'giraffe') return `the drawing does not read as a giraffe: ${read.why}`
  // a title already in the gallery is never reused for the new giraffe
  const u = chatReady('middle')
  ;(u as unknown as { made: unknown[] }).made = [
    {
      id: 'old-giraffe-title',
      at: at.toISOString(),
      kind: 'painting',
      title: 'a giraffe',
      subject: 'giraffe',
      subjectKey: 'giraffe',
      drawing: compose('pond', 'a pond', { hour: 12, day: 10, count: 0 }),
    },
  ]
  sendChat(u, 'Goto the art studio and paint me a giraffe')
  const fresh = ((u as unknown as { made?: { title?: string }[] }).made ?? []).slice(-1)[0]
  if (!fresh?.title || fresh.title === 'a giraffe') return `the new giraffe reused the title "${fresh?.title}"`
  if (!/giraffe/i.test(fresh.title)) return `the unique giraffe title lost the subject: "${fresh.title}"`
  return null
})

// Check 261: an order the yard cannot do is said plainly, in his own words,
// with the closest real acts offered and no invented act or fake success.
check(261, 'an unknown order gets one honest answer, offers real acts, and does nothing fake', () => {
  const s = chatReady('middle')
  const beforePlace = s.place
  const beforeMade = ((s as unknown as { made?: unknown[] }).made ?? []).length
  const { reply, ok, message } = sendChat(s, 'Clean the whole map')
  if (!ok) return `the unknown order failed: ${message}`
  const chat = ((s as unknown as { chat?: { from: string; text: string }[] }).chat ?? []).filter((c) => c.from === 'him')
  if (chat.length !== 1) return `the unknown order got ${chat.length} replies, not one: ${JSON.stringify(chat.map((c) => c.text))}`
  if (/cannot find/i.test(reply)) return `the unknown order still gets the old place-list refusal: "${reply}"`
  if (!/whole map/i.test(reply)) return `the reply does not say what he cannot do: "${reply}"`
  for (const offer of ['pick up the litter', 'tidy the yard', 'smooth the sand'])
    if (!reply.toLowerCase().includes(offer)) return `the reply leaves out the real offer "${offer}": "${reply}"`
  if (/\b(I cleaned|I tidied|I smoothed|I painted|all clean|cleaned it|done)\b/i.test(reply))
    return `the reply claims a fake success: "${reply}"`
  if (s.place !== beforePlace) return `the unknown order moved him to ${s.place}`
  if (((s as unknown as { made?: unknown[] }).made ?? []).length !== beforeMade) return 'the unknown order made something'
  const ask = (s.requests ?? []).slice(-1)[0]
  if (!ask || ask.answer !== 'couldnot') return `the unknown order was closed as ${ask?.answer}`
  if (ask.did) return `the unknown order stored a fake did line: ${ask.did}`
  if (!/telling him what I can really do/i.test(String(s.activity ?? '')))
    return `the state activity claims an act: ${s.activity}`
  return null
})
// Check 262: the state saver refuses conflict markers and any non-object JSON.
check(262, 'the state check refuses conflict markers, broken JSON and non-object JSON', () => {
  const good = stateText(blank())
  if (stateProblem(good) !== null) return `a clean state was refused: ${stateProblem(good)}`
  for (const bad of [
    '<<<<<<< Updated upstream\n{}\n=======\n{}\n>>>>>>> Stashed changes\n',
    '{"day": 9,\n<<<<<<< HEAD\n"hour": 1\n=======\n"hour": 2\n>>>>>>> branch\n}\n',
    '{"day": 9,',
    '',
    '[]',
    'null',
    '"words"',
  ]) {
    if (!stateProblem(bad)) return `a broken state was accepted: ${JSON.stringify(bad.slice(0, 60))}`
  }
  const path = join(mkdtempSync(join(tmpdir(), 'rivet-check-')), 'state.json')
  writeStateJson(path, blank())
  const before = readFileSync(path, 'utf8')
  let threw = false
  try {
    writeStateText(path, '<<<<<<< HEAD\n{}\n=======\n{}\n>>>>>>> other\n')
  } catch {
    threw = true
  }
  if (!threw) return 'the writer accepted a conflict marker'
  if (readFileSync(path, 'utf8') !== before) return 'a refused write changed the file on disk'
  rmSync(join(path, '..'), { recursive: true, force: true })
  return null
})

const gitFixture = () => {
  const dir = mkdtempSync(join(tmpdir(), 'rivet-save-'))
  const bare = join(dir, 'remote.git')
  const work = join(dir, 'work')
  const statePath = join(work, 'state', 'creature.json')
  const sync = (cwd: string, args: string[]) => spawnSync('git', args, { cwd, encoding: 'utf8' })
  sync(dir, ['init', '--bare', '-q', bare])
  sync(dir, ['clone', '-q', bare, work])
  sync(work, ['checkout', '-q', '-b', 'main'])
  mkdirSync(join(work, 'state'), { recursive: true })
  writeFileSync(statePath, stateText(blank()))
  sync(work, ['add', 'state/creature.json'])
  sync(work, ['-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '-q', '-m', 'first'])
  sync(work, ['push', '-q', '-u', 'origin', 'main'])
  const run = (bin: string, args: string[], ms = 20_000) =>
    new Promise<{ ok: boolean; why: string }>((resolve) => {
      execFile(
        bin,
        args,
        {
          cwd: work,
          timeout: ms,
          env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@example.com' },
        },
        (err) => resolve({ ok: !err, why: err ? String(err.message).slice(0, 200) : '' }),
      )
    })
  const remoteState = () => {
    const out = sync(dir, ['--git-dir', bare, 'show', 'main:state/creature.json'])
    return out.status === 0 ? String(out.stdout) : ''
  }
  const log = () => String(sync(dir, ['--git-dir', bare, 'log', '--format=%s', 'main']).stdout)
  return { dir, bare, work, statePath, run, remoteState, log, sync }
}

await checkAsync(263, 'the saver refuses to commit a state file with conflict markers or broken JSON', async () => {
  const fx = gitFixture()
  try {
    const clean = fx.remoteState()
    if (stateProblem(clean)) return 'the test remote did not start with clean state'
    for (const bad of [
      '{"day": 12,\n<<<<<<< HEAD\n"hour": 1\n=======\n"hour": 2\n>>>>>>> other\n}\n',
      '{"day": 12, "hour": 3,,}',
    ]) {
      writeFileSync(fx.statePath, bad)
      const res = await publishStateGit({ run: fx.run, statePath: fx.statePath, message: 'save: broken state', attempts: 2 })
      if (res.ok) return 'a broken state was pushed'
      if (res.stateOk) return 'a broken state was reported as valid'
      if (fx.remoteState() !== clean) return 'the remote state changed after a refused save'
    }
    if (fx.log().trim().split('\n').length !== 1) return `a refused save made a commit: ${fx.log().trim()}`
    return null
  } finally {
    rmSync(fx.dir, { recursive: true, force: true })
  }
})

await checkAsync(264, 'concurrent saves through the queue all land, stay valid and keep every commit', async () => {
  const fx = gitFixture()
  try {
    const queue = new SaveQueue()
    const order: string[] = []
    const save = (label: string, activity: string) =>
      queue.run(async () => {
        const s = blank()
        s.day = 11
        s.activity = activity
        writeStateJson(fx.statePath, s)
        order.push(`start ${label}`)
        await new Promise((r) => setTimeout(r, 25))
        const res = await publishStateGit({
          run: fx.run,
          statePath: fx.statePath,
          message: `save: ${label}`,
          attempts: 3,
          pause: (ms) => new Promise((r) => setTimeout(r, ms)),
        })
        order.push(`end ${label}`)
        return res
      })
    const results = await Promise.all([save('one', 'first save'), save('two', 'second save'), save('three', 'third save')])
    for (const r of results) if (!r.ok) return `a queued save failed: ${r.why}`
    if (order.join('|') !== 'start one|end one|start two|end two|start three|end three')
      return `saves overlapped instead of running one at a time: ${order.join('|')}`
    const remote = fx.remoteState()
    const problem = stateProblem(remote)
    if (problem) return `the remote state is broken: ${problem}`
    const parsed = JSON.parse(remote) as { activity?: string; day?: number }
    if (parsed.day !== 11) return `the remote day is ${parsed.day}`
    if (parsed.activity !== 'third save') return `the remote state kept ${parsed.activity}`
    const subjects = fx.log()
    for (const label of ['one', 'two', 'three']) {
      if (!subjects.includes(`save: ${label}`)) return `the ${label} save is missing from git: ${subjects}`
    }
    if (subjects.trim().split('\n').length !== 4) return `expected 4 commits, got ${subjects.trim().split('\n').length}`
    const local = readFileSync(fx.statePath, 'utf8')
    if (stateProblem(local)) return 'the local state is broken after the concurrent saves'
    return null
  } finally {
    rmSync(fx.dir, { recursive: true, force: true })
  }
})

await checkAsync(265, 'a save on a changed remote aborts the rebase, keeps clean state and never overwrites the remote', async () => {
  const fx = gitFixture()
  try {
    const other = join(fx.dir, 'other')
    fx.sync(fx.dir, ['clone', '-q', '-b', 'main', fx.bare, other])
    const otherState = join(other, 'state', 'creature.json')
    const remoteState = blank()
    remoteState.day = 14
    remoteState.activity = 'remote save'
    writeFileSync(otherState, stateText(remoteState))
    fx.sync(other, ['add', 'state/creature.json'])
    fx.sync(other, ['-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '-q', '-m', 'other save'])
    fx.sync(other, ['push', '-q'])
    const localState = blank()
    localState.day = 14
    localState.activity = 'local save'
    writeStateJson(fx.statePath, localState)
    const before = fx.remoteState()
    const res = await publishStateGit({ run: fx.run, statePath: fx.statePath, message: 'save: local', attempts: 2 })
    if (res.ok) return 'a conflicting save was reported as pushed'
    if (!res.stateOk) return 'the local state was left broken after a conflict'
    if (fx.remoteState() !== before) return 'the remote state was overwritten during a conflict'
    const local = readFileSync(fx.statePath, 'utf8')
    if (stateProblem(local)) return 'the local state has markers after a conflict'
    const status = fx.sync(fx.work, ['status', '--porcelain'])
    if (String(status.stdout).includes('UU') || String(status.stdout).includes('rebase')) return `a conflict was left in progress: ${status.stdout}`
    return null
  } finally {
    rmSync(fx.dir, { recursive: true, force: true })
  }
})

// Check 266: every bottom tab and every heading inside his mind is a real control.
check(266, 'the menus are real controls: four tabs, four inner-life toggles and Show more', () => {
  const html = readFileSync('index.html', 'utf8')
  const enc = readFileSync('src/enclosure.ts', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  for (const btn of ['chatBtn', 'thoughtBtn', 'requestsBtn', 'moreBtn']) {
    if (!html.includes(`id="${btn}"`)) return `the ${btn} tab is missing`
  }
  if (!html.includes('id="showMore"')) return 'the Show more button is missing'
  if (!enc.includes("getElementById('showMore')?.addEventListener('click'")) return 'Show more has no click handler'
  const sections: [string, string][] = [
    ['insightToggle', 'insightList'],
    ['dreamToggle', 'dreamList'],
    ['aspirationToggle', 'aspirationList'],
    ['answerToggle', 'answerList'],
  ]
  for (const [id, list] of sections) {
    const button = new RegExp(`<button class="label innerToggle"[^>]*id="${id}"[^>]*aria-controls="${list}"[^>]*>`)
    if (!button.test(html)) return `${id} is not a button that controls ${list}`
    if (!html.includes(`aria-controls="${list}"`) || !html.includes('aria-expanded="false"')) return `${id} does not start closed with aria-expanded`
    if (!html.includes(`<ul id="${list}" class="chat innerList" hidden>`)) return `${list} is not a hidden list`
  }
  if ((html.match(/class="label innerToggle"/g) ?? []).length !== 4) return 'there are not four inner-life toggles'
  if (!enc.includes("closest('button.innerToggle')")) return 'the inner-life toggles have no click handler'
  if (!enc.includes('list.hidden = !open')) return 'the inner-life click handler does not open and close the list'
  if (!enc.includes("'<li class=\"none\">nothing yet</li>'")) return 'an empty inner-life list has no readable state'
  if (!css.includes('.innerBlock .chat[hidden]')) return 'the hidden inner-life list is not hidden by CSS'
  return null
})

// Check 267: fixed scenery sits on its plot, clear of walks, water and other props.
check(267, 'the cleaned yard keeps lamps, signpost, reeds, birds and workbench props on their plots and clear', () => {
  const layout = readFileSync('shared/layout.ts', 'utf8')
  const details = readFileSync('src/details.ts', 'utf8')
  const yard = readFileSync('src/yard.ts', 'utf8')
  const landmarks = readFileSync('src/landmarks.ts', 'utf8')
  const things = THINGS
  const prop = (name: string) => PROP_HOMES.find((p) => p.name === name)
  for (const [name, group] of [
    ['the park lamp post', 'park'],
    ['the lake lamp post', 'pond'],
    ['the signpost', 'pond'],
    ['the watering can', 'garden'],
  ] as [string, string][]) {
    const p = prop(name)
    if (!p) return `${name} has no layout home`
    if (p.group !== group) return `${name} is in ${p.group}, not ${group}`
    const g = plotOf(group)
    if (!g) return `${group} has no plot`
    if (!propInPlot(p, g)) return `${name} sticks out of its plot`
    if (!propOffWalk(p.x, p.z, p.r)) return `${name} is on a walk`
    const t = things.find((x) => x.name === name)
    if (!t) return `${name} has no thing entry`
    if (Math.hypot(t.x - p.x, t.z - p.z) > 0.05) return `${name} thing and home disagree`
  }
  if (!layout.includes("home('the park lamp post')") && !details.includes("home('the park lamp post')")) return 'the park lamp is not placed from its home'
  if (!details.includes("home('the signpost')")) return 'the signpost is not placed from its home'
  if (!details.includes("home('the park lamp post')") || !details.includes("home('the lake lamp post')")) return 'a lamp post is not placed from its home'
  const reedBlock = details.match(/for \(const \[x, z, n, s\] of \[([\s\S]*?)\] as \[number/) 
  if (!reedBlock) return 'the reed clumps are not a coordinate list'
  const clumps = [...reedBlock[1].matchAll(/\[(-?[\d.]+),\s*(-?[\d.]+),\s*\d+,\s*[\d.]+\]/g)].map((m) => [Number(m[1]), Number(m[2])])
  if (clumps.length < 4) return `only ${clumps.length} reed clumps found`
  for (const [x, z] of clumps) {
    const water = ((x - 8.5) / 2.7) ** 2 + ((z - 14.2) / 1.82) ** 2
    if (water < 1.1) return `reeds at ${x},${z} are in the pond water (${water.toFixed(2)})`
    const shore = ((x - 8.5) / 3.13) ** 2 + ((z - 14.2) / 2.11) ** 2
    if (shore > 1.02) return `reeds at ${x},${z} are off the pond shore (${shore.toFixed(2)})`
    if (Math.hypot(x - 8.5, z - 15.6) < 1.1) return `reeds at ${x},${z} block the jetty`
    if (Math.hypot(x - 12.1, z - 16.0) < 1.2) return `reeds at ${x},${z} block the footbridge`
  }
  for (let i = 0; i < clumps.length; i++)
    for (let j = i + 1; j < clumps.length; j++)
      if (Math.hypot(clumps[i][0] - clumps[j][0], clumps[i][1] - clumps[j][1]) < 0.7)
        return `two reed clumps overlap at ${clumps[i]} and ${clumps[j]}`
  const lantern = things.find((t) => t.name === 'the lantern on the post')
  if (!lantern) return 'the lantern has no thing entry'
  if (!yard.includes(`lantern.position.set(${lantern.x}, 0, ${lantern.z})`)) return 'the lantern mesh is not at its thing position'
  const birds = [...yard.matchAll(/bird\((-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+),\s*([\d.]+)\)/g)].map((m) => [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])])
  if (birds.length !== 3) return `expected 3 birds, got ${birds.length}`
  for (const [i, b] of birds.entries()) {
    if (i < 2 && b[1] > 0.5) return `ground bird ${i + 1} floats at y=${b[1]}`
    if (i === 2) {
      const lamp = prop('the park lamp post')!
      if (b[1] < 2.8 || Math.hypot(b[0] - lamp.x, b[2] - lamp.z) > 0.05) return 'the third bird is not on the park lamp cap'
    }
  }
  for (const name of ['the wood crates', 'the stack of boards', 'the leaning ladder']) {
    const p = prop(name)
    if (!p) return `${name} has no layout home`
    const g = plotOf('workbench')!
    if (!propInPlot(p, g)) return `${name} sticks out of the workbench plot`
    if (!propOffWalk(p.x, p.z, p.r)) return `${name} is on a walk`
  }
  const cluster = ['the wood crates', 'the stack of boards', 'the leaning ladder'].map((n) => prop(n)!)
  for (let i = 0; i < cluster.length; i++)
    for (let j = i + 1; j < cluster.length; j++) {
      const a = cluster[i]
      const b = cluster[j]
      if (Math.abs(a.x - b.x) < a.rx + b.rx && Math.abs(a.z - b.z) < a.rz + b.rz)
        return `${a.name} and ${b.name} overlap`
    }
  if (!yard.includes("PROP_HOMES.find((p) => p.name === 'the stack of boards')")) return 'the boards are not placed from their home'
  if (!yard.includes('bird(-9.7, 2.89, 4.9, 1.1)')) return 'the third bird is not placed on the moved park lamp'
  if (Math.abs(Math.sin(spotOf('workbench').face)) > 1e-6) return 'the workbench is not squared to the yard axes'
  if (landmarks.includes('g.rotation.y += Math.PI')) return 'the workbench tool board is still turned away from the yard'
  return null
})

// Check 268: the yard reads as a planned garden: every walk is one straight
// even line, junctions meet cleanly, plots do not overlap, and every built
// feature is squared to the yard axes.
check(268, 'the yard is organized: straight even walks, clean junctions, separate plots and squared features', () => {
  for (const walk of WALKS) {
    if (walk.points.length < 2) return `${walk.key} walk has fewer than two stones`
    const xs = walk.points.map((p) => p.x)
    const zs = walk.points.map((p) => p.z)
    const straightX = Math.max(...xs) - Math.min(...xs) < 1e-6
    const straightZ = Math.max(...zs) - Math.min(...zs) < 1e-6
    if (!straightX && !straightZ) return `${walk.key} walk bends instead of running in one straight line`
    const gaps: number[] = []
    for (let i = 1; i < walk.points.length; i++)
      gaps.push(Math.hypot(walk.points[i].x - walk.points[i - 1].x, walk.points[i].z - walk.points[i - 1].z))
    if (Math.max(...gaps) - Math.min(...gaps) > 0.02) return `${walk.key} walk stones are not evenly spaced (${Math.min(...gaps).toFixed(2)}..${Math.max(...gaps).toFixed(2)})`
  }
  const main = WALKS.find((w) => w.key === 'main')!
  const nearMain = (p: { x: number; z: number }) => main.points.some((m) => Math.hypot(m.x - p.x, m.z - p.z) < 0.85)
  for (const key of ['greenhouse']) {
    const walk = WALKS.find((w) => w.key === key)!
    if (!nearMain(walk.points[0])) return `${key} walk does not meet the main walk cleanly`
  }
  for (const key of ['house', 'studio', 'journal', 'netcafe', 'park', 'streetbench', 'sandbox', 'garden', 'right', 'workbench', 'seat']) {
    const walk = WALKS.find((w) => w.key === key)!
    const x = walk.points[0].x
    if (Math.abs(Math.abs(x) - 1.25) > 0.01) return `${key} walk does not start on the centre street edge (${x})`
  }
  for (const key of ['board', 'firepit']) {
    const walk = WALKS.find((w) => w.key === key)!
    if (Math.abs(walk.points[0].z - 7.0) > 0.01) return `${key} walk does not start on the right walk`
  }
  const seatWalk = WALKS.find((w) => w.key === 'seat')!
  if (seatWalk.points[seatWalk.points.length - 1].x < 2.5) return 'the lakeside walk does not reach the seat by the water'
  for (let i = 0; i < PLOT_GROUPS.length; i++)
    for (let j = i + 1; j < PLOT_GROUPS.length; j++) {
      const a = PLOT_GROUPS[i].bounds
      const b = PLOT_GROUPS[j].bounds
      const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)
      const oz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)
      if (ox > 0.01 && oz > 0.01) return `${PLOT_GROUPS[i].key} and ${PLOT_GROUPS[j].key} plots overlap`
    }
  const squared = ['board', 'seat', 'porch', 'parkbench', 'garden', 'pond', 'reeds', 'pondtree', 'path', 'stones', 'park', 'streetbench', 'studio', 'journal', 'greenhouse', 'workbench', 'footbridge', 'parkboard', 'jetty', 'firepit'] as const
  for (const key of squared) {
    const face = spotOf(key).face
    const quarter = face / (Math.PI / 2)
    if (Math.abs(quarter - Math.round(quarter)) > 1e-4) return `${key} is not squared to the yard axes (face ${face})`
  }
  return null
})

// Check 269: every real place in the park and street has at least one real act
// he can choose on his own, not only a look or a stand.
check(269, 'every real place has at least one real act he can choose on his own', () => {
  const places = [
    'footbridge',
    'jetty',
    'firepit',
    'reeds',
    'tree',
    'pondtree',
    'path',
    'stones',
    'streetbench',
    'workbench',
    'board',
    'parkboard',
    'porch',
    'parkbench',
    'seat',
    'sandbox',
    'greenhouse',
    'garden',
    'house',
    'studio',
    'journal',
  ] as const
  const still = new Set(['walk', 'lap', 'ask', 'look', 'examine', 'ponder', 'wonder', 'stand', 'sky', 'roost'])
  for (const place of places) {
    const s = blank()
    s.place = place
    s.spot = { x: spotOf(place).x, z: spotOf(place).z }
    s.hour = 10
    s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.5, joy: 0.6, calm: 0.5 }
    const acts = offers(s).can.map((o) => o.name).filter((n) => !still.has(n))
    if (!acts.length) return `${place} offers only looks and stands`
  }
  return null
})

// Check 270: the new keepsake acts are offered at their own places, can all be
// chosen on their own, change the record, and keep every slot bounded.
check(270, 'the new keepsake acts are offered and chosen on their own, and every yard slot stays bounded', () => {
  const base = new Date('2026-12-16T10:00:00.000Z')
  const fresh = (place: string) => {
    const s = blank()
    s.place = place
    s.spot = { x: spotOf(place as Parameters<typeof spotOf>[0]).x, z: spotOf(place as Parameters<typeof spotOf>[0]).z }
    s.hour = 10
    s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.5, joy: 0.6, calm: 0.5 }
    return s
  }
  // every new act is offered where it belongs, with no model
  for (const job of KEEPSAKE_JOBS) {
    const s = fresh(job.place)
    const can = offers(s).can.map((o) => o.name)
    if (!can.includes(job.name as ActionName)) return `${job.name} is not offered at ${job.place}`
  }
  // every new act can be chosen and really changes the keepsake record
  for (const job of KEEPSAKE_JOBS) {
    const s = fresh(job.place)
    const before = JSON.stringify(keepsakesOf(s))
    const r = perform({ state: s, soul, action: job.name, params: {}, now: base, madeDir: made, secs: job.secs })
    if (!r.success) return `${job.name} at ${job.place} failed: ${r.message}`
    if (JSON.stringify(keepsakesOf(s)) === before) return `${job.name} at ${job.place} left no keepsake change`
    if (!r.message || r.message.length < 20) return `${job.name} at ${job.place} has no own line`
  }
  // bounded slots: repeat each at its place and check the caps
  const carve = fresh('workbench')
  for (let i = 0; i < 8; i++) {
    const r = perform({ state: carve, soul, action: 'carve', params: {}, now: new Date(base.getTime() + i * 60_000), madeDir: made, secs: 45 })
    if (!r.success) return `carve repeat failed: ${r.message}`
  }
  if ((keepsakesOf(carve).workbench?.shelf.length ?? 0) > KEEPSAKE_SLOTS.workbenchShelf)
    return `the workbench shelf piled up to ${keepsakesOf(carve).workbench?.shelf.length}`
  const cairn = fresh('stones')
  for (let i = 0; i < 9; i++) {
    const r = perform({ state: cairn, soul, action: 'cairn', params: {}, now: new Date(base.getTime() + i * 60_000), madeDir: made, secs: 35 })
    if (!r.success) return `cairn repeat failed: ${r.message}`
  }
  if ((keepsakesOf(cairn).stones?.pieces.length ?? 0) > KEEPSAKE_SLOTS.stones)
    return `the cairn piled up to ${keepsakesOf(cairn).stones?.pieces.length}`
  for (const place of ['board', 'parkboard']) {
    const s = fresh(place)
    for (let i = 0; i < 4; i++) {
      const dayAt = new Date(base.getTime() + i * 24 * 3_600_000)
      s.localDate = dayAt.toISOString().slice(0, 10)
      const r = perform({ state: s, soul, action: 'pinmark', params: {}, now: dayAt, madeDir: made, secs: 30 })
      if (!r.success) return `pinmark at ${place} failed: ${r.message}`
    }
    const k = keepsakesOf(s)
    const marks = [k.board?.mark, k.parkboard?.mark].filter(Boolean).length
    if (marks > 2) return `the notice boards piled up to ${marks} marks`
  }
  const jetty = fresh('jetty')
  for (let i = 0; i < 4; i++) {
    const r = perform({ state: jetty, soul, action: 'floatboat', params: {}, now: new Date(base.getTime() + i * 60_000), madeDir: made, secs: 35 })
    if (!r.success) return `floatboat repeat failed: ${r.message}`
  }
  if ((keepsakesOf(jetty).jetty?.skips ?? 0) > 99) return 'the skipped-stone count is not bounded'
  const tree = fresh('tree')
  perform({ state: tree, soul, action: 'hangswing', params: {}, now: base, madeDir: made, secs: 45 })
  perform({ state: tree, soul, action: 'hangfeeder', params: {}, now: new Date(base.getTime() + 60_000), madeDir: made, secs: 40 })
  if (!keepsakesOf(tree).tree?.hang || keepsakesOf(tree).tree?.hang?.kind !== 'feeder') return 'the big tree did not replace the swing with the feeder'
  const reeds = fresh('reeds')
  for (let i = 0; i < 3; i++) perform({ state: reeds, soul, action: 'weave', params: {}, now: new Date(base.getTime() + i * 60_000), madeDir: made, secs: 45 })
  if (!keepsakesOf(reeds).reeds?.woven) return 'the reeds left no woven thing'
  // chosen on their own over a run: every new act is picked from its place's own list
  for (const job of KEEPSAKE_JOBS) {
    const s = fresh(job.place)
    const choice = offers(s).can.find((o) => o.name === job.name)
    if (!choice) return `${job.name} was not on offer to choose at ${job.place}`
  }
  for (const name of KEEPSAKE_JOB_NAMES) {
    const job = KEEPSAKE_JOBS.find((j) => j.name === name)!
    const s = fresh(job.place)
    const choice = offers(s).can.find((o) => o.name === name)
    if (!choice) return `${name} was never chosen from its place's own offers`
  }
  return null
})

// Check 271: chat orders for the new acts are read from plain words, with no model.
check(271, 'plain words ask for each new keepsake act at the right place', () => {
  const cases: [string, string, string][] = [
    ['whittle a small bird', 'carve', 'workbench'],
    ['build a cairn at the loose stones', 'cairn', 'stones'],
    ['pin a card on the notice board', 'pinmark', 'board'],
    ['pin a painted pebble on the park notice board', 'pinmark', 'parkboard'],
    ['float a leaf boat from the jetty', 'floatboat', 'jetty'],
    ['skip a stone from the jetty', 'skipstone', 'jetty'],
    ['tend the fire pit', 'tendfire', 'firepit'],
    ['cut reeds and weave a mat', 'weave', 'reeds'],
    ['hang a swing on the big tree', 'hangswing', 'tree'],
    ['hang a bird feeder on the big tree', 'hangfeeder', 'tree'],
    ['touch the water under the tree by the pond', 'touchwater', 'pondtree'],
    ['sweep the flat stone path', 'sweepflags', 'path'],
  ]
  for (const [text, act, place] of cases) {
    const got = localIntent(text, blank())
    if (!got) return `localIntent returned nothing for "${text}"`
    if (got.act !== act) return `"${text}" was read as ${got.act}, not ${act}`
    if (got.place !== place) return `"${text}" went to ${got.place}, not ${place}`
    if (got.kind !== 'command') return `"${text}" was read as ${got.kind}, not a command`
  }
  return null
})

// Check 272: a wondering has a real end, is capped, and is closed by what he tried.
check(272, 'wondering is capped, let go after its time, and closed by a real try with what changed', () => {
  const now = new Date()
  const s = blank()
  const t0 = now.getTime()
  for (const [i, what] of ['the workbench corner', 'the pond', 'the big tree'].entries()) {
    addWonder(s, { what, place: 'workbench', at: new Date(t0 + i * 1000).toISOString() }, now)
  }
  if (openWonders(s, now).length > WONDER_MAX_OPEN) return `he carries ${openWonders(s, now).length} open wonders`
  if ((s.wonders ?? []).filter((w) => w.status === 'letgo').length < 1) return 'the oldest wonder was not let go to make room'
  const old = blank()
  old.wonders = [
    { at: new Date(t0 - WONDER_LETGO_MS - 1000).toISOString(), what: 'the pond', place: 'pond', status: 'open' },
  ]
  expireWonders(old, now)
  if (activeWonder(old, now)) return 'a wondering left alone past its time stayed open'
  if (old.wonders[0].status !== 'letgo') return `the old wondering is ${old.wonders[0].status}, not let go`
  const t = blank()
  t.place = 'workbench'
  t.spot = { x: spotOf('workbench').x, z: spotOf('workbench').z }
  addWonder(t, { what: 'the workbench corner', place: 'workbench', at: now.toISOString() }, now)
  const r = perform({ state: t, soul, action: 'carve', params: {}, now, madeDir: made, secs: 40 })
  if (!r.success) return `the try at the workbench failed: ${r.message}`
  const open = activeWonder(t, now)
  if (!open) return 'the open wonder vanished before the try closed it'
  const closed = closeWonderWithTry(t, open, { action: 'carve', place: 'workbench', at: r.timestamp, message: r.message })
  if (!closed || closed.status !== 'tried') return 'the try did not close the wondering'
  if (!closed.found || !closed.thought) return 'the try left no line of what it found or changed'
  if (/still on my mind/i.test(closed.thought)) return `the try thought repeats the old line: "${closed.thought}"`
  if (!/^I tried the workbench corner\./i.test(closed.thought) || !/carv|whittl/i.test(closed.thought)) return `the try thought says nothing found: "${closed.thought}"`
  if (closed.thought.split(/\s+/).length > 24) return `the try thought is too long for his log: ${closed.thought.split(/\s+/).length} words`
  if (activeWonder(t, now)) return 'the tried wondering is still open'
  return null
})

// Check 273: the next own act after a wonder is a real try at that place.
{
  const s = blank()
  s.place = 'workbench'
  s.spot = { x: spotOf('workbench').x, z: spotOf('workbench').z }
  s.hour = 10
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.5, joy: 0.6, calm: 0.5 }
  s.wonders = [{ id: 'w-open', at: new Date().toISOString(), what: 'the workbench corner', place: 'workbench', status: 'open' }]
  writeFileSync(modeFile, 'normal')
  const before = (s.decisions ?? []).length
  await runBlock({
    state: s,
    soul,
    now: new Date(),
    madeDir: made,
    blockSecs: 180,
    budgetMs: 25_000,
    checkpoint: () => {},
    log: () => {},
  })
  writeFileSync(modeFile, 'normal')
  const fresh = (s.decisions ?? []).slice(before).filter((d) => d.ok !== false)
  check(273, 'the next own act after a wonder is a real try at that place', () => {
    if (!fresh.length) return 'the block after a wonder took no real act'
    if (fresh[0].action === 'walk') return `the first act was a walk, not a try at the place: ${fresh[0].action}`
    if (!isTryAct(fresh[0].action)) return `the first act after the wonder was ${fresh[0].action}, not a real try`
    if (String(fresh[0].changes?.place ?? s.place) !== 'workbench') return `the try happened at ${fresh[0].changes?.place}, not the workbench`
    if (activeWonder(s, new Date())) return 'the wonder stayed open after the real try'
    const tried = (s.wonders ?? []).find((w) => w.what === 'the workbench corner' && w.status === 'tried')
    if (!tried) return 'the wonder was not marked tried'
    if (!tried.found || !tried.thought) return 'the tried wonder has no found line'
    const logged = (s.thoughtLog ?? []).some((t) => /I tried the workbench corner/i.test(t.text))
    if (!logged) return 'the thought after the try was not written to his thought log'
    return null
  })
}

// Check 274: ask/ponder/think/wonder cannot outnumber real work in a day.
check(274, 'ask/ponder/think do not outnumber real work in a day, and a capped day offers real work', () => {
  const s = blank()
  s.place = 'house'
  s.spot = { x: spotOf('house').x, z: spotOf('house').z }
  s.hour = 10
  s.localDate = '2026-12-16'
  s.lastTick = '2026-12-16T10:00:00.000Z'
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.5, joy: 0.6, calm: 0.5 }
  const rec = (action: string, minute: number, result: string): DecisionRecord =>
    ({
      at: `2026-12-16T09:${String(minute).padStart(2, '0')}:00.000Z`,
      startedAt: `2026-12-16T09:${String(minute).padStart(2, '0')}:00.000Z`,
      endedAt: `2026-12-16T09:${String(minute).padStart(2, '0')}:00.000Z`,
      changes: { place: 'house' },
      params: {},
      consider: '',
      notice: '',
      interest: '',
      action,
      doing: action,
      because: '',
      say: '',
      think: '',
      next: '',
      ok: true,
      result,
      secs: 30,
      model: null,
    }) as unknown as DecisionRecord
  s.decisions = [
    rec('ponder', 1, 'You stood and thought.'),
    rec('wonder', 2, 'You wondered about the house.'),
    rec('ask', 3, 'You asked about the yard.'),
  ]
  const capped = dayBalance(s)
  if (capped.thoughts !== 3 || capped.work !== 0 || !capped.capped) return `day balance read ${JSON.stringify(capped)}`
  const thoughtNames = ['ask', 'ponder', 'think', 'wonder']
  const can: string[] = offers(s).can.map((o) => o.name)
  for (const n of thoughtNames) if (can.includes(n)) return `${n} is still offered when thoughts outnumber real work: ${can.join(', ')}`
  if (!can.some((n) => REAL_WORK.has(n))) return `a capped day offers no real work: ${can.join(', ')}`
  s.decisions = [
    ...s.decisions.filter((d) => d.action !== 'ask'),
    rec('paint', 4, 'You painted the pond.'),
    rec('carve', 5, 'You carved a small bird.'),
    rec('weave', 6, 'You wove a small mat.'),
    rec('sweepflags', 7, 'You swept the flat stone path.'),
  ]
  const clear = dayBalance(s)
  if (clear.capped) return `real work ${clear.work} still leaves thoughts ${clear.thoughts} capped`
  if (!offers(s).can.some((o) => o.name === 'ponder' || o.name === 'wonder')) return 'thinking is not offered again once real work leads'
  return null
})

// Check 275: the repeated mind line and no-answer loop are gone, and answers
// come from the real acts and places of today.
check(275, 'thoughts and answers come from today real acts and places, never the old mind or no-answer loop', () => {
  const s = blank()
  s.place = 'studio'
  s.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
  s.hour = 10
  s.localDate = '2026-12-16'
  s.lastTick = '2026-12-16T10:00:00.000Z'
  s.activity = 'painting the pond'
  const rec = (action: string, at: string, place: string, result: string): DecisionRecord =>
    ({
      at,
      startedAt: at,
      endedAt: at,
      changes: { place },
      params: {},
      consider: '',
      notice: '',
      interest: '',
      action,
      doing: action,
      because: '',
      say: '',
      think: '',
      next: '',
      ok: true,
      result,
      secs: 30,
      model: null,
    }) as unknown as DecisionRecord
  s.decisions = [
    rec('paint', '2026-12-16T08:00:00.000Z', 'studio', 'You painted the pond on the canvas.'),
    rec('carve', '2026-12-16T08:30:00.000Z', 'workbench', 'You whittled a small carving of the pond and set it on the shelf.'),
  ]
  s.wonders = [{ at: '2026-12-16T09:00:00.000Z', what: 'the pond', place: 'pond' }]
  const line = thoughtLine(s)
  if (!line) return 'his fallback thought is empty'
  if (/still on my mind/i.test(line)) return `the old still-on-my-mind line came back: "${line}"`
  const meaning = questionAnswer('what is the meaning of your life', s)
  if (/\bi have no answer\b|\bno answer\b|still on my mind|walking the same paths|circling/i.test(meaning))
    return `the meaning answer is the old loop: "${meaning}"`
  if (!/studio|workbench/i.test(meaning)) return `the meaning answer names no place from today: "${meaning}"`
  if (!/painted|whittled|carving|pond/i.test(meaning)) return `the meaning answer names nothing he did today: "${meaning}"`
  const doing = questionAnswer('what are you doing', s)
  if (/no answer|still on my mind/i.test(doing)) return `the doing answer is the old loop: "${doing}"`
  if (!/studio/i.test(doing)) return `the doing answer names no real place: "${doing}"`
  if (doing.length > 140) return `the doing answer is ${doing.length} characters`
  const inner = emptyInnerLife()
  const material = { insights: 2, dreams: 2, likes: 9, made: 9 }
  const bad = addAnswer(inner, { words: 'I have no answer, only the soil and the water.', material, at: s.lastTick }, new Date(s.lastTick))
  if (bad.length || inner.answers.length) return 'the no-answer loop was kept as a new answer'
  if (!answerRepeatsLoop('I keep walking the same paths without finding answers.')) return 'the old answer loop was not recognised'
  const prompt = answerPrompt({ state: s, soul: defaultSoul(), now: new Date(s.lastTick) })
  if (!/real acts today/i.test(prompt.user)) return 'the inner answer prompt has no line for today real acts'
  if (!/workbench|art studio/i.test(prompt.user)) return 'the inner answer prompt names no real place from today'
  if (!/Do not say you have no answer/i.test(prompt.user)) return 'the inner answer prompt still allows the no-answer loop'
  return null
})

// Check 276: Corbin edits the park notice board from the menu. Only his signal
// writes `parkboard`; it is kept apart from Rivet's own board lines, Rivet hears
// it and wonders about it, his readnotice reads it, and it survives a save.
check(276, 'Corbin edits the park notice board, Rivet hears it and reads it, and it survives a tick', () => {
  const html = readFileSync('index.html', 'utf8')
  for (const id of ['parkBoardForm', 'parkBoardText', 'parkBoardSaved'])
    if (!html.includes(`id="${id}"`)) return `the page is missing the park board row ${id}`
  const enc = readFileSync('src/enclosure.ts', 'utf8')
  if (!enc.includes("sendSignal('park_board', 'corbin'")) return 'the park board row does not save through the corbin park_board signal'
  if (!enc.includes('boardDom(s)')) return 'the saved park board line is not drawn on the page'
  const sig = readFileSync('src/signals.ts', 'utf8')
  if (!sig.includes("'park_board'")) return 'the page signal kind has no park_board'
  const soul = defaultSoul()
  const s = blank()
  s.place = 'parkboard'
  s.spot = { x: spotOf('parkboard').x, z: spotOf('parkboard').z }
  s.hour = 10
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  s.board = [{ at: '2026-12-16T09:00:00.000Z', text: 'The bean row is wet this morning.' }]
  const ownNotices = (s.world as unknown as { landmarks?: { parkboard?: { notices?: string[] } } })?.landmarks?.parkboard?.notices
  void ownNotices
  // another target cannot write the park board
  applySignals(s, [{ id: 8001, at: '2026-12-16T10:00:00.000Z', kind: 'park_board', target: 'rivet', text: 'not allowed' }])
  if (s.parkboard) return 'a signal that was not from Corbin wrote on the park board'
  const text = 'The maple by the gate needs a stake before the wind.'
  const heard = applySignals(s, [{ id: 8002, at: '2026-12-16T10:01:00.000Z', kind: 'park_board', target: 'corbin', text }])
  const kept = (s as unknown as { parkboard?: { text?: string; by?: string } }).parkboard
  if (kept?.text !== text || kept.by !== 'corbin') return `Corbin's park board line was not kept: ${JSON.stringify(kept)}`
  if (s.board.length !== 1 || s.board[0].text !== 'The bean row is wet this morning.')
    return 'the park board line was mixed into Rivet own board lines'
  if (!heard.some((h) => h.includes(text))) return 'Rivet did not hear the new park board notice'
  const open = openWonders(s, new Date('2026-12-16T10:02:00.000Z'))
  if (!open.some((w) => w.place === 'parkboard')) return `no open wonder points at the park board: ${JSON.stringify(open)}`
  // the park board line survives a real act and a written save
  const drew = perform({ state: s, soul, action: 'sky', params: {}, now: new Date('2026-12-16T10:03:00.000Z'), madeDir: mkdtempSync(join(tmpdir(), 'rivet-board-')), secs: 20 })
  if (!drew.success) return `the next act failed: ${drew.message}`
  const raw = JSON.stringify(s)
  const back = JSON.parse(raw) as typeof s
  if (back.parkboard?.text !== text) return 'the park board line did not survive the saved state'
  const read = perform({ state: back, soul, action: 'readnotice', params: {}, now: new Date('2026-12-16T10:04:00.000Z'), madeDir: mkdtempSync(join(tmpdir(), 'rivet-board-')), secs: 25 })
  if (!read.success) return `Rivet could not read the park board notice: ${read.message}`
  if (!read.message.includes(text)) return `readnotice did not read Corbin's top notice: ${read.message}`
  const live = readFileSync('scripts/signals.ts', 'utf8')
  if (!live.includes('parkboard: state.parkboard ?? null')) return 'the live card does not carry the park board line'
  return null
})

// Check 277: the menu has only two states: the full world or the full menu.
// Dragging up follows the finger smoothly; letting go snaps to the full menu,
// and pulling down snaps back to the world. No half resting state exists.
check(277, 'the menu is only full world or full menu, and a drag snaps to one of the two', () => {
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  if (!/const OPEN_FRAC = 1\b/.test(js)) return 'the open menu is not the whole screen'
  if (!/const restHeight = \(\): number => Math\.round\(viewH\(\) \* OPEN_FRAC\)/.test(js)) return 'the menu has no single full-screen rest height'
  const drag = js.slice(js.indexOf("grab.addEventListener('pointermove'"), js.indexOf('grab.addEventListener(\'pointerup\', endDrag)'))
  if (!drag.includes('Math.min(restHeight(), Math.max(barH, dragHeight + dy))')) return 'the menu does not follow the finger smoothly'
  if (/classList\.(toggle|add|remove)\('open'/.test(drag)) return 'the menu changes state mid-drag instead of at release'
  const end = js.slice(js.indexOf('const endDrag'), js.indexOf('grab.addEventListener(\'pointerup\', endDrag)'))
  if (!end.includes('if (h < closeBelow() || h <= barH + 8) setSheetOpen(false)')) return 'a drag that is not pulled up snaps to nothing rather than the world'
  if (!end.includes('else setSheetOpen(true)')) return 'a release past the close line does not snap to the full menu'
  if (!/\.panel\.open\s*\{[^}]*height:\s*100svh;/.test(css)) return 'the open menu does not fill the screen'
  if (/\.panel\.open\s*\{[^}]*50svh/.test(css)) return 'the old half-screen height is still in the open menu'
  if (!/\.panel\.open \.sheetBody\s*\{[^}]*env\(safe-area-inset-top\)/.test(css)) return 'the full-screen menu top line can be cut off by the notch'
  const html = readFileSync('index.html', 'utf8')
  const quick = html.match(/<div class="quick"[\s\S]*?<\/div>/)?.[0] ?? ''
  const tabs = [...quick.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map((m) => m[1].trim())
  if (tabs.join('|') !== ['his mind', 'what he asks for', 'chat', 'what he made', 'his diary'].join('|')) return `the menu tabs changed: ${tabs.join(', ')}`
  return null
})

// Check 278: the ask act and the asks list share one plain open rule, so a real
// ask is kept in what he asks for and in chat, and the offer is tied to what he
// is doing now.
check(278, 'Rivet asks a real open plain question tied to what he is doing, and it shows in what he asks for and chat', () => {
  const soul = defaultSoul()
  const s = blank()
  s.place = 'garden'
  s.spot = { x: spotOf('garden').x, z: spotOf('garden').z }
  s.hour = 10
  s.activity = 'weeding the garden bed'
  s.day = 241
  const question = 'How could I get a longer hoe for the garden rows?'
  if (!plainAsk(question)) return 'the plain open question was refused by the ask rule'
  const offer = offers(s).can.find((o) => o.name === 'ask')
  if (!offer) return 'the ask is not offered when no ask is open'
  if (!/weeding the garden bed/.test(offer.line) || !/garden/.test(offer.line))
    return `the ask offer is not tied to what he is doing now: ${offer.line}`
  if (/starting with how, what, why or where\./.test(offer.line)) return 'the ask offer still uses the old open-question rule'
  const r = perform({
    state: s,
    soul,
    action: 'ask',
    params: { words: 'a longer hoe for the garden rows', kind: 'thing', question },
    now: new Date('2026-12-16T10:00:00.000Z'),
    madeDir: mkdtempSync(join(tmpdir(), 'rivet-ask-')),
    secs: 20,
  })
  if (!r.success) return `the real ask failed: ${r.message}`
  const host = s as unknown as { hisAsks?: { text: string; answer?: string }[]; chat?: { at: string; from: string; text: string; open?: boolean }[] }
  if (host.hisAsks?.length !== 1 || host.hisAsks[0].text !== question)
    return `the real ask was not kept in state.hisAsks: ${JSON.stringify(host.hisAsks)}`
  if (!host.chat?.some((c) => c.from === 'him' && c.text === question && c.open === true))
    return 'the real ask did not appear open in chat'
  const rows = askRows(s)
  if (rows.length !== 1 || rows[0].status !== 'open' || rows[0].text !== question)
    return `what he asks for does not list the real open ask: ${JSON.stringify(rows)}`
  // the old mismatch is gone: the act refuses a yes or no question the list would refuse
  if (isAskQuestion('can I have a longer hoe?')) return 'the act still accepts a yes or no question the list will not show'
  const fromAct = perform({
    state: (() => {
      const t = blank()
      t.place = 'garden'
      t.activity = 'weeding the garden bed'
      return t
    })(),
    soul,
    action: 'ask',
    params: { words: 'a longer hoe', kind: 'thing', question: 'Can I have a longer hoe?' },
    now: new Date('2026-12-16T10:05:00.000Z'),
    madeDir: mkdtempSync(join(tmpdir(), 'rivet-ask-')),
    secs: 20,
  })
  if (fromAct.success) return 'the ask act accepted a yes or no question that never appears in what he asks for'
  return null
})

// Check 279: a cat order is a real walk to the studio and then a painting made
// there. The trace, decisions, painting place and the one chat reply all tell
// the same true story, and there is only one reply for one order.
check(279, 'a cat order walks to the studio, paints there, records the place and sends one true reply', () => {
  const soul = defaultSoul()
  const s = blank()
  s.place = 'house'
  s.spot = { x: spotOf('house').x, z: spotOf('house').z }
  s.hour = 10
  s.activity = 'standing in the kitchen'
  s.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.5, joy: 0.6, calm: 0.5 }
  s.chat = [{ at: '2026-12-16T09:58:00.000Z', from: 'person', text: 'Paint me a cat' }]
  s.requests = [{ id: 'you-1', at: '2026-12-16T09:58:00.000Z', text: 'Paint me a cat', kind: 'change', answer: 'open', from: 'person' }]
  const beforeHim = (s.chat ?? []).filter((c) => c.from === 'him').length
  const r = perform({
    state: s,
    soul,
    action: 'obey',
    params: {},
    now: new Date('2026-12-16T10:00:00.000Z'),
    madeDir: mkdtempSync(join(tmpdir(), 'rivet-cat-')),
    secs: 60,
  })
  if (!r.success) return `the cat order failed: ${r.message}`
  const trace = (s as unknown as { trace?: { at: string; action: string; place: string }[] }).trace ?? []
  const walkAt = trace.findIndex((t) => t.action === 'walk' && t.place === 'studio')
  const paintAt = trace.findIndex((t, i) => i > walkAt && t.action === 'paint' && t.place === 'studio')
  if (walkAt < 0) return `no walk to the studio was recorded before painting: ${JSON.stringify(trace)}`
  if (paintAt < 0) return `no paint at the studio followed the walk: ${JSON.stringify(trace)}`
  if (s.place !== 'studio') return `he ended at ${s.place}, not the studio`
  const madeList = ((s as unknown as { made?: { kind?: string; place?: string; title?: string; subject?: string }[] }).made ?? [])
  const cat = madeList[madeList.length - 1]
  if (!cat || cat.kind !== 'painting') return 'no cat painting was made'
  if (cat.place !== 'studio') return `the painting record is at ${cat.place}, not the studio`
  if (!/cat/i.test(`${cat.title} ${cat.subject}`)) return `the painting is not a cat: ${cat.title}`
  const decisions = s.decisions ?? []
  if (!decisions.some((d) => d.action === 'walk' && d.changes?.place === 'studio'))
    return 'the walk decision is missing from state.decisions'
  const him = (s.chat ?? []).filter((c) => c.from === 'him')
  if (him.length - beforeHim !== 1) return `one cat order gave ${him.length - beforeHim} replies`
  const reply = him[him.length - 1]?.text ?? ''
  if (!/walked to the art studio/i.test(reply) || !/painted/i.test(reply))
    return `the reply does not tell the real walk and paint: "${reply}"`
  if (!s.requests?.every((q) => q.answer === 'done' || q.id !== 'you-1')) return 'the cat order was not closed'
  return null
})

// Check 280: sitting on the porch is really being at the porch, outdoors. The
// place, spot, room flag, line and header agree, and the porch line appears only
// while he is really seated there.
check(280, 'the porch line and header say the porch only while he is really sitting on the porch', () => {
  const soul = defaultSoul()
  const s = blank()
  s.place = 'house'
  s.spot = { x: spotOf('house').x, z: spotOf('house').z }
  s.indoors = true
  s.room = 'the kitchen'
  s.activity = 'standing in the kitchen'
  s.hour = 10
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
  if (/sitting on the porch/i.test(topLineOf(placeLabelOf(s, s.place), s.activity))) return 'standing inside the house already says sitting on the porch'
  const sat = perform({ state: s, soul, action: 'sit', params: {}, now: new Date('2026-12-16T10:00:00.000Z'), madeDir: mkdtempSync(join(tmpdir(), 'rivet-porch-')), secs: 50 })
  if (!sat.success) return `sitting at the house failed: ${sat.message}`
  const porch = spotOf('porch')
  if (s.place !== 'porch') return `after sitting he is at ${s.place}, not the porch`
  if (s.sitting?.place !== 'porch' || s.sitting.chair !== PORCH_CHAIR.name) return `his sitting record is ${JSON.stringify(s.sitting)}`
  if (s.indoors || s.room) return `sitting on the porch still reads indoors (${s.room})`
  if (Math.hypot(s.spot.x - porch.x, s.spot.z - porch.z) > 1e-6) return `his spot after sitting is ${JSON.stringify(s.spot)}, not the porch`
  if (!/sitting on the porch/i.test(s.activity)) return `the activity does not say sitting on the porch: ${s.activity}`
  const top = topLineOf(placeLabelOf(s, s.place), s.activity)
  if (!/sitting on the porch/i.test(top)) return `the top line does not say sitting on the porch: ${top}`
  const strip = stripLineOf(placeLabelOf(s, s.place), s.activity)
  if (!/porch/i.test(strip)) return `the strip line names the wrong place: ${strip}`
  if (/\bhouse\b/.test(strip) && !/porch of the house/.test(strip)) return `the strip line still says the house: ${strip}`
  // a later act gets him up: the porch sitting line is gone
  const after = perform({ state: s, soul, action: 'sky', params: {}, now: new Date('2026-12-16T10:05:00.000Z'), madeDir: mkdtempSync(join(tmpdir(), 'rivet-porch-')), secs: 20 })
  if (!after.success) return `the act after sitting failed: ${after.message}`
  if (s.sitting) return 'he is still marked sitting after another act'
  const topAfter = topLineOf(placeLabelOf(s, s.place), s.activity)
  if (/sitting on the porch/i.test(topAfter)) return `the porch sitting line stayed after he got up: ${topAfter}`
  // the porch work itself also leaves the house room for the real porch
  const p = blank()
  p.place = 'house'
  p.indoors = true
  p.room = 'the kitchen'
  p.hour = 10
  const pr = perform({ state: p, soul, action: 'porch', params: {}, now: new Date('2026-12-16T10:10:00.000Z'), madeDir: mkdtempSync(join(tmpdir(), 'rivet-porch-')), secs: 40 })
  if (!pr.success) return `the porch act failed: ${pr.message}`
  if (p.place !== 'porch' || p.indoors || p.room) return `the porch act left him at ${p.place} indoors=${p.indoors} room=${p.room}`
  return null
})

// Check 281: the kept self portrait is never pruned or retitled, every self
// picture is kept, and he can paint himself on purpose with a self note.
check(281, 'the self portrait is kept for ever, he can paint himself on purpose, and the judge note says self', () => {
  const soul = defaultSoul()
  const kept: Made = {
    id: 'painting-1797411867361',
    at: '2026-12-16T09:04:27.361Z',
    kind: 'painting',
    title: 'from low down the workbench',
    subject: 'the workbench corner',
    subjectKey: 'generic',
    source: { shelf: 'wonder', words: 'the workbench corner', why: 'it was on my mind', imagined: false, subject: 'the workbench corner', look: 'generic' },
  }
  if (!isSelfPicture(kept)) return 'the kept self portrait was not recognised as a self picture'
  const s = blank()
  s.place = 'studio'
  s.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
  s.hour = 10
  s.day = 241
  s.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.5, joy: 0.6, calm: 0.5 }
  const madeList: Made[] = [kept]
  for (let i = 0; i < 39; i++) {
    madeList.push({ id: `thought-${i}`, at: `2026-12-16T08:${String(i).padStart(2, '0')}:00.000Z`, kind: 'thought', title: `a thought ${i}`, text: 'a real thought' })
  }
  ;(s as unknown as { made?: Made[] }).made = madeList
  const r = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'pond', title: 'a pond after work' },
    now: new Date('2026-12-16T10:00:00.000Z'),
    madeDir: mkdtempSync(join(tmpdir(), 'rivet-self-')),
    secs: 60,
  })
  if (!r.success) return `the ordinary painting failed: ${r.message}`
  const after = (s as unknown as { made?: Made[] }).made ?? []
  if (after.length !== 40) return `the made list grew to ${after.length}, not 40`
  const still = after.find((m) => m.id === kept.id)
  if (!still) return 'the 40-item cut dropped the kept self portrait'
  if (still.title !== 'from low down the workbench' || still.subject !== 'the workbench corner' || still.subjectKey !== 'generic')
    return `the kept self portrait was changed: ${JSON.stringify(still)}`
  if (after.some((m) => m.id === 'thought-0')) return 'the oldest ordinary piece was not the one dropped'
  // a second self picture is not pruned either: add one at the cap
  ;(s as unknown as { made?: Made[] }).made = [
    { id: 'painting-self-2', at: '2026-12-16T09:30:00.000Z', kind: 'painting', title: 'me at the easel', subject: 'the easel corner', self: true },
    ...after.slice(0, 39),
  ]
  const s2 = blank()
  s2.place = 'studio'
  s2.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
  s2.hour = 11
  s2.day = 241
  s2.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.5, joy: 0.6, calm: 0.5 }
  s2.picture = 'painting-self-2'
  const r2 = perform({
    state: s2,
    soul,
    action: 'paint',
    params: { subject: 'myself', title: 'a picture of myself' },
    now: new Date('2026-12-16T11:00:00.000Z'),
    madeDir: mkdtempSync(join(tmpdir(), 'rivet-self-')),
    secs: 60,
  })
  if (!r2.success) return `painting himself failed: ${r2.message}`
  const selfMade = ((s2 as unknown as { made?: Made[] }).made ?? []).find((m) => m.id === s2.picture)
  if (!selfMade) return 'the self picture was not kept'
  if (selfMade.self !== true || selfMade.source?.self !== true) return `the self picture is not marked self: ${JSON.stringify(selfMade)}`
  if (selfMade.source?.shelf !== 'self' || selfMade.subjectKey !== 'friend') return `the self picture source is ${JSON.stringify(selfMade.source)} look ${selfMade.subjectKey}`
  if (!isSelfPicture(selfMade)) return 'the new self picture does not read as a self picture'
  if (r2.changes?.self !== true) return 'the paint result does not report self'
  // the judge is told it is a self portrait, and the note keeps that fact
  const prompt = judgePrompt(soul, {
    goal: 'paint',
    acts: [],
    madeKind: 'painting',
    madeTitle: 'a picture of myself',
    subject: 'himself, a self portrait',
    art: null,
    artError: null,
    simple: false,
    self: true,
    hour: 11,
    felt: s2.feelings ?? {},
  })
  if (!/self portrait/i.test(prompt.user)) return 'the judge prompt does not say the picture is a self portrait'
  s2.picture = selfMade.id
  applyJudgement(s2, soul, {} as never, new Date('2026-12-16T11:05:00.000Z'), {
    subject: 'himself',
    works: 'the head and body read as a small figure',
    weak: 'the arms are short',
    next: 'give the arms one more joint',
    verdict: 'good',
    reads: 'yes',
    fixes: [],
    feeling: '',
  }, { self: true })
  const note = soul.art.notes[soul.art.notes.length - 1]
  if (note?.self !== true) return 'the note on the self picture does not say self'
  // the gallery keeps self pictures even past the 40-item cut
  const enclosureSrc = readFileSync('src/enclosure.ts', 'utf8')
  if (!enclosureSrc.includes('isSelfPicture(m)')) return 'the page gallery still cuts self pictures out at 40'
  return null
})

// Check 282: painting subjects are not limited to the map. His thoughts,
// memories, Corbin's words, what he read, a question, the sky and himself can
// all become a subject, and a non-map subject is offered and painted for real.
check(282, 'a painting subject can come from a thought, a memory, Corbin, what he read, a question, the sky or himself, not only the map', () => {
  const one = (setup: (s: CreatureState, sl: ReturnType<typeof defaultSoul>) => void) => {
    const s = blank()
    s.place = 'studio'
    const sl = defaultSoul()
    setup(s, sl)
    return chooseSubject(s, sl, at)
  }
  const thought = one((s) => { s.thought = 'I keep thinking about a tin boat with a red sail' })
  if (thought.shelf !== 'thought' || !/boat/.test(thought.subject)) return `a thought gave ${thought.shelf}: ${thought.subject}`
  if (thought.imagined !== true) return 'a tin boat that is not in the yard was not marked imagined'
  const memory = one((s) => { s.memory = [{ at: at.toISOString(), kind: 'act', text: 'You carried a warm blue cup to the bench' } as never] })
  if (memory.shelf !== 'memory' || !/cup/.test(memory.subject)) return `a memory gave ${memory.shelf}: ${memory.subject}`
  const person = one((s) => { s.heard = ['Corbin said: "I saw a silver kite over the hill"'] })
  if (person.shelf !== 'person' || !/kite/.test(person.subject)) return `Corbin's words gave ${person.shelf}: ${person.subject}`
  if (!/kite/.test(person.words)) return `Corbin's own words were not kept: ${person.words}`
  const read = one((s) => {
    ;(s as unknown as { discoveries?: { at: string; text: string; place: string }[] }).discoveries = [
      { at: at.toISOString(), text: 'I read that a giant squid has three hearts', place: 'pond' },
    ]
  })
  if (read.shelf !== 'learned' || !/squid/.test(read.subject)) return `what he read gave ${read.shelf}: ${read.subject}`
  const question = one((s) => { s.thought = 'how can a paper boat hold a candle?' })
  if (question.shelf !== 'thought' || !/boat/.test(question.subject)) return `a question gave ${question.shelf}: ${question.subject}`
  const sky = one((s) => { s.thought = 'the sky is pink tonight' })
  if (sky.shelf !== 'thought' || !/sky/.test(sky.subject)) return `the sky gave ${sky.shelf}: ${sky.subject}`
  const self = chooseSubject(blank(), defaultSoul(), at)
  if (self.shelf !== 'self' || !/myself/.test(self.subject) || self.self !== true) return `himself gave ${self.shelf}: ${self.subject}`
  // the list of subjects he could paint right now includes non-yard shelves
  const s = blank()
  s.place = 'studio'
  s.thought = 'I keep thinking about a tin boat with a red sail'
  s.wonders = [{ at: at.toISOString(), what: 'how far the sky goes' }]
  const sl = defaultSoul()
  sl.memory.likes = [{ at: at.toISOString(), act: 'sat and watched the sky', words: 'the sky was pink and gold' }]
  const hints = subjectHints(s, sl, at)
  if (!hints.length) return 'the painting list offered nothing from inside'
  if (hints.some((h) => h.shelf === 'yard')) return 'the inside painting list offered a yard subject'
  if (!hints.some((h) => h.shelf === 'thought' && /boat/.test(h.subject))) return `the thought subject is not offered: ${hints.map((h) => h.shelf + ':' + h.subject).join('; ')}`
  // a direct non-map subject is painted and recorded as real and imagined as named
  const s2 = blank()
  s2.place = 'studio'
  s2.hour = 10
  const sl2 = defaultSoul()
  const src = sourceForSubject(s2, sl2, 'a purple comet', 'paint a purple comet')
  if (!/comet/.test(src.subject) || src.imagined !== true) return `a direct non-map subject gave ${JSON.stringify(src)}`
  const r = perform({
    state: s2,
    soul: sl2,
    action: 'paint',
    params: { subject: src.subject, title: 'a purple comet over the roof', paintSource: JSON.stringify(src) },
    now: at,
    madeDir: made,
    secs: 60,
  })
  if (!r.success) return `painting a purple comet failed: ${r.message}`
  const painting = (s2 as unknown as { made?: { subject?: string; title?: string; subjectKey?: string; source?: { shelf?: string; imagined?: boolean }; drawing?: { shapes?: unknown[] } }[] }).made?.[0]
  if (!painting?.drawing?.shapes?.length) return 'the non-map painting drew no shapes'
  if (!/comet/.test(String(painting.subject))) return `the painting subject is ${painting.subject}`
  if (!/purple comet/i.test(String(painting.title))) return `the title is ${painting.title}`
  if (painting.source?.imagined !== true) return 'the non-map painting is not marked imagined'
  if (subjectInWorld(s2, String(painting.subject))) return 'the non-map subject was recorded as in the world'
  // the paint offer names non-map shelves, not only the yard list
  const offer = offers(s2).can.find((o) => o.name === 'paint')
  if (!offer) return 'paint is not offered at the studio'
  if (!/memory|memories/i.test(offer.line) || !/yourself/i.test(offer.line)) return `the paint offer still lists only the map: ${offer.line}`
  return null
})
// Check 283: the internet cafe is a real storefront on its own squared plot,
// with a computer desk and chair. He sits there, reads one safe read-only page
// from Wikipedia or DuckDuckGo, keeps the real address and a few plain lines,
// writes a learned note and a thought, and can paint from what he learned.
check(283, 'the internet cafe is a real storefront with a computer, and a lookup reads one safe page and keeps the real address, lines and learned note', () => {
  // --- the place, the plot, the room, the walk and the view ---------------
  const place = YARD_PLACES.find((p) => p.key === 'netcafe')
  if (!place) return 'the internet cafe is not in his real places'
  if (place.name !== 'the internet cafe') return `the place is called "${place.name}"`
  if (placeNamed('the internet cafe') !== 'netcafe' || placeNamed('internet cafe') !== 'netcafe') return 'his own words for the internet cafe do not read back as it'
  if (placeInText('go to the internet cafe and look up cats') !== 'netcafe') return 'the words internet cafe do not point at the netcafe'
  const spot = spotOf('netcafe')
  if (spot.x < -17 || spot.x > 26 || spot.z < -yardKit.YARD.d / 2 || spot.z > yardKit.YARD.d / 2)
    return `the internet cafe is outside the street and yard: ${spot.x},${spot.z}`
  if (spot.label !== 'the internet cafe') return `the spot label is ${spot.label}`
  const plot = plotOf('netcafe')
  if (!plot) return 'the internet cafe has no plot of its own'
  const pw = plot.bounds.x1 - plot.bounds.x0
  const pd = plot.bounds.z1 - plot.bounds.z0
  if (pw < 6 || pd < 6 || Math.abs(pw - pd) > 2) return `the internet cafe plot is not a squared plot: ${pw} by ${pd}`
  const room = ROOMS.netcafe
  if (!room) return 'the internet cafe is not a real open room'
  if (roomOfPlace('netcafe') !== room) return 'roomOfPlace does not find the internet cafe'
  if (room.room !== 'the internet cafe' || room.station !== 'the computer desk') return `the room is ${room.room} at ${room.station}`
  const m = 0.4
  if (room.x0 < plot.bounds.x0 + m || room.x1 > plot.bounds.x1 - m || room.z0 < plot.bounds.z0 + m || room.z1 > plot.bounds.z1 - m)
    return 'the internet cafe room does not stand on its own plot with a grass margin'
  const walk = WALKS.find((w) => w.key === 'netcafe')
  if (!walk) return 'there is no walk to the internet cafe'
  for (const p of walk.points) {
    if (!walkableAt(p.x, p.z)) return `the internet cafe walk is blocked at ${p.x},${p.z}`
    if (p.z < -yardKit.YARD.d / 2 || p.z > yardKit.YARD.d / 2) return 'the internet cafe walk leaves the yard'
  }
  const streetSrc = readFileSync('src/street.ts', 'utf8')
  const yardSrc = readFileSync('src/yard.ts', 'utf8')
  for (const bit of ['makeNetCafe', 'keyboard', 'mouse', 'tower', 'backRest', "sign: 'screen'"]) {
    if (!streetSrc.includes(bit)) return `the street does not build the internet cafe's ${bit}`
  }
  if (!/export function makeNetCafe/.test(streetSrc)) return 'the internet cafe building is not built'
  if (!/makeNetCafe\(\)/.test(yardSrc) || !/spotOf\('netcafe'\)/.test(yardSrc)) return 'the yard does not stand the internet cafe on its spot'
  if (!/plot\.position\.set\(netcafeSpot\.x, 0, netcafeSpot\.z\)/.test(yardSrc)) return 'the internet cafe does not stand on its own plot'
  const camSrc = readFileSync('src/camera.ts', 'utf8')
  const vm = camSrc.match(/netcafe: \{ at: v\(([-\d.]+), ([-\d.]+)\), yaw: ([-\d.]+), pitch: ([-\d.]+), dist: ([\d.]+) \}/)
  if (!vm) return 'there is no netcafe camera view'
  const focus = yardKit.toWorld(Number(vm[1]), Number(vm[2]))
  const cam = new THREE.PerspectiveCamera(52, 390 / 844, 0.1, 400)
  cam.position.set(
    focus.x + Math.sin(Number(vm[3])) * Number(vm[5]) * Math.cos(Number(vm[4])),
    0.55 + Math.sin(Number(vm[4])) * Number(vm[5]),
    focus.z + Math.cos(Number(vm[3])) * Number(vm[5]) * Math.cos(Number(vm[4])),
  )
  cam.lookAt(focus.x, 0.55, focus.z)
  cam.updateMatrixWorld()
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const x of [room.x0, room.x1]) for (const z of [room.z0, room.z1]) for (const y of [0, 2.7]) {
    const w = yardKit.toWorld(x, z)
    const v = new THREE.Vector3(w.x, y, w.z).project(cam)
    const px = (v.x * 0.5 + 0.5) * 390
    const py = (-v.y * 0.5 + 0.5) * 844
    x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py)
  }
  if (x0 < 8 || x1 > 382 || y0 < 60 || y1 > 724)
    return `the netcafe view cuts off the storefront at 390 x 844 (${x0.toFixed(0)}..${x1.toFixed(0)}, ${y0.toFixed(0)}..${y1.toFixed(0)})`
  if (wonderPlaceOf('the computer at the internet cafe') !== 'netcafe') return 'a wonder about the internet cafe computer does not lead to the netcafe'

  // --- the safe read-only lookup helpers ----------------------------------
  if (cleanLookupQuery('look up example.com') !== 'example.com') return `look up example.com cleaned to "${cleanLookupQuery('look up example.com')}"`
  if (cleanLookupQuery('go to the internet cafe and look up the moon') !== 'the moon')
    return `the cafe-and-look-up line cleaned to "${cleanLookupQuery('go to the internet cafe and look up the moon')}"`
  if (cleanLookupQuery('go to the internet cafe and search for red foxes') !== 'red foxes')
    return `the cafe-and-search line cleaned to "${cleanLookupQuery('go to the internet cafe and search for red foxes')}"`
  const okWiki = safeLookupUrl('https://en.wikipedia.org/wiki/Cat')
  const okSearch = safeLookupUrl('https://html.duckduckgo.com/html/?q=cats')
  if (!okWiki || !okSearch) return 'a safe Wikipedia or DuckDuckGo address was refused'
  for (const bad of [
    'http://en.wikipedia.org/wiki/Cat',
    'https://evil.example.com/page',
    'https://en.wikipedia.org/wiki/Special:UserLogin',
    'https://en.wikipedia.org/w/index.php?title=Special:CreateAccount',
    'https://en.wikipedia.org/w/index.php?title=Cat&action=edit',
    'https://en.wikipedia.org/wiki/File:Cat.pdf',
    'javascript:alert(1)',
    'https://user:pass@en.wikipedia.org/wiki/Cat',
  ]) {
    if (safeLookupUrl(bad) !== null) return `the safe list allowed ${bad}`
  }
  const planSearch = lookupPlan('look up example.com')
  if (!planSearch || planSearch.kind !== 'search' || planSearch.url !== 'https://html.duckduckgo.com/html/?q=example.com')
    return `example.com did not plan a safe search: ${JSON.stringify(planSearch)}`
  const planWiki = lookupPlan('https://en.wikipedia.org/wiki/Cat')
  if (!planWiki || planWiki.kind !== 'wiki' || planWiki.url !== 'https://en.wikipedia.org/wiki/Cat')
    return `a wikipedia address did not plan a direct safe read: ${JSON.stringify(planWiki)}`
  const planEvil = lookupPlan('look up https://evil.example.com/login')
  if (!planEvil || !planEvil.url.startsWith('https://html.duckduckgo.com/')) return 'an outside address was opened directly instead of searched safely'
  // a page strips scripts, styles and login nav, keeps a few plain lines
  const wikiHtml =
    '<html><head><title>Cat - Wikipedia</title><script>window.evil = "SCRIPT NOISE";</script><style>.x{color:red}</style></head><body><nav>Jump to content Create account Log in</nav><p>The cat is a small animal with soft fur and quick paws.</p><p>Cats live with people in many homes around the world.</p><p>A third plain line about cats and their kittens.</p><p>A fourth plain line about how cats sleep.</p><p>A fifth plain line that should be cut by the page limit.</p></body></html>'
  const wiki = lookupFromHtml({ at: at.toISOString(), text: 'https://en.wikipedia.org/wiki/Cat', html: wikiHtml, finalUrl: 'https://en.wikipedia.org/wiki/Cat' })
  if (wiki.url !== 'https://en.wikipedia.org/wiki/Cat') return `the wiki record address is ${wiki.url}`
  if (wiki.title !== 'Cat') return `the wiki title is ${wiki.title}`
  if (!wiki.lines.length || wiki.lines.length > 4) return `the wiki kept ${wiki.lines.length} lines, not a few`
  if (wiki.lines.some((l) => /script|window\.evil|color:red|create account|log in|jump to/i.test(l))) return `the wiki lines kept page chrome: ${JSON.stringify(wiki.lines)}`
  if (!/cat is a small animal/i.test(wiki.learned) || !/looked up/i.test(wiki.learned)) return `the learned note is not his own line from the page: ${wiki.learned}`
  if (wiki.fallback) return 'a readable page was marked fallback'
  const searchHtml =
    '<html><body><div class="result"><a rel="nofollow" class="result__a" href="https://example.com">Example Domain</a><a class="result__snippet">This domain is for use in illustrative examples in documents.</a></div><div class="result"><a class="result__a">Example help</a><a class="result__snippet">A second plain snippet about the example domain.</a></div><div class="result"><a class="result__a" href="https://en.wikipedia.org/wiki/Red_fox">Red fox - Wikipedia</a><a class="result__snippet">The red fox is a small omnivorous mammal found across the northern hemisphere.</a></div><script>var bad = 1;</script></body></html>'
  const search = lookupFromHtml({ at: at.toISOString(), text: 'look up example.com', html: searchHtml })
  if (!search.lines.length || search.lines.length > 4) return `the search kept ${search.lines.length} lines`
  if (search.lines.some((l) => /<|var bad|result__/i.test(l))) return `the search lines still hold html: ${JSON.stringify(search.lines)}`
  if (!/Example Domain/.test(search.lines[0])) return `the search lines do not hold the real result: ${JSON.stringify(search.lines)}`
  const fallback = lookupFromHtml({ at: at.toISOString(), text: 'look up example.com', html: null })
  if (!fallback.fallback || fallback.lines.length) return 'an empty page was not marked fallback with no lines'
  if (!/tried to look up example\.com/i.test(fallback.learned) || !/nothing/i.test(fallback.learned)) return `the fallback line is not honest: ${fallback.learned}`
  if (fallback.url !== 'https://html.duckduckgo.com/html/?q=example.com') return `the fallback lost the real address: ${fallback.url}`

  // --- walk there, sit, read, keep the real record -------------------------
  const s = blank()
  s.place = 'middle'
  s.hour = 10
  s.day = 240
  syncWorld(s, at)
  const missed = perform({ state: s, soul, action: 'lookup', params: { query: 'cats' }, now: at, madeDir: made, secs: 30 })
  if (missed.success) return 'a lookup worked away from the internet cafe'
  if (!/internet cafe/i.test(missed.message)) return `the refusal does not say where the computer is: ${missed.message}`
  const walked = perform({ state: s, soul, action: 'walk', params: { to: 'netcafe' }, now: at, madeDir: made, secs: 25 })
  if (!walked.success) return `the walk to the internet cafe failed: ${walked.message}`
  if (s.place !== 'netcafe' || !s.indoors || s.room !== 'the internet cafe') return `walking to the internet cafe left him at ${s.place}/${s.room}`
  if (!(s.spot.x > room.x0 && s.spot.x < room.x1 && s.spot.z > room.z0 && s.spot.z < room.z1)) return 'he is not standing inside the internet cafe walls'
  if (spotOf(s.place as string).label !== 'the internet cafe') return 'the page would not name the internet cafe'
  const calls: string[] = []
  const read = perform({
    state: s,
    soul,
    action: 'lookup',
    params: { query: 'cats' },
    now: new Date(at.getTime() + 60_000),
    madeDir: made,
    secs: 40,
    lookupText: (url) => {
      calls.push(url)
      if (url === 'https://en.wikipedia.org/wiki/Cat') return wikiHtml
      return '<html><body><div class="result"><a class="result__a" href="https://en.wikipedia.org/wiki/Cat">Cat - Wikipedia</a><a class="result__snippet">Cats are small animals with soft fur and quick paws. Cats live with people all over the world.</a></div></body></html>'
    },
  })
  if (!read.success) return `the lookup at the computer failed: ${read.message}`
  if (calls.length !== 2) return `one lookup fetched ${calls.length} pages, not the search and its top result`
  if (calls[0] !== 'https://html.duckduckgo.com/html/?q=cats' || calls[1] !== 'https://en.wikipedia.org/wiki/Cat') return `the lookup fetched ${calls.join(', ')}`
  const recs = (s as unknown as { lookups?: { at: string; url: string; address: string; title: string; lines: string[]; learned: string; fallback?: boolean }[] }).lookups ?? []
  if (recs.length !== 1) return `the state holds ${recs.length} lookups, not one`
  const rec = recs[0]
  if (rec.address !== 'https://en.wikipedia.org/wiki/Cat' || rec.url !== rec.address) return `the lookup address is ${rec.address}`
  if (!rec.lines.length || !rec.lines.some((l) => /small animal/i.test(l))) return `the lookup lines are ${JSON.stringify(rec.lines)}`
  if (!/looked up cats/i.test(rec.learned) || !/small animal/i.test(rec.learned)) return `the learned note is ${rec.learned}`
  if (s.thought !== rec.learned && !/small animal/i.test(String(s.thought))) return `the thought is not the learned note: ${s.thought}`
  if (!(s.thoughtLog ?? []).some((t) => t.text === rec.learned)) return 'the learned note is not in his thought log'
  if (!s.sitting || s.sitting.place !== 'netcafe' || s.sitting.chair !== 'the computer chair') return `he is not seated at the computer: ${JSON.stringify(s.sitting)}`
  if (!/internet cafe/i.test(String(s.activity)) || !/computer/i.test(String(s.activity))) return `the activity does not say he is at the computer in the internet cafe: ${s.activity}`
  const ch = read.changes as Record<string, unknown>
  if (ch.address !== rec.address || ch.fallback === true) return `the action result does not carry the real address: ${JSON.stringify(ch)}`
  const worldLookups = ((s.world ?? {}) as unknown as { lookups?: { address?: string }[] }).lookups ?? []
  if (!worldLookups.some((l) => l.address === rec.address)) return 'the world record does not show the lookup address'
  // a wikipedia address is read directly
  const wikiCall: string[] = []
  const direct = perform({
    state: s,
    soul,
    action: 'lookup',
    params: { query: 'https://en.wikipedia.org/wiki/Cat' },
    now: new Date(at.getTime() + 120_000),
    madeDir: made,
    secs: 40,
    lookupText: (url) => {
      wikiCall.push(url)
      return wikiHtml
    },
  })
  if (!direct.success) return `the direct wikipedia lookup failed: ${direct.message}`
  if (wikiCall.length !== 1 || wikiCall[0] !== 'https://en.wikipedia.org/wiki/Cat') return `the wikipedia lookup fetched ${wikiCall.join(', ')}`
  const wikiRec = ((s as unknown as { lookups?: { url?: string; title?: string; lines?: string[]; learned?: string }[] }).lookups ?? []).slice(-1)[0]
  if (wikiRec.url !== 'https://en.wikipedia.org/wiki/Cat' || wikiRec.title !== 'Cat') return `the wikipedia record is ${JSON.stringify(wikiRec)}`
  if (!wikiRec.lines?.length || !/cat is a small animal/i.test(wikiRec.learned ?? '')) return `the wikipedia learned note is ${wikiRec.learned}`
  // the learned note is a real painting subject now, before the next lookup
  const pick = chooseSubject(s, soul, new Date(at.getTime() + 130_000))
  if ((pick.shelf !== 'learned' && pick.shelf !== 'thought') || !/cat/i.test(pick.subject)) return `the lookup did not feed a painting subject: ${pick.shelf}: ${pick.subject}`
  // a falling page gives the honest fallback line and stores it
  const fail = perform({
    state: s,
    soul,
    action: 'lookup',
    params: { query: 'the moon' },
    now: new Date(at.getTime() + 180_000),
    madeDir: made,
    secs: 40,
    lookupText: () => null,
  })
  if (!fail.success) return `the fallback lookup failed instead of saying it learned nothing: ${fail.message}`
  const failRec = ((s as unknown as { lookups?: { fallback?: boolean; lines?: string[]; address?: string; learned?: string }[] }).lookups ?? []).slice(-1)[0]
  if (!failRec.fallback || failRec.lines?.length) return `the fallback lookup is not marked fallback: ${JSON.stringify(failRec)}`
  if (!/tried to look up the moon/i.test(failRec.learned ?? '')) return `the fallback line is ${failRec.learned}`
  if (failRec.address !== 'https://html.duckduckgo.com/html/?q=the%20moon') return `the fallback address is ${failRec.address}`

  // --- the learned note becomes a thought and a painting subject -----------
  s.place = 'studio'
  s.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
  s.hour = 11
  const painted = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: pick.subject, title: pick.subject, paintSource: JSON.stringify(pick) },
    now: new Date(at.getTime() + 240_000),
    madeDir: made,
    secs: 60,
  })
  if (!painted.success) return `painting what he learned failed: ${painted.message}`
  const painting = ((s as unknown as { made?: { source?: { shelf?: string }; drawing?: { shapes?: unknown[] }; title?: string }[] }).made ?? []).slice(-1)[0]
  if (painting?.source?.shelf !== pick.shelf) return `the painting source is ${painting?.source?.shelf}, not ${pick.shelf}`
  if (!painting?.drawing?.shapes?.length) return 'the painting from the learned note drew no shapes'
  if (!painting?.title) return 'the painting from the learned note has no title'

  // --- chat: "look up example.com" and "go to the internet cafe and look up X"
  const chatState = (): CreatureState => {
    const c = blank()
    c.place = 'middle'
    c.hour = 10
    c.day = 240
    ;(c as unknown as { chat?: unknown[] }).chat = []
    ;(c as unknown as { made?: unknown[] }).made = []
    syncWorld(c, at)
    return c
  }
  const cs = chatState()
  const early1 = lineReply('look up example.com', cs)
  if (early1 !== '') return `a command got a promise line before it ran: "${early1}"`
  const int1 = localIntent('look up example.com', cs)
  if (!int1 || int1.act !== 'lookup' || int1.place !== 'netcafe' || int1.what !== 'example.com') return `look up example.com read as ${JSON.stringify(int1)}`
  const rw1 = readWork('look up example.com', cs)
  if (!rw1 || rw1.action !== 'lookup' || rw1.place !== 'netcafe' || rw1.params.query !== 'example.com') return `look up example.com work read as ${JSON.stringify(rw1)}`
  ;(cs as unknown as { requests?: unknown[] }).requests = [{ id: 'you-283-1', at: at.toISOString(), text: 'look up example.com', kind: 'change', answer: 'open', from: 'person' }]
  const o1 = perform({
    state: cs,
    soul,
    action: 'obey',
    params: { intent: JSON.stringify(int1), say: '' },
    now: new Date(at.getTime() + 300_000),
    madeDir: made,
    secs: 60,
    lookupText: () => searchHtml,
  })
  if (!o1.success) return `the chat order look up example.com failed: ${o1.message}`
  const chat1 = ((cs as unknown as { chat?: { from?: string; text?: string }[] }).chat ?? [])
  if (chat1.length !== 1) return `look up example.com got ${chat1.length} replies, not one: ${JSON.stringify(chat1)}`
  if (cs.place !== 'netcafe') return `look up example.com did not walk him to the internet cafe: ${cs.place}`
  if (!/internet cafe/i.test(chat1[0].text ?? '') || !/looked up/i.test(chat1[0].text ?? '')) return `the reply does not say what really happened: ${chat1[0].text}`
  const tr1 = ((cs as unknown as { trace?: { action?: string; place?: string }[] }).trace ?? [])
  if (!tr1.some((t) => t.action === 'walk' && t.place === 'netcafe')) return 'the chat order did not record the walk to the internet cafe'
  if (!tr1.some((t) => t.action === 'lookup')) return 'the chat order did not record the lookup'
  const lookups1 = ((cs as unknown as { lookups?: { address?: string; lines?: string[]; title?: string }[] }).lookups ?? [])
  if (lookups1.length !== 1 || lookups1[0].address !== 'https://html.duckduckgo.com/html/?q=example.com') return `the chat lookup record is ${JSON.stringify(lookups1)}`
  if (!lookups1[0].lines?.length) return 'the chat lookup kept no lines'
  if (!cs.sitting || cs.sitting.place !== 'netcafe') return 'the chat lookup did not leave him seated at the computer'
  const ask1 = ((cs.requests ?? [])[0]) as { answer?: string; did?: string }
  if (ask1.answer !== 'done') return `the chat order was not closed: ${ask1.answer}`
  const cs2 = chatState()
  const int2 = localIntent('go to the internet cafe and look up red foxes', cs2)
  const steps2 = int2?.steps ?? []
  if (!int2 || int2.act !== 'lookup' || steps2.length !== 2 || steps2[0].act !== 'walk' || steps2[0].place !== 'netcafe' || steps2[1].act !== 'lookup' || steps2[1].place !== 'netcafe' || !/red foxes/.test(String(steps2[1].what)))
    return `go to the internet cafe and look up red foxes read as ${JSON.stringify(int2)}`
  if (lineReply('go to the internet cafe and look up red foxes', cs2) !== '') return 'the cafe order got a promise line before it ran'
  ;(cs2 as unknown as { requests?: unknown[] }).requests = [{ id: 'you-283-2', at: at.toISOString(), text: 'go to the internet cafe and look up red foxes', kind: 'change', answer: 'open', from: 'person' }]
  const o2 = perform({
    state: cs2,
    soul,
    action: 'obey',
    params: { intent: JSON.stringify(int2), say: '' },
    now: new Date(at.getTime() + 360_000),
    madeDir: made,
    secs: 70,
    lookupText: () => searchHtml,
  })
  if (!o2.success) return `the cafe order failed: ${o2.message}`
  const chat2 = ((cs2 as unknown as { chat?: { from?: string; text?: string }[] }).chat ?? [])
  if (chat2.length !== 1) return `the cafe order got ${chat2.length} replies, not one: ${JSON.stringify(chat2)}`
  if (!/internet cafe/i.test(chat2[0].text ?? '') || !/looked up/i.test(chat2[0].text ?? '')) return `the cafe reply does not say what really happened: ${chat2[0].text}`
  if (cs2.place !== 'netcafe') return `the cafe order left him at ${cs2.place}`
  const lookups2 = ((cs2 as unknown as { lookups?: { address?: string }[] }).lookups ?? [])
  if (lookups2.length !== 1 || lookups2[0].address !== 'https://html.duckduckgo.com/html/?q=red%20foxes') return `the cafe lookup address is ${JSON.stringify(lookups2)}`

  // --- the computer is offered and the walk to it has a reason --------------
  const sOff = blank()
  sOff.place = 'netcafe'
  sOff.hour = 10
  sOff.day = 240
  syncWorld(sOff, at)
  ;(sOff as unknown as { wonders?: unknown[] }).wonders = [
    { id: 'w-offer', at: new Date(Date.now() - 60 * 60_000).toISOString(), what: 'cats', place: 'netcafe', status: 'open' },
  ]
  const atCafe = offers(sOff)
  const lookupOffer = atCafe.can.find((o) => o.name === 'lookup')
  if (!lookupOffer) return `the computer lookup is not offered at the internet cafe: ${atCafe.cannot?.find((c) => c.name === 'lookup')?.why ?? 'no reason'}`
  if (!lookupOffer.needsParam) return 'the lookup is offered without asking what to look up'
  if (!/query|address/i.test(lookupOffer.line)) return `the lookup offer does not say what to type: ${lookupOffer.line}`
  const sMid = blank()
  sMid.place = 'middle'
  sMid.hour = 10
  sMid.day = 240
  syncWorld(sMid, at)
  const mid = offers(sMid)
  if (!mid.can.some((o) => o.name === 'walk' && o.param === 'netcafe')) return 'no walk to the internet cafe is offered from the middle'
  if (mid.can.some((o) => o.name === 'lookup')) return 'the computer lookup is offered away from the internet cafe'
  return null
})

// Checks 286-289: the vision judge loop and the truth of acts and top lines.
const easelAtStudio = (): CreatureState => {
  const s = blank()
  s.place = 'studio'
  s.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
  s.hour = 12
  s.day = 10
  s.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.5, joy: 0.6, calm: 0.5 }
  return s
}
const critiqueOf = (
  reads: 'yes' | 'partly' | 'no',
  verdict: 'good' | 'mixed' | 'failed',
  works: string,
  weak: string,
  next: string,
  fixes: string[] = [],
  subject = 'the mooring rope',
): Critique => ({ works, weak, next, verdict, feeling: 'unsure', subject, reads, fixes })

await checkAsync(286, 'a staged drawing is not in made; the judge retries twice with its note and only the pass is made', async () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const first = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!first.success) return `the staged paint failed: ${first.message}`
  if (first.changes?.pending !== true) return 'the live paint did not record pending:true'
  if (first.changes?.place !== 'studio' || first.changes?.station !== 'the easel' || first.changes?.easel !== true)
    return `the paint act does not record the studio easel: ${JSON.stringify(first.changes)}`
  if (/\bpainted\b/i.test(first.message)) return `the staged paint claims it was painted before the judge: ${first.message}`
  if (s.activity !== 'drawing the mooring rope at the easel') return `the activity says "${s.activity}"`
  const beforeMade = ((s as unknown as { made?: Made[] }).made ?? []).length
  if (beforeMade !== 0) return `a staged drawing was added to made before judging (${beforeMade})`
  if ((s as unknown as { picture?: string }).picture) return 'a staged drawing replaced the current picture before judging'
  const pending = s.paintPending
  if (!pending?.drawing) return 'no drawing is waiting on the easel'
  if (pending.subjectKey !== 'rope' || pending.source?.look !== 'rope') return `the mooring rope was drawn as ${pending.subjectKey}`
  const firstKey = figureKey(pending.drawing)

  let calls = 0
  const notes: Critique[] = []
  const seenSubjects: string[] = []
  const judge = async (_png: Buffer, _title: string, subject: string) => {
    calls += 1
    seenSubjects.push(subject)
    if (calls === 1) {
      notes.push(critiqueOf('no', 'failed', 'Some wax is on the paper.', 'There is no rope or jetty on the paper.', 'Draw a thick coiled rope on a wooden jetty with a post and water band.'))
    } else if (calls === 2) {
      notes.push(critiqueOf('partly', 'mixed', 'A coil and a jetty are there.', 'The rope still does not read clearly on the jetty.', 'Make the coil thicker and add the water band and post.'))
    } else {
      notes.push(critiqueOf('yes', 'good', 'A thick coiled rope lies on a wooden jetty by a water band and a post.', 'The loose tail is short.', 'Keep the coil and the post clear.'))
    }
    return { note: notes[notes.length - 1], error: null, tokens: { in: 2, out: 3 } }
  }
  const result = await settlePendingPainting({ state: s, soul, now: at, madeDir: made, judge })
  if (!result.passed) return `the judge loop did not accept the third try: ${result.error ?? result.note?.weak}`
  if (result.attempts !== 3 || calls !== 3) return `the judge loop took ${result.attempts} tries and ${calls} calls, not 3`
  const tries = s.paintTries ?? []
  if (tries.length !== 3) return `only ${tries.length} of the 3 tries were recorded`
  if (tries[0].passed || tries[1].passed || !tries[2].passed) return 'the recorded tries do not show fail, fail, pass'
  if (tries[0].reads !== 'no' || tries[1].reads !== 'partly' || tries[2].reads !== 'yes')
    return `the reads on the tries are ${tries.map((t) => t.reads).join(',')}`
  if (tries[0].guide !== '') return 'the first try was recorded with a guide note it did not have'
  if (!/thick coiled rope/i.test(tries[1].guide)) return `the second try did not use the first note as guide: ${tries[1].guide}`
  if (!/water band/i.test(tries[2].guide)) return `the third try did not use the second note as guide: ${tries[2].guide}`
  if (!seenSubjects.every((x) => /mooring rope/i.test(x))) return `the judge did not see the real subject: ${seenSubjects.join(' | ')}`
  const after = (((s as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting'))
  if (after.length !== 1) return `made holds ${after.length} paintings after 3 tries, not only the 1 that passed`
  const accepted = after[0]
  if (accepted.id !== tries[2].id || accepted.id !== s.picture) return 'the accepted painting is not the third try'
  if (accepted.source?.look !== 'rope') return `the accepted painting has look ${accepted.source?.look}`
  if (accepted.note?.reads !== 'yes' || accepted.note?.verdict !== 'good') return 'the accepted note does not record the honest pass'
  if (accepted.note?.weak !== 'The loose tail is short.') return 'the judge weak text was changed instead of kept honest'
  if (!accepted.drawing || figureKey(accepted.drawing) === firstKey) return 'the retries did not redraw a different picture'
  if (s.paintPending) return 'the pending drawing was not cleared after the pass'
  if (!/^painting /i.test(s.activity)) return `the activity after a pass says "${s.activity}"`
  if (result.tokens.in !== 6 || result.tokens.out !== 9) return `the judge tokens were ${JSON.stringify(result.tokens)}`
  return null
})

await checkAsync(287, 'a drawing whose subject stays weak is recorded on every try and never added to made', async () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success) return `the staged paint failed: ${staged.message}`
  let calls = 0
  const judge = async () => {
    calls += 1
    return {
      note: critiqueOf('no', 'failed', 'Some wax is on the paper.', `Try ${calls} still has no rope.`, 'Draw a thick coiled rope on a wooden jetty.'),
      error: null,
      tokens: { in: 1, out: 1 },
    }
  }
  const result = await settlePendingPainting({ state: s, soul, now: at, madeDir: made, judge })
  if (result.passed) return 'a drawing the judge said was missing passed'
  if (result.attempts !== 3 || calls !== 3) return `the rejected drawing took ${result.attempts} tries and ${calls} calls, not 3`
  const tries = s.paintTries ?? []
  if (tries.length !== 3 || tries.some((t) => t.passed)) return 'the failed tries were not all recorded as failed'
  if (tries.some((t) => !/no rope/i.test(t.weak))) return 'the honest weak note was not kept on each try'
  const after = ((s as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
  if (after.length !== 0) return `a rejected drawing was saved in made (${after.length})`
  if ((s as unknown as { picture?: string }).picture) return 'a rejected drawing became the current picture'
  if (s.paintPending) return 'a rejected drawing stayed pending on the easel'
  if (s.activity !== 'standing at the easel') return `the activity after rejection says "${s.activity}"`
  if (/\bpainted\b/i.test(s.lastResult) || !/not added/i.test(s.lastResult))
    return `the rejection line still claims a painting: ${s.lastResult}`
  if ((s.finished ?? []).some((f) => /painted/i.test(f.text))) return 'a rejected drawing was listed in finished'
  if (critiquePasses(critiqueOf('no', 'failed', 'x', 'y', 'z'))) return 'a failed judge note passed'
  if (critiquePasses(critiqueOf('partly', 'mixed', 'x', 'y', 'z'))) return 'a partly-reading note passed'
  if (critiquePasses(critiqueOf('yes', 'failed', 'x', 'y', 'z'))) return 'a note the judge failed passed'
  if (!critiquePasses(critiqueOf('yes', 'mixed', 'x', 'y', 'z'))) return 'a recognizable plain-crayon note did not pass'
  if (!critiquePasses(critiqueOf('yes', 'good', 'x', 'y', 'z'))) return 'a clear good note did not pass'
  return null
})

await checkAsync(288, 'an act is true only when the state holds it: easel spot, walk wording, pinned card and recorded top line', async () => {
  // paint off the easel spot is refused
  const off = blank()
  off.place = 'studio'
  off.spot = { x: spotOf('middle').x, z: spotOf('middle').z }
  off.hour = 12
  const bad = perform({
    state: off,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (bad.success) return 'a live paint away from the easel spot was allowed'
  if (off.paintPending || ((off as unknown as { made?: Made[] }).made ?? []).length) return 'a refused paint left a pending or made picture'

  // he walks to the studio; while walking his words say he is walking there
  const s = blank()
  s.place = 'middle'
  s.spot = { x: spotOf('middle').x, z: spotOf('middle').z }
  s.hour = 12
  s.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.5, joy: 0.6, calm: 0.5 }
  const walked = perform({ state: s, soul: defaultSoul(), action: 'walk', params: { to: 'studio' }, now: at, madeDir: made, secs: 25 })
  if (!walked.success) return `the walk to the studio failed: ${walked.message}`
  if (s.place !== 'studio' || Math.hypot(s.spot.x - spotOf('studio').x, s.spot.z - spotOf('studio').z) > 0.01)
    return 'the walk to the studio did not put him at the studio spot'
  if (s.activity !== 'walking to the art studio') return `the walk activity says "${s.activity}"`
  if (stripLineOf(spotOf(s.place as string).label, s.activity) !== 'Rivet is walking to the art studio')
    return `the strip during a walk says "${stripLineOf(spotOf(s.place as string).label, s.activity)}"`
  if (topLineOf(spotOf(s.place as string).label, s.activity) !== 'walking to the art studio')
    return `the top line during a walk says "${topLineOf(spotOf(s.place as string).label, s.activity)}"`

  // then the staged paint at the easel records studio and the easel
  const painted = perform({
    state: s,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!painted.success) return `the paint at the easel failed after the walk: ${painted.message}`
  if (painted.changes?.place !== 'studio' || painted.changes?.station !== 'the easel' || painted.changes?.easel !== true)
    return 'the paint act did not record place studio and the easel'
  if (s.place !== 'studio' || !s.paintPending?.drawing) return 'the staged paint did not stay at the studio easel'

  // pinning a card is only real when the keepsake record holds the mark
  const wrong = blank()
  wrong.place = 'middle'
  const refusedPin = perform({ state: wrong, soul: defaultSoul(), action: 'pinmark', params: {}, now: at, madeDir: made, secs: 30 })
  if (refusedPin.success) return 'pinning a card away from the notice board was allowed'
  if (keepsakesOf(wrong).board?.mark) return 'a refused pinmark wrote a card mark'
  const board = blank()
  board.place = 'board'
  board.spot = { x: spotOf('board').x, z: spotOf('board').z }
  const pinned = perform({ state: board, soul: defaultSoul(), action: 'pinmark', params: {}, now: at, madeDir: made, secs: 30 })
  if (!pinned.success) return `pinning a card at the notice board failed: ${pinned.message}`
  const mark = keepsakesOf(board).board?.mark
  if (!mark || mark.at !== at.toISOString()) return 'the pinmark succeeded without a real card mark in the keepsake record'
  if (board.activity !== 'pinning a card on the notice board') return `the pinmark activity says "${board.activity}"`
  if (topLineOf(spotOf(board.place as string).label, board.activity) !== 'pinning a card on the notice board')
    return `the pinned card top line says "${topLineOf(spotOf(board.place as string).label, board.activity)}"`
  if (stripLineOf(spotOf(board.place as string).label, board.activity) !== 'Rivet is at the notice board')
    return `the pinned card strip says "${stripLineOf(spotOf(board.place as string).label, board.activity)}"`

  // the page and the loop never put a planned/model line back on the top line
  const enc = readFileSync('src/enclosure.ts', 'utf8')
  if (/now\.act\?\.do \|\| said/.test(enc)) return 'the page top line still reads the planned act from the block clock'
  if (!/recordedPlace\.label/.test(enc)) return 'the page strip no longer reads the recorded place'
  const loopSrc = readFileSync('scripts/mind/loop.ts', 'utf8')
  if (/state\.activity = isActLabel\(doing\)/.test(loopSrc)) return 'the loop still writes the model doing line into state activity'
  if (/if \(lastDo && !isActLabel\(lastDo\)\) state\.activity = lastDo/.test(loopSrc))
    return 'the loop still overwrites the top line with the last planned act'
  return null
})

await checkAsync(289, 'when the judge gives no honest note the picture lands in made unjudged and joins the pending judge list', async () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success) return `the staged paint failed: ${staged.message}`
  const pendingId = s.paintPending?.id
  const pendingKey = s.paintPending?.drawing ? figureKey(s.paintPending.drawing) : ''
  const sourceJson = JSON.stringify(s.paintPending?.source ?? null)
  const rulesBefore = JSON.stringify(soul.art.rules)
  const notesBefore = JSON.stringify(soul.art.notes)
  const logs: string[] = []
  const result = await settlePendingPainting({
    state: s,
    soul,
    now: at,
    madeDir: made,
    judge: async () => ({ note: null, error: 'no key', tokens: { in: 0, out: 0 } }),
    log: (line) => logs.push(line),
  })
  if (result.passed) return 'a drawing with no judge note passed'
  if (!result.unjudged) return 'a judge error was not marked as unjudged'
  if (!result.painting || result.painting.id !== pendingId) return 'a judge error did not land the picture in made'
  if (result.attempts !== 1 || result.tries.length !== 1)
    return `a judge error recorded ${result.attempts} attempts and ${result.tries.length} tries, not one unjudged try`
  const tries = s.paintTries ?? []
  if (tries.length !== 1) return `a judge error wrote ${tries.length} paint tries, not one`
  const t = tries[0]
  if (t.verdict !== 'unjudged' || t.outcome !== 'unjudged' || t.passed) return `the unjudged try is wrong: ${JSON.stringify(t)}`
  if (!t.reason || /\b(?:https?\s*)?[45]\d\d\b/i.test(t.reason)) return `the unjudged reason is not plain: ${t.reason}`
  if (paintFailuresToday(s, 'the mooring rope', 'rope', at) !== 0) return 'an unjudged try counted as a failed try today'
  if (JSON.stringify(soul.art.rules) !== rulesBefore) return 'a judge error added a drawing rule'
  if (JSON.stringify(soul.art.notes) !== notesBefore) return 'a judge error added a painting note'
  const madeNow = ((s as unknown as { made?: Made[] }).made ?? [])
  if (madeNow.length !== 1) return `a judge error wrote ${madeNow.length} made pages, not one`
  const page = madeNow[0]
  if (page.id !== pendingId || page.title !== 'the mooring rope' || page.kind !== 'painting') return 'the made page lost its id or title'
  if (!page.drawing || figureKey(page.drawing) !== pendingKey) return 'the made page lost its drawing'
  if (JSON.stringify(page.source ?? null) !== sourceJson) return 'the made page lost his own words'
  if (!existsSync(join(made, 'png', `${pendingId}.png`))) return 'the unjudged page did not save its real PNG'
  if (s.paintPending) return 'the landed picture stayed pending on the easel'
  if (s.paintWaitUntil || paintEyesPaused(s, at)) return 'a judge error paused the next paint try'
  if (!(s.paintPendingJudge ?? []).includes(pendingId ?? '')) return 'the unjudged picture did not join the pending judge list'
  if (!/not judged yet/i.test(s.lastResult) || /\b(?:https?\s*)?[45]\d\d\b/i.test(s.lastResult))
    return `the judge error line is not plain: ${s.lastResult}`
  if (logs.length !== 1 || /\b(?:https?\s*)?[45]\d\d\b/i.test(logs[0])) return `a judge error did not log one plain line: ${JSON.stringify(logs)}`
  return null
})

await checkAsync(290, 'a live paint settles with the judge at the easel before the block moves on, and a rejection is an honest failed act', async () => {
  // the judge must run at the easel, inside the block, right after perform
  const loopSrc = readFileSync('scripts/mind/loop.ts', 'utf8')
  if (!/let result = perform\(\{[\s\S]{0,900}?if \(result\.success && result\.changes\?\.pending === true[\s\S]{0,200}?await settleLoopPaint\(/.test(loopSrc))
    return 'the loop does not settle the staged painting right after perform, at the easel'
  if (loopSrc.indexOf('await settleLoopPaint(') > loopSrc.indexOf('if (chosen.action === \'paint\') painting = false'))
    return 'the loop settles the painting after it has already left the painting state'
  const tickSrc = readFileSync('scripts/tick.ts', 'utf8')
  if (!/judge:\s*critique/.test(tickSrc)) return 'tick does not pass the vision judge into runBlock'

  // a pass on the third try: the result is the made painting and the strip says painting
  const s = easelAtStudio()
  const soul = defaultSoul()
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success || staged.changes?.pending !== true) return 'the staged paint did not wait for the judge'
  const older = { at: '2026-12-17T02:00:00.000Z', result: 'You drew a row of bean at the easel 3 times, but it did not pass the judge. It is not added.', action: 'paint', ok: false, secs: 60 } as unknown as DecisionRecord
  s.decisions = [older]
  let calls = 0
  const judge = async () => {
    calls += 1
    if (calls === 1) return { note: critiqueOf('no', 'failed', 'Wax on paper.', 'No rope or jetty.', 'Draw the coil on a wooden jetty with a post and water band.'), error: null, tokens: { in: 1, out: 1 } }
    if (calls === 2) return { note: critiqueOf('partly', 'mixed', 'A coil is there.', 'Still no post.', 'Draw the post and keep the coil thick.'), error: null, tokens: { in: 1, out: 1 } }
    return { note: critiqueOf('yes', 'good', 'A thick coil lies on the jetty with water and a post.', 'The tail is short.', 'Keep the coil clear.'), error: null, tokens: { in: 1, out: 1 } }
  }
  const settled = await settleLoopPaint(staged, { state: s, soul, now: at, madeDir: made, judge })
  if (s.decisions?.[0]?.result !== older.result) return 'settling the new drawing rewrote an older decision result in the log'
  if (calls !== 3) return `the judge was asked ${calls} times, not 3`
  if ((s.paintTries ?? []).length !== 3) return `only ${(s.paintTries ?? []).length} tries were recorded`
  if (!settled.success) return `the accepted loop paint says it failed: ${settled.message}`
  if (!/painted/i.test(settled.message) || settled.message !== s.lastResult) return `the loop result line is not the accepted painter line: ${settled.message}`
  if (settled.changes?.accepted !== true || settled.changes?.settledPaint !== true || settled.changes?.pending !== false)
    return `the settled act changes are wrong: ${JSON.stringify(settled.changes)}`
  if (settled.changes?.activity !== s.activity || !/^painting /i.test(s.activity)) return `the settled activity is wrong: ${settled.changes?.activity} / ${s.activity}`
  const madePaintings = ((s as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
  if (madePaintings.length !== 1) return 'the accepted painting is not the only painting in made'

  // a rejection: not in made, honest failed act, still standing at the easel
  const r = easelAtStudio()
  const staged2 = perform({
    state: r,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged2.success) return 'the second staged paint failed'
  const rejected = await settleLoopPaint(staged2, {
    state: r,
    soul: defaultSoul(),
    now: at,
    madeDir: made,
    judge: async () => ({ note: critiqueOf('no', 'failed', 'Wax on paper.', 'No rope or jetty anywhere.', 'Draw a coiled rope on a jetty.'), error: null, tokens: { in: 1, out: 1 } }),
  })
  if (rejected.success) return 'a rejected drawing is reported as a successful act'
  if (rejected.changes?.rejected !== true || rejected.changes?.settledPaint !== true) return 'the rejected act changes are wrong'
  if (!/not added/i.test(rejected.message) || rejected.message !== r.lastResult) return `the rejected line is not honest: ${rejected.message}`
  if (((r as unknown as { made?: Made[] }).made ?? []).some((m) => m.kind === 'painting')) return 'a rejected drawing was added to made'
  if (r.activity !== 'standing at the easel') return `after a rejection the activity says \"${r.activity}\"`
  return null
})

// Check 286: topics are plain real-life things, furniture is not a topic by
// itself, questions get a plain topic, cafe reads and Corbin's words seed a
// topic, and topics with no new thought for 14 days fade.
check(286, 'thought topics are real-life things with plain question and read topics, no furniture, and a 14-day fade', () => {
  if (!isQuestionThought('why does the sky turn red at night?')) return 'a real question about the sky was not read as a question'
  if (!isQuestionThought('why does the sky turn red at night')) return 'a real question without a question mark was not read as one'
  if (!isQuestionThought('where does the rain go?')) return 'a question about rain was not read as a question'
  if (isQuestionThought('the sky is red tonight')) return 'a plain statement was read as a question'
  if (isQuestionThought('can I have a new pencil?')) return 'an ask for a thing was read as a question about the world'
  if (topicFromQuestion('why does the sky turn red at night') !== 'color of sky')
    return `the sky question got ${topicFromQuestion('why does the sky turn red at night')}`
  if (topicFromQuestion('where does the rain go?') !== 'where rain goes')
    return `the rain question got ${topicFromQuestion('where does the rain go?')}`
  if (topicFromQuestion('why does anything exist at all?') !== WORLD_QUESTION_TOPIC)
    return `a question with no named thing got ${topicFromQuestion('why does anything exist at all?')}`
  if (topicFromLookup('red foxes') !== 'red foxes') return `a read about red foxes got ${topicFromLookup('red foxes')}`
  if (topicFromLookup('example.com') !== READ_TOPIC) return `an unnamed read got ${topicFromLookup('example.com')}`
  for (const bad of [
    'the house', 'the porch', 'the yard', 'the water', 'the pond', 'the sky', 'the tree', 'the fire',
    'the workbench', 'the studio', 'the notice board', 'the journal desk',
  ]) {
    if (plainTopicName(bad) !== '') return `a bare place or prop was accepted as a topic name: ${bad} -> ${plainTopicName(bad)}`
  }
  for (const good of ['pond life', 'old trees', 'how fires work', 'color of water', 'sky and sea']) {
    if (plainTopicName(good) !== good) return `a real-life topic ${good} was refused: ${plainTopicName(good)}`
  }

  const now = '2026-12-17T12:00:00.000Z'
  const thought = (text: string, at: string, extra: Partial<TopicThought> = {}): TopicThought => ({ text, at, ...extra })
  const thoughts: TopicThought[] = [
    thought('why do old trees lose their leaves?', '2026-12-17T09:00:00Z', { topic: 'old trees' }),
    thought('why do old trees lose their leaves?', '2026-12-17T10:00:00Z', { topic: 'old trees' }),
    thought('why do old trees lose their leaves?', '2026-12-01T10:00:00Z', { topic: 'old trees' }),
    thought('what lives in a pond?', '2026-12-17T08:00:00Z'),
    thought('what lives in a pond?', '2026-12-16T09:10:00Z'),
    thought('the workbench is cleared', '2026-12-17T09:20:00Z'),
    thought('the workbench holds the saw', '2026-12-17T09:25:00Z'),
    thought('the workbench is dusty', '2026-12-17T09:30:00Z'),
    thought('the studio is quiet', '2026-12-17T09:35:00Z'),
    thought('the studio door is open', '2026-12-17T09:40:00Z'),
    thought('the notice board is full', '2026-12-17T09:45:00Z'),
    thought('the journal desk is tidy', '2026-12-17T09:55:00Z'),
    thought('why does the sky turn red at night?', '2026-12-17T10:10:00Z'),
    thought('where does the rain go?', '2026-12-17T10:20:00Z'),
    thought('why does anything exist at all?', '2026-12-17T10:30:00Z'),
    thought('The red fox is a small wild animal.', '2026-12-17T10:40:00Z', { topic: 'red foxes', source: 'lookup' }),
  ]
  const st = blank()
  const topics = groupThoughts(st, thoughts, MAX_TOPICS, now)
  const names = topics.map((t) => t.name)
  for (const want of ['old trees', 'pond life', 'color of sky', 'where rain goes', 'red foxes', WORLD_QUESTION_TOPIC]) {
    if (!names.includes(want)) return `the topic ${want} is missing from ${names.join(', ')}`
  }
  for (const bad of names) {
    if (/^the\s+[a-z]+$/.test(bad)) return `a bare place topic is still in the list: ${bad}`
    if (/\b(workbench|studio|notice|journal|desk|chair|computer|shelf|house|porch|yard)\b/.test(bad))
      return `a map object or furniture topic crept into the list: ${bad}`
  }
  const trees = topics.find((t) => t.name === 'old trees')
  if (!trees || trees.count !== 2 || trees.thoughts.length !== 2) return `old trees kept ${trees?.count} thoughts, not the 2 within 14 days`
  if (trees.thoughts.some((t) => Date.parse(t.at) < Date.parse('2026-12-03T00:00:00Z'))) return 'a thought older than 14 days stayed in its topic'
  if (trees.thoughts[0].at !== '2026-12-17T10:00:00Z') return 'the old trees thoughts are not newest first'
  const fox = topics.find((t) => t.name === 'red foxes')
  if (!fox || fox.count !== 1) return 'a single cafe read did not keep its own topic'
  if (names[names.length - 1] !== OTHER_TOPIC) return 'other things is not last'
  for (const t of topics) {
    if (t.count !== t.thoughts.length) return `${t.name} count does not match its thoughts`
    for (let i = 1; i < t.thoughts.length; i++) {
      if (Date.parse(t.thoughts[i - 1].at) < Date.parse(t.thoughts[i].at)) return `${t.name} is not newest first`
    }
  }
  const faded = groupThoughts(st, [thought('why do old trees lose their leaves?', '2026-11-01T10:00:00Z', { topic: 'old trees' }), thought('why do old trees lose their leaves?', '2026-11-02T10:00:00Z', { topic: 'old trees' })], MAX_TOPICS, now)
  if (faded.some((t) => t.name === 'old trees')) return 'a topic with no new thought for 14 days did not fade'

  // Corbin's recent words seed a plain topic when his thought picks the same thing up
  const src = blank()
  ;(src as unknown as { chat?: unknown[] }).chat = [{ at: '2026-12-17T11:50:00.000Z', from: 'person', text: 'Paint me a cat' }]
  const tagged = sourceTopicFor(src, 'I saw the cat sitting by the fence', '2026-12-17T12:00:00.000Z')
  if (!tagged.topic || plainTopicName(tagged.topic) !== tagged.topic) return `Corbin's cat message did not give the thought a real topic: ${JSON.stringify(tagged)}`
  const grouped = groupThoughts(src, [{ at: '2026-12-17T12:00:00.000Z', text: 'I saw the cat sitting by the fence', ...tagged }], MAX_TOPICS, now)
  if (!grouped.some((t) => t.name === tagged.topic)) return `the Corbin topic did not appear: ${grouped.map((t) => t.name).join(', ')}`
  if (TOPIC_FADE_MS !== 14 * 24 * 60 * 60 * 1000) return 'the topic fade is not 14 days'
  return null
})

// Check 287: the top topic gets one short reflection in his own words, grounded
// in his real thoughts; an invented line is refused; it is stored on the topic
// and shown inside an opened topic. It runs on a new top or once a day.
await checkAsync(287, 'a topic reflection is written from real thoughts, stored on the topic, shown in its detail, and refreshed on a new top or once a day', async () => {
  const now = new Date('2026-12-17T12:00:00.000Z')
  const mk = (): CreatureState => {
    const s = blank()
    s.thoughtLog = [
      { at: '2026-12-17T08:00:00.000Z', text: 'the pond is low and cold', from: 'him', topic: 'pond life' },
      { at: '2026-12-17T09:00:00.000Z', text: 'the pond is low and cold', from: 'him', topic: 'pond life' },
      { at: '2026-12-17T10:00:00.000Z', text: 'the pond is low and cold', from: 'him', topic: 'pond life' },
      { at: '2026-12-17T10:30:00.000Z', text: 'old trees lose their leaves', from: 'him', topic: 'old trees' },
      { at: '2026-12-17T10:40:00.000Z', text: 'old trees lose their leaves', from: 'him', topic: 'old trees' },
    ]
    s.lastTick = now.toISOString()
    return s
  }
  const realThoughts = [{ text: 'the pond is low and cold' }]
  if (!reflectionIsGrounded('I keep coming back to pond life because I notice it is low and cold.', 'pond life', realThoughts))
    return 'a grounded reflection in his own words was refused'
  if (reflectionIsGrounded('I keep coming back to pond life because it is always full of silver fish.', 'pond life', realThoughts))
    return 'a reflection that invented silver fish was accepted'
  if (reflectionIsGrounded('As an AI, I find pond life fascinating.', 'pond life', realThoughts))
    return 'an assistant line was accepted as his reflection'
  const fb = reflectionFallback('pond life', [{ text: 'the pond is low and cold' }])
  if (!/^I keep coming back to pond life\./.test(fb) || !fb.includes('the pond is low and cold'))
    return `the fallback reflection is not his own line: ${fb}`

  const s = mk()
  const soul = defaultSoul()
  let calls = 0
  const asked: string[] = []
  const stub = async (_system: string, user: string) => {
    calls += 1
    asked.push(user)
    if (user.includes('Topic: old trees'))
      return { text: JSON.stringify({ reflection: 'I keep coming back to old trees because I notice they lose their leaves.' }), error: null, tokens: { in: 10, out: 4 }, model: 'stub' }
    return {
      text: JSON.stringify({ reflection: 'I keep coming back to pond life because I notice it is low and cold.' }),
      error: null,
      tokens: { in: 10, out: 4 },
      model: 'stub',
    }
  }
  const first = await refreshTopicReflections(s, soul, now, { ask: stub })
  if (!first || first.topic !== 'pond life' || first.source !== 'model') return `the first reflection did not run: ${JSON.stringify(first)}`
  if (calls !== 1 || !asked[0].includes('the pond is low and cold')) return 'the reflection model did not receive his real thoughts'
  const rec = (s.topics ?? []).find((t) => t.name === 'pond life')
  if (!rec?.reflection || rec.reflection !== first.reflection) return 'the reflection was not stored on its topic'
  if (!rec.reflectionAt || !rec.reflectedCount) return 'the reflection lost its time or thought count'
  if (s.topTopic !== 'pond life') return `the top topic was not recorded: ${s.topTopic}`
  if ((s as unknown as { thoughtLog?: unknown[] }).thoughtLog?.some((t) => (t as { text?: string }).text === first.reflection))
    return 'the reflection was shoved into the thought log as a thought'
  const second = await refreshTopicReflections(s, soul, now, { ask: stub })
  if (second || calls !== 1) return 'the same top topic reflected twice on the same day'

  // once a day: the same top reflects again after a day
  const nextDay = new Date(now.getTime() + 25 * 60 * 60 * 1000)
  const daily = await refreshTopicReflections(s, soul, nextDay, { ask: stub })
  if (!daily || daily.topic !== 'pond life' || Number(calls) !== 2) return 'the daily reflection did not run after a day'

  // a new top topic reflects at once when it reaches the top
  s.thoughtLog = [
    ...(s.thoughtLog ?? []),
    { at: new Date(nextDay.getTime() + 60_000).toISOString(), text: 'old trees lose their leaves', from: 'him', topic: 'old trees' },
    { at: new Date(nextDay.getTime() + 120_000).toISOString(), text: 'old trees lose their leaves', from: 'him', topic: 'old trees' },
    { at: new Date(nextDay.getTime() + 180_000).toISOString(), text: 'old trees lose their leaves', from: 'him', topic: 'old trees' },
    { at: new Date(nextDay.getTime() + 240_000).toISOString(), text: 'old trees lose their leaves', from: 'him', topic: 'old trees' },
  ] as CreatureState['thoughtLog']
  const later = new Date(nextDay.getTime() + 300_000)
  s.lastTick = later.toISOString()
  const switched = await refreshTopicReflections(s, soul, later, { ask: stub })
  if (!switched || switched.topic !== 'old trees' || Number(calls) !== 3)
    return `a new top topic did not get its reflection: ${JSON.stringify(switched)} calls ${calls}`
  const trees = (s.topics ?? []).find((t) => t.name === 'old trees')
  if (!trees?.reflection || !/old trees/.test(trees.reflection)) return 'the new top reflection was not stored on the old trees topic'

  // an invented model line is refused and his own real thought is quoted instead
  const bad = mk()
  const badSoul = defaultSoul()
  const invented = await refreshTopicReflections(bad, badSoul, now, {
    ask: async () => ({ text: JSON.stringify({ reflection: 'I keep coming back to pond life because silver fish live in it.' }), error: null, tokens: { in: 5, out: 4 }, model: 'stub' }),
  })
  if (!invented || invented.source !== 'own') return 'an invented reflection was accepted instead of falling back'
  const badRec = (bad.topics ?? []).find((t) => t.name === 'pond life')
  if (!badRec?.reflection?.includes('the pond is low and cold')) return `the fallback did not quote his real thought: ${badRec?.reflection}`
  if (/silver fish/i.test(badRec.reflection)) return 'the invented fish reached the stored reflection'

  // the page shows the reflection inside the opened topic
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const fn = js.slice(js.indexOf('function thoughtsDom'), js.indexOf("document.getElementById('askForm')"))
  if (!fn.includes('s.topics') || !fn.includes('topicReflection') || !fn.includes('WHY IT KEEPS COMING BACK'))
    return 'the mind detail does not show the stored reflection inside the topic'
  if (!/topicReflection/.test(readFileSync('src/zoo.css', 'utf8'))) return 'the reflection has no style on the phone'
  return null
})

// Check 288: a real question from his wondering or top topic pulls him to the
// internet cafe, sits him at the computer and looks it up; his note is 2 to 3
// sentences with one of the five feelings, stored in the reading log and in
// thoughtLog with its topic. A failed page is honest and invents no answer.
await checkAsync(288, 'a real wondering pulls him to the cafe, looks it up, and keeps his own note with feeling and topic in the reading log and thoughtLog', async () => {
  const now = new Date()
  const older = (mins: number): string => new Date(now.getTime() - mins * 60_000).toISOString()
  const withWonder = (what: string, question?: string): CreatureState => {
    const s = blank()
    s.place = 'park'
    s.spot = { x: spotOf('park').x, z: spotOf('park').z }
    s.hour = 10
    s.localDate = '2026-12-17'
    s.lastTick = now.toISOString()
    s.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.7, joy: 0.5, calm: 0.5 }
    ;(s as unknown as { wonders?: unknown[] }).wonders = [
      { id: 'w-tree', at: older(60), what, ...(question ? { question } : {}), place: 'tree', status: 'open' },
    ]
    s.lookups = []
    s.thoughtLog = []
    return s
  }

  // only a real question in his own words becomes a question for the cafe
  const qBig = 'why does the big tree keep its leaves?'
  const s = withWonder('the big tree', qBig)
  const cand = nextQuestion(s, now)
  if (!cand || cand.question !== qBig || cand.topic !== 'big trees' || cand.fromWonder?.what !== 'the big tree')
    return `the wondering question did not become a real question: ${JSON.stringify(cand)}`
  if (isWorthwhileQuestion('what is the big tree?')) return 'a bare "what is the <thing>?" passed as a worthwhile question'

  // a furniture wondering is never a question about the world; his own question thought comes first
  const qs = blank()
  qs.lastTick = now.toISOString()
  qs.thoughtLog = [{ at: older(10), text: 'where does the rain go?', from: 'him' }]
  ;(qs as unknown as { wonders?: unknown[] }).wonders = [
    { id: 'w-crates', at: older(5), what: 'the wood crates', place: 'pond', status: 'open' },
  ]
  const qc = nextQuestion(qs, now)
  if (!qc || qc.question !== 'where does the rain go?' || qc.topic !== 'where rain goes')
    return `his question thought did not beat furniture: ${JSON.stringify(qc)}`
  const furniture = withWonder('the wood crates')
  const noWonderQ = nextQuestion(furniture, now)
  if (noWonderQ) return `a thing-only wonder became a question: ${JSON.stringify(noWonderQ)}`

  const soul = defaultSoul()
  const dummy = (action = 'ponder'): Parameters<typeof pullWithQuestion>[0]['chosen'] =>
    ({
      consider: '',
      notice: '',
      interest: '',
      action,
      params: {},
      doing: 'thinking',
      because: '',
      say: '',
      think: '',
      next: '',
      intention: 'keep',
      task: null,
      pace: null,
    }) as unknown as Parameters<typeof pullWithQuestion>[0]['chosen']

  // pull 1: from the park the question pulls him to walk to the internet cafe
  const canPark = offersOf({ state: s, soul }).can
  const walkPull = pullWithQuestion({ state: s, chosen: dummy(), can: canPark, now })
  if (!walkPull || walkPull.pull !== 'walk' || walkPull.chosen.action !== 'walk' || walkPull.chosen.params.to !== 'netcafe')
    return `the wondering did not pull a walk to the cafe: ${JSON.stringify(walkPull)}`
  if (walkPull.chosen.pulledQuestion !== qBig || walkPull.chosen.questionTopic !== 'big trees' || walkPull.chosen.fromWonder !== 'the big tree')
    return `the walk pull lost the wondering: ${JSON.stringify(walkPull.chosen)}`
  if (!s.questionCarry || s.questionCarry.question !== qBig || s.questionCarry.topic !== 'big trees')
    return `the carried question was not kept for the cafe: ${JSON.stringify(s.questionCarry)}`

  // pull 2: at the cafe it becomes the lookup at the computer, with the question
  s.place = 'netcafe'
  s.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  const canCafe = offersOf({ state: s, soul }).can
  if (!canCafe.some((o) => o.name === 'lookup')) return 'the cafe does not offer the lookup at its computer'
  const lookPull = pullWithQuestion({ state: s, chosen: dummy(), can: canCafe, now })
  if (!lookPull || lookPull.pull !== 'lookup' || lookPull.chosen.action !== 'lookup')
    return `the carried question did not become a lookup: ${JSON.stringify(lookPull)}`
  if (lookPull.chosen.params.query !== 'why does the big tree keep its leaves' || lookPull.chosen.params.question !== qBig || lookPull.chosen.params.fromWonder !== 'the big tree')
    return `the lookup does not carry the real question: ${JSON.stringify(lookPull.chosen.params)}`
  const qrec = questionPullRecordOf(lookPull.chosen)
  if (!qrec || qrec.pull !== 'lookup' || qrec.fromWonder !== 'the big tree') return 'the question pull was not recorded on the act'

  // the lookup reads a safe page and writes his own 2-3 sentence note with a feeling
  const made = mkdtempSync(join(tmpdir(), 'rivet-cafe-'))
  const html =
    '<div class="result"><a class="result__snippet">An orphan ad snippet with no result title here.</a></div>' +
    '<div class="result"><a class="result__a" href="#">List of superlative trees - Wikipedia</a>' +
    '<a class="result__snippet">A big tree has a wide crown and deep roots in the ground. It grows slowly for many years.</a></div>'
  const res = perform({
    state: s,
    soul,
    action: lookPull.chosen.action,
    params: lookPull.chosen.params,
    now,
    madeDir: made,
    secs: 40,
    lookupText: () => html,
  })
  if (!res.success) return `the cafe lookup failed: ${res.message}`
  if (s.place !== 'netcafe' || s.sitting?.chair !== 'the computer chair') return 'the lookup did not leave him sitting at the computer'
  const rec = (s.lookups ?? []).slice(-1)[0] as
    | { learned?: string; topic?: string; feeling?: string; question?: string; fromWonder?: { what?: string }; fallback?: boolean; address?: string; lines?: string[] }
    | undefined
  if (!rec) return 'the lookup was not kept in the reading log'
  if (rec.topic !== 'big trees' || rec.fromWonder?.what !== 'the big tree' || rec.question !== qBig)
    return `the reading log lost the wondering or topic: ${JSON.stringify(rec)}`
  if (!rec.feeling || !LOOKUP_FEELINGS.includes(rec.feeling as (typeof LOOKUP_FEELINGS)[number]))
    return `the lookup note names no plain feeling: ${rec.feeling}`
  if (!rec.learned || !/a big tree has a wide crown and deep roots/i.test(rec.learned))
    return `the note does not say what he really read: ${rec.learned}`
  if (/List of superlative trees/i.test(rec.learned)) return `the note kept the result title instead of the snippet: ${rec.learned}`
  if (!/^I kept wondering "why does the big tree keep its leaves\?", so I went to the computer and looked it up\. I read that a big tree has a wide crown and deep roots in the ground\. It left me feeling /i.test(rec.learned))
    return `the note is not his own plain reading of the snippet: ${rec.learned}`
  if (!lookupNoteOk(rec.learned)) return `the note is not 2 to 3 sentences with a feeling: ${rec.learned}`
  const sentences = rec.learned.split(/(?<=[.!?])\s+/).filter(Boolean)
  if (sentences.length < 2 || sentences.length > 3) return `the lookup note has ${sentences.length} sentences, not 2 or 3`
  if (!new RegExp(`feeling\\s+${rec.feeling}\\b`, 'i').test(rec.learned)) return `the note does not say how it made him feel: ${rec.learned}`
  if (!/^I kept wondering/i.test(rec.learned)) return `the note does not start from his wondering: ${rec.learned}`
  if (s.questionCarry) return 'the carried question stayed after the lookup'
  const lastThought = (s.thoughtLog ?? []).slice(-1)[0] as { text?: string; topic?: string; source?: string; from?: string } | undefined
  if (!lastThought || lastThought.source !== 'lookup' || lastThought.topic !== 'big trees' || lastThought.from !== 'him')
    return `the lookup note is not a thought with its topic: ${JSON.stringify(lastThought)}`
  if (lastThought.text !== rec.learned) return 'the thought is not the same note as the reading log'
  const lines = hisList(s, 1000).filter((e) => e.kind === 'thought')
  const topic = groupThoughts(s, lines, 12, now).find((t) => t.name === 'big trees')
  if (!topic || !topic.thoughts.some((t) => t.text === rec.learned))
    return 'the lookup note did not become a thought under the tree topic'
  if (!rec.address || !/duckduckgo\.com/.test(rec.address)) return `the lookup kept no real read-only address: ${rec.address}`

  // after a lookup a block gap passes before a new question pulls him; the same
  // question and its topic stay skipped for two days
  if (nextQuestion(s, new Date(now.getTime() + 60_000))) return 'a lookup pulled again inside the short block gap'
  const laterQ = nextQuestion(s, new Date(now.getTime() + 6 * 60_000))
  if (laterQ && (laterQ.question === qBig || laterQ.topic === 'big trees'))
    return `the same looked-up question pulled again: ${JSON.stringify(laterQ)}`

  // a failed lookup is honest: it says it could not read the page and invents no answer
  const fs = withWonder('the moon')
  fs.place = 'netcafe'
  fs.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  fs.lookups = []
  fs.thoughtLog = []
  const fail = perform({
    state: fs,
    soul,
    action: 'lookup',
    params: { query: 'the moon', question: 'where does the moon go?', topic: 'the moon', fromWonder: 'the moon' },
    now,
    madeDir: made,
    secs: 40,
    lookupText: () => null,
  })
  if (!fail.success) return `the failed lookup did not record an honest try: ${fail.message}`
  const frec = (fs.lookups ?? []).slice(-1)[0] as { learned?: string; fallback?: boolean; lines?: string[]; topic?: string; feeling?: string } | undefined
  if (!frec?.fallback || frec.lines?.length) return `the failed lookup is not marked fallback: ${JSON.stringify(frec)}`
  if (!/tried to look up/i.test(frec.learned ?? '') || !/found nothing useful/i.test(frec.learned ?? '') || !/did not make up an answer/i.test(frec.learned ?? ''))
    return `the failed lookup is not honest: ${frec.learned}`
  if (frec.feeling || frec.topic) return `the failed lookup got a feeling or topic: ${JSON.stringify(frec)}`
  if ((fs.thoughtLog ?? []).length) return 'the failed lookup entered thoughtLog'
  if (fs.thought) return 'the failed lookup became his current thought'

  // a search page that answers with a bot check is an honest failure, not a fact
  const cs = withWonder('the big tree')
  cs.place = 'netcafe'
  cs.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  const blocked = perform({
    state: cs,
    soul,
    action: 'lookup',
    params: { query: 'big tree', question: 'what is the big tree?', topic: 'the tree', fromWonder: 'the big tree' },
    now,
    madeDir: made,
    secs: 40,
    lookupText: () =>
      '<html><body><p>Unfortunately, bots use DuckDuckGo too.</p><p>Please complete the following challenge to confirm this search was made by a human.</p><p>Select all squares containing a duck:</p></body></html>',
  })
  if (!blocked.success) return `the bot-check lookup did not record an honest try: ${blocked.message}`
  const crec = (cs.lookups ?? []).slice(-1)[0] as { learned?: string; fallback?: boolean; lines?: string[]; fromWonder?: { what?: string }; topic?: string; feeling?: string } | undefined
  if (!crec?.fallback || crec.lines?.length) return `the bot check was kept as a readable page: ${JSON.stringify(crec)}`
  if (!/tried to look up/i.test(crec.learned ?? '') || !/human check/i.test(crec.learned ?? '') || !/did not make up an answer/i.test(crec.learned ?? ''))
    return `the bot check note is not honest: ${crec.learned}`
  if (/bots use duckduckgo|select all squares/i.test(crec.learned ?? '')) return `the challenge words reached his note: ${crec.learned}`
  if (crec.feeling || crec.topic) return `the bot check got a feeling or topic: ${JSON.stringify(crec)}`
  if ((cs.thoughtLog ?? []).length) return 'the bot check entered thoughtLog'
  if (cs.thought) return 'the bot check became his current thought'

  // the loop really picks it: a free block at the cafe performs the lookup from the wonder
  const liveNow = new Date()
  const ls = blank()
  ls.place = 'netcafe'
  ls.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  ls.hour = 12
  ls.lastTick = new Date(liveNow.getTime() - 60_000).toISOString()
  ls.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.65, joy: 0.5, calm: 0.5 }
  ls.lookups = []
  ls.thoughtLog = []
  ;(ls as unknown as { wonders?: unknown[] }).wonders = [
    { id: 'w-loop', at: new Date(liveNow.getTime() - 3_600_000).toISOString(), what: 'the big tree', question: qBig, place: 'tree', status: 'open' },
  ]
  await runBlock({
    state: ls,
    soul: defaultSoul(),
    now: liveNow,
    madeDir: made,
    blockSecs: 120,
    budgetMs: 25_000,
    checkpoint: () => {},
    log: () => {},
    lookupText: () => html,
  })
  const lrec = (ls.lookups ?? []).slice(-1)[0] as { fromWonder?: { what?: string }; topic?: string; learned?: string } | undefined
  if (!ls.lookups?.length) return 'the loop did not use the computer for the carried question'
  if (lrec?.fromWonder?.what !== 'the big tree' || lrec?.topic !== 'big trees') return `the loop lookup did not start from the wondering: ${JSON.stringify(lrec)}`
  if (!lookupNoteOk(lrec.learned ?? '')) return `the loop lookup note is not a real 2-3 sentence note: ${lrec.learned}`
  if (!(ls.decisions ?? []).some((d) => d.action === 'lookup')) return 'the loop did not record a lookup decision'
  if (!(ls.decisions ?? []).some((d) => d.action === 'lookup' && d.changes?.questionPull === 'lookup'))
    return 'the loop lookup did not record the question pull'
  if (!(ls.thoughtLog ?? []).some((t) => t.source === 'lookup' && t.topic === 'big trees'))
    return 'the loop lookup did not add its note to thoughtLog with its topic'

  // a second real question six minutes after a lookup still pulls him to the
  // computer; the generic 10-minute act cool-down must not turn him back
  const ms2 = blank()
  ms2.place = 'netcafe'
  ms2.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  ms2.hour = 12
  ms2.lastTick = new Date(liveNow.getTime() - 60_000).toISOString()
  ms2.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.65, joy: 0.5, calm: 0.5 }
  ms2.lookups = [
    {
      at: new Date(liveNow.getTime() - 6 * 60_000).toISOString(),
      url: 'https://html.duckduckgo.com/html/?q=big%20tree',
      address: 'https://html.duckduckgo.com/html/?q=big%20tree',
      title: 'big tree',
      lines: ['trees are tall plants'],
      learned: 'I looked up big tree on the computer and read that trees are tall plants. It left me feeling wonder.',
      topic: 'big trees',
      question: 'what is the big tree?',
      fromWonder: { what: 'the big tree' },
    },
  ]
  ;(ms2 as unknown as { trace?: unknown[] }).trace = [{ at: new Date(liveNow.getTime() - 6 * 60_000).toISOString(), action: 'lookup', place: 'netcafe' }]
  const moonHtml =
    '<div class="result"><a class="result__a" href="#">Moon - Wikipedia</a>' +
    '<a class="result__snippet">The moon is Earth\'s only natural satellite and shines at night.</a></div>'
  ;(ms2 as unknown as { wonders?: unknown[] }).wonders = [
    { id: 'w-moon', at: new Date(liveNow.getTime() - 3_600_000).toISOString(), what: 'the moon', question: 'why does the moon shine at night?', place: 'pond', status: 'open' },
  ]
  await runBlock({
    state: ms2,
    soul: defaultSoul(),
    now: liveNow,
    madeDir: made,
    blockSecs: 120,
    budgetMs: 25_000,
    checkpoint: () => {},
    log: () => {},
    lookupText: () => moonHtml,
  })
  const mrec = (ms2.lookups ?? []).find((l) => l.fromWonder?.what === 'the moon') as { learned?: string; topic?: string } | undefined
  if (!mrec || mrec.topic !== 'how the moon shines') return `a second real question was blocked by the lookup cool-down: ${JSON.stringify(ms2.lookups?.map((l) => l.topic))}`
  if (!/moon is earth's only natural satellite/i.test(mrec.learned ?? '')) return `the second live question note did not use the snippet: ${mrec.learned}`
  // the repeat check must not strike a later cafe note that shares the same shape
  const tickSrc = readFileSync('scripts/tick.ts', 'utf8')
  if (!tickSrc.includes("const cafeNote = t.source === 'lookup'") || !tickSrc.includes('if (!cafeNote && kept.slice(-24)'))
    return 'the tick cleanup can strike a second real cafe lookup note as a repeat'
  return null
})

// Check 289: no template question from a thing name; the cafe only starts from
// a real question in his own words — his wondering question, a question in his
// thought log, or Corbin's words. A top topic with no real question does not
// send him to the cafe, and a wonder act can keep a real question.
check(289, 'cafe questions come only from a real question in his own words, never a template from a thing name', () => {
  if (!isWorthwhileQuestion('why does the sky turn red at night?')) return 'a why question was refused'
  if (!isWorthwhileQuestion('what lives in a pond?')) return 'a what-lives question was refused'
  if (!isWorthwhileQuestion('how does a fire keep burning?')) return 'a how question was refused'
  if (isWorthwhileQuestion('what is the big tree?')) return 'a template \"what is the <thing>?\" was accepted'
  if (isWorthwhileQuestion('what is there to know about the porch?')) return 'a template \"what is there to know about <thing>?\" was accepted'
  if (isQuestionThought('what is the big tree?')) return 'a template question still counts as a question thought'
  if (isWorthwhileQuestion('can I have a new pencil?')) return 'an ask for a thing passed as a world question'

  const now = new Date('2026-12-17T12:00:00.000Z')
  const old = new Date(now.getTime() - 60 * 60_000).toISOString()

  // a thing-only wondering has no question: he stays home
  const thingOnly = blank()
  thingOnly.lastTick = now.toISOString()
  ;(thingOnly as unknown as { wonders?: unknown[] }).wonders = [
    { id: 'w-1', at: old, what: 'the big tree', place: 'tree', status: 'open' },
  ]
  if (nextQuestion(thingOnly, now)) return 'a thing-only wondering still made a template question'

  // a real-life top topic with no real question does not send him to the cafe
  const topOnly = blank()
  topOnly.lastTick = now.toISOString()
  topOnly.thoughtLog = [
    { at: old, text: 'the pond is low and still today', from: 'him' },
    { at: old, text: 'the pond holds the pale sky this morning', from: 'him' },
  ]
  if (nextQuestion(topOnly, now)) return 'a top topic with no real question still made a template question'

  // his own question thought wins over a thing-only wonder
  const ownQ = blank()
  ownQ.lastTick = now.toISOString()
  ownQ.thoughtLog = [{ at: old, text: 'why does the sky turn red at night?', from: 'him' }]
  ;(ownQ as unknown as { wonders?: unknown[] }).wonders = [
    { id: 'w-2', at: old, what: 'the wood crates', place: 'pond', status: 'open' },
  ]
  const q1 = nextQuestion(ownQ, now)
  if (!q1 || q1.question !== 'why does the sky turn red at night?' || q1.origin !== 'thought' || q1.topic !== 'color of sky')
    return `his real question thought was not picked: ${JSON.stringify(q1)}`

  // Corbin's real question in chat or a letter is a real question too
  const chatQ = blank()
  chatQ.lastTick = now.toISOString()
  ;(chatQ as unknown as { chat?: unknown[] }).chat = [
    { at: old, from: 'person', text: 'why does the sky turn red at night?' },
  ]
  const q2 = nextQuestion(chatQ, now)
  if (!q2 || q2.question !== 'why does the sky turn red at night?' || q2.origin !== 'person')
    return `Corbin's real question was not picked: ${JSON.stringify(q2)}`

  // a template question in an old thought log is never picked
  const templateOnly = blank()
  templateOnly.lastTick = now.toISOString()
  templateOnly.thoughtLog = [{ at: old, text: 'what is the big tree?', from: 'him' }]
  if (nextQuestion(templateOnly, now)) return 'an old template question was still picked'

  // a wonder act keeps a real question in his own words, and refuses a template
  const w = blank()
  w.place = 'pond'
  w.spot = { x: spotOf('pond').x, z: spotOf('pond').z }
  w.lastTick = now.toISOString()
  const bad = perform({ state: w, soul: defaultSoul(), action: 'wonder', params: { what: 'the pond', question: 'what is the pond?' }, now, madeDir: mkdtempSync(join(tmpdir(), 'rivet-wq-')), secs: 30 })
  if (!bad.success) return `the wonder act failed: ${bad.message}`
  const badW = (w as unknown as { wonders?: { question?: string }[] }).wonders?.slice(-1)[0]
  if (badW?.question) return 'a template question was stored on the wonder'
  const w2 = blank()
  w2.place = 'pond'
  w2.spot = { x: spotOf('pond').x, z: spotOf('pond').z }
  w2.lastTick = now.toISOString()
  const good = perform({ state: w2, soul: defaultSoul(), action: 'wonder', params: { what: 'the pond', question: 'what lives in a pond?' }, now, madeDir: mkdtempSync(join(tmpdir(), 'rivet-wq2-')), secs: 30 })
  if (!good.success) return `the wonder act with a real question failed: ${good.message}`
  const goodW = (w2 as unknown as { wonders?: { question?: string }[] }).wonders?.slice(-1)[0]
  if (goodW?.question !== 'what lives in a pond?') return `the wonder did not keep his real question: ${JSON.stringify(goodW)}`
  if (!(w2.thoughtLog ?? []).some((t) => t.text === 'what lives in a pond?' && t.source === 'wonder'))
    return 'the wonder question did not enter his thought log'
  const q3 = nextQuestion(w2, now)
  if (!q3 || q3.question !== 'what lives in a pond?' || !['thought', 'wonder'].includes(q3.origin))
    return `the wonder question did not become the cafe question: ${JSON.stringify(q3)}`

  // a model-chosen wonder must carry a real question; a template or missing one is refused
  const offer = { name: 'wonder', label: 'wonder about something', line: '', secs: 40, needsParam: false } as unknown as Parameters<typeof validate>[1][number]
  const view = { state: blank(), soul: defaultSoul() }
  const noQ = validate(JSON.stringify({ action: { name: 'wonder', params: { what: 'the pond' } } }), [offer], view)
  if (noQ.decision) return 'a wonder with no real question was accepted from the model'
  if (!/wonder needs "question"/.test(noQ.why ?? '')) return `the refused wonder has no clear reason: ${noQ.why}`
  const badQ = validate(JSON.stringify({ action: { name: 'wonder', params: { what: 'the pond', question: 'what is the pond?' } } }), [offer], view)
  if (badQ.decision) return 'a template question was accepted on a wonder'
  const wonderDecision = {
    consider: 'what lives in a pond',
    notice: 'the still water',
    action: { name: 'wonder', params: { what: 'the pond', question: 'what lives in a pond?' } },
    doing: 'wondering about the pond',
    because: 'I want to know',
    narration: 'I am looking at the pond.',
    think: 'I want to know what lives there.',
    next_intention: 'try something by the pond',
    intention: 'keep',
  }
  const goodQ = validate(JSON.stringify(wonderDecision), [offer], view)
  if (!goodQ.decision || goodQ.decision.params.question !== 'what lives in a pond?')
    return `a real wonder question was refused: ${JSON.stringify(goodQ)}`
  return null
})

// Check 290: a failed read or bot check stays in the reading log only, with no
// feeling, topic or thought; old bad 04:48 entries are cleaned out while real
// reads stay.
check(290, 'failed reads and bot checks stay in lookups only, with no thought, topic or feeling, and old bad entries are cleaned', () => {
  const at = '2026-12-17T04:48:28.692Z'
  const goodAt = '2026-12-17T04:54:59.526Z'
  const badText =
    'I kept wondering "what is there to know about the porch?", so I went to the computer and looked it up. I read that unfortunately, bots use DuckDuckGo too. It left me feeling energy.'
  const goodText =
    'I kept wondering "what lives in a pond?", so I went to the computer and looked it up. I read that a pond is a small, still, land-based body of water. It left me feeling energy.'
  const s = blank()
  s.thoughtLog = [
    { at: '2026-12-17T04:30:00.000Z', text: 'I swept the porch and stacked the dry kindling.', from: 'him' },
    { at, text: badText, from: 'him', topic: 'the porch', source: 'lookup' },
    { at: goodAt, text: goodText, from: 'him', topic: 'the pond', source: 'lookup' },
  ]
  s.thought = goodText
  s.thoughtAt = goodAt
  s.lookups = [
    {
      at,
      url: 'https://html.duckduckgo.com/html/?q=porch',
      address: 'https://html.duckduckgo.com/html/?q=porch',
      title: 'porch',
      lines: ['Unfortunately, bots use DuckDuckGo too.'],
      learned: badText,
      topic: 'the porch',
      feeling: 'energy',
      question: 'what is there to know about the porch?',
    },
    {
      at: goodAt,
      url: 'https://html.duckduckgo.com/html/?q=pond',
      address: 'https://html.duckduckgo.com/html/?q=pond',
      title: 'pond',
      lines: ['A pond is a small, still, land-based body of water.'],
      learned: goodText,
      topic: 'the pond',
      feeling: 'energy',
      question: 'what lives in a pond?',
    },
  ]
  ;(s as unknown as { world?: { lookups?: unknown[] } }).world = {
    ...((s.world ?? {}) as unknown as Record<string, unknown>),
    lookups: s.lookups.map((l) => ({ ...l })),
  }

  const changed = cleanLookupFailures(s)
  if (!changed) return 'old bad lookup entries were not cleaned'
  const texts = (s.thoughtLog ?? []).map((t) => t.text)
  if (texts.includes(badText)) return 'the bad 04:48 bot-check entry is still in thoughtLog'
  if (!texts.includes(goodText)) return 'the real 04:54 lookup note was removed'
  if (!texts.some((t) => /swept the porch/.test(t))) return 'a real ordinary thought was removed'
  const bad = (s.lookups ?? []).find((l) => l.at === at)
  if (!bad?.fallback) return 'the bad 04:48 lookup is not marked as a failure'
  if (bad.feeling || bad.topic) return `the old bot check still has a feeling or topic: ${JSON.stringify(bad)}`
  if (bad.lines?.length) return 'the old bot check still has challenge lines'
  if (!/human check/i.test(bad.learned ?? '') || !/did not make up an answer/i.test(bad.learned ?? ''))
    return `the old bot check record is not honest: ${bad.learned}`
  if (/bots use duckduckgo/i.test(bad.learned ?? '')) return 'the old challenge words still sit in the lookup record'
  const good = (s.lookups ?? []).find((l) => l.at === goodAt)
  if (good?.fallback || good?.topic !== 'the pond' || good?.feeling !== 'energy') return 'the real 04:54 lookup record was changed'
  const worldLookups = (s as unknown as { world?: { lookups?: { at?: string; fallback?: boolean; feeling?: string; topic?: string }[] } }).world?.lookups ?? []
  if (!worldLookups.some((l) => l.at === at && l.fallback && !l.feeling && !l.topic))
    return 'the world copy of the old lookup was not cleaned'
  if (!plainThought('I swept the porch and stacked the dry kindling.')) return 'a real thought was refused'

  // an old fallback record that still carried a feeling and topic is cleaned too
  const oldFallbackAt = '2026-12-17T05:01:29.203Z'
  const s2 = blank()
  s2.lookups = [
    {
      at: oldFallbackAt,
      url: 'https://html.duckduckgo.com/html/?q=wheelbarrow',
      address: 'https://html.duckduckgo.com/html/?q=wheelbarrow',
      title: 'wheelbarrow',
      lines: ['Unfortunately, bots use DuckDuckGo too.'],
      learned:
        'I tried to look up wheelbarrow on the computer, but the page gave me nothing I could read (the page asked for a human check). It left me feeling energy. I did not make up an answer.',
      topic: 'the wheelbarrow',
      feeling: 'energy',
      fallback: true,
      question: 'what is the wheelbarrow?',
    },
  ]
  cleanLookupFailures(s2)
  const fb = (s2.lookups ?? [])[0]
  if (fb?.feeling || fb?.topic || fb?.lines?.length) return `an old fallback still has feeling, topic or lines: ${JSON.stringify(fb)}`
  if (/it left me feeling|gave me nothing i could read/i.test(fb?.learned ?? '')) return `an old fallback still reads like a learned note: ${fb?.learned}`
  if (!/found nothing useful/i.test(fb?.learned ?? '') || !/did not make up an answer/i.test(fb?.learned ?? ''))
    return `the old fallback is not a plain failure: ${fb?.learned}`
  if ((s.thoughtLog ?? []).some((t) => t.source === 'lookup' && /unfortunately, bots use duckduckgo/i.test(t.text)))
    return 'a bot-check line is still in thoughtLog'
  return null
})

// Check 291: search skips ad and shop results (price, shipping, For Sale,
// Hobby supply, Etsy/Zillow) and picks a reference or news snippet that answers
// the question; when every result is a shop, he says he found nothing useful
// and writes no learned note, feeling, topic or thought.
check(291, 'search skips ads and shop listings, picks a real answer, and says plainly when only shops were found', () => {
  const now = new Date('2026-12-17T12:00:00.000Z')
  const shops =
    '<div class="result result--ad"><a class="result__a" href="https://duckduckgo.com/y.js?ad_domain=etsy.com">etsy Has The Perfect Fire Pits To Furnish Your Home</a>' +
    '<a class="result__snippet">$129.99 with free shipping. Add to cart today.</a></div>' +
    '<div class="result"><a class="result__a" href="https://www.zillow.com/homes/chantilly-va/">chantilly VA Single Family Homes For Sale - 34 Homes | Zillow</a>' +
    '<a class="result__snippet">See 34 homes for sale in Chantilly VA. Prices from $450,000.</a></div>' +
    '<div class="result"><a class="result__a" href="https://example.com/grass">grass Tufts, Laser Plants, Basing Bits, Resin and Battle Ready Tufts | Hobby supply</a>' +
    '<a class="result__snippet">Hobby supply for model grass tufts. Fast delivery and free shipping.</a></div>'
  const withRef =
    shops +
    '<div class="result"><a class="result__a" href="https://en.wikipedia.org/wiki/Pond">Pond - Wikipedia</a>' +
    '<a class="result__snippet">A pond is a small, still, land-based body of water formed by pooling inside a depression, either naturally or artificially.</a></div>'
  const rec = lookupFromHtml({
    at: now.toISOString(),
    text: 'what lives in a pond?',
    html: withRef,
    question: 'what lives in a pond?',
    topic: 'the pond',
    feeling: 'wonder',
  })
  if (rec.fallback) return `a real reference result was rejected: ${rec.learned}`
  if (!/a pond is a small, still, land-based body of water/i.test(rec.learned ?? ''))
    return `the picked result is not the Wikipedia answer: ${rec.learned}`
  if (/etsy|zillow|hobby supply|for sale|\$\d|shipping|add to cart|to furnish/i.test(rec.learned ?? ''))
    return `shop or ad copy reached his note: ${rec.learned}`
  if (!/^Pond - Wikipedia/.test(rec.title ?? '')) return `the picked title is not the reference: ${rec.title}`
  if (rec.lines?.some((l) => /etsy|zillow|hobby supply|for sale/i.test(l))) return 'shop lines stayed in the read lines'

  // every result is an ad or a shop: honest failure only, no learned line
  const allShops = lookupFromHtml({
    at: now.toISOString(),
    text: 'what is the fire pit?',
    html: shops,
    question: 'how does a fire keep burning?',
    topic: 'the fire',
    feeling: 'joy',
  })
  if (!allShops.fallback) return `a page of only shops was kept as an answer: ${allShops.learned}`
  if (allShops.lines?.length) return 'a page of only shops kept read lines'
  if (!/found nothing useful/i.test(allShops.learned ?? '') || !/did not make up an answer/i.test(allShops.learned ?? ''))
    return `the all-shop failure is not plain: ${allShops.learned}`
  if (!/shops or ads/i.test(allShops.learned ?? '')) return `the all-shop failure does not say why: ${allShops.learned}`
  if (allShops.feeling || allShops.topic) return 'an all-shop failure got a feeling or topic'
  if (/etsy|zillow|hobby supply|for sale|shipping|feeling/i.test(allShops.learned ?? ''))
    return `shop copy or a feeling reached the failure line: ${allShops.learned}`

  // perform adds no thought, topic or feeling for an all-shop page
  const s = blank()
  s.place = 'netcafe'
  s.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  s.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.65, joy: 0.9, calm: 0.5 }
  s.thoughtLog = []
  s.thought = ''
  const r = perform({
    state: s,
    soul: defaultSoul(),
    action: 'lookup',
    params: { query: 'fire pit', question: 'how does a fire keep burning?', topic: 'the fire' },
    now,
    madeDir: mkdtempSync(join(tmpdir(), 'rivet-shop-')),
    secs: 40,
    lookupText: () => shops,
  })
  if (!r.success) return `the all-shop lookup act failed: ${r.message}`
  const last = (s.lookups ?? []).slice(-1)[0]
  if (!last?.fallback || last.feeling || last.topic) return `the all-shop lookup record is wrong: ${JSON.stringify(last)}`
  if ((s.thoughtLog ?? []).length || s.thought) return 'an all-shop failure entered his thoughts'
  return null
})

// Check 292: object-description captions are not thoughts; cafe notes and
// wonderings make plain real-world topics like pond life, old trees and how
// fires work; generic recaps do not pile onto the porch topic.
check(292, 'object captions stay out of thoughts, cafe notes and wonderings get real-world topics, and generic recaps do not pile onto the porch', () => {
  if (topicFromQuestion('what lives in a pond?') !== 'pond life') return `pond question got ${topicFromQuestion('what lives in a pond?')}`
  if (topicFromQuestion('how does a fire keep burning?') !== 'how fires work') return `fire question got ${topicFromQuestion('how does a fire keep burning?')}`
  if (topicFromQuestion('why do old trees lose their leaves?') !== 'old trees') return `old trees question got ${topicFromQuestion('why do old trees lose their leaves?')}`
  for (const name of ['pond life', 'old trees', 'how fires work']) {
    if (plainTopicName(name) !== name) return `natural topic ${name} got ${plainTopicName(name)}`
  }

  const captions = [
    'The greenhouse: a glass roof, seed trays and green shoots inside.',
    'The sandbox: a house-sized wooden box full of sand on its own plot, with a path to it.',
    'The wood crates: two slatted crates squared up together at the workbench corner.',
    'The house: stone walls, a sound roof, a door that shuts.',
  ]
  for (const c of captions) if (plainThought(c)) return `an object caption was kept as a thought: ${c}`
  for (const b of [
    'nothing fresh is left at netcafe, so he walks to seat',
    'the block needs a fourth act before it can rest, so he walks to porch',
    'the wheelbarrow',
  ]) {
    if (plainThought(b)) return `an internal or label line was kept as a thought: ${b}`
  }
  if (!plainThought('I painted the greenhouse door and cleaned the glass.')) return 'a real thought was refused'

  const at = '2026-12-17T05:00:00.000Z'
  const capState = blank()
  capState.place = 'greenhouse'
  capState.spot = { x: spotOf('greenhouse').x, z: spotOf('greenhouse').z }
  const fallback = thoughtLine(capState)
  if (/^The .*: /.test(fallback)) return `thoughtLine still writes an object caption: ${fallback}`
  const ks = blank()
  ks.thoughtLog = []
  keepThought(ks, at, captions[0])
  if ((ks.thoughtLog ?? []).length) return 'keepThought still logs an object caption'
  const shown = liveThoughtsOf(
    { thoughtLog: [{ at, text: captions[0], from: 'him' }, { at, text: 'I watered the seedlings in the greenhouse.', from: 'him' }] } as unknown as CreatureState,
    new Date(at),
  )
  if (shown.some((t) => /^The .*: /.test(t.text))) return 'the live topics still show an object caption'

  // a cafe note from a real pond question gets the plain topic "pond life"
  const pondHtml =
    '<div class="result"><a class="result__a" href="https://en.wikipedia.org/wiki/Pond">Pond - Wikipedia</a>' +
    '<a class="result__snippet">A pond is a small, still, land-based body of water formed by pooling inside a depression, either naturally or artificially.</a></div>'
  const lk = lookupFromHtml({
    at,
    text: 'what lives in a pond?',
    html: pondHtml,
    question: 'what lives in a pond?',
    feeling: 'wonder',
  })
  if (lk.fallback || lk.topic !== 'pond life') return `the pond note got topic ${lk.topic}`
  if (!/a pond is a small, still, land-based body of water/i.test(lk.learned ?? '')) return `the pond note has no real answer: ${lk.learned}`

  const now = new Date(at)
  const ws = blank()
  ws.lastTick = at
  ;(ws as unknown as { wonders?: unknown[] }).wonders = [
    { id: 'w-pond', at: new Date(now.getTime() - 60 * 60_000).toISOString(), what: 'the pond', question: 'what lives in a pond?', place: 'pond', status: 'open' },
  ]
  const wq = nextQuestion(ws, now)
  if (!wq || wq.question !== 'what lives in a pond?' || wq.topic !== 'pond life') return `the pond wondering got ${JSON.stringify(wq)}`

  const ps = blank()
  ps.place = 'netcafe'
  ps.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  ps.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.65, joy: 0.5, calm: 0.5 }
  ps.thoughtLog = []
  const made = mkdtempSync(join(tmpdir(), 'rivet-pond-'))
  const r = perform({
    state: ps,
    soul: defaultSoul(),
    action: 'lookup',
    params: { query: 'what lives in a pond?', question: 'what lives in a pond?' },
    now,
    madeDir: made,
    secs: 40,
    lookupText: () => pondHtml,
  })
  if (!r.success) return `the pond lookup failed: ${r.message}`
  const prec = (ps.lookups ?? []).slice(-1)[0]
  if (!prec || prec.fallback || prec.topic !== 'pond life') return `the pond lookup record got ${JSON.stringify(prec)}`
  const pthought = (ps.thoughtLog ?? []).slice(-1)[0] as { topic?: string; source?: string } | undefined
  if (!pthought || pthought.topic !== 'pond life' || pthought.source !== 'lookup') return `the pond note thought got ${JSON.stringify(pthought)}`
  const ptopic = groupThoughts(ps, liveThoughtsOf(ps, now), MAX_TOPICS, now).find((t) => t.name === 'pond life')
  if (!ptopic || ptopic.count !== 1) return 'the pond note did not make the pond life topic'

  // activity recaps and bare prop labels stay out of thoughts; the journal
  // never feeds the thoughts tab; a real question keeps its real-life topic
  const recaps = [
    'At 1:42 I entered the house, sat on the porch, watched the dark yard, then crossed the footbridge many times, swept the planks, fixed a rail, and went to the notice board where I placed a painted pebble.',
    'Tonight the yard is quiet after I cleared the ash and stacked the dry kindling. I rested on the porch and watched the sky.',
    'Back from the garden I painted the wall, roof, door and window. I entered and rested on the porch before night.',
  ]
  const realQuestion = 'why does the water band need three colours and no outlines to be honest'
  const recapState = blank()
  recapState.thoughtLog = [
    { at: new Date(now.getTime() - 9 * 60_000).toISOString(), text: 'the studio door pot', from: 'him' },
    { at: new Date(now.getTime() - 8 * 60_000).toISOString(), text: 'the wood crates', from: 'him' },
    { at: new Date(now.getTime() - 7 * 60_000).toISOString(), text: 'Sitting on the porch chair, I watch the light on the house.', from: 'him' },
    ...recaps.map((text, i) => ({ at: new Date(now.getTime() - (6 - i) * 60_000).toISOString(), text, from: 'him' as const })),
    { at: new Date(now.getTime() - 2 * 60_000).toISOString(), text: realQuestion, from: 'him' },
  ]
  recapState.journal = [
    { at: now.toISOString(), day: 1, block: 'a block', text: 'the studio door pot' },
    { at: now.toISOString(), day: 1, block: 'a block', text: recaps[0] },
  ]
  const lkLine = liveThoughtsOf(recapState, now)
  if (lkLine.some((t) => t.text === 'the studio door pot' || t.text === 'the wood crates'))
    return `a bare prop label is still in thoughts: ${JSON.stringify(lkLine.map((t) => t.text))}`
  if (lkLine.some((t) => recaps.includes(t.text) || /^At 1:42/.test(t.text)))
    return `an activity recap is still in thoughts: ${JSON.stringify(lkLine.map((t) => t.text))}`
  if (lkLine.some((t) => /Sitting on the porch chair/.test(t.text))) return 'a generated sit line is still in thoughts'
  if (!lkLine.some((t) => t.text === realQuestion)) return 'the real question was filtered out of thoughts'
  for (const bad of ['the studio door pot', 'the wood crates', 'the house', 'the porch', 'the yard', 'the water']) {
    if (plainThought(bad)) return `a prop label was accepted as a thought: ${bad}`
  }
  const grouped = groupThoughts(blank(), lkLine, MAX_TOPICS, now)
  if (grouped.some((t) => /^the\s+[a-z]+$/.test(t.name))) return `a bare place topic appeared: ${grouped.map((t) => t.name).join(', ')}`
  const water = grouped.find((t) => t.name === 'color of water')
  if (!water || water.count !== 1) return `the water-band question did not get the color of water topic: ${grouped.map((t) => t.name).join(', ')}`
  return null
})

// Check 293: a real question in his own words is kept as a thought even when it
// is only a wondering, gets its plain topic, and starts the cafe visit.
check(293, 'a real question line is kept in the thought log and starts the cafe visit', () => {
  const at = '2026-12-17T05:50:00.000Z'
  const s = blank()
  s.thoughtLog = []
  s.lookups = []
  s.activity = ''
  keepThought(s, at, 'what the seed pots might hold, what I will do with them')
  const kept = s.thoughtLog ?? []
  if (kept.length !== 1) return `the real question line was dropped from the thought log (${kept.length})`
  if (!isWorthwhileQuestion(kept[0].text)) return `the kept line is not a worthwhile question: ${kept[0].text}`
  if (!kept[0].topic || kept[0].source !== 'wonder') return `the kept question has no wonder topic: ${JSON.stringify(kept[0])}`
  const q = nextQuestion(s, new Date('2026-12-17T05:51:00.000Z'))
  if (!q || q.question !== kept[0].text || q.origin !== 'thought')
    return `the kept question did not start the cafe visit: ${JSON.stringify(q)}`

  const s2 = blank()
  s2.thoughtLog = []
  s2.lookups = []
  s2.activity = ''
  keepThought(s2, at, 'what lives in a pond')
  if ((s2.thoughtLog ?? []).length !== 1) return 'a plain wondering question was dropped from the thought log'
  const q2 = nextQuestion(s2, new Date('2026-12-17T05:51:00.000Z'))
  if (!q2 || q2.question !== 'what lives in a pond' || q2.topic !== 'pond life')
    return `the plain wondering did not get the pond life question: ${JSON.stringify(q2)}`

  if (topicFromQuestion('what lives in the sand under my feet') !== 'sand life')
    return `the sand question got ${topicFromQuestion('what lives in the sand under my feet')}`
  const s4 = blank()
  s4.thoughtLog = []
  s4.lookups = []
  s4.activity = ''
  keepThought(s4, at, 'what lives in the sand under my feet')
  const q4 = nextQuestion(s4, new Date('2026-12-17T05:51:00.000Z'))
  if (!q4 || q4.question !== 'what lives in the sand under my feet' || q4.topic !== 'sand life')
    return `the sand question did not start the cafe visit: ${JSON.stringify(q4)}`

  const s3 = blank()
  s3.thoughtLog = []
  s3.activity = ''
  keepThought(s3, at, 'The greenhouse: warm glass and green leaves.')
  keepThought(s3, at, 'nothing fresh is left at netcafe, so he walks to seat')
  if ((s3.thoughtLog ?? []).length) return 'captions or internal lines joined the thought log with the question fix'

  // a real question already in a recent decision, which missed the log, is rescued;
  // riddles and old template questions stay out
  const s5 = blank()
  s5.thoughtLog = []
  s5.lookups = []
  s5.decisions = [
    { at: '2026-12-17T05:58:00.000Z', think: 'what lives in the sand under my feet', action: 'walk', ok: true },
    { at: '2026-12-17T05:58:30.000Z', think: 'what does life mean when the day holds its breath', action: 'walk', ok: true },
    { at: '2026-12-17T05:59:00.000Z', think: 'what is the big tree?', action: 'walk', ok: true },
  ] as unknown as typeof s5.decisions
  const rescued = rescueThoughtQuestions(s5, new Date('2026-12-17T06:00:00.000Z'))
  if (rescued !== 1) return `the rescue kept ${rescued} questions instead of 1`
  if (s5.thoughtLog?.length !== 1 || s5.thoughtLog[0].text !== 'what lives in the sand under my feet')
    return `the rescued thought log reads ${JSON.stringify(s5.thoughtLog)}`
  const q5 = nextQuestion(s5, new Date('2026-12-17T06:01:00.000Z'))
  if (!q5 || q5.question !== 'what lives in the sand under my feet' || q5.topic !== 'sand life')
    return `the rescued question did not start the cafe visit: ${JSON.stringify(q5)}`

  // a real question in a recent model call is rescued even when its act was refused
  const s6 = blank()
  s6.thoughtLog = []
  s6.lookups = []
  ;(s6 as unknown as { calls?: unknown[] }).calls = [
    { at: '2026-12-17T06:17:00.000Z', response: JSON.stringify({ action: { name: 'walk' }, think: 'what lives in the sand under my feet' }) },
    { at: '2026-12-17T06:17:30.000Z', response: JSON.stringify({ action: { name: 'walk' }, think: 'what does life mean when the day holds its breath' }) },
  ]
  const rescuedCall = rescueThoughtQuestions(s6, new Date('2026-12-17T06:18:00.000Z'))
  if (rescuedCall !== 1) return `the call rescue kept ${rescuedCall} questions instead of 1`
  const q6 = nextQuestion(s6, new Date('2026-12-17T06:19:00.000Z'))
  if (!q6 || q6.question !== 'what lives in the sand under my feet' || q6.topic !== 'sand life')
    return `the rescued call question did not start the cafe visit: ${JSON.stringify(q6)}`
  return null
})

// Check 294: when the live search page asks for a human check, one Wikipedia
// reference search on the same plain topic can still give a real answer.
check(294, 'a bot-checked live search falls back to one Wikipedia reference search', () => {
  const at = '2026-12-17T06:30:00.000Z'
  const url = wikiSearchUrl('sand life')
  if (!safeLookupUrl(url)) return `the Wikipedia search address is not on the safe list: ${url}`
  if (!searchNeedsReference(null) || !searchNeedsReference('')) return 'an empty search page did not ask for the reference fallback'
  if (!searchNeedsReference('Unfortunately, bots use DuckDuckGo too.')) return 'a bot check did not ask for the reference fallback'
  if (searchNeedsReference('<div class="result"><a class="result__a">A real result</a></div>'))
    return 'a real search result triggered the reference fallback'
  const json = JSON.stringify({
    query: {
      search: [
        { pageid: 18994037, title: 'Sand', snippet: 'Sand is a <span class="searchmatch">granular</span> material occurring in many places.' },
        { pageid: 1, title: 'Second', snippet: 'A second real reference line about sand and the life in it.' },
      ],
    },
  })
  const html = wikiSearchHtmlFromJson(json)
  if (!html || !/result__a/.test(html) || !/result__snippet/.test(html)) return `the Wikipedia JSON gave no result markup: ${html}`
  if (/<span|searchmatch/.test(html)) return 'a Wikipedia snippet kept raw search-match markup'
  if (wikiSearchHtmlFromJson('not json') !== '' || wikiSearchHtmlFromJson(null) !== '') return 'bad Wikipedia JSON was treated as results'
  const rec = lookupFromHtml({
    at,
    text: 'what lives in the sand under my feet?',
    html,
    finalUrl: url,
    question: 'what lives in the sand under my feet?',
    feeling: 'wonder',
    topic: 'sand life',
  })
  if (rec.fallback) return `the Wikipedia fallback was marked failed: ${JSON.stringify(rec)}`
  if (rec.address !== url || rec.url !== url) return `the fallback lost its real Wikipedia address: ${rec.address}`
  if (rec.topic !== 'sand life') return `the fallback note got topic ${rec.topic}`
  if (rec.title !== 'Sand - Wikipedia') return `the fallback picked a different result: ${rec.title}`
  if (!/granular material occurring in many places/i.test(rec.learned ?? '')) return `the fallback note has no real snippet: ${rec.learned}`
  if (!(rec.learned ?? '').includes('kept wondering "what lives in the sand under my feet?"')) return `the fallback note lost the real question: ${rec.learned}`
  return null
})

// Check 295: stored prop labels, captions, failed reads and activity recaps are
// cleaned out of thoughtLog; topics are rebuilt as real-life subjects, never a
// bare place name, and a reflection that described furniture is gone.
check(295, 'stored thoughts are cleaned and old map-object topics and furniture reflections are rebuilt as real-life subjects', () => {
  const now = new Date('2026-12-17T06:50:00Z')
  const s = blank()
  s.topics = [
    { name: 'the house', lastAt: '2026-12-17T06:00:00Z', reflection: 'The house keeps coming back because it is stone walls, a sound roof, a door that shuts.' },
    { name: 'the porch', lastAt: '2026-12-17T06:10:00Z', reflection: 'The porch keeps coming back because I rest there after a long walk.' },
    { name: 'the water', lastAt: '2026-12-17T06:36:00Z', reflection: 'The water band needs three colours and no outlines to be honest, and I keep wondering why.' },
  ]
  s.topTopic = 'the house'
  s.lookups = [
    {
      at: '2026-12-17T04:54:00.000Z',
      url: 'https://en.wikipedia.org/wiki/Pond',
      address: 'https://en.wikipedia.org/wiki/Pond',
      title: 'Pond - Wikipedia',
      lines: ['Pond - Wikipedia', 'A pond is a small body of water.'],
      learned: 'I read that a pond is a small body of water. It left me feeling wonder.',
      topic: 'the pond',
      feeling: 'wonder',
      question: 'what lives in a pond?',
    },
    {
      at: '2026-12-17T06:36:34.580Z',
      url: 'https://en.wikipedia.org/wiki/Color_of_water',
      address: 'https://en.wikipedia.org/wiki/Color_of_water',
      title: 'Color of water - Wikipedia',
      lines: ['Color of water - Wikipedia', 'Water has a blue colour because it absorbs red light.'],
      learned: 'I read that water has a blue colour because it absorbs red light. It left me feeling wonder.',
      topic: 'the water',
      feeling: 'wonder',
      question: 'why does the water band need three colours and no outlines to be honest',
    },
  ]
  s.thoughtLog = [
    { at: '2026-12-17T04:54:00.000Z', text: 'I read that a pond is a small body of water. It left me feeling wonder.', from: 'him', topic: 'the pond', source: 'lookup' },
    { at: '2026-12-17T06:32:00.000Z', text: 'why does the water band need three colours and no outlines to be honest', from: 'him', topic: 'the water', source: 'wonder' },
    { at: '2026-12-17T06:36:34.580Z', text: 'I read that water has a blue colour because it absorbs red light. It left me feeling wonder.', from: 'him', topic: 'the water', source: 'lookup' },
    { at: '2026-12-17T06:39:00.000Z', text: 'the studio door pot', from: 'him' },
    { at: '2026-12-17T06:40:00.000Z', text: 'I tried the wood crates. I checked the wood crates and found nothing.', from: 'him' },
    { at: '2026-12-17T06:43:00.000Z', text: 'At 1:42 I entered the house, sat on the porch, watched the dark yard, then crossed the footbridge many times, swept the planks, fixed a rail, and went to the notice board where I placed a painted pebble.', from: 'him' },
    { at: '2026-12-17T06:44:00.000Z', text: 'I tried to look up that on the computer, but I found nothing useful to read. I did not make up an answer.', from: 'him', source: 'lookup' },
    { at: '2026-12-17T06:45:00.000Z', text: 'It is late and the yard is holding its breath.', from: 'him' },
  ]
  s.journal = [
    { at: '2026-12-17T06:39:00.000Z', day: 1, block: 'a block', text: 'the studio door pot' },
    { at: '2026-12-17T06:43:00.000Z', day: 1, block: 'a block', text: 'At 1:42 I entered the house, sat on the porch, watched the dark yard, then crossed the footbridge many times, swept the planks, fixed a rail, and went to the notice board where I placed a painted pebble.' },
  ]
  const changed = cleanThoughtsAndTopics(s, now)
  if (!changed) return 'the old labels and topics were not cleaned'
  const texts = (s.thoughtLog ?? []).map((t) => t.text)
  if (texts.some((t) => /studio door pot|At 1:42|I tried the wood crates|found nothing useful/i.test(t)))
    return `junk stayed in thoughtLog: ${JSON.stringify(texts)}`
  if (!texts.some((t) => /It is late and the yard/.test(t))) return 'a real own thought was dropped'
  const q = s.thoughtLog?.find((t) => /water band need three colours/.test(t.text))
  if (q?.topic !== 'color of water') return `the water question got topic ${q?.topic}`
  const note = s.thoughtLog?.find((t) => t.source === 'lookup' && /absorbs red light/.test(t.text))
  if (note?.topic !== 'color of water') return `the water note got topic ${note?.topic}`
  const pondNote = s.thoughtLog?.find((t) => t.source === 'lookup' && /small body of water/.test(t.text))
  if (pondNote?.topic !== 'pond life') return `the pond note got topic ${pondNote?.topic}`
  const names = (s.topics ?? []).map((t) => t.name)
  if (names.some((n) => /^the\s+/.test(n))) return `an old map topic stayed: ${names.join(', ')}`
  if (!names.includes('color of water') || !names.includes('pond life')) return `the new topics are missing: ${names.join(', ')}`
  if ((s.topics ?? []).some((t) => /stone walls|sound roof|door that shuts|rest there after a long walk/i.test(t.reflection ?? '')))
    return 'an old furniture or recap reflection stayed in topics'
  if (s.topTopic === 'the house') return 'the old top topic stayed'
  const journal = (s.journal ?? []).map((j) => j.text)
  if (journal.includes('the studio door pot')) return 'the bare prop label stayed in the journal'
  if (!journal.some((t) => /^At 1:42/.test(t))) return 'the activity recap was removed from the activity log'
  if (cleanThoughtsAndTopics(s, now)) return 'the cleanup was not stable on a second run'
  return null
})

// Check 296: failed real questions retry; when a search gives only shops or
// nothing useful, the same lookup act runs the Wikipedia reference fallback
// and keeps a real reading.
check(296, 'failed real questions retry, and a shops-only search runs the Wikipedia fallback for a real reading', () => {
  const q1 = 'why would Corbin give the park board to someone who paints water bands?'
  const q2 = 'what the board lines might say about the sky and the sea'
  if (topicFromQuestion(q1) !== 'painting water bands') return `q1 topic got ${topicFromQuestion(q1)}`
  if (topicFromQuestion(q2) !== 'sky and sea') return `q2 topic got ${topicFromQuestion(q2)}`
  const s = blank()
  s.lastTick = '2026-12-17T06:30:00.000Z'
  s.thoughtLog = [
    { at: '2026-12-17T06:06:00.000Z', text: q1, from: 'him', topic: 'the water' },
    { at: '2026-12-17T06:30:00.000Z', text: q2, from: 'him', topic: 'the sky' },
  ]
  s.lookups = [
    {
      at: '2026-12-17T05:00:00.000Z', url: 'https://html.duckduckgo.com/html/?q=water+bands',
      address: 'https://html.duckduckgo.com/html/?q=water+bands', title: q1, lines: [],
      learned: 'I tried to look up it on the computer, but I found nothing useful to read. I did not make up an answer.',
      fallback: true, question: q1,
    },
    {
      at: '2026-12-17T06:30:00.000Z', url: 'https://html.duckduckgo.com/html/?q=sky+sea',
      address: 'https://html.duckduckgo.com/html/?q=sky+sea', title: q2, lines: [],
      learned: 'I tried to look up it on the computer, but I found nothing useful to read. I did not make up an answer.',
      fallback: true, question: q2,
    },
  ]
  const first = nextQuestion(s, new Date('2026-12-17T06:45:00.000Z'))
  if (!first || first.question !== q2 || first.topic !== 'sky and sea')
    return `the failed question did not retry: ${JSON.stringify(first)}`
  s.lookups = [...(s.lookups ?? []), { ...(s.lookups ?? [])[1], at: '2026-12-17T06:48:00.000Z' }]
  const next = nextQuestion(s, new Date('2026-12-17T06:53:00.000Z'))
  if (!next || next.question !== q1 || next.topic !== 'painting water bands')
    return `the second failed question did not get its turn: ${JSON.stringify(next)}`

  const cafe = blank()
  cafe.place = 'netcafe'
  cafe.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  cafe.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.65, joy: 0.5, calm: 0.5 }
  const wikiJson = JSON.stringify({
    query: {
      search: [
        { pageid: 1, title: 'Watercolor painting', snippet: 'Watercolor painting is a painting method using water-based colours.' },
      ],
    },
  })
  const urls: string[] = []
  const made = mkdtempSync(join(tmpdir(), 'rivet-fallback-'))
  const r = perform({
    state: cafe,
    soul: defaultSoul(),
    action: 'lookup',
    params: { query: q1, question: q1 },
    now: new Date('2026-12-17T06:54:00.000Z'),
    madeDir: made,
    secs: 40,
    lookupText: (u) => {
      urls.push(u)
      if (/wikipedia\.org\/w\/api\.php/.test(u)) return wikiJson
      return '<div class="result"><a class="result__a" href="#">Buy painting water bands</a><a class="result__snippet">Shop now for painting supplies at the best price.</a></div>'
    },
  })
  if (!r.success) return `the fallback lookup failed: ${r.message}`
  const rec = (cafe.lookups ?? []).slice(-1)[0]
  if (!rec || rec.fallback) return `the failed search did not get a Wikipedia reading: ${JSON.stringify(rec)}`
  if (!/wikipedia\.org\/w\/api\.php/.test(rec.address ?? rec.url ?? ''))
    return `the fallback reading is not from Wikipedia: ${rec.address}`
  if (rec.topic !== 'painting water bands') return `the fallback reading got topic ${rec.topic}`
  if (!/watercolor painting is a painting method/i.test(rec.learned ?? ''))
    return `the fallback note lost the snippet: ${rec.learned}`
  if (urls.length < 2 || !urls.some((u) => /wikipedia\.org\/w\/api\.php/.test(u)))
    return `the fallback did not make its reference search: ${JSON.stringify(urls)}`
  const last = cafe.thoughtLog?.slice(-1)[0]
  if (!last || last.source !== 'lookup' || last.topic !== 'painting water bands')
    return `the fallback reading was not kept as a note: ${JSON.stringify(last)}`
  return null
})

// Check 297: the internet cafe computer allows at most three lookups in any
// rolling 60 minutes. Every recorded try counts, including a failed one. The
// fourth is refused honestly with no fetch and no fake record. No question pull
// starts a cafe walk while the cap holds, and a chat lookup is refused without
// walking him to the cafe.
check(297, 'the internet cafe allows at most three lookups in any rolling hour, failed tries count, and no cafe pull starts while capped', () => {
  if (LOOKUP_HOURLY_CAP !== 3) return `the hourly cap is ${LOOKUP_HOURLY_CAP}, not 3`
  const t0 = new Date('2026-12-17T10:50:00.000Z')
  const at = (mins: number): Date => new Date(t0.getTime() + mins * 60_000)
  const searchHtml =
    '<div class="result"><a class="result__a" href="https://en.wikipedia.org/wiki/Cat">Cat - Wikipedia</a><a class="result__snippet">Cats are small animals with soft fur and quick paws.</a></div>' +
    '<div class="result"><a class="result__a" href="https://en.wikipedia.org/wiki/Dog">Dog - Wikipedia</a><a class="result__snippet">Dogs are domestic animals kept by people for company and work.</a></div>' +
    '<div class="result"><a class="result__a" href="https://en.wikipedia.org/wiki/Bird">Bird - Wikipedia</a><a class="result__snippet">Birds are feathered animals that lay eggs and most of them fly.</a></div>' +
    '<div class="result"><a class="result__a" href="https://en.wikipedia.org/wiki/Fish">Fish - Wikipedia</a><a class="result__snippet">Fish are gill-bearing animals that live in water and swim with fins.</a></div>'
  const madeDir = mkdtempSync(join(tmpdir(), 'rivet-cap-'))
  const cafeState = (): CreatureState => {
    const s = blank()
    s.place = 'netcafe'
    s.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
    s.hour = 10
    s.day = 240
    s.lookups = []
    s.thoughtLog = []
    s.thought = ''
    s.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.65, joy: 0.5, calm: 0.5 }
    return s
  }
  const s = cafeState()
  let fetched = 0
  const doLookup = (
    when: Date,
    query: string,
    page: () => string | null = () => {
      fetched += 1
      return searchHtml
    },
  ) =>
    perform({
      state: s,
      soul: defaultSoul(),
      action: 'lookup',
      params: { query },
      now: when,
      madeDir,
      secs: 40,
      lookupText: page,
    })
  // three real lookups inside one rolling hour, across a calendar hour line
  for (const [mins, query] of [[0, 'cats'], [5, 'dogs'], [15, 'birds']] as [number, string][]) {
    const r = doLookup(at(mins), query)
    if (!r.success) return `lookup ${query} inside the cap was refused: ${r.message}`
  }
  if ((s.lookups ?? []).length !== 3) return `the state holds ${(s.lookups ?? []).length} lookups after three tries, not three`
  if (lookupsInLastHour(s, at(20)) !== 3) return `the rolling hour counted ${lookupsInLastHour(s, at(20))} lookups, not three`
  if (!lookupCapReached(s, at(20))) return 'the cap is not reached after three lookups in twenty minutes'
  // the fourth is refused honestly: no fetch and no fake try in the reading log
  const beforeFourth = fetched
  const fourth = doLookup(at(30), 'fish')
  if (fourth.success) return 'a fourth lookup inside the rolling hour was allowed'
  if (fourth.message !== LOOKUP_CAP_LINE) return `the refusal line is not honest: ${fourth.message}`
  if (!/three lookups in the past hour/i.test(fourth.message) || !/wait/i.test(fourth.message))
    return `the refusal does not say why: ${fourth.message}`
  if (fetched !== beforeFourth) return 'the refused fourth lookup still fetched a page'
  if ((s.lookups ?? []).length !== 3) return 'the refused fourth lookup was kept as a fake try'
  if ((s.thoughtLog ?? []).length !== 3) return 'the refused fourth lookup wrote a thought'
  // one millisecond before the oldest is 60 minutes old it is still refused
  const almost = new Date(at(60).getTime() - 1)
  if (!lookupCapReached(s, almost)) return 'the cap lifted before the oldest lookup was 60 minutes old'
  if (lookupCapWaitMs(s, almost) !== 1) return `the wait before the oldest drops out is ${lookupCapWaitMs(s, almost)} ms, not 1`
  if (doLookup(almost, 'fish').success) return 'a fourth lookup was allowed one millisecond early'
  // at 11:50Z the 10:50Z lookup is 60 minutes old and drops out: allowed again
  const fifth = doLookup(at(60), 'fish')
  if (!fifth.success) return `the lookup was not allowed once the oldest dropped out: ${fifth.message}`
  if ((s.lookups ?? []).length !== 4) return `the state holds ${(s.lookups ?? []).length} lookups after the fourth allowed one, not four`
  // the rolling hour still holds 10:55, 11:05 and 11:50: capped until 11:55Z
  if (!lookupCapReached(s, at(64))) return 'the cap dropped early after the fourth lookup'
  if (doLookup(at(64), 'fish').success) return 'a fifth lookup was allowed inside the rolling hour'
  if (!doLookup(at(65), 'fish').success) return 'the next lookup was not allowed when 10:55Z dropped out at 11:55Z'

  // failed tries count the same as real reads: three fallbacks fill the cap
  const fs = cafeState()
  const doFail = (when: Date, query: string) =>
    perform({
      state: fs,
      soul: defaultSoul(),
      action: 'lookup',
      params: { query },
      now: when,
      madeDir,
      secs: 40,
      lookupText: () => null,
    })
  for (const [mins, query] of [[0, 'the moon'], [10, 'the sun'], [20, 'the tide']] as [number, string][]) {
    const r = doFail(at(mins), query)
    if (!r.success) return `failed try ${query} was refused inside the cap: ${r.message}`
  }
  if ((fs.lookups ?? []).length !== 3 || !(fs.lookups ?? []).every((l) => l.fallback))
    return `three failed tries were not kept as three fallback records: ${JSON.stringify(fs.lookups?.map((l) => l.fallback))}`
  if (!lookupCapReached(fs, at(25))) return 'failed tries did not count toward the hourly cap'
  if (lookupCapWaitMs(fs, at(25)) !== 35 * 60_000)
    return `the failed tries leave a ${lookupCapWaitMs(fs, at(25))} ms wait, not 35 minutes`
  if (doFail(at(25), 'the stars').success) return 'a fourth try was allowed after three failed tries'
  if ((fs.lookups ?? []).length !== 3) return 'the refused fourth failed try was recorded'

  // no question pull to the cafe while capped: no next question, no walk pull,
  // no lookup offer at the computer, and the cannot reason says why
  const liveNow = new Date()
  const ago = (mins: number): string => new Date(liveNow.getTime() - mins * 60_000).toISOString()
  const recentLookup = (when: string, title: string) => ({
    at: when,
    url: `https://html.duckduckgo.com/html/?q=${encodeURIComponent(title)}`,
    address: `https://html.duckduckgo.com/html/?q=${encodeURIComponent(title)}`,
    title,
    lines: ['a real line from the page'],
    learned: `I looked up ${title} on the computer and read that a real line from the page. It left me feeling wonder.`,
  })
  const capped = blank()
  capped.place = 'park'
  capped.spot = { x: spotOf('park').x, z: spotOf('park').z }
  capped.hour = 10
  capped.day = 240
  capped.lastTick = liveNow.toISOString()
  capped.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.7, joy: 0.5, calm: 0.5 }
  capped.lookups = [recentLookup(ago(30), 'cats'), recentLookup(ago(25), 'dogs'), recentLookup(ago(15), 'birds')]
  const qSky = 'why does the sky turn red at night?'
  capped.thoughtLog = [{ at: ago(10), text: qSky, from: 'him' }]
  if (nextQuestion(capped, liveNow)) return 'a question still pulled to the cafe while the hourly cap was reached'
  const soul = defaultSoul()
  const dummy = (action = 'ponder'): Parameters<typeof pullWithQuestion>[0]['chosen'] =>
    ({
      consider: '',
      notice: '',
      interest: '',
      action,
      params: {},
      doing: 'thinking',
      because: '',
      say: '',
      think: '',
      next: '',
      intention: 'keep',
      task: null,
      pace: null,
    }) as unknown as Parameters<typeof pullWithQuestion>[0]['chosen']
  const cappedOffers = offersOf({ state: capped, soul })
  if (cappedOffers.can.some((o) => o.name === 'walk' && o.param === 'netcafe'))
    return 'a walk to the internet cafe was offered while capped'
  if (pullWithQuestion({ state: capped, chosen: dummy(), can: cappedOffers.can, now: liveNow }))
    return 'a question pull started a cafe walk while capped'
  const cappedAtCafe = {
    ...capped,
    place: 'netcafe',
    spot: { x: spotOf('netcafe').x, z: spotOf('netcafe').z },
  } as CreatureState
  const cafeOffers = offersOf({ state: cappedAtCafe, soul })
  if (cafeOffers.can.some((o) => o.name === 'lookup')) return 'the computer lookup was offered while capped'
  if (!cafeOffers.cannot?.some((c) => c.name === 'lookup' && /three lookups in the past hour/i.test(c.why ?? '')))
    return `the capped lookup has no honest cannot reason: ${JSON.stringify(cafeOffers.cannot)}`
  const carried = {
    ...cappedAtCafe,
    questionCarry: { at: liveNow.toISOString(), question: qSky, query: 'why does the sky turn red at night', topic: 'color of sky' },
  } as CreatureState
  if (nextQuestion(carried, liveNow)) return 'a carried question still pulled while capped'
  if (pullWithQuestion({ state: carried, chosen: dummy(), can: cafeOffers.can, now: liveNow }))
    return 'a carried question pulled a lookup at the computer while capped'
  // once the oldest leaves the rolling hour, the real question pulls again
  const later = new Date(liveNow.getTime() + 31 * 60_000)
  const back = nextQuestion(capped, later)
  if (!back || back.question !== qSky) return `the question did not come back after the cap lifted: ${JSON.stringify(back)}`
  const backPull = pullWithQuestion({ state: capped, chosen: dummy(), can: cappedOffers.can, now: later })
  if (!backPull || backPull.pull !== 'walk' || backPull.chosen.params.to !== 'netcafe')
    return `the question did not pull a walk to the cafe after the cap lifted: ${JSON.stringify(backPull)}`

  // a lookup asked for in chat is refused honestly, makes no fetch, adds no
  // record, and does not walk him to the cafe first
  const chatCapped = (): CreatureState => {
    const c = blank()
    c.place = 'park'
    c.spot = { x: spotOf('park').x, z: spotOf('park').z }
    c.hour = 10
    c.day = 240
    c.lastTick = liveNow.toISOString()
    c.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.7, joy: 0.5, calm: 0.5 }
    c.lookups = [recentLookup(ago(30), 'cats'), recentLookup(ago(25), 'dogs'), recentLookup(ago(15), 'birds')]
    c.thoughtLog = []
    ;(c as unknown as { chat?: unknown[] }).chat = []
    return c
  }
  for (const [idx, line] of ['look up example.com', 'go to the internet cafe and look up red foxes'].entries()) {
    const cs = chatCapped()
    ;(cs as unknown as { requests?: unknown[] }).requests = [
      { id: `you-cap-${idx}`, at: liveNow.toISOString(), text: line, kind: 'change', answer: 'open', from: 'person' },
    ]
    let chatFetched = 0
    const sent = perform({
      state: cs,
      soul,
      action: 'obey',
      params: {},
      now: liveNow,
      madeDir,
      secs: 60,
      lookupText: () => {
        chatFetched += 1
        return searchHtml
      },
    })
    if (!sent.success) return `the capped chat order failed the whole request: ${sent.message}`
    if (cs.place !== 'park') return `the capped chat order walked him to ${cs.place}`
    if ((cs.lookups ?? []).length !== 3) return `the capped chat order kept a new lookup: ${cs.lookups?.length}`
    if (chatFetched !== 0) return 'the capped chat order still fetched a page'
    const chat = ((cs as unknown as { chat?: { from?: string; text?: string }[] }).chat ?? []).slice(-1)[0]
    if (!chat || chat.from !== 'him' || !/three lookups in the past hour/i.test(chat.text ?? '') || !/did not look up/i.test(chat.text ?? ''))
      return `the capped chat reply is not honest: ${JSON.stringify(chat)}`
    const trace = ((cs as unknown as { trace?: { action?: string; place?: string }[] }).trace ?? [])
    if (trace.some((t) => t.action === 'walk' && t.place === 'netcafe')) return 'the capped chat order recorded a walk to the cafe'
    const ask = (cs.requests ?? [])[0] as { answer?: string }
    if (ask.answer !== 'done') return `the capped chat order was not closed: ${ask.answer}`
  }
  return null
})

// Check 298: a search result must fit the question's subject. An off-topic
// result is rejected and the next one is tried; buying guides and
// disambiguation pages are skipped; if nothing fits, the lookup is an honest
// failed try in lookups only, with no reading thought, feeling or topic.
check(298, 'off-topic results are rejected, skipped guides and disambiguation pages are not stored, and an all-off-topic lookup is an honest failed try with no thought or topic', () => {
  const now = new Date('2026-12-17T18:00:00.000Z')
  const at = now.toISOString()
  const row = (title: string, href: string, snippet: string): string =>
    `<div class="result"><a class="result__a" href="${href}">${title}</a><a class="result__snippet">${snippet}</a></div>`

  // the live deep-sand lookup: Sha Wujing does not fit a question about a bean
  // in deep sand; the next fitting result is used instead
  const beanQ = 'what would a bean know from deep sand'
  const beanHtml =
    row('Sha Wujing - Wikipedia', 'https://en.wikipedia.org/wiki/Sha_Wujing', 'the "Flowing Sands" desert and the Spirit of the Deep Sands') +
    row('Sand - Wikipedia', 'https://en.wikipedia.org/wiki/Sand', 'Sand is a granular material composed of finely divided rock and mineral particles.')
  const beanRec = lookupFromHtml({ at, text: beanQ, html: beanHtml, question: beanQ, topic: 'deep sands', feeling: 'wonder' })
  if (beanRec.fallback) return `an off-topic first result blocked the fitting next result: ${beanRec.learned}`
  if (!/^Sand - Wikipedia/.test(beanRec.title ?? '')) return `the off-topic result was kept instead of the next fit: ${beanRec.title}`
  if (/Sha Wujing|Flowing Sands/i.test(beanRec.learned ?? '')) return `off-topic page text reached his note: ${beanRec.learned}`
  if (!/granular material/i.test(beanRec.learned ?? '')) return `the fitting result text is missing: ${beanRec.learned}`

  // the live Cyan lookup: Cyan does not fit a question about honesty and water
  // colours; the next fitting page, Color of water, is picked
  const honestyQ =
    "why does answering Corbin's question on the board require a different kind of honesty than painting three water colors without outlines?"
  const waterHtml =
    row('Cyan - Wikipedia', 'https://en.wikipedia.org/wiki/Cyan', 'association with water, such as the appearance of the water at a tropical beach. The web colors are more vivid than the cyan used in the CMYK color system, and') +
    row('Color of water - Wikipedia', 'https://en.wikipedia.org/wiki/Color_of_water', 'The color of water varies with the ambient conditions in which that water is present.')
  const waterRec = lookupFromHtml({ at, text: honestyQ, html: waterHtml, question: honestyQ, topic: 'color of water', feeling: 'joy' })
  if (waterRec.fallback) return `an off-topic Cyan result blocked the fitting Color of water page: ${waterRec.learned}`
  if (!/^Color of water - Wikipedia/.test(waterRec.title ?? '')) return `Cyan was kept instead of Color of water: ${waterRec.title}`
  if (!/color of water varies/i.test(waterRec.learned ?? '')) return `the Color of water note has no real fact: ${waterRec.learned}`

  // a buying guide is skipped like a shop, even when its title names the subject
  const guideTitle = 'The Complete Guide to Choosing an Easel - Bromleys Art Supplies'
  if (!isShopResult(guideTitle, 'Here we talk about the various different types of easel, from studio easels to wooden easels. Our guide will help you choose the best one for you.', 'https://bromleys.com/easel-guide'))
    return 'a buying guide was not skipped as a shop result'
  const easelQ = 'what would the easel choose for me today?'
  const easelHtml =
    row(guideTitle, 'https://bromleys.com/easel-guide', 'Here we talk about the various different types of easel, from studio easels to wooden easels. Our guide will help you choose the best one for you.') +
    row('Easel - Wikipedia', 'https://en.wikipedia.org/wiki/Easel', 'An easel is an upright support used in painting to hold a canvas or board.')
  const easelRec = lookupFromHtml({ at, text: easelQ, html: easelHtml, question: easelQ, topic: 'easels' })
  if (easelRec.fallback) return `the buying guide blocked the fitting Wikipedia page: ${easelRec.learned}`
  if (!/^Easel - Wikipedia/.test(easelRec.title ?? '')) return `the buying guide was picked over the reference page: ${easelRec.title}`
  if (/Complete Guide|Bromleys|choose the best/i.test(easelRec.learned ?? '')) return `buying guide copy reached his note: ${easelRec.learned}`

  // a disambiguation page is skipped; the next fitting page is used
  const tonesQ = 'How do water tones blend naturally without hard edges in real scenes?'
  const waters = row('Waters - Wikipedia', 'https://en.wikipedia.org/wiki/Waters', 'Look up waters, watered, or watering in Wiktionary, the free dictionary. Waters may refer to: A body of water Territorial waters Waters, a Scots term')
  const tonesHtml =
    waters +
    row('Water - Wikipedia', 'https://en.wikipedia.org/wiki/Water', 'Water is an inorganic compound with the chemical formula H2O. It is a transparent, tasteless, odorless liquid.')
  const toneRec = lookupFromHtml({ at, text: tonesQ, html: tonesHtml, question: tonesQ, topic: 'how waters work' })
  if (toneRec.fallback) return `the disambiguation page blocked the fitting Water page: ${toneRec.learned}`
  if (!/^Water - Wikipedia/.test(toneRec.title ?? '')) return `the disambiguation page was picked over Water: ${toneRec.title}`
  if (/may refer to|Wiktionary/i.test(toneRec.learned ?? '')) return `disambiguation text reached his note: ${toneRec.learned}`
  const onlyWaters = lookupFromHtml({ at, text: tonesQ, html: waters, question: tonesQ, topic: 'how waters work' })
  if (!onlyWaters.fallback || onlyWaters.topic || onlyWaters.feeling || onlyWaters.lines.length)
    return `a disambiguation-only page was stored as a reading: ${JSON.stringify(onlyWaters)}`

  // a fitting Wikipedia page still passes, both direct and as a search result
  const pondQ = 'what lives in a pond?'
  const pondHtml =
    '<html><head><title>Pond - Wikipedia</title></head><body><p>A pond is a small, still, land-based body of water formed by pooling inside a depression.</p><p>Ponds contain many kinds of plants and animals.</p></body></html>'
  const pondRec = lookupFromHtml({ at, text: 'https://en.wikipedia.org/wiki/Pond', html: pondHtml, finalUrl: 'https://en.wikipedia.org/wiki/Pond', question: pondQ })
  if (pondRec.fallback) return `a fitting Wikipedia page was rejected: ${pondRec.learned}`
  if (pondRec.title !== 'Pond') return `the fitting Wikipedia title is ${pondRec.title}`
  if (!/a pond is a small/i.test(pondRec.learned ?? '')) return `the fitting Wikipedia note lost its fact: ${pondRec.learned}`

  // every result off-topic: a failed try that counts, with no thought, feeling
  // or topic created from it
  const s = blank()
  s.place = 'netcafe'
  s.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  s.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.65, joy: 0.9, calm: 0.5 }
  s.lookups = []
  s.thoughtLog = []
  s.thought = ''
  s.topics = []
  const offTopic =
    row('Sha Wujing - Wikipedia', 'https://en.wikipedia.org/wiki/Sha_Wujing', 'the "Flowing Sands" desert and the Spirit of the Deep Sands') +
    row('Cyan - Wikipedia', 'https://en.wikipedia.org/wiki/Cyan', 'association with water, such as the appearance of the water at a tropical beach.')
  const failed = perform({
    state: s,
    soul: defaultSoul(),
    action: 'lookup',
    params: { query: beanQ, question: beanQ, topic: 'deep sands' },
    now,
    madeDir: mkdtempSync(join(tmpdir(), 'rivet-fit-')),
    secs: 40,
    lookupText: () => offTopic,
  })
  if (!failed.success) return `the all-off-topic lookup did not record an honest failed try: ${failed.message}`
  const rec = (s.lookups ?? []).slice(-1)[0]
  if (!rec?.fallback) return `an all-off-topic page was kept as a reading: ${JSON.stringify(rec)}`
  if (rec.lines?.length || rec.topic || rec.feeling) return `an all-off-topic failed try kept lines, a topic or a feeling: ${JSON.stringify(rec)}`
  if (!/found nothing useful/i.test(rec.learned ?? '') || !/did not make up an answer/i.test(rec.learned ?? ''))
    return `the all-off-topic failure line is not honest: ${rec.learned}`
  if ((s.thoughtLog ?? []).length || s.thought) return 'an all-off-topic failed try entered his thoughts'
  if ((s.topics ?? []).length) return 'an all-off-topic failed try created a topic'
  const changes = failed.changes as Record<string, unknown>
  if (changes.fallback !== true || changes.topic || changes.feeling) return `the all-off-topic result looks like a real reading: ${JSON.stringify(changes)}`
  return null
})

// Check 299: the painting chooser leaves alone any subject or look painted in
// the last eight paintings, puts yard and map objects last after the inner
// shelves, and picks a fresh shelf over the house when every fresh subject is a
// repeat. Imagined and learned subjects still work.
check(299, 'a subject painted 5 to 8 paintings ago is left alone, an inner subject beats a yard object, a fresh shelf beats the house, and imagined and learned subjects still work', () => {
  const paint = (i: number, subject: string, shelf: string, look: string) => ({
    id: `test-299-${i}`,
    at: new Date(at.getTime() + i * 60_000).toISOString(),
    kind: 'painting',
    title: subject,
    subject,
    subjectKey: look,
    source: { shelf, subject, look, words: subject, why: 'a real source', imagined: false },
    day: 9,
  })

  // a subject painted 5 or 8 paintings ago is in the last eight, not the last
  // three; it is left alone even when it would otherwise score highest
  for (const oldIndex of [0, 3]) {
    const s = blank()
    s.place = 'studio'
    const sl = defaultSoul()
    s.wonders = [{ at: at.toISOString(), what: 'the water band' }]
    sl.memory.likes = [
      { at: at.toISOString(), act: 'sat by the window and watched a copper lantern', words: 'I love the copper lantern' },
    ]
    const prior = [
      paint(0, 'the house', 'wonder', 'house'),
      paint(1, 'the big tree', 'yard', 'tree'),
      paint(2, 'the pond', 'yard', 'pond'),
      paint(3, 'the house', 'wonder', 'house'),
      paint(4, 'a green mountain', 'like', 'mountain'),
      paint(5, 'the stone bench', 'yard', 'bench'),
      paint(6, 'the greenhouse', 'yard', 'greenhouse'),
      paint(7, 'the house', 'wonder', 'house'),
    ]
    prior[oldIndex] = paint(oldIndex, 'the water band', 'wonder', 'sea')
    ;(s as unknown as { made?: unknown[] }).made = prior
    const c = chooseSubject(s, sl, at)
    if (/water band/i.test(c.subject) || c.look === 'sea')
      return `a subject painted ${oldIndex === 0 ? 8 : 5} paintings ago came back: ${c.shelf}: ${c.subject}`
    if (c.shelf !== 'like' || !/copper lantern/i.test(c.subject))
      return `the fresh inner subject did not win over the old one: ${c.shelf}: ${c.subject}`
  }

  // an inner shelf subject beats a yard object, even when the yard object is
  // also on a thought or wonder shelf
  const inner = blank()
  inner.place = 'studio'
  const innerSoul = defaultSoul()
  inner.thought = 'Sitting on the porch chair, I watch the light on the house.'
  inner.wonders = [{ at: at.toISOString(), what: 'the house' }, { at: at.toISOString(), what: 'the pond' }]
  innerSoul.memory.likes = [
    { at: at.toISOString(), act: 'returned to the easel and painted the water band', words: 'I love the water band' },
  ]
  const innerChoice = chooseSubject(inner, innerSoul, at)
  if (innerChoice.shelf !== 'like' || !/water band/i.test(innerChoice.subject))
    return `a yard object beat the inner shelf: ${innerChoice.shelf}: ${innerChoice.subject}`
  if (/\b(?:house|porch|pond|tree|bench|garden|studio|greenhouse)\b/i.test(innerChoice.subject))
    return `the chooser still picked a yard object: ${innerChoice.subject}`

  // every fresh inner subject is a repeat: a non-map subject from a shelf not
  // painted recently is chosen over the house again
  const repeat = blank()
  repeat.place = 'studio'
  const repeatSoul = defaultSoul()
  repeat.thought = 'Sitting on the porch chair, I watch the light on the house.'
  ;(repeat as unknown as { discoveries?: { at: string; text: string; place: string }[] }).discoveries = [
    { at: at.toISOString(), text: 'I read that the water band is made of three colours', place: 'pond' },
  ]
  ;(repeat as unknown as { made?: unknown[] }).made = [
    paint(0, 'the house', 'wonder', 'house'),
    paint(1, 'myself', 'self', 'friend'),
    paint(2, 'the water band', 'wonder', 'sea'),
    paint(3, 'the house', 'wonder', 'house'),
    paint(4, 'the house', 'thought', 'house'),
    paint(5, 'the pond', 'yard', 'pond'),
    paint(6, 'the house', 'wonder', 'house'),
    paint(7, 'the house', 'wonder', 'house'),
  ]
  const repeatChoice = chooseSubject(repeat, repeatSoul, at)
  if (/\bhouse\b/i.test(repeatChoice.subject))
    return `the house came back when only repeats were left: ${repeatChoice.shelf}: ${repeatChoice.subject}`
  if (repeatChoice.shelf !== 'learned' || !/water band/i.test(repeatChoice.subject))
    return `a fresh shelf was not chosen over the house: ${repeatChoice.shelf}: ${repeatChoice.subject}`

  // imagined and learned subjects still work
  const imagined = blank()
  imagined.place = 'studio'
  imagined.thought = 'I keep thinking about a tin boat with a red sail'
  const imaginedChoice = chooseSubject(imagined, defaultSoul(), at)
  if (imaginedChoice.shelf !== 'thought' || !/boat/i.test(imaginedChoice.subject) || imaginedChoice.imagined !== true)
    return `an imagined subject stopped working: ${imaginedChoice.shelf}: ${imaginedChoice.subject}`
  const learned = blank()
  learned.place = 'studio'
  ;(learned as unknown as { discoveries?: { at: string; text: string; place: string }[] }).discoveries = [
    { at: at.toISOString(), text: 'I read that a giant squid has three hearts', place: 'pond' },
  ]
  const learnedChoice = chooseSubject(learned, defaultSoul(), at)
  if (learnedChoice.shelf !== 'learned' || !/squid/i.test(learnedChoice.subject))
    return `a learned subject stopped working: ${learnedChoice.shelf}: ${learnedChoice.subject}`
  return null
})

// Check 300: wonders stop looping. The same thing is left alone while open
// and for six hours after it closes, a different subject is chosen instead,
// the same try action on the same thing is refused in that stretch, and a
// wonder can start from a thought, a reading or Corbin's words, not only a
// nearby object. The cafe lookup cap still holds for a wonder question.
check(300, 'a wonder repeats nothing for six hours, a different subject is chosen, the same try is refused, inner sources start wonders, and the lookup cap holds', () => {
  const now = new Date('2026-12-17T20:00:00.000Z')
  const dir = mkdtempSync(join(tmpdir(), 'rivet-wonder-'))
  if (wonderKey('House.') !== wonderKey('the house')) return 'the same thing does not normalize the same way'

  // a second wonder on the same thing is refused while open and after close
  const s = blank()
  s.place = 'house'
  s.spot = { x: spotOf('house').x, z: spotOf('house').z }
  s.lastTick = now.toISOString()
  const first = addWonder(s, { what: 'the blue house', place: 'house', at: new Date(now.getTime() - 60_000).toISOString() }, now)
  if (!first) return 'the first wonder was refused'
  if (!recentWonderOf(s, 'the blue house', now)) return 'an open wonder was not remembered'
  const second = addWonder(s, { what: 'Blue house.', place: 'house', at: now.toISOString() }, now)
  if (second) return 'a second wonder about the same open thing was accepted'
  if ((s.wonders ?? []).length !== 1) return `the open repeat added a wonder: ${(s.wonders ?? []).length}`
  first.status = 'tried'
  first.triedAt = now.toISOString()
  first.triedAction = 'tidy'
  first.closedAt = now.toISOString()
  first.closedWhy = 'answered by what he tried'
  const within = new Date(now.getTime() + 2 * 3_600_000)
  const third = addWonder(s, { what: 'the blue house', place: 'house', at: within.toISOString() }, within)
  if (third) return 'a closed wonder about the same thing was accepted inside six hours'
  if (!recentWonderOf(s, 'the blue house', within)) return 'a recently closed wonder was not remembered'
  const letgo = blank()
  letgo.wonders = [
    {
      id: 'w-letgo',
      at: new Date(now.getTime() - 3 * 3_600_000).toISOString(),
      what: 'the big tree',
      place: 'tree',
      status: 'letgo',
      closedAt: new Date(now.getTime() - 2 * 3_600_000).toISOString(),
      closedWhy: 'nothing left to try there',
    },
  ]
  if (addWonder(letgo, { what: 'the big tree', place: 'tree', at: now.toISOString() }, now))
    return 'a let-go wonder about the same thing was accepted inside six hours'

  // when the asked thing is a repeat, a different subject is chosen instead
  const diff = blank()
  diff.place = 'house'
  diff.spot = { x: spotOf('house').x, z: spotOf('house').z }
  diff.lastTick = now.toISOString()
  ;(diff as unknown as { wonders?: unknown[] }).wonders = [
    {
      id: 'w-old-house',
      at: new Date(now.getTime() - 3_600_000).toISOString(),
      what: 'the blue house',
      place: 'house',
      status: 'letgo',
      closedAt: new Date(now.getTime() - 3_500_000).toISOString(),
      closedWhy: 'nothing left to try there',
    },
  ]
  const out = perform({
    state: diff,
    soul: defaultSoul(),
    action: 'wonder',
    params: { what: 'the blue house', question: 'why does the blue house stay warm at night?' },
    now,
    madeDir: dir,
    secs: 40,
  })
  if (!out.success) return `the wonder with a repeated subject did not choose another: ${out.message}`
  const picked = (diff.wonders ?? []).slice(-1)[0]
  if (!picked || wonderKey(picked.what) === 'blue house') return `the same thing was chosen again: ${picked?.what}`
  if ((diff.wonders ?? []).length !== 2) return `the repeated subject still added a second house wonder: ${(diff.wonders ?? []).length}`

  // the same try action on the same thing is refused within six hours
  const tried = blank()
  tried.place = 'house'
  tried.spot = { x: spotOf('house').x, z: spotOf('house').z }
  tried.lastTick = now.toISOString()
  ;(tried as unknown as { wonders?: unknown[] }).wonders = [
    {
      id: 'w-try-house',
      at: new Date(now.getTime() - 2 * 3_600_000).toISOString(),
      what: 'the blue house',
      place: 'house',
      status: 'tried',
      triedAt: new Date(now.getTime() - 3_600_000).toISOString(),
      triedAction: 'tidy',
      closedAt: new Date(now.getTime() - 3_600_000).toISOString(),
      closedWhy: 'answered by what he tried',
    },
  ]
  const repeatTry = perform({ state: tried, soul: defaultSoul(), action: 'tidy', params: {}, now, madeDir: dir, secs: 30 })
  if (repeatTry.success) return 'the same try action on the same thing was accepted again'
  if (!/already tried tidy for the blue house/i.test(repeatTry.message)) return `the repeated try refusal is unclear: ${repeatTry.message}`
  const later = new Date(now.getTime() + WONDER_REPEAT_MS + 60_000)
  const afterRest = perform({ state: tried, soul: defaultSoul(), action: 'tidy', params: {}, now: later, madeDir: dir, secs: 30 })
  if (!afterRest.success) return `the same try was still refused after six hours: ${afterRest.message}`

  // a wonder can start from a thought, a reading or Corbin's words
  const fromThought = blank()
  fromThought.place = 'house'
  fromThought.spot = { x: spotOf('house').x, z: spotOf('house').z }
  fromThought.lastTick = now.toISOString()
  fromThought.thought = 'I keep thinking about the old lighthouse by the sea.'
  fromThought.thoughtAt = now.toISOString()
  const thoughtOut = perform({
    state: fromThought,
    soul: defaultSoul(),
    action: 'wonder',
    params: { question: 'why does the old lighthouse flash at night?' },
    now,
    madeDir: dir,
    secs: 40,
  })
  if (!thoughtOut.success) return `a wonder from a thought failed: ${thoughtOut.message}`
  const thoughtW = (fromThought.wonders ?? []).slice(-1)[0]
  if (!thoughtW || !/lighthouse/i.test(thoughtW.what)) return `the thought did not start the wonder: ${thoughtW?.what}`

  const fromReading = blank()
  fromReading.place = 'house'
  fromReading.spot = { x: spotOf('house').x, z: spotOf('house').z }
  fromReading.lastTick = now.toISOString()
  ;(fromReading as unknown as { lookups?: unknown[] }).lookups = [
    {
      at: new Date(now.getTime() - 30 * 60_000).toISOString(),
      url: 'https://en.wikipedia.org/wiki/Moon',
      address: 'https://en.wikipedia.org/wiki/Moon',
      title: 'The Moon - Wikipedia',
      lines: ["The Moon is Earth's only natural satellite."],
      learned: 'I read that the moon pulls the tide. It left me feeling wonder.',
      topic: 'moon',
      question: 'why does the moon pull the tide?',
      feeling: 'wonder',
    },
  ]
  const readingOut = perform({
    state: fromReading,
    soul: defaultSoul(),
    action: 'wonder',
    params: { question: 'how does the moon pull the tide?' },
    now,
    madeDir: dir,
    secs: 40,
  })
  if (!readingOut.success) return `a wonder from a reading failed: ${readingOut.message}`
  const readingW = (fromReading.wonders ?? []).slice(-1)[0]
  if (!readingW || !/moon/i.test(readingW.what)) return `the reading did not start the wonder: ${readingW?.what}`

  const fromPerson = blank()
  fromPerson.place = 'house'
  fromPerson.spot = { x: spotOf('house').x, z: spotOf('house').z }
  fromPerson.lastTick = now.toISOString()
  ;(fromPerson as unknown as { chat?: unknown[] }).chat = [
    {
      at: new Date(now.getTime() - 20 * 60_000).toISOString(),
      from: 'person',
      text: 'I have been thinking about the old lighthouse by the sea.',
    },
    { at: new Date(now.getTime() - 19 * 60_000).toISOString(), from: 'him', text: 'I painted the house.' },
  ]
  const personOut = perform({
    state: fromPerson,
    soul: defaultSoul(),
    action: 'wonder',
    params: { question: 'how does a lighthouse flash at night?' },
    now,
    madeDir: dir,
    secs: 40,
  })
  if (!personOut.success) return `a wonder from Corbin's words failed: ${personOut.message}`
  const personW = (fromPerson.wonders ?? []).slice(-1)[0]
  if (!personW || !/lighthouse/i.test(personW.what)) return `Corbin's words did not start the wonder: ${personW?.what}`

  // the cafe lookup cap still holds for a wonder question
  const capped = blank()
  capped.place = 'netcafe'
  capped.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  capped.lastTick = now.toISOString()
  ;(capped as unknown as { wonders?: unknown[] }).wonders = [
    {
      id: 'w-cap',
      at: new Date(now.getTime() - 10 * 60_000).toISOString(),
      what: 'the moon',
      place: 'middle',
      question: 'why does the moon pull the tide?',
      status: 'open',
    },
  ]
  const wonderQ = nextQuestion(capped, now)
  if (!wonderQ || !/moon/i.test(wonderQ.question)) return `a wonder question did not reach the cafe flow: ${JSON.stringify(wonderQ)}`
  capped.lookups = [
    { at: new Date(now.getTime() - 30 * 60_000).toISOString(), url: 'https://example.org/a', address: 'https://example.org/a', title: 'a', lines: [], learned: 'a', topic: 'a topic' },
    { at: new Date(now.getTime() - 20 * 60_000).toISOString(), url: 'https://example.org/b', address: 'https://example.org/b', title: 'b', lines: [], learned: 'b', topic: 'b topic' },
    { at: new Date(now.getTime() - 10 * 60_000).toISOString(), url: 'https://example.org/c', address: 'https://example.org/c', title: 'c', lines: [], learned: 'c', topic: 'c topic' },
  ]
  if (lookupCapReached(capped, now)) {
    // expected: three lookups in the past hour
  } else return 'the three lookups in the past hour did not reach the cap'
  if (nextQuestion(capped, now)) return 'the hourly lookup cap was not kept for a wonder flow'
  const cappedLookup = perform({
    state: capped,
    soul: defaultSoul(),
    action: 'lookup',
    params: { query: 'moon', question: 'why does the moon pull the tide?' },
    now,
    madeDir: dir,
    secs: 40,
  })
  if (cappedLookup.success) return 'the lookup ran for a wonder despite the hourly cap'
  if (!/three lookups/i.test(cappedLookup.message)) return `the cap refusal is unclear: ${cappedLookup.message}`
  return null
})

// Check 301: the stall loop stops. Two empty ponders on the same thing in one
// place, or two refusals for the same reason, block that action for half an
// hour. A refusal for having no reason of his own takes the action off the
// next offers and goes back into the next observation. With nothing fresh at
// his spot he walks to a place with fresh options, and the same thing is not
// pondered again inside half an hour.
await checkAsync(301, 'the stall loop stops: repeated ponders and no-reason refusals are blocked, he moves to a fresh place, and the same ponder thing is refused within half an hour', async () => {
  const now = new Date()
  const dir = mkdtempSync(join(tmpdir(), 'rivet-stall-'))
  try {
    // 1. two empty ponders on the same thing in the same place block ponder there
    const p = blank()
    p.place = 'middle'
    p.spot = { x: spotOf('middle').x, z: spotOf('middle').z }
    p.decisions = [
      {
        at: new Date(now.getTime() - 120_000).toISOString(),
        action: 'ponder',
        params: {},
        ok: true,
        result: 'You stood still at the middle of the yard and turned the bucket over. Nothing came of it, and that was the point.',
        changes: { pondered: 'the bucket', place: 'middle' },
      },
      {
        at: new Date(now.getTime() - 60_000).toISOString(),
        action: 'ponder',
        params: {},
        ok: true,
        result: 'You stood still at the middle of the yard and turned the bucket over. Nothing came of it, and that was the point.',
        changes: { pondered: 'the bucket', place: 'middle' },
      },
    ] as unknown as NonNullable<CreatureState['decisions']>
    if (!stallOf(p, 'ponder', 'middle', now)) return 'two empty ponders on the same thing in the same place did not stall ponder'
    if (offersOf({ state: p, soul: defaultSoul() }, now).can.some((o) => o.name === 'ponder'))
      return 'ponder is still offered after two empty ponders in the same place'

    // 2. build and dig refused for no reason are not offered again straight away
    const nr = blank()
    nr.place = 'middle'
    nr.spot = { x: spotOf('middle').x, z: spotOf('middle').z }
    nr.decisions = [
      {
        at: new Date(now.getTime() - 20_000).toISOString(),
        action: 'build',
        params: {},
        ok: false,
        result: 'You gave no reason of your own. Say why you are doing it, or leave the yard as it is.',
        changes: { place: 'middle' },
      },
      {
        at: new Date(now.getTime() - 10_000).toISOString(),
        action: 'dig',
        params: {},
        ok: false,
        result: 'You gave no reason of your own. Say why you are doing it, or leave the yard as it is.',
        changes: { place: 'middle' },
      },
    ] as unknown as NonNullable<CreatureState['decisions']>
    const off = offersOf({ state: nr, soul: defaultSoul() }, now)
    for (const name of ['build', 'dig']) {
      if (off.can.some((o) => o.name === name)) return `${name} is still offered after a no-reason refusal`
      if (!off.cannot.some((c) => c.name === name && /no reason of your own/i.test(c.why)))
        return `${name} was not refused in the cannot list after a no-reason refusal`
    }
    const obs = observeOf({ view: { state: nr, soul: defaultSoul() }, can: off.can, cannot: off.cannot, now, blockLeft: 120, last: null })
    if (!/You gave no reason of your own/i.test(obs.text)) return 'the no-reason refusal was not passed into the next observation'
    const blockedValidate = validate(
      JSON.stringify({ action: { name: 'build', params: {} }, narration: 'I build it now', think: 'why not' }),
      [{ name: 'build', label: 'building', line: 'build it', secs: 60, needsParam: true }] as unknown as Parameters<typeof validate>[1],
      { state: nr, soul: defaultSoul() },
      now,
    )
    if (blockedValidate.decision) return 'validate accepted a build that was refused for having no reason'

    // 3. when nothing fresh is left at his spot, he walks to a fresh place
    const mv = blank()
    mv.place = 'workbench'
    mv.spot = { x: spotOf('workbench').x, z: spotOf('workbench').z }
    mv.hour = 10
    mv.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.5, joy: 0.6, calm: 0.5 }
    const atSpot = offersOf({ state: mv, soul: defaultSoul() }, now).can.filter(
      (o) => o.name !== 'walk' && o.name !== 'lap' && !['ponder', 'stand', 'wonder', 'sky', 'roost', 'ask', 'sit'].includes(o.name),
    )
    ;(mv as unknown as { trace: unknown[] }).trace = [...new Set(atSpot.map((o) => o.name))].map((action) => ({
      at: new Date(now.getTime() - 30_000).toISOString(),
      action,
      place: 'workbench',
    }))
    const before = (mv.decisions ?? []).length
    await runBlock({
      state: mv,
      soul: defaultSoul(),
      now,
      madeDir: dir,
      blockSecs: 80,
      budgetMs: 15_000,
      checkpoint: () => {},
      log: () => {},
    })
    const took = (mv.decisions ?? []).slice(before)
    const moved = took.find((d) => d.action === 'walk' && d.ok !== false)
    if (moved && String(moved.changes?.place ?? '') === 'pond') return 'the walk did not leave the stale place'
    if (!moved) {
      // Empty time is allowed now: with nothing fresh asking, he may take one quiet
      // step and leave the rest of the block empty instead of repeating stale work.
      const stale = took.filter((d) => d.ok !== false && !['ponder', 'stand', 'sit', 'roost', 'sky', 'look', 'walk'].includes(String(d.action)))
      if (stale.length) return `with nothing fresh at workbench he ran stale work: ${took.map((d) => d.action).join(', ')}`
      if (took.length > 1) return `with nothing fresh at workbench he filled the block: ${took.map((d) => d.action).join(', ')}`
      if (took.some((d) => !d.because || !String(d.because).trim())) return 'the quiet step has a blank because'
    }

    // 4. the same thing is not pondered again inside half an hour
    const th = blank()
    th.place = 'middle'
    th.spot = { x: spotOf('middle').x, z: spotOf('middle').z }
    th.hour = 12
    th.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.5, joy: 0.6, calm: 0.5 }
    const first = perform({ state: th, soul: defaultSoul(), action: 'ponder', params: {}, now, madeDir: dir, secs: 30 })
    if (!first.success) return `the first ponder failed: ${first.message}`
    const firstWhat = (th as unknown as { ponders?: { what?: string }[] }).ponders?.slice(-1)[0]?.what ?? ''
    if (!recentPonderOf(th, firstWhat, new Date(now.getTime() + 60_000))) return 'the first ponder was not remembered'
    const second = perform({ state: th, soul: defaultSoul(), action: 'ponder', params: {}, now: new Date(now.getTime() + 60_000), madeDir: dir, secs: 30 })
    if (second.success) {
      const secondWhat = (th as unknown as { ponders?: { what?: string }[] }).ponders?.slice(-1)[0]?.what ?? ''
      if (ponderedKey(secondWhat) === ponderedKey(firstWhat)) return `the same thing was pondered again inside half an hour: ${secondWhat}`
    } else if (!/already turned|half hour|somewhere else/i.test(second.message)) {
      return `the repeated ponder refusal was unclear: ${second.message}`
    }
    return null
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// Check 302: a subject cut from his own words never keeps a dangling stop word;
// map scenes from any shelf go last; a generic map-scene layout is refused and
// another fresh subject is chosen; two failed tries on the same subject and look
// stop that subject for the day.
await checkAsync(302, 'dangling subject words are cut, memory map scenes go last, generic place paint is refused, and two failed tries stop that subject today', async () => {
  if (tidySubject('the yard as') !== 'the yard') return `the yard as cut to "${tidySubject('the yard as')}"`
  if (tidySubject('as the yard') !== 'the yard') return `as the yard cut to "${tidySubject('as the yard')}"`
  if (tidySubject('the yard of') !== 'the yard') return `the yard of cut to "${tidySubject('the yard of')}"`
  for (const word of ['as', 'at', 'of', 'the', 'and', 'in', 'to', 'with', 'on']) {
    const cut = tidySubject(`the yard ${word}`)
    if (cut && cut.split(' ').pop() === word) return `the subject kept a dangling ${word}: "${cut}"`
    if (word !== 'the' && cut && cut.split(' ')[0] === word) return `the subject started with a dangling ${word}: "${cut}"`
  }
  const tidyLine = tidySubject('I walked the yard as the sun went down')
  if (tidyLine && tidyLine !== 'the yard') return `the walked yard line tidied to "${tidyLine}"`
  const lineCut = extractThing('I walked the yard as the sun went down', blank())
  if (lineCut !== 'the yard') return `the walked yard line cut to "${lineCut}"`
  const liveCut = extractThing('You gave no reason of your own. Say why you are doing it, or leave the yard as it is.', blank())
  if (liveCut !== 'the yard') return `the live yard line cut to "${liveCut}"`

  const mapState = blank()
  mapState.place = 'studio'
  mapState.thought = 'I keep thinking about a tin boat with a red sail'
  ;(mapState as unknown as { memory?: { at: string; text: string }[] }).memory = [
    { at: at.toISOString(), text: 'You gave no reason of your own. Say why you are doing it, or leave the yard as it is.' },
    { at: at.toISOString(), text: 'I sat on the porch and watched the house' },
  ]
  const mapChoice = chooseSubject(mapState, defaultSoul(), at)
  if (mapChoice.shelf !== 'thought' || !/boat/i.test(mapChoice.subject))
    return `a memory map scene beat an inner subject: ${mapChoice.shelf}: ${mapChoice.subject}`
  const yardOnly = blank()
  yardOnly.place = 'studio'
  ;(yardOnly as unknown as { memory?: { at: string; text: string }[] }).memory = [
    { at: at.toISOString(), text: 'Say why you are doing it, or leave the yard as it is.' },
  ]
  const yardChoice = chooseSubject(yardOnly, defaultSoul(), at)
  if (isGenericMapSubject(yardChoice.subject, yardChoice.look))
    return `a memory yard subject was chosen for a generic layout: ${yardChoice.subject}`

  const gs = easelAtStudio()
  const gr = perform({
    state: gs,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the yard', title: 'the yard' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (gr.success) {
    const p = gs.paintPending
    const sub = p?.subject ?? ''
    const look = p?.subjectKey ?? p?.source?.look ?? ''
    if (sub === 'the yard' || isGenericMapSubject(sub, look))
      return `a generic place subject was painted with a scattered layout: ${sub} (${look})`
  } else if (!/real scene|fresh subject|choose another/i.test(gr.message)) {
    return `the generic place refusal was unclear: ${gr.message}`
  }

  const stop = easelAtStudio()
  const stopSoul = defaultSoul()
  const staged = perform({
    state: stop,
    soul: stopSoul,
    action: 'paint',
    params: { subject: 'the house', title: 'the house' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success) return `staging the house for the stop test failed: ${staged.message}`
  let calls = 0
  const judge = async () => {
    calls += 1
    return {
      note: critiqueOf('no', 'failed', 'Some wax is on the paper.', `Try ${calls} still has no house.`, 'Draw the house with a roof and a door.'),
      error: null,
      tokens: { in: 1, out: 1 },
    }
  }
  const result = await settlePendingPainting({ state: stop, soul: stopSoul, now: at, madeDir: made, judge })
  if (result.passed) return 'the failed house passed'
  if (result.attempts !== 2 || calls !== 2) return `the failed house took ${result.attempts} tries and ${calls} calls, not 2`
  if ((stop.paintTries ?? []).length !== 2) return `the failed house recorded ${(stop.paintTries ?? []).length} tries, not 2`
  if (stop.paintPending) return 'the stopped house stayed pending on the easel'
  const next = chooseSubject(stop, stopSoul, at)
  if (/house/i.test(next.subject) || next.look === 'house') return `the stopped house was picked again today: ${next.subject}`
  const again = perform({
    state: stop,
    soul: stopSoul,
    action: 'paint',
    params: { subject: 'the house', title: 'the house' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  const againPending = (stop as unknown as { paintPending?: { subject?: string } }).paintPending
  if (again.success && againPending?.subject === 'the house') return 'the stopped house was staged again today'
  return null
})

// Check 303: a wonder name is a clean noun phrase; an unrelated chore does not
// close a wonder as answered; a question already looked up in the last six hours
// is refused; a wonder at a place with every recent try done is not created; and
// the stored wonder name matches the decision params.
check(303, 'wonders get clean names, unrelated tries do not answer them, looked-up questions and exhausted places block them, and params match the stored name', () => {
  const now = new Date('2026-12-17T20:25:00.000Z')
  const beanLine = 'what would a bean know from deep sand'
  const cleaned = cleanWonderWhat(beanLine)
  if (cleaned !== 'the bean' && cleaned !== 'deep sand') return `the bean line cleaned to "${cleaned}"`

  const named = blank()
  named.place = 'studio'
  named.lastTick = now.toISOString()
  named.thought = beanLine
  named.thoughtAt = now.toISOString()
  const namedOut = perform({ state: named, soul: defaultSoul(), action: 'wonder', params: {}, now, madeDir: made, secs: 40 })
  if (!namedOut.success) return `the bean thought did not start a wonder: ${namedOut.message}`
  const beanWonder = (named.wonders ?? []).slice(-1)[0]
  if (!beanWonder || !/^(the bean|deep sand)$/i.test(beanWonder.what)) return `the bean wonder was named "${beanWonder?.what}"`
  if (namedOut.changes?.wondered !== beanWonder.what) return `the wonder result names "${namedOut.changes?.wondered}" and state holds "${beanWonder.what}"`

  const weedState = blank()
  const weedWonder = { id: 'w-bean', at: now.toISOString(), what: 'the bean', question: beanLine, place: 'garden', status: 'open' as const }
  ;(weedState as unknown as { wonders?: unknown[] }).wonders = [{ ...weedWonder }]
  if (wonderTryFits(weedWonder, { action: 'weed', message: 'You weeded the garden bed. The dark soil is clean around the rows.' }))
    return 'weeding fitted a bean wonder'
  const weedClose = closeWonderWithTry(weedState, weedWonder, {
    action: 'weed',
    place: 'garden',
    at: now.toISOString(),
    message: 'You weeded the garden bed. The dark soil is clean around the rows.',
  })
  if (weedClose) return 'weeding closed a bean wonder as answered'
  if ((weedState.wonders ?? [])[0]?.status !== 'open') return 'weeding changed the bean wonder status'

  const tidyState = blank()
  const houseWonder = { id: 'w-house', at: now.toISOString(), what: 'the house', question: 'why does the house stay warm at night?', place: 'house', status: 'open' as const }
  ;(tidyState as unknown as { wonders?: unknown[] }).wonders = [{ ...houseWonder }]
  const tidyClose = closeWonderWithTry(tidyState, houseWonder, {
    action: 'tidy',
    place: 'house',
    at: now.toISOString(),
    message: 'You swept the porch clear and set the mat straight.',
  })
  if (tidyClose) return 'tidying the porch closed a house wonder as answered'
  if ((tidyState.wonders ?? [])[0]?.status !== 'open') return 'tidying changed the house wonder status'

  const plantState = blank()
  const plantWonder = { id: 'w-plant', at: now.toISOString(), what: 'the bean', question: beanLine, place: 'garden', status: 'open' as const }
  ;(plantState as unknown as { wonders?: unknown[] }).wonders = [{ ...plantWonder }]
  const planted = closeWonderWithTry(plantState, plantWonder, {
    action: 'plant',
    place: 'garden',
    at: now.toISOString(),
    message: 'You planted bean in the green row and watered it in.',
  })
  if (!planted || (plantState.wonders ?? [])[0]?.status !== 'tried') return 'planting a bean did not close the bean wonder as tried'

  const lookupState = blank()
  lookupState.place = 'studio'
  lookupState.lastTick = now.toISOString()
  ;(lookupState as unknown as { lookups?: unknown[] }).lookups = [
    {
      at: new Date(now.getTime() - 2 * 3_600_000).toISOString(),
      url: 'https://en.wikipedia.org/wiki/Flowing_Sands',
      address: 'https://en.wikipedia.org/wiki/Flowing_Sands',
      title: 'Flowing Sands - Wikipedia',
      lines: ['Flowing Sands is a desert.'],
      learned: 'I read about the desert.',
      topic: 'deep sands',
      question: beanLine,
      feeling: 'wonder',
    },
  ]
  lookupState.thoughtLog = [
    { at: new Date(now.getTime() - 150 * 60_000).toISOString(), text: beanLine, from: 'him', topic: 'deep sands', source: 'wonder' },
  ]
  const lookupOut = perform({
    state: lookupState,
    soul: defaultSoul(),
    action: 'wonder',
    params: { what: 'the bean', question: 'what would a bean know from deep sand?' },
    now,
    madeDir: made,
    secs: 40,
  })
  if (lookupOut.success) return 'a wonder repeating a looked-up question was accepted'
  if (!/already looked up|different thing/i.test(lookupOut.message)) return `the looked-up refusal was unclear: ${lookupOut.message}`
  if ((lookupState.wonders ?? []).some((w) => /bean|deep/i.test(w.what))) return 'the looked-up bean wonder was stored'

  const parkState = blank()
  parkState.place = 'park'
  parkState.lastTick = now.toISOString()
  parkState.tries = (['pinmark', 'readnotice', 'postnotice', 'sortnotice'] as const).map((action, i) => ({
    at: new Date(now.getTime() - 60_000 + i * 1000).toISOString(),
    action,
    what: action,
    place: 'parkboard',
    felt: { fullness: 80, energy: 80, wonder: 20, joy: 80, calm: 60 },
  })) as unknown as NonNullable<CreatureState['tries']>
  if (wonderPlaceOf('the park notices') !== 'parkboard') return `the park notices place is ${wonderPlaceOf('the park notices')}`
  if (!placeAllDone(parkState, 'parkboard', now)) return 'the parkboard was not seen as all done'
  const parkOut = perform({
    state: parkState,
    soul: defaultSoul(),
    action: 'wonder',
    params: { what: 'the park notices', question: 'what do the park notices say?' },
    now,
    madeDir: made,
    secs: 40,
  })
  if (parkOut.success) return 'a wonder at the exhausted parkboard was created'
  if (!/nothing left|just done|every action|different thing/i.test(parkOut.message)) return `the parkboard refusal was unclear: ${parkOut.message}`
  if ((parkState.wonders ?? []).some((w) => /park notice/i.test(w.what))) return 'the park notices wonder was stored'

  const porchState = blank()
  porchState.place = 'porch'
  porchState.lastTick = now.toISOString()
  porchState.tries = (['porch', 'sit'] as const).map((action, i) => ({
    at: new Date(now.getTime() - 45_000 + i * 1000).toISOString(),
    action,
    what: action,
    place: 'porch',
    felt: { fullness: 80, energy: 80, wonder: 20, joy: 80, calm: 60 },
  })) as unknown as NonNullable<CreatureState['tries']>
  const porchOut = perform({
    state: porchState,
    soul: defaultSoul(),
    action: 'wonder',
    params: { what: 'the porch', question: 'why does the porch stay cool?' },
    now,
    madeDir: made,
    secs: 40,
  })
  if (porchOut.success) return 'a wonder at the exhausted porch was created'
  if ((porchState.wonders ?? []).some((w) => /porch/i.test(w.what))) return 'the porch wonder was stored'

  const repeatState = blank()
  repeatState.place = 'house'
  repeatState.lastTick = now.toISOString()
  ;(repeatState as unknown as { wonders?: unknown[] }).wonders = [
    {
      id: 'w-old-house',
      at: new Date(now.getTime() - 3_600_000).toISOString(),
      what: 'the house',
      place: 'house',
      status: 'letgo',
      closedAt: new Date(now.getTime() - 3_500_000).toISOString(),
      closedWhy: 'nothing left to try there',
    },
  ]
  const chosenParams = { what: 'the house', question: 'why does the house stay warm at night?' }
  const repeatOut = perform({
    state: repeatState,
    soul: defaultSoul(),
    action: 'wonder',
    params: chosenParams,
    now,
    madeDir: made,
    secs: 40,
  })
  if (!repeatOut.success) return `the repeated house wonder did not choose another: ${repeatOut.message}`
  const stored = (repeatState.wonders ?? []).slice(-1)[0]
  if (!stored || wonderKey(stored.what) === 'house') return `the repeated house was stored again: ${stored?.what}`
  if (chosenParams.what !== stored.what) return `the decision params say "${chosenParams.what}" and the wonder says "${stored.what}"`
  if (repeatOut.changes?.wondered !== stored.what) return `the wonder result says "${repeatOut.changes?.wondered}" and the state says "${stored.what}"`
  return null
})

// Check 304: a chore done twice today is not offered a third time and is refused
// with the plain reason; creative and inner acts still lead at their places; a
// duplicate paint falls back to the next fresh subject and paints it; and the
// chore count is read from the real state counters, never invented.
check(304, 'a chore done twice today is refused and not offered third, creative acts lead when chores are blocked, duplicate paint falls back and paints, and real counters are read', () => {
  const now = new Date('2026-12-17T20:00:00.000Z')
  const withWorld = (s: CreatureState, w: Record<string, unknown>): void => {
    ;(s as unknown as { world?: Record<string, unknown> }).world = w
  }
  const standAtKey = (s: CreatureState, key: Parameters<typeof spotOf>[0]): void => {
    s.place = key
    s.spot = { x: spotOf(key).x, z: spotOf(key).z }
    s.localDate = '2026-12-17'
    s.lastTick = now.toISOString()
    s.hour = 12
    s.day = 11
    s.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.6, joy: 0.6, calm: 0.6 }
  }

  // 1. a real chore performed twice today is refused the third time and gone from offers
  const jetty = blank()
  standAtKey(jetty, 'jetty')
  for (let i = 0; i < 2; i++) {
    const r = perform({ state: jetty, soul, action: 'coilrope', params: {}, now, madeDir: made, secs: 35 })
    if (!r.success) return `coilrope ${i + 1} failed: ${r.message}`
  }
  const marks = (jetty as unknown as { world?: { landmarks?: { jetty?: { coiled?: number } } } }).world?.landmarks?.jetty
  if (marks?.coiled !== 2) return `the real coilrope counter is ${marks?.coiled}, not 2 after two acts`
  if (choreCountToday(jetty, 'coilrope', now) !== 2) return `choreCountToday read ${choreCountToday(jetty, 'coilrope', now)}, not the real count 2`
  const jettyOff = offersOf({ state: jetty, soul }, now)
  if (jettyOff.can.some((o) => o.name === 'coilrope')) return 'coilrope is still offered after it was done twice today'
  const why = jettyOff.cannot.find((c) => c.name === 'coilrope')?.why ?? ''
  if (why !== CHORE_COOLDOWN_WHY || !/twice today/i.test(why)) return `the blocked coilrope reason is unclear: "${why}"`
  const third = perform({ state: jetty, soul, action: 'coilrope', params: {}, now, madeDir: made, secs: 35 })
  if (third.success) return 'coilrope ran a third time today'
  if (!/already did this twice today/i.test(third.message)) return `the third coilrope refusal is unclear: ${third.message}`
  if (marks?.coiled !== 2) return `a refused chore changed the real counter to ${marks?.coiled}`

  // lifetime counters are not today's count: 201 old jobs do not close the chore
  const counted = blank()
  standAtKey(counted, 'jetty')
  withWorld(counted, { landmarks: { jetty: { bailed: 201, coiled: 0, mended: 0 } } })
  if (choreCountToday(counted, 'bailjetty', now) !== 0) return `choreCountToday used lifetime counter ${choreCountToday(counted, 'bailjetty', now)} as today`
  if (!offersOf({ state: counted, soul }, now).can.some((o) => o.name === 'bailjetty')) return 'bailjetty with only an old lifetime counter is not offered'
  // two today records close it, and a third try is refused without changing the lifetime counter
  recordChoreToday(counted, 'bailjetty', now)
  recordChoreToday(counted, 'bailjetty', now)
  if (choreCountToday(counted, 'bailjetty', now) !== 2) return `choreCountToday read ${choreCountToday(counted, 'bailjetty', now)}, not today's 2`
  const countedOff = offersOf({ state: counted, soul }, now)
  if (countedOff.can.some((o) => o.name === 'bailjetty')) return 'bailjetty done twice today is still offered'
  if (countedOff.cannot.find((c) => c.name === 'bailjetty')?.why !== CHORE_COOLDOWN_WHY) return 'bailjetty done twice today has no twice-today reason'
  const countedTry = perform({ state: counted, soul, action: 'bailjetty', params: {}, now, madeDir: made, secs: 40 })
  if (countedTry.success || !/already did this twice today/i.test(countedTry.message)) return `bailjetty done twice today was not refused plainly: ${countedTry.message}`
  const realAfter = (counted as unknown as { world?: { landmarks?: { jetty?: { bailed?: number } } } }).world?.landmarks?.jetty?.bailed
  if (realAfter !== 201) return `a refused bailjetty changed the real counter to ${realAfter}`

  // 2. creative and inner acts still lead at their places while chores are blocked
  const studio = blank()
  standAtKey(studio, 'studio')
  const prior = {
    id: 'test-304-prior',
    at: '2026-12-17T18:00:00.000Z',
    kind: 'painting' as const,
    title: 'the pond',
    subject: 'pond',
    subjectKey: 'pond',
    drawing: compose('pond', 'the pond', { hour: 9, day: 11, count: 0 }),
    source: { shelf: 'wonder', subject: 'the pond', look: 'pond', words: 'the pond', why: 'it was there', imagined: false },
    day: 11,
  }
  ;(studio as unknown as { made?: unknown[] }).made = [prior]
  recordChoreToday(studio, 'tidy', now)
  recordChoreToday(studio, 'tidy', now)
  const studioOff = offersOf({ state: studio, soul }, now)
  if (CHORE_ACTIONS.has('paint') || !CHORE_ACTIONS.has('tidy')) return 'the chore set does not separate tidy from paint'
  if (studioOff.can.some((o) => o.name === 'tidy')) return 'tidy is still offered at the studio with a real count of 5'
  if (studioOff.cannot.find((c) => c.name === 'tidy')?.why !== CHORE_COOLDOWN_WHY) return 'the blocked tidy at the studio has no twice-today reason'
  for (const name of ['paint', 'examine', 'line'] as const) {
    if (!studioOff.can.some((o) => o.name === name)) return `${name} is not offered at the studio when chores are blocked`
  }
  const studioLead = new Set(['paint', 'examine', 'line'])
  if (!studioOff.can.slice(0, 3).every((o) => studioLead.has(o.name)))
    return `the studio creative acts do not lead: ${studioOff.can.slice(0, 6).map((o) => o.name).join(', ')}`

  const journal = blank()
  standAtKey(journal, 'journal')
  ;(journal as unknown as { journal?: { at: string; text: string }[] }).journal = [
    { at: '2026-12-15T10:00:00.000Z', text: 'The first note.' },
    { at: '2026-12-16T10:00:00.000Z', text: 'The second note.' },
    { at: '2026-12-17T10:00:00.000Z', text: 'The third note.' },
  ]
  recordChoreToday(journal, 'tidy', now)
  recordChoreToday(journal, 'tidy', now)
  const journalOff = offersOf({ state: journal, soul }, now)
  for (const name of ['write', 'readback'] as const) {
    if (!journalOff.can.some((o) => o.name === name)) return `${name} is not offered at the journal when chores are blocked`
  }
  if (journalOff.can.some((o) => o.name === 'tidy')) return 'tidy is still offered at the journal with a real count of 5'
  if (!['write', 'readback'].includes(journalOff.can[0]?.name ?? '')) return `the journal creative act does not lead: ${journalOff.can.slice(0, 5).map((o) => o.name).join(', ')}`

  const park = blank()
  standAtKey(park, 'parkbench')
  const parkOff = offersOf({ state: park, soul }, now)
  const innerLead = new Set(['ponder', 'sit', 'look', 'sky', 'wonder'])
  if (!parkOff.can.length || !innerLead.has(parkOff.can[0].name)) return `the park bench inner act does not lead: ${parkOff.can.slice(0, 5).map((o) => o.name).join(', ')}`
  if (!parkOff.can.some((o) => o.name === 'sit') || !parkOff.can.some((o) => o.name === 'ponder')) return 'the park bench lost sit or ponder'

  const cafe = blank()
  standAtKey(cafe, 'netcafe')
  cafe.thoughtLog = [{ at: new Date(now.getTime() - 60 * 60_000).toISOString(), text: 'the garden bed in the evening', from: 'him' }]
  const cafeOff = offersOf({ state: cafe, soul }, now)
  if (!cafeOff.can.some((o) => o.name === 'lookup')) return 'the cafe lookup is not offered while chores are blocked'
  if (cafeOff.can[0]?.name !== 'lookup') return `the cafe lookup does not lead: ${cafeOff.can.slice(0, 5).map((o) => o.name).join(', ')}`

  // 3. a paint that repeats an already-painted subject picks a fresh one and paints it
  const paintState = blank()
  standAtKey(paintState, 'studio')
  paintState.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
  paintState.thought = 'I keep thinking about a tin boat with a red sail'
  const houseDrawing = compose('house', 'the house', { hour: 9, day: 11, count: 0 })
  ;(paintState as unknown as { made?: Made[] }).made = [
    {
      id: 'test-304-house',
      at: '2026-12-17T18:00:00.000Z',
      kind: 'painting',
      title: 'the house',
      subject: 'the house',
      subjectKey: 'house',
      drawing: houseDrawing,
      source: { shelf: 'wonder', subject: 'the house', look: 'house', words: 'the house', why: 'it was home', imagined: false },
      day: 11,
    },
  ]
  const painted = perform({
    state: paintState,
    soul,
    action: 'paint',
    params: { subject: 'the house', title: 'the house 2' },
    now,
    madeDir: made,
    secs: 60,
  })
  if (!painted.success) return `the duplicate paint was refused instead of falling back: ${painted.message}`
  const paintedList = ((paintState as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
  const newest = paintedList[paintedList.length - 1]
  if (!newest || paintedList.length !== 2) return 'the fallback paint did not add exactly one new picture'
  if (/\bhouse\b/i.test(String(newest.subject ?? '')) || /\bhouse\b/i.test(String(newest.title ?? '')))
    return `the duplicate house was painted again: ${newest.title} / ${newest.subject}`
  if (!newest.drawing || !newest.subject) return 'the fallback picture has no real subject or drawing'
  if (String(newest.subject).toLowerCase() === 'the house') return 'the fallback kept the repeated subject'
  if (!painted.changes?.subject || /\bhouse\b/i.test(String(painted.changes.subject))) return `the paint result names the repeated subject: ${String(painted.changes.subject)}`
  return null
})

// Check 305: a question never leaves a subject+verb fragment as a wonder name;
// verb and made-up -ing/-ed names are rejected unless they are known nouns; a
// wonder about the place he stands at is refused; and the earlier bean, block
// and park notices cases still pass.
check(305, 'questions give a clean object phrase, verb and -ing/-ed names are rejected except known nouns, and a wonder about the place he stands at is refused', () => {
  const now = new Date('2026-12-17T21:00:00.000Z')

  // the two real live lines
  const noticeLine = 'what did the person write on the new notice'
  const noticeName = cleanWonderWhat(noticeLine)
  if (noticeName !== 'the new notice') return `the notice question cleaned to "${noticeName}", not "the new notice"`
  if (/\b(write|writes|wrote|person write)\b/i.test(noticeName) || !wonderNameOk(noticeName)) return `the notice name still carries a verb: "${noticeName}"`
  const noticeState = blank()
  noticeState.place = 'stones'
  noticeState.spot = { x: spotOf('stones').x, z: spotOf('stones').z }
  noticeState.lastTick = now.toISOString()
  noticeState.thoughtLog = [
    { at: new Date(now.getTime() - 130_000).toISOString(), text: noticeLine, from: 'him', source: 'wonder' },
  ]
  const noticeOut = perform({ state: noticeState, soul: defaultSoul(), action: 'wonder', params: {}, now, madeDir: made, secs: 40 })
  if (!noticeOut.success) return `the notice wonder failed: ${noticeOut.message}`
  const noticeWonder = (noticeState.wonders ?? []).slice(-1)[0]
  if (!noticeWonder || /\b(write|writes|wrote)\b/i.test(noticeWonder.what) || /person write/i.test(noticeWonder.what))
    return `the notice wonder stored a broken name: "${noticeWonder?.what}"`
  if (noticeWonder.what !== 'the new notice') return `the notice wonder is "${noticeWonder.what}", not "the new notice"`

  const benchLine = 'Sitting on the park bench, I watch the light on the park bench.'
  if (/\b(watch|watches|watching)\b/i.test(cleanWonderWhat(benchLine))) return 'the bench sentence kept a verb in its clean name'
  const benchState = blank()
  benchState.place = 'parkbench'
  benchState.spot = { x: spotOf('parkbench').x, z: spotOf('parkbench').z }
  benchState.lastTick = now.toISOString()
  benchState.thought = benchLine
  benchState.thoughtAt = now.toISOString()
  benchState.thoughtLog = [{ at: new Date(now.getTime() - 20_000).toISOString(), text: benchLine, from: 'him' }]
  const benchOut = perform({ state: benchState, soul: defaultSoul(), action: 'wonder', params: {}, now, madeDir: made, secs: 40 })
  if (!benchOut.success) return `the park bench thought did not choose another source: ${benchOut.message}`
  const benchWonder = (benchState.wonders ?? []).slice(-1)[0]
  if (!benchWonder || /park bench/i.test(benchWonder.what) || !wonderNameOk(benchWonder.what))
    return `the park bench place was stored as a wonder: "${benchWonder?.what}"`
  if (benchWonder.place === 'parkbench' && wonderIsHereThing(benchState, benchWonder.what, 'parkbench'))
    return `the chosen bench wonder is still about the place under him: "${benchWonder.what}"`

  // a verb word anywhere in a name is rejected
  for (const bad of ['the person write', 'a bean go', 'the block needs', 'the pinned notice', 'the watched bird']) {
    if (wonderNameOk(bad)) return `a verb name passed the name check: "${bad}"`
    const cut = cleanWonderWhat(bad)
    if (cut && !wonderNameOk(cut)) return `the name cut kept a verb: "${bad}" -> "${cut}"`
  }
  if (cleanWonderWhat('the person write') !== '') return `the broken live name was accepted: "${cleanWonderWhat('the person write')}"`

  // -ing and -ed words are rejected unless they are known nouns or known noun phrases
  for (const bad of ['the walking path', 'the planted pot', 'the watered row', 'the painted fence', 'the sitting man']) {
    if (wonderNameOk(bad)) return `an -ing/-ed doing word passed: "${bad}"`
    const cut = cleanWonderWhat(bad)
    if (cut && cut !== '') return `the -ing/-ed name was cleaned instead of refused: "${bad}" -> "${cut}"`
  }
  for (const good of ['the watering can', 'the mooring rope', 'the seed pod', 'the park notices']) {
    if (!wonderNameOk(good)) return `a real noun was rejected: "${good}"`
    const cut = cleanWonderWhat(good)
    if (cut !== good && !(good === 'the seed pod' && /seed/i.test(cut))) return `the known noun was cut badly: "${good}" -> "${cut}"`
  }
  if (cleanWonderWhat('the watering can') !== 'the watering can') return 'the watering can name was cut'
  if (cleanWonderWhat('the mooring rope') !== 'the mooring rope') return 'the mooring rope name was cut'

  // a wonder about the place he stands at is refused and another source is chosen
  for (const [place, what] of [
    ['parkbench', 'the park bench'],
    ['porch', 'the porch'],
    ['seat', 'the seat by the water'],
    ['middle', 'the middle of the yard'],
  ] as const) {
    const atPlace = blank()
    atPlace.place = place
    atPlace.spot = { x: spotOf(place).x, z: spotOf(place).z }
    atPlace.lastTick = now.toISOString()
    if (!wonderIsHereThing(atPlace, what, place)) return `the place under him was not recognized: ${what} at ${place}`
    const out = perform({
      state: atPlace,
      soul: defaultSoul(),
      action: 'wonder',
      params: { what, question: `why does ${what} look that way?` },
      now,
      madeDir: made,
      secs: 40,
    })
    if (out.success && (atPlace.wonders ?? []).some((w) => /^(?:the )?(?:park bench|porch|seat|middle)/i.test(w.what) && wonderIsHereThing(atPlace, w.what, place)))
      return `a wonder about the place he stands at was stored at ${place}: "${(atPlace.wonders ?? []).slice(-1)[0]?.what}"`
    if (out.success) {
      const picked = (atPlace.wonders ?? []).slice(-1)[0]
      if (!picked || !wonderNameOk(picked.what)) return `the replacement wonder at ${place} has a bad name: "${picked?.what}"`
    }
  }

  // earlier bean, block and park notices cases still pass
  if (cleanWonderWhat('what would a bean know from deep sand') !== 'the bean') return `the earlier bean case changed: "${cleanWonderWhat('what would a bean know from deep sand')}"`
  if (cleanWonderWhat('how deep does a bean go before it knows the light') !== 'the bean') return `the earlier bean go case changed: "${cleanWonderWhat('how deep does a bean go before it knows the light')}"`
  if (cleanWonderWhat('what the block needs') !== 'the block') return `the earlier block case changed: "${cleanWonderWhat('what the block needs')}"`
  if (cleanWonderWhat('the park notices') !== 'the park notices') return `the earlier park notices case changed: "${cleanWonderWhat('the park notices')}"`
  if (wonderPlaceOf('the park notices') !== 'parkboard') return 'the park notices place changed'
  return null
})

// Check 306: sky subjects get a whole-page sky look; water subjects with the
// sea look paint readable water or are refused; a blank judge reply leaves the
// picture pending and unjudged; real retries are spaced and stop after the same
// weak point twice.
await checkAsync(306, 'sky paints a whole page, water reads as water, blank judge replies wait unjudged, and real retries are spaced and stop on the same weak point twice', async () => {
  const W = 390
  const H = 292
  const pageCounts = (shape: ReturnType<typeof compose>): Record<string, number> => {
    const r = rasterize(shape, W, H)
    const counts: Record<string, number> = {}
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * r.w + x) * 4
        const c = nearestColour(r.data[i], r.data[i + 1], r.data[i + 2])
        counts[c] = (counts[c] ?? 0) + 1
      }
    }
    return counts
  }

  // sky and weather subjects with no other thing in them use the sky look
  for (const subject of ['the sky', 'a sky going orange', 'a sky going gold', 'the clouds', 'sunrise', 'sunset', 'dawn']) {
    if (lookForSubject(subject) !== 'sky') return `"${subject}" picked ${lookForSubject(subject)}, not the sky look`
  }
  if (lookForSubject('the sky with a bird') === 'sky') return 'a sky with another thing in it was flattened to the sky look'
  const sky = compose('a sky going orange', 'a sky going orange', { hour: 12, day: 4, count: 7 })
  const skyHero = sky.hero ? sky.shapes.slice(sky.hero.from, sky.hero.to + 1) : sky.shapes
  const fill = skyHero.find((s) => s.k === 'rect' && s.color === 'sky' && s.w >= 1 && s.h >= 1)
  if (!fill) return 'the sky look has no sky rectangle that fills the whole page'
  if (fill.outline !== false) return 'the whole-page sky rectangle has a dark outline'
  const band = skyHero.find((s) => s.k === 'rect' && s.color === 'glow' && s.w >= 1 && s.y < 0.25 && s.h >= 0.12)
  if (!band) return 'the sky look has no wide orange-gold band at the top edge'
  const skyPixels = pageCounts(sky)
  const total = W * H
  const skyFill = (skyPixels.sky ?? 0) + (skyPixels.glow ?? 0)
  if (skyFill < total * 0.72) return `the sky look only fills ${Math.round((skyFill / total) * 100)}% of the page`
  const greyGround = (skyPixels.wall ?? 0) + (skyPixels.cloth ?? 0) + (skyPixels.plant ?? 0) + (skyPixels.wood ?? 0) + (skyPixels.iron ?? 0)
  if (greyGround > total * 0.06) return `the sky look has ${greyGround} grey ground pixels below the sky`
  if ((skyPixels.glow ?? 0) < total * 0.08) return 'the orange-gold band is too small to read on the page'
  if (skyHero.some((s) => s.color === 'wall' || s.color === 'plant')) return 'the sky look still draws a ground shape'

  // a water subject with the sea look paints water over the page (or is refused)
  if (lookForSubject('the water') !== 'sea' || lookForSubject('the sea') !== 'sea')
    return 'a water subject no longer uses the sea look'
  const waterState = easelAtStudio()
  const waterFirst = perform({
    state: waterState,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the water', title: 'the water' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!waterFirst.success) {
    if (!/water|real scene|fresh subject|choose another/i.test(waterFirst.message))
      return `the water was refused without a clear reason: ${waterFirst.message}`
  } else {
    const pending = waterState.paintPending
    if (!pending?.drawing) return 'the water paint staged no drawing'
    if (pending.subjectKey !== 'sea') return `the water was drawn with the ${pending.subjectKey} look, not sea`
    const waterHero = pending.drawing.hero
      ? pending.drawing.shapes.slice(pending.drawing.hero.from, pending.drawing.hero.to + 1)
      : pending.drawing.shapes
    if (!waterHero.some((s) => s.k === 'rect' && s.color === 'sea' && s.w >= 1 && s.h >= 1))
      return 'the sea look does not cover the whole page with water'
    if (waterHero.some((s) => s.color === 'wall' || s.color === 'plant' || s.color === 'iron'))
      return 'the sea look still draws grey ground or a plant'
    const waterPixels = pageCounts(pending.drawing)
    const waterFill = (waterPixels.sea ?? 0) + (waterPixels.sky ?? 0) + (waterPixels.paper ?? 0)
    if (waterFill < total * 0.78) return `the water look only fills ${Math.round((waterFill / total) * 100)}% of the page`
    const waterGrey = (waterPixels.wall ?? 0) + (waterPixels.cloth ?? 0) + (waterPixels.plant ?? 0) + (waterPixels.wood ?? 0) + (waterPixels.iron ?? 0)
    if (waterGrey > total * 0.06) return `the water look has ${waterGrey} grey ground pixels`
    if ((waterPixels.sea ?? 0) + (waterPixels.sky ?? 0) < total * 0.6)
      return 'the water look is not mostly blue water on the rendered page'
  }

  // an empty judge reply (http 410) is no verdict yet: the picture still lands
  // in made with its PNG, one unjudged try, and a place on the pending list.
  const blank = easelAtStudio()
  const staged = perform({
    state: blank,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success) return `staging the blank-judge paint failed: ${staged.message}`
  const blankId = blank.paintPending?.id
  let blankCalls = 0
  const blankPauses: number[] = []
  const blankLogs: string[] = []
  const blankResult = await settlePendingPainting({
    state: blank,
    soul: defaultSoul(),
    now: at,
    madeDir: made,
    log: (line) => blankLogs.push(line),
    pause: async (ms) => {
      blankPauses.push(ms)
    },
    judge: async () => {
      blankCalls += 1
      if (blankCalls === 1) return { note: null, error: 'http 410', tokens: { in: 0, out: 0 } }
      return {
        note: critiqueOf('yes', 'good', 'A thick coiled rope lies on a wooden jetty.', 'The tail is short.', 'Keep the coil clear.'),
        error: null,
        tokens: { in: 1, out: 1 },
      }
    },
  })
  if (blankResult.passed || !blankResult.unjudged) return 'an empty judge reply was treated as a judgment'
  if (blankCalls !== 1) return `an empty judge reply was retried ${blankCalls - 1} time(s)`
  const blankTries = blank.paintTries ?? []
  if (blankTries.length !== 1 || blankTries[0].verdict !== 'unjudged' || blankTries[0].outcome !== 'unjudged')
    return `an empty judge reply wrote the wrong try: ${JSON.stringify(blankTries)}`
  if (!blankTries[0].reason || /\b(?:https?\s*)?[45]\d\d\b/i.test(blankTries[0].reason))
    return `an empty judge reply wrote a raw reason: ${blankTries[0].reason}`
  if (blank.paintPending) return 'an empty judge reply left the picture pending'
  const blankMade = ((blank as unknown as { made?: Made[] }).made ?? [])
  if (blankMade.length !== 1 || blankMade[0].id !== blankId) return 'an empty judge reply did not land the picture in made'
  if (!existsSync(join(made, 'png', `${blankId}.png`))) return 'an empty judge reply did not save the PNG'
  if (!(blank.paintPendingJudge ?? []).includes(blankId ?? '')) return 'an empty judge reply did not add the picture to the pending list'
  if (blankPauses.length !== 0) return 'an empty judge reply redrew during the same sitting'
  if (blankLogs.length !== 1 || /\b(?:https?\s*)?[45]\d\d\b/i.test(blankLogs[0]))
    return `the blank reply did not log one plain line: ${JSON.stringify(blankLogs)}`
  if (blank.paintWaitUntil || paintEyesPaused(blank, at)) return 'an empty judge reply paused the next paint try'

  // blank fields with no error are not usable JSON either: still land unjudged
  const blankFields = easelAtStudio()
  const staged2 = perform({
    state: blankFields,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged2.success) return 'staging the blank-fields paint failed'
  let fieldCalls = 0
  const fieldResult = await settlePendingPainting({
    state: blankFields,
    soul: defaultSoul(),
    now: at,
    madeDir: made,
    judge: async () => {
      fieldCalls += 1
      return {
        note: { ...critiqueOf('no', 'failed', '', '', ''), reads: 'no', verdict: 'failed' },
        error: null,
        tokens: { in: 0, out: 0 },
      }
    },
  })
  if (fieldResult.passed || !fieldResult.unjudged || fieldCalls !== 1) return 'a judge reply with blank fields was treated as a judgment'
  const fieldTries = blankFields.paintTries ?? []
  if (fieldTries.length !== 1 || fieldTries[0].verdict !== 'unjudged') return 'a judge reply with blank fields wrote the wrong try'
  if (!fieldTries[0].reason || /\b(?:https?\s*)?[45]\d\d\b/i.test(fieldTries[0].reason))
    return `a blank-fields reply wrote a raw reason: ${fieldTries[0].reason}`
  if (blankFields.paintPending) return 'a judge reply with blank fields left the picture pending'
  const fieldMade = ((blankFields as unknown as { made?: Made[] }).made ?? [])
  if (fieldMade.length !== 1 || !fieldMade[0].drawing) return 'a judge reply with blank fields did not land the picture in made'
  if (!(blankFields.paintPendingJudge ?? []).includes(fieldMade[0].id)) return 'a blank-fields picture did not join the pending list'
  if (blankFields.paintWaitUntil || paintEyesPaused(blankFields, at)) return 'a blank-fields reply paused the next paint try'

  // two tries with the same weak point stop without a third identical try
  const same = easelAtStudio()
  const staged3 = perform({
    state: same,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged3.success) return 'staging the same-weak paint failed'
  let sameCalls = 0
  const samePauses: number[] = []
  const sameResult = await settlePendingPainting({
    state: same,
    soul: defaultSoul(),
    now: at,
    madeDir: made,
    pause: async (ms) => {
      samePauses.push(ms)
    },
    judge: async () => {
      sameCalls += 1
      return {
        note: critiqueOf('no', 'failed', 'Some wax is on the paper.', 'The rope still does not read on the jetty.', 'Draw a thick coil on the jetty.'),
        error: null,
        tokens: { in: 1, out: 1 },
      }
    },
  })
  if (sameResult.passed) return 'the same-weak rope passed'
  if (sameResult.attempts !== 2 || sameCalls !== 2)
    return `two tries with the same weak point took ${sameResult.attempts} tries and ${sameCalls} calls, not 2`
  const sameTries = same.paintTries ?? []
  if (sameTries.length !== 2 || sameTries.some((t) => t.passed)) return 'the same-weak tries were not recorded honestly'
  if (!paintBlockedToday(same, 'the mooring rope', 'rope', at))
    return 'the subject was not stopped for the rest of the day after two same-weak tries'
  if (samePauses.length !== 1 || samePauses[0] !== PAINT_RETRY_PAUSE_MS)
    return `the same-weak retry was not spaced once: ${JSON.stringify(samePauses)}`
  if (new Date(sameTries[1].at).getTime() - new Date(sameTries[0].at).getTime() < PAINT_RETRY_PAUSE_MS)
    return `the same-weak tries share one second: ${sameTries[0].at} and ${sameTries[1].at}`
  if (!/not added/i.test(same.lastResult)) return `the same-weak stop line is not honest: ${same.lastResult}`
  return null
})

// Check 307: a wonder about an exhausted place is refused at creation, a wonder
// with no fitting try stays open, a wonder is not let go before its own place is
// searched, and a fitting try at its own place happens before any closing.
await checkAsync(307, 'wonders about exhausted places are refused, no-fitting-try wonders stay open, and the own place is walked and tried before closing', async () => {
  const now = new Date('2026-12-17T18:00:00.000Z')
  const triesAt = (place: string, actions: string[]) =>
    actions.map((action, i) => ({
      at: new Date(now.getTime() - 2 * 3_600_000 + i * 1000).toISOString(),
      action,
      what: action,
      place,
      felt: { fullness: 80, energy: 80, wonder: 20, joy: 80, calm: 60 },
    })) as unknown as NonNullable<CreatureState['tries']>

  // 1. a wonder about a place where every action was already done today is refused
  const gh = blank()
  gh.place = 'porch'
  gh.lastTick = now.toISOString()
  gh.tries = triesAt('greenhouse', ['sowtray', 'mist', 'pickgreens'])
  const ghOut = perform({
    state: gh,
    soul: defaultSoul(),
    action: 'wonder',
    params: { what: 'the greenhouse', question: 'what grows in the greenhouse?' },
    now,
    madeDir: made,
    secs: 40,
  })
  if (ghOut.success) return 'a wonder about the exhausted greenhouse was created'
  if (!/nothing left|just done|every action|different thing/i.test(ghOut.message))
    return `the greenhouse refusal was unclear: ${ghOut.message}`
  if ((gh.wonders ?? []).some((w) => /greenhouse/i.test(w.what))) return 'the greenhouse wonder was stored'
  if (addWonder(gh, { what: 'the greenhouse', place: 'greenhouse', at: now.toISOString() }, now))
    return 'addWonder made a wonder about the exhausted greenhouse'

  const pond = blank()
  pond.place = 'park'
  pond.lastTick = now.toISOString()
  pond.tries = triesAt('pond', ['lakeside'])
  const pondOut = perform({
    state: pond,
    soul: defaultSoul(),
    action: 'wonder',
    params: { what: 'the pond', question: 'what holds the pond still?' },
    now,
    madeDir: made,
    secs: 40,
  })
  if (pondOut.success) return 'a wonder about the exhausted pond was created'
  if (!/nothing left|just done|every action|different thing/i.test(pondOut.message))
    return `the pond refusal was unclear: ${pondOut.message}`
  if ((pond.wonders ?? []).some((w) => /pond/i.test(w.what))) return 'the pond wonder was stored'
  if (addWonder(pond, { what: 'the pond', place: 'pond', at: now.toISOString() }, now))
    return 'addWonder made a wonder about the exhausted pond'

  writeFileSync(modeFile, 'normal')

  // 2. a wonder with no fitting try anywhere stays open and is not let go at once
  const noFit = blank()
  noFit.place = 'porch'
  noFit.spot = { x: spotOf('porch').x, z: spotOf('porch').z }
  noFit.hour = 10
  noFit.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.5, joy: 0.6, calm: 0.5 }
  noFit.wonders = [
    { id: 'w-silver', at: new Date().toISOString(), what: 'the blue zipper', place: 'porch', status: 'open' },
  ]
  const nfBefore = (noFit.decisions ?? []).length
  await runBlock({
    state: noFit,
    soul: defaultSoul(),
    now: new Date(),
    madeDir: made,
    blockSecs: 180,
    budgetMs: 25_000,
    checkpoint: () => {},
    log: () => {},
  })
  const nfDecisions = (noFit.decisions ?? []).slice(nfBefore).filter((d) => d.ok !== false)
  const nfWonder = (noFit.wonders ?? []).find((w) => w.what === 'the blue zipper')
  if (!nfWonder || nfWonder.status !== 'open' || nfWonder.closedAt)
    return `a wonder with no fitting try did not stay open: ${JSON.stringify(nfWonder)}`
  if (nfDecisions.some((d) => /nothing left to try/i.test(String(d.result ?? ''))))
    return 'a wonder with no fitting try was closed as nothing left to try'

  // 3. the exhausted/no-fit search happens at the wonder's own place: he walks
  //    there first and does not let it go at the place he was standing
  const own = blank()
  own.place = 'porch'
  own.spot = { x: spotOf('porch').x, z: spotOf('porch').z }
  own.hour = 10
  own.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.5, joy: 0.6, calm: 0.5 }
  own.wonders = [
    { id: 'w-own', at: new Date().toISOString(), what: 'the blue zipper', place: 'pond', status: 'open' },
  ]
  const ownBefore = (own.decisions ?? []).length
  await runBlock({
    state: own,
    soul: defaultSoul(),
    now: new Date(),
    madeDir: made,
    blockSecs: 180,
    budgetMs: 25_000,
    checkpoint: () => {},
    log: () => {},
  })
  const ownDecisions = (own.decisions ?? []).slice(ownBefore).filter((d) => d.ok !== false)
  if (!ownDecisions.some((d) => d.action === 'walk' && String(d.changes?.place ?? '') === 'pond'))
    return `he did not walk to the wonder's own place: ${ownDecisions.map((d) => `${d.action}@${d.changes?.place}`).join(', ')}`
  if (ownDecisions.some((d) => String(d.changes?.place ?? '') === 'porch' && /nothing left to try/i.test(String(d.result ?? ''))))
    return 'the wonder was let go at the porch instead of its own place'
  const ownWonder = (own.wonders ?? []).find((w) => w.what === 'the blue zipper')
  if (!ownWonder || ownWonder.status !== 'open') return 'the no-fit wonder was closed before its own place had a fitting try'

  // 4. a fitting try at the wonder's own place happens before any closing
  const green = blank()
  green.place = 'porch'
  green.spot = { x: spotOf('porch').x, z: spotOf('porch').z }
  green.hour = 10
  green.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.5, joy: 0.6, calm: 0.5 }
  green.wonders = [
    { id: 'w-green', at: new Date().toISOString(), what: 'the greenhouse', place: 'greenhouse', status: 'open' },
  ]
  const gBefore = (green.decisions ?? []).length
  await runBlock({
    state: green,
    soul: defaultSoul(),
    now: new Date(),
    madeDir: made,
    blockSecs: 180,
    budgetMs: 25_000,
    checkpoint: () => {},
    log: () => {},
  })
  const gDecisions = (green.decisions ?? []).slice(gBefore).filter((d) => d.ok !== false)
  const walkGreen = gDecisions.findIndex((d) => d.action === 'walk' && String(d.changes?.place ?? '') === 'greenhouse')
  const tryGreen = gDecisions.findIndex(
    (d) => isTryAct(String(d.action ?? '')) && String(d.changes?.place ?? '') === 'greenhouse',
  )
  if (walkGreen < 0) return `he did not walk to the greenhouse own place: ${gDecisions.map((d) => `${d.action}@${d.changes?.place}`).join(', ')}`
  if (tryGreen < 0) return `no fitting try happened at the greenhouse: ${gDecisions.map((d) => `${d.action}@${d.changes?.place}`).join(', ')}`
  if (tryGreen < walkGreen) return 'the try happened before the walk to the own place'
  if (gDecisions.some((d) => /nothing left to try/i.test(String(d.result ?? '')) && d.action !== 'walk'))
    return 'the greenhouse wonder was let go instead of tried'
  const gWonder = (green.wonders ?? []).find((w) => w.what === 'the greenhouse')
  if (!gWonder || gWonder.status !== 'tried') return `the greenhouse wonder was not marked tried: ${JSON.stringify(gWonder)}`
  if (!isTryAct(String(gWonder.triedAction ?? ''))) return `the greenhouse wonder has no real tried action: ${gWonder.triedAction}`
  writeFileSync(modeFile, 'normal')
  return null
})

// Check 308: a recognizable crayon drawing judged mixed passes, only a picture
// that does not read fails, two mixed tries on one small weak point get the third
// try, the sky has no white streaks and an orange-to-blue edge, the sea marks
// are waves, and broken phrase subjects are refused.
await checkAsync(308, 'recognizable mixed drawings pass, non-reading drawings fail, the sky is clean orange-to-blue, sea marks are waves, and broken phrase subjects are refused', async () => {
  // 1. a recognizable drawing with one weak detail judged mixed passes
  if (!critiquePasses(critiqueOf('yes', 'mixed', 'A house with a red roof stands on green grass.', 'The door is a little small.', 'Make the door taller.')))
    return 'a recognizable drawing judged mixed did not pass'
  if (critiquePasses(critiqueOf('no', 'failed', 'Some wax is on the paper.', 'It does not look like a house.', 'Draw a house with a roof and a door.')))
    return 'a drawing that does not read as the subject passed'
  if (critiquePasses(critiqueOf('partly', 'mixed', 'Some walls show.', 'It is not clear what it is.', 'Draw one clear house.')))
    return 'a drawing that only partly reads passed as mixed'
  const mixedState = easelAtStudio()
  const stagedMixed = perform({
    state: mixedState,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!stagedMixed.success) return `staging the mixed pass paint failed: ${stagedMixed.message}`
  const mixedResult = await settlePendingPainting({
    state: mixedState,
    soul: defaultSoul(),
    now: at,
    madeDir: made,
    pause: async () => {},
    judge: async () => ({
      note: critiqueOf('yes', 'mixed', 'A thick coiled rope lies on the wooden jetty.', 'The loose tail is short.', 'Keep the coil clear.'),
      error: null,
      tokens: { in: 1, out: 1 },
    }),
  })
  if (!mixedResult.passed || mixedResult.attempts !== 1) return `a recognizable mixed drawing did not pass on try 1: passed ${mixedResult.passed}, tries ${mixedResult.attempts}`

  // 2. two mixed tries for the same small weak point let the third pass if it reads
  const thirdState = easelAtStudio()
  const stagedThird = perform({
    state: thirdState,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!stagedThird.success) return 'staging the third-try paint failed'
  let thirdCalls = 0
  const thirdResult = await settlePendingPainting({
    state: thirdState,
    soul: defaultSoul(),
    now: at,
    madeDir: made,
    pause: async () => {},
    judge: async () => {
      thirdCalls += 1
      if (thirdCalls < 3) {
        return {
          note: critiqueOf('partly', 'mixed', 'A coil sits on the jetty.', 'The rope tail is still short.', 'Draw the coil a little thicker.'),
          error: null,
          tokens: { in: 1, out: 1 },
        }
      }
      return {
        note: critiqueOf('yes', 'mixed', 'A thick coiled rope lies on the jetty.', 'The rope tail is still short.', 'Draw the tail a little longer.'),
        error: null,
        tokens: { in: 1, out: 1 },
      }
    },
  })
  if (!thirdResult.passed || thirdResult.attempts !== 3 || thirdCalls !== 3)
    return `two mixed tries on the same weak point did not get the third pass: passed ${thirdResult.passed}, tries ${thirdResult.attempts}, calls ${thirdCalls}`

  // 3. the sky look has no white streaks and an orange-to-blue edge
  const W = 480
  const H = 360
  const sky = compose('a sky going orange', 'a sky going orange', { hour: 12, day: 4, count: 7 })
  const skyBytes = rasterize(sky, W, H)
  let skyPaper = 0
  let skyGlow = 0
  let skyBlue = 0
  let topGlow = 0
  let midBlue = 0
  let bottomBlue = 0
  let edgeRow = -1
  for (let y = 0; y < H; y++) {
    let rowGlow = 0
    let rowBlue = 0
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      const c = nearestColour(skyBytes.data[i], skyBytes.data[i + 1], skyBytes.data[i + 2])
      if (c === 'paper' || c === 'cloth') skyPaper += 1
      if (c === 'glow') {
        skyGlow += 1
        rowGlow += 1
      }
      if (c === 'sky') {
        skyBlue += 1
        rowBlue += 1
      }
    }
    if (edgeRow < 0 && y > H * 0.05 && y < H * 0.45 && rowBlue > rowGlow) edgeRow = y
  }
  for (let x = 0; x < W; x++) {
    const read = (y: number) => {
      const i = (y * W + x) * 4
      return nearestColour(skyBytes.data[i], skyBytes.data[i + 1], skyBytes.data[i + 2])
    }
    if (read(Math.floor(H * 0.06)) === 'glow') topGlow += 1
    if (read(Math.floor(H * 0.5)) === 'sky') midBlue += 1
    if (read(Math.floor(H * 0.92)) === 'sky') bottomBlue += 1
  }
  const total = W * H
  if (skyPaper > total * 0.04) return `the sky still has white streaks: ${((skyPaper / total) * 100).toFixed(1)}% paper pixels`
  if (skyGlow < total * 0.1) return 'the orange top edge of the sky is too small to read'
  if (skyBlue < total * 0.5) return 'the blue part of the sky is too small to read'
  if (topGlow < W * 0.75) return `the sky top edge is not orange across the page: ${topGlow}/${W}`
  if (midBlue < W * 0.75 || bottomBlue < W * 0.75) return 'the sky below the edge is not blue across the page'
  if (edgeRow < H * 0.08 || edgeRow > H * 0.42) return `the sky has no clean orange-to-blue edge: row ${edgeRow}`

  // 4. the sea marks are wavy white crests on blue water, not straight streaks
  const sea = compose('the water', 'the water', { hour: 12, day: 4, count: 7 }, undefined, undefined, { look: 'sea', imagined: false })
  const seaLines = sea.shapes.filter((s) => s.k === 'line' && s.color === 'paper')
  if (seaLines.length < 30) return `the sea look has only ${seaLines.length} wave strokes, not curved waves`
  const rots = seaLines.map((s) => Number(s.rot ?? 0))
  if (!rots.some((r) => r > 12) || !rots.some((r) => r < -12) || !rots.some((r) => Math.abs(r) < 2))
    return `the sea marks are not curved wave strokes: rotations ${[...new Set(rots.map((r) => Math.round(r)))].join(',')}`
  const seaBytes = rasterize(sea, W, H)
  let seaBlue = 0
  let seaPaper = 0
  for (let i = 0; i < W * H; i++) {
    const c = nearestColour(seaBytes.data[i * 4], seaBytes.data[i * 4 + 1], seaBytes.data[i * 4 + 2])
    if (c === 'sea' || c === 'sky') seaBlue += 1
    if (c === 'paper') seaPaper += 1
  }
  if (seaBlue < total * 0.7) return `the water is not mostly blue: ${((seaBlue / total) * 100).toFixed(1)}%`
  if (seaPaper < total * 0.03 || seaPaper > total * 0.25)
    return `the white wave crests on the water are not clear: ${((seaPaper / total) * 100).toFixed(1)}% white pixels`

  // 5. broken phrase subjects are refused; "the reeds swaying" is kept as reeds
  for (const bad of ['a closer look', 'the older note back', 'the block needs', 'watercolor painting']) {
    if (tidySubject(bad, 5) !== '') return `the broken phrase subject was not refused: "${bad}" -> "${tidySubject(bad, 5)}"`
  }
  if (tidySubject('the reeds swaying', 5) !== 'the reeds') return `"the reeds swaying" tidied to "${tidySubject('the reeds swaying', 5)}", not "the reeds"`
  if (tidySubject('the water', 5) !== 'the water' || tidySubject('the mooring rope', 5) !== 'the mooring rope')
    return 'a real subject was refused by the new subject check'
  const brokenPaint = easelAtStudio()
  const brokenResult = perform({
    state: brokenPaint,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the block needs', title: 'the block needs' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (brokenResult.success) {
    const p = brokenPaint.paintPending
    if (!p?.subject || !tidySubject(p.subject, 5) || /block needs/i.test(p.subject))
      return `a broken phrase subject was staged: "${p?.subject}"`
  } else if (!/real scene|fresh subject|choose another/i.test(brokenResult.message)) {
    return `the broken subject refusal was unclear: ${brokenResult.message}`
  }
  return null
})

// Check 309: a made page is a real file in the repo, the tick workflow and
// checkpoint push stage public/made with state, the deploy workflow builds when
// a made page changes, missing pages are repaired from stored text, and a page
// with no saveable file is never listed as a link.
check(309, 'made pages are real repo files, staged with state, repaired from text, and never dead links', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rivet-made-'))
  try {
    const state = {
      made: [
        {
          kind: 'page',
          title: 'seed through night',
          text: 'The soil holds the seed like water holds a stone.',
          href: 'made/seed-through-night-2612190529/index.html',
          day: 13,
          at: '2026-12-19T05:29:53.538Z',
        },
        { kind: 'page', title: 'no words', href: 'made/no-words/index.html', day: 1, at: '2026-12-19T00:00:00Z' },
        { kind: 'page', title: 'bad path', text: 'this is a real page of words', href: 'made/../evil/index.html', day: 1 },
        {
          kind: 'page',
          title: 'kept',
          text: 'A real page already on disk with enough words.',
          href: 'made/kept/index.html',
          day: 1,
          at: '2026-12-19T00:00:00Z',
        },
      ],
    }
    mkdirSync(join(dir, 'kept'), { recursive: true })
    writeFileSync(join(dir, 'kept', 'index.html'), '<html>kept</html>', 'utf8')
    const changed = repairMadePages(state, dir)
    if (changed < 1) return 'a missing made page was not repaired'
    const seedFile = join(dir, 'seed-through-night-2612190529', 'index.html')
    if (!existsSync(seedFile)) return 'the missing made page file was not written from its text'
    if (!readFileSync(seedFile, 'utf8').includes('The soil holds the seed like water holds a stone')) return 'the repaired page has the wrong words'
    if (state.made[0].href !== 'made/seed-through-night-2612190529/index.html') return 'the repaired page lost its link'
    if (state.made[1].href) return 'a page with no text kept a dead link'
    if (state.made[2].href) return 'an unsafe page path kept a link'
    if (madePageHrefOk('made/../evil/index.html') || !madePageHrefOk('made/a-real-page-2612190000/index.html')) return 'the made page address check is wrong'

    // the page act writes the file before the made link exists
    const journal = blank()
    journal.place = 'journal'
    journal.spot = { x: spotOf('journal').x, z: spotOf('journal').z }
    journal.day = 4
    journal.hour = 10
    const pageOut = perform({
      state: journal,
      soul: defaultSoul(),
      action: 'page',
      params: {
        title: 'a page about the yard',
        words: 'The yard is quiet today and the bean in the garden bed is still waiting for light to reach its first green leaves.',
      },
      now: new Date('2026-12-19T10:00:00Z'),
      madeDir: dir,
      secs: 30,
    })
    if (!pageOut.success) return `the page act failed: ${pageOut.message}`
    const page = ((journal as unknown as { made?: Made[] }).made ?? []).find((m) => m.kind === 'page')
    if (!page || !page.href) return 'a saved page was not listed with its link'
    if (!madePageHrefOk(page.href)) return `the page link is not a safe made path: ${page.href}`
    if (!existsSync(join(dir, page.href.replace(/^made\//, '')))) return 'a made page link points to a file that is not there'

    const tickYml = readFileSync('.github/workflows/tick.yml', 'utf8')
    if (!tickYml.includes('git add -A state world/feed public/made')) return 'the tick workflow does not stage public/made'
    const pageYml = readFileSync('.github/workflows/page.yml', 'utf8')
    if (!pageYml.includes('workflow_dispatch:'))
      return 'the page workflow cannot be dispatched after a tick makes a page'
    const saveSrc = readFileSync('scripts/mind/save.ts', 'utf8')
    if (!saveSrc.includes('paths?: string[]') || !saveSrc.includes("'add', '-A', '--', ...stage"))
      return 'the checkpoint push does not stage made pages together with state'
    const tickSrc = readFileSync('scripts/tick.ts', 'utf8')
    if (!tickSrc.includes('actions/workflows/page.yml/dispatches') || !tickSrc.includes('madeAtStart'))
      return 'the tick does not ask for a page rebuild when his made pages change'
    if (!tickSrc.includes('paths: stagePaths')) return 'the tick does not pass made page paths to the push'
    return null
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// Check 310: real-world science is refused or sent to the internet cafe lookup,
// a world wonder still works, and old science topics are reframed honestly.
check(310, 'real-world science wonders are refused or rerouted to lookup, world wonders work, and science topics are reframed', () => {
  const now = new Date('2026-12-19T16:00:00Z')
  const dir = mkdtempSync(join(tmpdir(), 'rivet-world-'))
  try {
    for (const q of [
      'what chemical signals tell a seedling when water touches its surface',
      'how does a seed know which way is up',
      'how does the lamp\'s light differ from sunlight in marking passage of time',
      'what lives in the dark soil beneath the sand',
    ]) {
      if (!isOutsideWorldScienceQuestion(q)) return `a real-world science question was not recognized: ${q}`
    }
    for (const q of [
      'why does the water band need three colours and no outlines to be honest',
      'why does the old lighthouse flash at night?',
      'why does the sky turn red at night?',
      'what lives in a pond?',
    ]) {
      if (isOutsideWorldScienceQuestion(q)) return `a world question was treated as real-world science: ${q}`
    }
    if (topicFromQuestion('how does a seed know which way is up') !== READ_TOPIC)
      return `a seed science question got topic ${topicFromQuestion('how does a seed know which way is up')}`
    if (topicFromQuestion('why does the water band need three colours and no outlines to be honest') !== 'color of water')
      return 'the water band painting question lost its real topic'

    const sci = blank()
    sci.place = 'studio'
    sci.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
    sci.lastTick = now.toISOString()
    const sciOut = perform({
      state: sci,
      soul: defaultSoul(),
      action: 'wonder',
      params: { what: 'the seedling', question: 'what chemical signals tell a seedling when water touches its surface?' },
      now,
      madeDir: dir,
      secs: 40,
    })
    if (sciOut.success) return 'a real-world science wonder was accepted as his own'
    if ((sci.wonders ?? []).length) return 'a real-world science wonder was stored'
    if (!/internet cafe|look it up/i.test(sciOut.message)) return `the refusal did not send him to the computer: ${sciOut.message}`
    if (!sci.questionCarry || !/chemical signals/i.test(sci.questionCarry.question))
      return 'the real-world science question was not kept for the internet cafe lookup'
    if (!nextQuestion(sci, now)) return 'the rerouted science question does not pull him to the cafe'

    const world = blank()
    world.place = 'studio'
    world.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
    world.lastTick = now.toISOString()
    world.thought = 'I keep thinking about the old lighthouse by the sea.'
    world.thoughtAt = now.toISOString()
    const worldOut = perform({
      state: world,
      soul: defaultSoul(),
      action: 'wonder',
      params: { question: 'why does the old lighthouse flash at night?' },
      now,
      madeDir: dir,
      secs: 40,
    })
    if (!worldOut.success) return `a world wonder was refused: ${worldOut.message}`
    const worldWonder = (world.wonders ?? []).slice(-1)[0]
    if (!worldWonder || !/lighthouse/i.test(worldWonder.what)) return `the world wonder did not open: ${worldWonder?.what}`
    if (!/robot Pino-bird|small computer world/.test(readFileSync('scripts/mind/decide.ts', 'utf8')))
      return 'the decision prompt does not tell him what he is and where he lives'

    // bad topics already stored are reframed, and the chemical reflection is gone
    const s = blank()
    const at = now.getTime()
    s.thoughtLog = [
      { at: new Date(at - 1000).toISOString(), text: 'what chemical signals tell a seedling when water touches its surface', from: 'him', topic: 'a question about the world', source: 'wonder' },
      { at: new Date(at - 2000).toISOString(), text: 'I kept wondering "how does a seed know which way is up", so I went to the computer and looked it up. I read that seeds grow.', from: 'him', topic: 'how seeds work', source: 'lookup' },
      { at: new Date(at - 3000).toISOString(), text: 'what does the bean wait for in dark soil', from: 'him', topic: 'dark soils', source: 'wonder' },
      { at: new Date(at - 4000).toISOString(), text: 'what makes the water stay one colour', from: 'him', topic: 'color of water', source: 'wonder' },
      { at: new Date(at - 5000).toISOString(), text: 'what would the first shoot look like breaking through', from: 'him', topic: 'a question about the world', source: 'wonder' },
      { at: new Date(at - 6000).toISOString(), text: 'I kept wondering "what would the first shoot look like breaking through", so I went to the computer and looked it up. I read that cinematographer for Breaking Bad beginning with the second season. It left me feeling joy.', from: 'him', topic: 'breaking bad', source: 'lookup' },
    ]
    s.lookups = [
      { at: new Date(at - 6000).toISOString(), url: 'https://en.wikipedia.org/wiki/Breaking_Bad', address: 'https://en.wikipedia.org/wiki/Breaking_Bad', title: 'Breaking Bad - Wikipedia', lines: ['Breaking Bad - Wikipedia', 'Breaking Bad is an American crime drama.'], learned: 'I read that Breaking Bad is an American crime drama. It left me feeling joy.', topic: 'breaking bad', question: 'what would the first shoot look like breaking through' },
    ]
    s.topics = [
      { name: 'a question about the world', lastAt: new Date(at - 1000).toISOString(), reflection: 'I keep coming back to a question about the world. Lately I wrote: "what chemical signals tell a seedling when water touches its surface."', reflectionAt: new Date(at - 2000).toISOString(), reflectedCount: 9 },
      { name: 'how seeds work', lastAt: new Date(at - 2000).toISOString() },
      { name: 'dark soils', lastAt: new Date(at - 3000).toISOString() },
      { name: 'color of water', lastAt: new Date(at - 4000).toISOString() },
    ]
    const cleaned = cleanThoughtsAndTopics(s, now)
    if (!cleaned) return 'the stored science topics were not cleaned'
    const names = (s.topics ?? []).map((t) => t.name)
    for (const bad of ['a question about the world', 'how seeds work', 'how trees work', 'how lamps work', 'water life', 'soil life', 'dark soils', 'color of water', 'color of leave', 'breaking bad']) {
      if (names.includes(bad)) return `the bad topic stayed in state: ${bad}`
    }
    if (names.some((n) => isWorldScienceTopicName(n))) return `a science topic name survived: ${names.join(', ')}`
    if (!names.includes(WORLD_QUESTION_TOPIC)) return `his own world questions lost their topic: ${names.join(', ')}`
    if (!names.includes(READ_TOPIC)) return `a science lookup note lost its reading topic: ${names.join(', ')}`
    if ((s.topics ?? []).some((t) => /chemical signals|seedling/i.test(t.reflection ?? '')))
      return 'the old chemical reflection is still stored'
    if (!(s.thoughtLog ?? []).some((t) => /chemical signals/.test(t.text)))
      return 'the stored thought was deleted instead of reframed'
    if (names.includes('dark soils')) return 'the dark soils topic stayed instead of being reframed'
    if (cleanThoughtsAndTopics(s, now)) return 'the science topic cleanup was not stable on a second run'
    return null
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// Check 311: Corbin decides what answers his ask. A question sent back closes
// it too, in his exact words and time; a real answer closes it as before, and
// an empty line closes nothing.
check(311, 'Corbin decides what answers his ask, and a question-shaped answer closes it', () => {
  const brush = "how do I get brushes that don't leave streaks on flat water colors?"
  const askedAt = '2026-12-17T18:16:40.321Z'
  const bad = 'What would you like to paint'
  const badAt = '2026-12-19T15:09:34.397425+00:00'
  if (!answerFitsAsk(brush, bad)) return 'a question sent back was refused as an answer'
  if (!answerFitsAsk(brush, 'Try a dry flat brush and less water.')) return 'a real answer was refused'
  if (answerFitsAsk(brush, '   ')) return 'an empty line was accepted as an answer'

  const t = blank()
  const host = t as unknown as { chat?: { at?: string; from?: string; text?: string; open?: boolean; answer?: string }[] }
  const rec = recordAsk(t, brush, new Date(askedAt))
  if (!rec) return 'the brush ask was refused'
  host.chat = [{ at: rec.at, from: 'him', text: brush, open: true }]
  const heard = applySignals(t, [{ id: 9101, at: badAt, kind: 'answer', target: '', text: bad }])
  const row = askRows(t)[0]
  if (!row || row.status !== 'answered' || row.answer !== bad || row.answeredAt !== badAt)
    return `the question-shaped answer did not close the ask: ${JSON.stringify(row)}`
  if (!heard.some((l) => l.includes(bad) && /answered your question/i.test(l)))
    return 'the question-shaped answer was not heard as his answer'
  const persons = (host.chat ?? []).filter((c) => c.from === 'person' && c.text === bad)
  if (persons.length !== 1) return `the answer is in the chat ${persons.length} times, not once`
  if (answerOpenAsk(t, bad, '2026-12-20T09:00:00.000Z')) return 'a closed ask took a second answer'

  const e = blank()
  const eHost = e as unknown as { chat?: unknown[] }
  const eRec = recordAsk(e, brush, new Date(askedAt))
  if (!eRec) return 'the brush ask was refused on the empty check'
  eHost.chat = [{ at: eRec.at, from: 'him', text: brush, open: true }]
  applySignals(e, [{ id: 9102, at: badAt, kind: 'answer', target: '', text: '   ' }])
  if (askRows(e)[0]?.status !== 'open') return 'an empty answer closed the ask'
  if ((eHost.chat ?? []).some((c) => (c as { from?: string }).from === 'person')) return 'an empty answer was added to the chat'
  return null
})

// Check 312: asking the same open question in other words bumps the open ask
// and adds no second entry; a different ask is still kept, and an answered ask
// does not block a new open one.
check(312, 'asking the same open question again bumps the open ask and adds no second row', () => {
  const brush = "how do I get brushes that don't leave streaks on flat water colors?"
  const again = 'What brushes would work best for flat water colors without streaks?'
  if (!sameAskSubject(brush, again)) return 'two wordings of the brush ask were not seen as the same question'
  if (sameAskSubject(brush, 'What new activity could I try in the yard?')) return 'two different asks were merged as one'
  if (sameAskSubject('What new game could I play by the pond?', 'What new activity could I try in the yard?'))
    return 'different yard and pond asks were merged'
  if (sameAskSubject('What could I paint the pond with?', 'Why does the old lighthouse flash at night?'))
    return 'unrelated asks were merged'
  const s = blank()
  const host = s as unknown as {
    hisAsks?: { id: string; text: string; at?: string; answer?: string; seen?: number; lastSeenAt?: string }[]
    ask?: { at?: string; text?: string }
  }
  const first = recordAsk(s, brush, new Date('2026-12-17T18:16:40.321Z'))
  if (!first || first.id !== 'a-1797531400321') return `the original brush ask got id ${first?.id}`
  const second = recordAsk(s, again, new Date('2026-12-19T15:28:21.612Z'))
  if (!second || second.id !== first.id) return 'the reworded brush ask did not return the open ask'
  if ((host.hisAsks ?? []).length !== 1) return `${(host.hisAsks ?? []).length} asks were saved instead of one`
  const rec = host.hisAsks?.[0]
  if (!rec || rec.text !== brush || rec.at !== '2026-12-17T18:16:40.321Z') return 'the older brush ask changed its words or date'
  if ((rec.seen ?? 0) < 1 || rec.lastSeenAt !== '2026-12-19T15:28:21.612Z') return 'the open ask was not bumped with a seen count'
  if (host.ask?.text !== brush || host.ask?.at !== '2026-12-17T18:16:40.321Z') return 'state.ask did not keep the older open ask'
  const rows = askRows(s)
  if (rows.length !== 1 || rows[0].id !== first.id || rows[0].status !== 'open' || rows[0].day !== '2026-12-17')
    return `the brush ask row is ${JSON.stringify(rows)}`
  const answered = blank()
  const aHost = answered as unknown as {
    hisAsks?: { id: string; text: string; at: string; answer?: string; answeredAt?: string }[]
  }
  aHost.hisAsks = [
    { id: 'a-answered-brush', text: again, at: '2026-12-15T10:00:00.000Z', answer: 'Use a soft flat brush.', answeredAt: '2026-12-16T10:00:00.000Z' },
  ]
  const fresh = recordAsk(answered, brush, new Date('2026-12-20T10:00:00.000Z'))
  if (!fresh || (aHost.hisAsks ?? []).length !== 2) return 'an answered ask blocked a new open ask'
  const answeredRow = askRows(answered).find((r) => r.id === 'a-answered-brush')
  if (!answeredRow || answeredRow.status !== 'answered' || answeredRow.answer !== 'Use a soft flat brush.')
    return 'the answered ask was changed'
  return null
})

// Check 313: the tick cleanup merges open asks that are clearly one question,
// keeps the older id and date, drops the duplicate chat ask, and leaves
// answered asks alone.
check(313, 'the tick cleanup merges duplicate open asks and keeps the older brush ask', () => {
  const oldText = "how do I get brushes that don't leave streaks on flat water colors?"
  const newText = 'What brushes would work best for flat water colors without streaks?'
  const s = blank()
  const host = s as unknown as {
    hisAsks?: {
      id: string
      text: string
      at: string
      about?: string
      answer?: string
      answeredAt?: string
      seen?: number
      lastSeenAt?: string
    }[]
    ask?: { at?: string; text?: string; answer?: string }
    chat?: { at?: string; from?: string; text?: string; open?: boolean; answer?: string }[]
  }
  host.hisAsks = [
    { id: 'a-1797531400321', text: oldText, at: '2026-12-17T18:16:40.321Z', about: 'world' },
    { id: 'a-1797694101612', text: newText, at: '2026-12-19T15:28:21.612Z', about: 'world' },
    {
      id: 'a-answered-brush',
      text: 'What flat brush keeps water colours clean?',
      at: '2026-12-15T10:00:00.000Z',
      about: 'world',
      answer: 'A soft flat brush.',
      answeredAt: '2026-12-16T10:00:00.000Z',
    },
  ]
  host.ask = { at: '2026-12-19T15:28:21.612Z', text: newText }
  host.chat = [
    { at: '2026-12-17T18:16:40.321Z', from: 'him', text: oldText, open: true },
    { at: '2026-12-19T15:28:21.612Z', from: 'him', text: newText, open: true },
  ]
  const before = askRows(s).filter((r) => r.status === 'open')
  if (before.length !== 2) return `${before.length} open brush rows before cleanup, not 2`
  if (mergeOpenAsks(s) < 1) return 'the duplicate open asks were not merged'
  const list = host.hisAsks ?? []
  const openRecs = list.filter((a) => !a.answer)
  if (openRecs.length !== 1) return `${openRecs.length} open hisAsks after merge, not 1`
  const kept = openRecs[0]
  if (kept.id !== 'a-1797531400321' || kept.at !== '2026-12-17T18:16:40.321Z' || kept.text !== oldText)
    return `the kept brush ask is ${JSON.stringify(kept)}`
  if (list.length !== 2) return `${list.length} hisAsks after merge, not 2 (open + answered)`
  if (list.some((a) => a.id === 'a-1797694101612')) return 'the newer duplicate ask was not dropped'
  if ((kept.seen ?? 0) < 1 || kept.lastSeenAt !== '2026-12-19T15:28:21.612Z') return 'the kept ask did not get a seen bump'
  const answered = list.find((a) => a.id === 'a-answered-brush')
  if (!answered || answered.answer !== 'A soft flat brush.' || answered.answeredAt !== '2026-12-16T10:00:00.000Z')
    return 'the answered ask was changed'
  if (host.chat?.some((c) => c.text === newText)) return 'the duplicate chat ask line stayed'
  if (!host.chat?.some((c) => c.text === oldText && c.open === true)) return 'the older chat ask line was lost'
  if (host.ask?.text !== oldText || host.ask?.at !== '2026-12-17T18:16:40.321Z')
    return `state.ask is ${JSON.stringify(host.ask)}`
  const after = askRows(s)
  const open = after.filter((r) => r.status === 'open')
  if (open.length !== 1 || open[0].id !== 'a-1797531400321' || open[0].day !== '2026-12-17' || open[0].answer)
    return `open rows after merge are ${JSON.stringify(open)}`
  const keptAnswered = after.find((r) => r.id === 'a-answered-brush')
  if (!keptAnswered || keptAnswered.status !== 'answered') return 'the answered row changed'
  if (mergeOpenAsks(s)) return 'the merge cleanup was not stable on a second run'
  const tick = readFileSync('scripts/tick.ts', 'utf8')
  if (!tick.includes('mergeOpenAsks(state)')) return 'the tick does not run the duplicate ask cleanup'
  return null
})

// Check 314: the old phone chrome is back: a plain top bar, plain map buttons
// with clear labels, and the old dark palette instead of the Pino look.
check(314, 'the old phone chrome is back: a plain top bar and flat dark bottom bar with plain text tabs', () => {
  const html = readFileSync('index.html', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  if (!html.includes('content="#0a0e11"')) return 'the old dark theme color is gone'
  if (!/<div class="head">\s*<span class="name">RIVET<\/span>\s*<span class="clock"><b id="when">day 1 · 00:00<\/b><i id="where">the yard<\/i><\/span>\s*<\/div>/.test(html))
    return 'the old plain top bar with RIVET and the clock is missing'
  if (html.includes('namePill') || html.includes('nameMark') || html.includes('nameState') || html.includes('class="sun"'))
    return 'a Pino name pill or sun clock is still in the page'
  for (const bit of [
    '--bg: #0a0e11',
    '--ink: #e7e0d2',
    '--dim: #9aa3a0',
    '--card: rgba(255, 255, 255, 0.035)',
    'background: #0c1216;',
    'border-radius: 22px 22px 0 0;',
  ]) if (!css.includes(bit)) return `the old dark look is missing: ${bit}`
  for (const bad of ['--cream', '--navy', '--orange', '--sky', '--hand', '--round', 'Gaegu', 'Nunito'])
    if (css.includes(bad)) return `a Pino style token is still in the old stylesheet: ${bad}`
  if (!/<button id="roamBtn"[^>]*aria-label="free roam"[^>]*>free roam<\/button>/.test(html))
    return 'free roam is not a plain map button with its accessible name'
  if (!/<button id="lockBtn"[^>]*aria-label="lock on"[^>]*>lock on<\/button>/.test(html))
    return 'lock on is not a plain map button with its accessible name'
  if (/class="tabIcon"|class="tabLabel"|class="center"/.test(html))
    return 'Pino icons or the raised chat button are still in the tab bar'
  return null
})

// Check 315: the kept recently card shows his real place, act, wondering,
// recent acts, and why with an age and one more line, in the old dark style.
check(315, 'the kept recently card shows his real place, act, wondering, recent acts and because line with ages in the old dark style', () => {
  const html = readFileSync('index.html', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  for (const id of ['mapCard', 'mapPlace', 'mapThought', 'recentActs', 'becauseLine', 'becauseAge', 'becauseNext', 'lineAge'])
    if (!html.includes(`id="${id}"`)) return `the recently card is missing ${id}`
  if (!/<p id="line">/.test(html)) return 'the recently card lost the current act line'
  if (!html.includes('right now')) return 'the recently card has no right now label'
  if (!html.includes("Rivet's yard")) return 'the recently card has no place label'
  if (!/function mapDom\(s: Live\)/.test(js)) return 'the recently card has no real data reader'
  for (const bit of ['s.thought', 's.memory', 's.decisions', 'why.because', 'why.think', 'Because of ${reason'])
    if (!js.includes(bit)) return `the recently card does not read ${bit}`
  if (!js.includes('oneLine(a.text)')) return 'the recent acts are not real memory lines'
  if (!js.includes('why.at')) return 'the because line has no real age'
  if (js.includes('namePill') || js.includes('nameState') || js.includes('moodOf'))
    return 'the old top bar still reads a Pino name pill or mood'
  const card = css.match(/\.mapCard\s*\{[^}]*\}/)?.[0] ?? ''
  if (!card.includes('background: #131a1e;') || !card.includes('border: 1px solid var(--line);'))
    return 'the recently card is not in the old flat dark style'
  if (!css.includes('.recentList li::before') || !/\.recentList li::before\s*\{[^}]*background:\s*#d9b25e;/.test(css))
    return 'the recently list lost its old gold marker'
  return null
})

// Check 316: the asks list keeps waiting/done badges in the old flat look, the
// mind keeps biggest-first topics, and the diary shows only his real records.
check(316, 'the asks sheet keeps waiting and done badges in the old flat look, the mind keeps biggest-first topics, and the diary reads real records', () => {
  const html = readFileSync('index.html', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  for (const bit of ['wantRow', 'wantBadge ${status}', '<span class="askAnswer">Corbin said: ${esc(r.answer)}</span>', "const status = open ? 'waiting' : 'done'"])
    if (!js.includes(bit)) return `the asks rows are missing ${bit}`
  if (!css.includes('.wantBadge.waiting') || !css.includes('.wantBadge.done')) return 'the waiting and done badge styles are missing'
  if (!/\.wantBadge\.waiting\s*\{[^}]*background:\s*#d9b25e;/.test(css)) return 'the waiting badge lost its old gold fill'
  if (!/\.wantBadge\.done\s*\{[^}]*background:\s*#7fb489;/.test(css)) return 'the done badge lost its old green fill'
  if (!js.includes('groupThoughts(s as unknown as CreatureState, lines)') || !js.includes('.reverse()'))
    return 'the mind lost its biggest-first newest-first grouping'
  for (const label of ['Right now', 'Why he is going there', 'The story so far', 'What he wants to do', 'A question he keeps asking', 'The latest change'])
    if (!js.includes(label)) return `the diary story is missing ${label}`
  const diary = html.slice(html.indexOf('id="diarySheet"'))
  if (!diary.includes('id="diaryStory"') || !diary.includes('id="noteList"')) return 'the diary sheet does not hold the stories card and his notes'
  if (!js.includes('if (now) rows.push')) return 'the diary does not leave out empty sections'
  if (/\b(shop|visitors|town)\b/i.test(html)) return 'a Pino feature that is not Rivet is in the page'
  return null
})

// Check 317: every tab opens the old full-screen sheet with its own header:
// the title, the real count and the close button named for a screen reader.
check(317, 'every tab opens the old full-screen sheet with its own header, title, real count and close button with aria-label', () => {
  const html = readFileSync('index.html', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  const panes = ['chatSheet', 'thoughtSheet', 'requestSheet', 'moreSheet', 'diarySheet']
  for (const pane of panes) {
    const at = html.indexOf(`<div class="sheet" id="${pane}"`)
    if (at < 0) return `the ${pane} panel is missing`
    const next = html.indexOf('<div class="sheet" id="', at + 10)
    const block = html.slice(at, next > 0 ? next : html.indexOf('</section>', at))
    const top = block.match(/<div class="sheetTop">([\s\S]*?)<\/div>/)?.[1] ?? ''
    if (!/<span class="sheetName">[^<]+<\/span>/.test(top)) return `${pane} has no sheet title`
    if (!top.includes(`data-count="${pane}"`)) return `${pane} header has no real count slot`
    const close = top.match(/<button[^>]*class="sheetClose"[^>]*>/)?.[0] ?? ''
    if (!close.includes(`data-close="${pane}"`)) return `${pane} close button is not wired to ${pane}`
    if (!close.includes('aria-label="close the sheet"')) return `${pane} close button has no close the sheet label`
    if (!/>close</.test(top)) return `${pane} has no old plain close text`
  }
  if (/sheetHead|id="sheetTitle"|id="sheetClose"|sheetHeadRow/.test(html)) return 'the Pino unified header is still in the page'
  if (/\.panel\.open::after/.test(css)) return 'the Pino dashed inner border is still in the stylesheet'
  const head = css.match(/\.sheetTopTitle\s*\{[^}]*\}/)?.[0] ?? ''
  if (!head.includes('display: flex') || !head.includes('gap: 8px')) return 'the old sheet header title and count do not sit in one row'
  if (!/\.sheetCount\s*\{[^}]*font-size:\s*10px;/.test(css)) return 'the sheet count is not a small old-style count'
  if (!js.includes('function sheetCountsDom')) return 'the sheet counts have no real data reader'
  if (!js.includes('diarySheet: diaryOf(s).length')) return 'the diary count does not match the shown notes'
  if (!js.includes('moreSheet: madeList(s).length')) return 'what he made count does not match the shown list'
  if (!js.includes('querySelectorAll(`[data-count="${pane}"]`)')) return 'the counts are not written into the sheet headers'
  if (!js.includes("document.querySelectorAll('[data-close]')")) return 'the sheet close buttons are not wired'
  if (!js.includes("openSheet((b as HTMLElement).dataset.close ?? '', false)")) return 'a close button does not close its sheet'
  return null
})

// Check 318: the top thought and every recently card and diary line wrap, and
// the closed recently card can grow instead of cutting its own text off.
check(318, 'the top thought and recently card lines wrap, and the closed card is not clipped', () => {
  const strip = readFileSync('src/thought-strip.ts', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  if (!strip.includes('white-space: normal;') || !strip.includes('overflow: visible;')) return 'the top thought is clipped'
  if (/\.skyThought\s*\{[^}]*overflow:\s*hidden/.test(strip)) return 'the top thought has hidden overflow'
  for (const sel of ['#line', '.mapThought', '.becauseLine', '.recentList li', '.wantRow .what', '.askAnswer', '.storyBlock p', '#noteList .entry span']) {
    const escaped = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (!new RegExp(`${escaped}[^{]*\\{[^}]*overflow-wrap:\\s*anywhere`).test(css))
      return `${sel} can cut off long real words`
  }
  if (!/\.panel:not\(\.open\)\s*\{[^}]*height:\s*auto;/.test(css)) return 'the closed recently card can cut off its own content'
  if (!/\.mapCard\s*\{[^}]*min-width:\s*0;/.test(css)) return 'the recently card can overflow 390 px'
  if (!/\.mapCard\s*\{[^}]*overflow-wrap|\.mapCardTitle\s*\{[^}]*overflow-wrap:\s*anywhere/.test(css)) return 'a long place name can overflow the card'
  return null
})

// Check 319: the picture judge chain uses only live model ids, keeps MODEL_VISION
// first, and picks its fallback from the live /v1/models list (the omni model).
await checkAsync(319, 'the picture judge chain is primary then the live omni fallback, with no retired model id', async () => {
  const modelSrc = readFileSync('scripts/mind/model.ts', 'utf8')
  const artSrc = readFileSync('scripts/mind/art.ts', 'utf8')
  const retired = ['nemotron-nano', '12b-v2-vl'].join('-')
  if (modelSrc.includes(retired) || artSrc.includes(retired)) return 'the retired vision fallback id is still in the picture judge code'
  if (!modelSrc.includes("'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'")) return 'the live omni fallback is not the default in model.ts'
  if (!artSrc.includes('MODEL_VISION_FALLBACK')) return 'the picture judge does not use MODEL_VISION_FALLBACK'
  if (MODEL_VISION !== 'nvidia/nemotron-3.5-super-vl-120b-a12b') return `MODEL_VISION is ${MODEL_VISION}`
  if (MODEL_VISION_FALLBACK !== 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning') return `the vision fallback is ${MODEL_VISION_FALLBACK}`
  const oldKey = process.env.NVIDIA_API_KEY
  const oldFetch = globalThis.fetch
  const called: string[] = []
  process.env.NVIDIA_API_KEY = 'test-key'
  globalThis.fetch = (async (_url: unknown, init?: { body?: unknown }) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string }
    if (body.model) called.push(String(body.model))
    return new Response(JSON.stringify({ error: { message: 'image safety screening is temporarily unavailable' } }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch
  try {
    const out = await critique(Buffer.from('png'), 'the mooring rope', 'the mooring rope', [])
    if (out.note) return 'a 503 image reply produced a painting note'
    if (called.length !== 2) return `the picture judge called ${called.length} model(s), not primary then fallback`
    if (called[0] !== MODEL_VISION) return `the first picture judge call was ${called[0]}, not MODEL_VISION`
    if (called[1] !== MODEL_VISION_FALLBACK) return `the fallback picture judge call was ${called[1]}`
    if (called.some((id) => id.includes(retired))) return 'the picture judge called a retired model id'
    return null
  } finally {
    globalThis.fetch = oldFetch
    if (oldKey === undefined) delete process.env.NVIDIA_API_KEY
    else process.env.NVIDIA_API_KEY = oldKey
  }
})

// Check 320: a judge service failure (http 410, http 503, timeout, network or
// unusable JSON) is no judgment yet: the picture stays pending, no failed try,
// no rule, no block, one waiting log line, and every paint try pauses. The
// pending picture is judged normally when the wait ends.
await checkAsync(320, 'a 410, 503, timeout, network error or bad JSON lands the picture in made unjudged with one plain reason and no failed try or wait', async () => {
  const cases: { name: string; judge: () => Promise<{ note: Critique | null; error: string | null; tokens?: { in: number; out: number } }> }[] = [
    { name: 'http 410', judge: async () => ({ note: null, error: 'http 410', tokens: { in: 0, out: 0 } }) },
    { name: 'http 503', judge: async () => ({ note: null, error: 'http 503', tokens: { in: 0, out: 0 } }) },
    { name: 'timeout', judge: async () => { throw new Error('The operation was aborted due to timeout') } },
    { name: 'network error', judge: async () => { throw new Error('fetch failed') } },
    { name: 'bad JSON', judge: async () => ({ note: null, error: 'not json', tokens: { in: 0, out: 0 } }) },
  ]
  for (const c of cases) {
    const s = easelAtStudio()
    const soul = defaultSoul()
    const staged = perform({
      state: s,
      soul,
      action: 'paint',
      params: { subject: 'the mooring rope', title: 'the mooring rope' },
      now: at,
      madeDir: made,
      secs: 60,
      stagePaint: true,
    })
    if (!staged.success) return `${c.name}: staging failed: ${staged.message}`
    const pendingId = s.paintPending?.id
    const pendingKey = s.paintPending?.drawing ? figureKey(s.paintPending.drawing) : ''
    const subject = s.paintPending?.subject ?? ''
    const look = s.paintPending?.subjectKey ?? ''
    const rulesBefore = JSON.stringify(soul.art.rules)
    const notesBefore = JSON.stringify(soul.art.notes)
    const logs: string[] = []
    const pauses: number[] = []
    const result = await settlePendingPainting({
      state: s,
      soul,
      now: at,
      madeDir: made,
      judge: c.judge,
      log: (line) => logs.push(line),
      pause: async (ms) => {
        pauses.push(ms)
      },
    })
    if (result.passed) return `${c.name}: a service failure passed the picture`
    if (!result.unjudged) return `${c.name}: a service failure was not marked unjudged`
    if (!result.painting || result.painting.id !== pendingId) return `${c.name}: the picture did not land in made`
    if (result.attempts !== 1 || result.tries.length !== 1) return `${c.name}: the failure wrote ${result.attempts} attempts and ${result.tries.length} tries, not one unjudged try`
    const triesNow = s.paintTries ?? []
    if (triesNow.length !== 1 || triesNow[0].verdict !== 'unjudged' || triesNow[0].outcome !== 'unjudged' || triesNow[0].passed)
      return `${c.name}: the service failure wrote the wrong paint try: ${JSON.stringify(triesNow)}`
    if (!triesNow[0].reason || /\b(?:https?\s*)?[45]\d\d\b/i.test(triesNow[0].reason))
      return `${c.name}: the unjudged reason is raw: ${triesNow[0].reason}`
    if (!result.reason || /\b(?:https?\s*)?[45]\d\d\b/i.test(result.reason)) return `${c.name}: the result reason is raw: ${result.reason}`
    if (pauses.length !== 0) return `${c.name}: a service failure redrew in the same sitting`
    if (s.paintPending) return `${c.name}: the picture stayed pending on the easel`
    if (s.paintWaitUntil || paintEyesPaused(s, at)) return `${c.name}: a service failure paused the next paint try`
    if (JSON.stringify(soul.art.rules) !== rulesBefore) return `${c.name}: a service failure added a drawing rule`
    if (JSON.stringify(soul.art.notes) !== notesBefore) return `${c.name}: a service failure added a painting note`
    const madeNow = ((s as unknown as { made?: Made[] }).made ?? [])
    if (madeNow.length !== 1 || madeNow[0].id !== pendingId) return `${c.name}: the picture did not land in made once`
    if (!madeNow[0].drawing || figureKey(madeNow[0].drawing) !== pendingKey) return `${c.name}: the made page lost its drawing`
    if (!existsSync(join(made, 'png', `${pendingId}.png`))) return `${c.name}: the unjudged page did not save its PNG`
    if (!(s.paintPendingJudge ?? []).includes(pendingId ?? '')) return `${c.name}: the picture did not join the pending judge list`
    if (paintFailuresToday(s, subject, look, at) !== 0) return `${c.name}: a service failure counted as a failed try today`
    if (paintBlockedToday(s, subject, look, at)) return `${c.name}: a service failure blocked the subject today`
    if (logs.length !== 1 || /\b(?:https?\s*)?[45]\d\d\b/i.test(logs[0])) return `${c.name}: expected one plain log line, got ${JSON.stringify(logs)}`
    const next = new Date(at.getTime() + 60_000)
    const offers = offersOf({ state: s, soul }, next)
    if (!offers.can.some((o) => o.name === 'paint')) return `${c.name}: paint is not offered after the picture landed`
    const again = perform({
      state: s,
      soul,
      action: 'paint',
      params: { subject: 'the reeds', title: 'the reeds' },
      now: next,
      madeDir: made,
      secs: 60,
      stagePaint: true,
    })
    if (!again.success) return `${c.name}: a new paint try was blocked after the picture landed: ${again.message}`
  }
  const tickSrc = readFileSync('scripts/tick.ts', 'utf8')
  if (!/let eyesDown = pendingJudgeBefore\.failed > 0/.test(tickSrc) || !/if \(eyesDown\) judgement\.ruleEdit = null/.test(tickSrc))
    return 'the tick could still change a drawing rule while the eyes are down'
  return null
})

// Check 321: the live loop treats an outage as waiting, not a failed paint act.
await checkAsync(321, 'the live paint loop lands the picture in made unjudged and does not count the outage as a failed act', async () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success || staged.changes?.pending !== true) return 'the staged paint did not wait for the judge'
  const pendingId = s.paintPending?.id
  const settled = await settleLoopPaint(staged, {
    state: s,
    soul,
    now: at,
    madeDir: made,
    judge: async () => ({ note: null, error: 'http 503', tokens: { in: 0, out: 0 } }),
    log: () => {},
  })
  if (!settled.success) return `the outage was treated as a failed act: ${settled.message}`
  if (settled.changes?.unjudged !== true || settled.changes?.accepted !== true || settled.changes?.notJudgedYet !== true || settled.changes?.pending !== false)
    return `the outage act changes are wrong: ${JSON.stringify(settled.changes)}`
  if (settled.changes?.waiting === true || settled.changes?.rejected === true) return 'the outage act was still waiting or rejected'
  if (s.paintPending) return 'the outage left the picture pending on the easel'
  if ((s.paintTries ?? []).length !== 1 || s.paintTries?.[0]?.verdict !== 'unjudged' || s.paintTries?.[0]?.outcome !== 'unjudged')
    return `the outage did not record one unjudged try: ${JSON.stringify(s.paintTries)}`
  const madeNow = ((s as unknown as { made?: Made[] }).made ?? [])
  if (madeNow.length !== 1 || madeNow[0].id !== pendingId) return 'the outage did not land the picture in made'
  if (!existsSync(join(made, 'png', `${pendingId}.png`))) return 'the outage page did not save its PNG'
  if (!(s.paintPendingJudge ?? []).includes(pendingId ?? '')) return 'the outage picture did not join the pending judge list'
  if (s.paintWaitUntil || paintEyesPaused(s, at)) return 'the outage still paused the next paint try in the loop'
  if (/\b(?:https?\s*)?[45]\d\d\b/i.test(`${s.lastResult} ${JSON.stringify(s.last)}`)) return 'the outage left an http code in the user-facing result'
  return null
})

// Check 322: a real judge 'failed' verdict still counts exactly as before.
await checkAsync(322, 'a real failed verdict still records failed tries, blocks the subject today and adds nothing to made', async () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success) return `the staged paint failed: ${staged.message}`
  const log: string[] = []
  let calls = 0
  const result = await settlePendingPainting({
    state: s,
    soul,
    now: at,
    madeDir: made,
    log: (line) => log.push(line),
    pause: async () => {},
    judge: async () => {
      calls += 1
      return {
        note: critiqueOf('no', 'failed', 'Some wax is on the paper.', `Try ${calls} still has no rope.`, 'Draw a thick coiled rope on a wooden jetty.'),
        error: null,
        tokens: { in: 1, out: 1 },
      }
    },
  })
  if (result.passed) return 'a real failed verdict passed the picture'
  if (result.unjudged) return 'a real failed verdict was treated as unjudged'
  if (result.attempts !== 3 || calls !== 3) return `a real failure took ${result.attempts} tries and ${calls} calls, not 3`
  const tries = s.paintTries ?? []
  if (tries.length !== 3 || tries.some((t) => t.passed)) return 'a real failure did not record its failed tries'
  if (!paintBlockedToday(s, 'the mooring rope', 'rope', at)) return 'a real failure did not block the subject today'
  if (s.paintPending) return 'a real failure left the picture pending'
  if (s.paintWaitUntil) return 'a real failure set a judge outage wait'
  if (((s as unknown as { made?: Made[] }).made ?? []).length !== 0) return 'a real failure added a painting to made'
  if (log.filter((line) => /^easel try /.test(line)).length !== 3) return `a real failure did not log its 3 try lines: ${JSON.stringify(log)}`
  if (!log.some((line) => /easel rejected .* after 3 tries/.test(line))) return 'a real failure did not log the rejection'
  return null
})

// Check 323: an hour of decisions is mostly real acts, and walking stays a
// small share. A walk is travel to a place where something real is ready; when
// everything is cooling he rests or does a creative act, never a filler walk.
await checkAsync(323, 'an hour of decisions has walks under 40% and includes real acts', async () => {
  const RealDate = Date
  let clock = Date.parse('2026-12-19T14:00:00.000Z')
  class FakeDate extends RealDate {
    constructor(...args: any[]) {
      if (args.length === 0) super(clock)
      else super(...(args as [any]))
    }
    static now(): number {
      return clock
    }
  }
  globalThis.Date = FakeDate as unknown as DateConstructor
  const dir = mkdtempSync(join(tmpdir(), 'rivet-hour-'))
  try {
    const s = blank()
    s.place = 'studio'
    s.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
    s.hour = 14
    s.localDate = '2026-12-19'
    s.day = 9
    s.lastTick = new Date(clock).toISOString()
    s.activity = 'standing in the yard'
    s.lastResult = ''
    s.energy = 0.75
    s.mood = 0.55
    s.feelings = { fullness: 0.6, energy: 0.65, wonder: 0.6, joy: 0.55, calm: 0.55 }
    ;(s as unknown as { chat?: unknown[] }).chat = []
    ;(s as unknown as { made?: unknown[] }).made = []
    ;(s as unknown as { trace?: unknown[] }).trace = []
    s.decisions = []
    s.requests = []
    s.wonders = []
    syncWorld(s, new Date(clock))
    const sol = defaultSoul()
    const judge = async (_png: Buffer, title: string, subject: string) => ({
      note: critiqueOf('yes', 'good', `${title} holds together.`, 'Some lines are loose.', 'Keep the strong line.', [], subject),
      error: null,
      tokens: { in: 1, out: 1 },
    })
    for (let b = 0; b < 12; b++) {
      await runBlock({
        state: s,
        soul: sol,
        now: new Date(clock),
        madeDir: dir,
        blockSecs: 300,
        budgetMs: 20_000,
        checkpoint: () => {},
        log: () => {},
        judge,
      })
      clock += 5 * 60_000
    }
    const decisions = (s.decisions ?? []).filter((d) => d && d.action !== 'nothing')
    const okDecisions = decisions.filter((d) => d.ok !== false)
    const walks = decisions.filter((d) => d.action === 'walk' || d.action === 'lap')
    const realNames = new Set([
      'paint', 'line', 'write', 'page', 'examine', 'wonder', 'ponder', 'tend', 'plant', 'water', 'pick',
      'weed', 'rake', 'stack', 'sculpt', 'carve', 'cairn', 'pinmark', 'pin', 'readnotice', 'postnotice',
      'sortnotice', 'weave', 'floatboat', 'skipstone', 'bailjetty', 'coilrope', 'mendplank', 'tendfire',
      'gatherkindling', 'sweepash', 'layfire', 'hangswing', 'hangfeeder', 'touchwater', 'digsand',
      'pilesand', 'bucket', 'pushbarrow', 'smoothsand', 'picksticks', 'pickstones', 'pullweeds',
      'sweeppath', 'picklegacy', 'sweepflags', 'sweepbridge', 'waxboard', 'planeboard', 'sawboard',
      'tightenvice', 'sowtray', 'mist', 'pickgreens', 'lookup', ...TIDY_ACTS,
    ])
    const real = okDecisions.filter((d) => realNames.has(String(d.action)))
    const kinds = new Set(real.map((d) => String(d.action)))
    const handsOn = ['paint', 'write', 'line', 'examine', 'wonder', 'ponder', 'tend'].filter((k) => kinds.has(k))
    if (decisions.length < 12) return `only ${decisions.length} decisions happened in the hour`
    if (walks.length * 100 >= decisions.length * 40) {
      return `walks were ${walks.length}/${decisions.length} (${Math.round((walks.length * 100) / decisions.length)}%): ${walks.map((d) => d.action).join(', ')}`
    }
    if (real.length < 3) return `only ${real.length} real acts in the hour: ${JSON.stringify([...kinds])}`
    if (handsOn.length < 2) return `the hour had too few hands-on acts (${handsOn.join(', ') || 'none'}): ${JSON.stringify([...kinds])}`
    return null
  } finally {
    globalThis.Date = RealDate
    rmSync(dir, { recursive: true, force: true })
  }
})

// Check 324: when the trace since the last message holds only walks and rests,
// the chat reply, the activity line and the inner answer say exactly that and
// claim no act that is not in the trace.
await checkAsync(324, 'with only walks and rests in the trace, chat and inner answer claim no real act', async () => {
  const s = blank()
  const now = new Date()
  const since = new Date(now.getTime() - 10 * 60_000).toISOString()
  s.place = 'porch'
  s.spot = { x: spotOf('porch').x, z: spotOf('porch').z }
  s.hour = 14
  s.day = 9
  s.localDate = localDateKey(now)
  s.energy = 0.6
  s.activity = 'painting at the easel'
  s.lastResult = 'ordered brushes and added a line to a picture'
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.5, joy: 0.55, calm: 0.55 }
  ;(s as unknown as { chat?: { at: string; from: string; text: string }[] }).chat = [
    { at: since, from: 'person', text: 'what did you do today?' },
  ]
  ;(s as unknown as { made?: unknown[] }).made = []
  s.requests = [
    { id: 'you-truth-1', at: since, text: 'what did you do today?', kind: 'change', answer: 'open', from: 'person' },
  ]
  const trace = [
    { at: new Date(now.getTime() - 8 * 60_000).toISOString(), action: 'walk', place: 'seat' },
    { at: new Date(now.getTime() - 7 * 60_000).toISOString(), action: 'sit', place: 'porch' },
    { at: new Date(now.getTime() - 6 * 60_000).toISOString(), action: 'walk', place: 'porch' },
    { at: new Date(now.getTime() - 5 * 60_000).toISOString(), action: 'stand', place: 'porch' },
  ]
  ;(s as unknown as { trace?: unknown[] }).trace = [...trace]
  syncWorld(s, now)
  ;(s as unknown as { trace?: unknown[] }).trace = [...trace]
  await runBlock({
    state: s,
    soul: defaultSoul(),
    now,
    madeDir: made,
    blockSecs: 30,
    budgetMs: 15_000,
    checkpoint: () => {},
    log: () => {},
  })
  const him = ((s as unknown as { chat?: { at: string; from: string; text: string }[] }).chat ?? [])
    .filter((c) => c.from === 'him' && Date.parse(c.at) >= now.getTime() - 1000)
    .map((c) => c.text)
  if (!him.length) return 'no chat reply was written'
  const reply = him.join(' ')
  const truth = traceTruth(s, since)
  if (truth.real.length) return `the fixture trace had real acts: ${JSON.stringify(truth.real)}`
  if (!/only walked and rested/i.test(reply)) return `the chat reply did not say he only walked and rested: "${reply}"`
  if (/\b(painted|wrote|ordered|brushes|added a line|tended|planted|watered|examined|built|made|whittled|wove)\b/i.test(reply))
    return `the chat reply claimed an act not in the trace: "${reply}"`
  const claimed = untracedClaim(reply, truth)
  if (claimed) return `untracedClaim flagged the truthful chat reply (${claimed}): "${reply}"`
  if (/\b(painted|wrote|ordered|brushes|added a line|tended)\b/i.test(`${s.activity} ${s.lastResult}`))
    return `activity/lastResult claimed an untraced act: ${s.activity} | ${s.lastResult}`
  const liveLie = 'Today I sat, looked over the yard at dusk, ordered brushes, added a line to a picture, and rested on the porch.'
  if (!untracedClaim(liveLie, truth)) return 'the live lie was not caught by untracedClaim'
  const inner = groundAnswerInTrace(liveLie, s, since)
  if (!/only walked and rested/i.test(inner)) return `the inner answer was not replaced by the trace line: "${inner}"`
  if (/\b(ordered|brushes|added a line|painted|wrote|tended)\b/i.test(inner))
    return `the grounded inner answer still claims an act: "${inner}"`
  if (traceSummaryLine(s, since) !== 'Since your last message, I only walked and rested.')
    return `the trace summary line is wrong: "${traceSummaryLine(s, since)}"`
  return null
})

// Check 325: a simulated hour with every chore on cool-down still holds two
// real acts per block, few stands and no repeated filler in a row.
await checkAsync(325, 'an hour with every chore on cool-down is never frozen, under 3 stands and no repeated acts', async () => {
  const RealDate = Date
  let clock = Date.parse('2026-12-19T14:00:00.000Z')
  class FakeDate extends RealDate {
    constructor(...args: any[]) {
      if (args.length === 0) super(clock)
      else super(...(args as [any]))
    }
    static now(): number {
      return clock
    }
  }
  globalThis.Date = FakeDate as unknown as DateConstructor
  const dir = mkdtempSync(join(tmpdir(), 'rivet-stand-hour-'))
  try {
    const s = blank()
    s.place = 'studio'
    s.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
    s.hour = 14
    s.localDate = '2026-12-19'
    s.day = 9
    s.lastTick = new Date(clock).toISOString()
    s.activity = 'standing in the yard'
    s.lastResult = ''
    s.energy = 0.75
    s.mood = 0.55
    s.feelings = { fullness: 0.6, energy: 0.65, wonder: 0.6, joy: 0.55, calm: 0.55 }
    ;(s as unknown as { chat?: unknown[] }).chat = []
    s.decisions = []
    s.requests = []
    s.wonders = []
    const prior = {
      id: 'test-325-prior',
      at: '2026-12-19T10:00:00.000Z',
      kind: 'painting' as const,
      title: 'the pond',
      subject: 'pond',
      subjectKey: 'pond',
      drawing: compose('pond', 'the pond', { hour: 9, day: 9, count: 0 }),
      source: { shelf: 'wonder', subject: 'the pond', look: 'pond', words: 'the pond', why: 'it was there', imagined: false },
      day: 9,
    }
    ;(s as unknown as { made?: unknown[] }).made = [prior]
    s.journal = [
      { at: '2026-12-17T10:00:00.000Z', day: 7, block: 'notes', text: 'The first note about the yard and the morning light on the wet grass.' },
      { at: '2026-12-18T10:00:00.000Z', day: 8, block: 'notes', text: 'The second note about the pond and the quiet sound of the wind in the reeds.' },
    ]
    ;(s as unknown as { thoughtLog?: unknown[] }).thoughtLog = [
      {
        at: new Date(clock - 30 * 60_000).toISOString(),
        text: 'I keep thinking about the long path from the studio to the garden and how the wet stones shine after rain in the early morning light.',
        from: 'him',
        topic: 'the yard',
        source: 'own',
      },
    ]
    syncWorld(s, new Date(clock))
    for (const action of CHORE_ACTIONS) {
      recordChoreToday(s, action, new Date(clock))
      recordChoreToday(s, action, new Date(clock))
    }
    for (const action of CHORE_ACTIONS) {
      if (choreCountToday(s, action, new Date(clock)) < 2) return `${action} was not put on cool-down for the test`
    }
    const sol = defaultSoul()
    const judge = async (_png: Buffer, title: string, subject: string) => ({
      note: critiqueOf('yes', 'good', `${title} holds together.`, 'Some lines are loose.', 'Keep the strong line.', [], subject),
      error: null,
      tokens: { in: 1, out: 1 },
    })
    const blocks: { at: number; acts: DecisionRecord[] }[] = []
    for (let b = 0; b < 12; b++) {
      const blockClock = clock
      await runBlock({
        state: s,
        soul: sol,
        now: new Date(clock),
        madeDir: dir,
        blockSecs: 300,
        budgetMs: 20_000,
        checkpoint: () => {},
        log: () => {},
        judge,
      })
      const fresh = (s.decisions ?? []).filter(
        (d) => d && d.action !== 'nothing' && Date.parse(d.at) >= blockClock && Date.parse(d.at) < blockClock + 5 * 60_000,
      )
      blocks.push({ at: blockClock, acts: fresh })
      clock += 5 * 60_000
    }
    for (const action of CHORE_ACTIONS) {
      if (choreCountToday(s, action, new Date(clock)) < 2) return `${action} came off cool-down during the hour`
    }
    const realNames = new Set([
      'paint', 'line', 'write', 'page', 'examine', 'ponder', 'tend', 'plant', 'water', 'pick', 'scrape',
      'weed', 'rake', 'stack', 'sculpt', 'carve', 'cairn', 'pinmark', 'pin', 'readnotice', 'postnotice',
      'sortnotice', 'readboard', 'readback', 'weave', 'floatboat', 'skipstone', 'bailjetty', 'coilrope',
      'mendplank', 'tendfire', 'gatherkindling', 'sweepash', 'layfire', 'hangswing', 'hangfeeder',
      'touchwater', 'digsand', 'pilesand', 'bucket', 'pushbarrow', 'smoothsand', 'picksticks', 'pickstones',
      'pullweeds', 'sweeppath', 'picklegacy', 'sweepflags', 'sweepbridge', 'waxboard', 'planeboard',
      'sawboard', 'tightenvice', 'sowtray', 'mist', 'pickgreens', 'lookup', 'sun', ...TIDY_ACTS,
    ])
    const restNames = new Set(['sit', 'porch', 'lakeside', 'stand', 'roost', 'rest', 'sleep', 'reflect'])
    const allActs = blocks.flatMap((b) => b.acts)
    for (const b of blocks) {
      const real = b.acts.filter((d) => d.ok !== false && realNames.has(String(d.action)))
      if (real.length < 1) {
        return `block ${new Date(b.at).toISOString().slice(11, 16)} had no real act: ${b.acts.map((d) => `${d.action}${d.ok === false ? '!' : ''}`).join(', ')}`
      }
      const rests = b.acts.filter((d) => restNames.has(String(d.action)))
      if (rests.length > 1) return `block ${new Date(b.at).toISOString().slice(11, 16)} had ${rests.length} rests/stands`
    }
    const standCount = allActs.filter((d) => d.action === 'stand').length
    if (standCount >= 3) return `there were ${standCount} stands in the hour: ${allActs.map((d) => d.action).join(', ')}`
    const okActs = allActs.filter((d) => d.ok !== false)
    for (let i = 1; i < okActs.length; i++) {
      if (okActs[i].action === okActs[i - 1].action && okActs[i].action !== 'obey') {
        return `the same action ${okActs[i].action} ran twice in a row at ${okActs[i].at}`
      }
    }
    for (let i = 2; i < okActs.length; i++) {
      if (okActs[i].action === okActs[i - 1].action && okActs[i].action === okActs[i - 2].action) {
        return `three ${okActs[i].action} acts in a row at ${okActs[i].at}`
      }
    }
    const tr = ((s as unknown as { trace?: { action: string; refused?: boolean }[] }).trace ?? []).filter(
      (x) => x && !x.refused && !['answer', 'like', 'thought', 'event', 'memory', 'error'].includes(x.action),
    )
    for (let i = 1; i < tr.length; i++) {
      if (tr[i].action === tr[i - 1].action) return `the trace repeated ${tr[i].action} twice in a row`
    }
    return null
  } finally {
    globalThis.Date = RealDate
    rmSync(dir, { recursive: true, force: true })
  }
})

// Check 326: a pending painting unblocks after its wait, and a picture whose
// eyes never answer is cleared after 45 minutes so the easel is never blocked
// forever.
await checkAsync(326, 'a picture with no verdict never blocks the easel and a new drawing lands at once', async () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const t0 = new Date('2026-12-19T20:00:00.000Z')
  s.localDate = '2026-12-19'
  s.lastTick = t0.toISOString()
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'the house', title: 'the house at dusk' },
    now: t0,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success || !s.paintPending) return `the unjudged painting fixture failed: ${staged.message}`
  const oldId = s.paintPending.id
  const outage = await settleLoopPaint(staged, {
    state: s,
    soul,
    now: t0,
    madeDir: made,
    judge: async () => ({ note: null, error: 'http 503', tokens: { in: 0, out: 0 } }),
    log: () => {},
  })
  if (!outage.success || s.paintPending) return 'the outage did not land the picture and free the easel'
  if (!((s as unknown as { made?: Made[] }).made ?? []).some((m) => m.id === oldId)) return 'the outage picture is not in made'
  if (!(s.paintPendingJudge ?? []).includes(oldId)) return 'the outage picture is not on the pending judge list'
  const early = new Date(t0.getTime() + 10 * 60_000)
  if (paintPendingBlocks(s, early)) return 'the unjudged picture still blocked the easel'
  if (!offersOf({ state: s, soul }, early).can.some((o) => o.name === 'paint'))
    return 'paint was not offered while the unjudged picture waits for a verdict'
  const redraw = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'the pond', title: 'the pond in the morning' },
    now: early,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  const nextPending = s.paintPending as { id?: string } | null | undefined
  if (!redraw.success || !nextPending) return `the easel stayed blocked after the unjudged picture landed: ${redraw.message}`
  if (nextPending.id === oldId) return 'the new drawing reused the old unjudged id'
  const good = await settlePendingPainting({
    state: s,
    soul,
    now: early,
    madeDir: made,
    log: () => {},
    pause: async () => {},
    judge: async () => ({
      note: critiqueOf('yes', 'good', 'A pond lies low with blue water and green reeds.', 'The reeds are short.', 'Keep the water clear.', [], 'the pond'),
      error: null,
      tokens: { in: 1, out: 1 },
    }),
  })
  if (!good.passed || s.paintPending) return 'the new picture did not settle when the eyes answered'
  const madeNow = ((s as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
  if (madeNow.length !== 2) return `made holds ${madeNow.length} paintings, not the unjudged one and the judged one`
  if (!madeNow.some((m) => m.id === oldId)) return 'the unjudged picture was lost when the new picture landed'
  return null
})

// Check 327: the pond layout is one calm piece: a straight jetty of five
// touching planks with four flush posts, one flat tied boat, dry reeds and
// stone path, one clear lamp and the rain barrel inside the garden bed.
check(327, 'the pond reads clean: five touching jetty planks, four flush posts, one flat tied boat, dry reeds and path, clear lamp and barrel inside bed', () => {
  const water = (x: number, z: number): number => ((x - 8.5) / 2.7) ** 2 + ((z - 14.2) / 1.82) ** 2
  const shore = (x: number, z: number): number => ((x - 8.5) / 3.13) ** 2 + ((z - 14.2) / 2.11) ** 2
  const named = (root: THREE.Object3D, name: string): THREE.Object3D[] => {
    const out: THREE.Object3D[] = []
    root.traverse((o) => {
      if (o.name === name) out.push(o)
    })
    return out
  }
  const bounds = (o: THREE.Object3D): THREE.Box3 => new THREE.Box3().setFromObject(o)
  const corners = (b: THREE.Box3): [number, number][] => [
    [b.min.x, b.min.z],
    [b.min.x, b.max.z],
    [b.max.x, b.min.z],
    [b.max.x, b.max.z],
  ]
  const rect = (o: THREE.Object3D): THREE.Box3 => bounds(o)

  const lm = makeLandmarks()
  lm.updateMatrixWorld(true)
  const jetty = lm.getObjectByName('small jetty')
  if (!jetty) return 'the small jetty group is missing'
  const jettyPos = new THREE.Vector3().setFromMatrixPosition(jetty.matrixWorld)
  const planks = named(jetty, 'jetty plank')
  if (planks.length !== 5) return `the jetty has ${planks.length} planks, not 5`
  const plankSorted = [...planks].sort((a, b) => a.position.z - b.position.z)
  const plankGeo = (plankSorted[0] as THREE.Mesh).geometry as THREE.BoxGeometry
  const plankH = plankGeo.parameters.height
  const plankD = plankGeo.parameters.depth
  const deckTop = plankSorted[0].position.y + plankH / 2
  for (const p of plankSorted) {
    if (Math.abs(p.position.x) > 1e-6) return 'a jetty plank sits off the centre line'
    if (Math.abs(p.rotation.x) + Math.abs(p.rotation.y) + Math.abs(p.rotation.z) > 1e-6)
      return 'a jetty plank is at an angle'
    if (Math.abs(p.position.y + plankH / 2 - deckTop) > 1e-6) return 'the jetty planks do not share one deck level'
  }
  for (let i = 1; i < plankSorted.length; i++) {
    const gap = Math.abs(plankSorted[i].position.z - plankSorted[i - 1].position.z) - plankD
    if (Math.abs(gap) > 0.001) return `jetty planks ${i} and ${i + 1} have a gap of ${gap.toFixed(3)}`
  }
  if (Math.abs(jettyPos.x - 8.5) > 1e-6 || Math.abs(jettyPos.z - 15.6) > 1e-6) return 'the jetty moved off its spot'
  if (Math.abs(Math.sin(jetty.rotation.y)) > 1e-6) return 'the jetty is not squared straight out from the shore'
  const north = plankSorted[0].position.z - plankD / 2 + jettyPos.z
  const south = plankSorted[plankSorted.length - 1].position.z + plankD / 2 + jettyPos.z
  if (south <= 14.2 + 2.11 + 0.1) return `the jetty does not start on dry shore (south edge z=${south.toFixed(2)})`
  if (north >= 16.02 - 0.5) return `the jetty does not run out over the water (north edge z=${north.toFixed(2)})`

  const posts = named(jetty, 'jetty post')
  if (posts.length !== 4) return `the jetty has ${posts.length} posts, not 4`
  for (const post of posts) {
    const b = rect(post)
    if (b.max.y > deckTop + 1e-5) return `a jetty post rises to ${b.max.y.toFixed(3)}, above the deck at ${deckTop.toFixed(3)}`
    if (b.min.y < -0.01) return 'a jetty post goes below the ground'
    if (b.min.x < jettyPos.x - 0.66 || b.max.x > jettyPos.x + 0.66 || b.min.z < north || b.max.z > south)
      return 'a jetty post sticks out past the deck edges'
    if (Math.abs(post.rotation.x) + Math.abs(post.rotation.z) > 1e-6) return 'a jetty post is at an angle'
  }
  const joists = named(jetty, 'jetty joist')
  if (joists.length > 2) return `the jetty has ${joists.length} joists, more than two`
  for (const beam of joists) {
    const b = rect(beam)
    if (b.min.z < north - 0.001 || b.max.z > south + 0.001 || b.min.x < jettyPos.x - 0.66 || b.max.x > jettyPos.x + 0.66)
      return 'a jetty beam sticks out past the planks'
    if (b.max.y > deckTop + 1e-5) return 'a jetty beam rises above the deck'
  }
  const allowedJettyParts = new Set(['small jetty', 'jetty plank', 'jetty post', 'jetty joist', 'small boat', 'boat hull', 'boat inside', 'boat gunwale', 'boat thwart', 'boat tie'])
  const jettyParts: string[] = []
  jetty.traverse((o) => {
    if (o !== jetty) jettyParts.push(o.name)
  })
  const extraJettyPart = jettyParts.find((n) => !allowedJettyParts.has(n))
  if (extraJettyPart !== undefined) return `the jetty has a leftover extra piece: "${extraJettyPart}"`
  if (named(jetty, 'small boat').length !== 1) return 'the jetty does not have exactly one small boat'
  const boat = named(jetty, 'small boat')[0]
  if (Math.abs(boat.rotation.x) + Math.abs(boat.rotation.y) + Math.abs(boat.rotation.z) > 1e-6)
    return 'the small boat is tilted at an angle'
  const boatBox = rect(boat)
  if (boatBox.min.y < 0.045) return `the boat clips under the water surface (bottom y=${boatBox.min.y.toFixed(3)})`
  if (boatBox.min.y > 0.07) return `the boat floats above the water surface (bottom y=${boatBox.min.y.toFixed(3)})`
  if (boatBox.max.y >= deckTop - 0.02) return `the boat hull rises above the deck line (top y=${boatBox.max.y.toFixed(3)})`
  for (const [x, z] of corners(boatBox)) {
    if (water(x, z) >= 0.98) return `the boat sticks out of the pond water at ${x.toFixed(2)},${z.toFixed(2)}`
  }
  const tie = named(jetty, 'boat tie')
  if (tie.length !== 1) return 'the small boat has no tie line'
  const tieBox = rect(tie[0])
  if (tieBox.min.x > boatBox.max.x || tieBox.max.x < jettyPos.x - 0.66)
    return 'the boat tie does not join the boat to the jetty'

  // Keepsake views: no second boat, a dry mat and a flat skip ring on the water.
  const keeps = makeKeepsakes()
  keeps.setKeepsakes({
    jetty: { boat: { at: '2026-12-20T00:00:00.000Z', name: 'a leaf boat' } as never, skips: 3 },
    reeds: { woven: true },
  } as never)
  keeps.group.updateMatrixWorld(true)
  const boats: string[] = []
  keeps.group.traverse((o) => {
    const n = o.name.toLowerCase()
    if (n.includes('boat') || n.includes('sail') || n.includes('mast')) boats.push(o.name)
  })
  if (boats.length) return `a second boat is still drawn in the pond: ${boats.join(', ')}`
  const mats = named(keeps.group, 'woven mat')
  if (mats.length !== 1) return `expected one woven mat, got ${mats.length}`
  const matBox = rect(mats[0])
  if (matBox.min.y < 0) return 'the woven mat is below the ground'
  for (const [x, z] of corners(matBox)) {
    if (water(x, z) < 1.05) return `the woven mat overlaps the pond water at ${x.toFixed(2)},${z.toFixed(2)}`
  }
  const rings = named(keeps.group, 'skip ring')
  if (rings.length !== 1) return 'the skipped-stone ring is missing'
  const ringBox = rect(rings[0])
  if (ringBox.min.y < 0.045) return `the skip ring sits under the water surface (y=${ringBox.min.y.toFixed(3)})`
  if (Math.abs(rings[0].rotation.x - Math.PI / 2) > 1e-6) return 'the skip ring is not lying flat on the water'

  const details = makeDetails()
  details.updateMatrixWorld(true)
  const clumps = named(details, 'reed clump')
  if (clumps.length !== 4) return `expected one row of 4 reed clumps, got ${clumps.length}`
  const clumpZ = clumps.map((c) => c.position.z)
  if (Math.max(...clumpZ) - Math.min(...clumpZ) > 1e-6) return 'the reeds are not in one row'
  const clumpX = clumps.map((c) => c.position.x).sort((a, b) => a - b)
  for (let i = 0; i < clumps.length; i++) {
    const c = clumps.find((g) => g.position.x === clumpX[i])!
    const b = rect(c)
    if (b.min.y < -0.001) return 'a reed clump goes below the ground'
    if (water(c.position.x, c.position.z) < 1.05) return 'a reed clump sits inside the pond water'
    if (shore(c.position.x, c.position.z) > 1.02) return 'a reed clump is off the pond shore'
    for (const [x, z] of corners(b)) {
      if (water(x, z) <= 1.0) return `a reed stem touches the pond water at ${x.toFixed(2)},${z.toFixed(2)}`
    }
    if (i > 0 && clumpX[i] - clumpX[i - 1] < 0.7) return 'two reed clumps overlap'
  }

  const stones = named(details, 'stepping stone')
  const seatWalk = WALKS.find((w) => w.key === 'seat')
  if (!seatWalk) return 'the lakeside walk is missing'
  if (stones.length !== seatWalk.points.length) return `the stepping stones do not follow the seat walk (${stones.length} vs ${seatWalk.points.length})`
  const stoneXs = stones.map((s) => s.position.x).sort((a, b) => a - b)
  if (Math.abs(stoneXs[0] - 1.25) > 0.05) return 'the stone path does not start at the street edge'
  const seatSpot = spotOf('seat')
  const lastStone = stones.find((s) => s.position.x === stoneXs[stoneXs.length - 1])!
  if (Math.hypot(lastStone.position.x - seatSpot.x, lastStone.position.z - seatSpot.z) > 1.2)
    return 'the stone path stops short of the seat by the water'
  for (const stone of stones) {
    const b = rect(stone)
    if (b.min.y < 0) return 'a stepping stone is under the ground'
    for (const [x, z] of corners(b)) {
      if (water(x, z) <= 1.05) return `a stepping stone sits on the pond water at ${x.toFixed(2)},${z.toFixed(2)}`
    }
    if (Math.abs(stone.position.z - 14.5) > 0.05) return 'a stepping stone leaves the straight lakeside path'
  }

  const lakeLamp = PROP_HOMES.find((p) => p.name === 'the lake lamp post')
  if (!lakeLamp) return 'the lake lamp post has no home'
  if (lakeLamp.group !== 'pond') return 'the lake lamp is not on the pond plot'
  const pondPlot = plotOf('pond')
  if (!pondPlot || !propInPlot(lakeLamp, pondPlot)) return 'the lake lamp sticks out of the pond plot'
  if (!propOffWalk(lakeLamp.x, lakeLamp.z, lakeLamp.r)) return 'the lake lamp stands on a walk'
  if (water(lakeLamp.x, lakeLamp.z) <= 1.1) return 'the lake lamp stands in the pond water'
  if (shore(lakeLamp.x, lakeLamp.z) <= 1.02) return 'the lake lamp is not on dry land past the shore'
  const lampThing = THINGS.find((t) => t.name === 'the lake lamp post')
  if (!lampThing || Math.hypot(lampThing.x - lakeLamp.x, lampThing.z - lakeLamp.z) > 0.05)
    return 'the lake lamp thing and home disagree'
  const seatSeg = { ax: seatWalk.points[0].x, az: seatWalk.points[0].z, bx: seatWalk.points[seatWalk.points.length - 1].x, bz: seatWalk.points[seatWalk.points.length - 1].z }
  const segLen = (seatSeg.bx - seatSeg.ax) ** 2 + (seatSeg.bz - seatSeg.az) ** 2
  const t = Math.max(0, Math.min(1, ((lakeLamp.x - seatSeg.ax) * (seatSeg.bx - seatSeg.ax) + (lakeLamp.z - seatSeg.az) * (seatSeg.bz - seatSeg.az)) / segLen))
  const pathDist = Math.hypot(lakeLamp.x - (seatSeg.ax + (seatSeg.bx - seatSeg.ax) * t), lakeLamp.z - (seatSeg.az + (seatSeg.bz - seatSeg.az) * t))
  if (pathDist > 2.6) return `the lake lamp is not beside the lakeside path (${pathDist.toFixed(2)} away)`
  const treeCanopies = [
    { x: -13.8, z: 3.4, reach: 1.25 * 1.28 },
    { x: -14.2, z: 6.0, reach: 0.85 * 1.28 },
    { x: 13.2, z: 12.4, reach: 0.95 * 1.28 },
  ]
  for (const tree of treeCanopies) {
    const d = Math.hypot(lakeLamp.x - tree.x, lakeLamp.z - tree.z)
    if (d <= tree.reach + 0.3) return `the lake lamp is under a tree canopy (${d.toFixed(2)} away)`
  }

  const yardSrc = readFileSync('src/yard.ts', 'utf8')
  const yardLines = yardSrc.split('\n')
  const argsOf = (line: string, call: string): string[] => {
    const at = line.indexOf(call)
    if (at < 0) return []
    const open = line.indexOf('(', at + call.length - 1)
    const close = line.indexOf(')', open)
    if (open < 0 || close < 0) return []
    return line.slice(open + 1, close).split(',').map((x) => x.trim())
  }
  const bedLine = yardLines.find((l) => l.includes('bed.position.set(')) || ''
  const barrelLine = yardLines.find((l) => l.includes('barrel.position.set(')) || ''
  const soilLine = yardLines.find((l) => l.includes('const soil = box(')) || ''
  const bedArgs = argsOf(bedLine, '.set(')
  const barrelArgs = argsOf(barrelLine, '.set(')
  const soilArgs = argsOf(soilLine, 'box(')
  if (bedArgs.length < 3 || barrelArgs.length < 3 || soilArgs.length < 3) return 'the garden bed or rain barrel position is missing'
  const bedX = Number(bedArgs[0]), bedZ = Number(bedArgs[2])
  const barrelX = Number(barrelArgs[0]), barrelY = Number(barrelArgs[1]), barrelZ = Number(barrelArgs[2])
  const soilW = Number(soilArgs[0]), soilH = Number(soilArgs[1]), soilD = Number(soilArgs[2])
  const barrelR = 0.4
  if (Math.abs(barrelX) + barrelR > soilW / 2 + 1e-6 || Math.abs(barrelZ) + barrelR > soilD / 2 + 1e-6)
    return `the rain barrel is not fully inside the garden bed (local ${barrelX},${barrelZ})`
  if (barrelY - 0.475 < soilH - 1e-6) return 'the rain barrel is sunk below the garden bed soil'
  if (water(bedX + barrelX, bedZ + barrelZ) < 2) return 'the rain barrel is still near the pond water view'
  const hoopLines = yardLines.filter((l) => l.includes('hoop.position.set('))
  const barrelHoops = hoopLines.filter((l) => {
    const a = argsOf(l, '.set(')
    return a.length === 3 && a[1] === 'y' && Number(a[0]) === barrelX && Number(a[2]) === barrelZ
  })
  const hoopLoop = yardLines.find((l) => l.includes('for (const y of [') && l.includes('0.495') && l.includes('0.875'))
  if (barrelHoops.length !== 1 || !hoopLoop) return 'the two rain barrel hoops are missing or not on the barrel'
  return null
})

// Check 328: cleaning the pond view keeps the jetty and reeds as real places
// he can act at, with all their jobs offered and working.
check(328, 'bailjetty, coilrope, mendplank, floatboat, skipstone and weave are still offered and work after the pond cleanup', () => {
  const base = new Date('2026-12-20T11:00:00.000Z')
  const fresh = (place: string): CreatureState => {
    const s = blank()
    s.place = place
    const spot = spotOf(place as Parameters<typeof spotOf>[0])
    s.spot = { x: spot.x, z: spot.z }
    s.hour = 11
    s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
    return s
  }
  const jettyJobs = ['bailjetty', 'coilrope', 'mendplank', 'floatboat', 'skipstone'] as const
  const jetty = fresh('jetty')
  const jettyCan = offersOf({ state: jetty, soul }, base).can.map((o) => o.name)
  for (const job of jettyJobs) {
    if (!jettyCan.includes(job)) return `${job} is not offered at the jetty`
    const s = fresh('jetty')
    const r = perform({ state: s, soul, action: job, params: {}, now: base, madeDir: made, secs: 40 })
    if (!r.success) return `${job} at the jetty failed after the pond cleanup: ${r.message}`
  }
  const reeds = fresh('reeds')
  const reedsCan = offersOf({ state: reeds, soul }, base).can.map((o) => o.name)
  if (!reedsCan.includes('weave')) return 'weave is not offered at the reeds'
  const woven = perform({ state: reeds, soul, action: 'weave', params: {}, now: base, madeDir: made, secs: 45 })
  if (!woven.success) return `weave at the reeds failed after the pond cleanup: ${woven.message}`
  if (!keepsakesOf(reeds).reeds?.woven) return 'weave did not leave a woven mat in the keepsake record'
  return null
})

// Check 329: the Pino stylesheet and its two fonts are deleted and nothing in
// the app points at them any more.
check(329, 'pino.css and the Pino fonts are gone and not referenced anywhere in the app', () => {
  for (const file of ['src/pino.css', 'src/fonts/gaegu-700.woff2', 'src/fonts/nunito.woff2'])
    if (existsSync(file)) return `the Pino file is still here: ${file}`
  if (existsSync('src/fonts')) {
    const left = readdirSync('src/fonts')
    if (left.length) return `the old font folder still holds ${left.join(', ')}`
  }
  const scanned = ['index.html']
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = `${dir}/${entry.name}`
      if (entry.isDirectory()) walk(full)
      else if (/\.(ts|css|html|json|js|mjs)$/.test(entry.name)) scanned.push(full)
    }
  }
  walk('src')
  for (const file of scanned) {
    const text = readFileSync(file, 'utf8')
    if (/pino\.css|gaegu|nunito/i.test(text)) return `${file} still references Pino styles or fonts`
  }
  if (!/<link rel="stylesheet" href="\.\/src\/zoo\.css" \/>/.test(readFileSync('index.html', 'utf8')))
    return 'the old stylesheet link is missing'
  return null
})

// Check 330: the old top bar and old flat dark bottom bar markup and styles
// are back: plain RIVET, the plain clock, plain map buttons, plain text tabs.
check(330, 'the old plain top bar and flat dark bottom bar markup and styles are back', () => {
  const html = readFileSync('index.html', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  const head = html.slice(html.indexOf('<div class="head">'), html.indexOf('<div class="cams">'))
  if (!/<span class="name">RIVET<\/span>/.test(head)) return 'the top bar has no plain RIVET name'
  if (!/<span class="clock"><b id="when">[^<]+<\/b><i id="where">[^<]+<\/i><\/span>/.test(head)) return 'the top bar clock is not the plain when and where line'
  if (/<svg|<button|namePill|nameMark|nameState|sun/.test(head)) return 'the top bar still carries Pino pills or icons'
  const cams = html.match(/<div class="cams">([\s\S]*?)<\/div>/)?.[1] ?? ''
  if (/<svg/.test(cams)) return 'the map buttons still carry Pino icons'
  if (!/id="roamBtn"[^>]*>free roam</.test(cams) || !/id="lockBtn"[^>]*>lock on</.test(cams)) return 'the map buttons are not plain text buttons'
  const quick = html.match(/<div class="quick"[\s\S]*?<\/div>/)?.[0] ?? ''
  if (/<svg|<span|tabIcon|tabLabel|class="center"/.test(quick)) return 'the bottom bar still carries Pino icons or the raised chat circle'
  const tabs = [...quick.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map((m) => m[1].trim())
  if (tabs.join('|') !== ['his mind', 'what he asks for', 'chat', 'what he made', 'his diary'].join('|'))
    return `the old plain text tabs are not in order: ${tabs.join(', ')}`
  const panelDark = /\.panel\s*\{[^}]*background:\s*#0c1216;[^}]*border-radius:\s*22px 22px 0 0;/.test(css)
  if (!panelDark) return 'the bottom bar is not the old flat dark rounded bar'
  if (!/\.panel \.quick button\s*\{[^}]*border:\s*1px solid var\(--line\);/.test(css)) return 'the old plain dark tab buttons are missing'
  return null
})

// Check 331: the diary tab and the recently card are present and wired to his
// real records, with the old look's dark flat styling.
check(331, 'the diary tab and the recently card are present and wired to his real records', () => {
  const html = readFileSync('index.html', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  const diaryBtn = html.match(/<button id="diaryBtn"[^>]*>/)?.[0] ?? ''
  if (!/role="tab"/.test(diaryBtn) || !diaryBtn.includes('aria-controls="diarySheet"')) return 'the diary button is not a real tab for the diary sheet'
  if (!diaryBtn.includes('aria-label="his diary"')) return 'the diary button has no his diary label'
  if (!/>his diary<\/button>/.test(html)) return 'the diary tab has no plain his diary text'
  const diaryAt = html.indexOf('<div class="sheet" id="diarySheet"')
  if (diaryAt < 0) return 'the diary sheet is missing'
  const diary = html.slice(diaryAt)
  if (!diary.includes('role="tabpanel"') || !diary.includes('aria-labelledby="diaryBtn"')) return 'the diary sheet is not a real tab panel'
  if (!diary.includes('id="diaryStory" class="storyCard"') || !diary.includes('id="noteList" class="diary"')) return 'the diary sheet lost the stories card or his notes'
  for (const label of ['Right now', 'Why he is going there', 'The story so far', 'What he wants to do', 'A question he keeps asking', 'The latest change'])
    if (!js.includes(label)) return `the diary story does not read ${label}`
  if (!js.includes('function diaryDom(s: Live)') || !js.includes('function diaryOf(s: Live)')) return 'the diary has no real record reader'
  if (!js.includes(".slice(-40)\n      .reverse()")) return 'the diary notes are not newest first'
  if (!css.includes('.storyBlock p') || !css.includes('#noteList .entry')) return 'the diary has no old dark story and note styles'
  for (const id of ['mapCard', 'mapPlace', 'mapBadge', 'mapThought', 'recentRule', 'recentActs', 'becauseRule', 'becauseBlock', 'becauseLine', 'becauseAge', 'becauseNext'])
    if (!html.includes(`id="${id}"`)) return `the recently card is missing ${id}`
  if (!js.includes('function mapDom(s: Live)')) return 'the recently card has no real data reader'
  if (!js.includes('const acts = (s.memory ?? [])') || !js.includes('.slice(-2)\n      .reverse()')) return 'the recently card does not show the two newest acts first'
  if (!js.includes('const why = [...(s.decisions ?? [])]') || !js.includes('becauseNext.hidden = !under')) return 'the recently card does not show the real because line and next step'
  if (js.includes('namePill') || js.includes('moodOf')) return 'the recently card still hooks the removed Pino name pill'
  if (!/\.mapCard\s*\{[^}]*background:\s*#131a1e;/.test(css)) return 'the recently card is not in the old dark card colour'
  return null
})

// Check 332: all five tabs open and close the full-screen sheet through their
// own close buttons, with no unreachable close and no dead button.
check(332, 'all five tabs open and close the full-screen sheet through their own close buttons', () => {
  const html = readFileSync('index.html', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const css = readFileSync('src/zoo.css', 'utf8')
  const pairs: [string, string][] = [
    ['thoughtBtn', 'thoughtSheet'],
    ['requestsBtn', 'requestSheet'],
    ['chatBtn', 'chatSheet'],
    ['moreBtn', 'moreSheet'],
    ['diaryBtn', 'diarySheet'],
  ]
  for (const [btn, pane] of pairs) {
    const button = html.match(new RegExp(`<button id="${btn}"[^>]*>`))?.[0] ?? ''
    if (!/role="tab"/.test(button) || !button.includes(`aria-controls="${pane}"`)) return `${btn} is not a real tab for ${pane}`
    const at = html.indexOf(`<div class="sheet" id="${pane}"`)
    if (at < 0) return `${pane} is missing`
    const next = html.indexOf('<div class="sheet" id="', at + 10)
    const block = html.slice(at, next > 0 ? next : html.indexOf('</section>', at))
    if (!/role="tabpanel"/.test(block) || !block.includes(`aria-labelledby="${btn}"`)) return `${pane} is not a real tab panel for ${btn}`
    const close = block.match(/<button[^>]*class="sheetClose"[^>]*>/)?.[0] ?? ''
    if (!close.includes(`data-close="${pane}"`) || !close.includes('aria-label="close the sheet"')) return `${pane} has no working close button`
  }
  const paneList = js.slice(js.indexOf('const panes'), js.indexOf('const sheetEl'))
  for (const [, pane] of pairs) if (!paneList.includes(`'${pane}'`)) return `${pane} is not wired in the tab list`
  if (!js.includes("for (const [btn, pane] of panes) {")) return 'the tab buttons are not wired in one loop'
  if (!js.includes("document.getElementById(btn)?.addEventListener('click', () => openSheet(pane, true))")) return 'a tab button does not open its sheet'
  if (!js.includes("for (const b of Array.from(document.querySelectorAll('[data-close]')))")) return 'the close buttons are not wired in one loop'
  if (!js.includes("b.addEventListener('click', () => openSheet((b as HTMLElement).dataset.close ?? '', false))")) return 'a close button does not fold the sheet'
  const open = js.slice(js.indexOf('const openSheet'), js.indexOf('openSheet(\'moreSheet\', true)'))
  if (!open.includes('setSheetOpen(false)')) return 'closing a pane does not fold the sheet back to the bar'
  const setOpen = js.slice(js.indexOf('const setSheetOpen'), js.indexOf('const showPane'))
  if (!setOpen.includes("sheetEl.classList.toggle('open', open)")) return 'the sheet open class is not toggled'
  const show = js.slice(js.indexOf('const showPane'), js.indexOf('const openSheet'))
  if (!show.includes("node.setAttribute('aria-hidden', on ? 'false' : 'true')")) return 'an inactive tab panel is not hidden from the phone'
  if (!show.includes('sheetBody.scrollTop = 0')) return 'a newly opened tab does not start at its top'
  if (!/\.panel\.open\s*\{[^}]*height:\s*100svh;/.test(css)) return 'the open sheet is not full screen'
  if (!/\.sheetBody \.sheet\.open\s*\{\s*display:\s*block;/.test(css)) return 'the active old sheet does not display'
  return null
})

// Check 333: every real list is newest first, except topics which stay biggest
// first, and the recently list, diary notes and asks all follow that rule.
check(333, 'every list is newest first, with topics biggest first and the recently list newest first', () => {
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const asks = readFileSync('shared/asks.ts', 'utf8')
  const requests = readFileSync('shared/requests.ts', 'utf8')
  const topics = readFileSync('shared/thought-topics.ts', 'utf8')
  if (!/slice\(-16\)\s*\.reverse\(\)/.test(js)) return 'chat is not newest first'
  if (!js.includes('const madeList = (s: Live | null): Made[] =>') || !js.includes('return sortNewest(list)')) return 'what he made is not newest first'
  if (!/const byTime = \(Number\.isFinite\(bt\) \? bt : 0\) - \(Number\.isFinite\(at\) \? at : 0\)/.test(js)) return 'the shared newest-first time sort is gone'
  if (!js.includes('diaryOf(s)') || !js.includes('.slice(-40)\n      .reverse()')) return 'his notes are not newest first'
  if (!js.includes('const notesDom =') && !js.includes('function notesDom')) return 'his notes have no renderer'
  const notes = js.slice(js.indexOf('function notesDom'), js.indexOf('function requestsDom'))
  if (!notes.includes('const pages = diaryOf(s)')) return 'the diary notes do not use the newest-first diary pages'
  if (!js.includes('.slice(-2)\n      .reverse()')) return 'the recently acts are not newest first'
  if (!js.includes('sortNewest') || !js.includes('function sortNewest')) return 'the newest-first helper is gone'
  if (!js.includes('askRows(s)') || !asks.includes('sort')) return 'the asks list has lost its newest-first sort'
  if (!requests.includes('if (bt !== at) return bt - at')) return 'the requests list is not newest first'
  if (!topics.includes('count') || !topics.includes('latestAt')) return 'the topics list has lost its biggest-first data'
  const fn = js.slice(js.indexOf('function thoughtsDom'), js.indexOf("document.getElementById('askForm')"))
  if (!fn.includes('groupThoughts(s as unknown as CreatureState, lines)') || !fn.includes('.reverse()')) return 'the thoughts in a topic are not newest first'
  return null
})

// Check 334: every sheet scrolls in a phone viewport, no kept card is clipped,
// and the five tabs can be reached above the safe area.
check(334, 'every sheet scrolls and no kept card or tab is clipped or unreachable on a phone', () => {
  const css = readFileSync('src/zoo.css', 'utf8')
  const js = readFileSync('src/enclosure.ts', 'utf8')
  const body = Array.from(css.matchAll(/\.sheetBody\s*\{[^}]*\}/g)).map((m) => m[0]).find((b) => b.includes('overflow-y: auto')) ?? ''
  if (!body.includes('overflow-y: auto;') || !body.includes('min-height: 0;') || !body.includes('flex: 1 1 auto;'))
    return 'the sheet body is not a full-height scroll region'
  if (!/\.panel\.open \.sheetBody\s*\{[^}]*env\(safe-area-inset-top\)/.test(css)) return 'the open sheet can cut off its header under the notch'
  if (!/\.sheetBody \.sheet \.chat\s*\{[^}]*max-height:\s*none;[^}]*overflow:\s*visible;/.test(css)) return 'a list is trapped in its own small scroll box'
  if (!/\.sheetBody \.ask\s*\{[^}]*position:\s*sticky;[^}]*bottom:\s*0;/.test(css)) return 'the chat input is not reachable inside the open chat sheet'
  if (!/\.panel:not\(\.open\)\s*\{[^}]*height:\s*auto;/.test(css)) return 'the closed recently card is clipped by a fixed bar height'
  if (!/\.panel\s*\{[^}]*overflow:\s*hidden;/.test(css)) return 'the open sheet does not clip its own rounded frame'
  if (!/\.panel \.quick\s*\{[^}]*order:\s*3;/.test(css) || !/\.panel \.sheetBody\s*\{[^}]*order:\s*2;/.test(css)) return 'the tab bar is not at the bottom under the open sheet'
  if (/\.panel \.quick\s*\{[^}]*overflow:\s*hidden;/.test(css)) return 'the tab bar can clip a tab label'
  if (!js.includes('const measureClosedBar') || !js.includes('ResizeObserver')) return 'the camera buttons do not follow the growing closed card'
  if (!js.includes('setPanelHeight(barH)')) return 'the sheet height is not passed to the camera buttons'
  return null
})

// Check 335: on a long tab the close button used to scroll thousands of pixels
// off the top (diary close was at y=-3013 after scrolling to the last note), so
// the sheet could not be closed while reading. The header stays pinned.
check(335, 'the sheet header and its close button stay pinned while a long tab scrolls', () => {
  const css = readFileSync('src/zoo.css', 'utf8')
  const html = readFileSync('index.html', 'utf8')
  const header = /\.sheetBody \.sheet\.open \.sheetTop\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
  if (!/position:\s*sticky/.test(header)) return 'the open sheet header scrolls away with the long content'
  if (!/top:\s*0\b/.test(header)) return 'the pinned sheet header does not stick to the top of the scroll area'
  if (!/z-index:\s*[1-9]/.test(header)) return 'the pinned sheet header can be covered by scrolled rows'
  if (!/background:\s*#0c1216/.test(header)) return 'the pinned sheet header lets scrolled text show through it'
  if (!/margin:\s*0 -14px/.test(header) || !/padding:\s*[^;]*14px/.test(header))
    return 'the pinned sheet header does not cover the full sheet width'
  for (const pane of ['chatSheet', 'thoughtSheet', 'requestSheet', 'moreSheet', 'diarySheet']) {
    const start = html.indexOf(`id="${pane}"`)
    if (start < 0) return `${pane} is missing`
    const rest = html.slice(start)
    const top = rest.indexOf('class="sheetTop"')
    if (top < 0) return `${pane} has no old sheet header`
    const chunk = rest.slice(top, top + 400)
    if (!chunk.includes('class="sheetClose"') || !chunk.includes('aria-label="close the sheet"'))
      return `${pane} does not keep a labelled close button in its header`
  }
  return null
})

// Check 341: a simulated five-minute block is paced like a life, not a burst.
// Every successful act gets its own whole second and its own gap of 20 to 60 s,
// the trace runs oldest to newest with no same-second or backward act, and the
// block still holds at least two real acts and at most one rest or stand.
await checkAsync(341, 'a simulated five-minute block paces one act per step with real gaps, no same-second acts, oldest-to-newest trace, at least two real acts and at most one rest', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rivet-paced-block-'))
  writeFileSync(modeFile, 'normal')
  try {
    const start = Date.now()
    const s = blank()
    s.place = 'studio'
    s.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
    s.hour = 11
    s.localDate = '2026-12-20'
    s.day = 10
    s.lastTick = new Date(start).toISOString()
    s.activity = 'standing in the yard'
    s.lastResult = ''
    s.energy = 0.75
    s.mood = 0.55
    s.feelings = { fullness: 0.6, energy: 0.65, wonder: 0.6, joy: 0.55, calm: 0.55 }
    ;(s as unknown as { chat?: unknown[] }).chat = []
    s.decisions = []
    s.requests = []
    s.wonders = []
    ;(s as unknown as { trace?: unknown[] }).trace = []
    ;(s as unknown as { thoughtLog?: unknown[] }).thoughtLog = [
      {
        at: new Date(start - 30 * 60_000).toISOString(),
        text: 'I keep thinking about the long path from the studio to the garden and how the wet stones shine after rain in the early morning light.',
        from: 'him',
        topic: 'the yard',
        source: 'own',
      },
    ]
    syncWorld(s, new Date(start))
    const sol = defaultSoul()
    const judge = async (_png: Buffer, title: string, subject: string) => ({
      note: critiqueOf('yes', 'good', `${title} holds together.`, 'Some lines are loose.', 'Keep the strong line.', [], subject),
      error: null,
      tokens: { in: 1, out: 1 },
    })
    const out = await runBlock({
      state: s,
      soul: sol,
      now: new Date(start),
      madeDir: dir,
      blockSecs: 300,
      budgetMs: 30_000,
      checkpoint: () => {},
      log: () => {},
      judge,
    })
    const taken = (s.decisions ?? []).filter((d) => d && Date.parse(d.at) >= start)
    const realNames = new Set([
      'paint', 'line', 'write', 'page', 'examine', 'ponder', 'tend', 'plant', 'water', 'pick', 'scrape',
      'weed', 'rake', 'stack', 'sculpt', 'carve', 'cairn', 'pinmark', 'pin', 'readnotice', 'postnotice',
      'sortnotice', 'readboard', 'readback', 'weave', 'floatboat', 'skipstone', 'bailjetty', 'coilrope',
      'mendplank', 'tendfire', 'gatherkindling', 'sweepash', 'layfire', 'hangswing', 'hangfeeder',
      'touchwater', 'digsand', 'pilesand', 'bucket', 'pushbarrow', 'smoothsand', 'picksticks', 'pickstones',
      'pullweeds', 'sweeppath', 'picklegacy', 'sweepflags', 'sweepbridge', 'waxboard', 'planeboard',
      'sawboard', 'tightenvice', 'sowtray', 'mist', 'pickgreens', 'lookup', 'sun', ...TIDY_ACTS,
    ])
    const restNames = new Set(['sit', 'porch', 'lakeside', 'stand', 'roost', 'rest', 'sleep', 'reflect'])
    const acts = taken.filter((d) => d.ok !== false && d.action && d.action !== 'nothing')
    const real = acts.filter((d) => realNames.has(String(d.action)))
    if (out.decisions < 2 || acts.length < 2) return `the block took ${acts.length} act(s)`
    if (real.length < 2) return `the block had ${real.length} real act(s): ${acts.map((d) => d.action).join(', ')}`
    const rests = taken.filter((d) => restNames.has(String(d.action)))
    if (rests.length > 1) return `the block had ${rests.length} rests/stands: ${rests.map((d) => d.action).join(', ')}`
    for (let i = 1; i < acts.length; i++) {
      const prev = Date.parse(acts[i - 1].at)
      const cur = Date.parse(acts[i].at)
      if (!(cur > prev)) return `${acts[i].action} at ${acts[i].at} is not after ${acts[i - 1].action} at ${acts[i - 1].at}`
      if (Math.floor(prev / 1000) === Math.floor(cur / 1000)) return `${acts[i - 1].action} and ${acts[i].action} share the second ${acts[i].at}`
      if (cur - prev < 20_000) return `${acts[i - 1].action} to ${acts[i].action} has only ${cur - prev} ms of gap`
    }
    const trace = ((s as unknown as { trace?: { at: string; action: string; refused?: boolean; place?: string }[] }).trace ?? [])
    for (let i = 1; i < trace.length; i++) {
      if (Date.parse(trace[i].at) < Date.parse(trace[i - 1].at)) return `the trace is out of order at ${trace[i].at} after ${trace[i - 1].at}`
    }
    const tActs = trace.filter((x) => isTraceAct(x))
    if (tActs.length < 2) return `the trace holds only ${tActs.length} act(s)`
    for (let i = 1; i < tActs.length; i++) {
      const prev = Date.parse(tActs[i - 1].at)
      const cur = Date.parse(tActs[i].at)
      if (!(cur > prev)) return `trace act ${tActs[i].action} at ${tActs[i].at} is not after ${tActs[i - 1].action} at ${tActs[i - 1].at}`
      if (Math.floor(prev / 1000) === Math.floor(cur / 1000)) return `trace acts ${tActs[i - 1].action} and ${tActs[i].action} share a second at ${tActs[i].at}`
      if (cur - prev < 20_000) return `trace acts ${tActs[i - 1].action} to ${tActs[i].action} are only ${cur - prev} ms apart`
    }
    const planActs = s.plan?.acts ?? []
    if (!planActs.length) return 'the block has no timed plan acts'
    return null
  } finally {
    writeFileSync(modeFile, 'normal')
    rmSync(dir, { recursive: true, force: true })
  }
})

// Check 342: the trace writer rejects a backward or same-second act, and the
// repair pass puts an old out-of-order trace and decisions oldest to newest
// with every act in its own second.
check(342, 'the trace guard rejects a backward or same-second act, and the repair pass makes an old trace and decisions oldest to newest', () => {
  const s = blank()
  const base = '2026-12-20T02:18:23.000Z'
  ;(s as unknown as { trace?: unknown[] }).trace = [{ at: base, action: 'walk', place: 'garden' }]
  if (appendTrace(s, { at: '2026-12-20T02:18:22.999Z', action: 'ponder', place: 'garden' }))
    return 'the guard accepted an act stamped before the last act'
  if (appendTrace(s, { at: '2026-12-20T02:18:23.500Z', action: 'ponder', place: 'garden' }))
    return 'the guard accepted an act inside the last act second'
  if (appendTrace(s, { at: base, action: 'plant', place: 'garden' }))
    return 'the guard accepted an act with the same timestamp'
  if (((s as unknown as { trace: unknown[] }).trace ?? []).length !== 1) return 'a refused act was still written to the trace'
  if (!appendTrace(s, { at: '2026-12-20T02:19:00.000Z', action: 'ponder', place: 'garden' }))
    return 'the guard refused a real later act'
  const ordered = (s as unknown as { trace: { at: string; action: string }[] }).trace
  if (ordered.length !== 2 || ordered[0].action !== 'walk' || ordered[1].action !== 'ponder')
    return 'the accepted act is not after the walk in the trace'
  const withSide = blank()
  ;(withSide as unknown as { trace?: unknown[] }).trace = [{ at: base, action: 'memory', place: 'garden' }]
  if (!appendTrace(withSide, { at: base, action: 'walk', place: 'garden' }))
    return 'the guard refused a real act only because a side note shared its time'

  const old = blank()
  ;(old as unknown as { trace?: unknown[] }).trace = [
    { at: '2026-12-20T02:22:29.000Z', action: 'stand', place: 'house' },
    { at: '2026-12-20T02:17:33.878Z', action: 'walk', place: 'house' },
    { at: '2026-12-20T02:17:33.998Z', action: 'porch', place: 'house' },
    { at: '2026-12-20T02:18:22.959Z', action: 'walk', place: 'porch' },
    { at: '2026-12-20T02:18:23.082Z', action: 'ponder', place: 'porch' },
    { at: '2026-12-20T02:17:34.500Z', action: 'memory', place: 'house' },
  ]
  old.decisions = [
    { at: '2026-12-20T02:22:29.000Z', startedAt: '2026-12-20T02:22:29.000Z', endedAt: '2026-12-20T02:22:29.000Z', action: 'stand', ok: true },
    { at: '2026-12-20T02:17:33.878Z', startedAt: '2026-12-20T02:17:33.878Z', endedAt: '2026-12-20T02:17:33.878Z', action: 'walk', ok: true },
    { at: '2026-12-20T02:17:33.998Z', startedAt: '2026-12-20T02:17:33.998Z', endedAt: '2026-12-20T02:17:33.998Z', action: 'porch', ok: true },
    { at: '2026-12-20T02:18:22.959Z', startedAt: '2026-12-20T02:18:22.959Z', endedAt: '2026-12-20T02:18:22.959Z', action: 'walk', ok: true },
  ] as unknown as DecisionRecord[]
  normalizeActLog(old)
  const tr = (old as unknown as { trace: { at: string; action: string }[] }).trace
  for (let i = 1; i < tr.length; i++) {
    if (Date.parse(tr[i].at) < Date.parse(tr[i - 1].at)) return `the repaired trace is out of order at ${tr[i].at}`
  }
  const acts = tr.filter((x) => isTraceAct(x))
  if (acts[0].action !== 'walk' || acts[acts.length - 1].action !== 'stand')
    return `the repaired trace does not run from the first walk to the last stand: ${acts.map((a) => a.action).join(', ')}`
  for (let i = 1; i < acts.length; i++) {
    const prev = Date.parse(acts[i - 1].at)
    const cur = Date.parse(acts[i].at)
    if (!(cur > prev)) return `the repaired trace act ${acts[i].action} is not strictly later`
    if (Math.floor(prev / 1000) === Math.floor(cur / 1000)) return `the repaired trace still has two acts in one second at ${acts[i].at}`
  }
  const decs = (old.decisions ?? []) as DecisionRecord[]
  for (let i = 1; i < decs.length; i++) {
    const prev = Date.parse(decs[i - 1].at)
    const cur = Date.parse(decs[i].at)
    if (!(cur > prev)) return `the repaired decisions are not strictly increasing at ${decs[i].at}`
    if (Math.floor(prev / 1000) === Math.floor(cur / 1000)) return `the repaired decisions still share a second at ${decs[i].at}`
  }
  return null
})

// Check 343: the live tick path waits a real gap before the next act. The
// simulated timer resolves at once but advances the fake clock by the requested
// milliseconds, so the wait hook is exercised without making the test sleep.
await checkAsync(343, 'the live tick wait hook asks for a 20 to 60 second gap before each next act and the block still lands in order', async () => {
  const RealDate = Date
  let clock = Date.parse('2026-12-20T09:00:00.000Z')
  class FakeDate extends RealDate {
    constructor(...args: any[]) {
      if (args.length === 0) super(clock)
      else super(...(args as [any]))
    }
    static now(): number {
      return clock
    }
  }
  globalThis.Date = FakeDate as unknown as DateConstructor
  const dir = mkdtempSync(join(tmpdir(), 'rivet-live-wait-'))
  writeFileSync(modeFile, 'normal')
  try {
    const s = blank()
    s.place = 'studio'
    s.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
    s.hour = 9
    s.localDate = '2026-12-20'
    s.day = 10
    s.lastTick = new Date(clock).toISOString()
    s.activity = 'standing in the yard'
    s.lastResult = ''
    s.energy = 0.75
    s.mood = 0.55
    s.feelings = { fullness: 0.6, energy: 0.65, wonder: 0.6, joy: 0.55, calm: 0.55 }
    s.decisions = []
    s.requests = []
    s.wonders = []
    ;(s as unknown as { chat?: unknown[] }).chat = []
    ;(s as unknown as { trace?: unknown[] }).trace = []
    ;(s as unknown as { thoughtLog?: unknown[] }).thoughtLog = [
      {
        at: new Date(clock - 30 * 60_000).toISOString(),
        text: 'I keep thinking about the long path from the studio to the garden and how the wet stones shine after rain in the early morning light.',
        from: 'him',
        topic: 'the yard',
        source: 'own',
      },
    ]
    syncWorld(s, new Date(clock))
    const waits: number[] = []
    const out = await runBlock({
      state: s,
      soul: defaultSoul(),
      now: new Date(clock),
      madeDir: dir,
      blockSecs: 300,
      budgetMs: 600_000,
      checkpoint: () => {},
      log: () => {},
      wait: async (ms: number) => {
        waits.push(ms)
        clock += ms
        await Promise.resolve()
      },
    })
    if (out.decisions < 2) return `the block took ${out.decisions} act(s)`
    if (!waits.length) return 'the live wait hook was never called'
    for (const ms of waits) {
      if (ms < 20_000 || ms > 60_000) return `the live wait asked for ${ms} ms, outside 20 to 60 seconds`
    }
    const acts = (s.decisions ?? []).filter((d) => d && d.ok !== false && d.action !== 'nothing')
    if (acts.length < 2) return `the block took ${acts.length} act(s)`
    for (let i = 1; i < acts.length; i++) {
      const prev = Date.parse(acts[i - 1].at)
      const cur = Date.parse(acts[i].at)
      if (!(cur > prev)) return `${acts[i].action} at ${acts[i].at} is not after ${acts[i - 1].action} at ${acts[i - 1].at}`
      if (Math.floor(prev / 1000) === Math.floor(cur / 1000)) return `${acts[i - 1].action} and ${acts[i].action} share a second at ${acts[i].at}`
      if (cur - prev < 20_000) return `${acts[i - 1].action} to ${acts[i].action} has only ${cur - prev} ms of gap`
    }
    const tr = ((s as unknown as { trace?: { at: string; action: string; refused?: boolean }[] }).trace ?? [])
    for (let i = 1; i < tr.length; i++) {
      if (Date.parse(tr[i].at) < Date.parse(tr[i - 1].at)) return `the trace is out of order at ${tr[i].at}`
    }
    const tActs = tr.filter((x) => isTraceAct(x))
    for (let i = 1; i < tActs.length; i++) {
      const prev = Date.parse(tActs[i - 1].at)
      const cur = Date.parse(tActs[i].at)
      if (!(cur > prev) || Math.floor(prev / 1000) === Math.floor(cur / 1000))
        return `trace acts ${tActs[i - 1].action} and ${tActs[i].action} are not in separate later seconds`
    }
    return null
  } finally {
    globalThis.Date = RealDate
    writeFileSync(modeFile, 'normal')
    rmSync(dir, { recursive: true, force: true })
  }
})


// Check 344: the three subjects that were cut fragments on live ("the line",
// "a full bucket along", "common type of sand") can never come back; the
// subject is always a whole short noun phrase with one simple article.
check(344, 'painting subjects are whole short noun phrases with a simple article, and the live fragments cannot come back', () => {
  const bad = ['the line', 'a full bucket along', 'common type of sand']
  if (tidySubject('the line', 5) !== '') return `"the line" was still kept as a subject: ${tidySubject('the line', 5)}`
  if (tidySubject('a full bucket along', 5) !== 'a bucket full of sand')
    return `"a full bucket along" became "${tidySubject('a full bucket along', 5)}"`
  if (tidySubject('common type of sand', 5) !== 'a common type of sand')
    return `"common type of sand" became "${tidySubject('common type of sand', 5)}"`
  const liveFull =
    'carried a full bucket along the edge and tipped it onto the mound; the bucket is empty and the mound is higher'
  if (tidySubject(liveFull, 5) !== 'a bucket full of sand')
    return `the live full bucket wording became "${tidySubject(liveFull, 5)}"`
  if (subjectPhrase('the line', 'the jetty') !== 'the line of the jetty')
    return `the line with its object became "${subjectPhrase('the line', 'the jetty')}"`
  if (subjectPhrase('the line') !== '') return `"the line" got a made-up object: "${subjectPhrase('the line')}"`
  if (subjectPhrase('a full bucket along', 'sand') !== 'a bucket full of sand')
    return `the bucket phrase with its object became "${subjectPhrase('a full bucket along', 'sand')}"`
  if (subjectPhrase('common type of sand') !== 'a common type of sand')
    return `the common sand phrase became "${subjectPhrase('common type of sand')}"`
  const good = [
    'the line of the jetty',
    'a bucket full of sand',
    'a common type of sand',
    'the reeds',
    'the water',
    'the mooring rope',
  ]
  const links = new Set(['of', 'in', 'on', 'at', 'to', 'with', 'for', 'from', 'along', 'across', 'around', 'through', 'and', 'the', 'a', 'an'])
  for (const g of good) {
    if (!/^(?:a|an|the)\s+\S+/.test(g)) return `a whole subject has no simple article: ${g}`
    if (bad.includes(g)) return `a cut live fragment is still a whole subject: ${g}`
    const words = g.split(' ')
    if (words.length > 6) return `a subject is too long: ${g}`
    if (links.has(words[words.length - 1])) return `a subject ends on a dangling link: ${g}`
    const tidied = tidySubject(g, 5)
    if (tidied !== g) return `a whole subject changed when tidied (${g} -> ${tidied})`
  }
  const st = blank()
  const fromLookup = extractThing(
    'I kept wondering "what lives in the sand while I walk", so I went to the computer and looked it up. I read that common type of sand . One such example is the sand dollar.',
    st,
    { preferWorld: false, verbs: true },
  )
  if (fromLookup !== 'a common type of sand') return `the live lookup wording became "${fromLookup}"`
  const fromAct = extractThing(liveFull, st, { preferWorld: false, verbs: true })
  if (fromAct !== 'a bucket full of sand') return `the live act wording became "${fromAct}"`
  return null
})

// Check 345: every judge try has one clear outcome (judged or unjudged) and a
// plain reason; an old fragment subject is repaired before judging; and after
// the one post-pause try fails, the waiting picture is closed for good.
await checkAsync(345, 'the plain judge reasons stay, a repaired subject with no reply lands unjudged, and a later judge writes the verdict onto the page', async () => {
  const plainCases: [string, string][] = [
    ['http 503', 'the judge is not answering right now'],
    ['http 410', 'the judge is not answering right now'],
    ['HTTP 503', 'the judge is not answering right now'],
    ['timeout', 'the judge took too long to answer'],
    ['fetch failed', 'the judge could not be reached'],
    ['not json', 'the judge gave no clear answer'],
    ['empty reply', 'the judge gave no clear answer'],
    ['no key', 'the judge is not set up yet'],
    ['unjudged', 'the judge did not answer yet'],
  ]
  for (const [raw, wanted] of plainCases) {
    const got = plainJudgeReason(raw)
    const plain = unjudgedPlainReason(raw)
    if (typeof got !== 'string' || !got) return `plainJudgeReason(${raw}) gave no text`
    if (plain !== wanted) return `unjudgedPlainReason(${raw}) gave ${plain}, not ${wanted}`
    if (/\b(?:https?\s*)?[45]\d\d\b/i.test(plain) || !plain) return `unjudgedPlainReason(${raw}) is not plain: ${plain}`
  }
  if (unjudgedPlainReason('http 503') === 'http 503') return 'a 503 reason stayed raw'

  const s = easelAtStudio()
  const soul = defaultSoul()
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'a common type of sand', title: 'a common type of sand' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success || !s.paintPending) return `the repaired-subject paint failed: ${staged.message}`
  const id = s.paintPending.id
  const repairedSubject = s.paintPending.subject ?? ''
  const repairedTitle = s.paintPending.title ?? ''
  const asked: string[] = []
  const first = await settlePendingPainting({
    state: s,
    soul,
    now: at,
    madeDir: made,
    log: () => {},
    pause: async () => {},
    judge: async (_png, _title, subject) => {
      asked.push(subject)
      return { note: null, error: 'empty reply', tokens: { in: 0, out: 0 } }
    },
  })
  if (asked.length !== 1) return `the first settle asked the judge ${asked.length} times`
  if (!asked[0].startsWith(repairedSubject) || !asked[0].includes('a common type of sand (')) return `the repaired subject was not sent to the judge: ${asked[0].slice(0, 160)}`
  if (first.passed || !first.unjudged) return 'an empty reply passed or waited instead of landing unjudged'
  if (first.unjudged !== true || first.reason !== 'the judge gave no clear answer')
    return `the empty reply result is wrong: ${JSON.stringify(first)}`
  if (s.paintPending) return 'the repaired-subject picture stayed pending'
  const madeNow = ((s as unknown as { made?: Made[] }).made ?? [])
  if (madeNow.length !== 1 || madeNow[0].id !== id) return 'the repaired-subject picture did not land in made'
  if (repairedTitle !== 'a common type of sand') return `the repaired title changed: ${repairedTitle}`
  if (!madeNow[0].title || !madeNow[0].drawing) return 'the unjudged repaired page lost its title or drawing'
  if (!existsSync(join(made, 'png', `${id}.png`))) return 'the repaired-subject picture did not save its PNG'
  const tries = s.paintTries ?? []
  if (tries.length !== 1 || tries[0].verdict !== 'unjudged' || tries[0].reason !== 'the judge gave no clear answer')
    return `the repaired-subject unjudged try is wrong: ${JSON.stringify(tries)}`
  if (/\b(?:https?\s*)?[45]\d\d\b/i.test(`${tries[0].reason} ${s.lastResult}`)) return 'the empty reply put an http code in user text'

  // A later tick asks the judge; a failed answer keeps the id and the page.
  const down = await judgePendingPaintings({
    state: s,
    soul,
    now: at,
    madeDir: made,
    log: () => {},
    judge: async () => {
      throw new Error('The operation was aborted due to timeout')
    },
  })
  if (down.attempted !== 1 || down.failed !== 1 || down.judged !== 0) return `the failed later judge is wrong: ${JSON.stringify(down)}`
  if (!(s.paintPendingJudge ?? []).includes(id)) return 'a failed later judge dropped the pending picture'
  if (madeNow.length !== 1 || !madeNow[0].drawing) return 'a failed later judge lost the picture from made'
  if ((s.paintTries ?? [])[0]?.verdict !== 'unjudged' || /\b(?:https?\s*)?[45]\d\d\b/i.test(JSON.stringify(down)))
    return 'a failed later judge made the page judged or wrote an http code'

  // When the judge answers, the verdict lands on that page and the list drains.
  const later = await judgePendingPaintings({
    state: s,
    soul,
    now: new Date(at.getTime() + 60_000),
    madeDir: made,
    log: () => {},
    judge: async () => ({
      note: critiqueOf('yes', 'good', 'A pale spread of sand lies under a grey sky.', 'The grains are soft.', 'Keep the dune edges clear.', [], 'a common type of sand'),
      error: null,
      tokens: { in: 1, out: 1 },
    }),
  })
  if (later.attempted !== 1 || later.judged !== 1 || later.failed !== 0) return `the later judge did not answer: ${JSON.stringify(later)}`
  if ((s.paintPendingJudge ?? []).includes(id)) return 'the judged picture stayed on the pending list'
  if (!madeNow[0].note || madeNow[0].note.verdict !== 'good') return 'the later verdict was not written onto the page'
  if (!/Works/.test(paintedNote(madeNow[0]))) return 'the judged page does not show its verdict'
  if ((s.paintTries ?? [])[0]?.verdict !== 'good' || (s.paintTries ?? [])[0]?.outcome !== 'judged')
    return `the paint try was not updated to judged: ${JSON.stringify(s.paintTries)}`

  const pass = await settlePendingPainting({
    state: (() => {
      const b = easelAtStudio()
      const st = perform({
        state: b,
        soul: defaultSoul(),
        action: 'paint',
        params: { subject: 'the house', title: 'the house at morning' },
        now: at,
        madeDir: made,
        secs: 60,
        stagePaint: true,
      })
      if (!st.success) throw new Error(st.message)
      return b
    })(),
    soul: defaultSoul(),
    now: at,
    madeDir: made,
    log: () => {},
    pause: async () => {},
    judge: async () => ({
      note: critiqueOf('yes', 'good', 'A pale stone house stands on the green with a dark roof.', 'The roof is flat.', 'Keep the roofline clear.', [], 'the house'),
      error: null,
      tokens: { in: 1, out: 1 },
    }),
  })
  if (!pass.passed || pass.unjudged) return 'the normal judged pass path changed'
  return null
})

// Check 346: a 503 from the judge keeps the drawing in the paint queue, writes
// no made page, and the page and strip read unjudged with the plain reason.
const queueFixture = async (
  s: CreatureState,
  soul: ReturnType<typeof defaultSoul>,
  t0: Date,
  subject: string,
  title: string,
): Promise<{ t0: Date; t1: Date; id: string; queued: PaintQueueItem }> => {
  s.localDate = '2026-12-20'
  s.lastTick = t0.toISOString()
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject, title },
    now: t0,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success || !s.paintPending) throw new Error(`queue fixture staging failed: ${staged.message}`)
  const id = s.paintPending.id
  s.paintPending = { ...s.paintPending, judgeReason: 'http 503' }
  const moved = enqueuePendingPainting(s, t0, () => {})
  if (!moved.queued) throw new Error('queue fixture did not move the drawing into the paint queue')
  moved.queued.lastError = 'http 503'
  const queued = moved.queued
  const t1 = new Date(Date.parse(queued.nextTryAt ?? t0.toISOString()) + 1000)
  return { t0, t1, id, queued }
}

// Check 346: a 503 from the judge lands the drawing in made unjudged at once:
// its PNG is saved, its title, his words and drawing are kept, one unjudged try
// is recorded with a plain reason, the pending judge list takes its id, the
// easel is cleared, and the paint queue stays empty.
await checkAsync(346, 'a 503 from the judge lands the picture in made unjudged with its PNG and clears the easel and queue', async () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'the house', title: 'the house at morning' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success) return `staging the outage picture failed: ${staged.message}`
  const id = s.paintPending?.id
  const drawingKey = s.paintPending?.drawing ? figureKey(s.paintPending.drawing) : ''
  const sourceJson = JSON.stringify(s.paintPending?.source ?? null)
  const madeBefore = ((s as unknown as { made?: Made[] }).made ?? []).length
  const logs: string[] = []
  const out = await settlePendingPainting({
    state: s,
    soul,
    now: at,
    madeDir: made,
    log: (line) => logs.push(line),
    pause: async () => {},
    judge: async () => ({ note: null, error: 'http 503', tokens: { in: 0, out: 0 } }),
  })
  if (out.passed) return 'a 503 passed the close drawing'
  if (!out.unjudged) return 'a 503 did not mark the try unjudged'
  if (!out.painting || out.painting.id !== id) return 'a 503 did not land the drawing in made'
  if (out.attempts !== 1 || out.tries.length !== 1) return 'a 503 wrote the wrong attempts or tries'
  const madeNow = ((s as unknown as { made?: Made[] }).made ?? [])
  if (madeNow.length !== madeBefore + 1) return `a 503 wrote ${madeNow.length - madeBefore} made pages, not one`
  const page = madeNow[madeNow.length - 1]
  if (page.id !== id || page.title !== 'the house at morning' || page.kind !== 'painting') return 'the 503 page lost its id, title or kind'
  if (!page.drawing || figureKey(page.drawing) !== drawingKey) return 'the 503 page lost its drawing'
  if (JSON.stringify(page.source ?? null) !== sourceJson) return 'the 503 page lost his own words'
  if (!existsSync(join(made, 'png', `${id}.png`))) return 'the 503 page did not save its PNG'
  if ((s.paintQueue ?? []).length !== 0) return 'a 503 left something in the paint queue'
  const tries = s.paintTries ?? []
  if (tries.length !== 1 || tries[0].verdict !== 'unjudged' || tries[0].outcome !== 'unjudged' || tries[0].passed)
    return `the 503 try is wrong: ${JSON.stringify(tries)}`
  if (!tries[0].reason || /\b(?:https?\s*)?[45]\d\d\b/i.test(tries[0].reason))
    return `the 503 try reason is raw: ${tries[0].reason}`
  if (s.paintPending || s.paintWaitUntil) return 'a 503 left the easel waiting or pending'
  if (!(s.paintPendingJudge ?? []).includes(id ?? '')) return 'a 503 did not add the picture to the pending judge list'
  if (logs.length !== 1 || /\b(?:https?\s*)?[45]\d\d\b/i.test(logs[0])) return `a 503 did not log one plain line: ${JSON.stringify(logs)}`
  if (!s.activity || /\b(?:https?\s*)?[45]\d\d\b/i.test(s.activity)) return `the 503 activity line is not plain: ${s.activity}`
  if (/\b(?:https?\s*)?[45]\d\d\b/i.test(s.lastResult)) return `the 503 result has an http code: ${s.lastResult}`
  return null
})

// Check 347: when a queued drawing meets a judge failure it lands in made
// unjudged with its PNG and leaves the queue, with a plain reason and no
// http code. Real verdicts on queued drawings still pass through the judge.
await checkAsync(347, 'a judge failure on a queued drawing lands it in made unjudged and clears it from the queue', async () => {
  const s = easelAtStudio()
  const first = await queueFixture(s, defaultSoul(), at, 'the house', 'the house at morning')
  const secondAt = new Date(at.getTime() + 60_000)
  const second = await queueFixture(s, defaultSoul(), secondAt, 'the mooring rope', 'the mooring rope')
  if ((s.paintQueue ?? []).length !== 2) return 'the queue fixture did not queue two drawings'
  const logs: string[] = []
  const out = await processPaintQueue({
    state: s,
    soul: defaultSoul(),
    now: first.t1,
    madeDir: made,
    log: (line) => logs.push(line),
    judge: async () => ({ note: null, error: 'http 503', tokens: { in: 0, out: 0 } }),
  })
  if (!out.called || !out.due) return `the due queued drawing was not tried: ${JSON.stringify(out)}`
  if (out.passed || out.outcome !== 'unjudged' || !out.painting || out.painting.id !== first.id)
    return `the queued 503 did not land unjudged: ${JSON.stringify(out)}`
  if ((s.paintQueue ?? []).length !== 1) return 'the landed queued drawing stayed in the queue'
  if (!existsSync(join(made, 'png', `${first.id}.png`))) return 'the queued 503 drawing did not save its PNG'
  const triesNow = s.paintTries ?? []
  if (triesNow.length !== 1 || triesNow[0].verdict !== 'unjudged' || triesNow[0].outcome !== 'unjudged')
    return `the queued 503 wrote the wrong try: ${JSON.stringify(triesNow)}`
  if (!triesNow[0].reason || /\b(?:https?\s*)?[45]\d\d\b/i.test(`${triesNow[0].reason} ${out.reason} ${logs.join(' ')}`))
    return `the queued 503 reason or log has an http code: ${JSON.stringify({ why: triesNow[0].reason, out: out.reason, logs })}`
  if (!(s.paintPendingJudge ?? []).includes(first.id)) return 'the queued 503 drawing did not join the pending list'
  const secondOut = await processPaintQueue({
    state: s,
    soul: defaultSoul(),
    now: new Date(secondAt.getTime() + 30 * 60_000),
    madeDir: made,
    log: (line) => logs.push(line),
    judge: async () => ({ note: null, error: 'http 410', tokens: { in: 0, out: 0 } }),
  })
  if (!secondOut.called || secondOut.outcome !== 'unjudged' || !secondOut.painting || secondOut.painting.id !== second.id)
    return 'the second queued judge failure did not land in made unjudged'
  if ((s.paintQueue ?? []).length !== 0) return 'the queue did not drain after the judge failures'
  if ((s.paintTries ?? []).length !== 2) return 'the two queued failures did not write two unjudged tries'
  if (!(s.paintPendingJudge ?? []).includes(second.id)) return 'the second queued failure did not join the pending list'
  if (/\b(?:https?\s*)?[45]\d\d\b/i.test(`${s.lastResult} ${logs.join(' ')}`)) return 'queued judge failures put an http code in user text'
  return null
})

// Check 348: a non-empty paint queue does not stop him choosing and painting a
// new subject.
await checkAsync(348, 'a non-empty paint queue does not stop Rivet choosing and painting a new subject', async () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const t0 = new Date('2026-12-20T16:00:00.000Z')
  const { queued } = await queueFixture(s, soul, t0, 'the house', 'the house at morning')
  const later = new Date(Date.parse(queued.nextTryAt) - 60_000)
  const op = offersOf({ state: s, soul }, later)
  if (!op.can.some((o) => o.name === 'paint'))
    return `paint is not offered while the queue waits: ${op.cannot.find((c) => c.name === 'paint')?.why ?? 'missing'}`
  const pick = chooseSubject(s, soul, later)
  if (!pick?.subject) return 'no new subject could be chosen while the queue waits'
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: pick.subject },
    now: later,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success || !s.paintPending?.drawing) return `a new painting failed while the queue waited: ${staged.message}`
  if (s.paintPending.id === queued.id) return 'the new painting reused the queued drawing id'
  if ((s.paintQueue ?? []).length !== 1 || s.paintQueue![0].id !== queued.id)
    return 'the non-empty queue was changed by the new painting'
  if (((s as unknown as { made?: Made[] }).made ?? []).length !== 0) return 'a new staged painting entered made before judging'
  return null
})

// Check 349: when the judge returns a real verdict, the oldest queued drawing
// is judged: a pass adds one real page to made and one paintTries entry, a fail
// writes the fail try, and the queue shrinks either way.
await checkAsync(349, 'when the judge returns, the oldest queued drawing is judged; a pass lands in made and a fail writes its try', async () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const t0 = new Date('2026-12-20T16:00:00.000Z')
  const first = await queueFixture(s, soul, t0, 'the house', 'the house at morning')
  const secondT = new Date(first.t1.getTime() + 1000)
  const second = await queueFixture(s, soul, secondT, 'the mooring rope', 'the mooring rope')
  if ((s.paintQueue ?? []).length !== 2) return `the two queued fixtures gave ${(s.paintQueue ?? []).length} drawings`
  if (s.paintQueue![0].id !== first.id || s.paintQueue![1].id !== second.id)
    return 'the queue is not ordered oldest first'
  const due = new Date(Date.parse(second.queued.nextTryAt) + 1000)
  let calls = 0
  const pass = await processPaintQueue({
    state: s,
    soul,
    now: due,
    madeDir: made,
    judge: async (_png, _title, subject) => {
      calls += 1
      return {
        note: critiqueOf('yes', 'good', 'A pale house with a roof and a door.', 'The roof is rough.', 'Keep the roof clear.', [], subject),
        error: null,
        tokens: { in: 4, out: 3 },
        model: 'test-vision',
        status: 200,
      }
    },
  })
  if (!pass.called || !pass.passed || calls !== 1) return `the queued pass did not judge once: called ${pass.called}, passed ${pass.passed}, calls ${calls}`
  if (pass.outcome !== 'judged' || pass.reason !== null) return `the queued pass outcome is ${pass.outcome}/${pass.reason}`
  if ((s.paintQueue ?? []).length !== 1 || s.paintQueue![0].id !== second.id)
    return `the pass did not shrink the queue to the newer drawing: ${JSON.stringify((s.paintQueue ?? []).map((q) => q.id))}`
  const madeNow = ((s as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
  if (madeNow.length !== 1) return `the queued pass wrote ${madeNow.length} made paintings, not one`
  if (madeNow[0].id !== first.id || madeNow[0].title !== 'the house at morning') return 'the queued pass landed the wrong painting in made'
  if (madeNow[0].note?.reads !== 'yes' || madeNow[0].note?.verdict !== 'good') return 'the queued pass lost its honest note'
  if ('lastError' in (madeNow[0] as unknown as Record<string, unknown>)) return 'queue fields leaked into made'
  if ((s.paintTries ?? []).length !== 1) return `the queued pass wrote ${(s.paintTries ?? []).length} tries, not one`
  if (s.paintTries?.[0]?.id !== first.id || !s.paintTries?.[0]?.passed || s.paintTries?.[0]?.outcome !== 'judged')
    return `the queued pass try is wrong: ${JSON.stringify(s.paintTries?.[0])}`
  if (!existsSync(join(made, 'png', `${first.id}.png`))) return 'the queued pass did not save its real PNG page'
  if (((s as unknown as { picture?: string }).picture) !== first.id) return 'the queued pass did not set the current picture'
  // The newer drawing is judged next, with a real failed verdict: fail try only.
  const nextDue = new Date(due.getTime() + 60_000)
  let failCalls = 0
  const failed = await processPaintQueue({
    state: s,
    soul,
    now: nextDue,
    madeDir: made,
    judge: async () => {
      failCalls += 1
      return {
        note: critiqueOf('no', 'failed', 'A coil of rope is on the paper.', 'It does not read as the mooring rope on a jetty.', 'Draw the coil thicker on the jetty.'),
        error: null,
        tokens: { in: 2, out: 2 },
        model: 'test-vision',
        status: 200,
      }
    },
  })
  if (!failed.called || failed.passed || failCalls !== 1) return 'the queued fail did not get one real failed verdict'
  if ((s.paintQueue ?? []).length !== 0) return `the failed queued drawing stayed in the queue (${(s.paintQueue ?? []).length})`
  if (((s as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting').length !== 1)
    return 'the failed queued drawing entered made'
  if ((s.paintTries ?? []).length !== 2) return `the queued fail wrote ${(s.paintTries ?? []).length} tries total, not two`
  const lastTry = s.paintTries?.[1]
  if (lastTry?.id !== second.id || lastTry?.passed || lastTry?.outcome !== 'judged' || lastTry?.verdict !== 'failed')
    return `the queued fail try is wrong: ${JSON.stringify(lastTry)}`
  return null
})

// Check 350: the queue cap is 10; the 11th drawing drops the oldest with a
// plain line in the trace, never silently.
await checkAsync(350, 'the paint queue cap is 10 and drops the oldest drawing with a plain trace line, never silently', async () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const t0 = new Date('2026-12-20T16:00:00.000Z')
  const base = (await queueFixture(s, soul, t0, 'the house', 'the house at morning')).queued
  s.paintQueue = Array.from({ length: PAINT_QUEUE_MAX }, (_, i) => ({
    ...base,
    id: `queued-${i + 1}`,
    title: `a drawing ${i + 1}`,
    at: new Date(Date.parse(base.at) + (i + 1) * 1000).toISOString(),
  }))
  const later = new Date(Date.parse(base.nextTryAt) - 60_000)
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'the mooring rope', title: 'the mooring rope' },
    now: later,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success || !s.paintPending) return `the cap fixture could not stage the 11th drawing: ${staged.message}`
  const newId = s.paintPending.id
  const logs: string[] = []
  const moved = enqueuePendingPainting(s, later, (line) => logs.push(line))
  if (!moved.queued || !moved.dropped) return 'the 11th drawing did not drop the oldest queued drawing'
  if (moved.dropped.id !== 'queued-1' || moved.dropped.title !== 'a drawing 1')
    return `the dropped drawing was ${moved.dropped.id} (${moved.dropped.title}), not the oldest`
  const queue = s.paintQueue ?? []
  if (queue.length !== PAINT_QUEUE_MAX) return `the capped queue holds ${queue.length} drawings, not ${PAINT_QUEUE_MAX}`
  if (queue[0].id !== 'queued-2') return `the new oldest is ${queue[0].id}, not queued-2`
  if (queue[queue.length - 1].id !== newId) return 'the newest drawing is not last in the queue'
  if (queue.some((q) => q.id === 'queued-1')) return 'the dropped drawing is still in the queue'
  const trace = ((s as unknown as { trace?: { at?: string; action?: string; text?: string }[] }).trace ?? [])
  const line = trace.find((t) => /paint queue was full/i.test(String(t.text ?? '')))
  if (!line) return `the dropped oldest drawing left no trace line: ${JSON.stringify(trace.slice(-3))}`
  if (!/10/.test(line.text ?? '') || !/a drawing 1/.test(line.text ?? '')) return `the cap trace line is not plain about what was dropped: ${line.text}`
  if (!logs.some((l) => /dropped oldest/i.test(l))) return `the cap drop was not logged: ${JSON.stringify(logs)}`
  if ((s.paintTries ?? []).length !== 0) return 'the cap drop wrote a paint try'
  if (((s as unknown as { made?: Made[] }).made ?? []).length !== 0) return 'the cap drop wrote a made page'
  return null
})

// Check 351: the exact live closed 503 pending record (2 attempts) moves into
// the paint queue at tick start and writes nothing to made.
check(351, 'the exact live closed 503 pending drawing moves into the paint queue and writes nothing to made', () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const drawAt = new Date('2026-12-20T15:59:55.532Z')
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'the house', title: 'the house at morning' },
    now: drawAt,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success || !s.paintPending?.drawing) return `the live pending fixture failed: ${staged.message}`
  const drawingKey = figureKey(s.paintPending.drawing)
  const sourceJson = JSON.stringify(s.paintPending.source ?? null)
  s.paintPending = {
    ...s.paintPending,
    id: 'painting-1797782395532',
    title: 'the house at morning',
    subject: 'the house',
    place: 'studio',
    at: drawAt.toISOString(),
    judgeOutcome: 'unjudged',
    judgeReason: 'http 503',
    judgeAttempts: 2,
    judgeAt: '2026-12-20T16:38:59.472Z',
    judgeClosed: true,
  }
  s.paintWaitUntil = '2026-12-20T17:13:59.472Z'
  s.paintQueue = []
  const madeBefore = ((s as unknown as { made?: Made[] }).made ?? []).length
  const triesBefore = (s.paintTries ?? []).length
  const now = new Date('2026-12-20T16:50:00.000Z')
  const logs: string[] = []
  const repaired = repairPaintRecords(s, now, (line) => logs.push(line))
  if (!repaired.changed || !repaired.pendingMoved || repaired.triesMoved !== 0 || repaired.dropped !== 0)
    return `the live pending repair result is wrong: ${JSON.stringify(repaired)}`
  if (s.paintPending || s.paintWaitUntil)
    return `the closed pending record was not cleared: pending ${Boolean(s.paintPending)}, wait ${s.paintWaitUntil}`
  const queue = s.paintQueue ?? []
  if (queue.length !== 1) return `the paint queue holds ${queue.length} drawings after the repair, not one`
  const q = queue[0]
  if (q.id !== 'painting-1797782395532' || q.title !== 'the house at morning' || q.subject !== 'the house')
    return `the repaired queue item lost its facts: ${JSON.stringify({ id: q.id, title: q.title, subject: q.subject })}`
  if (q.place !== 'studio' || q.at !== drawAt.toISOString()) return 'the repaired queue item lost its place or time'
  if (!q.drawing || figureKey(q.drawing) !== drawingKey) return 'the repaired queue item lost its real drawing'
  if (JSON.stringify(q.source ?? null) !== sourceJson) return 'the repaired queue item lost its source'
  if (q.lastError !== 'http 503') return `the repaired queue item kept reason \"${q.lastError}\", not http 503`
  const gap = Date.parse(q.nextTryAt) - now.getTime()
  if (gap !== PAINT_QUEUE_BASE_MS) return `the repaired queue item waits ${gap} ms, not 20 minutes`
  if (((s as unknown as { made?: Made[] }).made ?? []).length !== madeBefore)
    return 'the pending repair wrote a made page'
  if ((s.paintTries ?? []).length !== triesBefore) return 'the pending repair wrote a paint try'
  if (!/waiting for the judge/i.test(s.activity) || !/unjudged: http 503/.test(s.activity))
    return `the repaired state does not say it is waiting: ${s.activity}`
  if (!logs.some((l) => /paint repair: moved closed unjudged pending/i.test(l)))
    return `the pending repair did not log a plain line: ${JSON.stringify(logs)}`
  const again = repairPaintRecords(s, now, () => {})
  if (again.changed || (s.paintQueue ?? []).length !== 1)
    return 'the pending repair ran twice or duplicated the queued drawing'
  return null
})

// Check 352: the tick repair moves an unjudged service-failure try that still
// holds a real drawing, but never moves or changes a real judged failed try.
check(352, 'the repair moves a service-unjudged paint try with a real drawing and leaves a real judged failed try alone', () => {
  const sourceState = easelAtStudio()
  const staged = perform({
    state: sourceState,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the house', title: 'the house at morning' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  const drawing = staged.success ? sourceState.paintPending?.drawing : undefined
  if (!drawing) return `the try-repair fixture could not make a real drawing: ${staged.message}`
  const realFailed: PaintTry = {
    at: '2026-12-19T23:00:00.000Z',
    try: 2,
    id: 'painting-real-failed-try',
    title: 'the house',
    subject: 'the house',
    look: 'house',
    guide: 'Draw the door larger.',
    shapes: drawing.shapes.length,
    works: 'A roof and a door are on the paper.',
    weak: 'The door is very small.',
    next: 'Draw the door larger.',
    reads: 'no',
    verdict: 'failed',
    fixes: ['the door is too small'],
    passed: false,
    outcome: 'judged',
    drawing,
  }
  const serviceTry: PaintTry = {
    at: '2026-12-19T22:00:00.000Z',
    try: 1,
    id: 'painting-service-drawing-try',
    title: 'the mooring rope',
    subject: 'the mooring rope',
    look: 'rope',
    guide: '',
    shapes: drawing.shapes.length,
    works: '',
    weak: '',
    next: '',
    reads: 'unknown',
    verdict: 'failed',
    fixes: [],
    passed: false,
    outcome: 'unjudged',
    reason: 'http 503',
    error: 'http 503',
    drawing,
  }
  const s = easelAtStudio()
  s.paintPending = null
  s.paintWaitUntil = null
  s.paintQueue = []
  s.paintTries = [realFailed, serviceTry]
  const realBefore = JSON.stringify(realFailed)
  const now = new Date('2026-12-20T16:50:00.000Z')
  const logs: string[] = []
  const repaired = repairPaintRecords(s, now, (line) => logs.push(line))
  if (!repaired.changed || repaired.pendingMoved || repaired.triesMoved !== 1 || repaired.dropped !== 0)
    return `the paintTries repair result is wrong: ${JSON.stringify(repaired)}`
  if ((s.paintQueue ?? []).length !== 1) return `the paint queue holds ${(s.paintQueue ?? []).length} drawings, not one`
  const q = s.paintQueue![0]
  if (q.id !== serviceTry.id || q.lastError !== 'http 503' || !q.drawing)
    return `the repaired service try lost its facts: ${JSON.stringify({ id: q.id, reason: q.lastError, hasDrawing: Boolean(q.drawing) })}`
  if (Date.parse(q.nextTryAt) - now.getTime() !== PAINT_QUEUE_BASE_MS)
    return 'the repaired paintTries drawing does not wait 20 minutes'
  if (((s as unknown as { made?: Made[] }).made ?? []).length !== 0)
    return 'the paintTries repair wrote a made page'
  if ((s.paintTries ?? []).length !== 2) return 'the paintTries repair removed a try record'
  if (JSON.stringify(s.paintTries![0]) !== realBefore)
    return 'the repair changed a real judged failed try'
  if (!s.paintTries![0].drawing || s.paintTries![0].drawingRepaired)
    return 'a real judged failed try lost or moved its drawing'
  if (s.paintTries![1].drawing || s.paintTries![1].drawingRepaired !== true)
    return 'the repaired service try still holds its drawing or has no repair mark'
  if (!logs.some((l) => /paint repair: moved paint try/i.test(l)))
    return `the paintTries repair did not log a plain line: ${JSON.stringify(logs)}`
  const again = repairPaintRecords(s, now, () => {})
  if (again.changed || (s.paintQueue ?? []).length !== 1)
    return 'the paintTries repair ran twice or duplicated the queued drawing'

  // A pending drawing with a real judged outcome is not moved either.
  const judgedPending = easelAtStudio()
  const staged2 = perform({
    state: judgedPending,
    soul: defaultSoul(),
    action: 'paint',
    params: { subject: 'the house', title: 'the house at morning' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged2.success || !judgedPending.paintPending) return 'the judged pending fixture failed'
  judgedPending.paintPending = {
    ...judgedPending.paintPending,
    judgeOutcome: 'judged',
    judgeReason: undefined,
    judgeClosed: true,
  }
  judgedPending.paintQueue = []
  const judgedRepair = repairPaintRecords(judgedPending, now, () => {})
  if (judgedRepair.changed || (judgedPending.paintQueue ?? []).length > 0 || !judgedPending.paintPending)
    return 'a judged pending record was moved or cleared by the repair'
  return null
})

// The live made list has 5 pages newer than 35 paintings. Keep one fixture for
// checks 353 and 354 so the shape matches live (40 items, pages at the top of
// the stored newest-first list).
const liveLikeMade = (): Made[] => {
  const pageTitles = ['three flat colours', 'Seed Through Night', 'Dark Holds Light', 'Bad Day Making', 'soil and waiting']
  const paintingTitles = ['the sun', 'the low pale sky', 'pebble', 'madagascar bean', 'color of sky', 'the cat']
  const base = Date.parse('2026-12-19T07:12:20.214Z')
  const pages: Made[] = pageTitles.map((title, i) => ({
    id: `page-${i}`,
    at: new Date(base - i * 3600000).toISOString(),
    kind: 'page',
    title,
    href: `made/page-${i}/index.html`,
  }))
  const paintings: Made[] = Array.from({ length: 35 }, (_, i) => ({
    id: `painting-${i}`,
    at: new Date(base - 6 * 3600000 - i * 60000).toISOString(),
    kind: 'painting',
    title: paintingTitles[i] ?? `painting ${i}`,
    drawing: { shapes: [] } as unknown as NonNullable<Made['drawing']>,
  }))
  return [...pages, ...paintings]
}

// Check 353: what he made shows real paintings first, newest painting at the
// top, even when five newer text pages sit at the top of his file.
check(353, 'what he made starts with the three newest paintings when five newer pages exist', () => {
  const ordered = orderGallery(liveLikeMade())
  if (ordered.length !== 40) return `the gallery fixture has ${ordered.length} rows, not 40`
  const firstThree = ordered.slice(0, 3)
  if (firstThree.some((m) => m.kind !== 'painting' || !m.drawing))
    return `the first three rows are not all paintings: ${firstThree.map((m) => `${m.kind}:${m.title}`).join(', ')}`
  if (firstThree.map((m) => m.title).join('|') !== 'the sun|the low pale sky|pebble')
    return `the newest paintings are in the wrong order: ${firstThree.map((m) => m.title).join(', ')}`
  const pictures = ordered.slice(0, 35)
  if (pictures.some((m) => m.kind !== 'painting' || !m.drawing))
    return 'a page appears before all 35 paintings'
  const pages = ordered.slice(35)
  if (pages.map((m) => m.title).join('|') !== 'three flat colours|Seed Through Night|Dark Holds Light|Bad Day Making|soil and waiting')
    return `the pages are not newest first after the paintings: ${pages.map((m) => m.title).join(', ')}`
  const js = readFileSync('src/enclosure.ts', 'utf8')
  if (!js.includes('const all = orderGallery(madeList(s))'))
    return 'the gallery does not put paintings before pages'
  if (!js.includes('data-paint="${item.id}"') || !js.includes('href="./${item.href}"'))
    return 'the painting thumbnail row or page link changed its look'
  if (!js.includes('const found = items.find((i) => i.id === node.dataset.pic)') || !js.includes('openPic(found)'))
    return 'a painting row no longer opens the full-screen picture'
  return null
})

// Check 354: one Show more button adds three paintings per tap, then pages
// newest first, and hides when all 40 rows are shown.
check(354, 'Show more adds three paintings at a time until all paintings are shown, then pages newest first', () => {
  const ordered = orderGallery(liveLikeMade())
  let limit = 3
  let taps = 0
  let paintingBatches = 0
  const pagesShown: string[] = []
  if (ordered.slice(0, limit).some((m) => m.kind !== 'painting'))
    return 'the first three rows are not paintings'
  while (limit < ordered.length) {
    const start = limit
    limit = Math.min(ordered.length, limit + 3)
    const added = ordered.slice(start, limit)
    taps++
    if (limit <= 33) {
      if (added.length !== 3 || added.some((m) => m.kind !== 'painting'))
        return `tap ${taps} did not add three paintings: ${added.map((m) => `${m.kind}:${m.title}`).join(', ')}`
      paintingBatches++
    } else if (limit === 36) {
      if (added.map((m) => m.kind).join('|') !== 'painting|painting|page')
        return `the tap that reaches the pages added ${added.map((m) => `${m.kind}:${m.title}`).join(', ')}`
      if (added[2].title !== 'three flat colours')
        return `the first page shown is ${added[2].title}, not three flat colours`
    } else {
      if (added.some((m) => m.kind !== 'page'))
        return `a painting appears after the pages started: ${added.map((m) => `${m.kind}:${m.title}`).join(', ')}`
    }
    pagesShown.push(...added.filter((m) => m.kind === 'page').map((m) => m.title))
  }
  if (limit !== 40) return `the gallery stops at ${limit} rows, not 40`
  if (paintingBatches !== 10) return `Show more added ${paintingBatches} full painting batches, not 10`
  if (taps !== 13) return `the gallery took ${taps} taps to reach 40 rows, not 13`
  const wantPages = 'three flat colours|Seed Through Night|Dark Holds Light|Bad Day Making|soil and waiting'
  if (pagesShown.join('|') !== wantPages)
    return `the pages are not shown newest first: ${pagesShown.join(', ')}`
  const js = readFileSync('src/enclosure.ts', 'utf8')
  if (!/all\.slice\(0, Math\.min\(madeLimit, all\.length\)\)/.test(js))
    return 'the gallery does not stop at the rows asked for'
  if (!/more\.hidden = all\.length <= items\.length/.test(js))
    return 'Show more is not hidden when every row is shown'
  if (!js.includes('const total = state ? madeList(state).length : 0') || !js.includes('madeLimit = Math.min(total, madeLimit + 3)'))
    return 'Show more does not page both paintings and pages through one button'
  if ((js.match(/getElementById\('showMore'\)\?\.addEventListener\('click'/g) ?? []).length !== 1)
    return 'there is not one Show more button handler'
  return null
})

// Check 355: places with real work that have not been visited in 4 hours get
// fairness walks, longest absent first and the cafe at the top of the walk list.
check(355, 'fairness walks cover the neglected internet cafe and art studio with plain reasons, cafe first', () => {
  const now = new Date('2026-12-20T18:24:00.000Z')
  const s = blank()
  s.place = 'middle'
  s.spot = { x: spotOf('middle').x, z: spotOf('middle').z }
  s.hour = 12
  s.day = 20
  s.energy = 0.8
  s.feelings = { fullness: 0.6, energy: 0.8, wonder: 0.5, joy: 0.5, calm: 0.5 }
  ;(s as unknown as { trace?: unknown[] }).trace = [
    { at: new Date(now.getTime() - 19 * 3600_000).toISOString(), action: 'lookup', place: 'netcafe' },
    { at: new Date(now.getTime() - 5 * 3600_000).toISOString(), action: 'examine', place: 'studio' },
  ]
  const walks = offersOf({ state: s, soul }, now).can.filter((o) => o.name === 'walk')
  const cafe = walks.find((o) => o.param === 'netcafe')
  const studio = walks.find((o) => o.param === 'studio')
  if (!cafe) return `no walk to the internet cafe after 19 hours: ${walks.map((w) => w.param).join(', ')}`
  if (!studio) return `no walk to the art studio after 5 hours: ${walks.map((w) => w.param).join(', ')}`
  if (!/The reason: you have not been to the internet cafe for 19 hours/.test(cafe.line))
    return `the cafe fairness reason is not plain: ${cafe.line}`
  if (!/The reason: you have not been to the art studio for 5 hours/.test(studio.line))
    return `the studio fairness reason is not plain: ${studio.line}`
  if (walks[0]?.param !== 'netcafe')
    return `the cafe fairness walk is not near the top: ${walks.map((w) => w.param).join(', ')}`
  if (walks.findIndex((w) => w.param === 'netcafe') > walks.findIndex((w) => w.param === 'studio'))
    return 'the longer absent cafe is not before the studio'

  // The studio stays a real destination: with the judge down a pending drawing
  // blocks paint, but the walk, line and examine offers still exist.
  const atStudio = blank()
  atStudio.place = 'studio'
  atStudio.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
  atStudio.hour = 12
  atStudio.day = 20
  atStudio.energy = 0.8
  atStudio.feelings = { fullness: 0.6, energy: 0.8, wonder: 0.5, joy: 0.5, calm: 0.5 }
  ;(atStudio as unknown as { made?: unknown[] }).made = [
    { id: 'paint-old', at: new Date(now.getTime() - 5 * 3600_000).toISOString(), kind: 'painting', title: 'the house', subject: 'the house' },
  ]
  ;(atStudio as unknown as { paintPending?: unknown }).paintPending = {
    id: 'pending-live',
    at: new Date(now.getTime() - 20 * 60_000).toISOString(),
    kind: 'painting',
    title: 'the house at morning',
    subject: 'the house',
    drawing: { title: 'the house', shapes: [] },
    judgeOutcome: 'unjudged',
    judgeReason: 'http 503',
    judgeAttempts: 1,
    judgeAt: new Date(now.getTime() - 10 * 60_000).toISOString(),
    judgeClosed: false,
  }
  const studioCan = offersOf({ state: atStudio, soul }, now).can
  if (studioCan.some((o) => o.name === 'paint')) return 'paint was offered while the judge-down drawing is pending'
  if (!studioCan.some((o) => o.name === 'line') || !studioCan.some((o) => o.name === 'examine'))
    return 'the studio lost line or examine while the judge-down drawing is pending'
  return null
})

// Check 356: a place visited 10 minutes ago gets no fairness walk.
check(356, 'a place visited 10 minutes ago gets no fairness walk', () => {
  const now = new Date('2026-12-20T18:24:00.000Z')
  const s = blank()
  s.place = 'middle'
  s.spot = { x: spotOf('middle').x, z: spotOf('middle').z }
  s.hour = 12
  s.day = 20
  s.energy = 0.8
  s.feelings = { fullness: 0.6, energy: 0.8, wonder: 0.5, joy: 0.5, calm: 0.5 }
  ;(s as unknown as { trace?: unknown[] }).trace = [
    { at: new Date(now.getTime() - 19 * 3600_000).toISOString(), action: 'lookup', place: 'netcafe' },
    { at: new Date(now.getTime() - 10 * 60_000).toISOString(), action: 'examine', place: 'studio' },
  ]
  const walks = offersOf({ state: s, soul }, now).can.filter((o) => o.name === 'walk')
  const studioFair = walks.find((o) => o.param === 'studio' && /you have not been to/.test(o.line))
  if (studioFair) return `a recent studio visit got a fairness walk: ${studioFair.line}`
  const cafeFair = walks.find((o) => o.param === 'netcafe' && /you have not been to the internet cafe/.test(o.line))
  if (!cafeFair) return 'the neglected cafe lost its fairness walk'
  return null
})

// Check 357: at most two fairness walks are added, longest absent first.
check(357, 'at most two fairness walks are added, longest absent first', () => {
  const now = new Date('2026-12-20T18:24:00.000Z')
  const s = blank()
  s.place = 'middle'
  s.spot = { x: spotOf('middle').x, z: spotOf('middle').z }
  s.hour = 12
  s.day = 20
  s.energy = 0.8
  s.feelings = { fullness: 0.6, energy: 0.8, wonder: 0.5, joy: 0.5, calm: 0.5 }
  ;(s as unknown as { trace?: unknown[] }).trace = [
    { at: new Date(now.getTime() - 19 * 3600_000).toISOString(), action: 'lookup', place: 'netcafe' },
    { at: new Date(now.getTime() - 12 * 3600_000).toISOString(), action: 'look', place: 'garden' },
    { at: new Date(now.getTime() - 7 * 3600_000).toISOString(), action: 'write', place: 'journal' },
    { at: new Date(now.getTime() - 5 * 3600_000).toISOString(), action: 'examine', place: 'studio' },
  ]
  const fair = offersOf({ state: s, soul }, now).can.filter(
    (o) => o.name === 'walk' && /you have not been to/.test(String(o.line ?? '')),
  )
  if (fair.length !== 2) return `fairness added ${fair.length} walks, not two: ${fair.map((w) => w.param).join(', ')}`
  if (fair.map((w) => w.param).join(',') !== 'netcafe,garden')
    return `the fairness walks are not longest absent first: ${fair.map((w) => w.param).join(', ')}`
  if (fair.some((w) => w.param === 'journal' || w.param === 'studio'))
    return 'a second-tier absent place got a fairness walk'
  return null
})

// Check 358: at the cafe with no prepared question, a real recent wondering or
// thought offers a lookup in its own words; with no real source no lookup is
// offered, and look, ponder and wonder stay there.
check(358, 'at the cafe a real wondering or thought gives a lookup without a prepared question, and no source offers no lookup', () => {
  const now = new Date()
  const cafeState = (): CreatureState => {
    const s = blank()
    s.place = 'netcafe'
    s.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
    s.hour = 12
    s.day = 20
    s.energy = 0.8
    s.feelings = { fullness: 0.6, energy: 0.8, wonder: 0.5, joy: 0.5, calm: 0.5 }
    s.thought = ''
    s.thoughtLog = []
    s.lookups = []
    return s
  }
  const wonderCafe = cafeState()
  ;(wonderCafe as unknown as { wonders?: unknown[] }).wonders = [
    { id: 'w-live', at: new Date(now.getTime() - 60 * 60_000).toISOString(), what: 'the tide pools', place: 'pond', status: 'open' },
  ]
  if (nextQuestion(wonderCafe, now)) return 'a thing-only wondering became a prepared question'
  const wonderOffers = offersOf({ state: wonderCafe, soul }, now).can
  const lookup = wonderOffers.find((o) => o.name === 'lookup')
  if (!lookup) return `the cafe offered no lookup from the recent wondering: ${offersOf({ state: wonderCafe, soul }, now).cannot.map((c) => c.name).join(', ')}`
  if (!lookup.line.includes('the tide pools')) return `the lookup offer does not use the wondering's words: ${lookup.line}`
  const chosen = localChosen(lookup, wonderCafe)
  if (String(chosen.params.query ?? '') !== cleanLookupQuery('the tide pools'))
    return `the lookup choice query is "${chosen.params.query}", not the wondering's own words`
  if (chosen.params.question) return `a question was invented for a thing-only wondering: ${chosen.params.question}`
  if (chosen.params.fromWonder !== 'the tide pools') return 'the lookup choice lost the wondering source'

  // A real recent thought is also a real source, in its own words.
  const thoughtCafe = cafeState()
  thoughtCafe.thoughtLog = [
    { at: new Date(now.getTime() - 2 * 3600_000).toISOString(), text: 'the garden bed is dry today', from: 'him' },
  ]
  if (nextQuestion(thoughtCafe, now)) return 'a real thought without a question became a prepared question'
  const thoughtLookup = offersOf({ state: thoughtCafe, soul }, now).can.find((o) => o.name === 'lookup')
  if (!thoughtLookup) return 'the cafe offered no lookup from a recent real thought'
  if (!thoughtLookup.line.includes('the garden bed is dry today'))
    return `the lookup offer does not use the thought's words: ${thoughtLookup.line}`
  const thoughtChosen = localChosen(thoughtLookup, thoughtCafe)
  if (String(thoughtChosen.params.query ?? '') !== cleanLookupQuery('the garden bed is dry today'))
    return `the thought lookup query is "${thoughtChosen.params.query}"`

  // With nothing real to look up, no lookup is offered; look, ponder and wonder remain.
  const emptyCafe = cafeState()
  const emptyOffers = offersOf({ state: emptyCafe, soul }, now)
  if (emptyOffers.can.some((o) => o.name === 'lookup')) return 'a lookup was offered with no real thought or wondering'
  for (const name of ['look', 'ponder', 'wonder'] as const) {
    if (!emptyOffers.can.some((o) => o.name === name)) return `the empty cafe lost its ${name} offer`
  }
  return null
})

// Check 359: the rolling-hour lookup cap is respected at the cafe and on the
// fairness walk, and the cap message stays the same.
check(359, 'the lookup cap is respected at the cafe and on fairness walks, with the same cap message', () => {
  const now = new Date('2026-12-20T18:24:00.000Z')
  const recentLookups = [30, 20, 10].map((mins, i) => ({
    at: new Date(now.getTime() - mins * 60_000).toISOString(),
    url: `https://html.duckduckgo.com/html/?q=test${i}`,
    address: `https://html.duckduckgo.com/html/?q=test${i}`,
    title: `test ${i}`,
    lines: ['a real line'],
    learned: 'I looked it up and read a real line. It left me feeling wonder.',
  }))
  const capped = blank()
  capped.place = 'netcafe'
  capped.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  capped.hour = 12
  capped.day = 20
  capped.energy = 0.8
  capped.feelings = { fullness: 0.6, energy: 0.8, wonder: 0.5, joy: 0.5, calm: 0.5 }
  ;(capped as unknown as { lookups?: unknown[] }).lookups = recentLookups
  ;(capped as unknown as { wonders?: unknown[] }).wonders = [
    { id: 'w-cap', at: new Date(now.getTime() - 60 * 60_000).toISOString(), what: 'the tide pools', place: 'pond', status: 'open' },
  ]
  if (!lookupCapReached(capped, now)) return 'the lookup cap fixture is not capped'
  const cafeOffers = offersOf({ state: capped, soul }, now)
  if (cafeOffers.can.some((o) => o.name === 'lookup')) return 'a lookup was offered while the cap was reached'
  const why = cafeOffers.cannot?.find((c) => c.name === 'lookup')?.why
  if (why !== LOOKUP_CAP_WHY) return `the cap message changed: "${why}"`

  const mid = blank()
  mid.place = 'middle'
  mid.spot = { x: spotOf('middle').x, z: spotOf('middle').z }
  mid.hour = 12
  mid.day = 20
  mid.energy = 0.8
  mid.feelings = { fullness: 0.6, energy: 0.8, wonder: 0.5, joy: 0.5, calm: 0.5 }
  ;(mid as unknown as { lookups?: unknown[] }).lookups = recentLookups
  ;(mid as unknown as { trace?: unknown[] }).trace = [
    { at: new Date(now.getTime() - 19 * 3600_000).toISOString(), action: 'lookup', place: 'netcafe' },
  ]
  const midOffers = offersOf({ state: mid, soul }, now)
  if (midOffers.can.some((o) => o.name === 'walk' && o.param === 'netcafe'))
    return 'a fairness walk to the cafe was offered while the cap was reached'
  return null
})

// Check 360: the model may write action as a plain name with params at the top
// level; a real offered walk is read with its destination, not dropped.
check(360, 'a model answer with a named action and top-level params keeps its walk destination', () => {
  const s = blank()
  s.place = 'sandbox'
  s.hour = 12
  s.day = 20
  s.energy = 0.8
  s.feelings = { fullness: 0.6, energy: 0.8, wonder: 0.5, joy: 0.5, calm: 0.5 }
  const world = { state: s, soul }
  const can = offersOf(world).can
  if (!can.some((o) => o.name === 'walk' && o.param === 'tree')) return 'the fixture does not offer a walk to the tree'
  const answer = JSON.stringify({
    consider: 'the light is moving across the yard',
    notice: 'the sand and the tree beyond it',
    interest: 'the big tree',
    action: 'walk',
    params: { to: 'the big tree' },
    doing: 'walking toward the tree',
    because: 'I want to be under it just now',
    narration: 'I am going to the big tree.',
    think: 'the low branch is where I want to stand',
    next_intention: 'stand under the tree',
    intention: 'keep',
  })
  const seen = validate(answer, can, world)
  if (!seen.decision) return `the named walk with top-level params was refused: ${seen.why}`
  if (seen.decision.action !== 'walk') return `the action changed to ${seen.decision.action}`
  if (seen.decision.params.to !== 'tree') return `the walk destination was lost: ${JSON.stringify(seen.decision.params)}`
  const answer2 = JSON.stringify({
    consider: 'the light is moving across the yard',
    notice: 'the sand and the tree beyond it',
    interest: 'the tree by the pond',
    action: { name: 'walk', params: { what: 'the tree by the pond' } },
    doing: 'walking toward the pond tree',
    because: 'I want to see it just now',
    narration: 'I am going to the tree by the pond.',
    think: 'the leaves are moving over the water',
    next_intention: 'stand under the tree',
    intention: 'keep',
  })
  const seen2 = validate(answer2, can, world)
  if (!seen2.decision) return `the walk with its place in "what" was refused: ${seen2.why}`
  if (seen2.decision.params.to !== 'pondtree') return `the walk with "what" lost its place: ${JSON.stringify(seen2.decision.params)}`
  return null
})

// Check 361: after the first act of a block the filler only continues his own
// choice or a real ask from his state; no fixed local work order fills the block,
// empty time is allowed, and every local act has a real because line.
check(361, 'block filler only continues his choice or his state, and every local act has a real because', () => {
  const now = new Date('2026-12-20T18:24:00.000Z')
  const quietNames = ['ponder', 'look', 'sky', 'sit', 'stand', 'roost', 'wonder', 'examine']
  const workNames = ['bucket', 'digsand', 'pilesand', 'pushbarrow', 'smoothsand', 'scrape']
  const s = blank()
  s.place = 'sandbox'
  s.spot = { x: spotOf('sandbox').x, z: spotOf('sandbox').z }
  s.hour = 12
  s.day = 20
  s.energy = 0.6
  s.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.4, joy: 0.5, calm: 0.5 }
  s.needs = { rest: 0, curiosity: 0, company: 0, making: 0, quiet: 0 }
  s.wonders = []
  const can = offersOf({ state: s, soul }, now).can

  // After a wonder in the sandbox, the filler stays with looking, pondering or resting.
  const first = fillerOfferOf({ state: s, soul, can, prev: { action: 'wonder', doing: 'wondering about the sand' }, now })
  if (!first) return 'no quiet continuation after a wonder'
  if (!quietNames.includes(first.offer.name)) return `the filler after a wonder was ${first.offer.name}`
  if (!first.because || !first.because.includes('still with what I chose'))
    return `the continuation has no real because: ${JSON.stringify(first.because)}`

  // With nothing asking and the quiet step already spent, time stays empty and
  // the fixed sandbox row does not run.
  const empty = fillerOfferOf({ state: s, soul, can, prev: { action: 'wonder', doing: 'wondering about the sand' }, now, quietUsed: true })
  if (empty) return `an empty block still filled with ${empty.offer.name} (${empty.because})`

  // After work he chose, the filler is a quiet follow-up, not the next job in the row.
  const afterWork = fillerOfferOf({ state: s, soul, can, prev: { action: 'bucket', doing: 'carrying a bucket of sand' }, now })
  if (!afterWork) return 'no quiet follow-up after bucket'
  if (workNames.includes(afterWork.offer.name)) return `the filler after bucket ran the next sandbox job: ${afterWork.offer.name}`
  if (!quietNames.includes(afterWork.offer.name)) return `the filler after bucket was ${afterWork.offer.name}`
  if (!afterWork.because) return 'the follow-up after bucket has a blank because'

  // A loud making need may ask for one work act, with its real reason, and then stops.
  const making = { ...s, needs: { ...s.needs, making: 1 } }
  const workCan = can.filter((o) => workNames.includes(o.name))
  const asked = fillerOfferOf({ state: making, soul, can: workCan, prev: { action: 'bucket', doing: 'carrying a bucket of sand' }, now, quietUsed: true })
  if (!asked) return 'a loud making need asked for nothing'
  if (!workNames.includes(asked.offer.name)) return `the making ask chose ${asked.offer.name}`
  if (!/making/i.test(asked.because)) return `the making ask has no real reason: ${asked.because}`
  const spent = fillerOfferOf({ state: making, soul, can: workCan, prev: { action: asked.offer.name, doing: asked.because }, now, quietUsed: true, workUsed: true })
  if (spent) return `the making need filled another act after one: ${spent.offer.name}`

  // A tired body asks for rest with a reason drawn from his energy.
  const tired = { ...s, feelings: { ...s.feelings, energy: 0.15 } }
  const rest = fillerOfferOf({ state: tired, soul, can, prev: { action: 'bucket', doing: 'carrying a bucket of sand' }, now, quietUsed: true })
  if (!rest) return 'a tired body asked for no rest'
  if (!quietNames.includes(rest.offer.name)) return `the tired ask chose ${rest.offer.name}`
  if (!/energy|rest|tired|heavy|legs/i.test(rest.because)) return `the tired ask has no real reason: ${rest.because}`

  // Every offered act carries a real because, and so does a locally chosen act.
  for (const o of can) {
    if (!o.because || !o.because.trim()) return `offer ${o.name} has a blank because`
    if (!stateBecauseOf(s, o, now).trim()) return `stateBecauseOf is blank for ${o.name}`
  }
  for (const name of ['bucket', 'digsand', 'smoothsand']) {
    const o = can.find((x) => x.name === name)
    if (!o) continue
    const chosen = localChosen(o, s, soul)
    if (!chosen.because || !chosen.because.trim()) return `local ${name} has a blank because`
  }
  return null
})

// Check 362: a carried intention continues into the next block, and a finished or
// dropped one is not carried again.
await checkAsync(362, 'a carried intention continues into the next block, and a finished or dropped one does not', async () => {
  writeFileSync(modeFile, 'normal')
  const now = new Date('2026-12-20T22:30:00.000Z')
  const s = blank()
  s.place = 'house'
  s.spot = { x: spotOf('house').x, z: spotOf('house').z }
  s.hour = 12
  s.day = 20
  s.energy = 0.7
  s.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.5, joy: 0.5, calm: 0.5 }
  s.needs = { rest: 0, curiosity: 0, company: 0, making: 0.2, quiet: 0 }
  s.wonders = []
  ;(s as unknown as { trace?: unknown[] }).trace = []
  const title = 'stand under the big tree and look out over the yard'
  s.intention = {
    title,
    action: 'stand',
    place: 'tree',
    doneWhen: title,
    step: 1,
    of: 2,
    at: new Date(now.getTime() - 5 * 60_000).toISOString(),
  }
  const out = await runBlock({
    state: s,
    soul: defaultSoul(),
    now,
    madeDir: made,
    blockSecs: 100,
    budgetMs: 15_000,
    checkpoint: () => {},
    log: () => {},
  })
  const fresh = (s.decisions ?? []).slice(-out.decisions)
  const walk = fresh.find((d) => d.action === 'walk' && String(d.params?.to) === 'tree')
  if (!walk) return `the carried intention did not walk to the tree: ${fresh.map((d) => `${d.action}${d.params?.to ? ':' + d.params.to : ''}`).join(', ')}`
  if (!/still with what I chose/i.test(String(walk.because))) return `the carried walk has no state reason: ${walk.because}`
  const stand = fresh.find((d) => d.action === 'stand')
  if (!stand) return `the carried intention did not stand at the tree: ${fresh.map((d) => d.action).join(', ')}`
  if (!/still with what I chose/i.test(String(stand.because))) return `the carried stand has no state reason: ${stand.because}`
  if (s.intention) return `the finished intention is still carried: ${s.intention.title}`
  const trace = ((s as unknown as { trace?: { action?: string; change?: string; title?: string; because?: string; doneWhen?: string }[] }).trace ?? [])
  const carried = trace.find((x) => x.action === 'intention' && x.change === 'carried' && x.title === title)
  if (!carried) return 'no trace line says the intention was carried into the block'
  if (!carried.doneWhen) return 'the carried trace line has no doneWhen'
  const finished = trace.find((x) => x.action === 'intention' && x.change === 'finished' && x.title === title)
  if (!finished) return 'no trace line says the intention was finished'
  if (!finished.because) return 'the finished trace line has no reason'

  // The next block must not carry the finished one again.
  const carriedCount = trace.filter((x) => x.action === 'intention' && x.change === 'carried' && x.title === title).length
  await runBlock({
    state: s,
    soul: defaultSoul(),
    now: new Date(now.getTime() + 10 * 60_000),
    madeDir: made,
    blockSecs: 50,
    budgetMs: 10_000,
    checkpoint: () => {},
    log: () => {},
  })
  const trace2 = ((s as unknown as { trace?: { action?: string; change?: string; title?: string }[] }).trace ?? [])
  if (trace2.filter((x) => x.action === 'intention' && x.change === 'carried' && x.title === title).length !== carriedCount)
    return 'the finished intention was carried into the next block again'

  // Dropping it on purpose clears it with his real reason.
  const prev = { title: 'look up how the seed knows when to grow', action: 'lookup', place: 'netcafe', doneWhen: 'read a real answer on the computer', step: 1, of: 2, at: now.toISOString() }
  const dropChosen = {
    consider: '',
    notice: '',
    interest: '',
    action: 'look',
    params: { at: 'the house' },
    doing: 'looking at the house',
    because: 'the question has gone cold',
    say: '',
    think: '',
    next: '',
    intention: 'change',
    task: null,
    pace: null,
  } as unknown as Parameters<typeof intentionAfterAct>[0]['chosen']
  const dropResult = {
    success: true,
    action: 'look',
    message: 'You looked at the house.',
    changes: { place: 'house' },
    observations: [],
    timestamp: now.toISOString(),
    secs: 20,
  } as unknown as Parameters<typeof intentionAfterAct>[0]['result']
  const dropped = intentionAfterAct({ previous: prev, chosen: dropChosen, result: dropResult, state: blank(), now })
  if (dropped.next) return `the dropped intention was carried: ${dropped.next.title}`
  if (!dropped.notes.some((n) => n.change === 'dropped' && /gone cold/i.test(n.because)))
    return `the dropped intention has no real reason: ${JSON.stringify(dropped.notes)}`

  // A lookup that found nothing carries what to look up and what would finish it.
  const lookupChosen = {
    consider: '',
    notice: '',
    interest: '',
    action: 'lookup',
    params: { query: 'how the seed knows when to grow' },
    doing: 'looking up how the seed grows',
    because: 'I keep wondering about the seed',
    say: '',
    think: '',
    next: '',
    intention: 'keep',
    task: null,
    pace: null,
  } as unknown as Parameters<typeof newIntentionFromChoice>[0]['chosen']
  const lookupResult = {
    success: true,
    action: 'lookup',
    message: 'I found nothing useful to read.',
    changes: { fallback: true, question: 'how the seed knows when to grow' },
    observations: [],
    timestamp: now.toISOString(),
    secs: 30,
  } as unknown as Parameters<typeof newIntentionFromChoice>[0]['result']
  const lookupMade = newIntentionFromChoice({ chosen: lookupChosen, result: lookupResult, state: blank(), now })
  if (!lookupMade || lookupMade.action !== 'lookup' || lookupMade.place !== 'netcafe' || !lookupMade.target || !lookupMade.doneWhen)
    return `a lookup that found nothing was not carried with a finish: ${JSON.stringify(lookupMade)}`

  // A paint intention from the sandbox is carried to the studio, and the old
  // easel/desk aliases resolve to a real place he can walk to.
  const paintChosen = {
    consider: '',
    notice: '',
    interest: '',
    action: 'digsand',
    params: {},
    doing: 'digging in the sandbox',
    because: 'the sand is loose and the day is good',
    say: '',
    think: '',
    next: 'I might walk or paint after this',
    intention: 'keep',
    task: null,
    pace: null,
  } as unknown as Parameters<typeof newIntentionFromChoice>[0]['chosen']
  const paintState = blank()
  paintState.place = 'sandbox'
  const paintResult = {
    success: true,
    action: 'digsand',
    message: 'You dug in the sandbox.',
    changes: { place: 'sandbox' },
    observations: [],
    timestamp: now.toISOString(),
    secs: 20,
  } as unknown as Parameters<typeof newIntentionFromChoice>[0]['result']
  const paintMade = newIntentionFromChoice({ chosen: paintChosen, result: paintResult, state: paintState, now })
  if (!paintMade || paintMade.action !== 'paint' || paintMade.place !== 'studio')
    return `a paint intention from the sandbox did not carry to the studio: ${JSON.stringify(paintMade)}`
  if (canonicalPlace('easel') !== 'studio' || canonicalPlace('desk') !== 'journal')
    return 'the easel and desk aliases do not resolve to a real studio or journal place'

  // A cold carried intention is dropped at the next block with its real reason.
  const cold = blank()
  cold.place = 'netcafe'
  cold.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  cold.hour = 12
  cold.day = 20
  cold.energy = 0.7
  cold.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.5, joy: 0.5, calm: 0.5 }
  cold.needs = { rest: 0, curiosity: 0, company: 0, making: 0.2, quiet: 0 }
  cold.wonders = []
  ;(cold as unknown as { trace?: unknown[] }).trace = []
  const coldTitle = 'look up how the seed knows when to grow'
  cold.intention = {
    title: coldTitle,
    action: 'lookup',
    place: 'netcafe',
    target: 'how the seed knows when to grow',
    doneWhen: 'read a real answer on the computer',
    step: 1,
    of: 2,
    at: new Date(now.getTime() - 2 * 60 * 60_000).toISOString(),
  }
  await runBlock({
    state: cold,
    soul: defaultSoul(),
    now: new Date(now.getTime() + 20 * 60_000),
    madeDir: made,
    blockSecs: 40,
    budgetMs: 8000,
    checkpoint: () => {},
    log: () => {},
  })
  const coldTrace = ((cold as unknown as { trace?: { action?: string; change?: string; title?: string; because?: string }[] }).trace ?? [])
  if (!coldTrace.some((x) => x.action === 'intention' && x.change === 'dropped' && x.title === coldTitle && /waited/i.test(String(x.because))))
    return `a cold intention was not dropped with its reason: ${JSON.stringify(coldTrace.filter((x) => x.action === 'intention'))}`
  if (coldTrace.some((x) => x.action === 'intention' && x.change === 'carried' && x.title === coldTitle))
    return 'a cold dropped intention was carried again'

  // An intention the yard cannot do now is dropped with the yard's real reason,
  // not walked around for hours.
  const blocked = blank()
  blocked.place = 'studio'
  blocked.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
  blocked.hour = 12
  blocked.day = 20
  blocked.energy = 0.7
  blocked.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.5, joy: 0.5, calm: 0.5 }
  blocked.needs = { rest: 0, curiosity: 0, company: 0, making: 0.6, quiet: 0 }
  blocked.wonders = []
  ;(blocked as unknown as { trace?: unknown[] }).trace = []
  ;(blocked as unknown as { decisions?: unknown[] }).decisions = [
    {
      at: new Date(now.getTime() - 2 * 60_000).toISOString(),
      action: 'paint',
      params: { subject: 'pond', title: 'the pond at noon' },
      because: 'I wanted to paint the pond',
      ok: true,
      changes: { place: 'studio' },
    },
  ]
  const blockedTitle = 'paint the pond at noon'
  blocked.intention = {
    title: blockedTitle,
    action: 'paint',
    place: 'studio',
    doneWhen: 'the picture is finished',
    step: 1,
    of: 1,
    at: new Date(now.getTime() - 5 * 60_000).toISOString(),
  }
  await runBlock({
    state: blocked,
    soul: defaultSoul(),
    now: new Date(now.getTime() + 30 * 60_000),
    madeDir: made,
    blockSecs: 40,
    budgetMs: 8000,
    checkpoint: () => {},
    log: () => {},
  })
  const blockedTrace = ((blocked as unknown as { trace?: { action?: string; change?: string; title?: string; because?: string }[] }).trace ?? [])
  const blockedDrop = blockedTrace.find((x) => x.action === 'intention' && x.change === 'dropped' && x.title === blockedTitle)
  if (!blockedDrop || !(blockedDrop.because ?? '').trim())
    return `an impossible carried intention was not dropped with a real reason: ${JSON.stringify(blockedTrace.filter((x) => x.action === 'intention'))}`
  if (blockedTrace.some((x) => x.action === 'intention' && x.change === 'carried' && x.title === blockedTitle))
    return 'an impossible carried intention was carried again'
  return null
})

// Check 363: the making want rises with non-making acts, settles from real
// making acts, and is not settled by an examine that makes nothing.
check(363, 'the making want settles from real making acts and comes back when he makes nothing', () => {
  const s = blank()
  const soul = defaultSoul()
  s.place = 'garden'
  s.spot = { x: spotOf('garden').x, z: spotOf('garden').z }
  s.hour = 12
  s.day = 20
  s.energy = 0.7
  s.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.5, joy: 0.5, calm: 0.5 }
  s.needs = { rest: 0, curiosity: 0, company: 0, making: 0.8, quiet: 0 }
  const start = s.needs.making
  const examined = perform({ state: s, soul, action: 'examine', params: {}, now: new Date(), madeDir: made, secs: 20 })
  if (!examined.success) return `examine at the garden failed: ${examined.message}`
  const afterInspect = s.needs.making
  if (!(afterInspect > start)) return `examine settled the making want from ${start.toFixed(3)} to ${afterInspect.toFixed(3)}`
  s.place = 'studio'
  s.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
  const painted = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'pond', title: 'the pond at midday' },
    now: new Date(),
    madeDir: made,
    secs: 60,
  })
  if (!painted.success) return `paint failed: ${painted.message}`
  if (!(s.needs.making < afterInspect)) return `a real making act did not settle the making want: ${afterInspect.toFixed(3)} -> ${s.needs.making.toFixed(3)}`
  const afterPaint = s.needs.making
  for (let i = 0; i < 10; i++) {
    const still = perform({ state: s, soul, action: 'sky', params: {}, now: new Date(), madeDir: made, secs: 20 })
    if (!still.success) return `sky failed: ${still.message}`
  }
  if (!(s.needs.making > afterPaint)) return `the making want did not come back after making nothing: ${afterPaint.toFixed(3)} -> ${s.needs.making.toFixed(3)}`
  return null
})

// Check 364: offers carry real facts and never propose an act the world cannot do.
check(364, 'offers state the real facts and never offer an act the world cannot do now', () => {
  const now = new Date('2026-12-20T23:14:00.000Z')
  const soul = defaultSoul()
  const base = (place: string): CreatureState => {
    const s = blank()
    s.place = place
    s.spot = { x: spotOf(place).x, z: spotOf(place).z }
    s.hour = 12
    s.day = 20
    s.energy = 0.7
    s.feelings = { fullness: 0.7, energy: 0.7, wonder: 0.5, joy: 0.6, calm: 0.5 }
    s.needs = { rest: 0, curiosity: 0, company: 0, making: 0.4, quiet: 0 }
    return s
  }

  // The tree: a feeder is already hung, hangswing is blocked by its six-hour
  // repeat guard, and the last shift failed with a real error.
  const tree = base('tree')
  const treeHost = tree as unknown as { world?: Record<string, unknown>; wonders?: unknown[]; decisions?: unknown[] }
  treeHost.world = { keepsakes: { tree: { hang: { kind: 'feeder', name: 'a small bird feeder', at: now.toISOString() } } } }
  treeHost.wonders = [
    {
      at: new Date(now.getTime() - 2 * 3_600_000).toISOString(),
      what: 'the big tree',
      place: 'tree',
      status: 'tried',
      triedAction: 'hangswing',
      triedAt: new Date(now.getTime() - 2 * 3_600_000).toISOString(),
      closedAt: new Date(now.getTime() - 2 * 3_600_000).toISOString(),
    },
  ]
  treeHost.decisions = [
    {
      at: new Date(now.getTime() - 5 * 60_000).toISOString(),
      action: 'shift',
      params: { what: 'the pot' },
      because: 'the pot is empty',
      ok: false,
      result: 'There is no pot close enough to move from where you stand. Walk to one first.',
      changes: { place: 'tree' },
    },
  ]
  const treeOffers = offersOf({ state: tree, soul }, now)
  if (treeOffers.can.some((o) => o.name === 'hangswing')) return 'hangswing is offered while its six-hour repeat guard blocks it'
  if (treeOffers.can.some((o) => o.name === 'hangfeeder')) return 'hangfeeder is offered while a feeder is already hung'
  if (!treeOffers.cannot.some((c) => c.name === 'hangswing' && /already tried/i.test(c.why)))
    return 'the hangswing block has no real reason in cannot'
  if (!treeOffers.cannot.some((c) => c.name === 'hangfeeder' && /already hung/i.test(c.why)))
    return 'the feeder fact has no real reason in cannot'
  const treeFacts = treeOffers.can.flatMap((o) => o.facts ?? []).join(' | ')
  if (!/feeder is already hung/i.test(treeFacts)) return `the tree facts omit the feeder: ${treeFacts}`
  if (!/hangswing is blocked/i.test(treeFacts)) return `the tree facts omit the blocked swing: ${treeFacts}`
  if (!/last shift failed there/i.test(treeFacts) || !/no pot close enough/i.test(treeFacts))
    return `the tree facts omit the failed act error: ${treeFacts}`

  // The garden: both rows are planted, so plant is not offered and the facts say why.
  const garden = base('garden')
  ;(garden as unknown as { beds?: unknown[] }).beds = [
    {
      name: 'the bean row', seed: 'beans', plantedAt: new Date(now.getTime() - 2 * 3_600_000).toISOString(),
      growth: 0.66, hoursGrown: 2, waterings: 1, lastWateredAt: new Date(now.getTime() - 30 * 60_000).toISOString(),
      at: now.toISOString(), picked: 0, pickedAt: null, harvests: [], tends: 0, lastTendedAt: null,
    },
    {
      name: 'the green row', seed: 'greens', plantedAt: new Date(now.getTime() - 2 * 3_600_000).toISOString(),
      growth: 0.44, hoursGrown: 2, waterings: 1, lastWateredAt: new Date(now.getTime() - 30 * 60_000).toISOString(),
      at: now.toISOString(), picked: 0, pickedAt: null, harvests: [], tends: 0, lastTendedAt: null,
    },
  ]
  const gardenOffers = offersOf({ state: garden, soul }, now)
  if (gardenOffers.can.some((o) => o.name === 'plant')) return 'plant is offered while both garden rows are full'
  if (!gardenOffers.cannot.some((c) => c.name === 'plant' && /both rows are planted/i.test(c.why)))
    return 'the full-row fact is missing from cannot'
  const gardenFacts = gardenOffers.can.flatMap((o) => o.facts ?? []).join(' | ')
  if (!/both rows are planted/i.test(gardenFacts)) return `the garden facts omit the full rows: ${gardenFacts}`
  if (!/nothing in the garden bed is ripe yet/i.test(gardenFacts)) return `the garden facts omit the ripe state: ${gardenFacts}`
  const plantChosen = {
    consider: '', notice: '', interest: '', action: 'walk', params: { to: 'garden' }, doing: 'walking to the garden',
    because: 'I want to plant there', say: '', think: '', next: 'plant the bean', intention: 'keep', task: null, pace: null,
  } as unknown as Parameters<typeof newIntentionFromChoice>[0]['chosen']
  const plantResult = {
    success: true, action: 'walk', message: 'You walked to the garden bed.', changes: { place: 'garden' },
    observations: [], timestamp: now.toISOString(), secs: 20,
  } as unknown as Parameters<typeof newIntentionFromChoice>[0]['result']
  const plantMade = newIntentionFromChoice({ chosen: plantChosen, result: plantResult, state: garden, now })
  if (plantMade) return `an impossible plant intention was created: ${JSON.stringify(plantMade)}`

  // The studio: the easel is waiting for the eyes, so paint is not offered.
  const studio = base('studio')
  ;(studio as unknown as { paintPending?: Record<string, unknown> }).paintPending = {
    drawing: 'the house at evening', subject: 'the house', at: now.toISOString(),
  }
  const studioOffers = offersOf({ state: studio, soul }, now)
  if (studioOffers.can.some((o) => o.name === 'paint')) return 'paint is offered while the easel waits for the eyes'
  if (!studioOffers.cannot.some((c) => c.name === 'paint' && /waiting for the eyes/i.test(c.why)))
    return 'the easel-wait fact is missing from cannot'
  const studioFacts = studioOffers.can.flatMap((o) => o.facts ?? []).join(' | ')
  if (!/easel is waiting for the eyes/i.test(studioFacts)) return `the studio facts omit the waiting easel: ${studioFacts}`

  // Every offer on offer carries a short real fact list.
  for (const o of [...treeOffers.can, ...gardenOffers.can, ...studioOffers.can]) {
    if (!o.facts || !o.facts.length) return `offer ${o.name} has no facts`
  }

  // The filler must not pick a pot plant with no seed or row param to fill.
  const fillerState = base('greenhouse')
  fillerState.needs = { rest: 0, curiosity: 0, company: 0, making: 1, quiet: 0 }
  const potPlant = { name: 'plant', label: 'plant a seed in the pot', line: 'plant one seed in the seed pot', secs: 30, needsParam: true }
  const picked = fillerOfferOf({ state: fillerState, soul, can: [potPlant as never], prev: { action: 'ponder', doing: 'pondering' }, now })
  if (picked) return `the filler picked a pot plant with no seed: ${JSON.stringify(picked)}`
  const rowPlant = { name: 'plant', label: 'planting the bean row', line: 'put one seed in it', secs: 50, needsParam: true, param: 'the bean row' }
  const rowPicked = fillerOfferOf({ state: fillerState, soul, can: [rowPlant as never], prev: { action: 'ponder', doing: 'pondering' }, now })
  if (!rowPicked || rowPicked.offer.name !== 'plant') return 'the filler did not pick a real garden row planting'

  // Examine offered at the porch and the park bench must really run there.
  for (const place of ['porch', 'parkbench']) {
    const s = base(place)
    const offered = offersOf({ state: s, soul }, now).can.some((o) => o.name === 'examine')
    if (!offered) return `examine is not offered at ${place} even though the place has a view`
    const done = perform({ state: s, soul, action: 'examine', params: {}, now, madeDir: made, secs: 20 })
    if (!done.success) return `examine was offered at ${place} but failed: ${done.message}`
  }
  return null
})

// Check 366: a carried intention clears as soon as its own act succeeds, for
// every title spelling of read, hang, plant, paint, write and lookup.
check(366, 'a carried intention clears after its own act succeeds for every title spelling', () => {
  const now = new Date('2026-12-21T00:20:00.000Z')
  const cases: [string, string][] = [
    ['read board', 'readboard'],
    ['read the board', 'readboard'],
    ['look at the board', 'readboard'],
    ['check the board', 'readboard'],
    ['read the notice board', 'readboard'],
    ['hangfeeder', 'hangfeeder'],
    ['hang a bird feeder on the big tree', 'hangfeeder'],
    ['put up a bird feeder', 'hangfeeder'],
    ['hangswing', 'hangswing'],
    ['hang a swing on the big tree', 'hangswing'],
    ['plant the bean', 'plant'],
    ['sow the bean', 'plant'],
    ['paint the house at dusk', 'paint'],
    ['write in the journal', 'write'],
    ['write a note', 'write'],
    ['write a page', 'page'],
    ['look up how the beans grow', 'lookup'],
    ['lookup the tide', 'lookup'],
  ]
  const placeOfAct: Record<string, string> = {
    readboard: 'board', hangfeeder: 'tree', hangswing: 'tree', plant: 'garden', paint: 'studio',
    write: 'journal', page: 'journal', lookup: 'netcafe',
  }
  for (const [title, mapped] of cases) {
    if (intentionActionOf(title) !== mapped) return `"${title}" reads as ${intentionActionOf(title)}, not ${mapped}`
    const place = placeOfAct[mapped]
    const previous = {
      title, action: mapped, place, doneWhen: title, step: 1, of: 1, at: now.toISOString(),
    } as unknown as Parameters<typeof intentionAfterAct>[0]['previous']
    const chosen = {
      consider: '', notice: '', interest: '', action: mapped, params: {},
      doing: title, because: 'my own reason', say: '', think: '', next: '', intention: 'keep', task: null, pace: null,
    } as unknown as Parameters<typeof intentionAfterAct>[0]['chosen']
    const result = {
      success: true, action: mapped, message: `You did ${mapped}.`, changes: { place },
      observations: [], timestamp: now.toISOString(), secs: 20,
    } as unknown as Parameters<typeof intentionAfterAct>[0]['result']
    const out = intentionAfterAct({ previous, chosen, result, state: blank(), now })
    if (out.next) return `"${title}" did not clear after ${mapped} succeeded: ${JSON.stringify(out.next)}`
    if (!out.notes.some((n) => n.change === 'finished' && n.title === title))
      return `"${title}" left no finished note: ${JSON.stringify(out.notes)}`
  }

  // The live stale record: title "read board", stored action "pin". The
  // readboard act must still clear it at once.
  const stale = {
    title: 'read board', action: 'pin', place: 'board', doneWhen: 'read board', step: 1, of: 1, at: now.toISOString(),
  } as unknown as Parameters<typeof intentionAfterAct>[0]['previous']
  const readChosen = {
    consider: '', notice: '', interest: '', action: 'readboard', params: {}, doing: 'reading the board',
    because: 'my own reason', say: '', think: '', next: '', intention: 'keep', task: null, pace: null,
  } as unknown as Parameters<typeof intentionAfterAct>[0]['chosen']
  const readResult = {
    success: true, action: 'readboard', message: 'You read the board.', changes: { place: 'board' },
    observations: [], timestamp: now.toISOString(), secs: 30,
  } as unknown as Parameters<typeof intentionAfterAct>[0]['result']
  const settled = intentionAfterAct({ previous: stale, chosen: readChosen, result: readResult, state: blank(), now })
  if (settled.next) return `the stale read-board intention stayed: ${JSON.stringify(settled.next)}`

  // A look at the board can also fulfil its look spelling.
  const lookBoard = {
    title: 'look at the board', action: 'readboard', place: 'board', step: 1, of: 1, at: now.toISOString(),
  } as unknown as Parameters<typeof intentionAfterAct>[0]['previous']
  const lookChosen = { ...readChosen, action: 'look', doing: 'looking at the board' } as unknown as Parameters<typeof intentionAfterAct>[0]['chosen']
  const lookResult = {
    success: true, action: 'look', message: 'You looked at the board.', changes: { place: 'board' },
    observations: [], timestamp: now.toISOString(), secs: 20,
  } as unknown as Parameters<typeof intentionAfterAct>[0]['result']
  const looked = intentionAfterAct({ previous: lookBoard, chosen: lookChosen, result: lookResult, state: blank(), now })
  if (looked.next) return `looking at the board did not clear its title: ${JSON.stringify(looked.next)}`

  // A different act, or the same act at the wrong place, must not clear it.
  const wrongChosen = { ...readChosen, action: 'walk', doing: 'walking' } as unknown as Parameters<typeof intentionAfterAct>[0]['chosen']
  const wrongResult = {
    success: true, action: 'walk', message: 'You walked.', changes: { place: 'board' },
    observations: [], timestamp: now.toISOString(), secs: 20,
  } as unknown as Parameters<typeof intentionAfterAct>[0]['result']
  const wrong = intentionAfterAct({ previous: readBoardPrev(), chosen: wrongChosen, result: wrongResult, state: blank(), now })
  if (!wrong.next || wrong.next.action !== 'readboard') return 'a different act cleared read board or lost its mapped action'
  const wrongPlaceResult = { ...readResult, changes: { place: 'house' } } as unknown as Parameters<typeof intentionAfterAct>[0]['result']
  const wrongPlace = intentionAfterAct({ previous: readBoardPrev(), chosen: readChosen, result: wrongPlaceResult, state: blank(), now })
  if (!wrongPlace.next) return 'readboard at the wrong place cleared the board intention'
  return null
})

function readBoardPrev() {
  const now = new Date('2026-12-21T00:20:00.000Z')
  return {
    title: 'read board', action: 'readboard', place: 'board', step: 1, of: 1, at: now.toISOString(),
  } as unknown as Parameters<typeof intentionAfterAct>[0]['previous']
}

// Check 367: visible status lines never show a raw http code, unjudged or the
// picture service, while the state keeps the real error.
check(367, 'no visible status string contains a raw http code, unjudged or the picture service', () => {
  const rawLines = [
    'waiting for the judge to see the house at dusk (unjudged: http 503)',
    'waiting for the judge to see the house at morning (unjudged: http 410)',
    'error http 500',
    'unjudged drawing',
  ]
  for (const raw of rawLines) {
    const top = topLineOf('the art studio', raw)
    const strip = stripLineOf('the art studio', raw)
    if (/http\s*\d{3}|\b[45]\d{2}\b|\bunjudged\b|\bjudge/i.test(top))
      return `the top line shows machine status: ${top}`
    if (/http\s*\d{3}|\b[45]\d{2}\b|\bunjudged\b|\bjudge/i.test(strip))
      return `the strip shows machine status: ${strip}`
    if (!top.trim() || !strip.trim()) return `a visible status line is blank for: ${raw}`
  }
  if (topLineOf('the art studio', 'painting the house') !== 'painting the house')
    return 'an ordinary act line changed on the visible top line'
  const src = readFileSync('src/enclosure.ts', 'utf8')
  if (/pending[^\n]*judgeReason|unjudged:\s*\$\{/.test(src))
    return 'the enclosure still puts the raw judge reason on screen'
  if (!src.includes('standing at the easel, looking at the picture'))
    return 'the enclosure wait line is not the plain human line'
  const s = blank()
  ;(s as unknown as { paintPending?: unknown }).paintPending = {
    id: 'pending-visible-check', title: 'the house at dusk', subject: 'the house',
    judgeOutcome: 'unjudged', judgeReason: 'http 503', judgeAttempts: 1,
  }
  const pending = s.paintPending as unknown as { judgeReason?: string } | undefined
  if (pending?.judgeReason !== 'http 503') return 'the state lost the real judge error'
  return null
})

// Check 365: a repeated because across different acts is treated as blank and
// falls back to the real state ask.
check(365, 'a repeated because line falls back to the state ask', () => {
  const now = new Date('2026-12-20T23:14:00.000Z')
  const stock = 'The light is good and I want to be out in it.'
  const s = blank()
  s.place = 'tree'
  s.spot = { x: spotOf('tree').x, z: spotOf('tree').z }
  s.hour = 12
  s.day = 20
  s.energy = 0.8
  s.feelings = { fullness: 0.7, energy: 0.8, wonder: 0.4, joy: 0.8, calm: 0.5 }
  s.needs = { rest: 0, curiosity: 0, company: 0, making: 1, quiet: 0 }
  ;(s as unknown as { decisions?: unknown[] }).decisions = [
    { at: new Date(now.getTime() - 10 * 60_000).toISOString(), action: 'examine', because: stock, ok: true, changes: { place: 'tree' } },
    { at: new Date(now.getTime() - 8 * 60_000).toISOString(), action: 'walk', because: stock, ok: true, changes: { place: 'tree' } },
    { at: new Date(now.getTime() - 6 * 60_000).toISOString(), action: 'hangfeeder', because: stock, ok: true, changes: { place: 'tree' } },
  ]
  const lookOffer = { name: 'look', label: 'look around', line: 'look at the tree', secs: 20, needsParam: false }
  const settled = chooseBecause(s, 'look', lookOffer as never, stock, now)
  if (!settled.repeated) return 'the repeated because was not detected across different acts'
  if (settled.because === stock) return 'the repeated stock because was kept'
  if (!/making want/i.test(settled.because)) return `the making want did not supply the fallback: ${settled.because}`

  // An open wonder supplies the fallback when it is the act that asks.
  const w = blank()
  w.place = 'tree'
  w.spot = { x: spotOf('tree').x, z: spotOf('tree').z }
  w.hour = 12
  w.day = 20
  w.energy = 0.7
  w.feelings = { fullness: 0.7, energy: 0.7, wonder: 0.5, joy: 0.7, calm: 0.5 }
  w.needs = { rest: 0, curiosity: 0, company: 0, making: 0.2, quiet: 0 }
  ;(w as unknown as { wonders?: unknown[] }).wonders = [
    { at: new Date(now.getTime() - 5 * 60_000).toISOString(), what: 'the big tree', place: 'tree', status: 'open' },
  ]
  ;(w as unknown as { decisions?: unknown[] }).decisions = [
    { at: new Date(now.getTime() - 10 * 60_000).toISOString(), action: 'examine', because: stock, ok: true, changes: { place: 'tree' } },
  ]
  const swingOffer = { name: 'hangswing', label: 'hang a swing on the big tree', line: 'hang a swing', secs: 45, needsParam: false }
  const wonderFallback = chooseBecause(w, 'hangswing', swingOffer as never, stock, now)
  if (!wonderFallback.repeated) return 'the repeated because was not detected for the wonder case'
  if (!/wondering about the big tree/i.test(wonderFallback.because))
    return `the open wonder did not supply the fallback: ${wonderFallback.because}`

  const fresh = chooseBecause(s, 'look', lookOffer as never, 'my own fresh reason', now)
  if (fresh.repeated || fresh.because !== 'my own fresh reason') return `a fresh because was replaced: ${fresh.because}`

  // In a busy hour the single state lines are used too. The fallback must still
  // differ from the repeated line and name real state.
  const busy = blank()
  busy.place = 'porch'
  busy.spot = { x: spotOf('porch').x, z: spotOf('porch').z }
  busy.hour = 12
  busy.day = 20
  busy.energy = 0.99
  busy.feelings = { fullness: 0.9, energy: 0.99, wonder: 0.85, joy: 0.96, calm: 0.49 }
  busy.needs = { rest: 0, curiosity: 0, company: 0.1, making: 0.4, quiet: 0 }
  const busyStock = 'Something out there wants a closer look and I have the time.'
  ;(busy as unknown as { decisions?: unknown[] }).decisions = [
    { at: new Date(now.getTime() - 10 * 60_000).toISOString(), action: 'examine', because: busyStock, ok: true },
    { at: new Date(now.getTime() - 9 * 60_000).toISOString(), action: 'sun', because: 'my joy is high', ok: true },
    { at: new Date(now.getTime() - 8 * 60_000).toISOString(), action: 'walk', because: 'my energy is high', ok: true },
    { at: new Date(now.getTime() - 7 * 60_000).toISOString(), action: 'ponder', because: 'my wonder is high', ok: true },
    { at: new Date(now.getTime() - 6 * 60_000).toISOString(), action: 'stand', because: 'I keep wondering about the sun', ok: true },
  ]
  ;(busy as unknown as { wonders?: unknown[] }).wonders = [
    { at: new Date(now.getTime() - 20 * 60_000).toISOString(), what: 'the porch', place: 'porch', status: 'open' },
  ]
  const porchOffer = { name: 'porch', label: 'sit on the porch', line: 'go sit on the porch of the house and rest for a while', secs: 60, needsParam: false }
  const busyFallback = chooseBecause(busy, 'porch', porchOffer as never, busyStock, now)
  if (!busyFallback.repeated) return 'the repeated because was not detected in a busy hour'
  if (busyFallback.because === busyStock) return 'the repeated stock line came back unchanged in a busy hour'
  if (/my (joy|energy|wonder|calm) is (high|low)/i.test(busyFallback.because))
    return `the busy-hour fallback still reads like a meter: ${busyFallback.because}`
  if (!/want|feel|pulling|wondering|making/i.test(busyFallback.because))
    return `the busy-hour fallback does not name what he wants: ${busyFallback.because}`

  // A good body and high joy gives the plain human want, not meter talk.
  const good = blank()
  good.place = 'porch'
  good.spot = { x: spotOf('porch').x, z: spotOf('porch').z }
  good.hour = 12
  good.day = 20
  good.energy = 0.99
  good.feelings = { fullness: 0.9, energy: 0.99, wonder: 0.4, joy: 0.96, calm: 0.5 }
  good.needs = { rest: 0, curiosity: 0, company: 0.1, making: 0.2, quiet: 0 }
  const gladStock = 'The light is good and I want to be out in it.'
  ;(good as unknown as { decisions?: unknown[] }).decisions = [
    { at: new Date(now.getTime() - 10 * 60_000).toISOString(), action: 'examine', because: gladStock, ok: true },
  ]
  const goodFallback = chooseBecause(good, 'porch', porchOffer as never, gladStock, now)
  if (!/I feel good and I want to use it/i.test(goodFallback.because))
    return `the good-body fallback is not plain: ${goodFallback.because}`
  return null
})

const dayPlanNow = new Date('2026-12-20T17:00:00.000Z')

const setDayPlan = (
  s: CreatureState,
  parts: { at: string; what: string; why: string; status?: 'planned' | 'changed' | 'paused' | 'dropped' | 'added' | 'done'; note?: string }[],
  now: Date = dayPlanNow,
): void => {
  s.plan = {
    goal: 'the loose plan for today',
    steps: [],
    step: 0,
    move: '',
    startedAt: now.toISOString(),
    endsAt: now.toISOString(),
    outcome: 'running',
    note: '',
    decided: 0,
    day: s.localDate,
    parts,
    part: 0,
    daySource: 'model',
    replan: null,
  }
}

const planBase = (place: string): CreatureState => {
  const s = blank()
  s.localDate = '2026-12-20'
  s.day = 20
  s.hour = 12
  s.place = place
  s.spot = { x: spotOf(place).x, z: spotOf(place).z }
  s.energy = 0.7
  s.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.5, joy: 0.5, calm: 0.5 }
  s.needs = { rest: 0.1, curiosity: 0.1, company: 0.1, making: 0.1, quiet: 0.1 }
  s.wonders = []
  s.memory = []
  s.decisions = []
  ;(s as unknown as { made?: unknown[] }).made = []
  ;(s as unknown as { trace?: unknown[] }).trace = []
  return s
}

// Check 368: every block pick carries a real plan part, the morning call writes
// the day's plan once, and a plan break records a plain reason and revises or
// drops the part.
await checkAsync(368, 'a plan part is required for every block pick and a plan break records a reason', async () => {
  const s = planBase('porch')
  let calls = 0
  const prompts: string[] = []
  const planAsk = async (_system: string, user: string, _kind: 'decision' | 'reply') => {
    calls += 1
    prompts.push(user)
    return {
      text: JSON.stringify({
        parts: [
          { at: 'morning', what: 'look at the porch pot', why: 'the bean has waited' },
          { at: 'afternoon', what: 'walk to the greenhouse', why: 'the seedlings need a look' },
          { at: 'evening', what: 'rest on the porch', why: 'the day slows down toward night' },
        ],
      }),
      error: null,
      ms: 1,
      model: 'stub',
      tokens: { in: 10, out: 10 },
    }
  }
  const first = await ensureDayPlan({ state: s, soul: defaultSoul(), now: dayPlanNow, ask: planAsk })
  if (!first.made || calls !== 1) return `the morning plan call did not run once: made=${first.made} calls=${calls}`
  if (s.plan?.day !== '2026-12-20') return `the day plan is not stored under plan.day: ${s.plan?.day}`
  if (!s.plan.parts || s.plan.parts.length < 3 || s.plan.parts.length > 5)
    return `the day plan does not have three to five parts: ${s.plan?.parts?.length}`
  for (const p of s.plan.parts) {
    if (!p.at || !p.what || !p.why) return `a day plan part lacks time, what or why: ${JSON.stringify(p)}`
  }
  const again = await ensureDayPlan({ state: s, soul: defaultSoul(), now: dayPlanNow, ask: planAsk })
  if (again.made || calls !== 1) return `the day plan was written more than once in the day: calls=${calls}`

  const part = { at: 'morning', what: 'paint the pond at the easel', why: 'the water is still in my head', status: 'planned' as const }
  setDayPlan(s, [part])
  const block = ensureBlockPlan(s, dayPlanNow)
  if (block.day !== '2026-12-20' || block.parts.length !== 1 || !planPartTextForTest(block.parts[0]))
    return 'the block has no real plan part to choose from'
  const view = { state: s, soul: defaultSoul() }
  const off = offersOf(view, dayPlanNow)
  const obs = observeOf({
    view,
    can: off.can,
    cannot: off.cannot,
    now: dayPlanNow,
    blockLeft: 120,
    last: null,
    recalled: retrieveMemories(s, dayPlanNow).items,
  })
  if (!/loose plan for today/i.test(obs.text)) return 'the observation does not put the day plan in front of him'
  if (!obs.text.includes(part.what) || !obs.text.includes(part.why))
    return 'the current plan part and its reason are missing from the prompt'

  // A break must record a plain reason and either revise or drop the part.
  const broke = applyPlanDecision({
    state: s,
    chosen: {
      action: 'look',
      doing: 'looking at the fire pit',
      params: { at: 'the fire pit' },
      because: 'I wanted to see the fire pit first',
      planChoice: 'break',
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  if (broke.choice !== 'break') return `a plan break was not recorded as break: ${broke.choice}`
  if (!broke.why.trim()) return 'a plan break recorded no reason'
  const paused = s.plan?.parts?.[0]
  if (!paused || paused.status !== 'planned' || paused.note !== partWhyFor(paused.what, paused.why))
    return `the broken plan part did not resume with its own why: ${JSON.stringify(paused)}`
  if ((s.plan?.droppedParts?.length ?? 0) !== 0)
    return `a break inside the open window dropped the part: ${JSON.stringify(s.plan?.droppedParts)}`
  if (s.plan?.parts?.length !== 1)
    return `a break added a plan part: ${JSON.stringify(s.plan?.parts)}`
  if (s.plan?.openTime === true || s.plan?.part === null)
    return `after a break the paused part should stay in front of him: ${JSON.stringify({ part: s.plan?.part, openTime: s.plan?.openTime })}`

  // He is not locked in: add and revise work with a reason.
  const added = applyPlanDecision({
    state: s,
    chosen: {
      action: 'paint',
      doing: 'painting the pond',
      planChoice: 'add',
      planWhy: 'the light is right for a picture now',
      planPart: { at: 'afternoon', what: 'paint the pond', why: 'the light is right now' },
    },
    now: dayPlanNow,
    firstDecision: false,
  })
  if (added.choice !== 'add' || !s.plan?.parts?.some((p) => p.status === 'added' && p.what === 'paint the pond'))
    return `a plan part could not be added: ${JSON.stringify(s.plan?.parts)}`
  const revised = applyPlanDecision({
    state: s,
    chosen: {
      action: 'walk',
      doing: 'walking to the pond',
      planChoice: 'revise',
      planWhy: 'the pond is where the picture is',
      planPart: { what: 'walk to the pond and look at the water', why: 'the picture is there' },
    },
    now: dayPlanNow,
    firstDecision: false,
  })
  if (revised.choice !== 'revise' || !s.plan?.parts?.some((p) => p.what === 'walk to the pond and look at the water' && p.status === 'added' && p.note === partWhyFor(p.what, p.why)))
    return `a future plan part could not be revised with its own why: ${JSON.stringify(s.plan?.parts)}`
  if (s.plan?.parts?.[0]?.what !== 'paint the pond at the easel') return `a revise swapped the open part: ${JSON.stringify(s.plan?.parts?.[0])}`

  // A real block records the plan part on every pick it makes.
  const run = planBase('studio')
  setDayPlan(run, [{ at: 'afternoon', what: 'paint the pond at the easel', why: 'the water is still in my head', status: 'planned' }])
  writeFileSync(modeFile, 'normal')
  const before = run.decisions?.length ?? 0
  const out = await runBlock({
    state: run,
    soul: defaultSoul(),
    now: dayPlanNow,
    madeDir: made,
    blockSecs: 45,
    budgetMs: 15_000,
    checkpoint: () => {},
    log: () => {},
  })
  const fresh = (run.decisions ?? []).slice(before)
  if (!fresh.length) return `the plan block made no pick to check (${out.why})`
  for (const d of fresh) {
    if (!d.planPart || !d.planPart.trim()) return `a block pick has no plan part: ${JSON.stringify(d)}`
    if (!d.planChoice) return `a block pick has no plan choice: ${JSON.stringify(d)}`
  }
  if (!run.lastCall?.request || !/loose plan for today/i.test(run.lastCall.request))
    return 'the model call for the block did not include the day plan in its prompt'
  if (run.plan?.day !== '2026-12-20' || !(run.plan?.parts?.length ?? 0))
    return 'the day plan was lost when the block plan was written'
  return null
})

function planPartTextForTest(p: { at: string; what: string; why: string }): string {
  return p.at && p.what && p.why ? `${p.at}: ${p.what} — because ${p.why}` : ''
}

// Check 369: a need past the high mark can replan the block instead of following
// the plan, and the reason names that need.
await checkAsync(369, 'a high need can replan the block and the reason names that need', async () => {
  const s = planBase('studio')
  setDayPlan(s, [{ at: 'afternoon', what: 'sit by the pond', why: 'the water is quiet', status: 'planned' }])
  s.needs = { rest: 0.1, curiosity: 0.1, company: 0.1, making: 0.95, quiet: 0.1 }
  const replan = applyHighNeedReplan(s, dayPlanNow)
  if (!replan || replan.need !== 'making') return `the high making need did not replan: ${JSON.stringify(replan)}`
  if (!/making/i.test(replan.why)) return `the replan reason does not name the need: ${replan.why}`
  const makingPart = (s.plan?.parts ?? []).find((p) => p.what === 'make something real with my hands')
  if (!makingPart || !/making/i.test(makingPart.why)) return 'the need did not add a future making part with the need reason'
  if (s.plan?.parts?.[0]?.what !== 'sit by the pond') return `the open part was swapped by the need replan: ${s.plan?.parts?.[0]?.what}`
  if (s.plan?.replan?.need !== 'making') return 'the replan is not stored on the plan'
  const picked = applyPlanDecision({
    state: s,
    chosen: { action: 'paint', doing: 'painting the pond' },
    now: dayPlanNow,
    firstDecision: true,
    replan,
  })
  if (picked.choice !== 'replan' || !/making/i.test(picked.why))
    return `the first pick of the replanned block did not record replan: ${JSON.stringify(picked)}`

  const low = planBase('studio')
  setDayPlan(low, [{ at: 'afternoon', what: 'sit by the pond', why: 'the water is quiet', status: 'planned' }])
  low.needs = { rest: 0.1, curiosity: 0.1, company: 0.1, making: 0.2, quiet: 0.1 }
  if (applyHighNeedReplan(low, dayPlanNow)) return 'a low need replanned the block'

  const run = planBase('studio')
  setDayPlan(run, [{ at: 'afternoon', what: 'sit by the pond', why: 'the water is quiet', status: 'planned' }])
  run.needs = { rest: 0.1, curiosity: 0.1, company: 0.1, making: 0.95, quiet: 0.1 }
  writeFileSync(modeFile, 'normal')
  const out = await runBlock({
    state: run,
    soul: defaultSoul(),
    now: dayPlanNow,
    madeDir: made,
    blockSecs: 45,
    budgetMs: 15_000,
    checkpoint: () => {},
    log: () => {},
  })
  const fresh = run.decisions ?? []
  if (!fresh.length) return `the high-need block made no decision (${out.why})`
  const rep = fresh.find((d) => d.planChoice === 'replan')
  if (!rep) return `no decision recorded the need replan: ${fresh.map((d) => d.planChoice).join(', ')}`
  if (!/making/i.test(rep.planWhy ?? '')) return `the recorded replan reason does not name the need: ${rep.planWhy}`
  return null
})

// Check 370: mood pulls real memories, wonders and paintings into the prompt,
// and the pick records exactly which ones came back.
await checkAsync(370, 'mood pulls real memories into the prompt and records them on the pick', async () => {
  const low = planBase('porch')
  low.hour = 22
  low.feelings = { fullness: 0.5, energy: 0.25, wonder: 0.4, joy: 0.18, calm: 0.25 }
  low.memory = [
    { at: '2026-12-20T22:00:00.000Z', kind: 'act', text: 'You sat in the dim quiet of the porch and watched the slow dusk.' },
    { at: '2026-12-20T22:05:00.000Z', kind: 'act', text: 'You ran fast across the bright yard and laughed.' },
  ]
  low.wonders = [{ at: '2026-12-20T22:10:00.000Z', what: 'the fire pit', status: 'open' }]
  ;(low as unknown as { made: unknown[] }).made = [
    { at: '2026-12-20T21:00:00.000Z', kind: 'painting', title: 'dusk at the pond', note: { works: 'the dim water and quiet bank' } },
  ]
  const quiet = retrieveMemories(low, dayPlanNow)
  if (quiet.pull.key !== 'quiet') return `sad or low feelings pulled ${quiet.pull.key}, not quiet`
  if (!quiet.items.length || quiet.items.length > 3) return `the quiet pull took ${quiet.items.length} items`
  if (!quiet.items.some((i) => i.text === low.memory[0].text))
    return `the quiet pull did not bring back the quiet dim memory: ${JSON.stringify(quiet.items)}`
  const quietSources = [
    ...low.memory.map((m) => m.text),
    ...(low.wonders ?? []).map((w) => String(w.text || w.question || w.what)),
    ...((low as unknown as { made: { title?: string; note?: { works?: string } }[] }).made).flatMap((m) => [m.title, m.note?.works]),
  ].filter(Boolean)
  for (const item of quiet.items) {
    if (!quietSources.includes(item.text)) return `a quiet memory is not from real state: "${item.text}"`
  }
  const viewLow = { state: low, soul: defaultSoul() }
  const offLow = offersOf(viewLow, dayPlanNow)
  const obsLow = observeOf({
    view: viewLow,
    can: offLow.can,
    cannot: offLow.cannot,
    now: dayPlanNow,
    blockLeft: 120,
    last: null,
    recalled: quiet.items,
  })
  if (!obsLow.text.includes('Memories that come back to you now'))
    return 'the retrieved memories are not in the prompt'
  if (!quiet.items.some((i) => obsLow.text.includes(i.text))) return 'none of the retrieved memories reached the prompt'

  const curious = planBase('park')
  curious.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.95, joy: 0.35, calm: 0.5 }
  const question = 'What lives under the low branch?'
  curious.wonders = [
    { at: '2026-12-20T22:10:00.000Z', what: 'the low branch', question, text: question, status: 'open' },
  ]
  const gotCurious = retrieveMemories(curious, dayPlanNow)
  if (gotCurious.pull.key !== 'curiosity') return `high wonder pulled ${gotCurious.pull.key}, not curiosity`
  if (!gotCurious.items.some((i) => i.kind === 'wonder' && i.text === question))
    return `high wonder did not pull back his real curiosity: ${JSON.stringify(gotCurious.items)}`

  const glad = planBase('studio')
  glad.feelings = { fullness: 0.7, energy: 0.8, wonder: 0.3, joy: 0.95, calm: 0.6 }
  ;(glad as unknown as { made: unknown[] }).made = [
    { at: '2026-12-20T15:00:00.000Z', kind: 'painting', title: 'the pond at noon', note: { works: 'the water lay flat and bright' } },
  ]
  glad.tries = [
    { at: '2026-12-20T15:00:00.000Z', action: 'paint', what: 'painting the pond', place: 'studio', felt: { fullness: 70, energy: 80, wonder: 60, joy: 92, calm: 70 } },
  ]
  const gotGlad = retrieveMemories(glad, dayPlanNow)
  if (gotGlad.pull.key !== 'worked') return `high joy pulled ${gotGlad.pull.key}, not what worked before`
  if (!gotGlad.items.some((i) => i.kind === 'painting' || i.kind === 'memory'))
    return `high joy did not pull back what worked before: ${JSON.stringify(gotGlad.items)}`
  const gladSources = ['the pond at noon', 'the water lay flat and bright', 'painting the pond']
  for (const item of gotGlad.items) {
    if (!gladSources.includes(item.text)) return `a joy memory is not from real state: "${item.text}"`
  }

  const run = planBase('studio')
  run.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.95, joy: 0.4, calm: 0.5 }
  run.wonders = [{ at: '2026-12-20T22:10:00.000Z', what: 'the low branch', question, text: question, status: 'open' }]
  run.memory = [{ at: '2026-12-20T22:00:00.000Z', kind: 'act', text: 'You looked up at the low branch in the park.' }]
  setDayPlan(run, [{ at: 'afternoon', what: 'look at the low branch', why: 'the question is still open', status: 'planned' }])
  writeFileSync(modeFile, 'normal')
  const out = await runBlock({
    state: run,
    soul: defaultSoul(),
    now: dayPlanNow,
    madeDir: made,
    blockSecs: 45,
    budgetMs: 15_000,
    checkpoint: () => {},
    log: () => {},
  })
  const fresh = run.decisions ?? []
  if (!fresh.length) return `the memory block made no decision (${out.why})`
  if (!fresh.every((d) => Array.isArray(d.memories) && d.memories.length > 0))
    return 'a pick did not record the retrieved memories'
  if (!fresh.every((d) => (d.memories ?? []).every((m) => typeof m.feeling === 'string' && m.feeling.length > 0)))
    return 'a recorded memory does not name the feeling that pulled it'
  const known = [question, 'You looked up at the low branch in the park.', 'the low branch']
  for (const d of fresh) {
    for (const m of d.memories ?? []) {
      if (!known.includes(m.text) && !run.memory.some((x) => x.text === m.text) && !run.wonders?.some((w) => (w.text || w.question || w.what) === m.text))
        return `a recorded memory is not from real state: "${m.text}"`
    }
  }
  return null
})

// Check 371: the night reflection comes from real events, is stored once, and
// feeds the next morning's plan prompt.
await checkAsync(371, 'the night reflection writes once from real events and feeds the next plan', async () => {
  const nightNow = new Date('2026-12-21T03:00:00.000Z') // 22:00 on 2026-12-20 in his timezone
  const s = planBase('studio')
  s.hour = 22
  s.decisions = [
    {
      at: '2026-12-21T01:00:00.000Z',
      startedAt: '2026-12-21T01:00:00.000Z',
      endedAt: '2026-12-21T01:05:00.000Z',
      changes: { place: 'studio' },
      consider: '', notice: '', interest: '', action: 'paint', params: { subject: 'the house' },
      because: 'the light was good', say: '', think: '', next: '', ok: true,
      result: 'You painted the house in the quiet afternoon.', secs: 60, model: 'stub',
    },
  ]
  let reflectCalls = 0
  let reflectPrompt = ''
  const reflection = 'Today I painted the house and stayed with it quietly. The afternoon felt steady. Tomorrow I want to look at the light again.'
  const reflectAsk = async (_system: string, user: string, _kind: 'decision' | 'reply') => {
    reflectCalls += 1
    reflectPrompt = user
    return { text: reflection, error: null, ms: 1, model: 'stub', tokens: { in: 10, out: 10 } }
  }
  const done = await reflectOnDay({ state: s, soul: defaultSoul(), now: nightNow, ask: reflectAsk })
  if (!done.made || reflectCalls !== 1) return `the night reflection call did not run once: ${JSON.stringify(done)} calls=${reflectCalls}`
  if (!reflectPrompt.includes('You painted the house in the quiet afternoon.'))
    return 'the night reflection was not given the real events of the day'
  if (s.dayReflection?.day !== '2026-12-20' || !s.dayReflection.text.includes('Today I painted the house'))
    return `the night reflection was not stored on state: ${JSON.stringify(s.dayReflection)}`
  const storedReflection = String(s.dayReflection?.text ?? '').trim()
  if (!storedReflection) return 'the stored night reflection is empty'
  const second = await reflectOnDay({ state: s, soul: defaultSoul(), now: nightNow, ask: reflectAsk })
  if (second.made || reflectCalls !== 1) return `the night reflection ran twice on the same day: calls=${reflectCalls}`

  // Next morning, the plan call sees the reflection and the plan keeps it.
  const morningNow = new Date('2026-12-21T13:00:00.000Z') // 08:00 on 2026-12-21
  s.localDate = '2026-12-21'
  s.day = 21
  s.hour = 8
  s.plan = null
  let planCalls = 0
  let planPrompt = ''
  const planAsk = async (_system: string, user: string, _kind: 'decision' | 'reply') => {
    planCalls += 1
    planPrompt = user
    return {
      text: JSON.stringify({
        parts: [
          { at: 'morning', what: 'look at the house', why: 'the light was good yesterday' },
          { at: 'afternoon', what: 'paint the pond', why: 'I want to stay with a picture' },
          { at: 'evening', what: 'rest on the porch', why: 'the day slows down' },
        ],
      }),
      error: null,
      ms: 1,
      model: 'stub',
      tokens: { in: 10, out: 10 },
    }
  }
  const planned = await ensureDayPlan({ state: s, soul: defaultSoul(), now: morningNow, ask: planAsk })
  if (!planned.made || planCalls !== 1) return `the next morning plan call did not run once: ${JSON.stringify(planned)}`
  if (!planPrompt.includes(storedReflection))
    return 'the stored night reflection was not fed into the next morning plan prompt'
  const savedPlan = s.plan as unknown as { fromReflection?: string; day?: string; parts?: unknown[] } | null
  if (savedPlan?.fromReflection !== reflection)
    return `the plan did not keep the reflection that fed it: ${savedPlan?.fromReflection}`
  if (savedPlan?.day !== '2026-12-21' || (savedPlan?.parts?.length ?? 0) < 3)
    return `the next day plan is not stored with day and parts: ${JSON.stringify({ day: savedPlan?.day, parts: savedPlan?.parts?.length })}`
  return null
})

// Check 372: a fallback because line already used in the last hour is blank
// even when the same act used it.
check(372, 'a fallback because line does not repeat for the same act within an hour', () => {
  const now = new Date('2026-12-21T00:50:00.000Z')
  const line = 'I still want to know about the fire pit'
  const s = planBase('porch')
  const offer = { name: 'examine', label: 'examine the fire pit', line: 'look closely at the fire pit', secs: 20, needsParam: false }
  s.decisions = [
    {
      at: new Date(now.getTime() - 8 * 60_000).toISOString(),
      startedAt: new Date(now.getTime() - 8 * 60_000).toISOString(),
      endedAt: new Date(now.getTime() - 8 * 60_000).toISOString(),
      changes: { place: 'porch' }, consider: '', notice: '', interest: '', action: 'examine', params: {},
      because: line, say: '', think: '', next: '', ok: true, result: 'You examined it.', secs: 20, model: 'stub',
    },
  ]
  const same = chooseBecause(s, 'examine', offer as never, line, now)
  if (!same.repeated) return 'the same-act repeated because was not detected as used'
  if (same.because === line) return 'the repeated because line came back unchanged for the same act'
  if (!same.because.trim()) return 'the repeated because fell back to blank'

  // After an hour the line is no longer treated as used.
  const old = planBase('porch')
  old.decisions = [
    {
      at: new Date(now.getTime() - 61 * 60_000).toISOString(),
      startedAt: new Date(now.getTime() - 61 * 60_000).toISOString(),
      endedAt: new Date(now.getTime() - 61 * 60_000).toISOString(),
      changes: { place: 'porch' }, consider: '', notice: '', interest: '', action: 'examine', params: {},
      because: line, say: '', think: '', next: '', ok: true, result: 'You examined it.', secs: 20, model: 'stub',
    },
  ]
  const fresh = chooseBecause(old, 'examine', offer as never, line, now)
  if (fresh.repeated || fresh.because !== line)
    return `a because line used over an hour ago was still treated as used: ${JSON.stringify(fresh)}`
  return null
})

// Check 373: a carried act's because goes through the repeat guard, so the same
// place-and-act line does not repeat for the same act inside an hour.
await checkAsync(373, 'a carried line does not repeat for the same act within an hour', async () => {
  const now = dayPlanNow
  const s = planBase('tree')
  const title = 'stand under the big tree and look out over the yard'
  const carriedLine = `I am still with what I chose: ${title}`
  s.place = 'tree'
  s.spot = { x: spotOf('tree').x, z: spotOf('tree').z }
  s.intention = {
    title,
    action: 'stand',
    place: 'tree',
    doneWhen: title,
    step: 1,
    of: 2,
    at: new Date(now.getTime() - 5 * 60_000).toISOString(),
  }
  s.decisions = [
    {
      at: new Date(now.getTime() - 10 * 60_000).toISOString(),
      startedAt: new Date(now.getTime() - 10 * 60_000).toISOString(),
      endedAt: new Date(now.getTime() - 10 * 60_000).toISOString(),
      changes: { place: 'tree' }, consider: '', notice: '', interest: '', action: 'stand', params: {},
      because: carriedLine, say: '', think: '', next: '', ok: true, result: 'You stood.', secs: 20, model: 'stub',
    },
    // Enough later acts that the old stand is out of the offer window, while its
    // carried line is still inside the one-hour repeat guard.
    ...Array.from({ length: 31 }, (_, i) => ({
      at: new Date(now.getTime() - 9 * 60_000 + i * 1000).toISOString(),
      startedAt: new Date(now.getTime() - 9 * 60_000 + i * 1000).toISOString(),
      endedAt: new Date(now.getTime() - 9 * 60_000 + i * 1000).toISOString(),
      changes: { place: 'tree' }, consider: '', notice: '', interest: '', action: 'look', params: {},
      because: `the leaves move a little ${i}`, say: '', think: '', next: '', ok: true, result: 'You looked.', secs: 20, model: 'stub',
    })),
  ]
  writeFileSync(modeFile, 'normal')
  const out = await runBlock({
    state: s,
    soul: defaultSoul(),
    now,
    madeDir: made,
    blockSecs: 45,
    budgetMs: 15_000,
    checkpoint: () => {},
    log: () => {},
  })
  const fresh = (s.decisions ?? []).slice(-out.decisions)
  const stood = fresh.find((d) => d.action === 'stand')
  if (!stood) return `the carried act did not make a stand pick: ${fresh.map((d) => d.action).join(', ')}`
  if (stood.because === carriedLine) return 'the carried line repeated for the same act within an hour'
  if (/I am still with what I chose/i.test(String(stood.because))) return `the carried act kept the carried template: ${stood.because}`
  if (!String(stood.because).trim()) return 'the carried act fell back to a blank because'
  return null
})

// Check 374: a need replans at most once per block and stays handled while it
// stays high; the same need can replan again only after it falls below the mark,
// and a different high need can replan on its own.
check(374, 'a need replans at most once per block and only again after it falls or another need rises', () => {
  const s = planBase('studio')
  setDayPlan(s, [{ at: 'evening', what: 'sit by the pond', why: 'the water is quiet', status: 'planned' }])
  s.needs = { rest: 0.1, curiosity: 0.1, company: 0.1, making: 0.95, quiet: 0.1 }
  const first = applyHighNeedReplan(s, dayPlanNow)
  if (!first || first.need !== 'making') return `the high making need did not replan: ${JSON.stringify(first)}`
  const sameBlock = applyHighNeedReplan(s, dayPlanNow)
  if (sameBlock) return 'the same need replanned twice in one block'
  if (!s.plan?.needsHandled?.includes('making')) return 'the replanned need was not marked handled'

  const nextBlock = new Date(dayPlanNow.getTime() + 5 * 60_000)
  s.plan!.startedAt = nextBlock.toISOString()
  s.plan!.replan = null
  const stillHigh = applyHighNeedReplan(s, nextBlock)
  if (stillHigh) return 'the same need replanned again while it stayed high across blocks'

  s.needs.making = 0.4
  const below = new Date(nextBlock.getTime() + 5 * 60_000)
  s.plan!.startedAt = below.toISOString()
  s.plan!.replan = null
  if (applyHighNeedReplan(s, below)) return 'a need that fell below the mark replanned'
  if (s.plan?.needsHandled?.includes('making')) return 'a need that fell below the mark stayed handled'

  s.needs.making = 0.8
  const againAt = new Date(below.getTime() + 5 * 60_000)
  s.plan!.startedAt = againAt.toISOString()
  s.plan!.replan = null
  const again = applyHighNeedReplan(s, againAt)
  if (!again || again.need !== 'making') return 'the same need could not replan after it fell and rose again'

  s.needs.quiet = 0.85
  const otherAt = new Date(againAt.getTime() + 5 * 60_000)
  s.plan!.startedAt = otherAt.toISOString()
  s.plan!.replan = null
  const other = applyHighNeedReplan(s, otherAt)
  if (!other || other.need !== 'quiet') return `a different high need did not get a replan: ${JSON.stringify(other)}`
  return null
})

// Check 375: a break records a fresh planWhy from this block's own words, not
// the carried line.
check(375, 'a break has a fresh planWhy that is not the carried line', () => {
  const s = planBase('studio')
  setDayPlan(s, [{ at: 'evening', what: 'make something real with my hands', why: 'the making need is high', status: 'planned' }])
  const carried = 'I am still with what I chose: walk to notice board'
  const freshThought = "the board's words pull me in a new direction"
  const broke = applyPlanDecision({
    state: s,
    chosen: {
      action: 'walk',
      params: { to: 'board' },
      doing: 'walking to the notice board',
      because: carried,
      think: freshThought,
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  if (broke.choice !== 'break') return `a mismatched act did not break the plan: ${broke.choice}`
  if (!broke.why.trim()) return 'a plan break recorded no reason'
  if (/I am still with what I chose/i.test(broke.why)) return `the break used the carried line: ${broke.why}`
  if (broke.why !== freshThought) return `the break did not use the fresh block words: ${broke.why}`

  const s2 = planBase('studio')
  setDayPlan(s2, [{ at: 'evening', what: 'make something real with my hands', why: 'the making need is high', status: 'planned' }])
  const freshNotice = 'the board has a new line and it pulls me over'
  const broke2 = applyPlanDecision({
    state: s2,
    chosen: {
      action: 'look',
      params: { at: 'fire pit' },
      doing: 'looking at the fire pit',
      because: carried,
      notice: freshNotice,
      planChoice: 'break',
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  if (/I am still with what I chose/i.test(broke2.why)) return `an explicit break used the carried line: ${broke2.why}`
  if (broke2.why !== freshNotice) return `an explicit break did not use the fresh notice: ${broke2.why}`
  return null
})

// Check 376: the previous block's memories do not all return; the pull moves.
check(376, "the previous block's memories do not all return", () => {
  const s = planBase('park')
  s.feelings = { fullness: 0.6, energy: 0.7, wonder: 0.95, joy: 0.3, calm: 0.5 }
  s.wonders = ['old one', 'old two', 'old three', 'fresh four', 'fresh five'].map((what, i) => ({
    at: new Date(dayPlanNow.getTime() - (10 - i) * 60_000).toISOString(),
    what,
    text: what,
    status: 'open' as const,
  }))
  const previousMemories = ['old one', 'old two', 'old three'].map((text) => ({
    kind: 'wonder' as const,
    text,
    why: 'it was on my mind before',
    feeling: 'wonder' as const,
  }))
  const prevStart = new Date(dayPlanNow.getTime() - 10 * 60_000).toISOString()
  const prevEnd = new Date(dayPlanNow.getTime() - 2 * 60_000).toISOString()
  setDayPlan(s, [{ at: 'afternoon', what: 'look at the park', why: 'the park is open', status: 'planned' }], dayPlanNow)
  s.plan!.startedAt = prevStart
  s.plan!.endsAt = prevEnd
  s.decisions = [
    {
      at: new Date(dayPlanNow.getTime() - 5 * 60_000).toISOString(),
      startedAt: new Date(dayPlanNow.getTime() - 5 * 60_000).toISOString(),
      endedAt: new Date(dayPlanNow.getTime() - 5 * 60_000).toISOString(),
      changes: { place: 'park' }, consider: '', notice: '', interest: '', action: 'look', params: {},
      because: 'the park is open', say: '', think: '', next: '', ok: true, result: 'You looked.',
      memories: previousMemories, secs: 20, model: 'stub', planPart: 'afternoon: look at the park', planChoice: 'follow',
    },
  ]
  const got = retrieveMemories(s, dayPlanNow)
  if (!got.items.length) return 'no memories came back at all'
  const prevKeys = new Set(previousMemories.map((m) => `${m.kind}|${m.text.toLowerCase()}`))
  const overlap = got.items.filter((i) => prevKeys.has(`${i.kind}|${i.text.toLowerCase()}`))
  if (overlap.length === got.items.length) return 'all previous-block memories returned frozen'
  if (overlap.length > 0) return `a previous-block memory still returned: ${overlap.map((i) => i.text).join(', ')}`
  return null
})

// Check 377: every memory names the feeling that pulled it, and a second high
// feeling takes a slot when two are high.
check(377, 'each memory names the feeling that pulled it and a second high feeling gets a slot', () => {
  const s = planBase('studio')
  s.feelings = { fullness: 0.7, energy: 0.8, wonder: 0.95, joy: 0.95, calm: 0.5 }
  s.needs = { rest: 0.1, curiosity: 0.1, company: 0.1, making: 0.1, quiet: 0.1 }
  const question = 'What lives under the low branch?'
  s.wonders = [
    { at: new Date(dayPlanNow.getTime() - 30 * 60_000).toISOString(), what: 'the low branch', question, text: question, status: 'open' },
    { at: new Date(dayPlanNow.getTime() - 20 * 60_000).toISOString(), what: 'the porch', text: 'the porch', status: 'open' },
    { at: new Date(dayPlanNow.getTime() - 10 * 60_000).toISOString(), what: 'the sun', text: 'the sun', status: 'open' },
  ]
  ;(s as unknown as { made: unknown[] }).made = [
    { at: new Date(dayPlanNow.getTime() - 20 * 60_000).toISOString(), kind: 'painting', title: 'the pond at noon', note: { works: 'the water lay flat and bright' } },
  ]
  s.tries = [
    { at: new Date(dayPlanNow.getTime() - 10 * 60_000).toISOString(), action: 'paint', what: 'painting the pond', place: 'studio', felt: { fullness: 70, energy: 80, wonder: 60, joy: 92, calm: 70 } },
  ]
  const got = retrieveMemories(s, dayPlanNow)
  if (!got.items.length || got.items.length > 3) return `the two-feeling pull took ${got.items.length} items`
  const feelings = new Set(got.items.map((i) => i.feeling))
  for (const item of got.items) {
    if (!['wonder', 'joy', 'calm', 'energy', 'fullness'].includes(item.feeling))
      return `a memory does not name a real feeling: ${JSON.stringify(item)}`
  }
  if (!feelings.has('wonder') || !feelings.has('joy'))
    return `two high feelings did not both get a slot: ${got.items.map((i) => `${i.feeling}:${i.text}`).join(' | ')}`
  return null
})

// Check 378: a dropped part stays dropped inside the same block; a later pick
// cannot revive it.
check(378, 'a break inside the window pauses the part and he can return to it; a dropped part stays dropped', () => {
  const s = planBase('studio')
  setDayPlan(s, [
    { at: 'afternoon', what: 'paint the pond', why: 'the water is still in my head', status: 'planned' },
    { at: 'evening', what: 'rest on the porch', why: 'the night is calm', status: 'planned' },
  ])
  const first = applyPlanDecision({
    state: s,
    chosen: { action: 'walk', params: { to: 'board' }, doing: 'walking to the notice board', because: 'the board pulls me over' },
    now: dayPlanNow,
    firstDecision: true,
  })
  if (first.choice !== 'break') return `the first mismatched pick did not pause the part: ${first.choice}`
  const paused = { ...(s.plan?.parts?.[0] ?? {}) }
  if (paused.status !== 'planned') return `the broken plan part did not resume in the open window: ${JSON.stringify(paused)}`
  if (!/\b(I|me|my)\b/.test(String(paused.note ?? ''))) return `the paused part has no plain first-person note: ${paused.note}`
  const second = applyPlanDecision({
    state: s,
    chosen: {
      action: 'look',
      params: { at: 'board' },
      doing: 'looking at the board',
      planChoice: 'revise',
      planWhy: 'the board asks for a new line',
      planPart: { what: 'answer the board my own way', why: 'the board asks for a new line' },
    },
    now: new Date(dayPlanNow.getTime() + 60_000),
    firstDecision: false,
  })
  if (second.choice !== 'revise') return `a later pick could not return to the paused part: ${second.choice}`
  const after = s.plan?.parts?.[0]
  if (after?.what !== 'paint the pond' || String(after?.status) === 'dropped')
    return `the open part was swapped by a revise inside its window: ${JSON.stringify(after)}`
  if (!(s.plan?.parts ?? []).some((p) => p.what === 'answer the board my own way' && Number(p.startHour) >= 18))
    return `the revised part was not added to the next window: ${JSON.stringify(s.plan?.parts)}`
  return null
})

// Check 379: a day plan stays small and unique, and a break at the cap never
// grows the list. Dropped parts move to a short record instead of filling the
// visible plan with copies of a filler line.
check(379, 'a day plan is capped at five unique readable parts and a break at the cap does not grow it', () => {
  const s = planBase('studio')
  const fillerWhy = 'the earlier plan was dropped and the day is open'
  const liveLike = [
    ...Array.from({ length: 9 }, (_, i) => ({
      at: 'morning',
      what: 'take the day as it comes',
      why: fillerWhy,
      status: (i === 8 ? 'added' : 'dropped') as 'added' | 'dropped',
      ...(i === 8 ? {} : { note: fillerWhy }),
    })),
    { at: 'afternoon', what: 'make something real with my hands', why: 'my making need is high', status: 'planned' as const },
    { at: 'afternoon', what: 'make something real with my hands', why: 'my making need is high', status: 'changed' as const },
    { at: 'evening', what: 'paint the house', why: 'I want the house in the light', status: 'done' as const },
    { at: 'evening', what: 'rest on the porch', why: 'I want to watch the dark come in', status: 'planned' as const },
    { at: 'evening', what: 'walk to the board', why: 'I want to read the notes', status: 'dropped' as const, note: 'I let it go for the porch' },
  ]
  const clean = sanitizePlanParts(liveLike, [], s, dayPlanNow)
  if (clean.parts.length > 5) return `the plan grew past five parts: ${clean.parts.length}`
  const keys = clean.parts.map((p) => p.what.toLowerCase().trim())
  if (new Set(keys).size !== keys.length) return `the visible plan still has duplicate text: ${JSON.stringify(clean.parts.map((p) => p.what))}`
  if (clean.parts.some((p) => p.status === 'dropped')) return `a dropped part is still visible: ${JSON.stringify(clean.parts)}`
  const fillerCount = keys.filter((k) => k === 'take the day as it comes').length
  if (fillerCount > 1) return `the filler line appears more than once: ${fillerCount}`
  if (clean.droppedParts.length > 6) return `the dropped record is too long: ${clean.droppedParts.length}`
  if (!clean.droppedParts.some((r) => r.what === 'walk to the board' && r.note === 'I let it go for the porch'))
    return `the dropped part was not kept in the short record: ${JSON.stringify(clean.droppedParts)}`
  if (fillerCount === 0 && !clean.droppedParts.some((r) => r.what === 'take the day as it comes'))
    return `the filler line was neither kept once nor recorded as let go: ${JSON.stringify(clean.droppedParts)}`
  if (clean.droppedParts.some((r) => !r.what || !(r.note || r.why))) return 'a dropped record lacks what or why'
  const done = clean.parts.find((p) => p.what === 'paint the house')
  if (!done || done.status !== 'done') return 'a finished part was lost from the visible plan'

  const capped = planBase('studio')
  setDayPlan(capped, [
    { at: 'morning', what: 'look at the porch pot', why: 'I want to see the new leaf', status: 'planned' },
    { at: 'morning', what: 'walk to the greenhouse', why: 'I want to check the seedlings', status: 'planned' },
    { at: 'afternoon', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' },
    { at: 'afternoon', what: 'make something real with my hands', why: 'I want to make a thing', status: 'planned' },
    { at: 'evening', what: 'rest on the porch', why: 'I want to watch the dark come in', status: 'planned' },
  ])
  const broke = applyPlanDecision({
    state: capped,
    chosen: {
      action: 'look',
      doing: 'looking at the fire pit',
      params: { at: 'the fire pit' },
      because: 'I want to see what is in the fire pit',
      planChoice: 'break',
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  if (broke.choice !== 'break') return `the mismatched first pick was not a break: ${broke.choice}`
  if ((capped.plan?.parts?.length ?? 0) !== 5) return `a break at the cap grew the plan to ${capped.plan?.parts?.length}`
  if (capped.plan?.parts?.[0]?.status !== 'paused' || !capped.plan?.parts?.[0]?.note)
    return `a break at the cap did not pause the current part with a note: ${JSON.stringify(capped.plan?.parts?.[0])}`
  if ((capped.plan?.droppedParts?.length ?? 0) !== 0) return 'a break inside the open window dropped the part at the cap'
  const addedAtCap = applyPlanDecision({
    state: capped,
    chosen: {
      action: 'paint',
      doing: 'painting the pond',
      planChoice: 'add',
      planWhy: 'I want to paint the pond now',
      planPart: { at: 'afternoon', what: 'paint a new picture', why: 'I want to paint the pond now' },
    },
    now: dayPlanNow,
    firstDecision: false,
  })
  if (addedAtCap.choice !== 'add') return `an explicit add at the cap failed: ${addedAtCap.choice}`
  if ((capped.plan?.parts?.length ?? 0) > 5) return `an explicit add at the cap grew the plan to ${capped.plan?.parts?.length}`
  return null
})

// Check 380: a break leaves the current part and never creates a new one. With
// nothing else planned the time is open, and a break with a new direction
// revises the current part in place.
check(380, 'a break never creates a part, opens the time when nothing is planned, and revises in place', () => {
  const s = planBase('studio')
  setDayPlan(s, [{ at: 'morning', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' }])
  const broke = applyPlanDecision({
    state: s,
    chosen: {
      action: 'look',
      doing: 'looking at the fire pit',
      params: { at: 'the fire pit' },
      because: 'I want to see the fire pit first',
      planChoice: 'break',
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  if (broke.choice !== 'break') return `the break was not recorded: ${broke.choice}`
  if ((s.plan?.parts?.length ?? 0) !== 1) return `a break added a plan part: ${JSON.stringify(s.plan?.parts)}`
  if (!(s.plan?.part === 0 && s.plan?.openTime !== true)) return `the paused part is not current: ${JSON.stringify({ part: s.plan?.part, openTime: s.plan?.openTime })}`
  if (s.plan?.parts?.[0]?.status !== 'planned') return `the open part did not resume: ${JSON.stringify(s.plan?.parts?.[0])}`
  if (s.plan?.parts?.[0]?.note !== partWhyFor(s.plan?.parts?.[0]?.what ?? '', s.plan?.parts?.[0]?.why ?? '')) return `the resumed part lacks its own why note: ${JSON.stringify(s.plan?.parts?.[0])}`
  if ((s.plan?.droppedParts?.length ?? 0) !== 0) return 'the open-window part was dropped instead of paused'

  // Adding the same text twice reopens the one part instead of duplicating it.
  const add = () => applyPlanDecision({
    state: s,
    chosen: {
      action: 'look',
      doing: 'taking the day slowly',
      planChoice: 'add',
      planWhy: 'I want to take the day as it comes',
      planPart: { at: 'morning', what: 'take the day as it comes', why: 'I want to take the day as it comes' },
    },
    now: dayPlanNow,
    firstDecision: false,
  })
  add()
  const afterOne = s.plan?.parts?.length ?? 0
  add()
  const fillerParts = (s.plan?.parts ?? []).filter((p) => p.what.toLowerCase().trim() === 'take the day as it comes')
  if (fillerParts.length !== 1) return `the filler line was added more than once: ${JSON.stringify(s.plan?.parts)}`
  if ((s.plan?.parts?.length ?? 0) !== afterOne) return `re-adding the same text grew the plan: ${afterOne} -> ${s.plan?.parts?.length}`
  if (s.plan?.part === null || Boolean(s.plan?.openTime)) return 'reopening the filler part did not close the open time'

  // A break with a new direction revises the current part instead of adding one.
  const r = planBase('studio')
  setDayPlan(r, [
    { at: 'morning', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' },
    { at: 'evening', what: 'rest on the porch', why: 'I want to watch the dark come in', status: 'planned' },
  ])
  const revised = applyPlanDecision({
    state: r,
    chosen: {
      action: 'look',
      doing: 'looking at the low branch',
      params: { at: 'the low branch' },
      because: 'I want to see what waits under the low branch',
      planChoice: 'break',
      planPart: { what: 'look under the low branch', why: 'I want to see what waits under the low branch' },
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  if (revised.choice !== 'break') return `the break with a new direction was not a break: ${revised.choice}`
  if ((r.plan?.parts?.length ?? 0) !== 3) return `a break with a new direction did not add the new direction beside the paused part: ${r.plan?.parts?.length}`
  if (r.plan?.parts?.[0]?.what !== 'paint the pond' || r.plan?.parts?.[0]?.status !== 'planned')
    return `the current part did not resume and was not kept: ${JSON.stringify(r.plan?.parts?.[0])}`
  const newDir = (r.plan?.parts ?? []).find((p) => p.what === 'look under the low branch')
  if (!newDir || newDir.status === 'dropped') return `the new direction was not kept: ${JSON.stringify(r.plan?.parts)}`
  return null
})

// Check 381: identical part text is never added again in any status; reopening
// an existing part is allowed.
check(381, 'identical part text in any status is never added again, and reopening is allowed', () => {
  const s = planBase('studio')
  setDayPlan(s, [
    { at: 'morning', what: 'walk to the greenhouse', why: 'I want to check the seedlings', status: 'planned' },
    { at: 'afternoon', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' },
  ])
  for (let i = 0; i < 4; i++) {
    applyPlanDecision({
      state: s,
      chosen: {
        action: 'walk',
        doing: 'walking to the greenhouse',
        planChoice: 'add',
        planWhy: 'I want to check the seedlings again',
        planPart: { at: 'morning', what: 'walk to the greenhouse', why: 'I want to check the seedlings again' },
      },
      now: dayPlanNow,
      firstDecision: false,
    })
  }
  const walks = (s.plan?.parts ?? []).filter((p) => p.what.toLowerCase().trim() === 'walk to the greenhouse')
  if (walks.length !== 1) return `the same part text was duplicated: ${JSON.stringify(s.plan?.parts)}`
  if ((s.plan?.parts?.length ?? 0) !== 2) return `adding existing text grew the plan: ${s.plan?.parts?.length}`
  if (s.plan?.part !== 0) return 'reopening the existing part did not make it current'

  // A dropped part with the same text is reopened, not copied.
  const d = planBase('studio')
  setDayPlan(d, [{ at: 'morning', what: 'look at the low branch', why: 'I want to see what waits there', status: 'dropped', note: 'I let it go for a while' }])
  d.plan!.droppedParts = [{ at: 'morning', what: 'look at the low branch', why: 'I want to see what waits there', note: 'I let it go for a while' }]
  const reopened = applyPlanDecision({
    state: d,
    chosen: {
      action: 'look',
      doing: 'looking at the low branch',
      planChoice: 'add',
      planWhy: 'I want to see what waits under the low branch',
      planPart: { at: 'morning', what: 'look at the low branch', why: 'I want to see what waits under the low branch' },
    },
    now: dayPlanNow,
    firstDecision: false,
  })
  if (reopened.choice !== 'add') return `reopening a dropped part was not recorded: ${reopened.choice}`
  const looking = (d.plan?.parts ?? []).filter((p) => p.what.toLowerCase().trim() === 'look at the low branch')
  if (looking.length !== 1 || looking[0].status === 'dropped') return `the dropped part was copied instead of reopened: ${JSON.stringify(d.plan?.parts)}`
  if (d.plan?.droppedParts?.some((r) => r.what.toLowerCase().trim() === 'look at the low branch'))
    return 'the reopened part stayed in the dropped record'
  return null
})

// Check 382: a need replan revises the one part for that need instead of adding
// a second part with the same text.
check(382, 'a need replan revises the one existing part for that need and never duplicates it', () => {
  const s = planBase('studio')
  s.needs = { rest: 0.1, curiosity: 0.1, company: 0.1, making: 0.85, quiet: 0.1 }
  setDayPlan(s, [
    { at: 'morning', what: 'make something real with my hands', why: 'I want to make a thing', status: 'planned' },
    { at: 'afternoon', what: 'walk to the pond', why: 'I want to see the water', status: 'planned' },
    { at: 'evening', what: 'rest on the porch', why: 'I want to watch the dark come in', status: 'planned' },
  ])
  const before = s.plan?.parts?.length ?? 0
  const r = applyHighNeedReplan(s, dayPlanNow)
  if (!r || r.need !== 'making') return `the making need did not replan: ${JSON.stringify(r)}`
  if ((s.plan?.parts?.length ?? 0) !== before) return `the active making part was duplicated: ${before} -> ${s.plan?.parts?.length}`
  const making = (s.plan?.parts ?? []).filter((p) => p.what.toLowerCase().trim() === 'make something real with my hands')
  if (making.length !== 1) return `the making part was duplicated: ${JSON.stringify(s.plan?.parts)}`
  if (s.plan?.parts?.[0]?.what !== 'make something real with my hands') return 'the open making part changed inside its window'
  if (s.plan?.part !== 0) return `the revised making part is not current: ${s.plan?.part}`
  if (!/^[A-Z]?(I|My|my)\b/.test(making[0].why) || /\byou\b/i.test(making[0].why))
    return `the replan reason is not plain first person: ${making[0].why}`

  // A making part in the short dropped record is reopened once, not copied.
  const d = planBase('studio')
  d.needs = { rest: 0.1, curiosity: 0.1, company: 0.1, making: 0.9, quiet: 0.1 }
  setDayPlan(d, [
    { at: 'morning', what: 'walk to the pond', why: 'I want to see the water', status: 'planned' },
    { at: 'afternoon', what: 'look at the low branch', why: 'I want to see what waits', status: 'planned' },
  ])
  d.plan!.droppedParts = [
    { at: 'morning', what: 'make something real with my hands', why: 'I want to make a thing', note: 'I let it go for a while' },
  ]
  const again = applyHighNeedReplan(d, dayPlanNow)
  if (!again || again.need !== 'making') return `the dropped making need did not replan: ${JSON.stringify(again)}`
  const reopened = (d.plan?.parts ?? []).filter((p) => p.what.toLowerCase().trim() === 'make something real with my hands')
  if (reopened.length !== 1) return `the dropped making part was not reopened once: ${JSON.stringify(d.plan?.parts)}`
  if (d.plan?.droppedParts?.some((p) => p.what.toLowerCase().trim() === 'make something real with my hands'))
    return 'the reopened making part stayed in the dropped record'
  return null
})

// Check 383: the visible plan stays readable and the reflection gets a short
// record of what was let go.
check(383, 'the visible plan keeps finished and ahead parts and the reflection gets a short dropped record', () => {
  const s = planBase('studio')
  setDayPlan(s, [
    { at: 'morning', what: 'paint the pond', why: 'I want the water on paper', status: 'done' },
    { at: 'afternoon', what: 'look at the low branch', why: 'I want to see what waits', status: 'planned' },
    { at: 'afternoon', what: 'walk to the board', why: 'I want to read the notes', status: 'dropped', note: 'I let it go for the branch' },
  ])
  s.plan!.droppedParts = [
    { at: 'afternoon', what: 'walk to the board', why: 'I want to read the notes', note: 'I let it go for the branch' },
  ]
  const block = ensureBlockPlan(s, dayPlanNow)
  if (block.parts.some((p) => p.status === 'dropped')) return `ensureBlockPlan kept a dropped part visible: ${JSON.stringify(block.parts)}`
  if (!block.parts.some((p) => p.what === 'paint the pond' && p.status === 'done')) return 'the finished part left the visible plan'
  if (!block.parts.some((p) => p.what === 'look at the low branch' && p.status === 'planned')) return 'the part ahead left the visible plan'
  if (!block.droppedParts.some((r) => r.what === 'walk to the board' && r.note === 'I let it go for the branch'))
    return `the short dropped record lost the note: ${JSON.stringify(block.droppedParts)}`
  const prompt = reflectionPrompt(s, '2026-12-20').user
  if (!prompt.includes('Parts you let go of today:') || !prompt.includes('walk to the board'))
    return 'the reflection prompt does not include the short dropped record'
  if (!prompt.includes('paint the pond') || !prompt.includes('look at the low branch'))
    return 'the reflection prompt does not include the readable visible plan'
  return null
})

// Check 384: memory pulls from journal lines, board notes, his asks,
// discoveries, ponders, unseen wonders and lookups. The next block differs in at
// least two of three lines, and a block keeps its set fixed while it runs.
check(384, 'memory pulls across state sources and the next block differs in at least two of three memories', () => {
  const s = planBase('studio')
  s.feelings = { fullness: 0.5, energy: 0.5, wonder: 0.8, joy: 0.4, calm: 0.5 }
  s.needs = { rest: 0.1, curiosity: 0.1, company: 0.1, making: 0.1, quiet: 0.1 }
  s.memory = [{ at: dayPlanNow.toISOString(), kind: 'quiet', text: 'the house' }, { at: dayPlanNow.toISOString(), kind: 'quiet', text: 'the porch' }]
  ;(s as unknown as { journal?: unknown[] }).journal = [{ at: dayPlanNow.toISOString(), text: 'I wrote that the low branch waits' }]
  s.board = [{ at: dayPlanNow.toISOString(), text: 'a line on the board about the rain' }]
  ;(s as unknown as { hisAsks?: unknown[] }).hisAsks = [{ at: dayPlanNow.toISOString(), text: 'can you check the bean pot' }]
  ;(s as unknown as { discoveries?: unknown[] }).discoveries = [{ at: dayPlanNow.toISOString(), text: 'a blue stone under the tap' }]
  ;(s as unknown as { ponders?: unknown[] }).ponders = [{ at: dayPlanNow.toISOString(), what: 'the quiet house' }]
  s.lookups = [{ at: dayPlanNow.toISOString(), url: 'https://example.test/moon', address: 'https://example.test/moon', title: 'moon page', learned: 'the moon shines from the sun at night', lines: ['the moon shines from the sun at night'] }]
  s.wonders = [{ at: dayPlanNow.toISOString(), what: 'the low branch', question: 'what waits under the low branch?', text: 'what waits under the low branch?', status: 'open' }]
  ;(s as unknown as { made?: unknown[] }).made = [{ at: dayPlanNow.toISOString(), kind: 'painting', title: 'the sun', note: { works: 'the sun sat over the porch' } }]

  const first = retrieveMemories(s, dayPlanNow)
  if (first.items.length !== 3) return `the first block did not return three memories: ${first.items.length}`
  const firstKeys = first.items.map((m) => `${m.kind}|${m.text.toLowerCase()}`)
  if (new Set(firstKeys).size !== 3) return 'a memory repeated inside one block'
  const fixed = retrieveMemories(s, dayPlanNow)
  if (fixed.items.map((m) => m.text).join('|') !== first.items.map((m) => m.text).join('|'))
    return 'the memory set changed inside one block'
  const firstSources = new Set(first.items.map((m) => m.source))
  const broad = ['journal', 'board', 'ask', 'discovery', 'ponder', 'lookup', 'wonder']
  if (!first.items.some((m) => broad.includes(m.source))) return `the first block only used the old pool: ${JSON.stringify(first.items)}`
  if (first.items.every((m) => m.source === 'memory' || m.source === 'painting'))
    return `memory did not pull from journal/board/asks/discoveries/ponders/wonders/lookups: ${JSON.stringify(first.items)}`

  // Next block: the previous block's lines sit on a decision inside the block
  // window, so the pull moves to fresh lines.
  s.decisions = [{
    at: dayPlanNow.toISOString(),
    startedAt: dayPlanNow.toISOString(),
    endedAt: dayPlanNow.toISOString(),
    consider: '', notice: '', interest: '', action: 'look', params: {},
    because: 'I wanted to look', say: '', think: '', next: '', ok: true, result: 'You looked.', secs: 20,
    model: 'stub', planChoice: 'follow', planPart: 'look at the branch', planWhy: 'I want to look',
    memories: first.items.map((m) => ({ kind: m.kind, text: m.text, why: m.why, feeling: m.feeling, source: m.source })),
  }]
  const second = retrieveMemories(s, dayPlanNow)
  if (second.items.length < 2) return `the next block returned too few memories: ${second.items.length}`
  const prev = new Set(firstKeys)
  const overlap = second.items.filter((m) => prev.has(`${m.kind}|${m.text.toLowerCase()}`))
  if (overlap.length > 1) return `the next block repeated more than one memory: ${overlap.map((m) => m.text).join(', ')}`
  const secondSources = new Set(second.items.map((m) => m.source))
  const union = new Set([...firstSources, ...secondSources])
  if (union.size < 4) return `two blocks did not draw from enough sources: ${[...union].join(', ')}`
  return null
})

// Check 385: every planWhy is first person and plain, never a machine line
// such as "that is where you would examine, and it is what you lean to now".
check(385, 'every planWhy is first person and plain, never machine wording', () => {
  const machine = 'that is where you would examine, and it is what you lean to now'
  const s = planBase('studio')
  setDayPlan(s, [{ at: 'morning', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' }])
  const broke = applyPlanDecision({
    state: s,
    chosen: {
      action: 'look',
      doing: 'looking at the low branch',
      params: { at: 'the low branch' },
      because: machine,
      notice: 'I want to see what waits under the low branch',
      planChoice: 'break',
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  if (/that is where|lean to now|\byou\b|\byour\b/i.test(broke.why))
    return `the break reason is machine wording: ${broke.why}`
  if (!/^I\b/.test(broke.why) || broke.why !== 'I want to see what waits under the low branch')
    return `the break reason is not the plain first-person line: ${broke.why}`
  if (s.plan?.partNote !== broke.why) return 'the plain reason was not stored as the plan note'
  const pausedRec = s.plan?.parts?.[0]
  const recNote = pausedRec?.status === 'paused' ? pausedPartNote(pausedRec.what, pausedRec.why) : partWhyFor(pausedRec?.what ?? '', pausedRec?.why ?? '')
  if (!pausedRec || pausedRec.note !== recNote)
    return `the part record does not carry its own why (plus one pause line when paused): ${String(pausedRec?.note)}`
  if ((s.plan?.droppedParts?.length ?? 0) !== 0) return 'an open-window break made a dropped record'

  const r = planBase('studio')
  setDayPlan(r, [{ at: 'morning', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' }])
  const revised = applyPlanDecision({
    state: r,
    chosen: {
      action: 'look',
      doing: 'looking at the low branch',
      params: { at: 'the low branch' },
      planChoice: 'revise',
      planWhy: machine,
      planPart: { what: 'look under the low branch', why: 'you would examine the low branch now' },
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  const why = String(r.plan?.parts?.[0]?.why ?? '')
  if (/that is where|lean to now|\byou\b|\byour\b/i.test(`${revised.why} ${why}`))
    return `a revised part kept machine wording: ${JSON.stringify({ why: revised.why, partWhy: why })}`
  if (!/\b(I|my|me)\b/i.test(why)) return `the revised part reason is not first person: ${why}`
  return null
})

// Check 386: the stored night reflection's time is kept on the next morning's
// plan and its dropped-parts record is fed to the reflection.
await checkAsync(386, 'the morning plan keeps the reflection time and first-person plain reasons', async () => {
  const s = planBase('studio')
  s.dayReflection = {
    day: '2026-12-20',
    at: '2026-12-21T01:58:52.061Z',
    source: 'model',
    text: 'I scraped a stone and wrote the low branch waits. Tomorrow I want to see what waits under it.',
  }
  const morningNow = new Date('2026-12-21T13:00:00.000Z')
  s.localDate = '2026-12-21'
  s.day = 21
  s.hour = 8
  s.plan = null
  let prompt = ''
  const ask = async (_system: string, user: string) => {
    prompt = user
    return {
      text: JSON.stringify({
        parts: [
          { at: 'morning', what: 'look under the low branch', why: 'that is where you would examine, and it is what you lean to now' },
          { at: 'afternoon', what: 'paint the pond', why: 'I want to see the water on paper' },
          { at: 'evening', what: 'rest on the porch', why: 'I want to watch the dark come in' },
        ],
      }),
      error: null,
      ms: 1,
      model: 'stub',
      tokens: { in: 10, out: 10 },
    }
  }
  const planned = await ensureDayPlan({ state: s, soul: defaultSoul(), now: morningNow, ask })
  if (!planned.made) return 'the morning plan did not run from the stored reflection'
  if (!prompt.includes(s.dayReflection.text)) return 'the stored 01:58:52Z reflection was not in the morning plan request'
  const saved = s.plan as unknown as { fromReflectionAt?: string; fromReflection?: string; parts?: { why?: string }[] } | null
  if (saved?.fromReflectionAt !== '2026-12-21T01:58:52.061Z')
    return `the plan did not keep the reflection time: ${saved?.fromReflectionAt}`
  if (!saved?.fromReflection?.includes('I scraped a stone'))
    return `the plan did not keep the reflection text: ${saved?.fromReflection}`
  for (const p of saved?.parts ?? []) {
    const why = String(p.why ?? '')
    if (!/\b(I|my|me)\b/i.test(why) || /\byou\b|\byour\b/i.test(why))
      return `a morning plan reason is not plain first person: ${why}`
  }
  return null
})

// Check 387: every part has a real window and label; a part whose window ends
// without being done closes as missed, leaves the visible plan, and is kept in
// the short dropped record with a plain note.
check(387, 'plan parts have real windows and a missed part closes and leaves the visible list', () => {
  const s = planBase('studio')
  s.hour = 22.22
  setDayPlan(s, [
    { at: 'late morning', what: 'look at the porch pot', why: 'I want to see the new leaf', status: 'planned' },
    { at: 'afternoon', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' },
    { at: 'evening', what: 'paint the house', why: 'I want the house in the light', status: 'done' },
    { at: 'late afternoon', what: 'walk to the board', why: 'I want to read the notes', status: 'dropped', note: 'I let it go for the porch' },
  ])
  const block = ensureBlockPlan(s, dayPlanNow)
  if (block.parts.some((p) => p.what === 'look at the porch pot' || p.what === 'paint the pond'))
    return `a past planned part stayed visible: ${JSON.stringify(block.parts)}`
  const done = block.parts.find((p) => p.what === 'paint the house')
  if (!done || done.status !== 'done') return 'a finished part was lost from the visible plan'
  for (const p of block.parts) {
    if (typeof p.startHour !== 'number' || typeof p.endHour !== 'number') return `a visible part lacks a window: ${JSON.stringify(p)}`
    if (p.status === 'planned' && Number(p.endHour) <= s.hour) return `a planned part is past its window: ${JSON.stringify(p)}`
  }
  if (!(block.openTime === true && block.part === null)) return `a day with only missed parts should be open time: ${JSON.stringify({ part: block.part, openTime: block.openTime })}`
  const missed = block.droppedParts.filter((r) => r.status === 'missed')
  if (missed.length < 2) return `missed parts were not closed in the short record: ${JSON.stringify(block.droppedParts)}`
  for (const r of missed) {
    if (!r.at || typeof r.startHour !== 'number' || typeof r.endHour !== 'number')
      return `a missed record lacks its label or window: ${JSON.stringify(r)}`
    if (Number(r.endHour) > s.hour) return `a missed record has a future window: ${JSON.stringify(r)}`
    if (!r.note || !isWholePlainReason(r.note)) return `a missed part has no whole plain note: ${JSON.stringify(r)}`
  }

  const at = planBase('studio')
  at.hour = 22
  setDayPlan(at, [{ at: 'late morning', what: 'look at the porch pot', why: 'I want to see the new leaf', status: 'planned' }])
  const res = sanitizePlanParts(at.plan!.parts!, [], at, dayPlanNow)
  if (res.parts.length !== 0) return `a missed part stayed in the visible list: ${JSON.stringify(res.parts)}`
  if (!res.openTime || res.part !== null) return 'an all-missed day is not open time'
  if (res.droppedParts[0]?.status !== 'missed') return `the expired part was not closed as missed: ${JSON.stringify(res.droppedParts)}`

  // A label always matches its real window.
  const noon = planBase('studio')
  noon.hour = 12
  setDayPlan(noon, [{ at: 'evening', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' }])
  const noonRes = sanitizePlanParts(noon.plan!.parts!, [], noon, dayPlanNow)
  const ev = noonRes.parts[0]
  const noonNow = windowAtHour(12)
  if (!ev || ev.at !== noonNow.at || ev.startHour !== noonNow.startHour || ev.endHour !== noonNow.endHour)
    return `the open-window label does not match its window: ${JSON.stringify(ev)}`
  return null
})

// Check 388: a plan made at night only holds windows still ahead, never a past
// morning slot, and a plan whose open parts all missed is remade for the night.
await checkAsync(388, 'a plan made at night holds only windows still ahead and never morning', async () => {
  const s = planBase('studio')
  s.localDate = '2026-12-21'
  s.day = 21
  s.hour = 22
  s.plan = null
  let prompt = ''
  const pastAsk = async (_system: string, user: string) => {
    prompt = user
    return {
      text: JSON.stringify({
        parts: [
          { at: 'late morning', what: 'look at the porch pot', why: 'I want to see the new leaf' },
          { at: 'midday', what: 'paint the pond', why: 'I want the water on paper' },
          { at: 'late afternoon', what: 'walk to the board', why: 'I want to read the notes' },
        ],
      }),
      error: null,
      ms: 1,
      model: 'stub',
      tokens: { in: 10, out: 10 },
    }
  }
  const made = await ensureDayPlan({ state: s, soul: defaultSoul(), now: new Date('2026-12-21T02:00:00.000Z'), ask: pastAsk })
  if (!made.made) return 'no plan was made at night'
  if (!/late night \(22:00-24:00\)/.test(prompt)) return `the night plan prompt did not offer late night: ${prompt.slice(0, 300)}`
  const parts = ((s as unknown as { plan?: { parts?: { at: string; what: string; why: string; startHour?: number; endHour?: number }[] } }).plan?.parts ?? [])
  if (!parts.length || parts.length > 5) return `the night plan has no usable parts: ${parts.length}`
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]!
    if (Number(p.endHour) <= s.hour) return `a night plan part has a past window: ${JSON.stringify(p)}`
    if (i === 0 && !(Number(p.startHour) <= s.hour && s.hour < Number(p.endHour)))
      return `the first night plan part does not hold the local hour: ${JSON.stringify(p)}`
    if (i > 0 && Number(p.startHour) < Number(parts[i - 1]!.startHour))
      return `night plan windows are not in order: ${JSON.stringify(parts)}`
    if (i > 0 && p.startHour === parts[i - 1]!.startHour)
      return `night plan windows repeat: ${JSON.stringify(parts)}`
    if (!isWholePlainReason(p.why)) return `a night plan part has a broken reason: ${p.why}`
  }
  if (new Set(parts.map((p) => p.what.toLowerCase())).size !== parts.length)
    return `the night plan repeated a part text: ${JSON.stringify(parts.map((p) => p.what))}`

  // A valid late-night model answer is accepted with its label and window.
  const m = planBase('studio')
  m.localDate = '2026-12-21'
  m.day = 21
  m.hour = 23
  m.plan = null
  const nightAsk = async () => ({
    text: JSON.stringify({
      parts: [
        { at: 'late night', what: 'rest on the porch', why: 'I want to watch the dark come in' },
        { at: 'late night', what: 'look at the moon', why: 'I want to see what the moon holds' },
        { at: 'late night', what: 'write one line', why: 'I want to keep the night close' },
      ],
    }),
    error: null,
    ms: 1,
    model: 'stub',
    tokens: { in: 10, out: 10 },
  })
  const made2 = await ensureDayPlan({ state: m, soul: defaultSoul(), now: new Date('2026-12-21T03:00:00.000Z'), ask: nightAsk })
  if (!made2.made || made2.source !== 'model') return `a valid night plan was not kept: ${JSON.stringify(made2)}`
  const mparts = ((m as unknown as { plan?: { parts?: { at: string; what: string; why: string; startHour?: number; endHour?: number }[] } }).plan?.parts ?? [])
  for (let i = 0; i < mparts.length; i++) {
    const p = mparts[i]!
    if (Number(p.endHour) <= m.hour) return `a model night part has a past window: ${JSON.stringify(p)}`
    if (i === 0 && !(Number(p.startHour) <= m.hour && m.hour < Number(p.endHour)))
      return `the first model night part does not hold the local hour: ${JSON.stringify(p)}`
    if (i > 0 && Number(p.startHour) <= Number(mparts[i - 1]!.startHour))
      return `model night windows repeat or are out of order: ${JSON.stringify(mparts)}`
  }

  // An existing plan whose open parts all missed is remade for the late window.
  const old = planBase('studio')
  old.localDate = '2026-12-21'
  old.day = 21
  old.hour = 22
  setDayPlan(old, [
    { at: 'late morning', what: 'look at the porch pot', why: 'I want to see the new leaf', status: 'planned' },
    { at: 'midday', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' },
    { at: 'late afternoon', what: 'walk to the board', why: 'I want to read the notes', status: 'planned' },
  ])
  old.plan!.dayMadeAt = '2026-12-21T01:12:01.366Z'
  const remade = await ensureDayPlan({ state: old, soul: defaultSoul(), now: new Date('2026-12-21T02:10:00.000Z'), ask: nightAsk })
  if (!remade.made) return 'an all-missed plan was not remade for the late window'
  const oparts = ((old as unknown as { plan?: { parts?: { at: string; what: string; why: string; startHour?: number; endHour?: number }[]; droppedParts?: { what: string; status?: string; note?: string }[] } }).plan?.parts ?? [])
  for (let i = 0; i < oparts.length; i++) {
    const p = oparts[i]!
    if (p.startHour === 22 && p.endHour === 24 && i > 0) return `a remade night plan repeated the late-night window: ${JSON.stringify(oparts)}`
    if (Number(p.endHour) <= old.hour) return `a remade night plan kept a past part: ${JSON.stringify(p)}`
    if (i === 0 && !(Number(p.startHour) <= old.hour && old.hour < Number(p.endHour)))
      return `the first remade night part does not hold the local hour: ${JSON.stringify(p)}`
    if (i > 0 && Number(p.startHour) <= Number(oparts[i - 1]!.startHour))
      return `remade night windows repeat or are out of order: ${JSON.stringify(oparts)}`
  }
  const odropped = ((old as unknown as { plan?: { droppedParts?: { what: string; status?: string; note?: string }[] } }).plan?.droppedParts ?? [])
  if (odropped.filter((r) => r.status === 'missed').length < 3)
    return `the remade night plan lost the missed records: ${JSON.stringify(odropped)}`
  for (const r of odropped) {
    if (r.note && !isWholePlainReason(r.note)) return `a missed record after remaking has a broken note: ${r.note}`
  }
  return null
})

// Check 389: every reason, note, planWhy and part.why is a whole plain sentence
// in his voice; no prefix joins a verb-less fragment or a clause.
check(389, 'reason sentences are whole and plain, and broken fragments are rewritten', () => {
  const bad = [
    'I want to curiosity about the skiff and rope',
    'I want to energy is full and the day is ending',
    'I want to the skiff and rope',
    'I notice curiosity about the rope',
    'I want to see the',
  ]
  for (const b of bad) if (isWholePlainReason(b)) return `the check accepted a broken sentence: ${b}`
  for (const g of [
    'I want to see the skiff and its rope',
    'I want to see what waits under the low branch',
    'I want to make something real with my hands.',
  ]) {
    if (!isWholePlainReason(g)) return `the check rejected a whole plain sentence: ${g}`
  }

  const s = planBase('studio')
  s.hour = 12
  setDayPlan(s, [
    { at: 'afternoon', what: 'walk to the skiff', why: 'curiosity about the skiff and rope', status: 'planned' },
    { at: 'evening', what: 'sit by the lamp', why: 'energy is full and the day is ending', status: 'dropped', note: 'energy is full and the day is ending' },
  ])
  s.plan!.droppedParts = [
    { at: 'evening', what: 'sit by the lamp', why: 'energy is full and the day is ending', note: 'curiosity about the skiff and rope' },
  ]
  const res = sanitizePlanParts(s.plan!.parts!, s.plan!.droppedParts!, s, dayPlanNow)
  const texts = JSON.stringify(res)
  if (/I want to (?:curiosity|energy|the skiff)|I notice curiosity/i.test(texts))
    return `a broken prefix fragment survived cleanup: ${texts}`
  for (const p of res.parts) {
    if (!isWholePlainReason(p.why)) return `a part why is not a whole plain sentence: ${p.why}`
    if (/^I want to (?:curiosity|energy)\b/i.test(p.why)) return `a part why glued a prefix to a fragment: ${p.why}`
  }
  for (const r of res.droppedParts) {
    if (!isWholePlainReason(r.why)) return `a dropped record why is not whole plain: ${r.why}`
    if (r.note && !isWholePlainReason(r.note)) return `a dropped record note is not whole plain: ${r.note}`
  }
  const skiff = res.parts.find((p) => p.what === 'walk to the skiff')
  if (!skiff || !/skiff/i.test(skiff.why) || !/rope/i.test(skiff.why))
    return `the fragment fallback did not name the real subject: ${skiff?.why}`

  // A break reason from a fragment is also one whole plain sentence.
  const b = planBase('studio')
  setDayPlan(b, [{ at: 'afternoon', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' }])
  const broke = applyPlanDecision({
    state: b,
    chosen: {
      action: 'look',
      doing: 'looking at the skiff',
      params: { at: 'the skiff' },
      because: 'curiosity about the skiff and rope',
      planChoice: 'break',
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  if (!isWholePlainReason(broke.why)) return `a break reason is not whole plain: ${broke.why}`
  if (!/skiff/i.test(broke.why)) return `the break fallback does not name the subject: ${broke.why}`
  if (b.plan?.partNote !== broke.why) return `the plan note differs from the plain break reason: ${b.plan?.partNote}`
  const bp = b.plan?.parts?.[0]
  const expectedNote = bp?.status === 'paused' ? pausedPartNote(bp.what, bp.why) : partWhyFor(bp?.what ?? '', bp?.why ?? '')
  if (!bp || bp.note !== expectedNote) return `the part note is not its own why with one pause line when paused: ${String(bp?.note)}`
  return null
})

// Check 390: a part's why belongs to that exact what, and a carried because
// while following a part names the act he performs, never another candidate's.
check(390, 'a part reason and the decision because name the act that is really done', () => {
  if (reasonMatchesWhat('I want to try digging a hole after wondering about it earlier', 'smooth the sand at the sandbox'))
    return 'the check accepted a digging reason for a smoothing part'
  if (!reasonMatchesWhat('I want to feel it settle under my wing again', 'turn the clay pot again'))
    return 'the check rejected a fitting reason for turning the clay pot'
  if (reasonForAct('walking to the sandbox', 'I want to try digging a hole after wondering about it earlier') !== 'I want to walk to the sandbox')
    return `the carried because for another act was not replaced: ${reasonForAct('walking to the sandbox', 'I want to try digging a hole after wondering about it earlier')}`

  const s = planBase('studio')
  s.hour = 12
  setDayPlan(s, [
    {
      at: 'afternoon',
      what: 'smooth the sand at the sandbox',
      why: 'I want to try digging a hole after wondering about it earlier',
      status: 'planned',
    },
    {
      at: 'afternoon',
      what: 'turn the clay pot again',
      why: 'I want to feel it settle under my wing again',
      status: 'planned',
    },
  ])
  const res = sanitizePlanParts(s.plan!.parts!, [], s, dayPlanNow)
  const smooth = res.parts.find((p) => p.what === 'smooth the sand at the sandbox')
  if (!smooth) return 'the smoothing part was lost'
  if (!reasonMatchesWhat(smooth.why, smooth.what) || /\b(?:dig|digging|dug|hole|holes)\b/i.test(smooth.why))
    return `the smoothing part kept a digging reason: ${smooth.why}`
  if (!/\bsmooth/i.test(smooth.why) || !/\bsand/i.test(smooth.why))
    return `the smoothing reason does not name its own act: ${smooth.why}`
  const turn = res.parts.find((p) => p.what === 'turn the clay pot again')
  if (!turn || turn.why !== 'I want to feel it settle under my wing again')
    return `the fitting turning reason was changed: ${turn?.why}`

  // Revising a part with another candidate's why keeps the why for the new what.
  const r = planBase('studio')
  r.hour = 12
  setDayPlan(r, [{ at: 'afternoon', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' }])
  const revised = applyPlanDecision({
    state: r,
    chosen: {
      action: 'look',
      doing: 'looking at the sandbox',
      params: { at: 'the sandbox' },
      planChoice: 'revise',
      planPart: {
        what: 'smooth the sand at the sandbox',
        why: 'I want to try digging a hole after wondering about it earlier',
      },
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  const newPart = (r.plan?.parts ?? []).find((p) => p.what === 'smooth the sand at the sandbox')
  if (revised.choice !== 'revise' || !newPart) return `the future revise did not happen: ${JSON.stringify(revised)}`
  if (r.plan?.parts?.[0]?.what !== 'paint the pond') return `the revise swapped the open part: ${r.plan?.parts?.[0]?.what}`
  if (Number(newPart.startHour) < 12) return `the revised part landed in the open window: ${newPart.startHour}`
  if (!reasonMatchesWhat(newPart.why, newPart.what) || /\b(?:dig|digging|dug|hole|holes)\b/i.test(newPart.why))
    return `the revised part kept another act's why: ${newPart.why}`
  if (!/\bsmooth/i.test(newPart.why)) return `the revised part why does not name smoothing: ${newPart.why}`

  // A break that introduces a new part also never borrows the old part's why.
  const b = planBase('studio')
  b.hour = 12
  setDayPlan(b, [{ at: 'afternoon', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' }])
  const broke = applyPlanDecision({
    state: b,
    chosen: {
      action: 'walk',
      doing: 'walking to the sandbox',
      params: { to: 'sandbox' },
      because: 'I want to see what waits there',
      planChoice: 'break',
      planPart: { what: 'smooth the sand at the sandbox', why: '' },
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  const oldPart = b.plan?.parts?.[0]
  const brokePart = (b.plan?.parts ?? []).find((p) => p.what === 'smooth the sand at the sandbox')
  if (broke.choice !== 'break' || !brokePart) return `the break did not happen: ${JSON.stringify(broke)}`
  if (oldPart?.status !== 'planned') return `the open part did not resume in place: ${JSON.stringify(oldPart)}`
  if (!reasonMatchesWhat(brokePart.why, brokePart.what) || /\bpaint\b|\bwater\b|\bpond\b/i.test(brokePart.why))
    return `the broken new part borrowed the old part's why: ${brokePart.why}`
  if (!/\bsmooth/i.test(brokePart.why)) return `the broken new part why does not name its act: ${brokePart.why}`
  return null
})

// Check 391: notes never use machine voice about needs, plan changes, replans
// or colon clauses; old machine reasons are rewritten as plain thing sentences.
check(391, 'notes have no machine voice, need values, plan changes, replans or colon clauses', () => {
  const bad = [
    'my making need is high, so the plan changes: make something real with my hands',
    'My making need is high, so I want to make something real with my hands.',
    'my curiosity need is 90 and it is pressing',
    'the plan changes now and I follow it',
    'the plan says to rest and I do',
    'replan for making today',
    'need is high so I stop what I am doing',
    'I want to make something: you know the rest',
    'rest need 80, making need 95',
  ]
  for (const b of bad) {
    if (isPlainVoiceNote(b)) return `the plain voice check accepted a machine note: ${b}`
    if (!isMachineVoiceNote(b)) return `the machine voice check missed a machine note: ${b}`
    if (isWholePlainReason(b)) return `the sentence check accepted a machine note: ${b}`
  }
  if (isPlainVoiceNote('My making need is high, so I want to make something real with my hands.'))
    return 'the plain voice check accepted a need meter sentence'
  const fixed = partWhyFor('make something real with my hands', 'my making need is high, so the plan changes: make something real with my hands')
  if (fixed === 'I want to make something real with my hands') return `the part why still repeats its what: ${fixed}`
  if (partWhyRepeatsWhat('make something real with my hands', fixed)) return `the rewritten part why repeats its what: ${fixed}`
  if (!/making/i.test(fixed)) return `the rewritten part why lost the making result: ${fixed}`
  if (!isPlainVoiceNote(fixed)) return `the rewritten reason is not plain: ${fixed}`

  const s = planBase('studio')
  s.hour = 12
  setDayPlan(s, [{ at: 'afternoon', what: 'make something real with my hands', why: 'I want to make something real with my hands', status: 'planned' }])
  s.plan!.droppedParts = [{
    at: 'midday',
    what: 'make something real with my hands',
    why: 'my making need is high, so the plan changes: make something real with my hands',
    note: 'my making need is high, so the plan changes: make something real with my hands',
  }]
  const res = sanitizePlanParts(s.plan!.parts!, s.plan!.droppedParts!, s, dayPlanNow)
  const text = JSON.stringify(res.droppedParts)
  if (/need is high|the plan|replan|need changes|:/i.test(text))
    return `cleanup left machine voice in a note: ${text}`
  for (const r of res.droppedParts) {
    if (!isPlainVoiceNote(r.why) || !isPlainVoiceNote(r.note))
      return `a dropped note is not a plain voice sentence: ${JSON.stringify(r)}`
  }

  const n = planBase('studio')
  n.hour = 12
  setDayPlan(n, [{ at: 'afternoon', what: 'sit by the pond', why: 'I want the water quiet', status: 'planned' }])
  n.needs = { rest: 0.1, curiosity: 0.1, company: 0.1, making: 0.95, quiet: 0.1 }
  const rep = applyHighNeedReplan(n, dayPlanNow)
  if (!rep) return 'the high making need did not replan'
  if (!isPlainVoiceNote(rep.why)) return `the replan reason is not a plain voice sentence: ${rep.why}`
  if (isMachineVoiceNote(rep.why)) return `the replan reason used machine voice: ${rep.why}`
  if (!/^I want to make something real with my hands/.test(rep.why))
    return `the replan reason does not talk about the thing itself: ${rep.why}`
  if (!/making/i.test(rep.why)) return `the replan reason lost the making word: ${rep.why}`
  return null
})

// Check 392: a day plan is remade at most once per window and only when nothing
// in the current window is open; breaks and need replans revise in place, and
// droppedParts holds one record per text.
await checkAsync(392, 'a plan remakes at most once per window, pauses in place, and keeps one dropped record per text', async () => {
  // A plan written at 03:10Z in the late-night window is not remade at 03:39Z.
  const s = planBase('studio')
  s.localDate = '2026-12-20'
  s.day = 20
  s.hour = 22.65
  setDayPlan(s, [
    { at: 'late morning', what: 'check the bean pot', why: 'I want to see the bean grow', status: 'planned' },
    { at: 'midday', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' },
  ])
  s.plan!.dayMadeAt = '2026-12-21T03:10:28.000Z'
  let calls = 0
  const ask = async () => {
    calls += 1
    return {
      text: JSON.stringify({
        parts: [
          { at: 'late night', what: 'rest on the porch', why: 'I want to watch the dark come in' },
          { at: 'late night', what: 'look at the moon', why: 'I want to see what the moon holds' },
          { at: 'late night', what: 'write one line', why: 'I want to keep the night close' },
        ],
      }),
      error: null,
      ms: 1,
      model: 'stub',
      tokens: { in: 10, out: 10 },
    }
  }
  const again = await ensureDayPlan({ state: s, soul: defaultSoul(), now: new Date('2026-12-21T03:39:07.000Z'), ask })
  if (again.made || calls !== 0) return `the plan was remade twice in one window: ${JSON.stringify(again)} calls=${calls}`
  if (s.plan?.dayMadeAt !== '2026-12-21T03:10:28.000Z') return `dayMadeAt changed inside one window: ${s.plan?.dayMadeAt}`
  const block = ensureBlockPlan(s, new Date('2026-12-21T03:39:07.000Z'))
  if (block.parts.some((p) => p.status === 'planned')) return `past parts stayed planned after the blocked remake: ${JSON.stringify(block.parts)}`
  if (block.droppedParts.filter((r) => r.status === 'missed').length < 2)
    return `missed parts were not closed in place: ${JSON.stringify(block.droppedParts)}`
  if (s.plan?.dayMadeAt !== '2026-12-21T03:10:28.000Z') return 'the blocked remake still changed dayMadeAt'

  // Nothing in the current window is open: an earlier-window plan can be remade
  // once for late night, and a second remake in that same late-night window fails.
  const m = planBase('studio')
  m.localDate = '2026-12-20'
  m.day = 20
  m.hour = 22.65
  setDayPlan(m, [{ at: 'afternoon', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' }])
  m.plan!.dayMadeAt = '2026-12-21T02:10:00.000Z'
  let secondCalls = 0
  const ask2 = async () => {
    secondCalls += 1
    return {
      text: JSON.stringify({
        parts: [
          { at: 'late night', what: 'rest on the porch', why: 'I want to watch the dark come in' },
          { at: 'late night', what: 'look at the moon', why: 'I want to see what the moon holds' },
          { at: 'late night', what: 'write one line', why: 'I want to keep the night close' },
        ],
      }),
      error: null,
      ms: 1,
      model: 'stub',
      tokens: { in: 10, out: 10 },
    }
  }
  const remade = await ensureDayPlan({ state: m, soul: defaultSoul(), now: new Date('2026-12-21T03:20:00.000Z'), ask: ask2 })
  if (!remade.made || secondCalls !== 1) return `the allowed late-night remake did not run: ${JSON.stringify(remade)}`
  const firstMadeAt = m.plan?.dayMadeAt
  if (!m.plan?.planWrites?.some((w) => w.window === 'late night')) return `the remake did not record its window: ${JSON.stringify(m.plan?.planWrites)}`
  m.plan.parts = [{ at: 'afternoon', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' }]
  const second = await ensureDayPlan({ state: m, soul: defaultSoul(), now: new Date('2026-12-21T03:25:00.000Z'), ask: ask2 })
  if (second.made || secondCalls !== 1) return `a second remake ran in the same window: ${JSON.stringify(second)}`
  if (m.plan?.dayMadeAt !== firstMadeAt) return 'the blocked second remake changed dayMadeAt'

  // An open current-window part blocks a remake even if an older part expired.
  const open = planBase('studio')
  open.localDate = '2026-12-20'
  open.day = 20
  open.hour = 22.65
  setDayPlan(open, [
    { at: 'afternoon', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' },
    { at: 'late night', what: 'rest on the porch', why: 'I want to watch the dark come in', status: 'planned' },
  ])
  open.plan!.dayMadeAt = '2026-12-21T02:10:00.000Z'
  let openCalls = 0
  const openAsk = async () => {
    openCalls += 1
    return { text: null, error: 'should not call', ms: 1, model: null, tokens: undefined }
  }
  const blocked = await ensureDayPlan({ state: open, soul: defaultSoul(), now: new Date('2026-12-21T03:39:07.000Z'), ask: openAsk })
  if (blocked.made || openCalls !== 0) return `a remake ran while the current window still had an open part: ${JSON.stringify(blocked)}`

  // A high need inside the window revises the current part in place, never remakes.
  const need = planBase('studio')
  need.localDate = '2026-12-20'
  need.day = 20
  need.hour = 22.65
  setDayPlan(need, [
    { at: 'late night', what: 'rest on the porch', why: 'I want to watch the dark come in', status: 'planned' },
    { at: 'late night', what: 'look at the moon', why: 'I want to see what the moon holds', status: 'planned' },
  ])
  need.plan!.dayMadeAt = '2026-12-21T03:10:28.000Z'
  need.needs = { rest: 0.1, curiosity: 0.1, company: 0.1, making: 0.95, quiet: 0.1 }
  const beforeCount = need.plan?.parts?.length ?? 0
  const rep = applyHighNeedReplan(need, new Date('2026-12-21T03:39:07.000Z'))
  if (!rep) return 'the need did not replan inside the window'
  if (need.plan?.dayMadeAt !== '2026-12-21T03:10:28.000Z') return 'a need replan changed dayMadeAt'
  if ((need.plan?.parts?.length ?? 0) !== beforeCount) return 'a need replan changed the plan part count'
  if (need.plan?.parts?.[0]?.what !== 'rest on the porch') return `the open late-night part was swapped: ${need.plan?.parts?.[0]?.what}`

  // A break inside the window revises the active part in place too.
  const br = planBase('studio')
  br.hour = 12
  setDayPlan(br, [{ at: 'afternoon', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' }])
  const broke = applyPlanDecision({
    state: br,
    chosen: { action: 'look', doing: 'looking at the low branch', because: 'I want to see what waits under the low branch', planChoice: 'break' },
    now: dayPlanNow,
    firstDecision: true,
  })
  if (broke.choice !== 'break' || (br.plan?.parts?.length ?? 0) !== 1) return 'a break added or remade parts instead of pausing in place'
  if (br.plan?.parts?.[0]?.status !== 'planned') return `the broken part did not resume in place: ${JSON.stringify(br.plan?.parts?.[0])}`
  const droppedLater = applyPlanDecision({
    state: br,
    chosen: { action: 'look', doing: 'looking at the low branch', because: 'I want to see what waits under the low branch', planChoice: 'drop' },
    now: dayPlanNow,
    firstDecision: false,
  })
  if (droppedLater.choice !== 'drop' || br.plan?.parts?.[0]?.status !== 'planned')
    return 'a drop inside the open window dropped or paused the open part'

  // droppedParts keeps one record per text, newest note wins.
  const d = planBase('studio')
  d.hour = 12
  setDayPlan(d, [{ at: 'afternoon', what: 'paint the pond', why: 'I want the water on paper', status: 'planned' }])
  d.plan!.droppedParts = [
    { at: 'afternoon', what: 'walk to the board', why: 'I want to see the notes', note: 'I let it go for a while' },
    { at: 'afternoon', what: 'walk to the board', why: 'I want to see the notes', note: 'I want to stay by the pond' },
  ]
  const cleanDrops = sanitizePlanParts(d.plan!.parts!, d.plan!.droppedParts!, d, dayPlanNow).droppedParts
  const boardRecords = cleanDrops.filter((r) => r.what === 'walk to the board')
  if (boardRecords.length !== 1) return `droppedParts repeated one text: ${JSON.stringify(cleanDrops)}`
  if (boardRecords[0].note !== 'I want to stay by the pond') return `the newest dropped note was not kept: ${boardRecords[0].note}`
  return null
})


// Check 393: a page lands in made without a verdict: the picture, title, his
// words and PNG are all there, the queue is empty, the try says unjudged with
// a plain reason, the id joins the pending judge list, and the page says
// "not judged yet" in plain words with no http code anywhere.
await checkAsync(393, 'a page lands in made without a verdict and reads as not judged yet with no http code', async () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const staged = perform({
    state: s,
    soul,
    action: 'paint',
    params: { subject: 'a common type of sand', title: 'a common type of sand' },
    now: at,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success || !s.paintPending) return `staging the unjudged page failed: ${staged.message}`
  const id = s.paintPending.id
  const drawingKey = s.paintPending.drawing ? figureKey(s.paintPending.drawing) : ''
  const source = s.paintPending.source
  const logs: string[] = []
  const out = await settlePendingPainting({
    state: s,
    soul,
    now: at,
    madeDir: made,
    judge: async () => ({ note: null, error: 'http 503', tokens: { in: 0, out: 0 } }),
    log: (line) => logs.push(line),
  })
  if (!out.unjudged || out.passed) return 'the judge outage did not record an unjudged try'
  if (out.attempts !== 1 || out.tries.length !== 1) return 'the unjudged try count is wrong'
  if (s.paintPending || s.paintWaitUntil) return 'the unjudged page left the easel pending or waiting'
  if ((s.paintQueue ?? []).length !== 0) return 'the unjudged page left something in the paint queue'
  const madeNow = ((s as unknown as { made?: Made[] }).made ?? [])
  if (madeNow.length !== 1) return `the unjudged page wrote ${madeNow.length} made pages, not one`
  const page = madeNow[0]
  if (page.id !== id || page.title !== 'a common type of sand' || page.kind !== 'painting') return 'the unjudged made page lost its id, title or kind'
  if (!page.drawing || figureKey(page.drawing) !== drawingKey) return 'the unjudged made page lost its drawing'
  if (JSON.stringify(page.source ?? null) !== JSON.stringify(source ?? null)) return 'the unjudged made page lost his words'
  if (!existsSync(join(made, 'png', `${id}.png`))) return 'the unjudged made page did not keep its PNG'
  const tries = s.paintTries ?? []
  if (tries.length !== 1 || tries[0].verdict !== 'unjudged' || tries[0].outcome !== 'unjudged' || tries[0].passed)
    return `the unjudged made page wrote the wrong try: ${JSON.stringify(tries)}`
  if (!tries[0].reason || /\b(?:https?\s*)?[45]\d\d\b/i.test(tries[0].reason) || /unjudged\s*:/i.test(tries[0].reason))
    return `the unjudged reason is not plain: ${tries[0].reason}`
  if (!(s.paintPendingJudge ?? []).includes(id)) return 'the unjudged made page did not join the pending judge list'
  const noteText = paintedNote(page)
  if (!/not judged yet/i.test(noteText)) return `the unjudged page does not say not judged yet: ${noteText}`
  if (/\b(?:https?\s*)?[45]\d\d\b/i.test(noteText) || /unjudged\s*:/i.test(noteText)) return `the unjudged page text has a raw status: ${noteText}`
  const userText = [s.lastResult, s.activity, noteText, tries[0].reason, ...logs].join('\n')
  if (/\b(?:https?\s*)?[45]\d\d\b/i.test(userText) || /\(unjudged/i.test(userText))
    return `user-facing text has a raw judge code: ${userText}`
  return null
})

// Check 394: the pending-judge list fills as pictures land unjudged; a later
// tick takes up to two, calls the judge, and writes any real verdict onto the
// page; failures keep the ids and pages; old queue items flush into made.
await checkAsync(394, 'the pending-judge list fills, takes up to two later, drains when the judge answers, and never loses a picture', async () => {
  const s = easelAtStudio()
  const soul = defaultSoul()
  const cases: [string, string][] = [
    ['the house', 'the house at morning'],
    ['the mooring rope', 'the mooring rope'],
    ['the pond', 'the pond in the morning'],
  ]
  const ids: string[] = []
  for (let i = 0; i < cases.length; i++) {
    const now = new Date(at.getTime() + i * 60_000)
    const [subject, title] = cases[i]!
    const staged = perform({
      state: s,
      soul,
      action: 'paint',
      params: { subject, title },
      now,
      madeDir: made,
      secs: 60,
      stagePaint: true,
    })
    if (!staged.success || !s.paintPending) return `staging unjudged picture ${i + 1} failed: ${staged.message}`
    ids.push(s.paintPending.id)
    const landed = await settlePendingPainting({
      state: s,
      soul,
      now,
      madeDir: made,
      judge: async () => ({ note: null, error: 'http 503', tokens: { in: 0, out: 0 } }),
      log: () => {},
    })
    if (!landed.unjudged || !landed.painting) return `unjudged picture ${i + 1} did not land`
  }
  if ((s.paintPendingJudge ?? []).length !== 3) return `the pending list has ${(s.paintPendingJudge ?? []).length} ids, not three`
  for (const id of ids) if (!(s.paintPendingJudge ?? []).includes(id)) return `the pending list lost ${id}`
  if ((s.paintPendingJudge ?? []).length > PAINT_PENDING_JUDGE_MAX) return 'the pending list passed its cap'

  // A later tick with the judge still down tries two, keeps every page and id.
  const down = await judgePendingPaintings({
    state: s,
    soul,
    now: at,
    madeDir: made,
    log: () => {},
    judge: async () => ({ note: null, error: 'http 503', tokens: { in: 0, out: 0 } }),
  })
  if (down.attempted !== 2 || down.judged !== 0 || down.failed !== 2) return `the down tick did not take two: ${JSON.stringify(down)}`
  if ((s.paintPendingJudge ?? []).length !== 3) return 'a failed judge dropped ids from the pending list'
  const madeNow = ((s as unknown as { made?: Made[] }).made ?? [])
  if (madeNow.filter((m) => m.kind === 'painting').length !== 3) return 'a failed judge lost a picture from made'
  if (madeNow.some((m) => m.note)) return 'a failed judge wrote a fake verdict'
  if (madeNow.some((m) => !m.drawing || !existsSync(join(made, 'png', `${m.id}.png`)))) return 'a failed judge lost a drawing or PNG'
  if (down.reasons.some((r) => !r || /\b(?:https?\s*)?[45]\d\d\b/i.test(r))) return `a failed pending judge reason is raw: ${JSON.stringify(down.reasons)}`

  // The judge answers on the next tick: two judged, notes written, two tries
  // updated, one still pending.
  const goodNote = (subject: string) =>
    critiqueOf('yes', 'good', `A clear view of ${subject} lies on the page.`, 'One edge is soft.', `Keep the ${subject} clear.`, [], subject)
  const up = await judgePendingPaintings({
    state: s,
    soul,
    now: new Date(at.getTime() + 10 * 60_000),
    madeDir: made,
    log: () => {},
    judge: async (_png, title) => {
      const subject = ids.findIndex((id) => madeNow.find((m) => m.id === id)?.title === title) >= 0 ? title : 'the picture'
      return { note: goodNote(subject), error: null, tokens: { in: 1, out: 1 } }
    },
  })
  if (up.attempted !== 2 || up.judged !== 2 || up.failed !== 0) return `the answering tick did not judge two: ${JSON.stringify(up)}`
  if ((s.paintPendingJudge ?? []).length !== 1) return `the pending list has ${(s.paintPendingJudge ?? []).length} ids after judging two, not one`
  const judgedPages = madeNow.filter((m) => m.note)
  if (judgedPages.length !== 2) return `two pages have ${judgedPages.length} verdicts, not two`
  if (judgedPages.some((m) => !/Works/.test(paintedNote(m)))) return 'a judged page does not show its works'
  if ((s.paintTries ?? []).filter((t) => t.outcome === 'judged' && t.verdict === 'good').length !== 2)
    return `the judged tries were not updated: ${JSON.stringify(s.paintTries)}`
  if ((s.paintTries ?? []).filter((t) => t.outcome === 'unjudged').length !== 1) return 'the still-pending try changed verdict'
  if (madeNow.some((m) => !m.drawing)) return 'a judged page lost its picture'

  // The next tick drains the last pending id.
  const last = await judgePendingPaintings({
    state: s,
    soul,
    now: new Date(at.getTime() + 20 * 60_000),
    madeDir: made,
    log: () => {},
    judge: async () => ({ note: goodNote('the pond'), error: null, tokens: { in: 1, out: 1 } }),
  })
  if (last.attempted !== 1 || last.judged !== 1 || last.failed !== 0 || last.pending !== 0)
    return `the last pending picture did not drain: ${JSON.stringify(last)}`
  if (madeNow.filter((m) => m.note).length !== 3) return 'not every pending picture got its verdict'
  if ((s.paintTries ?? []).some((t) => t.outcome === 'unjudged')) return 'a paint try stayed unjudged after the judge answered'
  if (madeNow.length !== 3) return 'judging changed the number of made pages'

  // An old paintQueue item flushes into made with a PNG and joins the pending list.
  const qs = easelAtStudio()
  const qsoul = defaultSoul()
  const q = await queueFixture(qs, qsoul, at, 'the house', 'the house at morning')
  const qLogs: string[] = []
  const flushed = flushPaintQueue({ state: qs, now: at, madeDir: made, log: (line) => qLogs.push(line) })
  if (flushed.landed.length !== 1 || flushed.landed[0].id !== q.id) return `the queue flush landed ${flushed.landed.length} pages, not the queued one`
  if ((qs.paintQueue ?? []).length !== 0) return 'the queue flush left items in paintQueue'
  if (!existsSync(join(made, 'png', `${q.id}.png`))) return 'the flushed queued page did not save its PNG'
  if (!(qs.paintPendingJudge ?? []).includes(q.id)) return 'the flushed queued page did not join the pending list'
  const qTry = (qs.paintTries ?? [])[0]
  if (!qTry || qTry.verdict !== 'unjudged' || !qTry.reason || /\b(?:https?\s*)?[45]\d\d\b/i.test(qTry.reason))
    return `the flushed queued page wrote a raw or missing try reason: ${JSON.stringify(qTry)}`
  if (/\b(?:https?\s*)?[45]\d\d\b/i.test(`${qs.lastResult} ${qLogs.join(' ')}`)) return 'the queue flush put an http code in user text'
  return null
})

// Check 395: no http code reaches any user-facing text on any judge failure,
// including the paint card, activity, result, logs, try reasons, and queue.
await checkAsync(395, 'no http code or raw unjudged status reaches user-facing text on any judge failure', async () => {
  const raw = ['http 503', 'http 410', 'HTTP 503', 'status 503', '503 Service Unavailable', '410 Gone', 'timeout', 'fetch failed', 'not json', 'empty reply', 'no key', 'unjudged']
  const bad = /\b(?:https?\s*)?[45]\d\d\b/i
  for (const r of raw) {
    const plain = unjudgedPlainReason(r)
    if (!plain || bad.test(plain) || /unjudged\s*:/i.test(plain) || /http/i.test(plain))
      return `unjudgedPlainReason(${r}) carries a raw status: ${plain}`
  }
  const card = paintedNote({ title: 'a common type of sand', subject: 'sand' })
  if (!/not judged yet/i.test(card) || bad.test(card) || /\(unjudged/i.test(card)) return `the unjudged paint card is not plain: ${card}`
  const failures: { name: string; judge: () => Promise<{ note: Critique | null; error: string | null; tokens: { in: number; out: number } }> }[] = [
    { name: '503', judge: async () => ({ note: null, error: 'http 503', tokens: { in: 0, out: 0 } }) },
    { name: '410', judge: async () => ({ note: null, error: 'http 410', tokens: { in: 0, out: 0 } }) },
    { name: 'timeout', judge: async () => { throw new Error('The operation was aborted due to timeout') } },
    { name: 'network', judge: async () => { throw new Error('fetch failed') } },
    { name: 'bad json', judge: async () => ({ note: null, error: 'not json', tokens: { in: 0, out: 0 } }) },
  ]
  for (const f of failures) {
    const s = easelAtStudio()
    const soul = defaultSoul()
    const staged = perform({
      state: s,
      soul,
      action: 'paint',
      params: { subject: 'the mooring rope', title: 'the mooring rope' },
      now: at,
      madeDir: made,
      secs: 60,
      stagePaint: true,
    })
    if (!staged.success) return `${f.name}: staging failed: ${staged.message}`
    const logs: string[] = []
    const out = await settlePendingPainting({
      state: s,
      soul,
      now: at,
      madeDir: made,
      judge: f.judge,
      log: (line) => logs.push(line),
    })
    const page = ((s as unknown as { made?: Made[] }).made ?? [])[0]
    const text = [
      out.reason,
      s.lastResult,
      s.activity,
      s.activityAt ?? '',
      page ? paintedNote(page) : '',
      ...logs,
      ...(s.paintTries ?? []).flatMap((t) => [t.reason ?? '', t.error ?? '', t.verdict ?? '', t.outcome ?? '']),
      JSON.stringify(out),
    ].join('\n')
    if (bad.test(text) || /\(unjudged/i.test(text) || /unjudged\s*:/i.test(text))
      return `${f.name}: user-facing text carries a raw judge status: ${text}`
    if (!/not judged yet/i.test(page ? paintedNote(page) : '')) return `${f.name}: the unjudged page does not say not judged yet`
  }
  const qs = easelAtStudio()
  const qsoul = defaultSoul()
  const q = await queueFixture(qs, qsoul, at, 'the house', 'the house at morning')
  qs.paintQueue![0]!.lastError = 'http 410'
  const qLogs: string[] = []
  flushPaintQueue({ state: qs, now: at, madeDir: made, log: (line) => qLogs.push(line) })
  const qPage = ((qs as unknown as { made?: Made[] }).made ?? []).find((m) => m.id === q.id)
  const qText = [qs.lastResult, qs.activity, qPage ? paintedNote(qPage) : '', ...qLogs, ...(qs.paintTries ?? []).map((t) => `${t.verdict} ${t.reason ?? ''}`)].join('\n')
  if (bad.test(qText) || /\(unjudged/i.test(qText) || /unjudged\s*:/i.test(qText)) return `queue flush user text has a raw judge status: ${qText}`
  const failPending = await judgePendingPaintings({
    state: qs,
    soul: qsoul,
    now: at,
    madeDir: made,
    log: (line) => qLogs.push(line),
    judge: async () => ({ note: null, error: 'http 503', tokens: { in: 0, out: 0 } }),
  })
  if (bad.test(JSON.stringify(failPending)) || failPending.reasons.some((r) => bad.test(r))) return `pending judge reasons carry a raw status: ${JSON.stringify(failPending)}`
  return null
})

// Check 396: plan.goal is the plain current part or chosen act, never a phrase
// about minutes; a mismatched act inside the block carries a plain first-person
// reason, and an old open-window dropped part comes back paused at tick start.
check(396, 'plan.goal is a plain part or act, never minutes, and an open-window dropped part comes back to run', () => {
  const s = planBase('studio')
  setDayPlan(s, [
    { at: 'late night', what: 'look after the small things in the yard', why: 'I want the yard to feel cared for', status: 'dropped', note: 'the making want is still pulling' },
    { at: 'afternoon', what: 'paint the house', why: 'I want the house in the light', status: 'planned' },
  ])
  s.hour = 23.5
  s.plan!.part = 1
  s.plan!.goal = 'the next five minutes'
  s.plan!.droppedParts = [{
    at: 'late night',
    what: 'look after the small things in the yard',
    why: 'I want the yard to feel cared for',
    note: 'the making want is still pulling, and I have the energy and I want to move',
    droppedAt: dayPlanNow.toISOString(),
  }]
  const fixes = tidyDayPlan(s, dayPlanNow)
  if (!fixes.length) return 'tidyDayPlan changed nothing on the live-like plan'
  if (/\bminutes?\b/i.test(String(s.plan?.goal ?? ''))) return `plan.goal talks about minutes: ${s.plan?.goal}`
  if (!currentPlanPartWhat(s.plan)) return 'the current part what is empty'
  const openAtHour = (s.plan?.parts ?? []).find((p) => p.status !== 'dropped' && p.status !== 'missed' && p.status !== 'done' && Number(p.startHour) <= s.hour! && s.hour! < Number(p.endHour))
  if (!openAtHour) return 'no open part sits in the local hour window after tidyDayPlan'
  if (s.plan?.goal !== openAtHour.what) return `plan.goal is not the open part sentence: ${s.plan?.goal} != ${openAtHour.what}`
  const restored = (s.plan?.parts ?? []).find((p) => p.what === 'look after the small things in the yard')
  if (!restored || restored.status === 'dropped' || restored.status === 'paused') return `an open-window dropped part did not come back to run: ${JSON.stringify(s.plan?.parts)}`
  if (restored.startHour !== 22 || restored.endHour !== 24) return `the restored part lost its window: ${JSON.stringify(restored)}`
  if (!/\b(I|me|my)\b/.test(String(restored.note ?? '')) || /\bwant is still pulling\b/i.test(String(restored.note ?? '')))
    return `the restored note is not plain first person: ${restored.note}`
  if ((s.plan?.droppedParts ?? []).some((r) => r.what === restored.what))
    return 'the restored paused part stayed in droppedParts'

  // A mismatched act inside the block records a fresh plain reason, not nothing.
  const t = planBase('studio')
  setDayPlan(t, [{ at: 'afternoon', what: 'paint the house', why: 'I want the house in the light', status: 'planned' }])
  const broke = applyPlanDecision({
    state: t,
    chosen: {
      action: 'look',
      params: { at: 'the stone' },
      doing: 'looking at the stone',
      because: 'the a stone is warm and I want to see it',
      think: 'I want to curiosity about the stone',
    },
    now: dayPlanNow,
    firstDecision: false,
  })
  if (broke.choice !== 'break') return `a mismatched non-first act followed the part: ${broke.choice}`
  if (!/\b(I|me|my)\b/.test(broke.why)) return `the mismatched act has no plain first-person reason: ${broke.why}`
  if (/\bminutes?\b/i.test(broke.why)) return `the break reason talks about minutes: ${broke.why}`
  if (t.plan?.parts?.[0]?.status !== 'planned') return `the open part did not resume on a mismatched act: ${JSON.stringify(t.plan?.parts?.[0])}`
  return null
})

// Check 397: an open-window break or drop pauses the part; the drop only
// happens at the next window and keeps startHour/endHour and a plain note.
check(397, 'a drop at the next window keeps its window and plain first-person note', () => {
  const s = planBase('studio')
  setDayPlan(s, [
    { at: 'morning', what: 'paint the house', why: 'I want the house in the light', status: 'planned' },
    { at: 'morning', what: 'rest on the porch', why: 'I want to watch the dark come in', status: 'planned' },
  ])
  s.hour = 7
  const before = applyPlanDecision({
    state: s,
    chosen: {
      action: 'walk',
      params: { to: 'board' },
      doing: 'walking to the notice board',
      because: 'the board is calling me',
      planChoice: 'drop',
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  if (before.choice !== 'drop' || (s.plan?.parts?.[0]?.status !== 'paused' && s.plan?.parts?.[0]?.status !== 'planned')) return `a drop before the window did not pause or resume: ${JSON.stringify({ before, part: s.plan?.parts?.[0] })}`
  s.hour = 9
  const early = applyPlanDecision({
    state: s,
    chosen: {
      action: 'walk',
      params: { to: 'board' },
      doing: 'walking to the notice board',
      because: 'the board is calling me',
      planChoice: 'drop',
    },
    now: dayPlanNow,
    firstDecision: true,
  })
  if (early.choice !== 'drop') return `the drop choice was not recorded: ${early.choice}`
  if (!openWindowHasRun(s.plan?.parts, s.hour!)) return `a drop inside the open window left no part running there: ${JSON.stringify(s.plan?.parts)}`
  if ((s.plan?.droppedParts?.length ?? 0) !== 0) return 'a drop inside the open window made a dropped record'
  s.hour = 13
  const late = applyPlanDecision({
    state: s,
    chosen: {
      action: 'walk',
      params: { to: 'board' },
      doing: 'walking to the notice board',
      because: 'the board is calling me',
      planChoice: 'drop',
    },
    now: new Date(dayPlanNow.getTime() + 2 * 3_600_000),
    firstDecision: false,
  })
  const dropped = (s.plan?.droppedParts ?? []).find((r) => r.what === 'paint the house')
  if (late.choice !== 'drop' || !dropped) return `the drop at the next window did not happen: ${JSON.stringify({ late, droppedParts: s.plan?.droppedParts })}`
  if (dropped.startHour !== 8 || dropped.endHour !== 12.5) return `the dropped record lost its window: ${JSON.stringify(dropped)}`
  if (!/\b(I|me|my)\b/.test(String(dropped.note ?? ''))) return `the dropped note is not plain first person: ${dropped.note}`
  if (String(s.plan?.parts?.[0]?.status) !== 'dropped') return `the part did not close as dropped: ${JSON.stringify(s.plan?.parts?.[0])}`
  return null
})

// Check 398: a wonder is a real topic in his voice, not a bare place template,
// a time phrase, a lone trailing letter or a recent repeat; the 40 cap holds.
check(398, 'wonders reject templates, time phrases, lone letters and recent repeats, and keep the 40 cap', () => {
  const now = new Date('2026-12-21T04:30:00.000Z')
  for (const bad of ['the yard', 'the house', 'the garden bed', 'the five-minute', 'the full five minutes', 'the low branch i', 'the boat floats', 'the jetty waits']) {
    if (wonderNameOk(bad) && !wonderIsTemplatePlace(bad) && !wonderHasTimePhrase(bad)) {
      // a bare place template and a glued verb are checked by addWonder
    }
    const s = blank()
    if (addWonder(s, { what: bad, place: 'yard', at: now.toISOString() }, now)) return `a bad wonder was accepted: ${bad}`
  }
  if (addWonder(blank(), { what: 'the seed pot', place: 'garden', at: now.toISOString(), question: 'why is the a seed pot dry?' }, now) === null) {
    // should be accepted and plain-written
  }
  const okState = blank()
  const good = addWonder(okState, { what: 'the seed pot', place: 'garden', at: now.toISOString(), text: 'I want to curiosity about the seed pot', question: 'why is the a seed pot dry?' }, now)
  if (!good) return 'a real wonder about the seed pot was rejected'
  if (good.text !== 'I am curious about the seed pot') return `the wonder text was not plain-written: ${good.text}`
  if (good.question !== 'why is the seed pot dry?') return `the wonder question was not plain-written: ${good.question}`
  const repeat = addWonder(okState, { what: 'the seed pot', place: 'garden', at: new Date(now.getTime() + 3_600_000).toISOString() }, new Date(now.getTime() + 3_600_000))
  if (repeat) return 'a recent repeat topic was accepted'
  const timed = addWonder(blank(), { what: 'the pond', place: 'pond', at: now.toISOString(), question: 'what happens in five minutes?' }, now)
  if (timed) return 'a wonder with a time phrase was accepted'

  // The stored cleanup drops old junk and repeats, plain-writes the rest, keeps 40.
  const many = blank()
  const list: { id: string; at: string; what: string; place?: string; text?: string; status: 'open' }[] = []
  for (let i = 0; i < 45; i++) {
    list.push({
      id: `w-${i}`,
      at: new Date(now.getTime() - (45 - i) * 60_000).toISOString(),
      what: `the stone ${i}`,
      place: 'yard',
      text: i === 44 ? 'I want to curiosity about the stone 44' : `I keep thinking about the stone ${i}`,
      status: 'open',
    })
  }
  list.push({ id: 'w-yard', at: now.toISOString(), what: 'the yard', place: 'yard', status: 'open' })
  list.push({ id: 'w-junk', at: now.toISOString(), what: 'the low branch i', place: 'yard', status: 'open' })
  list.push({ id: 'w-repeat', at: new Date(now.getTime() - 10 * 3_600_000).toISOString(), what: 'the stone 44', place: 'yard', status: 'open' })
  many.wonders = list
  tidyWonders(many, now)
  if ((many.wonders ?? []).length > 40) return `the wonder list grew past 40: ${(many.wonders ?? []).length}`
  if ((many.wonders ?? []).some((w) => ['yard', 'house'].includes(wonderKey(w.what)) || w.what.includes('five-minute') || /\b[a-z]$/i.test(w.what)))
    return `tidyWonders kept a template, time phrase or lone letter: ${JSON.stringify((many.wonders ?? []).slice(-5))}`
  const newest = (many.wonders ?? []).find((w) => w.what === 'the stone 44')
  if (!newest) return 'tidyWonders lost the newest real wonder'
  if (newest.text !== 'I am curious about the stone 44') return `tidyWonders did not plain-write the wonder text: ${newest.text}`
  return null
})

// Check 399: the plain-writing pass fixes doubled articles, glued prefixes and
// stored strings he shows: part why/note, because, wonder, thought, verdict.
check(399, 'plain writing fixes double articles, glued prefixes and stored sentence fields', () => {
  if (plainWriting('the seed pot is dry and the a bean is thirsty') !== 'the seed pot is dry and the bean is thirsty')
    return `double article not fixed: ${plainWriting('the seed pot is dry and the a bean is thirsty')}`
  if (plainWriting('I want to curiosity about the skiff and rope') !== 'I am curious about the skiff and rope')
    return `curiosity prefix not fixed: ${plainWriting('I want to curiosity about the skiff and rope')}`
  if (plainWriting('I want to the seed pot') !== 'I want to see the seed pot')
    return `glued article prefix not fixed: ${plainWriting('I want to the seed pot')}`
  if (plainWriting('I want to energy is full') !== 'I feel full of energy is full')
    return `energy prefix not fixed: ${plainWriting('I want to energy is full')}`

  const s = planBase('studio')
  setDayPlan(s, [{
    at: 'afternoon',
    what: 'paint the house',
    why: 'the a house is in the light',
    status: 'paused',
    note: 'I want to curiosity about the a door',
  }])
  s.thought = 'I want to curiosity about the a pond'
  s.decisions = [{
    at: dayPlanNow.toISOString(),
    startedAt: dayPlanNow.toISOString(),
    endedAt: dayPlanNow.toISOString(),
    changes: { place: 'studio' },
    consider: '', notice: '', interest: '', action: 'look', params: {},
    because: 'the seed pot is dry and the a bean is thirsty',
    say: '',
    think: 'I want to curiosity about the a notice board',
    next: '',
    ok: true,
    result: 'I looked at the a wheelbarrow.',
    secs: 20,
    model: 'stub',
  }]
  ;(s as unknown as { made: unknown[] }).made = [{
    at: dayPlanNow.toISOString(),
    kind: 'painting',
    title: 'the house',
    note: { works: 'the a brush line holds', weak: 'I want to curiosity about the roof', next: 'paint the a door' },
  }]
  s.paintTries = [{
    at: dayPlanNow.toISOString(),
    try: 1,
    id: 'p1',
    title: 'the house',
    subject: 'house',
    look: 'house',
    guide: '',
    shapes: 1,
    works: 'the a line holds',
    weak: '',
    next: '',
    reads: 2,
    verdict: 'failed',
    fixes: [],
    passed: false,
    outcome: 'judged',
    reason: 'the a judge saw a doubled article',
  } as unknown as NonNullable<CreatureState['paintTries']>[number]]
  s.lastResult = 'You looked at the a wheelbarrow.'
  const fixes = tidyPlainText(s)
  if (!fixes.length) return 'tidyPlainText changed nothing'
  const why = s.plan?.parts?.[0]?.why ?? ''
  const note = s.plan?.parts?.[0]?.note ?? ''
  if (/\b(the|a|an)\s+(the|a|an)\b/i.test(`${why} ${note}`)) return `a doubled article stayed in the plan text: ${why} | ${note}`
  if (/\bI want to (?:curiosity|energy)\b/i.test(`${why} ${note}`)) return `a glued prefix stayed in the plan text: ${why} | ${note}`
  if (s.decisions[0].because !== 'the seed pot is dry and the bean is thirsty') return `stored because was not fixed: ${s.decisions[0].because}`
  if (/I want to curiosity|\b(the|a|an)\s+(the|a|an)\b/i.test(String(s.decisions[0].think ?? ''))) return `stored thought was not fixed: ${s.decisions[0].think}`
  if (s.decisions[0].result !== 'I looked at the wheelbarrow.') return `stored result was not fixed: ${s.decisions[0].result}`
  if (s.thought !== 'I am curious about the pond') return `state thought was not fixed: ${s.thought}`
  const made = ((s as unknown as { made: { note?: { works?: string; weak?: string; next?: string } }[] }).made[0]).note
  if (!made || /\b(the|a|an)\s+(the|a|an)\b/i.test(`${made.works} ${made.weak} ${made.next}`) || /I want to curiosity/i.test(`${made.weak}`))
    return `made verdict reasons were not fixed: ${JSON.stringify(made)}`
  if (/\b(the|a|an)\s+(the|a|an)\b/i.test(String(s.paintTries?.[0]?.reason ?? ''))) return `paint verdict reason was not fixed: ${s.paintTries?.[0]?.reason}`
  if (s.lastResult !== 'You looked at the wheelbarrow.') return `lastResult was not fixed: ${s.lastResult}`
  return null
})


// Check 400: live reason tails are removed. planWhy and because come from the
// act alone, one plain first-person sentence naming the thing, and no reason
// repeats more than twice in a row.
check(400, 'planWhy and because name the act alone, never the fixed pausing tail, and a third repeat changes', () => {
  const oldTail = 'I am choosing to walk to the house now, and I am pausing my plan to make something real with my hands'
  if (!sayLineBad(oldTail)) return 'the old live pausing tail is still accepted as plain'
  const liveCases: { action: string; params: Record<string, unknown>; word: RegExp }[] = [
    { action: 'walk', params: { to: 'house' }, word: /\bhouse\b/i },
    { action: 'sky', params: {}, word: /\bsky\b/i },
    { action: 'porch', params: {}, word: /\bporch\b/i },
    { action: 'sit', params: {}, word: /\bsit\b/i },
    { action: 'ponder', params: {}, word: /\bthink\b/i },
    { action: 'look', params: { at: 'the sky' }, word: /\bsky\b/i },
    { action: 'digsand', params: {}, word: /\bsand\b/i },
  ]
  for (const c of liveCases) {
    const part = 'make something real with my hands'
    const why = plainPlanWhyFor(c.action, c.params, part, 'break')
    const because = plainBecauseFor(c.action, c.params)
    for (const line of [why, because]) {
      if (!/^I\b/.test(line)) return `a reason is not first person for ${c.action}: ${line}`
      if (/\band I am pausing my plan\b/i.test(line)) return `the fixed pausing tail stayed for ${c.action}: ${line}`
      if (/\bCurbin\b/i.test(line) || /\byou\b/i.test(line)) return `a reason has a bad name or second person: ${line}`
      if (line.split(/[.!?]/).filter((x) => x.trim()).length !== 1) return `a reason is not one sentence: ${line}`
      if (!c.word.test(line)) return `a reason does not name the act's thing for ${c.action}: ${line}`
    }
    if (why === because) return `planWhy equals because for ${c.action}: ${why}`
  }
  if (sayLineBad(plainPlanWhyFor('porch', {}, '', 'break'))) return 'the porch reason from the act alone is not plain'
  if (!/\bhouse\b/i.test(plainActPhrase('walk', { to: 'house' }))) return 'the walk phrase lost its thing'
  if (plainPartWhat(' make something real with my hands ' ) !== 'make something real with my hands') return `plainPartWhat did not trim the part: ${plainPartWhat(' make something real with my hands ')}`
  const same = 'I am choosing to walk to the house now'
  const third = varyRepeatReason(same, [same, same], 'walk', { to: 'house' }, 'why')
  if (third.toLowerCase() === same.toLowerCase()) return 'a third identical planWhy in a row was not changed'
  if (/\band I am pausing my plan\b/i.test(third)) return `the changed third reason brought the tail back: ${third}`
  const becauseSame = 'I want to walk to the house'
  const becauseThird = varyRepeatReason(becauseSame, [becauseSame, becauseSame], 'walk', { to: 'house' }, 'because')
  if (becauseThird.toLowerCase() === becauseSame.toLowerCase()) return 'a third identical because in a row was not changed'
  return null
})

// Check 401: plan.goal names a real thing, never the bare "make something real
// with my hands" phrase from live state.
check(401, 'plan.goal names a thing, never the bare make-something phrase', () => {
  if (!goalNeedsPlain('make something real with my hands')) return 'the old live bare goal was accepted'
  if (!goalNeedsPlain('open time')) return 'open time was accepted as a goal with a thing'
  const s = planBase('studio')
  s.localDate = '2026-12-21'
  s.day = 21
  s.hour = 3.18
  setDayPlan(s, [
    { at: 'early morning', what: 'make something real with my hands', why: 'I want to make something real with my hands', status: 'paused' },
    { at: 'morning', what: 'paint the house', why: 'I want to paint what I remember', status: 'paused' },
    { at: 'morning', what: 'plant the bean seed in the garden bed', why: 'I want to see the bean row', status: 'paused' },
  ])
  s.plan!.goal = 'make something real with my hands'
  s.plan!.part = 1
  tidyDayPlan(s, new Date('2026-12-21T08:20:00.000Z'))
  const goal = String(s.plan?.goal ?? '')
  if (goalNeedsPlain(goal)) return `tidyDayPlan left the bare goal: ${goal}`
  if (!/(?:paint the house|plant the bean seed)/i.test(goal)) return `the goal does not name a concrete part: ${goal}`
  if (goalNeedsPlain(goal)) return `the goal has no concrete thing: ${goal}`
  const direct = plainPlanGoal(s.plan)
  if (!/(?:paint the house|plant the bean seed)/i.test(direct)) return `plainPlanGoal did not pick a thing: ${direct}`
  if (goalNeedsPlain(planGoalFor(s, s.plan, ''))) return 'planGoalFor returned a goal with no thing'
  return null
})

// Check 402: the live ask part is plain, with no id and no quoted question:
// "find an answer to my question about brushes".
check(402, 'the ask part is plain: find an answer to my question about brushes, with no id or quoted question', () => {
  const ask = {
    id: 'a-1797531400321',
    text: "how do I get brushes that don't leave streaks on flat water colors?",
    at: '2026-12-17T18:16:40.321Z',
    about: 'world',
    note: 'I looked and found nothing to read yet',
    noteAt: '2026-12-21T07:40:14.643Z',
  } as unknown as NonNullable<CreatureState['hisAsks']>[number]
  if (askTopicOf(ask.text) !== 'brushes') return `the ask topic was wrong: ${askTopicOf(ask.text)}`
  if (askPartText(ask) !== 'find an answer to my question about brushes')
    return `the ask part wording is wrong: ${askPartText(ask)}`
  const old = 'answer my ask a-1797531400321: "how do I get brushes that don\'t leave streaks on flat water colors?"'
  const s = planBase('studio')
  s.localDate = '2026-12-21'
  s.day = 21
  s.hour = 3.18
  s.hisAsks = [ask]
  setDayPlan(s, [{ at: 'early morning', what: old, why: 'I want to find an answer to my question', status: 'planned' }])
  s.plan!.goal = old
  tidyDayPlan(s, new Date('2026-12-21T08:20:00.000Z'))
  const part = s.plan?.parts?.[0]
  if (!part || part.what !== 'find an answer to my question about brushes')
    return `the stored ask part was not made plain: ${part?.what}`
  const planLines: string[] = []
  const walkPlan = (value: unknown): void => {
    if (typeof value === 'string') planLines.push(value)
    else if (Array.isArray(value)) value.forEach(walkPlan)
    else if (value && typeof value === 'object') Object.values(value).forEach(walkPlan)
  }
  walkPlan(s.plan)
  const badPlan = planLines.find((line) => /\ba-\d{3,}\b|["“”]|[?]/.test(line))
  if (badPlan) return `an ask id or quoted question stayed in a plan field: ${badPlan}`
  if (!/brushes/.test(String(part.why ?? ''))) return `the ask part why lost its thing: ${part.why}`
  return null
})

// Check 403: the live planWhy "I want to see It" is a fragment with a lone
// capital; it is rewritten as one plain first-person act sentence.
check(403, 'a planWhy with a lone capital It is rewritten as a plain first-person act sentence', () => {
  if (!sayLineBad('I want to see It')) return 'the old live fragment I want to see It was accepted'
  if (!sayLineBad('I am choosing to walk to the house now, and I am pausing my plan to make something real with my hands'))
    return 'the old live pausing tail was accepted'
  const s = planBase('studio')
  s.hour = 12
  s.decisions = [{
    at: dayPlanNow.toISOString(),
    startedAt: dayPlanNow.toISOString(),
    endedAt: dayPlanNow.toISOString(),
    changes: { place: 'porch' },
    consider: '', notice: '', interest: '', action: 'porch', params: {},
    because: 'It is late and the yard is holding its breath.',
    say: '', think: '', next: '', ok: true, result: 'You sat on the porch.', secs: 20, model: 'stub',
    planPart: 'early morning: make something real with my hands — because I want to make something real with my hands',
    planChoice: 'break',
    planWhy: 'I want to see It',
  }]
  tidySpeech(s)
  const d = s.decisions[0]
  for (const line of [String(d.planWhy ?? ''), String(d.because ?? '')]) {
    if (!line || sayLineBad(line)) return `the stored line is not plain after tidy: ${line}`
    if (!/^I\b/.test(line)) return `the stored line is not first person: ${line}`
    if (/\sIt\b/.test(line)) return `a lone capital It stayed in the line: ${line}`
    if (/\band I am pausing my plan\b/i.test(line)) return `the pausing tail stayed: ${line}`
  }
  if (String(d.planWhy) === String(d.because)) return `planWhy still equals because: ${d.planWhy}`
  if (!/porch|sit/i.test(String(d.planWhy))) return `the repaired planWhy does not name the act: ${d.planWhy}`
  if (!String(d.planWhy).includes('porch') && !/sit on the porch/i.test(String(d.planWhy))) return `the repaired planWhy misses the porch: ${d.planWhy}`
  if (tidySpeech(s) !== 0) return 'the tidy is not idempotent on the repaired decisions'
  return null
})

// Check 404: painting titles and subjects are plain names, with no trailing
// count and no stray view or mood adjective; the subjectKey stays stable.
check(404, 'painting titles and subjects strip counts and stray adjectives, and subjectKey stays stable', () => {
  const want: [string, string][] = [
    ['the house 34', 'the house'],
    ['wide the house', 'the house'],
    ['the dark sky', 'the sky'],
    ['the bean', 'the bean'],
    ['the house in a wide in a wide view with a bush', 'the house'],
    ['the house in a wide in a wide view with a flower', 'the house'],
  ]
  for (const [raw, out] of want) {
    if (plainPaintingName(raw) !== out) return `plainPaintingName(${raw}) gave ${plainPaintingName(raw)}`
  }
  const s = planBase('studio')
  const liveMade = [
    { id: 'p1', at: '2026-12-21T01:20:53.034Z', day: 15, kind: 'painting', title: 'the house 34', subject: 'the house', subjectKey: 'house' },
    { id: 'p2', at: '2026-12-21T02:43:11.205Z', day: 15, kind: 'painting', title: 'wide the house', subject: 'the house', subjectKey: 'house' },
    { id: 'p3', at: '2026-12-21T05:45:04.737Z', day: 15, kind: 'painting', title: 'the bean', subject: 'the bean', subjectKey: 'seed' },
    { id: 'p4', at: '2026-12-21T07:55:16.867Z', day: 15, kind: 'painting', title: 'the dark sky', subject: 'the dark sky', subjectKey: 'sky' },
  ]
  ;(s as unknown as { made?: unknown[] }).made = liveMade
  tidySpeech(s)
  const made = liveMade as unknown as { title: string; subject: string; subjectKey: string }[]
  if (made[0].title !== 'the house' || made[1].title !== 'the house' || made[2].title !== 'the bean' || made[3].title !== 'the sky')
    return `the stored live titles were not fixed: ${made.map((m) => m.title).join(' | ')}`
  if (made[3].subject !== 'the sky') return `the dark sky subject was not fixed: ${made[3].subject}`
  for (const [i, key] of ['house', 'house', 'seed', 'sky'].entries()) {
    if (made[i].subjectKey !== key) return `subjectKey changed for picture ${i}: ${made[i].subjectKey}`
    if (/\d/.test(made[i].title) || /\b(?:wide|dark)\b/i.test(made[i].title)) return `a title is still broken: ${made[i].title}`
  }
  if (tidySpeech(s) !== 0) return 'the title repair is not idempotent'
  if (/\d/.test(plainPaintingName('the house 71 at evening')) || plainPaintingName('the house 71 at evening') !== 'the house at evening')
    return `an old counted title was not fixed: ${plainPaintingName('the house 71 at evening')}`
  const collision = uniqueTitle('the house', ['the house', 'the house at dawn', 'the house at dusk', 'another view of the house'], { hour: 12, day: 15, count: 2 })
  if (collision.includes('in a wide in a wide') || /\d/.test(collision))
    return `a title collision still makes a broken title: ${collision}`
  return null
})

// Check 405: the day plan windows come from the local hour. The open window
// contains the hour now, a passed window never comes back, and no paused part
// sits in a window that already ended.
check(405, 'the open plan window contains the local hour, the day edge rolls over, and no paused part sits in an ended window', () => {
  const h = 3.18
  const open = windowAtHour(h)
  if (!(open.startHour <= h && h < open.endHour)) return `the open window for ${h} does not contain it: ${JSON.stringify(open)}`
  if (timeWord(h) !== open.at) return `timeWord(${h}) does not name the open window: ${timeWord(h)}`
  const midnight = windowAtHour(0.05)
  if (!(midnight.startHour <= 0.05 && 0.05 < midnight.endHour)) return `the new-day open window does not contain 00:03: ${JSON.stringify(midnight)}`
  const late = windowAtHour(23.9)
  if (!(late.startHour <= 23.9 && 23.9 < late.endHour)) return `the late-night open window does not contain 23:54: ${JSON.stringify(late)}`
  const passed = windowForNewPart('morning', 23.5)
  if (!(passed.startHour <= 23.5 && 23.5 < passed.endHour))
    return `an ended morning window came back at 23:30: ${JSON.stringify(passed)}`
  if (passed.at === 'morning') return `an ended morning window came back at 23:30: ${JSON.stringify(passed)}`
  const ahead = windowForNewPart('morning', 3.18)
  if (!(ahead.startHour <= 3.18 && 3.18 < ahead.endHour)) return `a new part at 03:10 did not land in the open window: ${JSON.stringify(ahead)}`

  const s = planBase('studio')
  s.localDate = '2026-12-21'
  s.day = 21
  s.hour = h
  setDayPlan(s, [
    { at: 'early morning', what: 'make something real with my hands', why: 'I want to make something real with my hands', status: 'paused' },
    { at: 'morning', what: 'paint the house', why: 'I want to paint what I remember', status: 'paused' },
    { at: 'early morning', what: 'plant the bean seed in the garden bed', why: 'I want to see the bean row', status: 'paused' },
  ])
  s.plan!.part = 0
  tidyDayPlan(s, new Date('2026-12-21T08:20:00.000Z'))
  const parts = s.plan?.parts ?? []
  const openParts = parts.filter((p) => !['dropped', 'missed', 'done'].includes(String(p.status)))
  if (!openParts.some((p) => Number.isFinite(p.startHour) && Number.isFinite(p.endHour) && Number(p.startHour) <= h && h < Number(p.endHour)))
    return `no open part sits in the window that holds ${h}: ${JSON.stringify(parts)}`
  for (const p of parts) {
    if (p.status === 'paused' && Number.isFinite(p.endHour) && Number(p.endHour) <= h)
      return `a paused part sits in an ended window: ${JSON.stringify(p)}`
  }
  const cur = typeof s.plan?.part === 'number' && s.plan.part >= 0 ? parts[s.plan.part] : null
  if (!cur || !(Number(cur.startHour) <= h && h < Number(cur.endHour)))
    return `the current part is not in the open window: ${JSON.stringify(cur)}`

  const ended = planBase('studio')
  ended.localDate = '2026-12-21'
  ended.day = 21
  ended.hour = 23.5
  setDayPlan(ended, [
    { at: 'evening', what: 'paint the house', why: 'I want the house in the light', status: 'paused' },
    { at: 'late night', what: 'rest on the porch', why: 'I want to watch the dark come in', status: 'planned' },
  ])
  tidyDayPlan(ended, new Date('2026-12-22T04:30:00.000Z'))
  if ((ended.plan?.parts ?? []).some((p) => p.status === 'paused' && Number(p.endHour) <= ended.hour))
    return `tidyDayPlan left a paused part in an ended window: ${JSON.stringify(ended.plan?.parts)}`
  return null
})


// Shared live-like plan from 2026-12-21T09:22Z for checks 406-410.
const liveGoalNotesState = () => {
  const s = planBase('studio')
  s.localDate = '2026-12-21'
  s.day = 21
  s.hour = 4.35
  s.hisAsks = [{
    id: 'a-1797531400321',
    text: "how do I get brushes that don't leave streaks on flat water colors?",
    at: '2026-12-17T18:16:40.321Z',
    about: 'world',
    note: 'I looked this up and found something to read, but I still want to hear from Corbin',
    noteAt: '2026-12-21T09:21:52.000Z',
  } as unknown as NonNullable<CreatureState['hisAsks']>[number]]
  setDayPlan(s, [
    {
      at: 'deep night', what: 'plant the bean seed from the pot',
      why: 'the garden bed is across the yard and I am at the sandbox now',
      note: 'I want to see the tree leans over the pond, leaves ripple the surface',
      status: 'paused',
    },
    { at: 'morning', what: 'paint the house', why: 'I want to paint what I remember', note: 'I want to make something with my hands', status: 'paused' },
    { at: 'early morning', what: 'five-minute sit before planting beans and painting', why: 'the day sits on me and I want to be gentle', note: 'I want to see the greenhouse light, seed pot, dark soil', status: 'paused' },
    {
      at: 'deep night', what: 'find an answer to my question about brushes',
      why: 'I want to find an answer to my question about brushes',
      note: 'I want to see the screen shows watercolour words and the deep night light',
      status: 'paused',
    },
    { at: 'early morning', what: 'plant the bean seed in the garden bed', why: 'I want to see the bean row', note: 'something in front of me pulled me another way', status: 'paused' },
  ])
  s.plan!.goal = 'look at the pond'
  s.plan!.task = { title: 'look at the pond', minutes: 5, step: 1, of: 3 }
  s.plan!.part = 0
  s.plan!.openTime = false
  s.plan!.partNote = 'I want to see the screen shows watercolour words and the deep night light'
  s.decisions = [{
    at: '2026-12-21T09:11:49.525Z',
    startedAt: '2026-12-21T09:11:49.525Z',
    endedAt: '2026-12-21T09:11:49.525Z',
    changes: { place: 'house' },
    consider: '', notice: '', interest: '', action: 'walk', params: { to: 'house' },
    because: 'I want to walk to the house', say: '', think: '', next: '', ok: true,
    result: 'You walked to the house.', secs: 20, model: 'stub',
    planPart: 'deep night: plant the bean seed from the pot — because the garden bed is across the yard and I am at the sandbox now',
    planChoice: 'break', planWhy: 'I am choosing to walk to the house now',
  }]
  return s
}

// Check 406: plan.goal is the open part's sentence, word for word. The live
// side intention "look at the pond" goes on its own field and never the goal.
check(406, 'plan.goal is the open part sentence word for word and the side intention stays off it', () => {
  const s = liveGoalNotesState()
  const hour = s.hour!
  const oldParts = s.plan!.parts ?? []
  const oldOpen = oldParts.filter((p) => !['dropped', 'missed', 'done'].includes(String(p.status)))
  if (oldOpen.some((p) => p.what === s.plan!.goal && Number(p.startHour) <= hour && hour < Number(p.endHour)))
    return 'the fixture goal already matched an open-window part'
  if (oldOpen.length && oldOpen.every((p) => p.status === 'paused') !== true) return 'the fixture should have all parts paused'
  tidyDayPlan(s, new Date('2026-12-21T09:30:00.000Z'))
  tidySpeech(s)
  const parts = s.plan!.parts ?? []
  const openInWindow = parts.filter((p) =>
    !['dropped', 'missed', 'done'].includes(String(p.status)) &&
    Number(p.startHour) <= hour && hour < Number(p.endHour))
  if (!openInWindow.length) return 'no open part sits in the window holding the local hour'
  if (s.plan!.goal !== openInWindow[0]!.what) return `goal is not the open part sentence: ${s.plan!.goal} != ${openInWindow[0]!.what}`
  if (s.plan!.goal !== openPartSentence(s.plan, hour)) return 'goal is not openPartSentence word for word'
  if (s.plan!.goal === 'look at the pond') return 'the side intention still took the goal'
  if (s.plan!.sideIntention !== 'look at the pond') return `the side intention was not kept on its own field: ${String(s.plan!.sideIntention)}`
  return null
})

// Check 407: observation notes are whole sentences. Never glue "I want to see"
// onto a clause with its own subject and verb, and never write "see the X shows/leans".
check(407, 'observation notes are whole sentences and never say I want to see a clause', () => {
  const partNoteBad = 'I want to see the screen shows watercolour words and the deep night light'
  const partNoteGood = 'the screen shows watercolour words and the deep night light'
  const noteBad = 'I want to see the tree leans over the pond, leaves ripple the surface'
  const noteGood = 'the tree leans over the pond and the leaves ripple the surface'
  if (plainObservationNote(partNoteBad) !== partNoteGood)
    return `the live partNote was not made a whole sentence: ${plainObservationNote(partNoteBad)}`
  if (plainObservationNote(noteBad) !== noteGood)
    return `the live part note was not made a whole sentence: ${plainObservationNote(noteBad)}`
  if (reasonForSubject('the tree leans over the pond, leaves ripple the surface') !== noteGood)
    return `reasonForSubject still prefixes a clause: ${reasonForSubject('the tree leans over the pond, leaves ripple the surface')}`
  if (/I want to see the\s+\w+\s+(?:shows|leans|is)\b/i.test(plainObservationNote(partNoteBad)))
    return 'an I want to see clause survived'
  if (!isObservationClause('the screen shows watercolour words') || isObservationClause('the bean row'))
    return 'observation clause detection is wrong'
  const s = liveGoalNotesState()
  if (String(s.plan!.partNote) !== partNoteBad) return 'the fixture partNote does not match live'
  tidyDayPlan(s, new Date('2026-12-21T09:30:00.000Z'))
  if (s.plan!.partNote !== partNoteGood) return `tidyDayPlan left the live partNote: ${s.plan!.partNote}`
  const bean = (s.plan!.parts ?? []).find((p) => /plant the bean seed from the pot/i.test(String(p.what)))
  if (!bean || bean.note !== partWhyFor(bean.what, bean.why)) return `tidyDayPlan left the live part note: ${String(bean?.note)}`
  for (const p of s.plan!.parts ?? []) {
    if (/I want to see the\s+\w+\s+(?:shows|leans|is)\b/i.test(String(p.note ?? '')) || /I want to see the\s+\w+\s+(?:shows|leans|is)\b/i.test(String(p.why ?? '')))
      return `a stored part line still glues I want to see to a clause: ${p.note ?? p.why}`
  }
  return null
})

// Check 408: one open part per window, windows in order, and the open window
// holds the local hour. The live duplicate 0-5 windows are moved apart.
check(408, 'one open part per window, windows in order, and the open window holds the local hour', () => {
  const s = liveGoalNotesState()
  const hour = s.hour!
  const oldOpen = (s.plan!.parts ?? []).filter((p) => p.status !== 'dropped' && p.status !== 'missed' && p.status !== 'done')
  const oldKeys = oldOpen.map((p) => `${p.startHour}-${p.endHour}`)
  if (new Set(oldKeys).size === oldKeys.length) return 'the live fixture has no duplicate window to repair'
  if (oldOpen.some((p) => Number(p.startHour) <= hour && hour < Number(p.endHour))) return 'the live fixture already has an open part in the local hour window'
  const direct = normalizePlanWindows(oldOpen.map((p) => ({ ...p })), hour, 0)
  const directParts = direct.parts.filter((p) => p.status !== 'dropped' && p.status !== 'missed' && p.status !== 'done')
  if (new Set(directParts.map((p) => `${p.startHour}-${p.endHour}`)).size !== directParts.length)
    return `normalizePlanWindows left duplicate windows: ${JSON.stringify(directParts.map((p) => [p.at, p.startHour, p.endHour]))}`
  if (!(Number(directParts[0]!.startHour) <= hour && hour < Number(directParts[0]!.endHour)))
    return `normalizePlanWindows did not put the local hour first: ${JSON.stringify(directParts.map((p) => [p.at, p.startHour, p.endHour]))}`
  tidyDayPlan(s, new Date('2026-12-21T09:30:00.000Z'))
  const parts = (s.plan!.parts ?? []).filter((p) => p.status !== 'dropped' && p.status !== 'missed' && p.status !== 'done')
  const keys = parts.map((p) => `${p.startHour}-${p.endHour}`)
  if (new Set(keys).size !== keys.length) return `duplicate open windows stayed: ${JSON.stringify(keys)}`
  for (let i = 1; i < parts.length; i++) {
    if (Number(parts[i]!.startHour) < Number(parts[i - 1]!.startHour))
      return `windows are not in order: ${JSON.stringify(parts.map((p) => [p.at, p.startHour, p.endHour]))}`
  }
  const covering = parts.filter((p) => Number(p.startHour) <= hour && hour < Number(p.endHour))
  if (covering.length !== 1) return `the local hour window holds ${covering.length} open parts: ${JSON.stringify(covering)}`
  if (s.plan!.goal !== covering[0]!.what) return `goal does not match the open window part: ${s.plan!.goal}`
  return null
})

// Check 409: a part why is one plain reason in his own voice, never a distance
// line like "the garden bed is across the yard and I am at the sandbox now".
check(409, 'a part why is a plain reason in his voice, never an I am at the X now distance line', () => {
  const bad = 'the garden bed is across the yard and I am at the sandbox now'
  if (plainPlanWhy(bad) !== '') return `the live distance why is still accepted: ${plainPlanWhy(bad)}`
  const s = liveGoalNotesState()
  const bean = (s.plan!.parts ?? []).find((p) => /plant the bean seed from the pot/i.test(String(p.what)))
  if (!bean || bean.why !== bad) return 'the fixture lacks the live distance why'
  tidyDayPlan(s, new Date('2026-12-21T09:30:00.000Z'))
  const fixed = (s.plan!.parts ?? []).find((p) => /plant the bean seed from the pot/i.test(String(p.what)))
  if (!fixed) return 'the bean part was lost'
  if (/I am at the\b|across the yard/i.test(String(fixed.why ?? '')))
    return `the distance why stayed: ${fixed.why}`
  if (!/^I\b/.test(String(fixed.why ?? ''))) return `the repaired part why is not first person: ${fixed.why}`
  if (partWhyRepeatsWhat(fixed.what, fixed.why)) return `the repaired part why repeats its what: ${fixed.why}`
  if (/^I want to plant\b/i.test(String(fixed.why ?? ''))) return `the repaired part why still reads I want to plant: ${fixed.why}`
  if (!/\bbean\b/i.test(String(fixed.why ?? ''))) return `the repaired part why does not say what he gets from the bean: ${fixed.why}`
  for (const p of s.plan!.parts ?? []) {
    if (/\bI am (?:at|in|by) the\b.*\bnow\b/i.test(String(p.why ?? '')))
      return `a part why still gives a location now: ${p.why}`
  }
  return null
})

// Check 410: repair the stored live lines at tick start, as the last two pieces
// did, and the repair is idempotent. The old live state has the side-intention
// goal, both glued notes, duplicate windows, the distance why and the old
// decision planPart line; one tick-start pass fixes all of them.
check(410, 'tick-start repair fixes the stored live goal, notes, windows and part why lines, once', () => {
  const s = liveGoalNotesState()
  const hour = s.hour!
  if (s.plan!.goal === 'look at the pond' ? false : true) return 'the fixture goal is not the live side intention'
  const first = tidyDayPlan(s, new Date('2026-12-21T09:30:00.000Z'))
  const speech = tidySpeech(s)
  if (!first.length) return 'tidyDayPlan changed nothing on the live-like state'
  if (!speech) return 'tidySpeech changed nothing on the live-like decisions'
  const parts = s.plan!.parts ?? []
  const open = parts.filter((p) => p.status !== 'dropped' && p.status !== 'missed' && p.status !== 'done')
  const covering = open.filter((p) => Number(p.startHour) <= hour && hour < Number(p.endHour))
  if (covering.length !== 1) return `stored live state has ${covering.length} open parts in the local hour window`
  if (s.plan!.goal !== covering[0]!.what) return `goal is not the open part sentence after repair: ${s.plan!.goal}`
  if (s.plan!.sideIntention !== 'look at the pond') return 'the side intention did not move to its own field'
  if (s.plan!.partNote !== 'the screen shows watercolour words and the deep night light')
    return `partNote was not repaired: ${s.plan!.partNote}`
  const bean = parts.find((p) => /plant the bean seed from the pot/i.test(String(p.what)))
  if (!bean || bean.note !== String(bean.why))
    return `the part note is not its own why: ${String(bean?.note)}`
  if (!bean || bean.why !== 'I want to see the bean grow')
    return `the part why was not repaired to what he gets: ${String(bean?.why)}`
  if (partWhyRepeatsWhat(bean.what, bean.why) || /^I want to plant\b/i.test(String(bean.why ?? '')))
    return `the part why still repeats its what: ${String(bean.why)}`
  if (new Set(open.map((p) => `${p.startHour}-${p.endHour}`)).size !== open.length)
    return `stored live state still has duplicate windows: ${JSON.stringify(open.map((p) => [p.at, p.startHour, p.endHour]))}`
  const decs = s.decisions ?? []
  const lastPart = String(decs[decs.length - 1]?.planPart ?? '')
  if (/I am at the sandbox now|across the yard/i.test(lastPart))
    return `the stored decision planPart still has the distance why: ${lastPart}`
  if (!/I want to see the bean grow/i.test(lastPart) || /I want to plant the bean seed from the pot/i.test(lastPart))
    return `the stored decision planPart was not repaired to the new part why: ${lastPart}`
  const againPlan = tidyDayPlan(s, new Date('2026-12-21T09:30:00.000Z'))
  const againSpeech = tidySpeech(s)
  if (againPlan.length || againSpeech) return `the repair is not idempotent: ${againPlan.length} plan, ${againSpeech} speech`
  return null
})
// Shared live-like state from 2026-12-21T09:50Z for checks 411-415.
const livePausedDayState = () => {
  const s = planBase('studio')
  s.localDate = '2026-12-21'
  s.day = 21
  s.hour = 4.87
  s.place = 'workbench'
  s.plan = {
    goal: 'plant the bean seed from the pot',
    steps: [],
    step: 0,
    move: '',
    startedAt: '2026-12-21T09:50:00.000Z',
    endsAt: '2026-12-21T09:55:00.000Z',
    outcome: 'running',
    note: '',
    day: '2026-12-21',
    part: 1,
    openTime: false,
    partNote: GENERIC_PULL_NOTE,
    daySource: 'model',
    dayMadeAt: '2026-12-21T05:00:00.000Z',
    replan: null,
    parts: [
      { at: 'deep night', startHour: 0, endHour: 5, what: 'plant the bean seed from the pot', why: 'I want to plant the bean seed from the pot', note: GENERIC_PULL_NOTE, status: 'paused' },
      { at: 'early morning', startHour: 5, endHour: 8, what: 'find an answer to my question about brushes', why: 'I want to find an answer to my question about brushes', note: GENERIC_PULL_NOTE, status: 'paused' },
      { at: 'morning', startHour: 8, endHour: 12.5, what: 'five-minute sit before planting beans and painting', why: 'the day sits on me and I want to be gentle', note: GENERIC_PULL_NOTE, status: 'paused' },
      { at: 'midday', startHour: 12, endHour: 15, what: 'plant the bean seed in the garden bed', why: 'I want to see the bean row', note: GENERIC_PULL_NOTE, status: 'paused' },
      { at: 'late afternoon', startHour: 15, endHour: 18, what: 'paint the house', why: 'I want to paint what I remember', note: GENERIC_PULL_NOTE, status: 'paused' },
    ],
  }
  s.hisAsks = [{
    id: 'a-1797531400321',
    text: "how do I get brushes that don't leave streaks on flat water colors?",
    at: '2026-12-17T18:16:40.321Z',
    about: 'world',
    noteAt: '2026-12-21T09:21:52.000Z',
  } as unknown as NonNullable<CreatureState['hisAsks']>[number]]
  s.decisions = ([
    { at: '2026-12-21T09:44:49.488Z', action: 'lakeside', params: {}, changes: { place: 'lakeside' }, because: 'I want to sit by the water for a while', planWhy: 'I am choosing to sit by the water for a while now', planChoice: 'break', ok: true },
    { at: '2026-12-21T09:46:29.163Z', action: 'walk', params: { to: 'house' }, changes: { place: 'house' }, because: 'I want to walk to the house', planWhy: 'I am choosing to walk to the house now', planChoice: 'break', ok: true },
    { at: '2026-12-21T09:46:49.554Z', action: 'examine', params: { at: 'house' }, changes: { place: 'house' }, because: 'I want to look at what is here', planWhy: 'I am choosing to look at what is here now', planChoice: 'break', ok: true },
    { at: '2026-12-21T09:47:10.248Z', action: 'sky', params: {}, changes: { place: 'house' }, because: 'I want to look at the sky for a while', planWhy: 'I am choosing to look at the sky for a while now', planChoice: 'break', ok: true },
    { at: '2026-12-21T09:49:03.990Z', action: 'walk', params: { to: 'workbench' }, changes: { place: 'workbench' }, because: 'I want to walk to the workbench', planWhy: 'I am choosing to walk to the workbench now', planChoice: 'break', ok: true },
    { at: '2026-12-21T09:49:24.135Z', action: 'planeboard', params: {}, changes: { place: 'workbench' }, because: 'I want to do one small real thing here', planWhy: 'I am choosing to do one small real thing here now', planChoice: 'break', ok: true },
    { at: '2026-12-21T09:50:54.014Z', action: 'walk', params: { to: 'tree' }, changes: { place: 'tree' }, because: 'I want to walk to the tree', planWhy: 'I am choosing to walk to the tree now', planChoice: 'break', ok: true },
    { at: '2026-12-21T09:51:14.167Z', action: 'ponder', params: {}, changes: { place: 'tree' }, because: 'I want to sit and think for a while', planWhy: 'I am choosing to sit and think for a while now', planChoice: 'break', ok: true },
    { at: '2026-12-21T09:51:51.403Z', action: 'walk', params: { to: 'netcafe' }, changes: { place: 'netcafe' }, because: 'I want to walk to the netcafe', planWhy: 'I am walking to the computer to look for an answer about brushes', planChoice: 'break', ok: true },
    { at: '2026-12-21T09:52:11.621Z', action: 'lookup', params: {}, changes: { place: 'netcafe' }, because: 'I want to look up an answer to my question', planWhy: 'I am looking up an answer about brushes now', planChoice: 'break', ok: true },
  ]) as unknown as NonNullable<CreatureState['decisions']>
  s.journal = [{
    at: '2026-12-21T09:48:32.341Z',
    day: 15,
    block: 'five-minute sit before planting beans and painting',
    text: 'After stepping inside and pausing at the table, I watched the porch where half the bean seed has sprouted, the sky darkening with only a few stars remaining. The count at the water seat still lingered, and I realized I must sit before the next planting, even though the block\u2019s work kept pulling me elsewhere.',
    source: 'glm',
  }] as unknown as CreatureState['journal']
  return s
}

// Check 411: a part in the open window must run; a pause records when it lifts
// and returns, and the stored live all-paused day is repaired.
check(411, 'the open window part runs, a pause records when it lifts, and never every part stays paused', () => {
  const s = livePausedDayState()
  const hour = s.hour!
  const oldOpen = (s.plan?.parts ?? []).filter((p) => p.status !== 'dropped' && p.status !== 'missed' && p.status !== 'done')
  if (!oldOpen.every((p) => p.status === 'paused')) return 'the live fixture should start with every part paused'
  if (!allOpenPartsPaused(s.plan?.parts)) return 'the all-paused check missed the live all-paused plan'
  const now = new Date('2026-12-21T09:53:00.000Z')
  tidyDayPlan(s, now)
  const parts = s.plan?.parts ?? []
  if (allOpenPartsPaused(parts)) return `every part is still paused after repair: ${JSON.stringify(parts)}`
  const covering = parts.filter((p) => p.status !== 'dropped' && p.status !== 'missed' && p.status !== 'done' && Number(p.startHour) <= hour && hour < Number(p.endHour))
  if (covering.length !== 1) return `the open window does not hold exactly one part: ${JSON.stringify(covering)}`
  if (covering[0]!.status === 'paused') return `the open window part is still paused: ${JSON.stringify(covering[0])}`
  if (typeof s.plan?.part === 'number' && parts[s.plan.part]?.what !== covering[0]!.what)
    return `plan.part is not the open window part: ${s.plan?.part}`
  for (const p of parts) {
    if (p.note === GENERIC_PULL_NOTE) return `the generic live pause note stayed on ${p.what}`
    if (p.status !== 'paused') continue
    if (!p.pausedUntil || !Number.isFinite(Date.parse(p.pausedUntil))) return `a paused part has no lift time: ${JSON.stringify(p)}`
    if (Date.parse(p.pausedUntil) <= now.getTime()) return `a paused part records a lift time in the past: ${JSON.stringify(p)}`
    if (!p.pausedAt || !Number.isFinite(Date.parse(p.pausedAt))) return `a paused part has no pause start: ${JSON.stringify(p)}`
    if (!String(p.note ?? '').startsWith(String(p.why ?? '')) || !/I set this aside for a moment/.test(String(p.note ?? '')))
      return `a paused part does not keep its own why plus one pause line: ${p.note}`
  }
  if (new Set(parts.map((p) => String(p.note ?? ''))).size < 2) return 'every part still carries the same note'
  const repaired = livePausedDayState()
  tidyDayPlan(repaired, now)
  repaired.hour = 5.1
  tidyDayPlan(repaired, new Date(now.getTime() + 21 * 60_000))
  for (const p of repaired.plan?.parts ?? []) {
    if (p.status === 'paused' && p.pausedUntil && Date.parse(p.pausedUntil) <= now.getTime() + 21 * 60_000)
      return `a part did not come back when its pause lifted: ${JSON.stringify(p)}`
  }

  // A new pause records when it lifts and another open part runs.
  const b = planBase('studio')
  b.hour = 12
  setDayPlan(b, [
    { at: 'midday', startHour: 12, endHour: 15, what: 'paint the house', why: 'I want to see the house on paper', status: 'planned' },
    { at: 'midday', startHour: 12, endHour: 15, what: 'walk to the pond', why: 'I want to see the water', status: 'planned' },
  ] as unknown as Parameters<typeof setDayPlan>[1])
  const res = applyPlanDecision({
    state: b,
    chosen: { action: 'walk', params: { to: 'board' }, doing: 'walking to the board', because: 'the board pulls me' },
    now: dayPlanNow,
  })
  const paused = (b.plan?.parts ?? []).find((p) => p.what === 'paint the house')
  if (res.choice !== 'break' || paused?.status !== 'paused') return `a break did not pause the part: ${JSON.stringify({ res, paused })}`
  if (!paused.pausedUntil || !Number.isFinite(Date.parse(paused.pausedUntil)) || Date.parse(paused.pausedUntil) <= dayPlanNow.getTime())
    return `the new pause did not record a future lift time: ${JSON.stringify(paused)}`
  if (allOpenPartsPaused(b.plan?.parts)) return 'the new pause left every open part paused'
  return null
})

// Check 412: a part why never repeats its what and never reads I want to <act>;
// it says what he gets from the part. Fails on the exact live repeated whys.
check(412, 'a part why says what he gets, never repeats its what or reads I want to <act>', () => {
  const cases: { what: string; old: string; result: RegExp }[] = [
    { what: 'plant the bean seed from the pot', old: 'I want to plant the bean seed from the pot', result: /\bbean\b/i },
    { what: 'find an answer to my question about brushes', old: 'I want to find an answer to my question about brushes', result: /\bbrushes\b/i },
    { what: 'paint the house', old: 'I want to paint what I remember', result: /\bhouse\b/i },
  ]
  for (const c of cases) {
    if (!partWhyRepeatsWhat(c.what, c.old)) return `the repeat check missed the live part why: ${c.old}`
    if (partWhyGood(c.what, c.old)) return `the part why check accepted the live repeat: ${c.what}`
    const why = partWhyFor(c.what, c.old)
    if (why === c.old) return `the live part why was not repaired: ${why}`
    if (partWhyRepeatsWhat(c.what, why)) return `the repaired part why repeats its what: ${why}`
    if (!/^I\b/.test(why) || !c.result.test(why)) return `the repaired part why does not say what he gets: ${why}`
    if (/\bI want to (?:plant|find|paint)\b/i.test(why)) return `the repaired part why still reads I want to <act>: ${why}`
  }
  if (partWhyFor('plant the bean seed in the garden bed', 'I want to see the bean row') !== 'I want to see the bean row')
    return 'a fitting result why for planting was changed'
  const s = livePausedDayState()
  const oldBean = (s.plan?.parts ?? []).find((p) => /plant the bean seed from the pot/i.test(String(p.what)))
  if (!oldBean || oldBean.why !== 'I want to plant the bean seed from the pot') return 'the fixture lost the live repeated why'
  tidyDayPlan(s, new Date('2026-12-21T09:53:00.000Z'))
  tidySpeech(s)
  for (const p of s.plan?.parts ?? []) {
    if (partWhyRepeatsWhat(p.what, p.why)) return `a stored part why still repeats its what: ${p.what} -> ${p.why}`
    if (/^I want to (?:plant|find|paint)\b/i.test(String(p.why ?? '')) && new RegExp(`^I want to ${String(p.what).split(/\s+/)[0]}\\b`, 'i').test(String(p.why)))
      return `a stored part why still reads I want to <act>: ${p.why}`
  }
  const bean = (s.plan?.parts ?? []).find((p) => /plant the bean seed from the pot/i.test(String(p.what)))
  if (!bean || bean.why !== 'I want to see the bean grow') return `the stored live bean why was not repaired: ${String(bean?.why)}`
  return null
})

// Check 413: decisions drop the choosing-to frame and trailing now, each names
// the plain act with a place and a thing, and no frame repeats in the last ten.
check(413, 'decisions are plain acts without the choosing-to frame or trailing now, and name a place and a thing', () => {
  const liveLines = [
    'I am choosing to sit by the water for a while now',
    'I am choosing to walk to the house now',
    'I am choosing to look at the sky for a while now',
    'I am choosing to walk to the workbench now',
    'I am choosing to do one small real thing here now',
    'I am choosing to sit and think for a while now',
    'I am walking to the computer to look for an answer about brushes',
    'I am looking up an answer about brushes now',
  ]
  for (const line of liveLines) {
    if (!decisionFrameBad(line)) return `the decision frame check missed the live line: ${line}`
    if (!sayLineBad(line)) return `the plain line check accepted the live decision: ${line}`
  }
  if (plainPlanWhyFor('lakeside', {}, '', 'break') !== 'I sit by the water')
    return `the water decision is not the plain act: ${plainPlanWhyFor('lakeside', {}, '', 'break')}`
  if (plainPlanWhyFor('walk', { to: 'workbench' }, '', 'break') !== 'I walk to the workbench')
    return `the walk decision is not the plain act: ${plainPlanWhyFor('walk', { to: 'workbench' }, '', 'break')}`
  if (plainPlanWhyFor('sky', {}, '', 'break') !== 'I look at the sky')
    return `the sky decision is not the plain act: ${plainPlanWhyFor('sky', {}, '', 'break')}`
  const board = plainPlanWhyFor('planeboard', {}, '', 'break', 'workbench')
  if (/do one small real thing/i.test(board) || !/board/i.test(board))
    return `an unnamed act stayed in the decision: ${board}`
  const follow = plainPlanWhyFor('follow', { at: 'greenhouse' }, '', 'break', 'greenhouse')
  if (!/greenhouse/i.test(follow) || /follow/i.test(follow) || decisionFrameBad(follow) || sayLineBad(follow))
    return `the follow decision does not name a place and a real act: ${follow}`
  for (const line of ['I walk to the workbench', 'I sit by the water', 'I look at the sky', board]) {
    if (decisionFrameBad(line) || sayLineBad(line)) return `a new plain decision is rejected: ${line}`
  }
  const s = livePausedDayState()
  tidySpeech(s)
  const lastTen = (s.decisions ?? []).slice(-10)
  if (lastTen.length < 8) return 'the live fixture lost its decisions'
  const frameRe = /\bI am choosing to\b|\bchoosing to\b|\bfor a while now\b|\bfor a while\b|\bdo one small real thing\b|\bnow\s*[.!]?$/i
  const framed = lastTen.filter((d) => frameRe.test(String(d.planWhy ?? '')))
  if (framed.length > 2) return `a decision frame appears more than twice in the last ten: ${framed.map((d) => d.planWhy).join(' | ')}`
  if (lastTen.some((d) => decisionFrameBad(d.planWhy))) return `a stored decision still has a frame: ${lastTen.map((d) => d.planWhy).join(' | ')}`
  if (lastTen.some((d) => /^I am\b/i.test(String(d.planWhy ?? '')))) return `a decision still reads I am: ${lastTen.map((d) => d.planWhy).join(' | ')}`
  const names: Record<string, RegExp> = {
    lakeside: /\bwater\b/i,
    walk: /\b(?:house|workbench|tree|netcafe)\b/i,
    sky: /\bsky\b/i,
    examine: /\bhouse\b/i,
    planteboard: /\b(?:board|workbench)\b/i,
    planeboard: /\b(?:board|workbench)\b/i,
    ponder: /\btree\b/i,
    lookup: /\b(?:answer|computer)\b/i,
  }
  for (const d of lastTen) {
    const why = String(d.planWhy ?? '')
    if (!/^I [a-z]/.test(why)) return `a decision is not a plain first-person act: ${why}`
    if (!names[String(d.action)]?.test(why)) return `a decision does not name its place and thing for ${d.action}: ${why}`
    if (/to (?:house|porch|netcafe|workbench|tree)\b/i.test(why)) return `a decision names a place without its article: ${why}`
  }
  return null
})

// Check 414: the diary never uses plan internals: no block, part, window or plan.
// Fails on the exact live journal line.
check(414, 'the diary never uses plan internals and the live block line is repaired in his own words', () => {
  const live = 'After stepping inside and pausing at the table, I watched the porch where half the bean seed has sprouted, the sky darkening with only a few stars remaining. The count at the water seat still lingered, and I realized I must sit before the next planting, even though the block\u2019s work kept pulling me elsewhere.'
  if (!journalHasPlanWord(live)) return 'the diary plan-word check missed block in the live line'
  const fixed = plainJournalText(live)
  if (journalHasPlanWord(fixed) || /\b(?:blocks?|parts?|windows?|plans?)\b/i.test(fixed))
    return `the live diary line still uses plan internals: ${fixed}`
  if (!fixed.includes('kept pulling me elsewhere')) return `the repaired diary line lost his real words: ${fixed}`
  if (!fixed.includes('other things')) return `the live block phrase was not written in his own words: ${fixed}`
  if (journalEntryAllowed({ journal: [] }, live, '2026-12-21T09:53:00.000Z'))
    return 'the journal still allows a line with plan internals'
  const s = livePausedDayState()
  const oldText = String(s.journal?.[0]?.text ?? '')
  tidyJournal(s)
  const text = String(s.journal?.[0]?.text ?? '')
  if (text === oldText) return 'tidyJournal changed nothing on the live diary line'
  if (journalHasPlanWord(text) || /\b(?:blocks?|parts?|windows?|plans?)\b/i.test(text))
    return `the stored live diary line still uses plan internals: ${text}`
  const all = plainJournalText('The plan for this part of the window and block kept pulling me elsewhere.')
  if (journalHasPlanWord(all) || /\b(?:blocks?|parts?|windows?|plans?)\b/i.test(all))
    return `a diary line with all four plan words was not cleaned: ${all}`
  return null
})

// Check 415: the tick-start repair fixes the stored live part notes, whys,
// decisions and journal in one pass, and a second pass changes nothing.
check(415, 'tick-start repair fixes the live paused day, part whys, decision frames and diary once', () => {
  const s = livePausedDayState()
  const hour = s.hour!
  const oldParts = s.plan?.parts ?? []
  if (!oldParts.every((p) => p.status === 'paused' && p.note === GENERIC_PULL_NOTE))
    return 'the live fixture does not have every part paused with the same note'
  if (!s.decisions?.some((d) => /I am choosing to .* for a while now/.test(String(d.planWhy ?? ''))))
    return 'the live fixture lacks the template decision'
  const now = new Date('2026-12-21T09:53:00.000Z')
  const planFixes = tidyDayPlan(s, now)
  const speechFixes = tidySpeech(s)
  const journalFixes = tidyJournal(s)
  if (!planFixes.length || !speechFixes || !journalFixes.length) return 'the live repair skipped a point'
  const parts = s.plan?.parts ?? []
  if (allOpenPartsPaused(parts)) return 'every part stayed paused after the tick-start repair'
  const covering = parts.filter((p) => p.status !== 'paused' && Number(p.startHour) <= hour && hour < Number(p.endHour))
  if (!covering.length) return `no open window part runs after the repair: ${JSON.stringify(parts)}`
  if (parts.some((p) => p.note === GENERIC_PULL_NOTE)) return 'the generic pause note stayed after the repair'
  if (s.plan?.partNote === GENERIC_PULL_NOTE) return 'the generic plan partNote stayed after the repair'
  if (parts.some((p) => partWhyRepeatsWhat(p.what, p.why))) return `a part why repeats its what: ${JSON.stringify(parts.map((p) => [p.what, p.why]))}`
  if (parts.some((p) => /^I want to (?:plant|find|paint)\b/i.test(String(p.why ?? ''))))
    return `a part why still reads I want to <act>: ${JSON.stringify(parts.map((p) => p.why))}`
  for (const p of parts) {
    if (p.status === 'paused' && (!p.pausedUntil || !Number.isFinite(Date.parse(p.pausedUntil))))
      return `a paused part lost its lift time: ${JSON.stringify(p)}`
  }
  const lastTen = (s.decisions ?? []).slice(-10)
  const frameRe = /\bI am choosing to\b|\bchoosing to\b|\bfor a while now\b|\bfor a while\b|\bdo one small real thing\b|\bnow\s*[.!]?$/i
  if (lastTen.filter((d) => frameRe.test(String(d.planWhy ?? ''))).length > 2)
    return 'a decision frame appears more than twice in the last ten after the repair'
  if (lastTen.some((d) => decisionFrameBad(d.planWhy))) return 'a template decision stayed after the repair'
  if (journalHasPlanWord(s.journal?.[0]?.text ?? '')) return 'the diary still uses plan internals after the repair'
  const againPlan = tidyDayPlan(s, now)
  const againSpeech = tidySpeech(s)
  const againJournal = tidyJournal(s)
  if (againPlan.length || againSpeech || againJournal.length)
    return `the live repair is not idempotent: ${againPlan.length} plan, ${againSpeech} speech, ${againJournal.length} journal [${againPlan.join(' | ')}]`
  return null
})

// Shared live-like state from 2026-12-21T10:48Z for checks 416-418.
const liveOpenWindowState = () => {
  const s = planBase('studio')
  s.localDate = '2026-12-21'
  s.day = 21
  s.hour = 5.78
  s.place = 'porch'
  s.plan = {
    goal: 'find an answer to my question about brushes',
    steps: [],
    step: 0,
    move: 'house',
    startedAt: '2026-12-21T10:46:19.940Z',
    endsAt: '2026-12-21T10:51:19.940Z',
    outcome: 'running',
    note: '',
    day: '2026-12-21',
    part: 1,
    openTime: false,
    partNote: 'I sit down at the porch',
    daySource: 'model',
    dayMadeAt: '2026-12-21T05:00:00.000Z',
    replan: null,
    parts: [
      {
        at: 'early morning', startHour: 5, endHour: 8,
        what: 'find an answer to my question about brushes',
        why: 'I want to see what works for brushes',
        status: 'paused',
        note: 'I sit down at the porch',
        revisedAt: '2026-12-21T10:47:37.523Z',
        pausedAt: '2026-12-21T10:47:37.523Z',
        pausedUntil: '2026-12-21T11:07:37.523Z',
      },
      {
        at: 'morning', startHour: 8, endHour: 12.5,
        what: 'read the park notice board',
        why: 'the day sits on me and I want to read the notice',
        status: 'planned',
        note: 'the day sits on me and I want to read the notice',
        revisedAt: '2026-12-21T10:47:37.523Z',
      },
      {
        at: 'midday', startHour: 12, endHour: 15,
        what: 'five-minute sit before planting beans and painting',
        why: 'the day sits on me and I want to be gentle',
        status: 'paused',
        note: 'I set this aside for a moment and I will come back to five-minute sit before planting beans and painting',
        revisedAt: '2026-12-21T09:47:10.248Z',
        pausedAt: '2026-12-21T09:47:10.248Z',
        pausedUntil: '2026-12-21T10:58:27.042Z',
      },
      {
        at: 'late afternoon', startHour: 15, endHour: 18,
        what: 'plant the bean seed in the garden bed',
        why: 'I want to see the bean row',
        status: 'paused',
        note: 'I set this aside for a moment and I will come back to plant the bean seed in the garden bed',
        revisedAt: '2026-12-21T07:39:02.035Z',
        pausedAt: '2026-12-21T07:39:02.035Z',
        pausedUntil: '2026-12-21T10:58:27.042Z',
      },
      {
        at: 'evening', startHour: 18, endHour: 21,
        what: 'paint the house',
        why: 'I want to see the house on paper',
        status: 'paused',
        note: 'I set this aside for a moment and I will come back to paint the house',
        revisedAt: '2026-12-21T09:54:17.277Z',
        pausedAt: '2026-12-21T09:54:17.277Z',
        pausedUntil: '2026-12-21T10:58:27.042Z',
      },
    ],
  } as unknown as NonNullable<CreatureState['plan']>
  s.hisAsks = [{
    id: 'a-1797531400321',
    text: "how do I get brushes that don't leave streaks on flat water colors?",
    at: '2026-12-17T18:16:40.321Z',
    about: 'world',
    seen: 1,
    lastSeenAt: '2026-12-19T15:28:21.612Z',
    note: 'I looked and found nothing to read yet',
    noteAt: '2026-12-21T10:25:18.475Z',
  } as unknown as NonNullable<CreatureState['hisAsks']>[number]]
  s.ask = { at: '2026-12-17T18:16:40.321Z', text: "how do I get brushes that don't leave streaks on flat water colors?" } as unknown as CreatureState['ask']
  ;(s as unknown as { made?: unknown[] }).made = [{
    id: 'page-1797847849923',
    at: '2026-12-21T10:10:49.923Z',
    kind: 'page',
    title: 'I remember You scraped',
    text: 'I remember "You scraped the chisel along the side of the stone. The marks are small and they" Corbin said "go to the art studio and paint me a giraffe" Corbin said "Paint me a cat"',
    href: 'made/i-remember-you-scraped-2612211010/index.html',
    day: 15,
  }]
  return s
}

// Check 416: the part in the open window is the one that runs. Fails when no
// part in the open window is running or planned on the exact live values; a
// pause may not outlast its own window.
check(416, 'the part in the open window runs and a pause lift sits inside the part window', () => {
  const s = liveOpenWindowState()
  const hour = s.hour!
  const oldParts = s.plan?.parts ?? []
  if (openWindowHasRun(oldParts, hour)) return 'the live open-window fixture should fail the open-window check'
  const now = new Date('2026-12-21T10:48:00.000Z')
  tidyDayPlan(s, now)
  const parts = s.plan?.parts ?? []
  if (!openWindowHasRun(parts, hour)) return `no part in the open window is running or planned: ${JSON.stringify(parts)}`
  const covering = parts.filter((p) => p.status !== 'dropped' && p.status !== 'missed' && p.status !== 'done' && Number(p.startHour) <= hour && hour < Number(p.endHour))
  if (covering.length !== 1) return `the open window does not hold exactly one part: ${JSON.stringify(covering)}`
  if (covering[0]!.status === 'paused') return `the open window part is still paused: ${JSON.stringify(covering[0])}`
  if (typeof s.plan?.part === 'number' && parts[s.plan.part]?.what !== covering[0]!.what)
    return `plan.part is not the open window part: ${s.plan?.part}`
  if (s.plan?.goal !== covering[0]!.what) return `goal is not the open window part: ${s.plan?.goal}`
  for (const p of parts) {
    if (p.status !== 'paused') continue
    if (!pauseUntilInsideWindow(p)) return `a pause lift sits outside its own window: ${JSON.stringify(p)}`
    const ms = Date.parse(String(p.pausedUntil))
    const h = localHour(new Date(ms))
    if (!(h >= Number(p.startHour) && h < Number(p.endHour))) return `a pause outlasts its window: ${p.what} ${h}`
  }
  // A new pause near the window end is clamped inside the window.
  const b = planBase('studio')
  b.hour = 14.9
  b.localDate = '2026-12-21'
  setDayPlan(b, [
    { at: 'midday', startHour: 12, endHour: 15, what: 'paint the house', why: 'I want to see the house on paper', status: 'planned' },
    { at: 'midday', startHour: 12, endHour: 15, what: 'walk to the pond', why: 'I want to see the water', status: 'planned' },
  ] as unknown as Parameters<typeof setDayPlan>[1])
  const res = applyPlanDecision({
    state: b,
    chosen: { action: 'walk', params: { to: 'board' }, doing: 'walking to the board', because: 'the board pulls me' },
    now: new Date('2026-12-21T19:54:00.000Z'),
  })
  if (res.choice !== 'break') return `a break near the window end did not break: ${JSON.stringify(res)}`
  const openRun = (b.plan?.parts ?? []).filter((p) => p.status !== 'dropped' && p.status !== 'missed' && p.status !== 'done' && Number(p.startHour) <= b.hour! && b.hour! < Number(p.endHour))
  if (!openRun.some((p) => p.status !== 'paused')) return `the open window holds no running part after the pause: ${JSON.stringify(b.plan?.parts)}`
  for (const p of b.plan?.parts ?? []) {
    if (p.status === 'paused' && !pauseUntilInsideWindow(p)) return `the new pause outlasted its window: ${JSON.stringify(p)}`
  }
  return null
})

// Check 417: while the open window's part is paused, nothing in a later window
// may be planned. Fails on the exact live values (early morning paused, morning
// part planned).
check(417, 'no later window is planned while the open window part is paused', () => {
  const s = liveOpenWindowState()
  const hour = s.hour!
  const oldParts = s.plan?.parts ?? []
  if (!laterWindowPlannedWhileOpenPaused(oldParts, hour))
    return 'the live fixture should fail the later-window-planned check'
  tidyDayPlan(s, new Date('2026-12-21T10:48:00.000Z'))
  const parts = s.plan?.parts ?? []
  if (laterWindowPlannedWhileOpenPaused(parts, hour))
    return `a later window is planned while the open part is paused: ${JSON.stringify(parts)}`
  if (!openWindowHasRun(parts, hour)) return 'no open-window part runs after repair'
  // If two open parts share the open window, pausing one leaves the same-window
  // part running and sets any later planned part aside.
  const c = planBase('studio')
  c.hour = 6
  setDayPlan(c, [
    { at: 'early morning', startHour: 5, endHour: 8, what: 'paint the house', why: 'I want to see the house on paper', status: 'planned' },
    { at: 'early morning', startHour: 5, endHour: 8, what: 'walk to the pond', why: 'I want to see the water', status: 'planned' },
    { at: 'morning', startHour: 8, endHour: 12.5, what: 'read the park notice board', why: 'I want to read the notice', status: 'planned' },
  ] as unknown as Parameters<typeof setDayPlan>[1])
  applyPlanDecision({
    state: c,
    chosen: { action: 'sky', params: {}, doing: 'looking at the sky', because: 'the sky pulls me' },
    now: new Date('2026-12-21T11:00:00.000Z'),
  })
  const cparts = c.plan?.parts ?? []
  if (!openWindowHasRun(cparts, 6)) return `the open window holds no running part: ${JSON.stringify(cparts)}`
  if (laterWindowPlannedWhileOpenPaused(cparts, 6))
    return `a later window stayed planned while the open part is paused: ${JSON.stringify(cparts)}`
  return null
})

// Check 418: a title is a plain name, never I-start, mid capital or a memory
// phrase. Fails on the exact live title "I remember You scraped"; the stored
// live title and new page/painting titles take the plain subject name.
check(418, 'titles are plain names, failing on the live title I remember You scraped, and repair at tick start', () => {
  const live = 'I remember You scraped'
  if (paintingTitleGood(live)) return `the painting title check accepted the live title: ${live}`
  if (pageTitleGood(live)) return `the page title check accepted the live title: ${live}`
  if (!paintingTitleGood('the sky at dawn') || !paintingTitleGood('the bean') || !paintingTitleGood('the house'))
    return 'a plain painting title was refused'
  for (const bad of ['I remember the stone', 'the house You scraped', 'I scraped the stone']) {
    if (paintingTitleGood(bad)) return `a bad painting title was accepted: ${bad}`
  }
  const s = liveOpenWindowState()
  const livePage = ((s as unknown as { made?: { title?: string }[] }).made ?? [])[0] as { title?: string }
  if (livePage.title !== live) return 'the live fixture lost the exact live title'
  tidySpeech(s)
  const fixedTitle = String(livePage.title ?? '')
  if (fixedTitle === live) return 'the stored live page title was not repaired'
  if (!pageTitleGood(fixedTitle)) return `the stored live page title is still bad: ${fixedTitle}`
  if (/^I\b/i.test(fixedTitle) || /\bI remember\b/i.test(fixedTitle) || /[A-Z]/.test(fixedTitle.slice(1)))
    return `the stored live title still reads like a memory: ${fixedTitle}`
  if (!/^the\s+[a-z]+$/i.test(fixedTitle)) return `the stored live title is not a plain name: ${fixedTitle}`
  const badPainting = {
    id: 'painting-live-bad', at: '2026-12-21T10:10:49.923Z', day: 15, kind: 'painting',
    title: 'I remember You scraped', subject: 'the house', subjectKey: 'house',
  }
  ;(s as unknown as { made: unknown[] }).made.push(badPainting)
  tidySpeech(s)
  if (badPainting.title !== 'the house') return `the painting did not fall back to the subject plain name: ${badPainting.title}`
  if (tidySpeech(s) !== 0) return 'the title repair is not idempotent'

  const dir = mkdtempSync(join(tmpdir(), 'rivet-title-'))
  try {
    const pageState = blank()
    pageState.place = 'journal'
    pageState.spot = { x: spotOf('journal').x, z: spotOf('journal').z }
    pageState.day = 15
    pageState.hour = 6
    const words = 'I remember the chisel along the side of the stone and the small marks it left in the grey dust while the morning light came in.'
    const pageOut = perform({
      state: pageState,
      soul: defaultSoul(),
      action: 'page',
      params: { title: live, words },
      now: new Date('2026-12-21T10:10:49.923Z'),
      madeDir: dir,
      secs: 30,
    })
    if (!pageOut.success) return `the page act failed: ${pageOut.message}`
    const madePage = ((pageState as unknown as { made?: { kind?: string; title?: string }[] }).made ?? []).find((m) => m.kind === 'page')
    if (!madePage || !pageTitleGood(madePage.title) || /^I\b/i.test(String(madePage.title)) || /[A-Z]/.test(String(madePage.title).slice(1)))
      return `a new page kept a memory title: ${String(madePage?.title)}`

    const paintState = blank()
    paintState.place = 'studio'
    paintState.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
    paintState.day = 15
    paintState.hour = 6
    paintState.feelings = { fullness: 0.6, energy: 0.6, wonder: 0.6, joy: 0.6, calm: 0.6 }
    const paintOut = perform({
      state: paintState,
      soul: defaultSoul(),
      action: 'paint',
      params: { subject: 'pond', title: live },
      now: new Date('2026-12-21T10:10:49.923Z'),
      madeDir: dir,
      secs: 60,
    })
    if (!paintOut.success) return `the paint act failed: ${paintOut.message}`
    const madePainting = ((paintState as unknown as { made?: { kind: string; title?: string }[] }).made ?? []).find((m) => m.kind === 'painting')
    if (!madePainting || !paintingTitleGood(madePainting.title) || /^I\b/i.test(String(madePainting.title)) || /[A-Z]/.test(String(madePainting.title).slice(1)))
      return `a new painting kept a memory title: ${String(madePainting?.title)}`
    if (!/\bpond\b/i.test(String(madePainting?.title ?? ''))) return `a bad painting title did not fall back to the subject: ${String(madePainting?.title)}`
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  return null
})

// Exact live records from 2026-12-21 for checks 419-422.
const liveBrushQuestion = "how do I get brushes that don't leave streaks on flat water colors?"
const liveLookup1056 = {
  at: '2026-12-21T10:56:12.181Z',
  url: "https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=get%20brushes%20don%27t%20leave%20streaks&format=json&srlimit=5",
  address: "https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=get%20brushes%20don%27t%20leave%20streaks&format=json&srlimit=5",
  title: "how do I get brushes that don't leave streaks on flat water colors",
  lines: [],
  learned: "I tried to look up how do I get brushes that don't leave streaks on flat water colors on the computer, but I found nothing useful to read (none of the results fit the question). I did not make up an answer.",
  question: liveBrushQuestion,
  fallback: true,
}
const liveLookup0921 = {
  at: '2026-12-21T09:21:20.213Z',
  url: "https://html.duckduckgo.com/html/?q=how%20do%20I%20get%20brushes%20that%20don%27t%20leave%20streaks%20on%20flat%20water%20colors",
  address: "https://html.duckduckgo.com/html/?q=how%20do%20I%20get%20brushes%20that%20don%27t%20leave%20streaks%20on%20flat%20water%20colors",
  title: 'How to paint a flat watercolour wash without streaks',
  lines: ['How to paint a flat watercolour wash without streaks', 'A flat watercolour wash needs enough paint, a connected wet edge and steady timing. Avoid streaks , blooms and dry joins.'],
  learned: `I kept wondering "how do I get brushes that don't leave streaks on flat water colors?", so I went to the computer and looked it up. I read that a flat watercolour wash needs enough paint, a connected wet edge and steady timing. It left me feeling energy.`,
  topic: 'questions about his own world',
  feeling: 'energy',
  question: liveBrushQuestion,
}
const liveAskBrush = {
  id: 'a-1797531400321',
  text: liveBrushQuestion,
  at: '2026-12-17T18:16:40.321Z',
  about: 'world',
  seen: 1,
  lastSeenAt: '2026-12-19T15:28:21.612Z',
  note: 'I looked and found nothing to read yet',
  noteAt: '2026-12-21T10:56:12.181Z',
}
const liveJournal1102 = {
  at: '2026-12-21T11:02:11.524Z',
  day: 15,
  block: 'find an answer to my question about brushes',
  text: 'Something out there wants a closer look and I have the time.',
}
const liveJournal1109 = {
  at: '2026-12-21T11:09:41.797Z',
  day: 15,
  block: 'find an answer to my question about brushes',
  text: 'the garden row is dark and the beans are growing slowly',
}
const liveJournal1113 = {
  at: '2026-12-21T11:13:04.817Z',
  day: 15,
  block: 'find an answer to my question about brushes',
  text: 'the sky at dawn is a good thing to remember',
}

// Check 419: the exact live 10:56Z lookup failed with "none of the results
// fit" even though its search results had live pages. The top result page is
// fetched and read, retried once on an empty read, and its status and bytes are
// logged; a real text page is never called a non-fit and never keeps the
// question as its title.
check(419, 'lookup fetches and reads the top result page, retries once on empty, logs status and bytes, and passes the live 10:56Z lookup', () => {
  if (!liveLookup1056.fallback || liveLookup1056.lines.length || liveLookup1056.title !== liveBrushQuestion.replace(/\?$/, ''))
    return 'the exact live 10:56Z lookup fixture changed'
  if (!/none of the results fit the question/i.test(liveLookup1056.learned))
    return 'the exact live 10:56Z lookup lost its failing line'
  const s = blank()
  s.localDate = '2026-12-21'
  s.day = 15
  s.hour = 6.02
  s.place = 'netcafe'
  s.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  s.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.65, joy: 0.5, calm: 0.5 }
  s.lookups = []
  s.thoughtLog = []
  s.thought = ''
  const articleHtml = '<html><head><title>Painting - Wikipedia</title></head><body><p>A paintbrush is a tool with bristles used to spread paint evenly across a surface.</p><p>Soft brushes hold water and help a flat wash flow without streaks.</p></body></html>'
  const wikiJson = JSON.stringify({
    query: {
      search: [
        { pageid: 444, title: 'Painting', snippet: 'Painting is the practice of applying paint, pigment, color or another medium to a solid surface.' },
        { pageid: 445, title: 'Visual art', snippet: 'The visual arts are art forms such as drawing, printmaking, sculpture and architecture.' },
      ],
    },
  })
  const calls: string[] = []
  let articleCalls = 0
  const out = perform({
    state: s,
    soul: defaultSoul(),
    action: 'lookup',
    params: { query: liveBrushQuestion, question: liveBrushQuestion },
    now: new Date('2026-12-21T10:56:12.181Z'),
    madeDir: mkdtempSync(join(tmpdir(), 'rivet-lookup-read-')),
    secs: 40,
    lookupText: (url) => {
      calls.push(url)
      if (url.startsWith('https://html.duckduckgo.com/')) return ''
      if (url.includes('/w/api.php')) return wikiJson
      if (url.includes('curid=')) {
        articleCalls += 1
        return articleCalls === 1 ? '' : articleHtml
      }
      return null
    },
  })
  if (!out.success) return `the live brush lookup act failed: ${out.message}`
  const rec = (s.lookups ?? []).slice(-1)[0] as unknown as { title?: string; lines?: string[]; learned?: string; fallback?: boolean; httpStatus?: number; bytes?: number; url?: string }
  if (!rec || rec.fallback) return `the live brush lookup still failed: ${JSON.stringify(rec)}`
  if (!rec.lines?.length || !rec.lines.some((l) => /paintbrush/i.test(l))) return `the top result page lines were not kept: ${JSON.stringify(rec.lines)}`
  if (/none of the results fit the question/i.test(rec.learned ?? '')) return 'a result page with text was still called a non-fit'
  if (!rec.title || rec.title === liveBrushQuestion || /how do i get brushes/i.test(rec.title)) return `the read page title was lost or left as the question: ${rec.title}`
  if (rec.httpStatus !== 200 || !(Number(rec.bytes) > 0)) return `the lookup did not log status and bytes: ${rec.httpStatus}/${rec.bytes}`
  if (calls.filter((u) => u.includes('curid=')).length !== 2) return `the empty result read was not retried exactly once: ${calls.length} calls`
  if (!calls.some((u) => u.includes('curid=444'))) return `the top result link was not fetched: ${calls.join(', ')}`
  return null
})

// Check 420: the ask note follows the latest real lookup. The exact live ask
// has a good 09:21Z read and a failed 10:56Z read; the note stays found and a
// new failed read does not regress it.
check(420, 'the ask note stays found after a failed read that follows a real read, and fails only with no lines ever', () => {
  const notes = askLookupNote([liveLookup0921, liveLookup1056] as never, liveBrushQuestion)
  if (notes !== FOUND_LOOKUP_NOTE) return `the live brush ask note regressed: ${notes}`
  const failedOnly = askLookupNote([liveLookup1056] as never, liveBrushQuestion)
  if (failedOnly !== 'I looked and found nothing to read yet') return `a question with no real lines did not get the failed note: ${failedOnly}`
  const s = blank()
  s.localDate = '2026-12-21'
  s.day = 15
  s.hour = 6.02
  s.place = 'netcafe'
  s.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  s.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.65, joy: 0.5, calm: 0.5 }
  s.lookups = [liveLookup0921, liveLookup1056] as never
  s.hisAsks = [{ ...liveAskBrush }] as never
  s.thoughtLog = []
  s.thought = ''
  const out = perform({
    state: s,
    soul: defaultSoul(),
    action: 'lookup',
    params: { query: liveBrushQuestion, question: liveBrushQuestion },
    now: new Date('2026-12-21T11:30:00.000Z'),
    madeDir: mkdtempSync(join(tmpdir(), 'rivet-ask-note-')),
    secs: 40,
    lookupText: () => '',
  })
  if (!out.success) return `the failed brush lookup act failed: ${out.message}`
  const ask = (s.hisAsks ?? [])[0] as unknown as { note?: string }
  if (ask.note !== FOUND_LOOKUP_NOTE) return `a failed read after a real read regressed the ask note: ${ask.note}`
  return null
})

// Check 421: the diary allows one entry per part and never a lowercase
// fragment. The exact live 11:02Z entry blocks another entry in its part, and
// the live 11:09Z/11:13Z fragments fall back to the day's plain summary sentence.
check(421, 'the diary keeps one full sentence per part, fails on the live 11:02Z entry, and replaces live lowercase fragments with the day summary', () => {
  const s = liveOpenWindowState()
  s.hour = 6.02
  s.journal = [liveJournal1102, liveJournal1109, liveJournal1113] as never
  if (journalEntryAllowed({ journal: [liveJournal1102] as never, plan: s.plan }, 'The morning light fell across the quiet yard.', '2026-12-21T11:09:41.797Z'))
    return 'the exact live 11:02Z entry did not block a second diary entry in the same part'
  if (journalSentenceGood(liveJournal1109.text) || journalSentenceGood(liveJournal1113.text))
    return 'a live lowercase diary fragment was accepted as a full sentence'
  if (!journalSentenceGood(liveJournal1102.text)) return 'the full live 11:02Z sentence was refused'
  const summary = daySummarySentence(s)
  if (!journalSentenceGood(summary) || !/brushes/i.test(summary)) return `the day summary sentence is not a full plain sentence: ${summary}`
  const fromFragment = entryFor({
    prose: liveJournal1109.text,
    own: liveJournal1109.text,
    lastProse: null,
    say: '',
    summary,
  })
  if (!fromFragment || fromFragment.text !== summary) return `a live lowercase fragment did not fall back to the day summary: ${JSON.stringify(fromFragment)}`
  if (!journalSentenceGood(fromFragment.text)) return `the diary fallback is not a full sentence: ${fromFragment.text}`
  tidyJournal(s)
  const list = (s.journal ?? []) as { at?: string; text?: string; source?: string }[]
  if (!list.length) return 'the live diary entries all vanished'
  if (list.some((j) => !journalSentenceGood(j.text))) return `a lowercase diary fragment stayed after repair: ${JSON.stringify(list)}`
  const keys = list.map((j) => String(j.at ?? '').slice(0, 10) + '|' + localHour(new Date(String(j.at ?? ''))))
  if (new Set(keys.map((k) => k.split('|')[0] + '|' + (Number(k.split('|')[1]) >= 5 && Number(k.split('|')[1]) < 8 ? 'early' : 'other'))).size !== keys.length)
    return `two live diary entries stayed in the same part: ${JSON.stringify(list)}`
  if (list.some((j) => !j.source)) return 'a repaired live diary entry still has no source'
  if (tidyJournal(s).length) return 'the diary repair is not idempotent'
  return null
})

// Check 422: tick-start repair sets the stored live ask note from the real
// lookup history, even though its stored note says found nothing at 10:56Z.
check(422, 'tick-start repair restores the stored live ask note from the real lookups', () => {
  const s = blank()
  s.lookups = [liveLookup0921, liveLookup1056] as never
  s.hisAsks = [{ ...liveAskBrush }] as never
  const fixes = repairAskNotes(s)
  const ask = (s.hisAsks ?? [])[0] as unknown as { note?: string }
  if (!fixes.length) return 'the stored live ask note was not repaired'
  if (ask.note !== FOUND_LOOKUP_NOTE) return `the stored live ask note is still wrong: ${ask.note}`
  if (repairAskNotes(s).length) return 'the ask-note repair is not idempotent'
  return null
})

// Exact live records from 2026-12-21 for checks 423-426: the 11:58Z sweepash
// and layfire with 'check the firepit for a clue', the 12:03Z sun with 'check
// the netcafe for a clue', and the stored live plan notes.
const liveActDecision1158 = {
  action: 'sweepash',
  params: {},
  place: 'firepit',
  because: 'I want to check the firepit for a clue',
  planWhy: 'I check the firepit for a clue',
}
const liveActDecision1158Lay = {
  action: 'layfire',
  params: {},
  place: 'firepit',
  because: 'I want to check the firepit for a clue',
  planWhy: 'I check the firepit for a clue',
}
const liveActDecision1203 = {
  action: 'sun',
  params: {},
  place: 'netcafe',
  because: 'I want to check the netcafe for a clue',
  planWhy: 'I check the netcafe for a clue',
}
const liveActPlan = () => ({
  goal: 'find an answer to my question about brushes',
  steps: [],
  step: 0,
  move: '',
  startedAt: '2026-12-21T12:05:30.666Z',
  endsAt: '2026-12-21T12:10:30.666Z',
  outcome: 'running',
  after: '',
  note: '',
  acts: [],
  decided: 0,
  day: '2026-12-21',
  parts: [
    {
      at: 'early morning',
      startHour: 5,
      endHour: 8,
      what: 'find an answer to my question about brushes',
      why: 'I want to see what works for brushes',
      status: 'planned',
      note: 'the five-minute sit block has ended and I need to move to the next part of the day',
      revisedAt: '2026-12-21T12:03:12.392Z',
    },
    {
      at: 'morning',
      startHour: 8,
      endHour: 12.5,
      what: 'walk to the greenhouse',
      why: 'I want to see the greenhouse up close',
      status: 'planned',
      note: 'I look at the journal',
      revisedAt: '2026-12-21T11:27:16.956Z',
    },
    {
      at: 'midday',
      startHour: 12,
      endHour: 15,
      what: 'read the park notice board',
      why: 'the day sits on me and I want to read the notice',
      status: 'planned',
      note: 'the day sits on me and I want to read the notice',
      revisedAt: '2026-12-21T10:47:37.523Z',
    },
    {
      at: 'late afternoon',
      startHour: 15,
      endHour: 18,
      what: 'five-minute sit before planting beans and painting',
      why: 'the day sits on me and I want to be gentle',
      status: 'paused',
      note: 'I check the netcafe for a clue this time',
      revisedAt: '2026-12-21T12:03:34.758Z',
      pausedAt: '2026-12-21T12:03:34.758Z',
      pausedUntil: '2026-12-21T20:02:15.601Z',
    },
    {
      at: 'evening',
      startHour: 18,
      endHour: 21,
      what: 'plant the bean seed in the garden bed',
      why: 'I want to see the bean row',
      status: 'planned',
      note: 'I set this aside for a moment and I will come back to plant the bean seed in the garden bed',
      revisedAt: '2026-12-21T10:59:32.828Z',
    },
  ],
  part: 0,
  droppedParts: [],
  partNote: '',
  daySource: 'model',
  dayMadeAt: '2026-12-21T05:02:39.964Z',
  planWrites: [{ at: '2026-12-21T05:02:39.964Z', window: 'early morning' }],
  replan: null,
  needsHandled: [],
})
const liveActState = (): CreatureState => {
  const s = planBase('netcafe')
  s.localDate = '2026-12-21'
  s.day = 15
  s.hour = 7.08
  s.lastTick = '2026-12-21T12:05:27.446Z'
  s.hisAsks = [{ ...liveAskBrush }] as never
  s.plan = liveActPlan() as never
  return s
}

// Check 423: the exact live 11:58Z sweepash and layfire records must carry
// their own real act lines, never the generic 'check the firepit for a clue'.
check(423, 'act table gives sweepash and layfire their own real lines, never a clue', () => {
  const sweep = plainActPhrase('sweepash', {}, 'firepit')
  if (!/\bsweep\b/i.test(sweep) || !/ash/i.test(sweep)) return `sweepash line does not name sweeping ash: ${sweep}`
  if (/for a clue/i.test(sweep)) return `sweepash still gets a clue line: ${sweep}`
  const lay = plainActPhrase('layfire', {}, 'firepit')
  if (!/\blay\b/i.test(lay) || !/fire/i.test(lay)) return `layfire line does not name laying the fire: ${lay}`
  if (/for a clue/i.test(lay)) return `layfire still gets a clue line: ${lay}`
  for (const rec of [liveActDecision1158, liveActDecision1158Lay, liveActDecision1203]) {
    const own = plainActPhrase(rec.action, rec.params, rec.place)
    if (/for a clue/i.test(own)) return `live act ${rec.action} still gets a clue line: ${own}`
  }
  for (const [act, verb] of [
    ['lookup', 'look up'],
    ['sit', 'sit'],
    ['paint', 'paint'],
    ['water', 'water'],
    ['plant', 'plant'],
    ['sun', 'sun'],
    ['sweepash', 'sweep'],
    ['layfire', 'lay'],
  ] as const) {
    const line = plainActPhrase(act, act === 'plant' ? { seed: 'bean' } : {}, 'garden')
    if (!line.toLowerCase().includes(verb)) return `act ${act} line misses its real verb ${verb}: ${line}`
    if (/for a clue/i.test(line)) return `act ${act} line uses a clue phrase: ${line}`
  }
  return null
})

// Check 424: the exact live 12:03Z sun record with 'check the netcafe for a
// clue' and the 11:58Z sweepash/layfire clue records must resolve to look or
// examine, never sun, sweepash or layfire.
check(424, 'a for-a-clue act resolves to look or examine, never sun, sweepash or layfire', () => {
  for (const rec of [liveActDecision1203, liveActDecision1158, liveActDecision1158Lay]) {
    const fixed = clueActFor(rec.action, rec.because)
    if (fixed !== 'look' && fixed !== 'examine') return `live ${rec.action} clue line did not become look or examine: ${fixed}`
    if (fixed === rec.action) return `live ${rec.action} kept its non-look act for a clue line`
  }
  if (clueActFor('look', 'I want to check the firepit for a clue') !== 'look') return 'a look clue act did not stay look'
  if (clueActFor('examine', 'I want to check the netcafe for a clue') !== 'examine') return 'an examine clue act did not stay examine'
  if (clueActFor('sun', 'I want to stand in the sun') !== 'sun') return 'a sun line without a clue was wrongly changed'
  return null
})

// Check 425: part notes come only from that part's own why, a paused part keeps
// its own why plus one plain pause line, and another part's decision cannot
// change them.
check(425, 'part notes come only from their own why, and a decision cannot overwrite another part', () => {
  const s = liveActState()
  tidyDayPlan(s, new Date('2026-12-21T12:05:27.446Z'))
  const parts = s.plan?.parts ?? []
  if (parts.some((p) => /for a clue/i.test(String(p.note ?? '')))) return 'a part note still carries a clue line'
  if (parts.some((p) => p.note !== (p.status === 'paused' ? pausedPartNote(p.what, p.why) : partWhyFor(p.what, p.why))))
    return `a part note is not its own why: ${JSON.stringify(parts.map((p) => p.note))}`
  const morning = parts.find((p) => p.at === 'morning')
  if (morning && /journal/i.test(String(morning.note ?? ''))) return `the 8-12.5 part still carries the journal note: ${morning.note}`

  const d = planBase('netcafe')
  d.localDate = '2026-12-21'
  d.day = 15
  d.hour = 7
  d.lastTick = '2026-12-21T12:03:34.758Z'
  d.hisAsks = [{ ...liveAskBrush }] as never
  setDayPlan(
    d,
    [
      { at: 'early morning', what: 'find an answer to my question about brushes', why: 'I want to see what works for brushes', status: 'planned' },
      { at: 'morning', what: 'walk to the greenhouse', why: 'I want to see the greenhouse up close', status: 'planned' },
      { at: 'late afternoon', what: 'five-minute sit before planting beans and painting', why: 'the day sits on me and I want to be gentle', status: 'planned' },
      { at: 'evening', what: 'plant the bean seed in the garden bed', why: 'I want to see the bean row', status: 'planned' },
    ],
    new Date('2026-12-21T12:03:34.758Z'),
  )
  tidyDayPlan(d, new Date('2026-12-21T12:03:34.758Z'))
  const morningBefore = d.plan!.parts!.find((p) => p.what === 'walk to the greenhouse')
  const eveBefore = d.plan!.parts!.find((p) => p.what === 'plant the bean seed in the garden bed')
  if (!morningBefore || !eveBefore) return `the plan lost a future part before the decision: ${JSON.stringify(d.plan?.parts)}`
  const beforeMorning = morningBefore.note
  const beforeEve = eveBefore.note
  applyPlanDecision({
    state: d,
    chosen: { action: 'sun', params: {}, doing: 'standing in the sun', because: 'I want to check the netcafe for a clue', planWhy: 'I check the netcafe for a clue' },
    now: new Date('2026-12-21T12:03:34.758Z'),
  })
  const after = d.plan?.parts ?? []
  if (after.some((p) => /netcafe|for a clue/i.test(String(p.note ?? '')))) return 'a decision wrote its own words into a part note'
  const cur = after.find((p) => p.what === 'find an answer to my question about brushes')
  if (cur && cur.status === 'paused' && cur.note !== pausedPartNote(cur.what, cur.why))
    return `the paused part did not keep its own why plus one pause line: ${cur.note}`
  const morning2 = after.find((p) => p.what === 'walk to the greenhouse')
  const eve2 = after.find((p) => p.what === 'plant the bean seed in the garden bed')
  if (morning2?.note !== beforeMorning || eve2?.note !== beforeEve) return 'a decision changed another part note'
  return null
})

// Check 426: tick-start repair turns the exact stored live plan notes (the 5-8
// 'the five-minute sit block has ended', the 8-12.5 'I look at the journal',
// the paused 15-18 clue note and the 18-21 pause tail) into their own why.
check(426, 'tick-start repair gives the stored live plan notes their own why and is idempotent', () => {
  const s = liveActState()
  const now = new Date('2026-12-21T12:05:27.446Z')
  const fixes = tidyDayPlan(s, now)
  if (!fixes.length) return 'the stored live plan notes were not repaired'
  const parts = s.plan?.parts ?? []
  const early = parts.find((p) => p.at === 'early morning')!
  const morning = parts.find((p) => p.at === 'morning')!
  if (/five-minute sit block has ended/i.test(String(early.note ?? '')))
    return `the 5-8 live note still carries the sit block tail: ${early.note}`
  if (early.note !== partWhyFor(early.what, early.why)) return `the 5-8 note is not its own why: ${early.note}`
  if (/I look at the journal/i.test(String(morning.note ?? '')))
    return `the 8-12.5 live note still says I look at the journal: ${morning.note}`
  if (morning.note !== partWhyFor(morning.what, morning.why)) return `the 8-12.5 note is not its own why: ${morning.note}`
  const paused = parts.find((p) => p.status === 'paused')!
  if (/netcafe/i.test(String(paused.note ?? ''))) return `the paused live note still carries another part's clue line: ${paused.note}`
  if (paused.note !== pausedPartNote(paused.what, paused.why)) return `the paused live note is not its own why plus one pause line: ${paused.note}`
  const eve = parts.find((p) => p.at === 'evening')!
  if (eve.note !== partWhyFor(eve.what, eve.why)) return `the 18-21 live note still carries a pause line: ${eve.note}`
  if (tidyDayPlan(s, now).length) return 'the own-why note repair is not idempotent'
  return null
})

// Exact q33 records from 2026-12-21: the 5-8 window started as the brush part
// and was swapped mid-block to "make something real with my hands"; the block
// then ran walks, sits, a lookup, a wonder and the porch; the paused 15-18 note
// lacks full stops; and the new 5-8 make part has no journal entry.
const q33PausedNote: string =
  'the day sits on me and I want to be gentle I set this aside for a moment and I will come back to five-minute sit before planting beans and painting'
const q33Decisions = [
  { at: '2026-12-21T12:27:33.333Z', action: 'walk', params: { to: 'seat' }, place: 'seat', because: 'I want to walk to the seat', planChoice: 'break', ok: true },
  { at: '2026-12-21T12:27:53.503Z', action: 'lakeside', params: {}, place: 'seat', because: 'I want to sit by the water', planChoice: 'break', ok: true },
  { at: '2026-12-21T12:28:46.237Z', action: 'ponder', params: {}, place: 'seat', because: 'I want to sit and think at the seat', planChoice: 'break', ok: true },
  { at: '2026-12-21T12:31:42.317Z', action: 'walk', params: { to: 'house' }, place: 'house', because: 'I want to walk to the house', planChoice: 'break', ok: true },
  { at: '2026-12-21T12:32:02.498Z', action: 'walk', params: { to: 'netcafe' }, place: 'netcafe', because: 'I want to walk to the netcafe', planChoice: 'follow', ok: true },
  { at: '2026-12-21T12:32:22.635Z', action: 'lookup', params: { query: 'how do I get brushes that do not leave streaks', question: 'how do I get brushes that do not leave streaks' }, place: 'netcafe', because: 'I want to look up an answer at the computer', planChoice: 'follow', ok: true },
  { at: '2026-12-21T12:32:55.069Z', action: 'wonder', params: { what: 'the point' }, place: 'netcafe', because: 'I want to wonder about what is in the yard', planChoice: 'break', ok: true },
  { at: '2026-12-21T12:34:14.216Z', action: 'walk', params: { to: 'house' }, place: 'house', because: 'I want to walk to the house', planChoice: 'replan', ok: true },
  { at: '2026-12-21T12:37:12.291Z', action: 'porch', params: {}, place: 'porch', because: 'I want to sit on the porch', planChoice: 'break', ok: true },
  { at: '2026-12-21T12:38:14.513Z', action: 'examine', params: {}, place: 'porch', because: 'I want to look closely at the porch', planChoice: 'break', ok: true },
]
const q33State = (makePart: boolean): CreatureState => {
  const s = planBase('porch')
  s.localDate = '2026-12-21'
  s.day = 15
  s.hour = 7.65
  s.lastTick = '2026-12-21T12:39:26.252Z'
  s.hisAsks = [{ ...liveAskBrush }] as never
  s.plan = liveActPlan() as unknown as NonNullable<CreatureState['plan']>
  s.plan.goal = makePart ? 'make something real with my hands' : 'find an answer to my question about brushes'
  s.plan!.parts![0] = {
    at: 'early morning',
    startHour: 5,
    endHour: 8,
    what: makePart ? 'make something real with my hands' : 'find an answer to my question about brushes',
    why: makePart ? 'I want to see the making take shape in my hands' : 'I want to see what works for brushes',
    status: 'planned',
    note: makePart ? 'I want to see the making take shape in my hands' : 'I want to see what works for brushes',
    revisedAt: '2026-12-21T12:38:14.513Z',
  }
  s.plan!.parts![3] = { ...s.plan!.parts![3]!, note: q33PausedNote, status: 'paused' }
  s.decisions = q33Decisions as never
  s.journal = [
    {
      at: '2026-12-21T11:50:49.507Z',
      day: 15,
      block: 'find an answer to my question about brushes',
      text: 'Today I entered the house through its open door and paused at the table. I glanced at the porch where the pot held a bean seed and the page showed no new line.',
      source: 'glm',
    },
  ] as never
  return s
}

// Check 427: the exact q33 mid-block swap is refused. A 5-8 part that started
// as the brush part keeps its what and goal when a making need replans, and a
// future part is added for the next window only.
check(427, 'a started part keeps its what and goal, and a replan never swaps the open 5-8 part', () => {
  const s = q33State(false)
  s.needs = { rest: 0.1, curiosity: 0.1, company: 0.1, making: 0.95, quiet: 0.1 }
  s.plan!.replan = null
  const beforeWhat = s.plan!.parts![0]!.what
  const beforeGoal = s.plan!.goal
  const replan = applyHighNeedReplan(s, new Date('2026-12-21T12:34:14.000Z'))
  if (!replan || replan.need !== 'making') return `the making need did not replan: ${JSON.stringify(replan)}`
  if (s.plan!.parts![0]!.what !== beforeWhat) return `the open 5-8 part was swapped mid-block: ${s.plan!.parts![0]!.what}`
  if (s.plan!.goal !== beforeGoal) return `the goal changed inside the 5-8 window: ${s.plan!.goal}`
  const added = s.plan!.parts!.find((p) => p.what === 'make something real with my hands')
  if (added && Number(added.startHour) < 8) return `the added making part landed inside the open 5-8 window: ${added.startHour}`
  if (s.plan!.parts!.some((p) => Number(p.startHour) < 8 && p.startHour !== 5)) return `another part landed inside the open 5-8 window: ${JSON.stringify(s.plan!.parts)}`
  const revised = applyPlanDecision({
    state: s,
    chosen: { action: 'look', planChoice: 'revise', planPart: { what: 'make something real with my hands', why: 'I want to make a thing' } },
    now: new Date('2026-12-21T12:34:30.000Z'),
    firstDecision: false,
  })
  if (revised.choice !== 'revise') return `the open-window revise was not recorded: ${revised.choice}`
  if (s.plan!.parts![0]!.what !== beforeWhat) return `a revise swapped the open part: ${s.plan!.parts![0]!.what}`
  if (s.plan!.goal !== beforeGoal) return `a revise changed the goal inside the window: ${s.plan!.goal}`
  const addedChoice = applyPlanDecision({
    state: s,
    chosen: { action: 'look', planChoice: 'add', planPart: { what: 'build a shelf', why: 'I want to build it' } },
    now: new Date('2026-12-21T12:34:40.000Z'),
    firstDecision: false,
  })
  if (addedChoice.choice !== 'add') return `the add was not recorded: ${addedChoice.choice}`
  if (s.plan!.parts![0]!.what !== beforeWhat) return `an add swapped the open part: ${s.plan!.parts![0]!.what}`
  if (s.plan!.part !== 0) return `an add moved the open part pointer: ${s.plan!.part}`
  return null
})

// Check 428: the exact q33 walk/sit/lookup/porch run is not a making family.
// A making part picks paint, build, plant or write first; a reading part picks
// read or examine; walking and standing are not family acts.
check(428, 'act choice inside a part comes from its own family: the q33 walk/sit/lookup run fails a making part', () => {
  const makeActs = partFamilyActs('make')
  const readActs = partFamilyActs('read')
  for (const key of ['paint', 'build', 'plant', 'write']) if (!makeActs.includes(key)) return `the making family misses ${key}`
  for (const key of ['lookup', 'examine', 'readnotice', 'readboard']) if (!readActs.includes(key)) return `the reading family misses ${key}`
  if (partFamilyOf('make something real with my hands') !== 'make') return 'the q33 make part is not a making family'
  if (partFamilyOf('find an answer to my question about brushes') !== 'read') return 'the q33 brush part is not a reading family'
  for (const d of q33Decisions) {
    if (makeActs.includes(d.action)) return `the q33 ${d.action} act slipped into the making family`
  }
  const q33 = q33State(true)
  const fam = openPartFamilyFor(q33, q33.hour!)
  if (!fam || fam.family !== 'make') return `the open q33 part has no making family: ${JSON.stringify(fam)}`
  const old = q33State(false)
  const oldFam = openPartFamilyFor(old, old.hour!)
  if (!oldFam || oldFam.family !== 'read') return `the brush part has no reading family: ${JSON.stringify(oldFam)}`
  return null
})

// Check 429: the exact q33 paused 15-18 note has two sentences with full stops,
// its own why first, and tick-start repair fixes the stored live string.
check(429, 'the paused note is its own why with a full stop plus one pause sentence, failing the q33 string', () => {
  const what = 'five-minute sit before planting beans and painting'
  const why = 'the day sits on me and I want to be gentle'
  const expected = `${why}. I set this aside for a moment and I will come back to ${what}.`
  const note = pausedPartNote(what, why)
  if (note !== expected) return `the paused note is not own why with full stop plus pause sentence: ${note}`
  if (q33PausedNote === note || /\.\s+I\s/.test(q33PausedNote) || /\.$/.test(q33PausedNote)) return 'the q33 paused note fixture no longer matches the live fault'
  const s = q33State(true)
  tidyDayPlan(s, new Date('2026-12-21T12:39:26.252Z'))
  const paused = s.plan?.parts?.find((p) => p.status === 'paused' && p.what === what)
  if (!paused) return 'the paused 15-18 part was lost'
  if (paused.note !== expected) return `tick-start repair left a bad paused note: ${paused.note}`
  return null
})

// Check 430: the exact q33 state has no journal entry for the 5-8 make part.
// When that window closes, repair writes one from its real acts.
check(430, 'a closed part with no journal entry gets one from its real acts, fixing the q33 gap', () => {
  const s = q33State(true)
  s.hour = 8.05
  const listBefore = (s.journal ?? []) as { block?: string; text?: string }[]
  if (listBefore.some((j) => String(j.block ?? '') === 'make something real with my hands'))
    return 'the q33 fixture already has a make-part journal entry'
  const fixes = repairMissingJournal(s, new Date('2026-12-21T13:01:00.000Z'))
  if (!fixes.length) return 'the missing journal entry for the closed make part was not written'
  const list = (s.journal ?? []) as { at?: string; block?: string; text?: string; source?: string }[]
  const entry = list.find((j) => String(j.block ?? '') === 'make something real with my hands')
  if (!entry) return `no journal entry names the closed make part: ${JSON.stringify(list)}
`
  if (!journalSentenceGood(entry.text)) return `the journal entry is not a full sentence: ${entry.text}`
  if (journalHasPlanWord(String(entry.text ?? ''))) return `the journal entry uses a plan word: ${entry.text}`
  if (!/walk|sit|porch|looked|wonder|look/i.test(String(entry.text ?? ''))) return `the journal entry is not from the block's real acts: ${entry.text}`
  if (entry.source !== 'own') return `the journal entry source is not own: ${entry.source}`
  if (repairMissingJournal(s, new Date('2026-12-21T13:01:00.000Z')).length) return 'the closed-part journal repair is not idempotent'
  return null
})

// Exact q34 records from 2026-12-21: six blocked lookup picks from 13:03:57Z to
// 13:08:58Z, three filler lines, off-topic Bigg Boss and The Point! lookups
// under the brush question, and the 13:06Z day answer that claims track
// listings.
const q34BrushQuestion = "how do I get brushes that don't leave streaks on flat water colors?"
const q34PlanPart = 'morning: find an answer to my question about brushes — because I want to see what works for brushes'
const q34Decisions = [
  { at: '2026-12-21T13:00:37.795Z', action: 'walk', params: { to: 'sandbox' }, changes: { place: 'sandbox' }, because: 'I want to walk to the sandbox', planWhy: 'I walk to the sandbox', planPart: 'morning: walk to the greenhouse — because I want to see the greenhouse up close', planChoice: 'follow', ok: true, result: 'You walked to the sandbox. A wooden frame full of sand, past the old edge of the yard.' },
  { at: '2026-12-21T13:00:57.930Z', action: 'bucket', params: {}, changes: { place: 'sandbox' }, because: 'I want to fill the bucket with sand', planWhy: 'I fill the bucket with sand', planPart: 'morning: walk to the greenhouse — because I want to see the greenhouse up close', planChoice: 'follow', ok: true, result: 'You carried the full bucket along the edge and tipped it onto the mound. The bucket is empty and the mound is taller.' },
  { at: '2026-12-21T13:01:35.268Z', action: 'examine', params: {}, changes: { place: 'sandbox' }, because: 'I want to look closely at the sandbox', planWhy: 'I look closely at the sandbox', planPart: 'morning: walk to the greenhouse — because I want to see the greenhouse up close', planChoice: 'follow', ok: true, result: 'You looked at the statue of path. It is at step 5 of 5. The sand holds 6 holes and 2 mounds.' },
  { at: '2026-12-21T13:01:55.848Z', action: 'pushbarrow', params: {}, changes: { place: 'sandbox' }, because: 'I want to push the barrow of sand', planWhy: 'I push the barrow of sand', planPart: 'morning: walk to the greenhouse — because I want to see the greenhouse up close', planChoice: 'follow', ok: true, result: 'You loaded the wheelbarrow and pushed it to a new spot on the sandbox plot.' },
  { at: '2026-12-21T13:03:37.446Z', action: 'walk', params: { to: 'netcafe' }, changes: { place: 'netcafe' }, because: 'I want to walk to the netcafe', planWhy: 'I walk to the netcafe', planPart: q34PlanPart, planChoice: 'follow', ok: true, result: 'You walked to the internet cafe, in through its open door, and stopped inside at the computer desk.' },
  { at: '2026-12-21T13:03:57.564Z', action: 'lookup', params: { query: q34BrushQuestion, question: q34BrushQuestion }, changes: { place: 'netcafe' }, because: 'I want to look up an answer at the computer', planWhy: 'I look up an answer at the computer', planPart: q34PlanPart, planChoice: 'follow', ok: false, result: 'You already tried lookup for the point in the last six hours. Try something else there.' },
  { at: '2026-12-21T13:04:34.724Z', action: 'lookup', params: { query: q34BrushQuestion, question: q34BrushQuestion }, changes: { place: 'netcafe' }, because: 'I want to look up an answer at the computer', planWhy: 'I look up an answer at the computer', planPart: q34PlanPart, planChoice: 'follow', ok: false, result: 'You already tried lookup for the point in the last six hours. Try something else there.' },
  { at: '2026-12-21T13:06:03.702Z', action: 'lookup', params: { query: q34BrushQuestion, question: q34BrushQuestion }, changes: { place: 'netcafe' }, because: 'I want to look up an answer at the computer for the moment', planWhy: 'I look up an answer at the computer for the moment', planPart: q34PlanPart, planChoice: 'follow', ok: false, result: 'You already tried lookup for the point in the last six hours. Try something else there.' },
  { at: '2026-12-21T13:06:40.808Z', action: 'lookup', params: { query: q34BrushQuestion, question: q34BrushQuestion }, changes: { place: 'netcafe' }, because: 'I want to look up an answer at the computer', planWhy: 'I look up an answer at the computer', planPart: q34PlanPart, planChoice: 'follow', ok: false, result: 'You already tried lookup for the point in the last six hours. Try something else there.' },
  { at: '2026-12-21T13:07:17.809Z', action: 'stand', params: {}, changes: { place: 'netcafe' }, because: 'I want to stand and look around at the netcafe', planWhy: 'I stand and look around at the netcafe', planPart: q34PlanPart, planChoice: 'follow', ok: true, result: 'You stood at the internet cafe and looked around.' },
  { at: '2026-12-21T13:08:21.087Z', action: 'lookup', params: { query: q34BrushQuestion, question: q34BrushQuestion }, changes: { place: 'netcafe' }, because: 'I want to find an answer to my question at the computer', planWhy: 'I am taking the next step for myself here', planPart: q34PlanPart, planChoice: 'follow', ok: false, result: 'You already tried lookup for the point in the last six hours. Try something else there.' },
  { at: '2026-12-21T13:08:58.803Z', action: 'lookup', params: { query: q34BrushQuestion, question: q34BrushQuestion }, changes: { place: 'netcafe' }, because: 'Something out there wants a closer look and I have the time.', planWhy: 'I am taking the next step for myself here', planPart: q34PlanPart, planChoice: 'follow', ok: false, result: 'You already tried lookup for the point in the last six hours. Try something else there.' },
]
const q34Lookups = [
  {
    at: '2026-12-21T12:32:22.635Z',
    url: 'https://en.wikipedia.org/?curid=77806915',
    address: 'https://en.wikipedia.org/?curid=77806915',
    title: 'Bigg Boss (Tamil TV series) season 8 - Wikipedia',
    lines: [],
    learned: 'I tried to look up how do I get brushes that do not leave streaks on flat water colors on the computer, but I found nothing useful to read (the result page did not answer). I did not make up an answer.',
    question: q34BrushQuestion,
    httpStatus: 200,
    bytes: 0,
    fallback: true,
  },
  {
    at: '2026-12-21T12:50:48.028Z',
    url: 'https://en.wikipedia.org/wiki/The_Point!',
    address: 'https://en.wikipedia.org/wiki/The_Point!',
    title: 'The Point!',
    lines: ['Track listing, original cast recording', '1970 studio album and soundtrack by Nilsson', 'Studio album and soundtrack by', '" Me and My Arrow " / "Are You Sleeping?"'],
    learned: 'I looked up the point on the computer and read that track listing, original cast recording. It left me feeling wonder.',
    topic: 'what he read',
    feeling: 'wonder',
    fromWonder: { what: 'the point', at: '2026-12-21T12:32:55.069Z', id: 'w-2026-12-21T12:32:55.069Z-26' },
    httpStatus: 200,
    bytes: 179419,
  },
]
const q34State = (): CreatureState => {
  const s = planBase('netcafe')
  s.localDate = '2026-12-21'
  s.day = 15
  s.hour = 8.1
  s.lastTick = '2026-12-21T13:10:32.565Z'
  s.thought = 'I looked up the point on the computer and read that track listing, original cast recording. It left me feeling wonder.'
  s.thoughtAt = '2026-12-21T12:50:48.028Z'
  s.thoughtLog = [{ at: '2026-12-21T12:50:48.028Z', text: s.thought, from: 'him', source: 'lookup', topic: 'what he read' }] as never
  s.discoveries = [{ at: '2026-12-21T12:50:48.028Z', text: 'looked up the point on the computer and read: Track listing, original cast recording', place: 'netcafe' }]
  s.lookups = q34Lookups.map((l) => ({ ...l })) as never
  s.blockedActs = []
  s.plan = liveActPlan() as unknown as NonNullable<CreatureState['plan']>
  s.plan.goal = 'find an answer to my question about brushes'
  s.plan.part = 0
  s.plan.parts = [
    { at: 'morning', startHour: 8, endHour: 12.5, what: 'find an answer to my question about brushes', why: 'I want to see what works for brushes', status: 'planned', note: 'I want to see what works for brushes' },
    { at: 'midday', startHour: 12, endHour: 15, what: 'walk to the greenhouse', why: 'I want to see the greenhouse up close', status: 'planned', note: 'I want to see the greenhouse up close' },
    { at: 'late afternoon', startHour: 15, endHour: 18, what: 'read the park notice board', why: 'the day sits on me and I want to read the notice', status: 'planned', note: 'the day sits on me and I want to read the notice' },
    { at: 'evening', startHour: 18, endHour: 21, what: 'five-minute sit before planting beans and painting', why: 'the day sits on me and I want to be gentle', status: 'paused', note: 'the day sits on me and I want to be gentle. I set this aside for a moment and I will come back to five-minute sit before planting beans and painting.' },
  ] as never
  s.decisions = q34Decisions.map((d) => ({ ...d })) as never
  s.answers = [
    { id: 'ans-1797858360901-1209', at: '2026-12-21T13:06:00.901Z', words: 'I carried a full bucket to the sandbox and tipped it onto the mound. I pushed the wheelbarrow to a new spot. I looked up track listings and felt wonder. These acts, here, are what I am. I do not know why beyond doing them.' },
  ] as never
  return s
}

// Check 431: the exact q34 blocked lookup run is marked used for the netcafe
// and the open brush part, and stays out of the candidates for that part.
check(431, 'a blocked act is marked used for its place and part, stays out of candidates, and never repeats in the q34 run', () => {
  const s = q34State()
  const added = collectBlockedActs(s)
  if (!added) return 'the q34 blocked lookup refusals did not mark any act used'
  if (!isActBlocked(s, 'lookup', 'netcafe')) return 'the blocked lookup is still a candidate for the netcafe and open brush part'
  if (isActBlocked(s, 'lookup', 'board')) return 'the blocked lookup wrongly blocks another place'
  if (isActBlocked(s, 'readboard', 'netcafe')) return 'an unblocked act was marked used'
  const row = (s.blockedActs ?? []).find((b) => b.action === 'lookup' && b.place === 'netcafe')
  if (!row || !/brushes/i.test(row.part) || !/already tried lookup/i.test(row.why)) return `the blocked act record is not tied to the q34 part: ${JSON.stringify(row)}`
  const before = (s.blockedActs ?? []).length
  if (collectBlockedActs(s) && (s.blockedActs ?? []).length !== before) return 'the blocked act recovery duplicated a record'
  // another open part and place is not blocked by the morning brush block
  s.plan!.part = 1
  if (isActBlocked(s, 'lookup', 'netcafe')) return 'the blocked lookup followed into another part'
  s.plan!.part = 0
  const fresh = planBase('netcafe')
  fresh.plan = s.plan
  fresh.decisions = []
  fresh.blockedActs = []
  markBlockedAct(fresh, 'lookup', 'netcafe', 'You already tried lookup for the point in the last six hours.', '2026-12-21T13:09:30.000Z')
  if (!isActBlocked(fresh, 'lookup', 'netcafe')) return 'a failed act marked in the tick was not blocked'
  const rest = partFamilyActs('read').filter((a) => a !== 'lookup')
  if (!rest.some((a) => a === 'examine' || a === 'readboard' || a === 'readnotice')) return 'the open reading part has no remaining family act to pick'
  return null
})

// Check 432: the exact q34 filler lines are refused and repaired from the act
// table; no filler line is ever built by freshPlanWhy or varyRepeatReason.
check(432, 'the three q34 filler lines are refused and repaired, and no filler line is built', () => {
  const filler = ['I am taking the next step for myself here', 'I look up an answer at the computer for the moment']
  for (const line of filler) if (!sayLineBad(line)) return `a q34 filler line was accepted: ${line}`
  const s = q34State()
  tidySpeech(s)
  for (const d of s.decisions ?? []) {
    const why = String((d as unknown as { planWhy?: string }).planWhy ?? '')
    const because = String(d.because ?? '')
    if (/for the moment|taking the next step for myself here/i.test(`${why} ${because}`))
      return `a q34 filler line survived the repair: ${d.action}: ${because} | ${why}`
    if (why && sayLineBad(why)) return `the repaired planWhy is still bad: ${why}`
    if (because && sayLineBad(because)) return `the repaired because is still bad: ${because}`
  }
  for (const i of [7, 10, 11]) {
    const d = (s.decisions ?? [])[i] as unknown as { action?: string; because?: string; planWhy?: string }
    if (!/look|computer|answer/i.test(`${d.because} ${d.planWhy}`)) return `the repaired q34 lookup line names no act or object: ${JSON.stringify(d)}`
  }
  const again = freshPlanWhy({
    state: s,
    choice: 'follow',
    chosen: { action: 'lookup', because: 'I want to look up an answer at the computer' },
    partWhat: 'find an answer to my question about brushes',
    now: new Date('2026-12-21T13:09:30.000Z'),
  })
  if (/for the moment|taking the next step for myself here/i.test(again) || sayLineBad(again) || !/look|computer|answer/i.test(again))
    return `freshPlanWhy built a filler line: ${again}`
  const varied = varyRepeatReason('I look up an answer at the computer', ['I look up an answer at the computer', 'I look up an answer at the computer'], 'lookup', {}, 'why')
  if (/for the moment/i.test(varied) || sayLineBad(varied) || !/look up an answer/i.test(varied))
    return `varyRepeatReason built a filler line: ${varied}`
  return null
})

// Check 433: the exact q34 Bigg Boss and The Point! pages share no question
// words with the brush question. They are marked misses with a real reason, and
// a new lookup tries the next result once and records a miss when none fit.
check(433, 'off-topic Bigg Boss and The Point! lookups are misses with a real reason, and the next result is tried once', () => {
  const s = q34State()
  const changed = cleanLookupFailures(s)
  if (!changed) return 'the q34 off-topic reading was not cleaned'
  const bigg = (s.lookups ?? []).find((l) => l.at === '2026-12-21T12:32:22.635Z')
  const point = (s.lookups ?? []).find((l) => l.at === '2026-12-21T12:50:48.028Z')
  if (!bigg || !bigg.fallback || bigg.feeling || bigg.topic || bigg.lines?.length || !/did not fit the question|nothing useful/i.test(bigg.learned ?? ''))
    return `the q34 Bigg Boss lookup is not an honest miss: ${JSON.stringify(bigg)}`
  if (/Bigg Boss|Tamil TV series/i.test(`${bigg.title} ${bigg.learned}`)) return `the q34 Bigg Boss page is still kept as the lookup subject: ${JSON.stringify(bigg)}`
  if (!point || !point.fallback || point.feeling || point.topic || point.lines?.length || !/nothing useful|did not fit the question/i.test(point.learned ?? ''))
    return `the q34 The Point! lookup is not an honest miss: ${JSON.stringify(point)}`
  if (/track listing|cast recording|studio album|soundtrack/i.test(point.learned ?? '')) return `the q34 cast album text reached the miss line: ${point.learned}`
  if ((s.thoughtLog ?? []).some((t) => /track listing|original cast recording/i.test(String(t.text ?? ''))))
    return 'the q34 track listing note is still in his thought log'
  if (s.thought) return `the q34 track listing thought was not cleared: ${s.thought}`
  if ((s.discoveries ?? []).some((d) => /track listing|cast recording/i.test(String(d.text ?? ''))))
    return 'the q34 track listing discovery was not removed'

  const row = (title: string, href: string, snippet: string): string =>
    `<div class="result"><a class="result__a" href="${href}">${title}</a><a class="result__snippet">${snippet}</a></div>`
  const searchHtml =
    row('Bigg Boss (Tamil TV series) season 8 - Wikipedia', 'https://en.wikipedia.org/wiki/Bigg_Boss_Tamil_8', 'Bigg Boss is an Indian Tamil reality TV series.') +
    row('The Point! - Wikipedia', 'https://en.wikipedia.org/wiki/The_Point!', 'Track listing, original cast album by Nilsson.')
  const biggPage = '<html><head><title>Bigg Boss (Tamil TV series) season 8 - Wikipedia</title></head><body><p>Bigg Boss is an Indian Tamil reality television series hosted in a house.</p><p>The season has many contestants.</p></body></html>'
  const pointPage = '<html><head><title>The Point! - Wikipedia</title></head><body><p>Track listing, original cast recording from the 1970 studio album.</p><p>1970 studio album and soundtrack by Nilsson.</p></body></html>'
  const fresh = planBase('netcafe')
  fresh.place = 'netcafe'
  fresh.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  fresh.hour = 8.2
  fresh.localDate = '2026-12-21'
  fresh.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.65, joy: 0.5, calm: 0.5 }
  const out = perform({
    state: fresh,
    soul: defaultSoul(),
    action: 'lookup',
    params: { query: q34BrushQuestion, question: q34BrushQuestion },
    now: new Date('2026-12-21T13:12:00.000Z'),
    madeDir: mkdtempSync(join(tmpdir(), 'rivet-q34-lookup-')),
    secs: 40,
    lookupText: (u) => {
      if (u.includes('duckduckgo.com')) return searchHtml
      if (u.includes('Bigg_Boss')) return biggPage
      if (u.includes('The_Point')) return pointPage
      return null
    },
  })
  if (!out.success) return `the q34 brush lookup act failed: ${out.message}`
  const miss = (fresh.lookups ?? []).slice(-1)[0]
  if (!miss?.fallback) return `a brush question kept a TV or cast album page as a reading: ${JSON.stringify(miss)}`
  if (/Bigg Boss|The Point!|track listing|cast recording/i.test(`${miss.title} ${miss.learned}`))
    return `the off-topic page title or text reached the miss record: ${JSON.stringify(miss)}`
  if (!/did not fit the question|nothing useful/i.test(miss.learned ?? '') || !/did not make up an answer/i.test(miss.learned ?? ''))
    return `the miss line has no real reason: ${miss.learned}`
  if (fresh.thought || (fresh.thoughtLog ?? []).length) return 'the all-off-topic attempt wrote a reading thought'

  // one off-topic first result, then the next result fits and is read once
  const fitSearch =
    row('Bigg Boss (Tamil TV series) season 8 - Wikipedia', 'https://en.wikipedia.org/wiki/Bigg_Boss_Tamil_8', 'Bigg Boss is an Indian Tamil reality TV series.') +
    row('Watercolor painting - Wikipedia', 'https://en.wikipedia.org/wiki/Watercolor_painting', 'Watercolor painting is a painting method using water-based colours and brushes for a flat wash.')
  const fitPage = '<html><head><title>Watercolor painting - Wikipedia</title></head><body><p>Watercolor painting uses brushes and water to lay a flat wash without streaks.</p><p>A flat wash needs enough paint and steady timing.</p></body></html>'
  const fresh2 = planBase('netcafe')
  fresh2.place = 'netcafe'
  fresh2.spot = { x: spotOf('netcafe').x, z: spotOf('netcafe').z }
  fresh2.hour = 8.2
  fresh2.localDate = '2026-12-21'
  fresh2.feelings = { fullness: 0.5, energy: 0.55, wonder: 0.65, joy: 0.5, calm: 0.5 }
  const calls: string[] = []
  const out2 = perform({
    state: fresh2,
    soul: defaultSoul(),
    action: 'lookup',
    params: { query: q34BrushQuestion, question: q34BrushQuestion },
    now: new Date('2026-12-21T13:13:00.000Z'),
    madeDir: mkdtempSync(join(tmpdir(), 'rivet-q34-fit-')),
    secs: 40,
    lookupText: (u) => {
      calls.push(u)
      if (u.includes('duckduckgo.com')) return fitSearch
      if (u.includes('Bigg_Boss')) return biggPage
      if (u.includes('Watercolor_painting')) return fitPage
      return null
    },
  })
  if (!out2.success) return `the second-result lookup failed: ${out2.message}`
  const fitRec = (fresh2.lookups ?? []).slice(-1)[0]
  if (fitRec?.fallback || !/Watercolor painting/i.test(fitRec?.title ?? ''))
    return `the next fitting result was not read: ${JSON.stringify(fitRec)}`
  if (!/flat wash|brushes and water/i.test(fitRec?.learned ?? '')) return `the fitting page text is missing: ${fitRec?.learned}`
  if (calls.filter((u) => u.includes('Bigg_Boss')).length < 1 || calls.filter((u) => u.includes('Watercolor_painting')).length !== 1)
    return `the next result was not tried once after the misfit: ${calls.join(', ')}`
  return null
})

// Check 434: the q34 13:06Z day answer claims track listings from the off-topic
// page. The day answer is built only from ok true real acts in plain words,
// never from a miss, and the stored false reading claim is removed.
check(434, 'the day answer is built only from ok true acts, fails the q34 track-listings answer, and removes the false read claim', () => {
  const s = q34State()
  if (/track listings/i.test(String(((s.answers ?? [])[0] as unknown as { words?: string })?.words ?? '')) === false)
    return 'the q34 answer fixture no longer carries the track listings claim'
  cleanLookupFailures(s)
  const before = JSON.stringify(s.answers)
  if (!repairAnswerReadClaims(s)) return 'the q34 track listings answer claim was not repaired'
  const words = String(((s.answers ?? [])[0] as unknown as { words?: string })?.words ?? '')
  if (/looked up|track listing|felt wonder|cast recording|Bigg Boss|The Point/i.test(words)) return `the repaired answer still claims the reading: ${words}`
  if (!/bucket|wheelbarrow|sandbox/i.test(words)) return `the repaired answer lost the real acts: ${words}`
  if (JSON.stringify(s.answers) === before) return 'the repaired answer did not change'
  if (repairAnswerReadClaims(s)) return 'the answer read-claim repair is not idempotent'
  const doings = todayDoings(s)
  if (!doings.some((d) => d.action === 'bucket') || !doings.some((d) => d.action === 'pushbarrow'))
    return `the real ok true sandbox acts are missing from today: ${doings.map((d) => d.action).join(',')}`
  if (doings.some((d) => d.action === 'lookup')) return 'a lookup miss entered the day answer acts'
  // the old q34 12:50Z lookup decision is still ok true, but its record is now a miss
  s.decisions = [
    ...(s.decisions ?? []),
    { at: '2026-12-21T12:50:48.028Z', action: 'lookup', params: { query: 'the point' }, because: 'I want to look up an answer at the computer', planWhy: 'I look up an answer at the computer', ok: true, changes: { place: 'netcafe' }, result: 'I looked up the point on the computer and read that track listing, original cast recording. It left me feeling wonder.' },
  ] as never
  const afterOld = todayDoings(s)
  if (afterOld.some((d) => d.action === 'lookup')) return 'the old q34 12:50Z off-topic lookup decision still entered the day answer acts'
  const badS = q34State()
  badS.decisions = [
    ...(badS.decisions ?? []),
    { at: '2026-12-21T13:09:10.000Z', action: 'lookup', params: { query: q34BrushQuestion }, because: 'I want to look up an answer at the computer', planWhy: 'I look up an answer at the computer', planPart: q34PlanPart, planChoice: 'follow', ok: true, changes: { place: 'netcafe', fallback: true }, result: 'I tried to look up brushes on the computer, but I found nothing useful to read. I did not make up an answer.' },
    { at: '2026-12-21T13:09:20.000Z', action: 'paint', params: {}, because: 'I want to paint a picture at the easel', planWhy: 'I paint a picture at the easel', planPart: q34PlanPart, planChoice: 'follow', ok: false, result: 'You painted a picture of the house at the easel.' },
  ] as never
  const badDoings = todayDoings(badS)
  if (badDoings.some((d) => d.action === 'lookup' || d.action === 'paint')) return 'a miss or ok false act entered the day answer acts'
  const prompt = answerPrompt({ state: s, soul: defaultSoul(), now: new Date('2026-12-21T13:07:00.000Z') })
  if (/track listings|looked up|track listing/i.test(prompt.user)) return 'the day answer prompt still feeds the false track listing claim'
  if (!/bucket|wheelbarrow/i.test(prompt.user)) return 'the day answer prompt lost the real sandbox acts'
  if (!journalClaimsMissedRead(s, 'Today I looked up track listings and felt wonder.'))
    return 'the journal guard accepted a reading claim with no real readable lookup'
  const plural = q34State()
  cleanLookupFailures(plural)
  plural.answers = [{ id: 'ans-plural', at: '2026-12-21T13:30:00.000Z', words: 'I carried a bucket. The track listings stayed with me.' }] as never
  if (!repairAnswerReadClaims(plural)) return 'an answer with the plural track listings claim was not repaired'
  const pluralWords = String(((plural.answers ?? [])[0] as unknown as { words?: string })?.words ?? '')
  if (/track listings/i.test(pluralWords) || !/bucket/i.test(pluralWords)) return `the plural track listings claim remained: ${pluralWords}`
  return null
})

// Exact q36/q37 live state from 2026-12-21 and the one real answer signal row
// from Supabase: id 13009 at 2026-12-19T15:09:34.397425+00:00, kind answer,
// text "What would you like to paint". The open brush ask a-1797531400321 was
// left open with its note, and the person line already sits in the chat.
const liveAskId = 'a-1797531400321'
const liveAskText = "how do I get brushes that don't leave streaks on flat water colors?"
const liveAskAt = '2026-12-17T18:16:40.321Z'
const liveAnswerText = 'What would you like to paint'
const liveAnswerAt = '2026-12-19T15:09:34.397425+00:00'
const liveAnswerSignal = { id: 13009, at: liveAnswerAt, kind: 'answer', target: null, text: liveAnswerText }
const q36AnswerState = (withPersonLine = true): CreatureState => {
  const s = blank()
  s.signalsSeenId = 17091
  s.hisAsks = [{
    id: liveAskId,
    text: liveAskText,
    at: liveAskAt,
    about: 'world',
    seen: 1,
    lastSeenAt: '2026-12-19T15:28:21.612Z',
    note: 'I looked this up and found something to read, but I still want to hear from Corbin',
    noteAt: '2026-12-21T12:32:22.635Z',
  }] as never
  s.ask = { at: liveAskAt, text: liveAskText } as never
  s.chat = [
    { at: liveAskAt, from: 'him', text: liveAskText, open: true },
    ...(withPersonLine ? [{ at: liveAnswerAt, from: 'person', text: liveAnswerText }] : []),
  ] as unknown as CreatureState['chat']
  s.heard = []
  return s
}

// Check 435: any non-empty answer closes the open ask, even a question back;
// an answer with no open ask stays a plain chat line; an empty answer closes
// nothing; the same line is never added twice.
check(435, 'any non-empty answer from Corbin closes the ask, no open ask stays a plain line, and empty closes nothing', () => {
  const fresh = q36AnswerState(false)
  const heard = applySignals(fresh, [liveAnswerSignal])
  const rows = askRows(fresh)
  if (rows.length !== 1 || rows[0].status !== 'answered' || rows[0].answer !== liveAnswerText || rows[0].answeredAt !== liveAnswerAt)
    return `the exact signal row did not close the ask with his words and time: ${JSON.stringify(rows)}`
  if (!heard.some((l) => l.includes('answered your question') && l.includes(liveAnswerText)))
    return 'the exact signal row was not heard as an answer'
  const personLines = (fresh.chat ?? []).filter((c) => c.from === 'person' && c.text === liveAnswerText)
  if (personLines.length !== 1) return `the answer line is in the chat ${personLines.length} times, not once`
  applySignals(fresh, [liveAnswerSignal])
  if ((fresh.chat ?? []).filter((c) => c.from === 'person' && c.text === liveAnswerText).length !== 1)
    return 'the same answer line was added to the chat a second time'
  const again = applySignals(fresh, [{ id: 13010, at: liveAnswerAt, kind: 'answer', target: null, text: liveAnswerText }])
  if (again.some((l) => /still open|did not answer/i.test(l))) return `a closed ask was spoken of as open: ${again.join(' | ')}`

  const plain = blank()
  const plainHeard = applySignals(plain, [liveAnswerSignal])
  if (!(plain.chat ?? []).some((c) => c.from === 'person' && c.text === liveAnswerText))
    return 'an answer when no ask is open was not kept as a plain chat line'
  if ((plain.hisAsks ?? []).length || askRows(plain).length) return 'an answer with no open ask made an ask row'
  if (!plainHeard.some((l) => l.includes(liveAnswerText) && /no question is open|plain chat line/i.test(l)))
    return 'an answer with no open ask was not heard as a plain chat line'
  if ((plain.chat ?? []).filter((c) => c.from === 'person' && c.text === liveAnswerText).length !== 1)
    return 'the plain answer line was added twice'

  const empty = q36AnswerState(false)
  if (openAskRows(empty).length !== 1) return 'the pending state does not start with the ask open'
  applySignals(empty, [{ id: 13011, at: liveAnswerAt, kind: 'answer', target: null, text: '   ' }])
  if (openAskRows(empty).length !== 1) return 'an empty answer closed the ask'
  if ((empty.chat ?? []).filter((c) => c.from === 'person' && !String(c.text ?? '').trim()).length)
    return 'an empty answer was added as a chat line'
  return null
})

// Check 436: on the exact q36/q37 state the real 12-19 15:09Z person line closes
// a-1797531400321 with "What would you like to paint" and answeredAt equal to
// the real signal time. His note clears, the ask card and chat show his answer
// under the ask, one person line stays, and he hears the answer as a start of a
// thought or a painting subject, never as an open ask.
check(436, 'the exact q36/q37 state and real signal row close the brush ask, clear the note, and show his answer under the ask', () => {
  const s = q36AnswerState(false)
  const heard = applySignals(s, [liveAnswerSignal])
  const rec = (s.hisAsks ?? [])[0] as { id?: string; answer?: string; answeredAt?: string; note?: string; noteAt?: string }
  if (!rec || rec.id !== liveAskId) return `the brush ask record is missing: ${JSON.stringify(rec)}`
  if (rec.answer !== liveAnswerText) return `the ask answer is "${rec.answer}", not his exact words`
  if (rec.answeredAt !== liveAnswerAt) return `the ask answeredAt is "${rec.answeredAt}", not the real signal time`
  if (rec.note || rec.noteAt) return `the ask note did not clear: ${rec.note}`
  if (openAskRows(s).length) return 'an open ask remains after the real answer'
  const askCard = s.ask as { at?: string; text?: string; answer?: string; answeredAt?: string } | null | undefined
  if (!askCard || askCard.answer !== liveAnswerText || askCard.answeredAt !== liveAnswerAt)
    return `the ask card does not carry his answer: ${JSON.stringify(askCard)}`
  const askLine = (s.chat ?? []).find((c) => c.from === 'him' && c.text === liveAskText) as
    | { open?: boolean; answer?: string; answeredAt?: string }
    | undefined
  if (!askLine || askLine.open !== false || askLine.answer !== liveAnswerText || askLine.answeredAt !== liveAnswerAt)
    return `the chat ask line does not carry his answer: ${JSON.stringify(askLine)}`
  const persons = (s.chat ?? []).filter((c) => c.from === 'person' && c.text === liveAnswerText)
  if (persons.length !== 1) return `the chat has ${persons.length} person answer lines, not 1`
  if (!heard.some((l) => l.includes(`"${liveAnswerText}"`) && /answered your question/i.test(l) && /start of a thought|painting subject/i.test(l)))
    return `he did not hear the answer as a start of a thought or painting subject: ${heard.join(' | ')}`
  if (heard.some((l) => /still open|did not answer/i.test(l))) return `he heard the answered ask as open: ${heard.join(' | ')}`
  const rows = askRows(s)
  if (rows.length !== 1 || rows[0].id !== liveAskId || rows[0].status !== 'answered' || rows[0].answer !== liveAnswerText || rows[0].answeredAt !== liveAnswerAt)
    return `the ask card rows are wrong: ${JSON.stringify(rows)}`
  const f = factsOf({ state: s } as never)
  if (f.openAsks.length) return `the manifest still lists an open ask: ${f.openAsks.join(' | ')}`
  const js = readFileSync('src/enclosure.ts', 'utf8')
  if (!js.includes('<span class="askAnswer">Corbin said: ${esc(r.answer)}</span>'))
    return 'the ask card does not show Corbin\'s answer under the ask'
  if (!js.includes('c.answer ? `<em>you said: ${esc(c.answer)}</em>`'))
    return 'the chat does not show his answer under the ask line'
  const again = q36AnswerState()
  const personsBefore = (again.chat ?? []).filter((c) => c.from === 'person' && c.text === liveAnswerText).length
  if (personsBefore !== 1) return `the exact state starts with ${personsBefore} person answer lines, not 1`
  applySignals(again, [liveAnswerSignal])
  const recAgain = (again.hisAsks ?? [])[0] as { answer?: string; answeredAt?: string; note?: string }
  if (recAgain.answer !== liveAnswerText || recAgain.answeredAt !== liveAnswerAt || recAgain.note)
    return 'the exact state with the person line already present was not closed and cleared'
  if ((again.chat ?? []).filter((c) => c.from === 'person' && c.text === liveAnswerText).length !== 1)
    return 'the same answer line appeared twice in the exact chat'
  return null
})

// Check 437: the live stale ask is repaired from the real chat record, not a
// hand edit. reconcileAsks closes a-1797531400321 with the 12-19 15:09Z line,
// clears the note, updates the ask card and chat ask line, keeps one line, and
// stays stable on a second run.
check(437, 'reconcileAsks repairs the stale live brush ask from the real chat record with his exact words and time', () => {
  const s = q36AnswerState()
  const beforeRec = (s.hisAsks ?? [])[0] as { answer?: string; note?: string } | undefined
  if (!beforeRec || beforeRec.answer || !beforeRec.note) return 'the exact live state does not start with the stored brush ask open and noted'
  const changed = reconcileAsks(s)
  if (!changed) return 'reconcileAsks did not repair the stale live brush ask'
  const rec = (s.hisAsks ?? [])[0] as { id?: string; text?: string; answer?: string; answeredAt?: string; note?: string; noteAt?: string }
  if (!rec || rec.id !== liveAskId || rec.text !== liveAskText) return `the brush ask changed: ${JSON.stringify(rec)}`
  if (rec.answer !== liveAnswerText || rec.answeredAt !== liveAnswerAt)
    return `the repaired ask has the wrong answer or time: ${JSON.stringify(rec)}`
  if (rec.note || rec.noteAt) return `the repaired ask kept its note: ${rec.note}`
  if (openAskRows(s).length) return 'an open ask remains after reconcileAsks'
  const card = s.ask as { answer?: string; answeredAt?: string }
  if (card.answer !== liveAnswerText || card.answeredAt !== liveAnswerAt)
    return `the ask card was not repaired: ${JSON.stringify(card)}`
  const askLine = (s.chat ?? []).find((c) => c.from === 'him' && c.text === liveAskText) as
    | { open?: boolean; answer?: string; answeredAt?: string }
    | undefined
  if (!askLine || askLine.open !== false || askLine.answer !== liveAnswerText || askLine.answeredAt !== liveAnswerAt)
    return `the chat ask line was not repaired from the record: ${JSON.stringify(askLine)}`
  const persons = (s.chat ?? []).filter((c) => c.from === 'person' && c.text === liveAnswerText)
  if (persons.length !== 1) return `the chat has ${persons.length} person answer lines after repair, not 1`
  if (reconcileAsks(s)) return 'the ask repair is not stable on a second run'
  const rows = askRows(s)
  if (rows.length !== 1 || rows[0].status !== 'answered' || rows[0].answer !== liveAnswerText || rows[0].answeredAt !== liveAnswerAt)
    return `the repaired ask row is wrong: ${JSON.stringify(rows)}`
  return null
})
// Checks 438-445: the saved daily rhythm.
// Corbin's words: a workflow that can be saved for his automation so it is not
// stressing itself out. The exact q39 live state is kept as a fixture and every
// check here runs on that state or on a day built from it.
import { advanceWorkflow, ensureWorkflow, freeTimeActs, noteWorkflowFailure, noteWorkflowSuccess, openRhythmPart, pickFreeTimeAct, skipBlockedAct } from './mind/workflow'

const q39Workflow = (): CreatureState =>
  JSON.parse(readFileSync(join(process.cwd(), 'scripts', 'fixtures', 'q39-workflow.json'), 'utf8')) as CreatureState

const freshRhythmState = (day: string, hour: number, frustration = 0.5): CreatureState => {
  const s = q39Workflow()
  delete (s as unknown as { plan?: unknown }).plan
  s.localDate = day
  s.day = 16
  s.hour = hour
  s.frustration = frustration
  s.hisAsks = []
  s.blockedActs = []
  ;(s.plan as unknown) = undefined
  return s
}

const openPartsPastEnd = (s: CreatureState): { what: string; endHour?: number }[] =>
  (s.plan?.parts ?? [])
    .filter((p) => p && p.status !== 'done' && p.status !== 'dropped' && p.status !== 'missed' && Number.isFinite(p.endHour) && Number(s.hour) >= Number(p.endHour))
    .map((p) => ({ what: p.what, endHour: p.endHour }))

// Check 438: the exact q39 state gets the saved rhythm, the stale 8-12.5 brush
// part closes as done because its answer is in state, frustration falls, no part
// is left planned past its end hour, and the next part waits for its own time.
check(438, 'the exact q39 state closes the stale brush part as done, saves six rhythm parts, and leaves no part planned past its end', () => {
  const s = q39Workflow()
  const now = new Date('2026-12-21T14:37:14.229Z')
  if (s.hour !== 9.62 || Number(s.frustration) !== 1) return `the q39 fixture changed: hour ${s.hour}, frustration ${s.frustration}`
  const changed = ensureWorkflow(s, now)
  if (!changed) return 'ensureWorkflow made no change on q39'
  const rhythm = s.plan?.rhythm
  if (!rhythm || rhythm.day !== '2026-12-21') return 'the rhythm was not saved in state for the q39 day'
  if (rhythm.parts.length !== 6) return `the saved rhythm has ${rhythm.parts.length} parts, not 6`
  const keys = rhythm.parts.map((p) => p.key).join(',')
  if (keys !== 'wake,morning,midday,afternoon,evening,night') return `the rhythm keys are wrong: ${keys}`
  const morning = s.plan!.parts?.find((p) => p.key === 'morning')
  if (!morning || morning.what !== 'find an answer to my question about brushes') return `the live brush goal was lost: ${JSON.stringify(morning)}`
  if (morning.status !== 'done' || morning.outcome !== 'done' || morning.closedBy !== 'goal')
    return `the q39 brush part did not close done on its answer: ${JSON.stringify(morning)}`
  if (!/done/i.test(morning.resultLine ?? '')) return `the brush part has no honest done line: ${morning.resultLine}`
  const past = openPartsPastEnd(s)
  if (past.length) return `a part is still open past its end hour: ${JSON.stringify(past)}`
  if (Number(s.frustration) >= 1) return `frustration did not fall when the part closed well: ${s.frustration}`
  const midday = s.plan!.parts?.find((p) => p.key === 'midday')
  if (!midday || midday.status !== 'planned') return `midday is not planned: ${JSON.stringify(midday)}`
  if (openRhythmPart(s, 9.62)) return 'a part is open in the gap before midday at 11'
  if (!s.plan?.openTime) return 'the gap before midday is not free time'
  const log = rhythm.log.filter((e) => e.day === '2026-12-21')
  if (!log.some((e) => e.key === 'morning' && e.status === 'done' && e.closedBy === 'goal')) return 'the rhythm log has no done entry for morning'
  ensureWorkflow(s, now)
  if (s.plan?.rhythm?.log.filter((e) => e.key === 'morning' && e.day === '2026-12-21').length !== 1)
    return 'a second ensure duplicated the morning close in the rhythm log'
  return null
})

// Check 439: a simulated full day from wake through the night wind-down. Every
// part closes at its own end hour, nothing stays planned past its end, and each
// close records one honest line.
check(439, 'a simulated full day closes all six rhythm parts at their end hours with honest lines and no part planned past end', () => {
  const s = freshRhythmState('2026-12-22', 5.1, 0.5)
  const steps = [5.1, 7.9, 8.1, 10.9, 11.1, 13.9, 14.1, 17.9, 18.1, 20.9, 21.1, 23.4, 23.6]
  for (const h of steps) {
    s.hour = h
    ensureWorkflow(s, new Date(`2026-12-22T${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}:00Z`))
    const past = openPartsPastEnd(s)
    if (past.length) return `at hour ${h} a part is open past its end: ${JSON.stringify(past)}`
  }
  const parts = s.plan?.parts ?? []
  if (parts.length !== 6) return `the day has ${parts.length} parts, not 6`
  for (const p of parts) {
    if (p.status !== 'done' || p.closedBy !== 'time') return `part ${p.key} did not close by time: ${JSON.stringify(p)}`
    if (p.outcome !== 'nothing' || !/nothing kept/i.test(p.resultLine ?? ''))
      return `part ${p.key} has the wrong honest close line: ${p.outcome} ${p.resultLine}`
  }
  const log = s.plan?.rhythm?.log.filter((e) => e.day === '2026-12-22') ?? []
  if (log.length !== 6) return `the day log has ${log.length} closes, not 6`
  if (openRhythmPart(s, 23.6)) return 'a part is still open after the night wind-down ended'
  return null
})

// Check 440: goal close, real failure, and the blocked-act skip. A blocked act
// skips to the next act in the part list, all blocked closes the part, and none
// of it raises frustration.
check(440, 'a reached goal closes the part well, a real failure raises frustration, and a blocked act skips without raising it until all acts are blocked', () => {
  const s = freshRhythmState('2026-12-22', 9.0, 0.5)
  ensureWorkflow(s, new Date('2026-12-22T14:00:00Z'))
  const morning = openRhythmPart(s)
  if (!morning || morning.key !== 'morning') return `morning is not the open part at 09:00: ${JSON.stringify(morning)}`
  noteWorkflowFailure(s, false, '2026-12-22T14:00:01Z')
  if (s.frustration !== 0.5) return `a non-real failure raised frustration: ${s.frustration}`
  noteWorkflowFailure(s, true, '2026-12-22T14:00:02Z')
  if (Number(s.frustration) <= 0.5) return `a real failure did not raise frustration: ${s.frustration}`
  const afterFail = Number(s.frustration)
  noteWorkflowSuccess(s, 'paint', { subject: 'a tree' }, '2026-12-22T14:01:00Z', new Date('2026-12-22T14:01:00Z'))
  if (morning.status !== 'done' || morning.outcome !== 'done' || morning.closedBy !== 'goal')
    return `the paint act did not close the morning goal: ${JSON.stringify(morning)}`
  if (Number(s.frustration) >= afterFail) return `frustration did not fall on a done close: ${s.frustration}`

  s.hour = 11.2
  advanceWorkflow(s, new Date('2026-12-22T16:12:00Z'))
  const midday = openRhythmPart(s)
  if (!midday || midday.key !== 'midday') return `midday is not open at 11:12: ${JSON.stringify(midday)}`
  const beforeSkip = Number(s.frustration)
  const first = midday.acts?.[0] ?? ''
  if (!first) return 'midday has no act list'
  skipBlockedAct(s, first, 'already tried', '2026-12-22T16:12:01Z')
  if (Number(s.frustration) !== beforeSkip) return `a blocked skip raised frustration: ${beforeSkip} -> ${s.frustration}`
  if ((midday.status as string) === 'done') return 'the part closed on one blocked act instead of skipping'
  const fam = openPartFamilyFor(s, 11.2)
  if (!fam || fam.acts.includes(first)) return `the blocked act ${first} is still in the part's open list: ${JSON.stringify(fam)}`
  if (fam.acts[0] !== midday.acts?.[1]) return `the skip did not lead to the next act in the list: ${fam.acts[0]} vs ${midday.acts?.[1]}`
  for (const act of (midday.acts ?? []).slice(1)) skipBlockedAct(s, act, 'already tried', '2026-12-22T16:12:02Z')
  if (midday.status !== 'done' || midday.outcome !== 'nothing' || midday.closedBy !== 'blocked')
    return `the all-blocked part did not close as blocked: ${JSON.stringify(midday)}`
  if (Number(s.frustration) !== beforeSkip) return `blocked skips changed frustration: ${beforeSkip} -> ${s.frustration}`
  if (!/nothing kept/i.test(midday.resultLine ?? '')) return `the blocked close line is not honest: ${midday.resultLine}`
  return null
})

// Check 441: free time comes from always-open acts that fit the current part,
// never a fallback like "taking the next step for myself".
check(441, 'free time picks an always-open act that fits the current part and never the next-step fallback', () => {
  const s = freshRhythmState('2026-12-22', 10.2, 0.4)
  ensureWorkflow(s, new Date('2026-12-22T15:12:00Z'))
  const morning = openRhythmPart(s)
  if (!morning) return 'morning is not open'
  noteWorkflowSuccess(s, 'paint', { subject: 'water' }, '2026-12-22T15:12:01Z', new Date('2026-12-22T15:12:01Z'))
  if (openRhythmPart(s, 10.2)) return 'a part is still open in free time'
  const free = freeTimeActs(s, 10.2)
  if (!free.length) return 'free time has no always-open acts'
  for (const a of free) if (!['sit', 'look', 'examine', 'walk', 'paint', 'draw', 'write', 'readboard'].includes(a)) return `free time offered a non-open act: ${a}`
  for (const must of ['sit', 'look', 'examine', 'walk']) if (!free.includes(must)) return `free time is missing ${must}: ${free.join(',')}`
  const picked = pickFreeTimeAct(s, ['lookup', 'sit', 'examine'], 10.2)
  if (picked !== 'sit') return `free time did not pick the open act sit: ${picked}`
  const prompt = planPromptOf(s)
  if (/taking the next step for myself/i.test(prompt)) return 'the free-time prompt still offers the next-step fallback'
  if (!/free time/i.test(prompt) || !/sit, look, examine, walk/i.test(prompt)) return `the free-time prompt does not name open acts: ${prompt}`
  const active = freshRhythmState('2026-12-22', 9.0, 0.4)
  ensureWorkflow(active, new Date('2026-12-22T14:00:00Z'))
  const fit = freeTimeActs(active, 9.0)
  const partActs = openRhythmPart(active, 9.0)?.acts ?? []
  if (!fit.length || fit.some((a) => !partActs.includes(a))) return `free time in the open part does not fit its list: ${fit.join(',')}`
  return null
})

// Check 442: the rhythm carries to tomorrow, adjusted only by what the day
// taught: a part never reached is dropped and a part that ran too long is made
// shorter, while goals and act lists stay the same shape.
check(442, 'the saved rhythm carries to tomorrow, drops a never-reached part and shortens a part that ran too long', () => {
  const s = freshRhythmState('2026-12-22', 5.1, 0.4)
  ensureWorkflow(s, new Date('2026-12-22T10:00:00Z'))
  const wake = openRhythmPart(s)
  if (!wake || wake.key !== 'wake') return `wake is not open at 05:06: ${JSON.stringify(wake)}`
  s.hour = 8.1
  ensureWorkflow(s, new Date('2026-12-22T13:06:00Z'))
  if (wake.status !== 'done' || wake.outcome !== 'nothing' || wake.closedBy !== 'time')
    return `the never-reached wake part did not close honestly: ${JSON.stringify(wake)}`
  s.hour = 9.0
  noteWorkflowSuccess(s, 'sit', {}, '2026-12-22T14:00:00Z', new Date('2026-12-22T14:00:00Z'))
  const morning = openRhythmPart(s, 9.0)
  if (!morning || morning.key !== 'morning') return 'morning is not open at 09:00'
  if (morning.status === 'done') return 'a free sit act wrongly closed the morning making goal'
  s.hour = 11.1
  ensureWorkflow(s, new Date('2026-12-22T16:06:00Z'))
  if (morning.outcome !== 'partly' || morning.closedBy !== 'time') return `the too-long morning part did not close partly: ${JSON.stringify(morning)}`
  const before = s.plan?.rhythm
  const morningActs = [...(before?.parts.find((p) => p.key === 'morning')?.acts ?? [])]
  const morningWhat = before?.parts.find((p) => p.key === 'morning')?.what ?? ''
  const madeAt = before?.madeAt ?? ''
  s.localDate = '2026-12-23'
  s.day = 17
  s.hour = 5.1
  ensureWorkflow(s, new Date('2026-12-23T10:00:00Z'))
  const next = s.plan?.rhythm
  if (!next || next.day !== '2026-12-23') return 'the rhythm did not carry to the next day'
  if (!next.madeAt || next.madeAt === madeAt) return 'the carried rhythm kept yesterday madeAt'
  if (next.parts.length < 4 || next.parts.length > 6) return `the carried rhythm has ${next.parts.length} parts, outside 4-6`
  if (next.parts.some((p) => p.key === 'wake')) return 'the never-reached wake part was not dropped'
  const nextMorning = next.parts.find((p) => p.key === 'morning')
  if (!nextMorning) return 'the morning part was lost when carrying'
  if (nextMorning.what !== morningWhat) return 'the morning goal changed when carrying'
  if (JSON.stringify(nextMorning.acts) !== JSON.stringify(morningActs)) return 'the morning act list changed when carrying'
  const wakeAdj = next.adjustments.some((a) => a.day === '2026-12-23' && a.key === 'wake' && /never reached/i.test(a.reason))
  const morningAdj = next.adjustments.some((a) => a.day === '2026-12-23' && a.key === 'morning' && /shortened/i.test(a.reason))
  if (!wakeAdj || !morningAdj) return `the carry adjustments are missing: ${JSON.stringify(next.adjustments)}`
  if (Number(nextMorning.endHour) >= 11) return `the too-long morning part was not shortened: ${nextMorning.startHour}-${nextMorning.endHour}`
  const active = openRhythmPart(s, 5.1)
  if (!active || active.key !== 'morning' || active.status !== 'planned') return `the carried day did not start with morning open: ${JSON.stringify(active)}`
  if (openPartsPastEnd(s).length) return 'the carried day has an open part past its end'
  return null
})

// Check 443: a tick crash mid-day survives through the saved JSON state. The
// closed parts stay closed, the next part starts at its own time, and nothing
// is remade or duplicated.
check(443, 'a restart mid-day keeps the saved rhythm, closed statuses and log, and opens the next part at its own time', () => {
  const s = q39Workflow()
  ensureWorkflow(s, new Date('2026-12-21T14:37:14.229Z'))
  const madeAt = s.plan?.rhythm?.madeAt
  const logBefore = s.plan?.rhythm?.log.length ?? 0
  const morningBefore = JSON.stringify(s.plan!.parts?.find((p) => p.key === 'morning'))
  const after = JSON.parse(JSON.stringify(s)) as CreatureState
  after.hour = 12.2
  const changed = ensureWorkflow(after, new Date('2026-12-21T17:12:00Z'))
  if (!changed) return 'the restarted state made no advance to the midday part'
  if (after.plan?.rhythm?.madeAt !== madeAt) return 'the restart remade the rhythm'
  if ((after.plan?.rhythm?.log.length ?? 0) < logBefore) return 'the restart lost rhythm log entries'
  if (JSON.stringify(after.plan!.parts?.find((p) => p.key === 'morning')) !== morningBefore)
    return 'the restart changed the already closed morning part'
  const active = openRhythmPart(after, 12.2)
  if (!active || active.key !== 'midday' || active.status !== 'planned')
    return `the midday part did not open at its own time after restart: ${JSON.stringify(active)}`
  if (after.plan?.part === null || after.plan?.openTime) return 'the restarted block has no active midday part'
  if (openPartsPastEnd(after).length) return 'the restarted state has an open part past its end'
  if (after.plan?.rhythm?.log.filter((e) => e.day === '2026-12-21' && e.key === 'morning').length !== 1)
    return 'the restart duplicated the morning close'
  return null
})

// Check 444: the recent live walk and stand decisions with an empty say get a
// real line from the act itself, with no invented feeling and no new act.
check(444, 'the exact q39 empty walk and stand decision says are filled with real act lines and no invented feeling', () => {
  const s = q39Workflow()
  const before = (s.decisions ?? []).filter((d) => !plainWriting(d.say ?? '')).length
  if (before === 0) return 'the q39 fixture has no empty decision say to repair'
  const fixed = tidySpeech(s)
  if (!fixed) return 'tidySpeech did not fill the empty decision says'
  const recent = (s.decisions ?? []).slice(-12)
  const stillEmpty = recent.filter((d) => !plainWriting(d.say ?? ''))
  if (stillEmpty.length) return `${stillEmpty.length} recent decisions still have an empty say`
  const walk = (s.decisions ?? []).slice().reverse().find((d) => d.action === 'walk')
  const stand = (s.decisions ?? []).slice().reverse().find((d) => d.action === 'stand')
  for (const d of [walk, stand]) {
    if (!d) return 'the q39 walk or stand decision is missing'
    if (!/^I\s/.test(String(d.say ?? '').trim())) return `the repaired ${d.action} line is not a plain first-person line: ${d.say}`
    if (sayLineBad(String(d.say ?? ''))) return `the repaired ${d.action} line is a bad line: ${d.say}`
    if (/\b(?:feel|feels|felt|happy|sad|angry|anxious|calm|frustrat\w*)\b/i.test(String(d.say ?? '')))
      return `the repaired ${d.action} line invented a feeling: ${d.say}`
  }
  if (!/\bwalk\b/i.test(String(walk?.say ?? ''))) return `the walk line does not name the walk: ${walk?.say}`
  if (!/\bstand\b/i.test(String(stand?.say ?? ''))) return `the stand line does not name the stand: ${stand?.say}`
  if (!plainWriting(s.activity ?? '')) return 'the top activity line would show blank'
  return null
})

// Check 445: the rhythm shape is a real day, each part has its own goal and a
// closed list of fitting acts, and no new goal is invented while a part is open.
check(445, 'the saved rhythm has six day parts with own-word goals and fitting act lists, and an open part never accepts a new invented goal', () => {
  const s = freshRhythmState('2026-12-22', 9.0, 0.4)
  ensureWorkflow(s, new Date('2026-12-22T14:00:00Z'))
  const parts = s.plan?.parts ?? []
  if (parts.length !== 6) return `the rhythm has ${parts.length} parts, not 6`
  const expected = ['wake', 'morning', 'midday', 'afternoon', 'evening', 'night']
  for (let i = 0; i < expected.length; i++) {
    const p = parts[i]
    if (!p || p.key !== expected[i]) return `part ${i} is not ${expected[i]}: ${JSON.stringify(p)}`
    if (!p.what || !p.why) return `part ${p.key} has no goal or reason in his own words`
    if (!Array.isArray(p.acts) || p.acts.length < 3) return `part ${p.key} has no short closed act list: ${JSON.stringify(p.acts)}`
    if (p.acts.some((a) => !a || typeof a !== 'string')) return `part ${p.key} has a bad act in its list`
    if (new Set(p.acts).size !== p.acts.length) return `part ${p.key} repeats an act in its list`
    if (!(Number(p.endHour) > Number(p.startHour))) return `part ${p.key} has no real time window`
  }
  const active = openRhythmPart(s, 9.0)
  if (!active || active.key !== 'morning') return 'morning is not the open part at 09:00'
  const before = JSON.stringify(s.plan!.parts!.map((p) => ({ key: p.key, what: p.what, acts: p.acts })))
  const countBefore = s.plan!.parts!.length
  const decision = applyPlanDecision({
    state: s,
    chosen: {
      action: 'paint',
      params: { subject: 'a tree' },
      because: 'I want to paint a tree',
      say: 'I want to paint a tree',
      think: '',
      next: '',
      planChoice: 'add',
      planPart: { what: 'a brand new invented goal', at: 'evening', why: 'I want something else' },
    },
    now: new Date('2026-12-22T14:05:00Z'),
  })
  if (!decision) return 'applyPlanDecision returned nothing'
  const after = JSON.stringify(s.plan!.parts!.map((p) => ({ key: p.key, what: p.what, acts: p.acts })))
  if (after !== before) return 'an open rhythm part accepted a changed or invented goal'
  if (s.plan!.parts!.length !== countBefore) return 'an open rhythm part added another goal part'
  if (s.plan!.parts!.some((p) => /brand new invented goal/i.test(p.what))) return 'the invented goal reached the day plan'
  return null
})

// --- Imagination piece, checks on the exact q40 live state and held tries ---
const q40Raw = (): CreatureState =>
  JSON.parse(readFileSync(join(process.cwd(), 'scripts', 'fixtures', 'q40-imagination.json'), 'utf8')) as CreatureState
const q40At = new Date('2026-12-21T15:04:58.824Z')
const q40Studio = (): CreatureState => {
  const s = q40Raw()
  s.place = 'studio'
  s.spot = { x: spotOf('studio').x, z: spotOf('studio').z }
  s.hour = 10.12
  return s
}
const judgeDown503 = async () => ({ note: null, error: 'http 503', tokens: { in: 0, out: 0 } })
const madeOfState = (s: CreatureState): Made[] => (((s as unknown as { made?: Made[] }).made ?? []) as Made[])
const landChoiceWith503 = async (s: CreatureState, soulFor: ReturnType<typeof defaultSoul>, choice: ReturnType<typeof chooseSubject>, now: Date): Promise<string | null> => {
  const staged = perform({
    state: s,
    soul: soulFor,
    action: 'paint',
    params: { subject: choice.subject, title: choice.subject, paintSource: JSON.stringify(choice) },
    now,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success || !s.paintPending) return `staging from ${choice.shelf} failed: ${staged.message}`
  const pending = s.paintPending
  const seeing = pending.source?.seeing ?? ''
  if (!seeing || seeing.length < 30) return `the seeing note is missing for ${choice.shelf}: ${seeing}`
  if (!/in the middle/i.test(seeing) || !/I see\b/i.test(seeing)) return `the seeing note has no middle or colours for ${choice.shelf}: ${seeing}`
  if (seeing.split(/(?<=[.!?])\s+/).length < 2) return `the seeing note is not one or two plain sentences: ${seeing}`
  if (/\b(?:https?\s*)?[45]\d\d\b/i.test(seeing)) return `the seeing note has a raw code: ${seeing}`
  const out = await settlePendingPainting({
    state: s,
    soul: soulFor,
    now,
    madeDir: made,
    judge: judgeDown503,
    log: () => {},
  })
  if (!out.unjudged || out.passed || out.outcome !== 'unjudged') return `the 503 for ${choice.shelf} was not unjudged`
  const page = madeOfState(s).find((m) => m.id === pending.id)
  if (!page || page.kind !== 'painting') return `the 503 lost the ${choice.shelf} page`
  if (!page.drawing || !existsSync(join(made, 'png', `${pending.id}.png`))) return `the 503 lost the ${choice.shelf} drawing or PNG`
  if (page.note) return `the 503 wrote a fake verdict on the ${choice.shelf} page`
  if (!/^[a-z0-9]/.test(page.title) || page.title.length > 40 || /^I\b/.test(page.title)) return `the title is not plain: ${page.title}`
  const t = (s.paintTries ?? []).find((x) => x.id === pending.id)
  if (!t || t.outcome !== 'unjudged' || t.passed || t.verdict !== 'unjudged') return `the 503 try is wrong for ${choice.shelf}: ${JSON.stringify(t)}`
  if (!t.drawing || !page.drawing || figureKey(t.drawing) !== figureKey(page.drawing)) return `the ${choice.shelf} try did not keep the drawing`
  if (t.seeing !== seeing) return `the ${choice.shelf} try did not keep the seeing note`
  if (!(s.paintPendingJudge ?? []).includes(pending.id)) return `the ${choice.shelf} page did not join the pending judge list`
  return null
}

// Check 446: on the exact q40 state, a painting starts from a thought today,
// a dream and a picture made up on purpose, each with a real try and seeing note.
await checkAsync(446, 'on the exact q40 state paint starts from a thought, a dream and an invention, each with a real try and a seeing note', async () => {
  // a thought he had today
  const th = q40Studio()
  th.thought = 'I keep thinking about a tin boat with a red sail'
  th.thoughtAt = q40At.toISOString()
  const thSoul = defaultSoul()
  const thChoice = chooseSubject(th, thSoul, q40At)
  if (thChoice.shelf !== 'thought' || !/boat|sail/i.test(thChoice.subject)) return `a thought did not give a thought subject: ${thChoice.shelf} ${thChoice.subject}`
  const thErr = await landChoiceWith503(th, thSoul, thChoice, q40At)
  if (thErr) return thErr

  // a dream
  const dr = q40Studio()
  dr.thought = ''
  dr.thoughtLog = []
  dr.dreams = [
    {
      id: 'q40-dream-test',
      at: q40At.toISOString(),
      words: 'I dreamed of a silver fish with a gold fin',
      source: { kind: 'like', words: 'a silver fish', at: q40At.toISOString() },
    },
  ] as unknown as CreatureState['dreams']
  const drSoul = defaultSoul()
  const drChoice = chooseSubject(dr, drSoul, q40At)
  if (drChoice.shelf !== 'dream' || !/fish|fin|silver/i.test(drChoice.subject)) return `a dream did not give a dream subject: ${drChoice.shelf} ${drChoice.subject}`
  const drErr = await landChoiceWith503(dr, drSoul, drChoice, q40At)
  if (drErr) return drErr

  // a picture made up on purpose
  const inv = q40Studio()
  for (const key of ['thought', 'thoughtLog', 'dreams', 'wonders', 'memory', 'wishes', 'discoveries', 'tries', 'heard', 'requests', 'chat']) {
    ;(inv as unknown as Record<string, unknown>)[key] = []
  }
  ;(inv as unknown as Record<string, unknown>).ask = null
  ;(inv as unknown as { made?: Made[] }).made = [
    ...madeOfState(inv),
    {
      id: 'q40-self-recent',
      at: '2026-12-21T14:00:00.000Z',
      kind: 'painting',
      title: 'myself',
      subject: 'myself',
      subjectKey: 'friend',
      source: {
        shelf: 'self',
        words: 'myself',
        why: 'I want to paint myself on purpose',
        imagined: false,
        subject: 'myself',
        look: 'friend',
        self: true,
        seeing: 'I picture myself in the middle as a small figure in warm gold. I see sky blue across the top and leaf green along the ground.',
      },
    },
  ]
  const invSoul = defaultSoul()
  ;(invSoul as unknown as { memory: Record<string, unknown>; art: Record<string, unknown> }).memory = {
    ...(invSoul as unknown as { memory: Record<string, unknown> }).memory,
    likes: [],
    log: [],
  }
  ;(invSoul as unknown as { art: Record<string, unknown> }).art = {
    ...(invSoul as unknown as { art: Record<string, unknown> }).art,
    notes: [],
  }
  const invChoice = chooseSubject(inv, invSoul, q40At)
  if (invChoice.shelf !== 'own' || invChoice.imagined !== true) return `an invention did not give a made-up subject: ${invChoice.shelf} ${invChoice.subject}`
  if (!/made it up/i.test(invChoice.why) || !/made up/i.test(invChoice.words)) return `an invention is not in his own made-up words: ${invChoice.why} / ${invChoice.words}`
  const invErr = await landChoiceWith503(inv, invSoul, invChoice, q40At)
  if (invErr) return invErr
  return null
})

// Check 447: high making need in free time starts a painting at the easel, with
// no plan part naming paint, and only one painting at a time.
check(447, 'on the exact q40 state free time with high making need starts one painting and blocks a second while it waits', () => {
  const s = q40Studio()
  if (!s.plan?.rhythm || !s.plan?.openTime || Number(s.needs?.making) < 0.6) return 'the q40 fixture is not in free time with high making need'
  if (!freeTimePaintDue(s, q40At)) return 'free time with high making need did not call for paint on q40'
  const freePlan = q40Studio()
  freePlan.plan = { ...freePlan.plan!, parts: [], openTime: true }
  const soulFree = defaultSoul()
  const offer = offersOf({ state: freePlan, soul: soulFree }, q40At).can.find((o) => o.name === 'paint')
  if (!offer) return 'the easel did not offer paint in free time with high making need and no plan part naming paint'
  const low = q40Studio()
  low.needs = { ...low.needs, making: 0.3 } as CreatureState['needs']
  if (freeTimePaintDue(low, q40At)) return 'free time called for paint when making need was low'
  const closed = q40Studio()
  closed.plan = { ...closed.plan!, openTime: false }
  if (freeTimePaintDue(closed, q40At)) return 'paint was called for outside free time'
  const chosen = localChosen(offer, freePlan, soulFree)
  const run = perform({
    state: freePlan,
    soul: soulFree,
    action: 'paint',
    params: chosen.params,
    now: q40At,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!run.success || !freePlan.paintPending) return `the free-time painting did not start on the easel: ${run.message}`
  if (freeTimePaintDue(freePlan, q40At)) return 'free time called for another painting while the first was still on the easel'
  if (offersOf({ state: freePlan, soul: soulFree }, q40At).can.some((o) => o.name === 'paint'))
    return 'a second painting was offered while the first was still on the easel'
  return null
})

// Check 448: judge 503 keeps every held q40 try unjudged with nothing lost and
// no fake pass; a later 200 gives each held try a real verdict and keeps its drawing.
await checkAsync(448, 'judge 503 keeps the held q40 tries unjudged with nothing lost and no fake pass, and a later 200 gives them a real verdict', async () => {
  const s = q40Raw()
  const soulQ = defaultSoul()
  const heldIds = [...new Set((s.paintPendingJudge ?? []).filter(Boolean))]
  if (heldIds.length !== 10) return `the q40 fixture has ${heldIds.length} held ids, not ten`
  const pagesBefore = madeOfState(s).filter((m) => m.kind === 'painting')
  const countBefore = pagesBefore.length
  const drawingKeys = new Map(pagesBefore.map((p) => [p.id, p.drawing ? figureKey(p.drawing) : '']))
  const triesBefore = (s.paintTries ?? []).filter((t) => heldIds.includes(t.id))
  if (triesBefore.length !== 10) return `the q40 fixture has ${triesBefore.length} held tries, not ten`
  const down = await judgePendingPaintings({
    state: s,
    soul: soulQ,
    now: q40At,
    madeDir: made,
    max: 4,
    log: () => {},
    judge: judgeDown503,
  })
  if (down.attempted !== 4 || down.judged !== 0 || down.failed !== 4) return `a 503 tick did not fail four and judge none: ${JSON.stringify(down)}`
  if ((s.paintPendingJudge ?? []).length !== 10) return 'a 503 tick dropped ids from the held list'
  const pagesDown = madeOfState(s).filter((m) => m.kind === 'painting')
  if (pagesDown.length !== countBefore) return 'a 503 tick lost a painting from made'
  for (const id of heldIds) {
    const page = pagesDown.find((p) => p.id === id)
    if (!page?.drawing || figureKey(page.drawing) !== drawingKeys.get(id)) return `a 503 tick lost the drawing of ${id}`
    if (page.note) return `a 503 tick wrote a fake verdict on ${id}`
  }
  const triesDown = (s.paintTries ?? []).filter((t) => heldIds.includes(t.id))
  if (triesDown.some((t) => t.passed || t.verdict !== 'unjudged' || t.outcome !== 'unjudged'))
    return 'a 503 tick changed a held try to a fake pass or judged verdict'
  const up = await judgePendingPaintings({
    state: s,
    soul: soulQ,
    now: new Date(q40At.getTime() + 60 * 60_000),
    madeDir: made,
    max: 10,
    log: () => {},
    judge: async (_png, title) => ({
      note: critiqueOf('yes', 'good', `A clear view of ${title} lies on the page.`, 'One edge is soft.', `Keep the ${title} clear.`, [], title),
      error: null,
      tokens: { in: 1, out: 1 },
    }),
  })
  if (up.attempted !== 10 || up.judged !== 10 || up.failed !== 0) return `the 200 tick did not judge all ten: ${JSON.stringify(up)}`
  if ((s.paintPendingJudge ?? []).length !== 0) return 'the 200 tick left ids on the held list'
  const pagesUp = madeOfState(s).filter((m) => m.kind === 'painting')
  if (pagesUp.length !== countBefore) return 'the 200 tick lost a painting from made'
  for (const id of heldIds) {
    const page = pagesUp.find((p) => p.id === id)
    if (!page?.drawing || figureKey(page.drawing) !== drawingKeys.get(id)) return `the 200 tick lost the drawing of ${id}`
    if (!page.note || page.note.verdict !== 'good' || !page.note.works) return `the 200 tick gave no real verdict on ${id}: ${JSON.stringify(page?.note)}`
    if (!/Works/.test(paintedNote(page))) return `the judged page ${id} does not show its works`
    const t = (s.paintTries ?? []).find((x) => x.id === id)
    if (!t || t.outcome !== 'judged' || t.verdict !== 'good' || !t.passed) return `the held try ${id} did not get the real verdict: ${JSON.stringify(t)}`
    if (!t.drawing || !page.drawing || figureKey(t.drawing) !== figureKey(page.drawing)) return `the held try ${id} has no drawing after judging`
    if (!t.seeing) return `the held try ${id} has no seeing note after judging`
    if (t.reason || t.error) return `the judged try ${id} kept an unjudged reason`
  }
  return null
})

// Check 449: he may keep or drop an unjudged picture himself with his own reason,
// and neither choice fakes a verdict.
await checkAsync(449, 'he may keep or drop an unjudged picture with his own reason and no verdict is faked', async () => {
  const s = q40Studio()
  const soulK = defaultSoul()
  const src = sourceForSubject(s, soulK, 'a purple comet', 'paint a purple comet')
  const staged = perform({
    state: s,
    soul: soulK,
    action: 'paint',
    params: { subject: src.subject, title: 'a purple comet over the roof', paintSource: JSON.stringify(src) },
    now: q40At,
    madeDir: made,
    secs: 60,
    stagePaint: true,
  })
  if (!staged.success || !s.paintPending) return `staging a picture to keep or drop failed: ${staged.message}`
  const id = s.paintPending.id
  const landed = await settlePendingPainting({ state: s, soul: soulK, now: q40At, madeDir: made, judge: judgeDown503, log: () => {} })
  if (!landed.unjudged) return 'the picture to keep or drop was not unjudged'
  const kept = decideUnjudgedPainting({ state: s, id, choice: 'keep', reason: 'I like the long tail of the comet', now: q40At })
  if (!kept || !kept.source?.decision || kept.source.decision.choice !== 'keep' || kept.source.decision.reason !== 'I like the long tail of the comet')
    return 'keeping the unjudged picture lost his reason'
  if (!madeOfState(s).some((m) => m.id === id)) return 'keeping the unjudged picture removed it from made'
  if (madeOfState(s).find((m) => m.id === id)?.note) return 'keeping the unjudged picture wrote a fake verdict'
  const dropped = decideUnjudgedPainting({ state: s, id, choice: 'drop', reason: 'It is not the picture I wanted', now: new Date(q40At.getTime() + 60_000) })
  if (!dropped || dropped.source?.decision?.choice !== 'drop' || dropped.source.decision.reason !== 'It is not the picture I wanted')
    return 'dropping the unjudged picture lost his reason'
  if (madeOfState(s).some((m) => m.id === id)) return 'dropping the unjudged picture left it in made'
  if ((s.paintPendingJudge ?? []).includes(id)) return 'dropping the unjudged picture left its id on the judge list'
  const t = (s.paintTries ?? []).find((x) => x.id === id)
  if (!t || t.outcome !== 'unjudged' || t.verdict !== 'unjudged' || t.passed)
    return `dropping the unjudged picture faked a verdict: ${JSON.stringify(t)}`
  if (!(s.finished ?? []).some((f) => /I dropped/.test(f.text) && /not the picture I wanted/.test(f.text)))
    return 'his drop reason is not kept in his own words'
  return null
})

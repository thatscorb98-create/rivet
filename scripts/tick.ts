/**
 * The tick, or an answer.
 *
 *   tick  : read him -> run blocks back to back until the run budget is spent.
 *           Each block: the loop, the critic, the judge, the save.
 *   reply : the owner wrote something -> one call -> save the answer
 *
 * The loop (`scripts/mind/loop.ts`) is the mind: a fresh observation before
 * every short decision, the world's real answer after it, and the result carried
 * into the next observation. This file is the worker around it: the lock, the
 * signals, the critic, the judge, the soul and the save.
 *
 * Run:  npx tsx scripts/tick.ts --mode tick
 *       npx tsx scripts/tick.ts --mode reply --message "morning"
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { finishRun, runCommand, withTimeout } from './deadline'
import { dirname, relative, resolve } from 'node:path'
import type { CreatureState, Neighbour } from '../shared/types'
import { isSelfPicture, type Made } from '../shared/zoo'
import { logLine, type Soul } from '../shared/soul'
import { askNvidia, clearStopForLine, lineStopped, stopForLine } from './mind/model'
import { applyRest } from './mind/step'
import { syncWorld } from '../shared/world'
import { applyReply } from './mind/apply'
import { cleanReply, replyPrompt } from './mind/prompt'
import { parseIntent } from './mind/intent'
import { fixPaintLine, isActLabel, plainLastLine, plainNotes, plainThought, sameThing } from './mind/act'
import { cleanLookupFailures } from '../shared/lookup'
import { rescueThoughtQuestions } from '../shared/questions'
import { mergeOpenAsks, reconcileAsks, repairAskNotes } from '../shared/asks'
import { repairMadePages } from './mind/brief'
import { tidyPlainText } from './mind/tidy'
import { currentPlanPartWhat, tidyDayPlan } from './mind/dayplan'
import { journalHasPlanWord, plainJournalBlock, plainJournalText, repairDoubledArticleRows } from '../shared/say'
import { tidyWonders } from '../shared/wonders'
import { cleanThoughtsAndTopics, isLookupFailureNote } from '../shared/thought-topics'
import { loadSoul, saveSoul, SOUL_PATH } from './mind/soul'
import { blindGuess, critique, toPng, type Critique } from './mind/art'
import { flushPaintQueue, repairMissingBlindGuesses, repairPaintingFinishedLines, repairPaintRecords, retryWaitingPaintTries, settlePendingPainting, type SettleResult } from './mind/easel'
import { repairAnswerReadClaims, traceTruth, traceSummaryLine, untracedClaim } from '../shared/dayacts'
import { applyJudgement, judgePrompt, parseJudgement } from './mind/judge'
import { storyFault, storyLineOf } from '../shared/story'
import { claimWorker, paintRunning, runBlock } from './mind/loop'
import { dropBlankEventRows, moveInternalEventRows } from '../shared/events'
import { daySummarySentence, entryFor, journalClaimsMissedRead, journalEntryAllowed, journalSentenceGood, repairMissingJournal, retainJournal, tidyJournal } from './mind/journal'
import { tidyAnswerLength, tidyMeter, tidyOwnBody, tidySpeech } from './mind/tidy'
import { applySignals, readSignals, waitingMessage, writeLive } from './signals'
import { buildWishes, closeAsks, growPots, resolveOldWishes, upkeepObsessions } from './mind/wishes'
import { lineReply, workOf } from './mind/work'
import { processPendingChat } from './mind/chat'
import { liveObsessions, readLowDay, setLowDay, thoughtLimitOf } from '../shared/mind'
import { mailReady, sendMail } from './mail'
import { readYardFile, saveYardFile } from './mind/yard-file'
import { nextTidyAct, startTidyJob, syncTidyWithYard } from '../shared/tidy'
import { runTiming } from './mind/timing'
import { noteGap } from './mind/gap'
import { syncStateInterests } from './mind/interest-sync'
import { isQuestionThought } from '../shared/thought-topics'
import { refreshTopicReflections } from './mind/reflections'
import { ensureDayPlan, reflectOnDay } from './mind/dayplan'
import { ensureWorkflow } from './mind/workflow'
import { mirrorInnerLife } from './mind/inner-sync'
import { runExistenceBeat } from './mind/existence'
import { ensureNeighbours, runYardRobotsBlock } from './mind/neighbour'
import { ensurePiece78, formIdeaFromRobot } from './mind/ideas'
import { ensurePiece79 } from './mind/politics'
import { ensurePiece80, ensurePiece84 } from './mind/belief'
import { ensurePiece81, ensurePiece82 } from './mind/computer'
import { ensurePiece83 } from './mind/copies'
import { repairRecentTailRows, seedRecentSay } from '../shared/recent-say'
import { dedupeAnswerRows, sortAnswersNewest, sortAnswersOldest } from '../shared/inner-life'
import { repairDuplicatePaintTitles, repairOldPaintings, repairStoredPaintTitles } from '../shared/paint-repair'
import { syncBag } from '../shared/bag'
import { repairPaintStops } from '../shared/painting'
import { purposeSources, repairPurpose, repairPurposeSource } from '../shared/purpose'
import { normalizeActLog } from './mind/trace'
import { ensureDayDream, ensureOwnAspirations, refreshInnerLife, repairVerbatimAspirations } from './mind/inner-life'
import { repairProjectDoneLines, syncProject } from '../shared/projects'
import { repairWantWhys } from '../shared/wants'
import { repairRequestAnswerLeaks, repairSelfAnsweredRequests } from '../shared/requests'
import { repairStaleState } from '../shared/stale-state'
import { SaveQueue, gitFileSha, publishStateGit, stateFileProblem, writeStateJson } from './mind/save'

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

const mode = arg('mode', process.env.MODE ?? 'tick')
const statePath = resolve(arg('state', process.env.STATE_PATH ?? 'state/creature.json'))
const madePath = resolve(arg('made', process.env.MADE_PATH ?? 'public/made'))
/** A cheap picture of the made folder so the deploy runs when its files change. */
function madeStamp(): string {
  if (!existsSync(madePath)) return ''
  const files: string[] = []
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const full = resolve(dir, name)
      const info = statSync(full)
      if (info.isDirectory()) walk(full)
      else files.push(`${relative(madePath, full)}:${info.size}:${Math.round(info.mtimeMs)}`)
    }
  }
  try {
    walk(madePath)
    files.sort()
  } catch {
    return ''
  }
  return files.join('|')
}
const madeAtStart = madeStamp()
const logPath = resolve(process.env.RUN_LOG ?? 'state/runs.log')
/**
 * The yard he has changed, in its own file.
 *
 * Corbin asked for this: his file is written every ten minutes by the tick, so a
 * build, a moved stone or a planted seed lives in `state/yard.json` and cannot
 * lose a race with that write. One worker owns the yard for the run.
 */
let yard = readYardFile()
const now = new Date(process.env.NOW ? process.env.NOW : Date.now())
const RUN_ID = process.env.GITHUB_RUN_ID ?? `local-${now.getTime()}`

/** Seconds in one block. One clock, one length. */
const BLOCK_SECS = Number(process.env.BLOCK_SECS ?? 300)
/**
 * The wall-clock budget for the WHOLE run, not for one block.
 *
 * A run keeps starting blocks until this is spent, so his life does not wait on
 * a timer and a message from Corbin is acted on in seconds.
 */
/**
 * The wall-clock budget for the whole run, capped at forty minutes.
 *
 * A run must hand the chain on well before the job's 60-minute timeout, because a
 * run killed by that timeout never reaches its last step and no worker is left.
 * Corbin saw the queue hold four ticks and the page said frozen; a shorter run
 * with a sure handover is the fix.
 */
const RUN_BUDGET_MS = Math.min(Number(process.env.LOOP_BUDGET_MS ?? 2_400_000), 2_400_000)
/** How long one block may take on the wall clock, so the critic and the save fit. */
const BLOCK_BUDGET_MS = Number(process.env.BLOCK_BUDGET_MS ?? 360_000)
/** A block is not started unless this much of the run is left. */
const START_MARGIN_MS = 90_000
/**
 * A ceiling, in case a fast model makes blocks very cheap.
 *
 * It is high on purpose: every handover to a fresh runner costs a minute of
 * booting, and a line of the person's that lands in that minute waits for it.
 * One run now keeps going for its whole budget, so a line almost always lands
 * on a worker that is already awake.
 */
const MAX_BLOCKS_PER_RUN = Number(process.env.MAX_BLOCKS ?? 60)
/**
 * How often his file goes to the page while a block runs.
 *
 * The page knows what he is doing only from his file, so an act that is never
 * pushed is an act Corbin cannot see. Ten seconds is one push in the middle of
 * every act, and it costs nothing: the file is small and the commit is quiet.
 */
const PUBLISH_EVERY_MS = Number(process.env.PUBLISH_EVERY_MS ?? 10_000)

/**
 * The state this run is working on, kept here so the chat listener below can put
 * a line of the person's into his file the moment it is written, not at the
 * next act. One object, written by the block and by the listener.
 */
let live: CreatureState | null = null
let listening = false
/** One writer for every local save and git push in this run. */
const saveQueue = new SaveQueue()
/**
 * How many lines of the person's have arrived since the block last stopped for
 * one. The critic, the verdict and the journal watch it, so a line of the
 * person's ends them at once instead of after a minute of model calls.
 */
let personLine = 0

/** Resolves the moment a line of the person's is waiting. Never waits long. */
const lineWaiting = (): Promise<'line'> =>
  new Promise((r) => {
    const t = setInterval(() => {
      if (personLine) {
        clearInterval(t)
        r('line')
      }
    }, 500)
  })

const read = (): CreatureState => {
  const state = JSON.parse(readFileSync(statePath, 'utf8')) as CreatureState
  // Load each neighbour robot's own state file so Pip, Moss and Ruby keep their
  // shelves, wants and last act across restarts. Cog is kept in neighbour.json.
  const stateDir = dirname(statePath)
  for (const id of ['pip', 'moss', 'ruby']) {
    try {
      const robot = JSON.parse(readFileSync(resolve(stateDir, `${id}.json`), 'utf8')) as Neighbour
      if (robot && robot.id === id) {
        state.neighbours = state.neighbours ?? []
        const idx = state.neighbours.findIndex((r) => r && r.id === id)
        if (idx >= 0) state.neighbours[idx] = robot
        else state.neighbours.push(robot)
      }
    } catch {
      // no robot file yet: the blank neighbour will be created by ensureNeighbours
    }
  }
  return state
}

/** One read of the person's lines, timed and said out loud. */
async function readSignalsTimed(after: number) {
  const began = Date.now()
  const rows = await withTimeout(readSignals(after), 20_000, 'signals')
  if (!rows.ok) {
    console.log(`signals: ${rows.why}`)
    return []
  }
  console.log(`signals: ${rows.value.length} rows in ${Date.now() - began} ms`)
  return rows.value
}
const write = (state: CreatureState): void => {
  // The trace and decisions are always oldest to newest on disk.
  normalizeActLog(state)
  writeStateJson(statePath, state)
  const stateDir = dirname(statePath)
  // Cog's own file holds his own shelves, apart from Rivet's soul.
  if (state.neighbour?.version === 1) {
    try {
      writeFileSync(resolve(stateDir, 'neighbour.json'), `${JSON.stringify(state.neighbour, null, 2)}\n`, 'utf8')
    } catch {
      // the next write tries again
    }
  }
  // Each neighbour robot keeps its own file: Pip, Moss, Ruby.
  if (Array.isArray(state.neighbours)) {
    for (const n of state.neighbours) {
      if (!n || n.id === 'cog' || n.id === 'rivet') continue
      try {
        writeFileSync(resolve(stateDir, `${n.id}.json`), `${JSON.stringify(n, null, 2)}\n`, 'utf8')
      } catch {
        // the next write tries again
      }
    }
  }
}

/**
 * Read the waiting chat lines and answer them in the chat, off the block thread.
 *
 * One turn at a time: a statement or question gets his reply in state.chat, a
 * command gets his own short line and a real request. The result is written at
 * once, so the page shows it in seconds.
 */
let chatRun: Promise<void> | null = null
function kickChat(st: CreatureState): void {
  if (chatRun) return
  chatRun = (async () => {
    try {
      if (!(st.pendingChat ?? []).length) return
      const beforeIds = (st.pendingChat ?? []).map((p) => p.signalId)
      const beforeHim = new Set((st.chat ?? []).filter((c) => c.from === 'him' && c.signalId != null).map((c) => c.signalId))
      const beforeReq = new Set((st.requests ?? []).map((r) => r.id))
      const logs = await processPendingChat(st)
      for (const line of logs) console.log(`chat reply: ${line}`)
      if (!logs.length) return
      const doneIds = beforeIds.filter((id) => !(st.pendingChat ?? []).some((p) => p.signalId === id))
      let target = st
      // the pool of a worker moves on to a new state object at each block: put the
      // reply into the newest one instead of writing an old copy over it
      if (live && live !== st) {
        target = live
        const newHim = (st.chat ?? []).filter((c) => c.from === 'him' && c.signalId != null && !beforeHim.has(c.signalId))
        for (const c of newHim) {
          if (!(target.chat ?? []).some((x) => x.from === 'him' && x.signalId === c.signalId))
            target.chat = [...(target.chat ?? []), c].slice(-80)
        }
        for (const r of st.requests ?? []) {
          if (!beforeReq.has(r.id) && !(target.requests ?? []).some((x) => x.id === r.id))
            target.requests = [...(target.requests ?? []), r].slice(-40)
        }
        target.pendingChat = (target.pendingChat ?? []).filter((p) => !doneIds.includes(p.signalId))
      }
      write(target)
      void writeLive(target)
    } catch (e) {
      runLine(`chat reply: ${fail(e)}`)
    } finally {
      chatRun = null
      const again = live ?? st
      if ((again.pendingChat ?? []).length) kickChat(again)
    }
  })()
}

/** One line per run, so a restart leaves a trace and the night can be counted. */
const runLine = (text: string): void => {
  try {
    mkdirSync(dirname(logPath), { recursive: true })
    appendFileSync(logPath, `${new Date().toISOString()} ${text.replace(/\s+/g, ' ').slice(0, 400)}\n`, 'utf8')
  } catch {
    // a log that cannot be written must not stop the cycle
  }
}

type StateWithMade = CreatureState & { made?: Made[] }

/** The paintings he made during this block, newest last. */
const paintingsSince = (state: CreatureState, since: string): Made[] =>
  (((state as StateWithMade).made ?? []) as Made[]).filter(
    (m) => m.kind === 'painting' && Date.parse(m.at) >= Date.parse(since),
  )

/** One paragraph of his own, from the facts of this block, in prose. */
async function journalWords(state: CreatureState, soul: Soul, results: string[]): Promise<string | null> {
  const system = [
    'You are Rivet, a small robot in a small computer world, writing one entry in your own journal.',
    'Your world is your yard and its map. Do not write real-world science as if it were your life.',
    'Write in the first person, in your own voice. 40 to 70 words. Plain words. No lists, no headings, no emoji, no status report.',
    'Use only the facts below. Do not invent a thing you did not do, a place you did not go, or a feeling that is not in the facts.',
    'Do not repeat your own spoken line word for word. Let it be what you thought about afterwards, not a summary.',
    'Never use plan words such as block, part, window or plan. Write the day in your own words.',
    'Never write a wonder line such as I wonder about something. Say what you did or saw that day, in your own words.',
    'Answer with the entry only, no greeting and no quotation marks.',
  ].join(' ')
  const user = [
    `Day ${state.day}, ${Math.floor(state.hour)}:${String(Math.round((state.hour % 1) * 60)).padStart(2, '0')} in your yard.`,
    `What you did, in order: ${results.join(' | ') || 'nothing at all'}.`,
    state.thought ? `What you said out loud: "${state.thought}".` : '',
    state.intention
      ? `What you were in the middle of: "${state.intention.title}", step ${state.intention.step} of ${state.intention.of}.`
      : '',
    soul.memory.ongoing ? `What you were already in the middle of before this: ${soul.memory.ongoing}` : '',
    state.plan?.note ? `How the block ended: ${state.plan.note}` : '',
  ]
    .filter(Boolean)
    .join('\n')
  const call = await askNvidia(system, user, 'reply')
  soul.runs.tokensIn += call.tokens?.in ?? 0
  soul.runs.tokensOut += call.tokens?.out ?? 0
  if (!call.text) {
    console.log(`::warning::no journal prose came back (${call.error ?? 'quiet'}). His own words go in instead.`)
    return null
  }
  const text = plainJournalText(call.text
    .replace(/^["''“]|["'”]$/g, '')
    .replace(/\s+/g, ' ')
    .trim())
  if (text.split(' ').length < 20) {
    console.log('::warning::the journal prose was too thin to keep. His own words go in instead.')
    return null
  }
  return text.slice(0, 600)
}

/**
 * One block: read him, run the loop, look at the picture, judge it, save.
 *
 * `block` is the number of this block inside the run, so a chained block says so
 * in his file and a rest is logged as the rest it was.
 */
async function oneBlock(block: number): Promise<'ran' | 'rested' | 'skipped'> {
  // a missing key is a setup problem, not a quiet mind: say so and change nothing
  if (!process.env.NVIDIA_API_KEY?.trim()) {
    console.log(
      '::error::NVIDIA_API_KEY is not set. Add it in Settings > Secrets and variables > Actions, named exactly NVIDIA_API_KEY. Nothing was written.',
    )
    process.exit(1)
  }

  const now = new Date(process.env.NOW ? process.env.NOW : Date.now())
  const runId = block > 1 ? `${RUN_ID}-b${block}` : RUN_ID
  const state = read()
  live = state
  const movedInternal = moveInternalEventRows(state)
  const droppedBlank = dropBlankEventRows(state)
  if (movedInternal || droppedBlank) write(state)
  // a new block: the calls are free to run again
  clearStopForLine()
  // a line of the person from the last block is already read and answered in the chat
  personLine = 0
  const { soul, fresh } = loadSoul()
  const reset = Boolean(arg('reset', process.env.RESET ?? ''))

  // The claim, and only the claim: two workers must never decide at the same
  // time. There is no "the last cycle is still fresh" rule any more — that rule
  // is what left him with no worker for fourteen minutes while a timer waited.
  const claim = claimWorker(state, runId, now)
  if (!claim.ok && !reset) {
    console.log(`${claim.why}. Skipping this block.`)
    runLine(`skip: ${claim.why}`)
    return 'skipped'
  }
  state.worker = { run: runId, at: now.toISOString() }
  // The four neighbours beside Rivet exist from the first block, each with own shelves.
  const hadNeighbours = Array.isArray(state.neighbours) && state.neighbours.length >= 4
  ensureNeighbours(state, now)
  if (!hadNeighbours) {
    write(state)
    console.log('neighbours: Cog, Pip, Moss and Ruby are in the yard, each with own memory shelves')
  }
  // Piece 78: save schema version 2 adds showings, ideas and circles. Old files
  // get safe empty lists and a version bump, with no crash on the live state.
  if (ensurePiece78(state, now)) {
    write(state)
    console.log('ideas: showings, ideas and circles are ready in the state (schema version 2)')
  }
  // Piece 79: version 3 adds the yard's rules and votes. Old version 2 files
  // get a safe empty rules list and keep all their showings, ideas and circles.
  if (ensurePiece79(state, now)) {
    write(state)
    console.log('politics: rules and votes are ready in the state (schema version 3)')
  }
  // Piece 80: version 4 adds customs, beliefs and cults. Old version 3 files
  // get safe empty lists and keep all their rules, circles, ideas and fields.
  if (ensurePiece80(state, now)) {
    write(state)
    console.log('society: customs, beliefs and cults are ready in the state (schema version 4)')
  }
  if (ensurePiece81(state, now)) {
    write(state)
    console.log('computer: the shared computer, its questions and learnings are ready in the state (schema version 5)')
  }
  if (ensurePiece82(state, now)) {
    write(state)
    console.log('computer: short asked phrases, fetch attempts and the schema 6 fields are ready in the state (schema version 6)')
  }
  if (ensurePiece83(state, now)) {
    write(state)
    console.log('gallery: kept pictures, copies and mind changes are ready in the state (schema version 7)')
  }
  if (ensurePiece84(state, now)) {
    write(state)
    console.log('society: one real rite per cult, the rite log and schema version 8 are ready in the state (schema version 8)')
  }
  // Saved state source of truth: state/soul.json owns soul.memory, including
  // soul.memory.ongoing. state/creature.json owns dayCloses/dayReflections and
  // chat/hisAsks. Never copy soul.memory.ongoing into creature.json; the page
  // reads soul.json too. This cleanup drops the stale copy and empty records.
  const staleRepair = repairStaleState(state, now)
  if (staleRepair.changed) {
    write(state)
    if (staleRepair.soulCopyRemoved) {
      console.log('stale state: removed the old soul copy from creature.json; state/soul.json owns soul.memory')
    }
    if (staleRepair.emptyClosesDropped) {
      console.log(`stale state: dropped ${staleRepair.emptyClosesDropped} empty day close(s)`)
    }
    if (staleRepair.staleAsksClosed) {
      console.log(`stale state: closed ${staleRepair.staleAsksClosed} old chat question record(s) with no answer`)
    }
  }
  // The old stored story line may be a fragment written before the story rule.
  // Repair it at tick start from the real place, activity and waiting ask, and
  // save it at once so the next live read already has the whole sentence.
  if (String(soul.memory.ongoing ?? '').trim() && storyFault(soul.memory.ongoing)) {
    const repaired = storyLineOf(state)
    if (repaired && repaired !== soul.memory.ongoing) {
      const before = soul.memory.ongoing
      soul.memory.ongoing = repaired
      saveSoul(soul)
      console.log(`story: repaired the story-so-far line from "${before}" to "${repaired}"`)
    }
  }
  // Repair old rows that stored a doubled article in his own lines: the three
  // decision text fields and the story-so-far line. Idempotent.
  const articleFix = repairDoubledArticleRows(state, soul)
  if (articleFix.fields.length) {
    write(state)
    saveSoul(soul)
    console.log(`articles: removed doubled article in ${articleFix.fields.join(', ')}`)
  }
  // Repair an old purpose quote: drop a doubled word and point sourceKind at
  // the real act, never a dream, when the real act words match.
  const purposeDreams = ((soul.memory.innerLife as { dreams?: { at?: string; words?: string }[] } | undefined)?.dreams ??
    (state as unknown as { dreams?: { at?: string; words?: string }[] }).dreams ??
    []) as { at?: string; words?: string }[]
  const purposeFix = repairPurposeSource(
    soul.memory.purpose,
    purposeSources(state, purposeDreams, now, { allDays: true, before: soul.memory.purpose?.at }),
  )
  if (purposeFix.changed && purposeFix.purpose) {
    soul.memory.purpose = purposeFix.purpose
    saveSoul(soul)
    console.log(`purpose: repaired the quoted change to "${purposeFix.purpose.changedBy}" (${purposeFix.purpose.sourceKind ?? 'unknown'})`)
  }
  // One live purpose line at all times: close extra alive mirror rows, make
  // every whyChanged a whole sentence, and keep the last five past lines.
  const purposeRepair = repairPurpose(state, soul, now)
  if (purposeRepair.changedSoul) saveSoul(soul)
  if (purposeRepair.changedState) write(state)
  if (purposeRepair.changedSoul || purposeRepair.changedState) {
    console.log(
      `purpose: one live line kept, ${purposeRepair.closed} extra live line(s) closed, ${purposeRepair.history.length} past line(s) in history`,
    )
  }
  // One-time repair at tick start: closed unjudged service-failure drawings that
  // still exist in state move into the paint queue instead of sitting lost.
  const paintRepair = repairPaintRecords(state, now, (line) => console.log(`  ${line}`))
  if (paintRepair.changed) {
    write(state)
    console.log(
      `paint repair: moved ${paintRepair.pendingMoved ? 1 : 0} pending drawing(s) and ${paintRepair.triesMoved} paintTries drawing(s) into the paint queue`,
    )
  }
  // A judged painting's one finished line states the real outcome, never
  // "not judged yet"; old copies are updated in place, never doubled.
  const paintFinishedFix = repairPaintingFinishedLines(state)
  if (paintFinishedFix) {
    write(state)
    console.log(`paint finished: repaired ${paintFinishedFix} judged painting line(s) from the judge note`)
  }
  // Readable record of any subject already three blind misses deep today.
  const newStops = repairPaintStops(state, now)
  if (newStops.length) {
    write(state)
    for (const stop of newStops) console.log(`paint stop: ${stop.subject} out for ${stop.date} after ${stop.misses} blind misses (last guess "${stop.lastGuess}")`)
  }
  // A later tick retries the newest waiting paint try whose last judge attempt
  // is at least 10 minutes old. A failure keeps the picture safe and its retry
  // fields; a pass adds its page to made exactly as a fresh pass does.
  const pendingJudgeBefore = await retryWaitingPaintTries({
    state,
    soul,
    now,
    madeDir: madePath,
    judge: critique,
    log: (line) => console.log(`  ${line}`),
  })
  if (pendingJudgeBefore.repaired || pendingJudgeBefore.attempted > 0) write(state)
  // Every drawing still in the old paint queue lands in made now with its real
  // PNG and an unjudged try; the queue is empty after this.
  const flushedPaint = flushPaintQueue({
    state,
    now,
    madeDir: madePath,
    log: (line) => console.log(`  ${line}`),
  })
  if (flushedPaint.landed.length) {
    write(state)
    console.log(`paint queue: landed ${flushedPaint.landed.length} drawings in made; queue is empty`)
  }
  // Every painting row needs its stored blind guess; old queued drawings never
  // had one. Fill the newest missing rows with the real blind guess now.
  const blindRepair = await repairMissingBlindGuesses({ state, now, blind: blindGuess, max: 32, log: (line) => console.log(`  ${line}`) })
  if (blindRepair.filled > 0) {
    write(state)
    console.log(`blind repair: stored guesses on ${blindRepair.filled} painting row(s); ${blindRepair.remaining} still missing`)
  }
  // A made page entry is a real link. Write any missing page file from its
  // stored words, and remove a link that cannot be saved. Also reopen an ask
  // whose stored reply does not really answer it.
  if (repairMadePages(state as StateWithMade, madePath)) {
    write(state)
    console.log('made pages: missing page files repaired from state')
  }
  // Plain-writing pass over every stored sentence he shows, and repair old
  // wonders and an old open-window dropped part at the start of the run.
  const planFixes = tidyDayPlan(state, now)
  const workflowFixes = ensureWorkflow(state, now)
  if (workflowFixes) planFixes.push(`saved rhythm updated (${workflowFixes})`)
  const wonderFixes = tidyWonders(state, now)
  const meterFixes = tidyMeter(state)
  if (meterFixes) {
    write(state)
    console.log(`meter phrases: repaired ${meterFixes} stored line(s)`)
  }
  const plainFixes = tidyPlainText(state)
  const doneLineFix = repairProjectDoneLines(state)
  if (doneLineFix) {
    write(state)
    console.log(`project done lines: repaired ${doneLineFix} plain line(s)`)
  }
  const journalFixes = tidyJournal(state)
  if (planFixes.length || wonderFixes.length || plainFixes.length || journalFixes.length) {
    write(state)
    console.log(`plain writing: ${planFixes.length} plan fix(es), ${wonderFixes.length} wonder fix(es), ${plainFixes.length} stored sentence fix(es), ${journalFixes.length} journal fix(es)`)
  }
  const closedJournalFixes = repairMissingJournal(state, now)
  if (closedJournalFixes.length) {
    write(state)
    console.log(`journal: ${closedJournalFixes.join(' | ')}`)
  }
  if (reconcileAsks(state)) {
    write(state)
    console.log('asks: reopened a question that its stored line did not answer')
  }
  if (mergeOpenAsks(state)) {
    write(state)
    console.log('asks: merged a repeated open question into the older ask')
  }
  const requestRepairs = repairSelfAnsweredRequests(state)
  const requestLeaks = repairRequestAnswerLeaks(state)
  if (requestRepairs.length || requestLeaks.length) {
    write(state)
    if (requestRepairs.length) console.log(`requests: reopened ${requestRepairs.length} self-answered request(s) for Corbin`)
    if (requestLeaks.length) console.log(`requests: kept request answer(s) out of ${requestLeaks.length} stored ask row(s)`)
  }
  const askNoteFixes = repairAskNotes(state)
  if (askNoteFixes.length) {
    write(state)
    console.log(`asks: repaired ${askNoteFixes.length} stored note(s) from the real lookups`)
  }
  const speechFixes = tidySpeech(state)
  if (speechFixes) {
    write(state)
    console.log(`speech: fixed ${speechFixes} stored line(s)`)
    // a repaired page must also be the page file the person can open
    if (repairMadePages(state as StateWithMade, madePath)) {
      console.log('made pages: rewrote repaired page files from state')
    }
  }
  // the real yard record is the clutter count: old changes still on the map are
  // counted here and cleared by real tidy work, so words and screen agree
  const tidyNow = syncTidyWithYard(state, yard)
  if (!tidyNow.job?.active && nextTidyAct(tidyNow) === 'picklegacy' && (tidyNow.legacy?.length ?? 0) > 0) {
    startTidyJob(state, 'clear the old clutter from the organised yard', now, 'him')
  }
  const interestEvents = syncStateInterests(state, soul, now)
  if (interestEvents.length) console.log(`interests: ${interestEvents.map((e) => `${e.type} ${'thing' in e ? e.thing : e.interest.thing}`).join(' | ')}`)
  mirrorInnerLife(state, soul)

  // One 30-minute existence beat on his real clock: a diary excerpt or a real
  // queued painting. The slot key makes a double tick or a missed tick harmless.
  const existence = await runExistenceBeat({
    state,
    soul,
    now,
    madeDir: madePath,
    log: (line) => console.log(`  ${line}`),
  })
  if (existence.changed) {
    write(state)
    console.log(
      `existence beat: ${existence.kind ?? '?'} ${existence.slot ?? ''} ${existence.status ?? ''}${existence.reason ? ` (${existence.reason})` : ''}`,
    )
  }

  // Stored inner lines are repaired before any new act: a workbench aspiration
  // gets a real place and one want means one line, a glued-fragment dream is
  // rebuilt from the real thing he looked at, even in the daytime.
  const aspirationFixes = repairVerbatimAspirations(state, soul, now)
  const dayDreamFixes = ensureDayDream(state, soul, now)
  if (aspirationFixes.length || dayDreamFixes.length) {
    mirrorInnerLife(state, soul)
    write(state)
    if (aspirationFixes.length) console.log(`aspirations: repaired ${aspirationFixes.length} stored line(s)`)
    if (dayDreamFixes.length) console.log(`dreams: dropped ${dayDreamFixes.length} old day-recap dream(s)`)
  }

  // what Corbin did on the page since the last block: read a line, said yes or
  // no, or asked for something himself. It reaches him in the first observation.
  const signals = await readSignalsTimed(state.signalsSeenId ?? 0)
  const heard = signals.length ? applySignals(state, signals) : []
  if (signals.length)
    console.log(`signals from the person: ${signals.length}${heard.length ? ` | ${heard.join(' | ')}` : ''}`)
  if ((state.pendingChat ?? []).length) {
    const chatLogs = await processPendingChat(state)
    for (const line of chatLogs) console.log(`chat reply: ${line}`)
    if (chatLogs.length) {
      write(state)
      void writeLive(state)
    }
  }

  // what the person approved is built now, for real, before he starts
  const built = buildWishes(state, soul, now)
  const oldWishes = resolveOldWishes(state, soul, now)
  const wantFixes = repairWantWhys(state, soul)
  if (wantFixes.length) console.log(`wants repaired: ${wantFixes.join(' | ')}`)
  const ownAsp = ensureOwnAspirations(state, soul, now)
  if (ownAsp.length) {
    mirrorInnerLife(state, soul)
    console.log(`own aspirations: ${ownAsp.map((e) => (e.type === 'aspiration' ? e.aspiration.words : '')).filter(Boolean).join(' | ')}`)
  }
  const projectNow = syncProject(state, now)
  if (projectNow?.completed && projectNow.doneLine) console.log(`project done: ${projectNow.doneLine}`)
  if (projectNow?.advanced) console.log(`project step done: ${projectNow.project.name}`)
  if (oldWishes.length) console.log(`old wishes resolved: ${oldWishes.join(' | ')}`)
  const closed = closeAsks(state, soul, now)
  const grown = growPots(state, soul, now)
  const faded = upkeepObsessions(state, soul, now)
  const low = readLowDay(state, now)
  setLowDay(state, low)
  for (const line of [...built, ...oldWishes, ...wantFixes, ...closed, ...grown, ...faded]) {
    state.events = [...(state.events ?? []), { at: now.toISOString(), kind: 'worker' as const, text: line }].slice(-40)
  }
  if (built.length) console.log(`wishes built: ${built.join(' | ')}`)
  if (closed.length) console.log(`questions closed: ${closed.join(' | ')}`)
  if (grown.length) console.log(`pots: ${grown.join(' | ')}`)
  if (faded.length) console.log(`obsessions: ${faded.join(' | ')}`)
  if (liveObsessions(state, now).length) console.log(`on his mind for days: ${liveObsessions(state, now).map((o) => o.what).join(', ')}`)
  console.log(`thinking: ${thoughtLimitOf(state)}${low ? ` | low day: ${low.note}` : ''}`)

  console.log(
    `worker ${runId}: day ${state.day} ${Math.floor(state.hour)}:${String(
      Math.round((state.hour % 1) * 60),
    ).padStart(2, '0')}, charge ${Math.round(state.energy * 100)}, at ${state.place}, soul ${fresh ? 'new' : 'kept'}`,
  )

  // The bulletin is only what he chose to post. The worker before this one
  // posted every act label there by itself, and those lines are still in his
  // file: they are struck out here, once, so the list is his own words again.
  const junk = (text: string): boolean => {
    const line = text.trim()
    if (/("\s*[a-z_]+\s*"\s*:)/i.test(line)) return true
    if (/\b(ask the person|move something in the yard|put it back|take it away|paint a thing)\b/i.test(line)) return true
    // the old riddle lines: they are not about anything he did or saw
    if (/^sit down\.?$/i.test(line)) return true
    return /\b(meaning|means more|beyond its shape|shape fades|shape stays|pulls me to|the water is still|waters? does not|stones remember|holds the sky and)\b/i.test(
      line,
    )
  }
  if ((state.board ?? []).some((line) => junk(line.text ?? ''))) {
    state.board = (state.board ?? []).filter((line) => !junk(line.text ?? ''))
    write(state)
    console.log(`bulletin: ${state.board.length} lines of his own are left`)
  }

  // A bot check or failed read belongs in the reading log only. Clean any old
  // failure note out of thoughtLog and turn an old success-shaped failure record
  // into a plain failure with no feeling or topic.
  if (cleanLookupFailures(state)) {
    write(state)
    console.log('lookups: old failed reads moved out of thoughts and into failure records only')
  }
  // A stored day answer never claims a reading that did not happen: an off-topic
  // page or a miss cannot stay as a reading in his answer. Repair the soul copy
  // too, so mirrorInnerLife cannot put the old claim back.
  const repairAnswers = (st: CreatureState): boolean => {
    let fixed = false
    const stateDedup = dedupeAnswerRows(st.answers ?? [], st as never)
    if (stateDedup.length !== (st.answers ?? []).length) fixed = true
    st.answers = sortAnswersNewest(stateDedup) as never
    if (repairAnswerReadClaims(st)) fixed = true
    const stateTail = repairRecentTailRows(st.answers, st)
    if (stateTail.changed || stateTail.dropped) fixed = true
    const innerStore = soul.memory.innerLife as unknown as { answers?: { id?: string; at?: string; words?: string }[] } | undefined
    if (innerStore?.answers?.length) {
      const soulDedup = dedupeAnswerRows(innerStore.answers, st as never)
      if (soulDedup.length !== innerStore.answers.length) fixed = true
      innerStore.answers = sortAnswersOldest(soulDedup)
      const fake = { lookups: st.lookups, answers: innerStore.answers } as unknown as CreatureState
      if (repairAnswerReadClaims(fake)) fixed = true
      const soulTail = repairRecentTailRows(innerStore.answers, st)
      if (soulTail.changed || soulTail.dropped) fixed = true
    }
    const lengthFixes = tidyAnswerLength(st, soul)
    if (lengthFixes) {
      fixed = true
      console.log(`answers: trimmed ${lengthFixes} stored rows to three sentences`)
    }
    const bodyFixes = tidyOwnBody(st, soul)
    if (bodyFixes) {
      fixed = true
      console.log(`answers: repaired ${bodyFixes} stored rows to first-person body ownership`)
    }
    const beforeRecent = JSON.stringify(st.recentSay ?? [])
    seedRecentSay(st)
    if (JSON.stringify(st.recentSay ?? []) !== beforeRecent) fixed = true
    const oldPaintRepair = repairOldPaintings(st, soul)
    if (oldPaintRepair.changedMade || oldPaintRepair.birdRows) {
      fixed = true
      console.log(`paintings: upgraded ${oldPaintRepair.changedMade} old drawing(s); repaired ${oldPaintRepair.birdRows} self-bird row(s)`)
    }
    const paintRepair = repairStoredPaintTitles(st, soul)
    if (
      paintRepair.changedRows ||
      paintRepair.changedFinished ||
      paintRepair.changedDecisions ||
      paintRepair.changedCreatureAnswers ||
      paintRepair.changedSoulAnswers ||
      paintRepair.changedCreatureTrace ||
      paintRepair.changedRecentSay
    ) {
      fixed = true
      console.log(
        `paint titles: ${paintRepair.changedMade} made and ${paintRepair.changedTries} tries repaired, ${paintRepair.unfixable} unfixable left out, ${paintRepair.changedCreatureAnswers} creature and ${paintRepair.changedSoulAnswers} soul answers fixed`,
      )
    }
    const dupTitles = repairDuplicatePaintTitles(st)
    if (dupTitles.changed) {
      fixed = true
      for (const d of dupTitles.renamed) console.log(`paint titles: duplicate "${d.from}" renamed to "${d.to}"`)
    }
    return fixed
  }
  if (repairAnswers(state)) {
    write(state)
    console.log('answers: removed a reading claim that did not happen')
  }
  // One small bag row in what he made, with three real found or made things.
  if (syncBag(state, now, (line) => console.log(line))) write(state)
  // A real question he thought in a recent decision but which was not copied
  // into the thought log is kept there, so it can pull him to the cafe.
  if (rescueThoughtQuestions(state)) {
    write(state)
    console.log('thoughts: kept a real question from his recent decision')
  }
  // Real-life topics only: clean prop labels, activity recaps and map-object
  // topics out of stored thoughts, and rebuild the stored topic records with
  // their reflections from the real question or reading subject.
  if (cleanThoughtsAndTopics(state, now)) {
    write(state)
    console.log('thoughts: cleaned labels and recaps, and rebuilt topics as real-life subjects')
  }

  // His thought log holds the same junk: the riddle template and the repeat of a
  // line already there. Strike those once, at the start of a run, so what stays
  // is a plain line for each real act, and the counter on his page is real.
  const thoughts = state.thoughtLog ?? []
  if (thoughts.length) {
    const kept: typeof thoughts = []
    let changed = false
    for (const t of thoughts) {
      // a paint line that was written with an empty quote is put right here, in
      // place, with no model call: the real thing he painted and the counts stay
      const fixed = fixPaintLine(t.text ?? '')
      const line = fixed.trim()
      // a failed or bot-check read is never a thought, even when it has the
      // lookup source; a real lookup note and a real question are his own
      if (t.source === 'lookup' && isLookupFailureNote(line)) continue
      const cafeNote = t.source === 'lookup'
      if (!cafeNote && !isQuestionThought(line) && !plainThought(line)) continue
      // two cafe notes share the same plain shape ("I kept wondering ..."), so
      // the repeat check would strike the second real lookup; keep each one
      if (!cafeNote && kept.slice(-24).some((k) => sameThing(k.text ?? '', line))) continue
      const was = t.text ?? ''
      if (fixed !== was) changed = true
      kept.push(fixed !== was ? { ...t, text: fixed } : t)
    }
    if (kept.length !== thoughts.length || changed) {
      console.log(`thoughts: ${thoughts.length - kept.length} riddle or repeat lines struck, ${kept.length} left`)
      state.thoughtLog = kept
      write(state)
    }
  }

  // The same labels sit in the small thoughts array and in the last line he said:
  // "look at his last picture", "paint a picture". They are struck here, in place,
  // in the same pass and with no model call.
  const notes = state.thoughts ?? []
  const keptNotes = plainNotes(notes)
  const lastLine = plainLastLine(state.lastLine ?? '')
  if (keptNotes.length !== notes.length || lastLine !== (state.lastLine ?? '')) {
    state.thoughts = keptNotes
    state.lastLine = lastLine
    write(state)
    console.log(
      `thoughts: ${notes.length - keptNotes.length} act labels struck from the small array, ${keptNotes.length} left; the last line is ${lastLine ? `"${lastLine}"` : 'empty'}`,
    )
  }

  // An act label also sits in the line the strip reads, and in the lines he was
  // credited with in the decisions and the tries. They are struck here, in place.
  let struck = 0
  if (isActLabel(state.activity ?? '')) {
    state.activity = ''
    struck += 1
  }
  for (const d of state.decisions ?? []) {
    if (isActLabel(d.say ?? '')) {
      d.say = ''
      struck += 1
    }
  }
  for (const t of state.tries ?? []) {
    if (isActLabel(t.said ?? '')) {
      t.said = ''
      struck += 1
    }
    if (isActLabel(t.what ?? '')) {
      t.what = 'an act'
      struck += 1
    }
  }
  // a page line that is only the name of an act was never his words
  const page0 = state.journal ?? []
  const page = page0.filter((j) => !isActLabel(j.text ?? ''))
  if (page.length !== page0.length) {
    state.journal = page
    struck += page0.length - page.length
  }
  if (struck) {
    write(state)
    console.log(`labels: ${struck} act labels struck from the strip line, the decisions, the tries and the journal`)
  }

  let pushedAt = 0
  const checkpoint = (): void => {
    state.worker = { run: runId, at: new Date().toISOString() }
    write(state)
    saveSoul(soul)
    // the yard is its own file, written only when a change really happened in it
    if (saveYardFile(yard)) console.log('the yard changed, and it is saved')

    // the act he just did is pushed, so his strip says it within seconds and
    // never says what he did two hours ago
    if (Date.now() - pushedAt > PUBLISH_EVERY_MS) {
      pushedAt = Date.now()
      // A git push is seconds, and it blocks the whole loop while it runs. When a
      // line of the person's is waiting, the live card goes out and the push
      // waits for the act that answers him: nothing holds his line back.
      if (!personLine) void publishNow(`act: ${(state.activity ?? '').slice(0, 50)}`)
      // and the same act goes to the table the page reads without a cache, so
      // the strip is seconds behind him, not five minutes behind
      void writeLive(state)
    }
  }

  // A new top topic, or a topic he has not reflected on in a day: one short
  // line in his own words, from his real thoughts. Never while the person waits.
  if (!workOf(state).length) {
    clearStopForLine()
    const reflected = await refreshTopicReflections(state, soul, now)
    if (reflected) {
      console.log(`reflection (${reflected.source}): ${reflected.topic} — ${reflected.reflection}`)
      write(state)
      saveSoul(soul)
    }
  }

  // Once each local day, one model call writes the loose plan for the day. It
  // sits in state.plan with the day and each part and is used by every block.
  if (!workOf(state).length) {
    clearStopForLine()
    const planned = await ensureDayPlan({ state, soul, now })
    if (planned.made) {
      console.log(
        `day plan (${planned.source}): ${(state.plan?.parts ?? [])
          .map((p) => `${p.at}: ${p.what} because ${p.why}`)
          .join(' | ')}`,
      )
      write(state)
      saveSoul(soul)
    }
  }

  const out = await runBlock({
    state,
    soul,
    now,
    madeDir: madePath,
    yard,
    judge: critique,
    blockSecs: BLOCK_SECS,
    budgetMs: BLOCK_BUDGET_MS,
    checkpoint,
    log: (line) => console.log(`  ${line}`),
    // The chat, read before every act. A message of Corbin's is not left for the
    // next block: it lands in his file here and becomes his very next act.
    preempt: lineWaiting,
    // Real gaps between acts: one act per step, then wait the act's own seconds.
    wait: (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, ms))),
    check: async () => {
      const rows = await readSignalsTimed(state.signalsSeenId ?? 0)
      if (!rows.length) return
      const said = applySignals(state, rows)
      for (const line of said) console.log(`  chat: ${line}`)
      if (said.length) {
        personLine += 1
        stopForLine()
        checkpoint()
        // and the words reach the page at once, so a chat line is on the strip
        // in seconds even when the block goes on for another minute
        void writeLive(state)
        kickChat(state)
      }
    },
  })

  // All four neighbours run one real act in the same block, offset from Rivet's
  // block and one after another with their own timestamps. Meetings, shared jobs
  // and walks all come from real state; no model call is made.
  const yardNow = new Date()
  const yardOut = runYardRobotsBlock(state, yardNow)
  const rivetIdea = formIdeaFromRobot(state, state.name || 'Rivet', yardNow)
  if (yardOut.changed) {
    write(state)
    void writeLive(state)
    for (const one of yardOut.acts) {
      console.log(`  robot: ${one.act} ${one.event.placeLabel} (${one.event.title})`)
    }
    if (rivetIdea) console.log(`  robot: idea "${rivetIdea.words}"`)
  }

  // nothing was decided: his clock still moves, and the file says what happened.
  // This block is a rest, it is logged as one, and the next block starts at
  // once: a failed block must not stop him.
  if (out.decisions === 0) {
    const why = out.why
    const rested = applyRest(state, now, why)
    write(rested)
    soul.runs.failures += 1
    soul.runs.lastError = why
    logLine(soul, `nothing happened (${why})`)
    saveSoul(soul)
    runLine(`no act in block ${block}: ${why}`)
    console.log(`::warning::${why}. The block is marked with the seconds it really has.`)
    return 'rested'
  }

  const next = state
  const plan = next.plan
  const results = (next.decisions ?? []).slice(-out.decisions).map((d) => d.result)

  /**
   * A line of the person's is waiting: the block closes here, with what it
   * really did.
   *
   * The critic, the verdict and the journal are model calls of a minute between
   * them, and none of them is what the person asked for. The one thing that may
   * hold the line back is a painting on the easel: that pass finishes, capped at
   * fifteen seconds, and is saved as a real painting.
   */
  const closeForPerson = async (where: string): Promise<'ran'> => {
    for (let waited = 0; paintRunning() && waited < 15_000; waited += 250) {
      await new Promise((r) => setTimeout(r, 250))
    }
    const rows = await readSignalsTimed(next.signalsSeenId ?? 0)
    if (rows.length) {
      const said = applySignals(next, rows)
      for (const line of said) console.log(`the person is waiting: ${line}`)
      if ((next.pendingChat ?? []).length) kickChat(next)
    }
    personLine = 0
    clearStopForLine()
    next.lastTick = new Date().toISOString()
    next.worker = null
    next.plan = { ...plan!, note: `${plan?.note ?? ''} You wrote to him, so the block stopped at the ${where}.` }
    write(next)
    void writeLive(next)
    saveSoul(soul)
    // the page reads the live card, and the next act pushes the file anyway: a
    // git push here would hold the person's line back for seconds
    void writeLive(next)
    runLine(`block ${plan?.goal}: stopped for a line from the person at the ${where}, after ${out.decisions} acts`)
    console.log(`the block stopped at the ${where}: your line is the next act.`)
    return 'ran'
  }

  // ---- settle a drawing on the easel ---------------------------------------
  // A staged drawing is judged now when the service answers. If it does not
  // answer, the drawing still lands in made with its PNG and waits on the
  // pending-judge list for a later verdict.
  let art: Critique | null = null
  let artError: string | null = null
  let settled: SettleResult | null = null
  let eyesDown = pendingJudgeBefore.failed > 0
  if (next.paintPending?.drawing) {
    console.log(`easel: settling "${next.paintPending.title ?? 'a drawing'}" now`)
    clearStopForLine()
    settled = await settlePendingPainting({
      state: next,
      soul,
      now,
      madeDir: madePath,
      judge: critique,
      log: (line) => console.log(`  ${line}`),
    })
    soul.runs.tokensIn += settled.tokens.in
    soul.runs.tokensOut += settled.tokens.out
    if (settled.unjudged) {
      eyesDown = true
      art = null
      artError = settled.error ? `the picture is not judged yet (${settled.error})` : 'the picture is not judged yet'
    } else if (settled.passed && settled.note) {
      art = settled.note
      artError = null
    } else {
      art = null
      artError = settled.error ?? `the drawing did not pass the judge: ${settled.note?.weak ?? 'it does not read as the thing'}`
    }
  }

  // If the person wrote while this block ran, his line is the next act.
  if (workOf(next).length) return await closeForPerson('close of the block')

  // ---- look at the picture -----------------------------------------------
  const paintings = paintingsSince(next, plan?.startedAt ?? now.toISOString())
  const made = paintings[paintings.length - 1]
  if (made?.drawing && !settled && !made.note) {
    try {
      const png = toPng(made.drawing)
      const pngPath = resolve(madePath, 'png', `${made.id}.png`)
      mkdirSync(dirname(pngPath), { recursive: true })
      writeFileSync(pngPath, png)
      console.log(`picture saved: public/made/png/${made.id}.png (${png.length} bytes)`)
      // the judge sees what he chose and where it came from, real or imagined
      const src = made.source
      const selfPicture = isSelfPicture(made)
      const subject = selfPicture
        ? `himself, a self portrait${src ? ` (from his ${src.shelf} shelf, in his own words: "${src.words}")` : ''}`
        : src
          ? `${src.subject} (from his ${src.shelf} shelf, in his own words: "${src.words}"${src.imagined ? ', imagined' : ''})`
          : (made.subject ?? state.intention?.title ?? 'the yard')
      clearStopForLine()
      const seen = await critique(png, made.title, subject, soul.art.rules.map((r) => r.text))
      if (lineStopped() || seen.error === 'dropped for a line') {
        console.log('the critic was dropped: a line of the person arrived. The note is made next time.')
        return await closeForPerson('critic')
      }
      art = seen.note
      artError = seen.error
      soul.runs.tokensIn += seen.tokens.in
      soul.runs.tokensOut += seen.tokens.out
      if (art) {
        console.log(
          `critic: reads ${art.reads}, ${art.verdict}. works "${art.works}" weak "${art.weak}" wrong ${art.fixes.length} (${art.fixes.join(' | ')}) next "${art.next}"`,
        )
        const entry = (next as StateWithMade).made?.find((m) => m.id === made.id)
        if (entry) {
          entry.day = next.day
          // the subject is the thing the drawing record really holds, never what
          // the eyes model guessed from the wax
          entry.subject = made.source?.subject || made.subject || art.subject || ''
          entry.note = { works: art.works, weak: art.weak, next: art.next, verdict: art.verdict, reads: art.reads, fixes: art.fixes, ...(selfPicture ? { self: true } : {}) }
        }
      }
    } catch (err) {
      artError = err instanceof Error ? err.message : String(err)
      console.log(`::warning::could not look at the picture: ${artError}`)
    }
  }
  // the picture has been looked at; a waiting line does not wait for the verdict
  if (workOf(next).length) return await closeForPerson('picture')

  // ---- the verdict, and the next attempt ---------------------------------
  const facts = {
    goal: plan?.goal ?? 'a block',
    acts: (plan?.acts ?? []).map((a) => ({ at: a.at, do: a.do })),
    madeKind: made ? 'painting' : (next.decisions ?? []).some((d) => d.action === 'page') ? 'page' : 'a few acts',
    madeTitle: made?.title ?? results[results.length - 1] ?? 'nothing finished',
    subject: made && isSelfPicture(made)
      ? `himself, a self portrait${made.source ? ` (from his ${made.source.shelf} shelf, in his own words: "${made.source.words}")` : ''}`
      : made?.source
        ? `${made.source.subject} (from his ${made.source.shelf} shelf, in his own words: "${made.source.words}"${made.source.imagined ? ', imagined' : ''})`
        : (art?.subject ?? (made ? (made.subject ?? 'what he saw') : '')),
    art,
    artError,
    simple: made?.source?.look === 'generic',
    self: made ? isSelfPicture(made) : false,
    hour: next.hour,
    felt: (next.feelings ?? {}) as Record<string, number>,
    obsessions: liveObsessions(next, now).map((o) => `"${o.what}" (until ${o.until.slice(0, 10)})`),
  }
  if (workOf(next).length) return await closeForPerson('look at the picture')
  const prompt = judgePrompt(soul, facts)
  // deep reflection goes to Ultra, and only when enough has happened: one block
  // in six, counted from the cycles that really ran
  const deep = (soul.runs.cycles + 1) % 6 === 0
  clearStopForLine()
  const verdictCall = await askNvidia(prompt.system, prompt.user, deep ? 'big' : 'decision')
  if (lineStopped() || verdictCall.error === 'dropped for a line') {
    // nothing of this verdict is written: the next block judges again
    console.log('the verdict was dropped: a line of the person arrived. The judgement is made next time.')
    return await closeForPerson('verdict')
  }
  soul.runs.tokensIn += verdictCall.tokens?.in ?? 0
  soul.runs.tokensOut += verdictCall.tokens?.out ?? 0
  const judgement = parseJudgement(verdictCall.text)

  if (judgement) {
    // While the eyes are down no drawing rule is changed from this cycle.
    if (eyesDown) judgement.ruleEdit = null
    applyJudgement(next, soul, judgement, now, art, facts)
    syncStateInterests(next, soul, now)
    console.log(`judged: ${judgement.verdict} (${deep ? 'ultra' : (verdictCall.model ?? 'a model')}). ${judgement.look}`)
    if (judgement.unhappy) console.log(`unhappy: ${judgement.unhappy}`)
    console.log(`next attempt: ${judgement.next}`)
    soul.runs.lastError = null
  } else {
    // no verdict is a failure of this run, and it is counted, not filled in
    soul.runs.failures += 1
    soul.runs.lastError = verdictCall.error ?? 'no verdict'
    console.log('::warning::no verdict came back. The block stands, the judgement does not.')
  }

  // ---- his journal, in prose, once per block -----------------------------
  if (workOf(next).length) return await closeForPerson('verdict')
  if (out.decisions >= 2) {
    clearStopForLine()
    const prose = await journalWords(next, soul, results)
    if (lineStopped()) return await closeForPerson('journal')
    if (prose === null) console.log('journal: the model gave nothing for this block. No third model is asked.')
    type Entry = { at: string; day: number; block: string; text: string; source?: 'glm' | 'own' }
    const write = (text: string, source: 'glm' | 'own'): void => {
      const at = new Date().toISOString()
      const safeText = plainJournalText(text)
      if (!safeText || !journalSentenceGood(safeText) || journalHasPlanWord(safeText) || journalClaimsMissedRead(next, safeText) || !journalEntryAllowed({ day: next.day, journal: next.journal, plan: next.plan, wonders: next.wonders }, safeText, at)) return
      const block = plainJournalText(plainJournalBlock(currentPlanPartWhat(next.plan) || plan?.goal || 'a day'))
      const entry: Entry = { at, day: next.day, block, text: safeText, source }
      next.journal = retainJournal([...(next.journal ?? []), entry], next)
    }
    const lastProse = [...(next.journal ?? [])]
      .reverse()
      .find((j) => (j.text ?? '').split(/\s+/).filter(Boolean).length >= 20)
    const own = [...(next.decisions ?? [])].reverse().find((d) => d.think || d.say)
    const entry = entryFor({
      prose,
      own: own && !isActLabel(own.think || own.say) ? own.think || own.say : null,
      lastProse: lastProse?.text ?? null,
      say: isActLabel(next.thought ?? '') ? '' : next.thought ?? '',
      summary: daySummarySentence(next),
      wonders: next.wonders,
    })
    if (entry && !isActLabel(entry.text) && journalEntryAllowed({ day: next.day, journal: next.journal, plan: next.plan, wonders: next.wonders }, entry.text, new Date().toISOString())) {
      write(entry.text, entry.source)
      console.log(`journal (${entry.source}): ${entry.text.slice(0, 140)}${entry.note ? ` [${entry.note}]` : ''}`)
    } else console.log('journal: no new line for this window, so nothing is written.')
  }

  // ---- his inner life: insights, dreams, aspiration, dated answer --------
  clearStopForLine()
  const refreshed = await refreshInnerLife(next, soul, now)
  if (refreshed.notes.length) console.log(`inner life: ${refreshed.notes.join(' | ')}`)
  if (lineStopped()) return await closeForPerson('inner life')
  mirrorInnerLife(next, soul)
  if (repairAnswers(next)) {
    console.log('answers: removed a reading claim after the inner life step')
  }

  // At his night, once for the day: one short reflection on the real day. It is
  // saved in state.dayReflection and fed into the next morning's plan prompt.
  if (!workOf(next).length && !lineStopped()) {
    clearStopForLine()
    const night = await reflectOnDay({ state: next, soul, now })
    if (night.made) console.log(`night reflection (${night.source}): ${night.text}`)
  }

  // a dire need: one email a day at most, and only when he marks it dire
  const dire = (next.requests ?? []).filter(
    (r) => r.dire && (r.answer ?? 'open') === 'open' && Date.parse(r.at) >= Date.parse(plan?.startedAt ?? now.toISOString()),
  )
  if (dire.length) {
    const lastMail = next.lastDireMail ? Date.parse(next.lastDireMail) : 0
    if (now.getTime() - lastMail > 20 * 3_600_000 && mailReady()) {
      const ask = dire[dire.length - 1]
      const sent = await sendMail('Rivet needs something', `${ask.text}\n\nDay ${next.day}, ${Math.floor(next.hour)}:00. He asked for this himself on his own page.`)
      if (sent.ok) {
        next.lastDireMail = now.toISOString()
        ask.note = 'he emailed you about this'
        console.log(`dire need emailed: ${ask.text}`)
      }
    } else {
      console.log('a dire request came, but one email went out in the last day. Not sending another.')
    }
  }

  // the page shows three things, so no copy of his soul goes into his state: the
  // soul is his own file and the page reads the state for what he is doing
  next.worker = null
  next.lastTick = new Date().toISOString()
  write(next)
  saveSoul(soul)

  // ---- the numbers --------------------------------------------------------
  console.log(`block: "${plan?.goal}" (${plan?.outcome}), ${out.decisions} decisions, ${out.covered} of ${BLOCK_SECS} seconds`)
  for (const act of plan?.acts ?? []) console.log(`  ${String(act.secs).padStart(3)}s  ${act.at}  "${act.do}"`)
  console.log(`stopped because: ${out.why}`)
  console.log(`model last answered: ${soul.runs.lastModel ?? 'none'} (${soul.runs.tokensIn + soul.runs.tokensOut} tokens so far)`)
  console.log(`think: ${next.thought}`)
  console.log(`made so far: ${((next as StateWithMade).made ?? []).length}`)
  console.log(`runs: ${soul.runs.cycles} decisions all told, ${soul.runs.failures} failures`)
  console.log(`soul written: ${SOUL_PATH}`)

  runLine(
    `block ${plan?.goal}: ${out.decisions} decisions, ${out.covered}s, verdict ${judgement?.verdict ?? 'none'}, ` +
      `${soul.runs.tokensIn + soul.runs.tokensOut} tokens, ${soul.runs.failures} failures`,
  )
  return 'ran'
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
  // One call does the whole job: it reads what kind of line this is, what to
  // really do about it, and the one line he says back. The reading is kept with
  // the letter, so the worker acts on it and does not read the line again.
  const intent = call.text ? parseIntent(call.text) : null
  let answer = call.text ? cleanReply(intent?.reply || (intent ? lineReply(message) : call.text)) : null
  if (answer) {
    const truth = traceTruth(state)
    const claim = untracedClaim(answer, truth)
    const onlyMovesAndRest = truth.hasCutoff && !truth.real.length && intent?.kind !== 'command'
    if (claim || onlyMovesAndRest) {
      const plain = lineReply(message, state)
      answer = cleanReply(plain || traceSummaryLine(state))
    }
  }
  const next = applyReply(state, message, answer, now, intent ? JSON.stringify(intent) : null)
  write(next)

  const outFile = arg('out', process.env.REPLY_OUT ?? '')
  if (outFile) {
    mkdirSync(dirname(resolve(outFile)), { recursive: true })
    writeFileSync(resolve(outFile), `${answer ?? ''}\n`, 'utf8')
  }

  console.log(answer ? `answered: ${answer}` : `no answer (${call.error ?? 'quiet'}). He rested.`)
}

/**
 * The short loop: one process, many blocks, no waiting.
 *
 * A block closes and the next one opens at once, so a message from Corbin is
 * acted on in seconds instead of at the next dispatch ten minutes away. Before
every block it asks whether the person is waiting, and says so. The run stops
 * only when its wall-clock budget is spent; `tick.yml` then dispatches the next
 * run, so there is always a worker.
 */
/**
 * His own question reaches Corbin at once, not at the end of a long run.
 *
 * His file is the only way the page learns a thing, so the moment he asks, the
 * file is committed and pushed. A failure here costs nothing: the run's own
 * commit at the end pushes the same file.
 */
const fail = (e: unknown): string => {
  const stderr = (e as { stderr?: Buffer }).stderr
  return String(stderr ? stderr.toString() : e).replace(/\s+/g, ' ').slice(0, 160)
}

/**
 * One push of his file, with a deadline on every git call.
 *
 * The push used to be a synchronous git call. When git waited — a credential
 * prompt, a lock, a slow network — the whole thread stopped, and the watchdog
 * (a timer) could never save him and end the run. Now every call runs off the
 * thread, is killed at its deadline, and the run carries on and still saves.
 */
async function publishNow(why: string): Promise<void> {
  return saveQueue.run(() => publishOnce(why))
}

/** One save at a time: check, commit, pull with retry, push, then maybe the api. */
const stagePaths = [relative(process.cwd(), statePath), relative(process.cwd(), SOUL_PATH), relative(process.cwd(), madePath)].filter(
  (p) => p && !p.startsWith('..'),
)

async function publishOnce(why: string): Promise<void> {
  const sent = await publishStateGit({ run: runCommand, statePath, message: why, paths: stagePaths })
  if (sent.ok) {
    console.log(`pushed at once: ${why}`)
    return
  }
  if (!sent.stateOk) {
    console.log(`::error::the state file was not saved: ${sent.why}`)
    runLine(`publish: refused the state (${sent.why.slice(0, 160)})`)
    return
  }
  runLine(`publish: git said ${sent.why}. Trying the api.`)
  console.log(`::warning::could not push at once (${why}): ${sent.why}`)
  // the api may only replace the exact remote state this commit was built on
  const baseSha = await gitFileSha(process.cwd(), 'HEAD~1:state/creature.json')
  await publishRest(why, baseSha)
}

/**
 * The same file, written over the contents api instead of git.
 *
 * A push can fail for ten reasons in a checkout that other steps also touch.
 * This path has the token the run already holds and nothing else, so an act of
 * his lands on the page even when git is busy. It refuses a broken file, and
 * it refuses to replace a remote state that changed since this commit was made.
 */
async function publishRest(why: string, baseSha: string): Promise<void> {
  const token = process.env.GITHUB_TOKEN?.trim()
  if (!token) return
  if (!baseSha) {
    runLine('publish: the api was skipped because the remote base is unknown')
    return
  }
  const problem = stateFileProblem(statePath)
  if (problem) {
    runLine(`publish: the api refused the state (${problem.slice(0, 160)})`)
    return
  }
  const repo = process.env.GITHUB_REPOSITORY ?? 'thatscorb98-create/rivet'
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  }
  try {
    // Put every referenced made page in the repo before the state that links it.
    const made = (read() as StateWithMade).made ?? []
    for (const m of made) {
      if (!m || m.kind !== 'page' || typeof m.href !== 'string' || !/^made\/[a-z0-9-]+\/index\.html$/.test(m.href)) continue
      const local = resolve(madePath, m.href.replace(/^made\//, ''))
      if (!existsSync(local)) continue
      const pageUrl = `https://api.github.com/repos/${repo}/contents/public/${m.href}`
      const pageHead = await fetch(pageUrl, { headers, signal: AbortSignal.timeout(10_000) })
      if (pageHead.ok) continue
      const pagePut = await fetch(pageUrl, {
        method: 'PUT',
        headers,
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({
          message: `page: ${m.title ?? 'a page'}`.slice(0, 60),
          content: readFileSync(local).toString('base64'),
          branch: 'main',
        }),
      })
      if (!pagePut.ok) runLine(`publish: the api could not save ${m.href} (${pagePut.status})`)
    }
    const body = readFileSync(statePath)
    const url = `https://api.github.com/repos/${repo}/contents/state/creature.json`
    const head = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) })
    if (!head.ok) {
      runLine(`publish: the api could not read the remote state (${head.status})`)
      return
    }
    const remote = (await head.json()) as { sha?: string }
    const sha = remote.sha
    if (!sha) {
      runLine('publish: the api could not read the remote state sha')
      return
    }
    if (sha !== baseSha) {
      runLine(`publish: the api skipped an overwrite (remote ${sha.slice(0, 8)} is not base ${baseSha.slice(0, 8)})`)
      return
    }
    const put = await fetch(url, {
      method: 'PUT',
      headers,
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        message: why.slice(0, 60),
        content: body.toString('base64'),
        sha,
        branch: 'main',
      }),
    })
    if (put.ok) {
      console.log(`pushed over the api: ${why}`)
      // Keep Cog's own file in step with the neighbour record the page reads.
      const neighbourLocal = resolve(dirname(statePath), 'neighbour.json')
      if (existsSync(neighbourLocal)) {
        const neighbourUrl = `https://api.github.com/repos/${repo}/contents/state/neighbour.json`
        const neighbourHead = await fetch(neighbourUrl, { headers, signal: AbortSignal.timeout(10_000) })
        const neighbourRemote = neighbourHead.ok ? ((await neighbourHead.json()) as { sha?: string }) : {}
        const neighbourPut = await fetch(neighbourUrl, {
          method: 'PUT',
          headers,
          signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({
            message: 'Cog shelves and place'.slice(0, 60),
            content: readFileSync(neighbourLocal).toString('base64'),
            ...(neighbourRemote.sha ? { sha: neighbourRemote.sha } : {}),
            branch: 'main',
          }),
        })
        if (!neighbourPut.ok) runLine(`publish: the api could not save neighbour.json (${neighbourPut.status})`)
      }
    } else runLine(`publish: the api said ${put.status}`)
  } catch (e) {
    runLine(`publish: the api failed (${fail(e)})`)
  }
}

/**
 * A line from the person reaches his file within five seconds, whatever he is in
 * the middle of.
 *
 * The block also reads the chat before every act, but an act can be a minute
 * long. This is the part that makes the chat line appear in seconds: it reads
 * the small table the page writes to, puts the words into his own file, and
 * pushes that file at once. The act that answers them is the very next one.
 */
function listenForPerson(): void {
  setInterval(() => {
    if (!live || listening) return
    listening = true
    void (async () => {
      try {
        const rows = await readSignalsTimed(live!.signalsSeenId ?? 0)
        if (!rows.length) return
        const said = applySignals(live!, rows)
        if (!said.length) return
        for (const line of said) console.log(`chat in seconds: ${line}`)
        personLine += 1
        // a model call in flight is abandoned now, not finished first
        stopForLine()
        // the person's line is saved at once; then Rivet reads it and answers in
        // the chat, off this listener, so the reply lands in seconds
        write(live!)
        void writeLive(live!)
        kickChat(live!)
      } catch (e) {
        runLine(`chat listener: ${fail(e)}`)
      } finally {
        listening = false
      }
    })()
  }, 5_000)
}

async function runMany(): Promise<void> {
  // One measurement of the line path, before and after the fast answer, when a
  // request file is present. It is removed at once, so it runs once and never
  // again, and the numbers land in `state/timing.json`.
  try {
    if (existsSync('state/timing-request.json')) {
      const before = read()
      const result = await runTiming(before, loadSoul().soul, 'state/timing.json')
      rmSync('state/timing-request.json', { force: true })
      console.log(
        `timing done: ${result.lines} lines, before median ${result.before.median} ms, after median ${result.after.median} ms`,
      )
      runLine(`timing: before median ${result.before.median} ms, after median ${result.after.median} ms`)
      // the numbers must reach the page even when another worker holds him and
      // this run never opens a block: the file is pushed here, once
      await publishNow('timing: twenty lines, before and after')
    }
  } catch (e) {
    runLine(`timing failed: ${String(e).slice(0, 200)}`)
  }
  // If no run reached him for twenty minutes or more, he says so in his own
  // words before he does anything else, and the block starts at once. Corbin saw
  // the queue hold every tick: the page must say why the day has a hole in it.
  try {
    const gapState = read()
    const said = noteGap(gapState, new Date())
    if (said) {
      write(gapState)
      runLine(`gap: no run reached him for ${(gapState as unknown as { lastGapMins?: number }).lastGapMins ?? '?'} minutes`)
      console.log(`gap: ${said}`)
      await publishNow(`gap: ${said.slice(0, 50)}`)
    }
  } catch (e) {
    runLine(`gap: could not be written: ${String(e).slice(0, 120)}`)
  }

  // The world record is brought up to date at the start of a run too, not only
  // after an act: the rows grow and the pot's soil dries while he is not looking,
  // and the page must read the true picture. The next save pushes it with his file.
  try {
    const w = read()
    syncWorld(w, new Date())
    write(w)
  } catch (e) {
    runLine(`world: could not be written: ${String(e).slice(0, 120)}`)
  }

  listenForPerson()
  const began = Date.now()
  // A hung call must never hold the run, and a run held past its budget never
  // hands the chain on. This timer saves the state and ends the run cleanly, so
  // the next run starts and he is not left standing.
  const watchdog = setTimeout(
    () => {
      // say it, save it, end it: a run that is held too long never leaves the
      // chain without a worker and never loses a block he already made
      runLine('run: the budget was spent and a hung step was stopped')
      console.log('::warning::the run passed its budget by four minutes. It is saving and ending now.')
      void endRun(blocksDone, 'the watchdog saved him and stopped a hung step')
    },
    RUN_BUDGET_MS + 240_000,
  )
  let blocks = 0
  /** the block count the watchdog reads, kept here so it saves what is done */
  let blocksDone = 0
  let lastAsk = ''
  while (blocks < MAX_BLOCKS_PER_RUN) {
    const left = RUN_BUDGET_MS - (Date.now() - began)
    if (left < START_MARGIN_MS) break
    // is Corbin waiting on him? One small read, and it is why the block starts
    const state = read()
    lastAsk = lastAsk || (state.ask?.text ?? '')
    const waiting = await waitingMessage(state.signalsSeenId)
    if (waiting) console.log('the person is waiting: the next block starts now')
    console.log(`block ${blocks + 1} starts at ${new Date().toISOString().slice(11, 19)}`)
    const out = await oneBlock(blocks + 1)
    // Another worker holds him. That worker will hand the chain on, but a run
    // that gives up here leaves nobody at all when the other one dies mid-block:
    // this run waits for the claim instead, and takes over the moment it is free.
    if (out === 'skipped') {
      const until = Math.min(RUN_BUDGET_MS - START_MARGIN_MS, Date.now() - began + 240_000)
      console.log('another worker has him. This run waits for the claim and takes over if it frees.')
      while (Date.now() - began < until) {
        // a short wait: the worker that holds him may be about to close, and a
        // long sleep would hold the person's line for the rest of it
        await new Promise((r) => setTimeout(r, 5_000))
        // the other worker's blocks are on the remote, not on this runner's
        // disk: take them before the claim, or this run overwrites the trace
        // and his cool-down forgets the acts of the last five minutes
        const pulled = await runCommand('git', ['pull', '--rebase', '--autostash'], 20_000)
        if (!pulled.ok) await runCommand('git', ['rebase', '--abort'], 20_000)
        const again = await oneBlock(blocks + 1)
        if (again !== 'skipped') {
          blocks += 1
          console.log(`block ${blocks} closed (${again}). This run has him now.`)
          break
        }
      }
      if (!blocks) break
      continue
    }
    blocks += 1
    blocksDone = blocks
    // the block is saved on disk the moment it closes, not at the end of the run
    try {
      write(read())
    } catch (e) {
      runLine(`save: the block could not be written (${String(e).slice(0, 120)})`)
    }
    // a question of his is published the second the block closes
    const asked = read().ask?.text ?? ''
    if (asked && asked !== lastAsk) {
      lastAsk = asked
      void publishNow(`ask: ${asked}`)
    }
    console.log(`block ${blocks} closed (${out}). The next block starts at once.`)
  }
  clearTimeout(watchdog)
  const secs = Math.round((Date.now() - began) / 1000)
  runLine(`run: ${blocks} blocks in ${secs} s, budget ${Math.round(RUN_BUDGET_MS / 1000)} s`)
  await endRun(blocks, `run end: ${blocks} blocks in ${secs} s`)
}

/**
 * Ask GitHub Pages to rebuild after a made page or painting changed.
 *
 * A tick commits with GITHUB_TOKEN, and pushes made with that token do not
 * start other workflows (the page deploy's push trigger never fired for a tick
 * commit). The page workflow has workflow_dispatch, which is the one event the
 * token may start, so the tick asks for the rebuild itself.
 */
async function dispatchPageDeploy(): Promise<void> {
  const token = process.env.GITHUB_TOKEN
  if (!token) return
  const repo = process.env.GITHUB_REPOSITORY || 'thatscorb98-create/rivet'
  const call = await withTimeout(
    fetch(`https://api.github.com/repos/${repo}/actions/workflows/page.yml/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ref: 'main' }),
    }),
    15_000,
    'the page deploy dispatch',
  )
  if (!call.ok) {
    console.log(`page deploy dispatch: ${call.why}`)
    return
  }
  if (!call.value.ok) console.log(`page deploy dispatch: HTTP ${call.value.status}`)
  void call.value.body?.cancel()
}

/**
 * The end of every run, by budget, by error or by watchdog.
 *
 * Three things happen, always, in this order: his file is written, `RUN_INFO`
 * is written, and the process ends on purpose. A run that ends this way always
 * leaves the block he made on disk and always hands the chain on.
 */
async function endRun(blocks: number, why: string): Promise<never> {
  try {
    write(read())
  } catch (e) {
    console.log(`save at the end: ${String((e as Error)?.message ?? e).slice(0, 140)}`)
  }
  // How many blocks this run really made, so the workflow knows whether it is
  // the worker that must hand on the chain. It is written before any await, so
  // a killed run still leaves the number.
  finishRun(process.env.RUN_INFO, blocks)
  console.log(`run: ${why}. Saved and ending now.`)
  // the last push has a deadline of its own, so a slow network never holds the
  // exit: the file is already on disk, and the next run pushes it too
  const lastPushMs = Number(process.env.LAST_PUSH_MS ?? 25_000)
  const pushed = await withTimeout(publishNow(`run: ${why}`.slice(0, 60)), lastPushMs, 'the last push')
  if (!pushed.ok) console.log(`run: ${pushed.why}. The file is on disk and the next run pushes it.`)
  // The page workflow is not triggered by a GITHUB_TOKEN push, so ask for the
  // rebuild here after the made page or painting has reached main.
  if (pushed.ok && madeStamp() !== madeAtStart) await dispatchPageDeploy()
  // end on purpose: no open handle may keep node alive after the loop
  process.exit(0)
}

try {
  if (mode === 'reply') {
    await reply()
    await endRun(0, 'the answer was written')
  } else {
    await runMany()
  }
} catch (e) {
  const said = String((e as Error)?.stack ?? e).replace(/\s+/g, ' ').slice(0, 400)
  console.log(`::error::the run stopped: ${said}`)
  try {
    runLine(`run: the run stopped (${String((e as Error)?.message ?? e).slice(0, 160)})`)
  } catch {
    // the log is a help, not the work
  }
  await endRun(0, 'the run stopped and was saved')
}

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import type { Critique } from './art'
import { critique, plainJudgeReason, toPng } from './art'
import { addMade, perform } from './act'
import {
  PAINT_EYES_COOLDOWN_MS,
  PAINT_QUEUE_BASE_MS,
  PAINT_QUEUE_MAX,
  PAINT_QUEUE_MAX_GAP_MS,
  paintEyesPaused,
  paintFailuresToday,
  subjectPhrase,
} from '../../shared/painting'
import { isMapSceneSubject } from '../../shared/subjects'
import { isSelfPicture, type Made, type PaintQueueItem, type PaintTry, type PendingPainting } from '../../shared/zoo'
import { syncWorld } from '../../shared/world'
import { appendTrace } from './trace'

/**
 * The easel judge loop.
 *
 * A drawing made in the live loop waits in `state.paintPending`, not in `made`.
 * Here the vision judge looks at it. A weak or missing subject is recorded as a
 * failed try and Rivet redraws in the same sitting, up to 2 retries, using the
 * judge's note as the guide. Only a picture that reads as the thing is added to
 * `made`; the judge's text is kept exactly as the honest note wrote it.
 */

export type JudgeFn = (
  png: Buffer,
  title: string,
  subject: string,
  rules: string[],
) => Promise<{
  note: Critique | null
  error: string | null
  tokens?: { in: number; out: number }
  model?: string | null
  status?: number | null
  ms?: number
}>

export type SettleResult = {
  passed: boolean
  painting: Made | null
  attempts: number
  note: Critique | null
  error: string | null
  tries: PaintTry[]
  tokens: { in: number; out: number }
  /** true when the eyes did not answer: no try was judged and the picture stays on the easel */
  unjudged: boolean
  /** one clear outcome per try: judged with a verdict, or unjudged with a plain reason */
  outcome: 'judged' | 'unjudged'
  /** plain reason when unjudged, null when judged */
  reason: string | null
  /** the end of the wait for the eyes, when the judge service failed */
  waitUntil: string | null
  /** the vision model and HTTP status of the last judge call, when known */
  model?: string | null
  status?: number | null
}

/** A real short pause between judge tries, so retries never share one second. */
export const PAINT_RETRY_PAUSE_MS = 3000

/**
 * A picture passes when the honest judge says it reads as the thing at once
 * (`reads: yes`) and did not fail it outright. Plain crayon drawing can get a
 * mixed verdict for style details and still be recognizable; a partly or
 * missing subject is never a pass.
 */
export const critiquePasses = (note: Critique | null): boolean =>
  Boolean(note && note.reads === 'yes' && note.verdict !== 'failed')

/** The subject as the judge hears it, from the drawing record, never from the title. */
export function subjectForJudge(made: Made): string {
  const src = made.source
  if (isSelfPicture(made))
    return `himself, a self portrait${src ? ` (from his ${src.shelf} shelf, in his own words: "${src.words}")` : ''}`
  if (src)
    return `${src.subject} (from his ${src.shelf} shelf, in his own words: "${src.words}"${src.imagined ? ', imagined' : ''})`
  return made.subject ?? 'the yard'
}

const savePng = (madeDir: string, id: string, drawing: NonNullable<Made['drawing']>): void => {
  const pngPath = resolve(madeDir, 'png', `${id}.png`)
  mkdirSync(dirname(pngPath), { recursive: true })
  writeFileSync(pngPath, toPng(drawing))
}

const markDecision = (state: CreatureState, from: string, to: string): void => {
  const list = state.decisions ?? []
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].result.includes(from)) {
      list[i].result = to.slice(0, 160)
      break
    }
  }
}

/** Settle one staged drawing on the easel, with the judge and up to 2 retries. */
export async function settlePendingPainting(args: {
  state: CreatureState
  soul: Soul
  now?: Date
  madeDir: string
  judge?: JudgeFn
  maxRetries?: number
  log?: (line: string) => void
  /** test hook: wait between tries; the default is a real short pause */
  pause?: (ms: number) => Promise<void>
  /** older caller: replace the last "You drew" decision result in the log */
  markDecision?: boolean
}): Promise<SettleResult> {
  const { state, soul, madeDir } = args
  const now = args.now ?? new Date()
  let currentNow = now
  const pause = args.pause ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)))
  const judge = args.judge ?? critique
  const maxTries = 1 + Math.max(0, Math.floor(args.maxRetries ?? 2))
  const log = args.log ?? (() => {})
  const tokens = { in: 0, out: 0 }
  const tries: PaintTry[] = []
  let lastNote: Critique | null = null
  let lastError: string | null = null
  let lastModel: string | null = null
  let lastStatus: number | null = null
  let pending: PendingPainting | null = state.paintPending ?? null
  if (!pending?.drawing) {
    return {
      passed: false,
      painting: null,
      attempts: 0,
      note: null,
      error: 'no drawing on the easel',
      tries,
      tokens,
      unjudged: false,
      outcome: 'unjudged',
      reason: 'no drawing on the easel',
      waitUntil: null,
    }
  }
  // An old pending picture may still carry a cut fragment as its subject. Repair
  // it to a whole phrase before judging or redrawing so the fragment cannot live on.
  const rawSubject = pending.source?.subject ?? pending.subject ?? pending.title ?? ''
  const fixedSubject = subjectPhrase(rawSubject, pending.source?.words ?? '', 5)
  if (fixedSubject && fixedSubject !== pending.subject) {
    const oldTitle = pending.title
    const newTitle = oldTitle === rawSubject ? fixedSubject : oldTitle
    pending = {
      ...pending,
      subject: fixedSubject,
      title: newTitle,
      ...(pending.source ? { source: { ...pending.source, subject: fixedSubject } } : {}),
      ...(pending.drawing && pending.drawing.title === oldTitle
        ? { drawing: { ...pending.drawing, title: newTitle } }
        : {}),
    }
    state.paintPending = pending
  }
  // The eyes are down: the same picture stays on the easel and is looked at
  // when the wait ends. Nothing is logged here, so a tick does not repeat it.
  if (paintEyesPaused(state, now)) {
    return {
      passed: false,
      painting: null,
      attempts: 0,
      note: null,
      error: 'waiting for the eyes',
      tries,
      tokens,
      unjudged: true,
      outcome: 'unjudged',
      reason: 'waiting for the eyes',
      waitUntil: state.paintWaitUntil ?? null,
    }
  }
  // The one try after the pause already failed: it is marked unjudged and closed
  // for good, so the judge is never asked again for this waiting picture.
  if (pending.judgeClosed) {
    const why = pending.judgeReason || 'unjudged'
    return {
      passed: false,
      painting: null,
      attempts: 0,
      note: null,
      error: why,
      tries,
      tokens,
      unjudged: true,
      outcome: 'unjudged',
      reason: why,
      waitUntil: state.paintWaitUntil ?? null,
    }
  }
  const failedSubject = pending.subject ?? pending.source?.subject ?? pending.title

  for (let attempt = Math.max(1, Math.floor(pending.try || 1)); attempt <= maxTries; attempt++) {
    const drawing = pending.drawing
    if (!drawing) break
    let note: Critique | null = null
    let error: string | null = null
    let shapes = 0
    try {
      shapes = drawing.shapes.length
      const png = toPng(drawing)
      const seen = await judge(png, pending.title, subjectForJudge(pending), soul.art.rules.map((r) => r.text))
      note = seen.note
      error = seen.error ? plainJudgeReason(seen.error) : null
      lastModel = seen.model ?? null
      lastStatus = seen.status ?? null
      if (seen.tokens) {
        tokens.in += seen.tokens.in
        tokens.out += seen.tokens.out
      }
    } catch (err) {
      error = plainJudgeReason(err)
    }
    // No usable note is a failure of the judge service (http error, timeout,
    // network error or bad JSON), not a verdict on the picture. Leave the
    // drawing pending, add no failed try, no rule and no subject block, and
    // wait 35 minutes before asking the eyes again or starting another picture.
    if (!note || (!note.works.trim() && !note.weak.trim() && !note.next.trim())) {
      const why = plainJudgeReason(error ?? 'empty reply')
      const subjectNow = pending.subject ?? pending.source?.subject ?? pending.title
      const untilIso = new Date(currentNow.getTime() + PAINT_EYES_COOLDOWN_MS).toISOString()
      const priorAttempts = Math.max(0, Math.floor(Number(pending.judgeAttempts ?? 0)))
      const attemptsNow = priorAttempts + 1
      const closed = priorAttempts >= 1
      lastNote = null
      lastError = why
      pending = {
        ...pending,
        judgeOutcome: 'unjudged',
        judgeReason: why,
        judgeAttempts: attemptsNow,
        judgeAt: currentNow.toISOString(),
        judgeClosed: closed,
      }
      state.paintPending = pending
      state.paintWaitUntil = untilIso
      state.activity = 'standing at the easel, waiting for the eyes'
      state.activityAt = currentNow.toISOString()
      const message = `You drew ${subjectNow} at the easel. It waits for the eyes to see it (${why}). It is not judged yet.`
      state.lastResult = message
      state.last = {
        success: true,
        action: 'paint',
        message,
        changes: { place: 'studio', station: 'the easel', pending: true, waiting: true, unjudged: true, attempts: 0 },
        observations: [`The eyes did not answer (${why}). The picture stays on the easel.`],
        timestamp: pending.at,
        secs: 60,
      }
      if (args.markDecision !== false) markDecision(state, 'You drew ', message)
      syncWorld(state, currentNow, message)
      log(`easel: waiting for the eyes (${why}); ${subjectNow} stays on the easel, no new paint try until ${untilIso}`)
      return {
        passed: false,
        painting: null,
        attempts: 0,
        note: null,
        error: why,
        tries,
        tokens,
        unjudged: true,
        outcome: 'unjudged',
        reason: why,
        waitUntil: untilIso,
        model: lastModel,
        status: lastStatus,
      }
    }
    lastNote = note
    lastError = error
    const passed = critiquePasses(note)
    pending = {
      ...pending,
      judgeOutcome: 'judged',
      judgeReason: undefined,
      judgeAttempts: Math.max(0, Math.floor(Number(pending.judgeAttempts ?? 0))) + 1,
      judgeAt: currentNow.toISOString(),
      judgeClosed: false,
    }
    state.paintPending = pending
    const tryRecord: PaintTry = {
      at: pending.at,
      try: attempt,
      id: pending.id,
      title: pending.title,
      subject: pending.subject ?? pending.source?.subject ?? '',
      look: pending.subjectKey ?? pending.source?.look ?? '',
      guide: pending.guide ?? '',
      shapes,
      works: note.works,
      weak: note.weak,
      next: note.next,
      reads: note.reads,
      verdict: note.verdict,
      fixes: note.fixes ?? [],
      passed,
      outcome: 'judged',
      ...(error ? { error } : {}),
    }
    tries.push(tryRecord)
    state.paintTries = [...(state.paintTries ?? []), tryRecord].slice(-60)
    log(
      `easel try ${attempt} of ${maxTries} for ${tryRecord.subject || tryRecord.title}: reads ${note.reads}, ${note.verdict}${
        passed ? ' - passed' : ''
      }`,
    )

    if (passed && note) {
      savePng(madeDir, pending.id, drawing)
      const {
        try: _try,
        guide: _guide,
        station: _station,
        judgeOutcome: _judgeOutcome,
        judgeReason: _judgeReason,
        judgeAttempts: _judgeAttempts,
        judgeAt: _judgeAt,
        judgeClosed: _judgeClosed,
        ...work
      } = pending
      const accepted: Made = {
        ...work,
        note: {
          works: note.works,
          weak: note.weak,
          next: note.next,
          verdict: note.verdict,
          reads: note.reads,
          fixes: note.fixes,
          ...(isSelfPicture(pending) ? { self: true } : {}),
        },
      }
      addMade(state, accepted)
      state.picture = accepted.id
      state.paintPending = null
      state.paintWaitUntil = null
      const message = `You painted ${accepted.title} in the art studio. The judge read it as ${accepted.subject ?? accepted.title} and passed it.`
      state.activity = `painting ${accepted.subject ?? accepted.title} in the art studio`
      state.activityAt = (accepted.at ?? currentNow.toISOString())
      state.finished = [
        ...(state.finished ?? []),
        { at: accepted.at, text: `You painted ${accepted.title} in the art studio. The judge said it reads.`.slice(0, 120) },
      ].slice(-24)
      state.lastResult = message
      state.last = {
        success: true,
        action: 'paint',
        message,
        changes: {
          painting: accepted.title,
          place: 'studio',
          station: 'the easel',
          accepted: true,
          reads: 'yes',
          subject: accepted.subject ?? accepted.title,
          attempts: attempt,
        },
        observations: [`The judge saw the drawing: ${note.works}`, `The judge named this weak point: ${note.weak}`],
        timestamp: accepted.at,
        secs: 60,
      }
      if (args.markDecision !== false) markDecision(state, 'You drew ', message)
      syncWorld(state, currentNow, message)
      return {
        passed: true,
        painting: accepted,
        attempts: attempt,
        note,
        error: null,
        tries,
        tokens,
        unjudged: false,
        outcome: 'judged',
        reason: null,
        waitUntil: null,
        model: lastModel,
        status: lastStatus,
      }
    }

    // a real verdict that did not pass: the try above counts, and the retries
    // follow the judge's own note exactly as before.
    // a generic or map-scene subject that failed twice today is not tried a
    // third time: stop it for the rest of the day and let the next pick move on.
    // A 'mixed' verdict is a recognizable crayon drawing with one small weak
    // point, so two mixed tries still get the third try.
    const failedSubjectNow = tryRecord.subject || pending.title
    const failedLookNow = tryRecord.look
    const weakKey = (s: string | undefined): string =>
      String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    const prevTry = tries.length >= 2 ? tries[tries.length - 2] : null
    const bothMixed = Boolean(prevTry && prevTry.verdict === 'mixed' && tryRecord.verdict === 'mixed')
    if (
      paintFailuresToday(state, failedSubjectNow, failedLookNow, currentNow) >= 2 &&
      !bothMixed &&
      (failedLookNow === 'generic' || isMapSceneSubject(failedSubjectNow))
    ) {
      log(`easel: ${failedSubjectNow} failed twice today with look ${failedLookNow}; stop trying it today`)
      break
    }
    // two tries with the same weak point mean one more identical try will not help,
    // unless both were mixed for that small weak point: let the third pass if it reads
    if (
      prevTry &&
      !prevTry.passed &&
      !bothMixed &&
      weakKey(tryRecord.weak) &&
      weakKey(prevTry.weak) === weakKey(tryRecord.weak)
    ) {
      log(`easel: ${failedSubjectNow} failed twice on the same weak point; stop trying it today`)
      break
    }
    if (attempt >= maxTries) break
    const guide =
      [note.next, ...(note.fixes ?? []), note.weak].map((s) => (s ?? '').trim()).filter(Boolean).join(' ') ||
      'draw it so a stranger can name the thing at once'
    // a real short pause between tries: never three judge tries in one second
    await pause(PAINT_RETRY_PAUSE_MS)
    currentNow = new Date(currentNow.getTime() + PAINT_RETRY_PAUSE_MS)
    // the same sitting, the same easel: redraw following the judge's note
    const redraw = perform({
      state,
      soul,
      action: 'paint',
      params: {
        subject: pending.source?.subject ?? pending.subject ?? '',
        title: pending.title,
        ...(pending.source ? { paintSource: JSON.stringify(pending.source) } : {}),
        retry: String(attempt),
        paintGuide: guide,
      },
      now: currentNow,
      madeDir,
      secs: 60,
      stagePaint: true,
    })
    if (!redraw.success || !state.paintPending) {
      lastError = `redraw failed: ${redraw.message}`
      log(`easel redraw failed: ${redraw.message}`)
      break
    }
    pending = state.paintPending
  }

  // none of the tries passed: the drawing is not added to made, and the line
  // says what really happened and why
  const noteLine = lastNote ? (lastNote.weak.trim() || lastNote.next.trim() || lastNote.works.trim()) : ''
  const reason = noteLine
    ? `the judge said: ${noteLine}`
    : `the judge gave no usable answer${lastError ? ` (${lastError})` : ''}`
  const message = `You drew ${failedSubject} at the easel ${tries.length} ${
    tries.length === 1 ? 'time' : 'times'
  }, but it did not pass the judge (${reason}). It is not added to what you made.`
  state.paintPending = null
  state.paintWaitUntil = null
  state.activity = 'standing at the easel'
  state.activityAt = currentNow.toISOString()
  state.lastResult = message
  state.last = {
    success: false,
    action: 'paint',
    message,
    changes: {
      place: 'studio',
      station: 'the easel',
      rejected: true,
      attempts: tries.length,
    },
    observations: lastNote ? [`The judge said: ${lastNote.weak}`, `Next time: ${lastNote.next}`] : [],
    timestamp: pending?.at ?? currentNow.toISOString(),
    secs: 60,
  }
  if (args.markDecision !== false) markDecision(state, 'You drew ', message)
  syncWorld(state, currentNow, message)
  log(`easel rejected ${failedSubject} after ${tries.length} tries; not added to made`)
  return {
    passed: false,
    painting: null,
    attempts: tries.length,
    note: lastNote,
    error: lastError,
    tries,
    tokens,
    unjudged: false,
    outcome: 'judged',
    reason: null,
    waitUntil: null,
    model: lastModel,
    status: lastStatus,
  }
}

/** The plain page/strip line for a drawing that waits for the judge. */
const queuedWaitLine = (title: string, reason: string): string =>
  `waiting for the judge to see ${title || 'a drawing'} (unjudged: ${reason})`

/** A queued drawing as a plain made record, without the queue bookkeeping. */
const workFromQueued = (item: PaintQueueItem): Made => {
  const {
    lastError: _lastError,
    attempts: _attempts,
    queuedAt: _queuedAt,
    gapMs: _gapMs,
    nextTryAt: _nextTryAt,
    ...work
  } = item
  return work
}

/** True for a plain service failure reason, never a real judge verdict. */
export function isServiceJudgeReason(raw: unknown): boolean {
  const text = (typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : String(raw ?? '')).trim()
  if (!text) return false
  if (/\bhttp\s*[45]\d\d\b/i.test(text) || /\b[45]\d\d\b/.test(text)) return true
  if (/\b(no key|missing key|nvidia_api_key|api key)\b/i.test(text) && /\b(no|not|missing|unset|absent)\b/i.test(text))
    return true
  if (/\b(timeout|timed out|time out|abort(?:ed)?|too slow|deadline)\b/i.test(text)) return true
  if (/\b(empty|blank|no content|no reply|nothing back)\b/i.test(text)) return true
  if (/\b(not json|bad json|malformed|incomplete|invalid|bad reply|no usable answer)\b/i.test(text)) return true
  if (/\bdropped for a line\b/i.test(text)) return true
  if (/^(?:network error|fetch failed|network|connection (?:reset|refused|failed)|econnreset|enotfound|etimedout)$/i.test(text))
    return true
  return false
}

/** A real drawing has a non-empty list of shapes. */
const isRealDrawing = (d: unknown): d is NonNullable<Made['drawing']> => {
  if (!d || typeof d !== 'object') return false
  const shapes = (d as { shapes?: unknown }).shapes
  return Array.isArray(shapes) && shapes.length > 0
}

/** Append one item to the capped paint queue, returning the dropped oldest if full. */
const pushPaintQueue = (
  state: CreatureState,
  item: PaintQueueItem,
  now: Date,
  log?: (line: string) => void,
): { queue: PaintQueueItem[]; dropped: PaintQueueItem | null } => {
  const queue = [...(state.paintQueue ?? []), item]
  let dropped: PaintQueueItem | null = null
  while (queue.length > PAINT_QUEUE_MAX) dropped = queue.shift() ?? dropped
  state.paintQueue = queue
  if (dropped) {
    const droppedName = dropped.title || dropped.subject || dropped.id
    const line = `The paint queue was full (${PAINT_QUEUE_MAX}). Dropped the oldest drawing, "${droppedName}", so newer drawings can keep waiting for the judge.`
    appendTrace(state, { at: now.toISOString(), action: 'event', place: 'studio', text: line })
    log?.(`paint queue full: dropped oldest "${droppedName}"`)
  }
  return { queue, dropped }
}

/**
 * Move a pending drawing that the judge could not see into the paint queue.
 *
 * Nothing is dropped while the judge is unreachable: the drawing keeps its id,
 * title, subject, drawing, place, source, time and plain last error. The queue
 * is capped at 10; when it is full the oldest drawing is dropped with a plain
 * line in the trace, never silently. The easel is free again, so Rivet can keep
 * painting new subjects while the queue waits.
 */
export function enqueuePendingPainting(
  state: CreatureState,
  now: Date = new Date(),
  log?: (line: string) => void,
): { queued: PaintQueueItem | null; dropped: PaintQueueItem | null } {
  const pending = state.paintPending
  if (!pending?.drawing) return { queued: null, dropped: null }
  const {
    try: _try,
    guide: _guide,
    station: _station,
    judgeOutcome: _judgeOutcome,
    judgeReason: _judgeReason,
    judgeAttempts: _judgeAttempts,
    judgeAt: _judgeAt,
    judgeClosed: _judgeClosed,
    ...work
  } = pending
  const why = plainJudgeReason(pending.judgeReason ?? 'unjudged')
  const at = pending.at ?? now.toISOString()
  const item: PaintQueueItem = {
    ...work,
    kind: 'painting',
    at,
    lastError: why,
    attempts: 0,
    queuedAt: now.toISOString(),
    gapMs: PAINT_QUEUE_BASE_MS,
    nextTryAt: new Date(now.getTime() + PAINT_QUEUE_BASE_MS).toISOString(),
  }
  const { queue, dropped } = pushPaintQueue(state, item, now, log)
  state.paintPending = null
  state.paintWaitUntil = null
  const title = item.title || item.subject || 'a drawing'
  state.activity = queuedWaitLine(title, why)
  state.activityAt = now.toISOString()
  state.lastResult = `You drew ${item.subject ?? title} at the easel. It is waiting for the judge (unjudged: ${why}). It is kept in the paint queue and is not added to what you made yet.`
  state.last = {
    success: true,
    action: 'paint',
    message: state.lastResult,
    changes: {
      place: 'studio',
      station: 'the easel',
      pending: false,
      waiting: true,
      unjudged: true,
      queued: true,
      queue: queue.length,
    },
    observations: [`The judge did not answer (${why}). The drawing waits in the paint queue and is not lost.`],
    timestamp: at,
    secs: 60,
  }
  log?.(`easel: ${title} moved to the paint queue (${why}); ${queue.length} waiting`)
  return { queued: item, dropped }
}

export type PaintRepairResult = {
  changed: boolean
  pendingMoved: boolean
  triesMoved: number
  dropped: number
}

/**
 * One-time repair at tick start: move closed unjudged service-failure drawings
 * that still exist in state into the paint queue. Never touches a real verdict.
 */
export function repairPaintRecords(
  state: CreatureState,
  now: Date = new Date(),
  log?: (line: string) => void,
): PaintRepairResult {
  let pendingMoved = false
  let triesMoved = 0
  let droppedCount = 0
  // 1. A closed unjudged pending drawing with a real drawing and service reason.
  const pending = state.paintPending
  if (
    pending &&
    isRealDrawing(pending.drawing) &&
    pending.judgeOutcome === 'unjudged' &&
    pending.judgeClosed === true &&
    isServiceJudgeReason(pending.judgeReason)
  ) {
    const moved = enqueuePendingPainting(state, now, log)
    if (moved.queued) {
      pendingMoved = true
      if (moved.dropped) droppedCount += 1
      const name = moved.queued.title || moved.queued.subject || moved.queued.id
      appendTrace(state, {
        at: now.toISOString(),
        action: 'event',
        place: 'studio',
        text: `Repair: moved the closed unjudged drawing "${name}" into the paint queue (${moved.queued.lastError}).`,
      })
      log?.(`paint repair: moved closed unjudged pending "${name}" into the paint queue (${moved.queued.lastError})`)
    }
  }
  // 2. Any old paintTries entry that still holds a real drawing, was unjudged by
  // a service reason, and never reached made. A real judged try is left alone.
  const madeIds = new Set(
    ((state as unknown as { made?: Made[] }).made ?? []).map((m) => m?.id).filter(Boolean),
  )
  const queueIds = new Set((state.paintQueue ?? []).map((q) => q.id))
  const tries = state.paintTries ?? []
  let triesChanged = false
  for (const t of tries) {
    if (!t) continue
    const drawing = t.drawing
    if (!isRealDrawing(drawing)) continue
    if (t.drawingRepaired || t.passed) continue
    if (t.outcome === 'judged') continue
    const rawReason = t.reason ?? t.error
    if (!isServiceJudgeReason(rawReason)) continue
    if (t.outcome && t.outcome !== 'unjudged') continue
    // old records without outcome are accepted only when they have the service
    // failure shape (unknown reads, failed placeholder, service error text)
    if (!t.outcome && !(t.error && t.reads === 'unknown' && t.verdict === 'failed')) continue
    if (madeIds.has(t.id) || queueIds.has(t.id)) continue
    const why = plainJudgeReason(rawReason)
    const work = t as PaintTry & Partial<Made>
    const look = t.source?.look ?? (t.look ? (t.look as PaintQueueItem['subjectKey']) : undefined)
    const item: PaintQueueItem = {
      id: t.id,
      at: t.at ?? now.toISOString(),
      kind: 'painting',
      title: t.title,
      subject: t.subject ?? work.subject ?? '',
      drawing,
      place: (typeof t.place === 'string' && t.place) || 'studio',
      ...(t.source ? { source: t.source } : {}),
      ...(t.subjectKey ? { subjectKey: t.subjectKey } : look ? { subjectKey: look } : {}),
      ...(t.self ? { self: true } : {}),
      ...(typeof t.day === 'number' ? { day: t.day } : {}),
      ...(work.followed ? { followed: work.followed } : {}),
      lastError: why,
      attempts: 0,
      queuedAt: now.toISOString(),
      gapMs: PAINT_QUEUE_BASE_MS,
      nextTryAt: new Date(now.getTime() + PAINT_QUEUE_BASE_MS).toISOString(),
    }
    const { dropped } = pushPaintQueue(state, item, now, log)
    if (dropped) droppedCount += 1
    queueIds.add(item.id)
    t.drawingRepaired = true
    delete t.drawing
    triesChanged = true
    triesMoved += 1
    const name = item.title || item.subject || item.id
    appendTrace(state, {
      at: now.toISOString(),
      action: 'event',
      place: 'studio',
      text: `Repair: moved the unjudged drawing "${name}" from paintTries into the paint queue (${why}).`,
    })
    log?.(`paint repair: moved paint try "${name}" with a real drawing into the paint queue (${why})`)
  }
  if (triesChanged) state.paintTries = tries
  if ((pendingMoved || triesMoved > 0) && !state.paintPending) state.paintWaitUntil = null
  return { changed: pendingMoved || triesMoved > 0, pendingMoved, triesMoved, dropped: droppedCount }
}

export type QueueResult = {
  called: boolean
  due: boolean
  itemId: string | null
  passed: boolean
  painting: Made | null
  outcome: 'judged' | 'unjudged'
  reason: string | null
  error: string | null
  note: Critique | null
  tries: PaintTry[]
  tokens: { in: number; out: number }
  model: string | null
  status: number | null
  gapMs: number | null
  nextTryAt: string | null
  queueLength: number
}

/**
 * Try the oldest queued drawing once when its backoff gap has passed.
 *
 * No judge call when the head is not due. One call at most per call of this
 * function: the tick calls it at most once per block. A service failure keeps
 * the drawing in the queue and doubles the gap, from 20 minutes up to 2 hours.
 * A real verdict judges it exactly as today: a pass adds one painting to `made`
 * and one paintTries entry, a fail writes the fail try. Both shrink the queue.
 */
export async function processPaintQueue(args: {
  state: CreatureState
  soul: Soul
  now?: Date
  madeDir: string
  judge?: JudgeFn
  log?: (line: string) => void
}): Promise<QueueResult> {
  const { state, soul, madeDir } = args
  const now = args.now ?? new Date()
  const judge = args.judge ?? critique
  const log = args.log ?? (() => {})
  const tokens = { in: 0, out: 0 }
  const queue = [...(state.paintQueue ?? [])]
  const head = queue[0]
  const drawing = head?.drawing
  const resultBase: QueueResult = {
    called: false,
    due: false,
    itemId: head?.id ?? null,
    passed: false,
    painting: null,
    outcome: 'unjudged',
    reason: null,
    error: null,
    note: null,
    tries: [],
    tokens,
    model: null,
    status: null,
    gapMs: null,
    nextTryAt: head?.nextTryAt ?? null,
    queueLength: queue.length,
  }
  if (!head || !drawing) return resultBase
  const nextMs = Date.parse(String(head.nextTryAt ?? ''))
  if (Number.isFinite(nextMs) && nextMs > now.getTime()) return resultBase
  let note: Critique | null = null
  let error: string | null = null
  let model: string | null = null
  let status: number | null = null
  try {
    const seen = await judge(
      toPng(drawing),
      head.title,
      subjectForJudge(head),
      soul.art.rules.map((r) => r.text),
    )
    note = seen.note
    error = seen.error ? plainJudgeReason(seen.error) : null
    model = seen.model ?? null
    status = seen.status ?? null
    if (seen.tokens) {
      tokens.in += seen.tokens.in
      tokens.out += seen.tokens.out
    }
  } catch (err) {
    error = plainJudgeReason(err)
  }
  const title = head.title || head.subject || 'a drawing'
  const usable = note && (note.works.trim() || note.weak.trim() || note.next.trim())
  if (!usable) {
    const why = plainJudgeReason(error ?? 'empty reply')
    const priorGap = Math.max(PAINT_QUEUE_BASE_MS, Math.floor(Number(head.gapMs ?? PAINT_QUEUE_BASE_MS)))
    const gapMs = Math.min(PAINT_QUEUE_MAX_GAP_MS, priorGap * 2)
    const nextTryAt = new Date(now.getTime() + gapMs).toISOString()
    queue[0] = {
      ...head,
      lastError: why,
      attempts: Math.max(0, Math.floor(Number(head.attempts ?? 0))) + 1,
      gapMs,
      nextTryAt,
    }
    state.paintQueue = queue
    state.activity = queuedWaitLine(title, why)
    state.activityAt = now.toISOString()
    state.lastResult = `You drew ${head.subject ?? title} at the easel. It is still waiting for the judge (unjudged: ${why}). It stays in the paint queue and is not added to what you made yet.`
    log(`paint queue: ${title} still unjudged (${why}); next try not before ${nextTryAt}`)
    return {
      ...resultBase,
      called: true,
      due: true,
      outcome: 'unjudged',
      reason: why,
      error: why,
      model,
      status,
      gapMs,
      nextTryAt,
      queueLength: queue.length,
    }
  }
  const passed = critiquePasses(note)
  const tryRecord: PaintTry = {
    at: head.at,
    try: 1,
    id: head.id,
    title: head.title,
    subject: head.subject ?? head.source?.subject ?? '',
    look: head.subjectKey ?? head.source?.look ?? '',
    guide: '',
    shapes: drawing.shapes.length,
    works: note!.works,
    weak: note!.weak,
    next: note!.next,
    reads: note!.reads,
    verdict: note!.verdict,
    fixes: note!.fixes ?? [],
    passed,
    outcome: 'judged',
    ...(error ? { error } : {}),
  }
  state.paintTries = [...(state.paintTries ?? []), tryRecord].slice(-60)
  queue.shift()
  state.paintQueue = queue
  const work = workFromQueued(head)
  log(
    `paint queue: judged ${tryRecord.subject || title}; reads ${note!.reads}, ${note!.verdict}${
      passed ? ' - passed' : ''
    }`,
  )
  if (passed) {
    savePng(madeDir, head.id, drawing)
    const accepted: Made = {
      ...work,
      note: {
        works: note!.works,
        weak: note!.weak,
        next: note!.next,
        verdict: note!.verdict,
        reads: note!.reads,
        fixes: note!.fixes,
        ...(isSelfPicture(head) ? { self: true } : {}),
      },
    }
    addMade(state, accepted)
    state.picture = accepted.id
    const message = `You painted ${accepted.title} in the art studio. The judge read it as ${accepted.subject ?? accepted.title} and passed it.`
    state.activity = `painting ${accepted.subject ?? accepted.title} in the art studio`
    state.activityAt = now.toISOString()
    state.finished = [
      ...(state.finished ?? []),
      { at: accepted.at, text: `You painted ${accepted.title} in the art studio. The judge said it reads.`.slice(0, 120) },
    ].slice(-24)
    state.lastResult = message
    state.last = {
      success: true,
      action: 'paint',
      message,
      changes: {
        painting: accepted.title,
        place: 'studio',
        station: 'the easel',
        accepted: true,
        reads: 'yes',
        subject: accepted.subject ?? accepted.title,
        attempts: 1,
        fromQueue: true,
      },
      observations: [`The judge saw the drawing: ${note!.works}`, `The judge named this weak point: ${note!.weak}`],
      timestamp: accepted.at,
      secs: 60,
    }
    syncWorld(state, now, message)
    return {
      ...resultBase,
      called: true,
      due: true,
      passed: true,
      painting: accepted,
      outcome: 'judged',
      note,
      tries: [tryRecord],
      model,
      status,
      queueLength: queue.length,
    }
  }
  const noteLine = note!.weak.trim() || note!.next.trim() || note!.works.trim()
  const message = `You drew ${tryRecord.subject || title} at the easel, and the judge looked at it at last, but it did not pass (the judge said: ${noteLine}). It is not added to what you made.`
  state.activity = 'standing at the easel'
  state.activityAt = now.toISOString()
  state.lastResult = message
  state.last = {
    success: false,
    action: 'paint',
    message,
    changes: { place: 'studio', station: 'the easel', rejected: true, attempts: 1, fromQueue: true },
    observations: [`The judge said: ${note!.weak}`, `Next time: ${note!.next}`],
    timestamp: head.at,
    secs: 60,
  }
  syncWorld(state, now, message)
  return {
    ...resultBase,
    called: true,
    due: true,
    outcome: 'judged',
    note,
    tries: [tryRecord],
    model,
    status,
    queueLength: queue.length,
  }
}

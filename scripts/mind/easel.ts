import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import type { Critique } from './art'
import { critique, plainJudgeReason, toPng } from './art'
import { addMade, perform } from './act'
import { PAINT_EYES_COOLDOWN_MS, paintEyesPaused, paintFailuresToday, subjectPhrase } from '../../shared/painting'
import { isMapSceneSubject } from '../../shared/subjects'
import { isSelfPicture, type Made, type PaintTry, type PendingPainting } from '../../shared/zoo'
import { syncWorld } from '../../shared/world'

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

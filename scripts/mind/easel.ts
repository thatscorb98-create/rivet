import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import type { Critique } from './art'
import { critique, toPng } from './art'
import { addMade, perform } from './act'
import { paintFailuresToday } from '../../shared/painting'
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
) => Promise<{ note: Critique | null; error: string | null; tokens?: { in: number; out: number } }>

export type SettleResult = {
  passed: boolean
  painting: Made | null
  attempts: number
  note: Critique | null
  error: string | null
  tries: PaintTry[]
  tokens: { in: number; out: number }
}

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
  /** older caller: replace the last "You drew" decision result in the log */
  markDecision?: boolean
}): Promise<SettleResult> {
  const { state, soul, madeDir } = args
  const now = args.now ?? new Date()
  const judge = args.judge ?? critique
  const maxTries = 1 + Math.max(0, Math.floor(args.maxRetries ?? 2))
  const log = args.log ?? (() => {})
  const tokens = { in: 0, out: 0 }
  const tries: PaintTry[] = []
  let lastNote: Critique | null = null
  let lastError: string | null = null
  let pending: PendingPainting | null = state.paintPending ?? null
  if (!pending?.drawing) {
    return { passed: false, painting: null, attempts: 0, note: null, error: 'no drawing on the easel', tries, tokens }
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
      error = seen.error
      if (seen.tokens) {
        tokens.in += seen.tokens.in
        tokens.out += seen.tokens.out
      }
    } catch (err) {
      error = err instanceof Error ? err.message : String(err)
    }
    lastNote = note
    lastError = error
    const passed = critiquePasses(note)
    const tryRecord: PaintTry = {
      at: pending.at,
      try: attempt,
      id: pending.id,
      title: pending.title,
      subject: pending.subject ?? pending.source?.subject ?? '',
      look: pending.subjectKey ?? pending.source?.look ?? '',
      guide: pending.guide ?? '',
      shapes,
      works: note?.works ?? '',
      weak: note?.weak ?? '',
      next: note?.next ?? '',
      reads: note?.reads ?? 'unknown',
      verdict: note?.verdict ?? 'failed',
      fixes: note?.fixes ?? [],
      passed,
      ...(error ? { error } : {}),
    }
    tries.push(tryRecord)
    state.paintTries = [...(state.paintTries ?? []), tryRecord].slice(-60)
    log(
      `easel try ${attempt} of ${maxTries} for ${tryRecord.subject || tryRecord.title}: ${
        note ? `reads ${note.reads}, ${note.verdict}` : `judge error: ${error ?? 'none'}`
      }${passed ? ' - passed' : ''}`,
    )

    if (passed && note) {
      savePng(madeDir, pending.id, drawing)
      const { try: _try, guide: _guide, station: _station, ...work } = pending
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
          attempts: attempt,
        },
        observations: [`The judge saw the drawing: ${note.works}`, `The judge named this weak point: ${note.weak}`],
        timestamp: accepted.at,
        secs: 60,
      }
      if (args.markDecision !== false) markDecision(state, 'You drew ', message)
      syncWorld(state, now, message)
      return { passed: true, painting: accepted, attempts: attempt, note, error: null, tries, tokens }
    }

    // no note means the judge did not see the picture: never invent a retry note
    if (!note) break
    // a generic or map-scene subject that failed twice today is not tried a
    // third time: stop it for the rest of the day and let the next pick move on
    const failedSubjectNow = tryRecord.subject || pending.title
    const failedLookNow = tryRecord.look
    if (
      paintFailuresToday(state, failedSubjectNow, failedLookNow, now) >= 2 &&
      (failedLookNow === 'generic' || isMapSceneSubject(failedSubjectNow))
    ) {
      log(`easel: ${failedSubjectNow} failed twice today with look ${failedLookNow}; stop trying it today`)
      break
    }
    if (attempt >= maxTries) break
    const guide =
      [note.next, ...(note.fixes ?? []), note.weak].map((s) => s.trim()).filter(Boolean).join(' ') ||
      error ||
      'draw it so a stranger can name the thing at once'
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
      now,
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
  const reason = lastNote
    ? `the judge said: ${lastNote.weak || lastNote.next || 'it does not read as the thing'}`
    : `the judge could not look at it: ${lastError ?? 'no note'}`
  const message = `You drew ${failedSubject} at the easel ${tries.length} ${
    tries.length === 1 ? 'time' : 'times'
  }, but it did not pass the judge (${reason}). It is not added to what you made.`
  state.paintPending = null
  state.activity = 'standing at the easel'
  state.activityAt = now.toISOString()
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
    timestamp: pending?.at ?? now.toISOString(),
    secs: 60,
  }
  if (args.markDecision !== false) markDecision(state, 'You drew ', message)
  syncWorld(state, now, message)
  log(`easel rejected ${failedSubject} after ${tries.length} tries; not added to made`)
  return { passed: false, painting: null, attempts: tries.length, note: lastNote, error: lastError, tries, tokens }
}

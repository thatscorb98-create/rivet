import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { CreatureState } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import type { BlindGuessResult, Critique, JudgeName } from './art'
import { blindGuess, critique, plainJudgeReason, toPng } from './art'
import { guessMatchesTitle } from '../../shared/vocabulary'
import { addMade, perform } from './act'
import {
  PAINT_QUEUE_BASE_MS,
  PAINT_QUEUE_MAX,
  imaginePicture,
  subjectPhrase,
  type PaintSource,
} from '../../shared/painting'
import { plainWriting } from '../../shared/words'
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

export type BlindFn = (png: Buffer) => Promise<BlindGuessResult>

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
  judge?: JudgeName | null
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

const cleanText = (raw: unknown): string => String(raw ?? '').replace(/\s+/g, ' ').trim()
const artPrefix = (title: unknown): string => `You painted ${cleanText(title) || 'a drawing'} in the art studio.`

/** One short true line the judge really said, cut only at a word. */
const shortSaid = (raw: unknown, max = 100): string => {
  const t = cleanText(raw).replace(/[.!?]+$/, '')
  if (!t) return ''
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const at = cut.lastIndexOf(' ')
  return `${(at > 20 ? cut.slice(0, at) : cut).replace(/[,;:]+$/, '')}...`
}

/** The finished line once the judge answers, with the real outcome and its own words. */
export function paintingOutcomeLine(
  title: unknown,
  note: { works?: string; weak?: string; next?: string; reads?: string; verdict?: string },
): string {
  const reads = cleanText(note.reads).toLowerCase()
  const verdict = cleanText(note.verdict).toLowerCase()
  const head =
    reads === 'yes'
      ? 'The judge said it reads'
      : reads === 'partly'
        ? 'The judge said it reads partly'
        : reads === 'no'
          ? 'The judge said it does not read'
          : `The judge said it ${verdict || 'gave a note'}`
  const said =
    reads === 'yes'
      ? shortSaid(note.works) || shortSaid(note.weak) || shortSaid(note.next)
      : shortSaid(note.weak) || shortSaid(note.next) || shortSaid(note.works) || 'no reason was given'
  const quote = /[.!?]$/.test(said) ? said : `${said}.`
  return `${artPrefix(title)} ${head}: ${quote}`
}

/**
 * Write the one finished line of a painting, in place. The same painting's old
 * line is replaced, never doubled; a second old copy for the same moment is
 * dropped.
 */
export function setPaintingFinished(
  state: CreatureState,
  title: unknown,
  at: string | undefined,
  text: string,
  create = true,
): boolean {
  const list = [...(state.finished ?? [])]
  const prefix = artPrefix(title)
  let hits: number[] = []
  if (at) {
    for (let i = 0; i < list.length; i += 1) {
      const f = list[i]
      if (f && f.at === at && /^You painted /i.test(cleanText(f.text))) hits.push(i)
    }
  }
  if (!hits.length) {
    for (let i = 0; i < list.length; i += 1) {
      const f = list[i]
      if (f && cleanText(f.text).startsWith(prefix)) hits.push(i)
    }
  }
  if (!hits.length) {
    if (!create) return false
    state.finished = [...list, { at: at ?? new Date().toISOString(), text }].slice(-24)
    return true
  }
  const keep = hits[hits.length - 1]!
  const next = list.filter((_, i) => !hits.includes(i) || i === keep)
  const keepNow = next.findIndex((f) => f === list[keep])
  if (keepNow >= 0) next[keepNow] = { ...next[keepNow]!, at: next[keepNow]!.at ?? at ?? new Date().toISOString(), text }
  state.finished = next
  return true
}

/** Repair every stored painting finished line from its real judge note. */
export function repairPaintingFinishedLines(state: CreatureState): number {
  const made = (((state as unknown as { made?: Made[] }).made ?? []) as Made[])
  const usedFinished = new WeakSet<object>()
  let changed = 0
  for (const m of [...made].reverse()) {
    if (!m || m.kind !== 'painting' || !m.note) continue
    const note = m.note as { works?: string; weak?: string; next?: string; reads?: string; verdict?: string }
    if (!cleanText(note.works) && !cleanText(note.weak) && !cleanText(note.next)) continue
    const title = m.title || m.subject || 'a drawing'
    const line = paintingOutcomeLine(title, note)
    const prefix = artPrefix(title)
    const list = [...(state.finished ?? [])]
    const exact: number[] = []
    for (let i = 0; i < list.length; i += 1) {
      const f = list[i]
      const text = cleanText(f?.text)
      if (!f || !/^You painted /i.test(text)) continue
      if (m.at && f.at === m.at) exact.push(i)
    }
    let hits = exact
    if (!hits.length) {
      for (let i = 0; i < list.length; i += 1) {
        const f = list[i]
        if (f && cleanText(f.text).startsWith(prefix) && !usedFinished.has(f)) hits.push(i)
      }
    }
    if (!hits.length) continue
    const keep = hits[hits.length - 1]!
    for (const i of hits) if (list[i]) usedFinished.add(list[i]!)
    if (cleanText(list[keep]!.text) !== line || hits.length > 1) {
      const next = list.filter((_, i) => !hits.includes(i) || i === keep)
      const keepNow = next.indexOf(list[keep]!)
      next[keepNow] = { ...list[keep]!, text: line }
      state.finished = next
      changed += 1
    }
  }
  return changed
}

/**
 * A picture passes when the honest judge says it reads as the thing at once
 * (`reads: yes`) and did not fail it outright. Plain crayon drawing can get a
 * mixed verdict for style details and still be recognizable; a partly or
 * missing subject is never a pass.
 */
export const critiquePasses = (note: Critique | null): boolean => {
  if (!note) return false
  // the plain question decides: could a person tell what it is without the title?
  if (note.couldTell === 'yes') return true
  if (note.couldTell === 'no') return false
  // older stored notes have no plain answer yet: keep the old reads rule
  return note.reads === 'yes' && note.verdict !== 'failed'
}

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

/** The most painting ids kept on the pending-judge list. */
export const PAINT_PENDING_JUDGE_MAX = 10

/** A waiting try is retried once its last judge attempt is at least 10 minutes old. */
export const PAINT_RETRY_WAIT_MS = 10 * 60_000
/** Stop retrying a waiting try after this many judge attempts. */
export const PAINT_RETRY_MAX_TRIES = 6
/** The most waiting tries kept in paintTries at once. */
export const PAINT_WAIT_MAX = 12
/** How many waiting tries one tick retries, newest first. */
export const PAINT_RETRY_PER_TICK = 1

/** A short plain reason for a picture with no verdict yet. Never an http code. */
const plainNote = (note: Critique | null): Critique | null =>
  note
    ? {
        ...note,
        works: plainWriting(note.works),
        weak: plainWriting(note.weak),
        next: plainWriting(note.next),
      }
    : null

/** True when the judge answered http 410, directly or in stored text. */
const judgeGone = (error: unknown, status?: number | null): boolean => {
  if (Number(status) === 410) return true
  const text = (typeof error === 'string' ? error : error instanceof Error ? error.message : String(error ?? '')).trim()
  return /\b(?:http\s*)?410\b/i.test(text)
}

/** A try with no verdict is a waiting try, unless it is dead or gave up. */
export const paintTryWaiting = (t: PaintTry | null | undefined): boolean =>
  Boolean(t && !t.dead && !t.gaveUp && (!t.verdict || t.verdict === 'unjudged'))

export const unjudgedPlainReason = (raw?: unknown): string => {
  const text = (typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : String(raw ?? '')).trim()
  if (!text) return 'the judge did not answer yet'
  if (/\b(no key|missing key|nvidia_api_key|api key)\b/i.test(text)) return 'the judge is not set up yet'
  if (/\b(timeout|timed out|time out|abort(?:ed)?|too slow|deadline)\b/i.test(text))
    return 'the judge took too long to answer'
  if (/\b(empty|blank|no content|no reply|nothing back|not json|bad json|malformed|incomplete|invalid|bad reply|no usable answer)\b/i.test(text))
    return 'the judge gave no clear answer'
  if (/\b(network error|fetch failed|network|connection (?:reset|refused|failed)|econnreset|enotfound|etimedout)\b/i.test(text))
    return 'the judge could not be reached'
  if (/\b(?:https?\s*)?[45]\d\d\b/i.test(text)) return 'the judge is not answering right now'
  return 'the judge did not answer yet'
}

const addPendingJudge = (state: CreatureState, id: string): void => {
  if (!id) return
  const list = [...new Set((state.paintPendingJudge ?? []).filter(Boolean))]
  if (!list.includes(id)) list.push(id)
  state.paintPendingJudge = list.slice(-PAINT_PENDING_JUDGE_MAX)
}

const withoutJudge = <T extends Record<string, unknown>>(item: T): Omit<T, 'judgeOutcome' | 'judgeReason' | 'judgeAttempts' | 'judgeAt' | 'judgeClosed' | 'try' | 'guide' | 'station'> => {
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
  } = item
  return work as Omit<T, 'judgeOutcome' | 'judgeReason' | 'judgeAttempts' | 'judgeAt' | 'judgeClosed' | 'try' | 'guide' | 'station'>
}

const unjudgedTry = (args: {
  id: string
  at: string
  tryNo: number
  title: string
  subject: string
  look: string
  guide: string
  shapes: number
  reason: string
  seeing?: string
  drawing?: PaintTry['drawing']
  source?: PaintSource
  subjectKey?: PaintTry['subjectKey']
  self?: boolean
  day?: number
  place?: string
  tries?: number
  lastTryAt?: string
  dead?: boolean
  gaveUp?: boolean
}): PaintTry => ({
  at: args.at,
  try: args.tryNo,
  id: args.id,
  title: args.title,
  subject: args.subject,
  look: args.look,
  guide: args.guide,
  shapes: args.shapes,
  works: '',
  weak: '',
  next: '',
  reads: 'unknown',
  verdict: 'unjudged',
  fixes: [],
  passed: false,
  outcome: 'unjudged',
  reason: args.reason,
  tries: Math.max(1, Math.floor(Number(args.tries ?? 1))),
  lastTryAt: args.lastTryAt ?? args.at,
  ...(args.dead ? { dead: true } : {}),
  ...(args.gaveUp ? { gaveUp: true } : {}),
  ...(args.seeing ? { seeing: args.seeing } : {}),
  ...(args.drawing ? { drawing: args.drawing } : {}),
  ...(args.source ? { source: args.source } : {}),
  ...(args.subjectKey ? { subjectKey: args.subjectKey } : {}),
  ...(args.self ? { self: true } : {}),
  ...(typeof args.day === 'number' ? { day: args.day } : {}),
  ...(args.place ? { place: args.place } : {}),
})

/**
 * Append a paint try, but never let waiting tries grow past 12. When the pile
 * is full and this try waits, reuse the oldest dead slot (then gave up, then
 * judged, then oldest waiting). The old picture file is never deleted.
 */
const addPaintTry = (state: CreatureState, tryRecord: PaintTry, now: Date): void => {
  const tries = [...(state.paintTries ?? [])]
  const atOf = (t: PaintTry, i: number): number => Date.parse(String(t.at ?? '')) || i
  if (paintTryWaiting(tryRecord) && tries.filter(paintTryWaiting).length >= PAINT_WAIT_MAX) {
    const dead = tries.map((t, i) => ({ t, i })).filter(({ t }) => t.dead).sort((a, b) => atOf(a.t, a.i) - atOf(b.t, b.i))[0]
    const gave = tries.map((t, i) => ({ t, i })).filter(({ t }) => t.gaveUp).sort((a, b) => atOf(a.t, a.i) - atOf(b.t, b.i))[0]
    const judged = tries.map((t, i) => ({ t, i })).filter(({ t }) => !paintTryWaiting(t)).sort((a, b) => atOf(a.t, a.i) - atOf(b.t, b.i))[0]
    const any = tries.map((t, i) => ({ t, i })).sort((a, b) => atOf(a.t, a.i) - atOf(b.t, b.i))[0]
    const slot = dead?.i ?? gave?.i ?? judged?.i ?? any?.i ?? 0
    tries[slot] = tryRecord
  } else {
    tries.push(tryRecord)
  }
  // The pile of waiting tries never grows past 12: the oldest waiting try
  // gives up first when a reused slot pushes the count over the cap.
  while (tries.filter(paintTryWaiting).length > PAINT_WAIT_MAX) {
    const oldest = tries
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => paintTryWaiting(t) && t.id !== tryRecord.id)
      .sort((a, b) => atOf(a.t, a.i) - atOf(b.t, b.i))[0]
    if (!oldest) break
    tries[oldest.i] = { ...oldest.t, gaveUp: true, reason: oldest.t.reason ?? 'the judge did not answer yet' }
  }
  state.paintTries = tries.slice(-60)
  void now
}

/** Add a finished picture to made with its real PNG, even when no verdict came. */
const landUnjudged = (args: {
  state: CreatureState
  work: Made
  madeDir: string
  now: Date
  tryRecord: PaintTry
  log?: (line: string) => void
  fromQueue?: boolean
}): Made => {
  const { state, work, madeDir, now, tryRecord, log } = args
  const drawing = work.drawing
  if (drawing) savePng(madeDir, work.id, drawing)
  const accepted: Made = { ...work, kind: 'painting' }
  // nothing lost: the try keeps the whole drawing, the seeing note and source
  if (!tryRecord.drawing && accepted.drawing) tryRecord.drawing = accepted.drawing
  if (!tryRecord.seeing && accepted.source?.seeing) tryRecord.seeing = accepted.source.seeing
  if (!tryRecord.source && accepted.source) tryRecord.source = accepted.source
  if (!tryRecord.subjectKey && accepted.subjectKey) tryRecord.subjectKey = accepted.subjectKey
  if (accepted.self && !tryRecord.self) tryRecord.self = true
  addMade(state, accepted)
  addPendingJudge(state, accepted.id)
  addPaintTry(state, tryRecord, now)
  state.picture = accepted.id
  state.paintPending = null
  state.paintWaitUntil = null
  const title = accepted.title || accepted.subject || 'a drawing'
  state.activity = `painting ${accepted.subject ?? title} in the art studio`
  state.activityAt = accepted.at ?? now.toISOString()
  const message = `You painted ${title} in the art studio. The judge did not answer this time, so it is not judged yet. The picture is safe in what you made.`
  setPaintingFinished(state, title, accepted.at, `${artPrefix(title)} It is not judged yet.`)
  state.lastResult = message
  state.last = {
    success: true,
    action: 'paint',
    message,
    changes: {
      painting: title,
      place: 'studio',
      station: 'the easel',
      accepted: true,
      unjudged: true,
      notJudgedYet: true,
      ...(args.fromQueue ? { fromQueue: true } : {}),
    },
    observations: [`The judge did not answer (${tryRecord.reason}). The picture is safe in what you made and is not judged yet.`],
    timestamp: accepted.at ?? now.toISOString(),
    secs: 60,
  }
  log?.(`easel: painted ${title}; no verdict yet (${tryRecord.reason})`)
  return accepted
}

/** Settle one staged drawing on the easel, with the judge and up to 2 retries. */
export async function settlePendingPainting(args: {
  state: CreatureState
  soul: Soul
  now?: Date
  madeDir: string
  judge?: JudgeFn
  /** the blind name check: only the image, no title and no context */
  blind?: BlindFn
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
  // In the offline fake-model checks, do not spend a fake model call on the
  // blind guess unless the check passes its own blind function.
  const fakeModel = Boolean(process.env.NVIDIA_API_URL && /127\.0\.0\.1|localhost/.test(process.env.NVIDIA_API_URL))
  const blind =
    args.blind ??
    (fakeModel
      ? async () => ({ guess: '', error: null, tokens: { in: 0, out: 0 }, ms: 0, model: null, status: null, judge: null })
      : blindGuess)
  // one try, and if the judge says no, one more with the reason in front of him
  const maxTries = 1 + Math.max(0, Math.floor(args.maxRetries ?? 1))
  const log = args.log ?? (() => {})
  const tokens = { in: 0, out: 0 }
  const tries: PaintTry[] = []
  let lastNote: Critique | null = null
  let lastError: string | null = null
  let lastModel: string | null = null
  let lastStatus: number | null = null
  let lastJudge: JudgeName | null = null
  let pending: PendingPainting | null = state.paintPending ?? null
  let best: { pending: PendingPainting; drawing: NonNullable<PendingPainting['drawing']>; note: Critique; attempt: number } | null = null
  const rankOf = (n: Critique): number => (n.couldTell === 'yes' || n.reads === 'yes' ? 3 : n.reads === 'partly' || n.couldTell === undefined ? 2 : 1)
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
  for (let attempt = Math.max(1, Math.floor(pending.try || 1)); attempt <= maxTries; attempt++) {
    let drawing: NonNullable<PendingPainting['drawing']> | undefined = pending.drawing
    if (!drawing) break
    let note: Critique | null = null
    let error: string | null = null
    let shapes = 0
    try {
      shapes = drawing.shapes.length
      const png = toPng(drawing)
      // The blind name check first: the eyes see only the image, with no title
      // and no subject. The guess and the plain match are stored on the row.
      let blindGuessText = ''
      try {
        const looked = await blind(png)
        blindGuessText = String(looked?.guess ?? '').trim().slice(0, 60)
      } catch {
        blindGuessText = ''
      }
      const named = guessMatchesTitle(blindGuessText, pending.title)
      drawing = { ...drawing, guess: blindGuessText, named }
      pending = { ...pending, drawing }
      state.paintPending = pending
      const seen = await judge(png, pending.title, subjectForJudge(pending), soul.art.rules.map((r) => r.text))
      note = plainNote(seen.note)
      error = seen.error ? plainJudgeReason(seen.error) : null
      lastModel = seen.model ?? null
      lastStatus = seen.status ?? null
      lastJudge = seen.judge ?? null
      if (seen.tokens) {
        tokens.in += seen.tokens.in
        tokens.out += seen.tokens.out
      }
    } catch (err) {
      error = plainJudgeReason(err)
    }
    // No usable note is a failure of the judge service, not a verdict on the
    // picture. The drawing still lands in made with its real PNG and its words;
    // a later tick asks the judge again from the pending-judge list.
    if (!note || (!note.works.trim() && !note.weak.trim() && !note.next.trim())) {
      const why = unjudgedPlainReason(error ?? 'empty reply')
      lastNote = null
      lastError = why
      const work = withoutJudge(pending as unknown as Record<string, unknown>) as unknown as Made
      const tryRecord = unjudgedTry({
        id: pending.id,
        at: pending.at ?? currentNow.toISOString(),
        tryNo: attempt,
        title: pending.title,
        subject: pending.subject ?? pending.source?.subject ?? '',
        look: pending.source?.look ?? pending.subjectKey ?? '',
        guide: pending.guide ?? '',
        shapes,
        reason: why,
        tries: 1,
        lastTryAt: currentNow.toISOString(),
        dead: judgeGone(error, lastStatus),
        seeing: pending.source?.seeing,
        drawing,
        source: pending.source,
        subjectKey: pending.subjectKey,
        self: isSelfPicture(pending),
        day: pending.day,
        place: pending.place,
      })
      tries.push(tryRecord)
      const accepted = landUnjudged({
        state,
        work: { ...work, id: pending.id, at: pending.at ?? currentNow.toISOString(), kind: 'painting' },
        madeDir,
        now: currentNow,
        tryRecord,
        log,
      })
      if (args.markDecision !== false) markDecision(state, 'You drew ', state.lastResult)
      syncWorld(state, currentNow, state.lastResult)
      return {
        passed: false,
        painting: accepted,
        attempts: attempt,
        note: null,
        error: why,
        tries,
        tokens,
        unjudged: true,
        outcome: 'unjudged',
        reason: why,
        waitUntil: null,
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
      look: pending.source?.look ?? pending.subjectKey ?? '',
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
      tries: 1,
      lastTryAt: currentNow.toISOString(),
      ...(note.couldTell ? { couldTell: note.couldTell } : {}),
      ...(note.tellReason ? { tellReason: note.tellReason } : {}),
      ...(pending.source?.plan?.length ? { plan: pending.source.plan } : {}),
      ...(pending.source?.seeing ? { seeing: pending.source.seeing } : {}),
      ...(lastJudge ? { judge: lastJudge } : {}),
      ...(error ? { error } : {}),
    }
    tries.push(tryRecord)
    state.paintTries = [...(state.paintTries ?? []), tryRecord].slice(-60)
    log(
      `easel try ${attempt} of ${maxTries} for ${tryRecord.subject || tryRecord.title}: could tell ${note.couldTell ?? note.reads} (${note.tellReason || note.weak})${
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
      setPaintingFinished(state, accepted.title, accepted.at, paintingOutcomeLine(accepted.title, note))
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

    // The judge said no: keep this attempt in the running for the better
    // picture, then try once more with the judge's reason in front of him.
    if (!best || rankOf(note) > rankOf(best.note)) {
      best = { pending: { ...pending }, drawing, note, attempt }
    }
    if (attempt >= maxTries) break
    const guide =
      [note.tellReason, note.next, ...(note.fixes ?? []), note.weak]
        .map((s) => (s ?? '').trim())
        .filter(Boolean)
        .join(' ') || 'draw it so a person can name the thing at once'
    // a real short pause between the two tries
    await pause(PAINT_RETRY_PAUSE_MS)
    currentNow = new Date(currentNow.getTime() + PAINT_RETRY_PAUSE_MS)
    // the same sitting, the same easel: redraw once with the reason in front of him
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

  // The retry is done and neither try got a plain yes: keep the better attempt
  // (a partly that reads better than a no, or the first when they tie).
  if (best) {
    const keepPending = best.pending
    const keepNote = best.note
    const keepDrawing = best.drawing
    savePng(madeDir, keepPending.id, keepDrawing)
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
    } = keepPending
    const accepted: Made = {
      ...work,
      note: {
        works: keepNote.works,
        weak: keepNote.weak,
        next: keepNote.next,
        verdict: keepNote.verdict,
        reads: keepNote.reads,
        fixes: keepNote.fixes,
        ...(isSelfPicture(keepPending) ? { self: true } : {}),
      },
    }
    addMade(state, accepted)
    state.picture = accepted.id
    state.paintPending = null
    state.paintWaitUntil = null
    const why = keepNote.tellReason || keepNote.weak || keepNote.next || 'it still does not read clearly'
    const message = `You painted ${accepted.title} in the art studio. You kept the better of ${tries.length} ${
      tries.length === 1 ? 'try' : 'tries'
    }. The judge said a person could not tell it yet: ${why}`
    state.activity = `painting ${accepted.subject ?? accepted.title} in the art studio`
    state.activityAt = accepted.at ?? currentNow.toISOString()
    setPaintingFinished(state, accepted.title, accepted.at, paintingOutcomeLine(accepted.title, keepNote))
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
        keptBetter: true,
        reads: keepNote.reads,
        couldTell: keepNote.couldTell ?? 'no',
        subject: accepted.subject ?? accepted.title,
        attempts: tries.length,
      },
      observations: [
        `The judge said a person could not tell it yet: ${why}`,
        `He kept the better of ${tries.length} tries, not a clear pass.`,
      ],
      timestamp: accepted.at,
      secs: 60,
    }
    if (args.markDecision !== false) markDecision(state, 'You drew ', message)
    syncWorld(state, currentNow, message)
    log(`easel kept the better of ${tries.length} tries for ${accepted.subject ?? accepted.title}; the judge did not say yes`)
    return {
      passed: false,
      painting: accepted,
      attempts: tries.length,
      note: keepNote,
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

  // no judged try exists at all (the redraw could not start): honest failure
  const noSubject = pending?.source?.subject ?? pending?.subject ?? pending?.title ?? 'the picture'
  const reason = lastError ? `the judge gave no usable answer (${lastError})` : 'no drawing was judged'
  const message = `You drew ${noSubject} at the easel, but it was not judged (${reason}). It is not added to what you made.`
  state.paintPending = null
  state.paintWaitUntil = null
  state.activity = 'standing at the easel'
  state.activityAt = currentNow.toISOString()
  state.lastResult = message
  state.last = {
    success: false,
    action: 'paint',
    message,
    changes: { place: 'studio', station: 'the easel', rejected: true, attempts: tries.length },
    observations: [],
    timestamp: pending?.at ?? currentNow.toISOString(),
    secs: 60,
  }
  if (args.markDecision !== false) markDecision(state, 'You drew ', message)
  syncWorld(state, currentNow, message)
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
 * His own keep or drop choice on a picture that is not judged yet, in his own
 * reason. Keep leaves the picture in made and still open to a later real
 * verdict. Drop takes it out of made and the judge lists; no verdict is faked.
 */
export function decideUnjudgedPainting(args: {
  state: CreatureState
  id: string
  choice: 'keep' | 'drop'
  reason: string
  now?: Date
}): Made | null {
  const reason = String(args.reason ?? '').replace(/\s+/g, ' ').trim().slice(0, 180)
  if (!reason || !args.id) return null
  const made = (((args.state as unknown as { made?: Made[] }).made ?? []) as Made[]).slice()
  const idx = made.findIndex((m) => m.id === args.id && m.kind === 'painting')
  if (idx < 0) return null
  const page = made[idx]
  if (page.note?.verdict || page.note?.works || page.note?.reads) return null
  const at = (args.now ?? new Date()).toISOString()
  const decision = { choice: args.choice, reason, at }
  const source: PaintSource = {
    ...(page.source ?? {
      shelf: 'own',
      words: page.subject ?? page.title,
      why: 'I made it at the easel',
      imagined: true,
      subject: page.subject ?? page.title,
      look: ((page.subjectKey ?? 'generic') as PaintSource['look']),
    }),
    decision,
  }
  const title = page.title || page.subject || 'a drawing'
  if (args.choice === 'keep') {
    made[idx] = { ...page, source }
    ;(args.state as unknown as { made?: Made[] }).made = made
    args.state.finished = [
      ...(args.state.finished ?? []),
      { at, text: `I kept ${title}: ${reason}`.slice(0, 120) },
    ].slice(-24)
    return made[idx]
  }
  ;(args.state as unknown as { made?: Made[] }).made = made.filter((m) => m.id !== args.id)
  args.state.paintPendingJudge = (args.state.paintPendingJudge ?? []).filter((id) => id !== args.id)
  if (args.state.paintQueue) args.state.paintQueue = args.state.paintQueue.filter((q) => q?.id !== args.id)
  if (args.state.paintPending?.id === args.id) args.state.paintPending = null
  if (args.state.picture === args.id)
    args.state.picture = [...(((args.state as unknown as { made?: Made[] }).made ?? []) as Made[])].reverse().find((m) => m.kind === 'painting')?.id
  args.state.finished = [
    ...(args.state.finished ?? []),
    { at, text: `I dropped ${title}: ${reason}`.slice(0, 120) },
  ].slice(-24)
  return { ...page, source }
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
  let judgeName: JudgeName | null = null
  try {
    const seen = await judge(
      toPng(drawing),
      head.title,
      subjectForJudge(head),
      soul.art.rules.map((r) => r.text),
    )
    note = plainNote(seen.note)
    error = seen.error ? plainJudgeReason(seen.error) : null
    model = seen.model ?? null
    status = seen.status ?? null
    judgeName = seen.judge ?? null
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
    const why = unjudgedPlainReason(error ?? 'empty reply')
    queue.shift()
    state.paintQueue = queue
    const record = unjudgedTry({
      id: head.id,
      at: head.at ?? now.toISOString(),
      tryNo: 1,
      title: head.title,
      subject: head.subject ?? head.source?.subject ?? '',
      look: head.source?.look ?? head.subjectKey ?? '',
      guide: '',
      shapes: drawing.shapes.length,
      reason: why,
      tries: 1,
      lastTryAt: now.toISOString(),
      dead: judgeGone(error, status),
      seeing: head.source?.seeing,
      drawing,
      source: head.source,
      subjectKey: head.subjectKey,
      self: isSelfPicture(head as unknown as Made),
      day: head.day,
      place: head.place,
    })
    const accepted = landUnjudged({
      state,
      work: { ...workFromQueued(head), kind: 'painting' as const, id: head.id },
      madeDir,
      now,
      tryRecord: record,
      log,
      fromQueue: true,
    })
    return {
      ...resultBase,
      called: true,
      due: true,
      painting: accepted,
      outcome: 'unjudged',
      reason: why,
      error: why,
      tries: [record],
      model,
      status,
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
    tries: 1,
    lastTryAt: now.toISOString(),
    ...(judgeName ? { judge: judgeName } : {}),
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
    setPaintingFinished(state, accepted.title, accepted.at, paintingOutcomeLine(accepted.title, note!))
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
  setPaintingFinished(state, title, head.at, paintingOutcomeLine(title, note!), false)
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


/** Land every drawing still in the old paint queue into made, with its PNG. */
export function flushPaintQueue(args: {
  state: CreatureState
  now?: Date
  madeDir: string
  log?: (line: string) => void
}): { landed: Made[]; pending: number } {
  const { state, madeDir, log } = args
  const now = args.now ?? new Date()
  const queue = [...(state.paintQueue ?? [])]
  const landed: Made[] = []
  for (const item of queue) {
    if (!item || !item.id || !isRealDrawing(item.drawing)) continue
    const work = { ...workFromQueued(item), kind: 'painting' as const, id: item.id }
    const why = unjudgedPlainReason(item.lastError)
    const record = unjudgedTry({
      id: item.id,
      at: item.at ?? now.toISOString(),
      tryNo: 1,
      title: item.title,
      subject: item.subject ?? item.source?.subject ?? '',
      look: item.source?.look ?? item.subjectKey ?? '',
      guide: '',
      shapes: item.drawing.shapes.length,
      reason: why,
      tries: 1,
      lastTryAt: item.at ?? now.toISOString(),
      dead: judgeGone(item.lastError),
      seeing: item.source?.seeing,
      drawing: item.drawing,
      source: item.source,
      subjectKey: item.subjectKey,
      self: isSelfPicture(item as unknown as Made),
      day: item.day,
      place: item.place,
    })
    const accepted = landUnjudged({ state, work, madeDir, now, tryRecord: record, log, fromQueue: true })
    landed.push(accepted)
  }
  state.paintQueue = []
  state.paintWaitUntil = null
  if (landed.length) log?.(`paint queue: landed ${landed.length} drawings in made; ${(state.paintPendingJudge ?? []).length} waiting for a verdict`)
  return { landed, pending: (state.paintPendingJudge ?? []).length }
}

/** Fill the blind guess and named fields on old painting rows that never had one. */
export async function repairMissingBlindGuesses(args: {
  state: CreatureState
  now?: Date
  madeDir?: string
  blind?: BlindFn
  max?: number
  log?: (line: string) => void
}): Promise<{ filled: number; remaining: number; ids: string[] }> {
  const { state, log } = args
  const thenow = args.now ?? new Date()
  const fakeModel = Boolean(process.env.NVIDIA_API_URL && /127\.0\.0\.1|localhost/.test(process.env.NVIDIA_API_URL))
  const blind = args.blind ?? (fakeModel ? null : blindGuess)
  const made = ((state as unknown as { made?: Made[] }).made ?? []) as Made[]
  const missing = (): Made[] =>
    made.filter(
      (m) =>
        m &&
        m.kind === 'painting' &&
        isRealDrawing(m.drawing) &&
        (m.drawing.guess === undefined ||
          m.drawing.guess === null ||
          String(m.drawing.guess).trim() === '' ||
          m.drawing.named === undefined ||
          m.drawing.named === null),
    )
  const before = missing()
  if (!blind || !before.length) return { filled: 0, remaining: before.length, ids: [] }
  const ids: string[] = []
  const limit = Math.max(1, Math.floor(args.max ?? 32))
  // newest first: the newest rows are the ones the proof and the page read first
  for (const row of [...before].reverse().slice(0, limit)) {
    try {
      const png = toPng(row.drawing!)
      const looked = await blind(png)
      const guess = String(looked?.guess ?? '').trim().slice(0, 60)
      if (!guess) continue
      const named = guessMatchesTitle(guess, row.title)
      const list = ((state as unknown as { made?: Made[] }).made ?? []) as Made[]
      const at = list.findIndex((m) => m?.id === row.id)
      if (at < 0) continue
      list[at] = { ...list[at]!, drawing: { ...list[at]!.drawing!, guess, named } }
      ;(state as unknown as { made?: Made[] }).made = list
      state.paintTries = (state.paintTries ?? []).map((t) =>
        t && t.id === row.id && t.drawing ? { ...t, drawing: { ...t.drawing, guess, named } } : t,
      )
      ids.push(row.id)
      log?.(`blind repair: ${row.title || row.id} guess "${guess}" named ${named}`)
    } catch (err) {
      log?.(`blind repair: ${row.title || row.id} skipped (${err instanceof Error ? err.message : 'no answer'})`)
    }
  }
  void thenow
  return { filled: ids.length, remaining: missing().length, ids }
}

export type PendingJudgeResult = {
  attempted: number
  judged: number
  failed: number
  pending: number
  reasons: string[]
}

/**
 * Ask the judge about up to two unjudged pictures that are already in made,
 * and write any real verdict onto its page. A failure keeps the id on the
 * pending list and never removes the picture.
 */
export async function judgePendingPaintings(args: {
  state: CreatureState
  soul?: Soul
  now?: Date
  madeDir?: string
  judge?: JudgeFn
  max?: number
  log?: (line: string) => void
}): Promise<PendingJudgeResult> {
  const { state, log } = args
  const now = args.now ?? new Date()
  const judge = args.judge ?? critique
  const rules = args.soul?.art.rules.map((r) => r.text) ?? []
  void now
  const made = ((state as unknown as { made?: Made[] }).made ?? []) as Made[]
  const pending = [...new Set((state.paintPendingJudge ?? []).filter(Boolean))]
  const valid: string[] = []
  const drop = new Set<string>()
  for (const id of pending) {
    const page = made.find((m) => m.id === id)
    if (!page) {
      drop.add(id)
      continue
    }
    if (page.note) {
      drop.add(id)
      continue
    }
    valid.push(id)
  }
  const take = valid.slice(0, Math.max(1, Math.floor(args.max ?? 2)))
  const reasons: string[] = []
  let attempted = 0
  let judged = 0
  let failed = 0
  for (const id of take) {
    const page = made.find((m) => m.id === id)
    if (!page?.drawing) {
      drop.add(id)
      continue
    }
    attempted += 1
    let note: Critique | null = null
    let error: string | null = null
    let judgeName: JudgeName | null = null
    try {
      const seen = await judge(toPng(page.drawing), page.title, subjectForJudge(page), rules)
      note = plainNote(seen.note)
      error = seen.error
      judgeName = seen.judge ?? null
    } catch (err) {
      error = err instanceof Error ? err.message : String(err)
    }
    if (!note || (!note.works.trim() && !note.weak.trim() && !note.next.trim())) {
      failed += 1
      const why = unjudgedPlainReason(error ?? 'empty reply')
      reasons.push(why)
      log?.(`pending judge: ${page.title || id} is not judged yet (${why})`)
      continue
    }
    const self = isSelfPicture(page)
    page.note = {
      works: note.works,
      weak: note.weak,
      next: note.next,
      verdict: note.verdict,
      reads: note.reads,
      fixes: note.fixes ?? [],
      ...(self ? { self: true } : {}),
    }
    const pageSeeing =
      page.source?.seeing ??
      imaginePicture({ subject: page.subject ?? page.title, look: page.subjectKey ?? page.source?.look }, page.drawing?.composition)
    if (page.source && !page.source.seeing) page.source = { ...page.source, seeing: pageSeeing }
    const passed = critiquePasses(note)
    const tries = [...(state.paintTries ?? [])]
    for (let i = tries.length - 1; i >= 0; i--) {
      if (tries[i]?.id !== id) continue
      tries[i] = {
        ...tries[i],
        ...(tries[i].drawing ? {} : page.drawing ? { drawing: page.drawing } : {}),
        ...(tries[i].seeing ? {} : { seeing: pageSeeing }),
        works: note.works,
        weak: note.weak,
        next: note.next,
        reads: note.reads,
        verdict: note.verdict,
        fixes: note.fixes ?? [],
        passed,
        outcome: 'judged',
        reason: undefined,
        error: undefined,
        ...(judgeName ? { judge: judgeName } : {}),
        ...(tries[i].seeing ? {} : page.source?.seeing ? { seeing: page.source.seeing } : {}),
      }
      break
    }
    state.paintTries = tries
    setPaintingFinished(state, page.title || page.subject || 'a drawing', page.at, paintingOutcomeLine(page.title || page.subject || 'a drawing', note))
    drop.add(id)
    judged += 1
    log?.(`pending judge: ${page.title || id} judged ${note.verdict}, reads ${note.reads}`)
  }
  state.paintPendingJudge = pending.filter((id) => !drop.has(id))
  return { attempted, judged, failed, pending: state.paintPendingJudge.length, reasons }
}

export type PaintRetryRepair = {
  changed: boolean
  waiting: number
  dead: number
  gaveUp: number
}

/**
 * Normalize the retry fields on every try, mark stored http 410 rows dead, and
 * cap the waiting pile at 12 newest waiting tries. Older waiting tries give up
 * with their last reason; no try and no picture file is deleted.
 */
export function repairPaintRetryState(
  state: CreatureState,
  now: Date = new Date(),
  log?: (line: string) => void,
): PaintRetryRepair {
  const list = (state.paintTries ?? []).map((t) => ({ ...t }))
  let changed = false
  for (let i = 0; i < list.length; i++) {
    const t = list[i]!
    let next = { ...t }
    const count = Number(next.tries)
    if (!Number.isFinite(count) || count < 1) {
      next.tries = 1
      changed = true
    }
    if (!next.lastTryAt) {
      next.lastTryAt = next.at || now.toISOString()
      changed = true
    }
    const gone = judgeGone(next.error ?? '') || judgeGone(next.reason ?? '')
    if (gone && !next.dead) {
      next.dead = true
      changed = true
    }
    if (gone && !next.reason) {
      next.reason = 'the judge is not answering right now'
      changed = true
    }
    if (paintTryWaiting(next) && Number(next.tries) >= PAINT_RETRY_MAX_TRIES) {
      next.gaveUp = true
      changed = true
    }
    list[i] = next
  }
  const waiting = list
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => paintTryWaiting(t))
    .sort((a, b) => (Date.parse(String(b.t.at ?? '')) || 0) - (Date.parse(String(a.t.at ?? '')) || 0) || b.i - a.i)
  for (const { i } of waiting.slice(PAINT_WAIT_MAX)) {
    const t = list[i]!
    if (t.gaveUp) continue
    list[i] = { ...t, gaveUp: true, reason: t.reason ?? 'the judge did not answer yet' }
    changed = true
  }
  const waitingIds = new Set(list.filter(paintTryWaiting).map((t) => t.id))
  const pendingBefore = state.paintPendingJudge ?? []
  const pendingAfter = pendingBefore.filter((id) => waitingIds.has(id))
  if (pendingAfter.length !== pendingBefore.length) {
    state.paintPendingJudge = pendingAfter
    changed = true
  }
  state.paintTries = list
  const result = {
    changed,
    waiting: list.filter(paintTryWaiting).length,
    dead: list.filter((t) => Boolean(t.dead)).length,
    gaveUp: list.filter((t) => Boolean(t.gaveUp)).length,
  }
  if (changed) {
    log?.(
      `paint retry: checked ${list.length} tries, ${result.waiting} waiting, ${result.dead} dead, ${result.gaveUp} gave up`,
    )
  }
  return result
}

export type PaintRetryResult = {
  attempted: number
  judged: number
  failed: number
  passed: number
  dead: number
  gaveUp: number
  waiting: number
  pending: number
  reasons: string[]
  tryId: string | null
  repaired: boolean
}

/**
 * One small retry tick for waiting paint tries.
 *
 * The newest waiting try whose last judge attempt is at least 10 minutes old is
 * judged first. A 503 increases tries and sets lastTryAt; six attempts without
 * a verdict marks it gaveUp. An http 410 marks it dead at once. A real verdict
 * is written to the try; a pass adds or updates its page in made exactly as a
 * fresh pass does, with its real PNG.
 */
export async function retryWaitingPaintTries(args: {
  state: CreatureState
  soul?: Soul
  now?: Date
  madeDir?: string
  judge?: JudgeFn
  max?: number
  log?: (line: string) => void
}): Promise<PaintRetryResult> {
  const { state, log } = args
  const now = args.now ?? new Date()
  const nowIso = now.toISOString()
  const judge = args.judge ?? critique
  const rules = args.soul?.art.rules.map((r) => r.text) ?? []
  const repair = repairPaintRetryState(state, now, log)
  let changed = repair.changed
  const reasons: string[] = []
  let attempted = 0
  let judged = 0
  let failed = 0
  let passedCount = 0
  let deadCount = 0
  let gaveUpCount = 0
  let tryId: string | null = null

  const due = (state.paintTries ?? [])
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => {
      if (!paintTryWaiting(t)) return false
      const last = Date.parse(String(t.lastTryAt ?? t.at ?? ''))
      return !Number.isFinite(last) || now.getTime() - last >= PAINT_RETRY_WAIT_MS
    })
    .sort((a, b) => (Date.parse(String(b.t.at ?? '')) || 0) - (Date.parse(String(a.t.at ?? '')) || 0) || b.i - a.i)
    .slice(0, Math.max(1, Math.floor(args.max ?? PAINT_RETRY_PER_TICK)))

  for (const picked of due) {
    const triesNow = state.paintTries ?? []
    const idx = triesNow.findIndex((t) => t.id === picked.t.id && paintTryWaiting(t))
    if (idx < 0) continue
    const t = triesNow[idx]!
    const madeList = (((state as unknown as { made?: Made[] }).made ?? []) as Made[])
    const pageIdx = madeList.findIndex((m) => m?.id === t.id && m.kind === 'painting')
    const page = pageIdx >= 0 ? madeList[pageIdx] : undefined
    const drawing = t.drawing ?? page?.drawing
    const title = t.title || t.subject || 'a drawing'
    if (!isRealDrawing(drawing)) {
      triesNow[idx] = { ...t, gaveUp: true, reason: t.reason ?? 'the drawing could not be found' }
      gaveUpCount += 1
      changed = true
      log?.(`paint retry: ${title} gave up (${triesNow[idx]!.reason})`)
      continue
    }
    tryId = t.id
    attempted += 1
    const work: Made = page ?? ({ ...t, kind: 'painting' } as unknown as Made)
    let note: Critique | null = null
    let error: string | null = null
    let status: number | null = null
    let judgeName: JudgeName | null = null
    try {
      const seen = await judge(toPng(drawing), t.title, subjectForJudge(work), rules)
      note = plainNote(seen.note)
      error = seen.error ? plainJudgeReason(seen.error) : null
      status = seen.status ?? null
      judgeName = seen.judge ?? null
    } catch (err) {
      error = plainJudgeReason(err)
    }
    const prevTries = Math.max(1, Math.floor(Number(t.tries ?? 1)))
    const nextTries = prevTries + 1
    const usable = note && (note.works.trim() || note.weak.trim() || note.next.trim())
    if (!usable) {
      failed += 1
      const why = unjudgedPlainReason(error ?? 'empty reply')
      reasons.push(why)
      const gone = judgeGone(error, status)
      const gave = !gone && nextTries >= PAINT_RETRY_MAX_TRIES
      triesNow[idx] = {
        ...t,
        tries: nextTries,
        lastTryAt: nowIso,
        reason: why,
        outcome: 'unjudged',
        verdict: 'unjudged',
        ...(gone ? { dead: true } : {}),
        ...(gave ? { gaveUp: true } : {}),
      }
      if (gone) deadCount += 1
      if (gave) gaveUpCount += 1
      if (gone || gave) {
        state.paintPendingJudge = (state.paintPendingJudge ?? []).filter((id) => id !== t.id)
      }
      changed = true
      log?.(
        `paint retry: ${title} not judged (${why}); attempt ${nextTries} of ${PAINT_RETRY_MAX_TRIES}${gone ? ' - dead' : gave ? ' - gave up' : ''}`,
      )
      continue
    }
    judged += 1
    const passed = critiquePasses(note)
    if (passed) passedCount += 1
    const pageSeeing =
      page?.source?.seeing ??
      t.seeing ??
      imaginePicture(
        { subject: t.subject ?? t.title, look: t.subjectKey ?? t.source?.look },
        drawing.composition,
      )
    const updated: PaintTry = {
      ...t,
      ...(t.drawing ? {} : { drawing }),
      ...(t.seeing ? {} : { seeing: pageSeeing }),
      works: note!.works,
      weak: note!.weak,
      next: note!.next,
      reads: note!.reads,
      verdict: note!.verdict,
      fixes: note!.fixes ?? [],
      passed,
      outcome: 'judged',
      tries: nextTries,
      lastTryAt: nowIso,
      ...(judgeName ? { judge: judgeName } : {}),
    }
    delete updated.reason
    delete updated.error
    delete updated.dead
    delete updated.gaveUp
    triesNow[idx] = updated
    const noteObj = {
      works: note!.works,
      weak: note!.weak,
      next: note!.next,
      verdict: note!.verdict,
      reads: note!.reads,
      fixes: note!.fixes ?? [],
      ...(isSelfPicture(work) ? { self: true } : {}),
    }
    if (pageIdx >= 0) {
      const pageNow = madeList[pageIdx]!
      madeList[pageIdx] = {
        ...pageNow,
        ...(pageNow.drawing ? {} : { drawing }),
        ...(pageNow.source && !pageNow.source.seeing ? { source: { ...pageNow.source, seeing: pageSeeing } } : {}),
        note: noteObj,
      }
      ;(state as unknown as { made?: Made[] }).made = madeList
      setPaintingFinished(state, pageNow.title || title, pageNow.at ?? t.at ?? nowIso, paintingOutcomeLine(pageNow.title || title, note!))
    } else if (passed) {
      const accepted: Made = {
        id: t.id,
        at: t.at ?? nowIso,
        kind: 'painting',
        title: t.title,
        subject: t.subject,
        drawing,
        ...(t.source ? { source: t.source.seeing ? t.source : { ...t.source, seeing: pageSeeing } } : {}),
        ...(t.subjectKey ? { subjectKey: t.subjectKey } : {}),
        ...(t.self ? { self: true } : {}),
        ...(typeof t.day === 'number' ? { day: t.day } : {}),
        ...(t.place ? { place: t.place } : {}),
        note: noteObj,
      }
      addMade(state, accepted)
    }
    if (passed) {
      if (args.madeDir) savePng(args.madeDir, t.id, drawing)
      state.picture = t.id
      const message = `You painted ${title} in the art studio. The judge read it as ${t.subject ?? title} and passed it.`
      state.activity = `painting ${t.subject ?? title} in the art studio`
      state.activityAt = nowIso
      setPaintingFinished(state, title, t.at ?? nowIso, paintingOutcomeLine(title, note!))
      state.lastResult = message
      state.last = {
        success: true,
        action: 'paint',
        message,
        changes: {
          painting: title,
          place: 'studio',
          station: 'the easel',
          accepted: true,
          reads: 'yes',
          subject: t.subject ?? title,
          attempts: nextTries,
          fromRetry: true,
        },
        observations: [`The judge saw the drawing: ${note!.works}`, `The judge named this weak point: ${note!.weak}`],
        timestamp: t.at ?? nowIso,
        secs: 60,
      }
      syncWorld(state, now, message)
    }
    state.paintPendingJudge = (state.paintPendingJudge ?? []).filter((id) => id !== t.id)
    changed = true
    log?.(
      `paint retry: ${title} judged ${note!.verdict}, reads ${note!.reads}${passed ? ' - passed' : ''} (attempt ${nextTries})`,
    )
  }

  return {
    attempted,
    judged,
    failed,
    passed: passedCount,
    dead: deadCount,
    gaveUp: gaveUpCount,
    waiting: (state.paintTries ?? []).filter(paintTryWaiting).length,
    pending: (state.paintPendingJudge ?? []).length,
    reasons,
    tryId,
    repaired: changed,
  }
}

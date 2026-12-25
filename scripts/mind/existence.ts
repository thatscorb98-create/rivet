import type { CreatureState, ExistenceBeatRecord, ExistenceBeats, JournalLine } from '../../shared/types'
import type { Soul } from '../../shared/soul'
import { localDateKey, TZ } from './apply'
import {
  chooseSubject,
  extractThing,
  paintSubjectAccepted,
  paintSubjectKey,
  sourceForSubject,
  type SubjectChoice,
  type PaintSource,
} from '../../shared/painting'
import { placeLabelOf } from '../../shared/places'
import { isActLabel } from '../../shared/words'
import { spotOf } from '../../shared/zoo'
import { journalCopiesWonder, journalHasText, retainJournal } from './journal'
import { journalHasPlanWord } from '../../shared/say'
import { meterFault } from '../../shared/meter'
import { perform } from './act'
import { enqueuePendingPainting } from './easel'

export const EXISTENCE_BEAT_MS = 30 * 60_000

export type ExistenceSlot = {
  /** local slot key, YYYY-MM-DDTHH:00 or YYYY-MM-DDTHH:30 in America/New_York */
  key: string
  /** UTC half-hour index since the epoch; parity decides the alternating kind */
  index: number
  kind: 'diary' | 'painting'
  /** the local clock label, such as 12:30 */
  label: string
  /** the UTC start of this half-hour slot */
  start: string
}

const SLOT_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** One 30-minute slot on his real America/New_York clock. */
export function existenceSlotOf(now: Date): ExistenceSlot {
  const parts = SLOT_FMT.formatToParts(now)
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '0'
  const date = `${get('year')}-${get('month')}-${get('day')}`
  const hour = String(Number(get('hour')) % 24).padStart(2, '0')
  const minute = Number(get('minute'))
  const slotMinute = minute < 30 ? '00' : '30'
  const index = Math.floor(now.getTime() / EXISTENCE_BEAT_MS)
  // Alternating kinds: even UTC half-hours paint, odd half-hours write a diary excerpt.
  // America/New_York offset is a whole number of hours, so local :00/:30 matches UTC :00/:30.
  const kind: 'diary' | 'painting' = index % 2 === 0 ? 'painting' : 'diary'
  return {
    key: `${date}T${hour}:${slotMinute}`,
    index,
    kind,
    label: `${hour}:${slotMinute}`,
    start: new Date(index * EXISTENCE_BEAT_MS).toISOString(),
  }
}

/** The one slot that may run now, or null when this slot is already handled. */
export function existenceDueSlot(state: CreatureState, now: Date): ExistenceSlot | null {
  const slot = existenceSlotOf(now)
  const store = state.existenceBeats
  if (!store) return slot
  if (store.beats?.some((b) => b && b.slot === slot.key)) return null
  const lastIndex = Number.isFinite(Number(store.lastIndex))
    ? Number(store.lastIndex)
    : Math.max(-Infinity, ...(store.beats ?? []).map((b) => Number(b?.index) || -Infinity))
  if (Number.isFinite(lastIndex) && slot.index <= lastIndex) return null
  return slot
}

/** Plain first-person words, with no question mark for Corbin and no machine text. */
const factText = (raw: unknown, max = 220): string => {
  let s = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!s) return ''
  s = s.replace(/^[\"'`“”]+|[\"'`“”]+$/g, '').replace(/^You\b/i, 'I').replace(/\byour\b/gi, 'my')
  s = s.replace(/\s+/g, ' ').trim()
  if (!s || /[?]/.test(s)) return ''
  if (/\bas an ai\b|\bplaceholder\b|\btodo\b|\blorem\b|https?:|\{|\}|\[[^\]]*\]/i.test(s)) return ''
  const first = s.split(/(?<=[.!?])\s+/)[0] ?? s
  const clean = first.replace(/[.!?]+$/g, '').replace(/["'’”]+$/g, '').trim()
  if (!clean) return ''
  return clean.slice(0, max).trim()
}

const withEnd = (s: string): string => {
  const t = s.replace(/\s+/g, ' ').trim()
  if (!t) return ''
  return /[.!]$/.test(t) ? t : `${t}.`
}

const sentenceCase = (s: string): string => (s ? `${s.charAt(0).toUpperCase()}${s.slice(1)}` : s)

const localDayOf = (state: CreatureState, now: Date): string => state.localDate || localDateKey(now)

const todayActs = (state: CreatureState, now: Date): string[] => {
  const day = localDayOf(state, now)
  const rows = [...(state.decisions ?? [])]
    .filter((d) => {
      if (!d || d.ok === false || !d.at) return false
      if (d.action === 'obey' || d.action === 'trace') return false
      const ms = Date.parse(String(d.at))
      if (!Number.isFinite(ms) || localDateKey(new Date(ms)) !== day) return false
      return true
    })
    .map((d) => factText(d.result ?? '', 150))
    .filter(Boolean)
  const seen = new Set<string>()
  const out: string[] = []
  for (let i = rows.length - 1; i >= 0 && out.length < 2; i -= 1) {
    const key = rows[i]!.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(rows[i]!)
  }
  return out.reverse()
}

const todayMade = (state: CreatureState, now: Date): string[] => {
  const day = localDayOf(state, now)
  const made = ((state as unknown as { made?: { at?: string; kind?: string; title?: string; subject?: string }[] }).made ?? [])
  const paintings = made
    .filter((m) => m && m.kind === 'painting' && m.at && localDateKey(new Date(String(m.at))) === day)
    .map((m) => factText(m.title || m.subject || '', 60))
    .filter(Boolean)
  const pages = made
    .filter((m) => m && m.kind === 'page' && m.at && localDateKey(new Date(String(m.at))) === day)
    .map((m) => factText(m.title || '', 60))
    .filter(Boolean)
  return [...paintings.slice(-1), ...pages.slice(-1)]
}

const strongestFeelingOf = (state: CreatureState): { key: string; value: number } | null => {
  const order = ['wonder', 'joy', 'calm', 'energy', 'fullness']
  const feel = (state.feelings ?? {}) as Record<string, number>
  let best: { key: string; value: number } | null = null
  for (const key of order) {
    const value = Number(feel[key])
    if (Number.isFinite(value) && (!best || value > best.value)) best = { key, value }
  }
  return best
}

/** The real facts a diary excerpt and a painting subject both read from. */
export type ReflectionFacts = {
  day: number
  name: string
  place: string
  activity: string
  acts: string[]
  madeToday: string[]
  want: string | null
  wantLine: string
  mind: string | null
  mindLine: string
  ahead: string | null
  feeling: { key: string; value: number } | null
  mood: number
  energy: number
}

/** The live purpose line, kept word for word with no rewrite. */
const exactPurpose = (raw: unknown): string =>
  String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?]+$/g, '')
    .trim()

export function reflectionFacts(state: CreatureState, now: Date, purposeWords = ''): ReflectionFacts {
  const name = factText(state.name || 'Rivet', 30) || 'Rivet'
  const place = factText(placeLabelOf(state, state.place), 60)
  const activity = factText(state.activity, 90)
  const acts = todayActs(state, now)
  const madeToday = todayMade(state, now)

  const wants = [...(state.wants ?? [])].reverse().filter((w) => w && !w.done)
  let want: string | null = null
  let wantLine = ''
  for (const w of wants) {
    const raw = factText(w.text, 140)
    if (!raw || journalHasPlanWord(raw)) continue
    want = raw
    wantLine = /^I\b/i.test(raw)
      ? sentenceCase(withEnd(raw))
      : /^(?:to|a|an|the|more|some)\b/i.test(raw)
        ? sentenceCase(withEnd(`I want ${raw}`))
        : sentenceCase(withEnd(`I want to ${raw}`))
    if (journalCopiesWonder(wantLine, state.wonders)) {
      want = null
      wantLine = ''
      continue
    }
    break
  }

  let mind: string | null = null
  let mindLine = ''
  const wonders = [...(state.wonders ?? [])]
    .reverse()
    .filter((w) => w && w.status !== 'letgo')
  for (const w of wonders) {
    const what = factText(w.what ?? w.text ?? '', 100)
    if (!what || journalHasPlanWord(what)) continue
    const line = sentenceCase(withEnd(`What stays on my mind is ${what}`))
    if (journalCopiesWonder(line, state.wonders)) continue
    mind = what
    mindLine = line
    break
  }
  if (!mindLine) {
    const thought = factText(state.thought, 140)
    if (thought && !isActLabel(thought)) {
      const line = sentenceCase(withEnd(`On my mind right now is this thought: ${thought}`))
      if (!journalCopiesWonder(line, state.wonders) && !journalHasPlanWord(line)) {
        mind = thought
        mindLine = line
      }
    }
  }

  // The ahead part always comes from the live purpose line in soul.json at the
  // moment the reflection is written. When it cannot be quoted, the line says
  // why instead of borrowing a project or aspiration.
  const purpose = exactPurpose(purposeWords)
  let ahead: string | null = null
  if (!purpose) {
    ahead = 'What is ahead of me is not said, because no purpose line is set yet.'
  } else if (journalHasPlanWord(purpose) || meterFault(purpose)) {
    ahead = 'What is ahead of me is not quoted, because the purpose line cannot be written as a plain diary sentence.'
  } else {
    const line = `What is ahead of me is this: ${purpose}.`
    ahead = journalCopiesWonder(line, state.wonders)
      ? 'What is ahead of me is not quoted, because it would copy a wonder line.'
      : sentenceCase(line)
  }

  return {
    day: Number.isFinite(Number(state.day)) ? Number(state.day) : 0,
    name,
    place,
    activity,
    acts,
    madeToday,
    want,
    wantLine,
    mind,
    mindLine,
    ahead,
    feeling: strongestFeelingOf(state),
    mood: Number.isFinite(Number(state.mood)) ? Number(state.mood) : 0,
    energy: Number.isFinite(Number(state.energy)) ? Number(state.energy) : 0,
  }
}

/** Build one real diary excerpt from the facts of the live state. */
export function buildDiaryExcerpt(
  state: CreatureState,
  now: Date,
  slot: ExistenceSlot = existenceSlotOf(now),
  purposeWords = '',
): string | null {
  const facts = reflectionFacts(state, now, purposeWords)
  const sentences: { key: string; text: string }[] = []
  const add = (key: string, text: string): void => {
    const t = withEnd(text)
    if (!t || /[?]/.test(t)) return
    if (journalCopiesWonder(t, state.wonders) || journalHasPlanWord(t)) return
    if (sentences.some((s) => s.text.toLowerCase() === t.toLowerCase())) return
    sentences.push({ key, text: sentenceCase(t) })
  }

  add(
    'who',
    `I am ${facts.name}, a small robot in my little world, and at ${slot.label} on day ${facts.day} I am looking at my own day`,
  )

  if (facts.acts.length) {
    const [a, b] = facts.acts
    const line = b ? `Today ${a}, and ${b}` : `Today ${a}`
    add('did', line)
  } else if (facts.madeToday.length) {
    add('did', `Today I made ${facts.madeToday.join(' and ')}`)
  }

  if (facts.place && facts.activity) add('place', `Right now I am at ${facts.place} and ${facts.activity}`)
  else if (facts.place) add('place', `Right now I am at ${facts.place}`)

  if (facts.wantLine) add('want', facts.wantLine)
  if (facts.mindLine) add('mind', facts.mindLine)

  if (facts.feeling) {
    add('feel', `Right now ${facts.feeling.key} is the strongest of what I feel`)
  } else {
    add('feel', 'Right now I feel steady, with no one feeling stronger than the rest')
  }

  if (facts.ahead) add('ahead', facts.ahead)

  // Keep 3 to 6 sentences; place is the first optional sentence to drop.
  while (sentences.length > 6) {
    const idx = sentences.findIndex((s) => s.key === 'place')
    if (idx >= 0) sentences.splice(idx, 1)
    else if (sentences.length > 6) sentences.pop()
  }
  if (sentences.length < 3) return null
  const text = sentences.map((s) => s.text).join(' ')
  if (diaryExcerptFault(text, state)) return null
  return text
}

/** Every reason a diary excerpt is not safe to store, or empty when it is good. */
export function diaryExcerptFault(raw: unknown, state?: CreatureState): string {
  const text = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return 'empty diary excerpt'
  if (/[?]/.test(text)) return 'diary excerpt asks a question'
  if (/[{}[\]`]|https?:/i.test(text)) return 'diary excerpt holds machine text'
  if (/\bas an ai\b|\bplaceholder\b|\btodo\b|\blorem ipsum\b|\bxxx\b/i.test(text)) return 'diary excerpt holds a placeholder'
  if (meterFault(text)) return 'diary excerpt reads like a meter'
  if (!/^[A-Z]/.test(text) || !/[.!]$/.test(text)) return 'diary excerpt is not whole sentences'
  if (!/\bI\b|\bmy\b/.test(text)) return 'diary excerpt is not first person'
  if (journalHasPlanWord(text)) return 'diary excerpt holds a plan word'
  if (state && journalCopiesWonder(text, state.wonders)) return 'diary excerpt copies a wonder line'
  if (state && journalHasText(state.journal, text)) return 'diary excerpt repeats a journal line'
  if (state && (state.journal ?? []).slice(-3).some((j) => String(j?.text ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim() === text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()))
    return 'diary excerpt repeats one of the last three journal lines'
  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? []
  if (sentences.length < 3 || sentences.length > 6) return `diary excerpt has ${sentences.length} sentences`
  const leftover = text.replace(/[^.!?]+[.!?]+/g, '').trim()
  if (leftover) return 'diary excerpt has a fragment without an end mark'
  for (const sent of sentences) {
    if (!/^[A-Z]/.test(sent.trim())) return 'a diary sentence has no capital'
    if (sent.trim().split(/\s+/).filter(Boolean).length < 3) return 'a diary sentence is too short'
  }
  return ''
}

/** Pick one real subject for the painting beat from the same reflection facts. */
export function reflectionSubject(
  state: CreatureState,
  soul: Soul,
  now: Date,
  slot: ExistenceSlot = existenceSlotOf(now),
): SubjectChoice | null {
  type PaintRow = { at?: string; kind?: string; source?: { subject?: string; why?: string }; subject?: string; title?: string; note?: { reads?: string; verdict?: string; next?: string } }
  const allPaintings = (((state as unknown as { made?: PaintRow[] }).made ?? []) as PaintRow[]).filter((m) => m && m.kind === 'painting')
  const recent = allPaintings.slice(-8)
  const recentKeys = new Set(
    recent.map((m) => paintSubjectKey(String(m.source?.subject ?? m.subject ?? m.title ?? ''))).filter(Boolean),
  )
  const tried = new Set<string>()
  const tryLine = (lineRaw: string, shelf: PaintSource['shelf']): SubjectChoice | null => {
    const line = factText(lineRaw, 180)
    if (!line || journalHasPlanWord(line)) return null
    const thing = extractThing(line, state, { preferWorld: true, verbs: true })
    if (!thing) return null
    const phrase = paintSubjectAccepted(thing, 5)
    if (!phrase) return null
    if (/\b(?:understand|means?|what|how|why|whether|become|reveal|situation|something|anything)\b/i.test(phrase)) return null
    const key = paintSubjectKey(phrase)
    if (!key || tried.has(key) || recentKeys.has(key)) return null
    tried.add(key)
    const base = sourceForSubject(state, soul, phrase)
    const subject = paintSubjectAccepted(base.subject, 5)
    if (!subject) return null
    const subjectKey = paintSubjectKey(subject)
    if (!subjectKey || recentKeys.has(subjectKey)) return null
    return {
      ...base,
      shelf,
      words: line,
      why: `from my reflection at ${slot.label}`,
      subject,
      imagined: base.imagined,
    }
  }

  // A subject that was stopped by a blind miss on an earlier day comes back
  // on the new day for one fresh try with its better plan.
  const today = now.toISOString().slice(0, 10)
  const earlierStops = [...((state as unknown as { paintStops?: { subject?: string; date?: string; misses?: number }[] }).paintStops ?? [])]
    .filter((p) => p && p.date && p.date !== today && p.subject)
    .sort((a, b) => Math.max(0, Number(b.misses ?? 0)) - Math.max(0, Number(a.misses ?? 0)) || String(b.date).localeCompare(String(a.date)) || String(b.subject).localeCompare(String(a.subject)))
  // The latest sky try failed and its judge next line asks for stars. Draw that
  // next try before the other stopped subjects, even if the stop list shifted.
  const skyStop = earlierStops.find((p) => paintSubjectKey(String(p.subject ?? '')) === 'sky')
  const skyLatest = [...allPaintings].reverse().find((m) => paintSubjectKey(String(m.source?.subject ?? m.subject ?? m.title ?? '')) === 'sky')
  const skyFailed = Boolean(skyLatest?.note) && !(skyLatest?.note?.reads === 'yes' && skyLatest?.note?.verdict !== 'failed')
  const skyRetryMark = /back for a better try/i.test(String(skyLatest?.source?.why ?? ''))
  if (skyStop && skyFailed && skyRetryMark && /\b(?:stars?|points?|dots?)\b/i.test(String(skyLatest?.note?.next ?? ''))) {
    const base = sourceForSubject(state, soul, 'the sky')
    const accepted = paintSubjectAccepted(base.subject, 5)
    if (accepted) {
      tried.add('sky')
      return {
        ...base,
        shelf: base.shelf,
        words: factText(base.words, 180) || 'the sky',
        why: `back for a better try after the blind guess missed it on ${skyStop.date}`,
        subject: accepted,
        imagined: base.imagined,
      }
    }
  }
  const retriedFailed: { stop: { subject?: string; date?: string }; key: string; at: string; newPart: boolean }[] = []
  for (const stop of earlierStops) {
    const subject = paintSubjectAccepted(String(stop.subject ?? ''), 5)
    const key = paintSubjectKey(subject)
    if (!subject || !key || tried.has(key)) continue
    const latest = [...allPaintings].reverse().find((m) => paintSubjectKey(String(m.source?.subject ?? m.subject ?? m.title ?? '')) === key)
    const latestAt = String(latest?.at ?? '')
    const triedToday = latestAt.slice(0, 10) === today
    const failed = Boolean(latest?.note) && !(latest?.note?.reads === 'yes' && latest?.note?.verdict !== 'failed')
    const retryMark = /back for a better try/i.test(String(latest?.source?.why ?? ''))
    // A stop already retried today is not repeated, unless that retry failed:
    // the failed retries then take turns, oldest failed painting first, so the
    // judge's next line for that subject is followed on its retry.
    if (triedToday) {
      if (failed && retryMark) {
        // A judge next line that asks for a new part (such as stars) comes first,
        // and the oldest failed painting wins among the rest.
        const newPart = /\b(?:stars?|points?|dots?)\b/i.test(String(latest?.note?.next ?? ''))
        retriedFailed.push({ stop, key, at: latestAt, newPart })
      }
      continue
    }
    if (recentKeys.has(key)) continue
    const base = sourceForSubject(state, soul, subject)
    const accepted = paintSubjectAccepted(base.subject, 5)
    const acceptedKey = paintSubjectKey(accepted)
    if (!accepted || !acceptedKey || recentKeys.has(acceptedKey)) continue
    tried.add(key)
    return {
      ...base,
      shelf: base.shelf,
      words: factText(base.words, 180) || subject,
      why: `back for a better try after the blind guess missed it on ${stop.date}`,
      subject: accepted,
      imagined: base.imagined,
    }
  }
  retriedFailed.sort((a, b) => Number(b.newPart) - Number(a.newPart) || a.at.localeCompare(b.at) || a.key.localeCompare(b.key))
  for (const { stop, key } of retriedFailed) {
    if (tried.has(key)) continue
    const subject = paintSubjectAccepted(String(stop.subject ?? ''), 5)
    const base = sourceForSubject(state, soul, subject)
    const accepted = paintSubjectAccepted(base.subject, 5)
    if (!accepted) continue
    tried.add(key)
    return {
      ...base,
      shelf: base.shelf,
      words: factText(base.words, 180) || subject,
      why: `back for a better try after the blind guess missed it on ${stop.date}`,
      subject: accepted,
      imagined: base.imagined,
    }
  }

  const wants = [...(state.wants ?? [])].reverse().filter((w) => w && !w.done)
  for (const w of wants) {
    const got = tryLine(String(w.text ?? ''), 'want')
    if (got) return got
  }
  if (state.project && state.project.status !== 'done' && state.project.status !== 'dropped') {
    const got = tryLine(String(state.project.name ?? ''), 'own')
    if (got) return got
  }
  const wonders = [...(state.wonders ?? [])].reverse().filter((w) => w && w.status !== 'letgo')
  for (const w of wonders) {
    const got = tryLine(String(w.what ?? w.text ?? ''), 'wonder')
    if (got) return got
  }
  const asps = [...(state.aspirations ?? [])].reverse().filter((a) => a && a.alive !== false)
  for (const a of asps) {
    const got = tryLine(String(a.words ?? ''), 'thought')
    if (got) return got
  }
  const thoughtLine = factText(state.thought, 140)
  if (thoughtLine && !isActLabel(thoughtLine)) {
    const got = tryLine(thoughtLine, 'thought')
    if (got) return got
  }
  // Fall back to his real inner shelves; it is still from his life, never random shapes.
  const chosen = chooseSubject(state, soul, now)
  if (!chosen?.subject) return null
  const subject = paintSubjectAccepted(chosen.subject, 5)
  if (!subject) return null
  if (recentKeys.has(paintSubjectKey(subject))) return null
  return { ...chosen, subject, words: factText(chosen.words, 180) || chosen.words }
}

const ensureBeats = (state: CreatureState): ExistenceBeats => {
  if (!state.existenceBeats || state.existenceBeats.version !== 1 || !Array.isArray(state.existenceBeats.beats)) {
    state.existenceBeats = { version: 1, beats: [] }
  }
  return state.existenceBeats
}

const recordBeat = (state: CreatureState, slot: ExistenceSlot, record: ExistenceBeatRecord): void => {
  const store = ensureBeats(state)
  store.lastSlot = slot.key
  store.lastIndex = slot.index
  store.beats = [...(store.beats ?? []).filter((b) => b && b.slot !== slot.key), record].slice(-96)
}

export type ExistenceBeatResult = {
  ran: boolean
  changed: boolean
  kind?: 'diary' | 'painting'
  slot?: string
  status?: 'done' | 'failed'
  reason?: string
  beat?: ExistenceBeatRecord
  journalAt?: string
  paintingId?: string
  subject?: string
}

/**
 * Run one 30-minute existence beat: a diary excerpt or a real queued painting.
 *
 * The slot key makes this idempotent: a double tick on the same slot does nothing,
 * and after a long outage only the current slot runs (old slots are skipped).
 */
export async function runExistenceBeat(args: {
  state: CreatureState
  soul?: Soul
  now: Date
  madeDir: string
  slot?: ExistenceSlot
  /** test hook: write the diary text; a null or bad line stores no journal row */
  writeDiary?: (facts: ReflectionFacts, state: CreatureState, now: Date, slot: ExistenceSlot) => string | null | Promise<string | null>
  log?: (line: string) => void
}): Promise<ExistenceBeatResult> {
  const { state, soul, now, madeDir } = args
  const slot = args.slot ?? existenceDueSlot(state, now)
  if (!slot) return { ran: false, changed: false, reason: 'this slot already ran' }
  if (args.slot && state.existenceBeats?.beats?.some((b) => b && b.slot === slot.key)) {
    return { ran: false, changed: false, reason: 'this slot already ran' }
  }
  const fail = (reason: string): ExistenceBeatResult => {
    const beat: ExistenceBeatRecord = { slot: slot.key, index: slot.index, kind: slot.kind, at: now.toISOString(), status: 'failed', reason }
    recordBeat(state, slot, beat)
    args.log?.(`existence beat ${slot.kind} ${slot.key} failed: ${reason}`)
    return { ran: true, changed: true, kind: slot.kind, slot: slot.key, status: 'failed', reason, beat }
  }

  if (slot.kind === 'diary') {
    const purposeWords = String(soul?.memory?.purpose?.words ?? '')
    const facts = reflectionFacts(state, now, purposeWords)
    let raw: string | null = null
    try {
      raw = args.writeDiary ? await args.writeDiary(facts, state, now, slot) : buildDiaryExcerpt(state, now, slot, purposeWords)
    } catch (err) {
      return fail(String((err as Error)?.message ?? err).slice(0, 120) || 'the diary writer failed')
    }
    const text = String(raw ?? '').replace(/\s+/g, ' ').trim()
    if (!text) return fail('the diary writer gave no words')
    const fault = diaryExcerptFault(text, state)
    if (fault) return fail(fault)
    const entry: JournalLine = {
      at: now.toISOString(),
      day: state.day,
      block: `reflection at ${slot.label}`,
      text,
      source: 'own',
    }
    state.journal = retainJournal([...(state.journal ?? []), entry], state)
    const beat: ExistenceBeatRecord = {
      slot: slot.key,
      index: slot.index,
      kind: 'diary',
      at: now.toISOString(),
      status: 'done',
      journalAt: entry.at,
    }
    recordBeat(state, slot, beat)
    args.log?.(`existence beat diary ${slot.key}: ${text.slice(0, 120)}`)
    return { ran: true, changed: true, kind: 'diary', slot: slot.key, status: 'done', beat, journalAt: entry.at }
  }

  // Painting beat: choose a real subject from the reflection, stage the real drawing,
  // then put it in the real paint queue as unjudged. No verdict is made up.
  const choice = soul ? reflectionSubject(state, soul, now, slot) : null
  if (!choice || !soul) return fail('the reflection gave no real subject for a painting')
  const trial = JSON.parse(JSON.stringify(state)) as CreatureState
  // The easel is in the art studio; the painting beat stands him at the real easel spot.
  const spot = spotOf('studio')
  trial.place = 'studio'
  trial.spot = { x: spot.x, z: spot.z }
  trial.indoors = true
  trial.sitting = null
  const source: SubjectChoice = {
    ...choice,
    subject: paintSubjectAccepted(choice.subject, 5) || choice.subject,
  }
  const res = perform({
    state: trial,
    soul,
    action: 'paint',
    params: { subject: source.subject, paintSource: JSON.stringify(source) },
    now,
    madeDir,
    secs: 60,
    stagePaint: true,
  })
  if (!res.success || res.changes?.pending !== true || !trial.paintPending?.drawing) {
    return fail(res.success ? 'the easel gave no drawing' : res.message.slice(0, 140) || 'the easel refused the paint')
  }
  const queued = enqueuePendingPainting(trial, now, args.log)
  const item = queued.queued
  if (!item) return fail('the real paint queue did not take the drawing')
  Object.assign(state, trial)
  const beat: ExistenceBeatRecord = {
    slot: slot.key,
    index: slot.index,
    kind: 'painting',
    at: now.toISOString(),
    status: 'done',
    paintingId: item.id,
    subject: item.subject ?? source.subject,
  }
  recordBeat(state, slot, beat)
  args.log?.(`existence beat painting ${slot.key}: queued ${beat.subject} (${beat.paintingId})`)
  return {
    ran: true,
    changed: true,
    kind: 'painting',
    slot: slot.key,
    status: 'done',
    beat,
    paintingId: item.id,
    subject: beat.subject,
  }
}

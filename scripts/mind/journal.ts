import { sameSentence } from './decide'
import { localDateKey, localHour } from './apply'
import { openPartSentence, planWindowOfTime } from './dayplan'
import { journalHasPlanWord, plainJournalText, plainPartWhat } from '../../shared/say'

/**
 * What goes in his journal for this block.
 *
 * The entry comes from the memory writer, as a whole sentence with a capital.
 * A lowercase fragment is never kept: it falls back to the day's plain summary
 * sentence. One entry is kept per part of the day, and never the same text
 * twice. His spoken line is on the page as his line, so the entry leaves it
 * out when the writer's paragraph repeats it.
 */

export type JournalEntry = { text: string; source: 'glm' | 'own'; note: string }

type JournalLike = {
  at?: string
  block?: string
  day?: number
  text?: string
  source?: string
}

type PlanLike = {
  startedAt?: string
  endsAt?: string
  goal?: string
  parts?: { startHour?: number; endHour?: number; what?: string }[]
} | null

type JournalState = {
  journal?: JournalLike[]
  plan?: PlanLike
  hour?: number
  localDate?: string
  day?: number
}

const flat = (text: string): string => text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

/** True for a whole sentence with a capital and a proper end mark, not a fragment. */
export function journalSentenceGood(raw: unknown): boolean {
  const line = plainJournalText(raw)
  if (!line) return false
  if (!/^[A-Z]/.test(line)) return false
  if (!/[.!?]$/.test(line)) return false
  return line.split(/\s+/).filter(Boolean).length >= 4
}

/** The day's plain summary sentence, used when the memory writer gives only a fragment. */
export function daySummarySentence(state: JournalState): string {
  const hour = Number.isFinite(state.hour) ? Number(state.hour) : undefined
  const raw = openPartSentence(state.plan as never, hour) || String(state.plan?.goal ?? '')
  const goal = plainPartWhat(raw).replace(/[.!?]+$/g, '').trim()
  if (!goal) return 'I kept to my day in the yard and did what I could.'
  if (/^I\b/i.test(goal)) {
    const line = goal[0]!.toUpperCase() + goal.slice(1)
    return /[.!?]$/.test(line) ? line : `${line}.`
  }
  return `Today I set out to ${goal[0]!.toLowerCase() + goal.slice(1)}.`
}

/** The plan window a journal line belongs to, on the owner's clock. */
export const journalWindowOf = (at: string): string => {
  const ms = Date.parse(String(at ?? ''))
  if (!Number.isFinite(ms)) return ''
  return `${localDateKey(new Date(ms))}|${planWindowOfTime(at).at}`
}

/** The real day part a journal time belongs to, from its local clock hour. */
export function journalPartOf(state: { plan?: PlanLike }, at: string): string {
  const ms = Date.parse(String(at ?? ''))
  if (!Number.isFinite(ms)) return ''
  const day = localDateKey(new Date(ms))
  const hour = localHour(new Date(ms))
  const parts = state.plan?.parts ?? []
  const part = parts.find(
    (p) =>
      p &&
      Number.isFinite(Number(p.startHour)) &&
      Number.isFinite(Number(p.endHour)) &&
      hour >= Number(p.startHour) &&
      hour < Number(p.endHour),
  )
  if (part) return `${day}|part:${Number(part.startHour)}-${Number(part.endHour)}`
  return `${day}|win:${planWindowOfTime(at).at}`
}

/** True when the journal already says this line (word for word, plain). */
export function journalHasText(journal: { text?: string }[] | undefined, text: string): boolean {
  const key = flat(text)
  if (!key) return false
  return (journal ?? []).some((j) => flat(String(j?.text ?? '')) === key)
}

/**
 * True when the journal already has an entry in this five-minute block window
 * or in the same real part of the day.
 */
export function journalHasBlockEntry(
  state: {
    journal?: { at?: string; text?: string }[]
    plan?: { startedAt?: string; endsAt?: string; parts?: NonNullable<PlanLike>['parts'] } | null
  },
  at: string,
): boolean {
  const start = Date.parse(String(state.plan?.startedAt ?? ''))
  const end = Date.parse(String(state.plan?.endsAt ?? ''))
  if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
    const inBlock = (state.journal ?? []).some((j) => {
      const when = Date.parse(String(j?.at ?? ''))
      return Number.isFinite(when) && when >= start && when <= end
    })
    if (inBlock) return true
  }
  const partKey = journalPartOf(state, at)
  if (!partKey) return false
  return (state.journal ?? []).some((j) => journalPartOf(state, String(j?.at ?? '')) === partKey)
}

/** One journal entry per part of the day, a full sentence, and never the same text twice. */
export function journalEntryAllowed(
  state: { journal?: { at?: string; text?: string }[]; plan?: { startedAt?: string; endsAt?: string; parts?: NonNullable<PlanLike>['parts'] } | null },
  text: string,
  at: string,
): boolean {
  if (!String(text ?? '').trim()) return false
  if (journalHasPlanWord(text)) return false
  if (!journalSentenceGood(text)) return false
  if (journalHasText(state.journal, text)) return false
  if (journalHasBlockEntry(state, at)) return false
  return true
}

/**
 * Repair the stored page at tick start: remove duplicate entries and entries
 * in the same part, and replace any lowercase fragment with the day's plain
 * summary sentence. Keeps the newest entry in each part.
 */
export function tidyJournal(state: JournalState): string[] {
  const list = Array.isArray(state.journal) ? state.journal : []
  const seenText = new Set<string>()
  const seenPart = new Set<string>()
  const keptReversed: JournalLike[] = []
  const changes: string[] = []
  const summary = daySummarySentence(state)
  const fallbackSummary = journalSentenceGood(summary) ? summary : 'I kept to my day in the yard and did what I could.'
  for (const entry of [...list].reverse()) {
    if (!entry || typeof entry.text !== 'string') {
      changes.push('dropped empty journal line')
      continue
    }
    const rawText = entry.text
    let text = plainJournalText(rawText)
    if (!text) {
      changes.push('dropped empty journal line')
      continue
    }
    if (text !== rawText) changes.push(`diary words: ${text.slice(0, 80)}`)
    const block = typeof entry.block === 'string' ? plainJournalText(entry.block) : entry.block
    const partKey = journalPartOf(state, String(entry.at ?? ''))
    const key = flat(text)
    if (!key || seenText.has(key) || (partKey && seenPart.has(partKey))) {
      changes.push(`dropped duplicate journal line "${text.slice(0, 60)}"`)
      continue
    }
    if (!journalSentenceGood(text)) {
      text = fallbackSummary
      changes.push(`journal fragment replaced with day summary: ${text.slice(0, 80)}`)
    }
    if (text !== entry.text) entry.text = text
    if (typeof entry.block === 'string' && block !== entry.block) {
      entry.block = block
      changes.push(`diary note name: ${String(block ?? '').slice(0, 60)}`)
    }
    if (entry.source !== 'glm' && entry.source !== 'own') {
      entry.source = 'own'
      changes.push(`diary source marked own: ${text.slice(0, 60)}`)
    }
    seenText.add(flat(text))
    if (partKey) seenPart.add(partKey)
    keptReversed.push(entry)
  }
  if (changes.length) state.journal = keptReversed.reverse()
  return changes
}

/** The sentences of a paragraph, each with its own end mark. */
const sentences = (text: string): string[] =>
  (text.match(/[^.!?]+[.!?]*/g) ?? []).map((s) => s.trim()).filter(Boolean)

const MIN_OWN = 60

export function entryFor(args: {
  /** the paragraph the memory writer gave, or null when it gave nothing */
  prose: string | null
  /** his own last thought or spoken line, for the legacy fallback */
  own: string | null
  /** the last full journal entry, to see if this one repeats it */
  lastProse: string | null
  /** what he said out loud this block */
  say: string
  /** the day's plain summary sentence, the fallback for fragments and quiet writers */
  summary?: string | null
}): JournalEntry | null {
  const prose = plainJournalText(args.prose ?? '')
  const own = plainJournalText(args.own ?? '')
  const say = flat(args.say)
  const summary = plainJournalText(args.summary ?? '')
  const summaryLine = journalSentenceGood(summary) ? summary : 'I kept to my day in the yard and did what I could.'
  const hasSummary = args.summary !== undefined

  if (prose) {
    const again = args.lastProse ? sameSentence(prose, args.lastProse) : false
    // the entry is not allowed to say his spoken line again
    const kept = say.length > 24 ? sentences(prose).filter((s) => !flat(s).includes(say)) : sentences(prose)
    const text = kept.join(' ').trim()
    const dropped = kept.length < sentences(prose).length
    if (text.length >= MIN_OWN && journalSentenceGood(text)) {
      return {
        text: text.slice(0, 400),
        source: 'glm',
        note: dropped ? 'his spoken line was left out of it' : again ? 'close to the last entry, kept' : '',
      }
    }
    if (hasSummary) {
      return {
        text: summaryLine.slice(0, 400),
        source: 'own',
        note: 'the memory writer gave no full sentence, so the day summary goes in',
      }
    }
    // too little is left: his own thought, when it is a different sentence
    if (own && flat(own) !== say && own.length > 24) {
      return { text: own.slice(0, 400), source: 'own', note: 'the prose only said what he had already said, so these are his own words' }
    }
    if (text && journalSentenceGood(text)) return { text: text.slice(0, 400), source: 'glm', note: 'his spoken line was left out of it' }
  }

  if (hasSummary) {
    return {
      text: summaryLine.slice(0, 400),
      source: 'own',
      note: 'no full prose came back, so the day summary goes in',
    }
  }
  if (!own) return null
  return { text: own.slice(0, 400), source: 'own', note: 'no prose came back, so these are his own words' }
}

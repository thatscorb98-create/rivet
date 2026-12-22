import { sameSentence } from './decide'
import { localDateKey, localHour } from './apply'
import { openPartSentence, planWindowOfTime } from './dayplan'
import { journalLineFromActs } from './pages'
import { journalHasPlanWord, plainActPhrase, plainJournalText, plainPartWhat } from '../../shared/say'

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
  decisions?: { at?: string; action?: string; params?: Record<string, string>; place?: string; changes?: { place?: string }; ok?: boolean }[]
  wonders?: { text?: string; what?: string }[]
}

const flat = (text: string): string => text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

/**
 * True when a journal line copies a wonder line: the fixed frame, a wonder
 * sentence from the list, or the same words as one of his wonders.
 */
export function journalCopiesWonder(text: string, wonders?: { text?: string; what?: string }[]): boolean {
  const line = String(text ?? '').replace(/\s+/g, ' ').trim()
  const key = flat(line)
  if (!key) return false
  if (/^(?:I\s+wonder\s+about|I\s+am\s+curious\s+about|I\s+keep\s+thinking\s+about)\b/i.test(line)) return true
  for (const w of wonders ?? []) {
    if (!w) continue
    const wText = flat(String(w.text ?? ''))
    const wWhat = flat(String(w.what ?? '').replace(/^(?:the|a|an)\s+/i, ''))
    if (wText && (key === wText || key === `i wonder about ${wText}` || key === `i wonder about ${wWhat}`)) return true
    if (wWhat && key === `i wonder about ${wWhat}`) return true
    if (wText && wText.length > 12 && (key.includes(wText) || wText.includes(key))) return true
  }
  return false
}

/** True for a whole sentence with a capital and a proper end mark, not a fragment. */
export function journalSentenceGood(raw: unknown): boolean {
  const line = plainJournalText(raw)
  if (!line) return false
  if (!/^[A-Z]/.test(line)) return false
  if (!/[.!?]$/.test(line)) return false
  // a thin intention is not a result: the page says what he really did
  if (/^(?:Today\s+)?I\s+set\s+out\s+to\b/i.test(line)) return false
  // a wonder line is not a diary line: say what he did or saw that day
  if (journalCopiesWonder(line)) return false
  return line.split(/\s+/).filter(Boolean).length >= 4
}

/**
 * The day's plain summary sentence, used when the memory writer gives only a
 * fragment or a thin intention. It names the real acts of the part he is in,
 * in his own act words, so the journal says what he really did.
 */
export function daySummarySentence(state: JournalState): string {
  const hour = Number.isFinite(state.hour) ? Number(state.hour) : undefined
  const day = state.localDate || ''
  const parts = state.plan?.parts ?? []
  const part = hour !== undefined ? parts.find((p) => p && Number.isFinite(Number(p.startHour)) && Number.isFinite(Number(p.endHour)) && hour >= Number(p.startHour) && hour < Number(p.endHour)) : undefined
  const start = part && Number.isFinite(Number(part.startHour)) ? Number(part.startHour) : undefined
  const end = part && Number.isFinite(Number(part.endHour)) ? Number(part.endHour) : undefined
  const seen = new Set<string>()
  const phrases: string[] = []
  const list = (state.decisions ?? []).filter((d) => {
    if (!d || !d.action || d.ok === false || d.action === 'obey') return false
    const at = Date.parse(String(d.at ?? ''))
    if (!Number.isFinite(at)) return false
    if (day && localDateKey(new Date(at)) !== day) return false
    if (start !== undefined && end !== undefined) {
      const h = localHour(new Date(at))
      if (!(h >= start && h < end)) return false
    }
    return true
  })
  for (const d of list.slice(-12)) {
    const place = String(d.place ?? d.changes?.place ?? '')
    const phrase = plainActPhrase(d.action, d.params ?? {}, place)
    const key = flat(phrase)
    if (!phrase || seen.has(key)) continue
    seen.add(key)
    phrases.push(phrase)
    if (phrases.length >= 4) break
  }
  if (phrases.length) {
    const joined = phrases.length === 1 ? phrases[0] : `${phrases.slice(0, -1).join(', ')} and ${phrases[phrases.length - 1]}`
    const line = plainJournalText(`Today I ${joined}.`)
    if (journalSentenceGood(line)) return line
  }
  const raw = openPartSentence(state.plan as never, hour) || String(state.plan?.goal ?? '')
  const goal = plainPartWhat(raw).replace(/[.!?]+$/g, '').trim()
  if (!goal) {
    const last = state.decisions?.slice().reverse().find((d) => d && d.action && d.ok !== false && d.action !== 'obey')
    const line = last ? `Today I ${plainActPhrase(last.action, last.params ?? {}, String(last.place ?? last.changes?.place ?? ''))}.` : 'I kept to my day in the yard and did what I could.'
    const clean = plainJournalText(line)
    return journalSentenceGood(clean) ? clean : 'I kept to my day in the yard and did what I could.'
  }
  if (/^I\b/i.test(goal)) {
    const line = goal[0]!.toUpperCase() + goal.slice(1)
    return /[.!?]$/.test(line) ? line : `${line}.`
  }
  return `Today I worked on this: ${goal[0]!.toLowerCase() + goal.slice(1)}.`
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

/** True when a journal line claims a reading and no real readable lookup exists. */
export function journalClaimsMissedRead(
  state: { lookups?: { fallback?: boolean; lines?: string[] }[] },
  text: string,
): boolean {
  if (!/\b(?:looked up|look up|read that|read about|track listing|cast recording)\b/i.test(String(text ?? ''))) return false
  return !(state.lookups ?? []).some((l) => l && !l.fallback && (l.lines ?? []).length > 0)
}

/** One journal entry per part of the day, a full sentence, and never the same text twice. */
export function journalEntryAllowed(
  state: {
    journal?: { at?: string; text?: string }[]
    plan?: { startedAt?: string; endsAt?: string; parts?: NonNullable<PlanLike>['parts'] } | null
    wonders?: { text?: string; what?: string }[]
  },
  text: string,
  at: string,
): boolean {
  if (!String(text ?? '').trim()) return false
  if (journalHasPlanWord(text)) return false
  if (journalCopiesWonder(text, state.wonders)) return false
  if (!journalSentenceGood(text)) return false
  if (journalHasText(state.journal, text)) return false
  if (journalHasBlockEntry(state, at)) return false
  return true
}

/** When a part's window has closed with no journal entry, write one from its real acts. */
export function repairMissingJournal(state: JournalState, now: Date = new Date()): string[] {
  const changes: string[] = []
  const plan = state.plan
  if (!plan?.parts?.length) return changes
  const hour = Number.isFinite(state.hour) ? Number(state.hour) : localHour(now)
  const dayKey = state.localDate || localDateKey(now)
  const decisions = state.decisions ?? []
  for (const part of plan.parts) {
    if (!part || !part.what) continue
    const start = Number(part.startHour)
    const end = Number(part.endHour)
    if (!Number.isFinite(start) || !Number.isFinite(end) || hour < end) continue
    if ((part as { status?: string }).status === 'dropped') continue
    const whatKey = flat(plainPartWhat(part.what))
    const list = Array.isArray(state.journal) ? state.journal : []
    const hasEntry = list.some((j) => {
      const when = Date.parse(String(j?.at ?? ''))
      if (!Number.isFinite(when)) return false
      const h = localHour(new Date(when))
      if (!(h >= start && h < end)) return false
      const blockKey = flat(plainPartWhat(j?.block ?? ''))
      return !blockKey || blockKey === whatKey
    })
    if (hasEntry) continue
    const actsIn = decisions.filter((d) => {
      if (!d || !d.action || d.ok === false) return false
      if (d.action === 'lookup' && ((d as unknown as { changes?: Record<string, unknown> }).changes)?.fallback === true) return false
      const when = Date.parse(String(d.at ?? ''))
      if (!Number.isFinite(when)) return false
      if (localDateKey(new Date(when)) !== dayKey) return false
      const h = localHour(new Date(when))
      return h >= start && h < end && d.action !== 'obey'
    })
    if (!actsIn.length) continue
    const seen = new Set<string>()
    const phrases: string[] = []
    let lastAt = ''
    for (const d of actsIn.slice(-12)) {
      lastAt = String(d.at ?? lastAt)
      const phrase = plainActPhrase(d.action, d.params ?? {}, d.place ?? '')
      const key = flat(phrase)
      if (!phrase || seen.has(key)) continue
      seen.add(key)
      phrases.push(phrase)
      if (phrases.length >= 4) break
    }
    if (!phrases.length) continue
    const label = String((part as { at?: string }).at ?? '').trim() || 'this time'
    const proseActs = actsIn.slice(-12).map((d) => ({
      at: String(d.at ?? ''),
      action: String(d.action ?? ''),
      place: String(d.place ?? d.changes?.place ?? ''),
      params: (d.params ?? {}) as Record<string, unknown>,
    }))
    let text = journalLineFromActs(proseActs, { wonders: state.wonders ?? [] })
    if (!journalSentenceGood(text) || journalHasPlanWord(text)) {
      text = plainJournalText(`In the ${label} I ${phrases.length === 1 ? phrases[0] : `${phrases.slice(0, -1).join(', ')} and ${phrases[phrases.length - 1]}`}.`)
    }
    if (!journalSentenceGood(text) || journalHasPlanWord(text)) {
      text = daySummarySentence({ ...state, plan: { ...plan, goal: part.what } })
    }
    if (!journalSentenceGood(text)) text = 'I did what I could with the time and kept close to my own day.'
    if (journalHasText(list, text)) continue
    const at = lastAt || now.toISOString()
    state.journal = [...list, { at, day: state.day ?? 0, block: plainPartWhat(part.what), text, source: 'own' }].slice(-24)
    changes.push(`wrote a journal line for the closed ${label} part from its real acts`)
  }
  return changes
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
  const seenBlock = new Set<string>()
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
    const blockKey = flat(String(block ?? ''))
    const key = flat(text)
    if (!key || seenText.has(key) || (partKey && seenPart.has(partKey)) || (blockKey && seenBlock.has(blockKey))) {
      changes.push(`dropped duplicate journal line "${text.slice(0, 60)}"`)
      continue
    }
    if (journalCopiesWonder(text, state.wonders)) {
      const when = Date.parse(String(entry.at ?? ''))
      const hour = Number.isFinite(when) ? localHour(new Date(when)) : Number(state.hour)
      let dayLine = daySummarySentence({ ...state, hour })
      if (!journalSentenceGood(dayLine) || journalCopiesWonder(dayLine, state.wonders)) dayLine = fallbackSummary
      if (journalCopiesWonder(dayLine, state.wonders)) dayLine = 'I kept to my day in the yard and did what I could.'
      text = dayLine
      changes.push(`journal wonder line replaced with day line: ${text.slice(0, 80)}`)
    } else if (!journalSentenceGood(text)) {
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
    if (blockKey) seenBlock.add(blockKey)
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
  /** his stored wonders, so a journal line never copies one */
  wonders?: { text?: string; what?: string }[]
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
    if (text.length >= MIN_OWN && journalSentenceGood(text) && !journalCopiesWonder(text, args.wonders)) {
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

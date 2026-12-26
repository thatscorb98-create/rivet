/**
 * The things Rivet asks Corbin for that are not in his world yet.
 *
 * These are the real asks he put to Corbin in the chat, in his own words:
 * a new activity, a change to his code, a better way to talk with Corbin, or
 * a thing in his world. Corbin answers them in the chat, in his own words.
 *
 * Rules:
 * - only a real ask is kept: one plain question, one short sentence, in his
 *   own words, the same rule the chat already uses;
 * - two states only: open and answered;
 * - an answer is kept exactly as Corbin wrote it and closes the ask once;
 * - an empty answer never closes an ask;
 * - a stale open copy is repaired from the answer that already exists in
 *   state, and one ask is never listed twice.
 *
 * Pure code: no model call and no network call.
 */

export type AskAbout = 'activity' | 'code' | 'talk' | 'world'
export type AskStatus = 'open' | 'answered' | 'closed'

/** A chat question with no answer for this long stops waiting on Corbin. */
export const ASK_WAIT_MAX_MS = 72 * 60 * 60 * 1000
/** The plain note kept when an old chat question stops waiting. */
export const ASK_EXPIRED_NOTE = 'I asked Corbin this a while ago and no answer came. I keep the question with me.'

export type HisAsk = {
  id: string
  /** his ask exactly as he wrote it */
  text: string
  /** when he asked */
  at: string
  /** what the ask is about, read from his own words */
  about: AskAbout
  /** Corbin's answer, in Corbin's words */
  answer?: string
  answeredAt?: string
  /** how many times he asked this same open question again */
  seen?: number
  /** the last time he asked it again, while it stayed open */
  lastSeenAt?: string
  /** a plain line about his own try to find out, never an answer from Corbin */
  note?: string
  /** when that plain note was written */
  noteAt?: string
  /** true once an old chat question with no answer stops waiting */
  expired?: boolean
  /** when it stopped waiting */
  expiredAt?: string
}

export type AskRow = {
  id: string
  text: string
  at: string
  about: AskAbout
  aboutLabel: string
  status: AskStatus
  answer: string
  answeredAt: string
  /** the day he asked, YYYY-MM-DD */
  day: string
  /** the day Corbin answered, YYYY-MM-DD, empty while open */
  answeredDay: string
}

export const ASK_ABOUT_LABEL: Record<AskAbout, string> = {
  activity: 'a new activity',
  code: 'a change to his code',
  talk: 'how he talks to Corbin',
  world: 'a question about his world',
}

const ASK_WORDS = 20

const clean = (value: unknown): string => String(value ?? '').replace(/\s+/g, ' ').trim()

const norm = (value: string): string => clean(value).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

const dayOf = (iso: string): string => {
  const at = clean(iso)
  return /^\d{4}-\d{2}-\d{2}/.test(at) ? at.slice(0, 10) : ''
}

const ASK_ABSTRACT =
  /\b(meaning|means|mean|beyond|purpose|point of|philosophy|really|shape fades|feel about|think about|opinion|matter)\b/i

const ANSWER_STOP = new Set(
  (
    'the a an and or but so for of in on at to from by with as that this these those it its is are was were be been ' +
    'being has have had do does did will would can could may might must shall should still not no i me my we our you ' +
    'your he she they them his her their there here when where what who how why if then than while after before over ' +
    'under near up down out off into onto about through across like just only also very more most some any all each every ' +
    'other another such own same new old one two get got make made try trying want wants need needs'
  ).split(/\s+/),
)

const answerWords = (text: string): string[] =>
  norm(text)
    .split(' ')
    .filter((w) => w.length >= 3 && !ANSWER_STOP.has(w))
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))

/**
 * True when a line from Corbin is an answer to this ask.
 *
 * Corbin decides what answers his ask. Any non-empty line from him counts,
 * even a question back: "What would you like to paint" answers the brush ask.
 * There is no wording test and no shared-word test. An empty line never
 * answers an ask.
 */
export function answerFitsAsk(askText: string, reply: string): boolean {
  const ask = clean(askText)
  const said = clean(reply)
  if (!ask || !said) return false
  // A question is not an answer, even when it has no question mark.
  if (/\?\s*$/.test(said)) return false
  if (/^(?:how|what|why|where|when|who|which)\b/i.test(said)) return false
  return true
}

const askStem = (word: string): string => {
  const w = word.replace(/\bcolours?\b/g, 'color')
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`
  if (/(?:ch|sh|ss|x|z)es$/.test(w)) return w.slice(0, -2)
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1)
  return w
}

const askSubjectWords = (text: string): Set<string> =>
  new Set(answerWords(text).map(askStem).filter((w) => w.length >= 3))

/**
 * True when two asks are about the same thing in different words.
 *
 * The brush example: "how do I get brushes that don't leave streaks on flat
 * water colors?" and "What brushes would work best for flat water colors
 * without streaks?" share brush, flat, water and colour, so they are one ask.
 */
export function sameAskSubject(aText: string, bText: string): boolean {
  const a = clean(aText)
  const b = clean(bText)
  if (!a || !b) return false
  if (norm(a) === norm(b)) return true
  const aw = askSubjectWords(a)
  const bw = askSubjectWords(b)
  if (aw.size < 2 || bw.size < 2) return false
  let shared = 0
  for (const w of aw) if (bw.has(w)) shared += 1
  return shared >= 2 && shared / Math.min(aw.size, bw.size) >= 0.6
}

/**
 * One plain ask, in his own words: the same rule the chat already uses.
 *
 * One sentence, a question mark at the end, twenty words at most, starting
 * with how, what, why, where, which, who or when. No paragraph, no second
 * sentence, no riddle, no "what does X mean", and never the instruction to
 * ask the person one thing.
 */
export function plainAsk(text: string): boolean {
  const line = clean(text)
  if (!line) return false
  if (!line.endsWith('?')) return false
  if ((line.match(/\?/g) ?? []).length !== 1) return false
  if (/[.!?]\s+\S/.test(line.slice(0, -1))) return false
  if (line.split(' ').filter(Boolean).length > ASK_WORDS) return false
  if (!/^(how|what|why|where|which|who|when)\b/i.test(line)) return false
  if (ASK_ABSTRACT.test(line)) return false
  if (/\bwhat (does|do|did) .+ (mean|say to you|mean to you)\b/i.test(line)) return false
  if (/\bask (the person|him|her|them|corbin) (one|a) (thing|question)\b/i.test(line)) return false
  if (!/[a-z]{2}/i.test(line)) return false
  return true
}

/** What his ask is about, read from the words he used. No model call. */
export function askAbout(text: string): AskAbout {
  const line = clean(text)
  if (
    /\b(code|coding|program|programme|software|feature|features|website|site|app|server|script|bug|function|loop)\b/i.test(
      line,
    )
  )
    return 'code'
  if (
    /\b(talk|talks|talking|speak|speaks|speaking|chat|chats|chatting|word|words|language|sentence|sentences|reply|replies|answer|answers|message|messages|voice|listen|understand|explain|tell|say|says)\b/i.test(
      line,
    )
  )
    return 'talk'
  if (
    /\b(activity|activities|game|games|play|climb|swim|swing|slide|dance|sing|singing|explore|exploring|fish|fishing|ride|jump|run|sail|kite|ball|hike|puzzle|something to do|thing to do)\b/i.test(
      line,
    )
  )
    return 'activity'
  return 'world'
}

type ChatLine = {
  at?: string
  from?: string
  text?: string
  open?: boolean
  answer?: string
  answeredAt?: string
  /** true when an old chat question stopped waiting with no answer */
  expired?: boolean
  expiredAt?: string
  /** set on Corbin's line answering a world request, never a question */
  requestId?: string
}

type Host = {
  hisAsks?: HisAsk[]
  ask?: { at?: string; text?: string; answer?: string; answeredAt?: string; expired?: boolean } | null
  chat?: ChatLine[]
}

type Work = {
  id: string
  text: string
  at: string
  about: AskAbout
  answer: string
  answeredAt: string
  chatAsk: boolean
  expired: boolean
}

const isAbout = (value: unknown): value is AskAbout =>
  value === 'activity' || value === 'code' || value === 'talk' || value === 'world'

const timeOf = (iso: string): number => Date.parse(iso)

/** An answer belongs to an ask only when it arrived at or after the ask. */
const answerFollowsAsk = (askAt: string, answeredAt: string): boolean => {
  const asked = timeOf(askAt)
  const answered = timeOf(answeredAt)
  if (!Number.isFinite(asked) || !Number.isFinite(answered)) return true
  return answered + 2000 >= asked
}

/**
 * Every real ask as rows, open group first then closed group.
 *
 * Both groups are newest first. An answer that exists in state (in his saved
 * asks, in his current ask, in the chat ask line, or in the person's reply
 * after the ask in the chat) closes the ask once; an empty answer does not.
 * One ask always gives one row, never two.
 */
export function askRows(state: object): AskRow[] {
  const host = (state ?? {}) as Host
  const chat = Array.isArray(host.chat) ? host.chat : []
  const rows: Work[] = []
  let serial = 0

  const sameAsk = (a: Work, text: string, at: string): boolean => {
    if (norm(a.text) !== norm(text)) return false
    if (a.at === at) return true
    const aMs = timeOf(a.at)
    const bMs = timeOf(at)
    return Number.isFinite(aMs) && Number.isFinite(bMs) && Math.abs(aMs - bMs) <= 120_000
  }

  const upsert = (
    raw: { id?: string; text?: string; at?: string; about?: unknown; answer?: string; answeredAt?: string; expired?: boolean },
    opts: { chatAsk?: boolean } = {},
  ): Work | null => {
    const text = clean(raw.text)
    if (!plainAsk(text)) return null
    const at = clean(raw.at)
    let found = rows.find((r) => sameAsk(r, text, at))
    if (!found) {
      const id = clean(raw.id) || `ask-${at || ++serial}`
      found = {
        id,
        text,
        at,
        about: isAbout(raw.about) ? raw.about : askAbout(text),
        answer: '',
        answeredAt: '',
        chatAsk: Boolean(opts.chatAsk),
        expired: Boolean(raw.expired),
      }
      rows.push(found)
    } else {
      if (opts.chatAsk) found.chatAsk = true
      if (raw.expired) found.expired = true
      if (!isAbout(found.about)) found.about = askAbout(text)
    }
    const answer = clean(raw.answer)
    const answeredAt = clean(raw.answeredAt)
    if (answer && answerFitsAsk(text, answer) && !found.answer && answerFollowsAsk(found.at || at, answeredAt || found.at || at)) {
      found.answer = answer
      found.answeredAt = answeredAt
      found.expired = false
    }
    return found
  }

  // 1. The asks saved in state, in his own words.
  for (const a of Array.isArray(host.hisAsks) ? host.hisAsks : []) {
    if (!a) continue
    upsert(a)
  }

  // 2. Real ask lines that exist in the chat (including older ones before his
  //    asks were saved in a list), with Corbin's answer when it is there.
  for (const c of chat) {
    if (!c || c.from !== 'him') continue
    const askLine = typeof c.open === 'boolean' || typeof c.answer === 'string' || typeof c.answeredAt === 'string'
    if (!askLine) continue
    const text = clean(c.text)
    if (!plainAsk(text)) continue
    upsert(
      { id: `chat-${clean(c.at)}`, text, at: c.at, answer: c.answer, answeredAt: c.answeredAt, expired: c.expired },
      { chatAsk: true },
    )
  }

  // 3. His current ask (state.ask). It is used only when it is the same real
  //    ask already in his history or chat, or when it already has an answer.
  const one = host.ask ?? null
  if (one && typeof one.text === 'string') {
    const text = clean(one.text)
    const at = clean(one.at)
    if (plainAsk(text)) {
      const existing = rows.find((r) => sameAsk(r, text, at))
      const answer = clean(one.answer)
      if (existing) {
        if (answer && answerFitsAsk(text, answer) && !existing.answer && answerFollowsAsk(existing.at || at, clean(one.answeredAt) || existing.at || at)) {
          existing.answer = answer
          existing.answeredAt = clean(one.answeredAt)
          existing.expired = false
        }
      } else if (answer) {
        upsert({ id: `ask-${at}`, text, at, answer, answeredAt: one.answeredAt })
      }
    }
  }

  // 4. If an ask is still open but Corbin already answered it in the chat
  //    (a person line after the ask line), close that same row from state.
  for (const r of rows) {
    if (r.answer || !r.chatAsk) continue
    const askedMs = timeOf(r.at)
    if (!Number.isFinite(askedMs)) continue
    let nextAskMs = Infinity
    for (const c of chat) {
      if (!c || c.from !== 'him') continue
      const askLine = typeof c.open === 'boolean' || typeof c.answer === 'string' || typeof c.answeredAt === 'string'
      if (!askLine || !plainAsk(clean(c.text))) continue
      const ms = timeOf(clean(c.at))
      if (Number.isFinite(ms) && ms > askedMs) nextAskMs = Math.min(nextAskMs, ms)
    }
    const reply = chat
      .filter((c) => {
        if (!c || c.from !== 'person' || !clean(c.text) || c.requestId) return false
        const ms = timeOf(clean(c.at))
        return Number.isFinite(ms) && ms > askedMs && ms < nextAskMs && answerFitsAsk(r.text, clean(c.text))
      })
      .sort((a, b) => timeOf(clean(a.at)) - timeOf(clean(b.at)))[0]
    if (reply) {
      r.answer = clean(reply.text)
      r.answeredAt = clean(reply.at)
    }
  }

  const byNewest = (a: AskRow, b: AskRow): number => {
    const at = timeOf(a.at)
    const bt = timeOf(b.at)
    const byTime = (Number.isFinite(bt) ? bt : 0) - (Number.isFinite(at) ? at : 0)
    if (byTime !== 0) return byTime
    return b.id.localeCompare(a.id)
  }

  const out: AskRow[] = rows.map((r) => {
    const answered = Boolean(r.answer)
    return {
      id: r.id,
      text: r.text,
      at: r.at,
      about: r.about,
      aboutLabel: ASK_ABOUT_LABEL[r.about],
      status: answered ? 'answered' : r.expired ? 'closed' : 'open',
      answer: answered ? r.answer : '',
      answeredAt: answered ? r.answeredAt || r.at : '',
      day: dayOf(r.at),
      answeredDay: answered ? dayOf(r.answeredAt || r.at) : '',
    }
  })
  const open = out.filter((r) => r.status === 'open').sort(byNewest)
  const answered = out.filter((r) => r.status === 'answered').sort(byNewest)
  const closed = out.filter((r) => r.status === 'closed').sort(byNewest)
  return [...open, ...answered, ...closed]
}

/** Open asks for the page: one row per question, the oldest kept. */
export function openAskRowsForPage(state: object): AskRow[] {
  const open = openAskRows(state).slice().sort((a, b) => timeOf(a.at) - timeOf(b.at) || a.id.localeCompare(b.id))
  const kept: AskRow[] = []
  for (const row of open) {
    if (kept.some((keep) => sameAskSubject(keep.text, row.text))) continue
    kept.push(row)
  }
  return kept.sort((a, b) => timeOf(b.at) - timeOf(a.at) || b.id.localeCompare(a.id))
}

/** True while he has a real ask waiting on Corbin. */
export const hasOpenAsk = (state: object): boolean => askRows(state).some((r) => r.status === 'open')

/** The open asks, newest first. */
export const openAskRows = (state: object): AskRow[] => askRows(state).filter((r) => r.status === 'open')

/**
 * Save one real ask he just put to Corbin, exactly as he wrote it.
 *
 * Returns null when the words are not one plain ask; nothing is invented and
 * no placeholder row is ever written.
 */
export function recordAsk(state: object, text: string, now: Date): HisAsk | null {
  const line = clean(text)
  if (!plainAsk(line)) return null
  const host = state as Host
  const at = now.toISOString()
  // The same question in other words while it is still open: bump the open
  // ask instead of adding a second row.
  const open = openAskRows(state)
  const duplicate = open.find((r) => sameAskSubject(r.text, line))
  if (duplicate) {
    const list = Array.isArray(host.hisAsks) ? host.hisAsks.slice() : []
    const valid = list.filter((a) => a && plainAsk(clean(a.text)))
    let rec =
      valid.find((a) => a.id === duplicate.id) ??
      valid.find((a) => !clean(a.answer) && norm(a.text) === norm(duplicate.text) && sameMinute(a.at, duplicate.at))
    if (!rec) {
      rec = {
        id: duplicate.id.startsWith('a-') ? duplicate.id : `a-${duplicate.at}`,
        text: duplicate.text,
        at: duplicate.at,
        about: duplicate.about,
      }
      valid.push(rec)
    }
    rec.seen = (Number(rec.seen) || 0) + 1
    rec.lastSeenAt = at
    host.hisAsks = valid.slice(-60)
    host.ask = { at: rec.at, text: rec.text }
    return rec
  }
  const list = Array.isArray(host.hisAsks) ? host.hisAsks.slice() : []
  let id = `a-${now.getTime()}`
  let n = 1
  while (list.some((a) => a && a.id === id)) id = `a-${now.getTime()}-${++n}`
  const ask: HisAsk = { id, text: line, at, about: askAbout(line) }
  host.hisAsks = [...list.filter((a) => a && plainAsk(clean(a.text))), ask].slice(-60)
  host.ask = { at, text: line }
  return ask
}

/** Open stored asks, in his own words. Never adds or invents a row. */
export function openHisAsks(state: object): HisAsk[] {
  const host = state as Host
  const list = Array.isArray(host.hisAsks) ? host.hisAsks : []
  return list.filter((a) => a && plainAsk(clean(a.text)) && !a.expired && !clean(a.answer) && !clean(a.answeredAt))
}

/**
 * A chat question older than 72 hours with no answer stops waiting on Corbin.
 *
 * It stays in his history: the chat line keeps its words with `open: false` and
 * `expired: true`, and the stored ask keeps its row with an `expired` mark and
 * a plain note. A newer question and every world request are left untouched.
 * Returns how many records changed (zero means it is already settled).
 */
export function expireStaleAsks(state: object, now: Date = new Date()): number {
  const host = state as Host
  const cutoff = now.getTime() - ASK_WAIT_MAX_MS
  const iso = now.toISOString()
  const stale = (at: unknown): boolean => {
    const ms = Date.parse(clean(at))
    return Number.isFinite(ms) && ms < cutoff
  }
  let changed = 0
  const list = (Array.isArray(host.hisAsks) ? host.hisAsks : []).map((a) => (a ? { ...a } : a))
  const expireRec = (rec: HisAsk | undefined | null, at: unknown): boolean => {
    if (!rec || rec.expired || clean(rec.answer) || clean(rec.answeredAt)) return false
    if (!stale(at)) return false
    rec.expired = true
    rec.expiredAt = iso
    rec.note = ASK_EXPIRED_NOTE
    rec.noteAt = iso
    return true
  }
  for (const rec of list) if (rec && expireRec(rec, rec.at)) changed += 1
  if (Array.isArray(host.chat)) {
    host.chat = host.chat.map((c) => {
      if (!c || c.from !== 'him' || c.open !== true || clean(c.answer)) return c
      if (!stale(c.at)) return c
      const text = clean(c.text)
      let rec = list.find(
        (a) => a && plainAsk(text) && !clean(a.answer) && norm(a.text) === norm(text) && sameMinute(a.at, c.at),
      )
      if (!rec && plainAsk(text)) {
        const at = clean(c.at)
        rec = {
          id: `a-${at}`,
          text,
          at,
          about: askAbout(text),
          expired: true,
          expiredAt: iso,
          note: ASK_EXPIRED_NOTE,
          noteAt: iso,
        }
        list.push(rec)
      } else if (rec && expireRec(rec, c.at)) {
        changed += 1
      }
      changed += 1
      return { ...c, open: false, expired: true, expiredAt: iso }
    })
  }
  host.hisAsks = list.filter(Boolean).slice(-60)
  const current = host.ask
  if (current && clean(current.text) && !clean(current.answer) && stale(current.at)) {
    const rec = list.find(
      (a) => a && norm(a.text) === norm(current.text ?? '') && sameMinute(a.at, current.at),
    )
    if (rec && expireRec(rec, current.at)) changed += 1
    host.ask = null
    changed += 1
  }
  return changed
}

const ASK_TOPIC_STOP = new Set(
  (
    'how what why where when who which do does did can could would should will shall may might must ' +
    'i me my you your we our they them is are was were be been being have has had get got make made ' +
    'that this these those it its and or but so for of in on at to from by with as about into over ' +
    'under after before while than then there here not no yes some any all each every very just only ' +
    'leave leaves streak streaks flat water colors colour colours color colour use using best work works ' +
    'would could without need needs want wants like look looking find answer answers question questions ' +
    'ask asks thing things way ways time times'
  ).split(/\s+/),
)

/** The plain thing a stored ask is about, from its own words: brushes, water, a bean pot. */
export function askTopicOf(text: string): string {
  const words = clean(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^['-]+|['-]+$/g, ''))
    .filter(Boolean)
  for (const w of words) {
    if (w.length < 3) continue
    if (ASK_TOPIC_STOP.has(w)) continue
    if (/^(?:how|what|why|where|when|who|which|do|does|did|is|are|was|were|can|could|would|should|get|make|have|has)$/.test(w)) continue
    return w
  }
  return ''
}

/** True when a line names this stored ask, in the old quoted form or the plain form. */
export function askPartMatches(text: string, ask: HisAsk): boolean {
  const line = clean(text)
  const id = clean(ask.id)
  const words = clean(ask.text)
  if (line && id && words && line.includes(id) && line.includes(words)) return true
  const normLine = norm(line)
  const plain = norm(askPartText(ask))
  if (!normLine || !plain) return false
  return normLine === plain || normLine.includes(plain)
}

/** The plain part wording for a stored ask: no id and no quoted question. */
export function askPartText(ask: HisAsk): string {
  const topic = askTopicOf(ask.text)
  return topic ? `find an answer to my question about ${topic}` : 'find an answer to my question'
}

/** The plain first-person reason for that part, with no id or quoted question. */
export function askPartWhy(ask: HisAsk): string {
  return `I want to ${askPartText(ask)}`
}

/** How long a failed lookup waits before the stored ask is tried again. */
export const ASK_RETRY_MS = 30 * 60_000

/** True when an open stored ask may be tried again now. */
export function askMayRetry(ask: HisAsk, now: Date = new Date()): boolean {
  const at = Date.parse(clean(ask.noteAt))
  if (!Number.isFinite(at)) return true
  return now.getTime() - at >= ASK_RETRY_MS
}

/**
 * Keep a plain note on an existing stored ask without closing it.
 *
 * Only Corbin's own reply closes an ask. A try of his own writes this line and
 * leaves answer and answeredAt empty, so the ask can come back later. Never
 * adds a row.
 */
export const FAILED_LOOKUP_NOTE = 'I looked and found nothing to read yet'
export const FOUND_LOOKUP_NOTE = 'I looked this up and found something to read, but I still want to hear from Corbin'
export const FOUND_PART_NOTE = 'I looked this up and still want to hear from Corbin'

type AskLookup = { at?: string; question?: string; title?: string; lines?: string[]; fallback?: boolean }

/** True when a lookup record was for this question. */
function lookupForAsk(rec: AskLookup, askText: string): boolean {
  const q = clean(rec?.question ?? '')
  if (!q) return false
  return sameAskSubject(q, askText) || norm(q) === norm(askText)
}

/**
 * The ask note that follows the latest real lookup for the question.
 *
 * A real page with lines gives the found note, and a later failed read never
 * overwrites it. The found-nothing note is used only when no real read ever
 * gave lines for this question.
 */
export function askLookupNote(lookups: AskLookup[] | undefined, askText: string): string | null {
  const related = (Array.isArray(lookups) ? lookups : [])
    .filter((rec) => rec && lookupForAsk(rec, askText))
    .sort((a, b) => (Date.parse(clean(a.at)) || 0) - (Date.parse(clean(b.at)) || 0))
  if (!related.length) return null
  const hasLines = (rec: AskLookup): boolean => Boolean(!rec.fallback && Array.isArray(rec.lines) && rec.lines.length)
  if (related.some(hasLines)) return FOUND_LOOKUP_NOTE
  return FAILED_LOOKUP_NOTE
}

/** Repair stored open-ask notes from the real lookup history at tick start. */
export function repairAskNotes(state: object): string[] {
  const host = state as Host & { lookups?: AskLookup[] }
  const changes: string[] = []
  for (const ask of openHisAsks(state)) {
    const note = askLookupNote(host.lookups, ask.text)
    if (note && ask.note !== note) {
      ask.note = note
      changes.push(`ask note: ${ask.id}`)
    }
  }
  return changes
}

export function noteOnAsk(
  state: object,
  idOrText: string,
  note: string,
  now: Date = new Date(),
): HisAsk | null {
  const host = state as Host
  if (!Array.isArray(host.hisAsks)) return null
  const key = clean(idOrText)
  const rec = host.hisAsks.find(
    (a) => a && plainAsk(clean(a.text)) && (clean(a.id) === key || clean(a.text) === key || sameAskSubject(a.text, key)),
  )
  if (!rec || clean(rec.answer)) return null
  rec.note = clean(note).slice(0, 200)
  rec.noteAt = now.toISOString()
  return rec
}

/**
 * Close the open ask with Corbin's answer, in his own words.
 *
 * The answer is required: an empty answer does not close an ask. The answer is
 * stored on the ask once, in state, and on the matching chat line; it is never
 * reopened by a later ask.
 */
export function answerOpenAsk(state: object, answer: string, answeredAt: string): HisAsk | null {
  const said = clean(answer)
  if (!said) return null
  const storedOpen = openHisAsks(state)[0]
  const rowOpen = openAskRows(state)[0]
  const open = rowOpen ?? (storedOpen ? { id: storedOpen.id, text: storedOpen.text, at: storedOpen.at, about: storedOpen.about } : null)
  if (!open) return null
  if (!answerFitsAsk(open.text, said)) return null
  const host = state as Host
  const when = clean(answeredAt) || open.at
  const list = Array.isArray(host.hisAsks) ? host.hisAsks.slice() : []
  let rec = list.find((a) => a && a.id === open.id)
  if (!rec) rec = list.find((a) => a && plainAsk(clean(a.text)) && norm(a.text) === norm(open.text) && !clean(a.answer))
  if (!rec) {
    rec = {
      id: open.id.startsWith('a-') ? open.id : `a-${open.at}`,
      text: open.text,
      at: open.at,
      about: open.about,
    }
    list.push(rec)
  }
  rec.answer = said.slice(0, 500)
  rec.answeredAt = when
  delete rec.note
  delete rec.noteAt
  host.hisAsks = list.slice(-60)
  if (host.ask && norm(host.ask.text ?? '') === norm(open.text) && !clean(host.ask.answer)) {
    host.ask.answer = rec.answer
    host.ask.answeredAt = when
    delete (host.ask as { note?: string }).note
    delete (host.ask as { noteAt?: string }).noteAt
  }
  if (Array.isArray(host.chat)) {
    host.chat = host.chat.map((c) =>
      c &&
      c.from === 'him' &&
      c.open === true &&
      !clean(c.answer) &&
      norm(c.text ?? '') === norm(open.text)
        ? { ...c, open: false, answer: rec!.answer, answeredAt: when }
        : c,
    )
  }
  return rec
}

/**
 * Repair the saved list from answers that already exist in state.
 *
 * If Corbin already answered an ask in the chat and the saved ask still reads
 * open, the same record is closed once with his words. No second row is made.
 */
/**
 * Merge open asks that are clearly the same question in different words.
 *
 * The oldest open ask keeps its id and original date; the duplicate is dropped,
 * and the kept ask gets a seen bump so the repeat is not lost. Answered asks are
 * left exactly as they are. Adds the same check for duplicate chat ask lines and
 * the current state.ask.
 */
export function mergeOpenAsks(state: object): number {
  const host = state as Host
  let changed = 0
  const list = Array.isArray(host.hisAsks) ? host.hisAsks.slice() : []
  const allRows = askRows(state)
  const answeredIds = new Set(allRows.filter((r) => r.status === 'answered').map((r) => r.id))
  const isOpen = (a: HisAsk): boolean =>
    Boolean(a) &&
    plainAsk(clean(a.text)) &&
    !a.expired &&
    !answeredIds.has(a.id) &&
    !(clean(a.answer) && answerFitsAsk(clean(a.text), clean(a.answer)))

  const bump = (keep: HisAsk, at: string): void => {
    keep.seen = (Number(keep.seen) || 0) + 1
    const when = clean(at) || keep.lastSeenAt || keep.at
    const prev = Date.parse(clean(keep.lastSeenAt))
    const next = Date.parse(when)
    if (!keep.lastSeenAt || !Number.isFinite(prev) || (Number.isFinite(next) && next >= prev)) keep.lastSeenAt = when
  }

  const openRecs = list
    .filter((a) => a && isOpen(a))
    .sort((a, b) => (Date.parse(clean(a.at)) || 0) - (Date.parse(clean(b.at)) || 0) || clean(a.id).localeCompare(clean(b.id)))
  const keptRecs: HisAsk[] = []
  const mergedAway = new Set<HisAsk>()
  for (const rec of openRecs) {
    const keep = keptRecs.find((k) => sameAskSubject(k.text, rec.text))
    if (keep) {
      mergedAway.add(rec)
      bump(keep, rec.at)
      changed += 1
    } else {
      keptRecs.push(rec)
    }
  }
  const nextList = list.filter((a) => a && !mergedAway.has(a))

  if (Array.isArray(host.chat)) {
    const drop = new Set<number>()
    host.chat.forEach((c, index) => {
      if (!c || c.from !== 'him' || !plainAsk(clean(c.text)) || c.expired) return
      const askLine = typeof c.open === 'boolean' || typeof c.answer === 'string' || typeof c.answeredAt === 'string'
      if (!askLine) return
      if (clean(c.answer) && answerFitsAsk(clean(c.text), clean(c.answer))) return
      const keep = keptRecs.find((k) => sameAskSubject(k.text, clean(c.text)))
      if (!keep) return
      if (norm(keep.text) === norm(clean(c.text)) && sameMinute(keep.at, c.at)) return
      drop.add(index)
      const already = [...mergedAway].some((a) => norm(a.text) === norm(clean(c.text)) && sameMinute(a.at, c.at))
      if (!already) bump(keep, clean(c.at))
      changed += 1
    })
    if (drop.size) host.chat = host.chat.filter((_, index) => !drop.has(index))
  }

  if (host.ask && plainAsk(clean(host.ask.text)) && !clean(host.ask.answer)) {
    const keep = keptRecs.find((k) => sameAskSubject(k.text, clean(host.ask?.text)))
    if (keep && (host.ask.text !== keep.text || host.ask.at !== keep.at)) {
      host.ask = { at: keep.at, text: keep.text }
      changed += 1
    }
  }

  if (changed) host.hisAsks = nextList.slice(-60)
  return changed
}

export function reconcileAsks(state: object): number {
  const host = state as Host
  let changed = 0
  // A stored answer that does not answer its ask is not an answer: reopen it.
  // An answer stamped before the ask is a leak from an older line of the same words.
  if (Array.isArray(host.hisAsks)) {
    for (const a of host.hisAsks) {
      if (!a) continue
      const said = clean(a.answer)
      if (said && clean(a.answeredAt) && clean(a.at) && !answerFollowsAsk(clean(a.at), clean(a.answeredAt))) {
        delete a.answer
        delete a.answeredAt
        changed += 1
        continue
      }
      if (said && /\b(?:tried to look up|found nothing useful to read|found nothing to read)\b/i.test(said)) {
        const when = clean(a.answeredAt) || clean(a.at) || new Date().toISOString()
        a.note = FAILED_LOOKUP_NOTE
        a.noteAt = when
        delete a.answer
        delete a.answeredAt
        changed += 1
        continue
      }
      if (said && !answerFitsAsk(clean(a.text), said)) {
        delete a.answer
        delete a.answeredAt
        changed += 1
      } else if (said && (a.note || a.noteAt)) {
        delete a.note
        delete a.noteAt
        changed += 1
      }
    }
  }
  if (host.ask && clean(host.ask.answer) && clean(host.ask.answeredAt) && clean(host.ask.at) && !answerFollowsAsk(clean(host.ask.at), clean(host.ask.answeredAt))) {
    delete host.ask.answer
    delete host.ask.answeredAt
    changed += 1
  } else if (host.ask && clean(host.ask.answer) && (/\b(?:tried to look up|found nothing useful to read|found nothing to read)\b/i.test(clean(host.ask.answer)) || !answerFitsAsk(clean(host.ask.text), clean(host.ask.answer)))) {
    delete host.ask.answer
    delete host.ask.answeredAt
    changed += 1
  } else if (host.ask && clean(host.ask.answer)) {
    const askHost = host.ask as { note?: string; noteAt?: string }
    if (askHost.note || askHost.noteAt) {
      delete askHost.note
      delete askHost.noteAt
      changed += 1
    }
  }
  if (Array.isArray(host.chat)) {
    for (const c of host.chat) {
      if (!c || c.from !== 'him' || typeof c.open !== 'boolean' || !clean(c.answer)) continue
      const said = clean(c.answer)
      if (clean(c.answeredAt) && clean(c.at) && !answerFollowsAsk(clean(c.at), clean(c.answeredAt))) {
        c.open = true
        delete c.answer
        delete c.answeredAt
        changed += 1
        continue
      }
      if (/\b(?:tried to look up|found nothing useful to read|found nothing to read)\b/i.test(said) || !answerFitsAsk(clean(c.text), said)) {
        c.open = true
        delete c.answer
        delete c.answeredAt
        changed += 1
      }
    }
  }
  const answered = askRows(state).filter((r) => r.status === 'answered')
  if (!answered.length) return changed
  const list = Array.isArray(host.hisAsks) ? host.hisAsks.slice() : []
  for (const row of answered) {
    let rec = list.find((a) => a && a.id === row.id)
    if (!rec) {
      rec = list.find(
        (a) => a && plainAsk(clean(a.text)) && norm(a.text) === norm(row.text) && (a.at === row.at || sameMinute(a.at, row.at)),
      )
    }
    if (!rec) {
      rec = {
        id: row.id.startsWith('a-') ? row.id : `a-${row.at}`,
        text: row.text,
        at: row.at,
        about: row.about,
        answer: row.answer,
        answeredAt: row.answeredAt,
      }
      list.push(rec)
      changed += 1
    } else if (!clean(rec.answer)) {
      rec.answer = row.answer
      rec.answeredAt = row.answeredAt
      delete rec.note
      delete rec.noteAt
      changed += 1
    } else if (rec.note || rec.noteAt) {
      delete rec.note
      delete rec.noteAt
      changed += 1
    }
    if (Array.isArray(host.chat)) {
      host.chat = host.chat.map((c) => {
        if (!c || c.from !== 'him' || typeof c.open !== 'boolean') return c
        if (plainAsk(clean(c.text)) === false || norm(c.text ?? '') !== norm(row.text)) return c
        if (!sameMinute(c.at, row.at)) return c
        if (clean(c.answer) === row.answer && c.open === false && clean(c.answeredAt) === row.answeredAt) return c
        return { ...c, open: false, answer: row.answer, answeredAt: row.answeredAt }
      })
    }
  }
  // The same person line at the same time is one line in the chat, never two.
  if (Array.isArray(host.chat)) {
    const seen = new Set<string>()
    host.chat = host.chat.filter((c) => {
      if (!c || c.from !== 'person') return true
      const at = clean(c.at)
      const text = clean(c.text)
      if (!at || !text) return true
      const key = `${at}|${text}`
      if (seen.has(key)) {
        changed += 1
        return false
      }
      seen.add(key)
      return true
    })
  }
  host.hisAsks = list.slice(-60)
  if (host.ask && plainAsk(clean(host.ask.text)) && !clean(host.ask.answer)) {
    const row = answered.find((r) => norm(r.text) === norm(host.ask?.text ?? '') && sameMinute(r.at, host.ask?.at) && answerFollowsAsk(clean(host.ask?.at), r.answeredAt || r.at))
    if (row) {
      host.ask.answer = row.answer
      host.ask.answeredAt = row.answeredAt
      delete (host.ask as { note?: string }).note
      delete (host.ask as { noteAt?: string }).noteAt
      changed += 1
    }
  }
  return changed
}

function sameMinute(a: unknown, b: unknown): boolean {
  const am = Date.parse(clean(a))
  const bm = Date.parse(clean(b))
  return Number.isFinite(am) && Number.isFinite(bm) && Math.abs(am - bm) <= 120_000
}

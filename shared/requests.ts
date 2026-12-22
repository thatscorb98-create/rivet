/**
 * The things he wants in his world, in his own words.
 *
 * Corbin's seventh item: one tab where he asks for one thing at a time, so the
 * person does not have to ask him. Every request is his:
 *
 * - he writes it in the loop, from what he can really see and wants;
 * - the words are kept exactly as he said them, and no other writer touches
 *   them;
 * - a request stays waiting for Corbin: he does not answer his own request;
 * - Corbin's answer is kept in Corbin's own words, with the day it came;
 * - a request stays small and physical, and never becomes a list of demands on
 *   the person. Questions stay questions and are not requests.
 */

export type RequestStatus = 'waiting' | 'answered' | 'agreed' | 'refused'

export type HisRequest = {
  id: string
  /** the request itself, in his own words, exactly as he said it */
  text: string
  /** when he asked */
  at: string
  /** waiting for Corbin's answer, or answered by him */
  status: RequestStatus
  /** Corbin's answer, in his own words */
  answer?: string
  answeredAt?: string
  /** who answered: only Corbin answers now */
  answeredBy?: 'Corbin'
  /** the day Corbin answered, YYYY-MM-DD */
  answeredDay?: string
}

/** A request is small: this many words at most. */
export const REQUEST_WORDS = 18

/**
 * The words that make a request physical and his own.
 *
 * A request for something in his world names a thing he can stand next to. A
 * request for code, a website, money or a message is not tied to his yard, and
 * the tab is not a list of demands on the person.
 */
const THINGS =
  /\b(wall|path|stone|stump|pot|bench|seed|soil|ground|house|roof|door|step|plank|nail|rope|can|lamp|light|lantern|candle|basket|shelf|stool|box|jug|string|cloth|paper|pencil|crayon|paint|pond|water|tree|branch|reed|sand|shade|flower|bean|leaf|bucket|hook|bridge|shed|gate|fence|well|sign|board|cart|wheelbarrow|barrow|table|chair|mat|rug|curtain|window|mirror|clock|cup|bowl|spoon|kettle|pan|plate|bottle|jar|tin|iron|wire|net|cover|lid|handle|strap|wheel|axle|ladder|stairs|ramp|rail|screen|trellis|arbor|vine|grass|plant|moss|pebble|rock|gravel|tile|brick|timber|post|beam|frame|glass|bell|flag|kite|swing|slide|fountain|stream|spring|birdhouse|feeder|bath|towel|soap|brush|broom|rake|shovel|spade|hoe|trowel|hose|pipe|pump)\b/i

/** A demand on the person, and not a thing in his yard. */
const DEMAND =
  /\b(code|coding|website|site|internet|online|server|app|update|feature|money|pay|buy|purchase|order|ship|send|email|mail|phone|message|download|subscribe|account|password|key|token|fix the|build me a site)\b/i

/** The first word of a question. A question is not a request of his world. */
const QUESTION_START = /^(how|what|why|where|when|who|which)\b/i

/** A question mark is a question to the person, not a want of his world. */
export const requestWords = (text: string): number =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean).length

/**
 * Is this a request his world can hold?
 *
 * Small, physical, and his. Nothing is rewritten: the check only says yes or no,
 * so the words that are stored are the words he gave.
 */
export function smallRequest(text: string): boolean {
  const line = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!line) return false
  if (requestWords(line) > REQUEST_WORDS) return false
  if (line.includes('?')) return false
  if (QUESTION_START.test(line)) return false
  if (!THINGS.test(line)) return false
  if (DEMAND.test(line)) return false
  // at least one real word, not punctuation or digits alone
  if (!/[a-z]{2}/i.test(line)) return false
  return true
}

type Host = { hisRequests?: HisRequest[] }

export const requestsOf = (state: object): HisRequest[] => ((state as Host).hisRequests ?? []).slice()

/** The one request still waiting for Corbin, or null. */
export const waitingRequest = (state: object): HisRequest | null =>
  requestsOf(state).find((r) => r.status === 'waiting') ?? null

/** When he last asked his world for anything. */
export const lastRequestAt = (state: object): string | null => requestsOf(state).slice(-1)[0]?.at ?? null

/**
 * He asks for one thing, in his own words.
 *
 * One at a time: a second request is refused while one waits for Corbin, so
 * the tab can never become a list. The words are stored exactly as he gave them.
 */
export function addRequest(state: object, text: string, now: Date): HisRequest | null {
  if (waitingRequest(state)) return null
  if (!smallRequest(text)) return null
  const host = state as Host
  const kept = String(text)
    .replace(/[ \t]+/g, ' ')
    .trim()
  const request: HisRequest = {
    id: `q-${now.getTime()}`,
    text: kept,
    at: now.toISOString(),
    status: 'waiting',
  }
  host.hisRequests = [...(host.hisRequests ?? []), request].slice(-60)
  return request
}

/**
 * Corbin answers one waiting request, in his own words.
 *
 * Only Corbin writes this field now. The request must still be waiting: a
 * second answer to the same id does nothing and returns null, so the first
 * answer is never overwritten from the page or by a repeated signal.
 */
export function answerRequest(state: object, id: string, words: string, now: Date): HisRequest | null {
  const request = requestsOf(state).find((r) => r.id === String(id ?? '') && r.status === 'waiting')
  if (!request) return null
  const answer = String(words ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!answer) return null
  request.status = 'answered'
  request.answer = answer
  request.answeredAt = now.toISOString()
  request.answeredBy = 'Corbin'
  request.answeredDay = dayOf(now.toISOString())
  return request
}

/**
 * Old requests answered by Rivet himself are put back to waiting for Corbin.
 *
 * The old self-answer path wrote "I want to answer my own request". His words
 * are kept exactly; only the fake self-answer is cleared so Corbin can answer.
 */
export function repairSelfAnsweredRequests(state: object): string[] {
  const host = state as Host
  const fixed: string[] = []
  for (const r of host.hisRequests ?? []) {
    if (!r || r.status === 'waiting') continue
    const selfAnswer = r.answer === 'I want to answer my own request' || (!r.answeredBy && (r.status === 'agreed' || r.status === 'refused'))
    if (!selfAnswer) continue
    r.status = 'waiting'
    delete r.answer
    delete r.answeredAt
    delete r.answeredBy
    delete r.answeredDay
    fixed.push(r.id)
  }
  return fixed
}


type LeakChat = {
  at?: string
  from?: string
  text?: string
  open?: boolean
  answer?: string
  answeredAt?: string
  requestId?: string
}
type LeakAsk = { id?: string; text?: string; answer?: string; answeredAt?: string }
type LeakHost = Host & {
  chat?: LeakChat[]
  hisAsks?: LeakAsk[]
  ask?: LeakAsk | null
}

const sameMoment = (a?: string, b?: string): boolean => {
  const x = Date.parse(a ?? '')
  const y = Date.parse(b ?? '')
  return Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) < 5000
}

/**
 * Keep Corbin's answer to a world request out of his questions.
 *
 * A request answer was once saved into chat and could be read as an answer to
 * an older open question. Tag its person line with the request id, and reopen
 * any question that got the request answer by mistake.
 */
export function repairRequestAnswerLeaks(state: object): string[] {
  const host = state as LeakHost
  const fixed: string[] = []
  for (const req of host.hisRequests ?? []) {
    if (!req || req.answeredBy !== 'Corbin' || !req.answer || !req.answeredAt) continue
    for (const c of host.chat ?? []) {
      if (!c) continue
      if (c.from === 'person' && c.text === req.answer && sameMoment(c.at, req.answeredAt) && !c.requestId) {
        c.requestId = req.id
        fixed.push(`chat:${req.id}`)
      }
      if (c.from === 'him' && c.answer === req.answer && sameMoment(c.answeredAt, req.answeredAt)) {
        c.open = true
        delete c.answer
        delete c.answeredAt
        fixed.push(`chat-ask:${req.id}`)
      }
    }
    for (const a of host.hisAsks ?? []) {
      if (a && a.answer === req.answer && sameMoment(a.answeredAt, req.answeredAt)) {
        delete a.answer
        delete a.answeredAt
        fixed.push(`ask:${a.id ?? req.id}`)
      }
    }
    if (host.ask && host.ask.answer === req.answer && sameMoment(host.ask.answeredAt, req.answeredAt)) {
      delete host.ask.answer
      delete host.ask.answeredAt
      fixed.push(`ask:${req.id}`)
    }
  }
  return fixed
}

const dayOf = (iso: string): string => {
  const at = String(iso ?? '').trim()
  return /^\d{4}-\d{2}-\d{2}/.test(at) ? at.slice(0, 10) : ''
}

export type RequestRow = {
  id: string
  text: string
  at: string
  status: 'waiting' | 'answered'
  answer: string
  answeredAt: string
  answeredBy: string
  /** the day he asked, YYYY-MM-DD */
  day: string
  /** the day Corbin answered, YYYY-MM-DD, empty while waiting */
  answeredDay: string
  age: string
}

/**
 * The tab, as the page draws it.
 *
 * Waiting requests stand first, newest first, with the day he asked. Answered
 * ones go under done, newest first, with Corbin's answer and the day. Nothing
 * is reworded.
 */
export function requestRows(state: object): RequestRow[] {
  const all = requestsOf(state).slice(-40)
  const open = all
    .filter((r) => r.status === 'waiting')
    .sort((a, b) => {
      const at = Date.parse(a.at)
      const bt = Date.parse(b.at)
      if (bt !== at) return bt - at
      return b.id.localeCompare(a.id)
    })
  const rest = all
    .filter((r) => r.status !== 'waiting')
    .sort((a, b) => {
      const at = Date.parse(a.answeredAt ?? a.at)
      const bt = Date.parse(b.answeredAt ?? b.at)
      if (bt !== at) return bt - at
      return b.id.localeCompare(a.id)
    })
  return [...open, ...rest].map((r) => {
    const waiting = r.status === 'waiting'
    return {
      id: r.id,
      text: r.text,
      at: r.at,
      status: waiting ? 'waiting' : 'answered',
      answer: waiting ? '' : (r.answer ?? ''),
      answeredAt: waiting ? '' : (r.answeredAt ?? ''),
      answeredBy: waiting ? '' : (r.answeredBy ?? 'Corbin'),
      day: dayOf(r.at),
      answeredDay: waiting ? '' : dayOf(r.answeredAt ?? r.at),
      age: '',
    }
  })
}

/**
 * The things he asks his world for, in his own words.
 *
 * Corbin's seventh item: one tab where he asks for one thing at a time, so the
 * person does not have to ask him. Every request is his:
 *
 * - he writes it in the loop, from what he can really see and wants;
 * - the words are kept exactly as he said them, and no other writer touches
 *   them or his answer;
 * - he may agree to it himself or refuse it, and his reason is kept in his own
 *   words;
 * - a request stays small and physical, and never becomes a list of demands on
 *   the person.
 */

export type RequestStatus = 'waiting' | 'agreed' | 'refused'

export type HisRequest = {
  id: string
  /** the request itself, in his own words, exactly as he said it */
  text: string
  /** when he asked */
  at: string
  /** waiting until he settles it himself */
  status: RequestStatus
  /** his answer, in his own words, when he settled it */
  answer?: string
  answeredAt?: string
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
  /\b(wall|path|stone|stump|pot|bench|seed|soil|ground|fence|rail|house|roof|door|step|plank|nail|rope|can|lamp|basket|shelf|stool|box|jug|string|cloth|paper|pencil|crayon|paint|pond|water|tree|branch|reed|sand|shade|flower|bean|leaf|bucket|hook)\b/i

/** A demand on the person, and not a thing in his yard. */
const DEMAND =
  /\b(code|coding|website|site|internet|online|server|app|update|feature|money|pay|buy|purchase|order|ship|send|email|mail|phone|message|download|subscribe|account|password|key|token|fix the|build me a site)\b/i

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
  if (!THINGS.test(line)) return false
  if (DEMAND.test(line)) return false
  // at least one real word, not punctuation or digits alone
  if (!/[a-z]{2}/i.test(line)) return false
  return true
}

type Host = { hisRequests?: HisRequest[] }

export const requestsOf = (state: object): HisRequest[] => ((state as Host).hisRequests ?? []).slice()

/** The one request still waiting on his own answer, or null. */
export const waitingRequest = (state: object): HisRequest | null =>
  requestsOf(state).find((r) => r.status === 'waiting') ?? null

/** When he last asked his world for anything. */
export const lastRequestAt = (state: object): string | null => requestsOf(state).slice(-1)[0]?.at ?? null

/**
 * He asks for one thing, in his own words.
 *
 * One at a time: a second request is refused while one waits, so the tab can
 * never become a list. The words are stored exactly as he gave them.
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
 * He settles his own request: agreed or refused, with his reason.
 *
 * The answer is his, in his own words, and it is required: a verdict with no
 * reason is a shrug. Nothing else in the codebase writes either field.
 */
export function answerRequest(
  state: object,
  status: 'agreed' | 'refused',
  words: string,
  now: Date,
): HisRequest | null {
  const request = waitingRequest(state)
  if (!request) return null
  const answer = String(words ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (answer.split(' ').filter(Boolean).length < 2) return null
  request.status = status
  request.answer = answer.slice(0, 200)
  request.answeredAt = now.toISOString()
  return request
}

export type RequestRow = { id: string; text: string; at: string; status: RequestStatus; answer: string; age: string }

/**
 * The tab, as the page draws it.
 *
 * The one open request stands first, with the time he asked. Under it the older
 * ones, newest at the top and oldest at the bottom, each marked with what he
 * decided. Nothing is reworded.
 */
export function requestRows(state: object): RequestRow[] {
  const all = requestsOf(state).slice(-40)
  const open = all.filter((r) => r.status === 'waiting').slice(-1)
  const rest = all
    .filter((r) => !open.includes(r))
    .sort((a, b) => {
      const at = Date.parse(a.at)
      const bt = Date.parse(b.at)
      if (bt !== at) return bt - at
      return b.id.localeCompare(a.id)
    })
  return [...open, ...rest].map((r) => ({
    id: r.id,
    text: r.text,
    at: r.at,
    status: r.status,
    answer: r.answer ?? '',
    age: '',
  }))
}

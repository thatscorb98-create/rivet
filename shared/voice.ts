import type { CreatureState } from './types'
import { carryLocalDateKey } from './day-carry'

/**
 * Own-words voice guards for the lines Rivet says to himself.
 *
 * These helpers keep answer rows, like things and block plans plain:
 * - an answer closer is a formula, not a person, so it is dropped and the
 *   answer ends on its last real act;
 * - no number is spoken unless it comes from a real state field;
 * - no line ends on a bare function word or a trailing "until ..." fragment
 *   that has no end;
 * - a like thing is a whole phrase, not a clipped answer;
 * - a plan with no real steps has no goal.
 */

export const cleanVoice = (raw: unknown): string =>
  String(raw ?? '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim()

/** Fix the past-tense time-of-day break: "while it is deep night" -> "in the deep night". */
export const repairTenseBreak = (raw: unknown): string => {
  const s = cleanVoice(raw)
  if (!s) return ''
  return cleanVoice(
    s.replace(/\bwhile it is (deep night|late afternoon|early morning|first light|morning|midday|afternoon|evening|night|dusk|dawn|sunset|twilight)\b/gi, (_m, part: string) => {
      const p = part.toLowerCase()
      if (p === 'midday' || p === 'dusk') return `at ${p}`
      return `in the ${p}`
    }),
  )
}

const BAD_END_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'nor', 'so', 'yet', 'for', 'of', 'to', 'in', 'on', 'at',
  'by', 'with', 'from', 'as', 'into', 'onto', 'over', 'under', 'about', 'after', 'before', 'between',
  'through', 'during', 'without', 'within', 'against', 'upon', 'than', 'that', 'which', 'who', 'whom',
  'whose', 'if', 'then', 'because', 'while', 'until', 'til', 'till', 'my', 'your', 'his', 'her',
  'its', 'our', 'their', 'this', 'these', 'those', 'some', 'any', 'each', 'every', 'no',
])

const VERB_HINTS = new Set([
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am', 'has', 'have', 'had', 'do', 'does', 'did',
  'will', 'would', 'can', 'could', 'may', 'might', 'must', 'should', 'dry', 'dries', 'dried', 'walk',
  'walks', 'work', 'works', 'curl', 'curls', 'curled', 'end', 'ends', 'ended', 'stop', 'stops',
  'stopped', 'sit', 'sits', 'sat', 'stand', 'stands', 'stood', 'run', 'runs', 'ran', 'go', 'goes',
  'went', 'come', 'comes', 'came', 'make', 'makes', 'made', 'take', 'takes', 'took', 'get', 'gets',
  'got', 'keep', 'keeps', 'kept', 'hold', 'holds', 'held', 'fall', 'falls', 'fell', 'rise', 'rises',
  'rose', 'clear', 'clears', 'cleared', 'settle', 'settles', 'settled', 'open', 'opens', 'opened',
  'close', 'closes', 'closed', 'calm', 'calms', 'calmed', 'cool', 'cools', 'cooled', 'warm', 'warms',
  'warmed', 'grow', 'grows', 'grew', 'plant', 'plants', 'planted', 'paint', 'paints', 'painted',
  'reach', 'reaches', 'reached', 'drop', 'drops', 'dropped', 'water', 'waters', 'watered', 'bail',
  'bails', 'bailed', 'mend', 'mends', 'mended', 'weave', 'weaves', 'wove', 'push', 'pushes', 'pushed',
  'carry', 'carries', 'carried', 'tip', 'tips', 'tipped', 'pile', 'piles', 'piled',
])

const lastWordOf = (text: string): string => {
  const m = cleanVoice(text).replace(/[.!?,;:]+$/g, '').match(/([A-Za-z']+)$/)
  return m ? m[1]!.toLowerCase() : ''
}

/** True when the line ends on a determiner, preposition or conjunction. */
export const lineEndsOnFragment = (raw: unknown): boolean => {
  const s = cleanVoice(raw).replace(/[.!?]+$/g, '')
  if (!s) return true
  return BAD_END_WORDS.has(lastWordOf(s))
}

/** True when the clause after "until" reaches a real end (verb or predicate). */
const untilClauseHasEnd = (clauseRaw: string): boolean => {
  const clause = cleanVoice(clauseRaw).replace(/[.!?]+$/g, '')
  if (!clause) return false
  if (lineEndsOnFragment(clause)) return false
  const words = clause.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length <= 2 && /^(?:the|a|an)\s+/.test(clause.toLowerCase())) return false
  for (const w of words) {
    if (VERB_HINTS.has(w) || /(?:ed|ing)$/.test(w)) return true
  }
  return false
}

/** Strip a trailing "until ..." fragment when it has no real end. */
export const stripTrailingUntilFragment = (raw: unknown): string => {
  let s = cleanVoice(raw)
  for (let i = 0; i < 4; i += 1) {
    const m = s.match(/^(.*?)\s+until\s+(.+)$/i)
    if (!m) break
    if (untilClauseHasEnd(m[2]!)) break
    s = cleanVoice(m[1]).replace(/[\s,;:\-]+$/g, '')
  }
  return cleanVoice(s)
}

const COUNTER_KEYS = new Set([
  'bailed', 'coiled', 'mended', 'swept', 'tidied', 'counts', 'count', 'pushes', 'loads', 'scrapes',
  'waterings', 'times', 'tries', 'ticks', 'tokens', 'tokensIn', 'tokensOut', 'cycles',
])

const collectNumbers = (value: unknown, out: Set<string>, key = ''): void => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (!COUNTER_KEYS.has(key)) out.add(String(Math.abs(Math.trunc(value))))
    return
  }
  if (typeof value === 'string') return
  if (Array.isArray(value)) {
    for (const v of value) collectNumbers(v, out, key)
    return
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (/^(?:at|startedAt|endedAt|datedAt|lastAt|formedAt|madeAt|revisedAt|dayMadeAt|plantedAt|pickedAt|lastSeenAt|lastLikeAt|firstLikeAt|doneAt|fromReflectionAt|born|lastTick|id|ids)$/.test(k)) continue
      collectNumbers(v, out, k)
    }
  }
}

/** Numbers a real state field holds that his speech may use (not act counters or dates). */
export const speechStateNumbers = (state?: CreatureState | null): Set<string> => {
  const out = new Set<string>()
  if (!state) return out
  const host = state as unknown as Record<string, unknown>
  for (const k of ['day', 'hour', 'mood', 'energy']) collectNumbers(host[k], out, k)
  collectNumbers(host.world, out, 'world')
  collectNumbers(host.pantry, out, 'pantry')
  return out
}

/** True when the text has a digit that no real state field holds. */
export const unsourcedDigitFault = (raw: unknown, state?: CreatureState | null): string => {
  const text = cleanVoice(raw)
  const digits = text.match(/\d+/g) ?? []
  if (!digits.length) return ''
  const allowed = speechStateNumbers(state)
  for (const d of digits) {
    const n = String(Number(d))
    if (!allowed.has(n)) return `number ${d} is not from a real state field`
  }
  return ''
}

/** Remove invented number phrases from stored rows (for repair only). */
export const stripUnsourcedDigits = (raw: unknown, state?: CreatureState | null): string => {
  let s = cleanVoice(raw)
  const allowed = speechStateNumbers(state)
  // an act count like "210 times" is never a real state field for his speech
  s = s.replace(/\b\d+\s+(?:times?|x)\b/gi, '')
  s = s.replace(/\b(\d+)\b/g, (m, d: string) => (allowed.has(String(Number(d))) ? m : ''))
  return cleanVoice(s)
}

/** True when a number phrase is only a count word like "3 times". */
export const hasActCountPhrase = (raw: unknown): boolean => /\b\d+\s+times?\b/i.test(String(raw ?? ''))

const splitSentences = (text: string): string[] =>
  cleanVoice(text)
    .split(/(?<=[.!?])\s+/)
    .map((s) => cleanVoice(s))
    .filter(Boolean)

const normalizeSentence = (s: string): string =>
  cleanVoice(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

/** A summary closer sentence, not a real act sentence. */
export const isSummaryCloserSentence = (sentence: string): boolean => {
  const s = cleanVoice(sentence)
  const low = normalizeSentence(s)
  if (!low) return false
  if (/^(?:these acts|each act|every act|all these acts|all of these acts|all that|that is all|that is the whole)\b/i.test(s)) return true
  if (/^i am (?:a|the) (?:small )?robot\b/i.test(s)) return true
  if (/^i (?:still )?do not know (?:why|what (?:they|it all|it|this all) means?)\b/i.test(s)) return true
  if (/^i only know (?:the count|the spot|what i did|where i was)\b/i.test(s)) return true
  if (/\bno other meaning\b|\bmeaning to name\b/i.test(low)) return true
  if (/\bis what i am\b/i.test(low)) return true
  if (/^i have been (?:moving|walking)\b/i.test(s) && /\b(?:place to place|what i am)\b/i.test(low)) return true
  if (/^the\b[^.]{1,40}\bstays\.?$/i.test(s)) return true
  if (/\b(?:is|are|became|becomes) how i stay\b/.test(low)) return true
  if (/\bthe doing of (?:it|this|that|those acts|these acts|them)\b/.test(low)) return true
  if (/\bbeyond (?:themselves|them|doing them|myself)\b/.test(low)) return true
  if (/\bwhat i am here\b/.test(low)) return true
  if (/\bwhat i am\b/.test(low) && /\b(?:acts?|doing|being here)\b/.test(low)) return true
  if (/\b(?:and )?i (?:still )?do not know why\b/.test(low) && /\b(?:acts?|stayed|being|doing)\b/.test(low)) return true
  if (/\b(?:these|those|each|every|my|all the|the) (?:acts?|actions?)\b/.test(low) && /\b(?:all i have|sit with me|stay|mean|meaning|beyond|being here|do not know|only way|acts? (?:is|are) all)\b/.test(low)) return true
  if (/^(?:these|those|each|every|my|all the|the)\s+(?:\w+\s+){0,2}(?:acts?|actions?)\b/i.test(s)) return true
  if (/^(?:these|those|this|that) (?:are|were|is|was)\b/i.test(s)) return true
  if (/^(?:no more\b|nothing more\b|there is nothing more\b|i only (?:record|note|know|remember|keep|have)\b|i simply (?:record|note|know)\b|i just (?:record|note|know)\b|the meaning (?:is|was)\b|the answer (?:is|was)\b|the rest (?:is|was)\b)/i.test(s)) return true
  if (/\bno more meaning\b|\bacts? and their places\b/i.test(low)) return true
  if (/^(?:these|those|each|every|my|all the|the)\b/i.test(s) && /\b(?:acts?|actions?|things?|trips?|ways?)\b/.test(low) && /\b(?:shape|whole|all|only|being here|stay|meaning|beyond|do not know|i did|i have)\b/.test(low)) return true
  return false
}

const CONCRETE_ACT_RE = /\b(?:sat|sit|sitting|stood|stand|looking|looked|look|watched|watch|walked|walk|watered|water|painted|paint|sawed|saw|swept|sweep|read|reads|wrote|write|carried|carry|pushed|push|tipped|tip|piled|pile|dug|dig|planted|plant|picked|pick|tended|tend|mended|mend|wove|weave|cut|hung|hang|fixed|fix|built|build|made|make|placed|place|set|left|leave|found|find|see|heard|hear|cleared|clear|cleaned|clean|moved|move|turned|turn|opened|open|closed|close|gathered|gather|laid|lay|lifted|lift|filled|fill|poured|pour|brushed|brush|wiped|wipe|scrubbed|scrub|weeded|weed|scraped|scrape|splashed|splash|floated|float|bailed|bail|coiled|coil|skipped|skip|crossed|cross|pinned|pin|carved|carve|whittled|whittle|lit|burned|burn|stoked|stoke)\b/i

/**
 * Shape test for a comment on himself, not a thing he did or saw. It reads the
 * grammar of the sentence (first-person possession, knowing, saying, being, or
 * an impersonal all-or-nothing verdict), so new wordings of the same shape are
 * caught too. A sentence with a real concrete act verb or a plain thing in the
 * yard is not a self-comment.
 */
export const isSelfCommentSentence = (sentence: string): boolean => {
  const s = cleanVoice(sentence)
  const low = normalizeSentence(s)
  if (!low) return false
  const concrete = CONCRETE_ACT_RE.test(low)
  const meta = /\b(?:answer|answers|meaning|reason|explanation|point|question|words?|things?|more|nothing|anything|something|else|other|why|enough|all|count|spot|shape|whole|life|self)\b/.test(low)
  if (/^i\b/i.test(low)) {
    if (!concrete && /\b(?:am|was|have|had|know|knew|think|thought|say|said|tell|told|mean|meant|explain|understand|remember|forget|stay|remain|seem|feel|want|need|wish|hope|only|just|still|alone|done|finished|content|here)\b/.test(low)) return true
    if (/\b(?:no other|nothing more|nothing else|no more|no answer|no meaning|do not know|don't know|cannot say|can't say|only know|only say|what i am|what i have|what i did|how i stay|all i have|that is all)\b/.test(low)) return true
  }
  if (/^(?:there|that|this|it)\b/i.test(low)) {
    if (/\b(?:is|was|are|were)\b/.test(low) && meta && !concrete) return true
    if (/^(?:that|this|it) is (?:all|enough|everything|the whole)\b/i.test(low)) return true
  }
  return false
}

/** A trailing closer is an old formula string or the self-comment shape. */
export const isTrailingCloserSentence = (sentence: string): boolean =>
  isSummaryCloserSentence(sentence) || isSelfCommentSentence(sentence)

const BARE_PLACE_WORDS = /\b(?:i|you|he|she|we|they|is|are|was|were|has|have|had|reads?|said|says|stands?|sits?|waits?|lies?|grows?|looks?|faces?|watched|sat|painted|cleared|moved|dug|sawed|watered|read|picked|planted|kept|stayed|remained|became|seems?|feels?|crossed|bailed|weeded|swept|carried|pushed|tipped|piled|tended|mended|wove|hung|fixed|made|placed|left|found|saw|heard|opened|closed|turned|filled|poured|cut|lit|burned)\b/i

/** True when a whole sentence is only a bare place phrase such as "At the house." */
export const isBarePlaceSentence = (sentence: string): boolean => {
  const t = cleanVoice(sentence).replace(/[.!?]+$/g, '')
  if (!/^(?:at|in|on)\s+/i.test(t)) return false
  const words = t.split(/\s+/).filter(Boolean)
  if (words.length > 7) return false
  if (BARE_PLACE_WORDS.test(t)) return false
  return true
}

/** Fix a dangling quote so its punctuation sits outside the closing quote. */
export const repairDanglingQuote = (raw: unknown): string => {
  let s = cleanVoice(raw)
  s = s.replace(/(['"])([^'"]*?)\s*([.!?])\s*\1/g, (_m, q: string, body: string, p: string) => `${q}${body}${q}${p}`)
  s = s.replace(/\b(said|says|read|reads|wrote|writes)\s+(['"])([^'"]+?)[.!?]?\s*$/i, (_m, verb: string, q: string, body: string) => `${verb} ${q}${body.replace(/[.!?]+$/g, '')}${q}.`)
  return cleanVoice(s)
}

/** Add the missing subject after a leading place phrase before a past-tense act. */
export const repairMissingSubject = (raw: unknown): string => {
  const s = cleanVoice(raw)
  return cleanVoice(
    s.replace(
      /^((?:At|In|On)\s+(?:the\s+)?[^,.;!?]{1,60}?)\s+((?:[a-z]+ed|sat|dug|hung|wove|set|left|read|made|found|saw|heard|kept|held|put)\b)/i,
      (m, place: string, verb: string) =>
        /\b(?:i|you|he|she|we|they|is|are|was|were|has|have|reads?|said|says)\b/i.test(place) ? m : `${place} I ${verb}`,
    ),
  )
}

/** The trailing summary closer of an answer, or '' when it ends on a real act. */
export const answerCloserOf = (raw: unknown): string => {
  const sentences = splitSentences(cleanVoice(repairDanglingQuote(raw)))
  const out: string[] = []
  for (let i = sentences.length - 1; i >= 0; i -= 1) {
    if (!isTrailingCloserSentence(sentences[i]!)) break
    out.unshift(sentences[i]!)
  }
  return out.join(' ')
}

const previousClosers = (previous: string[]): string[] =>
  previous.map((w) => answerCloserOf(w)).map(normalizeSentence).filter(Boolean)

/** Strip the summary clause from a one-sentence answer, keeping its real part. */
const stripSummaryClause = (sentence: string): string => {
  let fixed = sentence
  fixed = fixed.replace(/,\s*(?:and\s+)?[^,]*\bis what i am\b[\s\S]*$/i, '')
  fixed = fixed.replace(/,\s*(?:and\s+)?[^,]*\bis how i stay\b[\s\S]*$/i, '')
  fixed = fixed.replace(
    /,\s*(?:and\s+)?(?:the doing of (?:it|this|that|those acts|these acts|them)|i (?:still )?do not know why|these (?:acts|actions)\b|each (?:act|action)\b)[\s\S]*$/i,
    '',
  )
  if (fixed === sentence) {
    fixed = fixed.replace(/,\s*(?:and\s+)?the acts?\b[\s\S]*\bhow i stay\b[\s\S]*$/i, '')
  }
  fixed = cleanVoice(fixed)
  if (!fixed || fixed === cleanVoice(sentence)) return ''
  if (isSummaryCloserSentence(fixed)) return ''
  return /[.!?]$/.test(fixed) ? fixed : `${fixed}.`
}

export type AnswerVoiceOpts = {
  previous?: string[]
  state?: CreatureState | null
  repairDigits?: boolean
  repairEndings?: boolean
}

/**
 * Clean an answer for the live voice: drop trailing until fragments and
 * formula closers, drop repeated/stored closers, and keep it ending on the
 * last real act. For stored repair, invented digit phrases are stripped too.
 */
export const repairAnswerText = (raw: unknown, opts: AnswerVoiceOpts = {}): string => {
  const original = cleanVoice(raw)
  if (!original) return ''
  let text = repairDanglingQuote(stripTrailingUntilFragment(repairTenseBreak(original)))
  let sentences = splitSentences(text)
    .map((x) => repairMissingSubject(x))
    .filter((x) => x && !isBarePlaceSentence(x))
  if (!sentences.length) sentences = splitSentences(text)
  if (!sentences.length) return ''
  const keepMin = 1
  while (sentences.length > keepMin && isTrailingCloserSentence(sentences[sentences.length - 1]!)) sentences.pop()
  // a repeated or stored closer sentence is not kept, unless it is the only line
  const prev = opts.previous ?? []
  const stored = new Set(previousClosers(prev))
  while (sentences.length > 1) {
    const last = sentences[sentences.length - 1]!
    const key = normalizeSentence(last)
    if (isTrailingCloserSentence(last) || stored.has(key)) {
      sentences.pop()
      continue
    }
    break
  }
  // a formula summary sentence anywhere in the answer is not part of the real act
  if (sentences.length > 1) {
    const real = sentences.filter((x) => !isSummaryCloserSentence(x))
    if (real.length) sentences = real
  }
  // a single-sentence summary clause loses the formula and ends on its real part
  if (sentences.length === 1 && isSummaryCloserSentence(sentences[0]!)) {
    const kept = stripSummaryClause(sentences[0]!)
    const cleanKept = opts.repairDigits ? stripUnsourcedDigits(kept, opts.state) : kept
    return cleanVoice(cleanKept)
  }
  text = sentences.join(' ')
  if (opts.repairDigits) text = stripUnsourcedDigits(text, opts.state)
  // remove a bare fragment ending only in stored repair; source validation rejects it
  if (opts.repairEndings && lineEndsOnFragment(text)) {
    let trimmed = text
    for (let i = 0; i < 6 && trimmed && lineEndsOnFragment(trimmed); i += 1) {
      trimmed = cleanVoice(trimmed.replace(/\s+\S+$/g, '')).replace(/[\s,;:\-]+$/g, '')
    }
    if (trimmed) text = /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`
  }
  return cleanVoice(text)
}

/** Reject an answer line that still has an unsourced digit or bare fragment. */
export const answerVoiceFault = (raw: unknown, state?: CreatureState | null): string => {
  const s = cleanVoice(raw)
  if (!s) return 'answer is empty'
  if (hasActCountPhrase(s)) return 'answer speaks an act count'
  const digit = unsourcedDigitFault(s, state)
  if (digit) return digit
  if (lineEndsOnFragment(s)) return 'answer ends on a bare fragment'
  return ''
}

/** Clean a like thing: strip trailing until fragment and invented number phrases. */
export const repairLikeThing = (raw: unknown, state?: CreatureState | null): string => {
  let s = stripTrailingUntilFragment(cleanVoice(raw))
  s = stripUnsourcedDigits(s, state)
  s = s.replace(/[.!?]+$/g, '').trim()
  return cleanVoice(s)
}

/** Stored like rows must be whole short phrases, not shortened answers. */
export const repairStoredLikeThing = (raw: unknown, state?: CreatureState | null): string => {
  const s = repairLikeThing(raw, state)
  if (!s || !likeThingVoiceFault(s, state)) return s
  const looked = s.match(/^(?:i\s+)?(?:looked at|look at|examined|watched|studied|saw|see)\s+(.+)$/i)
  if (looked) {
    const phrase = cleanVoice(looked[1]!.replace(/,\s*.*$/, ''))
    if (phrase && !likeThingVoiceFault(phrase, state)) return phrase
  }
  if (s.includes(',')) {
    const cut = cleanVoice(s.split(',')[0])
    if (cut && !likeThingVoiceFault(cut, state)) return cut
  }
  let t = s
  const words = t.split(/\s+/)
  if (words.length > 12) t = cleanVoice(words.slice(0, 12).join(' ')).replace(/[,;:]+$/g, '')
  for (let i = 0; i < 20 && t && likeThingVoiceFault(t, state); i += 1) {
    const m = t.match(/\s+\S+$/)
    if (!m) break
    const stripped = cleanVoice(t.slice(0, m.index)).replace(/[,;:]+$/g, '')
    if (!stripped || stripped === t) break
    t = stripped
  }
  return t && !likeThingVoiceFault(t, state) ? t : s
}

/** A like thing must be whole and speakable, not a clipped answer. */
export const likeThingVoiceFault = (raw: unknown, state?: CreatureState | null): string => {
  const s = cleanVoice(raw)
  if (!s) return 'like thing is empty'
  if (hasActCountPhrase(s)) return 'like thing speaks an act count'
  if (/\s+until\s+/i.test(s)) {
    const stripped = stripTrailingUntilFragment(s)
    if (stripped !== s) return 'like thing has a trailing until fragment'
  }
  const digit = unsourcedDigitFault(s, state)
  if (digit) return digit
  if (lineEndsOnFragment(s)) return 'like thing ends on a bare fragment'
  if (s.split(/\s+/).length > 12) return 'like thing is a shortened answer'
  if (/[,;]$/.test(s)) return 'like thing is clipped'
  return ''
}

/** Keep a plan goal only when the plan holds at least one real step. */
export const syncPlanGoalSteps = (plan: unknown, goal?: string): boolean => {
  if (!plan || typeof plan !== 'object') return false
  const p = plan as { goal?: string; steps?: unknown[]; acts?: { do?: unknown }[] }
  let changed = false
  const acts = Array.isArray(p.acts) ? p.acts.map((a) => String(a?.do ?? '').trim()).filter(Boolean) : []
  const oldSteps = Array.isArray(p.steps) ? p.steps.map((s) => String(s ?? '').trim()).filter(Boolean) : []
  const steps = acts.length ? acts : oldSteps
  if (steps.length) {
    if (!Array.isArray(p.steps) || JSON.stringify(p.steps) !== JSON.stringify(steps)) {
      p.steps = steps
      changed = true
    }
    if (goal && !p.goal) {
      p.goal = goal
      changed = true
    }
  } else {
    if (Array.isArray(p.steps) && p.steps.length) {
      p.steps = []
      changed = true
    }
    if (p.goal) {
      p.goal = ''
      changed = true
    }
  }
  return changed
}

/** Current local day rows are the live rows repaired in state. */
export const isCurrentDayAt = (at: unknown, state: CreatureState): boolean => {
  const day = state.localDate || ''
  if (!day) return true
  const ms = Date.parse(String(at ?? ''))
  if (!Number.isFinite(ms)) return false
  return carryLocalDateKey(new Date(ms)) === day || String(at ?? '').slice(0, 10) === day
}

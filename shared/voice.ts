import type { CreatureState } from './types'
import { carryLocalDateKey } from './day-carry'
import { meterFault, repairMeterText } from './meter'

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

/**
 * His own body in his own first-person words: "your hands" is "my hands".
 * Quoted words (the notice board, Corbin's lines) stay exactly as they are.
 * Only body ownership and his own making are touched; "your request" and
 * "Since your last message" are Corbin's and stay.
 */
const OWN_BODY_NOUN = 'hands?|body|face|head|back|eyes?|arms?|legs?|feet|foot|knees?|fingers?|thumbs?|chest|heart|shoulders?|skin|bones?|mouth|lips?|ears?|hair|neck'
const isLetter = (ch: string | undefined): boolean => Boolean(ch && /[A-Za-z]/.test(ch))
const repairOwnBodySegment = (segment: string): string => {
  if (!segment) return segment
  return segment
    .replace(new RegExp(`\\byour\\s+(own\\s+)?(${OWN_BODY_NOUN})\\b`, 'gi'), (m, own: string | undefined, part: string) => {
      const cap = m[0] === m[0]?.toUpperCase() && m[0] !== m[0]?.toLowerCase()
      return `${cap ? 'My' : 'my'} ${own ?? ''}${part}`
    })
    .replace(/\byourself\b/gi, (m) => (m[0] === m[0]?.toUpperCase() && m[0] !== m[0]?.toLowerCase() ? 'Myself' : 'myself'))
    .replace(/\bwhat you (made|make|built|painted|carved|wove|wrote|drew|created)\b/gi, (m, verb: string) => {
      const cap = m[0] === m[0]?.toUpperCase() && m[0] !== m[0]?.toLowerCase()
      return `${cap ? 'What' : 'what'} I ${verb}`
    })
}

const mapOutsideQuotes = (text: string, map: (segment: string) => string): string => {
  let out = ''
  let plain = ''
  let quote = ''
  const flush = (): void => {
    if (!plain) return
    out += map(plain)
    plain = ''
  }
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!
    if (quote) {
      out += ch
      if (quote === '”' && ch === '”') quote = ''
      else if (quote === '’' && ch === '’') quote = ''
      else if (quote === '"' && ch === '"') quote = ''
      else if (quote === "'" && ch === "'" && !(isLetter(text[i - 1]) && isLetter(text[i + 1]))) quote = ''
      continue
    }
    if (ch === '"') {
      flush()
      quote = '"'
      out += ch
      continue
    }
    if (ch === '“') {
      flush()
      quote = '”'
      out += ch
      continue
    }
    if (ch === '‘') {
      flush()
      quote = '’'
      out += ch
      continue
    }
    if (ch === "'" && !(isLetter(text[i - 1]) && isLetter(text[i + 1]))) {
      flush()
      quote = "'"
      out += ch
      continue
    }
    plain += ch
  }
  flush()
  return out
}

export const repairOwnBodyOwnership = (raw: unknown): string => {
  const text = String(raw ?? '')
  if (!text) return text
  return mapOutsideQuotes(text, repairOwnBodySegment)
}

const ownBodyBug = (segment: string): boolean =>
  new RegExp(
    `\\byour\\s+(own\\s+)?(${OWN_BODY_NOUN})\\b|\\byourself\\b|\\bwhat you (made|make|built|painted|carved|wove|wrote|drew|created)\\b`,
    'i',
  ).test(segment)

const asFirstPersonWord = (word: string, source: string): string => {
  const cap = source[0] === source[0]?.toUpperCase() && source[0] !== source[0]?.toLowerCase()
  return cap ? `${word[0]!.toUpperCase()}${word.slice(1)}` : word
}

const OBJECT_PREPS = 'of|to|for|with|at|from|about|around|near|beside|behind|before|after|toward|towards|against|into|onto|upon|over|under|between|without|within|by|on|in|like|unlike'
const OBJECT_VERBS = 'tell|told|give|gave|show|showed|ask|asked|help|helped|let|make|made|keep|kept|find|found|see|saw|hear|heard|watch|watched|call|called|bring|brought|take|took|hand|handed|leave|left|put|teach|taught|meet|met|greet|greeted|stop|stopped|wake|woke|pass|passed|reach|reached|catch|caught|pay|paid|serve|served|join|joined|follow|followed|lead|led|guide|guided|remind|reminded|reminds'
const toOwnFirstPersonSegment = (segment: string): string => {
  if (!segment) return segment
  return segment
    .replace(/\b(?:you're|you’re)\b/gi, 'I am')
    .replace(/\b(?:you've|you’ve)\b/gi, 'I have')
    .replace(/\b(?:you'll|you’ll)\b/gi, 'I will')
    .replace(/\b(?:you'd|you’d)\b/gi, 'I would')
    .replace(/\byourself\b/gi, (m) => asFirstPersonWord('myself', m))
    .replace(/\byours\b/gi, (m) => asFirstPersonWord('mine', m))
    .replace(/\byour\b/gi, (m) => asFirstPersonWord('my', m))
    .replace(new RegExp(`\\b(${OBJECT_PREPS})\\s+you\\b`, 'gi'), (_m, prep: string) => `${prep} me`)
    .replace(new RegExp(`\\b(${OBJECT_VERBS})\\s+you\\b`, 'gi'), (_m, verb: string) => `${verb} me`)
    .replace(/\byou\b/gi, 'I')
}

/**
 * A memory row is given back to him as his own memory. When it still holds
 * second-person words for his own body, the whole row becomes his first person:
 * "You stood still ... out of your hands" is "I stood still ... out of my hands".
 * Quoted spans stay exactly as they are, and a row with no own-body bug is
 * returned byte for byte.
 */
export const repairMemoryRow = (raw: unknown): string => {
  const text = String(raw ?? '')
  if (!text) return text
  let bug = false
  mapOutsideQuotes(text, (segment) => {
    if (ownBodyBug(segment)) bug = true
    return segment
  })
  if (!bug) return text
  let secondPerson = false
  let checked = false
  mapOutsideQuotes(text, (segment) => {
    if (!checked) {
      const part = segment.trimStart()
      if (part) {
        checked = true
        secondPerson = /^(?:You|Your|You're|You’ve|You'll|You'd)\b/i.test(part)
      }
    }
    return segment
  })
  if (secondPerson) return mapOutsideQuotes(text, toOwnFirstPersonSegment)
  return repairOwnBodyOwnership(text)
}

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


const CAP_SUBJECT_START_RE = /^(?:i|we|you|he|she|they|it|there|this|that|these|those|the|a|an|my|his|her|our|their|each|every|one|something|nothing)\b/i
const CAP_LEAD_START_RE = /^(?:at|in|on|today|then|after|before|near|from|inside|outside|under|over|by|while|when|since|during)\b[\s\S]*\b(?:i|we|he|she|they)\b/i
const CAP_FRAGMENT_START_RE = /^(?:only|just|simply|dark|light|cold|warm|felt|walking|returning|like|no|not|0|1|2|3|4|5|6|7|8|9)\b/i
const CAP_IRREG_VERB_RE = /\b(?:is|are|was|were|am|be|been|being|has|have|had|do|does|did|can|could|will|would|shall|should|may|might|must|went|gone|go|goes|came|come|became|become|held|hold|kept|keep|left|leave|rested|rest|ended|end|filled|fill|turned|turn|settled|settle|grew|grow|stayed|stay|seemed|seem|felt|feel|knew|know|saw|see|found|find|made|make|sat|sit|stood|stand|set|lay|lies?|lit|read|wrote|write|took|take|put|cut|dug|dig|hung|hang|wove|weave|fed|feed|fell|fall|rose|rise|ran|run|ate|eat|drank|drink|slept|sleep|woke|wake|spoke|speak|said|say|told|tell|thought|think|brought|bring|bought|buy|caught|catch|taught|teach|fought|fight|drew|draw|drawn|threw|throw|thrown|blew|blow|blown|known|grown|shown|given|taken|written|spoken|broken|chosen|worn|torn|born)\b/i
const CAP_PAST_VERB_RE = /\b(?:[a-z]{3,}ed|sat|stood|held|kept|left|made|found|saw|heard|dug|lit|read|wrote|set|put|cut|hung|wove|built)\b/i
const CAP_GENERIC_RE = /\b(?:meaning|purposes?|final answers?|no answers?|what i had|what i did|what i am|the answer (?:is|was)|the days? pass(?:es)?|that was all|that is all|that is enough|these acts|each act|every act|these small acts|the doing was|each wonder|beyond that|not knowing why|without knowing|what it meant|same walked|that was what|what i left behind|asked of me|these moments|only knew|i did not know|i do not know)\b/i
const CAP_WEAK_FIRST_RE = /^i\b[\s\S]*\b(?:did not know|do not know|did not need|did not have|did not had|only knew|had only|have only|was rivet|will not name|only the|had no|have no|no purpose|no meaning|i was here|i am here|that is all)\b/i
const CAP_THING_RE = /\b(?:yard|garden|bed|row|soil|seed|seeds|bean|beans|green|greens|plant|plants|pot|pots|water|pond|seat|bench|street|porch|house|studio|easel|shelf|workbench|rail|footbridge|bridge|tree|sand|sandbox|mound|clutter|path|paths|reeds|mat|fire|pit|ash|stone|stones|jetty|paper|page|note|notice|board|picture|painting|carving|patch|clay|wood|plank|planks|hand|hands|cold|sun|light|sky|air|wind|rain|ground|grass|flower|flowers|leaf|leaves|net|bucket|barrow|wheelbarrow|spool|thread|cloth|box|crate|table|chair|door|window|roof|wall|fence|gate|stair|step|steps|frame|brush|pencil|crayon|paint|ink)\b/i
const CAP_OBS_RE = /\b(?:was|were|is|are|became|looked out|watched|saw|noticed|held|stayed|remained|rested|filled|turned|cleared|opened|closed|settled|ended|lasted|glowed|shone|rose|fell|grew|went out|gone|bare|safe|clean|clear|empty|quiet|firm|cold|warm|grey|gray|dark|light)\b/i
const CAP_OUTCOME_RE = /\b(?:again|now|still|already|gone|clear|opened|closed|empty|full|bare|dry|cold|warm|quiet|safe|held|firm|settled|set|ready|done|burning|rested|ended|lasted|went out|under|over|into|onto)\b/i

const capEnded = (s: string): string => {
  const t = cleanVoice(s)
  return /[.!?]$/.test(t) ? t : `${t}.`
}

const isWholeAnswerSentence = (sentence: string): boolean => {
  const s = cleanVoice(sentence)
  if (!s) return false
  const bare = s.replace(/[.!?]+$/g, '')
  const words = bare.split(/\s+/).filter(Boolean)
  if (words.length < 2) return false
  if (CAP_FRAGMENT_START_RE.test(bare)) return false
  if (!CAP_SUBJECT_START_RE.test(bare) && !CAP_LEAD_START_RE.test(bare)) return false
  if (/^(?:and|but|or|so|because|which|that|who|then|while|until|with|without|as)\b/i.test(bare)) return false
  if (isBarePlaceSentence(s)) return false
  if (words.length === 2 && !/^(?:i|we|you|he|she|they|it)\s+(?:sat|stood|slept|woke|left|went|saw|dug|read|wrote|made|found|kept|held|put|cut|lit|ran|ate|drank|sang|felt|knew|had|was|is|did|do)\b/i.test(bare)) return false
  if (!CAP_IRREG_VERB_RE.test(bare) && !CAP_PAST_VERB_RE.test(bare) && !CONCRETE_ACT_RE.test(bare)) return false
  return true
}

const isWeakAnswerSentence = (sentence: string): boolean => {
  const s = cleanVoice(sentence)
  if (!s) return true
  if (!isWholeAnswerSentence(s)) return true
  const low = s.toLowerCase()
  const concrete = CONCRETE_ACT_RE.test(low)
  const startsAct = /^i\b/i.test(s) && concrete
  const negativeI = /^i\s+(?:did not|do not|didn't|don't|cannot|can't|never|will not|won't)\b/i.test(s)
  if (negativeI) return true
  if (isSummaryCloserSentence(s) && !startsAct) return true
  if (isSelfCommentSentence(s) && !startsAct) return true
  if (CAP_GENERIC_RE.test(low) && !concrete) return true
  if (CAP_WEAK_FIRST_RE.test(low)) return true
  return false
}

const answerSentenceStrength = (sentence: string): number => {
  const low = sentence.toLowerCase()
  let score = 0
  if (CAP_THING_RE.test(low)) score += 3
  if (CAP_OBS_RE.test(low)) score += 3
  if (/^(?:the|it|there|this|that|these|those|my|his|her)\b/i.test(sentence)) score += 2
  if (/\b(?:because|so)\b/i.test(low)) score += 2
  if (CAP_OUTCOME_RE.test(low)) score += 2
  if (/\b(?:looked out|looked closely|watched|saw|noticed|held firm|was bare|were gone|was gone|settled|went out|rested|filled)\b/i.test(low)) score += 3
  if (/^i\b/i.test(sentence) && CONCRETE_ACT_RE.test(low)) score += 1
  return score
}

/**
 * One shared answer length rule: keep at most three whole sentences.
 * Keep the first act sentence, then the strongest real observation or outcome
 * sentence, then the because or closing sentence; drop the rest. Never cut a
 * clause, never keep a subjectless fragment, never repeat a sentence. Three or
 * fewer distinct sentences stay unchanged. Idempotent.
 */
export const capAnswerSentences = (raw: unknown): string => {
  const text = cleanVoice(raw)
  if (!text) return ''
  const sentences = splitSentences(text)
  if (!sentences.length) return ''
  const seen = new Set<string>()
  const unique: string[] = []
  for (const s of sentences) {
    const key = normalizeSentence(s)
    if (!key || seen.has(key)) continue
    seen.add(key)
    unique.push(s)
  }
  if (!unique.length) return ''
  if (unique.length <= 3) return unique.join(' ')
  const real = unique.filter((s) => !isWeakAnswerSentence(s))
  const usable = real.length ? real : unique.slice(0, 3)
  if (usable.length <= 3) return usable.map(capEnded).join(' ')
  const first = usable[0]!
  const after = usable.slice(1)
  if (!after.length) return capEnded(first)
  const closing = after[after.length - 1]!
  const middle = after.slice(0, -1)
  if (!middle.length) return [first, closing].map(capEnded).join(' ')
  let best = middle[0]!
  let bestScore = answerSentenceStrength(best)
  for (const s of middle.slice(1)) {
    const score = answerSentenceStrength(s)
    if (score > bestScore) {
      best = s
      bestScore = score
    }
  }
  return [first, best, closing].map(capEnded).join(' ')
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

/**
 * One tense rule for a whole answer: the builder writes acts in the past tense,
 * so a past-tense act and a present-tense observation or act in one answer are
 * mixed. Convert the present finite verbs to the past without adding facts.
 */
const PRESENT_BE_HAVE_DO: Record<string, string> = {
  is: 'was',
  are: 'were',
  am: 'was',
  "isn't": "wasn't",
  "aren't": "weren't",
  has: 'had',
  have: 'had',
  "hasn't": "hadn't",
  "haven't": "hadn't",
  do: 'did',
  does: 'did',
  "don't": "didn't",
  "doesn't": "didn't",
}

const PRESENT_THIRD_PAST: Record<string, string> = {
  stays: 'stayed',
  holds: 'held',
  walks: 'walked',
  stands: 'stood',
  sits: 'sat',
  looks: 'looked',
  watches: 'watched',
  rests: 'rested',
  pushes: 'pushed',
  pulls: 'pulled',
  carries: 'carried',
  opens: 'opened',
  closes: 'closed',
  turns: 'turned',
  falls: 'fell',
  grows: 'grew',
  waits: 'waited',
  lies: 'lay',
  reads: 'read',
  writes: 'wrote',
  paints: 'painted',
  shapes: 'shaped',
  faces: 'faced',
  remains: 'remained',
  becomes: 'became',
  keeps: 'kept',
  feels: 'felt',
  seems: 'seemed',
  means: 'meant',
  knows: 'knew',
  thinks: 'thought',
  sees: 'saw',
  hears: 'heard',
  says: 'said',
  tells: 'told',
  gives: 'gave',
  makes: 'made',
  takes: 'took',
  finds: 'found',
  leaves: 'left',
  sets: 'set',
  puts: 'put',
  cuts: 'cut',
  digs: 'dug',
  plants: 'planted',
  waters: 'watered',
  picks: 'picked',
  sweeps: 'swept',
  cleans: 'cleaned',
  moves: 'moved',
  wonders: 'wondered',
  works: 'worked',
  plays: 'played',
  drops: 'dropped',
  lifts: 'lifted',
  fills: 'filled',
  pours: 'poured',
  brushes: 'brushed',
  wipes: 'wiped',
  scrubs: 'scrubbed',
  weeds: 'weeded',
  scrapes: 'scraped',
  bails: 'bailed',
  coils: 'coiled',
  crosses: 'crossed',
  gathers: 'gathered',
  floats: 'floated',
  skips: 'skipped',
  touches: 'touched',
  hangs: 'hung',
  runs: 'ran',
  eats: 'ate',
  drinks: 'drank',
  sleeps: 'slept',
  wakes: 'woke',
  begins: 'began',
  brings: 'brought',
  buys: 'bought',
  catches: 'caught',
  chooses: 'chose',
  comes: 'came',
  draws: 'drew',
  drives: 'drove',
  forgets: 'forgot',
  freezes: 'froze',
  goes: 'went',
  hides: 'hid',
  loses: 'lost',
  meets: 'met',
  pays: 'paid',
  rides: 'rode',
  rises: 'rose',
  shakes: 'shook',
  shines: 'shone',
  shoots: 'shot',
  sings: 'sang',
  sinks: 'sank',
  speaks: 'spoke',
  spends: 'spent',
  sticks: 'stuck',
  strikes: 'struck',
  swims: 'swam',
  tears: 'tore',
  throws: 'threw',
  understands: 'understood',
  wears: 'wore',
  wins: 'won',
  shows: 'showed',
}

const PRESENT_BASE_PAST: Record<string, string> = {
  stay: 'stayed',
  hold: 'held',
  walk: 'walked',
  stand: 'stood',
  sit: 'sat',
  look: 'looked',
  watch: 'watched',
  rest: 'rested',
  push: 'pushed',
  pull: 'pulled',
  carry: 'carried',
  open: 'opened',
  close: 'closed',
  turn: 'turned',
  fall: 'fell',
  grow: 'grew',
  wait: 'waited',
  lie: 'lay',
  write: 'wrote',
  paint: 'painted',
  shape: 'shaped',
  face: 'faced',
  remain: 'remained',
  become: 'became',
  keep: 'kept',
  feel: 'felt',
  seem: 'seemed',
  mean: 'meant',
  know: 'knew',
  think: 'thought',
  see: 'saw',
  hear: 'heard',
  say: 'said',
  tell: 'told',
  give: 'gave',
  make: 'made',
  take: 'took',
  find: 'found',
  leave: 'left',
  dig: 'dug',
  plant: 'planted',
  water: 'watered',
  pick: 'picked',
  sweep: 'swept',
  clean: 'cleaned',
  move: 'moved',
  wonder: 'wondered',
  work: 'worked',
  play: 'played',
  drop: 'dropped',
  lift: 'lifted',
  fill: 'filled',
  pour: 'poured',
  brush: 'brushed',
  wipe: 'wiped',
  scrub: 'scrubbed',
  weed: 'weeded',
  scrape: 'scraped',
  bail: 'bailed',
  coil: 'coiled',
  cross: 'crossed',
  gather: 'gathered',
  float: 'floated',
  skip: 'skipped',
  touch: 'touched',
  hang: 'hung',
  run: 'ran',
  eat: 'ate',
  drink: 'drank',
  sleep: 'slept',
  wake: 'woke',
  begin: 'began',
  bring: 'brought',
  buy: 'bought',
  catch: 'caught',
  choose: 'chose',
  come: 'came',
  draw: 'drew',
  drive: 'drove',
  forget: 'forgot',
  freeze: 'froze',
  go: 'went',
  hide: 'hid',
  lose: 'lost',
  meet: 'met',
  pay: 'paid',
  ride: 'rode',
  rise: 'rose',
  shake: 'shook',
  shine: 'shone',
  shoot: 'shot',
  sing: 'sang',
  sink: 'sank',
  speak: 'spoke',
  spend: 'spent',
  stick: 'stuck',
  strike: 'struck',
  swim: 'swam',
  tear: 'tore',
  throw: 'threw',
  understand: 'understood',
  wear: 'wore',
  win: 'won',
  show: 'showed',
  stop: 'stopped',
  start: 'started',
  place: 'placed',
  try: 'tried',
  ask: 'asked',
  answer: 'answered',
  tend: 'tended',
  trim: 'trimmed',
}

const AMBIG_SAME: Record<string, string> = {
  set: 'set',
  put: 'put',
  cut: 'cut',
  read: 'read',
  hit: 'hit',
  hurt: 'hurt',
  let: 'let',
  shut: 'shut',
  spread: 'spread',
  cost: 'cost',
  quit: 'quit',
  fit: 'fit',
  split: 'split',
  burst: 'burst',
  cast: 'cast',
  shed: 'shed',
}

const RISKY_THIRD = new Set([
  'walks', 'stands', 'looks', 'rests', 'turns', 'falls', 'lies', 'paints', 'faces', 'leaves',
  'works', 'plays', 'plants', 'waters', 'picks', 'sweeps', 'moves', 'wonders', 'drops', 'lifts', 'fills',
  'pours', 'brushes', 'wipes', 'scrubs', 'weeds', 'scrapes', 'bails', 'coils', 'crosses', 'gathers',
  'floats', 'skips', 'touches', 'hangs', 'runs', 'eats', 'drinks', 'sleeps', 'wakes', 'tears', 'shows',
  'sticks', 'trims', 'tends', 'cuts', 'puts',
])

const SUBJECT_PRONOUN = new Set(['i', 'we', 'they', 'you'])
const THIRD_PRONOUN = new Set(['it', 'he', 'she', 'this', 'that', 'there', 'who'])
const DETERMINER = new Set(['the', 'a', 'an', 'my', 'his', 'her', 'its', 'our', 'your', 'this', 'that', 'these', 'those', 'all', 'some', 'many', 'no'])
const MODAL = new Set(['can', 'could', 'will', 'would', 'should', 'may', 'might', 'must'])
const VERB_LINK = new Set(['and', 'then', 'but', 'so', 'or', 'not', 'never', "don't", "doesn't", "didn't", 'still', 'also', 'just', 'often', 'always'])
const PREPOSITION = new Set(['about', 'of', 'in', 'on', 'at', 'with', 'for', 'from', 'to', 'by', 'into', 'over', 'under', 'through', 'until', 'near', 'beside', 'behind', 'around', 'from', 'as'])
const ADVERB = new Set(['still', 'also', 'just', 'often', 'always', 'now', 'only', 'then'])
const PERCEPTION = new Set(['watched', 'watch', 'saw', 'see', 'heard', 'hear', 'felt', 'feel', 'let', 'help', 'helped'])
const AUX_DO = new Set(['do', 'does', 'did', "don't", "doesn't", "didn't"])
const BASE_SUBJECT_VERBS = new Set([
  'wait', 'grow', 'stand', 'sit', 'look', 'lie', 'fall', 'face', 'remain', 'become', 'keep', 'feel', 'seem', 'mean',
  'stay', 'hold', 'rest', 'walk', 'turn', 'open', 'close', 'shine', 'hang', 'wait', 'waites', 'run', 'move', 'tend',
])
const NON_PAST_ED = new Set(['seed', 'need', 'feed', 'speed', 'breed', 'shed', 'sled', 'red', 'bed', 'wed', 'bread', 'instead', 'hundred', 'sacred', 'naked', 'wicked', 'kindred', 'hatred', 'rugged', 'ragged', 'jagged', 'dogged', 'aged', 'beloved', 'blessed', 'crooked', 'used'])

const PAST_FORMS = new Set<string>([
  ...Object.values(PRESENT_BE_HAVE_DO),
  ...Object.values(PRESENT_THIRD_PAST),
  ...Object.values(PRESENT_BASE_PAST),
  ...Object.values(AMBIG_SAME),
  'made', 'gave', 'took', 'found', 'held', 'kept', 'left', 'felt', 'knew', 'thought', 'saw', 'heard', 'said', 'told',
  'came', 'went', 'ran', 'sat', 'stood', 'put', 'cut', 'read', 'hung', 'dug', 'built', 'broke', 'wrote', 'spoke',
  'woke', 'chose', 'drove', 'ate', 'drank', 'slept', 'fell', 'flew', 'grew', 'threw', 'drew', 'shook', 'sang', 'sank',
  'swam', 'began', 'became', 'forgot', 'froze', 'hid', 'rode', 'rose', 'shone', 'shot', 'showed', 'shut', 'sought',
  'spent', 'stuck', 'struck', 'swept', 'swung', 'taught', 'tore', 'understood', 'wove', 'lit', 'burned', 'caught',
  'brought', 'bought', 'fought', 'paid', 'sent', 'lost', 'won', 'wore', 'met', 'led', 'kept', 'had', 'did', 'was', 'were',
])

/** Replace quote spans with spaces so quoted words never get inflected. */
const maskQuotes = (text: string): string => {
  const chars = text.split('')
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]!
    if (ch !== '"' && !(ch === "'" && (i === 0 || /[\s:,(]/.test(chars[i - 1]!)))) continue
    const end = text.indexOf(ch, i + 1)
    if (end <= i + 1) continue
    for (let k = i; k <= end; k += 1) chars[k] = ' '
    i = end
  }
  return chars.join('')
}

type TenseToken = { lower: string; word: string; start: number; end: number; prev: string[] }

const tenseTokens = (masked: string): TenseToken[] => {
  const out: TenseToken[] = []
  let sentence: string[] = []
  let prevEnd = 0
  const re = /[A-Za-z]+(?:'[A-Za-z]+)?/g
  let m: RegExpExecArray | null
  while ((m = re.exec(masked))) {
    const gap = masked.slice(prevEnd, m.index)
    if (/[.!?]/.test(gap)) sentence = []
    const word = m[0]
    out.push({ lower: word.toLowerCase(), word, start: m.index, end: m.index + word.length, prev: sentence.slice(-4) })
    sentence.push(word.toLowerCase())
    prevEnd = m.index + word.length
  }
  return out
}

const trimAdverbs = (list: string[]): string[] => {
  const out = list.slice()
  while (out.length && ADVERB.has(out[out.length - 1]!)) out.pop()
  return out
}

const baseVerbContext = (tok: TenseToken, next: string): boolean => {
  const p = trimAdverbs(tok.prev)
  if (!p.length) return false
  const last = p[p.length - 1]!
  if (last === 'to' || MODAL.has(last) || DETERMINER.has(last) || PREPOSITION.has(last)) return false
  if (PERCEPTION.has(last) || AUX_DO.has(last)) return false
  if (p.length >= 2 && AUX_DO.has(p[p.length - 2]!)) return false
  if (SUBJECT_PRONOUN.has(last) || VERB_LINK.has(last)) return true
  if (p.length >= 2 && SUBJECT_PRONOUN.has(p[p.length - 2]!) && VERB_LINK.has(last)) return true
  if (PRESENT_BE_HAVE_DO[next] || PRESENT_THIRD_PAST[next] || ADVERB.has(next)) return false
  if (p.some((x, i) => i < p.length - 1 && PERCEPTION.has(x) && i >= p.length - 4)) return false
  if (!BASE_SUBJECT_VERBS.has(tok.lower)) return false
  if (p.length >= 2 && DETERMINER.has(p[p.length - 2]!)) return true
  if (p.length >= 3 && DETERMINER.has(p[p.length - 3]!) && !PREPOSITION.has(p[p.length - 2]!)) return true
  return false
}

const thirdVerbContext = (tok: TenseToken, next: string): boolean => {
  const p = trimAdverbs(tok.prev)
  if (!p.length) return false
  const last = p[p.length - 1]!
  if (THIRD_PRONOUN.has(last)) return true
  if (p.length >= 2 && THIRD_PRONOUN.has(p[p.length - 2]!)) return true
  // A previous verb or auxiliary marks a plural object noun such as "swept leaves".
  if (PAST_FORMS.has(last) || PRESENT_THIRD_PAST[last] || PRESENT_BASE_PAST[last] || PRESENT_BE_HAVE_DO[last]) return false
  const detSubject =
    (p.length >= 2 && DETERMINER.has(p[p.length - 2]!)) ||
    (p.length >= 3 && DETERMINER.has(p[p.length - 3]!) && !PREPOSITION.has(p[p.length - 2]!))
  if (!detSubject) return false
  if (
    next.endsWith('ing') ||
    PRESENT_BE_HAVE_DO[next] ||
    PRESENT_THIRD_PAST[next] ||
    PRESENT_BASE_PAST[next] ||
    PAST_FORMS.has(next) ||
    PREPOSITION.has(next) ||
    next === 'was' ||
    next === 'were' ||
    next === 'had' ||
    next === 'did'
  ) return false
  return true
}

const classifyPresent = (tokens: TenseToken[], index: number): string => {
  const tok = tokens[index]!
  const w = tok.lower
  const next = tokens[index + 1]?.lower ?? ''
  const before = trimAdverbs(tok.prev)
  // A modal takes the base verb: "can do", "will have", "could make". It is
  // never "can did", "will had" or "could made".
  if (before.length && MODAL.has(before[before.length - 1]!)) return ''
  if (PRESENT_BE_HAVE_DO[w]) {
    if ((w === 'do' || w === 'have') && tok.prev[tok.prev.length - 1] === 'to') return ''
    return PRESENT_BE_HAVE_DO[w]!
  }
  if (PRESENT_THIRD_PAST[w]) {
    if (RISKY_THIRD.has(w) && !thirdVerbContext(tok, next)) return ''
    return PRESENT_THIRD_PAST[w]!
  }
  if (PRESENT_BASE_PAST[w] && baseVerbContext(tok, next)) return PRESENT_BASE_PAST[w]!
  return ''
}

const isPastToken = (tok: TenseToken): boolean => {
  const w = tok.lower
  if (AMBIG_SAME[w]) {
    const last = tok.prev[tok.prev.length - 1] ?? ''
    return SUBJECT_PRONOUN.has(last) || last === 'had' || last === 'have' || last === 'has'
  }
  if (PAST_FORMS.has(w)) return true
  if (w.length >= 4 && /ed$/.test(w) && !NON_PAST_ED.has(w)) return true
  return false
}

type TenseScan = { past: boolean; present: boolean; firstPersonPresentAct: boolean; changes: { start: number; end: number; to: string }[] }

const scanAnswerTense = (raw: unknown): TenseScan => {
  const text = cleanVoice(raw)
  const masked = maskQuotes(text)
  const tokens = tenseTokens(masked)
  let past = false
  let present = false
  let firstPersonPresentAct = false
  const changes: { start: number; end: number; to: string }[] = []
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i]!
    if (isPastToken(tok)) past = true
    const to = classifyPresent(tokens, i)
    if (!to) continue
    present = true
    const prev = tok.prev
    const isFirstPerson = prev[prev.length - 1] === 'i' || (prev[prev.length - 2] === 'i' && (VERB_LINK.has(prev[prev.length - 1] ?? '') || prev[prev.length - 1] === 'still' || prev[prev.length - 1] === 'also'))
    if (isFirstPerson) firstPersonPresentAct = true
    if (to !== tok.lower) {
      const cap = /^[A-Z]/.test(tok.word)
      const out = cap ? `${to.charAt(0).toUpperCase()}${to.slice(1)}` : to
      changes.push({ start: tok.start, end: tok.end, to: out })
    }
  }
  return { past, present, firstPersonPresentAct, changes }
}

/**
 * Repair the old modal mistake: a modal followed by a past-tense form that the
 * tense pass itself produced ("what I can did now"). The modal takes the base
 * verb, so the words read "what I can do now".
 */
const MODAL_BASE: Record<string, string> = {
  did: 'do',
  does: 'do',
  was: 'be',
  were: 'be',
  had: 'have',
  made: 'make',
  took: 'take',
  gave: 'give',
  saw: 'see',
  went: 'go',
  wrote: 'write',
  kept: 'keep',
  found: 'find',
  held: 'hold',
  left: 'leave',
  felt: 'feel',
  knew: 'know',
  thought: 'think',
  heard: 'hear',
  said: 'say',
  told: 'tell',
  came: 'come',
  ran: 'run',
  sat: 'sit',
  stood: 'stand',
  put: 'put',
  cut: 'cut',
  built: 'build',
  broke: 'break',
  spoke: 'speak',
  woke: 'wake',
  chose: 'choose',
  drove: 'drive',
  ate: 'eat',
  drank: 'drink',
  slept: 'sleep',
  fell: 'fall',
  flew: 'fly',
  grew: 'grow',
  threw: 'throw',
  drew: 'draw',
  sang: 'sing',
  swam: 'swim',
  began: 'begin',
  became: 'become',
  forgot: 'forget',
  hid: 'hide',
  rode: 'ride',
  rose: 'rise',
  shone: 'shine',
  shot: 'shoot',
  shut: 'shut',
  spent: 'spend',
  stuck: 'stick',
  struck: 'strike',
  swept: 'sweep',
  swung: 'swing',
  taught: 'teach',
  tore: 'tear',
  understood: 'understand',
  lit: 'light',
  caught: 'catch',
  sold: 'sell',
  sent: 'send',
  met: 'meet',
  paid: 'pay',
  laid: 'lay',
  led: 'lead',
  fed: 'feed',
  read: 'read',
}
const MODAL_PAST = Object.keys(MODAL_BASE).concat(['been', 'done', 'gone', 'seen', 'written', 'taken', 'given', 'known', 'grown', 'drawn', 'shown', 'broken', 'spoken', 'chosen', 'eaten', 'fallen', 'forgotten', 'hidden', 'ridden', 'risen', 'sung', 'swum', 'begun', 'become', 'built', 'bought', 'brought', 'caught', 'dug', 'hung', 'lost', 'meant', 'paid', 'said', 'sent', 'sold', 'spent', 'taught', 'told', 'thought', 'understood', 'worn', 'won']).sort((a, b) => b.length - a.length)
export const repairModalTense = (raw: unknown): string => {
  const text = cleanVoice(raw)
  if (!text) return ''
  const pattern = new RegExp(`\\b(can|could|will|would|should|may|might|must)\\s+(${MODAL_PAST.join('|')})\\b`, 'gi')
  return cleanVoice(
    text.replace(pattern, (_m, modal: string, verb: string) => {
      const lower = verb.toLowerCase()
      const base = MODAL_BASE[lower] ?? (lower === 'been' || lower === 'be' ? 'be' : lower)
      return `${modal} ${base}`
    }),
  )
}

/** True when one answer mixes past-tense acts with present-tense observations or acts. */
export const answerTenseFault = (raw: unknown): string => {
  const scan = scanAnswerTense(raw)
  return scan.past && scan.present ? 'answer mixes past and present tense' : ''
}

/** Apply the one tense rule: convert present finite verbs to past when the answer has past acts or first-person present acts. */
export const normalizeAnswerTense = (raw: unknown): string => {
  const text = repairMeterText(repairModalTense(raw))
  if (!text) return ''
  const scan = scanAnswerTense(text)
  if (!(scan.past && scan.present)) return text
  if (!scan.changes.length) return text
  let out = text
  for (let i = scan.changes.length - 1; i >= 0; i -= 1) {
    const c = scan.changes[i]!
    out = `${out.slice(0, c.start)}${c.to}${out.slice(c.end)}`
  }
  return cleanVoice(out)
}

/** Repair old stored answer words with the same one tense rule, without adding words. */
export const repairAnswerTense = (raw: unknown): string => normalizeAnswerTense(raw)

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
  text = repairMeterText(text)
  text = repairOwnBodyOwnership(text)
  if (!text) return ''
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
    const meterKept = repairMeterText(kept)
    const cleanKept = opts.repairDigits ? stripUnsourcedDigits(meterKept, opts.state) : meterKept
    return cleanVoice(normalizeAnswerTense(repairOwnBodyOwnership(cleanKept)))
  }
  text = normalizeAnswerTense(sentences.join(' '))
  if (opts.repairDigits) text = stripUnsourcedDigits(text, opts.state)
  // remove a bare fragment ending only in stored repair; source validation rejects it
  if (opts.repairEndings && lineEndsOnFragment(text)) {
    let trimmed = text
    for (let i = 0; i < 6 && trimmed && lineEndsOnFragment(trimmed); i += 1) {
      trimmed = cleanVoice(trimmed.replace(/\s+\S+$/g, '')).replace(/[\s,;:\-]+$/g, '')
    }
    if (trimmed) text = /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`
  }
  return capAnswerSentences(cleanVoice(text))
}

/** Reject an answer line that still has an unsourced digit or bare fragment. */
export const answerVoiceFault = (raw: unknown, state?: CreatureState | null): string => {
  const s = cleanVoice(raw)
  if (!s) return 'answer is empty'
  if (meterFault(s)) return 'answer reads like a meter'
  if (hasActCountPhrase(s)) return 'answer speaks an act count'
  const digit = unsourcedDigitFault(s, state)
  if (digit) return digit
  if (lineEndsOnFragment(s)) return 'answer ends on a bare fragment'
  if (splitSentences(s).length > 3) return 'answer is longer than three sentences'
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

/**
 * Plain sentences for the lines Rivet says about himself.
 *
 * Machine lines and fragments leaked into planWhy, because, part notes,
 * intention titles and journal blocks. These are pure guards: a line that
 * fails is rebuilt as one whole plain sentence about the real act, never a
 * prefix glued to a fragment.
 */
import { plainWriting } from './words'

export const fixSayNames = (value: unknown): string =>
  String(value ?? '')
    .replace(/\bCurbin\b/g, 'Corbin')
    .replace(/\bcurbin\b/g, 'Corbin')

const clean = (value: unknown): string => String(value ?? '').replace(/\s+/g, ' ').trim()

const stripEnd = (value: string): string => value.replace(/[.,;:!?]+$/, '').trim()

/** True when a stored line he says carries machine text, a fragment, or second person. */
export function sayLineBad(value: unknown): boolean {
  const raw = clean(value)
  if (!raw) return true
  const line = plainWriting(fixSayNames(raw))
  if (!line) return true
  if (/\ba-\d{3,}\b/i.test(line)) return true
  if (/["\u201c\u201d]/.test(line)) return true
  if (/\?/.test(line)) return true
  if (/\bthe\s+(?:how|what|why|where|when|who|which)\b/i.test(line)) return true
  if (/^I want to see the\s+(?:how|what|why|where|when|who|which)\b/i.test(line)) return true
  if (/\bhow do i\b|\bwhat do i\b|\bhow to get\b|\bhow do you\b/i.test(line)) return true
  if (/\bI am carrying out\b/i.test(line)) return true
  if (/\bI am stepping away from\b/i.test(line)) return true
  if (/^I feel like .+ is the right thing\b/i.test(line)) return true
  if (/\b(?:you|your|you're|you've|yourself|yours)\b/i.test(line)) return true
  if (/\bCurbin\b/i.test(line)) return true
  if (/\bdemands my attention\b|\bproceed with my task\b|\bthe person's message appears\b/i.test(line)) return true
  if (/\b(?:the plan|replan|need is high|need high|the plan changes?)\b/i.test(line)) return true
  if (/\b(?:rest|curiosity|company|making|quiet)\s+needs?\b/i.test(line)) return true
  if (/\b(?:json|schema|token|tokens|prompt|output|valid|machine)\b/i.test(line)) return true
  if (/\bI want to (?!sing\b|bring\b|ring\b|swing\b|string\b|wing\b|thing\b|cling\b|fling\b|sting\b|wring\b)[a-z]{2,}ing\b/i.test(line)) return true
  if (/\b(?:I am|I'm|I feel) ready to (?!sing\b|bring\b|ring\b|swing\b|string\b|wing\b|thing\b|cling\b|fling\b|sting\b|wring\b)[a-z]{2,}ing\b/i.test(line)) return true
  if (/\bto (?:house|porch|garden|netcafe|pond|park|tree|board|easel|studio|journal|bench|jetty|sandbox)\b/i.test(line)) return true
  if (/\b(?:20\d{2}-\d{2}-\d{2}|UTC|\d{1,2}:\d{2})\b/.test(line)) return true
  if (/\bnow just now\b/i.test(line)) return true
  if (/\bI am choosing to (?:lakeside|kitchen|house|porch|garden|netcafe|pond|board|easel|studio|journal)\b/i.test(line)) return true
  if (/\bI am choosing to [a-z]+ now\b/i.test(line)) return true
  if (/\band I am pausing my plan\b/i.test(line)) return true
  if (/\b(?:see|look at|watch|find|make|paint|hold|touch|want)\s+It\b/.test(line)) return true
  if (/\b(?:the|a|an|to|of|for|and|with|at|on|in|from|about|my|your|its|is|are|was|were|but|or|so|because)\s*$/i.test(stripEnd(line))) return true
  return false
}

/** Map one leaked line to a plain first-person line when it has a known shape. */
function repairShape(raw: string): string {
  if (/^you did that a moment ago\b/i.test(raw)) return 'I did that a moment ago, so I want something else now'
  if (/\bCorbin left something that demands my attention\b/i.test(raw) || /\bCurbin left something that demands my attention\b/i.test(raw))
    return 'I want to answer Corbin before I leave'
  const feel = raw.match(/^I feel like (.+?) is the right thing\b/i)
  if (feel && feel[1]) {
    const thing = fixSayNames(plainWriting(feel[1]).trim())
    if (/^(?:stand|sit|walk|look|ponder|rest|make|paint|water|plant|read|write|go|be|take)\b/i.test(thing)) {
      if (/^stand and think\b/i.test(thing)) return 'I want to stand and think for a while'
      return `I want to ${thing}`
    }
  }
  const want = raw.match(/^I want to see the (.+)$/i)
  if (want && /^(?:how|what|why|where|when|who|which)\b/i.test(want[1] ?? '')) return 'I want to find an answer to my question'
  if (/^I am carrying out\b/i.test(raw)) return ''
  return ''
}

/** Return a plain line, or rebuild it from the fallback as one whole sentence. */
export function plainSay(raw: unknown, fallback = ''): string {
  const original = clean(raw)
  const line = plainWriting(fixSayNames(original))
  if (line && !sayLineBad(line)) return line
  const shaped = repairShape(original)
  if (shaped && !sayLineBad(shaped)) return shaped
  const fb = plainWriting(fixSayNames(clean(fallback)))
  if (fb && !sayLineBad(fb)) return fb
  if (fb) return fb
  return 'I want to take the next small step here'
}

const placeLabel = (value: unknown): string => {
  const raw = clean(value).replace(/^the\s+/i, '')
  if (!raw) return 'somewhere real'
  return `the ${raw}`
}

/** Adjectives that are view or mood words, not part of the thing's plain name. */
const STRAY_PAINT_WORDS = new Set([
  'wide', 'close', 'up', 'low', 'down', 'left', 'right', 'above', 'dark', 'bright', 'dim', 'pale', 'high',
])

/**
 * A plain name of the thing he drew: no trailing count, no stray view or mood
 * adjective, no quote marks. A subject key is never changed by this.
 */
export function plainPaintingName(raw: unknown): string {
  let text = clean(fixSayNames(raw))
    .replace(/[*_#`"]/g, '')
    .replace(/[.,;:!?]+$/g, '')
    .replace(/^(?:from\s+(?:the\s+)?(?:left|right|above|low down|low|below|high|away)|close up|wide)\s+/i, '')
    // A repeated view phrase in an old title is not a name: "the house in a
    // wide in a wide view with a bush" is simply the house.
    .replace(/\s+in a wide(?:\s+in a wide)+(?:\s+view)?(?:\s+with\s+(?:a|an|the)\s+[a-z]+)?$/i, '')
    .replace(/\s+in a wide$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  let words = text.split(/\s+/).filter(Boolean)
  // trailing counts and any stray count word are not part of a name
  words = words.filter((w) => !/^\d+$/.test(w))
  // "wide the house" is a view word in front of the thing, not its name
  while (words.length > 2 && STRAY_PAINT_WORDS.has(words[0]!.toLowerCase()) && /^(?:the|a|an)$/i.test(words[1]!)) words.shift()
  // "the dark sky" is the sky; a mood or view word is not the thing's name
  while (
    words.length >= 3 &&
    /^(?:the|a|an)$/i.test(words[0]!) &&
    STRAY_PAINT_WORDS.has(words[1]!.toLowerCase()) &&
    !STRAY_PAINT_WORDS.has(words[words.length - 1]!.toLowerCase())
  ) {
    words.splice(1, 1)
  }
  return words.join(' ').replace(/\s+/g, ' ').trim()
}

/** A plain plan part or goal phrase: no ask id, quote, template tail or lone capital. */
export function plainPartWhat(raw: unknown): string {
  let line = clean(fixSayNames(raw)).replace(/\s+/g, ' ').trim()
  if (!line) return 'take one small step'
  if (/\ba-\d{3,}\b/i.test(line) || /[?"\u201c\u201d]/.test(line) || /\banswer my ask\b/i.test(line)) {
    const m = line.match(/\babout\s+([a-z][a-z -]{1,30}?)\s*\??$/i)
    return m && m[1] ? `find an answer to my question about ${m[1].trim()}` : 'find an answer to my question'
  }
  line = line
    .replace(/\s*,?\s*and I am pausing my plan\b.*$/i, '')
    .replace(/\bkeep making until it feels real\b\.?$/i, '')
    .replace(/[.!?]+$/, '')
    .trim()
  if (/\bI want to see It\b|\bsee It\b|\bthe It\b/.test(line)) return 'look at what is here'
  line = line.replace(/\bIt\b/g, 'it')
  if (sayLineBad(`${line} now`) && /\.$/.test(line)) line = line.replace(/\.$/, '')
  return line || 'take one small step'
}

/** True when a reason line is one plain act sentence, with a tail or template removed. */
export const reasonHasFixedTail = (line: unknown): boolean =>
  /\band I am pausing my plan\b|\bI am still with what I chose:/i.test(clean(line))

/** A plain variant of a reason so no line repeats more than twice in a row. */
export function varyRepeatReason(
  line: string,
  previous: string[],
  action: unknown,
  params: Record<string, unknown> = {},
  field: 'why' | 'because' = 'why',
): string {
  const now = clean(line)
  const prev = previous.map((p) => clean(p).toLowerCase()).filter(Boolean)
  const repeated = prev.length >= 2 && prev[prev.length - 1] === now.toLowerCase() && prev[prev.length - 2] === now.toLowerCase()
  if (!repeated) return now
  const act = plainActPhrase(action, params)
  const options =
    field === 'because'
      ? [
          `I want to ${act} for now`,
          `I am choosing to ${act} now`,
          `I want to ${act} this time`,
          `I am turning to ${act} now`,
        ]
      : [
          `I am choosing to ${act} for now`,
          `I want to ${act}`,
          `I am choosing to ${act} this time`,
          `I am turning to ${act} now`,
        ]
  for (const option of options) {
    const low = option.toLowerCase()
    if (sayLineBad(option) || reasonHasFixedTail(option)) continue
    if (low === now.toLowerCase()) continue
    if (prev.length >= 2 && prev[prev.length - 2] === low) continue
    return option
  }
  return now
}

/** A plain verb phrase for a real act, without a subject. */
export function plainActPhrase(action: unknown, params: Record<string, unknown> = {}): string {
  const name = clean(action).toLowerCase()
  const to = placeLabel(params.to)
  const at = clean(params.at ?? params.what ?? params.target ?? '')
  const atPhrase = at ? placeLabel(at) : ''
  switch (name) {
    case 'walk':
      return `walk to ${to}`
    case 'lap':
      return 'take a slow walk around the yard'
    case 'sit':
      return 'sit down for a while'
    case 'porch':
      return 'sit on the porch for a while'
    case 'stand':
      return 'stand and look around for a while'
    case 'ponder':
      return 'sit and think for a while'
    case 'look':
      return atPhrase ? `look at ${atPhrase}` : 'look at what is here'
    case 'examine':
      return atPhrase ? `look at ${atPhrase}` : 'look at what is here'
    case 'water':
      return atPhrase ? `water ${atPhrase}` : 'water the garden'
    case 'plant': {
      const seed = clean(params.seed ?? params.what ?? params.target ?? '')
      return seed ? `plant ${/^(?:a|an|the|my)\b/i.test(seed) ? seed : `the ${seed}`}` : 'plant a seed'
    }
    case 'pick':
      return 'pick what is ripe'
    case 'stack':
      return 'stack what is here'
    case 'lakeside':
      return 'sit by the water for a while'
    case 'sky':
      return 'look at the sky for a while'
    case 'bailjetty':
      return 'bail water from the jetty'
    case 'tend':
      return 'tend the growing plant'
    case 'paint': {
      const named = plainPaintingName(params.title ?? params.subject ?? '')
      if (!named) return 'paint a picture'
      return `paint ${/^(?:a|an|the|my)\b/i.test(named) ? named : `the ${named}`}`
    }
    case 'draw':
      return 'draw a picture'
    case 'write':
    case 'page':
      return 'write a page in my journal'
    case 'readboard':
      return 'read the board'
    case 'pin':
      return 'pin a note on the board'
    case 'lookup':
      return 'look up an answer to my question'
    case 'scrape':
      return 'scrape the stone'
    case 'bucket':
      return 'fill the bucket with sand'
    case 'digsand':
      return 'dig in the sand'
    case 'pilesand':
      return 'pile the sand'
    case 'pushbarrow':
      return 'push the barrow of sand'
    case 'smoothsand':
      return 'smooth the sand'
    case 'touchwater':
      return 'touch the water'
    case 'obey':
      return 'answer Corbin'
    case 'ask':
      return 'ask a question'
    case 'wonder':
      return 'wonder about what is here'
    case 'rest':
      return 'rest for a while'
    case 'think':
      return 'think for a while'
    case 'clean':
      return 'clean up what is here'
    case 'mend':
      return 'mend what is broken'
    default:
      return 'do one small real thing here'
  }
}

/** A plain because line for the real act. */
export function plainBecauseFor(action: unknown, params: Record<string, unknown> = {}): string {
  if (clean(action).toLowerCase() === 'obey') return 'I want to answer Corbin before I leave'
  return `I want to ${plainActPhrase(action, params)}`
}

const partAsVerb = (partWhat: unknown): string => {
  const raw = clean(partWhat)
  if (!raw) return ''
  if (/\ba-\d+/i.test(raw) || /\banswer my ask\b/i.test(raw)) return 'find an answer to my question'
  const line = plainWriting(fixSayNames(raw))
  if (!line || sayLineBad(line)) return ''
  return stripEnd(line).replace(/^I want to\s+/i, '').replace(/^to\s+/i, '')
}

const isVerbPhrase = (text: string): boolean =>
  /^(?:walk|sit|stand|look|watch|keep|paint|plant|water|tend|pick|read|write|page|make|mend|clean|tidy|rest|ponder|think|wonder|check|find|follow|take|water|scrape|answer|ask|share|grow|cook|fix|help|play|sing|work|move|carry|sort|clear|draw|fold|sweep|dig|fill|push|pile|sculpt|examine|harvest|weed|prune|greet)\b/i.test(
    text,
  )

/** A plain first-person planWhy for a real act and plan choice. */
export function plainPlanWhyFor(
  action: unknown,
  params: Record<string, unknown> = {},
  partWhat: unknown = '',
  choice = 'follow',
): string {
  const rawPart = clean(partWhat)
  const act = plainActPhrase(action, params)
  const askish = /\ba-\d+/i.test(rawPart) || /\banswer my ask\b/i.test(rawPart) || /\bfind an answer to my question\b/i.test(rawPart)
  const part = partAsVerb(rawPart)
  if (choice === 'break' || choice === 'drop') {
    return `I am choosing to ${act} now`
  }
  if (choice === 'revise') return `I am changing my plan so I can ${act} now`
  if (choice === 'add') return `I am making room in my plan to ${act}`
  if (choice === 'replan') return `I am changing my plan to ${act} now`
  if (askish) {
    const topic = rawPart.match(/\babout\s+([a-z][a-z -]{1,30}?)\s*\??$/i)?.[1]?.trim()
    const about = topic ? ` about ${topic}` : ''
    if (String(action).toLowerCase() === 'walk') return `I am walking to the computer to look for an answer${about}`
    return `I am looking up an answer${about} now`
  }
  if (part && isVerbPhrase(part)) return `I am keeping to my plan to ${part}`
  if (part) return `I am keeping to my plan for ${part}`
  return `I am choosing to ${act} now`
}

const BARE_VERB_PHRASE: Record<string, string> = {
  plant: 'plant a seed',
  sit: 'sit a while',
  water: 'water the garden',
  look: 'look around',
  watch: 'watch the light',
  paint: 'paint a picture',
  write: 'write a page',
  read: 'read a while',
  walk: 'walk around the yard',
  rest: 'rest a while',
  tend: 'tend the garden',
  pick: 'pick what is ripe',
  stand: 'stand and look around',
  ponder: 'sit and think',
  think: 'think a while',
  clean: 'clean up what is here',
  mend: 'mend what is broken',
  scrape: 'scrape the stone',
}

const ACTION_TITLE: Record<string, string> = {
  plant: 'plant a seed in the garden',
  water: 'water the garden',
  sit: 'sit a while',
  stand: 'stand and look around',
  look: 'look at what is here',
  examine: 'look at what is here',
  paint: 'paint a picture',
  write: 'write a page in my journal',
  page: 'write a page in my journal',
  readboard: 'read the board',
  lookup: 'find an answer to my question',
  rest: 'rest a while',
  ponder: 'sit and think a while',
  pick: 'pick what is ripe',
  tend: 'tend the growing plant',
  scrape: 'scrape the stone',
  walk: 'take a walk',
}

/** A plain intention title he could say, never a clipped fragment. */
export function plainIntentionTitle(raw: unknown, action: unknown = '', place: unknown = ''): string {
  const line = clean(fixSayNames(raw))
  const act = clean(action).toLowerCase()
  if (line) {
    const pair = line.match(/^([a-z]+)\s+and\s+([a-z]+)$/i)
    if (pair) {
      const a = BARE_VERB_PHRASE[pair[1]!.toLowerCase()]
      const b = BARE_VERB_PHRASE[pair[2]!.toLowerCase()]
      if (a && b) return `${a} and ${b}`
    }
    if (
      !/\ba-\d+/i.test(line) &&
      !/["\u201c\u201d?]/.test(line) &&
      !/\bCurbin\b/i.test(line) &&
      !/\b(?:you|your)\b/i.test(line) &&
      !/\b(?:how do i|what is|why does|json|schema)\b/i.test(line) &&
      !/^I might\b/i.test(line) &&
      !/^I want to\b/i.test(line) &&
      !/\bthe\s+(?:how|what|why|where|when|who|which)\b/i.test(line) &&
      line.split(/\s+/).length >= 2 &&
      !/\b(?:the|a|an|to|of|for|and|with|at|on|in|from)\s*$/i.test(line)
    ) {
      return line
    }
  }
  if (act && ACTION_TITLE[act]) {
    const base = ACTION_TITLE[act]!
    if ((act === 'look' || act === 'examine') && clean(place)) return `look at ${placeLabel(place)}`
    return base
  }
  return line && !sayLineBad(line) ? line : 'take one small step'
}

/** A plain doneWhen line for an intention. */
export function plainDoneWhen(action: unknown, title: unknown = '', target: unknown = ''): string {
  const act = clean(action).toLowerCase()
  if (act === 'lookup') return 'I have found a real answer to my question'
  if (act === 'plant') return 'the seed is in the ground'
  if (act === 'water') return 'the row or pot is watered'
  if (act === 'paint') return 'the picture is finished'
  if (act === 'write' || act === 'page') return 'the words are on the page'
  if (act === 'readboard') return 'I have read the board'
  if (act === 'hangfeeder') return 'the feeder is hung on the big tree'
  if (act === 'hangswing') return 'the swing is hung on the big tree'
  if (act === 'sit') return 'I have sat for a while'
  if (act === 'stand') return 'I have stood for a while'
  if (act === 'look' || act === 'examine') {
    const at = clean(target)
    return at ? `I have looked at ${placeLabel(at)}` : 'I have looked closely at what is here'
  }
  if (act === 'rest') return 'I have rested for a while'
  const plainTitle = plainIntentionTitle(title, act, '')
  const bad = !plainTitle || sayLineBad(plainTitle)
  if (!bad && /\b(?:plant|sit|scrape|look|rest|paint|read|write|walk)\b/i.test(plainTitle)) {
    if (/\bplant\b.*\bsit\b/i.test(plainTitle)) return 'I have planted a seed and sat for a while'
  }
  return 'I have finished this small part of my day'
}

/** A plain journal block name, never an ask line or fragment. */
export function plainJournalBlock(raw: unknown): string {
  const line = plainWriting(fixSayNames(clean(raw)))
  if (!line || sayLineBad(line) || /\ba-\d+/i.test(line) || /\banswer my ask\b/i.test(line)) return 'a small part of the day'
  const expanded = plainIntentionTitle(line, '')
  return expanded || line
}

/** A plain first-person line for an intention that cannot be carried now. */
export function plainIntentionDrop(action: unknown, raw: unknown, title: unknown = ''): string {
  void title
  const act = clean(action).toLowerCase()
  const reason = clean(raw)
  if (/waited since/i.test(reason)) return 'I have waited too long for this, so I am letting it go'
  if (act === 'plant' && /rows are planted|full/i.test(reason)) return 'I want to plant, but the garden rows are full now'
  if (act === 'paint' && /waiting for the eyes/i.test(reason)) return 'I want to paint, but the easel is waiting for the eyes now'
  if (/no .*sit|nowhere.*sit|nothing to sit/i.test(reason)) return 'I want to sit, but there is nowhere to sit here now'
  if (/does not name|nowhere real/i.test(reason)) return 'I cannot find a real place or act for this, so I am letting it go'
  const phrase = plainActPhrase(act, {})
  const cleanReason = reason.replace(/[.?!]+$/g, '').replace(/\s+(?:but|and|or|so|because)$/i, '').trim()
  if (cleanReason && !/\byou\b|\bCurbin\b/i.test(cleanReason) && !/^the |^both |^no /.test(cleanReason)) {
    const line = `I want to ${phrase}, but ${cleanReason}`
    if (!sayLineBad(line)) return line
  }
  return `I want to ${phrase}, but I cannot do it now, so I am letting it go`
}

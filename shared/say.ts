/**
 * Plain sentences for the lines Rivet says about himself.
 *
 * Machine lines and fragments leaked into planWhy, because, part notes,
 * intention titles and journal blocks. These are pure guards: a line that
 * fails is rebuilt as one whole plain sentence about the real act, never a
 * prefix glued to a fragment.
 */
import { plainWriting } from './words'
import { meterFault, repairMeterText } from './meter'
import { placeInText, placesInText } from './places'
import { cleanPaintName, dropWrongPaintTimeWord, paintLocalHour, paintNameAccepted, repairPaintSubject } from './painting'

export const fixSayNames = (value: unknown): string =>
  String(value ?? '')
    .replace(/\bCurbin\b/g, 'Corbin')
    .replace(/\bcurbin\b/g, 'Corbin')

const clean = (value: unknown): string =>
  String(value ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()

const stripEnd = (value: string): string => value.replace(/[.,;:!?]+$/, '').trim()

/** The template frame from live decisions: choosing to X for a while now. */
export function decisionFrameBad(value: unknown): boolean {
  const line = clean(fixSayNames(value))
  if (!line) return true
  if (/\bI am choosing to\b|\bchoosing to\b/i.test(line)) return true
  if (/\bfor a while\b/i.test(line)) return true
  if (/\b(?:what is here|what is in front of me)\b/i.test(line)) return true
  if (/\bdo one small real thing\b/i.test(line)) return true
  if (/\bfor follow\b/i.test(line)) return true
  if (/\bI am (?:changing|making room in|keeping to|following) my plan\b/i.test(line)) return true
  if (/^I am\s+[a-z]+ing\b/i.test(line)) return true
  if (/\bnow\s*[.!?]*$/i.test(line)) return true
  return false
}

export const GENERIC_PULL_NOTE = 'something in front of me pulled me another way'

/** A plain pause note that says the pause will lift. */
export function plainPauseNote(what: unknown): string {
  const thing = clean(what).replace(/[.!?]+$/, '').trim()
  return thing
    ? `I set this aside for a moment and I will come back to ${thing}`
    : 'I set this aside for a moment and I will come back to it'
}

export const isPauseNote = (value: unknown): boolean =>
  /^I set this aside for a moment and I will come back to\b/i.test(clean(value))

/** True when a diary line uses words from the day plan internals. */
export function journalHasPlanWord(value: unknown): boolean {
  return /\b(?:blocks?|parts?|windows?|plans?|planning|planned|replan\w*)\b/i.test(clean(value))
}

/** Rewrite a diary line in his own words, with no plan-internal words. */
export function plainJournalText(raw: unknown): string {
  let line = plainWriting(fixSayNames(clean(raw)))
  if (!line || meterFault(line)) return ''
  line = line
    .replace(/\b(?:the\s+)?block['\u2019]s work\b/gi, 'other things')
    .replace(/\bblocks\b/gi, 'stretches of time')
    .replace(/\b(?:the\s+|this\s+|that\s+|next\s+|same\s+)?block\b/gi, 'time')
    .replace(/\bparts\b/gi, 'pieces')
    .replace(/\bpart\b/gi, 'piece')
    .replace(/\bwindows\b/gi, 'times')
    .replace(/\bwindow\b/gi, 'time')
    .replace(/\breplan(?:ned|ning|s)?\b/gi, 'change of mind')
    .replace(/\bplanning\b/gi, 'thinking ahead')
    .replace(/\bplanned\b/gi, 'set')
    .replace(/\bplans\b/gi, 'ideas')
    .replace(/\bplan\b/gi, 'idea')
  return line.replace(/\s+/g, ' ').trim()
}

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
  if (/\bfor the moment\b/i.test(line)) return true
  if (/\btaking the next step for myself here\b/i.test(line)) return true
  if (/\b(?:next small step here|take the next step myself)\b/i.test(line)) return true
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
  // Present tense for every act say, mend included: no future opening.
  if (/^i(?:'ll|\s+will|\s+am\s+going\s+to|\s+am\s+about\s+to)\b/i.test(line)) return true
  if (decisionFrameBad(line)) return true
  if (/\band I am pausing my plan\b/i.test(line)) return true
  if (/\b(?:see|look at|watch|find|make|paint|hold|touch|want)\s+It\b/.test(line)) return true
  if (meterFault(line)) return true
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

/**
 * True when a spoken line describes the real act he is doing now.
 * A walk says that he walks or goes to its place; it is not a line about a
 * later look or paint. A future "I will ..." line must name this act's own
 * verb. No new call is made here.
 */
export function sayFitsAct(action: unknown, params: Record<string, unknown> | undefined, say: unknown): boolean {
  const raw = clean(fixSayNames(say))
  const line = raw.toLowerCase()
  if (!line) return false
  // A say is his own first-person line about what he is doing now, not a
  // scene report ("the water is flat...") or a want ("I want to walk...").
  if (!/^i(?:'m|\b)/i.test(raw)) return false
  if (/^i\s+(?:want|wish|hope|would like|need|should)\b/i.test(raw)) return false
  const act = clean(action).toLowerCase()
  const WORDS: Record<string, RegExp> = {
    walk: /\b(?:walk|walked|walking|go|going|went|head|heading|step|stepping|leave|leaving|cross|crossing|arrive|arriving|move|moving|stroll|strolling|return|returning|wander|wandering|enter|entering|stop|stopping|toward|towards|back to)\b/i,
    look: /\b(?:look|looked|looking|see|seeing|watch|watching|examine|study|studying|glance|glancing)\b/i,
    examine: /\b(?:look|looked|looking|see|seeing|watch|watching|examine|studying|study|glance|glancing|stand|standing)\b/i,
    paint: /\b(?:paint|painted|painting|draw|drawing|brush|brushes|picture|canvas|easel|colour|colors?)\b/i,
    write: /\b(?:write|writing|wrote|journal|note|page|words?)\b/i,
    page: /\b(?:write|writing|wrote|page|pages|journal)\b/i,
    ask: /\b(?:ask|asking|asked|write|writing|question|word|words?|tell|say)\b/i,
    sit: /\b(?:sit|sitting|sat|rest|resting|stay|staying)\b/i,
    stand: /\b(?:stand|standing|stood)\b/i,
    rest: /\b(?:rest|resting|sleep|sleeping|roost|lie|lying|quiet)\b/i,
    sleep: /\b(?:sleep|sleeping|rest|resting|roost|night)\b/i,
    ponder: /\b(?:think|thinking|ponder|pondering|wonder|turn|turning)\b/i,
    think: /\b(?:think|thinking|ponder|pondering|turn|turning)\b/i,
    readboard: /\b(?:read|reading|board|notice|sign)\b/i,
    readback: /\b(?:read|reading|back|note|page|journal)\b/i,
  }
  const own = WORDS[act]
  // Plan and future frames are not what he is doing now, for any act at all.
  // The quotes were already made straight by clean, so I'll and I'm match too.
  const planStart = /^i(?:'ll\b|'m\s+(?:going|about)\s+to\b|\s+will\b|\s+am\s+(?:going|about)\s+to\b)/i
  if (planStart.test(raw)) return false
  if (!own) return true
  if (!own.test(line)) return false
  if (act === 'mend') return /\b(?:mend|mended|mending|patch|patching|repair|repairing|fix|fixing)\b/i.test(line)
  if (act === 'walk') {
    if (planStart.test(raw)) return false
    // A walk say is present tense, names the walk's own real place, and has
    // no second act such as a later look or paint. A trailing purpose that
    // states the work waiting there ("to scrape the stone") is part of the
    // walk now, not a later act.
    const present = /^i(?:\s+am\s+|'m\s+|\s+)(?:walk|walking|go|going|head|heading|step|stepping|stroll|strolling|wander|wandering|return|returning|enter|entering|cross|crossing|move|moving|leave|leaving|arrive|arriving)\b/i
    if (!present.test(raw)) return false
    const purpose =
      /\s+to\s+(?:the\s+)?(?:plant|water|scrape|dig|sow|mend|weed|rake|stack|build|carve|sculpt|smooth|pile|shovel|fill|push|tend|pick|harvest|sweep|clean|paint|write|read|examine|study|find|look|watch|see)\b[^.!?]*[.!?]*$/i
    const noPurpose = line.replace(purpose, '')
    if (
      /\b(?:see|look|watch|paint|draw|examine|study|find|make|do|get|check|try|sit|stand|write|read|plant|water|pick|tend|rest|think|ponder|wonder|ask|say|eat|drink|carry|fill|build|mend|scrape|weave|dig|sow|rake|weed|stack|carve|sculpt)\b/i.test(
        noPurpose,
      )
    )
      return false
    const to = clean((params ?? {}).to ?? (params ?? {}).what ?? (params ?? {}).at ?? '')
    const targetPlace = singlePlaceOf(to) || singlePlaceOf((params ?? {}).place ?? '')
    const sayPlace = singlePlaceOf(raw)
    if (targetPlace) {
      if (!sayPlace || sayPlace !== targetPlace) return false
    } else if (!sayPlace) return false
    return true
  }
  if (/^i(?:'m\s+(?:going|about)\s+to|\s+am\s+(?:going|about)\s+to)\b/i.test(raw)) return false
  const future = line.match(/^i(?:\s+will|'ll)\s+([a-z]+)/i)
  if (future && !own.test(future[1] ?? '') && !own.test(line)) return false
  return true
}

/** True when a stored or prompt line is an internal scheduler line, not plain memory. */
export const internalPromptLine = (value: unknown): boolean => {
  const line = clean(fixSayNames(value))
  if (!line) return true
  return /\b(?:waiting|waited|wait)\b[^.!?]*\b(?:five minutes|5 minutes|minutes?)\b[^.!?]*\b(?:complete|finish|done)\b|\buntil the five minutes\b|\bfull five minutes\b|\bthe five minutes to complete\b|\bwaiting the five minutes\b/i.test(
    line,
  )
}

/** A memory line safe to show him: no scheduler tail, no internal wait line. */
export const cleanRecallLine = (value: unknown): string => {
  const line = clean(fixSayNames(value))
  if (!line || internalPromptLine(line)) return ''
  return line
    .replace(/\s*·\s*next:\s*.*$/i, '')
    .replace(/[\s,;:]+$/g, '')
    .trim()
}

/**
 * The plain first-person present line for an act now. Used when his own
 * narration describes a different place or act from before: the act he chose
 * stays, and only the sentence is repaired to the real act and place.
 */
export function narrationForAct(
  action: unknown,
  params: Record<string, unknown> = {},
  place = '',
  label = '',
): string {
  const name = clean(action).toLowerCase()
  if (name === 'walk') {
    const walkLabel = clean(label)
    if (/^walk\s+to\s+/i.test(walkLabel)) {
      const line = `I am walking ${walkLabel.replace(/^walk\s+/i, '').replace(/[.!?]+$/g, '').trim()}.`
      if (sayFitsAct(name, params, line)) return line
    }
    const to = clean(params.to ?? params.place ?? params.at ?? params.what ?? '') || clean(place)
    const phrase = plainActPhrase('walk', { ...params, to }, place).replace(/^walk\b/i, 'walking')
    return `I am ${phrase}.`
  }
  const phrase = plainActPhrase(name, params, place).replace(/[.!?]+$/g, '').trim()
  return `I ${phrase}.`
}

/** Place names he can really reach, longest first, with the common labels. */
const PLACE_WORDS: [RegExp, string][] = [
  [/\bwater seat\b/i, 'water seat'],
  [/\binternet cafe\b|\bnetcafe\b/i, 'netcafe'],
  [/\bart studio\b|\bstudio\b/i, 'studio'],
  [/\bgreenhouse\b/i, 'greenhouse'],
  [/\bsandbox\b/i, 'sandbox'],
  [/\bnotice board\b|\bpark board\b|\bparkboard\b|\bboard\b/i, 'board'],
  [/\bporch\b/i, 'porch'],
  [/\bhouse\b/i, 'house'],
  [/\bgarden\b/i, 'garden'],
  [/\bdesk\b|\bjournal\b/i, 'desk'],
  [/\bmiddle\b/i, 'middle'],
  [/\bworkbench\b/i, 'workbench'],
]

/** All real place keys a line names, in order. */
export function placeKeysInText(raw: unknown): string[] {
  const line = clean(raw)
  if (!line) return []
  const real = placesInText(line)
  if (real.length) return real
  const out: string[] = []
  for (const [re, key] of PLACE_WORDS) {
    if (re.test(line) && !out.includes(key)) out.push(key)
  }
  // the porch of the house is one place: the porch
  if (out.includes('porch') && out.includes('house')) return out.filter((k) => k !== 'house')
  return out
}

/** The one main place a line names, or empty when it names none. */
export function singlePlaceOf(raw: unknown): string {
  const keys = placeKeysInText(raw)
  return keys[0] ?? ''
}

/** True when two lines name no conflicting place. */
export function placesAgreeInText(a: unknown, b: unknown): boolean {
  const x = singlePlaceOf(a)
  const y = singlePlaceOf(b)
  return !x || !y || x === y
}

/** True when a page text still carries a thought wrapper, quotes or run-together sentences. */
export function pageTextBad(raw: unknown): boolean {
  const line = clean(raw)
  if (!line) return true
  if (/["\u201c\u201d]/.test(line)) return true
  if (/\b(?:I was thinking|I remember|I recall|Corbin said|I read in my note)\b/i.test(line)) return true
  if (/[.!?][A-Za-z]/.test(line)) return true
  if (/[.!?]\s+[a-z]/.test(line)) return true
  return false
}

/**
 * A made page holds plain sentences in his own words: no "I was thinking",
 * "I remember" or "Corbin said", no quotes, and no sentences run together.
 * Each real thought or memory becomes one whole plain sentence, in order.
 */
export function plainPageText(raw: unknown): string {
  const source = clean(raw)
  if (!source) return ''
  // Quoted thought chunks each become one plain sentence.
  const chunks: string[] = []
  const re = /I was thinking\s+["\u201c]([^"\u201d]+)["\u201d]/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(source))) {
    const t = clean(m[1])
    if (t) chunks.push(t)
  }
  if (chunks.length) {
    const out = chunks
      .map((c) => {
        let s = plainWriting(c).replace(/[.!?]+$/g, '').trim()
        s = s.replace(/^I was thinking\b[:,]?\s*/i, '').replace(/^["\u201c\u201d]+|["\u201c\u201d]+$/g, '').trim()
        if (!s) return ''
        return s[0]!.toUpperCase() + s.slice(1) + '.'
      })
      .filter(Boolean)
      .join(' ')
    return plainWriting(out.replace(/["\u201c\u201d]/g, '').replace(/\s+/g, ' ').trim())
  }
  // Split at thought, memory and speech wrappers, then make whole sentences.
  const parts = source.replace(/["\u201c\u201d]/g, '').split(/\b(?:I was thinking|I remember|I recall|Corbin said|I read in my note)\b\s*[:,]?\s*/i)
  const sentences: string[] = []
  for (const rawPart of parts) {
    let seg = clean(rawPart)
    if (!seg) continue
    // a memory's second person becomes his own first person
    seg = seg
      .replace(/\bYou were\b/g, 'I was')
      .replace(/\bYou are\b/g, 'I am')
      .replace(/\bYou\b/g, 'I')
    for (let piece of seg.split(/[.!?]+/)) {
      let t = clean(piece).replace(/^[,;:\s]+|[,;:\s]+$/g, '').trim()
      while (/\s+(?:and|or|but|so|that|which|who|they|he|she|it|we|you|i|the|a|an)$/i.test(t)) {
        t = t.replace(/\s+(?:and|or|but|so|that|which|who|they|he|she|it|we|you|i|the|a|an)$/i, '').trim()
      }
      if (!t) continue
      t = plainWriting(t).replace(/^[,;:\s]+|[,;:\s]+$/g, '').trim()
      if (!t) continue
      t = t[0]!.toUpperCase() + t.slice(1)
      if (!/[.!?]$/.test(t)) t += '.'
      sentences.push(t)
    }
  }
  const out = sentences.join(' ').replace(/\s+/g, ' ').trim()
  return plainWriting(out)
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
  return 'I look at what is in front of me'
}

const PLAIN_PLACE_KEY: Record<string, string> = {
  pondtree: 'pond tree',
}

const placeLabel = (value: unknown): string => {
  const cleaned = clean(value)
  if (!cleaned) return 'somewhere real'
  // A name that already starts with an article keeps that article; never
  // produce "the a cat" or "the the pond".
  if (/^(?:a|an)\s+/i.test(cleaned)) return cleaned
  let raw = cleaned.replace(/^the\s+/i, '')
  if (!raw) return 'somewhere real'
  const key = placeInText(raw)
  if (key && PLAIN_PLACE_KEY[key] && raw.toLowerCase() === key) raw = PLAIN_PLACE_KEY[key]!
  return `the ${raw}`
}

/** Remove a doubled article, keeping the second one: "the a cat" -> "a cat". */
export function dropDoubledArticle(value: unknown): string {
  return String(value ?? '').replace(/\b(?:a|an|the)\s+((?:a|an|the)\b)/gi, '$1')
}

/**
 * One-off live-state pass for the old rows that stored a doubled article:
 * the three decision text fields and the story-so-far line. Idempotent.
 */
export function repairDoubledArticleRows(
  state: { decisions?: Record<string, unknown>[] },
  soul: { memory?: { ongoing?: string } },
): { fields: string[]; decisions: number; ongoing: boolean } {
  const fields: string[] = []
  const decisions = Array.isArray(state?.decisions) ? state.decisions : []
  for (let i = 0; i < decisions.length; i++) {
    const d = decisions[i]
    if (!d || typeof d !== 'object') continue
    for (const key of ['because', 'say', 'planWhy'] as const) {
      const before = String(d[key] ?? '')
      if (!before) continue
      const fixed = dropDoubledArticle(before)
      if (fixed !== before) {
        d[key] = fixed
        fields.push(`decisions[${i}].${key}`)
      }
    }
  }
  let ongoing = false
  const beforeOngoing = String(soul?.memory?.ongoing ?? '')
  if (beforeOngoing) {
    const fixed = dropDoubledArticle(beforeOngoing)
    if (fixed !== beforeOngoing && soul.memory) {
      soul.memory.ongoing = fixed
      ongoing = true
      fields.push('memory.ongoing')
    }
  }
  return { fields, decisions: fields.filter((f) => f.startsWith('decisions')).length, ongoing }
}

/**
 * A plain name of the thing he drew: no trailing count, no stray view or mood
 * adjective, no quote marks. A subject key is never changed by this.
 */
export function plainPaintingName(raw: unknown): string {
  return cleanPaintName(raw)
}

const MEMORY_TITLE_RE =
  /\b(?:i remember|i recall|i think|i thought|i felt|i feel|i saw|i see|i heard|i watched|i scraped|i painted|i walked|i sat|i stood|i looked|i found|i kept|i had|i was|i were|i am|i did|i went|i wrote|i made|you scraped)\b/i

/** True when a title starts with I, carries a memory phrase, or is an act sentence. */
export function titleMemoryPhrase(value: unknown): boolean {
  const line = clean(fixSayNames(value))
  if (!line) return false
  if (/^i(?:\b|['\u2019])/i.test(line)) return true
  if (MEMORY_TITLE_RE.test(line)) return true
  if (/^(?:you|he|she|they|we)\s+[a-z]+(?:ed|ing)\b/i.test(line)) return true
  return false
}

/** True when a title has any capital letter after its first letter. */
export function titleMidCapital(value: unknown): boolean {
  return /[A-Z]/.test(clean(fixSayNames(value)).slice(1))
}

/** True when a painting title is a plain name of the thing drawn. */
export function paintingTitleGood(value: unknown): boolean {
  const line = clean(fixSayNames(value)).replace(/[.,;:!?]+$/, '').trim()
  if (!line) return false
  if (titleMemoryPhrase(line)) return false
  if (titleMidCapital(line)) return false
  if (/["\u201c\u201d]/.test(line)) return false
  // A title is a thing, not a clause, verb, event or abstraction, and a bare
  // count or glued fragment is refused before storage.
  if (!paintNameAccepted(line, 6)) return false
  return true
}

/** True when a page title is a plain name, never I-start or a memory phrase. */
export function pageTitleGood(value: unknown): boolean {
  const line = clean(fixSayNames(value)).replace(/[.,;:!?]+$/, '').trim()
  if (!line) return false
  if (titleMemoryPhrase(line)) return false
  if (/^i(?:\b|['\u2019])/i.test(line)) return false
  if (/["\u201c\u201d]/.test(line)) return false
  if (/^a page$/i.test(line)) return false
  if (/\b(?:and|at)\b/i.test(line)) return false
  if (/\bin the studio\b/i.test(line)) return false
  return true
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
          `I want to ${act} this time`,
          `I want to ${act} once more`,
          `I want to ${act} again`,
        ]
      : [
          `I ${act} this time`,
          `I ${act} once more`,
          `I ${act} again`,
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

/**
 * One table: every act maps to its own plain line with the real verb and the
 * real thing. Never a generic "check X for a clue" line for an act that does
 * not check.
 */
const ACT_LINES: Record<string, string> = {
  walk: 'walk to the yard',
  paint: 'paint a picture at the easel',
  lookup: 'look up an answer at the computer',
  look: 'look at what is in front of me',
  examine: 'look closely at what is in front of me',
  write: 'write in my journal',
  page: 'write a page in my journal',
  pin: 'pin a note on the board',
  ask: 'ask a question at the board',
  sit: 'sit where I am',
  think: 'think where I am',
  use: 'use what I made',
  plant: 'plant a seed in the garden bed',
  water: 'water the garden',
  pick: 'pick what is ripe in the garden',
  tend: 'tend the growing plant in the garden',
  lap: 'take a slow walk around the yard',
  follow: 'go to what I noticed',
  arrange: 'arrange what is in the yard',
  addthing: 'add a thing to the yard',
  removething: 'take a thing out of the yard',
  paintthing: 'paint a thing in the yard',
  pots: 'check the pots',
  sculpt: 'work the statue in the sand',
  bucket: 'fill the bucket with sand',
  digsand: 'dig in the sand at the sandbox',
  pilesand: 'pile the sand in the sandbox',
  pushbarrow: 'push the barrow of sand',
  smoothsand: 'smooth the sand in the sandbox',
  build: 'build something in the yard',
  shift: 'move something to a new place',
  sow: 'plant a seed in the ground',
  mend: 'mend what is worn in the house',
  dig: 'work the ground',
  request: 'ask my yard for one small thing',
  settle: 'settle my own request',
  obey: 'answer Corbin at the chat',
  turn: 'turn a question over',
  tidy: 'tidy what is in front of me',
  readback: 'read back what I wrote',
  insert: 'insert a page in my journal',
  strike: 'strike a line from my journal',
  prune: 'prune the growing plant in the garden',
  potmove: 'move the pot',
  pickup: 'pick up what is on the ground',
  carry: 'carry what I picked up',
  scrape: 'scrape the stone',
  readboard: 'read the notice board',
  unpin: 'unpin a note from the board',
  sun: 'stand in the sun',
  sky: 'look at the sky',
  roost: 'roost over the porch',
  ponder: 'sit and think where I am',
  weed: 'weed the garden bed',
  rake: 'rake the garden bed smooth',
  stack: 'stack wood by the garden',
  porch: 'sit on the porch',
  lakeside: 'sit by the water',
  line: 'add a line to the picture',
  wonder: 'wonder about what is in the yard',
  stand: 'stand where I am',
  carve: 'whittle a small piece at the workbench',
  cairn: 'add a stone to the cairn',
  pinmark: 'pin a card on the notice board',
  floatboat: 'float a leaf boat from the jetty',
  skipstone: 'skip a stone across the pond',
  tendfire: 'tend the fire in the fire pit',
  weave: 'weave a small mat from the reeds',
  hangswing: 'hang a swing on the big tree',
  hangfeeder: 'hang a bird feeder on the big tree',
  touchwater: 'touch the water',
  sweepflags: 'sweep the flat stone path',
  sowtray: 'sow a seed tray in the greenhouse',
  mist: 'water the seedlings in the greenhouse',
  pickgreens: 'pick greens in the greenhouse',
  planeboard: 'plane a board at the workbench',
  sawboard: 'saw a board at the workbench',
  tightenvice: 'tighten the vice at the workbench',
  crossbridge: 'cross the footbridge',
  sweepbridge: 'sweep the footbridge',
  mendbridge: 'mend the footbridge rail',
  readnotice: 'read the park notice',
  postnotice: 'pin a park notice',
  sortnotice: 'straighten the park notices',
  bailjetty: 'bail water from the jetty',
  coilrope: 'coil the jetty rope',
  mendplank: 'mend a jetty plank',
  gatherkindling: 'gather kindling for the fire pit',
  sweepash: 'sweep the fire pit ash',
  picksticks: 'pick up sticks in the yard',
  pickstones: 'pick up stones in the yard',
  pullweeds: 'pull weeds in the garden bed',
  sweeppath: 'sweep the path',
  layfire: 'lay the fire in the fire pit',
  clean: 'clean up what is in the yard',
  draw: 'draw a picture at the easel',
  rest: 'rest where I am',
}

/** True when a line asks to check or look for a clue. */
export const clueActWanted = (text: unknown): boolean => /\bfor a clue\b/i.test(clean(text))

/** The act a "for a clue" line may use: only look or examine, never another act. */
export function clueActFor(action: unknown, text: unknown): string {
  const act = clean(action).toLowerCase()
  if (!clueActWanted(text)) return act
  return act === 'look' || act === 'examine' ? act : 'examine'
}

const SAY_CLAUSE_VERBS =
  /^(?:move|moves|moving|change|changes|changing|changed|stir|stirs|stirring|sway|sways|swaying|turn|turns|turning|dance|dances|dancing|glow|glows|glowing|shine|shines|shining|fall|falls|falling|rise|rises|rising|drift|drifts|drifting|bend|bends|bending|wave|waves|waving|flutter|flutters|fluttering|stand|stands|standing|grow|grows|growing|bloom|blooms|blooming|wait|waits|waiting|rest|rests|resting|sing|sings|singing|hum|hums|humming|push|pushes|pushing|pull|pulls|pulling|shake|shakes|shaking|tremble|trembles|trembling|lean|leans|leaning|open|opens|opening|close|closes|closing|play|plays|playing|run|runs|running|fly|flies|flying|breathe|breathes|breathing|sleep|sleeps|sleeping)$/i

/** Plain subject words for a say: drop a title clause like "the green reeds move". */
export function plainSaySubject(raw: unknown): string {
  let t = clean(fixSayNames(raw)).replace(/["\u201c\u201d]/g, '').replace(/[.,;:!?]+$/g, '').trim()
  if (!t) return ''
  const words = t.split(/\s+/)
  for (let i = 2; i < words.length; i += 1) {
    const w = words[i]!.replace(/[^a-z]/gi, '')
    if (SAY_CLAUSE_VERBS.test(w)) {
      t = words.slice(0, i).join(' ')
      break
    }
  }
  return t.replace(/\s+/g, ' ').trim()
}

/** A plain verb phrase for a real act, without a subject. It names a place and a thing. */
export function plainActPhrase(action: unknown, params: Record<string, unknown> = {}, place = ''): string {
  const name = clean(action).toLowerCase()
  const where = clean(place).replace(/^the\s+/i, '')
  const wherePhrase = where ? placeLabel(where) : ''
  const at = clean(params.at ?? params.what ?? params.target ?? '')
  const atPhrase = at ? placeLabel(at) : wherePhrase
  switch (name) {
    case 'walk': {
      const toText = clean(params.to) || clean(place)
      return `walk to ${placeLabel(toText)}`
    }
    case 'sit':
      return wherePhrase ? `sit down at ${wherePhrase}` : 'sit down where I am'
    case 'stand':
      return wherePhrase ? `stand and look around at ${wherePhrase}` : 'stand and look around where I am'
    case 'ponder':
      return wherePhrase ? `sit and think at ${wherePhrase}` : 'sit and think where I am'
    case 'look':
      return atPhrase ? `look at ${atPhrase}` : 'look at what is in front of me'
    case 'examine':
      return atPhrase ? `look closely at ${atPhrase}` : 'look closely at what is in front of me'
    case 'water':
      return atPhrase ? `water ${atPhrase}` : 'water the garden'
    case 'plant': {
      const seed = clean(params.seed ?? params.what ?? params.target ?? '')
      return seed ? `plant ${/^(?:a|an|the|my)\b/i.test(seed) ? seed : `the ${seed}`}` : 'plant a seed in the garden bed'
    }
    case 'paint': {
      const rawNamed = plainPaintingName(params.title ?? params.subject ?? '')
      const named = repairPaintSubject(rawNamed, 6)
      if (!named) return 'paint a picture at the easel'
      return `paint ${/^(?:a|an|the|my)\b/i.test(named) ? named : `the ${named}`}`
    }
    case 'tidy':
      return wherePhrase ? `tidy ${wherePhrase}` : 'tidy what is in front of me'
    case 'rest':
      return wherePhrase ? `rest at ${wherePhrase}` : 'rest where I am'
    case 'think':
      return wherePhrase ? `think at ${wherePhrase}` : 'think where I am'
    case 'planeboard':
      return wherePhrase ? `plane a board at ${wherePhrase}` : 'plane a board at the workbench'
    case 'follow':
      return atPhrase ? `go to ${atPhrase}` : `walk on at ${wherePhrase || 'the yard'}`
    case 'use': {
      const what = clean(params.what ?? params.target ?? '')
      return what ? `use ${what}` : 'use what I made'
    }
  }
  return ACT_LINES[name] ?? 'look at what is in front of me'
}

/**
 * One clean because sentence for the page.
 *
 * "Because of" takes a noun phrase ("the old bench", "what I can do now"),
 * never a subject clause ("I want to walk to the board", "the water is low").
 * A subject clause gets "Because"; a reason that already starts with Because
 * is kept once, without doubling it.
 */
const CLAUSE_SUBJECT = /^(?:i|we|you|they|he|she|it|there|this|that|these|those)\b/i
const FINITE_VERB =
  /\b(?:is|are|was|were|am|has|have|had|do|does|did|can|could|will|would|should|may|might|must|want|wants|wanted|need|needs|needed|keep|keeps|kept|make|makes|made|take|takes|took|walk|walks|walked|stay|stays|stayed|sit|sits|sat|stand|stands|stood|look|looks|looked|see|sees|saw|think|thinks|thought|feel|feels|felt|go|goes|went|come|comes|came|get|gets|got|give|gives|gave|live|lives|lived|mean|means|meant|seem|seems|seemed|remain|remains|remained|become|becomes|became|find|finds|found|try|tries|tried|love|loves|loved|like|likes|liked)\b/i

export function becauseSentence(raw: unknown): string {
  const reason = repairMeterText(clean(fixSayNames(raw))).replace(/[\s.!?]+$/, '').trim()
  if (!reason || meterFault(reason)) return ''
  const lower = (text: string): string => (/^I(?:\b|')/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1))
  if (/^because\s+of\s+/i.test(reason)) {
    const rest = reason.replace(/^because\s+of\s+/i, '').trim()
    if (!rest) return ''
    const clause = !/^(?:what|whatever|how|why|where|when|whether|who|whoever|which)\b/i.test(rest) && (CLAUSE_SUBJECT.test(rest) || FINITE_VERB.test(rest))
    return `Because ${clause ? '' : 'of '}${lower(rest)}.`
  }
  if (/^because\b/i.test(reason)) return `${reason.charAt(0).toUpperCase()}${reason.slice(1)}.`
  const clause = !/^(?:what|whatever|how|why|where|when|whether|who|whoever|which)\b/i.test(reason) && (CLAUSE_SUBJECT.test(reason) || FINITE_VERB.test(reason))
  return `${clause ? 'Because' : 'Because of'} ${lower(reason)}.`
}

/** A plain because line for the real act. */
export function plainBecauseFor(action: unknown, params: Record<string, unknown> = {}, place = ''): string {
  if (clean(action).toLowerCase() === 'obey') return 'I want to answer Corbin before I leave'
  return `I want to ${plainActPhrase(action, params, place)}`
}

/** A plain first-person planWhy for a real act. Each decision is the plain act. */
export function plainPlanWhyFor(
  action: unknown,
  params: Record<string, unknown> = {},
  partWhat: unknown = '',
  choice = 'follow',
  place = '',
): string {
  void partWhat
  const core = plainActPhrase(action, params, place).replace(/\s+for a while\b/i, '').replace(/\s+now\b/i, '').trim()
  if (choice === 'replan' && clean(action).toLowerCase() === 'paint') return `I paint at the easel`
  return `I ${core}`
}

/**
 * One guard for a decision record before it is stored or tidied. A say that
 * fails the act rule, names another thing, or glues a title clause is rebuilt
 * as a real first-person act line with the real place and plain subject.
 */
export function repairDecisionSay(record: Record<string, unknown> | null | undefined, fallbackPlace = ''): boolean {
  if (!record || typeof record !== 'object') return false
  const action = clean(record.action).toLowerCase()
  if (!action || action === 'nothing') return false
  const params = ((record.params && typeof record.params === 'object' ? record.params : {}) as Record<string, unknown>)
  const changes = ((record.changes && typeof record.changes === 'object' ? record.changes : {}) as Record<string, unknown>)
  const place = clean(changes.place ?? params.to ?? fallbackPlace ?? '')
  const result = clean(record.result ?? '')
  let changed = false
  const set = (key: string, value: unknown): void => {
    const v = clean(value)
    if (v && String(record[key] ?? '') !== v) {
      record[key] = v
      changed = true
    }
  }
  const rawThing =
    action === 'examine' || action === 'look'
      ? clean(changes.examined ?? params.what ?? params.at ?? params.target ?? params.subject ?? '')
      : ''
  const cleanThing = rawThing ? plainSaySubject(rawThing) : ''
  const paintChoices = action === 'paint'
    ? [changes.painting, changes.title, changes.subject, params.title, params.subject, changes.drawing]
        .map((v) => clean(v))
        .filter(Boolean)
    : []
  let rawPaint = ''
  let paintBase = ''
  for (const choice of paintChoices) {
    const fixed = repairPaintSubject(plainPaintingName(choice), 6)
    if (fixed) {
      rawPaint = choice
      paintBase = fixed
      break
    }
  }
  if (!rawPaint && paintChoices.length) rawPaint = paintChoices[0]!
  const cleanPaint = action === 'paint' && paintBase
    ? dropWrongPaintTimeWord(paintBase, paintLocalHour(record.at, 12))
    : ''
  const thingKey = (v: unknown): string => clean(v).toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9 ]/g, ' ').trim()
  const namesThing = (line: unknown, thing: string): boolean => {
    const k = thingKey(thing)
    if (!k) return true
    const l = clean(line).toLowerCase()
    return k.split(/\s+/).every((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(l))
  }
  const targetPlace =
    action === 'walk'
      ? singlePlaceOf(params.to) || singlePlaceOf(place) || singlePlaceOf(result)
      : singlePlaceOf(changes.examined) || singlePlaceOf(result) || singlePlaceOf(place) || singlePlaceOf(params.what ?? params.at ?? '')

  // A high-need replan keeps its own reason that names the need, even when the
  // act has a subject or a place of its own.
  const keepReplanWhy = String(record.planChoice ?? '') === 'replan' && Boolean(plainWriting(String(record.planWhy ?? '')))
  if ((action === 'examine' || action === 'look') && cleanThing) {
    const rawLower = rawThing.toLowerCase()
    const glued = (line: unknown): boolean => rawLower !== cleanThing.toLowerCase() && clean(line).toLowerCase().includes(rawLower)
    if (!namesThing(record.because, cleanThing) || glued(record.because)) set('because', plainBecauseFor(action, params, cleanThing))
    if (!keepReplanWhy && (!namesThing(record.planWhy, cleanThing) || glued(record.planWhy))) set('planWhy', `I ${plainActPhrase(action, params, cleanThing)}`)
  }
  const paintArgs = action === 'paint' && cleanPaint ? { ...params, title: cleanPaint, subject: cleanPaint } : params
  if (action === 'paint' && cleanPaint) {
    const rawLower = rawPaint.toLowerCase()
    const glued = (line: unknown): boolean => rawLower !== cleanPaint.toLowerCase() && clean(line).toLowerCase().includes(rawLower)
    if (!namesThing(record.because, cleanPaint) || glued(record.because)) set('because', plainBecauseFor('paint', paintArgs, place))
    if (!keepReplanWhy && (!namesThing(record.planWhy, cleanPaint) || glued(record.planWhy))) set('planWhy', `I ${plainActPhrase('paint', paintArgs, place)}`)
  }
  if (action === 'walk' && targetPlace) {
    const becauseNow = String(record.because ?? '')
    if (!becauseNow || singlePlaceOf(becauseNow) !== targetPlace) set('because', plainBecauseFor('walk', params, targetPlace))
    const whyNow = String(record.planWhy ?? '')
    if (!keepReplanWhy && (!whyNow || singlePlaceOf(whyNow) !== targetPlace)) set('planWhy', `I ${plainActPhrase('walk', params, targetPlace)}`)
  }

  const oldSay = String(record.say ?? '')
  const because = String(record.because ?? '')
  const sayPlace = singlePlaceOf(oldSay)
  const becausePlace = singlePlaceOf(because)
  const placeConflict =
    (targetPlace && sayPlace && sayPlace !== targetPlace) || (!targetPlace && becausePlace && sayPlace && sayPlace !== becausePlace)
  const thingConflict =
    Boolean(cleanThing) &&
    (!namesThing(oldSay, cleanThing) ||
      (rawThing.toLowerCase() !== cleanThing.toLowerCase() && oldSay.toLowerCase().includes(rawThing.toLowerCase())))
  const paintConflict =
    Boolean(cleanPaint) &&
    rawPaint.toLowerCase() !== cleanPaint.toLowerCase() &&
    oldSay.toLowerCase().includes(rawPaint.toLowerCase())
  const paintThingBad = action === 'paint' && Boolean(cleanPaint) && !namesThing(oldSay, cleanPaint)
  if (
    !plainWriting(oldSay) ||
    !sayFitsAct(action, params, oldSay) ||
    placeConflict ||
    thingConflict ||
    paintConflict ||
    paintThingBad
  ) {
    const args = paintArgs
    const where = action === 'examine' || action === 'look' ? cleanThing || targetPlace || place : targetPlace || place
    set('say', `I ${plainActPhrase(action, args, where)}`)
  }
  return changed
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

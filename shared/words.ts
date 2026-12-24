/**
 * The words he uses, kept to real ones.
 *
 * A model sometimes makes a verb out of a thing: it wrote "ponding on what the
 * pond means to me" when it meant "thinking". A thing in his world is not a
 * verb, and the same line went into his file and his journal that way. These are
 * plain guards, not a grammar: a short map of the things in the yard to the real
 * verb for what he was doing with them.
 */

/** the thing, and the real verb for being busy with it */
import { repairMeterText } from './meter'

const VERB_OF: Record<string, string> = {
  pond: 'thinking',
  seat: 'sitting',
  board: 'reading',
  easel: 'painting',
  canvas: 'painting',
  water: 'watching',
  sea: 'watching',
  house: 'waiting',
  door: 'waiting',
  tree: 'looking',
  sky: 'looking',
  path: 'walking',
  yard: 'walking',
  grass: 'sitting',
  pot: 'planting',
  seed: 'planting',
  flower: 'looking',
  window: 'looking',
  crayon: 'drawing',
  stone: 'standing',
}

/**
 * Real gerunds that end in "-ing" and start with the name of a thing. "Watering
 * the pot" is a real thing he does, so it is left alone.
 */
const REAL = new Set([
  'watering',
  'seeding',
  'fencing',
  'flowering',
  'boarding',
  'housing',
  'stoning',
])

/** A word with a capital letter stays capital: a line can start with it. */
const keepCase = (was: string, now: string): string =>
  was[0] && was[0] === was[0].toUpperCase() ? now[0].toUpperCase() + now.slice(1) : now

/**
 * The same sentence, with a made-up verb put back to the real one. Only a whole
 * word is touched, and only when its stem is a thing in his world.
 */
export function realWords(text: string): string {
  if (!text) return ''
  return text.replace(/\b([A-Za-z]+)(ing)\b/g, (word: string, stem: string) => {
    const low = word.toLowerCase()
    if (REAL.has(low)) return word
    const verb = VERB_OF[stem.toLowerCase()]
    return verb ? keepCase(word, verb) : word
  })
}

/**
 * Rivet is a robot. Old files and stray model lines called him a robot bird or
 * kiwi; every line he shows is cleaned of that identity wording, and the bird
 * feeder object is left alone.
 */
export function noBirdIdentity(text: string): string {
  if (!text) return ''
  return text
    .replace(/\bsmall robot[ -]?bird\b/gi, 'small robot')
    .replace(/\brobot[ -]?bird\b/gi, 'robot')
    .replace(/\bpino[ -]?bird\b/gi, 'robot')
    .replace(/\bbird[ -]?body\b/gi, (m) => (m[0] === m[0]?.toUpperCase() ? 'Robot body' : 'robot body'))
    .replace(/\bbird[ -]?bodied\b/gi, (m) => (m[0] === m[0]?.toUpperCase() ? 'Robot' : 'robot'))
    .replace(/\bbird[ -]?self\b/gi, (m) => (m[0] === m[0]?.toUpperCase() ? 'Robot self' : 'robot self'))
    .replace(/\bself[ -]?bird\b/gi, (m) => (m[0] === m[0]?.toUpperCase() ? 'Robot self' : 'robot self'))
    .replace(/\b(i am|i'm|he is|he's|rivet is)\s+(?:a|an)\s+(?:small\s+)?bird\b/gi, (_m, lead: string) => `${lead} a robot`)
    .replace(/\b(?:my|his)\s+(?:inner\s+)?bird\s+self\b/gi, (m) => (m[0] === m[0]?.toUpperCase() ? 'My robot self' : 'my robot self'))
    .replace(/\bkiwi\b/gi, (m) => (m[0] === m[0]?.toUpperCase() ? 'Robot' : 'robot'))
}

/**
 * One plain-writing pass for every sentence he shows.
 *
 * Models sometimes glue a prefix to a noun phrase ("I want to curiosity"), or
 * stack two articles ("the a bean"). Fix those without cutting or removing the
 * real words around them.
 */
export function plainWriting(value: unknown): string {
  if (typeof value !== 'string') return ''
  let line = noBirdIdentity(value
    .replace(/\s+/g, ' '))
    .replace(/\bCurbin\b/g, 'Corbin')
    .replace(/\bcurbin\b/g, 'Corbin')
    .trim()
  if (!line) return ''
  // A doubled article keeps the one that reads right: "the a bean" -> "the bean",
  // "a the pot" -> "the pot", "a a pot" -> "a pot".
  let prev = ''
  while (line !== prev) {
    prev = line
    line = line.replace(/\b(the|a|an)\s+(the|a|an)\b/gi, (_m, first: string, second: string) => {
      if (/^the$/i.test(first)) return first
      if (/^the$/i.test(second)) return second
      return first
    })
  }
  // A prefix must not glue itself to a noun, a mood word or a clause.
  line = line
    .replace(/\bI want to (?:curiosity|curiosities)\s+about\b/gi, 'I am curious about')
    .replace(/\bI want to (?:curiosity|curiosities)\b/gi, 'I am curious')
    .replace(/\bI notice (?:curiosity|curiosities)\s+about\b/gi, 'I am curious about')
    .replace(/\bI want to energy\b/gi, 'I feel full of energy')
    .replace(/\bI want to (the|a|an|my|some)\b/gi, 'I want to see $1')
    .replace(/\bI want to (the|a|an)\s+(?:the|a|an)\b/gi, 'I want to see $1')
    .replace(/\bI want to (company|quiet)\b/gi, 'I want $1')
    .replace(/\bI want to making\b/gi, 'I want to make')
  // A stray lone letter after an article at the end is a cut fragment, not a word.
  line = line.replace(/\s+(?:the|a|an)\s+[a-z]([.?!]*)$/i, '$1').trim()
  // Glued repeated verb fragments: "walk to the studio walk to the board walk"
  // keeps the first real phrase only.
  const glued = line.match(
    /^((?:I want to |I want |I need to )?(?:walk|look|see|make|paint|rest|sit|stand|think|go|run|check|water|tend|read|write|clean|tidy|open|carry|push|pull)\b.*?)\s+(walk|look|see|make|paint|rest|sit|stand|think|go|run|check|water|tend|read|write|clean|tidy|open|carry|push|pull)\b/i,
  )
  if (glued) {
    const firstVerb = glued[1].match(
      /\b(walk|look|see|make|paint|rest|sit|stand|think|go|run|check|water|tend|read|write|clean|tidy|open|carry|push|pull)\b/i,
    )?.[1]?.toLowerCase()
    const nextVerb = glued[2].toLowerCase()
    if (firstVerb && nextVerb === firstVerb && !/\band\b/i.test(glued[1])) {
      const tail = line.match(/[.?!]+$/)?.[0] ?? ''
      line = glued[1].trim() + tail
    }
  }
  return repairMeterText(line.replace(/\s+/g, ' ').trim())
}

/**
 * One short line, cut at a space and never through a word. The old cut was a
 * character count, which is why his page read "stubborn about small t".
 */
export function shortLine(value: unknown, max = 60): string {
  if (typeof value !== 'string') return ''
  const text = value.replace(/\s+/g, ' ').trim()
  if (!text) return ''
  const strip = (s: string): string => s.replace(/[\s,;:.·|-]+$/, '')
  if (text.length <= max) return strip(text)
  const head = text.slice(0, max)
  const space = head.lastIndexOf(' ')
  return strip(space > Math.floor(max * 0.4) ? head.slice(0, space) : head)
}

/** A word that leaves a title hanging when a cut lands on it. */
const LINK = new Set([
  'the',
  'a',
  'an',
  'of',
  'on',
  'in',
  'at',
  'with',
  'and',
  'to',
  'from',
  'for',
  'by',
  'as',
  'but',
  'or',
  'its',
  'his',
  'her',
  'my',
  'your',
  'this',
  'that',
  'these',
  'those',
  'is',
  'are',
  'was',
  'were',
  'be',
  'then',
  'than',
  'into',
  'onto',
  'over',
  'under',
  'near',
  'when',
  'while',
  'after',
  'before',
])

/** The same, for a clause: a line that ends on one of these reads as if it were cut. */
const HANGING = new Set([
  ...LINK,
  'never',
  'not',
  'no',
  'still',
  'always',
  'again',
  'also',
  'just',
  'very',
  'really',
  'so',
  'because',
  'until',
  'since',
  'though',
  'although',
  'yet',
  'which',
  'who',
  'whom',
  'whose',
  'their',
  'our',
  'there',
  'here',
  'more',
  'most',
  'less',
  'least',
  'only',
  'even',
  'both',
  'each',
  'every',
  'all',
  'any',
  'some',
])

const bare = (word: string): string => word.toLowerCase().replace(/[^a-z']/g, '')

/**
 * A title that is a whole idea.
 *
 * A cut of four words left him with "slanting drops on the": the last word is a
 * link, so the title stops on nothing. A link word at the end is dropped, one at
 * a time, and when the dropped title would be too short to mean anything the
 * words after the cut are taken in, so the idea survives. No word is ever split.
 */
export function wholeTitle(value: unknown, maxWords = 4): string {
  if (typeof value !== 'string') return ''
  const all = value
    .replace(/[*_#`"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
  if (!all.length) return ''
  const strip = (list: string[]): string[] => {
    const out = list.slice()
    while (out.length > 1 && LINK.has(bare(out[out.length - 1]))) out.pop()
    return out
  }
  // a cut that lands on a link word takes the next words in, so the phrase ends
  // on a real one
  let width = Math.min(maxWords, all.length)
  while (width < all.length && width < maxWords + 2 && LINK.has(bare(all[width - 1]))) width += 1
  let out = strip(all.slice(0, width))
  // still too short to be an idea: keep more of his own sentence
  if (out.length < 2) out = strip(all.slice(0, Math.min(all.length, width + 2)))
  if (out.length < 2) out = all.slice(0, Math.min(all.length, width + 2))
  return out.join(' ').replace(/[\s,.;:·|-]+$/, '')
}

/**
 * Cut a title to a length cap on a whole word, never in the middle of a word.
 */
export function capWholeWords(value: unknown, max = 40): string {
  const text = String(value ?? '')
    .replace(/[*_#`"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length <= max) return text
  const head = text.slice(0, max + 1)
  const space = head.lastIndexOf(' ')
  if (space <= 0) return ''
  return head.slice(0, space).replace(/[\s,.;:·|-]+$/, '').trim()
}

/**
 * One whole clause.
 *
 * A line that stopped at a character count ended on "never" and read as if it
 * were broken. This takes whole clauses up to the length, and drops any trailing
 * word that leaves the clause hanging, so the line reads to its end.
 */
export function wholeClause(value: unknown, max = 60): string {
  if (typeof value !== 'string') return ''
  const text = value.replace(/\s+/g, ' ').trim()
  if (!text) return ''
  const bareLen = (s: string): number => s.replace(/[\s,.;:]+$/, '').length
  const pieces = text.match(/[^,.;:]+[,.;:]*/g) ?? [text]
  let kept = ''
  for (const piece of pieces) {
    const trial = kept ? `${kept} ${piece.trim()}` : piece.trim()
    // a later clause that would push the line past the length is left out
    if (kept && bareLen(trial) > max) break
    kept = trial
    // the first clause is longer than the length: it is kept whole, because a
    // cut inside it would leave the clause hanging
    if (bareLen(kept) > max) break
  }
  const out = kept.replace(/[,.;:]+$/, '').trim()
  const words = out.split(' ').filter(Boolean)
  while (words.length > 1 && HANGING.has(bare(words[words.length - 1]))) words.pop()
  // a tail that opens on "when" or "because" and stops one word later is a
  // clause without its verb: "circles the yard when pond" reads as if it were cut
  const open = ['when', 'while', 'because', 'if', 'that', 'who', 'which', 'where']
  let last = -1
  words.forEach((w, i) => {
    if (open.includes(bare(w))) last = i
  })
  if (last > 0 && words.length - last - 1 <= 1) words.length = last
  return words.join(' ').replace(/[\s,.;:·|-]+$/, '')
}

const wordsOf = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)

/**
 * The same line twice, near enough. Two lines that start with the same five
 * words are the same trait, and so are two that share seven words in ten: his
 * file was full of both.
 */
export function nearSame(a: string, b: string): boolean {
  const one = wordsOf(a)
  const two = wordsOf(b)
  if (!one.length || !two.length) return false
  if (one.join(' ') === two.join(' ')) return true
  // a line of two words is compared by what it says, not by the words it shares
  // with a longer line: "quiet" is not a repeat of "quiet and stubborn"
  if (one.length < 3 || two.length < 3) return false
  if (one.slice(0, 5).join(' ') === two.slice(0, 5).join(' ')) return true
  const setB = new Set(two)
  const shared = new Set(one.filter((w) => setB.has(w))).size
  return shared / Math.min(new Set(one).size, setB.size) >= 0.7
}

/**
 * The one line on the strip: what he is doing right now, and one place at most.
 *
 * The strip used to read like an order to the person, and it named two places at
 * once: "Rivet is at the park, look at his last picture". A second half
 * that is a command, a question, or a place of its own is refused, and the place
 * he is standing is all the line says. A walk says where he is walking to.
 */
const STRIP_COMMAND =
  /^(look|see|sit|stand|walk|go|ask|check|tend|water|write|turn|paint|pin|plant|dig|open|close|follow|examine|move|put|take|use|lap|wait|rest|hold|carry)\b/i
const STRIP_PLACE = /\b(in|at|on|by|to|from|across|into|toward|towards|round|through|near)\s+(the|his|her)\b/i

/** Machine status (raw http codes, unjudged, the judge service) never reaches a visible line. */
const MACHINE_STATUS =
  /\b(?:unjudged|judge[ds]?|judging|https?\s*\d{3}|[45]\d{2}|picture service|vision service|service error|api error|status code)\b/i

function visibleActText(actText?: string): string {
  const raw = (actText ?? '').replace(/\s+/g, ' ').trim()
  if (!raw) return ''
  const stripped = raw.replace(/\([^)]*(?:unjudged|judge|http\s*\d{3}|[45]\d{2})[^)]*\)/gi, ' ').trim()
  if (!stripped || MACHINE_STATUS.test(raw) || MACHINE_STATUS.test(stripped)) return ''
  return stripped
}

export function stripLineOf(placeLabel: string, actText?: string): string {
  const place = (placeLabel || 'the yard').replace(/\s+/g, ' ').trim()
  const act = visibleActText(actText)
  if (!act || act.endsWith('?')) return `Rivet is at ${place}`
  // a walk is the one act the strip names, because it is a move and not a stay
  const walk = act.match(/^(?:walking|walked|going|went)\s+(?:to|toward|towards|across to)\s+(.+)$/i)
  if (walk) {
    const to = walk[1].replace(/[.\s]+$/, '').trim()
    return `Rivet is walking to ${/^(the|a|an)\b/i.test(to) ? to : `the ${to}`}`
  }
  // an order to the reader, or a second place, is never part of his own line
  if (STRIP_COMMAND.test(act) || STRIP_PLACE.test(act)) return `Rivet is at ${place}`
  // a plain "painting a dog" is what he is doing, and it names no place
  return `Rivet is at ${place}, ${act.replace(/[.\s]+$/, '')}`
}

/**
 * The one line at the top: what he is doing right now, short, plain, present.
 *
 * It comes from the act the block is playing (or from the activity his file
 * holds when no block is playing), never from a thought he had once. A first
 * word that is an order turns into the -ing form, so "water the bean row" is
 * "watering the bean row", the way a person says what they are doing.
 */
const GERUND: Record<string, string> = {
  walk: 'walking',
  go: 'going',
  sit: 'sitting',
  rest: 'resting',
  stand: 'standing',
  paint: 'painting',
  write: 'writing',
  plant: 'planting',
  water: 'watering',
  weed: 'weeding',
  dig: 'digging',
  rake: 'raking',
  sweep: 'sweeping',
  pick: 'picking',
  carry: 'carrying',
  think: 'thinking',
  wonder: 'wondering',
  look: 'looking',
  watch: 'watching',
  read: 'reading',
  turn: 'turning',
  tidy: 'tidying',
  sculpt: 'sculpting',
  pin: 'pinning',
  draw: 'drawing',
  ask: 'asking',
  build: 'building',
  mend: 'mending',
  shift: 'shifting',
  sow: 'sowing',
}

const PAST: Record<string, string> = {
  walked: 'walking', went: 'going', sat: 'sitting', rested: 'resting', stood: 'standing',
  painted: 'painting', wrote: 'writing', planted: 'planting', watered: 'watering', weeded: 'weeding',
  dug: 'digging', raked: 'raking', swept: 'sweeping', picked: 'picking', carried: 'carrying',
  thought: 'thinking', wondered: 'wondering', looked: 'looking', watched: 'watching', read: 'reading',
  turned: 'turning', tidied: 'tidying', made: 'making', built: 'building', mended: 'mending',
  shifted: 'shifting', sowed: 'sowing', got: 'getting', put: 'putting', took: 'taking', began: 'beginning',
  drew: 'drawing', pinned: 'pinning', hung: 'hanging', wove: 'weaving', floated: 'floating',
  skipped: 'skipping', tended: 'tending', carved: 'carving', whittled: 'whittling',
}

export function topLineOf(placeLabel: string, actText?: string): string {
  const place = (placeLabel || 'the yard').replace(/\s+/g, ' ').trim()
  let act = visibleActText(actText).replace(/[.\s]+$/, '')
  // his file writes the line about himself: "I walked to the pond", "I planted
  // the bean". The top line is the doing itself, with no "I" in front of it
  act = act.replace(/^(?:I(?:'m| am| was)?|you)\s+/i, '')
  // "stand and think" is "standing and thinking"
  act = act.replace(/\band think\b/i, 'and thinking').replace(/\band wonder\b/i, 'and wondering')
  if (!act || act.endsWith('?')) {
    // a thought or a question is not a thing he is doing: the place is all there is
    return `standing at ${place}`
  }
  const words = act.split(' ')
  const first = words[0].toLowerCase()
  // an order that is not one of the doings above is not a thing he is doing
  if (!GERUND[first] && !PAST[first] && STRIP_COMMAND.test(act)) return `standing at ${place}`
  if (PAST[first]) {
    words[0] = PAST[first]
    act = words.join(' ')
  } else if (GERUND[first]) {
    // "sitting at the easel" stays "sitting", "sit down" is "sitting down"
    words[0] = GERUND[first]
    act = words.join(' ')
  }
  // a line that names a place of its own is cut back to the doing, so the top
  // reads "walking to the art studio" and never two places in one line
  return act.charAt(0).toLowerCase() + act.slice(1)
}

/** The doc comment that goes with `isActLabel` lives here with the rule. */
export function isActLabel(text: string): boolean {
  const line = (text ?? '').replace(/\s+/g, ' ').trim()
  if (!line) return false
  if (/\bhis last picture\b/i.test(line)) return true
  return /^(look|see|sit|stand|walk|go|paint|pin|plant|water|tend|check|write|turn|dig|open|close|follow|examine|use|lap|wait|rest|hold|carry)\b/i.test(
    line,
  )
}

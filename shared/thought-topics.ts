import type { CreatureState, TopicRecord } from './types'

/**
 * Group his real thoughts under plain topics from his own life and words.
 *
 * The rule is fixed and runs in code, with no model call:
 * - A topic name is a plain real-life thing: the lake, the garden, the pond,
 *   the sky, the weather, the house, the tree, a question about the world, or
 *   what he read. Furniture is not a topic by itself: the workbench, studio,
 *   notice board, journal desk, desk, chair, computer and shelves are skipped.
 * - A thought that asks a real question about the world gets its plain topic
 *   from the thing it asks about ("why does the sky turn red at night" -> "the
 *   sky", "where does the rain go" -> "the rain"). A question with no named
 *   thing falls under "a question about the world".
 * - Topics also come from what he reads at the internet cafe, his wonderings,
 *   and Corbin's messages and letters. Those are stored as `topic` on the
 *   thought line when the thought is written; no category is invented.
 * - A statement joins the topic word from its text that appears in the most
 *   thoughts. A tie goes to the topic that matches the real place of the
 *   nearest successful act before the thought, then to the word he said first.
 * - Topics with no new thought for 14 days fade, the same as interests.
 * - Topics sort by how many thoughts they hold, biggest first. A tie keeps the
 *   topic with the newer thought above. Inside a topic, the newest thought is
 *   first.
 * - At most twelve topics are named. Everything else, and every thought with
 *   no topic word, goes under the plain fallback topic "other things", last.
 */

export const OTHER_TOPIC = 'other things'
/** Any real question he keeps about his own world, not the science of Earth. */
export const WORLD_QUESTION_TOPIC = 'questions about his own world'
export const READ_TOPIC = 'what he read'
export const MAX_TOPICS = 12
export const TOPIC_FADE_MS = 14 * 24 * 60 * 60 * 1000
const MIN_TOPIC_THOUGHTS = 2

export type TopicThought = { at: string; text: string; kind?: string; topic?: string; source?: string }

export type ThoughtTopic = {
  name: string
  count: number
  latestAt: string
  thoughts: { at: string; text: string }[]
}

const DET = new Set(['the', 'a', 'an'])

const STOP = new Set(
  (
    'is are was were be been being has have had does do did will would can could may might must shall should ' +
    'still not no and or but so for of in on at to from by with as that this these those it its he she they we i you ' +
    'me him her them my your his our their a an the there here when where what who how why if then than while after ' +
    'before over under near up down out off into onto about through across like just only also very more most some any ' +
    'all each every other another such own same new old one two three four five six seven eight nine ten fourth few many ' +
    'much again once now today tonight yesterday tomorrow'
  ).split(/\s+/),
)

/** Words that describe a thing rather than name it; skip them to find its name. */
const ADJ = new Set(
  (
    'big small little open flat empty quiet dark deep dim low high wide neat wooden bare wet dry full good better best ' +
    'first last next single whole real new old plain smooth uneven leaning black orange scribbled slatted second third ' +
    'red blue green white small large tiny warm cold hot bright'
  ).split(/\s+/),
)

/** Words too general to be a topic name. */
const GENERIC = new Set(
  (
    'mind way time day morning evening thing things nothing something piece pieces part bit answer answers question ' +
    'questions step turn start end kind sort moment reason result act acts block cycle rhythm attempt try tries job ' +
    'jobs move moves sound scene memory thought thoughts note notes line lines word words mark marks place places ' +
    'spot spots world life work task corner side'
  ).split(/\s+/),
)

/**
 * Furniture and tools that are not a topic by themselves. Real-life things on
 * the map (the lake, the garden, the pond, the house, the tree) stay.
 */
const FURNITURE = new Set(
  (
    'workbench workbench-corner studio notice noticeboard board journal journal-desk desk easel computer screen ' +
    'keyboard chair shelf shelves wood pot pots tool tools vice saw table door'
  ).split(/\s+/),
)

/** Fixed fallback topics that are allowed even though they are phrases. */
const FIXED_TOPICS = new Set([WORLD_QUESTION_TOPIC, READ_TOPIC])

/**
 * Real-world science is not his world.
 *
 * Rivet is a robot Pino-bird in a small computer world: a yard, a park, a
 * pond, a studio, a journal, an easel and the map between them. The biology and
 * chemistry of the real Earth (what chemical signals a seedling uses, how real
 * seeds, trees or lamps work) are not things about his life. When he is curious
 * about a real-world fact, that question belongs at the internet cafe computer,
 * not in his own wonderings or thoughts about himself.
 */
const HARD_SCIENCE_RE =
  /\b(?:chemical signals?|chemicals?|photosynthesis|chlorophyll|molecules?|atoms?|oxygen|carbon dioxide|nutrients?|cells?|dna|genes?|biolog(?:y|ical)?|chemistr(?:y|ical)?|seedlings?|bacteria|microbes?|organisms?|species)\b/i
const SCIENCE_QUESTION_RE = [
  /\bhow\s+(?:does|do|can|did)\s+(?:a\s+|an\s+|the\s+)?(?:seeds?|seedlings?|plants?|trees?|flowers?|lamps?)\b/i,
  /\blamp'?s?\s+light\b[^?]*\b(?:work|works|differ|differs|mark|marks|tell|tells|time)\b/i,
  /\bsunlight\b[^?]*\b(?:work|works|differ|differs|mark|marks|tell|tells|time)\b/i,
  /\bwhat\s+lives\s+in\s+(?:the\s+)?(?:dark\s+)?(?:soil|water)\b/i,
  /\bwhat\s+makes\b[^?]*\b(?:water|colou?rs?)\b/i,
]
const IN_WORLD_ART_ANCHOR =
  /\b(?:water band|paint(?:ing|ed|s)?|canvas|easel|drawing|picture|sky and sea|colours on|colors on)\b/i
const BAD_SCIENCE_TOPICS = new Set([
  'how seeds work',
  'how trees work',
  'how lamps work',
  'how darks work',
  'how plants work',
  'how seedlings work',
  'water life',
  'soil life',
  'dark soils',
  'color of water',
  'color of leave',
  'color of leaves',
])

/** True when the words name real-world science, not his own small world. */
export function isHardScienceText(text: string): boolean {
  return HARD_SCIENCE_RE.test(cleanText(text))
}

/** True for a real-world science question or topic that belongs at the cafe lookup. */
export function isOutsideWorldScienceQuestion(text: string): boolean {
  const line = cleanText(text)
  if (!line) return false
  if (IN_WORLD_ART_ANCHOR.test(line)) return false
  if (HARD_SCIENCE_RE.test(line)) return true
  return SCIENCE_QUESTION_RE.some((re) => re.test(line))
}

/** True for a stored topic name that came from real-world science. */
export function isWorldScienceTopicName(name: string): boolean {
  const t = cleanText(name)
    .toLowerCase()
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/[.!?,;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return BAD_SCIENCE_TOPICS.has(t)
}

/** Bare place and object words that are never a topic on their own. */
const BARE_PLACE_WORDS = new Set(
  (
    'house porch yard water fire sky pond tree garden greenhouse sandbox park path footbridge stream lake sea ocean ' +
    'river road street town world night light sun moon star cloud rain snow wind weather grass reed stone sand soil ' +
    'seed plant flower bird fish fox cat dog insect animal people wood plank bench door window roof wall floor room ' +
    'cafe netcafe studio workbench easel shelf shelves board notice desk computer screen table pot tool vice saw'
  ).split(/\s+/),
)

/** Plain real-life things, longest and most specific first. */
const WORLD_THINGS: { re: RegExp; topic: string }[] = [
  { re: /\b(sky|sunset|sunrise|twilight|dawn|dusk)\b/i, topic: 'the sky' },
  { re: /\b(weather|climate)\b/i, topic: 'the weather' },
  { re: /\b(rain|raining|raindrop|raindrops|shower)\b/i, topic: 'the rain' },
  { re: /\b(snow|snowing|snowflake|snowflakes)\b/i, topic: 'the snow' },
  { re: /\b(wind|winds|breeze|gale)\b/i, topic: 'the wind' },
  { re: /\b(cloud|clouds|cloudy)\b/i, topic: 'the clouds' },
  { re: /\b(storm|storms|thunder|lightning)\b/i, topic: 'the weather' },
  { re: /\b(sun|sunlight|sunshine)\b/i, topic: 'the sun' },
  { re: /\b(moon|moonlight)\b/i, topic: 'the moon' },
  { re: /\b(stars?|constellations?)\b/i, topic: 'the stars' },
  { re: /\b(night|nights|nighttime)\b/i, topic: 'the night' },
  { re: /\b(lake|lakes)\b/i, topic: 'the lake' },
  { re: /\b(pond|ponds)\b/i, topic: 'the pond' },
  { re: /\b(sea|ocean|tide|waves?)\b/i, topic: 'the sea' },
  { re: /\b(river|rivers|stream|streams|creek)\b/i, topic: 'the river' },
  { re: /\b(water|rainwater)\b/i, topic: 'the water' },
  { re: /\b(trees?|branch|branches|leaves|leaf|crown)\b/i, topic: 'the tree' },
  { re: /\b(garden|gardens|growing things)\b/i, topic: 'the garden' },
  { re: /\b(flowers?|blossom|blooms?)\b/i, topic: 'the flowers' },
  { re: /\b(plants?|seedlings?|shoots?)\b/i, topic: 'the plants' },
  { re: /\b(seeds?|beans?)\b/i, topic: 'the seeds' },
  { re: /\b(soil|earth|dirt|ground)\b/i, topic: 'the soil' },
  { re: /\b(sand|sandy|gravel)\b/i, topic: 'the sand' },
  { re: /\b(birds?|sparrows?|gulls?|robin)\b/i, topic: 'the birds' },
  { re: /\b(animals?|creatures?)\b/i, topic: 'the animals' },
  { re: /\b(insects?|bugs?|bees?|ants?|butterflies|butterfly|moths?)\b/i, topic: 'the insects' },
  { re: /\b(fish|fishes|eels?)\b/i, topic: 'the fish' },
  { re: /\b(fox|foxes)\b/i, topic: 'the fox' },
  { re: /\b(cats?|kittens?)\b/i, topic: 'the cat' },
  { re: /\b(dogs?|puppies|puppy)\b/i, topic: 'the dog' },
  { re: /\b(house|houses|home|homes)\b/i, topic: 'the house' },
  { re: /\b(fire|fires|flames|smoke|ash)\b/i, topic: 'the fire' },
  { re: /\b(people|person|neighbours?|neighbors?|strangers?)\b/i, topic: 'the people' },
  { re: /\b(town|towns|village|city|cities)\b/i, topic: 'the town' },
  { re: /\b(street|streets|road|roads)\b/i, topic: 'the street' },
  { re: /\b(world|earth|planet)\b/i, topic: 'the world' },
  { re: /\b(seasons?|spring|summer|autumn|winter)\b/i, topic: 'the seasons' },
  { re: /\b(mountains?|hills?)\b/i, topic: 'the mountains' },
  { re: /\b(forest|forests|woods|woodland)\b/i, topic: 'the forest' },
  { re: /\b(grass|meadow|field|fields)\b/i, topic: 'the grass' },
  { re: /\b(reeds?|lily|lilies)\b/i, topic: 'the reeds' },
  { re: /\b(rocks?|stones?|pebbles?)\b/i, topic: 'the stones' },
  { re: /\b(bread|food|cooking|soup|tea)\b/i, topic: 'the food' },
  { re: /\b(music|songs?|singing)\b/i, topic: 'the music' },
  { re: /\b(books?|stories|story|poems?)\b/i, topic: 'the books' },
  { re: /\b(letter|letters|mail)\b/i, topic: 'the letters' },
  { re: /\b(maps?|map of|countries|country)\b/i, topic: 'the world' },
  { re: /\b(clocks?|time|hours?|days?)\b/i, topic: 'time' },
]

const msAt = (iso?: string): number => {
  const t = Date.parse(String(iso ?? ''))
  return Number.isFinite(t) ? t : 0
}

const cleanText = (text: string): string =>
  String(text ?? '')
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

const wordsOf = (text: string): string[] =>
  cleanText(text)
    .toLowerCase()
    .replace(/'s\b/g, '')
    .replace(/[^a-z0-9'\- ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)

/** True for a real question about the world, in one plain line. */
export function isQuestionThought(text: string): boolean {
  const line = cleanText(text)
  if (!line) return false
  const words = line.split(/\s+/).filter(Boolean)
  if (words.length < 3 || words.length > 22) return false
  if (/^(can|could|may|will|would)\s+(i|we)\b/i.test(line)) return false
  if (/\b(meaning of life|my purpose|who am i|what am i|do i exist)\b/i.test(line)) return false
  // a riddle about what a thing means is not a real question about the world
  if (/\bwhat\b[^.!?]{0,40}\bmeans?\b/i.test(line) || /\bmeans? to\b/i.test(line)) return false
  if (/^what\s+(?:does|do|did|would|will)\b[^.!?]{1,40}\bmean\b/i.test(line)) return false
  // "what is the <thing>?" only names a thing; it is not a real question.
  // A real "what is ... made of / used for?" still gets through.
  const definition = line.match(/^what(?:'s| is| are)\s+(?:the|a|an)\s+(.+?)\??$/i)
  if (definition && !/\b(made|make|need|mean|happen|live|grow|work|move|change|come|go|eat|drink|breathe|do|does)\b/i.test(definition[1]))
    return false
  if (/^what is there to (?:know|learn|say) about\b/i.test(line)) return false
  if (/^what (?:is|are) (?:the )?[a-z'-]+(?:\s+[a-z'-]+)?\??$/i.test(line)) return false
  const opens = /^(why|how|where|what|when|which|who|does|do|did|is|are|can|could|will|would|should)\b/i.test(line)
  if (!opens) return false
  if (/^(does|do|did|is|are|can|could|will|would|should)\b/i.test(line) && !/\?\s*$/.test(line)) return false
  if (!/\?\s*$/.test(line)) {
    // a plain wondering like "why does the sky turn red at night" has a real
    // question word and a real thing; a line that only says "what a day" is not
    if (!/^(why|how|where|what|when|which|who)\b/i.test(line)) return false
    if (!WORLD_THINGS.some((w) => w.re.test(line))) return false
  }
  return true
}

/**
 * True only for a question worth asking about the world, in his own words:
 * why, how, what lives, what happens when, and the like. A bare "what is the
 * <thing>?", a yes/no question about himself, or an ask for a thing is not it.
 */
export function isWorthwhileQuestion(text: string): boolean {
  const line = cleanText(text)
  if (!isQuestionThought(line)) return false
  if (line.split(/\s+/).filter(Boolean).length < 4) return false
  if (/^(do|does|did|can|could|will|would|should|are|is|am)\s+(you|i|we|he|she|they)\b/i.test(line)) return false
  if (/^what is there to (?:know|learn|say) about\b/i.test(line)) return false
  return true
}

/**
 * A plain, real-life topic name, or '' when the words are not one.
 *
 * A topic is the subject of a real question or reading, in a short phrase:
 * "pond life", "old trees", "how fires work", "color of water", "sky and sea".
 * A bare thing name such as "the house", "the porch", "the yard", "the water",
 * "the pond", "the tree" or "the fire" is never a topic; a bare prop label is
 * never one either.
 */
export function plainTopicName(raw: string): string {
  let t = cleanText(raw)
    .toLowerCase()
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/[.!?,;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!t) return ''
  if (t === 'question about the world' || t === 'questions about the world' || t === 'a question about the world')
    return WORLD_QUESTION_TOPIC
  if (t === 'what he read' || t === 'a thing he read' || t === 'a thing he read about') return READ_TOPIC
  t = t.replace(/^(?:a topic|topic about|about)\s+/i, '').trim()
  t = t.replace(/^(?:the|a|an)\s+/i, '').trim()
  if (!t) return ''
  if (FIXED_TOPICS.has(t)) return t
  const words = t.split(/\s+/).filter(Boolean)
  if (words.length < 2 || words.length > 5) return ''
  if (words.some((w) => !/^[a-z][a-z'-]*$/.test(w))) return ''
  if (words.some((w) => FURNITURE.has(w))) return ''
  if (words.every((w) => STOP.has(w) || GENERIC.has(w) || ADJ.has(w))) return ''
  const content = words.filter((w) => !STOP.has(w) && !GENERIC.has(w) && !ADJ.has(w))
  if (!content.length) return ''
  // "the water" was stripped to one word and is already refused above;
  // "big fire" and "old tree" are still just a label for one map thing.
  if (content.length === 1 && BARE_PLACE_WORDS.has(content[0]) && !words.includes('life')) return ''
  return words.join(' ')
}

const NATURAL_SUBJECTS: Record<string, string> = {
  fire: 'fire',
  fires: 'fire',
  flame: 'fire',
  flames: 'fire',
  tree: 'tree',
  trees: 'tree',
  bird: 'bird',
  birds: 'bird',
  bee: 'bee',
  bees: 'bee',
  plant: 'plant',
  plants: 'plant',
  seed: 'seed',
  seeds: 'seed',
  frog: 'frog',
  frogs: 'frog',
  fish: 'fish',
  fishes: 'fish',
  fox: 'fox',
  foxes: 'fox',
  leaf: 'leaf',
  leaves: 'leaf',
  flower: 'flower',
  flowers: 'flower',
  river: 'river',
  rivers: 'river',
  lake: 'lake',
  lakes: 'lake',
  pond: 'pond',
  ponds: 'pond',
  moon: 'moon',
  moons: 'moon',
  star: 'star',
  stars: 'star',
  cloud: 'cloud',
  clouds: 'cloud',
  stone: 'stone',
  stones: 'stone',
  foxglove: 'foxglove',
  riverbank: 'riverbank',
  water: 'water',
  soil: 'soil',
  sand: 'sand',
  sky: 'sky',
  sun: 'sun',
}

function pluralOf(base: string): string {
  if (base === 'fish') return 'fish'
  if (base === 'leaf') return 'leaves'
  if (/(?:s|x|z|ch|sh)$/.test(base)) return `${base}es`
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ies`
  return `${base}s`
}

/** A plain real-world question topic like "pond life", "old trees", "how fires work". */
function naturalTopicFromQuestion(line: string): string {
  const low = line.toLowerCase()
  // what lives in a pond -> pond life
  if (/\bwhat\s+(?:lives?|grows?|hides?|swims?|flies?)\b/i.test(low)) {
    const habitat = low.match(
      /\b(ponds?|lakes?|rivers?|streams?|forests?|woodlands?|woods|gardens?|fields?|meadows?|seas?|oceans?|soil|sand|puddles?|hedges?|trees?|grass|water)\b/i,
    )?.[1]
    if (habitat) {
      const base = NATURAL_SUBJECTS[habitat.toLowerCase()] ?? habitat.toLowerCase().replace(/s$/, '')
      return `${base} life`
    }
  }
  // how does a fire keep burning -> how fires work; how do trees grow -> how trees grow.
  // A generic "how does a thing ..." question is not turned into a science topic
  // such as "how trees work": it falls to his own world topic instead.
  const how = low.match(/^how\s+(?:does|do|did|can|could|will|would)\s+(?:(?:a|an|the)\s+)?([a-z]{3,12})\b(.*)$/i)
  if (how) {
    const raw = how[1].toLowerCase()
    const base = NATURAL_SUBJECTS[raw] ?? (raw.endsWith('s') ? raw.replace(/s$/, '') : raw)
    const rest = how[2] ?? ''
    if (/\b(?:burn|burns|burning|work|works|working|do|does)\b/.test(rest)) return `how ${pluralOf(base)} work`
    if (/\bgrow|grows|growing\b/.test(rest)) return `how ${pluralOf(base)} grow`
    return ''
  }
  // why do old trees lose their leaves -> old trees
  const old = low.match(/\b(old|ancient|young|wild|tall|deep|dark|bright|small|big)\s+([a-z]{3,12})s\b/i)
  if (old && /^(why|how|what|when|where)\b/i.test(low)) {
    const base = NATURAL_SUBJECTS[old[2].toLowerCase() + 's'] ?? old[2].toLowerCase()
    return `${old[1].toLowerCase()} ${pluralOf(base)}`
  }
  // why does the big tree keep its leaves -> big trees
  const oldOne = low.match(/\b(old|ancient|young|wild|tall|deep|dark|bright|small|big)\s+([a-z]{3,12})\b/i)
  if (oldOne && /^(why|how|what|when|where)\b/i.test(low)) {
    const base = NATURAL_SUBJECTS[oldOne[2].toLowerCase()] ?? oldOne[2].toLowerCase()
    return `${oldOne[1].toLowerCase()} ${pluralOf(base)}`
  }
  // why does the moon shine at night -> how the moon shines
  if (/\bmoon\b/i.test(low) && /\b(?:shine|shines|shining|glow|glows|glowing|light|lights)\b/i.test(low)) return 'how the moon shines'
  // why does the water band need three colours -> color of water
  if (/\bcolou?rs?\b/i.test(low) || /\b(red|blue|green|white|black|yellow|orange|grey|gray|pink|purple)\b/i.test(low)) {
    const thing = low.match(/\b(sky|water|sea|pond|lake|leaves|leaf|trees?|flowers?|rain|light|sunset|grass|sand)\b/i)?.[1]
    const paintingTool = /\b(?:brush(?:es)?|streaks?|paint(?:ing|s)?|canvas|easel)\b/i.test(low)
    if (thing && !paintingTool && (/\bcolou?rs?\b/i.test(low) || /\b(?:turn|turns|look|looks|go|goes|get|gets)\b/i.test(low))) {
      return `color of ${thing.toLowerCase().replace(/s$/, '')}`
    }
  }
  // what the board lines might say about the sky and the sea -> sky and sea
  const about = low.match(/\babout\s+(?:the\s+)?([a-z]{3,12})\s+and\s+(?:the\s+)?([a-z]{3,12})\b/)
  if (about) return `${about[1]} and ${about[2]}`
  // someone who paints water bands -> painting water bands
  const paints = low.match(/\bpaint(?:s|ed|ing)?\s+(?:the\s+)?([a-z]{3,12})\s+([a-z]{3,12}s)\b/)
  if (paints) return `painting ${paints[1]} ${paints[2]}`
  // where does the rain go -> where rain goes
  const goes = low.match(/\bwhere\s+(?:does|do|did|can|could|will|would)\s+(?:the\s+|a\s+|an\s+)?([a-z]{3,12})\s+(go|goes|come|comes)\b/)
  if (goes) {
    const verb = /^come/i.test(goes[2]) ? 'comes' : 'goes'
    return `where ${goes[1]} ${verb}`
  }
  return ''
}

/** The plain topic a real-world question is about. */
export function topicFromQuestion(text: string): string {
  const line = cleanText(text)
  // A real-world science question is not one of his own-world topics; it is a
  // thing to read at the internet cafe computer.
  if (isOutsideWorldScienceQuestion(line)) return READ_TOPIC
  const natural = naturalTopicFromQuestion(line)
  if (natural && plainTopicName(natural)) return plainTopicName(natural)
  return WORLD_QUESTION_TOPIC
}

/** The plain topic from a reading title, when the title names a real subject. */
export function topicFromReading(raw: string): string {
  let t = cleanText(raw)
    .replace(/\s*[-|–]\s*Wikipedia.*$/i, '')
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .trim()
  t = t.replace(/^list of\s+/i, '')
  if (!t || /[./]|https?:/i.test(t)) return ''
  return plainTopicName(t)
}

/** The topic for a cafe note, from the real question and what the note is about. */
export function topicFromNote(question: string, fact: string, query = '', title = ''): string {
  const q = cleanText(question)
  const fromQ = q ? topicFromQuestion(q) : ''
  // A generic own-world question looked up in the cafe is a read note, filed
  // under what he read; a stray article title ("Breaking Bad") must not become
  // one of his own topics.
  if (fromQ === WORLD_QUESTION_TOPIC) return READ_TOPIC
  if (fromQ && fromQ !== READ_TOPIC) return fromQ
  const fromTitle = topicFromReading(title)
  if (fromTitle) return fromTitle
  const fromFact = topicFromLookup(`${query} ${fact}`)
  if (fromFact && fromFact !== READ_TOPIC) return fromFact
  return READ_TOPIC
}

/** A short, plain search query for a reference fallback from a real question. */
export function referenceQueryFor(question: string, topic = ''): string {
  const t = plainTopicName(topic)
  if (t && t !== WORLD_QUESTION_TOPIC && t !== READ_TOPIC) {
    // "sky and sea" or "painting water bands" are good topic names, but a
    // literal Wikipedia search for the whole phrase picks the wrong article.
    // Search its plain first subject word instead.
    if (/\band\b|^painting\s+|\bwork\b|^where\b/i.test(t)) {
      const main = wordsOf(t).filter((w) => w.length > 2 && !STOP.has(w) && !GENERIC.has(w))
      if (main.length) return main[0]
    }
    return t
  }
  const words = wordsOf(question).filter((w) => w.length > 2 && !STOP.has(w) && !GENERIC.has(w) && !ADJ.has(w))
  return words.slice(0, 5).join(' ') || cleanText(question).replace(/\?/g, ' ').trim()
}

/** True for an object-description caption, not a thought of his own. */
export function isObjectCaption(text: string): boolean {
  return /^The\s+[^.!?]{1,60}:\s+\S/.test(cleanText(text))
}

/** True for an internal walk/yard note, not a thought of his own. */
export function isInternalThoughtLine(text: string): boolean {
  return /\b(?:nothing fresh is left at|the block needs a (?:fourth|second|third) act before it can rest|so he walks to)\b/i.test(
    String(text ?? ''),
  )
}

/**
 * The topic for something he read at the cafe, in plain words. A real-world
 * subject in the query gives its plain name; anything else falls under the
 * plain topic "what he read".
 */
export function topicFromLookup(text: string): string {
  const line = cleanText(text)
  // a web address or a file name is not a plain topic name
  if (!line || /[./]|^https?:/i.test(line)) return READ_TOPIC
  if (isOutsideWorldScienceQuestion(line)) return READ_TOPIC
  const words = wordsOf(line).filter((w) => w.length > 2 && !STOP.has(w) && !GENERIC.has(w))
  if (words.length >= 2 && words.length <= 4) {
    const named = plainTopicName(words.join(' '))
    if (named) return named
  }
  return READ_TOPIC
}

const newestFirst = (a: { at: string; text: string }, b: { at: string; text: string }): number => {
  const dt = msAt(b.at) - msAt(a.at)
  if (dt) return dt
  return a.text.localeCompare(b.text)
}

/** The time the topic list is read at: the real now, or his file's last tick. */
function clockOf(state: Pick<CreatureState, 'decisions'> & { lastTick?: string }, clean: TopicThought[], now?: Date | string): number {
  const given = now ? msAt(typeof now === 'string' ? now : now.toISOString()) : 0
  if (given) return given
  const tick = msAt((state as { lastTick?: string }).lastTick)
  if (tick) return tick
  const latest = clean.reduce((max, t) => Math.max(max, msAt(t.at)), 0)
  return latest || Date.now()
}

/**
 * Group real thoughts by topic. The same thoughts and decisions always give the
 * same topics, in the same order, with the same thoughts in each.
 */
export function groupThoughts(
  state: Pick<CreatureState, 'decisions'> & { lastTick?: string },
  thoughts: TopicThought[],
  maxTopics: number = MAX_TOPICS,
  now?: Date | string,
): ThoughtTopic[] {
  const all = thoughts
    .filter((t) => t && typeof t.text === 'string' && t.text.trim())
    .map((t) => ({
      at: String(t.at ?? ''),
      text: t.text.replace(/\s+/g, ' ').trim(),
      topic: typeof t.topic === 'string' ? t.topic : '',
      source: typeof t.source === 'string' ? t.source : '',
    }))
  if (!all.length) return []
  const nowMs = clockOf(state, all, now)
  // Topics with no new thought for 14 days fade, the same as interests. A
  // thought with no time is kept; a dated thought older than the window fades.
  const cutoff = nowMs - TOPIC_FADE_MS
  const clean = all.filter((t) => {
    const at = msAt(t.at)
    return !at || at > cutoff
  })
  if (!clean.length) return []

  const assigned: { name: string; explicit: boolean; thought: { at: string; text: string } }[] = []
  for (const thought of clean) {
    // Real-world science is not his world: a read stays in his reading, and an
    // old wondering about real science goes to other things, never his topics.
    if (isHardScienceText(thought.text)) {
      const name = thought.source === 'lookup' ? READ_TOPIC : OTHER_TOPIC
      assigned.push({ name, explicit: name !== OTHER_TOPIC, thought: { at: thought.at, text: thought.text } })
      continue
    }
    // A stored topic is used only when it is a real subject phrase, never a
    // bare place or prop name such as "the yard" or "the house".
    const explicit = plainTopicName(thought.topic ?? '')
    if (explicit) {
      assigned.push({ name: explicit, explicit: true, thought: { at: thought.at, text: thought.text } })
      continue
    }
    if (isQuestionThought(thought.text)) {
      const qTopic = topicFromQuestion(thought.text)
      assigned.push({ name: qTopic, explicit: true, thought: { at: thought.at, text: thought.text } })
      continue
    }
    // A plain statement with no topic of its own does not turn a map place or
    // prop into a topic. It stays in other things until its subject is clear.
    assigned.push({ name: OTHER_TOPIC, explicit: false, thought: { at: thought.at, text: thought.text } })
  }

  type Bucket = {
    name: string
    explicit: boolean
    thoughts: { at: string; text: string }[]
    latestAt: string
  }
  const buckets = new Map<string, Bucket>()
  for (const row of assigned) {
    if (row.name === OTHER_TOPIC) continue
    const b = buckets.get(row.name) ?? { name: row.name, explicit: false, thoughts: [], latestAt: '' }
    b.explicit = b.explicit || row.explicit
    b.thoughts.push(row.thought)
    if (msAt(row.thought.at) > msAt(b.latestAt)) b.latestAt = row.thought.at
    buckets.set(row.name, b)
  }
  const named = [...buckets.values()]
    .filter((b) => b.explicit || b.thoughts.length >= MIN_TOPIC_THOUGHTS)
    .sort((a, b) => {
      const byCount = b.thoughts.length - a.thoughts.length
      if (byCount) return byCount
      const byNew = msAt(b.latestAt) - msAt(a.latestAt)
      if (byNew) return byNew
      return a.name.localeCompare(b.name)
    })
    .slice(0, Math.max(0, maxTopics))
  const kept = new Set(named.map((b) => b.name))

  const fallbackThoughts = assigned
    .filter((row) => row.name === OTHER_TOPIC || !kept.has(row.name))
    .map((row) => row.thought)
    .sort(newestFirst)

  const out: ThoughtTopic[] = named.map((b) => {
    const sorted = [...b.thoughts].sort(newestFirst)
    return { name: b.name, count: sorted.length, latestAt: sorted[0]?.at ?? '', thoughts: sorted }
  })
  if (fallbackThoughts.length) {
    out.push({
      name: OTHER_TOPIC,
      count: fallbackThoughts.length,
      latestAt: fallbackThoughts[0]?.at ?? '',
      thoughts: fallbackThoughts,
    })
  }
  return out
}

/**
 * The topic a thought carries from where he got it: a question of his own, a
 * real-life thing in a recent message or letter from Corbin, or nothing.
 * Only the real source text is read; nothing is guessed.
 */
export function sourceTopicFor(
  state: CreatureState,
  text: string,
  at: string,
): { topic?: string; source?: 'thought' | 'wonder' } {
  const line = cleanText(text)
  if (!line) return {}
  if (isQuestionThought(line)) return { topic: topicFromQuestion(line), source: 'wonder' }

  const now = msAt(at) || Date.now()
  const recentWindow = 24 * 60 * 60 * 1000
  const sources: string[] = []
  for (const c of ((state as unknown as { chat?: { at?: string; from?: string; text?: string }[] }).chat ?? []).slice(-12)) {
    if (c?.from !== 'person' || !c.text || !c.at) continue
    const t = msAt(c.at)
    if (t && now - t <= recentWindow) sources.push(cleanText(c.text))
  }
  for (const l of (state.letters ?? []).slice(-8)) {
    if (!l?.text || !l.at) continue
    const t = msAt(l.at)
    if (t && now - t <= recentWindow) sources.push(cleanText(l.text))
  }
  for (const src of sources.reverse()) {
    const topic = topicFromLookup(src)
    if (!topic || topic === READ_TOPIC) continue
    const nouns = wordsOf(topic.replace(/^the /, '')).filter((w) => w.length > 2)
    if (!nouns.length) continue
    if (nouns.some((w) => wordsOf(line).includes(w))) return { topic, source: 'thought' }
  }
  return {}
}

/** True for the words of a failed read or bot check, never a real learned fact. */
export function isLookupFailureNote(text: string): boolean {
  return /unfortunately,? bots use duckduckgo too|confirm this search was made by a human|select all squares containing|complete the following challenge|gave me nothing i could read|found nothing useful to read|found nothing useful|did not make up an answer/i.test(
    String(text ?? ''),
  )
}

/** True for a bare prop or place label such as "the studio door pot" or "the wood crates". */
export function isBareThingLabel(text: string): boolean {
  const line = cleanText(text).replace(/^["'`]+|["'`]+$/g, '')
  if (!line || line.length > 64) return false
  // a real sentence has an end mark or a verb; a bare label does not
  if (/[.!?]/.test(line)) return false
  const words = line.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length < 2 || words.length > 6) return false
  if (!DET.has(words[0])) return false
  if (words.some((w) => /^(?:i|me|my|we|our|you|your|he|she|they|them|their|it|its)$/.test(w))) return false
  if (words.some((w) => /^(?:is|are|was|were|be|been|has|have|had|does|do|did|keeps?|feels?|waits?|rests?|sits?|stands?|looks?|moves?|turns?|goes?|walks?|runs?|holds?|finds?|gives?|makes?|needs?|wants?|says?|thinks?|watches?|shines?|falls?|fades?|opens?|closes?)$/.test(w))) return false
  return true
}

/** True for a log of moves or generated act lines, never one of his own thoughts. */
export function isActivityRecap(text: string): boolean {
  const line = cleanText(text)
  if (!line) return false
  // a time-stamped journal line such as "At 1:42 I entered the house, sat..."
  if (/^at\s+\d{1,2}[:.]\d{2}\b/i.test(line)) return true
  // a walk through several acts in one line
  if (/^(?:this morning|this afternoon|this evening|today|tonight|later|after|then|from the|back from|entered|went to|walked to|i walked to|i went|i have been|i had been|i spent)\b/i.test(line)) {
    const acts = line.match(/\b(?:entered|sat|watched|crossed|swept|fixed|went|placed|walked|rested|painted|cleared|stacked|tended|looked|stood|checked|tried|took|put|made|dug|filled|carried|opened|closed|read|wrote|drew|ate|drank|wiped|picked|pinned|watered|planted|cut|carved|wove|built|packed|moved|turned|left|returned|climbed|leaned|stretched)\b/gi)
    if ((acts ?? []).length >= 3) return true
  }
  return false
}

/** True for a generated action log line (try, sit or one act), never his own thought. */
export function isActionLogLine(text: string): boolean {
  if (isActivityRecap(text)) return true
  const line = cleanText(text)
  if (/^i\s+tried\s+the\s+[^.!?]{1,50}\./i.test(line)) return true
  if (/^(?:sitting on|from the [a-z]+ chair|i am sitting on)\b/i.test(line)) return true
  if (/^i\s+(?:checked|swept|fixed|cleared|planted|watered|picked|pinned|carved|wove|dug|filled|painted|tended|rested|watched|walked|entered|sat|stood)\b/i.test(line)) return true
  return false
}

/** The 14-day thought lines that groupThoughts reads, with their real topics. */
export function liveThoughtsOf(state: CreatureState, now: Date = new Date()): TopicThought[] {
  const out: { at: string; text: string; topic?: string; source?: string }[] = []
  // His thoughts come from thoughtLog only. The journal is the activity log and
  // never feeds the thoughts tab, so its recaps and prop labels stay out.
  for (const t of state.thoughtLog ?? []) {
    if (!t || t.from === 'person' || typeof t.text !== 'string' || !t.text.trim()) continue
    if (t.source === 'lookup' && isLookupFailureNote(t.text)) continue
    if (isObjectCaption(t.text) || isBareThingLabel(t.text) || isInternalThoughtLine(t.text) || isActionLogLine(t.text)) continue
    out.push({
      at: t.at,
      text: t.text,
      ...(t.topic ? { topic: t.topic } : {}),
      ...(t.source ? { source: t.source } : {}),
    })
  }
  const cutoff = now.getTime() - TOPIC_FADE_MS
  const seen = new Set<string>()
  return out
    .filter((t) => {
      const ms = msAt(t.at)
      if (!ms || ms <= cutoff) return false
      const k = `${t.at}|${t.text}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
    .sort((a, b) => msAt(a.at) - msAt(b.at))
}

/** The stored record for one topic, if there is one. */
export function topicRecordOf(state: CreatureState, name: string): TopicRecord | null {
  return (state.topics ?? []).find((t) => t && t.name === name) ?? null
}

/** Store or update a topic's last thought time, keeping its reflection. */
export function touchTopic(state: CreatureState, name: string, lastAt: string): TopicRecord | null {
  if (!plainTopicName(name) && name !== OTHER_TOPIC) return null
  const list = [...(state.topics ?? [])]
  const found = list.find((t) => t.name === name)
  if (found) {
    if (msAt(lastAt) > msAt(found.lastAt)) found.lastAt = lastAt
    return found
  }
  const made: TopicRecord = { name, lastAt }
  state.topics = [...list, made].slice(-40)
  return made
}

/** Save one short reflection on its own topic. */
export function setTopicReflection(
  state: CreatureState,
  name: string,
  text: string,
  at: string,
  count?: number,
): TopicRecord | null {
  const line = cleanText(text).replace(/^["'`]+|["'`]+$/g, '').trim()
  if (!line) return null
  const rec = touchTopic(state, name, at)
  if (!rec) return null
  rec.reflection = line.slice(0, 220)
  rec.reflectionAt = at
  if (typeof count === 'number') rec.reflectedCount = count
  return rec
}

/** Reflection text that still describes a map object or a prop, not a real subject. */
const OBJECT_REFLECTION =
  /\b(?:the house|the porch|the yard|the water|the fire|the sky|the pond|the tree|stone walls|sound roof|a door that shuts|workbench|studio door pot|wood crates|notice board|journal desk)\b/i

const SCIENCE_REFLECTION =
  /\b(?:chemical signals?|seedlings?|photosynthesis|chlorophyll|molecules?|oxygen|dna|how seeds work|how trees work|how lamps work)\b/i

/**
 * Clean stored thoughts and rebuild the stored topic records once, in place:
 * - drop object captions, bare prop labels, failed reads and activity recaps
 *   from thoughtLog (the journal stays the activity log);
 * - give each thought its topic from the real question or reading subject,
 *   never a bare place name like "the house" or "the water";
 * - rebuild state.topics to the real current topics, so old map-object topics
 *   and their furniture reflections are gone.
 */
export function cleanThoughtsAndTopics(state: CreatureState, now: Date = new Date()): boolean {
  let changed = false
  type OldLookup = { at?: string; question?: string; title?: string; lines?: string[]; learned?: string; fallback?: boolean }
  const lookupByAt = new Map<string, OldLookup>()
  for (const l of (state.lookups ?? []) as unknown as OldLookup[]) {
    if (l && !l.fallback && l.at) lookupByAt.set(String(l.at), l)
  }
  const log = state.thoughtLog ?? []
  const keptLog: typeof log = []
  let logChanged = false
  for (const t of log) {
    if (!t || typeof t.text !== 'string') {
      changed = true
      continue
    }
    const line = t.text.replace(/\s+/g, ' ').trim()
    if (!line) {
      changed = true
      continue
    }
    if (t.source === 'lookup' && isLookupFailureNote(line)) {
      logChanged = true
      continue
    }
    if (isObjectCaption(line) || isBareThingLabel(line) || isInternalThoughtLine(line) || isActionLogLine(line)) {
      logChanged = true
      continue
    }
    let topic = plainTopicName(t.topic ?? '')
    const rec = t.source === 'lookup' ? lookupByAt.get(String(t.at)) : undefined
    if (rec && topic !== READ_TOPIC) {
      const title = String(rec.title ?? '')
      const fact = (rec.lines ?? []).slice(1).join(' ') || String(rec.learned ?? '')
      topic = topicFromNote(String(rec.question ?? ''), fact, title, title)
    } else if (!rec && isQuestionThought(line)) {
      const qTopic = topicFromQuestion(line)
      // A question he wondered about is never filed as a reading unless it was
      // actually looked up; his own-world questions keep the own-world topic.
      topic = t.source === 'lookup' ? qTopic : qTopic === READ_TOPIC ? WORLD_QUESTION_TOPIC : qTopic
    }
    // Real-world science topics are reframed honestly: a looked-up note stays
    // in what he read, a hard science wondering goes to other things, and an
    // old science-sounding name on his own world question becomes his own
    // world topic. His own painting questions (and the read that answered one)
    // keep their real topic.
    const artAnchor = IN_WORLD_ART_ANCHOR.test(line) || IN_WORLD_ART_ANCHOR.test(String(rec?.question ?? ''))
    if (!artAnchor) {
      if (isHardScienceText(line)) {
        topic = t.source === 'lookup' ? READ_TOPIC : ''
      } else if (isWorldScienceTopicName(topic ?? '') || isWorldScienceTopicName(t.topic ?? '')) {
        topic = t.source === 'lookup' ? READ_TOPIC : WORLD_QUESTION_TOPIC
      }
    }
    const next = { ...t }
    if (topic) next.topic = topic
    else delete next.topic
    if (next.topic !== t.topic) logChanged = true
    keptLog.push(next)
  }
  if (logChanged) {
    state.thoughtLog = keptLog
    changed = true
  }

  // The small thoughts array and the journal are not a place for a bare prop
  // label. Journal prose stays as the activity log.
  const small = state.thoughts ?? []
  const keptSmall = small.filter((t) => {
    const line = typeof t?.text === 'string' ? t.text : ''
    return !(isBareThingLabel(line) || isObjectCaption(line))
  })
  if (keptSmall.length !== small.length) {
    state.thoughts = keptSmall
    changed = true
  }
  const journal = state.journal ?? []
  const keptJournal = journal.filter((j) => {
    const line = typeof j?.text === 'string' ? j.text : ''
    return !(isBareThingLabel(line) || isObjectCaption(line))
  })
  if (keptJournal.length !== journal.length) {
    state.journal = keptJournal
    changed = true
  }

  // Rebuild topic records from the real thoughts. A record for an old map
  // object name is not carried across; the new subject topic starts clean and
  // its reflection is written from its real thoughts in the normal pass.
  const grouped = groupThoughts(state, liveThoughtsOf(state, now), MAX_TOPICS, now).filter((t) => t.name !== OTHER_TOPIC)
  const oldRecords = new Map((state.topics ?? []).map((r) => [r.name, r]))
  const nextTopics: TopicRecord[] = grouped.map((g) => {
    const old = oldRecords.get(g.name)
    if (!old) return { name: g.name, lastAt: g.latestAt }
    const rec: TopicRecord = { ...old, lastAt: g.latestAt }
    if (rec.reflection && (OBJECT_REFLECTION.test(rec.reflection) || SCIENCE_REFLECTION.test(rec.reflection))) {
      delete rec.reflection
      delete rec.reflectionAt
      delete rec.reflectedCount
      changed = true
    }
    return rec
  })
  if (JSON.stringify(nextTopics) !== JSON.stringify(state.topics ?? [])) {
    state.topics = nextTopics
    changed = true
  }
  if (state.topTopic && !nextTopics.some((t) => t.name === state.topTopic)) {
    delete state.topTopic
    changed = true
  }
  return changed
}

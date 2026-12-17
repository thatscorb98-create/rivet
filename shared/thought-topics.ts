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
export const WORLD_QUESTION_TOPIC = 'a question about the world'
export const READ_TOPIC = 'what he read'
export const MAX_TOPICS = 12
export const TOPIC_FADE_MS = 14 * 24 * 60 * 60 * 1000
const MIN_TOPIC_THOUGHTS = 2
const PLACE_WINDOW_MS = 15 * 60 * 1000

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

type PlaceDecision = {
  at?: string
  ok?: boolean
  changes?: Record<string, string | number | boolean>
  params?: Record<string, string>
}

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

/** True for a plain real-world phrase like "pond life", "old trees", "how fires work". */
const NATURAL_TOPIC =
  /^(?:how\s+[a-z]{3,12}(?:\s+[a-z]{3,12}){1,2}|[a-z]{3,12}\s+life|(?:old|ancient|young|wild|tall|deep|dark|bright|small|big)\s+[a-z]{3,12}s)$/

/** A plain, real-life topic name, or '' when the words are not one. */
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
  if (!t) return ''
  // real-world phrases he learned or wondered about keep their plain shape
  if (NATURAL_TOPIC.test(t)) return t
  if (!t.startsWith('the ')) t = `the ${t}`
  if (FIXED_TOPICS.has(t)) return t
  const words = t.split(/\s+/).filter(Boolean)
  if (words.length < 2 || words.length > 4) return ''
  const nouns = words.slice(1)
  if (nouns.some((w) => STOP.has(w) || GENERIC.has(w) || FURNITURE.has(w))) return ''
  if (nouns.some((w) => w.length < 3 || w.length > 24 || /[0-9]/.test(w))) return ''
  if (nouns.some((w) => w.endsWith('ing') || w.endsWith('ed'))) return ''
  return `the ${nouns.join(' ')}`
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
  // how does a fire keep burning -> how fires work; how do trees grow -> how trees grow
  const how = low.match(/^how\s+(?:does|do|did|can|could|will|would)\s+(?:(?:a|an|the)\s+)?([a-z]{3,12})\b(.*)$/i)
  if (how) {
    const raw = how[1].toLowerCase()
    const base = NATURAL_SUBJECTS[raw] ?? (raw.endsWith('s') ? raw.replace(/s$/, '') : raw)
    const rest = how[2] ?? ''
    if (/\b(?:burn|burns|burning|work|works|working|do|does)\b/.test(rest)) return `how ${pluralOf(base)} work`
    if (/\bgrow|grows|growing\b/.test(rest)) return `how ${pluralOf(base)} grow`
    return `how ${pluralOf(base)} work`
  }
  // why do old trees lose their leaves -> old trees
  const old = low.match(/\b(old|ancient|young|wild|tall|deep|dark|bright|small|big)\s+([a-z]{3,12})s\b/i)
  if (old && /^(why|how|what|when|where)\b/i.test(low)) {
    const base = NATURAL_SUBJECTS[old[2].toLowerCase() + 's'] ?? old[2].toLowerCase()
    return `${old[1].toLowerCase()} ${pluralOf(base)}`
  }
  return ''
}

/** The plain topic a real-world question is about. */
export function topicFromQuestion(text: string): string {
  const line = cleanText(text)
  const natural = naturalTopicFromQuestion(line)
  if (natural && plainTopicName(natural)) return plainTopicName(natural)
  for (const thing of WORLD_THINGS) {
    if (thing.re.test(line)) {
      const named = plainTopicName(thing.topic)
      if (named) return named
    }
  }
  return WORLD_QUESTION_TOPIC
}

/** The topic for a cafe note, from the real question and what the note is about. */
export function topicFromNote(question: string, fact: string, query = ''): string {
  const q = cleanText(question)
  if (q) {
    const fromQ = topicFromQuestion(q)
    if (fromQ && fromQ !== WORLD_QUESTION_TOPIC && fromQ !== READ_TOPIC) return fromQ
  }
  const fromFact = topicFromLookup(`${query} ${fact}`)
  if (fromFact && fromFact !== READ_TOPIC) return fromFact
  return READ_TOPIC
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
  for (const thing of WORLD_THINGS) {
    if (thing.re.test(line)) {
      const named = plainTopicName(thing.topic)
      if (named) return named
    }
  }
  // a web address or a file name is not a plain topic name
  if (/[./]|^https?:/i.test(line)) return READ_TOPIC
  const words = wordsOf(line).filter((w) => w.length > 2 && !STOP.has(w) && !GENERIC.has(w))
  if (words.length && words.length <= 3 && !words.some((w) => /[0-9]/.test(w) || w.includes('.'))) {
    const named = plainTopicName(words.join(' '))
    if (named && !FURNITURE.has(words[0])) return named
  }
  return READ_TOPIC
}

/** The words he put after "the", "a" or "an" in one thought, with their place in the line. */
function nounsOf(text: string): { noun: string; pos: number }[] {
  const words = wordsOf(text)
  const out: { noun: string; pos: number }[] = []
  for (let j = 0; j < words.length; j++) {
    if (!DET.has(words[j])) continue
    let k = j + 1
    let skipped = 0
    let noun = ''
    while (k < words.length && skipped < 2) {
      const next = words[k]
      if (STOP.has(next)) break
      if (ADJ.has(next) && skipped < 2 && k + 1 < words.length && !STOP.has(words[k + 1])) {
        k++
        skipped++
        continue
      }
      noun = next
      break
    }
    if (!noun || noun.length < 3 || noun.length > 24) continue
    if (STOP.has(noun) || GENERIC.has(noun) || FURNITURE.has(noun)) continue
    if (noun.endsWith('ing') || noun.endsWith('ed')) continue
    if (/[0-9-]/.test(noun)) continue
    out.push({ noun, pos: j })
  }
  return out
}

/** The real place of the nearest successful act at or before the thought, within one block plus a little. */
function placeOf(decisions: { t: number; place: string }[], at: string): string {
  const t = msAt(at)
  if (!t) return ''
  let place = ''
  for (const d of decisions) {
    if (d.t > t) break
    if (t - d.t > PLACE_WINDOW_MS) continue
    if (d.place) place = d.place
  }
  return place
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

  // Count in how many different thoughts each real word of his appears.
  const freq = new Map<string, number>()
  for (const thought of clean) {
    const seen = new Set(nounsOf(thought.text).map((h) => h.noun))
    for (const noun of seen) freq.set(noun, (freq.get(noun) ?? 0) + 1)
  }

  const decisions = ((state.decisions ?? []) as PlaceDecision[])
    .filter((d) => d && d.ok !== false && d.at)
    .map((d) => {
      const fromChanges = typeof d.changes?.place === 'string' ? d.changes.place : ''
      const fromParams =
        typeof d.params?.to === 'string' ? d.params.to : typeof d.params?.place === 'string' ? d.params.place : ''
      return { t: msAt(d.at), place: String(fromChanges || fromParams || '').toLowerCase() }
    })
    .sort((a, b) => a.t - b.t)

  const assigned: { name: string; explicit: boolean; thought: { at: string; text: string } }[] = []
  for (const thought of clean) {
    const explicit = plainTopicName(thought.topic)
    // A real question gets its plain topic from what it asks about, even when
    // it is the only thought with that topic.
    if (explicit) {
      assigned.push({ name: explicit, explicit: true, thought: { at: thought.at, text: thought.text } })
      continue
    }
    if (isQuestionThought(thought.text)) {
      const qTopic = topicFromQuestion(thought.text)
      assigned.push({ name: qTopic, explicit: true, thought: { at: thought.at, text: thought.text } })
      continue
    }
    const place = placeOf(decisions, thought.at)
    // A generic recap is not about a thing just because it names it late in the
    // line. Only a noun in the opening sentence counts, and then only when it is
    // repeated there or comes in the first few words. This stops every long
    // "then I rested on the porch" recap from piling onto the porch topic.
    const firstSentence = thought.text.split(/(?<=[.!?])\s+/)[0] || thought.text
    const firstWords = wordsOf(firstSentence)
    const hits = nounsOf(thought.text)
      .filter((h) => (freq.get(h.noun) ?? 0) >= MIN_TOPIC_THOUGHTS)
      .filter((h) => {
        const re = new RegExp(`\\b${h.noun}\\b`, 'gi')
        const inFirst = (firstSentence.match(re) ?? []).length
        const posFirst = firstWords.indexOf(h.noun)
        return inFirst >= 2 || (inFirst === 1 && posFirst >= 0 && posFirst <= 6)
      })
      .map((h) => ({
        ...h,
        f: freq.get(h.noun) ?? 0,
        place: Boolean(place && (place.includes(h.noun) || h.noun === place)),
      }))
      .sort(
        (a, b) =>
          b.f - a.f ||
          Number(b.place) - Number(a.place) ||
          a.pos - b.pos ||
          a.noun.localeCompare(b.noun),
      )
    const name = hits.length ? `the ${hits[0].noun}` : OTHER_TOPIC
    assigned.push({ name, explicit: false, thought: { at: thought.at, text: thought.text } })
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

/** The 14-day thought lines that groupThoughts reads, with their real topics. */
export function liveThoughtsOf(state: CreatureState, now: Date = new Date()): TopicThought[] {
  const out: { at: string; text: string; topic?: string; source?: string }[] = []
  for (const t of state.thoughtLog ?? []) {
    if (!t || t.from === 'person' || typeof t.text !== 'string' || !t.text.trim()) continue
    if (t.source === 'lookup' && isLookupFailureNote(t.text)) continue
    if (isObjectCaption(t.text) || isInternalThoughtLine(t.text)) continue
    out.push({
      at: t.at,
      text: t.text,
      ...(t.topic ? { topic: t.topic } : {}),
      ...(t.source ? { source: t.source } : {}),
    })
  }
  for (const j of state.journal ?? []) {
    if (!j || typeof j.text !== 'string' || !j.text.trim()) continue
    if (isObjectCaption(j.text) || isInternalThoughtLine(j.text)) continue
    out.push({ at: j.at, text: j.text })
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

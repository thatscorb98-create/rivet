import type { CreatureState } from './types'

/**
 * Group his real thoughts under topics taken from his own words.
 *
 * The rule is fixed and runs in code, with no model call:
 * - A topic name is "the" plus a word he really used after "the", "a" or "an"
 *   in a thought (for example "the pond", "the light", "the bean"). A word
 *   becomes a named topic only when it appears that way in at least two
 *   thoughts.
 * - Each thought joins the topic word from its text that appears in the most
 *   thoughts. A tie goes to the topic that matches the real place of the
 *   nearest successful act before the thought, then to the word he said first.
 * - Topics sort by how many thoughts they hold, biggest first. A tie keeps the
 *   topic with the newer thought above. Inside a topic, the newest thought is
 *   first.
 * - At most twelve topics are named. Everything else, and every thought with
 *   no topic word, goes under the plain fallback topic "other things", last.
 */

export const OTHER_TOPIC = 'other things'
export const MAX_TOPICS = 12
const MIN_TOPIC_THOUGHTS = 2
const PLACE_WINDOW_MS = 15 * 60 * 1000

export type TopicThought = { at: string; text: string; kind?: string }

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
    'first last next single whole real new old plain smooth uneven leaning black orange scribbled slatted second third'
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

const wordsOf = (text: string): string[] =>
  String(text ?? '')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/'s\b/g, '')
    .replace(/[^a-z0-9'\- ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)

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
    if (STOP.has(noun) || GENERIC.has(noun)) continue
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

/**
 * Group real thoughts by topic. The same thoughts and decisions always give the
 * same topics, in the same order, with the same thoughts in each.
 */
export function groupThoughts(
  state: Pick<CreatureState, 'decisions'>,
  thoughts: TopicThought[],
  maxTopics: number = MAX_TOPICS,
): ThoughtTopic[] {
  const clean = thoughts
    .filter((t) => t && typeof t.text === 'string' && t.text.trim())
    .map((t) => ({ at: String(t.at ?? ''), text: t.text.replace(/\s+/g, ' ').trim() }))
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

  const assigned: { name: string; thought: { at: string; text: string } }[] = []
  for (const thought of clean) {
    const place = placeOf(decisions, thought.at)
    const hits = nounsOf(thought.text)
      .filter((h) => (freq.get(h.noun) ?? 0) >= MIN_TOPIC_THOUGHTS)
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
    assigned.push({ name, thought: { at: thought.at, text: thought.text } })
  }

  type Bucket = { name: string; thoughts: { at: string; text: string }[]; latestAt: string }
  const buckets = new Map<string, Bucket>()
  for (const row of assigned) {
    if (row.name === OTHER_TOPIC) continue
    const b = buckets.get(row.name) ?? { name: row.name, thoughts: [], latestAt: '' }
    b.thoughts.push(row.thought)
    if (msAt(row.thought.at) > msAt(b.latestAt)) b.latestAt = row.thought.at
    buckets.set(row.name, b)
  }
  const named = [...buckets.values()]
    .filter((b) => b.thoughts.length >= MIN_TOPIC_THOUGHTS)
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

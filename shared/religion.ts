import type { Belief } from './types'

/** Piece 86: the real holder count and how many more are needed for a religion. */
export const RELIGION_MIN_HOLDERS = 3

export function religionProgress(belief: Belief | null | undefined): {
  holders: number
  need: number
  started: boolean
  text: string
} {
  const holders = (belief?.positions ?? []).filter((p) => p && p.stance === 'agree').length
  const need = Math.max(0, RELIGION_MIN_HOLDERS - holders)
  const started = need === 0
  const text = started
    ? `${holders} holders · religion started`
    : `${holders} holder${holders === 1 ? '' : 's'} · needs ${need} more`
  return { holders, need, started, text }
}

/**
 * Piece 87: one short plain belief phrase, at most about 6 words, taken from
 * the ordinary words of the customs/source a robot read or heard. Full source
 * text lives in Belief.source, so nothing is lost.
 */
export const BELIEF_MAX_WORDS = 6

const BELIEF_TAIL_STOP = new Set([
  'the', 'a', 'an', 'and', 'or', 'at', 'in', 'on', 'by', 'of', 'to', 'that',
  'with', 'for', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'together',
  'tell', 'each', 'other', 'it',
])

/** Filler words that name nothing and must never become a belief or religion name. */
const FILLER_NAME_RE = /\b(?:same|unknown|something|whatever|stuff|thing)\b|\b(?:this|that|the)\s+(?:subject|idea|thing)\b/i

export function isFillerNameText(raw: unknown): boolean {
  const text = String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return !text || FILLER_NAME_RE.test(text)
}

/** A plain robot belief phrase, at most 6 words, with no filler or template text. */
export function isValidBeliefName(raw: unknown): boolean {
  const text = String(raw ?? '').trim()
  if (!text) return false
  if (/^we\s+hold\s+it\s+true\b/i.test(text)) return false
  if (/^keep\s+the\s+belief$/i.test(text)) return false
  if (text.split(/\s+/).filter(Boolean).length > BELIEF_MAX_WORDS) return false
  return !isFillerNameText(text)
}

/** A plain lower-case religion name with a real phrase, never a filler fragment. */
export function isValidReligionName(raw: unknown): boolean {
  const text = String(raw ?? '').trim().toLowerCase()
  const match = /^the\s+(.+)\s+religion$/.exec(text)
  if (!match) return false
  const phrase = match[1].trim()
  if (!phrase || isFillerNameText(phrase)) return false
  if (/\b([a-z]+)\s+\1\b/i.test(text)) return false
  return phrase.split(/\s+/).length <= 4
}

function plainBeliefCandidate(raw: unknown): string {
  let text = String(raw ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .toLowerCase()
  // Remove nested quoted source text from a custom, such as a Wikipedia quote.
  text = text.replace(/"[^"]*"/g, ' ')
  text = text.replace(/^we\s+hold\s+it\s+true\s+that\s+/, ' ')
  text = text.replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!text) return ''
  // Keep the plain core of a longer custom: drop the tail that only says
  // "together at the ..." or "and tell each other what ...".
  text = text.replace(/\band\s+tell\s+each\s+other\b.*$/, ' ').replace(/\btell\s+each\s+other\b.*$/, ' ').replace(/\btogether\b.*$/, ' ').trim()
  let tokens = text.split(/\s+/).filter(Boolean)
  tokens = tokens.filter((tok, i) => i === 0 || tok !== tokens[i - 1])
  if (tokens.length > BELIEF_MAX_WORDS) {
    // If a place phrase pushes it over the limit, keep the action before the
    // last "at/in/on the ..." tail. Example: "we sit at the pond at night" -> "we sit at the pond".
    const places = ['at', 'in', 'on']
    for (let i = tokens.length - 2; i >= 3; i--) {
      if (places.includes(tokens[i])) {
        const cut = tokens.slice(0, i).join(' ')
        if (cut.split(/\s+/).length >= 3) {
          tokens = tokens.slice(0, i)
          break
        }
      }
    }
  }
  if (tokens.length > BELIEF_MAX_WORDS && ['we', 'i'].includes(tokens[0])) tokens = tokens.slice(1)
  if (tokens.length > BELIEF_MAX_WORDS) tokens = tokens.slice(0, BELIEF_MAX_WORDS)
  while (tokens.length > 1 && BELIEF_TAIL_STOP.has(tokens[tokens.length - 1])) tokens.pop()
  while (tokens.length > 1 && BELIEF_TAIL_STOP.has(tokens[0]) && tokens[0] !== 'the') tokens.shift()
  return tokens.join(' ').trim()
}

function contextBeliefPhrase(context?: { subject?: unknown; ideaWords?: unknown; category?: unknown }): string {
  if (!context) return ''
  const subject = String(context.subject ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!subject || isFillerNameText(subject)) return ''
  const category = String(context.category ?? '').toLowerCase()
  const verb =
    category === 'paint' ? 'paint'
      : category === 'pond' ? 'sit at'
        : category === 'garden' || category === 'greenhouse' ? 'tend'
          : category === 'sandbox' ? 'dig at'
            : category === 'bench' ? 'sit on'
              : 'keep'
  const phrase = `we ${verb} ${subject}`.replace(/\s+/g, ' ').trim()
  return isValidBeliefName(phrase) ? phrase : ''
}

function beliefCandidates(customsRaw: unknown, sourceRaw: unknown): string[] {
  const out: string[] = []
  const add = (s: string) => {
    const v = s.trim()
    if (v && !out.includes(v)) out.push(v)
  }
  const customs = Array.isArray(customsRaw) ? customsRaw : []
  for (const c of customs) {
    if (typeof c === 'string' && c.trim()) add(c)
  }
  const source = typeof sourceRaw === 'string' ? sourceRaw.trim() : ''
  if (source) {
    if (/^we\s+hold\s+it\s+true\s+that/i.test(source)) {
      // Old belief text keeps each custom inside straight quotes.
      const quoted = [...source.matchAll(/"([^"]+)"/g)].map((m) => m[1])
      if (quoted.length) for (const q of quoted) add(q)
      else add(source.replace(/^we\s+hold\s+it\s+true\s+that\s*/i, ''))
    } else {
      add(source)
    }
  }
  return out
}

/** Short plain phrase from real custom/source wording, at most about 6 words. */
export function shortBeliefPhrase(
  customsRaw: unknown,
  sourceRaw?: unknown,
  context?: { subject?: unknown; ideaWords?: unknown; category?: unknown },
): string {
  const raw = beliefCandidates(customsRaw, sourceRaw)
  const candidates = raw.map(plainBeliefCandidate).filter((c) => isValidBeliefName(c))
  const withThe = candidates.find((c) => /\bthe\b/.test(c)) || ''
  const fromSubject = contextBeliefPhrase(context)
  // A filler custom like "we paint the same subject" must not beat the real
  // subject of the circle. Prefer the subject phrase when no plain candidate
  // names a real thing, then fall back to real source words.
  if (fromSubject && !withThe) return fromSubject
  if (withThe) return withThe
  if (fromSubject) return fromSubject
  if (candidates[0]) return candidates[0]
  return ''
}

/** True when stored belief words are long, templated, filler or over 6 words. */
export function needsShortBelief(wordsRaw: unknown): boolean {
  const words = String(wordsRaw ?? '').trim()
  if (!words) return true
  if (/^we\s+hold\s+it\s+true\s+that/i.test(words)) return true
  if (words.split(/\s+/).filter(Boolean).length > BELIEF_MAX_WORDS) return true
  return !isValidBeliefName(words)
}

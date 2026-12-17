/**
 * Looking one thing up at the internet cafe.
 *
 * The computer is read only. It fetches one page per lookup from a short
 * allowlist of free, public pages: Wikipedia and DuckDuckGo's plain HTML
 * search. It never logs in, posts, submits a form or downloads anything. The
 * page is stripped to a few plain lines, and the note he keeps is only those
 * real lines; when the page gives nothing, the fallback line says so.
 */

import type { CreatureState, Feeling } from './types'
import { plainTopicName, topicFromLookup, READ_TOPIC, isLookupFailureNote } from './thought-topics'

export type LookupRecord = {
  at: string
  /** the real address that was fetched */
  url: string
  /** the same address, shown to the person as the place he looked */
  address: string
  /** the page title, or the thing he looked up */
  title: string
  /** the few plain lines taken from the page, in its own words */
  lines: string[]
  /** his own plain note of what he learned, never made up page text */
  learned: string
  /** the plain real-life topic the read belongs to */
  topic?: string
  /** one of the five plain feelings the read left him with */
  feeling?: Feeling
  /** the real question he carried to the computer, when there was one */
  question?: string
  /** the real wondering that started this look up, if one did */
  fromWonder?: { id?: string; at?: string; what?: string }
  /** the top topic that started this look up, when no wondering did */
  fromTopic?: string
  /** true when the page gave nothing readable */
  fallback?: boolean
}

export type LookupContext = {
  question?: string
  topic?: string
  feeling?: Feeling
  fromWonder?: { id?: string; at?: string; what?: string }
  fromTopic?: string
}

export const LOOKUP_FEELINGS: Feeling[] = ['fullness', 'energy', 'wonder', 'joy', 'calm']

const feelingLine = (feeling: Feeling): string => `It left me feeling ${feeling}.`

function noteForLearned(planTopic: string, factLine: string, question: string, feeling: Feeling): string {
  const raw = String(factLine ?? '').replace(/\s+/g, ' ').trim()
  // Keep one real sentence of what the page said, not a half-cut line.
  const sentence = raw.match(/^(.{30,170}?[.!?])(?:\s|$)/)?.[1] ?? raw.slice(0, 170)
  const trimmed = sentence.replace(/[.!?]+$/g, '').trim()
  const fact = trimmed ? trimmed[0].toLowerCase() + trimmed.slice(1) : ''
  if (!fact) return `I looked up ${planTopic} at the internet cafe, but the page gave me nothing I could read. ${feelingLine(feeling)}`
  const ask = String(question ?? '').replace(/\s+/g, ' ').trim().slice(0, 110)
  if (ask) {
    return `I kept wondering "${ask}", so I went to the computer and looked it up. I read that ${fact}. ${feelingLine(feeling)}`
  }
  return `I looked up ${planTopic} on the computer and read that ${fact}. ${feelingLine(feeling)}`
}

/** True when a lookup note is 2 to 3 plain sentences and names one of the five feelings. */
export function lookupNoteOk(text: string): boolean {
  const line = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (!line) return false
  const parts = line.split(/(?<=[.!?])\s+/).filter(Boolean)
  if (parts.length < 2 || parts.length > 3) return false
  return LOOKUP_FEELINGS.some((f) => new RegExp(`\\bfeeling\\s+${f}\\b|\\b${f}\\b`, 'i').test(line))
}

export type LookupPlan = {
  /** the cleaned thing he asked to look up, in his words */
  query: string
  topic: string
  /** the exact https address to fetch; always on the allowlist */
  url: string
  kind: 'wiki' | 'search'
}

/** The only hosts the computer may read. */
export const LOOKUP_HOSTS = ['wikipedia.org', 'html.duckduckgo.com', 'duckduckgo.com', 'lite.duckduckgo.com']

/** One lookup fetches one page. */
export const LOOKUP_PAGE_LIMIT = 1
const MAX_LINES = 4
const MAX_LINE_CHARS = 180
const MAX_HTML_CHARS = 240_000

const hostAllowed = (host: string): boolean => {
  const h = host.toLowerCase().replace(/\.$/, '')
  return LOOKUP_HOSTS.some((ok) => h === ok || h.endsWith(`.${ok}`))
}

/**
 * True only for a safe, read-only https address on the allowlist. No login,
 * account, form, posting, editing, upload or download address passes.
 */
export function safeLookupUrl(raw: string): string | null {
  let u: URL
  try {
    u = new URL(String(raw ?? '').trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:') return null
  if (u.username || u.password || u.port) return null
  if (!hostAllowed(u.hostname)) return null
  const path = decodeURIComponent(u.pathname).toLowerCase()
  if (/\/(login|log-in|signin|sign-in|logout|account|accounts|register|signup|sign-up|submit|post|posts|edit|upload|create|new|form|forms|download|downloads|file|files|special:userlogin|special:createaccount|settings)\b/.test(path))
    return null
  const full = decodeURIComponent(`${u.pathname}${u.search}`).toLowerCase()
  if (/special:(userlogin|createaccount)|action=(edit|submit|upload)|returnto=special|title=special:/.test(full)) return null
  if (/\.(pdf|zip|exe|dmg|pkg|apk|jpg|jpeg|png|gif|mp3|mp4|mov|avi|doc|docx|xls|xlsx)$/i.test(path)) return null
  u.hash = ''
  return u.toString()
}

/** What to look up, cleaned from a chat line or an action word. */
export function cleanLookupQuery(text: string): string {
  let s = String(text ?? '')
    .replace(/[\u201c\u201d\u2018\u2019"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const prefixes: RegExp[] = [
    /^(?:please\s+|can you\s+|could you\s+|would you\s+|will you\s+)+/i,
    /^(?:go\s+to\s+(?:the\s+)?)?(?:internet\s+cafe|internet\s+café|net\s+cafe|netcafe|cyber\s+cafe)\s*(?:,|\band\b)?\s*/i,
    /^(?:at|in|from)\s+(?:the\s+)?(?:internet\s+cafe|net\s+cafe|netcafe)\s*(?:,|\band\b)?\s*/i,
  ]
  for (let i = 0; i < 4; i++) {
    const before = s
    for (const re of prefixes) s = s.replace(re, '').trim()
    if (s === before) break
  }
  s = s
    .replace(/^(?:and\s+)?(?:look\s+up|lookup|search\s+for|search|read\s+about|read\s+on|find\s+out\s+about|find\s+out|read|google|check)\s+/i, '')
    .replace(/^(?:about|on|for)\s+/i, '')
    .replace(/^["'\s]+|["'\s]+$/g, '')
    .replace(/[.!?,;:]+$/g, '')
    .trim()
  return s.slice(0, 120)
}

const ADDRESS = /^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#][^\s]*)?$/i

/**
 * The one safe page address for a lookup. A named Wikipedia address is read
 * directly. Any other address or phrase goes through DuckDuckGo's plain HTML
 * search, so the computer never opens a site outside the allowlist.
 */
export function lookupPlan(text: string): LookupPlan | null {
  const query = cleanLookupQuery(text)
  if (!query) return null
  const bare = query.replace(/^https?:\/\//i, '')
  if (ADDRESS.test(query)) {
    const withScheme = /^https?:\/\//i.test(query) ? query : `https://${bare}`
    try {
      const u = new URL(withScheme)
      if (hostAllowed(u.hostname)) {
        const safe = safeLookupUrl(withScheme)
        if (safe) return { query, topic: query, url: safe, kind: 'wiki' }
      }
    } catch {
      // not a usable address: fall through to a safe search
    }
  }
  const ddg = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`
  const safe = safeLookupUrl(ddg)
  if (!safe) return null
  return { query, topic: query, url: safe, kind: 'search' }
}

const decode = (s: string): string =>
  s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16) || 32))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d) || 32))

const tidyLine = (raw: string): string => {
  let s = decode(String(raw ?? '').replace(/<[^>]*>/g, ' '))
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (s.length > MAX_LINE_CHARS) {
    const cut = s.slice(0, MAX_LINE_CHARS)
    s = cut.slice(0, Math.max(0, cut.lastIndexOf(' '))) || cut
  }
  return s.trim()
}

const SKIP = /^(jump to|main menu|search|toggle|navigation|appearance|personal tools|pages for logged|create account|log in|contents|move to sidebar|hide|coordinates|from wikipedia|privacy policy|cookie|terms of use|menu|sign in|subscribe|share|advertisement)/i

function plainLines(html: string): string[] {
  const clean = String(html ?? '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/?(?:p|div|li|h[1-6]|tr|section|nav|header|footer|article|aside|ul|ol|table|blockquote)(?:\s[^>]*)?>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
  const out: string[] = []
  const seen = new Set<string>()
  for (const chunk of clean.split(/\n+/)) {
    const line = tidyLine(chunk)
    if (line.length < 28) continue
    if (SKIP.test(line)) continue
    const key = line.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(line)
    if (out.length >= MAX_LINES) break
  }
  return out
}

/** Search results in the order they appear: a title, then its snippet. */
function searchParts(html: string): { lines: string[]; snippets: string[] } {
  const src = String(html ?? '')
  const out: string[] = []
  const snippets: string[] = []
  const seen = new Set<string>()
  const push = (line: string): boolean => {
    if (!line || line.length < 8) return false
    const key = line.toLowerCase()
    if (seen.has(key) || SKIP.test(line)) return false
    seen.add(key)
    out.push(line)
    return true
  }
  let afterTitle = false
  const anchors = /<a[^>]*class="[^"]*(result__a|result__snippet)[^"]*"[^>]*>([\s\S]*?)<\/a>/gi
  for (const m of src.matchAll(anchors)) {
    if (out.length >= MAX_LINES) break
    const kind = m[1].toLowerCase()
    const line = tidyLine(m[2])
    if (kind === 'result__a') {
      if (push(line)) afterTitle = true
    } else if (afterTitle && line && !seen.has(line.toLowerCase()) && !SKIP.test(line)) {
      // a snippet that sits before any result title is an orphan ad; leave it
      // out of the read lines and use titles with their own snippets
      if (push(line)) snippets.push(line)
    }
  }
  if (!out.length) {
    afterTitle = false
    for (const line of plainLines(src)) if (out.length < MAX_LINES) push(line)
  }
  return { lines: out.slice(0, MAX_LINES), snippets }
}

function wikiTitle(html: string): string {
  const m = String(html ?? '').match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (!m) return ''
  return tidyLine(m[1]).replace(/\s+-\s+Wikipedia.*$/i, '').trim()
}

/** A lookup that gave no useful line: an honest failure in the reading log only, no feeling, no topic, no invented text. */
export function fallbackLookup(at: string, text: string, url = '', reason = '', ctx: LookupContext = {}): LookupRecord {
  const plan = lookupPlan(text)
  const query = plan?.query ?? (cleanLookupQuery(text) || 'that')
  const address = url || plan?.url || ''
  const why = reason ? ` (${reason})` : ''
  return {
    at,
    url: address,
    address,
    title: query,
    lines: [],
    learned: `I tried to look up ${query} on the computer, but I found nothing useful to read${why}. I did not make up an answer.`,
    ...(ctx.question ? { question: ctx.question } : {}),
    ...(ctx.fromWonder ? { fromWonder: ctx.fromWonder } : {}),
    ...(ctx.fromTopic ? { fromTopic: ctx.fromTopic } : {}),
    fallback: true,
  }
}

/**
 * Clean old failed or bot-check reads out of his history.
 *
 * A failed read belongs in the reading log (lookups) only. It must not stay in
 * thoughtLog, as a thought, or carry a feeling or topic. Real reads are left
 * alone. Returns true when anything changed.
 */
export function cleanLookupFailures(state: CreatureState): boolean {
  let changed = false
  const thoughts = state.thoughtLog ?? []
  const kept = thoughts.filter((t) => {
    if (t && t.source === 'lookup' && isLookupFailureNote(t.text ?? '')) {
      changed = true
      return false
    }
    return true
  })
  if (kept.length !== thoughts.length) state.thoughtLog = kept
  if (isLookupFailureNote(state.thought ?? '')) {
    state.thought = ''
    state.thoughtAt = null
    changed = true
  }
  const discoveries = state.discoveries ?? []
  const keptDisc = discoveries.filter((d) => !isLookupFailureNote(d?.text ?? ''))
  if (keptDisc.length !== discoveries.length) {
    state.discoveries = keptDisc
    changed = true
  }
  const fix = (list: LookupRecord[]): void => {
    for (const rec of list) {
      if (!rec || rec.fallback || !isLookupFailureNote(rec.learned ?? '')) continue
      rec.fallback = true
      delete rec.topic
      delete rec.feeling
      rec.lines = []
      rec.learned = `I tried to look up ${rec.title || rec.address || 'that'} on the computer, but the page asked for a human check. I did not make up an answer.`
      changed = true
    }
  }
  fix((state.lookups ?? []) as LookupRecord[])
  const worldLookups = (state.world as unknown as { lookups?: LookupRecord[] } | undefined)?.lookups
  if (worldLookups) fix(worldLookups)
  return changed
}

/** Turn one fetched page of html into the record he keeps. */
export function lookupFromHtml(
  args: { at: string; text: string; html: string | null; finalUrl?: string } & LookupContext,
): LookupRecord {
  const plan = lookupPlan(args.text)
  if (!plan) {
    return {
      at: args.at,
      url: '',
      address: '',
      title: cleanLookupQuery(args.text) || 'that',
      lines: [],
      learned: 'I did not have a clear thing to look up, so I did not use the computer.',
      fallback: true,
    }
  }
  const finalSafe = args.finalUrl ? safeLookupUrl(args.finalUrl) : null
  const address = finalSafe || plan.url
  if (args.html == null || !String(args.html).trim()) {
    return fallbackLookup(args.at, args.text, address, 'the page did not answer', args)
  }
  const html = String(args.html).slice(0, MAX_HTML_CHARS)
  // A search page that answers with a bot check is not a result: say honestly
  // that the page could not be read and never turn its challenge words into
  // something he learned.
  if (
    plan.kind === 'search' &&
    /unfortunately,? bots use duckduckgo too|confirm this search was made by a human|select all squares containing|complete the following challenge/i.test(html)
  ) {
    return fallbackLookup(args.at, args.text, address, 'the page asked for a human check', args)
  }
  const parts = plan.kind === 'search' ? searchParts(html) : { lines: plainLines(html), snippets: [] as string[] }
  const lines = parts.lines
  if (!lines.length) return fallbackLookup(args.at, args.text, address, 'the page had no readable lines', args)
  const title = (plan.kind === 'wiki' ? wikiTitle(html) : '') || plan.topic
  // For a search page the snippet is what the page actually says, so prefer it
  // over the result title.
  const first =
    (plan.kind === 'search' ? parts.snippets[0] : '') ||
    lines.find((l) => l.replace(/\s+/g, ' ').trim().length >= 28) ||
    lines[0]
  const topic = plainTopicName(args.topic ?? '') || topicFromLookup(plan.topic) || READ_TOPIC
  const feeling = args.feeling ?? 'wonder'
  const question = String(args.question ?? '').replace(/\s+/g, ' ').trim()
  const learned = noteForLearned(plan.topic, first, question, feeling)
  return {
    at: args.at,
    url: address,
    address,
    title,
    lines,
    learned,
    topic,
    feeling,
    ...(question ? { question } : {}),
    ...(args.fromWonder ? { fromWonder: args.fromWonder } : {}),
    ...(args.fromTopic ? { fromTopic: args.fromTopic } : {}),
  }
}

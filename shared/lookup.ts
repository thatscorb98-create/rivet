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
import { plainTopicName, topicFromNote, READ_TOPIC, isLookupFailureNote } from './thought-topics'

import { spawnSync } from 'node:child_process'

export type LookupFetchResult = { text: string | null; status: number | null; bytes: number }

/** The User-Agent sent with every safe read-only fetch. */
export const LOOKUP_USER_AGENT = 'RivetLookup/1.0 (read only; shared cafe computer; piece 82)'

/** One read-only page fetch for the internet cafe computer. Six seconds at most. */
export function lookupFetchPage(url: string): LookupFetchResult {
  const safe = safeLookupUrl(url)
  if (!safe) return { text: null, status: null, bytes: 0 }
  try {
    const marker = '\n__RIVET_HTTP__'
    const out = spawnSync(
      'curl',
      ['-sS', '-L', '--max-time', '6', '--max-filesize', '240000', '--proto', '=https', '--max-redirs', '2', '-A', LOOKUP_USER_AGENT, '-w', `${marker}%{http_code}`, safe],
      { encoding: 'utf8', timeout: 8000, maxBuffer: 300000 },
    )
    const raw = typeof out.stdout === 'string' ? out.stdout : ''
    const at = raw.lastIndexOf(marker)
    const body = at >= 0 ? raw.slice(0, at) : raw
    const code = at >= 0 ? Number(raw.slice(at + marker.length).trim()) : NaN
    const status = Number.isFinite(code) && code > 0 ? code : null
    const bytes = Buffer.byteLength(body, 'utf8')
    if (out.status !== 0 || !body.trim()) return { text: null, status, bytes }
    return { text: body, status, bytes }
  } catch {
    return { text: null, status: null, bytes: 0 }
  }
}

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
  /** the http status of the page read, when it was fetched */
  httpStatus?: number | null
  /** the byte count of the page body that was read */
  bytes?: number
}

export type LookupContext = {
  question?: string
  topic?: string
  feeling?: Feeling
  fromWonder?: { id?: string; at?: string; what?: string }
  fromTopic?: string
  httpStatus?: number | null
  bytes?: number
}

export type SearchLink = { title: string; snippet: string; url: string }

/** The safe, non-shop result links from a search page, in page order. */
export function searchResultLinks(html: string): SearchLink[] {
  const out: SearchLink[] = []
  for (const r of searchResults(String(html ?? ''))) {
    if (r.ad || r.shop || isShopResult(r.title, r.snippet, r.href)) continue
    const url = safeLookupUrl(destinationOf(r.href))
    if (!url) continue
    out.push({ title: r.title, snippet: r.snippet, url })
  }
  return out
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

/** One search result in page order, with its own title, link and snippet. */
type SearchResult = {
  title: string
  snippet: string
  href: string
  host: string
  ad: boolean
  shop: boolean
}

const SHOP_HOSTS = [
  'zillow.com',
  'etsy.com',
  'amazon.',
  'ebay.',
  'walmart.',
  'homedepot.com',
  'lowes.com',
  'target.com',
  'wayfair.com',
  'aliexpress.com',
  'temu.com',
  'shein.com',
  'shopify.com',
]

const REFERENCE_HOSTS = [
  'wikipedia.org',
  'wikimedia.org',
  'britannica.com',
  'nationalgeographic.com',
  'smithsonianmag.com',
  'loc.gov',
  'nasa.gov',
  'noaa.gov',
  'usgs.gov',
  'nps.gov',
]

const NEWS_HOSTS = [
  'bbc.co.uk',
  'bbc.com',
  'npr.org',
  'reuters.com',
  'apnews.com',
  'theguardian.com',
  'nytimes.com',
  'sciencenews.org',
  'nature.com',
  'science.org',
]

function destinationOf(href: string): string {
  const raw = String(href ?? '').trim()
  if (!raw || raw === '#') return ''
  try {
    const withScheme = raw.startsWith('//') ? `https:${raw}` : raw
    const u = new URL(withScheme, 'https://duckduckgo.com')
    const uddg = u.searchParams.get('uddg')
    if (uddg) return uddg
    return /^https?:/i.test(u.protocol) ? u.toString() : ''
  } catch {
    return ''
  }
}

function hostOf(href: string): string {
  const dest = destinationOf(href)
  if (!dest) return ''
  try {
    return new URL(dest).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return ''
  }
}

/** True for a store listing, an advert, a buying guide, or a price/shipping line, not an answer. */
export function isShopResult(title: string, snippet: string, href = ''): boolean {
  const host = hostOf(href)
  if (host && SHOP_HOSTS.some((h) => host === h || host.endsWith(`.${h}`) || (h.endsWith('.') && host.includes(h)) || (h.includes('.') && host.endsWith(h))))
    return true
  const text = `${title ?? ''} ${snippet ?? ''}`.toLowerCase()
  if (!text.trim()) return false
  if (/\bfor sale\b|\bhobby supply\b|\bto furnish\b|\bthe perfect\b[^.]{0,50}\bto furnish\b/.test(text)) return true
  if (/\b(?:free shipping|shipping|delivery|in stock|add to cart|add to basket|buy now|buy online|shop now|shop online|order now|checkout|coupon|discount|clearance|for rent)\b/.test(text)) return true
  if (/[$£€]\s?\d|\b(?:usd|eur|gbp)\s?\d/.test(text)) return true
  if (/\b(?:zillow|etsy|amazon|ebay|walmart|home depot|lowe'?s|wayfair|aliexpress|temu|shein)\b/.test(text)) return true
  // Buying guides and shop pages often use keywords without a price or cart.
  if (/\b(?:buying guide|complete guide to choosing|guide to choosing|how to choose|what to buy|which to buy|best [^.]{0,45} to buy|product review|review of)\b/.test(text)) return true
  if (/\b(?:art supplies|office supplies|craft supplies|hobby supplies|art supply store|supplies store)\b/.test(text)) return true
  return false
}

/** Question-like lookups should get an encyclopedia page, not a shop, name or prop page. */
function isWonderLookup(question: string, query: string): boolean {
  const line = String(question || query || '').replace(/\s+/g, ' ').trim()
  return /^(?:what|how|why|who|where|when|which)\b/i.test(line)
}

function isDisambiguationPage(title: string, body: string): boolean {
  const text = `${title ?? ''} ${body ?? ''}`
  return /\(disambiguation\)/i.test(title ?? '') || /\bmay refer to\b/i.test(text) || /\bdisambiguation\b/i.test(text) || /\blook up\b[^.]{0,90}\bin wiktionary\b/i.test(text)
}

function isSurnamePage(title: string, body: string): boolean {
  return /\(surname\)/i.test(title ?? '') || /\bis (?:an?|the) [a-z'-]*(?:\s+[a-z'-]+){0,2}\s+(?:surname|family name)\b/i.test(body ?? '') || /\bis a (?:surname|family name)\b/i.test(body ?? '')
}

function isFictionCharacterPage(title: string, body: string): boolean {
  return /\(character\)/i.test(title ?? '') || /\bfictional character\b|\bis a character in\b|\bcharacter (?:in|from) (?:the )?(?:novel|film|movie|series|game|anime|manga|book)\b/i.test(body ?? '')
}

function isSkippedPage(title: string, body: string, question: string, query: string): boolean {
  if (isDisambiguationPage(title, body)) return true
  if (!isWonderLookup(question, query)) return false
  const wanted = `${question ?? ''} ${query ?? ''}`.toLowerCase()
  if (!/\b(?:surname|family name)\b/.test(wanted) && isSurnamePage(title, body)) return true
  if (!/\b(?:character|fictional|fiction|novel|film|movie|series|game|anime|manga|book|story)\b/.test(wanted) && isFictionCharacterPage(title, body)) return true
  return false
}

const FIT_STOP = new Set(
  (
    'a an the and or but if then than so as of in on at to from by with without into onto about for over under near up down out off through across after before during while ' +
    'is are was were be been being am do does did doing done have has had having will would shall should can could may might must ' +
    'what which who whom whose why how when where this that these those it its he she they them we us you your my our their his her me him i ' +
    'not no yes just only also very more most some any all each every other another such own same new old one two three four five six seven eight nine ten first second third fourth few many much again once now today tonight yesterday tomorrow ' +
    'know knows knew known think thinks thought feel feels felt seem seems seemed look looks looked like really actually naturally simply maybe perhaps still even ever never always ' +
    'http https www com org net html wiki wikipedia'
  ).split(/\s+/),
)

const IRREGULAR_STEMS: Record<string, string> = {
  leaves: 'leaf',
  lives: 'life',
  wolves: 'wolf',
  knives: 'knife',
  colour: 'color',
  colours: 'color',
  grey: 'gray',
}

function fitStem(word: string): string {
  let s = String(word ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  if (!s) return ''
  if (IRREGULAR_STEMS[s]) return IRREGULAR_STEMS[s]
  if (s.endsWith('ies') && s.length > 4) s = `${s.slice(0, -3)}y`
  else if (/(?:ches|shes|xes|zes)$/.test(s) && s.length > 4) s = s.slice(0, -2)
  else if (s.endsWith('sses') && s.length > 5) s = s.slice(0, -2)
  else if (s.endsWith('s') && !s.endsWith('ss') && s.length > 3) s = s.slice(0, -1)
  if (s.endsWith('ing') && s.length > 5) {
    s = s.slice(0, -3)
    if (/([^aeiou])\1$/.test(s)) s = s.slice(0, -1)
  } else if (s.endsWith('ed') && s.length > 4) {
    s = s.slice(0, -2)
    if (/([^aeiou])\1$/.test(s)) s = s.slice(0, -1)
  }
  return s
}

function fitTerms(text: string): string[] {
  const out: string[] = []
  const raw = String(text ?? '')
    .toLowerCase()
    .replace(/[\u2019']s\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  for (const word of raw.split(/\s+/)) {
    if (!word || word.length < 3 || FIT_STOP.has(word)) continue
    const stem = fitStem(word)
    if (!stem || stem.length < 3 || FIT_STOP.has(stem)) continue
    if (!out.includes(stem)) out.push(stem)
    // tool and medium words that name the same subject: a brush question fits
    // the Painting page through paint, and watercolour through water and paint
    const kin = stem === 'brush' || stem === 'bristle' ? ['paint'] : stem === 'watercolor' || stem === 'watercolour' ? ['water', 'paint'] : []
    for (const k of kin) if (!out.includes(k)) out.push(k)
  }
  return out
}

function fitTermMatches(a: string, b: string): boolean {
  if (a === b) return true
  return a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a))
}

function fitOverlap(a: string[], b: string[]): boolean {
  return a.some((x) => b.some((y) => fitTermMatches(x, y)))
}

function subjectOfQuery(query: string): string {
  const raw = String(query ?? '').trim()
  if (!raw) return ''
  if (/^https?:\/\//i.test(raw) || ADDRESS.test(raw)) {
    try {
      const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
      const seg = u.pathname.split('/').filter(Boolean).pop() ?? ''
      const param = u.searchParams.get('srsearch') ?? u.searchParams.get('q') ?? ''
      return `${decodeURIComponent(seg).replace(/[_+]/g, ' ')} ${param}`.trim()
    } catch {
      // fall through to the raw words
    }
  }
  return raw
}

/**
 * True when the page title and first lines are about the same subject as the
 * question and can inform it. A page that shares no subject word with the
 * question is not a fit, even when a search engine matched one stray word.
 */
export function lookupPageFits(title: string, firstLines: string, question: string, query: string): boolean {
  const cleanTitle = String(title ?? '').replace(/\s*(?:[-|\u2013])\s*Wikipedia.*$/i, '').trim()
  if (isSkippedPage(title, firstLines, question, query)) return false
  const targetText = String(question ?? '').trim() || subjectOfQuery(query)
  const target = fitTerms(targetText)
  if (!target.length) return true
  const titleTerms = fitTerms(cleanTitle)
  const bodyTerms = fitTerms(`${firstLines ?? ''}`)
  if (!titleTerms.length || !bodyTerms.length) return false
  return fitOverlap(target, titleTerms) && fitOverlap(target, bodyTerms)
}

function looksLikeAdHref(href: string): boolean {
  return /\/y\.js\?|ad_domain=|ad_provider=/i.test(String(href ?? ''))
}

/** Search results in page order: each title paired with its own snippet and link. */
function searchResults(html: string): SearchResult[] {
  const src = String(html ?? '')
  const results: SearchResult[] = []
  let current: SearchResult | null = null
  let blockAd = false
  const token =
    /<div[^>]*class="([^"]*)"[^>]*>|<a[^>]*class="([^"]*(?:result__a|result__snippet)[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi
  for (const m of src.matchAll(token)) {
    if (m[1] !== undefined) {
      const cls = m[1]
      if (/\bresults?_links\b|\bresult\b/i.test(cls) && !/result__/.test(cls)) {
        blockAd = /result--ad|result-ad|results_links--ad/i.test(cls)
      }
      continue
    }
    const cls = String(m[2] ?? '').toLowerCase()
    const text = tidyLine(m[3])
    const hrefMatch = m[0].match(/href="([^"]*)"/i) || m[0].match(/href='([^']*)'/i)
    const href = hrefMatch ? hrefMatch[1].replace(/&amp;/g, '&') : ''
    if (cls.includes('result__a')) {
      if (!text || text.length < 8) continue
      const host = hostOf(href)
      const ad = blockAd || looksLikeAdHref(href) || /\b(?:ad|sponsored)\b/i.test(cls)
      current = {
        title: text,
        snippet: '',
        href,
        host,
        ad,
        shop: isShopResult(text, '', href),
      }
      results.push(current)
    } else if (cls.includes('result__snippet') && current && !current.snippet && text && !SKIP.test(text)) {
      current.snippet = text
      if (isShopResult(current.title, text, current.href)) current.shop = true
    }
  }
  return results
}

function queryWords(query: string): string[] {
  return String(query ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'with', 'what', 'why', 'how', 'does', 'are', 'from', 'into', 'that', 'this', 'about', 'when', 'where', 'who', 'which'].includes(w))
}

/** Pick the best result that fits the question, skipping ads, shops and misfits. */
function pickSearchAnswer(results: SearchResult[], query: string, question = ''): SearchResult | null {
  const words = queryWords(query)
  const wondering = isWonderLookup(question, query)
  const useful = results
    .filter((r) => !r.ad && !r.shop && (r.snippet || r.title) && !isShopResult(r.title, r.snippet, r.href))
    .filter((r) => !isSkippedPage(r.title, r.snippet || r.title, question || query, query))
  if (!useful.length) return null
  const scored = useful.map((r, index) => {
    let score = 0
    const host = r.host
    const text = `${r.title} ${r.snippet}`.toLowerCase()
    const referenceHost = Boolean(host && REFERENCE_HOSTS.some((h) => host === h || host.endsWith(`.${h}`)))
    if (referenceHost) score += 6
    else if (host && (host.endsWith('.gov') || host.endsWith('.edu') || host.includes('.gov.') || host.includes('.edu.'))) score += 4
    else if (host && NEWS_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) score += 3
    if (/\bwikipedia\b|\bencyclopedia\b|\bbritannica\b/i.test(r.title)) score += 3
    if (wondering && (referenceHost || /\bwikipedia\b|\bencyclopedia\b|\bbritannica\b/i.test(r.title))) score += 3
    if (r.snippet.length >= 50) score += 1
    if (r.snippet.length >= 100) score += 1
    if (!r.snippet) score -= 2
    for (const w of words) if (text.includes(w)) score += 1
    return { r, index, score }
  })
  scored.sort((a, b) => b.score - a.score || a.index - b.index)
  for (const { r } of scored) {
    if (lookupPageFits(r.title, r.snippet || r.title, question || query, query)) return r
  }
  return null
}

function wikiTitle(html: string): string {
  const m = String(html ?? '').match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (!m) return ''
  return tidyLine(m[1]).replace(/\s+-\s+Wikipedia.*$/i, '').trim()
}

/** Read the real title and a few plain lines from one fetched page of html. */
export function webpageText(html: string | null): { title: string; lines: string[] } {
  const raw = String(html ?? '')
  if (!raw.trim()) return { title: '', lines: [] }
  // A plain JSON summary from the public Wikipedia API is a real page too.
  if (raw.trim().startsWith('{')) {
    try {
      const j = JSON.parse(raw) as { title?: unknown; extract?: unknown }
      if (typeof j?.extract === 'string' && j.extract.trim()) {
        const lines = String(j.extract)
          .split(/\n+/)
          .map((x) => tidyLine(x))
          .filter((x) => x.length >= 28)
          .slice(0, MAX_LINES)
        if (lines.length) return { title: tidyLine(String(j.title ?? '')), lines }
      }
    } catch {
      // not JSON: fall through to plain page text
    }
  }
  const title = wikiTitle(raw)
  const lines = plainLines(raw.slice(0, MAX_HTML_CHARS)).slice(0, MAX_LINES)
  return { title, lines }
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
    ...(ctx.httpStatus !== undefined ? { httpStatus: ctx.httpStatus } : {}),
    ...(typeof ctx.bytes === 'number' ? { bytes: ctx.bytes } : {}),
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
  const badTexts = new Set<string>()
  const badTitles = new Set<string>()
  const badAt = new Set<string>()
  const clean = (v: unknown): string => String(v ?? '').replace(/\s+/g, ' ').trim()
  const fitTargetOf = (rec: LookupRecord): string =>
    clean(rec.question) || clean(rec.fromWonder?.what) || clean(rec.topic) || ''
  const markMisfit = (rec: LookupRecord): void => {
    if (!rec) return
    const target = fitTargetOf(rec)
    if (!target) return
    const title = clean(rec.title)
    const body = (rec.lines ?? []).join(' ')
    const failedNote = isLookupFailureNote(rec.learned ?? '')
    const misfit = rec.fallback
      ? Boolean(title) && title.toLowerCase() !== target.toLowerCase() && !lookupPageFits(title, title, target, target)
      : !failedNote && !lookupPageFits(title, body, target, target)
    if (!misfit) return
    const old = clean(rec.learned)
    if (old) badTexts.add(old)
    if (title) badTitles.add(title.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim())
    if (rec.at) badAt.add(rec.at)
    rec.fallback = true
    delete rec.topic
    delete rec.feeling
    if (rec.lines?.length) rec.lines = []
    rec.title = target
    rec.learned = `I tried to look up ${target} on the computer, but the page did not fit the question. I found nothing useful to read. I did not make up an answer.`
    changed = true
  }
  const fix = (list: LookupRecord[]): void => {
    for (const rec of list) {
      if (!rec) continue
      markMisfit(rec)
      const failed = Boolean(rec.fallback) || isLookupFailureNote(rec.learned ?? '')
      if (!failed) continue
      let recChanged = false
      if (!rec.fallback) {
        rec.fallback = true
        recChanged = true
      }
      if (rec.topic) {
        delete rec.topic
        recChanged = true
      }
      if (rec.feeling) {
        delete rec.feeling
        recChanged = true
      }
      if (rec.lines?.length) {
        rec.lines = []
        recChanged = true
      }
      // old failed lines bolted a feeling onto the failure and used wording
      // that reads like a learned fact; keep one plain honest failure line
      const old = rec.learned ?? ''
      if (/it left me feeling/i.test(old) || /gave me nothing i could read/i.test(old)) {
        const why = /unfortunately,? bots use duckduckgo too|confirm this search|select all squares|human check/i.test(old)
          ? ' (the page asked for a human check)'
          : ''
        rec.learned = `I tried to look up ${rec.title || rec.address || 'that'} on the computer, but I found nothing useful to read${why}. I did not make up an answer.`
        recChanged = true
      }
      if (recChanged) changed = true
    }
  }
  fix((state.lookups ?? []) as LookupRecord[])
  const worldLookups = (state.world as unknown as { lookups?: LookupRecord[] } | undefined)?.lookups
  if (worldLookups) fix(worldLookups)
  const trace = (state as unknown as { trace?: { at?: string; action?: string; refused?: boolean; why?: string }[] }).trace
  if (trace?.length && badAt.size) {
    for (const t of trace) {
      if (t && t.action === 'lookup' && t.at && badAt.has(t.at) && !t.refused) {
        t.refused = true
        t.why = 'lookup miss: the page did not fit the question'
        changed = true
      }
    }
  }
  const thoughts = state.thoughtLog ?? []
  const kept = thoughts.filter((t) => {
    const text = clean(t?.text)
    if (t && (isLookupFailureNote(text) || (t.source === 'lookup' && badTexts.has(text)))) {
      changed = true
      return false
    }
    return true
  })
  if (kept.length !== thoughts.length) state.thoughtLog = kept
  if (isLookupFailureNote(state.thought ?? '') || badTexts.has(clean(state.thought))) {
    state.thought = ''
    state.thoughtAt = null
    changed = true
  }
  const discoveries = state.discoveries ?? []
  const keptDisc = discoveries.filter((d) => {
    const text = clean(d?.text)
    if (isLookupFailureNote(text)) return false
    if (/^looked up .*on the computer and read:/i.test(text)) {
      const low = text.toLowerCase()
      for (const title of badTitles) if (title && low.includes(title)) return false
    }
    return true
  })
  if (keptDisc.length !== discoveries.length) {
    state.discoveries = keptDisc
    changed = true
  }
  return changed
}

/** True when a live search page is empty or asks for a human check, so it gave no result. */
export function searchNeedsReference(html: string | null): boolean {
  const page = String(html ?? '')
  if (!page.trim()) return true
  return /unfortunately,? bots use duckduckgo too|confirm this search was made by a human|select all squares containing|complete the following challenge/i.test(
    page,
  )
}

/**
 * Turn one fetched result page into the record he keeps.
 *
 * When the page gives lines, they are kept whatever the search result said:
 * a real page that answered with text is never called "none of the results
 * fit". The page title is kept when it was read, never replaced by the
 * question. An empty read stays an honest fallback with the status and bytes.
 */
export function lookupFromFetchedPage(
  args: {
    at: string
    text: string
    html: string | null
    finalUrl?: string
    resultTitle?: string
  } & LookupContext,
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
      ...(args.httpStatus !== undefined ? { httpStatus: args.httpStatus } : {}),
      ...(typeof args.bytes === 'number' ? { bytes: args.bytes } : {}),
      fallback: true,
    }
  }
  const address = (args.finalUrl ? safeLookupUrl(args.finalUrl) : null) || plan.url
  const question = String(args.question ?? '').replace(/\s+/g, ' ').trim()
  const pageTitle = args.html ? wikiTitle(args.html) : ''
  const readTitle = pageTitle || String(args.resultTitle ?? '').trim()
  const html = args.html == null ? '' : String(args.html).slice(0, MAX_HTML_CHARS)
  if (!html.trim() || /class="[^"]*result__a/i.test(html)) {
    const rec = fallbackLookup(args.at, args.text, address, 'the result page did not answer', args)
    if (readTitle && readTitle.toLowerCase() !== plan.query.toLowerCase()) rec.title = readTitle
    return rec
  }
  const lines = plainLines(html).slice(0, MAX_LINES)
  if (!lines.length) {
    const rec = fallbackLookup(args.at, args.text, address, 'the result page had no readable lines', args)
    if (readTitle && readTitle.toLowerCase() !== plan.query.toLowerCase()) rec.title = readTitle
    return rec
  }
  const title = readTitle || plan.topic
  const first = lines.find((l) => l.replace(/\s+/g, ' ').trim().length >= 28) || lines[0]
  const topic = plainTopicName(args.topic ?? '') || topicFromNote(question, first, plan.topic, title) || READ_TOPIC
  const feeling = args.feeling ?? 'wonder'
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
    ...(args.httpStatus !== undefined ? { httpStatus: args.httpStatus } : {}),
    ...(typeof args.bytes === 'number' ? { bytes: args.bytes } : {}),
  }
}

/** A one-page read-only Wikipedia search for a plain topic, on the allowlist. */
export function wikiSearchUrl(query: string): string {
  const q = cleanLookupQuery(query) || String(query ?? '').replace(/\s+/g, ' ').trim()
  return `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&srlimit=5`
}

/** Turn Wikipedia's search JSON into the same plain result shape the search parser reads. */
export function wikiSearchHtmlFromJson(body: string | null): string {
  try {
    const j = JSON.parse(String(body ?? ''))
    const rows = j?.query?.search
    if (!Array.isArray(rows)) return ''
    const esc = (s: string): string =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    const out: string[] = []
    for (const r of rows.slice(0, 5)) {
      const title = tidyLine(String(r?.title ?? ''))
      const snippet = tidyLine(String(r?.snippet ?? ''))
      if (!title || !snippet) continue
      const href = `https://en.wikipedia.org/?curid=${encodeURIComponent(String(r?.pageid ?? ''))}`
      out.push(
        `<div class="result"><a class="result__a" href="${esc(href)}">${esc(title)} - Wikipedia</a><a class="result__snippet">${esc(snippet)}</a></div>`,
      )
    }
    return out.join('')
  } catch {
    return ''
  }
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
  const info = (rec: LookupRecord): LookupRecord => ({
    ...rec,
    ...(args.httpStatus !== undefined ? { httpStatus: args.httpStatus } : {}),
    ...(typeof args.bytes === 'number' ? { bytes: args.bytes } : {}),
  })
  if (args.html == null || !String(args.html).trim()) {
    return info(fallbackLookup(args.at, args.text, address, 'the page did not answer', args))
  }
  const html = String(args.html).slice(0, MAX_HTML_CHARS)
  // A search page that answers with a bot check is not a result: say honestly
  // that the page could not be read and never turn its challenge words into
  // something he learned.
  if (
    plan.kind === 'search' &&
    /unfortunately,? bots use duckduckgo too|confirm this search was made by a human|select all squares containing|complete the following challenge/i.test(html)
  ) {
    return info(fallbackLookup(args.at, args.text, address, 'the page asked for a human check', args))
  }
  const withInfo = (rec: LookupRecord): LookupRecord => ({
    ...rec,
    ...(args.httpStatus !== undefined ? { httpStatus: args.httpStatus } : {}),
    ...(typeof args.bytes === 'number' ? { bytes: args.bytes } : {}),
  })
  let lines: string[] = []
  let first = ''
  let title = plan.topic
  const question = String(args.question ?? '').replace(/\s+/g, ' ').trim()
  if (plan.kind === 'search') {
    const results = searchResults(html)
    if (!results.length) return withInfo(fallbackLookup(args.at, args.text, address, 'the page had no readable results', args))
    const picked = pickSearchAnswer(results, plan.query, question)
    if (!picked) {
      const onlyShopsOrAds = results.every((r) => r.ad || r.shop)
      return withInfo(
        fallbackLookup(
          args.at,
          args.text,
          address,
          onlyShopsOrAds ? 'the results were only shops or ads' : 'none of the results fit the question',
          args,
        ),
      )
    }
    if (!lookupPageFits(picked.title, picked.snippet || picked.title, question || plan.query, plan.query))
      return withInfo(fallbackLookup(args.at, args.text, address, 'none of the results fit the question', args))
    lines = [picked.title, picked.snippet].filter(Boolean).slice(0, MAX_LINES)
    first = picked.snippet || picked.title
    title = picked.title || plan.topic
  } else {
    const readTitle = wikiTitle(html)
    lines = plainLines(html).slice(0, MAX_LINES)
    if (!lines.length) {
      const rec = fallbackLookup(args.at, args.text, address, 'the page had no readable lines', args)
      if (readTitle) rec.title = readTitle
      return withInfo(rec)
    }
    title = readTitle || plan.topic
    first = lines.find((l) => l.replace(/\s+/g, ' ').trim().length >= 28) || lines[0]
    if (!lookupPageFits(title, lines.slice(0, 2).join(' ') || first, question || plan.query, plan.query)) {
      const rec = fallbackLookup(args.at, args.text, address, 'the page did not fit the question', args)
      if (readTitle) rec.title = readTitle
      return withInfo(rec)
    }
  }
  const topic = plainTopicName(args.topic ?? '') || topicFromNote(question, first, plan.topic, title) || READ_TOPIC
  const feeling = args.feeling ?? 'wonder'
  const learned = noteForLearned(plan.topic, first, question, feeling)
  return withInfo({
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
  })
}

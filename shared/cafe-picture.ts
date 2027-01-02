/**
 * The internet cafe picture: the public page Rivet already looked up, and the
 * real photograph that page shows. The cafe stores the image address. It does
 * not keep the image bytes in his file.
 */

import type { LookupRecord } from './lookup'
import type { CreatureState } from './types'

export type CafePicture = NonNullable<CreatureState['cafePicture']>

const clean = (value: unknown, max = 160): string =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

const SKIP_IMAGE = /lock-|icon|logo|wiki\.svg|commons-logo|edit-icon|folder|ambox|question_book|padlock/i

/** A Wikipedia page title taken from a lookup title or address. */
export function wikiTitleOf(lookup: Pick<LookupRecord, 'title' | 'url' | 'address'> | null | undefined): string {
  const title = clean(lookup?.title, 80).replace(/\s+-\s+Wikipedia$/i, '')
  if (title) return title
  const raw = String(lookup?.url || lookup?.address || '')
  try {
    const u = new URL(raw)
    const wiki = u.pathname.match(/\/wiki\/([^/]+)/)
    if (wiki) return decodeURIComponent(wiki[1]).replace(/_/g, ' ')
    const cur = u.searchParams.get('curid')
    if (cur) return ''
  } catch {
    // a lookup with no usable address keeps the title alone
  }
  return ''
}

/** The public page the cafe can read for this lookup. */
export function cafePageUrl(lookup: Pick<LookupRecord, 'title' | 'url' | 'address'> | null | undefined): string {
  const title = wikiTitleOf(lookup)
  if (title) return `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`
  const raw = String(lookup?.url || lookup?.address || '')
  try {
    const u = new URL(raw)
    if (u.protocol === 'https:' && /(^|\.)wikipedia\.org$/i.test(u.hostname)) return u.toString()
  } catch {
    // no page
  }
  return title ? `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}` : ''
}

const absWiki = (raw: string): string => {
  const src = String(raw ?? '')
    .replace(/&amp;/g, '&')
    .trim()
  if (!src) return ''
  if (src.startsWith('//')) return `https:${src}`
  if (src.startsWith('https://')) return src
  return ''
}

const allowedImage = (url: string): boolean => {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:') return false
    const host = u.hostname.toLowerCase()
    if (host !== 'upload.wikimedia.org' && host !== 'thumb.wikimedia.org') return false
    if (SKIP_IMAGE.test(u.pathname)) return false
    return /\.(jpe?g|png|gif|webp)(\?|$)/i.test(u.pathname) || /\/wikipedia\/commons\//i.test(u.pathname)
  } catch {
    return false
  }
}

/** The first real photograph on a Wikipedia page, as an https address. */
export function imageUrlFromWikiHtml(html: string): string {
  const text = String(html ?? '')
  const found: string[] = []
  const push = (raw: string) => {
    const url = absWiki(raw)
    if (url && allowedImage(url) && !found.includes(url)) found.push(url)
  }
  for (const m of text.matchAll(/src="([^"]+)"/gi)) push(m[1])
  for (const m of text.matchAll(/srcset="([^"]+)"/gi)) {
    const first = m[1].split(',')[0]?.trim().split(/\s+/)[0]
    if (first) push(first)
  }
  return found[0] ?? ''
}

/** A parse-API address the page can read, with CORS allowed. */
export function wikiParseUrl(title: string): string {
  const page = clean(title, 80)
  if (!page) return ''
  return `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=text&format=json&origin=*`
}

export function imageUrlFromParseJson(raw: unknown): string {
  const html = String((raw as { parse?: { text?: { '*'?: string } } } | null)?.parse?.text?.['*'] ?? '')
  return imageUrlFromWikiHtml(html)
}

export function lastLookupOf(state: CreatureState): LookupRecord | undefined {
  return [...(state.lookups ?? [])].reverse().find((row) => row && (row.title || row.learned || row.url))
}

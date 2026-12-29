/**
 * Piece 81 live-network proof: one real fetch through the same safe lookup
 * path the internet cafe computer uses. Prints the URL and HTTP status.
 *
 *   npx tsx scripts/p81-real-fetch.ts [safe-url]
 */
import { writeFileSync } from 'node:fs'
import { lookupFetchPage, safeLookupUrl, webpageText } from '../shared/lookup'

const raw = process.argv[2] || 'https://en.wikipedia.org/api/rest_v1/page/summary/Sidewalk'
const url = safeLookupUrl(raw)
if (!url) {
  console.log(JSON.stringify({ ok: false, url: raw, status: null, error: 'address is not on the safe read-only allowlist' }))
  process.exit(1)
}
const at = new Date().toISOString()
const got = lookupFetchPage(url)
const page = got.text ? webpageText(got.text) : { title: '', lines: [] }
const out = {
  ok: Boolean(got.text && got.status && got.status < 400 && page.lines.length),
  url,
  status: got.status,
  bytes: got.bytes,
  fetchedAt: at,
  title: page.title,
  excerpt: page.lines[0] || null,
  lines: page.lines,
  note: 'one real fetch through shared/lookup.ts lookupFetchPage, the same curl path with 6s timeout and safe allowlist used by the netcafe computer',
}
const dst = process.argv[3] || 'out/p81-real-fetch.json'
writeFileSync(dst, JSON.stringify(out, null, 2))
console.log(JSON.stringify(out, null, 2))
if (!out.ok) process.exit(1)

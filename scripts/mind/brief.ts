import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

/**
 * His own page, as one real file the person can open on a phone.
 *
 * The block prompt that used to live here is gone: the mind is a loop now
 * (`loop.ts`). What stays is the page, because a page he writes must be a file
 * in the site, not a line in a JSON file.
 */

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** A name for his page in the site, safe on any machine. */
export const slugOf = (title: string, at: Date): string => {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28)
  const stamp = at.toISOString().slice(2, 16).replace(/[-:T]/g, '')
  return `${base || 'page'}-${stamp}`
}

/** His own page, as one real file the person can open on his phone. */
export function pageHtml(title: string, text: string, when: string): string {
  const paras = text
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean)
    .map((p) => `      <p>${esc(p)}</p>`)
    .join('\n')
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(title)} · Rivet</title>
    <style>
      body { margin: 0; background: #0c1114; color: #e7e0d2; font: 17px/1.65 ui-serif, Georgia, serif; }
      main { max-width: 34rem; margin: 0 auto; padding: 48px 22px 64px; }
      h1 { font: 600 26px/1.2 ui-sans-serif, system-ui, sans-serif; letter-spacing: .01em; margin: 0 0 6px; }
      .when { color: #8a959a; font: 12px/1 ui-sans-serif, system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; margin-bottom: 26px; }
      p { margin: 0 0 16px; }
      footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #1e272b; color: #6f7a80; font: 13px/1.5 ui-sans-serif, system-ui, sans-serif; }
      a { color: #e8a765; }
    </style>
  </head>
  <body>
    <main>
      <h1>${esc(title)}</h1>
      <div class="when">${esc(when)}</div>
${paras}
      <footer>Written by Rivet, on his own, in a yard on a small island. <a href="../../">back to the yard</a></footer>
    </main>
  </body>
</html>
`
}

const PAGE_HREF = /^made\/[a-z0-9-]+\/index\.html$/

/** True only for a page address under made/ that cannot leave the site folder. */
export function madePageHrefOk(href: string): boolean {
  return PAGE_HREF.test(String(href ?? '').trim())
}

/**
 * Write any missing made page file from the words already stored in his state.
 *
 * A made page entry is a link the person can tap, so the file must exist in
 * the repo. This repairs a page whose file was never committed, from the exact
 * text in state. A link whose text is missing or cannot be written is removed
 * rather than left to a 404. Returns the number of changes made.
 */
export function repairMadePages(
  state: { made?: { kind?: string; title?: string; text?: string; href?: string; day?: number; at?: string }[] },
  madeDir: string,
): number {
  const list = Array.isArray(state.made) ? state.made : []
  let changed = 0
  for (const m of list) {
    if (!m || m.kind !== 'page' || typeof m.href !== 'string' || !m.href) continue
    if (!madePageHrefOk(m.href)) {
      delete m.href
      changed += 1
      continue
    }
    const file = resolve(madeDir, m.href.replace(/^made\//, ''))
    const text = String(m.text ?? '').trim()
    const title = String(m.title ?? '').trim()
    if (!text || !title) {
      delete m.href
      changed += 1
      continue
    }
    const at = Date.parse(String(m.at ?? ''))
    const local = Number.isFinite(at) ? new Date(at - 5 * 60 * 60_000) : null
    const when = local
      ? `day ${m.day ?? 0}, ${local.getUTCHours()}:${String(local.getUTCMinutes()).padStart(2, '0')}`
      : `day ${m.day ?? 0}`
    const html = pageHtml(title, text, when)
    if (existsSync(file)) {
      // A repaired page in state must also be the page the person can open.
      try {
        if (readFileSync(file, 'utf8') === html) continue
        writeFileSync(file, html, 'utf8')
        changed += 1
      } catch {
        continue
      }
      continue
    }
    try {
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, html, 'utf8')
      changed += 1
    } catch {
      delete m.href
      changed += 1
    }
  }
  return changed
}

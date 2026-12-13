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

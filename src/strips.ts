/**
 * Two quiet strips on the page, and both read his own file.
 *
 * 1. his five feelings, across the top of the mind panel: one flat bar each, the
 *    real value 0 to 1, and the word under it
 * 2. a plain count of the actions he has really taken, beside the line that says
 *    where he is and what he is doing
 *
 * His thought over the yard lives in `thought-strip.ts`; this module hands it
 * the line when it changes.
 *
 * Nothing here is invented, and nothing here is a second request for his file:
 * the yard and the mind panel already ask for `state/creature.json`, so this
 * module reads the answers the page already gets and repaints when one lands.
 * Nothing moves on its own.
 */

import { sayThought } from './thought-strip'

const FEELINGS = ['fullness', 'energy', 'wonder', 'joy', 'calm'] as const

/** the two places the page asks for his file: the yard, and the mind panel */
const STATE_LOOKS_LIKE = /creature\.json|(?:^|[?&])state=/

type Live = {
  thought?: string
  feelings?: Partial<Record<(typeof FEELINGS)[number], number>>
  /** his worker's tally of the acts he has really taken. An older file has none */
  actions?: number
}

const CSS = `
#feelRow {
  display: flex;
  gap: 6px;
  margin: 0 0 2px;
}
#feelRow .feelCell {
  flex: 1 1 0;
  min-width: 0;
  display: block;
}
#feelRow .feelVal {
  display: block;
  font: 600 10px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
  color: #cfd6d3;
}
#feelRow .feelBar {
  display: block;
  height: 3px;
  margin: 4px 0 3px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}
#feelRow .feelBar .u {
  display: block;
  height: 100%;
  width: 0;
  background: rgba(231, 224, 210, 0.72);
}
#feelRow .feelLab {
  display: block;
  font: 9px/1.2 ui-sans-serif, system-ui, sans-serif;
  color: #8a959a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.stripRow {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 10px;
  flex-wrap: wrap;
  min-width: 0;
}
.stripRow #line {
  flex: 1 1 60%;
  min-width: 0;
}
.actCount {
  font: 11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
  color: #8a959a;
  white-space: nowrap;
}
`

const pct = (v: number | undefined): string =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)).toFixed(2) : '—'

function addStyles(): void {
  if (document.getElementById('feelRowStyles')) return
  const el = document.createElement('style')
  el.id = 'feelRowStyles'
  el.textContent = CSS
  document.head.appendChild(el)
}

/** 1. the five feelings, one flat bar each, across the top of the mind panel */
function makeFeelRow(): Map<string, HTMLElement> {
  const cells = new Map<string, HTMLElement>()
  const brain = document.getElementById('brain')
  if (!brain) return cells
  const row = document.createElement('div')
  row.id = 'feelRow'
  row.setAttribute('role', 'group')
  row.setAttribute('aria-label', 'his five feelings, 0 to 1')
  for (const key of FEELINGS) {
    const cell = document.createElement('span')
    cell.className = 'feelCell'
    cell.dataset.strip = key
    const value = document.createElement('span')
    value.className = 'feelVal'
    value.textContent = '—'
    const track = document.createElement('span')
    track.className = 'feelBar'
    const fill = document.createElement('span')
    fill.className = 'u'
    track.appendChild(fill)
    const word = document.createElement('span')
    word.className = 'feelLab'
    word.textContent = key
    cell.append(value, track, word)
    row.appendChild(cell)
    cells.set(key, cell)
  }
  brain.insertBefore(row, brain.firstChild)
  return cells
}

/** 2. the count of the real actions, in the row of the line about his body */
function makeActCount(): HTMLElement | null {
  const line = document.getElementById('line')
  if (!line?.parentNode) return null
  const row = document.createElement('div')
  row.className = 'stripRow'
  line.parentNode.insertBefore(row, line)
  row.appendChild(line)
  const count = document.createElement('span')
  count.id = 'actCount'
  count.className = 'actCount'
  count.textContent = 'actions —'
  row.appendChild(count)
  return count
}

addStyles()
const feelCells = makeFeelRow()
const actCount = makeActCount()

/** Every value here comes from the file he really wrote. A gap stays a gap. */
function paint(file: Live): void {
  for (const key of FEELINGS) {
    const cell = feelCells.get(key)
    if (!cell) continue
    const value = file.feelings?.[key]
    const val = cell.querySelector('.feelVal')
    const fill = cell.querySelector('.u') as HTMLElement | null
    if (val) val.textContent = pct(value)
    if (fill) {
      fill.style.width =
        typeof value === 'number' && Number.isFinite(value)
          ? `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`
          : '0'
    }
  }
  if (actCount) {
    const n = file.actions
    actCount.textContent =
      typeof n === 'number' && Number.isFinite(n)
        ? `actions ${Math.round(n).toLocaleString('en-US')}`
        : 'actions —'
  }
  sayThought((file.thought ?? '').replace(/\s+/g, ' ').trim())
}

/*
 * The page already asks for his file, more than once. Rather than ask a third
 * time, this module watches the answers that come back and reads the one that
 * looks like his state. A response is never used up by the watch: it is cloned
 * first, so the yard and the mind panel still get their own copy.
 */
const fetchBefore = window.fetch.bind(window)
window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const res = await fetchBefore(input, init)
  try {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (res.ok && STATE_LOOKS_LIKE.test(url)) {
      void res
        .clone()
        .json()
        .then((file: Live) => {
          if (file && typeof file === 'object') paint(file)
        })
        .catch(() => undefined)
    }
  } catch {
    // a strip is not worth breaking a fetch for
  }
  return res
}

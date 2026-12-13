import type { CreatureState } from '../shared/types'

/**
 * What is happening, on the page.
 *
 * Every line here is a real event the worker wrote into his own file: what he
 * looked at, which model was asked, what he decided, what the world answered,
 * what he kept, what he means to do next. There is no typing animation and no
 * made-up reasoning: if the file has no event, the list says nothing yet.
 *
 * It also says, plainly, how old the last worker run is. With no worker the
 * clock on the wall still moves, and this line is the one that says he is not
 * being run.
 */

const STATE_URL = 'https://raw.githubusercontent.com/thatscorb98-create/rivet/main/state/creature.json'

type Event = { at: string; kind: string; text: string }
type Call = { at: string; model: string | null; ms: number; tokens: number; request: string; response: string }
type Live = CreatureState & { events?: Event[]; lastCall?: Call | null }

const KIND_WORD: Record<string, string> = {
  worker: 'worker',
  observe: 'saw',
  recall: 'remembered',
  decide: 'decided',
  validate: 'checked',
  act: 'did',
  result: 'the world said',
  memory: 'kept',
  intention: 'intending',
  model: 'asked',
  error: 'went wrong',
}

// his clock is New York time, the same as his file
const CLOCK = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/New_York',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const atClock = (iso?: string | null): string => {
  const t = iso ? Date.parse(iso) : NaN
  return Number.isFinite(t) ? CLOCK.format(new Date(t)) : '--:--'
}

const safe = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const set = (id: string, text: string): void => {
  const node = document.getElementById(id)
  if (node && node.textContent !== text) node.textContent = text
}

/** How old the last worker run is. Not decoration: it is the difference between alive and only drawn. */
function worker(s: Live | null): void {
  const node = document.getElementById('workerState')
  if (!node) return
  const wrote = s?.lastTick ? Date.parse(s.lastTick) : NaN
  if (!Number.isFinite(wrote)) {
    set('workerState', 'no worker has written to him yet')
    node.className = 'worker off'
    return
  }
  const sec = Math.max(0, Math.round((Date.now() - wrote) / 1000))
  const min = Math.round(sec / 60)
  const live = sec < 720
  set(
    'workerState',
    live
      ? sec < 120
        ? `the worker wrote to him ${sec} s ago`
        : `the worker last ran ${min} min ago`
      : `no worker for ${min} min. The loop is not running; the clock is only a clock.`,
  )
  node.className = `worker ${live ? 'live' : 'off'}`
}

function stream(s: Live | null): void {
  const host = document.getElementById('stream')
  if (!host) return
  const events = [...(s?.events ?? [])].slice(-14).reverse()
  const html = events.length
    ? events
        .map(
          (e) =>
            `<li class="ev ${safe(e.kind)}"><span class="evWhen">${atClock(e.at)}</span><span class="evKind">${
              KIND_WORD[e.kind] ?? safe(e.kind)
            }</span><span class="evText">${safe(e.text)}</span></li>`,
        )
        .join('')
    : '<li class="none">nothing yet</li>'
  if (host.dataset.sig !== html) {
    host.dataset.sig = html
    host.innerHTML = html
  }
}

/** The last real model exchange, with nothing invented in it. */
function call(s: Live | null): void {
  const c = s?.lastCall
  set(
    'callMeta',
    c ? `${c.model ?? 'a model'} · ${c.ms} ms · ${c.tokens} tokens · ${atClock(c.at)}` : 'no call recorded yet',
  )
  const request = document.getElementById('callRequest')
  if (request && request.textContent !== (c?.request ?? '')) request.textContent = c?.request ?? ''
  const response = document.getElementById('callResponse')
  if (response && response.textContent !== (c?.response ?? '')) response.textContent = c?.response ?? ''
}

async function load(): Promise<Live | null> {
  const q = new URLSearchParams(location.search).get('state')
  const url = q || `${STATE_URL}?t=${Date.now()}`
  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return null
    return (await res.json()) as Live
  } catch {
    return null
  }
}

let live: Live | null = null

async function refresh(): Promise<void> {
  const next = await load()
  if (next) live = next
  worker(live)
  stream(live)
  call(live)
}

void refresh()
setInterval(refresh, 20_000)
// the age of the last run moves every second, even when the file has not changed
setInterval(() => worker(live), 1_000)

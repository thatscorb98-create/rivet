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
type Live = CreatureState & { events?: Event[]; lastCall?: Call | null; calls?: Call[] }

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
  // his file keeps the last four. An older file has only the one.
  const list: Call[] = s?.calls?.length ? s.calls : s?.lastCall ? [s.lastCall] : []
  const shown = callPick >= 0 && callPick < list.length ? callPick : list.length - 1
  const c = list[shown]
  set(
    'callMeta',
    c
      ? `${c.model ?? 'a model'} · ${c.ms} ms · ${c.tokens} tokens · ${c.request.length} characters asked · ${atClock(c.at)}`
      : 'no call recorded yet',
  )
  const chips = document.getElementById('callList')
  if (chips) {
    const html = list
      .map(
        (x, i) =>
          `<button type="button" data-i="${i}" class="${i === shown ? 'on' : ''}">${atClock(x.at)} · ${safe(x.model ?? 'a model')}</button>`,
      )
      .join('')
    if (chips.dataset.sig !== html) {
      chips.dataset.sig = html
      chips.innerHTML = html
      for (const b of Array.from(chips.querySelectorAll('button'))) {
        b.addEventListener('click', () => {
          callPick = Number((b as HTMLElement).dataset.i ?? -1)
          call(live)
        })
      }
    }
  }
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
/** Which of the last four exchanges the person is looking at. -1 is the newest. */
let callPick = -1

/* ---------------------------------------------------------- the brain ring */

/**
 * One look at how his mind is working.
 *
 * The seven stages go round the ring in order. The stage he is in comes from the
 * newest event he really wrote (the same events the activity stream shows), and
 * a stage counts as passed when an event of this block already landed on it. A
 * value that is not in his file says so; nothing here is invented.
 *
 * Two small canvases and no animation loop: they are drawn when a stage or a
 * value changes, when the panel is opened, or when the phone is turned. The
 * frame the yard draws is not touched.
 */

type Mind = { current: number; passed: boolean[] }

const STAGES: { key: string; lines: string[]; from: string[] }[] = [
  { key: 'sensing', lines: ['sensing'], from: ['observe'] },
  { key: 'forming purpose', lines: ['forming', 'purpose'], from: ['worker', 'intention'] },
  { key: 'interpreting', lines: ['interpreting'], from: ['recall'] },
  { key: 'thinking', lines: ['thinking'], from: ['model'] },
  { key: 'evaluating', lines: ['evaluating'], from: ['validate'] },
  { key: 'deciding', lines: ['deciding'], from: ['decide'] },
  { key: 'acting', lines: ['acting'], from: ['act', 'result'] },
]

const HOT = '#e8a765'
const INK = '#e7e0d2'

const stageOf = (kind: string): number => STAGES.findIndex((s) => s.from.includes(kind))

/** The stage he is in, and the ones already behind him in this step. */
function mindOf(s: Live | null): Mind {
  const none: Mind = { current: -1, passed: STAGES.map(() => false) }
  if (!s) return none
  const events = s.events ?? []
  const last = events[events.length - 1]
  let current = last ? stageOf(last.kind) : -1
  // a call that is newer than the last event is him thinking, right now
  const callAt = s.lastCall?.at ? Date.parse(s.lastCall.at) : NaN
  if (Number.isFinite(callAt) && (!last || callAt > Date.parse(last.at))) current = 3
  if (current < 0) return none
  const since = s.plan?.startedAt ? Date.parse(s.plan.startedAt) : Number.NEGATIVE_INFINITY
  const passed = STAGES.map(
    (stage, i) => i < current && events.some((e) => Date.parse(e.at) >= since && stage.from.includes(e.kind)),
  )
  return { current, passed }
}

const percent = (n: unknown): string =>
  typeof n === 'number' && Number.isFinite(n) ? String(Math.round(Math.max(0, Math.min(1, n)) * 100)) : 'unknown'

const clip = (text: string, max: number): string => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

/** His own clock, the one the page shows: his hour plus the time since the write. */
function worldClock(s: Live): string {
  const wrote = s.lastTick ? Date.parse(s.lastTick) : NaN
  const since = Number.isFinite(wrote) ? Math.max(0, (Date.now() - wrote) / 3_600_000) : 0
  let hour = (s.hour ?? 0) + since
  let day = s.day
  while (hour >= 24) {
    hour -= 24
    day += 1
  }
  const hh = Math.floor(hour)
  const mm = Math.floor((hour - hh) * 60)
  return `day ${day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

/** Every value in the panel, read from his file. No number is filled in. */
function brainRows(s: Live | null): [string, string][] {
  if (!s) return [['state', 'not loaded yet']]
  const needs = s.needs ?? ({} as Record<string, number>)
  const f = s.feelings
  const low = (s as unknown as { lowDay?: { day: number; note: string } | null }).lowDay ?? null
  const plan = s.plan
  const intent = s.intention
  const kept = [...(s.memory ?? [])].slice(-1)[0]
  const journal = [...(s.journal ?? [])].slice(-1)[0]
  return [
    ['world time', worldClock(s)],
    ['purpose', plan?.goal ? `“${plan.goal}”` : 'no block yet'],
    [
      'intention',
      intent?.title ? `${intent.title} · ${intent.step} of ${intent.of}` : 'not in the middle of anything',
    ],
    ['energy', percent(s.energy)],
    [
      'needs',
      `rest ${percent(needs.rest)} · curiosity ${percent(needs.curiosity)} · company ${percent(
        needs.company,
      )} · making ${percent(needs.making)} · quiet ${percent(needs.quiet)}`,
    ],
    [
      'feelings',
      f ? `joy ${percent(f.joy)} · calm ${percent(f.calm)} · wonder ${percent(f.wonder)} · fullness ${percent(f.fullness)}` : 'not recorded',
    ],
    ['today', low && low.day === s.day ? `a low one · ${low.note}` : 'steady'],
    ['last kept', kept?.text ?? 'nothing kept yet'],
    ['journal', journal?.text ? clip(journal.text, 90) : 'nothing written yet'],
  ]
}

/** The model and the tokens of the last decision step, next to the ring. */
function callLine(s: Live | null): string {
  const call = s?.lastCall
  if (!call) return 'no call recorded yet'
  return `${call.model ?? 'model unknown'} · ${call.tokens} tokens · ${call.ms} ms · ${atClock(call.at)}`
}

function writeText(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, weight: string): void {
  g.fillStyle = color
  g.font = `${weight} ${size}px ui-sans-serif, system-ui, sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, x, y)
}

/** The ring: seven arcs in order, the lit one, the ones behind, the rest quiet. */
function drawRing(cv: HTMLCanvasElement, mind: Mind, small: boolean): void {
  const w = cv.clientWidth
  const h = cv.clientHeight
  if (!w || !h) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr)
    cv.height = Math.round(h * dpr)
  }
  const g = cv.getContext('2d')
  if (!g) return
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, w, h)
  const cx = w / 2
  const cy = h / 2
  const r = small ? Math.min(w, h) / 2 - 3 : Math.min(w / 2 - 34, h / 2 - 24)
  const thick = small ? 3 : 9
  const step = (Math.PI * 2) / STAGES.length
  for (let i = 0; i < STAGES.length; i++) {
    const mid = -Math.PI / 2 + step * i
    const on = i === mind.current
    const past = mind.passed[i]
    g.beginPath()
    g.arc(cx, cy, r, mid - step / 2 + 0.035, mid + step / 2 - 0.035)
    g.lineWidth = on ? thick + 2 : thick
    g.strokeStyle = on ? HOT : past ? 'rgba(232, 167, 101, 0.38)' : 'rgba(255, 255, 255, 0.09)'
    g.stroke()
    if (small) continue
    const lx = Math.max(42, Math.min(w - 42, cx + Math.cos(mid) * (r + 22)))
    const ly = cy + Math.sin(mid) * (r + 22)
    const lines = STAGES[i].lines
    const color = on ? HOT : past ? 'rgba(231, 224, 210, 0.66)' : 'rgba(231, 224, 210, 0.32)'
    lines.forEach((line, n) => {
      writeText(g, line, lx, ly + (n - (lines.length - 1) / 2) * 11, 9, color, on ? '700' : '500')
    })
  }
  if (small) return
  writeText(g, mind.current >= 0 ? STAGES[mind.current].key : 'no step recorded', cx, cy - 7, 13, mind.current >= 0 ? INK : 'rgba(231, 224, 210, 0.5)', '600')
  writeText(
    g,
    mind.current >= 0 ? `stage ${mind.current + 1} of ${STAGES.length}` : 'nothing written yet',
    cx,
    cy + 13,
    9,
    'rgba(231, 224, 210, 0.45)',
    '500',
  )
}

const brainPanel = document.getElementById('brain')
const brainButton = document.getElementById('brainBtn')
const brainMini = document.getElementById('brainMini') as HTMLCanvasElement | null
const brainRing = document.getElementById('brainRing') as HTMLCanvasElement | null

let brainOpen = false
let brainSig = ''

/** Draw only when the stage, a value, or the open state really changed. */
function paintBrain(): void {
  const mind = mindOf(live)
  const rows = brainRows(live)
  const call = callLine(live)
  const sig = `${mind.current}|${mind.passed.map((p) => (p ? 1 : 0)).join('')}|${brainOpen}|${call}|${rows
    .map((r) => r.join(':'))
    .join('|')}`
  if (sig === brainSig) return
  brainSig = sig
  set('brainStage', mind.current >= 0 ? STAGES[mind.current].key : 'mind')
  if (brainMini) drawRing(brainMini, mind, true)
  if (brainOpen && brainRing) drawRing(brainRing, mind, false)
  const host = document.getElementById('brainVals')
  if (host) {
    const html = rows
      .map(
        ([label, value]) =>
          `<div><dt>${safe(label)}</dt><dd${label === 'today' && value.startsWith('a low one') ? ' class="hot"' : ''}>${safe(value)}</dd></div>`,
      )
      .join('')
    if (host.dataset.sig !== html) {
      host.dataset.sig = html
      host.innerHTML = html
    }
  }
  set('brainCall', call)
}

function openBrain(open: boolean): void {
  brainOpen = open
  // one panel at a time: a tap on a thing in the yard closes this one
  if (open) window.dispatchEvent(new Event('rivet:brain'))
  if (brainPanel) {
    brainPanel.classList.toggle('open', open)
    brainPanel.setAttribute('aria-hidden', open ? 'false' : 'true')
  }
  brainButton?.setAttribute('aria-expanded', String(open))
  brainSig = ''
  paintBrain()
  // the canvas has a size only after the panel is laid out
  if (open)
    requestAnimationFrame(() => {
      brainSig = ''
      paintBrain()
    })
}

brainButton?.addEventListener('click', () => openBrain(!brainOpen))
document.getElementById('brainClose')?.addEventListener('click', () => openBrain(false))
window.addEventListener('rivet:inside', () => {
  if (brainOpen) openBrain(false)
})
window.addEventListener('resize', () => {
  if (!brainOpen) return
  brainSig = ''
  paintBrain()
})

async function refresh(): Promise<void> {
  const next = await load()
  if (next) live = next
  worker(live)
  stream(live)
  call(live)
  paintBrain()
}

void refresh()
setInterval(refresh, 20_000)
// the age of the last run moves every second, even when the file has not changed
setInterval(() => worker(live), 1_000)

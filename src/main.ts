import './style.css'
import * as THREE from 'three'
import { NEEDS, NEED_LABELS, WARDROBE, type CreatureState, type Need } from '../shared/types'
import { REPAIRS } from '../shared/house'
import { PLACES } from '../scripts/mind/manifest'
import { makeWorld } from './world'
import { makeFeed } from './feed'

/**
 * The page: reads the creature's own JSON, shows it, and asks GitHub for a
 * tick or an answer. It keeps no state of its own: the file is the truth.
 *
 * A wake is one request to the repository's own Actions, made from here. The
 * key for it is kept in this browser and never in a page file.
 */

const OWNER = 'thatscorb98-create'
const REPO = 'rivet'
const POLL_MS = 30_000
const API = `https://api.github.com/repos/${OWNER}/${REPO}/actions/workflows`

// His life is one file in the repository. Pages serves the page, the file comes
// from the repository itself, so a tick is visible without rebuilding the site.
const stateUrl = (): string => {
  const custom = new URLSearchParams(window.location.search).get('state')
  if (custom) return custom
  return `https://raw.githubusercontent.com/${OWNER}/${REPO}/main/state/creature.json`
}

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id)
  if (!el) throw new Error(`missing #${id}`)
  return el as T
}

const el = {
  mark: $('mark'),
  nick: $('nick'),
  when: $('when'),
  doing: $('doing'),
  planLeft: $('plan-left'),
  planGoal: $('plan-goal'),
  planSteps: $('plan-steps'),
  planNote: $('plan-note'),
  bubble: $('bubble'),
  bubbleText: $('bubble-text'),
  needs: $('needs'),
  worn: $('worn'),
  chips: $('chips'),
  houseCount: $('house-count'),
  houseToggle: $<HTMLButtonElement>('house-toggle'),
  housePanel: $('house-panel'),
  goalLine: $('goal-line'),
  wishList: $('wish-list'),
  journalList: $('journal-list'),
  feed: $<HTMLButtonElement>('feed'),
  nowLine: $('now-line'),
  lastLine: $('last-line'),
  blockLine: $('block-line'),
  afterLine: $('after-line'),
  doneList: $('done-list'),
  repairList: $('repair-list'),
  composer: $<HTMLFormElement>('composer'),
  message: $<HTMLInputElement>('message'),
  send: $<HTMLButtonElement>('send'),
  wake: $<HTMLButtonElement>('wake'),
  wakeLine: $('wake-line'),
  metaLine: $('meta-line'),
  sinceLabel: $('since-label'),
  sinceList: $('since-list'),
  synced: $('synced'),
  lock: $<HTMLButtonElement>('lock'),
  home: $<HTMLButtonElement>('home'),
  arrow: $('arrow'),
  sheet: $('key-sheet'),
  keyForm: $<HTMLFormElement>('key-form'),
  keyInput: $<HTMLInputElement>('key-input'),
  keyError: $('key-error'),
  keyForget: $<HTMLButtonElement>('key-forget'),
  sheetClose: $<HTMLButtonElement>('sheet-close'),
}

const canvas = document.getElementById('stage') as HTMLCanvasElement
const world = makeWorld(canvas)
// a handle for checking the scene on a phone-sized screen; read only
;(window as unknown as { rivet: unknown }).rivet = world

/** His clock, not the phone's: the island keeps New York time. */
const hisClock = (): { hour: number; date: string } => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date())
  const part = (t: string): string => parts.find((p) => p.type === t)?.value ?? '00'
  return {
    hour: (Number(part('hour')) % 24) + Number(part('minute')) / 60,
    date: `${part('year')}-${part('month')}-${part('day')}`,
  }
}
const mine = hisClock()

// a quiet stand-in, so the island is drawn while the file loads
const seed: CreatureState = {
  version: 1,
  name: 'Rivet',
  born: new Date().toISOString(),
  day: 1,
  mood: 0.55,
  energy: 0.7,
  needs: { rest: 0.2, curiosity: 0.5, company: 0.35, making: 0.45, quiet: 0.3 },
  wearing: 'scarf',
  activity: 'standing in the yard',
  place: 'yard',
  spot: { x: 0.1, z: 1.75 },
  indoors: false,
  house: { repairs: REPAIRS.map((r) => ({ key: r.key, fixed: false, at: null })) },
  finished: [],
  facing: 0.3,
  hour: mine.hour,
  localDate: mine.date,
  lastAction: '',
  lastResult: '',
  thought: '',
  thoughtAt: null,
  resting: false,
  sleeping: false,
  lastTick: new Date().toISOString(),
  ticks: 0,
  plan: null,
  lastReview: null,
  memory: [],
  letters: [],
}

let state: CreatureState = seed
let seenLetters = -1
let planEnds = 0
let waitingForTick = false
let waking = false
let pendingSay = ''

const clockWords = (hour: number): string => {
  const h = Math.floor(hour) % 24
  const m = Math.floor((hour % 1) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

const capital = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s)
const asLine = (s: string): string => (s ? s[0].toLowerCase() + s.slice(1) : s)
const pct = (n: number): string => `${Math.round(Math.min(1, Math.max(0, n)) * 100)}%`

/** A colour for each want, so the bars read apart at a glance. */
const CHIP_TINT: Record<Need, string> = {
  rest: '#9b8cf0',
  curiosity: '#e8a765',
  company: '#e08a9b',
  making: '#7fc79a',
  quiet: '#8fb7d6',
}

const garmentName = (key: string): string => WARDROBE.find((g) => g.key === key)?.name ?? 'nothing'
const placeName = (key: string): string => PLACES.find((p) => p.key === key)?.name ?? 'the island'

let toastTimer = 0
function toast(text: string): void {
  let node = document.getElementById('toast')
  if (!node) {
    node = document.createElement('div')
    node.id = 'toast'
    node.className = 'toast'
    document.body.appendChild(node)
  }
  node.textContent = text
  node.classList.add('show')
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => node?.classList.remove('show'), 4200)
}

function render(): void {
  const s = state
  el.when.textContent = `day ${s.day} · ${clockWords(s.hour)} · ${s.sleeping ? 'asleep' : s.resting ? 'quiet' : 'awake'}`

  // where he is: the activity first, and the place only when the words miss it
  const where = placeName(s.place)
  const act = s.activity ? capital(s.activity) : ''
  const carries = act.toLowerCase().includes(where.replace(/^the /, '').toLowerCase())
  el.doing.textContent = act ? `${act}.${carries ? '' : ` ${capital(where)}.`}` : 'not recorded'
  el.nick.textContent = s.nickname ? `“${s.nickname}”` : ''

  el.needs.replaceChildren(
    ...NEEDS.map((need) => {
      const wrap = document.createElement('div')
      wrap.className = `need${s.needs[need] > 0.68 ? ' loud' : ''}`
      const label = document.createElement('span')
      label.textContent = need
      const track = document.createElement('div')
      track.className = 'track'
      const fill = document.createElement('i')
      fill.style.width = pct(s.needs[need])
      track.appendChild(fill)
      wrap.append(label, track)
      return wrap
    }),
  )

  el.worn.innerHTML = `wearing <b>${garmentName(s.wearing)}</b>`

  renderPlan()
  renderWorld()
  renderCheckIn()

  // the thought, or the truth that there is none
  const line = s.sleeping ? 'asleep' : s.resting ? 'resting' : s.thought.trim()
  el.bubble.classList.toggle('quiet', !line || s.resting || s.sleeping)
  el.bubble.hidden = !line || !el.housePanel.hidden
  el.bubbleText.textContent = s.resting && !s.sleeping ? 'resting' : line

  // a fresh answer from him
  if (state.letters.length && seenLetters >= 0 && state.letters.length !== seenLetters) {
    const last = state.letters[state.letters.length - 1]
    if (last.reply) toast(last.reply)
  }
  seenLetters = state.letters.length
}

/** The block of ten minutes: what it is for, its steps, and how long is left. */
function renderPlan(): void {
  const plan = state.plan
  const review = state.lastReview

  if (!plan) {
    el.planGoal.textContent = 'no block yet'
    el.planSteps.replaceChildren()
    el.planNote.hidden = true
    el.planLeft.textContent = 'waiting'
    el.planLeft.classList.add('over')
    planEnds = 0
    return
  }

  el.planGoal.textContent = plan.goal
  el.planSteps.replaceChildren(
    ...plan.steps.map((text, i) => {
      const step = document.createElement('span')
      step.textContent = text
      if (plan.outcome === 'running' && i === plan.step) step.className = 'on'
      return step
    }),
  )

  // the line about the block: why it changed, or how the last one went
  const note = plan.note || (review ? `${review.outcome}: ${review.text}` : '')
  el.planNote.textContent = note
  el.planNote.hidden = !note

  if (waking) {
    el.planLeft.textContent = 'waking'
    el.planLeft.classList.remove('over')
    planEnds = 0
    return
  }

  if (plan.outcome === 'running') {
    planEnds = Date.parse(plan.endsAt)
    countDown()
  } else {
    planEnds = 0
    el.planLeft.textContent = plan.outcome
    el.planLeft.classList.add('over')
  }
}

/** The house and the work in it, all read from the state file. */
function renderWorld(): void {
  const s = state
  const repairs = s.house?.repairs ?? []
  const fixed = repairs.filter((r) => r.fixed).length

  // his own line already says where he is most of the time; only add the place
  // when the sentence does not carry it, so nothing is said twice
  const act = s.activity ? `${capital(s.activity)}.` : ''
  const where = placeName(s.place)
  const carries = act.toLowerCase().includes(where.replace(/^the /, '').toLowerCase())
  el.nowLine.textContent = act ? (carries ? act : `${act} ${capital(where)}.`) : 'not recorded'
  // what he did last, as the world answered him
  el.lastLine.textContent = s.lastResult
    ? `Last thing · ${asLine(s.lastResult)}`
    : 'Last thing · not recorded'

  // what he means to do: the block in front of him, and the line after it
  const plan = s.plan
  if (!plan) {
    el.blockLine.textContent = 'no block yet'
    el.afterLine.textContent = 'After this · not recorded'
  } else {
    const left = Math.round((Date.parse(plan.endsAt) - Date.now()) / 60000)
    const status =
      plan.outcome !== 'running' ? plan.outcome : left > 0 ? `${left} min left` : 'time is up'
    el.blockLine.textContent = `“${plan.goal}” · ${status}`
    el.afterLine.textContent = plan.after
      ? `After this · ${asLine(plan.after)}`
      : 'After this · not recorded'
  }

  el.houseCount.textContent = repairs.length ? `${fixed}/${repairs.length}` : ''
  renderChips()

  // his own goal for the day, his wishes, his journal: his words or nothing
  const goal = s.dayGoal && s.dayGoal.day === s.day ? s.dayGoal.text : ''
  el.goalLine.textContent = goal ? capital(goal) : 'not recorded'

  const wishes = s.wishes ?? []
  if (!wishes.length) {
    const li = document.createElement('li')
    li.className = 'unknown'
    li.textContent = 'nothing written yet'
    el.wishList.replaceChildren(li)
  } else {
    const open = wishes.filter((w) => !w.done)
    const done = wishes.filter((w) => w.done).slice(-2).reverse()
    el.wishList.replaceChildren(
      ...open.map((w) => {
        const li = document.createElement('li')
        const what = document.createElement('span')
        what.textContent = w.text
        li.append(what)
        if (w.why) {
          const why = document.createElement('b')
          why.textContent = w.why
          li.append(why)
        }
        return li
      }),
      ...done.map((w) => {
        const li = document.createElement('li')
        li.className = 'wish-done'
        const what = document.createElement('span')
        what.textContent = w.text
        const says = document.createElement('b')
        says.textContent = w.doneDay ? `done day ${w.doneDay}` : 'done'
        li.append(what, says)
        return li
      }),
    )
  }

  const journal = (s.journal ?? []).slice(-3).reverse()
  if (!journal.length) {
    const li = document.createElement('li')
    li.className = 'unknown'
    li.textContent = 'nothing written yet'
    el.journalList.replaceChildren(li)
  } else {
    el.journalList.replaceChildren(
      ...journal.map((line) => {
        const li = document.createElement('li')
        const when = document.createElement('i')
        when.textContent = `day ${line.day} · ${line.block}`
        const what = document.createElement('span')
        what.textContent = line.text
        li.append(when, what)
        return li
      }),
    )
  }

  el.repairList.replaceChildren(
    ...REPAIRS.map((def) => {
      const entry = repairs.find((r) => r.key === def.key)
      const li = document.createElement('li')
      li.className = entry?.fixed ? 'fixed' : entry ? 'broken' : 'unknown'
      const name = document.createElement('span')
      name.textContent = def.name
      const says = document.createElement('b')
      says.textContent = entry?.fixed
        ? `fixed${entry.at ? ` ${timeAgo(entry.at)}` : ''}`
        : entry
          ? 'still wrong'
          : 'not recorded'
      li.append(name, says)
      return li
    }),
  )

  const done = [...s.finished].reverse().slice(0, 5)
  if (!done.length) {
    const li = document.createElement('li')
    li.className = 'unknown'
    li.textContent = 'nothing finished yet'
    el.doneList.replaceChildren(li)
  } else {
    el.doneList.replaceChildren(
      ...done.map((d) => {
        const li = document.createElement('li')
        if (d.repair) li.className = 'repair'
        const text = document.createElement('span')
        text.textContent = capital(d.text)
        const when = document.createElement('b')
        when.textContent = timeAgo(d.at)
        li.append(text, when)
        return li
      }),
    )
  }
}

/* ------------------------------------------------------- the check-in view */

const SEEN_KEY = 'rivet.seen.v1'

const readSeen = (): number => {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0
  } catch {
    return 0
  }
}

const writeSeen = (at: number): void => {
  try {
    localStorage.setItem(SEEN_KEY, String(at))
  } catch {
    /* a private window keeps nothing, and the page still works */
  }
}

// what he had already done when this person last looked at him
let seenFrom = readSeen()

/**
 * The check-in: his goal and the house in one line, then what he finished since
 * the last visit. All of it comes from his own file. Nothing is made up.
 */
function renderCheckIn(): void {
  const s = state
  const goal = s.dayGoal && s.dayGoal.day === s.day ? s.dayGoal.text : ''
  const repairs = s.house?.repairs ?? []
  const fixed = repairs.filter((r) => r.fixed).length
  const parts = [goal ? `goal · ${asLine(goal)}` : 'no goal for today yet']
  if (repairs.length) parts.push(`${fixed} of ${repairs.length} repaired`)
  el.metaLine.textContent = parts.join(' · ')

  const done = (s.finished ?? [])
    .filter((f) => f.at)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  const fresh = done.filter((f) => Date.parse(f.at) > seenFrom)
  const list = (seenFrom ? fresh : done).slice(0, 3)

  el.sinceLabel.textContent = seenFrom
    ? `since you last looked · ${timeAgo(new Date(seenFrom).toISOString())}`
    : 'his last few things'

  if (!list.length) {
    const li = document.createElement('li')
    li.className = 'unknown'
    li.textContent = seenFrom ? 'nothing new' : 'nothing finished yet'
    el.sinceList.replaceChildren(li)
    return
  }

  el.sinceList.replaceChildren(
    ...list.map((f) => {
      const li = document.createElement('li')
      if (f.repair) li.className = 'repair'
      const when = document.createElement('b')
      when.textContent = timeAgo(f.at)
      const what = document.createElement('span')
      what.textContent = capital(f.text)
      li.append(when, what)
      return li
    }),
  )
}

/** Charge, mood and the two loudest wants, in plain words with their numbers. */
function renderChips(): void {
  const s = state
  const loudest = [...NEEDS].sort((a, b) => s.needs[b] - s.needs[a]).slice(0, 2)
  const chips = [
    { name: 'charge', value: s.energy, tint: '#e8a765' },
    { name: 'mood', value: s.mood, tint: '#7fc79a' },
    ...loudest.map((n) => ({ name: NEED_LABELS[n], value: s.needs[n], tint: CHIP_TINT[n] })),
  ]

  el.chips.replaceChildren(
    ...chips.map((c) => {
      const wrap = document.createElement('div')
      wrap.className = 'chip'
      const top = document.createElement('div')
      top.className = 'chip-top'
      const name = document.createElement('span')
      name.className = 'chip-name'
      name.textContent = c.name
      const value = document.createElement('span')
      value.className = 'chip-value'
      value.textContent = String(Math.round(Math.min(1, Math.max(0, c.value)) * 100))
      top.append(name, value)
      const bar = document.createElement('div')
      bar.className = 'chip-bar'
      const fill = document.createElement('i')
      fill.style.setProperty('--chip', c.tint)
      fill.style.width = pct(c.value)
      bar.append(fill)
      wrap.append(top, bar)
      return wrap
    }),
  )
}

/** A countdown that breathes: it moves every second, and waits when it runs out. */
function countDown(): void {
  if (waking) return
  if (!planEnds) return
  const left = planEnds - Date.now()
  if (left <= 0) {
    el.planLeft.textContent = 'time is up'
    el.planLeft.classList.add('over')
    if (!waitingForTick) {
      waitingForTick = true
      window.setTimeout(() => {
        waitingForTick = false
        void load()
      }, 9000)
    }
    return
  }
  const total = Math.ceil(left / 1000)
  el.planLeft.textContent = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')} left`
  el.planLeft.classList.remove('over')
}

/** Read the one file. Nothing is drawn from anywhere else. */
async function fetchState(): Promise<CreatureState | null> {
  try {
    const res = await fetch(`${stateUrl()}?v=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) throw new Error(String(res.status))
    const next = (await res.json()) as CreatureState
    if (typeof next.mood !== 'number' || !next.needs) throw new Error('not a creature')
    return next
  } catch {
    return null
  }
}

async function load(): Promise<void> {
  const next = await fetchState()
  if (!next) {
    el.synced.textContent = 'no signal'
    return
  }
  const wasFirst = state.ticks === 0
  state = {
    ...seed,
    ...next,
    house: next.house ?? seed.house,
    finished: next.finished ?? [],
    spot: next.spot ?? seed.spot,
  }
  render()
  el.synced.textContent = `last tick ${timeAgo(state.lastTick)}`

  // the first look of this visit sets the mark the next visit is measured from
  if (wasFirst) {
    writeSeen(Date.now())
    const stale = Date.now() - Date.parse(state.lastTick) > 11 * 60 * 1000
    if (stale && !waking && !githubKey())
      setWakeLine('he has been still a while. paste the key once and this page asks for a tick for you.')
  }

  // he lives on his own. This is only a safety net for a late or dropped job.
  void autoWake()
}

function timeAgo(iso: string): string {
  const ms = Date.now() - Date.parse(iso)
  if (!Number.isFinite(ms)) return 'just now'
  const min = Math.round(ms / 60000)
  if (min < 2) return 'just now'
  if (min < 60) return `${min} min ago`
  const hours = Math.round(min / 60)
  if (hours < 30) return `${hours} h ago`
  return `${Math.round(hours / 24)} days ago`
}

/* ------------------------------------------------------------------ the key */

const KEY_STORE = 'rivet.key.v1'

const githubKey = (): string => {
  try {
    return localStorage.getItem(KEY_STORE) ?? ''
  } catch {
    return ''
  }
}

const keepKey = (value: string): void => {
  try {
    if (value) localStorage.setItem(KEY_STORE, value)
    else localStorage.removeItem(KEY_STORE)
  } catch {
    /* a private window will not keep it, and the page still works without */
  }
}

function openSheet(message: string): void {
  el.sheet.hidden = false
  el.keyError.textContent = message
  el.keyInput.value = ''
  el.keyInput.focus()
}

function closeSheet(): void {
  el.sheet.hidden = true
}

/**
 * A key can come in on the address once: .../#key=THE_KEY. It is kept the same
 * way the sheet keeps it, then taken out of the bar, so it is not left there
 * and does not travel with a shared link.
 */
function keyFromAddress(): boolean {
  const raw = window.location.hash.replace(/^#/, '')
  if (!raw.includes('=')) return false
  const value = new URLSearchParams(raw).get('key')?.trim() ?? ''
  if (value.length < 20) return false
  keepKey(value)
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
  return true
}

if (keyFromAddress()) toast('Key kept on this phone. Wake works from here now.')

/** The answer to one request: it went out, or the exact reason it did not. */
type Sent = { ok: boolean; why: string; via: 'dispatch' | 'issue' | 'none'; status: number }

/** One request to GitHub. It always answers, even when the phone has no signal. */
async function call(url: string, init: RequestInit): Promise<{ ok: boolean; why: string; status: number }> {
  const stop = new AbortController()
  const timer = window.setTimeout(() => stop.abort(), 20_000)
  try {
    const res = await fetch(url, { ...init, signal: stop.signal })
    if (res.ok) return { ok: true, why: '', status: res.status }
    const body = (await res.json().catch(() => null)) as { message?: string } | null
    const said = body?.message ? `: ${body.message}` : ''
    if (res.status === 401)
      return {
        ok: false,
        why: 'GitHub did not accept the key. Make a new one and paste it here.',
        status: res.status,
      }
    if (res.status === 403 || res.status === 404)
      return {
        ok: false,
        why: `GitHub said no (${res.status}${said}). The key needs Actions: Read and write on this repository.`,
        status: res.status,
      }
    return { ok: false, why: `GitHub answered ${res.status}${said}.`, status: res.status }
  } catch (error) {
    const slow = error instanceof Error && error.name === 'AbortError'
    return {
      ok: false,
      why: slow ? 'GitHub did not answer in 20 seconds.' : 'No signal. The wake did not go out.',
      status: 0,
    }
  } finally {
    window.clearTimeout(timer)
  }
}

/** Ask the repository's own Actions for one run. The key stays in this browser. */
async function dispatch(
  workflow: 'tick.yml' | 'talk.yml',
  inputs?: Record<string, string>,
): Promise<Sent> {
  const key = githubKey()
  if (!key) return { ok: false, why: 'No key on this phone yet.', via: 'none', status: 0 }
  const out = await call(`${API}/${workflow}/dispatches`, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ref: 'main', inputs: inputs ?? {} }),
  })
  return { ok: out.ok, why: out.why, via: out.ok ? 'dispatch' : 'none', status: out.status }
}

/**
 * The other way in. An issue titled "tick" starts the same workflow, so a wake
 * still lands when the key cannot start a run by itself.
 */
async function wakeByIssue(): Promise<Sent> {
  const key = githubKey()
  if (!key) return { ok: false, why: 'No key on this phone yet.', via: 'none', status: 0 }
  const out = await call(`https://api.github.com/repos/${OWNER}/${REPO}/issues`, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: 'tick', body: 'wake him now, from the page' }),
  })
  if (out.ok) return { ok: true, why: '', via: 'issue', status: out.status }
  return { ok: false, why: `An issue did not work either. ${out.why}`, via: 'none', status: out.status }
}

/* ------------------------------------------------------------- the wake, now */

let wakeLineTimer = 0

/** One plain line on the card: what the wake is doing, or why it stopped. */
function setWakeLine(text: string, bad = false): void {
  el.wakeLine.textContent = text
  el.wakeLine.hidden = !text
  el.wakeLine.classList.toggle('bad', bad && Boolean(text))
  window.clearTimeout(wakeLineTimer)
  if (text && !bad) {
    // a good note makes room again by itself. An error stays until the next tap
    const keep = text
    wakeLineTimer = window.setTimeout(() => {
      if (el.wakeLine.textContent === keep) setWakeLine('')
    }, 30_000)
  }
}

function setWaking(on: boolean): void {
  waking = on
  el.wake.disabled = on
  el.wake.textContent = on ? 'asking…' : 'nudge him now'
  el.mark.classList.toggle('waking', on)
  if (on) {
    el.planLeft.textContent = 'waking'
    el.planLeft.classList.remove('over')
  } else {
    renderPlan()
  }
}

/** Wait for the tick to land, then show it. No reload: the same page changes. */
async function waitForChange(done: () => boolean, ms: number): Promise<boolean> {
  const until = Date.now() + ms
  while (Date.now() < until) {
    await new Promise((r) => window.setTimeout(r, 3500))
    await load()
    if (done()) return true
  }
  return false
}

/**
 * One tap: send the wake, wait for the tick, and say what happened on the card.
 * A failure is never silent. Either he wakes, or the reason is in plain words.
 */
async function wakeNow(): Promise<void> {
  if (waking) return
  setWaking(true)
  setWakeLine('asking GitHub for one tick…')
  const fromTicks = state.ticks
  const fromAt = state.lastTick

  let sent = await dispatch('tick.yml')
  if (!sent.ok && (sent.status === 403 || sent.status === 404)) {
    // the key cannot start a run, but it may still open an issue, which does
    // the same work through the workflow's second trigger
    const first = sent.why
    setWakeLine(`${first} Trying an issue instead…`, true)
    const second = await wakeByIssue()
    sent = second.ok ? second : { ...second, why: `${first} ${second.why}` }
  }

  if (!sent.ok) {
    setWaking(false)
    setWakeLine(sent.why, true)
    toast('The wake did not go out. The reason is on the card.')
    return
  }

  setWakeLine('a tick was asked for. it lands in a minute or two.')
  const fresh = await waitForChange(
    () => state.ticks !== fromTicks || state.lastTick !== fromAt,
    240_000,
  )
  setWaking(false)
  if (fresh) {
    setWakeLine(`He woke · ${clockWords(state.hour)} · ${asLine(state.activity || 'nothing recorded')}`)
    toast('New tick on the card.')
  } else {
    setWakeLine('A tick was asked for, but none has landed yet. Nudge him again in a minute.', true)
  }
}

/* ------------------------------------------------------ he lives on his own */

/** After this long with no tick, the page asks for one itself. No tap. */
const STILL_MS = 14 * 60 * 1000
let autoAt = 0
let autoBusy = false

/**
 * GitHub does not always run the ten minute job on time, and sometimes drops it.
 * So when the page opens and he has been still for a while, the page asks for a
 * tick itself. The person does not tap anything; the key on this phone does it.
 */
async function autoWake(): Promise<void> {
  if (autoBusy || waking || document.hidden || !githubKey()) return
  const last = Date.parse(state.lastTick)
  if (!Number.isFinite(last) || Date.now() - last < STILL_MS) return
  if (Date.now() - autoAt < 10 * 60 * 1000) return
  autoAt = Date.now()
  autoBusy = true
  setWakeLine('he has been still. the page is asking GitHub for a tick…')

  const fromTicks = state.ticks
  const fromAt = state.lastTick
  const sent = await dispatch('tick.yml')
  if (!sent.ok) {
    setWakeLine(`the page could not ask for a tick. ${sent.why}`, true)
    autoBusy = false
    return
  }
  const fresh = await waitForChange(
    () => state.ticks !== fromTicks || state.lastTick !== fromAt,
    150_000,
  )
  autoBusy = false
  setWakeLine(
    fresh
      ? `He woke · ${clockWords(state.hour)} · ${asLine(state.activity || 'nothing recorded')}`
      : 'a tick was asked for. this page shows it when it lands.',
    !fresh,
  )
}

el.wake.addEventListener('click', () => {
  if (waking) return
  if (!githubKey()) {
    setWakeLine('a nudge needs the key once. Paste it below. It stays on this phone.', true)
    openSheet('A nudge needs the key once. After that he moves from this page, with no GitHub page.')
    return
  }
  void wakeNow()
})

/* ------------------------------------------------------------- the message */

async function say(text: string): Promise<void> {
  if (!text) return
  el.send.disabled = true
  const from = state.letters.length
  const problem = await dispatch('talk.yml', { message: text })
  el.send.disabled = false
  if (!problem.ok) {
    pendingSay = text
    openSheet(problem.why)
    return
  }
  el.message.value = ''
  toast('Sent. His answer comes back here in a minute or two.')
  const fresh = await waitForChange(() => state.letters.length !== from, 240_000)
  if (!fresh) el.synced.textContent = 'no answer yet'
}

el.composer.addEventListener('submit', (event) => {
  event.preventDefault()
  const text = el.message.value.trim()
  if (!text) return
  if (!githubKey()) {
    pendingSay = text
    openSheet('Messages need the same key once. It stays on this phone.')
    return
  }
  void say(text)
})

/* --------------------------------------------------------------- the sheet */

el.keyForm.addEventListener('submit', (event) => {
  event.preventDefault()
  const value = el.keyInput.value.trim()
  if (value.length < 20) {
    el.keyError.textContent = 'That is too short to be a key. Copy the whole thing.'
    return
  }
  keepKey(value)
  closeSheet()
  toast('Key kept on this phone.')
  if (pendingSay) {
    const text = pendingSay
    pendingSay = ''
    void say(text)
  } else if (!waking) {
    void wakeNow()
  }
})

el.sheetClose.addEventListener('click', closeSheet)
el.keyForget.addEventListener('click', () => {
  keepKey('')
  el.keyError.textContent = 'Key forgotten. Wake will ask for one again.'
})

/* ------------------------------------------------------------- the camera */

el.lock.addEventListener('click', () => {
  const on = !world.isLocked()
  world.setLock(on)
  el.lock.textContent = on ? 'free' : 'lock on'
  el.lock.setAttribute('aria-pressed', String(on))
  el.lock.classList.toggle('on', on)
  toast(on ? 'Locked on. The camera keeps him in frame.' : 'Free. Drag to look around, pinch to zoom.')
})

el.home.addEventListener('click', () => {
  world.reset()
  el.lock.textContent = 'lock on'
  el.lock.setAttribute('aria-pressed', 'false')
  el.lock.classList.remove('on')
})

/* --------------------------------------------------------------- his feed */

const feed = makeFeed({ toast, placeName })
el.feed.addEventListener('click', () => feed.open())

/* ---------------------------------------------------------------- the page */

el.houseToggle.addEventListener('click', () => {
  const open = el.housePanel.hidden
  el.housePanel.hidden = !open
  el.houseToggle.setAttribute('aria-expanded', String(open))
  el.houseToggle.classList.toggle('open', Boolean(open))
  render()
  window.requestAnimationFrame(fit)
})

// the bubble rides above his head
const headPoint = new THREE.Vector3()
function placeBubble(): void {
  if (el.bubble.hidden) return
  const p = world.robot.headWorld(headPoint).project(world.camera)
  // when he is off the screen the arrow does the pointing, not the bubble
  if (p.z > 1 || Math.abs(p.x) > 1.06 || Math.abs(p.y) > 1.06) {
    el.bubble.style.opacity = '0'
    return
  }
  el.bubble.style.opacity = '1'
  const px = (p.x * 0.5 + 0.5) * window.innerWidth
  const py = (-p.y * 0.5 + 0.5) * viewH
  const w = el.bubble.offsetWidth || 260
  const h = el.bubble.offsetHeight || 60
  const half = w / 2 + 12
  // the box is drawn above its anchor, so the anchor has to clear the header
  const x = Math.min(window.innerWidth - half, Math.max(half, px))
  const y = Math.min(viewH - 120, Math.max(96 + h, py - 10))
  el.bubble.style.left = `${x}px`
  el.bubble.style.top = `${y}px`
}

/** A small arrow at the edge of the screen, pointing at him when he is off it. */
const arrowPoint = new THREE.Vector3()
function placeArrow(): void {
  const p = world.robot.headWorld(arrowPoint).project(world.camera)
  const behind = p.z > 1
  const inside = !behind && Math.abs(p.x) < 0.97 && Math.abs(p.y) < 0.93
  if (inside) {
    el.arrow.hidden = true
    return
  }
  let x = behind ? -p.x : p.x
  let y = behind ? -p.y : p.y
  if (!Number.isFinite(x) || !Number.isFinite(y) || (x === 0 && y === 0)) y = 1
  const len = Math.hypot(x, y) || 1
  x /= len
  y /= len
  const rx = window.innerWidth / 2 - 30
  const ry = viewH / 2 - 90
  const scale = Math.min(rx / Math.max(1e-3, Math.abs(x)), ry / Math.max(1e-3, Math.abs(y)))
  const px = window.innerWidth / 2 + x * scale
  const py = viewH / 2 + y * scale
  el.arrow.hidden = false
  el.arrow.style.left = `${px}px`
  el.arrow.style.top = `${py}px`
  el.arrow.style.transform = `translate(-50%, -50%) rotate(${Math.atan2(y, x) + Math.PI / 2}rad)`
}

/**
 * The card sits under the view, never over it: the canvas ends where the card
 * begins. Both are measured, so nothing overlaps on a small phone, and the
 * view keeps its own space when the panel opens.
 */
const dock = $<HTMLElement>('dock')
let viewH = window.innerHeight

const fit = (): void => {
  const top = dock.getBoundingClientRect().top
  viewH = Math.max(200, Math.round(top))
  document.documentElement.style.setProperty('--view-h', `${viewH}px`)
  world.resize(window.innerWidth, viewH)
}

window.addEventListener('resize', fit)
window.addEventListener('orientationchange', fit)
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => fit()).observe(dock)
}
fit()

let last = performance.now()
let lastCount = 0
function frame(now: number): void {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
  last = now
  if (!document.hidden) {
    world.update(now / 1000, dt, state)
    placeBubble()
    placeArrow()
    if (now - lastCount > 250) {
      lastCount = now
      countDown()
    }
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

render()
void load()
window.setInterval(() => void load(), POLL_MS)

// the page was put away, so the next look starts from that moment
let putAway = false

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    putAway = true
    writeSeen(Date.now())
    return
  }
  if (!putAway) return
  putAway = false
  seenFrom = readSeen()
  render()
  void load()
})

window.addEventListener('pagehide', () => writeSeen(Date.now()))

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}

import './style.css'
import * as THREE from 'three'
import {
  FEELINGS,
  FEELING_LABELS,
  FEELING_TINT,
  NEEDS,
  WARDROBE,
  type BlockAct,
  type CreatureState,
  type Drawing,
  type Feeling,
} from '../shared/types'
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
  planActs: $('act-list'),
  planNote: $('plan-note'),
  projectLine: $('project-line'),
  now: $('now'),
  thoughtCard: $<HTMLButtonElement>('thought-card'),
  thoughtText: $('thought-text'),
  thoughtAge: $('thought-age'),
  tapCard: $('tap-card'),
  tapTitle: $('tap-title'),
  tapDid: $('tap-did'),
  tapNow: $('tap-now'),
  tapClose: $<HTMLButtonElement>('tap-close'),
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
  reset: $<HTMLButtonElement>('reset'),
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

const clamp01 = (n: number): number => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0))

/**
 * The five feelings, from the file. An older file only has mood and the needs,
 * so they are read into the same five, and nothing is invented on the page.
 */
function feelingsOf(s: CreatureState): Record<Feeling, number> {
  if (s.feelings) return s.feelings
  const needs = s.needs ?? seed.needs
  return {
    fullness: clamp01((s.mood ?? 0.5) * 0.6 + 0.25),
    energy: clamp01(s.energy ?? 0.5),
    wonder: clamp01(0.35 + (1 - (needs.curiosity ?? 0.5)) * 0.55),
    joy: clamp01(s.mood ?? 0.5),
    calm: clamp01(0.3 + (1 - (needs.quiet ?? 0.4)) * 0.6),
  }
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
  renderNow()
  renderThought()
  void syncPicture()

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

/** The block of five minutes: the big project, the goal, the acts, the clock. */
function renderPlan(): void {
  const plan = state.plan
  const review = state.lastReview
  renderProject()

  if (!plan) {
    el.planGoal.textContent = 'no block yet'
    el.planActs.replaceChildren()
    el.planNote.hidden = true
    el.planLeft.textContent = 'waiting'
    el.planLeft.classList.add('over')
    planEnds = 0
    return
  }

  el.planGoal.textContent = plan.goal

  // the ordered acts of the block. Three at most, and the running one always
  // shows, so the card does not grow on a small phone.
  const acts: BlockAct[] = plan.acts?.length
    ? plan.acts
    : plan.steps.map((text) => ({ at: '', do: text, secs: 0 }))
  const running = runningAct()
  const at = running?.index ?? Math.min(plan.step, Math.max(0, acts.length - 1))
  const start = Math.max(0, Math.min(at - 1, Math.max(0, acts.length - 3)))
  el.planActs.replaceChildren(
    ...acts.slice(start, start + 3).map((item, i) => {
      const index = start + i
      const li = document.createElement('li')
      if (plan.outcome === 'running' && index === at) li.className = 'on'
      else if (plan.outcome === 'running' && index < at) li.className = 'past'
      const span = document.createElement('span')
      const tool = item.tool ? `${item.tool} · ` : ''
      span.textContent = `${tool}${item.do}`
      li.append(span)
      return li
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

/**
 * The five feelings, always on screen, each in its own colour. This is the
 * story of his day, so it goes first, before the work.
 */
function renderChips(): void {
  const values = feelingsOf(state)
  const wrap = FEELINGS.map((key) => ({ key, value: clamp01(values[key] ?? 0) }))

  el.chips.replaceChildren(
    ...wrap.map((c) => {
      const box = document.createElement('div')
      box.className = 'chip'
      const top = document.createElement('div')
      top.className = 'chip-top'
      const name = document.createElement('span')
      name.className = 'chip-name'
      name.textContent = FEELING_LABELS[c.key]
      const value = document.createElement('span')
      value.className = 'chip-value'
      value.textContent = String(Math.round(c.value * 100))
      top.append(name, value)
      const bar = document.createElement('div')
      bar.className = 'chip-bar'
      const fill = document.createElement('i')
      fill.style.setProperty('--chip', FEELING_TINT[c.key])
      fill.style.width = pct(c.value)
      bar.append(fill)
      box.append(top, bar)
      return box
    }),
  )
}

/* ------------------------------------------------------- the five minutes */

type Running = { act: BlockAct; index: number; p: number }

/** The act of the block whose time is running now. Null when there is none. */
function runningAct(): Running | null {
  const plan = state.plan
  const acts = plan?.acts
  if (!plan || !acts?.length) return null
  const len = (a: BlockAct): number => Math.max(5, Math.round(a.secs || 0))
  let left = (Date.now() - Date.parse(plan.startedAt)) / 1000
  if (!Number.isFinite(left) || left < 0) left = 0
  for (let i = 0; i < acts.length; i++) {
    const secs = len(acts[i])
    if (left < secs) return { act: acts[i], index: i, p: left / secs }
    left -= secs
  }
  const last = acts.length - 1
  return { act: acts[last], index: last, p: 1 }
}

/** How each place reads after "Rivet is": in the workshop, on the porch. */
const PLACE_WHERE: Record<string, string> = {
  yard: 'in the middle of the yard',
  porch: 'on the porch',
  kitchen: 'in the kitchen',
  workshop: 'in the workshop',
  bunk: 'in the bunk room',
  eastside: 'on the east side of the house',
  lamp: 'at the lamp post',
  pool: 'at the tide pool',
  bench: 'at the bench',
  rail: 'at the rail',
  mirror: 'at the mirror',
}

const whereIs = (key: string): string => PLACE_WHERE[key] ?? `at ${placeName(key)}`

/** One plain line at the foot of the view: where he is, and what he is doing. */
const nowRest = document.createElement('span')
let nowName: HTMLElement | null = null
let nowText = ''

function renderNow(): void {
  if (!nowName) {
    nowName = document.createElement('b')
    nowName.textContent = 'Rivet'
    el.now.replaceChildren(nowName, document.createTextNode(' '), nowRest)
  }
  const running = runningAct()
  const doing = running ? running.act.do : state.activity
  // the act knows where he is going; the file is a tick behind while he walks
  const place = (running?.act.at || state.place) ?? 'yard'
  // his own activity often names the place already; do not say it twice
  const bare = placeName(place).replace(/^the /, '')
  const saysPlace = Boolean(doing) && asLine(doing).toLowerCase().includes(bare.toLowerCase())
  const line = state.sleeping
    ? `is asleep in the bunk room`
    : doing && !saysPlace
      ? `is ${whereIs(place)}, ${asLine(doing)}`
      : `is ${whereIs(place)}`
  if (line === nowText) return
  nowText = line
  nowRest.textContent = line
}

/** His latest line, with how long ago he said it. Tap it for his feed. */
function renderThought(): void {
  const posts = state.thoughts ?? []
  const last = posts.length ? posts[posts.length - 1] : null
  const line = last?.text || state.thought.trim()
  if (!line) {
    el.thoughtCard.hidden = true
    return
  }
  const at = last?.at ?? state.thoughtAt ?? state.lastTick
  el.thoughtCard.hidden = false
  el.thoughtText.textContent = line
  el.thoughtAge.textContent = at ? timeAgo(at) : 'now'
}

/** The big thing he is making, with its progress, above the block. */
function renderProject(): void {
  const project = state.project
  if (!project || !project.steps?.length) {
    el.projectLine.hidden = true
    return
  }
  const total = project.steps.length
  const done = project.steps.filter((s) => s.done).length
  const count = document.createElement('b')
  count.textContent = `${done} of ${total} ${project.unit || 'done'}`
  el.projectLine.replaceChildren(document.createTextNode(`${project.name} · `), count)
  el.projectLine.hidden = false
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
  renderNow()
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
      setWakeLine('he has been still a while. paste the key once and this page asks for his next five minutes for you.')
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

if (keyFromAddress()) toast('Key kept on this phone. Starting him again works from here now.')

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
      why: slow ? 'GitHub did not answer in 20 seconds.' : 'No signal. The request did not go out.',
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
    body: JSON.stringify({ title: 'tick', body: 'start his five minutes again, from the page' }),
  })
  if (out.ok) return { ok: true, why: '', via: 'issue', status: out.status }
  return { ok: false, why: `An issue did not work either. ${out.why}`, via: 'none', status: out.status }
}

/* ------------------------------------------------------------- the wake, now */

let wakeLineTimer = 0

/** One plain line on the card: what is happening, or why it stopped. */
function setWakeLine(text: string, bad = false, hold = 30_000): void {
  el.wakeLine.textContent = text
  el.wakeLine.hidden = !text
  el.wakeLine.classList.toggle('bad', bad && Boolean(text))
  window.clearTimeout(wakeLineTimer)
  if (text && !bad) {
    // a good note makes room again by itself. An error stays until the next tap
    const keep = text
    wakeLineTimer = window.setTimeout(() => {
      if (el.wakeLine.textContent === keep) setWakeLine('')
    }, hold)
  }
}

function setWaking(on: boolean): void {
  waking = on
  el.reset.disabled = on
  el.reset.textContent = on ? 'asking…' : 'start these 5 minutes again'
  el.mark.classList.toggle('waking', on)
  if (on) {
    el.planLeft.textContent = 'asking'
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
 * One tap: throw away the rest of the block and ask the AI for a fresh five
 * minutes. The person says nothing about what; he decides. A failure is never
 * silent: either a new block lands, or the reason is in plain words.
 */
async function resetBlock(): Promise<void> {
  if (waking) return
  setWaking(true)
  setWakeLine('asking for a different five minutes…', false, 60_000)
  const fromTicks = state.ticks
  const fromStart = state.plan?.startedAt ?? ''

  let sent = await dispatch('tick.yml', { reset: '1' })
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
    return
  }

  const fresh = await waitForChange(
    () => state.ticks !== fromTicks || (state.plan?.startedAt ?? '') !== fromStart,
    150_000,
  )
  setWaking(false)
  if (fresh && state.plan) {
    setWakeLine(`he started again · ${state.plan.goal}`, false, 9_000)
    renderPlan()
  } else {
    setWakeLine('he is still on the same five minutes. the new block lands when GitHub picks it up.', true)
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
  setWakeLine('he has been still a while. asking GitHub for his next five minutes…')

  const fromTicks = state.ticks
  const fromAt = state.lastTick
  const sent = await dispatch('tick.yml')
  if (!sent.ok) {
    setWakeLine(`the page could not ask for his next five minutes. ${sent.why}`, true)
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
      ? `he is back · ${clockWords(state.hour)} · ${asLine(state.activity || 'nothing recorded')}`
      : 'asked. this page shows the new five minutes when they land.',
    !fresh,
  )
}

el.reset.addEventListener('click', () => {
  if (waking) return
  if (!githubKey()) {
    setWakeLine('starting again needs the key once. Paste it below. It stays on this phone.', true)
    openSheet('Starting his five minutes again needs the key once. After that it works from this page.')
    return
  }
  void resetBlock()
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
    void resetBlock()
  }
})

el.sheetClose.addEventListener('click', closeSheet)
el.keyForget.addEventListener('click', () => {
  keepKey('')
  el.keyError.textContent = 'Key forgotten. It will ask for one again.'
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

/* --------------------------------------------------- a tap on his world */

/** The world adds tapAt and setPicture. Read them loosely, so a build never
 * depends on the other half landing first. */
const worldTap = (
  world as unknown as { tapAt?: (x: number, y: number) => { place: string; label: string } | null }
).tapAt
type PictureSetter = (drawing: Drawing | null) => void
const worldPicture = (world as unknown as { setPicture?: PictureSetter }).setPicture

/** One plain answer to a tap: what it is, what he did there, what he does now. */
function showTap(place: string, label: string): void {
  const log = state.places?.[place]
  const running = runningAct()
  el.tapTitle.textContent = label || placeName(place)
  el.tapDid.textContent = log
    ? `he was here ${timeAgo(log.lastAt)}: ${asLine(log.lastText)}`
    : 'nothing recorded here yet'
  const here = state.place === place
  const nowLine = here && running ? `now: ${asLine(running.act.do)}` : here ? `now: ${asLine(state.activity || 'here')}` : ''
  el.tapNow.textContent = nowLine
  el.tapNow.hidden = !nowLine
  el.tapCard.hidden = false
}

let press: { x: number; y: number; at: number } | null = null
canvas.addEventListener('pointerdown', (event) => {
  press = { x: event.clientX, y: event.clientY, at: Date.now() }
})
canvas.addEventListener('pointerup', (event) => {
  const start = press
  press = null
  if (!start || !worldTap) return
  // a drag is the camera, not a question
  if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) return
  if (Date.now() - start.at > 800) return
  const hit = worldTap.call(world, event.clientX, event.clientY)
  if (!hit) {
    el.tapCard.hidden = true
    return
  }
  showTap(hit.place, hit.label)
})
el.tapClose.addEventListener('click', () => {
  el.tapCard.hidden = true
})

/* ------------------------------------------- the picture on his wall */

let pictureId = ''

/** His latest picture, hung where he works. One load per picture. */
async function syncPicture(): Promise<void> {
  const id = state.picture ?? ''
  if (!id || id === pictureId || !worldPicture) return
  pictureId = id
  const drawing = await feed.picture(id)
  if (drawing) worldPicture.call(world, drawing)
}

el.thoughtCard.addEventListener('click', () => feed.open())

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
  // his small card holds the top left, so the bubble never climbs into it
  const floor = el.thoughtCard.hidden ? 96 : 224
  const y = Math.min(viewH - 120, Math.max(floor + h, py - 10))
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

import './style.css'
import * as THREE from 'three'
import { NEEDS, WARDROBE, type CreatureState } from '../shared/types'
import { makeWorld } from './world'

/**
 * The page: reads the creature's own JSON, shows it, and passes a message on
 * to GitHub as an issue. It keeps no state of its own: the file is the truth.
 */

const OWNER = 'thatscorb98-create'
const REPO = 'rivet'
const POLL_MS = 30_000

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
  when: $('when'),
  doing: $('doing'),
  planLeft: $('plan-left'),
  planGoal: $('plan-goal'),
  planSteps: $('plan-steps'),
  planNote: $('plan-note'),
  bubble: $('bubble'),
  bubbleText: $('bubble-text'),
  energy: $('bar-energy'),
  mood: $('bar-mood'),
  needs: $('needs'),
  worn: $('worn'),
  composer: $<HTMLFormElement>('composer'),
  message: $<HTMLInputElement>('message'),
  send: $<HTMLButtonElement>('send'),
  note: document.querySelector<HTMLParagraphElement>('.note')!,
  wake: $<HTMLButtonElement>('wake'),
  synced: $('synced'),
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
  activity: 'standing in the middle of the yard',
  place: 'yard',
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

const clockWords = (hour: number): string => {
  const h = Math.floor(hour) % 24
  const m = Math.floor((hour % 1) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

const capital = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s)
const pct = (n: number): string => `${Math.round(Math.min(1, Math.max(0, n)) * 100)}%`

const garmentName = (key: string): string =>
  WARDROBE.find((g) => g.key === key)?.name ?? 'nothing'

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
  el.doing.textContent = capital(s.activity) + '.'
  el.energy.style.width = pct(s.energy)
  el.mood.style.width = pct(s.mood)

  el.needs.replaceChildren(
    ...NEEDS.map((need) => {
      const wrap = document.createElement('div')
      wrap.className = `need${s.needs[need] > 0.68 ? ' loud' : ''}`
      const label = document.createElement('span')
      label.textContent = need === 'making' ? 'making' : need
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

  // the thought, or the truth that there is none
  const line = s.sleeping ? 'asleep' : s.resting ? 'resting' : s.thought.trim()
  el.bubble.classList.toggle('quiet', !line || s.resting || s.sleeping)
  el.bubble.hidden = !line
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

  if (plan.outcome === 'running') {
    planEnds = Date.parse(plan.endsAt)
    countDown()
  } else {
    planEnds = 0
    el.planLeft.textContent = plan.outcome
    el.planLeft.classList.add('over')
  }
}

/** A countdown that breathes: it moves every second, and waits when it runs out. */
function countDown(): void {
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

async function load(): Promise<void> {
  try {
    const res = await fetch(`${stateUrl()}?v=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) throw new Error(String(res.status))
    const next = (await res.json()) as CreatureState
    if (typeof next.mood !== 'number' || !next.needs) throw new Error('not a creature')
    const wasFirst = state.ticks === 0
    state = { ...seed, ...next }
    render()
    el.synced.textContent = `last tick ${timeAgo(state.lastTick)}`
    const stale = Date.now() - Date.parse(state.lastTick) > 11 * 60 * 1000
    el.wake.hidden = !stale
    if (wasFirst && stale) toast('He has been still a while. You can wake him.')
  } catch {
    el.synced.textContent = 'no signal'
  }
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

const issueUrl = (title: string, body: string): string =>
  `https://github.com/${OWNER}/${REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`

let fastPoll = 0

el.composer.addEventListener('submit', (event) => {
  event.preventDefault()
  const text = el.message.value.trim()
  if (!text) return
  const url = issueUrl(
    `talk: ${text.slice(0, 70)}`,
    `${text}\n\n---\nWritten on the page. Send this and Rivet answers in his own time.`,
  )
  window.open(url, '_blank', 'noopener')
  el.message.value = ''
  toast('Opened GitHub. Send the issue and his answer will come back here.')
  // watch for the answer for a few minutes
  fastPoll = Date.now() + 5 * 60 * 1000
  window.setTimeout(() => void load(), 5000)
})

el.wake.addEventListener('click', () => {
  window.open(
    issueUrl('tick', 'Wake him now. One more tick, please.\n\n---\nOpened from the page.'),
    '_blank',
    'noopener',
  )
  toast('Opened GitHub. Send the issue and he takes one step.')
})

// the bubble rides above his head
const headPoint = new THREE.Vector3()
function placeBubble(): void {
  if (el.bubble.hidden) return
  const p = world.robot.headWorld(headPoint).project(world.camera)
  const px = (p.x * 0.5 + 0.5) * window.innerWidth
  const py = (-p.y * 0.5 + 0.5) * window.innerHeight
  const w = el.bubble.offsetWidth || 260
  const h = el.bubble.offsetHeight || 60
  const half = w / 2 + 12
  // the box is drawn above its anchor, so the anchor has to clear the header
  const x = Math.min(window.innerWidth - half, Math.max(half, px))
  const y = Math.min(window.innerHeight - 250, Math.max(96 + h, py - 10))
  el.bubble.style.left = `${x}px`
  el.bubble.style.top = `${y}px`
}

const fit = (): void => {
  world.resize(window.innerWidth, window.innerHeight)
}
window.addEventListener('resize', fit)
window.addEventListener('orientationchange', fit)
fit()

let last = performance.now()
let lastCount = 0
function frame(now: number): void {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
  last = now
  if (!document.hidden) {
    world.update(now / 1000, dt, state)
    placeBubble()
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
window.setInterval(() => {
  if (fastPoll && Date.now() < fastPoll) void load()
}, 12_000)

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void load()
})

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}

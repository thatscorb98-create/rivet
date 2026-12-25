import type { CreatureState, Neighbour } from '../shared/types'
import { spotOf } from '../shared/zoo'
import { hasOpenAsk, askRows } from '../shared/asks'
import { requestRows } from '../shared/requests'
import { sendSignal } from './signals'
import { onLive, refreshLive } from './mind-view'

/**
 * Piece 54: a robot's own page.
 *
 * One full-screen page for any of the five robots: who they are, what they are
 * doing now, what they did at this place, their diary and thoughts, what they
 * ask, the meetings they had (every line), and a short talk with them. Every
 * line comes from the real state files. Stats stay a small folded panel inside
 * the page, never a full screen of their own. Nothing is invented.
 */

export type RobotKey = 'rivet' | 'cog' | 'pip' | 'moss' | 'ruby'
const ROBOT_KEYS: RobotKey[] = ['rivet', 'cog', 'pip', 'moss', 'ruby']

type PageState = CreatureState & {
  soul?: { memory?: { purpose?: { words?: string; at?: string } } }
}

type Section = { title: string; html: string; className?: string }

const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const clean = (v: unknown, max = 400): string => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

const timeOf = (iso?: string | null): string => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const dayTimeOf = (iso?: string | null): string => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const newestFirst = <T extends { at?: string }>(list: T[] | undefined): T[] =>
  [...(list ?? [])].filter((x) => x && String(x.at ?? '')).sort((a, b) => Date.parse(String(b.at)) - Date.parse(String(a.at)))

const labelOf = (key: unknown): string => spotOf(String(key ?? 'middle') as Parameters<typeof spotOf>[0]).label

const rivetColour = 'silver'

type RobotView = {
  key: RobotKey
  name: string
  colour: string
  colourHex: string
  voice: string
  placeKey: string
  placeLabel: string
  me: string
  activity: string
  activityAt: string
  didHere: { at: string; text: string }[]
  diary: { at: string; day?: number; text: string }[]
  thoughts: { at: string; text: string }[]
  asks: { text: string; status: string; answer: string; day: string }[]
  meetings: { id: string; title: string; at: string; placeLabel: string; who: string[]; lines: { who: string; text: string }[] }[]
  chat: { at: string; from: 'person' | 'robot'; text: string }[]
  stats: { label: string; value: string }[]
}

const NEIGHBOUR_COLOURS: Record<string, string> = {
  cog: '#c79a5b',
  pip: '#5b9bd5',
  moss: '#6fa35a',
  ruby: '#d9664f',
}

function viewOf(state: PageState, key: RobotKey): RobotView {
  const placeKey = key === 'rivet' ? String(state.place ?? 'middle') : ''
  const neighbours = Array.isArray(state.neighbours) ? state.neighbours : []
  const robot: Neighbour | undefined = key === 'rivet' ? undefined : neighbours.find((r) => r && r.id === key) ?? undefined
  const place = key === 'rivet' ? placeKey : String(robot?.place ?? 'middle')
  const placeLabel = labelOf(place)
  const name = key === 'rivet' ? String(state.name || 'Rivet') : String(robot?.name || key)
  const colour = key === 'rivet' ? rivetColour : String(robot?.colour || '')
  const colourHex = key === 'rivet' ? '#9aa1a8' : NEIGHBOUR_COLOURS[key] ?? '#9aa1a8'
  const voice = key === 'rivet' ? 'Rivet, his own voice' : String(robot?.voice || '')

  let me = ''
  if (key === 'rivet') {
    me = clean(state.soul?.memory?.purpose?.words, 300) || `I am ${name}.`
  } else {
    const shelf = robot?.shelves?.ME ?? []
    me = clean(shelf[shelf.length - 1]?.text, 300)
  }

  const activity = key === 'rivet' ? clean(state.activity, 240) : clean(robot?.activity, 240)
  const activityAt = key === 'rivet' ? String(state.activityAt ?? state.lastTick ?? '') : String(robot?.activityAt ?? '')

  // what they did at the place they are now
  let didHere: { at: string; text: string }[] = []
  if (key === 'rivet') {
    const needle = placeLabel.replace(/^the\s+/i, '').toLowerCase()
    didHere = newestFirst((state.memory ?? []).filter((m) => m && m.kind === 'act' && String(m.text ?? '').trim()))
      .filter((m) => clean(m.text, 400).toLowerCase().includes(needle))
      .slice(0, 8)
      .map((m) => ({ at: String(m.at ?? ''), text: clean(m.text, 300).replace(/^You\s+/, '') }))
  } else {
    didHere = newestFirst(state.robotEvents ?? [])
      .filter((e) => e && whoHas(e.who, name) && e.place === place)
      .slice(0, 8)
      .map((e) => ({ at: String(e.at ?? ''), text: clean(e.title, 240) }))
  }

  let diary: { at: string; day?: number; text: string }[] = []
  if (key === 'rivet') {
    diary = newestFirst(state.journal ?? [])
      .filter((j) => j && String(j.text ?? '').trim())
      .slice(0, 12)
      .map((j) => ({ at: String(j.at ?? ''), day: j.day, text: clean(j.text, 900) }))
  } else {
    diary = newestFirst(robot?.shelves?.DID ?? [])
      .filter((x) => x && String(x.text ?? '').trim())
      .slice(0, 15)
      .map((x) => ({ at: String(x.at ?? ''), text: clean(x.text, 400) }))
  }

  let thoughts: { at: string; text: string }[] = []
  if (key === 'rivet') {
    const list: { at: string; text: string }[] = []
    if (clean(state.thought)) list.push({ at: String(state.thoughtAt ?? ''), text: clean(state.thought, 300) })
    for (const t of newestFirst(state.thoughtLog ?? [])) {
      const text = clean(t.text, 300)
      if (!text) continue
      if (list.some((x) => x.text === text)) continue
      list.push({ at: String(t.at ?? ''), text })
    }
    thoughts = list.slice(0, 16)
  } else {
    const list: { at: string; text: string }[] = []
    if (clean(robot?.thought)) list.push({ at: String(robot?.thoughtAt ?? ''), text: clean(robot?.thought, 300) })
    for (const t of newestFirst(robot?.thoughts ?? [])) {
      const text = clean(t.text, 300)
      if (!text) continue
      if (list.some((x) => x.text === text)) continue
      list.push({ at: String(t.at ?? ''), text })
    }
    thoughts = list.slice(0, 16)
  }

  let asks: { text: string; status: string; answer: string; day: string }[] = []
  if (key === 'rivet') {
    const req = requestRows(state).map((r) => ({
      text: clean(r.text, 240),
      status: r.status === 'waiting' ? 'open' : 'done',
      answer: clean(r.answer, 240),
      day: clean(r.day, 40),
    }))
    const ask = askRows(state).map((r) => ({
      text: clean(r.text, 240),
      status: r.status === 'open' ? 'open' : 'done',
      answer: clean(r.answer, 240),
      day: clean(r.day, 40),
    }))
    asks = [...req, ...ask]
  } else {
    asks = newestFirst(robot?.shelves?.WANT ?? [])
      .filter((w) => w && String(w.text ?? '').trim())
      .slice(0, 10)
      .map((w) => ({
        text: clean(w.text, 240),
        status: w.done ? 'done' : 'open',
        answer: '',
        day: timeOf(w.at),
      }))
  }

  const meetings = newestFirst(state.robotEvents ?? [])
    .filter((e) => e && e.kind === 'meeting' && whoHas(e.who, name))
    .slice(0, 12)
    .map((e) => ({
      id: String(e.id ?? ''),
      title: clean(e.title, 240),
      at: String(e.at ?? ''),
      placeLabel: clean(e.placeLabel || labelOf(e.place), 120),
      who: (e.who ?? []).map((w) => String(w)),
      lines: (e.lines ?? []).filter((l) => l && clean(l.text)).map((l) => ({ who: String(l.who ?? ''), text: clean(l.text, 500) })),
    }))

  let chat: { at: string; from: 'person' | 'robot'; text: string }[] = []
  if (key === 'rivet') {
    chat = (state.chat ?? [])
      .filter((c) => c && clean(c.text))
      .slice(-20)
      .map((c) => ({ at: String(c.at ?? ''), from: c.from === 'person' ? ('person' as const) : ('robot' as const), text: clean(c.text, 400) }))
  } else {
    chat = (robot?.chat ?? [])
      .filter((c) => c && clean(c.text))
      .slice(-20)
      .map((c) => ({ at: String(c.at ?? ''), from: c.from === 'person' ? ('person' as const) : ('robot' as const), text: clean(c.text, 400) }))
  }

  const meetingsCount = (state.robotEvents ?? []).filter((e) => e && e.kind === 'meeting' && whoHas(e.who, name)).length
  const stats =
    key === 'rivet'
      ? [
          { label: 'now at', value: placeLabel },
          { label: 'day', value: String(state.day ?? '') },
          { label: 'real acts kept', value: String((state.memory ?? []).filter((m) => m && m.kind === 'act').length) },
          { label: 'meetings kept', value: String(meetingsCount) },
          { label: 'diary entries kept', value: String((state.journal ?? []).length) },
          { label: 'thoughts kept', value: String((state.thoughtLog ?? []).length) },
          { label: 'asks kept', value: String((state.hisAsks ?? []).length + (state.hisRequests ?? []).length) },
        ]
      : [
          { label: 'now at', value: placeLabel },
          { label: 'voice', value: voice },
          { label: 'DID lines', value: String((robot?.shelves?.DID ?? []).length) },
          { label: 'LIKE lines', value: String((robot?.shelves?.LIKE ?? []).length) },
          { label: 'LEARNED lines', value: String((robot?.shelves?.LEARNED ?? []).length) },
          { label: 'WANT lines', value: String((robot?.shelves?.WANT ?? []).length) },
          { label: 'meetings kept', value: String(meetingsCount) },
          { label: 'talk lines kept', value: String((robot?.chat ?? []).length) },
        ]

  return {
    key,
    name,
    colour,
    colourHex,
    voice,
    placeKey: place,
    placeLabel,
    me,
    activity,
    activityAt,
    didHere,
    diary,
    thoughts,
    asks,
    meetings,
    chat,
    stats,
  }
}

function whoHas(who: unknown, name: string): boolean {
  return Array.isArray(who) && who.some((w) => String(w) === name)
}

function rowList(rows: { when?: string; main: string; extra?: string; cls?: string }[]): string {
  if (!rows.length) return '<li class="none">nothing recorded yet</li>'
  return rows
    .map(
      (r) =>
        `<li class="${r.cls ?? ''}">${r.when ? `<span class="when">${esc(r.when)}</span>` : ''}<span class="what">${esc(r.main)}</span>${
          r.extra ? `<span class="line">${r.extra}</span>` : ''
        }</li>`,
    )
    .join('')
}

function bodyHtml(v: RobotView): string {
  const sections: Section[] = []

  sections.push({
    title: 'who they are',
    html: `<p><b>${esc(v.name)}</b> · ${esc(v.colour)} · at ${esc(v.placeLabel)}</p><p class="robotMe">ME: ${esc(v.me || `I am ${v.name}.`)}</p>`,
  })

  sections.push({
    title: 'right now',
    html: `<p>${esc(v.activity || `standing at ${v.placeLabel}`)} at ${esc(v.placeLabel)}${
      v.activityAt ? ` <span class="when">${esc(timeOf(v.activityAt))}</span>` : ''
    }</p>`,
  })

  sections.push({
    title: `what they did at ${v.placeLabel}`,
    html: `<ul class="robotRows">${rowList(
      v.didHere.map((d) => ({ when: timeOf(d.at), main: d.text, cls: '' })),
    )}</ul>`,
  })

  sections.push({
    title: 'their diary',
    html: `<ul class="robotRows">${rowList(
      v.diary.map((d) => ({
        when: `${d.day ? `day ${d.day} · ` : ''}${timeOf(d.at)}`,
        main: d.text,
      })),
    )}</ul>`,
  })

  sections.push({
    title: 'their thoughts',
    html: `<ul class="robotRows">${rowList(v.thoughts.map((t) => ({ when: timeOf(t.at) || dayTimeOf(t.at), main: t.text })))}</ul>`,
  })

  sections.push({
    title: 'what they ask',
    html: `<ul class="robotRows">${rowList(
      v.asks.map((a) => ({
        when: `${a.status}${a.day ? ` · ${a.day}` : ''}`,
        main: a.text,
        extra: a.answer ? `Corbin said: ${a.answer}` : '',
      })),
    )}</ul>`,
  })

  const meetingHtml = v.meetings.length
    ? `<ul class="robotRows">${v.meetings
        .map((m) => {
          const lines = m.lines
            .map((l) => `<span class="what line"><b>${esc(l.who)}</b> ${esc(l.text)}</span>`)
            .join('')
          return `<li class="isMeeting"><span class="when">${esc(timeOf(m.at))} · ${esc(m.placeLabel)}</span><span class="what">${esc(
            m.title,
          )}</span>${lines}</li>`
        })
        .join('')}</ul>`
    : '<ul class="robotRows"><li class="none">no meeting yet</li></ul>'
  sections.push({ title: 'their meetings, every line', html: meetingHtml })

  const chatHtml = v.chat.length
    ? `<div class="robotChat">${v.chat
        .map(
          (c) =>
            `<div class="robotSay ${c.from === 'person' ? 'fromPerson' : 'fromRobot'}"><span class="who">${esc(
              c.from === 'person' ? 'you' : v.name,
            )}${c.at ? ` · ${esc(timeOf(c.at))}` : ''}</span>${esc(c.text)}</div>`,
        )
        .join('')}</div>`
    : '<p class="robotTalkNote">nothing said yet. Type a message below.</p>'
  sections.push({ title: 'talk with them', html: chatHtml })

  const statsHtml = `<details class="robotStats"><summary>stats</summary><dl>${v.stats
    .map((s) => `<dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd>`)
    .join('')}</dl></details>`

  return (
    sections.map((s) => `<section class="robotSection"><h3>${esc(s.title)}</h3>${s.html}</section>`).join('') +
    statsHtml
  )
}

export function makeRobotPage(opts?: { onClose?: () => void }): {
  open: (key: RobotKey) => void
  close: () => void
  isOpen: () => boolean
  current: () => RobotKey | null
  update: (state: CreatureState) => void
} {
  const host = document.getElementById('robotPage') as HTMLElement | null
  const body = document.getElementById('robotBody') as HTMLElement | null
  const nameEl = document.getElementById('robotName') as HTMLElement | null
  const colourEl = document.getElementById('robotColour') as HTMLElement | null
  const dotEl = document.getElementById('robotDot') as HTMLElement | null
  const closeBtn = document.getElementById('robotClose') as HTMLButtonElement | null
  const form = document.getElementById('robotTalkForm') as HTMLFormElement | null
  const input = document.getElementById('robotTalkInput') as HTMLInputElement | null
  const sendBtn = form?.querySelector('button') as HTMLButtonElement | null

  let current: RobotKey | null = null
  let latest: PageState | null = null
  let timer: number | null = null
  let sending = false
  let note = ''

  const render = (): void => {
    if (!current || !latest || !body) return
    const v = viewOf(latest, current)
    if (nameEl) nameEl.textContent = v.name
    if (colourEl) colourEl.textContent = v.colour
    if (dotEl) dotEl.style.background = v.colourHex
    if (input) {
      input.placeholder = `say something to ${v.name}`
      input.setAttribute('aria-label', `say something to ${v.name}`)
    }
    const html = bodyHtml(v) + (note ? `<p class="robotTalkNote">${esc(note)}</p>` : '')
    const keep = body.scrollTop
    if (body.dataset.sig !== html) {
      body.dataset.sig = html
      body.innerHTML = html
      body.scrollTop = keep
    }
  }

  const stopTimer = (): void => {
    if (timer !== null) {
      window.clearInterval(timer)
      timer = null
    }
  }

  const open = (key: RobotKey): void => {
    if (!ROBOT_KEYS.includes(key)) return
    current = key
    note = ''
    if (host) {
      host.hidden = false
      host.setAttribute('aria-hidden', 'false')
    }
    if (body) body.scrollTop = 0
    render()
    stopTimer()
    timer = window.setInterval(() => {
      void refreshLive()
    }, 4000)
    void refreshLive()
  }

  const close = (): void => {
    if (!current) return
    current = null
    stopTimer()
    if (host) {
      host.hidden = true
      host.setAttribute('aria-hidden', 'true')
    }
    opts?.onClose?.()
  }

  closeBtn?.addEventListener('click', () => close())
  window.addEventListener(
    'keydown',
    (e) => {
      if (current && e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        close()
      }
    },
    true,
  )

  form?.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (!current || sending || !input) return
    const words = input.value.trim()
    if (!words) return
    input.value = ''
    sending = true
    if (sendBtn) sendBtn.disabled = true
    note = `sending to ${current === 'rivet' ? 'Rivet' : current}...`
    render()
    let ok = false
    if (current === 'rivet') {
      ok = await sendSignal(latest && hasOpenAsk(latest) ? 'answer' : 'ask', '', words.slice(0, 200))
    } else {
      ok = await sendSignal('robot_ask', current, words.slice(0, 200))
    }
    note = ok ? 'sent. the reply will appear here when it is written.' : 'did not send. Check the connection and try again.'
    sending = false
    if (sendBtn) sendBtn.disabled = false
    render()
    void refreshLive()
  })

  onLive((s) => {
    latest = s as PageState
    render()
  })

  return {
    open,
    close,
    isOpen: () => current !== null,
    current: () => current,
    update: (s: CreatureState) => {
      latest = s as PageState
      render()
    },
  }
}

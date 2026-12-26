import type { CreatureState, Neighbour } from '../shared/types'
import { spotOf, type Made } from '../shared/zoo'
import { hasOpenAsk, askRows } from '../shared/asks'
import { requestRows } from '../shared/requests'
import { sendSignal } from './signals'
import { onLive, refreshLive } from './mind-view'
import { distinctDiaryEntries } from './diary'
import { drawPicture } from './picture'
import { galleryCaptionOf, galleryTitleOf } from '../shared/painting-talk'
import { imageUrlFromParseJson, wikiParseUrl } from '../shared/cafe-picture'

/**
 * Piece 55: a robot's own page, redesigned as one calm page.
 * Header, switcher row, and one line of what they do now, then one tab row
 * (now, diary, art, thoughts, asks, meetings, talk). Newest first.
 * The talk box is pinned at the bottom and shown only on the talk tab.
 */

export type RobotKey = 'rivet' | 'cog' | 'pip' | 'moss' | 'ruby'
const ROBOT_KEYS: RobotKey[] = ['rivet', 'cog', 'pip', 'moss', 'ruby']
type RTab = 'now' | 'diary' | 'thoughts' | 'asks' | 'meetings' | 'talk' | 'art'

type PageState = CreatureState & {
  soul?: { memory?: { purpose?: { words?: string; at?: string } } }
  made?: Made[]
}

const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const clean = (v: unknown, max = 400): string => {
  const text = String(v ?? '').replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return `${(space > 24 ? cut.slice(0, space) : cut).replace(/[,\s]+$/, '')}`
}

const timeOf = (iso?: string | null): string => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const newestFirst = <T extends { at?: string }>(list: T[] | undefined): T[] =>
  [...(list ?? [])]
    .filter((x) => x && String(x.at ?? ''))
    .sort((a, b) => Date.parse(String(b.at)) - Date.parse(String(a.at)))

const labelOf = (key: unknown): string => spotOf(String(key ?? 'middle') as Parameters<typeof spotOf>[0]).label

type RobotView = {
  key: RobotKey
  name: string
  colour: string
  colourHex: string
  voice: string
  placeLabel: string
  activity: string
  activityAt: string
  didHere: { at: string; text: string }[]
  diary: { at: string; day?: number; text: string }[]
  art: Made[]
  thoughts: { at: string; text: string }[]
  asks: { text: string; status: string; answer: string; day: string }[]
  meetings: { id: string; title: string; at: string; placeLabel: string; lines: { who: string; text: string }[] }[]
  chat: { at: string; from: 'person' | 'robot'; text: string }[]
  stats: { label: string; value: string }[]
}

const NEIGHBOUR_COLOURS: Record<string, string> = {
  cog: '#c79a5b',
  pip: '#5b9bd5',
  moss: '#6fa35a',
  ruby: '#d9664f',
}

function whoHas(who: unknown, name: string): boolean {
  return Array.isArray(who) && who.some((w) => String(w) === name)
}

function viewOf(state: PageState, key: RobotKey): RobotView {
  const placeKey = key === 'rivet' ? String(state.place ?? 'middle') : ''
  const neighbours = Array.isArray(state.neighbours) ? state.neighbours : []
  const robot: Neighbour | undefined = key === 'rivet' ? undefined : neighbours.find((r) => r && r.id === key) ?? undefined
  const place = key === 'rivet' ? placeKey : String(robot?.place ?? 'middle')
  const placeLabel = labelOf(place)
  const name = key === 'rivet' ? String(state.name || 'Rivet') : String(robot?.name || key)
  const colour = key === 'rivet' ? 'silver' : String(robot?.colour || '')
  const colourHex = key === 'rivet' ? '#9aa1a8' : NEIGHBOUR_COLOURS[key] ?? '#9aa1a8'
  const voice = key === 'rivet' ? 'Rivet, his own voice' : String(robot?.voice || '')

  const talking =
    key === 'rivet'
      ? (Array.isArray(state.neighbours) ? state.neighbours : []).find(
          (r) => r && r.place === state.place && r.lastAction === 'meet' && /talking with Rivet/.test(String(r.activity ?? '')),
        )
      : undefined
  const activity =
    key === 'rivet'
      ? talking
        ? `talking with ${talking.name} at ${placeLabel}`
        : clean(state.activity, 240)
      : clean(robot?.activity, 240)
  const activityAt = key === 'rivet' ? String(state.activityAt ?? state.lastTick ?? '') : String(robot?.activityAt ?? '')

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
    diary = distinctDiaryEntries(
      newestFirst(state.journal ?? []).map((j) => ({ at: String(j.at ?? ''), day: j.day, text: String(j.text ?? '') })),
    ).slice(0, 20)
  } else {
    diary = distinctDiaryEntries(
      newestFirst(state.journaling ?? [])
        .filter((j) => j && j.who === name && String(j.text ?? '').trim())
        .map((j) => ({ at: String(j.at ?? ''), text: String(j.text ?? '') })),
    ).slice(0, 20)
  }

  const art = newestFirst(state.made ?? [])
    .filter((m) => m && m.kind === 'painting' && m.drawing)
    .slice(0, 12)

  let thoughts: { at: string; text: string }[] = []
  {
    const list: { at: string; text: string }[] = []
    if (key === 'rivet') {
      if (clean(state.thought)) list.push({ at: String(state.thoughtAt ?? ''), text: clean(state.thought, 300) })
      for (const t of newestFirst(state.thoughtLog ?? [])) {
        const text = clean(t.text, 300)
        if (!text || list.some((x) => x.text === text)) continue
        list.push({ at: String(t.at ?? ''), text })
      }
    } else {
      if (clean(robot?.thought)) list.push({ at: String(robot?.thoughtAt ?? ''), text: clean(robot?.thought, 300) })
      for (const t of newestFirst(robot?.thoughts ?? [])) {
        const text = clean(t.text, 300)
        if (!text || list.some((x) => x.text === text)) continue
        list.push({ at: String(t.at ?? ''), text })
      }
    }
    thoughts = list.slice(0, 20)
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
    asks = [...req.filter((r) => r.status === 'open'), ...ask.filter((r) => r.status === 'open'), ...req.filter((r) => r.status !== 'open'), ...ask.filter((r) => r.status !== 'open')]
  } else {
    asks = newestFirst(robot?.shelves?.WANT ?? [])
      .filter((w) => w && String(w.text ?? '').trim())
      .slice(0, 12)
      .map((w) => ({ text: clean(w.text, 240), status: w.done ? 'done' : 'open', answer: '', day: timeOf(w.at) }))
  }

  const meetings = newestFirst(state.robotEvents ?? [])
    .filter((e) => e && (e.kind === 'meeting' || (e.kind === 'work' && (e.lines ?? []).length)) && whoHas(e.who, name))
    .slice(0, 12)
    .map((e) => ({
      id: String(e.id ?? ''),
      title: clean(e.title, 240),
      at: String(e.at ?? ''),
      placeLabel: clean(e.placeLabel || labelOf(e.place), 120),
      lines: (e.lines ?? []).filter((l) => l && clean(l.text)).map((l) => ({ who: String(l.who ?? ''), text: clean(l.text, 500) })),
    }))

  const rawChat = key === 'rivet' ? state.chat ?? [] : robot?.chat ?? []
  const chat = rawChat
    .filter((c) => c && clean(c.text))
    .slice(-30)
    .reverse()
    .map((c) => ({ at: String(c.at ?? ''), from: c.from === 'person' ? ('person' as const) : ('robot' as const), text: clean(c.text, 400) }))

  const meetingsCount = (state.robotEvents ?? []).filter((e) => e && (e.kind === 'meeting' || (e.kind === 'work' && (e.lines ?? []).length)) && whoHas(e.who, name)).length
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

  return { key, name, colour, colourHex, voice, placeLabel, activity, activityAt, didHere, diary, art, thoughts, asks, meetings, chat, stats }
}

function rowsHtml(rows: { when?: string; main: string; extra?: string; lines?: { who: string; text: string }[] }[], empty: string): string {
  if (!rows.length) return `<p class="none">${esc(empty)}</p>`
  return `<ul class="robotRows">${rows
    .map(
      (r) =>
        `<li>${r.when ? `<span class="when">${esc(r.when)}</span>` : ''}<span class="what">${esc(r.main)}</span>${
          r.extra ? `<span class="line">${r.extra}</span>` : ''
        }${(r.lines ?? []).map((l) => `<span class="what line"><b>${esc(l.who)}</b> ${esc(l.text)}</span>`).join('')}</li>`,
    )
    .join('')}</ul>`
}

const cafeCard = (state?: PageState | null): string => {
  const picture = state?.cafePicture
  if (!picture) return ''
  const img = picture.imageUrl
    ? `<img class="cafePic" src="${esc(picture.imageUrl)}" alt="${esc(`the cafe picture of ${picture.title}`)}" referrerpolicy="no-referrer" />`
    : ''
  const raw = clean(picture.lines[1] || picture.lines[0] || '', 180)
  const line = raw.match(/^(.+?[.!?])(?:\s|$)/)?.[1] || raw
  return `<div class="cafeCard">${img}<p class="cafeSeen">The internet cafe showed ${esc(picture.title)}.${line ? ` ${esc(line)}` : ''}</p></div>`
}

function tabHtml(v: RobotView, tab: RTab, state?: PageState | null): string {
  if (tab === 'now') {
    const lookingAtCafe = /cafe picture|internet cafe/i.test(`${v.activity} ${v.placeLabel}`)
    const cafe = v.key === 'rivet' || lookingAtCafe ? cafeCard(state) : ''
    if (v.key !== 'rivet') {
      const own = `<ul class="robotRows"><li><span class="what">${esc(v.activity || `standing at ${v.placeLabel}`)}</span><span class="line">at ${esc(v.placeLabel)}</span></li>${
        v.thoughts[0] ? `<li><span class="what">${esc(v.thoughts[0].text)}</span><span class="line">this robot's own thought</span></li>` : ''
      }</ul>`
      return `${cafe}${own}`
    }
    const rows = state
      ? ROBOT_KEYS.map((key) => {
          const other = viewOf(state, key)
          return `<li><span class="what"><b>${esc(other.name)}</b> ${esc(other.activity || `at ${other.placeLabel}`)}</span><span class="line">at ${esc(other.placeLabel)}</span></li>`
        }).join('')
      : `<li><span class="what">${esc(v.activity || `standing at ${v.placeLabel}`)}</span><span class="line">at ${esc(v.placeLabel)}</span></li>`
    return `${cafe}<ul class="robotRows">${rows}</ul>`
  }
  if (tab === 'diary') {
    const rows = v.diary.map((d) => ({ when: `${d.day ? `day ${d.day} · ` : ''}${timeOf(d.at)}`, main: d.text }))
    return rowsHtml(rows, 'no diary entries yet')
  }
  if (tab === 'art') {
    if (!v.art.length) return '<p class="none">no pictures in the gallery yet</p>'
    return `<ul class="robotArt">${v.art
      .map((item) => {
        const who = item.who || 'Rivet'
        const caption = galleryCaptionOf(item) || galleryTitleOf(item.title) || 'a painting'
        return `<li class="painting" data-pic="${esc(item.id)}"><canvas class="thumb" width="160" height="120" data-paint="${esc(item.id)}"></canvas><span class="madeTitle">${esc(who)} · ${esc(galleryTitleOf(item.title) || 'a painting')}</span><span class="madeWhen">${esc(caption)}</span></li>`
      })
      .join('')}</ul>`
  }
  if (tab === 'thoughts') {
    return rowsHtml(
      v.thoughts.map((t) => ({ when: timeOf(t.at), main: t.text })),
      'no thoughts yet',
    )
  }
  if (tab === 'asks') {
    return rowsHtml(
      v.asks.map((a) => ({
        when: `${a.status === 'open' ? 'waiting' : 'answered'}${a.day ? ` · ${a.day}` : ''}`,
        main: a.text,
        extra: a.answer ? `you said: ${esc(a.answer)}` : '',
      })),
      'no asks yet',
    )
  }
  if (tab === 'meetings') {
    return rowsHtml(
      v.meetings.map((m) => ({
        when: `${timeOf(m.at)} · ${m.placeLabel}`,
        main: m.title,
        lines: m.lines.map((l) => ({ who: l.who, text: esc(l.text) })),
      })),
      'no meetings yet',
    )
  }
  if (v.chat.length) {
    return `<div class="robotChat">${v.chat
      .map(
        (c) =>
          `<div class="robotSay ${c.from === 'person' ? 'fromPerson' : 'fromRobot'}"><span class="who">${esc(
            c.from === 'person' ? 'you' : v.name,
          )}${c.at ? ` · ${esc(timeOf(c.at))}` : ''}</span>${esc(c.text)}</div>`,
      )
      .join('')}</div>`
  }
  return '<p class="none">nothing said yet. Type a message below.</p>'
}

export function makeRobotPage(opts?: { onOpen?: () => void; onClose?: () => void; onSelect?: (key: RobotKey) => void; docked?: () => boolean }): {
  open: (key: RobotKey, startTab?: RTab) => void
  close: () => void
  isOpen: () => boolean
  current: () => RobotKey | null
  update: (state: CreatureState) => void
} {
  const host = document.getElementById('robotPage')
  const body = document.getElementById('robotBody')
  const lead = document.getElementById('robotLead')
  const nameEl = document.getElementById('robotName')
  const colourEl = document.getElementById('robotColour')
  const placeEl = document.getElementById('robotPlace')
  const dotEl = document.getElementById('robotDot')
  const closeBtn = document.getElementById('robotClose') as HTMLButtonElement | null
  const form = document.getElementById('robotTalkForm') as HTMLFormElement | null
  const input = document.getElementById('robotTalkInput') as HTMLInputElement | null
  const sendBtn = form?.querySelector('button') as HTMLButtonElement | null
  const tabsHost = document.getElementById('robotTabs')
  const switchHost = document.getElementById('robotSwitch')

  let current: RobotKey | null = null
  let tab: RTab = 'diary'
  let latest: PageState | null = null
  let timer: number | null = null
  let sending = false
  let note = ''
  const tabButtons = Array.from(tabsHost?.querySelectorAll('[data-rtab]') ?? []) as HTMLButtonElement[]
  const switchButtons = Array.from(switchHost?.querySelectorAll('[data-robot]') ?? []) as HTMLButtonElement[]

  const paintTabs = (): void => {
    for (const b of tabButtons) {
      const on = b.dataset.rtab === tab
      b.classList.toggle('on', on)
      b.setAttribute('aria-selected', on ? 'true' : 'false')
    }
    if (form) form.hidden = tab !== 'talk' || current === null
  }

  const render = (): void => {
    if (!current || !latest) return
    const v = viewOf(latest, current)
    if (nameEl) nameEl.textContent = v.name
    if (colourEl) colourEl.textContent = v.colour
    if (placeEl) placeEl.textContent = `at ${v.placeLabel}`
    if (dotEl) dotEl.style.background = v.colourHex
    for (const b of switchButtons) b.classList.toggle('on', b.dataset.robot === current)
    if (lead) {
      const html = `<p class="nowLineRobot">${esc(v.activity || `standing at ${v.placeLabel}`)}${
        v.activityAt ? ` · ${esc(timeOf(v.activityAt))}` : ''
      }</p>`
      if (lead.dataset.sig !== html) {
        lead.dataset.sig = html
        lead.innerHTML = html
      }
    }
    paintTabs()
    if (body) {
      const html =
        tabHtml(v, tab, latest) +
        (current || tab === 'talk' ? `<p class="robotTalkNote" id="robotNote"${note ? '' : ' hidden'}>${esc(note)}</p>` : '') +
        (tab === 'now'
          ? ''
          : `<details class="robotStats"><summary>stats</summary><dl>${v.stats
              .map((s) => `<dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd>`)
              .join('')}</dl></details>`)
      const artSig = tab === 'art' ? v.art.map((item) => item.id).join(',') : ''
      const cafeSig = `${latest.cafePicture?.title ?? ''}|${latest.cafePicture?.imageUrl ?? ''}`
      if (body.dataset.sig !== `${current}|${tab}|${note}|${artSig}|${v.diary[0]?.text ?? ''}|${cafeSig}`) {
        body.dataset.sig = `${current}|${tab}|${note}|${artSig}|${v.diary[0]?.text ?? ''}|${cafeSig}`
        const keep = body.scrollTop
        body.innerHTML = html
        body.scrollTop = keep
        if (tab === 'art') {
          for (const item of v.art) {
            const canvas = body.querySelector(`[data-paint="${item.id}"]`) as HTMLCanvasElement | null
            if (canvas && item.drawing) drawPicture(canvas.getContext('2d')!, item.drawing)
          }
        }
      }
    }
    if (input) {
      input.placeholder = `say something to ${v.name}`
      input.setAttribute('aria-label', `say something to ${v.name}`)
    }
  }

  const stopTimer = (): void => {
    if (timer !== null) {
      window.clearInterval(timer)
      timer = null
    }
  }

  const open = (key: RobotKey, startTab?: RTab): void => {
    if (!ROBOT_KEYS.includes(key)) return
    const wasOpen = current !== null
    current = key
    note = ''
    tab = startTab ?? 'now'
    if (body) body.scrollTop = 0
    if (host) {
      host.hidden = false
      host.setAttribute('aria-hidden', 'false')
    }
    if (!wasOpen) opts?.onOpen?.()
    opts?.onSelect?.(key)
    render()
    stopTimer()
    timer = window.setInterval(() => {
      void refreshLive()
    }, 8000)
    void refreshLive()
  }

  const close = (): void => {
    if (!current) return
    // On a desktop window the robot panel stays beside the map.
    if (opts?.docked?.()) {
      open('rivet', 'meetings')
      return
    }
    current = null
    stopTimer()
    if (host) {
      host.hidden = true
      host.setAttribute('aria-hidden', 'true')
    }
    opts?.onClose?.()
  }

  closeBtn?.addEventListener('click', () => close())
  for (const b of tabButtons) {
    b.addEventListener('click', () => {
      tab = (b.dataset.rtab as RTab) || 'diary'
      if (body) body.scrollTop = 0
      render()
    })
  }
  for (const b of switchButtons) {
    b.addEventListener('click', () => {
      const key = b.dataset.robot as RobotKey
      if (key && ROBOT_KEYS.includes(key)) open(key)
    })
  }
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
    const target = current
    if (target === 'rivet') ok = await sendSignal(latest && hasOpenAsk(latest) ? 'answer' : 'ask', '', words.slice(0, 200))
    else ok = await sendSignal('robot_ask', target, words.slice(0, 200))
    note = ok ? 'sent. the reply will appear here when it is written.' : 'did not send. Check the connection and try again.'
    sending = false
    if (sendBtn) sendBtn.disabled = false
    render()
    void refreshLive()
  })

  const fillCafeImage = async (s: PageState): Promise<void> => {
    const picture = s.cafePicture
    if (!picture || picture.imageUrl) return
    const title = picture.wikiTitle || picture.title
    const url = wikiParseUrl(title)
    if (!url) return
    try {
      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) return
      const imageUrl = imageUrlFromParseJson(await res.json())
      if (!imageUrl) return
      picture.imageUrl = imageUrl
      render()
    } catch {
      // the cafe lines still show what he saw if the photograph cannot be read
    }
  }

  onLive((s) => {
    latest = s as PageState
    render()
    void fillCafeImage(latest)
  })

  return {
    open,
    close,
    isOpen: () => current !== null,
    current: () => current,
    update: (s: CreatureState) => {
      latest = s as PageState
      render()
      void fillCafeImage(latest)
    },
  }
}

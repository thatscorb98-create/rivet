/**
 * Piece 78: the Ideas pane, the robot-to-robot feed and each robot's page.
 *
 * Everything here reads real state only: showings, ideas, objections, circles
 * and their real customs. No words are invented on the page.
 */

import type { Circle, CreatureState, Showing } from '../shared/types'
import { spotOf } from '../shared/zoo'
import { onLive } from './mind-view'

type RobotKey = 'rivet' | 'cog' | 'pip' | 'moss' | 'ruby'
const ROBOT_KEYS: RobotKey[] = ['rivet', 'cog', 'pip', 'moss', 'ruby']
const ROBOTS: Record<RobotKey, { name: string; colour: string; hex: string }> = {
  rivet: { name: 'Rivet', colour: 'silver', hex: '#9aa1a8' },
  cog: { name: 'Cog', colour: 'brass', hex: '#c79a5b' },
  pip: { name: 'Pip', colour: 'blue', hex: '#5b9bd5' },
  moss: { name: 'Moss', colour: 'green', hex: '#6fa35a' },
  ruby: { name: 'Ruby', colour: 'red', hex: '#d9664f' },
}

const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const clean = (v: unknown, max = 500): string => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

const timeOf = (iso?: string | null): string => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const newestFirst = <T extends { at?: string }>(list: T[] | undefined): T[] =>
  [...(list ?? [])].filter(Boolean).sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))

const labelOf = (key: unknown): string => spotOf(String(key ?? 'middle') as Parameters<typeof spotOf>[0]).label

const nameOf = (s: CreatureState, key: RobotKey): string => {
  if (key === 'rivet') return clean(s.name || 'Rivet', 40) || 'Rivet'
  return (s.neighbours ?? []).find((r) => r && r.id === key)?.name || ROBOTS[key].name
}

function circleSentence(c: Circle): string {
  const members = c.members.length ? c.members.join(', ') : 'no members'
  const base = `${c.name}${c.status === 'ended' ? ' ended' : ''}: ${c.custom}. Members: ${members}.`
  const lastLeft = c.left.length ? ` Last left: ${c.left[c.left.length - 1].name} said "${c.left[c.left.length - 1].why}".` : ''
  return `${base}${lastLeft}`
}

function showingSentence(x: Showing): string {
  if (x.outcome === 'busy') return `${x.from} wanted to show ${x.to} "${x.title}", but ${x.to} was busy.`
  if (x.outcome === 'refused') return `${x.from} showed ${x.to} "${x.title}". ${x.to} refused to look.`
  const reaction =
    x.reaction === 'adopt'
      ? `${x.to} took up the idea.`
      : x.reaction === 'argue' && x.objection
        ? `${x.to} argued: "${x.objection}".`
        : x.reaction === 'ignore'
          ? `${x.to} did not take up the idea.`
          : ''
  return `${x.from} showed ${x.to} "${x.title}". ${x.to} said: ${x.response || ''}${reaction ? ` ${reaction}` : ''}`
}

function renderIdeas(s: CreatureState): void {
  const host = document.getElementById('ideasList')
  if (host) {
    const live = newestFirst((s.ideas ?? []).filter((i) => i && i.active))
    if (!live.length) {
      host.innerHTML = '<p class="none">no live ideas yet. a robot can form one after a thought or a showing.</p>'
    } else {
      host.innerHTML = live
        .map((i) => {
          const circle = (s.circles ?? []).find((c) => c && c.ideaId === i.id && c.status === 'live')
          const holders = i.holders.map((h) => `${esc(h.name)} (${esc(h.words)})`).join(', ')
          const credited = i.holders
            .filter((h) => h.creditedTo && h.creditedTo !== h.name)
            .map((h) => `${esc(h.name)} credited ${esc(h.creditedTo)}`)
            .join(', ')
          const objections = i.objections.length
            ? `<div class="ideaMeta">objects: ${i.objections.map((o) => `${esc(o.name)}: "${esc(o.words)}"`).join('; ')}</div>`
            : ''
          const circleHtml = circle
            ? `<div class="ideaMeta">circle: ${esc(circle.name)} · custom: ${esc(circle.custom)} · members: ${esc(circle.members.join(', ') || 'none')}</div>`
            : ''
          return `<div class="ideaRow"><div class="ideaWords">${esc(i.words)}</div><div class="ideaMeta">first said by ${esc(i.by)}${credited ? ` · ${credited}` : ''}</div><div class="ideaMeta">held by ${holders || 'nobody'}</div>${objections}${circleHtml}<div class="ideaMeta">why: ${esc(i.why)}</div></div>`
        })
        .join('')
    }
  }
  const feed = document.getElementById('robotFeed')
  if (feed) {
    const rows = newestFirst(
      (s.robotEvents ?? []).filter((e) => e && (e.kind === 'showing' || e.kind === 'idea' || e.kind === 'circle')),
    ).slice(0, 30)
    if (!rows.length) {
      feed.innerHTML = '<p class="none">no showings, ideas or circles yet.</p>'
    } else {
      feed.innerHTML = rows
        .map(
          (e) =>
            `<div class="feedRow"><div class="feedWhen">${esc(timeOf(e.at))}${e.placeLabel ? ` · ${esc(e.placeLabel)}` : ''}</div><div class="feedText">${esc(e.title)}</div></div>`,
        )
        .join('')
    }
  }
}

function robotPageBody(s: CreatureState, key: RobotKey, tab: string): string {
  const name = nameOf(s, key)
  const robot = key === 'rivet' ? null : (s.neighbours ?? []).find((r) => r && r.id === key) ?? null
  if (tab === 'ideas') {
    const showings = newestFirst((s.showings ?? []).filter((x) => x && (x.from === name || x.to === name)))
    const ideas = newestFirst(
      (s.ideas ?? []).filter(
        (i) =>
          i &&
          (i.by === name ||
            i.holders.some((h) => h.name === name) ||
            i.objections.some((o) => o.name === name)),
      ),
    )
    const circles = newestFirst(
      (s.circles ?? []).filter(
        (c) => c && (c.members.includes(name) || c.left.some((l) => l.name === name)),
      ),
    )
    const events = newestFirst(
      (s.robotEvents ?? []).filter(
        (e) =>
          e &&
          (e.kind === 'showing' || e.kind === 'idea' || e.kind === 'circle') &&
          Array.isArray(e.who) &&
          e.who.includes(name),
      ),
    ).slice(0, 20)
    const section = (title: string, body: string): string =>
      `<div class="rpSection"><div class="rpHead">${esc(title)}</div>${body}</div>`
    const showingHtml = showings.length
      ? `<ul class="rpList">${showings
          .map((x) => `<li><span class="rpWhen">${esc(timeOf(x.at))}</span>${esc(showingSentence(x))}</li>`)
          .join('')}</ul>`
      : '<p class="none">no showings yet.</p>'
    const ideaHtml = ideas.length
      ? `<ul class="rpList">${ideas
          .map((i) => {
            const held = i.holders.some((h) => h.name === name)
            const ownObj = i.objections.find((o) => o.name === name)
            const circle = (s.circles ?? []).find((c) => c && c.ideaId === i.id)
            const bits = [
              `${held ? 'holds it' : 'does not hold it'}`,
              i.by === name ? 'first said it' : `first said by ${i.by}`,
              ownObj ? `argues: "${ownObj.words}"` : '',
              i.objections.length ? `objections: ${i.objections.map((o) => `${o.name}: "${o.words}"`).join('; ')}` : '',
              circle ? `${circle.name} (${circle.status}): ${circle.custom}` : '',
            ].filter(Boolean)
            return `<li><span class="rpWhen">${esc(timeOf(i.at))}</span><b>${esc(i.words)}</b> — ${esc(bits.join(' · '))}<div class="rpWhy">why: ${esc(i.why)}</div></li>`
          })
          .join('')}</ul>`
      : '<p class="none">no ideas yet.</p>'
    const circleHtml = circles.length
      ? `<ul class="rpList">${circles
          .map((c) => {
            const left = c.left.filter((l) => l.name === name)
            const customs = c.customs.map((x) => `${timeOf(x.at)}: ${x.text}`).join(' ')
            return `<li><span class="rpWhen">${esc(timeOf(c.at))}</span>${esc(circleSentence(c))}${left.length ? ` ${esc(name)} left: "${esc(left[left.length - 1].why)}".` : ''}${customs ? `<div class="rpWhy">done together: ${esc(customs)}</div>` : ''}</li>`
          })
          .join('')}</ul>`
      : '<p class="none">no circles yet.</p>'
    const feedHtml = events.length
      ? `<ul class="rpList">${events
          .map((e) => `<li><span class="rpWhen">${esc(timeOf(e.at))}</span>${esc(e.title)}</li>`)
          .join('')}</ul>`
      : '<p class="none">no showings or ideas yet.</p>'
    return [
      section('showings', showingHtml),
      section('ideas and objections', ideaHtml),
      section('circles', circleHtml),
      section('robot-to-robot feed', feedHtml),
    ].join('')
  }
  if (tab === 'diary') {
    const rows = key === 'rivet'
      ? newestFirst(s.journal ?? []).map((j) => ({ at: j.at, text: j.text }))
      : newestFirst(robot?.shelves?.DID ?? []).map((x) => ({ at: x.at, text: x.text }))
    return rows.length
      ? `<ul class="rpList">${rows.slice(0, 20).map((r) => `<li><span class="rpWhen">${esc(timeOf(r.at))}</span>${esc(clean(r.text, 500))}</li>`).join('')}</ul>`
      : '<p class="none">no diary entries yet.</p>'
  }
  if (tab === 'thoughts') {
    const rows = key === 'rivet'
      ? [{ at: s.thoughtAt ?? '', text: s.thought }, ...(s.thoughtLog ?? []).slice().reverse()]
      : [{ at: robot?.thoughtAt ?? '', text: robot?.thought }, ...(robot?.thoughts ?? []).slice().reverse()]
    const seen = new Set<string>()
    const list = rows.filter((r) => {
      const t = clean(r?.text, 400)
      if (!t || seen.has(t)) return false
      seen.add(t)
      return true
    })
    return list.length
      ? `<ul class="rpList">${list.slice(0, 20).map((r) => `<li><span class="rpWhen">${esc(timeOf(r.at))}</span>${esc(clean(r.text, 400))}</li>`).join('')}</ul>`
      : '<p class="none">no thoughts yet.</p>'
  }
  if (tab === 'asks') {
    const rows: { at?: string; text: string }[] = []
    if (key === 'rivet') {
      for (const r of s.hisRequests ?? []) rows.push({ at: r.at, text: clean(r.text, 300) })
      for (const a of s.hisAsks ?? []) rows.push({ at: a.at, text: clean(a.text, 300) })
    } else {
      for (const w of robot?.shelves?.WANT ?? []) rows.push({ at: w.at, text: clean(w.text, 300) })
    }
    return rows.length
      ? `<ul class="rpList">${newestFirst(rows).slice(0, 20).map((r) => `<li><span class="rpWhen">${esc(timeOf(r.at))}</span>${esc(r.text)}</li>`).join('')}</ul>`
      : '<p class="none">no asks yet.</p>'
  }
  if (tab === 'meetings') {
    const rows = newestFirst((s.robotEvents ?? []).filter((e) => e && e.kind === 'meeting' && Array.isArray(e.who) && e.who.includes(name)))
    return rows.length
      ? `<ul class="rpList">${rows
          .slice(0, 20)
          .map((e) => {
            const lines = (e.lines ?? []).map((l) => `<div class="rpWhy"><b>${esc(l.who)}</b> ${esc(l.text)}</div>`).join('')
            return `<li><span class="rpWhen">${esc(timeOf(e.at))} · ${esc(labelOf(e.place))}</span>${esc(e.title)}${lines}</li>`
          })
          .join('')}</ul>`
      : '<p class="none">no meetings yet.</p>'
  }
  const chat = (key === 'rivet' ? s.chat ?? [] : robot?.chat ?? []).slice(-30).reverse()
  return chat.length
    ? `<div class="robotChat">${chat
        .map(
          (c) =>
            `<div class="robotSay ${c.from === 'person' ? 'fromPerson' : 'fromRobot'}"><span class="who">${esc(c.from === 'person' ? 'you' : name)}${c.at ? ` · ${esc(timeOf(c.at))}` : ''}</span>${esc(clean(c.text, 400))}</div>`,
        )
        .join('')}</div>`
    : '<p class="none">nothing said yet.</p>'
}

function init(): void {
  const sheet = document.getElementById('bottomSheet')
  const paneIdeas = document.getElementById('paneIdeas')
  const panes = Array.from(document.querySelectorAll('#bottomSheet .pane'))
  let latest: CreatureState | null = null
  let currentRobot: RobotKey | null = null
  let robotTab = 'ideas'

  const openSheet = (): void => {
    if (!sheet) return
    sheet.hidden = false
    sheet.setAttribute('aria-hidden', 'false')
    for (const p of panes) p.classList.toggle('active', p.id === 'paneIdeas')
    if (paneIdeas) paneIdeas.classList.add('active')
    document.getElementById('paneRobots')?.classList.remove('active')
  }
  const closeSheet = (): void => {
    if (!sheet) return
    sheet.hidden = true
    sheet.setAttribute('aria-hidden', 'true')
  }
  const paintRobot = (): void => {
    const page = document.getElementById('robotPage')
    const body = document.getElementById('robotBody')
    if (!page || !body || !currentRobot || !latest) return
    const name = nameOf(latest, currentRobot)
    const robot = currentRobot === 'rivet' ? null : (latest.neighbours ?? []).find((r) => r && r.id === currentRobot) ?? null
    const nameEl = document.getElementById('robotName')
    const colourEl = document.getElementById('robotColour')
    const placeEl = document.getElementById('robotPlace')
    if (nameEl) nameEl.textContent = name
    if (colourEl) colourEl.textContent = currentRobot === 'rivet' ? 'silver' : clean(robot?.colour || ROBOTS[currentRobot].colour, 30)
    if (placeEl) placeEl.textContent = `at ${labelOf(currentRobot === 'rivet' ? latest.place : robot?.place)}`
    const tabs = Array.from(document.querySelectorAll('#robotTabs [data-rtab]')) as HTMLButtonElement[]
    for (const b of tabs) {
      b.classList.toggle('on', b.dataset.rtab === robotTab)
      b.setAttribute('aria-selected', b.dataset.rtab === robotTab ? 'true' : 'false')
    }
    body.innerHTML = robotPageBody(latest, currentRobot, robotTab)
    const form = document.getElementById('robotTalkForm') as HTMLFormElement | null
    if (form) form.hidden = robotTab !== 'talk'
  }
  const openRobot = (key: RobotKey): void => {
    if (!ROBOT_KEYS.includes(key)) return
    currentRobot = key
    robotTab = 'ideas'
    const page = document.getElementById('robotPage')
    if (page) {
      page.hidden = false
      page.setAttribute('aria-hidden', 'false')
    }
    closeSheet()
    paintRobot()
  }
  const closeRobot = (): void => {
    currentRobot = null
    const page = document.getElementById('robotPage')
    if (page) {
      page.hidden = true
      page.setAttribute('aria-hidden', 'true')
    }
  }

  document.getElementById('ideasBtn')?.addEventListener('click', openSheet)
  document.getElementById('panelClose')?.addEventListener('click', closeSheet)
  document.getElementById('robotClose')?.addEventListener('click', closeRobot)
  for (const b of document.querySelectorAll('.dock .chip[data-robot]')) {
    b.addEventListener('click', () => openRobot(b.getAttribute('data-robot') as RobotKey))
  }
  for (const b of document.querySelectorAll('#robotTabs [data-rtab]')) {
    b.addEventListener('click', () => {
      robotTab = b.getAttribute('data-rtab') || 'ideas'
      paintRobot()
    })
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && currentRobot) closeRobot()
  })

  const draw = (s: CreatureState): void => {
    latest = s
    renderIdeas(s)
    if (currentRobot) paintRobot()
  }
  onLive(draw)
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
else init()

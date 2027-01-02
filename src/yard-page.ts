/**
 * The desktop yard: the map, what each robot is doing, the cafe picture,
 * the gallery and the diary. Words come from the live state only.
 */

import type { CreatureState } from '../shared/types'
import { orderGallery, spotOf, type Made } from '../shared/zoo'
import { compose, lookForSubject } from '../shared/subjects'
import { distinctDiaryEntries } from './diary'
import { makeMap2D, type RobotKey } from './map2d'
import { onLive } from './mind-view'
import { drawPicture } from './picture'
import { galleryCaptionOf, galleryTitleOf } from '../shared/painting-talk'
import { buildWorld3D, loadWorldModules, type WorldHandle } from './world3d'

type YardState = CreatureState & { made?: Made[] }

const esc = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const clean = (value: unknown, max = 220): string => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

const ROBOT_FROM_ID: Record<string, string> = { rivet: 'Rivet', cog: 'Cog', pip: 'Pip', moss: 'Moss', ruby: 'Ruby' }

const whoOf = (item: Made): string => {
  if (item.who) return item.who
  const id = String(item.id ?? '')
  const match = id.match(/^painting-(rivet|cog|pip|moss|ruby)-/)
  return match ? ROBOT_FROM_ID[match[1]] : 'Rivet'
}

const drawingOf = (item: Made, hour = 12, day = 1) => {
  const words = `${item.title ?? ''} ${item.subject ?? ''} ${item.cafeTitle ?? ''}`
  const look = lookForSubject(words)
  const shapes = item.drawing?.shapes ?? []
  const flat = shapes.length > 0 && shapes.length <= 2 && shapes.every((shape) => shape.k === 'rect')
  if (look !== 'generic' && (flat || !item.drawing)) {
    return compose(look, item.title || item.subject || look, { count: 1, hour, day }, undefined, undefined, { look })
  }
  return item.drawing
}

const galleryPaintings = (made: Made[]): Made[] => {
  const paintings = orderGallery([...made].reverse().filter((item) => item && item.kind === 'painting' && item.drawing))
  const buckets = new Map<string, Made[]>()
  for (const item of paintings) {
    const who = whoOf(item)
    const list = buckets.get(who) ?? []
    list.push(item)
    buckets.set(who, list)
  }
  const order = ['Rivet', 'Cog', 'Pip', 'Moss', 'Ruby', ...[...buckets.keys()].filter((name) => !['Rivet', 'Cog', 'Pip', 'Moss', 'Ruby'].includes(name))]
  const out: Made[] = []
  while (out.length < 24) {
    let added = false
    for (const name of order) {
      const next = buckets.get(name)?.shift()
      if (!next) continue
      out.push(next)
      added = true
      if (out.length >= 24) break
    }
    if (!added) break
  }
  return out
}

const timeOf = (at: unknown): string => {
  const ms = Date.parse(String(at ?? ''))
  if (!Number.isFinite(ms)) return ''
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const doingOf = (state: YardState): string => {
  const rivet = clean(state.activity, 160) || `standing at ${spotOf(String(state.place ?? 'middle')).label}`
  const others = (state.neighbours ?? [])
    .filter((row) => row && row.activity)
    .map((row) => `${row.name} is ${clean(row.activity, 70).replace(/^I\s+/i, '')}`)
  return [`Rivet is ${rivet.replace(/^I\s+/i, '').replace(/^Rivet is\s+/i, '')}`, ...others].join(' · ')
}

function openPane(paneId: string, title: string): void {
  const sheet = document.getElementById('bottomSheet')
  if (!sheet) return
  sheet.hidden = false
  sheet.setAttribute('aria-hidden', 'false')
  for (const pane of Array.from(document.querySelectorAll('#bottomSheet .pane'))) {
    pane.classList.toggle('active', pane.id === paneId)
  }
  const heading = sheet.querySelector('.title')
  if (heading) heading.textContent = title
  document.getElementById('ideasSwitch')?.classList.toggle('on', paneId === 'paneIdeas')
  document.getElementById('societyBtn')?.classList.toggle('on', paneId === 'paneSociety')
}

function showPicture(item: Made): void {
  const wrap = document.getElementById('picWrap')
  const canvas = document.getElementById('picCanvas') as HTMLCanvasElement | null
  const title = document.getElementById('picTitle')
  const day = document.getElementById('picDay')
  const note = document.getElementById('picNote')
  const cafe = document.getElementById('picCafe') as HTMLImageElement | null
  if (!wrap || !canvas) return
  wrap.hidden = false
  wrap.classList.add('open')
  wrap.setAttribute('aria-hidden', 'false')
  document.body.classList.add('showing')
  if (title) title.textContent = galleryTitleOf(item.title || item.subject || 'a painting') || 'a painting'
  if (day) day.textContent = `${whoOf(item)}${item.day ? ` · day ${item.day}` : ''}`
  if (note) note.textContent = galleryCaptionOf(item) || 'no note on this one'
  const ctx = canvas.getContext('2d')
  const drawing = drawingOf(item)
  if (ctx && drawing) drawPicture(ctx, drawing)
  const image = item.cafeImageUrl || ''
  if (cafe) {
    if (image) {
      cafe.hidden = false
      cafe.src = image
      cafe.alt = `the cafe picture of ${item.cafeTitle || item.title || 'what Rivet saw'}`
    } else {
      cafe.hidden = true
      cafe.removeAttribute('src')
      cafe.alt = ''
    }
  }
}

function closePicture(): void {
  const wrap = document.getElementById('picWrap')
  if (!wrap) return
  wrap.classList.remove('open')
  wrap.hidden = true
  wrap.setAttribute('aria-hidden', 'true')
  document.body.classList.remove('showing')
}

function renderCafe(state: YardState): void {
  const card = document.getElementById('cafeCard')
  if (!card) return
  const picture = state.cafePicture
  if (!picture) {
    card.hidden = true
    card.innerHTML = ''
    return
  }
  const seen = clean(picture.lines?.[0] || `The cafe computer showed a picture of ${picture.title}.`, 180)
  const image = picture.imageUrl
    ? `<img class="cafePic" src="${esc(picture.imageUrl)}" alt="the cafe picture of ${esc(picture.title)}" />`
    : ''
  card.hidden = false
  card.innerHTML = `${image}<p class="cafeSeen">Rivet looked at a picture of ${esc(picture.title)} at the internet cafe. ${esc(seen)}</p>`
}

function renderNow(state: YardState): void {
  const now = document.getElementById('now')
  if (now) now.textContent = doingOf(state)
  const thought = document.getElementById('paneThought')
  const meta = document.getElementById('paneMeta')
  const acts = document.getElementById('paneActs')
  if (thought) thought.textContent = clean(state.thought || state.activity, 240)
  if (meta) meta.textContent = `day ${state.day ?? ''} · ${spotOf(String(state.place ?? 'middle')).label}`
  if (acts) {
    const rows = [
      { who: 'Rivet', text: clean(state.activity, 140), at: state.activityAt },
      ...(state.neighbours ?? []).map((row) => ({ who: row.name, text: clean(row.activity, 140), at: row.activityAt })),
    ].filter((row) => row.text)
    acts.innerHTML = rows.map((row) => `<div class="act"><b>${esc(row.who)}</b> ${esc(row.text)} <span>${esc(timeOf(row.at))}</span></div>`).join('')
  }
  renderCafe(state)
}

function renderGallery(state: YardState): void {
  const host = document.getElementById('madeGrid')
  if (!host) return
  const made = galleryPaintings(state.made ?? [])
  if (!made.length) {
    host.innerHTML = '<p class="none">nothing painted yet</p>'
    return
  }
  host.innerHTML = made
    .map(
      (item) =>
        `<button type="button" class="madeCard" data-pic="${esc(item.id)}"><canvas width="180" height="135" data-paint="${esc(item.id)}"></canvas><span class="madeTitle">${esc(galleryTitleOf(item.title || item.subject) || 'a painting')}</span><span class="madeWhen">${esc(whoOf(item))} · ${esc(galleryCaptionOf(item))}</span></button>`,
    )
    .join('')
  for (const canvas of Array.from(host.querySelectorAll('canvas[data-paint]')) as HTMLCanvasElement[]) {
    const item = made.find((row) => row.id === canvas.getAttribute('data-paint'))
    const ctx = canvas.getContext('2d')
    const drawing = item ? drawingOf(item, Number(state.hour ?? 12), Number(state.day ?? 1)) : undefined
    if (drawing && ctx) drawPicture(ctx, drawing)
  }
}

function renderDiary(state: YardState): void {
  const host = document.getElementById('noteList')
  if (!host) return
  const rivetNotes = distinctDiaryEntries([...(state.journal ?? [])].reverse().map((row) => ({ at: row.at, text: row.text })))
  const neighbourNotes = distinctDiaryEntries(
    [...(state.journaling ?? [])]
      .filter((row) => row && row.who && row.who !== 'Rivet')
      .reverse()
      .map((row) => ({ at: row.at, text: `${row.who}: ${row.text}` })),
  )
  const rows = [...rivetNotes, ...neighbourNotes].slice(0, 24)
  host.innerHTML = rows.length
    ? rows.map((row) => `<div class="entry"><span class="when">${esc(timeOf(row.at))}</span><span>${esc(row.text)}</span></div>`).join('')
    : '<p class="none">no diary notes yet</p>'
}

function renderRobots(state: YardState): void {
  const host = document.getElementById('robotList')
  if (!host) return
  const rows = [
    { name: 'Rivet', place: state.place, activity: state.activity },
    ...(state.neighbours ?? []).map((row) => ({ name: row.name, place: row.place, activity: row.activity })),
  ]
  host.innerHTML = rows
    .map((row) => `<div class="robotRow"><b>${esc(row.name)}</b> at ${esc(spotOf(String(row.place ?? 'middle')).label)} · ${esc(clean(row.activity, 120))}</div>`)
    .join('')
}

function boot(): void {
  const canvas = document.getElementById('map2d') as HTMLCanvasElement | null
  let latest: YardState | null = null
  const map = canvas
    ? makeMap2D(canvas, {
        onRobotClick: (key: RobotKey) => {
          document.querySelector<HTMLButtonElement>(`.dock .chip[data-robot="${key}"]`)?.click()
        },
        isPaused: () => Boolean(document.body.classList.contains('walking') || document.getElementById('picWrap')?.classList.contains('open') || document.getElementById('robotPage') && !document.getElementById('robotPage')?.hidden || document.getElementById('bottomSheet') && !document.getElementById('bottomSheet')?.hidden),
      })
    : null

  let world: WorldHandle | null = null
  let worldLoading = false
  const walkBtn = document.getElementById('walkBtn') as HTMLButtonElement | null
  const walkBack = document.getElementById('walkBack') as HTMLButtonElement | null
  const worldLoad = document.getElementById('worldLoad')
  const setWalkLabel = (text: string): void => {
    if (!walkBtn) return
    const span = walkBtn.querySelector('span')
    if (span) span.textContent = text === 'walk the map' ? 'Walk' : text
    walkBtn.setAttribute('aria-label', text)
  }
  const leave3D = (): void => {
    const handle = world
    world = null
    worldLoading = false
    if (worldLoad) worldLoad.hidden = true
    if (walkBack) walkBack.hidden = true
    handle?.dispose()
    document.body.classList.remove('walking')
    setWalkLabel('walk the map')
    map?.refresh()
  }
  const enter3D = async (): Promise<void> => {
    if (world || worldLoading) return
    worldLoading = true
    if (worldLoad) worldLoad.hidden = false
    try {
      const mods = await loadWorldModules()
      if (!worldLoading) return
      const stageNode = document.getElementById('stage')
      const view = document.createElement('canvas')
      view.id = 'view'
      view.setAttribute('aria-label', 'Rivet in his yard')
      stageNode?.insertBefore(view, canvas?.nextSibling ?? null)
      document.body.classList.add('walking')
      if (walkBack) walkBack.hidden = false
      const sheet = document.getElementById('bottomSheet')
      if (sheet) {
        sheet.hidden = true
        sheet.setAttribute('aria-hidden', 'true')
      }
      world = buildWorld3D(mods, {
        canvas: view,
        mode: 'ground',
        getState: () => latest,
        isPaused: () => Boolean(document.getElementById('picWrap')?.classList.contains('open') || (document.getElementById('robotPage') && !document.getElementById('robotPage')?.hidden)),
        onRobotClick: (key) => {
          document.querySelector<HTMLButtonElement>(`.dock .chip[data-robot="${key}"]`)?.click()
        },
        onExit: () => leave3D(),
      })
      worldLoading = false
      if (worldLoad) worldLoad.hidden = true
      setWalkLabel('back to overview')
      world.sync()
    } catch {
      worldLoading = false
      if (worldLoad) worldLoad.hidden = true
      leave3D()
    }
  }
  walkBtn?.addEventListener('click', () => {
    if (world) leave3D()
    else void enter3D()
  })
  walkBack?.addEventListener('click', () => leave3D())

  document.getElementById('now')?.addEventListener('click', () => openPane('paneNow', 'right now'))
  document.getElementById('galleryBtn')?.addEventListener('click', () => openPane('paneMade', 'gallery'))
  document.getElementById('diaryBtn')?.addEventListener('click', () => openPane('paneDiary', 'diary'))
  document.getElementById('picBack')?.addEventListener('click', closePicture)
  document.getElementById('madeGrid')?.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement | null)?.closest('[data-pic]')
    const id = button?.getAttribute('data-pic')
    const item = latest?.made?.find((row) => row.id === id)
    if (item) showPicture(item)
  })

  onLive((state) => {
    latest = state as YardState
    map?.setState(state)
    world?.apply(latest)
    renderNow(latest)
    renderGallery(latest)
    renderDiary(latest)
    renderRobots(latest)
  })
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
else boot()

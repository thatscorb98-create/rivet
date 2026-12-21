import * as THREE from 'three'
import { drawPicture } from './feed'
import { makeRobot } from './robot'
import { makeRig, type CamMode } from './camera'
import { makeWalker, standAt } from './paths'
import { buildYard } from './yard'
import type { CreatureState } from '../shared/types'
import { isSelfPicture, orderGallery, paintedNote, spotOf, toWorld, YARD_AT, YARD_SCALE, type Made, type Spot } from '../shared/zoo'
import { sendSignal } from './signals'
import { BUILDS, clockAt, timeAgo } from '../shared/mind'
import { BUILT_AT, applyBenchStage, makeBuild } from './built'
import { onLive } from './mind-view'
import { sayThought as sayTop } from './thought-strip'
import { askRows, hasOpenAsk, type HisAsk } from '../shared/asks'
import type { SandboxWork } from '../shared/sandbox'
import type { YardChange } from '../shared/changes'
import { stripLineOf, topLineOf } from '../shared/words'
import { benchFor, floorAt, roomAt } from '../shared/rooms'
import { cleanInterestWords } from '../shared/interests'
import { cleanInnerWords, type Aspiration, type Dream, type ExistAnswer, type Insight } from '../shared/inner-life'
import { groupThoughts, liveThoughtsOf, type ThoughtTopic } from '../shared/thought-topics'

/** The parts of his file that the page reads and older files may not have. */
type Soul = {
  identity?: {
    traits?: string[]
    opinions?: string[]
    habits?: string[]
    goodAt?: string[]
    badAt?: string[]
  }
  interests?: { q: string; heat: number }[]
  drives?: Record<string, number>
  memory?: { log?: string[]; ongoing?: string; kept?: { at: string; text: string }[] }
  art?: { noticed?: string[]; painted?: string[]; notes?: { at: string; works?: string; weak?: string; next?: string }[] }
  runs?: { cycles?: number; failures?: number; tokensIn?: number; tokensOut?: number }
  next?: string
}
type Ask = {
  id: string
  at: string
  text: string
  kind: string
  dire?: boolean
  answer?: string
  note?: string
  from?: string
  doneAt?: string
  did?: string
  said?: string
}
type WishLine = {
  id: string
  at?: string
  text: string
  status?: string
  build?: string
  place?: string
  uses?: number
  builtAt?: string
  usedAt?: string
  bench?: { stage?: number; total?: number }
  pot?: {
    seed?: string
    growth?: number
    waterings?: number
    dead?: boolean
    plantedDay?: number
    plantedAt?: string
    lastWateredAt?: string | null
  }
}
type Live = CreatureState & {
  made?: Made[]
  soul?: Soul
  requests?: Ask[]
  wishes?: WishLine[]
  obsessions?: { what: string; until: string }[]
  thoughtLimit?: string
  lowDay?: { day: number; level: number; note: string } | null
  moved?: { what: string; x: number; z: number }[]
  tries?: { at: string; action: string; what: string; place: string }[]
  /** the statue in the sand: his own subject, his own reason, and its step */
  statue?: { subject?: string; reason?: string; stage?: number } | null
  /** the changes he made to his own yard, from its own file */
  yard?: { changes?: YardChange[] }
  /** every real ask he put to Corbin, open and answered, in his own words */
  hisAsks?: HisAsk[]
  /** his sandbox work: holes, mounds, bucket and wheelbarrow */
  sandbox?: SandboxWork
  /** his inner life, mirrored from his soul: real words only */
  insights?: Insight[]
  dreams?: Dream[]
  aspirations?: Aspiration[]
  answers?: ExistAnswer[]
}

/**
 * Newest first, with the id as a tie-break.
 *
 * Every list he can scroll is read the same way: the newest thing at the top.
 * A list used to be drawn in the order of his file, and the page reversed it,
 * so two items written in the same second could swap places when the file moved.
 * The time decides, the id settles a tie, and the same file always gives the
 * same order, so a refresh cannot make the list jump.
 */
function sortNewest<T extends { at?: string; id?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const at = Date.parse(a.at ?? '')
    const bt = Date.parse(b.at ?? '')
    const byTime = (Number.isFinite(bt) ? bt : 0) - (Number.isFinite(at) ? at : 0)
    if (byTime !== 0) return byTime
    return String(b.id ?? '').localeCompare(String(a.id ?? ''))
  })
}

/** what he made, newest first: the top row is the last thing he made */
  const madeList = (s: Live | null): Made[] => {
    // the newest 40 ordinary things, plus every picture of himself, kept
    const all = s?.made ?? []
    const list = [...all]
    while (list.length > 40) {
      const oldest = list.findIndex((m) => !isSelfPicture(m))
      if (oldest < 0) break
      list.splice(oldest, 1)
    }
    return sortNewest(list)
  }
  /** how many rows of what he made are on screen: 3 to start, 3 more per tap */
  let madeLimit = 3
/** how many ask rows are on screen: 3 to start, 3 more per tap */
let askLimit = 3
  const newest = (s: Live | null, kind: Made['kind']): Made | undefined =>
    madeList(s).find((m) => m.kind === kind)

/**
 * How long ago it really happened. One reading for the whole page.
 *
 * It used to be computed here and only when the list was redrawn, so a line
 * stamped ahead of the wall clock sat at "0 s ago" for as long as the page was
 * open. `timeAgo` never goes below zero, and `paintAges` reads it again every
 * second, so a line counts up on its own.
 */
const ago = (iso?: string | null): string => timeAgo(iso)

/** Every age on the page, read again from its own time. Nothing else is redrawn. */
/** True while a finger is dragging the bottom sheet: the text stays still. */
let sheetDragging = false

/** Every age on the page, read again from its own time. Nothing else is redrawn. */
function paintAges(): void {
  if (sheetDragging) return
  for (const el of Array.from(document.querySelectorAll('[data-at]'))) {
    const node = el as HTMLElement
    const text = ago(node.dataset.at)
    if (node.textContent !== text) node.textContent = text
  }
}

export async function startEnclosure(): Promise<void> {
  const canvas = document.getElementById('view') as HTMLCanvasElement | null
  if (!canvas) return

  const r = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2.5 })
  r.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  r.outputColorSpace = THREE.SRGBColorSpace
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFSoftShadowMap
  r.setClearColor(0xbcd6e2, 1)

  const sc = new THREE.Scene()
  // The yard, his body, his label and the things he built all stand in the
  // yard's own space. One group sets that space on the ground: a little
  // smaller, and moved to one side, so the street has room on the other side.
  // The page still draws one world, and his file still names one place.

  const rig = makeRig(canvas)
  const cam = rig.camera
  const camButtons: { id: string; mode: CamMode }[] = [
    { id: 'roamBtn', mode: 'roam' },
    { id: 'lockBtn', mode: 'lock' },
  ]
  const paintMode = (mode: CamMode) => {
    for (const b of camButtons) document.getElementById(b.id)?.classList.toggle('on', b.mode === mode)
  }
  for (const b of camButtons) {
    document.getElementById(b.id)?.addEventListener('click', () => {
      rig.setMode(b.mode)
      paintMode(b.mode)
    })
  }
  rig.setMode('roam')
  paintMode('roam')

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    r.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  // the bottom sheet changes the height of the world view when it is dragged
  const stageNode = document.querySelector('.stage')
  if (stageNode && typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(stageNode)

  // what he wished for and the person approved stands in the yard, for real
  const builtGroup = new THREE.Group()
  const stood = new Map<string, THREE.Group>()

  function syncBuilt(wishes?: WishLine[]) {
    const built = (wishes ?? []).filter((w) => w.status === 'built' && w.build)
    const live = new Set(built.map((w) => w.id))
    for (const [id, group] of Array.from(stood)) {
      if (live.has(id)) continue
      builtGroup.remove(group)
      stood.delete(id)
    }
    // two pots stand side by side, not inside each other
    const counts: Record<string, number> = {}
    for (const w of built) {
      const key = w.build as string
      const index = counts[key] ?? 0
      counts[key] = index + 1
      const spec = BUILDS.find((b) => b.key === key)
      if (!spec) continue
      let group = stood.get(w.id)
      if (!group) {
        group = makeBuild(key)
        const at = spotOf(spec.place)
        const off = BUILT_AT[key] ?? [1.5, 1.5, 0]
        group.position.set(at.x + off[0] + index * 1.05, off[2], at.z + off[1] + index * 0.4)
        builtGroup.add(group)
        stood.set(w.id, group)
      }
      // a tap finds it by the thing under the finger, not by a list of boxes
      group.userData.wishId = w.id
      // the stone bench shows only the real stages he has set
      if (key === 'bench') applyBenchStage(group, Number(w.bench?.stage ?? 0))
      // the plant is the pot's own number, not an animation
      const plant = group.userData.plant as THREE.Group | undefined
      if (!plant) continue
      const grown = Math.max(0, Math.min(1, w.pot?.growth ?? 0))
      plant.visible = Boolean(w.pot)
      plant.scale.setScalar(w.pot?.dead ? 0.22 : 0.18 + 0.82 * grown)
      const leaves = (plant.userData.leaves ?? []) as THREE.Mesh[]
      for (const leaf of leaves) {
        const mat = leaf.material as THREE.MeshStandardMaterial
        mat.color.setHex(w.pot?.dead ? 0x7d6a44 : 0x5d8c3f)
      }
    }
  }

  const bot = makeRobot()
  // big enough to read on a phone: what he is doing must be visible
  bot.group.scale.setScalar(1.45)
  const start = spotOf('middle')
  bot.group.position.set(start.x, 0, start.z)

  // a label over his head while a new act starts, so the change is visible
  const lc = document.createElement('canvas')
  lc.width = 512
  lc.height = 96
  const ltex = new THREE.CanvasTexture(lc)
  ltex.colorSpace = THREE.SRGBColorSpace
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: ltex, transparent: true, depthWrite: false }))
  label.scale.set(2.6, 0.5, 1)
  label.visible = false

  const yard = buildYard()
  const world = new THREE.Group()
  world.scale.setScalar(YARD_SCALE)
  world.position.set(YARD_AT.x, 0, YARD_AT.z)
  world.add(yard.group, bot.group, label, builtGroup)
  sc.add(world)
  world.updateMatrixWorld(true)
  let labelText = ''
  const drawLabel = (text: string) => {
    if (text === labelText) return
    labelText = text
    const g = lc.getContext('2d')!
    g.clearRect(0, 0, 512, 96)
    g.fillStyle = 'rgba(18,26,30,0.82)'
    g.fillRect(6, 10, 500, 76)
    g.fillStyle = '#f6efe0'
    g.font = '600 28px ui-sans-serif, system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text.slice(0, 32), 256, 48)
    ltex.needsUpdate = true
  }

  let state: Live | null = null

  /**
   * Where he really is while no block of his is running.
   *
   * This used to walk him round an invented route (seat, pond, tree, path...), so
   * the page could say "Rivet is at the seat by the water" while his file had him
   * on the stone path, and the robot stood somewhere else again. Now the words and
   * the body read the same place: the one his file really holds.
   */
  const restNow = () => {
    const placeKey = String(state?.place ?? 'middle')
    const spot = spotOf(placeKey as Parameters<typeof spotOf>[0])
    // the last real act is kept for the body's pose only when it happened at
    // the place the state really records; the words always come from activity
    const acts = state?.plan?.acts ?? []
    const lastAct = acts.length ? acts[acts.length - 1] : null
    const act = lastAct && lastAct.at === placeKey ? { ...lastAct, do: state?.activity || lastAct.do } : undefined
    return { act, spot, started: 0, index: -2 }
  }

  // The page used to play the block's planned clock, so the strip could announce
  // an act that had not happened yet or a place he was not at. Now every frame
  // and every line reads the recorded state: his place, his activity, his spot.
  const actNow = (_now: number) => restNow()

  const set = (id: string, text: string) => {
    const node = document.getElementById(id)
    if (node && node.textContent !== text) node.textContent = text
    for (const mirror of Array.from(document.querySelectorAll(`[data-mirror="${id}"]`))) {
      const el = mirror as HTMLElement
      if (el.textContent !== text) el.textContent = text
    }
  }

  // ---- one painting, full screen -----------------------------------------

  const picWrap = document.getElementById('picWrap')
  const picCanvas = document.getElementById('picCanvas') as HTMLCanvasElement | null
  const closePic = () => {
    picWrap?.classList.remove('open')
    document.body.classList.remove('showing')
  }
  document.getElementById('picBack')?.addEventListener('click', closePic)
  const openPic = (item: Made) => {
    if (!picCanvas || !item.drawing) return
    drawPicture(picCanvas.getContext('2d')!, item.drawing)
    set('picTitle', item.title || 'a painting')
    set('picDay', item.day ? `day ${item.day}` : ago(item.at))
    // the note opens with the whole name of the picture, the same words as the
    // title, so a pond and a bird is never called a pond
    set('picNote', paintedNote(item))
    picWrap?.classList.add('open')
    document.body.classList.add('showing')
  }

  const galleryOf = (s: Live) => {
    const gallery = document.getElementById('made')
    if (!gallery) return
    const esc = (v = '') => String(v).replace(/</g, '&lt;')
    const rowOf = (item: Made): string => {
      const when = `<span class="madeWhen" data-at="${item.at ?? ''}">${ago(item.at)}</span>`
      if (item.kind === 'page' && item.href)
        return `<li class="made page"><a href="./${item.href}">${esc(item.title || 'a page he made')}</a>${when}</li>`
      if (item.kind === 'painting' && item.drawing)
        return `<li class="made painting" data-pic="${item.id}"><canvas class="thumb" width="96" height="72" data-paint="${item.id}"></canvas><span class="madeTitle">${esc(item.title || 'a painting')}</span>${when}</li>`
      return `<li class="made thought"><span class="madeTitle">${esc(item.text || item.title || 'a thought')}</span>${when}</li>`
    }
    // pictures first: the top row is the newest painting. The panel starts with
    // the 3 newest paintings; each tap on Show more adds the next 3 rows. When
    // every painting is shown, the pages follow, newest first.
    const all = orderGallery(madeList(s))
    const items = all.slice(0, Math.min(madeLimit, all.length))
    const sig = items.map((i) => `${i.id}@${i.at ?? ''}`).join(',')
    const more = document.getElementById('showMore') as HTMLButtonElement | null
    if (more) {
      more.textContent = 'Show more'
      more.hidden = all.length <= items.length
    }
    if (gallery.dataset.sig === sig) return
    const prevSig = gallery.dataset.sig ?? ''
    const append = Boolean(prevSig) && sig.startsWith(`${prevSig},`) && Boolean(gallery.querySelector('li.made'))
    const fresh = append ? items.slice(prevSig.split(',').length) : items
    if (append) {
      gallery.insertAdjacentHTML('beforeend', fresh.map(rowOf).join(''))
    } else {
      gallery.innerHTML = items.length ? items.map(rowOf).join('') : '<li class="none">nothing made yet</li>'
    }
    gallery.dataset.sig = sig
    for (const item of fresh) {
      if (item.kind !== 'painting' || !item.drawing) continue
      const c = gallery.querySelector(`[data-paint="${item.id}"]`) as HTMLCanvasElement | null
      if (c) drawPicture(c.getContext('2d')!, item.drawing)
    }
    // one listener for each row that was just added (all rows after a full redraw)
    const addedIds = new Set(fresh.map((i) => i.id))
    for (const li of Array.from(gallery.querySelectorAll('[data-pic]'))) {
      const node = li as HTMLElement
      if (node.dataset.wired) continue
      node.dataset.wired = '1'
      if (!addedIds.has(node.dataset.pic ?? '')) continue
      node.addEventListener('click', () => {
        const found = items.find((i) => i.id === node.dataset.pic)
        if (found) openPic(found)
      })
    }
  }

  // ---- one bottom sheet: the five tabs live inside it -----------------------

  const panes: [string, string][] = [
    ['thoughtBtn', 'thoughtSheet'],
    ['requestsBtn', 'requestSheet'],
    ['chatBtn', 'chatSheet'],
    ['moreBtn', 'moreSheet'],
    ['diaryBtn', 'diarySheet'],
  ]
  const sheetEl = document.getElementById('bottomSheet') as HTMLElement | null
  const sheetBody = document.getElementById('sheetScroll')
  const grab = document.getElementById('sheetGrab') as HTMLElement | null
  const SHEET_KEY = 'rivet.sheet.v1'
  /** One open resting height for every tab and every drag: the whole screen. */
  const OPEN_FRAC = 1
  /** Dragging below this part of the screen folds the sheet back to the bar. */
  const CLOSE_FRAC = 0.27
  type SheetMemory = { open: boolean; frac?: number; pane: string }
  const readSheet = (): SheetMemory => {
    try {
      const raw = window.localStorage.getItem(SHEET_KEY)
      if (raw) {
        const got = JSON.parse(raw) as Partial<SheetMemory>
        return {
          open: got.open === true,
          pane: typeof got.pane === 'string' && panes.some(([, p]) => p === got.pane) ? got.pane : 'moreSheet',
        }
      }
    } catch {
      // no storage in a made-up browser: the sheet simply starts closed
    }
    return { open: false, pane: 'moreSheet' }
  }
  const saved = readSheet()
  let activePane = saved.pane
  // his mind opens as a topic list; a topic opens newest first, 3 thoughts at a time
  let openTopic = ''
  let topicLimit = 3
  let currentTopics: ThoughtTopic[] = []
  const viewH = (): number => window.innerHeight || 844
  const restHeight = (): number => Math.round(viewH() * OPEN_FRAC)
  // the closed bar's real height, including any safe area
  let barH = sheetEl ? sheetEl.getBoundingClientRect().height : 0
  if (!barH || barH > viewH() * 0.3) barH = 86
  const rememberSheet = (openNow: boolean) => {
    try {
      window.localStorage.setItem(SHEET_KEY, JSON.stringify({ open: openNow, frac: OPEN_FRAC, pane: activePane }))
    } catch {
      // storage may be off; the sheet still works for this visit
    }
  }
  const setPanelHeight = (h: number) => {
    document.documentElement.style.setProperty('--panel-h', `${Math.round(h)}px`)
  }
  /** The closed card can grow when its real text or its font settles. */
  const measureClosedBar = () => {
    if (!sheetEl || sheetEl.classList.contains('open') || sheetDragging) return
    const h = Math.round(sheetEl.getBoundingClientRect().height)
    if (h > 0 && Math.abs(h - barH) > 1) {
      barH = h
      setPanelHeight(barH)
    }
  }
  if (sheetEl && typeof ResizeObserver !== 'undefined') new ResizeObserver(measureClosedBar).observe(sheetEl)
  const setSheetOpen = (open: boolean) => {
    if (!sheetEl) return
    sheetEl.classList.toggle('open', open)
    if (open) {
      const h = restHeight()
      sheetEl.style.height = `${h}px`
      setPanelHeight(h)
    } else {
      // back to the small bar: clear the inline height so the CSS bar size rules.
      // barH was measured while the sheet was closed, so the height transition
      // cannot make the camera buttons jump to the middle of the screen.
      sheetEl.style.height = ''
      setPanelHeight(barH)
    }
    grab?.setAttribute('aria-expanded', open ? 'true' : 'false')
    rememberSheet(open)
  }
  const showPane = (id: string) => {
    activePane = id
    if (sheetEl) sheetEl.dataset.pane = id
    for (const [btn, pane] of panes) {
      const node = document.getElementById(pane)
      if (!node) continue
      const on = pane === id
      node.classList.toggle('open', on)
      node.setAttribute('aria-hidden', on ? 'false' : 'true')
      node.tabIndex = on ? 0 : -1
      const button = document.getElementById(btn)
      button?.classList.toggle('on', on)
      button?.setAttribute('aria-selected', on ? 'true' : 'false')
      button?.setAttribute('tabindex', on ? '0' : '-1')
    }
    if (state) sheetCountsDom(state)
    // opening his mind always starts at the top of the topic list, biggest first
    if (id === 'thoughtSheet') {
      openTopic = ''
      topicLimit = 3
      const list = document.getElementById('thoughtList')
      if (list) delete list.dataset.sig
      if (state) thoughtsDom(state)
    }
    // what he asks for starts at its newest three rows each time it opens
    if (id === 'requestSheet') {
      askLimit = 3
      const list = document.getElementById('requestList')
      if (list) delete list.dataset.sig
      if (state) requestsDom(state)
    }
    // the diary reads his real records again each time it opens
    if (id === 'diarySheet' && state) diaryDom(state)
    // every tab starts at its newest line
    if (sheetBody) sheetBody.scrollTop = 0
  }
  const openSheet = (id: string, open: boolean) => {
    if (!open) {
      // closing a pane folds the sheet back to the small bar
      setSheetOpen(false)
      return
    }
    showPane(id)
    setSheetOpen(true)
  }
  for (const [btn, pane] of panes) {
    document.getElementById(btn)?.addEventListener('click', () => openSheet(pane, true))
  }
  // real tabs: arrow keys, Home and End move between the five tabs
  panes.forEach(([btn], index) => {
    document.getElementById(btn)?.addEventListener('keydown', (e) => {
      let next = -1
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (index + 1) % panes.length
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (index - 1 + panes.length) % panes.length
      else if (e.key === 'Home') next = 0
      else if (e.key === 'End') next = panes.length - 1
      if (next < 0) return
      e.preventDefault()
      document.getElementById(panes[next][0])?.focus()
      openSheet(panes[next][1], true)
    })
  })
  for (const b of Array.from(document.querySelectorAll('[data-close]'))) {
    b.addEventListener('click', () => openSheet((b as HTMLElement).dataset.close ?? '', false))
  }
  // start on the resting sheet with the newest things he made at the top; the
  // closing call keeps it folded to the bar until a tap or a drag opens it
  openSheet('moreSheet', true)
  setSheetOpen(false)
  // then put back exactly how he left it: closed, or open at the one rest size
  if (saved.open) {
    showPane(saved.pane)
    setSheetOpen(true)
  } else {
    showPane(saved.pane)
    setSheetOpen(false)
  }

  // drag the handle (or tap it) to open the sheet, pull it up with the finger,
  // or fold it back down to the small bar. The sheet follows the finger exactly
  // while dragging, does not switch its content on and off, then rests at the
  // one open height.
  if (sheetEl && grab) {
    let dragId: number | null = null
    let dragFrom = 0
    let dragHeight = 0
    let dragNow = 0
    let dragMoved = false
    let wasOpen = false
    const closeBelow = (): number => viewH() * CLOSE_FRAC
    const writeDragHeight = (h: number) => {
      if (h === dragNow) return
      dragNow = h
      sheetEl.style.height = `${h}px`
      setPanelHeight(h)
    }
    grab.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return
      dragId = e.pointerId
      dragFrom = e.clientY
      wasOpen = sheetEl.classList.contains('open')
      dragHeight = sheetEl.getBoundingClientRect().height
      dragNow = Math.round(dragHeight)
      dragMoved = false
      sheetDragging = true
      // hold the visual height at once, so a half-finished open or close does
      // not jump when the drag starts
      sheetEl.style.height = `${dragNow}px`
      sheetEl.classList.add('dragging')
      document.getElementById('enclosure')?.classList.add('dragging-sheet')
      try {
        grab.setPointerCapture(e.pointerId)
      } catch {
        // a made-up pointer has no capture; window still hears the release
      }
      e.preventDefault()
    })
    grab.addEventListener('pointermove', (e) => {
      if (dragId === null || e.pointerId !== dragId) return
      const dy = dragFrom - e.clientY
      if (Math.abs(dy) > 3) dragMoved = true
      // one steady line with the finger, clamped between the bar and the rest size
      const next = Math.min(restHeight(), Math.max(barH, dragHeight + dy))
      writeDragHeight(Math.round(next))
    })
    const endDrag = (e: PointerEvent) => {
      if (dragId === null || e.pointerId !== dragId) return
      dragId = null
      sheetDragging = false
      sheetEl.classList.remove('dragging')
      document.getElementById('enclosure')?.classList.remove('dragging-sheet')
      try {
        grab.releasePointerCapture(e.pointerId)
      } catch {
        // no capture to release
      }
      if (!dragMoved) {
        // a tap toggles between the bar and the one open height
        if (wasOpen) setSheetOpen(false)
        else {
          showPane(activePane)
          setSheetOpen(true)
        }
      } else {
        const h = dragNow
        if (h < closeBelow() || h <= barH + 8) setSheetOpen(false)
        else setSheetOpen(true)
      }
      paintDom()
      paintAges()
    }
    grab.addEventListener('pointerup', endDrag)
    grab.addEventListener('pointercancel', endDrag)
    window.addEventListener('pointerup', endDrag)
    window.addEventListener('pointercancel', endDrag)
    grab.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      if (sheetEl.classList.contains('open')) setSheetOpen(false)
      else {
        showPane(activePane)
        setSheetOpen(true)
      }
    })
    window.addEventListener('resize', () => {
      if (sheetEl.classList.contains('open')) setPanelHeight(restHeight())
      else {
        const h = Math.round(sheetEl.getBoundingClientRect().height)
        if (h > 0) barH = h
        setPanelHeight(barH)
      }
    })
  }

  document.getElementById('showMore')?.addEventListener('click', () => {
    const total = state ? madeList(state).length : 0
    if (madeLimit >= total) return
    madeLimit = Math.min(total, madeLimit + 3)
    paintDom()
  })

  /**
   * The chat: how Corbin talks to him, and where his own question goes.
   *
   * One thread, newest line at the top, both voices. His question waits in the
   * thread until it is answered in Corbin's own words. No yes, no no, no options.
   */
  function chatDom(s: Live) {
    const list = document.getElementById('chatList')
    const chat = s.chat ?? []
    if (!list) return
    const sig = chat
      .slice(-16)
      .map((c) => `${c.at}:${c.from}:${c.open ? 1 : 0}:${c.answer ?? ''}`)
      .join('|')
    if (list.dataset.sig === sig) return
    list.dataset.sig = sig
    const esc = (v = '') => String(v).replace(/</g, '&lt;')
    if (!chat.length) {
      list.innerHTML = '<li class="none">nothing said yet</li>'
      return
    }
    // the newest line is the one at the top of the sheet. Nobody scrolls down
    // to find what was just said.
    list.innerHTML = chat
      .slice(-16)
      .reverse()
      .map((c) => {
        const who = c.from === 'person' ? 'you' : 'Rivet'
        const state = c.from === 'him' && c.open ? '<em>waiting on you</em>' : c.answer ? `<em>you said: ${esc(c.answer)}</em>` : ''
        return `<li class="say ${c.from}"><span class="who">${who}</span><span class="what">${esc(c.text)}</span>${state}</li>`
      })
      .join('')
  }

  /**
   * His mind: only his thoughts, newest first. What he is doing right now stays
   * on the top line of the sheet; the actions feed is not in this list.
   * Nothing is rewritten.
   */
  /**
   * The same notes as the desk, in his work: one entry each, day and time, newest first.
   * The words are the journal lines, which are the thoughts.
   */
  function notesDom(s: Live) {
    const host = document.getElementById('noteList')
    if (!host) return
    const pages = diaryOf(s)
    const sig = pages.map((p) => `${p.day}|${p.time}|${p.text}`).join('\n')
    if (host.dataset.sig === sig) return
    host.dataset.sig = sig
    const esc = (v: string) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    host.innerHTML = pages.length
      ? pages.map((p) => `<div class="entry"><div class="when">day ${p.day} · ${esc(p.time)}</div><span>${esc(p.text)}</span></div>`).join('')
      : '<div class="entry"><span>nothing written yet</span></div>'
  }

  /**
   * What he asks Corbin for that is not in his world yet, in his own words.
   *
   * Two plain groups: open first, then closed. Newest at the top of each. An
   * open ask shows the day he asked and what it is about; an answered ask keeps
   * Corbin's answer and the day he answered. Three rows at a time; Show more
   * adds three. No cards, forms, votes or scores.
   */
  function requestsDom(s: Live) {
    const list = document.getElementById('requestList')
    if (!list) return
    const rows = askRows(s)
    const shown = rows.slice(0, Math.min(askLimit, rows.length))
    const sig = `${askLimit}|${rows.map((r) => `${r.id}:${r.status}:${r.answer}:${r.answeredAt}:${r.about}`).join('|')}`
    if (list.dataset.sig === sig) return
    list.dataset.sig = sig
    const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    if (!rows.length) {
      list.innerHTML = '<li class="none">he has not asked for anything yet</li>'
      return
    }
    const rowHtml = (r: (typeof rows)[number]): string => {
      const open = r.status === 'open'
      const status = open ? 'waiting' : 'done'
      const told = open
        ? ''
        : `<span class="askAnswer">Corbin said: ${esc(r.answer)}</span><em>answered ${esc(r.answeredDay)}</em>`
      return `<li class="mind ${open ? 'thought' : 'action'} wantRow" data-status="${r.status}"><span class="tag wantBadge ${status}">${status}</span><span class="what">${esc(r.text)}</span><em>asked ${esc(r.day)} · ${esc(r.aboutLabel)}</em>${told}</li>`
    }
    const openRows = shown.filter((r) => r.status === 'open')
    const closedRows = shown.filter((r) => r.status === 'answered')
    let html = ''
    if (openRows.length) html += `<li class="askGroup">waiting</li>${openRows.map(rowHtml).join('')}`
    if (closedRows.length) html += `<li class="askGroup">done</li>${closedRows.map(rowHtml).join('')}`
    if (rows.length > shown.length)
      html += '<li class="askMore"><button class="tiny" id="requestShowMore" type="button">Show more</button></li>'
    list.innerHTML = html
  }

  /** One real sentence, with the person's "You" taken off the front. */
  const oneLine = (value: unknown): string => {
    const clean = String(value ?? '').replace(/\s+/g, ' ').trim().replace(/^You\s+/i, '')
    const first = clean.split(/(?<=[.!?])\s+/)[0] ?? clean
    return first.replace(/[\s.]+$/, '')
  }

  /** The card on the map: his real place, act, wondering and reason. */
  function mapDom(s: Live) {
    const place = spotOf(String(s.place ?? 'middle') as Parameters<typeof spotOf>[0])
    set('mapPlace', place.label)
    const thoughtNode = document.getElementById('mapThought')
    const thought = String(s.thought ?? '').trim()
    if (thoughtNode) {
      thoughtNode.hidden = !thought
      if (thought) thoughtNode.textContent = thought
    }
    const badge = document.getElementById('mapBadge')
    if (badge) badge.dataset.at = String(s.activityAt ?? s.lastTick ?? s.thoughtAt ?? '')

    const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    const recentHost = document.getElementById('recentActs')
    const recentRule = document.getElementById('recentRule')
    const acts = (s.memory ?? [])
      .filter((m) => m && m.kind === 'act' && String(m.text ?? '').trim())
      .slice(-2)
      .reverse()
    if (recentHost && recentRule) {
      if (acts.length) {
        recentHost.hidden = false
        recentRule.hidden = false
        const sig = acts.map((a) => `${a.at}:${a.text}`).join('|')
        if (recentHost.dataset.sig !== sig) {
          recentHost.dataset.sig = sig
          recentHost.innerHTML = `<span class="miniLabel">recently</span><ul class="recentList">${acts.map((a) => `<li>${esc(oneLine(a.text))}</li>`).join('')}</ul>`
        }
      } else {
        recentHost.hidden = true
        recentRule.hidden = true
        recentHost.innerHTML = ''
      }
    }

    const becauseBlock = document.getElementById('becauseBlock')
    const becauseRule = document.getElementById('becauseRule')
    const becauseLine = document.getElementById('becauseLine')
    const becauseAge = document.getElementById('becauseAge')
    const becauseNext = document.getElementById('becauseNext')
    const why = [...(s.decisions ?? [])]
      .reverse()
      .find((d) => String(d.because ?? '').trim() || String(d.think ?? '').trim())
    if (becauseBlock && becauseRule && becauseLine && becauseAge && becauseNext) {
      if (why) {
        const reason = String(why.because ?? '').trim() || String(why.think ?? '').trim()
        becauseBlock.hidden = false
        becauseRule.hidden = false
        becauseLine.textContent = `Because of ${reason.replace(/[\s.]+$/, '')}`
        becauseAge.dataset.at = String(why.at ?? '')
        const under = oneLine(why.result)
        becauseNext.hidden = !under
        becauseNext.textContent = under
      } else {
        becauseBlock.hidden = true
        becauseRule.hidden = true
      }
    }
  }

  /** The diary sheet: only the real records that exist, in the stories card. */
  function diaryDom(s: Live) {
    const host = document.getElementById('diaryStory')
    if (!host) return
    const rows: [string, string][] = []
    const place = spotOf(String(s.place ?? 'middle') as Parameters<typeof spotOf>[0])
    const said = noise(s.activity) ? '' : s.activity
    const now = topLineOf(place.label, said)
    if (now) rows.push(['Right now', now])
    const why = [...(s.decisions ?? [])].reverse().find((d) => String(d.because ?? '').trim())
    if (why) rows.push(['Why he is going there', String(why.because).trim().replace(/[\s.]+$/, '')])
    const ongoing = String(s.soul?.memory?.ongoing ?? '').trim()
    if (ongoing) rows.push(['The story so far', ongoing])
    const wish = [...(s.wishes ?? [])].reverse().find((w) => w && !w.done && w.status !== 'built' && String(w.text ?? '').trim())
    if (wish) rows.push(['What he wants to do', String(wish.text).trim().replace(/[\s.]+$/, '')])
    const openAsk = askRows(s).find((r) => r.status === 'open')
    if (openAsk) rows.push(['A question he keeps asking', openAsk.text])
    const lastJournal = [...(s.journal ?? [])].reverse().find((j) => j && String(j.text ?? '').trim() && !noise(j.text))
    if (lastJournal) rows.push(['The latest change', String(lastJournal.text).trim().replace(/[\s.]+$/, '')])
    const sig = rows.map(([label, text]) => `${label}|${text}`).join('\n')
    if (host.dataset.sig === sig) return
    host.dataset.sig = sig
    const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    host.innerHTML = rows.length
      ? rows.map(([label, text]) => `<section class="storyBlock"><h3>${esc(label)}</h3><p>${esc(text)}</p></section>`).join('')
      : '<p class="none">nothing written yet</p>'
  }

  /** The count beside every sheet title, read from the real list that sheet shows. */
  function sheetCountsDom(s: Live) {
    if (sheetEl) sheetEl.dataset.pane = activePane
    const counts: Record<string, number> = {
      chatSheet: (s.chat ?? []).length,
      thoughtSheet: liveThoughtsOf(s as unknown as CreatureState).length,
      requestSheet: askRows(s).length,
      moreSheet: madeList(s).length,
      diarySheet: diaryOf(s).length,
    }
    for (const [pane, count] of Object.entries(counts)) {
      for (const node of Array.from(document.querySelectorAll(`[data-count="${pane}"]`))) {
        const text = String(count)
        if (node.textContent !== text) node.textContent = text
      }
    }
    for (const dot of Array.from(document.querySelectorAll('[data-ask-dot]'))) {
      ;(dot as HTMLElement).hidden = !hasOpenAsk(s)
    }
  }

  /** His current interests: a short plain list, newest first, his own words only. */
  function interestsDom(s: Live) {
    const block = document.getElementById('interestBlock')
    const list = document.getElementById('interestList')
    if (!block || !list) return
    const rows = [...(s.interests ?? [])]
      .filter((i) => i && typeof i.thing === 'string' && i.likeCount >= 3)
      .map((i) => ({ ...i, thing: cleanInterestWords(i.thing, 120) }))
      .filter((i) => i.thing)
      .sort((a, b) => Date.parse(b.formedAt || b.lastLikeAt || '') - Date.parse(a.formedAt || a.lastLikeAt || ''))
    const sig = rows.map((r) => r.thing).join('|')
    if (list.dataset.sig === sig && block.dataset.sig === String(rows.length ? 1 : 0)) return
    list.dataset.sig = sig
    block.dataset.sig = String(rows.length ? 1 : 0)
    if (!rows.length) {
      block.hidden = true
      list.innerHTML = ''
      return
    }
    const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    block.hidden = false
    list.innerHTML = rows.map((r) => `<li class="mind interest"><span class="what">${esc(r.thing)}</span></li>`).join('')
  }

  /** His inner life: short plain lists, newest first, his own words and the date. */
  function innerDom(s: Live) {
    const when = (iso?: string): string => {
      const at = String(iso ?? '')
      return at.length >= 16 ? `${at.slice(0, 10)} ${at.slice(11, 16)}` : at.slice(0, 10)
    }
    const newest = <T extends { at?: string }>(items: T[]): T[] =>
      [...items].sort((a, b) => Date.parse(b.at ?? '') - Date.parse(a.at ?? ''))
    const insights = newest((s.insights ?? []).filter((i) => i && i.alive !== false && cleanInnerWords(i.words, 240) && (i.events?.length ?? 0) >= 3))
    const dreams = newest((s.dreams ?? []).filter((d) => d && cleanInnerWords(d.words, 200)))
    const aspirations = newest((s.aspirations ?? []).filter((a) => a && a.alive !== false && cleanInnerWords(a.words, 200)))
    const answers = newest((s.answers ?? []).filter((a) => a && cleanInnerWords(a.words, 500)))
    const sig = JSON.stringify([
      insights.map((i) => [i.words, i.at]),
      dreams.map((d) => [d.words, d.at, d.doneAt ?? '']),
      aspirations.map((a) => [a.words, a.at]),
      answers.map((a) => [a.words, a.at]),
    ])
    const host = document.getElementById('innerBlock')
    if (!host || host.dataset.sig === sig) return
    host.dataset.sig = sig
    const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    const paint = (id: string, rows: { words: string; note: string }[]): void => {
      const list = document.getElementById(id)
      if (!list) return
      list.innerHTML = rows.length
        ? rows
            .map((r) => `<li class="mind inner"><span class="what">${esc(r.words)}</span><em class="innerWhen">${esc(r.note)}</em></li>`)
            .join('')
        : '<li class="none">nothing yet</li>'
    }
    paint('insightList', insights.map((i) => ({ words: cleanInnerWords(i.words, 240), note: when(i.at) })))
    paint('dreamList', dreams.map((d) => ({
      words: cleanInnerWords(d.words, 200),
      note: d.doneAt ? `${when(d.at)} · done ${when(d.doneAt)}` : when(d.at),
    })))
    paint('aspirationList', aspirations.map((a) => ({ words: cleanInnerWords(a.words, 200), note: when(a.at) })))
    paint('answerList', answers.map((a) => ({ words: cleanInnerWords(a.words, 500), note: when(a.at) })))
  }

  function thoughtsDom(s: Live) {
    const list = document.getElementById('thoughtList')
    if (!list) return
    const sheet = document.getElementById('thoughtSheet')
    // His own thoughts only, read from thoughtLog with the same filters as his
    // mind: object captions, bare prop labels, activity recaps and the journal
    // (the activity log) never feed the thoughts tab. liveThoughtsOf is oldest
    // first; the page shows the newest thought at the top.
    const lines = liveThoughtsOf(s as unknown as CreatureState)
      .filter((e) => !noise(e.text))
      .reverse()
    const topics = groupThoughts(s as unknown as CreatureState, lines)
    currentTopics = topics
    if (openTopic && !topics.some((t) => t.name === openTopic)) {
      openTopic = ''
      topicLimit = 3
    }
    const active = topics.find((t) => t.name === openTopic)
    const reflection = active ? ((s.topics ?? []).find((t) => t.name === active.name)?.reflection ?? '') : ''
    const sig = active
      ? `topic|${active.name}|${topicLimit}|${reflection}|${active.thoughts.map((t) => `${t.at}:${t.text}`).join('|')}`
      : `list|${topics.map((t) => `${t.name}=${t.count}@${t.latestAt}`).join('|')}`
    if (list.dataset.sig === sig) return
    list.dataset.sig = sig
    const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const attr = (v = '') => esc(v).replace(/"/g, '&quot;')
    sheet?.classList.toggle('topic-open', Boolean(active))
    if (!active) {
      list.className = 'chat topicList'
      list.innerHTML = topics.length
        ? topics
            .map(
              (t) =>
                `<li class="topicRow"><button class="topicBtn" type="button" data-topic="${attr(t.name)}"><span class="topicName">${esc(t.name)}</span><span class="topicCount"> - ${t.count}</span></button></li>`,
            )
            .join('')
        : '<li class="none">no thought yet</li>'
      return
    }
    const shown = active.thoughts.slice(0, Math.min(topicLimit, active.thoughts.length))
    const more = active.thoughts.length > shown.length
    list.className = 'chat topicDetail'
    list.innerHTML =
      `<li class="topicBar"><button class="tiny topicBack" type="button" data-topic-back="1">all topics</button><span class="topicTitle">${esc(active.name)} - ${active.count}</span>${more ? '<button class="tiny topicMore" id="topicShowMore" type="button">Show more</button>' : ''}</li>` +
      (reflection
        ? `<li class="topicReflection"><span class="tag">WHY IT KEEPS COMING BACK</span><p>${esc(reflection)}</p></li>`
        : '') +
      shown
        .map(
          (e) =>
            `<li class="mind thought"><span class="tag">THOUGHT</span><span class="what">${esc(e.text)}</span><em data-at="${attr(e.at)}">${ago(e.at)}</em></li>`,
        )
        .join('')
  }

  document.getElementById('thoughtList')?.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement | null)?.closest('button')
    if (!button) return
    const list = document.getElementById('thoughtList')
    const redraw = () => {
      if (list) delete list.dataset.sig
      if (state) thoughtsDom(state)
    }
    if (button.dataset.topic) {
      openTopic = button.dataset.topic
      topicLimit = 3
      redraw()
      if (sheetBody) sheetBody.scrollTop = 0
      return
    }
    if (button.dataset.topicBack) {
      openTopic = ''
      topicLimit = 3
      redraw()
      if (sheetBody) sheetBody.scrollTop = 0
      return
    }
    if (button.id === 'topicShowMore') {
      const active = currentTopics.find((t) => t.name === openTopic)
      if (!active || topicLimit >= active.thoughts.length) return
      topicLimit = Math.min(active.thoughts.length, topicLimit + 3)
      redraw()
    }
  })

  // each inner-life heading is a real button: one tap opens or closes its list
  document.getElementById('innerBlock')?.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement | null)?.closest('button.innerToggle') as HTMLButtonElement | null
    if (!button) return
    const list = document.getElementById(button.getAttribute('aria-controls') ?? '')
    if (!list) return
    const open = button.getAttribute('aria-expanded') !== 'true'
    button.setAttribute('aria-expanded', open ? 'true' : 'false')
    list.hidden = !open
  })

  document.getElementById('requestList')?.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement | null)?.closest('button')
    if (!button || button.id !== 'requestShowMore') return
    const total = state ? askRows(state).length : 0
    if (askLimit >= total) return
    askLimit = Math.min(total, askLimit + 3)
    const list = document.getElementById('requestList')
    if (list) delete list.dataset.sig
    if (state) requestsDom(state)
  })

  /** The park notice board line Corbin saved, shown above what he made. */
  function boardDom(s: Live) {
    const host = document.getElementById('parkBoardSaved')
    const input = document.getElementById('parkBoardText') as HTMLInputElement | null
    const saved = s.parkboard?.text ?? ''
    if (host) host.textContent = saved ? `on the board now: "${saved}"` : 'nothing pinned by you yet'
    if (input && saved && !input.value) input.placeholder = saved.slice(0, 80)
  }

  let boardSending = false
  document.getElementById('parkBoardForm')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    // one save at a time, and only a clean short line goes to the board
    if (boardSending) return
    const input = document.getElementById('parkBoardText') as HTMLInputElement | null
    const button = e.currentTarget instanceof HTMLFormElement ? e.currentTarget.querySelector('button') : null
    const text = (input?.value ?? '').replace(/\s+/g, ' ').replace(/[<>]/g, '').trim().slice(0, 160)
    if (!text) return
    boardSending = true
    if (button) button.disabled = true
    try {
      const ok = await sendSignal('park_board', 'corbin', text)
      if (ok) {
        if (input) input.value = ''
        const host = document.getElementById('parkBoardSaved')
        if (host) host.textContent = `saving on the board: "${text}"`
      } else {
        const host = document.getElementById('parkBoardSaved')
        if (host) host.textContent = 'did not save just now. Try again.'
      }
    } finally {
      boardSending = false
      if (button) button.disabled = false
    }
  })

  document.getElementById('askForm')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const input = document.getElementById('askText') as HTMLInputElement | null
    const words = (input?.value ?? '').trim()
    if (!words) return
    if (input) input.value = ''
    // while one of his asks is open, the words typed in the chat are the answer
    await sendSignal(state && hasOpenAsk(state) ? 'answer' : 'ask', '', words.slice(0, 200))
    const list = document.getElementById('chatList')
    if (list) {
      // the line that just left the phone goes to the top with the rest
      delete list.dataset.sig
      list.insertAdjacentHTML(
        'afterbegin',
        `<li class="say person"><span class="who">you</span><span class="what">${words.replace(/</g, '&lt;')}</span><em>on its way to him</em></li>`,
      )
    }
  })

  let liveHour = 12
  /** the hour and day the page is running from, and when it took them */
  let clockBase = { hour: 12, day: 1, at: Date.now() }

  /**
   * The clock and the activity strip, and nothing else.
   *
   * These are the only words on the page that move while his file sits still, so
   * they are the only words written once a second. Every write goes through
   * `set`, which returns at once when the text is already right, so a second in
   * which nothing changed costs one string compare per line and no layout.
   */
  function paintClock() {
    const s = state
    if (!s || sheetDragging) return
    // the clock runs in real time. His file is written every five minutes, so
    // the hour is the hour of that write plus everything since, and the day
    // rolls over at local midnight even when no block has run.
    // the hour in his file, plus everything since the page took that hour. The
    // base is reset only when the hour in his file really moves, so the minute
    // ticks here even when his file sits still for ten minutes
    if ((s.hour ?? 12) !== clockBase.hour || s.day !== clockBase.day) {
      clockBase = { hour: s.hour ?? 12, day: s.day, at: Date.now() }
    }
    const at = clockAt(clockBase.hour, clockBase.day, Date.now() - clockBase.at)
    liveHour = at.hh + (at.mm + at.ss / 60) / 60
    set(
      'when',
      `day ${at.day} · ${String(at.hh).padStart(2, '0')}:${String(at.mm).padStart(2, '0')}:${String(at.ss).padStart(2, '0')}`,
    )
    const recordedPlace = spotOf(String(s.place ?? 'middle') as Parameters<typeof spotOf>[0])
    set('where', recordedPlace.label)
    // While a drawing waits on the easel, the visible line says what he is doing
    // in plain words. The raw service error stays in his state and logs, never on
    // the screen.
    const pending = s.paintPending
    const waitLine =
      pending && pending.judgeOutcome === 'unjudged' && String(s.place ?? '') === 'studio'
        ? 'standing at the easel, looking at the picture'
        : ''
    // the strip says only what the recorded state holds: his real place and the
    // activity the act itself wrote, never the block's planned line
    const said = waitLine || (noise(s.activity) ? '' : s.activity)
    const doing = topLineOf(recordedPlace.label, said)
    set('line', stripLineOf(recordedPlace.label, said))
    set('lineAge', s.activityAt ? ago(s.activityAt) : ago(s.lastTick))
    sayTop(doing)
  }

  /**
   * Everything else on the page: the bulletin, the gallery, the requests.
   *
   * This runs when his file really changed, never on a timer, so a poll that
   * brought the same file draws nothing at all.
   */
  function paintDom() {
    const s = state
    if (!s || sheetDragging) return
    paintClock()
    mapDom(s)
    galleryOf(s)
    boardDom(s)
    notesDom(s)
    diaryDom(s)
    chatDom(s)
    interestsDom(s)
    innerDom(s)
    thoughtsDom(s)
    requestsDom(s)
    sheetCountsDom(s)
    // the closed card can grow with real text: keep the camera buttons clear above it
    if (sheetEl && !sheetEl.classList.contains('open')) {
      const h = Math.round(sheetEl.getBoundingClientRect().height)
      if (h > 0 && Math.abs(h - barH) > 1) {
        barH = h
        setPanelHeight(barH)
      }
    }
    yard.setHour(liveHour)
  }

  let placed = false
  /** His file, applied once each time it really changes. One reader for the page. */
  const apply = (next: Live) => {
    state = next
    // the first look puts him where the block says he is, so a refresh does not
    // show him walking up from the middle of the yard
    if (!placed) {
      placed = true
      const at = actNow(Date.now())
      const point = standAt(at.spot)
      bot.group.position.set(point.x, 0, point.z)
      bot.group.rotation.y = at.spot.face
    }
    bot.setState(next)
    yard.setHour(next.hour ?? 12)
    // the statue in the sand grows with the step he has really reached, read from
    // his world record first and from the statue itself when the record is older
    const stat = next.world?.stat
    yard.setStatue(stat?.stage ?? next.statue?.stage ?? 0, stat?.subject ?? next.statue?.subject ?? '')
    // the two rows of the garden bed, from the same record: bare soil, a shoot,
    // a full plant, or bare again after he picked it
    yard.setBeds(next.world?.garden ?? [])
    // the yard he changed stands there: his wall, his path, his planted seed
    yard.setChanges(next.yard?.changes ?? [])
    // the real yard clutter and swept path, drawn from the stored tidy record
    yard.setTidy(next.world?.tidy ?? null)
    // the sandbox work: holes, mounds, bucket and wheelbarrow, from his own file
    yard.setSandbox(next.sandbox ?? next.world?.sandbox ?? null)
    // the small keepsakes he made at the places he visits
    yard.setKeepsakes(next.world?.keepsakes ?? null)
    yard.setPicture(newest(next, 'painting'))
    yard.setThought(newest(next, 'thought'))
    // his newest note shows on the paper in the journaling place
    yard.setNote((next.journal ?? []).slice(-1)[0]?.text ?? '')
    syncBuilt(next.wishes)
    paintDom()
  }
  onLive(apply)
  setInterval(paintClock, 1_000)
  setInterval(paintAges, 1_000)

  const clock = new THREE.Clock()
  let lastIndex = -2
  let popAt = 0
  let popKey = ''
  // the angle he faces is worked out once for each act and place, and held
  let faceIndex = -2
  let faceSpot = ''
  let faceHeld = 0
  let frames = 0
  const walker = makeWalker()
  const target = new THREE.Vector3()
  const props: Record<string, THREE.Group> = {
    easel: yard.props.easel.group,
    desk: yard.props.desk.group,
    board: yard.props.board.group,
    seat: yard.props.seat.group,
  }

  // where each thing to work on really is, once, from the shape the yard built.
  // His body turns toward this, so the canvas, the paper and the board are in
  // front of him and not off to one side
  const propCentre: Record<string, THREE.Vector3> = {}
  for (const [key, group] of Object.entries(props)) {
    // read in the yard's own space, the same space his feet are in
    const c = new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3())
    propCentre[key] = new THREE.Vector3((c.x - YARD_AT.x) / YARD_SCALE, c.y / YARD_SCALE, (c.z - YARD_AT.z) / YARD_SCALE)
  }

  /**
   * The way he faces while he is at a place.
   *
   * It is read from the point he stands at, not from where he is this frame, and
   * the caller keeps it for the whole act. A prop's own centre decides it when
   * there is a prop; anywhere else it is the place's own angle. So the angle he
   * faces holds still for a whole act, and it never flips between two readings
   * as his feet come closer.
   */
  const faceFor = (at: { act?: { at: string }; spot: Spot }): number => {
    const key = at.act?.at ?? at.spot.key
    const centre = propCentre[key]
    if (!centre) return at.spot.face
    const stand = standAt(at.spot)
    return Math.atan2(centre.x - stand.x, centre.z - stand.z)
  }

  /** One page of the diary: the day he wrote it, the time, and the words. */
  type DiaryPage = { day: number; time: string; text: string }

  /** the time he wrote, in the page's own hours and minutes */
  const clockOf = (iso: string): string => {
    const at = new Date(iso)
    if (Number.isNaN(at.getTime())) return '--:--'
    return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
  }

  /**
   * His diary, one page for each entry he wrote: its own day, the time he wrote
   * it, and his words. Newest page first. The desk shows these pages one after
   * another; it never prints the whole journal as one run of words.
   */
  function diaryOf(s: Live): DiaryPage[] {
    return (s.journal ?? [])
      .filter((j) => j && typeof j.text === 'string' && !noise(j.text))
      .slice(-40)
      .reverse()
      .map((j) => ({ day: Number(j.day ?? 0), time: clockOf(j.at), text: j.text.trim() }))
  }

  /** True for a line that is not his own words: an instruction of the old mind,
   *  or the shape of an answer written out (a key and a colon). Kept out of both
   *  lists, so the old junk in his file is not shown to him either. */
  const noise = (text?: string): boolean => {
    const t = (text ?? '').trim()
    if (!t) return true
    if (/"[a-z_]+\s*"\s*:/i.test(t)) return true
    return /\b(ask the person|move something in the yard|put it back|take it away|paint a thing)\b/i.test(t)
  }

  /* ------------------------------------------------------------- the frame ---- */

  /**
   * One step of the world, always the same length, whatever the screen does.
   *
   * The old loop moved him by whatever the frame gap was, capped at 50 ms, so a
   * slow phone walked him at half speed. Now the time is collected and spent in
   * whole steps of 1/60 s. Five steps is the cap for one frame, so a long stall
   * is dropped instead of jumping.
   */
  const STEP = 1 / 60
  let behind = 0
  let t = 0
  let realDt = 0
  const headQuat = new THREE.Quaternion()
  const bodyQuat = new THREE.Quaternion()
  const upNow = new THREE.Vector3()
  const faceNow = new THREE.Vector3()
  const bodyFwd = new THREE.Vector3()
  const WORLD_UP = new THREE.Vector3(0, 1, 0)
  const HEAD_FWD = new THREE.Vector3(0, 0, 1)
  /** the act, read again four times a second instead of every frame */
  let actCached = actNow(Date.now())
  let actReadAt = Date.now()
  /** one object, written in place, so the head check allocates nothing */
  const headProbe: Record<string, number> = {}

  /** how long the script of one frame really takes, smoothed. Not drawn. */
  let costMs = 0

  const loop = () => {
    const costFrom = performance.now()
    realDt = Math.min(0.25, clock.getDelta())
    const now = Date.now()
    behind += realDt
    if (now - actReadAt > 250) {
      actReadAt = now
      actCached = actNow(now)
    }
    const current = actCached
    const spot: Spot = current.spot
    const p = bot.group.position
    const step = walker.next(p.x, p.z, spot)
    // sitting on a bench is a real place for his body: he rests on the bench
    // itself, not on the spot point beside it
    const seated = state?.sitting && state.sitting.place === spot.key ? benchFor(state.sitting.place) : null
    if (seated) target.set(seated.x, seated.y, seated.z)
    else target.set(step.x, floorAt(step.x, step.z), step.z)
    // the house walls fade away while he is inside so he can be seen in the rooms
    yard.setInside(roomAt(p.x, p.z)?.key ?? null)
    // where he stands on the ground, so the eye and his face are read in one space
    const wp = toWorld(p.x, p.z)
    const viewer = Math.atan2(cam.position.x - wp.x, cam.position.z - wp.z)
    if (current.index !== faceIndex || spot.key !== faceSpot) {
      faceIndex = current.index
      faceSpot = spot.key
      faceHeld = seated ? seated.face : faceFor(current)
    }
    bot.setWorking(Boolean(current.act))
    // his body does the act: sitting, painting, writing, reaching for the board
    bot.setPose(current.act?.anim || 'walk', current.act?.tool || '')
    let ran = 0
    while (behind >= STEP && ran < 5) {
      t += STEP
      bot.update(t, STEP, target, faceHeld, viewer)
      yard.animate(t, STEP)
      behind -= STEP
      ran += 1
    }
    if (ran === 5) behind = 0
    rig.follow(wp.x, wp.z)
    // a small reading of what his body really did this frame, for a check of the
    // motion on a real page. It is not drawn anywhere.
    frames += 1
    ;(window as unknown as { __rivet?: Record<string, number | string> }).__rivet = {
      frame: frames,
      t: Math.round(t * 1000) / 1000,
      x: Math.round(p.x * 1000) / 1000,
      z: Math.round(p.z * 1000) / 1000,
      face: Math.round((bot.group.rotation.y * 180) / Math.PI * 10) / 10,
      place: spot.key,
      act: current.index,
      cost: Math.round(costMs * 100) / 100,
    }

    // The head, read from the world: its up axis, the way its face points, and
    // the angle between that face and the body's own forward axis. It is
    // updated every frame and written nowhere on the page, so a check can sample
    // the real angles from outside.
    bot.head.getWorldQuaternion(headQuat)
    bot.group.getWorldQuaternion(bodyQuat)
    upNow.copy(WORLD_UP).applyQuaternion(headQuat).normalize()
    faceNow.copy(HEAD_FWD).applyQuaternion(headQuat).normalize()
    bodyFwd.copy(HEAD_FWD).applyQuaternion(bodyQuat).normalize()
    headProbe.upDeg = Math.round(upNow.angleTo(WORLD_UP) * 180 / Math.PI * 100) / 100
    headProbe.faceDeg = Math.round(faceNow.angleTo(bodyFwd) * 180 / Math.PI * 100) / 100
    headProbe.upx = Math.round(upNow.x * 1000) / 1000
    headProbe.upy = Math.round(upNow.y * 1000) / 1000
    headProbe.upz = Math.round(upNow.z * 1000) / 1000
    headProbe.fx = Math.round(faceNow.x * 1000) / 1000
    headProbe.fy = Math.round(faceNow.y * 1000) / 1000
    headProbe.fz = Math.round(faceNow.z * 1000) / 1000
    headProbe.yawDeg = Math.round((bot.head.rotation.y * 180) / Math.PI * 100) / 100
    headProbe.pitchDeg = Math.round((bot.head.rotation.x * 180) / Math.PI * 100) / 100
    headProbe.ms = now
    ;(window as unknown as { __head?: Record<string, number> }).__head = headProbe

    if (current.index !== lastIndex) {
      lastIndex = current.index
      popKey = spot.key
      popAt = t
    }
    const prop = props[popKey]
    if (prop) {
      const k = Math.max(0, 1 - (t - popAt) / 0.45)
      prop.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.12)
    }
    const show = Boolean(current.act && current.index >= 0 && now - current.started < 8_000)
    label.visible = show
    if (show && current.act) {
      drawLabel(current.act.do)
      label.position.set(p.x, 1.75, p.z)
    }
    rig.update(realDt)
    r.render(sc, cam)
    // the cost of the script of this frame, smoothed over a few frames
    costMs = costMs * 0.9 + (performance.now() - costFrom) * 0.1
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}

void startEnclosure()

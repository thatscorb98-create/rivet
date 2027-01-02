import type * as T3 from 'three'
import { drawPicture } from './feed'
import { makeRobotPage, type RobotKey } from './robot-page'
import { makeMap2D, FRIEND_OFFSET, type Map2D } from './map2d'
import type { CreatureState } from '../shared/types'
import { isSelfPicture, orderGallery, paintedNote, spotOf, toWorld, YARD_AT, YARD_SCALE, type Made, type Spot } from '../shared/zoo'
import { sendSignal } from './signals'
import { BUILDS, clockAt, timeAgo } from '../shared/mind'
import { onLive } from './mind-view'
import { askRows, hasOpenAsk, openAskRowsForPage, type HisAsk } from '../shared/asks'
import { requestRows } from '../shared/requests'
import type { SandboxWork } from '../shared/sandbox'
import type { YardChange } from '../shared/changes'
import { stripLineOf, topLineOf } from '../shared/words'
import { becauseSentence, plainBecauseFor } from '../shared/say'
import { diaryLineBad, storyFault, storyLineOf } from '../shared/story'
import { repairMeterText } from '../shared/meter'
import { benchFor, floorAt, roomAt } from '../shared/rooms'
import { carryLocalDateKey } from '../shared/day-carry'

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
  memory?: {
    log?: string[]
    ongoing?: string
    kept?: { at: string; text: string }[]
    purpose?: {
      words?: string
      day?: number
      at?: string
      history?: { words?: string; day?: number; endedDay?: number; at?: string; endedAt?: string; whyChanged?: string }[]
    }
  }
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
/** answers already sent from this page, keyed by request id or ask id, so one row is never sent twice */
const sentAnswers = new Map<string, string>()
const sendingAnswers = new Set<string>()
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
  if (sheetDragging || document.hidden) return
  const root = document.getElementById('picWrap')?.classList.contains('open')
  if (root) return
  const stage = document.getElementById('enclosure')
  if (!stage) return
  for (const el of Array.from(stage.querySelectorAll('[data-at]'))) {
    const node = el as HTMLElement
    if (!node.offsetParent) continue
    const text = ago(node.dataset.at)
    if (node.textContent !== text) node.textContent = text
  }
}


type WorldModules = {
  THREE: typeof import('three')
  makeRobot: typeof import('./robot').makeRobot
  makeRig: typeof import('./camera').makeRig
  BRIDGE_DECK_Y: number
  GROUND_FOV: number
  makeWalker: typeof import('./paths').makeWalker
  onBridge: typeof import('./paths').onBridge
  standAt: typeof import('./paths').standAt
  buildYard: typeof import('./yard').buildYard
  BUILT_AT: typeof import('./built').BUILT_AT
  applyBenchStage: typeof import('./built').applyBenchStage
  makeBuild: typeof import('./built').makeBuild
}

/** The 3D modules load only when Corbin enters the 3D world, never on the 2D map. */
let worldModulesPromise: Promise<WorldModules> | null = null
function loadWorldModules(): Promise<WorldModules> {
  if (!worldModulesPromise) {
    worldModulesPromise = Promise.all([
      import('three'),
      import('./robot'),
      import('./camera'),
      import('./paths'),
      import('./yard'),
      import('./built'),
    ]).then(([three, robot, camera, paths, yard, built]) => ({
      THREE: three,
      makeRobot: robot.makeRobot,
      makeRig: camera.makeRig,
      BRIDGE_DECK_Y: paths.BRIDGE_DECK_Y,
      GROUND_FOV: camera.GROUND_FOV,
      makeWalker: paths.makeWalker,
      onBridge: paths.onBridge,
      standAt: paths.standAt,
      buildYard: yard.buildYard,
      BUILT_AT: built.BUILT_AT,
      applyBenchStage: built.applyBenchStage,
      makeBuild: built.makeBuild,
    }))
  }
  return worldModulesPromise
}

type WorldOptions = {
  canvas: HTMLCanvasElement
  mode: 'ground' | 'as-url'
  getState: () => Live | null
  isPaused: () => boolean
  onRobotClick: (key: RobotKey) => void
  onExit: () => void
}

type WorldHandle = {
  apply: (state: Live) => void
  setHour: (hour: number) => void
  sync: () => void
  dispose: () => void
}

export async function startEnclosure(): Promise<void> {
  const mapCanvas = document.getElementById('map2d') as HTMLCanvasElement | null
  if (!mapCanvas) return

  let map2d: Map2D | null = null
  let worldHandle: WorldHandle | null = null
  let worldLoading = false
  let state: Live | null = null
  let panelOpenNow = false
  let pageOpenNow = false
  let picOpenNow = false
  const isPhone = (): boolean => window.innerWidth < 760
  const worldLoad = document.getElementById('worldLoad') as HTMLElement | null
  const walkBtn = document.getElementById('walkBtn') as HTMLButtonElement | null
  const setWalkLabel = (text: string): void => {
    if (!walkBtn) return
    walkBtn.textContent = text
    walkBtn.setAttribute('aria-label', text)
    walkBtn.classList.toggle('on', text === 'back to overview')
  }
  const setLoadingLine = (on: boolean): void => {
    if (worldLoad) worldLoad.hidden = !on
  }

  // Piece 55b: the dock is as tall as its own line plus chips and padding.
  // Its real height drives --dock-h, so the stage and the sheet stop exactly
  // at the dock's top edge and the dock children can never spill past it.
  const dockEl = document.getElementById('dock')
  const syncDockH = () => {
    if (!dockEl) return
    const h = dockEl.getBoundingClientRect().height
    if (h <= 0) return
    document.documentElement.style.setProperty('--dock-h', `${Math.round(h * 100) / 100}px`)
  }
  syncDockH()
  if (dockEl && typeof ResizeObserver !== 'undefined') new ResizeObserver(syncDockH).observe(dockEl)
  window.addEventListener('resize', syncDockH)

  const syncViews = (): void => {
    worldHandle?.sync()
    map2d?.refresh()
  }

  // piece 54: a robot's own full-screen page, opened by clicking the robot
  const robotPage = makeRobotPage({
    onOpen: () => {
      pageOpenNow = true
      syncViews()
    },
    onClose: () => {
      pageOpenNow = false
      syncViews()
    },
  })

  // piece 56: the overview is a light 2D map. No WebGL and no 3D scene exist
  // here. The 3D world starts only when Corbin taps "walk the map".
  map2d = makeMap2D(mapCanvas, {
    onRobotClick: (key) => {
      closePanel()
      robotPage.open(key)
    },
    isPaused: () =>
      document.body.classList.contains('walking') ||
      worldHandle !== null ||
      pageOpenNow ||
      picOpenNow ||
      (panelOpenNow && isPhone()),
  })

  setWalkLabel('walk the map')
  walkBtn?.addEventListener('click', () => {
    closePanel()
    if (worldHandle) {
      leave3D()
      return
    }
    void enter3D('walk')
  })

  async function enter3D(reason: 'walk' | 'view'): Promise<void> {
    if (worldHandle || worldLoading) return
    worldLoading = true
    setWalkLabel('back to overview')
    // The 2D map stays up for at least one more paint before any 3D work starts.
    await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
    let showTimer = 0
    try {
      if (worldLoad) {
        showTimer = window.setTimeout(() => {
          if (worldLoading) setLoadingLine(true)
        }, 120)
      }
      const mods = await loadWorldModules()
      // free the loading timer; the plain loading line stays up for one frame,
      // so a slow scene build never looks like a frozen page
      if (showTimer) window.clearTimeout(showTimer)
      if (!worldLoading) return
      setLoadingLine(true)
      await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
      if (!worldLoading) {
        setLoadingLine(false)
        return
      }
      const stageNode = document.querySelector('.stage')
      const canvas = document.createElement('canvas')
      canvas.id = 'view'
      canvas.setAttribute('aria-label', 'Rivet in his yard')
      if (stageNode) stageNode.insertBefore(canvas, mapCanvas!.nextSibling)
      document.body.classList.add('walking')
      const handle = buildWorld3D(mods, {
        canvas,
        mode: reason === 'walk' ? 'ground' : 'as-url',
        getState: () => state,
        isPaused: () => pageOpenNow || picOpenNow || (panelOpenNow && isPhone()),
        onRobotClick: (key) => {
          closePanel()
          robotPage.open(key)
        },
        onExit: () => leave3D(),
      })
      worldHandle = handle
      worldLoading = false
      setLoadingLine(false)
      setWalkLabel('back to overview')
      // keep the reading honest while the 2D map is paused under the 3D view
      const mapProbe = (window as unknown as { __rivetMap?: { webgl?: boolean; paused?: boolean } }).__rivetMap
      if (mapProbe) {
        mapProbe.webgl = true
        mapProbe.paused = true
      }
      map2d?.refresh()
      handle.sync()
    } catch {
      worldLoading = false
      if (showTimer) window.clearTimeout(showTimer)
      setLoadingLine(false)
      worldHandle?.dispose()
      worldHandle = null
      document.body.classList.remove('walking')
      setWalkLabel('walk the map')
      map2d?.refresh()
    }
  }

  function leave3D(): void {
    const handle = worldHandle
    worldHandle = null
    worldLoading = false
    setLoadingLine(false)
    if (handle) handle.dispose()
    document.body.classList.remove('walking')
    setWalkLabel('walk the map')
    map2d?.refresh()
  }

  const set = (id: string, text: string) => {
    const node = document.getElementById(id)
    if (node && node.textContent !== text) node.textContent = text
    for (const mirror of Array.from(document.querySelectorAll(`[data-mirror="${id}"]`))) {
      const el = mirror as HTMLElement
      if (el.textContent !== text) el.textContent = text
    }
  }
  /** Write text only when it really changed, so a state poll redraws nothing. */
  const putText = (node: Element | null, text: string) => {
    if (node && node.textContent !== text) node.textContent = text
  }

  /** One real sentence, with the person's "You" taken off the front. */
  const oneLine = (value: unknown): string => {
    const clean = String(value ?? '').replace(/\s+/g, ' ').trim().replace(/^You\s+/i, '')
    const first = clean.split(/(?<=[.!?])\s+/)[0] ?? clean
    return first.replace(/[\s.]+$/, '')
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
      .map((j) => ({ day: Number(j.day ?? 0), time: clockOf(j.at), text: repairMeterText(j.text.trim()) }))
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

  // ---- one painting, full screen -----------------------------------------

  const picWrap = document.getElementById('picWrap')
  const picCanvas = document.getElementById('picCanvas') as HTMLCanvasElement | null
  const closePic = () => {
    picOpenNow = false
    picWrap?.classList.remove('open')
    document.body.classList.remove('showing')
    syncViews()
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
    picOpenNow = true
    picWrap?.classList.add('open')
    document.body.classList.add('showing')
    syncViews()
  }

  const galleryOf = (s: Live) => {
    const gallery = document.getElementById('made')
    if (!gallery) return
    const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    const rowOf = (item: Made): string => {
      const when = `<span class="madeWhen" data-at="${item.at ?? ''}">${ago(item.at)}</span>`
      if (item.kind === 'page' && item.href)
        return `<li class="made page"><a href="./${item.href}">${esc(item.title || 'a page he made')}</a>${when}</li>`
      if (item.kind === 'painting' && item.drawing)
        return `<li class="made painting" data-pic="${item.id}"><canvas class="thumb" width="160" height="120" data-paint="${item.id}"></canvas><span class="madeTitle">${esc(item.title || 'a painting')}</span>${when}</li>`
      if (item.kind === 'bag')
        return `<li class="made thought bag"><span class="madeTitle">${esc(item.text || item.title || 'my bag')}</span>${when}</li>`
      return `<li class="made thought"><span class="madeTitle">${esc(item.text || item.title || 'a thought')}</span>${when}</li>`
    }
    // pictures first in a grid, then pages and other rows, newest first.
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
    if (append) gallery.insertAdjacentHTML('beforeend', fresh.map(rowOf).join(''))
    else gallery.innerHTML = items.length ? items.map(rowOf).join('') : '<li class="none">nothing made yet</li>'
    gallery.dataset.sig = sig
    for (const item of fresh) {
      if (item.kind !== 'painting' || !item.drawing) continue
      const c = gallery.querySelector(`[data-paint="${item.id}"]`) as HTMLCanvasElement | null
      if (c) drawPicture(c.getContext('2d')!, item.drawing)
    }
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

  // ---- piece 55: one bottom dock, one panel, one calm page -------------------

  const pageRows = (): number => (isPhone() ? 6 : 8)

  const paneIds: [string, string, string][] = [
    ['chatBtn', 'chatSheet', 'chat'],
    ['requestsBtn', 'requestSheet', 'what Rivet asks for'],
    ['moreBtn', 'moreSheet', 'what Rivet made'],
    ['diaryBtn', 'diarySheet', 'what Rivet wrote'],
  ]
  const panelEl = document.getElementById('bottomSheet')
  const sheetBody = document.getElementById('sheetScroll')
  const sheetTitle = document.getElementById('sheetTitle')
  const grab = document.getElementById('sheetGrab')
  const nowBtn = document.getElementById('nowBtn')
  const sheetCloseBtn = document.getElementById('sheetClose')
  let activePane = 'nowPane'
  let madeLimit = pageRows()
  let askLimit = pageRows()

  const closePanel = (): void => {
    if (!panelEl || !panelOpenNow) return
    panelOpenNow = false
    panelEl.classList.remove('open')
    document.body.classList.remove('panel-open')
    grab?.setAttribute('aria-expanded', 'false')
    for (const [, pane] of paneIds) {
      document.getElementById(btnOf(pane))?.setAttribute('aria-selected', 'false')
      document.getElementById(btnOf(pane))?.classList.remove('on')
    }
    nowBtn?.classList.remove('on')
    nowBtn?.setAttribute('aria-expanded', 'false')
    syncViews()
  }
  function btnOf(pane: string): string {
    return pane === 'chatSheet' ? 'chatBtn' : pane === 'requestSheet' ? 'requestsBtn' : pane === 'moreSheet' ? 'moreBtn' : pane === 'diarySheet' ? 'diaryBtn' : ''
  }

  const showPane = (id: string, title?: string): void => {
    activePane = id
    const panes = ['nowPane', ...paneIds.map((p) => p[1])]
    for (const pane of panes) {
      const node = document.getElementById(pane)
      if (!node) continue
      const on = pane === id
      node.classList.toggle('open', on)
      node.setAttribute('aria-hidden', on ? 'false' : 'true')
    }
    for (const [btn, pane, name] of paneIds) {
      const b = document.getElementById(btn)
      const on = pane === id
      b?.classList.toggle('on', on)
      b?.setAttribute('aria-selected', on ? 'true' : 'false')
      if (on && sheetTitle) sheetTitle.textContent = title || name
    }
    if (id === 'nowPane') {
      nowBtn?.classList.add('on')
      if (sheetTitle) sheetTitle.textContent = 'right now'
    } else {
      nowBtn?.classList.remove('on')
    }
    if (id === 'requestSheet' || id === 'moreSheet') {
      if (sheetBody) sheetBody.scrollTop = 0
    }
    if (sheetBody) sheetBody.scrollTop = 0
    if (state) {
      if (id === 'requestSheet') requestsDom(state)
      if (id === 'moreSheet') galleryOf(state)
      if (id === 'diarySheet') diaryDom(state)
      if (id === 'nowPane') nowDom(state)
    }
  }

  const openPanel = (id: string, title?: string): void => {
    if (id === 'chatSheet' || id === 'requestSheet' || id === 'moreSheet' || id === 'diarySheet') {
      // tapping the active chip again closes the panel
      if (panelOpenNow && activePane === id) {
        closePanel()
        return
      }
      if (id === 'moreSheet') {
        madeLimit = pageRows()
        const list = document.getElementById('made')
        if (list) delete list.dataset.sig
      }
      if (id === 'requestSheet') {
        askLimit = pageRows()
        const list = document.getElementById('requestList')
        if (list) delete list.dataset.sig
      }
    }
    showPane(id, title)
    if (panelEl) {
      panelEl.classList.add('open')
      panelOpenNow = true
      document.body.classList.add('panel-open')
      grab?.setAttribute('aria-expanded', 'true')
      nowBtn?.setAttribute('aria-expanded', id === 'nowPane' ? 'true' : 'false')
    }
    syncViews()
  }

  nowBtn?.addEventListener('click', () => {
    if (panelOpenNow && activePane === 'nowPane') closePanel()
    else openPanel('nowPane')
  })
  for (const [btn, pane] of paneIds) {
    document.getElementById(btn)?.addEventListener('click', () => {
      if (panelOpenNow && activePane === pane) closePanel()
      else openPanel(pane)
    })
  }
  sheetCloseBtn?.addEventListener('click', closePanel)
  for (const [btn] of paneIds) {
    document.getElementById(btn)?.addEventListener('keydown', (e) => {
      const index = paneIds.findIndex((x) => x[0] === btn)
      let next = -1
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (index + 1) % paneIds.length
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (index - 1 + paneIds.length) % paneIds.length
      else if (e.key === 'Home') next = 0
      else if (e.key === 'End') next = paneIds.length - 1
      if (next < 0) return
      e.preventDefault()
      document.getElementById(paneIds[next][0])?.focus()
      openPanel(paneIds[next][1])
    })
  }
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    if (picOpenNow) {
      closePic()
      e.preventDefault()
      return
    }
    if (pageOpenNow) return
    if (worldHandle) {
      leave3D()
      e.preventDefault()
      return
    }
    if (panelOpenNow) {
      closePanel()
      e.preventDefault()
    }
  })

  // tap the handle to close; drag the sheet down to close
  if (panelEl && grab) {
    let dragId: number | null = null
    let dragFromY = 0
    let dragNowY = 0
    let dragMoved = false
    let baseOffset = 0
    grab.addEventListener('pointerdown', (e) => {
      if (!panelOpenNow || !isPhone()) return
      if (e.button !== undefined && e.button !== 0) return
      dragId = e.pointerId
      dragFromY = e.clientY
      dragNowY = e.clientY
      dragMoved = false
      baseOffset = 0
      sheetDragging = true
      panelEl.classList.add('dragging')
      try {
        grab.setPointerCapture(e.pointerId)
      } catch {
        // a made-up pointer has no capture; window still hears the release
      }
      e.preventDefault()
    })
    grab.addEventListener('pointermove', (e) => {
      if (dragId === null || e.pointerId !== dragId) return
      dragNowY = e.clientY
      const dy = Math.max(0, dragNowY - dragFromY)
      if (Math.abs(dragNowY - dragFromY) > 4) dragMoved = true
      baseOffset = dy
      panelEl.style.transform = `translateY(${Math.min(dy, panelEl.getBoundingClientRect().height)}px)`
    })
    const endDrag = (e: PointerEvent) => {
      if (dragId === null || e.pointerId !== dragId) return
      dragId = null
      sheetDragging = false
      panelEl.classList.remove('dragging')
      panelEl.style.transform = ''
      try {
        grab.releasePointerCapture(e.pointerId)
      } catch {
        // no capture to release
      }
      if (!dragMoved) closePanel()
      else if (baseOffset > 70) closePanel()
    }
    grab.addEventListener('pointerup', endDrag)
    grab.addEventListener('pointercancel', endDrag)
    window.addEventListener('pointerup', endDrag)
    window.addEventListener('pointercancel', endDrag)
  }

  // robot chips in the now panel, and the quiet link to Rivet's own page
  document.getElementById('nowRobots')?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement | null)?.closest('button[data-robot]') as HTMLButtonElement | null
    if (!b?.dataset.robot) return
    closePanel()
    robotPage.open(b.dataset.robot as RobotKey)
  })
  document.getElementById('rivetPageLink')?.addEventListener('click', () => {
    closePanel()
    robotPage.open('rivet')
  })

  const showMoreMade = document.getElementById('showMore')
  const showMoreAsks = document.getElementById('askShowMore')
  showMoreMade?.addEventListener('click', () => {
    const total = state ? orderGallery(madeList(state)).length : 0
    if (madeLimit >= total) return
    madeLimit = Math.min(total, madeLimit + pageRows())
    galleryOf(state as Live)
  })
  showMoreAsks?.addEventListener('click', () => {
    const total = state ? requestRows(state).length + askRows(state).length : 0
    if (askLimit >= total) return
    askLimit = Math.min(total, askLimit + pageRows())
    if (state) requestsDom(state)
  })

  // board change: show the input only when tapped
  const boardChange = document.getElementById('boardChange')
  const boardForm = document.getElementById('parkBoardForm')
  boardChange?.addEventListener('click', () => {
    if (!boardForm) return
    boardForm.hidden = !boardForm.hidden
    if (!boardForm.hidden) (document.getElementById('parkBoardText') as HTMLInputElement | null)?.focus()
  })

  function nowDom(s: Live) {
    const thoughtNode = document.getElementById('mapThought')
    const thought = String(s.thought ?? '').trim()
    if (thoughtNode) {
      thoughtNode.hidden = !thought
      if (thought) putText(thoughtNode, thought)
    }
    const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    const recentHost = document.getElementById('recentActs')
    const acts = (s.memory ?? []).filter((m) => m && m.kind === 'act' && String(m.text ?? '').trim()).slice(-2).reverse()
    if (recentHost) {
      recentHost.hidden = !acts.length
      if (acts.length) {
        const sig = acts.map((a) => `${a.at}:${a.text}`).join('|')
        if (recentHost.dataset.sig !== sig) {
          recentHost.dataset.sig = sig
          recentHost.innerHTML = `<span class="sectionLabel">recently</span><ul class="recentList">${acts.map((a) => `<li>${esc(oneLine(a.text))}</li>`).join('')}</ul>`
        }
      }
    }
    const becauseBlock = document.getElementById('becauseBlock')
    const becauseLine = document.getElementById('becauseLine')
    const becauseAge = document.getElementById('becauseAge')
    const becauseNext = document.getElementById('becauseNext')
    const why = [...(s.decisions ?? [])].reverse().find((d) => String(d.because ?? '').trim() || String(d.think ?? '').trim())
    if (becauseBlock && becauseLine && becauseAge && becauseNext) {
      const reason = why ? String(why.because ?? '').trim() || String(why.think ?? '').trim() : ''
      const becauseText = becauseSentence(reason)
      if (why && becauseText) {
        becauseBlock.hidden = false
        putText(becauseLine, becauseText)
        const atText = String(why.at ?? '')
        if (becauseAge.dataset.at !== atText) becauseAge.dataset.at = atText
        const under = repairMeterText(oneLine(why.result))
        becauseNext.hidden = !under
        putText(becauseNext, under)
      } else {
        becauseBlock.hidden = true
      }
    }
  }

  function yardEventsDom(s: Live) {
    const host = document.getElementById('yardEvents')
    if (!host) return
    const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    const rows = [...(s.robotEvents ?? [])].filter((e) => e && (e.kind === 'meeting' || e.kind === 'work')).reverse().slice(0, 2)
    if (!rows.length) {
      host.hidden = true
      host.innerHTML = ''
      host.dataset.sig = ''
      return
    }
    const sig = rows.map((e) => `${e.id}:${e.at}:${e.title}:${(e.lines ?? []).map((l) => `${l.who}=${l.text}`).join(';')}`).join('|')
    if (host.dataset.sig === sig) return
    host.dataset.sig = sig
    host.hidden = false
    const when = (at: string) => {
      const d = new Date(at)
      if (Number.isNaN(d.getTime())) return ''
      return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    }
    host.innerHTML = [
      '<span class="sectionLabel">in the yard</span>',
      ...rows.map((e) => {
        const lines = (e.lines ?? []).map((l) => `<p class="yardEventLine"><b>${esc(l.who)}</b> ${esc(l.text)}</p>`).join('')
        return `<div class="yardEvent${e.kind === 'work' ? ' isWork' : ''}"><div class="yardEventHead"><span class="yardEventTitle">${esc(e.title)}</span><span class="yardEventTime" title="${esc(e.at)}">${esc(when(e.at))}</span></div>${lines}</div>`
      }),
    ].join('')
  }

  function chatDom(s: Live) {
    const list = document.getElementById('chatList')
    if (!list) return
    const chat = s.chat ?? []
    const sig = chat.slice(-20).map((c) => `${c.at}:${c.from}:${c.open ? 1 : 0}:${c.answer ?? ''}:${c.text}`).join('|')
    if (list.dataset.sig === sig) return
    list.dataset.sig = sig
    const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    if (!chat.length) {
      list.innerHTML = '<li class="none">nothing said yet</li>'
      return
    }
    list.innerHTML = chat
      .slice(-20)
      .reverse()
      .map((c) => {
        const who = c.from === 'person' ? 'you' : 'Rivet'
        const extra = c.from === 'him' && c.open ? '<em>waiting on you</em>' : c.answer ? `<em>you said: ${esc(c.answer)}</em>` : ''
        return `<li class="say ${c.from}"><span class="who">${who}</span><span class="what">${esc(c.text)}</span>${extra}</li>`
      })
      .join('')
  }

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

  function requestsDom(s: Live) {
    const list = document.getElementById('requestList')
    if (!list) return
    const requests = requestRows(s)
    const asks = [...openAskRowsForPage(s), ...askRows(s).filter((r) => r.status !== 'open')]
    type SheetRow = { kind: 'request' | 'question'; id: string; text: string; status: 'waiting' | 'done'; day: string; answer: string; answeredDay: string }
    const rowOfRequest = (r: (typeof requests)[number]): SheetRow => ({
      kind: 'request', id: r.id, text: r.text, status: r.status === 'waiting' ? 'waiting' : 'done', day: r.day, answer: r.answer, answeredDay: r.answeredDay,
    })
    const rowOfAsk = (r: (typeof asks)[number]): SheetRow => ({
      kind: 'question', id: r.id, text: r.text, status: r.status === 'open' ? 'waiting' : 'done', day: r.day, answer: r.answer, answeredDay: r.answeredDay,
    })
    const waiting: SheetRow[] = [
      ...requests.filter((r) => r.status === 'waiting').map(rowOfRequest),
      ...asks.filter((r) => r.status === 'open').map(rowOfAsk),
    ]
    const answered: SheetRow[] = [
      ...requests.filter((r) => r.status !== 'waiting').map(rowOfRequest),
      ...asks.filter((r) => r.status !== 'open').map(rowOfAsk),
    ]
    const rows = [...waiting, ...answered]
    const shown = rows.slice(0, Math.min(askLimit, rows.length))
    const sentSig = [...sentAnswers.entries()].map(([k, v]) => `${k}=${v}`).join(',')
    const sig = `${askLimit}|${rows.map((r) => `${r.kind}:${r.id}:${r.status}:${r.answer}:${r.answeredDay}`).join('|')}|${sentSig}`
    if (list.dataset.sig === sig) return
    // never replace the list while the person is typing an answer in it
    const focused = document.activeElement as HTMLElement | null
    if (focused && list.contains(focused) && focused.tagName === 'INPUT') return
    list.dataset.sig = sig
    const more = document.getElementById('askShowMore')
    if (more) more.hidden = rows.length <= shown.length
    const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    if (!rows.length) {
      list.innerHTML = '<li class="none">he has not asked for anything yet</li>'
      return
    }
    const rowHtml = (r: SheetRow): string => {
      const open = r.status === 'waiting'
      const key = r.kind === 'question' ? `ask:${r.id}` : r.id
      const sentWords = sentAnswers.get(key)
      const told = open
        ? sentWords !== undefined
          ? `<span class="askAnswer">sent: ${esc(sentWords)}</span><span class="meta">on its way to him</span>`
          : r.kind === 'request'
            ? `<form class="answerForm" data-request-id="${esc(r.id)}"><input type="text" maxlength="240" placeholder="your answer" aria-label="answer his request" /><button type="submit">send</button></form>`
            : `<form class="answerForm" data-ask-id="${esc(r.id)}"><input type="text" maxlength="240" placeholder="your answer" aria-label="answer his question" /><button type="submit">send</button></form>`
        : `${r.answer ? `<span class="askAnswer">you said: ${esc(r.answer)}</span>` : ''}<span class="meta">${esc(r.answeredDay || r.day)}</span>`
      const meta = open ? `asked ${esc(r.day)}` : ''
      return `<li class="askRow ${open ? 'waiting' : 'done'}"><span class="what">${esc(r.text)}</span>${meta ? `<span class="meta">${meta}</span>` : ''}${told}</li>`
    }
    const waitingShown = shown.filter((r) => r.status === 'waiting')
    const answeredShown = shown.filter((r) => r.status !== 'waiting')
    let html = ''
    if (waitingShown.length) html += '<li class="groupHead">waiting on you</li>' + waitingShown.map(rowHtml).join('')
    if (answeredShown.length) html += '<li class="groupHead">answered</li>' + answeredShown.map(rowHtml).join('')
    list.innerHTML = html
  }

  function diaryDom(s: Live) {
    const host = document.getElementById('diaryStory')
    if (!host) return
    const rows: [string, string][] = []
    const place = spotOf(String(s.place ?? 'middle') as Parameters<typeof spotOf>[0])
    const said = noise(s.activity) ? '' : s.activity
    const shown = topLineOf(place.label, said)
    const now = diaryLineBad(shown) ? `standing at ${place.label}` : shown
    if (now) rows.push(['Right now', now])
    const why = [...(s.decisions ?? [])].reverse().find((d) => String(d.because ?? '').trim())
    if (why) {
      let reason = String(why.because).trim().replace(/[\s.]+$/, '')
      if (diaryLineBad(reason)) {
        const built = plainBecauseFor(why.action, (why.params ?? {}) as Record<string, unknown>, place.label).replace(/[\s.]+$/, '')
        reason = diaryLineBad(built) ? '' : built
      }
      if (reason) rows.push(['Why', reason])
    }
    let ongoing = String(s.soul?.memory?.ongoing ?? '').trim()
    if (ongoing && storyFault(ongoing)) {
      const built = storyLineOf(s)
      ongoing = storyFault(built) ? '' : built
    }
    if (ongoing) rows.push(['Story so far', ongoing])
    type PurposePast = { words?: string; day?: number; endedDay?: number; at?: string; endedAt?: string; whyChanged?: string }
    type PurposeView = { words?: string; day?: number; at?: string; history?: PurposePast[] }
    const purpose = (s.soul?.memory as { purpose?: PurposeView } | undefined)?.purpose
    const purposeWords = String(purpose?.words ?? '').trim()
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const dayLabel = (day: unknown, at: unknown): string => {
      const ms = Date.parse(String(at ?? ''))
      const parts = Number.isFinite(ms) ? carryLocalDateKey(new Date(ms)).split('-').map(Number) : []
      const dateText = parts.length === 3 ? `${months[(parts[1] ?? 1) - 1]} ${parts[2]}` : ''
      const n = Number.isFinite(Number(day)) ? `day ${Number(day)}` : ''
      return [n, dateText].filter(Boolean).join(', ')
    }
    const past = Array.isArray(purpose?.history) ? purpose!.history! : []
    const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    const purposeHtml = purposeWords
      ? `<section class="storyBlock purposeBlock"><h3>What I am for</h3><p>${esc(purposeWords)}</p>` +
        `<p class="purposeSince">since ${esc(dayLabel(purpose?.day, purpose?.at))}</p>` +
        (past.length
          ? `<details class="purposePast"><summary>Past lines (${past.length})</summary><ol>` +
            past
              .map(
                (h) =>
                  `<li><p class="pastLine">${esc(String(h.words ?? '').trim())}</p>` +
                  `<p class="pastDays">${esc(dayLabel(h.day, h.at))} &rarr; ${esc(dayLabel(h.endedDay, h.endedAt))}</p>` +
                  `<p class="pastWhy">${esc(String(h.whyChanged ?? '').trim())}</p></li>`,
              )
              .join('') +
            `</ol></details>`
          : '') +
        `</section>`
      : ''
    if (purposeWords) rows.push(['What I am for', purposeWords])
    const wish = [...(s.wishes ?? [])].reverse().find((w) => w && !w.done && w.status !== 'built' && String(w.text ?? '').trim() && !diaryLineBad(w.text))
    if (wish) rows.push(['Wants to do', String(wish.text).trim().replace(/[\s.]+$/, '')])
    const openAsk = askRows(s).find((r) => r.status === 'open' && !diaryLineBad(r.text))
    if (openAsk) rows.push(['Keeps asking', openAsk.text])
    const lastJournal = [...(s.journal ?? [])].reverse().find((j) => j && String(j.text ?? '').trim() && !noise(j.text) && !diaryLineBad(j.text))
    if (lastJournal) rows.push(['Latest change', String(lastJournal.text).trim().replace(/[\s.]+$/, '')])
    const sig = rows.map(([label, text]) => `${label}|${text}`).join('\n') + `\n${purposeHtml}`
    if (host.dataset.sig === sig) return
    host.dataset.sig = sig
    host.innerHTML = rows.length
      ? rows
          .map(([label, text]) =>
            label === 'What I am for' && purposeHtml
              ? purposeHtml
              : `<section class="storyBlock"><h3>${esc(label)}</h3><p>${esc(text)}</p></section>`,
          )
          .join('')
      : purposeHtml || '<p class="none">nothing written yet</p>'
  }

  document.getElementById('requestList')?.addEventListener('submit', async (event) => {
    const form = (event.target as HTMLElement | null)?.closest('form.answerForm') as HTMLFormElement | null
    if (!form) return
    event.preventDefault()
    const requestId = form.dataset.requestId ?? ''
    const askId = form.dataset.askId ?? ''
    const key = requestId || `ask:${askId}`
    if (!key || key === 'ask:' || sentAnswers.has(key) || sendingAnswers.has(key)) return
    const input = form.querySelector('input') as HTMLInputElement | null
    const button = form.querySelector('button') as HTMLButtonElement | null
    const words = (input?.value ?? '').replace(/\s+/g, ' ').trim().slice(0, 240)
    if (!words) return
    if (state) {
      if (requestId && requestRows(state).find((r) => r.id === requestId)?.status !== 'waiting') return
      if (askId && askRows(state).find((r) => r.id === askId)?.status !== 'open') return
    }
    sendingAnswers.add(key)
    if (input) input.disabled = true
    if (button) button.disabled = true
    try {
      const ok = await sendSignal('answer', requestId, words)
      if (ok) {
        sentAnswers.set(key, words)
        const list = document.getElementById('requestList')
        if (list) delete list.dataset.sig
        if (state) requestsDom(state)
      } else {
        if (input) input.disabled = false
        if (button) button.disabled = false
      }
    } finally {
      sendingAnswers.delete(key)
    }
  })

  function boardDom(s: Live) {
    const host = document.getElementById('parkBoardSaved')
    const input = document.getElementById('parkBoardText') as HTMLInputElement | null
    const saved = s.parkboard?.text ?? ''
    if (host) putText(host, saved || 'nothing pinned by you yet')
    if (input && saved && !input.value) input.placeholder = saved.slice(0, 80)
  }

  let boardSending = false
  document.getElementById('parkBoardForm')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (boardSending) return
    const input = document.getElementById('parkBoardText') as HTMLInputElement | null
    const form = e.currentTarget instanceof HTMLFormElement ? e.currentTarget : null
    const button = form?.querySelector('button') ?? null
    const text = (input?.value ?? '').replace(/\s+/g, ' ').replace(/[<>]/g, '').trim().slice(0, 160)
    if (!text) return
    boardSending = true
    if (button) button.disabled = true
    try {
      const ok = await sendSignal('park_board', 'corbin', text)
      const host = document.getElementById('parkBoardSaved')
      if (ok) {
        if (input) input.value = ''
        if (host) host.textContent = text
        if (form) form.hidden = true
      } else if (host) {
        host.textContent = 'did not save just now. Try again.'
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
    const list = document.getElementById('chatList')
    if (list) {
      delete list.dataset.sig
      list.insertAdjacentHTML('afterbegin', `<li class="say person"><span class="who">you</span><span class="what">${words.replace(/</g, '&lt;')}</span><em>on its way to him</em></li>`)
      if (sheetBody) sheetBody.scrollTop = 0
    }
    await sendSignal(state && hasOpenAsk(state) ? 'answer' : 'ask', '', words.slice(0, 200))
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
    if (!s || sheetDragging || document.hidden) return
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
    worldHandle?.setHour(liveHour)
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
    set('line', stripLineOf(recordedPlace.label, said))
    const ageAt = s.activityAt || s.lastTick || ''
    const ageEl = document.getElementById('lineAge')
    if (ageEl && ageEl.dataset.at !== ageAt) ageEl.dataset.at = ageAt
    set('lineAge', ago(ageAt))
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
    nowDom(s)
    yardEventsDom(s)
    if (activePane === 'moreSheet') galleryOf(s)
    boardDom(s)
    notesDom(s)
    diaryDom(s)
    if (activePane === 'chatSheet') chatDom(s)
    if (activePane === 'requestSheet') requestsDom(s)
  }

  /** His file, applied once each time it really changes. One reader for the page. */
  const apply = (next: Live) => {
    state = next
    map2d?.setState(next)
    worldHandle?.apply(next)
    paintDom()
  }
  onLive(apply)
  setInterval(paintClock, 1_000)
  setInterval(paintAges, 1_000)

  // `?view=five` and `?view=street` open the 3D view directly, as those are for
  // looking at the 3D world. Every other load starts on the fast 2D map.
  try {
    const asked = new URLSearchParams(location.search).get('view')
    if (asked) void enter3D('view')
  } catch {
    // no location: the 2D map stays
  }

  /**
   * The 3D world, built only on demand. Everything here is local to this one
   * session, and dispose() removes every listener, the scene, the renderer,
   * the WebGL context and the canvas so a second enter starts clean.
   */
  function buildWorld3D(mods: WorldModules, wopt: WorldOptions): WorldHandle {
    const { THREE, makeRobot, makeRig, BRIDGE_DECK_Y, GROUND_FOV, makeWalker, onBridge, standAt, buildYard, BUILT_AT, applyBenchStage, makeBuild } = mods
    const canvas = wopt.canvas
  const dprCap = (): number => (window.innerWidth < 760 ? 2 : 1.5)
  // Piece 55: the old loop drew every animation frame with a fresh shadow pass
  // and antialiasing on a 2x canvas. On a slow GPU that pegged the main thread.
  // The shadow map now updates only when the state changes, antialiasing is off,
  // the frame rate is paced, and a slow device lowers its own pixel ratio.
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  let quality = 1
  r.setPixelRatio(Math.min(window.devicePixelRatio, dprCap()) * quality)
  r.outputColorSpace = THREE.SRGBColorSpace
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFSoftShadowMap
  r.shadowMap.autoUpdate = false
  r.shadowMap.needsUpdate = true
  r.setClearColor(0xbcd6e2, 1)
  const sc = new THREE.Scene()

  const rig = makeRig(canvas, { onEscape: () => wopt.onExit() })
  const cam = rig.camera
  if (wopt.mode === 'ground') rig.setMode('ground')
  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    const wantDpr = Math.max(0.6, Math.min(window.devicePixelRatio, dprCap()) * quality)
    if (Math.abs(r.getPixelRatio() - wantDpr) > 0.01) r.setPixelRatio(wantDpr)
    r.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
  }
  // The map stage resizes whenever the laptop panel opens or the window moves.
  const stageNode = document.querySelector('.stage')
  let resizeQueued = false
  let resizeRaf = 0
  const queueResize = () => {
    if (resizeQueued) return
    resizeQueued = true
    resizeRaf = requestAnimationFrame(() => {
      resizeQueued = false
      resizeRaf = 0
      resize()
    })
  }
  const stageRO = stageNode && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(queueResize) : null
  if (stageRO && stageNode) stageRO.observe(stageNode)
  window.addEventListener('resize', resize)
  resize()
  const builtGroup = new THREE.Group()
  const stood = new Map<string, T3.Group>()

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
      const plant = group.userData.plant as T3.Group | undefined
      if (!plant) continue
      const grown = Math.max(0, Math.min(1, w.pot?.growth ?? 0))
      plant.visible = Boolean(w.pot)
      plant.scale.setScalar(w.pot?.dead ? 0.22 : 0.18 + 0.82 * grown)
      const leaves = (plant.userData.leaves ?? []) as T3.Mesh[]
      for (const leaf of leaves) {
        const mat = leaf.material as T3.MeshStandardMaterial
        mat.color.setHex(w.pot?.dead ? 0x7d6a44 : 0x5d8c3f)
      }
    }
  }

  const bot = makeRobot()
  // Same size as Cog, Pip, Moss and Ruby, so he reads as one of the five.
  const ROBOT_SCALE = 2.8
  const TAG_Y = 3.45
  bot.group.scale.setScalar(ROBOT_SCALE)
  const start = spotOf('middle')
  bot.group.position.set(start.x, 0, start.z)

  /** A small name tag over a neighbour, in the yard's own warm look. */
  const makeTag = (text: string, color: string): T3.Sprite => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 72
    const g = c.getContext('2d')!
    g.clearRect(0, 0, 256, 72)
    g.fillStyle = 'rgba(18,26,30,0.74)'
    g.beginPath()
    g.moveTo(26, 8)
    g.lineTo(230, 8)
    g.quadraticCurveTo(248, 8, 248, 26)
    g.lineTo(248, 46)
    g.quadraticCurveTo(248, 64, 230, 64)
    g.lineTo(26, 64)
    g.quadraticCurveTo(8, 64, 8, 46)
    g.lineTo(8, 26)
    g.quadraticCurveTo(8, 8, 26, 8)
    g.fill()
    g.fillStyle = color
    g.font = '700 32px ui-sans-serif, system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, 128, 37)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }))
    sprite.scale.set(6.8, 1.95, 1)
    return sprite
  }

  // Cog, the neighbour: same make and crayon look, his own brass body.
  const cog = makeRobot({ body: 0xb07a45, dark: 0x6d4a2d })
  cog.group.scale.setScalar(ROBOT_SCALE)
  cog.group.position.set(start.x + 0.9, 0, start.z + 0.4)
  const cogTag = makeTag('Cog', '#ffd08a')
  const rivetTag = makeTag('Rivet', '#f2e6c8')
  const cogTarget = new THREE.Vector3(start.x + 0.9, 0, start.z + 0.4)
  let cogFace = 0
  let cogPlaced = false

  // The other three neighbours: blue Pip, green Moss and red Ruby.
  const EXTRA_DEFS = [
    { id: 'pip', name: 'Pip', colour: '#9ad4ff', body: 0x5b9bd5, dark: 0x2f5f8a },
    { id: 'moss', name: 'Moss', colour: '#b6e59a', body: 0x6fa35a, dark: 0x3f6234 },
    { id: 'ruby', name: 'Ruby', colour: '#ffb0a0', body: 0xd9664f, dark: 0x8a3a2e },
  ]
  const extras = EXTRA_DEFS.map((def, i) => {
    const robot = makeRobot({ body: def.body, dark: def.dark })
    robot.group.scale.setScalar(ROBOT_SCALE)
    const target = new THREE.Vector3(start.x - 0.9 + i * 0.9, 0, start.z + 0.5 + (i % 2) * 0.5)
    robot.group.position.copy(target)
    const tag = makeTag(def.name, def.colour)
    return { id: def.id, robot, tag, target, face: 0, placed: false }
  })

  // Piece 54: robot name tags stay small on screen in ground view and fade out
  // past a short distance. In the overview they keep their old size.
  const tagPairs: { key: RobotKey; tag: T3.Sprite; robot: T3.Group }[] = [
    { key: 'rivet', tag: rivetTag, robot: bot.group },
    { key: 'cog', tag: cogTag, robot: cog.group },
    ...extras.map((e) => ({ key: e.id as RobotKey, tag: e.tag, robot: e.robot.group })),
  ]
  let tagsClose = false
  const tagAt = new THREE.Vector3()
  const updateTags = (): void => {
    const ground = rig.mode === 'ground'
    if (ground !== tagsClose) {
      tagsClose = ground
      for (const { tag } of tagPairs) {
        const m = tag.material as T3.SpriteMaterial
        m.sizeAttenuation = !ground
        m.needsUpdate = true
        if (!ground) {
          tag.scale.set(6.8, 1.95, 1)
          m.opacity = 1
        }
      }
    }
    if (!ground) return
    const ch = canvas.clientHeight || 1
    const wPx = 96
    const hPx = wPx * (72 / 256)
    // a size-attenuation-off sprite is sized by the view height and the lens,
    // so this keeps the tag the same small 96 px wide on any screen
    const perPx = (2 * Math.tan((GROUND_FOV * Math.PI) / 360)) / ch / YARD_SCALE
    for (const { tag, robot } of tagPairs) {
      robot.getWorldPosition(tagAt)
      const away = cam.position.distanceTo(tagAt)
      const fade = Math.max(0, Math.min(1, (24 - away) / 10))
      const m = tag.material as T3.SpriteMaterial
      m.opacity = fade
      tag.scale.set(wPx * perPx, hPx * perPx, 1)
      tag.visible = robot.visible && fade > 0.02
    }
  }

  /** A small reading of each tag and robot on screen, for a live check. Not drawn. */
  const writeTagProbe = (): void => {
    const rect = canvas.getBoundingClientRect()
    const probe = tagPairs.map(({ key, tag, robot }) => {
      robot.getWorldPosition(tagAt)
      const away = cam.position.distanceTo(tagAt)
      tagAt.y += 0.55
      const p = tagAt.clone().project(cam)
      return {
        key,
        mode: rig.mode,
        visible: tag.visible,
        opacity: Math.round((tag.material as T3.SpriteMaterial).opacity * 1000) / 1000,
        grey: (tag.material as T3.SpriteMaterial).sizeAttenuation ? 0 : 1,
        dist: Math.round(away * 100) / 100,
        x: Math.round((p.x * 0.5 + 0.5) * rect.width),
        y: Math.round((-p.y * 0.5 + 0.5) * rect.height),
      }
    })
    ;(window as unknown as { __rivetTags?: unknown }).__rivetTags = probe
  }

  // Clicking any robot opens its page. A click is not a drag.
  const pickables: { key: RobotKey; group: T3.Group }[] = tagPairs.map((p) => ({ key: p.key, group: p.robot }))
  for (const p of pickables) {
    p.group.traverse((o) => {
      ;(o as T3.Object3D).userData.robotKey = p.key
    })
  }
  const raycaster = new THREE.Raycaster()
  const clickNdc = new THREE.Vector2()
  const robotAt = (clientX: number, clientY: number): RobotKey | null => {
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    clickNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
    clickNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(clickNdc, cam)
    const meshes: T3.Object3D[] = []
    for (const p of pickables) {
      if (!p.group.visible) continue
      p.group.traverse((o) => {
        if ((o as T3.Mesh).isMesh) meshes.push(o)
      })
    }
    for (const hit of raycaster.intersectObjects(meshes, false)) {
      const key = hit.object.userData.robotKey
      if (key) return key as RobotKey
    }
    // a small hand-friendly fallback near the robot on screen
    let best: RobotKey | null = null
    let bestD = 34
    for (const p of pickables) {
      if (!p.group.visible) continue
      p.group.getWorldPosition(tagAt)
      tagAt.y += 0.55
      const v = tagAt.clone().project(cam)
      if (v.z < -1 || v.z > 1) continue
      const sx = (v.x * 0.5 + 0.5) * rect.width
      const sy = (-v.y * 0.5 + 0.5) * rect.height
      const d = Math.hypot(sx - (clientX - rect.left), sy - (clientY - rect.top))
      if (d < bestD) {
        bestD = d
        best = p.key
      }
    }
    return best
  }
  const onCanvasClick = (e: MouseEvent) => {
    if (rig.mode === 'ground' && rig.info.locked) return
    const key = robotAt(e.clientX, e.clientY)
    if (!key) return
    e.preventDefault()
    e.stopImmediatePropagation()
    wopt.onRobotClick(key)
  }
  canvas.addEventListener('click', onCanvasClick, true)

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
  world.add(
    yard.group,
    bot.group,
    rivetTag,
    cog.group,
    cogTag,
    ...extras.flatMap((e) => [e.robot.group, e.tag]),
    label,
    builtGroup,
  )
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

  let state: Live | null = wopt.getState()

  /** The body pose that matches the activity his file really records. */
  const poseFromLife = (activity: string, lastAction: string, sitting: boolean): { anim: string; tool: string } => {
    if (sitting) return { anim: 'sit', tool: '' }
    const words = `${lastAction} ${activity}`.toLowerCase()
    if (/\bpaint/.test(words)) return { anim: 'paint', tool: 'a crayon' }
    if (/\b(sit|sitting|sat)\b/.test(words)) return { anim: 'sit', tool: '' }
    if (/\b(read|reading)\b/.test(words)) return { anim: 'read', tool: '' }
    if (/\b(walk|walking)\b/.test(words)) return { anim: 'walk', tool: '' }
    if (/\b(look|looking|examin)/.test(words)) return { anim: 'look', tool: '' }
    if (/\b(think|thinking|ponder|wonder)/.test(words)) return { anim: 'think', tool: '' }
    if (/\b(pick|mend|shift|plant|water|tend|carve|sculpt|build|sweep|reach|work)/.test(words)) return { anim: 'reach', tool: '' }
    return { anim: 'stand', tool: '' }
  }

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
    const fromPlan = lastAct && lastAct.at === placeKey ? { ...lastAct, do: state?.activity || lastAct.do } : undefined
    const pose = poseFromLife(String(state?.activity ?? ''), String(state?.lastAction ?? ''), Boolean(state?.sitting))
    const act = fromPlan?.anim ? fromPlan : { ...(fromPlan ?? {}), anim: pose.anim, tool: pose.tool, at: placeKey, do: state?.activity || '' }
    return { act, spot, started: 0, index: -2 }
  }

  // The page used to play the block's planned clock, so the strip could announce
  // an act that had not happened yet or a place he was not at. Now every frame
  // and every line reads the recorded state: his place, his activity, his spot.
  const actNow = (_now: number) => restNow()
  let placed = false
  const applyWorld = (next: Live) => {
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
    // Cog and the other neighbours stand at their own real places in the same yard and light
    const neigh = next.neighbour
    if (neigh && neigh.version === 1) {
      cog.group.visible = true
      const ns = spotOf(String(neigh.place ?? 'middle') as Parameters<typeof spotOf>[0])
      const np = standAt(ns)
      cogTarget.set(np.x + FRIEND_OFFSET.cog[0], 0, np.z + FRIEND_OFFSET.cog[1])
      cogFace = Number.isFinite(neigh.facing) ? neigh.facing : ns.face
      if (!cogPlaced) {
        cogPlaced = true
        cog.group.position.copy(cogTarget)
        cog.group.rotation.y = cogFace
      }
      cogTag.visible = true
      cogTag.position.set(cogTarget.x, TAG_Y, cogTarget.z + 0.15)
      cog.setPose(neigh.lastAction === 'meet' ? 'look' : neigh.lastAction === 'walk' ? 'walk' : neigh.lastAction === 'work' ? 'reach' : 'stand', '')
    } else {
      cog.group.visible = false
      cogTag.visible = false
    }
    const allNeighbours = Array.isArray(next.neighbours) ? next.neighbours : neigh ? [neigh] : []
    for (const extra of extras) {
      const rec = allNeighbours.find((r) => r && r.id === extra.id)
      if (!rec) {
        extra.robot.group.visible = false
        extra.tag.visible = false
        continue
      }
      extra.robot.group.visible = true
      extra.tag.visible = true
      const ns = spotOf(String(rec.place ?? 'middle') as Parameters<typeof spotOf>[0])
      const np = standAt(ns)
      const off = FRIEND_OFFSET[extra.id as keyof typeof FRIEND_OFFSET] ?? [0, 0]
      extra.target.set(np.x + off[0], 0, np.z + off[1])
      extra.face = Number.isFinite(rec.facing) ? rec.facing : ns.face
      if (!extra.placed) {
        extra.placed = true
        extra.robot.group.position.copy(extra.target)
        extra.robot.group.rotation.y = extra.face
      }
      extra.tag.position.set(extra.target.x, TAG_Y, extra.target.z + 0.15)
      extra.robot.setWorking(rec.lastAction === 'work')
      extra.robot.setPose(rec.lastAction === 'meet' ? 'look' : rec.lastAction === 'walk' ? 'walk' : rec.lastAction === 'work' ? 'reach' : 'stand', '')
    }
    yard.setPicture(newest(next, 'painting'))
    yard.setThought(newest(next, 'thought'))
    // piece 52b: the shelf of finished canvases in the new street art studio
    yard.setPictures(madeList(next).filter((m) => m.kind === 'painting').slice(0, 3).reverse())
    // his newest note shows on the paper in the journaling place; a robot line
    // left at the new nook shows there too
    const nookLast = (next as unknown as { journaling?: { text?: string }[] }).journaling?.slice(-1)[0]?.text
    yard.setNote(nookLast || (next.journal ?? []).slice(-1)[0]?.text || '')
    syncBuilt(next.wishes)
    r.shadowMap.needsUpdate = true
  }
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
  const props: Record<string, T3.Group> = {
    easel: yard.props.easel.group,
    desk: yard.props.desk.group,
    board: yard.props.board.group,
    seat: yard.props.seat.group,
  }

  // where each thing to work on really is, once, from the shape the yard built.
  // His body turns toward this, so the canvas, the paper and the board are in
  // front of him and not off to one side
  const propCentre: Record<string, T3.Vector3> = {}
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

  let loopRunning = false
  let loopRaf = 0
  let lastDrawAt = 0
  let slowFrames = 0
  let slowLevel = 0
  let lastFrameStart = 0
  const frameGapMs = (): number => {
    const base = rig.mode === 'ground' ? 34 : 50
    const steps = rig.mode === 'ground' ? Math.min(3, slowLevel) : Math.min(6, slowLevel)
    return base + steps * 100
  }
  const shouldRender = (): boolean => !document.hidden && !wopt.isPaused()
  function syncLoop(): void {
    if (shouldRender()) {
      if (loopRunning) return
      loopRunning = true
      clock.getDelta()
      loopRaf = requestAnimationFrame(loop)
    } else {
      loopRunning = false
      if (loopRaf) cancelAnimationFrame(loopRaf)
      const probe = (window as unknown as { __rivetCam?: Record<string, unknown> }).__rivetCam
      if (probe) probe.running = false
    }
  }
  const onVisibilityChange = () => syncLoop()
  document.addEventListener('visibilitychange', onVisibilityChange)

  const loop = (stamp?: number) => {
    if (!shouldRender()) {
      loopRunning = false
      return
    }
    const ts = typeof stamp === 'number' ? stamp : performance.now()
    if (lastDrawAt && ts - lastDrawAt < frameGapMs()) {
      loopRaf = requestAnimationFrame(loop)
      return
    }
    const gap = lastFrameStart ? ts - lastFrameStart : 16
    lastFrameStart = ts
    lastDrawAt = ts
    // a slow device lowers its own render resolution step by step, never above the cap
    if (gap > 95) {
      slowFrames += 1
      if (slowFrames >= 3) slowLevel = Math.min(6, slowLevel + 1)
    } else {
      slowFrames = Math.max(0, slowFrames - 1)
      if (gap < 75 && slowLevel > 0) slowLevel = Math.max(0, slowLevel - 1)
    }
    if (slowFrames >= 3 && quality > 0.4) {
      quality = Math.max(0.35, quality - 0.15)
      slowFrames = 0
      resize()
    }
    const costFrom = performance.now()
    realDt = Math.min(0.25, Math.max(0.001, clock.getDelta()))
    const now = Date.now()
    behind += realDt
    if (now - actReadAt > 250) {
      actReadAt = now
      actCached = actNow(now)
    }
    const current = actCached
    const spot: Spot = current.spot
    const p = bot.group.position
    rivetTag.position.set(p.x, TAG_Y, p.z + 0.15)
    const step = walker.next(p.x, p.z, spot)
    // sitting on a bench is a real place for his body: he rests on the bench
    // itself, not on the spot point beside it
    const seated = state?.sitting && state.sitting.place === spot.key ? benchFor(state.sitting.place) : null
    if (seated) target.set(seated.x, seated.y, seated.z)
    else target.set(step.x, floorAt(step.x, step.z) + (onBridge(step.x, step.z) ? BRIDGE_DECK_Y : 0), step.z)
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
      cog.update(t, STEP, cogTarget, cogFace, null)
      for (const extra of extras) extra.robot.update(t, STEP, extra.target, extra.face, null)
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
    updateTags()
    writeTagProbe()
    // a small reading of the camera, for a live check of the two views. Not drawn.
    ;(window as unknown as { __rivetCam?: Record<string, number | string | boolean> }).__rivetCam = {
      mode: rig.mode,
      ...rig.info,
      stageW: canvas.clientWidth,
      stageH: canvas.clientHeight,
      panelH: Math.round(panelEl?.classList.contains('open') ? panelEl.getBoundingClientRect().height : 0),
      running: loopRunning,
      quality: Math.round(quality * 100) / 100,
      slowLevel,
      gapMs: Math.round(frameGapMs()),
    }
    r.render(sc, cam)
    // the cost of the script of this frame, smoothed over a few frames
    costMs = costMs * 0.9 + (performance.now() - costFrom) * 0.1
    if (loopRunning && shouldRender()) loopRaf = requestAnimationFrame(loop)
    else loopRunning = false
  }

    const firstState = wopt.getState()
    if (firstState) applyWorld(firstState)

    // dispose the renderer, every scene geometry, material and texture, and the canvas
    const disposeScene = (scene: T3.Scene): void => {
      scene.traverse((obj) => {
        const anyObj = obj as unknown as { geometry?: { dispose?: () => void }; material?: unknown }
        if (anyObj.geometry && typeof anyObj.geometry.dispose === 'function') anyObj.geometry.dispose()
        const mats = Array.isArray(anyObj.material) ? anyObj.material : [anyObj.material]
        for (const mat of mats) {
          if (!mat || typeof mat !== 'object') continue
          const m = mat as Record<string, unknown> & { dispose?: () => void }
          for (const key of Object.keys(m)) {
            const value = m[key] as { isTexture?: boolean; dispose?: () => void } | undefined
            if (value && value.isTexture && typeof value.dispose === 'function') value.dispose()
          }
          if (typeof m.dispose === 'function') m.dispose()
        }
      })
    }

    syncLoop()
    return {
      apply: (next: Live) => applyWorld(next),
      setHour: (hour: number) => yard.setHour(hour),
      sync: () => syncLoop(),
      dispose: () => {
        loopRunning = false
        if (loopRaf) cancelAnimationFrame(loopRaf)
        loopRaf = 0
        if (resizeRaf) cancelAnimationFrame(resizeRaf)
        resizeRaf = 0
        document.removeEventListener('visibilitychange', onVisibilityChange)
        window.removeEventListener('resize', resize)
        stageRO?.disconnect()
        canvas.removeEventListener('click', onCanvasClick, true)
        rig.dispose()
        disposeScene(sc)
        try {
          r.dispose()
          r.forceContextLoss()
        } catch {
          // the context was already gone
        }
        canvas.remove()
        ;(window as unknown as { __rivetCam?: Record<string, unknown> }).__rivetCam = { mode: rig.mode, running: false, active: false }
      },
    }
  }
}

void startEnclosure()

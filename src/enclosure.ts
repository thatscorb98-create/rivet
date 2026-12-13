import * as THREE from 'three'
import { drawPicture } from './feed'
import { makeHouse } from './house'
import { makeRobot } from './robot'
import type { CreatureState, Feeling } from '../shared/types'
import { SPOTS, spotOf, YARD, type Made, type Spot } from '../shared/zoo'

const STATE_URL = 'https://raw.githubusercontent.com/thatscorb98-create/rivet/main/state/creature.json'

const std = (c: number, r = 0.9, m = 0.05) =>
  new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
const box = (w: number, h: number, d: number, mat: THREE.Material) =>
  new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
const wood = () => std(0x7a5f45, 0.95)
const wood2 = () => std(0x8a6a4a, 0.92)
const paper = () => std(0xe7e0d2, 1)

type Live = CreatureState & { made?: Made[] }

const madeList = (s: Live | null): Made[] => (s?.made ?? []).slice(-40)

const newest = (s: Live | null, kind: Made['kind']): Made | undefined =>
  [...madeList(s)].reverse().find((m) => m.kind === kind)

function paintCanvas(drawing?: Made['drawing']): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 320
  c.height = 240
  const g = c.getContext('2d')!
  if (drawing) drawPicture(g, drawing)
  else {
    g.fillStyle = '#cfc7b6'
    g.fillRect(0, 0, 320, 240)
    g.strokeStyle = '#8a6a4a'
    g.lineWidth = 8
    g.strokeRect(4, 4, 312, 232)
  }
  return c
}

type Prop = { group: THREE.Group; setPicture?: (m?: Made) => void; setThought?: (m?: Made) => void }

function makeEasel(): Prop {
  const g = new THREE.Group()
  const w = wood()
  for (const s of [-1, 1]) {
    const leg = box(0.06, 1.5, 0.06, w)
    leg.position.set(s * 0.34, 0.75, 0)
    leg.rotation.z = s * 0.13
    g.add(leg)
  }
  const back = box(0.06, 1.4, 0.06, w)
  back.position.set(0, 0.7, -0.38)
  back.rotation.x = 0.26
  g.add(back)
  const shelf = box(1.02, 0.03, 0.08, w)
  shelf.position.set(0, 0.62, 0.16)
  g.add(shelf)
  const canvas = paintCanvas()
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.72),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }),
  )
  sheet.position.set(0, 0.98, 0.14)
  sheet.rotation.x = -0.1
  g.add(sheet)
  let id = ''
  const setPicture = (m?: Made) => {
    if (!m?.drawing || m.id === id) return
    id = m.id
    drawPicture(canvas.getContext('2d')!, m.drawing)
    tex.needsUpdate = true
  }
  return { group: g, setPicture }
}

function makeDesk(): Prop {
  const g = new THREE.Group()
  const w = wood2()
  const top = box(1.5, 0.07, 0.72, w)
  top.position.y = 0.72
  g.add(top)
  for (const x of [-0.62, 0.62])
    for (const z of [-0.26, 0.26]) {
      const leg = box(0.08, 0.72, 0.08, w)
      leg.position.set(x, 0.36, z)
      g.add(leg)
    }
  const sheet = box(0.44, 0.01, 0.32, paper())
  sheet.position.set(-0.2, 0.78, 0.06)
  sheet.rotation.y = 0.12
  g.add(sheet)
  const stem = box(0.04, 0.42, 0.04, std(0x5b6167, 0.5, 0.6))
  stem.position.set(0.5, 0.96, -0.16)
  g.add(stem)
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.14, 12, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x2a1d13,
      emissive: 0xe8a765,
      emissiveIntensity: 1.2,
      side: THREE.DoubleSide,
    }),
  )
  shade.position.set(0.5, 1.19, -0.16)
  g.add(shade)
  return { group: g }
}

const wrap = (g: CanvasRenderingContext2D, words: string, maxW: number, rows: number): string[] => {
  const out: string[] = []
  let line = ''
  for (const word of words.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (g.measureText(next).width > maxW && line) {
      out.push(line)
      line = word
    } else line = next
    if (out.length >= rows - 1) break
  }
  if (line) out.push(line)
  return out.slice(0, rows)
}

function makeBoard(): Prop {
  const g = new THREE.Group()
  const w = wood()
  for (const x of [-0.72, 0.72]) {
    const post = box(0.1, 1.7, 0.1, w)
    post.position.set(x, 0.85, 0)
    g.add(post)
  }
  const face = box(1.62, 1.1, 0.06, wood2())
  face.position.set(0, 1.1, 0.02)
  g.add(face)
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 176
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const card = new THREE.Mesh(
    new THREE.PlaneGeometry(1.24, 0.86),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
  )
  card.position.set(0, 1.14, 0.07)
  g.add(card)
  let id = ''
  const setThought = (m?: Made) => {
    if (!m || m.id === id) return
    id = m.id
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#e7e0d2'
    ctx.fillRect(0, 0, 256, 176)
    ctx.fillStyle = '#2b2f31'
    ctx.font = '600 17px ui-sans-serif, system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const rows = wrap(ctx, m.text || m.title, 216, 6)
    rows.forEach((row, i) => ctx.fillText(row, 128, 88 + (i - (rows.length - 1) / 2) * 24))
    tex.needsUpdate = true
  }
  return { group: g, setThought }
}

function makeSeat(): Prop {
  const g = new THREE.Group()
  const w = wood()
  const seat = box(1.5, 0.09, 0.5, w)
  seat.position.y = 0.46
  const back = box(1.5, 0.42, 0.07, w)
  back.position.set(0, 0.7, -0.22)
  const leg = box(1.34, 0.46, 0.44, w)
  leg.position.y = 0.23
  g.add(seat, back, leg)
  return { group: g }
}

async function loadState(): Promise<Live | null> {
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

const feels: Feeling[] = ['fullness', 'energy', 'wonder', 'joy', 'calm']

const ago = (iso?: string | null): string => {
  if (!iso) return 'no line yet'
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000))
  if (s < 60) return `${s} s ago`
  const min = Math.round(s / 60)
  return min < 60 ? `${min} min ago` : `${Math.round(min / 60)} h ago`
}

export async function startEnclosure(): Promise<void> {
  const canvas = document.getElementById('view') as HTMLCanvasElement | null
  if (!canvas) return
  const r = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2.5 })
  r.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  r.outputColorSpace = THREE.SRGBColorSpace
  r.setClearColor(0x0e1a20, 1)

  const sc = new THREE.Scene()
  sc.fog = new THREE.FogExp2(0x17242c, 0.024)
  sc.add(new THREE.HemisphereLight(0xa9c0c8, 0x2a3029, 0.9))
  const sun = new THREE.DirectionalLight(0xffd9ac, 1.55)
  sun.position.set(7, 12, 6)
  sc.add(sun)
  const fill = new THREE.DirectionalLight(0x8fa6b8, 0.5)
  fill.position.set(-6, 5, -8)
  sc.add(fill)

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(YARD.w, YARD.d), std(0x2f3a33, 1))
  ground.rotation.x = -Math.PI / 2
  sc.add(ground)
  const rim = box(YARD.w + 0.9, 0.55, YARD.d + 0.9, std(0x3b4640, 1))
  rim.position.y = -0.32
  sc.add(rim)
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), std(0x14242b, 0.55, 0.2))
  sea.rotation.x = -Math.PI / 2
  sea.position.y = -0.42
  sc.add(sea)

  const backZ = -YARD.d / 2 + 3.2
  const house = makeHouse()
  house.group.position.set(0, 0, backZ)
  sc.add(house.group)
  house.apply({
    benchscrew: true,
    wireends: true,
    porchjoint: true,
    doorhinge: true,
    windowpane: true,
    downpipe: true,
  })
  const roof = new THREE.Group()
  for (const s of [-1, 1]) {
    const slope = box(3.1, 0.09, 2.6, std(0x49504f, 0.8, 0.3))
    slope.position.set(s * 0.75, 2.3, 0)
    slope.rotation.z = s * 0.42
    roof.add(slope)
  }
  const ridge = box(0.18, 0.13, 2.6, std(0x33383b, 0.6, 0.5))
  ridge.position.y = 2.54
  roof.add(ridge)
  roof.position.set(0, 0, backZ)
  sc.add(roof)

  const props: Record<string, Prop> = {
    easel: makeEasel(),
    desk: makeDesk(),
    board: makeBoard(),
    seat: makeSeat(),
  }
  const propAt: Record<string, THREE.Group> = {}
  for (const spot of SPOTS) {
    const prop = props[spot.key]
    if (!prop) continue
    prop.group.position.set(spot.x, 0, spot.z)
    prop.group.rotation.y = spot.face + Math.PI
    sc.add(prop.group)
    propAt[spot.key] = prop.group
  }

  const bot = makeRobot()
  sc.add(bot.group)
  const middle = spotOf('middle')
  bot.group.position.set(middle.x, 0, middle.z)

  const lc = document.createElement('canvas')
  lc.width = 512
  lc.height = 96
  const ltex = new THREE.CanvasTexture(lc)
  ltex.colorSpace = THREE.SRGBColorSpace
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: ltex, transparent: true, depthWrite: false }))
  label.scale.set(2.6, 0.5, 1)
  label.visible = false
  sc.add(label)
  let labelText = ''
  const drawLabel = (text: string) => {
    if (text === labelText) return
    labelText = text
    const g = lc.getContext('2d')!
    g.clearRect(0, 0, 512, 96)
    g.fillStyle = 'rgba(10,14,17,0.76)'
    g.fillRect(6, 10, 500, 76)
    g.fillStyle = '#e7e0d2'
    g.font = '600 28px ui-sans-serif, system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text.slice(0, 32), 256, 48)
    ltex.needsUpdate = true
  }

  const cam = new THREE.PerspectiveCamera(52, 1, 0.1, 260)
  const ISLAND = { pos: new THREE.Vector3(0, 9.5, 13.5), at: new THREE.Vector3(0, 0.4, 0) }
  let yaw = 0.3
  let pitch = 0.6
  let dist = 9.5
  let locked = true
  let drag = false
  let lx = 0
  let ly = 0
  cam.position.copy(ISLAND.pos)
  cam.lookAt(ISLAND.at)
  canvas.addEventListener('pointerdown', (e) => {
    drag = true
    lx = e.clientX
    ly = e.clientY
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return
    yaw -= (e.clientX - lx) * 0.008
    pitch = Math.min(1.26, Math.max(0.18, pitch - (e.clientY - ly) * 0.005))
    lx = e.clientX
    ly = e.clientY
  })
  const stop = () => {
    drag = false
  }
  canvas.addEventListener('pointerup', stop)
  canvas.addEventListener('pointercancel', stop)

  const lockBtn = document.getElementById('lockBtn')
  const islandBtn = document.getElementById('islandBtn')
  const setMode = (on: boolean) => {
    locked = on
    lockBtn?.classList.toggle('on', on)
    islandBtn?.classList.toggle('on', !on)
  }
  lockBtn?.addEventListener('click', () => setMode(true))
  islandBtn?.addEventListener('click', () => setMode(false))
  setMode(true)

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    r.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)

  let state: Live | null = null

  const actNow = (now: number) => {
    const plan = state?.plan
    const acts = plan?.acts ?? []
    if (!plan || !acts.length)
      return { act: undefined as { at: string; do: string } | undefined, spot: middle, started: 0, index: -1 }
    const t0 = Date.parse(plan.startedAt) || now
    let at = t0
    for (let i = 0; i < acts.length; i++) {
      const end = at + Math.max(15, acts[i].secs) * 1000
      if (now < end || i === acts.length - 1)
        return { act: acts[i], spot: spotOf(acts[i].at), started: at, index: i }
      at = end
    }
    return { act: undefined, spot: middle, started: t0, index: -1 }
  }

  function paintDom() {
    const s = state
    if (!s) return
    const hour = s.hour ?? 12
    const hh = Math.floor(hour)
    const set = (id: string, text: string) => {
      const node = document.getElementById(id)
      if (node && node.textContent !== text) node.textContent = text
    }
    set(
      'when',
      `day ${s.day} · ${String(hh).padStart(2, '0')}:${String(Math.round((hour - hh) * 60)).padStart(2, '0')}`,
    )
    const now = actNow(Date.now())
    set('where', spotOf(String(s.place)).label)
    set('thoughtText', s.thought || 'nothing said yet')
    set('thoughtAge', ago(s.thoughtAt))
    set('line', `Rivet is at ${now.spot.label}, ${now.act?.do || s.activity || 'looking around'}`)
    set('blockGoal', s.plan?.goal || 'between things')
    const end = s.plan ? Date.parse(s.plan.endsAt) : 0
    const secs = end ? Math.max(0, Math.round((end - Date.now()) / 1000)) : 0
    set(
      'blockLeft',
      end && secs > 0
        ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} left`
        : 'time is up',
    )
    for (const key of feels) {
      const host = document.querySelector(`[data-feel="${key}"]`)
      if (!host) continue
      const raw =
        s.feelings?.[key] ?? (key === 'energy' ? s.energy : key === 'calm' ? s.mood : 0.5)
      const bar = host.querySelector('.bar') as HTMLElement | null
      const num = host.querySelector('.num') as HTMLElement | null
      if (bar) bar.style.width = `${Math.round(Math.max(0, Math.min(1, raw)) * 100)}%`
      if (num) num.textContent = String(Math.round(Math.max(0, Math.min(1, raw)) * 100))
    }
    const acts = document.getElementById('blockActs')
    if (acts) {
      const list = s.plan?.acts ?? []
      const html = list
        .map(
          (a, i) =>
            `<li${i === now.index ? ' class="on"' : ''}><span>${spotOf(a.at).label.replace(/^the /, '')}</span>${a.do.replace(/</g, '&lt;')}</li>`,
        )
        .join('')
      if (acts.dataset.sig !== html) {
        acts.dataset.sig = html
        acts.innerHTML = html || '<li><span>yard</span>nothing planned yet</li>'
      }
    }
    const gallery = document.getElementById('made')
    if (gallery) {
      const items = [...madeList(s)].reverse().slice(0, 12)
      const sig = items.map((i) => i.id).join(',')
      if (gallery.dataset.sig !== sig) {
        gallery.dataset.sig = sig
        gallery.innerHTML = items.length
          ? items
              .map((item) => {
                const esc = (v = '') => String(v).replace(/</g, '&lt;')
                const when = `<span class="madeWhen">${ago(item.at)}</span>`
                if (item.kind === 'page' && item.href)
                  return `<li class="made page"><a href="./${item.href}">${esc(item.title || 'a page he made')}</a>${when}</li>`
                if (item.kind === 'painting' && item.drawing)
                  return `<li class="made painting"><canvas class="thumb" width="96" height="72" data-paint="${item.id}"></canvas><span class="madeTitle">${esc(item.title || 'a painting')}</span>${when}</li>`
                return `<li class="made thought"><span class="madeTitle">${esc(item.text || item.title || 'a thought')}</span>${when}</li>`
              })
              .join('')
          : '<li class="none">nothing made yet</li>'
        for (const item of items) {
          if (item.kind !== 'painting' || !item.drawing) continue
          const c = gallery.querySelector(`[data-paint="${item.id}"]`) as HTMLCanvasElement | null
          if (c) drawPicture(c.getContext('2d')!, item.drawing)
        }
      }
    }
  }

  const read = async () => {
    const next = await loadState()
    if (!next) return
    state = next
    bot.setState(next)
    props.easel.setPicture?.(newest(next, 'painting'))
    props.board.setThought?.(newest(next, 'thought'))
    paintDom()
  }
  await read()
  setInterval(read, 20_000)
  setInterval(paintDom, 1_000)

  const clock = new THREE.Clock()
  let lastIndex = -2
  let popAt = 0
  let popKey = ''
  let stuckKey = ''
  let stuckSince = 0
  const target = new THREE.Vector3()

  const loop = () => {
    const dt = Math.min(0.05, clock.getDelta())
    const t = clock.elapsedTime
    const now = Date.now()
    const current = actNow(now)
    const spot: Spot = current.spot
    target.set(spot.x, 0, spot.z)
    const p = bot.group.position
    const viewer = Math.atan2(cam.position.x - p.x, cam.position.z - p.z)
    if (stuckKey !== spot.key || now - stuckSince > 40_000) {
      stuckKey = spot.key
      stuckSince = now
    } else if (Math.hypot(p.x - spot.x, p.z - spot.z) < 0.2 && now - stuckSince > 25_000) {
      target.set(spot.x + (spot.key === 'middle' ? 1.8 : -1.6), 0, spot.z + 1.2)
    }
    bot.update(t, dt, target, spot.face, viewer)
    if (current.index !== lastIndex) {
      lastIndex = current.index
      popKey = spot.key
      popAt = t
    }
    const prop = propAt[popKey]
    if (prop) {
      const k = Math.max(0, 1 - (t - popAt) / 0.45)
      prop.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.14)
    }
    const show = Boolean(current.act && current.index >= 0 && now - current.started < 8_000)
    label.visible = show
    if (show && current.act) {
      drawLabel(current.act.do)
      label.position.set(p.x, 1.6, p.z)
    }
    bot.setWorking(Boolean(current.act))
    if (locked) {
      const want = new THREE.Vector3(
        p.x + Math.sin(yaw) * dist * Math.cos(pitch),
        1.1 + Math.sin(pitch) * dist,
        p.z + Math.cos(yaw) * dist * Math.cos(pitch),
      )
      cam.position.lerp(want, 1 - Math.exp(-3.2 * dt))
      cam.lookAt(p.x, 0.75, p.z)
    } else if (!drag) {
      cam.position.lerp(ISLAND.pos, 1 - Math.exp(-2.4 * dt))
      cam.lookAt(ISLAND.at)
    }
    r.render(sc, cam)
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}

void startEnclosure()

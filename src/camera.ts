import * as THREE from 'three'
import { toWorld, toYard, YARD, YARD_SCALE } from '../shared/zoo'
import { MAP_BOUNDS } from '../shared/street-plan'
import { floorAt } from '../shared/rooms'
import { personFreeAt } from './paths'

/**
 * Piece 53: the camera, two views.
 *
 *   overview (the default)  the whole map, old yard and new street, fitted
 *                           inside the world area above the bottom cards
 *   ground                  a free camera at a walking person's eye height on
 *                           the real map: arrow keys (and WASD) walk, the
 *                           mouse aims (pointer lock on click, drag fallback)
 *
 * The ground camera never moves Rivet or any robot. It walks the same yard
 * coordinates as the rest of the world and stops at real walls, props, the
 * pond and the map edge.
 */

export type CamMode = 'overview' | 'ground'

/** The named views a screenshot can ask for: `?view=street` or setView. */
export type ViewName =
  | 'above'
  | 'yard'
  | 'five'
  | 'street'
  | 'studio'
  | 'journal'
  | 'netcafe'
  | 'house'
  | 'garden'
  | 'lake'
  | 'sandbox'
  | 'greenhouse'
  | 'workbench'
  | 'footbridge'
  | 'parkboard'
  | 'jetty'
  | 'firepit'
  | 'bench'
  | 'porch'
  | 'parkbench'
  | 'board'
  | 'stones'
  | 'reeds'
  | 'tree'
  | 'pondtree'
  | 'path'

export type GroundInfo = {
  x: number
  z: number
  yardX: number
  yardZ: number
  y: number
  yaw: number
  pitch: number
  locked: boolean
}

export type Rig = {
  camera: THREE.PerspectiveCamera
  readonly mode: CamMode
  readonly info: GroundInfo
  setMode: (mode: CamMode) => void
  /** where Rivet is, kept so the overview and an old named view can use it */
  follow: (x: number, z: number) => void
  /** put the walking eye near one yard point and look at it */
  standNear: (yardX: number, yardZ: number) => void
  /** put the eye straight on one named thing, in the ground's own coordinates */
  setView: (name: ViewName) => void
  update: (dt: number) => void
  /** Remove every listener, release pointer lock and leave the camera idle. */
  dispose: () => void
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

const FOV = 52
/** Piece 54: on the ground the view is a little closer, at the same eye height. */
export const GROUND_FOV = 44
/** near straight down, a little tilted so the drawn things still show their sides */
const OVERVIEW_PITCH = 1.3
const OVERVIEW_YAW = 0

/** The whole map on the ground: the old yard, the small street and its lots. */
const MAP = (() => {
  const a = toWorld(MAP_BOUNDS.x0, MAP_BOUNDS.z0)
  const b = toWorld(MAP_BOUNDS.x1, MAP_BOUNDS.z1)
  return {
    cx: (a.x + b.x) / 2,
    cz: (a.z + b.z) / 2,
    halfW: (b.x - a.x) / 2,
    halfD: (b.z - a.z) / 2,
  }
})()

/** The distance that fits the whole map inside the current aspect, with a margin. */
function fitDistance(aspect: number): number {
  const tan = Math.tan((FOV * Math.PI) / 360)
  const margin = 1.6
  const byDepth = (MAP.halfD + margin) * Math.sin(OVERVIEW_PITCH) / tan
  const byWidth = (MAP.halfW + margin) / (tan * Math.max(0.2, aspect))
  return Math.max(byDepth, byWidth)
}

const OVERVIEW = {
  minDist: 7.5,
  maxDist: 200,
  minPitch: 0.16,
  maxPitch: 1.32,
}

const EYE_HEIGHT = 1.6
const WALK_SPEED = 3.4
const LOOK_SPEED = 0.0024
const PITCH_MIN = -1.15
const PITCH_MAX = 1.15

/** The walker's first feet: open ground in the old yard, looking at the house. */
const GROUND_START = { x: 2.0, z: 6.0, yaw: 0.55, pitch: -0.02 }

export function makeRig(canvas: HTMLCanvasElement, opts?: { onMode?: (mode: CamMode) => void; onEscape?: () => void }): Rig {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400)
  let mode: CamMode = 'overview'

  // ---- overview state -----------------------------------------------------
  let yawT = OVERVIEW_YAW
  let pitchT = OVERVIEW_PITCH
  let distT = fitDistance(1)
  const focusT = new THREE.Vector3(MAP.cx, 0, MAP.cz)
  const him = new THREE.Vector3(MAP.cx, 0, MAP.cz)
  let yaw = yawT
  let pitch = pitchT
  let dist = distT
  let fitOverview = true
  const focus = focusT.clone()
  const eye = new THREE.Vector3(0, 15, 21)
  const at = new THREE.Vector3(0, 0.6, 0.6)
  const wantEye = new THREE.Vector3()
  const wantAt = new THREE.Vector3()

  camera.position.copy(eye)
  camera.lookAt(at)

  // ---- ground state -------------------------------------------------------
  let gx = toWorld(GROUND_START.x, GROUND_START.z).x
  let gz = toWorld(GROUND_START.x, GROUND_START.z).z
  // if the first point is ever not free, step out to the nearest free one
  if (!personFreeAt(GROUND_START.x, GROUND_START.z)) {
    outer: for (let r = 0.5; r <= 8; r += 0.5) {
      for (let a = 0; a < 12; a++) {
        const ax = GROUND_START.x + Math.cos((a / 12) * Math.PI * 2) * r
        const az = GROUND_START.z + Math.sin((a / 12) * Math.PI * 2) * r
        if (personFreeAt(ax, az)) {
          gx = toWorld(ax, az).x
          gz = toWorld(ax, az).z
          break outer
        }
      }
    }
  }
  let gyaw = GROUND_START.yaw
  let gpitch = GROUND_START.pitch
  let locked = false
  const keys = new Set<string>()

  // ---- named views (overview camera at a chosen place) --------------------
  const VIEWS: Record<ViewName, { at: [number, number]; yaw: number; pitch: number; dist: number }> = (() => {
    const v = (x: number, z: number) => {
      const w = toWorld(x, z)
      return [w.x, w.z] as [number, number]
    }
    return {
      above: { at: v(0, 0), yaw: 0, pitch: 1.32, dist: 95 },
      five: { at: v(0, 9), yaw: 0, pitch: 1.32, dist: 87 },
      yard: { at: v(0, 0), yaw: 0, pitch: 1.05, dist: 65 },
      street: { at: v(11.9, 28), yaw: 0, pitch: 1.3, dist: 112 },
      studio: { at: v(5.8, -14.5), yaw: -1.7, pitch: 0.46, dist: 14 },
      journal: { at: v(-6.25, -6.4), yaw: 1.57, pitch: 0.46, dist: 14 },
      netcafe: { at: v(5.8, -6.4), yaw: -1.57, pitch: 0.46, dist: 14.5 },
      house: { at: v(-8.5, -14.5), yaw: 1.57, pitch: 0.42, dist: 14 },
      garden: { at: v(-12.1, 14.0), yaw: 0.3, pitch: 0.5, dist: 13 },
      lake: { at: v(8.5, 14.2), yaw: 0.3, pitch: 0.5, dist: 16 },
      sandbox: { at: v(-7.15, 9.1), yaw: 0.4, pitch: 0.5, dist: 11 },
      greenhouse: { at: v(-13.05, -6.4), yaw: 0.5, pitch: 0.6, dist: 14 },
      workbench: { at: v(4.5, 3.95), yaw: 0.85, pitch: 0.48, dist: 10 },
      footbridge: { at: v(8.5, 13.6), yaw: 0.15, pitch: 0.46, dist: 11.5 },
      parkboard: { at: v(-11.2, 4.9), yaw: -0.55, pitch: 0.48, dist: 11.5 },
      jetty: { at: v(8.5, 15.6), yaw: 0.2, pitch: 0.46, dist: 10.5 },
      firepit: { at: v(13.55, 4.0), yaw: -0.4, pitch: 0.48, dist: 10 },
      bench: { at: v(4.5, 14.5), yaw: 1.2, pitch: 0.38, dist: 9 },
      porch: { at: v(-8.0, -13.65), yaw: 1.45, pitch: 0.46, dist: 14.5 },
      parkbench: { at: v(-8.2, 4.9), yaw: 1.2, pitch: 0.5, dist: 10 },
      board: { at: v(9.6, 3.4), yaw: 0.25, pitch: 0.46, dist: 9 },
      stones: { at: v(-4.0, 7.0), yaw: 0.2, pitch: 0.44, dist: 9 },
      reeds: { at: v(7.4, 12.3), yaw: 0.25, pitch: 0.46, dist: 9 },
      tree: { at: v(-13.8, 3.4), yaw: -0.45, pitch: 0.44, dist: 11 },
      pondtree: { at: v(13.2, 12.4), yaw: 0.5, pitch: 0.45, dist: 10 },
      path: { at: v(-6.0, 1.2), yaw: 0.3, pitch: 0.44, dist: 9 },
    }
  })()
  const releaseKeys = (): void => keys.clear()

  const exitPointerLock = (): void => {
    if (locked && document.pointerLockElement === canvas) {
      try {
        document.exitPointerLock()
      } catch {
        // nothing to unlock
      }
    }
    locked = false
  }

  /** put the overview eye on the whole map, fitted to the current frame */
  const frameOverview = (): void => {
    fitOverview = true
    yawT = OVERVIEW_YAW
    pitchT = OVERVIEW_PITCH
    distT = fitDistance(camera.aspect)
    focusT.set(MAP.cx, 0, MAP.cz)
  }

  /** snap the overview eye to its current target at once (no glide across the map) */
  const snapOverview = (): void => {
    focus.copy(focusT)
    yaw = yawT
    pitch = pitchT
    dist = distT
    wantAt.set(focus.x, 0.55, focus.z)
    wantEye.set(
      focus.x + Math.sin(yaw) * dist * Math.cos(pitch),
      0.55 + Math.sin(pitch) * dist,
      focus.z + Math.cos(yaw) * dist * Math.cos(pitch),
    )
    eye.copy(wantEye)
    at.copy(wantAt)
  }

  const setMode = (next: CamMode): void => {
    if (next === mode) return
    if (mode === 'ground') {
      releaseKeys()
      exitPointerLock()
    }
    mode = next
    if (mode === 'overview') {
      frameOverview()
      snapOverview()
    }
    opts?.onMode?.(mode)
  }

  const follow = (x: number, z: number): void => {
    him.set(x, 0, z)
  }

  /** Walk starts a few steps from Rivet, so the first 3D look shows him and the yard. */
  const standNear = (yardX: number, yardZ: number): void => {
    const indoors = floorAt(yardX, yardZ) > 0
    const rings = [7.2, 6.2, 5.2, 4.4, 3.6]
    let sx = GROUND_START.x
    let sz = GROUND_START.z
    let found = false
    for (const outdoorOnly of indoors ? [true, false] : [false]) {
      for (const r of rings) {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2
          const x = yardX + Math.cos(a) * r
          const z = yardZ + Math.sin(a) * r
          if (!personFreeAt(x, z)) continue
          if (outdoorOnly && floorAt(x, z) > 0) continue
          sx = x
          sz = z
          found = true
          break
        }
        if (found) break
      }
      if (found) break
    }
    const eyeAt = toWorld(sx, sz)
    const lookAt = toWorld(yardX, yardZ)
    gx = eyeAt.x
    gz = eyeAt.z
    gyaw = Math.atan2(-(lookAt.x - gx), -(lookAt.z - gz))
    gpitch = -0.16
  }

  const setView = (name: ViewName): void => {
    const view = VIEWS[name]
    if (!view) return
    if (mode === 'ground') {
      releaseKeys()
      exitPointerLock()
      mode = 'overview'
      opts?.onMode?.(mode)
    }
    fitOverview = false
    focusT.set(view.at[0], 0, view.at[1])
    yawT = view.yaw
    pitchT = view.pitch
    distT = view.dist
    snapOverview()
  }

  // ---- overview fingers (orbit, pinch, pan), ground mouse look ------------

  type Held = { x: number; y: number }
  const held = new Map<number, Held>()
  let spreadStart = 0
  let distStart = 0
  let midX = 0
  let midY = 0

  const spread = (): number => {
    const [a, b] = [...held.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }
  const middle = (): { x: number; y: number } => {
    const [a, b] = [...held.values()]
    return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : { x: 0, y: 0 }
  }

  /** move the place the eye looks at, in the plane of the ground */
  const panBy = (dx: number, dy: number): void => {
    const scale = 0.0017 * Math.max(8, distT)
    const rightX = Math.cos(yawT)
    const rightZ = -Math.sin(yawT)
    const aheadX = -Math.sin(yawT)
    const aheadZ = -Math.cos(yawT)
    const left = toWorld(MAP_BOUNDS.x0 + 2, 0).x
    const right = toWorld(MAP_BOUNDS.x1 - 2, 0).x
    const back = toWorld(0, -YARD.d / 2 + 2).z
    const front = toWorld(0, YARD.d / 2 - 2).z
    focusT.x = clamp(focusT.x - rightX * dx * scale + aheadX * dy * scale, left, right)
    focusT.z = clamp(focusT.z - rightZ * dx * scale + aheadZ * dy * scale, back, front)
  }

  const lookBy = (dx: number, dy: number): void => {
    gyaw -= dx * LOOK_SPEED
    gpitch = clamp(gpitch - dy * LOOK_SPEED, PITCH_MIN, PITCH_MAX)
  }

  let dragging = false
  let dragX = 0
  let dragY = 0
  const cleanups: (() => void)[] = []
  const listen = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, options?: AddEventListenerOptions): void => {
    window.addEventListener(type, fn as EventListener, options)
    cleanups.push(() => window.removeEventListener(type, fn as EventListener, options))
  }
  const listenCanvas = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions): void => {
    canvas.addEventListener(type, fn as EventListener, options)
    cleanups.push(() => canvas.removeEventListener(type, fn as EventListener, options))
  }
  const listenDoc = <K extends keyof DocumentEventMap>(type: K, fn: (e: DocumentEventMap[K]) => void, options?: AddEventListenerOptions): void => {
    document.addEventListener(type, fn as EventListener, options)
    cleanups.push(() => document.removeEventListener(type, fn as EventListener, options))
  }

  const onPointerDown = (e: PointerEvent): void => {
    if (mode === 'ground') {
      if (locked) return
      dragging = true
      dragX = e.clientX
      dragY = e.clientY
      try {
        canvas.setPointerCapture(e.pointerId)
      } catch {
        // a made-up pointer has no capture
      }
      return
    }
    fitOverview = false
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {
      // a made-up pointer has no capture. The window still hears the release.
    }
    held.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (held.size === 2) {
      spreadStart = spread()
      distStart = distT
      const m = middle()
      midX = m.x
      midY = m.y
    }
  }
  // the direct listener keeps the canvas drag obvious to readers and to check 133
  canvas.addEventListener('pointerdown', onPointerDown)
  cleanups.push(() => canvas.removeEventListener('pointerdown', onPointerDown))

  listenCanvas('pointermove', (e) => {
    if (mode === 'ground') {
      if (locked || !dragging) return
      const dx = e.clientX - dragX
      const dy = e.clientY - dragY
      dragX = e.clientX
      dragY = e.clientY
      lookBy(dx, dy)
      return
    }
    const point = held.get(e.pointerId)
    if (!point) return
    const dx = e.clientX - point.x
    const dy = e.clientY - point.y
    point.x = e.clientX
    point.y = e.clientY

    if (held.size === 1) {
      yawT -= dx * 0.0068
      pitchT = clamp(pitchT + dy * 0.0052, OVERVIEW.minPitch, OVERVIEW.maxPitch)
      return
    }

    if (held.size >= 2) {
      const m = middle()
      panBy(m.x - midX, m.y - midY)
      midX = m.x
      midY = m.y
      const now = spread()
      if (spreadStart > 30 && now > 30) {
        distT = clamp(distStart * (spreadStart / now), OVERVIEW.minDist, OVERVIEW.maxDist)
      }
    }
  })

  const release = (e: PointerEvent): void => {
    if (mode === 'ground') {
      if (!locked) dragging = false
      return
    }
    held.delete(e.pointerId)
    if (held.size < 2) spreadStart = 0
    if (held.size === 1) {
      const rest = [...held.values()][0]
      midX = rest.x
      midY = rest.y
    }
  }
  listenCanvas('pointerup', release)
  listenCanvas('pointercancel', release)
  listenCanvas('pointerleave', release)
  listen('pointerup', release)
  listen('pointercancel', release)
  listen('blur', () => {
    dragging = false
    releaseKeys()
  })

  listenCanvas('wheel', (e) => {
    if (mode === 'ground') return
    e.preventDefault()
    fitOverview = false
    distT = clamp(distT * Math.exp(e.deltaY * 0.0012), OVERVIEW.minDist, OVERVIEW.maxDist)
  }, { passive: false })

  // pointer lock on click in ground view, with drag as the fallback
  listenCanvas('click', () => {
    if (mode !== 'ground' || locked) return
    const ask = canvas.requestPointerLock as (() => void | Promise<void>) | undefined
    if (!ask) return
    try {
      const p = ask.call(canvas)
      if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => {})
    } catch {
      // pointer lock is not available here: dragging still aims the view
    }
  })

  listenDoc('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas
  })

  listenDoc('mousemove', (e) => {
    if (mode !== 'ground' || !locked) return
    lookBy(e.movementX || 0, e.movementY || 0)
  })

  // ---- keyboard: arrows (and WASD) walk, Esc leaves the 3D view -----------
  const isTyping = (target: EventTarget | null): boolean => {
    const el = target as HTMLElement | null
    if (!el) return false
    const tag = el.tagName
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true
  }
  const MOVE_KEYS = new Set([
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
  ])

  listen('keydown', (e) => {
    if (e.code === 'Escape') {
      if (opts?.onEscape) opts.onEscape()
      else if (mode === 'ground') setMode('overview')
      return
    }
    if (mode !== 'ground' || isTyping(e.target)) return
    if (MOVE_KEYS.has(e.code) || e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      keys.add(e.code || e.key)
      e.preventDefault()
    }
  })
  listen('keyup', (e) => {
    keys.delete(e.code || e.key)
  })

  // ---- every frame --------------------------------------------------------

  const update = (dt: number): void => {
    const step = Math.min(dt, 0.1)

    if (mode === 'ground') {
      // walk: forward/back on up/down (W/S), strafe on left/right (A/D)
      const fwd = (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0)
      const side = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0)
      if (fwd || side) {
        const sin = Math.sin(gyaw)
        const cos = Math.cos(gyaw)
        const fx = -sin
        const fz = -cos
        const rx = cos
        const rz = -sin
        let mx = fx * fwd + rx * side
        let mz = fz * fwd + rz * side
        const len = Math.hypot(mx, mz) || 1
        mx /= len
        mz /= len
        const move = WALK_SPEED * step
        // move each axis on its own so the walker slides along a wall
        const tryStep = (nx: number, nz: number): boolean => {
          const yard = toYard(nx, nz)
          return personFreeAt(yard.x, yard.z)
        }
        const nx = gx + mx * move
        if (tryStep(nx, gz)) gx = nx
        const nz = gz + mz * move
        if (tryStep(gx, nz)) gz = nz
      }

      if (camera.fov !== GROUND_FOV) {
        camera.fov = GROUND_FOV
        camera.updateProjectionMatrix()
      }
      const yard = toYard(gx, gz)
      const floorY = floorAt(yard.x, yard.z) * YARD_SCALE
      const eyeY = EYE_HEIGHT + floorY
      const cp = Math.cos(gpitch)
      eye.set(gx, eyeY, gz)
      wantAt.set(gx - Math.sin(gyaw) * cp, eyeY + Math.sin(gpitch), gz - Math.cos(gyaw) * cp)
      at.copy(wantAt)
      camera.position.copy(eye)
      camera.lookAt(at)
      return
    }

    if (camera.fov !== FOV) {
      camera.fov = FOV
      camera.updateProjectionMatrix()
    }
    // overview: keep the whole map fitted whenever the world area changes
    if (fitOverview) {
      yawT = OVERVIEW_YAW
      pitchT = OVERVIEW_PITCH
      distT = fitDistance(camera.aspect)
      focusT.set(MAP.cx, 0, MAP.cz)
    }

    const ease = 1 - Math.exp(-9 * step)
    yaw += (yawT - yaw) * ease
    pitch += (pitchT - pitch) * ease
    dist += (distT - dist) * ease
    focus.lerp(focusT, 1 - Math.exp(-7 * step))

    wantAt.set(focus.x, 0.55, focus.z)
    wantEye.set(
      focus.x + Math.sin(yaw) * dist * Math.cos(pitch),
      0.55 + Math.sin(pitch) * dist,
      focus.z + Math.cos(yaw) * dist * Math.cos(pitch),
    )

    const glide = 1 - Math.exp(-8 * step)
    eye.lerp(wantEye, glide)
    at.lerp(wantAt, glide)

    if (eye.y < 0.8) eye.y = 0.8

    camera.position.copy(eye)
    camera.lookAt(at)
  }

  // A page opened with ?view=street starts on that named overview view.
  try {
    const params = new URLSearchParams(location.search)
    const asked = params.get('view')
    if (asked === 'ground') {
      mode = 'ground'
      // optional start point for a screenshot or a live check, in yard coordinates
      const qx = Number(params.get('gx'))
      const qz = Number(params.get('gz'))
      if (Number.isFinite(qx) && Number.isFinite(qz) && personFreeAt(qx, qz)) {
        gx = toWorld(qx, qz).x
        gz = toWorld(qx, qz).z
      }
      const qyaw = Number(params.get('gyaw'))
      if (Number.isFinite(qyaw) && params.get('gyaw') !== null) gyaw = qyaw
      const qpitch = Number(params.get('gpitch'))
      if (Number.isFinite(qpitch) && params.get('gpitch') !== null) gpitch = clamp(qpitch, PITCH_MIN, PITCH_MAX)
    } else if (asked && VIEWS[asked as ViewName]) {
      setView(asked as ViewName)
    }
  } catch {
    // no location (a test without a window): the default overview is used
  }

  const info: GroundInfo = {
    x: 0,
    z: 0,
    yardX: 0,
    yardZ: 0,
    y: 0,
    yaw: 0,
    pitch: 0,
    locked: false,
  }

  return {
    camera,
    get mode() {
      return mode
    },
    get info() {
      const yard = toYard(gx, gz)
      info.x = Math.round(gx * 1000) / 1000
      info.z = Math.round(gz * 1000) / 1000
      info.yardX = Math.round(yard.x * 1000) / 1000
      info.yardZ = Math.round(yard.z * 1000) / 1000
      info.y = Math.round(camera.position.y * 1000) / 1000
      info.yaw = Math.round(gyaw * 1000) / 1000
      info.pitch = Math.round(gpitch * 1000) / 1000
      info.locked = locked
      return info
    },
    setMode,
    follow,
    standNear,
    setView,
    update,
    dispose: () => {
      releaseKeys()
      exitPointerLock()
      held.clear()
      dragging = false
      locked = false
      for (const off of cleanups.splice(0)) off()
    },
  }
}

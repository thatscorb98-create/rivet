import * as THREE from 'three'
import { toWorld, YARD } from '../shared/zoo'

/**
 * The camera on a phone, with two modes.
 *
 *   roam   (the default)  one finger turns the yard, two fingers pinch and pan
 *   lock                  the eye stays on him at eye level, set back to hold
 *                         his whole body and the thing he is doing
 *
 * The finger changes a target, never the eye itself. The eye eases toward the
 * target every frame, so a turn is smooth and nothing snaps. When the finger
 * lifts the target is already where the finger stopped, so the eye settles in
 * a tenth of a second and then stays still: no coasting, no drift, no fight.
 */

export type CamMode = 'roam' | 'lock'

/** The named views a phone screenshot can ask for: `?view=street` or setView. */
export type ViewName =
  | 'above'
  | 'yard'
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

export type Rig = {
  camera: THREE.PerspectiveCamera
  readonly mode: CamMode
  setMode: (mode: CamMode) => void
  /** where he is, so the eye can follow him */
  follow: (x: number, z: number) => void
  /** put the eye straight on one named thing, in the ground's own coordinates */
  setView: (name: ViewName) => void
  update: (dt: number) => void
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

const ROAM = { yaw: 0.5, pitch: 0.44, dist: 12.5 }
// eye level, set back far enough that his whole body and the thing he is doing
// stay in the frame at 390 x 844
const LOCK = { yaw: 0.2, pitch: 0.18, dist: 11 }

const LIMITS = {
  roam: { minDist: 7.5, maxDist: 32, minPitch: 0.16, maxPitch: 1.28 },
  lock: { minDist: 8.5, maxDist: 18, minPitch: 0.08, maxPitch: 0.7 },
}

export function makeRig(canvas: HTMLCanvasElement): Rig {
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400)
  let mode: CamMode = 'roam'

  let yawT = ROAM.yaw
  let pitchT = ROAM.pitch
  let distT = ROAM.dist
  // the middle of the yard, where it really stands now: a smaller yard set to
  // one side is still what the eye opens on
  const home = toWorld(0, 0.6)
  const focusT = new THREE.Vector3(home.x, 0, home.z)
  const him = new THREE.Vector3(home.x, 0, home.z)

  let yaw = yawT
  let pitch = pitchT
  let dist = distT
  const focus = focusT.clone()
  const eye = new THREE.Vector3(0, 15, 21)
  const at = new THREE.Vector3(0, 0.6, 0.6)
  const wantEye = new THREE.Vector3()
  const wantAt = new THREE.Vector3()

  camera.position.copy(eye)
  camera.lookAt(at)

  // ---- the named views -----------------------------------------------------
  // Every number is in the ground's coordinates (toWorld), the same space the
  // camera and the hand already work in. A view holds until a finger touches the
  // canvas, so a shot taken after a reload is the view that was asked for.
  const VIEWS: Record<ViewName, { at: [number, number]; yaw: number; pitch: number; dist: number }> = (() => {
    const v = (x: number, z: number) => {
      const w = toWorld(x, z)
      return [w.x, w.z] as [number, number]
    }
    return {
      // a straight-down plan of the whole yard, for checking the layout on a phone
      above: { at: v(4.5, 0), yaw: 0, pitch: 1.32, dist: 95 },
      yard: { at: v(0, 0.6), yaw: 0.5, pitch: 0.44, dist: 14 },
      street: { at: v(20.6, -0.6), yaw: -Math.PI / 2, pitch: 0.5, dist: 26 },
      studio: { at: v(22.0, 0), yaw: -1.7, pitch: 0.46, dist: 14 },
      journal: { at: v(22.0, 7.0), yaw: -1.2, pitch: 0.46, dist: 14 },
      netcafe: { at: v(22.0, 14.4), yaw: -1.2, pitch: 0.46, dist: 16.5 },
      house: { at: v(20.3, -8.6), yaw: -Math.PI / 2, pitch: 0.42, dist: 11 },
      garden: { at: v(-7.0, -3.4), yaw: 1.25, pitch: 0.45, dist: 15 },
      lake: { at: v(3.4, 7.2), yaw: 0.3, pitch: 0.5, dist: 12 },
      sandbox: { at: v(13.6, 9.4), yaw: -2.3, pitch: 0.5, dist: 9 },
      greenhouse: { at: v(-8.8, -2.6), yaw: 0.5, pitch: 0.68, dist: 20.5 },
      workbench: { at: v(9.8, -2.4), yaw: 0.85, pitch: 0.48, dist: 9.5 },
      footbridge: { at: v(7.0, 9.0), yaw: 0.2, pitch: 0.46, dist: 10.5 },
      parkboard: { at: v(-11.8, 2.8), yaw: -0.55, pitch: 0.48, dist: 11.5 },
      jetty: { at: v(3.4, 8.6), yaw: 0.2, pitch: 0.46, dist: 10.5 },
      firepit: { at: v(10.6, 5.2), yaw: -0.4, pitch: 0.48, dist: 9.5 },
      bench: { at: v(-2.0, 6.2), yaw: 1.2, pitch: 0.38, dist: 8.5 },
      porch: { at: v(18.6, -8.6), yaw: -1.45, pitch: 0.46, dist: 11 },
      parkbench: { at: v(-9.4, 2.4), yaw: 1.8, pitch: 0.5, dist: 10 },
      board: { at: v(4.6, -1.2), yaw: 0.25, pitch: 0.46, dist: 8.5 },
      stones: { at: v(6.5, -1.3), yaw: 0.2, pitch: 0.44, dist: 8.5 },
      reeds: { at: v(3.4, 5.3), yaw: 0.25, pitch: 0.46, dist: 8.5 },
      tree: { at: v(-9.6, -6.4), yaw: -0.45, pitch: 0.44, dist: 11 },
      pondtree: { at: v(6.8, 5.2), yaw: 0.5, pitch: 0.45, dist: 10 },
      path: { at: v(1.4, 1.1), yaw: 0.3, pitch: 0.44, dist: 8.5 },
    }
  })()
  let heldView: ViewName | null = null

  let roamSaved = { ...ROAM }

  const limits = () => LIMITS[mode === 'lock' ? 'lock' : 'roam']

  const setMode = (next: CamMode): void => {
    // asking for the mode he is already in leaves a named view held
    if (next === mode) return
    heldView = null
    if (mode === 'roam') roamSaved = { yaw: yawT, pitch: pitchT, dist: distT }
    mode = next
    if (mode === 'roam') {
      yawT = roamSaved.yaw
      pitchT = roamSaved.pitch
      distT = roamSaved.dist
    } else if (mode === 'lock') {
      yawT = LOCK.yaw
      pitchT = LOCK.pitch
      distT = LOCK.dist
    }
    const l = limits()
    pitchT = clamp(pitchT, l.minPitch, l.maxPitch)
    distT = clamp(distT, l.minDist, l.maxDist)
  }

  const follow = (x: number, z: number): void => {
    him.set(x, 0, z)
  }

  const setView = (name: ViewName): void => {
    const view = VIEWS[name]
    if (!view) return
    heldView = name
    if (mode !== 'roam') {
      mode = 'roam'
    }
    focusT.set(view.at[0], 0, view.at[1])
    focus.copy(focusT)
    yawT = view.yaw
    pitchT = view.pitch
    distT = view.dist
    yaw = yawT
    pitch = pitchT
    dist = distT
    // straight there on the first frame: no glide across the yard for a shot
    wantAt.set(focus.x, 0.55, focus.z)
    wantEye.set(
      focus.x + Math.sin(yaw) * dist * Math.cos(pitch),
      0.55 + Math.sin(pitch) * dist,
      focus.z + Math.cos(yaw) * dist * Math.cos(pitch),
    )
    eye.copy(wantEye)
    at.copy(wantAt)
  }

  // ---- fingers ------------------------------------------------------------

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
    if (mode !== 'roam') return
    const scale = 0.0017 * Math.max(8, distT)
    const rightX = Math.cos(yawT)
    const rightZ = -Math.sin(yawT)
    const aheadX = -Math.sin(yawT)
    const aheadZ = -Math.cos(yawT)
    // the finger stays on the ground the yard really covers
    const left = toWorld(-YARD.w / 2 + 2, 0).x
    const right = toWorld(YARD.w / 2 - 2, 0).x
    const back = toWorld(0, -YARD.d / 2 + 2).z
    const front = toWorld(0, YARD.d / 2 - 2).z
    focusT.x = clamp(focusT.x - rightX * dx * scale + aheadX * dy * scale, left, right)
    focusT.z = clamp(focusT.z - rightZ * dx * scale + aheadZ * dy * scale, back, front)
  }

  canvas.addEventListener('pointerdown', (e) => {
    heldView = null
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
  })

  canvas.addEventListener('pointermove', (e) => {
    const point = held.get(e.pointerId)
    if (!point) return
    const dx = e.clientX - point.x
    const dy = e.clientY - point.y
    point.x = e.clientX
    point.y = e.clientY

    if (held.size === 1) {
      yawT -= dx * 0.0068
      pitchT = clamp(pitchT + dy * 0.0052, limits().minPitch, limits().maxPitch)
      return
    }

    if (held.size >= 2) {
      const m = middle()
      panBy(m.x - midX, m.y - midY)
      midX = m.x
      midY = m.y
      const now = spread()
      if (spreadStart > 30 && now > 30) {
        distT = clamp(distStart * (spreadStart / now), limits().minDist, limits().maxDist)
      }
    }
  })

  const release = (e: PointerEvent): void => {
    held.delete(e.pointerId)
    if (held.size < 2) spreadStart = 0
    // one finger left after a pinch: start again from where it is, no jump
    if (held.size === 1) {
      const rest = [...held.values()][0]
      midX = rest.x
      midY = rest.y
    }
  }
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', release)
  canvas.addEventListener('pointerleave', release)
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', release)

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      distT = clamp(distT * Math.exp(e.deltaY * 0.0012), limits().minDist, limits().maxDist)
    },
    { passive: false },
  )

  // ---- every frame --------------------------------------------------------

  const update = (dt: number): void => {
    const step = Math.min(dt, 0.1)

    const ease = 1 - Math.exp(-9 * step)
    yaw += (yawT - yaw) * ease
    pitch += (pitchT - pitch) * ease
    dist += (distT - dist) * ease

    if (mode === 'lock') {
      focusT.copy(him)
    } else if (mode === 'roam' && !heldView) {
      // it keeps him in the picture without taking the yard out of his hands:
      // the eye only walks over when he has gone well out of the middle
      if (Math.hypot(focusT.x - him.x, focusT.z - him.z) > 9) {
        focusT.lerp(him, 1 - Math.exp(-1.4 * step))
      }
    }
    focus.lerp(focusT, 1 - Math.exp(-7 * step))

    if (mode === 'lock') {
      // his feet and the work in front of him sit low in the frame, with the
      // eye at about head height and set back to show his whole body
      wantAt.set(him.x, 1.0, him.z)
      wantEye.set(
        him.x + Math.sin(yaw) * dist * Math.cos(pitch),
        1.0 + Math.sin(pitch) * dist,
        him.z + Math.cos(yaw) * dist * Math.cos(pitch),
      )
    } else {
      wantAt.set(focus.x, 0.55, focus.z)
      wantEye.set(
        focus.x + Math.sin(yaw) * dist * Math.cos(pitch),
        0.55 + Math.sin(pitch) * dist,
        focus.z + Math.cos(yaw) * dist * Math.cos(pitch),
      )
    }

    const glide = 1 - Math.exp(-8 * step)
    eye.lerp(wantEye, glide)
    at.lerp(wantAt, glide)

    if (eye.y < 0.8) eye.y = 0.8

    camera.position.copy(eye)
    camera.lookAt(at)
  }

  // A page opened with ?view=street starts framed on the street.
  try {
    const asked = new URLSearchParams(location.search).get('view') as ViewName | null
    if (asked && VIEWS[asked]) setView(asked)
  } catch {
    // no location (a test without a window): the default view is the yard
  }

  return {
    camera,
    get mode() {
      return mode
    },
    setMode,
    follow,
    setView,
    update,
  }
}

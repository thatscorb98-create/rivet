/**
 * The 3D yard. It loads only when Walk is pressed, and leaves when the
 * overview comes back. Robots stand where the live state says they are.
 */

import type * as T3 from 'three'
import type { CreatureState } from '../shared/types'
import { isSelfPicture, spotOf, toWorld, YARD_AT, YARD_SCALE, type Made, type Spot } from '../shared/zoo'
import { BUILDS } from '../shared/mind'
import { FRIEND_OFFSET, type RobotKey } from './map2d'
import { benchFor, floorAt, roomAt } from '../shared/rooms'
import type { SandboxWork } from '../shared/sandbox'
import type { YardChange } from '../shared/changes'

type WishLine = {
  id: string
  status?: string
  build?: string
  bench?: { stage?: number; total?: number }
  pot?: { dead?: boolean; growth?: number }
}

type Live = CreatureState & {
  made?: Made[]
  wishes?: WishLine[]
  yard?: { changes?: YardChange[] }
  sandbox?: SandboxWork
  statue?: { subject?: string; reason?: string; stage?: number } | null
}

export type WorldModules = {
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

export type WorldOptions = {
  canvas: HTMLCanvasElement
  mode: 'ground' | 'as-url'
  getState: () => Live | null
  isPaused: () => boolean
  onRobotClick: (key: RobotKey) => void
  onExit: () => void
}

export type WorldHandle = {
  apply: (state: Live) => void
  setHour: (hour: number) => void
  sync: () => void
  dispose: () => void
}

function sortNewest<T extends { at?: string; id?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const at = Date.parse(a.at ?? '')
    const bt = Date.parse(b.at ?? '')
    const byTime = (Number.isFinite(bt) ? bt : 0) - (Number.isFinite(at) ? at : 0)
    if (byTime !== 0) return byTime
    return String(b.id ?? '').localeCompare(String(a.id ?? ''))
  })
}

const madeList = (s: Live | null): Made[] => {
  const all = s?.made ?? []
  const list = [...all]
  while (list.length > 40) {
    const oldest = list.findIndex((m) => !isSelfPicture(m))
    if (oldest < 0) break
    list.splice(oldest, 1)
  }
  return sortNewest(list)
}

const newest = (s: Live | null, kind: Made['kind']): Made | undefined => madeList(s).find((m) => m.kind === kind)

let worldModulesPromise: Promise<WorldModules> | null = null
export function loadWorldModules(): Promise<WorldModules> {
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

export function buildWorld3D(mods: WorldModules, wopt: WorldOptions): WorldHandle {
  const { THREE, makeRobot, makeRig, BRIDGE_DECK_Y, GROUND_FOV, makeWalker, onBridge, standAt, buildYard, BUILT_AT, applyBenchStage, makeBuild } = mods
  const canvas = wopt.canvas
  const panelEl = document.getElementById('bottomSheet')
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
// big enough to read on a phone: what he is doing must be visible
bot.group.scale.setScalar(1.45)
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
cog.group.scale.setScalar(2.8)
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
  robot.group.scale.setScalar(2.8)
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
    cogTag.position.set(cogTarget.x, 1.35, cogTarget.z + 2.8)
    cog.setPose(neigh.lastAction === 'meet' ? 'talk' : 'stand', '')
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
    extra.tag.position.set(extra.target.x, 1.35, extra.target.z + 2.8)
    extra.robot.setWorking(rec.lastAction === 'work')
    extra.robot.setPose(rec.lastAction === 'meet' ? 'talk' : 'stand', '')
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
  rivetTag.position.set(p.x, 1.35, p.z + 2.3)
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
  if (wopt.mode === 'ground' && firstState) {
    const spot = spotOf(String(firstState.place ?? 'middle') as Parameters<typeof spotOf>[0])
    const point = standAt(spot)
    rig.standNear(point.x, point.z)
  }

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

import * as THREE from 'three'
import { drawPicture } from './feed'
import { box, cyl, shadowy, std, WOOD, WOOD2 } from './make'
import type { Made } from '../shared/zoo'

/**
 * The street: a paved way along the yard's right side, with big buildings on
 * their own plots. Each plot has its own ground, a flagstone path to the door,
 * a low fence, a lamp and a plant by the door.
 *
 * The look is the house's look: stone walls, a pitched tin roof, the same warm
 * low light. No words on anything: the sign over a door is a painted shape.
 */

const C = {
  paving: 0x8f8c80,
  pavingDark: 0x7b786d,
  kerb: 0xa3a094,
  wall: 0x5d6259,
  wallDark: 0x4b504a,
  beam: 0x3f3830,
  roof: 0x4d5552,
  roofEdge: 0x3b423f,
  glass: 0x9fb6bb,
  earth: 0x77874f,
  door: 0x7a4a30,
  doorTeal: 0x3f6b62,
  doorBlue: 0x3f5578,
  pot: 0xa9603f,
}

const MAT = {
  paving: std(C.paving, 0.98),
  pavingDark: std(C.pavingDark, 0.98),
  kerb: std(C.kerb, 0.95),
  wall: std(C.wall, 0.98),
  wallDark: std(C.wallDark, 0.98),
  beam: std(C.beam, 0.92),
  roof: std(C.roof, 0.78, 0.14),
  roofEdge: std(C.roofEdge, 0.85),
  glass: new THREE.MeshStandardMaterial({
    color: C.glass,
    metalness: 0.4,
    roughness: 0.2,
    transparent: true,
    opacity: 0.42,
  }),
  earth: std(C.earth, 1),
  lampGlass: new THREE.MeshStandardMaterial({
    color: 0xfff0cf,
    emissive: 0xffcf8a,
    emissiveIntensity: 0.12,
    roughness: 0.4,
  }),
}

/** One front on the street, and the thing it can show. */
export type Front = { group: THREE.Group; setPicture?: (m?: Made) => void }

/** The paving: a band of flat stones along the yard's right fence. */
export function makeStreet(): THREE.Group {
  const g = new THREE.Group()
  const X = 15.6
  const L = 27
  const bed = box(2.5, 0.05, L, MAT.paving)
  bed.position.set(X, 0.005, 0)
  g.add(shadowy(bed))
  for (const side of [-1, 1]) {
    const kerb = box(0.22, 0.1, L, MAT.kerb)
    kerb.position.set(X + side * 1.3, 0.03, 0)
    g.add(shadowy(kerb))
  }
  for (let i = 0; i < 18; i++) {
    const slab = box(1.3, 0.02, 1.0, MAT.pavingDark)
    slab.position.set(X + (i % 2 ? 0.35 : -0.35), 0.035, -12.4 + i * 1.5)
    g.add(shadowy(slab))
  }
  return g
}

/** A flat board with a painted shape on it: a brush for the studio, a quill for
 *  the journaling place, a simple roof mark for the house. No words. */
function signBoard(kind: 'brush' | 'quill' | 'home'): THREE.Mesh {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 96
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#e8dfcb'
  ctx.fillRect(0, 0, 256, 96)
  ctx.strokeStyle = '#8a6a4a'
  ctx.lineWidth = 8
  ctx.strokeRect(4, 4, 248, 88)
  if (kind === 'brush') {
    // a paint brush: a handle and a fat bristle end
    ctx.strokeStyle = '#3a3f42'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.moveTo(86, 70)
    ctx.lineTo(152, 30)
    ctx.stroke()
    ctx.fillStyle = '#3f6dc8'
    ctx.beginPath()
    ctx.ellipse(170, 26, 26, 18, -0.55, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#d8b449'
    ctx.beginPath()
    ctx.arc(70, 78, 12, 0, Math.PI * 2)
    ctx.fill()
  } else if (kind === 'quill') {
    // a feather: a curved spine with barbs
    ctx.strokeStyle = '#3a3f42'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.moveTo(84, 76)
    ctx.quadraticCurveTo(118, 52, 172, 22)
    ctx.stroke()
    ctx.fillStyle = '#5a8a3f'
    ctx.beginPath()
    ctx.moveTo(110, 62)
    ctx.quadraticCurveTo(150, 20, 184, 18)
    ctx.quadraticCurveTo(150, 52, 110, 62)
    ctx.fill()
    ctx.fillStyle = '#3f5578'
    ctx.beginPath()
    ctx.arc(80, 80, 9, 0, Math.PI * 2)
    ctx.fill()
  } else {
    // a small house: roof line over a door
    ctx.strokeStyle = '#3a3f42'
    ctx.lineWidth = 9
    ctx.beginPath()
    ctx.moveTo(76, 48)
    ctx.lineTo(128, 20)
    ctx.lineTo(180, 48)
    ctx.stroke()
    ctx.fillStyle = '#7a4a30'
    ctx.fillRect(116, 50, 24, 30)
    ctx.fillStyle = '#5a8a3f'
    ctx.fillRect(90, 56, 12, 24)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 0.56),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
  )
  return board
}

type ShellOpts = {
  W: number
  D: number
  H: number
  doorZ: number
  doorW: number
  doorColor: number
  winZ: [number, number]
  sign: 'brush' | 'quill' | 'home'
  floorMat?: THREE.Material
}

/**
 * The shell of a street building: floor, three walls and a front with a real
 * door, two windows, a step, a sign board over the door and a pitched roof.
 * The front faces -x, out onto the street. Local origin is the middle of the floor.
 */
function makeShell(o: ShellOpts): THREE.Group {
  const g = new THREE.Group()
  const { W, D, H, doorZ, doorW, doorColor, winZ, sign } = o
  const hw = W / 2
  const hd = D / 2
  const wallMat = MAT.wall
  const frontX = -hd

  // floor
  const floor = box(D + 0.36, 0.14, W + 0.36, o.floorMat ?? MAT.wallDark)
  floor.position.set(0, 0.07, 0)
  g.add(shadowy(floor))

  // back and side walls
  const back = box(0.18, H, W, wallMat)
  back.position.set(hd - 0.09, H / 2, 0)
  g.add(shadowy(back))
  for (const z of [-hw + 0.09, hw - 0.09]) {
    const side = box(D, H, 0.18, wallMat)
    side.position.set(0, H / 2, z)
    g.add(shadowy(side))
  }

  // the front: solid pieces, sill walls and lintels around two windows and the door
  const seg = (z0: number, z1: number, y0: number, y1: number) => {
    const w = z1 - z0
    const h = y1 - y0
    if (w <= 0.01 || h <= 0.01) return
    const b = box(0.18, h, w, wallMat)
    b.position.set(frontX, y0 + h / 2, (z0 + z1) / 2)
    g.add(shadowy(b))
  }
  const sill = 1.05
  const head = 2.2
  const wins: [number, number][] = [
    [winZ[0] - 0.55, winZ[0] + 0.55],
    [winZ[1] - 0.55, winZ[1] + 0.55],
  ]
  const door: [number, number] = [doorZ - doorW / 2, doorZ + doorW / 2]
  // three solid pieces: full height at both ends and between the openings
  const openings: [number, number, boolean][] = [
    [wins[0][0], wins[0][1], false],
    [door[0], door[1], true],
    [wins[1][0], wins[1][1], false],
  ]
  openings.sort((p, q) => p[0] - q[0])
  let cursor = -hw
  for (const opening of openings) {
    const a = opening[0]
    const b = opening[1]
    const isDoor = opening[2]
    if (a > cursor) seg(cursor, a, 0, H)
    if (!isDoor) {
      seg(a, b, 0, sill)
      seg(a, b, head, H)
      // the glass and its mullions
      const glass = box(0.05, head - sill - 0.1, b - a - 0.12, MAT.glass)
      glass.position.set(frontX - 0.02, (sill + head) / 2, (a + b) / 2)
      g.add(glass)
      const mullV = box(0.08, head - sill, 0.07, MAT.beam)
      mullV.position.set(frontX - 0.03, (sill + head) / 2, (a + b) / 2)
      g.add(shadowy(mullV))
      const mullH = box(0.08, 0.07, b - a, MAT.beam)
      mullH.position.set(frontX - 0.03, (sill + head) / 2, (a + b) / 2)
      g.add(shadowy(mullH))
      const sillBoard = box(0.28, 0.07, b - a + 0.16, MAT.beam)
      sillBoard.position.set(frontX - 0.05, sill, (a + b) / 2)
      g.add(shadowy(sillBoard))
    } else {
      seg(a, b, 2.08, H)
    }
    cursor = b
  }
  if (cursor < hw) seg(cursor, hw, 0, H)

  // the door itself: a slab, a frame, a knob and a small fanlight above it
  const doorH = 2.02
  const slab = box(0.1, doorH, doorW - 0.14, std(doorColor, 0.88))
  slab.position.set(frontX - 0.05, doorH / 2 + 0.06, doorZ)
  g.add(shadowy(slab))
  for (const z of [door[0] - 0.02, door[1] + 0.02]) {
    const post = box(0.2, doorH + 0.16, 0.12, MAT.beam)
    post.position.set(frontX - 0.04, (doorH + 0.16) / 2 + 0.04, z)
    g.add(shadowy(post))
  }
  const lintel = box(0.22, 0.16, doorW + 0.32, MAT.beam)
  lintel.position.set(frontX - 0.04, doorH + 0.14, doorZ)
  g.add(shadowy(lintel))
  const knob = cyl(0.05, 0.05, 0.08, MAT.kerb, 8)
  knob.rotation.z = Math.PI / 2
  knob.position.set(frontX - 0.13, 1.0, doorZ + doorW / 2 - 0.24)
  g.add(shadowy(knob))

  // the step out in front of the door
  const step = box(0.95, 0.14, doorW + 0.5, MAT.kerb)
  step.position.set(frontX - 0.5, 0.07, doorZ)
  g.add(shadowy(step))
  const step2 = box(0.5, 0.08, doorW + 0.7, MAT.kerb)
  step2.position.set(frontX - 0.95, 0.04, doorZ)
  g.add(shadowy(step2))

  // the sign over the door, on two short bracket arms
  const board = signBoard(sign)
  board.position.set(frontX - 0.42, H - 0.32, doorZ)
  board.rotation.y = -Math.PI / 2
  g.add(board)
  for (const z of [doorZ - 0.6, doorZ + 0.6]) {
    const arm = box(0.46, 0.07, 0.07, MAT.beam)
    arm.position.set(frontX - 0.21, H - 0.06, z)
    g.add(shadowy(arm))
  }

  // the pitched roof: two slabs, gable ends, ridge cap and eaves
  const rise = 1.3
  const over = 0.55
  const run = hd + over
  const slabLen = Math.hypot(run, rise)
  const ang = Math.atan2(rise, run)
  for (const side of [-1, 1]) {
    const slabR = box(slabLen, 0.14, W + 0.9, MAT.roof)
    slabR.position.set((side * run) / 2, H + rise / 2 - 0.02, 0)
    slabR.rotation.z = -side * ang
    g.add(shadowy(slabR))
    const edge = box(0.12, 0.12, W + 0.96, MAT.roofEdge)
    edge.position.set(side * (run - 0.04), H - 0.06, 0)
    g.add(shadowy(edge))
  }
  const ridge = box(0.34, 0.12, W + 0.96, MAT.roofEdge)
  ridge.position.set(0, H + rise + 0.02, 0)
  g.add(shadowy(ridge))
  // the gable ends: a triangle of wall at each end of the loft
  const tri = new THREE.Shape()
  tri.moveTo(-hd, 0)
  tri.lineTo(hd, 0)
  tri.lineTo(0, rise)
  tri.closePath()
  for (const z of [-hw + 0.09, hw - 0.09]) {
    const geom = new THREE.ExtrudeGeometry(tri, { depth: 0.16, bevelEnabled: false })
    const gable = new THREE.Mesh(geom, wallMat)
    gable.rotation.y = Math.PI / 2
    gable.position.set(0, H, z - 0.08)
    gable.castShadow = true
    gable.receiveShadow = true
    g.add(gable)
  }
  if (sign === 'home') {
    const chimney = box(0.5, 1.3, 0.5, std(0x6b6259, 0.95))
    chimney.position.set(hd - 0.55, H + rise + 0.15, -hw + 1.1)
    g.add(shadowy(chimney))
    const cap = box(0.62, 0.12, 0.62, MAT.roofEdge)
    cap.position.set(hd - 0.55, H + rise + 0.84, -hw + 1.1)
    g.add(shadowy(cap))
  }
  return g
}

/**
 * The plot around one building: its own ground, a flagstone path from the
 * street to the door, a low post-and-rail edge, a lamp by the path and a potted
 * plant by the door. Local origin is the building's centre; the door is on -x.
 */
export function makePlot(o: {
  front: number
  back: number
  half: number
  pathZ: number
  stopX: number
  lampSide?: 1 | -1
}): THREE.Group {
  const g = new THREE.Group()
  const { front, back, half, pathZ, stopX } = o
  const lampSide = o.lampSide ?? 1
  const x0 = -front
  const x1 = back
  const len = x1 - x0
  const cx = (x0 + x1) / 2

  // the plot's own ground, a shade greener and raised a hair over the field
  const ground = box(len, 0.07, half * 2, MAT.earth)
  ground.position.set(cx, 0.02, 0)
  g.add(shadowy(ground))

  // the flagstone path from the street edge to the step
  const from = x0 + 0.15
  const to = stopX
  const n = Math.max(3, Math.round((to - from) / 0.76))
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1)
    const flag = box(0.62, 0.05, 0.52, i % 2 ? MAT.kerb : MAT.pavingDark)
    flag.position.set(from + (to - from) * t, 0.075, pathZ + (i % 2 ? 0.08 : -0.08))
    flag.rotation.y = i % 2 ? 0.06 : -0.05
    g.add(shadowy(flag))
  }

  // a low post-and-rail edge around the lot, open where the path comes in
  const postAt = (x: number, z: number) => {
    const p = box(0.12, 0.62, 0.12, WOOD2())
    p.position.set(x, 0.31, z)
    g.add(shadowy(p))
  }
  const railX = (z: number, a: number, b: number) => {
    if (Math.abs(b - a) < 0.5) return
    const r = box(Math.abs(b - a), 0.07, 0.06, WOOD())
    r.position.set((a + b) / 2, 0.48, z)
    g.add(shadowy(r))
  }
  const railZ = (x: number, a: number, b: number) => {
    if (Math.abs(b - a) < 0.5) return
    const r = box(0.06, 0.07, Math.abs(b - a), WOOD())
    r.position.set(x, 0.48, (a + b) / 2)
    g.add(shadowy(r))
  }
  const gap = 0.8
  // front edge, with a gap for the path
  for (let z = -half + 0.1; z <= half - 0.1; z += 1.05) {
    if (Math.abs(z - pathZ) < gap) continue
    postAt(x0 + 0.1, z)
  }
  railX(-half + 0.02, x0 + 0.1, x1 - 0.1)
  railX(half - 0.02, x0 + 0.1, x1 - 0.1)
  for (const x of [x0 + 0.1, x1 - 0.1]) {
    for (let z = -half + 0.1; z <= half - 0.1; z += 1.05) postAt(x, z)
  }
  railZ(x0 + 0.1, -half + 0.02, pathZ - gap)
  railZ(x0 + 0.1, pathZ + gap, half - 0.02)
  railZ(x1 - 0.1, -half + 0.02, half - 0.02)

  // a lamp post by the path
  const lx = x0 + 0.9
  const lz = pathZ + lampSide * 1.25
  const lampPost = cyl(0.06, 0.09, 2.1, MAT.beam, 8)
  lampPost.position.set(lx, 1.05, lz)
  g.add(shadowy(lampPost))
  const lampBox = box(0.24, 0.3, 0.24, MAT.lampGlass)
  lampBox.position.set(lx, 2.2, lz)
  g.add(lampBox)
  const lampCap = cyl(0.17, 0.07, 0.12, MAT.beam, 8)
  lampCap.position.set(lx, 2.42, lz)
  g.add(lampCap)

  // a potted plant by the door, the other side of the step
  const px = stopX - 0.35
  const pz = pathZ - 1.05
  const pot = cyl(0.26, 0.19, 0.36, std(C.pot, 0.94), 10)
  pot.position.set(px, 0.22, pz)
  g.add(shadowy(pot))
  const rim = cyl(0.29, 0.27, 0.08, std(C.pot, 0.94), 10)
  rim.position.set(px, 0.41, pz)
  g.add(shadowy(rim))
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 5), std(i % 2 ? 0x4f6b36 : 0x5d7a3f, 0.95))
    leaf.position.set(px + Math.sin(i * 1.3) * 0.14, 0.56 + (i % 3) * 0.1, pz + Math.cos(i * 1.7) * 0.14)
    leaf.scale.set(1, 0.75, 1)
    g.add(shadowy(leaf))
  }
  return g
}

/** A canvas he paints on, drawn flat, the same one the easel shows. */
function canvasSheet(w: number, h: number): { sheet: THREE.Mesh; setPicture: (m?: Made) => void } {
  const el = document.createElement('canvas')
  el.width = 320
  el.height = 240
  const g2 = el.getContext('2d')!
  g2.fillStyle = '#ddd6c4'
  g2.fillRect(0, 0, 320, 240)
  const tex = new THREE.CanvasTexture(el)
  tex.colorSpace = THREE.SRGBColorSpace
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
  )
  let id = ''
  return {
    sheet,
    setPicture: (m?: Made) => {
      if (!m?.drawing || m.id === id) return
      id = m.id
      drawPicture(el.getContext('2d')!, m.drawing)
      tex.needsUpdate = true
    },
  }
}

/**
 * The art studio: the big front at the head of the street, with a green door,
 * two windows, a brush on its sign, and inside a tall easel with a canvas, a
 * stool and a tray of crayons.
 */
export function makeStudio(): Front {
  const W = 5.6
  const D = 4.2
  const H = 3.0
  const g = makeShell({
    W,
    D,
    H,
    doorZ: 0.6,
    doorW: 1.15,
    doorColor: C.doorTeal,
    winZ: [-1.65, 2.0],
    sign: 'brush',
  })

  // inside: a tall easel with a canvas, a stool, a tray of crayons, a shelf of pots
  const hd = D / 2
  const ex = hd - 1.25
  const legs = new THREE.Group()
  for (const z of [-0.62, 0.62]) {
    const leg = box(0.09, 2.0, 0.09, WOOD2())
    leg.position.set(ex, 1.0, z)
    leg.rotation.z = -0.08
    legs.add(shadowy(leg))
  }
  const brace = box(0.09, 0.09, 1.4, WOOD())
  brace.position.set(ex, 0.85, 0)
  legs.add(shadowy(brace))
  const backLeg = box(0.08, 1.8, 0.08, WOOD2())
  backLeg.position.set(ex + 0.35, 0.9, 0)
  backLeg.rotation.z = -0.22
  legs.add(shadowy(backLeg))
  g.add(legs)
  const { sheet, setPicture } = canvasSheet(1.55, 1.15)
  sheet.position.set(ex - 0.08, 1.68, 0)
  sheet.rotation.y = -Math.PI / 2
  sheet.rotation.x = -0.05
  g.add(shadowy(sheet))
  const shelf = box(0.3, 0.06, 1.7, WOOD())
  shelf.position.set(ex - 0.06, 1.08, 0)
  g.add(shadowy(shelf))
  const stool = cyl(0.26, 0.29, 0.5, WOOD2(), 10)
  stool.position.set(ex - 1.0, 0.25, 0.9)
  g.add(shadowy(stool))
  const tray = box(0.55, 0.07, 0.36, WOOD())
  tray.position.set(hd - 0.6, 0.82, -1.7)
  g.add(shadowy(tray))
  const trayTable = box(0.5, 0.8, 0.6, WOOD2())
  trayTable.position.set(hd - 0.6, 0.4, -1.7)
  g.add(shadowy(trayTable))
  for (let i = 0; i < 5; i++) {
    const crayon = box(0.05, 0.05, 0.2, std([0xc8553f, 0x3f6dc8, 0xd8b449, 0x5a8a3f, 0x8a5a9a][i], 0.85))
    crayon.position.set(hd - 0.85 + i * 0.11, 0.88, -1.7)
    g.add(shadowy(crayon))
  }
  // a row of jars on a wall shelf by the window
  const wallShelf = box(0.22, 0.05, 1.5, WOOD())
  wallShelf.position.set(hd - 0.2, 1.6, 1.7)
  g.add(shadowy(wallShelf))
  for (let i = 0; i < 4; i++) {
    const jar = cyl(0.07, 0.07, 0.2, std([0x9fb6bb, 0xc9a25a, 0x6f9c5f, 0xb07a6a][i], 0.7), 8)
    jar.position.set(hd - 0.2, 1.73, 1.15 + i * 0.36)
    g.add(shadowy(jar))
  }
  return { group: g, setPicture }
}

/**
 * The journaling place: the big front next to the studio, with a blue door, two
 * windows, a quill on its sign, and inside a long writing desk with paper, a
 * lamp, a pencil and a stool. The newest note he wrote shows on the paper.
 */
export function makeJournal(): Front & { setNote: (text: string) => void } {
  const W = 5.6
  const D = 4.2
  const H = 3.0
  const g = makeShell({
    W,
    D,
    H,
    doorZ: 0.6,
    doorW: 1.15,
    doorColor: C.doorBlue,
    winZ: [-1.65, 2.0],
    sign: 'quill',
  })
  const hd = D / 2

  // a long desk against the back wall, with drawers, a lamp, paper and a pencil
  const top = box(0.95, 0.08, 2.3, WOOD())
  top.position.set(hd - 0.75, 0.9, -0.2)
  g.add(shadowy(top))
  for (const z of [-1.15, 0.75]) {
    for (const x of [hd - 1.1, hd - 0.4]) {
      const leg = box(0.09, 0.88, 0.09, WOOD2())
      leg.position.set(x, 0.44, z)
      g.add(shadowy(leg))
    }
  }
  const drawers = box(0.55, 0.5, 0.6, WOOD2())
  drawers.position.set(hd - 0.75, 0.52, 1.35)
  g.add(shadowy(drawers))
  for (let i = 0; i < 2; i++) {
    const pull = box(0.05, 0.05, 0.16, MAT.kerb)
    pull.position.set(hd - 1.04, 0.66 - i * 0.24, 1.35)
    g.add(shadowy(pull))
  }
  const stool = cyl(0.26, 0.29, 0.5, WOOD2(), 10)
  stool.position.set(hd - 1.65, 0.25, -0.2)
  g.add(shadowy(stool))
  const lampBase = cyl(0.11, 0.13, 0.06, MAT.beam, 8)
  lampBase.position.set(hd - 1.0, 0.97, -1.0)
  g.add(shadowy(lampBase))
  const lampPost = box(0.05, 0.4, 0.05, MAT.beam)
  lampPost.position.set(hd - 1.0, 1.18, -1.0)
  g.add(shadowy(lampPost))
  const shade = cyl(0.2, 0.13, 0.17, MAT.beam, 8)
  shade.position.set(hd - 1.0, 1.44, -1.0)
  g.add(shadowy(shade))
  const pencil = box(0.04, 0.03, 0.4, WOOD2())
  pencil.position.set(hd - 0.9, 0.96, 0.55)
  pencil.rotation.y = 0.2
  g.add(shadowy(pencil))
  // a shelf of closed journals along the side wall
  const shelf = box(0.26, 0.06, 1.6, WOOD())
  shelf.position.set(0.6, 1.85, -W / 2 + 0.35)
  g.add(shadowy(shelf))
  for (let i = 0; i < 5; i++) {
    const book = box(0.2, 0.3, 0.08, std([0x7a4a30, 0x3f5578, 0x6f9c5f, 0x8a6a3a, 0x5a5a5a][i], 0.9))
    book.position.set(0.6, 2.03, -W / 2 + 0.35 - 0.64 + i * 0.13)
    g.add(shadowy(book))
  }

  // the paper: the newest note he wrote, drawn on the page itself
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 190
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const paint = (text: string) => {
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#f6f1e2'
    ctx.fillRect(0, 0, 256, 190)
    ctx.fillStyle = '#b9b2a0'
    for (let i = 0; i < 7; i++) ctx.fillRect(16, 52 + i * 19, 224, 1)
    if (!text) {
      ctx.fillStyle = '#c9c2b0'
      ctx.font = '600 15px ui-sans-serif, system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('nothing written yet', 128, 95)
      tex.needsUpdate = true
      return
    }
    ctx.fillStyle = '#3a3f42'
    ctx.font = '600 15px ui-sans-serif, system-ui, sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    const rows: string[] = []
    let row = ''
    for (const word of text.split(/\s+/)) {
      const next = row ? `${row} ${word}` : word
      if (ctx.measureText(next).width > 218 && row) {
        rows.push(row)
        row = word
      } else row = next
      if (rows.length >= 7) break
    }
    if (row && rows.length < 8) rows.push(row)
    rows.slice(0, 8).forEach((r, i) => ctx.fillText(r, 16, 46 + i * 19))
    tex.needsUpdate = true
  }
  paint('')
  const paper = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.58),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
  )
  paper.position.set(hd - 0.72, 1.02, -0.2)
  paper.rotation.y = -Math.PI / 2
  paper.rotation.x = -0.72
  g.add(shadowy(paper))

  let shown = ''
  const setNote = (text: string) => {
    const clean = (text || '').trim()
    if (clean === shown) return
    shown = clean
    paint(clean)
  }
  return { group: g, setNote }
}

/** The street bench: a plain wooden bench on the paving between the fronts. */
export function makeBench(): { group: THREE.Group } {
  const g = new THREE.Group()
  for (const z of [-0.82, 0.82]) {
    const leg = box(0.56, 0.46, 0.1, WOOD2())
    leg.position.set(0, 0.25, z)
    g.add(shadowy(leg))
    const post = box(0.09, 0.56, 0.1, WOOD2())
    post.position.set(0.22, 0.7, z)
    g.add(shadowy(post))
  }
  const seat = box(0.62, 0.1, 1.94, WOOD())
  seat.position.set(0, 0.49, 0)
  g.add(shadowy(seat))
  const back = box(0.09, 0.3, 1.94, WOOD())
  back.position.set(0.25, 0.78, 0)
  back.rotation.z = 0.12
  g.add(shadowy(back))
  const rail = box(0.07, 0.07, 1.8, WOOD2())
  rail.position.set(0.07, 0.32, 0)
  g.add(shadowy(rail))
  return { group: g }
}

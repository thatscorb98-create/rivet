import * as THREE from 'three'
import { REPAIRS } from '../shared/house'
import type { RepairKey } from '../shared/types'

/**
 * The house: a small cabin with a porch, a kitchen, a workshop and a bunk
 * room. The walls are up and the rafters are in, but there is no roof yet, so
 * the person can look down into the rooms from his phone.
 *
 * Six things in it are wrong. Each one has a broken shape and a fixed shape,
 * and the tick's state file decides which is shown.
 */

export const HOUSE = {
  x0: -1.35,
  x1: 1.35,
  z0: -2.15,
  z1: -0.05,
  wall: 0.09,
  height: 1.56,
  floor: 0.34,
  /** the front door, and the way in */
  doorX: 0.55,
  doorW: 0.56,
  doorH: 1.12,
  /** the porch deck in front of the house */
  porchY: 0.37,
  porchZ: 0.66,
  /** the wall between the two front rooms */
  split: 0.05,
  /** the wall between the front rooms and the bunk room */
  backSplit: -1.05,
}

export const inHouse = (x: number, z: number): boolean =>
  x > HOUSE.x0 && x < HOUSE.x1 && z > HOUSE.z0 && z < HOUSE.z1

export const onPorch = (x: number, z: number): boolean =>
  x > HOUSE.x0 && x < HOUSE.x1 && z >= HOUSE.z1 && z <= HOUSE.porchZ + 0.1

/** The door threshold, where a path in or out of the house has to pass. */
export const DOOR_SPOT = { x: HOUSE.doorX, z: HOUSE.z1 }

const C = {
  stone: 0x4a4f4d,
  plank: 0x5a4d40,
  plankDark: 0x4a3f35,
  render: 0x565b53,
  renderDark: 0x474c46,
  beam: 0x3f3830,
  tin: 0x49504f,
  iron: 0x33383b,
  accent: 0xe8a765,
  cloth: 0x6d6a5e,
  glass: 0x9fb6bb,
}

const std = (color: number, opts: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.06, ...opts })

const box = (w: number, h: number, d: number, mat: THREE.Material) =>
  new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)

const MAT = {
  stone: std(C.stone, { roughness: 0.97 }),
  plank: std(C.plank, { roughness: 0.95 }),
  plankDark: std(C.plankDark, { roughness: 0.95 }),
  render: std(C.render, { roughness: 0.98 }),
  renderDark: std(C.renderDark, { roughness: 0.98 }),
  beam: std(C.beam, { roughness: 0.92 }),
  rafter: std(C.beam, { roughness: 0.92 }),
  tin: std(C.tin, { metalness: 0.5, roughness: 0.62 }),
  tinRoof: std(C.tin, { metalness: 0.45, roughness: 0.7, side: THREE.DoubleSide }),
  iron: std(C.iron, { metalness: 0.55, roughness: 0.5 }),
  cloth: std(C.cloth, { roughness: 1 }),
  accent: std(C.accent, { metalness: 0.7, roughness: 0.34, emissive: 0x35200c }),
  glass: new THREE.MeshStandardMaterial({
    color: C.glass,
    metalness: 0.5,
    roughness: 0.16,
    transparent: true,
    opacity: 0.42,
    envMapIntensity: 1.2,
  }),
}

/** The outside of the house: boards, trim, the roof, and a little weather. */
const OUT = {
  roof: std(0x4d5552, { roughness: 0.78, metalness: 0.14 }),
  roofEdge: std(0x3b423f, { roughness: 0.85 }),
  trim: std(0x8b7f6b, { roughness: 0.9 }),
  siding: std(0x6b6154, { roughness: 0.96 }),
  sidingWorn: std(0x5d5548, { roughness: 0.98 }),
  moss: std(0x59683d, { roughness: 1 }),
  stain: std(0x39352f, { roughness: 1 }),
  warmGlass: new THREE.MeshStandardMaterial({
    color: 0xc3cbb0,
    metalness: 0.35,
    roughness: 0.22,
    transparent: true,
    opacity: 0.48,
  }),
  shade: new THREE.MeshStandardMaterial({
    color: 0x39403d,
    metalness: 0.5,
    roughness: 0.6,
    side: THREE.DoubleSide,
  }),
}

const glowMat = () =>
  new THREE.MeshStandardMaterial({
    color: 0x2a1d13,
    emissive: C.accent,
    emissiveIntensity: 1.6,
    roughness: 0.6,
  })

type RepairParts = {
  /** shown while the thing is still broken */
  broken: THREE.Object3D[]
  /** shown once it is fixed */
  fixed: THREE.Object3D[]
}

export type House = {
  group: THREE.Group
  /** the lights that come on when the light goes */
  lights: THREE.PointLight[]
  /** show the world as the state file says it is */
  apply: (fixed: Record<string, boolean>) => void
  /** 0 clear walls, 1 solid walls, so he can be seen inside the house */
  fadeWalls: (amount: number) => void
}

/** A wall along x, from a to b, standing on the floor. */
function wallX(
  parent: THREE.Group,
  a: number,
  b: number,
  z: number,
  mat: THREE.Material,
  y0 = HOUSE.floor,
  h = HOUSE.height,
): THREE.Mesh {
  const m = box(b - a, h, HOUSE.wall, mat)
  m.position.set((a + b) / 2, y0 + h / 2, z)
  parent.add(m)
  return m
}

/** A wall along z, from a to b. */
function wallZ(
  parent: THREE.Group,
  a: number,
  b: number,
  x: number,
  mat: THREE.Material,
  y0 = HOUSE.floor,
  h = HOUSE.height,
): THREE.Mesh {
  const m = box(HOUSE.wall, h, b - a, mat)
  m.position.set(x, y0 + h / 2, (a + b) / 2)
  parent.add(m)
  return m
}

export function makeHouse(): House {
  const group = new THREE.Group()
  const lights: THREE.PointLight[] = []
  const parts: Record<string, RepairParts> = {}
  let doorPivotRef: THREE.Group | null = null

  // the pad the house stands on, so the floor is level on the rock
  {
    const pad = box(HOUSE.x1 - HOUSE.x0 + 0.28, 0.12, HOUSE.z1 - HOUSE.z0 + 0.3, MAT.stone)
    pad.position.set(0, HOUSE.floor - 0.075, (HOUSE.z0 + HOUSE.z1) / 2)
    group.add(pad)

    const floor = box(HOUSE.x1 - HOUSE.x0, 0.05, HOUSE.z1 - HOUSE.z0, MAT.plank)
    floor.position.set(0, HOUSE.floor - 0.012, (HOUSE.z0 + HOUSE.z1) / 2)
    group.add(floor)

    // plank lines, so the floor reads as boards and not a slab
    for (let i = 1; i < 5; i++) {
      const line = box(HOUSE.x1 - HOUSE.x0 - 0.06, 0.004, 0.012, MAT.plankDark)
      line.position.set(0, HOUSE.floor + 0.014, HOUSE.z0 + i * ((HOUSE.z1 - HOUSE.z0) / 5))
      group.add(line)
    }
  }

  // porch deck and steps
  {
    const w = HOUSE.x1 - HOUSE.x0 + 0.2
    const deck = box(w, 0.07, HOUSE.porchZ - HOUSE.z1 + 0.12, MAT.plankDark)
    deck.position.set(0, HOUSE.porchY - 0.035, (HOUSE.z1 + HOUSE.porchZ) / 2 + 0.04)
    group.add(deck)

    for (const [i, x] of [0.05, 0.55, 1.05].map((v, i) => [i, v] as [number, number])) {
      void i
      const post = box(0.09, 1.1, 0.09, MAT.beam)
      post.position.set(x, HOUSE.porchY + 0.5, HOUSE.porchZ)
      if (x > 0.3 && x < 0.8) post.visible = false // the step gap
      group.add(post)
    }

    // two steps down to the yard
    for (const [i, y] of [0.18, 0.06].map((v, i) => [i, v] as [number, number])) {
      const step = box(0.72, 0.06, 0.26, MAT.plankDark)
      step.position.set(HOUSE.doorX, y, HOUSE.porchZ + 0.12 + i * 0.24)
      group.add(step)
    }
  }

  // walls
  {
    const { x0, x1, z0, z1, split, backSplit } = HOUSE
    // back wall, side walls: whole
    wallX(group, x0, x1, z0, MAT.render)
    wallZ(group, z0, z1, x0, MAT.render)
    wallZ(group, z0, z1, x1, MAT.render)

    // front wall: solid, a kitchen window, then the front door
    wallX(group, x0, -1.14, z1, MAT.render)
    wallX(group, -0.32, HOUSE.doorX - HOUSE.doorW / 2, z1, MAT.render)
    wallX(group, HOUSE.doorX + HOUSE.doorW / 2, x1, z1, MAT.render)
    // the sill under the window, and the lintel over it
    wallX(group, -1.14, -0.32, z1, MAT.render, HOUSE.floor, 0.4)
    wallX(group, -1.14, -0.32, z1, MAT.render, HOUSE.floor + 0.92, HOUSE.height - 0.92)
    // the lintel over the door
    wallX(
      group,
      HOUSE.doorX - HOUSE.doorW / 2,
      HOUSE.doorX + HOUSE.doorW / 2,
      z1,
      MAT.render,
      HOUSE.floor + HOUSE.doorH,
      HOUSE.height - HOUSE.doorH,
    )

    // the kitchen window: a frame and a pane
    const frameMat = MAT.beam
    const wf = 0.82
    const sill = HOUSE.floor + 0.4
    const head = HOUSE.floor + 0.92
    const cx = -0.73
    for (const [w, h, x, y] of [
      [wf, 0.05, cx, sill + 0.02],
      [wf, 0.05, cx, head - 0.02],
      [0.05, head - sill, cx - wf / 2 + 0.02, (sill + head) / 2],
      [0.05, head - sill, cx + wf / 2 - 0.02, (sill + head) / 2],
      [0.04, head - sill, cx, (sill + head) / 2],
    ] as [number, number, number, number][]) {
      const bar = box(w, h, 0.06, frameMat)
      bar.position.set(x, y, z1)
      group.add(bar)
    }
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(wf - 0.08, head - sill - 0.08), MAT.glass)
    pane.position.set(cx, (sill + head) / 2, z1 + 0.035)
    group.add(pane)
    // the crack, while the pane is broken
    const cracks: THREE.Object3D[] = []
    for (const [len, rot, x, y] of [
      [0.34, 0.5, -0.02, 0.04],
      [0.26, -1.1, 0.04, 0.0],
      [0.2, 0.15, -0.06, -0.06],
    ] as [number, number, number, number][]) {
      const line = box(len, 0.008, 0.004, std(0x2b3436, { roughness: 0.4 }))
      line.position.set(cx + x, (sill + head) / 2 + y, z1 + 0.045)
      line.rotation.z = rot
      group.add(line)
      cracks.push(line)
    }
    const paneLit = new THREE.Mesh(
      new THREE.PlaneGeometry(wf - 0.08, head - sill - 0.08),
      new THREE.MeshStandardMaterial({
        color: 0x2a2a24,
        emissive: C.accent,
        emissiveIntensity: 0.5,
        roughness: 0.7,
      }),
    )
    paneLit.position.set(cx, (sill + head) / 2, z1 + 0.03)
    paneLit.visible = false
    group.add(paneLit)

    parts.windowpane = { broken: cracks, fixed: [paneLit] }

    // the front door, hinged on the left side of its opening
    const doorPivot = new THREE.Group()
    doorPivot.position.set(HOUSE.doorX - HOUSE.doorW / 2, HOUSE.floor + HOUSE.doorH, z1)
    const doorPanel = box(HOUSE.doorW - 0.03, HOUSE.doorH - 0.03, 0.045, MAT.plankDark)
    doorPanel.position.set((HOUSE.doorW - 0.03) / 2, -(HOUSE.doorH - 0.03) / 2, 0)
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), MAT.accent)
    knob.position.set(HOUSE.doorW - 0.1, -0.55, 0.04)
    doorPivot.add(doorPanel, knob)
    group.add(doorPivot)
    doorPivotRef = doorPivot
    parts.doorhinge = { broken: [], fixed: [] }
    // the hinge pin shows once it is set
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.09, 8), MAT.accent)
    pin.position.set(HOUSE.doorX - HOUSE.doorW / 2 + 0.02, HOUSE.floor + 0.22, z1 + 0.03)
    pin.rotation.x = Math.PI / 2
    pin.visible = false
    group.add(pin)
    parts.doorhinge.fixed.push(pin)

    // the wall between kitchen and workshop, with a way through at the front
    wallZ(group, z0, -0.55, split, MAT.renderDark)
    // the wall between the front rooms and the bunk room, with two ways through
    wallX(group, x0, -0.95, backSplit, MAT.renderDark)
    wallX(group, -0.38, 0.5, backSplit, MAT.renderDark)
    wallX(group, 1.12, x1, backSplit, MAT.renderDark)

    // ---- the roof: two slopes, a ridge cap, eaves and a gable at each end --
    const wallTop = HOUSE.floor + HOUSE.height
    const ridgeZ = (z0 + z1) / 2
    const halfRun = (z1 - z0) / 2 + 0.34
    const rise = 0.62
    const eaveY = wallTop + 0.04
    const ridgeY = eaveY + rise
    const slopeLen = Math.hypot(halfRun, rise)
    const slopeAngle = Math.atan2(rise, halfRun)
    const roofW = x1 - x0 + 0.52

    for (const s of [-1, 1]) {
      const midZ = ridgeZ + (s * halfRun) / 2
      const midY = (eaveY + ridgeY) / 2
      const slab = box(roofW, 0.05, slopeLen, OUT.roof)
      slab.position.set(0, midY, midZ)
      // a turn about x drops the far end, and the far end is the eave
      slab.rotation.x = s * slopeAngle
      group.add(slab)

      // the seams of the tin, so the roof is not one flat sheet
      for (const i of [-1, 0, 1]) {
        const seam = box(0.016, 0.012, slopeLen - 0.08, OUT.roofEdge)
        seam.position.set(i * (roofW / 3.1), midY + 0.031, midZ)
        seam.rotation.x = s * slopeAngle
        group.add(seam)
      }

      // the eave: a fascia board, and the rafter tails that hold it up
      const eaveZ = ridgeZ + s * halfRun
      const fascia = box(roofW, 0.085, 0.028, OUT.roofEdge)
      fascia.position.set(0, eaveY - 0.02, eaveZ)
      group.add(fascia)
      for (let i = 0; i < 6; i++) {
        const tail = box(0.04, 0.055, 0.2, OUT.trim)
        tail.position.set(x0 + 0.12 + i * ((x1 - x0 - 0.24) / 5), eaveY - 0.075, eaveZ - s * 0.11)
        group.add(tail)
      }
      // moss along the low edge
      for (let i = 0; i < 2; i++) {
        const patch = box(0.26, 0.018, 0.12, OUT.moss)
        patch.position.set(-0.72 + i * 0.95, eaveY + 0.05, eaveZ - s * 0.15)
        group.add(patch)
      }
    }

    const ridgeCap = box(roofW + 0.04, 0.055, 0.16, OUT.roofEdge)
    ridgeCap.position.set(0, ridgeY + 0.02, ridgeZ)
    group.add(ridgeCap)
    const ridgeTop = box(roofW + 0.02, 0.035, 0.09, OUT.trim)
    ridgeTop.position.set(0, ridgeY + 0.06, ridgeZ)
    group.add(ridgeTop)

    // the gable at each end: the triangle of wall the roof sits on
    const gableW = z1 - z0
    for (const gx of [x0, x1]) {
      const shape = new THREE.Shape()
      shape.moveTo(-gableW / 2, 0)
      shape.lineTo(gableW / 2, 0)
      shape.lineTo(0, rise)
      shape.closePath()
      const gable = new THREE.Mesh(
        new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false }),
        OUT.siding,
      )
      gable.rotation.y = -Math.PI / 2
      gable.position.set(gx < 0 ? gx + 0.08 : gx, wallTop, ridgeZ)
      group.add(gable)
    }

    // the chimney, up through the back slope, with a cap and a pot
    const chimX = 0.78
    const chimZ = ridgeZ - 0.62
    const shaft = box(0.24, 1.18, 0.24, MAT.stone)
    shaft.position.set(chimX, wallTop + 0.5, chimZ)
    group.add(shaft)
    const band = box(0.28, 0.05, 0.28, OUT.trim)
    band.position.set(chimX, wallTop + 0.72, chimZ)
    group.add(band)
    const cap = box(0.32, 0.06, 0.32, MAT.stone)
    cap.position.set(chimX, wallTop + 1.12, chimZ)
    group.add(cap)
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.17, 8), MAT.iron)
    pot.position.set(chimX, wallTop + 1.22, chimZ)
    group.add(pot)
    const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.095, 0.04, 8), MAT.tin)
    potLid.position.set(chimX, wallTop + 1.33, chimZ)
    group.add(potLid)

    // and a small vent on the front slope
    const vent = box(0.16, 0.1, 0.16, MAT.tin)
    vent.position.set(-0.62, eaveY + 0.36, ridgeZ + 0.6)
    group.add(vent)
    const ventCap = box(0.22, 0.03, 0.22, MAT.iron)
    ventCap.position.set(-0.62, eaveY + 0.43, ridgeZ + 0.6)
    group.add(ventCap)
    const stack = box(0.5, 0.16, 0.34, MAT.plank)
    stack.position.set(-0.95, HOUSE.floor + 0.08, -0.35)
    stack.rotation.y = 0.2
    group.add(stack)
  }

  // ---- the outside: boards with a gap, trim, the door, a second window ----
  {
    const { x0, x1, z0, z1 } = HOUSE
    const BOARD = 0.13
    const GAP = 0.024
    const PITCH = BOARD + GAP
    const rows = 10
    const skirtY = HOUSE.floor + 0.02

    const boardX = (w: number, x: number, y: number, z: number, mat: THREE.Material = OUT.siding) => {
      const b = box(w, BOARD, 0.024, mat)
      b.position.set(x, y, z)
      group.add(b)
    }
    const boardZ = (len: number, x: number, y: number, z: number) => {
      const b = box(0.024, BOARD, len, OUT.siding)
      b.position.set(x, y, z)
      group.add(b)
    }

    // the back, and the two ends
    for (let i = 0; i < rows; i++) {
      const y = HOUSE.floor + 0.07 + i * PITCH
      boardX(x1 - x0, 0, y, z0 - 0.062)
      boardZ(z1 - z0, x0 - 0.062, y, (z0 + z1) / 2)
      boardZ(z1 - z0, x1 + 0.062, y, (z0 + z1) / 2)
    }

    // the front, in three pieces, with the window band left open
    const pieces: [number, number, boolean][] = [
      [x0, -1.16, true],
      [-0.3, 0.24, false],
      [0.86, x1, false],
    ]
    for (let i = 0; i < rows; i++) {
      const y = HOUSE.floor + 0.07 + i * PITCH
      for (const [a, b, overWindow] of pieces) {
        if (overWindow && y > HOUSE.floor + 0.3 && y < HOUSE.floor + 0.98) continue
        boardX(b - a, (a + b) / 2, y, z1 + 0.062)
      }
    }

    // a corner post at each corner, and a sill board all the way round
    for (const cx of [x0 - 0.03, x1 + 0.03]) {
      for (const cz of [z0 - 0.03, z1 + 0.03]) {
        const post = box(0.07, HOUSE.height + 0.02, 0.07, OUT.trim)
        post.position.set(cx, HOUSE.floor + HOUSE.height / 2, cz)
        group.add(post)
      }
    }
    for (const [w, d, x, z] of [
      [x1 - x0 + 0.14, 0.05, 0, z0 - 0.07],
      [x1 - x0 + 0.14, 0.05, 0, z1 + 0.07],
      [0.05, z1 - z0 + 0.14, x0 - 0.07, (z0 + z1) / 2],
      [0.05, z1 - z0 + 0.14, x1 + 0.07, (z0 + z1) / 2],
    ] as [number, number, number, number][]) {
      const sillBoard = box(w, 0.06, d, OUT.trim)
      sillBoard.position.set(x, skirtY, z)
      group.add(sillBoard)
    }

    // the door frame, its threshold, and the step in front of it
    const jambX = HOUSE.doorW / 2 + 0.045
    for (const s of [-1, 1]) {
      const jamb = box(0.09, HOUSE.doorH + 0.12, 0.1, OUT.trim)
      jamb.position.set(HOUSE.doorX + s * jambX, HOUSE.floor + (HOUSE.doorH + 0.12) / 2, z1 + 0.03)
      group.add(jamb)
    }
    const doorHead = box(HOUSE.doorW + 0.28, 0.09, 0.1, OUT.trim)
    doorHead.position.set(HOUSE.doorX, HOUSE.floor + HOUSE.doorH + 0.16, z1 + 0.03)
    group.add(doorHead)
    const threshold = box(HOUSE.doorW + 0.3, 0.05, 0.24, MAT.stone)
    threshold.position.set(HOUSE.doorX, HOUSE.floor, z1 + 0.1)
    group.add(threshold)
    for (const y of [0.18, 0.06]) {
      const nosing = box(0.76, 0.03, 0.05, OUT.trim)
      nosing.position.set(HOUSE.doorX, y + 0.045, HOUSE.porchZ + 0.12 + (y < 0.1 ? 0.24 : 0) + 0.12)
      group.add(nosing)
    }

    // the plank seams on the door itself, and a plate round the handle
    if (doorPivotRef) {
      for (let i = 1; i < 4; i++) {
        const seam = box(0.012, HOUSE.doorH - 0.14, 0.006, MAT.beam)
        seam.position.set((HOUSE.doorW * i) / 4 - 0.01, -(HOUSE.doorH - 0.03) / 2, 0.027)
        doorPivotRef.add(seam)
      }
      const plate = box(0.055, 0.1, 0.01, MAT.iron)
      plate.position.set(HOUSE.doorW - 0.11, -0.55, 0.028)
      doorPivotRef.add(plate)
    }

    // a second window, on the end wall, with its own frame, sill and warm glass
    {
      const wz = -0.62
      const wy = HOUSE.floor + 0.84
      const ww = 0.62
      const wh = 0.54
      const frames: [number, number, number, number][] = [
        [ww + 0.1, 0.055, 0, wh / 2 + 0.028],
        [ww + 0.1, 0.055, 0, -wh / 2 - 0.028],
        [0.055, wh, -ww / 2 - 0.028, 0],
        [0.055, wh, ww / 2 + 0.028, 0],
        [0.04, wh, 0, 0],
      ]
      for (const [dz, dy, ox, oy] of frames) {
        const bar = box(0.075, dy, dz, OUT.trim)
        bar.position.set(x0 - 0.075, wy + oy, wz + ox)
        group.add(bar)
      }
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww - 0.06, wh - 0.06), OUT.warmGlass)
      pane.rotation.y = -Math.PI / 2
      pane.position.set(x0 - 0.062, wy, wz)
      group.add(pane)
      const windowSill = box(0.16, 0.05, ww + 0.2, OUT.trim)
      windowSill.position.set(x0 - 0.09, wy - wh / 2 - 0.03, wz)
      group.add(windowSill)
    }

    // the front window, given a sill and casings that stand proud of the boards
    {
      const wcx = -0.73
      const wsill = HOUSE.floor + 0.4
      const whead = HOUSE.floor + 0.92
      const casing: [number, number, number, number][] = [
        [0.92, 0.055, wcx, wsill - 0.035],
        [0.92, 0.055, wcx, whead + 0.035],
        [0.055, whead - wsill + 0.11, wcx - 0.44, (wsill + whead) / 2],
        [0.055, whead - wsill + 0.11, wcx + 0.44, (wsill + whead) / 2],
      ]
      for (const [w, h, x, y] of casing) {
        const bar = box(w, h, 0.09, OUT.trim)
        bar.position.set(x, y, z1 + 0.072)
        group.add(bar)
      }
    }

    // a porch light beside the door: a bracket, a shade, and a little light
    {
      const lx = HOUSE.doorX + HOUSE.doorW / 2 + 0.24
      const ly = HOUSE.floor + 1.22
      const bracket = box(0.05, 0.05, 0.12, MAT.iron)
      bracket.position.set(lx, ly + 0.06, z1 + 0.06)
      group.add(bracket)
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.1, 0.11, 10, 1, true), OUT.shade)
      shade.position.set(lx, ly, z1 + 0.14)
      group.add(shade)
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), glowMat())
      lamp.position.set(lx, ly - 0.035, z1 + 0.14)
      group.add(lamp)
      const outsideLight = new THREE.PointLight(0xffb277, 0.45, 2.6, 2)
      outsideLight.position.set(lx, ly - 0.06, z1 + 0.18)
      lights.push(outsideLight)
      group.add(outsideLight)
    }

    // a little weather: one board swung out, a stain under the eave, a loose plank
    const loose = box(0.66, BOARD, 0.024, OUT.sidingWorn)
    loose.position.set(-0.62, HOUSE.floor + 0.48, z1 + 0.076)
    loose.rotation.z = 0.045
    group.add(loose)
    const stain = box(0.44, 0.34, 0.008, OUT.stain)
    stain.position.set(-0.02, HOUSE.floor + 1.34, z1 + 0.078)
    group.add(stain)
    const drip = box(0.05, 0.46, 0.008, OUT.stain)
    drip.position.set(-0.12, HOUSE.floor + 1.06, z1 + 0.078)
    group.add(drip)
    const porchLoose = box(0.42, 0.02, 0.28, MAT.plank)
    porchLoose.position.set(-0.72, HOUSE.porchY + 0.012, (z1 + HOUSE.porchZ) / 2)
    porchLoose.rotation.y = 0.16
    group.add(porchLoose)
    for (let i = 1; i < 5; i++) {
      const seam = box(HOUSE.x1 - HOUSE.x0 + 0.2, 0.004, 0.012, MAT.plankDark)
      seam.position.set(0, HOUSE.porchY + 0.004, z1 + 0.06 + i * 0.14)
      group.add(seam)
    }
  }

  // porch rail, and its joint
  const postPivot = new THREE.Group()
  {
    const zr = HOUSE.porchZ
    postPivot.position.set(-1.2, HOUSE.porchY, zr)
    const post = box(0.075, 0.78, 0.075, MAT.beam)
    post.position.y = 0.39
    postPivot.add(post)
    group.add(postPivot)

    const postR = box(0.075, 0.78, 0.075, MAT.beam)
    postR.position.set(1.15, HOUSE.porchY + 0.39, zr)
    group.add(postR)

    const railA = box(0.95, 0.06, 0.05, MAT.beam)
    railA.position.set(-0.72, HOUSE.porchY + 0.74, zr)
    group.add(railA)
    const railB = box(0.28, 0.06, 0.05, MAT.beam)
    railB.position.set(1.0, HOUSE.porchY + 0.74, zr)
    group.add(railB)
    const mid = box(0.95, 0.04, 0.04, MAT.beam)
    mid.position.set(-0.72, HOUSE.porchY + 0.42, zr)
    group.add(mid)

    // broken the post leans away from the rail and the brace is missing;
    // both are set in apply(), which knows the state
    const brace = box(0.5, 0.05, 0.05, MAT.beam)
    brace.position.set(-1.42, HOUSE.porchY + 0.5, zr)
    brace.rotation.z = 0.6
    brace.visible = false
    group.add(brace)
    parts.porchjoint = { broken: [], fixed: [brace] }
  }

  // kitchen
  {
    const counter = box(0.9, 0.06, 0.44, MAT.plank)
    counter.position.set(-0.8, HOUSE.floor + 0.82, -0.32)
    group.add(counter)
    for (const x of [-1.18, -0.42]) {
      const leg = box(0.06, 0.8, 0.36, MAT.plankDark)
      leg.position.set(x, HOUSE.floor + 0.4, -0.32)
      group.add(leg)
    }
    const basin = box(0.36, 0.1, 0.28, MAT.iron)
    basin.position.set(-0.62, HOUSE.floor + 0.8, -0.32)
    group.add(basin)
    const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 7), MAT.iron)
    tap.position.set(-0.62, HOUSE.floor + 0.93, -0.42)
    group.add(tap)

    // a shelf with a few tins
    const shelf = box(0.7, 0.04, 0.2, MAT.plank)
    shelf.position.set(-0.1, HOUSE.floor + 0.95, -0.75)
    shelf.rotation.y = 0
    group.add(shelf)
    for (const x of [-0.3, -0.1, 0.1]) {
      const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8), MAT.tin)
      tin.position.set(x, HOUSE.floor + 1.02, -0.75)
      group.add(tin)
    }

    // the wire ends at the kitchen wall
    const jbox = box(0.13, 0.16, 0.03, MAT.iron)
    jbox.position.set(0.0, HOUSE.floor + 0.98, -0.3)
    group.add(jbox)
    const wires: THREE.Object3D[] = []
    for (const [z, len, rot] of [
      [-0.28, 0.2, 0.1],
      [-0.32, 0.15, -0.2],
    ] as [number, number, number][]) {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, len, 5), std(0x6b3a2c, { metalness: 0.4 }))
      wire.position.set(-0.045, HOUSE.floor + 0.86 - len / 2, z)
      wire.rotation.z = rot
      group.add(wire)
      wires.push(wire)
    }
    const sleeve = box(0.11, 0.24, 0.05, std(0x2c3234, { roughness: 0.9 }))
    sleeve.position.set(-0.045, HOUSE.floor + 0.83, -0.3)
    sleeve.visible = false
    group.add(sleeve)
    const wallLamp = box(0.12, 0.1, 0.06, glowMat())
    wallLamp.position.set(-0.02, HOUSE.floor + 1.2, -0.3)
    wallLamp.visible = false
    group.add(wallLamp)
    parts.wireends = { broken: wires, fixed: [sleeve, wallLamp] }

    const kitchenLight = new THREE.PointLight(0xffc08a, 0.6, 3.2, 2)
    kitchenLight.position.set(-0.7, HOUSE.floor + 1.15, -0.5)
    lights.push(kitchenLight)
    group.add(kitchenLight)
  }

  // workshop
  {
    // the workbench, along the east wall
    const top = box(0.52, 0.07, 1.0, MAT.plank)
    top.position.set(0.95, HOUSE.floor + 0.86, -0.55)
    group.add(top)

    const legA = box(0.06, 0.83, 0.06, MAT.plankDark)
    legA.position.set(0.74, HOUSE.floor + 0.42, -0.12)
    const legB = legA.clone()
    legB.position.set(1.16, HOUSE.floor + 0.42, -0.12)
    const legC = legA.clone()
    legC.position.set(0.74, HOUSE.floor + 0.42, -1.0)
    const legD = legA.clone()
    legD.position.set(1.16, HOUSE.floor + 0.42, -1.0)
    group.add(legA, legB, legC, legD)

    // a drawer, and the tool wall above the bench
    const drawer = box(0.44, 0.16, 0.5, MAT.plankDark)
    drawer.position.set(0.95, HOUSE.floor + 0.72, -0.55)
    group.add(drawer)

    const board = box(0.06, 0.5, 0.9, std(0x3e4642, { roughness: 0.95 }))
    board.position.set(1.24, HOUSE.floor + 1.28, -0.55)
    group.add(board)
    for (let i = 0; i < 4; i++) {
      const tool = box(0.02, 0.16, 0.03, MAT.iron)
      tool.position.set(1.2, HOUSE.floor + 1.36, -0.9 + i * 0.12)
      group.add(tool)
    }

    // the loose screw: the near leg leans, and the screw lies on the floor
    const leanLeg = new THREE.Group()
    leanLeg.position.set(0.74, HOUSE.floor + 0.83, -0.12)
    const realLeg = box(0.06, 0.83, 0.06, MAT.plankDark)
    realLeg.position.y = -0.42
    leanLeg.add(realLeg)
    group.add(leanLeg)
    legA.visible = false
    parts.benchscrew = { broken: [leanLeg], fixed: [legA] }

    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 6), MAT.accent)
    screw.position.set(0.62, HOUSE.floor + 0.02, -0.22)
    screw.rotation.z = Math.PI / 2
    group.add(screw)
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 8), MAT.accent)
    head.position.set(0.74, HOUSE.floor + 0.84, -0.12)
    head.rotation.z = Math.PI / 2
    head.visible = false
    group.add(head)
    parts.benchscrew.broken.push(screw)
    parts.benchscrew.fixed.push(head)

    const shopLight = new THREE.PointLight(0xffc08a, 0.55, 3.0, 2)
    shopLight.position.set(0.8, HOUSE.floor + 1.2, -0.5)
    lights.push(shopLight)
    group.add(shopLight)
  }

  // bunk room
  {
    const frame = box(0.62, 0.12, 1.0, MAT.plankDark)
    frame.position.set(-0.9, HOUSE.floor + 0.28, -1.65)
    group.add(frame)
    for (const [dx, dz] of [
      [-0.28, -0.45],
      [0.28, -0.45],
      [-0.28, 0.45],
      [0.28, 0.45],
    ] as [number, number][]) {
      const leg = box(0.05, 0.28, 0.05, MAT.beam)
      leg.position.set(-0.9 + dx, HOUSE.floor + 0.14, -1.65 + dz)
      group.add(leg)
    }
    const mattress = box(0.56, 0.13, 0.92, MAT.cloth)
    mattress.position.set(-0.9, HOUSE.floor + 0.4, -1.65)
    group.add(mattress)
    const pillow = box(0.3, 0.1, 0.2, std(0xa39b8b, { roughness: 1 }))
    pillow.position.set(-0.9, HOUSE.floor + 0.5, -1.98)
    group.add(pillow)
    const blanket = box(0.58, 0.05, 0.42, std(0x5b6a66, { roughness: 1 }))
    blanket.position.set(-0.9, HOUSE.floor + 0.47, -1.5)
    group.add(blanket)

    const chest = box(0.44, 0.34, 0.3, MAT.plank)
    chest.position.set(0.95, HOUSE.floor + 0.17, -1.9)
    chest.rotation.y = -0.1
    group.add(chest)

    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.03, 10), MAT.iron)
    lampBase.position.set(0.15, HOUSE.floor + 0.42, -1.95)
    group.add(lampBase)
    const lampGlow = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), glowMat())
    lampGlow.position.set(0.15, HOUSE.floor + 0.5, -1.95)
    group.add(lampGlow)
    const bunkLight = new THREE.PointLight(0xffb277, 0.5, 2.6, 2)
    bunkLight.position.set(0.15, HOUSE.floor + 0.55, -1.95)
    lights.push(bunkLight)
    group.add(bunkLight)
    // a small table for the lamp
    const table = box(0.36, 0.04, 0.3, MAT.plank)
    table.position.set(0.15, HOUSE.floor + 0.4, -1.95)
    group.add(table)
    const tleg = box(0.05, 0.4, 0.05, MAT.plankDark)
    tleg.position.set(0.15, HOUSE.floor + 0.2, -1.95)
    group.add(tleg)
  }

  // the small, lived-in things: curtains, plants, a kettle, a bulb over the porch
  {
    const cloth = (color: number) => std(color, { roughness: 1 })

    // curtains at the kitchen window, on a rod
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.98, 6), MAT.iron)
    rod.rotation.z = Math.PI / 2
    rod.position.set(-0.73, HOUSE.floor + 1.0, HOUSE.z1 - 0.09)
    group.add(rod)
    for (const x of [-1.11, -0.35]) {
      const curtain = box(0.17, 0.5, 0.03, cloth(0xb0805f))
      curtain.position.set(x, HOUSE.floor + 0.73, HOUSE.z1 - 0.11)
      curtain.rotation.z = x < -0.7 ? 0.04 : -0.04
      group.add(curtain)
    }

    // a plant in a pot, in three places
    const plant = (x: number, z: number, y: number, s: number) => {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07 * s, 0.055 * s, 0.1 * s, 8),
        cloth(0x8a6b53),
      )
      pot.position.set(x, y + 0.05 * s, z)
      group.add(pot)
      for (let i = 0; i < 5; i++) {
        const leaf = box(0.02 * s, 0.16 * s, 0.05 * s, cloth(i % 2 ? 0x5f7d5c : 0x6f8f68))
        leaf.position.set(
          x + (i - 2) * 0.025 * s,
          y + (0.13 + i * 0.006) * s,
          z + (i % 2 ? 0.02 : -0.02) * s,
        )
        leaf.rotation.z = (i - 2) * 0.16
        group.add(leaf)
      }
    }
    plant(-0.95, HOUSE.porchZ - 0.16, HOUSE.porchY, 1.2)
    plant(-1.14, -0.62, HOUSE.floor, 1)
    plant(0.5, -1.92, HOUSE.floor, 0.9)

    // a kettle and a mug on the kitchen counter
    const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), MAT.iron)
    kettle.position.set(-1.03, HOUSE.floor + 0.9, -0.34)
    group.add(kettle)
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.09, 6), MAT.iron)
    spout.position.set(-0.97, HOUSE.floor + 0.93, -0.34)
    spout.rotation.z = -0.9
    group.add(spout)
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.06, 8), cloth(0xcfc2ab))
    mug.position.set(-0.5, HOUSE.floor + 0.88, -0.3)
    group.add(mug)

    // a rug in the bunk room, a book on the chest
    const rug = box(0.6, 0.006, 0.88, cloth(0x7d5f56))
    rug.position.set(-0.12, HOUSE.floor + 0.006, -1.5)
    group.add(rug)
    const book = box(0.13, 0.03, 0.18, cloth(0x8c7a4f))
    book.position.set(0.93, HOUSE.floor + 0.37, -1.86)
    book.rotation.y = 0.24
    group.add(book)

    // a coat on a hook beside the door
    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 5), MAT.iron)
    hook.rotation.x = Math.PI / 2
    hook.position.set(0.15, HOUSE.floor + 1.08, HOUSE.z1 - 0.05)
    group.add(hook)
    const coat = box(0.22, 0.36, 0.09, cloth(0x4d5a63))
    coat.position.set(0.15, HOUSE.floor + 0.86, HOUSE.z1 - 0.12)
    group.add(coat)

    // one warm bulb over the porch
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 4), MAT.iron)
    cord.position.set(0, HOUSE.porchY + 1.42, HOUSE.porchZ - 0.06)
    group.add(cord)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), glowMat())
    bulb.position.set(0, HOUSE.porchY + 1.3, HOUSE.porchZ - 0.06)
    group.add(bulb)
    const porchLight = new THREE.PointLight(0xffb98a, 0.5, 2.8, 2)
    porchLight.position.set(0, HOUSE.porchY + 1.26, HOUSE.porchZ - 0.06)
    lights.push(porchLight)
    group.add(porchLight)
  }

  // the downpipe on the east wall
  {
    const x = HOUSE.x1 + 0.09
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.9, 10), MAT.tin)
    upper.position.set(x, HOUSE.floor + 1.05, -0.35)
    group.add(upper)
    const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 10), MAT.tin)
    elbow.position.set(x, HOUSE.floor + 1.6, -0.2)
    elbow.rotation.x = -0.7
    group.add(elbow)

    const brokenLow = new THREE.Group()
    brokenLow.position.set(x + 0.06, HOUSE.floor + 0.06, -0.32)
    const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 10), MAT.tin)
    piece.position.y = 0.31
    brokenLow.add(piece)
    brokenLow.rotation.z = 0.28
    group.add(brokenLow)

    const fixedLow = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 10), MAT.tin)
    fixedLow.position.set(x, HOUSE.floor + 0.37, -0.35)
    fixedLow.visible = false
    group.add(fixedLow)
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 10), MAT.accent)
    collar.position.set(x, HOUSE.floor + 0.66, -0.35)
    collar.visible = false
    group.add(collar)

    parts.downpipe = { broken: [brokenLow], fixed: [fixedLow, collar] }
  }

  const porchBrace = parts.porchjoint.fixed[0] as THREE.Object3D

  let shown = ''

  const apply = (fixed: Record<string, boolean>) => {
    const signature = REPAIRS.map((r) => (fixed[r.key] ? '1' : '0')).join('')
    if (signature === shown) return
    shown = signature

    for (const def of REPAIRS) {
      const set = parts[def.key]
      if (!set) continue
      const done = Boolean(fixed[def.key])
      for (const obj of set.broken) obj.visible = !done
      for (const obj of set.fixed) obj.visible = done
    }

    // the door: always open so the doorway is walkable; broken it hangs a
    // little low, fixed it swings square on its hinge
    const doorDone = Boolean(fixed.doorhinge as boolean)
    if (doorPivotRef) {
      doorPivotRef.rotation.z = doorDone ? 0 : -0.08
      doorPivotRef.rotation.y = doorDone ? -1.78 : -1.56
    }

    // the rail post: broken it leans away from the joint
    postPivot.rotation.z = fixed.porchjoint ? 0 : -0.22
    porchBrace.visible = Boolean(fixed.porchjoint)

    // the window: broken it is cracked and dark, fixed it catches the light
    MAT.glass.opacity = fixed.windowpane ? 0.3 : 0.5
  }

  apply({})

  // the shell is the walls, the rafters and the roof: everything that can get
  // between the camera and Rivet when he is inside
  const shellMats = new Set<THREE.Material>([
    MAT.render,
    MAT.renderDark,
    MAT.rafter,
    MAT.tinRoof,
    OUT.roof,
    OUT.roofEdge,
    OUT.trim,
    OUT.siding,
    OUT.sidingWorn,
    OUT.moss,
    OUT.stain,
  ])
  let wallOpacity = 1
  let shellShown: boolean | null = null
  const fadeWalls = (amount: number) => {
    const next = Math.min(1, Math.max(0.14, amount))
    const show = next > 0.3
    if (show !== shellShown) {
      shellShown = show
      group.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (mesh.isMesh && shellMats.has(mesh.material as THREE.Material)) mesh.visible = show
      })
    }
    if (Math.abs(next - wallOpacity) < 0.01) return
    wallOpacity = next
    for (const mat of shellMats) {
      mat.transparent = next < 0.99
      mat.opacity = next
      mat.depthWrite = next > 0.7
    }
  }

  return { group, lights, apply, fadeWalls }
}

export type { RepairKey }

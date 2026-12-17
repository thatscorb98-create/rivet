import * as THREE from 'three'
import { spotOf } from '../shared/zoo'
import type { KeepsakeState } from '../shared/keepsakes'
import {
  ball,
  box,
  cyl,
  DARKWOOD,
  LEAF,
  LEAF2,
  METAL,
  shadowy,
  SOIL,
  STONE,
  std,
  WOOD,
  WOOD2,
} from './make'

/**
 * The landmarks of the park: six real places with their own shapes.
 *
 * Every one is built from the same simple blocks, cones and cylinders as the
 * rest of the yard, so they sit in the same crayon world as the house, the
 * studio and the street. They are placed at their own spot in `shared/zoo.ts`
 * and turned to face the point where Rivet stands to work there.
 */

const glass = () =>
  new THREE.MeshStandardMaterial({
    color: 0xbfe3d2,
    roughness: 0.25,
    metalness: 0.05,
    transparent: true,
    opacity: 0.42,
  })

const waterMat = () => new THREE.MeshStandardMaterial({ color: 0x5f93b8, roughness: 0.15, metalness: 0.35 })

const paper = () => std(0xf2ecdc, 1)

function putAt(g: THREE.Group, key: string): void {
  const spot = spotOf(key)
  g.position.set(spot.x, 0, spot.z)
  // local +z is the front of every landmark, so it looks at the stand point
  g.rotation.y = spot.face + Math.PI
}

/** A little greenhouse with a glass roof, seed trays and a door. */
function makeGreenhouse(): THREE.Group {
  const g = new THREE.Group()
  const base = box(3.3, 0.24, 2.5, STONE())
  base.position.y = 0.12
  g.add(shadowy(base))
  const frame = WOOD()
  for (const x of [-1.55, 0, 1.55]) {
    for (const z of [-1.15, 1.15]) {
      const post = box(0.11, 2.0, 0.11, frame)
      post.position.set(x, 1.14, z)
      g.add(shadowy(post))
    }
  }
  for (const x of [-1.55, 1.55]) {
    for (const y of [0.55, 1.35, 1.95]) {
      const rail = box(0.08, 0.07, 2.3, WOOD2())
      rail.position.set(x, y, 0)
      g.add(shadowy(rail))
    }
  }
  for (const z of [-1.15, 1.15]) {
    const beam = box(3.1, 0.08, 0.08, WOOD2())
    beam.position.set(0, 2.02, z)
    g.add(shadowy(beam))
  }
  // glass walls: the sides and the back, and the door half on the front
  for (const x of [-1.55, 1.55]) {
    const pane = box(0.035, 1.35, 2.1, glass())
    pane.position.set(x, 1.15, 0)
    g.add(pane)
  }
  const back = box(2.9, 1.35, 0.035, glass())
  back.position.set(0, 1.15, -1.15)
  g.add(back)
  for (const x of [-0.97, 0.97]) {
    const front = box(0.98, 1.35, 0.035, glass())
    front.position.set(x, 1.15, 1.15)
    g.add(front)
  }
  // the door frame and its little wooden panel
  for (const x of [-0.42, 0.42]) {
    const jamb = box(0.07, 1.45, 0.08, WOOD())
    jamb.position.set(x, 1.1, 1.18)
    g.add(shadowy(jamb))
  }
  const lintel = box(0.92, 0.07, 0.08, WOOD())
  lintel.position.set(0, 1.82, 1.18)
  g.add(shadowy(lintel))
  const door = box(0.72, 1.3, 0.045, glass())
  door.position.set(0, 1.08, 1.16)
  g.add(door)
  const handle = ball(0.035, METAL(), 6)
  handle.position.set(0.27, 1.05, 1.2)
  g.add(handle)
  // gable roof: two glass slopes and a wooden ridge
  for (const s of [-1, 1]) {
    const slope = box(2.15, 0.06, 2.9, glass())
    slope.position.set(s * 0.94, 2.48, 0)
    slope.rotation.z = s * -0.52
    g.add(slope)
    const rafter = box(2.2, 0.08, 0.09, WOOD())
    rafter.position.set(s * 0.94, 2.46, 1.18)
    rafter.rotation.z = s * -0.52
    g.add(shadowy(rafter))
  }
  const ridge = box(0.1, 0.1, 2.95, WOOD())
  ridge.position.set(0, 3.0, 0)
  g.add(shadowy(ridge))
  for (const z of [-1.15, 1.15]) {
    for (const s of [-1, 1]) {
      const gable = box(1.25, 0.07, 0.08, WOOD2())
      gable.position.set(s * 0.58, 2.48, z)
      gable.rotation.z = s * -0.52
      g.add(shadowy(gable))
    }
  }
  // shelves, trays and the green things coming up inside
  for (const y of [0.76, 1.28]) {
    const shelf = box(2.75, 0.07, 0.52, WOOD())
    shelf.position.set(0, y, -0.65)
    g.add(shadowy(shelf))
    for (let i = 0; i < 4; i++) {
      const tray = box(0.5, 0.1, 0.38, WOOD2())
      tray.position.set(-1.0 + i * 0.66, y + 0.09, -0.65)
      g.add(shadowy(tray))
      const dirt = box(0.43, 0.04, 0.31, SOIL())
      dirt.position.set(0, 0.07, 0)
      tray.add(dirt)
      for (let k = 0; k < 3; k++) {
        const shoot = ball(0.055, k % 2 ? LEAF() : LEAF2(), 6)
        shoot.scale.set(1, 1.35, 1)
        shoot.position.set(-0.14 + k * 0.14, 0.17, -0.08 + (k % 2) * 0.13)
        tray.add(shoot)
      }
    }
  }
  // a pot and a tool by the door
  const pot = cyl(0.2, 0.15, 0.32, std(0xa9643f, 0.95), 10)
  pot.position.set(-1.1, 0.38, 1.02)
  g.add(shadowy(pot))
  const spade = cyl(0.025, 0.025, 1.2, WOOD2(), 6)
  spade.position.set(1.32, 0.8, 1.0)
  g.add(shadowy(spade))
  const blade = box(0.2, 0.3, 0.04, METAL())
  blade.position.set(1.32, 0.22, 1.0)
  g.add(shadowy(blade))
  // a small painted name board over the door
  const sign = box(1.05, 0.24, 0.06, std(0xd9cba8, 1))
  sign.position.set(0, 2.08, 1.22)
  g.add(shadowy(sign))
  putAt(g, 'greenhouse')
  return g
}

/** The workbench corner: a sturdy bench, a vice and a board of tools. */
function makeWorkbench(): THREE.Group {
  const g = new THREE.Group()
  const top = box(2.45, 0.13, 0.95, WOOD2())
  top.position.set(0, 0.88, 0)
  g.add(shadowy(top))
  for (const x of [-1.0, 1.0]) {
    for (const z of [-0.34, 0.34]) {
      const leg = box(0.12, 0.86, 0.12, WOOD())
      leg.position.set(x, 0.43, z)
      g.add(shadowy(leg))
    }
  }
  for (const z of [-0.34, 0.34]) {
    const stretcher = box(2.1, 0.08, 0.08, WOOD())
    stretcher.position.set(0, 0.26, z)
    g.add(shadowy(stretcher))
  }
  const lower = box(2.2, 0.08, 0.62, WOOD2())
  lower.position.set(0, 0.4, 0)
  g.add(shadowy(lower))
  // a plank clamped on the top, with a plane and a saw on it
  const plank = box(1.55, 0.08, 0.3, std(0xc09a6e, 0.92))
  plank.position.set(-0.28, 0.99, 0.05)
  g.add(shadowy(plank))
  const plane = box(0.32, 0.13, 0.12, METAL())
  plane.position.set(-0.55, 1.09, 0.16)
  g.add(shadowy(plane))
  const planeHandle = ball(0.07, WOOD(), 7)
  planeHandle.position.set(-0.55, 1.18, 0.16)
  g.add(shadowy(planeHandle))
  const saw = box(0.62, 0.035, 0.17, std(0xb9c0bc, 0.45, 0.6))
  saw.position.set(0.3, 1.01, -0.22)
  g.add(shadowy(saw))
  const sawGrip = box(0.16, 0.14, 0.08, WOOD())
  sawGrip.position.set(0.62, 1.03, -0.22)
  g.add(shadowy(sawGrip))
  // a vice bolted to the front corner, and a clamp on the other side
  const vice = box(0.28, 0.2, 0.24, METAL())
  vice.position.set(0.98, 0.96, 0.42)
  g.add(shadowy(vice))
  const screw = cyl(0.035, 0.035, 0.34, METAL(), 6)
  screw.rotation.z = Math.PI / 2
  screw.position.set(1.24, 0.96, 0.42)
  g.add(shadowy(screw))
  const screwBar = box(0.04, 0.26, 0.04, METAL())
  screwBar.position.set(1.38, 0.96, 0.42)
  g.add(shadowy(screwBar))
  // the tool board behind the bench
  for (const x of [-1.1, 1.1]) {
    const post = box(0.1, 2.0, 0.1, WOOD())
    post.position.set(x, 1.0, -0.48)
    g.add(shadowy(post))
  }
  const boardBack = box(2.25, 1.05, 0.07, WOOD2())
  boardBack.position.set(0, 1.42, -0.48)
  g.add(shadowy(boardBack))
  const sawBlade = box(0.07, 0.72, 0.03, std(0xb9c0bc, 0.45, 0.6))
  sawBlade.position.set(-0.72, 1.34, -0.42)
  g.add(shadowy(sawBlade))
  const sawHandle = box(0.24, 0.14, 0.05, WOOD())
  sawHandle.position.set(-0.72, 1.76, -0.41)
  g.add(shadowy(sawHandle))
  const hammerShaft = cyl(0.035, 0.035, 0.62, WOOD(), 6)
  hammerShaft.position.set(-0.18, 1.4, -0.42)
  g.add(shadowy(hammerShaft))
  const hammerHead = box(0.3, 0.13, 0.1, METAL())
  hammerHead.position.set(-0.18, 1.7, -0.42)
  g.add(shadowy(hammerHead))
  const wrench = box(0.11, 0.48, 0.035, METAL())
  wrench.position.set(0.42, 1.42, -0.42)
  g.add(shadowy(wrench))
  const clamp = box(0.08, 0.42, 0.04, std(0xa25c3f, 0.85))
  clamp.position.set(0.86, 1.44, -0.42)
  g.add(shadowy(clamp))
  // a short shelf above the tools with a jar of nails
  const shelf = box(2.2, 0.07, 0.24, WOOD())
  shelf.position.set(0, 2.04, -0.58)
  g.add(shadowy(shelf))
  const jar = cyl(0.1, 0.09, 0.24, glass(), 8)
  jar.position.set(-0.72, 2.2, -0.58)
  g.add(jar)
  const jarLid = cyl(0.1, 0.1, 0.04, METAL(), 8)
  jarLid.position.set(-0.72, 2.34, -0.58)
  g.add(shadowy(jarLid))
  putAt(g, 'workbench')
  return g
}

/**
 * The footbridge: a short stream feeds the pond from the bank, and a plank
 * deck crosses that stream on two stone abutments. Local x runs along the
 * stream and local z along the deck, so the water passes under the middle.
 */
function makeFootbridge(): THREE.Group {
  const g = new THREE.Group()
  // the stream runs from inside the pond (local x -2.2) out to the bank (x 2.0)
  const stream = box(4.2, 0.045, 1.06, waterMat())
  stream.position.set(-0.1, 0.028, 0)
  g.add(stream)
  // narrow dark banks along the stream, open where the bridge lands
  for (const s of [-1, 1]) {
    const bank = box(4.0, 0.08, 0.14, STONE())
    bank.position.set(0.85, 0.04, s * 0.6)
    g.add(shadowy(bank))
  }
  for (let i = 0; i < 6; i++) {
    const pebble = ball(0.1 + (i % 3) * 0.025, STONE(), 6)
    pebble.scale.y = 0.45
    pebble.position.set(-0.9 + i * 0.62, 0.07, i % 2 ? 0.38 : -0.36)
    g.add(shadowy(pebble))
  }
  // two stone abutments on the banks carry the joists above the water line
  for (const z of [-0.72, 0.72]) {
    const abutment = box(1.5, 0.46, 0.5, STONE())
    abutment.position.set(0, 0.21, z)
    g.add(shadowy(abutment))
    const cap = box(1.6, 0.08, 0.58, std(0x9f9a88, 0.95))
    cap.position.set(0, 0.45, z)
    g.add(shadowy(cap))
  }
  // deck: nine planks in a small arch, clear of the water below
  for (let i = 0; i < 9; i++) {
    const t = i / 8
    const z = -1.72 + i * 0.43
    const arch = Math.sin(t * Math.PI) * 0.14
    const plank = box(1.26, 0.075, 0.36, i % 2 ? WOOD() : WOOD2())
    plank.position.set(0, 0.52 + arch, z)
    plank.rotation.x = Math.cos(t * Math.PI) * 0.1
    g.add(shadowy(plank))
  }
  for (const x of [-0.48, 0.48]) {
    const joist = box(0.1, 0.12, 3.5, DARKWOOD())
    joist.position.set(x, 0.43, 0)
    g.add(shadowy(joist))
  }
  // rails and posts on both sides
  for (const x of [-0.64, 0.64]) {
    for (const z of [-1.55, -0.5, 0.5, 1.55]) {
      const t = (z + 1.72) / 3.44
      const arch = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 0.14
      const post = box(0.09, 0.82, 0.09, WOOD())
      post.position.set(x, 0.82 + arch, z)
      g.add(shadowy(post))
    }
    const rail = box(0.08, 0.08, 3.35, WOOD2())
    rail.position.set(x, 1.28, 0)
    g.add(shadowy(rail))
    const lowRail = box(0.06, 0.06, 3.35, WOOD2())
    lowRail.position.set(x, 0.92, 0)
    g.add(shadowy(lowRail))
  }
  // two stone landings that meet the grass at each end
  for (const z of [-1.92, 1.92]) {
    const step = box(1.42, 0.18, 0.4, STONE())
    step.position.set(0, 0.12, z)
    g.add(shadowy(step))
  }
  putAt(g, 'footbridge')
  return g
}

/** The park notice board: a roofed board with pinned notices under it. */
function makeParkboard(): THREE.Group {
  const g = new THREE.Group()
  for (const x of [-0.98, 0.98]) {
    const post = box(0.13, 2.15, 0.13, WOOD())
    post.position.set(x, 1.07, 0)
    g.add(shadowy(post))
  }
  const frame = box(2.05, 1.12, 0.09, WOOD2())
  frame.position.set(0, 1.42, 0.02)
  g.add(shadowy(frame))
  const face = box(1.86, 0.94, 0.05, std(0x3f5b4a, 0.92))
  face.position.set(0, 1.42, 0.08)
  g.add(shadowy(face))
  // four notices, each with a coloured heading and pin
  const cards: [number, number, number, number][] = [
    [-0.55, 0.19, 0.46, 0.5],
    [0.03, 0.22, 0.42, 0.42],
    [0.55, 0.13, 0.44, 0.55],
    [-0.02, -0.28, 0.78, 0.28],
  ]
  for (let i = 0; i < cards.length; i++) {
    const [x, y, w, h] = cards[i]
    const card = box(w, h, 0.025, paper())
    card.position.set(x, 1.42 + y, 0.115)
    g.add(shadowy(card))
    const heading = box(w * 0.72, 0.07, 0.02, std([0xb3533d, 0x4f7f8a, 0x9a7a3f, 0x5d7a3f][i], 0.9))
    heading.position.set(x, 1.42 + y + h * 0.25, 0.132)
    g.add(heading)
    for (let k = 0; k < 2; k++) {
      const line = box(w * (k ? 0.58 : 0.78), 0.025, 0.02, std(0x777267, 0.95))
      line.position.set(x - (k ? 0.06 : 0), 1.42 + y - 0.03 - k * 0.09, 0.132)
      g.add(line)
    }
    const pin = ball(0.035, std(0xb3533d, 0.8), 6)
    pin.position.set(x, 1.42 + y + h * 0.39, 0.14)
    g.add(pin)
  }
  // small pitched roof over the notices
  for (const s of [-1, 1]) {
    const roof = box(1.25, 0.07, 0.42, std(0x6b5138, 0.92))
    roof.position.set(s * 0.54, 2.17, 0)
    roof.rotation.z = s * -0.36
    g.add(shadowy(roof))
  }
  const cap = box(0.08, 0.08, 2.2, WOOD())
  cap.position.set(0, 2.28, 0)
  cap.rotation.x = Math.PI / 2
  g.add(shadowy(cap))
  // a small shelf under the notices for the box of pins
  const ledge = box(1.8, 0.06, 0.18, WOOD())
  ledge.position.set(0, 0.84, 0.12)
  g.add(shadowy(ledge))
  const tin = cyl(0.075, 0.07, 0.13, METAL(), 8)
  tin.position.set(0.66, 0.93, 0.12)
  g.add(shadowy(tin))
  putAt(g, 'parkboard')
  return g
}

/** The small jetty at the lake: a plank walk, posts, rope and a tied skiff. */
function makeJetty(): THREE.Group {
  const g = new THREE.Group()
  // the planks go from the shore (+z) out over the water (-z)
  for (let i = 0; i < 8; i++) {
    const plank = box(1.18, 0.075, 0.25, i % 2 ? WOOD() : WOOD2())
    plank.position.set(0, 0.34, 1.0 - i * 0.28)
    g.add(shadowy(plank))
  }
  for (const x of [-0.48, 0.48]) {
    const beam = box(0.1, 0.12, 2.45, DARKWOOD())
    beam.position.set(x, 0.25, -0.02)
    g.add(shadowy(beam))
  }
  for (const x of [-0.56, 0.56]) {
    for (const z of [0.98, 0.1, -0.78]) {
      const post = cyl(0.065, 0.075, 1.05, DARKWOOD(), 7)
      post.position.set(x, 0.52, z)
      g.add(shadowy(post))
    }
  }
  // welcome post at the shore end with a rope coil
  const mooring = cyl(0.08, 0.09, 1.25, WOOD(), 7)
  mooring.position.set(0.56, 0.62, 1.04)
  g.add(shadowy(mooring))
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 6, 12), std(0xcdbf9a, 0.95))
  coil.rotation.x = Math.PI / 2
  coil.position.set(0.56, 0.72, 1.04)
  g.add(shadowy(coil))
  // a rope line along the water side
  for (const x of [-0.56, 0.56]) {
    const rope = cyl(0.022, 0.022, 1.8, std(0xcdbf9a, 0.95), 5)
    rope.rotation.x = Math.PI / 2
    rope.position.set(x, 0.68, 0.08)
    g.add(shadowy(rope))
  }
  // the little skiff tied beside the jetty
  const boat = new THREE.Group()
  const hull = box(0.62, 0.24, 1.45, std(0x7b5a3a, 0.92))
  hull.position.y = 0.13
  boat.add(shadowy(hull))
  for (const s of [-1, 1]) {
    const side = box(0.08, 0.2, 1.45, std(0x6b4b30, 0.92))
    side.position.set(s * 0.32, 0.28, 0)
    boat.add(shadowy(side))
  }
  for (const z of [-0.68, 0.68]) {
    const bow = box(0.46, 0.22, 0.16, std(0x7b5a3a, 0.92))
    bow.position.set(0, 0.18, z)
    bow.rotation.y = 0
    boat.add(shadowy(bow))
  }
  const thwart = box(0.56, 0.06, 0.22, WOOD())
  thwart.position.set(0, 0.27, 0.1)
  boat.add(shadowy(thwart))
  const oar = cyl(0.025, 0.025, 1.7, WOOD2(), 5)
  oar.rotation.z = 1.15
  oar.position.set(0.16, 0.42, 0.1)
  boat.add(shadowy(oar))
  const oarBlade = box(0.2, 0.34, 0.04, WOOD())
  oarBlade.position.set(-0.68, 0.66, 0.1)
  oarBlade.rotation.z = 1.15
  boat.add(shadowy(oarBlade))
  const rope = cyl(0.018, 0.018, 0.5, std(0xcdbf9a, 0.95), 5)
  rope.rotation.z = 0.9
  rope.position.set(-0.42, 0.5, 0.72)
  boat.add(shadowy(rope))
  boat.position.set(-1.0, 0.04, -0.65)
  g.add(boat)
  putAt(g, 'jetty')
  return g
}

/** The fire pit: a ring of stones, old logs, ash and a small warm fire. */
function makeFirepit(): THREE.Group {
  const g = new THREE.Group()
  const ash = cyl(0.66, 0.68, 0.06, std(0x3c3732, 1), 14)
  ash.position.y = 0.04
  g.add(shadowy(ash))
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    const stone = ball(0.19 + (i % 2) * 0.035, STONE(), 7)
    stone.scale.set(1.1, 0.72, 1)
    stone.position.set(Math.cos(a) * 0.78, 0.13, Math.sin(a) * 0.78)
    stone.rotation.y = a
    g.add(shadowy(stone))
  }
  // crossed logs inside the ring
  for (let i = 0; i < 4; i++) {
    const log = cyl(0.07, 0.085, 0.86, i % 2 ? DARKWOOD() : std(0x8a623f, 0.92), 7)
    log.rotation.z = Math.PI / 2
    log.rotation.y = (i / 4) * Math.PI
    log.position.set(0, 0.18 + (i % 2) * 0.08, 0)
    g.add(shadowy(log))
  }
  // the flames are drawn by makeKeepsakes from the real burning state
  // two small log seats squared up north and south of the pit
  for (const s of [-1, 1]) {
    const seatLog = cyl(0.16, 0.18, 1.15, DARKWOOD(), 8)
    seatLog.rotation.z = Math.PI / 2
    seatLog.position.set(0, 0.22, s * 1.25)
    g.add(shadowy(seatLog))
  }
  putAt(g, 'firepit')
  return g
}

export function makeLandmarks(): THREE.Group {
  const g = new THREE.Group()
  g.add(makeGreenhouse())
  g.add(makeWorkbench())
  g.add(makeFootbridge())
  g.add(makeParkboard())
  g.add(makeJetty())
  g.add(makeFirepit())
  return g
}

/**
 * The small keepsakes Rivet makes at the places he visits.
 *
 * Every piece sits in one fixed spot and replaces the old one instead of
 * piling up. The group is rebuilt from the saved keepsake record, so the page
 * shows exactly what the state holds.
 */
export function makeKeepsakes(): { group: THREE.Group; setKeepsakes: (k?: KeepsakeState | null) => void } {
  const group = new THREE.Group()
  const flameMat = (c: number) =>
    new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, roughness: 0.85 })
  const addFlame = (parent: THREE.Group, x: number, y: number, z: number, h: number, c: number) => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.15, h, 7), flameMat(c))
    f.position.set(x, y + h / 2, z)
    parent.add(f)
  }
  const setKeepsakes = (k?: KeepsakeState | null) => {
    for (const child of [...group.children]) group.remove(child)
    const state = k ?? {}

    // workbench shelf: at most three carvings, newest last
    const shelf = state.workbench?.shelf ?? []
    if (shelf.length) {
      const g = new THREE.Group()
      g.position.set(4.5, 0, 3.95)
      shelf.slice(-3).forEach((_piece, i) => {
        const body = box(0.16, 0.2, 0.14, std(i % 2 ? 0xc9a46a : 0xa9643f, 0.95))
        body.position.set(-0.3 + i * 0.3, 2.2, -0.58)
        g.add(shadowy(body))
        const head = ball(0.07, std(0xe7dfcc, 1), 6)
        head.position.set(-0.3 + i * 0.3, 2.34, -0.58)
        g.add(shadowy(head))
      })
      group.add(g)
    }

    // cairn at the loose stones: one fixed spot, at most five stones
    const pieces = state.stones?.pieces ?? []
    if (pieces.length) {
      const g = new THREE.Group()
      g.position.set(-4.0, 0, 7.0)
      pieces.slice(-5).forEach((_, i) => {
        const stone = ball(0.2 - i * 0.018, STONE(), 7)
        stone.scale.y = 0.62
        stone.position.y = 0.12 + i * 0.15
        g.add(shadowy(stone))
      })
      group.add(g)
    }

    // one pinned card or painted pebble on each notice board
    const boardMark = state.board?.mark
    if (boardMark) {
      const g = new THREE.Group()
      g.position.set(9.6, 1.48, 3.58)
      if (boardMark.kind === 'pebble') {
        const pebble = ball(0.11, std(0x7f9fc4, 0.9), 7)
        pebble.scale.set(1.2, 0.8, 0.5)
        g.add(shadowy(pebble))
      } else {
        const card = box(0.4, 0.48, 0.03, std(0xd9b25e, 1))
        g.add(shadowy(card))
        const stripe = box(0.3, 0.07, 0.02, std(0x4f7f8a, 0.95))
        stripe.position.set(0, 0.12, 0.025)
        g.add(stripe)
        const pin = ball(0.045, std(0xb3533d, 0.8), 6)
        pin.position.set(0, 0.2, 0.035)
        g.add(pin)
      }
      group.add(g)
    }
    const parkMark = state.parkboard?.mark
    if (parkMark) {
      const g = new THREE.Group()
      g.position.set(-11.07, 1.42, 4.9)
      g.rotation.y = Math.PI / 2
      if (parkMark.kind === 'pebble') {
        const pebble = ball(0.12, std(0xd9b25e, 0.9), 7)
        pebble.scale.set(1.2, 0.8, 0.5)
        g.add(shadowy(pebble))
      } else {
        const card = box(0.3, 0.38, 0.03, std(0xf2ecdc, 1))
        g.add(shadowy(card))
        const pin = ball(0.035, std(0xb3533d, 0.8), 6)
        pin.position.set(0, 0.14, 0.03)
        g.add(pin)
      }
      group.add(g)
    }

    // leaf boat and skipped-stone rings at the jetty
    const boat = state.jetty?.boat
    if (boat) {
      const g = new THREE.Group()
      g.position.set(9.45, 0.09, 14.85)
      const hull = box(0.5, 0.08, 0.3, std(0x6f9c3f, 0.9))
      g.add(shadowy(hull))
      const sail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 4), std(0xf2ecdc, 1))
      sail.position.y = 0.25
      g.add(shadowy(sail))
      const mast = cyl(0.02, 0.02, 0.42, WOOD2(), 5)
      mast.position.y = 0.26
      g.add(shadowy(mast))
      group.add(g)
    }
    if ((state.jetty?.skips ?? 0) > 0) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 5, 16), std(0xe7f3fa, 0.9))
      ring.rotation.x = Math.PI / 2
      ring.position.set(9.45, 0.075, 14.35)
      group.add(ring)
    }

    // one woven mat at the reeds
    if (state.reeds?.woven) {
      const mat = box(0.55, 0.05, 0.38, std(0xc9a46a, 0.95))
      mat.position.set(8.5, 0.06, 11.85)
      group.add(shadowy(mat))
      for (const dx of [-0.16, 0, 0.16]) {
        const weave = box(0.04, 0.02, 0.34, std(0x8a623f, 0.95))
        weave.position.set(8.5 + dx, 0.09, 11.85)
        group.add(shadowy(weave))
      }
    }

    // one swing or bird feeder on the big tree
    const hang = state.tree?.hang
    if (hang) {
      const g = new THREE.Group()
      g.position.set(-14.3, 0, 4.15)
      if (hang.kind === 'swing') {
        for (const dx of [-0.26, 0.26]) {
          const rope = cyl(0.026, 0.026, 1.55, std(0xcdbf9a, 0.95), 5)
          rope.position.set(dx, 1.4, 0)
          g.add(shadowy(rope))
        }
        const seat = box(0.72, 0.09, 0.3, std(0xc9a46a, 0.95))
        seat.position.set(0, 0.62, 0)
        g.add(shadowy(seat))
        const bar = box(0.56, 0.06, 0.06, WOOD2())
        bar.position.set(0, 1.9, 0)
        g.add(shadowy(bar))
      } else {
        const rope = cyl(0.018, 0.018, 0.5, std(0xcdbf9a, 0.95), 5)
        rope.position.set(0, 1.85, 0)
        g.add(shadowy(rope))
        const tray = box(0.42, 0.08, 0.42, WOOD2())
        tray.position.set(0, 1.56, 0)
        g.add(shadowy(tray))
        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.2, 4), std(0x6b5138, 0.92))
        roof.position.set(0, 1.82, 0)
        roof.rotation.y = Math.PI / 4
        g.add(shadowy(roof))
      }
      group.add(g)
    }

    // fire pit: flames when burning, and one neat kindling bundle when tended
    const burning = state.firepit?.burning ?? true
    if (burning) {
      const g = new THREE.Group()
      g.position.set(13.55, 0, 4.0)
      addFlame(g, 0, 0.3, 0, 0.52, 0xf08a3e)
      addFlame(g, -0.17, 0.3, 0.07, 0.36, 0xe8b447)
      addFlame(g, 0.15, 0.3, -0.06, 0.34, 0xe0613d)
      group.add(g)
    }
    if ((state.firepit?.tended ?? 0) > 0) {
      const g = new THREE.Group()
      g.position.set(12.65, 0, 3.6)
      for (let i = 0; i < 3; i++) {
        const log = cyl(0.06, 0.075, 0.72, i % 2 ? DARKWOOD() : std(0x8a623f, 0.92), 6)
        log.rotation.z = Math.PI / 2
        log.position.set(0, 0.09 + i * 0.11, 0)
        g.add(shadowy(log))
      }
      group.add(g)
    }

    // rings touched into the water under the tree by the pond
    if ((state.pondtree?.ripples ?? 0) > 0) {
      const g = new THREE.Group()
      g.position.set(10.3, 0.07, 13.2)
      for (let i = 0; i < Math.min(3, state.pondtree?.ripples ?? 0); i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2 + i * 0.16, 0.02, 5, 18), std(0xe7f3fa, 0.9))
        ring.rotation.x = Math.PI / 2
        ring.position.y = 0.01
        g.add(ring)
      }
      group.add(g)
    }

    // one neat leaf pile at the edge of the flat stone path
    if ((state.path?.swept ?? 0) > 0) {
      const g = new THREE.Group()
      g.position.set(-6.0, 0, 1.65)
      const pile = ball(0.26, std(0xa66b32, 1), 7)
      pile.scale.y = 0.45
      pile.position.y = 0.12
      g.add(shadowy(pile))
      const leaf = box(0.16, 0.02, 0.1, std(0xc98a3f, 1))
      leaf.position.set(0.08, 0.24, 0.04)
      leaf.rotation.y = 0.4
      g.add(shadowy(leaf))
      group.add(g)
    }
  }
  setKeepsakes(undefined)
  return { group, setKeepsakes }
}

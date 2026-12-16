import * as THREE from 'three'
import { spotOf } from '../shared/zoo'
import { PORCH_CHAIR } from '../shared/rooms'
import { PROP_HOMES, WALKS } from '../shared/layout'
import {
  ball,
  box,
  cyl,
  DARKWOOD,
  GRASS,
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
 * The small things that make the park lived in: benches, lamps, pots, crates,
 * a fence post, stepping stones, reeds, a lamp post, a sign and a laundry line.
 *
 * Each one is real geometry built from the same blocks and colours as the rest
 * of the yard. They stand beside the landmarks where a person walking the page
 * would see them.
 */

const terracotta = () => std(0xa9643f, 0.95)
const clothMat = (c: number) => std(c, 0.96)
const lampGlass = () =>
  new THREE.MeshStandardMaterial({
    color: 0xfff0cf,
    emissive: 0xffcf8a,
    emissiveIntensity: 0.08,
    roughness: 0.4,
  })

/** A wooden bench with a back, placed at x, z and turned by rot. */
function bench(x: number, z: number, rot: number, wide = 1.55): THREE.Group {
  const g = new THREE.Group()
  const seat = box(wide, 0.09, 0.5, WOOD())
  seat.position.y = 0.46
  g.add(shadowy(seat))
  const back = box(wide, 0.4, 0.08, WOOD())
  back.position.set(0, 0.72, -0.23)
  g.add(shadowy(back))
  for (const s of [-1, 1]) {
    const leg = box(0.1, 0.46, 0.44, WOOD2())
    leg.position.set(s * (wide / 2 - 0.14), 0.23, 0)
    g.add(shadowy(leg))
    const backPost = box(0.08, 0.46, 0.08, WOOD2())
    backPost.position.set(s * (wide / 2 - 0.14), 0.66, -0.23)
    g.add(shadowy(backPost))
  }
  g.position.set(x, 0, z)
  g.rotation.y = rot
  return g
}

/** A tall lamp post with a glass lantern and a little cap. */
function lampPost(x: number, z: number, h = 2.2): THREE.Group {
  const g = new THREE.Group()
  const foot = cyl(0.18, 0.22, 0.16, STONE(), 8)
  foot.position.y = 0.08
  g.add(shadowy(foot))
  const post = cyl(0.055, 0.085, h, METAL(), 8)
  post.position.y = h / 2 + 0.1
  g.add(shadowy(post))
  const collar = cyl(0.11, 0.09, 0.08, METAL(), 8)
  collar.position.y = h + 0.12
  g.add(shadowy(collar))
  const glass = box(0.24, 0.3, 0.24, lampGlass())
  glass.position.y = h + 0.33
  g.add(shadowy(glass))
  const cap = cyl(0.2, 0.08, 0.12, METAL(), 8)
  cap.position.y = h + 0.54
  g.add(shadowy(cap))
  g.position.set(x, 0, z)
  return g
}

/** A small lamp on a wooden post, for the paths and the greenhouse side. */
function shortLamp(x: number, z: number, rot: number): THREE.Group {
  const g = new THREE.Group()
  const post = box(0.1, 1.35, 0.1, WOOD2())
  post.position.y = 0.67
  g.add(shadowy(post))
  const arm = box(0.42, 0.07, 0.07, WOOD2())
  arm.position.set(0.18, 1.3, 0)
  g.add(shadowy(arm))
  const glass = box(0.2, 0.24, 0.2, lampGlass())
  glass.position.set(0.38, 1.1, 0)
  g.add(shadowy(glass))
  const top = cyl(0.15, 0.07, 0.09, METAL(), 8)
  top.position.set(0.38, 1.27, 0)
  g.add(shadowy(top))
  g.position.set(x, 0, z)
  g.rotation.y = rot
  return g
}

/** A clay pot with soil and a green shoot or a stick in it. */
function plantPot(x: number, z: number, scale: number, seeded: boolean): THREE.Group {
  const g = new THREE.Group()
  const pot = cyl(0.19 * scale, 0.14 * scale, 0.3 * scale, terracotta(), 10)
  pot.position.y = 0.15 * scale
  g.add(shadowy(pot))
  const rim = cyl(0.21 * scale, 0.21 * scale, 0.055 * scale, std(0xba744b, 0.95), 10)
  rim.position.y = 0.3 * scale
  g.add(shadowy(rim))
  const dirt = cyl(0.16 * scale, 0.16 * scale, 0.03, SOIL(), 9)
  dirt.position.y = 0.315 * scale
  g.add(dirt)
  if (seeded) {
    const stem = cyl(0.014, 0.018, 0.28 * scale, LEAF(), 5)
    stem.position.y = 0.45 * scale
    g.add(shadowy(stem))
    for (const s of [-1, 1]) {
      const leaf = ball(0.08 * scale, s < 0 ? LEAF() : LEAF2(), 6)
      leaf.scale.set(1, 0.45, 0.65)
      leaf.position.set(s * 0.07 * scale, 0.56 * scale, 0)
      g.add(shadowy(leaf))
    }
  }
  g.position.set(x, 0, z)
  return g
}

/** A slatted wooden crate, with a board or a few seeds near it. */
function crate(x: number, z: number, rot: number, w = 0.68, h = 0.48, d = 0.54): THREE.Group {
  const g = new THREE.Group()
  for (const s of [-1, 1]) {
    const side = box(0.05, h, d, WOOD2())
    side.position.set(s * w * 0.48, h / 2, 0)
    g.add(shadowy(side))
    const front = box(w, h * 0.18, 0.04, WOOD())
    front.position.set(0, h * 0.12, s * d * 0.48)
    g.add(shadowy(front))
    const front2 = box(w, h * 0.18, 0.04, WOOD())
    front2.position.set(0, h * 0.62, s * d * 0.48)
    g.add(shadowy(front2))
  }
  for (const s of [-1, 1]) {
    const slat = box(w * 0.94, 0.055, d * 0.96, WOOD2())
    slat.position.set(0, h * (s < 0 ? 0.3 : 0.86), 0)
    g.add(shadowy(slat))
  }
  const bottom = box(w * 0.92, 0.045, d * 0.92, DARKWOOD())
  bottom.position.y = 0.08
  g.add(shadowy(bottom))
  g.position.set(x, 0, z)
  g.rotation.y = rot
  return g
}

/** A single fence post with a brace and a coil of rope: a marker, not a fence. */
export function fencePost(x: number, z: number, rot: number): THREE.Group {
  const g = new THREE.Group()
  const post = box(0.16, 1.15, 0.16, WOOD2())
  post.position.y = 0.575
  g.add(shadowy(post))
  const cap = box(0.22, 0.07, 0.22, WOOD())
  cap.position.y = 1.17
  g.add(shadowy(cap))
  const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 12), std(0xcdbf9a, 0.95))
  ropeCoil.rotation.x = Math.PI / 2
  ropeCoil.position.set(0.0, 0.72, 0.13)
  g.add(shadowy(ropeCoil))
  const brace = box(0.1, 0.85, 0.1, WOOD())
  brace.position.set(0.16, 0.42, -0.06)
  brace.rotation.z = 0.42
  g.add(shadowy(brace))
  g.position.set(x, 0, z)
  g.rotation.y = rot
  return g
}

/** One flat stepping stone, set a little lower than the grass. */
function steppingStone(x: number, z: number, r = 0.34, rot = 0): THREE.Mesh {
  const stone = cyl(r, r * 1.08, 0.055, STONE(), 9)
  stone.position.set(x, 0.035, z)
  stone.scale.z = 0.82
  stone.rotation.y = rot
  return shadowy(stone)
}

/** A clump of tall reeds with brown seed heads, at the pond edge. */
function reedClump(x: number, z: number, n = 4, scale = 1): THREE.Group {
  const g = new THREE.Group()
  for (let i = 0; i < n; i++) {
    const dx = (i - (n - 1) / 2) * 0.09
    const h = (0.85 + (i % 3) * 0.17) * scale
    const stem = cyl(0.018, 0.026, h, i % 2 ? LEAF() : GRASS(), 5)
    stem.position.set(dx, h / 2, (i % 2) * 0.07 * scale)
    stem.rotation.z = (i - (n - 1) / 2) * 0.08
    g.add(shadowy(stem))
    const head = cyl(0.045, 0.05, 0.17 * scale, std(0x6b4a2e, 0.95), 6)
    head.position.set(dx - (i - (n - 1) / 2) * 0.012, h * 0.94 + 0.06, (i % 2) * 0.07 * scale)
    g.add(shadowy(head))
    const leaf = box(0.035, h * 0.6, 0.01, LEAF2())
    leaf.position.set(dx + 0.06, h * 0.36, 0.02)
    leaf.rotation.z = (i - 1) * 0.16
    g.add(shadowy(leaf))
  }
  g.position.set(x, 0, z)
  return g
}

/** A wooden signpost with two arrow boards: one to the pond, one to the park. */
function signpost(x: number, z: number, rot: number): THREE.Group {
  const g = new THREE.Group()
  const post = box(0.1, 1.8, 0.1, WOOD2())
  post.position.y = 0.9
  g.add(shadowy(post))
  const cap = cyl(0.11, 0.08, 0.1, WOOD(), 7)
  cap.position.y = 1.82
  g.add(shadowy(cap))
  const arrow = (
    len: number,
    y: number,
    dir: 1 | -1,
    paint: number,
  ): void => {
    const board = box(len, 0.2, 0.055, std(paint, 0.92))
    board.position.set(dir * (len / 2 + 0.08), y, 0.06)
    g.add(shadowy(board))
    for (const s of [-1, 1]) {
      const tip = box(0.23, 0.055, 0.055, std(paint, 0.92))
      tip.position.set(dir * (len + 0.14), y + s * 0.07, 0.06)
      tip.rotation.z = s * 0.78
      g.add(shadowy(tip))
    }
    const stripe = box(len * 0.48, 0.035, 0.02, std(0xf2ecdc, 1))
    stripe.position.set(dir * (len / 2 + 0.08), y, 0.094)
    g.add(stripe)
  }
  arrow(0.62, 1.38, 1, 0x5d7a3f)
  arrow(0.55, 1.06, -1, 0x4f7f8a)
  const collar = box(0.16, 0.07, 0.16, WOOD())
  collar.position.y = 0.68
  g.add(shadowy(collar))
  g.position.set(x, 0, z)
  g.rotation.y = rot
  return g
}

/** A laundry line between two posts, with four cloths pegged along it. */
function laundryLine(): THREE.Group {
  const g = new THREE.Group()
  // the line stands on the back margin of the house plot, behind the house
  // and clear of the porch view and every walk
  const x1 = 18.9
  const z1 = -11.25
  const x2 = 22.0
  const z2 = -11.25
  const top = 1.92
  for (const [x, z] of [
    [x1, z1],
    [x2, z2],
  ]) {
    const post = box(0.12, 2.1, 0.12, WOOD())
    post.position.set(x, 1.05, z)
    g.add(shadowy(post))
    const cap = box(0.2, 0.07, 0.2, WOOD2())
    cap.position.set(x, 2.12, z)
    g.add(shadowy(cap))
    const foot = box(0.3, 0.12, 0.3, STONE())
    foot.position.set(x, 0.06, z)
    g.add(shadowy(foot))
  }
  // the line itself: one long thin beam between the post tops
  const dx = x2 - x1
  const dz = z2 - z1
  const len = Math.hypot(dx, dz)
  const line = cyl(0.018, 0.018, len, std(0xcdbf9a, 0.95), 5)
  line.rotation.z = Math.PI / 2
  line.rotation.y = -Math.atan2(dz, dx)
  line.position.set((x1 + x2) / 2, top, (z1 + z2) / 2)
  g.add(shadowy(line))
  // four cloths hanging over the line, with pegs at the top
  const cloths: [number, number, number, number][] = [
    [0.15, 0.54, 0.7, 0xe7dfcc],
    [0.34, 0.58, 0.45, 0x7896a5],
    [0.56, 0.48, 0.64, 0xb98776],
    [0.78, 0.6, 0.52, 0xe7dfcc],
  ]
  for (const [t, w, h, colour] of cloths) {
    const x = x1 + dx * t
    const z = z1 + dz * t
    const cloth = box(w, h, 0.035, clothMat(colour))
    cloth.position.set(x, top - h / 2 + 0.02, z + 0.03)
    cloth.rotation.y = -Math.atan2(dz, dx)
    cloth.rotation.z = 0.035
    g.add(shadowy(cloth))
    const peg = box(0.045, 0.1, 0.05, WOOD2())
    peg.position.set(x, top + 0.035, z + 0.045)
    g.add(shadowy(peg))
  }
  return g
}

/** A hanging lantern on the workbench's tool-board corner. */
function benchLantern(): THREE.Group {
  const spot = spotOf('workbench')
  const g = new THREE.Group()
  const arm = box(0.07, 0.07, 0.5, WOOD2())
  arm.position.set(1.0, 2.2, 0.08)
  g.add(shadowy(arm))
  const hook = cyl(0.018, 0.018, 0.22, METAL(), 5)
  hook.position.set(1.0, 2.08, 0.3)
  g.add(shadowy(hook))
  const glass = box(0.2, 0.26, 0.2, lampGlass())
  glass.position.set(1.0, 1.86, 0.3)
  g.add(shadowy(glass))
  const top = cyl(0.16, 0.07, 0.1, METAL(), 8)
  top.position.set(1.0, 2.02, 0.3)
  g.add(shadowy(top))
  g.position.set(spot.x, 0, spot.z)
  g.rotation.y = spot.face + Math.PI
  return g
}

/** A wall lamp beside the greenhouse door. */
function greenhouseLamp(): THREE.Group {
  const spot = spotOf('greenhouse')
  const g = new THREE.Group()
  const arm = box(0.08, 0.08, 0.34, METAL())
  arm.position.set(1.58, 1.95, 1.22)
  g.add(shadowy(arm))
  const glass = box(0.18, 0.24, 0.18, lampGlass())
  glass.position.set(1.58, 1.8, 1.38)
  g.add(shadowy(glass))
  const cap = cyl(0.14, 0.06, 0.09, METAL(), 8)
  cap.position.set(1.58, 1.95, 1.38)
  g.add(shadowy(cap))
  g.position.set(spot.x, 0, spot.z)
  g.rotation.y = spot.face + Math.PI
  return g
}

/** The porch chair on the house deck: a real seat with a back and arms. */
function porchChair(): THREE.Group {
  const g = new THREE.Group()
  const seat = box(0.74, 0.08, 0.64, WOOD())
  seat.position.set(0, 0.36, 0.02)
  g.add(shadowy(seat))
  const back = box(0.74, 0.62, 0.08, WOOD())
  back.position.set(0, 0.69, -0.31)
  g.add(shadowy(back))
  for (const s of [-1, 1]) {
    const leg = box(0.08, 0.36, 0.58, WOOD2())
    leg.position.set(s * 0.3, 0.18, 0)
    g.add(shadowy(leg))
    const arm = box(0.08, 0.08, 0.62, WOOD2())
    arm.position.set(s * 0.4, 0.62, 0.02)
    g.add(shadowy(arm))
    const post = box(0.07, 0.3, 0.07, WOOD2())
    post.position.set(s * 0.4, 0.48, 0.31)
    g.add(shadowy(post))
  }
  g.position.set(PORCH_CHAIR.x, 0.575, PORCH_CHAIR.z)
  g.rotation.y = PORCH_CHAIR.face
  return g
}

export function makeDetails(): THREE.Group {
  const g = new THREE.Group()
  const home = (name: string) => PROP_HOMES.find((p) => p.name === name)!

  // benches: the greenhouse bench faces the glass house, the fireside bench the fire
  const gb = home('the greenhouse bench')
  g.add(bench(gb.x, gb.z, -2.4))
  const fb = home('the fireside bench')
  g.add(bench(fb.x, fb.z, -2.36, 1.4))
  g.add(porchChair())

  // lamps: post lights on their own plots, a short lamp at the park edge, a wall lamp and a lantern
  const parkLamp = home('the park lamp post')
  g.add(lampPost(parkLamp.x, parkLamp.z, 2.15))
  const lakeLamp = home('the lake lamp post')
  g.add(lampPost(lakeLamp.x, lakeLamp.z, 2.25))
  g.add(shortLamp(-14.2, 1.1, Math.PI / 2))
  g.add(greenhouseLamp())
  g.add(benchLantern())

  // one pot squares up beside the studio step and one beside the journal step
  const studioPot = home('the studio door pot')
  g.add(plantPot(studioPot.x, studioPot.z, 0.86, true))
  const journalPot = home('the journal door pot')
  g.add(plantPot(journalPot.x, journalPot.z, 0.86, false))

  // two pots in one neat row at the garden bed, clear of the walk and rows
  const gardenPots = home('the garden pots')
  for (const [dx, s, seeded] of [
    [-0.35, 0.9, true],
    [0.35, 0.78, false],
  ] as [number, number, boolean][])
    g.add(plantPot(gardenPots.x + dx, gardenPots.z, s, seeded))
  // two potted seedlings together against the greenhouse wall
  const pots = home('the potted seedlings')
  for (const [dz, s, seeded] of [
    [-0.3, 0.95, true],
    [0.3, 0.82, false],
  ] as [number, number, boolean][]) {
    g.add(plantPot(pots.x, pots.z + dz, s, seeded))
  }

  // two crates squared up together on the workbench side
  const crates = home('the wood crates')
  g.add(crate(crates.x, crates.z - 0.36, 0.04, 0.64, 0.46, 0.5))
  g.add(crate(crates.x, crates.z + 0.28, -0.03, 0.56, 0.4, 0.46))

  // the signpost stands on the pond plot beside the path, pointing both ways
  const sign = home('the signpost')
  g.add(signpost(sign.x, sign.z, Math.PI / 2))

  // stepping stones: only the pondside row is kept; the loose links to the
  // seats were removed so the grass stays open
  for (const walk of WALKS.filter((w) => w.key === 'pondside')) {
    for (const p of walk.points) g.add(steppingStone(p.x, p.z, 0.28, 0.15))
  }

  // reeds at the pond edge, kept clear of the jetty, the stream and the bridge
  for (const [x, z, n, s] of [
    [5.0, 5.72, 5, 1.0],
    [5.98, 6.58, 4, 0.85],
    [2.46, 5.49, 4, 0.95],
    [1.29, 6.03, 4, 0.9],
    [6.15, 7.3, 3, 0.85],
  ] as [number, number, number, number][])
    g.add(reedClump(x, z, n, s))

  // the laundry line stands on the south margin of the house plot
  g.add(laundryLine())

  return g
}

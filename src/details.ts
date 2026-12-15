import * as THREE from 'three'
import { spotOf } from '../shared/zoo'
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
function fencePost(x: number, z: number, rot: number): THREE.Group {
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
  const x1 = -14.5
  const z1 = -2.9
  const x2 = -11.1
  const z2 = -2.0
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

export function makeDetails(): THREE.Group {
  const g = new THREE.Group()

  // benches: one square in front of the greenhouse and one by the fire pit
  g.add(bench(-13.0, -2.75, Math.PI))
  g.add(bench(12.25, 6.85, -0.8, 1.4))

  // lamps: two post lights aligned with the paths, a wall lamp and a lantern
  g.add(lampPost(-10.9, -1.6, 2.15))
  g.add(lampPost(7.7, 10.55, 2.25))
  g.add(shortLamp(-11.9, 3.2, Math.PI / 2))
  g.add(greenhouseLamp())
  g.add(benchLantern())

  // pots: a neat row by the house porch, and one by the workbench
  for (const [x, z, s, seeded] of [
    [19.0, -9.55, 1.0, true],
    [19.35, -9.8, 0.8, false],
    [19.68, -9.55, 0.72, true],
    [19.2, -8.85, 0.62, false],
    [8.0, -1.85, 0.95, true],
  ] as [number, number, number, boolean][])
    g.add(plantPot(x, z, s, seeded))

  // crates stand together on the workbench side, and one by the greenhouse
  g.add(crate(8.15, -2.3, 0.05))
  g.add(crate(8.15, -2.95, -0.04, 0.56, 0.4, 0.46))
  g.add(crate(-11.65, -4.4, 0.1, 0.62, 0.42, 0.5))

  // one fence post at each path foot, and the signpost beside the path
  g.add(fencePost(5.0, 10.35, 0.15))
  g.add(fencePost(-14.3, 1.1, Math.PI / 2))
  g.add(signpost(-1.6, 4.2, Math.PI / 2))

  // stepping stones: straight rows from the main path to each place, same gap
  const paths: [number, number, number][] = [
    // down the path to the seat and the jetty (on the west bank)
    [-0.35, 5.55, 0.15],
    [-0.35, 6.35, 0.15],
    [-0.35, 7.15, 0.15],
    [-0.35, 7.95, 0.15],
    [-0.35, 8.75, 0.15],
    [0.35, 9.15, 0.15],
    // to the footbridge
    [4.85, 8.1, 0.15],
    [5.3, 8.55, 0.15],
    [5.75, 9.0, 0.15],
    // to the greenhouse door
    [-8.9, -1.6, 0.15],
    [-9.55, -2.05, 0.15],
    [-10.2, -2.5, 0.15],
    [-10.85, -2.95, 0.15],
    [-11.5, -3.4, 0.15],
    [-12.15, -3.85, 0.15],
    // from the main path out to the workbench corner
    [1.1, -1.75, 0.15],
    [1.9, -1.9, 0.15],
    [2.7, -2.05, 0.15],
    [3.5, -2.2, 0.15],
    [4.3, -2.35, 0.15],
    [5.1, -2.5, 0.15],
    [5.9, -2.65, 0.15],
    [6.7, -2.8, 0.15],
    [7.5, -2.95, 0.15],
    [8.2, -3.05, 0.15],
  ]
  for (const [x, z, rot] of paths) g.add(steppingStone(x, z, 0.3, rot))

  // reeds at the pond: the old clump plus new ones by the jetty and the bridge
  for (const [x, z, n, s] of [
    [5.1, 7.0, 5, 1.0],
    [5.65, 6.9, 4, 0.85],
    [0.15, 8.15, 4, 0.95],
    [-0.15, 7.5, 3, 0.75],
    [4.65, 8.7, 4, 0.9],
    [7.2, 8.25, 4, 1.0],
    [2.35, 8.75, 3, 0.8],
  ] as [number, number, number, number][])
    g.add(reedClump(x, z, n, s))

  // the laundry line beside the greenhouse
  g.add(laundryLine())

  return g
}

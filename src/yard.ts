import * as THREE from 'three'
import { makeHouse } from './house'
import { spotOf, YARD, type Made } from '../shared/zoo'
import { addableNamed } from '../shared/yard'
import type { MovedThing } from '../shared/types'
import {
  ball,
  box,
  cyl,
  DARKWOOD,
  FLOWER,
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
import { makeProps } from './props'

/**
 * The yard in daylight, built once and kept.
 *
 * One big look: sky with a gradient, a low warm sun with soft shadows, grass,
 * a path, a pond, trees, a fence, a garden bed, and all the small things named
 * in `shared/yard.ts` standing where their names say they are. The clock moves
 * the sun and the colour of the light, but the light never falls to near-black:
 * this is a place you can watch at any hour.
 */

export type Prop = {
  group: THREE.Group
  setPicture?: (m?: Made) => void
  setThought?: (m?: Made) => void
}

export type Yard = {
  group: THREE.Group
  props: { easel: Prop; desk: Prop; board: Prop; seat: Prop }
  setPicture: (m?: Made) => void
  setThought: (m?: Made) => void
  setHour: (hour: number) => void
  /** draw every change he made to his own yard: a move, an addition, a removal, a paint */
  setMoved: (list?: MovedThing[]) => void
  animate: (t: number, dt: number) => void
}

export function buildYard(): Yard {
  const group = new THREE.Group()

  // ---- sky, sun, light ---------------------------------------------------

  const skyUniforms = {
    top: { value: new THREE.Color(0x6fa8cf) },
    bottom: { value: new THREE.Color(0xd8e6ea) },
    glow: { value: new THREE.Color(0xffd9a8) },
    sunDir: { value: new THREE.Vector3(0.5, 0.6, -0.4) },
  }
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(140, 24, 16),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 bottom; uniform vec3 glow; uniform vec3 sunDir;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y * 1.15 + 0.18, 0.0, 1.0);
          vec3 c = mix(bottom, top, pow(h, 0.75));
          float d = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
          c += glow * pow(d, 8.0) * 0.55;
          c += glow * pow(d, 2.0) * 0.08;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  )
  sky.frustumCulled = false
  group.add(sky)

  const hemi = new THREE.HemisphereLight(0xe8f2f8, 0x6b7a4e, 1.45)
  group.add(hemi)

  const sun = new THREE.DirectionalLight(0xfff2dc, 2.6)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = -18
  sun.shadow.camera.right = 18
  sun.shadow.camera.top = 15
  sun.shadow.camera.bottom = -15
  sun.shadow.camera.near = 1
  sun.shadow.camera.far = 70
  sun.shadow.bias = -0.0006
  sun.shadow.radius = 3
  group.add(sun)
  group.add(sun.target)

  const bounce = new THREE.DirectionalLight(0xcfe2ea, 0.55)
  bounce.position.set(-9, 6, 9)
  group.add(bounce)

  // ---- ground ------------------------------------------------------------

  const field = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), std(0x7b8b52, 1))
  field.rotation.x = -Math.PI / 2
  field.position.y = -0.06
  field.receiveShadow = true
  group.add(field)

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(YARD.w, YARD.d), std(0x86985a, 1))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  group.add(ground)

  const edge = box(YARD.w + 0.6, 0.28, YARD.d + 0.6, std(0x8d8b7c, 0.95))
  edge.position.y = -0.16
  edge.receiveShadow = true
  group.add(edge)

  // ---- the house ---------------------------------------------------------

  const houseZ = -5.8
  const house = makeHouse()
  house.group.position.set(0, 0, houseZ)
  shadowy(house.group)
  group.add(house.group)
  house.apply({ benchscrew: true, wireends: true, porchjoint: true, doorhinge: true, windowpane: true, downpipe: true })

  // the roof is the house's own, built in `src/house.ts`: two slopes, a ridge
  // cap, eaves with rafter tails, a chimney and moss. Nothing is added here.

  // ---- flat stone path, from the door to the seat -------------------------

  for (let i = 0; i < 9; i++) {
    const flat = cyl(0.42, 0.48, 0.06, STONE(), 11)
    flat.position.set(
      (i % 2 === 0 ? -0.18 : 0.2) + Math.sin(i * 0.9) * 0.12,
      0.03,
      -3.4 + i * 1.02,
    )
    flat.rotation.y = i * 0.7
    flat.scale.z = 0.8
    group.add(shadowy(flat))
  }

  // ---- pond with a soft reflection ---------------------------------------

  const pond = new THREE.Group()
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(2.5, 28),
    new THREE.MeshStandardMaterial({ color: 0x5f93b8, roughness: 0.1, metalness: 0.5 }),
  )
  water.rotation.x = -Math.PI / 2
  water.position.y = 0.045
  water.scale.set(1, 0.66, 1)
  pond.add(water)
  const shore = new THREE.Mesh(new THREE.RingGeometry(2.45, 2.9, 28), std(0x8f8b76, 1))
  shore.rotation.x = -Math.PI / 2
  shore.position.y = 0.02
  shore.scale.set(1, 0.66, 1)
  pond.add(shadowy(shore))
  const glint = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 20),
    new THREE.MeshBasicMaterial({ color: 0xe7f3fa, transparent: true, opacity: 0.5 }),
  )
  glint.rotation.x = -Math.PI / 2
  glint.position.y = 0.05
  glint.scale.set(1, 0.4, 1)
  pond.add(glint)
  pond.position.set(3.4, 0, 7.2)
  group.add(pond)

  for (let i = 0; i < 7; i++) {
    const reed = cyl(0.02, 0.03, 0.7 + (i % 3) * 0.18, std(0x6c8a46, 0.9), 5)
    reed.position.set(5.2 + (i % 3) * 0.22, 0.38, 6.9 + i * 0.19)
    reed.rotation.z = 0.07 * (i % 2 ? 1 : -1)
    group.add(shadowy(reed))
  }

  // ---- fence line, back and both sides ------------------------------------

  const fence = new THREE.Group()
  const post = (x: number, z: number) => {
    const p = box(0.12, 1.15, 0.12, DARKWOOD())
    p.position.set(x, 0.55, z)
    fence.add(shadowy(p))
  }
  for (let x = -12; x <= 12; x += 2) {
    post(x, -8.6)
    for (const y of [0.4, 0.78]) {
      const rail = box(2, 0.07, 0.07, WOOD())
      rail.position.set(x + 1, y, -8.6)
      fence.add(shadowy(rail))
    }
  }
  for (let z = -8; z <= 8; z += 2) {
    for (const side of [-1, 1]) {
      post(side * 12.1, z)
      for (const y of [0.4, 0.78]) {
        const rail = box(0.07, 0.07, 2, WOOD())
        rail.position.set(side * 12.1, y, z + 1)
        fence.add(shadowy(rail))
      }
    }
  }
  const loose = box(1.4, 0.07, 0.07, WOOD2())
  loose.position.set(-11.4, 0.34, -8.5)
  loose.rotation.z = -0.18
  fence.add(shadowy(loose))
  group.add(fence)

  // ---- garden bed --------------------------------------------------------

  const bed = new THREE.Group()
  const soil = box(3.4, 0.16, 1.9, SOIL())
  soil.position.y = 0.08
  bed.add(shadowy(soil))
  for (const [x, z] of [
    [-1.7, -0.95],
    [1.7, -0.95],
    [-1.7, 0.95],
    [1.7, 0.95],
  ]) {
    const board = box(0.08, 0.2, 0.08, WOOD())
    board.position.set(x, 0.14, z)
    bed.add(shadowy(board))
  }
  for (let i = 0; i < 5; i++) {
    const stake = cyl(0.025, 0.03, 1.15, WOOD2(), 5)
    stake.position.set(-1.2 + i * 0.6, 0.62, 0)
    bed.add(shadowy(stake))
    for (let j = 0; j < 3; j++) {
      const leaf = ball(0.16, LEAF2(), 7)
      leaf.position.set(-1.2 + i * 0.6 + (j % 2 ? 0.14 : -0.14), 0.3 + j * 0.3, 0)
      leaf.scale.set(1, 0.7, 1)
      bed.add(shadowy(leaf))
    }
  }
  for (let i = 0; i < 6; i++) {
    const green = ball(0.2, GRASS(), 7)
    green.position.set(-1.4 + i * 0.55, 0.2, 0.55)
    green.scale.set(1, 0.6, 1)
    bed.add(shadowy(green))
  }
  bed.position.set(-7.4, 0, -2.6)
  group.add(bed)

  // ---- trees -------------------------------------------------------------

  const trees: THREE.Group[] = []
  const tree = (x: number, z: number, scale: number, tall: boolean) => {
    const t = new THREE.Group()
    const trunk = cyl(0.16 * scale, 0.26 * scale, 2.1 * scale, DARKWOOD(), 8)
    trunk.position.y = 1.05 * scale
    t.add(shadowy(trunk))
    const crowns = tall ? 3 : 2
    for (let i = 0; i < crowns; i++) {
      const crown = ball((1.1 - i * 0.16) * scale, i % 2 ? LEAF() : LEAF2(), 9)
      crown.position.set((i % 2 ? 0.18 : -0.16) * scale, (2.1 + i * 0.6) * scale, (i % 3 ? -0.12 : 0.14) * scale)
      crown.scale.set(1, 0.82, 1)
      t.add(shadowy(crown))
    }
    if (tall) {
      const branch = cyl(0.06 * scale, 0.09 * scale, 1.5 * scale, DARKWOOD(), 6)
      branch.position.set(-0.5 * scale, 1.5 * scale, 0.2)
      branch.rotation.z = 1.05
      t.add(shadowy(branch))
    }
    t.position.set(x, 0, z)
    trees.push(t)
    group.add(t)
  }
  tree(-9.6, -6.4, 1.25, true)
  tree(9.4, -6.6, 0.85, false)
  tree(8.2, 4.2, 0.95, true)

  // ---- grass, flowers, stones -------------------------------------------

  let seed = 7
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
  const clear = (x: number, z: number) =>
    Math.abs(x) < 13 && Math.abs(z) < 9 &&
    !(x > -3.4 && x < 3.4 && z > -8.2 && z < -3) &&
    Math.hypot(x - 3.4, (z - 7.2) * 1.6) > 3.2 &&
    Math.hypot(x - 3.4, z - 1.4) > 1.6 &&
    Math.hypot(x + 3.4, z - 1.6) > 1.5 &&
    Math.hypot(x - 4.6, z + 2.2) > 1.3 &&
    Math.hypot(x + 1.2, z - 6.2) > 1.4 &&
    Math.hypot(x + 7.4, z + 2.6) > 2.4

  for (let i = 0; i < 70; i++) {
    const x = -12 + rnd() * 24
    const z = -8 + rnd() * 16
    if (!clear(x, z)) continue
    const tuft = new THREE.Group()
    for (let b = 0; b < 3; b++) {
      const blade = cyl(0.005, 0.03, 0.26 + rnd() * 0.16, GRASS(), 4)
      blade.position.set((b - 1) * 0.05, 0.12, rnd() * 0.05)
      blade.rotation.z = (b - 1) * 0.28
      tuft.add(blade)
    }
    tuft.position.set(x, 0, z)
    group.add(tuft)
  }

  for (let i = 0; i < 14; i++) {
    const x = -11 + rnd() * 22
    const z = -7 + rnd() * 14
    if (!clear(x, z)) continue
    const stem = cyl(0.01, 0.012, 0.34, std(0x5f7a42, 0.9), 4)
    stem.position.set(x, 0.17, z)
    group.add(stem)
    const head = ball(0.07, FLOWER(i % 3 === 0 ? 0xdfb862 : i % 3 === 1 ? 0xc9704a : 0xe3d7a4), 7)
    head.position.set(x, 0.36, z)
    head.scale.set(1, 0.7, 1)
    group.add(shadowy(head))
  }

  for (let i = 0; i < 9; i++) {
    const x = -10 + rnd() * 20
    const z = -6 + rnd() * 13
    if (!clear(x, z)) continue
    const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16 + rnd() * 0.16, 0), STONE())
    stone.position.set(x, 0.09, z)
    stone.rotation.set(rnd(), rnd(), rnd())
    stone.scale.y = 0.6
    group.add(shadowy(stone))
  }

  // ---- the small handmade things -----------------------------------------

  const bench = new THREE.Group()
  const benchSeat = box(1.9, 0.09, 0.5, WOOD())
  benchSeat.position.y = 0.44
  bench.add(shadowy(benchSeat))
  const benchBack = box(1.9, 0.36, 0.07, WOOD())
  benchBack.position.set(0, 0.68, -0.2)
  bench.add(shadowy(benchBack))
  for (const s of [-1, 1]) {
    const leg = box(0.09, 0.44, 0.42, WOOD2())
    leg.position.set(s * 0.8, 0.22, 0)
    bench.add(shadowy(leg))
  }
  for (let i = 0; i < 3; i++) {
    const moss = box(0.5, 0.02, 0.3, std(0x5c7a45, 1))
    moss.position.set(-0.6 + i * 0.62, 0.49, 0.04)
    bench.add(moss)
  }
  bench.position.set(-3.2, 0, 4.4)
  bench.rotation.y = 0.4
  group.add(bench)

  const barrow = new THREE.Group()
  const tub = box(1.1, 0.34, 0.66, METAL())
  tub.position.y = 0.5
  barrow.add(shadowy(tub))
  const wheel = cyl(0.22, 0.22, 0.09, std(0x3f4340, 0.8, 0.3), 12)
  wheel.rotation.x = Math.PI / 2
  wheel.position.set(0.34, 0.2, 0)
  barrow.add(shadowy(wheel))
  for (const s of [-1, 1]) {
    const handle = cyl(0.03, 0.03, 0.8, WOOD2(), 6)
    handle.rotation.z = 1.25
    handle.position.set(-0.72, 0.42, s * 0.2)
    barrow.add(shadowy(handle))
  }
  barrow.position.set(-5.6, 0, 3.2)
  barrow.rotation.set(0, 0.5, 0.26)
  group.add(barrow)

  const can = new THREE.Group()
  const body = cyl(0.19, 0.22, 0.36, std(0x5b7d74, 0.7, 0.35), 10)
  body.position.y = 0.18
  can.add(shadowy(body))
  const spout = cyl(0.03, 0.05, 0.42, std(0x5b7d74, 0.7, 0.35), 8)
  spout.rotation.z = 1.05
  spout.position.set(0.26, 0.28, 0)
  can.add(shadowy(spout))
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 6, 12), std(0x5b7d74, 0.6, 0.4))
  hoop.position.set(-0.04, 0.4, 0)
  hoop.rotation.y = Math.PI / 2
  can.add(hoop)
  can.position.set(6.4, 0, 2.4)
  group.add(can)

  const boards = new THREE.Group()
  for (let i = 0; i < 4; i++) {
    const board = box(2.2, 0.07, 0.34, i % 2 ? WOOD() : WOOD2())
    board.position.set(i * 0.02, 0.06 + i * 0.075, i * 0.02)
    board.rotation.y = i * 0.02
    boards.add(shadowy(board))
  }
  boards.position.set(10.6, 0, 1.2)
  group.add(boards)

  const ladder = new THREE.Group()
  for (const s of [-1, 1]) {
    const rail = box(0.07, 3.0, 0.07, WOOD())
    rail.position.set(s * 0.28, 1.4, 0)
    ladder.add(shadowy(rail))
  }
  for (let i = 0; i < 6; i++) {
    const rung = box(0.62, 0.05, 0.05, WOOD2())
    rung.position.y = 0.4 + i * 0.44
    ladder.add(shadowy(rung))
  }
  ladder.position.set(7.4, 0, -3.6)
  ladder.rotation.set(0, 0.3, 0.16)
  group.add(ladder)

  const clayPot = new THREE.Group()
  const potMesh = cyl(0.3, 0.22, 0.4, std(0xa9643f, 0.95), 12)
  potMesh.position.y = 0.2
  clayPot.add(shadowy(potMesh))
  clayPot.position.set(-6.2, 0, 1.0)
  group.add(clayPot)

  // the loose stones: three grey stones, one split by the cold
  const looseStones = new THREE.Group()
  for (const [dx, dz, r] of [
    [0, 0, 0.26],
    [-0.42, 0.18, 0.2],
    [0.4, 0.22, 0.17],
  ] as [number, number, number][]) {
    const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), STONE())
    stone.position.set(dx, r * 0.55, dz)
    stone.rotation.set(dx * 2, dz * 3, r * 4)
    stone.scale.y = 0.65
    looseStones.add(shadowy(stone))
  }
  looseStones.position.set(5.6, 0, -1.4)
  group.add(looseStones)

  const postBox = new THREE.Group()
  const stick = box(0.08, 1.1, 0.08, WOOD2())
  stick.position.y = 0.55
  postBox.add(shadowy(stick))
  const tin = box(0.34, 0.26, 0.24, METAL())
  tin.position.y = 1.2
  postBox.add(shadowy(tin))
  postBox.position.set(-4.6, 0, -3.6)
  group.add(postBox)

  const lantern = new THREE.Group()
  const lampPost = cyl(0.06, 0.08, 1.9, METAL(), 8)
  lampPost.position.y = 0.95
  lantern.add(shadowy(lampPost))
  const glass = box(0.22, 0.28, 0.22, new THREE.MeshStandardMaterial({
    color: 0xfff0cf,
    emissive: 0xffcf8a,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  }))
  glass.position.y = 2.0
  lantern.add(shadowy(glass))
  const cap = cyl(0.16, 0.06, 0.1, METAL(), 8)
  cap.position.y = 2.19
  lantern.add(cap)
  lantern.position.set(3.0, 0, 3.4)
  group.add(lantern)

  // ---- clouds and birds --------------------------------------------------

  const clouds: THREE.Object3D[] = []
  for (let i = 0; i < 6; i++) {
    const cloud = new THREE.Group()
    for (let p = 0; p < 4; p++) {
      const puff = ball(1.5 + rnd() * 0.9, new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 1,
        transparent: true,
        opacity: 0.92,
      }), 8)
      puff.position.set((p - 1.5) * 1.6, rnd() * 0.5, rnd() * 0.8)
      puff.scale.y = 0.62
      cloud.add(puff)
    }
    cloud.position.set(-30 + i * 12, 16 + rnd() * 6, -34 - rnd() * 12)
    cloud.scale.setScalar(1.6 + rnd() * 1.4)
    clouds.push(cloud)
    group.add(cloud)
  }

  const birds: THREE.Object3D[] = []
  const bird = (x: number, y: number, z: number, s: number) => {
    const b = new THREE.Group()
    const body = ball(0.09 * s, std(0x3d3a33, 0.9), 7)
    body.scale.set(1.5, 0.9, 0.9)
    b.add(body)
    const head = ball(0.06 * s, std(0x3d3a33, 0.9), 7)
    head.position.set(0.11 * s, 0.07 * s, 0)
    b.add(head)
    b.position.set(x, y, z)
    birds.push(b)
    group.add(b)
  }
  bird(-6.8, 1.22, -8.55, 1)
  bird(-6.3, 1.22, -8.5, 0.9)
  bird(1.5, 2.78, -5.9, 1.1)

  // ---- the four spots ----------------------------------------------------

  const props = makeProps()
  for (const [key, prop] of Object.entries(props)) {
    const spot = spotOf(key)
    prop.group.position.set(spot.x, 0, spot.z)
    prop.group.rotation.y = spot.face + Math.PI
    group.add(prop.group)
  }

  // ---- the light through the day -----------------------------------------

  const topDay = new THREE.Color(0x6fa8cf)
  const topEvening = new THREE.Color(0x94a9c6)
  const topDawn = new THREE.Color(0x9fb6cf)
  const lowDay = new THREE.Color(0xd8e6ea)
  const lowEvening = new THREE.Color(0xe8c9a6)
  const lowDawn = new THREE.Color(0xdcc9c0)

  const setHour = (hour: number) => {
    const h = ((hour % 24) + 24) % 24
    // the light follows his clock, but it never goes near-black: a daytime look
    // is the floor, and the sun stays above the fence line
    const raw = Math.sin(((h - 5.5) / 24) * Math.PI * 2) * 0.5 + 0.5
    const dayness = 0.62 + 0.38 * Math.max(0, raw)
    const arc = Math.max(0.08, Math.min(0.92, (h - 6) / 13))
    const angle = Math.PI * arc
    const sx = Math.cos(angle) * 20
    const sy = 9 + Math.sin(angle) * 13
    sun.position.set(sx, Math.max(9, sy), -6 - Math.cos(angle) * 3)
    sun.target.position.set(0, 0.4, 0)
    sun.intensity = 2.0 + dayness * 1.3
    sun.color.setHSL(0.1, 0.3 + (1 - dayness) * 0.32, 0.68 + dayness * 0.16)

    hemi.intensity = 1.15 + dayness * 0.45
    hemi.color.setHex(dayness > 0.85 ? 0xe8f2f8 : 0xf6e8d2)
    hemi.groundColor.setHex(dayness > 0.85 ? 0x6b7a4e : 0x5d6242)

    const evening = h > 15.5 || h < 8
    skyUniforms.top.value.copy(evening ? topEvening : topDay).lerp(topDawn, h > 4 && h < 7 ? 0.5 : 0)
    skyUniforms.bottom.value.copy(evening ? lowEvening : lowDay).lerp(lowDawn, h > 4 && h < 7 ? 0.4 : 0)
    skyUniforms.glow.value.setHex(evening ? 0xffb37a : 0xfff0cf)
    skyUniforms.sunDir.value.copy(sun.position).normalize()
    ;(ground.material as THREE.MeshStandardMaterial).color.setHex(
      dayness > 0.9 ? 0x86985a : dayness > 0.75 ? 0x82945a : 0x7d8d58,
    )
    ;(field.material as THREE.MeshStandardMaterial).color.setHex(
      dayness > 0.9 ? 0x7b8b52 : 0x74834e,
    )
  }
  setHour(11)

  // ---- the things he can pick up and put somewhere else -------------------

  const movable: Record<string, THREE.Object3D> = {
    'the watering can': can,
    'the stack of boards': boards,
    'the wheelbarrow': barrow,
    'the clay pot': clayPot,
    'the old bench': bench,
    'the loose stones': looseStones,
  }
  const base = new Map<THREE.Object3D, { x: number; z: number }>()
  for (const g of Object.values(movable)) base.set(g, { x: g.position.x, z: g.position.z })

  // the small things he can stand in the yard himself, built from the yard's own
  // list, so an addition is drawn and not only written down
  const addStone = new THREE.MeshStandardMaterial({ color: 0xb9b2a2, roughness: 0.95 })
  const addReed = new THREE.MeshStandardMaterial({ color: 0x6f9c5f, roughness: 0.9 })
  const addClay = new THREE.MeshStandardMaterial({ color: 0xa9583f, roughness: 0.95 })
  const addWood = new THREE.MeshStandardMaterial({ color: 0x6b5844, roughness: 0.9 })
  const addFlower = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.85 })
  const addedGroup = new THREE.Group()
  group.add(addedGroup)
  const addedShapes = new Map<string, THREE.Object3D>()

  const buildAdded = (kind: string, size: number): THREE.Object3D => {
    if (kind === 'reed') {
      const g = new THREE.Group()
      for (let i = 0; i < 4; i++) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, size, 5), addReed)
        stalk.position.set((i - 1.5) * 0.03, size / 2, (i % 2) * 0.02)
        stalk.rotation.z = (i - 1.5) * 0.06
        g.add(stalk)
      }
      return g
    }
    if (kind === 'pot') return new THREE.Mesh(new THREE.CylinderGeometry(size * 0.38, size * 0.28, size, 10), addClay)
    if (kind === 'post') return new THREE.Mesh(new THREE.BoxGeometry(size * 0.16, size, size * 0.16), addWood)
    if (kind === 'flower') {
      const g = new THREE.Group()
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, size, 4), addReed)
      stem.position.y = size / 2
      const head = new THREE.Mesh(new THREE.SphereGeometry(size * 0.18, 8, 6), addFlower)
      head.position.y = size
      g.add(stem, head)
      return g
    }
    return new THREE.Mesh(new THREE.DodecahedronGeometry(size * 0.5, 0), addStone)
  }

  /** A thing he painted is its own colour, so the other things keep theirs. */
  const tint = (g: THREE.Object3D, hex: string) => {
    const key = `tint:${hex}`
    if (g.userData.tint === key) return
    g.userData.tint = key
    const colour = new THREE.Color(hex)
    g.traverse((part) => {
      const mesh = part as THREE.Mesh
      if (!mesh.isMesh) return
      const mat = mesh.material as THREE.MeshStandardMaterial
      if (!mat || !('color' in mat)) return
      if (!mesh.userData.tinted) {
        mesh.material = mat.clone()
        mesh.userData.tinted = true
      }
      ;(mesh.material as THREE.MeshStandardMaterial).color.copy(colour)
    })
  }

  /**
   * Every change he made, applied in order: a move, an addition, a removal, a
   * paint. The whole list is in his file, so a refresh draws the yard he made.
   */
  const setMoved = (list?: MovedThing[]) => {
    const edits = list ?? []
    for (const [name, g] of Object.entries(movable)) {
      const home = base.get(g) as { x: number; z: number }
      const last = edits.filter((e) => e.what === name).slice(-1)[0]
      const moved = last && (!last.kind || last.kind === 'move') ? last : null
      g.visible = last?.kind !== 'remove'
      g.position.x = moved ? moved.x : home.x
      g.position.z = moved ? moved.z : home.z
      if (last?.kind === 'paint' && last.color) tint(g, last.color)
    }
    // the things he added, and the ones he took away again
    const wanted = new Map<string, { kind: string; size: number; x: number; z: number }>()
    for (const e of edits) {
      if (e.kind === 'add') {
        const spec = addableNamed(e.what)
        if (spec) wanted.set(e.what, { kind: spec.kind, size: spec.size, x: e.x, z: e.z })
      } else if (e.kind === 'remove') {
        wanted.delete(e.what)
      }
    }
    for (const [name, shape] of addedShapes) {
      if (wanted.has(name)) continue
      addedGroup.remove(shape)
      shape.traverse((part) => {
        const mesh = part as THREE.Mesh
        if (mesh.isMesh) mesh.geometry.dispose()
      })
      addedShapes.delete(name)
    }
    for (const [name, w] of wanted) {
      let shape = addedShapes.get(name)
      if (!shape) {
        shape = buildAdded(w.kind, w.size)
        addedGroup.add(shape)
        addedShapes.set(name, shape)
      }
      shape.position.set(w.x, 0, w.z)
    }
  }

  const animate = (t: number, _dt: number) => {
    for (let i = 0; i < clouds.length; i++) {
      clouds[i].position.x += 0.06 * (i % 2 ? 1 : 0.7)
      if (clouds[i].position.x > 34) clouds[i].position.x = -36
    }
    for (const tr of trees) {
      const crown = tr.children[tr.children.length - 1]
      if (crown) crown.rotation.z = Math.sin(t * 0.7 + tr.position.x) * 0.02
    }
    pond.children[2].position.x = Math.sin(t * 0.5) * 0.25
    for (let i = 0; i < birds.length; i++) {
      birds[i].rotation.y = Math.sin(t * 0.6 + i) * 0.5
      birds[i].position.y += Math.sin(t * 1.7 + i) * 0.0008
    }
  }

  return {
    group,
    props,
    setPicture: (m?: Made) => props.easel.setPicture?.(m),
    setThought: (m?: Made) => props.board.setThought?.(m),
    setHour,
    setMoved,
    animate,
  }
}

import * as THREE from 'three'
import { makeHouse } from './house'
import { spotOf, type Made } from '../shared/zoo'
import { lightFor } from '../shared/yard'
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
import { makeProps } from './props'
import { makeKeepsakes, makeLandmarks } from './landmarks'
import type { KeepsakeState } from '../shared/keepsakes'
import { makeDetails } from './details'
import { makeBench, makeJournal, makeLotArtStudio, makeLotBench, makeLotJournalNook, makeNetCafe, makePlot, makeSmallStreet, makeStreet, makeStudio } from './street'
import { STATUE_STAGES, statueParts } from '../shared/statue'
import { SANDBOX, type SandboxWork } from '../shared/sandbox'
import { makeSandbox } from './sandbox'
import type { YardChange } from '../shared/changes'
import { initialTidy, type TidyItem, type TidyRecord } from '../shared/tidy'
import { PLOT_GROUPS, PROP_HOMES, WALKS } from '../shared/layout'

/**
 * The yard in daylight, built once and kept.
 *
 * One big look: sky with a gradient, a low warm sun with soft shadows, open
 * grass, a path, a pond, trees, a garden bed, and all the small things named
 * in `shared/yard.ts` standing where their names say they are. The clock moves
 * the sun and the colour of the light. Night is dark, and the porch light and
 * the lantern are on. Day stays bright enough to watch.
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
  /** the newest note he wrote, on the paper in the journaling place */
  setNote: (text: string) => void
  /** piece 52b: the shelf of finished canvases in the new street art studio */
  setPictures: (list: Made[]) => void
  setHour: (hour: number) => void
  /** the statue in the sand: the step he has really worked to, and his words */
  setStatue: (stage: number, words: string) => void
  /** what each row of the garden bed really holds, from his world record */

  setBeds: (garden?: { seed?: string; growth?: number }[]) => void
  /** the changes he made to his own yard: a wall, a path, a planted seed */
  setChanges: (list: YardChange[]) => void
  /** the real clutter and swept path, from state.world.tidy */
  setTidy: (tidy?: TidyRecord | null) => void
  /** the sandbox work: holes, mounds, bucket and wheelbarrow, from state.sandbox */
  setSandbox: (work?: SandboxWork | null) => void
  /** the small keepsakes he made at the places he visits */
  setKeepsakes: (k?: KeepsakeState | null) => void
  /** open the house shell when he is inside it, so he is seen in his room */
  setInside: (place: string | null) => void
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

  // The park is the open field itself: no inner box and no raised edge around
  // it. Grass runs from the pond and the garden straight to the street. Each
  // park feature has its own quiet plot pad, so the green reads as plots.
  for (const key of ['greenhouse', 'garden', 'workbench', 'pond', 'park', 'firepit', 'board', 'streetbench']) {
    const plot = PLOT_GROUPS.find((p) => p.key === key)
    if (!plot) continue
    const w = plot.bounds.x1 - plot.bounds.x0
    const d = plot.bounds.z1 - plot.bounds.z0
    const pad = box(w, 0.02, d, std(0x74844e, 1))
    pad.position.set((plot.bounds.x0 + plot.bounds.x1) / 2, 0.001, (plot.bounds.z0 + plot.bounds.z1) / 2)
    pad.receiveShadow = true
    group.add(pad)
  }

  // ---- the house ---------------------------------------------------------

  // The house stands on its own plot at the top-left of the map, its porch
  // facing east onto the centre street. Rotated so its front (local +z) looks
  // down +x at the street.
  const house = makeHouse()
  house.group.position.set(-8.5, 0, -14.5)
  house.group.rotation.y = Math.PI / 2
  house.group.scale.setScalar(1.55)
  shadowy(house.group)
  group.add(house.group)
  group.add(
    (() => {
      // the plot's path runs from the street edge straight to the house door
      const plot = makePlot({ front: 7.0, back: 6.5, half: 4.0, pathZ: -0.85, stopX: -0.08, pathFrom: 6.35 })
      plot.position.set(-8.5, 0, -14.5)
      return plot
    })(),
  )
  house.apply({ benchscrew: true, wireends: true, porchjoint: true, doorhinge: true, windowpane: true, downpipe: true })

  // the roof is the house's own, built in `src/house.ts`: two slopes, a ridge
  // cap, eaves with rafter tails, a chimney and moss. Nothing is added here.

  // ---- flat stone path, from the door to the seat -------------------------

  const pathFlags: THREE.Mesh[] = []
  // one organised walk: the main flagstone row from the street across to the
  // greenhouse, the branch to the greenhouse door and the branch to the pond
  const flagWalks = WALKS.filter((w) => w.key === 'sandbox' || !['house', 'studio', 'journal', 'netcafe', 'seat'].includes(w.key))
  for (const walk of flagWalks) {
    for (const p of walk.points) {
      const flat = cyl(0.31, 0.35, 0.06, STONE(), 11)
      flat.position.set(p.x, 0.03, p.z)
      flat.scale.z = 0.82
      group.add(shadowy(flat))
      pathFlags.push(flat)
    }
  }
  // the dirt and loose leaves on the walks: drawn only while it is not swept
  const pathDirt = new THREE.Group()
  for (const walk of flagWalks) {
    walk.points.forEach((p, i) => {
      const patch = cyl(0.16, 0.19, 0.016, std(0x5a4733, 1), 8)
      patch.position.set(p.x, 0.066, p.z)
      patch.rotation.y = 0.2
      pathDirt.add(patch)
      if (i % 3 === 0) {
        const leaf = box(0.12, 0.015, 0.075, std(0xa66b32, 1))
        leaf.position.set(p.x + 0.16, 0.076, p.z + 0.08)
        leaf.rotation.y = 0.4
        pathDirt.add(leaf)
      }
    })
  }
  group.add(pathDirt)

  // ---- pond with a soft reflection ---------------------------------------

  const pond = new THREE.Group()
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(2.5, 28),
    new THREE.MeshStandardMaterial({ color: 0x5f93b8, roughness: 0.1, metalness: 0.5 }),
  )
  water.rotation.x = -Math.PI / 2
  water.position.y = 0.045
  water.scale.set(1.08, 0.728, 1)
  pond.add(water)
  const shore = new THREE.Mesh(new THREE.RingGeometry(2.45, 2.9, 28), std(0x8f8b76, 1))
  shore.rotation.x = -Math.PI / 2
  shore.position.y = 0.02
  shore.scale.set(1.08, 0.728, 1)
  pond.add(shadowy(shore))
  const glint = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 20),
    new THREE.MeshBasicMaterial({ color: 0xe7f3fa, transparent: true, opacity: 0.5 }),
  )
  glint.rotation.x = -Math.PI / 2
  glint.position.y = 0.05
  glint.scale.set(1.08, 0.45, 1)
  pond.add(glint)
  pond.position.set(8.5, 0, 14.2)
  group.add(pond)

  // ---- garden bed --------------------------------------------------------

  const bed = new THREE.Group()
  const soil = box(4.8, 0.2, 2.6, SOIL())
  soil.position.y = 0.1
  bed.add(shadowy(soil))
  for (const z of [-1.3, 0, 1.3]) {
    const ridge = box(4.5, 0.08, 0.16, std(0x3b2a1c, 1))
    ridge.position.set(0, 0.22, z)
    bed.add(ridge)
  }
  for (const [x, z] of [
    [-2.4, -1.3],
    [2.4, -1.3],
    [-2.4, 1.3],
    [2.4, 1.3],
    [-2.4, 0],
    [2.4, 0],
  ]) {
    const board = box(0.12, 0.3, 0.12, WOOD())
    board.position.set(x, 0.17, z)
    bed.add(shadowy(board))
  }
  // a trellis of poles and twine along the back of the bed
  for (const x of [-2.2, 0, 2.2]) {
    const pole = cyl(0.05, 0.06, 1.9, WOOD2(), 6)
    pole.position.set(x, 0.95, -1.3)
    bed.add(shadowy(pole))
  }
  for (const y of [0.7, 1.2, 1.7]) {
    const line = box(4.6, 0.03, 0.03, std(0xcdbf9a, 0.9))
    line.position.set(0, y, -1.3)
    bed.add(shadowy(line))
  }
  // the rain barrel sits fully inside the garden bed, away from the pond view
  const barrel = cyl(0.4, 0.36, 0.95, std(0x6b5138, 0.95), 12)
  barrel.position.set(-1.95, 0.675, 0.0)
  bed.add(shadowy(barrel))
  for (const y of [0.495, 0.875]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.03, 6, 14), std(0x4a4a48, 0.6, 0.4))
    hoop.rotation.x = Math.PI / 2
    hoop.position.set(-1.95, y, 0.0)
    bed.add(hoop)
  }
  // The two rows of the garden bed. Every stage is its own group, drawn only
  // when the row's real stage in `state.world.garden` is that stage: bare soil,
  // a seed, a sprout, a leafy plant, or ripe food ready to pick. Nothing here
  // pretends to grow: the page switches groups from the saved record.
  type StageKey = 'bare' | 'seeded' | 'sprout' | 'grown' | 'ripe'
  const stageOf = (seed: string, growth: number): StageKey => {
    if (!seed) return 'bare'
    if (growth >= 0.9) return 'ripe'
    if (growth >= 0.45) return 'grown'
    if (growth >= 0.15) return 'sprout'
    return 'seeded'
  }
  const stageGroupsFor = (z: number): Record<StageKey, THREE.Group> => {
    const make = (key: StageKey): THREE.Group => {
      const g = new THREE.Group()
      g.name = key
      g.position.z = z
      return g
    }
    const bare = make('bare')
    // a few furrows in the bare soil, so an empty row still reads as a row
    for (let i = 0; i < 5; i++) {
      const furrow = box(0.5, 0.025, 0.09, std(0x3b2a1c, 1))
      furrow.position.set(-1.7 + i * 0.85, 0.225, z * 0.3)
      bare.add(furrow)
    }
    const seeded = make('seeded')
    for (let i = 0; i < 6; i++) {
      const mound = ball(0.12, std(0x3b2a1c, 1), 6)
      mound.scale.y = 0.45
      mound.position.set(-1.8 + i * 0.72, 0.25, 0)
      seeded.add(shadowy(mound))
      const seed = ball(0.045, std(0xd9c68e, 0.9), 6)
      seed.position.set(-1.8 + i * 0.72, 0.33, 0)
      seeded.add(seed)
    }
    const sprout = make('sprout')
    for (let i = 0; i < 6; i++) {
      const x = -1.8 + i * 0.72
      const stem = cyl(0.018, 0.03, 0.2, LEAF(), 5)
      stem.position.set(x, 0.32, 0)
      sprout.add(shadowy(stem))
      for (const s of [-1, 1]) {
        const leaf = ball(0.1, s < 0 ? LEAF() : LEAF2(), 6)
        leaf.scale.set(1, 0.35, 0.65)
        leaf.position.set(x + s * 0.1, 0.44, 0)
        leaf.rotation.z = s * 0.45
        sprout.add(shadowy(leaf))
      }
    }
    const grown = make('grown')
    for (let i = 0; i < 6; i++) {
      const x = -1.8 + i * 0.72
      const stem = cyl(0.035, 0.045, 0.72, LEAF(), 5)
      stem.position.set(x, 0.62, 0)
      grown.add(shadowy(stem))
      for (let j = 0; j < 4; j++) {
        const leaf = ball(0.16, j % 2 ? LEAF2() : LEAF(), 7)
        leaf.scale.set(1, 0.62, 0.85)
        leaf.position.set(x + (j % 2 ? 0.17 : -0.17), 0.44 + j * 0.16, j < 2 ? 0.04 : -0.04)
        leaf.rotation.z = j % 2 ? 0.4 : -0.4
        grown.add(shadowy(leaf))
      }
    }
    const ripe = make('ripe')
    for (let i = 0; i < 6; i++) {
      const x = -1.8 + i * 0.72
      const stem = cyl(0.045, 0.055, 1.02, LEAF(), 5)
      stem.position.set(x, 0.77, 0)
      ripe.add(shadowy(stem))
      for (let j = 0; j < 4; j++) {
        const leaf = ball(0.18, j % 2 ? LEAF2() : LEAF(), 7)
        leaf.scale.set(1, 0.6, 0.85)
        leaf.position.set(x + (j % 2 ? 0.2 : -0.2), 0.54 + j * 0.18, j < 2 ? 0.05 : -0.05)
        leaf.rotation.z = j % 2 ? 0.45 : -0.45
        ripe.add(shadowy(leaf))
      }
      // the food itself: bright pods and two red fruits on every ripe plant
      for (const s of [-1, 1]) {
        const pod = cyl(0.055, 0.065, 0.3, std(0xa8c94f, 0.85), 6)
        pod.position.set(x + s * 0.16, 0.72 + (s > 0 ? 0.12 : 0), 0.06)
        pod.rotation.z = s * 0.35
        ripe.add(shadowy(pod))
      }
      for (const s of [-1, 1]) {
        const fruit = ball(0.1, std(0xd94b36, 0.82), 8)
        fruit.position.set(x + s * 0.1, 0.92 + (s > 0 ? 0.08 : 0), 0.02)
        ripe.add(shadowy(fruit))
      }
    }
    return { bare, seeded, sprout, grown, ripe }
  }
  const rows = [stageGroupsFor(-0.7), stageGroupsFor(0.7)]
  for (const row of rows) for (const grp of Object.values(row)) bed.add(grp)
  /** What each row really holds, from `state.world.garden`: one stage shows. */
  const setBeds = (garden?: { seed?: string; growth?: number; stage?: string }[]) => {
    rows.forEach((row, i) => {
      const b = garden?.[i]
      const key = (b?.stage as StageKey | undefined) ?? stageOf(String(b?.seed ?? ''), Number(b?.growth ?? 0))
      for (const [stage, grp] of Object.entries(row)) grp.visible = stage === key
    })
  }
  bed.position.set(-12.1, 0, 14.0)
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
  tree(-13.8, 3.4, 1.25, true)
  tree(-14.2, 6.0, 0.85, false)
  tree(13.2, 12.4, 0.95, true)

  // the loose yard weeds and stones are not random decoration any more: they
  // are the real clutter in state.world.tidy and are drawn below from that record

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
  // the park bench stands clean in the open park, facing the pond
  const parkBenchHome = PROP_HOMES.find((p) => p.name === 'the park bench')!
  bench.position.set(parkBenchHome.x, 0, parkBenchHome.z)
  bench.rotation.y = spotOf('parkbench').face + Math.PI
  group.add(bench)

  const barrow = new THREE.Group()
  const tub = box(1.1, 0.34, 0.66, METAL())
  tub.position.y = 0.5
  barrow.add(shadowy(tub))
  const wheel = cyl(0.28, 0.28, 0.12, std(0x3f4340, 0.8, 0.3), 12)
  wheel.rotation.x = Math.PI / 2
  wheel.position.set(0.64, 0.28, 0)
  barrow.add(shadowy(wheel))
  const hub = cyl(0.08, 0.08, 0.16, std(0x8a8f88, 0.6, 0.4), 8)
  hub.rotation.x = Math.PI / 2
  hub.position.set(0.64, 0.28, 0)
  barrow.add(shadowy(hub))
  for (const s of [-1, 1]) {
    const handle = cyl(0.035, 0.035, 0.86, WOOD2(), 6)
    handle.rotation.z = 1.25
    handle.position.set(-0.74, 0.62, s * 0.22)
    barrow.add(shadowy(handle))
    // the two back legs that hold the tray level when it is parked
    const leg = cyl(0.04, 0.04, 0.36, WOOD2(), 6)
    leg.position.set(-0.32, 0.18, s * 0.24)
    barrow.add(shadowy(leg))
    // the frame rails run from the handles out to the wheel axle
    const rail = cyl(0.03, 0.03, 1.35, WOOD2(), 6)
    rail.rotation.z = Math.PI / 2
    rail.position.set(-0.05, 0.34, s * 0.22)
    barrow.add(shadowy(rail))
  }
  // the load of sand in the tray: shown only while state.sandbox.barrow.loaded
  const barrowLoad = new THREE.Group()
  const loadMain = ball(0.34, std(0xcda86c, 1), 10)
  loadMain.scale.set(1.25, 0.42, 0.78)
  loadMain.position.set(0, 0.68, 0)
  barrowLoad.add(shadowy(loadMain))
  const loadTop = ball(0.2, std(0xd8b377, 1), 8)
  loadTop.scale.set(1.2, 0.45, 0.8)
  loadTop.position.set(0.1, 0.74, 0)
  barrowLoad.add(shadowy(loadTop))
  barrowLoad.visible = false
  barrow.add(barrowLoad)
  // the wheelbarrow stands on the sandbox plot beside the box, long side along z,
  // with its wheel toward the open plot and its handles back toward the walk
  const barrowHome = PROP_HOMES.find((p) => p.name === 'the wheelbarrow')!
  barrow.position.set(barrowHome.x, 0, barrowHome.z)
  barrow.rotation.set(0, Math.PI / 2, 0)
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
  // the watering can stands in a neat row with the garden tools
  const canHome = PROP_HOMES.find((p) => p.name === 'the watering can')!
  can.position.set(canHome.x, 0, canHome.z)
  group.add(can)

  const boards = new THREE.Group()
  for (let i = 0; i < 4; i++) {
    const board = box(2.2, 0.07, 0.34, i % 2 ? WOOD() : WOOD2())
    board.position.set(0, 0.06 + i * 0.075, 0)
    boards.add(shadowy(board))
  }
  // the stack is squared up along the side of the workbench corner
  const boardsHome = PROP_HOMES.find((p) => p.name === 'the stack of boards')!
  boards.position.set(boardsHome.x, 0, boardsHome.z)
  boards.rotation.y = Math.PI / 2
  group.add(boards)

  const ladder = new THREE.Group()
  // the ladder stands on its own two feet by the workbench, not half in the soil
  for (const s of [-1, 1]) {
    const rail = box(0.07, 2.7, 0.07, WOOD())
    rail.position.set(s * 0.28, 1.35, 0)
    ladder.add(shadowy(rail))
  }
  for (let i = 0; i < 6; i++) {
    const rung = box(0.62, 0.05, 0.05, WOOD2())
    rung.position.y = 0.35 + i * 0.4
    ladder.add(shadowy(rung))
  }
  const ladderHome = PROP_HOMES.find((p) => p.name === 'the leaning ladder')!
  ladder.position.set(ladderHome.x, 0, ladderHome.z)
  group.add(ladder)

  const clayPot = new THREE.Group()
  const potMesh = cyl(0.3, 0.22, 0.4, std(0xa9643f, 0.95), 12)
  potMesh.position.y = 0.2
  clayPot.add(shadowy(potMesh))
  // the clay pot stands square on the house plot, clear of the porch step
  const clayHome = PROP_HOMES.find((p) => p.name === 'the clay pot')!
  clayPot.position.set(clayHome.x, 0, clayHome.z)
  group.add(clayPot)

  // the old loose stones had no job, so they are no longer on the map

  // ---- the real yard clutter: sticks, stones and weeds from state.world.tidy ----
  const clutter = new THREE.Group()
  group.add(clutter)
  const buildClutter = (items: TidyItem[]) => {
    for (const child of [...clutter.children]) clutter.remove(child)
    for (const item of items) {
      const g = new THREE.Group()
      g.position.set(item.x, 0, item.z)
      g.userData.tidy = item.id
      if (item.kind === 'stick') {
        for (const [dx, dy, dz, turn] of [
          [-0.1, 0.075, 0.02, 0.22],
          [0.13, 0.1, -0.03, -0.42],
        ] as [number, number, number, number][]) {
          const wood = cyl(0.035, 0.04, 0.56, WOOD2(), 6)
          wood.position.set(dx, dy, dz)
          wood.rotation.z = Math.PI / 2
          wood.rotation.y = turn
          g.add(shadowy(wood))
        }
      } else if (item.kind === 'stone') {
        const r = 0.17
        const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), STONE())
        stone.position.y = r * 0.55
        stone.rotation.set(item.x * 1.7, item.z * 2.1, r * 9)
        stone.scale.y = 0.65
        g.add(shadowy(stone))
      } else {
        // a real weed tuft: taller than the grass, with broad leaves at its foot
        for (let b = 0; b < 5; b++) {
          const blade = cyl(0.008, 0.03, 0.34 + ((b * 7) % 3) * 0.07, b % 2 ? LEAF() : GRASS(), 4)
          blade.position.set((b - 2) * 0.055, 0.17, b % 2 ? 0.04 : -0.04)
          blade.rotation.z = (b - 2) * 0.25
          g.add(shadowy(blade))
        }
        for (let l = 0; l < 2; l++) {
          const leaf = ball(0.12, l ? LEAF2() : LEAF(), 6)
          leaf.scale.set(1, 0.62, 1)
          leaf.position.set(l ? 0.13 : -0.13, 0.13, 0.02)
          g.add(shadowy(leaf))
        }
      }
      clutter.add(g)
    }
  }

  const lantern = new THREE.Group()
  const lampPost = cyl(0.06, 0.08, 1.9, METAL(), 8)
  lampPost.position.y = 0.95
  lantern.add(shadowy(lampPost))
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cf,
    emissive: 0xffcf8a,
    emissiveIntensity: 0.04,
    roughness: 0.4,
  })
  const glass = box(0.22, 0.28, 0.22, glassMat)
  glass.position.y = 2.0
  lantern.add(shadowy(glass))
  const cap = cyl(0.16, 0.06, 0.1, METAL(), 8)
  cap.position.y = 2.19
  lantern.add(cap)
  const lanternLight = new THREE.PointLight(0xffc98a, 0, 8, 2)
  lanternLight.position.y = 2
  lantern.add(lanternLight)
  // the path lantern stands at the edge of the path, not in the open grass
  lantern.position.set(-6, 0, 6.2)
  group.add(lantern)

  // the sandbox on its own plot: ground, edge, house-sized wooden box, sand,
  // bucket and the real holes and mounds he makes
  const sandboxBox = makeSandbox()
  group.add(sandboxBox.group)

  // ---- the statue in the sand --------------------------------------------
  //
  // His own choice stands here, and it grows in five visible steps. The plinth
  // is always there, so an empty sandbox and a statue he has just begun look
  // different from each other. The numbers of every piece come from
  // `statueParts`, so the page and the check read the same steps.
  const statue = new THREE.Group()
  statue.position.set(SANDBOX.statue.x, 0, SANDBOX.statue.z)
  const stoneMat = () => std(0xb9b3a6, 1)
  const plinth = box(1.05, 0.2, 1.05, stoneMat())
  plinth.position.y = 0.1
  statue.add(shadowy(plinth))
  const carved = new THREE.Group()
  carved.position.y = 0.2
  statue.add(carved)
  // -1 is "not read yet", so the first read of his file always builds the work
  let carvedAt = -1
  const setStatue = (stage: number, words: string) => {
    const n = Math.max(0, Math.min(STATUE_STAGES, Math.floor(Number.isFinite(stage) ? stage : 0)))
    statue.userData.words = words
    if (n === carvedAt) return
    carvedAt = n
    for (const child of [...carved.children]) carved.remove(child)
    const parts = statueParts(n)
    const h = parts.height
    // 1: the clay is heaped up in the middle of the plinth
    if (n >= 1) {
      const heap = ball(Math.max(0.2, h * 0.9), stoneMat())
      heap.scale.y = 0.32
      heap.position.y = Math.max(0.06, h * 0.1)
      carved.add(shadowy(heap))
    }
    // 2: the block is squared off. 3: shoulders. 4: a head. 5: arms.
    if (n >= 2) {
      const body = box(Math.max(0.3, h * 0.34), h * 0.62, Math.max(0.28, h * 0.28), stoneMat())
      body.position.y = h * 0.31
      carved.add(shadowy(body))
    }
    if (n >= 3) {
      for (const side of [-1, 1]) {
        const shoulder = ball(Math.max(0.1, h * 0.14), stoneMat())
        shoulder.position.set(side * h * 0.2, h * 0.63, 0)
        carved.add(shadowy(shoulder))
      }
    }
    if (parts.head) {
      const head = ball(Math.max(0.1, h * 0.13), stoneMat())
      head.position.y = h * 0.79
      carved.add(shadowy(head))
    }
    if (parts.arms) {
      for (const side of [-1, 1]) {
        const arm = box(Math.max(0.06, h * 0.08), h * 0.44, Math.max(0.06, h * 0.08), stoneMat())
        arm.position.set(side * h * 0.21, h * 0.5, 0)
        arm.rotation.z = side * 0.16
        carved.add(shadowy(arm))
      }
    }
  }
  group.add(statue)

  // ---- clouds and birds --------------------------------------------------

  let seed = 7
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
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
  bird(-13.0, 0.24, 5.8, 1)
  bird(-12.5, 0.24, 6.2, 0.9)
  // the third bird rests on the cap of the park lamp post
  bird(-9.7, 2.89, 4.9, 1.1)

  // ---- the four spots ----------------------------------------------------

  // the street stands on the open ground to the right: its paving, and the art
  // studio, a real place he can walk into and paint in, on its own plot
  group.add(makeStreet())
  // the new small street and its three clear lots for 52b, on the right side
  group.add(makeSmallStreet())
  const studio = makeStudio()
  const studioSpot = spotOf('studio')
  studio.group.position.set(studioSpot.x, 0, studioSpot.z)
  group.add(studio.group)
  group.add(
    (() => {
      // the plot's path runs at the door's own z (local door z 0.6)
      const plot = makePlot({ front: 3.8, back: 3.8, half: 3.75, pathZ: 0.6, stopX: -2.1, pathFrom: -4.55, lampSide: -1 })
      plot.position.set(studioSpot.x, 0, studioSpot.z)
      return plot
    })(),
  )
  // the journaling place: the next front along the street, with the desk and
  // the paper inside it
  const journal = makeJournal()
  const journalSpot = spotOf('journal')
  journal.group.position.set(journalSpot.x, 0, journalSpot.z)
  group.add(journal.group)
  group.add(
    (() => {
      const plot = makePlot({ front: 4.05, back: 4.25, half: 3.6, pathZ: -0.6, stopX: 2.1, pathFrom: 4.25, lampSide: 1 })
      plot.position.set(journalSpot.x, 0, journalSpot.z)
      return plot
    })(),
  )
  // the internet cafe: the last front along the street, with its own squared
  // plot, a computer desk and chair inside, and a sign over the door
  const netcafe = makeNetCafe()
  const netcafeSpot = spotOf('netcafe')
  netcafe.group.position.set(netcafeSpot.x, 0, netcafeSpot.z)
  group.add(netcafe.group)
  group.add(
    (() => {
      const plot = makePlot({ front: 3.8, back: 3.8, half: 3.6, pathZ: 0.6, stopX: -2.1, pathFrom: -4.55, lampSide: 1 })
      plot.position.set(netcafeSpot.x, 0, netcafeSpot.z)
      return plot
    })(),
  )
  // the street bench stands on the paving between the two fronts, facing the park
  const streetBench = makeBench()
  const benchSpot = spotOf('streetbench')
  streetBench.group.position.set(benchSpot.x, 0, benchSpot.z)
  streetBench.group.rotation.y = Math.PI
  group.add(streetBench.group)

  // piece 52b: the three lots of the new street are filled. The two storefronts
  // face east onto the road (turned a half circle from their local -x front).
  const lotStudio = makeLotArtStudio()
  lotStudio.group.position.set(19.6, 0, -9)
  lotStudio.group.rotation.y = Math.PI
  group.add(lotStudio.group)
  const lotJournal = makeLotJournalNook()
  lotJournal.group.position.set(19.6, 0, 7.5)
  lotJournal.group.rotation.y = Math.PI
  group.add(lotJournal.group)
  const lotBench = makeLotBench()
  group.add(lotBench.group)

  // the six new landmarks: greenhouse, workbench corner, footbridge, park
  // notice board, small jetty and fire pit
  group.add(makeLandmarks())
  // the small keepsakes he makes at the places he visits
  const keepsakes = makeKeepsakes()
  group.add(keepsakes.group)
  // benches, lamps, pots, crates, a fence post, stepping stones, reeds, a lamp
  // post, a sign and a laundry line
  group.add(makeDetails())

  // The easel and the writing desk live in the studio and the journaling place
  // now. The yard keeps only the notice board and the seat by the water.
  const props = makeProps()
  for (const [key, prop] of Object.entries(props)) {
    if (key === 'easel' || key === 'desk') continue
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
    // the same hour the header clock shows. Night is dark; the lamp and the
    // porch light come on. Day keeps the old brightness.
    const look = lightFor(h)
    const raw = Math.sin(((h - 5.5) / 24) * Math.PI * 2) * 0.5 + 0.5
    const dayness = look.lamp ? look.dayness : 0.62 + 0.38 * Math.max(0, raw)
    const arc = Math.max(0.08, Math.min(0.92, (h - 6) / 13))
    const angle = Math.PI * arc
    const sx = Math.cos(angle) * 20
    const sy = look.lamp ? 4 : 9 + Math.sin(angle) * 13
    sun.position.set(sx, Math.max(look.lamp ? 4 : 9, sy), -6 - Math.cos(angle) * 3)
    sun.target.position.set(0, 0.4, 0)
    sun.intensity = look.lamp ? 0.08 : 2.0 + dayness * 1.3
    sun.color.setHSL(0.1, 0.3 + (1 - dayness) * 0.32, look.lamp ? 0.35 : 0.68 + dayness * 0.16)

    hemi.intensity = look.lamp ? 0.06 : 1.15 + dayness * 0.45
    hemi.color.setHex(look.lamp ? 0x1a2430 : dayness > 0.85 ? 0xe8f2f8 : 0xf6e8d2)
    hemi.groundColor.setHex(look.lamp ? 0x10140e : dayness > 0.85 ? 0x6b7a4e : 0x5d6242)

    const evening = h > 15.5 || h < 8
    if (look.lamp) {
      skyUniforms.top.value.setHex(0x070b10)
      skyUniforms.bottom.value.setHex(0x14110e)
      skyUniforms.glow.value.setHex(0xffb37a)
    } else {
      skyUniforms.top.value.copy(evening ? topEvening : topDay).lerp(topDawn, h > 4 && h < 7 ? 0.5 : 0)
      skyUniforms.bottom.value.copy(evening ? lowEvening : lowDay).lerp(lowDawn, h > 4 && h < 7 ? 0.4 : 0)
      skyUniforms.glow.value.setHex(evening ? 0xffb37a : 0xfff0cf)
    }
    skyUniforms.sunDir.value.copy(sun.position).normalize()
    ;(field.material as THREE.MeshStandardMaterial).color.setHex(
      look.lamp ? 0x10160e : dayness > 0.9 ? 0x7b8b52 : 0x74834e,
    )
    for (const bulb of house.lights) bulb.intensity = look.lamp ? 1.5 : 0
    lanternLight.intensity = look.lamp ? 1.3 : 0
    glassMat.emissiveIntensity = look.lamp ? 1.2 : 0.04
  }
  setHour(11)

  // ---- the things he can pick up and put somewhere else -------------------

  const movable: Record<string, THREE.Object3D> = {
    'the watering can': can,
    'the stack of boards': boards,
    'the wheelbarrow': barrow,
    'the clay pot': clayPot,
    'the park bench': bench,
  }
  const base = new Map<THREE.Object3D, { x: number; z: number }>()
  for (const g of Object.values(movable)) base.set(g, { x: g.position.x, z: g.position.z })

  // ---- the changes he made to his own yard -------------------------------
  //
  // Corbin's sixth item: what he builds, moves, plants, mends and digs stands in
  // the yard and stays there. Every piece is big enough to read on a phone, and
  // the sizes come from the change itself, so a wall is a wall and a seed grows
  // with the days that really passed.
  const changed = new THREE.Group()
  group.add(changed)
  let changedSig = ''
  const grownOf = (change: YardChange, now: number): number => {
    if (change.kind !== 'plant') return 1
    const hours = (now - Date.parse(change.at)) / 3_600_000
    if (!Number.isFinite(hours) || hours <= 0) return 0
    return Math.max(0, Math.min(1, hours / 72))
  }
  const setChanges = (list: YardChange[]) => {
    const now = Date.now()
    const safe = (list ?? []).filter((c) => Number.isFinite(c.x) && Number.isFinite(c.z))
    const sig = safe
      .map((c) => `${c.id}:${c.kind}:${c.what}:${c.x.toFixed(2)},${c.z.toFixed(2)}:${c.kind === 'plant' ? Math.round(grownOf(c, now) * 10) : ''}`)
      .join('|')
    if (sig === changedSig) return
    changedSig = sig
    for (const child of [...changed.children]) changed.remove(child)
    for (const c of safe) {
      const g = new THREE.Group()
      g.position.set(c.x, 0, c.z)
      g.userData.change = c.id
      const put = (mesh: THREE.Object3D): THREE.Object3D => {
        g.add(shadowy(mesh))
        return mesh
      }
      const grown = grownOf(c, now)
      if (c.kind === 'build' && c.what === 'wall') {
        // two rows of stone, knee high and wide enough to read at arm's length
        for (let row = 0; row < 2; row++)
          for (let i = 0; i < 4; i++) {
            const stone = box(0.58, 0.3, 0.32, STONE())
            stone.position.set((i - 1.5) * 0.62 + (row ? 0.16 : 0), 0.16 + row * 0.31, row ? 0.06 : -0.06)
            stone.rotation.y = row ? 0.05 : -0.04
            put(stone)
          }
      } else if (c.kind === 'build' && c.what === 'stack') {
        for (let i = 0; i < 3; i++) {
          const stone = ball(0.3 - i * 0.06, STONE())
          stone.scale.y = 0.72
          stone.position.set(i % 2 ? 0.08 : -0.08, 0.2 + i * 0.34, 0)
          put(stone)
        }
      } else if (c.kind === 'build' && c.what === 'shelter') {
        for (const side of [-0.6, 0.6]) {
          const post = cyl(0.07, 0.08, 1.3, WOOD())
          post.position.set(side, 0.65, 0)
          put(post)
        }
        const roof = box(1.8, 0.12, 1.1, WOOD2())
        roof.position.set(0, 1.34, 0)
        roof.rotation.z = 0.05
        put(roof)
      } else if (c.kind === 'build' && c.what === 'path') {
        for (let i = 0; i < 3; i++) {
          const flag = box(0.56, 0.07, 0.44, STONE())
          flag.position.set((i - 1) * 0.62, 0.04, i % 2 ? 0.1 : -0.1)
          flag.rotation.y = i * 0.08
          put(flag)
        }
      } else if (c.kind === 'move' && c.what === 'bench') {
        const seat = box(1.1, 0.1, 0.36, WOOD())
        seat.position.y = 0.42
        put(seat)
        for (const side of [-0.42, 0.42]) {
          const leg = box(0.1, 0.4, 0.3, WOOD2())
          leg.position.set(side, 0.2, 0)
          put(leg)
        }
      } else if (c.kind === 'move' && c.what === 'pot') {
        const body = cyl(0.26, 0.2, 0.42, std(0xa9603f, 0.92))
        body.position.y = 0.21
        put(body)
      } else if (c.kind === 'move' && c.what === 'stump') {
        const stump = cyl(0.28, 0.32, 0.46, WOOD2())
        stump.position.y = 0.23
        put(stump)
      } else if (c.kind === 'move') {
        const stone = ball(0.34, STONE())
        stone.scale.y = 0.74
        stone.position.y = 0.24
        put(stone)
      } else if (c.kind === 'plant') {
        // the soil is always there; what stands in it is the days that passed
        const mound = cyl(0.26, 0.3, 0.12, SOIL())
        mound.position.y = 0.06
        put(mound)
        if (grown > 0.02) {
          const h = 0.16 + 0.85 * grown
          const stem = cyl(0.025, 0.035, h, LEAF())
          stem.position.y = 0.1 + h / 2
          put(stem)
        }
        if (grown > 0.3)
          for (const side of [-1, 1]) {
            const leaf = box(0.3 + 0.2 * grown, 0.02, 0.16, LEAF2())
            leaf.position.set(side * (0.1 + 0.12 * grown), 0.34 + grown * 0.4, 0)
            leaf.rotation.z = side * 0.4
            put(leaf)
          }
        if (grown > 0.78) {
          const pod = cyl(0.03, 0.03, 0.24, std(0x6f9c3f, 0.9), 5)
          pod.rotation.z = 0.5
          pod.position.set(0.1, 0.42 + grown * 0.55, 0)
          put(pod)
        }
      } else if (c.kind === 'repair' && c.what !== 'house') {
        // old file records of things no longer in the park draw nothing
        continue
      } else if (c.kind === 'repair') {
        // a board over the worn edge of the house
        const patch = box(0.95, 0.9, 0.09, WOOD2())
        patch.position.set(0, 0.62, 0)
        patch.rotation.y = 0.12
        put(patch)
      } else if (c.what === 'rake') {
        for (let i = 0; i < 5; i++) {
          const line = box(0.9, 0.02, 0.05, SOIL())
          line.position.set(0, 0.03, (i - 2) * 0.14)
          put(line)
        }
      } else if (c.what === 'clear') {
        const swept = cyl(0.5, 0.5, 0.03, GRASS())
        swept.position.y = 0.02
        put(swept)
      } else {
        // a hole, and the soil that came out of it
        const hole = cyl(0.42, 0.3, 0.22, std(0x2f2318, 1))
        hole.position.y = 0.05
        put(hole)
        const heap = ball(0.2, SOIL())
        heap.scale.y = 0.5
        heap.position.set(0.52, 0.1, 0.1)
        put(heap)
      }
      changed.add(g)
    }
  }
  // The page draws the yard from the tidy record: fewer sticks, stones and weeds
  // after each real act, and a swept path with pale flags and no dirt.
  let tidySig = ''
  const setTidy = (tidy?: TidyRecord | null) => {
    const shown: TidyRecord = tidy && Array.isArray(tidy.items) ? tidy : initialTidy()
    const sig = `${shown.items.map((i) => i.id).join(',')}|${shown.pathSwept ? 'swept' : 'dirty'}`
    if (sig === tidySig) return
    tidySig = sig
    buildClutter(shown.items)
    pathDirt.visible = !shown.pathSwept
    for (const flat of pathFlags) {
      const mat = flat.material as THREE.MeshStandardMaterial
      if (mat && mat.color) mat.color.setHex(shown.pathSwept ? 0xc9c4b4 : 0x8f8b7a)
    }
  }

  // the sandbox record moves the bucket and the wheelbarrow for real
  const setSandbox = (work?: SandboxWork | null) => {
    const shown = sandboxBox.setWork(work)
    barrow.position.x = shown.barrow.x
    barrow.position.z = shown.barrow.z
    barrowLoad.visible = Boolean(shown.barrow.loaded)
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

  setTidy(undefined)
  setSandbox(undefined)
  return {
    group,
    props,
    setTidy,
    setSandbox,
    setKeepsakes: keepsakes.setKeepsakes,
    setInside: (place: string | null) => house.fadeWalls(place === 'house' ? 0.14 : 1),
    setPicture: (m?: Made) => {
      props.easel.setPicture?.(m)
      // the canvas in the studio shows the same picture, so a painting made
      // there is on the wall he painted it in
      studio.setPicture?.(m)
    },
    setThought: (m?: Made) => props.board.setThought?.(m),
    setNote: (text: string) => {
      journal.setNote(text)
      lotJournal.setNote(text)
    },
    setPictures: (list: Made[]) => lotStudio.setPictures(list),
    setHour,
    setStatue,
    setBeds,
    setChanges,
    animate,
  }
}

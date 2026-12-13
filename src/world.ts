import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { CreatureState, Drawing, PaletteKey, Weather } from '../shared/types'
import { REPAIRS } from '../shared/house'
import { PLACES, placeOf } from '../scripts/mind/manifest'
import { makeRobot, type Robot } from './robot'
import { DOOR_SPOT, HOUSE, inHouse, makeHouse, onPorch } from './house'
import { makeRoomShell, ROOM_VIEW, roomOf } from './rooms'

/**
 * The island: the rock, the sea, the light of the hour, the yard, the house,
 * and Rivet himself. The camera can be let go to roam the map, or locked on
 * to him and carried along.
 */

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** the island's profile, radius to height. Used for the mesh and for feet. */
const PROFILE: [number, number][] = [
  [0, 0.31],
  [0.9, 0.3],
  [1.7, 0.27],
  [2.4, 0.225],
  [2.9, 0.15],
  [3.22, 0.02],
  [3.4, -0.38],
  [3.32, -1.0],
  [2.95, -1.75],
]

const groundY = (r: number): number => {
  for (let i = 1; i < PROFILE.length; i++) {
    const [r1, y1] = PROFILE[i - 1]
    const [r2, y2] = PROFILE[i]
    if (r <= r2) {
      const t = (r - r1) / (r2 - r1)
      return y1 + (y2 - y1) * Math.min(1, Math.max(0, t))
    }
  }
  return -1.75
}

/** The height of the surface his feet stand on, house floor or rock. */
export const footY = (x: number, z: number): number => {
  if (inHouse(x, z)) return HOUSE.floor
  if (onPorch(x, z)) return HOUSE.porchY
  return groundY(Math.hypot(x, z))
}

/**
 * Which way he stands when he stops: his own work, never the camera. A place on
 * the edge of the island looks out at the water. A room looks at its furniture.
 */
const FACE_ANGLE: Record<string, number> = {
  // indoors: at his own bench, counter or cot
  kitchen: Math.PI,
  workshop: 0.15,
  bunk: Math.PI,
  // outdoors: at his work, looking out or along the shore, never at the lens
  yard: -1.1,
  porch: -0.6,
  eastside: -Math.PI / 2,
  lamp: -1.3,
  pool: 0.9,
  bench: -1.25,
  rail: 0.9,
  mirror: -1.0,
}

/** The angle a place has him face while he stands there. Never the camera. */
const faceFor = (place: string, x: number, z: number): number =>
  FACE_ANGLE[place] ?? Math.atan2(x, z) + 0.9

const C = {
  moss: 0x36453c,
  mossDark: 0x2b352f,
  rock: 0x4d5450,
  iron: 0x33383b,
  accent: 0xe8a765,
}

const std = (color: number, opts: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...opts })

const box = (w: number, h: number, d: number, mat: THREE.Material) =>
  new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)

/** The ten colours his pictures may use. The feed uses the same names. */
const PICTURE_INK: Record<PaletteKey, string> = {
  wall: '#8f948c',
  wood: '#8a6a4a',
  dark: '#2b2f31',
  iron: '#5b6167',
  glow: '#e8a765',
  plant: '#5d7d5c',
  cloth: '#b9ab90',
  sky: '#2c3f4a',
  sea: '#1d3d46',
  paper: '#e7e0d2',
}

/** Colours reused every frame, so the loop never makes a new one. */
const SKY = {
  topNight: new THREE.Color(0x070d12),
  topDay: new THREE.Color(0x273a44),
  horizonNight: new THREE.Color(0x15232c),
  horizonDay: new THREE.Color(0x62777c),
  dusk: new THREE.Color(0x7a5a45),
  cloud: new THREE.Color(0x475157),
  mist: new THREE.Color(0x69736f),
  storm: new THREE.Color(0x1a2125),
}
const scratch = { top: new THREE.Color(), horizon: new THREE.Color(), haze: new THREE.Color() }

/** What each kind of weather does to the air. */
const WEATHER_AIR: Record<Weather, { fog: number; rain: number; haze: number; hazeAmt: number }> = {
  clear: { fog: 0.021, rain: 0, haze: 0, hazeAmt: 0 },
  cloud: { fog: 0.029, rain: 0, haze: 0, hazeAmt: 0.4 },
  mist: { fog: 0.085, rain: 0, haze: 0, hazeAmt: 0.8 },
  rain: { fog: 0.042, rain: 0.55, haze: 0, hazeAmt: 0.34 },
  storm: { fog: 0.058, rain: 1, haze: 0, hazeAmt: 0.62 },
}

export type Tap = { place: string; label: string }

export type World = {
  robot: Robot
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  controls: OrbitControls
  update: (t: number, dt: number, state: CreatureState) => void
  resize: (w: number, h: number) => void
  /** lock the camera to Rivet, or let it go */
  setLock: (on: boolean) => void
  isLocked: () => boolean
  /** put the camera back where it started */
  reset: () => void
  /**
   * What the person put a finger on, as a place. `label` is a short plain
   * phrase: 'the workshop, inside the house'. null when the tap missed.
   */
  tapAt: (clientX: number, clientY: number) => Tap | null
  /** hang his latest picture on the workshop wall, or take it down */
  setPicture: (drawing: Drawing | null) => void
  dispose: () => void
}

export function makeWorld(canvas: HTMLCanvasElement): World {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2.5 })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.setClearColor(0x080b0d, 1)

  const scene = new THREE.Scene()
  const fog = new THREE.FogExp2(0x0b1418, 0.021)
  scene.fog = fog

  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 220)
  const HOME_TARGET = new THREE.Vector3(0, 0.45, 0.35)
  const HOME_CAM = new THREE.Vector3(1.1, 7.2, 6.6)
  camera.position.copy(HOME_CAM)
  camera.lookAt(HOME_TARGET)

  // a soft studio environment, only so the metal has something to catch
  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = env.texture
  scene.environmentIntensity = 0.26

  // sky
  const skyUniforms = {
    uTop: { value: new THREE.Color(0x070d12) },
    uHorizon: { value: new THREE.Color(0x15232c) },
  }
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(90, 24, 16),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        varying vec3 vWorld;
        void main() {
          float h = normalize(vWorld).y;
          float k = smoothstep(-0.06, 0.6, h);
          vec3 c = mix(uHorizon, uTop, k);
          gl_FragColor = vec4(pow(c, vec3(0.4545)), 1.0);
        }`,
    }),
  )
  sky.frustumCulled = false
  scene.add(sky)

  // stars
  const starCount = 140
  const starPos = new Float32Array(starCount * 3)
  for (let i = 0; i < starCount; i++) {
    const a = Math.random() * Math.PI * 2
    const y = 0.06 + Math.random() * 0.9
    const r = Math.sqrt(1 - y * y)
    starPos[i * 3] = Math.cos(a) * r * 70
    starPos[i * 3 + 1] = y * 70
    starPos[i * 3 + 2] = Math.sin(a) * r * 70
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  const starMat = new THREE.PointsMaterial({
    color: 0xdfe7ea,
    size: 0.42,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  })
  scene.add(new THREE.Points(starGeo, starMat))

  // sea
  const waterUniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(0x0b2129) },
    uShallow: { value: new THREE.Color(0x1d3d46) },
    uSky: { value: new THREE.Color(0x0b1418) },
    uDay: { value: 0 },
  }
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(150, 150),
    new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      fog: false,
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uDay;
        uniform vec3 uDeep;
        uniform vec3 uShallow;
        uniform vec3 uSky;
        varying vec3 vWorld;
        void main() {
          float x = vWorld.x;
          float z = vWorld.z;
          float w = sin(x * 0.9 + uTime * 0.32) * 0.5
                  + sin(z * 1.35 - uTime * 0.24) * 0.35
                  + sin((x + z) * 0.42 + uTime * 0.13) * 0.3;
          float band = smoothstep(0.35, 0.95, w) * 0.5;
          vec3 c = mix(uDeep, uShallow, 0.28 + band);
          float far = smoothstep(6.0, 26.0, length(vWorld.xz));
          c += uSky * far * (0.35 + 0.5 * uDay);
          gl_FragColor = vec4(pow(c, vec3(0.4545)), 1.0);
        }`,
    }),
  )
  water.rotation.x = -Math.PI / 2
  water.position.y = -0.62
  scene.add(water)

  /** everything a finger may land on: the ground, the house and what he built */
  const pickables: THREE.Object3D[] = []

  // rain: short lines that fall and are put back at the top. One geometry.
  const RAIN_COUNT = 280
  const rainPos = new Float32Array(RAIN_COUNT * 6)
  const rainGeo = new THREE.BufferGeometry()
  const rainAttr = new THREE.BufferAttribute(rainPos, 3)
  rainAttr.setUsage(THREE.DynamicDrawUsage)
  rainGeo.setAttribute('position', rainAttr)
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xa8bfc6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  })
  const rain = new THREE.LineSegments(rainGeo, rainMat)
  rain.frustumCulled = false
  rain.visible = false
  scene.add(rain)
  const rainDrop = new Float32Array(RAIN_COUNT * 3)
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainDrop[i * 3] = (Math.random() - 0.5) * 9
    rainDrop[i * 3 + 1] = Math.random() * 5.5
    rainDrop[i * 3 + 2] = (Math.random() - 0.5) * 9
  }


  // the island. The profile runs bottom to top, so the faces look outward.
  const lathe = PROFILE.map(([r, y]) => new THREE.Vector2(r, y)).reverse()
  const island = new THREE.Mesh(
    new THREE.LatheGeometry(lathe, 64),
    std(C.moss, { roughness: 0.96, metalness: 0, side: THREE.DoubleSide }),
  )
  scene.add(island)
  pickables.push(island)

  // a lid on the top of the lathe, so no hole shows at the centre
  const cap = new THREE.Mesh(new THREE.CircleGeometry(PROFILE[0][0] + 0.001, 24), std(C.moss, { roughness: 0.96 }))
  cap.rotation.x = -Math.PI / 2
  cap.position.y = PROFILE[0][1]
  scene.add(cap)
  pickables.push(cap)

  // scattered rock and moss
  const rockGeo = new THREE.DodecahedronGeometry(1, 0)
  const rocks = new THREE.InstancedMesh(rockGeo, std(C.rock, { roughness: 0.9, flatShading: true }), 30)
  const dummy = new THREE.Object3D()
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + Math.random() * 0.4
    const r = i < 20 ? 2.95 + Math.random() * 0.38 : 1.8 + Math.random() * 1.1
    const s = 0.07 + Math.random() * 0.13
    dummy.position.set(Math.cos(a) * r, groundY(r) + s * 0.3, Math.sin(a) * r)
    dummy.rotation.set(Math.random(), Math.random() * Math.PI, Math.random())
    dummy.scale.set(s * 1.3, s, s)
    dummy.updateMatrix()
    rocks.setMatrixAt(i, dummy.matrix)
  }
  scene.add(rocks)
  pickables.push(rocks)

  const clumps = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 7, 5),
    std(C.mossDark, { roughness: 1 }),
    18,
  )
  for (let i = 0; i < 18; i++) {
    // only in the yard, not through the house floor
    let x = 0
    let z = 0
    for (let tries = 0; tries < 8; tries++) {
      const a = Math.random() * Math.PI * 2
      const r = 1.6 + Math.random() * 1.5
      x = Math.cos(a) * r
      z = Math.sin(a) * r + 0.8
      if (!inHouse(x, z) && !onPorch(x, z) && z > 0.4) break
    }
    const s = 0.1 + Math.random() * 0.14
    dummy.position.set(x, footY(x, z) - s * 0.2, z)
    dummy.rotation.set(0, Math.random() * 3, 0)
    dummy.scale.set(s * 1.5, s * 0.5, s * 1.4)
    dummy.updateMatrix()
    clumps.setMatrixAt(i, dummy.matrix)
  }
  scene.add(clumps)
  pickables.push(clumps)

  // things to use in the yard
  const lamps: THREE.Group[] = []
  const at = (key: string, outward = 1.12): THREE.Vector3 => {
    const place = PLACES.find((p) => p.key === key) ?? PLACES[0]
    const [x, , z] = place.pos
    const r = Math.hypot(x, z) * outward
    const a = Math.atan2(z, x)
    return new THREE.Vector3(Math.cos(a) * r, groundY(r), Math.sin(a) * r)
  }

  const standAt = (key: string): THREE.Vector3 => {
    const place = placeOf(key)
    return new THREE.Vector3(place.pos[0], footY(place.pos[0], place.pos[2]), place.pos[2])
  }

  // lamp post
  {
    const g = new THREE.Group()
    const p = at('lamp')
    g.position.copy(p)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.1, 12), std(C.iron, { metalness: 0.6, roughness: 0.5 }))
    base.position.y = 0.05
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.9, 10), std(C.iron, { metalness: 0.7, roughness: 0.45 }))
    post.position.y = 1.0
    const head = box(0.2, 0.17, 0.2, std(C.iron, { metalness: 0.6, roughness: 0.5 }))
    head.position.y = 1.95
    const capCone = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.1, 8), std(C.iron, { metalness: 0.6, roughness: 0.5 }))
    capCone.position.y = 2.07
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x2a1d13, emissive: C.accent, emissiveIntensity: 1.6 }),
    )
    bulb.position.y = 1.9
    const light = new THREE.PointLight(0xffb277, 2.4, 7.5, 1.9)
    light.position.y = 1.9
    g.add(base, post, head, capCone, bulb, light)
    g.userData.lamp = { bulb, light }
    scene.add(g)
    lamps.push(g)
    pickables.push(g)
  }

  // bench
  {
    const g = new THREE.Group()
    g.position.copy(at('bench'))
    const mat = std(C.rock, { roughness: 0.95 })
    const seat = box(1.35, 0.09, 0.42, mat)
    seat.position.y = 0.42
    const legA = box(0.16, 0.4, 0.36, mat)
    legA.position.set(-0.48, 0.2, 0)
    const legB = legA.clone()
    legB.position.x = 0.48
    g.add(seat, legA, legB)
    scene.add(g)
    pickables.push(g)
  }

  // tide pool
  {
    const g = new THREE.Group()
    g.position.copy(at('pool', 1.28))
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0d2b32,
      roughness: 0.12,
      metalness: 0.55,
      envMapIntensity: 1.4,
    })
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 32), waterMat)
    disc.rotation.x = -Math.PI / 2
    disc.position.y = 0.035
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.085, 8, 32), std(C.rock, { roughness: 0.95 }))
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.02
    g.add(disc, ring)
    scene.add(g)
    pickables.push(g)
  }

  // rail at the cliff edge
  {
    const g = new THREE.Group()
    g.position.copy(at('rail'))
    g.rotation.y = 0.5
    const mat = std(C.iron, { metalness: 0.55, roughness: 0.55 })
    for (let i = 0; i < 4; i++) {
      const post = box(0.055, 0.52, 0.055, mat)
      post.position.set(-1.35 + i * 0.9, 0.26, 0)
      g.add(post)
    }
    const top = box(2.95, 0.05, 0.07, mat)
    top.position.y = 0.5
    const mid = box(2.95, 0.035, 0.05, mat)
    mid.position.y = 0.28
    g.add(top, mid)
    scene.add(g)
    pickables.push(g)
  }

  // mirror and wardrobe
  {
    const g = new THREE.Group()
    g.position.copy(at('mirror'))
    g.rotation.y = 0.35
    const frame = box(0.64, 1.04, 0.06, std(0x3c3a36, { metalness: 0.45, roughness: 0.6 }))
    frame.position.set(-0.42, 0.66, 0)
    frame.rotation.x = -0.07
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.92),
      new THREE.MeshStandardMaterial({ color: 0xc9dcdd, metalness: 1, roughness: 0.05, envMapIntensity: 1.6 }),
    )
    glass.position.set(-0.42, 0.66, 0.035)
    glass.rotation.x = -0.07
    const legA = box(0.05, 0.2, 0.28, std(0x33312d, { roughness: 0.8 }))
    legA.position.set(-0.42, 0.1, 0.04)
    const cupboard = box(0.62, 1.1, 0.4, std(0x4a4a46, { roughness: 0.8, metalness: 0.2 }))
    cupboard.position.set(0.42, 0.55, -0.1)
    const drawerLine = box(0.5, 0.012, 0.02, std(0x2c2b28, { roughness: 0.9 }))
    for (const y of [0.42, 0.72]) {
      const line = drawerLine.clone()
      line.position.set(0.42, y, 0.105)
      g.add(line)
    }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), std(C.accent, { metalness: 0.7, roughness: 0.3 }))
    knob.position.set(0.42, 0.57, 0.115)
    g.add(frame, glass, legA, cupboard, knob)
    scene.add(g)
    pickables.push(g)
  }

  // the house
  const house = makeHouse()
  scene.add(house.group)
  pickables.push(house.group)
  const shell = makeRoomShell(house.group)

  // the far light, out past the rail
  const farLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffc48a, transparent: true, opacity: 0, fog: false }),
  )
  farLight.position.set(-9, 0.35, -26)
  scene.add(farLight)

  /* ------------------------------------------------- he is master of his world */

  const powerRoot = new THREE.Group()
  scene.add(powerRoot)
  pickables.push(powerRoot)

  const powerMat = {
    /** land he lifted: moss over rock, so a mound reads as ground and not a drum */
    land: std(0x46543f, { roughness: 0.97, flatShading: true }),
    stone: std(0x59605c, { roughness: 0.95, flatShading: true }),
    stoneDark: std(0x464b48, { roughness: 0.96, flatShading: true }),
    wood: std(0x6b5844, { roughness: 0.95 }),
    leaf: std(0x4c6b4c, { roughness: 0.95, flatShading: true }),
    leafLight: std(0x5f7f57, { roughness: 0.95, flatShading: true }),
    herb: std(0x6a8352, { roughness: 0.95 }),
    bloom: std(0xc9a35e, { roughness: 0.8, metalness: 0.1 }),
    iron: std(0x33383b, { metalness: 0.55, roughness: 0.5 }),
  }

  const raisedNodes = new Map<string, THREE.Mesh>()
  const plantNodes = new Map<string, THREE.Group>()
  const buildNodes = new Map<string, THREE.Group>()

  const makePlant = (kind: string): THREE.Group => {
    const g = new THREE.Group()
    if (kind === 'tree') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.052, 0.46, 6), powerMat.wood)
      trunk.position.y = 0.23
      g.add(trunk)
      const leafA = new THREE.Mesh(new THREE.SphereGeometry(0.21, 7, 5), powerMat.leaf)
      leafA.position.set(0, 0.58, 0)
      leafA.scale.set(1, 0.9, 1)
      const leafB = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 5), powerMat.leafLight)
      leafB.position.set(0.11, 0.5, 0.05)
      const leafC = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 5), powerMat.leaf)
      leafC.position.set(-0.09, 0.52, -0.06)
      g.add(leafA, leafB, leafC)
    } else if (kind === 'bush') {
      const a = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6), powerMat.leaf)
      a.position.y = 0.17
      a.scale.set(1.1, 0.85, 1)
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 5), powerMat.leafLight)
      b.position.set(0.14, 0.13, 0.05)
      g.add(a, b)
    } else if (kind === 'herb') {
      for (const [x, z, h] of [
        [0, 0, 0.3],
        [0.08, 0.06, 0.22],
        [-0.07, -0.04, 0.26],
      ]) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.035, h, 5), powerMat.herb)
        blade.position.set(x, h / 2, z)
        g.add(blade)
      }
    } else {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.26, 5), powerMat.herb)
      stem.position.y = 0.13
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), powerMat.bloom)
      head.position.y = 0.28
      g.add(stem, head)
    }
    return g
  }

  const makeBuild = (kind: string): THREE.Group => {
    const g = new THREE.Group()
    const k = kind.toLowerCase()
    if (k.includes('bench')) {
      const slab = box(0.72, 0.09, 0.26, powerMat.stone)
      slab.position.y = 0.27
      const legA = box(0.14, 0.24, 0.22, powerMat.stoneDark)
      legA.position.set(-0.24, 0.12, 0)
      const legB = legA.clone()
      legB.position.x = 0.24
      g.add(slab, legA, legB)
    } else if (k.includes('rail') || k.includes('fence') || k.includes('post')) {
      for (const x of [-0.42, 0, 0.42]) {
        const post = box(0.06, 0.56, 0.06, powerMat.wood)
        post.position.set(x, 0.28, 0)
        g.add(post)
      }
      const bar = box(0.94, 0.05, 0.07, powerMat.wood)
      bar.position.y = 0.48
      g.add(bar)
    } else if (k.includes('wall')) {
      const wall = box(0.92, 0.62, 0.13, powerMat.stone)
      wall.position.y = 0.31
      g.add(wall)
    } else if (k.includes('door')) {
      const panel = box(0.36, 0.62, 0.05, powerMat.wood)
      panel.position.y = 0.31
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), powerMat.iron)
      knob.position.set(0.13, 0.32, 0.04)
      g.add(panel, knob)
    } else if (k.includes('path') || k.includes('road') || k.includes('floor') || k.includes('step')) {
      for (let i = 0; i < 3; i++) {
        const slab = box(0.3, 0.04, 0.26, powerMat.stoneDark)
        slab.position.set(-0.3 + i * 0.3, 0.02, (i % 2 === 0 ? 0.02 : -0.02))
        g.add(slab)
      }
    } else if (k.includes('shed') || k.includes('shelter') || k.includes('roof')) {
      for (const [x, z] of [
        [-0.3, -0.22],
        [0.3, -0.22],
        [-0.3, 0.22],
        [0.3, 0.22],
      ]) {
        const post = box(0.05, 0.5, 0.05, powerMat.wood)
        post.position.set(x, 0.25, z)
        g.add(post)
      }
      const roof = box(0.78, 0.05, 0.6, powerMat.stoneDark)
      roof.position.y = 0.52
      g.add(roof)
    } else {
      const block = box(0.34, 0.3, 0.3, powerMat.stone)
      block.position.y = 0.15
      const top = box(0.28, 0.08, 0.24, powerMat.stoneDark)
      top.position.y = 0.33
      g.add(block, top)
    }
    return g
  }

  let powerAt = 0

  /** Draw his land, his plants and his builds from the file. Twice a second. */
  const syncPowers = (state: CreatureState, nowMs: number): void => {
    const raise = (state.world?.raised ?? []).slice(-8)
    const plants = (state.world?.plants ?? []).slice(-24)
    const builds = (state.world?.builds ?? []).slice(-16)

    const seenRaised = new Set<string>()
    for (const item of raise) {
      seenRaised.add(item.id)
      let node = raisedNodes.get(item.id)
      if (!node) {
        node = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.18, 1, 12), powerMat.land)
        node.userData.born = nowMs
        powerRoot.add(node)
        raisedNodes.set(item.id, node)
      }
      const k = Math.min(1, Math.max(0.15, (nowMs - Number(node.userData.born ?? nowMs)) / 2000))
      const h = Math.max(0.05, item.h) * k
      node.position.set(item.spot.x, footY(item.spot.x, item.spot.z) + h / 2 - 0.03, item.spot.z)
      node.scale.set(Math.max(0.25, item.r) * (0.7 + 0.3 * k), h, Math.max(0.25, item.r) * (0.7 + 0.3 * k))
    }
    for (const [id, node] of raisedNodes) {
      if (seenRaised.has(id)) continue
      powerRoot.remove(node)
      node.geometry.dispose()
      raisedNodes.delete(id)
    }

    const seenPlants = new Set<string>()
    for (const item of plants) {
      seenPlants.add(item.id)
      let node = plantNodes.get(item.id)
      if (!node) {
        node = makePlant(item.kind)
        powerRoot.add(node)
        plantNodes.set(item.id, node)
      }
      const grown = Math.min(1, Math.max(0.12, item.grown))
      node.position.set(item.spot.x, footY(item.spot.x, item.spot.z), item.spot.z)
      node.scale.setScalar(0.4 + grown * 0.75)
    }
    for (const [id, node] of plantNodes) {
      if (seenPlants.has(id)) continue
      powerRoot.remove(node)
      plantNodes.delete(id)
    }

    const seenBuilds = new Set<string>()
    for (const item of builds) {
      seenBuilds.add(item.id)
      let node = buildNodes.get(item.id)
      if (!node) {
        node = makeBuild(item.kind)
        powerRoot.add(node)
        buildNodes.set(item.id, node)
      }
      const done = Math.min(1, Math.max(0.2, item.done))
      node.position.set(item.spot.x, footY(item.spot.x, item.spot.z), item.spot.z)
      node.rotation.y = item.rot ?? 0
      node.scale.set(1, done, 1)
    }
    for (const [id, node] of buildNodes) {
      if (seenBuilds.has(id)) continue
      powerRoot.remove(node)
      buildNodes.delete(id)
    }
  }

  /* ------------------------------------------------- his picture, on the wall */

  const pictureGroup = new THREE.Group()
  pictureGroup.position.set(0.95, HOUSE.floor + 0.84, HOUSE.backSplit + 0.06)
  pictureGroup.visible = false
  scene.add(pictureGroup)

  const pictureFrame = box(0.4, 0.48, 0.03, powerMat.wood)
  const pictureCanvas = document.createElement('canvas')
  pictureCanvas.width = 256
  pictureCanvas.height = 320
  const pictureTex = new THREE.CanvasTexture(pictureCanvas)
  pictureTex.colorSpace = THREE.SRGBColorSpace
  const picturePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.42),
    new THREE.MeshBasicMaterial({ map: pictureTex }),
  )
  picturePlane.position.z = 0.017
  pictureGroup.add(pictureFrame, picturePlane)

  let pictureKey = ''

  /** Paint his newest drawing into a texture on the workshop wall. */
  const setPicture = (drawing: Drawing | null): void => {
    if (!drawing || !drawing.shapes?.length) {
      pictureGroup.visible = false
      pictureKey = ''
      return
    }
    const key = `${drawing.title}|${drawing.shapes
      .map((s) => `${s.k}${s.x.toFixed(2)},${s.y.toFixed(2)},${s.w.toFixed(2)},${s.h.toFixed(2)},${s.color}`)
      .join(';')}`
    if (key === pictureKey) return
    pictureKey = key
    const ctx = pictureCanvas.getContext('2d')
    if (!ctx) return
    const W = pictureCanvas.width
    const H = pictureCanvas.height
    ctx.fillStyle = PICTURE_INK.paper
    ctx.fillRect(0, 0, W, H)
    for (const s of drawing.shapes) {
      const colour = PICTURE_INK[s.color] ?? PICTURE_INK.wall
      const x = s.x * W
      const y = s.y * H
      const w = s.w * W
      const h = s.h * H
      if (s.k === 'rect') {
        ctx.fillStyle = colour
        ctx.fillRect(x, y, w, h)
      } else if (s.k === 'circ') {
        ctx.fillStyle = colour
        ctx.beginPath()
        ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2)
        ctx.fill()
      } else if (s.k === 'tri') {
        ctx.fillStyle = colour
        ctx.beginPath()
        ctx.moveTo(x + w / 2, y)
        ctx.lineTo(x + w, y + h)
        ctx.lineTo(x, y + h)
        ctx.closePath()
        ctx.fill()
      } else {
        ctx.strokeStyle = colour
        ctx.lineWidth = Math.max(2, Math.abs(h))
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + w, y + h)
        ctx.stroke()
      }
    }
    pictureTex.needsUpdate = true
    pictureGroup.visible = true
  }

  // lights
  const ambient = new THREE.AmbientLight(0x2c3c46, 1.35)
  scene.add(ambient)
  const hemi = new THREE.HemisphereLight(0x3b5360, 0x232a22, 1.35)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xffe3bd, 1.5)
  scene.add(sun)
  const moon = new THREE.DirectionalLight(0xa8c2d6, 1.4)
  moon.position.set(-4, 6, -5)
  scene.add(moon)

  const robot = makeRobot()
  robot.group.position.copy(standAt('yard'))
  scene.add(robot.group)

  // the camera: free to roam the map, or locked on to him
  const controls = new OrbitControls(camera, canvas)
  controls.target.copy(HOME_TARGET)
  controls.enableDamping = true
  controls.dampingFactor = 0.09
  controls.rotateSpeed = 0.6
  controls.zoomSpeed = 0.85
  controls.panSpeed = 0.9
  controls.screenSpacePanning = false
  controls.minDistance = 2.2
  controls.maxDistance = 13
  controls.minPolarAngle = 0.14
  controls.maxPolarAngle = Math.PI * 0.47
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }
  controls.update()

  let locked = false
  let wantDist = 3.6
  const followTmp = new THREE.Vector3()
  const dirTmp = new THREE.Vector3()
  const deltaTmp = new THREE.Vector3()
  const viewAt = new THREE.Vector3()
  const viewEye = new THREE.Vector3()
  const camTmp = new THREE.Vector3()
  const sphereTmp = new THREE.Spherical()

  const setLock = (on: boolean): void => {
    locked = on
    if (on) {
      wantDist = THREE.MathUtils.clamp(camera.position.distanceTo(controls.target), 3.0, 5.2)
    }
  }

  const reset = (): void => {
    locked = false
    controls.target.copy(HOME_TARGET)
    camera.position.copy(HOME_CAM)
    controls.update()
  }

  /* --------------------------------------------------------- what a finger found */

  const raycaster = new THREE.Raycaster()
  const tapNdc = new THREE.Vector2()
  const OUTDOOR_PLACES = ['yard', 'porch', 'eastside', 'lamp', 'pool', 'bench', 'rail', 'mirror']
  const ROOM_PLACES = ['kitchen', 'workshop', 'bunk']

  const nearestPlace = (x: number, z: number, keys: string[]): { key: string; far: number } => {
    let key = keys[0]
    let far = Infinity
    for (const candidate of keys) {
      const p = placeOf(candidate)
      const d = Math.hypot(p.pos[0] - x, p.pos[2] - z)
      if (d < far) {
        far = d
        key = candidate
      }
    }
    return { key, far }
  }

  const PLACE_LABEL: Record<string, string> = {
    yard: 'the yard, in front of the house',
    pool: 'the tide pool, at the edge of the island',
    bench: 'the bench, facing the water',
    rail: 'the rail at the cliff edge',
    lamp: 'the lamp post',
    mirror: 'the mirror and the wardrobe',
    eastside: 'the east side of the house, where the downpipe runs',
  }

  const tapAt = (clientX: number, clientY: number): Tap | null => {
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    tapNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -(((clientY - rect.top) / rect.height) * 2 - 1),
    )
    raycaster.setFromCamera(tapNdc, camera)
    const hits = raycaster.intersectObjects(pickables, true)
    if (!hits.length) return null
    const point = hits[0].point
    const x = point.x
    const z = point.z

    if (inHouse(x, z)) {
      const room = nearestPlace(x, z, ROOM_PLACES)
      return { place: room.key, label: `${placeOf(room.key).name}, inside the house` }
    }
    if (onPorch(x, z)) return { place: 'porch', label: 'the porch, in front of the door' }

    const near = nearestPlace(x, z, OUTDOOR_PLACES)
    if (near.far > 1.4 && near.key !== 'yard') {
      return { place: 'yard', label: PLACE_LABEL.yard }
    }
    if (near.key === 'porch') return { place: 'porch', label: 'the porch, in front of the door' }
    return { place: near.key, label: PLACE_LABEL[near.key] ?? placeOf(near.key).name }
  }

  // he walks the shortest way, and through the door if he is going in or out
  let waypoints: { x: number; z: number }[] = []
  let goal: { x: number; z: number } | null = null

  // free mode only: a few steps of his own around his spot, never into the house
  let pace: { x: number; z: number } | null = null
  let paceNext = 8
  let lastPlace = ''
  const heldGoal = (x: number, z: number): { x: number; z: number }[] => {
    const from = robot.group.position
    if (inHouse(from.x, from.z) !== inHouse(x, z)) {
      return [DOOR_SPOT, { x, z }]
    }
    return [{ x, z }]
  }

  let repairSig = ''
  const repairMap: Record<string, boolean> = {}

  /**
   * Which act of the five minute block is running now, and whether it is work
   * or something still. Worked out from the block's own times, so a late or
   * missing tick does not move him: the block he has is the block he plays.
   */
  type ActNow = { place: string; working: boolean; index: number; progress: number; tool: string }
  const actTmp: ActNow = { place: '', working: false, index: -1, progress: 0, tool: '' }

  const actNow = (state: CreatureState, nowMs: number): ActNow | null => {
    const plan = state.plan
    const acts = plan?.acts
    if (!plan || !acts || !acts.length) return null
    const started = Date.parse(plan.startedAt)
    if (!Number.isFinite(started)) return null
    const elapsed = Math.max(0, (nowMs - started) / 1000)
    let acc = 0
    for (let i = 0; i < acts.length; i++) {
      const secs = Math.max(10, acts[i].secs || 60)
      if (elapsed < acc + secs || i === acts.length - 1) {
        const doing = (acts[i].do || '').trim()
        actTmp.index = i
        actTmp.place = acts[i].at || ''
        actTmp.progress = Math.min(1, Math.max(0, (elapsed - acc) / secs))
        actTmp.working = !/^(sit|stand|wait|rest|sleep|watch|look|listen|think|nothing|let )/i.test(doing)
        actTmp.tool = acts[i].tool ?? ''
        return actTmp
      }
      acc += secs
    }
    return null
  }

  // what his file asked of the sky last frame, carried over smoothly
  let lightNow = 0.55
  let fogNow = 0.021
  let rainNow = 0
  let hazeNow = 0

  const update = (t: number, dt: number, state: CreatureState) => {
    const hour = state.hour ?? 12
    const fromHour = smoothstep(5.2, 7.8, hour) * (1 - smoothstep(18.2, 20.9, hour))
    const asked = state.world?.light
    const wanted = Number.isFinite(asked as number) ? Math.min(1, Math.max(0, asked as number)) : fromHour
    lightNow += (wanted - lightNow) * (1 - Math.exp(-1.4 * dt))
    const daylight = lightNow
    const dusk = smoothstep(16.5, 18.6, hour) * (1 - smoothstep(18.6, 20.4, hour))

    // the air, as his weather says it is
    const weather = (state.world?.weather ?? 'clear') as Weather
    const air = WEATHER_AIR[weather] ?? WEATHER_AIR.clear
    fogNow += (air.fog - fogNow) * (1 - Math.exp(-1.3 * dt))
    rainNow += (air.rain - rainNow) * (1 - Math.exp(-1.3 * dt))
    hazeNow += (air.hazeAmt - hazeNow) * (1 - Math.exp(-1.3 * dt))

    // sky and fog
    scratch.top.copy(SKY.topNight).lerp(SKY.topDay, daylight)
    scratch.horizon.copy(SKY.horizonNight).lerp(SKY.horizonDay, daylight).lerp(SKY.dusk, dusk * 0.55)
    if (hazeNow > 0.002) {
      scratch.haze.copy(weather === 'mist' ? SKY.mist : weather === 'storm' ? SKY.storm : SKY.cloud)
      scratch.top.lerp(scratch.haze, hazeNow * 0.8)
      scratch.horizon.lerp(scratch.haze, hazeNow)
    }
    skyUniforms.uTop.value.copy(scratch.top)
    skyUniforms.uHorizon.value.copy(scratch.horizon)
    fog.color.copy(scratch.horizon)
    fog.density = fogNow

    // sun and moon
    const angle = ((hour - 6) / 12) * Math.PI
    sun.position.set(Math.cos(angle) * 8, Math.max(0.4, Math.sin(angle) * 9), 3.5)
    sun.intensity = 1.1 + daylight * 2.8
    sun.color.setHex(dusk > 0.25 ? 0xffb27a : 0xffe6c6)
    hemi.intensity = 1.35 + daylight * 0.75
    moon.intensity = 1.5 * (1 - daylight)

    // a slow storm: one short flash every few seconds, never enough to blind
    let flash = 0
    if (rainNow > 0.05) {
      flash = Math.pow(Math.max(0, Math.sin(t * 0.42 + 0.7)), 42) * rainNow
      sun.intensity += flash * 2.6
      hemi.intensity += flash * 1.4
      ambient.intensity = 1.35 + flash * 0.9
    } else {
      ambient.intensity = 1.35
    }

    starMat.opacity = (1 - daylight) * 0.85 * (1 - hazeNow * 0.7)
    farLight.material.opacity = (1 - daylight) * (0.45 + Math.sin(t * 1.6) * 0.35) * (1 - hazeNow)
    waterUniforms.uDay.value = daylight
    waterUniforms.uSky.value.copy(scratch.horizon)
    waterUniforms.uTime.value = t

    // his rain: short lines, falling and put back at the top
    rain.visible = rainNow > 0.02
    if (rain.visible) {
      rainMat.opacity = 0.4 * rainNow
      const fall = (2.7 + rainNow * 2.4) * dt
      for (let i = 0; i < RAIN_COUNT; i++) {
        const i3 = i * 3
        let y = rainDrop[i3 + 1] - fall
        if (y < 0) y += 5.5
        rainDrop[i3 + 1] = y
        const x = rainDrop[i3]
        const z = rainDrop[i3 + 2]
        const p6 = i * 6
        rainPos[p6] = x
        rainPos[p6 + 1] = y
        rainPos[p6 + 2] = z
        rainPos[p6 + 3] = x - 0.04
        rainPos[p6 + 4] = y + 0.17
        rainPos[p6 + 5] = z
      }
      rainAttr.needsUpdate = true
    }

    for (const lamp of lamps) {
      const { bulb, light } = lamp.userData.lamp as {
        bulb: THREE.Mesh
        light: THREE.PointLight
      }
      const flicker = 0.94 + Math.sin(t * 6.7) * 0.03 + Math.sin(t * 2.1) * 0.03
      light.intensity = (1.2 + (1 - daylight) * 9.5) * flicker
      ;(bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25 + (1 - daylight) * 1.9
    }

    // the house, as his file says it is
    const repairs = state.house?.repairs ?? []
    const sig = REPAIRS.map((r) => (repairs.find((x) => x.key === r.key)?.fixed ? '1' : '0')).join('')
    if (sig !== repairSig) {
      repairSig = sig
      for (const r of REPAIRS) {
        repairMap[r.key] = Boolean(repairs.find((x) => x.key === r.key)?.fixed)
      }
      house.apply(repairMap)
    }
    for (const light of house.lights) {
      light.intensity = 0.4 + (1 - daylight) * 3.2
    }

    // his land, his plants and his builds, from the file. Twice a second.
    if (t > powerAt) {
      powerAt = t + 0.3
      syncPowers(state, performance.now())
    }

    // Rivet: the act of the block he is in decides where he is and what he does
    robot.setState(state)
    const act = actNow(state, Date.now())
    robot.setWorking(Boolean(act && act.working))
    robot.setTool(act && act.working ? act.tool ?? '' : '')
    const placeKey = act && act.place ? act.place : state.place
    const place = placeOf(placeKey)
    const spot =
      act && act.place
        ? { x: place.pos[0], z: place.pos[2] }
        : state.spot ?? { x: place.pos[0], z: place.pos[2] }

    // when the camera is locked on and he is indoors, the shell of the house
    // comes off, so the person can watch him in the room
    const indoors = act && act.place ? place.indoors === true : Boolean(state.indoors)
    // only the room he is in opens up. The rest of the house stays
    const room = roomOf(placeKey)
    shell.show(locked && indoors && room !== 'none' ? room : 'all')
    if (!goal || Math.abs(goal.x - spot.x) > 0.001 || Math.abs(goal.z - spot.z) > 0.001) {
      goal = { x: spot.x, z: spot.z }
      waypoints = heldGoal(spot.x, spot.z)
    }

    let next = waypoints[0] ?? spot
    if (waypoints.length > 1) {
      const d = Math.hypot(next.x - robot.group.position.x, next.z - robot.group.position.z)
      if (d < 0.14) {
        waypoints.shift()
        next = waypoints[0]
      }
    }

    // Free mode: left alone, he takes a few short steps of his own in the yard.
    // In lock mode the person is watching, and he stays at his work.
    if (placeKey !== lastPlace) {
      lastPlace = placeKey
      pace = null
      paceNext = t + 7 + Math.random() * 6
    }
    const canPace = !act && !locked && (place.key === 'yard' || place.key === 'eastside')
    if (pace) {
      const there = Math.hypot(pace.x - robot.group.position.x, pace.z - robot.group.position.z)
      if (there < 0.12) {
        pace = null
        paceNext = t + 6 + Math.random() * 8
      }
    } else if (canPace && t > paceNext && waypoints.length <= 1) {
      const angle = Math.random() * Math.PI * 2
      const reach = 0.3 + Math.random() * 0.35
      const px = spot.x + Math.cos(angle) * reach
      const pz = spot.z + Math.sin(angle) * reach
      if (!inHouse(px, pz) && !onPorch(px, pz) && Math.hypot(px, pz) < 2.7) {
        pace = { x: px, z: pz }
      }
      paceNext = t + 7 + Math.random() * 7
    }
    const away = pace && waypoints.length <= 1 ? pace : next
    followTmp.set(away.x, footY(away.x, away.z), away.z)

    const camFacing = Math.atan2(
      camera.position.x - robot.group.position.x,
      camera.position.z - robot.group.position.z,
    )
    robot.update(t, dt, followTmp, faceFor(place.key, spot.x, spot.z), camFacing)

    // camera: either the person roams, or it is locked on and carried along
    if (locked && indoors && room !== 'none') {
      // a steady room: eye level on the middle of it, and a fixed distance.
      // It does not drift or drop while he walks about in there.
      const view = ROOM_VIEW[room]
      const k = 1 - Math.exp(-3.4 * dt)
      controls.target.lerp(viewAt.set(view.at[0], view.at[1], view.at[2]), k)
      camera.position.lerp(viewEye.set(view.eye[0], view.eye[1], view.eye[2]), k)
    } else if (locked) {
      const tx = robot.group.position.x
      const tz = robot.group.position.z
      const ty = robot.group.position.y + 0.58
      deltaTmp.set(tx, ty, tz).sub(controls.target).multiplyScalar(1 - Math.exp(-4.5 * dt))
      controls.target.add(deltaTmp)
      camera.position.add(deltaTmp)

      dirTmp.subVectors(camera.position, controls.target)
      sphereTmp.setFromVector3(dirTmp)
      sphereTmp.phi = Math.min(sphereTmp.phi, Math.PI * 0.47)
      sphereTmp.radius = THREE.MathUtils.damp(sphereTmp.radius, wantDist, 1.8, dt)
      camera.position.copy(controls.target).add(camTmp.setFromSpherical(sphereTmp))
    } else {
      // keep the roaming eye near the island, and above the water
      camTmp.copy(controls.target)
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -5, 5)
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -5, 5)
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.15, 2.4)
      camera.position.add(camTmp.subVectors(controls.target, camTmp))
    }
    controls.update()

    renderer.render(scene, camera)
  }

  const resize = (w: number, h: number) => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // a phone held upright is a narrow window: open the lens so the house fits
    camera.fov = camera.aspect < 0.8 ? 64 : 48
    camera.updateProjectionMatrix()
  }

  const dispose = () => {
    controls.dispose()
    renderer.dispose()
    pmrem.dispose()
    env.texture.dispose()
  }

  return {
    robot,
    camera,
    renderer,
    scene,
    controls,
    update,
    resize,
    setLock,
    isLocked: () => locked,
    reset,
    tapAt,
    setPicture,
    dispose,
  }
}

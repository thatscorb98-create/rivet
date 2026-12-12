import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { CreatureState } from '../shared/types'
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

  // the island. The profile runs bottom to top, so the faces look outward.
  const lathe = PROFILE.map(([r, y]) => new THREE.Vector2(r, y)).reverse()
  const island = new THREE.Mesh(
    new THREE.LatheGeometry(lathe, 64),
    std(C.moss, { roughness: 0.96, metalness: 0, side: THREE.DoubleSide }),
  )
  scene.add(island)

  // a lid on the top of the lathe, so no hole shows at the centre
  const cap = new THREE.Mesh(new THREE.CircleGeometry(PROFILE[0][0] + 0.001, 24), std(C.moss, { roughness: 0.96 }))
  cap.rotation.x = -Math.PI / 2
  cap.position.y = PROFILE[0][1]
  scene.add(cap)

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
  }

  // the house
  const house = makeHouse()
  scene.add(house.group)
  const shell = makeRoomShell(house.group)

  // the far light, out past the rail
  const farLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffc48a, transparent: true, opacity: 0, fog: false }),
  )
  farLight.position.set(-9, 0.35, -26)
  scene.add(farLight)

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

  const update = (t: number, dt: number, state: CreatureState) => {
    const hour = state.hour ?? 12
    const daylight = smoothstep(5.2, 7.8, hour) * (1 - smoothstep(18.2, 20.9, hour))
    const dusk = smoothstep(16.5, 18.6, hour) * (1 - smoothstep(18.6, 20.4, hour))

    // sky and fog
    const topNight = new THREE.Color(0x070d12)
    const topDay = new THREE.Color(0x273a44)
    const horizonNight = new THREE.Color(0x15232c)
    const horizonDay = new THREE.Color(0x62777c)
    const top = topNight.clone().lerp(topDay, daylight)
    const horizon = horizonNight
      .clone()
      .lerp(horizonDay, daylight)
      .lerp(new THREE.Color(0x7a5a45), dusk * 0.55)
    skyUniforms.uTop.value.copy(top)
    skyUniforms.uHorizon.value.copy(horizon)
    fog.color.copy(horizon)

    // sun and moon
    const angle = ((hour - 6) / 12) * Math.PI
    sun.position.set(Math.cos(angle) * 8, Math.max(0.4, Math.sin(angle) * 9), 3.5)
    sun.intensity = 1.1 + daylight * 2.8
    sun.color.setHex(dusk > 0.25 ? 0xffb27a : 0xffe6c6)
    hemi.intensity = 1.35 + daylight * 0.75
    moon.intensity = 1.5 * (1 - daylight)

    starMat.opacity = (1 - daylight) * 0.85
    farLight.material.opacity = (1 - daylight) * (0.45 + Math.sin(t * 1.6) * 0.35)
    waterUniforms.uDay.value = daylight
    waterUniforms.uSky.value.copy(horizon)
    waterUniforms.uTime.value = t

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

    // when the camera is locked on and he is indoors, the shell of the house
    // comes off, so the person can watch him in the room
    const indoors = Boolean(state.indoors)
    // only the room he is in opens up. The rest of the house stays
    const room = roomOf(state.place)
    shell.show(locked && indoors && room !== 'none' ? room : 'all')

    // Rivet
    robot.setState(state)
    const place = placeOf(state.place)
    const spot = state.spot ?? { x: place.pos[0], z: place.pos[2] }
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
    if (state.place !== lastPlace) {
      lastPlace = state.place
      pace = null
      paceNext = t + 7 + Math.random() * 6
    }
    const canPace = !locked && (place.key === 'yard' || place.key === 'eastside')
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
      const sphere = new THREE.Spherical().setFromVector3(dirTmp)
      sphere.phi = Math.min(sphere.phi, Math.PI * 0.47)
      sphere.radius = THREE.MathUtils.damp(sphere.radius, wantDist, 1.8, dt)
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sphere))
    } else {
      // keep the roaming eye near the island, and above the water
      const before = controls.target.clone()
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -5, 5)
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -5, 5)
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.15, 2.4)
      camera.position.add(controls.target.clone().sub(before))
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
    dispose,
  }
}

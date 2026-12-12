import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { CreatureState } from '../shared/types'
import { PLACES } from '../scripts/mind/manifest'
import { makeRobot, type Robot } from './robot'

/**
 * The island. Small enough that everything is in one file: the rock, the sea,
 * six things to use, the light of the hour, and Rivet himself.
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

const C = {
  moss: 0x36453c,
  mossDark: 0x2b352f,
  rock: 0x4d5450,
  iron: 0x33383b,
  wood: 0x5b4f42,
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
  update: (t: number, dt: number, state: CreatureState) => void
  resize: (w: number, h: number) => void
  dispose: () => void
}

export function makeWorld(canvas: HTMLCanvasElement): World {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2.5 })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.setClearColor(0x080b0d, 1)

  const scene = new THREE.Scene()
  const fog = new THREE.FogExp2(0x0b1418, 0.028)
  scene.fog = fog

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 220)
  const camOffset = new THREE.Vector3(2.3, 1.8, 5.2)
  const focus = new THREE.Vector3(0, 0, 0)
  camera.position.copy(camOffset)
  camera.lookAt(0, 0.62, 0)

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
  const rocks = new THREE.InstancedMesh(rockGeo, std(C.rock, { roughness: 0.9, flatShading: true }), 34)
  const dummy = new THREE.Object3D()
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + Math.random() * 0.4
    const r = i < 22 ? 2.95 + Math.random() * 0.38 : 1.1 + Math.random() * 1.5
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
    20,
  )
  for (let i = 0; i < 20; i++) {
    const a = Math.random() * Math.PI * 2
    const r = 1.0 + Math.random() * 1.9
    const s = 0.12 + Math.random() * 0.16
    dummy.position.set(Math.cos(a) * r, groundY(r) - s * 0.2, Math.sin(a) * r)
    dummy.rotation.set(0, Math.random() * 3, 0)
    dummy.scale.set(s * 1.5, s * 0.5, s * 1.4)
    dummy.updateMatrix()
    clumps.setMatrixAt(i, dummy.matrix)
  }
  scene.add(clumps)

  // things to use
  const lamps: THREE.Group[] = []
  const at = (key: string, outward = 1.12): THREE.Vector3 => {
    const place = PLACES.find((p) => p.key === key) ?? PLACES[0]
    const [x, , z] = place.pos
    const r = Math.hypot(x, z) * outward
    const a = Math.atan2(z, x)
    return new THREE.Vector3(Math.cos(a) * r, groundY(r), Math.sin(a) * r)
  }

  const standAt = (key: string): THREE.Vector3 => {
    const place = PLACES.find((p) => p.key === key) ?? PLACES[0]
    const [x, , z] = place.pos
    const r = Math.hypot(x, z)
    return new THREE.Vector3(x, groundY(r), z)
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
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.1, 8), std(C.iron, { metalness: 0.6, roughness: 0.5 }))
    cap.position.y = 2.07
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x2a1d13, emissive: C.accent, emissiveIntensity: 1.6 }),
    )
    bulb.position.y = 1.9
    const light = new THREE.PointLight(0xffb277, 2.4, 7.5, 1.9)
    light.position.y = 1.9
    g.add(base, post, head, cap, bulb, light)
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
    g.position.copy(at('pool', 1.3))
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

  // shed, with a workbench under the eave
  {
    const g = new THREE.Group()
    g.position.copy(at('shed'))
    g.rotation.y = -0.7
    const wall = std(0x493f36, { roughness: 0.95 })
    const tin = std(0x4a5154, { metalness: 0.55, roughness: 0.6 })
    const body = box(1.5, 1.05, 1.25, wall)
    body.position.y = 0.52
    // a pitched tin roof, so it reads as a hut and not a slab
    const roofA = box(1.62, 0.055, 0.72, tin)
    roofA.position.set(0, 1.16, -0.33)
    roofA.rotation.x = 0.5
    const roofB = box(1.62, 0.055, 0.72, tin)
    roofB.position.set(0, 1.16, 0.33)
    roofB.rotation.x = -0.5
    const roofRidge = box(1.66, 0.05, 0.09, tin)
    roofRidge.position.set(0, 1.32, 0)
    const door = box(0.44, 0.78, 0.04, std(0x3b342c, { roughness: 0.95 }))
    door.position.set(0.05, 0.39, 0.64)
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), std(C.accent, { metalness: 0.7, roughness: 0.35 }))
    handle.position.set(-0.12, 0.42, 0.67)
    const window = box(0.26, 0.2, 0.03, new THREE.MeshStandardMaterial({ color: 0x1b2226, emissive: C.accent, emissiveIntensity: 0.55 }))
    window.position.set(-0.45, 0.68, 0.635)
    const benchTop = box(0.95, 0.07, 0.45, wall)
    benchTop.position.set(1.02, 0.72, 0.3)
    const benchLegA = box(0.07, 0.7, 0.4, std(0x413a32, { roughness: 0.95 }))
    benchLegA.position.set(0.68, 0.36, 0.3)
    const benchLegB = benchLegA.clone()
    benchLegB.position.x = 1.36
    g.add(body, roofA, roofB, roofRidge, door, handle, window, benchTop, benchLegA, benchLegB)
    scene.add(g)
  }

  // rail at the cliff edge
  {
    const g = new THREE.Group()
    g.position.copy(at('rail'))
    g.rotation.y = 0.06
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

  // the far light, out past the rail
  const farLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffc48a, transparent: true, opacity: 0, fog: false }),
  )
  farLight.position.set(-9, 0.35, -26)
  scene.add(farLight)

  // lights
  const ambient = new THREE.AmbientLight(0x2c3c46, 1.1)
  scene.add(ambient)
  const hemi = new THREE.HemisphereLight(0x3b5360, 0x232a22, 1.0)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xffe3bd, 1.5)
  scene.add(sun)
  const moon = new THREE.DirectionalLight(0xa8c2d6, 1.4)
  moon.position.set(-4, 6, -5)
  scene.add(moon)

  const robot = makeRobot()
  robot.group.position.copy(standAt('yard'))
  scene.add(robot.group)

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
    const horizon = horizonNight.clone().lerp(horizonDay, daylight).lerp(new THREE.Color(0x7a5a45), dusk * 0.55)
    skyUniforms.uTop.value.copy(top)
    skyUniforms.uHorizon.value.copy(horizon)
    fog.color.copy(horizon)

    // sun and moon
    const angle = ((hour - 6) / 12) * Math.PI
    sun.position.set(Math.cos(angle) * 8, Math.max(0.4, Math.sin(angle) * 9), 3.5)
    sun.intensity = 0.9 + daylight * 2.1
    sun.color.setHex(dusk > 0.25 ? 0xffb27a : 0xffe6c6)
    hemi.intensity = 1.0 + daylight * 0.7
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

    // Rivet
    robot.setState(state)
    const target = standAt(state.place)
    const camFacing = Math.atan2(camera.position.x - robot.group.position.x, camera.position.z - robot.group.position.z)
    robot.update(t, dt, target, camFacing)

    // camera leans after him, gently
    const follow = robot.group.position.clone().multiplyScalar(0.42)
    focus.lerp(follow, 1 - Math.exp(-1.6 * dt))
    camera.position.set(
      camOffset.x + focus.x,
      camOffset.y + Math.max(0, focus.y) * 0.35,
      camOffset.z + focus.z,
    )
    camera.lookAt(focus.x, 0.66 + Math.max(0, focus.y), focus.z)

    renderer.render(scene, camera)
  }

  const resize = (w: number, h: number) => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }

  const dispose = () => {
    renderer.dispose()
    pmrem.dispose()
    env.texture.dispose()
  }

  return { robot, camera, renderer, scene, update, resize, dispose }
}

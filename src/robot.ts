import * as THREE from 'three'
import type { CreatureState, GarmentKey } from '../shared/types'
import { BIG_TURN, gapOf, TURN_RATE, turnToward } from '../shared/turn'

/**
 * Rivet, as metal and light: a domed head, a grille mouth, an antenna that
 * will not sit still, a slight slouch, and four things to wear.
 * Everything is primitives, so it costs almost nothing to draw.
 */

export type Robot = {
  group: THREE.Group
  /** the head itself, so a check can read its real world axes */
  head: THREE.Group
  /** where the thought bubble points */
  headWorld: (out: THREE.Vector3) => THREE.Vector3
  setState: (state: CreatureState) => void
  /** true while he is doing a thing with his hands, not resting */
  setWorking: (on: boolean) => void
  /** what his body does in this act: sit, paint, write, read, reach, carry, look, think */
  setPose: (anim: string, tool: string) => void
  /** the tool he is holding, by the words of his act. '' for empty hands */
  setTool: (name: string) => void
  /**
   * target: where to walk. face: where he stands and looks when he stops, from
   * his own work. viewer: the angle to the person, only for a short glance, or
   * null when there is nobody to look at.
   */
  update: (t: number, dt: number, target: THREE.Vector3, face: number, viewer: number | null) => void
}

const lerp = THREE.MathUtils.lerp
const clamp = THREE.MathUtils.clamp
const damp = (a: number, b: number, lambda: number, dt: number) => lerp(a, b, 1 - Math.exp(-lambda * dt))

/**
 * The head never goes further than this from straight ahead.
 *
 * His face is built on the body's own forward axis (+z), so a yaw of zero looks
 * where the body looks. Sixty degrees either way is a look over the shoulder;
 * more than that reads as the head coming off. Twenty-five degrees of pitch is
 * the top of the sky and his own feet.
 */
const HEAD_YAW = Math.PI / 3
const HEAD_PITCH = (25 * Math.PI) / 180
/** one fixed list, so the pose loop does not build an array every frame */
const POSE_KEYS = ['drop', 'lean', 'head', 'armLx', 'armRx', 'armLz', 'armRz', 'legs', 'hands'] as const
/** the scratch vector for `headWorld`, so it does not allocate each call */
const headLift = new THREE.Vector3(0, 0.3, 0)

const metal = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.92, roughness: 0.34 })
const metalDark = new THREE.MeshStandardMaterial({ color: 0x545b62, metalness: 0.85, roughness: 0.45 })
const grille = new THREE.MeshStandardMaterial({ color: 0x22282c, metalness: 0.6, roughness: 0.7 })
const glow = new THREE.MeshStandardMaterial({
  color: 0x31231a,
  emissive: new THREE.Color(0xe8a765),
  emissiveIntensity: 1.4,
  roughness: 0.5,
  metalness: 0.1,
})

function shadowTexture(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(0,0,0,0.5)')
  grad.addColorStop(0.5, 'rgba(0,0,0,0.2)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const sphere = (r: number, mat: THREE.Material, seg = 16) =>
  new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))), mat)

export function makeRobot(opts: { body?: number; dark?: number } = {}): Robot {
  const group = new THREE.Group()
  const body = new THREE.Group() // everything that breathes and bobs
  group.add(body)

  // contact shadow, cheaper than a shadow map and softer
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: shadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.014
  group.add(shadow)

  // legs
  const legL = new THREE.Group()
  const legR = new THREE.Group()
  for (const [leg, x] of [
    [legL, -0.075],
    [legR, 0.075],
  ] as [THREE.Group, number][]) {
    const hip = sphere(0.045, metalDark)
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.036, 0.17, 10), metalDark)
    limb.position.y = -0.1
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.17), metal)
    foot.position.set(0, -0.2, 0.025)
    leg.add(hip, limb, foot)
    leg.position.set(x, 0.235, 0)
    body.add(leg)
  }

  // torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.27, 5, 18), metal)
  torso.position.y = 0.52
  torso.scale.z = 0.82
  body.add(torso)

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.03), metalDark)
  chest.position.set(0, 0.54, 0.15)
  body.add(chest)

  const core = sphere(0.032, glow)
  core.position.set(0, 0.5, 0.168)
  body.add(core)

  // two rivets, for the name
  for (const x of [-0.085, 0.085]) {
    const rivet = sphere(0.013, metal)
    rivet.position.set(x, 0.615, 0.158)
    body.add(rivet)
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.07, 10), metalDark)
  neck.position.y = 0.71
  body.add(neck)

  // head
  const head = new THREE.Group()
  head.position.y = 0.86
  body.add(head)

  const dome = sphere(0.205, metal, 26)
  dome.scale.set(1, 0.94, 0.97)
  head.add(dome)

  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.016, 0.02), metalDark)
  brow.position.set(0, 0.1, 0.176)
  head.add(brow)

  const grilleMat = grille
  for (const y of [-0.055, -0.077, -0.099]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.011, 0.012), grilleMat)
    bar.position.set(0, y, 0.188)
    head.add(bar)
  }

  const eyes: THREE.Mesh[] = []
  for (const x of [-0.073, 0.073]) {
    const socket = sphere(0.042, grille)
    socket.position.set(x, 0.028, 0.164)
    socket.scale.z = 0.6
    head.add(socket)
    const eye = sphere(0.032, glow, 14)
    eye.position.set(x, 0.028, 0.186)
    head.add(eye)
    eyes.push(eye)
  }

  // antenna
  const antenna = new THREE.Group()
  antenna.position.set(0.012, 0.17, 0)
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.2, 6), metalDark)
  stalk.position.y = 0.1
  const tip = sphere(0.026, glow, 12)
  tip.position.y = 0.21
  antenna.add(stalk, tip)
  head.add(antenna)

  // arms
  const arms: THREE.Group[] = []
  for (const [x, side] of [
    [-0.205, -1],
    [0.205, 1],
  ] as [number, number][]) {
    const arm = new THREE.Group()
    const shoulder = sphere(0.052, metal)
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.033, 0.26, 9), metal)
    upper.position.y = -0.15
    const hand = sphere(0.047, metalDark)
    hand.position.y = -0.3
    arm.add(shoulder, upper, hand)
    arm.position.set(x, 0.63, 0)
    arm.rotation.x = 0.1
    arm.rotation.z = side * -0.07
    body.add(arm)
    arms.push(arm)
  }

  // the tool in his hand. One small shape, chosen by the words of the act, so
  // a tool appears when he needs it and is put down when he stops.
  const toolSteel = new THREE.MeshStandardMaterial({ color: 0x7b8288, metalness: 0.72, roughness: 0.42 })
  const toolWood = new THREE.MeshStandardMaterial({ color: 0x6b5844, roughness: 0.92 })
  const toolHold = new THREE.Group()
  toolHold.position.set(0, -0.31, 0.03)
  arms[1].add(toolHold)
  let toolKey = ''

  const toolShape = (name: string): THREE.Object3D | null => {
    const k = name.toLowerCase()
    if (!k || k === 'none' || k === 'hands') return null
    if (k.includes('driver') || k.includes('screw') || k.includes('wrench') || k.includes('spanner')) {
      const g = new THREE.Group()
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.085, 8), toolWood)
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.11, 6), toolSteel)
      shaft.position.y = -0.095
      g.add(handle, shaft)
      return g
    }
    if (k.includes('hammer') || k.includes('mallet')) {
      const g = new THREE.Group()
      const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.26, 6), toolWood)
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.045, 0.045), toolSteel)
      head.position.y = -0.12
      g.add(haft, head)
      return g
    }
    if (k.includes('brush') || k.includes('pen') || k.includes('pencil') || k.includes('crayon') || k.includes('chalk') || k.includes('stick')) {
      const g = new THREE.Group()
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.2, 6), toolWood)
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.035, 6), toolSteel)
      tip.position.y = -0.11
      g.add(stick, tip)
      return g
    }
    if (k.includes('bar') || k.includes('pole') || k.includes('crow')) {
      return new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.3, 6), toolSteel)
    }
    if (k.includes('stone') || k.includes('slab') || k.includes('block')) {
      return new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.075, 0.085), toolWood)
    }
    // anything else is a small bundle in his hand, not a made-up gadget
    return new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.07, 0.05), toolWood)
  }

  const setTool = (name: string): void => {
    const key = (name || '').trim().toLowerCase()
    if (key === toolKey) return
    toolKey = key
    for (const child of [...toolHold.children]) {
      toolHold.remove(child)
      child.traverse((part) => {
        const mesh = part as THREE.Mesh
        if (mesh.isMesh) mesh.geometry.dispose()
      })
    }
    const shape = toolShape(key)
    if (shape) {
      shape.rotation.x = 0.4
      toolHold.add(shape)
    }
  }

  // the wardrobe. One at a time, as chosen.
  const clothes: Record<GarmentKey, THREE.Group> = {
    none: new THREE.Group(),
    apron: new THREE.Group(),
    raincoat: new THREE.Group(),
    partyhat: new THREE.Group(),
    scarf: new THREE.Group(),
  }

  {
    const canvasMat = new THREE.MeshStandardMaterial({ color: 0x8c7355, roughness: 0.95 })
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.36, 0.025), canvasMat)
    skirt.position.set(0, 0.47, 0.175)
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.02), canvasMat)
    bib.position.set(0, 0.62, 0.172)
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.012), new THREE.MeshStandardMaterial({ color: 0x7a6349, roughness: 1 }))
    pocket.position.set(0, 0.42, 0.188)
    clothes.apron.add(skirt, bib, pocket)
    for (const x of [-0.085, 0.085]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.2, 0.014), canvasMat)
      strap.position.set(x, 0.72, 0.16)
      strap.rotation.z = x * 0.9
      clothes.apron.add(strap)
    }
  }

  {
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x2f4348, roughness: 0.72, metalness: 0.25 })
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.245, 0.44, 16, 1, true), coatMat)
    shell.position.y = 0.5
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.225, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), coatMat)
    hood.position.set(0, 0.94, -0.03)
    hood.rotation.x = -0.1
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.243, 0.248, 0.03, 16, 1, true), glow)
    trim.material = new THREE.MeshStandardMaterial({ color: 0x2f4348, emissive: 0x2a1a0e, roughness: 0.9 })
    trim.position.y = 0.29
    clothes.raincoat.add(shell, hood, trim)
  }

  {
    const paper = new THREE.MeshStandardMaterial({ color: 0xe8a765, roughness: 0.85 })
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.3, 14), paper)
    cone.position.y = 1.14
    cone.rotation.z = 0.13
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.147, 0.147, 0.022, 14), new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.9 }))
    band.position.y = 1.01
    const bob = sphere(0.035, new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.9 }), 10)
    bob.position.set(0.02, 1.3, 0)
    clothes.partyhat.add(cone, band, bob)
  }

  {
    const wool = new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 1 })
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.047, 8, 20), wool)
    loop.position.y = 0.755
    loop.rotation.x = Math.PI / 2
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.23, 0.035), wool)
    tail.position.set(0.055, 0.65, 0.145)
    tail.rotation.z = 0.12
    clothes.scarf.add(loop, tail)
  }

  for (const key of Object.keys(clothes) as GarmentKey[]) {
    if (key === 'none') continue
    clothes[key].visible = false
    body.add(clothes[key])
  }

  // motion memory
  let walkPhase = 0
  let facing = 0
  /** when he last began a turn on the spot, so he does not do it again at once */
  let spunAt = -99
  /** true while he is stopped and swinging round to face the way he will go */
  let spinning = false
  let blinkIn = 2.5
  let blink = 0
  let lookAt = 0
  let lookIn = 3
  let glance = 0
  let glanceIn = 5
  let asleep = 0
  let mood = 0.55
  let energy = 0.7
  let wearing: GarmentKey = 'scarf'
  let sleeping = false
  let breathing = 0
  let working = false
  let work = 0

  /**
   * The body of the act he is in. Every value here is a target, eased toward in
   * `update`, so a change of pose is a movement and never a snap. `null` means
   * the pose is the plain walk and idle.
   */
  type Pose = {
    /** how far the body drops, for sitting */
    drop: number
    /** how far he leans in */
    lean: number
    /** head tipped down to the work */
    head: number
    armLx: number
    armRx: number
    armLz: number
    armRz: number
    /** legs fold for a seat */
    legs: number
    /** hands move, for painting and writing */
    hands: number
  }

  const POSES: Record<string, Pose> = {
    sit: { drop: 0.16, lean: 0.02, head: 0.05, armLx: -0.42, armRx: -0.34, armLz: -0.2, armRz: 0.2, legs: -1.25, hands: 0 },
    paint: { drop: 0, lean: 0.06, head: 0.1, armLx: -0.3, armRx: -1.05, armLz: -0.12, armRz: 0.18, legs: 0, hands: 1 },
    write: { drop: 0.03, lean: 0.08, head: 0.3, armLx: -0.75, armRx: -0.95, armLz: -0.1, armRz: 0.1, legs: 0, hands: 0.7 },
    read: { drop: 0.02, lean: 0.04, head: 0.34, armLx: -0.85, armRx: -0.85, armLz: -0.28, armRz: 0.28, legs: 0, hands: 0.25 },
    reach: { drop: 0, lean: 0.05, head: 0.06, armLx: -0.35, armRx: -1.3, armLz: -0.1, armRz: 0.12, legs: 0, hands: 0.6 },
    carry: { drop: 0.01, lean: 0.04, head: 0.12, armLx: -0.62, armRx: -0.62, armLz: -0.3, armRz: 0.3, legs: 0, hands: 0 },
    look: { drop: 0, lean: 0, head: -0.06, armLx: 0.06, armRx: 0.06, armLz: 0, armRz: 0, legs: 0, hands: 0 },
    think: { drop: 0.01, lean: -0.02, head: 0.12, armLx: -0.18, armRx: -0.05, armLz: -0.16, armRz: 0.08, legs: 0, hands: 0 },
    stand: { drop: 0, lean: 0, head: 0, armLx: 0, armRx: 0, armLz: 0, armRz: 0, legs: 0, hands: 0 },
    walk: { drop: 0, lean: 0.01, head: 0, armLx: 0, armRx: 0, armLz: 0, armRz: 0, legs: 0, hands: 0 },
    turn: { drop: 0, lean: 0, head: 0, armLx: 0, armRx: 0, armLz: 0, armRz: 0, legs: 0, hands: 0 },
  }
  const IDLE: Pose = POSES.stand
  let poseName = 'stand'
  let pose = { ...IDLE }
  let handPhase = 0
  /** the head's own angles, set once a frame from a target and held in range */
  let headYaw = 0
  let headPitch = 0

  /** what his body is doing, from the act: sit, paint, write, read, reach... */
  const setPose = (anim: string, tool: string) => {
    poseName = POSES[anim] ? anim : 'stand'
    if (tool) setTool(tool)
  }

  const setWorking = (on: boolean) => {
    working = on
  }

  const setState = (state: CreatureState) => {
    mood = state.mood
    energy = state.energy
    sleeping = state.sleeping
    if (state.wearing !== wearing) {
      clothes[wearing].visible = false
      wearing = state.wearing
      clothes[wearing].visible = true
    }
  }

  const update = (t: number, dt: number, target: THREE.Vector3, restFace: number, viewer: number | null) => {
    const step = Math.min(dt, 0.1)
    asleep = damp(asleep, sleeping ? 1 : 0, 2.2, step)

    // Walking. His body angle is his own: it moves toward the way he goes at a
    // fixed rate, about a hundred degrees a second, so no frame ever shows a
    // half turn out of nowhere. A turn too big to make on the way is made where
    // he stands, with his feet moving, and only then does he step.
    const dx = target.x - group.position.x
    const dz = target.z - group.position.z
    const dist = Math.hypot(dx, dz)
    let moving = false
    const way = Math.atan2(dx, dz)
    // at rest he keeps his own business, with a slow sway. The camera is not a
    // face to turn to.
    const goal = dist > 0.05 ? way : restFace + Math.sin(t * 0.19) * 0.09 + Math.sin(t * 0.07) * 0.04

    // a big turn is a turn on the spot, and he does not do one twice in a row
    const big = dist > 0.05 && gapOf(facing, way) > BIG_TURN && t - spunAt > 2.5
    if (big && !spinning) {
      spinning = true
      spunAt = t
    }
    if (!big) spinning = false

    facing = turnToward(facing, goal, step, TURN_RATE)

    if (dist > 0.05 && !spinning) {
      // a crossing is about 2.6 units a second; a short shuffle stays calm
      const speed = dist < 0.7 ? 1.1 : 2.6
      const move = Math.min(dist, speed * step)
      group.position.x += (dx / dist) * move
      group.position.z += (dz / dist) * move
      walkPhase += step * 11
      moving = true
    } else if (spinning) {
      // stopped, swinging round: the feet move so it reads as a turn
      walkPhase += step * 2.6
    }
    group.position.y = damp(group.position.y, target.y, 6, step)

    // the body follows his own angle at the same rate, so it never snaps
    group.rotation.y = turnToward(group.rotation.y, facing, step, TURN_RATE)

    // breathe, slouch, settle. At work he leans in a little
    work = damp(work, working && !sleeping ? 1 : 0, 2.6, step)
    breathing += step * (1.05 - asleep * 0.45)
    const breath = Math.sin(breathing * Math.PI * 2 * 0.32)
    body.position.y = -0.02 - (1 - energy) * 0.012 - asleep * 0.09 - work * 0.012
    body.scale.set(1 + breath * 0.006, 1 + breath * 0.014, 1 + breath * 0.006)
    body.rotation.x = 0.03 + (1 - mood) * 0.05 + asleep * 0.05 + work * 0.07
    body.rotation.z = Math.sin(t * 0.5) * 0.008

    // legs
    const swing = moving ? Math.sin(walkPhase) * 0.5 : Math.sin(t * 1.1) * 0.02
    legL.rotation.x = swing
    legR.rotation.x = -swing
    legL.position.y = 0.235 + Math.max(0, swing) * 0.02
    legR.position.y = 0.235 + Math.max(0, -swing) * 0.02
    shadow.scale.setScalar(1 + (moving ? Math.abs(Math.sin(walkPhase)) * 0.06 : 0))

    // arms sway a little, more when walking. At work they keep a slow beat,
    // one hand leading, the way a person works at a bench
    const beat = Math.sin(breathing * Math.PI * 2 * 0.52)
    arms[0].rotation.x = 0.1 + swing * 0.45 + asleep * 0.2 + work * (-0.5 + beat * 0.3)
    arms[1].rotation.x = 0.1 - swing * 0.45 + asleep * 0.2 + work * (-0.26 - beat * 0.24)
    arms[0].rotation.z = work * 0.06
    arms[1].rotation.z = -work * 0.06

    // the pose of the act, eased in, so sitting is a movement and not a snap.
    // Fixed keys, so the draw loop makes no array every frame.
    const want = POSES[poseName] ?? IDLE
    for (const key of POSE_KEYS) pose[key] = damp(pose[key], want[key], 3.4, step)

    // a small motion of the hands, for painting and writing
    handPhase += step * (poseName === 'paint' ? 5.2 : poseName === 'write' ? 3.4 : 2)
    const handBeat = Math.sin(handPhase) * pose.hands

    body.position.y += -pose.drop
    body.rotation.x += pose.lean
    legL.rotation.x += pose.legs
    legR.rotation.x += pose.legs * 0.92
    legL.position.y += pose.legs < -0.2 ? 0.1 : 0
    legR.position.y += pose.legs < -0.2 ? 0.1 : 0
    arms[0].rotation.x += pose.armLx + handBeat * 0.22
    arms[1].rotation.x += pose.armRx - handBeat * 0.24
    arms[0].rotation.z += pose.armLz
    arms[1].rotation.z += pose.armRz

    // look around, except at the bench: paint, write, read and reach all keep
    // his eyes on the thing in front of him, never off to the side
    const atBench =
      poseName === 'paint' || poseName === 'write' || poseName === 'read' || poseName === 'reach'
    lookIn -= step
    if (lookIn <= 0) {
      lookAt = (Math.random() - 0.5) * 1.1
      lookIn = 2.2 + Math.random() * 3.4
    }

    // a short glance at the person now and then. One beat, then back to work.
    glanceIn -= step
    if (glanceIn <= 0) {
      glance = 0.55 + Math.random() * 0.5
      glanceIn = 6.5 + Math.random() * 7.5
    }
    glance = Math.max(0, glance - step)
    let lookTarget = lookAt
    const atWork = poseName !== 'stand' && poseName !== 'walk' && poseName !== 'turn'
    if (!atWork && glance > 0 && viewer !== null) {
      let rel = viewer - group.rotation.y
      while (rel > Math.PI) rel -= Math.PI * 2
      while (rel < -Math.PI) rel += Math.PI * 2
      lookTarget = Math.max(-0.85, Math.min(0.85, rel))
    }
    if (atBench) lookTarget = 0
    // The head's two angles are worked out here and written once, with
    // `rotation.set`. Nothing adds to `head.rotation.x` or `.y` anywhere: an
    // angle that is added to and damped at the same time climbs past a half
    // turn and holds there, which is what used to show his head upside down and
    // backwards. Both angles are clamped, so they cannot pass their limit.
    headYaw = clamp(damp(headYaw, lookTarget * (1 - asleep * 0.8), 3.2, step), -HEAD_YAW, HEAD_YAW)
    headPitch = clamp(
      damp(headPitch, 0.02 + (1 - mood) * 0.09 + asleep * 0.32 + pose.head, 2.4, step),
      -HEAD_PITCH,
      HEAD_PITCH,
    )
    head.rotation.set(headPitch, headYaw, 0)

    // blink
    blinkIn -= step
    if (blinkIn <= 0) {
      blink = 1
      blinkIn = 2.4 + Math.random() * 4.2
    }
    blink = Math.max(0, blink - step * 7.5)
    const open = (1 - blink * 0.94) * (1 - asleep * 0.96)
    for (const eye of eyes) eye.scale.y = Math.max(0.06, open)

    // the parts that light up
    const lit = 0.75 + (1 - asleep) * 0.5 + Math.sin(t * 1.7) * 0.08
    glow.emissiveIntensity = lit * (1 - asleep * 0.65)
    core.scale.setScalar(1 + Math.sin(t * 1.35) * 0.06)

    // antenna
    antenna.rotation.z = Math.sin(t * 1.9) * 0.05 + (moving ? 0.09 : 0) - asleep * 0.35
    antenna.rotation.x = Math.cos(t * 1.4) * 0.04 + (moving ? -0.08 : 0)
  }

  const headWorld = (out: THREE.Vector3) => {
    group.updateMatrixWorld()
    return out.setFromMatrixPosition(head.matrixWorld).add(headLift)
  }

  // A neighbour can have his own body colour without touching Rivet's metal.
  if (opts.body !== undefined || opts.dark !== undefined) {
    const ownMetal = metal.clone()
    if (opts.body !== undefined) ownMetal.color.setHex(opts.body)
    const ownDark = metalDark.clone()
    if (opts.dark !== undefined) ownDark.color.setHex(opts.dark)
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      if (mesh.material === metal) mesh.material = ownMetal
      else if (mesh.material === metalDark) mesh.material = ownDark
    })
  }

  return { group, head, headWorld, setState, setWorking, setPose, setTool, update }
}

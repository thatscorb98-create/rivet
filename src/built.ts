import * as THREE from 'three'

/**
 * The things he wished for and the person approved, as objects in the yard.
 *
 * Each one is a real thing with a place of its own, so the word he is offered
 * ("ride the railway") has something to point at. Nothing here is a decoration:
 * the same build key decides the action in `shared/mind.ts`.
 */

/** Where a built thing stands, relative to the place it belongs to: x, z, y. */
export const BUILT_AT: Record<string, [number, number, number]> = {
  railway: [2.9, -1.8, 0],
  garden: [-2.3, 1.5, 0],
  swing: [2.4, -0.7, 0],
  radio: [0.45, 0, 0.72],
  telescope: [-1.9, 0.5, 0],
  monument: [-2.5, -2.2, 0],
  pot: [1.5, -1.4, 0],
  // on the garden plot, clear of the bed and the garden path
  bench: [-2.8, 0.6, 0],
}

/** Show only the stone bench parts that really stand at this stage: legs, seat, back. */
export function applyBenchStage(group: THREE.Group, stage: number): void {
  const parts = group.userData.benchParts as { legs?: THREE.Object3D[]; seat?: THREE.Object3D; back?: THREE.Object3D } | undefined
  if (!parts) return
  const n = Math.max(0, Math.min(3, Math.floor(Number(stage) || 0)))
  for (const leg of parts.legs ?? []) leg.visible = n >= 1
  if (parts.seat) parts.seat.visible = n >= 2
  if (parts.back) parts.back.visible = n >= 3
  group.userData.benchStage = n
}

const stone = (color: number): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05 })

/**
 * The seed pot. It has to read as a pot on a phone, so it has a wide rim, a
 * rounded body that narrows at the foot, and dark soil you can see over the top.
 * The plant is its own group: the page grows it from the pot's own number.
 */
function makePot(): THREE.Group {
  const g = new THREE.Group()
  // a dark blue glaze: the two pots by the house were asked for in dark blue
  const clay = stone(0x33547d)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.46, 18, 1, true), clay)
  body.position.y = 0.23
  g.add(body)
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 18), stone(0x28405f))
  floor.position.y = 0.02
  g.add(floor)
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.31, 0.08, 18), stone(0x44698f))
  rim.position.y = 0.49
  g.add(rim)
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 18), stone(0x3b2a1c))
  soil.position.y = 0.48
  g.add(soil)

  const plant = new THREE.Group()
  plant.name = 'plant'
  plant.position.y = 0.49
  const leaves: THREE.Mesh[] = []
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.62, 6), stone(0x4c7a38))
    stem.position.set(Math.cos(a) * 0.08, 0.3, Math.sin(a) * 0.08)
    stem.rotation.z = Math.cos(a) * 0.12
    stem.rotation.x = -Math.sin(a) * 0.12
    plant.add(stem)
    for (const level of [0.28, 0.46]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), stone(0x5d8c3f))
      leaf.scale.set(1, 0.32, 0.55)
      leaf.position.set(Math.cos(a) * 0.16, level, Math.sin(a) * 0.16)
      leaf.rotation.y = -a
      plant.add(leaf)
      leaves.push(leaf)
    }
  }
  plant.userData.leaves = leaves
  g.add(plant)
  g.userData.plant = plant
  // big enough to read as a pot from across the yard on a phone
  g.scale.setScalar(1.4)
  return g
}

export function makeBuild(key: string): THREE.Group {
  if (key === 'pot') {
    const pot = makePot()
    pot.traverse((o) => {
      o.castShadow = true
      o.receiveShadow = true
    })
    return pot
  }
  const g = new THREE.Group()
  if (key === 'railway') {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 6, 40), stone(0x6b6f72))
    rail.rotation.x = Math.PI / 2
    rail.position.y = 0.08
    g.add(rail)
    const car = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.42), stone(0x8a5a3c))
    car.position.set(1.5, 0.24, 0)
    g.add(car)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.52), stone(0x7a5b3a))
      sleeper.position.set(Math.cos(a) * 1.5, 0.05, Math.sin(a) * 1.5)
      sleeper.rotation.y = -a
      g.add(sleeper)
    }
  } else if (key === 'garden') {
    const soil = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 1.0), stone(0x4a3524))
    soil.position.y = 0.08
    g.add(soil)
    for (let i = 0; i < 5; i++) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 5), stone(0x4f7a3a))
      stem.position.set(-0.64 + i * 0.32, 0.3, i % 2 ? 0.16 : -0.14)
      g.add(stem)
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), stone(i % 2 ? 0xd98f3c : 0xc9553f))
      head.position.set(stem.position.x, 0.5, stem.position.z)
      g.add(head)
    }
  } else if (key === 'swing') {
    for (const side of [-0.75, 0.75]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 8), stone(0x7d5a3a))
      pole.position.set(side, 0.85, 0)
      g.add(pole)
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 8), stone(0x7d5a3a))
    bar.rotation.z = Math.PI / 2
    bar.position.y = 1.7
    g.add(bar)
    for (const side of [-0.3, 0.3]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 5), stone(0x9a8a6a))
      rope.position.set(side, 1.1, 0)
      g.add(rope)
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.3), stone(0x8a5a3c))
    seat.position.y = 0.5
    g.add(seat)
  } else if (key === 'radio') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.26), stone(0x5a4632))
    g.add(box)
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12), stone(0xe6d8b8))
    dial.rotation.x = Math.PI / 2
    dial.position.set(0.12, 0, 0.14)
    g.add(dial)
    const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 5), stone(0x9aa0a2))
    aerial.position.set(-0.18, 0.42, 0)
    aerial.rotation.z = 0.25
    g.add(aerial)
  } else if (key === 'telescope') {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 5), stone(0x6b5a44))
      leg.position.set(Math.cos(a) * 0.22, 0.45, Math.sin(a) * 0.22)
      leg.rotation.z = Math.cos(a) * 0.22
      leg.rotation.x = -Math.sin(a) * 0.22
      g.add(leg)
    }
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.9, 10), stone(0x3f4b52))
    tube.position.y = 1.02
    tube.rotation.x = Math.PI / 2.6
    g.add(tube)
  } else if (key === 'bench') {
    // the stone bench in three real stages: two big legs, the seat slab, the back
    const legs: THREE.Mesh[] = []
    for (const side of [-0.66, 0.66]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.58), stone(0x8a8f8c))
      leg.name = 'bench-leg'
      leg.position.set(side, 0.31, 0)
      g.add(leg)
      legs.push(leg)
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.28, 0.78), stone(0xa3a8a2))
    seat.name = 'bench-seat'
    seat.position.set(0, 0.76, 0)
    g.add(seat)
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.58, 0.26), stone(0x989d98))
    back.name = 'bench-back'
    back.position.set(0, 1.17, -0.28)
    g.add(back)
    g.userData.benchParts = { legs, seat, back }
    // big enough to read as a stone bench on a phone from across the yard
    g.scale.setScalar(1.25)
    applyBenchStage(g, 3)
  } else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.05, 0.4), stone(0x8f8a7e))
    base.position.y = 0.52
    g.add(base)
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.54), stone(0xa39d90))
    top.position.y = 1.12
    g.add(top)
  }
  g.traverse((o) => {
    o.castShadow = true
    o.receiveShadow = true
  })
  return g
}

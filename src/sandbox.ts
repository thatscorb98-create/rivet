import * as THREE from 'three'
import { SANDBOX, defaultSandbox, onSand, type SandboxWork } from '../shared/sandbox'
import { ball, box, cyl, DARKWOOD, shadowy, std, WOOD, WOOD2 } from './make'

/**
 * The sandbox plot, drawn in the same 3D crayon look as the street.
 *
 * Its own ground and timber edge, a flagstone path from the main walk, a
 * house-sized wooden box full of sand, and the bucket on the edge. The sand
 * surface is a real shape with real holes cut out of it, so a hole he digs is a
 * hole in the geometry and not a dark sticker. Mounds stand above the sand.
 * The wheelbarrow itself lives in `yard.ts` with the other yard props and is
 * moved from the same state record.
 */

const clearGroup = (g: THREE.Group): void => {
  for (const child of [...g.children]) {
    child.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        for (const m of mats) m.dispose()
      }
    })
    g.remove(child)
  }
}

export function makeSandbox(): { group: THREE.Group; setWork: (work?: SandboxWork | null) => SandboxWork } {
  const group = new THREE.Group()
  const { cx, cz, plot, outerW, outerD, wallT, wallH, innerW, innerD, baseY, wallTop, sandY, floorY } = SANDBOX

  // ---- the plot: its own ground, a timber edge and a gap for the path ------
  const pw = plot.x1 - plot.x0
  const pd = plot.z1 - plot.z0
  const pcx = (plot.x0 + plot.x1) / 2
  const pcz = (plot.z0 + plot.z1) / 2
  const ground = box(pw, 0.07, pd, std(0x7f8756, 1))
  ground.position.set(pcx, 0.025, pcz)
  group.add(shadowy(ground))

  const edgeMat = WOOD2()
  const edgeH = 0.12
  const edgeT = 0.12
  const edgeY = 0.07
  const addEdge = (w: number, d: number, x: number, z: number): void => {
    const beam = box(w, edgeH, d, edgeMat)
    beam.position.set(x, edgeY, z)
    group.add(shadowy(beam))
    // a dark crayon line along the top of the timber edge
    const line = box(w + 0.01, 0.02, d + 0.01, DARKWOOD())
    line.position.set(x, edgeY + edgeH / 2 + 0.005, z)
    group.add(line)
  }
  addEdge(pw + edgeT, edgeT, pcx, plot.z1)
  addEdge(pw + edgeT, edgeT, pcx, plot.z0)
  addEdge(edgeT, pd, plot.x0, pcz)
  // the east edge opens where the sandbox walk comes in from the street
  const gapZ = cz
  const gapHalf = 0.44
  const e1 = gapZ - gapHalf - plot.z0
  const e2 = plot.z1 - (gapZ + gapHalf)
  if (e1 > 0.1) addEdge(edgeT, e1, plot.x1, plot.z0 + e1 / 2)
  if (e2 > 0.1) addEdge(edgeT, e2, plot.x1, gapZ + gapHalf + e2 / 2)
  for (const [x, z] of [
    [plot.x0, plot.z0],
    [plot.x1, plot.z0],
    [plot.x0, plot.z1],
    [plot.x1, plot.z1],
  ] as [number, number][]) {
    const post = box(0.17, 0.2, 0.17, DARKWOOD())
    post.position.set(x, 0.1, z)
    group.add(shadowy(post))
  }

  // ---- the wooden box: real plank walls, corner posts and dark edges -------
  const boxGroup = new THREE.Group()
  boxGroup.position.set(cx, 0, cz)
  group.add(boxGroup)

  const plankH = (wallH - 0.06) / 2
  const lowerY = baseY + plankH / 2
  const upperY = baseY + plankH + plankH / 2
  const capY = baseY + wallH - 0.03
  const wallZ = outerD / 2 - wallT / 2
  const wallX = outerW / 2 - wallT / 2

  const addPlank = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material): void => {
    const plank = box(w, h, d, mat)
    plank.position.set(x, y, z)
    boxGroup.add(shadowy(plank))
  }
  for (const side of [-1, 1]) {
    addPlank(outerW, plankH, wallT, 0, lowerY, side * wallZ, side > 0 ? WOOD() : WOOD2())
    addPlank(outerW, plankH, wallT, 0, upperY, side * wallZ, side > 0 ? WOOD2() : WOOD())
    addPlank(outerW + 0.05, 0.06, wallT + 0.05, 0, capY, side * wallZ, DARKWOOD())
    // a dark seam and a bottom trim, so the wall reads as stacked boards
    addPlank(outerW + 0.02, 0.025, 0.03, 0, baseY + 0.03, side * (outerD / 2 + 0.01), DARKWOOD())
    addPlank(outerW + 0.02, 0.022, 0.03, 0, baseY + plankH, side * (outerD / 2 + 0.01), DARKWOOD())

    addPlank(wallT, plankH, innerD, side * wallX, lowerY, 0, side > 0 ? WOOD() : WOOD2())
    addPlank(wallT, plankH, innerD, side * wallX, upperY, 0, side > 0 ? WOOD2() : WOOD())
    addPlank(wallT + 0.05, 0.06, innerD + 0.05, side * wallX, capY, 0, DARKWOOD())
    addPlank(0.03, 0.025, innerD + 0.02, side * (outerW / 2 + 0.01), baseY + 0.03, 0, DARKWOOD())
    addPlank(0.03, 0.022, innerD + 0.02, side * (outerW / 2 + 0.01), baseY + plankH, 0, DARKWOOD())
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = box(0.26, wallH + 0.12, 0.26, WOOD2())
      post.position.set(sx * (outerW / 2 - 0.13), baseY + (wallH + 0.12) / 2, sz * (outerD / 2 - 0.13))
      boxGroup.add(shadowy(post))
      const cap = box(0.3, 0.07, 0.3, DARKWOOD())
      cap.position.set(sx * (outerW / 2 - 0.13), baseY + wallH + 0.155, sz * (outerD / 2 - 0.13))
      boxGroup.add(shadowy(cap))
      // a nail head on each post, in the crayon dark
      const nail = ball(0.028, DARKWOOD(), 6)
      nail.position.set(sx * (outerW / 2 - 0.13), baseY + wallH * 0.62, sz * (outerD / 2 - 0.13) + sz * 0.135)
      boxGroup.add(nail)
    }
  }
  // the dark sand floor under the surface, seen through the holes
  const floor = box(innerW, 0.04, innerD, std(0x8a6c42, 1))
  floor.position.set(0, floorY, 0)
  floor.receiveShadow = true
  boxGroup.add(floor)

  // ---- the sand surface, with real holes cut out of it ---------------------
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xcda86c, roughness: 1, side: THREE.DoubleSide })
  const sandMesh = new THREE.Mesh(new THREE.BufferGeometry(), sandMat)
  sandMesh.position.set(cx, sandY, cz)
  sandMesh.receiveShadow = true
  group.add(sandMesh)

  // pale sand lips along the inside of the walls, in the crayon edge look
  for (const side of [-1, 1]) {
    const lipZ = box(innerW, 0.035, 0.06, std(0xd8b77c, 1))
    lipZ.position.set(cx, sandY + 0.012, cz + side * (innerD / 2 - 0.03))
    lipZ.receiveShadow = true
    group.add(lipZ)
    const lipX = box(0.06, 0.035, innerD, std(0xd8b77c, 1))
    lipX.position.set(cx + side * (innerW / 2 - 0.03), sandY + 0.012, cz)
    lipX.receiveShadow = true
    group.add(lipX)
  }

  const holesGroup = new THREE.Group()
  const pilesGroup = new THREE.Group()
  const grainsGroup = new THREE.Group()
  group.add(holesGroup, pilesGroup, grainsGroup)

  // ---- the bucket on the edge ---------------------------------------------
  const bucket = new THREE.Group()
  const bucketMat = std(0x4f8a8f, 0.85)
  const bucketBody = cyl(0.2, 0.15, 0.34, bucketMat, 14)
  bucketBody.position.y = 0.17
  bucket.add(shadowy(bucketBody))
  const bucketBand = cyl(0.178, 0.158, 0.06, std(0x3d6e72, 0.85), 14)
  bucketBand.position.y = 0.1
  bucket.add(shadowy(bucketBand))
  const bucketRim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 8, 18), std(0xd9d2bf, 0.6, 0.3))
  bucketRim.rotation.x = Math.PI / 2
  bucketRim.position.y = 0.34
  bucket.add(shadowy(bucketRim))
  const bucketHandle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.016, 6, 16, Math.PI), std(0x6f7b78, 0.5, 0.5))
  bucketHandle.position.y = 0.34
  bucket.add(shadowy(bucketHandle))
  const bucketLoad = ball(0.16, std(0xcda86c, 1), 10)
  bucketLoad.scale.y = 0.35
  bucketLoad.position.y = 0.35
  bucketLoad.visible = false
  bucket.add(shadowy(bucketLoad))
  bucket.position.set(cx - 0.0, wallTop, cz - outerD / 2)
  bucket.rotation.y = 0.25
  group.add(bucket)

  const setWork = (input?: SandboxWork | null): SandboxWork => {
    const base = defaultSandbox()
    const w = input ?? base
    const work: SandboxWork = {
      ...base,
      ...w,
      holes: Array.isArray(w.holes) ? w.holes : [],
      piles: Array.isArray(w.piles) ? w.piles : [],
      bucket: { ...base.bucket, ...(w.bucket ?? {}) },
      barrow: { ...base.barrow, ...(w.barrow ?? {}) },
      work: Array.isArray(w.work) ? w.work : [],
    }

    // the sand surface with one real opening for every hole
    const shape = new THREE.Shape()
    shape.moveTo(-innerW / 2, -innerD / 2)
    shape.lineTo(innerW / 2, -innerD / 2)
    shape.lineTo(innerW / 2, innerD / 2)
    shape.lineTo(-innerW / 2, innerD / 2)
    shape.closePath()
    for (const h of work.holes) {
      const path = new THREE.Path()
      const hx = h.x - cx
      const hy = -(h.z - cz)
      path.absarc(hx, hy, Math.max(0.12, h.radius), 0, Math.PI * 2, true)
      shape.holes.push(path)
    }
    const geo = new THREE.ShapeGeometry(shape, 24)
    geo.rotateX(-Math.PI / 2)
    sandMesh.geometry.dispose()
    sandMesh.geometry = geo

    // holes: a dark bowl below the surface, a wall and a pale rim
    clearGroup(holesGroup)
    for (const h of work.holes) {
      const g = new THREE.Group()
      g.position.set(h.x, 0, h.z)
      const depth = Math.max(0.08, Math.min(SANDBOX.maxHoleDepth, h.depth))
      const r = Math.max(0.12, h.radius)
      const wall = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 0.82, depth, 16, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x9a7948, roughness: 1, side: THREE.DoubleSide }),
      )
      wall.position.y = sandY - depth / 2
      wall.castShadow = true
      wall.receiveShadow = true
      g.add(wall)
      const bottom = new THREE.Mesh(new THREE.CircleGeometry(r * 0.82, 16), std(0x6f5533, 1))
      bottom.rotation.x = -Math.PI / 2
      bottom.position.y = sandY - depth + 0.004
      bottom.receiveShadow = true
      g.add(bottom)
      const rim = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.1, 18), std(0xd9b77c, 1))
      rim.rotation.x = -Math.PI / 2
      rim.position.y = sandY + 0.008
      rim.receiveShadow = true
      g.add(rim)
      holesGroup.add(g)
    }

    // mounds: a real dome above the sand or the plot, with crayon grain dabs
    clearGroup(pilesGroup)
    for (const p of work.piles) {
      const g = new THREE.Group()
      const baseY = onSand(p.x, p.z) ? sandY : 0.06
      g.position.set(p.x, baseY, p.z)
      const r = Math.max(0.16, p.radius)
      const h = Math.max(0.12, p.height)
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        std(0xd8b377, 1),
      )
      dome.scale.y = h / r
      dome.castShadow = true
      dome.receiveShadow = true
      g.add(dome)
      const top = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.62, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
        std(0xe2c28a, 1),
      )
      top.scale.y = (h * 0.8) / (r * 0.62)
      top.position.set(r * 0.16, 0, -r * 0.1)
      top.castShadow = true
      g.add(top)
      const foot = cyl(r * 1.06, r * 1.12, 0.035, std(0xbf9a61, 1), 16)
      foot.position.y = 0.018
      foot.receiveShadow = true
      g.add(foot)
      for (let i = 0; i < 4; i++) {
        const dab = ball(0.026, std(i % 2 ? 0xf0d8a6 : 0xb9925a, 1), 6)
        dab.scale.y = 0.5
        dab.position.set((i - 1.5) * r * 0.28, h * (0.55 - Math.abs(i - 1.5) * 0.12), (i % 2 ? 0.1 : -0.1) * r)
        g.add(dab)
      }
      pilesGroup.add(g)
    }

    // sand grains: small crayon dabs over the surface, kept clear of holes and mounds
    clearGroup(grainsGroup)
    let seed = 17
    const rnd = (): number => {
      seed = (seed * 9301 + 49297) % 233280
      return seed / 233280
    }
    const grainCols = [0xe3c58c, 0xb9925a, 0xf0d8a6]
    for (let i = 0; i < 96; i++) {
      const x = cx - innerW / 2 + 0.08 + rnd() * (innerW - 0.16)
      const z = cz - innerD / 2 + 0.08 + rnd() * (innerD - 0.16)
      const r = 0.016 + rnd() * 0.018
      if (work.holes.some((h) => Math.hypot(h.x - x, h.z - z) < h.radius + 0.08)) continue
      if (work.piles.some((p) => Math.hypot(p.x - x, p.z - z) < p.radius + 0.05)) continue
      const dab = ball(r, std(grainCols[i % grainCols.length], 1), 6)
      dab.scale.y = 0.35
      dab.position.set(x, sandY + 0.012, z)
      grainsGroup.add(dab)
    }

    // the bucket sits on the edge where the state says, full or empty
    bucket.position.set(work.bucket.x, wallTop, work.bucket.z)
    bucketLoad.visible = Boolean(work.bucket.full)
    return work
  }

  setWork(defaultSandbox())
  return { group, setWork }
}

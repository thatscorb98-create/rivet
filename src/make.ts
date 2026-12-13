import * as THREE from 'three'

/** Small shared builders, so the yard and its props agree on the look. */

export const std = (c: number, r = 0.92, m = 0.04) =>
  new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
export const box = (w: number, h: number, d: number, mat: THREE.Material) =>
  new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
export const cyl = (rt: number, rb: number, h: number, mat: THREE.Material, seg = 10) =>
  new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat)
export const ball = (r: number, mat: THREE.Material, seg = 10) =>
  new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), mat)

export const WOOD = () => std(0x9a7550, 0.9)
export const WOOD2 = () => std(0x86603f, 0.88)
export const DARKWOOD = () => std(0x6a4a30, 0.9)
export const METAL = () => std(0x6f7b78, 0.5, 0.5)
export const STONE = () => std(0x9c9a8e, 0.95)
export const SOIL = () => std(0x4a3626, 1)
export const LEAF = () => std(0x4f6b36, 0.95)
export const LEAF2 = () => std(0x5d7a3f, 0.95)
export const GRASS = () => std(0x6d7f4a, 1)
export const FLOWER = (c: number) => std(c, 0.85)

export const shadowy = <T extends THREE.Object3D>(o: T): T => {
  o.castShadow = true
  o.receiveShadow = true
  return o
}

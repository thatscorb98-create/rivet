import * as THREE from 'three'
import { drawPicture } from './feed'
import { box, cyl, shadowy, std, WOOD, WOOD2 } from './make'
import type { Made } from '../shared/zoo'

/**
 * The street: a small paved way on the open ground to the right of the yard,
 * with fronts on it that are real places he can walk to and work in.
 *
 * The look is the house's look: stone and boards, a tin roof, the same warm low
 * light, no words, no signs, no labels. Every front is a small thing on a phone,
 * so each one is one door, one window and one clear shape.
 */

const C = {
  paving: 0x8f8c80,
  pavingDark: 0x7b786d,
  kerb: 0xa3a094,
  wall: 0x565b53,
  wallDark: 0x474c46,
  beam: 0x3f3830,
  roof: 0x4d5552,
  roofEdge: 0x3b423f,
  glass: 0x9fb6bb,
  canvas: 0xddd6c4,
}

const MAT = {
  paving: std(C.paving, 0.98),
  pavingDark: std(C.pavingDark, 0.98),
  kerb: std(C.kerb, 0.95),
  wall: std(C.wall, 0.98),
  wallDark: std(C.wallDark, 0.98),
  beam: std(C.beam, 0.92),
  roof: std(C.roof, 0.78, 0.14),
  roofEdge: std(C.roofEdge, 0.85),
  glass: new THREE.MeshStandardMaterial({
    color: C.glass,
    metalness: 0.4,
    roughness: 0.2,
    transparent: true,
    opacity: 0.4,
  }),
}

/** One front on the street, and the thing it can show. */
export type Front = { group: THREE.Group; setPicture?: (m?: Made) => void }

/** The paving: flat stones laid in one band, with a kerb along the yard side. */
export function makeStreet(): THREE.Group {
  const g = new THREE.Group()
  const bed = box(7.4, 0.05, 18.6, MAT.paving)
  bed.position.set(22.0, 0.005, 0)
  g.add(shadowy(bed))
  const kerb = box(0.28, 0.1, 18.6, MAT.kerb)
  kerb.position.set(18.45, 0.03, 0)
  g.add(shadowy(kerb))
  // a few darker slabs, so the way is stone and not a grey sheet
  for (let i = 0; i < 12; i++) {
    const slab = box(1.5, 0.02, 1.1, MAT.pavingDark)
    slab.position.set(20.1 + (i % 2) * 2.1, 0.035, -8.2 + i * 1.5)
    g.add(shadowy(slab))
  }
  return g
}

/** A canvas he paints on, drawn small and flat, the same one the easel shows. */
function canvasSheet(w: number, h: number): {
  sheet: THREE.Mesh
  setPicture: (m?: Made) => void
} {
  const el = document.createElement('canvas')
  el.width = 320
  el.height = 240
  const g2 = el.getContext('2d')!
  g2.fillStyle = '#ddd6c4'
  g2.fillRect(0, 0, 320, 240)
  const tex = new THREE.CanvasTexture(el)
  tex.colorSpace = THREE.SRGBColorSpace
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
  )
  let id = ''
  return {
    sheet,
    setPicture: (m?: Made) => {
      if (!m?.drawing || m.id === id) return
      id = m.id
      drawPicture(el.getContext('2d')!, m.drawing)
      tex.needsUpdate = true
    },
  }
}

/**
 * The art studio: a small front with an open door, a window, and a canvas on an
 * easel inside. He stands at the canvas, so a painting here is a painting in the
 * studio. No words on it, and nothing that moves by itself.
 */
export function makeStudio(): Front {
  const g = new THREE.Group()
  // floor and back wall: depth along x, width along z, the door facing the yard
  const floor = box(2.9, 0.06, 3.4, MAT.wallDark)
  floor.position.set(0, 0.04, 0)
  g.add(shadowy(floor))
  const back = box(0.12, 2.0, 3.4, MAT.wall)
  back.position.set(1.42, 1.0, 0)
  g.add(shadowy(back))
  for (const z of [-1.7, 1.7]) {
    const side = box(2.9, 2.0, 0.12, MAT.wall)
    side.position.set(0, 1.0, z)
    g.add(shadowy(side))
  }
  // the front: a window on one side of the doorway, posts and a header beam
  const front = box(0.12, 2.0, 0.9, MAT.wall)
  front.position.set(-1.45, 1.0, -1.3)
  g.add(shadowy(front))
  const sillWall = box(0.12, 0.5, 0.9, MAT.wall)
  sillWall.position.set(-1.45, 0.25, -0.35)
  g.add(shadowy(sillWall))
  const lintel = box(0.12, 0.5, 0.9, MAT.wall)
  lintel.position.set(-1.45, 1.75, -0.35)
  g.add(shadowy(lintel))
  const glass = box(0.04, 0.85, 0.78, MAT.glass)
  glass.position.set(-1.45, 1.18, -0.35)
  g.add(glass)
  for (const z of [-0.75, 0.05]) {
    const post = box(0.14, 2.0, 0.14, MAT.beam)
    post.position.set(-1.45, 1.0, z)
    g.add(shadowy(post))
  }
  const header = box(0.16, 0.24, 3.4, MAT.beam)
  header.position.set(-1.45, 1.9, 0)
  g.add(shadowy(header))
  // a step out in front, and the threshold
  const step = box(0.5, 0.08, 1.0, MAT.kerb)
  step.position.set(-1.75, 0.04, 0.9)
  g.add(shadowy(step))
  // the roof: a low tin slope, the same roof as the house
  const roof = box(3.6, 0.1, 3.9, MAT.roof)
  roof.position.set(0, 2.1, 0)
  roof.rotation.z = 0.06
  g.add(shadowy(roof))
  const edge = box(3.7, 0.07, 0.12, MAT.roofEdge)
  edge.position.set(0, 2.14, -1.95)
  g.add(shadowy(edge))
  const edge2 = box(3.7, 0.07, 0.12, MAT.roofEdge)
  edge2.position.set(0, 2.14, 1.95)
  g.add(shadowy(edge2))

  // inside: an easel with a canvas, a stool, and a tray of crayons
  const legs = new THREE.Group()
  for (const z of [-0.45, 0.45]) {
    const leg = box(0.07, 1.45, 0.07, WOOD2())
    leg.position.set(0.62, 0.72, z)
    leg.rotation.z = -0.1
    legs.add(shadowy(leg))
  }
  const rail = box(0.07, 0.07, 1.1, WOOD())
  rail.position.set(0.62, 0.62, 0)
  legs.add(shadowy(rail))
  g.add(legs)
  const { sheet, setPicture } = canvasSheet(1.15, 0.86)
  sheet.position.set(0.6, 1.28, 0)
  sheet.rotation.y = -Math.PI / 2
  sheet.rotation.x = -0.06
  g.add(shadowy(sheet))
  const stool = cyl(0.22, 0.24, 0.44, WOOD2(), 10)
  stool.position.set(-0.5, 0.22, 1.2)
  g.add(shadowy(stool))
  const tray = box(0.5, 0.06, 0.3, WOOD())
  tray.position.set(1.1, 0.55, -1.3)
  g.add(shadowy(tray))
  for (let i = 0; i < 4; i++) {
    const crayon = box(0.05, 0.05, 0.16, std([0xc8553f, 0x3f6dc8, 0xd8b449, 0x5a8a3f][i], 0.85))
    crayon.position.set(0.95 + i * 0.1, 0.6, -1.3)
    g.add(shadowy(crayon))
  }
  void C.canvas
  return { group: g, setPicture }
}

/**
 * The journaling place: the next front along the street, the same walls and tin
 * roof as the others, one window and one open door. Inside stands a writing desk
 * with paper, a pencil and a small lamp, and the newest note he wrote shows on the
 * paper. No words on the outside, and nothing moves by itself.
 */
export function makeJournal(): Front & { setNote: (text: string) => void } {
  const g = new THREE.Group()
  const floor = box(2.9, 0.06, 3.4, MAT.wallDark)
  floor.position.set(0, 0.04, 0)
  g.add(shadowy(floor))
  const back = box(0.12, 2.0, 3.4, MAT.wall)
  back.position.set(1.42, 1.0, 0)
  g.add(shadowy(back))
  for (const z of [-1.7, 1.7]) {
    const side = box(2.9, 2.0, 0.12, MAT.wall)
    side.position.set(0, 1.0, z)
    g.add(shadowy(side))
  }
  // the front: a window on one side of the doorway, posts and a header beam
  const frontWall = box(0.12, 2.0, 0.9, MAT.wall)
  frontWall.position.set(-1.45, 1.0, -1.3)
  g.add(shadowy(frontWall))
  const sillWall = box(0.12, 0.5, 0.9, MAT.wall)
  sillWall.position.set(-1.45, 0.25, -0.35)
  g.add(shadowy(sillWall))
  const lintel = box(0.12, 0.5, 0.9, MAT.wall)
  lintel.position.set(-1.45, 1.75, -0.35)
  g.add(shadowy(lintel))
  const glass = box(0.04, 0.85, 0.78, MAT.glass)
  glass.position.set(-1.45, 1.18, -0.35)
  g.add(glass)
  for (const z of [-0.75, 0.05]) {
    const post = box(0.14, 2.0, 0.14, MAT.beam)
    post.position.set(-1.45, 1.0, z)
    g.add(shadowy(post))
  }
  const header = box(0.16, 0.24, 3.4, MAT.beam)
  header.position.set(-1.45, 1.9, 0)
  g.add(shadowy(header))
  // a worn mat at the door, so the way in reads from the street
  const mat = box(0.7, 0.03, 1.0, MAT.kerb)
  mat.position.set(-1.8, 0.015, 0.9)
  g.add(shadowy(mat))
  // the roof: the same low tin slope as the studio next door
  const roof = box(3.6, 0.1, 3.9, MAT.roof)
  roof.position.set(0, 2.1, 0)
  roof.rotation.z = 0.06
  g.add(shadowy(roof))
  for (const z of [-1.95, 1.95]) {
    const edge = box(3.7, 0.07, 0.12, MAT.roofEdge)
    edge.position.set(0, 2.14, z)
    g.add(shadowy(edge))
  }

  // inside: the writing desk against the back wall, a stool, a small lamp
  const top = box(0.7, 0.06, 1.5, WOOD())
  top.position.set(1.0, 0.78, 0.1)
  g.add(shadowy(top))
  for (const z of [-0.55, 0.75]) {
    for (const x of [0.78, 1.24]) {
      const leg = box(0.07, 0.76, 0.07, WOOD2())
      leg.position.set(x, 0.38, z)
      g.add(shadowy(leg))
    }
  }
  const stool = cyl(0.22, 0.24, 0.44, WOOD2(), 10)
  stool.position.set(0.36, 0.22, 0.1)
  g.add(shadowy(stool))
  const lampBase = cyl(0.09, 0.11, 0.05, MAT.beam, 8)
  lampBase.position.set(1.2, 0.83, -0.62)
  g.add(shadowy(lampBase))
  const lampPost = box(0.04, 0.32, 0.04, MAT.beam)
  lampPost.position.set(1.2, 1.0, -0.62)
  g.add(shadowy(lampPost))
  const shade = cyl(0.16, 0.1, 0.14, MAT.beam, 8)
  shade.position.set(1.2, 1.2, -0.62)
  g.add(shadowy(shade))
  const pencil = box(0.3, 0.02, 0.02, WOOD2())
  pencil.position.set(0.98, 0.82, 0.72)
  g.add(shadowy(pencil))

  // the paper: the newest note he wrote, drawn on the page itself
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 190
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const paint = (text: string) => {
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#f6f1e2'
    ctx.fillRect(0, 0, 256, 190)
    ctx.fillStyle = '#b9b2a0'
    for (let i = 0; i < 7; i++) ctx.fillRect(16, 52 + i * 19, 224, 1)
    if (!text) {
      ctx.fillStyle = '#c9c2b0'
      ctx.font = '600 15px ui-sans-serif, system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('nothing written yet', 128, 95)
      tex.needsUpdate = true
      return
    }
    ctx.fillStyle = '#3a3f42'
    ctx.font = '600 15px ui-sans-serif, system-ui, sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    const rows: string[] = []
    let row = ''
    for (const word of text.split(/\s+/)) {
      const next = row ? `${row} ${word}` : word
      if (ctx.measureText(next).width > 218 && row) {
        rows.push(row)
        row = word
      } else row = next
      if (rows.length >= 7) break
    }
    if (row && rows.length < 8) rows.push(row)
    rows.slice(0, 8).forEach((r, i) => ctx.fillText(r, 16, 46 + i * 19))
    tex.needsUpdate = true
  }
  paint('')
  const paper = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.46),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
  )
  paper.position.set(0.96, 0.9, 0.1)
  paper.rotation.y = -Math.PI / 2
  paper.rotation.x = -0.72
  g.add(shadowy(paper))

  let shown = ''
  const setNote = (text: string) => {
    const clean = (text || '').trim()
    if (clean === shown) return
    shown = clean
    paint(clean)
  }
  return { group: g, setNote }
}

/** The street bench: a plain wooden bench on the paving between the fronts. */
export function makeBench(): { group: THREE.Group } {
  const g = new THREE.Group()
  for (const z of [-0.72, 0.72]) {
    const leg = box(0.5, 0.44, 0.09, WOOD2())
    leg.position.set(0, 0.24, z)
    g.add(shadowy(leg))
    const post = box(0.08, 0.5, 0.09, WOOD2())
    post.position.set(0.2, 0.66, z)
    g.add(shadowy(post))
  }
  const seat = box(0.56, 0.09, 1.72, WOOD())
  seat.position.set(0, 0.47, 0)
  g.add(shadowy(seat))
  const back = box(0.08, 0.26, 1.72, WOOD())
  back.position.set(0.22, 0.74, 0)
  back.rotation.z = 0.12
  g.add(shadowy(back))
  const rail = box(0.06, 0.06, 1.6, WOOD2())
  rail.position.set(0.06, 0.3, 0)
  g.add(shadowy(rail))
  return { group: g }
}

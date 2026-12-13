import * as THREE from 'three'
import { drawPicture } from './feed'
import type { Made } from '../shared/zoo'
import { box, cyl, METAL, shadowy, std, WOOD, WOOD2 } from './make'

/**
 * The four spots, each with its own thing to look at: a canvas up on the
 * easel, paper and a lamp at the desk, his thoughts on the board, and the
 * seat by the water.
 */

export type Prop = {
  group: THREE.Group
  setPicture?: (m?: Made) => void
  setThought?: (m?: Made) => void
}

function paintCanvas(drawing?: Made['drawing']): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 320
  c.height = 240
  const g = c.getContext('2d')!
  if (drawing) drawPicture(g, drawing)
  else {
    g.fillStyle = '#ddd6c4'
    g.fillRect(0, 0, 320, 240)
    g.strokeStyle = '#8a6a4a'
    g.lineWidth = 8
    g.strokeRect(4, 4, 312, 232)
    g.fillStyle = '#b9b0a0'
    g.font = '600 22px ui-sans-serif, system-ui, sans-serif'
    g.textAlign = 'center'
    g.fillText('a blank canvas', 160, 128)
  }
  return c
}

function makeEasel(): Prop {
  const g = new THREE.Group()
  const w = WOOD()
  for (const s of [-1, 1]) {
    const leg = box(0.07, 1.7, 0.07, w)
    leg.position.set(s * 0.4, 0.85, 0)
    leg.rotation.z = s * 0.14
    g.add(shadowy(leg))
  }
  const back = box(0.07, 1.6, 0.07, w)
  back.position.set(0, 0.8, -0.44)
  back.rotation.x = 0.28
  g.add(shadowy(back))
  const shelf = box(1.2, 0.04, 0.1, w)
  shelf.position.set(0, 0.7, 0.18)
  g.add(shadowy(shelf))
  const canvasEl = paintCanvas()
  const tex = new THREE.CanvasTexture(canvasEl)
  tex.colorSpace = THREE.SRGBColorSpace
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.86),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
  )
  sheet.position.set(0, 1.16, 0.16)
  sheet.rotation.x = -0.09
  g.add(shadowy(sheet))
  let id = ''
  const setPicture = (m?: Made) => {
    if (!m?.drawing || m.id === id) return
    id = m.id
    drawPicture(canvasEl.getContext('2d')!, m.drawing)
    tex.needsUpdate = true
  }
  return { group: g, setPicture }
}

function makeDesk(): Prop {
  const g = new THREE.Group()
  const top = box(1.7, 0.08, 0.8, WOOD2())
  top.position.y = 0.74
  g.add(shadowy(top))
  for (const x of [-0.7, 0.7])
    for (const z of [-0.3, 0.3]) {
      const leg = box(0.09, 0.74, 0.09, WOOD2())
      leg.position.set(x, 0.37, z)
      g.add(shadowy(leg))
    }
  const sheet = box(0.5, 0.012, 0.36, std(0xf2ecdc, 1))
  sheet.position.set(-0.24, 0.8, 0.08)
  sheet.rotation.y = 0.14
  g.add(shadowy(sheet))
  const pen = cyl(0.012, 0.012, 0.26, std(0x2f3436, 0.6), 6)
  pen.rotation.z = 1.2
  pen.position.set(0.16, 0.82, 0.16)
  g.add(pen)
  const stem = cyl(0.03, 0.03, 0.46, METAL(), 6)
  stem.position.set(0.55, 1.0, -0.18)
  g.add(shadowy(stem))
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.16, 12, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x3f6b5f,
      emissive: 0xffd9a0,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
    }),
  )
  shade.position.set(0.55, 1.26, -0.18)
  g.add(shadowy(shade))
  const cup = cyl(0.07, 0.06, 0.11, std(0xa9643f, 0.95), 8)
  cup.position.set(-0.56, 0.83, -0.16)
  g.add(shadowy(cup))
  return { group: g }
}

function makeBoard(): Prop {
  const g = new THREE.Group()
  for (const x of [-0.82, 0.82]) {
    const post = box(0.1, 1.8, 0.1, WOOD())
    post.position.set(x, 0.9, 0)
    g.add(shadowy(post))
  }
  const face = box(1.8, 1.2, 0.07, WOOD2())
  face.position.set(0, 1.16, 0.02)
  g.add(shadowy(face))
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 176
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  {
    const g0 = c.getContext('2d')!
    g0.fillStyle = '#f2ecdc'
    g0.fillRect(0, 0, 256, 176)
    g0.fillStyle = '#8a8578'
    g0.font = '600 16px ui-sans-serif, system-ui, sans-serif'
    g0.textAlign = 'center'
    g0.textBaseline = 'middle'
    g0.fillText('a thought will go here', 128, 88)
  }
  const card = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.96),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
  )
  card.position.set(0, 1.2, 0.08)
  g.add(card)
  let id = ''
  const setThought = (m?: Made) => {
    if (!m || m.id === id) return
    id = m.id
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#f2ecdc'
    ctx.fillRect(0, 0, 256, 176)
    ctx.fillStyle = '#2b2f31'
    ctx.font = '600 17px ui-sans-serif, system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const words = (m.text || m.title).split(/\s+/)
    const rows: string[] = []
    let row = ''
    for (const word of words) {
      const next = row ? `${row} ${word}` : word
      if (ctx.measureText(next).width > 214 && row) {
        rows.push(row)
        row = word
      } else row = next
      if (rows.length >= 5) break
    }
    if (row) rows.push(row)
    rows.slice(0, 6).forEach((r, i) => ctx.fillText(r, 128, 88 + (i - (rows.length - 1) / 2) * 23))
    tex.needsUpdate = true
  }
  return { group: g, setThought }
}

function makeSeat(): Prop {
  const g = new THREE.Group()
  const seat = box(1.7, 0.09, 0.54, WOOD())
  seat.position.y = 0.46
  g.add(shadowy(seat))
  const back = box(1.7, 0.44, 0.08, WOOD())
  back.position.set(0, 0.72, -0.24)
  g.add(shadowy(back))
  for (const s of [-1, 1]) {
    const leg = box(0.1, 0.46, 0.46, WOOD2())
    leg.position.set(s * 0.7, 0.23, 0)
    g.add(shadowy(leg))
  }
  return { group: g }
}

export function makeProps(): { easel: Prop; desk: Prop; board: Prop; seat: Prop } {
  return { easel: makeEasel(), desk: makeDesk(), board: makeBoard(), seat: makeSeat() }
}

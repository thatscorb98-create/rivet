import * as THREE from 'three'
import { drawPicture } from './feed'
import { box, cyl, shadowy, std, WOOD, WOOD2 } from './make'
import type { Made } from '../shared/zoo'
import { SMALL_STREET, STREET_DRAINS, STREET_LAMPS, STREET_LOTS } from '../shared/street-plan'

/**
 * The street: a paved way along the park's right side, with big buildings on
 * their own plots. Each plot has its own ground, a flagstone path to the door,
 * a lamp and a plant by the door. The plots are open to the park and the street.
 *
 * The look is the house's look: stone walls, a pitched tin roof, the same warm
 * low light. No words on anything: the sign over a door is a painted shape.
 */

const C = {
  paving: 0x8f8c80,
  pavingDark: 0x7b786d,
  kerb: 0xa3a094,
  wall: 0x5d6259,
  wallDark: 0x4b504a,
  beam: 0x3f3830,
  roof: 0x4d5552,
  roofEdge: 0x3b423f,
  glass: 0x9fb6bb,
  earth: 0x77874f,
  door: 0x7a4a30,
  doorTeal: 0x3f6b62,
  doorBlue: 0x3f5578,
  doorPlum: 0x6a4a78,
  pot: 0xa9603f,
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
    opacity: 0.42,
  }),
  earth: std(C.earth, 1),
  lampGlass: new THREE.MeshStandardMaterial({
    color: 0xfff0cf,
    emissive: 0xffcf8a,
    emissiveIntensity: 0.12,
    roughness: 0.4,
  }),
}

/** One front on the street, and the thing it can show. */
export type Front = { group: THREE.Group; setPicture?: (m?: Made) => void }

/** The paving: a straight street down the centre with a branch to the right. */
export function makeStreet(): THREE.Group {
  const g = new THREE.Group()
  const L = 38
  const W = 2.5
  const BRANCH = 16
  // the centre street runs the whole length of the yard
  const bed = box(W, 0.05, L, MAT.paving)
  bed.position.set(0, 0.005, 0)
  g.add(shadowy(bed))
  // the right branch leaves the centre at mid-height and runs to the east edge
  const branchLen = BRANCH - W / 2
  const branch = box(branchLen, 0.05, W, MAT.paving)
  branch.position.set(W / 2 + branchLen / 2, 0.005, 0)
  g.add(shadowy(branch))
  // kerbs along the centre street, split where the branch joins
  for (const side of [-1, 1]) {
    for (const [z0, z1] of [
      [-L / 2, -W / 2],
      [W / 2, L / 2],
    ] as [number, number][]) {
      const kerb = box(0.22, 0.1, z1 - z0, MAT.kerb)
      kerb.position.set(side * 1.3, 0.03, (z0 + z1) / 2)
      g.add(shadowy(kerb))
    }
  }
  // kerbs along the branch, north and south sides
  for (const side of [-1, 1]) {
    const kerb = box(branchLen, 0.1, 0.22, MAT.kerb)
    kerb.position.set(W / 2 + branchLen / 2, 0.03, side * 1.3)
    g.add(shadowy(kerb))
  }
  // flat slabs down the centre street
  for (let i = 0; i < 25; i++) {
    const slab = box(1.3, 0.02, 1.0, MAT.pavingDark)
    slab.position.set(i % 2 ? 0.35 : -0.35, 0.035, -17.4 + i * 1.45)
    g.add(shadowy(slab))
  }
  // flat slabs along the branch
  for (let i = 0; i < 10; i++) {
    const slab = box(1.0, 0.02, 1.3, MAT.pavingDark)
    slab.position.set(2.4 + i * 1.45, 0.035, i % 2 ? 0.35 : -0.35)
    g.add(shadowy(slab))
  }
  return g
}

/**
 * Piece 52a: the new small street on the clear ground right of the old yard.
 *
 * One straight road, a low kerb, a pale sidewalk on each side, two lamps and
 * two round drain covers. Every stone is its own slightly turned, slightly
 * different flat slab, so the road and walks read as hand-drawn, not as one
 * flat grey rectangle. The three empty lots from STREET_LOTS get a clear earth
 * pad and four corner posts with nothing inside: they are ready for 52b.
 * All numbers are yard coordinates, drawn in the same world group as the yard.
 */
export function makeSmallStreet(): THREE.Group {
  const g = new THREE.Group()
  const { x, z0, z1, roadHalf, walkW, kerbW, walkWest, walkEast } = SMALL_STREET
  const len = z1 - z0
  const midZ = (z0 + z1) / 2

  let seed = 5201
  const rnd = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  const jitter = (amount: number): number => (rnd() - 0.5) * 2 * amount

  const roadMats = [0x918d80, 0x858176, 0x9b978a, 0x7d796f, 0x8c887b].map((c) => std(c, 0.98))
  const walkMats = [0xc8bda3, 0xbfb399, 0xd1c6ac, 0xb8ad94, 0xc3b89e].map((c) => std(c, 0.96))
  const kerbMats = [0xd4c8ac, 0xc5b99d, 0xcdc1a5].map((c) => std(c, 0.94))
  const iron = std(0x4a4740, 0.9, 0.15)
  const ironDark = std(0x2f2d29, 0.95, 0.1)
  const chalk = std(0xd9d0b8, 0.98)

  // dark soft base and grout under the whole street so no seam shows raw grass
  const grout = box(roadHalf * 2 + 0.22, 0.018, len, std(0x6c695f, 1))
  grout.position.set(x, 0.004, midZ)
  g.add(shadowy(grout))

  // the road: one hand-laid slab at a time, uneven width, turn and shade
  const slabs = 26
  for (let i = 0; i < slabs; i++) {
    const t0 = i / slabs
    const t1 = (i + 1) / slabs
    const segLen = (t1 - t0) * len
    const slab = box(roadHalf * 2 - 0.08 + jitter(0.12), 0.032, segLen + 0.03, roadMats[i % roadMats.length])
    slab.position.set(x + jitter(0.07), 0.022 + rnd() * 0.011, z0 + ((t0 + t1) / 2) * len)
    slab.rotation.y = jitter(0.022)
    g.add(shadowy(slab))
  }
  // small hand-drawn chips and worn patches down the road
  for (let i = 0; i < 18; i++) {
    const chip = box(0.28 + rnd() * 0.42, 0.038, 0.2 + rnd() * 0.34, roadMats[(i + 2) % roadMats.length])
    chip.position.set(x + jitter(roadHalf - 0.55), 0.04 + rnd() * 0.008, z0 + 1 + rnd() * (len - 2))
    chip.rotation.y = jitter(0.5)
    g.add(shadowy(chip))
  }

  // pale chalk dashes down the middle, each a little different
  for (let z = z0 + 1.3; z < z1 - 1.0; z += 3.1) {
    if (Math.abs(z - 2.2) < 1.4) continue
    const dash = box(0.16 + jitter(0.03), 0.02, 0.95 + jitter(0.2), chalk)
    dash.position.set(x + jitter(0.05), 0.058, z)
    dash.rotation.y = jitter(0.04)
    g.add(shadowy(dash))
  }

  // the crossing: five pale flat stones across the road, hand-set at the walk
  for (let i = 0; i < 5; i++) {
    const step = box(0.48 + jitter(0.05), 0.026, 0.58 + jitter(0.05), walkMats[(i + 1) % walkMats.length])
    step.position.set(x - roadHalf + 0.38 + i * 0.81, 0.06, 2.2 + jitter(0.04))
    step.rotation.y = jitter(0.05)
    g.add(shadowy(step))
  }

  // the kerbs: short uneven stones down each side of the road
  for (const side of [-1, 1]) {
    const kx = x + side * (roadHalf + kerbW / 2)
    let z = z0
    let n = 0
    while (z < z1 - 0.05) {
      const seg = Math.min(z1 - z, 1.15 + rnd() * 0.8)
      const kerb = box(kerbW + jitter(0.02), 0.1, seg - 0.04, kerbMats[n % kerbMats.length])
      kerb.position.set(kx + jitter(0.015), 0.05 + rnd() * 0.012, z + seg / 2)
      kerb.rotation.y = jitter(0.015)
      g.add(shadowy(kerb))
      z += seg
      n++
    }
  }

  // the two sidewalks: rows of warm hand-set flagstones with dark joints
  for (const [wx, side] of [
    [walkWest, -1],
    [walkEast, 1],
  ] as [number, number][]) {
    const joint = box(walkW, 0.018, len, std(0x8c8372, 1))
    joint.position.set(wx, 0.006, midZ)
    g.add(shadowy(joint))
    const rows = Math.round(len / 0.83)
    for (let i = 0; i < rows; i++) {
      const rowLen = len / rows
      for (let half = 0; half < 2; half++) {
        const flag = box(walkW / 2 - 0.06 + jitter(0.035), 0.04, rowLen - 0.07 + jitter(0.025), walkMats[(i + half + (side > 0 ? 2 : 0)) % walkMats.length])
        flag.position.set(wx + (half ? 1 : -1) * (walkW / 4) + jitter(0.025), 0.04 + rnd() * 0.007, z0 + (i + 0.5) * rowLen)
        flag.rotation.y = jitter(0.035)
        g.add(shadowy(flag))
      }
    }
  }

  // drain covers: round iron discs with a rim and four dark slots
  for (const drain of STREET_DRAINS) {
    const rim = cyl(0.4, 0.4, 0.035, ironDark, 14)
    rim.position.set(drain.x, 0.065, drain.z)
    g.add(shadowy(rim))
    const disc = cyl(0.33, 0.33, 0.04, iron, 14)
    disc.position.set(drain.x, 0.082, drain.z)
    g.add(shadowy(disc))
    for (let i = 0; i < 4; i++) {
      const slot = box(0.44, 0.014, 0.055, ironDark)
      slot.position.set(drain.x, 0.104, drain.z - 0.18 + i * 0.12)
      slot.rotation.y = (i % 2 ? 1 : -1) * 0.04
      g.add(shadowy(slot))
    }
  }

  // two street lamps, one on each sidewalk, with a warm lantern
  for (const lamp of STREET_LAMPS) {
    const foot = cyl(0.2, 0.25, 0.16, ironDark, 10)
    foot.position.set(lamp.x, 0.08, lamp.z)
    g.add(shadowy(foot))
    const post = cyl(0.055, 0.075, 2.3, iron, 10)
    post.position.set(lamp.x, 1.3, lamp.z)
    g.add(shadowy(post))
    const collar = cyl(0.1, 0.1, 0.08, kerbMats[0], 10)
    collar.position.set(lamp.x, 2.42, lamp.z)
    g.add(shadowy(collar))
    const lantern = box(0.28, 0.34, 0.28, MAT.lampGlass)
    lantern.position.set(lamp.x, 2.64, lamp.z)
    g.add(lantern)
    const cap = cyl(0.21, 0.07, 0.13, ironDark, 10)
    cap.position.set(lamp.x, 2.88, lamp.z)
    g.add(shadowy(cap))
  }

  // the three clear empty lots for 52b: earth pad, low border and four corner posts
  const lotEarth = std(0x9c9475, 1)
  const lotEdge = std(0x7d765b, 1)
  for (const lot of STREET_LOTS) {
    const pad = box(lot.w, 0.036, lot.d, lotEarth)
    pad.position.set(lot.cx, 0.008, lot.cz)
    pad.receiveShadow = true
    g.add(shadowy(pad))
    // low border strips show the clear lot edge without filling the lot
    for (const [w, d, ox, oz] of [
      [lot.w, 0.2, 0, -lot.d / 2 + 0.1],
      [lot.w, 0.2, 0, lot.d / 2 - 0.1],
      [0.2, lot.d - 0.4, -lot.w / 2 + 0.1, 0],
      [0.2, lot.d - 0.4, lot.w / 2 - 0.1, 0],
    ] as [number, number, number, number][]) {
      const edge = box(w, 0.075, d, lotEdge)
      edge.position.set(lot.cx + ox, 0.038, lot.cz + oz)
      g.add(shadowy(edge))
    }
  }

  return g
}

/**
 * Piece 52b: the art studio on artStudioLot, at (20.68, -9.00).
 * A small open storefront facing east onto the new street, with a real room
 * to stand in, an easel with a canvas, paint pots and a shelf of finished
 * canvases. Local front is -x (like every makeShell front) and the caller
 * turns it a half circle so the door opens east. Origin is the room centre.
 */
export function makeLotArtStudio(): Front & { setPictures: (list: Made[]) => void } {
  const g = makeShell({
    W: 4.4,
    D: 4.8,
    H: 3.0,
    doorZ: 0,
    doorW: 1.15,
    doorColor: C.doorTeal,
    winZ: [-1.4, 1.4],
    sign: 'brush',
  })
  // the easel near the west (back) wall, local +x, facing the open room
  const ex = 1.35
  for (const z of [-0.55, 0.55]) {
    const leg = box(0.09, 1.95, 0.09, WOOD2())
    leg.position.set(ex, 0.98, z)
    leg.rotation.z = -0.08
    g.add(shadowy(leg))
  }
  const brace = box(0.09, 0.09, 1.25, WOOD())
  brace.position.set(ex, 0.84, 0)
  g.add(shadowy(brace))
  const backLeg = box(0.08, 1.75, 0.08, WOOD2())
  backLeg.position.set(ex + 0.35, 0.88, 0)
  backLeg.rotation.z = -0.22
  g.add(shadowy(backLeg))
  const { sheet, setPicture } = canvasSheet(1.45, 1.08)
  sheet.position.set(ex - 0.08, 1.62, 0)
  sheet.rotation.y = -Math.PI / 2
  sheet.rotation.x = -0.05
  g.add(shadowy(sheet))
  const easelShelf = box(0.3, 0.06, 1.55, WOOD())
  easelShelf.position.set(ex - 0.06, 1.02, 0)
  g.add(shadowy(easelShelf))
  // paint pots in a row on a low bench beside the easel
  const potBench = box(0.52, 0.08, 0.9, WOOD())
  potBench.position.set(1.2, 0.62, 1.22)
  g.add(shadowy(potBench))
  const potLegs = box(0.46, 0.58, 0.74, WOOD2())
  potLegs.position.set(1.2, 0.3, 1.22)
  g.add(shadowy(potLegs))
  const paintColours = [0xc8553f, 0x3f6dc8, 0xd8b449, 0x5a8a3f, 0x8a5a9a]
  for (let i = 0; i < paintColours.length; i++) {
    const pot = cyl(0.1, 0.12, 0.17, std(paintColours[i], 0.82), 10)
    pot.position.set(1.2 - 0.17 + (i % 2) * 0.3, 0.75 + Math.floor(i / 2) * 0.02, 0.92 + Math.floor(i / 2) * 0.28)
    g.add(shadowy(pot))
  }
  // a wall shelf of finished canvases along the north wall (local +z)
  const rack = box(0.16, 0.07, 1.75, WOOD())
  rack.position.set(0.3, 1.42, 2.12)
  g.add(shadowy(rack))
  const shelfSheets = [canvasSheet(0.72, 0.54), canvasSheet(0.72, 0.54), canvasSheet(0.72, 0.54)]
  for (let i = 0; i < shelfSheets.length; i++) {
    const s = shelfSheets[i].sheet
    s.position.set(-0.28 + i * 0.56, 1.74, 2.14)
    s.rotation.y = 0
    s.rotation.x = -0.12
    g.add(shadowy(s))
  }
  const setPictures = (list: Made[]): void => {
    const done = list.filter((m) => m && m.kind === 'painting' && m.drawing).slice(-3)
    shelfSheets.forEach((s, i) => {
      if (done[i]) s.setPicture(done[i])
    })
  }
  return { group: g, setPicture, setPictures }
}

/**
 * Piece 52b: the journaling place on journalingLot, at (20.68, 7.50).
 * A quiet nook facing east onto the new street: a writing desk with a stool,
 * a small lamp, paper and a small quill sign over the door. Origin is the room
 * centre; the caller turns it so the door opens east.
 */
export function makeLotJournalNook(): Front & { setNote: (text: string) => void } {
  const g = makeShell({
    W: 4.4,
    D: 4.8,
    H: 3.0,
    doorZ: 0,
    doorW: 1.15,
    doorColor: C.doorBlue,
    winZ: [-1.4, 1.4],
    sign: 'quill',
  })
  const desk = box(0.95, 0.08, 2.3, WOOD())
  desk.position.set(1.55, 0.9, 0)
  g.add(shadowy(desk))
  for (const z of [-0.95, 0.95]) {
    for (const x of [1.2, 1.9]) {
      const leg = box(0.09, 0.88, 0.09, WOOD2())
      leg.position.set(x, 0.44, z)
      g.add(shadowy(leg))
    }
  }
  const stool = cyl(0.26, 0.29, 0.5, WOOD2(), 10)
  stool.position.set(0.55, 0.25, 0)
  g.add(shadowy(stool))
  const lampBase = cyl(0.11, 0.13, 0.06, MAT.beam, 8)
  lampBase.position.set(1.35, 0.97, -0.85)
  g.add(shadowy(lampBase))
  const lampPost = box(0.05, 0.4, 0.05, MAT.beam)
  lampPost.position.set(1.35, 1.18, -0.85)
  g.add(shadowy(lampPost))
  const shade = cyl(0.2, 0.13, 0.17, MAT.beam, 8)
  shade.position.set(1.35, 1.44, -0.85)
  g.add(shadowy(shade))
  const glow = box(0.16, 0.06, 0.16, MAT.lampGlass)
  glow.position.set(1.35, 1.33, -0.85)
  g.add(glow)
  const pencil = box(0.04, 0.03, 0.4, WOOD2())
  pencil.position.set(1.3, 0.96, 0.65)
  pencil.rotation.y = 0.2
  g.add(shadowy(pencil))
  // a small house-style sign on a short post by the door path
  const little = signBoard('quill')
  little.scale.set(0.62, 0.62, 1)
  little.position.set(-2.72, 1.22, 0.98)
  little.rotation.y = -Math.PI / 2
  g.add(shadowy(little))
  const post = box(0.07, 1.0, 0.07, MAT.beam)
  post.position.set(-2.74, 0.5, 0.98)
  g.add(shadowy(post))
  // the paper shows the newest shared entry left at this nook
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 190
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const paint = (text: string): void => {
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
      ctx.fillText('quiet page', 128, 95)
      tex.needsUpdate = true
      return
    }
    ctx.fillStyle = '#3a3f42'
    ctx.font = '600 14px ui-sans-serif, system-ui, sans-serif'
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
    new THREE.PlaneGeometry(0.75, 0.55),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
  )
  paper.position.set(1.32, 1.0, 0.05)
  paper.rotation.y = -Math.PI / 2
  paper.rotation.x = -0.72
  g.add(shadowy(paper))
  let shown = ''
  const setNote = (text: string): void => {
    const clean = (text || '').trim()
    if (clean === shown) return
    shown = clean
    paint(clean)
  }
  return { group: g, setNote }
}

/**
 * Piece 52b: one crayon bench facing the street on benchLot, at (35.32, 0.00),
 * with a small tree beside it. The bench keeps the same wood and shape as the
 * other crayon benches in the yard.
 */
export function makeLotBench(): { group: THREE.Group } {
  const g = new THREE.Group()
  const bench = makeBench()
  bench.group.position.set(35.55, 0, 0)
  // makeBench has its back at +x and faces -x (west, to the street): no turn.
  g.add(bench.group)
  // a small tree beside the bench on the east side of the lot
  const trunk = cyl(0.14, 0.2, 1.5, WOOD2(), 8)
  trunk.position.set(37.1, 0.75, 2.1)
  g.add(shadowy(trunk))
  const leaves = [
    [37.1, 2.0, 2.1, 0.85, 0x5f8d4c],
    [37.55, 1.75, 1.8, 0.6, 0x6f9c5f],
    [36.7, 1.8, 2.35, 0.58, 0x548046],
  ] as const
  for (const [x, y, z, r, col] of leaves) {
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), std(col, 0.95))
    blob.position.set(x, y, z)
    blob.castShadow = true
    g.add(blob)
  }
  return { group: g }
}

/** A flat board with a painted shape on it: a brush for the studio, a quill for
 *  the journaling place, a simple roof mark for the house. No words. */
function signBoard(kind: 'brush' | 'quill' | 'home' | 'screen'): THREE.Mesh {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 96
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#e8dfcb'
  ctx.fillRect(0, 0, 256, 96)
  ctx.strokeStyle = '#8a6a4a'
  ctx.lineWidth = 8
  ctx.strokeRect(4, 4, 248, 88)
  if (kind === 'brush') {
    // a paint brush: a handle and a fat bristle end
    ctx.strokeStyle = '#3a3f42'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.moveTo(86, 70)
    ctx.lineTo(152, 30)
    ctx.stroke()
    ctx.fillStyle = '#3f6dc8'
    ctx.beginPath()
    ctx.ellipse(170, 26, 26, 18, -0.55, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#d8b449'
    ctx.beginPath()
    ctx.arc(70, 78, 12, 0, Math.PI * 2)
    ctx.fill()
  } else if (kind === 'quill') {
    // a feather: a curved spine with barbs
    ctx.strokeStyle = '#3a3f42'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.moveTo(84, 76)
    ctx.quadraticCurveTo(118, 52, 172, 22)
    ctx.stroke()
    ctx.fillStyle = '#5a8a3f'
    ctx.beginPath()
    ctx.moveTo(110, 62)
    ctx.quadraticCurveTo(150, 20, 184, 18)
    ctx.quadraticCurveTo(150, 52, 110, 62)
    ctx.fill()
    ctx.fillStyle = '#3f5578'
    ctx.beginPath()
    ctx.arc(80, 80, 9, 0, Math.PI * 2)
    ctx.fill()
  } else if (kind === 'screen') {
    // a computer screen: a glowing rectangle on a short stand, with a blinking
    // cursor bar, no words
    ctx.fillStyle = '#3a3f42'
    ctx.fillRect(78, 30, 100, 46)
    ctx.fillStyle = '#8fd0e8'
    ctx.fillRect(86, 37, 84, 32)
    ctx.fillStyle = '#3f5578'
    ctx.fillRect(122, 76, 12, 8)
    ctx.fillRect(102, 82, 52, 5)
    ctx.fillStyle = '#f6f1e2'
    ctx.fillRect(96, 47, 22, 5)
    ctx.fillRect(96, 57, 40, 5)
    ctx.fillRect(142, 47, 20, 5)
  } else {
    // a small house: roof line over a door
    ctx.strokeStyle = '#3a3f42'
    ctx.lineWidth = 9
    ctx.beginPath()
    ctx.moveTo(76, 48)
    ctx.lineTo(128, 20)
    ctx.lineTo(180, 48)
    ctx.stroke()
    ctx.fillStyle = '#7a4a30'
    ctx.fillRect(116, 50, 24, 30)
    ctx.fillStyle = '#5a8a3f'
    ctx.fillRect(90, 56, 12, 24)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 0.56),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
  )
  return board
}

type ShellOpts = {
  W: number
  D: number
  H: number
  doorZ: number
  doorW: number
  doorColor: number
  winZ: [number, number]
  sign: 'brush' | 'quill' | 'home' | 'screen'
  floorMat?: THREE.Material
}

/**
 * An open room on the street: a floor, low walls with the same stone colours,
 * tall corner posts, a real open doorway and a sign over it. There is no roof,
 * so the person can see him inside at the easel and at the desk from his phone.
 * The front faces -x, out onto the street. Local origin is the middle of the floor.
 */
function makeShell(o: ShellOpts): THREE.Group {
  const g = new THREE.Group()
  const { W, D, doorZ, doorW, doorColor, sign } = o
  // the windows and the old height are kept in the options for the callers; an
  // open room is read from above and has low walls instead of window openings
  void o.winZ
  void o.H
  const hw = W / 2
  const hd = D / 2
  const wallMat = MAT.wall
  const frontX = -hd
  const LOW = 0.78

  // floor: a thin dark slab, top at 0.08, the same height the walk grid uses
  const floor = box(D + 0.36, 0.08, W + 0.36, o.floorMat ?? MAT.wallDark)
  floor.position.set(0, 0.04, 0)
  g.add(shadowy(floor))

  // back and side walls, low enough to see over into the room
  const back = box(0.18, LOW, W, wallMat)
  back.position.set(hd - 0.09, LOW / 2, 0)
  g.add(shadowy(back))
  for (const z of [-hw + 0.09, hw - 0.09]) {
    const side = box(D, LOW, 0.18, wallMat)
    side.position.set(0, LOW / 2, z)
    g.add(shadowy(side))
  }

  // the front: a low knee wall each side of the doorway, left open to walk in
  const door: [number, number] = [doorZ - doorW / 2, doorZ + doorW / 2]
  const curbH = 0.4
  for (const [z0, z1] of [
    [-hw, door[0]],
    [door[1], hw],
  ] as [number, number][]) {
    if (z1 - z0 <= 0.02) continue
    const curb = box(0.18, curbH, z1 - z0, wallMat)
    curb.position.set(frontX, curbH / 2, (z0 + z1) / 2)
    g.add(shadowy(curb))
  }

  // tall corner posts keep the shape of the room without blocking the view
  for (const x of [frontX, hd - 0.09]) {
    for (const z of [-hw + 0.09, hw - 0.09]) {
      const post = box(0.14, 1.55, 0.14, MAT.beam)
      post.position.set(x, 0.775, z)
      g.add(shadowy(post))
    }
  }

  // the door frame: two posts and a lintel, with the opening clear
  const doorH = 2.02
  for (const z of [door[0] - 0.02, door[1] + 0.02]) {
    const post = box(0.2, doorH + 0.16, 0.12, MAT.beam)
    post.position.set(frontX - 0.04, (doorH + 0.16) / 2 + 0.04, z)
    g.add(shadowy(post))
  }
  const lintel = box(0.22, 0.16, doorW + 0.32, MAT.beam)
  lintel.position.set(frontX - 0.04, doorH + 0.14, doorZ)
  g.add(shadowy(lintel))

  // the door leaf, swung open along the front wall so the doorway is walkable
  const hinge = new THREE.Group()
  hinge.position.set(frontX - 0.12, 0.06, door[1])
  const leaf = box(0.08, doorH - 0.08, doorW - 0.14, std(doorColor, 0.88))
  leaf.position.set(0, (doorH - 0.08) / 2, -(doorW - 0.14) / 2)
  hinge.add(shadowy(leaf))
  const knob = cyl(0.05, 0.05, 0.08, MAT.kerb, 8)
  knob.rotation.z = Math.PI / 2
  knob.position.set(-0.08, 1.0, -(doorW - 0.22))
  hinge.add(shadowy(knob))
  hinge.rotation.y = 1.55
  g.add(hinge)

  // the step out in front of the door
  const step = box(0.95, 0.14, doorW + 0.5, MAT.kerb)
  step.position.set(frontX - 0.5, 0.07, doorZ)
  g.add(shadowy(step))
  const step2 = box(0.5, 0.08, doorW + 0.7, MAT.kerb)
  step2.position.set(frontX - 0.95, 0.04, doorZ)
  g.add(shadowy(step2))

  // the sign over the door, on two short bracket arms
  const board = signBoard(sign)
  board.position.set(frontX - 0.42, 2.34, doorZ)
  board.rotation.y = -Math.PI / 2
  g.add(board)
  for (const z of [doorZ - 0.6, doorZ + 0.6]) {
    const arm = box(0.46, 0.07, 0.07, MAT.beam)
    arm.position.set(frontX - 0.21, 2.6, z)
    g.add(shadowy(arm))
  }
  // a thin cross beam over the doorway holds the sign
  const beam = box(0.16, 0.14, W - 0.3, MAT.beam)
  beam.position.set(frontX - 0.04, 2.54, 0)
  g.add(shadowy(beam))
  for (const x of [0, hd - 0.09]) {
    for (const z of [-hw + 0.09, hw - 0.09]) {
      const tall = box(0.12, 2.6, 0.12, MAT.beam)
      tall.position.set(x === 0 ? frontX - 0.04 : x, 1.3, z)
      g.add(shadowy(tall))
    }
  }
  return g
}

/**
 * The plot around one building: its own ground, a flagstone path from the
 * street to the door and a lamp by the path. Door pots come once from details.
 * Local origin is the building's centre; the door is on -x.
 */
export function makePlot(o: {
  front: number
  back: number
  half: number
  pathZ: number
  stopX: number
  pathFrom?: number
  lampSide?: 1 | -1
}): THREE.Group {
  const g = new THREE.Group()
  const { front, back, half, pathZ, stopX } = o
  const lampSide = o.lampSide ?? 1
  const x0 = -front
  const x1 = back
  const len = x1 - x0
  const cx = (x0 + x1) / 2

  // the plot's own ground, a shade greener and raised a hair over the field
  const ground = box(len, 0.07, half * 2, MAT.earth)
  ground.position.set(cx, 0.02, 0)
  g.add(shadowy(ground))

  // the flagstone path from the street edge to the step
  const from = o.pathFrom ?? x0 + 0.15
  const to = stopX
  const n = Math.max(3, Math.round(Math.abs(to - from) / 0.72) + 1)
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const flag = box(0.62, 0.05, 0.52, i % 2 ? MAT.kerb : MAT.pavingDark)
    flag.position.set(from + (to - from) * t, 0.075, pathZ)
    g.add(shadowy(flag))
  }

  // a lamp post by the path
  const lx = x0 + 0.9
  const lz = pathZ + lampSide * 1.25
  const lampPost = cyl(0.06, 0.09, 2.1, MAT.beam, 8)
  lampPost.position.set(lx, 1.05, lz)
  g.add(shadowy(lampPost))
  const lampBox = box(0.24, 0.3, 0.24, MAT.lampGlass)
  lampBox.position.set(lx, 2.2, lz)
  g.add(lampBox)
  const lampCap = cyl(0.17, 0.07, 0.12, MAT.beam, 8)
  lampCap.position.set(lx, 2.42, lz)
  g.add(lampCap)

  // the door pots themselves stand once, from PROP_HOMES in details.ts, so the
  // plot does not add a second pot to the apron
  return g
}

/** A canvas he paints on, drawn flat, the same one the easel shows. */
function canvasSheet(w: number, h: number): { sheet: THREE.Mesh; setPicture: (m?: Made) => void } {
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
 * The art studio: the big front at the head of the street, with a green door,
 * two windows, a brush on its sign, and inside a tall easel with a canvas, a
 * stool and a tray of crayons.
 */
export function makeStudio(): Front {
  const W = 5.6
  const D = 4.2
  const H = 3.0
  const g = makeShell({
    W,
    D,
    H,
    doorZ: 0.6,
    doorW: 1.15,
    doorColor: C.doorTeal,
    winZ: [-1.65, 2.0],
    sign: 'brush',
  })

  // inside: a tall easel with a canvas, a stool, a tray of crayons, a shelf of pots
  const hd = D / 2
  const ex = hd - 1.25
  const legs = new THREE.Group()
  for (const z of [-0.62, 0.62]) {
    const leg = box(0.09, 2.0, 0.09, WOOD2())
    leg.position.set(ex, 1.0, z)
    leg.rotation.z = -0.08
    legs.add(shadowy(leg))
  }
  const brace = box(0.09, 0.09, 1.4, WOOD())
  brace.position.set(ex, 0.85, 0)
  legs.add(shadowy(brace))
  const backLeg = box(0.08, 1.8, 0.08, WOOD2())
  backLeg.position.set(ex + 0.35, 0.9, 0)
  backLeg.rotation.z = -0.22
  legs.add(shadowy(backLeg))
  g.add(legs)
  const { sheet, setPicture } = canvasSheet(1.55, 1.15)
  sheet.position.set(ex - 0.08, 1.68, 0)
  sheet.rotation.y = -Math.PI / 2
  sheet.rotation.x = -0.05
  g.add(shadowy(sheet))
  const shelf = box(0.3, 0.06, 1.7, WOOD())
  shelf.position.set(ex - 0.06, 1.08, 0)
  g.add(shadowy(shelf))
  // the stool stands out of the walk from the door to the easel
  const stool = cyl(0.26, 0.29, 0.5, WOOD2(), 10)
  stool.position.set(ex - 1.25, 0.25, 1.55)
  g.add(shadowy(stool))
  const tray = box(0.55, 0.07, 0.36, WOOD())
  tray.position.set(hd - 0.6, 0.82, -1.7)
  g.add(shadowy(tray))
  const trayTable = box(0.5, 0.8, 0.6, WOOD2())
  trayTable.position.set(hd - 0.6, 0.4, -1.7)
  g.add(shadowy(trayTable))
  for (let i = 0; i < 5; i++) {
    const crayon = box(0.05, 0.05, 0.2, std([0xc8553f, 0x3f6dc8, 0xd8b449, 0x5a8a3f, 0x8a5a9a][i], 0.85))
    crayon.position.set(hd - 0.85 + i * 0.11, 0.88, -1.7)
    g.add(shadowy(crayon))
  }
  // a row of jars on a wall shelf by the window
  const wallShelf = box(0.22, 0.05, 1.5, WOOD())
  wallShelf.position.set(hd - 0.2, 1.6, 1.7)
  g.add(shadowy(wallShelf))
  for (let i = 0; i < 4; i++) {
    const jar = cyl(0.07, 0.07, 0.2, std([0x9fb6bb, 0xc9a25a, 0x6f9c5f, 0xb07a6a][i], 0.7), 8)
    jar.position.set(hd - 0.2, 1.73, 1.15 + i * 0.36)
    g.add(shadowy(jar))
  }
  return { group: g, setPicture }
}

/**
 * The journaling place: the big front next to the studio, with a blue door, two
 * windows, a quill on its sign, and inside a long writing desk with paper, a
 * lamp, a pencil and a stool. The newest note he wrote shows on the paper.
 */
export function makeJournal(): Front & { setNote: (text: string) => void } {
  const W = 5.6
  const D = 4.2
  const H = 3.0
  const g = makeShell({
    W,
    D,
    H,
    doorZ: 0.6,
    doorW: 1.15,
    doorColor: C.doorBlue,
    winZ: [-1.65, 2.0],
    sign: 'quill',
  })
  const hd = D / 2

  // a long desk against the back wall, with drawers, a lamp, paper and a pencil
  const top = box(0.95, 0.08, 2.3, WOOD())
  top.position.set(hd - 0.75, 0.9, -0.2)
  g.add(shadowy(top))
  for (const z of [-1.15, 0.75]) {
    for (const x of [hd - 1.1, hd - 0.4]) {
      const leg = box(0.09, 0.88, 0.09, WOOD2())
      leg.position.set(x, 0.44, z)
      g.add(shadowy(leg))
    }
  }
  const drawers = box(0.55, 0.5, 0.6, WOOD2())
  drawers.position.set(hd - 0.75, 0.52, 1.35)
  g.add(shadowy(drawers))
  for (let i = 0; i < 2; i++) {
    const pull = box(0.05, 0.05, 0.16, MAT.kerb)
    pull.position.set(hd - 1.04, 0.66 - i * 0.24, 1.35)
    g.add(shadowy(pull))
  }
  const stool = cyl(0.26, 0.29, 0.5, WOOD2(), 10)
  stool.position.set(hd - 1.65, 0.25, -0.2)
  g.add(shadowy(stool))
  const lampBase = cyl(0.11, 0.13, 0.06, MAT.beam, 8)
  lampBase.position.set(hd - 1.0, 0.97, -1.0)
  g.add(shadowy(lampBase))
  const lampPost = box(0.05, 0.4, 0.05, MAT.beam)
  lampPost.position.set(hd - 1.0, 1.18, -1.0)
  g.add(shadowy(lampPost))
  const shade = cyl(0.2, 0.13, 0.17, MAT.beam, 8)
  shade.position.set(hd - 1.0, 1.44, -1.0)
  g.add(shadowy(shade))
  const pencil = box(0.04, 0.03, 0.4, WOOD2())
  pencil.position.set(hd - 0.9, 0.96, 0.55)
  pencil.rotation.y = 0.2
  g.add(shadowy(pencil))
  // a shelf of closed journals along the side wall
  const shelf = box(0.26, 0.06, 1.6, WOOD())
  shelf.position.set(0.6, 1.85, -W / 2 + 0.35)
  g.add(shadowy(shelf))
  for (let i = 0; i < 5; i++) {
    const book = box(0.2, 0.3, 0.08, std([0x7a4a30, 0x3f5578, 0x6f9c5f, 0x8a6a3a, 0x5a5a5a][i], 0.9))
    book.position.set(0.6, 2.03, -W / 2 + 0.35 - 0.64 + i * 0.13)
    g.add(shadowy(book))
  }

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
    new THREE.PlaneGeometry(0.8, 0.58),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
  )
  paper.position.set(hd - 0.72, 1.02, -0.2)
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
  for (const z of [-0.82, 0.82]) {
    const leg = box(0.56, 0.46, 0.1, WOOD2())
    leg.position.set(0, 0.25, z)
    g.add(shadowy(leg))
    const post = box(0.09, 0.56, 0.1, WOOD2())
    post.position.set(0.22, 0.7, z)
    g.add(shadowy(post))
  }
  const seat = box(0.62, 0.1, 1.94, WOOD())
  seat.position.set(0, 0.49, 0)
  g.add(shadowy(seat))
  const back = box(0.09, 0.3, 1.94, WOOD())
  back.position.set(0.25, 0.78, 0)
  back.rotation.z = 0.12
  g.add(shadowy(back))
  const rail = box(0.07, 0.07, 1.8, WOOD2())
  rail.position.set(0.07, 0.32, 0)
  g.add(shadowy(rail))
  return { group: g }
}

/**
 * The internet cafe: the last front along the street, with a plum door, a
 * screen on its sign, and inside a computer desk, a monitor, a keyboard, a
 * tower and a chair. He sits at the computer to look one thing up. No words
 * are painted on anything.
 */
export function makeNetCafe(): Front {
  const W = 5.6
  const D = 4.2
  const H = 3.0
  const g = makeShell({
    W,
    D,
    H,
    doorZ: 0.6,
    doorW: 1.15,
    doorColor: C.doorPlum,
    winZ: [-1.65, 2.0],
    sign: 'screen',
  })
  const hd = D / 2

  // the computer desk against the back wall
  const top = box(0.95, 0.08, 2.1, WOOD())
  top.position.set(hd - 0.75, 0.9, 0)
  g.add(shadowy(top))
  for (const z of [-0.95, 0.95]) {
    for (const x of [hd - 1.1, hd - 0.4]) {
      const leg = box(0.09, 0.88, 0.09, WOOD2())
      leg.position.set(x, 0.44, z)
      g.add(shadowy(leg))
    }
  }
  // the monitor, with a soft glowing screen facing into the room
  const bezel = box(0.12, 0.64, 1.08, MAT.beam)
  bezel.position.set(hd - 0.98, 1.32, 0)
  g.add(shadowy(bezel))
  const glow = new THREE.MeshStandardMaterial({
    color: 0xbfe6ff,
    emissive: 0x4f9fcf,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  })
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.52), glow)
  screen.position.set(hd - 1.045, 1.32, 0)
  screen.rotation.y = -Math.PI / 2
  g.add(screen)
  const neck = box(0.12, 0.18, 0.16, MAT.beam)
  neck.position.set(hd - 0.98, 1.0, 0)
  g.add(shadowy(neck))
  const foot = box(0.34, 0.04, 0.42, MAT.beam)
  foot.position.set(hd - 0.98, 0.96, 0)
  g.add(shadowy(foot))
  // the keyboard and the mouse on the desk
  const keyboard = box(0.32, 0.045, 0.86, MAT.kerb)
  keyboard.position.set(hd - 1.12, 0.965, 0)
  g.add(shadowy(keyboard))
  for (let i = 0; i < 4; i++) {
    const keyRow = box(0.02, 0.02, 0.72, MAT.beam)
    keyRow.position.set(hd - 1.13, 0.995, 0)
    keyRow.position.z = -0.27 + i * 0.18
    g.add(shadowy(keyRow))
  }
  const mouse = box(0.14, 0.04, 0.1, MAT.kerb)
  mouse.position.set(hd - 1.14, 0.965, 0.62)
  g.add(shadowy(mouse))
  // the tower under the desk
  const tower = box(0.48, 0.86, 0.36, MAT.wallDark)
  tower.position.set(hd - 0.55, 0.51, -1.18)
  g.add(shadowy(tower))
  const towerSlot = box(0.02, 0.08, 0.2, MAT.kerb)
  towerSlot.position.set(hd - 0.8, 0.78, -1.18)
  g.add(shadowy(towerSlot))
  // the chair he sits on, facing the desk
  const seat = box(0.5, 0.09, 0.5, WOOD2())
  seat.position.set(hd - 1.65, 0.39, 0)
  g.add(shadowy(seat))
  const backRest = box(0.09, 0.6, 0.5, WOOD2())
  backRest.position.set(hd - 1.9, 0.72, 0)
  g.add(shadowy(backRest))
  for (const x of [hd - 1.86, hd - 1.44]) {
    for (const z of [-0.19, 0.19]) {
      const leg = box(0.07, 0.38, 0.07, WOOD2())
      leg.position.set(x, 0.19, z)
      g.add(shadowy(leg))
    }
  }
  return { group: g }
}

/**
 * Checks 215-224: the picture he paints has to read on a real canvas.
 *
 * Each check renders the actual crayon dabs to pixels at phone width (390)
 * and looks for the drawn form of the thing: a trunk under a crown, a roof
 * over a wall with a door in it, water with reeds at one edge, a bird and the
 * animals with a body, a head and legs. No check compares against a stored
 * golden image; it looks for the structure it expects.
 */

import { join } from 'node:path'
import { blank, check, root } from './testkit'
import { compose, horizonOf, IMAGINED_LOOKS, lookForSubject, nextOrder, SUBJECT_KEYS } from '../shared/subjects'
import type { Composition, Drawing } from '../shared/types'
import { PAL_RGB, rasterize, nearestColour } from '../shared/raster'
import { readingOf } from '../shared/reads'
import { honestNote } from './mind/art'
import { perform } from './mind/act'
import { judgePrompt } from './mind/judge-prompt'
import { defaultSoul } from '../shared/soul'
import type { Made } from '../shared/zoo'

const W = 390
const H = 292

type Pixel = { x: number; y: number; r: number; g: number; b: number }
type Mask = {
  n: number
  x0: number
  y0: number
  x1: number
  y1: number
  w: number
  h: number
  rows: number[]
  pixels: Pixel[]
}

const onlySubject = (d: Drawing): Drawing => {
  const shapes = d.hero ? d.shapes.slice(d.hero.from, d.hero.to + 1) : d.shapes
  return { ...d, shapes, hero: { from: 0, to: Math.max(-1, shapes.length - 1) }, sign: false }
}

const maskOf = (
  drawing: Drawing,
  pred: (r: number, g: number, b: number) => boolean,
  subjectOnly = true,
): Mask => {
  const r = rasterize(subjectOnly ? onlySubject(drawing) : drawing, W, H)
  const pixels: Pixel[] = []
  const rows = new Array<number>(H).fill(0)
  let x0 = W
  let y0 = H
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * r.w + x) * 4
      const rr = r.data[i]
      const gg = r.data[i + 1]
      const bb = r.data[i + 2]
      if (!pred(rr, gg, bb)) continue
      pixels.push({ x, y, r: rr, g: gg, b: bb })
      rows[y] += 1
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
  }
  if (!pixels.length) return { n: 0, x0: 0, y0: 0, x1: 0, y1: 0, w: 0, h: 0, rows, pixels }
  return { n: pixels.length, x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, rows, pixels }
}

// Colour families of the crayon box after wax and paper have mixed a little.
const green = (r: number, g: number, b: number): boolean => g > r + 8 && g > b + 12
const wood = (r: number, g: number, b: number): boolean => r > g + 15 && g > b + 8 && r < 205 && r > 90
const orange = (r: number, g: number, b: number): boolean => r > g + 25 && g > b + 20 && r >= 180
const cloth = (r: number, g: number, b: number): boolean =>
  r > 145 && r < 242 && r - g > 85 && g - b < 80
const sea = (r: number, g: number, b: number): boolean => b > r + 20 && b > g + 4 && g > r + 15 && r < 160
const dark = (r: number, g: number, b: number): boolean => r < 105 && g < 100 && b < 95

const drawingAt = (subject: string, count: number): Drawing =>
  // geometry checks look at the picture without the title strip under it
  ({ ...compose(subject, `${subject} ${count}`, { hour: 12, day: 4, count }), sign: false })

/** Where a point of the 0..1 drawing lands on the 390-wide rendered canvas. */
const planPoint = (x: number, y: number): { x: number; y: number } => {
  const scale = Math.max(W / 900, H / 700)
  return {
    x: Math.round(x * 900 * scale + (W - 900 * scale) / 2),
    y: Math.round(y * 700 * scale + (H - 700 * scale) / 2),
  }
}

const counts = [3, 7, 11]

export function run(): void {
  /* 215 - the subject keeps its parts in their own palette colours */
  check(215, 'subject parts keep separate palette colours, never one flat tint', () => {
    for (const look of [...SUBJECT_KEYS, ...IMAGINED_LOOKS]) {
      for (const count of counts) {
        const d = drawingAt(look, count)
        const comp = d.composition as Composition
        if (comp.colors.length !== 3 || new Set(comp.colors).size !== 3)
          return `${look}: the three composition colours are not three different colours`
        const main = comp.colors[2]
        const hero = onlySubject(d).shapes
        const colours = new Set(hero.map((s) => s.color))
        if (!hero.some((s) => s.color === main)) return `${look}: nothing is drawn in the main colour ${main}`
        // a sun is a disc and its rays, a cloud is white puffs: one colour is the whole of them
        if (look !== 'sun' && look !== 'cloud' && colours.size < 2)
          return `${look}: every part of the subject is one colour (${main})`
        for (const bg of [comp.colors[0], comp.colors[1]]) {
          if (colours.has(bg)) return `${look}: the background colour ${bg} is also used on the subject`
        }
      }
    }
    return null
  })

  /* 216 - a tree is a trunk under a crown in the real rendered canvas */
  check(216, 'a tree paints as a brown trunk under a green crown at 390 wide', () => {
    for (const count of counts) {
      const d = drawingAt('tree', count)
      const crown = maskOf(d, green)
      const trunk = maskOf(d, wood)
      if (crown.n < 8000) return `tree ${count}: only ${crown.n} green crown pixels on the rendered canvas`
      if (crown.w < 150 || crown.h < 80) return `tree ${count}: the crown is only ${crown.w}x${crown.h} px`
      const lower = trunk.pixels.filter((p) => p.y > H * 0.55)
      if (lower.length < 1500) return `tree ${count}: only ${lower.length} brown trunk pixels below the crown`
      const tx0 = Math.min(...lower.map((p) => p.x))
      const tx1 = Math.max(...lower.map((p) => p.x))
      const ty0 = Math.min(...lower.map((p) => p.y))
      const ty1 = Math.max(...lower.map((p) => p.y))
      const tw = tx1 - tx0
      const th = ty1 - ty0
      if (th < 60) return `tree ${count}: the trunk is only ${th} px tall`
      if (tw > 90) return `tree ${count}: the trunk is ${tw} px wide, a blob not a trunk`
      if (ty1 < H * 0.85) return `tree ${count}: the trunk stops short of the ground (${ty1}px)`
      if (crown.x1 - crown.x0 < tw * 2) return `tree ${count}: the crown is not wider than the trunk`
      const cx = (tx0 + tx1) / 2
      if (!(crown.x0 < cx - 40 && crown.x1 > cx + 40)) return `tree ${count}: the crown does not spread on both sides of the trunk`
      if (!(crown.y0 < ty0 && crown.y1 > ty0 && crown.y1 < ty1 + 80))
        return `tree ${count}: the crown is not sitting above and around the top of the trunk`
    }
    return null
  })

  /* 217 - a house is a roof over a wall with a door in it */
  check(217, 'a house paints as a roof over a wall with a dark door at 390 wide', () => {
    for (const count of counts) {
      const d = drawingAt('house', count)
      const r = rasterize(onlySubject(d), W, H)
      // the wall: the widest band of warm wall colour
      const wall = maskOf(d, cloth)
      const maxRow = Math.max(...wall.rows)
      if (maxRow < 140) return `house ${count}: the wall has no solid rows (widest ${maxRow}px)`
      const wallRows = wall.rows.map((n, y) => (n > maxRow * 0.45 ? y : -1)).filter((y) => y >= 0)
      const wallTop = wallRows[0]
      const wallBottom = wallRows[wallRows.length - 1]
      if (!Number.isFinite(wallTop) || wallBottom - wallTop < 50)
        return `house ${count}: the wall rows are only ${wallBottom - wallTop + 1} px tall`
      // the roof: warm wood above the wall, wider at its foot than at its peak
      const roof = maskOf(d, wood)
      const above = roof.pixels.filter((p) => p.y < wallTop + 2)
      if (above.length < 3000) return `house ${count}: only ${above.length} roof pixels above the wall`
      const roofTop = Math.min(...above.map((p) => p.y))
      const roofW = Math.max(...above.map((p) => p.x)) - Math.min(...above.map((p) => p.x))
      if (roofW < 170) return `house ${count}: the roof is only ${roofW} px wide`
      const spanAt = (row: number): number => {
        let lo = W
        let hi = -1
        for (let x = 0; x < W; x++) {
          const i = (row * r.w + x) * 4
          if (wood(r.data[i], r.data[i + 1], r.data[i + 2])) {
            lo = Math.min(lo, x)
            hi = Math.max(hi, x)
          }
        }
        return hi >= lo ? hi - lo : 0
      }
      const highSpan = spanAt(roofTop + Math.round((wallTop - roofTop) * 0.22))
      const lowSpan = spanAt(wallTop - Math.round((wallTop - roofTop) * 0.12))
      if (!(lowSpan > highSpan * 1.3))
        return `house ${count}: the roof is not a triangle (top ${highSpan}px, foot ${lowSpan}px)`
      // the door: a tall dense dark block inside the wall band
      let darkInWall = 0
      let doorTop = H
      let doorBottom = -1
      const colRun: number[] = new Array<number>(W).fill(0)
      for (let y = wallTop; y <= wallBottom; y++) {
        for (let x = 0; x < W; x++) {
          const i = (y * r.w + x) * 4
          if (!dark(r.data[i], r.data[i + 1], r.data[i + 2])) continue
          darkInWall += 1
          colRun[x] += 1
          doorTop = Math.min(doorTop, y)
          doorBottom = Math.max(doorBottom, y)
        }
      }
      let longest = 0
      let run = 0
      for (const n of colRun) {
        if (n >= 14) run += 1
        else run = 0
        longest = Math.max(longest, run)
      }
      if (darkInWall < 1200) return `house ${count}: only ${darkInWall} dark door pixels in the wall`
      if (longest < 32) return `house ${count}: no tall dark door block in the wall (widest ${longest}px)`
      if (doorBottom - doorTop < 40) return `house ${count}: the door is only ${doorBottom - doorTop} px tall`
      // and the window is a bright patch in the wall
      const win = maskOf(d, orange).pixels.filter((p) => p.y > wallTop && p.y < wallBottom)
      if (win.length < 300) return `house ${count}: only ${win.length} bright window pixels in the wall`
    }
    return null
  })

  /* 218 - a pond is a low blue water shape with green reeds at one edge */
  check(218, 'a pond paints as blue water low with green reeds at one edge at 390 wide', () => {
    for (const count of counts) {
      const d = drawingAt('pond', count)
      const water = maskOf(d, sea)
      if (water.n < 4000) return `pond ${count}: only ${water.n} water pixels on the canvas`
      if (water.w < 180 || water.h < 40) return `pond ${count}: the water is only ${water.w}x${water.h} px`
      if (water.y0 < H * 0.55) return `pond ${count}: the water starts too high on the canvas (${water.y0}px)`
      if (water.y1 < H * 0.85) return `pond ${count}: the water does not sit near the bottom (${water.y1}px)`
      if (water.w < water.h * 1.8) return `pond ${count}: the water is ${water.w}x${water.h} px, not a wide low pond`
      const greenAll = maskOf(d, green)
      const above = greenAll.pixels.filter((p) => p.y < water.y0)
      if (above.length < 400) return `pond ${count}: only ${above.length} reed pixels rise above the water`
      const aboveY0 = Math.min(...above.map((p) => p.y))
      if (water.y0 - aboveY0 < 25) return `pond ${count}: the reeds only rise ${water.y0 - aboveY0} px above the water`
      const mid = (water.x0 + water.x1) / 2
      const left = above.filter((p) => p.x < mid).length
      const right = above.length - left
      if (Math.max(left, right) / above.length < 0.8)
        return `pond ${count}: the reeds are scattered across the water, not at one edge`
      const reedW = Math.max(...above.map((p) => p.x)) - Math.min(...above.map((p) => p.x))
      if (reedW > water.w * 0.55) return `pond ${count}: the reeds spread ${reedW} px, not one clump at an edge`
    }
    return null
  })

  /* 219 - a bird is a body silhouette with a head, beak and legs on the ground */
  check(219, 'a bird paints as a round body, head, beak and legs at 390 wide', () => {
    for (const count of counts) {
      const d = drawingAt('bird', count)
      const body = maskOf(d, orange)
      if (body.n < 5000) return `bird ${count}: only ${body.n} orange body pixels`
      if (body.w < 180 || body.h < 80) return `bird ${count}: the body silhouette is only ${body.w}x${body.h} px`
      if (body.y1 < H * 0.78) return `bird ${count}: the body does not stand on the ground (${body.y1}px)`
      const top = body.pixels.filter((p) => p.y < body.y0 + body.h * 0.45).length
      const bottom = body.pixels.filter((p) => p.y > body.y0 + body.h * 0.55).length
      if (top < 1500) return `bird ${count}: no head shape above the body (${top}px)`
      if (bottom < 2500) return `bird ${count}: no round body below the head (${bottom}px)`
      // the beak sticks out in front of the head, in wood colour
      const beak = maskOf(d, wood).pixels.filter((p) => p.y < body.y0 + body.h * 0.5)
      if (beak.length < 300) return `bird ${count}: only ${beak.length} beak pixels at the head`
      const beakX = beak.reduce((n, p) => n + p.x, 0) / beak.length
      if (beakX < body.x0 + body.w * 0.65) return `bird ${count}: the beak does not stick out from the head`
      // two dark legs under the body
      const legs = maskOf(d, dark).pixels.filter((p) => p.y > body.y1 - 18 && p.x >= body.x0 && p.x <= body.x1)
      if (legs.length < 300) return `bird ${count}: only ${legs.length} dark leg pixels under the body`
      const spread = Math.max(...legs.map((p) => p.x)) - Math.min(...legs.map((p) => p.x))
      if (spread < 50) return `bird ${count}: the legs are one mark, not two legs (spread ${spread}px)`
    }
    return null
  })

  /* 220 - dog, cat, duck and rabbit all paint an animal silhouette */
  check(220, 'dog, cat, duck and rabbit paint an animal body, head and legs at 390 wide', () => {
    for (const subject of ['dog', 'cat', 'duck', 'rabbit'] as const) {
      for (const count of counts) {
        const d = drawingAt(subject, count)
        const main = maskOf(d, subject === 'cat' ? wood : cloth)
        if (main.n < 5000) return `${subject} ${count}: only ${main.n} body pixels in the animal's colour`
        if (main.w < 180 || main.h < 85)
          return `${subject} ${count}: the animal silhouette is only ${main.w}x${main.h} px`
        if (main.y1 < 255) return `${subject} ${count}: the animal stops short of the ground (${main.y1}px)`
        const maxRow = Math.max(...main.rows)
        if (maxRow < 120) return `${subject} ${count}: no solid body row (widest ${maxRow}px)`
        const top = main.rows.slice(main.y0, main.y0 + Math.round(main.h * 0.35)).reduce((a, b) => a + b, 0)
        const mid = main.rows
          .slice(main.y0 + Math.round(main.h * 0.35), main.y0 + Math.round(main.h * 0.7))
          .reduce((a, b) => a + b, 0)
        const bottom = main.rows.slice(main.y0 + Math.round(main.h * 0.7), main.y1 + 1).reduce((a, b) => a + b, 0)
        if (top < 1000) return `${subject} ${count}: no head at the top of the animal (${top}px)`
        if (mid < 2500) return `${subject} ${count}: no solid body in the middle (${mid}px)`
        if (bottom < 1000) return `${subject} ${count}: no legs or lower body at the bottom (${bottom}px)`
        if (!(mid > top * 1.1 && mid > bottom * 1.05))
          return `${subject} ${count}: the shape is not head over a fuller body over legs (top ${top}, middle ${mid}, bottom ${bottom})`
      }
    }
    return null
  })

  /* 221 - every picture has a real horizon and a visible sun in the canvas */
  check(221, 'every core picture paints a real horizon and a visible sun at 390 wide', () => {
    const lightAt: Record<Composition['light'], [number, number]> = {
      'top-left': [0.17, 0.26],
      'top-right': [0.83, 0.24],
      'bottom-left': [0.13, 0.78],
      'bottom-right': [0.87, 0.8],
      high: [0.63, 0.1],
      low: [0.36, 0.88],
    }
    for (const subject of ['tree', 'house', 'pond', 'bird', 'dog', 'rain', 'ladder', 'pot', 'flower']) {
      for (const count of counts) {
        const d = drawingAt(subject, count)
        const r = rasterize(d, W, H)
        const comp = d.composition as Composition
        const [skyC, groundC] = comp.colors
        let topSky = 0
        let topAll = 0
        for (let y = 0; y < Math.round(H * 0.22); y++) {
          for (let x = 0; x < W; x++) {
            const i = (y * r.w + x) * 4
            topAll += 1
            if (nearestColour(r.data[i], r.data[i + 1], r.data[i + 2]) === skyC) topSky += 1
          }
        }
        let bottomGround = 0
        let bottomAll = 0
        for (let y = Math.round(H * 0.78); y < H; y++) {
          for (let x = 0; x < W; x++) {
            const i = (y * r.w + x) * 4
            bottomAll += 1
            if (nearestColour(r.data[i], r.data[i + 1], r.data[i + 2]) === groundC) bottomGround += 1
          }
        }
        if (topSky / topAll < 0.04)
          return `${subject} ${count}: the sky colour ${skyC} is missing from the top of the canvas`
        if (bottomGround / bottomAll < 0.004)
          return `${subject} ${count}: the ground colour ${groundC} is missing from the bottom of the canvas`
        // the horizon line runs across the canvas at the horizon height
        const hy = Math.round(horizonOf(comp.horizon) * 700 * (W / 900) + (H - 700 * (W / 900)) / 2)
        let horizonDark = 0
        for (let y = Math.max(0, hy - 3); y <= Math.min(H - 1, hy + 3); y++) {
          for (let x = 0; x < W; x++) {
            const i = (y * r.w + x) * 4
            if (r.data[i] < 150 && r.data[i + 1] < 140 && r.data[i + 2] < 130) horizonDark += 1
          }
        }
        if (horizonDark < 250)
          return `${subject} ${count}: no horizon line across the canvas near row ${hy} (${horizonDark} dark px)`
        // the sun is a visible warm disc at the corner the composition names
        const [lx, ly] = lightAt[comp.light]
        const sun = planPoint(lx, ly * horizonOf(comp.horizon))
        let glow = 0
        for (let y = Math.max(0, sun.y - 28); y <= Math.min(H - 1, sun.y + 28); y++) {
          for (let x = Math.max(0, sun.x - 28); x <= Math.min(W - 1, sun.x + 28); x++) {
            const i = (y * r.w + x) * 4
            const dd = Math.hypot(
              r.data[i] - PAL_RGB.glow[0],
              r.data[i + 1] - PAL_RGB.glow[1],
              r.data[i + 2] - PAL_RGB.glow[2],
            )
            if (dd < 60) glow += 1
          }
        }
        if (glow < 250) return `${subject} ${count}: no warm sun disc where the light sits (${glow} px)`
      }
    }
    return null
  })

  /* 222 - no black shadow puddle swallows the foot of the subject */
  check(222, 'no black shadow blob lies under the tree on the rendered canvas', () => {
    for (const count of counts) {
      const d = drawingAt('tree', count)
      const below = maskOf(d, dark).pixels.filter((p) => p.y > H * 0.75)
      if (below.length > 900) return `tree ${count}: ${below.length} dark pixels under the tree, a shadow blob`
      if (!below.length) return `tree ${count}: no dark trunk outline at the foot of the tree`
      const spread = Math.max(...below.map((p) => p.x)) - Math.min(...below.map((p) => p.x))
      if (spread > 120) return `tree ${count}: dark pixels spread ${spread} px across the ground, like an old shadow`
    }
    return null
  })

  /* 223 - the judge never calls a picture good when it does not read */
  check(223, 'a picture that does not read is never called good by the judge', () => {
    const wrong = ['A stranger cannot tell what it is; it does not read.']
    const no = honestNote(
      { reads: 'no', works: 'The picture looks good.', weak: 'It looks good to me.', wrong, next: 'Keep it the same.', verdict: 'good', feeling: 'happy' },
      'a purple wobble',
    )
    if (!no) return 'a full answer with reads no gave no note'
    if (no.reads !== 'no') return `the note changed reads no to ${no.reads}`
    if (no.verdict === 'good') return 'a picture that does not read was still called good'
    if (/looks good/i.test(no.works)) return `the note still claims the picture looks good: ${no.works}`
    const partly = honestNote(
      { reads: 'partly', works: 'Some wax is on the paper.', weak: 'The head is missing.', wrong: ['No head.'], next: 'Draw a head above the body.', verdict: 'good', feeling: 'unsure' },
      'dog',
    )
    if (!partly || partly.verdict === 'good') return 'a picture that only partly reads was called good'
    const contradiction = honestNote(
      { reads: 'yes', works: 'The dog looks good.', weak: 'It does not read as a dog at all.', wrong, next: 'Draw a body with four legs.', verdict: 'good', feeling: 'unsure' },
      'dog',
    )
    if (!contradiction || contradiction.reads !== 'no' || contradiction.verdict === 'good')
      return 'a weak line that says it does not read did not override the good verdict'
    const yes = honestNote(
      { reads: 'yes', works: 'The round body sits low.', weak: 'One leg is short.', wrong: ['One leg is short.'], next: 'Make the legs even.', verdict: 'good', feeling: 'glad' },
      'dog',
    )
    if (!yes || yes.reads !== 'yes' || yes.verdict !== 'good') return 'a picture that really reads and works was not allowed to be good'
    if (!Array.isArray(yes.fixes) || yes.fixes.length !== 1) return 'the judge fix list was not kept'
    return null
  })

  /* 224 - an unpainted named thing is drawn as well as the code can, and called simple */
  check(224, 'a thing the crayon has no special shape for is painted simple and he says so', () => {
    if (lookForSubject('a purple wobble') !== 'generic') return 'a purple wobble did not fall to the simple generic shape'
    const s = blank()
    s.place = 'studio'
    s.hour = 12
    const r = perform({
      state: s,
      soul: defaultSoul(),
      action: 'paint',
      params: { subject: 'a purple wobble' },
      now: new Date('2026-12-16T12:00:00.000Z'),
      madeDir: join(root, 'made'),
      secs: 40,
    })
    if (!r.success) return `painting the named thing failed: ${r.message}`
    if (!/simple/i.test(r.message)) return `the paint message does not say plainly it came out simple: ${r.message}`
    const made = ((s as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
    const one = made[made.length - 1]
    if (!one?.drawing) return 'the simple painting has no drawing'
    if (one.source?.look !== 'generic') return `the painting record says look ${one.source?.look}`
    const cols = new Set(onlySubject(one.drawing).shapes.map((x) => x.color))
    if (cols.size < 3) return `the simple figure is only ${cols.size} colours, not a head, body and legs`
    const soul = defaultSoul()
    const prompt = judgePrompt(soul, {
      goal: 'paint what I named',
      acts: [],
      madeKind: 'painting',
      madeTitle: one.title ?? 'a purple wobble',
      subject: 'a purple wobble (from his own shelf, imagined)',
      art: {
        works: 'A round body and a head are on the paper.',
        weak: 'It is only a simple figure; it does not look like a purple wobble.',
        next: 'Say it came out simple and keep the figure small and clear.',
        verdict: 'mixed',
        feeling: 'unsure',
        subject: 'a purple wobble',
        reads: 'partly',
        fixes: ['It is only a simple figure.'],
      },
      artError: null,
      simple: true,
      hour: 12,
      felt: {},
    })
    if (!prompt.user.includes('came out simple')) return 'his judge was not told the thing came out simple'
    if (!prompt.user.includes('reads') && !prompt.user.includes('read')) return 'his judge was not told whether it reads'
    if (!/never call it good/i.test(prompt.user)) return 'his judge was not told not to call a weak picture good'
    return null
  })

  /* 225 - the cloud look keeps its clouds in the sky above the horizon */
  check(225, 'the cloud look paints its clouds high in the sky above the horizon', () => {
    for (const count of counts) {
      for (const look of ['cloud', 'the clouds'] as const) {
        const d = compose(
          look,
          `${look} ${count}`,
          { hour: 12, day: 4, count },
          undefined,
          null,
          { look: 'cloud' },
        )
        const r = rasterize(d, W, H)
        const horizon01 = horizonOf((d.composition as Composition).horizon)
        const hy = planPoint(0.5, horizon01).y
        // the cloud puffs themselves must sit wholly above the horizon
        const puffs = onlySubject(d).shapes.filter((s) => s.color === 'paper')
        if (puffs.length < 3) return `${look} ${count}: only ${puffs.length} paper cloud shapes`
        for (const s of puffs) {
          if (s.k !== 'circ') return `${look} ${count}: a cloud part is ${s.k}, not a round puff`
          if (s.y + s.h / 2 > horizon01 - 0.02) return `${look} ${count}: a cloud puff reaches below the horizon`
        }
        let above = 0
        let x0 = W
        let x1 = -1
        let y0 = H
        let y1 = -1
        for (let y = 0; y <= hy - 2; y++) {
          for (let x = 0; x < W; x++) {
            const i = (y * r.w + x) * 4
            if (nearestColour(r.data[i], r.data[i + 1], r.data[i + 2]) !== 'paper') continue
            above += 1
            x0 = Math.min(x0, x)
            x1 = Math.max(x1, x)
            y0 = Math.min(y0, y)
            y1 = Math.max(y1, y)
          }
        }
        if (above < 1200) return `${look} ${count}: only ${above} white cloud pixels in the sky`
        if (x1 - x0 < 110 || y1 - y0 < 36) return `${look} ${count}: the cloud is only ${x1 - x0}x${y1 - y0} px`
      }
    }
    // an old note that only mentions three colours in passing must not flatten the next picture
    const skyNote = {
      weak: 'It does not look like a sky with a moon; it reads as ground and floating shapes.',
      next: 'Paint one wide band across the bottom in three flat colours with gaps and no outlines before adding anything else.',
      fixes: ['The top band is not laid low edge-to-edge as the first wide shape.'],
    }
    const order = nextOrder(skyNote)
    if (order?.rule === 'three colours') return 'an old three-colour note still flattens the next picture'
    return null
  })

  /* 226 - his own yard subjects map to the thing they name, not a generic figure */
  check(226, 'his real yard words paint their real thing: reeds are a pond, jetty is a bridge, garden is seed in soil', () => {
    const want: [string, string][] = [
      ['the new reeds', 'pond'],
      ['the water', 'sea'],
      ['the small jetty', 'bridge'],
      ['the garden bed', 'seed'],
      ['the seed pot', 'pot'],
      ['the big tree', 'tree'],
      ['the house', 'house'],
    ]
    for (const [subject, look] of want) {
      const got = lookForSubject(subject)
      if (got !== look) return `"${subject}" picks the ${got} shape, not ${look}`
    }
    const d = compose('the new reeds', 'the new reeds', { hour: 12, day: 4, count: 7 })
    const water = maskOf(d, sea)
    const greenAbove = maskOf(d, green).pixels.filter((p) => p.y < water.y0)
    if (water.n < 4000) return `reeds: only ${water.n} water pixels on the rendered canvas`
    if (greenAbove.length < 400) return `reeds: only ${greenAbove.length} green reed pixels above the water`
    return null
  })

  /* 227 - night pictures have a dark sky and a pale moon, day pictures a blue sky and warm sun */
  check(227, 'a night picture paints a dark sky and a pale moon, a day picture a blue sky and warm sun', () => {
    const lightAt: Record<Composition['light'], [number, number]> = {
      'top-left': [0.17, 0.26],
      'top-right': [0.83, 0.24],
      'bottom-left': [0.13, 0.78],
      'bottom-right': [0.87, 0.8],
      high: [0.63, 0.1],
      low: [0.36, 0.88],
    }
    const lumOf = (r: ReturnType<typeof rasterize>): number => {
      let sum = 0
      let n = 0
      for (let y = 0; y < Math.round(H * 0.22); y++) {
        for (let x = 0; x < W; x++) {
          const i = (y * r.w + x) * 4
          sum += 0.299 * r.data[i] + 0.587 * r.data[i + 1] + 0.114 * r.data[i + 2]
          n += 1
        }
      }
      return sum / n
    }
    for (const count of counts) {
      const night = { ...compose('tree', 'the tree', { hour: 23, day: 4, count }), sign: false }
      const day = { ...compose('tree', 'the tree', { hour: 12, day: 4, count }), sign: false }
      const nc = night.composition as Composition
      const dc = day.composition as Composition
      if (nc.colors[0] !== 'iron') return `night tree ${count}: sky colour is ${nc.colors[0]}, not dark iron`
      if (dc.colors[0] === 'iron') return `day tree ${count}: the day sky is dark iron`
      const nr = rasterize(night, W, H)
      const dr = rasterize(day, W, H)
      const nl = lumOf(nr)
      const dl = lumOf(dr)
      if (!(nl < dl - 8)) return `night tree ${count}: the night sky is not darker than the day sky (${Math.round(nl)} vs ${Math.round(dl)})`
      const [lx, ly] = lightAt[nc.light]
      const sun = planPoint(lx, ly * horizonOf(nc.horizon))
      const around = (r: ReturnType<typeof rasterize>, want: string): number => {
        let n = 0
        for (let y = Math.max(0, sun.y - 28); y <= Math.min(H - 1, sun.y + 28); y++) {
          for (let x = Math.max(0, sun.x - 28); x <= Math.min(W - 1, sun.x + 28); x++) {
            const i = (y * r.w + x) * 4
            if (nearestColour(r.data[i], r.data[i + 1], r.data[i + 2]) === want) n += 1
          }
        }
        return n
      }
      const moon = around(nr, 'paper')
      const glow = around(nr, 'glow')
      const dayGlow = around(dr, 'glow')
      if (moon < 900) return `night tree ${count}: only ${moon} pale moon pixels where the light sits`
      if (glow > 100) return `night tree ${count}: ${glow} warm orange sun pixels at night, not a pale moon`
      if (dayGlow < 250) return `day tree ${count}: only ${dayGlow} warm sun pixels where the light sits`
    }
    return null
  })

  /* 228 - his stone look is one rounded boulder, not a tall post or a row of ovals */
  check(228, 'a stone paints as one rounded boulder, not a tall post or a row of ovals', () => {
    for (const count of counts) {
      const d = compose('stone', 'stone', { hour: 12, day: 4, count })
      const hero = onlySubject(d).shapes
      if (hero.some((s) => s.k === 'rect' && s.h > s.w)) return `stone ${count}: a tall rectangle stands in the stone pile`
      const rocks = hero.filter((s) => s.k === 'circ')
      if (rocks.length !== 1) return `stone ${count}: ${rocks.length} circles, not one boulder`
      if (!hero.some((s) => s.k === 'line')) return `stone ${count}: the boulder has no crack line`
      const r = rasterize(onlySubject(d), W, H)
      let n = 0
      let x0 = W
      let y0 = H
      let x1 = -1
      let y1 = -1
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = (y * r.w + x) * 4
          const c = nearestColour(r.data[i], r.data[i + 1], r.data[i + 2])
          if (c !== 'wall' && c !== 'cloth') continue
          n += 1
          x0 = Math.min(x0, x)
          x1 = Math.max(x1, x)
          y0 = Math.min(y0, y)
          y1 = Math.max(y1, y)
        }
      }
      if (n < 4000) return `stone ${count}: only ${n} rock pixels on the canvas`
      if (!((x1 - x0) > (y1 - y0) * 1.2)) return `stone ${count}: the boulder is ${x1 - x0}x${y1 - y0} px, not a rounded boulder shape`
    }
    return null
  })

  /* 229 - a seed is drawn buried in dark wet soil, with nothing up yet */
  check(229, 'a seed is drawn buried in dark wet soil, with nothing up yet', () => {
    for (const count of counts) {
      const d = compose('a seed', 'a seed', { hour: 12, day: 4, count })
      const hero = onlySubject(d).shapes
      if (hero.some((s) => s.color === 'plant')) return `seed ${count}: a green stem or leaf is up above the soil`
      const soil = maskOf(d, (r, g, b) => nearestColour(r, g, b) === 'wood')
      if (soil.n < 3500) return `seed ${count}: only ${soil.n} soil pixels on the canvas`
      const pale = maskOf(d, (r, g, b) => nearestColour(r, g, b) === 'cloth')
      // the buried seed is the pale oval inside the soil band, below the soil top
      const seed = pale.pixels.filter((p) => p.y >= soil.y0 + 10)
      if (seed.length < 1200) return `seed ${count}: only ${seed.length} seed pixels inside the soil band`
      const sy0 = Math.min(...seed.map((p) => p.y))
      const sx0 = Math.min(...seed.map((p) => p.x))
      const sx1 = Math.max(...seed.map((p) => p.x))
      const sy1 = Math.max(...seed.map((p) => p.y))
      if (sy0 < soil.y0 + 8) return `seed ${count}: the seed sits at the top of the soil band, not buried in it`
      if (!((sx1 - sx0) > (sy1 - sy0) * 1.05)) return `seed ${count}: the buried seed is ${sx1 - sx0}x${sy1 - sy0} px, not a rounded seed shape`
      const drops = maskOf(d, (r, g, b) => nearestColour(r, g, b) === 'sea')
      if (drops.n < 150) return `seed ${count}: only ${drops.n} wet-water pixels on the canvas`
      if (drops.y1 > soil.y0 + 4) return `seed ${count}: the water is below the top of the soil, not falling on it`
    }
    return null
  })

  /* 235 - the fire pit reads as a ringed fire, not as tents */
  check(235, 'the fire pit paints as a ringed fire with crossed logs, not tall tent triangles', () => {
    if (lookForSubject('the fire pit') !== 'fire') return `the fire pit picks ${lookForSubject('the fire pit')}, not fire`
    for (const count of counts) {
      const d = compose('the fire pit', 'the fire pit', { hour: 12, day: 4, count })
      const hero = onlySubject(d).shapes
      if (hero.some((s) => s.k === 'tri')) return `fire pit ${count}: tall triangles are back and read as tents`
      const ring = hero.filter((s) => s.k === 'circ' && (s.color === 'iron' || s.color === 'cloth')).length
      if (ring < 8) return `fire pit ${count}: only ${ring} ring stones, not a full ring`
      const logs = hero.filter((s) => s.k === 'line' && s.color === 'wood').length
      if (logs < 2) return `fire pit ${count}: only ${logs} crossed logs under the flame`
      const flame = maskOf(d, orange)
      if (flame.n < 2500) return `fire pit ${count}: only ${flame.n} orange flame pixels on the canvas`
      const ringPixels = maskOf(d, dark)
      if (ringPixels.n < 1200) return `fire pit ${count}: only ${ringPixels.n} dark log and stone pixels on the canvas`
    }
    return null
  })

  /* 236 - the wheelbarrow reads as a wheelbarrow: wheel, tray, load, handles */
  check(236, 'the wheelbarrow paints with one wheel below a loaded tray and two handles', () => {
    if (lookForSubject('the wheelbarrow') !== 'wheelbarrow') return `the wheelbarrow picks ${lookForSubject('the wheelbarrow')}, not wheelbarrow`
    for (const count of counts) {
      const d = compose('the wheelbarrow', 'the wheelbarrow', { hour: 12, day: 4, count })
      const hero = onlySubject(d).shapes
      const wheel = hero.filter((s) => s.k === 'circ' && s.color === 'iron')
      if (wheel.length !== 1) return `wheelbarrow ${count}: ${wheel.length} wheels, expected one`
      if (wheel[0].y < 0.6) return `wheelbarrow ${count}: the wheel sits at ${wheel[0].y}, not at the ground`
      const tray = hero.filter((s) => s.k === 'rect' && s.color === 'wood')
      if (tray.length !== 1) return `wheelbarrow ${count}: ${tray.length} wooden trays, expected one`
      if (wheel[0].x >= tray[0].x) return `wheelbarrow ${count}: the wheel is not at the front of the tray`
      const handles = hero.filter((s) => s.k === 'line' && s.color === 'wood' && s.rot)
      if (handles.length < 2) return `wheelbarrow ${count}: only ${handles.length} sloping handles`
      const woodPixels = maskOf(d, wood)
      if (woodPixels.n < 2500) return `wheelbarrow ${count}: only ${woodPixels.n} wooden pixels on the canvas`
      const darkPixels = maskOf(d, dark)
      if (darkPixels.n < 900) return `wheelbarrow ${count}: only ${darkPixels.n} iron wheel and stand pixels`
      const greenPixels = maskOf(d, green)
      if (greenPixels.n < 250) return `wheelbarrow ${count}: only ${greenPixels.n} green load pixels in the tray`
    }
    return null
  })

  /* 237 - the statue reads as a figure on a plinth, not as a boulder */
  check(237, 'the statue paints as a standing figure on a stepped plinth, not a boulder', () => {
    if (lookForSubject('the statue') !== 'statue') return `the statue picks ${lookForSubject('the statue')}, not statue`
    for (const count of counts) {
      const d = compose('the statue', 'the statue', { hour: 12, day: 4, count })
      const hero = onlySubject(d).shapes
      if (hero.some((s) => s.k === 'circ' && s.color === 'wall' && s.w > 0.4)) return `statue ${count}: a single wide boulder is back`
      const pale = hero.filter((s) => s.color === 'paper')
      if (pale.length < 5) return `statue ${count}: only ${pale.length} pale figure parts`
      const head = pale.find((s) => s.k === 'circ')
      if (!head) return `statue ${count}: the figure has no round head`
      if (head.y > 0.5) return `statue ${count}: the head sits at ${head.y}, not above the body`
      const plinth = hero.filter((s) => s.k === 'rect' && (s.color === 'wall' || s.color === 'cloth'))
      if (plinth.length < 2) return `statue ${count}: only ${plinth.length} plinth blocks below the figure`
      if (!plinth.some((s) => s.y > 0.78)) return `statue ${count}: no plinth block sits on the ground`
      const figure = maskOf(d, (r, g, b) => nearestColour(r, g, b) === 'paper')
      if (figure.n < 1500) return `statue ${count}: only ${figure.n} pale figure pixels on the canvas`
      const tall = figure.pixels.filter((p) => p.y < figure.y1 - 30)
      if (tall.length < 500) return `statue ${count}: the pale figure is not tall above the plinth`
    }
    return null
  })

  /* 238 - a mooring rope is a thick coiled rope on a wooden jetty with water and a post */
  check(284, 'the mooring rope paints a thick coil on a wooden jetty with a water band and a post at 390 wide', () => {
    if (lookForSubject('the mooring rope') !== 'rope') return `the mooring rope picks ${lookForSubject('the mooring rope')}, not rope`
    for (const count of counts) {
      const d = drawingAt('the mooring rope', count)
      const hero = onlySubject(d).shapes
      const water = hero.filter((s) => s.k === 'rect' && s.color === 'sea' && s.w >= 0.5)
      const deck = hero.filter((s) => s.k === 'rect' && s.color === 'wood' && s.w >= 0.45)
      const post = hero.filter((s) => s.k === 'rect' && s.color === 'wood' && s.h >= 0.25)
      const coil = hero.filter((s) => s.k === 'circ' && s.color === 'cloth')
      const rope = hero.filter((s) => s.color === 'cloth')
      if (!water.length) return `rope ${count}: no water band on the paper`
      if (!deck.length) return `rope ${count}: no wooden jetty deck`
      if (!post.length) return `rope ${count}: no wooden post`
      if (coil.length < 2 || rope.length < 3) return `rope ${count}: the rope is not a thick coil (${coil.length} coil rings)`
      const seaMask = maskOf(d, sea)
      if (seaMask.n < 2500) return `rope ${count}: only ${seaMask.n} water pixels on the canvas`
      const woodMask = maskOf(d, wood)
      if (woodMask.n < 2500) return `rope ${count}: only ${woodMask.n} jetty and post pixels`
      const clothMask = maskOf(d, cloth)
      if (clothMask.n < 2000 || clothMask.w < 120)
        return `rope ${count}: the coiled rope is only ${clothMask.n} pixels wide ${clothMask.w}px`
      const coilBottom = Math.max(...coil.map((c) => c.y + c.h / 2))
      const waterTop = Math.min(...water.map((w) => w.y - w.h / 2))
      if (!(coilBottom <= waterTop + 0.03))
        return `rope ${count}: the coil does not sit on the jetty above the water band (coil bottom ${coilBottom.toFixed(2)}, water top ${waterTop.toFixed(2)})`
    }
    return null
  })

  /* 239 - real yard subjects have real drawings, and the unknown fallback is not a person */
  check(285, 'a cat reads as a cat, a tree has branches, a house reads as a house, and unknown things are not a person-blob', () => {
    if (!readingOf(drawingAt('cat', 7), 'cat').ok) return 'the cat drawing no longer reads as a cat'
    const tree = drawingAt('tree', 7)
    const branches = onlySubject(tree).shapes.filter((s) => s.k === 'line' && s.color === 'wood')
    if (branches.length < 3) return `the tree has only ${branches.length} branch strokes`
    if (!readingOf(tree, 'tree').ok) return 'the tree drawing no longer reads as a tree'
    if (!readingOf(drawingAt('house', 7), 'house').ok) return 'the house drawing no longer reads as a house'
    const why = (s: string): string | null => (lookForSubject(s) === (s.includes('porch') ? 'porch' : s.includes('crate') ? 'crate' : s.includes('workbench') ? 'workbench' : 'greenhouse') ? null : `${s} picks ${lookForSubject(s)}`)
    for (const s of ['the porch', 'wood crates', 'the workbench corner', 'the greenhouse']) {
      const bad = why(s)
      if (bad) return bad
      const d = drawingAt(s, 7)
      if (!onlySubject(d).shapes.length) return `${s} has no drawing`
    }
    const generic = compose('a purple wobble', 'a purple wobble', { hour: 12, day: 4, count: 7 }, undefined, null, { look: 'generic' })
    const shapes = onlySubject(generic).shapes
    if (shapes.some((s) => s.color === 'iron')) return 'the unknown fallback still draws iron legs like the old person-blob'
    if (shapes.filter((s) => s.k === 'circ' && s.color === 'dark').length >= 2) return 'the unknown fallback still draws a face'
    return null
  })
}

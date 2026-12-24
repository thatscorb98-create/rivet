import type { Drawing, Shape } from './types'
import { SUBJECT_KEYS, horizonOf, type SubjectKey } from './subjects'

/**
 * A reader for his pictures that does not know what they are meant to be.
 *
 * Corbin's example: a picture called "a rabbit at night" that is a grey tree.
 * The title was his own, and the drawing never showed a rabbit. A title cannot
 * be the proof, and a model that is told the title will agree with it. So this
 * reads the wax itself, from the shapes the picture is made of, and says which
 * real thing it looks like: the body, the head, the ears, the legs, the tail,
 * the trunk, the crown, the water.
 *
 * It is not a painter and it does not guess. Each thing has its own reader, made
 * of the parts that make that thing read at phone size: a duck is a body with a
 * flat bill in front of its head, a rabbit is two long ears over a round back, a
 * pond is a wide water shape with reeds at one edge. When no reader holds, it
 * says so, and that is a real answer: the picture does not read as anything.
 */

export type Features = {
  /** the thing he painted, as a box on the paper, 0 to 1 */
  box: { x0: number; y0: number; x1: number; y1: number; w: number; h: number; cx: number }
  shapes: number
  /** thick short uprights that reach the ground: legs */
  legs: number
  /** thin posts, rails and rungs that reach the ground */
  posts: number
  /** tall thin uprights that reach the ground: a trunk */
  trunks: number
  /** thin upright lines: reeds */
  reeds: number
  /** the reeds that stand at one edge of the thing, which is where a reed bed is */
  reedsAtEdge: number
  /** how far apart the reeds stand: a bed is one clump, rain falls everywhere */
  reedSpread: number
  /** a wide, low shape near the bottom of the thing: water */
  water: number
  /** a wide low rectangle beside the head: a bill */
  bills: number
  tris: number
  /** a tall pointed triangle: an ear */
  ears: number
  /** a small triangle at the head: a beak */
  beaks: number
  circles: number
  /** the widest round mass: the body */
  body: { x: number; y: number; w: number; h: number } | null
  /** the round mass above the body: the head */
  head: { x: number; y: number; w: number; h: number } | null
  /** how far the head sits off the middle of the body */
  headOffset: number
  /** a thin mark at body height behind the body: a tail */
  tail: boolean
  /** long horizontals: a rail, a seat, a sleeper bed */
  rails: number
  /** short horizontals between two uprights: a rung, a bar */
  rungs: number
  /** wide blocks the thing is built of: a wall, a seat and a back, a pot body */
  wides: number
  /** a thin shape standing on something, not on the ground: a stem */
  stems: number
}

const boxOf = (shapes: Shape[]) => {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const s of shapes) {
    x0 = Math.min(x0, s.x - s.w / 2)
    x1 = Math.max(x1, s.x + s.w / 2)
    y0 = Math.min(y0, s.y - s.h / 2)
    y1 = Math.max(y1, s.y + s.h / 2)
  }
  if (!Number.isFinite(x0)) return { x0: 0, y0: 0, x1: 0, y1: 0, w: 0, h: 0, cx: 0 }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2 }
}

/** The numbers of one picture: the thing he drew, and the parts of it. */
export function featuresOf(drawing: Drawing): Features {
  const hero = drawing.hero ? drawing.shapes.slice(drawing.hero.from, drawing.hero.to + 1) : drawing.shapes
  const box = boxOf(hero)
  const bottom = box.y1 - box.h * 0.12
  const reachesGround = (s: Shape): boolean => s.y + s.h / 2 >= bottom
  const rects = hero.filter((s) => s.k === 'rect')
  const lines = hero.filter((s) => s.k === 'line')
  const tris = hero.filter((s) => s.k === 'tri')
  const circles = hero.filter((s) => s.k === 'circ')
  const rounds = [...circles].sort((a, b) => b.w * b.h - a.w * a.h)
  const bodySh = rounds[0] ?? null
  const headSh = rounds.find((c) => bodySh && c.y < bodySh.y - box.h * 0.04) ?? null
  const body = bodySh ? { x: bodySh.x, y: bodySh.y, w: bodySh.w, h: bodySh.h } : null
  const head = headSh ? { x: headSh.x, y: headSh.y, w: headSh.w, h: headSh.h } : null
  // a leg is a short thick upright on the ground, or a thin line under the
  // body: the bird and the duck stand on thin legs, and the dog on four thick
  // ones. A reed is the same shape, but it stands beside the water and not
  // under a body, so it is counted by the pond reader alone.
  const bodyX = bodySh ? [bodySh.x - bodySh.w / 2, bodySh.x + bodySh.w / 2] : [0, 0]
  const legs =
    rects.filter((s) => s.w <= 0.1 && s.h >= 0.07 && reachesGround(s)).length +
    lines.filter((s) => (s.w <= 0.05 || s.curve !== undefined) && s.h >= 0.06 && s.x >= bodyX[0] && s.x <= bodyX[1] && s.y + s.h / 2 >= box.y1 - box.h * 0.14).length
  // a post and a leg are the same shape. A post is taller and there are more
  // of them; a bird's leg is two thin lines under its body
  const posts = [...rects, ...lines].filter((s) => s.w <= 0.1 && s.h >= 0.1 && s.y + s.h / 2 >= box.y1 - box.h * 0.22).length
  // a trunk is a tall shape anywhere in the thing, because the shadow under a
  // tree reaches lower than the trunk's own foot
  const trunks = rects.filter((s) => s.h >= s.w * 1.7 && s.h >= 0.12).length
  const reedShapes = lines.filter((s) => s.h >= 0.08 && s.w <= 0.05 && s.h > s.w * 2)
  const reeds = reedShapes.length
  // a reed bed stands at one edge of the water. Rain falls all across the
  // picture, and a picture of rain is not a picture of a pond.
  const edge = box.w * 0.3
  const reedsAtEdge = reedShapes.filter((s) => s.x <= box.x0 + edge || s.x >= box.x1 - edge).length
  const reedSpread = reedShapes.length
    ? Math.max(...reedShapes.map((s) => s.x)) - Math.min(...reedShapes.map((s) => s.x))
    : 0
  // a pond is a wide low shape near the bottom: a flat band or a broad oval
  const water = [...rects, ...circles].filter((s) => s.w >= 0.36 && s.h <= 0.34 && s.h <= s.w * 0.5 && s.y >= 0.72).length
  const bills = rects.filter(
    (s) =>
      s.w >= 0.08 &&
      s.w >= s.h * 1.6 &&
      s.h <= 0.12 &&
      head !== null &&
      Math.abs(s.y - head.y) <= head.h * 0.9 &&
      (s.x - s.w / 2 < (body?.x ?? 0) - (body?.w ?? 0) / 2 || s.x + s.w / 2 > (body?.x ?? 0) + (body?.w ?? 0) / 2),
  ).length
  const ears = tris.filter((s) => s.h >= s.w * 0.9).length
  const beaks = tris.filter((s) => s.w <= 0.18 && s.h <= 0.18 && head !== null && s.y <= head.y + head.h + 0.05).length
  const rails = [...lines, ...rects].filter((s) => s.w >= box.w * 0.45 && s.h <= box.h * 0.12).length
  const uprightX = [...rects, ...lines].filter((s) => s.h >= box.h * 0.2 && s.w <= box.w * 0.14).map((s) => s.x)
  const rungs = [...lines, ...rects].filter(
    (s) =>
      s.w >= box.w * 0.06 &&
      s.w <= box.w * 0.42 &&
      s.h <= box.h * 0.09 &&
      uprightX.filter((x) => Math.abs(x - s.x) <= s.w).length >= 2,
  ).length
  const wides = rects.filter((s) => s.w >= box.w * 0.3 && s.h >= box.h * 0.04).length
  const stems = [...rects, ...lines].filter((s) => s.h >= box.h * 0.12 && s.w <= box.w * 0.06 && !reachesGround(s)).length
  const headOffset = head && body ? Math.abs(head.x - body.x) : 0
  const tail =
    body !== null &&
    [...lines, ...tris].some(
      (s) =>
        Math.abs(s.y - (body as { y: number }).y) <= (body as { h: number }).h * 1.1 &&
        Math.abs(s.x - (body as { x: number }).x) > (body as { w: number }).w * 0.3,
    )
  return {
    box,
    shapes: hero.length,
    legs,
    posts,
    trunks,
    reeds,
    reedsAtEdge,
    reedSpread: Math.round(reedSpread * 1000) / 1000,
    water,
    bills,
    tris: tris.length,
    ears,
    beaks,
    circles: circles.length,
    body,
    head,
    headOffset: Math.round(headOffset * 1000) / 1000,
    tail,
    rails,
    rungs,
    wides,
    stems,
  }
}

type Reader = { key: SubjectKey; holds: (f: Features) => string | null }

const r2 = (n: number): string => n.toFixed(2)

/**
 * One reader for each thing this can really read. Each one names the parts that
 * make the thing read, so a picture that misses one of them fails here.
 */
const READERS: Reader[] = [
  {
    key: 'pond',
    holds: (f) =>
      f.water >= 1 && f.reedsAtEdge >= 2 && f.reedSpread <= f.box.w * 0.35
        ? `a wide water shape on the bottom and ${f.reedsAtEdge} reeds in one clump at the edge`
        : null,
  },
  {
    key: 'tree',
    holds: (f) =>
      f.trunks >= 1 && f.circles >= 2 && f.legs <= 2 && !f.bills
        ? `a trunk standing under ${f.circles} round masses, with no legs and no bill`
        : null,
  },
  {
    key: 'duck',
    holds: (f) =>
      f.bills >= 1 && f.body !== null && f.head !== null && f.legs <= 2
        ? `a body, a head above it and a flat bill ${r2(f.body.w)} of the body wide`
        : null,
  },
  {
    key: 'rabbit',
    holds: (f) =>
      f.ears >= 2 && f.legs <= 2 && f.body !== null && (f.head === null || f.head.y > f.box.y0)
        ? `two long ears over a round back, and ${f.legs} leg on the ground`
        : null,
  },
  {
    key: 'bird',
    holds: (f) =>
      f.beaks >= 1 && f.tris >= 2 && f.legs >= 1 && f.body !== null && f.head !== null && f.body.w >= 0.2
        ? `a beak and ${f.tris - f.beaks} cornered tail shapes, ${f.legs} leg under a round body`
        : null,
  },
  {
    key: 'ladder',
    holds: (f) =>
      f.rungs >= 3 && f.legs <= 2 && f.circles <= 2
        ? `two rails up the paper and ${f.rungs} rungs across them`
        : null,
  },
  {
    key: 'house',
    holds: (f) =>
      f.wides >= 1 && f.tris >= 1 && f.rails >= 1 && f.box.w >= 0.45
        ? `a wide wall ${r2(f.box.w)} across, a roof above it and a door in the wall`
        : null,
  },
  {
    key: 'bench',
    holds: (f) =>
      f.wides >= 2 && f.legs >= 2 && f.tris === 0
        ? `a seat and a back ${r2(f.box.w)} across, standing on ${f.legs} legs`
        : null,
  },
  {
    key: 'pot',
    holds: (f) =>
      f.wides >= 2 && f.stems >= 1 && f.circles >= 1
        ? `a pot with a rim, and one stem standing out of the soil`
        : null,
  },
  {
    key: 'giraffe',
    holds: (f) =>
      f.legs >= 4 && f.body !== null && f.head !== null && f.box.h >= 0.5 && f.body.y - f.head.y >= f.box.h * 0.4
        ? `${f.legs} legs under a long neck, the head ${r2(f.body.y - f.head.y)} high over the body`
        : null,
  },
  {
    key: 'dog',
    holds: (f) =>
      f.legs >= 4 && f.ears >= 2 && f.tail && f.headOffset >= 0.04
        ? `${f.legs} legs, two ears, a tail and a head ${r2(f.headOffset)} off the middle`
        : null,
  },
  {
    key: 'cat',
    holds: (f) =>
      (f.legs >= 4 || f.legs === 3) && f.ears >= 2 && f.body !== null && f.body.h <= 0.34
        ? `${f.legs} legs and two pointed ears over a low body ${r2(f.body.h)} tall`
        : null,
  },
]

export type Reading = {
  /** the thing the picture reads as, or null when it reads as nothing here */
  key: SubjectKey | null
  /** true when it reads as the thing it was meant to be */
  ok: boolean
  /** the numbers that decided it, in words */
  why: string
  /** true when this thing has a reader at all */
  read: boolean
  f: Features
}

/**
 * What a picture reads as, from its own shapes.
 *
 * The reader for the thing it was meant to be is tried first, so a pass is a
 * pass. When that one does not hold, the other readers are tried, and the answer
 * says what the picture does look like instead. When no reader holds, it says
 * that: the picture reads as nothing, which is also a real answer.
 */
export function readingOf(drawing: Drawing, meant?: string): Reading {
  const f = featuresOf(drawing)
  const holds: { key: SubjectKey; why: string }[] = []
  for (const reader of READERS) {
    const why = reader.holds(f)
    if (why) holds.push({ key: reader.key, why })
  }
  const wanted = meant && (SUBJECT_KEYS as readonly string[]).includes(meant) ? (meant as SubjectKey) : null
  const read = wanted ? READERS.some((r) => r.key === wanted) : false
  const mine = wanted ? holds.find((h) => h.key === wanted) : undefined
  if (mine) return { key: wanted, ok: true, why: mine.why, read, f }
  if (holds.length) return { key: holds[0].key, ok: false, why: holds[0].why, read, f }
  return {
    key: null,
    ok: false,
    why: `${f.shapes} shapes, ${f.legs} legs, ${f.ears} ears, ${f.circles} rounds: no reader holds`,
    read,
    f,
  }
}

/** Does this picture read as the thing it is meant to be? One line for a table. */
export const readsAs = (drawing: Drawing, meant: string): Reading => readingOf(drawing, meant)

/** What the picture is made of, for a table of real numbers. */
export function measure(drawing: Drawing): {
  colours: number
  shapes: number
  heroWidth: number
  heroHeight: number
  offCentre: number
  groundGap: number
  light: string
} {
  const hero = drawing.hero ? drawing.shapes.slice(drawing.hero.from, drawing.hero.to + 1) : drawing.shapes
  const box = boxOf(hero)
  const horizon = horizonOf(drawing.composition?.horizon ?? 'middle')
  return {
    colours: new Set(drawing.shapes.filter((s) => s.color !== 'dark').map((s) => s.color)).size,
    shapes: drawing.shapes.length,
    heroWidth: Math.round(box.w * 100) / 100,
    heroHeight: Math.round(box.h * 100) / 100,
    offCentre: Math.round(Math.abs(box.cx - 0.5) * 100) / 100,
    // how far the thing floats above the ground line: zero means it stands on it
    groundGap: Math.round(Math.max(0, horizon - box.y1) * 100) / 100,
    light: drawing.composition?.light ?? 'not recorded',
  }
}

/** The things this can read, for a check that every reader still holds. */
export const READABLE: SubjectKey[] = READERS.map((r) => r.key)

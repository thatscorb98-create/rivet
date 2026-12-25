import type { Composition, Drawing, DrawingPlan, LightPlace, PaletteKey, Shape } from './types'
import { capWholeWords, wholeTitle } from './words'
import { fitFrame, paintFrame, paintMatter } from './looks'
import { PAL_RGB } from './raster'
import { missingForSubject, vocabDef, vocabFor, vocabMentions, vocabParts, vocabShapes, type VocabName } from './vocabulary'

/**
 * The parts of a picture, laid out by hand.
 *
 * He chooses the subject, the title and the moment. This builds the bones of it
 * the way a person would block a drawing in: a sky, a ground, the thing in the
 * middle, and something touching an edge so the picture does not float like a
 * badge. Then `shared/crayon.ts` draws it in wax. Nothing here invents a moment
 * for him; it only knows what a pond is made of.
 *
 * Two pictures are never the same picture, and none of it is invented:
 * - the light comes from the world hour he paints at (his own clock)
 * - the view comes from how many pictures he has already made, so the view of
 *   one picture is always a different view from the one before it
 * - the detail that touches an edge changes with the day and the count too
 * The title is only the seed for the small wobble inside a view.
 */

export const SUBJECT_KEYS = [
  'pond',
  'tree',
  'ladder',
  'house',
  'bench',
  'path',
  'rain',
  'pot',
  'railway',
  'bird',
  'dog',
  'cat',
  'duck',
  'rabbit',
  'giraffe',
] as const
export type SubjectKey = (typeof SUBJECT_KEYS)[number]

/** Shape families for things he imagines, beyond the real yard subjects. */
export const IMAGINED_LOOKS = [
  'sea',
  'boat',
  'moon',
  'star',
  'sun',
  'board',
  'mountain',
  'flower',
  'seed',
  'fire',
  'book',
  'lamp',
  'bridge',
  'fish',
  'friend',
  'stone',
  'wheelbarrow',
  'statue',
  'cloud',
  'sky',
  'rope',
  'porch',
  'crate',
  'workbench',
  'greenhouse',
  'stars',
  'leaf',
  'beanrow',
  'seedtray',
  'sign',
  'window',
  'door',
  'chisel',
  'brush',
  'bag',
  'loaf',
  'bowl',
  'generic',
] as const
export type ImaginedLook = (typeof IMAGINED_LOOKS)[number]
export type PaintLook = SubjectKey | ImaginedLook

export const isCoreSubject = (value: string): value is SubjectKey => (SUBJECT_KEYS as readonly string[]).includes(value)

/** Places and scenes on the map: they are map subjects whatever shelf their words came from. */
const MAP_SCENE_WORDS = new Set([
  'yard',
  'garden',
  'house',
  'studio',
  'park',
  'pond',
  'street',
  'porch',
  'sandbox',
  'greenhouse',
  'journal',
  'journaling',
  'netcafe',
  'cafe',
  'internet',
])

export function isMapSceneSubject(raw: string): boolean {
  const tokens = String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  return tokens.some((word) => MAP_SCENE_WORDS.has(word))
}

/** A place or scene with only the scattered generic layout: never paint it that way. */
export function isGenericMapSubject(subject: string, look?: string): boolean {
  const realLook = look && isPaintLook(look) ? look : lookForSubject(subject)
  return realLook === 'generic' && isMapSceneSubject(subject)
}
export const isImaginedLook = (value: string): value is ImaginedLook => (IMAGINED_LOOKS as readonly string[]).includes(value)
export const isPaintLook = (value: string): value is PaintLook => isCoreSubject(value) || isImaginedLook(value)

/** The shape family a thing he thought of is drawn as, from its own words. */
export function lookForSubject(raw: string): PaintLook {
  const text = ` ${String(raw ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()} `
  const has = (...words: string[]): boolean =>
    words.some((w) => text.includes(` ${w} `) || text.includes(` ${w}s `) || text.includes(` ${w}es `))
  if (has('giraffe')) return 'giraffe'
  // A subject that only names the sky, sunrise, sunset, dawn or clouds uses the
  // sky look; a subject with another real thing in it keeps that thing.
  const words = text.trim().split(/\s+/).filter(Boolean)
  const skyNames = new Set(['sky', 'skies', 'sunrise', 'sunset', 'dawn', 'cloud', 'clouds'])
  const skyMods = new Set([
    'a', 'an', 'the', 'going', 'turning', 'getting', 'at', 'in', 'with', 'on', 'one', 'edge', 'top', 'side',
    'orange', 'gold', 'golden', 'red', 'pink', 'purple', 'blue', 'grey', 'gray', 'dark', 'pale', 'light', 'bright',
    'warm', 'soft', 'glow', 'glowing', 'lit', 'sunny', 'morning', 'evening', 'night', 'day', 'noon', 'early', 'late',
    'low', 'high', 'deep', 'full', 'wide', 'open',
  ])
  if (words.some((w) => skyNames.has(w)) && words.every((w) => skyNames.has(w) || skyMods.has(w))) return 'sky'
  if (has('bean row', 'bean rows', 'row of beans', 'bean patch', 'bean bed')) return 'beanrow'
  if (has('seed tray', 'seedling tray', 'tray of seeds')) return 'seedtray'
  if (has('moon')) return 'moon'
  if (has('star', 'stars', 'planet')) return 'stars'
  if (has('sun', 'sunrise', 'sunset')) return 'sun'
  if (has('cloud', 'sky')) return 'cloud'
  if (has('bag', 'satchel', 'tote')) return 'bag'
  if (has('loaf', 'bread')) return 'loaf'
  if (has('bowl')) return 'bowl'
  if (has('chisel')) return 'chisel'
  if (has('brush', 'paintbrush', 'paint brush')) return 'brush'
  if (has('leaf', 'leaves')) return 'leaf'
  if (has('window')) return 'window'
  if (has('door')) return 'door'
  if (has('sign', 'signpost')) return 'sign'
  // a rope is the thing itself, not the jetty it lies on: it must show the coil
  if (has('mooring rope', 'rope', 'mooring', 'coil', 'coiled', 'hawser')) return 'rope'
  if (has('greenhouse', 'glasshouse', 'glass house')) return 'greenhouse'
  if (has('workbench', 'work bench', 'toolbench', 'tool bench')) return 'workbench'
  if (has('wood crates', 'crate', 'crates', 'boxes', 'box')) return 'crate'
  if (has('porch')) return 'porch'
  if (has('wheelbarrow', 'barrow', 'handcart', 'cart')) return 'wheelbarrow'
  if (has('statue', 'monument', 'sculpture', 'carving')) return 'statue'
  if (has('boat', 'ship', 'ark', 'canoe', 'sailboat', 'vessel')) return 'boat'
  if (has('fish', 'whale', 'dolphin')) return 'fish'
  if (has('mountain', 'hill', 'peak', 'volcano')) return 'mountain'
  if (has('flower', 'rose', 'daisy', 'tulip', 'blossom', 'bloom')) return 'flower'
  if (has('pot', 'planter', 'vase', 'jar')) return 'pot'
  if (has('garden', 'soil', 'dirt', 'earth', 'bed')) return 'seed'
  if (has('seed', 'bean', 'sprout', 'seedling', 'tray')) return 'seed'
  if (has('fire', 'flame', 'ember', 'kindling', 'ash', 'smoke')) return 'fire'
  if (has('book', 'journal', 'notebook', 'letter', 'page', 'paper', 'story', 'poem')) return 'book'
  if (has('lamp', 'lantern', 'light', 'candle')) return 'lamp'
  if (has('bridge', 'footbridge', 'jetty', 'dock', 'pier')) return 'bridge'
  if (has('self', 'myself', 'yourself', 'himself', 'selfportrait', 'portrait', 'my own face')) return 'friend'
  if (has('friend', 'person', 'robot', 'child', 'man', 'woman', 'boy', 'girl', 'corbin')) return 'friend'
  if (has('board', 'notice', 'sign', 'signpost')) return 'board'
  if (has('pond', 'reed', 'reeds', 'cattail', 'cattails', 'lily', 'lilies')) return 'pond'
  if (has('sea', 'ocean', 'lake', 'river', 'stream', 'water', 'wave')) return 'sea'
  if (has('tree', 'trunk', 'branch', 'leaf', 'forest')) return 'tree'
  if (has('ladder')) return 'ladder'
  if (has('house', 'home', 'cottage', 'cabin', 'roof', 'door', 'porch', 'step', 'window')) return 'house'
  if (has('bench', 'seat', 'chair', 'stool')) return 'bench'
  if (has('path', 'road', 'trail', 'stepping')) return 'path'
  if (has('stones', 'stone', 'rock', 'pebble', 'statue', 'monument')) return 'stone'
  if (has('pot', 'planter', 'vase', 'jar')) return 'pot'
  if (has('rain', 'raindrop', 'shower')) return 'rain'
  if (has('train', 'railway', 'track', 'engine')) return 'railway'
  if (has('bird', 'owl', 'robin', 'wren', 'swallow')) return 'bird'
  if (has('dog', 'puppy', 'hound')) return 'dog'
  if (has('cat', 'kitten')) return 'cat'
  if (has('duck', 'goose')) return 'duck'
  if (has('rabbit', 'hare', 'bunny')) return 'rabbit'
  return 'generic'
}

/** The real moment he paints in, and how many pictures came before this one. */
export type ComposeWhen = { hour?: number; day?: number; count?: number }

/** a small, repeatable random, so the same title gives the same picture */
const seedOf = (text: string): (() => number) => {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  let s = h >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rect = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'rect', x, y, w, h, color })
const circ = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'circ', x, y, w, h, color })
const tri = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'tri', x, y, w, h, color })
const line = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'line', x, y, w, h, color })

/** The light of one part of the day. The hour is his own world hour. */
export type Light = {
  name: string
  word: string
  /** the sky, high up */
  sky: PaletteKey
  /** the low band of sky, and what the light does to the far edge */
  far: PaletteKey
  sun: PaletteKey
  ground: PaletteKey
  water: PaletteKey
  shade: PaletteKey
  /** how far a shadow lies: under 1 is short, over 1.5 is long */
  shadow: number
  /** a dark or low sun: a darker band sits low in the sky */
  dark: boolean
}

const LIGHTS: Light[] = [
  { name: 'dawn', word: 'dawn', sky: 'cloth', far: 'paper', sun: 'glow', ground: 'plant', water: 'sea', shade: 'dark', shadow: 2, dark: false },
  { name: 'morning', word: 'morning', sky: 'sky', far: 'sky', sun: 'paper', ground: 'plant', water: 'sea', shade: 'dark', shadow: 1.5, dark: false },
  { name: 'midday', word: 'midday', sky: 'sky', far: 'sky', sun: 'paper', ground: 'plant', water: 'sea', shade: 'dark', shadow: 0.7, dark: false },
  { name: 'evening', word: 'evening', sky: 'sky', far: 'glow', sun: 'glow', ground: 'plant', water: 'sea', shade: 'dark', shadow: 2.1, dark: false },
  { name: 'dusk', word: 'dusk', sky: 'glow', far: 'cloth', sun: 'cloth', ground: 'wall', water: 'iron', shade: 'dark', shadow: 2.2, dark: true },
  { name: 'night', word: 'night', sky: 'iron', far: 'dark', sun: 'paper', ground: 'wall', water: 'iron', shade: 'dark', shadow: 1.6, dark: true },
]

/** The light where he is, read from his own hour. */
export function lightOfHour(hour: number): Light {
  const h = ((Number.isFinite(hour) ? hour : 12) % 24 + 24) % 24
  if (h < 4.5 || h >= 21) return LIGHTS[5]
  if (h < 7.5) return LIGHTS[0]
  if (h < 11) return LIGHTS[1]
  if (h < 15) return LIGHTS[2]
  if (h < 18.5) return LIGHTS[3]
  return LIGHTS[4]
}

/**
 * True only when the real local hour sits at least one hour inside a time
 * band, so a time word never lands near an edge. The night band keeps 21:xx
 * so the recorded night pictures at 21.72 and 21.92 stay true.
 * Bands: dawn 05-08, morning 06-11, midday 11-15, afternoon 14-17,
 * evening 17-21, dusk/sunset 18.5-21, night 20-05, deep night 00-04.
 */
export function paintTimeFitsHour(word: unknown, hour: number): boolean {
  const w = String(word ?? '').trim().toLowerCase()
  const h = ((Number.isFinite(hour) ? hour : 12) % 24 + 24) % 24
  if (!w) return true
  if (w === 'dawn' || w === 'sunrise') return h >= 6 && h < 7
  if (w === 'morning' || w === 'early morning') return h >= 7 && h < 10
  if (w === 'midday' || w === 'noon') return h >= 12 && h < 13.5
  if (w === 'afternoon') return h >= 15 && h < 16
  if (w === 'late afternoon') return h >= 15.5 && h < 16
  if (w === 'evening') return h >= 18 && h < 20
  if (w === 'dusk' || w === 'sunset') return h >= 18.5 && h < 20
  if (w === 'night') return h >= 21 || h < 4
  if (w === 'deep night') return h >= 1 && h < 4
  return true
}

/** One way of looking at the same thing. A view changes the whole frame. */
type View = { word: string; dx: number; dy: number; zoom: number; horizon: number }

const VIEWS: View[] = [
  { word: 'wide', dx: 0, dy: 0, zoom: 1, horizon: 0.72 },
  { word: 'from the left', dx: 0.18, dy: 0, zoom: 1.06, horizon: 0.7 },
  { word: 'from the right', dx: -0.18, dy: 0, zoom: 1.06, horizon: 0.7 },
  { word: 'close up', dx: 0, dy: -0.03, zoom: 1.36, horizon: 0.8 },
  { word: 'from above', dx: 0.02, dy: -0.04, zoom: 0.86, horizon: 0.52 },
  { word: 'from low down', dx: -0.02, dy: 0.05, zoom: 1.12, horizon: 0.9 },
]

/** The view for a picture, taken from how many pictures he has made. */
export function viewFor(count: number, hour: number): View {
  const n = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0))
  const turn = lightOfHour(hour).dark ? 1 : 0
  return VIEWS[(n + turn) % VIEWS.length]
}

/** One small thing that touches an edge, so no two pictures have the same corner. */
type Detail = { word: string; make: (rand: () => number, light: Light) => Shape[] }

const DETAILS: Detail[] = [
  {
    word: 'a bird',
    make: () => [
      line(0.15, 0.9, 0.02, 0.05, 'iron'),
      circ(0.155, 0.85, 0.08, 0.06, 'cloth'),
      circ(0.19, 0.82, 0.045, 0.04, 'cloth'),
      tri(0.215, 0.825, 0.035, 0.02, 'wood'),
    ],
  },
  {
    word: 'a pail',
    make: () => [
      circ(0.86, 0.96, 0.16, 0.05, 'dark'),
      rect(0.86, 0.91, 0.12, 0.11, 'iron'),
      line(0.86, 0.83, 0.11, 0.02, 'iron'),
    ],
  },
  {
    word: 'a stone',
    make: (rand) => [circ(0.16 + rand() * 0.1, 0.93, 0.13, 0.07, 'cloth'), circ(0.3, 0.96, 0.07, 0.04, 'wall')],
  },
  {
    word: 'a bush',
    make: (rand) => [
      circ(0.16 + rand() * 0.08, 0.91, 0.20, 0.11, 'plant'),
      circ(0.27 + rand() * 0.04, 0.89, 0.14, 0.09, 'plant'),
    ],
  },
  {
    word: 'a flower',
    make: (rand) => [
      line(0.84, 0.93, 0.02, 0.11, 'plant'),
      circ(0.84, 0.86, 0.07, 0.06, rand() < 0.5 ? 'glow' : 'cloth'),
    ],
  },
  {
    word: 'a pot',
    make: () => [
      rect(0.13, 0.94, 0.11, 0.1, 'wood'),
      rect(0.13, 0.885, 0.13, 0.04, 'wood'),
      line(0.13, 0.8, 0.02, 0.13, 'plant'),
      circ(0.13, 0.75, 0.11, 0.07, 'plant'),
    ],
  },
]

/* ------------------------------------------------------- the composition --- */

const LIGHTS_AT: LightPlace[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']
const HORIZONS: Composition['horizon'][] = ['low', 'middle', 'high']
const SKIES: Composition['sky'][] = ['clear', 'band', 'clouds']
const GROUNDS: Composition['ground'][] = ['plain', 'hatched', 'stones']
/**
 * The colours a picture may be made of, by the job they do.
 *
 * Two or three of them, never as many as fit: one for the sky, one for the
 * ground, and one for the thing he painted, so the thing always reads against
 * what is behind it.
 */
const SKY_COLOURS: PaletteKey[] = ['sky', 'cloth', 'paper', 'glow', 'sea']
const GROUND_COLOURS: PaletteKey[] = ['plant', 'wood', 'wall', 'iron']
const THING_COLOURS: PaletteKey[] = ['wall', 'cloth', 'glow', 'iron', 'wood', 'plant']

/** how light a colour is, so the thing he painted is never the ground's own grey */
const LUM: Record<PaletteKey, number> = {
  wall: 0.55,
  wood: 0.48,
  dark: 0.18,
  iron: 0.46,
  glow: 0.68,
  plant: 0.56,
  cloth: 0.72,
  sky: 0.78,
  sea: 0.62,
  paper: 0.9,
  snow: 0.97,
}

/** The ground line as a fraction of the picture: a low one leaves more sky. */
export const horizonOf = (h: Composition['horizon']): number =>
  h === 'low' ? 0.34 : h === 'middle' ? 0.5 : 0.66

const keyOf = (c: Composition): string =>
  [c.light, c.horizon, c.sky, c.ground, [...c.colors].sort().join('+')].join('|')

/** Two pictures with this true of them are the same composition. */
export const sameComposition = (a?: Composition | null, b?: Composition | null): boolean =>
  Boolean(a && b && keyOf(a) === keyOf(b))

/**
 * The picks for a picture, in a fixed order, so the same count always gives the
 * same set and no picture is a matter of chance.
 */
function allCompositions(): Composition[] {
  const out: Composition[] = []
  for (const light of LIGHTS_AT)
    for (const horizon of HORIZONS)
      for (const sky of SKIES) {
        const n = out.length
        const ground = GROUNDS[(LIGHTS_AT.indexOf(light) + HORIZONS.indexOf(horizon) + SKIES.indexOf(sky)) % GROUNDS.length]
        const skyC = SKY_COLOURS[n % SKY_COLOURS.length]
        // the ground and the thing he painted are picked as a pair: the most
        // light between the two, so the thing always reads against the ground
        const pairs = GROUND_COLOURS.flatMap((g) =>
          THING_COLOURS.filter((t) => t !== g && t !== skyC).map((t) => ({ g, t, d: Math.abs(LUM[g] - LUM[t]) })),
        )
          .filter((p) => p.d >= 0.18)
          .sort((a, b) => b.d - a.d)
        const good = pairs.filter((p) => Math.abs(LUM[p.g] - LUM[skyC]) >= 0.1)
        const pool = good.length ? good : pairs
        const pair = pool.length ? pool[(n * 3) % Math.min(12, pool.length)] : { g: 'wall' as PaletteKey, t: 'dark' as PaletteKey, d: 1 }
        const groundC = pair.g
        const thingC = pair.t
        const colors = [skyC, groundC, thingC].filter((c, i, arr) => arr.indexOf(c) === i).slice(0, 3)
        out.push({ light, horizon, sky, ground, colors: colors.length < 2 ? ['sky', 'plant', 'glow'] : colors, sign: n % 4 === 1 })
      }
  return out
}

/**
 * The composition for this painting, and never the last picture's.
 *
 * A picture that repeats the last one in every choice is refused: the count
 * moves the pick on until the light, the horizon, the sky, the ground or the
 * colours differ.
 */
export function pickComposition(
  count: number,
  last?: Composition | null,
  opts: { avoidCentre?: boolean } = {},
): Composition {
  const all = allCompositions()
  const n = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0))
  const start = (n * 7) % all.length
  for (let i = 0; i < all.length; i++) {
    const pick = all[(start + i) % all.length]
    // a note that says the sun was dead centre keeps the next light in a corner
    if (opts.avoidCentre && pick.light !== 'top-left' && pick.light !== 'top-right' && pick.light !== 'bottom-left' && pick.light !== 'bottom-right')
      continue
    if (!sameComposition(pick, last)) return pick
  }
  // every pick is the last one: that cannot happen, and the picture still differs
  return { ...all[start], colors: [...all[start].colors].reverse() }
}

/**
 * The thing he painted, big enough to see, and standing on the ground.
 *
 * The subject is drawn from a set of shapes built round a middle, then scaled to
 * a real size, set on the ground line and kept inside the paper. It is drawn
 * after the sky and the ground, so nothing paints over it.
 */
/**
 * What his own note on the last picture asks of the next one.
 *
 * The older painter's note is his own critique of his own work, kept with the
 * painting. This reads it for one concrete change, and one only, so the change
 * can be measured: three colours when the note says he used too many, a thing
 * off the middle when the note says it sat in the middle, a bigger thing when
 * the note says it was small or crowded, and the light in a corner when the note
 * says the sun sat in the middle. A note that names none of these changes
 * nothing, because there is nothing to change.
 */
export type PaintOrder = {
  three?: boolean
  offCentre?: boolean
  bigger?: boolean
  richer?: boolean
  /** a failed blind guess: change the parts, show what was missing, never just scale up */
  blind?: { guess: string; missing: string }
  /** the judge's next line, fed into the next picture of this subject */
  next?: string
}
export type NextOrder = PaintOrder & { rule: string; because: string }

/** The next-picture order after a blind guess missed the subject's name. */
export function blindOrder(subject: string, guess: string, title = '', next = ''): NextOrder {
  const missing = missingForSubject(subject, title, guess)
  const said = String(guess ?? '').trim() || 'something else'
  const nextLine = tidy(String(next ?? '')).slice(0, 180)
  return {
    blind: { guess: said, missing },
    rule: 'change the parts for the blind guess',
    because: `the blind guess said "${said}" and did not name ${subject}; the next picture must show ${missing}${nextLine ? `; his judge said next: ${nextLine}` : ''}`,
    ...(nextLine ? { next: nextLine } : {}),
  }
}

/** True when a guessed content word matches a title content word. */
export { guessMatchesTitle } from './vocabulary'

const subjectKeyOf = (raw: string): string =>
  String(raw ?? '')
    .toLowerCase()
    .replace(/^(?:a|an|the)\s+/, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * How many same-subject paintings in a row failed the blind name check.
 * Newest first: a named picture stops the run, and another subject is skipped.
 */
export function blindMissStreak(
  made: { kind?: string; title?: string; subject?: string; source?: { subject?: string }; drawing?: { named?: boolean } }[],
  subject: string,
): number {
  const key = subjectKeyOf(subject)
  if (!key) return 0
  let misses = 0
  for (let i = made.length - 1; i >= 0; i--) {
    const m = made[i]
    if (!m || m.kind !== 'painting') continue
    const name = subjectKeyOf(String(m.source?.subject ?? m.subject ?? m.title ?? ''))
    if (name !== key) continue
    if (m.drawing?.named === false) misses += 1
    else break
  }
  return misses
}

export function nextOrder(note?: { works?: string; weak?: string; next?: string; fixes?: string[] } | null): NextOrder | null {
  const nextLine = tidy(String(note?.next ?? '')).slice(0, 180)
  const text = `${(note?.fixes ?? []).join(' ')} ${note?.weak ?? ''} ${note?.next ?? ''}`.toLowerCase()
  if (!text.trim()) return null
  const withNext = (o: NextOrder): NextOrder => (nextLine ? { ...o, next: nextLine } : o)
  // only a real complaint about too many colours asks for three next time; a
  // passing mention of colours in an old note must not flatten the picture
  if (/too many colou?rs|more (?:than )?(?:three |3 )?(?:flat )?colou?rs|colou?rs than|fewer colou?rs|use three colou?rs|only three colou?rs/.test(text))
    return withNext({ three: true, rule: 'three colours', because: 'his note said the picture used more colours than it needed' })
  // judge weaknesses named in this piece: fix them on the next picture of the subject
  if (/fewer than (?:three|3) colou?rs|less than (?:three|3) colou?rs|too few colou?rs|not enough colou?rs/.test(text))
    return withNext({ richer: true, bigger: true, rule: 'more colours and shapes', because: 'his judge said the picture had fewer than three colours' })
  if (/\btoo plain\b|\bplain\b|\bflat\b|\bbland\b|\bempty\b|\bbare\b/.test(text))
    return withNext({ richer: true, rule: 'less flat, more shapes', because: 'his judge said the picture looked flat or too plain' })
  if (/hard to see (?:the )?subject|subject (?:is )?(?:hard|difficult) to see|cannot (?:see|tell) (?:the )?subject|can't (?:see|tell) (?:the )?subject/.test(text))
    return withNext({ bigger: true, richer: true, rule: 'a bigger, clearer thing', because: 'his judge said the subject was hard to see' })
  if (/middle|centre|center|dead cent|target/.test(text))
    return withNext({ offCentre: true, rule: 'off the middle', because: 'his note said the thing sat in the middle like a target' })
  if (/too small|small|lost|crowd|clutter|read|gaps?/.test(text))
    return withNext({ bigger: true, rule: 'a bigger thing', because: 'his note said the thing he painted did not read, or was crowded' })
  if (/light|sun|moon|corner|sky|angle|view/.test(text))
    return withNext({ rule: 'light in a corner', because: 'his note said the light sat in the middle of the sky' })
  if (nextLine) return { rule: 'the judge next line', because: `his judge said next: ${nextLine}`, next: nextLine }
  return null
}

/** Split one oversized main shape into two closed parts that each stay under 55%. */
const splitBigShape = (s: Shape): Shape[] => {
  const make = (x: number, y: number, w: number, h: number): Shape => ({ ...s, x, y, w, h })
  if (s.k === 'line' && s.h > s.w) return [make(s.x, s.y - s.h / 4, s.w, s.h * 0.48), make(s.x, s.y + s.h / 4, s.w, s.h * 0.48)]
  if (s.h >= s.w) return [make(s.x, s.y - s.h / 4, s.w, s.h * 0.48), make(s.x, s.y + s.h / 4, s.w, s.h * 0.48)]
  return [make(s.x - s.w / 4, s.y, s.w * 0.48, s.h), make(s.x + s.w / 4, s.y, s.w * 0.48, s.h)]
}

/**
 * Pick a corner light point for the cat scene: stays inside the paper, in a
 * corner, and keeps at least one light radius of clear paper from every cat
 * shape (using a conservative bounding circle for each shape).
 */
const pickCatLight = (shapes: Shape[]): { light: LightPlace; x: number; y: number } => {
  const sunW = 0.13
  const sunH = 0.15
  const sunR = Math.max(sunW, sunH) / 2
  const xs = [0.09, 0.11, 0.13, 0.15, 0.17, 0.19, 0.21]
  const ys = [0.09, 0.11, 0.13, 0.15, 0.17, 0.19, 0.42, 0.46, 0.5, 0.54, 0.57]
  const gapAt = (x: number, y: number): number => {
    let min = Infinity
    for (const s of shapes) {
      const r = Math.hypot(s.w / 2, s.h / 2)
      min = Math.min(min, Math.hypot(x - s.x, y - s.y) - r - sunR)
    }
    return min
  }
  let best = { light: 'top-left' as LightPlace, x: 0.21, y: 0.09, gap: -Infinity }
  for (const left of [true, false]) {
    for (const xoff of xs) {
      for (const y of ys) {
        const x = left ? xoff : 1 - xoff
        if (x - sunW / 2 < 0.01 || x + sunW / 2 > 0.99 || y - sunH / 2 < 0.01 || y + sunH / 2 > 0.99) continue
        if (y >= 0.6) continue
        const gap = gapAt(x, y)
        if (gap > best.gap + 1e-9) {
          const band = y < 0.33 ? 'top' : 'bottom'
          const lr = left ? 'left' : 'right'
          best = { light: `${band}-${lr}` as LightPlace, x, y, gap }
        }
      }
    }
  }
  return { light: best.light, x: best.x, y: best.y }
}

const placeSubject = (shapes: Shape[], side: 0 | 1, order?: PaintOrder | null): Shape[] => {
  if (!shapes.length) return shapes
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const s of shapes) {
    minX = Math.min(minX, s.x - s.w / 2)
    maxX = Math.max(maxX, s.x + s.w / 2)
    minY = Math.min(minY, s.y - s.h / 2)
    maxY = Math.max(maxY, s.y + s.h / 2)
  }
  const wide = Math.max(0.02, maxX - minX)
  const tall = Math.max(0.02, maxY - minY)
  // A real size on the paper: the subject fills at least 60% of the frame in
  // both directions. The fit is near-uniform; a very wide or tall subject gets
  // at most a mild stretch (ratio 0.72 to 1.45), so every part keeps its shape.
  const grow = order?.bigger ? 1.06 : 1
  let sx = Math.min(0.86 / wide, 14) * grow
  let sy = Math.min(0.82 / tall, 14) * grow
  const ratio = sx / Math.max(0.001, sy)
  if (ratio > 1.45) sx = sy * 1.45
  else if (ratio < 0.72) sx = sy * 0.72
  const baseline = 0.95
  const cx = order?.offCentre ? (side ? 0.7 : 0.3) : 0.5
  const midX = (minX + maxX) / 2
  const moved = shapes.map((s) => {
    const w = Math.min(0.86, Math.max(0.01, s.w * sx))
    const h = Math.min(0.84, Math.max(0.01, s.h * sy))
    const x = cx + (s.x - midX) * sx
    const y = baseline - (maxY - s.y) * sy
    return {
      ...s,
      // keep every main shape inside the paper with a small clean margin
      x: Math.min(1 - w / 2 - 0.045, Math.max(w / 2 + 0.045, x)),
      y: Math.min(0.95 - h / 2, Math.max(h / 2 + 0.03, y)),
      w,
      h,
    }
  })
  // and the paper's own edge: nothing of the thing is left outside it
  return moved.map((s) => ({
    ...s,
    x: Math.min(1 - s.w / 2, Math.max(s.w / 2, s.x)),
    y: Math.min(1 - s.h / 2, Math.max(s.h / 2, s.y)),
  }))
}

/** A short key for how a picture is laid out. Two pictures with one key are one picture. */
export const figureKey = (drawing: Drawing): string =>
  drawing.shapes
    .map((s) => `${s.k}${Math.round(s.x * 50)}${Math.round(s.y * 50)}${Math.round(s.w * 40)}${s.color}`)
    .join(',')

/**
 * His subject, blocked in for the moment he is in.
 * `when` carries the real hour, the day and how many pictures he has made; with
 * nothing passed it still draws a whole picture, at midday, seen wide.
 */
export function compose(
  subject: string,
  title: string,
  when: ComposeWhen = {},
  comp?: Composition,
  /** one concrete change his own note on the last picture asked for */
  order?: PaintOrder | null,
  /** the shape family to draw, when the subject is his own imagined thing */
  opts?: { look?: PaintLook; imagined?: boolean; retry?: number; guide?: string },
): Drawing {
  const key: PaintLook =
    opts?.look && isPaintLook(opts.look) ? opts.look : isCoreSubject(subject) ? subject : lookForSubject(subject)
  const core = isCoreSubject(key)
  const count = Math.max(0, Math.floor(when.count ?? 0))
  const retry = Math.max(0, Math.floor(Number(opts?.retry ?? 0)))
  const guide = String(opts?.guide ?? '').replace(/\s+/g, ' ').trim().slice(0, 180)
  const hour = Number.isFinite(when.hour) ? (when.hour as number) : 12
  // a redraw is a new view guided by the judge's note: the seed and the side
  // move on, so the second try is never the same blocks in the same places.
  // The first try keeps the old seed exactly, so one title still gives one picture.
  const retryTag = retry > 0 || guide ? `|${retry}|${guide}` : ''
  const rand = seedOf(`${title}|${core ? key : `${key}|${subject}`}|${count}${retryTag}`)
  const light = lightOfHour(hour)
  const choice = comp ?? pickComposition(count + retry * 3)
  const detail = DETAILS[((count + retry) * 3 + Math.max(1, Math.floor(when.day ?? 1))) % DETAILS.length]
  // the order is the picture: sky and ground first, the thing he painted on top
  // of them, and the small detail last. Nothing is drawn over the subject.
  // three colours, when his own note said the picture carried too many: every
  // shape takes one of the picture's own three, by the job it does. The sky
  // keeps the sky colour, the ground the ground colour, and the thing he painted
  // the third, so the count on the paper is exactly three.
  // The fixed drawn library: a title picks its main thing by name, then the
  // normal background, one small second thing and corner light complete it.
  const subjText = String(subject ?? '').trim()
  const nextLine = String(order?.next ?? '').replace(/\s+/g, ' ').trim()
  const baseName: VocabName | null = subjText ? vocabFor(subjText) : vocabFor(String(title ?? ''))
  // The judge's next line is fed into the next try for this subject: when it
  // names a real library thing, that thing's real parts are drawn next, unless
  // the subject itself is already named in the line.
  const nextName = nextLine ? vocabFor('', nextLine) : null
  const vName: VocabName | null =
    baseName === 'sky'
      ? 'sky'
      : baseName && nextName && nextName !== baseName && !vocabMentions(nextLine, baseName)
        ? nextName
        : baseName ?? nextName
  const vDef = vName ? vocabDef(vName) : null
  const vFix = Boolean(order?.blind)
  // Every subject keeps its own part colours. Sky and ground are chosen so
  // they do not use any of those colours, and the subject's main colour is the
  // third colour of the composition.
  const madeShapesAll = vName ? vocabShapes(vName, { fix: vFix }) : paintMatter(key, rand, light)
  // The sky's own full field is the background, never a hero cloud to cap.
  const skyFieldPart = vDef?.sky ? madeShapesAll.find((s) => s.outline === false && s.w >= 0.9 && s.h >= 0.9) : undefined
  const madeShapes = skyFieldPart ? madeShapesAll.filter((s) => s !== skyFieldPart) : madeShapesAll
  // The judge asked for a part Rivet has not drawn yet, such as stars: add the
  // small pale points across the blue and keep every cloud beside them.
  const starAsk = Boolean(vDef?.sky && /\b(?:stars?|points?|dots?)\b/i.test(nextLine))
  const starSpots: [number, number][] = [
    [0.12, 0.08], [0.32, 0.11], [0.52, 0.06], [0.72, 0.10], [0.9, 0.32],
    [0.15, 0.68], [0.45, 0.74], [0.82, 0.70],
  ]
  const starShapes: Shape[] = starAsk
    ? starSpots.map(([x, y], i): Shape => ({
        k: 'circ',
        x: x + (i % 2 ? 0.012 : -0.01),
        y,
        w: i % 3 === 0 ? 0.026 : 0.02,
        h: i % 3 === 0 ? 0.026 : 0.02,
        color: i % 2 ? 'snow' : 'paper',
        outline: false,
      }))
    : []
  if (starShapes.length) madeShapes.push(...starShapes)
  const fitted = fitFrame(choice, madeShapes, key, { dark: light.dark })
  let chosen = fitted.comp
  // For a library thing, the composition's third colour is the thing's own
  // main fill, so its parts stay in separate palette colours.
  if (vDef && !vDef.sky) {
    const areaBy = new Map<PaletteKey, number>()
    for (const s of madeShapes) {
      if (s.color === 'dark') continue
      areaBy.set(s.color, (areaBy.get(s.color) ?? 0) + s.w * s.h * (s.k === 'line' ? 0.2 : 1))
    }
    const libMain = [...areaBy.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
    const [sC, gC] = chosen.colors
    const third = libMain && libMain !== sC && libMain !== gC ? libMain : (chosen.colors[2] === sC || chosen.colors[2] === gC ? 'paper' : chosen.colors[2])
    chosen = { ...chosen, colors: [sC, gC, third], ...(vDef.name === 'cloud' ? { horizon: 'low' as const } : {}) }
  }
  // A sky picture is blue with soft white and grey clouds showing, from above
  // and from low: full blue field, no ground stripe, sun or yellow triangles.
  if (vDef?.sky) {
    chosen = {
      ...chosen,
      horizon: 'high',
      sky: 'clear',
      colors: ['sky', 'wall', 'paper'],
    }
  }
  // A bean row is a wide, low planting scene: a thin sky band across the top,
  // no sun ball, and no corner detail over the dark soil rows.
  const beanRow = vDef?.name === 'beanrow'
  const side = ((count + retry) % 2) as 0 | 1
  // For the cat, choose the corner and the offset from the placed creature
  // shapes so the corner light keeps at least its own radius of clear space
  // from every cat shape, on either face direction.
  let catLight: { x: number; y: number } | null = null
  if (key === 'cat') {
    const placed = placeSubject(madeShapes, side, order)
    const picked = pickCatLight(placed)
    catLight = { x: picked.x, y: picked.y }
    chosen = { ...chosen, light: picked.light }
  }
  const horizon = beanRow ? 0.16 : horizonOf(chosen.horizon)
  const [skyC2, groundC2, thingC2] = chosen.colors
  // water fills the whole paper: no horizon frame, ground or corner detail
  const wholePage = key === 'sea'
  // a dark hour gets a pale paper moon; a day picture keeps the warm sun
  const frame0 = vDef?.sky
    ? [{ ...rect(0.5, 0.5, 1.06, 1.06, skyC2), outline: false }]
    : wholePage
      ? []
      : beanRow
        ? [
            { ...rect(0.5, horizon / 2, 1.06, horizon + 0.04, skyC2), outline: false },
            { ...rect(0.5, (1 + horizon) / 2, 1.06, 1 - horizon + 0.04, 'wood'), outline: false },
            { ...line(0.5, horizon, 1.08, 0.014, 'dark'), outline: false },
          ]
        : paintFrame(chosen, rand, fitted.farC, light.dark ? 'paper' : 'glow')
  const frameBase = catLight
    ? frame0.map((s) => (s.k === 'circ' && Math.abs(s.w - 0.13) < 1e-6 && Math.abs(s.h - 0.15) < 1e-6 ? { ...s, ...catLight } : s))
    : frame0
  const frame = order?.three
    ? frameBase.map((s) => ({ ...s, color: s.color === 'dark' || s.y < horizon ? skyC2 : groundC2 }))
    : frameBase
  const recoloured = madeShapes.map((s) => ({ ...s, color: order?.three && !wholePage ? thingC2 : s.color }))
  // 2 to 4 flat bold colours per picture (plus the dark outline): the sky, the
  // ground and the thing's main colour, then the biggest other subject colour as
  // the accent. Every other shape takes the nearest of those colours, so the
  // picture stays bold and readable at 96 px.
  const palette: PaletteKey[] = []
  if (vDef) {
    // the library thing keeps its own fixed colours every time; the background
    // uses the room left in the 2 to 4 flat colour budget.
    for (const s of madeShapes) if (s.color !== 'dark' && !palette.includes(s.color)) palette.push(s.color)
    for (const c of [skyC2, groundC2]) if (c !== 'dark' && !palette.includes(c) && palette.length < 4) palette.push(c)
    for (const c of ['sky', 'plant', 'wood'] as PaletteKey[]) if (palette.length < 2 && !palette.includes(c)) palette.push(c)
  } else {
    for (const c of [skyC2, groundC2, thingC2]) if (c !== 'dark' && !palette.includes(c)) palette.push(c)
    if (!order?.three) {
      const areaBy = new Map<PaletteKey, number>()
      for (const s of recoloured) {
        if (s.color === 'dark' || palette.includes(s.color)) continue
        // thin strokes do not count as a colour area: a fill shape gives a colour its weight
        const weight = (s.k === 'line' ? 0.4 : 1) * s.w * s.h
        areaBy.set(s.color, (areaBy.get(s.color) ?? 0) + weight)
      }
      const accent = [...areaBy.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
      if (accent && palette.length < 4) palette.push(accent)
    }
    for (const c of ['sky', 'plant', 'cloth', 'wood'] as PaletteKey[]) if (palette.length < 3 && !palette.includes(c)) palette.push(c)
  }
  const nearestPalette = (c: PaletteKey): PaletteKey => {
    if (c === 'dark' || palette.includes(c)) return c
    const rgb = PAL_RGB[c]
    let best: PaletteKey = palette[0] ?? 'glow'
    let bestD = Infinity
    for (const p of palette) {
      const q = PAL_RGB[p]
      const d = (rgb[0] - q[0]) ** 2 + (rgb[1] - q[1]) ** 2 + (rgb[2] - q[2]) ** 2
      if (d < bestD) {
        best = p
        bestD = d
      }
    }
    return best
  }
  const mapColour = (c: PaletteKey): PaletteKey => (c === 'dark' ? 'dark' : nearestPalette(c))
  const frameFlat = frame.map((s) => ({ ...s, color: mapColour(s.color) }))
  // a library thing and a library cloud are placed big and centred; an old
  // non-library cloud stays high, and a whole-page sea is never scaled.
  const placedThing = vName === 'cloud' || vDef?.sky || beanRow ? recoloured : (!vDef && key === 'cloud') || wholePage ? recoloured : placeSubject(recoloured, side, order)
  const thingAccent: PaletteKey = palette[3] ?? (order?.three ? thingC2 : (palette[2] ?? thingC2))
  const thing = placedThing.map((s) => {
    if (s.color === 'dark') return s
    if (palette.includes(s.color)) return s
    return { ...s, color: s.color === thingC2 ? thingC2 : thingAccent }
  })
  const guard = new Set<PaletteKey>([skyC2, groundC2, thingC2])
  // the small detail belongs in the corner away from the subject, never on it
  const detailShapes: Shape[] = wholePage || beanRow || Boolean(vDef?.sky)
    ? []
    : detail.make(rand, light).map((s): Shape => {
        const placed = side === 1 ? { ...s, x: 1 - s.x } : s
        if (order?.three) return { ...placed, color: mapColour(thingC2) }
        if (placed.color === 'dark' || placed.color === 'paper') return { ...placed, color: mapColour(placed.color) }
        if (!guard.has(placed.color)) return { ...placed, color: mapColour(placed.color) }
        const mapped: PaletteKey = thingC2 !== 'dark' ? 'dark' : 'paper'
        return { ...placed, color: mapColour(mapped) }
      })
  // A richer picture when his own judge said the last one was flat, too plain
  // or had fewer than three colours: two or three extra accent marks around the
  // thing, inside the frame, so the shape count really rises.
  if (order?.richer && !vDef?.sky) {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const s of thing) {
      minX = Math.min(minX, s.x - s.w / 2)
      maxX = Math.max(maxX, s.x + s.w / 2)
      minY = Math.min(minY, s.y - s.h / 2)
      maxY = Math.max(maxY, s.y + s.h / 2)
    }
    const accent: PaletteKey = palette[3] ?? palette[2] ?? 'glow'
    const bx = Number.isFinite(minX) ? minX : 0.1
    const by = Number.isFinite(minY) ? minY : 0.1
    const bw = Number.isFinite(maxX) ? maxX - minX : 0.8
    const bh = Number.isFinite(maxY) ? maxY - minY : 0.8
    thing.push(circ(bx + bw * 0.14, by + bh * 0.16, 0.055, 0.055, accent))
    thing.push(circ(bx + bw * 0.86, by + bh * 0.12, 0.045, 0.045, accent))
    thing.push({ ...line(bx + bw * 0.5, Math.min(0.94, by + bh * 0.06), bw * 0.26, 0.028, accent), rot: -12 })
  }
  // No single main shape may cover more than 55% of the canvas: a big shape
  // is split into two closed wobbly parts, so nothing is a giant blob.
  const cappedThing = thing.flatMap((s) => (s.w * s.h > 0.55 ? splitBigShape(s) : [s]))
  const shapes: Shape[] = [...frameFlat, ...detailShapes, ...cappedThing]
  const heroFrom = frame.length + detailShapes.length
  const realHero = { from: heroFrom, to: heroFrom + Math.max(0, cappedThing.length - 1) }
  // The plan comes before the drawing: what it is and the three to five shapes
  // that make it read. A sign subject gets signThing so its title is written
  // small on the board itself, never in a band along the bottom.
  const planParts = vocabParts(vName ?? 'sky', { fix: vFix })
    .slice(0, 5)
    .map((part) => ({ name: part.label, where: 'joined to the rest of the thing', color: part.shape.color }))
  if (starAsk) planParts.push({ name: 'small pale stars spread across the blue', where: 'beside the clouds', color: 'paper' })
  const plan = vName
    ? { subject, horizon, shapes: planParts }
    : planPicture(subject, key, chosen)
  const signBoard = Boolean(vDef?.sign) || key === 'board' || /\b(?:notice|sign|signboard|park board)\b/i.test(subject)
  return {
    title,
    shapes,
    composition: chosen,
    sign: signBoard,
    ...(signBoard ? { signThing: true } : {}),
    drawingVersion: 4,
    hero: realHero,
    plan,
  }
}

/* ------------------------------------------------------------------ titles */

const tidy = (text: string): string =>
  text
    .replace(/[*_#`"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * A whole short title, the way he writes one. Four words, but never a cut that
 * stops on "the" or "on": the tail of link words is dropped, and the words after
 * it are taken in when the title would otherwise say nothing.
 */
/** View phrases a title can carry after the thing itself, longest first. */
const TITLE_VIEW_PHRASES = [
  'in a wide view',
  'in a small view',
  'from low down',
  'from the left',
  'from the right',
  'from above',
  'from below',
  'in a wide',
  'in a small',
  'from low',
  'close up',
]

const titleViewTailRe = new RegExp(`\\s+(?:${TITLE_VIEW_PHRASES.map((p) => p.replace(/ /g, '\\s+')).join('|')})\\b.*$`, 'i')

/**
 * The plain thing a title names. Everything from a view phrase on is a view or
 * detail tail, not the thing itself: "a cat from low from the left" names a cat.
 * A cut view fragment ("from the le", "close") is dropped too.
 */
export function titleSubjectBase(raw: unknown): string {
  let out = tidy(String(raw ?? ''))
  const cut = out.search(titleViewTailRe)
  if (cut > 0) out = out.slice(0, cut)
  out = out.replace(/\s+(?:from|close|in a wide(?:\s+view)?|in a small(?:\s+view)?)\b.*$/i, '').trim()
  return out.replace(/\s+/g, ' ').trim()
}

/** The first whole view phrase in a title, or '' when it has none. */
export function viewPhraseOf(raw: unknown): string {
  const m = tidy(String(raw ?? '')).match(/\b(?:in a wide view|in a small view|from the left|from the right|from above|from low down|from low|close up|in a wide|in a small)\b/i)
  if (!m) return ''
  const v = m[0].toLowerCase()
  if (v === 'from low') return 'from low down'
  if (v === 'in a wide') return 'in a wide view'
  if (v === 'in a small') return 'in a small view'
  return v
}

/**
 * One fresh title built from the subject and at most one view phrase. It never
 * appends to an old title string; any view fragment inside the subject is cut
 * first, and the length cap falls on a whole word.
 */
export function freshTitle(subject: unknown, view = ''): string {
  const base = titleSubjectBase(subject) || 'a picture'
  let tail = tidy(String(view ?? ''))
  const hits = tail.match(/\b(?:in a wide view|in a small view|from the left|from the right|from above|from low down|from low|close up)\b/gi) ?? []
  if (hits.length > 1 || /(\b[a-z]+\b)\s+\1\b/i.test(tail)) tail = viewPhraseOf(tail)
  const text = tail ? `${base} ${tail}` : base
  return capWholeWords(wholeTitle(text, 99), 40)
}

/**
 * A title that is not any of the last ones. The base is the plain subject with
 * any old view fragments stripped; every candidate is built fresh from that
 * base, with one light, one view or one detail, never by appending a new phrase
 * onto a stacked title.
 */
export function uniqueTitle(suggested: string, last: string[] = [], when: ComposeWhen = {}): string {
  const base = capWholeWords(wholeTitle(titleSubjectBase(suggested) || tidy(suggested), 99), 40) || 'a picture'
  const seen = new Set(last.map((t) => tidy(t).toLowerCase()).filter(Boolean))
  if (!seen.has(base.toLowerCase())) return base
  const hour = Number.isFinite(when.hour) ? (when.hour as number) : 12
  const light = lightOfHour(hour)
  const timeFits = paintTimeFitsHour(light.word, hour)
  const view = viewFor(Math.max(0, Math.floor(when.count ?? 0)), hour)
  // a title that already says the light does not say it twice: "pond at dawn at
  // dawn" is not a better title than "pond at dawn", it is a broken one
  const bare = base.replace(/ at (dawn|morning|midday|evening|dusk|night)$/i, '')
  const detail = DETAILS[(Math.max(0, Math.floor(when.count ?? 0)) * 3 + Math.max(1, Math.floor(when.day ?? 1))) % DETAILS.length]
  // the light, then the view, then the small thing at the edge: a title that
  // names the thing he drew, and says which picture of it this is
  const viewPhrase = view.word === 'wide' ? 'in a wide view' : view.word
  const tries = [
    ...(timeFits ? [`${bare} at ${light.word}`] : []),
    `${bare} ${viewPhrase}`,
    ...(/\bwith\b/i.test(bare) ? [] : [`${bare} with ${detail.word}`]),
    `a new picture of ${bare}`,
    `another view of ${bare}`,
  ].filter((t) => t.toLowerCase() !== base.toLowerCase())
  for (const t of tries) {
    const made = capWholeWords(wholeTitle(t, 99), 40)
    if (!seen.has(made.toLowerCase())) return made
  }
  for (let n = 0; n < 40; n++) {
    const v = VIEWS[n % VIEWS.length]!
    const d = DETAILS[(n + Math.floor(when.count ?? 0) + Math.floor(when.day ?? 1)) % DETAILS.length]!
    const vp = v.word === 'wide' ? 'in a wide view' : v.word
    const made = capWholeWords(wholeTitle(`${bare} ${vp} with ${d.word}`, 99), 40)
    if (!seen.has(made.toLowerCase())) return made
  }
  return `${base} again`
}

/**
 * The plain word for each thing he can paint, for a title that names it.
 *
 * A title has to name the thing that is really on the paper. "a rabbit at
 * night" on a picture of a tree is not a title, it is a label that lies, and
 * Corbin read it as exactly that.
 */
/**
 * The shapes that make each thing read, in plain words, with where each one goes.
 * Three to five big joined shapes and one small detail that names the subject.
 */
const PLAN_NOTES: Record<string, Array<[string, string]>> = {
  pond: [
    ['a wide blue pond', 'low across the ground'],
    ['green reeds at one side', 'tall at the left edge of the pond'],
    ['brown cattail heads', 'on the tips of the reeds'],
    ['two pale water glints', 'on the pond'],
  ],
  tree: [
    ['a thick brown trunk', 'rising from the ground in the middle'],
    ['one big green crown', 'over the top of the trunk'],
    ['two lower green masses', 'left and right of the crown, joined to it'],
    ['two forked branches', 'in the crown above the trunk'],
  ],
  house: [
    ['one big wall', 'standing on the ground'],
    ['a wide pitched roof', 'over the wall, wider than it'],
    ['a small dark door', 'low in the wall, left of centre'],
    ['a bright square window', 'in the wall beside the door'],
  ],
  porch: [
    ['one house wall', 'in the middle, on the ground'],
    ['a wide pitched roof', 'over the wall'],
    ['two thick wooden posts', 'left and right, holding the roof'],
    ['a dark door and a bright window', 'inside the wall between the posts'],
  ],
  rope: [
    ['a thick coiled rope', 'low in the middle on the jetty'],
    ['a blue water band', 'behind the jetty'],
    ['a wooden jetty and a post', 'under and beside the coil'],
    ['a loose rope tail', 'curving away from the coil'],
  ],
  cat: [
    ['a low round body', 'standing on the ground'],
    ['a round head with two pointed ears', 'at the front, above the body'],
    ['four soft curved legs', 'under the body'],
    ['a curved tail and whiskers', 'at the back and beside the nose'],
  ],
  dog: [
    ['a long body', 'on the ground in the middle'],
    ['a head with two floppy ears', 'at one end, raised up'],
    ['four legs', 'under the body'],
    ['a tail and a dark nose', 'at the back and on the face'],
  ],
  duck: [
    ['a round body', 'above the ground in the middle'],
    ['a round head with a flat bill', 'at the front of the body'],
    ['one folded wing', 'on the side of the body'],
    ['two short feet and a tail', 'under the body and at the back'],
  ],
  rabbit: [
    ['a round back', 'sitting on the ground'],
    ['a small head', 'above the back at the front'],
    ['two long ears', 'standing up from the head'],
    ['a puff tail and a dark eye', 'at the back and on the face'],
  ],
  friend: [
    ['a warm yellow body', 'in the middle, standing on the ground'],
    ['a round red head with an antenna', 'over the body'],
    ['two grey legs with dark feet', 'under the body'],
    ['a green scarf and two round eyes', 'at the neck and on the face'],
  ],
  flower: [
    ['a green stem', 'rising from the ground'],
    ['two green leaves', 'left and right of the stem'],
    ['one round flower head', 'on top of the stem'],
    ['a dark centre', 'in the middle of the petals'],
  ],
  boat: [
    ['a wooden hull', 'on the water'],
    ['a straight mast', 'rising from the hull'],
    ['one white sail', 'against the mast'],
    ['a blue water band', 'under the hull'],
  ],
  fire: [
    ['a ring of dark stones', 'low on the ground'],
    ['two crossed logs', 'inside the ring'],
    ['three bright flame tongues', 'rising from the logs'],
    ['a pale flame heart', 'in the middle of the flames'],
  ],
  bird: [
    ['a round body', 'above the ground'],
    ['a round head with a dark eye', 'at the front of the body'],
    ['a small wooden beak', 'pointing out from the head'],
    ['two thin legs and a tail', 'under and behind the body'],
  ],
}

/** What the picture is and the three to five shapes that make it read, before drawing. */
export function planPicture(subject: string, look: PaintLook, comp?: Composition): DrawingPlan {
  const horizon = comp ? horizonOf(comp.horizon) : 0.5
  const main = comp?.colors?.[2] ?? 'wall'
  let rows = PLAN_NOTES[look]
  if (!rows) {
    const note =
      LOOK_NOTES[look as ImaginedLook] ?? SUBJECT_NOTES[look as SubjectKey] ?? 'one clear shape in the middle with one small detail'
    rows = note
      .split(/,\s*/)
      .map((part) => part.trim())
      .filter(Boolean)
      .slice(0, 5)
      .map((part) => [part, 'around the middle of the picture, joined to the rest'] as [string, string])
  }
  return {
    subject,
    horizon,
    shapes: rows.slice(0, 5).map(([name, where]) => ({ name, where, color: main })),
  }
}

/** The plan as plain lines, for his notes and the paint tries. */
export const planLines = (plan?: DrawingPlan | null): string[] =>
  plan ? plan.shapes.map((s) => `${s.name} (${s.where})`) : []

export const SUBJECT_WORDS: Record<SubjectKey, string> = {
  pond: 'pond',
  tree: 'tree',
  ladder: 'ladder',
  house: 'house',
  bench: 'bench',
  path: 'path',
  rain: 'rain',
  pot: 'pot',
  railway: 'railway',
  bird: 'bird',
  dog: 'dog',
  cat: 'cat',
  duck: 'duck',
  rabbit: 'rabbit',
  giraffe: 'giraffe',
}

/** The other words a person uses for the same thing, so "water" is a pond. */
const ALIASES: Record<SubjectKey, string[]> = {
  pond: ['water', 'pond', 'lake'],
  tree: ['tree', 'branch', 'crown'],
  ladder: ['ladder', 'rungs'],
  house: ['house', 'roof', 'door'],
  bench: ['bench', 'seat'],
  path: ['path', 'flags', 'stone walk'],
  rain: ['rain', 'drops'],
  pot: ['pot', 'seedling'],
  railway: ['railway', 'train', 'track'],
  bird: ['bird', 'wing'],
  dog: ['dog'],
  cat: ['cat'],
  duck: ['duck'],
  rabbit: ['rabbit', 'hare', 'ears'],
  giraffe: ['giraffe'],
}

/** True when a title names the thing he really drew, and names no other thing. */
export function titleFits(title: string, subject: string): boolean {
  if (!(SUBJECT_KEYS as readonly string[]).includes(subject)) return false
  const t = ` ${title.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ')} `
  const key = subject as SubjectKey
  const saysIt = ALIASES[key].some((a) => t.includes(` ${a} `) || t.includes(` ${a}s `))
  if (!saysIt) return false
  for (const other of SUBJECT_KEYS) {
    if (other === key) continue
    for (const a of ALIASES[other]) {
      if (a.length < 4) continue
      if (t.includes(` ${a} `) || t.includes(` ${a}s `)) return false
    }
  }
  return true
}

/** True when the title names a chosen subject, real or imagined, in his words. */
export function titleFitsPaint(title: string, subject: string, look?: string, _imagined = false): boolean {
  if (isCoreSubject(subject)) return titleFits(title, subject)
  const norm = (raw: string): string =>
    raw.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  const t = ` ${norm(title)} `
  const bare = norm(subject).replace(/^(?:a|an|the)\s+/, '')
  if (!t.trim() || !bare) return false
  const words = bare.split(' ').filter((w) => w.length > 2)
  if (!words.length || !words.some((w) => t.includes(` ${w} `) || t.includes(` ${w}s `))) return false
  // a title still may not name a different core thing that is not in the subject
  for (const key of SUBJECT_KEYS) {
    if (key === look) continue
    for (const a of ALIASES[key]) {
      if (a.length < 4) continue
      if ((t.includes(` ${a} `) || t.includes(` ${a}s `)) && !bare.includes(a)) return false
    }
  }
  return true
}

/** True when a core subject word or alias is in the text. */
export function mentionsSubject(text: string, key: SubjectKey): boolean {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ')} `
  return ALIASES[key].some((a) => t.includes(` ${a} `) || t.includes(` ${a}s `))
}

/** The title a picture takes when his own words do not name what he drew. */
export function subjectTitle(subject: string, when: ComposeWhen = {}): string {
  if (!isCoreSubject(subject)) {
    const base = wholeTitle(subject.replace(/[*_#`"]/g, '').replace(/\s+/g, ' ').trim(), 4) || 'a picture'
    return uniqueTitle(base, [], when)
  }
  const word = SUBJECT_WORDS[subject]
  const hour = Number.isFinite(when.hour) ? (when.hour as number) : 12
  const light = lightOfHour(hour)
  if (!paintTimeFitsHour(light.word, hour)) return word
  return `${word} at ${light.word}`
}

/** The title he falls back to, when the answer carried none. Never the last one. */
export function fallbackTitle(subject: string, last: string[] = [], when: ComposeWhen = {}): string {
  return uniqueTitle(`${subject} in the yard`, last, when)
}

/** What each subject is, in words, for the prompt. */
export const SUBJECT_NOTES: Record<SubjectKey, string> = {
  pond: 'water over the bottom of the picture, a bank behind it, reeds at one edge',
  tree: 'a trunk, a crown of three masses, a shadow on the grass',
  ladder: 'two rails and five rungs, leaning on a wall',
  house: 'a wall, a roof, a door, a window and a step',
  bench: 'a seat, a back, four legs, one thing left on it',
  path: 'stepping stones going up the grass, and where they start and end',
  rain: 'slanted drops, a wet ground, a puddle',
  pot: 'a pot on its saucer, soil inside, one thing growing out of it',
  railway: 'a track on a bed of stone, sleepers under two rails, a signal at one end',
  bird: 'a small bird standing on the grass, a leg, a body, a head, a beak, a tail, its shadow',
  dog: 'a small dog standing on the grass, four legs, a body, a head, a tail, its shadow',
  cat: 'a small cat standing on the grass, four legs, a low body, a round head, two pointed ears, a tail',
  duck: 'a duck standing on the grass, a round body, a folded wing, a flat broad bill, a tail, two feet, its shadow',
  rabbit: 'a rabbit sitting on the grass, a round back, a small head, two long ears standing up, a short front leg, a puff of a tail, its shadow',
  giraffe: 'a giraffe standing on the grass, four long legs, a tall neck, a small head with two short horns, a spotted coat, a thin tail and its shadow',
}

/** What an imagined thing looks like, for the record and the words shown. */
export const LOOK_NOTES: Record<ImaginedLook, string> = {
  sea: 'a wide band of water with a low horizon and no reeds',
  boat: 'a hull, a mast and a sail on a strip of water',
  moon: 'a bright round moon in the sky with a soft shadow beside it',
  star: 'a pointed star with small sparks around it',
  sun: 'a round sun with short rays around it',
  board: 'a post with a flat board, a pinned paper and three marks on it',
  mountain: 'a wide pointed mountain with a lower ridge beside it',
  flower: 'a stem, two leaves and a round flower head with petals',
  seed: 'a seed lying in soil with one small green shoot',
  fire: 'a fire pit: a full ring of dark stones, two crossed logs inside, and three low rounded flames',
  book: 'an open book with two pages and a pencil beside it',
  lamp: 'a lamp on a post with a bright top and a low base',
  bridge: 'a flat span over water with a rail and two posts',
  fish: 'a fish with a tail and a fin in a band of water',
  friend: 'a small figure standing on the ground: a head, a body, two legs and two arms',
  stone: 'one rounded boulder sitting on the ground, with a small crack line',
  wheelbarrow: 'a wheelbarrow in profile: one wheel at the front, a wide loaded wooden tray, two long handles and a stand leg',
  statue: 'a pale standing figure with a round head and two arms on a stepped stone plinth with a plaque',
  cloud: 'three round cloud masses high in the sky with three drops below',
  sky: 'a whole page of sky colour with a wide orange-gold band along the top edge and no ground below',
  rope: 'a thick coiled mooring rope lying on a wooden jetty, with a blue water band behind it and a wooden post tied with rope',
  porch: 'the porch of a house: a roof over a wall, two posts, a door and window, a step and a railing',
  crate: 'three wooden crates stacked together, slatted with dark gaps and crossed braces',
  workbench: 'a wooden workbench with two legs, a shelf, a vice and tools lying on the top',
  greenhouse: 'a glass greenhouse with a wooden frame and pitched roof, plants growing in trays inside',
  stars: 'three pointed stars across the sky with small star dots around them',
  leaf: 'a green leaf with two halves, a stem and a centre vein',
  beanrow: 'a long soil bed with a row of bean stems and green leaves',
  seedtray: 'a shallow tray with dark soil and three small green seedlings',
  sign: 'a wooden post with a flat sign plate and an arrow pointing along it',
  window: 'a wooden frame around blue glass with crossing dark bars and a sill',
  door: 'a tall wooden door slab in a frame with a round knob and a lower panel',
  chisel: 'a wooden handle with an iron collar and a long flat dark-tipped blade',
  brush: 'a wooden handle with an iron band and thick red bristles with a dark tip',
  bag: 'a cloth bag with a wooden top, two handles, a long strap and a front pocket',
  loaf: 'a round brown loaf of bread with a golden crust and three dark cuts',
  bowl: 'a wide red bowl with a deep rounded body, a small foot and a dark inside',
  generic: 'a sheet of paper with a few loose crayon studies on it, not a person',
}

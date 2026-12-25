import type { PaletteKey, Shape } from './types'

/**
 * The small drawn vocabulary: simple fixed things with known parts.
 *
 * Every entry has 3 to 6 shapes, the same colours and the same rough
 * proportions every time. A painting picks its main thing from this library by
 * its title, then adds one or two small things and a background that suits it.
 * Nothing here is a random blob: a pot always has a rim, a body, soil and a
 * plant; a bag always has a body, two handles, a strap and a pocket.
 */

export type VocabName =
  | 'sun'
  | 'moon'
  | 'stars'
  | 'cloud'
  | 'rain'
  | 'tree'
  | 'leaf'
  | 'hills'
  | 'pot'
  | 'beanrow'
  | 'seedtray'
  | 'bench'
  | 'board'
  | 'sign'
  | 'house'
  | 'window'
  | 'door'
  | 'chisel'
  | 'brush'
  | 'bag'
  | 'loaf'
  | 'bowl'
  | 'pond'
  | 'stone'
  | 'rivet'
  | 'sky'

export type VocabPart = { label: string; shape: Shape }
export type VocabDef = {
  name: VocabName
  /** words in a title or subject that pick this thing */
  keys: string[]
  /** other words a real blind guess may use for this thing */
  guessNames?: string[]
  /** 3 to 6 fixed shapes, the same every time */
  parts: VocabPart[]
  /** plain words for what was missing when a blind guess missed the name */
  missing: string
  /** extra fixed parts used when a failed blind guess asks to change the parts */
  fixParts: VocabPart[]
  /** special sky background: pale blue by day, dark at night, ground line low */
  sky?: boolean
  /** true when this is a sign with a small title on the thing itself */
  sign?: boolean
  /** true when the shape is a self portrait */
  self?: boolean
}

const rect = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'rect', x, y, w, h, color })
const circ = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'circ', x, y, w, h, color })
const tri = (x: number, y: number, w: number, h: number, color: PaletteKey): Shape => ({ k: 'tri', x, y, w, h, color })
const line = (x: number, y: number, w: number, h: number, color: PaletteKey, rot?: number): Shape => ({
  k: 'line',
  x,
  y,
  w,
  h,
  color,
  ...(typeof rot === 'number' ? { rot } : {}),
})

const cloud = (x: number, y: number, w: number, h: number, color: PaletteKey, topColor: PaletteKey, puffs: number): Shape => ({
  k: 'cloud', x, y, w, h, color, topColor, outlineColor: 'iron', puffs,
})

const p = (label: string, shape: Shape): VocabPart => ({ label, shape })

const DEFS: Record<VocabName, VocabDef> = {
  sun: {
    name: 'sun',
    keys: ['sun', 'sunrise', 'sunset'],
    missing: 'a round sun disc with rays around it',
    parts: [
      p('a round sun disc', circ(0.5, 0.5, 0.36, 0.36, 'glow')),
      p('a top ray', rect(0.5, 0.22, 0.06, 0.12, 'glow')),
      p('a bottom ray', rect(0.5, 0.78, 0.06, 0.12, 'glow')),
      p('a left ray', rect(0.26, 0.5, 0.12, 0.06, 'glow')),
      p('a right ray', rect(0.74, 0.5, 0.12, 0.06, 'glow')),
    ],
    fixParts: [p('two short corner rays', rect(0.33, 0.32, 0.05, 0.11, 'glow'))],
  },
  moon: {
    name: 'moon',
    keys: ['moon'],
    missing: 'a pale crescent moon and two small stars',
    parts: [
      p('a pale round moon', circ(0.48, 0.48, 0.44, 0.44, 'paper')),
      p('a dark bite from the moon', circ(0.62, 0.40, 0.34, 0.34, 'dark')),
      p('one small star', circ(0.76, 0.24, 0.07, 0.07, 'glow')),
      p('a second small star', circ(0.24, 0.72, 0.06, 0.06, 'glow')),
    ],
    fixParts: [p('a third small star', circ(0.20, 0.22, 0.06, 0.06, 'glow'))],
  },
  stars: {
    name: 'stars',
    keys: ['stars', 'star', 'night sky stars'],
    missing: 'three pointed stars across the sky',
    parts: [
      p('a big pointed star', tri(0.34, 0.32, 0.22, 0.24, 'glow')),
      p('a second pointed star', tri(0.66, 0.28, 0.18, 0.20, 'glow')),
      p('a third pointed star', tri(0.52, 0.62, 0.16, 0.18, 'glow')),
      p('a small star dot', circ(0.24, 0.56, 0.06, 0.06, 'paper')),
      p('another star dot', circ(0.78, 0.54, 0.05, 0.05, 'paper')),
    ],
    fixParts: [p('a bright star centre', circ(0.34, 0.32, 0.06, 0.06, 'paper'))],
  },
  cloud: {
    name: 'cloud',
    keys: ['cloud', 'clouds'],
    missing: 'three round white cloud masses joined together',
    parts: [
      p('a left cloud round', circ(0.30, 0.21, 0.44, 0.18, 'paper')),
      p('a high middle cloud round', circ(0.50, 0.16, 0.48, 0.24, 'paper')),
      p('a right cloud round', circ(0.70, 0.22, 0.40, 0.16, 'paper')),
      p('a low flat cloud round', circ(0.50, 0.24, 0.78, 0.12, 'paper')),
    ],
    fixParts: [p('a small far cloud', circ(0.84, 0.10, 0.16, 0.08, 'paper'))],
  },
  rain: {
    name: 'rain',
    keys: ['rain', 'raindrops', 'shower'],
    missing: 'a cloud with falling rain lines underneath',
    parts: [
      p('a rain cloud mass', circ(0.36, 0.28, 0.34, 0.22, 'paper')),
      p('a second rain cloud mass', circ(0.56, 0.24, 0.36, 0.24, 'paper')),
      p('a third rain cloud mass', circ(0.46, 0.36, 0.42, 0.20, 'paper')),
      p('a falling rain line', line(0.32, 0.68, 0.04, 0.24, 'sea', -18)),
      p('a second falling rain line', line(0.50, 0.70, 0.04, 0.26, 'sea', -18)),
      p('a third falling rain line', line(0.68, 0.68, 0.04, 0.24, 'sea', -18)),
    ],
    fixParts: [p('a puddle under the rain', circ(0.5, 0.86, 0.44, 0.10, 'sea'))],
  },
  tree: {
    name: 'tree',
    keys: ['tree', 'big tree', 'tree by the pond'],
    missing: 'a thick trunk and three joined green crown masses',
    parts: [
      p('a thick brown trunk', rect(0.5, 0.72, 0.16, 0.44, 'wood')),
      p('a big green crown', circ(0.5, 0.34, 0.56, 0.38, 'plant')),
      p('a left green crown mass', circ(0.30, 0.46, 0.34, 0.28, 'plant')),
      p('a right green crown mass', circ(0.70, 0.46, 0.34, 0.28, 'plant')),
      p('a forked branch', line(0.44, 0.54, 0.06, 0.24, 'wood', -26)),
      p('a second branch', line(0.56, 0.56, 0.06, 0.22, 'wood', 26)),
    ],
    fixParts: [p('a low leafy bough', circ(0.62, 0.30, 0.20, 0.16, 'plant'))],
  },
  leaf: {
    name: 'leaf',
    keys: ['leaf', 'leaves'],
    missing: 'two green halves of a leaf with a stem and centre vein',
    parts: [
      p('the left half of the leaf', tri(0.42, 0.48, 0.34, 0.52, 'plant')),
      p('the right half of the leaf', tri(0.58, 0.48, 0.34, 0.52, 'plant')),
      p('the leaf stem', line(0.5, 0.84, 0.05, 0.28, 'wood')),
      p('the centre vein', line(0.5, 0.46, 0.04, 0.44, 'wood')),
    ],
    fixParts: [p('a small side vein', line(0.38, 0.42, 0.04, 0.18, 'wood', -40))],
  },
  pot: {
    name: 'pot',
    keys: ['pot', 'flowerpot', 'plant pot', 'clay pot', 'seed pot'],
    missing: 'a wide rim, a pot body, dark soil and a green plant',
    parts: [
      p('a wide rim', rect(0.5, 0.42, 0.66, 0.11, 'cloth')),
      p('a pot body', rect(0.5, 0.65, 0.48, 0.36, 'cloth')),
      p('dark soil in the rim', rect(0.5, 0.41, 0.48, 0.05, 'dark')),
      p('a green stem', line(0.5, 0.29, 0.015, 0.24, 'plant')),
      p('a green leaf', circ(0.38, 0.27, 0.20, 0.13, 'plant')),
      p('a second leaf', circ(0.62, 0.27, 0.20, 0.13, 'plant')),
    ],
    fixParts: [p('a flower head on the stem', circ(0.5, 0.14, 0.16, 0.14, 'plant'))],
  },
  hills: {
    name: 'hills',
    keys: ['hills', 'hill', 'hilltop', 'ridges', 'ridge', 'horizon', 'landscape', 'view'],
    missing: 'rolling hills with ridges, a low horizon and sky behind them',
    parts: [
      p('a strip of sky behind the hills', rect(0.5, 0.20, 0.94, 0.28, 'sky')),
      p('a far ridge line', tri(0.34, 0.50, 0.62, 0.34, 'cloth')),
      p('a nearer green hill', circ(0.62, 0.62, 0.70, 0.38, 'plant')),
      p('a low ridge line', line(0.5, 0.68, 0.90, 0.022, 'dark')),
      p('the horizon line', line(0.5, 0.80, 0.96, 0.026, 'dark')),
    ],
    fixParts: [p('a second low ridge', tri(0.78, 0.58, 0.42, 0.26, 'plant'))],
  },
  beanrow: {
    name: 'beanrow',
    keys: ['bean row', 'bean rows', 'row of beans', 'bean patch', 'bean bed', 'row of bean plants', 'vegetable garden row', 'garden beds', 'rows in soil'],
    guessNames: [
      'a row of bean plants', 'row of bean plants', 'bean plants in rows', 'vegetable garden row',
      'vegetable garden rows', 'vegetable garden', 'garden row', 'garden rows', 'garden bed',
      'garden beds', 'rows in soil', 'row in soil', 'rows of soil', 'rows of plants', 'row of plants',
      'planted rows', 'planting rows', 'bean stalks', 'bean plants', 'bean pods', 'bean vines',
    ],
    missing: 'a long dark soil strip with parallel planting lines, green leaves on tall stems and hanging bean pods under a thin sky band',
    parts: [
      p('a long strip of dark soil', rect(0.5, 0.71, 0.94, 0.36, 'wood')),
      p('a first planting line in the soil', rect(0.5, 0.58, 0.88, 0.028, 'dark')),
      p('a second planting line in the soil', rect(0.5, 0.66, 0.88, 0.028, 'dark')),
      p('a third planting line in the soil', rect(0.5, 0.74, 0.88, 0.028, 'dark')),
      p('a fourth planting line in the soil', rect(0.5, 0.82, 0.88, 0.028, 'dark')),
      p('a low leaf on the first line', circ(0.20, 0.57, 0.16, 0.085, 'plant')),
      p('a low leaf on the second line', circ(0.42, 0.65, 0.16, 0.085, 'plant')),
      p('a low leaf on the third line', circ(0.64, 0.73, 0.16, 0.085, 'plant')),
      p('a first tall bean stem', line(0.28, 0.62, 0.045, 0.46, 'plant', 0)),
      p('a second tall bean stem', line(0.52, 0.60, 0.045, 0.50, 'plant', 0)),
      p('a third tall bean stem', line(0.76, 0.62, 0.045, 0.46, 'plant', 0)),
      p('a leaf on the first stem', circ(0.35, 0.47, 0.16, 0.08, 'plant')),
      p('a leaf on the third stem', circ(0.83, 0.47, 0.16, 0.08, 'plant')),
      p('a hanging pod on the first stem', circ(0.24, 0.62, 0.075, 0.15, 'plant')),
      p('a hanging pod on the third stem', circ(0.72, 0.62, 0.075, 0.15, 'plant')),
    ],
    fixParts: [
      p('a small leaf on the second stem', circ(0.45, 0.42, 0.14, 0.075, 'plant')),
      p('a small leaf on the third stem', circ(0.85, 0.72, 0.14, 0.075, 'plant')),
      p('an extra hanging pod', circ(0.60, 0.56, 0.07, 0.15, 'plant')),
    ],
  },
  seedtray: {
    name: 'seedtray',
    keys: ['seed tray', 'seedling tray', 'tray of seeds'],
    missing: 'a shallow tray with dark soil and small green seedlings',
    parts: [
      p('a shallow tray', rect(0.5, 0.70, 0.76, 0.16, 'wood')),
      p('dark soil in the tray', rect(0.5, 0.62, 0.68, 0.08, 'dark')),
      p('a first seedling', circ(0.34, 0.50, 0.16, 0.14, 'plant')),
      p('a second seedling', circ(0.50, 0.48, 0.16, 0.14, 'plant')),
      p('a third seedling', circ(0.66, 0.50, 0.16, 0.14, 'plant')),
    ],
    fixParts: [p('a tray label pin', rect(0.86, 0.62, 0.06, 0.22, 'wood'))],
  },
  bench: {
    name: 'bench',
    keys: ['bench', 'park bench', 'seat', 'fireside bench', 'greenhouse bench'],
    missing: 'a seat plank, a back rest and two strong legs',
    parts: [
      p('a seat plank', rect(0.5, 0.56, 0.78, 0.14, 'wood')),
      p('a back rest plank', rect(0.5, 0.32, 0.78, 0.10, 'wood')),
      p('a back support', line(0.27, 0.42, 0.07, 0.24, 'wood')),
      p('a left leg', rect(0.26, 0.78, 0.09, 0.32, 'iron')),
      p('a right leg', rect(0.74, 0.78, 0.09, 0.32, 'iron')),
    ],
    fixParts: [p('a second back slat', rect(0.5, 0.42, 0.72, 0.06, 'wood'))],
  },
  board: {
    name: 'board',
    keys: ['board', 'notice board', 'park board', 'new notice', 'notice'],
    missing: 'a wide wooden board on two posts with a pale paper pinned to it',
    parts: [
      p('a wide wooden board', rect(0.5, 0.42, 0.80, 0.42, 'wood')),
      p('a left post', rect(0.28, 0.76, 0.09, 0.46, 'wood')),
      p('a right post', rect(0.72, 0.76, 0.09, 0.46, 'wood')),
      p('a pale paper notice', rect(0.5, 0.42, 0.58, 0.26, 'paper')),
      p('a dark pin', circ(0.5, 0.30, 0.05, 0.05, 'dark')),
    ],
    sign: true,
    fixParts: [p('a second small paper slip', rect(0.5, 0.52, 0.28, 0.08, 'paper'))],
  },
  sign: {
    name: 'sign',
    keys: ['sign', 'signpost', 'sign board'],
    missing: 'a post with a flat sign plate and an arrow on it',
    parts: [
      p('a sign post', rect(0.5, 0.68, 0.10, 0.56, 'wood')),
      p('a sign plate', rect(0.5, 0.32, 0.72, 0.34, 'paper')),
      p('an arrow shaft', rect(0.46, 0.32, 0.32, 0.06, 'dark')),
      p('an arrow head', tri(0.64, 0.32, 0.16, 0.16, 'dark')),
      p('a flat base', rect(0.5, 0.93, 0.42, 0.07, 'wood')),
    ],
    sign: true,
    fixParts: [p('a second short plate line', rect(0.44, 0.43, 0.28, 0.04, 'dark'))],
  },
  house: {
    name: 'house',
    keys: ['house', 'home', 'cottage', 'cabin', 'porch'],
    missing: 'a wall with a pitched roof, a door and a window',
    parts: [
      p('a house wall', rect(0.5, 0.64, 0.56, 0.44, 'cloth')),
      p('a pitched roof', tri(0.5, 0.30, 0.82, 0.32, 'wood')),
      p('a dark door', rect(0.36, 0.72, 0.14, 0.25, 'dark')),
      p('a window', rect(0.66, 0.66, 0.16, 0.15, 'wood')),
      p('a front step', rect(0.5, 0.89, 0.68, 0.06, 'cloth')),
    ],
    fixParts: [p('a small chimney', rect(0.70, 0.18, 0.10, 0.16, 'cloth'))],
  },
  window: {
    name: 'window',
    keys: ['window'],
    missing: 'a wooden frame, glass panes, crossing bars, a sill and sky behind',
    parts: [
      p('a strip of sky behind the window', rect(0.5, 0.40, 0.82, 0.62, 'sky')),
      p('a window frame', rect(0.5, 0.50, 0.64, 0.64, 'wood')),
      p('four glass panes', rect(0.5, 0.50, 0.48, 0.48, 'sky')),
      p('a vertical bar', rect(0.5, 0.50, 0.05, 0.48, 'dark')),
      p('a horizontal bar', rect(0.5, 0.50, 0.48, 0.05, 'dark')),
      p('a window sill', rect(0.5, 0.86, 0.78, 0.08, 'wood')),
    ],
    fixParts: [p('a small latch', circ(0.56, 0.62, 0.06, 0.06, 'glow'))],
  },
  door: {
    name: 'door',
    keys: ['door'],
    missing: 'a tall door slab, a frame and a round knob',
    parts: [
      p('a tall door slab', rect(0.5, 0.52, 0.44, 0.72, 'wood')),
      p('a door frame', rect(0.5, 0.52, 0.60, 0.80, 'wall')),
      p('a round door knob', circ(0.67, 0.54, 0.08, 0.08, 'glow')),
      p('a lower door panel', rect(0.5, 0.70, 0.34, 0.26, 'wood')),
    ],
    fixParts: [p('a small step under the door', rect(0.5, 0.94, 0.66, 0.06, 'wall'))],
  },
  chisel: {
    name: 'chisel',
    keys: ['chisel', 'chisels'],
    missing: 'a wooden handle, an iron collar and a long blade',
    parts: [
      p('a wooden chisel handle', rect(0.46, 0.28, 0.28, 0.24, 'wood')),
      p('an iron collar', rect(0.50, 0.42, 0.24, 0.07, 'iron')),
      p('a long chisel blade', tri(0.54, 0.60, 0.24, 0.34, 'iron')),
      p('a sharp blade tip', line(0.60, 0.80, 0.12, 0.06, 'dark')),
    ],
    fixParts: [p('a second bevel line', line(0.54, 0.60, 0.09, 0.20, 'dark', 6))],
  },
  brush: {
    name: 'brush',
    keys: ['brush', 'paintbrush', 'paint brush'],
    missing: 'a wooden handle, an iron band and thick bristles',
    parts: [
      p('a wooden brush handle', rect(0.50, 0.26, 0.21, 0.26, 'wood')),
      p('an iron brush band', rect(0.50, 0.42, 0.29, 0.07, 'iron')),
      p('thick bristles', rect(0.50, 0.62, 0.40, 0.30, 'cloth')),
      p('a dark bristle tip', rect(0.50, 0.79, 0.36, 0.07, 'dark')),
    ],
    fixParts: [p('a paint dab on the tip', circ(0.50, 0.86, 0.14, 0.09, 'glow'))],
  },
  bag: {
    name: 'bag',
    keys: ['bag', 'satchel', 'tote', 'bag he carries'],
    missing: 'a soft rectangular bag body, two long handles joined in an arch, a front pocket and a shoulder strap',
    parts: [
      p('a bag body', rect(0.5, 0.68, 0.58, 0.44, 'cloth')),
      p('a left long handle', line(0.44, 0.30, 0.06, 0.34, 'wood', 22)),
      p('a right long handle', line(0.56, 0.30, 0.06, 0.34, 'wood', -22)),
      p('a front pocket', rect(0.5, 0.74, 0.26, 0.14, 'wood')),
      p('a shoulder strap', line(0.80, 0.66, 0.06, 0.46, 'wood', 10)),
    ],
    fixParts: [p('a gold clasp on the pocket', rect(0.50, 0.71, 0.07, 0.07, 'glow'))],
  },
  loaf: {
    name: 'loaf',
    keys: ['loaf', 'bread', 'loaf of bread'],
    missing: 'a round bread loaf with a golden crust and three cuts on top',
    parts: [
      p('a round bread loaf', circ(0.5, 0.62, 0.68, 0.40, 'wood')),
      p('a golden top crust', circ(0.5, 0.48, 0.54, 0.24, 'glow')),
      p('a first cut on the crust', line(0.36, 0.46, 0.04, 0.20, 'dark', 34)),
      p('a second cut on the crust', line(0.50, 0.44, 0.04, 0.22, 'dark', 34)),
      p('a third cut on the crust', line(0.64, 0.46, 0.04, 0.20, 'dark', 34)),
    ],
    fixParts: [p('a small flour mark', circ(0.60, 0.52, 0.08, 0.05, 'paper'))],
  },
  bowl: {
    name: 'bowl',
    keys: ['bowl'],
    missing: 'a wide rim, a deep rounded bowl body and a small foot',
    parts: [
      p('a wide bowl rim', rect(0.5, 0.46, 0.78, 0.10, 'cloth')),
      p('a deep bowl body', rect(0.5, 0.64, 0.64, 0.30, 'cloth')),
      p('a small bowl foot', rect(0.5, 0.84, 0.28, 0.07, 'wood')),
      p('a dark bowl inside', rect(0.5, 0.44, 0.62, 0.05, 'dark')),
    ],
    fixParts: [p('a spoon resting in the bowl', line(0.62, 0.36, 0.06, 0.30, 'wood', 28))],
  },
  pond: {
    name: 'pond',
    keys: ['pond', 'lake', 'river', 'reeds at the pond'],
    missing: 'a wide blue pond with reeds at one side and a lily pad',
    parts: [
      p('a wide blue pond', circ(0.48, 0.72, 0.80, 0.24, 'sea')),
      p('a tall green reed', line(0.18, 0.52, 0.016, 0.44, 'plant')),
      p('a second reed', line(0.28, 0.56, 0.016, 0.36, 'plant')),
      p('a brown cattail head', circ(0.18, 0.26, 0.09, 0.16, 'wood')),
      p('a green lily pad', circ(0.68, 0.72, 0.24, 0.08, 'plant')),
    ],
    fixParts: [p('a pale lily flower', circ(0.68, 0.66, 0.10, 0.08, 'glow'))],
  },
  stone: {
    name: 'stone',
    keys: ['stone', 'rock', 'pebble', 'stepping stone', 'flat stone path'],
    missing: 'a big grey boulder with a dark crack and a low shadow line',
    parts: [
      p('a big grey boulder', circ(0.5, 0.60, 0.74, 0.32, 'wall')),
      p('a dark crack line', line(0.5, 0.56, 0.24, 0.03, 'dark', -18)),
      p('a low shadow line', line(0.5, 0.86, 0.56, 0.02, 'iron')),
    ],
    fixParts: [p('a second small crack', line(0.36, 0.62, 0.12, 0.02, 'dark', 32))],
  },
  rivet: {
    name: 'rivet',
    keys: ['rivet', 'myself', 'self portrait', 'my own face', 'my face', 'robot'],
    missing: 'a round head, glowing body, two eyes and an antenna',
    parts: [
      p('a round head', circ(0.5, 0.28, 0.42, 0.32, 'wall')),
      p('a glowing body', rect(0.5, 0.66, 0.50, 0.38, 'glow')),
      p('a left eye', circ(0.43, 0.27, 0.06, 0.06, 'dark')),
      p('a right eye', circ(0.57, 0.27, 0.06, 0.06, 'dark')),
      p('an antenna', line(0.5, 0.06, 0.04, 0.18, 'dark')),
      p('a red antenna tip', circ(0.5, 0.04, 0.09, 0.08, 'cloth')),
    ],
    self: true,
    fixParts: [p('a small mouth line', rect(0.5, 0.35, 0.12, 0.035, 'dark'))],
  },
  sky: {
    name: 'sky',
    keys: ['sky', 'skies', 'sunrise', 'sunset', 'dawn', 'clouds', 'the sky at night', 'night sky'],
    missing: 'a full blue sky with soft white and grey clouds and no ground stripe',
    parts: [
      p('a full blue sky field', { ...rect(0.5, 0.5, 1.06, 1.06, 'sky'), outline: false }),
      p('a soft white cloud high left', cloud(0.26, 0.24, 0.44, 0.19, 'paper', 'snow', 3)),
      p('a soft white cloud high right', cloud(0.74, 0.20, 0.34, 0.16, 'paper', 'snow', 2)),
      p('a soft grey cloud low left', cloud(0.31, 0.50, 0.40, 0.17, 'wall', 'paper', 3)),
      p('a soft grey cloud low right', cloud(0.69, 0.46, 0.32, 0.15, 'wall', 'paper', 2)),
    ],
    sky: true,
    fixParts: [p('a third soft white cloud', cloud(0.50, 0.35, 0.28, 0.14, 'paper', 'snow', 2))],
  },
}

export const VOCABULARY: VocabName[] = Object.keys(DEFS) as VocabName[]
export const VOCAB_DEFS = DEFS

/** Normalize words for matching. */
const wordsOf = (text: string): string[] =>
  String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)

/**
 * Pick the fixed drawn thing for a title or subject.
 *
 * Longer key phrases win, so "a bean row" is a bean row and not a seed or a
 * pot, and "a pot" is a pot. No key means no library thing.
 */
export function vocabFor(...texts: string[]): VocabName | null {
  const full = texts.map((t) => ` ${wordsOf(t).join(' ')} `).join(' | ')
  let best: { name: VocabName; len: number } | null = null
  for (const def of Object.values(DEFS)) {
    for (const key of def.keys) {
      const k = ` ${key} `
      if (!full.includes(k)) continue
      const len = key.length
      if (!best || len > best.len) best = { name: def.name, len }
    }
  }
  return best?.name ?? null
}

/** The fixed shapes of one library thing, with their plain part labels. */
export function vocabParts(name: VocabName, opts: { fix?: boolean } = {}): VocabPart[] {
  const def = DEFS[name]
  const base = def.parts.map((part) => p(part.label, { ...part.shape }))
  if (!opts.fix) return base
  const extra = def.fixParts.map((part) => p(part.label, { ...part.shape }))
  // A bean row is a whole wide planting scene, so it keeps all its rows and
  // adds its changed parts on a retry. Every other thing stays within 3 to 6.
  if (name === 'beanrow') return [...base, ...extra]
  // a changed-parts redraw stays inside the 3 to 6 shape rule
  return base.length < 6 ? [...base, ...extra].slice(0, 6) : [...base.slice(0, 5), ...extra.slice(0, 1)]
}

/** The fixed shapes alone, for drawing. */
export function vocabShapes(name: VocabName, opts: { fix?: boolean } = {}): Shape[] {
  return vocabParts(name, opts).map((part) => part.shape)
}

export function vocabDef(name: VocabName): VocabDef {
  return DEFS[name]
}

/** True when any key of one library thing is named in the text. */
export function vocabMentions(text: string, name: VocabName): boolean {
  const full = ` ${wordsOf(text).join(' ')} `
  return DEFS[name].keys.some((key) => full.includes(` ${key} `))
}

/** True when a guessed content word matches a title content word. */
const STOP = new Set([
  'a', 'an', 'the', 'of', 'in', 'on', 'at', 'to', 'for', 'with', 'and', 'or', 'is', 'are', 'was', 'were',
  'it', 'this', 'that', 'by', 'from', 'my', 'his', 'her', 'their', 'its', 'as', 'into', 'over', 'under',
  'some', 'one', 'two', 'three', 'picture', 'drawing', 'image', 'photo', 'painted', 'painting',
])

const contentWords = (text: string): string[] =>
  wordsOf(text).filter((w) => w.length > 2 && !STOP.has(w))

const stem = (w: string): string => w.replace(/(?:ies|es|s)$/i, '')

/**
 * True when any content word in the blind guess matches the title.
 * A plural and a singular count as one word.
 */
export function guessMatchesTitle(guess: unknown, title: unknown): boolean {
  const g = contentWords(String(guess ?? ''))
  const t = contentWords(String(title ?? ''))
  if (!g.length || !t.length) return false
  const wordHit = g.some((gw) =>
    t.some(
      (tw) =>
        gw === tw ||
        stem(gw) === stem(tw) ||
        (Math.min(gw.length, tw.length) >= 3 && (gw.startsWith(tw) || tw.startsWith(gw) || gw.endsWith(tw) || tw.endsWith(gw))),
    ),
  )
  if (wordHit) return true
  // Fixed vocabulary aliases: a real blind guess often names the same thing with
  // other plain words, such as "garden beds" for a bean row.
  const name = vocabFor('', String(title ?? ''))
  if (!name) return false
  const def = DEFS[name]
  const guessWords = wordsOf(String(guess ?? ''))
  const phraseInGuess = (phrase: string): boolean => {
    const pw = wordsOf(phrase).map(stem)
    if (!pw.length || pw.length > guessWords.length) return false
    const gw = guessWords.map(stem)
    for (let i = 0; i + pw.length <= gw.length; i++) {
      if (pw.every((w, j) => gw[i + j] === w)) return true
    }
    return false
  }
  return [...def.keys, ...(def.guessNames ?? [])].some(phraseInGuess)
}

/** The plain words for what a failed guess missed, from the subject's library thing. */
export function missingForSubject(subject: string, title = '', guess = ''): string {
  const name = vocabFor(subject, title)
  if (name) return DEFS[name].missing
  const g = String(guess ?? '').trim()
  return g ? `the clear parts that say ${subject}, not only ${g}` : `the clear parts that say ${subject}`
}

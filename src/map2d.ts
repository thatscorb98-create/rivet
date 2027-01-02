import type { CreatureState, Neighbour } from '../shared/types'
import { MAP_BOUNDS, SMALL_STREET, STREET_LAMPS, STREET_LOTS } from '../shared/street-plan'
import { SPOTS, spotOf } from '../shared/zoo'
import { ROOMS, benchFor, type RoomDef } from '../shared/rooms'
import { PLOT_GROUPS, WALKS } from '../shared/layout'
import { SANDBOX } from '../shared/sandbox'
import { route, standAt } from './paths'

/**
 * Piece 56: the overview is a light 2D map.
 *
 * The map is drawn on one 2D canvas from the same real numbers as the 3D world:
 * the places in shared/zoo.ts, the rooms in shared/rooms.ts, the streets and
 * lots in shared/street-plan.ts, the walks and plots in shared/layout.ts.
 * No WebGL and no Three.js scene exist while this map is on screen.
 *
 * The five robots come from the live state: Rivet from creature.json and the
 * four neighbours from its neighbour list. Their bodies are little characters
 * in their real colours, they glide along a real walk route to their real
 * place, and each label is read from that robot's own activity at draw time.
 */

export type RobotKey = 'rivet' | 'cog' | 'pip' | 'moss' | 'ruby'

export const ROBOT_KEYS: RobotKey[] = ['rivet', 'cog', 'pip', 'moss', 'ruby']

/** The real colours of the five robots, the same as the dock, page and 3D body. */
export const ROBOT_COLOURS: Record<RobotKey, string> = {
  rivet: '#9aa1a8',
  cog: '#c79a5b',
  pip: '#5b9bd5',
  moss: '#6fa35a',
  ruby: '#d9664f',
}

export const ROBOT_NAMES: Record<RobotKey, string> = {
  rivet: 'Rivet',
  cog: 'Cog',
  pip: 'Pip',
  moss: 'Moss',
  ruby: 'Ruby',
}

/** The same small place offsets the 3D neighbours stand at around one place. */
export const FRIEND_OFFSET: Record<Exclude<RobotKey, 'rivet'>, [number, number]> = {
  cog: [3.6, -2.0],
  pip: [-3.6, -2.0],
  moss: [3.6, 2.1],
  ruby: [-3.6, 2.1],
}

/** A live robot as the map draws it, in the yard's own coordinates. */
export type RobotModel = {
  key: RobotKey
  name: string
  colour: string
  /** real place key in the state */
  placeKey: string
  placeLabel: string
  /** the real activity line from the state, unchanged */
  activity: string
  /** short real task words for the label */
  task: string
  /** name plus short task, one line */
  label: string
  /** real target point in yard coordinates */
  x: number
  z: number
  /** true while the robot's state says it is walking or meeting or working */
  lastAction: string
}

const cleanWords = (v: unknown): string => String(v ?? '').replace(/\s+/g, ' ').trim()

/** How long a finished meeting or shared job stays visible as map speech. */
export const SPEECH_MS = 8 * 60_000
/** How long one real conversation line stays in a bubble before the next line. */
export const SPEECH_STEP_MS = 3200

type SpeechEvent = {
  at?: string
  kind?: string
  who?: string[]
  place?: string
  lines?: { who?: string; text?: string }[]
}

type SpeechState = {
  name?: string
  place?: string
  robotEvents?: SpeechEvent[]
  neighbours?: { name?: string; place?: string; lastAction?: string; activity?: string }[]
  neighbour?: { name?: string; place?: string; lastAction?: string; activity?: string } | null
}

const speakerOf = (state: SpeechState, name: string) => {
  const list = Array.isArray(state.neighbours) ? state.neighbours : []
  return list.find((r) => r && r.name === name) ?? (state.neighbour?.name === name ? state.neighbour : null)
}

/** Rivet is talking when a neighbour at his place is still in a meeting with him. */
export function rivetTalkingWith(state: SpeechState | null): string {
  if (!state) return ''
  const here = String(state.place ?? '')
  const list = Array.isArray(state.neighbours) ? state.neighbours : state.neighbour ? [state.neighbour] : []
  const hit = list.find(
    (r) => r && r.place === here && r.lastAction === 'meet' && /talking with Rivet/.test(String(r.activity ?? '')),
  )
  return hit?.name ? String(hit.name) : ''
}

const placeOfSpeaker = (state: SpeechState, name: string): string => {
  if (name === String(state.name || 'Rivet')) return String(state.place ?? '')
  return String(speakerOf(state, name)?.place ?? '')
}

/**
 * The real line this robot is saying now, from the newest meeting or shared
 * job that includes them. Lines take turns, so the map shows the conversation
 * as it was written. The bubble stays only while that robot is still at the
 * meeting place. Nothing is invented.
 */
export function speechLine(state: SpeechState | null, name: string, now = Date.now()): string {
  if (!state) return ''
  const events = Array.isArray(state.robotEvents) ? state.robotEvents : []
  const here = placeOfSpeaker(state, name)
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]
    if (!event || (event.kind !== 'meeting' && event.kind !== 'work')) continue
    if (!(event.who ?? []).includes(name)) continue
    const lines = (event.lines ?? []).filter((line) => line && String(line.text ?? '').trim())
    if (!lines.length) continue
    const at = Date.parse(String(event.at ?? ''))
    if (!Number.isFinite(at) || now - at > SPEECH_MS || now < at - 60_000) return ''
    if (event.place && here && event.place !== here) return ''
    if (name === String(state.name || 'Rivet')) {
      if (!rivetTalkingWith(state)) return ''
    } else {
      const speaker = speakerOf(state, name)
      const act = String(speaker?.lastAction ?? '')
      if (act !== 'meet' && act !== 'work') return ''
    }
    const step = Math.floor(Math.max(0, now - at) / SPEECH_STEP_MS) % lines.length
    const line = lines[step]
    return line?.who === name ? cleanWords(line.text) : ''
  }
  return ''
}

/**
 * One short task line made only from the robot's real activity and its real
 * place label. Long sentences are cut at a clause or by whole words, never
 * rewritten into a made-up task.
 */
export function shortTask(activity: unknown, placeLabel: string): string {
  let words = cleanWords(activity).replace(/^(?:I|You)\s+/i, '').replace(/[.!?]+$/, '')
  if (!words) return `at ${placeLabel}`
  const clause = words.split(/[;,]\s/)[0].replace(/[.!?]+$/, '').trim()
  words = clause || words
  const barePlace = placeLabel.replace(/^the\s+/i, '').toLowerCase()
  const lower = words.toLowerCase()
  const namesPlace = barePlace.split(/\s+/).some((w) => w.length > 3 && lower.includes(w))
  if (!namesPlace && placeLabel && words.length + placeLabel.length + 4 <= 64) words = `${words} at ${placeLabel}`
  return words
}

type StateLike = CreatureState & {
  neighbours?: Neighbour[]
  sitting?: { chair: string; place: string; at: string; pondering?: boolean } | null
}

function neighbourOf(state: StateLike, key: RobotKey): Neighbour | null {
  if (key === 'rivet') return null
  const list = Array.isArray(state.neighbours) ? state.neighbours : []
  const found = list.find((r) => r && r.id === key)
  if (found) return found
  if (key === 'cog' && state.neighbour) return state.neighbour
  return null
}

/** The real target of one robot in yard coordinates, from the state alone. */
function targetOf(state: StateLike, key: RobotKey): { x: number; z: number; placeKey: string; placeLabel: string; activity: string; lastAction: string } | null {
  if (key === 'rivet') {
    const placeKey = String(state.place ?? 'middle')
    const spot = spotOf(placeKey)
    const seated = state.sitting && state.sitting.place === spot.key ? benchFor(state.sitting.place) : null
    const point = seated ? { x: seated.x, z: seated.z } : standAt(spot)
    const partner = rivetTalkingWith(state)
    const activity = partner ? `talking with ${partner} at ${spot.label}` : cleanWords(state.activity) || `standing at ${spot.label}`
    return { x: point.x, z: point.z, placeKey, placeLabel: spot.label, activity, lastAction: String(state.lastAction ?? '') }
  }
  const rec = neighbourOf(state, key)
  if (!rec) return null
  const placeKey = String(rec.place ?? 'middle')
  const spot = spotOf(placeKey)
  const at = standAt(spot)
  const off = FRIEND_OFFSET[key]
  // keep the body on the map: a place near the edge plus the friend offset
  // used to draw Pip past the greenhouse border
  const x = Math.max(MAP_BOUNDS.x0 + 0.8, Math.min(MAP_BOUNDS.x1 - 0.8, at.x + off[0]))
  const z = Math.max(MAP_BOUNDS.z0 + 0.8, Math.min(MAP_BOUNDS.z1 - 0.8, at.z + off[1]))
  return {
    x,
    z,
    placeKey,
    placeLabel: spot.label,
    activity: cleanWords(rec.activity) || `standing at ${spot.label}`,
    lastAction: String(rec.lastAction ?? ''),
  }
}

const SHARE_SLOTS: [number, number][] = [
  [0, 0],
  [-6.4, 1.2],
  [6.4, 1.2],
  [-6.4, -4.6],
  [6.4, -4.6],
]

/** Every robot that has real state now, with its real point and its real label. */
export function robotModels(state: StateLike | null): RobotModel[] {
  if (!state) return []
  const raw: { key: RobotKey; t: NonNullable<ReturnType<typeof targetOf>> }[] = []
  for (const key of ROBOT_KEYS) {
    const t = targetOf(state, key)
    if (t) raw.push({ key, t })
  }
  const byPlace = new Map<string, RobotKey[]>()
  for (const row of raw) {
    const list = byPlace.get(row.t.placeKey) ?? []
    list.push(row.key)
    byPlace.set(row.t.placeKey, list)
  }
  const out: RobotModel[] = []
  for (const row of raw) {
    const mates = byPlace.get(row.t.placeKey) ?? [row.key]
    const crowded = mates.length > 1
    let x = row.t.x
    let z = row.t.z
    if (crowded) {
      const slot = SHARE_SLOTS[Math.max(0, mates.indexOf(row.key))] ?? [0, 0]
      const spot = spotOf(row.t.placeKey)
      const at = standAt(spot)
      x = Math.max(MAP_BOUNDS.x0 + 0.8, Math.min(MAP_BOUNDS.x1 - 0.8, at.x + slot[0]))
      z = Math.max(MAP_BOUNDS.z0 + 0.8, Math.min(MAP_BOUNDS.z1 - 0.8, at.z + slot[1]))
    }
    const task = shortTask(row.t.activity, row.t.placeLabel)
    out.push({
      key: row.key,
      name: ROBOT_NAMES[row.key],
      colour: ROBOT_COLOURS[row.key],
      placeKey: row.t.placeKey,
      placeLabel: row.t.placeLabel,
      activity: row.t.activity,
      task,
      label: `${ROBOT_NAMES[row.key]}: ${task}`,
      x,
      z,
      lastAction: row.t.lastAction,
    })
  }
  return out
}

/* ------------------------------------------------------------ layout math --- */

export type MapLayout = {
  cssW: number
  cssH: number
  /** the map card on screen, in CSS pixels */
  x: number
  y: number
  w: number
  h: number
  /** the unrotated drawing surface in CSS pixels (landscape) */
  baseW: number
  baseH: number
  /** 1 when a tall phone stage turns the map a quarter turn clockwise */
  rot: 0 | 1
  /** screen pixels for one yard unit */
  scale: number
  /** world to the unrotated drawing surface */
  sx: (x: number) => number
  sy: (z: number) => number
  /** world point to the screen, including the portrait turn */
  screen: (x: number, z: number) => [number, number]
}

/**
 * Fit the real map bounds (old yard, street and lots) inside the stage.
 * A landscape stage draws it north-up. A tall phone stage turns the whole
 * map a quarter turn clockwise, so the same map fills the screen much larger
 * instead of sitting as a small strip across the middle. The turn is applied
 * to the canvas transform; labels are drawn upright afterwards.
 */
export function mapLayout(cssW: number, cssH: number): MapLayout {
  const bw = MAP_BOUNDS.x1 - MAP_BOUNDS.x0
  const bd = MAP_BOUNDS.z1 - MAP_BOUNDS.z0
  const phone = cssW < 760
  const padX = phone ? 8 : 16
  const padY = phone ? 10 : 14
  const rot: 0 | 1 = cssH > cssW * 1.15 ? 1 : 0
  let scale: number
  if (rot) {
    // after the turn: screen width is the old depth, screen height is the old width.
    // Leave the top band free for the day, time and live activity line.
    const topBand = 92
    scale = Math.max(0.01, Math.min((cssW - padX * 2) / bd, (cssH - topBand - padY * 2) / bw))
  } else {
    scale = Math.max(0.01, Math.min((cssW - padX * 2) / bw, (cssH - padY * 2) / bd))
  }
  const baseW = bw * scale
  const baseH = bd * scale
  const w = rot ? baseH : baseW
  const h = rot ? baseW : baseH
  const x = (cssW - w) / 2
  const topBand = rot ? 92 : 0
  const y = topBand + (cssH - topBand - h) / 2
  const sx = (wx: number): number => (wx - MAP_BOUNDS.x0) * scale
  const sy = (wz: number): number => (wz - MAP_BOUNDS.z0) * scale
  // the canvas transform is translate(x + baseH, y) then rotate(+90deg):
  // base (bx, by) lands at screen (x + baseH - by, y + bx)
  const screen = (wx: number, wz: number): [number, number] =>
    rot ? [x + baseH - sy(wz), y + sx(wx)] : [x + sx(wx), y + sy(wz)]
  return { cssW, cssH, x, y, w, h, baseW, baseH, rot, scale, sx, sy, screen }
}

export type LabelInput = { key: string; ax: number; ay: number; r: number; w: number; h: number }
export type LabelBox = { key: string; x: number; y: number; w: number; h: number; anchorX: number; anchorY: number }
export type LabelArea = { x: number; y: number; w: number; h: number }

const boxHitsCircle = (b: { x: number; y: number; w: number; h: number }, cx: number, cy: number, r: number): boolean => {
  const nx = Math.max(b.x, Math.min(cx, b.x + b.w))
  const ny = Math.max(b.y, Math.min(cy, b.y + b.h))
  return Math.hypot(nx - cx, ny - cy) < r
}

const boxOverlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }, gap = 3): boolean =>
  a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y

/**
 * Place every robot label in one short line near its robot, clamped inside the
 * given area (the map rect with an inset) with no two boxes overlapping.
 * A leader line is drawn from each robot to its box.
 */
export function layoutLabels(items: LabelInput[], cssW: number, cssH: number, margin = 4, area?: LabelArea): LabelBox[] {
  const A: LabelArea = area ?? { x: 0, y: 0, w: cssW, h: cssH }
  const minX = A.x + margin
  const minY = A.y + margin
  const maxX = A.x + A.w - margin
  const maxY = A.y + A.h - margin
  const placed: LabelBox[] = []
  const all = [...items]
  for (const item of all) {
    const others = all.filter((o) => o.key !== item.key)
    const gap = 5
    const dirs: [number, number][] = []
    // near positions first: above, below, right, left, then wider rings.
    // The gap is measured to the box edge, so the label never covers the body.
    for (const ring of [0, 1, 2, 3, 4, 6, 8, 11]) {
      const outY = item.r + gap + item.h / 2 + ring * 10
      const outX = item.r + gap + item.w / 2 + ring * 10
      dirs.push([0, -outY], [0, outY], [outX, 0], [-outX, 0])
      if (ring > 0) {
        dirs.push([outX * 0.72, -outY * 0.72], [-outX * 0.72, -outY * 0.72], [outX * 0.72, outY * 0.72], [-outX * 0.72, outY * 0.72])
      }
      dirs.push([-outX * 0.4, -outY], [outX * 0.4, -outY], [-outX * 0.4, outY], [outX * 0.4, outY])
    }
    const clampX = (x: number): number => Math.max(minX, Math.min(maxX - item.w, x))
    const clampY = (y: number): number => Math.max(minY, Math.min(maxY - item.h, y))
    const tryBox = (cx: number, cy: number): LabelBox | null => {
      const x = clampX(cx - item.w / 2)
      const y = clampY(cy - item.h / 2)
      const box = { key: item.key, x, y, w: item.w, h: item.h, anchorX: item.ax, anchorY: item.ay }
      if (placed.some((p) => boxOverlap(box, p))) return null
      if (others.some((o) => boxHitsCircle(box, o.ax, o.ay, o.r + 3))) return null
      if (boxHitsCircle(box, item.ax, item.ay, item.r * 0.6)) return null
      return box
    }
    let found: LabelBox | null = null
    for (const [dx, dy] of dirs) {
      found = tryBox(item.ax + dx, item.ay + dy)
      if (found) break
    }
    if (!found) {
      // dense frame: scan rows inside the area from near the robot outward
      let best: LabelBox | null = null
      let bestD = Infinity
      const stepY = Math.max(6, item.h + 2)
      const stepX = Math.max(8, Math.min(24, item.w / 3))
      for (let y = minY; y <= maxY - item.h; y += stepY) {
        for (let x = minX; x <= maxX - item.w; x += stepX) {
          const box = { key: item.key, x, y, w: item.w, h: item.h, anchorX: item.ax, anchorY: item.ay }
          if (placed.some((p) => boxOverlap(box, p))) continue
          if (others.some((o) => boxHitsCircle(box, o.ax, o.ay, o.r + 3))) continue
          if (boxHitsCircle(box, item.ax, item.ay, item.r * 0.6)) continue
          const d = Math.hypot(x + item.w / 2 - item.ax, y + item.h / 2 - item.ay)
          if (d < bestD) {
            bestD = d
            best = box
          }
        }
      }
      found = best
    }
    if (found) placed.push(found)
  }
  // A last pass pulls any remaining overlap apart inside the map card.
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      if (!boxOverlap(placed[i], placed[j], 2)) continue
      const move = placed[j]
      const down = move.y + move.h + 4
      if (down + move.h <= maxY) move.y = down
      else move.y = Math.max(minY, move.y - move.h - 4)
      if (boxOverlap(placed[i], move, 2)) {
        move.x = Math.max(minX, Math.min(maxX - move.w, placed[i].x + placed[i].w + 4))
      }
    }
  }
  return placed
}

/** Short place names drawn on the map after the robot labels. */
const MAP_PLACE_NAMES: [string, number, number][] = [
  ['house', -8.5, -14.5],
  ['internet cafe', 5.8, -6.4],
  ['greenhouse', -13.05, -6.4],
  ['art studio', 19.6, -9.0],
  ['journaling place', 19.6, 7.5],
  ['bench', 35.35, 0],
  ['park board', -11.2, 5.45],
  ['workbench', 4.5, 4.75],
  ['notice board', 9.6, 4.05],
  ['fire pit', 13.55, 5.05],
  ['garden', -12.1, 14.0],
  ['sandbox', -7.15, 11.45],
  ['pond', 8.5, 14.2],
  ['jetty', 8.5, 17.3],
  ['footbridge', 10.6, 13.6],
  ['street', 28, -13.4],
  ['bench', -8.2, 5.55],
  ['seat', 4.5, 15.65],
]

/* ------------------------------------------------------------- map shapes --- */

export type BuildingShape = { key: string; label: string; room: string; x0: number; x1: number; z0: number; z1: number }
export type RoadShape = { key: 'centre' | 'branch' | 'smallRoad' | 'walkWest' | 'walkEast'; x0: number; x1: number; z0: number; z1: number }

/** The real building footprints on the map, read straight from shared/rooms.ts. */
export function mapBuildings(): BuildingShape[] {
  const labelOf: Record<string, string> = {
    studio: 'art studio',
    journal: 'journaling place',
    netcafe: 'internet cafe',
    house: 'house',
    artstudio: 'art studio',
    journalnook: 'journaling place',
  }
  return (Object.keys(ROOMS) as (keyof typeof ROOMS)[]).map((key) => {
    const room: RoomDef = ROOMS[key]
    return { key, label: labelOf[key] ?? room.room.replace(/^the\s+/, ''), room: room.room, x0: room.x0, x1: room.x1, z0: room.z0, z1: room.z1 }
  })
}

/** The paved roads and walks in yard coordinates, read from the real data. */
export function mapRoads(): RoadShape[] {
  const s = SMALL_STREET
  return [
    { key: 'centre', x0: -1.25, x1: 1.25, z0: -19, z1: 19 },
    { key: 'branch', x0: 1.25, x1: 16, z0: -1.25, z1: 1.25 },
    { key: 'smallRoad', x0: s.x - s.roadHalf, x1: s.x + s.roadHalf, z0: s.z0, z1: s.z1 },
    { key: 'walkWest', x0: s.walkWest - s.walkW / 2, x1: s.walkWest + s.walkW / 2, z0: s.z0, z1: s.z1 },
    { key: 'walkEast', x0: s.walkEast - s.walkW / 2, x1: s.walkEast + s.walkW / 2, z0: s.z0, z1: s.z1 },
  ]
}

const COL = {
  canvas: '#0e1a20',
  ground: '#4d6442',
  groundEdge: '#738a5f',
  plot: '#455a3c',
  road: '#8b8578',
  roadDark: '#797468',
  walk: '#c2b69b',
  walkDark: '#9b927d',
  lot: '#74715c',
  lotEdge: '#8f8a70',
  wall: '#646b61',
  wallDark: '#4c534d',
  roof: '#414b48',
  roofEdge: '#313a38',
  glass: 'rgba(176, 213, 200, 0.62)',
  frame: '#e3d5b5',
  water: '#5f93b8',
  waterEdge: '#8f8b76',
  soil: '#5a4733',
  sand: '#cda86c',
  sandEdge: '#c9a46a',
  wood: '#a77f52',
  woodDark: '#75563a',
  leaf: '#63864d',
  leafDark: '#456438',
  ink: '#f2ead8',
  inkDim: '#c8c2b1',
  labelBg: 'rgba(9, 13, 16, 0.78)',
  labelEdge: 'rgba(255, 255, 255, 0.16)',
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2))
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

function textPill(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fontPx: number, colour = COL.ink, weight = 600): void {
  ctx.font = `${weight} ${fontPx}px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const tw = ctx.measureText(text).width
  const w = tw + 5
  const h = fontPx + 4
  ctx.fillStyle = COL.labelBg
  rrect(ctx, x - w / 2, y - h / 2, w, h, 3)
  ctx.fill()
  ctx.fillStyle = colour
  ctx.fillText(text, x, y + 0.5)
}

/* ----------------------------------------------------------- the live map --- */

export type Map2DOptions = {
  onRobotClick: (key: RobotKey) => void
  /** true while the robot page, a painting or the phone sheet covers the map */
  isPaused: () => boolean
}

export type Map2D = {
  setState: (state: CreatureState | null) => void
  refresh: () => void
  dispose: () => void
}

type LiveRobot = RobotModel & {
  dx: number
  dz: number
  targetX: number
  targetZ: number
  path: { x: number; z: number }[]
  pathIndex: number
  placed: boolean
  moving: boolean
}

type DrawnRobot = {
  key: RobotKey
  name: string
  colour: string
  placeKey: string
  placeLabel: string
  activity: string
  task: string
  label: string
  x: number
  z: number
  screenX: number
  screenY: number
  labelText: string
  labelLines: string[]
  box: { x: number; y: number; w: number; h: number } | null
  moving: boolean
  speech: string
}

type MapProbe = {
  active: boolean
  webgl: boolean
  canvas: boolean
  cssW: number
  cssH: number
  dpr: number
  draws: number
  rafRunning: boolean
  moving: boolean
  talking: boolean
  firstDrawMs: number
  firstRobotsMs: number
  mapRect: { x: number; y: number; w: number; h: number }
  robots: DrawnRobot[]
  labelsOverlap: boolean
  labelsClipped: boolean
  paused: boolean
}

export function makeMap2D(canvas: HTMLCanvasElement, opts: Map2DOptions): Map2D {
  const rawCtx = canvas.getContext('2d', { alpha: false })
  if (!rawCtx) throw new Error('2D canvas is not available')
  const ctx: CanvasRenderingContext2D = rawCtx
  let state: CreatureState | null = null
  let robots: LiveRobot[] = []
  let cssW = 0
  let cssH = 0
  let dpr = 1
  let rafId = 0
  let lastFrame = 0
  let drawCount = 0
  let firstDrawMs = 0
  let firstRobotsMs = 0
  let dirty = true
  let active = true
  let disposed = false
  let lastProbe: MapProbe | null = null

  const isPhone = (): boolean => window.innerWidth < 760
  const dprCap = (): number => (isPhone() ? 2 : 1.5)
  const pausedNow = (): boolean => disposed || !active || document.hidden || opts.isPaused()

  const robotLookup = (): Map<string, LiveRobot> => new Map(robots.map((r) => [r.key, r]))

  function applyModels(s: CreatureState | null, snap: boolean): void {
    const models = robotModels(s)
    const prev = robotLookup()
    const next: LiveRobot[] = []
    for (const m of models) {
      const old = prev.get(m.key)
      const live: LiveRobot = old ?? {
        ...m,
        dx: m.x,
        dz: m.z,
        targetX: m.x,
        targetZ: m.z,
        path: [],
        pathIndex: 0,
        placed: false,
        moving: false,
      }
      // the label and the real activity always come from this state now
      live.name = m.name
      live.colour = m.colour
      live.placeKey = m.placeKey
      live.placeLabel = m.placeLabel
      live.activity = m.activity
      live.task = m.task
      live.label = m.label
      live.lastAction = m.lastAction
      const moved = Math.abs(m.x - live.targetX) > 0.001 || Math.abs(m.z - live.targetZ) > 0.001
      live.targetX = m.x
      live.targetZ = m.z
      if (!live.placed || snap) {
        live.placed = true
        live.dx = m.x
        live.dz = m.z
        live.path = []
        live.pathIndex = 0
        live.moving = false
      } else if (moved) {
        // a new real place: keep the body where it is and walk the real route
        live.path = route({ x: live.dx, z: live.dz }, { x: m.x, z: m.z })
        live.pathIndex = 0
        live.moving = live.path.length > 0 || Math.hypot(m.x - live.dx, m.z - live.dz) > 0.05
      }
      next.push(live)
    }
    robots = next
    dirty = true
  }

  function setState(next: CreatureState | null): void {
    const first = !state && next
    state = next
    applyModels(next, Boolean(first))
    if (first && firstRobotsMs === 0) firstRobotsMs = Math.round(performance.now() * 10) / 10
    schedule()
  }

  function stepRobots(dt: number): boolean {
    let any = false
    const speed = 3.2 // yard units a second, near the real robot's own walking pace
    for (const r of robots) {
      if (!r.moving) continue
      // each robot gets its own walking budget for this frame, so five robots
      // arriving in one state poll all walk together
      let left = Math.min(0.08, Math.max(0, dt)) * speed
      let guard = 0
      while (left > 0.00001 && r.pathIndex < r.path.length && guard++ < 8) {
        const p = r.path[r.pathIndex]
        const dx = p.x - r.dx
        const dz = p.z - r.dz
        const dist = Math.hypot(dx, dz)
        if (dist <= left || dist < 0.02) {
          r.dx = p.x
          r.dz = p.z
          r.pathIndex += 1
          left -= Math.min(left, dist)
        } else {
          const k = left / dist
          r.dx += dx * k
          r.dz += dz * k
          left = 0
        }
      }
      if (r.pathIndex >= r.path.length) {
        const remain = Math.hypot(r.targetX - r.dx, r.targetZ - r.dz)
        if (remain > 0.03) {
          const k = Math.min(1, left / remain)
          r.dx += (r.targetX - r.dx) * k
          r.dz += (r.targetZ - r.dz) * k
          left = Math.max(0, left - remain * k)
        } else {
          r.dx = r.targetX
          r.dz = r.targetZ
          r.moving = false
        }
      }
      if (r.moving) any = true
    }
    return any
  }

  function resize(): boolean {
    const w = Math.round(canvas.clientWidth)
    const h = Math.round(canvas.clientHeight)
    if (w <= 0 || h <= 0) return false
    const want = Math.min(window.devicePixelRatio || 1, dprCap())
    if (w === cssW && h === cssH && Math.abs(want - dpr) < 0.01 && canvas.width > 0) return false
    cssW = w
    cssH = h
    dpr = want
    canvas.width = Math.max(1, Math.round(w * dpr))
    canvas.height = Math.max(1, Math.round(h * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    dirty = true
    return true
  }

  function drawMap(L: MapLayout): void {
    const c = ctx

    // green ground of the whole real map
    c.fillStyle = COL.ground
    rrect(c, L.x, L.y, L.w, L.h, Math.min(18, L.w * 0.035))
    c.fill()
    c.strokeStyle = COL.groundEdge
    c.lineWidth = 1.4
    c.stroke()

    const sx = L.sx
    const sy = L.sy
    const S = L.scale
    const rectWorld = (x0: number, x1: number, z0: number, z1: number): [number, number, number, number] => [sx(x0), sy(z0), (x1 - x0) * S, (z1 - z0) * S]

    // plots: quiet darker pads under the real plot groups
    c.save()
    c.beginPath()
    rrect(c, L.x, L.y, L.w, L.h, Math.min(18, L.w * 0.035))
    c.clip()
    c.fillStyle = COL.plot
    for (const plot of PLOT_GROUPS) {
      const [x, y, w, h] = rectWorld(plot.bounds.x0, plot.bounds.x1, plot.bounds.z0, plot.bounds.z1)
      rrect(c, x + 1, y + 1, Math.max(0, w - 2), Math.max(0, h - 2), 4)
      c.fill()
    }

    // the real walks: one warm line each, drawn from shared/layout.ts
    c.lineCap = 'round'
    c.lineJoin = 'round'
    for (const walk of WALKS) {
      if (walk.points.length < 2) continue
      c.strokeStyle = COL.walkDark
      c.lineWidth = Math.max(1.4, walk.width * S * 0.86)
      c.beginPath()
      c.moveTo(sx(walk.points[0].x), sy(walk.points[0].z))
      for (let i = 1; i < walk.points.length; i++) c.lineTo(sx(walk.points[i].x), sy(walk.points[i].z))
      c.stroke()
      c.strokeStyle = COL.walk
      c.lineWidth = Math.max(0.8, walk.width * S * 0.52)
      c.beginPath()
      c.moveTo(sx(walk.points[0].x), sy(walk.points[0].z))
      for (let i = 1; i < walk.points.length; i++) c.lineTo(sx(walk.points[i].x), sy(walk.points[i].z))
      c.stroke()
    }

    // the real roads: centre street, right branch and the small street with its two sidewalks
    const roads = mapRoads()
    for (const road of roads) {
      const [x, y, w, h] = rectWorld(road.x0, road.x1, road.z0, road.z1)
      c.fillStyle = road.key === 'walkWest' || road.key === 'walkEast' ? COL.walk : COL.road
      c.fillRect(x, y, w, h)
      if (road.key === 'centre' || road.key === 'branch') {
        c.strokeStyle = COL.roadDark
        c.lineWidth = 0.7
        c.strokeRect(x, y, w, h)
      }
    }
    // centre street dashes, like the real paving slabs
    c.strokeStyle = COL.walkDark
    c.lineWidth = Math.max(0.8, S * 0.11)
    c.setLineDash([Math.max(2, S * 0.65), Math.max(2, S * 0.55)])
    c.beginPath()
    c.moveTo(sx(0), sy(-18.2))
    c.lineTo(sx(0), sy(18.2))
    c.stroke()
    c.setLineDash([])

    // small street details from the real plan: kerbs, dashes, crossing, lamps, drains
    const st = SMALL_STREET
    c.fillStyle = COL.walkDark
    for (const z of [-10.5, -4.5, 7.5, 13.5]) {
      c.fillRect(sx(st.x) - Math.max(0.8, S * 0.08), sy(z), Math.max(1.6, S * 0.16), Math.max(3, S * 0.95))
    }
    c.fillStyle = COL.walk
    const crossSteps = 5
    for (let i = 0; i < crossSteps; i++) {
      const wx = st.x - st.roadHalf + 0.38 + i * 0.81
      c.fillRect(sx(wx) - S * 0.24, sy(2.2) - S * 0.29, S * 0.48, S * 0.58)
    }
    for (const lamp of STREET_LAMPS) {
      c.fillStyle = '#2e3231'
      c.beginPath()
      c.arc(sx(lamp.x), sy(lamp.z), Math.max(1.2, S * 0.18), 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#ffd894'
      c.beginPath()
      c.arc(sx(lamp.x), sy(lamp.z), Math.max(0.6, S * 0.09), 0, Math.PI * 2)
      c.fill()
    }

    // the three real lots with their earth pads and border
    for (const lot of STREET_LOTS) {
      const [x, y, w, h] = rectWorld(lot.x0, lot.x1, lot.z0, lot.z1)
      c.fillStyle = COL.lot
      c.fillRect(x, y, w, h)
      c.strokeStyle = COL.lotEdge
      c.lineWidth = 1
      c.strokeRect(x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, h - 1))
    }
    c.restore()

    // trees from the real yard
    const tree = (wx: number, wz: number, r: number): void => {
      c.fillStyle = COL.leafDark
      c.beginPath()
      c.arc(sx(wx) + S * 0.06, sy(wz) + S * 0.08, r, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = COL.leaf
      c.beginPath()
      c.arc(sx(wx), sy(wz), r * 0.86, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = COL.woodDark
      c.beginPath()
      c.arc(sx(wx), sy(wz), Math.max(0.8, r * 0.22), 0, Math.PI * 2)
      c.fill()
    }
    tree(-13.8, 3.4, Math.max(4, S * 0.9))
    tree(-14.2, 6.0, Math.max(3, S * 0.62))
    tree(13.2, 12.4, Math.max(4, S * 0.72))
    tree(37.1, 2.1, Math.max(3, S * 0.55))

    // the pond, its shore, and the real footbridge and jetty over it
    {
      const px = sx(8.5)
      const py = sy(14.2)
      c.fillStyle = COL.waterEdge
      c.beginPath()
      c.ellipse(px, py, 2.9 * S, 2.02 * S, 0, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = COL.water
      c.beginPath()
      c.ellipse(px, py, 2.7 * S, 1.82 * S, 0, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = 'rgba(231,243,250,0.38)'
      c.beginPath()
      c.ellipse(px + 0.35 * S, py + 0.35 * S, 1.45 * S, 0.5 * S, 0, 0, Math.PI * 2)
      c.fill()
      // footbridge: plank deck across the middle of the pond
      const bx = sx(8.5 - 0.66)
      const by = sy(13.6 - 3.1)
      c.fillStyle = COL.wood
      rrect(c, bx, by, 1.32 * S, 6.2 * S, Math.min(2, S * 0.1))
      c.fill()
      c.strokeStyle = COL.woodDark
      c.lineWidth = 1
      for (let i = 0; i <= 6; i++) {
        c.beginPath()
        c.moveTo(bx, by + (i / 6) * 6.2 * S)
        c.lineTo(bx + 1.32 * S, by + (i / 6) * 6.2 * S)
        c.stroke()
      }
      // jetty on the south shore
      c.fillStyle = COL.wood
      rrect(c, sx(8.5 - 0.66), sy(15.6 - 1.35), 1.32 * S, 1.9 * S, Math.min(2, S * 0.1))
      c.fill()
      c.strokeStyle = COL.woodDark
      c.lineWidth = 0.8
      c.stroke()
    }

    // garden bed: soil, two rows, a trellis hint and the real bed label
    {
      const [x, y, w, h] = rectWorld(-12.1 - 2.4, -12.1 + 2.4, 14.0 - 1.3, 14.0 + 1.3)
      c.fillStyle = COL.soil
      rrect(c, x, y, w, h, 2)
      c.fill()
      c.strokeStyle = COL.wood
      c.lineWidth = 1
      c.stroke()
      c.strokeStyle = '#7d9a58'
      c.lineWidth = Math.max(1, S * 0.22)
      for (const row of [-0.65, 0.65]) {
        c.beginPath()
        c.moveTo(x + w * 0.1, sy(14.0 + row))
        c.lineTo(x + w * 0.9, sy(14.0 + row))
        c.stroke()
      }
    }

    // sandbox from the real sandbox box, with the statue plinth in the sand
    {
      const [x, y, w, h] = rectWorld(SANDBOX.cx - SANDBOX.outerW / 2, SANDBOX.cx + SANDBOX.outerW / 2, SANDBOX.cz - SANDBOX.outerD / 2, SANDBOX.cz + SANDBOX.outerD / 2)
      c.fillStyle = COL.sandEdge
      rrect(c, x, y, w, h, 3)
      c.fill()
      c.fillStyle = COL.sand
      rrect(c, x + 2, y + 2, Math.max(0, w - 4), Math.max(0, h - 4), 2)
      c.fill()
      c.fillStyle = '#d9d2c5'
      c.beginPath()
      c.arc(sx(SANDBOX.statue.x), sy(SANDBOX.statue.z), Math.max(1.2, S * 0.26), 0, Math.PI * 2)
      c.fill()
    }

    // greenhouse: glass roof and wood frame on its own real spot
    {
      const [x, y, w, h] = rectWorld(-13.05 - 1.65, -13.05 + 1.65, -6.4 - 1.25, -6.4 + 1.25)
      c.fillStyle = COL.glass
      rrect(c, x, y, w, h, 3)
      c.fill()
      c.strokeStyle = COL.frame
      c.lineWidth = 1.3
      c.stroke()
      c.lineWidth = 0.8
      c.beginPath()
      c.moveTo(x + w / 2, y)
      c.lineTo(x + w / 2, y + h)
      c.moveTo(x, y + h / 2)
      c.lineTo(x + w, y + h / 2)
      c.stroke()
    }

    // workbench, park board, notice board, fire pit, benches
    {
      const [x, y, w, h] = rectWorld(4.5 - 1.25, 4.5 + 1.25, 3.95 - 0.5, 3.95 + 0.5)
      c.fillStyle = COL.woodDark
      c.fillRect(x, y, w, h)
      c.fillStyle = COL.wood
      c.fillRect(x + 1, y + 1, Math.max(0, w - 2), Math.max(0, h - 2))
    }
    const board = (wx: number, wz: number, bw: number, bh: number): void => {
      c.fillStyle = COL.woodDark
      c.fillRect(sx(wx - bw / 2), sy(wz - bh / 2), bw * S, bh * S)
      c.fillStyle = COL.frame
      c.fillRect(sx(wx - bw / 2) + 1, sy(wz - bh / 2) + 1, Math.max(1, bw * S - 2), Math.max(1, bh * S - 2))
    }
    board(-11.2, 4.9, 2.05, 0.35)
    board(9.6, 3.4, 1.9, 0.35)
    {
      const fx = sx(13.55)
      const fy = sy(4.0)
      c.fillStyle = '#2f2d29'
      c.beginPath()
      c.arc(fx, fy, Math.max(3, S * 0.86), 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#b9b3a6'
      c.lineWidth = Math.max(1, S * 0.16)
      c.strokeStyle = '#b9b3a6'
      c.beginPath()
      c.arc(fx, fy, Math.max(3, S * 0.86), 0, Math.PI * 2)
      c.stroke()
      c.fillStyle = '#f08a3e'
      c.beginPath()
      c.arc(fx, fy, Math.max(1.4, S * 0.32), 0, Math.PI * 2)
      c.fill()
    }
    const bench = (wx: number, wz: number, alongX: boolean): void => {
      const bw = alongX ? 1.9 : 0.5
      const bd = alongX ? 0.5 : 1.9
      const [x, y, w, h] = rectWorld(wx - bw / 2, wx + bw / 2, wz - bd / 2, wz + bd / 2)
      c.fillStyle = COL.wood
      c.fillRect(x, y, w, h)
      c.strokeStyle = COL.woodDark
      c.lineWidth = 0.8
      c.strokeRect(x, y, w, h)
    }
    bench(-8.2, 4.9, true)
    bench(4.5, 14.5, true)
    bench(-3.25, 3.4, false)
    bench(35.55, 0, false)
    bench(14.8, 4.0, false)

    // the six real buildings from shared/rooms.ts
    for (const b of mapBuildings()) {
      const [x, y, w, h] = rectWorld(b.x0, b.x1, b.z0, b.z1)
      c.fillStyle = COL.wallDark
      rrect(c, x, y, w, h, 2)
      c.fill()
      c.fillStyle = COL.wall
      rrect(c, x + 1.5, y + 1.5, Math.max(0, w - 3), Math.max(0, h - 3), 2)
      c.fill()
      // a little pitched roof mark across the top half
      c.fillStyle = COL.roof
      c.beginPath()
      c.moveTo(x + 1, y + 2)
      c.lineTo(x + w / 2, y + Math.min(h * 0.38, 9))
      c.lineTo(x + w - 1, y + 2)
      c.closePath()
      c.fill()
      c.strokeStyle = COL.roofEdge
      c.lineWidth = 1
      c.stroke()
      // doorway mark on the front edge, from the room's real door
      const room = ROOMS[b.key as keyof typeof ROOMS]
      if (room) {
        const alongZ = room.door.side === 'front'
        if (alongZ) {
          c.fillStyle = '#2a1f17'
          c.fillRect(sx(room.door.x) - 1.5, sy(room.door.z - room.door.half), 3, Math.max(2, 2 * room.door.half * S))
        } else {
          c.fillStyle = '#2a1f17'
          c.fillRect(sx(room.door.x - room.door.half), sy(room.door.z) - 1.5, Math.max(2, 2 * room.door.half * S), 3)
        }
      }
    }

    c.restore()
  }

  /** A small compass on the screen, pointing to the map's north. */
  function drawCompass(L: MapLayout): void {
    const c = ctx
    const cx = L.x + L.w - 15
    const cy = L.y + 16
    // clockwise turn sends world north (-z) to screen right (+x)
    const nx = L.rot ? 1 : 0
    const ny = L.rot ? 0 : -1
    c.save()
    c.translate(cx, cy)
    c.fillStyle = 'rgba(9,13,16,0.68)'
    c.beginPath()
    c.arc(0, 0, 10.5, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = COL.inkDim
    c.lineWidth = 1.2
    c.beginPath()
    c.moveTo(-nx * 4.5, -ny * 4.5)
    c.lineTo(nx * 5.5, ny * 5.5)
    c.stroke()
    c.fillStyle = COL.ink
    c.beginPath()
    c.moveTo(nx * 7, ny * 7)
    c.lineTo(-ny * 2.6 + nx * 3.4, nx * 2.6 + ny * 3.4)
    c.lineTo(ny * 2.6 + nx * 3.4, -nx * 2.6 + ny * 3.4)
    c.closePath()
    c.fill()
    c.font = '700 6.5px ui-sans-serif, system-ui, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = COL.inkDim
    c.fillText('N', -nx * 6.5, -ny * 6.5)
    c.restore()
  }

  function draw(): void {
    if (disposed) return
    if (cssW <= 0 || cssH <= 0) return
    const L = mapLayout(cssW, cssH)
    const c = ctx
    // stage background
    c.fillStyle = COL.canvas
    c.fillRect(0, 0, cssW, cssH)
    // draw the map on its own landscape surface, turned when the stage is tall
    const B: MapLayout = { ...L, x: 0, y: 0, w: L.baseW, h: L.baseH }
    c.save()
    if (L.rot) {
      c.translate(L.x + L.baseH, L.y)
      c.rotate(Math.PI / 2)
    } else {
      c.translate(L.x, L.y)
    }
    drawMap(B)
    c.restore()
    drawCompass(L)

    const phone = cssW < 760
    const bodyR = phone ? 6.2 : 7.4
    const namePx = phone ? 10 : 11.5
    const taskPx = phone ? 9.5 : 10.5
    const labelInset = 4
    // every label must fit inside the map card, with a small inset on all sides
    const maxLabelW = Math.min(cssW - 18, phone ? 210 : 420, Math.max(64, Math.floor(L.w - labelInset * 2)))
    const labelPadX = 4
    const labelH = Math.max(namePx, taskPx) + 7
    const nameFont = `700 ${namePx}px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`
    const taskFont = `500 ${taskPx}px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`

    /** Keep the real task words. One line when it fits, otherwise two full lines. */
    const fitTask = (task: string, room: number, nameW: number): { lines: string[]; w: number; h: number } => {
      c.font = taskFont
      if (c.measureText(task).width <= room) {
        return { lines: [task], w: Math.ceil(nameW + c.measureText(task).width + labelPadX * 2), h: labelH }
      }
      const words = task.replace(/…$/, '').split(/\s+/).filter(Boolean)
      const lines: string[] = []
      let cur = ''
      for (const word of words) {
        const next = cur ? `${cur} ${word}` : word
        const lineRoom = lines.length === 0 ? room : capRoom
        if (c.measureText(next).width > lineRoom && cur) {
          lines.push(cur)
          cur = word
        } else cur = next
      }
      if (cur) lines.push(cur)
      const shown = lines.slice(0, 2)
      if (lines.length > 2) shown[1] = `${shown[1]} ${lines.slice(2).join(' ')}`
      c.font = nameFont
      const nameLine = nameW + c.measureText(shown[0] ?? '').width
      c.font = taskFont
      const second = shown[1] ? c.measureText(shown[1]).width : 0
      const w = Math.ceil(Math.max(nameLine, second) + labelPadX * 2)
      return { lines: shown, w, h: shown.length > 1 ? labelH + taskPx + 3 : labelH }
    }
    const capRoom = Math.max(10, maxLabelW - labelPadX * 2)

    const mapArea: LabelArea = { x: L.x, y: L.y, w: L.w, h: L.h }
    const labelMax = new Map<string, number>(robots.map((r) => [r.key, maxLabelW]))
    let drawn: DrawnRobot[] = []
    let boxes: LabelBox[] = []
    // Try the full short task first. If a label has no clear place inside the
    // map card, shorten that label with its own real words and try again.
    for (let attempt = 0; attempt < 12; attempt++) {
      const drawnTry: DrawnRobot[] = []
      const inputs: LabelInput[] = []
      for (const r of robots) {
        const [screenX, screenY] = L.screen(r.dx, r.dz)
        c.font = nameFont
        const nameW = c.measureText(`${r.name}: `).width
        const cap = labelMax.get(r.key) ?? maxLabelW
        const room = Math.max(10, cap - nameW - labelPadX * 2)
        const fitted = fitTask(r.task, room, nameW)
        const task = fitted.lines.join(' ')
        const w = Math.min(Math.max(fitted.w, 20), Math.max(20, Math.floor(cap)))
        drawnTry.push({
          key: r.key,
          name: r.name,
          colour: r.colour,
          placeKey: r.placeKey,
          placeLabel: r.placeLabel,
          activity: r.activity,
          task: r.task,
          label: r.label,
          x: Math.round(r.dx * 100) / 100,
          z: Math.round(r.dz * 100) / 100,
          screenX: Math.round(screenX * 10) / 10,
          screenY: Math.round(screenY * 10) / 10,
          labelText: `${r.name}: ${task}`,
          labelLines: fitted.lines,
          box: null,
          moving: r.moving,
          speech: speechLine(state, r.name),
        })
        inputs.push({ key: r.key, ax: screenX, ay: screenY, r: bodyR + 2, w, h: fitted.h })
      }
      boxes = layoutLabels(inputs, cssW, cssH, labelInset, mapArea)
      drawn = drawnTry
      const placedKeys = new Set(boxes.map((b) => b.key))
      const missing = robots.filter((r) => !placedKeys.has(r.key))
      if (!missing.length) break
      for (const r of missing) {
        const cur = labelMax.get(r.key) ?? maxLabelW
        labelMax.set(r.key, Math.max(52, Math.floor(cur * 0.74)))
      }
    }
    const boxByKey = new Map(boxes.map((b) => [b.key, b]))

    // draw the little characters, in their real colours, on top of the map
    for (const r of robots) {
      const d = drawn.find((x) => x.key === r.key)
      if (!d) continue
      const [x, y] = L.screen(r.dx, r.dz)
      const bob = r.moving ? Math.abs(Math.sin(performance.now() / 110)) * 1.2 : 0
      const cy = y - bob
      c.save()
      // soft shadow on the ground
      c.fillStyle = 'rgba(6, 10, 12, 0.42)'
      c.beginPath()
      c.ellipse(x, y + bodyR * 0.72, bodyR * 0.95, bodyR * 0.42, 0, 0, Math.PI * 2)
      c.fill()
      // little legs
      c.strokeStyle = '#1b2226'
      c.lineWidth = Math.max(1.1, bodyR * 0.3)
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(x - bodyR * 0.34, cy + bodyR * 0.72)
      c.lineTo(x - bodyR * 0.36, cy + bodyR * 1.08)
      c.moveTo(x + bodyR * 0.34, cy + bodyR * 0.72)
      c.lineTo(x + bodyR * 0.36, cy + bodyR * 1.08)
      c.stroke()
      // round body, dark wax outline like the rest of the yard
      c.fillStyle = r.colour
      c.strokeStyle = '#10171b'
      c.lineWidth = Math.max(1.2, bodyR * 0.24)
      c.beginPath()
      c.arc(x, cy, bodyR, 0, Math.PI * 2)
      c.fill()
      c.stroke()
      // a little highlight and antenna, so it reads as a character
      c.fillStyle = 'rgba(255,255,255,0.32)'
      c.beginPath()
      c.arc(x - bodyR * 0.3, cy - bodyR * 0.34, bodyR * 0.25, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#10171b'
      c.lineWidth = Math.max(1, bodyR * 0.2)
      c.beginPath()
      c.moveTo(x + bodyR * 0.42, cy - bodyR * 0.72)
      c.lineTo(x + bodyR * 0.6, cy - bodyR * 1.25)
      c.stroke()
      c.fillStyle = r.colour
      c.beginPath()
      c.arc(x + bodyR * 0.62, cy - bodyR * 1.32, Math.max(1.2, bodyR * 0.24), 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#10171b'
      c.lineWidth = 0.8
      c.stroke()
      // two eyes face the way the robot is going, or forward when still
      c.fillStyle = '#10171b'
      const look = r.moving ? 0.22 : 0
      c.beginPath()
      c.arc(x - bodyR * 0.26 + look * bodyR, cy + bodyR * 0.02, Math.max(0.85, bodyR * 0.15), 0, Math.PI * 2)
      c.arc(x + bodyR * 0.22 + look * bodyR, cy + bodyR * 0.02, Math.max(0.85, bodyR * 0.15), 0, Math.PI * 2)
      c.fill()
      c.restore()
    }

    // draw each label box and its thin leader line, on top of everything
    for (const r of drawn) {
      const box = boxByKey.get(r.key)
      if (!box) continue
      r.box = { x: box.x, y: box.y, w: box.w, h: box.h }
      const bottomMid = box.y + box.h
      const cx = Math.max(box.x + 5, Math.min(box.x + box.w - 5, r.screenX))
      c.strokeStyle = r.colour
      c.globalAlpha = 0.7
      c.lineWidth = 1
      c.beginPath()
      c.moveTo(r.screenX, r.screenY)
      c.lineTo(cx, bottomMid)
      c.stroke()
      c.globalAlpha = 1
      // pill
      c.fillStyle = 'rgba(8, 12, 15, 0.9)'
      rrect(c, box.x, box.y, box.w, box.h, 5)
      c.fill()
      c.strokeStyle = r.colour
      c.lineWidth = 1
      c.globalAlpha = 0.75
      rrect(c, box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1, 5)
      c.stroke()
      c.globalAlpha = 1
      // name in its own colour, then the task in ink
      c.textAlign = 'left'
      c.textBaseline = 'middle'
      const lines = r.labelLines?.length ? r.labelLines : [r.labelText.slice(r.name.length + 2)]
      const baseY = lines.length > 1 ? box.y + namePx / 2 + 4 : box.y + box.h / 2 + 0.5
      c.font = `700 ${namePx}px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`
      const nameText = `${r.name}: `
      c.fillStyle = r.colour
      c.fillText(nameText, box.x + labelPadX, baseY)
      const nw = c.measureText(nameText).width
      c.font = `500 ${taskPx}px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`
      c.fillStyle = COL.ink
      c.fillText(lines[0] ?? '', box.x + labelPadX + nw, baseY)
      if (lines[1]) c.fillText(lines[1], box.x + labelPadX, baseY + taskPx + 2)
    }

    // place names stay readable: skip a name that would sit under a robot label
    const placeFont = Math.max(7.5, Math.min(10.5, 6 + (L.baseW / 40) * 0.18))
    for (const [text, wx, wz] of MAP_PLACE_NAMES) {
      const [x, y] = L.screen(wx, wz)
      if (x < L.x + 8 || x > L.x + L.w - 8 || y < L.y + 6 || y > L.y + L.h - 6) continue
      c.font = `600 ${placeFont}px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`
      const tw = c.measureText(text).width + 5
      const th = placeFont + 4
      const placeBox = { x: x - tw / 2, y: y - th / 2, w: tw, h: th }
      const hitsRobot = drawn.some((r) => r.box && boxOverlap(placeBox, r.box))
      if (hitsRobot) continue
      textPill(c, text, x, y, placeFont, COL.inkDim, 600)
    }

    // speech bubbles: the real meeting or shared-job line this robot is saying
    const bubblePx = phone ? 10 : 11
    const bubbleFont = `500 ${bubblePx}px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`
    const bubbleMax = phone ? 180 : 280
    const placedBubbles: { x: number; y: number; w: number; h: number }[] = []
    for (const r of drawn) {
      if (!r.speech) continue
      c.font = bubbleFont
      const words = r.speech.split(/\s+/).filter(Boolean)
      const lines: string[] = []
      let cur = ''
      for (const word of words) {
        const next = cur ? `${cur} ${word}` : word
        if (c.measureText(next).width > bubbleMax - 12 && cur) {
          lines.push(cur)
          cur = word
        } else cur = next
      }
      if (cur) lines.push(cur)
      if (lines.length > 6) {
        lines.length = 6
        lines[5] = `${lines[5].replace(/[.\s]+$/, '')}…`
      }
      if (!lines.length) continue
      const textW = Math.max(...lines.map((line) => c.measureText(line).width))
      const bw = Math.min(bubbleMax, Math.ceil(textW + 12))
      const bh = lines.length * (bubblePx + 3) + 8
      const clampX = (x: number) => Math.max(L.x + 3, Math.min(x, L.x + L.w - bw - 3))
      const clampY = (y: number) => Math.max(L.y + 3, Math.min(y, L.y + L.h - bh - 3))
      const labelTop = r.box && r.box.y < r.screenY ? r.box.y : r.screenY - bodyR
      const candidates = [
        { x: clampX(r.screenX - bw / 2), y: clampY(labelTop - bh - 6) },
        { x: clampX(r.screenX + bodyR + 8), y: clampY(r.screenY - bh / 2) },
        { x: clampX(r.screenX - bodyR - 8 - bw), y: clampY(r.screenY - bh / 2) },
        { x: clampX(r.screenX - bw / 2), y: clampY(r.screenY + bodyR + 8) },
      ]
      const hitsAt = (x: number, y: number, box: { x: number; y: number; w: number; h: number }) =>
        x < box.x + box.w + 3 && x + bw + 3 > box.x && y < box.y + box.h + 3 && y + bh + 3 > box.y
      const blocked = (x: number, y: number) =>
        drawn.some((other) => other.box && hitsAt(x, y, other.box)) || placedBubbles.some((other) => hitsAt(x, y, other))
      let bx = candidates[0].x
      let by = candidates[0].y
      const nearSpeaker = (x: number, y: number) => Math.hypot(x + bw / 2 - r.screenX, y + bh / 2 - r.screenY) < 140
      let clear =
        candidates.find((spot) => !blocked(spot.x, spot.y) && nearSpeaker(spot.x, spot.y)) ||
        candidates.find((spot) => !blocked(spot.x, spot.y))
      if (!clear) {
        for (let y = L.y + 4; y <= L.y + L.h - bh - 4 && !clear; y += 10) {
          for (let x = L.x + 4; x <= L.x + L.w - bw - 4; x += 12) {
            if (!blocked(x, y)) {
              clear = { x, y }
              break
            }
          }
        }
      }
      if (clear) {
        bx = clear.x
        by = clear.y
      }
      placedBubbles.push({ x: bx, y: by, w: bw, h: bh })
      // Keep a robot label clear of the speech bubble that belongs to the talk.
      for (const other of drawn) {
        if (!other.box) continue
        const hit =
          bx < other.box.x + other.box.w + 3 &&
          bx + bw + 3 > other.box.x &&
          by < other.box.y + other.box.h + 3 &&
          by + bh + 3 > other.box.y
        if (!hit) continue
        const below = by + bh + 4
        if (below + other.box.h <= L.y + L.h - 4) other.box.y = below
        else other.box.y = Math.max(L.y + 4, by - other.box.h - 4)
      }
      c.fillStyle = 'rgba(244, 236, 220, 0.96)'
      rrect(c, bx, by, bw, bh, 7)
      c.fill()
      c.strokeStyle = r.colour
      c.lineWidth = 1.4
      rrect(c, bx + 0.5, by + 0.5, bw - 1, bh - 1, 7)
      c.stroke()
      c.beginPath()
      if (by + bh <= r.screenY - bodyR + 2) {
        c.moveTo(r.screenX - 4, by + bh)
        c.lineTo(r.screenX, Math.min(r.screenY - bodyR, by + bh + 7))
        c.lineTo(r.screenX + 4, by + bh)
      } else if (bx >= r.screenX) {
        c.moveTo(bx, r.screenY - 4)
        c.lineTo(Math.max(r.screenX + bodyR, bx - 7), r.screenY)
        c.lineTo(bx, r.screenY + 4)
      } else {
        c.moveTo(bx + bw, r.screenY - 4)
        c.lineTo(Math.min(r.screenX - bodyR, bx + bw + 7), r.screenY)
        c.lineTo(bx + bw, r.screenY + 4)
      }
      c.closePath()
      c.fillStyle = 'rgba(244, 236, 220, 0.96)'
      c.fill()
      c.fillStyle = '#1a1612'
      c.textAlign = 'left'
      c.textBaseline = 'top'
      lines.forEach((line, i) => c.fillText(line, bx + 6, by + 4 + i * (bubblePx + 3)))
    }

    // redraw labels after bubbles, in case a bubble moved a label
    for (const r of drawn) {
      const box = r.box
      if (!box) continue
      const bottomMid = box.y + box.h
      const cx = Math.max(box.x + 5, Math.min(box.x + box.w - 5, r.screenX))
      c.strokeStyle = r.colour
      c.globalAlpha = 0.7
      c.lineWidth = 1
      c.beginPath()
      c.moveTo(r.screenX, r.screenY)
      c.lineTo(cx, box.y < r.screenY ? bottomMid : box.y)
      c.stroke()
      c.globalAlpha = 1
      c.fillStyle = 'rgba(8, 12, 15, 0.9)'
      rrect(c, box.x, box.y, box.w, box.h, 5)
      c.fill()
      c.strokeStyle = r.colour
      c.lineWidth = 1
      c.globalAlpha = 0.75
      rrect(c, box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1, 5)
      c.stroke()
      c.globalAlpha = 1
      c.textAlign = 'left'
      c.textBaseline = 'middle'
      const baseY = box.y + box.h / 2 + 0.5
      c.font = `700 ${namePx}px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`
      const nameText = `${r.name}: `
      c.fillStyle = r.colour
      c.fillText(nameText, box.x + labelPadX, baseY)
      const nw = c.measureText(nameText).width
      c.font = `500 ${taskPx}px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`
      c.fillStyle = COL.ink
      c.fillText(r.labelText.slice(r.name.length + 2), box.x + labelPadX + nw, baseY)
    }

    drawCount += 1
    if (firstDrawMs === 0) firstDrawMs = Math.round(performance.now() * 10) / 10
    dirty = false

    // overlap / clip check for the live proof
    const liveBoxes = drawn.map((r) => r.box).filter((b): b is NonNullable<typeof b> => Boolean(b))
    let overlap = false
    for (let i = 0; i < liveBoxes.length; i++)
      for (let j = i + 1; j < liveBoxes.length; j++) if (boxOverlap(liveBoxes[i], liveBoxes[j], 0)) overlap = true
    // clipped means outside the map card itself, where the labels now live
    const clipped = liveBoxes.some(
      (b) => b.x < L.x - 0.01 || b.y < L.y - 0.01 || b.x + b.w > L.x + L.w + 0.01 || b.y + b.h > L.y + L.h + 0.01,
    )

    lastProbe = {
      active,
      webgl: Boolean(document.getElementById('view')),
      canvas: canvas.isConnected,
      cssW,
      cssH,
      dpr: Math.round(dpr * 100) / 100,
      draws: drawCount,
      rafRunning: rafId !== 0,
      moving: robots.some((r) => r.moving),
      talking: drawn.some((r) => r.speech),
      firstDrawMs,
      firstRobotsMs,
      mapRect: { x: Math.round(L.x * 10) / 10, y: Math.round(L.y * 10) / 10, w: Math.round(L.w * 10) / 10, h: Math.round(L.h * 10) / 10 },
      robots: drawn,
      labelsOverlap: overlap,
      labelsClipped: clipped,
      paused: pausedNow(),
    }
    ;(window as unknown as { __rivetMap?: MapProbe }).__rivetMap = lastProbe
  }

  function frame(stamp?: number): void {
    rafId = 0
    if (pausedNow()) {
      if (lastProbe) {
        lastProbe.paused = true
        lastProbe.rafRunning = false
      }
      return
    }
    const ts = typeof stamp === 'number' ? stamp : performance.now()
    const dt = lastFrame ? Math.min(0.1, (ts - lastFrame) / 1000) : 0
    lastFrame = ts
    const moving = stepRobots(dt)
    const talking = robots.some((r) => speechLine(state, r.name))
    if (dirty || moving || talking) draw()
    if ((moving || talking) && !pausedNow()) {
      rafId = requestAnimationFrame(frame)
      if (lastProbe) lastProbe.rafRunning = true
    } else {
      lastFrame = 0
    }
  }

  function schedule(): void {
    if (disposed) return
    if (pausedNow()) {
      if (rafId) cancelAnimationFrame(rafId)
      rafId = 0
      dirty = true
      if (lastProbe) {
        lastProbe.paused = true
        lastProbe.rafRunning = false
      }
      return
    }
    dirty = true
    if (rafId) return
    lastFrame = 0
    rafId = requestAnimationFrame(frame)
  }

  /** Call when a covering page closes or the size changes: draw once, then run only while moving. */
  function refresh(): void {
    if (disposed) return
    active = true
    resize()
    dirty = true
    if (pausedNow()) {
      if (rafId) cancelAnimationFrame(rafId)
      rafId = 0
      // Opening the phone sheet resizes the stage and clears the canvas. Draw
      // the last map once so the strip above the sheet is not a blank hole.
      draw()
      if (lastProbe) {
        lastProbe.paused = true
        lastProbe.rafRunning = false
      }
      return
    }
    // draw once now if no frame is scheduled; frames continue only while robots move
    if (!rafId) {
      draw()
      if (robots.some((r) => r.moving || speechLine(state, r.name))) schedule()
    }
  }

  // click or tap a robot or its label opens that robot's own page
  const click = (e: MouseEvent): void => {
    if (pausedNow()) return
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const r = lastProbe?.robots ?? []
    // a label is a big easy target too
    const inLabel = r.find((b) => b.box && x >= b.box.x && x <= b.box.x + b.box.w && y >= b.box.y && y <= b.box.y + b.box.h)
    if (inLabel) {
      opts.onRobotClick(inLabel.key)
      return
    }
    let best: RobotKey | null = null
    let bestD = 20
    for (const b of r) {
      const d = Math.hypot(x - b.screenX, y - b.screenY)
      if (d < bestD) {
        bestD = d
        best = b.key
      }
    }
    if (best) opts.onRobotClick(best)
  }
  const hover = (e: MouseEvent): void => {
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const r = lastProbe?.robots ?? []
    const hit = r.some((b) => Math.hypot(x - b.screenX, y - b.screenY) < 16 || (b.box && x >= b.box.x && x <= b.box.x + b.box.w && y >= b.box.y && y <= b.box.y + b.box.h))
    canvas.style.cursor = hit ? 'pointer' : 'default'
  }
  canvas.addEventListener('click', click)
  canvas.addEventListener('mousemove', hover)

  const onResize = (): void => {
    resize()
    dirty = true
    if (pausedNow()) return
    if (!rafId) schedule()
  }
  const onVisibility = (): void => {
    if (document.hidden) {
      if (rafId) cancelAnimationFrame(rafId)
      rafId = 0
    } else {
      refresh()
    }
  }
  window.addEventListener('resize', onResize)
  document.addEventListener('visibilitychange', onVisibility)
  const stageNode = canvas.parentElement
  let ro: ResizeObserver | null = null
  if (stageNode && typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => onResize())
    ro.observe(canvas)
  }

  // first light: the map is drawn before any state file has answered
  resize()
  draw()

  return {
    setState,
    refresh,
    dispose: () => {
      disposed = true
      if (rafId) cancelAnimationFrame(rafId)
      rafId = 0
      canvas.removeEventListener('click', click)
      canvas.removeEventListener('mousemove', hover)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
      ro?.disconnect()
    },
  }
}

/** A few real places that are not rooms, for tests and for map readers. */
export const MAP_SPOT_KEYS = SPOTS.map((s) => s.key)

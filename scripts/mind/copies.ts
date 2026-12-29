/**
 * Piece 83: art that spreads, and minds that change.
 *
 * Every finished painting is kept in the gallery with its real maker, day,
 * hour, shapes, colours and caption. A robot can make its own version of a
 * painting it really saw at a showing or during a real gallery look. The copy
 * records how many shapes and colours differ and one take-line in the copier's
 * own words. That take-line can be told under the piece 81 two-hop rule.
 *
 * A robot can change one thing it holds for a real cause: a disagreement it
 * heard, a telling, a passed or broken rule, a copy it made, or a page it read.
 * The old position stays in the mind-change history. No model call is made.
 */
import type {
  CopyChainLink,
  CopyDifference,
  CopySource,
  CopyTell,
  CreatureState,
  Cult,
  Drawing,
  GalleryEntry,
  GalleryLook,
  MindChange,
  MindChangeCause,
  MindChangeCauseKind,
  MindChangeKind,
  PaintingCopy,
  PaletteKey,
  Rite,
  RobotEvent,
  Shape,
  Showing,
  SocietyRef,
} from '../../shared/types'
import type { Made } from '../../shared/zoo'
import { spotOf } from '../../shared/zoo'
import {
  canonicalName,
  idOfName,
  agreeIdea,
  disagreeIdea,
  dropIdea,
  ideaMatchesText,
  likeThingOf,
  pushEvent,
  remember,
  setActor,
} from './ideas'
import { agreeBelief, disagreeBelief, ensurePiece80, joinReligionFollower, leaveCult, leaveReligion, liveReligionForBelief, maybeFormReligions } from './belief'
import { ensurePiece82, holdDisagreement, MAX_TELL_HOPS } from './computer'

export const MAX_COPIES = 60
export const MAX_MIND_CHANGES = 100
export const MAX_GALLERY = 200
export const MAX_COPY_TELLS = 80
export const MAX_GALLERY_LOOKS = 120
export const SAME_TARGET_COOLDOWN_DAYS = 3
export const MAX_MIND_CHANGES_PER_DAY = 1

const PALETTE_KEYS: PaletteKey[] = ['wall', 'wood', 'dark', 'iron', 'glow', 'plant', 'cloth', 'sky', 'sea', 'paper', 'snow']
const ROBOT_NAMES: Record<string, string> = { rivet: 'Rivet', cog: 'Cog', pip: 'Pip', moss: 'Moss', ruby: 'Ruby' }

type Style = { subject: string; colors: PaletteKey[]; accent: PaletteKey; shapes: Shape['k'][] }
const STYLES: Record<string, Style> = {
  rivet: { subject: 'the bean row', colors: ['sky', 'plant', 'glow', 'paper'], accent: 'plant', shapes: ['rect', 'circ', 'tri'] },
  cog: { subject: 'the sandbox', colors: ['iron', 'wood', 'glow', 'wall'], accent: 'wood', shapes: ['rect', 'line', 'tri'] },
  pip: { subject: 'the greenhouse', colors: ['sky', 'sea', 'snow', 'plant'], accent: 'sea', shapes: ['cloud', 'rect', 'circ'] },
  moss: { subject: 'the garden bed', colors: ['plant', 'wood', 'paper', 'sky'], accent: 'plant', shapes: ['line', 'tri', 'circ'] },
  ruby: { subject: 'the pond', colors: ['cloth', 'glow', 'sea', 'sky'], accent: 'cloth', shapes: ['circ', 'tri', 'line'] },
}

const clean = (v: unknown, max = 240): string =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

const slug = (s: unknown): string =>
  clean(s, 80)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item'

const isoOf = (at: Date | string): string => {
  const d = at instanceof Date ? at : new Date(at)
  return Number.isFinite(d.getTime()) ? d.toISOString() : new Date().toISOString()
}
const dayOf = (state: CreatureState): number => Number(state.day) || 0
const hourOf = (at: Date | string): number => {
  const d = at instanceof Date ? at : new Date(at)
  return Number.isFinite(d.getTime()) ? d.getUTCHours() : 0
}

const hash = (s: string): number => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

const cloneDrawing = (d: Drawing): Drawing => JSON.parse(JSON.stringify(d)) as Drawing
const round3 = (n: number): number => Math.round(n * 1000) / 1000
const clamp01 = (n: number): number => Math.max(0.03, Math.min(0.97, round3(n)))
const colorsOf = (d: Drawing): PaletteKey[] =>
  Array.from(new Set((d.shapes ?? []).map((s) => s && s.color).filter(Boolean) as PaletteKey[]))
const shapeKindsOf = (d: Drawing): string[] => (d.shapes ?? []).map((s) => String(s?.k ?? 'shape'))

function labelOf(place: string): string {
  try {
    return spotOf(place as Parameters<typeof spotOf>[0]).label
  } catch {
    return 'the yard'
  }
}

export function allRobotNames(state: CreatureState): string[] {
  const names = [clean(state.name || 'Rivet', 40) || 'Rivet']
  for (const id of ['cog', 'pip', 'moss', 'ruby'] as const) {
    const found = (state.neighbours ?? []).find((r) => r && r.id === id)
    names.push(found?.name || ROBOT_NAMES[id])
  }
  return names
}

function robotIdOf(state: CreatureState, name: string): string {
  return idOfName(state, name)
}

function styleOf(state: CreatureState, id: string, name: string): Style {
  return STYLES[id] ?? { ...STYLES.rivet, subject: clean(likeThingOf(state, name), 60) || STYLES.rivet.subject }
}

function madePaintings(state: CreatureState): Made[] {
  return ((state as unknown as { made?: Made[] }).made ?? []).filter(
    (m) => m && m.kind === 'painting' && m.drawing && Array.isArray(m.drawing.shapes),
  )
}

export function paintingMakerId(state: CreatureState, m: Made): string {
  if (m.by) return idOfName(state, m.by)
  const id = String(m.id ?? '')
  for (const rid of ['cog', 'pip', 'moss', 'ruby'] as const) {
    if (id.startsWith(`painting-${rid}-`)) return rid
  }
  return 'rivet'
}

export function paintingMakerName(state: CreatureState, m: Made): string {
  return canonicalName(state, paintingMakerId(state, m))
}

function dayOfAt(state: CreatureState, at: string): number {
  const ms = Date.parse(String(at ?? ''))
  if (!Number.isFinite(ms)) return dayOf(state)
  const currentKey = clean(state.localDate, 10) || clean(state.lastTick, 10)
  const key = clean(at, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(currentKey) && /^\d{4}-\d{2}-\d{2}$/.test(key)) {
    const cur = Date.parse(`${currentKey}T00:00:00Z`)
    const then = Date.parse(`${key}T00:00:00Z`)
    if (Number.isFinite(cur) && Number.isFinite(then)) return dayOf(state) - Math.round((cur - then) / 86_400_000)
  }
  const last = Date.parse(String(state.lastTick ?? ''))
  if (Number.isFinite(last)) return dayOf(state) - Math.floor((last - ms) / 86_400_000)
  return dayOf(state)
}

/* ------------------------------------------------------------ migration ---- */

function ensureArray(state: CreatureState, key: 'gallery' | 'galleryLooks' | 'copies' | 'copyTells' | 'mindChanges'): boolean {
  let changed = false
  const raw = (state as unknown as Record<string, unknown>)[key]
  if (!Array.isArray(raw)) {
    ;(state as unknown as Record<string, unknown>)[key] = []
    changed = true
  } else if (raw.some((x) => !x || typeof x !== 'object')) {
    ;(state as unknown as Record<string, unknown>)[key] = raw.filter((x) => x && typeof x === 'object')
    changed = true
  }
  return changed
}

function galleryEntryFromMade(state: CreatureState, m: Made, copyId?: string): GalleryEntry | null {
  if (!m || !m.kind || !m.drawing || !Array.isArray(m.drawing.shapes)) return null
  const byId = paintingMakerId(state, m)
  const by = paintingMakerName(state, m)
  const at = isoOf(m.at || state.lastTick || new Date())
  const day = Number.isFinite(Number(m.day)) && Number(m.day) > 0 ? Number(m.day) : dayOfAt(state, at)
  const hour = Number.isFinite(Number(m.hour)) ? Number(m.hour) : hourOf(at)
  const title = clean(m.title || m.subject || 'a painting', 120) || 'a painting'
  const subject = clean(m.subject || m.title || 'a painting', 100) || 'a painting'
  const caption = clean(m.caption || m.title || m.subject || 'a painting', 180) || title
  const drawing = cloneDrawing(m.drawing)
  const entry: GalleryEntry = {
    id: `gallery-${slug(m.id)}`,
    paintingId: m.id,
    by,
    byId,
    at,
    day,
    hour,
    title,
    subject,
    caption,
    drawing,
    shapeCount: drawing.shapes.length,
    shapeKinds: shapeKindsOf(drawing),
    colors: colorsOf(drawing),
  }
  if (m.copyOf) entry.copyOf = m.copyOf
  if (copyId) entry.copyId = copyId
  return entry
}

/** Add every finished painting that is missing from the gallery. Newest first. */
export function syncGallery(state: CreatureState): boolean {
  let changed = ensureArray(state, 'gallery')
  const gallery = state.gallery ?? []
  const seen = new Set(gallery.map((g) => g && g.paintingId).filter(Boolean))
  for (const m of madePaintings(state)) {
    if (seen.has(m.id)) continue
    const copy = (state.copies ?? []).find((c) => c && c.paintingId === m.id)
    const entry = galleryEntryFromMade(state, m, copy?.id)
    if (!entry) continue
    let id = entry.id
    let n = 1
    while (gallery.some((g) => g && g.id === id)) id = `${entry.id}-${++n}`
    entry.id = id
    gallery.push(entry)
    seen.add(m.id)
    changed = true
  }
  if (changed) {
    gallery.sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
    state.gallery = gallery.slice(0, MAX_GALLERY)
  }
  return changed
}

export function enforcePiece83Caps(state: CreatureState): void {
  if (Array.isArray(state.gallery)) {
    state.gallery = [...state.gallery]
      .filter((g) => g && typeof g === 'object')
      .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
      .slice(0, MAX_GALLERY)
  }
  if (Array.isArray(state.copies)) state.copies = state.copies.filter((x) => x && typeof x === 'object').slice(-MAX_COPIES)
  if (Array.isArray(state.mindChanges)) state.mindChanges = state.mindChanges.filter((x) => x && typeof x === 'object').slice(-MAX_MIND_CHANGES)
  if (Array.isArray(state.copyTells)) state.copyTells = state.copyTells.filter((x) => x && typeof x === 'object').slice(-MAX_COPY_TELLS)
  if (Array.isArray(state.galleryLooks)) state.galleryLooks = state.galleryLooks.filter((x) => x && typeof x === 'object').slice(-MAX_GALLERY_LOOKS)
}

/**
 * Piece 83 migration: schema version 7 with safe defaults. A v6 live file keeps
 * every existing question, session, learning, tell, disagreement, custom,
 * belief, cult, rule, idea, showing and unknown field; old made paintings are
 * copied into the gallery, newer fields get empty lists.
 */
export function ensurePiece83(state: CreatureState, _now: Date = new Date()): boolean {
  let changed = false
  if (Number(state.version) < 7) {
    state.version = 7
    changed = true
  }
  changed = ensureArray(state, 'gallery') || changed
  changed = ensureArray(state, 'galleryLooks') || changed
  changed = ensureArray(state, 'copies') || changed
  changed = ensureArray(state, 'copyTells') || changed
  changed = ensureArray(state, 'mindChanges') || changed
  for (const cult of state.cults ?? []) {
    for (const rite of cult?.rites ?? []) {
      if (!Array.isArray(rite.breaks)) {
        rite.breaks = []
        changed = true
      }
    }
  }
  changed = syncGallery(state) || changed
  const beforeCaps = JSON.stringify([
    (state.gallery ?? []).length,
    (state.copies ?? []).length,
    (state.mindChanges ?? []).length,
    (state.copyTells ?? []).length,
    (state.galleryLooks ?? []).length,
  ])
  enforcePiece83Caps(state)
  const afterCaps = JSON.stringify([
    (state.gallery ?? []).length,
    (state.copies ?? []).length,
    (state.mindChanges ?? []).length,
    (state.copyTells ?? []).length,
    (state.galleryLooks ?? []).length,
  ])
  if (beforeCaps !== afterCaps) changed = true
  return changed
}

/* --------------------------------------------------------------- gallery ---- */

export function galleryEntryOf(state: CreatureState, paintingId: string): GalleryEntry | null {
  ensureArray(state, 'gallery')
  let entry = (state.gallery ?? []).find((g) => g && g.paintingId === paintingId) ?? null
  if (!entry) {
    syncGallery(state)
    entry = (state.gallery ?? []).find((g) => g && g.paintingId === paintingId) ?? null
  }
  return entry
}

export function galleryNewest(state: CreatureState, limit = MAX_GALLERY): GalleryEntry[] {
  ensurePiece83(state)
  return [...(state.gallery ?? [])]
    .filter((g) => g && g.drawing)
    .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
    .slice(0, limit)
}

/** A real look at one picture in the gallery. No look means no copy from the gallery. */
export function lookAtGallery(
  state: CreatureState,
  opts: { by: string; paintingId: string; at?: Date | string },
): { look: GalleryLook | null; why: string } {
  ensurePiece83(state)
  const by = canonicalName(state, opts.by)
  const entry = galleryEntryOf(state, opts.paintingId)
  if (!entry) return { look: null, why: 'that painting is not in the gallery' }
  if (!by) return { look: null, why: 'a robot is missing' }
  const at = opts.at ? isoOf(opts.at) : new Date().toISOString()
  const day = dayOf(state)
  let id = `look-${Date.parse(at) || Date.now()}-${slug(by)}-${slug(opts.paintingId)}`
  let n = 1
  while ((state.galleryLooks ?? []).some((x) => x && x.id === id)) {
    id = `look-${Date.parse(at) || Date.now()}-${slug(by)}-${slug(opts.paintingId)}-${++n}`
  }
  const look: GalleryLook = { id, at, day, by, paintingId: entry.paintingId, caption: entry.caption, subject: entry.subject }
  state.galleryLooks = [...(state.galleryLooks ?? []), look]
  remember(state, by, at, `I looked at "${entry.caption}" by ${entry.by} in the gallery.`)
  enforcePiece83Caps(state)
  return { look, why: '' }
}

/* ------------------------------------------------------------ differences ---- */

function shapeSig(s: Shape): string {
  return JSON.stringify([
    s.k,
    round3(Number(s.x) || 0),
    round3(Number(s.y) || 0),
    round3(Number(s.w) || 0),
    round3(Number(s.h) || 0),
    s.color,
    round3(Number(s.rot) || 0),
    round3(Number(s.curve) || 0),
  ])
}

/** How many shapes and colours differ, stored plainly on the copy. */
export function measureDrawingDifference(original: Drawing, copy: Drawing): CopyDifference {
  const a = original.shapes ?? []
  const b = copy.shapes ?? []
  const n = Math.max(a.length, b.length)
  let shapesDiffer = 0
  for (let i = 0; i < n; i++) {
    if (!a[i] || !b[i] || shapeSig(a[i]) !== shapeSig(b[i])) shapesDiffer += 1
  }
  const ca = new Set(colorsOf(original))
  const cb = new Set(colorsOf(copy))
  let colorsDiffer = 0
  for (const c of ca) if (!cb.has(c)) colorsDiffer += 1
  for (const c of cb) if (!ca.has(c)) colorsDiffer += 1
  return {
    shapesDiffer,
    colorsDiffer,
    originalShapes: a.length,
    copyShapes: b.length,
    originalColors: ca.size,
    copyColors: cb.size,
  }
}

export function drawingsIdentical(a: Drawing, b: Drawing): boolean {
  const d = measureDrawingDifference(a, b)
  return d.shapesDiffer === 0 && d.colorsDiffer === 0
}

function ownSubjectFor(
  state: CreatureState,
  byId: string,
  name: string,
  originalCaption: string,
  originalSubject: string,
): string {
  const history = madePaintings(state)
    .filter((m) => paintingMakerId(state, m) === byId)
    .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
  for (const m of history) {
    const s = clean(m.subject || m.title, 70)
    if (s && s.toLowerCase() !== originalSubject.toLowerCase() && s.toLowerCase() !== originalCaption.toLowerCase()) return s
  }
  const liked = clean(likeThingOf(state, name), 60)
  if (liked && liked.toLowerCase() !== originalSubject.toLowerCase()) return liked
  return styleOf(state, byId, name).subject
}

/**
 * The robot's own version: own subject, own shape habits and own colours.
 * Adds one signature shape and repaints any copy that comes out identical.
 */
export function makeOwnCopyDrawing(
  state: CreatureState,
  byName: string,
  original: Drawing,
  draft?: Drawing,
): { drawing: Drawing; repainted: boolean; repaintedNote?: string } {
  const id = robotIdOf(state, byName)
  const name = canonicalName(state, byName)
  const style = styleOf(state, id, name)
  const origColors = new Set(colorsOf(original))

  const paintOwn = (): Drawing => {
    const out = cloneDrawing(original)
    const shapes = out.shapes ?? []
    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i]
      if (!s) continue
      const palette = [...style.colors, style.accent]
      let pick = palette[hash(`${id}:${i}:${s.color}`) % palette.length]
      if (pick === s.color) {
        const at = palette.findIndex((c) => c !== s.color)
        pick = at >= 0 ? palette[at] : s.color
      }
      if (i === 0 && pick === s.color) pick = palette.find((c) => c !== s.color) ?? pick
      const next: Shape = { ...s, color: pick }
      const roll = hash(`${id}:${i}:shape:${s.k}`)
      if (i % 2 === 0 || roll % 3 === 0) {
        const kinds = style.shapes
        const k = kinds[(roll + i) % kinds.length] as Shape['k']
        if (k && k !== s.k) next.k = k
      }
      if (roll % 2 === 0 || i === 0) {
        next.x = clamp01((Number(s.x) || 0.5) + (roll % 2 ? 0.035 : -0.035))
        next.y = clamp01((Number(s.y) || 0.5) + (roll % 3 === 0 ? 0.025 : -0.025))
      }
      if (i === 1) {
        next.w = clamp01((Number(s.w) || 0.2) + 0.03)
        next.h = clamp01((Number(s.h) || 0.2) + 0.02)
      }
      shapes[i] = next
    }
    const sigKind = style.shapes[hash(`${id}:signature`) % style.shapes.length] as Shape['k']
    const freshColor = PALETTE_KEYS.find((c) => !origColors.has(c)) ?? style.accent
    shapes.push({
      k: sigKind,
      x: 0.2 + (hash(`${id}:x`) % 60) / 100,
      y: 0.78 + (hash(`${id}:y`) % 12) / 100,
      w: 0.16 + (hash(`${id}:w`) % 10) / 100,
      h: 0.11 + (hash(`${id}:h`) % 8) / 100,
      color: freshColor,
      outline: true,
    })
    out.shapes = shapes
    return out
  }

  const forceColorDifference = (drawing: Drawing): Drawing => {
    const diff = measureDrawingDifference(original, drawing)
    if (diff.colorsDiffer > 0) return drawing
    const used = colorsOf(drawing)
    if (used.length > 1) {
      const drop = used[0]
      const keep = used.find((c) => c !== drop) ?? drop
      for (const s of drawing.shapes ?? []) if (s.color === drop) s.color = keep
    } else if (used.length === 1) {
      const drop = used[0]
      const alt = PALETTE_KEYS.find((c) => c !== drop) ?? drop
      for (const s of drawing.shapes ?? []) if (s.color === drop) s.color = alt
    }
    return drawing
  }

  let drawing: Drawing = draft ? cloneDrawing(draft) : paintOwn()
  let repainted = false
  let repaintedNote: string | undefined
  if (draft) {
    const first = measureDrawingDifference(original, drawing)
    if (first.shapesDiffer === 0 && first.colorsDiffer === 0) {
      repainted = true
      repaintedNote = 'the first copy came out identical, so I repainted it with my own shapes and colours'
      drawing = paintOwn()
    } else if (first.shapesDiffer === 0 || first.colorsDiffer === 0) {
      repainted = true
      repaintedNote = 'the copy was too close, so I repainted it with my own choices'
      drawing = paintOwn()
    }
  }
  let diff = measureDrawingDifference(original, drawing)
  if (diff.shapesDiffer === 0) {
    drawing.shapes.push({
      k: style.shapes[0] as Shape['k'],
      x: 0.8,
      y: 0.86,
      w: 0.14,
      h: 0.1,
      color: style.accent,
      outline: true,
    })
  }
  if (measureDrawingDifference(original, drawing).colorsDiffer === 0) drawing = forceColorDifference(drawing)
  diff = measureDrawingDifference(original, drawing)
  if (diff.shapesDiffer === 0 || diff.colorsDiffer === 0) {
    const s = drawing.shapes[0]
    if (s) {
      s.k = s.k === 'circ' ? 'rect' : 'circ'
      s.color = PALETTE_KEYS.find((c) => c !== s.color) ?? s.color
    }
  }
  return { drawing, repainted, ...(repaintedNote ? { repaintedNote } : {}) }
}

/* --------------------------------------------------------------- copying ---- */

export type CopyResult = { copy: PaintingCopy | null; why: string; event?: RobotEvent }

function sourceFor(
  state: CreatureState,
  by: string,
  originalPaintingId: string,
  wanted: { kind: 'showing' | 'gallery'; id?: string },
): { source: CopySource | null; why: string } {
  if (wanted.kind === 'showing') {
    const list = (state.showings ?? [])
      .filter(
        (s): s is Showing =>
          Boolean(s) &&
          s.outcome === 'shown' &&
          s.paintingId === originalPaintingId &&
          canonicalName(state, s.to) === by &&
          (!wanted.id || s.id === wanted.id),
      )
      .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
    const s = list[0]
    if (!s) return { source: null, why: `${by} has not really seen that painting at a showing` }
    return {
      source: {
        kind: 'showing',
        id: s.id,
        at: s.at,
        day: Number(s.day) || dayOf(state),
        text: `${s.from} showed ${by} "${s.title}" on day ${Number(s.day) || dayOf(state)}`,
      },
      why: '',
    }
  }
  const list = (state.galleryLooks ?? [])
    .filter(
      (l): l is GalleryLook =>
        Boolean(l) &&
        l.paintingId === originalPaintingId &&
        canonicalName(state, l.by) === by &&
        (!wanted.id || l.id === wanted.id),
    )
    .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
  const l = list[0]
  if (!l) return { source: null, why: `${by} has not looked at that painting in the gallery` }
  return {
    source: {
      kind: 'gallery',
      id: l.id,
      at: l.at,
      day: Number(l.day) || dayOf(state),
      text: `${by} looked at "${l.caption}" in the gallery on day ${Number(l.day) || dayOf(state)}`,
    },
    why: '',
  }
}

/**
 * One robot paints its own version of another robot's really seen painting.
 * Refuses without a real showing or gallery look, without a cause, or when the
 * robot already copied once today. The copy is saved in made, gallery and copies.
 */
export function copyPainting(
  state: CreatureState,
  opts: {
    by: string
    originalPaintingId: string
    source: { kind: 'showing' | 'gallery'; id?: string }
    at?: Date | string
    /** optional first draft, used to prove an identical draft is repainted */
    draft?: Drawing
  },
): CopyResult {
  ensurePiece83(state)
  const by = canonicalName(state, opts.by)
  if (!by) return { copy: null, why: 'a robot is missing' }
  const byId = idOfName(state, by)
  const entry = galleryEntryOf(state, opts.originalPaintingId)
  if (!entry) return { copy: null, why: 'that painting is not in the gallery' }
  const originalMade = madePaintings(state).find((m) => m.id === entry.paintingId)
  const originalBy = entry.by
  if (idOfName(state, originalBy) === byId || (originalMade && paintingMakerId(state, originalMade) === byId)) {
    return { copy: null, why: "a robot copies another robot's painting, not its own" }
  }
  const { source, why: noSource } = sourceFor(state, by, entry.paintingId, opts.source)
  if (!source) return { copy: null, why: noSource || 'no real seen painting' }
  const day = dayOf(state)
  if ((state.copies ?? []).some((c) => c && c.by === by && Number(c.day) === day)) {
    return { copy: null, why: `${by} already copied one painting today` }
  }
  const atDate = opts.at ? new Date(opts.at) : new Date()
  const iso = isoOf(atDate)
  const hour = Number.isFinite(Number(atDate.getTime())) ? atDate.getUTCHours() : hourOf(iso)
  const originalCaption = clean(entry.caption || entry.title || entry.subject, 180)
  const originalSubject = clean(entry.subject || entry.title || 'a painting', 100)
  const ownSubject = ownSubjectFor(state, byId, by, originalCaption, originalSubject)
  const made = makeOwnCopyDrawing(state, by, entry.drawing, opts.draft)
  const difference = measureDrawingDifference(entry.drawing, made.drawing)
  if (difference.shapesDiffer === 0 && difference.colorsDiffer === 0) {
    return { copy: null, why: 'the copy came out identical and could not be made its own' }
  }
  const sourceIsCopy = Boolean(entry.copyId)
  const quotedOriginal = sourceIsCopy ? clean(entry.subject || entry.title || 'a painting', 100) : originalCaption
  const shortOriginal = sourceIsCopy ? clean(originalSubject, 80) : originalCaption
  const ownThing = clean(ownSubject.replace(/^the\s+/i, ''), 70) || 'picture'
  const title = clean(`my ${ownThing} after ${originalBy}'s ${shortOriginal}`, 110) || `my ${ownThing}`
  const caption = clean(`my ${ownThing}, after ${originalBy}'s "${shortOriginal}"`, 180)
  const copyIdBase = `copy-${Date.parse(iso) || Date.now()}-${slug(by)}-${slug(entry.paintingId)}`
  let copyId = copyIdBase
  let n = 1
  while ((state.copies ?? []).some((c) => c && c.id === copyId)) copyId = `${copyIdBase}-${++n}`
  let paintingId = `painting-${byId}-${Date.parse(iso) || Date.now()}`
  let pn = 1
  const madeList = (state as unknown as { made?: Made[] }).made ?? []
  while (madeList.some((m) => m && m.id === paintingId)) {
    paintingId = `painting-${byId}-${Date.parse(iso) || Date.now()}-${++pn}`
  }
  made.drawing.title = title
  const ownColors = colorsOf(made.drawing).slice(0, 3)
  const takeLine = clean(
    `I liked ${originalSubject} in "${quotedOriginal}" by ${originalBy}, so I changed ${difference.shapesDiffer} shape${difference.shapesDiffer === 1 ? '' : 's'} and ${difference.colorsDiffer} colour${difference.colorsDiffer === 1 ? '' : 's'} to paint my ${ownThing} with ${ownColors.join(' and ')}.`,
    400,
  )
  const madeRecord: Made = {
    id: paintingId,
    at: iso,
    kind: 'painting',
    title,
    subject: ownSubject,
    caption,
    drawing: made.drawing,
    day,
    hour,
    by,
    place: 'artstudio',
    copyOf: entry.paintingId,
  }
  ;(state as unknown as { made?: Made[] }).made = [...madeList, madeRecord]
  const refs: SocietyRef[] = [
    { source: 'copy', id: copyId, at: iso, day, text: takeLine, names: [by, originalBy] },
    { source: 'gallery', id: entry.id, at: entry.at, day: entry.day, text: originalCaption, names: [originalBy] },
    { source: source.kind === 'showing' ? 'copy' : 'gallery', id: source.id, at: source.at, day: source.day, text: source.text, names: [by, originalBy] },
  ]
  const copy: PaintingCopy = {
    id: copyId,
    at: iso,
    day,
    hour,
    by,
    byId,
    paintingId,
    originalPaintingId: entry.paintingId,
    originalBy,
    originalTitle: entry.title,
    originalSubject,
    originalCaption,
    source,
    title,
    subject: ownSubject,
    caption,
    drawing: made.drawing,
    difference,
    takeLine,
    repainted: made.repainted,
    ...(made.repaintedNote ? { repaintedNote: made.repaintedNote } : {}),
    refs,
  }
  state.copies = [...(state.copies ?? []), copy]
  const galleryEntry = galleryEntryFromMade(state, madeRecord, copyId)
  if (galleryEntry) {
    let gid = galleryEntry.id
    let gn = 1
    while ((state.gallery ?? []).some((g) => g && g.id === gid)) gid = `${galleryEntry.id}-${++gn}`
    galleryEntry.id = gid
    state.gallery = [...(state.gallery ?? []), galleryEntry]
  }
  const event = pushEvent(
    state,
    'copy',
    `${by} painted "${title}" after ${originalBy}'s "${originalCaption}": ${takeLine}`,
    [by, originalBy],
    iso,
    'artstudio',
    labelOf('artstudio'),
    [{ who: by, text: takeLine }],
  )
  remember(state, by, iso, `I painted my own copy "${caption}": ${takeLine}`)
  remember(state, originalBy, iso, `${by} painted a copy after my "${originalCaption}": ${takeLine}`)
  setActor(state, by, iso, {
    place: 'artstudio',
    activity: `painting my copy of "${originalCaption}"`,
    lastAction: 'copy',
    lastResult: takeLine,
    thought: takeLine,
  })
  enforcePiece83Caps(state)
  return { copy, why: '', event }
}

/* ---------------------------------------------------------- copy telling ---- */

/** Tell a copy take-line under the piece 81 hop rule: origin, hop 1, hop 2, no more. */
export function tellCopy(
  state: CreatureState,
  copyOrTellId: string,
  fromRaw: string,
  toRaw: string,
  at: Date | string = new Date(),
): { tell: CopyTell | null; why: string } {
  ensurePiece83(state)
  ensurePiece82(state, at instanceof Date ? at : new Date(at))
  const from = canonicalName(state, fromRaw)
  const to = canonicalName(state, toRaw)
  if (!from || !to) return { tell: null, why: 'a robot is missing' }
  if (from === to) return { tell: null, why: 'a robot cannot tell itself' }
  let root = (state.copies ?? []).find((c) => c && c.id === copyOrTellId) ?? null
  if (!root) {
    const earlier = (state.copyTells ?? []).find((t) => t && t.id === copyOrTellId)
    if (earlier) root = (state.copies ?? []).find((c) => c && c.id === earlier.rootCopyId) ?? null
  }
  if (!root) return { tell: null, why: 'that copy story is not real' }
  let hop = 1
  let chainPrev: CopyChainLink[] = []
  if (from !== root.by) {
    const incoming = (state.copyTells ?? [])
      .filter((t) => t && t.rootCopyId === root!.id && t.to === from)
      .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))[0]
    if (!incoming) return { tell: null, why: `${from} has not heard that copy story` }
    hop = incoming.hop + 1
    if (hop > MAX_TELL_HOPS) return { tell: null, why: 'a copy story can be told at most two hops' }
    if (incoming.chain.length !== incoming.hop) return { tell: null, why: 'the copy telling chain is broken' }
    chainPrev = incoming.chain
  }
  if (to === root.by) return { tell: null, why: 'a copy story is never told back to its maker' }
  const known = (state.copyTells ?? []).some((t) => t && t.rootCopyId === root!.id && t.to === to)
  if (known) return { tell: null, why: `${to} already knows that copy story` }
  const iso = isoOf(at)
  const day = dayOf(state)
  let id = `copy-tell-${Date.parse(iso) || Date.now()}-${slug(from)}-${slug(to)}`
  let n = 1
  while ((state.copyTells ?? []).some((t) => t && t.id === id)) {
    id = `copy-tell-${Date.parse(iso) || Date.now()}-${slug(from)}-${slug(to)}-${++n}`
  }
  const link: CopyChainLink = { hop, from, to, at: iso, day, copyId: root.id }
  const chain = [...chainPrev, link]
  const words =
    hop === 1
      ? clean(`I told ${to} about my copy "${root.caption}": ${root.takeLine}`, 420)
      : clean(
          `I passed on to ${to} what ${chainPrev[chainPrev.length - 1]?.from || 'another robot'} told me about "${root.caption}": ${root.takeLine}`,
          420,
        )
  const tell: CopyTell = {
    id,
    at: iso,
    day,
    copyId: root.id,
    rootCopyId: root.id,
    originRobot: root.by,
    from,
    to,
    hop: hop as 1 | 2,
    words,
    chain,
    refs: [
      { source: 'copy', id: root.id, at: root.at, day: root.day, text: root.takeLine, names: [root.by] },
      { source: 'copy', id, at: iso, day, text: words, names: [from, to] },
      ...chainPrev.map((x) => ({
        source: 'copy' as const,
        id: `${x.copyId}-${x.hop}-${x.from}-${x.to}`,
        at: x.at,
        day: x.day,
        text: root!.takeLine,
        names: [x.from, x.to],
      })),
    ],
  }
  state.copyTells = [...(state.copyTells ?? []), tell]
  pushEvent(
    state,
    'copy',
    `${from} told ${to} about the copy "${root.caption}" (hop ${hop}): ${root.takeLine}`,
    [from, to],
    iso,
    String(state.place ?? 'middle'),
    labelOf(String(state.place ?? 'middle')),
    [{ who: from, text: words }],
  )
  remember(state, from, iso, words)
  remember(state, to, iso, `${from} told me about the copy "${root.caption}": ${root.takeLine}`)
  enforcePiece83Caps(state)
  return { tell, why: '' }
}

/* ----------------------------------------------------------- mind changes ---- */

export type ChangeMindOpts = {
  who: string
  kind: MindChangeKind
  targetId: string
  why?: string
  /** piece 90: plain objection words kept apart from its why */
  objectionWords?: string
  cause: { kind: MindChangeCauseKind; refId: string }
  at?: Date | string
}

export type ChangeMindResult = { change: MindChange | null; why: string; event?: RobotEvent }

function causeRefs(cause: MindChangeCause): SocietyRef[] {
  return [
    {
      source: 'mindChange',
      id: cause.refId,
      at: cause.at,
      day: cause.day,
      text: cause.text,
      ...(cause.names ? { names: cause.names } : {}),
    },
  ]
}

/** Check that a mind-change cause is real, stored, and owned by this robot where needed. */
export function resolveMindCause(
  state: CreatureState,
  whoRaw: string,
  causeRaw: { kind: MindChangeCauseKind; refId: string },
): { cause: MindChangeCause | null; why: string } {
  const who = canonicalName(state, whoRaw)
  const refId = clean(causeRaw?.refId, 160)
  if (!who || !causeRaw || !refId) return { cause: null, why: 'a mind change needs a real cause' }
  if (causeRaw.kind === 'copy') {
    const c = (state.copies ?? []).find((x) => x && x.id === refId)
    if (!c || canonicalName(state, c.by) !== who) return { cause: null, why: 'no real copy made by this robot' }
    return {
      cause: { kind: 'copy', refId: c.id, at: c.at, day: c.day, text: c.takeLine, names: [c.by, c.originalBy] },
      why: '',
    }
  }
  if (causeRaw.kind === 'telling') {
    const t = (state.computer?.tells ?? []).find((x) => x && x.id === refId)
    if (t) {
      if (canonicalName(state, t.to) !== who) return { cause: null, why: 'no real telling heard by this robot at the netcafe' }
      return {
        cause: { kind: 'telling', refId: t.id, at: t.at, day: t.day, text: t.words, names: [t.from, t.to] },
        why: '',
      }
    }
    // Piece 86: a real meeting/religion telling event also counts. Both robots
    // are named on the stored event, and the listener must be one of them.
    const ev = (state.robotEvents ?? []).find(
      (e) =>
        e &&
        e.id === refId &&
        ['belief', 'religion', 'meeting', 'idea'].includes(e.kind) &&
        Array.isArray(e.who) &&
        e.who.length >= 2 &&
        (e.kind !== 'idea' || /\btold\b|\banswered\b/i.test(e.title)) &&
        e.who.some((n) => canonicalName(state, n) === who),
    )
    if (!ev) return { cause: null, why: 'no real telling heard by this robot' }
    const names = ev.who.map((n) => canonicalName(state, n)).filter(Boolean)
    const speaker = names.find((n) => n !== who) || names[0]
    return {
      cause: { kind: 'telling', refId: ev.id, at: ev.at, day: dayOf(state), text: `${speaker} told me: ${ev.title}`, names: [speaker, who] },
      why: '',
    }
  }
  if (causeRaw.kind === 'showing') {
    const s = (state.showings ?? []).find(
      (x) => x && x.id === refId && x.outcome === 'shown' && canonicalName(state, x.to) === who,
    )
    if (!s) return { cause: null, why: 'no real showing seen by this robot' }
    return {
      cause: { kind: 'showing', refId: s.id, at: s.at, day: s.day, text: `${s.from} showed me "${s.title}"`, names: [s.from, s.to] },
      why: '',
    }
  }
  if (causeRaw.kind === 'rule-vote') {
    const r = (state.rules ?? []).find((x) => x && x.id === refId)
    const vote = r?.votes?.find((v) => v && canonicalName(state, v.name) === who)
    if (!r || !vote) return { cause: null, why: 'no real rule vote by this robot' }
    return {
      cause: {
        kind: 'rule-vote',
        refId: r.id,
        at: vote.at || r.at || new Date().toISOString(),
        day: Number.isFinite(Number(r.day)) ? Number(r.day) : dayOf(state),
        text: `I voted ${vote.vote === 'yes' ? 'yes' : vote.vote === 'no' ? 'no' : 'no opinion'} on the rule "${r.words}": "${vote.why}"`,
        names: [who],
      },
      why: '',
    }
  }
  if (causeRaw.kind === 'rule-passed') {
    const r = (state.rules ?? []).find((x) => x && x.id === refId && x.status === 'passed')
    if (!r) return { cause: null, why: 'no passed rule with that id' }
    return {
      cause: {
        kind: 'rule-passed',
        refId: r.id,
        at: r.decidedAt || r.at,
        day: Number(r.passedDay ?? r.day) || dayOf(state),
        text: `the rule "${r.words}" passed on day ${Number(r.passedDay ?? r.day) || dayOf(state)}`,
        names: [r.by],
      },
      why: '',
    }
  }
  if (causeRaw.kind === 'rule-broken') {
    const r = (state.rules ?? []).find((x) => x && x.id === refId)
    const broke = r?.broken?.filter((x) => x && canonicalName(state, x.name) === who).slice(-1)[0]
    if (!r || !broke) return { cause: null, why: 'no real broken rule by this robot' }
    return {
      cause: {
        kind: 'rule-broken',
        refId: r.id,
        at: broke.at,
        day: Number(broke.day) || dayOf(state),
        text: broke.text || `the rule "${r.words}" was broken on day ${broke.day}`,
        names: [who],
      },
      why: '',
    }
  }
  if (causeRaw.kind === 'page-read') {
    const l = (state.computer?.learnings ?? []).find((x) => x && x.id === refId)
    if (!l || canonicalName(state, l.robot) !== who) return { cause: null, why: 'no real page read by this robot' }
    return {
      cause: { kind: 'page-read', refId: l.id, at: l.at, day: l.day, text: l.words || `I read "${l.title}"`, names: [who] },
      why: '',
    }
  }
  if (causeRaw.kind === 'disagreement') {
    const d = (state.computer?.disagreements ?? []).find((x) => x && x.id === refId)
    const hold = d?.holds?.find((h) => h && canonicalName(state, h.name) === who)
    if (!d || !hold) return { cause: null, why: 'no real disagreement heard by this robot' }
    return {
      cause: {
        kind: 'disagreement',
        refId: d.id,
        at: d.at,
        day: d.day,
        text: `the disagreement about ${d.topic} between "${d.a.title}" and "${d.b.title}"`,
        names: [canonicalName(state, d.a.robot), canonicalName(state, d.b.robot)],
      },
      why: '',
    }
  }
  return { cause: null, why: 'that kind of cause is not real here' }
}

/**
 * Change one held thing for a real stored cause. Refuses and stores nothing
 * without a real cause, more than one change a day, or the same target again
 * within 3 days. Old changes stay in the history.
 */
export function changeMind(state: CreatureState, opts: ChangeMindOpts): ChangeMindResult {
  ensurePiece83(state)
  ensurePiece80(state)
  const who = canonicalName(state, opts.who)
  if (!who) return { change: null, why: 'a robot is missing' }
  const day = dayOf(state)
  const atDate = opts.at ? new Date(opts.at) : new Date()
  const iso = isoOf(atDate)
  const hour = Number.isFinite(atDate.getTime()) ? atDate.getUTCHours() : hourOf(iso)
  const { cause, why: causeWhy } = resolveMindCause(state, who, opts.cause)
  if (!cause) return { change: null, why: causeWhy || 'a mind change needs a real cause' }
  const history = state.mindChanges ?? []
  if (history.some((c) => c && canonicalName(state, c.who) === who && Number(c.day) === day)) {
    return { change: null, why: `${who} already changed one mind today` }
  }
  const targetKey = clean(opts.targetId, 180)
  if (!targetKey) return { change: null, why: 'a mind change needs a real thing to change' }
  const recentSame = history
    .filter((c) => c && canonicalName(state, c.who) === who && String(c.targetId) === targetKey)
    .sort((a, b) => Number(b.day) - Number(a.day))[0]
  if (recentSame && day - Number(recentSame.day) < SAME_TARGET_COOLDOWN_DAYS) {
    return { change: null, why: `${who} cannot change the same thing again within ${SAME_TARGET_COOLDOWN_DAYS} days` }
  }
  const why = clean(opts.why, 240) || clean(`because ${cause.text}`, 240)
  let before = ''
  let after = ''
  let targetWords = ''
  let storedTargetId = targetKey
  const refs: SocietyRef[] = [...causeRefs(cause)]

  if (opts.kind === 'belief-flip') {
    const belief = (state.beliefs ?? []).find((b) => b && b.id === targetKey)
    const pos = belief?.positions?.find((p) => p && canonicalName(state, p.name) === who)
    if (!belief || !pos) return { change: null, why: 'this robot has no belief position to change' }
    const was = pos.stance
    const next = was === 'agree' ? 'disagree' : 'agree'
    before = `I ${was === 'agree' ? 'agreed' : 'disagreed'} with the belief "${belief.words}"`
    after = `I ${next === 'agree' ? 'agree' : 'disagree'} with the belief "${belief.words}"`
    targetWords = belief.words
    const changed =
      next === 'agree'
        ? agreeBelief(state, belief.id, who, why, atDate)
        : disagreeBelief(state, belief.id, who, why, atDate)
    if (!changed) return { change: null, why: 'the belief position could not be switched under the piece 80 rules' }
    refs.push({ source: 'belief', id: belief.id, at: iso, day, text: belief.words, names: [who] })
  } else if (opts.kind === 'idea-agree') {
    if (Number(state.version) < 12) return { change: null, why: 'agreeing with an idea needs the piece 88 idea rules' }
    const idea = (state.ideas ?? []).find((i) => i && i.id === targetKey && i.active)
    if (!idea) return { change: null, why: 'that idea is not real' }
    const held = (idea.positions ?? []).find((p) => p && canonicalName(state, p.name) === who)
    if (held && held.stance === 'agree') return { change: null, why: `${who} already holds that idea` }
    before = held ? `I disagreed with the idea "${idea.words}"` : `I did not hold the idea "${idea.words}"`
    after = `I agree with the idea "${idea.words}"`
    targetWords = idea.words
    const causeKind = cause.kind === 'page-read' ? 'read' : cause.kind === 'showing' ? 'saw' : 'heard'
    const changed = agreeIdea(state, idea.id, who, why, atDate, { cause: causeKind, sourceId: cause.refId, refs: causeRefs(cause) })
    if (!changed) return { change: null, why: 'the idea position could not be recorded under the real rules' }
    refs.push({ source: 'idea', id: idea.id, at: iso, day, text: idea.words, names: [who] })
    if (changed.sharedIdeaId) refs.push({ source: 'sharedIdea', id: changed.sharedIdeaId, at: iso, day, text: idea.words, names: [who] })
  } else if (opts.kind === 'idea-disagree') {
    if (Number(state.version) < 12) return { change: null, why: 'disagreeing with an idea needs the piece 88 idea rules' }
    const idea = (state.ideas ?? []).find((i) => i && i.id === targetKey && i.active)
    if (!idea) return { change: null, why: 'that idea is not real' }
    if ((idea.holders ?? []).some((h) => h && canonicalName(state, h.name) === who)) return { change: null, why: `${who} already holds that idea` }
    const held = (idea.positions ?? []).find((p) => p && canonicalName(state, p.name) === who)
    const oldObj = (idea.objections ?? []).find((o) => o && canonicalName(state, o.name) === who)
    const upgrading = held && held.stance === 'disagree' && Number(state.version) >= 14 && !clean(oldObj?.why)
    if (held && held.stance === 'disagree' && !upgrading) return { change: null, why: `${who} already disagrees with that idea` }
    before = upgrading ? `I disagreed with the idea "${idea.words}" without a clear reason` : `I did not disagree with the idea "${idea.words}"`
    after = upgrading ? `I gave my reason for disagreeing with the idea "${idea.words}"` : `I disagree with the idea "${idea.words}"`
    targetWords = idea.words
    const causeKind = cause.kind === 'page-read' ? 'read' : cause.kind === 'showing' ? 'saw' : 'heard'
    const changed = disagreeIdea(state, idea.id, who, why, atDate, {
      cause: causeKind,
      sourceId: cause.refId,
      refs: causeRefs(cause),
      words: opts.objectionWords,
      why,
    })
    if (!changed) return { change: null, why: 'the idea position could not be recorded under the real rules' }
    refs.push({ source: 'idea', id: idea.id, at: iso, day, text: idea.words, names: [who] })
  } else if (opts.kind === 'idea-drop') {
    const idea = (state.ideas ?? []).find((i) => i && i.id === targetKey)
    if (!idea) return { change: null, why: 'that idea is not real' }
    const held = idea.holders?.some((h) => h && canonicalName(state, h.name) === who)
    if (!held) return { change: null, why: `${who} does not hold that idea` }
    if (Number(state.version) >= 14) {
      // Piece 90: keep holders, positions, shared followers and history in step.
      const ok = dropIdea(state, idea.id, who, why, atDate)
      if (!ok) return { change: null, why: 'the idea could not be dropped under the real rules' }
    } else {
      idea.holders = idea.holders.filter((h) => h && canonicalName(state, h.name) !== who)
      idea.dropped = [...(idea.dropped ?? []), { name: who, at: iso, day, why }]
      if (idea.holders.length === 0 && idea.active) {
        idea.active = false
        idea.endedAt = iso
      }
    }
    before = `I ${idea.by === who ? 'pushed' : 'held'} the idea "${idea.words}"`
    after = `I dropped the idea "${idea.words}"`
    targetWords = idea.words
    refs.push({ source: 'mindChange', id: idea.id, at: iso, day, text: idea.words, names: [who] })
  } else if (opts.kind === 'custom-left') {
    const custom = (state.customs ?? []).find((c) => c && c.id === targetKey)
    if (!custom) return { change: null, why: 'that custom is not real' }
    if (!custom.members.includes(who)) return { change: null, why: `${who} is not in that custom` }
    before = `I kept the custom "${custom.words}" with ${custom.circleName}`
    after = `I left the custom "${custom.words}"`
    targetWords = custom.words
    custom.members = custom.members.filter((m) => m !== who)
    custom.memberCount = custom.members.length
    custom.left = [...(custom.left ?? []), { name: who, at: iso, day, why, refs: causeRefs(cause) }]
    if (custom.members.length < 2 && custom.status === 'live') {
      custom.status = 'dead'
      custom.fadedDay = day
      custom.fadedAt = iso
    }
    refs.push({ source: 'mindChange', id: custom.id, at: iso, day, text: custom.words, names: [who] })
  } else if (opts.kind === 'disagreement-switch') {
    const d = (state.computer?.disagreements ?? []).find((x) => x && x.id === targetKey)
    const hold = d?.holds?.find((h) => h && canonicalName(state, h.name) === who)
    if (!d || !hold) return { change: null, why: 'this robot has no page position in that disagreement' }
    if (hold.holds !== 'a' && hold.holds !== 'b') return { change: null, why: 'only a choice between the two pages can switch' }
    const was = hold.holds
    const next = was === 'a' ? 'b' : 'a'
    const titleOf = (side: 'a' | 'b'): string => (side === 'a' ? d.a.title : d.b.title)
    before = `I held what "${titleOf(was)}" says about ${d.topic}`
    after = `I hold what "${titleOf(next)}" says about ${d.topic}`
    targetWords = `${d.a.title} / ${d.b.title}`
    const updated = holdDisagreement(state, d.id, who, next, why, atDate)
    if (!updated) return { change: null, why: 'the page position could not be switched' }
    refs.push({ source: 'mindChange', id: d.id, at: iso, day, text: d.topic, names: [who] })
  } else if (opts.kind === 'cult-rite-break') {
    let cult: Cult | undefined
    let rite: Rite | undefined
    for (const c of state.cults ?? []) {
      if (!c || !c.members.includes(who)) continue
      for (const r of c.rites ?? []) {
        if (r && (targetKey === r.id || targetKey === `${c.id}::${r.id}`)) {
          cult = c
          rite = r
          storedTargetId = `${c.id}::${r.id}`
          break
        }
      }
      if (cult) break
    }
    if (!cult || !rite) return { change: null, why: 'this robot has no real cult rite to break' }
    before = `I kept the rite "${rite.words}" in ${cult.name}`
    after = `I broke the rite "${rite.words}" and said so`
    targetWords = rite.words
    rite.breaks = [...(rite.breaks ?? []), { at: iso, day, names: [who], why, refs: causeRefs(cause) }]
    state.societyHistory = [
      ...(state.societyHistory ?? []),
      {
        at: iso,
        day,
        kind: 'conflict' as const,
        who,
        reason: why,
        text: `${who} broke the rite "${rite.words}" in ${cult.name} on day ${day}: "${why}".`,
        refs: causeRefs(cause),
      },
    ].slice(-60)
    refs.push({ source: 'rite', id: rite.id, at: iso, day, text: rite.words, names: [who, ...cult.members] })
  } else if (opts.kind === 'cult-leave') {
    const cult = (state.cults ?? []).find((c) => c && c.id === targetKey && c.status === 'live')
    if (!cult) return { change: null, why: 'that cult is not live' }
    if (!cult.members.includes(who)) return { change: null, why: `${who} is not a member of that cult` }
    const riteWords = cult.rites?.[0]?.words || cult.name
    before = `I was a member of ${cult.name} and kept the rite "${riteWords}"`
    after = `I left ${cult.name}`
    targetWords = cult.name
    const left = leaveCult(state, cult.id, who, why, atDate)
    if (!left) return { change: null, why: 'leaving the cult was refused under the piece 80 rules' }
    refs.push({ source: 'cult', id: cult.id, at: iso, day, text: cult.name, names: [who] })
  } else if (opts.kind === 'belief-join') {
    if (Number(state.version) < 10) return { change: null, why: 'joining a belief needs the piece 86 religion rules' }
    const belief = (state.beliefs ?? []).find((b) => b && b.id === targetKey)
    if (!belief) return { change: null, why: 'that belief is not real' }
    const pos = (belief.positions ?? []).find((p) => p && canonicalName(state, p.name) === who)
    if (pos && pos.stance === 'agree') return { change: null, why: `${who} already holds that belief` }
    before = pos ? `I disagreed with the belief "${belief.words}"` : `I did not hold the belief "${belief.words}"`
    after = `I hold the belief "${belief.words}"`
    targetWords = belief.words
    const changed = agreeBelief(state, belief.id, who, why, atDate)
    if (!changed) return { change: null, why: 'the belief position could not be recorded under the real rules' }
    refs.push({ source: 'belief', id: belief.id, at: iso, day, text: belief.words, names: [who] })
    // A live religion receives the new follower with a join history line.
    // If this is the third holder, the religion starts with this who included.
    const beforeReligion = liveReligionForBelief(state, belief.id)
    if (beforeReligion) {
      const joined = joinReligionFollower(state, beforeReligion.id, who, why, atDate, {
        cause: `${cause.kind}: ${cause.text}`,
        refs: causeRefs(cause),
      })
      if (joined) refs.push({ source: 'religion', id: joined.id, at: iso, day, text: joined.name, names: [who] })
    } else {
      const formed = maybeFormReligions(state, atDate).find((r) => r && r.beliefId === belief.id && r.status === 'live')
      if (formed) refs.push({ source: 'religion', id: formed.id, at: iso, day, text: formed.name, names: [who] })
    }
  } else if (opts.kind === 'religion-leave') {
    const religion = (state.religions ?? []).find((r) => r && r.id === targetKey && r.status === 'live')
    if (!religion) return { change: null, why: 'that religion is not live' }
    if (!religion.followers.includes(who)) return { change: null, why: `${who} is not a follower of that religion` }
    before = `I was a follower of ${religion.name}`
    after = `I left ${religion.name}`
    targetWords = religion.name
    const left = leaveReligion(state, religion.id, who, why, atDate, {
      cause: `${cause.kind}: ${cause.text}`,
      refs: causeRefs(cause),
    })
    if (!left) return { change: null, why: 'leaving the religion was refused under the real rules' }
    refs.push({ source: 'religion', id: religion.id, at: iso, day, text: religion.name, names: [who] })
  } else {
    return { change: null, why: 'that kind of mind change is not known' }
  }

  if (!before || !after || before === after) return { change: null, why: 'nothing really changed' }
  const changeBase = `mind-${Date.parse(iso) || Date.now()}-${slug(who)}-${slug(opts.kind)}`
  let id = changeBase
  let n = 1
  while ((state.mindChanges ?? []).some((c) => c && c.id === id)) id = `${changeBase}-${++n}`
  const change: MindChange = {
    id,
    at: iso,
    day,
    hour,
    who,
    kind: opts.kind,
    targetId: storedTargetId,
    targetWords,
    before,
    after,
    why,
    cause,
    refs,
  }
  state.mindChanges = [...(state.mindChanges ?? []), change]
  const title = `${who} changed its mind: ${before} -> ${after}. ${why}`
  const event = pushEvent(
    state,
    'mind-change',
    title,
    [who],
    iso,
    String(state.place ?? 'middle'),
    labelOf(String(state.place ?? 'middle')),
    [{ who, text: `${before}. Now ${after}. ${why}` }],
  )
  remember(state, who, iso, title)
  setActor(state, who, iso, {
    place: String(state.place ?? 'middle'),
    activity: `changing its mind about "${targetWords}"`,
    lastAction: 'mind-change',
    lastResult: title,
    thought: `${after}. ${why}`,
  })
  enforcePiece83Caps(state)
  return { change, why: '', event }
}

/* --------------------------------------------------------------- real auto ---- */

export type Piece83Act = { act: 'copy' | 'mind-change'; event: RobotEvent }

/** A real copy run for free robots: prefer a showing seen, otherwise a real gallery look. */
export function runCopyBlock(
  state: CreatureState,
  now: Date = new Date(),
  opts: { isBusy?: (name: string) => boolean; onAct?: (name: string) => void } = {},
): RobotEvent[] {
  ensurePiece83(state, now)
  if (state.sleeping) return []
  const out: RobotEvent[] = []
  for (const rawName of allRobotNames(state)) {
    const name = canonicalName(state, rawName)
    if (!name || opts.isBusy?.(name)) continue
    if ((state.copies ?? []).some((c) => c && c.by === name && Number(c.day) === dayOf(state))) continue
    const showCandidates = (state.showings ?? [])
      .filter((s) => s && s.outcome === 'shown' && canonicalName(state, s.to) === name)
      .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
    let picked: { originalPaintingId: string; source: { kind: 'showing' | 'gallery'; id?: string } } | null = null
    for (const s of showCandidates) {
      const entry = galleryEntryOf(state, s.paintingId)
      if (entry && idOfName(state, entry.by) !== idOfName(state, name)) {
        picked = { originalPaintingId: entry.paintingId, source: { kind: 'showing', id: s.id } }
        break
      }
    }
    if (!picked) {
      const newestOther = galleryNewest(state, 30).find((g) => idOfName(state, g.by) !== idOfName(state, name))
      if (!newestOther) continue
      const look = lookAtGallery(state, { by: name, paintingId: newestOther.paintingId, at: now })
      if (!look.look) continue
      picked = { originalPaintingId: newestOther.paintingId, source: { kind: 'gallery', id: look.look.id } }
    }
    const res = copyPainting(state, { by: name, originalPaintingId: picked.originalPaintingId, source: picked.source, at: now })
    if (res.copy && res.event) {
      opts.onAct?.(name)
      out.push(res.event)
    }
  }
  return out
}

function causesForRobot(state: CreatureState, who: string): { kind: MindChangeCauseKind; refId: string }[] {
  const out: { kind: MindChangeCauseKind; refId: string }[] = []
  const copies = (state.copies ?? [])
    .filter((c) => c && canonicalName(state, c.by) === who)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  for (const c of copies.slice(0, 3)) out.push({ kind: 'copy', refId: c.id })
  const tells = (state.computer?.tells ?? [])
    .filter((t) => t && canonicalName(state, t.to) === who)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  for (const t of tells.slice(0, 3)) out.push({ kind: 'telling', refId: t.id })
  const pages = (state.computer?.learnings ?? [])
    .filter((l) => l && canonicalName(state, l.robot) === who)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  for (const l of pages.slice(0, 3)) out.push({ kind: 'page-read', refId: l.id })
  const dis = (state.computer?.disagreements ?? []).filter(
    (d) => d && d.holds?.some((h) => h && canonicalName(state, h.name) === who),
  )
  for (const d of dis.slice(-2).reverse()) out.push({ kind: 'disagreement', refId: d.id })
  for (const r of state.rules ?? []) {
    if (r && r.broken?.some((x) => x && canonicalName(state, x.name) === who)) out.push({ kind: 'rule-broken', refId: r.id })
  }
  const passed = (state.rules ?? [])
    .filter((r) => r && r.status === 'passed')
    .sort((a, b) => Date.parse(String(b.decidedAt ?? b.at ?? '')) - Date.parse(String(a.decidedAt ?? a.at ?? '')))
  for (const r of passed.slice(0, 2)) out.push({ kind: 'rule-passed', refId: r.id })
  if (Number(state.version) >= 10) {
    const showings = (state.showings ?? [])
      .filter((x) => x && x.outcome === 'shown' && canonicalName(state, x.to) === who)
      .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
    for (const x of showings.slice(0, 2)) out.push({ kind: 'showing', refId: x.id })
    const voted = (state.rules ?? [])
      .filter((r) => r && r.votes?.some((v) => v && canonicalName(state, v.name) === who))
      .sort((a, b) => Date.parse(String(b.decidedAt ?? b.at ?? '')) - Date.parse(String(a.decidedAt ?? a.at ?? '')))
    for (const r of voted.slice(0, 2)) out.push({ kind: 'rule-vote', refId: r.id })
    const toldReligion = (state.robotEvents ?? [])
      .filter(
        (e) =>
          e &&
          e.kind === 'religion' &&
          /\btold\b/i.test(e.title) &&
          Array.isArray(e.who) &&
          e.who.some((n) => canonicalName(state, n) === who),
      )
      .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
    for (const e of toldReligion.slice(0, 2)) out.push({ kind: 'telling', refId: e.id })
    if (Number(state.version) >= 12) {
      const toldIdeas = (state.robotEvents ?? [])
        .filter(
          (e) =>
            e &&
            e.kind === 'idea' &&
            /\btold\b/i.test(e.title) &&
            Array.isArray(e.who) &&
            e.who.some((n) => canonicalName(state, n) === who),
        )
        .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
      for (const e of toldIdeas.slice(0, 2)) out.push({ kind: 'telling', refId: e.id })
    }
  }
  return out
}

type Candidate = { kind: MindChangeKind; targetId: string; label: string }

function candidatesForRobot(state: CreatureState, who: string): Candidate[] {
  const out: Candidate[] = []
  for (const b of state.beliefs ?? []) {
    const pos = b?.positions?.find((p) => p && canonicalName(state, p.name) === who)
    if (pos) out.push({ kind: 'belief-flip', targetId: b.id, label: b.words })
    if (Number(state.version) >= 10 && (!pos || pos.stance !== 'agree')) {
      out.push({ kind: 'belief-join', targetId: b.id, label: b.words })
    }
  }
  for (const d of state.computer?.disagreements ?? []) {
    const hold = d?.holds?.find((h) => h && canonicalName(state, h.name) === who)
    if (hold && (hold.holds === 'a' || hold.holds === 'b')) {
      out.push({ kind: 'disagreement-switch', targetId: d.id, label: d.topic })
    }
  }
  for (const i of state.ideas ?? []) {
    if (i && i.active && i.holders?.some((h) => h && canonicalName(state, h.name) === who)) {
      out.push({ kind: 'idea-drop', targetId: i.id, label: i.words })
    }
    if (i && i.active && Number(state.version) >= 12 && Number(state.version) < 14) {
      const pos = (i.positions ?? []).find((p) => p && canonicalName(state, p.name) === who)
      if (!pos || pos.stance !== 'agree') out.push({ kind: 'idea-agree', targetId: i.id, label: i.words })
      if (!pos || pos.stance !== 'disagree') out.push({ kind: 'idea-disagree', targetId: i.id, label: i.words })
    }
  }
  for (const c of state.customs ?? []) {
    if (c && c.status === 'live' && c.members.includes(who)) {
      out.push({ kind: 'custom-left', targetId: c.id, label: c.words })
    }
  }
  for (const c of state.cults ?? []) {
    if (!c || c.status !== 'live' || !c.members.includes(who)) continue
    for (const r of c.rites ?? []) {
      if (r) out.push({ kind: 'cult-rite-break', targetId: `${c.id}::${r.id}`, label: r.words })
    }
    out.push({ kind: 'cult-leave', targetId: c.id, label: c.name })
  }
  return out.sort((a, b) => {
    const ha = hash(`${who}:${dayOf(state)}:${a.kind}:${a.targetId}`)
    const hb = hash(`${who}:${dayOf(state)}:${b.kind}:${b.targetId}`)
    return ha - hb
  })
}

function autoWhy(state: CreatureState, cause: MindChangeCause, targetWords: string): string {
  if (cause.kind === 'copy') {
    const cap = state.copies?.find((c) => c.id === cause.refId)?.originalCaption || 'a painting'
    return clean(`I made my own copy after "${cap}", and it changed how I see "${targetWords}".`, 240)
  }
  if (cause.kind === 'telling') {
    return clean(
      `I heard ${cause.names?.[0] || 'another robot'} tell me about "${cause.text.slice(0, 80)}", and it changed my mind about "${targetWords}".`,
      240,
    )
  }
  if (cause.kind === 'page-read') {
    return clean(`I read on the shared computer: "${cause.text.slice(0, 100)}", and it changed my mind about "${targetWords}".`, 240)
  }
  if (cause.kind === 'showing') return clean(`I saw a real showing: "${cause.text.slice(0, 100)}", and it changed my mind about "${targetWords}".`, 240)
  if (cause.kind === 'rule-vote') return clean(`I had my say in a rule vote: "${cause.text.slice(0, 100)}", and it changed my mind about "${targetWords}".`, 240)
  if (cause.kind === 'disagreement') return clean(`I heard ${cause.text}, and it changed my mind about "${targetWords}".`, 240)
  if (cause.kind === 'rule-passed') return clean(`${cause.text}, and it changed my mind about "${targetWords}".`, 240)
  if (cause.kind === 'rule-broken') return clean(`${cause.text}, and it changed my mind about "${targetWords}".`, 240)
  return clean(`because ${cause.text}, I changed my mind about "${targetWords}".`, 240)
}

/** One real mind change for each free robot that has a real cause and something to change. */
export function runMindChangesBlock(
  state: CreatureState,
  now: Date = new Date(),
  opts: { isBusy?: (name: string) => boolean; onAct?: (name: string) => void } = {},
): RobotEvent[] {
  ensurePiece83(state, now)
  ensurePiece80(state, now)
  if (state.sleeping) return []
  const out: RobotEvent[] = []
  for (const rawName of allRobotNames(state)) {
    const who = canonicalName(state, rawName)
    if (!who || opts.isBusy?.(who)) continue
    if ((state.mindChanges ?? []).some((c) => c && canonicalName(state, c.who) === who && Number(c.day) === dayOf(state))) {
      continue
    }
    const candidates = candidatesForRobot(state, who)
    if (!candidates.length) continue
    const causes = causesForRobot(state, who)
    let done = false
    // Piece 86: when a robot has a real cause named for a belief join
    // (telling, page read, showing, rule vote) and does not hold that belief,
    // the join is its one mind change that day before other mind changes.
    if (Number(state.version) >= 10) {
      const joinCands = candidates.filter((c) => c.kind === 'belief-join')
      for (const causeRef of causes) {
        if (!['telling', 'page-read', 'showing', 'rule-vote'].includes(causeRef.kind)) continue
        const resolved = resolveMindCause(state, who, causeRef)
        if (!resolved.cause) continue
        for (const cand of joinCands) {
          const res = changeMind(state, {
            who,
            kind: 'belief-join',
            targetId: cand.targetId,
            why: autoWhy(state, resolved.cause, cand.label),
            cause: causeRef,
            at: now,
          })
          if (res.change && res.event) {
            done = true
            opts.onAct?.(who)
            out.push(res.event)
            break
          }
        }
        if (done) break
      }
    }
    for (const causeRef of done ? [] : causes) {
      const resolved = resolveMindCause(state, who, causeRef)
      if (!resolved.cause) continue
      for (const cand of candidates) {
        // Piece 86: a belief join needs one of the real causes named for it
        // (telling, page read, showing, rule vote), not a copy alone.
        if (cand.kind === 'belief-join' && !['telling', 'page-read', 'showing', 'rule-vote'].includes(resolved.cause.kind)) continue
        // Piece 88: an idea stance needs a real heard, read or saw cause.
        if ((cand.kind === 'idea-agree' || cand.kind === 'idea-disagree') && !['telling', 'page-read', 'showing'].includes(resolved.cause.kind)) continue
        if (cand.kind === 'idea-agree' || cand.kind === 'idea-disagree') {
          const idea = (state.ideas ?? []).find((i) => i && i.id === cand.targetId)
          if (resolved.cause.kind === 'page-read' && (!idea || !ideaMatchesText(idea, resolved.cause.text))) continue
        }
        const res = changeMind(state, {
          who,
          kind: cand.kind,
          targetId: cand.targetId,
          why: autoWhy(state, resolved.cause, cand.label),
          cause: causeRef,
          at: now,
        })
        if (res.change && res.event) {
          done = true
          opts.onAct?.(who)
          out.push(res.event)
          break
        }
      }
      if (done) break
    }
  }
  return out
}

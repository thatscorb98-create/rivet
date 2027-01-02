import type { Drawing } from './types'
import type { PaintSource } from './painting'
import { SMALL_STREET, STREET_PLACES } from './street-plan'

/**
 * The contract between his mind and the page.
 *
 * He has a list of things he wants to do: paint, write, put a page live, read,
 * listen, and watch the water. Each has a spot in the yard, and the page draws
 * each spot with the thing he made there.
 */

/** One thing he made, so the person can open it. Newest last, kept to 40. */
export type MadeKind = 'page' | 'painting' | 'thought' | 'bag'

export type Made = {
  id: string
  at: string
  kind: MadeKind
  title: string
  /** a page: the path from the site root, e.g. 'made/the-light/index.html' */
  href?: string
  /** a painting: the flat shapes he wrote, drawn by the page */
  drawing?: Drawing
  /** a thought, or the words of a page */
  text?: string
  /** the day he made it, for the full screen view */
  day?: number
  /** what he saw in it when he looked, in his own words */
  note?: { works: string; weak: string; next: string; verdict?: string; reads?: 'yes' | 'partly' | 'no'; fixes?: string[]; self?: boolean }
  /** what he painted, in his own words: a thing in the yard or a thing he imagined */
  subject?: string
  /** true when the picture is a picture of himself */
  self?: boolean
  /** the real place key where the thing was made, e.g. 'studio' for a painting */
  place?: string
  /** the robot who made it, when a neighbour painted it */
  who?: string
  /** the cafe photograph this painting was made from, when there was one */
  cafeImageUrl?: string
  /** the cafe page title this painting was made from */
  cafeTitle?: string
  /** the shape family the crayon drew it as (one of SUBJECT_KEYS or an imagined look) */
  subjectKey?: string
  /** where the subject came from, in his own words, and whether it was imagined */
  source?: PaintSource
  /** piece 83: maker name, day hour and caption stored with a gallery picture */
  by?: string
  hour?: number
  caption?: string
  copyOf?: string
  /** the three things he carries in his bag, when this row is the bag row */
  bag?: { id: string; name: string; kind: 'found' | 'made'; at: string }[]
  /**
   * The change his own note on the last picture asked for, and the real numbers
   * on either side of it: the colours on the paper, the width of the thing he
   * painted, and how far it sat off the middle. A failed blind guess stores the
   * guess and the plain words for what was missing.
   */
  followed?: {
    rule: string
    because: string
    before: { colours: number; shapes?: number; heroWidth: number; offCentre: number; groundGap: number; light: string } | null
    after: { colours: number; shapes?: number; heroWidth: number; offCentre: number; groundGap: number; light: string }
    guess?: string
    missing?: string
    next?: string
  }
}

/** A subject stopped for the rest of the day after three failed blind names. */
export type PaintStop = {
  at: string
  day?: number
  date: string
  subject: string
  subjectKey: string
  misses: number
  lastGuess: string
  lastTitle?: string
  reason: string
  instead?: string
}

/** One judge look at one try at the easel: pass or fail, with the honest note. */
export type PaintTry = {
  at: string
  /** 1 for the first drawing, 2 and 3 for the redraws in the same sitting */
  try: number
  id: string
  title: string
  subject: string
  look: string
  /** the judge note the redraw followed, empty on the first try */
  guide: string
  shapes: number
  works: string
  weak: string
  next: string
  reads: 'yes' | 'partly' | 'no' | 'unknown'
  verdict: string
  fixes: string[]
  passed: boolean
  error?: string
  /** one clear outcome per try: judged with a verdict, or unjudged with a plain reason */
  outcome?: 'judged' | 'unjudged'
  /** which judge gave the verdict: NVIDIA first, Google's Gemini when NVIDIA is down */
  judge?: 'nvidia' | 'google-fallback'
  /** a plain reason when unjudged, never a raw service error */
  reason?: string
  /** how many judge attempts this try has had */
  tries?: number
  /** when the judge last tried this draw, in UTC */
  lastTryAt?: string
  /** true after the judge answered http 410: never tried again */
  dead?: boolean
  /** true after six judge attempts with no verdict: never tried again */
  gaveUp?: boolean
  /** an old try that still holds the whole drawing, for the one-time queue repair */
  drawing?: Drawing
  /** the seeing note he pictured before drawing, saved with the try */
  seeing?: string
  /** the judge's plain answer: could a person tell what it is without the title? */
  couldTell?: 'yes' | 'no'
  /** the judge's one-line reason for that answer */
  tellReason?: string
  /** the three to five shapes he planned before drawing */
  plan?: string[]
  /** true after the repair moved that drawing into state.paintQueue */
  drawingRepaired?: boolean
  /** facts an old try drawing kept, when present */
  place?: string
  source?: PaintSource
  subjectKey?: string
  self?: boolean
  day?: number
}

/** A drawing on the easel, not yet a made work until the vision judge passes it. */
export type PendingPainting = Made & {
  try: number
  guide: string
  station: string
  /** the last judge outcome for this waiting picture */
  judgeOutcome?: 'judged' | 'unjudged' | null
  /** plain reason when the judge did not answer */
  judgeReason?: string
  /** how many times the judge was asked for this picture */
  judgeAttempts?: number
  /** when the judge was last asked */
  judgeAt?: string
  /** true when the one try after the pause failed: never keep retrying */
  judgeClosed?: boolean
}

/** A drawing saved in `state.paintQueue` while the vision judge is unreachable. */
export type PaintQueueItem = Made & {
  /** plain reason the last judge call gave no verdict */
  lastError: string
  /** how many queued retries have failed */
  attempts?: number
  /** when the drawing entered the queue */
  queuedAt: string
  /** the current retry gap in milliseconds, from 20 minutes up to 2 hours */
  gapMs: number
  /** the earliest time the judge may try this drawing again */
  nextTryAt: string
}

/** Every place his feet can go. The four work props, the house, the middle,
 *  and the real places round the yard he can walk to and look at. */
export type SpotKey =
  | 'easel'
  | 'desk'
  | 'board'
  | 'seat'
  | 'house'
  | 'porch'
  | 'parkbench'
  | 'middle'
  | 'pond'
  | 'reeds'
  | 'pondtree'
  | 'tree'
  | 'park'
  | 'garden'
  | 'path'
  | 'stones'
  | 'sandbox'
  | 'studio'
  | 'journal'
  | 'netcafe'
  | 'streetbench'
  | 'street'
  | 'crossing'
  | 'sidewalk'
  | 'artstudio'
  | 'journalnook'
  | 'bench'
  | 'greenhouse'
  | 'workbench'
  | 'footbridge'
  | 'parkboard'
  | 'jetty'
  | 'firepit'

/** A spot in the yard. His feet go here, and he faces this way when he stops. */
export type Spot = {
  key: SpotKey
  /** what the page calls it: 'the easel' */
  label: string
  x: number
  z: number
  /** radians, the way he looks when he stands here */
  face: number
}

/**
 * The yard, as one flat place 32 by 24, with the house at the back. The keys
 * are the same in the prompt, in the state file and the page.
 *
 * The last eight are the places that are not a workstation: the pond, the reeds,
 * the tree by the pond, the big tree, the open park, the garden bed, the flat
 * stone path and the loose stones. Their positions are the ones in
 * `shared/yard.ts`. The spot is where he stands to look at the thing, and `face`
 * is the way he looks when he stops there.
 */
export const SPOTS: Spot[] = [
  { key: 'board', label: 'the notice board', x: 9.6, z: 3.4, face: Math.PI },
  { key: 'seat', label: 'the seat by the water', x: 4.5, z: 14.5, face: -Math.PI / 2 },
  { key: 'porch', label: 'the porch of the house', x: -8.02, z: -13.65, face: Math.PI / 2 },
  { key: 'parkbench', label: 'the bench in the park', x: -8.2, z: 4.9, face: -Math.PI / 2 },
  { key: 'house', label: 'the house', x: -9.5, z: -13.45, face: 1.24 },
  { key: 'middle', label: 'the middle of the yard', x: -2.0, z: 6.0, face: 0.5 },
  { key: 'pond', label: 'the pond', x: 8.5, z: 12.6, face: 0 },
  { key: 'reeds', label: 'the reeds at the pond', x: 7.4, z: 12.3, face: 0 },
  { key: 'pondtree', label: 'the tree by the pond', x: 13.2, z: 12.4, face: 0 },
  { key: 'tree', label: 'the big tree', x: -13.8, z: 3.4, face: -2.5 },
  { key: 'park', label: 'the open park', x: -10.2, z: 3.0, face: 0 },
  { key: 'garden', label: 'the garden bed', x: -12.1, z: 14.0, face: Math.PI },
  { key: 'path', label: 'the flat stone path', x: -6.0, z: 1.2, face: 0 },
  { key: 'stones', label: 'the loose stones', x: -4.0, z: 7.0, face: 0 },
  { key: 'sandbox', label: 'the sandbox', x: -7.15, z: 9.1, face: -2.2 },
  // the street: the art studio and the internet cafe face west onto the centre
  // street from the top-right, and the journaling place faces east from the
  // middle-left. He stands inside each room at its work station.
  { key: 'studio', label: 'the art studio', x: 5.8, z: -14.5, face: 1.5708 },
  { key: 'journal', label: 'the journaling place', x: -6.25, z: -6.4, face: -1.5708 },
  { key: 'netcafe', label: 'the internet cafe', x: 5.8, z: -6.4, face: 1.5708 },
  // the street bench: on its own small plot beside the centre street, facing it.
  { key: 'streetbench', label: 'the street bench', x: -3.25, z: 3.4, face: -1.5708 },
  // the new small street on the right of the old yard (piece 52a): the road,
  // its crossing and the sidewalk. The three empty lots for 52b sit beside it.
  { key: 'street', label: 'the street', x: SMALL_STREET.x, z: -5.0, face: 0 },
  { key: 'crossing', label: 'the street crossing', x: SMALL_STREET.x, z: 2.2, face: 0 },
  { key: 'sidewalk', label: 'the sidewalk', x: SMALL_STREET.walkWest, z: 0.5, face: 0 },
  // piece 52b: the three lots on the new street are real places now.
  { key: 'artstudio', label: STREET_PLACES.artstudio.label, x: STREET_PLACES.artstudio.x, z: STREET_PLACES.artstudio.z, face: STREET_PLACES.artstudio.face },
  { key: 'journalnook', label: STREET_PLACES.journalnook.label, x: STREET_PLACES.journalnook.x, z: STREET_PLACES.journalnook.z, face: STREET_PLACES.journalnook.face },
  { key: 'bench', label: STREET_PLACES.bench.label, x: STREET_PLACES.bench.x, z: STREET_PLACES.bench.z, face: STREET_PLACES.bench.face },
  // the six places added to the park: each has its own ground, its own view on
  // a phone and its own real jobs in `scripts/mind/manifest.ts`.
  { key: 'greenhouse', label: 'the greenhouse', x: -13.05, z: -6.4, face: Math.PI },
  { key: 'workbench', label: 'the workbench corner', x: 4.5, z: 3.95, face: Math.PI },
  { key: 'footbridge', label: 'the footbridge', x: 8.5, z: 13.6, face: -Math.PI / 2 },
  { key: 'parkboard', label: 'the park notice board', x: -11.2, z: 4.9, face: -Math.PI / 2 },
  { key: 'jetty', label: 'the small jetty', x: 8.5, z: 15.6, face: Math.PI },
  { key: 'firepit', label: 'the fire pit', x: 13.55, z: 4.0, face: Math.PI },
]

export const SPOT_KEYS: SpotKey[] = SPOTS.map((s) => s.key)

/** The self portrait Corbin asked to keep. It is never pruned or renamed. */
export const SELF_PICTURE_ID = 'painting-1797411867361'

/**
 * True for any picture of himself: the kept one, one marked self, or one whose
 * own words name himself. The gallery and the 40-item cut always keep these.
 */
export function isSelfPicture(m: Made | null | undefined): boolean {
  if (!m || m.kind !== 'painting') return false
  if (m.self === true || m.id === SELF_PICTURE_ID) return true
  const words = `${m.title ?? ''} ${m.subject ?? ''} ${m.source?.subject ?? ''} ${m.source?.words ?? ''}`.toLowerCase()
  return /\b(self[- ]?portrait|portrait of myself|myself|my own face|my face)\b/.test(words)
}

/**
 * Gallery order for what he made: real paintings first, newest first, then the
 * pages and other rows, newest first. The input is already sorted newest first.
 */
export function orderGallery(made: Made[]): Made[] {
  const isPicture = (m: Made): boolean => m.kind === 'painting' && Boolean(m.drawing)
  return [...made.filter(isPicture), ...made.filter((m) => !isPicture(m))]
}

/** Where he stands for a place. A key the yard does not have is the middle. */export const spotOf = (key: string): Spot => {
  // the older studio key and the street art studio are the same room
  const want = key === 'studio' ? 'artstudio' : key
  return SPOTS.find((s) => s.key === want) ?? (SPOTS.find((s) => s.key === 'middle') as Spot)
}

/** Where the yard ends, so the page and the mind agree on the size.
 *  It used to be 26 by 18. The sandbox stands outside that old edge. */
export const YARD = { w: 32, d: 38 }

/**
 * How the yard is set on the ground: a little smaller, moved to one side.
 *
 * Corbin asked for a small street beside the house. Every number in his file,
 * in the mind and in the routes stays in the yard's own space, and this one
 * transform puts that space on the ground: three quarters the size, shifted
 * left, so the street has the other side of the page.
 */
export const YARD_SCALE = 0.7
export const YARD_AT = { x: -7, z: 0 }

/** A point in the yard, put on the ground where the page draws it. */
export const toWorld = (x: number, z: number): { x: number; z: number } => ({
  x: x * YARD_SCALE + YARD_AT.x,
  z: z * YARD_SCALE + YARD_AT.z,
})

/** A point on the ground, read back into the yard's own space. */
export const toYard = (x: number, z: number): { x: number; z: number } => ({
  x: (x - YARD_AT.x) / YARD_SCALE,
  z: (z - YARD_AT.z) / YARD_SCALE,
})

/**
 * The note that opens under a painting.
 *
 * The name in it is the whole name of the picture, the same words as its title:
 * a record titled "a pond and a bird" opens "He painted a pond and a bird.",
 * never "He painted pond." The subject is only a fallback for a record that has
 * no title at all.
 */
export function paintedNote(item: {
  title?: string
  subject?: string
  who?: string
  text?: string
  note?: { works: string; weak: string; next: string }
  drawing?: { guess?: string; named?: boolean }
}): string {
  const title = (item.title ?? '').trim().replace(/\.+$/, '').replace(/\s+as I keep it$/i, '')
  const subject = (item.subject ?? '').trim().replace(/\.+$/, '')
  const name = title && title.toLowerCase() !== 'a painting' ? title : subject
  const who = String(item.who ?? '').trim()
  const caption = String(item.text ?? '')
    .trim()
    .replace(/\s+as I keep it/gi, '')
  if (who && who !== 'Rivet') {
    const drew = caption || (name ? `${who} painted ${name}.` : `${who} painted this.`)
    return drew
  }
  const drew = caption || (name ? `He painted ${name}.` : '')
  const guess = String(item.drawing?.guess ?? '').trim()
  // keep the blind guess with the note so the person can see whether it read
  const blind = guess ? ` A blind guess said "${guess}" and ${item.drawing?.named ? 'named it' : 'did not name it'}.` : ''
  if (!item.note) return `${drew ? `${drew} It is not judged yet.` : 'It is not judged yet.'}${blind}`
  const rest = `Works: ${item.note.works} Still weak: ${item.note.weak} Next time: ${item.note.next}`
  return `${drew ? `${drew} ${rest}` : rest}${blind}`
}

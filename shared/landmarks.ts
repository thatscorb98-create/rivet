import type { CreatureState } from './types'

/**
 * The six new landmarks and their jobs, all in the code's own tables.
 *
 * Each job needs no words from the model. It is offered at its own place in
 * `scripts/mind/manifest.ts`, chosen by the yard's own pool, and it changes a
 * real part of the world record (`state.world.landmarks`) with a real line
 * about what happened. Nothing here asks a model and nothing here is filler.
 */

export type LandmarkKey = 'greenhouse' | 'workbench' | 'footbridge' | 'parkboard' | 'jetty' | 'firepit'

export type LandmarkState = {
  greenhouse?: { sown: number; watered: number; picked: number; lastAt: string | null }
  workbench?: { planed: number; sawn: number; fixed: number; lastAt: string | null }
  footbridge?: { crossed: number; swept: number; mended: number; lastAt: string | null }
  parkboard?: { read: number; posted: number; tidied: number; notice: string; notices: string[]; lastAt: string | null }
  jetty?: { bailed: number; coiled: number; mended: number; lastAt: string | null }
  firepit?: { kindled: number; swept: number; lit: number; burning: boolean; lastAt: string | null }
}

export type LandmarkJob = {
  name: string
  place: LandmarkKey
  label: string
  line: string
  secs: number
  activity: string
}

/** Every new job, its place, its line for the choice list and its seconds. */
export const LANDMARK_JOBS: LandmarkJob[] = [
  // greenhouse
  { name: 'sowtray', place: 'greenhouse', label: 'sow a seed tray', line: 'press a row of seeds into a warm tray in the greenhouse', secs: 45, activity: 'sowing a seed tray in the greenhouse' },
  { name: 'mist', place: 'greenhouse', label: 'water the seedlings', line: 'mist the seed trays in the greenhouse until the soil is dark', secs: 35, activity: 'watering the seedlings in the greenhouse' },
  { name: 'pickgreens', place: 'greenhouse', label: 'pick greenhouse greens', line: 'pick a handful of young greens from the greenhouse tray', secs: 35, activity: 'picking greens in the greenhouse' },
  // workbench corner
  { name: 'planeboard', place: 'workbench', label: 'plane a board', line: 'run the plane along the plank clamped on the workbench', secs: 45, activity: 'planing a board at the workbench' },
  { name: 'sawboard', place: 'workbench', label: 'saw a board', line: 'saw one board to length in the workbench corner', secs: 50, activity: 'sawing a board at the workbench' },
  { name: 'tightenvice', place: 'workbench', label: 'tighten the vice', line: 'tighten the vice on the workbench until it holds the wood', secs: 30, activity: 'tightening the vice at the workbench' },
  // footbridge
  { name: 'crossbridge', place: 'footbridge', label: 'cross the footbridge', line: 'walk across the footbridge over the stream and count the crossing', secs: 35, activity: 'crossing the footbridge' },
  { name: 'sweepbridge', place: 'footbridge', label: 'sweep the footbridge', line: 'sweep the leaves and grit off the planks of the footbridge', secs: 40, activity: 'sweeping the footbridge' },
  { name: 'mendbridge', place: 'footbridge', label: 'tighten the footbridge rail', line: 'tap the loose rail back onto its post on the footbridge', secs: 40, activity: 'mending the footbridge rail' },
  // park notice board
  { name: 'readnotice', place: 'parkboard', label: 'read the park notice', line: 'stop at the park notice board and read the top notice', secs: 25, activity: 'reading the park notice board' },
  { name: 'postnotice', place: 'parkboard', label: 'pin a park notice', line: 'pin a short notice of your own on the park notice board', secs: 40, activity: 'pinning a notice on the park board' },
  { name: 'sortnotice', place: 'parkboard', label: 'straighten the park notices', line: 'straighten the notices on the park board and pin the curled corner flat', secs: 30, activity: 'straightening the park notice board' },
  // small jetty
  { name: 'bailjetty', place: 'jetty', label: 'bail the jetty', line: 'bail the rainwater off the jetty planks with a tin can', secs: 40, activity: 'bailing the jetty' },
  { name: 'coilrope', place: 'jetty', label: 'coil the jetty rope', line: 'coil the mooring rope at the end of the jetty and hang it on the post', secs: 35, activity: 'coiling the jetty rope' },
  { name: 'mendplank', place: 'jetty', label: 'nail down a jetty plank', line: 'hammer the lifting plank flat on the small jetty', secs: 45, activity: 'mending a jetty plank' },
  // fire pit
  { name: 'gatherkindling', place: 'firepit', label: 'gather kindling for the fire pit', line: 'gather a dry bundle of kindling for the fire pit and lay it by the ring', secs: 40, activity: 'gathering kindling at the fire pit' },
  { name: 'sweepash', place: 'firepit', label: 'sweep the fire pit ash', line: 'sweep the cold ash out of the fire pit and leave the stone ring clean', secs: 35, activity: 'sweeping the fire pit ash' },
  { name: 'layfire', place: 'firepit', label: 'lay the fire', line: 'lay a small fire in the fire pit and watch the first flame catch', secs: 45, activity: 'laying the fire in the fire pit' },
]

export const LANDMARK_JOB_NAMES: Set<string> = new Set(LANDMARK_JOBS.map((j) => j.name))
export const LANDMARK_KEYS: Set<string> = new Set(LANDMARK_JOBS.map((j) => j.place))
export const LANDMARK_JOBS_AT: Record<string, LandmarkJob[]> = LANDMARK_JOBS.reduce(
  (out, job) => {
    ;(out[job.place] ??= []).push(job)
    return out
  },
  {} as Record<string, LandmarkJob[]>,
)

export const isLandmarkAction = (name: string): boolean => LANDMARK_JOB_NAMES.has(name)

const DEFAULT_NOTICES: string[] = [
  'The lake path is open to the jetty. Watch the wet planks.',
  'Seedlings in the greenhouse need a can of water.',
  'The footbridge rail was loose and is sound again.',
  'The fire pit is cold by morning. Leave it swept.',
]

const cleanLine = (text: string, max: number): string =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

type WorldHost = {
  world?: { landmarks?: LandmarkState } & Record<string, unknown>
  landmarks?: LandmarkState
}

/** The landmarks part of his world record, made once and changed in place. */
export function landmarksOf(state: CreatureState): LandmarkState {
  const host = state as unknown as WorldHost
  if (!host.world || typeof host.world !== 'object') host.world = {}
  if (!host.world.landmarks || typeof host.world.landmarks !== 'object') host.world.landmarks = {}
  return host.world.landmarks
}

export type LandmarkResult = {
  message: string
  changes: Record<string, string | number | boolean>
  observations?: string[]
}

/**
 * Do one landmark job, for real.
 *
 * The job must belong to the place where he stands. Every branch changes a
 * counter or a real flag in `state.world.landmarks`, and the line says what
 * changed in the world's own words.
 */
export function runLandmarkJob(name: string, state: CreatureState, now: Date, place: string): LandmarkResult | string {
  const job = LANDMARK_JOBS.find((j) => j.name === name)
  if (!job) return `"${name}" is not a job at any landmark.`
  if (job.place !== place) return `That job is at ${job.place}, and you are standing at ${place}.`
  const at = now.toISOString()
  const marks = landmarksOf(state)
  const stationOf: Record<string, string> = {
    greenhouse: 'the seed trays',
    workbench: 'the workbench',
    footbridge: 'the footbridge',
    parkboard: 'the notice board',
    jetty: 'the small jetty',
    firepit: 'the fire pit',
  }
  const done = (message: string, changes: Record<string, string | number | boolean>, observation: string): LandmarkResult => ({
    message,
    changes: { ...changes, place: job.place, station: stationOf[job.place] ?? job.place },
    observations: [observation],
  })

  switch (name) {
    case 'sowtray': {
      const cur = marks.greenhouse ?? { sown: 0, watered: 0, picked: 0, lastAt: null }
      const sown = cur.sown + 1
      marks.greenhouse = { ...cur, sown, lastAt: at }
      return done(
        `You pressed a row of bean seeds into a warm tray in the greenhouse. ${sown} ${sown === 1 ? 'tray is' : 'trays are'} sown and waiting under the glass.`,
        { sown, place: 'greenhouse' },
        'The soil in the tray is damp and dark, and the glass above it is warm.',
      )
    }
    case 'mist': {
      const cur = marks.greenhouse ?? { sown: 0, watered: 0, picked: 0, lastAt: null }
      const watered = cur.watered + 1
      marks.greenhouse = { ...cur, watered, lastAt: at }
      return done(
        `You watered the seed trays in the greenhouse until the soil went dark. The can is empty and the trays have had a can ${watered} ${watered === 1 ? 'time' : 'times'}.`,
        { watered, place: 'greenhouse' },
        'Water runs off the trays and the green shoots stand up a little.',
      )
    }
    case 'pickgreens': {
      const cur = marks.greenhouse ?? { sown: 0, watered: 0, picked: 0, lastAt: null }
      const picked = cur.picked + 1
      marks.greenhouse = { ...cur, picked, lastAt: at }
      return done(
        `You picked a handful of young greens from the greenhouse tray. That is ${picked} ${picked === 1 ? 'handful' : 'handfuls'} taken, and the tray is thin in one corner.`,
        { picked, place: 'greenhouse' },
        'The leaves are cool in your hand and the tray is a little barer.',
      )
    }
    case 'planeboard': {
      const cur = marks.workbench ?? { planed: 0, sawn: 0, fixed: 0, lastAt: null }
      const planed = cur.planed + 1
      marks.workbench = { ...cur, planed, lastAt: at }
      return done(
        `You ran the plane along the plank clamped on the workbench until the shavings curled. ${planed} ${planed === 1 ? 'board is' : 'boards are'} smoother at the corner.`,
        { planed, place: 'workbench' },
        'The shavings lie in curls by your feet and the board is flat under your hand.',
      )
    }
    case 'sawboard': {
      const cur = marks.workbench ?? { planed: 0, sawn: 0, fixed: 0, lastAt: null }
      const sawn = cur.sawn + 1
      marks.workbench = { ...cur, sawn, lastAt: at }
      return done(
        `You sawed one board to length in the workbench corner. ${sawn} ${sawn === 1 ? 'cut is' : 'cuts are'} squared on the bench.`,
        { sawn, place: 'workbench' },
        'Sawdust is on the bench top and the cut end sits square.',
      )
    }
    case 'tightenvice': {
      const cur = marks.workbench ?? { planed: 0, sawn: 0, fixed: 0, lastAt: null }
      const fixed = cur.fixed + 1
      marks.workbench = { ...cur, fixed, lastAt: at }
      return done(
        `You tightened the vice on the workbench until the jaw held the wood. The vice has been tightened ${fixed} ${fixed === 1 ? 'time' : 'times'}.`,
        { fixed, place: 'workbench' },
        'The screw is firm and the wood does not move.',
      )
    }
    case 'crossbridge': {
      const cur = marks.footbridge ?? { crossed: 0, swept: 0, mended: 0, lastAt: null }
      const crossed = cur.crossed + 1
      marks.footbridge = { ...cur, crossed, lastAt: at }
      return done(
        `You crossed the footbridge, one plank at a time, and listened to the stream below. That is ${crossed} ${crossed === 1 ? 'crossing' : 'crossings'}.`,
        { crossed, place: 'footbridge' },
        'The water sounds close under the planks and the rails hold on both sides.',
      )
    }
    case 'sweepbridge': {
      const cur = marks.footbridge ?? { crossed: 0, swept: 0, mended: 0, lastAt: null }
      const swept = cur.swept + 1
      marks.footbridge = { ...cur, swept, lastAt: at }
      return done(
        `You swept the leaves and grit off the footbridge with the back of your hand. The planks are clear, ${swept} ${swept === 1 ? 'time' : 'times'} now.`,
        { swept, place: 'footbridge' },
        'The wood shows again between the rails and the edge is tidy.',
      )
    }
    case 'mendbridge': {
      const cur = marks.footbridge ?? { crossed: 0, swept: 0, mended: 0, lastAt: null }
      const mended = cur.mended + 1
      marks.footbridge = { ...cur, mended, lastAt: at }
      return done(
        `You tapped the loose rail on the footbridge back onto its post. That is ${mended} rail ${mended === 1 ? 'mend' : 'mends'} and the rail holds firm.`,
        { mended, place: 'footbridge' },
        'The rail does not move when you lean on it.',
      )
    }
    case 'readnotice': {
      const cur = marks.parkboard ?? { read: 0, posted: 0, tidied: 0, notice: DEFAULT_NOTICES[0], notices: [...DEFAULT_NOTICES], lastAt: null }
      const notices = cur.notices.length ? cur.notices : [...DEFAULT_NOTICES]
      const read = cur.read + 1
      // Corbin's own notice is on top while it is there; Rivet's notices stay
      // his own and are read again after it.
      const person = state.parkboard?.text
      const notice = person || notices[(read - 1) % notices.length]
      marks.parkboard = { ...cur, notices, read, notice, lastAt: at }
      return done(
        `You stopped at the park notice board and read the top notice: "${notice}"`,
        { read, notice, ...(person ? { from: 'corbin' } : {}) },
        person
          ? 'The ink is fresh and the paper is pinned square under the little roof.'
          : 'The paper is fixed with a red pin and the ink has not run.',
      )
    }
    case 'postnotice': {
      const cur = marks.parkboard ?? { read: 0, posted: 0, tidied: 0, notice: DEFAULT_NOTICES[0], notices: [...DEFAULT_NOTICES], lastAt: null }
      const thoughts = (state.thoughtLog ?? []).map((t) => String(t.text ?? '').trim()).filter(Boolean)
      const journal = (state.journal ?? []).map((j) => String(j.text ?? '').trim()).filter(Boolean)
      const words = cleanLine(String(state.thought ?? '').trim() || thoughts.slice(-1)[0] || journal.slice(-1)[0] || 'The park is quiet today and the paths are clear.', 90)
      const posted = cur.posted + 1
      const notices = [words, ...cur.notices.filter((n) => n !== words)].slice(0, 6)
      marks.parkboard = { ...cur, notices, notice: words, posted, lastAt: at }
      return done(
        `You pinned a new notice on the park board: "${words}" That is ${posted} ${posted === 1 ? 'notice' : 'notices'} you have posted.`,
        { posted, notice: words },
        'The pin goes through the corner and the paper hangs straight.',
      )
    }
    case 'sortnotice': {
      const cur = marks.parkboard ?? { read: 0, posted: 0, tidied: 0, notice: DEFAULT_NOTICES[0], notices: [...DEFAULT_NOTICES], lastAt: null }
      const notices = [...cur.notices].reverse()
      const tidied = cur.tidied + 1
      const notice = notices[0] ?? DEFAULT_NOTICES[0]
      marks.parkboard = { ...cur, notices, notice, tidied, lastAt: at }
      return done(
        `You squared the notices on the park board and pinned the curled corner flat. The board holds ${notices.length} notices, newest on top, tidied ${tidied} ${tidied === 1 ? 'time' : 'times'}.`,
        { tidied, count: notices.length },
        'Every card is straight under the little roof.',
      )
    }
    case 'bailjetty': {
      const cur = marks.jetty ?? { bailed: 0, coiled: 0, mended: 0, lastAt: null }
      const bailed = cur.bailed + 1
      marks.jetty = { ...cur, bailed, lastAt: at }
      return done(
        `You bailed the rainwater off the jetty planks with a tin can. ${bailed} ${bailed === 1 ? 'time' : 'times'} the boards are dry enough to walk.`,
        { bailed, place: 'jetty' },
        'The water arcs over the side into the pond and the planks darken dry.',
      )
    }
    case 'coilrope': {
      const cur = marks.jetty ?? { bailed: 0, coiled: 0, mended: 0, lastAt: null }
      const coiled = cur.coiled + 1
      marks.jetty = { ...cur, coiled, lastAt: at }
      return done(
        `You coiled the mooring rope at the end of the jetty and hung it on the post. The rope is tidy for the ${coiled}${coiled === 1 ? 'st' : coiled === 2 ? 'nd' : coiled === 3 ? 'rd' : 'th'} time.`,
        { coiled, place: 'jetty' },
        'The coil hangs clear of the planks and the skiff line stays fast.',
      )
    }
    case 'mendplank': {
      const cur = marks.jetty ?? { bailed: 0, coiled: 0, mended: 0, lastAt: null }
      const mended = cur.mended + 1
      marks.jetty = { ...cur, mended, lastAt: at }
      return done(
        `You hammered the lifting plank back down on the small jetty. ${mended} ${mended === 1 ? 'plank is' : 'planks are'} flat and the walk is safe.`,
        { mended, place: 'jetty' },
        'The plank sits level and the nail heads are tight in the wood.',
      )
    }
    case 'gatherkindling': {
      const cur = marks.firepit ?? { kindled: 0, swept: 0, lit: 0, burning: false, lastAt: null }
      const kindled = cur.kindled + 1
      marks.firepit = { ...cur, kindled, lastAt: at }
      return done(
        `You gathered a dry bundle of kindling for the fire pit and laid it by the ring. ${kindled} ${kindled === 1 ? 'bundle waits' : 'bundles wait'} there now.`,
        { kindled, place: 'firepit' },
        'The twigs are dry and snap cleanly under your thumb.',
      )
    }
    case 'sweepash': {
      const cur = marks.firepit ?? { kindled: 0, swept: 0, lit: 0, burning: false, lastAt: null }
      const swept = cur.swept + 1
      marks.firepit = { ...cur, swept, burning: false, lastAt: at }
      return done(
        `You swept the cold ash out of the fire pit and left the ring of stones clean. The ash is gone, ${swept} ${swept === 1 ? 'time' : 'times'} swept, and the pit is cold.`,
        { swept, burning: false, place: 'firepit' },
        'The stones show their grey faces and the centre is bare again.',
      )
    }
    case 'layfire': {
      const cur = marks.firepit ?? { kindled: 0, swept: 0, lit: 0, burning: false, lastAt: null }
      const lit = cur.lit + 1
      marks.firepit = { ...cur, lit, burning: true, lastAt: at }
      return done(
        `You laid a small fire in the fire pit and watched the first flame catch. The pit is burning, lit ${lit} ${lit === 1 ? 'time' : 'times'}.`,
        { lit, burning: true, place: 'firepit' },
        'The flame takes hold of the dry kindling and the ring throws a little warmth.',
      )
    }
    default:
      return `"${name}" is not a job at any landmark.`
  }
}

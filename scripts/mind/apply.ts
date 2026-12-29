/**
 * The clock and the letters: the two things the tick needs from this file.
 *
 * The old one-call loop lives in the mind files now (`loop.ts`, `step.ts`,
 * `act.ts`), so the house, the rooms, the plan and the world-change code that
 * used to be here are gone. What is left is local time, which every block
 * reads, and the one thing a message from Corbin changes.
 */

import { NEEDS, type CreatureState, type Letter } from '../../shared/types'
import { repairMemoryRow } from '../../shared/voice'

/** His island keeps the owner's clock. Stored times stay UTC; only the reading is local. */
export const TZ = 'America/New_York'

/** Piece 85: real hours per world day in the live yard. Tests keep the old 24h clock. */
export const LIVE_DAY_HOURS = 2
export const LIVE_CLOCK_ANCHOR = '2026-12-29T11:25:48.000Z'
export const LIVE_BUILD = 'p91'
/** Piece 90 build marker kept for older migration checks. */
export const P90_BUILD = 'p90'
/** Piece 89 build marker kept for older migration checks. */
export const P89_BUILD = 'p89'
/** Piece 85 build marker kept for older migration checks. */
export const P85_BUILD = 'p85'
/** Piece 86 build marker kept for older migration checks. */
export const P86_BUILD = 'p86'
/** Piece 87 build marker kept for older migration checks. */
export const P87_BUILD = 'p87'
/** Piece 88 build marker kept for older migration checks. */
export const P88_BUILD = 'p88'
/** Measured live tick length on new code: run 525201 took 526 s (8.8 min). */
export const OBSERVED_LIVE_TICK_MS = 526_000
export const ROBOT_COUNT = 5

/** Piece 86: real tick and day numbers, from the measured live cadence and day length. */
export function tickCadence(dayHours: number = LIVE_DAY_HOURS, tickMs: number = OBSERVED_LIVE_TICK_MS, robots: number = ROBOT_COUNT) {
  const safeHours = Number.isFinite(dayHours) && dayHours > 0 ? dayHours : LIVE_DAY_HOURS
  const safeTick = Number.isFinite(tickMs) && tickMs > 0 ? tickMs : OBSERVED_LIVE_TICK_MS
  const safeRobots = Number.isFinite(robots) && robots > 0 ? Math.floor(robots) : ROBOT_COUNT
  const ticksPerHour = 3_600_000 / safeTick
  const ticksPerDay = safeHours * ticksPerHour
  return {
    dayHours: safeHours,
    tickMinutes: Math.round((safeTick / 60_000) * 100) / 100,
    ticksPerHour: Math.round(ticksPerHour * 100) / 100,
    ticksPerDay: Math.round(ticksPerDay * 100) / 100,
    robots: safeRobots,
    ticksPerRobotPerDay: Math.round((ticksPerDay / safeRobots) * 100) / 100,
    minutesForOneTurnEach: Math.round(((safeRobots * safeTick) / 60_000) * 100) / 100,
    enoughForEveryRobot: ticksPerDay >= safeRobots,
  }
}

export function worldDayHours(): number {
  const raw = Number(process.env.RIVET_DAY_HOURS)
  if (Number.isFinite(raw) && raw >= 1 && raw <= 24) return raw
  // The live tick and talk workflows run in GitHub Actions. No workflow edit is
  // needed: the live yard uses the shorter day, local tests keep the 24h clock.
  if (process.env.GITHUB_ACTIONS === 'true' && /^(tick|talk)$/.test(process.env.GITHUB_WORKFLOW || '')) return LIVE_DAY_HOURS
  return 24
}

/** The live yard runs a shorter day when RIVET_DAY_HOURS is set in the workflow. */
function clockDate(date: Date): Date {
  const dayHours = worldDayHours()
  if (dayHours >= 24) return date
  const anchorRaw = process.env.RIVET_CLOCK_ANCHOR || LIVE_CLOCK_ANCHOR
  const anchor = Date.parse(anchorRaw)
  if (!Number.isFinite(anchor)) return date
  return new Date(anchor + (date.getTime() - anchor) * (24 / dayHours))
}

/** Piece 85: schema version 9 adds the real day length, health tick times and deploy marker. */
export function ensurePiece85(state: CreatureState, now: Date = new Date()): boolean {
  let changed = false
  if (Number(state.version) < 9) {
    state.version = 9
    changed = true
  }
  if (!Number.isFinite(Number(state.dayHours)) || Number(state.dayHours) <= 0) {
    state.dayHours = worldDayHours()
    changed = true
  }
  // Piece 85 sets its own marker once. Piece 86 migrates to the newer build
  // and set lastDeployAt there; never reset it on every tick.
  if (!state.liveBuild || (state.liveBuild !== P85_BUILD && state.liveBuild !== P86_BUILD && state.liveBuild !== P87_BUILD && state.liveBuild !== P88_BUILD && state.liveBuild !== P90_BUILD && state.liveBuild !== LIVE_BUILD)) {
    state.liveBuild = P85_BUILD
    state.lastDeployAt = now.toISOString()
    changed = true
  }
  return changed
}

/** One real tick timestamp, kept in the state file for the 24-hour health count. */
export function recordTickTime(state: CreatureState, now: Date = new Date()): void {
  const list = (Array.isArray(state.tickTimes) ? state.tickTimes : []).filter((x) => typeof x === 'string' && Number.isFinite(Date.parse(x)))
  list.push(now.toISOString())
  const cut = now.getTime() - 48 * 3_600_000
  const kept = list.filter((x) => Date.parse(x) >= cut).sort((a, b) => Date.parse(a) - Date.parse(b))
  state.tickTimes = kept.slice(-800)
}

const hourFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const dateFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function localHour(date: Date): number {
  const parts = hourFmt.formatToParts(clockDate(date))
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
  return Math.round((h + m / 60) * 100) / 100
}

export function localDateKey(date: Date): string {
  const parts = dateFmt.formatToParts(clockDate(date))
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, Math.round(n * 1000) / 1000))

/**
 * Answering the owner: the model wrote the line, so it is his. A failed call is
 * not a line.
 *
 * The same call that wrote the line also read it, so `intent` holds what kind of
 * line it is and what to really do about it. A command or a mixed line becomes a
 * job for him at once, with that reading kept beside it: the worker acts on the
 * reading and never pays for a second call to read the same words again.
 */
export function applyReply(
  stateIn: CreatureState,
  message: string,
  reply: string | null,
  now: Date,
  intent?: string | null,
): CreatureState {
  const state: CreatureState = structuredClone(stateIn)
  const at = now.toISOString()
  const letter: Letter = { at, from: 'owner' as const, text: message.slice(0, 400), reply }
  if (intent) letter.intent = intent

  // something happened in the middle of a block, and it is worth knowing why
  if (state.plan && state.plan.outcome === 'running') {
    state.plan.note = 'a message came in the middle of it'
  }

  if (!reply) {
    state.resting = true
    state.memory.push({
      at,
      kind: 'quiet',
      text: repairMemoryRow('someone wrote to him, but the signal was quiet. He did not answer'),
    })
  } else {
    state.resting = false
    state.thought = reply
    state.thoughtAt = at
    state.mood = clamp01(state.mood + 0.04)
    state.energy = clamp01(state.energy - 0.004)
    state.memory.push({ at, kind: 'heard', text: repairMemoryRow(`answered the person: ${reply}`) })
  }

  // a command, or a command with a word, is a real job: it waits for him like a
  // request of the person, and the reading of the line goes with it
  if (intent && /"kind"\s*:\s*"(command|mixed)"/.test(intent)) {
    const already = (state.requests ?? []).some((r) => r.from === 'person' && r.text === message && !r.answer)
    if (!already) {
      state.requests = [
        ...(state.requests ?? []),
        {
          id: `you-${now.getTime()}`,
          at,
          text: message.slice(0, 400),
          kind: 'change',
          answer: 'open',
          from: 'person',
          intent,
        },
      ].slice(-40)
    }
  }

  state.letters = [...state.letters, letter].slice(-8)
  state.memory = state.memory.slice(-12)
  return state
}

/** The page shows these, so the body has to be readable in the JSON too. */
export function needsInWords(state: CreatureState): string {
  return NEEDS.map((n) => `${n} ${Math.round(state.needs[n] * 100)}`).join(', ')
}

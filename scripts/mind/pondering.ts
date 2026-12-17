import type { CreatureState } from '../../shared/types'
import type { ActionName } from './manifest'

/**
 * The wonder he keeps coming back to.
 *
 * Corbin's words: a ponder must be able to end in something. After two or three
 * wonders about the same thing he may go and do one thing about it - that is how a
 * free spirit behaves. So a repeated wonder is read from his own record, and the
 * acts that would answer it are offered first. It is never forced: the wonder
 * only leans on the choice, and a wanderer may leave it alone.
 */

type Wonder = { at: string; what: string; place?: string; status?: 'open' | 'tried' | 'letgo' }

export type WonderWant = {
  /** the thing he keeps wondering about, in his own words */
  what: string
  /** how many times he has wondered about it */
  times: number
  /** the acts that would answer it */
  acts: ActionName[]
  /** where the thing really is, when that is known */
  place?: string
}

/** Where each kind of thing really is in the yard. */
const PLACE_OF: { test: RegExp; place: string }[] = [
  { test: /\b(pot|pots|seed|bean|soil|plant)\b/i, place: 'house' },
  { test: /\b(pond|water|reeds|ripple)\b/i, place: 'pond' },
  { test: /\b(stone|statue|chisel|sand)\b/i, place: 'sandbox' },
  { test: /\b(picture|painting|canvas|easel|crayon)\b/i, place: 'easel' },
  { test: /\b(note|journal|paper|pencil|page|insert)\b/i, place: 'desk' },
  { test: /\b(board|notice|pin)\b/i, place: 'board' },
  { test: /\b(sky|light|moon|sun)\b/i, place: 'middle' },
  { test: /\b(tree|crown|branch)\b/i, place: 'tree' },
  { test: /\b(park|field|far)\b/i, place: 'park' },
  { test: /\b(seat|bench|water)\b/i, place: 'seat' },
]

/** The acts that answer a wonder about this kind of thing. */
function actsFor(what: string): ActionName[] {
  if (/\b(pot|pots|seed|bean|soil|plant)\b/i.test(what)) return ['pots', 'water', 'prune', 'tidy', 'look']
  if (/\b(stone|statue|chisel|sand)\b/i.test(what)) return ['sculpt', 'scrape', 'cairn', 'look']
  if (/\b(picture|painting|canvas|easel|crayon)\b/i.test(what)) return ['paint', 'line', 'tidy', 'turn', 'look']
  if (/\b(note|journal|paper|pencil|page|insert)\b/i.test(what)) return ['readback', 'write', 'page', 'look']
  if (/\b(board|notice|pin)\b/i.test(what)) return ['readboard', 'pinmark', 'pin', 'unpin', 'look']
  if (/\b(sky|light|moon|sun)\b/i.test(what)) return ['sun', 'sky']
  if (/\b(pond|water|reeds)\b/i.test(what)) return ['touchwater', 'lakeside', 'weave', 'floatboat', 'look']
  return ['look', 'examine']
}

/**
 * The wonder he has come back to twice or more, or null.
 *
 * Only his own record decides: `state.wonders`, written by the `wonder` act.
 */
export function repeatedWonder(state: CreatureState, min = 2): WonderWant | null {
  // a wondering that was tried or let go is finished and is not a live weight
  const wonders = ((state as unknown as { wonders?: Wonder[] }).wonders ?? []).filter(
    (w) => w && w.what && w.status !== 'tried' && w.status !== 'letgo',
  )
  if (!wonders.length) return null
  const last = wonders.slice(-6)
  const counts = new Map<string, number>()
  for (const w of last) counts.set(w.what, (counts.get(w.what) ?? 0) + 1)
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
  if (!best || best[1] < min) return null
  const spot = PLACE_OF.find((p) => p.test.test(best[0]))
  const stored = [...last].reverse().find((w) => w.what === best[0])?.place
  return { what: best[0], times: best[1], acts: actsFor(best[0]), place: stored || spot?.place }
}

/** True when he is thoughtful or low, which is when pondering belongs. */
export function thoughtful(state: CreatureState): boolean {
  const f = state.feelings
  if (!f) return false
  return f.energy < 0.4 || f.joy < 0.4 || f.wonder > 0.5 || f.calm > 0.6
}

/** A repeated action or ponder rests this long before it can be offered again. */
export const STALL_MS = 30 * 60_000
/** The same thing is not turned over again inside this stretch. */
export const PONDER_REPEAT_MS = 30 * 60_000

/** The words of a refusal that means he gave no reason of his own. */
export function noReasonRefusal(text: unknown): boolean {
  return /you gave no reason of your own/i.test(String(text ?? ''))
}

const ponderedKey = (raw: unknown): string =>
  String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:the|a|an)\s+/, '')
    .trim()

export { ponderedKey }

type DecisionLike = {
  at?: string
  action?: string
  ok?: boolean
  result?: string
  params?: Record<string, string>
  changes?: Record<string, unknown>
}

type PonderRow = { at: string; what: string; place: string }

export type StallBlock = { action: string; place: string; why: string; until: string }

const flatReason = (raw: unknown): string =>
  String(raw ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

const ponderedWhatOf = (d: DecisionLike): string => {
  const change = d.changes?.pondered
  if (typeof change === 'string' && change.trim()) return change.trim()
  const param = d.params?.what
  if (typeof param === 'string' && param.trim()) return param.trim()
  const m = /turned\s+(.+?)\s+over/i.exec(String(d.result ?? ''))
  return m?.[1]?.trim() ?? ''
}

const decisionPlaceOf = (state: CreatureState, d: DecisionLike): string => {
  const change = d.changes?.place
  if (typeof change === 'string' && change) return change
  if (d.action === 'walk' && d.params?.to) return String(d.params.to)
  return String(state.place ?? '')
}

/** Real ponders from his record, newest last, inside the requested window. */
export function recentPonders(state: CreatureState, now: Date = new Date(), windowMs = PONDER_REPEAT_MS): PonderRow[] {
  const since = now.getTime() - windowMs
  const out: PonderRow[] = []
  const seen = new Set<string>()
  for (const d of (state.decisions ?? []) as unknown as DecisionLike[]) {
    if (!d || d.action !== 'ponder' || d.ok === false) continue
    const at = String(d.at ?? '')
    const t = Date.parse(at)
    if (!Number.isFinite(t) || t < since) continue
    const what = ponderedWhatOf(d)
    if (!what) continue
    const key = `${at}|${ponderedKey(what)}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ at, what, place: decisionPlaceOf(state, d) })
  }
  const host = state as unknown as { ponders?: { at?: string; what?: string }[] }
  for (const p of host.ponders ?? []) {
    if (!p || !p.at || !p.what) continue
    const t = Date.parse(p.at)
    if (!Number.isFinite(t) || t < since) continue
    const key = `${p.at}|${ponderedKey(p.what)}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ at: p.at, what: p.what, place: String(state.place ?? '') })
  }
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

/** The most recent ponder of this same thing, when it is inside the window. */
export function recentPonderOf(state: CreatureState, what: string, now: Date = new Date(), windowMs = PONDER_REPEAT_MS): PonderRow | null {
  const key = ponderedKey(what)
  if (!key) return null
  const rows = recentPonders(state, now, windowMs)
  for (let i = rows.length - 1; i >= 0; i--) {
    if (ponderedKey(rows[i].what) === key) return rows[i]
  }
  return null
}

/**
 * The action that is stalled at this place, or null.
 *
 * Two empty ponders on the same thing in one place, two failures for the same
 * reason in one place, or one refusal for having no reason of his own: that act
 * is not offered there again for half an hour.
 */
export function stallOf(state: CreatureState, action: string, place: string, now: Date = new Date()): StallBlock | null {
  const name = String(action ?? '')
  const atPlace = String(place ?? '')
  if (!name) return null
  const nowMs = now.getTime()
  const cutoff = nowMs - STALL_MS
  const rows: { d: DecisionLike; at: number }[] = []
  for (const d of [...((state.decisions ?? []) as unknown as DecisionLike[])].reverse()) {
    if (!d || d.action !== name) continue
    if (decisionPlaceOf(state, d) !== atPlace) continue
    const t = Date.parse(String(d.at ?? ''))
    if (!Number.isFinite(t)) continue
    if (t < cutoff || t > nowMs + 60_000) continue
    rows.push({ d, at: t })
    if (rows.length >= 2) break
  }
  const latest = rows[0]
  if (latest && latest.d.ok === false && noReasonRefusal(latest.d.result)) {
    return {
      action: name,
      place: atPlace,
      why: `${name} was refused at ${atPlace} because you gave no reason of your own. It is not offered again for half an hour`,
      until: new Date(latest.at + STALL_MS).toISOString(),
    }
  }
  const second = rows[1]
  if (
    latest &&
    second &&
    latest.d.ok === false &&
    second.d.ok === false &&
    flatReason(latest.d.result) === flatReason(second.d.result)
  ) {
    return {
      action: name,
      place: atPlace,
      why: `${name} was refused twice in a row at ${atPlace} for the same reason. It is not offered again for half an hour`,
      until: new Date(latest.at + STALL_MS).toISOString(),
    }
  }
  if (name === 'ponder') {
    const ponders = recentPonders(state, now).filter((p) => p.place === atPlace)
    if (ponders.length >= 2) {
      const last = ponders[ponders.length - 1]
      const before = ponders[ponders.length - 2]
      if (ponderedKey(last.what) === ponderedKey(before.what)) {
        return {
          action: name,
          place: atPlace,
          why: `you already turned ${last.what} over at ${atPlace} twice in a row for nothing new. Ponder is not offered there again for half an hour`,
          until: new Date(Date.parse(last.at) + STALL_MS).toISOString(),
        }
      }
    }
  }
  return null
}

export function stallBlocked(state: CreatureState, action: string, place: string, now: Date = new Date()): boolean {
  return Boolean(stallOf(state, action, place, now))
}

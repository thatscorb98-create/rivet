import type { CreatureState, OwnThingKind, OwnThingNotice } from './types'
import { builtOf, buildOf, builtPlaceOf } from './mind'
import { placeLabelOf } from './places'

/**
 * His own work, noticed where it really is.
 *
 * A notice is built only from a real made page or painting, a built wish, or a
 * line he pinned on the board, with its real date from the file. It fires only
 * when he stands at that thing's place or is looking at that thing in a recent
 * act. It is deterministic and makes no model call.
 *
 * At most one notice per thing per local day, and only OWN_NOTICE_MAX_PER_DAY
 * notices in one day.
 */

export const OWN_NOTICE_MAX_PER_DAY = 3

const clean = (raw: unknown): string => String(raw ?? '').replace(/\s+/g, ' ').trim()
const dayFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
export function ownThingLocalDate(at: string | Date): string {
  const d = at instanceof Date ? at : new Date(at)
  if (!Number.isFinite(d.getTime())) return ''
  const parts = dayFmt.formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

const clip = (s: string, n: number): string => {
  const t = s.replace(/["“”]+/g, '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1).trim()}...` : t
}

const feelingWordNow = (state: CreatureState): string => {
  const f = state.feelings
  const mood = Number.isFinite(state.mood) ? state.mood : 0.5
  const joy = f?.joy ?? mood
  const calm = f?.calm ?? 0.5
  const energy = f?.energy ?? state.energy ?? 0.5
  if (mood <= 0.35 || (joy <= 0.28 && energy <= 0.45)) return 'low'
  if (calm >= 0.62 && calm >= joy - 0.06) return 'calm'
  if (joy >= 0.65 || mood >= 0.78) return 'good'
  return 'steady'
}

/** A real thing he made, with its real place, date and own words. */
export type OwnThing = {
  kind: OwnThingKind
  id: string
  name: string
  place: string
  at: string
  madeDate: string
  madeDay: number | null
  detail: string
  feltThen: string
}

type MadeItem = {
  id?: string
  at?: string
  kind?: string
  title?: string
  subject?: string
  text?: string
  place?: string
  day?: number
  source?: { mood?: string; feeling?: string; words?: string; shelf?: string }
}
type PinItem = { at?: string; text?: string }

const madePlaceOf = (state: CreatureState, m: MadeItem, kind: 'painting' | 'page'): string => {
  if (kind === 'page') return 'journal'
  const p = clean(m.place)
  if (p) return p
  const at = Date.parse(String(m.at ?? ''))
  if (Number.isFinite(at)) {
    const near = (state.decisions ?? []).find((d) => {
      if (!d || !/paint|page/i.test(String(d.action ?? ''))) return false
      const t = Date.parse(String(d.at ?? ''))
      return Number.isFinite(t) && Math.abs(t - at) < 10 * 60_000 && clean(d.changes?.place)
    })
    if (near) return clean(near.changes?.place)
  }
  return 'studio'
}

/** Every real own thing, newest first, read only from the state file. */
export function ownThingsOf(state: CreatureState): OwnThing[] {
  const things: OwnThing[] = []
  const made = ((state as unknown as { made?: MadeItem[] }).made ?? []).filter(Boolean)
  for (const m of made) {
    const kind = m.kind === 'page' ? 'page' : m.kind === 'painting' ? 'painting' : null
    if (!kind) continue
    const at = clean(m.at)
    const date = ownThingLocalDate(at)
    if (!date) continue
    const title = clean(m.title || m.subject) || (kind === 'page' ? 'a page' : 'a painting')
    const id = clean(m.id) || `${kind}|${at}|${title}`
    const rawText = kind === 'page' ? clean(m.text).replace(/["“”]+/g, '') : ''
    const feeling = clean(m.source?.mood) || clean(m.source?.feeling)
    things.push({
      kind,
      id,
      name: title,
      place: madePlaceOf(state, m, kind),
      at,
      madeDate: date,
      madeDay: Number.isFinite(Number(m.day)) ? Number(m.day) : null,
      detail: rawText ? clip(rawText, 110) : '',
      feltThen: feeling,
    })
  }
  for (const w of builtOf(state)) {
    const at = clean((w as unknown as { builtAt?: string }).builtAt || (w as unknown as { at?: string }).at)
    const date = ownThingLocalDate(at)
    if (!date) continue
    const key = clean(w.build)
    const spec = buildOf(key)
    const text = clean(w.text)
    let name = text || spec?.name || 'what I built'
    if (key === 'pot' && !/pot/i.test(name)) name = 'the seed pot'
    if (key === 'monument' && !/monument/i.test(name)) name = 'the monument'
    const place = spec ? builtPlaceOf(w) : clean(w.place) || 'middle'
    things.push({
      kind: 'built',
      id: clean(w.id) || `built:${key}:${at}`,
      name,
      place,
      at,
      madeDate: date,
      madeDay: null,
      detail: clean((w as unknown as { doneLine?: string }).doneLine),
      feltThen: '',
    })
  }
  const pins = ((state.board ?? []) as PinItem[]).filter((b) => b && clean(b.text))
  for (const b of pins) {
    const at = clean(b.at)
    const date = ownThingLocalDate(at)
    if (!date) continue
    const text = clean(b.text)
    things.push({
      kind: 'pin',
      id: `pin|${at}|${text}`,
      name: text,
      place: 'board',
      at,
      madeDate: date,
      madeDay: null,
      detail: text,
      feltThen: '',
    })
  }
  return things.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}

const wordsOf = (s: string): string[] =>
  clean(s)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3)

/** True when a recent real act is looking at this thing, even from the record. */
export function lookingAtOwnThing(state: CreatureState, thing: OwnThing, now: Date = new Date()): boolean {
  const decisions = (state.decisions ?? []).slice(-4)
  const nameWords = wordsOf(thing.name)
  for (const d of decisions) {
    if (!d || d.ok === false) continue
    const action = clean(d.action).toLowerCase()
    if (!/^(examine|look|turn|readboard|read|use|paint|write|page|pots|ponder)$/.test(action)) continue
    const at = Date.parse(String(d.at ?? ''))
    if (!Number.isFinite(at) || now.getTime() - at > 20 * 60_000) continue
    const text = [
      d.action,
      d.result,
      d.say,
      d.think,
      d.because,
      d.params && typeof d.params === 'object' ? Object.values(d.params).join(' ') : '',
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    if ((thing.kind === 'pin' || thing.kind === 'built' || thing.kind === 'page') && text.includes(thing.name.toLowerCase())) return true
    if (nameWords.length && nameWords.filter((w) => text.includes(w)).length >= Math.min(2, nameWords.length)) return true
    if (thing.kind === 'pin' && action === 'readboard' && clean(d.result).toLowerCase().includes('board')) return true
  }
  return false
}

export function ownThingAtPlace(state: CreatureState, thing: OwnThing): boolean {
  return clean(state.place) === thing.place
}

/** True when this exact thing was already noticed on the local day. */
export function ownThingNoticedOn(state: CreatureState, thing: OwnThing, day: string): boolean {
  return (state.ownNotices ?? []).some((n) => n && n.itemId === thing.id && n.day === day)
}

export function ownNoticesOn(state: CreatureState, day: string): OwnThingNotice[] {
  return (state.ownNotices ?? []).filter((n) => n && n.day === day)
}

const dayPhrase = (thing: OwnThing, state: CreatureState, today: string): string => {
  if (thing.madeDay != null && Number.isFinite(thing.madeDay)) return `day ${thing.madeDay} (${thing.madeDate})`
  if (thing.madeDate === today && Number.isFinite(state.day)) return `day ${state.day} (${thing.madeDate})`
  return thing.madeDate
}

/** One plain line in his own words: the thing, the real day, and a real feeling. */
export function ownThingNoticeLine(state: CreatureState, thing: OwnThing, today: string): string {
  const when = dayPhrase(thing, state, today)
  const place = placeLabelOf(state, thing.place)
  const nowFeel = feelingWordNow(state)
  const thenFeel = clean(thing.feltThen)
  const feeling = thenFeel
    ? `I felt ${thenFeel} then, and I feel ${nowFeel} now.`
    : `I feel ${nowFeel} when I see it now.`
  if (thing.kind === 'painting') {
    return `I painted "${thing.name}" at ${place} on ${when}; ${feeling}`
  }
  if (thing.kind === 'page') {
    const own = thing.detail ? ` It says: ${thing.detail.replace(/[.]+$/, '')}.` : ''
    return `I wrote "${thing.name}" at ${place} on ${when}.${own} ${feeling}`.replace(/\s+/g, ' ').replace(/\.\s*\./g, '.')
  }
  if (thing.kind === 'built') {
    return `I built "${thing.name}" on ${when}, and it is still at ${place}; ${feeling}`
  }
  return `I pinned "${thing.name}" on the board on ${when}; ${feeling}`
}

/** The acts that really answer a notice about one of his own things. */
export function ownNoticeWant(kind: OwnThingKind): string[] {
  if (kind === 'painting') return ['examine', 'turn', 'paint', 'look', 'ponder']
  if (kind === 'page') return ['readback', 'look', 'write', 'page', 'ponder']
  if (kind === 'built') return ['use', 'look', 'examine', 'pots', 'sit', 'ponder']
  return ['readboard', 'look', 'unpin', 'pin', 'ponder']
}

/**
 * The next own-thing notice that is true right now, or null.
 * Only a real thing at his real place (or one a recent act is looking at),
 * never twice for the same thing on the same day, and never more than a few.
 */
export function ownThingNoticeCandidate(state: CreatureState, now: Date = new Date()): OwnThingNotice | null {
  const today = clean(state.localDate) || ownThingLocalDate(now)
  const todayCount = ownNoticesOn(state, today).length
  if (todayCount >= OWN_NOTICE_MAX_PER_DAY) return null
  const here = ownThingsOf(state).filter(
    (t) => !ownThingNoticedOn(state, t, today) && (ownThingAtPlace(state, t) || lookingAtOwnThing(state, t, now)),
  )
  const thing = here[0]
  if (!thing) return null
  const line = ownThingNoticeLine(state, thing, today)
  return {
    at: now.toISOString(),
    day: today,
    kind: thing.kind,
    itemId: thing.id,
    itemName: thing.name,
    place: thing.place,
    madeDay: thing.madeDay,
    madeDate: thing.madeDate,
    line,
    ...(thing.feltThen ? { feltThen: thing.feltThen } : {}),
    feelsNow: feelingWordNow(state),
  }
}

/** Record a true own-thing notice once. Returns the recorded notice, or null. */
export function recordOwnThingNotice(state: CreatureState, now: Date = new Date()): OwnThingNotice | null {
  const candidate = ownThingNoticeCandidate(state, now)
  if (!candidate) return null
  const list = state.ownNotices ?? []
  if (list.some((n) => n && n.itemId === candidate.itemId && n.day === candidate.day)) return null
  const next = [...list, candidate].slice(-40)
  state.ownNotices = next
  return candidate
}

/** The latest own notice from today that no real act has answered yet. */
export function latestOpenOwnNotice(state: CreatureState, now: Date = new Date()): OwnThingNotice | null {
  const today = clean(state.localDate) || ownThingLocalDate(now)
  const list = ownNoticesOn(state, today)
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const n = list[i]
    if (n && !n.followedBy) return n
  }
  return null
}

/** True when this real act answers, looks closer at, adds to, or leaves his own thing. */
export function ownNoticeFitsAct(notice: OwnThingNotice, act: { action: string; params?: Record<string, string>; doing?: string; because?: string }): boolean {
  const action = clean(act.action).toLowerCase()
  const want = ownNoticeWant(notice.kind)
  const actText = [act.action, act.doing, act.params?.subject, act.params?.what, act.params?.at, act.params?.to, act.params?.seed, act.because]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  if (actText.includes(notice.itemName.toLowerCase())) return true
  if (want.includes(action)) {
    // a want action only answers the thing at its own place, or when the act names it
    return clean(act.params?.at ?? '') === notice.place || clean(act.params?.subject ?? '').toLowerCase().includes(notice.itemName.toLowerCase()) || action === 'readboard' || action === 'look' || action === 'examine' || action === 'ponder' || action === 'sit'
  }
  return false
}

/** Mark the open notice as answered by a real act that really ran. */
export function markOwnNoticeFollowed(
  state: CreatureState,
  action: string,
  at: string,
  because: string,
  now: Date = new Date(),
): boolean {
  const open = latestOpenOwnNotice(state, now)
  if (!open) return false
  const list = state.ownNotices ?? []
  const idx = list.findIndex((n) => n && n.at === open.at && n.itemId === open.itemId)
  if (idx < 0) return false
  list[idx] = { ...list[idx]!, followedBy: { action, at, because } }
  state.ownNotices = list
  return true
}

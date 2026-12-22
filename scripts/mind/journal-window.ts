import { localDateKey, localHour } from './apply'
import { planWindowOfTime } from './dayplan'

/** A plan shape read by the journal window helpers. */
export type JournalPlanLike = {
  startedAt?: string
  endsAt?: string
  goal?: string
  parts?: { startHour?: number; endHour?: number; what?: string }[]
} | null

/** The plan window a journal line belongs to, on the owner's clock. */
export const journalWindowOf = (at: string): string => {
  const ms = Date.parse(String(at ?? ''))
  if (!Number.isFinite(ms)) return ''
  return `${localDateKey(new Date(ms))}|${planWindowOfTime(at).at}`
}

/** The real day part a journal time belongs to, from its local clock hour. */
export function journalPartOf(state: { plan?: JournalPlanLike }, at: string): string {
  const ms = Date.parse(String(at ?? ''))
  if (!Number.isFinite(ms)) return ''
  const day = localDateKey(new Date(ms))
  const hour = localHour(new Date(ms))
  const parts = state.plan?.parts ?? []
  const part = parts.find(
    (p) =>
      p &&
      Number.isFinite(Number(p.startHour)) &&
      Number.isFinite(Number(p.endHour)) &&
      hour >= Number(p.startHour) &&
      hour < Number(p.endHour),
  )
  if (part) return `${day}|part:${Number(part.startHour)}-${Number(part.endHour)}`
  return `${day}|win:${planWindowOfTime(at).at}`
}

const sameJournalDay = (state: { day?: number }, entry: { day?: number }): boolean => {
  const a = Number(state?.day)
  const b = Number(entry?.day)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return true
  return a === b
}

/**
 * True when the journal already has an entry in this five-minute block window
 * or in the same real part of the day. An older day's row never blocks today.
 */
export function journalHasBlockEntry(
  state: {
    day?: number
    journal?: { at?: string; day?: number; text?: string }[]
    plan?: { startedAt?: string; endsAt?: string; parts?: NonNullable<JournalPlanLike>['parts'] } | null
  },
  at: string,
): boolean {
  const rows = (state.journal ?? []).filter((j) => sameJournalDay(state, j ?? {}))
  const start = Date.parse(String(state.plan?.startedAt ?? ''))
  const end = Date.parse(String(state.plan?.endsAt ?? ''))
  if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
    const inBlock = rows.some((j) => {
      const when = Date.parse(String(j?.at ?? ''))
      return Number.isFinite(when) && when >= start && when <= end
    })
    if (inBlock) return true
  }
  const partKey = journalPartOf(state, at)
  if (!partKey) return false
  return rows.some((j) => journalPartOf(state, String(j?.at ?? '')) === partKey)
}

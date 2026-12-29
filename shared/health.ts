import type { CreatureState } from './types'

/**
 * Piece 85: one plain health row for the Society pane. Every value comes from
 * the state file; a value the state does not hold says unknown, never zero.
 */
const clean = (v: unknown, max = 80): string => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

const validMs = (value: unknown): number => {
  if (typeof value !== 'string' || !value) return NaN
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : NaN
}

function ageWords(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000))
  if (sec < 60) return sec <= 1 ? '1 sec ago' : `${sec} sec ago`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min} min ago`
  const h = Math.floor(min / 60)
  const rest = min % 60
  return rest ? `${h} h ${rest} min ago` : `${h} h ago`
}

function hourWords(h: number): string {
  return String(Math.round(h * 100) / 100)
}

export function healthLine(s: CreatureState, nowMs: number = Date.now()): string {
  const parts: string[] = []

  const lastMs = validMs(s.lastTick)
  if (!Number.isFinite(lastMs)) {
    parts.push('last tick: unknown')
  } else {
    const at = new Date(lastMs).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
    parts.push(`last tick: ${at} (${ageWords(nowMs - lastMs)})`)
  }

  const times = Array.isArray(s.tickTimes) ? s.tickTimes.filter((x) => Number.isFinite(validMs(x))) : []
  if (!times.length) {
    parts.push('ticks in last 24h: unknown')
  } else {
    const cut = nowMs - 24 * 3_600_000
    const count = times.filter((x) => {
      const ms = validMs(x)
      return ms >= cut && ms <= nowMs + 60_000
    }).length
    parts.push(`ticks in last 24h: ${count}`)
  }

  const day = Number(s.day)
  const hour = Number(s.hour)
  const dayOk = s.day !== undefined && s.day !== null && Number.isFinite(day)
  const hourOk = s.hour !== undefined && s.hour !== null && Number.isFinite(hour)
  parts.push(`day: ${dayOk ? day : 'unknown'}, hour: ${hourOk ? hourWords(hour) : 'unknown'}`)

  const deployMs = validMs(s.lastDeployAt)
  if (!Number.isFinite(deployMs)) {
    parts.push('lookup since last deploy: unknown')
  } else {
    const computer = s.computer as
      | {
          sessions?: { attempts?: { at?: string }[] }[]
          learnings?: { at?: string; fetchedAt?: string }[]
        }
      | undefined
    const lookups = Array.isArray(s.lookups) ? s.lookups : []
    if (!computer && !lookups.length) {
      parts.push('lookup since last deploy: unknown')
    } else {
      const stamps: number[] = []
      for (const session of computer?.sessions ?? []) {
        for (const attempt of session?.attempts ?? []) {
          const ms = validMs(attempt?.at)
          if (Number.isFinite(ms)) stamps.push(ms)
        }
      }
      for (const learning of computer?.learnings ?? []) {
        const ms = validMs(learning?.fetchedAt || learning?.at)
        if (Number.isFinite(ms)) stamps.push(ms)
      }
      for (const lookup of lookups) {
        const ms = validMs((lookup as { at?: string })?.at)
        if (Number.isFinite(ms)) stamps.push(ms)
      }
      const happened = stamps.some((ms) => ms >= deployMs)
      parts.push(`lookup since last deploy: ${happened ? 'yes' : 'no'}`)
    }
  }

  const dayHours = Number(s.dayHours)
  if (s.dayHours !== undefined && s.dayHours !== null && Number.isFinite(dayHours) && dayHours > 0) {
    const perDay = Math.round((24 / dayHours) * 100) / 100
    parts.push(`day length: ${clean(hourWords(dayHours))} real hours per day (${clean(perDay)} days per 24 real hours)`)
  } else {
    parts.push('day length: unknown')
  }

  return parts.join(' · ')
}

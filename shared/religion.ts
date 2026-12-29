import type { Belief } from './types'

/** Piece 86: the real holder count and how many more are needed for a religion. */
export const RELIGION_MIN_HOLDERS = 3

export function religionProgress(belief: Belief | null | undefined): {
  holders: number
  need: number
  started: boolean
  text: string
} {
  const holders = (belief?.positions ?? []).filter((p) => p && p.stance === 'agree').length
  const need = Math.max(0, RELIGION_MIN_HOLDERS - holders)
  const started = need === 0
  const text = started
    ? `${holders} holders · religion started`
    : `${holders} holder${holders === 1 ? '' : 's'} · needs ${need} more`
  return { holders, need, started, text }
}

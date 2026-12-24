import type { CreatureState } from './types'
import type { Made } from './zoo'

/**
 * Rivet's little bag: three real things he found or made.
 *
 * It is not a new panel or a game. The bag is one row in what he made, and its
 * three things are real names from his own keepsakes, builds and paintings. The
 * bag subject can be painted like any other thing.
 */

export type BagItem = { id: string; name: string; kind: 'found' | 'made'; at: string }

type BagState = { items?: BagItem[]; at?: string }
type StateWithBag = CreatureState & { bag?: BagState; world?: Record<string, unknown> }

export const BAG_MAX = 3
export const BAG_ROW_ID = 'bag-row'

export function bagOf(state: unknown): BagItem[] {
  const bag = (state as StateWithBag | null)?.bag
  if (!bag || !Array.isArray(bag.items)) return []
  return bag.items.filter((x) => x && typeof x.name === 'string' && x.name.trim()).slice(0, BAG_MAX)
}

const cleanName = (raw: unknown): string =>
  String(raw ?? '')
    .replace(/\s+/g, ' ')
    .replace(/[.,;:]+$/g, '')
    .trim()
    .slice(0, 70)

const kindOfName = (name: string): 'found' | 'made' => {
  if (/\b(stone|pebble|rock|shell|feather|leaf|seed|acorn|twig)\b/i.test(name) && !/\b(carving|card|boat|feeder|pot|monument|painting|painted)\b/i.test(name))
    return 'found'
  return 'made'
}

/** Real found or made things from his world, newest first, no repeats. */
export function bagItemsFromWorld(state: unknown, now: Date = new Date()): BagItem[] {
  const st = state as StateWithBag | null
  const found: { name: string; at: string; kind: 'found' | 'made' }[] = []
  const add = (raw: unknown, at: unknown, kind?: 'found' | 'made'): void => {
    const name = cleanName(raw)
    if (!name || found.some((x) => x.name.toLowerCase() === name.toLowerCase())) return
    found.push({
      name,
      at: /^\d{4}-\d{2}-\d{2}/.test(String(at ?? '')) ? String(at) : now.toISOString(),
      kind: kind ?? kindOfName(name),
    })
  }
  const walk = (value: unknown, atHint: unknown, depth: number): void => {
    if (depth > 6 || value == null) return
    if (Array.isArray(value)) {
      for (const item of value) walk(item, atHint, depth + 1)
      return
    }
    if (typeof value !== 'object') return
    const rec = value as Record<string, unknown>
    const at = rec.at ?? atHint
    if (typeof rec.name === 'string' && rec.name.trim()) add(rec.name, at, rec.kind === 'found' ? 'found' : undefined)
    for (const key of Object.keys(rec)) {
      if (key === 'name' || key === 'at') continue
      walk(rec[key], at, depth + 1)
    }
  }
  const world = (st?.world ?? {}) as Record<string, unknown>
  walk(world.keepsakes, undefined, 0)
  if (Array.isArray(world.builds)) {
    for (const item of world.builds) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>
        add(rec.name ?? rec.key, rec.at ?? rec.at, 'made')
      }
    }
  }
  // When the world has no keepsakes yet, fall back to real things he made.
  if (!found.length) {
    for (const m of ((st as unknown as { made?: Made[] })?.made ?? [])) {
      if (m.kind === 'painting' && m.title) add(`a painting of ${m.title.replace(/^(?:a|an|the)\s+/i, '')}`, m.at, 'made')
    }
    for (const b of (Array.isArray(world.built) ? world.built : [])) add(b, now, 'made')
  }
  found.sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0))
  return found.slice(0, BAG_MAX).map((x, i) => ({
    id: `bag-${i + 1}-${x.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
    ...x,
  }))
}

/** Plain sentence for the bag row in what he made. */
export function bagLine(items: BagItem[]): string {
  if (!items.length) return 'my bag is empty'
  const names = items.map((x) => x.name)
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  return `my bag holds ${list}`
}

/**
 * Put one bag row in what he made, with the three real things he carries.
 * Runs at tick start; it updates the same row, never adds a second bag.
 */
export function syncBag(state: unknown, now: Date = new Date(), log?: (line: string) => void): Made | null {
  const st = state as StateWithBag & { made?: Made[] }
  if (!st || !Array.isArray(st.made)) return null
  const items = bagItemsFromWorld(state, now)
  if (!items.length) return null
  const at = items[0]?.at ?? now.toISOString()
  const text = bagLine(items)
  const idx = st.made.findIndex((m) => m?.kind === 'bag' || m?.id === BAG_ROW_ID)
  const row: Made = {
    id: BAG_ROW_ID,
    at,
    kind: 'bag',
    title: 'my bag',
    text,
    place: 'house',
    bag: items,
  }
  st.bag = { items, at }
  if (idx >= 0) st.made[idx] = { ...st.made[idx], ...row }
  else st.made = [...st.made, row]
  log?.(`bag: ${text}`)
  return row
}

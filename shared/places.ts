import type { CreatureState } from './types'
import { SPOTS, type SpotKey } from './zoo'
import { THINGS } from './yard'

/**
 * The real places and objects, read from the world state.
 *
 * The chat must never name a place or object that is not in the world. The
 * world record carries `places` and `objects` written by `syncWorld` from the
 * same `SPOTS` and `THINGS` the page and the mind use. When an old state has not
 * been synced yet, the live lists are the same source, never a hand-written
 * template in a reply.
 */

export type WorldPlace = { key: string; label: string }

export function worldPlaces(state?: CreatureState | null): WorldPlace[] {
  const fromState = (state as unknown as { world?: { places?: unknown } } | null)?.world?.places
  if (Array.isArray(fromState)) {
    const places = fromState
      .filter((p): p is WorldPlace => Boolean(p && typeof (p as WorldPlace).key === 'string' && typeof (p as WorldPlace).label === 'string'))
      .map((p) => ({ key: p.key, label: p.label }))
    if (places.length) return places
  }
  return SPOTS.map((s) => ({ key: s.key, label: s.label }))
}

/** Every real place name in the state, with "the" as the world writes it. */
export const placeNamesFromState = (state: CreatureState): string[] => worldPlaces(state).map((p) => p.label)

export const placeLabelOf = (state: CreatureState | null | undefined, key: string): string =>
  worldPlaces(state).find((p) => p.key === key)?.label ?? worldPlaces(state).find((p) => p.key === 'middle')?.label ?? key

/** Every real object name in the world state. */
export function worldObjects(state?: CreatureState | null): string[] {
  const fromState = (state as unknown as { world?: { objects?: unknown } } | null)?.world?.objects
  if (Array.isArray(fromState)) {
    const objects = fromState.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    if (objects.length) return objects
  }
  return THINGS.map((t) => t.name)
}

export const objectNamesFromState = (state: CreatureState): string[] => worldObjects(state)

/** Words a person uses for a place that are not its label. Keyed by real key. */
const ALIASES: Record<string, string[]> = {
  seat: ['park bench', 'old bench', 'bench', 'by the water'],
  house: ['porch step', 'front step', 'home'],
  porch: ['porch', 'porch chair', 'front porch'],
  parkbench: ['bench in the park', 'park bench in the park'],
  journal: ['journal', 'journaling desk', 'writing desk'],
  studio: ['studio', 'art studio'],
  netcafe: ['internet cafe', 'net cafe', 'netcafe', 'cyber cafe', 'computer desk', 'computer'],
  streetbench: ['street bench'],
  street: ['small street', 'new street', 'road'],
  crossing: ['street crossing', 'crossing'],
  sidewalk: ['pavement', 'sidewalk'],
  workbench: ['workbench'],
  parkboard: ['park board'],
  firepit: ['fire pit'],
  footbridge: ['bridge'],
  jetty: ['jetty'],
  greenhouse: ['greenhouse'],
  sandbox: ['sandbox'],
  garden: ['garden bed', 'garden'],
  path: ['flat stone path', 'stone path'],
  pond: ['pond'],
  pondtree: ['tree by the pond', 'pond tree'],
  reeds: ['reeds at the pond', 'reeds'],
  tree: ['big tree'],
  park: ['open park'],
  stones: ['loose stones'],
  middle: ['middle of the yard'],
}

const flatWords = (text: string): string =>
  ` ${String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `

type Match = { key: SpotKey; index: number; length: number }

function matchesIn(text: string, state?: CreatureState | null): Match[] {
  const flat = flatWords(text)
  const found: Match[] = []
  for (const place of worldPlaces(state)) {
    const phrases = new Set<string>()
    const bare = place.label.replace(/^the\s+/i, '').toLowerCase().trim()
    if (bare) phrases.add(bare)
    phrases.add(place.key.toLowerCase())
    for (const alias of ALIASES[place.key] ?? []) phrases.add(alias.toLowerCase())
    for (const phrase of phrases) {
      if (phrase.length < 2) continue
      const needle = ` ${phrase} `
      const at = flat.indexOf(needle)
      if (at >= 0) found.push({ key: place.key as SpotKey, index: at, length: needle.length })
    }
  }
  // earliest words in the line win; a longer name wins on the same start
  found.sort((a, b) => a.index - b.index || b.length - a.length)
  return found
}

/** The real place a line names, in the order the words come. Never a guessed place. */
export function placeInText(text: string, state?: CreatureState | null): SpotKey | null {
  const found = matchesIn(text, state)
  return found.length ? found[0].key : null
}

/** Every real place key a line names, in the order the words come. */
export function placesInText(text: string, state?: CreatureState | null): SpotKey[] {
  const out: SpotKey[] = []
  for (const m of matchesIn(text, state)) if (!out.includes(m.key)) out.push(m.key)
  return out
}

/**
 * The place a sit line names: look after the word "sit" first, so "sit on the
 * street bench, between the art studio and the journaling place" is the bench
 * and not one of the places only used to say where it stands.
 */
export function placeForSit(text: string, state?: CreatureState | null): SpotKey | null {
  const raw = String(text ?? '')
  const sit = raw.toLowerCase().search(/\bsit\b/)
  const tail = sit >= 0 ? raw.slice(sit) : raw
  const found = matchesIn(tail, state)
  return found.length ? found[0].key : null
}

/** True when the words look like an order to go to a place that is not here. */
export function unknownPlacePhrase(text: string): string {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim()
  const m = flat.match(/\b(?:go|goto|walk|head|move|sit|stand|visit)\b[^.;,]*?\b(?:to|at|on|in|by)\s+(?:the\s+)?([a-z][a-z ]{1,28})/i)
  return m ? m[1].replace(/\s+/g, ' ').trim() : ''
}

/**
 * The kind of thing an act is.
 *
 * Corbin's words: his actions feel like a loop. A loop can be seen in his record
 * as the same kind of act in the same place over and over, so this maps every
 * action to one kind, and the loop rules in `rhythm.ts` use that and the place.
 */

export const KIND_OF: Record<string, string> = {
  walk: 'walk',
  lap: 'walk',
  follow: 'walk',
  sit: 'rest',
  stand: 'rest',
  ponder: 'think',
  wonder: 'think',
  sun: 'rest',
  sky: 'rest',
  roost: 'rest',
  look: 'look',
  watch: 'look',
  examine: 'look',
  paint: 'make',
  write: 'make',
  page: 'make',
  insert: 'make',
  pin: 'make',
  unpin: 'make',
  strike: 'make',
  tidy: 'make',
  turn: 'make',
  pots: 'pot',
  water: 'pot',
  prune: 'pot',
  potmove: 'pot',
  plant: 'pot',
  build: 'build',
  shift: 'build',
  sow: 'build',
  mend: 'build',
  dig: 'build',
  pickup: 'carry',
  carry: 'carry',
  scrape: 'stone',
  sculpt: 'stone',
  bucket: 'sand',
  digsand: 'sand',
  pilesand: 'sand',
  pushbarrow: 'sand',
  smoothsand: 'sand',
  think: 'think',
  ask: 'think',
  request: 'think',
  settle: 'think',
  use: 'use',
  obey: 'obey',
  readboard: 'read',
  readback: 'read',
  carve: 'make',
  cairn: 'make',
  pinmark: 'make',
  floatboat: 'make',
  skipstone: 'make',
  tendfire: 'make',
  weave: 'make',
  hangswing: 'make',
  hangfeeder: 'make',
  touchwater: 'make',
  sweepflags: 'make',
}

/** The kind of an act, or the action itself when it is not in the table. */
export const kindOfAct = (action: string): string => KIND_OF[action] ?? action

/** Every kind the yard really has, for the breadth check. */
export const ALL_KINDS: string[] = [...new Set(Object.values(KIND_OF))]

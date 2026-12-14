/**
 * What he really did, and what the new rules would do next.
 *
 *   npx tsx scripts/look.ts [state.json]
 *
 * The first list is his own record, read from the file the worker wrote: no
 * estimate, no sample. The second list is the chooser run over that same state
 * with the loop rules and the mood, so a reader can see whether the old shape
 * comes back. The second list is a simulation, not a claim about the future.
 */

import { readFileSync } from 'node:fs'
import { defaultSoul } from '../shared/soul'
import { kindOfAct } from './mind/kinds'
import { loopReason, pickOffer, refuseReason } from './mind/rhythm'
import { heldMoodOf, moodOf } from '../shared/mood'
import { offersOf } from './mind/manifest'
import type { ActionName } from './mind/manifest'
import type { CreatureState } from '../shared/types'

const path = process.argv[2] ?? 'state/creature.json'
const state = JSON.parse(readFileSync(path, 'utf8')) as CreatureState
const soul = defaultSoul()
void soul

const ACTS: { name: ActionName; place: string }[] = [
  { name: 'walk', place: 'tree' },
  { name: 'sit', place: 'seat' },
  { name: 'sun', place: 'yard' },
  { name: 'sky', place: 'yard' },
  { name: 'roost', place: 'house' },
  { name: 'look', place: 'pond' },
  { name: 'watch', place: 'fence' },
  { name: 'examine', place: 'easel' },
  { name: 'paint', place: 'easel' },
  { name: 'turn', place: 'easel' },
  { name: 'tidy', place: 'easel' },
  { name: 'write', place: 'desk' },
  { name: 'page', place: 'desk' },
  { name: 'readback', place: 'desk' },
  { name: 'strike', place: 'desk' },
  { name: 'insert', place: 'desk' },
  { name: 'pots', place: 'house' },
  { name: 'water', place: 'house' },
  { name: 'prune', place: 'house' },
  { name: 'potmove', place: 'house' },
  { name: 'build', place: 'yard' },
  { name: 'dig', place: 'yard' },
  { name: 'sow', place: 'yard' },
  { name: 'mend', place: 'house' },
  { name: 'shift', place: 'yard' },
  { name: 'pickup', place: 'yard' },
  { name: 'carry', place: 'yard' },
  { name: 'sculpt', place: 'sandbox' },
  { name: 'scrape', place: 'sandbox' },
  { name: 'readboard', place: 'board' },
  { name: 'pin', place: 'board' },
  { name: 'unpin', place: 'board' },
]

const byAction = new Map(ACTS.map((a) => [a.name, a.place]))
const decisions = (state.decisions ?? []).filter((d) => d.ok !== false && d.action)
const now = new Date()

console.log(`His last ${Math.min(20, decisions.length)} real acts, newest last:`)
let prevPlace = ''
for (const d of decisions.slice(-20)) {
  const walked = String(d.params?.to ?? '')
  if (walked) prevPlace = walked
  const place = String(d.changes?.place ?? '') || prevPlace || byAction.get(d.action as ActionName) || '—'
  console.log(
    `  ${String(d.at).slice(0, 16).replace('T', ' ')}  ${String(d.action).padEnd(9)} ${kindOfAct(d.action).padEnd(6)} ${place.padEnd(9)} ${String(d.result ?? '').slice(0, 50)}`,
  )
}

const last20 = decisions.slice(-20).map((d) => ({ action: String(d.action), kind: kindOfAct(d.action) }))
const kinds = new Set(last20.map((a) => a.kind))
console.log(`\nSame kind in the same place twice running: ${(() => {
  let n = 0
  for (let i = 1; i < last20.length; i++) if (last20[i].kind === last20[i - 1].kind) n++
  return n
})()}. Kinds in the last twenty: ${[...kinds].join(', ')} (${kinds.size}).`)

const mood = moodOf(state, now)
console.log(`\nMood read from his own numbers: ${mood.key} — "${mood.line}" (${mood.pace})`)
console.log(`  from: ${JSON.stringify(mood.from)}`)

const offers = offersOf({ state, soul })
console.log(`\nWhat is really on offer for him now (${offers.can.length} acts, ${offers.can.filter((o) => o.name === 'walk').length} walks):`)
console.log('  ' + offers.can.map((o) => o.name).join(', '))
for (const w of offers.can.filter((o) => o.name === 'walk')) console.log(`  walk → ${w.param}: ${/The reason: (.*)$/.exec(w.line)?.[1] ?? 'no reason'}`)
console.log('  refused: ' + offers.cannot.slice(0, 14).map((c) => `${c.name} (${String(c.why).slice(0, 40)})`).join('; '))
const held = heldMoodOf(state, now)
console.log(`\nThe mood that holds: ${held.key} — "${held.line}"`)

console.log('\nThe next 20 with the new rules, over this same state (a simulation):')
const acts = decisions.map((d) => ({ at: d.at, action: String(d.action), key: String(d.action), place: String(d.changes?.place ?? '') }))
for (let i = 0; i < 20; i++) {
  // the same two gates the offer list uses: the loop rules, and the old window
  const open = ACTS.filter((a) => !loopReason(acts, a.name, a.place) && !refuseReason(acts, a.name, '', false))
  const pool = open.length ? open : ACTS.filter((a) => !loopReason(acts, a.name, a.place))
  const pick = pickOffer(state, pool.map((a) => ({ name: a.name, param: a.place, place: a.place })), mood.lean, mood.avoid)
  acts.push({ at: now.toISOString(), action: pick.name, key: pick.name, place: pick.place })
  // his own record grows, exactly as it does in a real block: the pick moves with it
  state.decisions = [
    ...(state.decisions ?? []),
    { at: now.toISOString(), action: pick.name as ActionName, params: { place: pick.place }, ok: true, result: '', changes: { place: pick.place } } as unknown as NonNullable<CreatureState['decisions']>[number],
  ]
  console.log(`  ${pick.name.padEnd(9)} ${kindOfAct(pick.name).padEnd(6)} ${pick.place}`)
}
const simKinds = new Set(acts.slice(-20).map((a) => kindOfAct(a.action)))
console.log(`\nKinds in the next twenty: ${[...simKinds].join(', ')} (${simKinds.size})`)

import { readFileSync, writeFileSync } from 'node:fs'
import type { CreatureState } from '../shared/types'
import { repairDuplicateAnswers } from './mind/inner-sync'

const statePath = process.argv[2] ?? 'state/creature.json'
const soulPath = process.argv[3] ?? 'state/soul.json'
const state = JSON.parse(readFileSync(statePath, 'utf8')) as CreatureState
const soul = JSON.parse(readFileSync(soulPath, 'utf8')) as { memory?: { innerLife?: { answers?: { id?: string; at?: string; words?: string }[] } } }

const report = repairDuplicateAnswers(state, soul)
const answerGroups = (rows: { id?: string; at?: string }[]): number => {
  const seenAt = new Set<string>()
  const seenId = new Set<string>()
  let dup = 0
  for (const row of rows) {
    const at = String(row?.at ?? '')
    const id = String(row?.id ?? '')
    if ((at && seenAt.has(at)) || (id && seenId.has(id))) dup += 1
    if (at) seenAt.add(at)
    if (id) seenId.add(id)
  }
  return dup
}
const stateAfter = state.answers ?? []
const soulAfter = soul.memory?.innerLife?.answers ?? []
if (report.stateAfter !== report.soulAfter || report.stateAfter !== soulAfter.length) {
  throw new Error(`mirrors differ: state ${report.stateAfter}, soul ${report.soulAfter}`)
}
const stateDup = answerGroups(stateAfter)
const soulDup = answerGroups(soulAfter)
if (stateDup || soulDup) throw new Error(`duplicate answer rows remain: state ${stateDup}, soul ${soulDup}`)
if (report.removed > 0 || report.soulBefore !== report.soulAfter) {
  writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`)
  writeFileSync(soulPath, `${JSON.stringify(soul, null, 2)}\n`)
}
console.log(JSON.stringify({ ...report, stateDup, soulDup, newest: stateAfter.slice(0, 3) }))

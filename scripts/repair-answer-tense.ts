import { readFileSync, writeFileSync } from 'node:fs'
import type { CreatureState } from '../shared/types'
import { answerTenseFault, normalizeAnswerTense } from '../shared/voice'

const statePath = process.argv[2] ?? 'state/creature.json'
const soulPath = process.argv[3] ?? 'state/soul.json'
const state = JSON.parse(readFileSync(statePath, 'utf8')) as CreatureState & { trace?: { at?: string; action?: string; words?: string }[] }
const soul = JSON.parse(readFileSync(soulPath, 'utf8')) as { memory?: { innerLife?: { answers?: { id?: string; at?: string; words?: string }[] } } }

const stateAnswers = Array.isArray(state.answers) ? state.answers : []
const soulAnswers = soul.memory?.innerLife?.answers
if (!Array.isArray(soulAnswers)) throw new Error('soul answers are missing')
let beforeState = 0
let beforeSoul = 0
for (const a of stateAnswers) if (answerTenseFault(a.words)) beforeState += 1
for (const a of soulAnswers) if (answerTenseFault(a.words)) beforeSoul += 1

const fixedByAt = new Map<string, string>()
for (const a of stateAnswers) {
  const words = normalizeAnswerTense(a.words)
  if (words) {
    if (words !== a.words) fixedByAt.set(String(a.at ?? ''), words)
    a.words = words
  }
}
for (const a of soulAnswers) {
  const key = String(a.at ?? '')
  const byAt = fixedByAt.get(key)
  if (byAt && byAt !== a.words) a.words = byAt
  else {
    const words = normalizeAnswerTense(a.words)
    if (words && words !== a.words) a.words = words
  }
}
for (const t of state.trace ?? []) {
  if (!t || t.action !== 'answer' || typeof t.words !== 'string') continue
  const words = normalizeAnswerTense(t.words)
  if (words && words !== t.words) t.words = words
}

let afterState = 0
let afterSoul = 0
for (const a of stateAnswers) if (answerTenseFault(a.words)) afterState += 1
for (const a of soulAnswers) if (answerTenseFault(a.words)) afterSoul += 1
const dupCount = (rows: { id?: string; at?: string }[]): number => {
  const ids = new Set<string>()
  const ats = new Set<string>()
  let dup = 0
  for (const row of rows) {
    if ((row.id && ids.has(row.id)) || (row.at && ats.has(row.at))) dup += 1
    if (row.id) ids.add(row.id)
    if (row.at) ats.add(row.at)
  }
  return dup
}
const stateDup = dupCount(stateAnswers)
const soulDup = dupCount(soulAnswers)
if (afterState || afterSoul) throw new Error(`mixed tense remains: state ${afterState}, soul ${afterSoul}`)
if (stateDup || soulDup) throw new Error(`duplicate answer rows remain: state ${stateDup}, soul ${soulDup}`)
if (stateAnswers.length !== soulAnswers.length) throw new Error(`answer rows differ: state ${stateAnswers.length}, soul ${soulAnswers.length}`)
if (beforeState > 0 || beforeSoul > 0) {
  writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`)
  writeFileSync(soulPath, `${JSON.stringify(soul, null, 2)}\n`)
}
const overThree = stateAnswers.filter((a) => String(a.words ?? '').split(/(?<=[.!?])\s+/).filter(Boolean).length > 3).length
console.log(JSON.stringify({ beforeState, beforeSoul, afterState, afterSoul, answers: stateAnswers.length, stateDup, soulDup, overThree, newest: stateAnswers.slice(0, 3) }))

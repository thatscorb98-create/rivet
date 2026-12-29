/**
 * Piece 91: density report. Reads a state file (default state/creature.json)
 * and prints per world day (the live world day is 2 real hours): ticks, turns
 * per robot, talks between pairs, objections, answers, labors and model calls
 * with prompt bytes. Stored model counters start at schema 15 / p91.
 *
 * Run: npx tsx scripts/report-density.ts [statePath]
 */
import { readFileSync } from 'node:fs'
import type { CreatureState } from '../shared/types'
import { LIVE_DAY_HOURS, OBSERVED_LIVE_TICK_MS, ROBOT_COUNT, tickCadence } from './mind/apply'

const path = process.argv[2] || 'state/creature.json'
const state = JSON.parse(readFileSync(path, 'utf8')) as CreatureState & { made?: { at?: string }[] }
const dayHours = Number(state.dayHours) > 0 ? Number(state.dayHours) : LIVE_DAY_HOURS
const dayMs = dayHours * 3_600_000
const msPerHour = dayMs / 24
const refs: number[] = []
const pushTime = (v: unknown): void => {
  const t = Date.parse(String(v ?? ''))
  if (Number.isFinite(t)) refs.push(t)
}
pushTime(state.lastTick)
for (const t of state.tickTimes ?? []) pushTime(t)
for (const d of state.decisions ?? []) pushTime(d?.at)
for (const e of state.robotEvents ?? []) pushTime(e?.at)
for (const m of state.made ?? []) pushTime((m as { at?: string })?.at)
const refMs = refs.length ? Math.max(...refs) : Date.now()
const refHour = Number.isFinite(Number(state.hour)) ? Number(state.hour) : 0
const dayStart = refMs - refHour * msPerHour
const dayOf = (value: unknown): number | null => {
  const t = Date.parse(String(value ?? ''))
  if (!Number.isFinite(t)) return null
  return Number(state.day) + Math.floor((t - dayStart) / dayMs)
}
const storedDays = new Set<number>()
storedDays.add(Number(state.day))
for (const t of state.tickTimes ?? []) { const d = dayOf(t); if (d != null) storedDays.add(d) }
for (const d of state.decisions ?? []) { const x = dayOf(d?.at); if (x != null) storedDays.add(x) }
for (const e of state.robotEvents ?? []) { const x = dayOf(e?.at); if (x != null) storedDays.add(x) }
for (const row of state.dayUse ?? []) if (row && Number.isFinite(Number(row.day))) storedDays.add(Number(row.day))
for (const row of state.talkUse ?? []) if (row && Number.isFinite(Number(row.day))) storedDays.add(Number(row.day))
for (const idea of state.ideas ?? []) {
  for (const o of idea?.objections ?? []) {
    if (Number.isFinite(Number(o?.day))) storedDays.add(Number(o.day))
    if (Number.isFinite(Number(o?.answer?.day))) storedDays.add(Number(o.answer!.day))
  }
}
const days = [...storedDays].filter((d) => Number.isFinite(d)).sort((a, b) => a - b)

const pairKey = (a: string, b: string): string => [a, b].sort((x, y) => x.localeCompare(y)).join(' & ')
const byPair = new Map<number, Map<string, number>>()
const addPair = (day: number, a: string, b: string): void => {
  if (!byPair.has(day)) byPair.set(day, new Map())
  const m = byPair.get(day)!
  const key = pairKey(a, b)
  m.set(key, (m.get(key) ?? 0) + 1)
}
for (const e of state.robotEvents ?? []) {
  if (!e || e.kind !== 'meeting' || !Array.isArray(e.who) || e.who.length < 2) continue
  const day = Number.isFinite(Number(e.day)) ? Number(e.day) : dayOf(e.at)
  if (day != null) addPair(day, e.who[0], e.who[1])
}
for (const row of state.talkUse ?? []) {
  if (!row || !Number.isFinite(Number(row.day))) continue
  const m = byPair.get(Number(row.day)) ?? new Map<string, number>()
  // stored talk counters are authoritative once p91 has run
  m.set(row.pair, Number(row.talks) || 0)
  byPair.set(Number(row.day), m)
}

const lines: string[] = []
lines.push(`density report for ${path}`)
lines.push(`schema ${state.version ?? '?'}, build ${state.liveBuild ?? '?'}, day ${state.day}, hour ${state.hour}, day length ${dayHours} real h`)
lines.push(`window: tickTimes ${state.tickTimes?.length ?? 0}, decisions ${state.decisions?.length ?? 0} kept, robotEvents ${state.robotEvents?.length ?? 0} kept, dayUse ${state.dayUse?.length ?? 0} rows (counters start at p91)`)
lines.push(`stored last call: ${state.lastCall?.model ?? 'none'}, tokens ${state.lastCall?.tokens ?? 0}, request chars ${state.lastCall?.request?.length ?? 0}`)
const cadenceNow = tickCadence(dayHours, OBSERVED_LIVE_TICK_MS, ROBOT_COUNT)
lines.push(`cadence constant: ${cadenceNow.ticksPerDay} ticks/world day at ${cadenceNow.tickMinutes} min/tick (constant OBSERVED_LIVE_TICK_MS=${OBSERVED_LIVE_TICK_MS})`)
const tt = (state.tickTimes ?? []).map(Date.parse).filter(Number.isFinite).sort((a, b) => a - b)
if (tt.length >= 2) {
  const span = (tt[tt.length - 1] - tt[0]) / 3_600_000
  const avgMin = span > 0 ? (tt[tt.length - 1] - tt[0]) / 60_000 / (tt.length - 1) : 0
  lines.push(`measured tickTimes: ${tt.length} stamps over ${span.toFixed(2)} real h, avg gap ${avgMin.toFixed(2)} min => ${(dayHours * 60 / Math.max(0.01, avgMin)).toFixed(2)} ticks/world day (stored window only)`)
}
lines.push('')

for (const day of days) {
  const tickCount = (state.tickTimes ?? []).filter((t) => dayOf(t) === day).length
  const useRows = (state.dayUse ?? []).filter((r) => r && Number(r.day) === day)
  const robots = ['Rivet', 'Cog', 'Pip', 'Moss', 'Ruby']
  const turns: string[] = []
  for (const robot of robots) {
    const row = useRows.find((r) => r.robot === robot)
    if (row) turns.push(`${robot} ${row.turns}`)
    else if (robot === 'Rivet') {
      const n = (state.decisions ?? []).filter((d) => dayOf(d?.at) === day).length
      turns.push(`Rivet ${n} (stored decisions; counter starts p91)`)
    } else turns.push(`${robot} not stored (counter starts p91)`)
  }
  const pairs = [...(byPair.get(day) ?? new Map<string, number>()).entries()].map(([p, n]) => `${p} x${n}`)
  const objections: string[] = []
  const answers: string[] = []
  for (const idea of state.ideas ?? []) {
    for (const o of idea?.objections ?? []) {
      if (!o) continue
      const oday = Number.isFinite(Number(o.day)) ? Number(o.day) : dayOf(o.at)
      if (oday === day && o.why) objections.push(`${o.name} on "${idea.words}"`)
      const aday = o.answer ? (Number.isFinite(Number(o.answer.day)) ? Number(o.answer.day) : dayOf(o.answer.at)) : null
      if (o.answer && aday === day) answers.push(`${o.answer.name} ${o.answer.kind} to ${o.name} on "${idea.words}"`)
    }
  }
  const laborRows = useRows.map((r) => `${r.robot} ${r.labors}`).join(', ')
  const laborMade = (state.made ?? []).filter((m) => dayOf((m as { at?: string })?.at) === day).length
  const modelCalls = useRows.reduce((n, r) => n + (Number(r.modelCalls) || 0), 0)
  const promptBytes = useRows.reduce((n, r) => n + (Number(r.promptBytes) || 0), 0)
  const tokensIn = useRows.reduce((n, r) => n + (Number(r.tokensIn) || 0), 0)
  const tokensOut = useRows.reduce((n, r) => n + (Number(r.tokensOut) || 0), 0)
  const objCount = useRows.reduce((n, r) => n + (Number(r.objections) || 0), 0)
  const ansCount = useRows.reduce((n, r) => n + (Number(r.answers) || 0), 0)
  lines.push(`day ${day} (${dayHours} real h):`)
  lines.push(`  ticks: ${tickCount} (stored tickTimes; max kept 800, 48h cut)`)
  lines.push(`  turns: ${turns.join(', ')}`)
  lines.push(`  talks between pairs: ${pairs.length ? pairs.join(', ') : 'none stored in window'}`)
  lines.push(`  objections: ${useRows.length ? `${objCount} counter` : `${objections.length} stored reasoned`}${objections.length ? ` [${objections.join('; ')}]` : ''}`)
  lines.push(`  answers: ${useRows.length ? `${ansCount} counter` : `${answers.length} stored`}${answers.length ? ` [${answers.join('; ')}]` : ''}`)
  lines.push(`  labors: ${useRows.length ? laborRows || '0' : 'no counter before p91'}; made items today ${laborMade}`)
  if (useRows.length) lines.push(`  model: ${modelCalls} calls, ${promptBytes} prompt bytes, tokens in ${tokensIn} / out ${tokensOut}`)
  else lines.push('  model: not stored before p91 (counter starts on the first p91 tick); stored lastCall is the only per-call prompt bytes')
}
lines.push('')
lines.push('limits, plainly:')
lines.push('  per world day: one mind change per robot; one reasoned objection per robot; one answer per objection; one showing per robot; rites at their hours; cult gate on reasoned objections only')
lines.push('  per tick/block: one counted turn per robot per block (runBlock notes Rivet once, runYardRobotsBlock notes each neighbour once); at most one model decision call per block before the small local branch; small-act cooldowns and the 4 real minute meeting gap per robot pair; talks, tellings, questions and listening are NOT capped per day')
lines.push('  model calls: stored per robot per world day from the first p91 tick; no counter exists before p91, so older days show stored records only')
lines.push('')
lines.push('per real 24h (measured window only): multiply a world-day count by', String(24 / dayHours))
console.log(lines.join('\n'))

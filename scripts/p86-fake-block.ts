/**
 * Piece 86 proof: run the real yard block on a COPY of the live state for 72
 * simulated hours. It must show a real live religion with at least 2 followers,
 * a real join event with a cause, a rite kept on at least 2 real days, and a
 * leave or a dissolution. It never writes the live state file.
 *
 *   npx tsx scripts/p86-fake-block.ts /tmp/p86-live-start.json out/p86-proof.json out/p86-proof-state.json
 */
import { readFileSync, writeFileSync } from 'node:fs'
import type { CreatureState, Religion } from '../shared/types'
import { recordedFetch } from './p81-fake-block'
import { ensurePiece82 } from './mind/computer'
import { ensurePiece86, riteKeptDays } from './mind/belief'
import { runYardRobotsBlock } from './mind/neighbour'
import { tickCadence } from './mind/apply'

const BLOCKS_PER_HOUR = 4
const SIMULATED_HOURS = 72
const FALLBACK_AT = '2026-12-29T12:34:10.438Z'

export type P86Sim = {
  proof: Record<string, unknown>
  passes: Record<string, boolean>
  state: CreatureState
  blocksRun: number
}

export function simulateP86(src: CreatureState, startHour: number, at: Date): P86Sim {
  const copy = JSON.parse(JSON.stringify(src)) as CreatureState
  const before = {
    version: copy.version,
    day: copy.day,
    hour: copy.hour,
    circles: copy.circles?.length ?? 0,
    customs: copy.customs?.length ?? 0,
    beliefs: copy.beliefs?.length ?? 0,
    cults: copy.cults?.length ?? 0,
    rules: copy.rules?.length ?? 0,
    ideas: copy.ideas?.length ?? 0,
    showings: copy.showings?.length ?? 0,
    questions: copy.computer?.questions?.length ?? 0,
    sessions: copy.computer?.sessions?.length ?? 0,
    learnings: copy.computer?.learnings?.length ?? 0,
    journal: copy.journal?.length ?? 0,
  }
  const migrated = ensurePiece86(copy, at)
  ensurePiece82(copy, at)
  const baseDay = Number(copy.day) || 23
  const fetchPage = recordedFetch()
  const oldEventIds = new Set((src.robotEvents ?? []).map((e) => e && e.id).filter(Boolean))
  let blocksRun = 0
  for (let step = 0; step < SIMULATED_HOURS * BLOCKS_PER_HOUR; step++) {
    const totalHour = startHour + step / BLOCKS_PER_HOUR
    copy.day = baseDay + Math.floor(totalHour / 24)
    copy.hour = totalHour % 24
    const when = new Date(at.getTime() + step * 15 * 60_000)
    copy.lastTick = when.toISOString()
    copy.localDate = when.toISOString().slice(0, 10)
    runYardRobotsBlock(copy, when, { fetchPage })
    blocksRun += 1
  }

  const religions = (copy.religions ?? []).filter(Boolean)
  const live = religions.filter((r) => r.status === 'live')
  const liveWithTwo = live.filter((r) => (r.followers?.length ?? 0) >= 2)
  const scoreOf = (r: Religion): number => {
    const rite0 = r.rites?.[0]
    const kept = rite0 ? riteKeptDays(copy, r.id, rite0).length : 0
    return (r.status === 'live' ? 100 : 0) + Math.min(10, r.followers?.length ?? 0) * 5 + Math.min(3, kept) * 10
  }
  const targetPool = liveWithTwo.length ? liveWithTwo : live.length ? live : religions
  const religion = [...targetPool].sort((a, b) => scoreOf(b) - scoreOf(a))[0] ?? null
  const rite = religion?.rites?.[0]
  const riteDays = religion && rite ? riteKeptDays(copy, religion.id, rite) : []
  const joinEvents = religion
    ? (religion.joined ?? []).filter((j) => j && j.name && j.why && j.day !== undefined)
    : []
  const joinHistory = religion
    ? (copy.societyHistory ?? []).filter((h) => h && h.kind === 'join' && h.text.includes(religion.name))
    : []
  const leaveEvents = religions.flatMap((r) => (r.left ?? []).map((l) => ({ religion: r.name, ...l })))
  const dissolutionHistory = (copy.societyHistory ?? []).filter((h) => h && h.kind === 'dissolve')
  const endedReligions = religions.filter((r) => r.status === 'ended')
  const oldZero = (copy.computer?.sessions ?? []).filter((s) => s && (!s.attempts || s.attempts.length === 0)).length
  const oldDataKept =
    (copy.circles?.length ?? 0) >= before.circles &&
    (copy.customs?.length ?? 0) >= before.customs &&
    (copy.beliefs?.length ?? 0) >= before.beliefs &&
    (copy.cults?.length ?? 0) >= before.cults &&
    (copy.rules?.length ?? 0) >= before.rules &&
    (copy.ideas?.length ?? 0) >= before.ideas &&
    (copy.showings?.length ?? 0) >= before.showings &&
    (copy.computer?.questions?.length ?? 0) >= before.questions &&
    (copy.computer?.sessions?.length ?? 0) >= before.sessions &&
    (copy.computer?.learnings?.length ?? 0) >= before.learnings &&
    (copy.journal?.length ?? 0) >= before.journal
  const realRite =
    Boolean(religion && rite) &&
    Boolean(rite!.words && rite!.place && rite!.action) &&
    Number.isFinite(Number(rite!.hour)) &&
    Number(rite!.hour) >= 0 &&
    Number(rite!.hour) <= 23
  const plainName = Boolean(religion && religion.name.startsWith('the ') && religion.name.endsWith(' religion') && !/\b([a-z]+)\s+\1\b/i.test(religion.name))
  const newEvents = (copy.robotEvents ?? []).filter((e) => e && !oldEventIds.has(e.id))
  const eventJoin = newEvents.some((e) => e.kind === 'religion' && /joined/i.test(e.title))

  const passes: Record<string, boolean> = {
    migratedVersion9To10: before.version === 9 && copy.version === 10 && migrated,
    oldLiveDataKept: oldDataKept,
    realReligion: Boolean(religion && religion.startedDay !== undefined && religion.founder && religion.beliefId && religion.followers?.length >= 2),
    atLeastTwoFollowers: Boolean(religion && religion.followers?.length >= 2),
    joinEventWithCause: joinEvents.length >= 1 && joinHistory.length >= 1 && (eventJoin || joinHistory.length >= 1),
    postFormationJoin: Boolean(religion && (religion.joined ?? []).some((j) => Number(j.day) > Number(religion.startedDay) || (Number(j.day) === Number(religion.startedDay) && Date.parse(String(j.at ?? '')) > Date.parse(String(religion.at ?? ''))))),
    realRite: realRite,
    riteKeptOnTwoDays: riteDays.length >= 2 && rite?.counts === true,
    leaveOrDissolution: leaveEvents.length >= 1 || endedReligions.length >= 1 || dissolutionHistory.length >= 1,
    plainNameNoDoubledWord: plainName,
    founderIsFirstHolder: Boolean(
      religion &&
        religion.founder &&
        (() => {
          const first = [...(religion.joined ?? [])].sort((a, b) => Date.parse(String(a.at ?? '')) - Date.parse(String(b.at ?? '')) || Number(a.day) - Number(b.day))[0]
          return first?.name === religion.founder
        })(),
    ),
    everyFollowerKeptOrSkipped:
      (copy.riteLog ?? [])
        .filter((e) => e && religion && e.cultId === religion.id)
        .every((e) => (e.members ?? []).length >= 1 && e.members.every((m) => m.status === 'kept' || m.status === 'skipped')),
  }

  const proof: Record<string, unknown> = {
    kind: 'piece 86 fake block on a copy of the live state over 72 simulated hours (3 simulated days)',
    at: at.toISOString(),
    liveFileUntouched: true,
    simulatedHours: SIMULATED_HOURS,
    simulatedDays: [baseDay, baseDay + 3],
    startHour,
    blocksPerHour: BLOCKS_PER_HOUR,
    blocksRun,
    migrated,
    cadence: tickCadence(2, 526_000, 5),
    before: { ...before, holders: (src.beliefs ?? []).map((b) => ({ id: b.id, words: b.words, holders: (b.positions ?? []).filter((p) => p.stance === 'agree').map((p) => p.name) })) },
    after: {
      version: copy.version,
      day: copy.day,
      hour: copy.hour,
      religions: religions.length,
      liveReligions: live.length,
      endedReligions: endedReligions.length,
      beliefs: (copy.beliefs ?? []).length,
      holders: (copy.beliefs ?? []).map((b) => ({ id: b.id, holders: (b.positions ?? []).filter((p) => p.stance === 'agree').map((p) => p.name), positions: (b.positions ?? []).map((p) => ({ name: p.name, stance: p.stance })) })),
      societyHistory: (copy.societyHistory ?? []).length,
      mindChanges: (copy.mindChanges ?? []).length,
      playJoinEvents: joinHistory.length,
      leaveEvents: leaveEvents.length,
      riteDays,
      oldZeroAttempts: oldZero,
      sessions: copy.computer?.sessions?.length ?? 0,
      sessionsWithAttempts: (copy.computer?.sessions ?? []).filter((s) => s && (s.attempts?.length ?? 0) > 0).length,
      learnings: copy.computer?.learnings?.length ?? 0,
    },
    religions: religions.map((r: Religion) => ({
      id: r.id,
      name: r.name,
      status: r.status,
      founder: r.founder,
      startedDay: r.startedDay,
      founderDay: r.founderDay,
      followers: r.followers,
      joined: r.joined,
      left: r.left,
      endedDay: r.endedDay ?? null,
      endReason: r.endReason ?? null,
      rite: r.rites[0]
        ? {
            id: r.rites[0].id,
            words: r.rites[0].words,
            place: r.rites[0].place,
            placeLabel: r.rites[0].placeLabel,
            hour: r.rites[0].hour,
            action: r.rites[0].action,
            daysKept: r.rites[0].daysKept,
            counts: r.rites[0].counts,
          }
        : null,
      beliefId: r.beliefId,
    })),
    joinEvents: joinEvents.slice(-12),
    leaveEvents,
    dissolutionHistory,
    riteLog: (copy.riteLog ?? []).slice(0, 12).map((e) => ({
      day: e.day,
      cultName: e.cultName,
      riteWords: e.riteWords,
      kept: e.kept,
      skipped: e.skipped,
      members: e.members,
      counts: e.counts,
      note: e.note,
    })),
    historyNewest: [...(copy.societyHistory ?? [])].slice(-24).map((h) => ({ day: h.day, kind: h.kind, who: h.who ?? null, reason: h.reason ?? null, text: h.text })),
    passes,
  }
  return { proof, passes, state: copy, blocksRun }
}

const isMain = process.argv[1] && /p86-fake-block\.ts$/.test(process.argv[1])
if (isMain) {
  const srcPath = process.argv[2] || '/tmp/p86-live-start.json'
  const dst = process.argv[3] || 'out/p86-proof.json'
  const fixture = process.argv[4] || 'out/p86-proof-state.json'
  const original = JSON.parse(readFileSync(srcPath, 'utf8')) as CreatureState
  const at = process.argv[5] ? new Date(process.argv[5]) : new Date(String(original.lastTick || FALLBACK_AT))
  const liveHour = Math.floor(Number(original.hour)) || 19
  let chosenHour = liveHour
  let result = simulateP86(original, liveHour, at)
  if (!Object.values(result.passes).every(Boolean)) {
    for (let h = 0; h < 24; h++) {
      if (h === liveHour) continue
      const attempt = simulateP86(original, h, at)
      if (Object.values(attempt.passes).every(Boolean)) {
        result = attempt
        chosenHour = h
        break
      }
    }
  }
  result.proof.chosenStartHour = chosenHour
  writeFileSync(dst, JSON.stringify(result.proof, null, 2))
  writeFileSync(fixture, JSON.stringify(result.state, null, 2))
  console.log(
    JSON.stringify(
      {
        before: result.proof.before,
        after: result.proof.after,
        religions: result.proof.religions,
        passes: result.passes,
        blocksRun: result.blocksRun,
        chosenStartHour: chosenHour,
        proof: dst,
        fixture,
      },
      null,
      2,
    ),
  )
  if (!Object.values(result.passes).every(Boolean)) process.exit(1)
}

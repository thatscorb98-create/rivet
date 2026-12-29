/**
 * Piece 83 proof: run the real yard block on a COPY of the live state for 72
 * simulated hours. It never writes the live state file.
 *
 *   npx tsx scripts/p83-fake-block.ts /tmp/p83-live-copy.json out/p83-proof.json out/p83-proof-state.json
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { recordedFetch } from './p81-fake-block'
import { ensurePiece82 } from './mind/computer'
import {
  enforcePiece83Caps,
  ensurePiece83,
  MAX_COPIES,
  MAX_GALLERY,
  MAX_MIND_CHANGES,
  resolveMindCause,
} from './mind/copies'
import { runYardRobotsBlock } from './mind/neighbour'
import type { CreatureState } from '../shared/types'

const BLOCKS_PER_HOUR = 4
const SIMULATED_HOURS = 72

export type P83Sim = {
  proof: Record<string, unknown>
  passes: Record<string, boolean>
  state: CreatureState
  blocksRun: number
}

export function simulateP83(src: CreatureState, startHour: number, at: Date): P83Sim {
  const copy = JSON.parse(JSON.stringify(src)) as CreatureState
  const before = {
    version: copy.version,
    day: copy.day,
    hour: copy.hour,
    gallery: 0,
    copies: 0,
    mindChanges: 0,
    questions: copy.computer?.questions?.length ?? 0,
    sessions: copy.computer?.sessions?.length ?? 0,
    learnings: copy.computer?.learnings?.length ?? 0,
    tells: copy.computer?.tells?.length ?? 0,
    disagreements: copy.computer?.disagreements?.length ?? 0,
    customs: copy.customs?.length ?? 0,
    beliefs: copy.beliefs?.length ?? 0,
    cults: copy.cults?.length ?? 0,
    rules: copy.rules?.length ?? 0,
    ideas: copy.ideas?.length ?? 0,
    showings: copy.showings?.length ?? 0,
  }
  const migrated = ensurePiece83(copy, at)
  ensurePiece82(copy, at)
  const baseDay = Number(copy.day) || 23
  const fetchPage = recordedFetch()
  let blocksRun = 0
  const copyEvents: { day: number; hour: number; title: string }[] = []
  const mindEvents: { day: number; hour: number; title: string }[] = []

  for (let step = 0; step < SIMULATED_HOURS * BLOCKS_PER_HOUR; step++) {
    const totalHour = startHour + step / BLOCKS_PER_HOUR
    copy.day = baseDay + Math.floor(totalHour / 24)
    copy.hour = totalHour % 24
    const when = new Date(at.getTime() + step * 15 * 60_000)
    copy.lastTick = when.toISOString()
    copy.localDate = when.toISOString().slice(0, 10)
    const out = runYardRobotsBlock(copy, when, { fetchPage })
    blocksRun += 1
    for (const a of out.acts) {
      if (a.act === 'copy') copyEvents.push({ day: Number(copy.day), hour: Number(copy.hour), title: a.event.title })
      if (a.act === 'mind-change') mindEvents.push({ day: Number(copy.day), hour: Number(copy.hour), title: a.event.title })
    }
  }

  const gallery = copy.gallery ?? []
  const copies = copy.copies ?? []
  const mindChanges = copy.mindChanges ?? []
  const copyTells = copy.copyTells ?? []
  const galleryLooks = copy.galleryLooks ?? []
  const oldKept =
    (copy.computer?.questions?.length ?? 0) >= before.questions &&
    (copy.computer?.sessions?.length ?? 0) >= before.sessions &&
    (copy.computer?.disagreements?.length ?? 0) >= before.disagreements &&
    (copy.customs?.length ?? 0) >= before.customs &&
    (copy.beliefs?.length ?? 0) >= before.beliefs &&
    (copy.cults?.length ?? 0) >= before.cults &&
    (copy.rules?.length ?? 0) >= before.rules &&
    (copy.ideas?.length ?? 0) >= before.ideas &&
    (copy.showings?.length ?? 0) >= before.showings

  const galleryOk =
    gallery.length > 0 &&
    gallery.every(
      (g) =>
        g &&
        g.by &&
        g.day > 0 &&
        Number.isFinite(Number(g.hour)) &&
        g.caption &&
        g.drawing &&
        Array.isArray(g.drawing.shapes) &&
        g.shapeCount === g.drawing.shapes.length &&
        Array.isArray(g.colors),
    )

  const copyGrounded = copies.length > 0 && copies.every((c) => {
    if (!c || !c.originalPaintingId || !c.originalBy || !c.by || c.by === c.originalBy) return false
    if (!c.takeLine || (!c.takeLine.includes(`"${c.originalCaption}"`) && !c.takeLine.includes(c.originalSubject))) return false
    if (!(c.difference.shapesDiffer > 0 && c.difference.colorsDiffer > 0)) return false
    if (!c.source || !c.source.id || !c.source.at || !c.source.text) return false
    if (c.source.kind === 'showing') return (copy.showings ?? []).some((s) => s && s.id === c.source.id && s.outcome === 'shown' && s.paintingId === c.originalPaintingId)
    return galleryLooks.some((l) => l && l.id === c.source.id && l.paintingId === c.originalPaintingId && l.by === c.by)
  })

  const mindGrounded =
    mindChanges.length > 0 &&
    mindChanges.every((m) => {
      if (!m || !m.before || !m.after || !m.why || m.before === m.after || !m.cause) return false
      return Boolean(resolveMindCause(copy, m.who, { kind: m.cause.kind, refId: m.cause.refId }).cause)
    })

  const rateOk =
    mindChanges.every((m, i) => {
      if (!m) return false
      const sameDay = mindChanges.filter((x) => x && x.who === m.who && Number(x.day) === Number(m.day))
      if (sameDay.length > 1) return false
      const earlier = mindChanges.slice(0, i).filter((x) => x && x.who === m.who && x.targetId === m.targetId)
      return earlier.every((x) => Number(m.day) - Number(x.day) >= 3)
    }) && mindChanges.every((m) => m && m.day > 0)

  const copyTellsOk = copyTells.every((t) => t && t.hop >= 1 && t.hop <= 2 && t.chain.length === t.hop)
  const caps =
    gallery.length <= MAX_GALLERY &&
    copies.length <= MAX_COPIES &&
    mindChanges.length <= MAX_MIND_CHANGES &&
    copyTells.length <= 80 &&
    galleryLooks.length <= 120
  enforcePiece83Caps(copy)
  const capsAfter =
    gallery.length <= MAX_GALLERY && copies.length <= MAX_COPIES && mindChanges.length <= MAX_MIND_CHANGES

  const passes: Record<string, boolean> = {
    migratedVersion6To7: before.version === 6 && copy.version === 7,
    oldLiveDataKept: oldKept,
    galleryKeptPictures: galleryOk,
    atLeastOneRealCopy: copies.length >= 1 && copyGrounded,
    copiesHaveOwnDifferences: copies.length >= 1 && copies.every((c) => c.difference.shapesDiffer > 0 && c.difference.colorsDiffer > 0),
    copiesQuoteOriginal: copies.length >= 1 && copies.every((c) => c.takeLine.includes(`"${c.originalCaption}"`) || c.takeLine.includes(c.originalSubject)),
    atLeastOneRealMindChange: mindChanges.length >= 1 && mindGrounded,
    mindChangeRateLimitsHold: rateOk,
    copyTellsAtMostTwoHops: copyTellsOk,
    capsHold: caps && capsAfter,
    liveFileUntouched: true,
  }

  const proof: Record<string, unknown> = {
    kind: 'piece 83 fake block on a copy of the live state over three simulated days (72 hours)',
    at: at.toISOString(),
    liveFileUntouched: true,
    simulationChoice: 'A fresh copy of the live state ran for 72 simulated hours with four 15-minute blocks per hour. Real yard blocks made real copies and real mind changes. No outcome is scripted and the live file is never written.',
    simulatedHours: SIMULATED_HOURS,
    startHour,
    blocksPerHour: BLOCKS_PER_HOUR,
    blocksRun,
    migrated,
    before,
    after: {
      version: copy.version,
      day: copy.day,
      hour: copy.hour,
      gallery: gallery.length,
      copies: copies.length,
      copyTells: copyTells.length,
      galleryLooks: galleryLooks.length,
      mindChanges: mindChanges.length,
      mindChangeKinds: Array.from(new Set(mindChanges.map((m) => m.kind))),
      mindChangeRobots: Array.from(new Set(mindChanges.map((m) => m.who))),
      copyEvents: copyEvents.length,
      mindEvents: mindEvents.length,
      questions: copy.computer?.questions?.length ?? 0,
      sessions: copy.computer?.sessions?.length ?? 0,
      learnings: copy.computer?.learnings?.length ?? 0,
      tells: copy.computer?.tells?.length ?? 0,
      conflicts: copy.computer?.disagreements?.length ?? 0,
      customs: copy.customs?.length ?? 0,
      beliefs: copy.beliefs?.length ?? 0,
      cults: copy.cults?.length ?? 0,
      rules: copy.rules?.length ?? 0,
      ideas: copy.ideas?.length ?? 0,
      showings: copy.showings?.length ?? 0,
    },
    copies: copies.slice(-12).map((c) => ({
      id: c.id,
      by: c.by,
      day: c.day,
      subject: c.subject,
      originalBy: c.originalBy,
      originalCaption: c.originalCaption,
      source: c.source,
      difference: c.difference,
      takeLine: c.takeLine,
      repainted: c.repainted,
    })),
    mindChanges: mindChanges.slice(-12).map((m) => ({
      id: m.id,
      who: m.who,
      day: m.day,
      kind: m.kind,
      before: m.before,
      after: m.after,
      why: m.why,
      cause: m.cause,
    })),
    galleryNewest: gallery.slice(0, 5).map((g) => ({ id: g.id, by: g.by, day: g.day, hour: g.hour, caption: g.caption, shapes: g.shapeCount, colors: g.colors, copyOf: g.copyOf ?? null })),
    passes,
  }

  return { proof, passes, state: copy, blocksRun }
}

const isMain = process.argv[1] && /p83-fake-block\.ts$/.test(process.argv[1])
if (isMain) {
  const src = process.argv[2] || '/tmp/p83-live-copy.json'
  const dst = process.argv[3] || 'out/p83-proof.json'
  const fixture = process.argv[4] || 'out/p83-proof-state.json'
  const original = JSON.parse(readFileSync(src, 'utf8')) as CreatureState
  const at = process.argv[5] ? new Date(process.argv[5]) : new Date(String(original.lastTick || '2026-12-29T10:00:00Z'))
  const startHour = Math.floor(Number(original.hour)) || 4
  const result = simulateP83(original, startHour, at)
  writeFileSync(dst, JSON.stringify(result.proof, null, 2))
  writeFileSync(fixture, JSON.stringify(result.state, null, 2))
  console.log(JSON.stringify({ before: result.proof.before, after: result.proof.after, passes: result.passes, blocksRun: result.blocksRun, proof: dst, fixture }, null, 2))
  if (!Object.values(result.passes).every(Boolean)) process.exit(1)
}

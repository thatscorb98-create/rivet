/**
 * Piece 78 proof: run the real yard block (no model call) on a COPY of the
 * live state. It never writes the live file.
 *
 *   npx tsx scripts/p78-fake-block.ts /tmp/live-copy.json out/p78-proof.json
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { ensurePiece78 } from './mind/ideas'
import { runYardRobotsBlock } from './mind/neighbour'
import type { CreatureState } from '../shared/types'

export function fakeBlock(copy: CreatureState, at: Date = new Date()): Record<string, unknown> {
  const before = {
    version: copy.version,
    day: copy.day,
    hour: copy.hour,
    showings: (copy.showings ?? []).length,
    ideas: (copy.ideas ?? []).length,
    circles: (copy.circles ?? []).length,
    robotEvents: (copy.robotEvents ?? []).length,
  }
  const migrated = ensurePiece78(copy)
  const blocks: { at: string; day: number; acts: { act: string; who: string[]; title: string }[] }[] = []
  const passes = (): boolean => {
    const live = (copy.ideas ?? []).filter((i) => i.active)
    return (
      (copy.showings ?? []).some((x) => x.outcome === 'shown') &&
      live.some((i) => i.holders.length >= 2) &&
      (copy.ideas ?? []).some((i) => i.objections.length > 0) &&
      (copy.circles ?? []).length >= 1
    )
  }
  // Run real yard blocks on the copy across a few simulated days, at most
  // 3 blocks a day until a showing, an adopted idea, an argued idea and a
  // circle all really happened. No model call and no scripted result.
  let blocksRun = 0
  outer: for (let d = 0; d < 8; d++) {
    if (d > 0) copy.day = (Number(copy.day) || 0) + 1
    for (let b = 0; b < 3; b++) {
      const when = new Date(at.getTime() + d * 86_400_000 + b * 5 * 60_000)
      const out = runYardRobotsBlock(copy, when)
      blocksRun += 1
      blocks.push({
        at: when.toISOString(),
        day: Number(copy.day) || 0,
        acts: out.acts.map((a) => ({ act: a.act, who: a.event.who, title: a.event.title })),
      })
      if (passes()) break outer
    }
  }
  const showings = copy.showings ?? []
  const liveIdeas = (copy.ideas ?? []).filter((i) => i.active)
  const adopted = liveIdeas.filter((i) => i.holders.length >= 2)
  const argued = (copy.ideas ?? []).filter((i) => i.objections.length > 0)
  const circles = copy.circles ?? []
  const shown = showings.filter((s) => s.outcome === 'shown')
  return {
    kind: 'piece 78 fake block on a copy of the live state',
    at: at.toISOString(),
    liveFileUntouched: true,
    migrated,
    blocksRun,
    before,
    after: {
      version: copy.version,
      day: copy.day,
      showings: showings.length,
      shown: shown.length,
      ideas: (copy.ideas ?? []).length,
      liveIdeas: liveIdeas.length,
      adoptedIdeas: adopted.length,
      arguedIdeas: argued.length,
      circles: circles.length,
      liveCircles: circles.filter((c) => c.status === 'live').length,
      robotEvents: (copy.robotEvents ?? []).length,
    },
    blocks,
    showingExamples: shown.slice(0, 3).map((s) => ({
      from: s.from,
      to: s.to,
      title: s.title,
      saw: s.saw,
      likes: s.likes,
      change: s.change,
      reaction: s.reaction,
      objection: s.objection,
    })),
    adoptedExamples: adopted.slice(0, 3).map((i) => ({
      by: i.by,
      words: i.words,
      holders: i.holders.map((h) => ({ name: h.name, words: h.words, creditedTo: h.creditedTo })),
      circleId: i.circleId,
    })),
    arguedExamples: argued.slice(0, 3).map((i) => ({
      by: i.by,
      words: i.words,
      objections: i.objections.map((o) => ({ name: o.name, words: o.words })),
    })),
    circleExamples: circles.slice(0, 3).map((c) => ({
      name: c.name,
      ideaWords: c.ideaWords,
      members: c.members,
      custom: c.custom,
      status: c.status,
      customs: c.customs.map((x) => x.text),
    })),
    feedExamples: (copy.robotEvents ?? [])
      .filter((e) => e.kind === 'showing' || e.kind === 'idea' || e.kind === 'circle')
      .slice(-10)
      .map((e) => ({ kind: e.kind, at: e.at, title: e.title })),
    passes: {
      atLeastOneShowing: shown.length >= 1,
      atLeastOneAdoptedIdea: adopted.length >= 1,
      atLeastOneArguedIdea: argued.length >= 1,
      atLeastOneCircle: circles.length >= 1,
    },
  }
}

const isMain = process.argv[1] && /p78-fake-block\.ts$/.test(process.argv[1])
if (isMain) {
  const src = process.argv[2] || '/tmp/p78-live-copy.json'
  const dst = process.argv[3] || 'out/p78-proof.json'
  const copy = JSON.parse(readFileSync(src, 'utf8')) as CreatureState
  const proof = fakeBlock(copy, new Date())
  writeFileSync(dst, JSON.stringify(proof, null, 2))
  const p = proof.passes as Record<string, boolean>
  console.log(JSON.stringify({ before: proof.before, after: proof.after, passes: p }, null, 2))
  if (!Object.values(p).every(Boolean)) process.exit(1)
}

/**
 * Piece 82 live-network proof: two real end-to-end turns through the real
 * shared computer fetch path (no mock fetch, no invented text).
 *
 *   npx tsx scripts/p82-real-fetch.ts
 *
 * 1. An encyclopedic phrase: "beekeeping".
 * 2. The short phrase built from the exact live journal string that failed.
 */
import { writeFileSync } from 'node:fs'
import type { CreatureState } from '../shared/types'
import { takeComputerTurn } from './mind/computer'

const FAILED_LIVE =
  'I am Rivet, a small robot in my little world, and at 00:30 on day 23 I am looking at my own day. Today I pressed a row o'

const makeState = (words: string): CreatureState =>
  ({
    version: 5,
    name: 'Rivet',
    day: 23,
    hour: 3.35,
    localDate: '2026-12-29',
    lastTick: '2026-12-29T08:20:00.000Z',
    place: 'netcafe',
    neighbours: [{ id: 'moss', name: 'Moss', place: 'netcafe', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } }],
    robotEvents: [],
    circles: [
      {
        id: 'circle-proof',
        at: '2026-12-29T06:00:00.000Z',
        day: 23,
        name: 'The Proof Circle',
        ideaId: 'idea-proof',
        ideaWords: 'we look things up',
        members: ['Moss', 'Rivet'],
        custom: words,
        category: 'netcafe',
        subject: 'the proof',
        status: 'live',
        left: [],
        customs: [],
      },
    ],
    customs: [
      {
        id: 'custom-proof',
        circleId: 'circle-proof',
        circleName: 'The Proof Circle',
        words,
        place: 'netcafe',
        placeLabel: 'internet cafe',
        category: 'netcafe',
        kindKey: 'proof',
        members: ['Moss', 'Rivet'],
        memberCount: 2,
        firstDay: 22,
        lastDay: 23,
        count: 2,
        days: [22, 23],
        status: 'live',
        createdDay: 22,
        occurrences: [
          { at: '2026-12-29T06:00:00.000Z', day: 23, names: ['Moss', 'Rivet'], source: 'sharedJob', sourceId: 'proof-1', text: words },
        ],
        refs: [{ source: 'sharedJob', id: 'proof-1', at: '2026-12-29T06:00:00.000Z', day: 23, text: words, names: ['Moss', 'Rivet'] }],
      },
    ],
    beliefs: [],
    cults: [],
    rules: [],
    ideas: [],
    showings: [],
    sharedJobs: [],
    societyHistory: [],
  }) as unknown as CreatureState

const runCase = (label: string, words: string) => {
  const state = makeState(words)
  const at = new Date('2026-12-29T08:30:00.000Z')
  const turn = takeComputerTurn(state, 'Moss', at, { place: 'netcafe' })
  const session = state.computer?.sessions[0] ?? null
  const learning = state.computer?.learnings[0] ?? null
  return {
    label,
    inputCause: words,
    asked: turn.question?.asked ?? null,
    questionWords: turn.question?.words ?? null,
    status: turn.status,
    session: session
      ? {
          id: session.id,
          robot: session.robot,
          status: session.status,
          outcome: session.outcome ?? null,
          attempts: (session.attempts ?? []).map((a) => ({
            source: a.source,
            url: a.url,
            status: a.status,
            bytes: a.bytes,
            ok: a.ok,
            ...(a.reason ? { reason: a.reason } : {}),
          })),
          page: session.page
            ? {
                url: session.page.url,
                title: session.page.title,
                source: session.page.source ?? null,
                httpStatus: session.page.httpStatus ?? null,
                bytes: session.page.bytes ?? 0,
                missReason: session.page.missReason ?? null,
              }
            : null,
        }
      : null,
    learning: learning
      ? {
          outcome: learning.outcome,
          title: learning.title,
          url: learning.url,
          source: learning.source ?? null,
          excerpt: learning.excerpt,
          words: learning.words,
        }
      : null,
  }
}

const beekeeping = runCase('encyclopedic phrase', 'beekeeping')
const failedLive = runCase('short phrase from the exact failing live string', FAILED_LIVE)

const valid = (r: ReturnType<typeof runCase>): boolean =>
  r.status === 'done' &&
  Boolean(r.learning) &&
  (r.learning!.outcome === 'answered' || r.learning!.outcome === 'partly') &&
  Boolean(r.learning!.excerpt) &&
  Boolean(r.learning!.words.includes(`"${r.learning!.excerpt}"`)) &&
  Boolean(r.session?.attempts?.some((a) => a.status === 200))

const out = {
  ok: valid(beekeeping) && valid(failedLive),
  fetchedAt: new Date().toISOString(),
  note: 'two real end-to-end turns through takeComputerTurn -> lookupFetchPage -> Wikipedia REST summary / search API, same 6s timeout, byte cap and allowlist as piece 81; no mock fetch',
  cases: { beekeeping, failedLive },
}
writeFileSync('out/p82-real-fetch.json', JSON.stringify(out, null, 2))
console.log(JSON.stringify(out, null, 2))
if (!out.ok) process.exit(1)

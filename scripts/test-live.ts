/**
 * Piece 85 focused checks: the live health row, retrying a legacy zero-attempt
 * session, a real want driving a day-turn lookup, fragments asking nothing,
 * the cult name never doubling an article, and old stored cult names staying
 * unchanged. No network or model call is made.
 */
import { strict as assert } from 'node:assert'
import type { CreatureState, Cult } from '../shared/types'
import { healthLine } from '../shared/health'
import { ensurePiece82, questionForRobot, runComputerBlock, askableSearchPhrase } from './mind/computer'
import { ensurePiece80, ensurePiece84, generateCultName } from './mind/belief'
import { ensurePiece78 } from './mind/ideas'
import { ensurePiece79 } from './mind/politics'
import { ensurePiece85, localHour, recordTickTime } from './mind/apply'

const DAY = 23
const T0 = new Date('2026-12-29T06:30:00.000Z')

const fresh = (over: Partial<CreatureState> = {}): CreatureState =>
  ({
    version: 8,
    name: 'Rivet',
    day: DAY,
    hour: 6,
    localDate: '2026-12-29',
    lastTick: T0.toISOString(),
    ticks: 0,
    place: 'pond',
    sleeping: false,
    thought: '',
    activity: 'standing at the pond',
    memory: [],
    neighbours: [
      { id: 'cog', name: 'Cog', place: 'house', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'pip', name: 'Pip', place: 'artstudio', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'moss', name: 'Moss', place: 'artstudio', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'ruby', name: 'Ruby', place: 'pond', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
    ],
    robotEvents: [],
    showings: [],
    ideas: [],
    circles: [],
    rules: [],
    sharedJobs: [],
    customs: [],
    beliefs: [],
    cults: [],
    societyHistory: [],
    riteLog: [],
    riteEvents: [],
    lookups: [],
    ...over,
  }) as unknown as CreatureState

const beanSummary = JSON.stringify({
  title: 'Bean row',
  extract: 'A bean row is a garden row where bean seeds grow in warm soil.',
  content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Bean_row' } },
})
const fetchBean = () => ({ text: beanSummary, status: 200, bytes: Buffer.byteLength(beanSummary, 'utf8') })

export function run(): void {
  // 1. The health row reads real values, and says unknown when a value is missing.
  {
    const now = new Date('2026-12-29T12:30:00.000Z')
    const s = fresh({
      day: 24,
      hour: 12.5,
      dayHours: 2,
      lastTick: new Date(now.getTime() - 5 * 60_000).toISOString(),
      lastDeployAt: new Date(now.getTime() - 3 * 3_600_000).toISOString(),
      tickTimes: [
        new Date(now.getTime() - 3_600_000).toISOString(),
        new Date(now.getTime() - 2 * 3_600_000).toISOString(),
        new Date(now.getTime() - 25 * 3_600_000).toISOString(),
      ],
      computer: {
        sessions: [
          {
            attempts: [{ at: new Date(now.getTime() - 30 * 60_000).toISOString() }],
          },
        ],
        learnings: [],
      } as never,
    })
    const line = healthLine(s, now.getTime())
    assert.match(line, /last tick: 2026-12-29 12:25 UTC \(5 min ago\)/, 'last tick time and age are real')
    assert.match(line, /ticks in last 24h: 2/, 'only the ticks inside 24 hours are counted')
    assert.match(line, /day: 24, hour: 12\.5/, 'day and hour are read from state')
    assert.match(line, /lookup since last deploy: yes/, 'a real attempt since deploy is yes')
    assert.match(line, /day length: 2 real hours per day \(12 days per 24 real hours\)/, 'day length is real')

    const noLookup = fresh({
      lastDeployAt: new Date(now.getTime() - 3_600_000).toISOString(),
      computer: { sessions: [], learnings: [] } as never,
    })
    assert.match(healthLine(noLookup, now.getTime()), /lookup since last deploy: no/, 'a known empty window says no')

    const missing = fresh({
      lastTick: undefined as never,
      day: undefined as never,
      hour: undefined as never,
      dayHours: undefined,
      lastDeployAt: undefined,
      tickTimes: undefined,
      computer: undefined as never,
      lookups: undefined,
    })
    const unknown = healthLine(missing, now.getTime())
    for (const label of ['last tick: unknown', 'ticks in last 24h: unknown', 'day: unknown', 'hour: unknown', 'lookup since last deploy: unknown', 'day length: unknown'])
      assert.ok(unknown.includes(label), `missing value says unknown: ${label}`)
    assert.ok(!/ticks in last 24h: 0/.test(unknown), 'missing tick history is not shown as a fake zero')
  }

  // 2. A legacy zero-attempt session is retried through the new path, with attempts stored.
  {
    const s = fresh({ place: 'pond', circles: [], customs: [], beliefs: [], cults: [] })
    ensurePiece82(s, T0)
    const c = s.computer!
    const cause = { kind: 'journal' as const, ref: 'journal:old', at: T0.toISOString(), day: DAY, text: 'bean row' }
    c.questions.push({
      id: 'q-old-ruby',
      who: 'Ruby',
      at: T0.toISOString(),
      day: DAY,
      words: 'What is the bean row?',
      asked: 'bean row',
      query: 'bean row',
      cause,
      refs: [],
    })
    c.sessions.push({
      id: 'legacy-ruby',
      robot: 'Ruby',
      startedAt: T0.toISOString(),
      day: DAY,
      status: 'miss',
      questionId: 'q-old-ruby',
      question: 'What is the bean row?',
      asked: 'bean row',
      attempts: [],
      cause,
      refs: [],
    })
    c.lastQuestionDay = { Ruby: DAY }
    const res = runComputerBlock(s, T0, { fetchPage: fetchBean })
    const stored = s.computer!.sessions.filter((x) => x.robot === 'Ruby' && Number(x.day) === DAY && (x.attempts?.length ?? 0) > 0)
    assert.equal(stored.length, 1, 'Ruby retried the legacy zero-attempt session and stored attempts')
    assert.ok(stored[0]!.attempts!.length >= 1, 'the retry keeps real attempts')
    assert.equal(stored[0]!.attempts![0]!.source, 'wikipedia-summary', 'the retry uses the new fetch path')
    assert.ok(res.sessions.length >= 1, 'the block reports the real session')
    assert.ok(s.computer!.learnings.length >= 1, 'a real learning is stored')
  }

  // 3. A day turn with a real want produces a lookup through the new path.
  {
    const s = fresh({ place: 'pond', circles: [], customs: [], beliefs: [], cults: [] })
    const ruby = s.neighbours!.find((n) => n.name === 'Ruby')!
    ruby.shelves.WANT = [{ at: T0.toISOString(), text: 'to look at the bean row next', thing: 'the bean row', done: false }]
    const res = runComputerBlock(s, T0, { fetchPage: fetchBean })
    const q = s.computer!.questions.find((x) => x.who === 'Ruby' && Number(x.day) === DAY)
    assert.ok(q, 'Ruby made a real question from the want')
    assert.equal(q!.cause.kind, 'want', 'the question records the real want cause')
    assert.ok(askableSearchPhrase(q!.asked), 'the want makes an askable phrase')
    const session = res.sessions.find((x) => x.robot === 'Ruby')
    assert.ok(session, 'Ruby took a day turn at the computer')
    assert.ok(session!.attempts!.length >= 1, 'the day turn stored real fetch attempts')
    assert.equal(session!.attempts![0]!.source, 'wikipedia-summary', 'the day turn used the new path')
  }

  // 4. A fragment still asks nothing rather than a wrong thing.
  {
    const s = fresh({
      circles: [],
      customs: [],
      beliefs: [],
      cults: [],
      wants: [{ id: 'w-frag', at: T0.toISOString(), day: DAY, text: 'I want', why: '', done: false }],
      journal: [{ at: T0.toISOString(), day: DAY, block: 'test', text: 'row o', source: 'own' }],
    })
    assert.equal(questionForRobot(s, 'Rivet', T0), null, 'a fragment want and journal asks nothing')
    assert.equal(askableSearchPhrase('row'), false, 'one word is not an askable phrase')
    assert.equal(questionForRobot(fresh({ circles: [], customs: [], beliefs: [], cults: [], journal: [{ at: T0.toISOString(), day: DAY, block: 'test', text: 'the end of', source: 'own' }] }), 'Rivet', T0), null, 'a dangling fragment asks nothing')
  }

  // 5. The cult name never doubles an article, and old stored names stay unchanged.
  {
    const circle = { subject: 'the pond' } as never
    const custom = [{ place: 'the pond' }] as never
    const name = generateCultName(circle, custom)
    assert.ok(!/^The the\b/i.test(name), `the name does not double the article: ${name}`)
    assert.equal(name, 'The pond Circle', 'the fallback subject loses its leading article')

    const old = fresh({
      circles: [],
      customs: [],
      beliefs: [],
      cults: [
        {
          id: 'cult-old',
          circleId: 'circle-old',
          beliefId: 'belief-old',
          name: 'The the pond Circle',
          at: T0.toISOString(),
          day: DAY,
          formedDay: DAY,
          status: 'live',
          members: ['Rivet', 'Moss'],
          left: [],
          rites: [],
          refs: [],
        } as unknown as Cult,
      ],
    })
    ensurePiece84(old, T0)
    ensurePiece85(old, T0)
    assert.equal(old.cults![0].name, 'The the pond Circle', 'an old stored cult name is not rewritten')
  }

  // 6. The schema migration adds the health fields, records ticks and runs the 2h live clock.
  {
    const s = fresh({ version: 8 as never })
    assert.equal(ensurePiece85(s, T0), true, 'v8 migrates to the piece 85 fields')
    assert.equal(s.version, 9, 'schema version becomes 9')
    assert.equal(s.dayHours, 24, 'with no live env the day length falls back to 24 hours')
    assert.equal(s.liveBuild, 'p85', 'the build marker is stored')
    assert.equal(s.lastDeployAt, T0.toISOString(), 'the first tick after deploy is stored')
    recordTickTime(s, new Date(T0.getTime() + 60_000))
    assert.equal(s.tickTimes?.length, 1, 'a real tick timestamp is stored')
    assert.equal(ensurePiece85(s, T0), false, 'a second pass leaves the migrated state alone')
    ensurePiece78(s, T0)
    ensurePiece79(s, T0)
    ensurePiece80(s, T0)
    assert.equal(s.version, 9, 'older migrators never downgrade schema version 9')

    const oldHours = process.env.RIVET_DAY_HOURS
    const oldAnchor = process.env.RIVET_CLOCK_ANCHOR
    try {
      process.env.RIVET_DAY_HOURS = '2'
      process.env.RIVET_CLOCK_ANCHOR = '2026-12-29T11:25:48.000Z'
      const anchor = Date.parse(process.env.RIVET_CLOCK_ANCHOR)
      const before = localHour(new Date(anchor))
      const after = localHour(new Date(anchor + 30 * 60_000))
      assert.ok(after > before + 2.5, `the 2h live day advances 3 world hours in 30 real minutes (${before} to ${after})`)
    } finally {
      if (oldHours === undefined) delete process.env.RIVET_DAY_HOURS
      else process.env.RIVET_DAY_HOURS = oldHours
      if (oldAnchor === undefined) delete process.env.RIVET_CLOCK_ANCHOR
      else process.env.RIVET_CLOCK_ANCHOR = oldAnchor
    }
  }

  console.log(
    'piece 85 checks passed: health row real values and unknown, legacy zero-attempt session retried with attempts, real want drives a new-path day-turn lookup, fragments ask nothing, cult name never doubles an article with old names unchanged, schema 9 health fields and accelerated live clock',
  )
}

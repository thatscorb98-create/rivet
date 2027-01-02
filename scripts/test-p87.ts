/**
 * Piece 87 focused checks: short plain belief names, full source kept,
 * v10 to v11 migration keeps the same belief, religion, founder, followers and
 * rite, and new beliefs follow the same short rule. No network or model call.
 */
import { strict as assert } from 'node:assert'
import type { Belief, Circle, CreatureState, Custom, Religion, Rite } from '../shared/types'
import { shortBeliefPhrase, BELIEF_MAX_WORDS } from '../shared/religion'
import { ensureBeliefs, ensurePiece86, ensurePiece87 } from './mind/belief'

const T0 = new Date('2026-12-29T13:45:00.000Z')
const ISO = T0.toISOString()
const LONG = 'we look things up at the cafe computer and tell each other that "A calm moment captured near the water\'s edge : an Indian Pond Heron (Ardeola grayii) perched quietly on a branch"'

const custom = (id: string, words: string, name: string): Custom => ({
  id,
  circleId: 'circle-pond',
  circleName: 'The Pond Circle',
  words,
  place: 'pond',
  placeLabel: 'the pond',
  category: 'pond',
  kindKey: `job:${id}`,
  members: ['Rivet', 'Moss', 'Pip'],
  memberCount: 3,
  firstDay: 23,
  lastDay: 24,
  count: 2,
  days: [23, 24],
  status: 'live',
  createdDay: 23,
  occurrences: [
    { at: ISO, day: 24, names: [name], source: 'sharedJob', sourceId: `job-${id}`, text: `${name} did ${words}.` },
  ],
  refs: [{ source: 'sharedJob', id: `job-${id}`, at: ISO, day: 24, text: `${name} did ${words}.`, names: [name] }],
})

const circle = (): Circle => ({
  id: 'circle-pond',
  at: ISO,
  day: 23,
  name: 'The Pond Circle',
  ideaId: 'idea-pond',
  ideaWords: 'the pond looks best at night',
  members: ['Rivet', 'Moss', 'Pip'],
  custom: 'sit at the pond at night',
  category: 'pond',
  subject: 'the pond',
  status: 'live',
  left: [],
  customs: [],
})

const oldWords = `We hold it true that "${LONG}" and "we sit at the pond at night".`

const baseState = (): CreatureState => {
  const c1 = custom('custom-cafe', LONG, 'Moss')
  const c2 = custom('custom-pond', 'we sit at the pond at night', 'Pip')
  const belief: Belief = {
    id: 'belief-pond',
    circleId: 'circle-pond',
    at: ISO,
    day: 23,
    words: oldWords,
    customIds: [c1.id, c2.id],
    customs: [c1.words, c2.words],
    status: 'live',
    support: 3,
    disagree: 0,
    memberCount: 3,
    positions: [
      { name: 'Moss', at: ISO, day: 24, stance: 'agree', why: 'I did the pond custom.', refs: [] },
      { name: 'Rivet', at: ISO, day: 24, stance: 'agree', why: 'I did the pond custom.', refs: [] },
      { name: 'Pip', at: ISO, day: 24, stance: 'agree', why: 'I did the pond custom.', refs: [] },
    ],
    formedDay: 23,
    refs: [],
  }
  const rite: Rite = {
    id: 'rite-pond-1-custom-pond',
    customId: c2.id,
    words: c2.words,
    place: 'pond',
    placeLabel: 'the pond',
    category: 'pond',
    status: 'live',
    kept: [],
    missed: [],
    conflicts: [],
    refs: [],
    hour: 12,
    action: 'we sit',
    beliefWords: oldWords,
    daysKept: [],
    counts: false,
  }
  const religion: Religion = {
    id: 'religion-pond-24',
    beliefId: belief.id,
    circleId: 'circle-pond',
    name: 'the cafe computer religion',
    at: ISO,
    startedDay: 24,
    founder: 'Moss',
    founderAt: ISO,
    founderDay: 24,
    status: 'live',
    followers: ['Moss', 'Rivet', 'Pip'],
    joined: [
      { name: 'Moss', at: ISO, day: 24, why: `I did "${LONG}" on day 23.`, refs: [] },
      { name: 'Rivet', at: ISO, day: 24, why: 'I heard Moss tell me about the belief.', refs: [] },
      { name: 'Pip', at: ISO, day: 24, why: 'I heard Moss tell me about the belief.', refs: [] },
    ],
    left: [],
    rites: [rite],
    refs: [],
  }
  return {
    version: 10,
    liveBuild: 'p86',
    name: 'Rivet',
    day: 24,
    hour: 12,
    localDate: '2026-12-29',
    lastTick: ISO,
    ticks: 1,
    place: 'pond',
    neighbours: [],
    robotEvents: [],
    showings: [],
    ideas: [],
    circles: [circle()],
    rules: [],
    sharedJobs: [],
    customs: [c1, c2],
    beliefs: [belief],
    cults: [],
    religions: [religion],
    societyHistory: [],
    riteLog: [],
    riteEvents: [],
    lookups: [],
    wants: [],
    journal: [],
  } as unknown as CreatureState
}

export function run(): void {
  // 1. The short phrase is plain, at most 6 words, and comes from the source.
  {
    const words = shortBeliefPhrase([LONG, 'we sit at the pond at night'], oldWords)
    assert.equal(words, 'we sit at the pond')
    assert.ok(words.split(/\s+/).length <= BELIEF_MAX_WORDS, 'short phrase is at most 6 words')
    assert.ok(!/[\u201c\u201d"]/.test(words), 'short phrase has no quote characters')
    assert.ok(!/\b([a-z]+)\s+\1\b/i.test(words), 'short phrase never doubles a word')
    for (const tok of words.split(/\s+/)) assert.ok(oldWords.toLowerCase().includes(tok), `phrase word ${tok} comes from the source`)
    assert.equal(shortBeliefPhrase(['we paint at the easel together at the art studio'], ''), 'we paint at the easel')
  }

  // 2. v10 -> v11 migration keeps the same belief, religion, founder, followers and rite.
  {
    const s = baseState()
    const beforeRel = s.religions![0]
    const beforeRite = beforeRel.rites[0]
    const beforeHolders = s.beliefs![0].positions.map((p) => `${p.name}:${p.stance}`)
    const changed = ensurePiece87(s, T0)
    assert.equal(changed, true, 'v10 migrates to short belief names')
    assert.equal(s.version, 11, 'schema version becomes 11')
    assert.equal(s.liveBuild, 'p87', 'build marker becomes p87')
    const b = s.beliefs![0]
    assert.equal(b.id, 'belief-pond', 'same belief id')
    assert.equal(b.words, 'we sit at the pond', 'belief words become the short phrase')
    assert.equal(b.source, oldWords, 'full old belief text is kept in source')
    assert.deepEqual(b.positions.map((p) => `${p.name}:${p.stance}`), beforeHolders, 'holders keep the same stance')
    assert.equal(s.religions![0].id, beforeRel.id, 'same religion id')
    assert.equal(s.religions![0].founder, beforeRel.founder, 'same founder')
    assert.deepEqual(s.religions![0].followers, beforeRel.followers, 'same followers')
    assert.equal(s.religions![0].rites[0].id, beforeRite.id, 'same rite id')
    assert.equal(s.religions![0].rites[0].hour, beforeRite.hour, 'same rite hour')
    assert.equal(s.religions![0].rites[0].words, beforeRite.words, 'same rite words')
    assert.equal(s.religions![0].rites[0].beliefWords, 'we sit at the pond', 'rite belief text follows short phrase')
    assert.equal(s.religions![0].name, 'the pond religion', 'religion name follows short phrase')
    assert.ok(!/\b([a-z]+)\s+\1\b/i.test(s.religions![0].name), 'religion name never doubles a word')
    assert.equal(ensurePiece87(s, T0), false, 'second migration pass leaves state alone')
    ensurePiece86(s, T0)
    assert.equal(s.version, 11, 'ensurePiece86 does not downgrade schema 11')
    assert.equal(s.liveBuild, 'p87', 'ensurePiece86 does not downgrade build p87')
    // Old long join wording still resolves to the short phrase when shown.
    assert.ok(s.religions![0].joined[0].why.includes(LONG), 'old join record is kept intact')
  }

  // 3. New beliefs at schema 11 use the same short rule and keep their full source.
  {
    const s = baseState()
    s.version = 11 as never
    s.liveBuild = 'p87'
    s.beliefs = []
    s.religions = []
    ensureBeliefs(s, T0)
    const b = s.beliefs![0]
    assert.ok(b, 'a new belief is created')
    assert.equal(b.words, 'we sit at the pond', 'new belief words are short')
    assert.ok((b.source ?? '').includes(LONG), 'new belief keeps the full long source in source')
    assert.ok((b.source ?? '').includes('we sit at the pond at night'), 'new belief source keeps all customs')
    assert.equal(b.words.split(/\s+/).length <= BELIEF_MAX_WORDS, true, 'new belief is at most about 6 words')
  }

  console.log('piece 87 checks passed: short plain belief phrase at most 6 words from ordinary source words, full source kept, v10 to v11 migration keeps same belief, religion, founder, followers and rite, new beliefs use the short rule, old migrators never downgrade')
}

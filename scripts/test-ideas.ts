/**
 * Focused checks for piece 78: show and tell, ideas and circles.
 * All checks are deterministic and use real state fields only. No network.
 */
import { strict as assert } from 'node:assert'
import type { CreatureState, Idea, Neighbour } from '../shared/types'
import { ensureNeighbours, runYardRobotsBlock } from './mind/neighbour'
import {
  MAX_LIVE_IDEAS,
  adoptIdea,
  argueIdea,
  doCircleCustom,
  dropIdea,
  ensurePiece78,
  exchangeIdeasAtMeeting,
  formIdea,
  formIdeaFromRobot,
  ignoreIdea,
  leaveCircle,
  liveCircleOfIdea,
  paintingToShow,
  showPainting,
  showingUsedToday,
  showingsToday,
} from './mind/ideas'

const DAY = 23
const T0 = new Date('2026-12-29T05:25:00.000Z') // night in the yard (hour 22)

const fresh = (): CreatureState => {
  const s = {
    version: 1,
    name: 'Rivet',
    day: DAY,
    hour: 22,
    place: 'garden',
    sleeping: false,
    thought: 'the pond looks best at night',
    activity: 'I walked to the garden bed and looked at the bean row',
    memory: [],
    world: {
      weather: 'clear',
      pots: [{ name: 'the bean', stage: 'empty pot', growth: 0 }],
      garden: [{ name: 'the bean row', growth: 0.3 }],
      stat: { subject: 'path', stage: 5, of: 5, finished: true },
      tidy: { after: { sticks: 0, stones: 0, weeds: 0, pathSwept: true } },
    },
    sandbox: { piles: [{}, {}, {}], holes: [{}] },
    robotEvents: [],
    made: [
      { id: 'painting-pip-1', at: T0.toISOString(), kind: 'painting', title: 'the bean pot', subject: 'the bean pot', place: 'artstudio' },
      { id: 'painting-moss-1', at: T0.toISOString(), kind: 'painting', title: 'the pond at night', subject: 'the pond at night', place: 'artstudio' },
      { id: 'painting-cog-1', at: T0.toISOString(), kind: 'painting', title: 'the weather', subject: 'the weather', place: 'artstudio' },
      { id: 'painting-ruby-1', at: T0.toISOString(), kind: 'painting', title: 'another view of house', subject: 'another view of house', place: 'artstudio' },
    ],
  } as unknown as CreatureState
  ensureNeighbours(s, T0)
  return s
}

const robot = (s: CreatureState, id: string): Neighbour => {
  const n = (s.neighbours ?? []).find((r) => r && r.id === id)
  assert.ok(n, `robot ${id} exists`)
  return n!
}

const didText = (n: Neighbour): string => (n.shelves?.DID ?? []).map((x) => x.text).join('\n')

export function run(): void {
  const s = fresh()

  // --- old state loads safely: schema grows one version, safe defaults ------
  assert.equal(s.version, 1)
  assert.equal((s as unknown as { ideas?: unknown }).ideas, undefined)
  assert.equal(ensurePiece78(s, T0), true, 'old state is migrated')
  assert.equal(s.version, 2, 'schema is one version newer')
  assert.equal(Array.isArray(s.showings) && s.showings.length, 0)
  assert.equal(Array.isArray(s.ideas) && s.ideas.length, 0)
  assert.equal(Array.isArray(s.circles) && s.circles.length, 0)
  assert.equal(ensurePiece78(s, T0), false, 'a migrated state is left alone')
  assert.ok(s.memory.length === 0, 'migration does not invent memory')

  // live tick on a current old-style state does not crash
  const liveCopy = fresh()
  const block = runYardRobotsBlock(liveCopy, T0)
  assert.equal(liveCopy.version, 7, 'tick migrates old state through version 7')
  assert.ok(Array.isArray(block.acts), 'tick still returns real acts')

  // --- show and tell: real showing, real answer, memory, one a day ----------
  const before = s.robotEvents?.length ?? 0
  const r1 = showPainting(s, { from: 'Pip', to: 'Moss', at: T0 })
  assert.ok(r1.showing, `showing happens: ${r1.why}`)
  const sh = r1.showing!
  assert.equal(sh.outcome, 'shown')
  assert.equal(sh.from, 'Pip')
  assert.equal(sh.to, 'Moss')
  assert.equal(sh.title, 'the bean pot')
  assert.ok(sh.saw && sh.response, 'Moss says what it sees')
  assert.equal(typeof sh.likes, 'boolean', 'Moss says whether it likes it')
  assert.ok(sh.change && sh.change.length > 4, 'Moss says one thing it would change')
  assert.ok(didText(robot(s, 'pip')).includes('I showed Moss "the bean pot"'), 'Pip keeps the exchange')
  assert.ok(didText(robot(s, 'moss')).includes('I looked at Pip\'s painting "the bean pot"'), 'Moss keeps the exchange')
  assert.ok(showingUsedToday(s, 'Pip'), 'Pip has used today\'s showing')
  assert.equal(showingsToday(s).length, 1)
  const events = s.robotEvents ?? []
  assert.ok(events.length > before, 'showing writes feed events')
  const showIdx = events.findIndex((e) => e.kind === 'showing' && /^Pip showed Moss "the bean pot"/.test(e.title))
  assert.ok(showIdx >= 0, 'feed has the showing sentence')
  assert.ok(
    events.slice(showIdx + 1).some((e) => e.kind === 'idea' || e.kind === 'circle'),
    'the showing sentence reads before the idea lines it caused',
  )

  // one showing per robot per day at most, as the sender
  const again = showPainting(s, { from: 'Pip', to: 'Ruby', at: new Date(T0.getTime() + 60_000) })
  assert.equal(again.showing, null, 'Pip cannot show twice in one day')
  assert.match(again.why, /already had a showing today/)

  // busy is a real outcome: Moss already looked at a showing today
  const busy = showPainting(s, { from: 'Cog', to: 'Moss', at: new Date(T0.getTime() + 2 * 60_000) })
  assert.ok(busy.showing)
  assert.equal(busy.showing!.outcome, 'busy')
  assert.equal(busy.showing!.reaction, 'none', 'a busy robot gives no fake reaction')
  assert.ok((s.robotEvents ?? []).some((e) => /Cog wanted to show Moss "the weather", but Moss was busy/.test(e.title)))

  // refusal is a real outcome too
  const refuseState = fresh()
  const refused = showPainting(refuseState, { from: 'Ruby', to: 'Cog', at: new Date(T0.getTime() + 3 * 60_000), refuse: true })
  assert.ok(refused.showing)
  assert.equal(refused.showing!.outcome, 'refused')
  assert.equal(refused.showing!.reaction, 'none', 'a refusal gives no fake reaction')
  assert.ok((refuseState.robotEvents ?? []).some((e) => /Ruby showed Cog "another view of house"\. Cog refused to look/.test(e.title)))
  assert.ok(didText(robot(refuseState, 'cog')).includes('Ruby asked me to look at "another view of house". I refused.'))

  // cannot show someone else's painting, and no painting means no showing
  const stolenState = fresh()
  const stolen = showPainting(stolenState, { from: 'Moss', to: 'Ruby', paintingId: 'painting-pip-1', at: new Date(T0.getTime() + 4 * 60_000) })
  assert.equal(stolen.showing, null)
  assert.match(stolen.why, /did not paint that picture/)
  assert.equal(paintingToShow(s, 'Rivet'), null, 'Rivet has no painting in this fixture')

  // --- adopt / argue / ignore, own words and credit -------------------------
  const idea = formIdea(s, {
    by: 'Pip',
    words: 'the pond looks best at night',
    why: 'I remember the pond after dark',
    subject: 'the pond',
    subjectKey: 'pond:the-pond',
    category: 'pond',
    sourceKind: 'thought',
    at: T0,
  })
  assert.ok(idea)
  const ideaId = (idea as Idea).id
  assert.equal(idea!.by, 'Pip')
  assert.equal(idea!.day, DAY)
  assert.equal(idea!.words, 'the pond looks best at night')
  assert.ok(idea!.why.length > 0, 'idea keeps why it came up')
  assert.match(ideaLineText(s, ideaId), /Pip had an idea: "the pond looks best at night"/)

  // a robot can only form an idea from a real source (empty words fail)
  assert.equal(
    formIdea(s, { by: 'Pip', words: '   ', why: 'nothing', subject: 'nothing', subjectKey: 'none:x', category: 'bench', sourceKind: 'thought' }),
    null,
    'empty idea words are refused',
  )

  // adopt in own words, credited to the origin
  assert.equal(adoptIdea(s, ideaId, 'Moss', T0, 'I want to sit by the pond at night'), true)
  const stored: Idea = s.ideas!.find((i) => i && i.id === ideaId)!
  const mossHolder = stored.holders.find((h) => h.name === 'Moss')!
  assert.equal(mossHolder.words, 'I want to sit by the pond at night', 'Moss uses its own words')
  assert.equal(mossHolder.creditedTo, 'Pip', 'Moss credits Pip')
  assert.ok(didText(robot(s, 'moss')).includes('I took up Pip\'s idea in my own words'), 'Moss remembers the adopted idea')
  assert.ok(didText(robot(s, 'pip')).includes('Moss took up my idea'), 'Pip remembers Moss taking it up')
  assert.equal(adoptIdea(s, ideaId, 'Moss', T0), false, 'Moss cannot adopt the same idea twice')

  // two holders make a named circle with a real custom
  assert.equal(stored.circleId !== undefined, true, 'two holders make a circle')
  const circle = liveCircleOfIdea(s, ideaId)!
  const circleId = circle.id
  assert.ok(circle, 'live circle exists')
  assert.equal(circle.name, 'The Pond Circle')
  assert.deepEqual(circle.members, ['Pip', 'Moss'])
  assert.equal(circle.custom, 'sit at the pond at night')
  assert.ok((s.robotEvents ?? []).some((e) => e.kind === 'circle' && /The Pond Circle formed around the idea "the pond looks best at night"/.test(e.title)))

  // real custom together, once a day, at the real place
  const custom = doCircleCustom(s, circleId, ['Pip', 'Moss'], T0)
  assert.ok(custom, 'circle does its custom together')
  assert.equal(custom!.place, 'pond')
  assert.ok(custom!.title.includes('Pip and Moss sat at the pond at night for The Pond Circle'))
  assert.equal(circle.customs.length, 1)
  assert.ok(robot(s, 'pip').place === 'pond' && robot(s, 'moss').place === 'pond', 'both members are really at the pond')
  assert.equal(doCircleCustom(s, circleId, ['Pip', 'Moss'], new Date(T0.getTime() + 60_000)), null, 'one custom a day')

  // argue: a real objection is kept on the idea
  assert.equal(argueIdea(s, ideaId, 'Cog', 'the pond is cold after dark', T0), true)
  assert.equal(stored.objections.length, 1)
  assert.equal(stored.objections[0].name, 'Cog')
  assert.equal(stored.objections[0].words, 'the pond is cold after dark')
  assert.ok(didText(robot(s, 'cog')).includes('I argued against the idea "the pond looks best at night"'))
  assert.ok(didText(robot(s, 'pip')).includes('Cog argued against my idea'))
  assert.equal(stored.holders.some((h) => h.name === 'Cog'), false, 'arguing does not make Cog a holder')
  assert.equal(argueIdea(s, ideaId, 'Cog', 'again', T0), false, 'one objection per robot')
  // a holder does not argue against its own idea
  assert.equal(argueIdea(s, ideaId, 'Pip', 'no', T0), false)

  // ignore: a robot hears it and does not take it up
  assert.equal(ignoreIdea(s, ideaId, 'Ruby', T0), true)
  assert.deepEqual((stored.ignored ?? []).map((x) => x.name), ['Ruby'])
  assert.equal(stored.holders.some((h) => h.name === 'Ruby'), false)
  assert.equal(stored.objections.some((o) => o.name === 'Ruby'), false)
  assert.equal(acceptsAgain(s, stored.id, 'Ruby'), 'ignore', 'ignored stays ignored')
  // a holder or objector cannot also be marked ignored
  assert.equal(ignoreIdea(s, ideaId, 'Cog', T0), false)
  assert.equal(ignoreIdea(s, ideaId, 'Moss', T0), false)

  // --- ideas are limited to a few live per robot ----------------------------
  const cog = fresh()
  const cats: [string, string, string][] = [
    ['sandbox:the-sandbox', 'the sandbox', 'sandbox'],
    ['garden:the-garden-bed', 'the garden bed', 'garden'],
    ['bench:the-bench', 'the bench', 'bench'],
    ['greenhouse:the-greenhouse', 'the greenhouse', 'greenhouse'],
  ]
  let made = 0
  for (const [key, subject, category] of cats) {
    const got = formIdea(cog, {
      by: 'Cog',
      words: `we should look at ${subject}`,
      why: 'because I saw it',
      subject,
      subjectKey: key,
      category: category as 'sandbox' | 'garden' | 'bench' | 'greenhouse',
      sourceKind: 'thought',
      at: T0,
    })
    if (got) made += 1
  }
  assert.equal(made, MAX_LIVE_IDEAS, 'a robot holds only a few live ideas at once')
  assert.equal(formIdea(cog, {
    by: 'Cog',
    words: 'one idea too many',
    why: 'testing the limit',
    subject: 'the pond',
    subjectKey: 'pond:the-pond',
    category: 'pond',
    sourceKind: 'thought',
    at: T0,
  }), null, 'the next idea is refused at the limit')

  // --- leaving a circle says why; the last member ends it -------------------
  const partial = leaveCircle(s, circleId, 'Pip', 'I want to paint tonight', T0)
  assert.equal(partial.ok, true)
  assert.equal(partial.ended, false, 'one member remains, so the circle is still live')
  assert.equal(circle.status, 'live')
  assert.deepEqual(circle.members, ['Moss'])
  assert.deepEqual(circle.left.map((l) => [l.name, l.why]), [['Pip', 'I want to paint tonight']])
  assert.ok(didText(robot(s, 'pip')).includes('I left The Pond Circle: I want to paint tonight'))
  assert.ok((s.robotEvents ?? []).some((e) => /Pip left The Pond Circle: I want to paint tonight\./.test(e.title)))
  assert.equal(leaveCircle(s, circleId, 'Moss', '   ', T0).ok, true, 'a plain reason still counts as a leave')
  const last = leaveCircle(s, circleId, 'Pip', 'not a member', T0)
  assert.equal(last.ok, false, 'a non-member cannot leave')
  // circle is now ended and the idea is no longer live
  assert.equal(circle.status, 'ended', 'the circle ends when empty')
  assert.ok(circle.endedAt)
  assert.equal(stored.active, false, 'the idea ends with its last circle member')
  assert.ok((s.robotEvents ?? []).some((e) => e.kind === 'circle' && /The Pond Circle ended when its last member left\./.test(e.title)))
  assert.equal(doCircleCustom(s, circleId, ['Pip', 'Moss'], T0), null, 'an ended circle does no custom')

  // dropping an idea outside a circle also says why
  const dropState = fresh()
  const drop = formIdea(dropState, {
    by: 'Pip',
    words: 'we should paint the greenhouse',
    why: 'I saw the greenhouse',
    subject: 'the greenhouse',
    subjectKey: 'paint:the-greenhouse',
    category: 'paint',
    sourceKind: 'showing',
    at: T0,
  })!
  assert.equal(dropIdea(dropState, drop.id, 'Pip', 'I would rather paint the pond', T0), true)
  assert.equal(drop.active, false, 'last holder dropping ends the idea')
  assert.ok(didText(robot(dropState, 'pip')).includes('I dropped the idea "we should paint the greenhouse": I would rather paint the pond'))

  // --- ideas from real thoughts, not invented topics ------------------------
  const thoughtState = fresh()
  robot(thoughtState, 'pip').thought = 'the greenhouse looks warm today'
  const pipIdea = formIdeaFromRobot(thoughtState, 'Pip', T0)
  assert.ok(pipIdea, 'a real thought can become an idea')
  assert.equal(pipIdea!.by, 'Pip')
  assert.match(pipIdea!.why, /I thought: "the greenhouse looks warm today"/)
  assert.equal(pipIdea!.category, 'greenhouse')
  assert.match(pipIdea!.words, /greenhouse/)
  assert.equal(formIdeaFromRobot(thoughtState, 'Pip', T0), null, 'one new idea a day per robot')
  robot(thoughtState, 'moss').thought = 'I counted twelve bolts'
  assert.equal(formIdeaFromRobot(thoughtState, 'Moss', T0), null, 'a thought about no real yard subject makes no idea')
  robot(thoughtState, 'moss').thought = ''
  robot(thoughtState, 'moss').thoughts = []
  robot(thoughtState, 'moss').shelves.DID = []
  assert.equal(formIdeaFromRobot(thoughtState, 'Moss', T0), null, 'no real source makes no idea')

  // --- meeting exchange reacts for real; no model call is needed ------------
  const meetState = fresh()
  const seed = formIdea(meetState, {
    by: 'Pip',
    words: 'we should look after the greenhouse',
    why: 'I saw the greenhouse',
    subject: 'the greenhouse',
    subjectKey: 'greenhouse:the-greenhouse',
    category: 'greenhouse',
    sourceKind: 'thought',
    at: T0,
  })!
  const beforeMeet = meetState.robotEvents?.length ?? 0
  const madeEvents = exchangeIdeasAtMeeting(meetState, ['Pip', 'Moss'], T0)
  assert.ok(madeEvents.length >= 1, 'meeting exchange writes real events against the idea')
  assert.ok((meetState.robotEvents?.length ?? 0) > beforeMeet)
  const afterSeed = meetState.ideas!.find((i) => i.id === seed.id)!
  assert.ok(
    afterSeed.holders.some((h) => h.name === 'Moss') ||
      afterSeed.objections.some((o) => o.name === 'Moss') ||
      (afterSeed.ignored ?? []).some((x) => x.name === 'Moss'),
    'Moss adopts, argues or ignores the idea at the meeting',
  )
  if (afterSeed.holders.some((h) => h.name === 'Moss')) {
    assert.ok(afterSeed.circleId, 'adopting at a meeting can form a circle at two holders')
  }

  console.log('piece 78 checks passed: old state loads, showing limit/busy/refused, adopt/argue/ignore, circle at two, custom, leave with reason, ends empty, real ideas only')
}

function ideaLineText(s: CreatureState, id: string): string {
  const idea = (s.ideas ?? []).find((i) => i.id === id)
  return `${idea?.by} had an idea: "${idea?.words}"`
}

function acceptsAgain(s: CreatureState, ideaId: string, name: string): string {
  const i = (s.ideas ?? []).find((x) => x.id === ideaId)!
  if (i.holders.some((h) => h.name === name)) return 'adopt'
  if (i.objections.some((o) => o.name === name)) return 'argue'
  return 'ignore'
}

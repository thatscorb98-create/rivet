/**
 * Focused checks for piece 79: yard rules, votes, obey, break, repeal, lapse.
 * Every check uses real state fields only and makes no network or model call.
 */
import { strict as assert } from 'node:assert'
import type { CreatureState, Neighbour, Rule } from '../shared/types'
import { ensureNeighbours, runYardRobotsBlock } from './mind/neighbour'
import { ensurePiece78, formIdea } from './mind/ideas'
import {
  applyRuleActs,
  autoVoteFor,
  checkRuleLapses,
  ensurePiece79,
  exchangePoliticsAtMeeting,
  liveRules,
  openPolitics,
  pickRuleProposal,
  proposeRepeal,
  proposeRule,
  proposeRuleFromIdea,
  tallyPasses,
  tallyVotes,
  voteOnRepeal,
  voteOnRule,
  maybeAutoPolitics,
} from './mind/politics'

const DAY = 23
const T0 = new Date('2026-12-29T06:30:00.000Z')

const fresh = (): CreatureState => {
  const s = {
    version: 2,
    name: 'Rivet',
    day: DAY,
    hour: 6,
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
    made: [],
    showings: [{ id: 'old-showing', day: DAY, from: 'Pip', to: 'Moss', outcome: 'shown' }],
    ideas: [
      {
        id: 'old-idea',
        at: T0.toISOString(),
        day: DAY,
        by: 'Moss',
        words: 'we should tend the garden bed',
        why: 'I remember the garden bed',
        subjectKey: 'garden:the-garden-bed',
        subject: 'the garden bed',
        category: 'garden',
        sourceKind: 'thought',
        holders: [{ name: 'Moss', at: T0.toISOString(), words: 'we should tend the garden bed', creditedTo: 'Moss' }],
        objections: [],
        ignored: [],
        active: true,
      },
    ],
    circles: [
      {
        id: 'old-circle',
        at: T0.toISOString(),
        day: DAY,
        name: 'The Garden Circle',
        ideaId: 'old-idea',
        ideaWords: 'we should tend the garden bed',
        members: ['Moss'],
        custom: 'tend one bed together',
        category: 'garden',
        subject: 'the garden bed',
        status: 'live',
        left: [],
        customs: [],
      },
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

const passPondRule = (s: CreatureState): { rule: Rule } => {
  const rule = proposeRule(s, {
    by: 'Ruby',
    words: 'the pond edge is for sitting quietly',
    why: 'I hold the idea "the pond looks best at night"',
    category: 'pond',
    subject: 'the pond',
    subjectKey: 'rule:pond',
    at: T0,
  })
  assert.ok(rule, 'proposal opens')
  assert.equal(voteOnRule(s, rule!.id, 'Pip', 'yes', 'I want to sit by the pond too', T0).decided, null)
  const third = voteOnRule(s, rule!.id, 'Moss', 'no', 'I would rather tend the garden bed', T0)
  assert.equal(third.ok, true)
  assert.equal(third.decided, 'passed')
  return { rule: rule! }
}

export function run(): void {
  // --- old version 2 state loads safely, keeps its piece 78 data -----------
  const s = fresh()
  assert.equal(s.version, 2)
  assert.equal(ensurePiece79(s, T0), true, 'version 2 state migrates to 3')
  assert.equal(s.version, 3, 'schema moves to version 3')
  assert.equal(Array.isArray(s.rules) && s.rules.length, 0, 'safe empty rules list')
  assert.equal(s.showings?.length, 1, 'old showings stay')
  assert.equal(s.ideas?.length, 1, 'old ideas stay')
  assert.equal(s.circles?.length, 1, 'old circles stay')
  assert.equal(ensurePiece78(s, T0), false, 'piece 78 migration does not downgrade version 3')
  assert.equal(s.version, 3)
  assert.equal(ensurePiece79(s, T0), false, 'a migrated state is left alone')
  const oldCopy = fresh()
  const oldBlock = runYardRobotsBlock(oldCopy, T0)
  assert.equal(oldCopy.version, 4, 'a live yard block migrates an old file safely through schema 4')
  assert.ok(Array.isArray(oldBlock.acts))
  assert.ok(Array.isArray(oldCopy.rules))

  // --- one open proposal at a time in the whole yard -----------------------
  const p = fresh()
  const first = proposeRule(p, {
    by: 'Ruby',
    words: 'the pond edge is for sitting quietly',
    why: 'I hold the idea "the pond looks best at night"',
    category: 'pond',
    subject: 'the pond',
    subjectKey: 'rule:pond',
    at: T0,
  })
  assert.ok(first, 'first proposal opens')
  assert.equal(first!.by, 'Ruby')
  assert.equal(first!.day, DAY)
  assert.equal(first!.words, 'the pond edge is for sitting quietly')
  assert.ok(first!.why.includes('pond looks best at night'), 'proposal keeps its real why')
  assert.equal(first!.status, 'open')
  assert.equal(first!.votes.length, 1, 'proposer gives the first real answer')
  assert.equal(first!.votes[0].name, 'Ruby')
  assert.equal(first!.votes[0].vote, 'yes')
  assert.ok(first!.votes[0].why.length > 4, 'proposer gives a reason')
  const second = proposeRule(p, {
    by: 'Moss',
    words: 'we tend the bean row together at first light',
    why: 'I hold the idea "we should tend the garden bed"',
    category: 'garden',
    subject: 'the bean row',
    subjectKey: 'rule:garden',
    at: T0,
  })
  assert.equal(second, null, 'a second proposal is refused while one is open')
  assert.equal((p.rules ?? []).filter((r) => r.status === 'open').length, 1)
  assert.ok((p.robotEvents ?? []).some((e) => e.kind === 'rule' && /Ruby proposed a rule for the yard: "the pond edge is for sitting quietly"/.test(e.title)))
  assert.ok(didText(robot(p, 'ruby')).includes('I proposed a rule for the yard: "the pond edge is for sitting quietly"'))

  // --- quorum of three, majority passes, reasons are recorded --------------
  const q = fresh()
  const rule = proposeRule(q, {
    by: 'Ruby',
    words: 'the pond edge is for sitting quietly',
    why: 'I hold the idea "the pond looks best at night"',
    category: 'pond',
    subject: 'the pond',
    subjectKey: 'rule:pond',
    at: T0,
  })!
  assert.equal(rule.votes.length, 1)
  const v2 = voteOnRule(q, rule.id, 'Pip', 'yes', 'I want to sit by the pond too', T0)
  assert.equal(v2.decided, null, 'two votes are not yet a quorum')
  assert.equal(rule.status, 'open')
  const v3 = voteOnRule(q, rule.id, 'Moss', 'no', 'I would rather tend the garden bed', T0)
  assert.equal(v3.ok, true)
  assert.equal(v3.decided, 'passed', 'two yes votes and one no vote passes')
  assert.equal(rule.status, 'passed')
  assert.equal(rule.passedDay, DAY)
  assert.deepEqual(rule.tally, { yes: 2, no: 1, none: 0, voted: 3 })
  assert.equal(rule.votes.length, 3)
  assert.deepEqual(rule.votes.map((v) => [v.name, v.vote]), [['Ruby', 'yes'], ['Pip', 'yes'], ['Moss', 'no']])
  assert.equal(rule.votes[1].why, 'I want to sit by the pond too', 'reason is kept word for word')
  assert.ok((q.robotEvents ?? []).some((e) => e.kind === 'rule' && /The rule "the pond edge is for sitting quietly" passed with 2 yes, 1 no and 0 no opinion/.test(e.title)))
  assert.ok(didText(robot(q, 'ruby')).includes('The rule "the pond edge is for sitting quietly" passed'))
  assert.equal(voteOnRule(q, rule.id, 'Cog', 'yes', 'late vote', T0).ok, false, 'no votes after the quorum decides')

  // a tie fails; no opinion does not make a majority
  const tieState = fresh()
  const tieRule = proposeRule(tieState, {
    by: 'Ruby',
    words: 'the pond edge is for sitting quietly',
    why: 'I hold the idea "the pond looks best at night"',
    category: 'pond',
    subject: 'the pond',
    subjectKey: 'rule:pond',
    at: T0,
  })!
  voteOnRule(tieState, tieRule.id, 'Pip', 'no', 'I do not want that rule', T0)
  const tie = voteOnRule(tieState, tieRule.id, 'Moss', 'none', 'I have no strong view', T0)
  assert.equal(tie.decided, 'failed', 'one yes, one no and one no opinion is a tie and fails')
  assert.equal(tieRule.status, 'failed')
  assert.deepEqual(tieRule.tally, { yes: 1, no: 1, none: 1, voted: 3 })
  assert.equal(tallyPasses({ yes: 1, no: 1, none: 1, voted: 3 }), false)
  assert.equal(tallyPasses({ yes: 1, no: 0, none: 2, voted: 3 }), false, 'one yes out of three voters is not a majority')
  assert.equal(tallyPasses({ yes: 2, no: 2, none: 1, voted: 5 }), false, 'two yes and two no is a tie')
  assert.equal(tallyPasses({ yes: 3, no: 1, none: 1, voted: 5 }), true)
  assert.deepEqual(tallyVotes(tieRule.votes), tieRule.tally)

  // --- repeal: a second vote with the same quorum ---------------------------
  const rState = fresh()
  const passed = passPondRule(rState).rule
  assert.equal(openPolitics(rState), null, 'closed vote leaves no open politics')
  const repealProposal = proposeRepeal(rState, {
    ruleId: passed.id,
    by: 'Moss',
    why: 'I still think the pond is not the place for a rule',
    at: T0,
  })
  assert.ok(repealProposal, 'a passed rule can be put to a repeal vote')
  assert.equal(openPolitics(rState)?.kind, 'repeal')
  assert.equal(proposeRule(rState, { by: 'Pip', words: 'no painting after dark', why: 'I paint', category: 'paint', at: T0 }), null, 'an open repeal also blocks a new proposal')
  const r2 = voteOnRepeal(rState, passed.id, 'Pip', 'no', 'I still think the pond rule is right', T0)
  assert.equal(r2.decided, null, 'repeal also needs three votes')
  const r3 = voteOnRepeal(rState, passed.id, 'Ruby', 'no', 'I still want the pond rule', T0)
  assert.equal(r3.decided, 'failed', 'one yes and two no fails a repeal')
  assert.equal(passed.status, 'passed', 'a failed repeal leaves the rule live')
  assert.equal(passed.repeal?.result, 'failed')
  assert.deepEqual(passed.repeal?.tally, { yes: 1, no: 2, none: 0, voted: 3 })
  assert.ok((rState.robotEvents ?? []).some((e) => e.kind === 'rule' && /The vote to repeal the rule "the pond edge is for sitting quietly" failed with 1 yes, 2 no and 0 no opinion/.test(e.title)))
  // a second repeal can pass and keeps the history
  const again = proposeRepeal(rState, { ruleId: passed.id, by: 'Moss', why: 'I ask again', at: T0 })
  assert.ok(again)
  voteOnRepeal(rState, passed.id, 'Pip', 'yes', 'I changed my mind', T0)
  const repealYes = voteOnRepeal(rState, passed.id, 'Ruby', 'yes', 'I agree to end it', T0)
  assert.equal(repealYes.decided, 'repealed')
  assert.equal(passed.status, 'repealed')
  assert.equal(passed.repealedDay, DAY)
  assert.ok((rState.robotEvents ?? []).some((e) => e.kind === 'rule' && /The yard repealed the rule "the pond edge is for sitting quietly" with 3 yes, 0 no and 0 no opinion/.test(e.title)))
  assert.equal(openPolitics(rState), null)
  assert.equal(liveRules(rState).length, 0)
  assert.equal((rState.rules ?? []).length, 1, 'repealed rule stays in history')
  assert.equal(proposeRule(rState, { by: 'Pip', words: 'no painting after dark', why: 'I paint', category: 'paint', at: T0 })?.status, 'open', 'a new proposal can open after repeal closes')

  // --- follow and break only on a real act ----------------------------------
  const aState = fresh()
  aState.hour = 22 // night
  const { rule: live } = passPondRule(aState)
  const rubyBefore = robot(aState, 'ruby').place
  const followEvents = applyRuleActs(aState, T0)
  assert.ok(followEvents.length >= 2, 'yes voters follow and a no voter breaks')
  const rubyAfter = robot(aState, 'ruby')
  const pipAfter = robot(aState, 'pip')
  const mossAfter = robot(aState, 'moss')
  assert.equal(rubyAfter.place, 'pond', 'Ruby really went to the pond')
  assert.equal(pipAfter.place, 'pond', 'Pip really went to the pond')
  assert.notEqual(mossAfter.place, 'pond', 'Moss did not follow a rule it voted against')
  assert.equal(mossAfter.place, 'artstudio', 'Moss really painted at the easel')
  assert.ok(rubyAfter.activity.includes('sitting at the pond in the dark'))
  assert.ok(mossAfter.activity.includes('painting at the easel after dark'))
  assert.ok(rubyBefore !== 'pond' || rubyAfter.place === 'pond', 'the place is a real changed act')
  const followLine = 'Ruby sat at the pond in the dark because of the rule.'
  const breakLine = 'Moss painted at the easel after dark and broke the rule "the pond edge is for sitting quietly".'
  assert.ok(live.followed.some((x) => x.name === 'Ruby' && x.day === DAY && x.text === followLine), 'follow is recorded')
  assert.ok(live.broken.some((x) => x.name === 'Moss' && x.day === DAY && x.text === breakLine), 'break is recorded')
  assert.ok(live.lastFollowedDay === DAY)
  assert.ok(didText(rubyAfter).includes(followLine), 'follow goes in the robot memory')
  assert.ok(didText(mossAfter).includes(breakLine), 'break goes in the robot memory')
  assert.ok((aState.robotEvents ?? []).some((e) => e.kind === 'rule' && e.title === followLine))
  assert.ok((aState.robotEvents ?? []).some((e) => e.kind === 'rule' && e.title === breakLine))
  const countAfter = live.followed.length + live.broken.length
  assert.equal(applyRuleActs(aState, T0).length, 0, 'no second follow or break in the same day for the same robot')
  assert.equal(live.followed.length + live.broken.length, countAfter)

  // a rule that is not active now cannot be followed or broken yet
  const dState = fresh()
  dState.hour = 12
  const nightRule = proposeRule(dState, {
    by: 'Pip',
    words: 'no painting after dark',
    why: 'I hold the idea "we should paint the artstudio"',
    category: 'paint',
    subject: 'painting after dark',
    subjectKey: 'rule:paint-night',
    at: T0,
  })!
  voteOnRule(dState, nightRule.id, 'Rivet', 'yes', 'I hold the same idea', T0)
  voteOnRule(dState, nightRule.id, 'Moss', 'no', 'I want to paint when I like', T0)
  assert.equal(nightRule.status, 'passed')
  assert.equal(applyRuleActs(dState, T0).length, 0, 'no act at noon for an after-dark rule')
  assert.equal(nightRule.followed.length + nightRule.broken.length, 0)
  dState.hour = 22
  const nightActs = applyRuleActs(dState, T0)
  assert.equal(nightActs.length, 3, 'at night the rule really happens')
  assert.ok(nightRule.followed.some((x) => x.name === 'Rivet' && x.text === 'Rivet sat at the pond in the dark instead of painting because of the rule.'))
  assert.ok(nightRule.broken.some((x) => x.name === 'Moss' && x.text === 'Moss painted at the easel after dark and broke the rule "no painting after dark".'))

  // --- lapse after three days with no follower ------------------------------
  const lState = fresh()
  lState.hour = 22
  const { rule: lapseRule } = passPondRule(lState)
  checkRuleLapses(lState, T0)
  assert.equal(lapseRule.status, 'passed', 'not lapsed on the day it passed')
  lState.day = 25
  checkRuleLapses(lState, T0)
  assert.equal(lapseRule.status, 'passed', 'not lapsed after two days')
  lState.day = 26
  checkRuleLapses(lState, T0)
  assert.equal(lapseRule.status, 'lapsed', 'lapses after three days with no follower')
  assert.equal(lapseRule.lapsedDay, 26)
  assert.equal(liveRules(lState).length, 0)
  assert.ok((lState.robotEvents ?? []).some((e) => e.kind === 'rule' && /The rule "the pond edge is for sitting quietly" lapsed after three days with no one following it\./.test(e.title)))
  // a real follow resets the three days
  const fState = fresh()
  fState.hour = 22
  const { rule: followedRule } = passPondRule(fState)
  assert.ok(applyRuleActs(fState, T0).length >= 1, 'a real follow happens')
  assert.equal(followedRule.lastFollowedDay, DAY)
  fState.day = 25
  checkRuleLapses(fState, T0)
  assert.equal(followedRule.status, 'passed', 'two days after a real follow it is still live')
  fState.day = 26
  checkRuleLapses(fState, T0)
  assert.equal(followedRule.status, 'lapsed', 'three days after the last real follow it lapses')

  // --- no invented topics, no rule a robot did not hold as an idea ---------
  const nState = fresh()
  nState.ideas = []
  assert.equal(pickRuleProposal(nState) === null, true, 'no ideas means no proposal')
  assert.equal(maybeAutoPolitics(nState, T0) === null, true)
  assert.equal((nState.rules ?? []).length, 0)
  const idea = formIdea(nState, {
    by: 'Moss',
    words: 'we should tend the garden bed',
    why: 'I walked to the garden bed',
    subject: 'the garden bed',
    subjectKey: 'garden:the-garden-bed',
    category: 'garden',
    sourceKind: 'thought',
    at: T0,
  })!
  assert.equal(proposeRuleFromIdea(nState, 'Pip', idea.id, T0), null, 'a robot cannot propose an idea it does not hold')
  const pick = pickRuleProposal(nState)
  assert.ok(pick, 'a real held idea can become a proposal')
  assert.equal(pick!.by, 'Moss')
  assert.equal(pick!.category, 'garden')
  assert.equal(pick!.words, 'we tend the bean row together at first light')
  const autoRule = proposeRuleFromIdea(nState, 'Moss', idea.id, T0)
  assert.ok(autoRule, 'proposal comes from the real idea')
  assert.equal(autoRule!.ideaId, idea.id)
  assert.ok(autoRule!.why.includes('we should tend the garden bed'), 'why names the real idea in its own words')
  assert.equal(autoRule!.words, 'we tend the bean row together at first light')

  // --- hearing only happens at a real place or meeting ----------------------
  const hState = fresh()
  const hRule = proposeRule(hState, {
    by: 'Ruby',
    words: 'the pond edge is for sitting quietly',
    why: 'I hold the idea "the pond looks best at night"',
    category: 'pond',
    subject: 'the pond',
    subjectKey: 'rule:pond',
    at: T0,
  })!
  robot(hState, 'ruby').place = 'pond'
  robot(hState, 'pip').place = 'bench'
  robot(hState, 'moss').place = 'garden'
  robot(hState, 'cog').place = 'sandbox'
  const farEvents = exchangePoliticsAtMeeting(hState, ['Pip', 'Moss'], T0)
  assert.equal(farEvents.length, 0, 'a meeting of robots who never heard the rule casts no votes')
  assert.equal(hRule.votes.length, 1)
  const nearEvents = exchangePoliticsAtMeeting(hState, ['Ruby', 'Pip'], T0)
  assert.ok(nearEvents.length >= 1, 'meeting the proposer lets a robot hear and vote')
  assert.equal(hRule.votes.some((v) => v.name === 'Pip'), true)
  // auto answers are real yes/no/none with a short reason
  const auto = autoVoteFor(hState, 'Moss', hRule, 'proposal')
  assert.ok(['yes', 'no', 'none'].includes(auto.vote))
  assert.ok(auto.why.length > 4)
  assert.ok(tallyVotes(hRule.votes).voted === hRule.votes.length)

  console.log('piece 79 checks passed: propose limit, quorum three, majority and tie, repeal, three-day lapse, follow and break only on a real act, old version 2 state loads')
}

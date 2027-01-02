/**
 * Piece 79: the yard's own rules and votes.
 *
 * One open proposal at a time in the whole yard. Each robot that hears it gives
 * yes, no or no opinion with one short reason from its own real likes, ideas
 * and memory. Three votes make a quorum; a strict majority passes a rule and a
 * tie fails. A passed rule is real: a yes voter follows it in its own block and
 * a no voter may break it, but only when the act really happens. A rule can be
 * repealed by a second vote with the same quorum, and it lapses after three
 * days with no follower.
 *
 * No model call is made here. Every reason is built from real state only.
 */

import type {
  CreatureState,
  Custom,
  Idea,
  IdeaCategory,
  RobotEvent,
  Rule,
  RuleTally,
  RuleVote,
  RuleVoteValue,
} from '../../shared/types'
import { spotOf } from '../../shared/zoo'
import {
  canonicalName,
  categoryOfText,
  idOfName,
  likeThingOf,
  liveIdeas,
  neighbourOf,
  pushEvent,
  remember,
  setActor,
} from './ideas'

export const MIN_QUORUM = 3
export const RULE_LAPSE_DAYS = 3

const clean = (v: unknown, max = 200): string =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

const slug = (s: string): string =>
  clean(s, 60)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'rule'

const isoOf = (at: Date | string): string => (at instanceof Date ? at.toISOString() : new Date(at).toISOString())
const dayOf = (state: CreatureState): number => Number(state.day) || 0

const hash = (s: string): number => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function isNight(state: CreatureState): boolean {
  const hour = Number(state.hour)
  return Number.isFinite(hour) && (hour >= 19 || hour < 6)
}

function labelOf(placeKey: string): string {
  try {
    return spotOf(placeKey as Parameters<typeof spotOf>[0]).label
  } catch {
    return 'the yard'
  }
}

function placeKeyOf(state: CreatureState, name: string): string {
  const id = idOfName(state, name)
  if (id === 'rivet') return String(state.place ?? 'middle')
  return String(neighbourOf(state, name)?.place ?? state.place ?? 'middle')
}

/** All five robots in the yard, by their stored names. */
export function allRobotNames(state: CreatureState): string[] {
  const names = [clean(state.name || 'Rivet', 40) || 'Rivet']
  for (const id of ['cog', 'pip', 'moss', 'ruby'] as const) {
    const found = (state.neighbours ?? []).find((r) => r && r.id === id)
    names.push(found?.name || { cog: 'Cog', pip: 'Pip', moss: 'Moss', ruby: 'Ruby' }[id])
  }
  return names
}

/** Add the piece 79 fields with a safe default for a version 2 file. */
export function ensurePiece79(state: CreatureState, _now: Date = new Date()): boolean {
  let changed = false
  if (!(Number(state.version) >= 3)) {
    state.version = 3
    changed = true
  }
  if (!Array.isArray(state.rules)) {
    state.rules = []
    changed = true
  } else if (state.rules.some((r) => !r || typeof r !== 'object')) {
    state.rules = state.rules.filter((r) => r && typeof r === 'object')
    changed = true
  }
  for (const rule of state.rules ?? []) {
    if (!Array.isArray(rule.votes)) {
      rule.votes = []
      changed = true
    }
    if (!Array.isArray(rule.followed)) {
      rule.followed = []
      changed = true
    }
    if (!Array.isArray(rule.broken)) {
      rule.broken = []
      changed = true
    }
  }
  return changed
}

/* ------------------------------------------------------------------ voting ---- */

export function tallyVotes(votes: RuleVote[]): RuleTally {
  const t: RuleTally = { yes: 0, no: 0, none: 0, voted: 0 }
  for (const v of votes ?? []) {
    if (!v) continue
    if (v.vote === 'yes') t.yes += 1
    else if (v.vote === 'no') t.no += 1
    else t.none += 1
    t.voted += 1
  }
  return t
}

/** Three votes make a quorum. A strict majority of those who voted passes; a tie fails. */
export function tallyPasses(tally: RuleTally): boolean {
  return tally.voted >= MIN_QUORUM && tally.yes * 2 > tally.voted
}

export function openProposal(state: CreatureState): Rule | null {
  return (state.rules ?? []).find((r) => r && r.status === 'open') ?? null
}

export function openRepealRule(state: CreatureState): Rule | null {
  return (
    (state.rules ?? []).find((r) => r && r.status === 'passed' && r.repeal && !r.repeal.result) ?? null
  )
}

export type OpenPolitics = { kind: 'proposal'; rule: Rule } | { kind: 'repeal'; rule: Rule }

/** The yard allows one open proposal or repeal vote at a time. */
export function openPolitics(state: CreatureState): OpenPolitics | null {
  const p = openProposal(state)
  if (p) return { kind: 'proposal', rule: p }
  const r = openRepealRule(state)
  if (r) return { kind: 'repeal', rule: r }
  return null
}

export function liveRules(state: CreatureState): Rule[] {
  return (state.rules ?? []).filter((r) => r && r.status === 'passed')
}

function castVoteInternal(
  state: CreatureState,
  rule: Rule,
  nameRaw: string,
  vote: RuleVoteValue,
  whyRaw: string,
  at: Date | string,
  mode: 'proposal' | 'repeal',
): VoteResult {
  const name = canonicalName(state, nameRaw)
  const why = clean(whyRaw, 160).replace(/[.!?]+$/, '')
  if (!name || !why) return { ok: false, decided: null, why: 'a vote needs a robot and a reason' }
  if (vote !== 'yes' && vote !== 'no' && vote !== 'none') return { ok: false, decided: null, why: 'unknown vote' }
  if (mode === 'proposal' && rule.status !== 'open') {
    return { ok: false, decided: null, why: 'the vote on this rule is closed' }
  }
  if (mode === 'repeal' && (rule.status !== 'passed' || !rule.repeal || rule.repeal.result)) {
    return { ok: false, decided: null, why: 'there is no open repeal vote on this rule' }
  }
  const target = mode === 'proposal' ? rule.votes : rule.repeal!.votes
  if (target.some((v) => v && v.name === name)) {
    return { ok: false, decided: null, why: `${name} has already voted` }
  }
  const iso = isoOf(at)
  const day = dayOf(state)
  target.push({ name, vote, why, at: iso })
  const placeKey = placeKeyOf(state, name)
  const placeLabel = labelOf(placeKey)
  if (mode === 'proposal') {
    remember(state, name, iso, `I voted ${vote} on the rule "${rule.words}": ${why}`)
    pushEvent(
      state,
      'rule',
      `${name} voted ${vote} on "${rule.words}": "${why}".`,
      [name, rule.by],
      iso,
      placeKey,
      placeLabel,
    )
  } else {
    remember(state, name, iso, `I voted ${vote} on the repeal of "${rule.words}": ${why}`)
    pushEvent(
      state,
      'rule',
      `${name} voted ${vote} on repealing "${rule.words}": "${why}".`,
      [name, rule.repeal!.by],
      iso,
      placeKey,
      placeLabel,
    )
  }

  if (target.length < MIN_QUORUM) return { ok: true, decided: null, why: '' }
  const tally = tallyVotes(target)
  const passed = tallyPasses(tally)
  if (mode === 'proposal') {
    rule.tally = tally
    rule.decidedAt = iso
    rule.decidedDay = day
    if (passed) {
      rule.status = 'passed'
      rule.passedDay = day
    } else {
      rule.status = 'failed'
    }
    const resultLine = passed
      ? `The rule "${rule.words}" passed with ${tally.yes} yes, ${tally.no} no and ${tally.none} no opinion.`
      : `The rule "${rule.words}" failed with ${tally.yes} yes, ${tally.no} no and ${tally.none} no opinion.`
    remember(state, rule.by, iso, resultLine)
    pushEvent(state, 'rule', resultLine, [rule.by, ...target.map((v) => v.name)], iso, placeKey, placeLabel)
    return { ok: true, decided: passed ? 'passed' : 'failed', why: '' }
  }
  const repeal = rule.repeal!
  repeal.tally = tally
  repeal.result = passed ? 'passed' : 'failed'
  repeal.decidedAt = iso
  repeal.decidedDay = day
  const resultLine = passed
    ? `The yard repealed the rule "${rule.words}" with ${tally.yes} yes, ${tally.no} no and ${tally.none} no opinion.`
    : `The vote to repeal the rule "${rule.words}" failed with ${tally.yes} yes, ${tally.no} no and ${tally.none} no opinion.`
  if (passed) {
    rule.status = 'repealed'
    rule.repealedDay = day
  }
  remember(state, repeal.by, iso, resultLine)
  pushEvent(state, 'rule', resultLine, [repeal.by, ...target.map((v) => v.name)], iso, placeKey, placeLabel)
  return { ok: true, decided: passed ? 'repealed' : 'failed', why: '' }
}

export type VoteResult = {
  ok: boolean
  decided: 'passed' | 'failed' | 'repealed' | null
  why: string
}

/* ---------------------------------------------------------------- propose ---- */

function firstFreeWords(category: IdeaCategory): { subject: string; subjectKey: string; words: string } {
  switch (category) {
    case 'pond':
      return { subject: 'the pond', subjectKey: 'rule:pond', words: 'the pond edge is for sitting quietly' }
    case 'paint':
      return { subject: 'painting after dark', subjectKey: 'rule:paint-night', words: 'no painting after dark' }
    case 'garden':
      return { subject: 'the bean row', subjectKey: 'rule:garden', words: 'we tend the bean row together at first light' }
    case 'greenhouse':
      return { subject: 'the greenhouse', subjectKey: 'rule:greenhouse', words: 'we look after the greenhouse together' }
    case 'sandbox':
      return { subject: 'the sandbox', subjectKey: 'rule:sandbox', words: 'we keep the sandbox for digging together' }
    default:
      return { subject: 'the bench', subjectKey: 'rule:bench', words: 'the bench is for sitting and watching quietly' }
  }
}

export type ProposeRuleArgs = {
  by: string
  words: string
  why: string
  category?: IdeaCategory
  subject?: string
  subjectKey?: string
  ideaId?: string
  customId?: string
  at?: Date | string
}

/** Put one rule in a robot's own words. Refused when any proposal or repeal is open. */
export function proposeRule(state: CreatureState, args: ProposeRuleArgs): Rule | null {
  ensurePiece79(state)
  if (openPolitics(state)) return null
  const by = canonicalName(state, args.by)
  const words = clean(args.words, 120).replace(/[.!?]+$/, '')
  const why = clean(args.why, 200).replace(/[.!?]+$/, '')
  if (!by || !words || !why) return null
  const at = args.at ? isoOf(args.at) : new Date().toISOString()
  const day = dayOf(state)
  const category = args.category ?? categoryOfText(words) ?? 'paint'
  const fallback = firstFreeWords(category)
  const subject = clean(args.subject, 80) || fallback.subject
  const subjectKey = clean(args.subjectKey, 100) || fallback.subjectKey
  let id = `rule-${Date.parse(at)}-${slug(by)}-${slug(subjectKey)}`
  let n = 1
  while ((state.rules ?? []).some((r) => r && r.id === id)) id = `rule-${Date.parse(at)}-${slug(by)}-${slug(subjectKey)}-${++n}`
  const rule: Rule = {
    id,
    at,
    day,
    by,
    words,
    why,
    subjectKey,
    subject,
    category,
    ...(args.ideaId ? { ideaId: args.ideaId } : {}),
    ...(args.customId ? { customId: args.customId } : {}),
    status: 'open',
    votes: [],
    followed: [],
    broken: [],
  }
  state.rules = [...(state.rules ?? []), rule].slice(-40)
  const placeKey = placeKeyOf(state, by)
  remember(state, by, at, `I proposed a rule for the yard: "${words}" because ${why}`)
  pushEvent(
    state,
    'rule',
    `${by} proposed a rule for the yard: "${words}".`,
    [by],
    at,
    placeKey,
    labelOf(placeKey),
    [{ who: by, text: why }],
  )
  // The proposer hears its own rule and answers first.
  castVoteInternal(state, rule, by, 'yes', `I proposed it because ${why}`, at, 'proposal')
  return rule
}

/** A rule can only come from a real idea the robot already holds in its own words. */
export function proposeRuleFromIdea(
  state: CreatureState,
  byName: string,
  ideaId: string,
  at: Date | string = new Date(),
): Rule | null {
  ensurePiece79(state)
  const by = canonicalName(state, byName)
  const idea = liveIdeas(state).find((i) => i && i.id === ideaId && i.holders.some((h) => h.name === by))
  if (!idea) return null
  const topic = firstFreeWords(idea.category)
  return proposeRule(state, {
    by,
    words: topic.words,
    why: `I hold the idea "${idea.words}"`,
    category: idea.category,
    subject: topic.subject,
    subjectKey: topic.subjectKey,
    ideaId: idea.id,
    at,
  })
}

/** A robot or any robot who has heard the rule can give its real answer. */
export function voteOnRule(
  state: CreatureState,
  ruleId: string,
  name: string,
  vote: RuleVoteValue,
  why: string,
  at: Date | string = new Date(),
): VoteResult {
  ensurePiece79(state)
  const rule = (state.rules ?? []).find((r) => r && r.id === ruleId)
  if (!rule) return { ok: false, decided: null, why: 'there is no such rule' }
  return castVoteInternal(state, rule, name, vote, why, at, 'proposal')
}

/* --------------------------------------------------------------- auto votes ---- */

function supportReason(state: CreatureState, name: string, rule: Rule, matching: Idea | undefined): string {
  if (matching) return `I hold the idea "${matching.words}"`
  const like = likeThingOf(state, name)
  const likeKey = slug(like)
  if (likeKey && (rule.category === 'pond' && /pond/.test(likeKey) || rule.category === 'garden' && /garden|bean/.test(likeKey) || rule.category === 'greenhouse' && /greenhouse/.test(likeKey) || rule.category === 'sandbox' && /sandbox/.test(likeKey) || rule.category === 'bench' && /bench|street/.test(likeKey))) {
    return `I like ${like}; this rule fits that`
  }
  if (rule.category === 'paint') return 'I want to keep painting together'
  return 'I think it is worth trying'
}

function noReason(state: CreatureState, name: string, rule: Rule, held: Idea | undefined): string {
  if (rule.category === 'paint') return 'I want to paint when I like'
  if (held && held.category !== rule.category) return `I would rather stick with my idea "${held.words}"`
  return `I would rather keep to ${likeThingOf(state, name)}`
}

/** A real answer from a robot's own likes, idea and place. No model call. */
export function autoVoteFor(
  state: CreatureState,
  nameRaw: string,
  rule: Rule,
  mode: 'proposal' | 'repeal' = 'proposal',
): { vote: RuleVoteValue; why: string } {
  const name = canonicalName(state, nameRaw)
  const id = idOfName(state, name)
  const initiator = mode === 'proposal' ? rule.by : rule.repeal?.by ?? rule.by
  if (name === initiator) {
    return {
      vote: 'yes',
      why:
        mode === 'proposal'
          ? `I proposed it because ${rule.why}`
          : `I want to change it because ${rule.repeal?.why || rule.why}`,
    }
  }
  const held = liveIdeas(state).find((i) => i && i.holders.some((h) => h.name === name))
  const matching = held && (held.category === rule.category || held.subjectKey === rule.subjectKey) ? held : undefined
  const placeKey = placeKeyOf(state, name)
  const placeCategory: IdeaCategory | null =
    /garden/.test(placeKey) ? 'garden'
      : /greenhouse/.test(placeKey) ? 'greenhouse'
        : /sandbox/.test(placeKey) ? 'sandbox'
          : /pond/.test(placeKey) ? 'pond'
            : /bench|street/.test(placeKey) ? 'bench'
              : null
  const placeMatches = placeCategory === rule.category
  // A repeal vote looks at the rule again; a robot that voted no wants it gone.
  if (mode === 'repeal') {
    const first = rule.votes.find((v) => v && v.name === name)
    if (first?.vote === 'no') return { vote: 'yes', why: 'I voted no before and I still think it is wrong' }
    if (first?.vote === 'yes') return { vote: 'no', why: `I still think "${rule.words}" is right` }
  }
  const h = hash(`${id}:${rule.subjectKey}:${mode}:${rule.by}`) % 10
  let vote: RuleVoteValue
  if (matching || placeMatches) vote = 'yes'
  else if (h < 3) vote = 'yes'
  else if (h < 7) vote = 'no'
  else vote = 'none'
  if (vote === 'yes' && placeMatches && !matching) {
    return { vote, why: `I am at ${labelOf(placeKey)} now; this rule fits that` }
  }
  if (vote === 'yes') return { vote, why: supportReason(state, name, rule, matching) }
  if (vote === 'no') return { vote, why: noReason(state, name, rule, held) }
  return { vote: 'none', why: `I have no strong view about ${rule.subject}` }
}

/** Robots sharing the proposer's place hear the rule and answer. */
export function hearRuleAtPlace(
  state: CreatureState,
  ruleId: string,
  placeKey: string,
  at: Date | string = new Date(),
): RobotEvent[] {
  ensurePiece79(state)
  const before = (state.robotEvents ?? []).length
  for (const name of allRobotNames(state)) {
    const open = openPolitics(state)
    if (!open || open.rule.id !== ruleId) break
    const mode = open.kind
    if (placeKeyOf(state, name) !== placeKey) continue
    const rule = open.rule
    const target = mode === 'proposal' ? rule.votes : rule.repeal?.votes ?? []
    if (target.some((v) => v && v.name === name)) continue
    const ans = autoVoteFor(state, name, rule, mode)
    castVoteInternal(state, rule, name, ans.vote, ans.why, at, mode)
  }
  return (state.robotEvents ?? []).slice(before)
}

/**
 * At a real meeting, robots who meet someone who knows the open rule or repeal
 * hear it and answer. Robots who never meet it do not vote.
 */
export function exchangePoliticsAtMeeting(
  state: CreatureState,
  namesRaw: string[],
  at: Date | string = new Date(),
): RobotEvent[] {
  ensurePiece79(state)
  const open = openPolitics(state)
  if (!open) return []
  const names = namesRaw.map((n) => canonicalName(state, n)).filter(Boolean)
  if (names.length < 2) return []
  const rule = open.rule
  const mode = open.kind
  const target = mode === 'proposal' ? rule.votes : rule.repeal?.votes ?? []
  const initiator = mode === 'proposal' ? rule.by : rule.repeal?.by ?? rule.by
  const knows = names.some((n) => n === initiator || target.some((v) => v && v.name === n))
  if (!knows) return []
  const before = (state.robotEvents ?? []).length
  for (const name of names) {
    const now = openPolitics(state)
    if (!now || now.rule.id !== rule.id) break
    const list = now.kind === 'proposal' ? now.rule.votes : now.rule.repeal?.votes ?? []
    if (list.some((v) => v && v.name === name)) continue
    const ans = autoVoteFor(state, name, now.rule, now.kind)
    castVoteInternal(state, now.rule, name, ans.vote, ans.why, at, now.kind)
  }
  return (state.robotEvents ?? []).slice(before)
}

/* ---------------------------------------------------------------- repeal ---- */

export function proposeRepeal(
  state: CreatureState,
  opts: { ruleId: string; by: string; why: string; at?: Date | string },
): Rule | null {
  ensurePiece79(state)
  if (openPolitics(state)) return null
  const rule = (state.rules ?? []).find((r) => r && r.id === opts.ruleId)
  if (!rule || rule.status !== 'passed') return null
  const by = canonicalName(state, opts.by)
  const why = clean(opts.why, 200).replace(/[.!?]+$/, '')
  if (!by || !why) return null
  const at = opts.at ? isoOf(opts.at) : new Date().toISOString()
  rule.repeal = { at, day: dayOf(state), by, why, votes: [] }
  const placeKey = placeKeyOf(state, by)
  remember(state, by, at, `I proposed to repeal the rule "${rule.words}": ${why}`)
  pushEvent(
    state,
    'rule',
    `${by} proposed to repeal the rule "${rule.words}": "${why}".`,
    [by],
    at,
    placeKey,
    labelOf(placeKey),
  )
  castVoteInternal(state, rule, by, 'yes', `I proposed this repeal because ${why}`, at, 'repeal')
  return rule
}

export function voteOnRepeal(
  state: CreatureState,
  ruleId: string,
  name: string,
  vote: RuleVoteValue,
  why: string,
  at: Date | string = new Date(),
): VoteResult {
  ensurePiece79(state)
  const rule = (state.rules ?? []).find((r) => r && r.id === ruleId)
  if (!rule) return { ok: false, decided: null, why: 'there is no such rule' }
  return castVoteInternal(state, rule, name, vote, why, at, 'repeal')
}

/* ---------------------------------------------------------------- lapse ---- */

/** A passed rule lapses when no one has followed it for three days. */
export function checkRuleLapses(state: CreatureState, at: Date | string = new Date()): Rule[] {
  ensurePiece79(state)
  const day = dayOf(state)
  const iso = isoOf(at)
  const lapsed: Rule[] = []
  for (const rule of state.rules ?? []) {
    if (!rule || rule.status !== 'passed') continue
    const base = Number.isFinite(rule.lastFollowedDay)
      ? Number(rule.lastFollowedDay)
      : Number.isFinite(rule.passedDay)
        ? Number(rule.passedDay)
        : Number(rule.day)
    if (day - base < RULE_LAPSE_DAYS) continue
    rule.status = 'lapsed'
    rule.lapsedDay = day
    rule.lapsedAt = iso
    const line = `The rule "${rule.words}" lapsed after three days with no one following it.`
    remember(state, rule.by, iso, line)
    const placeKey = placeKeyOf(state, rule.by)
    pushEvent(state, 'rule', line, [rule.by], iso, placeKey, labelOf(placeKey))
    lapsed.push(rule)
  }
  return lapsed
}

/* --------------------------------------------------------- obey and break ---- */

function ruleTiming(rule: Rule): 'night' | 'first-light' | 'any' {
  const words = `${rule.words} ${rule.subject}`.toLowerCase()
  if (/after dark|\bat night\b|in the dark|\bdark\b/.test(words)) return 'night'
  if (/first light/.test(words)) return 'first-light'
  return 'any'
}

export function ruleActiveNow(state: CreatureState, rule: Rule): boolean {
  const hour = Number(state.hour)
  const timing = ruleTiming(rule)
  if (timing === 'night') return isNight(state)
  if (timing === 'first-light') return Number.isFinite(hour) && hour >= 5 && hour < 9
  return true
}

type RuleActPlan = { place: string; activity: string; text: string }

function followPlan(state: CreatureState, rule: Rule, name: string): RuleActPlan {
  const night = isNight(state)
  switch (rule.category) {
    case 'pond': {
      const what = night ? 'in the dark' : 'quietly'
      return {
        place: 'pond',
        activity: `sitting at the pond ${what}`,
        text: `${name} sat at the pond ${what} because of the rule.`,
      }
    }
    case 'paint':
      return {
        place: 'pond',
        activity: 'sitting at the pond in the dark instead of painting',
        text: `${name} sat at the pond in the dark instead of painting because of the rule.`,
      }
    case 'garden':
      return {
        place: 'garden',
        activity: 'tending the bean row at first light',
        text: `${name} tended the bean row at first light because of the rule.`,
      }
    case 'greenhouse':
      return {
        place: 'greenhouse',
        activity: 'tending the pots in the greenhouse',
        text: `${name} tended the pots in the greenhouse because of the rule.`,
      }
    case 'sandbox':
      return {
        place: 'sandbox',
        activity: 'digging at the sandbox mound',
        text: `${name} dug at the sandbox mound because of the rule.`,
      }
    default:
      return {
        place: 'bench',
        activity: 'sitting on the bench and watching',
        text: `${name} sat on the bench and watched because of the rule.`,
      }
  }
}

function breakPlan(state: CreatureState, rule: Rule, name: string): RuleActPlan {
  const night = isNight(state)
  switch (rule.category) {
    case 'pond':
      return {
        place: 'artstudio',
        activity: night ? 'painting at the easel after dark' : 'painting at the easel',
        text: `${name} painted at the easel${night ? ' after dark' : ''} and broke the rule "${rule.words}".`,
      }
    case 'paint':
      return {
        place: 'artstudio',
        activity: 'painting at the easel after dark',
        text: `${name} painted at the easel after dark and broke the rule "${rule.words}".`,
      }
    case 'garden':
      return {
        place: 'pond',
        activity: 'sitting by the pond instead of tending the bean row',
        text: `${name} sat by the pond instead of tending the bean row and broke the rule "${rule.words}".`,
      }
    case 'greenhouse':
      return {
        place: 'artstudio',
        activity: 'painting at the easel instead of looking after the greenhouse',
        text: `${name} painted at the easel instead of looking after the greenhouse and broke the rule "${rule.words}".`,
      }
    case 'sandbox':
      return {
        place: 'artstudio',
        activity: 'painting at the easel instead of digging in the sandbox',
        text: `${name} painted at the easel instead of digging in the sandbox and broke the rule "${rule.words}".`,
      }
    default:
      return {
        place: 'artstudio',
        activity: 'painting at the easel instead of sitting on the bench',
        text: `${name} painted at the easel instead of sitting on the bench and broke the rule "${rule.words}".`,
      }
  }
}

/* ----------------------------------------------- piece 89: real rule acts ---- */

const RULE_ACTION_STEM: Record<string, string> = {
  painting: 'paint', paint: 'paint', painted: 'paint', paints: 'paint',
  sitting: 'sit', sit: 'sit', sat: 'sit', sits: 'sit',
  digging: 'dig', dig: 'dig', dug: 'dig', digs: 'dig',
  tending: 'tend', tend: 'tend', tended: 'tend', tends: 'tend',
  walking: 'walk', walk: 'walk', walked: 'walk', walks: 'walk',
  talking: 'talk', talk: 'talk', talked: 'talk', talks: 'talk',
  checking: 'check', check: 'check', checked: 'check', checks: 'check',
  looking: 'look', look: 'look', looked: 'look', looks: 'look',
  examine: 'look', examining: 'look', write: 'write', writing: 'write', wrote: 'write',
  read: 'read', reading: 'read', tidy: 'tidy', tidying: 'tidy',
}

const RULE_PAST: Record<string, string> = {
  paint: 'painted', sit: 'sat', dig: 'dug', tend: 'tended', walk: 'walked',
  talk: 'talked', check: 'checked', look: 'looked', write: 'wrote', read: 'read', tidy: 'tidied',
}

const normalizeRuleAction = (raw: string): string => {
  const key = String(raw ?? '').trim().toLowerCase()
  return RULE_ACTION_STEM[key] ?? key
}

/** The real action a passed rule forbids, e.g. "no painting after dark" -> paint. */
export function ruleForbiddenAction(rule: Rule | null | undefined): string | null {
  if (!rule || rule.status !== 'passed') return null
  const words = clean(rule.words, 200).toLowerCase()
  const forbids = /\bno\b|\bmust not\b|\bforbid|\bnever\b|\bnot allowed\b/.test(words)
  if (!forbids) return null
  const match = words.match(/\b(?:no|never|must not|forbid(?:s|den)?|not allowed)\s+(?:more\s+)?(painting|paint|sitting|sit|digging|dig|tending|tend|walking|walk|talking|talk|checking|check|looking|look|writing|write|reading|read)\b/)
  if (match) return normalizeRuleAction(match[1])
  const byCategory: Record<string, string> = { paint: 'paint', pond: 'sit', garden: 'tend', greenhouse: 'tend', sandbox: 'dig', bench: 'sit' }
  return byCategory[String(rule.category ?? '')] ?? null
}

function ruleSubjectPlace(rule: Rule): string {
  const byCategory: Record<string, string> = { paint: 'artstudio', pond: 'pond', garden: 'garden', greenhouse: 'greenhouse', sandbox: 'sandbox', bench: 'bench' }
  return byCategory[String(rule.category ?? '')] ?? ''
}

function sameRulePlace(rule: Rule, place: string): boolean {
  const want = ruleSubjectPlace(rule)
  if (!want) return false
  if (want === 'artstudio') return place === 'artstudio' || place === 'studio'
  return place === want
}

function plainRealActReason(textRaw: string, action: string, place: string): string {
  const text = clean(textRaw, 220).replace(/^You\s+/i, '')
  const first = text.split(/(?<=[.!?])\s+/)[0] || text
  const reason = first.replace(/[.!?]+$/, '').trim()
  if (reason && reason.length >= 4 && !/^(did|done|nothing)$/i.test(reason)) return reason
  const label = labelOf(place)
  return `${RULE_PAST[action] ?? action} at ${label}`
}

export type RealRuleAct = {
  /** real robot name */
  name: string
  /** real action name, e.g. paint, look, walk, check */
  action: string
  place: string
  at: Date | string
  /** the real act's plain message or title */
  text: string
  /** real subject of a painting, when there is one */
  subject?: string
}

/**
 * Piece 89: hook a real act into every passed rule that is active now.
 * A forbidden act is recorded as broken with its real reason. A real different
 * act is recorded as followed, once per robot a day, when that robot voted yes
 * or is at the place where the forbidden thing would happen. No timer, no
 * synthetic movement: the caller has already done the real act.
 */
export function recordRuleConsequenceForRealAct(state: CreatureState, input: RealRuleAct): RobotEvent[] {
  ensurePiece79(state)
  const iso = isoOf(input.at)
  const day = dayOf(state)
  const name = canonicalName(state, input.name)
  if (!name) return []
  const action = normalizeRuleAction(input.action)
  const place = String(input.place ?? 'middle')
  const events: RobotEvent[] = []
  for (const rule of state.rules ?? []) {
    if (!rule || rule.status !== 'passed' || !ruleActiveNow(state, rule)) continue
    const forbidden = ruleForbiddenAction(rule)
    if (!forbidden) continue
    const timing = ruleTiming(rule) === 'night' ? ' after dark' : ruleTiming(rule) === 'first-light' ? ' at first light' : ''
    const label = labelOf(place)
    if (action === forbidden) {
      const subject = clean(input.subject, 80)
      const realReason =
        action === 'paint'
          ? subject
            ? `painted "${subject}" at ${label}${timing}`
            : `painted at ${label}${timing}`
          : `${RULE_PAST[action] ?? action} at ${label}${timing}: ${plainRealActReason(input.text, action, place)}`
      const text = `${name} broke the rule "${rule.words}": ${realReason}.`
      const act = { at: iso, day, name, text, place, reason: realReason, action }
      rule.broken.push(act)
      if (rule.broken.length > 60) rule.broken.splice(0, rule.broken.length - 60)
      remember(state, name, iso, text)
      events.push(pushEvent(state, 'rule', text, [name], iso, place, label))
      continue
    }
    const votedYes = (rule.votes ?? []).some((v) => v && v.vote === 'yes' && canonicalName(state, v.name) === name)
    if (!votedYes && !sameRulePlace(rule, place)) continue
    if (rule.followed.some((x) => x && x.day === day && x.name === name)) continue
    const real = plainRealActReason(input.text, action, place)
    const realReason = `did not ${forbidden}${timing}; instead ${real}`
    const text = `${name} followed the rule "${rule.words}": ${realReason}.`
    const act = { at: iso, day, name, text, place, reason: realReason, action }
    rule.followed.push(act)
    if (rule.followed.length > 60) rule.followed.splice(0, rule.followed.length - 60)
    rule.lastFollowedDay = Math.max(Number(rule.lastFollowedDay ?? 0), day)
    remember(state, name, iso, text)
    events.push(pushEvent(state, 'rule', text, [name], iso, place, label))
  }
  return events
}

export type ApplyRuleActsOptions = {
  isBusy?: (name: string) => boolean
  onAct?: (name: string) => void
}

/**
 * A passed rule is real: yes voters follow it and no voters may break it.
 * Nothing is recorded unless the robot's place and activity were really changed.
 */
export function applyRuleActs(
  state: CreatureState,
  at: Date | string = new Date(),
  opts: ApplyRuleActsOptions = {},
): RobotEvent[] {
  ensurePiece79(state)
  const iso = isoOf(at)
  const day = dayOf(state)
  const events: RobotEvent[] = []
  const actedThisBlock = new Set<string>()
  for (const rule of state.rules ?? []) {
    if (!rule || rule.status !== 'passed' || !ruleActiveNow(state, rule)) continue
    for (const vote of rule.votes ?? []) {
      if (!vote || (vote.vote !== 'yes' && vote.vote !== 'no')) continue
      const name = canonicalName(state, vote.name)
      if (!name || actedThisBlock.has(name)) continue
      if (opts.isBusy?.(name)) continue
      const already =
        vote.vote === 'yes'
          ? rule.followed.some((x) => x && x.day === day && x.name === name)
          : rule.broken.some((x) => x && x.day === day && x.name === name)
      if (already) continue
      const plan = vote.vote === 'yes' ? followPlan(state, rule, name) : breakPlan(state, rule, name)
      const placeKey = plan.place
      // The real act happens first: the robot actually goes there and does it.
      setActor(state, name, iso, {
        place: placeKey,
        activity: plan.activity,
        lastAction: 'rule',
        lastResult: plan.text,
        thought: plan.text,
      })
      const placeLabel = labelOf(placeKey)
      if (vote.vote === 'yes') {
        const act = { at: iso, day, name, text: plan.text, place: placeKey }
        rule.followed.push(act)
        if (rule.followed.length > 60) rule.followed.splice(0, rule.followed.length - 60)
        rule.lastFollowedDay = Math.max(Number(rule.lastFollowedDay ?? 0), day)
      } else {
        const act = { at: iso, day, name, text: plan.text, place: placeKey }
        rule.broken.push(act)
        if (rule.broken.length > 60) rule.broken.splice(0, rule.broken.length - 60)
      }
      remember(state, name, iso, plan.text)
      const event = pushEvent(state, 'rule', plan.text, [name], iso, placeKey, placeLabel)
      events.push(event)
      actedThisBlock.add(name)
      opts.onAct?.(name)
    }
  }
  return events
}

/* ---------------------------------------------------------- auto proposal ---- */

const NIGHT_TOPICS: IdeaCategory[] = ['pond', 'garden', 'paint', 'greenhouse', 'sandbox', 'bench']
const DAY_TOPICS: IdeaCategory[] = ['garden', 'greenhouse', 'sandbox', 'bench', 'pond', 'paint']
const ROBOT_PROPOSER_ORDER = ['pip', 'moss', 'ruby', 'cog', 'rivet'] as const

export type ProposalPick = {
  by: string
  idea?: Idea
  custom?: Custom
  category: IdeaCategory
  subject: string
  subjectKey: string
  words: string
}

/** Pick one real idea a free robot holds for a new rule, never a topic outside its ideas. */
export function pickRuleProposal(state: CreatureState, isBusy?: (name: string) => boolean): ProposalPick | null {
  ensurePiece79(state)
  if (openPolitics(state)) return null
  const used = new Set((state.rules ?? []).map((r) => r && r.subjectKey))
  const topics = isNight(state) ? NIGHT_TOPICS : DAY_TOPICS
  // Piece 80: a live custom a circle really does can feed a new rule proposal.
  const liveCustoms = (state.customs ?? []).filter((c) => c && c.status === 'live')
  for (const category of topics) {
    const topic = firstFreeWords(category)
    if (used.has(topic.subjectKey)) continue
    for (const custom of liveCustoms) {
      if (!custom || custom.category !== category) continue
      const circle = (state.circles ?? []).find((c) => c && c.id === custom.circleId && c.status === 'live')
      if (!circle) continue
      const by =
        ROBOT_PROPOSER_ORDER.map((id) => canonicalName(state, id)).find(
          (n) => n && circle.members.includes(n) && custom.members.includes(n) && !isBusy?.(n),
        ) ??
        ROBOT_PROPOSER_ORDER.map((id) => canonicalName(state, id)).find(
          (n) => n && circle.members.includes(n) && !isBusy?.(n),
        )
      if (!by) continue
      return { by, custom, category, subject: topic.subject, subjectKey: topic.subjectKey, words: topic.words }
    }
    for (const id of ROBOT_PROPOSER_ORDER) {
      const by = canonicalName(state, id)
      if (!by || isBusy?.(by)) continue
      const ideas = liveIdeas(state).filter(
        (i) => i && i.category === category && i.holders.some((h) => h && h.name === by),
      )
      for (const idea of ideas) {
        if (used.has(idea.subjectKey)) continue
        const topic = firstFreeWords(category)
        if (used.has(topic.subjectKey)) continue
        return { by, idea, category, subject: topic.subject, subjectKey: topic.subjectKey, words: topic.words }
      }
    }
  }
  return null
}

/**
 * The automatic part of one yard block: at most one new proposal or repeal a
 * day, only when no other proposal or repeal is open, and only from real ideas
 * or real votes. Returns the proposal event, if one happened.
 */
export function maybeAutoPolitics(
  state: CreatureState,
  now: Date = new Date(),
  isBusy?: (name: string) => boolean,
  onAct?: (name: string) => void,
): RobotEvent | null {
  ensurePiece79(state)
  const day = dayOf(state)
  if (openPolitics(state)) return null

  // Repeal first: once a passed rule has been live for a day, a real no voter
  // may ask the yard to vote on it again. If that voter is busy this block, the
  // repeal waits; no other proposal jumps ahead of it.
  const repealTarget = (state.rules ?? []).find(
    (r) =>
      r &&
      r.status === 'passed' &&
      Number(r.passedDay ?? r.day) <= day - 1 &&
      r.votes.some((v) => v && v.vote === 'no'),
  )
  if (repealTarget) {
    // Do not ask the same repeal question twice on one day.
    if (repealTarget.repeal && Number(repealTarget.repeal.day) === day) return null
    const noVoter = repealTarget.votes.find((v) => v && v.vote === 'no' && !isBusy?.(canonicalName(state, v.name)))
    if (!noVoter) return null
    const by = canonicalName(state, noVoter.name)
    const before = (state.robotEvents ?? []).length
    const rule = proposeRepeal(state, {
      ruleId: repealTarget.id,
      by,
      why: 'I voted no before and I still think it is wrong',
      at: now,
    })
    if (!rule) return null
    const event = (state.robotEvents ?? []).slice(before)[0] ?? null
    onAct?.(by)
    hearRuleAtPlace(state, rule.id, placeKeyOf(state, by), now)
    return event
  }

  // One new rule proposal a day. Only from a real idea a free robot holds.
  if ((state.rules ?? []).some((r) => r && r.day === day)) return null

  const pick = pickRuleProposal(state, isBusy)
  if (!pick) return null
  const before = (state.robotEvents ?? []).length
  const rule = pick.custom
    ? proposeRule(state, {
        by: pick.by,
        words: pick.words,
        why: `we do "${pick.custom.words}" together`,
        category: pick.category,
        subject: pick.subject,
        subjectKey: pick.subjectKey,
        customId: pick.custom.id,
        at: now,
      })
    : pick.idea
      ? proposeRuleFromIdea(state, pick.by, pick.idea.id, now)
      : null
  if (!rule) return null
  const event = (state.robotEvents ?? []).slice(before)[0] ?? null
  onAct?.(pick.by)
  hearRuleAtPlace(state, rule.id, placeKeyOf(state, pick.by), now)
  return event
}

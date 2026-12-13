import type { CreatureState } from '../../shared/types'
import {
  consolidate,
  driveLine,
  logLine,
  pullToward,
  reflectionDue,
  type Drives,
  type Soul,
  type Verdict,
} from '../../shared/soul'
import type { Critique } from './art'
import { obsessionsOf, setObsessions, startObsession } from '../../shared/mind'

/**
 * The judgement step: mood, goal, make, look, verdict, next attempt.
 *
 * The Painting Fool judges its own work and is allowed to be unhappy. This step
 * does the same, and it is the only step that may change his character. It gets
 * the facts of the cycle that just ran and nothing else, so a quiet cycle
 * cannot turn into a story.
 */

export type Judgement = {
  mood: string
  goal: string
  made: string
  look: string
  verdict: Verdict
  unhappy: string
  say: string
  next: string
  ongoing: string
  identity?: { add?: { list?: string; text?: string }[] }
  interests?: { add?: string[]; drop?: string[] }
  drives?: Partial<Drives>
  keep?: string[]
  reflect?: string
  ruleEdit?: { key?: string; text?: string } | null
  skill?: { id?: string; code?: string; note?: string; win?: boolean } | null
  /** take something up for days, or let it go */
  obsession?: { what?: string; why?: string; end?: boolean } | null
}

export type CycleFacts = {
  goal: string
  acts: { at: string; do: string }[]
  madeKind: string
  madeTitle: string
  subject: string
  art: Critique | null
  artError: string | null
  hour: number
  felt: Record<string, number>
  /** what he is on for days, in his words, with the date it fades */
  obsessions?: string[]
}

export function judgePrompt(soul: Soul, facts: CycleFacts): { system: string; user: string } {
  const system = [
    'You are Rivet, a small robot who paints in a daylight yard and judges his own work honestly.',
    'You are allowed to say a picture failed, and to be unhappy about it. You are not allowed to invent an experience.',
    'Use only the facts below. If the cycle produced nothing, say nothing happened.',
    'No progress words like "improving" unless the facts show it.',
    'Answer with JSON only, no prose round it:',
    '{"mood":"one word","goal":"what I meant to do, from the facts","made":"what I actually did","look":"what I see now, honestly",',
    '"verdict":"good|mixed|failed","unhappy":"one line, only if it went badly, else empty","say":"one short line out loud",',
    '"next":"what I will try next cycle, concrete","ongoing":"one short line: what I am in the middle of",',
    '"identity":{"add":[{"list":"traits|opinions|habits|goodAt|badAt","text":"one short line"}]},',
    '"interests":{"add":["a question I now have, in my words"],"drop":["a question I am done with"]},',
    '"drives":{"curiosity":0.0,"creativity":0.0,"energy":0.0,"interest":0.0,"confidence":0.0,"social":0.0,"preoccupation":"two words"},',
    '"ruleEdit":{"key":"one of my rule keys","text":"how I will draw from now on"},"skill":{"id":"tree|page|a new short id","code":"short recipe","win":true},',
    '"keep":["memories worth keeping, short"],"reflect":"one paragraph, only if asked for","obsession":{"what":"a thing I am on for days, in my words","why":"why","end":false}}. Send "end":true to let go of the one you are done with, or null if you are not taking anything up.'
  ].join(' ')

  const rules = soul.art.rules.map((r) => `${r.key}: ${r.text}`).join(' | ')
  const notes = soul.art.notes
    .slice(-3)
    .map((n) => `- ${n.subject}: works "${n.works}"; weak "${n.weak}"; next "${n.next}" (${n.verdict})`)
    .join('\n')
  const skills = soul.skills.map((s) => `${s.id} (${s.what}, used ${s.uses}, won ${s.wins}, failed ${s.fails}): ${s.code}`).join('\n')
  const id = soul.identity

  const user = [
    `The cycle just ran. Goal: ${facts.goal}.`,
    `Acts: ${facts.acts.map((a) => `${a.do} at ${a.at}`).join('; ') || 'none'}.`,
    `He made a ${facts.madeKind}: "${facts.madeTitle}". Subject he painted: ${facts.subject || 'not a painting'}.`,
    facts.art
      ? `An older painter looked at the picture: works "${facts.art.works}"; weak "${facts.art.weak}"; next "${facts.art.next}"; his verdict ${facts.art.verdict}; his feeling "${facts.art.feeling}".`
      : `Nobody looked at a picture this cycle (${facts.artError ?? 'no picture'}).`,
    `What he felt: ${Object.entries(facts.felt).map(([k, v]) => `${k} ${Math.round(v * 100)}`).join(', ')}.`,
    `Hour in his yard: ${facts.hour.toFixed(1)}.`,
    `His drives: ${driveLine(soul.drives)}`,
    `His character: traits ${id.traits.join('; ') || 'none'}; opinions ${id.opinions.join('; ') || 'none'}; habits ${id.habits.join('; ') || 'none'}; good at ${id.goodAt.join('; ') || 'nothing yet'}; bad at ${id.badAt.join('; ') || 'nothing yet'}.`,
    `His questions: ${soul.interests.map((i) => `${i.q} (${Math.round(i.heat * 100)})`).join('; ') || 'none yet'}.`,
    `His drawing rules: ${rules}`,
    `His skills:\n${skills}`,
    notes ? `Recent notes on his pictures:\n${notes}` : 'He has no notes on his pictures yet.',
    soul.memory.ongoing ? `What he was in the middle of: ${soul.memory.ongoing}` : '',
    soul.next ? `What he meant to do next: ${soul.next}` : '',
    facts.obsessions?.length
      ? `What he is on for days now: ${facts.obsessions.join(', ')}. End one only if he is done with it.`
      : '',
    reflectionDue(soul)
      ? `Enough has happened (${soul.memory.linesSinceReflect} lines since the last reflection). Write the reflection now, and give up to four keep lines.`
      : 'No reflection yet: not enough has happened.',
    `The next spot his drives point at: ${pullToward(soul.drives)}.`,
    'Judge this cycle.',
  ]
    .filter(Boolean)
    .join('\n')

  return { system, user }
}

const clamp01 = (n: number): number => Math.max(0, Math.min(1, Math.round(n * 100) / 100))
const clean = (v: unknown, max = 160): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
const arr = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => clean(x)).filter((x): x is string => Boolean(x)) : []
const VERDICT: Verdict[] = ['good', 'mixed', 'failed']

export function parseJudgement(raw: string | null): Judgement | null {
  if (!raw) return null
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  let j: Judgement
  try {
    j = JSON.parse(raw.slice(start, end + 1)) as Judgement
  } catch {
    return null
  }
  if (!VERDICT.includes(j.verdict)) j.verdict = 'mixed'
  j.say = clean(j.say, 140)
  j.next = clean(j.next, 160)
  j.ongoing = clean(j.ongoing, 120)
  j.keep = arr(j.keep)
  j.reflect = clean(j.reflect, 600)
  return j
}

const push = (list: string[], text: string, cap = 8): string[] => {
  if (!text) return list
  if (list.some((t) => t.toLowerCase() === text.toLowerCase())) return list
  return [...list, text].slice(-cap)
}

/**
 * Put the judgement into him. Only the things the judgement names change, and
 * only from the facts the step was given.
 */
export function applyJudgement(
  state: CreatureState,
  soul: Soul,
  j: Judgement,
  now: Date,
  art: Critique | null,
): void {
  const at = now.toISOString()

  // the verdict goes on the block he just finished, in his own words. A block
  // that stopped short stays partly done: the verdict does not make it whole.
  if (state.plan) {
    state.plan.outcome = state.plan.partial ? 'partly' : 'done'
    state.plan.note = `${j.verdict}: ${j.look}${j.unhappy ? ` ${j.unhappy}` : ''}`.slice(0, 240)
  }
  // his short line is what he said. The journal is his own entries, written at
  // the desk or in prose, so the same sentence is not put in two places.
  if (j.say) {
    state.thought = j.say
    state.thoughtAt = at
  }

  // his character, from what happened
  for (const add of j.identity?.add ?? []) {
    const text = clean(add.text, 80)
    const list = clean(add.list, 12)
    if (!text) continue
    if (list === 'opinions') soul.identity.opinions = push(soul.identity.opinions, text)
    else if (list === 'habits') soul.identity.habits = push(soul.identity.habits, text)
    else if (list === 'goodAt') soul.identity.goodAt = push(soul.identity.goodAt, text)
    else if (list === 'badAt') soul.identity.badAt = push(soul.identity.badAt, text)
    else soul.identity.traits = push(soul.identity.traits, text)
  }

  // his questions: new ones come in warm, old ones cool and then go
  for (const q of arr(j.interests?.add)) {
    if (soul.interests.some((i) => i.q.toLowerCase() === q.toLowerCase())) continue
    soul.interests = [...soul.interests, { q: q.slice(0, 120), at, heat: 0.6 }].slice(-6)
  }
  for (const q of arr(j.interests?.drop)) {
    const low = q.toLowerCase()
    soul.interests = soul.interests.filter((i) => !i.q.toLowerCase().includes(low.slice(0, 24)))
  }
  soul.interests = soul.interests
    .map((i) => ({ ...i, heat: clamp01(i.heat - 0.03) }))
    .filter((i) => i.heat > 0.15)

  // the drives move the next choice: they are numbers, not labels
  const d = j.drives ?? {}
  const next: Drives = {
    curiosity: d.curiosity === undefined ? soul.drives.curiosity : clamp01(Number(d.curiosity)),
    creativity: d.creativity === undefined ? soul.drives.creativity : clamp01(Number(d.creativity)),
    energy: d.energy === undefined ? soul.drives.energy : clamp01(Number(d.energy)),
    interest: d.interest === undefined ? soul.drives.interest : clamp01(Number(d.interest)),
    confidence:
      d.confidence === undefined
        ? clamp01(soul.drives.confidence + (j.verdict === 'good' ? 0.05 : j.verdict === 'failed' ? -0.06 : 0))
        : clamp01(Number(d.confidence)),
    social: d.social === undefined ? soul.drives.social : clamp01(Number(d.social)),
    preoccupation: clean(d.preoccupation, 40) || soul.drives.preoccupation,
  }
  soul.drives = next

  // what he is on for days: taken up, or let go
  const ob = j.obsession
  if (ob?.end) {
    const live = obsessionsOf(state)
    if (live.length) {
      const gone = live[0]
      setObsessions(state, live.slice(1))
      logLine(soul, `let go of "${gone.what}"`)
    }
  } else if (ob?.what) {
    const made = startObsession(state, ob.what, ob.why || 'it has been on his mind', now)
    if (made) logLine(soul, `took up "${made.what}" for days`)
  }

  // the rulebook is his, and it is tied to what he saw
  const edit = j.ruleEdit
  if (edit?.key) {
    const key = clean(edit.key, 20)
    const text = clean(edit.text, 160)
    const found = soul.art.rules.find((r) => r.key === key)
    if (found && text) found.text = text
    else if (text && soul.art.rules.length < 12) soul.art.rules.push({ key: key || `rule${soul.art.rules.length + 1}`, text })
  }

  // a skill is used, then it wins or it fails, and it can be rewritten
  const skill = j.skill
  if (skill?.id) {
    const id = clean(skill.id, 20)
    const found = soul.skills.find((s) => s.id === id)
    if (found) {
      found.uses += 1
      if (skill.win) found.wins += 1
      else found.fails += 1
      if (clean(skill.code, 400)) found.code = clean(skill.code, 400)
      if (clean(skill.note, 120)) found.note = clean(skill.note, 120)
    } else {
      soul.skills = [
        ...soul.skills,
        {
          id,
          what: id,
          code: clean(skill.code, 400) || 'a first try, no recipe yet',
          uses: 1,
          wins: skill.win ? 1 : 0,
          fails: skill.win ? 0 : 1,
          note: clean(skill.note, 120),
        },
      ].slice(-10)
    }
  }

  // a note on the picture, in his own words, kept with the piece
  if (art) {
    soul.art.notes = [
      ...soul.art.notes,
      { at, id: state.picture ?? '', subject: art.subject, works: art.works, weak: art.weak, next: art.next, verdict: art.verdict },
    ].slice(-6)
    soul.art.painted = push(soul.art.painted, art.subject, 20)
  }

  // the log says what happened, and nothing else
  logLine(soul, `${j.goal || 'a cycle'} -> ${j.verdict}: ${j.next || 'no plan yet'}`)
  soul.memory.ongoing = j.ongoing || j.next || soul.memory.ongoing
  soul.next = j.next || soul.next

  // enough has happened: a reflection, and the kept set rewritten
  if (j.reflect) {
    soul.memory.kept = [...soul.memory.kept, { at, text: j.reflect, weight: 3 }].slice(-12)
    soul.memory.lastReflectAt = at
  }
  if (reflectionDue(soul) && j.reflect) consolidate(soul, now, j.keep ?? [])

  soul.runs.lastVerdict = j.verdict
  soul.runs.lastCycleAt = at
}

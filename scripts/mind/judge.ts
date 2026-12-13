
import type { CreatureState } from '../../shared/types'
import { consolidate, logLine, REFLECT_AFTER, reflectionDue, type Drives, type Soul } from '../../shared/soul'
import type { Critique } from './art'
import { obsessionsOf, setObsessions, startObsession } from '../../shared/mind'
import { nearSame, realWords, shortLine, wholeClause } from '../../shared/words'
import { arr, clamp01, clean, type Judgement } from './judge-facts'
import { tidyIdentity, tidyJournal, tidyTitles, tidyWords } from './tidy'

export type { CycleFacts, Judgement } from './judge-facts'
export { judgePrompt } from './judge-prompt'
export { parseJudgement } from './judge-parse'

const push = (list: string[], text: string, cap = 8): string[] => {
  if (!text) return list
  if (list.some((t) => nearSame(t, text))) return list
  return [...list, text].slice(-cap)
}

/**
 * One line of his character.
 *
 * A trait is one short thing about him, not a paragraph: it is cut at a word,
 * and if a comma comes early the first clause is the line. A model that writes
 * "quiet and stubborn about small things, and bad at starting when the work is
 * already begun" is giving him one trait and a reason, and the page showed both
 * cut through the middle.
 */
export const oneTrait = (raw: string, max = 60): string => {
  // one whole clause: cut at a comma or a full stop inside the length, and never
  // left stopping on a word that hangs, like "never"
  const text = wholeClause(raw, max)
  if (!text) return ''
  const comma = text.search(/[,;|]/)
  return comma > 12 ? text.slice(0, comma).replace(/[\s,;:.-]+$/, '') : text
}

/**
 * One rule edit is one line. A model sometimes sends several rules in one text,
 * joined by "|" or a newline, and the old code wrote the whole thing into the
 * first rule and cut it through a word. This picks the piece that belongs to the
 * key (or the first piece when none is named), drops a leading "key:" or bullet,
 * and cuts a long line at a space, never through a word.
 */
export function oneRuleText(raw: unknown, key: string, max = 160): string {
  if (typeof raw !== 'string') return ''
  const parts = raw.split(/\s*\|\s*|\n+/).map((p) => p.trim()).filter(Boolean)
  if (!parts.length) return ''
  const k = key.toLowerCase()
  let pick = parts.length > 1 ? parts.find((p) => p.toLowerCase().startsWith(`${k}:`)) ?? parts[0] : parts[0]
  pick = pick.replace(/^[-*•]\s*/, '')
  if (k && pick.toLowerCase().startsWith(`${k}:`)) pick = pick.slice(key.length + 1)
  let text = pick.replace(/\s+/g, ' ').trim()
  if (text.length > max) {
    const head = text.slice(0, max)
    const space = head.lastIndexOf(' ')
    text = (space > 20 ? head.slice(0, space) : head).replace(/[\s,;:.|-]+$/, '')
  }
  return text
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

  // what was stored before this rule is put right first: a cut word, a trait in
  // the list twice, a verb made out of a thing
  tidyIdentity(soul)
  tidyWords(soul)
  tidyJournal(state)
  tidyTitles(state)

  // the verdict goes on the block he just finished, in his own words. A block
  // that stopped short stays partly done: the verdict does not make it whole.
  if (state.plan) {
    state.plan.outcome = state.plan.partial ? 'partly' : 'done'
    state.plan.note = `${j.verdict ?? 'no verdict'}: ${j.look}${j.unhappy ? ` ${j.unhappy}` : ''}`.slice(0, 240)
  }
  // his short line is what he said. The journal is his own entries, written at
  // the desk or in prose, so the same sentence is not put in two places.
  if (j.say) {
    state.thought = realWords(j.say)
    state.thoughtAt = at
  }

  // his character, from what happened: one whole short line, and never the same
  // thing twice
  for (const add of j.identity?.add ?? []) {
    const text = oneTrait(typeof add.text === 'string' ? add.text : '')
    const list = clean(add.list, 12)
    if (!text) continue
    if (list === 'opinions') soul.identity.opinions = push(soul.identity.opinions, text, 6)
    else if (list === 'habits') soul.identity.habits = push(soul.identity.habits, text, 6)
    else if (list === 'goodAt') soul.identity.goodAt = push(soul.identity.goodAt, text, 6)
    else if (list === 'badAt') soul.identity.badAt = push(soul.identity.badAt, text, 6)
    else soul.identity.traits = push(soul.identity.traits, text, 6)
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
    const text = oneRuleText(edit.text, key)
    const same = (k: string) => k.toLowerCase() === key.toLowerCase()
    const found = soul.art.rules.find((r) => same(r.key))
    if (found) {
      // an edit replaces one rule's text and nothing else. An empty text leaves
      // the rule as it was, and never makes a second rule with the same key.
      if (text) {
        if (text !== found.text) {
          found.text = text
          logLine(soul, `changed one drawing rule: ${found.key}`)
        }
      }
    } else if (text && soul.art.rules.length < 12) {
      const made = { key: key || `rule${soul.art.rules.length + 1}`, text }
      soul.art.rules.push(made)
      logLine(soul, `wrote a new drawing rule: ${made.key}`)
    }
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
  logLine(soul, `${j.goal || 'a cycle'} -> ${j.verdict ?? 'no verdict'}: ${j.next || 'no plan yet'}`)
  soul.memory.ongoing = realWords(j.ongoing || j.next || soul.memory.ongoing)
  soul.next = realWords(j.next || soul.next)

  // enough has happened: a reflection, and the kept set rewritten
  if (j.reflect) {
    soul.memory.kept = [...soul.memory.kept, { at, text: realWords(j.reflect), weight: 3 }].slice(-12)
    soul.memory.lastReflectAt = at
  }
  // the clock folds the log too: a stretch with no reflection must not leave it
  // unfolded, so a late counter folds on its own, with the newest real lines
  const late = soul.memory.linesSinceReflect >= REFLECT_AFTER * 3
  if (reflectionDue(soul) && (j.reflect || late)) {
    const keep = (j.keep ?? []).length ? j.keep!.map((line) => shortLine(realWords(line), 160)) : soul.memory.log.slice(-4)
    consolidate(soul, now, keep)
    if (!j.reflect) console.log('::warning::no reflection came back; the clock folded the log with its newest lines')
  }

  // no verdict this time means the last one he really gave still stands
  soul.runs.lastVerdict = j.verdict ?? soul.runs.lastVerdict
  soul.runs.lastCycleAt = at
}

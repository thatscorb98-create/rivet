import type { CreatureState } from '../../shared/types'
import { likedWord, logLine, type Soul } from '../../shared/soul'
import type { Critique } from './art'
import { obsessionsOf, setObsessions, startObsession } from '../../shared/mind'
import { realWords } from '../../shared/words'
import { clean, type Judgement } from './judge-facts'
import { isActLabel } from './act'
import { tidyGallery, tidyJournal, tidyTitles } from './tidy'
import { verifyJudgeLike } from '../../shared/interests'
import { storyFault, storyLineOf } from '../../shared/story'

export type { CycleFacts, Judgement } from './judge-facts'
export { judgePrompt } from './judge-prompt'
export { parseJudgement } from './judge-parse'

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
 * Put the judgement into him.
 *
 * Only what it names changes, and only from the facts it was given. There is no
 * character to build and no number to move: a block ends with how it went, one
 * plain memory line, and, when he painted, a note on the picture he may draw by.
 */
export function applyJudgement(
  state: CreatureState,
  soul: Soul,
  j: Judgement,
  now: Date,
  art: Critique | null,
  facts?: unknown,
): void {
  const at = now.toISOString()

  // what was stored before this rule is put right first: a title in the list
  // twice, a journal line cut through a word
  tidyJournal(state)
  tidyTitles(state)
  // and the gallery: one pot named the bean, and a title that names the paper
  tidyGallery(state)

  // the verdict goes on the block he just finished, in his own words. A block
  // that stopped short stays partly done: the verdict does not make it whole.
  if (state.plan) {
    state.plan.outcome = state.plan.partial ? 'partly' : 'done'
    state.plan.note = `${j.verdict ?? 'no verdict'}: ${j.look}${j.unhappy ? ` ${j.unhappy}` : ''}`.slice(0, 240)
  }
  // his short line is what he said, and the name of an act is not a thing he said
  if (j.say && !isActLabel(j.say)) {
    state.thought = realWords(j.say)
    state.thoughtAt = at
  }

  // what he is on for days: taken up, or let go
  const ob = j.obsession
  if (ob?.end) {
    const live = obsessionsOf(state)
    if (live.length) {
      const gone = live[0]
      setObsessions(state, live.slice(1))
      logLine(soul, `let go of "${gone.what}"`, null, at)
    }
  } else if (ob?.what) {
    const made = startObsession(state, ob.what, ob.why || 'it has been on his mind', now)
    if (made) logLine(soul, `took up "${made.what}" for days`, null, at)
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
      if (text && text !== found.text) {
        found.text = text
        logLine(soul, `changed one drawing rule: ${found.key}`, null, at)
      }
    } else if (text && soul.art.rules.length < 12) {
      const made = { key: key || `rule${soul.art.rules.length + 1}`, text }
      soul.art.rules.push(made)
      logLine(soul, `wrote a new drawing rule: ${made.key}`, null, at)
    }
  }

  // a note on the picture, in his own words, kept with the piece. This is the
  // whole of his art learning: he looks at the real picture, says what is wrong
  // or good, and draws by that next time.
  if (art) {
    soul.art.notes = [
      ...soul.art.notes,
      {
        at,
        id: state.picture ?? '',
        subject: art.subject,
        works: art.works,
        weak: art.weak,
        next: art.next,
        verdict: art.verdict,
        reads: art.reads,
        fixes: art.fixes ?? [],
        ...(facts && typeof facts === 'object' && (facts as { self?: boolean }).self ? { self: true } : {}),
      },
    ].slice(-6)
    soul.art.painted = [...soul.art.painted, art.subject].filter(Boolean).slice(-20)
  }

  // one plain memory line: what he did, and if he liked it. When he named the
  // real thing he liked, it goes on the shelf in his own words; an invented or
  // unseen thing is refused here and never becomes an interest.
  const did = j.made || j.goal || 'a block'
  const likedNow = likedWord(j.liked)
  const named = likedNow === true ? verifyJudgeLike(j.likedThing, j.likedKind, facts) : null
  logLine(soul, `${did}${j.next ? ` · next: ${j.next}` : ''}`, likedNow, at, named ?? undefined)
  // the story line is one whole first-person sentence about where he is and
  // what he is doing. A bad candidate never reaches the diary: it is rebuilt
  // from the real place, activity and waiting ask. `next` is a plan, not a story.
  const candidate = typeof j.ongoing === 'string' ? j.ongoing.trim() : ''
  soul.memory.ongoing = candidate && !storyFault(candidate) ? realWords(candidate) : storyLineOf(state)

  // no verdict this time means the last one he really gave still stands
  soul.runs.lastVerdict = j.verdict ?? soul.runs.lastVerdict
  soul.runs.lastCycleAt = at
}

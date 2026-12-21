import type { CreatureState, Want } from './types'
import type { Soul } from './soul'
import { activeAspirations, openDreams } from './inner-life'
import { openWants } from './wants'
import { openProjectOf, projectStepFits } from './projects'
import type { Chosen } from '../scripts/mind/decide'
import { latestOpenOwnNotice, ownNoticeFitsAct } from './own-things'

/**
 * A real act can have a want, a dream, a project step or an aspiration as its
 * reason. The reason quotes his own words from that record and never invents a
 * percent or a number. No model call is made here.
 */

export type Reason = { kind: 'want' | 'dream' | 'project' | 'aspiration' | 'own-thing'; words: string; line: string }

const clean = (raw: unknown): string => String(raw ?? '').replace(/\s+/g, ' ').trim()
const STOP = new Set(
  (
    'the a an and or but so for of in on at to from by with as that this these those it its is are was were be been ' +
    'being has have had do does did will would can could may might must shall should still not no i me my we our you ' +
    'your he she they them his her their there here when where what who how why if then than while after before over ' +
    'under near up down out off into onto about through across just only also very more most some any all each every ' +
    'other another such own same new old one two do doing done make made want wants wish wishes like likes'
  ).split(/\s+/),
)
const stem = (w: string): string => {
  let x = w.toLowerCase().replace(/[^a-z]/g, '')
  if (x.length > 5 && x.endsWith('ing')) x = x.slice(0, -3)
  else if (x.length > 4 && x.endsWith('ed')) x = x.slice(0, -2)
  else if (x.length > 4 && x.endsWith('es')) x = x.slice(0, -2)
  else if (x.length > 3 && x.endsWith('s')) x = x.slice(0, -1)
  return x
}
const wordsOf = (text: string): string[] =>
  clean(text)
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map(stem)
    .filter(Boolean)

const overlap = (a: string, b: string): number => {
  const A = new Set(wordsOf(a))
  const B = new Set(wordsOf(b))
  if (!A.size || !B.size) return 0
  let hit = 0
  for (const w of A) if (B.has(w)) hit += 1
  return hit
}

export type ActForReason = {
  action: string
  params?: Record<string, string>
  doing?: string
  because?: string
  pulledDream?: string
  steeredAspiration?: string
}

/** True when a want names this real act's thing or action. */
export function wantMatchesAct(want: Want, act: ActForReason): boolean {
  if (!want || want.done) return false
  const actText = [act.action, act.doing, act.params?.subject, act.params?.what, act.params?.at, act.params?.to, act.params?.why, act.params?.seed].filter(Boolean).join(' ')
  const hit = overlap(want.text, actText)
  const wantTokens = new Set(wordsOf(want.text))
  if (!wantTokens.size) return false
  // match the action itself when it is named in the want, plus at least one thing
  const actionToken = stem(act.action)
  const namesAction = wantTokens.has(actionToken) || wantTokens.has(stem(act.action.replace(/^look/, 'look')))
  if (namesAction && hit >= 1) return true
  return hit >= Math.min(2, wantTokens.size) && hit >= 2
}

/**
 * The reason for this act, quoted from his own want, project, dream or
 * aspiration. Null when none of them names the act.
 */
export function reasonForAct(state: CreatureState, soul: Soul | undefined, act: ActForReason): Reason | null {
  // a true notice of his own work can lead the next real act, and the reason
  // quotes his own notice line word for word
  const ownNotice = latestOpenOwnNotice(state)
  if (ownNotice && ownNoticeFitsAct(ownNotice, act)) {
    return {
      kind: 'own-thing',
      words: clean(ownNotice.line),
      line: `Because of what I noticed that is mine: ${clean(ownNotice.line)}`,
    }
  }
  // an open project step is the loudest reason while it is really moving
  const project = openProjectOf(state)
  if (project && projectStepFits(project, act.action)) {
    const step = project.steps.find((s) => s && !s.done) ?? project.steps[0]
    if (step) {
      return {
        kind: 'project',
        words: clean(project.name),
        line: `I am working on "${clean(project.name)}": "${clean(step.text)}".`,
      }
    }
  }
  // a dream that pulled this act, in his own dream words
  const inner = soul?.memory?.innerLife
  if (act.pulledDream) {
    const dream = [...openDreams(inner)].find((d) => clean(d.words) === clean(act.pulledDream)) ?? { words: act.pulledDream }
    const line = `Because of my dream: "${clean(dream.words)}".`
    return { kind: 'dream', words: clean(dream.words), line }
  }
  if (act.steeredAspiration) {
    const asp = [...activeAspirations(inner)].find((a) => clean(a.words) === clean(act.steeredAspiration)) ?? { words: act.steeredAspiration }
    const line = `Because of what I want in the long run: "${clean(asp.words)}".`
    return { kind: 'aspiration', words: clean(asp.words), line }
  }
  // a want he made himself, in his own words and his own why
  const want = openWants(state).find((w) => wantMatchesAct(w, act))
  if (want) {
    return {
      kind: 'want',
      words: clean(want.text),
      line: `Because of my want: "${clean(want.text)}" - ${clean(want.why)}.`,
    }
  }
  // a dream whose scene names the thing this act is about
  const actText = [act.action, act.params?.subject, act.params?.what, act.params?.at, act.params?.to].filter(Boolean).join(' ')
  const dream = [...openDreams(inner)].find((d) => d && overlap(d.words, actText) >= 2)
  if (dream) {
    return { kind: 'dream', words: clean(dream.words), line: `Because of my dream: "${clean(dream.words)}".` }
  }
  return null
}

/** A compact line for a Chosen record, quoting only his own words. */
export function reasonRecord(reason: Reason): { reasonKind: Reason['kind']; reasonWords: string } {
  return { reasonKind: reason.kind, reasonWords: reason.words }
}

export function reasonOfChosen(state: CreatureState, soul: Soul | undefined, chosen: Pick<Chosen, 'action' | 'params' | 'doing' | 'because' | 'pulledDream' | 'steeredAspiration'>): Reason | null {
  return reasonForAct(state, soul, chosen)
}

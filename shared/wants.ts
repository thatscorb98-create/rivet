import type { CreatureState, Want } from './types'
import type { Soul } from './soul'
import { recordAsk, plainAsk, type HisAsk } from './asks'

/**
 * Wants he makes himself.
 *
 * A want is one short thing he wants to do next, in his own words, with one
 * plain why taken from what really happened. It is not a chore, a plan line, a
 * copy of a like line, a template or a duplicate. At most eight stay, newest
 * first. Old wishes and built things stay as they are.
 */

export const WANT_MAX = 8

const clean = (raw: unknown): string => String(raw ?? '').replace(/\s+/g, ' ').replace(/^["'“”]+|["'“”]+$/g, '').trim()

const norm = (raw: unknown): string =>
  clean(raw)
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const tokens = (raw: unknown): string[] =>
  norm(raw)
    .split(' ')
    .filter((w) => w.length > 2)
    .map((w) => (w.length > 4 && w.endsWith('ing') ? w.slice(0, -3) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w))

const sameLine = (a: unknown, b: unknown): boolean => {
  const x = norm(a)
  const y = norm(b)
  if (!x || !y) return false
  if (x === y) return true
  const A = new Set(tokens(a))
  const B = new Set(tokens(b))
  if (!A.size || !B.size) return false
  let hit = 0
  for (const w of A) if (B.has(w)) hit += 1
  return hit / Math.min(A.size, B.size) >= 0.7
}

/** A template or placeholder is not his own want. */
export function isWantTemplate(text: string): boolean {
  const t = clean(text)
  if (!t) return true
  const low = t.toLowerCase()
  if (/^(?:i am choosing to|i choose to|i will choose to|my goal is to|my new goal|new goal|goal:|want:|todo|tbd|placeholder|example|sample)\b/i.test(low)) return true
  if (/\b(?:i am choosing to|as an ai|language model|placeholder|todo|tbd)\b|<[^>]+>|\{\{|\}\}/i.test(low)) return true
  if (/^(?:something|anything|a thing|things|a new thing|something else|whatever)$/i.test(low)) return true
  if (/\b(?:do something|some thing|a better day|be better|improve myself|grow as a person)\b/i.test(low)) return true
  return t.split(/\s+/).length < 2 || t.split(/\s+/).length > 18 || t.length > 140
}

/** A chore or a day-plan line is not a want of his own. */
export function isChoreOrPlanLine(state: CreatureState, text: string): boolean {
  const t = clean(text)
  const low = t.toLowerCase()
  if (/\bthen\b|\bsomething not done yet\b|\breturn to the\b|\bcomplete the\b/i.test(low)) return true
  if (/^(?:follow|keep to|stick to|do)\b.*\b(?:plan|rhythm|schedule|goal)\b/i.test(low)) return true
  const body = low.replace(/^(?:i (?:want|wish|would like|'d like|need) to|i want|i wish for|i'd like)\s+/i, '').trim()
  const chore =
    /^(?:walk|go|return|sit|stand|rest|sweep|sweepash|water|weed|tend|rake|tidy|mend|check|feed|pick|dig|plant|sow|complete|finish|clean|carry|move|sort|stack|coil|bail|lap|look|examine|read|readboard|readnotice|postnotice|pin)\b/i
  if (chore.test(body)) return true
  // a plan part or today's goal, in the same words, is a plan line not a want
  const planLines = [
    ...(state.plan?.parts ?? []).map((p) => p?.what ?? ''),
    String(state.plan?.goal ?? ''),
    String(state.plan?.sideIntention ?? ''),
    ...((state.plan?.parts ?? []).map((p) => p?.why ?? '') ?? []),
  ].filter(Boolean)
  if (planLines.some((line) => sameLine(t, line) || sameLine(body, line))) return true
  return false
}

/** A copy of one of his like lines is not a want. */
export function isWantLikeCopy(soul: Soul, text: string): boolean {
  const likes = soul.memory?.likes ?? []
  for (const like of likes) {
    if (!like) continue
    if (sameLine(text, like.words) || sameLine(text, like.thing) || sameLine(text, like.act)) return true
    const t = clean(text).toLowerCase()
    const lw = clean(like.words).toLowerCase()
    if (lw && lw.length >= 8 && (t.includes(lw) || lw.includes(t))) return true
  }
  return false
}

/** A duplicate of an open or done want, or an old wish, is refused. */
export function isWantDuplicate(state: CreatureState, text: string): boolean {
  const own = state.wants ?? []
  if (own.some((w) => w && sameLine(w.text, text))) return true
  const old = state.wishes ?? []
  if (old.some((w) => w && !w.done && sameLine(w.text, text))) return true
  if (old.some((w) => w && sameLine(w.text, text))) return true
  return false
}

/** Why a want is refused, or null when it can be kept. */
export function wantRefusalReason(state: CreatureState, soul: Soul, text: string, why: string): string | null {
  const line = clean(text)
  const reason = clean(why)
  if (!line) return 'the want is empty'
  if (isWantTemplate(line)) return 'the want is a template or placeholder'
  if (!reason || isWantTemplate(reason) || reason.split(/\s+/).length > 24) return 'the want has no plain why from what happened'
  if (isChoreOrPlanLine(state, line)) return 'the want is a chore or a plan line'
  if (isWantLikeCopy(soul, line)) return 'the want copies a like line'
  if (isWantDuplicate(state, line)) return 'the want is already open or done'
  return null
}

/** Add one want he made himself, in his own words. Returns null when refused. */
export function addOwnWant(
  state: CreatureState,
  soul: Soul,
  input: { text?: string; why?: string; seen?: string; at?: string },
  now: Date = new Date(),
): Want | null {
  const text = clean(input.text)
  const why = clean(input.why)
  if (wantRefusalReason(state, soul, text, why)) return null
  const at = input.at && Number.isFinite(Date.parse(input.at)) ? input.at : now.toISOString()
  const want: Want = {
    id: `want-${Date.parse(at) || now.getTime()}-${(state.wants ?? []).length + 1}`,
    at,
    day: Number.isFinite(Number(state.day)) ? Number(state.day) : 1,
    text,
    why,
    done: false,
    ...(clean(input.seen) ? { seen: clean(input.seen).slice(0, 180) } : {}),
  }
  state.wants = [want, ...(state.wants ?? [])].slice(0, WANT_MAX)
  return want
}

/** The open wants, newest first. */
export const openWants = (state: CreatureState): Want[] => (state.wants ?? []).filter((w) => w && !w.done)

/** Mark one want done with the real date. */
export function completeWant(state: CreatureState, id: string, at: string): Want | null {
  const list = (state.wants ?? []).map((w) => (w && w.id === id && !w.done ? { ...w, done: true, doneAt: at } : w))
  state.wants = list
  return list.find((w) => w && w.id === id) ?? null
}

/**
 * Ask Corbin one plain question about a want he cannot do alone, once.
 * The ask uses the real chat ask record and is never repeated for that want.
 */
export function askWantOfCorbin(state: CreatureState, want: Want | null, question: string, now: Date = new Date()): HisAsk | null {
  if (!want) return null
  if (want.askedAt || want.askId) return null
  const line = clean(question)
  if (!plainAsk(line)) return null
  const rec = recordAsk(state, line, now)
  if (!rec) return null
  want.askedAt = now.toISOString()
  want.askId = rec.id
  const list = (state.wants ?? []).map((w) => (w && w.id === want.id ? want : w))
  state.wants = list
  return rec
}

/** A short plain line for a want, quoting only his words. */
export function wantLine(want: Want): string {
  return `I want "${clean(want.text)}" because ${clean(want.why)}.`
}

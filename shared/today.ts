/**
 * Piece 88: the plain "today" feed for the Society page.
 * Every line comes from a real stored record on the current world day.
 * Nothing is invented here; when the day has no records the list is empty.
 */
import type { CreatureState } from './types'

export type TodayLine = {
  at: string
  day: number
  text: string
  kind: 'rite' | 'religion' | 'idea' | 'argument' | 'shared-idea' | 'event'
}

const clean = (v: unknown, max = 220): string => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const sentence = (v: unknown, max = 220): string => {
  const text = clean(v, max).replace(/[\s,;:]+$/, '')
  return text ? (/[.!?]$/.test(text) ? text : `${text}.`) : ''
}

function dayAt(state: CreatureState, at: string): number {
  const currentKey = clean(state.localDate, 10) || clean(state.lastTick, 10)
  const key = clean(at, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(currentKey) && /^\d{4}-\d{2}-\d{2}$/.test(key)) {
    const cur = Date.parse(`${currentKey}T00:00:00Z`)
    const then = Date.parse(`${key}T00:00:00Z`)
    if (Number.isFinite(cur) && Number.isFinite(then)) return (Number(state.day) || 0) - Math.round((cur - then) / 86_400_000)
  }
  return Number(state.day) || 0
}

function riteLabel(placeLabel: string, cultName: string): string {
  const fromPlace = clean(placeLabel, 40).replace(/^the\s+/i, '').trim()
  if (fromPlace) return fromPlace
  return clean(cultName, 40).replace(/^the\s+/i, '').replace(/\s+religion$/i, '').trim() || 'religion'
}

/** Real stored events of the current world day, newest first. */
export function todayFeed(state: CreatureState): TodayLine[] {
  const day = Number(state.day) || 0
  const rows: TodayLine[] = []

  // Real religion rite days: one plain line for each follower's kept or skipped part.
  for (const entry of state.riteLog ?? []) {
    if (!entry || Number(entry.day) !== day) continue
    const label = riteLabel(entry.placeLabel || '', entry.cultName || '')
    for (const member of entry.members ?? []) {
      if (!member || !member.name) continue
      const at = member.at || entry.at
      if (member.status === 'kept') rows.push({ at, day, kind: 'rite', text: `${member.name} kept the ${label} rite.` })
      else if (member.status === 'skipped') rows.push({ at, day, kind: 'rite', text: `${member.name} skipped the ${label} rite: ${clean(member.reason, 160)}.` })
      else rows.push({ at, day, kind: 'rite', text: `${member.name} was absent from the ${label} rite: ${clean(member.reason, 160)}.` })
    }
  }

  // Real religion starts, joins and leaves.
  for (const religion of state.religions ?? []) {
    if (!religion) continue
    if (Number(religion.startedDay) === day) {
      rows.push({
        at: religion.at || state.lastTick || '',
        day,
        kind: 'religion',
        text: `${religion.founder || 'unknown'} started ${religion.name}.`,
      })
    }
    for (const join of religion.joined ?? []) {
      if (!join || Number(join.day) !== day) continue
      rows.push({ at: join.at, day, kind: 'religion', text: `${join.name} joined ${religion.name}.` })
    }
    for (const left of religion.left ?? []) {
      if (!left || Number(left.day) !== day) continue
      rows.push({ at: left.at, day, kind: 'religion', text: `${left.name} left ${religion.name}.` })
    }
  }

  // Real idea starts, agree/disagree positions and shared idea starts or leaves.
  for (const idea of state.ideas ?? []) {
    if (!idea) continue
    if (Number(idea.day) === day && idea.by) {
      const subject = clean(idea.subject, 70)
      rows.push({
        at: idea.at,
        day,
        kind: 'idea',
        text: subject ? `${idea.by} had an idea about ${subject}.` : `${idea.by} had an idea: "${clean(idea.words, 90)}".`,
      })
    }
    for (const pos of idea.positions ?? []) {
      if (!pos || Number(pos.day) !== day) continue
      const subject = clean(idea.subject, 70)
      const about = subject ? `an idea about ${subject}` : `the idea "${clean(idea.words, 90)}"`
      rows.push({
        at: pos.at,
        day,
        kind: pos.stance === 'disagree' && (idea.objections ?? []).some((o) => o && o.name === pos.name && Number(o.day) === day && clean(o.why)) ? 'argument' : 'idea',
        text: pos.stance === 'agree' ? `${pos.name} agreed with ${about}.` : `${pos.name} disagreed with ${about}.`,
      })
    }
    // Piece 90: real objections with words and why, and a holder's answer.
    for (const o of idea.objections ?? []) {
      if (!o || !clean(o.why) || !clean(o.words)) continue
      if (Number(o.day) === day) {
        rows.push({
          at: o.at,
          day,
          kind: 'argument',
          text: `${o.name} objected to the idea "${clean(idea.words, 90)}": "${clean(o.words, 120)}" — ${clean(o.why, 180)}.`,
        })
      }
      if (o.answer && Number(o.answer.day) === day) {
        rows.push({
          at: o.answer.at,
          day,
          kind: 'argument',
          text: `${o.answer.name} answered ${o.name}'s objection to the idea "${clean(idea.words, 90)}" (${o.answer.kind}): "${clean(o.answer.words, 140)}".`,
        })
      }
    }
  }
  for (const shared of state.sharedIdeas ?? []) {
    if (!shared) continue
    if (Number(shared.startedDay) === day) {
      rows.push({ at: shared.at, day, kind: 'shared-idea', text: `${shared.founder} started the shared idea ${shared.name}.` })
    }
    for (const left of shared.left ?? []) {
      if (!left || Number(left.day) !== day) continue
      rows.push({ at: left.at, day, kind: 'shared-idea', text: `${left.name} left the shared idea ${shared.name}.` })
    }
  }

  // Real stored events from the yard feed: idea tellings, circle customs,
  // rules, showings, meetings and religion/belief events on this world day.
  const extraKinds = new Set(['circle', 'rule', 'showing', 'meeting', 'religion', 'belief', 'rite', 'cult'])
  for (const event of state.robotEvents ?? []) {
    if (!event) continue
    const isIdeaTell = event.kind === 'idea' && /\btold\b/i.test(event.title)
    if (!isIdeaTell && !extraKinds.has(event.kind)) continue
    const eventDay = Number.isFinite(Number(event.day)) ? Number(event.day) : dayAt(state, event.at)
    if (eventDay !== day) continue
    rows.push({ at: event.at, day, kind: isIdeaTell ? 'idea' : 'event', text: sentence(event.title, 200) })
  }

  const seen = new Set<string>()
  return rows
    .filter((r) => r && r.at && clean(r.text))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.day - a.day)
    .filter((r) => {
      const key = `${r.at}|${r.text}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

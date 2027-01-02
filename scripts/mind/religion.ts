/**
 * Piece 86: a religion that can actually start and live in the yard.
 *
 * Three or more robots holding one belief start a religion with a plain name,
 * a founder, followers and one rite. Followers talk about it at real meetings
 * and try to bring others in with a real telling cause. Each follower keeps or
 * skips the rite each day. A follower who disagrees or skips twice leaves with
 * a recorded cause, and the last follower out ends the religion in history.
 */
import type { CreatureState, RobotEvent, SocietyRef } from '../../shared/types'
import { canonicalName, pushEvent, remember } from './ideas'
import {
  beliefHolders,
  keepReligionRites,
  leaveReligion,
  liveReligionForBelief,
  maybeFormCultsFromReligions,
  maybeFormReligions,
} from './belief'
import { changeMind } from './copies'

function labelOf(place: string): string {
  switch (place) {
    case 'pond': return 'the pond'
    case 'garden': return 'the garden bed'
    case 'greenhouse': return 'the greenhouse'
    case 'sandbox': return 'the sandbox'
    case 'bench': return 'the bench'
    case 'artstudio': return 'the art studio'
    case 'netcafe': return 'the internet cafe'
    default: return 'the yard'
  }
}

function placeOf(state: CreatureState, name: string): string {
  const main = canonicalName(state, String(state.name || 'Rivet'))
  if (name === main) return String(state.place || 'middle')
  const n = (state.neighbours ?? []).find((r) => r && canonicalName(state, r.name) === name)
  return String(n?.place || 'middle')
}

/**
 * A real meeting where a holder tells a non-holder about the belief.
 * The talk is a stored event with both names. The listener may join only when
 * the piece 83 rules allow it (one mind change a day, a real cause).
 */
export function exchangeReligionAtMeeting(
  state: CreatureState,
  namesRaw: string[],
  at: Date | string = new Date(),
  opts: { isBusy?: (name: string) => boolean; onAct?: (name: string) => void } = {},
): RobotEvent[] {
  if (Number(state.version) < 10) return []
  if (!Array.isArray(namesRaw) || namesRaw.length < 2) return []
  const names = namesRaw.map((n) => canonicalName(state, n)).filter(Boolean)
  if (names.length < 2) return []
  const now = at instanceof Date ? at : new Date(at)
  const iso = now.toISOString()
  const before = (state.robotEvents ?? []).length
  for (const belief of state.beliefs ?? []) {
    if (!belief || typeof belief !== 'object') continue
    const holders = beliefHolders(belief).map((p) => p.name)
    const speaker = names.find((n) => holders.includes(n))
    const listener = names.find((n) => n !== speaker && !holders.includes(n))
    if (!speaker || !listener) continue
    if (opts.isBusy?.(listener)) continue
    const religion = liveReligionForBelief(state, belief.id)
    const title = religion
      ? `${speaker} told ${listener} about ${religion.name}: "${belief.words}"`
      : `${speaker} told ${listener} about the belief "${belief.words}"`
    const place = placeOf(state, listener)
    // One real telling event per speaker, listener and belief keeps the feed
    // plain; the listener may still join another day under the one-a-day rule.
    const existing = (state.robotEvents ?? []).find(
      (e) =>
        e &&
        e.kind === 'religion' &&
        e.title === title &&
        Array.isArray(e.who) &&
        e.who.some((n) => canonicalName(state, n) === speaker) &&
        e.who.some((n) => canonicalName(state, n) === listener),
    )
    const event = existing ?? pushEvent(
      state,
      'religion',
      title,
      [speaker, listener],
      iso,
      place,
      labelOf(place),
      [{ who: speaker, text: `I hold the belief "${belief.words}". ${listener}, will you hold it too?` }],
    )
    if (!existing) remember(state, speaker, iso, `I told ${listener} about the belief "${belief.words}".`)
    const why = religion
      ? `${speaker} told me about ${religion.name} and the belief "${belief.words}", and I chose to hold it.`
      : `${speaker} told me about the belief "${belief.words}", and I chose to hold it.`
    const res = changeMind(state, {
      who: listener,
      kind: 'belief-join',
      targetId: belief.id,
      why,
      cause: { kind: 'telling', refId: event.id },
      at: iso,
    })
    if (res.change) opts.onAct?.(listener)
    break
  }
  return (state.robotEvents ?? []).slice(before)
}

/**
 * The piece 86 part of one real yard block: form religions at 3 holders, keep
 * or skip each rite, and process real leaves. No hidden scoring or fake event.
 */
export function runReligionBlock(
  state: CreatureState,
  now: Date = new Date(),
  opts: { isBusy?: (name: string) => boolean; onAct?: (name: string) => void } = {},
): RobotEvent[] {
  if (Number(state.version) < 10) return []
  ensureReligionMigration(state, now)
  const before = (state.robotEvents ?? []).length
  maybeFormReligions(state, now)
  keepReligionRites(state, now, opts)

  const day = Number(state.day) || 0
  const iso = now.toISOString()
  for (const religion of [...(state.religions ?? [])]) {
    if (!religion || religion.status !== 'live') continue
    const belief = (state.beliefs ?? []).find((b) => b && b.id === religion.beliefId)
    const rite = (religion.rites ?? [])[0]
    // A follower whose stored position is no longer agree leaves with that cause.
    for (const name of [...religion.followers]) {
      const pos = (belief?.positions ?? []).find((p) => p && canonicalName(state, p.name) === name)
      if (pos && pos.stance !== 'agree') {
        const why = pos.why || `I no longer hold the belief "${belief?.words || ''}".`
        const refs: SocietyRef[] = [
          { source: 'belief', id: religion.beliefId, at: pos.at || iso, day: Number(pos.day ?? day), text: belief?.words || '' },
          { source: 'day', id: `day:${day}`, at: iso, day },
        ]
        leaveReligion(state, religion.id, name, why, now, { cause: `disagreement: ${why}`, refs })
      }
    }
    // A follower who skipped the rite on two real days leaves with that cause.
    if (rite) {
      // One follower may leave for twice skipping a rite on a given day; the
      // others stay for now so a religion does not empty in one block.
      let skipLeavesToday = religion.left.filter((l) => Number(l.day) === day && /skipped the rite twice/i.test(l.cause || '')).length
      for (const name of [...religion.followers]) {
        if (skipLeavesToday >= 1) break
        const skipRows = (state.riteLog ?? [])
          .filter((e) => e && e.cultId === religion.id && e.riteId === rite.id && e.members?.some((m) => m.name === name && m.status === 'skipped'))
          .sort((a, b) => Number(a.day) - Number(b.day))
        const days = Array.from(new Set(skipRows.map((e) => Number(e.day)))).filter((d) => Number.isFinite(d))
        if (days.length < 2) continue
        const reasons = skipRows.map((e) => `${e.day}: ${e.members.find((m) => m.name === name)?.reason || 'skipped'}`).join('; ')
        const why = `I skipped the rite "${rite.words}" on day ${days[0]} and day ${days[1]} (${reasons}) and chose to leave.`
        const refs: SocietyRef[] = [
          { source: 'rite', id: rite.id, at: iso, day, text: rite.words, names: [name] },
          { source: 'religion', id: religion.id, at: iso, day, text: religion.name, names: [name] },
        ]
        leaveReligion(state, religion.id, name, why, now, { cause: `skipped the rite twice (days ${days.join(', ')})`, refs })
        skipLeavesToday += 1
      }
    }
  }
  // Piece 89: a live religion with 3+ followers, its rite kept on 2+ real days
  // by 2+ followers and a real objection hardens into a cult. Nothing is faked.
  maybeFormCultsFromReligions(state, now)
  return (state.robotEvents ?? []).slice(before)
}

// Local reference kept outside the loop above: the migration is called once by
// the tick, but direct block tests also get the safe schema 10 fields.
function ensureReligionMigration(state: CreatureState, now: Date): void {
  if (Number(state.version) < 10) return
  if (!Array.isArray(state.religions)) state.religions = []
  void now
}

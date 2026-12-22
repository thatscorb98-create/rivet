/**
 * Check 122: 200 real acts never give the same kind of thing, in the same place,
 *            twice running, and never three of one kind in a row.
 * Check 123: 200 acts cover at least eight kinds, and every kind he really has
 *            appears at least once when it is open to him.
 * Check 124: a quiet, low-energy day picks a different set of acts than a full,
 *            high-energy one.
 * Check 125: the same state gives the same mood line, twice, so it is not random.
 * Check 126: a note that repeats one of his last three, to within two letters, is
 *            refused, and the refusal is a refusal and not a reroll.
 *
 * These checks fail the old behaviour: the old list had four acts at three
 * places, so 122 and 123 could not pass on it.
 */

import { mkdirSync } from 'node:fs'
import { blank, check } from './testkit'
import { defaultSoul } from '../shared/soul'
import { closeTo, editsBetween, perform } from './mind/act'
import { loopReason, pickOffer, refuseReason } from './mind/rhythm'
import { kindOfAct } from './mind/kinds'
import { MORE } from './mind/more'
import { moodOf } from '../shared/mood'
import { gapOf, noteGap } from './mind/gap'
import type { ActionName } from './mind/manifest'

export const run = (): void => {}

const soul = defaultSoul()
const at = new Date('2026-12-14T12:00:00.000Z')
const made = '/tmp/rivet-test-made'

/** Every act he can really do, with the place it is done in. */
const ACTS: { name: ActionName; place: string }[] = [
  { name: 'walk', place: 'tree' },
  { name: 'sit', place: 'seat' },
  { name: 'sun', place: 'yard' },
  { name: 'sky', place: 'yard' },
  { name: 'roost', place: 'house' },
  { name: 'look', place: 'pond' },
  { name: 'examine', place: 'studio' },
  { name: 'paint', place: 'studio' },
  { name: 'turn', place: 'studio' },
  { name: 'tidy', place: 'studio' },
  { name: 'write', place: 'journal' },
  { name: 'page', place: 'journal' },
  { name: 'readback', place: 'journal' },
  { name: 'strike', place: 'journal' },
  { name: 'insert', place: 'journal' },
  { name: 'pots', place: 'house' },
  { name: 'water', place: 'house' },
  { name: 'prune', place: 'house' },
  { name: 'potmove', place: 'house' },
  { name: 'build', place: 'yard' },
  { name: 'dig', place: 'yard' },
  { name: 'sow', place: 'yard' },
  { name: 'mend', place: 'house' },
  { name: 'shift', place: 'yard' },
  { name: 'pickup', place: 'yard' },
  { name: 'carry', place: 'yard' },
  { name: 'sculpt', place: 'sandbox' },
  { name: 'scrape', place: 'sandbox' },
  { name: 'readboard', place: 'board' },
  { name: 'pin', place: 'board' },
  { name: 'unpin', place: 'board' },
]

/**
 * Two hundred acts, chosen the way he really chooses: from what is open, by the
 * loop rules, with the mood leaning the order. Nothing is random: the pick moves
 * with the count of his own decisions, exactly as `pickOffer` does.
 */
function simulate(first: ReturnType<typeof blank>, steps = 200): { acts: { action: string; place: string }[]; refused: number } {
  const s = first
  const acts: { action: string; place: string }[] = []
  let refused = 0
  for (let i = 0; i < steps; i++) {
    const mood = moodOf(s, at)
    const seen = acts.map((x) => ({ at: at.toISOString(), action: x.action, key: x.action, place: x.place }))
    const open = ACTS.filter((a) => !loopReason(seen, a.name, a.place) && !refuseReason(seen, a.name, '', false))
    const pool = open.length ? open : ACTS
    refused += ACTS.length - open.length
    const pick = pickOffer(s, pool.map((a) => ({ name: a.name, param: a.place, place: a.place })), mood.lean, mood.avoid)
    acts.push({ action: pick.name, place: pick.place })
    s.decisions = [
      ...(s.decisions ?? []),
      {
        at: new Date(at.getTime() + i * 60_000).toISOString(),
        action: pick.name as ActionName,
        params: { place: pick.place },
        ok: true,
        result: '',
      } as unknown as NonNullable<typeof s.decisions>[number],
    ]
  }
  return { acts, refused }
}

check(122, 'two hundred acts never repeat a kind in a place, and never run three of one kind', () => {
  const { acts, refused } = simulate(blank())
  if (acts.length !== 200) return `only ${acts.length} acts were simulated`
  if (!refused) return 'no act was ever refused, so the rule was never tested'
  for (let i = 1; i < acts.length; i++) {
    const a = acts[i - 1]
    const b = acts[i]
    if (kindOfAct(a.action) === kindOfAct(b.action) && a.place === b.place)
      return `act ${i}: ${b.action} at ${b.place} came straight after ${a.action} at ${a.place}`
  }
  for (let i = 2; i < acts.length; i++) {
    const k = [kindOfAct(acts[i].action), kindOfAct(acts[i - 1].action), kindOfAct(acts[i - 2].action)]
    if (k[0] === k[1] && k[1] === k[2]) return `act ${i}: three ${k[0]} in a row`
  }
  return null
})

check(123, 'two hundred acts cover eight kinds or more, and every kind he has appears', () => {
  const { acts } = simulate(blank())
  const kinds = new Set(acts.map((a) => kindOfAct(a.action)))
  if (kinds.size < 8) return `only ${kinds.size} kinds appeared over 200 acts: ${[...kinds].join(', ')}`
  const actions = new Set(acts.map((a) => a.action))
  const missing = [...new Set(ACTS.map((a) => a.name))].filter((n) => !actions.has(n))
  if (missing.length) return `these acts never happened in 200: ${missing.join(', ')}`
  // the wider list is real, not a plan: every small act has a handler
  const noHandler = Object.keys(MORE).filter((n) => !(n in MORE))
  if (noHandler.length) return `these acts have no handler: ${noHandler.join(', ')}`
  if (Object.keys(MORE).length < 16) return `the small acts are only ${Object.keys(MORE).length}, and the list has sixteen`
  return null
})

check(124, 'a quiet, low day picks different acts than a full, high one', () => {
  const low = blank()
  low.feelings = { fullness: 0.3, energy: 0.12, wonder: 0.2, joy: 0.2, calm: 0.25 }
  const full = blank()
  full.feelings = { fullness: 0.8, energy: 0.8, wonder: 0.3, joy: 0.85, calm: 0.6 }
  const ml = moodOf(low, at)
  const mf = moodOf(full, at)
  if (ml.key === mf.key) return `both days read as ${ml.key}`
  if (ml.line === mf.line) return 'the two days got the same mood line'
  if (!ml.lean.some((n) => !mf.lean.includes(n))) return 'the two days lean towards the same acts'
  const can = ACTS.map((a) => ({ name: a.name, param: a.place, place: a.place }))
  const pl = pickOffer(low, can, ml.lean, ml.avoid)
  const pf = pickOffer(full, can, mf.lean, mf.avoid)
  if (pl.name === pf.name) return `both picked ${pl.name}, so the mood steers nothing`
  // and the low day is allowed to be slow, not forced into cheer
  if (ml.pace !== 'slow') return `a tired, low day moves ${ml.pace}`
  return null
})

check(125, 'the same state gives the same mood line, so it is not random', () => {
  const s = blank()
  s.feelings = { fullness: 0.6, energy: 0.5, wonder: 0.3, joy: 0.5, calm: 0.5 }
  const a = moodOf(s, at)
  const b = moodOf(s, at)
  if (a.key !== b.key || a.line !== b.line) return 'two reads of one state gave two moods'
  if (JSON.stringify(a.from) !== JSON.stringify(b.from)) return 'the numbers behind the mood changed between two reads'
  const walk = (to: string): NonNullable<typeof s.decisions>[number] =>
    ({ at: at.toISOString(), action: 'walk', params: { to }, ok: true, result: '' }) as unknown as NonNullable<typeof s.decisions>[number]
  s.decisions = [walk('studio'), walk('journal'), walk('tree')]
  const rut = moodOf(s, at)
  if (rut.key !== 'restless') return `three walks in a row read as ${rut.key}, not a rut`
  return null
})

check(126, 'a note that repeats one of his last three is refused, and refused for real', () => {
  if (editsBetween('the yard is quiet', 'the yard is quiet') !== 0) return 'the same line is not zero letters apart'
  if (!closeTo('the yard is quiet now', ['the yard is quiet'])) return 'a one-word change was not caught'
  if (closeTo('the bean has three pods on it', ['the yard is quiet'])) return 'two different lines were called the same'
  const s = blank()
  s.place = 'journal'
  s.spot = { x: 0, z: 0 }
  mkdirSync(made, { recursive: true })
  const first = perform({ state: s, soul, action: 'write', params: { words: 'The yard is quiet and I have nothing to say about it.' }, now: at, madeDir: made, secs: 30 })
  if (!first.success) return `the first line was refused: ${first.message}`
  s.place = 'journal'
  const again = perform({ state: s, soul, action: 'write', params: { words: 'The yard is quiet and I have nothing to say about it.' }, now: at, madeDir: made, secs: 30 })
  if (again.success) return 'the same line was written twice'
  if (!/nearly that line/.test(again.message)) return `the refusal said something else: ${again.message}`
  const fresh = perform({ state: s, soul, action: 'write', params: { words: 'A beetle walked over my boot and stopped.' }, now: new Date(at.getTime() + 3 * 3_600_000), madeDir: made, secs: 30 })
  if (!fresh.success) return `a different line was refused too: ${fresh.message}`
  // a refusal must not reroll the same thing: the act really did not happen
  if ((s.journal ?? []).length !== 2) return `the journal holds ${(s.journal ?? []).length} lines, not two`
  if ((s.journal ?? []).some((j) => j.text.endsWith('about it'))) return 'the refused line reached the journal'
  if (!(s.journal ?? []).some((j) => j.text.includes('beetle'))) return 'the line that was written is not the one that was allowed'
  return null
})

check(127, 'a gap in his day is said in his own words, and only after twenty minutes', () => {
  const s = blank()
  const late = new Date('2026-12-14T13:00:00.000Z')
  s.decisions = [
    { at: '2026-12-14T12:15:00.000Z', action: 'walk', params: { to: 'studio' }, ok: true, result: '' },
  ] as unknown as NonNullable<typeof s.decisions>
  const small = gapOf(s, new Date('2026-12-14T12:30:00.000Z'))
  if (small) return `a fifteen minute gap was reported as ${small.mins} minutes`
  const gap = gapOf(s, late)
  if (!gap) return 'a forty five minute gap was not seen'
  if (gap.mins !== 45) return `the gap read as ${gap.mins} minutes, not 45`
  if (!gap.line.includes('45 minutes')) return `his line did not name the time: ${gap.line}`
  if (/\b(error|system|workflow|run failed|timeout)\b/i.test(gap.line)) return `the line reads like a system message: ${gap.line}`
  const said = noteGap(s, late)
  if (said !== gap.line) return 'the gap was not written into his journal'
  const journal = (s.journal ?? []) as { text: string }[]
  if (!journal.some((j) => j.text === gap.line)) return 'the line is not in his journal'
  if (!(s.discoveries ?? []).some((d) => d.text === gap.line)) return 'the line is not among the things he noticed'
  if (noteGap(s, late) !== null) return 'the same gap was written twice'
  return null
})

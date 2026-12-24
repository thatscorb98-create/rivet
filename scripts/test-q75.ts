/**
 * Checks 597+ for the refused-acts piece: the chooser supplies the real reason
 * from his state, respects the journal window, look, wonder and lookup windows,
 * and no old refusal line reaches his answers, recentSay or pages.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { check } from './testkit'
import { defaultSoul } from '../shared/soul'
import { offersOf, changeReasonOf, changeWhatOf, factsOf } from './mind/manifest'
import { localChosen } from './mind/loop'
import { perform } from './mind/act'
import { validate } from './mind/decide'
import { localHour, localDateKey } from './mind/apply'
import { journalEntryAllowed, journalHasBlockEntry } from './mind/journal'
import { freshWonderChoice } from './mind/more'
import { lookupIdeaOf, lookupRepeatsWonder } from '../shared/questions'
import { recentWonderOf } from '../shared/wonders'
import { tidySpeech } from './mind/tidy'
import { isRefusalLine, stripRefusalLines } from '../shared/recent-say'
import { spotOf } from '../shared/zoo'

const q75Raw = (): any => {
  const raw = JSON.parse(readFileSync(join(process.cwd(), 'scripts', 'fixtures', 'q75-refused-acts.json'), 'utf8'))
  return raw.state ?? raw
}

const clone = (v: any): any => JSON.parse(JSON.stringify(v))

const atPlace = (st: any, place: string, at: string): { s: any; now: Date } => {
  const now = new Date(at)
  const s = clone(st)
  s.place = place
  s.spot = spotOf(place as any)
  s.hour = localHour(now)
  s.localDate = localDateKey(now)
  return { s, now }
}

const refusalRes = [
  /You gave no reason of your own/i,
  /already wrote one line in this window/i,
  /I did something else instead/i,
  /already wondered about .+ recently/i,
  /lookup miss: the page did not fit the question/i,
  /nothing called .* close enough to look at/i,
]

const hitRefusal = (value: unknown): string => {
  const text = String(value ?? '')
  return refusalRes.some((re) => re.test(text)) ? text.slice(0, 80) : ''
}

const scanRefusals = (state: any): string => {
  for (const a of state.answers ?? []) {
    const hit = hitRefusal(a?.words)
    if (hit) return `answers ${a?.at}: ${hit}`
  }
  for (const t of state.trace ?? []) {
    if (t?.action !== 'answer') continue
    const hit = hitRefusal(t?.words)
    if (hit) return `answer trace ${t?.at}: ${hit}`
  }
  for (const r of state.recentSay ?? []) {
    const hit = hitRefusal(typeof r === 'string' ? r : r?.sentence ?? r?.words ?? r?.text)
    if (hit) return `recentSay ${r?.at}: ${hit}`
  }
  for (const m of state.made ?? []) {
    if (m?.kind !== 'page') continue
    for (const key of ['text', 'words', 'body']) {
      const hit = hitRefusal(m?.[key])
      if (hit) return `page ${m?.id}: ${hit}`
    }
  }
  for (const p of state.pages ?? []) {
    for (const key of ['text', 'words', 'body']) {
      const hit = hitRefusal(p?.[key])
      if (hit) return `pages: ${hit}`
    }
  }
  return ''
}

export function runQ75Checks(): void {
  // Check 597: q75 replay: a shift or mend is only chosen with its own real
  // reason, and the guard accepts it; with no real reason it is not chosen.
  check(597, 'q75 replay: shift or mend is chosen only with its own real state reason and the guard accepts it', () => {
    const st = q75Raw()
    const soul = st.soul ?? defaultSoul()
    const refused = (st.trace ?? []).filter((t: any) => t?.refused)
    const counts: Record<string, number> = {}
    for (const r of refused) counts[r.action] = (counts[r.action] ?? 0) + 1
    if (refused.length !== 23) return `q75 refused rows changed: ${refused.length}`
    if (counts.shift !== 11 || counts.mend !== 3 || counts.write !== 5 || counts.look !== 2 || counts.wonder !== 1 || counts.lookup !== 1)
      return `q75 refused counts changed: ${JSON.stringify(counts)}`
    let accepted = 0
    for (const r of refused) {
      if (r.action !== 'shift' && r.action !== 'mend') continue
      const { s, now } = atPlace(st, r.place, r.at)
      const off = offersOf({ state: s, soul } as any, now)
      const offer = off.can.find((o: any) => o.name === r.action)
      if (!offer) {
        const why = off.cannot.find((c: any) => c.name === r.action)?.why ?? ''
        if (/I did something else instead/i.test(why))
          return `q75 replay kept the old wrong reason for ${r.action} at ${r.at}: ${why}`
        if (!/was refused at .* not offered again/i.test(why) && !/no real reason|nothing .* carry/i.test(why))
          return `q75 replay did not offer ${r.action} at ${r.at} and gave no real cannot reason: ${why}`
        continue
      }
      if (!changeReasonOf(s, r.action, now) || !changeWhatOf(s, r.action, soul))
        return `q75 replay offered ${r.action} at ${r.at} with no real state reason or what`
      const chosen = localChosen(offer, s, soul, now)
      const why = String(chosen.params.why ?? '').trim()
      const what = String(chosen.params.what ?? '').trim()
      if (why.split(/\s+/).filter(Boolean).length < 2)
        return `q75 replay chose ${r.action} at ${r.at} without its own nonempty reason: ${JSON.stringify(chosen.params)}`
      if (!what) return `q75 replay chose ${r.action} at ${r.at} without a real what`
      const res = perform({ ...(chosen as any), state: s, soul, now, secs: 60 } as any)
      if (!res.success) return `q75 replay guard refused the chosen ${r.action} at ${r.at}: ${res.message}`
      if (isRefusalLine(res.message)) return `q75 replay accepted ${r.action} at ${r.at} but message is a refusal: ${res.message}`
      accepted += 1
    }
    if (accepted < 5) return `q75 replay accepted only ${accepted} shift/mend acts with a reason`
    const bare = clone(st)
    const bareNow = new Date('2026-12-22T14:00:00.000Z')
    Object.assign(bare, {
      place: 'house',
      spot: spotOf('house'),
      hour: localHour(bareNow),
      localDate: localDateKey(bareNow),
      needs: { ...(bare.needs ?? {}), making: 0 },
      wants: [],
      projects: [],
      project: null,
      intention: null,
      plan: null,
      wonders: [],
      thought: '',
      thoughtAt: '',
      thoughtLog: [],
    })
    if (changeReasonOf(bare, 'mend', bareNow) !== '' || changeReasonOf(bare, 'shift', bareNow) !== '')
      return 'bare state with no real reason still produced a shift or mend reason'
    const bareOff = offersOf({ state: bare, soul } as any, bareNow)
    if (bareOff.can.some((o: any) => o.name === 'shift' || o.name === 'mend'))
      return 'bare state with no real reason still offered shift or mend'
    for (const name of ['shift', 'mend']) {
      if (!bareOff.cannot.some((c: any) => c.name === name && /no real reason/i.test(String(c.why ?? ''))))
        return `bare state did not say that ${name} has no real reason`
    }
    return null
  })

  // Check 598: write is not offered or chosen in a window that already has its
  // one journal line; a fresh window still offers write with real words.
  check(598, 'q75 replay: write is never offered or chosen when the journal window already has its line', () => {
    const st = q75Raw()
    const soul = st.soul ?? defaultSoul()
    const writes = (st.trace ?? []).filter((t: any) => t?.refused && t.action === 'write')
    if (writes.length !== 5) return `q75 write refusals changed: ${writes.length}`
    let blockedCount = 0
    const writeOffer = { name: 'write', label: 'write in his journal', line: 'write one line', secs: 40, needsParam: true } as any
    for (const r of writes) {
      const { s, now } = atPlace(st, r.place, r.at)
      const used = journalHasBlockEntry(s, r.at)
      if (!used) continue
      blockedCount += 1
      const off = offersOf({ state: s, soul } as any, now)
      if (off.can.some((o: any) => o.name === 'write'))
        return `write still offered in a used journal window at ${r.at}`
      const cannot = off.cannot.find((c: any) => c.name === 'write')?.why ?? ''
      if (!/already has its one journal line/i.test(cannot))
        return `write window block at ${r.at} has no plain reason: ${cannot}`
      if (String(localChosen(writeOffer, s, soul, now).params.words ?? '').trim())
        return `local chooser still filled write words in a used window at ${r.at}`
      const raw = JSON.stringify({
        action: { name: 'write', params: { words: 'I kept to the yard today and watched the light move over the stones.' } },
      })
      const checked = validate(raw, [writeOffer], { state: s, soul } as any, now)
      if (checked.decision) return `validate still accepted write in a used journal window at ${r.at}`
      if (!/journal line/i.test(checked.why ?? '')) return `write window validate why is not the real rule: ${checked.why}`
    }
    if (blockedCount < 4) return `only ${blockedCount} snapshot write refusals replay as a used journal window`
    const freshNow = new Date('2026-12-23T14:00:00.000Z')
    const fresh = clone(st)
    Object.assign(fresh, {
      place: 'journal',
      spot: spotOf('journal'),
      hour: localHour(freshNow),
      localDate: localDateKey(freshNow),
      day: 17,
      lastTick: freshNow.toISOString(),
    })
    if (journalHasBlockEntry(fresh, freshNow.toISOString()))
      return 'fresh next-day journal window is still blocked by an old day row'
    const off = offersOf({ state: fresh, soul } as any, freshNow)
    const offer = off.can.find((o: any) => o.name === 'write')
    if (!offer) return 'fresh journal window did not offer write'
    const chosen = localChosen(offer, fresh, soul, freshNow)
    const words = String(chosen.params.words ?? '').trim()
    if (words.split(/\s+/).filter(Boolean).length < 6) return `fresh journal window chose write without real words: ${words}`
    if (!journalEntryAllowed(fresh, words, freshNow.toISOString()))
      return `fresh journal window words fail the journal rule: ${words}`
    const res = perform({ ...(chosen as any), state: fresh, soul, now: freshNow, secs: 40 } as any)
    if (!res.success) return `fresh journal write was refused: ${res.message}`
    return null
  })

  // Check 599: look carries a real thing from the yard, and the old wrong why
  // string is never set by the repair again.
  check(599, 'q75 replay: look names a real thing, and the old I did something else instead why is gone', () => {
    const st = q75Raw()
    const soul = st.soul ?? defaultSoul()
    const looks = (st.trace ?? []).filter((t: any) => t?.refused && t.action === 'look')
    if (looks.length !== 2) return `q75 look refusals changed: ${looks.length}`
    for (const r of looks) {
      const { s, now } = atPlace(st, r.place, r.at)
      const off = offersOf({ state: s, soul } as any, now)
      const offer = off.can.find((o: any) => o.name === 'look')
      if (!offer) return `look wasn't offered at ${r.at}`
      const chosen = localChosen(offer, s, soul, now)
      const at = String(chosen.params.at ?? '').trim()
      if (!at) return `look at ${r.at} had no real thing to look at`
      if (!factsOf({ state: s, soul } as any).things.some((t: any) => t.name === at))
        return `look at ${r.at} chose a thing not here: ${at}`
      const res = perform({ ...(chosen as any), state: s, soul, now, secs: 25 } as any)
      if (!res.success) return `look at ${r.at} was refused: ${res.message}`
      if (isRefusalLine(res.message)) return `look at ${r.at} returned a refusal: ${res.message}`
    }
    const bad = clone(st)
    bad.trace = [...(bad.trace ?? []), { at: '2026-12-22T14:30:00.000Z', action: 'look', place: 'studio', refused: true, why: 'There is nothing called "that" close enough to look at.' }]
    tidySpeech(bad)
    const row = (bad.trace ?? []).find((t: any) => t?.at === '2026-12-22T14:30:00.000Z')
    if (!row) return 'the synthetic refused look row was removed'
    if (/I did something else instead/i.test(String(row.why ?? '')))
      return `tidy still set the old wrong look why: ${row.why}`
    if (!/nothing called .* close enough to look at/i.test(String(row.why ?? '')))
      return `tidy lost the real look rule: ${row.why}`
    const tidySrc = readFileSync(join(process.cwd(), 'scripts', 'mind', 'tidy.ts'), 'utf8')
    if (tidySrc.includes("I did something else instead"))
      return 'tidy.ts still contains the old wrong why fallback'
    return null
  })

  // Check 600: wonder and lookup chooser respect the same recent window.
  check(600, 'q75 replay: wonder and lookup chooser respect the recent window and do not pick a used one', () => {
    const st = q75Raw()
    const soul = st.soul ?? defaultSoul()
    const { s, now } = atPlace(st, 'sandbox', '2026-12-22T10:38:59.989Z')
    const off = offersOf({ state: s, soul } as any, now)
    const offer = off.can.find((o: any) => o.name === 'wonder')
    if (!offer) return 'fresh wonder was not offered at the q75 wonder refusal time'
    const chosen = localChosen(offer, s, soul, now)
    const what = String(chosen.params.what ?? '').trim()
    if (!what) return 'wonder chooser had no fresh what'
    if (recentWonderOf(s, what, now)) return `wonder chooser chose a recent thing: ${what}`
    ;(chosen as any).params = { what, question: 'What pushes against the edge of the map?', fromDay: 'the edge of the map and what is outside it' }
    const res = perform({ ...(chosen as any), state: s, soul, now, secs: 40 } as any)
    if (!res.success) return `fresh wonder was refused: ${res.message}`
    const used = clone(st)
    const usedAt = new Date('2026-12-22T10:38:59.989Z')
    used.place = 'sandbox'
    used.spot = spotOf('sandbox')
    used.hour = localHour(usedAt)
    used.localDate = localDateKey(usedAt)
    used.wonders = [
      ...(used.wonders ?? []),
      { id: 'w-test-fresh', at: usedAt.toISOString(), what, place: 'sandbox', text: `I keep wondering about ${what}.`, status: 'open' },
    ]
    const fresh2 = freshWonderChoice(used, soul, 'sandbox', usedAt)
    if (fresh2 && fresh2.name === what) return `freshWonderChoice picked the same recent thing again: ${what}`
    const off2 = offersOf({ state: used, soul } as any, usedAt)
    const offer2 = off2.can.find((o: any) => o.name === 'wonder')
    if (offer2) {
      const why2 = String(localChosen(offer2, used, soul, usedAt).params.what ?? '').trim()
      if (why2 === what) return `wonder offer still chose the recent thing: ${what}`
    }
    const lstate = clone(st)
    const lnow = new Date('2026-12-22T14:05:00.000Z')
    lstate.place = 'netcafe'
    lstate.spot = spotOf('netcafe')
    lstate.hour = localHour(lnow)
    lstate.localDate = localDateKey(lnow)
    const q = 'how do the reeds bend in the wind?'
    lstate.lookups = [
      ...(lstate.lookups ?? []),
      { at: '2026-12-22T14:00:00.000Z', question: q, query: q.replace(/\?$/, ''), topic: 'reeds', lines: ['The reeds bend with the wind.'], fallback: false },
    ]
    lstate.thoughtLog = [...(lstate.thoughtLog ?? []), { at: '2026-12-22T13:55:00.000Z', text: q, source: 'him' }]
    const idea = lookupIdeaOf(lstate, lnow)
    if (idea && lookupRepeatsWonder(lstate, String(idea.query ?? ''), String(idea.question ?? ''), lnow, true))
      return `lookup chooser picked a repeated recent lookup: ${idea.query}`
    const lookupOffer = { name: 'lookup', label: 'look up one thing', line: 'look up one thing', secs: 45, needsParam: true } as any
    const raw = JSON.stringify({ action: { name: 'lookup', params: { query: q.replace(/\?$/, ''), question: q } } })
    const checked = validate(raw, [lookupOffer], { state: lstate, soul } as any, lnow)
    if (checked.decision) return 'validate accepted a repeated recent lookup'
    if (!/already looked up|lookups? in the last six hours|repeats/i.test(checked.why ?? ''))
      return `repeated lookup validate why is not the real rule: ${checked.why}`
    return null
  })

  // Check 602: replaying three acts in a row at the q75 refusal times never
  // contains a refused act, and any shift/mend in the run carries its reason.
  check(602, 'q75 replay: a run of three acts never contains a refused act', () => {
    const st = q75Raw()
    const soul = st.soul ?? defaultSoul()
    const safe = ['walk', 'paint', 'write', 'page', 'lookup', 'look', 'wonder', 'shift', 'mend', 'sit', 'examine', 'stand', 'ponder', 'sky', 'sculpt', 'water', 'pick', 'plant', 'tend', 'stack', 'weed', 'rake', 'smoothsand']
    const runs: [string, string, string][] = [
      ['house', '2026-12-22T12:23:31.790Z', 'mend'],
      ['house', '2026-12-22T12:25:33.375Z', 'shift'],
      ['porch', '2026-12-22T12:32:40.977Z', 'shift'],
    ]
    for (const [place, at, first] of runs) {
      const { s } = atPlace(st, place, at)
      let now = new Date(at)
      const acts: string[] = []
      for (let step = 0; step < 3; step += 1) {
        const off = offersOf({ state: s, soul } as any, now).can
        const candidates = step === 0 ? off.filter((o: any) => o.name === first) : off.filter((o: any) => safe.includes(o.name))
        const ready = (o: any): boolean => {
          const c = localChosen(o, s, soul, now)
          if (o.name === 'walk' && !c.params.to) return false
          if (o.name === 'write' && !String(c.params.words ?? '').trim()) return false
          if (o.name === 'look' && !String(c.params.at ?? '').trim()) return false
          if (o.name === 'wonder' && !String(c.params.what ?? '').trim()) return false
          if ((o.name === 'shift' || o.name === 'mend') && (!String(c.params.what ?? '').trim() || !String(c.params.why ?? '').trim())) return false
          if (o.needsParam && !['paint', 'write', 'page', 'lookup', 'look', 'wonder', 'shift', 'mend', 'walk'].includes(o.name)) return false
          return true
        }
        const pick = candidates.find(ready) ?? off.find((o: any) => !o.needsParam && ['stand', 'ponder', 'sit', 'sky', 'examine'].includes(o.name))
        if (!pick) return `q75 run at ${place} ${at} found no act for step ${step + 1}`
        const chosen = localChosen(pick, s, soul, now)
        if ((chosen.action === 'shift' || chosen.action === 'mend') && String(chosen.params.why ?? '').trim().split(/\s+/).filter(Boolean).length < 2)
          return `q75 run at ${place} ${at} chose ${chosen.action} without its reason`
        const res = perform({ ...(chosen as any), state: s, soul, now, secs: 40 } as any)
        if (!res.success) return `q75 run at ${place} ${at} step ${step + 1} refused ${chosen.action}: ${res.message}`
        if (isRefusalLine(res.message)) return `q75 run at ${place} ${at} step ${step + 1} recorded a refusal line: ${res.message}`
        acts.push(chosen.action)
        if (step === 0 && chosen.action !== first) return `q75 run at ${place} ${at} did not replay ${first}, chose ${chosen.action}`
        now = new Date(now.getTime() + 60_000)
        s.hour = localHour(now)
        s.localDate = localDateKey(now)
      }
      if (acts.length !== 3) return `q75 run at ${place} ${at} did not make three acts: ${acts.join(',')}`
    }
    return null
  })

  // Check 601: no old refusal line reaches answers, recentSay or pages, and the
  // stored repair removes them without touching anything else.
  check(601, 'q75 replay: old refusal lines never appear in answers, recentSay or pages after repair', () => {
    const st = q75Raw()
    const before = scanRefusals(st)
    if (before) return `q75 snapshot already has an old refusal line in outputs: ${before}`
    if (!stripRefusalLines('I painted the pond. You gave no reason of your own. Say why you are doing it, or leave the yard as it is.').includes('I painted the pond.'))
      return 'stripRefusalLines dropped the real sentence with the refusal line'
    if (hitRefusal(stripRefusalLines('You gave no reason of your own. Say why you are doing it, or leave the yard as it is.')))
      return 'stripRefusalLines kept the old refusal line'
    for (const old of [
      'You gave no reason of your own. Say why you are doing it, or leave the yard as it is.',
      'You already wrote one line in this window. Say something else later, or leave the pencil down.',
      'I did something else instead',
      'You have already wondered about the returns recently. Let it rest for now.',
      'lookup miss: the page did not fit the question',
    ]) {
      if (!isRefusalLine(old)) return `isRefusalLine missed an old refusal string: ${old}`
    }
    const bad = clone(st)
    bad.answers = [
      ...(bad.answers ?? []),
      { id: 'ans-test-refusal', at: '2026-12-22T14:30:00.000Z', words: 'You gave no reason of your own. Say why you are doing it, or leave the yard as it is.' },
    ]
    bad.recentSay = [
      ...(bad.recentSay ?? []),
      { at: '2026-12-22T14:30:00.000Z', sentence: 'You already wrote one line in this window. Say something else later, or leave the pencil down.' },
    ]
    bad.made = [
      ...(bad.made ?? []),
      { id: 'page-test-refusal', at: '2026-12-22T14:30:00.000Z', kind: 'page', title: 'test', text: 'I did something else instead', day: 16 },
    ]
    const fixed = tidySpeech(bad)
    if (fixed < 1) return 'stored refusal repair changed nothing'
    const after = scanRefusals(bad)
    if (after) return `stored refusal repair left an old refusal line: ${after}`
    return null
  })
}

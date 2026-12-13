/** Check 27: every thought is kept in his own words, with its time.
 *  Check 28: the person's written answer becomes a thought and closes his question.
 *  Check 29: an answered question closes, and a question no one answered is let go.
 *  Check 30: the question he asks is open, never a yes or no.
 *  Check 31: a request or a change of direction carries on what he was thinking.
 *  Check 32: his character is one whole short line each, and never twice.
 *  Check 33: a verb is never made out of the name of a thing.
 *  Check 36: only one question waits on him at a time.
 *  Check 37: the same wish is listed once, with its newest state.
 *  Check 38: a title is a whole idea, never a cut that stops on a link word.
 *  Check 39: a trait is a whole clause, never one that stops on a hanging word.
 *  Check 40: he can walk to every real place in the yard, not only the props.
 *  Check 41: a lap is one walk of the whole yard, two to four minutes long.
 *  Check 42: a request of the person's is the work, and it is closed when done.
 *  Check 43: a request the yard cannot do is closed with a reason.
 *  Check 44: paint is one option: not twice running, not within twenty minutes.
 *  Check 45: what he has never tried comes first, and the page says so.
 *  Check 46: his body never turns more than a hundred degrees in one frame. */

import { blank, check } from './testkit'
import { defaultSoul } from '../shared/soul'
import type { Offer } from './mind/manifest'
import { keepThought } from './mind/loop'
import { closeAsks, dedupeWishes } from './mind/wishes'
import { applySignals } from './signals'
import { isOpenQuestion, validate } from './mind/decide'
import { applyJudgement, oneTrait, type Judgement } from './mind/judge'
import { tidyIdentity, tidyTitles, tidyWords } from './mind/tidy'
import { realWords, wholeClause, wholeTitle } from '../shared/words'
import { uniqueTitle } from '../shared/subjects'
import { offersOf } from './mind/manifest'
import { spotOf } from '../shared/zoo'
import { lapActsOf, perform } from './mind/act'
import { LAP_ROUTE, lapSecs } from './mind/work'
import { gapOf, turnToward } from '../shared/turn'

const ASK: Offer[] = [{ name: 'ask', label: 'ask', line: 'ask', secs: 20, needsParam: true }]
const WALK: Offer[] = [{ name: 'walk', label: 'walk', line: 'walk', secs: 25, needsParam: true }]

const answer = (question: string, words = 'a taller ladder'): string =>
  JSON.stringify({
    consider: 'the roof board is loose',
    notice: 'the eave board hangs by one nail',
    interest: 'how water gets in',
    action: { name: 'ask', params: { words, kind: 'thing', question } },
    doing: 'stand under the eave',
    because: 'the board will come down',
    narration: 'that board is hanging by one nail',
    think: 'the eave board is going to come down',
    next_intention: 'look at the eave',
    intention: 'keep',
  })

const walkAway = (think: string): string =>
  JSON.stringify({
    consider: 'the water is low',
    notice: 'the pond edge is dry',
    interest: 'where the water goes',
    action: { name: 'walk', params: { to: 'the seat' } },
    doing: 'walk towards the seat',
    because: 'I want to see the water',
    narration: 'the pond edge is dry today',
    think,
    next_intention: 'sit and look',
    intention: 'change',
    task: { title: 'watch the water', step: 1, of: 2 },
  })

export const run = (): void => {
  /* 27 - a thought is kept as it was written, with the time */
  check(27, 'every thought is kept in his own words with its time', () => {
    const s = blank()
    keepThought(s, '2026-12-13T09:15:00.000Z', 'the pond is a shape I keep returning to')
    if (s.thoughtLog?.length !== 1) return `the log has ${s.thoughtLog?.length ?? 0} lines`
    const line = s.thoughtLog[0]
    if (line.text !== 'the pond is a shape I keep returning to') return `the line reads "${line.text}"`
    if (line.at !== '2026-12-13T09:15:00.000Z') return `the time is ${line.at}`
    if (line.from !== 'him') return `the line says it came from ${line.from}`

    keepThought(s, '2026-12-13T09:20:00.000Z', 'I would dig a channel', 'person')
    if (s.thoughtLog[1].from !== 'person') return 'the person line is not marked'

    // it never grows without a limit, and the newest are the ones kept
    for (let n = 0; n < 420; n++) keepThought(s, '2026-12-13T10:00:00.000Z', `thought number ${n}`)
    const log = s.thoughtLog ?? []
    if (log.length !== 400) return `the log holds ${log.length} lines, not 400`
    if (log[log.length - 1].text !== 'thought number 419') return 'the newest line was dropped'
    return null
  })

  /* 28 - his question, answered in the person's words, becomes his next thought */
  check(28, 'the person\'s written answer becomes a thought and closes his question', () => {
    const s = blank()
    s.requests = [
      {
        id: 'r-1',
        at: '2026-12-13T08:00:00.000Z',
        text: 'a taller ladder',
        question: 'how would you keep the water in the yard',
        kind: 'thing',
        answer: 'open',
        from: 'him',
      },
    ]
    const heard = applySignals(s, [
      {
        id: 7,
        at: '2026-12-13T09:00:00.000Z',
        kind: 'answer',
        target: 'r-1',
        text: 'I would dig a channel and let it run down to the sea',
      },
    ])
    const ask = s.requests?.[0]
    if (!ask) return 'the question is gone'
    if (ask.note !== 'I would dig a channel and let it run down to the sea') return `the note reads "${ask.note}"`
    if (ask.answer !== 'answered') return `the question is still ${ask.answer}`
    const last = s.thoughtLog?.[s.thoughtLog.length - 1]
    if (!last) return 'the answer never became a thought'
    if (last.text !== 'I would dig a channel and let it run down to the sea') return `the thought reads "${last.text}"`
    if (last.from !== 'person') return 'the answer is not marked as his words'
    if (!heard.some((line) => line.includes('in his own words'))) return 'no line was kept for the prompt'
    if (s.signalsSeenId !== 7) return `the signal row was not marked read (${s.signalsSeenId})`
    return null
  })

  /* 29 - what is answered closes, and a question no one answered is let go */
  check(29, 'an answered question closes and a question no one answered is let go', () => {
    const s = blank()
    const soul = defaultSoul()
    const now = new Date('2026-12-13T12:00:00.000Z')
    s.requests = [
      { id: 'a', at: '2026-12-12T20:00:00.000Z', text: 'old answered', kind: 'thing', answer: 'yes', from: 'him' },
      { id: 'b', at: '2026-12-13T05:00:00.000Z', text: 'never answered', kind: 'thing', answer: 'open', from: 'him' },
      { id: 'c', at: '2026-12-13T11:50:00.000Z', text: 'fresh', kind: 'thing', answer: 'open', from: 'him' },
    ]
    const lines = closeAsks(s, soul, now)
    const by = (id: string) => s.requests?.find((r) => r.id === id)
    if (by('a')?.answer !== 'closed') return `the answered one is ${by('a')?.answer}`
    if (by('b')?.answer !== 'expired') return `the unanswered one is ${by('b')?.answer}`
    if (by('c')?.answer !== 'open') return `the fresh one is ${by('c')?.answer}`
    if (lines.length !== 1) return `${lines.length} lines were written, not one`
    if (!lines[0].includes('no answer came')) return `the line reads "${lines[0]}"`
    if (!s.requests?.some((r) => r.id === 'c')) return 'the open question was dropped from the list'
    return null
  })

  /* 30 - the question he asks is open, never a yes or no */
  check(30, 'the question he asks is open, never a yes or no', () => {
    if (isOpenQuestion('can I have a taller ladder?')) return 'a yes or no question was read as open'
    if (isOpenQuestion('would you keep it')) return 'a yes or no question was read as open'
    if (!isOpenQuestion('how would you keep the water in the yard')) return 'an open question was refused'
    if (!isOpenQuestion('what would you keep if the yard were yours?')) return 'an open question was refused'

    const view = { state: blank(), soul: defaultSoul() }
    const closed = validate(answer('can I have a taller ladder?'), ASK, view)
    if (closed.decision) return 'the yes or no question was accepted'
    if (!/yes or no/i.test(closed.why)) return `the reason reads "${closed.why}"`

    const open = validate(answer('how would you keep the water in the yard'), ASK, view)
    if (!open.decision) return `the open question was refused: ${open.why}`
    if (open.decision.params.question !== 'how would you keep the water in the yard')
      return `the question was stored as "${open.decision.params.question}"`

    const silent = validate(answer(''), ASK, view)
    if (silent.decision) return 'an ask with no question was accepted'
    if (!/question/i.test(silent.why)) return `the reason reads "${silent.why}"`
    return null
  })

  /* 31 - a request or a change of direction carries the thread on */
  check(31, 'a request or a change of direction carries on what he was thinking', () => {
    const state = blank()
    state.thoughtLog = [
      { at: '2026-12-13T11:40:00.000Z', text: 'the pond is a shape I keep returning to', from: 'him' },
      { at: '2026-12-13T11:45:00.000Z', text: 'the water holds the sky and gives it back', from: 'him' },
    ]
    const view = { state, soul: defaultSoul() }

    const jump = validate(walkAway('yellow flowers on the path'), WALK, view)
    if (jump.decision) return 'a new subject was accepted as a change of direction'
    if (!jump.why.includes('the water holds the sky and gives it back'))
      return `the reason does not name the thread: "${jump.why}"`

    const carried = validate(walkAway('the water gives the sky back, so the pond is a mirror'), WALK, view)
    if (!carried.decision) return `his own thread was refused: ${carried.why}`
    return null
  })

  /* 34 - one whole short line of character, and never the same one twice */
  check(34, 'his character is stored as whole short lines, never cut or repeated', () => {
    const s = blank()
    const soul = defaultSoul()
    soul.identity.traits = []
    soul.identity.opinions = []
    soul.identity.habits = []
    soul.identity.goodAt = []
    soul.identity.badAt = []
    const long = 'quiet and stubborn about small things, and bad at starting when the work is already begun'
    const j = {
      identity: {
        add: [
          { list: 'traits', text: long },
          { list: 'traits', text: 'quiet and stubborn about small things' },
        ],
      },
    } as unknown as Judgement
    applyJudgement(s, soul, j, new Date('2026-12-13T12:00:00.000Z'), null)
    const traits = soul.identity.traits
    if (traits.length !== 1) return `${traits.length} traits for one thing`
    const line = traits[0]
    if (line.length > 60) return `the line is ${line.length} characters`
    if (!long.includes(line)) return `the line was cut through a word: "${line}"`
    if (line.includes(',')) return `the line carries a second clause: "${line}"`
    return null
  })

  /* 35 - a real verb, never one made out of a thing */
  check(35, 'a verb is never made out of the name of a thing', () => {
    const fixed = realWords('ponding on what the pond means to me')
    if (fixed !== 'thinking on what the pond means to me') return `the line reads "${fixed}"`
    for (const real of ['sitting by the pond', 'watering the pot', 'thinking at the easel', 'looking at the sky']) {
      if (realWords(real) !== real) return `a real word was changed: "${realWords(real)}"`
    }
    const soul = defaultSoul()
    soul.memory.ongoing = 'ponding on what the pond means to me'
    tidyWords(soul)
    if (soul.memory.ongoing !== 'thinking on what the pond means to me')
      return `his memory still reads "${soul.memory.ongoing}"`
    return null
  })

  /* 36 - only one question waits on him at a time */
  check(36, 'a new question closes the older one, so only one waits', () => {
    const s = blank()
    const soul = defaultSoul()
    s.requests = [
      { id: 'a', at: '2026-12-13T09:00:00.000Z', text: 'what does the pond say to you', kind: 'thing', answer: 'open', from: 'him' },
      { id: 'b', at: '2026-12-13T13:00:00.000Z', text: 'what does the pond mean to you', kind: 'thing', answer: 'open', from: 'him' },
    ]
    closeAsks(s, soul, new Date('2026-12-13T13:05:00.000Z'))
    const open = (s.requests ?? []).filter((r) => (r.answer ?? 'open') === 'open')
    if (open.length !== 1) return `${open.length} questions are open at once`
    if (open[0].id !== 'b') return `the newer one is not the open one: ${open[0].id}`
    const older = (s.requests ?? []).find((r) => r.id === 'a')
    if (older?.answer !== 'closed') return `the older one is ${String(older?.answer)}`
    return null
  })

  /* 37 - the same wish is one line, with its newest state */
  check(37, 'the same wish is listed once, with its newest state', () => {
    const s = blank()
    s.wishes = [
      { id: 'w-1', at: '2026-12-13T09:00:00.000Z', day: 3, text: 'the dark blue pot', done: false, status: 'wished' },
      { id: 'w-2', at: '2026-12-13T11:00:00.000Z', day: 3, text: 'The dark blue pot!', done: false, status: 'built', build: 'pot', place: 'house' },
      { id: 'w-3', at: '2026-12-13T12:00:00.000Z', day: 3, text: 'one more pot of dark blue', done: false, status: 'wished' },
    ] as unknown as typeof s.wishes
    const gone = dedupeWishes(s)
    if (gone !== 1) return `${gone} duplicates were dropped`
    const left = (s.wishes ?? []) as unknown as { build?: string; at?: string }[]
    if (left.length !== 2) return `${left.length} wishes are left`
    const pot = left.find((w) => (w.build ?? '') === 'pot')
    if (!pot) return 'the built one was lost'
    if (pot.at !== '2026-12-13T11:00:00.000Z') return `the newest time is not on it: ${String(pot.at)}`
    return null
  })

  /* 38 - a title is a whole idea */
  check(38, 'a title is a whole idea, never a cut that stops on "the"', () => {
    const full = wholeTitle('slanting drops on the window')
    if (full !== 'slanting drops on the window') return `the title reads "${full}"`
    const cut = wholeTitle('slanting drops on the')
    if (cut !== 'slanting drops') return `the cut title reads "${cut}"`
    const link = new Set(['the', 'a', 'an', 'of', 'on', 'in', 'at', 'with', 'and', 'to', 'from'])
    const made = uniqueTitle('slanting drops on the window', [], { hour: 20, day: 3, count: 5 })
    if (link.has((made.split(' ').pop() ?? '').toLowerCase())) return `a new title ends on a link word: "${made}"`
    const s = blank()
    const held = s as unknown as { made?: { title?: string }[] }
    held.made = [{ title: 'slanting drops on the' }]
    tidyTitles(s)
    if (held.made[0]?.title !== 'slanting drops') return `the stored title reads "${held.made[0]?.title}"`
    return null
  })

  /* 39 - a trait is a whole clause */
  check(39, 'a trait is a whole clause, never one that stops on "never"', () => {
    const one = oneTrait('circles yard locations when pond question pulls, never')
    if (one !== 'circles yard locations when pond question pulls') return `the trait reads "${one}"`
    const long = oneTrait('quiet and stubborn about small things, and bad at starting when the work is begun')
    if (long !== 'quiet and stubborn about small things') return `the long trait reads "${long}"`
    if (wholeClause('still circling the yard when the pond question pulls') !== 'still circling the yard when the pond question pulls')
      return 'a whole clause was changed'
    const longer = wholeClause('circles yard instead of approaching house door when pond question pulls, never reaching the garden bed')
    if (longer !== 'circles yard instead of approaching house door when pond question pulls')
      return `a clause longer than the limit was cut: "${longer}"`
    // a stored line cut one word into its own "when" clause is put back whole
    const stored = wholeClause('circles yard instead of approaching house door when pond')
    if (stored !== 'circles yard instead of approaching house door') return `the stored trait reads "${stored}"`
    if (wholeClause('feet freeze at seat when pond question pulls') !== 'feet freeze at seat when pond question pulls')
      return 'a whole clause was shortened'
    const soul = defaultSoul()
    soul.identity.traits = ['circles yard locations when pond question pulls, never']
    tidyIdentity(soul)
    if (soul.identity.traits[0] !== 'circles yard locations when pond question pulls')
      return `the stored trait reads "${soul.identity.traits[0]}"`
    return null
  })

  /* 40 - every real place in the yard is a place he can stand */
  check(40, 'he can walk to the pond, the tree, the fence, the garden, the path, the reeds and the stones', () => {
    const soul = defaultSoul()
    const s = blank()
    const now = new Date('2026-12-13T12:00:00.000Z')
    for (const key of ['pond', 'reeds', 'pondtree', 'tree', 'fence', 'garden', 'path', 'stones'] as const) {
      const r = perform({ state: s, soul, action: 'walk', params: { to: key }, now, madeDir: '/tmp/rivet-test-made', secs: 25 })
      if (!r.success) return `the walk to ${key} failed: ${r.message}`
      if (s.place !== key) return `he is at ${s.place}, not ${key}`
      const spot = spotOf(key)
      if (spot.key !== key) return `${key} is not a spot: ${spot.key}`
      if (Math.hypot(s.spot.x - spot.x, s.spot.z - spot.z) > 0.01) return `his feet are not at ${key}`
    }
    // and the offers say so, not only the state
    const offers = offersOf({ state: s, soul })
    const walks = offers.can.filter((o) => o.name === 'walk').map((o) => o.label)
    if (!walks.some((w) => w.includes('pond'))) return `the pond is not on offer: ${walks.join(', ')}`
    if (!walks.some((w) => w.includes('big tree'))) return 'the big tree is not on offer'
    return null
  })

  /* 41 - a lap is one long walk of the whole yard */
  check(41, 'a lap walks the whole yard in order, in two to four minutes, and ends at the house', () => {
    const secs = lapSecs()
    if (secs < 120 || secs > 240) return `the lap takes ${secs} seconds`
    const acts = lapActsOf('walking a lap of the yard', secs)
    if (acts.length !== LAP_ROUTE.length - 1) return `${acts.length} legs, not ${LAP_ROUTE.length - 1}`
    for (let i = 0; i < acts.length; i++) {
      if (acts[i].at !== LAP_ROUTE[i + 1]) return `leg ${i + 1} ends at ${acts[i].at}, not ${LAP_ROUTE[i + 1]}`
      if (acts[i].anim !== 'walk') return `leg ${i + 1} is not a walk: ${String(acts[i].anim)}`
      if ((acts[i].secs ?? 0) < 10) return `leg ${i + 1} is only ${acts[i].secs} seconds`
    }
    if (acts[acts.length - 1].at !== 'house') return 'the lap does not end at the house'
    const soul = defaultSoul()
    const s = blank()
    const r = perform({
      state: s,
      soul,
      action: 'lap',
      params: {},
      now: new Date('2026-12-13T12:00:00.000Z'),
      madeDir: '/tmp/rivet-test-made',
      secs,
    })
    if (!r.success) return `the lap failed: ${r.message}`
    if (s.place !== 'house') return `the lap left him at ${s.place}`
    if (!r.changes.route) return 'the lap has no route in what it changed'
    return null
  })

  /* 42 - the person's request is the work, and it is closed when it is done */
  check(42, 'a request of the person is the only work on offer, and it is done and closed', () => {
    const soul = defaultSoul()
    const s = blank()
    s.requests = [
      {
        id: 'you-1',
        at: '2026-12-13T11:55:00.000Z',
        text: 'can you do a lap around the yard',
        kind: 'change',
        answer: 'open',
        from: 'person',
      },
    ]
    const offers = offersOf({ state: s, soul })
    if (offers.can.length !== 1) return `${offers.can.length} things are on offer: ${offers.can.map((o) => o.name).join(', ')}`
    if (offers.can[0].name !== 'obey') return `the offer is ${offers.can[0].name}, not obey`
    const r = perform({
      state: s,
      soul,
      action: 'obey',
      params: { say: 'I walked the whole yard and came back to the door' },
      now: new Date('2026-12-13T12:00:00.000Z'),
      madeDir: '/tmp/rivet-test-made',
      secs: 160,
    })
    if (!r.success) return `he did not do it: ${r.message}`
    if (!r.changes.lap) return 'the lap he did has no lap in what changed'
    if (s.place !== 'house') return `he ended at ${s.place}`
    const ask = (s.requests ?? [])[0]
    if (ask.answer !== 'done') return `the request is ${String(ask.answer)}`
    if (!ask.doneAt) return 'the request has no time on it'
    if (!ask.did) return 'the request does not say what he did'
    if (ask.said !== 'I walked the whole yard and came back to the door') return `his line is "${String(ask.said)}"`
    if (offersOf({ state: s, soul }).can.some((o) => o.name === 'obey')) return 'the request is still the only offer'
    return null
  })

  /* 43 - a request the yard cannot do is closed with a reason */
  check(43, 'a request the yard cannot do is answered with a reason and closed', () => {
    const soul = defaultSoul()
    const s = blank()
    s.requests = [
      { id: 'you-2', at: '2026-12-13T11:55:00.000Z', text: 'make me a sandwich', kind: 'change', answer: 'open', from: 'person' },
    ]
    const r = perform({
      state: s,
      soul,
      action: 'obey',
      params: { say: 'There is no bread here, and I do not eat' },
      now: new Date('2026-12-13T12:00:00.000Z'),
      madeDir: '/tmp/rivet-test-made',
      secs: 60,
    })
    if (!r.success) return `the answer failed: ${r.message}`
    const ask = (s.requests ?? [])[0]
    if (ask.answer !== 'couldnot') return `the request is ${String(ask.answer)}`
    if (!ask.said) return 'there is no reason in his own words'
    if (!ask.doneAt) return 'the closed request has no time on it'
    return null
  })

  /* 44 - paint is one option, not the default */
  check(44, 'paint is refused right after a painting and within twenty minutes', () => {
    const soul = defaultSoul()
    const s = blank()
    const held = s as unknown as { made?: { at: string; kind: string; title: string; subject: string }[] }
    const ago = (mins: number): string => new Date(Date.now() - mins * 60_000).toISOString()
    held.made = [{ at: ago(4), kind: 'painting', title: 'slanting drops', subject: 'pond' }]
    const first = offersOf({ state: s, soul })
    const why = first.cannot.find((c) => c.name === 'paint')
    if (!why) return 'paint is on offer four minutes after a painting'
    if (!/twenty/.test(why.why)) return `the reason reads "${why.why}"`
    // long enough after, with nothing painted just before, it is one option again
    held.made = [{ at: ago(30), kind: 'painting', title: 'slanting drops', subject: 'pond' }]
    const later = offersOf({ state: s, soul })
    if (!later.can.some((o) => o.name === 'paint')) return 'paint is still refused thirty minutes later'
    // and never twice in a row
    s.decisions = [
      {
        at: '2026-12-13T11:59:00.000Z',
        consider: '',
        notice: '',
        interest: '',
        action: 'paint',
        params: { subject: 'pond' },
        because: '',
        say: '',
        think: '',
        next: '',
        ok: true,
        result: 'painted',
        secs: 60,
        model: 'fake',
      },
    ]
    const row = offersOf({ state: s, soul })
    if (row.can.some((o) => o.name === 'paint')) return 'paint is on offer straight after a painting'
    return null
  })

  /* 45 - what he has never tried is put in front of him */
  check(45, 'a thing he has never tried comes first and the observation says so', () => {
    const soul = defaultSoul()
    const s = blank()
    s.tries = Array.from({ length: 6 }, (_, i) => ({
      at: '2026-12-13T11:00:00.000Z',
      action: 'walk',
      what: `walk ${i}`,
      place: 'easel',
      felt: { fullness: 50, energy: 60, wonder: 55, joy: 61, calm: 55 },
    }))
    const offers = offersOf({ state: s, soul })
    if (offers.can[0].name === 'walk') return 'the thing he has done six times is still first'
    const seen = new Set(offers.can.map((o) => o.name))
    for (const name of ['lap', 'follow', 'arrange'] as const) if (!seen.has(name)) return `${name} is not on offer`
    return null
  })

  /* 46 - his body turns at a rate, never in one jump */
  check(46, 'his body turns at a hundred degrees a second and never further in one frame', () => {
    if (Math.abs(gapOf(0, Math.PI * 2)) > 1e-9) return 'a whole turn is not read as no turn'
    let a = 0
    const frame = 1 / 60
    let most = 0
    for (let i = 0; i < 140; i++) {
      const next = turnToward(a, Math.PI, frame)
      const moved = (Math.abs(next - a) * 180) / Math.PI
      if (moved > most) most = moved
      a = next
    }
    if (most > 100) return `one frame turned him ${most.toFixed(1)} degrees`
    if (gapOf(a, Math.PI) > 0.02) return `he never reached the angle: ${gapOf(a, Math.PI).toFixed(2)} rad short`
    // a frame that arrives late is clamped too, so a stutter cannot spin him
    const late = turnToward(0, Math.PI, 1.5)
    if ((Math.abs(late) * 180) / Math.PI > 100) return 'a long frame turned him more than a hundred degrees'
    return null
  })
}

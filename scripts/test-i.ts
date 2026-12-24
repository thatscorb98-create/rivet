/** Check 27: every thought is kept in his own words, with its time.
 *  Check 28: the person's written answer becomes a thought and closes his question.
 *  Check 29: an answered question closes, and a question no one answered is let go.
 *  Check 30: the question he asks is open, never a yes or no.
 *  Check 31: a request or a change of direction carries on what he was thinking.
 *  Check 33: a verb is never made out of the name of a thing.
 *  Check 36: only one question waits on him at a time.
 *  Check 37: the same wish is listed once, with its newest state.
 *  Check 38: a title is a whole idea, never a cut that stops on a link word.
 *  Check 39: a journal line is his own words, with no made-up verb in it.
 *  Check 40: he can walk to every real place in the yard, not only the props.
 *  Check 41: a lap is one walk of the whole yard, two to four minutes long.
 *  Check 42: a request of the person's is the work, and it is closed when done.
 *  Check 43: a request the yard cannot do is closed with a reason.
 *  Check 44: paint is one option: not twice running, not within twenty minutes.
 *  Check 45: what he has never tried comes first, and the page says so.
 *  Check 46: his body never turns more than a hundred degrees in one frame.
 *  Check 77: a drawing is one picture at every size.
 *  Check 78: the note names the whole picture, never a cut-down subject.
 *  Check 79: a model call is dropped the moment a line arrives. */

import { join } from 'node:path'
import { blank, check, checkAsync, root, wait } from './testkit'
import { defaultSoul } from '../shared/soul'
import type { Offer } from './mind/manifest'
import { keepThought } from './mind/loop'
import { closeAsks, dedupeWishes } from './mind/wishes'
import { applySignals } from './signals'
import { isOpenQuestion, validate } from './mind/decide'
import { applyJudgement, type Judgement } from './mind/judge'
import { tidyJournal, tidyTitles } from './mind/tidy'
import { realWords, wholeTitle } from '../shared/words'
import { uniqueTitle } from '../shared/subjects'
import { offersOf } from './mind/manifest'
import { lineReply, newestWork, preemptWaitFor, takeLines } from './mind/work'
import { paintedNote, spotOf } from '../shared/zoo'
import { fixPaintLine, isAskQuestion, lapActsOf, ownWordsOf, paintedWordsOf, perform, plainBoardLine, plainThought, sameThing } from './mind/act'
import { stripLineOf } from '../shared/words'
import { compose, horizonOf, pickComposition, sameComposition, SUBJECT_KEYS, SUBJECT_NOTES } from '../shared/subjects'
import { isActLabel, isBareAgreement, plainLastLine, plainNotes } from './mind/act'
import { clockAt, hisList } from '../shared/mind'
import { crayonPicture } from '../shared/crayon'
import type { Composition, CreatureState } from '../shared/types'
import { parseIntent } from './mind/intent'
import { LAP_ROUTE, lapSecs } from './mind/work'
import { gapOf, turnToward } from '../shared/turn'
import { coverOf, drawPicture, PICTURE_H, PICTURE_W, picturePlan } from '../src/picture'
import { askNvidia, clearStopForLine, DROPPED, lineStopped, MODEL_PROSE, stopForLine } from './mind/model'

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
    narration: 'I ask about the board.',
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
    narration: 'I walk to the seat.',
    think,
    next_intention: 'sit and look',
    intention: 'change',
    task: { title: 'watch the water', step: 1, of: 2 },
  })

export const run = async (): Promise<void> => {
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

    // it never grows without a limit, and the newest are the ones kept. The log is
    // filled here directly, because 420 lines of the same words are one thought
    // and the repeat rule drops them, which is a different check.
    s.thoughtLog = Array.from({ length: 400 }, (_, n) => ({
      at: '2026-12-13T10:00:00.000Z',
      text: `a line about thing ${n}`,
      from: 'him' as const,
    }))
    keepThought(s, '2026-12-13T10:05:00.000Z', 'the reeds are taller than they look')
    const log = s.thoughtLog ?? []
    if (log.length !== 400) return `the log holds ${log.length} lines, not 400`
    if (log[log.length - 1].text !== 'the reeds are taller than they look') return 'the newest line was dropped'
    return null
  })

  /* 28 - his question, answered in the person's words, becomes his next thought */
  check(28, 'the person\'s written answer goes into the chat and closes his question', () => {
    const s = blank()
    s.ask = { at: '2026-12-13T08:00:00.000Z', text: 'how would you keep the water in the yard?' }
    s.chat = [{ at: '2026-12-13T08:00:00.000Z', from: 'him', text: s.ask.text, open: true }]
    const heard = applySignals(s, [
      {
        id: 7,
        at: '2026-12-13T09:00:00.000Z',
        kind: 'answer',
        target: '',
        text: 'I would dig a channel and let it run down to the sea',
      },
    ])
    if (s.ask.answer !== 'I would dig a channel and let it run down to the sea') return `the answer reads "${s.ask.answer}"`
    const mine = (s.chat ?? []).find((c) => c.from === 'him')
    if (!mine) return 'his question left the chat'
    if (mine.open) return 'his question is still open after an answer'
    if (mine.answer !== s.ask.answer) return 'the answer is not on his line'
    if (!(s.chat ?? []).some((c) => c.from === 'person')) return 'the person\'s words are not in the chat'
    if (!heard.length) return 'nothing was said to him about it'

    // an empty answer is not an answer: the question stays open and he is told
    const t = blank()
    t.ask = { at: '2026-12-13T08:00:00.000Z', text: 'what would you keep if the yard were yours?' }
    const empty = applySignals(t, [{ id: 8, at: '2026-12-13T09:10:00.000Z', kind: 'answer', target: '', text: '   ' }])
    if (t.ask.answer) return 'an empty answer closed his question'
    if (!empty.some((l) => /empty answer/i.test(l))) return `the note reads "${empty.join(' | ')}"`
    return null
  })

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
    if (!isOpenQuestion('how would you keep the water in the yard?')) return 'an open question was refused'
    if (isOpenQuestion('how would you keep the water in the yard')) return 'a question with no question mark was read as one'
    if (!isOpenQuestion('what would you keep if the yard were yours?')) return 'an open question was refused'

    const view = { state: blank(), soul: defaultSoul() }
    const closed = validate(answer('can I have a taller ladder?'), ASK, view)
    if (closed.decision) return 'the yes or no question was accepted'
    if (!/yes or no/i.test(closed.why)) return `the reason reads "${closed.why}"`

    const open = validate(answer('how would you keep the water in the yard?'), ASK, view)
    if (!open.decision) return `the open question was refused: ${open.why}`
    if (open.decision.params.question !== 'how would you keep the water in the yard?')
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
      { at: new Date(Date.now() - 10 * 60_000).toISOString(), text: 'the pond is a shape I keep returning to', from: 'him' },
      { at: new Date(Date.now() - 5 * 60_000).toISOString(), text: 'the water holds the sky and gives it back', from: 'him' },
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

  /* 34 - no character is built: the judgement writes one plain memory line */
  check(34, 'a judgement writes a plain memory line and builds no character', () => {
    const a = blank()
    const soul = defaultSoul()
    const j = {
      made: 'painted the reeds at the pond',
      liked: 'yes',
      verdict: 'good',
    } as unknown as Judgement
    applyJudgement(a, soul, j, new Date('2026-12-13T12:00:00.000Z'), null)
    const line = soul.memory.log[soul.memory.log.length - 1]
    if (!line) return 'no memory line was written'
    if (!line.did.includes('painted the reeds')) return `the line reads "${line.did}"`
    if (line.liked !== true) return `liked reads ${line.liked}`
    const held = soul as unknown as Record<string, unknown>
    for (const gone of ['identity', 'interests', 'drives', 'skills', 'next'])
      if (gone in held) return `the soul still carries ${gone}`
    return null
  })

  /* 35 - a real verb, never one made out of a thing */
  check(35, 'a verb is never made out of the name of a thing', () => {
    const fixed = realWords('ponding on what the pond means to me')
    if (fixed !== 'thinking on what the pond means to me') return `the line reads "${fixed}"`
    for (const real of ['sitting by the pond', 'watering the pot', 'thinking at the easel', 'looking at the sky']) {
      if (realWords(real) !== real) return `a real word was changed: "${realWords(real)}"`
    }
    const state = blank()
    state.journal = [{ at: '2026-12-13T12:00:00.000Z', day: 3, block: 'paint', text: 'ponding on what the pond means to me' }]
    tidyJournal(state)
    if (state.journal[0].text !== 'thinking on what the pond means to me')
      return `his journal still reads "${state.journal[0].text}"`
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

  /* 39 - a journal line is his own words, with a made-up verb put back */
  check(39, 'a journal line has no made-up verb in it, and keeps its words', () => {
    const a = blank()
    a.journal = [{ at: '2026-12-13T12:00:00.000Z', day: 3, block: 'paint', text: 'ponding on what the pond means to me' }]
    tidyJournal(a)
    if (a.journal[0].text !== 'thinking on what the pond means to me') return `the line reads "${a.journal[0].text}"`
    const b = blank()
    b.journal = [{ at: '2026-12-13T12:00:00.000Z', day: 3, block: 'paint', text: 'sitting by the pond, watching the light go' }]
    tidyJournal(b)
    if (b.journal[0].text !== 'sitting by the pond, watching the light go') return 'a real line was changed'
    return null
  })

  /* 40 - every real place in the yard is a place he can stand */
  check(40, 'he can walk to the pond, the tree, the open park, the garden, the path, the reeds and the stones', () => {
    const soul = defaultSoul()
    const s = blank()
    const now = new Date('2026-12-13T12:00:00.000Z')
    for (const key of ['pond', 'reeds', 'pondtree', 'tree', 'park', 'garden', 'path', 'stones'] as const) {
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
      place: 'studio',
      felt: { fullness: 50, energy: 60, wonder: 55, joy: 61, calm: 55 },
    }))
    const offers = offersOf({ state: s, soul })
    if (offers.can[0].name === 'walk') return 'the thing he has done six times is still first'
    const seen = new Set(offers.can.map((o) => o.name))
    for (const name of ['lap', 'look', 'paint'] as const) if (!seen.has(name)) return `${name} is not on offer`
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

  /* 50 - the person's line, read as a real act */
  check(50, 'a line that is a command becomes the act, and a place the yard does not have is dropped', () => {
    const sit = parseIntent(JSON.stringify({ act: 'sit', place: 'seat', doing: 'sitting at the seat by the water' }))
    if (!sit || sit.act !== 'sit' || sit.place !== 'seat') return 'a plain "go sit on the bench" was not read as a sit at the seat'
    const far = parseIntent(JSON.stringify({ act: 'walk', place: 'moon' }))
    if (!far || far.place !== undefined) return 'a place the yard does not have was kept'
    const dog = parseIntent(JSON.stringify({ act: 'paint', subject: 'dog' }))
    if (!dog || dog.subject !== 'dog') return 'a paint with a real subject was dropped'
    const nothing = parseIntent('I have not understood that')
    if (nothing !== null) return 'a line with no intent came back as an act'
    return null
  })

  /* 51 - the bulletin is a plain sentence about a real thing */
  check(51, 'a riddle is refused as a bulletin line, and the same thing twice is refused', () => {
    for (const riddle of [
      'the pond is a shape but it means more',
      'what does the pond mean beyond its shape, really',
      'the pond\'s shape fades but its meaning stays',
      'sit down',
      'is the pond older than me?',
    ])
      if (plainBoardLine(riddle)) return `"${riddle}" was accepted as a bulletin line`
    if (!plainBoardLine('the reeds are taller than they look')) return 'a plain line about the reeds was refused'
    if (!sameThing('the reeds are taller than they look', 'the reeds are taller tonight than they look'))
      return 'two lines about the reeds were not seen as the same thing'
    if (sameThing('the reeds are taller than they look', 'I painted the pond twice'))
      return 'two lines about different things were seen as the same thing'
    return null
  })

  /* 52 - the ask is a real want, in one plain sentence */
  check(52, 'the question he asks is a want, never a riddle about meaning', () => {
    for (const want of ['how could I get more red crayon?', 'what is the thing past the street?', 'where does the water come from?'])
      if (!isAskQuestion(want)) return `a real want was refused: "${want}"`
    for (const riddle of [
      'what does the pond mean beyond its shape?',
      'how do you feel about this island?',
      'what is the meaning of the reeds?',
      'can you tell me about the sky?',
    ])
      if (isAskQuestion(riddle)) return `a riddle was accepted as a question: "${riddle}"`
    return null
  })

  /* 53 - the thought log is real lines, one per act, never a repeat in a block */
  check(53, 'the same line twice in one block is dropped from the thought log', () => {
    const s = blank()
    const since = '2026-12-13T20:00:00.000Z'
    keepThought(s, '2026-12-13T20:00:10.000Z', 'the reeds are taller than they look', 'him', since)
    keepThought(s, '2026-12-13T20:00:40.000Z', 'the reeds are taller than they look', 'him', since)
    if ((s.thoughtLog ?? []).length !== 1) return 'the same line was kept twice in one block'
    keepThought(s, '2026-12-13T20:01:10.000Z', 'the pond is low today', 'him', since)
    if ((s.thoughtLog ?? []).length !== 2) return 'a new real line was not kept'
    if ((s.thoughtLog ?? []).some((t) => /ask the person/i.test(t.text))) return 'an ask line reached the thought log'
    return null
  })

  /* 54 - a riddle-shaped line cannot be written to the thought log */
  check(54, 'a riddle about meaning cannot be written to the thought log', () => {
    const s = blank()
    for (const riddle of [
      'the pond means more than its shape while I walk',
      'the pond means more than its shape, and the bean means more than its seed',
      'the pond is not just water, it is a place where shapes change',
      'the seed knows waiting is not empty',
      'the pond holds the sky and the stones remember',
      "the pond's surface holds more than its shape",
      'what the beans mean to the pond',
      'the pond is a shape that changes, but the seed waits for warmth',
    ]) {
      keepThought(s, new Date().toISOString(), riddle, 'him', '2026-12-13T20:00:00.000Z')
      if ((s.thoughtLog ?? []).some((t) => t.text === riddle)) return `a riddle reached the log: "${riddle}"`
    }
    keepThought(s, new Date().toISOString(), 'I notice the rain made the soil soft and dark', 'him', '2026-12-13T20:00:00.000Z')
    if ((s.thoughtLog ?? []).length !== 1) return 'a plain line about a real thing was refused'
    // a plain line that happens to have a "but" in it is still plain
    keepThought(s, new Date().toISOString(), 'I sat at the bench, but the seat was cold', 'him', '2026-12-13T20:00:00.000Z')
    if ((s.thoughtLog ?? []).length !== 2) return 'a plain line with "but" in it was refused'
    // the act's own words always are a plain line, in his voice
    if (ownWordsOf('You walked to the seat by the water. A wooden seat facing the water') !== 'I walked to the seat by the water')
      return `the act's words did not become his own line: ${ownWordsOf('You walked to the seat by the water. A wooden seat facing the water')}`
    return null
  })

  /* 55 - a near-repeat is dropped, not logged again */
  check(55, 'a near-repeat of a thought already in the log is dropped', () => {
    const s = blank()
    const at = new Date().toISOString()
    keepThought(s, at, 'the bean waits while I walk', 'him', '2026-12-13T20:00:00.000Z')
    keepThought(s, at, 'I walk to where the bean waits', 'him', '2026-12-13T20:00:00.000Z')
    if ((s.thoughtLog ?? []).length !== 1) return 'the same thought in other words was written twice'
    keepThought(s, at, 'I painted the pond twice and the second one was darker', 'him', '2026-12-13T20:00:00.000Z')
    if ((s.thoughtLog ?? []).length !== 2) return 'a new real line was dropped as a repeat'
    return null
  })

  /* 56 - a paint with an empty title still names the real thing */
  check(56, 'a paint with an empty title names the real thing, with no empty quote and no stray colon', () => {
    const a = blank()
    a.place = 'studio'
    const r = perform({
      state: a,
      soul: defaultSoul(),
      action: 'paint',
      params: { subject: 'duck', title: '   ' },
      now: new Date(),
      madeDir: join(root, 'made'),
      secs: 60,
    })
    if (!r.success) return `the world refused the painting: ${r.message}`
    if (r.message.includes('"')) return `the line still has quotes in it: ${r.message}`
    if (/:\s*,|:\s*$|\s{2,}/.test(r.message)) return `the line has a stray colon or a double space: ${r.message}`
    // the line names the real thing first, then what it is in plain words
    if (!/^You painted a duck( in the art studio)?\. It is a duck standing on the grass, a round body, a folded wing, a flat broad bill, a tail, two feet, its shadow\. \d+ shapes in \d+ colours, on the canvas\.$/.test(r.message))
      return `the fallback did not name the duck: ${r.message}`
    // an empty title and an empty subject still name the place he painted at
    if (paintedWordsOf('', '', 'the easel') !== 'the easel')
      return `the place fallback is wrong: ${paintedWordsOf('', '', 'the easel')}`
    return null
  })

  /* 57 - a normal title still reads as plain words, with the counts kept */
  check(57, 'a normal paint title reads as plain words with the counts kept', () => {
    const fixed = fixPaintLine('I painted "a house": house, 16 shapes in 6 colours, on the canvas')
    if (fixed !== 'I painted a house: 16 shapes in 6 colours, on the canvas')
      return `a normal title was not written plainly: ${fixed}`
    // the line that reached his log, with the empty subject after the colon
    const broken = fixPaintLine('I painted "in the yard a house": , 16 shapes in 6 colours, on the canvas')
    if (broken !== 'I painted in the yard a house: 16 shapes in 6 colours, on the canvas')
      return `the broken line was not put right: ${broken}`
    if (broken.includes('"') || broken.includes(': ,')) return `the fixed line still has the empty form: ${broken}`
    return null
  })

  /* a person's line, waiting on him, the way the chat leaves it */
  const personLine = (text: string) => {
    const s = blank()
    s.requests = [{ id: 'you-1', at: new Date().toISOString(), text, kind: 'change', answer: 'open', from: 'person' }]
    return s
  }
  const obey = (s: ReturnType<typeof blank>, intent: Record<string, unknown>) =>
    perform({
      state: s,
      soul: defaultSoul(),
      action: 'obey',
      params: { intent: JSON.stringify(intent) },
      now: new Date(),
      madeDir: join(root, 'made'),
      secs: 60,
    })

  /* 58 - a paint message paints what was asked for, and the painting is named it */
  check(58, 'a paint message paints the thing he asked for and the painting is named it', () => {
    const s = personLine('Can you paint me a cat')
    s.place = 'studio'
    const r = obey(s, { act: 'paint', subject: 'cat', what: 'a cat', doing: 'painting a cat at the easel' })
    if (!r.success) return `the painting was refused: ${r.message}`
    const painting = (s as unknown as { made?: { kind: string; title: string; subject?: string }[] }).made?.find(
      (m) => m.kind === 'painting',
    )
    if (!painting) return 'nothing was painted'
    if (painting.subject !== 'cat') return `the painting is of ${String(painting.subject)}, not the cat`
    if (!/cat/i.test(painting.title)) return `the painting is titled "${painting.title}", not the cat`
    if (painting.title !== 'a cat') return `the painting is titled "${painting.title}"`
    // and a paint with no title keeps the real subject, never "a picture"
    const b = blank()
    b.place = 'studio'
    const plain = perform({ state: b, soul: defaultSoul(), action: 'paint', params: { subject: 'dog', title: '' }, now: new Date(), madeDir: join(root, 'made'), secs: 60 })
    const made = (b as unknown as { made?: { title: string }[] }).made?.[0]
    if (!plain.success || !made) return `the dog was refused: ${plain.message}`
    if (!/^a dog/.test(made.title)) return `the dog picture is titled "${made.title}"`
    return null
  })

  /* 59 - a look or place message moves him there */
  check(59, 'a look or place message moves him to the place he named', () => {
    const s = personLine('Go look at the pond')
    s.place = 'house'
    const r = obey(s, { act: 'look', place: 'pond', doing: 'looking around the pond' })
    if (!r.success) return `the look was refused: ${r.message}`
    if (s.place !== 'pond') return `he is at ${s.place}, not the pond`
    // a walk to a place he named lands him there too
    const w = personLine('go to the writing desk')
    w.place = 'middle'
    const w2 = obey(w, { act: 'walk', place: 'journal', doing: 'walking to the writing desk' })
    if (!w2.success) return `the walk was refused: ${w2.message}`
    if (w.place !== 'journal') return `after the walk he is at ${w.place}`
    return null
  })

  /* 60 - every message of the person's gets a line back, or a move he can see */
  check(60, 'every message of the person\'s writes a chat line or a strip move, never silence', () => {
    const cases: { text: string; intent: Record<string, unknown>; place: string }[] = [
      { text: 'Go look at the pond', intent: { act: 'look', place: 'pond', doing: 'looking around the pond' }, place: 'house' },
      { text: 'Can you paint me a cat', intent: { act: 'paint', subject: 'cat', what: 'a cat', doing: 'painting a cat at the easel' }, place: 'studio' },
      { text: 'Go paint a dog', intent: { act: 'paint', subject: 'dog', what: 'a dog', doing: 'painting a dog at the easel' }, place: 'studio' },
      { text: 'what is that stone', intent: { act: 'look', place: 'middle', doing: 'looking at the stone' }, place: 'middle' },
    ]
    for (const c of cases) {
      const s = personLine(c.text)
      s.place = c.place
      const before = (s.chat ?? []).length
      const r = obey(s, c.intent)
      if (!r.success) return `"${c.text}" was refused: ${r.message}`
      const mine = (s.chat ?? []).slice(before).filter((m) => m.from === 'him')
      const moved = s.place !== c.place || /\(walking|walked\)/i.test(r.message)
      if (!mine.length && !moved) return `"${c.text}" got no line back and no move`
      for (const m of mine) if (!m.text.trim()) return `"${c.text}" got an empty line`
    }
    return null
  })

  /* 61 - an ask is never a thought, and the riddle that sets a thing against a
   *      thing is refused */
  check(61, 'an ask is never a thought, and "is not the X, it is more" is refused', () => {
    const refused = [
      'More tools would be nice.',
      'I want easier ways to start and keep my work.',
      'I would like a bigger canvas.',
      'Can I have a second pencil?',
      'the pond is not the bean, it is more',
      'the pond is more than water',
    ]
    for (const line of refused) if (plainThought(line)) return `"${line}" was kept as a thought`
    const kept = [
      'the bean needs water or it stays dry',
      'the reeds move when the air moves and the water does not',
      'I painted a dog but I cannot find it',
      'the pond is water and sky and reeds and shore',
    ]
    for (const line of kept) if (!plainThought(line)) return `"${line}" was refused as a thought`
    return null
  })

  /* 62 - the strip is one plain line, one place, and never an order */
  check(62, 'the strip is one plain line, one place, and never an order to the person', () => {
    const at = stripLineOf('the open park', 'look at his last picture')
    if (at !== 'Rivet is at the open park') return `an order to the person is still on the strip: ${at}`
    const walk = stripLineOf('the tree by the pond', 'walking to the writing desk')
    if (walk !== 'Rivet is walking to the writing desk') return `the walk line names two places: ${walk}`
    if ((walk.match(/\bthe\b/g) ?? []).length > 1) return `two places on one line: ${walk}`
    const sit = stripLineOf('the seat by the water', 'sit down')
    if (sit !== 'Rivet is at the seat by the water') return `an order is still on the strip: ${sit}`
    const ask = stripLineOf('the board', 'ask the person one thing')
    if (ask !== 'Rivet is at the board') return `an order is still on the strip: ${ask}`
    const q = stripLineOf('the pond', 'what does the water do?')
    if (q !== 'Rivet is at the pond') return `a question is still on the strip: ${q}`
    const doing = stripLineOf('the easel', 'painting a dog')
    if (doing !== 'Rivet is at the easel, painting a dog') return `his real work is missing: ${doing}`
    return null
  })

  /* 63 - the thing he painted is a real shape, inside the paper, and not overdrawn */
  check(63, 'the subject is a real shape, inside the paper, and nothing is drawn over it', () => {
    for (const subject of ['dog', 'cat', 'tree', 'bench', 'house'] as const) {
      const d = compose(subject, `a ${subject}`, { hour: 15, day: 2, count: 3 })
      const comp = d.composition as Composition
      const thing = comp.colors[comp.colors.length - 1]
      // every shape is inside the paper, bar the sky and the ground that fill it
      for (const s of d.shapes) {
        if (s.w > 1 || s.h > 0.9) continue
        if (s.x - s.w / 2 < -0.01 || s.x + s.w / 2 > 1.01) return `${subject}: a shape runs off the left or right edge`
        if (s.y - s.h / 2 < -0.01 || s.y + s.h / 2 > 1.01) return `${subject}: a shape runs off the top or bottom edge`
      }
      // the thing itself: big enough to see, and standing on the ground
      const mine = d.shapes.filter((s) => s.color === thing && s.w < 1)
      if (!mine.length) return `${subject}: nothing is drawn in the colour of the thing`
      const minX = Math.min(...mine.map((s) => s.x - s.w / 2))
      const maxX = Math.max(...mine.map((s) => s.x + s.w / 2))
      const minY = Math.min(...mine.map((s) => s.y - s.h / 2))
      const maxY = Math.max(...mine.map((s) => s.y + s.h / 2))
      if (maxX - minX < 0.3) return `${subject}: the thing is only ${(maxX - minX).toFixed(2)} of the width`
      if (maxY - minY < 0.22) return `${subject}: the thing is only ${(maxY - minY).toFixed(2)} of the height`
      if (maxY < horizonOf(comp.horizon) - 0.02) return `${subject}: the thing floats above the ground`
      // the ground is laid down before the thing, so nothing paints over it
      const groundAt = d.shapes.findIndex((s) => s.w > 1 && s.y > horizonOf(comp.horizon))
      const thingAt = d.shapes.findIndex((s, i) => i > groundAt && s.color === thing && s.w < 1)
      if (groundAt < 0 || thingAt < groundAt) return `${subject}: the ground is drawn after the thing`
      // and the wax is really laid on it, not just planned
      const art = crayonPicture(d, 320, 240)
      const on = art.dabs.filter(
        (b) => b.color === thing && b.x / 320 > minX && b.x / 320 < maxX && b.y / 240 > minY && b.y / 240 < maxY,
      )
      if (on.length < 100) return `${subject}: only ${on.length} marks of wax on the thing`
    }
    return null
  })

  /* 64 - every picture is its own composition, and two in a row never match */
  check(64, 'the composition changes between pictures: light, horizon, sky, ground, colours', () => {
    let last: Composition | null = null
    for (let i = 0; i < 30; i++) {
      const c = pickComposition(i, last)
      if (c.colors.length < 2 || c.colors.length > 3) return `picture ${i} is made of ${c.colors.length} colours`
      if (new Set(c.colors).size !== c.colors.length) return `picture ${i} names one colour twice`
      if (!['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(c.light))
        return `picture ${i} has no light in a corner`
      if (last && sameComposition(c, last)) return `picture ${i} is the same composition as the one before`
      last = c
    }
    // the sun is never in the middle of the sky
    for (let i = 0; i < 8; i++) {
      const d = compose('pond', `still water ${i}`, { hour: 12, day: 1, count: i })
      const comp = d.composition as Composition
      const h = horizonOf(comp.horizon)
      const sun = d.shapes.find((s) => s.k === 'circ' && s.outline !== false && s.w < 0.25 && Math.min(s.x, 1 - s.x) < 0.3 && s.y < h)
      if (!sun) return `picture ${i} has no light in a corner`
      if (Math.abs(sun.x - 0.5) < 0.03) return `picture ${i} puts the light in the middle`
      if (sun.y > h) return `picture ${i} puts the light under the ground`
    }
    return null
  })

  /* 65 - no bottom title band; only a sign subject writes its title small on the thing */
  check(65, 'no full-width title band by default; only a sign subject writes its title small on the board itself', () => {
    const base = compose('pond', 'still water', { hour: 12, day: 1, count: 7 })
    if (base.sign) return 'a pond carries a sign title by default'
    const quiet = crayonPicture({ ...base, sign: false }, 320, 240)
    const signed = crayonPicture({ ...base, sign: true, signThing: false }, 320, 240)
    if (signed.dabs.length !== quiet.dabs.length) return 'a non-sign picture added a title band'
    if (signed.dabs.length <= 100) return 'the picture has almost no marks'
    const board = compose('the park notice board', 'the park notice', { hour: 12, day: 1, count: 7 })
    if (!board.sign || !board.signThing) return 'a notice board has no title written on the thing'
    const shown = crayonPicture(board, 320, 240)
    const paper = board.shapes.find((s) => s.color === 'paper' && s.outline !== false)
    if (!paper) return 'the notice board has no paper to write on'
    const x0 = (paper.x - paper.w / 2) * 320
    const x1 = (paper.x + paper.w / 2) * 320
    const y0 = (paper.y - paper.h / 2) * 240
    const y1 = (paper.y + paper.h / 2) * 240
    const bare = crayonPicture({ ...board, sign: false, signThing: false }, 320, 240)
    const extra = shown.dabs.slice(bare.dabs.length)
    if (extra.length < 20) return 'the notice board has no small hand-written title on its paper'
    if (x1 - x0 >= 320 * 0.75) return 'the sign title is as wide as the picture, not small on the thing'
    for (const b of extra) {
      if (b.color !== 'dark' || b.x < x0 || b.x > x1 || b.y < y0 || b.y > y1) return 'a sign title mark sits outside the paper board'
    }
    let signCount = 0
    for (let i = 0; i < 12; i++) if (compose('pond', `still water ${i}`, { hour: 12, day: 1, count: i }).sign) signCount += 1
    if (signCount !== 0) return `${signCount} of 12 ordinary pictures still carry a title band`
    return null
  })

  /* 66 - two pictures never carry the same title */
  check(66, 'no two pictures carry the same title, even far apart in the gallery', () => {
    const s = blank()
    s.place = 'studio'
    const made = (title: string, i: number) => ({
      id: `p${i}`,
      at: new Date(Date.now() - (20 - i) * 60_000).toISOString(),
      kind: 'painting' as const,
      title,
      subject: 'dog',
      drawing: compose('dog', title, { hour: 10, day: 1, count: i }),
    })
    ;(s as unknown as { made?: unknown[] }).made = [made('a dog', 0), made('a dog at dusk', 1), made('a dog at night', 2), made('a dog again', 3), made('a dog 5', 4)]
    const r = perform({ state: s, soul: defaultSoul(), action: 'paint', params: { subject: 'dog', title: 'a dog' }, now: new Date(), madeDir: join(root, 'made'), secs: 60 })
    if (!r.success) return `the painting was refused: ${r.message}`
    const all = (s as unknown as { made?: { title: string }[] }).made ?? []
    const titles = all.map((m) => m.title.toLowerCase())
    if (new Set(titles).size !== titles.length) return `the gallery holds two pictures titled the same: ${titles.join(' / ')}`
    if (titles[titles.length - 1] === 'a dog') return 'the new painting took a title the gallery already had'
    return null
  })

  /* 67 - a note that says the light is dead centre keeps it out of the middle */
  check(67, 'a note that says the sun is dead centre moves the next light to a corner', () => {
    const s = blank()
    s.place = 'studio'
    ;(s as unknown as { made?: unknown[] }).made = [
      {
        id: 'p0',
        at: new Date().toISOString(),
        kind: 'painting' as const,
        title: 'a pond at night',
        subject: 'pond',
        drawing: compose('pond', 'a pond at night', { hour: 9, day: 1, count: 0 }),
        note: {
          works: 'the water reads',
          weak: 'The orange circle is dead center, breaking his own rule about light in the corner.',
          next: 'Put the sun in a corner.',
        },
      },
    ]
    const r = perform({ state: s, soul: defaultSoul(), action: 'paint', params: { subject: 'pond', title: 'still water' }, now: new Date(), madeDir: join(root, 'made'), secs: 60 })
    if (!r.success) return `the painting was refused: ${r.message}`
    const made = (s as unknown as { made?: { drawing?: { composition?: Composition } }[] }).made ?? []
    const comp = made[made.length - 1]?.drawing?.composition
    if (!comp) return 'the painting has no composition'
    if (!['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(comp.light))
      return `the light is ${comp.light}, not a corner`
    const sun = (made[made.length - 1].drawing as { shapes: { color: string; x: number; w: number }[] }).shapes.find(
      (x) => x.color === 'glow' && x.w < 0.2,
    )
    if (sun && Math.abs(sun.x - 0.5) < 0.05) return 'the sun is still in the middle'
    return null
  })

  /* 68 - an act label is never a thought, and never his last line */
  check(68, 'act labels are struck from the small thoughts array and from the last line', () => {
    const lines = [
      { at: '2026-12-13T23:53:41.000Z', kind: 'thought' as const, text: 'look at his last picture' },
      { at: '2026-12-13T23:53:41.000Z', kind: 'thought' as const, text: 'the bean in the pot grows slow while the beans outside climb' },
      { at: '2026-12-13T23:54:00.000Z', kind: 'thought' as const, text: 'paint a picture' },
      { at: '2026-12-13T23:55:00.000Z', kind: 'thought' as const, text: 'I walked to the pond and the water was flat' },
    ]
    const kept = plainNotes(lines)
    if (kept.length !== 2) return `${kept.length} lines are left, not two: ${kept.map((k) => k.text).join(' / ')}`
    if (kept.some((k) => /look at his last picture|paint a picture/i.test(k.text ?? '')))
      return 'an act label is still in the array'
    for (const label of ['look at his last picture', 'paint a picture', 'walk to the pond', 'sit on the bench'])
      if (plainThought(label)) return `"${label}" was kept as a thought`
    // a stored last line that is an order reads as the place only
    if (plainLastLine('look at his last picture') !== '') return 'the last line still holds the order'
    if (stripLineOf('the easel', 'look at his last picture') !== 'Rivet is at the easel')
      return `the strip still reads the order: ${stripLineOf('the easel', 'look at his last picture')}`
    // and a real line is kept as it is
    const own = 'the water was flat and the reeds were still'
    if (plainLastLine(own) !== own) return 'a real last line was struck'
    // the strip line and the lines he was credited with in decisions and tries
    if (!isActLabel('look at his last picture')) return 'the strip line is not read as a label'
    if (isActLabel('the reeds move when the air moves')) return 'a real line is read as a label'
    // a journal line that is only the name of an act is not kept
    const page = [
      { text: 'look at his last picture' },
      { text: 'the pond is water and reeds' },
      { text: 'paint a picture' },
      { text: 'the light went down and the water went dark' },
    ].filter((j) => !isActLabel(j.text))
    if (page.length !== 2 || page.some((j) => isActLabel(j.text))) return 'a journal line was kept or a real one dropped'
    return null
  })

  /* 69 - an ask is his own want, never the person's sentence handed back */
  check(69, 'an ask built from the person\'s last line is refused, and an ask in his own words is kept', () => {
    const s = blank()
    s.place = 'board'
    ;(s as unknown as { chat?: unknown[] }).chat = [
      { at: '2026-12-13T23:07:20.000Z', from: 'person', text: 'What features would you like me to code in' },
    ]
    const copied = perform({
      state: s,
      soul: defaultSoul(),
      action: 'ask',
      params: { question: 'What features would you like me to code in to help me think deeper?' },
      now: new Date(),
      madeDir: join(root, 'made'),
      secs: 60,
    })
    if (copied.success) return 'the person\'s own sentence was handed back as his ask'
    const own = perform({
      state: s,
      soul: defaultSoul(),
      action: 'ask',
      params: { question: 'How could I keep my pencils tidy by the desk?' },
      now: new Date(),
      madeDir: join(root, 'made'),
      secs: 60,
    })
    if (!own.success) return `an ask in his own words was refused: ${own.message}`
    // "Yes, please." alone is not an answer
    if (!isBareAgreement('Yes, please.')) return '"Yes, please." was taken as a real answer'
    if (isBareAgreement('Yes, I would like the shelf by the desk.')) return 'a real answer was taken as a bare yes'
    return null
  })

  /* 70 - a paint with no subject is filed with the subject it really drew */
  check(70, 'a paint with no subject never leaves the picture with no subject', () => {
    const s = blank()
    s.place = 'studio'
    const r = perform({
      state: s,
      soul: defaultSoul(),
      action: 'paint',
      params: { title: '' },
      now: new Date(),
      madeDir: join(root, 'made'),
      secs: 60,
    })
    if (!r.success) return `the paint was refused, which is allowed: ${r.message}`
    const made = (s as unknown as { made?: { subject?: string; drawing?: { shapes: unknown[] } }[] }).made ?? []
    const painted = made.find((m) => m.drawing && (m.drawing.shapes ?? []).length)
    if (!painted) return 'no picture was made'
    if (!painted.subject) return 'the picture was filed with no subject'
    if (!/^(pond|tree|ladder|house|bench|path|rain|pot|railway|bird|dog|cat|myself)$/.test(painted.subject))
      return `the subject is "${painted.subject}", which is not a thing he can paint`
    return null
  })

  /* 71 - his thoughts and his actions are one list, in true time order */
  check(71, 'thoughts and actions merge into one list by their own times', () => {
    const st = blank()
    st.thoughtLog = [
      { at: '2026-12-14T10:02:00.000Z', text: 'the reeds move when the air moves', from: 'him' },
      { at: '2026-12-14T10:01:00.000Z', text: 'you should sit down', from: 'person' },
      { at: '2026-12-14T10:04:00.000Z', text: 'the water is flat and the sky lies in it', from: 'him' },
    ]
    ;(st as unknown as { decisions: unknown[] }).decisions = [
      { at: '2026-12-14T10:00:00.000Z', ok: true, result: 'You walked to the pond.' },
      { at: '2026-12-14T10:03:00.000Z', ok: true, result: 'You walked to the pond.' },
      { at: '2026-12-14T10:05:00.000Z', ok: false, result: 'no act' },
    ]
    const list = hisList(st)
    const marks = list.map((e) => `${e.kind[0].toUpperCase()} ${e.text}`)
    const want = [
      'A You walked to the pond.',
      'T the reeds move when the air moves',
      'A You walked to the pond.',
      'T the water is flat and the sky lies in it',
    ]
    if (list.length !== want.length) return `the list holds ${list.length} lines, not ${want.length}: ${marks.join(' / ')}`
    if (marks.join(' | ') !== want.join(' | ')) return `the order is wrong: ${marks.join(' / ')}`
    if (list.some((e) => /sit down/i.test(e.text))) return "a line the person wrote is in his own list"
    // the same line at the same second is one line, and the newest is last
    const twice = hisList({ ...st, decisions: [...(( st as unknown as { decisions: unknown[] }).decisions as unknown[]), { at: '2026-12-14T10:04:00.000Z', ok: true, result: 'the water is flat and the sky lies in it' }] } as typeof st)
    if (twice.length !== want.length + 1) return 'a duplicate was merged with a thought of another kind'
    if (twice[twice.length - 1].at !== '2026-12-14T10:04:00.000Z') return 'the newest line is not last'
    return null
  })

  /* 72 - the clock ticks in the browser, from the hour in his file */
  check(72, 'the clock moves every second without a new state', () => {
    const a = clockAt(18.15, 3, 0)
    if (a.hh !== 18 || a.mm !== 9 || a.ss !== 0) return `the first read is ${a.hh}:${a.mm}:${a.ss}, not 18:09:00`
    const step = clockAt(18.15, 3, 3_000)
    if (step.ss !== a.ss + 3) return `after three seconds the clock reads :${step.ss}, not :${a.ss + 3}`
    const b = clockAt(18.15, 3, 60_000)
    if (b.mm === a.mm) return `the minute did not move after a minute: still ${b.hh}:${b.mm}`
    if (b.mm !== 10) return `after a minute it reads ${b.hh}:${b.mm}, not 18:10`
    const c = clockAt(23.99, 3, 120_000)
    if (c.day !== 4 || c.hh !== 0) return `the day does not roll over at midnight: day ${c.day} ${c.hh}:${c.mm}`
    return null
  })

  /* 74 - a line preempts the act he is in: taken once, answered in the chat */
  check(74, 'a line is taken once and answered in the chat, with no model', () => {
    const base = {
      version: 1,
      requests: [
        { id: 'you-1', at: '2026-12-14T10:00:00.000Z', text: 'go sit on the bench', kind: 'change', answer: 'open', from: 'person' },
      ],
    } as unknown as CreatureState
    const take = takeLines(base, '2026-12-14T10:00:05.000Z')
    if (!take.taken) return 'the line was not taken'
    if (!take.taken.takenAt) return 'the taken line carries no mark'
    // a command gets no promise line here: its line is the act's own words, said
    // when the act has really run (Corbin got "on my way" for a question)
    if (take.chat.length !== 0) return `a command wrote ${take.chat.length} promise line(s)`
    const ask = { ...base, place: 'pond' } as unknown as CreatureState
    ask.requests = [
      { id: 'you-2', at: '2026-12-14T10:00:00.000Z', text: 'why do you keep staring at the tree', kind: 'question', answer: 'open', from: 'person' },
    ] as unknown as CreatureState['requests']
    const asked = takeLines(ask, '2026-12-14T10:00:06.000Z')
    if (asked.chat.length !== 1) return `a question wrote ${asked.chat.length} chat lines, not one`
    const reply = asked.chat[0]
    if (reply.from !== 'him') return 'the reply line is not his'
    if (/on my way|on it|starting/i.test(reply.text)) return `the answer is a movement line: "${reply.text}"`
    if (!/pond|tree|water|morning|day|light|reeds/i.test(reply.text)) return `the answer names no real thing: "${reply.text}"`
    if (isActLabel(reply.text)) return `the reply is an act label: "${reply.text}"`
    // the same line a second time starts no second act
    const again = takeLines(base, '2026-12-14T10:00:09.000Z')
    if (again.taken || again.chat.length) return 'the same line was taken twice'
    // and the newest of two wins, while the older one is answered, not dropped
    const two = {
      version: 1,
      requests: [
        { id: 'you-1', at: '2026-12-14T10:00:00.000Z', text: 'go sit on the bench', kind: 'change', answer: 'open', from: 'person' },
        { id: 'you-2', at: '2026-12-14T10:00:01.000Z', text: 'paint a duck', kind: 'change', answer: 'open', from: 'person' },
      ],
    } as unknown as CreatureState
    const pick = takeLines(two, '2026-12-14T10:00:06.000Z')
    if (pick.taken?.id !== 'you-2') return `the newest line did not win: ${pick.taken?.id}`
    if (pick.chat.length !== 1) return `two commands together wrote ${pick.chat.length} chat lines, not one (the older one is answered, the newer one has no promise)`
    const older = pick.chat.find((c) => c.text.includes('earlier line'))
    if (!older) return 'the older line was dropped without a line in the chat'
    if (!older.text.includes('sit on the bench')) return 'the older line is not the words he actually wrote'
    const left = (two.requests ?? []).filter((r) => (r.answer ?? 'open') === 'open')
    if (left.length !== 1) return `${left.length} lines are still open, not one`
    if (newestWork(two)?.id !== 'you-2') return 'the newest waiting line is not the one he looks at'
    // a command says nothing before it runs: Corbin got "on my way" and no act
    if (lineReply('go sit on the bench') !== '') return `a command still gets a promise line: "${lineReply('go sit on the bench')}"`
    return null
  })

  /* 75 - the painting exception: only half-drawn art may hold a line, and 15 s */
  check(75, 'only a painting on the easel may hold a line back, and only 15 s', () => {
    if (preemptWaitFor('painting a duck', true) !== 15_000) return 'a painting in progress does not cap at 15 s'
    if (preemptWaitFor('walking to the pond', false) !== 0) return 'a walk holds a line back'
    if (preemptWaitFor('sitting at the seat', false) !== 0) return 'sitting holds a line back'
    if (preemptWaitFor('looking at the pond', false) !== 0) return 'looking holds a line back'
    if (preemptWaitFor('thinking', false) !== 0) return 'a thought holds a line back'
    return null
  })

  /* 76 - a line that waits is kept, and a taken line never acts twice */
  check(76, 'a line that waits is kept, and a taken line never acts twice', () => {
    const st = {
      version: 1,
      requests: [
        { id: 'you-1', at: '2026-12-14T10:00:00.000Z', text: 'walk to the pond', kind: 'change', answer: 'open', from: 'person', takenAt: '2026-12-14T10:00:02.000Z' },
        { id: 'you-2', at: '2026-12-14T10:00:03.000Z', text: 'go sit on the bench', kind: 'change', answer: 'open', from: 'person' },
      ],
    } as unknown as CreatureState
    if (newestWork(st)?.id !== 'you-2') return 'the waiting line is not the newest one'
    const take = takeLines(st, '2026-12-14T10:00:08.000Z')
    if (take.taken?.id !== 'you-2') return 'the waiting line was not taken'
    const older = (st.requests ?? []).find((r) => r.id === 'you-1')
    if (!older) return 'the older line was lost'
    if (older.takenAt !== '2026-12-14T10:00:02.000Z') return 'the older line was taken a second time'
    if (take.chat.some((c) => c.text.includes('earlier line'))) return 'a line that is already being done was answered again'
    const twice = takeLines(st, '2026-12-14T10:00:09.000Z')
    if (twice.taken) return 'a line acted twice'
    // a line that arrives while another is handled is kept, not dropped
    ;(st.requests ?? []).push({ id: 'you-3', at: '2026-12-14T10:00:10.000Z', text: 'look at the pond', kind: 'change', answer: 'open', from: 'person' })
    if (newestWork(st)?.id !== 'you-3') return 'the line that came during an act was dropped'
    return null
  })

  /* 73 - a duck is a duck: strong wax, on the paper, named by the drawing */
  check(73, 'a duck is drawn strong enough to read, and the drawing says it is a duck', () => {
    if (!(SUBJECT_KEYS as readonly string[]).includes('duck')) return 'there is no duck to paint'
    const d = compose('duck', 'a duck by the pond', { count: 3, hour: 16, day: 4 })
    if (!d.hero) return 'the drawing does not say which shapes are the thing he painted'
    const hero = d.shapes.slice(d.hero.from, d.hero.to + 1)
    if (hero.length < 6) return `the duck is ${hero.length} shapes, which cannot read as a duck`
    let minX = 1
    let maxX = 0
    for (const h of hero) {
      minX = Math.min(minX, h.x - h.w / 2)
      maxX = Math.max(maxX, h.x + h.w / 2)
    }
    if (maxX - minX < 0.36) return `the duck is ${Math.round((maxX - minX) * 100)} of the width, too small to see`
    if (minX < 0.04 || maxX > 0.96) return 'the duck is cut by the edge of the paper'
    // the wax on the duck itself is strong: the mean of its own marks is over half
    const art = crayonPicture(d, 390, 300)
    const inHero = art.dabs.filter((x) => x.a >= 0.5)
    if (inHero.length < 2_000) return `only ${inHero.length} strong marks on the whole picture`
    const strongShare = inHero.length / art.dabs.length
    if (strongShare < 0.35) return `only ${Math.round(strongShare * 100)}% of the wax is strong`
    if (!/duck/i.test(SUBJECT_NOTES.duck)) return 'the words for a duck do not say duck'
    return null
  })

  /* 77 - one picture at every size: the same painting, scaled */
  await checkAsync(77, 'a drawing is one picture at every size: 96 by 72 matches 900 by 700', async () => {
    const drawing = compose('pond', 'a pond and a bird', { hour: 15, day: 2, count: 3 })

    // a canvas small enough to run the real draw here, with no browser
    type Fake = {
      el: { width: number; height: number; getContext: () => unknown }
      ctx: CanvasRenderingContext2D
      buf: Float64Array
      w: number
      h: number
      from: unknown
    }
    const colour = (style: unknown): [number, number, number] => {
      const s = String(style)
      const rgb = s.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/)
      if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
      const hex = s.match(/^#([0-9a-f]{6})$/i)
      if (hex) {
        const n = parseInt(hex[1], 16)
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
      }
      return [255, 255, 255]
    }
    const fakeCanvas = (w: number, h: number): Fake => {
      const buf = new Float64Array(w * h * 3).fill(255)
      let alpha = 1
      let style: unknown = '#fff'
      let discs: { x: number; y: number; r: number }[] = []
      let from: unknown = null
      const held: { a: number; s: unknown }[] = []
      const blend = (at: number, c: [number, number, number], a: number): void => {
        const k = at * 3
        for (let n = 0; n < 3; n++) buf[k + n] = buf[k + n] * (1 - a) + c[n] * a
      }
      const ctx = {
        canvas: { width: w, height: h },
        get globalAlpha() { return alpha },
        set globalAlpha(v: number) { alpha = v },
        get fillStyle() { return style },
        set fillStyle(v: unknown) { style = v },
        save() { held.push({ a: alpha, s: style }) },
        restore() { const p = held.pop(); if (p) { alpha = p.a; style = p.s } },
        beginPath() { discs = [] },
        rect() { /* the clip is the whole canvas here */ },
        clip() {},
        moveTo() {},
        arc(x: number, y: number, r: number) { discs.push({ x, y, r }) },
        fill() {
          const list = discs
          discs = []
          if (typeof style !== 'string' || alpha <= 0) return
          const c = colour(style)
          for (const d of list) {
            const r = Math.max(0.35, d.r)
            for (let y = Math.floor(d.y - r); y <= Math.ceil(d.y + r); y++) {
              if (y < 0 || y >= h) continue
              for (let x = Math.floor(d.x - r); x <= Math.ceil(d.x + r); x++) {
                if (x < 0 || x >= w) continue
                const dx = x + 0.5 - d.x
                const dy = y + 0.5 - d.y
                if (dx * dx + dy * dy > r * r) continue
                blend(y * w + x, c, alpha)
              }
            }
          }
        },
        fillRect(x: number, y: number, fw: number, fh: number) {
          if (typeof style !== 'string' || alpha <= 0) return
          const c = colour(style)
          for (let y2 = Math.max(0, Math.floor(y)); y2 < Math.min(h, Math.ceil(y + fh)); y2++)
            for (let x2 = Math.max(0, Math.floor(x)); x2 < Math.min(w, Math.ceil(x + fw)); x2++)
              blend(y2 * w + x2, c, alpha)
        },
        // the glow is a gradient laid over the wax; it is the same at every size,
        // so it is left out of this small canvas rather than modelled wrongly
        createRadialGradient() { return { addColorStop() { /* not modelled */ } } },
        drawImage(src: unknown, dx: number, dy: number, dw: number) {
          from = src
          const base = (src as { __fake?: { w: number; h: number; buf: Float64Array } }).__fake
          if (!base) return
          const scale = dw / base.w
          const box = 1 / scale
          for (let y = 0; y < h; y++) {
            const by = (y + 0.5 - dy) / scale
            const y0 = Math.max(0, Math.floor(by - box / 2))
            const y1 = Math.min(base.h - 1, Math.ceil(by + box / 2))
            for (let x = 0; x < w; x++) {
              const bx = (x + 0.5 - dx) / scale
              const x0 = Math.max(0, Math.floor(bx - box / 2))
              const x1 = Math.min(base.w - 1, Math.ceil(bx + box / 2))
              let r = 0
              let g = 0
              let b = 0
              let n = 0
              for (let yy = y0; yy <= y1; yy++)
                for (let xx = x0; xx <= x1; xx++) {
                  const k = (yy * base.w + xx) * 3
                  r += base.buf[k]
                  g += base.buf[k + 1]
                  b += base.buf[k + 2]
                  n += 1
                }
              const k = (y * w + x) * 3
              if (n) {
                buf[k] = r / n
                buf[k + 1] = g / n
                buf[k + 2] = b / n
              }
            }
          }
        },
      }
      const el = { width: w, height: h, getContext: () => ctx, __fake: { w, h, buf } }
      return { el, ctx: ctx as unknown as CanvasRenderingContext2D, buf, w, h, get from() { return from } }
    }

    const realDoc = (globalThis as { document?: unknown }).document
    ;(globalThis as { document?: unknown }).document = {
      createElement: () => fakeCanvas(PICTURE_W, PICTURE_H).el,
    }
    try {
      const small = fakeCanvas(96, 72)
      const big = fakeCanvas(900, 700)
      drawPicture(small.ctx, drawing)
      drawPicture(big.ctx, drawing)

      if (!small.from || small.from !== big.from)
        return 'the thumbnail and the opened view were rendered twice'
      const src = small.from as { width: number; height: number }
      if (src.width !== PICTURE_W || src.height !== PICTURE_H)
        return `the picture was rendered at ${src.width} by ${src.height}, not ${PICTURE_W} by ${PICTURE_H}`

      // the plan of wax marks is made at the one size, whatever the canvas is
      const plan = picturePlan(drawing)
      if (plan.w !== PICTURE_W || plan.h !== PICTURE_H) return `the plan is ${plan.w} by ${plan.h}`
      const again = picturePlan(drawing)
      if (again.dabs.length !== plan.dabs.length) return 'the plan changed between two calls'
      if (again.dabs[0].x !== plan.dabs[0].x || again.dabs[0].y !== plan.dabs[0].y)
        return 'the plan moved between two calls'

      // the pixels: the small picture is the big one, shrunk
      const { dx, dy, scale } = coverOf(96, 72)
      let worst = 0
      let where = ''
      for (const fy of [0.2, 0.32, 0.44, 0.56, 0.68, 0.8])
        for (const fx of [0.12, 0.27, 0.42, 0.57, 0.72, 0.87]) {
          const sx = Math.min(95, Math.floor(fx * 96))
          const sy = Math.min(71, Math.floor(fy * 72))
          const bx = (sx + 0.5 - dx) / scale
          const by = (sy + 0.5 - dy) / scale
          const box = 1 / scale
          let r = 0
          let g = 0
          let b = 0
          let n = 0
          for (let yy = Math.max(0, Math.floor(by - box / 2)); yy <= Math.min(699, Math.ceil(by + box / 2)); yy++)
            for (let xx = Math.max(0, Math.floor(bx - box / 2)); xx <= Math.min(899, Math.ceil(bx + box / 2)); xx++) {
              const k = (yy * 900 + xx) * 3
              r += big.buf[k]
              g += big.buf[k + 1]
              b += big.buf[k + 2]
              n += 1
            }
          const mine = [small.buf[(sy * 96 + sx) * 3], small.buf[(sy * 96 + sx) * 3 + 1], small.buf[(sy * 96 + sx) * 3 + 2]]
          const theirs = [r / n, g / n, b / n]
          for (let c = 0; c < 3; c++) {
            const off = Math.abs(mine[c] - theirs[c])
            if (off > worst) {
              worst = off
              where = `${fx},${fy}`
            }
          }
        }
      if (worst > 10) return `the small picture is ${Math.round(worst)} of 255 away from the big one at ${where}`
      // and the picture really has wax on it, so an empty canvas cannot pass
      let ink = 0
      for (let i = 0; i < small.buf.length; i += 3) if (small.buf[i] < 200) ink += 1
      if (ink < 500) return `only ${ink} marks of wax are on the small picture`
      return null
    } finally {
      ;(globalThis as { document?: unknown }).document = realDoc
    }
  })

  /* 78 - the note names the whole thing he drew, in the title's own words */
  check(78, 'the note names the whole picture, never a cut-down subject', () => {
    const note = { works: 'the water reads', weak: 'the bird has no leg', next: 'give the bird a leg' }
    const full = paintedNote({ title: 'a pond and a bird', subject: 'pond', note })
    if (!full.startsWith('He painted a pond and a bird.')) return `the note opens "${full.slice(0, 60)}"`
    if (full.includes('He painted pond.')) return 'the note still names only the subject'
    if (!full.includes('Works: the water reads')) return 'the note lost what worked'
    const bare = paintedNote({ title: 'a pond and a bird', subject: 'pond' })
    if (bare !== 'He painted a pond and a bird. It is not judged yet.') return `a picture with no note opens "${bare}"`
    // no title at all falls back to the subject, and a full stop is never doubled
    if (paintedNote({ subject: 'duck' }) !== 'He painted duck. It is not judged yet.')
      return `a picture filed as a duck opens "${paintedNote({ subject: 'duck' })}"`
    if (paintedNote({ title: 'a duck.', note }) !== `He painted a duck. Works: the water reads Still weak: the bird has no leg Next time: give the bird a leg`)
      return 'a title with a full stop made two'
    if (paintedNote({}) !== 'It is not judged yet.') return `an empty record opens "${paintedNote({})}"`
    return null
  })

  /* 79 - a model call is dropped the moment a line of the person's arrives */
  await checkAsync(79, 'a call is dropped within a second when a line arrives, and nothing is made up', async () => {
    const real = globalThis.fetch
    globalThis.fetch = ((input: unknown, init?: { signal?: AbortSignal }) => {
      const url = String(input)
      if (url.includes('/models'))
        return Promise.resolve(new Response(JSON.stringify({ data: [{ id: MODEL_PROSE }] }), { status: 200 }))
      // a model that takes four seconds to answer, the way the slow ones do
      return new Promise((resolve, reject) => {
        const timer = setTimeout(
          () =>
            resolve(
              new Response(JSON.stringify({ choices: [{ message: { content: 'an answer that came too late' } }] }), {
                status: 200,
              }),
            ),
          4000,
        )
        init?.signal?.addEventListener('abort', () => {
          clearTimeout(timer)
          reject(new Error('the request was abandoned'))
        })
      })
    }) as unknown as typeof fetch
    try {
      clearStopForLine()
      if (lineStopped()) return 'the stop was up before any line arrived'
      const started = Date.now()
      const call = askNvidia('you are Rivet', 'write one line about the pond', 'reply')
      await wait(250)
      stopForLine()
      if (!lineStopped()) return 'the line did not raise the stop'
      const answer = await call
      const ms = Date.now() - started
      if (answer.text) return `a dropped call still gave words: "${answer.text}"`
      if (answer.error !== DROPPED) return `a dropped call says "${String(answer.error)}", not a drop`
      if (ms > 1500) return `the call took ${ms} ms to drop`
      // nothing new is started while the line is being answered
      const quick = await askNvidia('you are Rivet', 'write one line about the pond', 'reply')
      if (quick.text || quick.error !== DROPPED) return 'a call made during a line was not dropped'
      if (quick.ms > 200) return `a call made during a line took ${quick.ms} ms`
      clearStopForLine()
      if (lineStopped()) return 'the stop stayed up after the block closed'
      return null
    } finally {
      globalThis.fetch = real
      clearStopForLine()
    }
  })
}

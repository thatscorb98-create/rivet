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
 *  Check 39: a trait is a whole clause, never one that stops on a hanging word. */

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
}

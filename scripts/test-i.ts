/** Check 27: every thought is kept in his own words, with its time.
 *  Check 28: the person's written answer becomes a thought and closes his question.
 *  Check 29: an answered question closes, and a question no one answered is let go.
 *  Check 30: the question he asks is open, never a yes or no.
 *  Check 31: a request or a change of direction carries on what he was thinking. */

import { blank, check } from './testkit'
import { defaultSoul } from '../shared/soul'
import type { Offer } from './mind/manifest'
import { keepThought } from './mind/loop'
import { closeAsks } from './mind/wishes'
import { applySignals } from './signals'
import { isOpenQuestion, validate } from './mind/decide'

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
}

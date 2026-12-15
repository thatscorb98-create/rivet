/**
 * Check 98: the statue is his choice: his subject and his reason are stored in
 *            his own words, and an empty choice is refused.
 *  Check 99: one act works one step, five acts finish the stone, and a finished
 *            statue takes no more work.
 *  Check 100: the sculpt offer is at the sandbox and nowhere else, and the sand
 *             still offers other real acts while the statue is unfinished.
 *  Check 101: the numbers the mesh reads grow with the step, so a new step is
 *             visible.
 *  Check 102: nothing is made up for him: no request of the person and no empty
 *             words can put a subject on the stone.
 */

import { blank, check } from './testkit'
import { defaultSoul } from '../shared/soul'
import { offersOf } from './mind/manifest'
import {
  STATUE_STAGES,
  beginStatue,
  statueLine,
  statueOf,
  statueParts,
  statueWords,
  workStatue,
} from '../shared/statue'

const view = (place: string) => {
  const s = blank()
  s.place = place
  return { state: s, soul: defaultSoul() }
}

export async function run(): Promise<void> {
  check(98, 'the statue is his choice and his reason, in his own words', () => {
    const s = blank()
    const now = new Date('2026-12-14T16:00:00.000Z')
    const made = beginStatue(s, 'the bean I grew', 'it came up out of nothing that I could see', now)
    if (!made) return 'his own choice was refused'
    const kept = statueOf(s)
    if (!kept) return 'the statue is not in his file'
    if (kept.subject !== 'the bean I grew') return `the subject is "${kept.subject}"`
    if (kept.reason !== 'it came up out of nothing that I could see') return `the reason is "${kept.reason}"`
    if (kept.stage !== 0) return `a new statue is at step ${kept.stage}`
    if (kept.at !== now.toISOString()) return `it was begun at ${kept.at}, not ${now.toISOString()}`
    // an empty choice is no choice: nothing is named for him
    if (beginStatue(blank(), '', 'a reason with no thing', new Date()) !== null) return 'a subject was accepted with no words'
    if (beginStatue(blank(), 'a thing', '   ', new Date()) !== null) return 'a reason of spaces was accepted'
    if (beginStatue(blank(), '...', 'a real reason', new Date()) !== null) return 'punctuation was accepted as a thing he honours'
    return null
  })

  check(99, 'one act works one step, and five steps finish the statue', () => {
    const s = blank()
    const at = (min: number) => new Date(Date.parse('2026-12-14T17:00:00.000Z') + min * 60_000)
    beginStatue(s, 'the old tree', 'it was here before me and it will be here after', at(0))
    const stages: number[] = []
    for (let i = 1; i <= STATUE_STAGES; i++) {
      const r = workStatue(s, at(i))
      if (!r) return `step ${i} was refused`
      if (r.stage !== i) return `step ${i} came out as step ${r.stage}`
      if (r.words !== statueWords(i)) return `step ${i} says "${r.words}"`
      stages.push(r.stage)
    }
    if (stages.join(',') !== '1,2,3,4,5') return `the steps were ${stages.join(',')}`
    const done = statueOf(s)
    if (!done) return 'the statue went missing'
    if (done.stage !== STATUE_STAGES) return `a finished statue is at step ${done.stage}`
    if (!done.doneAt) return 'a finished statue has no time it was finished'
    if (done.log.length !== STATUE_STAGES + 1) return `the log holds ${done.log.length} lines, not ${STATUE_STAGES + 1}`
    if (workStatue(s, at(9)) !== null) return 'a finished statue took another step'
    if (!/finished/.test(statueLine(done))) return `the line does not say it is finished: ${statueLine(done)}`
    return null
  })

  check(100, 'the sculpture is offered at the sand and never blocks his other acts', () => {
    const sand = view('sandbox')
    const first = offersOf(sand)
    if (!first.can.some((o) => o.name === 'sculpt')) return 'no sculpt at the sandbox'
    // the offer names no subject for him: he has to bring his own words
    const offer = first.can.find((o) => o.name === 'sculpt')!
    if (!offer.needsParam) return 'the sculpt offer needs no words from him'
    if (!/"subject"/.test(offer.line) || !/"because"/.test(offer.line)) return `the offer does not ask for his words: ${offer.line}`
    // other real acts are still on the list beside it
    const others = first.can.filter((o) => o.name !== 'sculpt').map((o) => o.name)
    if (!others.includes('walk') || !others.includes('think')) return `the sandbox offers only ${others.join(', ')}`
    // away from the sand it is not offered, and the reason is on the cannot list
    const away = offersOf(view('studio'))
    if (away.can.some((o) => o.name === 'sculpt')) return 'sculpt was offered away from the sand'
    if (!away.cannot.some((c) => c.name === 'sculpt' && /not there/.test(c.why))) return 'the reason it cannot be done is missing'
    // while the statue is unfinished the other acts stay on offer
    const s = blank()
    s.place = 'sandbox'
    beginStatue(s, 'the pond', 'it holds the sky better than my paper does', new Date())
    const mid = offersOf({ state: s, soul: defaultSoul() })
    if (!mid.can.some((o) => o.name === 'sculpt')) return 'an unfinished statue is no longer on offer'
    if (mid.can.length < 3) return `only ${mid.can.length} acts are on offer beside the statue`
    // and when it is finished the sand goes back to the rest of the yard
    const done = blank()
    done.place = 'sandbox'
    beginStatue(done, 'the pond', 'it holds the sky', new Date())
    for (let i = 0; i < STATUE_STAGES; i++) workStatue(done, new Date())
    const after = offersOf({ state: done, soul: defaultSoul() })
    if (after.can.some((o) => o.name === 'sculpt')) return 'a finished statue is still on offer'
    if (!after.cannot.some((c) => c.name === 'sculpt')) return 'the finished statue is not on the cannot list either'
    return null
  })

  check(101, 'the step of the stone is visible: the numbers grow', () => {
    let lastH = -1
    let lastPieces = -1
    for (let n = 0; n <= STATUE_STAGES; n++) {
      const p = statueParts(n)
      if (p.height <= lastH) return `step ${n} is not taller than step ${n - 1} (${p.height})`
      if (p.pieces < lastPieces) return `step ${n} has fewer pieces than step ${n - 1}`
      lastH = p.height
      lastPieces = p.pieces
    }
    if (!statueParts(4).head) return 'the head is not there at step 4'
    if (statueParts(3).head) return 'the head is there too early'
    if (!statueParts(STATUE_STAGES).arms) return 'the arms are not there at the last step'
    if (statueParts(99).height !== statueParts(STATUE_STAGES).height) return 'a step past the end is taller than the last one'
    if (statueWords(STATUE_STAGES) !== statueWords(99)) return 'the words past the end are not the last step'
    return null
  })

  check(102, 'nothing is made up for him: no request and no empty words name the stone', () => {
    const s = blank()
    // the person may ask for anything at all: a request is not his choice
    s.requests = [
      { id: 'you-s', at: new Date().toISOString(), text: 'make a statue of a rabbit', kind: 'change', answer: 'open', from: 'person' },
    ]
    offersOf({ state: s, soul: defaultSoul() })
    if (statueOf(s)) return 'a request of the person put a subject on the stone'
    // no words at all, and words that are only space, leave no statue
    if (beginStatue(s, '', '', new Date()) !== null) return 'an empty choice was stored'
    if (statueOf(s)) return 'the empty choice left a statue behind'
    if (workStatue(s, new Date()) !== null) return 'work was done on a statue that does not exist'
    // his own long words are kept, cut, never rewritten
    const long = 't'.repeat(80)
    const made = beginStatue(s, long, 'because it stayed', new Date())
    if (!made) return 'his own long subject was refused'
    if (made.subject !== 't'.repeat(60)) return `the subject was kept as ${made.subject.length} letters`
    if (made.subject.trim() !== made.subject) return 'the subject was stored with space round it'
    return null
  })
}

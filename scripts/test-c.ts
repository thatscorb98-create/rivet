/** Checks 13 to 15: his pages, a wish he was granted, and something he is on for days. */

import { join } from 'node:path'
import { blank, check, made, root } from './testkit'
import { defaultSoul } from '../shared/soul'
import { perform } from './mind/act'
import { factsOf, offersOf, yardPlaceOf } from './mind/manifest'
import { newWish, buildWishes } from './mind/wishes'
import { fadeObsessions, liveObsessions, startObsession } from '../shared/mind'

export const run = (): void => {
  /* 13 — paintings, pages, journal, requests and the gallery still work */
  check(13, 'his paintings, pages, journal, requests and gallery still work', () => {
    const a = blank()
    const s = defaultSoul()
    const now = new Date('2026-12-21T15:00:00.000Z')
    ;(a as unknown as { trace?: unknown[] }).trace = [
      { at: '2026-12-21T14:54:00.000Z', action: 'walk', place: 'garden' },
      { at: '2026-12-21T14:56:00.000Z', action: 'water', place: 'garden' },
      { at: '2026-12-21T14:58:00.000Z', action: 'plant', place: 'garden' },
      { at: '2026-12-21T14:59:00.000Z', action: 'tidy', place: 'studio' },
    ]
    perform({
      state: a,
      soul: s,
      action: 'paint',
      params: { subject: 'pond', title: 'still water' },
      now,
      madeDir: join(root, 'made'),
      secs: 60,
    })
    // a page is written at the desk, so he walks there first
    a.place = 'journal'
    const page = perform({
      state: a,
      soul: s,
      action: 'page',
      params: {
        title: 'what the yard did',
        words:
          'I wrote this down at the desk, with the paper cold under my hand and the light going off the water. ' +
          'The yard did nothing at all today and I am still writing about it, which is the way it goes. I do not mind.',
      },
      now,
      madeDir: join(root, 'made'),
      secs: 60,
    })
    if (!page.success) return `the page failed: ${page.message}`
    const write = perform({
      state: a,
      soul: s,
      action: 'write',
      params: { words: 'The paper was cold and the pencil was where I left it.' },
      now,
      madeDir: join(root, 'made'),
      secs: 40,
    })
    if (!write.success) return `the journal failed: ${write.message}`
    a.place = 'board'
    const pin = perform({
      state: a,
      soul: s,
      action: 'pin',
      params: { words: 'the water went flat before the rain came' },
      now,
      madeDir: join(root, 'made'),
      secs: 25,
    })
    if (!pin.success) return `the board failed: ${pin.message}`
    const ask = perform({
      state: a,
      soul: s,
      action: 'ask',
      params: { words: 'a second blue crayon', question: 'what would you keep if the yard were yours?' },
      now,
      madeDir: join(root, 'made'),
      secs: 20,
    })
    if (!ask.success) return `the request failed: ${ask.message}`
    const facts = factsOf({ state: a, soul: s })
    if (!facts.painting) return 'the last painting is not in the facts'
    if (!(a.journal ?? []).length) return 'the journal is empty'
    if (!(a.board ?? []).length) return 'the board is empty'
    if (!a.ask) return 'his question is not in his file'
    if (!a.ask.text.endsWith('?')) return `his question is not a question: "${a.ask.text}"`
    if (!(a.chat ?? []).some((c) => c.from === 'him')) return 'his question is not in the chat'
    if (!made(a).some((m) => m.href)) return 'the page has no path in the site'
    if (yardPlaceOf(a.place).key !== 'board') return 'the place is not the one he walked to'
    return null
  })

  /* 14 — a wish the person approved is built, and he can use it */
  check(14, 'a wish the person approved is built and can be used', () => {
    const a = blank()
    a.place = 'middle'
    const s = defaultSoul()
    const now = new Date()
    a.requests = [{ id: 'r-1', at: now.toISOString(), text: 'a railway you can ride', kind: 'thing', answer: 'yes', from: 'him' }]
    newWish(a, 'a railway you can ride', 'to go round the yard', now, 'r-1')
    if (!buildWishes(a, s, now).length) return 'nothing was built'
    const wish = (a.wishes ?? [])[0] as { status?: string; build?: string; uses?: number }
    if (wish.status !== 'built') return `the wish is ${wish.status}`
    const { can } = offersOf({ state: a, soul: s })
    if (!can.some((o) => o.name === 'use')) return 'the railway is not on offer where it stands'
    const r = perform({ state: a, soul: s, action: 'use', params: { what: 'the railway' }, now, madeDir: join(root, 'made'), secs: 45 })
    if (!r.success) return `the use failed: ${r.message}`
    if ((wish.uses ?? 0) !== 1) return 'the use was not counted'
    if (!r.observations.length) return 'the world gave him nothing to see'
    return null
  })

  /* 15 — an obsession lasts days and then fades on its own */
  check(15, 'an obsession lasts days and fades on its own', () => {
    const a = blank()
    const now = new Date()
    if (!startObsession(a, 'what the pond does at night', 'it keeps coming back', now)) return 'it was not taken up'
    if (liveObsessions(a, now).length !== 1) return 'it is not live now'
    const later = new Date(now.getTime() + 2 * 86_400_000)
    if (liveObsessions(a, later).length !== 1) return 'it faded too soon'
    const muchLater = new Date(now.getTime() + 4 * 86_400_000)
    if (liveObsessions(a, muchLater).length !== 0) return 'it never faded'
    const gone = fadeObsessions(a, muchLater)
    if (gone.length !== 1) return 'the faded one was not recorded'
    return null
  })
}

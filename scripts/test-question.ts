/**
 * Focused checks for piece 82: short questions and a fetch path that answers.
 * Fetch tests use recorded local pages only; no live network and no model call.
 */
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Circle, CreatureState, Cult, Custom, Rite } from '../shared/types'
import {
  ensurePiece82,
  enforceComputerCaps,
  askableSearchPhrase,
  looksCutFragment,
  questionForRobot,
  shortSearchPhrase,
  takeComputerTurn,
  wikipediaSearchUrl,
  wikipediaSummaryUrl,
  SOURCE_LABELS,
  MAX_ATTEMPTS_PER_SESSION,
} from './mind/computer'
import { ensurePiece78 } from './mind/ideas'
import { ensurePiece79 } from './mind/politics'
import { ensurePiece80 } from './mind/belief'

const DAY = 23
const T0 = new Date('2026-12-29T06:30:00.000Z')
const ISO = T0.toISOString()
const atDay = (day: number, hour = 6): Date => new Date(T0.getTime() + (day - DAY) * 86_400_000 + (hour - 6) * 3_600_000)
const fixture = (name: string): string => readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)), 'utf8')
const sidewalkHtml = fixture('p81-sidewalk.html')

const circle = (over: Partial<Circle> = {}): Circle => ({
  id: 'circle-easel',
  at: ISO,
  day: DAY,
  name: 'The Easel Circle',
  ideaId: 'idea-artstudio',
  ideaWords: 'we should paint the artstudio',
  members: ['Rivet', 'Moss', 'Pip'],
  custom: 'paint the same subject',
  category: 'paint',
  subject: 'the artstudio',
  status: 'live',
  left: [],
  customs: [],
  ...over,
})

const custom = (id: string, words: string, over: Partial<Custom> = {}): Custom => ({
  id,
  circleId: 'circle-easel',
  circleName: 'The Easel Circle',
  words,
  place: 'sidewalk',
  placeLabel: 'sidewalk',
  category: 'bench',
  kindKey: `job:${id}`,
  members: ['Rivet', 'Moss', 'Pip'],
  memberCount: 3,
  firstDay: 22,
  lastDay: 23,
  count: 6,
  days: [22, 23],
  status: 'live',
  createdDay: 22,
  occurrences: [
    { at: atDay(22).toISOString(), day: 22, names: ['Rivet', 'Moss', 'Pip'], source: 'sharedJob', sourceId: `job-${id}-1`, text: words },
    { at: atDay(23).toISOString(), day: 23, names: ['Rivet', 'Moss', 'Pip'], source: 'sharedJob', sourceId: `job-${id}-2`, text: words },
  ],
  refs: [
    { source: 'sharedJob', id: `job-${id}-1`, at: atDay(22).toISOString(), day: 22, text: words, names: ['Rivet', 'Moss', 'Pip'] },
    { source: 'sharedJob', id: `job-${id}-2`, at: atDay(23).toISOString(), day: 23, text: words, names: ['Rivet', 'Moss', 'Pip'] },
  ],
  ...over,
})

const fresh = (over: Partial<CreatureState> = {}): CreatureState =>
  ({
    version: 5,
    name: 'Rivet',
    day: DAY,
    hour: 6,
    localDate: '2026-12-29',
    lastTick: ISO,
    place: 'netcafe',
    sleeping: false,
    thought: '',
    activity: 'at the internet cafe',
    memory: [],
    neighbours: [
      { id: 'cog', name: 'Cog', place: 'netcafe', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'pip', name: 'Pip', place: 'netcafe', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'moss', name: 'Moss', place: 'netcafe', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
      { id: 'ruby', name: 'Ruby', place: 'netcafe', shelves: { DID: [], LIKE: [], LEARNED: [], WANT: [], ME: [] } },
    ],
    robotEvents: [],
    showings: [],
    ideas: [],
    circles: [circle()],
    rules: [],
    sharedJobs: [],
    customs: [],
    beliefs: [],
    cults: [],
    societyHistory: [],
    ...over,
  }) as unknown as CreatureState

const jsonResult = (body: unknown, status = 200) => {
  const text = JSON.stringify(body)
  return { text, status, bytes: Buffer.byteLength(text, 'utf8') }
}

export function run(): void {
  // 1. A long journal line becomes a short whole-word phrase; filler and dates go.
  {
    const FAILED_LIVE =
      'I am Rivet, a small robot in my little world, and at 00:30 on day 23 I am looking at my own day. Today I pressed a row of bean seeds into a warm tray in the greenhouse, and I looked up. I want to see what the easel will choose. What stays on my mind is the view. Right now wonder is the strongest of '
    const phrase = shortSearchPhrase(FAILED_LIVE)
    assert.equal(phrase, 'row bean seeds warm tray greenhouse', 'the exact failing live cause becomes a garden-row short phrase, not records')
    assert.ok(!phrase.includes('record') && !phrase.includes('row o'), 'the phrase names the garden row and has no cut word')
    assert.equal(askableSearchPhrase(phrase), true, 'a two-or-more real word phrase is askable')
    const CUT_LIVE = 'I am Rivet, a small robot in my little world, and at 00:30 on day 23 I am looking at my own day. Today I pressed a row o'
    const cutPhrase = shortSearchPhrase(CUT_LIVE)
    assert.equal(askableSearchPhrase(cutPhrase), false, 'a phrase from the cut string is too short and is not asked')
    assert.equal(looksCutFragment(CUT_LIVE), true, 'the cut string is detected as ending mid-thought')
    assert.equal(askableSearchPhrase('row'), false, 'one real word is never asked')
    assert.equal(askableSearchPhrase(shortSearchPhrase('pressed row')), false, 'the old broken phrase asks nothing')
    assert.equal(askableSearchPhrase('the end of'), false, 'a fragment ending mid-thought asks nothing')
    const words = phrase.split(' ')
    assert.ok(words.length >= 2 && words.length <= 6, 'long journal line becomes a phrase of 2 to 6 words')
    assert.equal(phrase, phrase.toLowerCase(), 'phrase is lowercase')
    for (const bad of ['i', 'am', 'my', 'rivet', 'little', 'world', 'day', 'today', '00', '30', 'o']) {
      assert.ok(!words.includes(bad), `filler or date or cut fragment removed: ${bad}`)
    }
    assert.ok(!/[0-9'"]/.test(phrase), 'no digits, quotes or day counters')
    for (const w of words) assert.ok(FAILED_LIVE.toLowerCase().includes(w), `whole word comes from the live string: ${w}`)

    const longLine =
      'I am Rivet, a small robot in my little world, and today at 18:45 on day 23 I am looking at my own day and I painted the big art studio window together with my friends after breakfast'
    const cut = shortSearchPhrase(longLine)
    const cutWords = cut.split(' ')
    assert.ok(cutWords.length >= 2 && cutWords.length <= 6, 'a still longer phrase is cut to 2 to 6 words')
    assert.ok(!cut.endsWith('brea'), 'never cut mid-word')
    const sourceTokens: string[] = longLine.toLowerCase().match(/[a-z]+/g) || []
    for (const w of cutWords) assert.ok(sourceTokens.includes(w), `cut phrase keeps whole source words: ${w}`)
    assert.equal(shortSearchPhrase('beekeeping'), 'beekeeping', 'a one-word encyclopedic phrase stays whole')
  }

  // 2. Wikipedia REST summary is first; a good answer lands with real excerpt and attempt log.
  {
    const state = fresh({ customs: [custom('custom-bees', 'beekeeping honey bees')], circles: [] })
    const urls: string[] = []
    const summaryText = JSON.stringify({
      title: 'Beekeeping',
      extract: 'Beekeeping is the practice of keeping honey bees in hives for honey and pollination.',
      content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Beekeeping' } },
    })
    const fetchPage = (url: string) => {
      urls.push(url)
      return { text: summaryText, status: 200, bytes: Buffer.byteLength(summaryText, 'utf8') }
    }
    const res = takeComputerTurn(state, 'Moss', T0, { fetchPage })
    assert.equal(res.status, 'done', 'Wikipedia summary gives a real turn')
    assert.equal(res.question!.asked, 'beekeeping honey bees', 'question stores exact short words sent')
    assert.equal(res.question!.cause.text, 'beekeeping honey bees', 'full cause kept')
    assert.equal(urls.length, 1, 'Wikipedia summary is the first and only try when it works')
    assert.ok(urls[0].startsWith('https://en.wikipedia.org/api/rest_v1/page/summary/'), 'first source is Wikipedia REST summary')
    const s = state.computer!.sessions[0]
    assert.equal(s.attempts!.length, 1, 'one attempt stored')
    assert.equal(s.attempts![0].source, 'wikipedia-summary', 'attempt records Wikipedia summary source')
    assert.equal(s.attempts![0].status, 200, 'attempt records HTTP status')
    assert.ok(s.attempts![0].bytes > 0, 'attempt records bytes')
    assert.equal(s.attempts![0].at, ISO, 'attempt records fetch time')
    assert.equal(s.page!.source, 'wikipedia-summary', 'page records source used')
    const l = state.computer!.learnings[0]
    assert.ok(l.outcome === 'answered' || l.outcome === 'partly', 'a good fetch lands as answered or partly')
    assert.ok(l.excerpt.includes('honey bees'), 'learning keeps a real excerpt')
    assert.ok(l.words.includes(`"${l.excerpt}"`), 'learning quotes the exact real excerpt')
    assert.equal(l.source, 'wikipedia-summary', 'learning records source used')
    assert.equal(l.asked, 'beekeeping honey bees', 'learning keeps what was asked')
  }

  // 3. Search API fallback when the phrase is not an exact title.
  {
    const state = fresh({ customs: [custom('custom-bees', 'keeping honey bees')], circles: [] })
    const urls: string[] = []
    const fetchPage = (url: string) => {
      urls.push(url)
      if (url.includes('/page/summary/')) {
        if (url.includes('Beekeeping')) {
          return jsonResult({ title: 'Beekeeping', extract: 'Beekeeping is the practice of keeping honey bees in hives.' })
        }
        return jsonResult({ type: 'not_found', title: 'Not found' }, 404)
      }
      if (url.includes('list=search')) {
        return jsonResult({
          query: {
            search: [{ title: 'Beekeeping', snippet: '<span class="searchmatch">Beekeeping</span> is keeping honey bees in hives.' }],
          },
        })
      }
      return { text: null, status: 404, bytes: 0 }
    }
    const res = takeComputerTurn(state, 'Moss', T0, { fetchPage })
    assert.equal(res.status, 'done', 'search API fallback finds a real page')
    assert.ok(urls[0].startsWith('https://en.wikipedia.org/api/rest_v1/page/summary/'), 'summary tried first')
    assert.ok(urls[1].startsWith('https://en.wikipedia.org/w/api.php?') && urls[1].includes('list=search'), 'search API tried second')
    assert.ok(urls[2].includes('Beekeeping'), 'REST summary of the found title is fetched')
    const s = state.computer!.sessions[0]
    assert.equal(s.attempts!.length, 3, 'all three Wikipedia attempts stored')
    assert.equal(s.attempts![0].status, 404, 'failed summary attempt keeps real 404 status')
    assert.equal(s.attempts![1].source, 'wikipedia-search', 'search attempt source stored')
    assert.equal(s.attempts![1].status, 200, 'search attempt status stored')
    assert.equal(s.page!.source, 'wikipedia-search', 'page records search fallback as source used')
    const l = state.computer!.learnings[0]
    assert.ok(l.outcome === 'answered' || l.outcome === 'partly', 'search fallback gives answered or partly')
    assert.ok(l.words.includes(`"${l.excerpt}"`), 'search fallback learning quotes real excerpt')
    assert.ok(l.url.startsWith('https://en.wikipedia.org/'), 'real Wikipedia page URL kept')
    assert.equal(res.question!.asked, 'keeping honey bees', 'search phrase is short and whole')
  }

  // 4. General search is last; at most 2 source families; a miss keeps real status and invents nothing.
  {
    const state = fresh({ customs: [custom('custom-sidewalk', 'we check the sidewalk together at the sidewalk')], circles: [] })
    const urls: string[] = []
    const fetchPage = (url: string) => {
      urls.push(url)
      if (url.includes('/page/summary/')) return { text: JSON.stringify({ type: 'not_found' }), status: 404, bytes: 19 }
      if (url.includes('list=search')) return { text: JSON.stringify({ query: { search: [] } }), status: 200, bytes: 24 }
      return { text: sidewalkHtml, status: 200, bytes: Buffer.byteLength(sidewalkHtml, 'utf8') }
    }
    const res = takeComputerTurn(state, 'Moss', T0, { fetchPage })
    assert.equal(res.status, 'done', 'general search last still finds a real page')
    assert.ok(urls.some((u) => u.startsWith('https://html.duckduckgo.com/')), 'general search page is the last source')
    const s = state.computer!.sessions[0]
    const sources = s.attempts!.map((a) => a.source)
    assert.ok(
      sources.includes('wikipedia-summary') && sources.includes('wikipedia-search') && sources.includes('general-search'),
      'attempt log shows Wikipedia first and general search last',
    )
    assert.equal(s.page!.source, 'general-search', 'source used is general search')
    assert.ok(s.attempts!.length <= MAX_ATTEMPTS_PER_SESSION, 'attempt log stays under cap')
    const families = new Set(s.attempts!.map((a) => (a.source === 'general-search' ? 'general-search' : 'wikipedia')))
    assert.ok(families.size <= 2, 'at most 2 source families per question')
    assert.ok(state.computer!.learnings[0].words.includes(`"${state.computer!.learnings[0].excerpt}"`), 'general search learning quotes real excerpt')

    const missState = fresh({ customs: [custom('custom-sidewalk', 'we check the sidewalk together at the sidewalk')], circles: [] })
    const missUrls: string[] = []
    const missRes = takeComputerTurn(missState, 'Moss', T0, {
      fetchPage: (url) => {
        missUrls.push(url)
        if (url.includes('list=search')) return { text: JSON.stringify({ query: { search: [] } }), status: 200, bytes: 24 }
        if (url.includes('duckduckgo')) return { text: 'server error', status: 503, bytes: 12 }
        return { text: 'gone', status: 404, bytes: 4 }
      },
    })
    assert.equal(missRes.status, 'miss', 'all sources failing is a plain miss')
    assert.equal(missState.computer!.learnings.length, 0, 'no invented answer or learning on a miss')
    const ms = missState.computer!.sessions[0]
    assert.equal(ms.status, 'miss', 'session status is miss')
    assert.ok(ms.attempts!.some((a) => a.status === 404), 'miss log keeps real 404 status')
    assert.ok(ms.attempts!.some((a) => a.status === 503), 'miss log keeps real 503 status')
    assert.ok(/503|404/.test(ms.page!.missReason || ''), 'miss reason names the real HTTP status')
    assert.ok(!missState.computer!.screen!.text.includes('I read on'), 'miss screen does not invent a page answer')
    assert.ok(missState.computer!.screen!.text.includes('did not make up an answer'), 'miss screen says no answer was made up')
    const missFamilies = new Set(ms.attempts!.map((a) => (a.source === 'general-search' ? 'general-search' : 'wikipedia')))
    assert.ok(missFamilies.size <= 2, 'miss tries at most 2 source families')
    assert.ok(ms.attempts!.length <= MAX_ATTEMPTS_PER_SESSION, 'miss attempt log stays under cap')
    assert.ok(missUrls.length <= MAX_ATTEMPTS_PER_SESSION, 'no retry loop')
  }

  // 5. Custom-meaning and cult-rite shapes; no invented question without a real cause.
  {
    const state = fresh({ customs: [], circles: [] })
    assert.equal(questionForRobot(state, 'Moss', T0), null, 'no live cause and no rite means no question')
    const cult = (rites: Rite[]) =>
      ({
        id: 'cult-lantern',
        circleId: 'circle-easel',
        beliefId: 'belief-1',
        name: 'The Lantern Cult',
        at: ISO,
        day: DAY,
        formedDay: 22,
        status: 'live',
        members: ['Rivet', 'Moss', 'Pip'],
        left: [],
        rites,
        checkedDay: DAY,
        refs: [],
      }) as unknown as Cult
    const noRite = fresh({ circles: [], customs: [], cults: [cult([])] })
    assert.equal(questionForRobot(noRite, 'Moss', T0), null, 'a live cult with no real rite cannot invent a computer question')
    const rite: Rite = {
      id: 'rite-lantern',
      customId: 'custom-lantern',
      words: 'keep the lantern lit at the easel',
      place: 'artstudio',
      placeLabel: 'art studio',
      category: 'paint',
      status: 'live',
      hour: 7,
      action: 'we keep the lantern lit at the easel',
      beliefWords: 'we keep the lantern lit together',
      kept: [{ at: ISO, day: DAY, names: ['Rivet', 'Moss'], refs: [] }],
      missed: [],
      conflicts: [],
      refs: [],
    }
    const withRite = fresh({ circles: [], customs: [], cults: [cult([rite])] })
    const qr = questionForRobot(withRite, 'Moss', T0)
    assert.ok(qr, 'a real live cult rite gives a question')
    assert.equal(qr!.cause.kind, 'rite', 'cult rite question keeps the real rite cause')
    assert.ok(qr!.cause.ref.includes('cult-lantern') && qr!.cause.ref.includes('rite-lantern'), 'rite cause refs the real cult and rite')
    assert.equal(qr!.cause.text, 'keep the lantern lit at the easel', 'rite cause keeps the full rite words')
    assert.equal(qr!.asked, 'keep lantern lit easel', 'rite question sends a short whole-word phrase')

    const customQ = fresh({ customs: [custom('custom-sidewalk', 'we check the sidewalk together at the sidewalk')], circles: [] })
    const cq = questionForRobot(customQ, 'Moss', T0)!
    assert.equal(cq.cause.kind, 'custom', 'custom question keeps its real custom cause')
    assert.ok(cq.words.toLowerCase().includes('custom') && cq.words.toLowerCase().includes('mean'), 'custom question asks what the custom means')
    assert.ok(cq.asked.split(' ').length >= 2 && cq.asked.split(' ').length <= 6, 'custom question sends a 2 to 6 word phrase')
    assert.ok(!cq.asked.includes('custom'), 'custom wrapper word is not in the search phrase')
  }

  // 6. v5 to v6 migration keeps the live question, session and screen history safe.
  {
    const old = fresh()
    old.version = 5
    const oldQuestion = {
      id: 'question-live-1',
      who: 'Rivet',
      at: ISO,
      day: DAY,
      words:
        'I wrote in my journal: "I am Rivet, a small robot in my little world, and at 00:30 on day 23 I am looking at my own day. Today I pressed a row o" What does that mean?',
      query:
        'I am Rivet, a small robot in my little world, and at 00:30 on day 23 I am looking at my own day. Today I pressed a row o',
      cause: {
        kind: 'journal' as const,
        ref: 'journal:1',
        at: ISO,
        day: DAY,
        text: 'I am Rivet, a small robot in my little world, and at 00:30 on day 23 I am looking at my own day. Today I pressed a row of bean seeds into a warm tray in the greenhouse, and I looked up. I want to see what the easel will choose. What stays on my mind is the view. Right now wonder is the strongest of ',
      },
      refs: [
        {
          source: 'journal' as const,
          id: 'journal:1',
          at: ISO,
          day: DAY,
          text: 'I am Rivet, a small robot in my little world, and at 00:30 on day 23 I am looking at my own day. Today I pressed a row of bean seeds into a warm tray in the greenhouse, and I looked up. I want to see what the easel will choose. What stays on my mind is the view. Right now wonder is the strongest of ',
        },
      ],
    }
    const oldSession = {
      id: 'session-live-1',
      robot: 'Rivet',
      startedAt: ISO,
      endedAt: ISO,
      day: DAY,
      status: 'miss' as const,
      questionId: 'question-live-1',
      question: oldQuestion.words,
      cause: oldQuestion.cause,
      page: {
        url: 'https://html.duckduckgo.com/html/?q=old',
        title: 'old',
        fetchedAt: ISO,
        httpStatus: 200,
        missReason: 'none of the results fit the question',
      },
      outcome: 'miss' as const,
      refs: [],
    }
    old.computer = {
      at: null,
      waiting: [],
      screen: { questionId: 'question-live-1', who: 'Rivet', at: ISO, text: 'I tried to look up old', tone: 'miss' },
      questions: [oldQuestion as never],
      sessions: [oldSession as never],
      learnings: [],
      tells: [],
      disagreements: [],
      screenHistory: [{ at: ISO, who: 'Rivet', sessionId: 'session-live-1', text: 'Rivet sat down and asked a long journal line' }],
      lastQuestionDay: { Rivet: DAY },
    }
    assert.equal(ensurePiece82(old, T0), true, 'v5 state migrates to v6')
    assert.equal(old.version, 6, 'schema version is 6')
    const q = old.computer!.questions[0]
    assert.equal(q.id, 'question-live-1', 'existing live question is kept')
    assert.equal(q.words, oldQuestion.words, 'existing question words are kept')
    assert.equal(q.query, oldQuestion.query, 'existing query field is kept')
    assert.equal(q.cause.text, oldQuestion.cause.text, 'existing full cause is kept')
    assert.equal(q.refs.length, 1, 'existing refs are kept')
    assert.equal(q.asked, 'row bean seeds warm tray greenhouse', 'migrated asked phrase comes from the full cause and names the garden row')
    const ses = old.computer!.sessions[0]
    assert.equal(ses.id, 'session-live-1', 'existing live session is kept')
    assert.equal(ses.status, 'miss', 'existing session status is kept')
    assert.equal(ses.page!.missReason, 'none of the results fit the question', 'existing miss reason is kept')
    assert.equal(ses.asked, 'row bean seeds warm tray greenhouse', 'existing session gets the safe short asked phrase from its full cause')
    assert.deepEqual(ses.attempts, [], 'session gets a safe empty attempt log')
    // Old v5 group session that lives only on the session gets a short asked phrase from its cause.
    old.computer!.sessions.push({
      id: 'session-group-old',
      robot: 'Ruby',
      startedAt: ISO,
      endedAt: ISO,
      day: DAY,
      status: 'done',
      question: 'Our circle The Pond Circle reads the computer together. What do we hold true?',
      cause: { kind: 'custom', ref: 'circle-pond', at: ISO, day: DAY, text: 'The Pond Circle' },
      page: { url: 'https://html.duckduckgo.com/html/?q=The%20Pond%20Circle', title: 'The Pond Circle', fetchedAt: ISO, httpStatus: 200 },
      outcome: 'answered',
      refs: [],
    } as never)
    const oldBeforeAgain = ensurePiece82(old, T0)
    assert.equal(oldBeforeAgain, true, 'old untried long session is normalized in migration')
    assert.equal(old.computer!.sessions[1].asked, 'pond circle', 'old group session gets short asked phrase from its full cause')
    assert.equal(old.computer!.sessions.length, 2, 'old group session is preserved')
    assert.equal(old.computer!.screenHistory.length, 1, 'screen history is preserved')
    assert.equal(old.computer!.screenHistory[0].text, 'Rivet sat down and asked a long journal line', 'screen history text kept')
    assert.equal(old.computer!.screen!.questionId, 'question-live-1', 'current screen is kept')
    assert.equal(old.computer!.lastQuestionDay!.Rivet, DAY, 'last question day is kept')
    assert.equal(ensurePiece82(old, T0), false, 'migrated v6 state is left alone')
    ensurePiece78(old, T0)
    ensurePiece79(old, T0)
    ensurePiece80(old, T0)
    ensurePiece82(old, T0)
    assert.equal(old.version, 6, 'older migrators never downgrade version 6')
    assert.equal(SOURCE_LABELS['wikipedia-summary'], 'wikipedia summary', 'plain source label exists for the page')
    assert.ok(wikipediaSummaryUrl('pressed row').includes('pressed_row'), 'summary URL is a safe real address')
    assert.ok(wikipediaSearchUrl('pressed row').includes('srsearch=pressed%20row'), 'search URL is a safe real address')

    // Attempts per session cap at 6 lines and keep the newest.
    const capState = fresh()
    ensurePiece82(capState, T0)
    const c = capState.computer!
    c.sessions.push({
      id: 's-cap',
      robot: 'Moss',
      startedAt: ISO,
      day: DAY,
      status: 'done',
      asks: [],
      refs: [],
      attempts: Array.from({ length: 10 }, (_, i) => ({
        at: ISO,
        source: 'general-search' as const,
        url: `https://example.test/${i}`,
        status: i === 9 ? 200 : 404,
        bytes: 10 + i,
        ok: i === 9,
      })),
    } as never)
    enforceComputerCaps(capState)
    assert.equal(c.sessions[0].attempts!.length, MAX_ATTEMPTS_PER_SESSION, 'attempts capped at 6 lines per session')
    assert.equal(c.sessions[0].attempts![0].url, 'https://example.test/4', 'attempt cap keeps newest lines')
    assert.equal(c.sessions[0].attempts![5].status, 200, 'newest attempt kept')
  }

  console.log(
    'piece 82 checks passed: long journal line becomes short whole-word phrase, exact failing live cause becomes a garden-row phrase, fragments ask nothing, filler stripped, Wikipedia summary first, search API fallback, general search last, at most 2 source families, real miss status with no invented answer, quoted excerpt answered/partly, attempt log with source status bytes time, custom and cult rite shapes, v5 to v6 migration keeps live data, attempts capped at 6',
  )
}

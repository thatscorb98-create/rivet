import type { CreatureState } from '../../shared/types'
import { repairMemoryRow, repairOwnBodyOwnership } from '../../shared/voice'
import { localDateKey } from './apply'
import { capWholeWords, isActLabel, plainWriting, realWords, wholeTitle } from '../../shared/words'
import { decisionFrameBad, GENERIC_PULL_NOTE, pageTitleGood, plainActPhrase, titleMemoryPhrase, titleMidCapital, plainBecauseFor, plainDoneWhen, plainIntentionDrop, plainIntentionTitle, plainJournalBlock, plainPaintingName, plainPartWhat, plainPlanWhyFor, repairDecisionSay, plainSay, plainSaySubject, reasonHasFixedTail, sayFitsAct, sayLineBad, singlePlaceOf, varyRepeatReason } from '../../shared/say'
import { dropMarginPaintTimeWord, dropWrongPaintTimeWord, paintKeyForSubject, paintLocalHour, paintTitleCutsSubject, realWorldPaintSubject, repairPaintSubject, tidySubject } from '../../shared/painting'
import { askPartMatches, askPartText, askPartWhy } from '../../shared/asks'
import { goalNeedsPlain, openPartSentence, partWhyFor, pausedPartNote, planGoalFor, plainObservationNote, plainPlanWhy } from './dayplan'
import { POT_NAME, wishesOf } from '../../shared/mind'
import { SUBJECT_KEYS, subjectTitle, titleFits, titleFitsPaint, isCoreSubject, lookForSubject, uniqueTitle, type SubjectKey } from '../../shared/subjects'
import { readingOf } from '../../shared/reads'
import { isSelfPicture, type Made } from '../../shared/zoo'
import { repairProjectMatch } from '../../shared/projects'
import { buildDayCloseLines, dayCloseLineGrounded } from '../../shared/day-carry'
import { buildRealDayPage, dayHasRealRows, journalLineFromTrace, journalLineNeedsProseFix } from './pages'
import { tidyIntentionTrace } from './trace'
import { capAnswerSentences, isCurrentDayAt, normalizeAnswerTense, repairAnswerText, repairStoredLikeThing, repairTenseBreak, syncPlanGoalSteps } from '../../shared/voice'
import { repairAnswerRepeats, repairAnswerSentenceRepeats } from '../../shared/repeat'
import { isRefusalLine, stripRefusalLines } from '../../shared/recent-say'
import { dedupeAnswerRows, sortAnswersNewest } from '../../shared/inner-life'
import { meterFault, repairMeterText } from '../../shared/meter'

/**
 * The six places the yard really has. The old house had more, and its keys are
 * still in his file: `lamp`, `bunk` and the rest of the manor. Nothing reads
 * them, so they are dropped at the start of a run instead of being carried for
 * ever.
 *
 * This list is the one `manifest.ts` offers, kept here as a plain guard: a key
 * that is not in it was written by a world that no longer exists.
 */
const YARD_PLACES = ['easel', 'desk', 'board', 'seat', 'house', 'middle', 'studio', 'journal', 'streetbench']

/** The old stored-title guard tidy still uses so unrelated old rows stay put; the new runtime and stored repair use the strict paintNameAccepted. */
const legacyPaintingTitleGood = (value: unknown): boolean => {
  const line = plainPaintingName(value)
  if (!line) return false
  if (titleMemoryPhrase(line) || titleMidCapital(line)) return false
  return Boolean(tidySubject(String(value ?? ''), 6))
}

/** The two fields the tally keeps on his file. Older files have neither. */
type Tallied = CreatureState & { actions?: number; actionsAt?: string }

/**
 * The count of the acts he has really taken.
 *
 * No older file carries a total, so one is kept from the first run that has this
 * code. Every decision the loop recorded as `ok` since the last count is added
 * once, and the time of the newest one is kept so nothing is ever added twice.
 * The number only goes up on a record the world confirmed, so it is a count and
 * not a guess. The first count takes the decisions still in his file, which is
 * where his record of them starts.
 */
export function countActs(state: CreatureState): number {
  const held = state as Tallied
  const since = held.actionsAt ? Date.parse(held.actionsAt) : Number.NEGATIVE_INFINITY
  const fresh = (state.decisions ?? []).filter((d) => d.ok && Date.parse(d.at) > since)
  if (fresh.length) {
    held.actions = (held.actions ?? 0) + fresh.length
    held.actionsAt = fresh[fresh.length - 1].at
  } else if (typeof held.actions !== 'number') {
    held.actions = 0
  }
  return held.actions
}

/**
 * The titles of what he has made, put right.
 *
 * A title cut at four words stopped on "the": "slanting drops on the" is what
 * his page showed. Each stored title is made whole the same way a new one is, so
 * nothing has to be thrown away. Returns the titles it changed.
 */
export function tidyTitles(state: CreatureState): string[] {
  const changed: string[] = []
  const list = (state as unknown as { made?: { title?: string }[] }).made ?? []
  for (const item of list) {
    if (typeof item.title !== 'string') continue
    // a picture of himself keeps its own title, never renamed by the tidy
    if (isSelfPicture(item as Made)) continue
    const fixed = wholeTitle(item.title, 99)
    if (fixed && fixed !== item.title) {
      item.title = fixed
      changed.push(fixed)
    }
  }
  return changed
}

/**
 * One pot by the house, and every picture called what he really drew.
 *
 * Two things in an old file are not true any more: two bean pots stand where one
 * pot stands, and some titles name a thing that is not on the paper ("a rabbit
 * at night" on a tree) or repeat an earlier one. This is the same repair as a
 * new painting gets, made on the file he already has, so nothing is thrown away:
 * the second pot's wish goes, the pot that stays is named the bean, and a title
 * that lies or repeats takes the drawn subject's own name with its light.
 *
 * It runs at the start of a run, next to the other tidying, and it changes
 * nothing the second time.
 */
export function tidyGallery(state: CreatureState): string[] {
  const changed: string[] = []
  // one pot: the one already called the bean stays, the other wish goes
  const pots = wishesOf(state).filter((w) => w.pot)
  if (pots.length > 1) {
    const keep = pots.find((w) => (w.pot?.name ?? w.pot?.seed) === POT_NAME) ?? pots[pots.length - 1]
    const gone = new Set(pots.filter((w) => w !== keep).map((w) => w.id))
    const wishes = state.wishes as unknown as { id: string }[]
    state.wishes = wishes.filter((w) => !gone.has(w.id)) as unknown as CreatureState['wishes']
    for (const id of gone) changed.push(`a second pot, ${id}`)
  }
  const kept = wishesOf(state).find((w) => w.pot)
  if (kept?.pot && kept.pot.name !== POT_NAME) {
    kept.pot.name = POT_NAME
    if (kept.pot.seed === 'a bean') kept.pot.seed = POT_NAME
    changed.push(`the pot is named ${POT_NAME}`)
  }
  // every picture named for the thing that is really on the paper, once
  const made = ((state as unknown as { made?: Made[] }).made ?? []).filter((m) => m.kind === 'painting')
  const seen: string[] = []
  for (let i = 0; i < made.length; i++) {
    const item = made[i]
    const title = String(item.title ?? '')
    const used = seen.some((t) => t.toLowerCase() === title.toLowerCase())
    let fits = true
    let key: SubjectKey | null = null
    if (isSelfPicture(item)) {
      // a picture of himself is never renamed or retitled
      seen.push(String(item.title ?? ''))
      continue
    }
    if (item.source) {
      // a new painting keeps the subject it really chose, real or imagined
      const subjectText = item.source.subject || item.subject || title
      const look = item.subjectKey || (isCoreSubject(subjectText) ? subjectText : undefined)
      fits = titleFitsPaint(title, subjectText, look, item.source.imagined)
      key = look && isCoreSubject(look) ? look : null
      const samePlain = plainPaintingName(title).toLowerCase() === plainPaintingName(subjectText).toLowerCase()
      // A title that is its own whole subject phrase is never cut shorter just
      // because another picture has the same subject and title.
      if (!fits || (used && !samePlain)) {
        const at = Date.parse(item.at ?? '')
        const when = {
          hour: Number.isFinite(at) ? new Date(at).getHours() : Number(state.hour ?? 12),
          day: item.day ?? state.day,
          count: i,
        }
        item.title = uniqueTitle(fits ? title : subjectTitle(subjectText || 'a picture', when), seen, when)
        if (item.title !== title) changed.push(`"${title}" is now "${item.title}"`)
      }
    } else {
      const words = (item.subject ?? '').toLowerCase()
      const loose = SUBJECT_KEYS.map((k) => ({ k, at: words.indexOf(k) })).filter((e) => e.at >= 0)
      const named = loose.sort((a, b) => a.at - b.at)[0]?.k as SubjectKey | undefined
      key = named ?? (item.drawing ? readingOf(item.drawing).key : null)
      fits = key ? titleFits(title, key) : true
      if (key && (!fits || used)) {
        const at = Date.parse(item.at ?? '')
        const when = {
          hour: Number.isFinite(at) ? new Date(at).getHours() : Number(state.hour ?? 12),
          day: item.day ?? state.day,
          count: i,
        }
        item.title = uniqueTitle(fits ? title : subjectTitle(key, when), seen, when)
        changed.push(`"${title}" is now "${item.title}"`)
      }
    }
    seen.push(String(item.title ?? ''))
  }
  return changed
}

/**
 * The same repair on the journal he keeps in his own file, and on the line he
 * says. A block written before this rule can carry a made-up verb, and it is his
 * record, so the word is put back rather than the line thrown away.
 */
export function tidyJournal(state: CreatureState): string[] {
  const changed: string[] = []
  const beatJournalAts = new Set(
    (state.existenceBeats?.beats ?? [])
      .filter((b) => b && b.kind === 'diary' && typeof b.journalAt === 'string')
      .map((b) => String(b.journalAt)),
  )
  for (const entry of state.journal ?? []) {
    const isBeat = beatJournalAts.has(String(entry.at ?? '')) || /^reflection at \d{2}:\d{2}$/.test(String(entry.block ?? ''))
    if (isBeat) continue
    const fixed = realWords(entry.text)
    if (fixed !== entry.text) {
      entry.text = fixed
      changed.push(fixed)
    }
  }
  if (state.thought) {
    const fixed = realWords(state.thought)
    if (fixed !== state.thought) {
      state.thought = fixed
      changed.push(fixed)
    }
  }
  return changed
}

/**
 * Repair stored rows that still read like a meter. Diary rows (including the
 * 30-minute beat rows), day reflections, answers, recentSay and decision
 * because/thought/line fields lose only the meter clause; real words stay.
 * Idempotent: a row already in plain words is not touched.
 */
/**
 * Repair stored first-person rows that still point at his own body in the
 * second person ("your hands", "your body", "yourself") or call his own
 * making someone else's ("what you made"). Quoted words and Corbin's own
 * material stay exactly as they are. Each row keeps its id and at, no row is
 * deleted, and the repair is idempotent.
 */
export function tidyOwnBody(
  state: CreatureState,
  soul?: { memory?: { innerLife?: { answers?: { id?: string; at?: string; words?: string }[] } } } | null,
): number {
  let changed = 0
  const fixAs = (
    obj: Record<string, unknown> | null | undefined,
    key: string,
    repair: (text: string) => string,
  ): void => {
    if (!obj) return
    const before = obj[key]
    if (typeof before !== 'string' || !before) return
    const after = repair(before)
    if (after !== before) {
      obj[key] = after
      changed += 1
    }
  }
  const fix = (obj: Record<string, unknown> | null | undefined, key: string): void =>
    fixAs(obj, key, repairOwnBodyOwnership)
  const fixRows = (rows: unknown, keys: string[], repair: (text: string) => string = repairOwnBodyOwnership): void => {
    if (!Array.isArray(rows)) return
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue
      const rec = row as Record<string, unknown>
      for (const key of keys) fixAs(rec, key, repair)
    }
  }
  fixRows(state.answers, ['words'])
  fixRows(soul?.memory?.innerLife?.answers, ['words'])
  // Memory rows given back to him as his own: second-person own-body wording
  // becomes first person all the way through, keeping at and kind.
  fixRows((state as unknown as { memory?: unknown }).memory, ['text'], repairMemoryRow)
  fixRows(state.decisions, ['result'], repairMemoryRow)
  for (const d of state.decisions ?? []) {
    if (d && typeof d === 'object') fixRows((d as unknown as { memories?: unknown }).memories, ['text'], repairMemoryRow)
  }
  // recentSay: string rows and object copies keep their at
  const recent = (state as unknown as { recentSay?: unknown }).recentSay
  if (Array.isArray(recent)) {
    for (let i = 0; i < recent.length; i += 1) {
      const row = recent[i]
      if (typeof row === 'string') {
        const after = repairOwnBodyOwnership(row)
        if (after !== row) {
          recent[i] = after
          changed += 1
        }
        continue
      }
      if (!row || typeof row !== 'object') continue
      const rec = row as Record<string, unknown>
      for (const key of ['sentence', 'text', 'words'] as const) fix(rec, key)
    }
  }
  fixRows(state.journal, ['text'])
  const reflections = new Set<Record<string, unknown>>()
  for (const list of [state.dayCloses ?? [], state.dayReflections ?? [], state.dayReflection ? [state.dayReflection] : []]) {
    for (const r of list as unknown as Record<string, unknown>[]) if (r && typeof r === 'object') reflections.add(r)
  }
  for (const r of reflections) {
    if (Array.isArray(r.lines)) {
      const before = r.lines as unknown[]
      const after = before.map((l) => (typeof l === 'string' ? repairOwnBodyOwnership(l) : l))
      if (JSON.stringify(after) !== JSON.stringify(before)) {
        r.lines = after
        changed += 1
      }
    }
    fix(r, 'text')
    fix(r, 'leftOpen')
  }
  // act lines and answer copies in the trace
  fixRows((state as unknown as { trace?: unknown }).trace, ['words'])
  // his own first-person wonder lines
  fixRows((state as unknown as { wonders?: unknown }).wonders, ['found', 'thought'])
  // his own decisions, never the world's second-person result or memories
  fixRows(state.decisions, ['say', 'because', 'think'])
  fix(state as unknown as Record<string, unknown>, 'activity')
  fix(state as unknown as Record<string, unknown>, 'thought')
  return changed
}

export function tidyMeter(state: CreatureState): number {
  let changed = 0
  const fix = (obj: Record<string, unknown> | null | undefined, key: string): void => {
    if (!obj) return
    const before = obj[key]
    if (typeof before !== 'string' || !before || !meterFault(before)) return
    const after = repairMeterText(before).trim()
    if (after !== before) {
      obj[key] = after
      changed += 1
    }
  }
  for (const j of (state.journal ?? []) as unknown as Record<string, unknown>[]) fix(j, 'text')
  const reflectionRecords = new Set<Record<string, unknown>>()
  for (const list of [
    state.dayCloses ?? [],
    state.dayReflections ?? [],
    state.dayReflection ? [state.dayReflection] : [],
  ]) {
    for (const r of list as unknown as Record<string, unknown>[]) if (r && typeof r === 'object') reflectionRecords.add(r)
  }
  for (const r of reflectionRecords) {
    if (Array.isArray(r.lines)) {
      const before = r.lines as unknown[]
      const after = before.map((l) => (typeof l === 'string' ? repairMeterText(l).trim() : l)).filter((l) => l !== '')
      if (JSON.stringify(after) !== JSON.stringify(before)) {
        r.lines = after
        if (after.length) r.text = after.join(' ')
        changed += 1
      }
    }
    fix(r, 'text')
    fix(r, 'leftOpen')
  }
  for (const a of (state.answers ?? []) as unknown as Record<string, unknown>[]) {
    if (typeof a?.words !== 'string' || !meterFault(a.words)) continue
    const after = repairMeterText(a.words).trim()
    if (after !== a.words) {
      a.words = after || 'I kept to my day in the yard.'
      changed += 1
    }
  }
  for (const d of (state.decisions ?? []) as unknown as Record<string, unknown>[]) {
    fix(d, 'because')
    fix(d, 'think')
    fix(d, 'say')
    fix(d, 'result')
  }
  const say = (state as unknown as { recentSay?: unknown }).recentSay
  if (Array.isArray(say)) {
    for (let i = 0; i < say.length; i += 1) {
      const row = say[i]
      if (row && typeof row === 'object') {
        const rec = row as Record<string, unknown>
        const before = rec.sentence
        if (typeof before === 'string' && meterFault(before)) {
          const after = repairMeterText(before).trim()
          if (!after) {
            say.splice(i--, 1)
            changed += 1
          } else if (after !== before) {
            rec.sentence = after
            changed += 1
          }
        }
      } else if (typeof row === 'string' && meterFault(row)) {
        const after = repairMeterText(row).trim()
        if (!after) say.splice(i--, 1)
        else say[i] = after
        changed += 1
      }
    }
  }
  return changed
}

/**
 * Remove what nothing can reach any more. Returns the keys that went.
 *
 * The tally of his acts is brought up to date here as well: this is the step
 * every run passes through before a block, next to the state it reads.
 */
export function prunePlaces(state: CreatureState): string[] {
  countActs(state)
  const places = state.places
  if (!places) return []
  const gone = Object.keys(places).filter((key) => !YARD_PLACES.includes(key))
  for (const key of gone) delete places[key]
  return gone
}

/**
 * One plain-writing pass over the stored sentences he shows: part why and
 * notes, decision because and thoughts, wonder lines, and verdict reasons.
 * Only the doubled articles and glued prefixes change; real words stay.
 */
export function tidyPlainText(state: CreatureState): string[] {
  const changes: string[] = []
  const fix = (obj: Record<string, unknown> | null | undefined, key: string, label: string): void => {
    if (!obj) return
    const before = obj[key]
    if (typeof before !== 'string' || !before) return
    const after = plainWriting(before)
    if (after !== before && after) {
      obj[key] = after
      changes.push(`${label}: ${after}`)
    }
  }
  if (state.plan) {
    for (const part of state.plan.parts ?? []) {
      fix(part as unknown as Record<string, unknown>, 'what', 'part')
      fix(part as unknown as Record<string, unknown>, 'why', 'part why')
      fix(part as unknown as Record<string, unknown>, 'note', 'part note')
    }
    for (const rec of state.plan.droppedParts ?? []) {
      fix(rec as unknown as Record<string, unknown>, 'what', 'dropped part')
      fix(rec as unknown as Record<string, unknown>, 'why', 'dropped why')
      fix(rec as unknown as Record<string, unknown>, 'note', 'dropped note')
    }
    fix(state.plan as unknown as Record<string, unknown>, 'partNote', 'plan note')
    fix(state.plan as unknown as Record<string, unknown>, 'note', 'plan note')
  }
  for (const w of ((state as unknown as { wonders?: Record<string, unknown>[] }).wonders ?? [])) {
    fix(w, 'what', 'wonder')
    fix(w, 'question', 'wonder question')
    fix(w, 'text', 'wonder text')
    fix(w, 'thought', 'wonder thought')
    fix(w, 'found', 'wonder found')
    fix(w, 'closedWhy', 'wonder note')
  }
  for (const d of state.decisions ?? []) {
    fix(d as unknown as Record<string, unknown>, 'because', 'because')
    fix(d as unknown as Record<string, unknown>, 'think', 'thought')
    fix(d as unknown as Record<string, unknown>, 'say', 'line')
    fix(d as unknown as Record<string, unknown>, 'planWhy', 'plan reason')
    fix(d as unknown as Record<string, unknown>, 'result', 'result')
  }
  if (state.thought) {
    const fixed = plainWriting(state.thought)
    if (fixed !== state.thought) {
      state.thought = fixed
      changes.push(`thought: ${fixed}`)
    }
  }
  for (const t of state.thoughts ?? []) fix(t as unknown as Record<string, unknown>, 'text', 'thought')
  for (const t of state.thoughtLog ?? []) fix(t as unknown as Record<string, unknown>, 'text', 'thought')
  for (const m of ((state as unknown as { made?: Made[] }).made ?? [])) {
    if (m.note) {
      fix(m.note as unknown as Record<string, unknown>, 'works', 'verdict')
      fix(m.note as unknown as Record<string, unknown>, 'weak', 'verdict')
      fix(m.note as unknown as Record<string, unknown>, 'next', 'verdict')
    }
  }
  for (const t of state.paintTries ?? []) {
    fix(t as unknown as Record<string, unknown>, 'reason', 'paint reason')
    fix(t as unknown as Record<string, unknown>, 'error', 'paint error')
    const hour = typeof t.at === 'string' ? paintLocalHour(t.at, Number(state.hour ?? 12)) : Number(state.hour ?? 12)
    if (typeof t.title === 'string') {
      const dropped = dropMarginPaintTimeWord(t.title, hour)
      if (dropped && dropped !== t.title) {
        t.title = dropped
        changes.push(`paint try title: ${dropped}`)
      }
    }
    if (t.drawing && typeof t.drawing.title === 'string') {
      const dropped = dropMarginPaintTimeWord(t.drawing.title, hour)
      if (dropped && dropped !== t.drawing.title) {
        t.drawing.title = dropped
        changes.push(`paint try drawing title: ${dropped}`)
      }
    }
  }
  for (const j of state.journal ?? []) fix(j as unknown as Record<string, unknown>, 'text', 'journal')
  for (const b of state.board ?? []) fix(b as unknown as Record<string, unknown>, 'text', 'board')
  for (const f of state.finished ?? []) {
    fix(f as unknown as Record<string, unknown>, 'text', 'finished')
    if (typeof f.at === 'string' && typeof f.text === 'string') {
      const dropped = dropMarginPaintTimeWord(f.text, paintLocalHour(f.at, Number(state.hour ?? 12)))
      if (dropped && dropped !== f.text) {
        f.text = dropped
        changes.push(`finished line: ${dropped}`)
      }
    }
  }
  fix(state as unknown as Record<string, unknown>, 'lastResult', 'last result')
  return changes
}


/** Infer the simple action named by an intention title, for plain doneWhen. */
function actFromTitle(title: string): string {
  const t = title.toLowerCase()
  if (/look\s*up|look up/.test(t)) return 'lookup'
  if (/\bpaint\b/.test(t)) return 'paint'
  if (/\bplant\b/.test(t)) return 'plant'
  if (/\bwater\b/.test(t)) return 'water'
  if (/\bsit\b/.test(t)) return 'sit'
  if (/\bstand\b/.test(t)) return 'stand'
  if (/\blook\b|\bwatch\b/.test(t)) return 'look'
  if (/\bread\b/.test(t)) return 'readboard'
  if (/\bwrite\b|\bpage\b/.test(t)) return 'write'
  if (/\brest\b/.test(t)) return 'rest'
  if (/\bwalk\b/.test(t)) return 'walk'
  return ''
}

/** The part wording stored on a decision's displayed plan part line. */
function partWhatOfLine(line: unknown): string {
  const raw = String(line ?? '').trim()
  if (!raw) return ''
  const beforeBecause = raw.split(' — ')[0] ?? raw
  return beforeBecause.replace(/^[a-z ]+:\s*/i, '').trim()
}

/**
 * Repair old stored spoken lines at tick start: plan reasons and notes, decision
 * planWhy and because, intention traces and titles, and journal block names.
 * It is idempotent and never touches the map, places, props, art or gallery.
 */
/**
 * Trim stored answer rows and recentSay copies that run past three sentences.
 * One shared rule keeps the first act, the strongest real observation/outcome
 * and the because or closing line, as whole sentences. Each row keeps its id
 * and at; no row is deleted. Idempotent: three or fewer sentences are untouched.
 */
export function tidyAnswerLength(
  state: CreatureState,
  soul?: { memory?: { innerLife?: { answers?: { id?: string; at?: string; words?: string }[] } } } | null,
): number {
  let changed = 0
  const trimRows = (rows: unknown): void => {
    if (!Array.isArray(rows)) return
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue
      const rec = row as { words?: unknown }
      if (typeof rec.words !== 'string') continue
      const before = rec.words
      const after = capAnswerSentences(before)
      if (after && after !== before) {
        rec.words = after
        changed += 1
      }
    }
  }
  trimRows(state.answers)
  trimRows(soul?.memory?.innerLife?.answers)
  const recent = (state as unknown as { recentSay?: unknown }).recentSay
  if (Array.isArray(recent)) {
    for (let i = 0; i < recent.length; i += 1) {
      const row = recent[i]
      if (typeof row === 'string') {
        const after = capAnswerSentences(row)
        if (after && after !== row) {
          recent[i] = after
          changed += 1
        }
        continue
      }
      if (!row || typeof row !== 'object') continue
      const rec = row as Record<string, unknown>
      for (const key of ['sentence', 'text', 'words'] as const) {
        if (typeof rec[key] !== 'string') continue
        const before = rec[key] as string
        const after = capAnswerSentences(before)
        if (after && after !== before) {
          rec[key] = after
          changed += 1
        }
      }
    }
  }
  return changed
}

export function tidySpeech(state: CreatureState): number {
  let changed = 0
  const asks = Array.isArray(state.hisAsks) ? state.hisAsks : []
  const isAskLine = (text: string): boolean =>
    /\ba-\d{3,}\b/i.test(text) || /\banswer my ask\b/i.test(text) || asks.some((a) => a && a.text && text.includes(a.text))

  const askFor = (text: unknown) => {
    const line = String(text ?? '')
    if (!line) return null
    return asks.find((a) => a && askPartMatches(line, a)) ?? null
  }
  const plan = state.plan
  if (plan) {
    const parts = plan.parts ?? []
    const current = plan.part !== null && plan.part !== undefined && parts[plan.part] ? parts[plan.part].what : ''
    for (const p of parts) {
      if (!p) continue
      const ask = askFor(p.what)
      const what = ask ? askPartText(ask) : plainPartWhat(p.what)
      if (what && what !== p.what) {
        p.what = what
        changed += 1
      }
      const rawWhy = String(p.why ?? '').replace(/\s*,?\s*and keep making until it feels real\.?$/i, '').replace(/\s*,?\s*and I am pausing my plan\b.*$/i, '').trim()
      const why = partWhyFor(what, rawWhy, ask ? askPartWhy(ask) : p.why)
      const note =
        p.status === 'paused'
          ? pausedPartNote(what, why)
          : p.status === 'missed' || p.status === 'dropped'
            ? String(p.note ?? why)
            : why
      if (why !== p.why) {
        p.why = why
        changed += 1
      }
      if (note !== p.note) {
        p.note = note
        changed += 1
      }
    }
    const curAsk = askFor(current)
    const curPart = plan.part !== null && plan.part !== undefined ? parts[plan.part] : parts.find((q) => q && q.status !== 'dropped' && q.status !== 'missed' && q.status !== 'done')
    const noteFallback = curAsk ? partWhyFor(current, askPartWhy(curAsk)) : current ? partWhyFor(plainPartWhat(current), curPart?.why) : 'I want to keep to my plan today'
    if (plan.partNote) {
      const rawPN = String(plan.partNote).trim()
      const genericPN = !rawPN || rawPN.toLowerCase() === GENERIC_PULL_NOTE || rawPN === `I want to ${current}`
      const fixed = genericPN ? noteFallback : plainObservationNote(plan.partNote) || plainPlanWhy(plan.partNote) || noteFallback
      if (fixed !== plan.partNote) {
        plan.partNote = fixed
        changed += 1
      }
    }
    if (plan.note) {
      const fixed = plainObservationNote(plan.note) || plainPlanWhy(plan.note) || 'I want to see what this part of the day holds'
      if (fixed !== plan.note) {
        plan.note = fixed
        changed += 1
      }
    }
    if (plan.task?.title && !plan.sideIntention) {
      const side = String(plan.task.title).trim()
      if (side) {
        plan.sideIntention = side
        changed += 1
      }
    }
    const hour = Number.isFinite(state.hour) ? Number(state.hour) : 12
    const realActs = Array.isArray(plan.acts) ? plan.acts.map((a) => String(a?.do ?? '').trim()).filter(Boolean) : []
    const realSteps = Array.isArray(plan.steps) ? plan.steps.map((s) => String(s ?? '').trim()).filter(Boolean) : []
    const isBlockPlan = Array.isArray((plan as unknown as { acts?: unknown }).acts)
    const emptyBlockPlan = isBlockPlan && !realActs.length && !realSteps.length
    if (emptyBlockPlan) {
      // a part with no real steps has no goal
      if (plan.goal) {
        plan.goal = ''
        changed += 1
      }
    } else {
      if (isBlockPlan && realActs.length && JSON.stringify(plan.steps) !== JSON.stringify(realActs)) {
        plan.steps = realActs
        changed += 1
      }
      const openGoal = openPartSentence(plan, hour)
      if (openGoal) {
        if (plan.goal !== openGoal) {
          plan.goal = openGoal
          changed += 1
        }
      } else if (!plan.goal || goalNeedsPlain(plan.goal) || sayLineBad(plan.goal)) {
        const fixed = planGoalFor(state, plan, current)
        if (fixed && fixed !== plan.goal) {
          plan.goal = fixed
          changed += 1
        }
      }
    }
  }

  if (state.intention) {
    const it = state.intention
    const act = actFromTitle(it.title) || it.action || ''
    const title = plainIntentionTitle(it.title, act, it.place ?? '')
    const doneWhen = it.doneWhen ? plainDoneWhen(act, title, it.target ?? '') : it.doneWhen
    if (title !== it.title) {
      it.title = title
      changed += 1
    }
    if (doneWhen && doneWhen !== it.doneWhen) {
      it.doneWhen = doneWhen
      changed += 1
    }
  }

  const reasonStop = new Set([
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under', 'about', 'after', 'before',
    'while', 'what', 'here', 'down', 'one', 'small', 'real', 'thing', 'things', 'some', 'more', 'most',
    'just', 'now', 'today', 'my', 'a', 'an', 'to', 'on', 'at', 'in', 'of', 'is', 'are', 'was', 'were',
    'it', 'its', 'look', 'around', 'up', 'while', 'there', 'then', 'than', 'very', 'own', 'again',
    'still', 'out', 'off', 'all', 'any', 'can', 'one', 'two', 'been', 'being', 'have', 'has', 'had',
    'will', 'would', 'should', 'could', 'not', 'but', 'so', 'because', 'you', 'your',
  ])
  const wordsOf = (text: string): string[] =>
    String(text ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !reasonStop.has(w))
  const ACT_SYNONYMS: Record<string, RegExp> = {
    look: /\b(?:look|see|watch|examine)\b/i,
    examine: /\b(?:look|see|watch|examine)\b/i,
    ponder: /\b(?:think|ponder|wonder)\b/i,
    think: /\b(?:think|ponder)\b/i,
    sit: /\bsit\b/i,
    porch: /\b(?:porch|sit)\b/i,
    sky: /\bsky\b/i,
    walk: /\b(?:walk|go|head|move)\b/i,
    paint: /\b(?:paint|draw|picture|canvas)\b/i,
    plant: /\b(?:plant|seed|soil|row)\b/i,
    water: /\bwater\b/i,
    bucket: /\b(?:bucket|sand|carry|fill)\b/i,
    pick: /\b(?:pick|ripe|greens|bean)\b/i,
    rest: /\b(?:rest|sit|quiet)\b/i,
  }
  const actFitsReason = (line: string, action: unknown, params: Record<string, unknown>): boolean => {
    const low = String(line ?? '').toLowerCase()
    if (!/\bI\b/i.test(low)) return false
    const words = wordsOf(line)
    const own = wordsOf(String(action ?? ''))
    const act = String(action ?? '').toLowerCase()
    const actHit = own.some((w) => words.includes(w)) || Boolean(ACT_SYNONYMS[act]?.test(low))
    if (!actHit) return false
    if (act === 'walk') {
      const to = String(params.to ?? '').trim().toLowerCase()
      if (!to) return true
      if (words.includes(to) || low.includes(to)) return true
      if (to === 'netcafe' && /computer|answer|look up|look for/.test(low)) return true
      return false
    }
    return true
  }
  const prevBecause: string[] = []
  const prevWhy: string[] = []
  for (const d of state.decisions ?? []) {
    if (!d) continue
    const params = (d.params ?? {}) as Record<string, unknown>
    const place = String(((d.changes as unknown as Record<string, unknown> | undefined)?.place ?? params.to ?? '') || '')
    // One place per decision: the real place the act reaches, from its target
    // or its real result; say, because and planWhy must name that place.
    const actName = String(d.action ?? '').toLowerCase()
    const changesObj = (d.changes ?? {}) as Record<string, unknown>
    const targetPlace =
      actName === 'walk'
        ? singlePlaceOf(params.to) || singlePlaceOf(place) || singlePlaceOf(d.result)
        : singlePlaceOf(changesObj.examined) || singlePlaceOf(d.result) || singlePlaceOf(place) || singlePlaceOf(params.what ?? params.at ?? '')
    // One real thing per look or examine: what he really looked at is named
    // the same in say, because and planWhy.
    const rawTargetThing =
      actName === 'examine' || actName === 'look'
        ? String(changesObj.examined ?? params.what ?? params.at ?? params.target ?? params.subject ?? '').replace(/\s+/g, ' ').trim()
        : ''
    const targetThing = rawTargetThing ? plainSaySubject(rawTargetThing) : ''
    const thingKey = (v: unknown): string => String(v ?? '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
    const namesThing = (v: unknown): boolean => {
      const k = thingKey(targetThing)
      if (!k) return true
      const l = String(v ?? '').toLowerCase()
      return k.split(/\s+/).every((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(l))
    }
    const partWhat = partWhatOfLine(d.planPart)
    const sep = ' — because '
    if (typeof d.planPart === 'string' && d.planPart.includes(sep) && partWhat) {
      const head = d.planPart.slice(0, d.planPart.indexOf(sep))
      const tailRaw = d.planPart.slice(d.planPart.indexOf(sep) + sep.length).trim()
      const fixedTail = partWhyFor(partWhat, tailRaw)
      const fixedPartLine = `${head}${sep}${fixedTail}`
      if (fixedPartLine !== d.planPart) {
        d.planPart = fixedPartLine
        changed += 1
      }
    }
    const loc = String(params.to ?? '').trim().toLowerCase()
    const choice = d.planChoice ?? 'follow'
    const mismatchedWalk =
      d.action === 'walk' &&
      Boolean(loc) &&
      Boolean(partWhat) &&
      choice !== 'follow' &&
      !partWhat.toLowerCase().includes(loc) &&
      !String(d.planWhy ?? '').toLowerCase().includes(loc)
    const fallingPart = Boolean(partWhat) && (choice === 'break' || choice === 'drop' || mismatchedWalk)
    const askishPart = /\ba-\d{3,}\b|\banswer my ask\b|\bfind an answer to my question\b/i.test(partWhat)

    // because: one plain act sentence naming the thing, from the act alone.
    const oldBecause = String(d.because ?? '')
    let because = oldBecause
    const becauseOk =
      Boolean(oldBecause) &&
      /^I\b/.test(oldBecause.trim()) &&
      !sayLineBad(oldBecause) &&
      !decisionFrameBad(oldBecause) &&
      !reasonHasFixedTail(oldBecause) &&
      actFitsReason(oldBecause, d.action, params)
    if (!becauseOk) because = plainBecauseFor(d.action, params, place)
    if (targetPlace && singlePlaceOf(because) && singlePlaceOf(because) !== targetPlace) {
      because = plainBecauseFor(d.action, params, targetPlace)
    }
    if (targetThing && !namesThing(because)) because = plainBecauseFor(d.action, params, targetThing)
    because = varyRepeatReason(because, prevBecause.slice(-2), d.action, params, 'because')
    if (because !== d.because) {
      d.because = because
      changed += 1
    }

    // planWhy: one plain act or part sentence, never a tail or another line's reason.
    const oldWhy = String(d.planWhy ?? '')
    const fallbackWhy = plainPlanWhyFor(d.action, params, partWhat, fallingPart ? 'break' : choice, place)
    let planWhy = oldWhy
    const askishLine = askishPart && /\b(?:walk|computer|answer|look|lookup|look up)\b/i.test(oldWhy)
    const whyOk =
      Boolean(oldWhy) &&
      /^I\b/.test(oldWhy.trim()) &&
      !sayLineBad(oldWhy) &&
      !decisionFrameBad(oldWhy) &&
      !reasonHasFixedTail(oldWhy) &&
      (fallingPart ? actFitsReason(oldWhy, d.action, params) : actFitsReason(oldWhy, d.action, params) || askishLine)
    if (!whyOk) planWhy = fallbackWhy
    if (targetPlace && singlePlaceOf(planWhy) && singlePlaceOf(planWhy) !== targetPlace) {
      planWhy = plainPlanWhyFor(d.action, params, partWhat, fallingPart ? 'break' : choice, targetPlace)
    }
    if (targetThing && !namesThing(planWhy)) {
      planWhy = plainPlanWhyFor(d.action, params, partWhat, fallingPart ? 'break' : choice, targetThing)
    }
    planWhy = varyRepeatReason(planWhy, prevWhy.slice(-2), d.action, params, 'why')
    if (planWhy.trim().toLowerCase() === because.trim().toLowerCase()) {
      const alt = plainPlanWhyFor(d.action, params, partWhat, fallingPart ? 'break' : choice, place)
      planWhy = alt.trim().toLowerCase() === because.trim().toLowerCase()
        ? `I ${plainActPhrase(d.action, params, place)}`
        : alt
      planWhy = varyRepeatReason(planWhy, [...prevWhy.slice(-2), because], d.action, params, 'why')
    }
    if (planWhy !== d.planWhy) {
      d.planWhy = planWhy
      changed += 1
    }
    // A recorded act keeps a real plain line. Old walk and stand records with
    // an empty say are filled from the act's own verb and place, never a feeling.
    const oldSay = String(d.say ?? '')
    const sayPlace = singlePlaceOf(oldSay)
    const becausePlace = singlePlaceOf(because)
    const placeConflict =
      (targetPlace && sayPlace && sayPlace !== targetPlace) ||
      (!targetPlace && becausePlace && sayPlace && sayPlace !== becausePlace)
    const thingConflict = Boolean(targetThing) && !namesThing(oldSay)
    if (!plainWriting(oldSay) || isActLabel(oldSay) || !sayFitsAct(d.action, params, oldSay) || placeConflict || thingConflict) {
      const fixedSay = `I ${plainActPhrase(d.action, params, targetThing || targetPlace || place)}`
      if (fixedSay !== d.say) {
        d.say = fixedSay
        changed += 1
      }
    }
    // The same guard as the store: any stored decision from today, whatever its
    // age, has a first-person act line with one real place and plain subject.
    const beforeSay = String(d.say ?? '')
    const beforeBecause = String(d.because ?? '')
    const beforeWhy = String(d.planWhy ?? '')
    if (repairDecisionSay(d as unknown as Record<string, unknown>, place)) {
      if (String(d.say ?? '') !== beforeSay) changed += 1
      if (String(d.because ?? '') !== beforeBecause) changed += 1
      if (String(d.planWhy ?? '') !== beforeWhy) changed += 1
    }
    prevBecause.push(because)
    prevWhy.push(planWhy)
  }

  // Paintings: the key belongs to the subject phrase, the title is a whole
  // plain phrase and never a shorter cut of its subject, and a wrong time word
  // is dropped using the painted hour in his own local time. Old rows are
  // included. A clause, event or abstraction is repaired to a real drawable
  // thing; a material, wash, colour, band, edge, patch or picture part is
  // repaired to the real thing painted. No new painting is made and the
  // current project is not touched.
  const madeList = ((state as unknown as { made?: unknown[] }).made ?? []) as Record<string, unknown>[]
  const BAD_PAINT_NAME_RE = /\b(?:wash|washes|watercolou?rs?|colou?rs?|pigments?|inks?|paints?|bands?|edges?|patches?|parts?|pieces?|sections?|strips?|stripes?|areas?)\b/i
  const badThingName = (raw: unknown): boolean => {
    const text = plainPaintingName(raw)
    if (!text) return false
    return BAD_PAINT_NAME_RE.test(text) && !repairPaintSubject(text, 5)
  }
  const realThingFromText = (raw: string): string => {
    const text = raw.toLowerCase()
    if (/\bwater(?:colou?rs?)?\b/.test(text)) return 'the water'
    if (/\b(?:pond|sea|ocean|lake|river|stream|waves?|reeds?|cattails?|lilies)\b/.test(text)) return 'the water'
    if (/\b(?:sky|skies|clouds?)\b/.test(text)) return 'the sky'
    if (/\b(?:house|home|cottage|cabin)\b/.test(text)) return 'the house'
    if (/\b(?:tree|branch|branches|trunk|leaf|leaves)\b/.test(text)) return 'the tree'
    if (/\b(?:cat|kitten)\b/.test(text)) return 'a cat'
    if (/\b(?:dog|puppy|hound)\b/.test(text)) return 'a dog'
    if (/\b(?:bird|owl|robin|wren)\b/.test(text)) return 'a bird'
    if (/\b(?:notebook|book|journal)\b/.test(text)) return 'the notebook'
    if (/\b(?:statue|monument|sculpture)\b/.test(text)) return 'the statue'
    if (/\b(?:wheelbarrow|barrow)\b/.test(text)) return 'the wheelbarrow'
    if (/\b(?:flower|rose|daisy|tulip)\b/.test(text)) return 'a flower'
    if (/\b(?:fire|flame|ember)\b/.test(text)) return 'the fire'
    if (/\b(?:stone|rock|pebble)\b/.test(text)) return 'the stone'
    if (/\b(?:easel)\b/.test(text)) return 'the easel'
    if (/\b(?:boat|ship)\b/.test(text)) return 'a boat'
    if (/\b(?:fish|whale)\b/.test(text)) return 'a fish'
    if (/\b(?:moon)\b/.test(text)) return 'the moon'
    if (/\b(?:sun|sunset|sunrise)\b/.test(text)) return 'the sun'
    if (/\b(?:star|planet)\b/.test(text)) return 'a star'
    return ''
  }
  const realThingForBadRow = (m: Record<string, unknown>, src: Record<string, unknown> | null, rawSub: string, rawTitle: string): string => {
    const look = String(src?.look ?? '').toLowerCase()
    const byLook: Record<string, string> = {
      sea: 'the water', pond: 'the water', sky: 'the sky', cloud: 'the sky', house: 'the house',
      tree: 'the tree', cat: 'a cat', dog: 'a dog', bird: 'a bird', duck: 'a duck',
      rabbit: 'a rabbit', giraffe: 'a giraffe', fish: 'a fish', boat: 'a boat', moon: 'the moon',
      sun: 'the sun', star: 'a star', board: 'the board', flower: 'a flower', seed: 'the seed',
      fire: 'the fire', book: 'the notebook', lamp: 'the lamp', bridge: 'the bridge',
      stone: 'the stone', wheelbarrow: 'the wheelbarrow', statue: 'the statue', crate: 'the crate',
      workbench: 'the workbench', greenhouse: 'the greenhouse', porch: 'the porch',
      bench: 'the bench', path: 'the path', rain: 'the rain', pot: 'the pot', ladder: 'the ladder',
      railway: 'the railway', friend: 'the person', rope: 'the rope',
    }
    if (byLook[look]) return byLook[look]
    const words = [src?.words, src?.why, src?.subject, rawTitle, rawSub].map((v) => String(v ?? '')).join(' ')
    const fromWords = realThingFromText(words)
    if (fromWords) return fromWords
    // Nearest real painting row of the same day is the next true thing.
    const when = Date.parse(String(m.at ?? ''))
    if (Number.isFinite(when)) {
      const list = ((state as unknown as { made?: unknown[] }).made ?? []) as Record<string, unknown>[]
      let best = ''
      let bestMs = Infinity
      for (const other of list) {
        if (!other || other === m || other.kind !== 'painting') continue
        const otherAt = Date.parse(String(other.at ?? ''))
        if (!Number.isFinite(otherAt)) continue
        if (localDateKey(new Date(otherAt)) !== localDateKey(new Date(when))) continue
        const title = plainPaintingName(other.title ?? other.subject ?? '')
        if (!title || badThingName(title) || !repairPaintSubject(title, 5)) continue
        const diff = Math.abs(otherAt - when)
        if (diff < bestMs) {
          bestMs = diff
          best = repairPaintSubject(title, 5)
        }
      }
      if (best) return best
    }
    return realWorldPaintSubject(state as never).subject
  }
  for (const m of madeList) {
    if (!m || typeof m !== 'object') continue
    const src = m.source && typeof m.source === 'object' ? (m.source as Record<string, unknown>) : null
    if (m.kind === 'page') continue
    if (m.kind !== 'painting') continue
    const selfPic = isSelfPicture(m as unknown as Made)
    const hour = typeof m.at === 'string' ? paintLocalHour(m.at, Number(state.hour ?? 12)) : Number(state.hour ?? 12)
    const rawSub = typeof m.subject === 'string' ? m.subject : ''
    const rawSrcSub = src && typeof src.subject === 'string' ? src.subject : ''
    // The old kept picture from the first days is a self picture by id only and
    // keeps its own title, subject and key. A real self portrait says self in
    // its row, source or words, and that row is repaired to myself.
    const selfText = `${m.title ?? ''} ${m.subject ?? ''} ${src?.subject ?? ''} ${src?.words ?? ''}`.toLowerCase()
    const realSelf =
      m.self === true ||
      src?.self === true ||
      src?.shelf === 'self' ||
      /\b(self[- ]?portrait|portrait of myself|myself|my own face|my face)\b/.test(selfText)
    if (badThingName(rawSub) || badThingName(m.title)) {
      const thing = realThingForBadRow(m, src, rawSub, String(m.title ?? ''))
      if (thing) {
        if (m.subject !== thing) {
          m.subject = thing
          changed += 1
        }
        if (src && src.subject !== thing) {
          src.subject = thing
          changed += 1
        }
        if (src && (!src.look || src.look === 'generic')) {
          const realLook = lookForSubject(thing)
          if (src.look !== realLook) {
            src.look = realLook
            changed += 1
          }
        }
        if (m.title !== thing) {
          m.title = thing
          changed += 1
        }
        const key = paintKeyForSubject(thing)
        if (m.subjectKey !== key) {
          m.subjectKey = key
          changed += 1
        }
        continue
      }
    }
    if (selfPic && realSelf) {
      // A self portrait is the real subject "myself", keyed to myself. Keep
      // its time, title and picture; never call it a friend or "a myself".
      if (m.subject !== 'myself') {
        m.subject = 'myself'
        changed += 1
      }
      if (src && src.subject !== 'myself') {
        src.subject = 'myself'
        changed += 1
      }
      if (src && src.self !== true) {
        src.self = true
        changed += 1
      }
      if (m.self !== true) {
        m.self = true
        changed += 1
      }
      if (m.subjectKey !== 'myself') {
        m.subjectKey = 'myself'
        changed += 1
      }
      continue
    }
    let nextSubject = repairPaintSubject(plainPaintingName(rawSub), 5) || repairPaintSubject(plainPaintingName(rawSrcSub), 5) || ''
    if (!nextSubject) {
      // Pick a real thing from that hour: the same-time paint decision if it
      // names one, otherwise a real thing from his world.
      const when = String(m.at ?? '')
      const same = (state.decisions ?? []).find(
        (d) => String(d.action ?? '').toLowerCase() === 'paint' && String(d.at ?? '') === when,
      )
      const dParams = same && same.params && typeof same.params === 'object' ? (same.params as Record<string, unknown>) : null
      const offered = dParams ? [dParams.subject, dParams.title] : []
      for (const v of offered) {
        const fixed = repairPaintSubject(plainPaintingName(v), 5)
        if (fixed) {
          nextSubject = fixed
          break
        }
      }
      if (!nextSubject) nextSubject = realWorldPaintSubject(state).subject
    }
    if (typeof m.subject === 'string' && nextSubject && m.subject !== nextSubject) {
      m.subject = nextSubject
      changed += 1
    }
    if (src && typeof src.subject === 'string' && nextSubject && src.subject !== nextSubject) {
      src.subject = nextSubject
      changed += 1
    }
    const key = paintKeyForSubject(nextSubject || rawSub || rawSrcSub || (typeof m.title === 'string' ? m.title : ''))
    if (typeof m.subjectKey === 'string' && m.subjectKey !== key) {
      m.subjectKey = key
      changed += 1
    }
    if (typeof m.title === 'string' && !(selfPic && !realSelf)) {
      const plainTitle = plainPaintingName(m.title)
      const titleStrict = plainTitle ? tidySubject(plainTitle, 5) : ''
      const dropped = plainTitle ? dropWrongPaintTimeWord(plainTitle, hour) : ''
      let nextTitle = plainTitle
      if (!titleStrict) nextTitle = nextSubject || plainTitle
      else if (dropped && dropped !== plainTitle) nextTitle = dropped
      if (nextTitle && nextSubject && paintTitleCutsSubject(nextTitle, nextSubject)) nextTitle = nextSubject
      if (nextTitle && !legacyPaintingTitleGood(nextTitle)) {
        const fallback = capWholeWords(plainPaintingName(nextSubject || tidySubject(m.title, 4)), 40)
        nextTitle = legacyPaintingTitleGood(fallback) ? fallback : 'a picture'
      }
      if (nextTitle && nextTitle !== m.title) {
        const oldTitle = m.title
        m.title = nextTitle
        changed += 1
        if (m.drawing && typeof (m.drawing as Record<string, unknown>).title === 'string') {
          const d = m.drawing as Record<string, unknown>
          const dTitle = String(d.title)
          const droppedTime = plainTitle && dropMarginPaintTimeWord(oldTitle, hour) === nextTitle && nextTitle !== oldTitle
          if (droppedTime && dTitle === oldTitle) {
            d.title = nextTitle
            changed += 1
          }
        }
      }
    }
  }

  // Paint decisions say the thing the picture really names now.
  for (const d of state.decisions ?? []) {
    if (!d || String(d.action ?? '').toLowerCase() !== 'paint') continue
    const match = madeList.find(
      (m) => m && m.kind === 'painting' && String(m.at ?? '') === String(d.at ?? '') && typeof m.subject === 'string' && typeof m.title === 'string',
    )
    if (match) {
      const p = { ...((d.params ?? {}) as Record<string, unknown>) }
      if (p.subject !== match.subject || p.title !== match.title) {
        p.subject = match.subject
        p.title = match.title
        d.params = p as never
        changed += 1
      }
    }
    const beforeSay = String(d.say ?? '')
    const beforeBecause = String(d.because ?? '')
    const beforeWhy = String(d.planWhy ?? '')
    const place = String(((d.changes as unknown as Record<string, unknown> | undefined)?.place ?? (d.params as Record<string, unknown> | undefined)?.to ?? state.place ?? ''))
    if (repairDecisionSay(d as unknown as Record<string, unknown>, place)) {
      if (String(d.say ?? '') !== beforeSay) changed += 1
      if (String(d.because ?? '') !== beforeBecause) changed += 1
      if (String(d.planWhy ?? '') !== beforeWhy) changed += 1
    }
  }

  // A second page with the same text on the same day is not kept; the latest
  // page stays and the older duplicate goes.
  const seenPages = new Map<string, number>()
  for (let i = madeList.length - 1; i >= 0; i -= 1) {
    const m = madeList[i]
    if (!m || m.kind !== 'page') continue
    const pageText = String(m.text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    if (!pageText) continue
    const dayKey = String(m.day ?? String(m.at ?? '').slice(0, 10))
    const key = `${dayKey}|${pageText}`
    if (seenPages.has(key)) {
      madeList.splice(i, 1)
      changed += 1
    } else seenPages.set(key, i)
  }

  // Every stored page is rebuilt as his real day for its own time, from the
  // real trace and made rows only. A day too thin for a real page has no page
  // when that day has real rows; a very old page with no day rows at all is
  // kept as it is. Time, id and day stay untouched.
  const keptMade: Record<string, unknown>[] = []
  for (const m of madeList) {
    if (!m || m.kind !== 'page') {
      keptMade.push(m)
      continue
    }
    const built = buildRealDayPage(state, String(m.at ?? ''))
    if (!built) {
      if (dayHasRealRows(state, String(m.at ?? ''))) {
        changed += 1
        continue
      }
      // Very old pages with no day rows are kept, but a broken title still
      // takes the plain thing its own words name, never an I-memory line.
      const oldTitle = capWholeWords(plainPaintingName(String(m.title ?? '')), 40)
      if (!oldTitle || !pageTitleGood(oldTitle) || /^i\b/i.test(oldTitle) || /^a page$/i.test(oldTitle)) {
        const thing = String(m.text ?? '').match(/\bthe\s+[a-z]+\b/i)?.[0] ?? ''
        const fallback = capWholeWords(plainPaintingName(thing || 'the page'), 40)
        if (fallback && pageTitleGood(fallback) && fallback !== m.title) {
          m.title = fallback
          changed += 1
        }
      }
      keptMade.push(m)
      continue
    }
    if (m.title !== built.title) {
      m.title = built.title
      changed += 1
    }
    if (m.text !== built.text) {
      m.text = built.text
      changed += 1
    }
    keptMade.push(m)
  }
  if (keptMade.length !== madeList.length) madeList.splice(0, madeList.length, ...keptMade)

  // Rebuilt pages can now say the same real day twice. The latest page stays,
  // the older duplicate on the same day goes.
  const seenRealPages = new Map<string, number>()
  for (let i = madeList.length - 1; i >= 0; i -= 1) {
    const m = madeList[i]
    if (!m || m.kind !== 'page') continue
    const pageText = String(m.text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    if (!pageText) continue
    const dayKey = String(m.day ?? String(m.at ?? '').slice(0, 10))
    const key = `${dayKey}|${pageText}`
    if (seenRealPages.has(key)) {
      madeList.splice(i, 1)
      changed += 1
    } else seenRealPages.set(key, i)
  }

  const trace = ((state as unknown as { trace?: Record<string, unknown>[] }).trace ?? [])
  for (const entry of trace) {
    if (!entry || typeof entry !== 'object') continue
    if (entry.action === 'intention') {
      const title = plainIntentionTitle(entry.title, actFromTitle(String(entry.title ?? '')), '')
      if (title !== entry.title) {
        entry.title = title
        changed += 1
      }
      const act = actFromTitle(title)
      if (typeof entry.doneWhen === 'string') {
        const done = sayLineBad(entry.doneWhen) || /\b(?:plant|sit|scrape|look|rest)\s+and\s+(?:plant|sit)\b/i.test(entry.doneWhen)
          ? plainDoneWhen(act, title, '')
          : entry.doneWhen
        if (done !== entry.doneWhen) {
          entry.doneWhen = done
          changed += 1
        }
      }
      if (typeof entry.because === 'string') {
        const fallback =
          entry.change === 'carried'
            ? 'I have not finished it yet'
            : entry.change === 'finished'
              ? 'I did what I set out to do'
              : plainIntentionDrop(act, entry.because, title)
        let why = plainSay(entry.because, fallback)
        if (entry.change === 'carried' && !/\bI\b/.test(why)) why = 'I have not finished it yet'
        if (why !== entry.because) {
          entry.because = why
          changed += 1
        }
      }
    }
    if (typeof entry.intention === 'string' && entry.intention) {
      const fixedIntention = plainIntentionTitle(entry.intention, actFromTitle(entry.intention), '')
      if (fixedIntention !== entry.intention) {
        entry.intention = fixedIntention
        changed += 1
      }
    }
    if ('question' in entry && typeof entry.question === 'string') {
      if (/\ba-\d+\b|[?\"\u201c\u201d]/.test(entry.question) || isAskLine(entry.question)) {
        delete entry.question
        changed += 1
      }
    }
    for (const key of ['why', 'because', 'thought', 'title', 'doneWhen'] as const) {
      const v = entry[key]
      if (key === 'because' && entry.action === 'intention') continue
      if (typeof v === 'string' && (/\ba-\d{3,}\b|[?\"\u201c\u201d]/.test(v) || /\byou did that\b|\bCurbin\b/i.test(v))) {
        const fb = key === 'thought' ? 'I am taking this step for myself' : key === 'title' ? 'take one small step' : 'I did what I set out to do'
        const fixed =
          key === 'title'
            ? plainIntentionTitle(v, '', '')
            : key === 'why'
              ? plainWriting(String(v).replace(/[?\"\u201c\u201d]/g, ' ').replace(/\s+/g, ' ').trim()) || 'the yard rule refused this act'
              : plainSay(v, fb)
        if (fixed !== v) {
          entry[key] = fixed
          changed += 1
        }
      }
    }
  }

  const beatJournalAts = new Set(
    (state.existenceBeats?.beats ?? [])
      .filter((b) => b && b.kind === 'diary' && typeof b.journalAt === 'string')
      .map((b) => String(b.journalAt)),
  )
  for (const j of state.journal ?? []) {
    if (!j) continue
    // A 30-minute diary beat is his own reflection, not a day-part page or a trace line.
    const isBeat = beatJournalAts.has(String(j.at ?? '')) || /^reflection at \d{2}:\d{2}$/.test(String(j.block ?? ''))
    if (isBeat) continue
    const block = plainJournalBlock(j.block)
    if (block !== j.block) {
      j.block = block
      changed += 1
    }
    // A stored diary line gets the same prose rules as a page: real acts only,
    // settings for walks, no place or time tails, no filler and no repeated
    // sentence opening. Its time, block, day and source stay as they are.
    const rawText = String(j.text ?? '')
    if (rawText && journalLineNeedsProseFix(rawText)) {
      const fixed = journalLineFromTrace(state, String(j.at ?? ''), { ignoreRecent: true })
      if (fixed && fixed !== rawText) {
        j.text = fixed
        changed += 1
      }
    }
  }

  // Keep the outcomes of intentions dropped or finished today from the trace.
  const host = state as unknown as { intentionOutcomes?: { at: string; day: number; title: string; change: string; because: string }[] }
  const list = host.intentionOutcomes ?? []
  for (const e of trace) {
    if (!e || e.action !== 'intention') continue
    const change = String(e.change ?? '')
    if (change !== 'dropped' && change !== 'finished') continue
    const at = String(e.at ?? '')
    const local = String(state.localDate ?? '')
    const sameDay = local ? at.slice(0, 10) === local : true
    if (!sameDay) continue
    const day = Number(state.day) || 0
    const title = String(e.title ?? '')
    const because = String(e.because ?? '')
    if (title && at && !list.some((o) => o && o.at === at && o.title === title && o.change === change)) {
      list.push({ at, day, title, change, because })
      changed += 1
    }
  }
  if (list.length) host.intentionOutcomes = list.slice(-40)

  // An intention note is not an act: at most one row per act, never two at
  // the same timestamp and never back to back.
  changed += tidyIntentionTrace(state)

  // A project closed without matching work behind every step is re-opened,
  // its false done fields are cleared, and the false done line is dropped.
  if (repairProjectMatch(state)) changed += 1

  // Paint try and finished rows carry the same title rule as made rows: a time
  // word that does not fit the painted hour is dropped and the subject stays.
  for (const t of state.paintTries ?? []) {
    const hour = typeof t.at === 'string' ? paintLocalHour(t.at, Number(state.hour ?? 12)) : Number(state.hour ?? 12)
    if (typeof t.title === 'string') {
      const dropped = dropMarginPaintTimeWord(t.title, hour)
      if (dropped && dropped !== t.title) {
        t.title = dropped
        changed += 1
      }
    }
    if (t.drawing && typeof t.drawing.title === 'string') {
      const dropped = dropMarginPaintTimeWord(t.drawing.title, hour)
      if (dropped && dropped !== t.drawing.title) {
        t.drawing.title = dropped
        changed += 1
      }
    }
  }
  for (const f of state.finished ?? []) {
    if (typeof f.at !== 'string' || typeof f.text !== 'string') continue
    const dropped = dropMarginPaintTimeWord(f.text, paintLocalHour(f.at, Number(state.hour ?? 12)))
    if (dropped && dropped !== f.text) {
      f.text = dropped
      changed += 1
    }
  }

  // Every stored close record is rebuilt from the day's trace and made rows:
  // at most two whole grounded sentences, no colon tail, step text or imperative.
  const closeRecords = new Set<Record<string, unknown>>()
  for (const list of [
    state.dayCloses ?? [],
    state.dayReflections ?? [],
    state.dayReflection ? [state.dayReflection] : [],
  ]) {
    for (const r of list as unknown as Record<string, unknown>[]) if (r && typeof r === 'object') closeRecords.add(r)
  }
  for (const r of closeRecords) {
    if (typeof r.day !== 'string' || !r.day || typeof r.at !== 'string') continue
    const atMs = Date.parse(r.at)
    if (!Number.isFinite(atMs)) continue
    const lines = buildDayCloseLines(state, { day: r.day, now: new Date(atMs), recordRecentSay: false })
      .filter((line) => dayCloseLineGrounded(state, line, String(r.day)))
      .slice(0, 2)
    const text = lines.join(' ')
    const oldLines = Array.isArray(r.lines) ? r.lines : []
    const oldLeft = typeof r.leftOpen === 'string' ? r.leftOpen : ''
    if (JSON.stringify(oldLines) !== JSON.stringify(lines) || r.text !== text || oldLeft !== (lines[1] ?? '')) {
      r.lines = lines
      r.text = text
      if (lines[1]) r.leftOpen = lines[1]
      else delete r.leftOpen
      if (!lines[2]) {
        delete r.noticed
        delete r.felt
      }
      changed += 1
    }
  }

  // Voice rows on the live day: repeated/formula answer closers end on the
  // last real act, invented number phrases are removed, like things are whole
  // phrases, and a plan with no real steps has no goal. Rows and fields stay.
  const beforeDedupe = (state.answers ?? []).length
  const dedupedAnswers = dedupeAnswerRows((state.answers ?? []) as { id?: string; at?: string; words?: string }[], state as never)
  if (dedupedAnswers.length !== beforeDedupe) changed += beforeDedupe - dedupedAnswers.length
  state.answers = sortAnswersNewest(dedupedAnswers) as never
  const answers = (state.answers ?? []) as { at?: string; words?: string }[]
  // Every stored answer and answer trace row loses the past-tense time break,
  // on every day. The change is field-limited to words and idempotent.
  for (const a of answers) {
    if (!a || typeof a.words !== 'string') continue
    if (isRefusalLine(a.words)) {
      a.words = stripRefusalLines(a.words) || 'I kept to my day in the yard.'
      changed += 1
    }
    const fixed = repairTenseBreak(a.words)
    if (fixed && fixed !== a.words) {
      a.words = fixed
      changed += 1
    }
  }
  for (const t of (((state as unknown as { trace?: Record<string, unknown>[] }).trace) ?? [])) {
    if (!t || t.action !== 'answer' || typeof t.words !== 'string') continue
    if (isRefusalLine(t.words)) {
      t.words = stripRefusalLines(t.words) || 'I kept to my day in the yard.'
      changed += 1
    }
    const fixed = repairTenseBreak(t.words)
    if (fixed && fixed !== t.words) {
      t.words = fixed
      changed += 1
    }
  }
  const recentSayClean = (state as unknown as { recentSay?: unknown }).recentSay
  if (Array.isArray(recentSayClean)) {
    for (let i = 0; i < recentSayClean.length; i += 1) {
      const row = recentSayClean[i]
      if (typeof row === 'string') {
        if (!isRefusalLine(row)) continue
        const fixed = stripRefusalLines(row)
        if (fixed) recentSayClean[i] = fixed
        else recentSayClean.splice(i--, 1)
        changed += 1
      } else if (row && typeof row === 'object') {
        const rec = row as Record<string, unknown>
        for (const key of ['words', 'text', 'sentence'] as const) {
          if (typeof rec[key] !== 'string' || !isRefusalLine(rec[key])) continue
          rec[key] = stripRefusalLines(rec[key]) || 'I kept to my day in the yard.'
          changed += 1
        }
      }
    }
  }
  const madeClean = (state as unknown as { made?: unknown }).made
  if (Array.isArray(madeClean)) {
    for (const row of madeClean) {
      if (!row || typeof row !== 'object') continue
      const rec = row as Record<string, unknown>
      if (rec.kind !== 'page') continue
      for (const key of ['text', 'words', 'body'] as const) {
        if (typeof rec[key] !== 'string' || !isRefusalLine(rec[key])) continue
        rec[key] = stripRefusalLines(rec[key]) || 'I kept to my day in the yard.'
        changed += 1
      }
    }
  }
  const currentAnswers = answers.filter((a) => a && typeof a.words === 'string' && isCurrentDayAt(a.at, state))
  const chronological = [...currentAnswers].sort((a, b) => (Date.parse(String(a.at ?? '')) || 0) - (Date.parse(String(b.at ?? '')) || 0))
  const repairedWordsByAt = new Map<string, string>()
  for (let i = 0; i < chronological.length; i += 1) {
    const a = chronological[i]!
    const previous = chronological
      .slice(Math.max(0, i - 6), i + 7)
      .filter((x) => x !== a)
      .map((x) => String(x?.words ?? ''))
    let fixed = repairAnswerText(a.words, {
      previous,
      state,
      repairDigits: true,
      repairEndings: true,
    })
    if (fixed) {
      const priorTwo = chronological.slice(Math.max(0, i - 2), i).map((x) => ({ at: x.at, words: String(x.words ?? '') }))
      const isLatest = i === chronological.length - 1
      fixed = repairAnswerRepeats(fixed, priorTwo, state, a.at, isLatest)
      fixed = repairAnswerText(fixed, { previous, state, repairDigits: true, repairEndings: true })
      if (isLatest) {
        // The list guard can make the answer a two-act line; run it again on
        // that result so the repair reaches the same fixed point in one pass.
        const again = repairAnswerRepeats(fixed, priorTwo, state, a.at, true)
        if (again && again !== fixed) fixed = repairAnswerText(again, { previous, state, repairDigits: true, repairEndings: true })
      }
      const prevAns = i > 0 ? chronological[i - 1] : undefined
      if (prevAns) {
        const sent = repairAnswerSentenceRepeats(fixed, { at: prevAns.at, words: String(prevAns.words ?? '') })
        if (sent && sent !== fixed) fixed = repairAnswerText(sent, { previous, state, repairDigits: true, repairEndings: true })
      }
    }
    if (fixed && fixed !== a.words) {
      a.words = fixed
      changed += 1
    }
    if (a.at && fixed) repairedWordsByAt.set(String(a.at), fixed)
  }
  const tenseOrder = [...answers].sort(
    (x, y) => (Date.parse(String(x?.at ?? '')) || 0) - (Date.parse(String(y?.at ?? '')) || 0),
  )
  for (const a of tenseOrder) {
    if (!a || typeof a.words !== 'string') continue
    const tenseFixed = normalizeAnswerTense(a.words)
    if (tenseFixed && tenseFixed !== a.words) {
      let fixed = tenseFixed
      const ci = chronological.indexOf(a as never)
      if (ci >= 0) {
        const previous = chronological
          .slice(Math.max(0, ci - 6), ci + 7)
          .filter((x) => x !== a)
          .map((x) => String(x?.words ?? ''))
        const priorTwo = chronological.slice(Math.max(0, ci - 2), ci).map((x) => ({ at: x.at, words: String(x.words ?? '') }))
        const isLatest = ci === chronological.length - 1
        const opts = { previous, state, repairDigits: true, repairEndings: true }
        let again = repairAnswerText(fixed, opts)
        if (again) fixed = again
        again = repairAnswerRepeats(fixed, priorTwo, state, a.at, isLatest)
        if (again) fixed = again
        again = repairAnswerText(fixed, opts)
        if (again) fixed = again
        if (isLatest) {
          again = repairAnswerRepeats(fixed, priorTwo, state, a.at, true)
          if (again && again !== fixed) {
            const last = repairAnswerText(again, opts)
            if (last) fixed = last
          }
        }
        const prevAns = ci > 0 ? chronological[ci - 1] : undefined
        if (prevAns) {
          const sent = repairAnswerSentenceRepeats(fixed, { at: prevAns.at, words: String(prevAns.words ?? '') })
          if (sent && sent !== fixed) {
            const last = repairAnswerText(sent, opts)
            if (last) fixed = last
          }
        }
      }
      if (fixed !== a.words) {
        a.words = fixed
        changed += 1
      }
    }
  }
  for (let i = 0; i < chronological.length; i += 1) {
    const a = chronological[i]!
    const previous = chronological
      .slice(Math.max(0, i - 6), i + 7)
      .filter((x) => x !== a)
      .map((x) => String(x?.words ?? ''))
    const opts = { previous, state, repairDigits: true, repairEndings: true }
    let fixed = repairAnswerText(a.words, opts)
    if (fixed) {
      const priorTwo = chronological.slice(Math.max(0, i - 2), i).map((x) => ({ at: x.at, words: String(x.words ?? '') }))
      const isLatest = i === chronological.length - 1
      fixed = repairAnswerRepeats(fixed, priorTwo, state, a.at, isLatest)
      fixed = repairAnswerText(fixed, opts)
      if (isLatest) {
        const again = repairAnswerRepeats(fixed, priorTwo, state, a.at, true)
        if (again && again !== fixed) fixed = repairAnswerText(again, opts)
      }
      const prevAns = i > 0 ? chronological[i - 1] : undefined
      if (prevAns) {
        const sent = repairAnswerSentenceRepeats(fixed, { at: prevAns.at, words: String(prevAns.words ?? '') })
        if (sent && sent !== fixed) fixed = repairAnswerText(sent, opts)
      }
    }
    if (fixed && fixed !== a.words) {
      a.words = fixed
      changed += 1
    }
  }
  // Compare sentences across the newest 260 answers, including the day
  // boundary, so near-copy pairs lead with what is different and keep at most
  // one repeated deed. The extra margin keeps the newest 120 pairs repaired as
  // new answers shift the window. This changes only the words field.
  const recentAll = answers
    .map((a, idx) => ({ a, idx, ms: Date.parse(String(a?.at ?? '')) || 0 }))
    .sort((x, y) => x.ms - y.ms || x.idx - y.idx)
    .slice(-260)
  for (let i = 1; i < recentAll.length; i += 1) {
    const cur = recentAll[i]!.a
    const prev = recentAll[i - 1]!.a
    if (!cur || typeof cur.words !== 'string' || !prev || typeof prev.words !== 'string') continue
    let fixed = cur.words
    const prevWindow = recentAll
      .slice(Math.max(0, i - 6), i + 7)
      .filter((x) => x.a !== cur)
      .map((x) => String(x.a?.words ?? ''))
    for (let pass = 0; pass < 2; pass += 1) {
      const next = repairAnswerSentenceRepeats(fixed, { at: prev.at, words: String(prev.words ?? '') })
      if (!next || next === fixed) break
      fixed = repairAnswerText(next, { previous: prevWindow, state, repairDigits: true, repairEndings: true })
    }
    if (fixed && fixed !== cur.words) {
      cur.words = fixed
      changed += 1
    }
  }
  const recentAnswerWords = chronological.slice(-12).map((x) => String(x?.words ?? ''))
  for (const t of (((state as unknown as { trace?: Record<string, unknown>[] }).trace) ?? [])) {
    if (!t || typeof t !== 'object' || !isCurrentDayAt(t.at, state)) continue
    if (t.action === 'answer' && typeof t.words === 'string') {
      const traceAt = Date.parse(String(t.at ?? ''))
      const nearAnswer = chronological.find((x) => {
        const at = Date.parse(String(x.at ?? ''))
        return Number.isFinite(at) && Number.isFinite(traceAt) && Math.abs(at - traceAt) <= 5
      })
      let fixed = nearAnswer ? String(nearAnswer.words ?? '') : ''
      if (!fixed) {
        fixed = repairAnswerText(t.words, {
          previous: recentAnswerWords,
          state,
          repairDigits: true,
          repairEndings: true,
        })
        const priorTwo = chronological
          .filter((x) => (Date.parse(String(x.at ?? '')) || 0) < (Date.parse(String(t.at ?? '')) || 0))
          .slice(-2)
          .map((x) => ({ at: x.at, words: String(x.words ?? '') }))
        fixed = repairAnswerRepeats(fixed, priorTwo, state, String(t.at ?? ''), false)
        fixed = repairAnswerText(fixed, {
          previous: recentAnswerWords,
          state,
          repairDigits: true,
          repairEndings: true,
        })
      }
      if (fixed && fixed !== t.words) {
        t.words = fixed
        changed += 1
      }
    }
    if (t.action === 'like') {
      for (const key of ['thing', 'words'] as const) {
        if (typeof t[key] !== 'string') continue
        const fixed = repairStoredLikeThing(t[key], state)
        if (fixed && fixed !== t[key]) {
          t[key] = fixed
          changed += 1
        }
      }
    }
  }
  // Keep every answer trace row in step with its stored answer words.
  for (const t of (((state as unknown as { trace?: Record<string, unknown>[] }).trace) ?? [])) {
    if (!t || t.action !== 'answer' || typeof t.words !== 'string') continue
    const traceAt = Date.parse(String(t.at ?? ''))
    const near = answers.find((a) => {
      const at = Date.parse(String(a?.at ?? ''))
      return Number.isFinite(at) && Number.isFinite(traceAt) && Math.abs(at - traceAt) <= 5
    })
    if (near && typeof near.words === 'string' && near.words !== t.words) {
      t.words = near.words
      changed += 1
    }
  }
  if (state.plan && Array.isArray((state.plan as unknown as { acts?: unknown }).acts) && syncPlanGoalSteps(state.plan, state.plan.goal)) changed += 1

  return changed
}

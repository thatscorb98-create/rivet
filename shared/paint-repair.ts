/**
 * Repair stored painting names from each row's own recorded data only.
 *
 * A stored title or subject may be a verb clause, a glued article fragment, an
 * adjective with no noun, or a bare number. The repair first derives a real
 * thing from the row itself (its subject, title, source subject, trace subject,
 * wonder or interest words, look, place), then gives the try, the made row,
 * the drawing, the seeing line, the finished line and any sentence about the
 * picture the one accepted name. When the row holds nothing real ("some days",
 * "few acts"), the name is left out and counted as unfixable.
 */
import type { CreatureState } from './types'
import type { Made, PaintTry } from './zoo'
import {
  cleanPaintName,
  dropWrongPaintTimeWord,
  extractThing,
  paintKeyForSubject,
  paintLocalHour,
  paintNameAccepted,
  paintSubjectAccepted,
  paintTitleCutsSubject,
  repairPaintName,
  rewritePaintSeeingSubject,
} from './painting'
import { placeLabelOf } from './places'
import { compose, freshTitle, isPaintLook, lookForSubject, titleSubjectBase, viewPhraseOf } from './subjects'
import { measure } from './reads'
import { capWholeWords, noBirdIdentity } from './words'

type AnyRow = Record<string, any>

export type PaintTitleRepairResult = {
  changedMade: number
  changedTries: number
  changedRows: number
  unfixable: number
  unfixableRows: { kind: 'made' | 'try'; at: string; title: string }[]
  changedFinished: number
  changedDecisions: number
  changedCreatureAnswers: number
  changedSoulAnswers: number
  changedCreatureTrace: number
  changedRecentSay: number
  aliases: { old: string; new: string }[]
}

const safeStr = (v: unknown): string => (typeof v === 'string' ? v : '')

const hourOf = (at: unknown): number => paintLocalHour(at, 12)

const acceptedSubjectFromPhrase = (raw: unknown): string => {
  const line = safeStr(raw).trim()
  if (!line) return ''
  const plain = cleanPaintName(line)
  const direct = paintSubjectAccepted(plain, 5)
  if (direct) return direct
  return repairPaintName(plain, 5)
}

function deriveSubjectForRow(state: CreatureState, row: AnyRow): string {
  const own = acceptedSubjectFromPhrase(row.subject)
  if (own) return own
  const src = row.source && typeof row.source === 'object' ? (row.source as AnyRow) : null
  if (src) {
    const srcSub = acceptedSubjectFromPhrase(src.subject)
    if (srcSub) return srcSub
  }
  // the real trace subject at the same instant, when it names a real thing
  const at = safeStr(row.at)
  if (at) {
    const ms = Date.parse(at)
    const trace = ((state as unknown as { trace?: AnyRow[] }).trace ?? [])
    const hit = trace.find((t) => {
      if (String(t.action ?? '').toLowerCase() !== 'paint') return false
      const tms = Date.parse(String(t.at ?? ''))
      return Number.isFinite(ms) && Number.isFinite(tms) ? Math.abs(tms - ms) <= 2000 : String(t.at ?? '') === at
    })
    if (hit) {
      const traceThing = acceptedSubjectFromPhrase(hit.subject)
      if (traceThing) return traceThing
    }
  }
  // the wonder or interest thing in his own recorded words
  if (src && typeof src.words === 'string') {
    const thing = extractThing(src.words, state, { preferWorld: true, verbs: true })
    const fixed = acceptedSubjectFromPhrase(thing)
    if (fixed) return fixed
  }
  // a real look, but only a real thing, never generic/friend
  const look = safeStr(row.look).toLowerCase()
  if (look && !['generic', 'friend', 'myself', 'unknown', ''].includes(look)) {
    const lookThing = acceptedSubjectFromPhrase(`the ${look}`)
    if (lookThing) return lookThing
  }
  // the real place recorded on this row
  if (typeof row.place === 'string' && row.place) {
    const placeThing = acceptedSubjectFromPhrase(placeLabelOf(state, row.place))
    if (placeThing) return placeThing
  }
  return ''
}

const VIEW_HIT_RE = /\b(?:in a wide view|in a small view|from the left|from the right|from above|from low down|from low|close up)\b/gi
const VIEW_END_RE = /\bfrom\s+(?:the\s+)?[a-z]{1,2}$|\bin a wide$|\bin a small$|\bclose$/i

/** True when a stored title holds stacked view fragments, a repeated phrase or a cut view word. */
function stackedTitle(raw: unknown): boolean {
  const line = safeStr(raw).trim()
  if (!line) return false
  const hits = line.match(VIEW_HIT_RE) ?? []
  if (hits.length > 1) return true
  if (/\bfrom low$/i.test(line)) return true
  if (/\s+\d+$/.test(line)) return true
  if (VIEW_END_RE.test(line)) return true
  // a cut detail tail such as "a cat with a small" stops on an adjective
  if (/\bwith\b/i.test(line) && /\b(?:small|big|large|little|tiny|wide|long|short|round|flat|tall|new|old|dark|bright|pale)$/i.test(line)) return true
  const words = line.toLowerCase().split(/\s+/).filter(Boolean)
  for (let i = 0; i + 1 < words.length; i += 2) {
    if (words[i] === words[i + 1] && (words[i]?.length ?? 0) > 1) return true
  }
  return false
}

function canonicalTitleFor(
  subject: string,
  hour: number,
  candidates: { title?: unknown }[],
): string {
  for (const c of candidates) {
    const raw = safeStr(c.title).trim()
    if (!raw) continue
    // a raw bad title is refused, even when cleaning could salvage a word
    if (!paintNameAccepted(raw, 6)) continue
    const dropped = dropWrongPaintTimeWord(raw, hour)
    if (!dropped) continue
    if (stackedTitle(dropped)) {
      // Rebuild one fresh title from the subject and at most one view phrase.
      // Never keep the stacked chain and never cut a word in half.
      const base = subject || titleSubjectBase(dropped) || cleanPaintName(dropped)
      const rebuilt = capWholeWords(cleanPaintName(freshTitle(base, viewPhraseOf(dropped))), 40)
      if (rebuilt && paintNameAccepted(rebuilt, 6) && !(subject && paintTitleCutsSubject(rebuilt, subject))) return rebuilt
      continue
    }
    const plain = cleanPaintName(dropped)
    if (!plain || !paintNameAccepted(plain, 6)) continue
    if (subject && paintTitleCutsSubject(plain, subject)) continue
    return capWholeWords(plain, 40)
  }
  if (subject && paintNameAccepted(subject, 6)) return capWholeWords(subject, 40)
  return ''
}

function rewriteSeeing(rec: AnyRow, subject: string): boolean {
  let changed = false
  if (typeof rec.seeing === 'string' && rec.seeing.trim()) {
    const fixed = rewritePaintSeeingSubject(rec.seeing, subject)
    if (fixed && fixed !== rec.seeing) {
      rec.seeing = fixed
      changed = true
    }
  }
  const src = rec.source && typeof rec.source === 'object' ? (rec.source as AnyRow) : null
  if (src && typeof src.seeing === 'string' && src.seeing.trim()) {
    const fixed = rewritePaintSeeingSubject(src.seeing, subject)
    if (fixed && fixed !== src.seeing) {
      src.seeing = fixed
      changed = true
    }
  }
  return changed
}

function setRowName(row: AnyRow, title: string, subject: string, hour: number): boolean {
  let changed = false
  if (!title && !subject) {
    if (row.title !== '') {
      row.title = ''
      changed = true
    }
    if (row.subject !== '') {
      row.subject = ''
      changed = true
    }
    const src = row.source && typeof row.source === 'object' ? (row.source as AnyRow) : null
    if (src && typeof src.subject === 'string' && src.subject !== '') {
      src.subject = ''
      changed = true
    }
    if (row.drawing && typeof row.drawing === 'object' && row.drawing.title !== '') {
      row.drawing.title = ''
      changed = true
    }
    return changed
  }
  if (row.title !== title) {
    row.title = title
    changed = true
  }
  if (row.subject !== subject) {
    row.subject = subject
    changed = true
  }
  const key = paintKeyForSubject(subject)
  if (typeof row.subjectKey === 'string' && subject && row.subjectKey !== key) {
    row.subjectKey = key
    changed = true
  }
  const src = row.source && typeof row.source === 'object' ? (row.source as AnyRow) : null
  if (src && typeof src.subject === 'string' && subject && src.subject !== subject) {
    src.subject = subject
    changed = true
  }
  if (row.drawing && typeof row.drawing === 'object' && row.drawing.title !== title) {
    row.drawing.title = title
    changed = true
  }
  if (subject && rewriteSeeing(row, subject)) changed = true
  // keep time words that no longer fit out of any remaining title field
  if (row.drawing && typeof row.drawing === 'object' && typeof row.drawing.title === 'string') {
    const dt = dropWrongPaintTimeWord(row.drawing.title, hour)
    if (dt !== row.drawing.title) {
      row.drawing.title = dt || title
      changed = true
    }
  }
  return changed
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function buildAliasPatterns(aliases: { old: string; new: string }[]): { re: RegExp; new: string }[] {
  const out: { re: RegExp; new: string }[] = []
  const seen = new Set<string>()
  const PRE = '((?:you\\s+)?paint(?:ed|s|ing)?\\s+|(?:the\\s+)?(?:canvas|picture)\\s+(?:now\\s+)?shows\\s+|(?:is\\s+)?(?:called|titled)\\s+)'
  const add = (old: string, neu: string): void => {
    const o = old.trim()
    const n = neu.trim()
    if (!o || !n || o.toLowerCase() === n.toLowerCase()) return
    const key = `s:${o.toLowerCase()}`
    if (!seen.has(key)) {
      seen.add(key)
      out.push({ re: new RegExp(`\\b${PRE}${escapeRe(o)}\\b`, 'gi'), new: n })
    }
  }
  for (const a of aliases) {
    add(a.old, a.new)
    // verb forms that followed the old fragment in stored prose, only after a paint word
    const verbTail = a.old.match(/^(.*?)\s+(move|moves|moved|moving|change|changes|changed|changing|fall|falls|fell|falling|spread|spreads|spreading)$/i)
    if (verbTail) {
      const base = (verbTail[1] ?? '').trim()
      const verb = (verbTail[2] ?? '').toLowerCase()
      const stem = verb.replace(/(?:e|es|ed|ing)$/i, '')
      const key = `v:${base.toLowerCase()}:${stem}`
      if (base && stem && !seen.has(key)) {
        seen.add(key)
        out.push({ re: new RegExp(`\\b${PRE}${escapeRe(base)}\\s+${escapeRe(stem)}(?:e|es|ed|ing)?\\b`, 'gi'), new: a.new })
      }
    }
    if (/^a how the light$/i.test(a.old)) {
      const key = `h:${a.old.toLowerCase()}`
      if (!seen.has(key)) {
        seen.add(key)
        out.push({ re: new RegExp(`\\b${PRE}a how the light\\s+(?:fall|falls|fell|falling)\\b`, 'gi'), new: a.new })
      }
    }
  }
  // longest old phrase first so a short name never eats part of a longer one
  out.sort((x, y) => y.re.source.length - x.re.source.length)
  return out
}

export function repairPaintSentences(rows: unknown[], aliases: { old: string; new: string }[]): number {
  if (!aliases.length) return 0
  const pats = buildAliasPatterns(aliases)
  if (!pats.length) return 0
  let changed = 0
  for (const item of rows) {
    if (typeof item === 'string') {
      // recentSay array of strings is replaced by caller; not done here
      continue
    }
    if (!item || typeof item !== 'object') continue
    const row = item as AnyRow
    if (typeof row.words !== 'string') continue
    let text = row.words
    for (const p of pats) text = text.replace(p.re, (_m, pre: string) => `${pre ?? ''}${p.new}`)
    text = text.replace(/\s+/g, ' ').trim()
    if (text !== row.words) {
      row.words = text
      changed += 1
    }
  }
  return changed
}

export function repairRecentSayLines(lines: string[], aliases: { old: string; new: string }[]): number {
  if (!aliases.length || !lines.length) return 0
  const pats = buildAliasPatterns(aliases)
  let changed = 0
  for (let i = 0; i < lines.length; i++) {
    if (typeof lines[i] !== 'string') continue
    let text = lines[i]!
    for (const p of pats) text = text.replace(p.re, (_m, pre: string) => `${pre ?? ''}${p.new}`)
    text = text.replace(/\s+/g, ' ').trim()
    if (text !== lines[i]) {
      lines[i] = text
      changed += 1
    }
  }
  return changed
}

export function repairStoredPaintTitles(state: CreatureState, soul?: unknown): PaintTitleRepairResult {
  const result: PaintTitleRepairResult = {
    changedMade: 0,
    changedTries: 0,
    changedRows: 0,
    unfixable: 0,
    unfixableRows: [],
    changedFinished: 0,
    changedDecisions: 0,
    changedCreatureAnswers: 0,
    changedSoulAnswers: 0,
    changedCreatureTrace: 0,
    changedRecentSay: 0,
    aliases: [],
  }
  const s = state as unknown as AnyRow
  const madeList = Array.isArray(s.made) ? ([...(s.made as Made[])] as AnyRow[]) : []
  const tries = Array.isArray(s.paintTries) ? ([...(s.paintTries as PaintTry[])] as AnyRow[]) : []
  const aliasMap = new Map<string, string>()
  const badOldName = (raw: unknown, hour: number): boolean => {
    const s = safeStr(raw).trim()
    if (!s) return false
    if (!paintNameAccepted(s, 6)) return true
    const dropped = dropWrongPaintTimeWord(s, hour)
    return Boolean(dropped && dropped !== s)
  }
  const addAlias = (oldRaw: unknown, newRaw: unknown, hour: number): void => {
    const old = safeStr(oldRaw).trim()
    const neu = safeStr(newRaw).trim()
    if (!old || !neu) return
    if (old.toLowerCase() === neu.toLowerCase()) return
    // Only a truly bad stored name is replaced in prose. An accepted old name
    // that was merely aligned to its paired made row must not rewrite every
    // "the house" in his answers.
    if (!badOldName(old, hour)) return
    if (!aliasMap.has(old.toLowerCase())) aliasMap.set(old.toLowerCase(), neu)
  }

  const canonicalByAt = new Map<string, { title: string; subject: string }>()
  const canonicalById = new Map<string, { title: string; subject: string }>()
  const tryById = new Map<string, AnyRow>()
  for (const t of tries) if (t.id) tryById.set(String(t.id), t)
  const madeAt = new Map<string, AnyRow>()
  for (const m of madeList) {
    if (m.kind !== 'painting') continue
    if (m.at) madeAt.set(String(m.at), m)
  }

  // 1. made paintings first: they hold the canonical name for their try
  for (const m of madeList) {
    if (m.kind !== 'painting') continue
    const at = safeStr(m.at)
    const hour = hourOf(at)
    const paired = (m.id && tryById.get(String(m.id))) || (at ? tries.find((t) => safeStr(t.at) === at) : undefined)
    const oldTitle = safeStr(m.title)
    const oldSubject = safeStr(m.subject)
    const oldSrcSubject = safeStr(m.source?.subject)
    const oldDrawingTitle = safeStr(m.drawing?.title)
    const oldSeeing = safeStr(m.source?.seeing)
    const subject = deriveSubjectForRow(state, m) || (paired ? deriveSubjectForRow(state, paired) : '')
    const title = canonicalTitleFor(subject, hour, [m, ...(paired ? [paired] : [])])
    const changed = setRowName(m, title, subject, hour)
    if (changed) {
      result.changedMade += 1
      if (oldTitle && oldTitle.toLowerCase() !== title.toLowerCase()) addAlias(oldTitle, title, hour)
      if (oldSubject && oldSubject.toLowerCase() !== subject.toLowerCase()) addAlias(oldSubject, subject, hour)
      if (oldSrcSubject && oldSrcSubject.toLowerCase() !== subject.toLowerCase()) addAlias(oldSrcSubject, subject, hour)
      if (oldDrawingTitle && oldDrawingTitle.toLowerCase() !== title.toLowerCase()) addAlias(oldDrawingTitle, title, hour)
      if (oldSeeing && subject && !oldSeeing.toLowerCase().includes(subject.toLowerCase())) {
        // old seeing led with a bad name; the sentence alias catches its old subject
        addAlias(oldSeeing.match(/^I picture\s+(.*?)\s+in the middle as/i)?.[1], subject, hour)
      }
    }
    if (!title && !subject && (oldTitle || oldSubject)) {
      result.unfixable += 1
      result.unfixableRows.push({ kind: 'made', at, title: oldTitle || oldSubject })
    }
    const canon = { title, subject }
    if (at) canonicalByAt.set(at, canon)
    if (m.id) canonicalById.set(String(m.id), canon)
  }

  // 2. tries: use the paired made name, else repair from the try's own data
  for (const t of tries) {
    const at = safeStr(t.at)
    const hour = hourOf(at)
    const pairedCanon = (t.id && canonicalById.get(String(t.id))) || (at ? canonicalByAt.get(at) : undefined)
    const oldTitle = safeStr(t.title)
    const oldSubject = safeStr(t.subject)
    const oldSrcSubject = safeStr(t.source?.subject)
    const oldDrawingTitle = safeStr(t.drawing?.title)
    const oldSeeing = safeStr(t.seeing) || safeStr(t.source?.seeing)
    const subject = pairedCanon?.subject || deriveSubjectForRow(state, t)
    const title = pairedCanon?.title || canonicalTitleFor(subject, hour, [t])
    const changed = setRowName(t, title, subject, hour)
    if (changed) {
      result.changedTries += 1
      if (oldTitle && oldTitle.toLowerCase() !== title.toLowerCase()) addAlias(oldTitle, title, hour)
      if (oldSubject && oldSubject.toLowerCase() !== subject.toLowerCase()) addAlias(oldSubject, subject, hour)
      if (oldSrcSubject && oldSrcSubject.toLowerCase() !== subject.toLowerCase()) addAlias(oldSrcSubject, subject, hour)
      if (oldDrawingTitle && oldDrawingTitle.toLowerCase() !== title.toLowerCase()) addAlias(oldDrawingTitle, title, hour)
      if (oldSeeing && subject && !oldSeeing.toLowerCase().includes(subject.toLowerCase())) {
        addAlias(oldSeeing.match(/^I picture\s+(.*?)\s+in the middle as/i)?.[1], subject, hour)
      }
    }
    if (!title && !subject && (oldTitle || oldSubject)) {
      result.unfixable += 1
      result.unfixableRows.push({ kind: 'try', at, title: oldTitle || oldSubject })
    }
  }
  result.changedRows = result.changedMade + result.changedTries
  result.aliases = [...aliasMap.entries()].map(([old, neu]) => ({ old, new: neu }))

  // 3. finished lines carry the same accepted title
  const finished = Array.isArray(s.finished) ? (s.finished as AnyRow[]) : []
  for (const f of finished) {
    const canon = f && typeof f.at === 'string' ? canonicalByAt.get(f.at) : undefined
    if (!canon?.title || typeof f.text !== 'string') continue
    const line = f.text.replace(/^(You painted )(.+?)( in the art studio\.)/i, `$1${canon.title}$3`)
    if (line !== f.text) {
      f.text = line
      result.changedFinished += 1
    }
  }

  // 4. stored paint decisions use the same accepted name
  if (Array.isArray(s.decisions)) {
    for (const d of s.decisions as AnyRow[]) {
      if (!d || String(d.action ?? '').toLowerCase() !== 'paint') continue
      const canon = d.at ? canonicalByAt.get(String(d.at)) : undefined
      if (!canon?.title) continue
      let changed = false
      const p = d.params && typeof d.params === 'object' ? { ...(d.params as AnyRow) } : null
      if (p) {
        if (typeof p.title === 'string' && p.title !== canon.title) {
          p.title = canon.title
          changed = true
        }
        if (typeof p.subject === 'string' && p.subject !== canon.subject) {
          p.subject = canon.subject
          changed = true
        }
        if (changed) {
          d.params = p
        }
      }
      if (result.aliases.length) {
        const pats = buildAliasPatterns(result.aliases)
        for (const key of ['say', 'because', 'planWhy', 'result', 'gist'] as const) {
          if (typeof d[key] === 'string') {
            let text = d[key] as string
            for (const pat of pats) text = text.replace(pat.re, (_m, pre: string) => `${pre ?? ''}${pat.new}`)
            text = text.replace(/\s+/g, ' ').trim()
            if (text !== d[key]) {
              d[key] = text
              changed = true
            }
          }
        }
      }
      if (changed) result.changedDecisions += 1
    }
  }

  // 5. creature answers, trace answer lines and recent say
  if (result.aliases.length) {
    const answers = (s.answers ?? []) as AnyRow[]
    result.changedCreatureAnswers = repairPaintSentences(answers, result.aliases)
    const traceAnswers = ((s.trace ?? []) as AnyRow[]).filter((e) => String(e.action ?? '').toLowerCase() === 'answer')
    result.changedCreatureTrace = repairPaintSentences(traceAnswers, result.aliases)
    if (Array.isArray(s.recentSay)) {
      result.changedRecentSay = repairRecentSayLines(s.recentSay as string[], result.aliases)
    }
  }

  // 6. soul mirror answers are repaired with the same alias list and counted separately
  if (soul && typeof soul === 'object') {
    const soulStore = (soul as AnyRow).memory?.innerLife?.answers
    if (Array.isArray(soulStore)) {
      result.changedSoulAnswers = repairPaintSentences(soulStore, result.aliases)
    }
  }
  return result
}

/** Repair only a soul mirror answer list with aliases from a state repair. */
export function repairSoulPaintTitleAnswers(soul: unknown, aliases: { old: string; new: string }[]): number {
  if (!soul || typeof soul !== 'object' || !aliases.length) return 0
  const store = (soul as AnyRow).memory?.innerLife?.answers
  if (!Array.isArray(store)) return 0
  return repairPaintSentences(store, aliases)
}

export type OldDrawingRepairResult = {
  changedMade: number
  changedTries: number
  birdRows: number
}

/**
 * Upgrade old stored paintings to the new readable drawing layout and remove
 * self-as-bird wording from old painting source rows. Real bird subjects keep
 * their bird look and their titles.
 */
export function repairOldPaintings(state: CreatureState, soul?: unknown): OldDrawingRepairResult {
  const s = state as unknown as AnyRow
  const madeList = Array.isArray(s.made) ? ([...(s.made as Made[])] as AnyRow[]) : []
  const tries = Array.isArray(s.paintTries) ? ([...(s.paintTries as PaintTry[])] as AnyRow[]) : []
  const out: OldDrawingRepairResult = { changedMade: 0, changedTries: 0, birdRows: 0 }
  const fixBird = (row: AnyRow): boolean => {
    let changed = false
    const src = row.source && typeof row.source === 'object' ? (row.source as AnyRow) : null
    for (const holder of [row, src]) {
      if (!holder) continue
      for (const key of ['words', 'seeing', 'why', 'title'] as const) {
        if (typeof holder[key] !== 'string') continue
        const fixed = noBirdIdentity(holder[key] as string)
        if (fixed !== holder[key]) {
          holder[key] = fixed
          changed = true
        }
      }
    }
    return changed
  }
  let birdRows = 0
  madeList.forEach((m, index) => {
    if (birdRows >= 0 && fixBird(m)) birdRows += 1
    if (m.kind !== 'painting') return
    const old = m.drawing && typeof m.drawing === 'object' ? (m.drawing as AnyRow) : null
    if (old && (old.drawingVersion ?? 0) >= 4) return
    const subject = safeStr(m.subject || m.source?.subject || m.title).trim()
    if (!subject) return
    const title = safeStr(m.title || subject).trim()
    const source = m.source && typeof m.source === 'object' ? (m.source as AnyRow) : null
    const rawLook = safeStr(source?.look ?? m.subjectKey).toLowerCase()
    const look = isPaintLook(rawLook) ? rawLook : lookForSubject(subject)
    const oldComp = old?.composition && typeof old.composition === 'object' ? (old.composition as AnyRow) : null
    const comp = oldComp
      ? {
          ...oldComp,
          light: oldComp.light === 'high' ? 'top-left' : oldComp.light === 'low' ? 'top-right' : oldComp.light,
        }
      : undefined
    try {
      const drawing = compose(
        subject,
        title,
        {
          hour: paintLocalHour(m.at, Number((state as unknown as AnyRow).hour ?? 12)),
          day: Number.isFinite(Number(m.day)) ? Number(m.day) : Number((state as unknown as AnyRow).day ?? 1),
          count: index,
        },
        comp as never,
        null,
        { look: look as never, imagined: Boolean(source?.imagined) },
      )
      m.drawing = drawing
      if (m.followed && typeof m.followed === 'object') {
        m.followed.after = measure(drawing)
      }
      out.changedMade += 1
    } catch {
      // leave an unfixable old row as it is
    }
  })
  if (birdRows) out.birdRows += birdRows
  for (const t of tries) {
    if (fixBird(t)) out.birdRows += 1
    // keep the old try's drawing title in step with its row title
    if (t.drawing && typeof t.drawing === 'object' && typeof t.title === 'string') {
      t.drawing.title = t.title
    }
  }
  // soul-side purpose quote cleanup happens with the purpose repair in tick
  void soul
  return out
}

/** Give every painting in made a different title from the ones before it. */
export function repairDuplicatePaintTitles(state: CreatureState): { changed: number; renamed: { id?: string; from: string; to: string }[] } {
  const s = state as unknown as AnyRow
  const made = Array.isArray(s.made) ? (s.made as AnyRow[]) : []
  const tries = Array.isArray(s.paintTries) ? (s.paintTries as PaintTry[]) : []
  const rows = made
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => row && row.kind === 'painting' && safeStr(row.title).trim())
    .sort((a, b) => safeStr(a.row.at).localeCompare(safeStr(b.row.at)) || a.index - b.index)
  const seen = new Set<string>()
  const viewTails = ['from the left', 'from the right', 'from above', 'from low down', 'close up', 'in a wide view', 'in a small view']
  const tails = [...viewTails, 'again', 'with a bush', 'with a pail', 'with a stone', 'with a flower']
  const renamed: { id?: string; from: string; to: string }[] = []
  for (const { row } of rows) {
    const from = safeStr(row.title).trim()
    let title = from
    let key = title.toLowerCase()
    if (seen.has(key)) {
      const plainBase = titleSubjectBase(from) || from
      const rowSubject = row.subject && typeof row.subject === 'string' ? titleSubjectBase(row.subject) : ''
      const base = rowSubject || plainBase
      let pick = ''
      for (const tail of tails) {
        const cand = capWholeWords(cleanPaintName(freshTitle(base, tail)), 40)
        if (cand && !seen.has(cand.toLowerCase())) {
          pick = cand
          break
        }
      }
      for (let n = 2; !pick && n < 30; n += 1) {
        const cand = capWholeWords(`${plainBase} ${n}`, 40)
        if (!seen.has(cand.toLowerCase())) pick = cand
      }
      if (!pick) continue
      title = pick
      key = title.toLowerCase()
      row.title = title
      if (row.drawing && typeof row.drawing === 'object') (row.drawing as AnyRow).title = title
      for (const t of tries as unknown as AnyRow[]) {
        if (!t) continue
        const sameId = row.id && t.id && String(t.id) === String(row.id)
        const sameAt = row.at && t.at && String(t.at) === String(row.at)
        if (!sameId && !sameAt) continue
        if (safeStr(t.title) === from) t.title = title
        if (t.drawing && typeof t.drawing === 'object' && safeStr((t.drawing as AnyRow).title) === from) (t.drawing as AnyRow).title = title
      }
      renamed.push({ id: row.id ? String(row.id) : undefined, from, to: title })
    }
    seen.add(key)
  }
  return { changed: renamed.length, renamed }
}

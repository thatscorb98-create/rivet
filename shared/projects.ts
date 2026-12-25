import type { CreatureState, Project, ProjectStep } from './types'
import { statueOf } from './statue'
import { plainSaySubject } from './say'

/**
 * One longer thing he is making over days, in his own words.
 *
 * A project starts by his own choice with one to three steps. Every step must
 * change something real: a thing built or finished, a picture made with its
 * try, a plant picked, a note written. At most one travel or look step is kept,
 * only as the first step before the real work. A step is done only when the
 * real state shows it. Progress is read from the state and his work only, with
 * no stored percent. When the last real step is done he says in one plain line
 * what now exists, and that thing must really exist in the world or his work.
 * A project never closes with nothing made. One project is open at a time.
 */

export const PROJECT_MAX_STEPS = 3

const clean = (raw: unknown): string => String(raw ?? '').replace(/\s+/g, ' ').trim()
const norm = (raw: unknown): string => clean(raw).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const timeOf = (raw: unknown): number => {
  const t = Date.parse(String(raw ?? ''))
  return Number.isFinite(t) ? t : 0
}
const sameLine = (a: unknown, b: unknown): boolean => {
  const x = norm(a)
  const y = norm(b)
  if (!x || !y) return false
  if (x === y) return true
  const stop = new Set(['the', 'and', 'at', 'to', 'of', 'in', 'on', 'for', 'with', 'from', 'one', 'two'])
  const A = new Set(x.split(' ').filter((w) => w.length > 2 && !stop.has(w)))
  const B = new Set(y.split(' ').filter((w) => w.length > 2 && !stop.has(w)))
  if (!A.size || !B.size) return false
  let hit = 0
  for (const w of A) if (B.has(w)) hit += 1
  return hit / Math.min(A.size, B.size) >= 0.8
}
const stem = (w: string): string => {
  let x = w.toLowerCase().replace(/[^a-z]/g, '')
  if (x.length > 5 && x.endsWith('ing')) x = x.slice(0, -3)
  else if (x.length > 4 && x.endsWith('ed')) x = x.slice(0, -2)
  else if (x.length > 4 && x.endsWith('es')) x = x.slice(0, -2)
  else if (x.length > 3 && x.endsWith('s')) x = x.slice(0, -1)
  return x
}
const content = (raw: unknown): string[] =>
  norm(raw)
    .split(' ')
    .filter((w) => w.length > 2 && !['the', 'and', 'at', 'to', 'of', 'in', 'on', 'for', 'with', 'from'].includes(w))
    .map(stem)
    .filter(Boolean)

export function projectIsTemplate(text: string): boolean {
  const t = clean(text)
  if (!t) return true
  if (/\b(?:placeholder|todo|tbd|as an ai|example|sample|new project|untitled)\b|<[^>]+>|\{\{/i.test(t)) return true
  if (/^(?:something|anything|a thing|a project|my project)$/i.test(t)) return true
  return false
}

export function inferProjectKind(name: string, line: string, steps: string[]): Project['kind'] {
  const text = [name, line, ...steps].join(' ').toLowerCase()
  if (/\b(?:statue|sculpture|sculpt|clay|stone head|figure|carving)\b/.test(text)) return 'statue'
  if (/\b(?:paint|painting|paintings|picture|pictures|canvas|set of)\b/.test(text)) return 'paintings'
  if (/\b(?:garden|garden bed|bed|row|seed|seeds|soil|flower|flowers|herb|herbs|plant|plants)\b/.test(text)) return 'garden'
  return 'monument'
}

export function projectStepActions(project: Project): string[] {
  const kind = project.kind ?? inferProjectKind(project.name, project.line, project.steps.map((s) => s.text))
  if (kind === 'statue') return ['sculpt']
  if (kind === 'paintings') return ['paint']
  if (kind === 'garden') return ['water', 'weed', 'plant', 'sow', 'tend', 'pick', 'dig', 'rake']
  return ['build', 'dig', 'mend', 'carve', 'sculpt', 'stack', 'shift', 'sow']
}

const PROJECT_PLACES: [RegExp, string][] = [
  [/\bwater seat\b/i, 'water seat'],
  [/\binternet cafe\b|\bnetcafe\b/i, 'netcafe'],
  [/\bstudio\b/i, 'studio'],
  [/\bgreenhouse\b/i, 'greenhouse'],
  [/\bsandbox\b/i, 'sandbox'],
  [/\bnotice board\b|\bpark board\b|\bboard\b/i, 'board'],
  [/\bporch\b/i, 'porch'],
  [/\bhouse\b/i, 'house'],
  [/\bgarden\b/i, 'garden'],
  [/\bdesk\b|\bjournal\b/i, 'desk'],
  [/\bmiddle\b/i, 'middle'],
]

/** The real place an open project names, from its own words. */
export function projectPlaceOf(project: Project | null | undefined): string {
  if (!project) return ''
  const text = [project.name, project.line, ...(project.steps ?? []).map((s) => s?.text ?? '')].join(' ')
  for (const [re, key] of PROJECT_PLACES) if (re.test(text)) return key
  return ''
}

const PROJECT_LINE_GENERIC = new Set(['project', 'series', 'set', 'piece', 'pieces', 'thing', 'things', 'make', 'making', 'paint', 'painting', 'paintings', 'day', 'days', 'light', 'time', 'finish', 'finished', 'work', 'try', 'decide'])

const lineWords = (raw: unknown): string[] =>
  content(raw).filter((w) => !PROJECT_LINE_GENERIC.has(w))

/** True when a project line copies one of his stored aspiration lines. */
export function projectLineCopiesAspiration(state: CreatureState, line: unknown): boolean {
  const t = clean(line)
  if (!t) return false
  const list = ((state as unknown as { aspirations?: { words?: string; alive?: boolean }[] }).aspirations ?? [])
  for (const a of list) {
    const words = clean(a?.words)
    if (!words) continue
    if (sameLine(t, words)) return true
    const A = new Set(content(t))
    const B = new Set(content(words))
    if (!A.size || !B.size) continue
    let hit = 0
    for (const w of A) if (B.has(w)) hit += 1
    if (hit >= 3 && hit / Math.min(A.size, B.size) >= 0.7) return true
  }
  return false
}

/** True when a project line is empty, copies an aspiration, or ignores its name and steps. */
export function projectLineBad(state: CreatureState, project: Project | null | undefined): boolean {
  if (!project) return true
  const line = clean(project.line)
  if (!line || projectIsTemplate(line)) return true
  if (projectLineCopiesAspiration(state, line)) return true
  const lineTok = new Set(lineWords(line))
  const nameTok = lineWords(project.name)
  const stepTok = new Set<string>()
  for (const st of project.steps ?? []) for (const w of lineWords(st?.text)) stepTok.add(w)
  if (nameTok.length && !nameTok.some((w) => lineTok.has(w))) return true
  if (stepTok.size && ![...stepTok].some((w) => lineTok.has(w))) return true
  return false
}

/** A plain project line that says what the project is, from its own name and steps. */
export function projectLineFor(project: Project): string {
  const name = clean(project.name)
  if (!name) return ''
  const first = `I am making ${name}`
  if (first.split(/\s+/).length <= 24) return first
  return clean(first).slice(0, 180)
}

/** Replace a stored project line that copies an aspiration or ignores the project. */
export function repairProjectLine(state: CreatureState, project: Project | null | undefined): boolean {
  if (!project || !projectLineBad(state, project)) return false
  const fixed = projectLineFor(project)
  if (!fixed) return false
  const probe = { ...project, line: fixed }
  if (projectLineBad(state, probe)) {
    const step = (project.steps ?? []).find((s) => s && !isTravelLookStep(s.text)) ?? project.steps?.[0]
    if (step?.text) {
      const alt = `I am working on ${clean(project.name)}: ${clean(step.text)}`
      if (!projectLineBad(state, { ...project, line: alt })) {
        project.line = alt
        return true
      }
    }
    return false
  }
  project.line = fixed
  return true
}

/** Actions that belong to the verb a step starts with. */
const STEP_VERB_ACTIONS: Record<string, string[]> = {
  water: ['water'], waters: ['water'], watering: ['water'],
  plant: ['plant', 'sow'], plants: ['plant', 'sow'], planting: ['plant', 'sow'],
  sow: ['sow', 'plant'], sows: ['sow', 'plant'], sowing: ['sow', 'plant'], seed: ['plant', 'sow'],
  pick: ['pick'], picks: ['pick'], picking: ['pick'], harvest: ['pick'], take: ['pick'],
  tend: ['tend'], tends: ['tend'], tending: ['tend'],
  weed: ['weed'], weeds: ['weed'], weeding: ['weed'],
  rake: ['rake'], rakes: ['rake'], raking: ['rake'],
  dig: ['dig'], digs: ['dig'], digging: ['dig'],
  build: ['build'], builds: ['build'], building: ['build'], make: ['build'], making: ['build'],
  mend: ['mend'], mends: ['mend'], mending: ['mend'], fix: ['mend'], fixing: ['mend'],
  carve: ['carve'], carving: ['carve'], sculpt: ['sculpt'], sculpting: ['sculpt'],
  stack: ['stack'], stacking: ['stack'], shift: ['shift'], shifting: ['shift'], move: ['shift'], moving: ['shift'],
  paint: ['paint'], paints: ['paint'], painting: ['paint'],
  write: ['write'], writing: ['write'], fill: ['fill', 'plant'], filling: ['fill', 'plant'], put: ['put', 'plant'],
  set: ['set', 'plant', 'build'], place: ['place', 'put'], cover: ['cover'], hang: ['hang'], lay: ['lay'],
}

/** The real act actions that fit the verb a step starts with. */
export function stepVerbActions(text: string): string[] {
  const body = clean(text).toLowerCase().replace(/^(?:i |to |please )\b\s*/i, '').trim()
  const first = body.split(/\s+/)[0] ?? ''
  return STEP_VERB_ACTIONS[first] ?? []
}

/** True when a real act can move this project one step. */
export function projectStepFits(project: Project, action: string): boolean {
  const act = String(action ?? '').trim().toLowerCase()
  if (!act) return false
  const steps = (project.steps ?? []).filter((s) => s && !isTravelLookStep(s.text))
  if (!steps.length) return projectStepActions(project).includes(act)
  return steps.some((s) => {
    const verbs = stepVerbActions(s.text)
    if (verbs.length) return verbs.includes(act)
    return projectStepActions(project).includes(act)
  })
}

/** A travel or look step: it moves or watches, but it does not change a thing. */
export function isTravelLookStep(text: string): boolean {
  const low = clean(text).toLowerCase()
  if (!low) return true
  const body = low.replace(/^(?:i |to |please )\b\s*/i, '').trim()
  const travel = /^(?:walk|go|return|travel|head|stand|visit|look|examine|see|watch|study|admire|check|view)\b/i.test(body)
  if (!travel) return false
  const realVerb = /\b(?:paint|build|make|finish|set|write|plant|pick|sow|dig|water|weed|tend|rake|stack|carve|sculpt|hang|fix|mend|lay|place|put|create|draw|complete)\b/i
  return !realVerb.test(low)
}

/** A step that changes something real in the world or in his work. */
export function isRealProjectStep(text: string, kind?: Project['kind']): boolean {
  const low = clean(text).toLowerCase()
  if (!low || isTravelLookStep(low)) return false
  if (/\b(?:paint|build|make|finish|set|write|plant|pick|sow|dig|water|weed|tend|rake|stack|carve|sculpt|hang|fix|mend|lay|place|put|create|draw|complete|nail|cut|fill|cover)\b/i.test(low)) return true
  // a step with no clear act verb is not real unless its kind says what it makes
  if (kind === 'paintings' && /\b(?:picture|painting|canvas|picture of)\b/i.test(low)) return true
  return false
}

/**
 * Repair a project's steps so at most one travel or look step stays, only as
 * the first step, and the last step makes a real change. Returns true when the
 * list changed. A list with no real step becomes empty.
 */
export function repairProjectSteps(project: Project): boolean {
  if (!project || !Array.isArray(project.steps)) return false
  const kind = project.kind ?? inferProjectKind(project.name, project.line, project.steps.map((s) => s.text))
  const before = project.steps.map((s) => `${clean(s?.text)}|${s?.done ? 1 : 0}`)
  const out: ProjectStep[] = []
  let travelKept = false
  for (const raw of project.steps) {
    const text = clean(raw?.text)
    if (!text || projectIsTemplate(text)) continue
    if (isTravelLookStep(text)) {
      // only one travel or look step, and only before any real step
      if (!travelKept && out.length === 0) {
        out.push({ ...raw, text })
        travelKept = true
      }
      continue
    }
    if (!isRealProjectStep(text, kind)) continue
    if (out.some((s) => sameLine(s.text, text))) continue
    out.push({ ...raw, text })
    if (out.length >= PROJECT_MAX_STEPS) break
  }
  // a list of only travel or look steps has no real thing in it
  const hasReal = out.some((s) => !isTravelLookStep(s.text) && isRealProjectStep(s.text, kind))
  project.steps = hasReal ? out : []
  const after = project.steps.map((s) => `${clean(s?.text)}|${s?.done ? 1 : 0}`)
  return before.join('||') !== after.join('||')
}

/** The open project, or null when none is open (done and dropped are closed). */
export function openProjectOf(state: CreatureState): Project | null {
  const p = state.project ?? null
  if (!p || !p.name) return null
  if (p.status === 'done' || p.status === 'dropped' || p.doneAt) return null
  if (!Array.isArray(p.steps) || !p.steps.length) return null
  // steps marked done are not enough to close it: only real state or a drop closes it
  return p
}

type MadeRow = { id?: string; at?: string; kind?: string; title?: string; subject?: string; subjectKey?: string; drawing?: unknown }
type TryRow = { id?: string; at?: string; drawing?: unknown; outcome?: string }

/** Real paintings made since the project started, each with its real try. */
export function projectPaintings(state: CreatureState, project: Project): MadeRow[] {
  const start = timeOf(project.startedAt) || 0
  const made = ((state as unknown as { made?: MadeRow[] }).made ?? []).filter(
    (m) => m && m.kind === 'painting' && (start <= 0 || timeOf(m.at) >= start - 1000),
  )
  const tries = ((state as unknown as { paintTries?: TryRow[] }).paintTries ?? []).filter(Boolean)
  return made.filter((m) => {
    const t = m.id ? tries.find((x) => x && x.id === m.id) : null
    if (!t) return false
    return Boolean(t.drawing || m.drawing)
  })
}

/** Words too generic to tie a painting to a step or to a project name. */
const WORK_STOP = new Set([
  'the', 'and', 'at', 'to', 'of', 'in', 'on', 'for', 'with', 'from', 'this', 'that', 'its', 'it',
  'try', 'trying', 'finish', 'finished', 'finishing', 'paint', 'paints', 'painted', 'painting', 'paintings',
  'series', 'set', 'sets', 'setting', 'piece', 'pieces', 'study', 'studies', 'make', 'making', 'made',
  'work', 'works', 'working', 'day', 'days', 'light', 'time', 'times', 'decide', 'decides', 'deciding',
  'feel', 'feels', 'feeling', 'aside', 'new', 'own', 'one', 'two', 'three', 'some', 'more', 'most',
  'all', 'any', 'real', 'small', 'little', 'big', 'want', 'wants', 'keep', 'keeps', 'a', 'an', 'is',
])

/** Simple plural stemming for matching a step word to a painting word. */
const matchStem = (raw: string): string => {
  let x = String(raw ?? '').toLowerCase().replace(/[^a-z]/g, '')
  if (!x) return ''
  if (x.length > 4 && x.endsWith('ies')) x = `${x.slice(0, -3)}y`
  else if (x.length > 4 && /(?:s|x|z|ch|sh)es$/.test(x)) x = x.slice(0, -2)
  else if (x.length > 3 && x.endsWith('s') && !x.endsWith('ss')) x = x.slice(0, -1)
  return x
}
const matchWords = (raw: unknown): string[] =>
  norm(raw)
    .split(' ')
    .map(matchStem)
    .filter((w) => w.length > 2 && !WORK_STOP.has(w))
const paintingWords = (m: MadeRow): string[] => {
  const out = [...matchWords(m.title), ...matchWords(m.subject), ...matchWords(m.subjectKey)]
  return out.filter((w, i) => out.indexOf(w) === i)
}
const paintingTextWords = (m: MadeRow): string[] => {
  const out = [...matchWords(m.title), ...matchWords(m.subject)]
  return out.filter((w, i) => out.indexOf(w) === i)
}
const paintingKeyWords = (m: MadeRow): string[] => matchWords(m.subjectKey)
const stepMatchWords = (project: Project, step: ProjectStep, isLast: boolean): string[] => {
  const out = [...matchWords(step?.text)]
  if (isLast) out.push(...matchWords(project.name))
  return out.filter((w, i) => out.indexOf(w) === i)
}
const wordHits = (a: string[], b: string[]): number => a.filter((w) => b.includes(w)).length

type PaintingMatch = {
  byStep: Map<number, MadeRow>
  quality: number
}

/**
 * Match the project's real paintings to its real work steps, one painting per
 * step and never the same painting twice. A painting matches a step only when
 * its title, subject or subjectKey shares a word with the step; the last work
 * step can also match a word of the project name. Stranger paintings stay out.
 */
export function matchingProjectPaintings(state: CreatureState, project: Project): PaintingMatch {
  const steps = project.steps ?? []
  const paintings = projectPaintings(state, project)
    .slice()
    .sort((a, b) => timeOf(a.at) - timeOf(b.at) || String(a.id ?? '').localeCompare(String(b.id ?? '')))
  const workIdx = steps.map((step, i) => ({ step, i })).filter(({ step }) => step && !isTravelLookStep(step.text)).map(({ i }) => i)
  const lastWork = workIdx.length ? workIdx[workIdx.length - 1] : -1
  const columns = workIdx.map((stepIndex) => {
    const ownTokens = matchWords(steps[stepIndex]?.text)
    const nameTokens = stepIndex === lastWork ? matchWords(project.name) : []
    const options: { pi: number; score: number }[] = []
    paintings.forEach((painting, pi) => {
      // A project-name word only ties a painting through its title or subject,
      // never through its broad subjectKey alone; a step's own word may use the key.
      const score =
        wordHits(ownTokens, paintingWords(painting)) +
        wordHits(nameTokens, paintingTextWords(painting)) +
        wordHits(ownTokens.filter((w) => !nameTokens.includes(w)), paintingKeyWords(painting))
      if (score > 0) options.push({ pi, score })
    })
    return { stepIndex, options }
  })
  type Pick = { picks: (number | undefined)[]; matched: number; preserved: number; quality: number }
  const better = (a: Pick, b: Pick): boolean => {
    if (a.matched !== b.matched) return a.matched > b.matched
    if (a.preserved !== b.preserved) return a.preserved > b.preserved
    if (a.quality !== b.quality) return a.quality > b.quality
    for (let i = 0; i < a.picks.length; i += 1) {
      const av = a.picks[i] ?? Number.POSITIVE_INFINITY
      const bv = b.picks[i] ?? Number.POSITIVE_INFINITY
      if (av !== bv) return av < bv
    }
    return false
  }
  let best: Pick | null = null
  const walk = (at: number, used: Set<number>, picks: (number | undefined)[], matched: number, preserved: number, quality: number): void => {
    if (at >= columns.length) {
      const cur: Pick = { picks: [...picks], matched, preserved, quality }
      if (!best || better(cur, best)) best = cur
      return
    }
    const col = columns[at]!
    picks.push(undefined)
    walk(at + 1, used, picks, matched, preserved, quality)
    picks.pop()
    for (const opt of col.options) {
      if (used.has(opt.pi)) continue
      const step = steps[col.stepIndex]!
      const painting = paintings[opt.pi]!
      const keep = step.done && timeOf(step.at) === timeOf(painting.at) ? 1 : 0
      used.add(opt.pi)
      picks.push(opt.pi)
      walk(at + 1, used, picks, matched + 1, preserved + keep, quality + opt.score)
      picks.pop()
      used.delete(opt.pi)
    }
  }
  walk(0, new Set(), [], 0, 0, 0)
  const byStep = new Map<number, MadeRow>()
  if (best) {
    ;(best as Pick).picks.forEach((pi, wi) => {
      if (pi !== undefined) byStep.set(columns[wi]!.stepIndex, paintings[pi]!)
    })
  }
  return { byStep, quality: best ? (best as Pick).quality : 0 }
}

/** A plain name for a matched painting, taken from the field that matches its step. */
const paintingLabelFor = (project: Project, painting: MadeRow, stepIndex: number): string => {
  const steps = project.steps ?? []
  const work = steps.map((step, i) => ({ step, i })).filter(({ step }) => step && !isTravelLookStep(step.text))
  const lastWork = work.length ? work[work.length - 1]!.i : -1
  const tokens = stepMatchWords(project, steps[stepIndex]!, stepIndex === lastWork)
  const options: { raw: string; score: number; order: number }[] = []
  ;[painting.title, painting.subject].forEach((raw, order) => {
    const text = clean(raw)
    if (!text) return
    options.push({ raw: text, score: wordHits(tokens, matchWords(text)), order })
  })
  options.sort((a, b) => b.score - a.score || a.order - b.order)
  const chosen = options.find((o) => o.score > 0)
  if (chosen) {
    const plain = plainSaySubject(chosen.raw)
    if (plain) return plain
  }
  const key = clean(painting.subjectKey)
  return key ? `the ${key}` : 'a painting'
}

/** Progress from real state only, never a stored percent. */
export function projectRealCount(state: CreatureState, project: Project): number {
  const kind = project.kind ?? inferProjectKind(project.name, project.line, project.steps.map((s) => s.text))
  if (kind === 'statue') {
    const stage = Number(statueOf(state)?.stage ?? 0)
    return Math.max(0, stage - Number(project.baseStage ?? 0))
  }
  if (kind === 'paintings') return matchingProjectPaintings(state, project).byStep.size
  return matchingProjectDecisions(state, project).size
}

/** True when the real state shows this travel or look step really happened. */
export function travelStepDone(state: CreatureState, project: Project, step: ProjectStep): { done: boolean; at?: string } {
  const start = timeOf(project.startedAt) || 0
  const text = clean(step?.text)
  if (!text) return { done: false }
  const want = content(text)
  const travelActions = new Set(['walk', 'go', 'enter', 'follow', 'look', 'examine', 'stand', 'sit', 'use'])
  for (const d of [...(state.decisions ?? [])].reverse()) {
    if (!d || d.ok === false) continue
    const at = timeOf(d.at)
    if (start > 0 && at < start - 2000) continue
    if (!travelActions.has(String(d.action ?? '').toLowerCase())) continue
    const dr = d as unknown as { place?: string; doing?: string }
    const hay = [d.action, dr.place, dr.doing, d.result, ...Object.values(d.params ?? {})].map((x) => String(x ?? '')).join(' ')
    const hayWords = content(hay)
    const placeKeys: string[] = []
    for (const [re, key] of PROJECT_PLACES) if (re.test(hay)) placeKeys.push(key)
    const stepPlace = PROJECT_PLACES.find(([re]) => re.test(text))?.[1] ?? ''
    // A step that names a real place is done only by an act at that place; a
    // walk to another place does not finish "walk to the greenhouse".
    if (stepPlace && !placeKeys.includes(stepPlace)) continue
    if (want.some((w) => hayWords.includes(w))) return { done: true, at: d.at }
  }
  return { done: false }
}

type DecisionRow = { at?: string; action?: string; ok?: boolean; params?: Record<string, unknown>; result?: string; doing?: string; place?: string }

/** True when one real act did the work the step asks for. */
const decisionFitsStep = (decision: DecisionRow, stepText: string): boolean => {
  const act = String(decision.action ?? '').toLowerCase()
  const verbs = stepVerbActions(stepText)
  if (!verbs.length || !verbs.includes(act)) return false
  const stepWords = content(stepText).filter((w) => !verbs.some((v) => stem(v) === w))
  if (!stepWords.length) return true
  const hay = content([decision.action, decision.doing, decision.place, decision.result, ...Object.values(decision.params ?? {})].join(' '))
  return stepWords.some((w) => hay.includes(w))
}

/** Match each real step to its own real act, one act per step, since the project started. */
export function matchingProjectDecisions(state: CreatureState, project: Project): Map<number, DecisionRow> {
  const start = timeOf(project.startedAt) || 0
  const decisions = ((state.decisions ?? []) as DecisionRow[])
    .filter((d) => d && d.ok !== false && (start <= 0 || timeOf(d.at) >= start - 1000))
    .slice()
    .sort((a, b) => timeOf(a.at) - timeOf(b.at))
  const used = new Set<number>()
  const out = new Map<number, DecisionRow>()
  project.steps.forEach((step, i) => {
    if (!step || isTravelLookStep(step.text)) return
    for (let j = 0; j < decisions.length; j += 1) {
      if (used.has(j)) continue
      if (decisionFitsStep(decisions[j]!, step.text)) {
        used.add(j)
        out.set(i, decisions[j]!)
        break
      }
    }
  })
  return out
}

const PAST_VERB: Record<string, string> = {
  plant: 'planted', water: 'watered', pick: 'picked', tend: 'tended', weed: 'weeded', rake: 'raked', dig: 'dug',
  sow: 'sowed', set: 'set', put: 'put', fill: 'filled', paint: 'painted', build: 'built', make: 'made',
  write: 'wrote', finish: 'finished', walk: 'walked', shift: 'shifted', stack: 'stacked', mend: 'mended',
  fix: 'fixed', carve: 'carved', sculpt: 'sculpted', hang: 'hung', lay: 'laid', cut: 'cut', cover: 'covered',
  place: 'placed', take: 'took', see: 'saw', find: 'found', keep: 'kept', leave: 'left', bring: 'brought', grow: 'grew',
}

/** One step in the past tense, in his own first person. */
const pastStep = (raw: unknown): string => {
  const text = clean(raw).replace(/^(?:i |to |please )\b\s*/i, '')
  const words = text.split(' ').filter(Boolean)
  if (!words.length) return ''
  const pastOf = (w: string): string => {
    const v = w.toLowerCase()
    return PAST_VERB[v] ?? (v.endsWith('e') ? `${v}d` : /[^aeiou]y$/.test(v) ? `${v.slice(0, -1)}ied` : `${v}ed`)
  }
  words[0] = pastOf(words[0]!)
  for (let i = 1; i + 1 < words.length; i += 1) {
    if (words[i]!.toLowerCase() === 'and' && /^[a-z]+$/i.test(words[i + 1]!)) words[i + 1] = pastOf(words[i + 1]!)
  }
  return words.join(' ')
}

/** One plain sentence in his own words about what he really did for this project. */
export function projectDoneLine(project: Project): string {
  const name = clean(project.name)
  const done = (project.steps ?? [])
    .filter((s) => s && !isTravelLookStep(s.text))
    .map((s) => pastStep(s.text))
    .filter(Boolean)
  const actions = done.length > 1 ? `${done.slice(0, -1).join(', ')} and ${done[done.length - 1]}` : done[0] ?? ''
  return actions ? `I finished ${name}. I ${actions}.` : `I finished ${name}.`
}

/** True when the old done line glues an action label or a leftover "exists." */
export const badProjectDoneLine = (line: unknown): boolean => {
  const t = clean(line)
  if (!t) return false
  return /\bexists\b/i.test(t)
}

/** True when the bean pot already holds, or has already grown and yielded, a bean. */
export function potHasBean(state: CreatureState): boolean {
  const pots = ((state as unknown as { world?: { pots?: { name?: string; seed?: string; stage?: string; growth?: number; picked?: number; dead?: boolean }[] } }).world?.pots ?? [])
  return pots.some((p) => {
    if (!p || p.dead || !/bean/i.test(`${clean(p.name)} ${clean(p.seed)}`)) return false
    if (Number(p.growth ?? 0) > 0 || Number(p.picked ?? 0) > 0) return true
    const stage = clean(p.stage).toLowerCase()
    return Boolean(stage) && stage !== 'empty pot'
  })
}

/** Rewrite old garbage done lines in place, keeping every old project in history. */
export function repairProjectDoneLines(state: CreatureState): number {
  const all = [...(state.projects ?? []), ...(state.project ? [state.project] : [])]
  let changed = 0
  for (const p of all) {
    if (!p || !p.doneLine || !badProjectDoneLine(p.doneLine)) continue
    const old = clean(p.doneLine)
    const fixed = projectDoneLine(p)
    if (!fixed || fixed === old) continue
    p.doneLine = fixed
    state.finished = (state.finished ?? []).map((f) => (f && clean(f.text) === old ? { ...f, text: fixed } : f))
    state.events = (state.events ?? []).map((e) =>
      e && clean(e.text) === `project done: ${old}` ? { ...e, text: `project done: ${fixed}` } : e,
    )
    changed += 1
  }
  return changed
}

type RealThing = { text: string; at?: string; kind: 'work' | 'world' }

/** The real thing that now exists in his work or in the world, or null. */
export function projectRealThing(state: CreatureState, project: Project): RealThing | null {
  const kind = project.kind ?? inferProjectKind(project.name, project.line, project.steps.map((s) => s.text))
  const start = timeOf(project.startedAt) || 0
  if (kind === 'paintings') {
    const matched = matchingProjectPaintings(state, project)
    const work = (project.steps ?? []).map((step, i) => ({ step, i })).filter(({ step }) => step && !isTravelLookStep(step.text))
    const last = work.length ? work[work.length - 1]!.i : -1
    const painting = last >= 0 ? matched.byStep.get(last) : undefined
    if (!painting) return null
    const label = paintingLabelFor(project, painting, last)
    return { text: `the painting "${label}"`, at: painting.at, kind: 'work' }
  }
  if (kind === 'statue') {
    const st = statueOf(state)
    const stage = Number(st?.stage ?? 0)
    if (stage <= Number(project.baseStage ?? 0)) return null
    return { text: `the statue of ${clean(st?.subject || 'the yard')} at stage ${stage}`, at: undefined, kind: 'world' }
  }
  const acts = projectStepActions(project)
  const real = (state.decisions ?? []).filter(
    (d) => d && d.ok !== false && (start <= 0 || timeOf(d.at) >= start - 1000) && acts.includes(String(d.action ?? '').toLowerCase()),
  )
  if (!real.length) return null
  const last = real[real.length - 1]
  const lastAny = last as unknown as { doing?: string }
  const what = clean(last.params?.what ?? last.params?.seed ?? lastAny.doing ?? last.result ?? last.action)
  const short = what.replace(/^You\s+/i, '').slice(0, 80)
  return { text: `${last.action} ${short}`, at: last.at, kind: 'world' }
}

export type ProjectSync = {
  project: Project
  completed: boolean
  advanced: boolean
  doneLine?: string
}

/** Steps recomputed from matching work, with travel/look steps left as they are. */
const matchedStepList = (state: CreatureState, project: Project, at: string): ProjectStep[] => {
  const matched = matchingProjectPaintings(state, project).byStep
  return project.steps.map((step, i) => {
    if (step.done && isTravelLookStep(step.text)) return step
    if (isTravelLookStep(step.text)) {
      const travel = travelStepDone(state, project, step)
      return travel.done ? { ...step, done: true, at: step.at ?? travel.at ?? at } : { ...step, done: false, at: undefined }
    }
    const painting = matched.get(i)
    return painting ? { ...step, done: true, at: painting.at ?? step.at ?? at } : { ...step, done: false, at: undefined }
  })
}

/**
 * Tidy repair for a closed project that has no matching work behind every real
 * step: re-open it, clear the false done fields, and drop the false done lines
 * from his record. A valid closed project is left as it is.
 */
export function repairProjectMatch(state: CreatureState): boolean {
  const project = state.project
  if (!project || !Array.isArray(project.steps) || !project.steps.length) return false
  const closed = project.status === 'done' || Boolean(project.doneAt) || Boolean(project.doneLine)
  if (!closed) return false
  const kind = project.kind ?? inferProjectKind(project.name, project.line, project.steps.map((s) => s.text))
  const matched = kind === 'paintings' ? matchingProjectPaintings(state, project).byStep : null
  const realSteps = project.steps.map((step, i) => ({ step, i })).filter(({ step }) => step && !isTravelLookStep(step.text))
  let valid = realSteps.length > 0
  if (matched) {
    if (matched.size < realSteps.length) valid = false
    for (const { step, i } of realSteps) {
      const painting = matched.get(i)
      if (!painting || !step.done) valid = false
    }
  } else if (kind !== 'statue' && matchingProjectDecisions(state, project).size < realSteps.length) valid = false
  else if (kind === 'statue' && projectRealCount(state, project) < realSteps.length) valid = false
  for (const step of project.steps) {
    if (isTravelLookStep(step.text)) {
      const travel = step.done || travelStepDone(state, project, step).done
      if (!travel) valid = false
    }
  }
  if (valid) return false
  const at = new Date().toISOString()
  const oldAt = project.doneAt
  const oldLine = clean(project.doneLine)
  project.steps = matchedStepList(state, project, at)
  project.status = 'open'
  delete project.doneAt
  delete project.doneLine
  if (oldLine || oldAt) {
    state.finished = (state.finished ?? []).filter((f) => {
      if (!f) return false
      const text = String(f.text ?? '')
      if (oldLine && (text.includes(oldLine) || text === oldLine)) return false
      if (oldAt && f.at === oldAt && /^I finished /i.test(text)) return false
      return true
    })
    state.events = (state.events ?? []).filter((e) => {
      if (!e) return false
      const text = String(e.text ?? '')
      if (oldLine && text.includes(oldLine)) return false
      if (oldAt && e.at === oldAt && /project done/i.test(text)) return false
      return true
    })
    const stateTrace = (state as unknown as { trace?: Record<string, unknown>[] }).trace ?? []
    stateTrace.splice(0, stateTrace.length, ...stateTrace.filter((t) => {
      if (!t) return false
      const text = JSON.stringify(t)
      if (oldLine && text.includes(oldLine)) return false
      if (oldAt && (t as unknown as { action?: string; at?: string }).action === 'project' && (t as unknown as { at?: string }).at === oldAt) return false
      return true
    }))
    ;(state as unknown as { trace?: Record<string, unknown>[] }).trace = stateTrace
    if (oldLine && clean(state.lastResult) === oldLine) state.lastResult = ''
  }
  return true
}

/**
 * Read real state into the project: repair travel/look steps, mark only the
 * steps the real state shows, and close it with one plain line naming what now
 * exists. A project with nothing really made never closes.
 */
export function syncProject(state: CreatureState, now: Date = new Date()): ProjectSync | null {
  repairProjectMatch(state)
  const project = openProjectOf(state)
  if (!project) return null
  // Once a bean grows in the pot, an open empty-pot project is obsolete: close
  // it as dropped with the real reason, never let it finish as another completion.
  if (potHasBean(state) && /(?:empty|bean)\s+pot/i.test(`${clean(project.name)} ${clean(project.line)} ${(project.steps ?? []).map((s) => s?.text ?? '').join(' ')}`)) {
    dropProject(state, 'the bean already grows in the pot', now)
    return { project, completed: false, advanced: false }
  }
  const beforeDone = project.steps.filter((s) => s?.done).length
  repairProjectLine(state, project)
  repairProjectSteps(project)
  if (!project.steps.length) return null
  const at = now.toISOString()
  const kind = project.kind ?? inferProjectKind(project.name, project.line, project.steps.map((s) => s.text))
  if (kind === 'paintings') {
    const matched = matchingProjectPaintings(state, project).byStep
    project.steps = project.steps.map((step, i) => {
      if (step.done && isTravelLookStep(step.text)) return step
      if (isTravelLookStep(step.text)) {
        const travel = travelStepDone(state, project, step)
        return travel.done ? { ...step, done: true, at: step.at ?? travel.at ?? at } : { ...step, done: false, at: undefined }
      }
      const painting = matched.get(i)
      return painting ? { ...step, done: true, at: painting.at ?? step.at ?? at } : { ...step, done: false, at: undefined }
    })
    const doneNow = project.steps.filter((s) => s?.done).length
    const realSteps = project.steps.map((step, i) => ({ step, i })).filter(({ step }) => step && !isTravelLookStep(step.text))
    const allDone = doneNow >= project.steps.length && project.steps.length > 0 && realSteps.length > 0 && realSteps.every(({ i }) => matched.has(i))
    if (allDone) {
      const last = realSteps[realSteps.length - 1]!
      const painting = matched.get(last.i)
      if (painting) {
        const doneLine = projectDoneLine(project)
        project.status = 'done'
        project.doneAt = project.doneAt ?? at
        project.doneLine = doneLine
        state.finished = [...(state.finished ?? []), { at: project.doneAt, text: doneLine.slice(0, 120) }].slice(-24)
        state.events = [...(state.events ?? []), { at: project.doneAt, kind: 'memory' as const, text: `project done: ${doneLine}` }].slice(-80)
        state.lastResult = doneLine
        return { project, completed: true, advanced: doneNow > beforeDone, doneLine }
      }
    }
    return { project, completed: false, advanced: doneNow > beforeDone }
  }
  const matchedActs = kind === 'statue' ? null : matchingProjectDecisions(state, project)
  const realSteps = project.steps.map((step, i) => ({ step, i })).filter(({ step }) => step && !isTravelLookStep(step.text))
  project.steps = project.steps.map((step, i) => {
    // A done travel or look step stays done, with its real time. A later act
    // elsewhere never opens it again. A work step needs its own matching act.
    if (step.done && isTravelLookStep(step.text)) return step
    if (isTravelLookStep(step.text)) {
      const travel = travelStepDone(state, project, step)
      return travel.done ? { ...step, done: true, at: step.at ?? travel.at ?? at } : { ...step, done: false, at: undefined }
    }
    if (matchedActs) {
      const hit = matchedActs.get(i)
      return hit ? { ...step, done: true, at: step.at ?? hit.at ?? at } : { ...step, done: false, at: undefined }
    }
    const realCount = Math.max(0, projectRealCount(state, project))
    const thing = projectRealThing(state, project)
    const idx = realSteps.findIndex((r) => r.i === i)
    const done = idx >= 0 && idx < realCount && Boolean(thing)
    return done ? { ...step, done: true, at: step.at ?? thing?.at ?? at } : { ...step, done: false, at: undefined }
  })
  const doneNow = project.steps.filter((s) => s?.done).length
  const allDone = matchedActs
    ? doneNow >= project.steps.length && project.steps.length > 0 && realSteps.length > 0 && realSteps.every(({ i }) => matchedActs.has(i))
    : doneNow >= project.steps.length && projectRealCount(state, project) >= realSteps.length && Boolean(projectRealThing(state, project))
  if (allDone) {
    project.status = 'done'
    project.doneAt = project.doneAt ?? at
    project.doneLine = projectDoneLine(project)
    state.finished = [
      ...(state.finished ?? []),
      { at: project.doneAt, text: project.doneLine },
    ].slice(-24)
    state.events = [
      ...(state.events ?? []),
      { at: project.doneAt, kind: 'memory' as const, text: `project done: ${project.doneLine}` },
    ].slice(-80)
    state.lastResult = project.doneLine
    return { project, completed: true, advanced: doneNow > beforeDone, doneLine: project.doneLine }
  }
  return { project, completed: false, advanced: doneNow > beforeDone }
}

/** Start one project by his own choice. Null when a project is already open or the words are refused. */
export function startProject(
  state: CreatureState,
  input: { name?: string; line?: string; steps?: unknown; kind?: string; unit?: string; at?: string | Date },
  now: Date = new Date(),
): Project | null {
  if (openProjectOf(state)) return null
  const name = clean(input.name)
  const line = clean(input.line)
  if (!name || projectIsTemplate(name) || name.split(/\s+/).length > 8) return null
  if (!line || projectIsTemplate(line) || line.split(/\s+/).length > 24) return null
  const rawSteps = Array.isArray(input.steps) ? input.steps : []
  const steps: ProjectStep[] = []
  for (const raw of rawSteps) {
    const text = clean(typeof raw === 'string' ? raw : (raw as { text?: unknown })?.text)
    if (!text || projectIsTemplate(text) || text.split(/\s+/).length > 16) return null
    if (steps.some((s) => sameLine(s.text, text))) continue
    steps.push({ text, done: false })
    if (steps.length >= PROJECT_MAX_STEPS) break
  }
  if (!steps.length) return null
  const atDate = input.at instanceof Date ? input.at : input.at && Number.isFinite(Date.parse(input.at)) ? new Date(input.at) : now
  const at = atDate.toISOString()
  const allSteps = steps.map((s) => s.text).join(' ')
  if (potHasBean(state) && /(?:empty|bean)\s+pot/i.test(`${name} ${line} ${allSteps}`)) return null
  const dayKey = at.slice(0, 10)
  const localDay = Number(state.day)
  for (const old of [...(state.projects ?? []), ...(state.project ? [state.project] : [])]) {
    if (!old) continue
    const oldDayKey = clean(old.startedAt).slice(0, 10)
    const sameDay = (Boolean(dayKey) && oldDayKey === dayKey) || (Number.isFinite(localDay) && Number(old.startedDay) === localDay)
    if (sameDay && sameLine(old.name, name) && sameLine(old.line, line)) return null
  }
  const stepTexts = steps.map((s) => s.text)
  const kindRaw = clean(input.kind).toLowerCase()
  const kind =
    kindRaw === 'statue' || kindRaw === 'paintings' || kindRaw === 'garden' || kindRaw === 'monument'
      ? (kindRaw as Project['kind'])
      : inferProjectKind(name, line, stepTexts)
  const project: Project = {
    key: `project-${atDate.getTime()}`,
    name,
    line,
    unit: clean(input.unit) || 'steps',
    steps,
    startedDay: Number.isFinite(Number(state.day)) ? Number(state.day) : 1,
    startedAt: at,
    kind,
    ...(kind === 'statue' ? { baseStage: Number(statueOf(state)?.stage ?? 0) } : {}),
    status: 'open',
  }
  // repair before it is kept: a project must have real work in it, with at
  // most one leading travel or look step
  repairProjectSteps(project)
  if (!project.steps.length || project.steps.some((s) => isTravelLookStep(s.text) && s !== project.steps[0])) return null
  if (project.steps.every((s) => isTravelLookStep(s.text))) return null
  // A project line never copies an aspiration, and it names what its steps do.
  if (projectLineBad(state, project)) return null
  const old = state.project
  if (old && old.key && old.key !== project.key) {
    state.projects = [...(state.projects ?? []), old].slice(-12)
  }
  state.project = project
  state.events = [
    ...(state.events ?? []),
    { at, kind: 'memory' as const, text: `project started: ${name} (${project.steps.length} steps)` },
  ].slice(-80)
  return project
}

/** Drop the open project in his own words. Null when none is open or no reason is given. */
export function dropProject(state: CreatureState, why: string, now: Date = new Date()): Project | null {
  const project = openProjectOf(state)
  const reason = clean(why)
  if (!project || !reason || projectIsTemplate(reason)) return null
  const at = now.toISOString()
  project.status = 'dropped'
  project.droppedAt = at
  project.droppedWhy = reason.slice(0, 180)
  const line = `I dropped ${clean(project.name)}: ${project.droppedWhy}`.slice(0, 160)
  state.finished = [...(state.finished ?? []), { at, text: line.slice(0, 120) }].slice(-24)
  state.events = [...(state.events ?? []), { at, kind: 'memory' as const, text: `project dropped: ${line}` }].slice(-80)
  return project
}

/** A plain progress line read from real state, with a count and no percent. */
export function projectProgress(state: CreatureState, project: Project | null = state.project ?? null): { done: number; total: number; line: string } {
  if (!project || !Array.isArray(project.steps) || !project.steps.length) return { done: 0, total: 0, line: 'no project' }
  const total = Math.min(project.steps.length, PROJECT_MAX_STEPS)
  if (project.status === 'done') return { done: total, total, line: `${total} of ${total} steps done` }
  const realCount = Math.max(0, projectRealCount(state, project))
  const realSteps = project.steps.filter((s) => !isTravelLookStep(s.text))
  let travelDone = 0
  for (const s of project.steps) {
    if (isTravelLookStep(s.text) && travelStepDone(state, project, s).done) travelDone += 1
  }
  const done = Math.min(total, travelDone + Math.min(realSteps.length, realCount))
  return { done, total, line: `${done} of ${total} steps done` }
}

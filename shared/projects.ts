import type { CreatureState, Project, ProjectStep } from './types'
import { statueOf } from './statue'

/**
 * One longer thing he is making over days, in his own words.
 *
 * A project starts by his own choice with one to three steps. Each step is a
 * real act: a statue stage, a garden job, a set of paintings or a monument
 * act. Progress is read from real state only: the statue stage, the paintings
 * really made, or the real acts in his decisions. There is no stored percent
 * and no invented number. One project is open at a time. When the last real
 * step is done he says so in one plain line. He may drop it in his own words
 * and start another.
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
  return ['build', 'dig', 'mend', 'carve', 'sculpt', 'stack']
}

/** True when a real act can move this project one step. */
export function projectStepFits(project: Project, action: string): boolean {
  return projectStepActions(project).includes(String(action ?? '').trim().toLowerCase())
}

/** The open project, or null when none is open (done and dropped are closed). */
export function openProjectOf(state: CreatureState): Project | null {
  const p = state.project ?? null
  if (!p || !p.name) return null
  if (p.status === 'done' || p.status === 'dropped' || p.doneAt) return null
  if (!Array.isArray(p.steps) || !p.steps.length) return null
  if (p.steps.every((s) => s && s.done)) return null
  return p
}

/** Progress from real state only, never a stored percent. */
export function projectRealCount(state: CreatureState, project: Project): number {
  const kind = project.kind ?? inferProjectKind(project.name, project.line, project.steps.map((s) => s.text))
  const start = timeOf(project.startedAt) || 0
  const since = (at: unknown): boolean => {
    const t = timeOf(at)
    return start > 0 ? t >= start - 1000 : true
  }
  if (kind === 'statue') {
    const stage = Number(statueOf(state)?.stage ?? 0)
    return Math.max(0, stage - Number(project.baseStage ?? 0))
  }
  if (kind === 'paintings') {
    const made = ((state as unknown as { made?: { kind?: string; at?: string }[] }).made ?? [])
    return made.filter((m) => m && m.kind === 'painting' && since(m.at)).length
  }
  const acts = kind === 'garden' ? projectStepActions(project) : projectStepActions(project)
  return (state.decisions ?? []).filter((d) => d && d.ok !== false && since(d.at) && acts.includes(String(d.action ?? '').toLowerCase())).length
}

export type ProjectSync = {
  project: Project
  completed: boolean
  advanced: boolean
  doneLine?: string
}

/**
 * Read real state into the project: mark the steps that real work has done,
 * and close it with one plain line when the last step is really finished.
 */
export function syncProject(state: CreatureState, now: Date = new Date()): ProjectSync | null {
  const project = openProjectOf(state)
  if (!project) return null
  const beforeDone = project.steps.filter((s) => s.done).length
  const total = Math.min(project.steps.length, PROJECT_MAX_STEPS)
  const real = Math.min(total, Math.max(0, projectRealCount(state, project)))
  const at = now.toISOString()
  project.steps = project.steps.slice(0, total).map((step, i) => {
    if (i < real) {
      if (step.done) return step
      return { ...step, done: true, at: step.at ?? at }
    }
    return { ...step, done: false }
  })
  const doneNow = project.steps.filter((s) => s.done).length
  if (doneNow >= total) {
    project.status = 'done'
    project.doneAt = project.doneAt ?? at
    project.doneLine = `I finished ${clean(project.name)}.`
    state.finished = [
      ...(state.finished ?? []),
      { at: project.doneAt, text: project.doneLine.slice(0, 120) },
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
  const old = state.project
  if (old && old.key && old.key !== project.key) {
    state.projects = [...(state.projects ?? []), old].slice(-12)
  }
  state.project = project
  state.events = [
    ...(state.events ?? []),
    { at, kind: 'memory' as const, text: `project started: ${name} (${steps.length} steps)` },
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
  if (!project || !Array.isArray(project.steps)) return { done: 0, total: 0, line: 'no project' }
  const total = Math.min(project.steps.length, PROJECT_MAX_STEPS)
  const done =
    project.status === 'done'
      ? total
      : Math.min(total, Math.max(0, projectRealCount(state, project)))
  const line = done >= total ? `${done} of ${total} steps done` : `${done} of ${total} steps done`
  return { done, total, line }
}

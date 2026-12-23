import { openAskRows } from './asks'
import { placeLabelOf } from './places'
import { waitingRequest } from './requests'
import { topLineOf } from './words'

/**
 * The diary's story-so-far line: a whole first-person sentence about where
 * Rivet is and what he is doing, with no internal bookkeeping words.
 *
 * The same rules are used when the judge writes a line and when an old stored
 * line is repaired at the start of a tick. A good stored line is left exactly
 * as it is.
 */

const INTERNAL_WORDS: RegExp[] = [
  /\bthe\s+answer\b/i,
  /\breceived\b/i,
  /\bno\s+model\s+call\b/i,
  /\bblocks?\b/i,
  /\bquiet\s+share\b/i,
  /\breal\s+change\b/i,
  /\bpacing\b/i,
  /\bticks?\b/i,
  /\bstates?\b/i,
  /\bevents?\b/i,
]

const DANGLING_END =
  /\b(?:and|or|but|because|after|before|with|while|when|as|to|of|for|at|on|in|from|about|the|a|an|my|his|her|its|their|our|your|is|are|was|were|be|been|being|am|has|have|had|will|would|could|should|can|may|might|must|waiting\s+on|waiting\s+for)$/i

const I_VERBS =
  /^I(?:'m|\s+(?:am|was|have|had|keep|stand|sit|walk|look|wait|paint|hold|work|make|write|read|watch|plant|water|rest|think|wonder|draw|carve|whittle|build|mend|tend|pick|check|follow|clean|rake|weed|stack|pour|fill|turn|open|close|add|set|sweep|dig|carry|feel|see|hear|know|want|need|try|stay|remain|begin|continue|spend|notice|listen|talk|speak|fix|shape|weave|glue|cut|sand|polish|ponder|study))(?:\s|$|[.,!?])/i

const NAMED_VERB =
  /\b(?:am|is|are|was|were|has|have|had|stands?|sits?|lies?|waits?|works?|looks?|keeps?|feels?|seems?|begins?|continues?|remains?|rests?|walks?|paints?|holds?)\b/i

const GERUNDS: Record<string, string> = {
  add: 'adding',
  build: 'building',
  carry: 'carrying',
  carve: 'carving',
  check: 'checking',
  clean: 'cleaning',
  close: 'closing',
  dig: 'digging',
  draw: 'drawing',
  fill: 'filling',
  follow: 'following',
  look: 'looking',
  make: 'making',
  mend: 'mending',
  open: 'opening',
  paint: 'painting',
  pick: 'picking',
  plant: 'planting',
  pour: 'pouring',
  rake: 'raking',
  read: 'reading',
  rest: 'resting',
  set: 'setting',
  sit: 'sitting',
  stack: 'stacking',
  stand: 'standing',
  sweep: 'sweeping',
  tend: 'tending',
  think: 'thinking',
  turn: 'turning',
  walk: 'walking',
  watch: 'watching',
  water: 'watering',
  weed: 'weeding',
  whittle: 'whittling',
  wonder: 'wondering',
  write: 'writing',
}

export function storyHasInternal(text: string): boolean {
  return INTERNAL_WORDS.some((re) => re.test(text))
}

/**
 * Empty when the line is a clean story sentence; otherwise the reason it fails.
 */
export function storyFault(raw: unknown): string {
  if (typeof raw !== 'string') return 'empty'
  const rawLine = raw.trim()
  if (!rawLine) return 'empty'
  if (/[\t\r\n]/.test(rawLine)) return 'more than one line'
  if (/ {2,}/.test(rawLine)) return 'double space'
  if (/,\s*$/.test(rawLine) || /,\s*[.!]$/.test(rawLine)) return 'trailing comma'
  if (rawLine.length > 240) return 'too long'
  const line = rawLine.replace(/\s+/g, ' ').trim()
  if (storyHasInternal(line)) return 'internal words'
  if (/[:;]/.test(line)) return 'machine punctuation'
  if (/["\u201c\u201d]/.test(line)) return 'quoted fragment'
  if (!/[.!]$/.test(line)) return 'not a whole sentence'
  if (/[.!?]\s+\S/.test(line.slice(0, -1))) return 'more than one sentence'
  if (!/^[A-Z]/.test(line)) return 'starts lowercase'
  const first = line.split(/\s+/)[0] ?? ''
  if (/^[A-Za-z]+ing$/.test(first) && !/^(?:Nothing|Something|Everything)$/.test(first)) return 'bare participle'
  const subjectOk = /^I\b/.test(line) ? I_VERBS.test(line) : NAMED_VERB.test(line)
  if (!subjectOk) return 'no subject or verb'
  const body = line.replace(/[.!]$/, '').trim()
  if (!body || DANGLING_END.test(body)) return 'dangling clause'
  return ''
}

/** A clean story sentence, built only from the facts the state already holds. */
export function storyLineOf(state: object | null | undefined): string {
  const s = (state ?? {}) as {
    place?: string
    activity?: string
    decisions?: { ok?: boolean; because?: string }[]
  }
  let label = ''
  try {
    label = placeLabelOf(s as never, String(s.place ?? 'middle')).replace(/\s+/g, ' ').trim()
  } catch {
    label = ''
  }
  if (!label || storyHasInternal(label)) label = 'the middle of the yard'

  const activityBad = (text: string): boolean =>
    !text ||
    storyHasInternal(text) ||
    /[\t\r\n]/.test(text) ||
    / {2,}/.test(text) ||
    /["\u201c\u201d]/.test(text) ||
    /[:,;]/.test(text) ||
    /\?$/.test(text) ||
    text.length > 140

  let act = ''
  const activity = typeof s.activity === 'string' ? s.activity.replace(/\s+/g, ' ').trim() : ''
  if (!activityBad(activity)) {
    const top = topLineOf(label, activity)
    if (top && !storyHasInternal(top)) {
      const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      act = top
        .replace(/[.!?]+$/, '')
        .replace(new RegExp(`\\s+(?:at|in|on|by|near|inside|outside|to)\\s+${escaped}\\b.*$`, 'i'), '')
        .replace(/[,;:]+$/, '')
        .trim()
      if (activityBad(act)) act = ''
    }
  }
  // When the current activity cannot be used, a real recent act still gives
  // the sentence something true to say.
  if (!act && Array.isArray(s.decisions)) {
    const recent = [...s.decisions].reverse().find((d) => d && d.ok && typeof d.because === 'string' && d.because.trim())
    const reason = String(recent?.because ?? '').trim()
    if (reason && !activityBad(reason)) {
      const stripped = reason
        .replace(/^I\s+(?:want\s+to\s+|am\s+|was\s+)?/i, '')
        .replace(/[.!?]+$/, '')
        .trim()
      if (stripped && !activityBad(stripped)) {
        const words = stripped.split(' ')
        words[0] = GERUNDS[(words[0] ?? '').toLowerCase()] ?? words[0] ?? ''
        act = `standing after ${words.join(' ')}`
      }
    }
  }

  let waiting = ''
  try {
    const req = waitingRequest(s)
    if (req) {
      const rawAbout = String(req.text ?? '').replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '')
      const aboutOk = rawAbout && !activityBad(rawAbout) && rawAbout.length <= 80
      waiting = aboutOk ? `waiting on an answer from Corbin about ${rawAbout}` : 'waiting on an answer from Corbin'
    } else if (openAskRows(s).length) {
      waiting = 'waiting on an answer to my question'
    }
  } catch {
    waiting = ''
  }

  const build = (action: string): string => {
    let line = `I am at ${label}`
    if (action) line += `, ${action}`
    if (waiting) line += `, ${waiting}`
    return `${line}.`
  }

  for (const candidate of [
    build(act || 'standing'),
    `I am standing at ${label}${waiting ? `, ${waiting}` : ''}.`,
    'I am standing in the yard.',
  ]) {
    if (!storyFault(candidate)) return candidate
  }
  return 'I am standing in the yard.'
}

/**
 * True for a broken line in any other diary section. Good lines are kept
 * exactly as stored; this catches only fragments, internal words, double
 * spaces and dangling endings.
 */
export function diaryLineBad(raw: unknown): boolean {
  if (typeof raw !== 'string') return true
  const rawLine = raw.trim()
  if (!rawLine) return true
  if (/[\t\r\n]/.test(rawLine)) return true
  if (/ {2,}/.test(rawLine)) return true
  if (/,\s*$/.test(rawLine)) return true
  if (rawLine.length > 400) return true
  const line = rawLine.replace(/\s+/g, ' ').trim()
  if (storyHasInternal(line)) return true
  const body = line.replace(/[.!?]+$/, '').trim()
  if (!body) return true
  if (DANGLING_END.test(body)) return true
  return false
}

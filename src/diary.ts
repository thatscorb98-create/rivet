/**
 * Diary lines the page shows: notes a robot wanted to keep, not a list of acts.
 * Old journal rows that mixed a day log with a personal note keep the personal
 * sentences. Nothing new is invented.
 */

const clean = (v: unknown): string => String(v ?? '').replace(/\s+/g, ' ').trim()

const sentencesOf = (text: string): string[] =>
  (text.match(/[^.!?]+[.!?]+/g) ?? [text]).map((s) => s.trim()).filter(Boolean)

const ACTION_LOG =
  /^(?:Today I\b|At \w+|In the\b|I walked\b|I looked\b|I checked\b|I moved\b|I painted\b|I paint\b|I weed\b|I sat\b|I read\b|I pin\b|I wrote a diary line\b|Right now I am at\b|I am \w+, a small robot)/i

const PERSONAL =
  /\b(?:what stays on my mind|on my mind|I want|I like|I feel|what I feel|what is ahead|I keep|I have not said|a secret|I hope|I miss)\b/i

/** A yard fact copied onto the desk is not a note the robot wanted to keep. */
const YARD_FACT =
  /^(?:the bean row is (?:well grown|small)|the weather is \w+|the sandbox is level and dry|the bean pot (?:is empty|has )|the yard has \d+ sticks)/i

const yardFactOnly = (text: string): boolean => {
  const line = clean(text).replace(/[.!?]+$/, '')
  return Boolean(line) && YARD_FACT.test(line) && !PERSONAL.test(line)
}

/** True when a stored line is a day log rather than a note the robot kept. */
export function diaryLooksLikeLog(text: unknown): boolean {
  const line = clean(text)
  if (!line) return false
  if (/sat at the quiet desk and wrote/i.test(line) || /\bToday I\b/.test(line)) return true
  if (/^I wanted to keep this:/i.test(line)) {
    const kept = line.replace(/^I wanted to keep this:\s*/i, '')
    if (yardFactOnly(kept)) return true
    return !PERSONAL.test(kept)
  }
  if (yardFactOnly(line)) return true
  if (ACTION_LOG.test(line) && !PERSONAL.test(line)) return true
  if (PERSONAL.test(line) && !ACTION_LOG.test(line)) return false
  return ACTION_LOG.test(line)
}

/**
 * The words to show for one diary row. A personal note stays as written.
 * A day log keeps only the sentences that are a thought, a want, a feeling,
 * or what is ahead.
 */
export function personalDiaryText(text: unknown): string {
  const line = clean(text)
  if (!line) return ''
  const desk = line.match(/wrote:\s*(.+)$/i)
  if (desk && /sat at the quiet desk/i.test(line)) {
    const kept = clean(desk[1]).replace(/^["']|["']$/g, '')
    if (!kept || yardFactOnly(kept)) return ''
    return PERSONAL.test(kept) ? kept : `I wanted to keep this: ${kept.replace(/[.!?]+$/, '')}.`
  }
  if (/^I wanted to keep this:/i.test(line) && yardFactOnly(line.replace(/^I wanted to keep this:\s*/i, ''))) return ''
  if (yardFactOnly(line)) return ''
  if (!diaryLooksLikeLog(line)) return line
  const kept = sentencesOf(line).filter(
    (s) => PERSONAL.test(s) && !/^Today I\b/i.test(s) && !/^I am \w+, a small robot/i.test(s) && !ACTION_LOG.test(s),
  )
  return kept.join(' ')
}

const sentenceKey = (text: string): string => text.toLowerCase().replace(/[.!?]+$/, '').trim()

/**
 * Newest-first diary rows, each kept as its own note. A sentence already shown
 * in a newer note is dropped, so the same paragraph is not printed again.
 */
export function distinctDiaryEntries<T extends { text?: string }>(rows: T[]): (T & { text: string })[] {
  const seen = new Set<string>()
  const out: (T & { text: string })[] = []
  for (const row of rows) {
    const personal = personalDiaryText(row?.text)
    if (!personal) continue
    const unique = sentencesOf(personal).filter((sentence) => {
      const key = sentenceKey(sentence)
      if (!key || seen.has(key)) return false
      return true
    })
    if (!unique.length) continue
    for (const sentence of unique) seen.add(sentenceKey(sentence))
    out.push({ ...row, text: unique.join(' ') })
  }
  return out
}

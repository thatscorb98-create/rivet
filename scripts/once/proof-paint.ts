/**
 * The numbers for item 5, read from his own file.
 *
 *   npx tsx scripts/once/proof-paint.ts
 *
 * For each picture of his that carries an older painter's note, this prints:
 * - what he says the picture is, and what a reader makes of the real drawing;
 * - the one change his own note asks for, and the numbers on both sides of it:
 *   the same picture of the same thing, made by the code with the note applied
 *   and without it.
 *
 * The "after" picture here is the code's own, not a live one: the live pictures
 * in his file were made before this change. The note and the drawing it is about
 * are his, and both numbers are measured from the shapes.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compose, nextOrder, pickComposition, subjectTitle } from '../../shared/subjects'
import { measure, readingOf } from '../../shared/reads'
import type { Drawing } from '../../shared/types'

type Made = {
  at?: string
  day?: number
  subject?: string
  title?: string
  drawing?: Drawing
  note?: { works: string; weak: string; next: string; verdict?: string }
}

const live = JSON.parse(readFileSync(resolve(process.cwd(), 'state/creature.json'), 'utf8')) as { made?: Made[]; hour?: number }
const made = (live.made ?? []).filter((m) => m.drawing && m.subject)
const withNote = made.filter((m) => m.note).slice(-6)

const one = (n: { before: number | string; after: number | string } | null): string =>
  n ? `${n.before} -> ${n.after}` : 'no number'

const diff = (order: ReturnType<typeof nextOrder>, before: ReturnType<typeof measure> | null, after: ReturnType<typeof measure>) => {
  if (!order) return null
  if (order.rule === 'three colours' && before) return { before: before.colours, after: after.colours }
  if (order.rule === 'off the middle' && before) return { before: before.offCentre, after: after.offCentre }
  if (order.rule === 'a bigger thing' && before) return { before: before.heroWidth, after: after.heroWidth }
  if (order.rule === 'light in a corner' && before) return { before: before.light, after: after.light }
  return null
}

for (const m of withNote) {
  const subject = (m.subject ?? '').toLowerCase()
  const read = readingOf(m.drawing!, subject)
  console.log(`\n"${m.title}" (${m.at})`)
  console.log(`  he painted: ${subject}. the record says: ${m.note?.weak}`)
  console.log(`  the reader: ${read.key ?? 'nothing'}${read.ok ? ' (that is the thing)' : ' (not the thing)'} - ${read.why}`)
  const order = nextOrder(m.note)
  const count = made.indexOf(m) + 1
  const when = { hour: new Date(m.at ?? '').getHours(), day: m.day ?? 1, count }
  const comp = pickComposition(count, m.drawing?.composition ?? null, { avoidCentre: order?.rule === 'light in a corner' })
  const without = compose(subject, subjectTitle(subject, when), when, comp, null)
  const withIt = compose(subject, subjectTitle(subject, when), when, comp, order)
  const change = diff(order, measure(without), measure(withIt))
  console.log(
    `  his note asks: ${order ? `${order.rule} (${order.because})` : 'nothing this code can do'} | measured: ${one(change)}`,
  )
  console.log(`  the reader on the next picture: ${readingOf(withIt, subject).key ?? 'nothing'} (${readingOf(withIt, subject).ok ? 'reads' : 'no'})`)
}

console.log('\nall of his pictures, by the reader:')
for (const m of made.slice(-10)) {
  const subject = (m.subject ?? '').toLowerCase()
  const read = readingOf(m.drawing!, subject)
  console.log(`  ${m.at?.slice(0, 16)} ${String(m.title).padEnd(24)} painted ${subject.padEnd(8)} reads ${String(read.key ?? 'nothing').padEnd(8)} ${read.ok ? 'ok' : 'no'}`)
}

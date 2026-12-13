import { readFileSync, writeFileSync } from 'node:fs'

let tick = readFileSync('scripts/tick.ts', 'utf8')
const anchor = '  soul.runs.lastError = null\n  soul.runs.lastCycleAt = now.toISOString()\n  write(next)'
const want = `  soul.runs.lastError = null
  soul.runs.lastCycleAt = now.toISOString()

  // a short copy of him in the file the page reads, so the observer view is real
  ;(next as unknown as { soul?: unknown }).soul = {
    identity: soul.identity,
    interests: soul.interests,
    drives: soul.drives,
    memory: { ongoing: soul.memory.ongoing, kept: soul.memory.kept, log: soul.memory.log.slice(-8) },
    art: { noticed: soul.art.noticed, painted: soul.art.painted, notes: soul.art.notes },
    runs: soul.runs,
    next: soul.next,
  }
  write(next)`
if (tick.includes('the observer view is real')) {
  console.log('already there')
} else {
  if (!tick.includes(anchor)) throw new Error('anchor missing')
  tick = tick.replace(anchor, want)
  writeFileSync('scripts/tick.ts', tick, 'utf8')
  console.log('soul copy added')
}

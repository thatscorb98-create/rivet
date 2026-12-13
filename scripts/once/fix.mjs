import { readFileSync, writeFileSync } from 'node:fs'

const swap = (path, pairs) => {
  let text = readFileSync(path, 'utf8')
  for (const [from, to, all] of pairs) {
    if (!text.includes(from)) throw new Error('anchor missing in ' + path + ': ' + from.slice(0, 60))
    text = all ? text.split(from).join(to) : text.replace(from, to)
  }
  writeFileSync(path, text, 'utf8')
  console.log('fixed', path)
}

swap('scripts/mind/art.ts', [['      const dy = by\n', '']])

swap('scripts/mind/judge.ts', [
  [
    '    state.plan.outcome = j.verdict\n    state.plan.note = `${j.look}',
    "    state.plan.outcome = 'done'\n    state.plan.note = `${j.verdict}: ${j.look}",
  ],
])

swap('scripts/tick.ts', [
  [
    'const entry = (next.made ?? []).find((m: Made) => m.id === made.id)',
    'const entry = ((next as { made?: Made[] }).made ?? []).find((m) => m.id === made.id)',
  ],
  ['made.text.split(/\\s+/).length', "(made.text ?? '').split(/\\s+/).length", true],
])

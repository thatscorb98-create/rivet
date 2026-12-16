import { readFileSync } from 'node:fs'

/**
 * Refuse to save a state file that the page cannot read.
 *
 * Run before a workflow commits: a git conflict marker or broken JSON stops
 * the save instead of reaching the live page.
 */
const file = process.argv[2] ?? 'state/creature.json'
let text = ''
try {
  text = readFileSync(file, 'utf8')
} catch (e) {
  console.error(`state check: cannot read ${file}: ${e?.message ?? e}`)
  process.exit(1)
}
if (!text.trim()) {
  console.error(`state check: ${file} is empty`)
  process.exit(1)
}
if (/^(<<<<<<<|=======|>>>>>>>)(?:\s|$)/m.test(text)) {
  console.error(`state check: ${file} has a git conflict marker`)
  process.exit(1)
}
try {
  const value = JSON.parse(text)
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('not an object')
} catch (e) {
  console.error(`state check: ${file} is not valid JSON: ${e?.message ?? e}`)
  process.exit(1)
}
console.log(`state check: ${file} is valid JSON and has no conflict markers`)

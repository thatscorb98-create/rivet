/**
 * One shot: put `docs/CHANGELOG-PENDING.md` at the top of `docs/CHANGELOG.md`.
 *
 * The changelog is 28 KB, and the push channel available from outside the repo
 * writes a whole file in one request, so the lines for this change are folded in
 * here, once, on the runner that already has the repository. The workflow that
 * calls this deletes itself and the pending file in the same commit.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const target = 'docs/CHANGELOG.md'
const pending = 'docs/CHANGELOG-PENDING.md'

if (!existsSync(pending)) {
  console.log('nothing to fold')
  process.exit(0)
}
const head = readFileSync(target, 'utf8')
const add = readFileSync(pending, 'utf8').trim()
const at = head.indexOf('\n## ')
if (at < 0) {
  console.error(`${target} has no entry heading`)
  process.exit(1)
}
writeFileSync(target, `${head.slice(0, at)}\n${add}\n${head.slice(at)}`)
console.log('folded the pending lines in')

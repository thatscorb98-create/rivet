import { readFileSync, writeFileSync } from 'node:fs'

let art = readFileSync('scripts/mind/art.ts', 'utf8')
const pairs = [
  ['    max_tokens: 420,', '    max_tokens: 900,'],
  [', room 420, finish ${data.choices?.[0]?.finish_reason ?? \'?\'}', ', room 900, finish ${data.choices?.[0]?.finish_reason ?? \'?\'}'],
  [
    'one sentence","verdict":"good|mixed|failed","feeling":"one short line on how the picture makes you feel"}',
    'one sentence","verdict":"good|mixed|failed","feeling":"one short line on how the picture makes you feel"}. Keep each value under 30 words and answer in JSON only.',
  ],
]
for (const [from, to] of pairs) {
  if (art.includes(to)) {
    console.log('already:', from.slice(0, 30))
    continue
  }
  if (!art.includes(from)) throw new Error('anchor missing: ' + from.slice(0, 50))
  art = art.split(from).join(to)
  console.log('swapped:', from.slice(0, 30))
}
writeFileSync('scripts/mind/art.ts', art, 'utf8')

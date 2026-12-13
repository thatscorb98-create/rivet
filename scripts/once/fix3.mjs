import { readFileSync, writeFileSync } from 'node:fs'

let brief = readFileSync('scripts/mind/brief.ts', 'utf8')
const pairs = [
  ['what the five minutes are for, 5 words or fewer', 'dark blue over the pond'],
  ['the thought in your head now, 16 words or fewer', 'the water holds the light longer than the grass does'],
  ['one line out loud, 22 words or fewer', 'One more pass at the pond, then I stop.'],
  ['"at":"the easel","do":"what you do there, 4 to 9 words","secs":80', '"at":"easel","do":"block in the water wide","secs":120'],
  ['"kind":"painting","title":"3 words at most","drawing":{"title":"3 words at most"', '"kind":"painting","title":"Pond at dusk","drawing":{"title":"Pond at dusk"'],
  [
    'WHAT IS CHECKED, SO DO IT\n- 3 to 5 acts',
    'WHAT IS CHECKED, SO DO IT\nThe example above is a shape, not a script. Every word in your answer must be your own; never repeat its words.\n- 3 to 5 acts',
  ],
]
for (const [from, to] of pairs) {
  if (brief.includes(to)) {
    console.log('already done:', from.slice(0, 40))
    continue
  }
  if (!brief.includes(from)) throw new Error('anchor missing: ' + from.slice(0, 60))
  brief = brief.split(from).join(to)
  console.log('swapped:', from.slice(0, 40))
}
writeFileSync('scripts/mind/brief.ts', brief, 'utf8')

let tick = readFileSync('.github/workflows/tick.yml', 'utf8')
if (!tick.includes('mkdir -p world/feed state public/made')) {
  tick = tick.replace('mkdir -p world/feed state', 'mkdir -p world/feed state public/made')
  writeFileSync('.github/workflows/tick.yml', tick, 'utf8')
  console.log('tick save step: folder made')
}

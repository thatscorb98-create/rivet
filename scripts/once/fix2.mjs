import { readFileSync, writeFileSync } from 'node:fs'

const swap = (path, pairs) => {
  let text = readFileSync(path, 'utf8')
  for (const [from, to] of pairs) {
    if (!text.includes(from)) throw new Error('anchor missing in ' + path + ': ' + from.slice(0, 70))
    text = text.split(from).join(to)
  }
  writeFileSync(path, text, 'utf8')
  console.log('fixed', path)
}

swap('scripts/mind/brief.ts', [
  [
    'const placeLines = SPOTS.map((s) => `- ${s.label}`).join(\'\\n\')',
    'const placeLines = SPOTS.map((s) => `- ${s.key}: ${s.label}`).join(\'\\n\')',
  ],
  ['what the five minutes are for, 5 words or fewer', 'dark blue over the pond'],
  ['the thought in your head now, 16 words or fewer', 'the water holds the light longer than the grass does'],
  ['one line out loud, 22 words or fewer', 'One more pass at the pond, then I stop.'],
  ['"at":"the easel","do":"what you do there, 4 to 9 words","secs":80', '"at":"easel","do":"block in the water wide","secs":120'],
  ['"kind":"painting","title":"3 words at most","drawing":{"title":"3 words at most"', '"kind":"painting","title":"Pond at dusk","drawing":{"title":"Pond at dusk"'],
  [
    'WHAT IS CHECKED, SO DO IT\n- 3 to 5 acts',
    'WHAT IS CHECKED, SO DO IT\nThe example above is a shape, not a script. Every word in your answer must be your own from this morning; never repeat its words.\n- 3 to 5 acts',
  ],
])

swap('.github/workflows/tick.yml', [['mkdir -p world/feed state', 'mkdir -p world/feed state public/made']])

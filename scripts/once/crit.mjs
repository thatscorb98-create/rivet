import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const SB = 'https://rxvholyrcvdwgatdtlec.supabase.co'
const KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ4dmhvbHlyY3Zkd2dhdGR0bGVjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4OTI2ODEsImV4cCI6MjExMTQ2ODY4MX0.oYyeKUV6_XPHMvrRBrVXpNgOs28e9KuCeIv7AyR6KbU'
const KIND = process.env.KIND || 'ship29'
const MSG =
  'art: the subject is drawn big and in its own colour, a composition per picture, a signature in one corner, no repeated titles, and his own note moves the light'

const run = (cmd) => execSync(cmd, { stdio: 'inherit' })

const res = await fetch(SB + '/rest/v1/rivet_signals?kind=eq.' + KIND + '&select=target,text', {
  headers: { apikey: KEY, Authorization: 'Bearer ' + KEY },
})
const rows = await res.json()
console.log('rows ' + rows.length)
if (!rows.length) throw new Error('no rows to land')
const patches = rows.map((row) => ({ target: row.target, patch: gunzipSync(Buffer.from(row.text, 'base64')).toString() }))

run('git fetch -q origin main')
run('git reset --hard -q FETCH_HEAD')
for (const p of patches) {
  writeFileSync('/tmp/p.patch', p.patch)
  execSync('git apply --whitespace=nowarn /tmp/p.patch', { stdio: 'inherit' })
}
console.log('applied ' + patches.length + ' patches')

run('npm ci || npm install')
run('npx tsc --noEmit')
run('npm test')
run('npm run build')

for (let n = 1; n <= 8; n++) {
  run('git fetch -q origin main')
  run('git reset --hard -q FETCH_HEAD')
  for (const p of patches) {
    writeFileSync('/tmp/p.patch', p.patch)
    execSync('git apply --whitespace=nowarn /tmp/p.patch', { stdio: 'inherit' })
  }
  run('git add -A ' + patches.map((p) => p.target).join(' '))
  run('git -c user.name=rivet -c user.email=rivet@users.noreply.github.com commit -q -m ' + JSON.stringify(MSG))
  try {
    run('git push -q origin HEAD:main')
    console.log('pushed on try ' + n)
    break
  } catch {
    console.log('raced with the mind, trying again')
  }
}
console.log('done')

import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const SB = 'https://rxvholyrcvdwgatdtlec.supabase.co'
const KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ4dmhvbHlyY3Zkd2dhdGR0bGVjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4OTI2ODEsImV4cCI6MjExMTQ2ODY4MX0.oYyeKUV6_XPHMvrRBrVXpNgOs28e9KuCeIv7AyR6KbU'
const KIND = process.env.KIND || 'ship76'
const MSG = 'docs: the run cap, the watchdog, and the gap line'

const say = async (text) => {
  try {
    await fetch(SB + '/rest/v1/rivet_signals', {
      method: 'POST',
      headers: {
        apikey: KEY,
        Authorization: 'Bearer ' + KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ kind: KIND + '-log', target: 'crit', text: String(text).slice(0, 3000) }),
    })
  } catch {
    // the log is a help, not the work
  }
}

const run = (cmd, show = true) => {
  console.log('$ ' + cmd)
  try {
    execSync(cmd, { stdio: show ? 'inherit' : 'pipe' })
  } catch (err) {
    const out = String(err.stdout ?? '') + String(err.stderr ?? '')
    const tail = out.split('\n').filter(Boolean).slice(-12).join(' | ')
    say('FAILED: ' + cmd + ' :: ' + tail).then(() => process.exit(1))
    throw err
  }
}

const res = await fetch(SB + '/rest/v1/rivet_signals?kind=eq.' + KIND + '&select=target,text', {
  headers: { apikey: KEY, Authorization: 'Bearer ' + KEY },
})
const rows = await res.json()
await say('rows ' + rows.length)
if (!rows.length) throw new Error('no rows to land')
const patches = rows.map((row) => ({ target: row.target, patch: gunzipSync(Buffer.from(row.text, 'base64')).toString() }))

// apply on a clean copy of main, and say plainly which file would not take it
run('git fetch -q origin main')
run('git reset --hard -q FETCH_HEAD')
for (const p of patches) {
  writeFileSync('/tmp/p.patch', p.patch)
  try {
    execSync('git apply --whitespace=nowarn /tmp/p.patch', { stdio: 'pipe' })
  } catch (err) {
    const out = String(err.stderr ?? err.message ?? '')
    await say('PATCH FAILED for ' + p.target + ' :: ' + out.slice(0, 500))
    process.exit(1)
  }
}
console.log('applied ' + patches.length + ' patches')

run('git add -A ' + patches.map((p) => p.target).join(' '))
run('git -c user.name=rivet -c user.email=rivet@users.noreply.github.com commit -q -m ' + JSON.stringify(MSG))
try {
  execSync('git push -q origin HEAD:main', { stdio: 'inherit' })
  console.log('pushed')
  await say('pushed on try 1')
} catch (err) {
  await say('PUSH FAILED :: ' + String(err.stderr ?? err.message).slice(0, 500))
  process.exit(1)
}
console.log('done')

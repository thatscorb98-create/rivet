import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { gunzipSync } from 'node:zlib'

const SB = 'https://rxvholyrcvdwgatdtlec.supabase.co'
const KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ4dmhvbHlyY3Zkd2dhdGR0bGVjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4OTI2ODEsImV4cCI6MjExMTQ2ODY4MX0.oYyeKUV6_XPHMvrRBrVXpNgOs28e9KuCeIv7AyR6KbU'
const KIND = process.env.KIND || 'shots10'
const MSG = 'docs: two 390 px screenshots of the pot before and after the pick'

const say = async (text) => {
  try {
    await fetch(SB + '/rest/v1/rivet_signals', {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ kind: KIND + '-log', target: 'crit', text: String(text).slice(0, 3000) }),
    })
  } catch {
    // the log is a help, not the work
  }
}

let where = 'start'
const run = (cmd) => {
  where = cmd
  console.log('$ ' + cmd)
  execSync(cmd, { stdio: 'inherit' })
}

const main = async () => {
  const res = await fetch(SB + '/rest/v1/rivet_signals?kind=eq.' + KIND + '&select=target,text', {
    headers: { apikey: KEY, Authorization: 'Bearer ' + KEY },
  })
  const rows = await res.json()
  await say('rows ' + rows.length)
  if (!rows.length) throw new Error('no rows to land')

  // a .png row is the picture itself, base64, not a text patch: the workspace has
  // no git credentials, so the picture travels the same road as the code
  const binaries = rows.filter((r) => /\.png$/i.test(r.target))
  const textRows = rows.filter((r) => !/\.png$/i.test(r.target))
  const patches = textRows.map((row) => ({ target: row.target, patch: gunzipSync(Buffer.from(row.text, 'base64')).toString() }))
  const fresh = patches.filter((p) => p.patch.includes('new file mode')).map((p) => p.target)
  const targets = [...patches.map((p) => p.target), ...binaries.map((b) => b.target)]

  for (let n = 1; n <= 12; n++) {
    run('git fetch -q origin main')
    run('git reset --hard -q FETCH_HEAD')
    if (fresh.length) run('rm -f ' + fresh.join(' '))
    for (const p of patches) {
      where = 'apply ' + p.target
      writeFileSync('/tmp/p.patch', p.patch)
      run('git apply --whitespace=nowarn /tmp/p.patch')
    }
    for (const b of binaries) {
      where = 'write ' + b.target
      mkdirSync(dirname(b.target), { recursive: true })
      writeFileSync(b.target, Buffer.from(b.text, 'base64'))
    }
    where = 'add'
    run('git add -A ' + targets.join(' '))
    where = 'commit'
    run('git -c user.name=rivet -c user.email=rivet@users.noreply.github.com commit -q -m ' + JSON.stringify(MSG))
    where = 'push'
    try {
      execSync('git push -q origin HEAD:main', { stdio: 'inherit' })
      console.log('pushed on try ' + n)
      await say('pushed on try ' + n)
      process.exit(0)
    } catch {
      console.log('raced with the mind, trying again')
      await new Promise((r) => setTimeout(r, 1500))
    }
  }
  throw new Error('could not push after 12 tries')
}

main().then(
  () => process.exit(0),
  (e) => {
    const tail = [String(e?.stdout ?? ''), String(e?.stderr ?? ''), String(e?.message ?? e)].filter(Boolean).join(' | ').slice(0, 900)
    say('FAILED at ' + where + ' :: ' + tail).then(() => process.exit(1), () => process.exit(1))
  },
)

import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { gunzipSync } from 'node:zlib'

const SB = 'https://rxvholyrcvdwgatdtlec.supabase.co'
const KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ4dmhvbHlyY3Zkd2dhdGR0bGVjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4OTI2ODEsImV4cCI6MjExMTQ2ODY4MX0.oYyeKUV6_XPHMvrRBrVXpNgOs28e9KuCeIv7AyR6KbU'
const KIND = process.env.KIND || 'statefix30'
const MSG = 'repair: live state is valid JSON, conflict blocks resolved to newest values'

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
  await away('rows ' + rows.length)
}
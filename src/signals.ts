// the page's own strips (his five feelings, the count of his acts, and his
// thought over the yard) load with the page, from here
import './strips'

/**
 * The small channel back to him.
 *
 * The page can only read his file, so everything Corbin does here is written to
 * a little table in Supabase: I read your line, yes, no, and the words he types
 * for Rivet. The next block picks them up and they go into his prompt, so what
 * Corbin says reaches him the same night, not never.
 */

const URL = 'https://rxvholyrcvdwgatdtlec.supabase.co'
const KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ4dmhvbHlyY3Zkd2dhdGR0bGVjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4OTI2ODEsImV4cCI6MjExMTQ2ODY4MX0.oYyeKUV6_XPHMvrRBrVXpNgOs28e9KuCeIv7AyR6KbU'

export type SignalKind = 'board_read' | 'approve' | 'deny' | 'ask' | 'answer'

/** One word from Corbin, on its way to the next block. Never blocks the page. */
export async function sendSignal(kind: SignalKind, target: string, text = ''): Promise<boolean> {
  try {
    const res = await fetch(`${URL}/rest/v1/rivet_signals`, {
      method: 'POST',
      headers: {
        apikey: KEY,
        Authorization: `Bearer ${KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ kind, target, text }),
    })
    return res.ok
  } catch {
    return false
  }
}

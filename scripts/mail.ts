/**
 * His own mailbox. The key is an Actions secret and never leaves the runner.
 * If it is missing, this file does nothing and says nothing: he carries on.
 *
 * Send: POST /v0/inboxes/<inbox>/messages/send
 * Read: GET  /v0/inboxes/<inbox>/messages?limit=20
 */

const INBOX = process.env.RIVET_INBOX ?? 'rivetbot@agentmail.to'
const OWNER = process.env.RIVET_OWNER ?? 'thatscorb98@gmail.com'
/** where a dire need goes, so it is not lost in the business inbox */
const DIRE_TO = process.env.RIVET_DIRE_TO ?? 'corbinjs98@gmail.com'
const BASE = process.env.AGENTMAIL_API_URL ?? 'https://api.agentmail.to/v0'

const key = (): string => process.env.AGENTMAIL_API_KEY?.trim() ?? ''

export const mailReady = (): boolean => Boolean(key())

type Sent = { ok: boolean; error?: string }

export async function sendMail(subject: string, text: string): Promise<Sent> {
  if (!key()) return { ok: false, error: 'no key' }
  try {
    const res = await fetch(`${BASE}/inboxes/${encodeURIComponent(INBOX)}/messages/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${key()}`,
      },
      body: JSON.stringify({ to: [subject.includes('needs something') ? DIRE_TO : OWNER], subject, text }),
      signal: AbortSignal.timeout(20_000),
    })
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 200)
      console.log(`::warning::mail send answered ${res.status}. ${detail || 'no body'}`)
      return { ok: false, error: `http ${res.status}` }
    }
    let id = ''
    try {
      const data = (await res.json()) as { message_id?: string; id?: string }
      id = field(data.message_id) || field(data.id)
    } catch {
      // a body he cannot read is not a failure: the mail went
    }
    console.log(`mail sent from ${INBOX} to ${OWNER}: "${subject}"${id ? ` id ${id}` : ''}`)
    return { ok: true }
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err)
    console.log(`::warning::mail call failed: ${reason}`)
    return { ok: false, error: reason.slice(0, 80) }
  }
}

export type InboxLetter = {
  id: string
  from: string
  subject: string
  text: string
  at: string
}

const field = (value: unknown): string => (typeof value === 'string' ? value : '')

/** The last few letters in his inbox. Empty when the key is missing. */
export async function readInbox(): Promise<InboxLetter[]> {
  if (!key()) return []
  try {
    const res = await fetch(`${BASE}/inboxes/${encodeURIComponent(INBOX)}/messages?limit=20`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${key()}` },
      signal: AbortSignal.timeout(20_000),
    })
    if (!res.ok) {
      console.log(`::warning::inbox answered ${res.status}`)
      return []
    }
    const data = (await res.json()) as Record<string, unknown>
    const list = Array.isArray(data.messages)
      ? data.messages
      : Array.isArray(data.data)
        ? data.data
        : Array.isArray(data)
          ? data
          : []

    return list
      .map((entry): InboxLetter | null => {
        if (!entry || typeof entry !== 'object') return null
        const m = entry as Record<string, unknown>
        const fromRaw = m.from ?? m.sender ?? m.fromAddress
        const from =
          typeof fromRaw === 'string'
            ? fromRaw
            : fromRaw && typeof fromRaw === 'object'
              ? field((fromRaw as Record<string, unknown>).address) ||
                field((fromRaw as Record<string, unknown>).email)
              : ''
        const text = field(m.text) || field(m.body) || field(m.preview)
        const at = field(m.timestamp) || field(m.createdAt) || field(m.date)
        const id = field(m.id) || field(m.messageId) || `${from}-${at}`
        return { id, from, subject: field(m.subject), text, at }
      })
      .filter((m): m is InboxLetter => Boolean(m && m.text))
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err)
    console.log(`::warning::inbox call failed: ${reason}`)
    return []
  }
}

/** True when the letter came from the person who looks in on him. */
export const fromOwner = (letter: InboxLetter): boolean =>
  letter.from.toLowerCase().includes(OWNER.toLowerCase()) ||
  letter.from.toLowerCase().includes('corbi')

/**
 * The chat, read back from the small table the page writes to.
 *
 * The page cannot write his file, so a message or an answer lands in Supabase.
 * This reads the rows the last block has not seen, applies them to his state, and
 * turns them into lines he will find in his prompt.
 *
 * Two things only: a message of Corbin's (which is a job for him), and an answer
 * of Corbin's to the one question he asked. An empty answer is not an answer: the
 * question stays open and his note says the answer never came.
 */

import type { CreatureState } from '../shared/types'
import { answerOpenAsk, openAskRows, openHisAsks, reconcileAsks } from '../shared/asks'
import { addWonder } from '../shared/wonders'
import { answerRobot } from '../shared/robot-talk'
import { answerRequest, repairRequestAnswerLeaks, repairSelfAnsweredRequests, requestsOf } from '../shared/requests'

const URL = 'https://rxvholyrcvdwgatdtlec.supabase.co'
const KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ4dmhvbHlyY3Zkd2dhdGR0bGVjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4OTI2ODEsImV4cCI6MjExMTQ2ODY4MX0.oYyeKUV6_XPHMvrRBrVXpNgOs28e9KuCeIv7AyR6KbU'

export type Signal = { id: number; at: string; kind: string; target: string | null; text: string | null }

/**
 * The live card: the few things the page says about him right now.
 *
 * The page reads his file from raw.githubusercontent, and that answer is cached
 * for minutes, so a strip built from it alone can be five minutes behind a mind
 * that is working. This card is written to the small table the page already
 * reads, which is never cached, and it carries only what is painted: what he is
 * doing, the chat, his question, his last thoughts and his last lines. His file
 * stays the truth; this is the fresh copy of the parts that move.
 */
export async function writeLive(state: CreatureState): Promise<void> {
  try {
    const card = {
      at: new Date().toISOString(),
      activity: state.activity ?? null,
      activityAt: state.activityAt ?? null,
      paintPending: state.paintPending
        ? {
            id: state.paintPending.id,
            title: state.paintPending.title,
            subject: state.paintPending.subject,
            judgeOutcome: state.paintPending.judgeOutcome ?? null,
            judgeReason: state.paintPending.judgeReason ?? null,
            judgeAttempts: state.paintPending.judgeAttempts ?? 0,
          }
        : null,
      paintQueue: (state.paintQueue ?? []).map((q) => ({
        id: q.id,
        title: q.title,
        subject: q.subject,
        lastError: q.lastError,
        nextTryAt: q.nextTryAt,
      })),
      place: state.place ?? null,
      hour: state.hour ?? null,
      day: state.day ?? null,
      energy: state.energy ?? null,
      mood: state.mood ?? null,
      thought: state.thought ?? null,
      plan: state.plan ?? null,
      chat: (state.chat ?? []).slice(-12),
      ask: state.ask ?? null,
      hisAsks: (state.hisAsks ?? []).slice(-60),
      hisRequests: (state.hisRequests ?? []).slice(-60),
      sandbox: state.sandbox ?? (state.world as unknown as { sandbox?: unknown } | undefined)?.sandbox ?? null,
      board: (state.board ?? []).slice(-12),
      parkboard: state.parkboard ?? null,
      lookups: (state.lookups ?? []).slice(-6),
      thoughtLog: (state.thoughtLog ?? []).slice(-40),
      // piece 54: each robot's own talk, so a reply lands on the page in seconds
      robotChat: (state.neighbours ?? []).map((r) => ({ id: r.id, chat: (r.chat ?? []).slice(-16) })),
      worker: state.worker ?? null,
    }
    await fetch(`${URL}/rest/v1/rivet_signals`, {
      method: 'POST',
      headers: {
        apikey: KEY,
        Authorization: `Bearer ${KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ kind: 'live', target: '1', text: JSON.stringify(card) }),
      signal: AbortSignal.timeout(8_000),
    })
  } catch {
    // the page keeps the last card it has, and his file is still the truth
  }
}

export async function readSignals(after: number): Promise<Signal[]> {
  try {
    const res = await fetch(
      `${URL}/rest/v1/rivet_signals?select=id,at,kind,target,text&id=gt.${Math.max(0, after)}&order=id.asc&limit=50`,
      {
        headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(15_000),
      },
    )
    if (!res.ok) return []
    const rows = (await res.json()) as Signal[]
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

/**
 * Is Corbin waiting on him right now?
 *
 * One small read, no model. The loop asks this before every act, so a message
 * becomes the very next thing he does instead of waiting for the next block.
 */
export async function waitingMessage(after: number | undefined): Promise<boolean> {
  const rows = await readSignals(after ?? 0)
  return rows.some((r) => {
    const text = (r.text ?? '').trim()
    if (!text) return false
    return r.kind === 'ask' || r.kind === 'answer' || r.kind === 'robot_ask'
  })
}

const dayOf = (iso: string): number => Math.max(0, Math.round((Date.parse(iso) - Date.parse('2025-12-12T00:00:00Z')) / 86_400_000))

/** Put the person's words into his chat, and say them in words he will read. */
export function applySignals(state: CreatureState, signals: Signal[]): string[] {
  const heard: string[] = []
  // an old self-answered request waits for Corbin again, keeping his words
  repairSelfAnsweredRequests(state)
  repairRequestAnswerLeaks(state)
  const board = state.board ?? []
  const requests = state.requests ?? []
  let chat = state.chat ?? []
  const pending = state.pendingChat ?? []

  // one person line in the chat, at most once for the same signal
  const addPerson = (s: Signal, text: string): void => {
    const id = Number.isFinite(s.id) ? s.id : undefined
    const already = chat.some(
      (c) =>
        c &&
        c.from === 'person' &&
        ((id !== undefined && c.signalId === id) ||
          (c.text === text &&
            (c.at === s.at || (Number.isFinite(Date.parse(c.at ?? '')) && Date.parse(c.at ?? '') === Date.parse(s.at))))),
    )
    if (!already) chat = [...chat, { at: s.at, from: 'person' as const, text, ...(id !== undefined ? { signalId: id } : {}) }]
  }

  // a plain line waits for Rivet to read it and reply in the chat
  const queueChat = (s: Signal, text: string): void => {
    const id = Math.trunc(Number(s.id))
    if (!Number.isFinite(id) || !text) return
    if (pending.some((p) => p.signalId === id || (p.at === s.at && p.text === text))) return
    if (chat.some((c) => c && c.from === 'him' && c.signalId === id)) return
    if (requests.some((r) => r.id === `you-${id}`)) return
    pending.push({ signalId: id, at: s.at, text })
  }

  for (const s of signals) {
    state.signalsSeenId = Math.max(state.signalsSeenId ?? 0, s.id)
    const target = s.target ?? ''
    const said = (s.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 240)

    if (s.kind === 'board_read') {
      const line = board.find((b) => b.at === target)
      if (line && !line.read) {
        line.read = true
        heard.push(`The person read your line "${line.text}" (day ${dayOf(line.at)}). He saw it.`)
      }
    } else if (s.kind === 'park_board') {
      // only Corbin writes on the park notice board, and his line is kept apart
      // from the notices Rivet pins himself. He hears it and wonders about it.
      if (target === 'corbin' && said) {
        const text = said.replace(/[<>]/g, '').slice(0, 160)
        state.parkboard = { at: s.at, text, by: 'corbin' }
        heard.push(`The person pinned a new notice on the park notice board: "${text}". Go and read it, or answer it your own way.`)
        addWonder(
          state,
          {
            what: 'the newest notice on the park notice board',
            place: 'parkboard',
            question: 'Why did Corbin pin this notice on the park notice board?',
            fromDay: `Corbin pinned this notice on the park notice board: "${text}"`,
          },
          Number.isFinite(Date.parse(String(s.at ?? ''))) ? new Date(String(s.at)) : new Date(),
        )
      }
    } else if (s.kind === 'answer') {
      // A request answer is routed by its request id: only a waiting request
      // takes it. A second answer to the same id does nothing at all.
      const request = target ? requestsOf(state).find((r) => r.id === target) ?? null : null
      if (request) {
        if (request.status !== 'waiting') continue
        if (!said) {
          heard.push(`The person sent an empty answer. Your request "${request.text}" is still waiting for him.`)
          continue
        }
        const answered = answerRequest(state, request.id, said, new Date(s.at))
        if (!answered) continue
        chat = [...chat, { at: s.at, from: 'person' as const, text: said, requestId: answered.id }]
        heard.push(
          `The person answered your request "${answered.text}" on day ${answered.answeredDay ?? dayOf(s.at)} in his own words: "${answered.answer}". He answered you. Take it as settled and act on it.`,
        )
        continue
      }
      if (target) {
        // an answer aimed at an id that is not a waiting request is not a
        // request answer and must not close an open question by mistake
        if (said) {
          addPerson(s, said)
          queueChat(s, said)
          heard.push(`The person wrote to you: "${said}"`)
        }
        continue
      }
      // His ask, answered in the person's own words. Corbin decides what
      // answers his ask: any non-empty line closes it, even a question back.
      // An empty answer is not an answer: the ask stays open.
      const rowOpen = openAskRows(state)[0] ?? null
      const storedOpen = openHisAsks(state)[0] ?? null
      const open = rowOpen ?? (storedOpen ? { id: storedOpen.id, text: storedOpen.text, at: storedOpen.at, about: storedOpen.about } : null)
      if (!said) {
        heard.push('The person sent an empty answer. Your question is still open, and no answer came.')
      } else if (open) {
        const closed = answerOpenAsk(state, said, s.at)
        // answerOpenAsk updates state.chat; keep the local thread in step.
        chat = state.chat ?? chat
        if (closed) {
          heard.push(
            `The person answered your question "${open.text}" in his own words: "${said}". Take it as the start of a thought or a painting subject. Your note on it is clear.`,
          )
        } else {
          heard.push(`The person wrote to you: "${said}"`)
        }
      } else {
        heard.push(`The person wrote to you: "${said}". No question is open; this is a plain chat line.`)
      }
      if (said) {
        addPerson(s, said)
        queueChat(s, said)
      }
    } else if (s.kind === 'ask' && said) {
      // A plain chat line from the person. It is read once, and the kind of line
      // decides what happens: talk or a question gets a reply in the chat;
      // a command becomes a real request for his next act.
      addPerson(s, said)
      queueChat(s, said)
      heard.push(`The person wrote to you in the chat: "${said}". Answer him there in your own words; a command becomes a request for your next act.`)
    } else if (s.kind === 'robot_ask' && said) {
      // Piece 54: a line to one neighbour. It answers at once in its own voice,
      // from its own record, and both lines stay in its memory. No model call.
      const robot = (state.neighbours ?? []).find((r) => r && r.id === target)
      if (robot) {
        const reply = answerRobot(state, robot, said, new Date(s.at || Date.now()))
        heard.push(`The person wrote to ${robot.name}: "${said}". ${robot.name} said: "${reply}"`)
      }
    }
  }

  // every line he put on his bulletin is kept; the page shows the newest few
  state.board = board
  state.chat = chat.slice(-80)
  state.pendingChat = pending.slice(-20)
  state.requests = requests.slice(-40)
  reconcileAsks(state)
  state.heard = [...(state.heard ?? []), ...heard].slice(-8)
  return heard
}

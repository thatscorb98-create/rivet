/**
 * One turn of the chat with Corbin, read and answered.
 *
 * Corbin can write anything in the chat: a statement, a question, a command, or
 * a mix, in any order. Each line waits in `state.pendingChat` with its signal
 * id. This file reads one line at a time:
 * - talk or question: one reply in Rivet's own voice in state.chat, no request;
 * - command or mixed: one short line that he has taken it, and a real request
 *   for his next act to carry out;
 * - the reply is checked against his real trace, and never repeats one of his
 *   last three lines;
 * - a line already answered (`signalId` on his chat line) is never answered a
 *   second time when a tick reruns.
 */

import type { ChatLine, CreatureState } from '../../shared/types'
import { kindOf } from '../../shared/lines'
import { questionAnswer, talkAnswer } from '../../shared/answers'
import { traceTruth, untracedClaim } from '../../shared/dayacts'
import { chatPrompt, cleanReply } from './prompt'
import { askNvidia, clearStopForLine } from './model'
import { fixIntent, localIntent, parseIntent } from './intent'
import { readWork } from './work'
import { closeTo, freshLine } from './act'

type ChatKind = 'command' | 'question' | 'talk' | 'mixed'

let chain: Promise<unknown> = Promise.resolve()

/** Process every waiting person line, one at a time, in the order they came. */
export function processPendingChat(state: CreatureState, now: Date = new Date()): Promise<string[]> {
  const run = (): Promise<string[]> => runPending(state, now)
  const next = chain.then(run, run)
  chain = next.then(
    () => undefined,
    () => undefined,
  )
  return next
}

async function runPending(state: CreatureState, now: Date): Promise<string[]> {
  const logs: string[] = []
  for (const item of [...(state.pendingChat ?? [])]) {
    if (!(state.pendingChat ?? []).some((p) => p.signalId === item.signalId)) continue
    // a line already answered or already made into a request is never done twice
    if (
      (state.chat ?? []).some((c) => c.from === 'him' && c.signalId === item.signalId) ||
      (state.requests ?? []).some((r) => r.id === `you-${item.signalId}`)
    ) {
      state.pendingChat = (state.pendingChat ?? []).filter((p) => p.signalId !== item.signalId)
      continue
    }
    clearStopForLine()
    const prompt = chatPrompt(state, item.text)
    const call = await askNvidia(prompt.system, prompt.user, 'decision')
    if (
      (state.chat ?? []).some((c) => c.from === 'him' && c.signalId === item.signalId) ||
      (state.requests ?? []).some((r) => r.id === `you-${item.signalId}`)
    ) {
      state.pendingChat = (state.pendingChat ?? []).filter((p) => p.signalId !== item.signalId)
      continue
    }

    const raw = call.text ? parseIntent(call.text) : null
    const fixed = raw ? fixIntent(item.text, raw, state) : null
    const local = localIntent(item.text, state)
    const fixedLocal = local ? (fixIntent(item.text, local, state) ?? local) : null
    const wordKind = kindOf(item.text)
    let kind: ChatKind
    if (raw) {
      kind = raw.kind
      // a line that opens with a question word asks about him, whatever verbs are in it
      if (wordKind === 'question' && (raw.kind === 'talk' || raw.kind === 'question')) kind = 'question'
      // fixIntent can flatten a real job the words name ("clean the yard") into talk:
      // keep the model's command when the yard has real work for it
      if ((raw.kind === 'command' || raw.kind === 'mixed') && kind !== raw.kind) {
        if (readWork(item.text, state) || wordKind === 'command' || wordKind === 'mixed') kind = raw.kind
      }
    } else if (fixedLocal) {
      kind = fixedLocal.kind
    } else {
      kind = wordKind === 'command' || wordKind === 'mixed' ? wordKind : wordKind === 'question' ? 'question' : 'talk'
    }
    const isWork = kind === 'command' || kind === 'mixed'

    // his line, in his own voice, from the model when it gave one
    let reply = raw?.reply ? cleanReply(raw.reply) : ''
    if (!reply && fixed?.reply) reply = cleanReply(fixed.reply)
    // the only acts he may claim are in his trace since Corbin's line before this one
    const chat = state.chat ?? []
    const here = chat.findIndex((c) => c.from === 'person' && c.signalId === item.signalId)
    const cut = here >= 0 ? chat.slice(0, here).reverse().find((c) => c.from === 'person')?.at : ''
    const truth = traceTruth(state, cut || '1970-01-01T00:00:00.000Z')
    const claim = reply ? untracedClaim(reply, truth) : null
    if (!reply || claim) {
      if (isWork) {
        // no own line came back for the command: no stock phrase is invented here
        reply = ''
      } else {
        reply = cleanReply(kind === 'question' ? questionAnswer(item.text, state) : talkAnswer(item.text, state))
      }
    }
    // no stale answer: never repeat one of his last three lines
    if (reply) {
      const recent = (state.chat ?? [])
        .filter((c) => c.from === 'him' && c.text)
        .slice(-3)
        .map((c) => c.text)
      if (recent.length && closeTo(reply, recent, 2)) {
        if (isWork) {
          reply = freshLine(state, reply)
          if (closeTo(reply, recent, 2)) reply = ''
        } else {
          const fresh = cleanReply(kind === 'question' ? questionAnswer(item.text, state) : talkAnswer(item.text, state))
          reply = closeTo(fresh, recent, 2) ? freshLine(state, fresh) : fresh
        }
      }
    }

    const at = now.toISOString()
    if (reply) {
      const line: ChatLine = { at, from: 'him', text: reply, signalId: item.signalId }
      state.chat = [...(state.chat ?? []), line].slice(-80)
    }
    if (isWork) {
      const id = `you-${item.signalId}`
      if (!(state.requests ?? []).some((r) => r.id === id)) {
        state.requests = [
          ...(state.requests ?? []),
          {
            id,
            at: item.at,
            text: item.text,
            kind: 'change',
            answer: 'open',
            from: 'person',
            ...(reply ? { replied: reply } : {}),
          },
        ].slice(-40)
      }
      logs.push(`${kind}: ${item.text} -> ${reply || 'request'}`)
    } else {
      logs.push(`${kind}: ${item.text} -> ${reply}`)
    }
    state.pendingChat = (state.pendingChat ?? []).filter((p) => p.signalId !== item.signalId)
  }
  return logs
}

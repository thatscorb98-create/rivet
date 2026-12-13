/**
 * The tick, or an answer.
 *
 *   tick  : read him -> run the loop for one five-minute block ->
 *           look at what he painted -> judge it -> save his state and his soul
 *   reply : the owner wrote something -> one call -> save the answer
 *
 * The loop (`scripts/mind/loop.ts`) is the mind: a fresh observation before
 * every short decision, the world's real answer after it, and the result carried
 * into the next observation. This file is the worker around it: the lock, the
 * signals, the critic, the judge, the soul and the save.
 *
 * Run:  npx tsx scripts/tick.ts --mode tick
 *       npx tsx scripts/tick.ts --mode reply --message "morning"
 */

import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { CreatureState } from '../shared/types'
import type { Made } from '../shared/zoo'
import { reflectionDue, logLine, type Soul } from '../shared/soul'
import { askNvidia } from './mind/model'
import { applyRest } from './mind/step'
import { applyReply } from './mind/apply'
import { cleanReply, replyPrompt } from './mind/prompt'
import { loadSoul, saveSoul, SOUL_PATH } from './mind/soul'
import { critique, toPng, type Critique } from './mind/art'
import { applyJudgement, judgePrompt, parseJudgement } from './mind/judge'
import { claimWorker, runBlock } from './mind/loop'
import { entryFor } from './mind/journal'
import { applySignals, readSignals } from './signals'
import { buildWishes, closeAsks, growPots, upkeepObsessions } from './mind/wishes'
import { liveObsessions, readLowDay, setLowDay, thoughtLimitOf } from '../shared/mind'
import { mailReady, sendMail } from './mail'

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

const mode = arg('mode', process.env.MODE ?? 'tick')
const statePath = resolve(arg('state', process.env.STATE_PATH ?? 'state/creature.json'))
const madePath = resolve(arg('made', process.env.MADE_PATH ?? 'public/made'))
const logPath = resolve(process.env.RUN_LOG ?? 'state/runs.log')
const now = new Date(process.env.NOW ? process.env.NOW : Date.now())
const runId = process.env.GITHUB_RUN_ID ?? `local-${now.getTime()}`

/** Seconds in one block. One clock, one length. */
const BLOCK_SECS = Number(process.env.BLOCK_SECS ?? 300)
/** Wall-clock budget for the loop, so the critic and the commit still fit. */
const BUDGET_MS = Number(process.env.LOOP_BUDGET_MS ?? 150_000)

const read = (): CreatureState => JSON.parse(readFileSync(statePath, 'utf8')) as CreatureState
const write = (state: CreatureState): void => {
  mkdirSync(dirname(statePath), { recursive: true })
  writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
}

/** One line per run, so a restart leaves a trace and the night can be counted. */
const runLine = (text: string): void => {
  try {
    mkdirSync(dirname(logPath), { recursive: true })
    appendFileSync(logPath, `${now.toISOString()} ${text.replace(/\s+/g, ' ').slice(0, 400)}\n`, 'utf8')
  } catch {
    // a log that cannot be written must not stop the cycle
  }
}

type StateWithMade = CreatureState & { made?: Made[] }

/** The paintings he made during this block, newest last. */
const paintingsSince = (state: CreatureState, since: string): Made[] =>
  (((state as StateWithMade).made ?? []) as Made[]).filter(
    (m) => m.kind === 'painting' && Date.parse(m.at) >= Date.parse(since),
  )

/** One paragraph of his own, from the facts of this block, in prose. */
async function journalWords(state: CreatureState, soul: Soul, results: string[]): Promise<string | null> {
  const system = [
    'You are Rivet, a small robot alone in a yard on a small island, writing one entry in your own journal.',
    'Write in the first person, in your own voice. 40 to 70 words. Plain words. No lists, no headings, no emoji, no status report.',
    'Use only the facts below. Do not invent a thing you did not do, a place you did not go, or a feeling that is not in the facts.',
    'Do not repeat your own spoken line word for word. Let it be what you thought about afterwards, not a summary.',
    'Answer with the entry only, no greeting and no quotation marks.',
  ].join(' ')
  const user = [
    `Day ${state.day}, ${Math.floor(state.hour)}:${String(Math.round((state.hour % 1) * 60)).padStart(2, '0')} in your yard.`,
    `What you did, in order: ${results.join(' | ') || 'nothing at all'}.`,
    state.thought ? `What you said out loud: "${state.thought}".` : '',
    state.intention
      ? `What you were in the middle of: "${state.intention.title}", step ${state.intention.step} of ${state.intention.of}.`
      : '',
    soul.memory.ongoing ? `What you were already in the middle of before this: ${soul.memory.ongoing}` : '',
    state.plan?.note ? `How the block ended: ${state.plan.note}` : '',
  ]
    .filter(Boolean)
    .join('\n')
  const call = await askNvidia(system, user, 'reply')
  soul.runs.tokensIn += call.tokens?.in ?? 0
  soul.runs.tokensOut += call.tokens?.out ?? 0
  if (!call.text) {
    console.log(`::warning::no journal prose came back (${call.error ?? 'quiet'}). His own words go in instead.`)
    return null
  }
  const text = call.text
    .replace(/^["''“]|["'”]$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (text.split(' ').length < 20) {
    console.log('::warning::the journal prose was too thin to keep. His own words go in instead.')
    return null
  }
  return text.slice(0, 600)
}

async function tick(): Promise<void> {
  // a missing key is a setup problem, not a quiet mind: say so and change nothing
  if (!process.env.NVIDIA_API_KEY?.trim()) {
    console.log(
      '::error::NVIDIA_API_KEY is not set. Add it in Settings > Secrets and variables > Actions, named exactly NVIDIA_API_KEY. Nothing was written.',
    )
    process.exit(1)
  }

  const state = read()
  const { soul, fresh } = loadSoul()

  // the lock: a cycle starts only when the last one has finished
  const last = state.lastTick ? Date.parse(state.lastTick) : 0
  const gap = now.getTime() - last
  const reset = Boolean(arg('reset', process.env.RESET ?? ''))
  if (!fresh && last && gap >= 0 && gap < 90_000 && !reset) {
    console.log(`a cycle finished ${Math.round(gap / 1000)} s ago. The last one has not settled; skipping this one.`)
    runLine('skip: the last cycle is still fresh')
    return
  }

  // the claim: two workers must never decide at the same time
  const claim = claimWorker(state, runId, now)
  if (!claim.ok && !reset) {
    console.log(`${claim.why}. Skipping this run.`)
    runLine(`skip: ${claim.why}`)
    return
  }
  state.worker = { run: runId, at: now.toISOString() }

  // what Corbin did on the page since the last block: read a line, said yes or
  // no, or asked for something himself. It reaches him in the first observation.
  const signals = await readSignals(state.signalsSeenId ?? 0)
  const heard = signals.length ? applySignals(state, signals) : []
  if (signals.length)
    console.log(`signals from the person: ${signals.length}${heard.length ? ` | ${heard.join(' | ')}` : ''}`)

  // what the person approved is built now, for real, before he starts
  const built = buildWishes(state, soul, now)
  const closed = closeAsks(state, soul, now)
  const grown = growPots(state, soul, now)
  const faded = upkeepObsessions(state, soul, now)
  const low = readLowDay(state, now)
  setLowDay(state, low)
  for (const line of [...built, ...closed, ...grown, ...faded]) {
    state.events = [...(state.events ?? []), { at: now.toISOString(), kind: 'worker' as const, text: line }].slice(-40)
  }
  if (built.length) console.log(`wishes built: ${built.join(' | ')}`)
  if (closed.length) console.log(`questions closed: ${closed.join(' | ')}`)
  if (grown.length) console.log(`pots: ${grown.join(' | ')}`)
  if (faded.length) console.log(`obsessions: ${faded.join(' | ')}`)
  if (liveObsessions(state, now).length) console.log(`on his mind for days: ${liveObsessions(state, now).map((o) => o.what).join(', ')}`)
  console.log(`thinking: ${thoughtLimitOf(state)}${low ? ` | low day: ${low.note}` : ''}`)

  console.log(
    `worker ${runId}: day ${state.day} ${Math.floor(state.hour)}:${String(
      Math.round((state.hour % 1) * 60),
    ).padStart(2, '0')}, charge ${Math.round(state.energy * 100)}, at ${state.place}, soul ${fresh ? 'new' : 'kept'}`,
  )

  const checkpoint = (): void => {
    state.worker = { run: runId, at: new Date().toISOString() }
    write(state)
    saveSoul(soul)
  }

  const out = await runBlock({
    state,
    soul,
    now,
    madeDir: madePath,
    blockSecs: BLOCK_SECS,
    budgetMs: BUDGET_MS,
    checkpoint,
    log: (line) => console.log(`  ${line}`),
  })

  // nothing was decided: his clock still moves, and the file says what happened
  if (out.decisions === 0) {
    const why = out.why
    const rested = applyRest(state, now, why)
    write(rested)
    soul.runs.failures += 1
    soul.runs.lastError = why
    logLine(soul, `nothing happened (${why})`)
    saveSoul(soul)
    runLine(`no decision: ${why}`)
    console.log(`::warning::${why}. The block is marked with the seconds it really has.`)
    return
  }

  const next = state
  const plan = next.plan
  const results = (next.decisions ?? []).slice(-out.decisions).map((d) => d.result)

  // ---- look at the picture -----------------------------------------------
  let art: Critique | null = null
  let artError: string | null = null
  const paintings = paintingsSince(next, plan?.startedAt ?? now.toISOString())
  const made = paintings[paintings.length - 1]
  if (made?.drawing) {
    try {
      const png = toPng(made.drawing)
      const pngPath = resolve(madePath, 'png', `${made.id}.png`)
      mkdirSync(dirname(pngPath), { recursive: true })
      writeFileSync(pngPath, png)
      console.log(`picture saved: public/made/png/${made.id}.png (${png.length} bytes)`)
      const subject = made.subject ?? state.intention?.title ?? 'the yard'
      const seen = await critique(png, made.title, subject, soul.art.rules.map((r) => r.text))
      art = seen.note
      artError = seen.error
      soul.runs.tokensIn += seen.tokens.in
      soul.runs.tokensOut += seen.tokens.out
      if (art) {
        console.log(`critic: ${art.verdict}. works "${art.works}" weak "${art.weak}" next "${art.next}"`)
        const entry = (next as StateWithMade).made?.find((m) => m.id === made.id)
        if (entry) {
          entry.day = next.day
          entry.subject = art.subject
          entry.note = { works: art.works, weak: art.weak, next: art.next, verdict: art.verdict }
        }
      }
    } catch (err) {
      artError = err instanceof Error ? err.message : String(err)
      console.log(`::warning::could not look at the picture: ${artError}`)
    }
  }

  // ---- the verdict, and the next attempt ---------------------------------
  const facts = {
    goal: plan?.goal ?? 'a block',
    acts: (plan?.acts ?? []).map((a) => ({ at: a.at, do: a.do })),
    madeKind: made ? 'painting' : (next.decisions ?? []).some((d) => d.action === 'page') ? 'page' : 'a few acts',
    madeTitle: made?.title ?? results[results.length - 1] ?? 'nothing finished',
    subject: art?.subject ?? (made ? (made.subject ?? 'what he saw') : ''),
    art,
    artError,
    hour: next.hour,
    felt: (next.feelings ?? {}) as Record<string, number>,
    obsessions: liveObsessions(next, now).map((o) => `"${o.what}" (until ${o.until.slice(0, 10)})`),
  }
  const prompt = judgePrompt(soul, facts)
  // deep reflection goes to Ultra, and only when enough has happened
  const deep = reflectionDue(soul) || (thoughtLimitOf(next) === 'deep' && soul.memory.linesSinceReflect >= 3)
  const verdictCall = await askNvidia(prompt.system, prompt.user, deep ? 'big' : 'decision')
  soul.runs.tokensIn += verdictCall.tokens?.in ?? 0
  soul.runs.tokensOut += verdictCall.tokens?.out ?? 0
  const judgement = parseJudgement(verdictCall.text)

  if (judgement) {
    applyJudgement(next, soul, judgement, now, art)
    console.log(`judged: ${judgement.verdict} (${deep ? 'ultra' : (verdictCall.model ?? 'a model')}). ${judgement.look}`)
    if (judgement.unhappy) console.log(`unhappy: ${judgement.unhappy}`)
    console.log(`next attempt: ${judgement.next}`)
    soul.runs.lastError = null
  } else {
    // no verdict is a failure of this run, and it is counted, not filled in
    soul.runs.failures += 1
    soul.runs.lastError = verdictCall.error ?? 'no verdict'
    console.log('::warning::no verdict came back. The block stands, the judgement does not.')
  }

  // ---- his journal, in prose, once per block -----------------------------
  if (out.decisions >= 2) {
    const prose = await journalWords(next, soul, results)
    type Entry = { at: string; day: number; block: string; text: string; source?: 'glm' | 'own' }
    const write = (text: string, source: 'glm' | 'own'): void => {
      const entry: Entry = { at: new Date().toISOString(), day: next.day, block: plan?.goal ?? 'a block', text, source }
      next.journal = [...(next.journal ?? []), entry].slice(-24)
    }
    const lastProse = [...(next.journal ?? [])]
      .reverse()
      .find((j) => (j.text ?? '').split(/\s+/).filter(Boolean).length >= 20)
    const own = [...(next.decisions ?? [])].reverse().find((d) => d.think || d.say)
    const entry = entryFor({
      prose,
      own: own ? own.think || own.say : null,
      lastProse: lastProse?.text ?? null,
      say: next.thought ?? '',
    })
    if (entry) {
      write(entry.text, entry.source)
      console.log(`journal (${entry.source}): ${entry.text.slice(0, 140)}${entry.note ? ` [${entry.note}]` : ''}`)
    } else console.log('journal: no prose and no words of his, so nothing is written.')
  }

  // a dire need: one email a day at most, and only when he marks it dire
  const dire = (next.requests ?? []).filter(
    (r) => r.dire && (r.answer ?? 'open') === 'open' && Date.parse(r.at) >= Date.parse(plan?.startedAt ?? now.toISOString()),
  )
  if (dire.length) {
    const lastMail = next.lastDireMail ? Date.parse(next.lastDireMail) : 0
    if (now.getTime() - lastMail > 20 * 3_600_000 && mailReady()) {
      const ask = dire[dire.length - 1]
      const sent = await sendMail('Rivet needs something', `${ask.text}\n\nDay ${next.day}, ${Math.floor(next.hour)}:00. He asked for this himself on his own page.`)
      if (sent.ok) {
        next.lastDireMail = now.toISOString()
        ask.note = 'he emailed you about this'
        console.log(`dire need emailed: ${ask.text}`)
      }
    } else {
      console.log('a dire request came, but one email went out in the last day. Not sending another.')
    }
  }

  // a short copy of him in the file the page reads, so the observer view is real
  ;(next as unknown as { soul?: unknown }).soul = {
    identity: soul.identity,
    interests: soul.interests,
    drives: soul.drives,
    memory: { ongoing: soul.memory.ongoing, kept: soul.memory.kept, log: soul.memory.log.slice(-8) },
    art: { noticed: soul.art.noticed, painted: soul.art.painted, notes: soul.art.notes },
    runs: soul.runs,
    next: soul.next,
  }
  next.worker = null
  next.lastTick = new Date().toISOString()
  write(next)
  saveSoul(soul)

  // ---- the numbers --------------------------------------------------------
  console.log(`block: "${plan?.goal}" (${plan?.outcome}), ${out.decisions} decisions, ${out.covered} of ${BLOCK_SECS} seconds`)
  for (const act of plan?.acts ?? []) console.log(`  ${String(act.secs).padStart(3)}s  ${act.at}  "${act.do}"`)
  console.log(`stopped because: ${out.why}`)
  console.log(`model last answered: ${soul.runs.lastModel ?? 'none'} (${soul.runs.tokensIn + soul.runs.tokensOut} tokens so far)`)
  console.log(`think: ${next.thought}`)
  console.log(`made so far: ${((next as StateWithMade).made ?? []).length}`)
  console.log(`runs: ${soul.runs.cycles} decisions all told, ${soul.runs.failures} failures`)
  console.log(`soul written: ${SOUL_PATH}`)

  runLine(
    `block ${plan?.goal}: ${out.decisions} decisions, ${out.covered}s, verdict ${judgement?.verdict ?? 'none'}, ` +
      `${soul.runs.tokensIn + soul.runs.tokensOut} tokens, ${soul.runs.failures} failures`,
  )
}

async function reply(): Promise<void> {
  const state = read()
  const message = (
    arg('message', process.env.MESSAGE ?? '') ||
    (process.env.MESSAGE_FILE ? readFileSync(process.env.MESSAGE_FILE, 'utf8') : '')
  ).trim()

  if (!message) {
    console.log('::warning::no message to answer. Nothing written.')
    return
  }

  const prompt = replyPrompt(state, message)
  const call = await askNvidia(prompt.system, prompt.user, 'reply')
  const answer = call.text ? cleanReply(call.text) : null
  const next = applyReply(state, message, answer, now)
  write(next)

  const outFile = arg('out', process.env.REPLY_OUT ?? '')
  if (outFile) {
    mkdirSync(dirname(resolve(outFile)), { recursive: true })
    writeFileSync(resolve(outFile), `${answer ?? ''}\n`, 'utf8')
  }

  console.log(answer ? `answered: ${answer}` : `no answer (${call.error ?? 'quiet'}). He rested.`)
}

if (mode === 'reply') {
  await reply()
} else {
  await tick()
}

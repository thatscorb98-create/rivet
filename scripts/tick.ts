/**
 * The tick, or an answer.
 *
 *   tick  : read him -> plan five minutes -> make -> look at the picture ->
 *           judge -> save his state and his soul
 *   reply : the owner wrote something -> one call -> save the answer
 *
 * One cycle has six steps, in this order: mood, goal, make, look, verdict, and
 * the next attempt, which is carried in `soul.next`. The verdict is the only
 * thing that may change his character, his rules, his skills or his memory.
 *
 * Run:  npx tsx scripts/tick.ts --mode tick
 *       npx tsx scripts/tick.ts --mode reply --message "morning"
 */

import { readFileSync, writeFileSync, mkdirSync, appendFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { CreatureState } from '../shared/types'
import type { Made } from '../shared/zoo'
import { THINGS } from '../shared/yard'
import { driveLine, logLine, pullToward, type Soul } from '../shared/soul'
import { askNvidia } from './mind/model'
import { pageHtml, readRich, slugOf, systemPrompt, whatISee } from './mind/brief'
import { applyRest, applyRich } from './mind/step'
import { applyReply } from './mind/apply'
import { cleanReply, replyPrompt } from './mind/prompt'
import { loadSoul, saveSoul, SOUL_PATH } from './mind/soul'
import { critique, toPng, type Critique } from './mind/art'
import { applyJudgement, judgePrompt, parseJudgement } from './mind/judge'
import { applySignals, readSignals } from './signals'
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

const read = (): CreatureState => JSON.parse(readFileSync(statePath, 'utf8')) as CreatureState
const write = (state: CreatureState): void => {
  mkdirSync(dirname(statePath), { recursive: true })
  writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
}

const words = (n: number): string => (n === 1 ? 'word' : 'words')

/** One line per cycle, so a restart leaves a trace and the 24 hour test can be counted. */
const runLine = (text: string): void => {
  try {
    mkdirSync(dirname(logPath), { recursive: true })
    appendFileSync(logPath, `${now.toISOString()} ${text.replace(/\s+/g, ' ').slice(0, 400)}\n`, 'utf8')
  } catch {
    // a log that cannot be written must not stop the cycle
  }
}

/** What he can see, what he has not painted, his rules and the notes on his pictures. */
function feed(soul: Soul): string {
  const painted = new Set(soul.art.painted.map((p) => p.toLowerCase()))
  const noticed = THINGS.filter((t) => !painted.has(t.name.toLowerCase())).slice(0, 8)
  soul.art.noticed = noticed.map((t) => t.name)
  return [
    `Things in the yard: ${THINGS.map((t) => t.name).join(', ')}.`,
    noticed.length
      ? `You have noticed and not painted yet: ${noticed.map((t) => `${t.name} (${t.note})`).join('; ')}.`
      : 'You have painted everything you know in the yard. Look again, closer.',
    `Your drawing rules, which you may change: ${soul.art.rules.map((r) => r.text).join(' ')}`,
    soul.art.notes.length
      ? `What an older painter said of your last pictures: ${soul.art.notes
          .slice(-3)
          .map((n) => `"${n.subject}" works: ${n.works} Weak: ${n.weak} Change next: ${n.next} (${n.verdict})`)
          .join(' | ')}`
      : '',
    `Your skills: ${soul.skills.map((s) => `${s.id} (used ${s.uses}, won ${s.wins}, failed ${s.fails})`).join(', ')}.`,
    `Drives: ${driveLine(soul.drives)} The spot they point at: ${pullToward(soul.drives)}.`,
    soul.memory.ongoing ? `You are in the middle of: ${soul.memory.ongoing}` : '',
    soul.next ? `You meant to try next: ${soul.next}` : '',
  ]
    .filter(Boolean)
    .join('\n')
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

  // what Corbin did on the page since the last block: read a line, said yes or
  // no, or asked for something himself. It reaches him in this block's prompt.
  const signals = await readSignals(state.signalsSeenId ?? 0)
  const heard = signals.length ? applySignals(state, signals) : []
  if (signals.length) console.log(`signals from the person: ${signals.length}${heard.length ? ` | ${heard.join(' | ')}` : ''}`)

  // the lock: a cycle starts only when the last one has finished
  const last = state.lastTick ? Date.parse(state.lastTick) : 0
  const gap = now.getTime() - last
  const reset = Boolean(arg('reset', process.env.RESET ?? ''))
  if (!fresh && last && gap >= 0 && gap < 90_000 && !reset) {
    console.log(`a cycle finished ${Math.round(gap / 1000)} s ago. The last one has not settled; skipping this one.`)
    runLine('skip: the last cycle is still fresh')
    return
  }

  console.log(
    `cycle ${soul.runs.cycles + 1}: day ${state.day} ${Math.floor(state.hour)}:${String(
      Math.round((state.hour % 1) * 60),
    ).padStart(2, '0')}, charge ${Math.round(state.energy * 100)}, at ${state.place}, soul ${fresh ? 'new' : 'kept'}`,
  )

  const ask = `${whatISee(state, now.getTime())}\n\n${feed(soul)}`
  let call = await askNvidia(systemPrompt(), ask, 'decision')
  let rich = call.text ? readRich(call.text) : null
  soul.runs.cycles += 1
  soul.runs.tokensIn += call.tokens?.in ?? 0
  soul.runs.tokensOut += call.tokens?.out ?? 0
  soul.runs.lastModel = call.model

  // a thin or cut-off answer is asked for once more, not thrown away in silence
  if (!rich) {
    console.log('the answer was thin or cut short. Asking once more, with the rules again.')
    call = await askNvidia(
      systemPrompt(),
      `${ask}\n\nYour last answer was cut off or too thin to use. Answer again, complete JSON only. Keep the drawing to exactly 8 shapes so it fits, and finish the JSON.`,
      'decision',
    )
    rich = call.text ? readRich(call.text) : null
    soul.runs.tokensIn += call.tokens?.in ?? 0
    soul.runs.tokensOut += call.tokens?.out ?? 0
    if (call.model) soul.runs.lastModel = call.model
  }

  if (!rich) {
    const why = call.text ? 'the answer was too thin to use' : (call.error ?? 'no words')
    console.log(`::warning::${why}. The block he is in stays.`)
    if (call.text) console.log(`answer head: ${call.text.slice(0, 900).replace(/\s+/g, ' ')}`)
    const rested = applyRest(state, now, why)
    write(rested)
    soul.runs.failures += 1
    soul.runs.lastError = why
    // nothing happened, so the log says nothing happened. No line is invented.
    logLine(soul, `cycle ${soul.runs.cycles}: nothing happened (${why})`)
    saveSoul(soul)
    runLine(`cycle ${soul.runs.cycles} failed: ${why} (${soul.runs.tokensIn + soul.runs.tokensOut} tokens so far)`)
    return
  }

  // the proof that not one second of the block is empty
  const clock = (from: number, secs: number) => {
    const t = new Date(from + secs * 1000)
    return `${String(t.getUTCHours()).padStart(2, '0')}:${String(t.getUTCMinutes()).padStart(2, '0')}`
  }
  if (rich.acts.length) {
    const start = now.getTime()
    let at = 0
    console.log('block, second by second:')
    for (const a of rich.acts) {
      console.log(
        `  ${String(at).padStart(3)}s-${String(at + a.secs).padStart(3)}s ${clock(start, at)} ${a.at} ${a.anim} ${a.tool ? `[${a.tool}] ` : ''}${a.do} (faces ${a.look})`,
      )
      at += a.secs
    }
    console.log(`  total ${at}s. task "${rich.task.title}", ${rich.task.minutes} min, step ${rich.task.step} of ${rich.task.of}`)
  }

  const { state: next, made, page } = applyRich(state, rich, now)

  // a dire need: one email a day at most, and only when he marks it dire
  if (rich.request?.dire) {
    const last = state.lastDireMail ? Date.parse(state.lastDireMail) : 0
    if (now.getTime() - last > 20 * 3_600_000 && mailReady()) {
      const sent = await sendMail(
        'Rivet needs something',
        `${rich.request.text}\n\nWhy: ${rich.think}\n\nDay ${next.day}, ${Math.floor(next.hour)}:00. He asked for this himself on his own page.`,
      )
      if (sent.ok) {
        next.lastDireMail = now.toISOString()
        const ask = (next.requests ?? []).find((r) => r.text === rich.request?.text)
        if (ask) ask.note = 'he emailed you about this'
        console.log(`dire need emailed: ${rich.request.text}`)
      }
    } else {
      console.log('a dire request came, but one email went out in the last day. Not sending another.')
    }
  }

  // his page is a real file in the site, so the person can open it
  if (page) {
    const slug = slugOf(page.title, now)
    const file = resolve(madePath, slug, 'index.html')
    const when = `day ${next.day}, ${Math.floor(next.hour)}:${String(Math.round((next.hour % 1) * 60)).padStart(2, '0')}`
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, pageHtml(page.title, page.text, when), 'utf8')
    const entry = (next as { made?: { id: string; href?: string }[] }).made?.find((m) => m.id === made.id)
    if (entry) entry.href = `made/${slug}/index.html`
    console.log(`page written: public/made/${slug}/index.html`)
  }

  // ---- look at the picture -----------------------------------------------

  let art: Critique | null = null
  let artError: string | null = null
  if (made.kind === 'painting' && made.drawing) {
    const subject = soul.art.noticed[0] ?? ORIGIN()
    try {
      const png = toPng(made.drawing)
      const pngPath = resolve(madePath, 'png', `${made.id}.png`)
      mkdirSync(dirname(pngPath), { recursive: true })
      writeFileSync(pngPath, png)
      console.log(`picture saved: public/made/png/${made.id}.png (${png.length} bytes)`)
      const seen = await critique(png, made.title, subject, soul.art.rules.map((r) => r.text))
      art = seen.note
      artError = seen.error
      soul.runs.tokensIn += seen.tokens.in
      soul.runs.tokensOut += seen.tokens.out
      if (art) {
        console.log(`critic: ${art.verdict}. works "${art.works}" weak "${art.weak}" next "${art.next}"`)
        const entry = ((next as { made?: Made[] }).made ?? []).find((m) => m.id === made.id)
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
    goal: rich.title,
    acts: (next.plan?.acts ?? []).map((a) => ({ at: a.at, do: a.do })),
    madeKind: made.kind,
    madeTitle: made.title,
    subject: art?.subject ?? (made.kind === 'painting' ? 'what he saw in the yard' : ''),
    art,
    artError,
    hour: next.hour,
    felt: (next.feelings ?? {}) as Record<string, number>,
  }
  const prompt = judgePrompt(soul, facts)
  const verdictCall = await askNvidia(prompt.system, prompt.user, 'decision')
  soul.runs.tokensIn += verdictCall.tokens?.in ?? 0
  soul.runs.tokensOut += verdictCall.tokens?.out ?? 0
  const judgement = parseJudgement(verdictCall.text)

  if (judgement) {
    applyJudgement(next, soul, judgement, now, art)
    console.log(`judged: ${judgement.verdict}. ${judgement.look}`)
    if (judgement.unhappy) console.log(`unhappy: ${judgement.unhappy}`)
    console.log(`next attempt: ${judgement.next}`)
  } else {
    // no verdict is a failure of this cycle, and it is counted, not filled in
    soul.runs.failures += 1
    soul.runs.lastError = verdictCall.error ?? 'no verdict'
    if (next.plan) next.plan.outcome = 'done'
    logLine(soul, `cycle ${soul.runs.cycles}: made "${made.title}", no verdict came back`)
    console.log('::warning::no verdict came back. The picture stands, the judgement does not.')
  }

  soul.runs.lastError = null
  soul.runs.lastCycleAt = now.toISOString()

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
  write(next)
  saveSoul(soul)

  // ---- the numbers --------------------------------------------------------

  const plan = next.plan
  console.log(`model answered: ${call.model ?? 'a model'} (${call.ms} ms)`)
  console.log(`block now: "${plan?.goal}" (${plan?.outcome}), ${next.plan?.acts?.length ?? 0} acts`)
  for (const act of plan?.acts ?? []) console.log(`  ${act.secs}s  ${act.at}  "${act.do}"`)
  console.log(`think: ${next.thought}`)
  console.log(
    made.kind === 'painting'
      ? `made a painting "${made.title}" with ${made.drawing?.shapes.length ?? 0} shapes`
      : made.kind === 'page'
        ? `made a page "${made.title}" with ${(made.text ?? '').split(/\s+/).length} ${words((made.text ?? '').split(/\s+/).length)}`
        : `wrote a thought "${made.title}": ${made.text}`,
  )
  console.log(`made so far: ${((next as { made?: unknown[] }).made ?? []).length}`)
  console.log(
    `runs: ${soul.runs.cycles} cycles, ${soul.runs.failures} failures, ${soul.runs.tokensIn + soul.runs.tokensOut} tokens`,
  )
  console.log(`soul written: ${SOUL_PATH}`)

  runLine(
    `cycle ${soul.runs.cycles}: ${made.kind} "${made.title}" verdict ${judgement?.verdict ?? 'none'}, ` +
      `${soul.runs.tokensIn + soul.runs.tokensOut} tokens, ${soul.runs.failures} failures`,
  )
}

/** The thing nearest the easel, when he has painted everything he knows. */
function ORIGIN(): string {
  return THINGS[0]?.name ?? 'the yard'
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

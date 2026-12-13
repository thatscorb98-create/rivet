/**
 * The tick, or an answer.
 *
 *   tick  : read his file -> ask once -> put a rich five minutes in it -> save
 *   reply : the owner wrote something -> one call -> save the answer
 *
 * One call per tick asks for the whole block: three to five acts round the
 * yard, a thought, a line out loud, and one thing he makes and keeps. If the
 * answer is thin, the block he is in stays and the log says so. He never
 * sleeps and charge never stops him.
 *
 * Run:  npx tsx scripts/tick.ts --mode tick
 *       npx tsx scripts/tick.ts --mode reply --message "morning"
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { CreatureState } from '../shared/types'
import { askNvidia } from './mind/model'
import { pageHtml, readRich, slugOf, systemPrompt, whatISee } from './mind/brief'
import { applyRest, applyRich } from './mind/step'
import { applyReply } from './mind/apply'
import { cleanReply, replyPrompt } from './mind/prompt'

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

const mode = arg('mode', process.env.MODE ?? 'tick')
const statePath = resolve(arg('state', process.env.STATE_PATH ?? 'state/creature.json'))
const madePath = resolve(arg('made', process.env.MADE_PATH ?? 'public/made'))
const now = new Date(process.env.NOW ? process.env.NOW : Date.now())

const read = (): CreatureState => JSON.parse(readFileSync(statePath, 'utf8')) as CreatureState
const write = (state: CreatureState): void => {
  mkdirSync(dirname(statePath), { recursive: true })
  writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
}

const words = (n: number): string => (n === 1 ? 'word' : 'words')

async function tick(): Promise<void> {
  // a missing key is a setup problem, not a quiet mind: say so and change nothing
  if (!process.env.NVIDIA_API_KEY?.trim()) {
    console.log(
      '::error::NVIDIA_API_KEY is not set. Add it in Settings > Secrets and variables > Actions, named exactly NVIDIA_API_KEY. Nothing was written.',
    )
    process.exit(1)
  }

  const state = read()
  console.log(
    `tick ${(state.ticks ?? 0) + 1}: day ${state.day} ${Math.floor(state.hour)}:${String(
      Math.round((state.hour % 1) * 60),
    ).padStart(2, '0')}, charge ${Math.round(state.energy * 100)}, at ${state.place}`,
  )
  if (state.plan) {
    console.log(`block before: "${state.plan.goal}" (${state.plan.outcome}), ends ${state.plan.endsAt}`)
  }

  const call = await askNvidia(systemPrompt(), whatISee(state, now.getTime()), 'decision')
  const rich = call.text ? readRich(call.text) : null

  if (!rich) {
    const why = call.text ? 'the answer was too thin to use' : (call.error ?? 'no words')
    console.log(`::warning::${why}. The block he is in stays.`)
    if (call.text) console.log(`answer head: ${call.text.slice(0, 900).replace(/\s+/g, ' ')}`)
    write(applyRest(state, now, why))
    console.log('rested on the old block. Nothing was made up.')
    return
  }

  const { state: next, made, page } = applyRich(state, rich, now)

  // his page is a real file in the site, so the person can open it
  if (page) {
    const slug = slugOf(page.title, now)
    const file = resolve(madePath, slug, 'index.html')
    const when = `day ${next.day}, ${Math.floor(next.hour)}:${String(
      Math.round((next.hour % 1) * 60),
    ).padStart(2, '0')}`
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, pageHtml(page.title, page.text, when), 'utf8')
    const entry = (next as { made?: { id: string; href?: string }[] }).made?.find((m) => m.id === made.id)
    if (entry) entry.href = `made/${slug}/index.html`
    console.log(`page written: public/made/${slug}/index.html`)
  }

  write(next)

  const plan = next.plan
  console.log(`model answered: ${call.model ?? 'a model'} (${call.ms} ms)`)
  console.log(`block now: "${plan?.goal}" (${plan?.outcome}), ${next.plan?.acts?.length ?? 0} acts`)
  for (const act of plan?.acts ?? []) {
    const spot = act.at
    console.log(`  ${act.secs}s  ${spot}  "${act.do}"${act.tool ? ` (${act.tool})` : ''}`)
  }
  console.log(`think: ${next.thought}`)
  const thing = rich.make
  console.log(
    thing.kind === 'painting'
      ? `made a painting "${thing.title}" with ${thing.drawing.shapes.length} shapes`
      : thing.kind === 'page'
        ? `made a page "${thing.title}" with ${thing.text.split(/\s+/).length} ${words(thing.text.split(/\s+/).length)}`
        : `wrote a thought "${thing.title}": ${thing.text}`,
  )
  const feelings = (next.feelings ?? {}) as Record<string, number>
  console.log(
    `feelings: ${Object.entries(feelings)
      .map(([k, v]) => `${k} ${Math.round(v * 100)}`)
      .join(', ')}`,
  )
  console.log(`made so far: ${((next as { made?: unknown[] }).made ?? []).length}`)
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

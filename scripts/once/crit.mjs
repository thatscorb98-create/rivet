import { readFileSync, writeFileSync } from 'node:fs'

// ---- art.ts: short answer, big budget, one retry bigger -------------------
let art = readFileSync('scripts/mind/art.ts', 'utf8')
const cut = art.indexOf('export async function critique(')
if (cut < 0) throw new Error('critique not found')
const head = art.slice(0, cut)
const tail = `export async function critique(
  png: Buffer,
  title: string,
  subject: string,
  rules: string[],
  shapes: number,
): Promise<{ note: Critique | null; error: string | null; tokens: { in: number; out: number }; ms: number }> {
  const key = process.env.NVIDIA_API_KEY?.trim()
  const started = Date.now()
  if (!key) return { note: null, error: 'no key', tokens: { in: 0, out: 0 }, ms: 0 }

  const system = [
    'You look at a friend\'s painting and say what you see, plainly and briefly.',
    'Answer in JSON only, with a few words in each field, never a sentence more than needed:',
    '{"works":"what works, at most 12 words","weak":"the weakest thing, at most 12 words",',
    '"next":"one change for next time, at most 12 words","verdict":"good|mixed|failed","feeling":"at most 6 words"}',
  ].join(' ')

  const user = [
    `The picture is called "${title}". It is made of ${shapes} flat shapes on a canvas.`,
    subject ? `He painted: ${subject}.` : '',
    shapes <= 4 ? 'It is only a few shapes. Say so if it looks thin.' : '',
    rules.length ? `His rules: ${rules.slice(0, 5).join('; ')}.` : '',
    'What works, what is weak, one change next time?',
  ]
    .filter(Boolean)
    .join('\n')

  const ask = async (budget: number) => {
    const body = {
      model: MODEL_VISION,
      messages: [
        { role: 'system', content: system },
        {
          role: 'user',
          content: [
            { type: 'text', text: user },
            { type: 'image_url', image_url: { url: \`data:image/png;base64,\${png.toString('base64')}\` } },
          ],
        },
      ],
      temperature: 0.5,
      max_tokens: budget,
      stream: false,
    }
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: \`Bearer \${key}\` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    })
    if (!res.ok) {
      console.log(\`::warning::\${MODEL_VISION} answered \${res.status} on the picture.\`)
      return { text: '', finish: 'http ' + res.status, tokens: { in: 0, out: 0 } }
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string | null }; finish_reason?: string }[]
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
    }
    const tokens = {
      in: Number(data.usage?.prompt_tokens ?? 0),
      out: Number(data.usage?.completion_tokens ?? 0),
    }
    console.log(
      \`tokens: \${MODEL_VISION} in \${tokens.in}, out \${tokens.out}, room \${budget}, finish \${data.choices?.[0]?.finish_reason ?? '?'}\`,
    )
    return { text: data.choices?.[0]?.message?.content ?? '', finish: data.choices?.[0]?.finish_reason ?? '?', tokens }
  }

  let tokensIn = 0
  let tokensOut = 0
  let lastError = 'empty answer'

  // one look at 1600, and if that comes back with no words, one more at 3000
  for (const budget of [1600, 3000]) {
    let answer: { text: string; finish: string; tokens: { in: number; out: number } }
    try {
      answer = await ask(budget)
    } catch (err) {
      lastError = err instanceof Error ? err.message.slice(0, 120) : String(err)
      console.log(\`::warning::the picture call failed at \${budget}: \${lastError}\`)
      continue
    }
    tokensIn += answer.tokens.in
    tokensOut += answer.tokens.out
    const json = takeJson(answer.text)
    if (json) {
      const verdict = VERDICT.includes(json.verdict as Verdict) ? (json.verdict as Verdict) : 'mixed'
      const note: Critique = {
        works: str(json.works, 'nothing holds it together yet'),
        weak: str(json.weak, 'it is still thin'),
        next: str(json.next, 'try one bigger shape first'),
        verdict,
        feeling: str(json.feeling, 'I am not sure how I feel about it'),
        subject,
      }
      return { note, error: null, tokens: { in: tokensIn, out: tokensOut }, ms: Date.now() - started }
    }
    lastError = answer.text ? 'not json' : 'empty answer'
    console.log(
      \`::warning::no look at \${budget} tokens (\${lastError}, finish \${answer.finish}). \${budget === 1600 ? 'Trying once more, bigger.' : 'No note is written.'}\`,
    )
  }

  return { note: null, error: lastError, tokens: { in: tokensIn, out: tokensOut }, ms: Date.now() - started }
}
`
writeFileSync('scripts/mind/art.ts', head + tail, 'utf8')
console.log('art.ts: critique replaced')

// ---- tick.ts: pass the shape count ---------------------------------------
let tick = readFileSync('scripts/tick.ts', 'utf8')
const from = 'await critique(png, made.title, subject, soul.art.rules.map((r) => r.text))'
const to = 'await critique(png, made.title, subject, soul.art.rules.map((r) => r.text), made.drawing.shapes.length)'
if (!tick.includes(to)) {
  if (!tick.includes(from)) throw new Error('critique call not found')
  tick = tick.replace(from, to)
}
// and keep the shape count in the log, so a thin piece is obvious
if (!tick.includes('shapes in the picture')) {
  tick = tick.replace(
    'const seen = await critique(',
    'console.log(`picture has ${made.drawing.shapes.length} shapes in the picture`)\n      const seen = await critique(',
  )
}
writeFileSync('scripts/tick.ts', tick, 'utf8')
console.log('tick.ts: shapes passed')

// ---- enclosure.ts: read state/soul.json for the observer panel -----------
let enc = readFileSync('src/enclosure.ts', 'utf8')
if (!enc.includes('SOUL_URL')) {
  const stateLine = "const STATE_URL = 'https://raw.githubusercontent.com/thatscorb98-create/rivet/main/state/creature.json'"
  if (!enc.includes(stateLine)) throw new Error('STATE_URL not found')
  enc = enc.replace(
    stateLine,
    stateLine +
      "\n/** His soul is its own small file, next to the creature file. */\nconst SOUL_URL = STATE_URL.replace('creature.json', 'soul.json')",
  )
  const ret = '    return (await res.json()) as Live'
  if (!enc.includes(ret)) throw new Error('return line not found')
  enc = enc.replace(
    ret,
    "    const live = (await res.json()) as Live\n" +
      "    if (!live.soul) {\n" +
      "      try {\n" +
      "        const sres = await fetch(`${SOUL_URL}?t=${Date.now()}`, { cache: 'no-store' })\n" +
      "        if (sres.ok) live.soul = (await sres.json()) as Soul\n" +
      "      } catch {\n" +
      "        // no soul file yet is not a broken page\n" +
      "      }\n" +
      "    }\n" +
      "    return live",
  )
  writeFileSync('src/enclosure.ts', enc, 'utf8')
  console.log('enclosure.ts: soul read')
}

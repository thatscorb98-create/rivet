/**
 * A stand-in for NVIDIA's endpoint, for local tests only.
 * It answers in the same shape as the real models, so the loop can be run
 * without a key and without spending a token. Never used by the page or the
 * workflows.
 *
 *   node scripts/fake-model.mjs
 *   NVIDIA_API_URL=http://127.0.0.1:8787/v1/chat/completions NVIDIA_API_KEY=test \
 *     npx tsx scripts/tick.ts --mode tick --state tmp/state.json --made tmp/made
 *
 * Knobs, for the tests in scripts/selftest.ts:
 *   FAKE_QUIET=1     every call answers 503
 *   FAKE_SLOW_MS=90000  every call sleeps before answering (a slow model)
 *   FAKE_BAD_JSON=1  decisions answer words that are not JSON
 *   FAKE_ONE=walk    only ever choose the action named, when it is on offer
 */
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'

const MODELS = [
  'nvidia/nemotron-3.5-lightning-30b-a3b',
  'poolside/laguna-xs-2.1',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
  'z-ai/glm-5.3-flash',
  'nvidia/nemotron-3.5-super-vl-120b-a12b',
  'nvidia/nemotron-3-ultra-550b-a55b',
]

const LINES = [
  'The light came round the fence while I was not looking.',
  'I put the blue down where the water goes and it stayed there.',
  'Nobody came along the path today and the grass is still bent.',
  'The seat is colder than the air and I do not mind it.',
  'I wrote one line and then the pencil went blunt on me.',
  'The board has three lines on it and two of them are mine.',
  'The house makes a noise in the afternoon that I cannot place.',
]

const QUESTIONS = [
  'what makes the water go flat before rain',
  'why the fence leans at that one post',
  'whether the light at dusk is the same colour as the lamp',
]

const ASK_QUESTIONS = [
  'what makes the water go flat before rain?',
  'why does the fence lean at that one post?',
]

const THINGS_WORDS = [
  'the water went flat and held the sky',
  'the reeds leaned one way and the air went the other',
  'the old bench kept the heat longer than the stone did',
]

let count = 0

/** The available actions, read out of the observation the worker sent. */
function offeredActions(user) {
  const out = []
  const block = user.split('YOU CAN, right now:')[1]?.split('YOU CANNOT')[0] ?? ''
  // The observation joins its lines with newlines, but a line that carries its
  // own newlines (the offer list) is flattened to spaces. Read both shapes.
  const re = /(?:^|\s)-\s+([a-z]+):\s+(.+?)(?=\s+-\s+[a-z]+:\s|$)/g
  let m
  while ((m = re.exec(block))) out.push({ name: m[1], line: m[2].trim() })
  return out
}

/** how many decisions this server has handed out, for the pace hook */
let acts = 0

function pick(list) {
  return list[count++ % list.length]
}

function makeDecision(user) {
  acts += 1
  const can = offeredActions(user)
  if (!can.length) return null
  const only = process.env.FAKE_ONE
  const workOrder = ['paint', 'examine', 'write', 'plant', 'water', 'page', 'use', 'ponder', 'wonder', 'sun', 'pin']
  const quietOrder = ['look', 'sit', 'think', 'walk', 'ask']
  const pool = only ? can.filter((c) => c.name === only) : can
  let choice = (pool.length ? pool : can)[count % (pool.length ? pool.length : can.length)]
  if (!only) {
    const paint = can.find((c) => c.name === 'paint')
    if (paint) {
      choice = paint
    } else {
      const work = workOrder.filter((name) => can.some((c) => c.name === name))
      if (work.length) {
        const name = work[acts % work.length]
        choice = can.find((c) => c.name === name) ?? choice
      } else {
        for (const name of quietOrder) {
          const found = can.find((c) => c.name === name)
          if (found) {
            choice = found
            break
          }
        }
      }
    }
  }
  const name = choice.name
  const params = {}

  if (name === 'walk') {
    const m = choice.line.match(/^walk to (.+?) \(/)
    params.to = m ? m[1] : 'the middle of the yard'
  } else if (name === 'paint') {
    const m = user.match(/Subjects for a picture: ([a-z]+)/)
    params.subject = m ? m[1] : 'pond'
    params.title = `${params.subject} at ${count % 2 ? 'dusk' : 'noon'}`
  } else if (name === 'look') {
    const m = choice.line.match(/in "at": ([^,]+)/)
    params.at = m ? m[1] : 'the house'
  } else if (name === 'write') {
    params.words = `I stood here and noticed ${pick(THINGS_WORDS)}. I put it down before I lost it.`
  } else if (name === 'page') {
    params.title = 'what the yard did'
    params.words =
      'I am not sure what today was for. I walked to the desk and the paper was cold and the pencil was where I left it. ' +
      'I wrote the thing down anyway. The water went flat later and held the sky, and I was already sitting down by then, so I watched it instead of working.'
  } else if (name === 'pin') {
    params.words = `${pick(LINES)} I am leaving that up where he can see it.`
  } else if (name === 'ask') {
    params.words = 'a second blue crayon when the first one is gone'
    params.kind = 'thing'
    params.question = pick(ASK_QUESTIONS)
  } else if (name === 'think') {
    params.question = pick(QUESTIONS)
  } else if (name === 'plant') {
    params.seed = 'a broad bean'
  } else if (name === 'water') {
    params.what = 'the pot'
  } else if (name === 'use') {
    const m = choice.line.match(/in "what": ([^,\n]+)/)
    params.what = m ? m[1].trim() : 'the railway'
  }

  return {
    consider: `I keep coming back to ${pick(THINGS_WORDS)}.`,
    notice: `${pick(LINES)}`,
    interest: `whether the yard looks different from the seat`,
    action: { name, params },
    doing: name === 'paint' ? `blocking the ${params.subject} in with the flat of the crayon` : `going about it slowly, the way I do`,
    because: `it is what I want to do with this bit of light`,
    narration: `${pick(LINES)}`,
    think: `${pick(LINES)}`,
    next_intention: pick(THINGS_WORDS),
    intention: count === 1 ? 'change' : 'keep',
    pace: process.env.FAKE_PACE || 'keep',
    task: { title: 'the thing I am in the middle of', step: (count % 3) + 1, of: 4 },
  }
}

const critique = {
  reads: 'yes',
  works: 'the water sits low and wide, and the eye rests on it',
  weak: 'the reeds are the same weight as the bank, so nothing stands in front',
  wrong: ['the reeds are the same weight as the bank'],
  next: 'put one darker shape at the edge so the water looks deeper',
  verdict: 'mixed',
  feeling: 'it is quiet. I would stand in front of it for a while.',
}

const judgement = {
  mood: 'steady',
  goal: 'the thing I said I would do',
  made: 'a picture and a page',
  look: 'the picture holds its own weight but the colour is thin',
  verdict: 'mixed',
  unhappy: '',
  say: 'The picture is thinner than I thought it was.',
  next: 'paint the pond again, wider, with the bank darker',
  ongoing: 'I am sitting at the pond, looking at the water until it reads.',
  interests: { add: ['how much of a picture is just where you stand'] },
  drives: { curiosity: 0.62, creativity: 0.48, energy: 0.55, interest: 0.5, confidence: 0.35, social: 0.28, preoccupation: 'the pond' },
  keep: ['the water went flat before the rain came'],
  ruleEdit: null,
  skill: null,
}

const server = createServer((req, res) => {
  let body = ''
  req.on('data', (chunk) => (body += chunk))
  req.on('end', async () => {
    if (req.url && req.url.endsWith('/models') && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ data: MODELS.map((id) => ({ id })) }))
      return
    }

    // a test can change the behaviour of a running server through a small file
    let mode = ''
    if (process.env.FAKE_MODE_FILE) {
      try {
        mode = readFileSync(process.env.FAKE_MODE_FILE, 'utf8').trim()
      } catch {
        mode = ''
      }
    }
    if (process.env.FAKE_QUIET || mode === 'quiet') {
      res.writeHead(503, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'quiet' }))
      return
    }

    if (process.env.FAKE_SLOW_MS) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_SLOW_MS)))

    const parsed = JSON.parse(body || '{}')
    const system = parsed.messages?.[0]?.content ?? ''
    const user = parsed.messages?.[1]?.content ?? ''
    const model = parsed.model ?? MODELS[0]

    const answer = (content) => {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          choices: [{ message: { content }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 900, completion_tokens: 120, total_tokens: 1020 },
        }),
      )
    }

    if (typeof user !== 'string') {
      // a picture: the content is an array of parts
      const text = JSON.stringify(critique)
      answer(text)
      return
    }

    if (/forty years in a studio/.test(system)) {
      answer(JSON.stringify(critique))
      return
    }
    if (/judge your own work|judges his own work/.test(system)) {
      answer(JSON.stringify(judgement))
      return
    }
    if (/journal/.test(system) && /first person/.test(system)) {
      answer(
        'I did what I said I would do, mostly. The crayon went blunt and the light moved off the water before I was finished, so the last of it was guesswork. I am not sorry about that. Tomorrow I want the bank darker, and I want to sit down before I start instead of after.',
      )
      return
    }
    if (/CHAT TURN:/.test(user)) {
      const m = user.match(/HE WROTE: "([\s\S]*?)"/)
      const line = (m ? m[1] : 'hello').replace(/\s+/g, ' ').trim().slice(0, 180)
      const low = line.toLowerCase()
      const asked = /^(what|why|how|where|when|who|which)\b/.test(low) || /\?$/.test(low)
      if (asked) {
        answer(
          JSON.stringify({
            kind: 'question',
            act: 'answer',
            steps: [],
            reply: `I hear your question: ${line}`.slice(0, 180),
            doing: 'answering him in the chat',
          }),
        )
      } else if (/(go|goto|walk|sit|paint|water|plant|clean|tidy|lap|look|check|stop)\b/.test(low)) {
        answer(
          JSON.stringify({
            kind: 'command',
            act: 'walk',
            steps: [{ act: 'walk', place: 'house' }],
            place: 'house',
            what: line.slice(0, 60),
            reply: `I have taken that: ${line}`.slice(0, 180),
            doing: 'doing what he asked',
          }),
        )
      } else {
        answer(
          JSON.stringify({
            kind: 'talk',
            act: 'answer',
            steps: [],
            reply: `I hear you: ${line}`.slice(0, 180),
            doing: 'answering him in the chat',
          }),
        )
      }
      return
    }
    if (/HE WROTE:/.test(user)) {
      answer('Morning. The water is flat and the lamp is still on. I have not decided about today yet.')
      return
    }
    if (process.env.FAKE_BAD_JSON || mode === 'bad-json') {
      answer('I am not going to answer in JSON today. I am standing in the yard and that is all.')
      return
    }

    const decision = makeDecision(user)
    answer(decision ? JSON.stringify(decision) : 'I have nothing to say about that.')
    void model
  })
})

const port = Number(process.env.PORT ?? 8787)
server.listen(port, '127.0.0.1', () => console.log(`fake model on http://127.0.0.1:${port}/v1/chat/completions`))

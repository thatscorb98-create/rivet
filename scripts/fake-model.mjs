/**
 * A stand-in for NVIDIA's endpoint, for local tests only.
 * It answers in the same shape, so the loop can be run without a key.
 * Never used by the page or the workflows.
 *
 *   node scripts/fake-model.mjs
 *   NVIDIA_API_URL=http://127.0.0.1:8787/v1/chat/completions NVIDIA_API_KEY=test \
 *     npx tsx scripts/tick.ts --mode tick --state tmp/state.json
 */
import { createServer } from 'node:http'

const decisions = [
  {
    consider: 'the light is going and my knees are tired',
    action: 'rest_lamp',
    because: 'the bulb hums and nobody wants anything from me',
    say: 'The lamp is warmer than the shed. I will stay here.',
  },
  {
    consider: 'something moved in the pool at low tide',
    action: 'look_pool',
    because: 'the water left something new and I want to see it',
    say: 'The sea leaves things behind. I keep them longer than it does.',
  },
  {
    consider: 'coat or apron, the wind is up',
    action: 'dress',
    dress: 'raincoat',
    because: 'there is weather coming and the coat is thicker',
    say: 'The coat today. The wind has opinions.',
  },
]

let count = 0

const server = createServer((req, res) => {
  let body = ''
  req.on('data', (chunk) => (body += chunk))
  req.on('end', () => {
    if (!process.env.FAKE_QUIET) {
      const kind = body.includes('HE WROTE') ? 'reply' : 'decision'
      if (kind === 'reply') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    'Morning. The water is flat and the lamp is still on. I have not decided about today yet.',
                },
              },
            ],
          }),
        )
        return
      }
      const decision = decisions[count % decisions.length]
      count += 1
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(decision) } }] }))
      return
    }
    res.writeHead(503, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'quiet' }))
  })
})

const port = Number(process.env.PORT ?? 8787)
server.listen(port, '127.0.0.1', () => console.log(`fake model on http://127.0.0.1:${port}/v1/chat/completions`))

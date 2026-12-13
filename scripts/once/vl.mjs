import { readFileSync } from 'node:fs'

const key = process.env.NVIDIA_API_KEY?.trim()
if (!key) throw new Error('no key')

const file = process.argv[2] ?? 'public/made/png/painting-1797132922849.png'
const png = readFileSync(file)
console.log('png bytes', png.length, file)

const body = {
  model: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
  messages: [
    {
      role: 'system',
      content:
        'You are a painter looking at a friend\'s picture. Be honest, concrete and short. Answer in JSON only: {"works":"...","weak":"...","next":"...","verdict":"good|mixed|failed","feeling":"..."}',
    },
    {
      role: 'user',
      content: [
        { type: 'text', text: 'What works here, what is weak, and one change for next time?' },
        { type: 'image_url', image_url: { url: `data:image/png;base64,${png.toString('base64')}` } },
      ],
    },
  ],
  temperature: 0.6,
  max_tokens: 1600,
  stream: false,
}

const res = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${key}` },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(60_000),
})
if (!res.ok) {
  console.log('http', res.status, (await res.text()).slice(0, 300))
  process.exit(0)
}
const data = await res.json()
const c = data.choices?.[0]
console.log('finish', c?.finish_reason, 'usage', JSON.stringify(data.usage))
console.log('content len', (c?.message?.content ?? '').length, 'reasoning len', (c?.message?.reasoning_content ?? '').length)
console.log('content:', (c?.message?.content ?? '').slice(0, 700))

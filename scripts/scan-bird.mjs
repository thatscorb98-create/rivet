#!/usr/bin/env node
// Scan the live state for bird identity wording. The bird feeder object is a
// real thing in the yard and is allowed; every other bird word in journal,
// answers, wonders, dreams and asks must be 0.
import { readFileSync } from 'node:fs'

const bird = /\bbirds?\b|robot[\s-]?bird|pino[\s-]?bird|\bkiwi\b/gi
const identity = /robot[\s-]?bird|pino[\s-]?bird|\bkiwi\b/i
const feeder = /bird[\s-]?feeder/gi

const walk = (x, path = '', out = []) => {
  if (typeof x === 'string') out.push([path, x])
  else if (Array.isArray(x)) x.forEach((v, i) => walk(v, `${path}[${i}]`, out))
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) walk(v, path ? `${path}.${k}` : k, out)
  return out
}

const clean = (text) => String(text).replace(feeder, '')

const scanTexts = (texts) => {
  let count = 0
  for (const [, text] of texts) {
    const s = clean(text)
    const hits = s.match(bird)
    if (hits) count += hits.length
    if (identity.test(s)) count += 1
  }
  return count
}

const creature = JSON.parse(readFileSync('state/creature.json', 'utf8'))
const soul = JSON.parse(readFileSync('state/soul.json', 'utf8'))
const inner = soul?.memory?.innerLife ?? {}
const groups = {
  journal: walk(creature.journal ?? [], 'journal'),
  answers: walk(creature.answers ?? [], 'answers'),
  wonders: walk(creature.wonders ?? [], 'wonders'),
  dreams: [...walk(creature.dreams ?? [], 'dreams'), ...walk(inner.dreams ?? [], 'soul.dreams')],
  asks: [...walk(creature.ask ?? [], 'ask'), ...walk(creature.asks ?? [], 'asks'), ...walk(creature.hisAsks ?? [], 'hisAsks')],
}
const counts = Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, scanTexts(v)]))
console.log(JSON.stringify(counts))
const total = Object.values(counts).reduce((a, b) => a + b, 0)
if (total > 0) {
  for (const [name, texts] of Object.entries(groups)) {
    for (const [path, text] of texts) {
      const s = clean(text)
      if (bird.test(s) || identity.test(s)) {
        bird.lastIndex = 0
        console.log(`${name} ${path}: ${text.slice(0, 160)}`)
      }
      bird.lastIndex = 0
    }
  }
  process.exit(1)
}

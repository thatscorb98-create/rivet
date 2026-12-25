import type { CreatureState, Neighbour } from './types'
import { SPOTS, spotOf } from './zoo'

/**
 * Piece 54: talk with any robot.
 *
 * One short reply per message, in that robot's own voice, built only from real
 * things in its own record: where it is, what it is doing, what it did, what it
 * likes and wants, and what it learned. No model call is made, so the cost stays
 * zero for the four neighbours. Both lines are kept in that robot's memory
 * (its chat log and its DID shelf), so its later acts and meetings use them.
 */

const clean = (value: unknown, max = 200): string =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s.]+$/, '')
    .slice(0, max)

const sentence = (value: string): string => {
  const text = clean(value, 220)
  if (!text) return ''
  return /[.!?]$/.test(text) ? text : `${text}.`
}

const last = <T>(list: T[] | undefined): T | undefined => (Array.isArray(list) && list.length ? list[list.length - 1] : undefined)

const PLACE_WORDS: { word: string; key: string }[] = [
  { word: 'garden', key: 'garden' },
  { word: 'sandbox', key: 'sandbox' },
  { word: 'pond', key: 'pond' },
  { word: 'greenhouse', key: 'greenhouse' },
  { word: 'workbench', key: 'workbench' },
  { word: 'notice board', key: 'parkboard' },
  { word: 'park board', key: 'parkboard' },
  { word: 'street crossing', key: 'crossing' },
  { word: 'crossing', key: 'crossing' },
  { word: 'sidewalk', key: 'sidewalk' },
  { word: 'street', key: 'street' },
  { word: 'studio', key: 'studio' },
  { word: 'journal', key: 'journal' },
  { word: 'cafe', key: 'netcafe' },
  { word: 'house', key: 'house' },
  { word: 'porch', key: 'porch' },
  { word: 'bench', key: 'parkbench' },
  { word: 'tree', key: 'tree' },
  { word: 'bridge', key: 'footbridge' },
  { word: 'jetty', key: 'jetty' },
  { word: 'fire', key: 'firepit' },
  { word: 'path', key: 'path' },
  { word: 'reeds', key: 'reeds' },
  { word: 'stones', key: 'stones' },
  { word: 'park', key: 'park' },
]

const labelKey = (label: string): string => label.replace(/^the\s+/i, '').toLowerCase()

const didLines = (robot: Neighbour): string[] =>
  (robot.shelves?.DID ?? [])
    .map((x) => String(x?.text ?? ''))
    .filter((t) => /^(I walked|I met|I worked|I came over|I am at)/.test(t))

/** One short reply in the robot's own voice, from real state only. */
export function robotReply(_root: CreatureState, robot: Neighbour, message: string, _now: Date = new Date()): string {
  const text = clean(message, 200)
  const lower = text.toLowerCase()
  const place = spotOf(String(robot.place ?? 'middle') as Parameters<typeof spotOf>[0])
  const label = place.label
  const name = robot.name || 'Robot'
  const me = clean(last(robot.shelves?.ME)?.text, 180) || `I am ${name}, a ${robot.colour} robot in this yard.`
  const like = clean(last(robot.shelves?.LIKE)?.text, 160)
  const want = [...(robot.shelves?.WANT ?? [])].reverse().find((w) => w && !w.done) ?? last(robot.shelves?.WANT)
  const wantText = clean(want?.text, 120)
  const activity = clean(robot.activity || `standing at ${label}`, 140)
  const thought = clean(robot.thought, 170)
  const acts = didLines(robot)
  const walked = acts.filter((t) => /^I walked/.test(t))
  const done = clean(last(walked) ?? acts[acts.length - 1], 150)
  const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s)

  const finish = (line: string): string => {
    let out = sentence(line)
    if (out.length > 190) {
      const cut = out.slice(0, 190)
      const space = cut.lastIndexOf(' ')
      out = `${cut.slice(0, space > 60 ? space : 190).replace(/[\s,.;:]+$/, '')}.`
    }
    return out
  }

  if (/\b(hello|hi|hey|morning|evening|good day)\b/.test(lower)) {
    return finish(`Hello. I am ${name}. I am at ${label}. ${cap(activity)}`)
  }
  if (/\b(who are you|your name|about you)\b/.test(lower) || (/\bwhat are you\b/.test(lower) && !/\bwhat are you (doing|up to)\b/.test(lower))) {
    return finish(`${sentence(me)} I am at ${label}`)
  }
  if (/\b(what are you doing|what.*doing|what are you up to|right now|where are you|up to now)\b/.test(lower)) {
    return finish(`I am at ${label}. ${cap(activity)}`)
  }
  if (/\b(what did you|what have you|what.*did|where have you|done today|did today)\b/.test(lower)) {
    return finish(done || `I am at ${label}. ${activity}`)
  }
  if (/\b(what do you like|what.*like|favourite|favorite|love)\b/.test(lower)) {
    return finish(like || `I like it here at ${label}`)
  }
  if (/\b(what do you want|what.*want|asking for|what.*ask|need|next)\b/.test(lower)) {
    return finish(wantText ? `I want ${wantText}` : `I want to look at ${label} next`)
  }
  if (/\b(what do you think|what.*think|how do you feel|thought|think about)\b/.test(lower)) {
    return finish(thought || like || `I am at ${label}. I like it here`)
  }

  // a place the person named, answered from what this robot really knows
  for (const { word, key } of PLACE_WORDS) {
    if (!lower.includes(word)) continue
    const spot = spotOf(key)
    if (!spot) continue
    if (key === String(robot.place)) return finish(`I am at ${label}. ${activity}`)
    const named = labelKey(spot.label)
    const pool = [
      ...(robot.shelves?.DID ?? []).map((x) => String(x?.text ?? '')),
      ...(robot.shelves?.LIKE ?? []).map((x) => String(x?.text ?? '')),
      ...(robot.shelves?.LEARNED ?? []).map((x) => String(x?.text ?? '')),
    ]
    const found = [...pool].reverse().find((line) => line.toLowerCase().includes(named) && /^(I walked|I met|I worked|I like|At )/.test(line))
    if (found) return finish(found)
    return finish(`I have not been to ${spot.label}. I am at ${label}`)
  }

  // the robot's own manner, still only from its real record
  if (robot.id === 'pip') return finish(`I am at ${label}. ${thought || activity}. What do you think?`)
  if (robot.id === 'moss') return finish(`I am at ${label}. ${thought || activity}. I like to take my time with it.`)
  if (robot.id === 'ruby') return finish(`I am at ${label}. ${thought || activity}. That is what I think.`)
  return finish(`I am at ${label}. ${thought || activity || like}`)
}

/** Store both lines of one talk in that robot's own memory and chat log. */
export function answerRobot(root: CreatureState, robot: Neighbour, message: string, now: Date = new Date()): string {
  const text = clean(message, 200)
  const at = now.toISOString()
  const reply = robotReply(root, robot, text, now)
  const robotAt = new Date(now.getTime() + 1).toISOString()
  robot.chat = [
    ...(robot.chat ?? []),
    { at, from: 'person' as const, text },
    { at: robotAt, from: 'robot' as const, text: reply },
  ].slice(-40)
  const pushDid = (lineAt: string, line: string): void => {
    if (!line) return
    if (!Array.isArray(robot.shelves.DID)) robot.shelves.DID = []
    if (robot.shelves.DID.some((x) => x && x.at === lineAt && x.text === line)) return
    robot.shelves.DID.push({ at: lineAt, text: line })
    if (robot.shelves.DID.length > 80) robot.shelves.DID.splice(0, robot.shelves.DID.length - 80)
  }
  pushDid(at, `Corbin asked me: "${text}"`)
  pushDid(robotAt, `I said: "${reply}"`)
  return reply
}

/** All known places, kept here so a check can see the same list the replies use. */
export const TALK_PLACES = SPOTS.map((s) => s.label)

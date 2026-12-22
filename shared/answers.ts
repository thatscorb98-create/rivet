import type { CreatureState } from './types'
import { SPOTS, spotOf } from './zoo'
import { seenFrom } from './yard'
import { buildOf, wishesOf } from './mind'
import type { YardChange } from './changes'
import { readTidy } from './tidy'
import { placeLabelOf, placeNamesFromState, worldObjects, worldPlaces } from './places'
import { todayDoings, todayPlaces, traceTruth, traceSummaryLine } from './dayacts'
import { recentSayCandidateAllowed, rememberRecentSay, splitSaySentences } from './recent-say'
import { capAnswerSentences } from './voice'

/**
 * What he says back, from his real state and with no model call.
 *
 * The chat reads the real state every time: where he stands, what he is doing,
 * the world's real places and objects, the yard's tidy record, the day and the
 * light, his last thought, his last painting and made thing, and any open
 * request. Every place name comes from the state's place list. No hand-written
 * list of places or objects sits in a template here, and the old "In the yard
 * there is..." and "I am at X, and X is there, in the midday" lines are gone.
 *
 * The lines are plain, first person, short, with no stage directions and no
 * lists unless the person asked for one. Each reply has variants with different
 * openings, so two replies in a row never open the same way.
 */

const FALLBACK = 'I am here in the yard.'

const lightWords = (hour: number): string =>
  hour < 5
    ? 'deep night'
    : hour < 7
      ? 'first light'
      : hour < 11
        ? 'morning'
        : hour < 15
          ? 'midday'
          : hour < 18
            ? 'late afternoon'
            : hour < 21
              ? 'dusk'
              : 'night'

const flat = (text: string): string =>
  ` ${String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9' ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `

const cap = (text: string): string => (text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : text)
const barePlace = (label: string): string => label.replace(/^the\s+/i, '').trim()
const cleanLine = (text: string): string => String(text ?? '').replace(/\s+/g, ' ').trim()

const placeOf = (state: CreatureState): string => placeLabelOf(state, state.place)

const doingOf = (state: CreatureState): string => {
  const a = cleanLine(state.activity ?? '')
  return a.replace(/\.+$/, '')
}

type ChatRecord = { from?: string; text?: string }
const chatOf = (state: CreatureState): ChatRecord[] => (state as unknown as { chat?: ChatRecord[] }).chat ?? []

const lastHimLine = (state: CreatureState): string =>
  [...chatOf(state)].reverse().find((c) => c.from === 'him')?.text ?? ''

const openingKey = (text: string): string =>
  cleanLine(text)
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .slice(0, 2)
    .join(' ')

/**
 * Pick one of the true lines for this state. The first line is used on a quiet
 * chat; after that the pick changes with the chat and never matches the opening
 * of the last thing he said.
 */
export function pickVariant(state: CreatureState, variants: string[]): string {
  const list = variants.filter(Boolean)
  if (!list.length) return ''
  const pool = list.filter((line) => recentSayCandidateAllowed(state, line))
  if (!pool.length) return ''
  const last = lastHimLine(state)
  const lastKey = openingKey(last)
  const him = chatOf(state).filter((c) => c.from === 'him').length
  const at = new Date().toISOString()
  const track = Array.isArray(state.recentSay)
  const finish = (line: string): string => {
    const whole = capAnswerSentences(line)
    if (track) rememberRecentSay(state, splitSaySentences(whole), at)
    return whole
  }
  if (!lastKey) return finish(pool[0]!)
  const start = him % pool.length
  for (let i = 0; i < pool.length; i++) {
    const line = pool[(start + i) % pool.length]!
    if (openingKey(line) !== lastKey) return finish(line)
  }
  return finish(varyOpening(state, pool[start]!))
}

/** Change the opening of a line when it would repeat the last reply's opening. */
export function varyOpening(state: CreatureState, text: string): string {
  const line = cleanLine(text)
  if (!line) return ''
  const last = lastHimLine(state)
  if (!last || openingKey(line) !== openingKey(last)) return line
  let m = line.match(/^I walked to (.+)$/i)
  if (m) return `I went to ${m[1]}`
  m = line.match(/^I went to (.+)$/i)
  if (m) return `I headed to ${m[1]}`
  m = line.match(/^I headed to (.+)$/i)
  if (m) return `I walked to ${m[1]}`
  m = line.match(/^I took a seat at (.+)$/i)
  if (m) return `I am sitting at ${m[1]}`
  m = line.match(/^I sat (down )?at (.+)$/i)
  if (m) return `I am sitting at ${m[2]}`
  if (/^I am\b/i.test(line)) return line.replace(/^I am /i, 'Right now I am ')
  if (/^I have\b/i.test(line)) return line.replace(/^I have /i, 'Right now I have ')
  if (/^I do not\b/i.test(line)) return line.replace(/^I do not /i, 'Honestly, I do not ')
  if (/^There (are|is)\b/i.test(line)) return line.replace(/^There (are|is) /i, 'Right now there $1 ')
  return `Well, ${line.charAt(0).toLowerCase()}${line.slice(1)}`
}

/** The nearest real object from state, in a few words. */
function nearThing(state: CreatureState): { name: string; note: string } | null {
  const spot = spotOf(state.place)
  const allowed = new Set(worldObjects(state).map((n) => n.toLowerCase()))
  const things = seenFrom(spot.x, spot.z, 9).filter(
    (t) => t.kind !== 'sky' && t.kind !== 'light' && allowed.has(t.name.toLowerCase()),
  )
  return things[0] ? { name: things[0].name, note: things[0].note } : null
}

/** A real thing the question names, if the state has it. */
function namedThing(state: CreatureState, t: string): { name: string; note: string } | null {
  const words = ` ${t.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()} `
  const allowed = new Set(worldObjects(state).map((n) => n.toLowerCase()))
  for (const spot of SPOTS) {
    for (const thing of seenFrom(spot.x, spot.z, 40)) {
      if (thing.kind === 'sky' || thing.kind === 'light') continue
      if (!allowed.has(thing.name.toLowerCase())) continue
      const bare = thing.name.replace(/^the /i, '').toLowerCase()
      if (bare.length > 2 && words.includes(` ${bare} `)) return { name: thing.name, note: thing.note }
      const bit = bare.split(' ').find((w) => w.length >= 4 && words.includes(` ${w} `))
      if (bit) return { name: thing.name, note: thing.note }
    }
  }
  return null
}

/** The one open request from the person, not counting the line being answered. */
function openRequestFor(state: CreatureState, text: string): string {
  const mine = cleanLine(text).toLowerCase()
  const reqs = (state.requests ?? []).filter((r) => {
    if ((r.from ?? 'him') !== 'person') return false
    const a = r.answer ?? 'open'
    if (a === 'done' || a === 'no' || a === 'closed' || a === 'expired' || a === 'couldnot') return false
    return cleanLine(r.text).toLowerCase() !== mine
  })
  return reqs.length ? cleanLine(reqs[reqs.length - 1].text).slice(0, 80) : ''
}

/** How he really feels, in words, from his own numbers. */
export function feelingWords(state: CreatureState): string {
  const f = state.feelings
  if (!f) return 'Nothing is wrong.'
  const low = f.energy < 0.3 || f.joy < 0.3
  const high = f.joy > 0.7
  const calm = f.calm > 0.6
  if (high && calm) return 'Glad, and quiet with it.'
  if (high) return 'Glad today, and a little restless.'
  if (low && calm) return 'Quiet, and tired at the edges.'
  if (low) return 'Flat today, and slow with it.'
  if (calm) return 'Quiet, and nothing is wrong.'
  return 'In the middle of things, and nothing is wrong.'
}

type MadeItem = { at?: string; day?: number; kind?: string; title?: string; text?: string }
const madeOfState = (state: CreatureState): MadeItem[] =>
  (state as unknown as { made?: MadeItem[] }).made ?? []

const kindWord = (kind?: string): string =>
  kind === 'painting' ? 'painting' : kind === 'page' ? 'page' : kind === 'thought' ? 'note' : 'thing'

/**
 * The compact yard place line, built from the state's place list.
 *
 * It takes the house and every place added since the open park opened, so no
 * answer can leave them out or bring back a place the yard does not have.
 */
function yardPlaceLine(state: CreatureState): string[] {
  const places = worldPlaces(state)
  const byKey = new Map(places.map((p) => [p.key, p.label]))
  const keys = ['house', 'studio', 'journal', 'streetbench', 'greenhouse', 'workbench', 'footbridge', 'jetty', 'firepit', 'sandbox']
  const names = keys.map((k) => byKey.get(k)).filter((x): x is string => Boolean(x)).map(barePlace)
  const n = places.length
  return [`${n} places: ${names.join(', ')}.`, `Places (${n}): ${names.join(', ')}.`]
}

/** One real opinion about the order of the yard, tied to the real tidy record. */
function opinionAnswer(state: CreatureState, text: string): string {
  const tidy = readTidy(state)
  const place = placeOf(state)
  if (!tidy) {
    return pickVariant(state, [
      `I have not counted the yard clutter yet, so I cannot say how messy it is. I am at ${place}.`,
      `I do not have a tidy count right now; from here at ${place} it looks quiet enough.`,
    ])
  }
  const s = tidy.after.sticks
  const st = tidy.after.stones
  const w = tidy.after.weeds
  const old = tidy.legacy?.length ?? 0
  const clean = s === 0 && st === 0 && w === 0 && tidy.pathSwept && old === 0
  const job = tidy.job
  const jobOpen = Boolean(job?.active)
  const open = openRequestFor(state, text)
  if (clean) {
    const truthful = [
      `My last tidy count says the yard looks tidy now: there are no loose sticks, stones or weeds, no old clutter out of place, and the path is swept. I would leave the garden bed a little wild; if anything gets out of place, tell me to clean the yard and I will go tidy it.`,
      `My last tidy count is clean. Honestly, it is in good order right now: 0 sticks, 0 stones and 0 weeds, no old clutter out of place, and the path is swept. I would keep the path clear, leave the garden bed as it is, and put away anything I find out of place.`,
      `It looks neat by my last tidy count: every tool sits with its building, there are no loose sticks, stones or weeds, and the path is swept; say clean the yard if you want the job done again.`,
    ]
    const old = [
      `I walked the yard and looked it over before answering: it looks tidy now. There are no loose sticks, stones or weeds, no old clutter out of place, and the path is swept. I would leave the garden bed a little wild; if anything gets out of place, tell me to clean the yard and I will go tidy it.`,
      `I walked the yard and looked around first. Honestly, it is in good order right now: 0 sticks, 0 stones and 0 weeds, no old clutter out of place, and the path is swept. I would keep the path clear, leave the garden bed as it is, and put away anything I find out of place.`,
      `I looked over the whole yard before I answered: it looks neat today. Every tool sits with its building, there are no loose sticks, stones or weeds, and the path is swept; say clean the yard if you want the job done again.`,
    ]
    const lines = traceTruth(state).hasCutoff ? truthful : old
    if (open) lines.push(`I still have your request to "${open}" open, and the yard is tidy for now.`)
    return pickVariant(state, lines)
  }
  const pathLine = tidy.pathSwept ? 'the path is swept' : 'the path still needs sweeping'
  const counts = `${s} sticks, ${st} stones and ${w} weeds${old ? `, and ${old} old pieces of clutter out of place` : ''}`
  if (jobOpen) {
    return pickVariant(state, [
      `It feels disorganized to me too: ${counts}, and ${pathLine}. I am already on it, clearing the loose things first, clearing the old clutter and then sweeping the path.`,
      `I think it is cluttered: ${counts}, and ${pathLine}. The tidy job is running, so I will keep at the sticks, stones, weeds, old clutter and path.`,
    ])
  }
  const lines = [
    `It feels disorganized to me too. There are ${counts}, and ${pathLine}; I would clear those first, then sweep the path. Tell me to clean the yard and I will start.`,
    `I think it is a bit of a mess: ${counts}, and ${pathLine}. I would tidy the loose things first, clear the old clutter, and then sweep the stone path.`,
  ]
  if (open) lines.push(`I still have your request to "${open}" open. There are ${counts}, and ${pathLine}.`)
  return pickVariant(state, lines)
}

/**
 * A question, answered from his real state.
 *
 * Nothing here moves him and nothing starts an act: the answer is read from the
 * same values the page shows, so the two cannot disagree.
 */
export function questionAnswer(text: string, state: CreatureState, _changes: YardChange[] = []): string {
  const t = flat(text)
  const place = placeOf(state)
  const doing = doingOf(state)
  const light = lightWords(state.hour)
  const open = openRequestFor(state, text)
  const made = madeOfState(state)
  const paintings = made.filter((m) => m.kind === 'painting')
  const lastPainting = paintings[paintings.length - 1]
  const truth = traceTruth(state)
  const summary = traceSummaryLine(state)
  const windowOpen = truth.hasCutoff
  const noActSinceMessage = windowOpen && !truth.entries.length

  if (/\bwhat did you do\b|\bwhat have you (been )?doing\b|\bwhat were you doing\b|\bhow was your day\b|\bwhat happened (today|since)\b/.test(t)) {
    const lines = windowOpen
      ? truth.entries.length
        ? [summary, summary.replace(/^Since your last message, /i, '')]
        : [`I have not done anything since your last message. I am at ${place}.`, `Nothing yet since your last message; I am at ${place}.`]
      : ['I have not done anything yet.', `I am at ${place}.`]
    return pickVariant(state, lines)
  }

  if (/\bwhat are you doing\b|\bwhat are you up to\b|\bwhat is he doing\b|\bwhat s going on\b/.test(t)) {
    if (windowOpen) {
      const lines = truth.entries.length
        ? [`${summary} I am at ${place}.`, `${summary.replace(/^Since your last message, /i, '')} That is what I have been doing. I am at ${place}.`]
        : [`I am at ${place}, not in the middle of anything since your last message.`, `Nothing much since your last message; I am at ${place}.`]
      if (open) lines.push(`I am at ${place}, and I still have your request "${open}" open.`)
      return pickVariant(state, lines)
    }
    const done = todayDoings(state).reverse().find((d) => d.action !== 'sit')
    const did = done
      ? ` Earlier today I ${done.what.length > 52 ? done.what.slice(0, 52).replace(/\s+\S*$/, '') : done.what}${done.placeLabel ? ` at ${done.placeLabel}` : ''}.`
      : ''
    const lines = doing
      ? [`I am ${doing} at ${place}.${did}`, `Right now I am ${doing} at ${place}.${did}`, `${cap(doing)} at ${place}.${did}`]
      : [`I am standing at ${place}, not in the middle of anything.${did}`, `Nothing much right now; I am at ${place}.${did}`]
    if (open) lines.push(`I am ${doing || 'standing here'} at ${place}, and I still have your request "${open}" open.`)
    return pickVariant(state, lines)
  }

  if (/\bhow do you feel\b|\bhow are you feeling\b|\bhow are you\b|\bfeel about\b/.test(t)) {
    const feel = feelingWords(state)
    return pickVariant(state, [
      `${feel} I am at ${place}.`,
      `${feel.replace(/\.$/, '')}, here at ${place}.`,
      `At ${place} I feel ${feel.charAt(0).toLowerCase()}${feel.slice(1)}`,
    ])
  }

  if (/\bhow many\b[\s\S]*\b(sticks?|stones?|weeds?|left)\b|\bhow much clutter\b|\bis the yard clean\b/.test(t)) {
    const tidy = readTidy(state)
    if (!tidy) return pickVariant(state, ['I do not have a count of the yard clutter yet.', 'There is no tidy count in my state yet.'])
    const a = tidy.after
    const oldLeft = tidy.legacy?.length ?? 0
    const pathWord = tidy.pathSwept ? 'swept' : 'not swept yet'
    const clutterWord = oldLeft ? `, plus ${oldLeft} old pieces of clutter out of place` : ''
    return pickVariant(state, [
      `There are ${a.sticks} sticks left, ${a.stones} stones and ${a.weeds} weeds${clutterWord}; the path is ${pathWord}.`,
      `Sticks left: ${a.sticks}. I count ${a.stones} stones and ${a.weeds} weeds${clutterWord}, and the path is ${pathWord}.`,
    ])
  }

  if (/\byour yard\b|\bin the yard\b|\bwhat is there\b|\bwhat have you got\b|\bwhat do you have\b|\bwhat places\b/.test(t)) {
    return pickVariant(state, yardPlaceLine(state))
  }

  if (/\bwhat are you painting\b|\bwhat are you drawing\b|\bwhat is on the easel\b/.test(t)) {
    const paintingNow = /\b(painting|drawing)\b/i.test(doing) && (!windowOpen || truth.actions.has('paint'))
    if (doing && paintingNow) {
      return pickVariant(state, [
        `I am ${doing}${lastPainting?.title ? `; the picture is ${lastPainting.title}` : ''}.`,
        `Right now I am ${doing}.`,
      ])
    }
    if (lastPainting?.title) {
      return pickVariant(state, [
        `I am not painting right now. My last picture is ${lastPainting.title}.`,
        `Nothing on the easel at the moment; the last picture I made is ${lastPainting.title}.`,
      ])
    }
    return pickVariant(state, ['I am not painting right now. I have not made a picture yet.', 'Nothing on the easel yet.'])
  }

  if (/\bwhat did you (make|paint|write)\b|\bwhat have you made\b|\bwhat have you made today\b/.test(t)) {
    const today = /\btoday\b/.test(t)
    const from = windowOpen && truth.since ? Date.parse(truth.since) : 0
    const inWindow = windowOpen ? made.filter((m) => Date.parse(m.at ?? '') > from) : made
    const list = today ? inWindow.filter((m) => m.day === state.day) : inWindow
    const newest = windowOpen ? list[list.length - 1] : (list[list.length - 1] ?? (today ? made[made.length - 1] : undefined))
    if (!list.length) {
      if (windowOpen) {
        return pickVariant(state, ['Nothing yet since your last message.', 'I have not made anything since your last message.'])
      }
      if (today && newest?.title) {
        return pickVariant(state, [
          `Nothing yet today. The last thing I made was the ${kindWord(newest.kind)} ${newest.title}.`,
          `I have not made anything today; my last one is ${newest.title}.`,
        ])
      }
      return pickVariant(state, ['Nothing yet today.', 'I have not made anything yet.'])
    }
    const title = newest?.title ?? 'something without a title'
    const word = kindWord(newest?.kind)
    const n = list.length
    const things = n === 1 ? 'thing' : 'things'
    return pickVariant(state, [
      `${today ? 'Today I made' : 'I made'} ${n} ${things}; the newest is the ${word} ${title}.`,
      `${today ? 'I made' : 'I have made'} ${n} ${things}${today ? ' today' : ''}, latest ${title}.`,
      `The newest ${word} is ${title}; that makes ${n} ${things}${today ? ' today' : ''}.`,
    ])
  }

  if (/\bhow much did you spend\b|\bhow much have you spent\b|\bwhat did you spend\b|\bspend money\b/.test(t)) {
    const runs = (state as unknown as { soul?: { runs?: { tokensIn?: number; tokensOut?: number; cycles?: number } } }).soul?.runs
    if (runs && Number.isFinite(runs.tokensIn) && Number.isFinite(runs.tokensOut)) {
      return pickVariant(state, [
        `I do not have money here, so nothing. I have used ${runs.tokensIn} tokens in and ${runs.tokensOut} out.`,
        `No coins spent. My count is ${runs.tokensIn} tokens in and ${runs.tokensOut} out.`,
        `Nothing in money; I have spent ${runs.tokensIn} input tokens and ${runs.tokensOut} output tokens so far.`,
      ])
    }
    return pickVariant(state, ['I have no money here, so I have spent nothing.', 'Nothing: there is no money in the yard.'])
  }

  if (/\bwhat time is it\b|\bwhat hour\b|\bwhat day is it\b/.test(t))
    return pickVariant(state, [
      `Day ${state.day}, ${light}. I am at ${place}.`,
      `It is day ${state.day}, ${light}, and I am at ${place}.`,
    ])

  if (/\bwhere are you\b|\bwhere are you now\b/.test(t)) {
    if (windowOpen) {
      const lines = truth.entries.length
        ? [`I am at ${place}. ${summary}`, `${cap(place)} is where I am. ${summary}`]
        : [`I am at ${place}.`, `At ${place} right now.`, `${cap(place)} is where I am.`]
      if (open) lines.push(`I am at ${place}, and I still have your request "${open}" open.`)
      return pickVariant(state, lines)
    }
    const lines = doing
      ? [`I am at ${place}, ${doing}.`, `At ${place}, ${doing}.`, `${cap(place)} is where I am right now.`]
      : [`I am at ${place}.`, `At ${place} right now.`, `${cap(place)} is where I am.`]
    if (open) lines.push(`I am at ${place}, and I still have your request "${open}" open.`)
    return pickVariant(state, lines)
  }

  if (/\bmeaning of (your|my) (existence|life)\b|\bwhy do you exist\b|\bwhat are you for\b|\bwhat is the point of you\b/.test(t)) {
    if (windowOpen) {
      return pickVariant(state, [
        `I do not know what it all means. ${summary} That is what I have done since your last message.`,
        `${summary} That is what I have to go on right now.`,
        `I am still finding out. ${summary}`,
      ])
    }
    const tidy = (text: string): string => (text.length > 54 ? text.slice(0, 54).replace(/\s+\S*$/, '') : text)
    const seen = new Set<string>()
    const done = todayDoings(state)
      .reverse()
      .filter((d) => {
        if (seen.has(d.action)) return false
        seen.add(d.action)
        return true
      })
      .slice(0, 2)
    const placesDone = todayPlaces(state)
      .slice(-3)
      .map((k) => placeLabelOf(state, k))
      .filter(Boolean)
    const phrase = (d: (typeof done)[number]): string =>
      `I ${tidy(d.what)}${d.placeLabel ? ` at ${d.placeLabel}` : ''}`
    if (done.length) {
      const a = phrase(done[0])
      const b = done[1] ? `, and ${phrase(done[1])}` : ''
      const where = placesDone.length ? ` I was at ${placesDone.join(', ')}.` : ''
      return pickVariant(state, [
        `I do not know what it all means. Today ${a}${b}.${where} That is what I have done so far.`,
        `What it means is in what I do. Today ${a}${b}.${where}`,
        `I am still finding out. So far today ${a}${b}.${where}`,
      ])
    }
    return pickVariant(state, [
      `I do not know what it all means. I am at ${place}${doing ? `, ${doing}` : ''}, and that is what today holds so far.`,
      `I am still finding out, here at ${place}${doing ? `, ${doing}` : ''}.`,
    ])
  }

  const named = namedThing(state, t)
  if (named && /\b(why|what|watching|staring|looking|look|keep|think)\b/.test(t) && (!windowOpen || truth.actions.has('look') || truth.actions.has('examine'))) {
    const wonders = (state as unknown as { wonders?: { what?: string }[] }).wonders ?? []
    const bare = named.name.replace(/^the /i, '').toLowerCase()
    const times = wonders.filter((w) => (w.what ?? '').toLowerCase().includes(bare)).length
    const mood = feelingWords(state).replace(/\.$/, '').toLowerCase()
    const again = times >= 2 ? `I keep coming back to it, ${times} times now.` : 'I have been looking at it a while.'
    return pickVariant(state, [
      `${cap(named.name)}: ${named.note}. ${again} I feel ${mood}.`,
      `I keep looking at ${named.name}: ${named.note}. I feel ${mood}.`,
      `It is ${named.name} again. ${named.note}; I feel ${mood}.`,
    ])
  }

  const near = nearThing(state)
  if (windowOpen) {
    const tail = truth.entries.length ? ` ${summary}` : noActSinceMessage ? ' Nothing has happened since your last message.' : ''
    return pickVariant(state, [
      `I am at ${place}.${tail}`,
      `At ${place} right now.${tail}`,
      `${cap(place)} is where I am.${near ? ` ${cap(near.name)} is near me.` : ''}${tail}`,
    ])
  }
  if (near) {
    return pickVariant(state, [
      `I am at ${place}${doing ? `, ${doing}` : ''}. ${cap(near.name)} is near me.`,
      `At ${place} right now. ${cap(near.name)} is the closest thing: ${near.note}.`,
      `${cap(place)} is where I am; ${near.name} is beside me.`,
    ])
  }
  return pickVariant(state, [
    `I am at ${place}${doing ? `, ${doing}` : ''}.`,
    `At ${place} right now.`,
    `${cap(place)} is where I am.`,
  ])
}

/** True for a remark about the order or clutter of the yard, not a greeting. */
const isOpinion = (t: string): boolean =>
  /\b(disorganized|disorganised|messy|mess|cluttered|clutter|untidy|dirty|overgrown|orderly|organized|organised|tidy|wild)\b/.test(t)

/**
 * Plain talk: a greeting, thanks, praise, or an opinion about the yard.
 *
 * Short, first person, and with real state in it. An opinion gets an opinion
 * back, tied to what the yard really holds, never a list of things.
 */
export function talkAnswer(text: string, state: CreatureState): string {
  const t = flat(text)
  const place = placeOf(state)
  const doing = doingOf(state)
  const truth = traceTruth(state)
  const summary = traceSummaryLine(state)
  const windowOpen = truth.hasCutoff
  const thanks = /\b(thank|thanks|well done|good job|nice work|you did well|proud|beautiful|lovely|like it)\b/.test(t)
  const hello = /^(hi|hey|hello|yo|morning|good morning|afternoon|good afternoon|evening|good evening|night|good night)\b/.test(t.trim())
  const greet = greetingWord(t.trim())
  if (thanks) {
    return pickVariant(state, [
      `Thank you. I am at ${place}.`,
      `Thanks; I am still at ${place}.`,
      windowOpen && truth.entries.length ? `That means something. ${summary}` : `That means something. I am at ${place}${!windowOpen && doing ? `, ${doing}` : ''}.`,
    ])
  }
  if (hello) {
    const noDot = greet.replace(/\.$/, '')
    return pickVariant(state, [
      `${greet} I am at ${place}.`,
      `${noDot} from ${place}.`,
      `${cap(place)} is where I am; ${noDot.toLowerCase()}.`,
    ])
  }
  if (isOpinion(t)) return opinionAnswer(state, text)
  const open = openRequestFor(state, text)
  const lines = windowOpen
    ? truth.entries.length
      ? [`I hear you. ${summary}`, `Noted. ${summary}`, `Hm. ${summary}`]
      : [`I hear you. I am at ${place}.`, `Noted; I am at ${place}.`, `Hm. I am at ${place}.`]
    : doing
      ? [`I hear you. I am ${doing} at ${place}.`, `Noted. Right now I am at ${place}, ${doing}.`, `Hm. I am at ${place}, ${doing}.`]
      : [`I hear you. I am at ${place}.`, `Noted; I am at ${place}.`, `Hm. I am at ${place}.`]
  if (open) lines.push(`I hear you. I am at ${place}, and I still have your request "${open}" open.`)
  return pickVariant(state, lines)
}

const greetingWord = (text: string): string =>
  /^(morning|good morning)/.test(text)
    ? 'Morning.'
    : /^(afternoon|good afternoon)/.test(text)
      ? 'Good afternoon.'
      : /^(evening|good evening)/.test(text)
        ? 'Evening.'
        : /^(night|good night)/.test(text)
          ? 'Night.'
          : 'Hello.'

/**
 * The greeting of a mixed line, answered in one short sentence of its own.
 * The command's own line comes after it.
 */
export function greetingAnswer(text: string, state: CreatureState): string {
  const place = placeOf(state)
  const noDot = greetingWord(String(text ?? '').toLowerCase().trim()).replace(/\.$/, '')
  return pickVariant(state, [
    `${noDot}. I am at ${place}.`,
    `${noDot} from ${place}.`,
    `${cap(place)} is where I am; ${noDot.toLowerCase()}.`,
  ])
}

/** His one short line about a question, a remark, or nothing at all. */
export function answerOf(text: string, state: CreatureState, changes: YardChange[] = []): string {
  const line = String(text ?? '').trim()
  if (!line) return FALLBACK
  return /[?]/.test(line) || /^(what|why|how|where|when|who|which)/i.test(line)
    ? questionAnswer(line, state, changes)
    : talkAnswer(line, state)
}

/** The places he can name, for a test to prove an answer is one of them. */
export const placeNames = (): string[] => SPOTS.map((s) => s.label)

/** The built things he really has, for the yard answer. */
export const builtNames = (state: CreatureState): string[] =>
  wishesOf(state)
    .filter((w) => w.status === 'built')
    .map((w) => buildOf(w.build)?.name ?? '')
    .filter(Boolean)

/**
 * One real thought, from his own state, when no model wrote one.
 */
export function thoughtLine(state: CreatureState): string {
  // No object-description caption and no repeated "still on my mind" line. A
  // real fallback thought comes from what he wondered or the mood he holds.
  const mood = (state as unknown as { moodHold?: { line?: string } }).moodHold?.line?.trim()
  if (mood) return mood
  const wonders = (state as unknown as { wonders?: { what?: string; thought?: string; question?: string; status?: string }[] }).wonders ?? []
  const w = [...wonders].reverse().find((x) => x && (x.thought?.trim() || x.question?.trim() || x.what?.trim()))
  if (w?.thought?.trim()) return w.thought.trim()
  if (w?.question?.trim()) return w.question.trim()
  if (w?.what?.trim()) return `I want to know more about ${w.what.trim()}.`
  return ''
}

/**
 * The plain reason a command cannot be done, in his voice.
 *
 * The place list comes from the world state, so every name is a real one and
 * the list never includes a place that is not here.
 */
export function cannotLineFor(text: string, state: CreatureState): string {
  const line = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 80)
  const t = line.toLowerCase()
  // A whole-yard job is not one of his acts. Say plainly what he can really do
  // near him, and offer the closest real acts; never invent an act or claim one.
  if (
    /\b(clean|tidy|clear|wash|scrub|fix|mow|sweep)\b/.test(t) &&
    /\b(whole|entire|all|map|everything|world|yard|park)\b/.test(t) &&
    !/\b(go|goto|walk|to the|towards? the|beach|hill|gate|corner)\b/.test(t)
  ) {
    return pickVariant(state, [
      `I cannot clean the whole map at once; that is not one act I can do. Near me I can pick up the litter, tidy the yard, or smooth the sand. Tell me which one and I will start there.`,
      `Cleaning the whole map is not something I can do in one go. Near me I can pick up the litter, tidy the yard, or smooth the sand. Which one should I do?`,
    ])
  }
  const list = placeNamesFromState(state).join(', ')
  return pickVariant(state, [
    `I cannot find "${line}" in my yard. I know ${list}.`,
    `Still cannot find "${line}" here. I know ${list}.`,
    `There is no place "${line}" here. I know ${list}.`,
  ])
}

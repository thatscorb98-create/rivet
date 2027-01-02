import type { CreatureState } from '../shared/types'
import { readLiveCard } from './signals'
import { parseYard } from '../shared/changes'
import { sandboxSignature } from '../shared/sandbox'

/**
 * The worker line, and the one place his file is read.
 *
 * Nothing else on the page fetches his file. This is one small loop: one read
 * every minute, one notification to whoever is listening, and only when
 * something they draw has really changed. Every value here is a real value from
 * his file. There is no reasoning and no invention on this page.
 */

const STATE_URL = 'https://raw.githubusercontent.com/thatscorb98-create/rivet/main/state/creature.json'
/** The yard he changed is its own small file, read on its own. */
const YARD_URL = 'https://raw.githubusercontent.com/thatscorb98-create/rivet/main/state/yard.json'
/** state/soul.json owns soul.memory; the creature file never carries a copy. */
const SOUL_URL = 'https://raw.githubusercontent.com/thatscorb98-create/rivet/main/state/soul.json'

/** Local `npm run dev` reads the files in this checkout, so a local tick shows up. */
const localFile = (path: string): string | null => {
  try {
    if (import.meta.env?.DEV) return `${path}?t=${Date.now()}`
  } catch {
    // a test with no Vite env keeps the live URLs
  }
  return null
}

/** The soul file alone owns soul.memory, including the story-so-far line. */
async function readSoul(): Promise<Record<string, unknown> | null> {
  const q = new URLSearchParams(location.search).get('soul')
  try {
    const res = await fetch(q || localFile('/state/soul.json') || `${SOUL_URL}?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return null
    const raw = (await res.json()) as unknown
    return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/**
 * The changes he made to his own yard, from its own file.
 *
 * A read that fails keeps the last changes the page had, so a dropped request
 * never takes a wall down. Nothing is invented: no file, no changes.
 */
async function readYard(): Promise<{ changes: unknown[] }> {
  const kept = (live as unknown as { yard?: { changes?: unknown[] } } | null)?.yard?.changes ?? []
  // a local page may point at its own yard file, the same way it points at its
  // own state file. The live page never has the parameter.
  const q = new URLSearchParams(location.search).get('yard')
  try {
    const res = await fetch(q || localFile('/state/yard.json') || `${YARD_URL}?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return { changes: kept }
    return { changes: parseYard(await res.json()).changes }
  } catch {
    return { changes: kept }
  }
}

export type Live = CreatureState

let live: Live | null = null
let inFlight = false
const listeners: ((s: Live) => void)[] = []

/** A cheap fingerprint of what the page draws, so a poll that changed nothing
 *  notifies nobody. */
const pulse = (s: Live): string => {
  const soulMem = (s as unknown as { soul?: { memory?: { ongoing?: string; purpose?: { words?: string; at?: string; day?: number; changedBy?: string } } } }).soul?.memory
  return [
    s.lastTick ?? '',
    String(s.day ?? ''),
    String(s.hour ?? ''),
    String(s.dayHours ?? ''),
    s.lastDeployAt ?? '',
    (s.tickTimes ?? []).length,
    s.plan?.startedAt ?? '',
    s.plan?.acts?.length ?? 0,
    s.plan?.outcome ?? '',
    s.activity ?? '',
    // piece 56: the 2D map follows his real place, facing and sitting too
    s.place ?? '',
    String(s.facing ?? ''),
    s.lastAction ?? '',
    s.sitting ? `${s.sitting.chair}:${s.sitting.place}:${s.sitting.at ?? ''}` : '',
    s.thought ?? '',
    s.finished?.length ?? 0,
    // a new painting, page or note is a new row in the list the person reads
    ((s as unknown as { made?: { id?: string }[] }).made ?? []).length,
    ((s as unknown as { made?: { id?: string; note?: { verdict?: string; works?: string } }[] }).made ?? [])
      .map((m) => `${m.id}:${m.note?.verdict ?? 'none'}:${m.note?.works ?? ''}`)
      .join(','),
    s.activityAt ?? '',
    s.paintPending
      ? `${s.paintPending.id}:${s.paintPending.judgeOutcome ?? ''}:${s.paintPending.judgeReason ?? ''}:${s.paintPending.judgeAttempts ?? 0}`
      : '',
    (s.paintQueue ?? []).map((q) => `${q.id}:${q.lastError}:${q.nextTryAt}`).join(','),
    s.thoughtLog?.length ?? 0,
    // a 30-minute diary or painting beat changes the journal or the queue
    (s.journal ?? []).map((j) => `${j.at}:${j.source ?? ''}:${j.text ?? ''}`).join(','),
    ((s as unknown as { journaling?: { at?: string; who?: string; text?: string }[] }).journaling ?? [])
      .map((j) => `${j.at ?? ''}:${j.who ?? ''}:${j.text ?? ''}`)
      .join(','),
    s.existenceBeats ? `${s.existenceBeats.lastSlot ?? ''}:${s.existenceBeats.beats?.length ?? 0}:${(s.existenceBeats.beats ?? []).slice(-1).map((b) => `${b.slot}:${b.kind}:${b.status}:${b.journalAt ?? b.paintingId ?? ''}`).join('')}` : '',
    s.chat?.length ?? 0,
    (s.chat ?? []).map((c) => `${c.at}:${c.open ? 1 : 0}:${c.answer ?? ''}`).join(','),
    s.ask?.text ?? '',
    s.ask?.answer ?? '',
    s.parkboard ? `${s.parkboard.at}:${s.parkboard.text}` : '',
    // a wall, a planted seed or a settled request is a new thing to draw
    ((s as unknown as { yard?: { changes?: unknown[] } }).yard?.changes ?? []).length,
    // fewer sticks, stones and weeds, a swept path, or a tidy job moving
    s.world?.tidy ? `${s.world.tidy.after.sticks}/${s.world.tidy.after.stones}/${s.world.tidy.after.weeds}/${s.world.tidy.pathSwept ? 1 : 0}/${s.world.tidy.job?.active ? 1 : 0}` : '',
    ((s as unknown as { hisRequests?: { id?: string; status?: string }[] }).hisRequests ?? [])
      .map((r) => `${r.id}:${r.status}`)
      .join(','),
    ((s as unknown as { hisAsks?: { id?: string; answer?: string; answeredAt?: string }[] }).hisAsks ?? [])
      .map((a) => `${a.id}:${a.answer ?? ''}:${a.answeredAt ?? ''}`)
      .join(','),
    // a hole, a mound, the bucket or the wheelbarrow moving is a new thing to draw
    sandboxSignature(s.sandbox ?? s.world?.sandbox),
    // the story-so-far line and purpose come from state/soul.json, separate from creature.json
    soulMem?.ongoing ?? '',
    soulMem?.purpose ? `${soulMem.purpose.words ?? ''}:${soulMem.purpose.at ?? ''}:${soulMem.purpose.day ?? ''}:${soulMem.purpose.changedBy ?? ''}` : '',
    // a new dream is a new line in the diary page
    ((s as unknown as { dreams?: { at?: string; words?: string; fromDay?: string }[] }).dreams ?? [])
      .slice(0, 2)
      .map((d) => `${d.at ?? ''}:${d.words ?? ''}:${d.fromDay ?? ''}`)
      .join(','),
    // Cog's real place and act, and the shared yard feed, newest last
    s.neighbour
      ? `${s.neighbour.name}:${s.neighbour.place}:${s.neighbour.facing}:${s.neighbour.lastAction}:${s.neighbour.activity}:${s.neighbour.thought}:${s.neighbour.shelves?.DID?.length ?? 0}:${s.neighbour.shelves?.LIKE?.length ?? 0}`
      : '',
    (s.neighbours ?? [])
      .map(
        (r) =>
          `${r.id}:${r.name}:${r.place}:${r.facing}:${r.lastAction}:${r.activity}:${r.thought}:${r.shelves?.DID?.length ?? 0}:${r.shelves?.LIKE?.length ?? 0}:${(r.chat ?? []).length}:${(r.chat ?? []).slice(-1)[0]?.text ?? ''}:${(r.thoughts ?? []).length}`,
      )
      .join(','),
    (s.sharedJobs ?? []).slice(-2).map((j) => `${j.id}:${j.workers.join('+')}:${j.result}`).join(','),
    (s.robotEvents ?? []).map((e) => `${e.id}:${e.at}:${e.kind}:${e.title}:${(e.lines ?? []).map((l) => `${l.who}=${l.text}`).join(';')}`).join(','),
    s.cafePicture ? `${s.cafePicture.at}:${s.cafePicture.title}:${s.cafePicture.painted ? 1 : 0}:${s.cafePicture.imageUrl ?? ''}` : '',
    // piece 78: showings, ideas, objections, circles and their real customs
    (s.showings ?? []).map((x) => `${x.id}:${x.outcome}:${x.reaction ?? ''}:${x.response ?? ''}`).join(','),
    (s.ideas ?? []).map((i) => `${i.id}:${i.active ? 1 : 0}:${i.words}:${i.holders.map((h) => `${h.name}=${h.words}`).join(';')}:${i.objections.map((o) => `${o.name}=${o.words}`).join(';')}:${i.circleId ?? ''}`).join(','),
    (s.circles ?? []).map((c) => `${c.id}:${c.status}:${c.members.join('+')}:${c.custom}:${c.left.map((l) => `${l.name}=${l.why}`).join(';')}:${c.customs.length}`).join(','),
    // piece 79: rules, votes, repeal votes and today's follows and breaks
    (s.rules ?? []).map((r) => `${r.id}:${r.status}:${r.votes.map((v) => `${v.name}=${v.vote}:${v.why}`).join(';')}:${r.tally?.yes ?? 0}/${r.tally?.no ?? 0}/${r.tally?.none ?? 0}:${r.followed.length}/${r.broken.length}:${r.repeal ? `${r.repeal.result ?? 'open'}:${r.repeal.votes.map((v) => `${v.name}=${v.vote}:${v.why}`).join(';')}` : ''}`).join(','),
    // piece 80: customs, beliefs, cults, rites and society history
    (s.customs ?? []).map((c) => `${c.id}:${c.status}:${c.count}:${c.lastDay}`).join(','),
    (s.beliefs ?? []).map((b) => `${b.id}:${b.status}:${b.support}/${b.memberCount}:${b.positions.map((p) => `${p.name}=${p.stance}`).join(';')}`).join(','),
    (s.cults ?? []).map((c) => `${c.id}:${c.status}:${c.rites.map((r) => `${r.id}:${r.kept.length}/${r.missed.length}/${r.conflicts.length}`).join(';')}`).join(','),
    (s.religions ?? []).map((r) => `${r.id}:${r.status}:${r.founder}:${r.followers.join('+')}:${r.joined.length}/${r.left.length}:${r.rites.map((x) => `${x.id}:${x.kept.length}/${x.missed.length}`).join(';')}`).join(','),
    (s.societyHistory ?? []).length,
    // piece 81: the shared computer, its current sitter, questions, learnings, tells and disagreements
    s.computer
      ? `${s.computer.at?.name ?? ''}:${s.computer.at?.sessionId ?? ''}:${s.computer.waiting?.length ?? 0}:${s.computer.questions?.length ?? 0}:${s.computer.sessions?.length ?? 0}:${s.computer.learnings?.length ?? 0}:${s.computer.tells?.length ?? 0}:${s.computer.disagreements?.length ?? 0}:${s.computer.screen?.text ?? ''}:${s.computer.screenHistory?.length ?? 0}`
      : '',
  ].join('|')
}

let lastPulse = ''

/** The file, once, for whoever asks. Never more than one read at a time. */
export async function loadLive(): Promise<Live | null> {
  if (inFlight) return live
  inFlight = true
  try {
    const q = new URLSearchParams(location.search).get('state')
    const url = q || localFile('/state/creature.json') || `${STATE_URL}?t=${Date.now()}`
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return null
    const next = (await res.json()) as Live
    // His file comes from a cache that answers for minutes. The live card is the
    // same acts, written as they happen, so a strip is seconds behind him.
    // A page pointed at its own state file shows that file, not the live card.
    const card = q ? null : await readLiveCard()
    if (card && card.at && typeof card.at === 'string') {
      const cardAt = Date.parse(card.at)
      const fileAt = next.activityAt ? Date.parse(next.activityAt) : 0
      if (Number.isFinite(cardAt) && cardAt >= fileAt) Object.assign(next, card)
    }
    ;(next as unknown as { yard?: { changes: unknown[] } }).yard = await readYard()
    const soul = await readSoul()
    if (soul) (next as unknown as { soul?: Record<string, unknown> }).soul = soul
    // piece 54: the live card carries each robot's own talk, so a reply lands
    // on the robot page in seconds even while the state file is cached
    const robotChat = (card as { robotChat?: { id?: string; chat?: { at?: string; from?: string; text?: string }[] }[] } | null)?.robotChat
    if (Array.isArray(robotChat) && Array.isArray(next.neighbours)) {
      for (const r of next.neighbours) {
        const liveChat = robotChat.find((c) => c && c.id === r.id)?.chat
        if (Array.isArray(liveChat) && liveChat.length) {
          r.chat = liveChat.map((c) => ({
            at: String(c.at ?? ''),
            from: c.from === 'robot' ? ('robot' as const) : ('person' as const),
            text: String(c.text ?? ''),
          }))
        }
      }
    }
    live = next
    return next
  } catch {
    return null
  } finally {
    inFlight = false
  }
}

/**
 * Call `cb` with his file now if there is one, and again each time a block or a
 * line he made really changes. Not on every poll: a minute of the same file is
 * one repaint, not sixty.
 */
export function onLive(cb: (s: Live) => void): void {
  listeners.push(cb)
  if (live) cb(live)
}

/** Read his file now and tell the listeners if something changed. Used while a
 *  robot page is open so a typed line and its reply show up in seconds. */
export async function refreshLive(): Promise<void> {
  const next = await loadLive()
  if (next) publish(next)
}

function publish(s: Live): void {
  const p = pulse(s)
  if (p === lastPulse) return
  lastPulse = p
  for (const cb of listeners) cb(s)
}

/* ------------------------------------------------------------ the worker --- */

/** How old the last worker run is. Not decoration: it is the difference between alive and only drawn. */
function worker(s: Live | null): void {
  const node = document.getElementById('workerState')
  if (!node) return
  const wrote = s?.lastTick ? Date.parse(s.lastTick) : NaN
  if (!Number.isFinite(wrote)) {
    const text = 'no worker has written to him yet'
    if (node.textContent !== text) node.textContent = text
    node.className = 'worker off'
    return
  }
  const sec = Math.max(0, Math.round((Date.now() - wrote) / 1000))
  const min = Math.round(sec / 60)
  const live = sec < 720
  const text = live
    ? sec < 120
      ? `the worker wrote to him ${sec} s ago`
      : `the worker last ran ${min} min ago`
    : `no worker for ${min} min. The loop is not running; the clock is only a clock.`
  if (node.textContent !== text) node.textContent = text
  node.className = `worker ${live ? 'live' : 'off'}`
}

/**
 * One read a minute, and a repaint only when his file really moved.
 *
 * A read that fails is tried again in fifteen seconds, and never given up on:
 * one dropped request at load used to leave the page empty for a whole minute.
 */
let fails = 0
let retry: number | null = null
async function poll(): Promise<void> {
  const next = await loadLive()
  if (next) {
    fails = 0
    publish(next)
  } else {
    fails += 1
    if (retry === null) {
      retry = window.setTimeout(() => {
        retry = null
        void poll()
      }, 15_000)
    }
  }
  worker(next ?? live)
}

void poll()
// A shorter read keeps neighbour walks and meeting lines close to the tick.
setInterval(poll, 15_000)
// the age of the last run moves every second, even when the file has not changed
setInterval(() => worker(live), 1_000)

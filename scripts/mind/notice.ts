import type { CreatureState } from '../../shared/types'
import { builtOf } from '../../shared/mind'
import { waitingRequest } from '../../shared/requests'
import { seenFrom } from '../../shared/yard'
import { statueOf } from '../../shared/statue'
import { spotOf } from '../../shared/zoo'
import { ownThingNoticeCandidate, ownNoticeWant } from '../../shared/own-things'
import type { OwnThingNotice } from '../../shared/types'

/**
 * One real thing in front of him, noticed before he chooses.
 *
 * Corbin's words: he should react to what is there. This reads his own state and
 * the yard, takes the first thing that is really there and still open, and says
 * it in one line. The act he picks should answer it, so each notice names the acts
 * that answer it.
 *
 * The order is fixed, so the same state gives the same notice. Nothing is random
 * and nothing is invented: every line names a thing that exists in his file.
 */

export type Notice = {
  /** the thing he noticed, in his own words */
  line: string
  /** the acts that answer it */
  want: string[]
  /** what it is about, for the record */
  about: string
  /** the true own-thing notice behind this line, when it is one */
  ownThing?: OwnThingNotice
}

type Journal = { at: string; text: string; struck?: boolean }[]
type Board = { at: string; text: string }[]
type Made = { at: string; kind: string; title?: string; seenAt?: string }
type Change = { at: string; what?: string; kind?: string; place?: string }

const at = (v: { at?: string } | undefined): number => (v?.at ? Date.parse(v.at) : 0)
const days = (hours: number): number => hours * 3_600_000

export function noticeOf(state: CreatureState, now: Date = new Date()): Notice | null {
  const t = now.getTime()
  const host = state as unknown as { journal?: Journal; board?: Board; made?: Made[]; yardChanges?: Change[] }
  const journal = host.journal ?? []
  const board = host.board ?? []
  const made = host.made ?? []
  const changes = host.yardChanges ?? []

  // his own request, still waiting, is the loudest thing in the yard
  const waiting = waitingRequest(state)
  if (waiting)
    return {
      line: `Your own request is still waiting: "${waiting.text ?? ''}".`,
      want: ['settle', 'obey'],
      about: 'request',
    }

  // one of his own real things, near him or in a recent look: a page, a
  // painting, a built wish or a board pin he wrote himself
  const own = ownThingNoticeCandidate(state, now)
  if (own)
    return {
      line: own.line,
      want: ownNoticeWant(own.kind),
      about: 'own-thing',
      ownThing: own,
    }

  // a picture he judged weak, or one he painted days ago and has not looked at
  const pictures = made.filter((m) => m.kind === 'painting')
  const old = [...pictures].reverse().find((p) => !p.seenAt && t - at(p) > days(36))
  if (old)
    return {
      line: `"${old.title}" is from another day and you have not looked at it since.`,
      want: ['examine', 'turn', 'paint'],
      about: 'painting',
    }

  // the pot: a seed at day two, or soil that has gone dry
  for (const w of builtOf(state)) {
    const pot = w.pot
    if (!pot || pot.dead) continue
    const planted = at(pot) || Date.parse(pot.plantedAt ?? '')
    const ageDays = Number.isFinite(planted) ? Math.floor((t - planted) / 86_400_000) : 0
    const dry = pot.lastWateredAt ? (t - Date.parse(pot.lastWateredAt)) / 3_600_000 > 20 : true
    if (ageDays >= 2 && ageDays <= 4)
      return {
        line: `The ${pot.seed} is at day ${ageDays}. ${dry ? 'The soil is dry to the touch.' : 'It is standing up straighter than yesterday.'}`,
        want: dry ? ['water', 'pots', 'prune'] : ['prune', 'pots', 'look'],
        about: 'pot',
      }
    if (dry)
      return {
        line: `The ${pot.seed} is dry. The leaves have gone soft at the edges.`,
        want: ['water', 'prune', 'pots'],
        about: 'pot',
      }
  }

  // something he built or shifted, still standing from another day
  const lastChange = [...changes].reverse().find((c) => t - at(c) > days(10))
  if (lastChange)
    return {
      line: `${lastChange.what ? `The ${lastChange.what} you ${lastChange.kind === 'shift' ? 'carried there' : 'made'} is still where you left it` : 'What you made last is still there'}.`,
      want: ['look', 'build', 'dig', 'scrape'],
      about: 'yard',
    }

  // a note of his own that still asks something
  const lastNote = [...journal].reverse().find((j) => !j.struck)
  if (lastNote && t - at(lastNote) > days(6))
    return {
      line: `Your own note from ${lastNote.at.slice(0, 10)} still says: "${lastNote.text.slice(0, 80)}".`,
      want: ['readback', 'write', 'strike'],
      about: 'note',
    }

  // the board, when it has grown
  if (board.length >= 3)
    return {
      line: `The board has ${board.length} lines on it, and you have not read them today.`,
      want: ['readboard', 'unpin', 'pin'],
      about: 'board',
    }

  // the stone, when it is unfinished
  const statue = statueOf(state)
  if (statue && statue.stage < 5)
    return {
      line: `The stone in the sand is still ${statue.stage ? `at step ${statue.stage}` : 'a block'}, and it is dry where the chisel went in.`,
      want: ['sculpt', 'scrape'],
      about: 'stone',
    }

  // the nearest real thing, from where he stands
  const spot = state.spot ?? { x: spotOf('middle').x, z: spotOf('middle').z }
  const thing = seenFrom(spot.x, spot.z, 14).filter((x) => x.kind !== 'sky' && x.kind !== 'light')[0]
  if (thing)
    return {
      line: `${thing.name} is close by: ${thing.note}`,
      want: ['look', 'pickup', 'follow'],
      about: 'thing',
    }
  return null
}

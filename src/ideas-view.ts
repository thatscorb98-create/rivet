/**
 * Piece 78: the Ideas pane, the robot-to-robot feed and each robot's page.
 *
 * Everything here reads real state only: showings, ideas, objections, circles
 * and their real customs. No words are invented on the page.
 */

import type { Belief, Circle, ComputerAttempt, ComputerDisagreement, ComputerLearning, ComputerTell, CreatureState, Cult, Custom, GalleryEntry, Idea, MindChange, PaintingCopy, Religion, RiteDayLog, Rule, RuleAct, RuleTally, RuleVote, Showing, SharedIdea } from '../shared/types'
import { spotOf } from '../shared/zoo'
import { healthLine } from '../shared/health'
import { isValidBeliefName, isValidReligionName, religionProgress, shortBeliefPhrase } from '../shared/religion'
import { todayFeed } from '../shared/today'
import { onLive } from './mind-view'
import { drawPicture } from './picture'
import { distinctDiaryEntries } from './diary'
import { galleryCaptionOf, galleryTitleOf } from '../shared/painting-talk'

type RobotKey = 'rivet' | 'cog' | 'pip' | 'moss' | 'ruby'
const ROBOT_KEYS: RobotKey[] = ['rivet', 'cog', 'pip', 'moss', 'ruby']
const ROBOTS: Record<RobotKey, { name: string; colour: string; hex: string }> = {
  rivet: { name: 'Rivet', colour: 'silver', hex: '#9aa1a8' },
  cog: { name: 'Cog', colour: 'brass', hex: '#c79a5b' },
  pip: { name: 'Pip', colour: 'blue', hex: '#5b9bd5' },
  moss: { name: 'Moss', colour: 'green', hex: '#6fa35a' },
  ruby: { name: 'Ruby', colour: 'red', hex: '#d9664f' },
}

const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const clean = (v: unknown, max = 500): string => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

/** Piece 87: show the short belief phrase in place of the old long source text. */
function shortenBeliefText(s: CreatureState, raw: unknown): string {
  let out = clean(raw, 900)
  if (!out) return out
  for (const b of s.beliefs ?? []) {
    if (!b || !b.words) continue
    const short = clean(b.words, 160)
    const srcs: string[] = [String(b.source ?? ''), ...(b.customs ?? []).map((x) => String(x ?? ''))]
    for (const src of srcs) {
      if (src && src.length > short.length + 12 && out.includes(src)) out = out.split(src).join(short)
    }
  }
  return out
}

const timeOf = (iso?: string | null): string => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const newestFirst = <T extends { at?: string }>(list: T[] | undefined): T[] =>
  [...(list ?? [])].filter(Boolean).sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))

const labelOf = (key: unknown): string => spotOf(String(key ?? 'middle') as Parameters<typeof spotOf>[0]).label

const nameOf = (s: CreatureState, key: RobotKey): string => {
  if (key === 'rivet') return clean(s.name || 'Rivet', 40) || 'Rivet'
  return (s.neighbours ?? []).find((r) => r && r.id === key)?.name || ROBOTS[key].name
}

function circleSentence(c: Circle): string {
  const members = c.members.length ? c.members.join(', ') : 'no members'
  const base = `${c.name}${c.status === 'ended' ? ' ended' : ''}: ${c.custom}. Members: ${members}.`
  const lastLeft = c.left.length ? ` Last left: ${c.left[c.left.length - 1].name} said "${c.left[c.left.length - 1].why}".` : ''
  return `${base}${lastLeft}`
}

function showingSentence(x: Showing): string {
  if (x.outcome === 'busy') return `${x.from} wanted to show ${x.to} "${x.title}", but ${x.to} was busy.`
  if (x.outcome === 'refused') return `${x.from} showed ${x.to} "${x.title}". ${x.to} refused to look.`
  const reaction =
    x.reaction === 'adopt'
      ? `${x.to} took up the idea.`
      : x.reaction === 'argue' && x.objection
        ? `${x.to} argued: "${x.objection}".`
        : x.reaction === 'ignore'
          ? `${x.to} did not take up the idea.`
          : ''
  return `${x.from} showed ${x.to} "${x.title}". ${x.to} said: ${x.response || ''}${reaction ? ` ${reaction}` : ''}`
}

function renderIdeas(s: CreatureState): void {
  const host = document.getElementById('ideasList')
  if (host) {
    const live = newestFirst((s.ideas ?? []).filter((i) => i && i.active))
    if (!live.length) {
      host.innerHTML = '<p class="none">no live ideas yet. a robot can form one after a thought or a showing.</p>'
    } else {
      host.innerHTML = live
        .map((i) => {
          const circle = (s.circles ?? []).find((c) => c && c.ideaId === i.id && c.status === 'live')
          const holders = i.holders.map((h) => `${esc(h.name)} (${esc(h.words)})`).join(', ')
          const credited = i.holders
            .filter((h) => h.creditedTo && h.creditedTo !== h.name)
            .map((h) => `${esc(h.name)} credited ${esc(h.creditedTo)}`)
            .join(', ')
          const objections = i.objections.length
            ? `<div class="ideaMeta">objects: ${i.objections.map((o) => `${esc(o.name)}: "${esc(o.words)}"`).join('; ')}</div>`
            : ''
          const circleHtml = circle
            ? `<div class="ideaMeta">circle: ${esc(circle.name)} · custom: ${esc(circle.custom)} · members: ${esc(circle.members.join(', ') || 'none')}</div>`
            : ''
          return `<div class="ideaRow"><div class="ideaWords">${esc(i.words)}</div><div class="ideaMeta">first said by ${esc(i.by)}${credited ? ` · ${credited}` : ''}</div><div class="ideaMeta">held by ${holders || 'nobody'}</div>${objections}${circleHtml}<div class="ideaMeta">why: ${esc(i.why)}</div></div>`
        })
        .join('')
    }
  }
  const feed = document.getElementById('robotFeed')
  if (feed) {
    const rows = newestFirst(
      (s.robotEvents ?? []).filter((e) => e && (e.kind === 'showing' || e.kind === 'idea' || e.kind === 'circle')),
    ).slice(0, 30)
    if (!rows.length) {
      feed.innerHTML = '<p class="none">no showings, ideas or circles yet.</p>'
    } else {
      feed.innerHTML = rows
        .map(
          (e) =>
            `<div class="feedRow"><div class="feedWhen">${esc(timeOf(e.at))}${e.placeLabel ? ` · ${esc(e.placeLabel)}` : ''}</div><div class="feedText">${esc(e.title)}</div></div>`,
        )
        .join('')
    }
  }
}

const VOTE_WORD: Record<string, string> = { yes: 'yes', no: 'no', none: 'no opinion' }

function votesTally(votes: RuleVote[] | undefined): RuleTally {
  const t: RuleTally = { yes: 0, no: 0, none: 0, voted: 0 }
  for (const v of votes ?? []) {
    if (!v) continue
    if (v.vote === 'yes') t.yes += 1
    else if (v.vote === 'no') t.no += 1
    else t.none += 1
    t.voted += 1
  }
  return t
}

function tallyWords(t: RuleTally | undefined): string {
  if (!t) return 'no tally yet'
  return `${t.yes} yes, ${t.no} no and ${t.none} no opinion`
}

function voteLines(votes: RuleVote[] | undefined): string {
  const list = votes ?? []
  if (!list.length) return '<div class="ruleMeta">no votes yet.</div>'
  return `<div class="ruleVotes">${list
    .map((v) => `<div class="voteLine"><b>${esc(v.name)} voted ${esc(VOTE_WORD[v.vote] ?? v.vote)}</b>: "${esc(v.why)}"</div>`)
    .join('')}</div>`
}

function ruleSentence(r: Rule): string {
  const t = r.tally ? tallyWords(r.tally) : ''
  if (r.status === 'passed') {
    return `passed on day ${esc(r.passedDay ?? r.decidedDay ?? r.day)} with ${esc(t)}; proposed by ${esc(r.by)} on day ${esc(r.day)}; followed ${r.followed.length} times and broken ${r.broken.length} times`
  }
  if (r.status === 'failed') {
    return `failed on day ${esc(r.decidedDay ?? r.day)} with ${esc(t)}; proposed by ${esc(r.by)} on day ${esc(r.day)}`
  }
  if (r.status === 'repealed') {
    const rt = r.repeal?.tally ? tallyWords(r.repeal.tally) : ''
    return `repealed on day ${esc(r.repealedDay ?? r.day)} with ${esc(rt)}; passed on day ${esc(r.passedDay ?? r.day)}; followed ${r.followed.length} times and broken ${r.broken.length} times`
  }
  if (r.status === 'lapsed') {
    return `lapsed on day ${esc(r.lapsedDay ?? r.day)} after three days with no one following it; passed on day ${esc(r.passedDay ?? r.day)}; proposed by ${esc(r.by)}`
  }
  return ''
}

function renderSociety(s: CreatureState): void {
  const healthHost = document.getElementById('societyHealth')
  if (healthHost) healthHost.textContent = healthLine(s, Date.now())
  // Piece 88: one plain today feed, newest first, from real stored records only.
  const todayHost = document.getElementById('societyToday')
  if (todayHost) {
    const feed = todayFeed(s)
    if (!feed.length) {
      todayHost.innerHTML = '<p class="none">no events yet today.</p>'
    } else {
      const shown = feed.slice(0, 10)
      const lines = shown
        .map((line) => `<div class="todayLine"><span class="todayWhen">${esc(timeOf(line.at))}</span>${esc(line.text)}</div>`)
        .join('')
      const more = feed.length > shown.length ? `<p class="none">${feed.length - shown.length} more real events today are kept in the history.</p>` : ''
      todayHost.innerHTML = lines + more
    }
  }
  // Piece 88: live idea cards with holder count, reasons and shared ideas.
  const ideasHost = document.getElementById('societyIdeas')
  if (ideasHost) {
    const live = (s.ideas ?? []).filter((i): i is Idea => Boolean(i) && i.active)
    const sharedOf = (idea: Idea): SharedIdea | null => (s.sharedIdeas ?? []).find((x) => x && x.ideaId === idea.id && x.status === 'live') ?? null
    const ordered = live.slice().sort((a, b) => Number(Boolean(sharedOf(b))) - Number(Boolean(sharedOf(a))) || Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
    ideasHost.innerHTML = ordered.length
      ? ordered
          .map((idea) => {
            const shared = sharedOf(idea)
            const positions = (idea.positions ?? []).filter(Boolean)
            const support = idea.support ?? (positions.filter((p) => p.stance === 'agree').length || idea.holders?.length || 0)
            const disagree = idea.disagree ?? (positions.filter((p) => p.stance === 'disagree').length || idea.objections?.length || 0)
            const pills = `<span class="pill ${shared ? 'on' : ''}">${shared ? 'shared idea' : 'idea'}</span><span class="pill">${support} holder${support === 1 ? '' : 's'}</span><span class="pill">${disagree} disagree</span><span class="pill">held ${idea.holders?.length ?? support}/${idea.memberCount ?? support + disagree}</span>`
            const sharedHtml = shared
              ? `<div class="ideaShared">${esc(shared.name)} · founder ${esc(shared.founder)} · follower${shared.followers.length === 1 ? '' : 's'}: ${esc(shared.followers.join(', '))}</div>`
              : '<div class="ruleMeta">not a shared idea yet: three or more holders start one.</div>'
            // Piece 90: short argument thread with both sides, names, days and answers.
            const dayBit = (d: unknown): string => (Number.isFinite(Number(d)) ? ` (day ${esc(d)})` : '')
            const agreePos = positions
              .filter((p) => p.stance === 'agree')
              .slice()
              .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
            const forRows = agreePos.length
              ? agreePos.map((p) => `<div class="ideaVote"><b>${esc(p.name)} agrees${dayBit(p.day)}</b>: "${esc(p.why)}"</div>`).join('')
              : (idea.holders ?? []).map((h) => `<div class="ideaVote"><b>${esc(h.name)} agrees</b>: "${esc(h.words)}"</div>`).join('')
            const objections = (idea.objections ?? []).filter(Boolean)
            const againstRows = objections.length
              ? objections
                  .slice()
                  .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
                  .map((o) => {
                    const answerHtml = o.answer
                      ? `<div class="ideaAnswer"><b>${esc(o.answer.name)} answered (${esc(o.answer.kind)}, day ${esc(o.answer.day)})</b>: "${esc(o.answer.words)}"${o.answer.why ? `<div class="ideaWhy">why: ${esc(o.answer.why)}</div>` : ''}</div>`
                      : ''
                    return `<div class="ideaVote"><b>${esc(o.name)} disagrees${dayBit(o.day)}</b>: "${esc(o.words)}"${o.why ? `<div class="ideaWhy">why: ${esc(o.why)}</div>` : ''}${answerHtml}</div>`
                  })
                  .join('')
              : positions
                  .filter((p) => p.stance === 'disagree')
                  .slice()
                  .sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
                  .map((p) => `<div class="ideaVote"><b>${esc(p.name)} disagrees${dayBit(p.day)}</b>: "${esc(p.why)}"</div>`)
                  .join('')
            const positionHtml = `<div class="ideaSide ideaFor"><div class="ideaSideLabel">for</div>${forRows || '<div class="ruleMeta">no one is for this idea yet.</div>'}</div><div class="ideaSide ideaAgainst"><div class="ideaSideLabel">against</div>${againstRows || '<div class="ruleMeta">no one is against this idea yet.</div>'}</div>`
            const circle = (s.circles ?? []).find((c) => c && c.ideaId === idea.id && c.status === 'live')
            const circleHtml = circle ? `<div class="ruleMeta">circle: ${esc(circle.name)} · ${esc(circle.custom)} · members: ${esc(circle.members.join(', ') || 'none')}</div>` : ''
            return `<div class="ideaCard"><div class="ideaWords">${esc(idea.words)}</div><div class="pillRow">${pills}</div>${sharedHtml}<div class="ruleMeta">first holder: ${esc(idea.by || 'unknown')} · subject: ${esc(idea.subject || 'unknown')}</div>${circleHtml}<div class="ideaVotes">${positionHtml}</div></div>`
          })
          .join('')
      : '<p class="none">no live ideas yet.</p>'
  }
  const rules = (s.rules ?? []).filter((r): r is Rule => Boolean(r))
  const openHost = document.getElementById('societyOpen')
  if (openHost) {
    const openP = rules.find((r) => r.status === 'open')
    const openR = rules.find((r) => r.status === 'passed' && r.repeal && !r.repeal.result)
    if (openP) {
      const t = votesTally(openP.votes)
      openHost.innerHTML = `<div class="ruleCard"><div class="ruleWords">${esc(openP.words)}</div><div class="ruleMeta">proposed by ${esc(openP.by)} on day ${esc(openP.day)}</div><div class="ruleMeta">why: ${esc(openP.why)}</div>${voteLines(openP.votes)}<div class="ruleMeta">tally: ${esc(tallyWords(t))} · ${t.voted} of 3 votes needed</div></div>`
    } else if (openR && openR.repeal) {
      const t = votesTally(openR.repeal.votes)
      openHost.innerHTML = `<div class="ruleCard"><div class="ruleWords">repeal the rule: "${esc(openR.words)}"</div><div class="ruleMeta">proposed by ${esc(openR.repeal.by)} on day ${esc(openR.repeal.day)}</div><div class="ruleMeta">why: ${esc(openR.repeal.why)}</div>${voteLines(openR.repeal.votes)}<div class="ruleMeta">tally: ${esc(tallyWords(t))} · ${t.voted} of 3 votes needed</div></div>`
    } else {
      openHost.innerHTML = '<p class="none">no open proposal or repeal vote right now.</p>'
    }
  }
  const liveHost = document.getElementById('societyLive')
  if (liveHost) {
    const live = rules.filter((r) => r.status === 'passed')
    if (!live.length) {
      liveHost.innerHTML = '<p class="none">no live rules yet.</p>'
    } else {
      liveHost.innerHTML = live
        .map((r) => {
          const followed = (r.followed ?? []).filter(Boolean)
          const broken = (r.broken ?? []).filter(Boolean)
          const namesOf = (list: RuleAct[]): string[] => Array.from(new Set(list.map((x) => String(x.name ?? '')).filter(Boolean)))
          const followedNames = namesOf(followed)
          const brokenNames = namesOf(broken)
          const allActs = [
            ...followed.map((x) => ({ ...x, kind: 'follow' as const })),
            ...broken.map((x) => ({ ...x, kind: 'break' as const })),
          ].sort((a, b) => Date.parse(String(a.at ?? '')) - Date.parse(String(b.at ?? '')))
          const actsHtml = allActs.length
            ? allActs.slice(-8).map((x) => `<div class="ruleAct ${x.kind === 'break' ? 'break' : 'follow'}">day ${esc(x.day)} · ${esc(x.text)}${x.reason && !String(x.text).includes(x.reason) ? ` — ${esc(x.reason)}` : ''}</div>`).join('')
            : '<div class="ruleMeta">no real act has followed or broken it yet.</div>'
          const t = votesTally(r.votes)
          const countsHtml = `<div class="ruleMeta ruleCounts">followed: <b>${followed.length}</b>${followedNames.length ? ` (${esc(followedNames.join(', '))})` : ''} · broken: <b>${broken.length}</b>${brokenNames.length ? ` (${esc(brokenNames.join(', '))})` : ''}</div>`
          return `<div class="ruleCard"><div class="ruleWords">${esc(r.words)}</div><div class="ruleMeta">proposed by ${esc(r.by)} on day ${esc(r.day)}; why: ${esc(r.why)}</div><div class="ruleMeta">passed with ${esc(tallyWords(t))} · tally: ${t.yes} yes, ${t.no} no, ${t.none} none</div>${countsHtml}${actsHtml}${voteLines(r.votes)}</div>`
        })
        .join('')
    }
  }
  const historyHost = document.getElementById('societyHistory')
  if (historyHost) {
    const decided = rules
      .filter((r) => r.status !== 'open')
      .sort((a, b) => Date.parse(String(b.decidedAt ?? b.at ?? '')) - Date.parse(String(a.decidedAt ?? a.at ?? '')))
    if (!decided.length) {
      historyHost.innerHTML = '<p class="none">no decided rules yet.</p>'
    } else {
      historyHost.innerHTML = decided
        .slice(0, 16)
        .map(
          (r) =>
            `<div class="ruleCard"><div class="ruleWords">${esc(r.words)}</div><div class="ruleMeta">${esc(ruleSentence(r))}</div><div class="ruleMeta">${esc(r.status)}</div>${voteLines(r.votes)}${
              r.repeal
                ? `<div class="ruleMeta">repeal by ${esc(r.repeal.by)} on day ${esc(r.repeal.day)}: "${esc(r.repeal.why)}"</div>${voteLines(r.repeal.votes)}`
                : ''
            }</div>`,
        )
        .join('')
    }
  }

  // Piece 80: live customs, beliefs with support and reasons, cults with rites,
  // and society history with join, leave and dissolve reasons.
  const customHost = document.getElementById('societyCustoms')
  if (customHost) {
    const live = (s.customs ?? []).filter((c): c is Custom => Boolean(c) && c.status === 'live')
    customHost.innerHTML = live.length
      ? live
          .map(
            (c) =>
              `<div class="ruleCard"><div class="ruleWords">${esc(c.words)}</div><div class="pillRow"><span class="pill on">${esc(c.circleName)}</span><span class="pill">${c.memberCount} members</span><span class="pill">done ${c.count} times</span><span class="pill">days ${esc(c.firstDay)} to ${esc(c.lastDay)}</span></div><div class="ruleMeta">members: ${esc(c.members.join(', '))} · days: ${esc(c.days.join(', '))} · at ${esc(c.placeLabel)}</div><div class="ruleMeta">from real events: ${esc(c.occurrences.slice(-3).map((o) => `${o.source} ${o.sourceId} day ${o.day}`).join('; '))}</div></div>`,
          )
          .join('')
      : '<p class="none">no live customs yet.</p>'
  }

  const beliefHost = document.getElementById('societyBeliefs')
  if (beliefHost) {
    const beliefs = (s.beliefs ?? []).filter((b): b is Belief => Boolean(b) && isValidBeliefName(b.words))
    beliefHost.innerHTML = beliefs.length
      ? beliefs
          .map((b) => {
            const circle = (s.circles ?? []).find((c) => c && c.id === b.circleId)
            const circleName = circle?.name ?? 'the circle'
            const posHtml = (b.positions ?? [])
              .map(
                (p) =>
                  `<div class="beliefVote"><b>${esc(p.name)} ${p.stance === 'agree' ? 'agrees' : 'disagrees'}</b>: "${esc(p.why)}"</div>`,
              )
              .join('')
            const prog = religionProgress(b)
            const rests = (b.customs ?? []).map((x) => shortBeliefPhrase([x], x)).filter(Boolean)
            const sourceHtml = b.source && b.source !== b.words ? `<details class="beliefSource"><summary>full source</summary><div class="ruleMeta">${esc(b.source)}</div></details>` : ''
            return `<div class="ruleCard"><div class="ruleWords">${esc(circleName)}</div><div class="pillRow"><span class="pill ${b.status === 'live' ? 'on' : 'quiet'}">${esc(b.status)}</span><span class="pill ${prog.started ? 'on' : ''}">${esc(prog.text)}</span><span class="pill">support ${b.support} of ${b.memberCount}</span><span class="pill">${b.disagree} disagree</span></div><div class="beliefWords">${esc(b.words)}</div>${sourceHtml}<div class="ruleMeta">rests on: ${esc(rests.map((x) => `"${x}"`).join(' and '))}</div>${posHtml ? `<div class="ruleVotes">${posHtml}</div>` : '<div class="ruleMeta">no member has spoken yet.</div>'}</div>`
          })
          .join('')
      : '<p class="none">no beliefs yet.</p>'
  }

  const cultHost = document.getElementById('societyCults')
  if (cultHost) {
    const cults = (s.cults ?? []).filter((c): c is Cult => Boolean(c) && c.status === 'live')
    const today = Number(s.day)
    cultHost.innerHTML = cults.length
      ? cults
          .map((c) => {
            const belief = (s.beliefs ?? []).find((b) => b && b.id === c.beliefId)
            const ritesHtml = (c.rites ?? [])
              .map((r) => {
                const keptToday = (r.kept ?? []).find((k) => Number(k.day) === today)
                const missedToday = (r.missed ?? []).find((m) => Number(m.day) === today)
                const statusHtml = keptToday
                  ? `<div class="ruleAct follow">kept today by ${esc(keptToday.names.join(', '))}</div>`
                  : missedToday
                    ? `<div class="ruleAct break">missed today: ${esc(missedToday.why)}</div>`
                    : '<div class="ruleMeta">not kept yet today.</div>'
                const conflictHtml = (r.conflicts ?? [])
                  .filter((x) => Number(x.day) === today)
                  .map((x) => `<div class="ruleAct break">${esc(x.why)}</div>`)
                  .join('')
                return `<div class="riteRow"><div class="ruleWords">${esc(r.words)}</div><div class="ruleMeta">at ${esc(r.placeLabel)} · kept ${r.kept.length} times · missed ${r.missed.length} times</div>${statusHtml}${conflictHtml}</div>`
              })
              .join('')
            const leftHtml = (c.left ?? []).length
              ? `<div class="ruleMeta">left: ${esc(c.left.map((l) => `${l.name} on day ${l.day}: "${l.why}"`).join('; '))}</div>`
              : ''
            const started = c.startedDay ?? c.formedDay
            const founderText = c.founder || (c.religionId ? (s.religions ?? []).find((x) => x && x.id === c.religionId)?.founder : '') || 'unknown'
            const causeHtml = c.causes
              ? `<div class="ruleMeta">causes: rite ${c.causes.riteWords ? `"${esc(c.causes.riteWords)}" ` : ''}kept on day${c.causes.riteDays.length === 1 ? '' : 's'} ${esc(c.causes.riteDays.join(', '))} by ${esc(c.causes.keepers.join(', '))}</div><div class="ruleMeta">objections ignored: ${esc(c.causes.objections.map((o) => `${o.name}: "${o.why}"`).join('; ') || 'none')}</div>`
              : ''
            return `<div class="ruleCard"><div class="ruleWords">${esc(c.name)}</div><div class="pillRow"><span class="pill on">cult</span><span class="pill">started day ${esc(started)}</span><span class="pill">${c.members.length} members</span></div><div class="ruleMeta">founder: ${esc(founderText)} · members: ${esc(c.members.join(', '))}</div>${belief ? `<div class="ruleMeta">belief: "${esc(belief.words)}"</div>` : ''}${causeHtml}${ritesHtml}${leftHtml}</div>`
          })
          .join('')
      : '<p class="none">no live cults yet.</p>'
  }

  // Piece 86: religions, followers, founder, start day and own rite, plus one
  // plain history line per religion newest first with joins, leaves and its end.
  const religionHost = document.getElementById('societyReligions')
  if (religionHost) {
    const religions = (s.religions ?? []).filter((r): r is Religion => Boolean(r))
    const live = religions.filter((r) => r.status === 'live' && isValidReligionName(r.name))
    religionHost.innerHTML = live.length
      ? live
          .map((r) => {
            const rite = (r.rites ?? [])[0]
            const followers = r.followers ?? []
            const followerText = followers.length ? followers.join(', ') : 'unknown'
            const riteHtml = rite
              ? `<div class="riteRow"><div class="ruleWords">${esc(rite.words)}</div><div class="ruleMeta">rite: ${esc(rite.action || rite.words)} at ${esc(rite.placeLabel || 'unknown')} at ${Number.isFinite(Number(rite.hour)) ? `${esc(Number(rite.hour))}:00` : 'unknown'}</div></div>`
              : '<div class="ruleMeta">rite: unknown</div>'
            return `<div class="riteCard"><div class="ruleWords">${esc(r.name)}</div><div class="pillRow"><span class="pill on">religion</span><span class="pill">started day ${r.startedDay === undefined ? 'unknown' : esc(r.startedDay)}</span><span class="pill">${followers.length === 1 ? '1 follower' : `${followers.length} followers`}</span></div><div class="ruleMeta">founder: ${esc(r.founder || 'unknown')} · followers: ${esc(followerText)}</div><div class="ruleMeta">belief: ${esc((s.beliefs ?? []).find((b) => b && b.id === r.beliefId)?.words || 'unknown')}</div>${riteHtml}</div>`
          })
          .join('')
      : '<p class="none">no live religions yet. Three holders of one belief start a religion.</p>'
  }
  const religionHistoryHost = document.getElementById('societyReligionHistory')
  if (religionHistoryHost) {
    const all = [...(s.religions ?? [])].filter((r): r is Religion => Boolean(r))
    const stampOf = (r: Religion): number => {
      const times = [r.at, ...(r.joined ?? []).map((j) => j.at), ...(r.left ?? []).map((l) => l.at), r.endedAt].filter(Boolean)
      return Math.max(0, ...times.map((t) => Date.parse(String(t))).filter((n) => Number.isFinite(n)))
    }
    const sorted = all.sort((a, b) => stampOf(b) - stampOf(a) || Number(b.startedDay ?? 0) - Number(a.startedDay ?? 0))
    religionHistoryHost.innerHTML = sorted.length
      ? sorted
          .map((r) => {
            const belief = (s.beliefs ?? []).find((b) => b && b.id === r.beliefId)
            const joins = (r.joined ?? []).map((j) => `${j.name} day ${j.day}: ${shortenBeliefText(s, j.why)}`)
            const leaves = (r.left ?? []).map((l) => `${l.name} day ${l.day}: ${shortenBeliefText(s, l.why)}`)
            const ended = r.status === 'ended' || r.endedDay !== undefined
            return `<div class="religionHistoryLine"><b>${esc(r.name)}</b> · belief: ${esc(belief?.words || 'unknown')} · founder ${esc(r.founder || 'unknown')} · started day ${r.startedDay === undefined ? 'unknown' : esc(r.startedDay)} · ${r.followers?.length ?? 0} follower${(r.followers?.length ?? 0) === 1 ? '' : 's'}${joins.length ? `<div class="ruleMeta">joins: ${esc(joins.join('; '))}</div>` : '<div class="ruleMeta">joins: none yet</div>'}${leaves.length ? `<div class="ruleMeta">leaves: ${esc(leaves.join('; '))}</div>` : ''}${ended ? `<div class="ruleMeta">ended day ${r.endedDay === undefined ? 'unknown' : esc(r.endedDay)}: ${esc(r.endReason || 'no followers left')}</div>` : ''}</div>`
          })
          .join('')
      : '<p class="none">no religions yet.</p>'
  }

  // Piece 84: one real rite per cult, the day count and each day's result in plain words.
  const ritesHost = document.getElementById('societyRites')
  if (ritesHost) {
    const joinNames = (names: string[]): string => names.length <= 1 ? names.join('') : names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
    const realCult = (c: Cult): boolean => {
      if (!c || c.status !== 'live') return false
      const rite = (c.rites ?? [])[0]
      if (!rite || rite.status === 'ended') return false
      return Boolean(rite.words && rite.place && rite.action && Number.isFinite(Number(rite.hour)) && Number(rite.hour) >= 0 && Number(rite.hour) <= 23)
    }
    const realCults = (s.cults ?? []).filter((c): c is Cult => Boolean(c) && realCult(c))
    const allLogs = [...(s.riteLog ?? [])].filter(Boolean).sort((a, b) => Number(b.day) - Number(a.day) || Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
    ritesHost.innerHTML = realCults.length
      ? realCults.map((c) => {
          const rite = c.rites[0]
          const logs = allLogs.filter((e) => e.cultId === c.id && e.riteId === rite.id)
          const keptDays = Array.from(new Set([...logs.filter((e) => e.kept?.length).map((e) => Number(e.day)), ...(rite.kept ?? []).filter((k) => k.names?.length).map((k) => Number(k.day)), ...(rite.daysKept ?? []).map(Number)])).filter((d) => Number.isFinite(d)).sort((a, b) => a - b)
          const dayCount = keptDays.length
          const counts = dayCount >= 2
          const plain = `${rite.action || rite.words} at ${rite.placeLabel} at ${Number(rite.hour)}:00`
          const dayLines = logs.length
            ? logs.slice(0, 12).map((e) => {
                const members = e.members ?? []
                const kept = members.filter((m) => m.status === 'kept').map((m) => m.name)
                const skipped = members.filter((m) => m.status === 'skipped')
                const absent = members.filter((m) => m.status === 'absent')
                const parts: string[] = []
                parts.push(kept.length ? `${joinNames(kept)} kept it.` : 'no one kept it.')
                for (const m of skipped) parts.push(`${m.name} skipped it: ${m.reason}.`)
                for (const m of absent) parts.push(`${m.name} was absent: ${m.reason}.`)
                return `<div class="riteLogLine">day ${esc(e.day)}: ${esc(parts.join(' '))}</div>`
              }).join('')
            : '<div class="riteMeta">no day has been recorded for this rite yet.</div>'
          return `<div class="riteCard"><div class="riteWords">${esc(rite.words)}</div><div class="ritePlain">${esc(plain)}</div><div class="pillRow"><span class="pill ${counts ? 'on' : 'quiet'}">kept on ${esc(dayCount)} real day${dayCount === 1 ? '' : 's'}</span><span class="pill ${counts ? 'on' : 'quiet'}">${counts ? 'this is a rite' : 'not yet a rite'}</span><span class="pill">${esc(c.name)}</span></div><div class="riteMeta">${esc(rite.note || (counts ? `This rite counts: it was kept on ${dayCount} real days.` : 'A rite only counts once it is kept on 2 or more real days.'))}</div><div class="riteLogLines">${dayLines}</div></div>`
        }).join('')
      : '<p class="none">no live cult and no real rite in the yard yet. A rite is proved only on a copied fixture, never written as a fake live cult.</p>'
  }

  const societyHistoryHost = document.getElementById('societySocietyHistory')
  if (societyHistoryHost) {
    const hist = [...(s.societyHistory ?? [])].filter(Boolean).reverse()
    societyHistoryHost.innerHTML = hist.length
      ? hist
          .slice(0, 30)
          .map(
            (h) =>
              `<div class="historyLine"><b>day ${esc(h.day)} · ${esc(h.kind)}</b>${h.who ? ` · ${esc(h.who)}` : ''} — ${esc(h.text)}${h.reason ? `<div class="ruleMeta">why: ${esc(h.reason)}</div>` : ''}</div>`,
          )
          .join('')
      : '<p class="none">no society history yet.</p>'
  }

  // Piece 81/82: the shared computer at the internet cafe.
  const computer = s.computer
  const nowAt = computer?.at ?? null
  const sourceWord = (src?: string): string =>
    src === 'wikipedia-search' ? 'wikipedia search' : src === 'general-search' ? 'general search' : 'wikipedia'
  const attemptLine = (a: ComputerAttempt & { asked?: string }): string => {
    const status = a.status === null || a.status === undefined ? 'no reply' : String(a.status)
    const bits = a.ok ? '' : ` (failed${a.reason ? `: ${a.reason}` : ''})`
    return `<div class="ruleMeta attemptLine">asked about ${esc(a.asked || '')}: ${esc(sourceWord(a.source))} said ${esc(status)} at ${esc(timeOf(a.at) || a.at)} · ${esc(a.bytes)} bytes${esc(bits)}</div>`
  }
  const attemptsHtml = (attempts: ComputerAttempt[] | undefined, asked: string, outcome: string): string => {
    if (!attempts || !attempts.length) return ''
    const wrote = outcome === 'miss' ? 'got a miss and wrote no answer' : outcome === 'unanswered' ? 'wrote one line that did not answer' : 'wrote one line'
    const rows = attempts.map((a) => attemptLine({ ...a, asked })).join('')
    return `${rows}<div class="ruleMeta attemptLine">asked about ${esc(asked)}: ${esc(sourceWord(attempts[attempts.length - 1].source))} said ${esc(attempts[attempts.length - 1].status ?? 'no reply')} · ${esc(wrote)}</div>`
  }
  const compNowHost = document.getElementById('societyComputerNow')
  if (compNowHost) {
    const screen = computer?.screen ?? null
    const currentQ = (computer?.questions ?? []).find((q) => q && q.id === screen?.questionId) ?? null
    const currentSession = (computer?.sessions ?? []).slice().reverse().find((x) => x && (x.id === nowAt?.sessionId || x.questionId === screen?.questionId)) ?? null
    const cause = currentQ?.cause ?? currentSession?.cause ?? null
    const qWords = currentQ?.words ?? currentSession?.question ?? screen?.text ?? ''
    const asked = currentQ?.asked ?? currentSession?.asked ?? ''
    const waitingHtml = (computer?.waiting ?? []).filter(Boolean).map((w) => `<span class="pill">waiting: ${esc(w.name)} since ${esc(timeOf(w.since) || w.since)}</span>`).join('')
    const nowHtml = nowAt
      ? `<div class="ruleCard"><div class="pillRow"><span class="pill on">at the computer now: ${esc(nowAt.name)}</span><span class="pill">since ${esc(timeOf(nowAt.since) || nowAt.since)}</span></div><div class="ruleMeta">on screen: ${esc(screen?.text || nowAt.screen || '')}</div>${screen?.url ? `<div class="ruleMeta">page: ${esc(screen.title || '')} · ${esc(screen.url)}</div>` : ''}${waitingHtml ? `<div class="pillRow">${waitingHtml}</div>` : ''}</div>`
      : `<div class="ruleCard"><div class="ruleMeta">nobody is sitting at the computer right now.</div>${waitingHtml ? `<div class="pillRow">${waitingHtml}</div>` : ''}</div>`
    const askedPill = asked && asked !== qWords ? `<span class="pill">asked: "${esc(asked)}"</span>` : ''
    const causeHtml = cause
      ? `<div class="ruleMeta">because of ${esc(cause.kind)} ${esc(cause.ref)} on day ${esc(cause.day)}: "${esc(cause.text)}"</div>`
      : '<div class="ruleMeta">no real cause recorded.</div>'
    const diffCause = cause && asked && asked.toLowerCase() !== String(cause.text || '').toLowerCase()
      ? `<div class="ruleMeta">full cause: "${esc(cause.text)}"</div>`
      : ''
    const questionHtml = qWords
      ? `<div class="ruleCard"><div class="pillRow"><span class="pill on">current question</span>${currentSession?.use ? `<span class="pill">${esc(currentSession.use.kind)}: ${esc(currentSession.use.words)}</span>` : ''}${cause ? `<span class="pill">cause: ${esc(cause.kind)}</span>` : ''}${askedPill}</div><div class="beliefWords">${esc(qWords)}</div>${causeHtml}${diffCause}${currentSession ? attemptsHtml(currentSession.attempts, asked || currentQ?.query || '', currentSession.outcome || 'miss') : ''}</div>`
      : '<p class="none">no question on the computer yet.</p>'
    compNowHost.innerHTML = nowHtml + questionHtml
  }

  const compLearnHost = document.getElementById('societyComputerLearnings')
  if (compLearnHost) {
    const learnings = (computer?.learnings ?? []).filter((l): l is ComputerLearning => Boolean(l)).slice(-6).reverse()
    compLearnHost.innerHTML = learnings.length
      ? learnings
          .map((l) => {
            const verdict = l.outcome === 'answered' ? 'answered' : l.outcome === 'partly' ? 'partly answered' : 'unanswered'
            const ses = (computer?.sessions ?? []).find((x) => x && x.id === l.sessionId)
            const askedL = l.asked || l.question
            const askedDiff = l.asked && l.question && l.asked !== l.question ? `<div class="ruleMeta">asked: "${esc(l.asked)}" · full question: "${esc(l.question)}"</div>` : `<div class="ruleMeta">question: "${esc(l.question)}"</div>`
            return `<div class="ruleCard"><div class="ruleWords">${esc(l.title)}</div><div class="pillRow"><span class="pill ${l.outcome === 'answered' ? 'on' : 'quiet'}">${esc(verdict)}</span><span class="pill">${esc(l.robot)}</span><span class="pill">day ${esc(l.day)}</span>${l.source ? `<span class="pill">${esc(sourceWord(l.source))}</span>` : ''}</div><div class="beliefWords">${esc(l.words)}</div>${askedDiff}<div class="ruleMeta">page: ${esc(l.url)} · fetched ${esc(timeOf(l.fetchedAt) || l.fetchedAt)}${l.httpStatus ? ` · HTTP ${esc(l.httpStatus)}` : ''}</div>${ses ? attemptsHtml(ses.attempts, askedL, l.outcome) : ''}</div>`
          })
          .join('')
      : '<p class="none">no real learnings yet.</p>'
  }

  const compTellHost = document.getElementById('societyComputerTells')
  if (compTellHost) {
    const tells = (computer?.tells ?? []).filter((t): t is ComputerTell => Boolean(t)).slice(-6).reverse()
    compTellHost.innerHTML = tells.length
      ? tells
          .map(
            (t) =>
              `<div class="ruleCard"><div class="ruleWords">${esc(t.from)} told ${esc(t.to)} what was on "${esc(t.title)}"</div><div class="pillRow"><span class="pill on">hop ${esc(t.hop)}</span><span class="pill">${esc(t.originRobot)} read it</span><span class="pill">day ${esc(t.day)}</span></div><div class="ruleMeta">chain: ${esc(t.chain.map((x) => `${x.from} → ${x.to} at ${timeOf(x.at) || x.at} (${x.hop}) from ${x.pageUrl}`).join(' · '))}</div><div class="beliefWords">${esc(t.words)}</div></div>`,
          )
          .join('')
      : '<p class="none">no telling yet.</p>'
  }

  const compDisHost = document.getElementById('societyComputerDisagreements')
  if (compDisHost) {
    const list = (computer?.disagreements ?? []).filter((d): d is ComputerDisagreement => Boolean(d)).slice(-4).reverse()
    compDisHost.innerHTML = list.length
      ? list
          .map((d) => {
            const side = (title: string, x: ComputerDisagreement['a']): string =>
              `<div class="ruleMeta">${esc(title)}: ${esc(x.robot)} read "${esc(x.title)}" (${esc(x.url)}): "${esc(x.excerpt)}"</div>`
            const holds = (d.holds ?? [])
              .map((h) => `<div class="beliefVote"><b>${esc(h.name)} holds ${h.holds === 'a' ? 'the first page' : h.holds === 'b' ? 'the second page' : h.holds === 'both' ? 'both pages' : 'neither page'}</b>: "${esc(h.why)}"</div>`)
              .join('')
            return `<div class="ruleCard"><div class="ruleWords">two pages disagree about ${esc(d.topic)}</div><div class="pillRow"><span class="pill quiet">no winner picked</span><span class="pill">day ${esc(d.day)}</span></div>${side('page one', d.a)}${side('page two', d.b)}${holds || '<div class="ruleMeta">no robot has said which page it holds yet.</div>'}</div>`
          })
          .join('')
      : '<p class="none">no page disagreements yet.</p>'
  }

  // Piece 83: kept gallery pictures, copy lines and mind-change history.
  const galleryHost = document.getElementById('societyGallery')
  if (galleryHost) {
    const entries = newestFirst((s.gallery ?? []).filter((g): g is GalleryEntry => Boolean(g) && Boolean(g.drawing)))
    if (!entries.length) {
      galleryHost.innerHTML = '<p class="none">no pictures in the gallery yet.</p>'
    } else {
      galleryHost.innerHTML = `<div class="galleryGrid">${entries
        .slice(0, 6)
        .map(
          (g) =>
            `<div class="galleryCard"><canvas class="galleryCanvas" data-gid="${esc(g.id)}" width="360" height="280"></canvas><div class="pillRow"><span class="pill on galleryPill">${esc(g.by)}</span><span class="pill galleryPill">day ${esc(g.day)}</span>${g.copyOf ? '<span class="pill galleryPill">copy</span>' : ''}</div><div class="galleryCaption">${esc(galleryCaptionOf({ title: galleryTitleOf(g.caption), text: g.caption, who: g.by }))}</div><div class="galleryMeta">day ${esc(g.day)}, hour ${esc(g.hour)} · ${esc(g.shapeCount)} shapes · ${esc((g.colors ?? []).join(', '))}</div></div>`,
        )
        .join('')}</div>`
      for (const canvas of Array.from(galleryHost.querySelectorAll('canvas[data-gid]')) as HTMLCanvasElement[]) {
        const id = canvas.getAttribute('data-gid')
        const entry = entries.find((g) => g.id === id)
        const ctx = canvas.getContext('2d')
        if (entry && ctx) drawPicture(ctx, entry.drawing)
      }
    }
  }

  const copiesHost = document.getElementById('societyCopies')
  if (copiesHost) {
    const list = newestFirst((s.copies ?? []).filter((c): c is PaintingCopy => Boolean(c))).slice(0, 8)
    copiesHost.innerHTML = list.length
      ? list
          .map(
            (c) =>
              `<div class="copyCard"><div class="copyLine">${esc(c.by)} painted "${esc(c.subject)}" again after ${esc(c.originalBy)} and changed ${esc(c.difference.shapesDiffer)} shape${c.difference.shapesDiffer === 1 ? '' : 's'} and ${esc(c.difference.colorsDiffer)} colour${c.difference.colorsDiffer === 1 ? '' : 's'}.</div><div class="pillRow"><span class="pill on copyPill">${esc(c.by)}</span><span class="pill copyPill">after ${esc(c.originalBy)}</span><span class="pill copyPill">${c.source.kind === 'showing' ? 'seen at a showing' : 'seen in the gallery'}</span><span class="pill copyPill">day ${esc(c.day)}</span>${c.repainted ? '<span class="pill copyPill">repainted</span>' : ''}</div><div class="copyWords">${esc(c.takeLine)}</div><div class="copyMeta">original: ${esc(c.originalBy)}'s "${esc(c.originalCaption)}" · copied on day ${esc(c.day)}, hour ${esc(c.hour)}${c.repainted ? ` · ${esc(c.repaintedNote || 'repainted with its own choices')}` : ''}</div><div class="copyMeta">because: ${esc(c.source.text)}</div></div>`,
          )
          .join('')
      : '<p class="none">no copies painted yet.</p>'
  }

  const changesHost = document.getElementById('societyMindChanges')
  if (changesHost) {
    const list = newestFirst((s.mindChanges ?? []).filter((c): c is MindChange => Boolean(c))).slice(0, 10)
    changesHost.innerHTML = list.length
      ? list
          .map(
            (c) =>
              `<div class="mindCard"><div class="pillRow"><span class="pill on mindPill">${esc(c.who)}</span><span class="pill mindPill">day ${esc(c.day)}</span><span class="pill mindPill">${esc(c.kind.replace(/-/g, ' '))}</span></div><div class="mindWords"><b>before:</b> ${esc(c.before)}</div><div class="mindWords"><b>after:</b> ${esc(c.after)}</div><div class="mindMeta">reason: ${esc(c.why)}</div><div class="mindMeta">because of ${esc(c.cause.kind)}: ${esc(c.cause.text)} (day ${esc(c.cause.day)})</div></div>`,
          )
          .join('')
      : '<p class="none">no mind changes yet.</p>'
  }
}

function robotPageBody(s: CreatureState, key: RobotKey, tab: string): string {
  const name = nameOf(s, key)
  const robot = key === 'rivet' ? null : (s.neighbours ?? []).find((r) => r && r.id === key) ?? null
  if (tab === 'ideas') {
    const showings = newestFirst((s.showings ?? []).filter((x) => x && (x.from === name || x.to === name)))
    const ideas = newestFirst(
      (s.ideas ?? []).filter(
        (i) =>
          i &&
          (i.by === name ||
            i.holders.some((h) => h.name === name) ||
            i.objections.some((o) => o.name === name)),
      ),
    )
    const circles = newestFirst(
      (s.circles ?? []).filter(
        (c) => c && (c.members.includes(name) || c.left.some((l) => l.name === name)),
      ),
    )
    const events = newestFirst(
      (s.robotEvents ?? []).filter(
        (e) =>
          e &&
          (e.kind === 'showing' || e.kind === 'idea' || e.kind === 'circle') &&
          Array.isArray(e.who) &&
          e.who.includes(name),
      ),
    ).slice(0, 20)
    // Piece 79: rules in this robot's own story. Built from the rules themselves
    // so these lines stay even when the short event feed has moved on.
    const ruleRows: { at: string; text: string }[] = []
    const voteWord = (v: string): string => (v === 'yes' ? 'yes' : v === 'no' ? 'no' : 'no opinion')
    const tallyLine = (t?: RuleTally): string => (t ? `${t.yes} yes, ${t.no} no and ${t.none} no opinion` : 'no votes')
    for (const r of (s.rules ?? []).filter((x): x is Rule => Boolean(x))) {
      const proposalAt = r.at ?? ''
      const voted = (r.votes ?? []).some((v) => v && v.name === name)
      if (r.by === name) {
        ruleRows.push({ at: proposalAt, text: `proposed the rule "${r.words}" on day ${r.day}: "${r.why}".` })
      }
      for (const v of r.votes ?? []) {
        if (v && v.name === name) {
          ruleRows.push({ at: v.at ?? proposalAt, text: `voted ${voteWord(v.vote)} on the rule "${r.words}": "${v.why}".` })
        }
      }
      if (r.by === name || voted) {
        if (r.status === 'passed' && r.passedDay !== undefined) {
          ruleRows.push({ at: r.decidedAt ?? proposalAt, text: `The rule "${r.words}" passed on day ${r.passedDay} with ${tallyLine(r.tally)}.` })
        } else if (r.status === 'failed') {
          ruleRows.push({ at: r.decidedAt ?? proposalAt, text: `The rule "${r.words}" failed on day ${r.decidedDay ?? r.day} with ${tallyLine(r.tally)}.` })
        } else if (r.status === 'lapsed') {
          ruleRows.push({ at: r.decidedAt ?? proposalAt, text: `The rule "${r.words}" lapsed after three days with no one following it.` })
        }
      }
      for (const x of r.followed ?? []) {
        if (x && x.name === name) ruleRows.push({ at: x.at, text: x.text })
      }
      for (const x of r.broken ?? []) {
        if (x && x.name === name) ruleRows.push({ at: x.at, text: x.text })
      }
      if (r.repeal) {
        const rep = r.repeal
        if (rep.by === name) {
          ruleRows.push({ at: rep.at ?? proposalAt, text: `proposed to repeal the rule "${r.words}" on day ${rep.day}: "${rep.why}".` })
        }
        for (const v of rep.votes ?? []) {
          if (v && v.name === name) {
            ruleRows.push({ at: v.at ?? rep.at ?? proposalAt, text: `voted ${voteWord(v.vote)} on the repeal of "${r.words}": "${v.why}".` })
          }
        }
        if (rep.result) {
          ruleRows.push({
            at: rep.at ?? proposalAt,
            text: `The repeal vote on "${r.words}" ${rep.result} with ${tallyLine(rep.tally)}.`,
          })
        }
      }
    }
    // Piece 80: the robot's own beliefs and rites in its own voice.
    for (const b of (s.beliefs ?? []).filter((x): x is Belief => Boolean(x))) {
      const circle = (s.circles ?? []).find((c) => c && c.id === b.circleId)
      const pos = (b.positions ?? []).find((p) => p && p.name === name)
      const leftCircle = circle?.left?.some((l) => l.name === name)
      if (pos) {
        ruleRows.push({
          at: pos.at ?? b.at,
          text: pos.stance === 'agree' ? `I agree with our belief "${b.words}": "${shortenBeliefText(s, pos.why)}"` : `I disagree with our belief "${b.words}": "${shortenBeliefText(s, pos.why)}"`,
        })
      } else if ((circle && circle.members.includes(name)) || leftCircle) {
        ruleRows.push({ at: b.at, text: `Our circle holds the belief "${b.words}".` })
      }
    }
    for (const c of (s.cults ?? []).filter((x): x is Cult => Boolean(x))) {
      const isMember = c.members.includes(name)
      const left = (c.left ?? []).find((l) => l.name === name)
      if (!isMember && !left) continue
      if (isMember) {
        ruleRows.push({ at: c.at, text: `I joined ${c.name} on day ${c.formedDay} because I hold the belief "${(s.beliefs ?? []).find((b) => b && b.id === c.beliefId)?.words ?? ''}".` })
      }
      if (left) {
        ruleRows.push({ at: left.at, text: left.castOut ? `I was cast out of ${c.name} on day ${left.day}: "${left.why}".` : `I left ${c.name} on day ${left.day}: "${left.why}".` })
      }
      const hasRiteLog = (s.riteLog ?? []).some((e) => e && e.cultId === c.id)
      if (!hasRiteLog) {
        for (const r of c.rites ?? []) {
          if (!r) continue
          for (const k of r.kept ?? []) {
            if (k && k.names.includes(name)) ruleRows.push({ at: k.at, text: `I kept the rite "${r.words}" with ${c.name} at ${r.placeLabel} on day ${k.day}.` })
          }
          for (const m of r.missed ?? []) {
            if (m && (m.names.includes(name) || (isMember && (!m.names || m.names.length === 0)))) {
              ruleRows.push({ at: m.at, text: `I missed the rite "${r.words}" on day ${m.day}: ${m.why}.` })
            }
          }
          for (const k of r.conflicts ?? []) {
            if (!k || k.member !== name) continue
            ruleRows.push({
              at: k.at,
              text:
                k.choice === 'broke-rule'
                  ? `I broke the rule "${k.ruleWords}" to keep the rite "${r.words}" on day ${k.day}.`
                  : `I missed the rite "${r.words}" on day ${k.day} because the rule "${k.ruleWords}" forbade it.`,
            })
          }
        }
      }
    }
    // Piece 84: this robot's own kept, skipped and absent days in its own voice.
    const myRiteDays = [...(s.riteLog ?? [])]
      .filter((e): e is RiteDayLog => Boolean(e))
      .sort((a, b) => Number(b.day) - Number(a.day) || Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
    for (const e of myRiteDays) {
      const m = (e.members ?? []).find((x) => x && x.name === name)
      if (!m) continue
      const at = m.at || e.at
      if (m.status === 'kept') {
        ruleRows.push({ at, text: `I kept the rite "${e.riteWords}" with ${e.cultName} at ${e.placeLabel} on day ${e.day}.` })
      } else if (m.status === 'skipped') {
        ruleRows.push({ at, text: `I skipped the rite "${e.riteWords}" with ${e.cultName} on day ${e.day}: ${m.reason}.` })
      } else if (m.status === 'absent') {
        ruleRows.push({ at, text: `I was absent from the rite "${e.riteWords}" on day ${e.day}: ${m.reason}.` })
      }
    }
    // Piece 81/82: this robot's own question, learning and tellings at the shared computer.
    const comp = s.computer
    const sourceWord = (src?: string): string =>
      src === 'wikipedia-search' ? 'wikipedia search' : src === 'general-search' ? 'general search' : 'wikipedia'
    if (comp) {
      for (const q of (comp.questions ?? []).filter((x) => x && x.who === name)) {
        const typed = q.asked && q.asked !== q.words ? ` (I typed "${q.asked}")` : ''
        ruleRows.push({
          at: q.at,
          text: `I asked at the shared computer: "${q.words}"${typed} because of ${q.cause.kind} ${q.cause.ref}: "${q.cause.text}".`,
        })
      }
      for (const l of (comp.learnings ?? []).filter((x) => x && x.robot === name)) {
        ruleRows.push({ at: l.at, text: l.words })
      }
      for (const x of (comp.sessions ?? []).filter((z) => z && z.robot === name && z.status === 'miss')) {
        const why = x.page?.missReason || 'the page gave nothing useful to read'
        const asks = x.attempts?.length ? ` My tries were: ${x.attempts.map((a) => `${sourceWord(a.source)} said ${a.status ?? 'no reply'} at ${timeOf(a.at) || a.at}`).join('; ')}.` : ''
        ruleRows.push({ at: x.endedAt || x.startedAt, text: `I tried to look up "${x.asked || x.question || ''}" on the computer, but I found nothing useful to read (${why}).${asks} I did not make up an answer.` })
      }
      for (const t of (comp.tells ?? []).filter((z) => z && z.from === name)) {
        ruleRows.push({ at: t.at, text: t.words })
      }
      for (const t of (comp.tells ?? []).filter((z) => z && z.to === name)) {
        const root = (comp.learnings ?? []).find((l) => l && l.id === t.rootLearningId)
        ruleRows.push({ at: t.at, text: `I learned from ${t.from} what was on "${t.title}": "${t.excerpt}"${root ? ` (${root.outcome === 'answered' ? 'it answered the question' : root.outcome === 'partly' ? 'it partly answered the question' : 'it did not answer the question'})` : ''}.` })
      }
      for (const x of (comp.sessions ?? []).filter((z) => z && z.robot === name && z.use)) {
        ruleRows.push({ at: x.startedAt, text: `I used the shared computer with ${x.use!.kind} ${x.use!.words}: "${x.question || ''}".` })
      }
      for (const d of (comp.disagreements ?? []).filter((z) => z && z.holds?.some((h) => h.name === name))) {
        for (const h of d.holds.filter((z) => z && z.name === name)) {
          ruleRows.push({ at: h.at, text: `I hold ${h.holds === 'a' ? `what "${d.a.title}" says` : h.holds === 'b' ? `what "${d.b.title}" says` : h.holds === 'both' ? 'both pages' : 'neither page'}: "${h.why}".` })
        }
      }
    }
    const compMark = (t: string): boolean => /shared computer|I read on "|I told |I passed on|I learned from |I hold (what|both|neither)/.test(t)
    const sortedRules = newestFirst(ruleRows)
    const ruleFeed = sortedRules.filter((r, i) => i < 12 || compMark(r.text)).slice(0, 48)
    const section = (title: string, body: string): string =>
      `<div class="rpSection"><div class="rpHead">${esc(title)}</div>${body}</div>`
    const showingHtml = showings.length
      ? `<ul class="rpList">${showings
          .map((x) => `<li><span class="rpWhen">${esc(timeOf(x.at))}</span>${esc(showingSentence(x))}</li>`)
          .join('')}</ul>`
      : '<p class="none">no showings yet.</p>'
    const ideaHtml = ideas.length
      ? `<ul class="rpList">${ideas
          .map((i) => {
            const held = i.holders.some((h) => h.name === name)
            const ownObj = i.objections.find((o) => o.name === name)
            const circle = (s.circles ?? []).find((c) => c && c.ideaId === i.id)
            const bits = [
              `${held ? 'holds it' : 'does not hold it'}`,
              i.by === name ? 'first said it' : `first said by ${i.by}`,
              ownObj ? `argues: "${ownObj.words}"` : '',
              i.objections.length ? `objections: ${i.objections.map((o) => `${o.name}: "${o.words}"`).join('; ')}` : '',
              circle ? `${circle.name} (${circle.status}): ${circle.custom}` : '',
            ].filter(Boolean)
            return `<li><span class="rpWhen">${esc(timeOf(i.at))}</span><b>${esc(i.words)}</b> — ${esc(bits.join(' · '))}<div class="rpWhy">why: ${esc(i.why)}</div></li>`
          })
          .join('')}</ul>`
      : '<p class="none">no ideas yet.</p>'
    const circleHtml = circles.length
      ? `<ul class="rpList">${circles
          .map((c) => {
            const left = c.left.filter((l) => l.name === name)
            const customs = c.customs.map((x) => `${timeOf(x.at)}: ${x.text}`).join(' ')
            return `<li><span class="rpWhen">${esc(timeOf(c.at))}</span>${esc(circleSentence(c))}${left.length ? ` ${esc(name)} left: "${esc(left[left.length - 1].why)}".` : ''}${customs ? `<div class="rpWhy">done together: ${esc(customs)}</div>` : ''}</li>`
          })
          .join('')}</ul>`
      : '<p class="none">no circles yet.</p>'
    const feedItems = [
      ...events.map((e) => ({ at: e.at, text: e.title })),
      ...ruleFeed.map((r) => ({ at: r.at, text: r.text })),
    ].sort((a, b) => Date.parse(String(b.at ?? '')) - Date.parse(String(a.at ?? '')))
    const shown = feedItems.slice(0, 24)
    for (const x of feedItems) {
      if (compMark(x.text) && !shown.includes(x)) shown.push(x)
    }
    const feedHtml = feedItems.length
      ? `<ul class="rpList">${shown
          .map((x) => `<li><span class="rpWhen">${esc(timeOf(x.at))}</span>${esc(x.text)}</li>`)
          .join('')}</ul>`
      : '<p class="none">no showings or ideas yet.</p>'
    const ownCopies = newestFirst((s.copies ?? []).filter((c): c is PaintingCopy => Boolean(c) && c.by === name))
    const ownChanges = newestFirst((s.mindChanges ?? []).filter((c): c is MindChange => Boolean(c) && c.who === name))
    const ownCopyHtml = ownCopies.length
      ? `<ul class="rpList">${ownCopies
          .map(
            (c) =>
              `<li><span class="rpWhen">${esc(timeOf(c.at))}</span>I painted my own version of ${esc(c.originalBy)}'s "${esc(c.originalCaption)}" on day ${esc(c.day)}. ${esc(c.takeLine)} I changed ${esc(c.difference.shapesDiffer)} shape${c.difference.shapesDiffer === 1 ? '' : 's'} and ${esc(c.difference.colorsDiffer)} colour${c.difference.colorsDiffer === 1 ? '' : 's'}.${c.repainted ? ` ${esc(c.repaintedNote || 'I repainted it with my own choices.')}` : ''}<div class="rpWhy">seen: ${esc(c.source.text)}</div></li>`,
          )
          .join('')}</ul>`
      : '<p class="none">no copies painted yet.</p>'
    const ownChangeHtml = ownChanges.length
      ? `<ul class="rpList">${ownChanges
          .map(
            (c) =>
              `<li><span class="rpWhen">${esc(timeOf(c.at))}</span>I changed my mind about "${esc(c.targetWords)}" on day ${esc(c.day)}: before: ${esc(c.before)}; after: ${esc(c.after)}. ${esc(c.why)}<div class="rpWhy">because of ${esc(c.cause.kind)}: ${esc(c.cause.text)}</div></li>`,
          )
          .join('')}</ul>`
      : '<p class="none">no mind changes yet.</p>'
    return [
      section('showings', showingHtml),
      section('ideas and objections', ideaHtml),
      section('circles', circleHtml),
      section('robot-to-robot feed', feedHtml),
      section('my copies', ownCopyHtml),
      section('my mind changes', ownChangeHtml),
    ].join('')
  }
  if (tab === 'beliefs') {
    const rows: { at: string; text: string }[] = []
    for (const b of (s.beliefs ?? []).filter((x): x is Belief => Boolean(x))) {
      const pos = (b.positions ?? []).find((p) => p && p.name === name)
      if (pos) {
        rows.push({
          at: pos.at ?? b.at,
          text: pos.stance === 'agree'
            ? `I hold the belief "${b.words}". ${shortenBeliefText(s, pos.why)}`
            : `I do not hold the belief "${b.words}". ${shortenBeliefText(s, pos.why)}`,
        })
      }
    }
    for (const r of (s.religions ?? []).filter((x): x is Religion => Boolean(x))) {
      const joined = (r.joined ?? []).find((j) => j.name === name)
      const left = (r.left ?? []).find((l) => l.name === name)
      const isFollower = (r.followers ?? []).includes(name)
      const rite = (r.rites ?? [])[0]
      if (r.founder === name) {
        rows.push({ at: r.at, text: `I started ${r.name} on day ${r.startedDay}. ${rite ? `Our rite is "${rite.words}" at ${rite.placeLabel} at ${Number(rite.hour)}:00.` : ''}` })
      } else if (joined || isFollower) {
        rows.push({ at: joined?.at ?? r.at, text: `I am a follower of ${r.name}. ${joined?.why ? shortenBeliefText(s, joined.why) : ''}${rite ? ` Our rite is "${rite.words}" at ${rite.placeLabel}.` : ''}` })
      } else if (left) {
        rows.push({ at: left.at, text: `I left ${r.name} on day ${left.day}: "${shortenBeliefText(s, left.why)}".` })
      }
      if (isFollower && left) {
        rows.push({ at: left.at, text: `I left ${r.name} on day ${left.day}: "${shortenBeliefText(s, left.why)}".` })
      }
    }
    for (const c of (s.cults ?? []).filter((x): x is Cult => Boolean(x))) {
      const member = c.members.includes(name)
      const left = (c.left ?? []).find((l) => l.name === name)
      if (!member && !left) continue
      const belief = (s.beliefs ?? []).find((b) => b && b.id === c.beliefId)
      if (belief) rows.push({ at: belief.at, text: `I hold the belief "${belief.words}" with ${c.name}.` })
      if (left) rows.push({ at: left.at, text: left.castOut ? `I was cast out of ${c.name} on day ${left.day}: "${left.why}".` : `I left ${c.name} on day ${left.day}: "${left.why}".` })
    }
    for (const e of [...(s.riteLog ?? [])].filter((x): x is RiteDayLog => Boolean(x)).sort((a, b) => Number(b.day) - Number(a.day))) {
      const m = (e.members ?? []).find((x) => x && x.name === name)
      if (!m) continue
      if (m.status === 'kept') rows.push({ at: m.at || e.at, text: `I kept the rite "${e.riteWords}" with ${e.cultName} at ${e.placeLabel} on day ${e.day}.` })
      else if (m.status === 'skipped') rows.push({ at: m.at || e.at, text: `I skipped the rite "${e.riteWords}" with ${e.cultName} on day ${e.day}: ${m.reason}.` })
      else rows.push({ at: m.at || e.at, text: `I was absent from the rite "${e.riteWords}" on day ${e.day}: ${m.reason}.` })
    }
    if (!rows.length) return '<p class="none">no beliefs or rite days in my own voice yet.</p>'
    return `<div class="rpSection"><div class="rpHead">beliefs and my rite days</div><ul class="rpList">${newestFirst(rows).slice(0, 30).map((r) => `<li><span class="rpWhen">${esc(timeOf(r.at) || r.at)}</span>${esc(r.text)}</li>`).join('')}</ul></div>`
  }
  if (tab === 'diary') {
    const name = key === 'rivet' ? clean(s.name || 'Rivet', 30) || 'Rivet' : robot?.name || key
    const ownNotes = newestFirst((s.journaling ?? []).filter((j) => j && j.who === name)).map((j) => ({ at: j.at, text: j.text }))
    const journal = key === 'rivet' ? newestFirst(s.journal ?? []).map((j) => ({ at: j.at, text: j.text })) : []
    const rows = distinctDiaryEntries([...ownNotes, ...journal])
    return rows.length
      ? `<ul class="rpList">${rows.slice(0, 20).map((r) => `<li><span class="rpWhen">${esc(timeOf(r.at))}</span>${esc(clean(r.text, 500))}</li>`).join('')}</ul>`
      : '<p class="none">no diary entries yet.</p>'
  }
  if (tab === 'thoughts') {
    const rows = key === 'rivet'
      ? [{ at: s.thoughtAt ?? '', text: s.thought }, ...(s.thoughtLog ?? []).slice().reverse()]
      : [{ at: robot?.thoughtAt ?? '', text: robot?.thought }, ...(robot?.thoughts ?? []).slice().reverse()]
    const seen = new Set<string>()
    const list = rows.filter((r) => {
      const t = clean(r?.text, 400)
      if (!t || seen.has(t)) return false
      seen.add(t)
      return true
    })
    return list.length
      ? `<ul class="rpList">${list.slice(0, 20).map((r) => `<li><span class="rpWhen">${esc(timeOf(r.at))}</span>${esc(clean(r.text, 400))}</li>`).join('')}</ul>`
      : '<p class="none">no thoughts yet.</p>'
  }
  if (tab === 'asks') {
    const rows: { at?: string; text: string }[] = []
    if (key === 'rivet') {
      for (const r of s.hisRequests ?? []) rows.push({ at: r.at, text: clean(r.text, 300) })
      for (const a of s.hisAsks ?? []) rows.push({ at: a.at, text: clean(a.text, 300) })
    } else {
      for (const w of robot?.shelves?.WANT ?? []) rows.push({ at: w.at, text: clean(w.text, 300) })
    }
    return rows.length
      ? `<ul class="rpList">${newestFirst(rows).slice(0, 20).map((r) => `<li><span class="rpWhen">${esc(timeOf(r.at))}</span>${esc(r.text)}</li>`).join('')}</ul>`
      : '<p class="none">no asks yet.</p>'
  }
  if (tab === 'meetings') {
    const rows = newestFirst((s.robotEvents ?? []).filter((e) => e && e.kind === 'meeting' && Array.isArray(e.who) && e.who.includes(name)))
    return rows.length
      ? `<ul class="rpList">${rows
          .slice(0, 20)
          .map((e) => {
            const lines = (e.lines ?? []).map((l) => `<div class="rpWhy"><b>${esc(l.who)}</b> ${esc(l.text)}</div>`).join('')
            return `<li><span class="rpWhen">${esc(timeOf(e.at))} · ${esc(labelOf(e.place))}</span>${esc(e.title)}${lines}</li>`
          })
          .join('')}</ul>`
      : '<p class="none">no meetings yet.</p>'
  }
  const chat = (key === 'rivet' ? s.chat ?? [] : robot?.chat ?? []).slice(-30).reverse()
  return chat.length
    ? `<div class="robotChat">${chat
        .map(
          (c) =>
            `<div class="robotSay ${c.from === 'person' ? 'fromPerson' : 'fromRobot'}"><span class="who">${esc(c.from === 'person' ? 'you' : name)}${c.at ? ` · ${esc(timeOf(c.at))}` : ''}</span>${esc(clean(c.text, 400))}</div>`,
        )
        .join('')}</div>`
    : '<p class="none">nothing said yet.</p>'
}

function init(): void {
  const sheet = document.getElementById('bottomSheet')
  const panes = Array.from(document.querySelectorAll('#bottomSheet .pane'))
  let latest: CreatureState | null = null
  let currentRobot: RobotKey | null = null
  let robotTab = 'ideas'

  const openSheet = (paneId: string = 'paneIdeas'): void => {
    if (!sheet) return
    sheet.hidden = false
    sheet.setAttribute('aria-hidden', 'false')
    for (const p of panes) p.classList.toggle('active', p.id === paneId)
    document.getElementById('ideasSwitch')?.classList.toggle('on', paneId === 'paneIdeas')
    document.getElementById('societyBtn')?.classList.toggle('on', paneId === 'paneSociety')
  }
  const closeSheet = (): void => {
    if (!sheet) return
    sheet.hidden = true
    sheet.setAttribute('aria-hidden', 'true')
  }
  const paintRobot = (): void => {
    const page = document.getElementById('robotPage')
    const body = document.getElementById('robotBody')
    if (!page || !body || !currentRobot || !latest) return
    const name = nameOf(latest, currentRobot)
    const robot = currentRobot === 'rivet' ? null : (latest.neighbours ?? []).find((r) => r && r.id === currentRobot) ?? null
    const nameEl = document.getElementById('robotName')
    const colourEl = document.getElementById('robotColour')
    const placeEl = document.getElementById('robotPlace')
    if (nameEl) nameEl.textContent = name
    if (colourEl) colourEl.textContent = currentRobot === 'rivet' ? 'silver' : clean(robot?.colour || ROBOTS[currentRobot].colour, 30)
    if (placeEl) placeEl.textContent = `at ${labelOf(currentRobot === 'rivet' ? latest.place : robot?.place)}`
    const tabs = Array.from(document.querySelectorAll('#robotTabs [data-rtab]')) as HTMLButtonElement[]
    for (const b of tabs) {
      b.classList.toggle('on', b.dataset.rtab === robotTab)
      b.setAttribute('aria-selected', b.dataset.rtab === robotTab ? 'true' : 'false')
    }
    body.innerHTML = robotPageBody(latest, currentRobot, robotTab)
    const form = document.getElementById('robotTalkForm') as HTMLFormElement | null
    if (form) form.hidden = robotTab !== 'talk'
  }
  const openRobot = (key: RobotKey): void => {
    if (!ROBOT_KEYS.includes(key)) return
    currentRobot = key
    robotTab = 'ideas'
    const page = document.getElementById('robotPage')
    if (page) {
      page.hidden = false
      page.setAttribute('aria-hidden', 'false')
    }
    closeSheet()
    paintRobot()
  }
  const closeRobot = (): void => {
    currentRobot = null
    const page = document.getElementById('robotPage')
    if (page) {
      page.hidden = true
      page.setAttribute('aria-hidden', 'true')
    }
  }

  document.getElementById('ideasBtn')?.addEventListener('click', () => openSheet('paneIdeas'))
  document.getElementById('ideasSwitch')?.addEventListener('click', () => openSheet('paneIdeas'))
  document.getElementById('societyBtn')?.addEventListener('click', () => openSheet('paneSociety'))
  document.getElementById('panelClose')?.addEventListener('click', closeSheet)
  document.getElementById('robotClose')?.addEventListener('click', closeRobot)
  for (const b of document.querySelectorAll('.dock .chip[data-robot]')) {
    b.addEventListener('click', () => openRobot(b.getAttribute('data-robot') as RobotKey))
  }
  for (const b of document.querySelectorAll('#robotTabs [data-rtab]')) {
    b.addEventListener('click', () => {
      robotTab = b.getAttribute('data-rtab') || 'ideas'
      paintRobot()
    })
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && currentRobot) closeRobot()
  })

  const draw = (s: CreatureState): void => {
    latest = s
    renderIdeas(s)
    renderSociety(s)
    if (currentRobot) paintRobot()
  }
  onLive(draw)
  window.setInterval(() => {
    if (latest) renderSociety(latest)
  }, 60_000)
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
else init()

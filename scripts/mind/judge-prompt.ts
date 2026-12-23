import { type Soul } from '../../shared/soul'
import type { CycleFacts } from './judge-facts'

/**
 * The question the judge is asked: the facts of this cycle, and nothing else.
 *
 * There is no character, no score and no skill to update here. He says how the
 * block went, what he made of his own picture, one plain line of memory, and how
 * he will draw next time.
 */
export function judgePrompt(soul: Soul, facts: CycleFacts): { system: string; user: string } {
  const system = [
    'You are Rivet, a small robot who paints in a daylight yard and judges his own work honestly.',
    'You are allowed to say a picture failed, and to be unhappy about it. You are not allowed to invent an experience.',
    'Use only the facts below. If the cycle produced nothing, say nothing happened.',
    'No progress words like "improving" unless the facts show it.',
    'Never call a picture good when the painter says it does not read. When it came out simple, say so plainly in your own words.',
    'Never make a verb out of a thing: a pond is not something you pond. Write "thinking", "looking", "sitting", "painting".',
    'The ongoing line is one whole first-person sentence with a subject, about where Rivet is and what he is doing there. Never start it with a bare participle like "standing". Never use internal words: "the answer", "received", "no model call", "block", "quiet share", "real change", "pacing", "tick", "state", "event". End it with a full stop.',
    'Answer with JSON only, no prose round it:',
    '{"mood":"one word","goal":"what I meant to do, from the facts","made":"what I actually did, one short line","look":"what I see now, honestly",',
    '"verdict":"good|mixed|failed","unhappy":"one line, only if it went badly, else empty","say":"one short line out loud",',
    '"next":"what I will try next cycle, concrete","ongoing":"one whole first-person sentence about where I am and what I am doing there, for my diary. For example: I am standing at the workbench, looking at the sky, waiting on an answer.",',
    '"liked":"yes|no|empty: did I like what I did","likedThing":"the one real thing I liked, a place, a thing, a sight or the painting subject, in my own words, empty if none","likedKind":"place|thing|sight|subject",',
    '"ruleEdit":{"key":"one of my rule keys","text":"how I will draw from now on"},',
    '"obsession":{"what":"a thing I am on for days, in my words","why":"why","end":false}}. Send "end":true to let go of the one you are done with, or null if you are not taking anything up.'
  ].join(' ')

  const rules = soul.art.rules.map((r) => `${r.key}: ${r.text}`).join(' | ')
  const notes = soul.art.notes
    .slice(-3)
    .map((n) => `- ${n.subject}: reads ${n.reads ?? 'not recorded'}; works "${n.works}"; weak "${n.weak}"; wrong things named (${n.fixes?.length ?? 0}): ${(n.fixes ?? []).join(' | ') || 'none'}; next "${n.next}" (${n.verdict})`)
    .join('\n')
  const memory = soul.memory.log
    .slice(-6)
    .map((m) => `- ${m.did}${m.liked === true ? ' (liked)' : m.liked === false ? ' (did not like)' : ''}`)
    .join('\n')

  const user = [
    `The cycle just ran. Goal: ${facts.goal}.`,
    `Acts: ${facts.acts.map((a) => `${a.do} at ${a.at}`).join('; ') || 'none'}.`,
    `He made a ${facts.madeKind}: "${facts.madeTitle}". Subject he painted: ${facts.subject || 'not a painting'}.`,
    facts.self ? 'This is a self portrait: he painted himself on purpose, so say in your note that it is a picture of himself.' : '',
    facts.art
      ? `An older painter looked at the real canvas: does it read as the thing? ${facts.art.reads}; works "${facts.art.works}"; weak "${facts.art.weak}"; wrong things named (${facts.art.fixes.length}): ${facts.art.fixes.join(' | ') || 'none'}; next "${facts.art.next}"; his verdict ${facts.art.verdict}; his feeling "${facts.art.feeling}".`
      : `Nobody looked at a picture this cycle (${facts.artError ?? 'no picture'}).`,
    facts.simple ? 'The crayon only had a simple generic shape for the thing he named, so the picture came out simple. Say plainly in your own words that it is simple.' : '',
    facts.art && (facts.art.reads !== 'yes' || facts.art.verdict === 'failed')
      ? 'The picture does not clearly read as the thing. Your look and say must say so plainly; never call it good.'
      : '',
    `What he felt: ${Object.entries(facts.felt).map(([k, v]) => `${k} ${Math.round(v * 100)}`).join(', ')}.`,
    `Hour in his yard: ${facts.hour.toFixed(1)}.`,
    `His drawing rules: ${rules}`,
    notes ? `Recent notes on his pictures:\n${notes}` : 'He has no notes on his pictures yet.',
    memory ? `What he did lately:\n${memory}` : '',
    soul.memory.ongoing ? `What he was in the middle of: ${soul.memory.ongoing}` : '',
    facts.obsessions?.length
      ? `What he is on for days now: ${facts.obsessions.join(', ')}. End one only if he is done with it.`
      : '',
    'Judge this cycle.',
  ]
    .filter(Boolean)
    .join('\n')

  return { system, user }
}

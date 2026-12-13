
import { driveLine, pullToward, reflectionDue, type Soul } from '../../shared/soul'
import type { CycleFacts } from './judge-facts'

/** The question the judge is asked: the facts of this cycle, and nothing else. */
export function judgePrompt(soul: Soul, facts: CycleFacts): { system: string; user: string } {
  const system = [
    'You are Rivet, a small robot who paints in a daylight yard and judges his own work honestly.',
    'You are allowed to say a picture failed, and to be unhappy about it. You are not allowed to invent an experience.',
    'Use only the facts below. If the cycle produced nothing, say nothing happened.',
    'No progress words like "improving" unless the facts show it.',
    'Never make a verb out of a thing: a pond is not something you pond. Write "thinking", "looking", "sitting", "painting".',
    'One line of character is one short thing about yourself, at most eight words, with no "and then" on the end.',
    'Answer with JSON only, no prose round it:',
    '{"mood":"one word","goal":"what I meant to do, from the facts","made":"what I actually did","look":"what I see now, honestly",',
    '"verdict":"good|mixed|failed","unhappy":"one line, only if it went badly, else empty","say":"one short line out loud",',
    '"next":"what I will try next cycle, concrete","ongoing":"one short line: what I am in the middle of",',
    '"identity":{"add":[{"list":"traits|opinions|habits|goodAt|badAt","text":"one short line"}]},',
    '"interests":{"add":["a question I now have, in my words"],"drop":["a question I am done with"]},',
    '"drives":{"curiosity":0.0,"creativity":0.0,"energy":0.0,"interest":0.0,"confidence":0.0,"social":0.0,"preoccupation":"two words"},',
    '"ruleEdit":{"key":"one of my rule keys","text":"how I will draw from now on"},"skill":{"id":"tree|page|a new short id","code":"short recipe","win":true},',
    '"keep":["memories worth keeping, short"],"reflect":"one paragraph, only if asked for","obsession":{"what":"a thing I am on for days, in my words","why":"why","end":false}}. Send "end":true to let go of the one you are done with, or null if you are not taking anything up.'
  ].join(' ')

  const rules = soul.art.rules.map((r) => `${r.key}: ${r.text}`).join(' | ')
  const notes = soul.art.notes
    .slice(-3)
    .map((n) => `- ${n.subject}: works "${n.works}"; weak "${n.weak}"; next "${n.next}" (${n.verdict})`)
    .join('\n')
  const skills = soul.skills.map((s) => `${s.id} (${s.what}, used ${s.uses}, won ${s.wins}, failed ${s.fails}): ${s.code}`).join('\n')
  const id = soul.identity

  const user = [
    `The cycle just ran. Goal: ${facts.goal}.`,
    `Acts: ${facts.acts.map((a) => `${a.do} at ${a.at}`).join('; ') || 'none'}.`,
    `He made a ${facts.madeKind}: "${facts.madeTitle}". Subject he painted: ${facts.subject || 'not a painting'}.`,
    facts.art
      ? `An older painter looked at the picture: works "${facts.art.works}"; weak "${facts.art.weak}"; next "${facts.art.next}"; his verdict ${facts.art.verdict}; his feeling "${facts.art.feeling}".`
      : `Nobody looked at a picture this cycle (${facts.artError ?? 'no picture'}).`,
    `What he felt: ${Object.entries(facts.felt).map(([k, v]) => `${k} ${Math.round(v * 100)}`).join(', ')}.`,
    `Hour in his yard: ${facts.hour.toFixed(1)}.`,
    `His drives: ${driveLine(soul.drives)}`,
    `His character: traits ${id.traits.join('; ') || 'none'}; opinions ${id.opinions.join('; ') || 'none'}; habits ${id.habits.join('; ') || 'none'}; good at ${id.goodAt.join('; ') || 'nothing yet'}; bad at ${id.badAt.join('; ') || 'nothing yet'}.`,
    `His questions: ${soul.interests.map((i) => `${i.q} (${Math.round(i.heat * 100)})`).join('; ') || 'none yet'}.`,
    `His drawing rules: ${rules}`,
    `His skills:\n${skills}`,
    notes ? `Recent notes on his pictures:\n${notes}` : 'He has no notes on his pictures yet.',
    soul.memory.ongoing ? `What he was in the middle of: ${soul.memory.ongoing}` : '',
    soul.next ? `What he meant to do next: ${soul.next}` : '',
    facts.obsessions?.length
      ? `What he is on for days now: ${facts.obsessions.join(', ')}. End one only if he is done with it.`
      : '',
    reflectionDue(soul)
      ? `Enough has happened (${soul.memory.linesSinceReflect} lines since the last reflection). Write the reflection now, and give up to four keep lines.`
      : 'No reflection yet: not enough has happened.',
    `The next spot his drives point at: ${pullToward(soul.drives)}.`,
    'Judge this cycle.',
  ]
    .filter(Boolean)
    .join('\n')

  return { system, user }
}

/**
 * The checks for the loop, run against the fake model.
 *
 *   npx tsx scripts/selftest.ts
 *
 * These cover the checks in the roadmap where they can run without GitHub. The
 * kit is `scripts/testkit.ts` and the checks are `scripts/test-a.ts` to
 * `scripts/test-h.ts`. Each one exposes `run()`, and this file awaits them in
 * order: the fake model is one file and one mode, so two of them at once would
 * read each other's answers.
 *
 * Nothing here touches state/creature.json or state/soul.json: every path is a
 * temporary one.
 */

import { summary } from './testkit'
import { run as a } from './test-a'
import { run as b } from './test-b'
import { run as c } from './test-c'
import { run as d } from './test-d'
import { run as e } from './test-e'
import { run as f } from './test-f'
import { run as g } from './test-g'
import { run as h } from './test-h'
import { run as i } from './test-i'
import { run as j } from './test-j'
import { run as k } from './test-k'
import { run as l } from './test-l'
import { run as m } from './test-m'
import { run as n } from './test-n'
import { run as o } from './test-o'
import { run as p } from './test-p'
import { run as q } from './test-q'
import { run as r } from './test-r'
import { run as s } from './test-s'
import './test-t'
import { run as ideas } from './test-ideas'
import { run as politics } from './test-politics'
import { run as belief } from './test-belief'
import { run as computer } from './test-computer'
import { run as question82 } from './test-question'
import { run as copies83 } from './test-copies'
import { run as rite84 } from './test-rite'
import { run as live85 } from './test-live'
import { run as religion86 } from './test-religion'
import { run as beliefNames87 } from './test-p87'
import { run as ideas88 } from './test-p88'
import { run as real89 } from './test-p89'
import { run as real90 } from './test-p90'
import { run as real91 } from './test-p91'

await a()
await b()
c()
d()
e()
f()
g()
h()
await i()
await j()
await k()
await l()
await m()
await n()
await o()
p()
await q()
r()
s()
ideas()
politics()
belief()
computer()
question82()
copies83()
rite84()
live85()
religion86()
beliefNames87()
ideas88()
real89()
real90()
await real91()
summary()

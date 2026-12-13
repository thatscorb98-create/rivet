/**
 * The checks for the loop, run against the fake model.
 *
 *   npx tsx scripts/selftest.ts
 *
 * These cover the checks in the roadmap where they can run without GitHub: the
 * clock, the decision frequency, the world changing, the world's answer
 * reaching the next observation, a failure being remembered, an impossible move
 * being refused, repeats being caught, memory across a restart, an intention
 * being changed, a silent model, two workers, his paintings and pages, the
 * wishes he was granted, the things he is on for days, the depth he chose, a
 * low day, his journal, the seed pot, and the commit the tick makes.
 *
 * The kit is `scripts/testkit.ts` and the checks are `scripts/test-a.ts` to
 * `scripts/test-f.ts`. Each one exposes `run()`, and this file awaits them in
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

await a()
await b()
c()
d()
e()
f()
summary()

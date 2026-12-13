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
 * `scripts/test-f.ts`, in that order. This file is only the runner.
 *
 * Nothing here touches state/creature.json or state/soul.json: every path is a
 * temporary one.
 */

import { summary } from './testkit'
import './test-a'
import './test-b'
import './test-c'
import './test-d'
import './test-e'
import './test-f'

summary()

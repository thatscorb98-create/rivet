# What the loop really did, measured

Every number below is read out of the state files the live `tick` workflow
committed, or out of the live page. Nothing here is a local run or an estimate.
The runs are from 2026-12-13, 07:45 to 08:05 UT (02:45 to 03:05 ET).

## Decisions in one five-minute block

| block starts | head | decisions | seconds of block | how it ended |
| --- | --- | --- | --- | --- |
| 07:45:10 | `9677848` | 15 | 300 of 300 | filled, `done` |
| 08:00:13 | `f2c16ed` | 15 | 300 of 300 | filled, `done` |
| 07:55:11 | `9677848` | 11 | 224 of 300 | `partly`, the wall-clock budget ran out |

That is **one decision every 20 seconds of block time**, inside the 20 to 60
second target. Before the loop change it was one decision every 300 seconds.

The 07:55 block is the honest short one: the model took 4.5 s a call, and the
worker stopped at its 150 s budget with the block written as `partly` and its
real seconds, not five minutes it did not live.

## What the fixes changed, seen on the live file

- 07:45 block: all 15 decisions carried the same `at`, `07:45:10.609Z`, the
  moment the block opened. `thoughtAt` and the gallery time all pointed there.
- 08:00 block: **15 decisions, 15 different timestamps**, from `08:00:16.202Z`
  to `08:01:21.534Z`, each act stamped when it really happened.
- 08:00 block: every record carries `changes` (`place`, `looked`, `question`) and
  `learned` (the world's own line about what he could see because of it).

## Model routing, seen in the live state

- Decisions: `nvidia/nemotron-3.5-lightning-30b-a3b`, 1.4 s and 2,764 tokens on
  one call and 4.5 s on another, thinking off. That is every `decisions[].model`
  in the blocks above.
- Picture critic: `nvidia/nemotron-3.5-super-vl-120b-a12b`, in the runs that
  painted.
- Judge: `nvidia/nemotron-3.5-ultra-550b-a55b` when `reflectionDue(soul)` is
  true, otherwise Lightning.
- Journal prose: `z-ai/glm-5.3-flash` through the `reply` chain, seen in
  `soul.runs`; when it gives nothing, his own words go in once, marked `own`.

## The clock

- Block clock: `plan.startedAt` stays fixed for the block and `plan.endsAt` is
  written from the seconds he really took (`08:00:13` to `08:05:13`), so it
  cannot claim five minutes it did not live.
- World clock: the page takes `state.hour` and adds the time since `lastTick`
  every second. Checked at 390x844: `day 3 · 02:50` moved to `02:51` in 68 s
  while no worker ran.
- Worker line: green while the timer is running, amber with `the loop is not
  running` after twelve minutes without one. The timer dispatched a tick at
  07:56, 08:02 and 08:05.

## Refusals that fired in the live runs

- `you have just painted this one; the picture would be a copy of your own`
- `you have just turned over "why the question won't settle". Let it sit`
- `"nothing" is not one of the actions you can do now` (the bare-name answer,
  fixed in `9fc993d`)

Each one is a failed decision in his file, and the next observation carries it.
Nothing was smoothed over.

## Tests

- `npm test` runs `scripts/selftest.ts`, which runs `scripts/test-a.ts` to
  `scripts/test-f.ts`: **22 of 22 checks pass**. Check 22 commits a state file
  to a bare remote in a temporary directory, with `GIT_TERMINAL_PROMPT=0`, the
  way the tick's commit step does; it does not dispatch a workflow.
- `npx tsc --noEmit` is clean, and `npm run build` passes, on `origin/main`
  after every push, in a separate worktree so the pushed tree is the tested one.
- The two old numbers to ignore: 21 checks, and `skip 22`.

# What the loop really did, measured

Numbers below come from the state files the live `tick` workflow committed on
2026-12-13 between 05:30 and 05:55 UT (00:30 to 00:55 ET). Nothing here is a
local run or an estimate.

## Decisions per five-minute block

| run | head | decisions | seconds of block | how it ended |
| --- | --- | --- | --- | --- |
| 60 | ba1f845 | 9 | 300 of 300 | filled |
| 61 | 6a9db2a | 11 | 300 of 300 | filled |
| 62 | 1c6707e | 8 | 300 of 300 | filled |
| 63 | 9a3d2e5 | 12 | 300 of 300 | filled |
| 64 | c597a08 | 5 | 135 of 300 | stopped on repeated unusable answers |
| 65 | 24dc483 | 11 | 300 of 300 | filled |

That is **one decision every 25 to 33 seconds of block time** in a full block,
against a target of one every 20 to 60 seconds. Before this change it was one
decision every 300 seconds.

Run 64 is the honest bad one: the model answered with a bare action string five
times, the check refused it, and after two refusals the loop stopped and the file
said `partly`. The fix (a plain action name is understood, and the offered list
shows one bullet per action) is in `9fc993d` and run 65 shows it working.

## Model routing, seen in the live state

- Decisions: `nvidia/nemotron-3.5-lightning-30b-a3b`, about 1.2 s and 1,800
  tokens a call, thinking off. That is every `decisions[].model` in runs 60 to
  65.
- Picture critic: `nvidia/nemotron-3.5-super-vl-120b-a12b`, seen in the runs that
  painted.
- Judge: `nvidia/nemotron-3.5-ultra-550b-a55b` when `reflectionDue(soul)` is
  true, otherwise Lightning.
- Journal prose: `z-ai/glm-5.3-flash` through the `reply` chain, seen in the
  local proof run and in `soul.runs`.

## The clock

- Block clock: `plan.startedAt` stays fixed for the block and `plan.endsAt` is
  written from the seconds he really took, so it cannot claim five minutes it
  did not live.
- World clock: the page takes `state.hour` and adds the time since `lastTick`
  every second. Checked in the browser at 00:34 ET: `day 3 · 00:34`, place `the
  seat by the water`, thought `not night enough`.
- Worker line: the page said `the worker last ran 5 min ago` in green at 00:34,
  which is true: the timer runs every five minutes. With no run for 12 minutes
  it turns amber and says the loop is not running.

## Refusals that fired in the live runs

- `you have just painted this one; the picture would be a copy of your own`
- `you have just turned over "why the question won't settle". Let it sit`
- `"nothing" is not one of the actions you can do now. You can do: write, page,
  ask, think, look` (before the bare-name fix)

Each one was recorded as a failed decision in his file, and the next observation
carried it. Nothing was smoothed over.

## Tests

- `npx tsx scripts/selftest.ts` (or `npm test`): 13 of 13 pass, 14 skipped
  because it needs a real Actions run.
- `npx tsc --noEmit` clean on `origin/main` after every push, checked in a
  separate worktree so the pushed tree is the one that is tested.
- `npm run build` passes; the published page is `main` at `ba1f845`.

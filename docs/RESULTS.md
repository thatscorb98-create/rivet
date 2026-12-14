# Results: the hanging tick

## The cause, with evidence

Two runs in a row stopped in step 4 "observe, decide, act" and never left it:
run `49366451116` (started 18:57:22, in progress for 50 minutes) and run
`49375327386` (started 19:48:52). Steps 5, 6 and 7 never ran, so nothing was
saved and the next run was never started. Every tick that arrived waited, then
was cancelled ten minutes later.

The step that stopped it is the push of his own file. `scripts/tick.ts` had
`publishNow()`, which ran git with `execFileSync`. A synchronous call stops the
whole Node thread. The watchdog that should save him and end the run at the
budget is a `setTimeout`, and a timer cannot run while the thread is stopped. So
a git that waits stops everything, for as long as git waits.

Two experiments prove it:

1. A small node script set a 4 s timer, then called a git wrapper that sleeps.
   The timer never fired; `timeout` had to kill the script at 12 s.
2. The real tick was run locally with that sleeping git on its PATH, a 30 s
   budget and a 240 s watchdog. It sat in `git add -A state` and never wrote
   `RUN_INFO` and never exited. Same step, same silence as the live runs.

Model calls and Supabase reads already had their own timeouts. The git calls
did not, and they were synchronous.

## What changed

- `scripts/deadline.ts` (new): `withTimeout` for any promise, `runCommand` for any
  external command (off the thread, killed at its deadline, said out loud), and
  `finishRun` for `RUN_INFO`.
- `scripts/tick.ts`: the publish is async now, every git call has a 60 s deadline,
  and the calls are logged as `cmd: git push origin ok in 67 ms` or
  `cmd: git add -A was killed at its deadline of 60 s`. Supabase reads are timed
  and logged. Every run ends through `endRun`: his file is written, `RUN_INFO` is
  written, the last push has 25 s, and the process exits 0 on purpose. Every block
  is saved when it closes, not only at the end.
- `.github/workflows/tick.yml`: `timeout-minutes` 60 → 12.

## Local runs

| run | git | budget | result | exit | RUN_INFO |
|---|---|---|---|---|---|
| A | real, no credentials | 150 s | 60 blocks in 52 s | 0 | 60 |
| B | sleeps 600 s on add/push | 150 s | 60 blocks in 39 s, git killed at 60 s | 0 | 60 |
| C | sleeps 600 s on add/push | 200 s | 60 blocks in 108 s | 0 | 60 |
| D | sleeps 600 s on add/push | 95 s | 3 blocks in 5 s (stops with 90 s of margin left) | 0 | 3 |

Before the change, run B and run C never exited and never wrote `RUN_INFO`.

## Tests

154 of 154 checks pass. `tsc` 0. Build 0. Check 155 runs
`scripts/probe-deadline.ts` and checks the deadline of a promise that never
settles, the killing of a command that never returns, and `RUN_INFO`.

## Live after the fix

The fix shipped at 20:25 UTC and the first run with it started at 20:27:40.

| run | started | step 4 | step 5 save | step 7 next run | end |
|---|---|---|---|---|---|
| 49385026907 | 20:27:40 | 20:27:59 → 20:34:02 (6 min 3 s) | 20:34:02 ok | 20:34:02 ok | 20:34:04 success |
| 49386326518 | 20:34:03 | 20:34:22 → 20:40:19 (5 min 57 s) | 20:40:19 ok | 20:40:20 ok | 20:40:25 success |

Step 4 returned by itself, step 5 saved, and step 7 started the next run: the
chain runs, where two runs before it never left step 4.

## Twenty minutes on live state, 20:28:37 to 20:49:24

- Ticks started: 6. Finished: 3 with success, 2 cancelled because the Supabase
  ten-minute timer fired while a worker already had him (`49385494919` 20:30:01,
  `49387509292` 20:40:01), 1 still running (`49388828694`, 20:46:33).
- Acts made: 80.
- Real making acts (paint, note, pot, garden, sandbox, build): 0. The last thing
  he made was a painting "from the right ladder" at 19:57:15.
- Acts by name: sky 40, readback 14, ponder 10, wonder 9, stand 7.
- Longest run of still acts: 5.
- Blocks (each five minutes of the watch): one with 8 acts and no making act
  (`sky readback sky ponder sky wonder sky readback`), one with 72 acts and no
  making act.
- His state at the end: energy 0.15, making need 0. The still loop is the tired
  loop, not a hang: the run keeps its blocks and keeps saving.

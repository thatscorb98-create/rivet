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

## His day: the cause, and the live numbers

### The cause

Two numbers could only go one way, and the choice rules then closed every road
to work.

1. **Charge only fell.** Every act carried a small cost in `drift`, and a hard
   floor sat under it (`Math.max(0.15, …)`). Nothing gave charge back except a
   sit, and a sit was only offered at the seat. The live file read 0.15 for an
   hour, and it read 0.15 exactly because the floor caught every fall.
2. **The making want only fell.** The only line that moved `needs.making` was
   the one in an act that made something. An hour of staring left it at 0, which
   reads "settled" while nothing had been made.
3. **The tired rules then closed the road.** At low energy `feelingLean` avoided
   `walk`, and the behind-on-work rule took the walks off the offer list too. He
   stood at the desk, paint was 20 minutes away, the easel was a walk away, and
   the walk was not on the list. The yard filled the block with `sky`, `ponder`
   and `readback`, which need no words and no energy.

### What changed

- `scripts/mind/act.ts`: every act gives a little charge back with the passing
  of it (`REST_PER_ACT`, 0.02), and every act that makes nothing raises the
  making want a little (`WANT_RISE`, 0.03). A check of the pot now eases it too.
- `scripts/mind/feelingLean` back to holding back the walks of a tired day; the
  pull is a want, not a mood, so it lives in one place.
- `scripts/mind/day.ts`: `REAL_WORK` (paint, note, page, build, garden, sand,
  pots, plant, water) and `narrowedToWork`, the one rule a loud want applies:
  real work here, else the one walk that reaches it, else the one walk at all.
- `scripts/mind/manifest.ts`: a loud want (`needs.making` 0.5 and up) keeps real
  work and the walks to it on the list, ranks them first, and — when nothing
  here makes a thing — puts the two nearest work places on the list whatever the
  walk rules say.
- `scripts/mind/loop.ts`: the loud want narrows the yard's own pool (never the
  list the model reads). Two walks in the last four acts take walks off that
  pool, so the want never becomes a travel loop.

### The live window, 21:38:27 to 21:58:30 UTC

The chain ran. Six ticks: three finished (21:36:20, 21:42:19, 21:48:14), two
cancelled by the ten-minute backstop while a worker held him (21:40:01,
21:50:01), one still running at the close.

**Charge, from every save in the window** (the file holds the real number):

```
21:38:55 0.238   21:41:30 0.486   21:44:17 0.752   21:46:50 0.980
21:39:38 0.333   21:42:15 0.574   21:45:01 0.819   21:47:33 0.998
21:40:34 0.400   21:43:21 0.658   21:45:59 0.997   21:58:30 0.998
```

He began the window at 0.238 and stood up to 0.998 in seven minutes of real
time. The floor is never reached again, so a tired block is followed by a block
where he works.

**The making want over the same saves:**

```
21:38:55 0.98   21:41:30 1.00   21:44:17 1.00   21:46:50 1.00   21:58:30 1.00
```

It rose from 0 to 0.98 under the old code in the half hour before the window,
then stayed loud while he worked: each making act eases it and each act that
makes nothing raises it again.

**Acts, 353 in the window:** walk 205, examine 44, water 42, ponder 17, wonder
17, pots 9, sky 9, stand 8, sit 1, paint 1.

**Making acts: 52.**

```
21:38:57 pots      21:42:34 water     21:45:01 water     21:48:32 water
21:38:59 water     21:42:34 water     21:45:02 water     21:48:32 pots
21:39:40 water     21:43:21 water     21:45:17 water     21:49:08 water
21:40:37 water     21:43:22 water     21:45:18 water     21:49:08 water
21:40:38 paint "house"   21:44:17 water     21:46:00 water     21:50:36 water
21:40:39 water     21:44:18 pots      21:46:00 pots      21:51:16 water
21:41:32 water     21:45:01 water     21:46:51 water     21:51:17 water
21:41:33 pots       (the list runs to 21:58:30; 42 waterings, 9 pot checks,
                     one painting, "house", chosen with the model)
```

**The worst place share: house 35 %.** Then easel 30 %, board 29 %, desk 5 %,
middle 1 %. No place goes over four tenths.

**Longest run of one act back to back: 2 (walk).** No act repeats three times.

### What is still not right

Walking is 58 % of his acts. The work is real now and the places are spread, but
the travel is still the biggest single thing he does, and he waters the one pot
again and again. Both are the next piece of work, not this one.

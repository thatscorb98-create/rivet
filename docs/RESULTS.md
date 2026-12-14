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

## A chat line, timed from the page's own table to his file (14 Dec, 01:16 to 01:38 UT)

One message was posted to the same table the page writes to, on a running worker,
and his file was read back through the GitHub contents API every five seconds.
`chat` is the moment his own file holds the person's line. `act` is the first new
decision after the message.

| message | chat line in his file | the act that answers it | what the act was |
| --- | --- | --- | --- |
| "sit on the bench and stay a moment" | 6 s | 133 s | `obey`: he sat at the seat by the water |
| "draw a duck at the easel" | 46 s | 150 s | `obey`: "You painted a duck. It is a duck standing on the grass…" |
| "walk to the pond and look at the water" | 77 s | 77 s | a plain walk to the house |
| "go and stand at the fence for a bit" | 41 s | 149 s | `obey`: he walked to the fence line |
| "sit on the bench and look at the pond" | **6 s** | 113 s | `obey`: he sat at the seat by the water |

The last row is the one that matters. Before the fix the chat line appeared only
at the next act, which could be a minute or more away (46 s, 77 s, 41 s above,
on workers started before the fix). With the listener, his file holds the
person's line in **6 seconds**, and the page shows it at once. The act that
answers it is the very next act: it lands when the act he is in ends, which is
bounded by that act's own length (20 to 60 seconds, up to 120 for a lap), not by
a five-minute block. The 113 s in the last row is one long act plus the wait for
it to finish.

The duck: the same message painted a duck, and his own line for the picture reads
"You painted a duck. It is a duck standing on the grass, a round body, a folded
wing, a flat broad bill, a tail, two feet, its shadow. 15 shapes in 3 colours, on
the canvas." The subject is named first, from the drawing record.

## A line that lands while an act is running (14 Dec, 02:18 to 03:03 UT)

Same method: a real line posted to the table the page writes, the live card read
every two seconds (no cache). The reply line is his own short line in the chat,
written by the listener before any model call. The act is the first act of the
plan after the line.

| message | reply line | the act | what it was |
| --- | --- | --- | --- |
| "walk to the pond and look at the water" | 2 s | **4 s** | he walked to the pond |
| "sit on the bench", during a lap | 2 s | 79 s | he sat at the seat by the water |
| "sit on the bench", during a lap (again) | 5 s | 85 s | he sat at the seat by the water |
| "sit on the bench", during a lap (3rd) | 2 s | 54 s | he sat at the seat by the water |
| "sit on the bench", alone | — | 82 s | he sat at the seat by the water |

The reply line meets its target: **2 to 5 s**, under ten, every time.

The act does not meet its target of twenty seconds. It is four seconds when the
line lands between acts, and fifty to eighty-five seconds when it lands inside
the block's own model calls. The job log of the run held at that time shows
where the minute goes: the verdict is a 14 s call, and the journal after it is a
31 s call to one model that came back as reasoning only, a 28 s call to a second
model that did the same, and then no journal at all. A line that lands inside a
call like that waits for it, because the call is a plain model request and the
worker cannot read the chat in the middle of one.

The guards that are in place, and what they do:
- a listener reads the table every five seconds and writes his reply line at
  once, with no model and no git push;
- the block reads the table before every act, and a line wins over every act
  except a painting on the easel (capped at fifteen seconds);
- the one decision call of a block, the verdict, the journal and the critic are
  each raced with a line of the person's, so a line that arrives before one of
  them starts cuts it;
- no git push runs between acts while a line waits, because a push is seconds
  and it blocks the loop.

What is left is the case measured above: a line that arrives after a long model
call has already started. Closing it means sending each of those calls as its own
short request that can be dropped (or reading the chat inside the call's own
retry loop), which is a change to `scripts/mind/model.ts`, not to the act loop.

## A call that can be dropped (14 Dec, 03:41 to 03:51 UT)

The change that was missing: every model request is now its own short request
with its own abort controller, so a line of the person's stops it in flight. The
worker raises the stop the moment the chat listener reads a line, no new model
is tried after that, and an answer that was dropped comes back as `text: null`
with `dropped for a line`, so nothing is written from it.

Same method as above: a real line posted to the table the page writes, the live
card read every second, no cache. "Reply" is his own short line in the chat,
written before any model call. "Act done" is his line saying the thing happened.

| message | the block when the line arrived | reply line | act done |
| --- | --- | --- | --- |
| "go sit on the bench" | a block, between acts | 4.8 s | **6.6 s** |
| "go sit on the bench" | a block, between acts | 0.4 s | **2.5 s** |
| "go sit on the bench" | mid block, he was looking in the pots | 3.7 s | **7.2 s** |
| "go look at the pond" | mid block, he was standing back from a picture | 2.2 s | **4.2 s** |
| "go sit on the bench" | **inside the verdict call**, block 3 s old | 0.5 s | **2.6 s** |

- Reply line: **0.4 to 4.8 s**, under the ten second target, every time.
- The act: **2.5 to 7.2 s** in all five cases, under the twenty second target,
  including the line that arrived inside the verdict call. Before this change
  the same case measured 54, 79, 82 and 85 s, because the line waited for the
  call to finish and for the journal chain after it.
- One local check proves the drop at the call itself: a stub model that answers
  after four seconds is stopped 250 ms in, and `askNvidia` returns in about
  0.4 s with no words. That is check 79.
- A dropped verdict or journal now writes nothing and the block closes for the
  person; the next block judges again. The journal asks two models at most and
  is dropped for the block if both give nothing, so no block can spend a minute
  on a call that answers nothing.
- The painting exception is unchanged: a painting on the easel still holds a
  line for at most 15 s, and a paint act is still 60 s long. The model calls
  round it can no longer run past 25 s.

The page fixes of the same round are in the same commit: one drawing rendered
once at 900 by 700 and scaled into the thumbnail, the opened view and the share
card; the note under a picture naming the whole thing he drew; the chat newest at
the top; the thoughts and actions list newest at the top with the header saying
so; and the writing desk opening his diary as separate pages, one per entry, each
with its day and the time he wrote it.

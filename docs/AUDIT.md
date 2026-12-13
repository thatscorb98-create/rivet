# Audit — how the mind really runs, before the change

Read at 2026-12-13 00:10 ET from the code in `main` at `ff12ff7`, not from the
README. Every claim below was checked against the files and the live Actions
runs.

## 1. The live path, in one line

Supabase `pg_cron "rivet-tick"` -> `workflow_dispatch` on `tick.yml` every 5
minutes -> `npx tsx scripts/tick.ts --mode tick` -> one Lightning call ->
`applyRich` writes a whole 300-second block -> vision critic -> judge -> commit
`state/`, `world/feed`, `public/made`.

The page (`index.html` -> `src/enclosure.ts`, `src/zoo.css`, `src/yard.ts`,
`src/robot.ts`, `src/paths.ts`, `shared/*`) reads `state/creature.json` from
raw.githubusercontent every 20 s and plays `plan.acts` off `plan.startedAt`.

## 2. What already works

- One clock: the Supabase timer. **It is running.** `tick` has 55 runs; 04:55,
  05:00 and 05:05 UTC are all `success`, about 53 s each. The timer is not the
  fault.
- `concurrency: rivet-mind` with `cancel-in-progress: false`, plus a 90 s
  freshness lock inside `tick.ts`.
- The state contract: plan, acts, made, journal, board, requests, heard,
  feelings, needs, memory, places, picture.
- Crayon painting shared by page and critic (`shared/crayon.ts`,
  `shared/subjects.ts`, `scripts/mind/art.ts`).
- The soul: identity, interests, drives, skills, memory log/kept/ongoing, art
  rules and notes, run counters.
- Board, requests, the single dire email (`scripts/signals.ts`,
  `scripts/mail.ts`).
- The 3D yard, robot poses, walk routes, gallery, sheets and picture view.
- Model routing: Lightning with `chat_template_kwargs.thinking=false`, then
  Laguna, then nano-omni; dead models blocked; tokens logged.

## 3. What is unused (still compiled)

| file | state |
| --- | --- |
| `src/main.ts` | not imported by `index.html` or `enclosure.ts`; it builds a panel the live page does not have |
| `src/style.css` | not linked; the page links `zoo.css` |
| `src/world.ts` | imported by nothing; holds a third act scheduler |
| `src/house.ts`, `src/rooms.ts`, `src/props.ts`, `src/make.ts` | not imported by the live page |
| `prompt.ts` `systemPrompt`/`whatISee`/`readDecision` | the old decision loop; only `replyPrompt`/`cleanReply` are used |
| `apply.ts` `applyTick` | the old decision applier; only `localHour`/`localDateKey`/`applyReply` are used |
| `manifest.ts` `ACTS`/`onOffer` | the manor-era world (porch, kitchen, workshop, bunk, tide pool, mirror, six repairs) — the live yard is easel, desk, board, seat, house, middle |
| `model.ts` kinds `big` and `prose` | no caller: **Ultra and GLM are wired but never called** |

The repo holds three worlds and three act schedulers, and only one of each is
live.

## 4. Why he gets so few independent decisions

1. **One call makes the whole five minutes.** `readRich` reads one JSON answer:
   3-6 acts, 300 seconds, one `make`. The page then animates a script. Nothing
   is observed again, so the world cannot answer.
2. **The next decision is up to five minutes away**, and it is one decision, not
   a loop: 12 an hour, none of them reacting to what the last action produced.
3. **A skipped or dropped tick writes nothing**, so the same block keeps
   playing (90 s lock, concurrency group, thin answer).
4. **The block is written before it is lived.** `applyRich` sets `startedAt =
   now`, `endsAt = now + 300`, and the page walks him through it. A decision is
   treated as executed the moment the model says it, and nothing confirms it.
5. **Repeat guard is prompt advice only.** `readRich` never checks the last
   subject, place or board line, so the same painting comes back block after
   block.

## 5. Why the block clock looks frozen

- The page clock is right: `enclosure.ts paintDom` takes `state.hour` and adds
  real time since `lastTick`, rolling the day at local midnight. It moves.
- The **block** freezes. `applyRest` sets `plan.outcome = 'running'` but leaves
  the old `startedAt`/`endsAt` in the past: the countdown sits at `time is up`
  on a plan the page still counts.
- `enclosure.actNow` uses `max(15, secs)`, `main.runningAct` uses
  `max(5, secs)`, and `src/world.ts` has a third copy, so body and panel can
  disagree about the current act.
- Nothing shows how old the last worker run is. With the timer dead the clock
  would still advance while he stood still: alive on screen, dead in fact.

## 6. Where the 53 s goes

Decision 1-3 s (Lightning, thinking off), vision critic up to 45 s, judge 3-10 s,
commit and push 2-4 s. Nothing is delayed by another request needlessly, except
that the critic and the judge also run when the block was thin. A loop of short
decisions fits the 6 minute job window; the critic is the only slow part.

## 7. What this change does

1. `scripts/mind/manifest.ts` becomes the **live** world: 6 places, 10 actions,
   their parameters, their conditions, a generated available list and a `cannot`
   list with reasons. What is not real is never offered.
2. `scripts/mind/observe.ts` writes a fresh observation before every decision:
   time, light, weather, place, what the last action did, what he noticed, needs
   and feelings, energy, memories, the intention, failures, available actions,
   the cannot list, the person's signals.
3. `scripts/mind/act.ts` executes one action against the state and returns a real
   `ActionResult` (`success`, `action`, `message`, `changes`, `observations`,
   `timestamp`). Nothing is reported as done unless the state changed.
4. `scripts/mind/loop.ts` runs OBSERVE -> RECALL -> THINK -> DECIDE -> VALIDATE
   -> ACT -> RESULT -> MEMORY -> OBSERVE again inside one worker run, one short
   decision every 20-60 s of block time, until the block is filled or the wall
   budget is spent. The state is checkpointed after every decision.
5. `scripts/tick.ts` keeps the intention, the signals, the dire email, the
   critic, the judge (now on Ultra when a reflection is due) and the soul; it
   stops asking for a whole block in one call.
6. No new clock, no second loop: `plan.startedAt`/`endsAt` stay the one block
   clock and the page still plays `plan.acts`.

## 8. Bugs this also fixes

- Ultra (deep reflection) and GLM (prose) are never called.
- `soul.runs.lastError = null` is written after a failed verdict, hiding it.
- Judge drives come back pinned near 1.0 and are not kept apart.
- A rule edit can rewrite more than one rule; now exact key, capped text.
- The critic and the judge run on a block that was never decided.
- `applyRest` re-marks a stale plan `running`.

## 9. Where it is, now

Pushed and running in `main`: the world (`manifest.ts`), the observation
(`observe.ts`), the decision and its check (`decide.ts`), the world's answer
(`act.ts`), the loop (`loop.ts`), the worker (`tick.ts`), the page line and the
steps view (`src/mind-view.ts`, `src/stream.css`, `index.html`).

The old one-call path is out of the live path: `readRich`, `applyRich`,
`systemPrompt` and `whatISee` are gone. `apply.ts` and `manor.ts` still exist
because dead page files (`src/main.ts`, `src/world.ts`) import them; nothing in
the live path calls them.

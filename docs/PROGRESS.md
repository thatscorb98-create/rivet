# Where Rivet stands

Written for the next agent that opens this repo cold. Read this, then
`docs/CHANGELOG.md`, then `NOTES.md`, then work.

## Roadmap split (read this first, from 2026-12-13 00:10 ET)
Corbin sent a full roadmap: `docs/ROADMAP.md` (Pino-style autonomous mind
integration). It is the priority now. It is being done in a separate code chat,
which owns the cognitive loop.

- The code chat owns: `scripts/tick.ts`, everything in `scripts/mind/`,
  `shared/types.ts`, any new `scripts/world/` or `scripts/loop/` files, and the
  page files `index.html`, `src/main.ts`, `src/enclosure.ts`.
- An hourly push still runs until 6am. It must NOT edit those files.
- The hourly push instead works on: subject parts in `shared/subjects.ts` and the
  critic note looping into the next painting, tap-to-open hit shapes in
  `src/paths.ts`, gallery and bulletin polish, and the wording of his thought
  cards.
- Always `git pull --rebase` before you commit, and never force push.

## The live page
https://thatscorb98-create.github.io/rivet/ — phone first, 390x844, no sideways
scroll. State comes from
https://raw.githubusercontent.com/thatscorb98-create/rivet/main/state/creature.json

## The mind, since 2026-12-13 00:30 ET
One block of five minutes is one worker run, and inside it he makes **one short
decision every 20 to 60 seconds of block time**, each after a fresh observation
that carries the world's real answer to the last act.

- `scripts/mind/observe.ts` — the observation: time, light, place, what the last
  act did, what he noticed, needs, memories, the intention, what is on offer and
  what is not, with reasons.
- `scripts/mind/decide.ts` — one call for one act, then a check: the action must
  be on offer, its parameters must name a real place or thing, the subject must
  not be a copy of his last three, and his spoken line must not be the same
  sentence as his thought. A refused answer is asked once more with the reason;
  a second failure is recorded as a failure.
- `scripts/mind/act.ts` — the world's answer. One action, a real change, one
  `ActionResult` with what changed and what he can see now.
- `scripts/mind/loop.ts` — observe, decide, check, act, keep, observe again, and
  checkpoint the state after every decision. 150 s wall budget, 300 s of block.
- `scripts/tick.ts` — the worker: key check, 90 s lock, the worker claim, the
  signals, `runBlock`, the critic on the new picture, the judge (Ultra when a
  reflection is due), the journal prose, the dire mail, the soul copy, the save.

## The clock
- `state/creature.json` is written by one tick every 5 minutes. The pg_cron job
  `rivet-tick` in Supabase posts to `tick.yml`. There is one clock. Do not add a
  second `schedule:` block to the workflow.
- The page clock is real time: `lastTick` plus everything since, with the day
  rolling over at local midnight. It must never freeze between ticks.
- The block is 300 seconds, and the page plays it off `plan.startedAt`, so a
  refresh lands him mid-block. `plan.acts` is added to as he really acts; it is
  no longer written in advance.
- `plan.partial` and `plan.outcome = 'partly'` say a block stopped short, and the
  judge does not smooth that into `done`.

## What is done
- Crayon drawing shared by page and critic (`shared/crayon.ts`).
- His body obeys the act: `setPose(anim, tool)` in `src/robot.ts`.
- The page is quiet: his thought, one strip, and three buttons (bulletin,
  requests, more about him).
- The bulletin and requests: the page writes to the `rivet_signals` table in
  Supabase with the anon key; the tick reads it in `scripts/signals.ts`.
- A dire request sends one mail a day at most.
- `npm test` runs `scripts/selftest.ts` (14 checks, the last one live only).
- The page says how old the worker run is, and shows the real steps in "what is
  happening" (`src/mind-view.ts`).

## What is not done yet, in order
1. Watch two live ticks in a row and confirm the block fills with 5 or more
   decisions and the page clock moves. If a block stops early, the log line says
   why (`stopped because:`).
2. His wishes (A to E): A wishes that work when granted, B obsessions that last
   days, C his own thought limit that sticks, D his own feelings including low
   days, E who Corbin is to him, with a note box and no orbiting.
3. Tap to open the board, the desk and him. Building insides he can enter.
4. "island" is to be renamed "overview".
5. The manor world in `scripts/mind/manor.ts` is dead weight kept only so
   `src/main.ts` and `src/world.ts` compile. Deleting those page files lets the
   manor go.

## How to check work before you call it done
- `npm run typecheck` and `npm run build` must pass.
- `npm test` runs the 14 checks without touching the real state.
- Run a block without touching the real state:
  `NVIDIA_API_KEY=test NVIDIA_API_URL=http://127.0.0.1:8787/v1/chat/completions STATE_PATH=/tmp/rv/state.json SOUL_PATH=/tmp/rv/soul.json MADE_PATH=/tmp/rv/made npx tsx scripts/tick.ts --mode tick`
  with `node scripts/fake-model.mjs` running. It must print the decisions table,
  the seconds, a saved PNG and a critic note.
- Open the live page after a push and look at it. A green build is not proof.

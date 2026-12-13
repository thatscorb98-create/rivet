# Where Rivet stands

Written for the next agent that opens this repo cold. Read this, then
`docs/CHANGELOG.md`, then `docs/RESULTS.md`, then `NOTES.md`, then work.

## The mind, since 2026-12-13 00:30 ET
One block of five minutes is one worker run, and inside it he makes **one short
decision every 20 to 60 seconds of block time**, each after a fresh observation
that carries the world's real answer to the last act.

- `scripts/mind/observe.ts` — the observation: time, light, place, what the last
  act did, what he noticed, needs, memories, the intention, what is on offer and
  what is not, with reasons.
- `scripts/mind/decide.ts` — one call for one act, then a check: the action must
  be on offer, its parameters must name a real place or thing, the subject must
  not be a copy of his last three, a thought must not repeat one he just had, and
  his spoken line must not be the same sentence as his thought. A refused answer
  is asked once more with the reason; a second failure is recorded as a failure.
- `scripts/mind/act.ts` — the world's answer. One action, a real change, one
  `ActionResult` with what changed and what he can see now.
- `scripts/mind/loop.ts` — observe, decide, check, act, keep, observe again, and
  checkpoint the state after every decision. 150 s wall budget, 300 s of block.
  An action he has taken twice running is no longer offered for that turn.
- `scripts/tick.ts` — the worker: key check, 90 s lock, the worker claim, the
  signals, `runBlock`, the critic on the new picture, the judge (Ultra when a
  reflection is due), the journal prose in GLM, the dire mail, the soul copy, the
  save.

Measured on the live workflow: 8 to 12 decisions in a full block, one every 25
to 33 seconds. `docs/RESULTS.md` has the table and the one run that stopped short.

## The clock
- `state/creature.json` is written by one tick every 5 minutes. The pg_cron job
  `rivet-tick` in Supabase posts to `tick.yml`. There is one clock. Do not add a
  second `schedule:` block to the workflow.
- The page clock is real time: `lastTick` plus everything since, with the day
  rolling over at local midnight. It must never freeze between ticks.
- The block is 300 seconds, and the page plays it off `plan.startedAt`, so a
  refresh lands him mid-block. `plan.acts` is added to as he really acts.
- `plan.partial` and `plan.outcome = 'partly'` say a block stopped short, and the
  judge no longer smooths that into `done`.

## The page
https://thatscorb98-create.github.io/rivet/ — phone first, 390x844, no sideways
scroll. State comes from
https://raw.githubusercontent.com/thatscorb98-create/rivet/main/state/creature.json

The main view is his thought, one strip, and three buttons. Behind "more about
him": feelings, the block, the gallery, the observer view, and "what is
happening" — the real steps he wrote (saw, remembered, asked, decided, checked,
did, the world said, kept, intending), each with the time in New York. Under it,
the last model request and answer, with no credential in it. The line under his
name says how old the worker run is and turns amber when no worker has run for
twelve minutes (`src/mind-view.ts`, `src/stream.css`).

## What is done
- Crayon drawing shared by page and critic (`shared/crayon.ts`).
- His body obeys the act: `setPose(anim, tool)` in `src/robot.ts`.
- The bulletin and requests: the page writes to the `rivet_signals` table in
  Supabase with the anon key; the tick reads it in `scripts/signals.ts`.
- A dire request sends one mail a day at most.
- `npm test` runs `scripts/selftest.ts`: 13 checks, and the fourteenth (Actions
  commits the state) is checked on the live run only.

## What is not done yet, in order
1. The paint cooldown is eight minutes (`offersOf` in `manifest.ts`), so in the
   block after a painting he circles the easel and cannot paint. It is honest
   (he said so himself: "I circled the easel all cycle and never put crayon to
   canvas") but it reads as a loop. Decide whether four minutes is enough.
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
- `npm test` runs the 13 checks without touching the real state.
- Run a block without touching the real state:
  `node scripts/fake-model.mjs` in one shell, then
  `NVIDIA_API_KEY=test NVIDIA_API_URL=http://127.0.0.1:8787/v1/chat/completions STATE_PATH=/tmp/rv/state.json SOUL_PATH=/tmp/rv/soul.json MADE_PATH=/tmp/rv/made npx tsx scripts/tick.ts --mode tick`
  It must print the decisions, 300 seconds of block, a saved PNG and a critic
  note. The GLM journal entry appears as `journal:` in that output.
- Open the live page after a push and look at it. A green build is not proof.

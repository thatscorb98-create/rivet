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
  reflection is due or he is thinking deep), the journal prose in GLM, the dire
  mail, the soul copy, the save.

Measured on the live workflow: 8 to 12 decisions in a full block, one every 25
to 33 seconds. With `short` thinking chosen: 5 decisions and acts of 50 to 80
seconds. `docs/RESULTS.md` has the table and the one run that stopped short.

## The five things that are his, since 2026-12-13 07:30 ET
All of it lives in `shared/mind.ts` and is read from `state/creature.json`; none
of it needs a model call to be true.
- **Wishes.** `ask` writes a wish with status `wished` and the id of the request
  it came from. The page's yes or no is the answer. On the next run
  `buildWishes` turns a yes into a built thing (a build key, a place, `uses: 0`),
  and the thing is offered as `use` wherever it stands. A wish he can already
  reach is not gated: the build for it is the easel, the desk or the board.
- **Obsessions.** `state.obsessions`, three days long, each with the date it
  fades. The judge may start one or end one; `upkeepObsessions` starts one when
  a question has stayed warm and fades the ones whose date passed. The
  observation says it colours his choice and does not make it.
- **Thought limit.** `state.thoughtLimit` is `short`, `normal` or `deep`. The
  loop reads it every decision: 25 s more per act and 5 decisions at most, or
  8 s less and 15 at most. Deep also sends the judge to Ultra from three lines
  since the last reflection.
- **Feelings and low days.** The five numbers are unchanged; `readLowDay` turns
  them into a low day at 0.45 and above (joy 45 %, calm 30 %, energy 25 %), and
  the line says it is not a reason to stop. Nothing in the loop reads it to
  pause: there is no sleep and no rest that stops the clock.
- **Corbin.** The board and the requests are the only channel, both ways, and
  they already existed. The prompt says he is unseen, older, fond, and the one
  who says yes; Rivet may answer him or not, never begs, and not every thought
  is about him.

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
him": feelings, the block, the gallery, the observer view, what he is on for days,
how deep he thinks, the day itself, what he wished for, and "what is happening"
— the real steps he wrote (saw, remembered, asked, decided, checked, did, the
world said, kept, intending), each with the time in New York. Under it, the last
model request and answer, with no credential in it. The line under his name says
how old the worker run is and turns amber when no worker has run for twelve
minutes (`src/mind-view.ts`, `src/stream.css`).

## What is done
- Crayon drawing shared by page and critic (`shared/crayon.ts`).
- His body obeys the act: `setPose(anim, tool)` in `src/robot.ts`.
- The bulletin and requests: the page writes to the `rivet_signals` table in
  Supabase with the anon key; the tick reads it in `scripts/signals.ts`.
- A dire request sends one mail a day at most.
- A wish that is approved is built into the yard and offered as `use`, and the
  thing he built stands in the yard on the page (`src/built.ts`).
- `npm test` runs `scripts/selftest.ts`: 18 checks, and the nineteenth (Actions
  commits the state) is checked on the live run only.

## What is not done yet, in order
1. The brain-view ring and tap-to-open insides: the board, the desk and him, and
   the insides of a build he can enter. Not started, on purpose.
2. The manor world in `scripts/mind/manor.ts` is dead weight kept only so
   `src/main.ts` and `src/world.ts` compile. Deleting those page files lets the
   manor go.
3. The build catalogue has six things. A wish that names none of them becomes a
   monument, which is the one build that is an ornament. Adding a seventh means
   one entry in `BUILDS`, a mesh in `src/built.ts`, and nothing else.

## How to check work before you call it done
- `npm run typecheck` and `npm run build` must pass.
- `npm test` runs the 18 checks without touching the real state.
- Run a block without touching the real state:
  `node scripts/fake-model.mjs` in one shell, then
  `NVIDIA_API_KEY=test NVIDIA_API_URL=http://127.0.0.1:8787/v1/chat/completions STATE_PATH=/tmp/rv/state.json SOUL_PATH=/tmp/rv/soul.json MADE_PATH=/tmp/rv/made npx tsx scripts/tick.ts --mode tick`
  It must print the decisions, 300 seconds of block, a saved PNG and a critic
  note. The journal entry appears as `journal (glm):` or `journal (own):` in that
  output. Add `FAKE_PACE=deep` (or `short`) to the fake model to see the depth
  change the block.
- Open the live page after a push and look at it. A green build is not proof.

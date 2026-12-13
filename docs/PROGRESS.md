# Where Rivet stands

Written for the next agent that opens this repo cold. Read this, then
`docs/CHANGELOG.md`, then `NOTES.md`, then work.

## Roadmap split (read this first, from 2026-12-13 00:10 ET)
Corbin sent a full roadmap: `docs/ROADMAP.md` (Pino-style autonomous mind
integration). It is the priority now. It is being done in a separate code chat,
which owns the cognitive loop.

- The code chat owns: `scripts/tick.ts`, everything in `scripts/mind/`,
  `shared/types.ts`, any new `scripts/world/` or `scripts/loop/` files, and
  `.github/workflows/`.
- An hourly push still runs until 6am. It must NOT edit those files, and it must
  not touch `index.html`, `src/main.ts` or `src/enclosure.ts` while the chat is
  working, because the chat adds the live activity stream there.
- The hourly push instead works, in this order, on: subject parts in
  `shared/subjects.ts` and the critic note looping into the next painting,
  tap-to-open hit shapes in `src/paths.ts`, gallery and bulletin polish, and the
  wording of his thought cards.
- Always `git pull --rebase` before you commit, and never force push. A tick
  commit appears at :40 every hour; keep it and build on it.

## The live page
https://thatscorb98-create.github.io/rivet/ — phone first, 390x844, no sideways
scroll. State comes from
https://raw.githubusercontent.com/thatscorb98-create/rivet/main/state/creature.json

## The clock
- `state/creature.json` is written by one tick every 5 minutes. The pg_cron job
  `rivet-tick` in Supabase posts to `tick.yml`. There is one clock. Do not add a
  second `schedule:` block to the workflow.
- The page clock is real time: `lastTick` plus everything since, with the day
  rolling over at local midnight. It must never freeze between ticks.
- The block is 300 seconds, and the page plays it off `plan.startedAt`, so a
  refresh lands him mid-block.

## What is done
- Crayon drawing shared by page and critic (`shared/crayon.ts`).
- A block is a task plus 3 to 6 acts that add to exactly 300 seconds. Each act
  has `anim`, `tool`, `look`. The tick prints the seconds table.
- His body obeys the act: `setPose(anim, tool)` in `src/robot.ts`.
- The page is quiet: his thought, one strip, and three buttons (bulletin,
  requests, more about him).
- The bulletin and requests: the page writes to the `rivet_signals` table in
  Supabase with the anon key; the tick reads it in `scripts/signals.ts`.
- A dire request sends one mail a day at most.

## What is not done yet, in order
1. Check on the live page that a board line and a request land, then that a tap
   and a yes come back in the next block's prompt. If the row is not read, the
   fault is in `scripts/signals.ts` or the table policy.
2. The `make` line does not yet say the parts a subject needs. Put the subject
   and its parts in the prompt, with the last critic note, so the next painting
   answers the note.
3. His wishes (A to E): A wishes that work when granted, B obsessions that last
   days, C his own thought limit that sticks, D his own feelings including low
   days, E who Corbin is to him, with a note box and no orbiting.
4. Tap to open the board, the desk and him. Building insides he can enter.
5. "island" is to be renamed "overview". The mid-block refresh fix is done for
   the clock; confirm it on the page.

## How to check work before you call it done
- `npm run typecheck` and `npm run build` must pass.
- Run a block without touching the real state:
  `NVIDIA_API_KEY=... STATE_PATH=/tmp/s.json MADE_PATH=/tmp/made npx tsx scripts/tick.ts --mode tick`
  It must print the seconds table, the total 300, a saved PNG and a critic note.
  Note: `state/soul.json` is always written to the repo path, so restore it after.
- Open the live page after a push and look at it. A green build is not proof.

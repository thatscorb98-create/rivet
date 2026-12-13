# Rivet

> If you are an agent opening this cold: read `docs/PROGRESS.md` first, then
> `docs/CHANGELOG.md`. They say where the work stands and what is next.

A small robot in a yard. He paints, writes, thinks, and judges his own work.
The live page is https://thatscorb98-create.github.io/rivet/ and it is made to be
read on a phone at 390x844 with no sideways scroll.

## What one cycle looks like now

Every five minutes `tick.yml` runs `scripts/tick.ts` once:

1. **read him.** `state/creature.json` and `state/soul.json`. A missing or broken
   soul file gives his starting self and says so; nothing is filled in.
2. **lock.** If the last cycle wrote within 90 s and `reset` was not asked for,
   the run prints why and stops. GitHub's own `concurrency: rivet-mind` group
   with `cancel-in-progress: false` is the second lock.
3. **plan.** One call to Lightning with his yard, the things he has noticed and
   not painted, his drawing rules, his last three art notes, his drives and his
   skills. The answer is a goal, 3 to 5 ordered acts across the yard, one line in
   his head, one line out loud, and one thing to make. Under 3 acts or 2 places
   the answer is thrown away and the old block stays.
4. **make.** The block, the thought, the journal line and the piece go into his
   file. A page becomes a real file under `public/made/<slug>/`.
5. **look.** A painting is filled into a real 480x360 PNG with `node:zlib` and
   sent to `nemotron-3.5-super-vl-120b-a12b` as a data URL. The PNG is saved at
   `public/made/png/<id>.png`. The note is what works, what is weak, one change
   next time, a verdict and a feeling. No note is written when the call fails.
6. **judge.** One more call: mood, goal, made, look, verdict (good, mixed or
   failed), an unhappy line when it went badly, the next attempt, his character,
   his questions, his drives, a rule edit and a skill move. Only named things
   change, and only from the facts of this cycle.
7. **remember.** One line into the full log. A reflection only when six lines
   have passed, and then the kept set is rewritten and the trivial dropped.
   `soul.next` and `soul.memory.ongoing` carry over to the next cycle.
8. **save.** `state/creature.json`, `state/soul.json`, `state/runs.log`,
   `world/feed` and `public/made` are committed. Counters (cycles, failures,
   tokens, last model, last error) live in `soul.runs`.

Models, unchanged: Lightning with thinking off, then Laguna, then nano-omni;
ultra for deep reflection; glm for prose; super-vl for pictures. Every call logs
its tokens.

## The yard

Daylight is the default look: a gradient sky, a low warm sun with soft shadows,
and a light floor that never falls to near-black (the sun stays above the fence
line at every hour). Grass tufts, flowers, stones, a fence, a garden bed, a flat
stone path, a pond with a glint, three trees, reeds, clouds, three birds, a
bench, a wheelbarrow, a watering can, boards, a ladder, a pot, a post box and a
lantern. Thirty things are named in `shared/yard.ts`; the four spots each hold a
different subject (easel, desk, board, seat), and the easel shows the painting he
last made.

Walking: he turns on the spot when the turn is over 0.25 rad, and then crosses at
about 3 units a second (a shuffle under 0.7 units stays slow).

## What is still weak

- **The page shows what he is doing, but not yet what is inside him.** The
  observer panel reads `soul` from `state/creature.json`, and the step that
  copies the soul into that file has not landed yet, so "interested in",
  "recently discovered", "his character", journal, memories, "intends next" and
  the run counters are empty on the live page even though `state/soul.json` has
  them. Until that copy lands, read `state/soul.json` for that view.
- **No art note has been saved yet.** super-vl answered `finish: length` with an
  empty body on the first two real cycles, so by design no note was written.
  The budget was raised from 420 to 900 after that and is not yet proven in a
  live cycle.
- **Drives come back pinned at 1.0.** The judge answers 1 for every drive, so the
  drives do not yet pull the choice as they should. They need a range in the
  prompt and a clamp that keeps them apart.
- **One rule edit overwrote three rules** in one text and truncated a word. A
  rule edit should replace exactly one rule's text and nothing else.
- **No real 24 hour test has been run.** Three live cycles ran (3 cycles, 0
  failures, about 18 000 tokens, paintings with PNGs saved). A 24 hour run is
  still to do.
- The night consolidation exists in code (`consolidate`) but is only triggered by
  a reflection, not by the clock.

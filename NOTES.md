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

- **The inside view is live now.** `state/creature.json` carries `soul`, so the
  observer panel and the brain ring read his interests, character, journal,
  memories, "intends next" and the run counters from the same file the page
  already fetches.
- **His journal writes in prose again (2026-12-13 05:35 ET).** The prose model
  spent the whole 500 token budget on its thinking trace and returned no text, and
  the call was killed at 20 s while the model needs about 35. Now 3000 tokens of
  room, a second ask when it ends on `length`, and 60 s for a `reply`. Confirm on
  the next live block: the log should say `journal (glm):`.
- **No art note has been saved yet.** super-vl answered `finish: length` with an
  empty body on the first two real cycles, so by design no note was written.
  The budget was raised from 420 to 900 after that and is not yet proven in a
  live cycle.
- **Drives are clamped and spread.** `judge.ts` clamps each drive to 0..1 and
  keeps the old value when the answer leaves it out; the live file held
  `curiosity 0.85, creativity 0.25, energy 0.15, interest 0.75, confidence 0.15,
  social 0` at 08:30 UTC.
- **A rule edit is one rule now.** `oneRuleText` in `scripts/mind/judge.ts`
  takes one line out of a text that holds several, matches the key without case,
  and cuts a long line at a space, never through a word (check 26, 2026-12-13).
- **No real 24 hour test has been run.** Three live cycles ran (3 cycles, 0
  failures, about 18 000 tokens, paintings with PNGs saved). A 24 hour run is
  still to do.
- The night consolidation now fires from the clock too, once the counter is
  three times `REFLECT_AFTER` (check 25).

# Changelog

Newest first. One entry per change, with the commit it lives in. If you lose your
place, read this file and `docs/PROGRESS.md` before touching anything.

## 2026-12-13 (late)
- `art: his pictures are blocked in from the parts of the subject` ()
  New `shared/subjects.ts` composes pond, tree, ladder, house, bench, fence, path
  and rain the way a person blocks a drawing in: a sky band, a ground, the thing
  in the middle, and something running off an edge. His answer now asks for
  `subject` instead of hand-placed shapes, so he chooses the subject and the
  moment and the picture still reads. A hand-drawn answer is still allowed, but
  it needs 5 shapes and two colours or it is refused. The signal path is proven:
  a tap of YES on the live page reached the next block's prompt.

## 2026-12-13 (later)
- `walk: he starts where the clock says, and he walks round his props` ()
  On the first look the page puts him at the stand point of the act he is in, so
  a refresh does not show him walking up from the middle. `src/paths.ts` now
  keeps every prop (easel, desk, board, seat) as an obstacle with a 0.95 pad, and
  `standAt` stops him a step in front of the prop instead of inside it. The
  prompt also says where he worked last block, so he does not pick the same place
  every time.

## 2026-12-13 (night)
- `page: only what he is thinking now, a bulletin, requests, and three pictures` (f8335d6)
  The main view is his thought, one strip of what he is doing, and three small
  buttons. Feelings, drives, the block, the gallery and the observer view moved
  into a sheet behind "more about him". The gallery shows the newest three, then
  "show all". Sheet styles are at the end of `src/zoo.css`.
- `signals: his board, his requests, and one daily email for a dire need` (ec0bd77)
  New `scripts/signals.ts` reads `public.rivet_signals` in Supabase (Corbin's taps
  and answers). `applySignals` puts them into his state and into `state.heard`,
  and `whatISee` says them in the prompt. `scripts/mind/step.ts` writes one
  `board` line and one `request` per block. A dire request sends at most one mail
  a day, to corbinjs98@gmail.com. `src/signals.ts` is the page's write path.
- `mind: a full answer, asked twice if it comes back thin` (1151baf)
  1100 tokens for a decision so the timeline and the drawing fit. The two-place
  rule is gone: real work keeps him at one place. A thin or cut-off answer is
  asked for once more instead of making an empty block.
- `body: he sits, paints, writes and reaches` (27e407a)
  `setPose(anim, tool)` in `src/robot.ts`: body targets for sit, paint, write,
  read, reach, carry, look, think, eased in. Hands move while he works, his head
  tips to the work, and he stops glancing at the camera while he works.
- `block: exactly 300 seconds, and every second says what his body does` (461c8a1)
  `task` (1 to 20 minutes, step of steps) and `anim`, `tool`, `look` on every act.
  `readRich` forces the seconds to exactly 300 and the tick prints the seconds
  table, so a thin block shows in the log.
- `art: his pictures are drawn in crayon now, on paper` (7f7a5c6)
  `shared/crayon.ts` turns his shapes into a plan of wax dabs. `src/feed.ts` and
  `scripts/mind/art.ts` both render that one plan, so the page and the critic see
  the same picture: wandering strokes that break, two colour passes, dark
  outline, off-white paper.

## Earlier
- `mind: one clock only, the Supabase timer` (f3b4daa) Removed GitHub's
  `schedule:` block; the pg_cron job `rivet-tick` calls `tick.yml` every 5 minutes.

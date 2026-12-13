# Changelog

Newest first. One entry per change, with the commit it lives in. If you lose your
place, read this file and `docs/PROGRESS.md` before touching anything.

## 2026-12-13 (night, the art)

- `art: a tall line is drawn tall, so posts, rails and reeds stand up`
  `shared/crayon.ts` drew every `line` shape as a horizontal sliver, whatever
  way it was meant to run. A fence post, a ladder rail and a reed came out as
  small squares on the paper. A `line` whose height is greater than its width is
  now a thin upright stroke. Reeds in the pond, the ladder, the fence and the
  bench legs all read as what they are. The page and the critic share this file,
  so both see the same picture.

## 2026-12-13 (night, the loop)
- `mind: the loop - observe, decide, act, and observe again inside one block` (f7bf993)
  One worker run is one 300 s block, and inside it he decides again every 20 to
  60 s of block time. After every act the world answers with what really changed,
  and that answer is in the next observation. `plan.acts` is added to as he acts;
  it is no longer written before it is lived. `plan.partial` marks a block that
  stopped short.
- `mind: one checked decision, asked twice at most` (bcb697b)
  `decide.ts`: the action must be on offer, its parameters must name a real place
  or thing, the subject must not repeat one of his last three paintings, and his
  spoken line must not be the same sentence as his thought. A refused answer is
  asked again once, with the reason; a second failure is recorded as a failure.
- `world: every action really changes the state, and answers with what it changed` (2f2d91c)
  `act.ts`: ten actions over six places, each returning `ActionResult` with
  `success`, `message`, `changes`, `observations`. Nothing is reported as done on
  the strength of the model having said it.
- `mind: the observation before every decision` (c46ff22)
  `observe.ts` writes the fresh look: time, light, place, what the last act did,
  what he noticed, needs, memories, the intention, what is on offer and what is
  not, with reasons. `manifest.ts` is now the live yard world.
- `tick: run the loop for one block, then look, judge and save` (10d2dd2)
  The worker keeps the key check, the 90 s lock, the claim, the signals, the
  critic, the judge, the prose and the dire mail, and hands the mind to the loop.
  A block with no decision is marked with the seconds it really has, not filled
  in. Ultra is used for the judge when a reflection is due.
- `page: the real steps, the worker line and the last call` (3015005, ba1f845)
  `src/mind-view.ts` and `src/stream.css`: "what is happening" lists the real
  events he wrote (saw, asked, decided, checked, did, the world said, kept,
  intending), and the page says how old the worker run is. With no worker it says
  the loop is not running.
- `docs: the audit and the architecture map` ()
  `docs/AUDIT.md`: the live path, what was unused, why he got so few decisions,
  why the block clock looked frozen, where the 53 s went, and what the change
  does.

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
  and `whatISee` says them in the prompt. A dire request sends at most one mail a
  day, to corbinjs98@gmail.com.
- `mind: a full answer, asked twice if it comes back thin` (1151baf)
  1100 tokens for a decision so the timeline and the drawing fit. The two-place
  rule is gone: real work keeps him at one place. A thin or cut-off answer is
  asked for once more instead of making an empty block.
- `body: he sits, paints, writes and reaches` (27e407a)
  `setPose(anim, tool)` in `src/robot.ts`.
- `block: exactly 300 seconds, and every second says what his body does` (461c8a1)
  `task` (1 to 20 minutes, step of steps) and `anim`, `tool`, `look` on every act.
- `art: his pictures are drawn in crayon now, on paper` (7f7a5c6)
  `shared/crayon.ts` turns his shapes into a plan of wax dabs.

## Earlier
- `mind: one clock only, the Supabase timer` (f3b4daa) Removed GitHub's
  `schedule:` block; the pg_cron job `rivet-tick` calls `tick.yml` every 5 minutes.

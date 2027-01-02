# Piece 91 proof: more talk and denser ticks at the same model spend

## What changed
- Schema 15, build marker `p91`. Backup branch `backup-before-p91-density` was made before work.
- **Measure first.** `scripts/mind/usage.ts` adds cheap stored per-robot/world-day counters `dayUse` (turns, talks, objections, answers, labors, modelCalls, promptBytes, tokensIn, tokensOut) and per-pair/day counters `talkUse` (`pair`, `talks`, `lines`). They start counting on the first p91 tick: no live counter existed before p91, so old days show only stored records. `scripts/report-density.ts [statePath]` reads any state file and prints per world day: ticks, turns per robot, talks between pairs, objections, answers, labors, model calls, prompt bytes and tokens, plus plain per-day vs per-tick limits.
- **Real model use counted at the call.** `scripts/mind/model.ts` wraps `askNvidia` around the original implementation and counts real HTTP attempts, prompt bytes and tokens in a pending list; `scripts/tick.ts` drains that list into `state.dayUse` in `write()`. All live model calls are made by Rivet's mind (yard robots make no model calls), so live counters show Rivet calls and zero for neighbours, honestly.
- **Small acts cost zero model calls when the hour plan is known.** In `scripts/mind/loop.ts`, only on p91 states with a stored plan part, a small local act (walk, look, sit, tend, examine, ponder, wonder, plain work and similar) is chosen locally before any model call. The branch keeps the plain words from the world/plan and logs `the hour plan is known, no model call`. Real choices (new idea, talk, objection, answer, vote, rite, lookup, painting subject) keep the model path. On a block that made no model call, `scripts/tick.ts` also skips the verdict and journal model calls and keeps his own stored words; no line is faked. Older schema fixtures keep the old path, so existing checks are unchanged.
- **More chances to talk without another mind change.** `scripts/mind/neighbour.ts` lowers `MEETING_GAP_MS` from 15 to 4 real minutes. `scripts/mind/ideas.ts` lets p91 tell the same idea again on the same day (the old same-day dedupe is skipped for version >= 15) and records a plain repeated-talk idea event even when no robot changes its mind. The one-mind-change-per-robot-per-day, one reasoned objection per robot per day and one answer per objection rules are kept unchanged.
- **Denser live ticks.** `scripts/tick.ts` uses `BLOCK_SECS=100` and `BLOCK_BUDGET_MS=150000` when `GITHUB_ACTIONS` is set (local defaults stay 300/360000). The workflow file was not changed (the push token has no `workflow` scope). With the existing `LOOP_BUDGET_MS=420000`, one job runs several 100s blocks back to back; measured steady p91 gaps are 147s and 152s, which is 47 to 49 ticks per 2-real-hour world day.
- Automated tests in `scripts/test-p91.ts`, wired into `scripts/selftest.ts`.

## Limits, plainly
- **Per world day:** one mind change per robot; one reasoned objection per robot; one answer per objection; one showing per robot; rites at their hours; cult gate on reasoned objections only.
- **Per tick/block:** one counted turn per robot per block; at most one model decision call per block before the small local branch; small-act cooldowns and the 4 real minute meeting gap per robot pair. Talks, tellings, questions and listening are not capped per day.

## Files changed
`shared/types.ts`, `scripts/mind/usage.ts` (new), `scripts/mind/model.ts`, `scripts/mind/apply.ts`, `scripts/mind/belief.ts`, `scripts/mind/ideas.ts`, `scripts/mind/neighbour.ts`, `scripts/mind/loop.ts`, `scripts/tick.ts`, `scripts/test-p91.ts` (new), `scripts/report-density.ts` (new), `scripts/selftest.ts`, plus `docs/p91-proof.md`, `docs/p91-proof.json`, `docs/p91-report-before.txt`, `docs/p91-report-after-copy.txt`, `docs/p91-report-live.txt`.

Main commits: `7936df8a0` (piece 91, rebased on live tick commits), `9c8623e78` (count Rivet once per block turn).

## Report on a copy of the real state (before and after)
Before (`docs/p91-report-before.txt`, copy of real live p90 state at `2026-12-29T17:52Z`):
- schema 14, build p90, day 26 hour 15.6; no `dayUse` or `talkUse` rows; model calls/prompt bytes not stored, only `lastCall` (35,026 request chars, 18,621 tokens).
- day 23: 7 ticks; day 24: 22 ticks; day 25: 18 ticks, Rivet 45 stored decisions; day 26: 9 ticks in the stored window, Rivet 35 stored decisions, 1 reasoned objection (Ruby on "we should paint the artstudio"), 1 real answer (Rivet hold), talks in window Pip & Rivet x1, Cog & Ruby x1; tours counter 0 before p91. Turns for the four neighbours and labors were not stored.
- cadence constant 13.69 ticks/world day at 8.77 min/tick; measured 56 tickTimes over 6.06 real h = 18.15 ticks/world day in that stored window.

After (`docs/p91-report-after-copy.txt`, the same live state copy migrated to p91 and run through one real p91 block at 100s, no hand-written live state):
- schema 15, build p91, day 27 hour 13.27. One real block made 3 decisions (`lookup`, `sun`, `walk`) with **0 model calls**, 0 prompt bytes; experts `dayUse` row Rivet turns 1, all counters stored and printed. The report prints per-day turns, talks, objections/answers, labors and model lines including `0 calls, 0 prompt bytes, tokens in 0 / out 0`.
- Limitations printed plainly: no counter exists before p91; on old days turns for neighbours and labors say "not stored (counter starts p91)".

## Live confirmed (real `origin/main` state and live page)
Polled `origin/main:state/creature.json` at 2026-12-29T19:29Z (latest snapshot `/tmp/p91-live-last.json`, live build `p91`, lastTick `2026-12-29T19:27:53.011Z`, day 27, hour 6.88):
- **Live state: schema 15, live build `p91`**, 5 `dayUse` rows and 1 `talkUse` row. The real tick migrated schema 14 / p90 to 15 / p91; no live state was hand-written. `dayUse` and `talkUse` counters start on this day (day 27).
- **Live ticks and talk on day 27 (8 p91 ticks):** 8 ticks in `tickTimes` on day 27; `dayUse`: Rivet turns 12, Cog/Pip/Moss/Ruby 7 each (Rivet's count still includes 5 extra from the double-count fixed in commit `9c8623e78`; fresh ticks after the fix add only 1 per block, next world day is clean), labors Rivet 2, Pip 3, Moss 2, Ruby 1, Cog 0; talks between pairs: **Cog & Rivet x2 (18 lines), Rivet & Ruby x1 (9 lines)** (`talkUse`); objections counter 2 (Moss and Pip on the house-from-the-right idea) plus Ruby 1; answers counter 2 (Cog hold x2); model: **21 calls, 184,452 prompt bytes, tokens in 40,518 / out 1,908**. Earlier snapshot at 19:17Z had 5 ticks, 17 calls, 131,265 prompt bytes, tokens in 32,150 / out 1,839.
- **Real live talk event day 27:** "Rivet told Cog about the idea \"the pond looks best at night\"." and "Cog told Rivet about the idea \"we should paint the house from the right with a flower\"." appeared in the live today feed, with Pip's objection, Cog's hold answer, and an actual shared labor "Ruby and Moss tended the bean row together for The Garden Circle".
- **Zero-model small acts live:** real live events include `decide: walk: the world needs it, no model call`, `decide: ponder: the hour plan is known, no model call`, `decide: weed: the hour plan is known, no model call`.
- **Live tick rate:** last steady p91 gaps 147s and 152s = **47 to 49 ticks per 2-real-hour world day** (target 45 to 55); earlier job startup/restart gaps were 199s and 313s.
- **Existing behavior kept live:** live state still has 0 cults; day 26 argument thread (Ruby objection, Rivet hold) remains; day 27 has real objections/answers/talks, shared labor, circle/rule events, and rites still on their hours in today feed (e.g. "Ruby and Moss tended the bean row together for The Garden Circle", "Moss broke the rule \"no painting after dark\"").

## Screenshots (live page at 390 wide)
- `.ui-shots/p91-live-home-390.png`: live page at 390 (innerWidth 390, docClientWidth 390, bodyScrollWidth 390, docScrollWidth 390, horizontal scrollers `[]`).
- `.ui-shots/p91-live-society-390.png`: live Society panel at 390 with 8 idea cards; artstudio card background `rgb(244, 238, 220)` cream, border `2px solid rgb(36, 50, 74)` navy, text `rgb(29, 39, 56)` navy; today feed shows the real day 27 talk, objection and answer lines. Width checks all 390, no horizontal overflow.

## Honest cost, from measured live numbers (not a guess)
Before p90 (measured live snapshot):
- tick window: 56 tickTimes over 6.06 real h = 9.24 ticks/real h = **18.5 ticks per 2h world day** (constant 13.69); old problem statement 13.7 ticks/day and 2.74 turns/robot/day.
- stored single call (`lastCall`): 35,026 request chars / 18,621 tokens; model calls per day were not stored before p91, so calls per day must be bounded from calls per block (1-3: decide, verdict, journal): **18-55 calls per world day = 9-28 calls per real hour**, prompt **0.65-1.93 MB/world day (0.32-0.96 MB/real hour)** at the stored 35 KB/call. Soul lifetime average: 61,917 runs, 73.16M tokens in / 14.24M out = 1,181 in + 230 out tokens per run.

After p91 (measured live):
- tick gaps 147s / 152s = **48 ticks per world day** (47-49); per real hour = 24 ticks.
- measured day 27 over 5 ticks: 17 calls, 131,265 prompt bytes, 32,150 tokens in + 1,839 out. Per tick: 3.4 calls, 26,253 prompt bytes, 6,430 tokens in.
- projected per world day at 48 ticks: **~163 calls, ~1.26 MB prompt bytes, ~309k tokens in + ~18k tokens out**. Per real hour: **~82 calls, ~0.63 MB prompt bytes, ~154k tokens in**.
- **Comparison:** model **calls are higher** (~3x if old was 3 calls/block, ~9x if old was 1: the exact old count was not stored), but each p91 call is much smaller (measured 7,721 prompt bytes/call and 1,891 tokens in/call vs the stored p90 lastCall 35,026 chars / 18,621 tokens). Prompt bytes and input tokens per world day are therefore **close to or below** the old measured range (0.65-1.93 MB and 0.34-1.02M tokens). The rate chosen (100s block, measured 47-49 ticks/world day) keeps the measured spend near now; if the call count itself must be capped later, the next knob is `BLOCK_SECS` (about 150-160s gives ~30-33 ticks/world day).

## Proof checks
- `npx tsc --noEmit`: exit 0.
- `npm run build`: exit 0 (built `dist/`).
- `scripts/test-p91.ts` (fixture only): migration to schema 15/p91 adds dayUse/talkUse and is idempotent; **a small act under a known hour plan makes zero model calls** (`out.calls === 0`, no pending model use, turn counter 1, "no model call" event); **two real talks in the same day add two talk events and leave mindChanges unchanged** with no new idea stance, 4-minute meeting gap checked (3 min false, 4 min true); objection counter stores Moss 1 on day 26.
- Existing focused suites `test-p90.ts`, `test-p89.ts`, `test-p88.ts` print their pass lines; standalone driver exit noise only from calling synchronous `run().then`, not test failures.
- Full `npm test` on the piece-91 tree (before the last two tick.ts-only tweaks: live 100s defaults behind `GITHUB_ACTIONS`, and the one-line turn dedup): **677 ok, 49 not ok of 726, exit 1**, exactly the same 49 pre-existing UI/CSS fixture failures as baseline p90 (checks 97, 144, 165, 175, 186, 209, 212, 230, 238-241, 246, 247, 250, 252, 255, 266, 276, 277, 281, 282, 288, 314-317, 330-335, 353, 354, 367, 613, 624, 627, 629, 630, 657, 678-680, 682, 215). After those two tick.ts-only edits, `npx tsc --noEmit` and `test-p91.ts` passed; the full suite was not rerun a third time.

## What is live, fixture-only, unverified
- **Live:** schema 15/p91 migration, dayUse/talkUse counters, model calls/prompt bytes/tokens stored per day, report script run on live state copy, 100s block tick defaults giving 47-49 ticks/world day, real day 27 talk/objections/answer/shared labor, zero-model small act events, live 390 page with cream/navy cards and today feed.
- **Fixture only:** exact zero-model assertion on `runBlock` small local (also observed live as "no model call" events), repeated talk with unchanged mindChanges, 4-minute meeting gap boundary, view of counter increments, migration idempotence.
- **Unverified / limits:** old per-day model call count before p91 cannot be recovered (counter did not exist); new tick rate covers a short live window (5 ticks at snapshot) and has not run a full 2-real-hour world day; the live day 27 Rivet turn count still carries 5 extra from the pre-fix double count (commit `9c8623e78` fixed new ticks; next world day is clean); no live talk in a world day after all mind changes used yet; visual checking was via Playwright at 390 only; workflow file was not changed (token lacks `workflow` scope), live rate comes from `GITHUB_ACTIONS` defaults in `scripts/tick.ts`.

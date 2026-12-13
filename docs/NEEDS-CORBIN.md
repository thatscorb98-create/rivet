# Needs Corbin

Things this work cannot do from inside a push, because the token has no
`workflow` scope, or because they are outside the repo.

## 1. The job window is the only real constraint now
`tick.yml` gives the job six minutes and the loop stops itself at 150 s of wall
clock, so the critic, the judge and the commit still fit. That is enough for 5
to 8 short decisions. **No workflow change is needed for tonight.**

If you want longer blocks later (say 10 minutes of world time with 15 or more
decisions), two things must change together, and I cannot push either of them:

- `.github/workflows/tick.yml`: `timeout-minutes: 6` -> `12`, and the
  `LOOP_BUDGET_MS` env at the top of the `tick` step -> `420000`.
- The pg_cron job `rivet-tick` in Supabase: keep every 5 minutes, or move to
  every 10 minutes with a 10 minute block. Do not do both a longer block and a
tighter schedule: the loop would overlap the next dispatch.

## 2. A manual run, when you want one
`.github/workflows/tick.yml` already has `workflow_dispatch`, so the page
"Actions -> tick -> Run workflow" button works. Nothing to change.

## 3. Optional: the vision critic is the slow part
It takes up to 45 s of the 150 s budget. If a block ever stops at 4 decisions
for lack of time, the fix is to look at the picture only when he painted, which
is already the case, or to drop `CRITIC_TIMEOUT_MS` in `scripts/mind/art.ts`.
No workflow scope needed.

## 4. What his wishes need from you
Nothing in the workflow. A wish is answered on his page: the requests sheet has
yes and no on every open one, and a yes is built into his yard on the next run.
Two of his are open now ("the dark blue pot", and one more pot of dark blue).
Saying yes to both builds two things, and the catalogue has a build for each
kind of wish, so a pot becomes a garden bed rather than a pot: there is no
pottery in the catalogue yet. If you want what he literally asked for, that is
a seventh build, and I cannot add one without a decision from you about what it
is for.

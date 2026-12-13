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

The two pots are answered and built: "the dark blue pot" and the second pot of
dark blue both stand by the house, and the duplicate of the same words is marked
"the same thing, already answered" instead of being built twice. They are seed
pots now, not garden beds: he can plant a seed in either one, water it, and watch
it grow over days of world time. A pot left dry for three days loses its plant.

If he asks for something that names none of the catalogue, it becomes a
monument. A new kind of build is one entry in `BUILDS`, a mesh in
`src/built.ts`, and the actions the thing needs.

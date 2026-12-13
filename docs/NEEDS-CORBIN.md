# Needs Corbin

Things this work cannot do from inside a push, because the token has no
`workflow` scope, or because they are outside the repo.

## 1. The job window is the only real constraint now
`tick.yml` gives the job six minutes and the loop stops itself at 150 s of wall
clock, so the critic, the judge and the commit still fit. That is enough for 15
short decisions: the 07:45 block took 15 acts of 20 s and filled all 300 s.
**No workflow change is needed for tonight.**

If you want longer blocks later (say 10 minutes of world time with more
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

## 5. The one roadmap test with no test behind it (11-14)
Roadmap Part 11 asks for a test that "GitHub Actions commits the state". Check
14 of `scripts/selftest.ts` does not do it: it prints
`skip 22 — checked on the live run, not here`, so `npm test` says 21 of 21 and
the row is PASS only because the live repo shows 5 tick commits in 20 minutes
(07:26, 07:31, 07:36, 07:42, 07:46).

It is not in this pass because `scripts/selftest.ts` is outside the files I was
given. Two ways forward, both yours:

- Say the word and I add check 22: a temporary copy of the repo, a fake state
  write, a local bare remote, one commit, and an assert that `lastTick` moved.
  Real, but it tests `git`, not Actions.
- Or leave it as it is and treat the tick commits in the Actions tab as the
  evidence. Nothing else in the roadmap depends on it.

## 6. One look on a real phone
Every page check in the audit ran in a cloud browser set to 390x844: no sideways
scroll (`innerWidth 390, scrollWidth 390`), the brain panel and the pot card open
over the yard, and FREE ROAM, LOCK ON and OVERVIEW still hit themselves with a
card open.

A real finger is wider than a point. When you have the phone, tap the pot once
(not on the rim), then the board, then him, and close each card on the ground.
The grown-box pick in `src/enclosure.ts` is the part that only a finger can
judge.

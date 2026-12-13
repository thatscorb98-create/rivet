# Changelog lines and audit changes, 2026-12-13 08:10 to 08:25 UT

These lines belong at the top of `docs/CHANGELOG.md`. They are here because that
file is 21 KB and the push channel for this pass cut anything above about 7 KB:
the write was refused or arrived cut short, and a cut file is worse than a file
that waits. Copy the section below into `docs/CHANGELOG.md` when you have a
minute, then delete this file.

## 2026-12-13 (the cheap items, smallest first)

- `tests: check 22 is a real check now, and the checks are small files`
  (ee471da, 77f0865, 2924128, 125f909, 6ecc09a, 3731046, 7bef184, 32a3ecf,
  e7896e8, caa896b, ac4fb5f, c7db10f, a526749, 5d3b4e9) Check 22 commits a
  state file to a bare remote in a temporary directory: init, add, commit, push,
  read the file back out of the remote, and fail if it is not committed or the
  time is wrong. `GIT_TERMINAL_PROMPT=0`, so a missing login fails instead of
  hanging, which is what a runner needs. It does not dispatch a workflow and does
  not claim to. `scripts/selftest.ts` is now the runner; the kit is
  `scripts/testkit.ts` and the checks are `scripts/test-a.ts` to `test-g.ts`.
  They run one after another because the fake model is one file and one mode.
- `journal: an entry says something of its own` (edab356) The sentences that
  carry his spoken line are dropped from the entry, because that line is already
  on the page as his line. If less than sixty characters is left, his own thought
  goes in instead, and it must not be the same sentence. A note says which
  happened. Check 18 now asserts that the entry does not contain his line, and
  that a thin entry falls back to his own words.
- `judge: a verdict he did not give is no verdict` (33985d5, 2c3f68f, 07305b3,
  de0ae06, 12dc84d) `parseJudgement` keeps `verdict` null when the answer carries
  none of `good`, `mixed`, `failed`. The block note says `no verdict`, his
  confidence does not move on a question the model skipped, and
  `soul.runs.lastVerdict` keeps the last verdict he really gave. The step is now
  four small files: `judge-facts.ts`, `judge-prompt.ts`, `judge-parse.ts` and
  `judge.ts`, which re-exports the same names `tick.ts` already imports.
- `docs: RESULTS is what the live runs do today` (733ab7f) The table is the
  07:45, 07:55 and 08:00 blocks: 15 decisions in 300 s, 11 in 224 s when the
  model was slow. The stale numbers (9 to 12 decisions, 21 checks, `skip 22`) are
  gone, and the two fixes show as 15 decisions at 15 different times with
  `changes` and `learned` on every record.
- `mind: the place keys nothing reads are dropped` (11e3017, 3f9dee1) New
  `prunePlaces` in `scripts/mind/tidy.ts`, called at the start of `buildWishes`,
  which the tick runs before it decides anything. A key that is not one of the
  yard's six places is deleted and logged. He is not edited by hand: the next
  live run did it. At 08:21 the file held `easel, middle, seat, desk, house,
  board`; `lamp` and `bunk` were gone.
- `tests: checks 23 and 24` (8bde563) A place key from the old house does not
  stay in his file, and an unclear verdict leaves his last real verdict standing.
  24 of 24 checks pass.

## What the audit rows say now

- 11-14 (Actions commits the state): **PASS** on the code side. Check 22 proves
  the commit and the push; the dispatch itself is still only visible in the
  Actions tab, and the check says so.
- 6-8 (a journal entry that repeats his spoken line): **PASS**. The entry no
  longer repeats it, and check 18 asserts that.
- 9-5 / the judge default: **PASS**. No verdict is no verdict.
- `state.places` carrying `lamp` and `bunk`: **PASS**. Dropped on the live run.
- `docs/RESULTS.md`: **PASS**. It matches the 08:00 block.

## Two items from the list that are not done

- **One fetch instead of two** (item 4): **not done.** The change is small, but
  it lives in `src/enclosure.ts` (33 KB) and `src/mind-view.ts` (14 KB), and this
  pass could not push either whole without the write arriving cut short. A cut
  page file is a dead page, so it waits. The way to do it: a `src/live-state.ts`
  that fetches once every 20 s and hands the same object to both views, with each
  view subscribing instead of calling `fetch`.
- **The raw-URL cache lag** (item 6): **no change needed.** Both page readers
  already ask for `${STATE_URL}?t=${Date.now()}` with `cache: 'no-store'`. The
  stale read in the audit was my own `curl` of the bare URL, not the page: the
  raw host caches a branch name for a few minutes. Nothing in the repo can change
  that, and the page already does what it can.

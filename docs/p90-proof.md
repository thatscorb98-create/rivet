# Piece 90 proof: real disagreement, argument threads and real objections for the cult rule

## What changed
- Schema 14, build marker `p90`. Backup branch `backup-before-p90-arguments` was made before work.
- **Real objections with reasons.** Old live ideas had `ignored` lists that blocked most remaining listeners, and old reactions used a fixed `adopt / argue / ignore` choice with no reason. Schema 14 unblocks old ignored robots and sends real talks, page reads and showings through one real-cause path (`reactToIdeaWithCause` in `scripts/mind/ideas.ts`). A robot that does not hold an idea can object with plain words and a plain why from its own different idea, its own agreed belief, and the real cause (heard talk, page read or showing). The objection stores `name`, `day`, `words`, `why`, `cause`, `sourceId` and `refs`. A holder never objects to its own idea, a robot that holds the idea does not object, and a robot that dropped the idea on the same day does not object. The existing one-mind-change-a-day rule is kept.
- **Answers in real talks.** `answerIdeaObjectionsInTalk` runs at the end of a real meeting or cafe exchange. A holder of the idea answers one reasoned objection: hold firm with a reason, change its mind, or drop the idea. The answer is stored on the objection as `answer` (`name`, `day`, `kind`, `words`, `why`, `refs`). Change and drop use the real `idea-drop` mind-change path (`dropIdea` for holders, positions, shared followers and history). Each objection gets one answer, so the thread stops after one round.
- **Shown on Society and in today.** `src/ideas-view.ts` draws each idea card with separate `for` and `against` sides, names, days, objection words and why, and the holder's answer with its why. CSS keeps the same cream card (`rgb(244, 238, 220)`), navy outline (`2px solid rgb(36, 50, 74)`) and navy text. `shared/today.ts` emits an `argument` today line for a new reasoned objection and an answer line when an objection is answered.
- **Cult rule uses real reasoned idea objections only.** `maybeFormCultsFromReligions` in `scripts/mind/belief.ts` still requires all old conditions and now also accepts reasoned objections (`words` and `why`) on the circle idea linked to the religion (`circle.ideaId`). Old bare objections without `why` do not count. The rule was not loosened.
- Automated tests in `scripts/test-p90.ts`, wired into `scripts/selftest.ts`.

## Files changed
`shared/types.ts`, `shared/today.ts`, `scripts/mind/apply.ts`, `scripts/mind/belief.ts`, `scripts/mind/copies.ts`, `scripts/mind/ideas.ts`, `scripts/tick.ts`, `scripts/selftest.ts`, `src/ideas-view.ts`, `src/style.css`, `scripts/test-p90.ts`, plus these proof docs.

Main commit: `bdaaf5b64` (pushed to `main` at 2026-12-29T17:08:12Z; live tick commits after that pulled it in).

## Confirmed live (real `origin/main` state and live page)
Polled `origin/main:state/creature.json` at 2026-12-29T17:52Z with live tick `2026-12-29T17:51:52.866Z`:
- **Live state: schema 14, live build `p90`**, day 26 hour 11.28, 0 cults. The real tick migrated schema 13 / `p89` to schema 14 / `p90` (`society: real idea objections, answers and argument threads are ready, schema version 14, live build p90` in the tick log). No live state was hand-written.
- **Real live objection, from a real cause:** on idea `we should paint the artstudio`, Ruby objected on day 26:
  - words: `I would rather stick with my own idea: "the pond looks best at night".`
  - why: `I hold the idea "the pond looks best at night": I agree, the pond looks best at night. I heard Rivet tell me about the idea "we should paint the artstudio".`
  - cause: `heard`; source: `idea-1798566459409-rivet-ruby`; refs to the artstudio idea and the real telling.
- **Real live answer in the same talk:** Rivet (holder) answered (hold, day 26):
  - words: `I still hold the idea "we should paint the artstudio" because I thought: "I look at the house.".`
  - why: `I thought: "I look at the house."`
  - refs to the idea and the answer event.
- **Live day 26 mind changes show the one-a-day rule working:** all five robots used their one mind change: Rivet `disagreement-switch`, Pip `belief-join`, Ruby `idea-disagree` (the real objection), Cog `idea-drop` (dropped the pond idea from a real copy act), Moss `custom-left`.
- **Live today feed on the page** shows both real argument lines: `Ruby objected to the idea "we should paint the artstudio": ...` and `Rivet answered Ruby's objection to the idea "we should paint the artstudio" (hold): ...`.
- **Cults live: 0.** The pond religion is still the closest: followers Cog, Pip, Moss (3); rite `we sit at the pond at night` kept on real days 24 (Cog/Pip) and 25 (Pip), 2 keepers. It has **no reasoned objection on the linked pond idea yet**: Moss has an old bare objection (`words: "I would rather look at the garden bed"`, no `why`, no `day`). The artstudio objection does not feed the pond religion because it is on a different idea and belief.

## Screenshots (live page at 390 wide)
- `rivet-p13/.ui-shots/p90-live-idea-390.png`: live Society artstudio idea card with `FOR` (Pip, Moss, Rivet agrees with days), `AGAINST` (Ruby disagrees day 26, words, why, and `Rivet answered (hold, day 26)` with words and why). Card colors: `rgb(244, 238, 220)` cream background, `2px solid rgb(36, 50, 74)` navy outline, `rgb(29, 39, 56)` navy text. Width 362 px inside 390.
- `rivet-p13/.ui-shots/p90-live-today-390.png`: live Society today feed with the real objection line and answer line.
- Both screenshots: `innerWidth 390`, `docClientWidth 390`, `bodyScrollWidth 390`, `docScrollWidth 390`, horizontal scrollers `[]`.

## Fixture-only checks (passing in `scripts/test-p90.ts`)
- Migration from p89 live-style state to schema 14 / `p90` adds idea positions/objections arrays and counts, is idempotent, and keeps old data.
- A real meeting objection from a robot's own different idea stores words, why, cause, day and source, adds a today `argument` line, and changes its position.
- A holder does not object to its own idea. A robot that already proposed one objection today cannot add a second objection today (one mind change a day).
- A robot that dropped the idea today does not object to the same idea today.
- A real page read creates a reasoned objection with words and why and a today argument line.
- A holder answer path for hold, change and drop: answer stored next to the objection with name, day, kind, words and why; only one answer per objection; change/drop use the real drop path; today feed has the answer line.
- Cult gate accepts a reasoned idea objection (`why` present) on the linked circle idea and rejects a bare objection with no `why` and the no-objection case.
- Tick cadence assertions from the shared cadence values.

## Rates (honest numbers)
- Live day length: `LIVE_DAY_HOURS = 2` (7,200 seconds). Observed live tick cycle: about 526 seconds (`OBSERVED_LIVE_TICK_MS`), so about **13.7 ticks per day**; each tick runs about 2 blocks, about **27 robot turns per robot-day world** in total across the 5 robots.
- A robot can formally meet up to about 8 times per day (`MEETING_GAP_MS = 15 min`), but the hard one-mind-change-a-day rule caps new objections at **at most 1 per robot per day**, and at most **5 per day across all five robots**.
- In real live day 26, before the first ~1 real hour of the day had passed, all five robots had already used their one mind change (one real objection, one real answer, plus copy/custom/belief changes). So the cap, not tick cadence, limits objections. The live world can produce a real objection and argument on the first day; no rate change was made because the live numbers show it already happens and the cap is the intended rule. The same cap also means a second objection from the same robot must wait for the next day.

## Checks run
- `npx tsc --noEmit`: exit 0.
- `npm run build`: exit 0.
- Focused `scripts/test-p90.ts`: pass; focused old `test-p88.ts`, `test-p89.ts`, `test-religion.ts`: pass.
- Full `npm test` final rerun after all code changes: **677 ok / 49 not ok of 726** (same 726 total and same 49 pre-existing UI/CSS failures as the p87/p88/p89 baseline; exit 1).

## What is still missing for the first real live cult
- **The pond religion needs one reasoned objection on its linked idea `the pond looks best at night`.** It already has 3 live followers, 2 real kept rite days and 2 current keepers.
- Moss is the only current non-holder of that idea and has the old bare objection without a `why`. Moss used its one mind change on day 26 (`custom-left`), so it cannot make a reasoned objection until day 27. Day 27 starts at about 2026-12-29T18:56Z (day 26 hour 11.28 at 17:51Z; 12 game hours = 1 real hour). When a real day-27 meeting gives Moss (or another non-holder) a real objection with a `why` on the pond idea, the next real tick's religion gate can form the first real pond cult with its causes. No rule was loosened and no live state was hand-written.

## What to watch next in live state
- `version 14`, `liveBuild p90`; reasoned objections with `why` and answers with `name`/`day`/`kind`.
- The pond idea objection by Moss gaining a `why` and an answer; then `cults` gaining `the pond cult` with `causes` (rite days, keepers, objections).
- No bare objection without `why` ever counts toward a cult.

## Needed from Corbin
- Nothing blocking. Do not hand-write an objection or a cult. Let the real ticks run into day 27 and watch the pond idea and the pond religion.

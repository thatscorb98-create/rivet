# Piece 89 proof: real cults, real rule consequences, real religion names

## What changed
- Schema 13, build marker `p89`. Backup branch `backup-before-p89-cults` was made before work.
- **Bad names closed as a class.** `shared/religion.ts` now rejects filler text (`same subject`, `the same`, `the thing`, `that subject`, `this idea`, `unknown`, `something`), empty names and template names. `generateReligionName` returns `''` and holds the religion back when there is no real name; `shortBeliefPhrase` falls back to real subject/source words; short belief names stay at most 6 plain words. `maybeFormReligions` does not create a religion without a valid name.
- **Live migration `ensurePiece89`** checks every live belief and religion. It repaired the live belief `we paint the same subject` to `we paint the rabbit` (from the circle subject `the rabbit`) and the live religion `the same subject religion` to `the rabbit religion`. It kept the religion id, founder Moss, followers, joined history and rite (rite id, hour, place and cadence; `rite.beliefWords` now `we paint the rabbit`). The old live belief source text about the Indian Pond Heron is still kept unchanged; only the short spoken name is plain, 4 words.
- The migration also removed the old p79-p88 timer-made rule acts (`"... because of the rule."` / `"... and broke the rule \"...\"."`) from rule followed/broken lists, while keeping real conflict records and real p89 acts (which have `reason` and `action`). Old robotEvents remain as stored history.
- **Cults only from real religion events.** `maybeFormCultsFromReligions(state, now)` runs at the end of `runReligionBlock` for schema 13+. A religion hardens only when all of these are live and real: live religion, live belief, live rite, at least 3 current followers, actual kept rite days >= 2, at least 2 current named followers among the keepers, at least one real disagree position with a `why`, and no existing cult for that religion. The new cult gets its own plain name, founder, start/formed day, `religionId`, `causes` (rite days, keeper names, objection records) and a rite clone that starts the next day; the religion stays live with `cultId`. Ordinary religions stay ordinary. The old live gate never fired because the old `maybeFormCults` was only reachable in the old `version < 10` migration path; schema 12 live ticks never called it, and no live belief had a real objection (`disagree: 0` for rabbit/bean/pond; easel had 2 objections but only 2 followers and one kept day by one keeper).
- Also fixed religion rites to respect a rule only while the rule is active (`ruleActiveNow`), so `no painting after dark` no longer skips the daytime 15:00 art studio rite, but still records the real conflict at night.
- **Rule consequences from real acts, not a timer.** Removed the live `applyRuleActs` call from `neighbour.ts` (legacy function kept only for old unit tests). `scripts/mind/politics.ts` has `ruleForbiddenAction` and `recordRuleConsequenceForRealAct`. The hook runs from `act.ts` `ok` (covers perform paint/examine/lookup/etc), neighbour shared jobs, `moveRobot` (real painting at the art studio) and circle custom acts. A real forbidden act records `broken` with the act, place and plain reason; a real non-forbidden act while the rule is active records `followed` once per robot/day when the robot is a yes voter or at the subject place.
- **Society page:** rules card shows the passed tally, followed/broken counts with names, and every act with its plain reason; added `#societyCults` with cult cards showing name, founder, start day, causes and objections; religion cards hide invalid names. Added focused tests in `scripts/test-p89.ts` and wired them into `scripts/selftest.ts`.

## Files changed
`index.html`, `shared/religion.ts`, `shared/types.ts`, `scripts/mind/act.ts`, `scripts/mind/apply.ts`, `scripts/mind/belief.ts`, `scripts/mind/computer.ts`, `scripts/mind/ideas.ts`, `scripts/mind/neighbour.ts`, `scripts/mind/politics.ts`, `scripts/mind/religion.ts`, `scripts/tick.ts`, `scripts/selftest.ts`, `src/ideas-view.ts`, `src/style.css`, `scripts/test-p89.ts`, plus these proof docs.

Commits: `5de28b799` (main piece), `14fdc56c6` (rule-active rite fix).

## Confirmed live (real `origin/main` state and live page)
Polled `origin/main:state/creature.json` at 2026-12-29T16:42Z (last tick `2026-12-29T16:41:39.931Z`):
- Live state: **schema 13, live build `p89`**, day 25 hour 21.6. The real live tick migrated it from schema 12 / `p88`. No live state was hand-written.
- **Bad name repaired live:** belief `we paint the rabbit`; religion `the rabbit religion`, founder Moss, followers Moss/Cog/Rivet/Ruby, joined day 25 all four kept, rite still `we paint the same subject together` at the art studio hour 15, rite `beliefWords` is `we paint the rabbit`. Other religions unchanged: `the bean row religion` (5 followers), `the easel religion` (2), `the pond religion` (4).
- **Rule consequences live:** the 3 old timer follows (`sat at the pond ... because of the rule.`) are gone from the passed rule list. Real p89 acts are present:
  - **followed: 1** — Rivet, day 25, `lookup`, at netcafe: `Rivet followed the rule "no painting after dark": did not paint after dark; instead I kept wondering "what colour will the pond be in the morning light", so I went to the computer and looked it up.`
  - **broken: 2** — Pip and Moss, day 25, `paint`, at artstudio, 16:41:39Z: `Pip broke the rule "no painting after dark": painted at the art studio after dark.` and `Moss broke the rule ...` with the same real reason.
  - Honest note on schedule: robots did paint at the art studio after dark on the live tick, so the schedule did produce real night paintings; the real-act hook caught and counted them. No timer act was created.
- **Cults live: 0.** No fake cult was added. Live beliefs: `we paint the rabbit` disagree 0; `we check the bean row` disagree 0; `we sit at the pond` disagree 0; `we paint at the easel` disagree 2 (Pip and Rivet with real `why`).

## Screenshots (live page at 390 wide)
- `rivet-p13/.ui-shots/p89-live-society-390.png` (390 x 1500): live Society rules card with word `no painting after dark`, passed tally `3 yes, 0 no, 0 none`, `followed: 1 (Rivet) · broken: 2 (Pip, Moss)`, and the three real acts/reasons. Colors: dark card `rgba(18, 24, 28, 0.88)`, text `rgb(236, 231, 221)`.
- `rivet-p13/.ui-shots/p89-live-society-cults-390.png` (390 x 1400): `no live cults yet.` followed by the four religion cards, including `the rabbit religion`, `founder: Moss`, `belief: we paint the rabbit`. There is no live cult card to show yet because live has no qualifying objection.
- Both screenshots: `innerWidth 390`, `docClientWidth 390`, `bodyScrollWidth 390`, `docScrollWidth 390`, no horizontal scrollers.

## Fixture-only checks (passing in `scripts/test-p89.ts`)
- Filler religion/belief names are rejected (`the same subject`, `the same`, `the thing`, `that subject`, `this idea`, `unknown`, `something`, empty, templates); short belief phrase falls back to real subject/source words, max 6 words, plain words.
- Live-style schema 13 migration keeps religion id, founder, followers, joined history and rite; repeated migration is idempotent; old timer rule acts are removed while real conflict records and p89 acts with `reason`/`action` are kept.
- Multi-day cult fixture: live religion with 4 followers, real rite kept on day 24 by 2 followers and day 25 by 1 follower (2 days, 2 keepers), and a real disagree position with `why` hardens into a cult with plain name, founder, start day, causes (days, keepers, objections) and its own next-day rite; ordinary religions with no objection or too few followers stay ordinary; no fake cult from synthetic state.
- Real rule consequences: perform paint after dark records `broken` with action/reason/place; perform non-forbidden lookup by a yes voter at night records `followed` with action/reason; neighbour shared job and moveRobot painting at the art studio after dark records `broken`; no timer call creates acts.

## Checks run
- `npx tsc --noEmit`: exit 0.
- `npm run build`: exit 0.
- Focused `scripts/test-p89.ts`: pass; focused old `test-religion.ts`: pass.
- Full `npm test` final rerun after all code changes: **677 ok / 49 not ok of 726** (same 726 total and same 49 pre-existing UI/CSS failures as the p87/p88 baseline; exit 1).

## What live will need before the first real cult
From the actual migrated live state:
- **the pond religion is closest:** 4 followers, rite `we sit at the pond at night` kept on 2 real days (day 24 Cog/Pip, day 25 Pip) with 2 current keeper followers (Cog, Pip). It already satisfies followers, 2 days and 2 keepers. It has **0 real objections** on belief `we sit at the pond`. A real disagreement with a `why` is the only missing live event; the next real tick after that disagreement can form the first cult (no extra rite day needed). Next pond rite is day 26 hour 12.
- **the bean row religion:** 5 followers, belief `we check the bean row`; day 25 hour 15 kept only Pip (1 day, 1 keeper). Needs day 26 hour 15 garden at least 2 current followers keeping it (so 2 real days and 2 keepers) and one real objection.
- **the rabbit religion:** 4 followers, belief `we paint the rabbit`; day 25 hour 15 was missed by all under old p88's rule conflict. With p89, the daytime 15:00 art studio rite can run; it needs real kept days on day 26 and day 27 by at least 2 current followers (2 real days, 2 keepers) and one real objection.
- **the easel religion:** only 2 current followers and 1 kept day by 1 keeper (day 24 Cog; day 25 missed), even though it has 2 real objections (Pip, Rivet). Needs a third current follower, 2 kept days by 2 followers, and its existing objections still live.

## What to watch in live state over the next real days
- Schema 13 / `liveBuild p89`; no new filler religion/belief names; short belief names <= 6 words.
- Rule `no painting after dark`: counts and real reasons on each night act at the art studio; next night hours >= 19 or < 6; old timer follows stay gone.
- Cults count stays 0 until a real belief disagreement appears (most likely on `we sit at the pond`); then watch `causes` (rite days, keepers, objections), founder and started day.
- Next live rites: day 26 hour 12 pond, hour 13 easel, hour 15 bean row at the garden and rabbit at the art studio.

## Needed from Corbin
- Nothing blocking. All live changes came from the real tick/migration; no manual state writes. Do not hand-write an objection or a cult; just let the next real ticks run and watch the state fields above.

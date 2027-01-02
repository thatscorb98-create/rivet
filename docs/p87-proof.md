# Piece 87 proof: short belief names and real live rites

Snapshot read from `origin/main` at `10e1a0b4a` (tick 2026-12-29 14:22 UTC):
day 24, hour 17.53, `version: 11`, `liveBuild: "p87"`.

Backup branch before starting: `backup-before-p87-religion` at `258dd2858b036e1a03c178bd397597095a3afdf9`.

Commits pushed to `main`:
- `86358169a` p87: short plain belief names with full source kept and v11 migration
- `4d6418f25` p87: show short belief names on Society cards, belief cards, robot tab and religion history
- `e84209071` p87: add focused checks for short belief names and v11 migration
- `6def6f82a` p87: keep robot belief list readable inside cream card (light row background and readable timestamp inside the cream card)

## 1. Short belief names

Rule in `shared/religion.ts`: `BELIEF_MAX_WORDS = 6`; `shortBeliefPhrase` keeps ordinary words from the source/customs and cuts a place tail. `needsShortBelief` marks long old wording. Used at belief creation (`scripts/mind/belief.ts`, `scripts/mind/computer.ts`) and on the page (`src/ideas-view.ts`).

Migrator: `ensurePiece87` in `scripts/mind/belief.ts`, called from `scripts/tick.ts` after `ensurePiece86`. It keeps the old belief text in `belief.source`, writes the short phrase to `belief.words`, updates `religion.name` and `rite.beliefWords`, and leaves belief/religion/rite ids, founders, followers, positions, join/leave records, kept/missed days and `riteLog` untouched. `scripts/mind/apply.ts` sets `LIVE_BUILD = 'p87'`; schema version becomes 11.

Confirmed live after the p87 tick (actual `origin/main` state):

| Belief id | New `words` | Full old text kept in `source` | Positions kept |
|---|---|---|---|
| `belief-circle-1798525294375-ruby-pond-the-pond` | `we sit at the pond` | 235 chars, starts `We hold it true that "we look things up at the cafe computer...` | Ruby, Rivet, Cog, Pip, Moss all agree |
| `belief-circle-1798525069340-rivet-paint-the-artstudio` | `we paint at the easel` | 358 chars, starts `We hold it true that "we paint at the easel together...` | Moss agree, Pip disagree, Rivet disagree, Cog agree, Ruby agree |

Religions confirmed live:

| Religion | Id | Founder | Followers | Rite |
|---|---|---|---|---|
| `the easel religion` | `religion-circle-1798525069340-rivet-paint-the-artstudio-24` | Moss | Moss, Cog, Ruby | hour 13, `we paint at the easel together at the art studio`, `beliefWords: we paint at the easel`, `daysKept: [24]` |
| `the pond religion` (was `the cafe computer religion`) | `religion-circle-1798525294375-ruby-pond-the-pond-24` | Ruby | Ruby, Rivet, Cog, Pip, Moss | hour 12, `we sit at the pond at night`, `beliefWords: we sit at the pond`, `daysKept: [24]` |

The old religion name changed only because the plain-name rule derives from the new short belief phrase. No religion, founder, follower, position or rite was added or removed.

## 2. Live rite check (real state, no hand-written events)

Both rites were due on day 24. Both fired by the normal live tick. No live event was written by hand and no code fix was needed for either rite.

### Pond rite: hour 12, the pond religion

Fired at `2026-12-29T13:56:44.724Z` on day 24. Logged in `state/creature.json` `riteLog` and `riteEvents`.

- Kept: **Cog, Pip**
- Skipped: **Ruby** (`Ruby stayed at the seat by the water for talking with Rivet at the seat by the water`), **Rivet** (`Rivet stayed at the open park for park`), **Moss** (`Moss stayed at the bench for sitting on the bench, watching the new street`)
- Rite `daysKept` rose from `[]` to `[24]`; `kept` includes day 24 with Cog and Pip; `missed` includes day 24 with Ruby, Rivet, Moss and the reasons above.
- Keeper count: **2 followers kept** on day 24; **3 skipped**; **5 followers total**.
- `counts: false` and note: `A rite only counts once it is kept on 2 or more real days. Kept on 1 real day(s) so far.`

### Easel rite: hour 13, the easel religion

Fired at `2026-12-29T14:02:44.215Z` on day 24. Logged in `state/creature.json` `riteLog` and `riteEvents`.

- Kept: **Cog**
- Skipped: **Moss** (`Moss stayed at the open park for talking with Rivet at the open park`), **Ruby** (`Ruby stayed at the journaling place for sitting at the writing desk, writing a diary line in the journaling place`)
- Rite `daysKept` rose from `[]` to `[24]`; `kept` includes day 24 with Cog; `missed` includes day 24 with Moss, Ruby and the reasons above.
- Keeper count: **1 follower kept** on day 24; **2 skipped**; **3 followers total**.
- `counts: false` with the same 2-real-day note.

No rite failure occurred during this check, so there was no missed-rite cause to repair.

## 3. Browser check: robot beliefs tab at 390

Checked the live GitHub Pages site in headless Chromium at 390 x 844. Opened robot **Cog**, then the **beliefs** tab. Screenshot saved in the p13 `.ui-shots` folder:

`rivet-p13/.ui-shots/p87-robot-beliefs-390.png`

Measured on the live page after the migration:

- Robot own-voice lines shown: `I hold the belief "we paint at the easel".` and `I hold the belief "we sit at the pond".`; follower lines `I am a follower of the easel religion.` and `I am a follower of the pond religion.`; rite days kept for both rites.
- Card background: `rgb(244, 238, 220)` (cream).
- Card border: `2px solid rgb(36, 50, 74)` (navy outline).
- List rows background: `rgb(251, 247, 233)` (light cream); row text `rgb(29, 39, 56)`; timestamp `rgb(60, 75, 99)`; list items width 338, left 26, right 364 (inside 390).
- Viewport `innerWidth: 390`, `documentElement.clientWidth: 390`, `bodyScrollWidth: 390`; no horizontal scrollers found (`scrollers: []`).
- Note: two old stored rationale lines still contain a clipped earlier quote after `I heard Ruby tell me about...`; the belief and religion names themselves are short. The full original text remains in `belief.source`.

## 4. Current real counts (live `origin/main` snapshot)

- Religions: **2** live (`the easel religion`, `the pond religion`); cults: **0**
- Followers: **8 follower memberships** across 2 religions (3 + 5), belonging to **5 distinct robots** (Moss, Cog, Ruby, Rivet, Pip)
- Beliefs: **2** live
- Rites: **2** live, one per religion; **2 rite log entries** for day 24
- Rite keeper days: **2** total (`daysKept: [24]` for each rite); `counts` is still false for both because each needs 2 real days

## 5. Checks

- `npx tsc --noEmit`: exit 0
- `npm run build`: exit 0 (`dist/assets/index-nQ7ZKsG1.js`, CSS built)
- `npx tsx -e "import {run} from './scripts/test-p87.ts'; run()"`: passed
- Full `npm test`: **677 of 726 checks passed**, with the same **49** existing failures as the pre-p87 baseline (`/tmp/p83-failnums.txt`); the test process hangs after printing the summary (timeout exit 124), also as before p87. The piece 86 and new piece 87 checks printed as passed.

## Confirmed live / fixture only / unverified

- **Confirmed live**: schema 11 and build p87 in `origin/main`; short belief words and full `source` fields; unchanged religion/rite ids, founders, followers, positions and kept days; both day-24 rites fired with real kept/skipped followers and reasons; `daysKept: [24]` and `counts: false`; live browser screenshot at 390 with cream card, navy outline and no sideways scroll.
- **Fixture/unit only**: new belief creation under schema 11 using the short rule and full source (`scripts/test-p87.ts`); v10 to v11 migration against a synthetic fixture; idempotence and old migrators not downgrading.
- **Unverified**: a second real day of keeping the rites (so `counts` cannot become true yet); a new live belief actually formed after p87; Society religion cards, belief cards and religion history were updated and covered by existing tests/code, but only the robot beliefs tab was screenshot-checked in this piece.

## Needed from Corbin

Nothing blocking. The next real check is day 25 hour 12 and hour 13 to see keeper counts rise again and `counts` become true.

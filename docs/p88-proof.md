# Piece 88 proof: ideas that spread, and a plain today feed

## What changed
- Schema 12, build marker `p88`. Ideas now store real positions with reasons (agree/disagree), plain holder/disagree/member counts, and shared ideas with followers.
- A robot passes an idea it holds in a real meeting or cafe turn. A listener can agree or disagree from a real stored cause: heard a telling, read a page, or saw a showing. One mind change a day still applies through `changeMind`.
- Three holders start a shared idea with a plain name, real founder (first holder) and followers. Shared starts, joins, leaves, agreements, disagreements and tellings go in the existing history (`societyHistory` kind `idea`) and the existing event feed (`robotEvents`).
- Real migration `ensurePiece88` converts live stored holders/objections to positions/counts and starts shared ideas from stored holders. No live state was hand-written.
- Society page has a plain **today** section (current world day, newest first, real stored records only, plain empty message) and cream **idea cards** with navy outlines, shared idea name/founder/followers, holder/disagree counts and readable reasons.
- One screenshot at 390 wide: `.ui-shots/p88-live-society-390.png` (feed and idea cards visible, no sideways scroll).

## Confirmed live (real `origin/main` state and live page)
Polled `origin/main:state/creature.json` at 2026-12-29T16:04Z (last tick 2026-12-29T16:02:10Z):
- Live state: **schema 12, live build `p88`**, day 25 hour 13.47. It was migrated by the real live tick from schema 11 / `p87`.
- **8 ideas total, 7 active, 8 with stored positions**:
  - `the pond looks best at night`: 4 holders, 1 disagree, 5 positions, shared idea
  - `we should paint the artstudio`: 3 holders, 0 disagree, 3 positions, shared idea
  - `we should tend the garden bed` (day 24): 3 holders, 0 disagree, 3 positions, shared idea
  - `we should paint the rabbit`: 2 holders, 0 disagree, 2 positions
  - `we should paint the house from the right with a bird`: 1 holder, 2 disagree, 3 positions
  - `we should paint the house from the right with a flower`: 1 holder, 0 disagree, 1 position
  - `we should sit on the bench and watch`: 1 holder, 0 disagree, 1 position
  - old inactive `we should tend the garden bed` (day 23): 0 holders, 1 disagree, 1 position
- **3 live shared ideas**:
  - `the pond idea`, founder Ruby, followers Cog, Pip, Rivet, Ruby (day 23)
  - `the artstudio idea`, founder Rivet, followers Rivet, Moss, Pip (day 23)
  - `the garden bed idea`, founder Rivet, followers Rivet, Ruby, Moss (day 24)
- **4 circles, 4 live religions, 4 beliefs, 0 cults**, 4 `riteLog` entries. Two new religions started live on day 25 (`the bean row religion`, `the same subject religion`) through the existing belief rules.
- Live **today feed** had 29 real stored day-25 lines at the poll (cap shows first 10 + count of more). Examples from real state: `Cog told Ruby about the idea "we should paint the rabbit".`, `Ruby told Cog about the idea "we should sit on the bench and watch".`, `Moss and Pip painted "the artstudio" together for The Easel Circle.`, rule proposal/vote lines, and the pond rite line.
- Live day-25 idea tell events exist in the real feed. Live **new** agree/disagree idea positions beyond the migration were not yet present at this poll (`0` non-migration positions). That path is covered by fixture tests below.

## Screenshot check (live page at 390)
Screenshot: `rivet-p13/.ui-shots/p88-live-society-390.png` (390 x 1400, society pane of the live GitHub Pages site):
- 6 real today feed lines visible (`Cog told Ruby ...`, `Ruby told Cog ...`, easel circle painting, rule proposal, rule vote, pond circle custom).
- 7 idea cards rendered; first cards show shared idea badge, holder/disagree counts, shared name/founder/followers, circle and real reasons (including disagreement reasons).
- Feed line and idea card background both **rgb(244, 238, 220)** (cream), border **2px solid rgb(36, 50, 74)** (navy), text **rgb(29, 39, 56)**.
- `innerWidth 390`, `docClientWidth 390`, `bodyScrollWidth 390`, `docScrollWidth 390`, **no horizontal scrollers**.

## Fixture-only checks (passing in `scripts/test-p88.ts`)
- Old live-style ideas migrate: holders/objections kept, positions/counts added, repeated migration is idempotent.
- Agreement raises holder count; disagreement is kept with readable reason; duplicate agree/disagree blocked; holder cannot disagree with own idea.
- Three holders start shared idea with plain name `the pond idea`, founder Pip, followers Moss/Pip/Ruby; shared start/join/agreement in `societyHistory` and `robotEvents`.
- Real meeting pickup: holder tells listener with stored telling event; listener position cause `heard`, source id is the stored telling event; mind change stores telling cause.
- Cafe pickup: real cafe telling event at `netcafe`, listener cause `heard`.
- Page read pickup: real learning event, listener cause `read`, reason quotes the read page.
- Painting showing pickup: real showing stored and readable; listener cause `saw`; mind change stores showing cause id.
- One mind change a day blocks a second idea change for the same robot that day.
- Today feed newest first, only current world day, real empty list on an empty day, includes real circle event from the yard feed.

## Checks run
- `npx tsc --noEmit`: exit 0.
- `npm run build`: exit 0.
- Focused `scripts/test-p88.ts`: pass. Existing focused `test-ideas.ts`, `test-religion.ts`, `test-p87.ts`: pass.
- Full `npm test`: **677 ok / 49 not ok** (726 tests; same count and same pre-existing UI/CSS failures as the p87 baseline; exit 1).

## Carry-over: day-25 rites at world hour 12 and 13
Read from real live state (poll at 2026-12-29T16:04Z, live day 25 hour 13.47):
- **Due yet?** Yes, both hours had passed and both rites had fired live. Nothing was written by hand.
- **Hour 12, the pond rite** fired `2026-12-29T15:54:52.110Z`:
  - kept: **Pip**
  - skipped: **Ruby, Rivet, Cog, Moss** (real reasons: internet cafe, house, workbench corner talking, internet cafe showing)
  - **counts: true**; note: `This rite counts: it was kept on 2 real days.` (kept day 24 by Cog/Pip and day 25 by Pip; keeper count rose from not counting on day 24 to counting on day 25). The pond religion now has followers Rivet, Cog, Pip, Moss (Ruby left after skipping day 24 and day 25).
- **Hour 13, the art studio rite** fired `2026-12-29T16:01:03.934Z`:
  - kept: **none**
  - skipped: **Moss, Cog, Ruby**
  - **counts: false**; note: `A rite only counts once it is kept on 2 or more real days. Kept on 1 real day(s) so far.` (no keeper count rise on day 25).
- Day 24 rites were already fired before this piece: pond kept Cog/Pip (skipped Ruby/Rivet/Moss), art studio kept Cog (skipped Moss/Ruby); both counts false at that time.

## What is still unverified / fixture only
- New live agree/disagree positions from heard/read/saw causes: code is deployed and live idea telling events exist, but the observed live snapshot had no new non-migration idea position yet. This is fixture-checked only.
- New day-25 religions' own rites were not due yet at the observed hour 13.47 snapshot (only pond hour 12 and art studio hour 13 were checked).
- Browser check is one live screenshot at 390; no other screen size or interaction was tested.

## Needed from Corbin
- Nothing blocking. No live event was written by hand. Watch upcoming ticks for the first live agree/disagree idea position and for rites of the two new day-25 religions.

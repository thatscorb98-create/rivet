# Changelog

Newest first. One entry per change, with the commit it lives in. If you lose your
place, read this file and `docs/PROGRESS.md` before touching anything.

## 2026-12-26 (cafe picture, painting talk, and clearer labels)

- The internet cafe keeps the last public page and shows the photograph from
  that page. Rivet paints that same subject, and the painting note says what
  the page showed.
- A neighbour's opinion and the talk with Rivet use the painting, the cafe
  lines, and that robot's own likes.
- Map labels spread apart when two robots share the internet cafe or the art
  studio.
- Older gallery titles that said "as I keep it" show the painting's own name.
- Rivet can visit the cafe after his mind block even when his last act was not
  standing still. A waiting cafe picture is still painted first.
- Old neighbour desk notes that only copied "The bean row is well grown" stay
  out of the diary. Street and bench talk no longer repeat that garden fact.

## 2026-12-26 (robots use the amenities on their own)

- The page opens on what each robot is doing now. The desktop side panel shows
  that list. Chat, the gallery, and the diary open from their buttons.
- Rivet can go to the internet cafe, keep a picture subject from the cafe, and
  paint that subject at the art studio. The cafe computer does not download an
  image file.
- A neighbour can look at that painting, keep an opinion, and talk to Rivet
  about it. The map shows that talk in speech bubbles.
- Neighbours also visit the internet cafe, the art studio, and the other yard
  amenities.

## 2026-12-26 (diary notes and a shared art gallery)

- The diary shows notes a robot wanted to keep: a thought, a want, a feeling,
  or a private line. A day log is not shown as the diary.
- Neighbour robots write that kind of note at the journaling place.
- A neighbour painting is a picture of what that robot likes, with a caption.
- The gallery shows paintings from more than one robot, and each robot can
  open that same gallery.

## 2026-12-26 (map speech and busier robots)

- The map shows speech bubbles with the real meeting and shared-job lines,
  on desktop and on a narrow window. A bubble stays with the robot while
  that robot is still at the meeting place.
- Robots can meet again after 7 minutes, so a tick keeps them moving, meeting
  and talking.
- A meeting line says each weather fact once.
- A page pointed at its own state file shows that file. The live card stays
  on the live page.

## 2026-12-26 (desktop layout)

- On a desktop window the map, the five robots, meetings, talk and chat stay
  on screen together. The phone sheet is only for a narrow window.

## 2026-12-26 (robot lives, robot talk, local page, dock age)

- Neighbours now finish a walk with a real look, sit or check at that place, so
  the map no longer leaves them labelled "walking to" after they arrive.
- Meetings use each robot's own last act, like and the place they are in. Shared
  jobs keep a short talk. Meetings stay in the yard feed after later walks, so
  Rivet's meetings tab is not emptied by the 40-event cut.
- Local `npm run dev` reads `state/*.json` from the checkout. The dock age keeps
  its real time. Opening the phone sheet redraws the map. Walk starts a few
  steps from Rivet so he and the yard are both in the first 3D look.

## 2026-12-20 (act pacing, judge fix, UI revert, judge reasons, paint queue)

- Paint queue (`4fdc19c4`): a judge outage (http 503, 410, timeout, empty reply,
  network error) now keeps the drawing in `state.paintQueue` with id, title,
  subject, drawing, place, source, at and plain last error; no made page, try or
  verdict is faked. The oldest queued drawing retries after 20 minutes, doubling
  up to 2 hours, one judge call per block. Cap 10 drops the oldest with a plain
  trace line. New paintings still run while the queue waits. A real pass adds one
  made page and one paint try; a fail writes the fail try. The page and strip show
  `unjudged: http 503` and waiting for the judge. Checks 346-350; existing judge
  checks 320, 321, 326 and 345 still pass. On the next tick the live pending
  "the house at morning" moves into the queue instead of closing and vanishing.
- Judge reasons (`0d50d689`): painting subjects are whole short noun phrases with
  one simple article; live fragments `the line`, `a full bucket along` and
  `common type of sand` cannot return. Every judge try is `judged` or `unjudged`
  with a plain reason (`no key`, `http 503`, `timeout`, `empty reply`, `network
  error`). Checks 344-345.
- Act pacing (`491b29ae`): acts run on one block clock with real 20-60 second
  gaps and a guarded oldest-to-newest trace; no two acts share a second.
  Checks 341-343.
- UI revert (`14ce3a11`): old plain phone top bar, dark flat bottom bar, five
  tabs (his mind, what he asks for, chat, what he made, his diary) and the
  diary/recently card are back; Pino styling removed. Checks 329-335.
- Judge fix (`ecc947ef`): a judge outage is waiting for the eyes, not a failed
  picture: no failed try, rule or block, one wait line, and paint pauses until
  the judge recovers. Checks 319-321.

## 2026-12-17 (real-life topics, clean thoughts, retried lookups, piece 35)

- Topics (`c70cc918`): topics are real-life subject phrases from the question or
  reading (`color of water`, `pond life`, `sky and sea`, `painting water bands`,
  `big trees`), never a bare place or prop name; stored thoughts and topics are
  cleaned and rebuilt at tick start, dropping old map-object topics and
  furniture reflections. Check 295.
- Thoughts tab (`cdb4f75a`): the page reads `liveThoughtsOf` only (thoughtLog,
  never the journal or action list), and filters object captions, bare prop
  labels, activity recaps and generated action lines. Checks 238, 246, 292.
- Failed questions (`c70cc918`): failed lookups no longer block a retry; every
  failed search page gets one Wikipedia reference search. Checks 296.
- Checks: `npx tsc --noEmit` 0, `npm test` **301/301**, `npm run build` 0.
- Live: 07:14:19Z topics are `sky and sea`, `painting water bands`,
  `color of water`, `pond life`, `big trees`; no bare map topics or furniture
  reflection. Failed 06:30 and 06:06 questions retried and got live Wikipedia
  fallback readings (`Sky - Wikipedia` at 07:07:31Z, `Watercolor painting -
  Wikipedia` at 07:13:20Z) with notes in `lookups` and `thoughtLog`. Live page
  at 390 x 844 shows those topics and `other things - 2` with only his two own
  lines. Shots: `docs/shots/live-p35-topics-390.png`,
  `docs/shots/live-p35-painting-390.png`, `docs/shots/live-p35-other-390.png`.
- Unverified: physical phone/Safari; map redesign not started.

## 2026-12-17 (real questions, clean lookups, real-world topics, piece 34)

- Questions only from his own words (`fad5a5c4`, `337ad450`, `37619883`,
  `86bebdf6`, `908a6656`, `4caa97d2`): no question template from a thing or
  topic name; a model-chosen wonder must carry a worthwhile `question` or it is
  refused once; real question lines are kept in `thoughtLog` and recent decision
  or call question lines missed by the old code are rescued. Checks 289, 293.
- Failures only in `lookups` (`88dee0c1`, `f18bdc76`, `0d47c759`, `4427b164`):
  failed reads and bot checks have `fallback: true` and no feeling, topic or
  note; old failed records and failure thoughts are cleaned at tick start. One
  Wikipedia reference search can stand in for a live search that gives nothing
  or asks for a human check. Checks 290, 294.
- Search results (`e9851d3e`): ads and shop listings are skipped, references,
  Wikipedia and news are preferred, and all-shop pages are an honest failure
  with no note. Check 291.
- Thoughts and topics (`7862bb86`, `86bebdf6`): object captions and internal
  lines stay out of thoughts; plain real-world topics include `pond life`,
  `old trees`, `how fires work`, `sand life`; cafe notes and wonderings get
  their topic from the question and note; generic recaps no longer pile onto
  `the porch`. Check 292.
- Checks: `npx tsc --noEmit` 0, `npm test` **299/299**, `npm run build` 0.
- Live: 06:36:34Z lookup from real question "why does the water band need three
  colours and no outlines to be honest" -> `Color of water - Wikipedia`, real
  snippet, note with feeling energy, topic `the water`, in `thoughtLog` and on
  the live page at 390 x 844; live topic `the water` record stored; topics list
  yard 11, water 5, house 4, porch 3, fire 3, sky 1, pond 1, tree 1, other 12.
  The bad 04:48 entry is gone from `thoughtLog` and the page; it remains only as
  a clean `fallback: true` lookup failure. 05:01 and 05:06 failures cleaned too.
  Shots: `docs/shots/live-p34-topics-390.png`, `docs/shots/live-p34-water-390.png`.
- Unverified: physical phone/Safari; the Wikipedia fallback was tested but not
  observed in a live tick; old successful pre-fix lookup history was kept. No
  map redesign started.

## 2026-12-17 (real-life thought topics, reflections, cafe lookups, piece 33)

Backup branch `backup/pre-world-thoughts-2026-12-17` at `d9530538` was pushed
before edits. Parts: `9a6aa3f9` topics, `b4ac3542` reflections, `4c3fbe5e` cafe
lookups; follow-ups `2f9c5ba3`, `cfbaab1c`, `51977606`, `2ccda247`, `c872ac45`.

- Thought topics (`shared/thought-topics.ts`, `shared/types.ts`, `shared/mind.ts`,
  `scripts/mind/loop.ts`, `scripts/tick.ts`): plain real-life names; furniture
  (notice board, workbench, studio, journal desk) cannot be a topic; real map
  things stay; topics come from his wonderings/questions, cafe reads and
  Corbin's messages/letters; 14-day fade; no fake categories or vote buttons.
  Check 286.
- Reflections (`scripts/mind/reflections.ts`, `scripts/tick.ts`,
  `src/enclosure.ts`, `src/zoo.css`): one short line in his own words when a
  topic reaches the top or once a day, grounded in his real thoughts with a
  verbatim own-thought fallback; stored on `state.topics` and shown inside the
  opened topic. Check 287.
- Cafe lookups (`shared/lookup.ts`, `shared/questions.ts`, `scripts/mind/pull.ts`,
  `scripts/mind/act.ts`, `scripts/mind/loop.ts`, `scripts/mind/observe.ts`): a
  real wondering/question/top topic pulls him to walk to the internet cafe and
  look it up with the existing read-only one-page path. Note is 2-3 sentences
  with one of the five feelings, stored in `lookups` and in `thoughtLog` with its
  topic; failures are honest and invent no answer; short gap between reads and
  the same question skipped for two days. Check 288.
- Live-found fixes: search notes now use the real snippet instead of the result
  title and pair each snippet with its own result (`2f9c5ba3`, `cfbaab1c`); a
  ready question is not hidden by the generic 10-minute act cool-down
  (`51977606`); tick cleanup no longer treats later cafe notes as repeats
  because they share the same sentence shape (`2ccda247`); a DuckDuckGo bot-check
  page is an honest failure, not a learned fact (`c872ac45`).
- Checks: `npx tsc --noEmit` 0, `npm test` **293/293**, `npm run build` 0.
- Live: topics on the live page are plain (porch 18, pond 6, house 3, fire 3,
  garden 2, greenhouse 2, tree 2, water 2, park 2, light 2, other things 17; no
  workbench/studio/notice board/journal desk). Reflections stored live for the
  house and porch and shown inside the opened porch topic. Six live lookups by
  04:55Z: 04:17:20Z from wondering "the big tree" -> question "what is the big
  tree?", topic `the tree`, feeling energy, in `thoughtLog` and shown in `the
  tree`; 04:27:47Z house; 04:35:52Z grass tufts; 04:40:57Z fire pit; 04:48:28Z
  from top topic `the porch` (hit a DuckDuckGo bot check; recorded before the
  honest-failure fix); 04:54:59Z from top topic `the pond` -> question "what
  lives in a pond?", snippet note, feeling energy, stored in `lookups` and
  `thoughtLog` under `the pond` and shown on the live page.
- Live cat: `a cat at morning` (`painting-1797428604090`, 2026-12-16T13:43:24Z,
  verdict mixed, `reads: yes`) reads right at 390 wide (brown cat with ears,
  eyes, body, tail, four legs, sun, signature). The mooring rope entry is a
  failed try (`reads: no`), so the cat is the confirmed non-house painting.
  Screenshots: `docs/shots/live-p30-thoughts-390.png`,
  `live-p30-thoughts-pond-390.png`, `live-p30-thoughts-tree-390.png`,
  `live-p30-thoughts-topic-390.png`, `live-p30-cat-painting-390.png`.
- Unverified: physical phone/Safari; no live lookup has hit a bot check after
  `c872ac45`; the earlier title-only and pre-fix bot-check notes remain in live
  history and were not rewritten. No map redesign started.

## 2026-12-17 (real drawings, closed easel judge, true acts, piece 32)

Backup branch `backup/pre-real-drawings-2026-12-17` at `71152de5` was pushed
before edits. Part A `8095922b`, Part B `c1bcac07`, Part C `6744dc25`; judge-loop
follow-ups `ac45caf6` (settle at the easel before the block moves), `439b2a0b`
(pass when the judge says it reads) and `59d07bf3` (do not rewrite an older
decision when the easel settles).

- Drawings (`shared/looks.ts`, `shared/subjects.ts`): each subject has real
drawing code: mooring rope on a plank jetty with a blue water band, wooden post,
thick cloth/dark coil and tail; porch, crates, workbench, greenhouse; better
cat, tree branches, house, friend and self portrait; the old person-blob fallback
is gone (unknown things get a plain study sheet). `compose` takes retry and the
judge guide. Checks 284-285.
- Judge loop (`shared/zoo.ts`, `shared/types.ts`, new `scripts/mind/easel.ts`,
`scripts/mind/act.ts`, `scripts/mind/loop.ts`, `scripts/tick.ts`): live paint is
staged, not in `made`; the judge sees the PNG; a missing/partly/read-failed
drawing is recorded in `state.paintTries` and redrawn up to twice with the
judge's note; only a `reads: yes` (and not failed) pass enters `made`, `picture`,
`finished` and `public/made/png`; a judge error stops without saving. The loop
settles inside the block, while he still stands at the easel. Checks 286-287,
289-290.
- True acts (`scripts/mind/act.ts`, `scripts/mind/loop.ts`,
`src/enclosure.ts`, `shared/words.ts`): paint requires the easel spot in the
studio; pinning a card requires the real mark in the keepsake record; keepsake
activity comes from the place-specific job; the loop writes only the activity
the act really recorded and never the planned `lastDo`; the page top line and
strip read `state.place` and `state.activity` only. Check 288.
- Live fixes found during proof: settling after the whole block let the block
walk away, so redraws failed with "The canvas is in the art studio, and you are
not there" (`ac45caf6`); the live judge gave `reads: yes, verdict: mixed` for
plain-crayon houses, so a pass is `reads: yes` and not failed (`439b2a0b`);
in-loop settlement must not rewrite an older paint decision's result
(`59d07bf3`).
- Checks: `npx tsc --noEmit` 0, `npm test` **290/290**, `npm run build` 0.
- Live: at 03:34:28Z the house try 1 read `no`; try 2 at 03:34:32Z read `yes`
and passed, saved as `painting-1797478472372-r2` ("the house a flower", studio,
honest note kept). Earlier sittings recorded 3 tries each for workbench corner
and bean row with none added to `made`. Screenshots at 390 x 844:
`docs/shots/live-p29-drawing-top-390.png`,
`docs/shots/live-p29-drawing-open-390.png`.
- Unverified: physical phone/Safari; a pass for every subject; a live paint after
`59d07bf3`; the single pre-fix live decision entry at 03:33:40Z that was
overwritten was not repaired. No map redesign started.

## 2026-12-16 (stop hunting for answers, piece 31 part C)

Part C commit on `main` after Part B `375aac17`.

- Wonder lifecycle (`shared/wonders.ts`, `scripts/mind/more.ts`,
  `scripts/mind/pondering.ts`): `open`/`tried`/`letgo` status, max 2 open,
  30-minute let-go, dedupe, oldest let go to make room; wonder stores its real
  place; repeated-wonder answers no longer push ponder/wonder.
- Wondering leads to a try (`scripts/mind/loop.ts`): expire at pick, next own
  act is a real try at the wonder place (walking there if needed), close on the
  real act with found/thought, let go when nothing is left to try, remove the
  duplicate wonder append, fallback `stand` instead of another `ponder` at cap.
- Thinking balance (`shared/dayacts.ts`, `scripts/mind/day.ts`,
  `scripts/mind/manifest.ts`): `dayBalance` counts ask/ponder/think/wonder
  against real work today; thought acts come off the list at the cap.
- Chat and thoughts (`shared/answers.ts`): `thoughtLine` no longer repeats
  "still on my mind"; meaning and doing answers are built from today's real acts
  and places, with no "I have no answer" lines.
- Inner answer (`shared/inner-life.ts`, `scripts/mind/inner-life.ts`): prompt
  includes today's real acts and places and forbids the no-answer loop;
  `addAnswer` refuses loop answers.
- Carving names (`shared/keepsakes.ts`): `ownWord` prefers a real wonder or
  painting subject and short phrases.
- Checks 272-275 added. `npx tsc --noEmit` 0, `npm test` **275/275**,
  `npm run build` 0. Local built page opened at 390 x 844; shots
  `docs/shots/map3-c-workbench-390.png`, `map3-c-thoughts-topics-390.png`,
  `map3-c-thoughts-390.png`.
- Unverified: live GitHub Pages rebuild for Part C; physical Android/Safari.

## 2026-12-16 (more of the map to touch, piece 31 part B)

Part B commit on `main` after Part A `4860012c`.

- Keepsakes (`shared/keepsakes.ts`, `shared/world.ts`, `shared/types.ts`):
  bounded `state.world.keepsakes` with one fixed spot per place and replace-not-pile
  slots: workbench shelf (3), cairn (5), one mark per notice board, one leaf boat
  at the jetty, one woven mat at the reeds, one swing/feeder on the big tree,
  fire-pit tending, pond-tree ripples and one path leaf pile.
- Acts (`scripts/mind/more.ts`, `manifest.ts`, `loop.ts`, `rhythm.ts`, `day.ts`,
  `kinds.ts`): `carve`, `cairn`, `pinmark`, `floatboat`, `skipstone`, `tendfire`,
  `weave`, `hangswing`, `hangfeeder`, `touchwater`, `sweepflags`; each offered at
  its place, runs without a model call, counts as real work and changes state.
- Every real place has at least one real act on offer besides looks/stands.
- Chat orders (`scripts/mind/intent.ts`, `shared/lines.ts`, `scripts/mind/act.ts`):
  plain words map to each new act at the right place.
- Page (`src/landmarks.ts`, `src/yard.ts`, `src/enclosure.ts`, `src/camera.ts`):
  all kept marks drawn from saved state at fixed spots; internal views added for
  `board`, `stones`, `reeds`, `tree`, `pondtree`, `path`.
- Checks 269-271 added. `npx tsc --noEmit` 0, `npm test` **271/271**,
  `npm run build` 0. Local built page opened at 390 x 844; shots
  `docs/shots/map3-b-*-390.png`.
- Unverified: live GitHub Pages rebuild for Part B; physical Android/Safari.

## 2026-12-16 (map really organized, piece 31 part A)

Backup branch `backup/pre-map3-2026-12-16` at `40520285`. Part A commit on
`main`.

- Walks (`shared/layout.ts`, `src/yard.ts`, `src/details.ts`, `src/street.ts`):
  all walks straight with even spacing; pond walk to south shore; pondside
  stones straight east to the jetty stand; sandbox walk centred on its plot;
  house/studio/journal walks start on the street paving and meet straight door
  paths; no rotated stones or zigzag plot flags.
- Plots (`shared/layout.ts`, `src/yard.ts`): non-overlapping plot bounds, a
  notice-board plot, quiet ground pads for park plots, and street plot grounds
  matching their bounds.
- Squared layout (`shared/zoo.ts`, `shared/rooms.ts`, `shared/yard.ts`,
  `src/landmarks.ts`, `src/details.ts`, `src/yard.ts`): greenhouse, workbench,
  park board, park bench, water seat, fireside bench, fire pit, jetty,
  footbridge and stream squared to the axes; jetty over water with skiff in
  water; workbench crates/boards/ladder in one row; garden pots/can in one row;
  park board/lamp/bench in one row; reeds in one north-shore row; tools,
  notices, laundry and door details squared.
- Camera (`src/camera.ts`): internal `above` plan view; greenhouse, parkboard,
  jetty and bench views reframed. Controls and modes unchanged.
- Check 268 added for straight even walks, clean junctions, separate plots and
  squared features. `npx tsc --noEmit` 0, `npm test` **268/268**, `npm run build`
  0. Local built page opened at 390 x 844; shots
  `docs/shots/map3-a-*-390.png` (above and every view).
- Unverified: live GitHub Pages rebuild for Part A; physical Android/Safari.

## 2026-12-16 (broken live state, save race, menus and yard, piece 30)

Backup branch `backup/pre-live-fix-2026-12-16` at `7578d906`. State repaired on
`main` at `67a0cf08`; code landed at `f2f24f6c`; workflow guards at `06309100`
and `1f87d3cb`. Live page rebuilt by hand and serves `index-C44wDH1-.js`.

- Root cause: `state/creature.json` on `main` had nested git conflict markers
  around line 721 (`house.garden[0]`), so the page could not parse it and fell
  back to empty day 1. Concurrent `void publishNow` calls in `scripts/tick.ts`
  ran overlapping `git add/commit/pull --rebase --autostash/push`; the workflow
  save steps did not validate state and the REST fallback could overwrite a
  changed remote.
- Live state (`state/creature.json` at `67a0cf08`): resolved 12 conflict blocks
  to the newest value, checked for markers and duplicate keys, kept real
  history (`chat 80`, `made 40`, `journal 24`, newest garden value
  `2026-12-16T09:31:51.401Z`). Tick resumed and kept state valid (`day 10`,
  `chat 80`, `made 40`, `answers 98`).
- Save race (`scripts/mind/save.ts`, `scripts/tick.ts`): `stateProblem` /
  `stateFileProblem` refuse empty, marker, broken and non-object JSON; atomic
  validate-before-write; `SaveQueue` serializes local saves and pushes;
  `publishStateGit` validates before commit and after pulls, aborts rebases,
  restores state on conflict and retries pushes; REST fallback validates and
  checks the remote base sha before writing. `scripts/check-state.mjs` runs
  before the tick and talk workflow saves.
- Menus (`index.html`, `src/enclosure.ts`, `src/zoo.css`): four inner-life
  headings are real buttons with `aria-expanded` / `aria-controls`; tap opens
  and closes each list, and an empty list shows `nothing yet`. Tabs, topics,
  Show more and toggles checked live at 390 wide.
- Yard (`shared/layout.ts`, `shared/yard.ts`, `shared/zoo.ts`, `src/details.ts`,
  `src/yard.ts`, `src/landmarks.ts`): lamps, signpost, lantern and watering can
  moved onto their plots and off walks/barrel/board; five reed clumps moved to
  the shore outside water and clear of jetty, stones and footbridge; third bird
  perched on the park lamp cap; workbench crates, boards and ladder squared up
  without overlap and tool board turned to face its camera.
- Checks 262-267: validator refusal and untouched file; real-git refusal of
  broken state; three concurrent queued saves all valid with all commits kept;
  changed-remote conflict aborts cleanly without overwrite; menu contracts;
  yard geometry on plot/off walk/outside water/no overlap/bird perch.
- Checks: `npx tsc --noEmit` 0, `npm test` **267/267**, `npm run build` 0.
  Live: header `day 10 · 07:49:49`, all four tabs open, all 10 topics open,
  Show more 3 -> 6, all four inner toggles open/close; screenshots
  `docs/shots/live-mind-open-390.png` and
  `docs/shots/live-yard-{yard,lake,workbench,parkbench,garden,greenhouse,firepit,sandbox,footbridge,jetty,street,parkboard}-390.png`.
- Unverified: physical Android/Safari not tested; no live induced three-way
  save collision; raw GitHub cache can still show a slightly older tick.

## 2026-12-16 (giraffe order and honest unknown order, piece 29)

Backup branch `backup/pre-giraffe-fix-2026-12-16` at `7b388660` (live `main`
before this piece). Code landed on `main` at `1ffe051b`; docs and shots follow in
the docs landing commit. The live page was rebuilt (`index-BoNf51mC.js`).

- Root cause: the old reply kept only the first `done` line (the walk) and
dropped the paint; a stored paint intent could lack the walk step; the loop
collapsed `obey` into one walk plan act; `state.activity` was overwritten by
`intent.doing`; `giraffe` was missing from the subject keys and looks; and
"clean the whole map" fell into the generic place-list refusal.
- Giraffe subject (`shared/subjects.ts`, `shared/looks.ts`, `shared/reads.ts`):
giraffe is a core subject with its own crayon drawing (long neck, four legs,
spots, head, ears, horns, tail) and its own reader; the live painting reads
`giraffe` with 26 shapes.
- Real walk and truthful state (`scripts/mind/intent.ts`, `act.ts`, `loop.ts`):
paint `doing` names the asked subject; a missing studio walk step is added for
legacy paint intents; `obey` records the walk trace and its own decision
(`changes.place=studio`), then the act trace; it never invents a walk on a
failed step, builds the reply from the real step results, reports
`fromAct.activity` / `walkedTo`, leaves `standing in <place>` when the act
fails, and exports `orderActsOf` for separate walk and act page legs that sum
to the block seconds. The loop uses `orderActsOf` and prefers the reported
activity.
- One honest answer for an unknown order (`scripts/mind/work.ts`,
`shared/answers.ts`): `takeLines` writes no early command refusal; whole-map
cleanup gets one plain reply offering pick up the litter, tidy the yard, or
smooth the sand, with no fake act or success. No model calls were added; "what
he made", top line format, camera, tabs and the sandbox were not touched.
- Checks 258-261: far place order walks in state before the act; reply may not
name a place or act state does not show (failed paint says it did not paint and
why); asked giraffe is the painted subject and unique title and reads as
giraffe; unknown order gets one honest answer and no fake act. Total
**261/261**; `npx tsc --noEmit` 0; `npm run build` 0.
- Live proof at 390 x 844: second live send from the greenhouse walked
`walk -> studio` then `paint -> studio` and replied `I walked to the art studio
and painted a giraffe. I am still at the art studio.`; painting `from low down
a giraffe`, subject `giraffe`. Shots: `docs/shots/giraffe-live-answer-390.png`,
`giraffe-state-390.png`, `giraffe-picture-390.png` (picture shot over a local
route fixture of live state; no fixture written to state or live).

## 2026-12-16 (house-sized sandbox, piece 28)

Backup branch `backup/pre-sandbox-2026-12-16` at `4abbb57a` (live `main`
before this piece). Landed through the crit patch runner; see `docs/PROGRESS.md`
and the final report for the landed commit and live rebuild.

- New `shared/sandbox.ts`: `SANDBOX` plot/box constants, `BUCKET_SPOTS`,
  `BARROW_SPOTS`, `DIG_SPOTS`, `PILE_SPOTS`, `BUCKET_HOME`, `BARROW_HOME`,
  `onSand`, `defaultSandbox`, `sandboxOf`, `sandboxCopy`, `sandboxLine`,
  `sandboxSignature`, `runSandboxAct`. Five no-param acts: `bucket` (fill/carry
  then tip, moving on the edge and making/deepening a hole or growing a mound),
  `digsand` (real hole), `pilesand` (real mound), `pushbarrow` (moves barrow and
  newest mound to a plot spot, loads it), `smoothsand` (clears only holes and
  mounds, keeps tools/statue/yard). Every hole, mound, bucket and barrow has
  `day`, `date`, `at`; every act logs `act`, `day`, `at`, `from`/`to` and ids.
  `state.sandbox` is mirrored to `state.world.sandbox` by `syncWorld`.
- `shared/layout.ts`, `shared/yard.ts`, `shared/zoo.ts`: sandbox plot bounds,
  new `sandbox` walk from the main walk to the plot edge, wheelbarrow home on
  the sandbox plot, bucket as a real yard thing, sandbox stand point at
  `(13.55, 9.55)`, statue on the plot at `SANDBOX.statue`.
- `scripts/mind/manifest.ts`, `act.ts`, `rhythm.ts`, `day.ts`, `kinds.ts`,
  `feelings.ts`, `loop.ts`: five sandbox jobs with their own labels/lines and
  `needsParam: false`; `smoothsand` refused when flat; act handler only at the
  sandbox; acts counted as making/real work and added to `PLAIN_MOVES` and
  `WORK_FIRST.sandbox`; same act cap and no-same-place rule; no extra model
  call. `scripts/signals.ts` live card includes `sandbox`; `src/mind-view.ts`
  pulses on `sandboxSignature`.
- `src/sandbox.ts`, `src/yard.ts`, `src/enclosure.ts`: real plot ground, timber
  edge with path gap, planked wooden box with posts/caps/seams, sand surface as
  `ShapeGeometry` with real cut holes, hole walls/bottom/rim, dome mounds, sand
  grains, bucket on the edge with load; wheelbarrow moved to the plot with
  wheel, hub, handles, legs, rails and load; `yard.setSandbox` moves bucket and
  barrow from state. What he made, top line format, chat, camera, his mind
  topics and what he asks for tab were not changed.
- `scripts/test-q.ts` checks 253-257: plot/walk route; digging adds real hole;
  reload keeps holes/mounds/barrow; smoothing clears only his holes/mounds;
  bucket and barrow move and moves are recorded. Total **257/257**; `npx tsc
  --noEmit` 0; `npm run build` 0.
- Shots at 390 x 844: `docs/shots/sandbox-plot-390.png`,
  `sandbox-hole-pile-390.png`, `sandbox-smoothed-390.png` (local route fixtures
  from live state; no fixture written to state or live).
- Unverified: physical Android touch, and the first live sandbox acts after
  deploy (live state had no `sandbox` record at read back; the page draws the
  default clean plot until the worker writes one).

## 2026-12-16 (what he asks for, piece 27)

Backup branch `backup/pre-requests-2026-12-16` at `fa4fea8e` (live `main`
before this piece). Landed through the crit patch runner; see `docs/PROGRESS.md`
and the final report for the landed commit and live rebuild.

- New `shared/asks.ts`: real asks kept in `state.hisAsks`, in his exact words,
  with `about` (`a new activity`, `a change to his code`, `how he talks to
  Corbin`, `a thing in his world`). `plainAsk` is the chat's one-sentence/open
  question rule; `askRows` merges saved asks, real chat ask lines, `state.ask`
  and answers already in chat, closes once, never duplicates, sorts open then
  closed newest first. `recordAsk`, `answerOpenAsk`, `reconcileAsks`,
  `openAskRows`, `hasOpenAsk`. Pure code, no model/network.
- `scripts/mind/act.ts`, `scripts/mind/manifest.ts`, `scripts/mind/decide.ts`:
  ask action saves the real ask in history; ask offer names new activities, code
  changes, better talk and world things; one-open-ask/cooldown read the real
  history; `isOpenQuestion` uses `plainAsk` so the existing one retry for a
  broken ask stays the same with no extra model call.
- `scripts/signals.ts`, `shared/types.ts`: answer signal closes the open ask
  once with Corbin's words and day; empty answer closes nothing; live card
  carries `hisAsks`; state list typed.
- `src/enclosure.ts`, `index.html`, `src/zoo.css`: the same tab shows open
  first, then closed, both newest first; open rows show day asked and subject;
  answered rows show `Corbin said:` and day; empty line `he has not asked for
  anything yet`; 3 rows at a time with `Show more` +3 and reset on open. While
  an ask is open, the existing chat input sends kind `answer`; chat tab markup
  was not changed. No cards, forms, votes, scores or new panel; what he made,
  top line, camera and his mind topics untouched.
- `src/mind-view.ts`: pulse includes ask answer changes. `scripts/test-q.ts`
  checks 247 only real asks + empty line; 248 one-sentence rule + one retry;
  249 open before closed, newest first, day/subject tags; 250 answered ask shows
  answer/day and stays closed; 251 empty answer closes nothing; 252 answered in
  chat fixed from state without duplicate + Show more/no voting controls. Total
  **252/252**; `tsc` 0; `build` 0. Shots: `docs/shots/asks-open-390.png`,
  `asks-closed-390.png`, `asks-empty-live-390.png` (390 x 844; live list was
  empty, open/closed shot states were local browser fixtures).

## 2026-12-16 (thought topics in his mind, piece 26)

Backup branch `backup/pre-thought-topics-2026-12-16` at `1fa5f877` (live `main`
before this piece). Landed through the crit patch runner; see `docs/PROGRESS.md`
and the final report for the landed commit and live rebuild.

- New `shared/thought-topics.ts`: pure deterministic `groupThoughts(state,
  thoughts, max=12)`. Topic names are `the <word>` from words he used after
  `the`/`a`/`an` in at least 2 real thoughts; no fixed label list, no model or
  network call. One topic per thought: most common candidate word in his
  thoughts; ties use the nearest successful decision's real place within 15
  minutes, then first mention, then name. Sort by count desc, tie newer latest
  thought first; thoughts inside a topic newest first. Named topics need 2+
  thoughts and cap at 12; leftovers and unmatched lines go to `other things`
  last.
- `src/enclosure.ts`: `thoughtsDom` reads `hisList(s, 10000)` filtered to real
  thoughts (actions no longer crowd thoughts out of the cap), groups them, and
  renders topic rows with a plain count. A topic opens with the 3 newest
  thoughts, `Show more` adds 3 per tap, `all topics` returns to the list, and
  `showPane('thoughtSheet')` resets to the topic list at scrollTop 0. Sticky
  topic bar; older mind blocks hidden while a topic is open. Fixed sheet, drag
  guards, real tabs, what he made, top line, chat and camera untouched.
- `index.html`: hint updated; `#thoughtList` moved above `#mindExtras` wrapping
  interests/inner life. `src/zoo.css`: topic row, plain count, sticky bar, and
  `#thoughtSheet.topic-open #mindExtras` styles only.
- Checks in `scripts/test-q.ts`: 242 sort order + tie newer, 243 reload/order
  stability + real place tie-break, 244 fallback `other things` + cap + names
  from his words, 245 no hearts/likes/votes/scores/ratings/meters and plain
  counts, 246 mind tab topics and 3-at-a-time Show more. Total **246/246**;
  `npx tsc --noEmit` 0; `npm run build` 0.
- Live build check at 390 x 844 (63 real thoughts): 11 rows, `the house` 18,
  `the water` 8, `the porch` 3, seven 2s, `other things` 20 last; house topic
  showed 3 then 6 thoughts, newest first; fallback sequence 3,6,9,12,15,18,20
  then button hidden. Drag during topics check: 422 down to 302 px in 2 px
  steps, 0 text mutations while dragging, 0.61 ms/frame average handler+layout
  read (p95 0.8, max 1.3), 422 px rest height.
- Shots at 390 x 844: `docs/shots/thought-topics-list-390.png`,
  `thought-topic-open-390.png`, `thought-topic-more-390.png`.

## 2026-12-16 (phone UI fixes: pure thoughts, Show more, steady sheet, real tabs, piece 25)

Backup branch `backup/pre-ui-quick-2026-12-16` at `f65084df` (live `main` before
this piece). Landed through the crit patch runner; see `docs/PROGRESS.md` and the
final report for the landed commit and live rebuild.

- Thoughts (`index.html`, `src/enclosure.ts`, `scripts/test-q.ts` check 238):
  mind tab renamed `his thoughts`; `thoughtsDom` shows only `kind === 'thought'`
  rows newest first and no ACTION rows; current action remains on `#line` via
  `topLineOf`/`stripLineOf`. Shared `hisList` untouched.
- What he made (`index.html`, `src/enclosure.ts`, check 239): removed `#showAll`
  / `show all`; added `#showMore` `Show more`; `madeLimit` starts at 3 and
  adds 3 rows per tap by appending only new rows (`insertAdjacentHTML`), hides
  when all 40 are shown. Live sequence 3,6,9,...,39,40 verified at 390 x 844.
- Bottom sheet (`src/enclosure.ts`, `src/zoo.css`, check 240, old check 187
  updated): one fixed open rest height `OPEN_FRAC = 0.5` (422 px at 390 x 844;
  closed 86 px), removed saved variable `sheetFrac` and 0.42-0.78 range; drag
  follows finger with a single clamp, no `.open` toggle mid-drag, body stays laid
  out, grab height constant, cams transition off while dragging, text paints
  paused while `sheetDragging`. Measured 100-frame drag: handler 1.27 ms/frame
  mean (p95 2.1 ms, max 7.1 ms), page frame script cost 6.39 ms during drag
  (4.3-4.5 ms before), 0 px height deviation, 0 text mutations, rest 422 px.
- Real tabs (`index.html`, `src/enclosure.ts`, check 241): `role=tab`,
  `aria-selected`, `aria-controls`, `role=tabpanel`, `aria-labelledby`, roving
  tabIndex, Arrow/Home/End keys, `scrollTop=0` on every tab switch; names kept
  (chat, his mind, what he asks for, what he made).
- Camera unchanged: FREE ROAM and LOCK ON only; checks 209 and 230 still pass.
- Shots at 390 x 844: `docs/shots/ui-quick-sheet-closed-390.png`,
  `ui-quick-mind-390.png`, `ui-quick-made-390.png`.
- Gates: `npx tsc --noEmit` 0, `npm test` 241/241, `npm run build` 0.

## 2026-12-16 (clean map pass 2, real bridge, two cameras, no house growing, real garden, piece 24)

Backup branch `backup/pre-map2-2026-12-16` at `3e5ed938` (live `main` before
this piece). Code and docs landed together through the crit patch runner; see
`docs/PROGRESS.md` for the landed commit hash and live-proof status.

- Map pass 2 (`src/yard.ts`, `src/details.ts`, `src/street.ts`, `src/house.ts`,
  `src/landmarks.ts`): removed 70 random grass tufts, loose yard reeds loop,
  garden tool rack, post box, extra stepping-stone line, duplicate plot door pot
  and all 3 house potted plants; reduced loose reeds/pots, garden pots 4->2 and
  greenhouse seedlings 3->2; moved lake lamp from (7.7,10.55) to (5.0,10.9) in
  details and shared yard. Props remain grouped in `PROP_HOMES` plots. Check 231.
- Bridge (`shared/zoo.ts`, `src/landmarks.ts`, `src/paths.ts`): footbridge at
  (7.0,9.0), face -3.4416; new short stream from pond (4.8,8.32) to (9.77,9.86)
  with banks, pebbles, two stone abutments and caps, raised arched deck at y .52,
  rails and south landing (7.55,7.45); pond/stream obstacles and `bridgePath()`
  force a real north-centre-south crossing. Check 234.
- Camera (`index.html`, `src/camera.ts`, `src/enclosure.ts`): OVERVIEW removed
  from page, code and tests; exactly `roamBtn` FREE ROAM and `lockBtn` LOCK ON.
  LOCK `{yaw:0.2,pitch:0.18,dist:11}`, target y 1.0, frames whole body, garden
  bed and action. Checks 209 and 230; no OVERVIEW/island camera code remains.
- No house growing (`shared/mind.ts`, `scripts/mind/manifest.ts`, `act.ts`,
  `intent.ts`, `src/built.ts`, `src/house.ts`): house jobs only porch/tidy/
  examine; house plant/water/pick/tend/prune/potmove removed/refused; `tend`
  added; pot spec at greenhouse, garden spec at garden, built pot offset
  (1.5,-1.4); `builtPlaceOf()` normalises saved house pot wishes to greenhouse;
  house pot props removed. Check 232; old test-e/l/o place expectations updated.
- Real garden (`shared/world.ts`, `src/yard.ts`, `scripts/mind/act.ts`, `intent.ts`):
  bed records seed, plantedAt, growth, hoursGrown, waterings, lastWateredAt,
  tends, lastTendedAt, picked, pickedAt and harvests `{what,at,bed,grown}`;
  stages seeded 1 wet hour, sprout 2, grown 3, ripe at 6 wet hours and holds;
  tend adds 0.075 growth (0.5 h) with 1 h cool-down; dry >34 h stalls, >96 h
  loses growth, water resumes. `pickBed()` records food and returns bed to bare;
  `syncWorld()` persists through restart in `state.world.garden`. Four real
  stage groups drawn per bed (`stageGroupsFor`/`setBeds`). Check 233.
- Crayon tail (`shared/looks.ts`, `shared/subjects.ts`): fire pit redrawn as a
  nine-stone dark ring with crossed logs and three rounded flame tongues (no
  triangles/tents); new `wheelbarrow` look (wheel, loaded tray, two handles,
  stand leg) and `statue` look (stepped plinth with plaque, pale robed figure,
  head, arms), mapped before stone. Stone stays one boulder. Checks 235-237.
- Proof shots in `docs/shots/`: `map2-before-390.png`, `map2-after-390.png`,
  `map2-bridge-390.png`, `map2-garden-seeded-390.png`, `-sprout-`, `-grown-`,
  `-ripe-`, `-picked-` (all 390x844), and `map2-art-firepit-390.png`,
  `map2-art-wheelbarrow-390.png`, `map2-art-statue-390.png` (390x292).
- Gates: `npx tsc --noEmit` 0, `npm test` 237/237, `npm run build` 0.

## 2026-12-16 (real art: pictures read on their own, piece 23)

Backup branch `backup/pre-art-real-2026-12-16` at `68befe7c`. Deployed on
`origin/main`: `f729a352`, `1d38fc78`, final art commit `2a0ec215`
(`art: seed buried in wet soil, one boulder stone, bush detail`).

- `shared/crayon.ts` rewritten so every shape has its own semantic colour and
  fill+edge order, frame layers draw without outlines, line width is fixed, and
  optional `rot`/`outline` exist on `Shape`; old large shadow ellipses are gone;
  crayon texture and palette kept, no shading pass.
- `shared/raster.ts` new: shared real rasterizer at the page plan so PNG, judge
  and tests see the same marks; `scripts/mind/art.ts` uses it.
- `shared/looks.ts` new: readable recipes for tree, house, pond/reeds, bridge,
  bird, dog/cat/duck/rabbit, seed (buried in dark wet soil with rain), stone (one
  boulder with a crack), pot, fire, sea and cloud high in the sky; night frames
  paint dark iron sky and pale paper moon via `fitFrame(..., light)` and
  `paintFrame(..., sunC)`.
- `shared/subjects.ts`: semantic placement, narrower `nextOrder` colour rule,
  yard aliases (`reeds`->pond, `jetty/dock/pier`->bridge,
  `garden/soil/dirt/earth/bed`->seed, pot before seed), cloud detail replaced by
  a bush, generic unknown stays `simple`.
- Judge: `scripts/mind/judge.ts`, `judge-facts.ts`, `judge-prompt.ts`, `art.ts`
  pass the real canvas, store `reads` yes/partly/no, forbid calling a bad
  picture good, and no longer pass the obsolete drawing rules to the vision
  judge; `scripts/mind/act.ts` and `scripts/tick.ts` log `reads`/`simple`;
  `shared/zoo.ts` painting note type includes `reads`.
- Tests: `scripts/test-s.ts` checks 215-229 (15 named checks) render a real
  390-wide canvas and assert drawn forms (tree trunk+crown, house roof+door,
  pond water+reeds, bird/animal bodies, horizon+sun, no shadow, honest judge,
  generic simple, cloud high, yard aliases, night sky/moon, boulder stone,
  buried seed in wet soil). `npm test`: 229/229 pass; `npx tsc --noEmit` exit 0;
  `npm run build` exit 0. Proof table, 390-wide screenshots, verbatim judge
  notes and the tree improvement are in `docs/RESULTS.md`.

## 2026-12-16 (organised map, real stations and a true tidy, piece 22)

Backup branch `backup/pre-map-organized-2026-12-16` at
`d847ffb4f0107bcfee2fdfda3a670d547f39725a`.

- `map: organised plots, clear walks and grouped props` `90af9d26`,
  `shared/layout.ts` (new), `src/yard.ts`, `src/details.ts`,
  `src/landmarks.ts`, `src/camera.ts`, `src/paths.ts`, `shared/zoo.ts`,
  `shared/yard.ts`, `shared/rooms.ts`:
  - New pure layout source `shared/layout.ts` holds `WALKS`, `PLOT_GROUPS`
    and `PROP_HOMES`. One main walk runs street -> house/studio/journal ->
    greenhouse/garden -> pond/park, set at z=0 so no prop blocks it; branches
    reach the greenhouse and pond. Every building has its own plot with a
    grass margin; loose props are grouped with their building, and props with
    no job are gone (loose stones removed from `MOVABLE`/`REMOVABLE`/`THINGS`,
    fence post adds removed).
  - Studio, journal and house plots carry their own door pots, lamp, step and
    grouped props; the laundry moved to the back of the house plot; the garden
    pots sit by the greenhouse; the park bench, wheelbarrow, watering can,
    boards, ladder and clay pot stay on their layout homes. The page has no
    drag handler for props, so he interacts with them and never moves them.
  - Greenhouse dirt trays fixed in `src/landmarks.ts`: dirt is local to the
    tray (`y=0.07`) with shoots at `y=0.17`, so no dirt floats over the bench.
  - Camera reframed for 390 x 844: overview `ISLAND_EYE=(-28.88,41.86,0.2)`
    looking at `(-3.4,1.0,0.2)`; lock-on `yaw -1.8, pitch .5, dist 15`;
    named views for studio, journal, garden, greenhouse, porch and parkbench
    with the building and robot in frame and margin at the edges.
- `map: real stations, seats and commands` `scripts/mind/act.ts`,
  `scripts/mind/intent.ts`, `scripts/mind/loop.ts`, `scripts/mind/more.ts`,
  `scripts/mind/manifest.ts`, `scripts/mind/day.ts`, `scripts/mind/rhythm.ts`,
  `scripts/mind/decide.ts`, `shared/rooms.ts`, `shared/places.ts`,
  `shared/answers.ts`, `shared/landmarks.ts`:
  - `SPOTS` moved `path` to (1.4, 1.1) and `park` to (-10.2, 3.4) to keep
    stands clear of props; real `porch` and `parkbench` spots with labels
    `the porch of the house` and `the bench in the park`. New seats
    `PORCH_CHAIR` and `PARK_BENCH_PARK` with `benchFor`.
  - Commands live end to end: studio easel paint, journal desk write, porch
    chair sit/rest, park bench sit/ponder, garden/greenhouse plant/water/pick.
    Two-step commands do the walk and the work in the person's order, and a
    model reading with a wrong step place (for example garden walk then plant
    at the house) has its step place fixed from the words. A journal write
    always has a real line to write even when no wonder or thought is stored.
  - The trace records `place`, `room`, `station`, `chair`/`bench`, `sitting`
    and `via` where real. A sit from "go to the house and sit on the porch"
    records `place: porch`, `station: the porch chair`, `chair/bench: the
    porch chair`, `sitting: true`, with `room: null` and `indoors: false`; the
    old house place is kept so the earlier two-step check stays true.
- `map: true old-clutter count and a real tidy job` `shared/tidy.ts`,
  `scripts/tick.ts`, `shared/answers.ts`, `scripts/mind/act.ts`:
  - `syncTidyWithYard` counts every real change left in `state/yard.json` as
    old clutter (`legacy`) next to the counted sticks/stones/weeds/path.
    `tidyClean` is false while any old clutter stands; `tidyLeftLine` and his
    clean/dirty opinions report the old pieces.
  - `TIDY_LEGACY_ACT='picklegacy'` is a real tidy act that clears the old
    changes from the yard record; `nextTidyAct` picks it first. On start the
    tick auto-starts the `picklegacy` job when legacy clutter exists and runs
    real tidy acts until the yard record and counts are clean.
  - "clean the yard" starts the real job and names the old pieces; it never
    says already clean while clutter stands. "the yard is a mess" when the
    counted junk is zero is answered after he walked and looked: it lists the
    real counts, says the path is swept, leaves the garden bed as it is, and
    says he will put away anything out of place.
- `map: organic command steps, porch seat and journal line fixed` `ef30cec3`:
  `fixIntent` normalises every step of the named act to the word's place and
  keeps the studio walk for paint; `localIntent` uses the place before "and"
  for garden/greenhouse plant, water and pick and the journal place for write.
  The journal write fallback uses the first non-empty wonder, thought or a
  plain real line. The sit at the house clears the kitchen room, sets
  `sitting.place='porch'` and returns `place: porch`/`station: porch chair`
  for the trace; the obedience block drops the walk's room/via/entered flags.
- Checks 208-214 added in `scripts/test-q.ts`: 208 layout/walks/plots/props/
  removals; 209 390 x 844 overview/named/lock framing; 210 porch and park
  bench real sit places, commands, stations and trace; 211 six jobs end at
  their station from any start with routes; 212 old clutter count, truth,
  real cleanup and clean opinion; 213 anchored props and jobs never move
  scenery; 214 organic model command readings plant, write, sit and paint at
  the real station. Total **214 of 214** checks pass; `npx tsc --noEmit` 0;
  `npm run build` OK. Screenshots `docs/shots/p22-*.png`; live proof in
  `docs/RESULTS.md`.

## 2026-12-16 (his inner life from real state, piece 21)

- `mind: real insights, dreams, aspiration and dated answer` `9c0e43e3`,
  `a5f7b813`, `af3ed326`, `48502db2`, `e4d9f1e6`,
  `shared/inner-life.ts` (new), `scripts/mind/inner-sync.ts` (new),
  `scripts/mind/inner-pull.ts` (new), `scripts/mind/inner-life.ts` (new),
  `shared/soul.ts`, `shared/types.ts`, `scripts/mind/decide.ts`,
  `scripts/mind/loop.ts`, `scripts/mind/observe.ts`, `scripts/tick.ts`,
  `scripts/test-q.ts`, `src/enclosure.ts`, `src/zoo.css`, `index.html`:
  - Pure inner-life book: an insight needs at least 3 distinct real events
    (did, saw, liked or wondered), keeps his words, those events and its date;
    at most 6 alive; a 7th replaces the weakest by support/age and keeps
    `replacedAt`/`replacedBy` with an `insight-drop` event. A dream needs a
    real source (`like`, `want` or `wish`) with exact words/date; max 3 open;
    when really done it gets `doneAt` and stays; a walk to the studio does not
    close a painting dream. An aspiration needs at least 21 real days since
    earliest real material, 3 real likes and 10 actions; max 2 active; a change
    keeps the old one with date and `whyChanged`. His answer needs at least 1
    alive insight, 1 dream, 3 likes and 1 made thing; every past answer stays
    dated; exact repeats and copies of an insight are refused.
  - Stored in `soul.memory.innerLife` and mirrored to `state.insights` /
    `dreams` / `aspirations` / `answers` (newest first). `mirrorInnerLife`
    recovers any entry still in the state mirror if a soul write was missed.
  - Inner life changes real acts: a dream starts a walk to its real place or
    paints its real subject; an aspiration steers a day to its named place; an
    insight can become the thought he carries, spaced out rather than every
    act. Links are written to decision `changes` and trace (`insight`,
    `thought`, `dream`, `pull`, `aspiration`), and done dreams are matched to
    the real act.
  - The model step after the journal receives only numbered real events, real
    dream sources and real material; empty, placeholder, unsupported or
    invalid answers are refused and nothing is invented. Live state formed an
    insight (3 wonders), a dream (from a real like) and dated answers in the
    first block; a real walk to the studio carried the dream and the insight.
  - Mind tab: `#innerBlock` inside the existing `#thoughtSheet` adds plain
    lists `his insights`, `his dreams`, `his aspirations`, `his answer`,
    newest first, his exact words and date; no bars, meters, scores or new
    panels; the interests, screen, rooms and "what he made" are unchanged.
  - Part 0 check: mind-tab interests at 390 x 844 viewed in
    `docs/shots/mind-tab-piece20-390.png`; both interests in his words, newest
    first, nothing clipped, no bars/stars.
  - Checks 200-207 added (insight 3 vs 2 events, cap 6 and replacement, dream
    source/action/cap, dream done date, aspiration material/change history,
    answer dates and past answers, clean own words only, recovery of a missed
    soul write). Total **207 of 207** pass; `npx tsc --noEmit` 0; `npm run
    build` OK. Live proof in `docs/RESULTS.md`; aspiration stays empty until
    21 real days exist (about 17.5 days missing at proof time).

## 2026-12-15 (his own interests from his real likes, piece 20)

- `mind: real likes form his own interests` `1bc4698e` and
  `mind: an interest pulls the walk it can carry` `76b733cf`,
  `shared/interests.ts` (new), `scripts/mind/interest-sync.ts` (new),
  `scripts/mind/pull.ts` (new), `shared/soul.ts`, `shared/types.ts`,
  `scripts/mind/loop.ts`, `scripts/mind/decide.ts`, `scripts/mind/judge.ts`,
  `scripts/mind/judge-parse.ts`, `scripts/mind/judge-prompt.ts`,
  `scripts/mind/judge-facts.ts`, `scripts/mind/observe.ts`, `scripts/tick.ts`,
  `scripts/test-q.ts`, `src/enclosure.ts`, `src/zoo.css`, `index.html`:
  - Real likes only: explicit `liked` choices and judge likes validated against
    the block facts, plus legacy LIKE shelf entries matched to known yard names.
    The same thing liked 3 times forms an interest; 2 likes do not. Empty or
    placeholder words are refused, and words are kept exactly as he said them.
  - An interest keeps his exact words, real like count, first/last like dates,
    last seen time and each like's words; no score number or rank is shown.
    Stored under `soul.memory.interests`; `state.interests` mirrors it.
  - Cap is 6: a 7th drops the weakest by fewest real likes, then oldest last
    seen. An interest fades after 14 days with no real like or mention; after
    a fade, 3 new likes bring it back clean with only the new likes.
  - A current interest can pull a real act (walk to its place, look, wonder or
    paint subject) when that act can carry it and no pull happened in the last
    4 trace lines. The pull is recorded as `interest` and `pull` in both the
    decision changes and the trace line.
  - Mind tab: `#interestBlock`/`#interestList` inside the existing
    `#thoughtSheet` shows a short plain list, newest first, his own words only,
    and is hidden when there are no current interests. No new panels, no
    meters/bars/star counts, and the "what he made" section is untouched.
  - Checks 193-199 cover 3 likes form / 2 do not, 14-day fade, comeback clean
    on 3 new likes, cap of 6 dropping the weakest, pull recorded in changes and
    trace, and no invented words or likes. Total 199 of 199 pass.

## 2026-12-15 (phone map sheet and open rooms with benches, piece 19)

- `ui: phone map sheet and open rooms with benches` `309e981`,
  `shared/rooms.ts` (new), `shared/zoo.ts`, `shared/types.ts`, `shared/yard.ts`,
  `src/paths.ts`, `src/street.ts`, `src/yard.ts`, `src/house.ts`,
  `src/details.ts`, `src/camera.ts`, `src/enclosure.ts`, `src/zoo.css`,
  `index.html`, `scripts/mind/act.ts`, `scripts/mind/more.ts`,
  `scripts/mind/manifest.ts`, `scripts/mind/loop.ts`, `scripts/test-q.ts`:
  - Part A screen: `#enclosure` is 100svh and `.stage` fills it; the sheet is
    a fixed bottom panel that starts closed (only the grab handle and the four
    tab names in one row, body hidden). Tap/drag pulls it up to 50svh, drag
    fingers move it between 42% and 78% of the screen, and dragging below 27%
    folds it back to the 86px bar. Open/closed, height and active tab are saved
    in `localStorage` (`rivet.sheet.v1`). The bar stays at the bottom, the chat
    input is sticky inside the open sheet directly above the bar, the top line
    wraps (`white-space: normal; overflow-wrap: break-word`), and the camera
    buttons move with `--panel-h` so they stay in the map area above the sheet.
    The "what he made" content is untouched.
  - Part B map: `shared/rooms.ts` places the studio, journaling place and house
    rooms; street fronts were rebuilt by `makeShell` as open-top low-wall rooms
    with open doors, stool/desk/easel inside; `src/details.ts` and
    `shared/yard.ts` align benches, lamps, pot rows, crates, fence posts,
    signpost and stepping stones should sit; `src/yard.ts` aligns the house
    plot/path/flags, moves the old bench, wheelbarrow, can, boards, ladder,
    clay pot, stones, post box, lantern and street bench, exposes `setInside`
    for the house wall fade. No place or function was removed.
  - Part C open rooms: walk grid blocks room walls except doors
    (`roomWallBlocked`) and stands him inside at the easel, desk or kitchen;
    the page draws him on the room floor and fades house walls when inside;
    paint records `room: the art studio`, `station: the easel`, `indoors`;
    write/page record `room: the journaling place`, `station: the desk`, and
    write/page use the sitting pose; walking in records `room`, `station`,
    `via: door`, `entered`, `indoors`. Sitting is real (`state.sitting` with
    chair/place/pondering): the park bench, street bench and porch record the
    chair in changes and trace, change `state.thought`, and add a thought-log
    line; ponder while seated keeps the chair and changes the thought again.
  - Live proof window 23:05:00.060 -> 23:13:39.985 UTC (124 trace entries):
    walk into studio via door, walk into journaling place via door, write at
    desk inside, paint at easel inside (`subject: the weather` and
    `subject: kindling`, `room: the art studio`, `station: the easel`),
    sit on the park bench (`chair: the park bench by the water`) with changed
    thought, and ponder while seated changing it again; house walk via its
    door also recorded. Details in `docs/RESULTS.md` piece 19.
  - Checks 186-192 added (sheet closed/four tabs; map full screen/cams above
    sheet; enter studio/journal/house by door on real grid; paint records
    studio/easel; journal records room/desk; sit bench records chair and
    changes thought; no place removed). `npx tsc --noEmit` 0, `npm test` 192
    of 192, `npm run build` OK. Backup branch
    `backup/pre-phone-rooms-2026-12-15` at `1a6ef021`.

## 2026-12-15 (painting subjects come from his inner life, piece 18)

- `mind: painting subjects come from his own inner life` `6a49773`,
  `shared/painting.ts` (new), `shared/subjects.ts`, `shared/zoo.ts`,
  `scripts/mind/act.ts`, `scripts/mind/loop.ts`, `scripts/mind/decide.ts`,
  `scripts/mind/observe.ts`, `scripts/mind/intent.ts`, `scripts/mind/manifest.ts`,
  `scripts/mind/tidy.ts`, `scripts/mind/work.ts`, `scripts/mind/art.ts`,
  `scripts/mind/judge-prompt.ts`, `scripts/tick.ts`, `scripts/test-q.ts`:
  `chooseSubject` picks every painting subject from his own shelves: current/
  recent thoughts, wonders, likes, learned things, wishes, Corbin's words,
  earlier good/bad paintings, with the yard map only as last resort. Each
  painting stores `source` (`shelf`, `words`, `why`, `imagined`, `subject`,
  `look`, mood/feeling) and the trace carries `subject`, `source`, `imagined`.
  No shelf or subject can take three paintings in a row; imagined subjects are
  allowed, marked imagined and drawn with an imagined look; generic paint asks
  leave the subject to the easel while explicit named things still work. The
  judge asks for a concrete `wrong` list, stores `fixes`, and the next picture
  uses it; titles and gallery tidy honour new chosen/imagined subjects. Checks
  181-185 added; the "what he made" section and UI/panels are untouched.
- `mind: eyes model thinking off and critic fallback` `aeb8cd5`,
  `scripts/mind/art.ts`, `scripts/mind/manifest.ts`: vision thinking is off
  (`reasoning_effort: none`, `enable_thinking: false`) and a smaller vision
  model is the fallback, so the judge stops timing out at 45 s; offer text no
  longer lists yard subjects. `mind: keep the judge wrong list with the note`
  `df2ce5c`, `shared/soul.ts`, `scripts/mind/judge.ts`,
  `scripts/mind/judge-prompt.ts`, `scripts/mind/observe.ts`,
  `scripts/mind/manifest.ts`: `fixes` are kept on the painting note, in the
  soul note and shown in the next prompt.
- Live proof: 7 real paintings from the ticking loop, 4 source shelves used
  (wonder, like, thought, learned), 4 marked imagined, every one judged with 5
  real fixes named (see `docs/RESULTS.md` piece 18). Live trace window
  21:40:02.244 -> 22:09:19.931 UTC (29.29 min, 400 entries, 124 walks = 31.0 %,
  22 places, 6 paint subject entries). Docs: this entry, `docs/PROGRESS.md`,
  `docs/RESULTS.md`. Backup branch `backup/pre-paint-subjects-2026-12-15` at
  `7e768201`. Checks: `npx tsc --noEmit` 0, `npm test` 185 of 185, `npm run
  build` OK.

## 2026-12-15 (real chat from real state, piece 17)

- `chat: real state answers, first-time commands, varied openings` `1fd3a42`,
  `shared/places.ts` (new), `shared/world.ts`, `shared/answers.ts`,
  `scripts/mind/work.ts`, `scripts/mind/intent.ts`, `scripts/mind/act.ts`,
  `scripts/mind/loop.ts`, `scripts/test-q.ts`: `world.places` and
  `world.objects` are written from `SPOTS`/`THINGS` by `syncWorld`; chat reads
  the real place, activity, tidy record, day/time, thought, latest painting,
  latest made thing and open request; the place list is built from state (no
  fence, all 22 real places); commands land on the exact place via state label
  matching (`streetbench`, `seat`, `journal`, `studio`, `workbench`, etc.) and
  unknown places say so and list real places; opinions get a non-list answer
  tied to the tidy job/counts; questions answer with real numbers and names;
  replies vary openings and no canned "I am at X, and X is there" or "In the
  yard there is..." shape remains; checks 176-180 added.
- `chat: close a refused line so it cannot repeat` `894d373`,
  `scripts/mind/work.ts`, `scripts/test-q.ts`: `workOf` now treats `couldnot`
  as closed; the live "go to the beach" send showed the refused request stayed
  work and looped; check 177 now asserts the refused request is no longer work.
- `state: clean the refused-line repeat from the live chat` `aa9d691`: removed
  the repeated refusal/obey flood from `state/creature.json` and kept the real
  chat history and trace.
- Docs: `docs/RESULTS.md` piece 17, this entry, `docs/PROGRESS.md`.
- Backup branch `backup/pre-chat-real-2026-12-15` at `3fd11ad8` pushed before
  Stage 1. Checks: `npx tsc --noEmit` 0, `npm test` 180 of 180, `npm run build`
  OK. No design/panel/meter changes; the "what he made" section is untouched.

## 2026-12-15 (clean the yard for real, piece 16)

- `world: real yard clutter and four tidy acts` `bbbc79c`,
  `shared/tidy.ts` (new), `shared/world.ts`, `shared/types.ts`,
  `scripts/mind/more.ts`, `scripts/mind/rhythm.ts`, `scripts/mind/day.ts`,
  `scripts/mind/manifest.ts`, `scripts/test-q.ts`: `state.world.tidy` starts
  with 6 sticks, 6 stones and 6 weeds at real positions and `pathSwept: false`;
  four real acts (`picksticks`, `pickstones`, `pullweeds`, `sweeppath`) remove
  the real items and update `before` / `after` / `cleared` / `items` /
  `pathSwept`; check 172.
- `mind: clean the yard job from chat, across blocks` `4fd9786`,
  `scripts/mind/work.ts`, `scripts/mind/act.ts`, `scripts/mind/loop.ts`,
  `src/yard.ts`, `src/enclosure.ts`, `src/mind-view.ts`, `scripts/test-q.ts`:
  "clean the yard" / "clean your yard" / "tidy up" starts a persistent person
  job, one real tidy act per block until clean (four blocks in the live run);
  the drawn yard reads `state.world.tidy` for sticks, stones, weeds, dirt on the
  path and the swept pale flags; checks 173-175. Garden bed and planting are
  untouched.
- `state: repair conflict markers in the saved creature` `61b83ec`: removed
  five conflict-marker blocks left in `state/creature.json` by an earlier tick
  save race (19:03 UTC) so the worker could run the live proof.
- Docs and screenshots: `docs/RESULTS.md` piece 16, this entry,
  `docs/PROGRESS.md`, `docs/shots/yard-before-390.png`,
  `docs/shots/yard-after-390.png` (both 390 x 844, viewed).
- Backup branch `backup/pre-yard-clean-2026-12-15` at `5f86f150` pushed before
  Stage 1. Checks: `npx tsc --noEmit` 0, `npm test` 175 of 175, `npm run build`
  OK (522 ms).

## 2026-12-15 (bigger map in code only, piece 15)

- `world: six new landmark places with camera views and drawn meshes` `143d854`,
  `shared/zoo.ts`, `src/camera.ts`, `src/landmarks.ts`, `src/yard.ts`,
  `shared/yard.ts`, `scripts/mind/manifest.ts`, `scripts/mind/rhythm.ts`,
  `scripts/mind/day.ts`, `scripts/test-q.ts`: added `greenhouse`, `workbench`,
  `footbridge`, `parkboard`, `jetty`, `firepit` with positions, 390 x 844
  camera views, code-drawn meshes, names, place lines and check 166.
- `world: benches, lamps, pots, crates, signs and laundry line details` `fc98fbd`,
  `src/details.ts`, `src/yard.ts`, `shared/yard.ts`, `scripts/test-q.ts`:
  yard detail props around the map and check 167.
- `world: eighteen real landmark jobs and their state lines` `a39ca66`,
  `shared/landmarks.ts`, `shared/world.ts`, `scripts/mind/more.ts`,
  `scripts/mind/manifest.ts`, `scripts/mind/rhythm.ts`, `scripts/mind/day.ts`,
  `scripts/mind/loop.ts`, `scripts/test-q.ts`: 3 jobs per new place (18 total)
  that change `state.world.landmarks`; checks 168-170.
- `page: hold named camera views until the eye is moved by hand` `52c8695`,
  `src/camera.ts`: asking for the current mode keeps the held view.
- `mind: walk fresh-act rules for four-act blocks` `2ef0449`, `346051b`,
  `2730a7d`, `scripts/mind/loop.ts`, `scripts/test-q.ts`: walks count only
  fresh real jobs at the destination, late walks need only enough fresh acts to
  reach four, and check 171 covers a cooled new landmark.
- `mind: a dry block walks to a fourth real act before it rests` `2a5817b`,
  `scripts/mind/loop.ts`: when every act is in cool-down and a block has under
  four acts, a cool-down-safe walk to another place fills the fourth act.
- Docs and screenshots: `docs/RESULTS.md` piece 15, this entry,
  `docs/PROGRESS.md`, `docs/shots/new-greenhouse-390.png`,
  `docs/shots/new-footbridge-390.png`.
- Backup branch `backup/pre-map-2026-12-15` at `cc92b5d` pushed before Stage A.

## 2026-12-15 (the page itself, bigger top, piece 14)

- `page: bigger top and clean header` `index.html`, `src/zoo.css`,
  `src/thought-strip.ts`: stage (header + world view) is 64svh (540 px, 64.0 %)
  at 390 x 844 and the sheet is 36svh (304 px); RIVET is 24 px on the left,
  day/clock 15 px on the right, strip line wraps under the title in up to two
  lines (15.5 px, no nowrap/ellipsis), camera buttons are one 32 px row 12 px
  above the sheet.
- `page: one rounded draggable bottom sheet` `index.html`, `src/zoo.css`,
  `src/enclosure.ts`: the four tab panes moved inside `#bottomSheet` with a
  small grab handle, 22 px rounded top edge, one-row tabs, and `#sheetScroll`
  scrolling inside itself only (`overflow-y: auto`, `overscroll-behavior:
  contain`, body locked). Pointer drag on the handle moves the sheet between
  36svh and 40svh (tap/Enter/Space toggles); `ResizeObserver` refits the canvas.
  Each tab starts at scrollTop 0 with newest content at the top; the resting
  sheet shows `what he made` with its markup and newest-first order unchanged.
- `page: test and proof` `scripts/test-q.ts`, `docs/RESULTS.md`,
  `docs/PROGRESS.md`, `docs/shots/page-top-closed-390.png`,
  `docs/shots/page-top-open-scrolled-390.png`: check 165; tsc 0, 165/165 tests,
  build OK; 390 x 844 shots closed (64.0 % top) and open+scrolled (60.0 % top,
  scrollTop 120, no sideways scroll).

## 2026-12-15 (open park map, piece 13)

- `park: the fence and the plot rails are gone` `src/yard.ts`, `src/street.ts`:
  removed the yard fence group (posts, rails, loose rail), the raised grey
  edge and the inner ground plane, and the street plot post-and-rail edge; the
  120 x 120 grass field joins the park, paths and street as one open map.
- `park: no fence spot, no watch act` `shared/zoo.ts`, `scripts/mind/*`,
  `shared/{subjects,reads,changes,yard,answers,requests,mind,crayon}.ts`:
  `fence` is replaced by `park` at (-10.6, 0.4); fence/gate subjects, drawings,
  reads, repair changes, requests and yard thing are removed; `watch` and its
  hands-on-the-rail line are removed from offers, handlers, rhythm and day;
  legacy `place: "fence"` migrates to `park` at the start of a block.
- `park: real work is chosen at the real places` `scripts/mind/loop.ts`:
  `WORD_ACTS` no longer excludes `paint`/`write`; `YARD_WHOLE` has `write` and
  fills real words from the newest wonder/decision/thought; `PLAIN_MOVES`
  includes `paint,write,weed,rake,porch,lakeside,line,stack`; walk scoring
  prefers the stalest work target; park arrivals allow a real look/ponder.
- `park: behind filter and lake acts no longer block the work`
  `scripts/mind/manifest.ts`, `scripts/mind/act.ts`, `scripts/mind/day.ts`:
  behind allow-list keeps `weed,rake,stack,porch,lakeside`; `lakeside` works at
  `pond`, `reeds` and `seat`; the five acts join `MAKES_THINGS` and `REAL_WORK`.
- `park: real house collision and street-front stand point` `src/paths.ts`:
  `HOUSE` matches the street house; `standAt` draws the studio/journal work
  point on the street paving by the door so Rivet is visible by the studio.
- `park: tests, proof, docs and 390 shots` `scripts/test-*.ts`, `docs/RESULTS.md`,
  `docs/PROGRESS.md`, `docs/shots/open-park-overview-390.png`,
  `docs/shots/street-studio-390.png`: live window 16:03:38-16:24:11 UTC,
  139 acts, 47 walks = 33.8 %, 26 blocks, 0 real repeats, 0 stand-only blocks,
  0 refused/failed; paint@studio 1, write@journal 2, garden weed 2, rake 2,
  stack 2, porch@house 2, lakeside 4, park acts 6; tsc 0, 164/164 tests,
  build OK.

## 2026-12-15 (places and the street, piece 12)

- `street: walk is no longer the model's example` `scripts/mind/decide.ts`:
  the prompt example is `"paint"`, not `"walk"`, and params examples follow.
- `street: word-less and ungated acts stay out of the model's list`
  `scripts/mind/loop.ts`, `scripts/mind/manifest.ts`: `shownCan` keeps only
  offers with `needsParam` and hides walk/lap; `build`, `dig` and `sow` are
  offered only on `middle` and otherwise carry a reason in `cannot`.
- `street: a walk goes only where fresh acts wait` `scripts/mind/loop.ts`:
  `freshAt` requires at least two fresh non-word acts at the destination;
  `theJobWalk` needs `canLeave`; quiet fallback uses all `YARD_PLACES` and the
  yard pool takes a no-walk list first.
- `street: a walk never fills more than a third of a block`
  `scripts/mind/loop.ts`: the block walk cap (34 %) holds in the quiet
  fallback too.
- `street: the yard no longer picks a word act from the local pool`
  `scripts/mind/loop.ts`: `freshJobs` skips `WORD_ACTS`, so a duplicate
  `write` from his last wonder is not picked and cannot fail.
- `street: a waiting worker pulls before it takes the claim`
  `scripts/tick.ts`: `git pull --rebase --autostash` before retrying a claim,
  so a stale checkout cannot overwrite the trace and decisions.
- `street: proof and house shot` `docs/RESULTS.md`, `docs/PROGRESS.md`,
  `docs/shots/house-day-390.png`: final live window 14:44-15:04 UTC
  (33/105 walks = 31.4 %, 19 blocks, 0 real repeats, 0 REFUSED, 0 failed,
  studio paint 1 / line 1 / tidy 2); house shot retaken at `?view=house`.

## 2026-12-15 (places and the street, stage 2 and 3)

- `street: bigger buildings with plots` `src/street.ts`: the studio and the
  journaling place are 4.2 x 5.6 x 3.0 with a door, two windows, a pitched roof, a
  sign board with a shape, a step, a plot path, a rail edge, a lamp and a pot by the
  door. `src/yard.ts`: the house stands at (20.3, -8.6) on the street row at 1.55
  scale; the yard easel, desk and flowers are gone; the garden bed is bigger with a
  trellis, a rain barrel and a tool rack. `src/camera.ts`: `setView` and `?view=`.
- `street: paint only in the studio, write only in the journaling place`
  `scripts/mind/manifest.ts`, `scripts/mind/act.ts`, `shared/yard.ts`,
  `shared/zoo.ts`: the yard's easel and desk props and their places are removed.
- `street: real work at hand comes before a walk` `scripts/mind/loop.ts`: the
  walk and small-act lists read the capped pool and the order is real change here,
  real act here, walk with a reason, still act.
- `street: still open` the 20-minute walking window had not begun by 03:57 UTC
  (the live tick still ran the old code), the new acts are not added yet, and the
  street screenshot at night needs its camera fixed.

## 2026-12-15 (places and the street, stage 1)

- `street: the top line is what he is doing now` `shared/words.ts` adds
  `topLineOf`: the italic line over the yard comes from the act the block is
  playing (or the activity his file holds for it), present tense, for example
  "walking to the pond", "planting a seed in the green row". `src/enclosure.ts`
  sets it every second; `src/strips.ts` no longer puts his last thought there.
- `street: a refused act is never a walk` `scripts/mind/loop.ts`: the
  "walked to X, because the other thing could not be done" fallback is removed.
  `scripts/mind/decide.ts` now checks `what`/`seed` and `why` for `build`,
  `dig`, `sow`, `shift`, `mend`, `settle` before the act runs. Root cause of 6 of
  39 acts in the 02:31 window.
- `street: what is still open` Walking was 79.0 % in the 20-minute window
  03:00-03:20 UTC (rule: under 35 %): the trace shows the no-model local pool
  cycling walks at night. The yard props, flowers, street plots, new acts and
  street screenshots are not done yet. Details in `docs/RESULTS.md`.

## 2026-12-15 (gap close: the stone, the pool, the rows)

- `gap: a walk is never the filler` `scripts/mind/loop.ts`: when the narrowed
  pool is empty the yard takes the smallest real act (`paint`, `sculpt`,
  `plant`, `water`, `pick`), never a walk. The caps now read the block's own
  acts too: no walk after a walk, no walk to the same place twice in a row, and
  one act at most a fifth of his last ten.
- `gap: the stone is worked with no model words` `sculpt` is a yard-whole act;
  `localChosen` fills `subject` and `because` from his own state (the statue's
  subject, else his last painting and his last thought or journal line). The
  sandbox is a real reason to cross the yard in `manifest.ts`, and `sculpt` is
  exempt from the behind-on-work rule. Live: `world.stat` went from `null` to
  stage 5, subject `path`, begun 02:33:16Z and finished 02:34:01Z, in a pushed
  run.
- `gap: the screenshots are in the repo` `scripts/once/crit.mjs` now treats a
  `.png` row as the picture itself (base64), because a direct `git push` from
  the workspace is refused (no git credentials). `docs/shots/world-start-390.png`
  and `docs/shots/pot-picked-empty-390.png` are in `main`.
- `gap: what still is not right` Walking was 53.8 % in the 02:31-02:51 window
  (rule: under 35 %), the top act was 15.4 % (rule: under 20 %), and the row
  loop has not closed live (both rows at 0.74, not yet ripe). The 390-px
  screenshots at night do not show the stone because the sandbox is outside the
  default camera frame. Details in `docs/RESULTS.md`.

## 2026-12-14/15 (his world is stored, visible and kept)

- `world: a real record in state/world` `shared/world.ts` (new): `syncWorld()`
  writes `stat`, `garden` (two named rows, seed, growth, water, picked),
  `pots` (stage, water, ripe, picked) and `builds` into `state.world`. It runs in
  `ok()` in the same act that changes the world, and once at the start of every
  run in `scripts/tick.ts`. The page reads it: `src/enclosure.ts` calls
  `yard.setBeds(next.world.garden)` and takes the statue's stage from
  `next.world.stat`.
- `world: two named rows that really grow` `shared/world.ts`, `scripts/mind/act.ts`,
  `scripts/mind/manifest.ts`: `plant` puts a seed in `the bean row` or `the green
  row`, `water` fills a dry row, and a new `pick` takes a ripe plant off a row or
  the pot and leaves bare soil. A wet pot (under four hours since the last can)
  and a green plant are refused, so no act is a no-op.
- `world: the pot is offered where it stands` The pot's plan named the house and
  the pot stands at the seat. `scripts/mind/manifest.ts` and `act.ts` now use the
  place he really built it, so its pick, water and plant offers and acts happen
  at the seat. `built` facts take the wish's place, not the spec's.
- `world: the thread to a ripe pot` `scripts/mind/loop.ts`: when the ripe pot, a
  dry row or a bare row is across the yard, the yard walks there and does it with
  no model call, and `pick` / `plant` / `water` are never taken off the list by
  the making-want rule. A ripe pot is picked, not checked: `pots` is refused at a
  ripe pot.
- `world: the yard can plant a row with no words` `localChosen` in `loop.ts`
  builds the row's seed from its own name (`the bean row` -> `beans`).
- `world: page reads the record` `src/yard.ts`: each row of the garden bed is a
  group shown only when its row holds a seed, scaled by growth; `setBeds` is new
  and called from `enclosure.ts`.
- `world: checks` `scripts/test-q.ts` 159-162 (the record is real, a wet pot
  refuses a can, a row goes seed -> ripe -> bare, a statue step moves and a
  finished statue refuses more). `scripts/test-o.ts` 116 and 119 now water at a
  time the pot is really dry.
- `world: what did not hold` Walking stayed at 67 % in the 01:32-01:52 window
  (the cap in `loop.ts` is pushed but the yard still falls back to walks), and
  no statue has been begun live yet. The proof and the full numbers are in
  `docs/RESULTS.md`.

## 2026-12-14 (a run cannot freeze him, and a gap is said out loud)

- `run: the run cannot outlive its budget` A block that never returns held one
  run from 11:11 to 12:11, and the job's own 60-minute timeout killed it before
  its handover step, so the chain stopped and four ticks queued behind it.
  `scripts/tick.ts`: the run budget is capped at forty minutes, and a watchdog
  timer saves the state, pushes it and ends the run cleanly if a step hangs past
  the budget. The next run always starts.
- `run: a gap is said in his own words` `scripts/mind/gap.ts` (new): if his last
  real act is more than twenty minutes old, the next run writes one line in his
  journal, "Nothing reached me for 45 minutes. I stood where I was and the day
  went on without me.", before it does anything else, and then he acts at once.
- `runs: what really cancels what` The ticks that showed "cancelled" were queued
  runs replaced by the next tick, never a running block: the concurrency group
  already has `cancel-in-progress: false`. Only the run's own job timeout killed
  a run, and that is what the forty-minute cap and the watchdog prevent.
- `checks` 127: a gap in his day is said in his own words, and only after twenty
  minutes. 126 of 126 checks.

## 2026-12-14 (a mood he can read, more to do, and no loop)

- `mind: a mood, from his own numbers` `shared/mood.ts` (new) reads one short line
  in his own words from what he really did: the five feelings, the hour, the
  minutes since his last act, and how same his last acts were. It is not a meter
  and it is never a label on the page. A low or tired day is allowed, and a slow
  mood is allowed: nothing forces cheer and nothing forces action.
- `mind: sixteen more real acts` `scripts/mind/more.ts` (new): turn a picture
  round, put the crayons in order, read an older note back, cross a line out,
  start a new page, prune the plant, carry the pot into the sun, stand at the
  fence and watch, pick something up, set it down, scrape the stone, read the
  board, take a line down, stand in the sun, look at the sky, go up to the roost.
  Each one changes something a person can see or read later, and one that cannot
  really happen is refused with a plain reason.
- `mind: the loop is refused` `scripts/mind/kinds.ts` (new) and `loopReason` in
  `scripts/mind/rhythm.ts`: never the same kind of thing in the same place twice
  running, and never three of one kind in a row. A refusal takes it out of the
  offer list, so the next act is a different one and never a reroll.
- `mind: he notices one thing first` `scripts/mind/notice.ts` (new): a waiting
  request of his own, a picture he has not looked at since, a seed at day two or
  dry soil, something he built that is still there, an old note of his, the board
  when it has grown, the unfinished stone, or the nearest real thing. The line is
  in the observation before he chooses, and the chooser answers it.
- `mind: notes do not repeat` `closeTo` in `scripts/mind/act.ts`: a note or a board
  line within two letters of one of his last three is refused, so he says
  something else or writes nothing.
- `checks` 122 to 126: 200 acts never repeat a kind in a place and never run three
  of a kind; 200 acts cover eight kinds and every act he has; a quiet, low day
  picks different acts than a full one; the same state gives the same mood line;
  a repeated note is refused and the refusal is real. 125 of 125 checks.
## 2026-12-14 (a line is read from its own words, and the four kinds stay apart)

- `chat: no model reads a line` Every line from the person used to wait for a
  model call (`readIntent`, the plan model, capped at 20 s) before anything
  happened. The kind of line is now read from its own words, and the answer is
  built from his real state, so there is no call in the path of a short line.
  `shared/lines.ts` (new), `shared/answers.ts` (new), `scripts/mind/intent.ts`,
  `scripts/mind/loop.ts`.
- `chat: four kinds, decided first` A **command** is done and answered in one
  short line. A **question** is answered from his real state and starts no act.
  **Plain talk** gets one short warm line. A **mixed** line (a greeting and a
  command) does its one command and answers the greeting in the same reply. A
  line that opens with a question word is always a question, and a mixed line is
  exactly one step, so the tape cannot put two acts into one turn.
- `chat: stop is a command` "stop" drops the rest of the block's planned acts and
  says so in one line. No other act starts.
- `chat: the reply is his own` The words come from where he really stands, what
  he is really doing, the hour, his own three feeling numbers, and the things
  that are really in his yard. Short, no cheerful filler, no excuses.
- `timing: twenty real lines, before and after` `scripts/mind/timing.ts` runs
  twenty real lines (five of each kind) both ways on a runner with the real
  model: the old model read, and the new local read. The raw result is written
  to `state/timing.json` by the run that holds `state/timing-request.json`, and
  the numbers go into `docs/RESULTS.md` from that file.
- `checks` 116 to 121: a command is done and answered in one line; a question is
  answered from real state and never moves him; talk starts no act; a mixed line
  does one command and answers the greeting; a wrong kind cannot slip through and
  a mixed line never does two acts; every reply is short, two sentences at most,
  and in his voice. 120 of 120. `tsc` clean, `npm run build` exit 0. Before this
  pass: 114 of 114.

## 2026-12-14 (his own yard, and one tab of requests)

- `yard: the yard is his to change` He moves a thing, builds a wall, a stack, a
  shelter or a path, plants a seed in the ground, mends the house or the fence,
  and digs, rakes or clears. Five acts, one change each: `build`, `shift`, `sow`,
  `mend`, `dig`. What it is, where it stands and why are kept with it, and the
  why is in his own words; a change with no words of his, or with one empty
  word, is refused. `shared/changes.ts`, `scripts/mind/act.ts`.
- `yard: a change lives in its own file` The changes are kept in
  `state/yard.json`, not in his file, because the tick writes his file every ten
  minutes and a build must not lose that race. The worker reads the yard at the
  start of a run, writes it only when it really changed, and stages it beside
  his file. `scripts/mind/yard-file.ts`, `scripts/tick.ts`.
- `yard: a change reads on a phone` The page draws each change: a wall is two
  rows of stone, a path is flat flags, a shelter is two posts and a roof, a bench
  is a seat on legs, a hole is a dark circle with the soil beside it, and a
  planted seed is a mound with a stem, leaves and a flower that grow with the
  days that really passed. `src/yard.ts`, `src/enclosure.ts`, `src/mind-view.ts`.
- `yard: the work sits beside his other acts` `build`, `shift`, `sow`, `mend`
  and `dig` count as making something, and they are offered beside painting,
  writing, thought and the stone, so yard work never takes the place of them.
  `scripts/mind/manifest.ts`, `scripts/mind/rhythm.ts`.
- `request: one tab, in his own words` He asks his world for one small thing at
  a time: `request` writes it, `settle` agrees to it or refuses it. The words are
  kept exactly as he said them, his answer and his reason too, and no other
  writer touches them. The tab puts the open request first with the time he
  asked, then the older ones newest at the top, each marked waiting, agreed or
  refused. A request with a question mark, more than eighteen words, no thing in
  his world, or a demand on the person (code, a site, money, a message) is
  refused. `shared/requests.ts`, `index.html`, `src/enclosure.ts`.
- `checks` 109 to 115: a change survives a reload in its own file; a change keeps
  his own words; no words, no change; a seed grows 0, 0.5, 1 at 0, 36, 72 h; a
  request keeps his exact words and the open one is first; agreed and refused
  keep his reason; a demand on the person is not a request. 114 of 114. `tsc`
  clean, `npm run build` exit 0. Before this pass: 107 of 107.

## 2026-12-14 (Corbin's five: the pot, the titles, the statue, the clock, the pictures)

- `time: a line says how long ago it really was` Every line in the thoughts and
actions list said "0 s ago". The acts of a block carried the block's own clock,
which is the plan the page plays, so the newest records stood 123 s in the future
of the wall clock, and the page drew each age once. A record, a note, a painting
and a board line now carry the real moment, `timeAgo` never goes below zero and
counts in minutes, hours and days, and the page reads every age again once a
second. `shared/mind.ts`, `src/enclosure.ts`, `scripts/mind/loop.ts`, check 108.
- `pot: one pot, and its name is the bean` Two bean pots grew in his file. One
stays, named `the bean`; the other wish is gone. A new pot is named the bean too,
and the seed he planted is kept beside the name. `shared/mind.ts`, and
`tidyGallery` in `scripts/mind/tidy.ts`, which runs at the start of every run,
check 103.
- `paint: a title names the thing on the paper` "a rabbit at night" was a tree.
A title that names another thing is refused and the picture takes the drawn
subject's own name with its light. Old titles that lied or repeated are renamed
from the subject he really drew by the same pass: 39 paintings, 14 renamed, 39
different titles on a copy of his file. `shared/subjects.ts`, `scripts/mind/act.ts`,
`tidyGallery`, checks 104, 106.
- `paint: a reader for the paper` A new module, `shared/reads.ts`, reads the wax
and not the title: body, head, legs, ears, bill, trunk, crown, water, reeds. It
names eleven of the sixteen things he can paint, and says nothing rather than
guess for path, rain, gate and railway. All ten of his last ten paintings read as
the thing he painted. Check 105.
- `paint: his own note changes the next picture, and the change is a number`
The note kept with a painting is read for one concrete change: three colours
when he said there were too many, the thing off the middle when he said it sat
like a target, a bigger thing when he said it did not read, the light in a corner
when he said the sun was in the middle. The change and the numbers either side
are kept on the new painting in `made[].followed`. Check 107.
- `sculpt: the statue is his, in his own words, in five steps` A statue stands in
the sand. He names what it honours and says why, and both are stored as he said
them; no act, no empty word and no request of the person can write either. One
`sculpt` act cuts one step, and the mesh grows at each step. The offer stands at
the sandbox only and never replaces his other acts, so the stone does not hold the
loop. `shared/statue.ts`, `scripts/mind/manifest.ts`, `src/yard.ts`, checks 98–102.
- `checks` 107 of 107. `tsc` clean. `npm run build` exit 0. Before this pass: 96.

## 2026-12-14 (audit fixes: the ring, the line, the note, the night, the yard)

- `page` The counters (`numActs`, `numThoughts` which nothing ever set, `numMade`, `chatCount`) and the worker line are off the page. His notes are in the work sheet, one entry with day and time, newest first. Check 97.
- `lines` A line is read with no model. "goto the house and sit on the porch" walks then sits. "go water your plant" waters. "go draw a bird" paints a bird. "what do you think of the pond" and "nice painting" are words, not a walk and not a paint. "go water the plant, how is it doing" waters and says one line. A model that calls a remark a walk is thrown out. Checks 90, 91.
- `acts` Choosing by action name made every walk a tie, so the offer list was a ring. The pick now follows a place he just named, or moves with what he last said. Check 96.
- `notes` A thought is written into the journal at the same time, in the same words. Check 92.
- `beans` A second seed is refused while one is alive. Growth is 0.15 an hour, so a plant is ripe in about seven hours. The two pots already in the live file were not deleted. Checks 95, 19.
- `night` From 20:00 to 06:00 Cleveland time the yard is dark and the porch light and the lantern are on. Noon is not. Check 93.
- `yard` The ground is 32 by 24. The sandbox stands outside the old 26 by 18 edge, and he can walk there. Check 94.
- `checks` 96 of 96. `tsc` clean. `npm run build` exit 0. Before this pass: 88 of 88, `tsc` clean, build exit 0.

## 2026-12-14 07:30 UTC (the act loop is real, and every list is newest at the top)

- `acts: no act comes back inside his last five` The chooser no longer looks at the
  last two acts. A new module, `scripts/mind/rhythm.ts`, reads his own confirmed
  decisions and refuses an act whose action and place already ran in the last
  five, and refuses the act that would make a pair take turns (A, B, A, B). The
  yard drops those offers before the model sees them, and `decide.ts` refuses a
  model answer that repeats.
- `acts: real work is the common thing` When he is behind on making things (fewer
  than a fifth of his last thirty acts made something), only work and the walk to a
  work place are on offer. A place that already holds more than four tenths of his
  acts is walked to last, and a sitting or a look is refused after two in thirty.
- `acts: a visit ends in the work there` Walking to the easel, the desk, the board
  or the pots narrows the offers to the work of that place. The easel now ends in a
  painting: reading the last picture is only on offer when the canvas cannot be
  painted (wet, or less than twenty minutes after the last one). The yard can paint
  without a call, with a real subject it has not just used.
- `acts: every act has a real start and end, written once` Each act's start is the
  block clock at the seconds already covered, and its end is that plus its own
  seconds. `finished`, `startedAt` and `endedAt` are stored on the decision and on
  the block act. A thought is kept only for an act that really ran, and an act the
  yard took without words says what the world answered.
- `besides: a failed act is not an act` When the model's answer cannot be used, the
  block takes the yard's own real act instead of writing a failed act with no words
  in it. That was how "follow something you noticed" failed with nothing in it.
- `goal: checked before the block, done inside it` A goal is read for the action it
  names. A goal that names no real action, or that the yard cannot do (planting in a
  pot that is already growing), is dropped with one line in `events` and the block
  takes a real goal. The goal's act is the block's first act, and the block note
  says plainly whether it was done. A goal that was not done becomes the next
  block's goal as the thing he really did.
- `result: the line says what he did` The note is built from the acts that ran, so
  "nothing happened except that you sat and breathed" cannot be the result of a
  block with real work in it.
- `record: eighty acts` The state keeps eighty decisions, so thirty real acts in a
  row can be read back over several blocks.
- The page lists were finished: `what he made` sorts by its own times with the id as
  the tie-break (so a refresh cannot flip two items made in the same second), and
  its header says "his pictures and pages, newest first".
- `checks` 80 (an act never comes back inside five), 81 (a pair cannot take turns),
  82 (over thirty acts the work is common and no place holds too much), 83 (a goal
  that names no real thing is not set), 84 (every act has a real start and end, and
  no two share one). 83 of 83 pass. `scripts/mind/rhythm.ts`, `loop.ts`,
  `manifest.ts`, `decide.ts`, `scripts/test-k.ts`.

## 2026-12-14 03:35 UTC (a call that can be dropped, and one picture at every size)

- `model: every call is its own short request, and a line drops it` Every model
  request now carries its own `AbortController`, so a line of the person's stops
  the call in flight instead of waiting for it: `stopForLine()` aborts every
  request at once, `clearStopForLine()` raises it again at the start of a block,
  and `lineStopped()` is what the worker asks before it writes anything from an
  answer. A dropped call returns `error: 'dropped for a line'` with `text: null`,
  so a drop is never read as an answer and no line is made up. The ceilings are
  real too: decision 20 s, prose and journal 25 s, vision 25 s, and a whole ask
  across the chain is capped at 26 s, so no call can spend a minute on nothing.
  `scripts/mind/model.ts`.
- `model: a dropped call writes nothing, and the next block does it again` The
  critic, the verdict and the journal are plain awaits now: when one comes back
  dropped, nothing from it is written, no half note is left behind, and the block
  closes for the person. The next block judges again, so the thought is deferred,
  never lost. The journal asks at most two models; if both give nothing the
  journal is dropped for that block and the block moves on. `scripts/tick.ts`.
- `picture: one drawing, one image, at every size` `drawPicture` passed the
  target canvas size into the crayon engine, so a 96 x 72 thumbnail and a large
  opened view were two different paintings: the thumbnail heavy and dark, the
  opened one pale and thin. The picture is now rendered once at one fixed size
  (900 x 700), with paper, edge and glow inside that render, kept in a `WeakMap`
  per drawing, and that same image is `drawImage`d into the thumbnail, the opened
  view and the 1080 x 1920 share card. The target is filled and the edges crop,
  so nothing stretches. `src/picture.ts` (new), `src/feed.ts`.
- `picture: the note names the whole thing he drew` A record titled "a pond and a
  bird" opened "He painted pond." because the note used the cut-down subject. The
  note now uses the whole name, the same words as the title: "He painted a pond
  and a bird." The subject is a fallback for a record with no title at all.
  `paintedNote` in `shared/zoo.ts`, `src/enclosure.ts`.
- `chat: the newest line is at the top` The chat listed oldest first, so the
  newest line sat at the bottom and the person had to scroll to it. The sheet is
  now newest first, his lines and his own are set apart as before, and a line that
  just left the phone is put at the top at once. `src/enclosure.ts`, and the sheet
  header says so. `index.html`.
- `mind: the list is newest at the top, and the header says it` The merged list
  of thoughts and actions already reads newest first; the header now says that in
  so many words instead of "in time order". `index.html`.
- `desk: his diary is pages, not all the notes` A tap on the writing desk printed
  the journal as one run of words. It now shows separate pages, one for each entry
  he wrote, each with its own day and the time he wrote it, grouped under a day
  heading, newest page first, scrolling inside the same card. One tap, nothing new
  to open, readable at 390 wide. `insideOf` and `paintInside` in
  `src/enclosure.ts`, `src/stream.css`.
- `checks: the picture, the note, and the dropped call` Check 77 renders one
  drawing at 96 x 72 and at 900 x 700 and compares the pixels: the small one must
  be the big one, shrunk, within 6 of 255, and both must come from one render.
  Check 78 proves the note names the whole picture. Check 79 starts a call that
  would take four seconds, raises the stop 250 ms in, and requires it back inside
  1.5 s as a drop with no words. `scripts/test-i.ts`, `scripts/testkit.ts`.

## 2026-12-14 01:30 UTC (one list of his mind, a live clock, a duck)

- `page: the bulletin is gone` The bulletin button, its sheet, its list, the
  "posted" count, the tap card on the notice board and the board's own line on
  the strip are all removed. Chat is the only way he talks to you now. The
  artwork gallery and his thoughts stay, and the notice board still stands in the
  yard as scenery. `index.html`, `src/enclosure.ts`, `src/mind-view.ts`,
  `src/zoo.css`.
- `page: thoughts and actions in one list` His thoughts and the things the yard
  confirmed he did are merged by their own timestamps into one list, newest
  first, and the header says so. Each line starts with a tag, THOUGHT in amber
  italic or ACTION in blue, so they read apart at a glance. The same line twice
  running is one entry, a line the person wrote is not his thought, and an act
  label is never shown as a thought. `hisList` in `shared/mind.ts`, and check 71.
- `page: the clock ticks, and you can see it` The header clock was anchored to
  the newest write, so the minute never moved while his file sat still. It now
  runs from the hour in his file plus everything since the page took that hour,
  and it shows the seconds (`day 3 · 20:44:13`), because a clock that only moves
  once a minute reads as stopped. Read in the cloud browser at 20:44:13, 20:44:17
  and 20:44:22 with no new state in between. `clockAt` in `shared/mind.ts`,
  `paintClock` in `src/enclosure.ts`, and check 72.
- `chat: a line stops the act he is in` A line of the person's is now taken the
  moment it is read: it is marked `takenAt` so the same line cannot start a second
  act, an older line beside it is answered with one plain line in the chat, and
  the newest line wins when two arrive together. His reply line ("on my way to
  the seat by the water") is in the chat in 2 to 5 s, with no model call. The one
  act that may finish first is a painting on the easel, capped at fifteen
  seconds; a walk, a look, a sit, a thought and a wish stop. `takeLines`,
  `lineReply` and `preemptWaitFor` in `scripts/mind/work.ts`, the loop and the
  worker in `scripts/mind/loop.ts` and `scripts/tick.ts`, and checks 74 to 76.
  The act itself is 4 s when the line lands between acts, and 50 to 85 s when it
  lands inside the block's verdict or journal call; the measured seconds and the
  reason are in `docs/RESULTS.md`.
- `chat: his answer starts at once` A chat line is read before every act, and the
  moment it is read his file is written and pushed to the page, so the words are
  on the strip in seconds. A run that finds another worker holding him now waits
  for the claim and takes over when it frees, so a worker is never missing when
  you write to him. A block also stops at its close when a line of yours is
  waiting, so the critic and the verdict do not delay it. Measured: your line is
  in his file **6 s** after you send it, and the act that answers it is the very
  next act. `scripts/tick.ts`, and the numbers in `docs/RESULTS.md`.
- `paint: a duck is a duck` A duck is a thing he can paint, drawn as a duck: a
  round body, a head up on a neck, a broad flat bill, a folded wing, a tail, two
  feet. The thing he painted is named in the drawing record as a range of shapes,
  and its wax is laid thick while the sky stays thin, so it can never be a ghost
  of itself. The subject is set bigger and kept off the edge of the paper, and
  the sky and the ground are never the same colour. `shared/subjects.ts`,
  `shared/crayon.ts`, `shared/types.ts`, and check 73.
- `paint: the note names the subject first` His line about a picture starts with
  the thing the drawing record holds, in his own plain words, then the older
  painter's note. The record of a painting stores the subject that was really
  drawn, not what the eyes model guessed. `scripts/mind/act.ts`,
  `scripts/tick.ts`.

## 2026-12-14 00:10 UTC (act labels out of his thoughts, and an ask in his own words)

- `thoughts: an act label is not a thought` The small `thoughts` array held
  entries with kind "thought" and the text "look at his last picture" and "paint a
  picture", and `lastLine` held the same order. `isActLabel` refuses a line that is
  the name of an action; the cleanup at the start of a run strikes them from
  `thoughtLog`, from `thoughts` and from `lastLine`, in place, with no model call.
  The loop no longer writes one: an act label never becomes his last line, his
  thought on the page or a note. The strip line he is given is never the name of
  the act offered to him, and the labels are struck from the stored strip line,
  the decisions, the tries and the journal. `scripts/mind/act.ts`,
  `scripts/mind/loop.ts`, `scripts/tick.ts`.
- `ask: never the person's own sentence` His ask was Corbin's message handed back
  with words added: "What features would you like me to code in to help me think
  deeper?". An ask that shares most of its words with the person's last chat line
  is refused. "Yes, please." alone is not an answer: a bare agreement is not used
  as the line back, and the act's own words are. `sharesWords`,
  `isBareAgreement`. `scripts/mind/act.ts`.
- `paint: never filed with no subject` A paint with no subject drew a pond and was
  filed with an empty subject. It is filed with the subject it really drew, or it
  does not happen. `scripts/mind/act.ts`.
- `tests` 69 of 69: act labels are struck from the small array and the last line,
  a stored order reads as the place only, an ask built from the person's line is
  refused while an ask in his own words is kept, and a paint with no subject is
  filed with the subject it drew. `scripts/test-i.ts`.

## 2026-12-13 23:55 UTC (the picture is of the thing, and no two are alike)

- `art: the thing he painted is drawn` Every picture was the same layout: a pale
  speckled sky, one sun near the middle, a green and brown band across the bottom
  and the title written in that band. The subject was there in the shape list but
  squeezed to a strip of ground or lost under the fill. `compose` now draws the
  subject after the sky and the ground, at over a third of the width and up to
  half of the height, standing on the ground and kept inside the paper. The dog
  and the cat are rebuilt with four legs, a body, a head, ears and a tail, in a
  colour that has real light between it and the ground. `shared/subjects.ts`,
  `shared/types.ts`.
- `art: a composition for every picture` Before a painting, a composition is
  picked from real choices and stored with the picture: where the light sits (one
  of the four corners, high, or low, never the middle), the horizon (low, middle,
  high), what the sky does (clear, a band at the top, clouds), what the ground
  does (plain, hatched, stones) and two or three colours by their job. The pick
  skips the last picture's composition, and a picture that would repeat it is
  refused. `pickComposition`, `sameComposition`. `shared/subjects.ts`,
  `scripts/mind/act.ts`.
- `art: the words are rare, and small` The title was written as a full-width row
  of letters along the bottom of nearly every picture: a text band. Now he signs
  a picture only when its composition says so (one in four), and the name is a
  small mark in the bottom right corner, cut to fit a quarter of the paper.
  `shared/crayon.ts`.
- `art: no two pictures share a title` The title check looked at the last three
  pictures only, and two pictures in the gallery were titled the same. It now
  looks at every title in the gallery, and a taken title gets the light, the view
  or a count added (`a dog at dusk`). `scripts/mind/act.ts`.
- `art: his own note moves the light` When the note on the last picture says the
  sun is dead centre, the next picture's light is kept to a corner.
  `scripts/mind/act.ts`, `pickComposition(..., { avoidCentre })`.
- `art: the record says the subject that was drawn` A paint with an empty subject
  drew a pond and was filed with no subject, so the picture was titled after the
  place ("the easel at dusk"). The subject is now a real key, and the record says
  the one that was really drawn. `scripts/mind/act.ts`.
- `tests` 66 of 66: the subject is a shape you can see, inside the paper, drawn
  after the ground and covered in wax; the composition changes every picture and
  no light sits in the middle; a picture is signed only now and then, small, in
  one corner; no two pictures carry the same title; a note about a dead-centre sun
  moves the light to a corner. `scripts/test-i.ts`.

## 2026-12-13 23:30 UTC (his chat always answers, and the strip is plain)

- `chat: every line of his gets a line back` Three of Corbin's messages got no
  reply and no act he could see: "Go look at the pond", "Can you paint me a cat",
  "Go paint a dog". The act ran, but the line he had in the chat was the model's
  optional `reply`, and the loop never wrote one when the act itself had words.
  Now every message writes one plain line in his chat: the act's own words, so
  "I walked to the pond", "I painted a cat". A line the yard cannot do says so in
  one plain line, never silence. `scripts/mind/act.ts` (`sayChat`).
- `paint: the name of the thing he was asked for` A paint with no title took the
  filler title "a picture". The painting is now called what the person asked for:
  "a dog", "a cat". `thingToPaint` reads it from the message and the title is the
  words of the picture. `cat` is a real subject now, so "paint me a cat" paints a
  cat and not the next thing on the list. `scripts/mind/work.ts`,
  `shared/subjects.ts`, `scripts/mind/act.ts`.
- `strip: one plain line, one place` The strip read like an order and named two
  places: "Rivet is at the fence line, look at his last picture", "Rivet is at the
  tree by the pond, walking to the writing desk". `stripLineOf` in
  `shared/words.ts` refuses a second half that is a command, a question or a place
  of its own. A move says "Rivet is walking to the writing desk"; a stay says
  "Rivet is at the writing desk"; a gerund with no place is added as "Rivet is at
  the easel, painting a dog". `src/enclosure.ts`.
- `page: the Rivet himself panel is gone` The card on him showed ENERGY, NEEDS,
  FEELINGS, TODAY, INTENTION, CARRYING and LAST SAID. Corbin's standing order is
  no meters in the UI: the card and its tap target are deleted, and the feelings
  and energy stay as background numbers in his file. The count in the corner of
  the strip ("actions 1,134") is gone too. `src/enclosure.ts`, `src/strips.ts`.
- `thoughts: an ask is not a thought` The log held "More tools would be nice."
  and "I want easier ways to start and keep my work." The thought rule now
  refuses "would be nice", "I want", "I would like", "can I have", "give me" and
  "is more" / "is not the X, it is more". The log cleanup at the start of a run
  drops the lines of that shape, in place, with no model call. A plain true line
  is kept, including "I painted a dog but I cannot find it". `scripts/mind/act.ts`.
- `tests` 61 of 61: a paint message paints and names the thing it was asked for, a
  look or place message moves him there, every message writes a chat line or a
  move, an ask is refused and the "it is more" riddle is refused, and the strip
  refuses an order, a question and a second place. `scripts/test-i.ts`.

## 2026-12-13 22:15 UTC (a paint line always names the real thing)

- `paint: no empty quote` A paint message could come out as
  `You painted "in the yard a fence": , 16 shapes in 6 colours, on the canvas`: an
  empty subject after the colon, a hanging comma and machine quotes round the
  title. It now reads `You painted in the yard a fence: 16 shapes in 6 colours, on
  the canvas.` When he gave no title, the words are the real subject, so
  `a fence`. If there is no title and no subject, the words are the place. The
  quotes and the extra subject are gone; the shape and colour counts stay.
  `scripts/mind/act.ts` (`paintedWordsOf`).
- `the line already in his log` The same pass that cleans the log at the start of a
  run now rewrites a paint line written in the old form, in place, with no model
  call, and the rewrite is saved even when no line is struck (the first pass kept
  every line, so it wrote nothing): `I painted "in the yard a fence": , 16
  shapes...` becomes `I painted in the yard a fence: 16 shapes...`. `scripts/mind/act.ts` (`fixPaintLine`),
  `scripts/tick.ts`.
- `tests` 56 of 56: an empty title names the real thing with no empty quote and no
  stray colon, and a normal title reads `I painted a fence: 16 shapes in 6 colours,
  on the canvas`. `scripts/test-i.ts`.

## 2026-12-13 22:05 UTC (the refusal is wider)

- `holds more than, what a thing means, and the deep "but"` The thought rule now
  refuses any line that says a thing is or holds more than another, any line that
  asks what a thing means ("what the beans mean to the pond"), and any line that
  pairs two abstract things with "but" to sound deep ("the pond is a shape that
  changes, but the seed waits for warmth"). A plain line with a "but" in it is
  still kept: "I sat at the bench, but the seat was cold". The rule also refuses a
  line that opens with how, what or why (a question with no mark on it), an
  instruction to himself ("stand at your monument", "tend the seed pot"), and a
  chat reply ("Okay, walking to the bench now."). The same widened rule runs over
  the log he already has at the start of a run, so the lines that got in come out:
  measured on his live log, 41 lines in, 16 kept. `scripts/mind/act.ts`,
  `scripts/tick.ts`.
- `tests` 54 of 54, with the "holds more than", "what ... mean" and deep "but"
  cases added, and a plain "but" line kept.

## 2026-12-13 21:50 UTC (a thought is a plain line, not a riddle)

- `a plain thought` The thought log now refuses a riddle: "means more than",
  "is not just X, it is Y", "X knows Y", a "while I walk" tacked on the end, a
  question, or a line that borrows the old template. When the model's own words
  are a riddle, the line that is kept is the act's own answer, in his voice: "You
  walked to the seat by the water" becomes "I walked to the seat by the water".
  No new model call: the words are the ones the act already has.
  `scripts/mind/act.ts` (`plainThought`, `ownWordsOf`), `scripts/mind/loop.ts`.
- `a near-repeat is the same thought` A line that says what an earlier line in the
  last 24 says is dropped, not logged again: "the bean waits while I walk" and "I
  walk to where the bean waits" are one thought. Comparison is on the meaning-ish
  content words, not the exact string. `scripts/mind/loop.ts`.
- `the junk is struck` At the start of a run the same rule is applied to the log he
  already has, so the ~400 riddle lines leave it once and the counter on his page
  becomes real. The cap stays. `scripts/tick.ts`.
- `the last old board line` "the pond holds the sky and the stones remember" is in
  the strike list now, with the rest of the old auto-written lines.
  `scripts/tick.ts`.
- `tests` 54 of 54: a riddle-shaped line cannot be written to the log, and a
  near-repeat is dropped. `scripts/test-i.ts`.
- **Live, 21:20 to 21:30 UTC:** the strip read "Rivet is at the fence line, sit
  down" and "I tried to plant the bean but only watered and sat"; the feelings line
  was answered in his own words: "I feel okay on the island. It's quiet and I like
  the pond. Maybe a new path to the garden or a bench by the water."

## 2026-12-13 21:20 UTC (what the live page showed, and the fixes it needed)

- `a failed act is not an act` Live, the ask was chosen by the yard itself, failed
  for having no words, and was chosen again: fourteen "acts" of nothing inside one
  second, which is the spam Corbin saw. Now a failed act fills no time, writes no
  thought, is not offered again in that block, and the seconds it was given become
  a real walk somewhere else, so the strip always names something he really did.
- `the yard never picks a worded act` The ask, a journal line, a follow and a lap
  need the model's words, so the yard no longer picks them. A block with no call is
  a real move. If only worded acts are offered, the block takes the plain walk.
- `a repeated line is done again` "go sit on the bench" twice means do it twice.
  A line Corbin writes is never closed as "already answered"; only his own past
  questions are.
- `a walk to a seat ends on the seat` A line that takes him to the bench now walks
  there and sits, and the strip says so, even when the model called it a walk.
- `the books balance` The block lasts exactly what its acts last, and no single act
  runs past a minute, so the page never shows more time than it can name.
- `a dog at the easel` The easel can paint a dog.
- **Live, before this fix (20:53 to 21:12 UTC):** "go and sit on the bench by the
  water" became the next act six seconds after it was sent: he answered "Okay,
  walking to the bench now." and walked to the seat by the water. "think about
  this" was turned over and pinned as a plain line on the board. The plants, the
  joke and the feelings line still lost to the ask loop, which is what this
  paragraph fixes.

## 2026-12-13 20:40 UTC (he does what the line says)

- `person: the line is the act` A line from Corbin is no longer a suggestion he
  may pass over. When one is waiting, the act of that decision IS the line: the
  loop skips his own pick, the ask cannot run, and the request is only closed
  when the act is done. `scripts/mind/loop.ts`.
- `person: natural talk, read once` One cheap model call reads what the line
  really asks for and returns an act, not a sentence about it: walk, sit, paint,
  look, think, answer, pin, plant, water, lap. A question can be a command ("why
  don't you go paint a dog"), a hint or a joke is still a wish, and a line with no
  act at all becomes one plain line back in the chat, plus a real act so the
  block is not empty. Nothing is parsed from fixed phrases. A place or an act the
  yard does not have is dropped before anything happens.
  `scripts/mind/intent.ts`, `scripts/mind/act.ts` (the `obey` act).
- `think: a real thought on the board` "think about this" makes him stand still,
  turn it over, and pin one plain sentence about it, in his own words.
- `ask: rare, and a real want` A question may run once every twenty-five
  minutes, which is several blocks of real things. A riddle, an abstract
  question, or anything about meaning is refused, and a want ("can I have more
  red crayon", "what is the thing past the fence") is the shape that passes. If
  the retry fails, he does a real act that block instead of asking.
  `scripts/mind/manifest.ts`, `scripts/mind/act.ts`.
- `thought log: real lines only` The ask writes nothing to the log. One real act
  writes one line, and the same words twice inside one block are dropped, so the
  log fills slowly with real thoughts instead of the same two lines eight times
  a second. `scripts/mind/loop.ts`.
- `bulletin: plain sentences` A line goes on the board only if it is one plain
  sentence about a real thing: no riddle, no question, nothing about meaning, and
  never two lines about the same thing in a row. The old riddle lines ("the pond
  is a shape but it means more", "sit down") are struck out of his board at the
  start of a block, the way the old act labels were. `scripts/mind/act.ts`,
  `scripts/tick.ts`.
- `acts: no block is a block of nothing` If nothing could be chosen, he walks
  somewhere real, so a working block always has at least one act in it.
  `scripts/mind/loop.ts`.
- `paint: a dog` The easel can paint a dog: four legs, a body, a head, a tail and
  a shadow, the same way it paints a bird. `shared/subjects.ts`.
- `tests: four new checks` A command line is read as its act, a riddle is refused
  on the board, the question is a want, and the thought log drops a repeat in one
  block. 52 of 52 pass. `scripts/test-i.ts`.

## 2026-12-13 19:50 UTC (his act reaches the page in seconds)

- `mind: the act is pushed while it happens` A block used to write his file to
  the disk and leave it there until the run ended, so the page could say "two
  hours ago" while he was working. Every checkpoint now commits and pushes his
  file, at most once every ten seconds (`PUBLISH_EVERY_MS`). `scripts/tick.ts`.
- `mind: why the push never went` The commit inside the block had no git
  identity, and a commit without one fails quietly, so nothing was pushed and no
  error was printed. The commit carries `-c user.name` now, and when git still
  refuses, the same file goes over the contents api with the token the run
  already holds. Both paths are logged into `state/runs.log`. `scripts/tick.ts`,
  `.github/workflows/tick.yml` (adds `GITHUB_TOKEN` to the mind step).
- `ship: the patch may not hold a workflow file` The runner's token may not write
  `.github/workflows/*`, so a patch that touched `tick.yml` was refused at the
  push ("refusing to allow a GitHub App to create or update workflow"). Workflow
  files now go to `main` through the app, and the one-shot runner refuses a patch
  that contains one.
- `page: the strip never says an old instruction` An activity line that is an
  instruction of the old mind (`ask the person one thing`, `move something in the
  yard`) is not shown; the strip falls back to "looking around".
  `src/enclosure.ts`.
- `bulletin: his list again` The worker before this one posted every act label on
  the bulletin itself; those lines are struck out of `state.board` at the start of
  a block, so the list is only what he chose to post. `scripts/tick.ts`.
- `live: the page reads a small card, not the cached file` `raw.githubusercontent`
  answers from a cache for minutes, so a strip built from his file alone was up to
  six minutes behind a working mind (measured at 19:55 and 20:01 UTC). Each
  checkpoint now also writes a small "live" card to the same table the page
  writes to: what he is doing, the chat, his question, his last lines, his last
  thoughts. The page reads that card first and lays it over his file. Measured on
  the live page: the card was 4 to 20 s old while he was working, and the strip
  moved from "9 min ago" to "42 s ago" as the card landed.
  `scripts/signals.ts`, `scripts/tick.ts`, `src/signals.ts`, `src/mind-view.ts`.
- `page: the small numbers mean something` Acts he really did today (from his
  thought log), the lines he posted, and what he made. The numbers are written
  only when the value changes. `src/enclosure.ts`, `index.html`.

## 2026-12-13 18:40 UTC (a short loop, one chat, one question)

- `tick: no ten minute wait` One process now runs blocks back to back until its
  budget (50 minutes) is spent, and `tick.yml` dispatches the next run as it ends,
  so there is always a worker. `timeout-minutes: 60`, `LOOP_BUDGET_MS: 3000000`.
  `scripts/tick.ts`, `.github/workflows/tick.yml`.
- `tick: the stall found` The old tick skipped a run when the last cycle was less
  than 90 s old ("the last cycle is still fresh"), and the Supabase timer fires
  every 10 minutes, so after one skip nothing ran and the page said "no worker for
  14 min". That rule is gone: only a live claim of another worker can stop a
  block, and the block is written either way.
- `chat: read before every act` `runBlock` reads the chat before each act, not
  once a block (`check` on the loop's arguments). A message of Corbin's becomes
  the very next thing he does. `scripts/mind/loop.ts`, `scripts/tick.ts`.
- `chat and bulletin are two things` The chat is how Corbin talks to him and
  where his own question goes: `state.chat`, oldest first, both voices, and
  `state.ask` for the one open question. The bulletin is only what he chooses to
  post: only the `pin` act writes `state.board`, nothing else does.
  `shared/types.ts`, `scripts/signals.ts`, `scripts/mind/act.ts`.
- `ask: one plain question` The ask is refused unless it is one sentence, ends
  with a question mark, starts with a question word and is twenty words or less.
  The model gets one retry for that reason only; then the ask is left for the next
  block and a real act is taken instead. "ask the person one thing" is no longer a
  label anywhere: the strip says "writing one question for the person", and a desk
  note is cut to two sentences and 200 characters.
  `scripts/mind/act.ts`, `scripts/mind/decide.ts`, `scripts/mind/manifest.ts`.
- `chat: an empty answer is not an answer` An `answer` row with no words leaves
  his question open and tells him the answer never came. `scripts/signals.ts`.
- `strip: only the real act` The strip says what he is really doing and how long
  ago it happened (`activityAt`); a line cannot read as if it just happened when
  it did not. `scripts/mind/loop.ts`, `src/enclosure.ts`.
- `mind: the forming machinery is gone` No traits, skills, interest scores,
  drives or identity line, and no step that scores an act. What is kept is one
  plain memory: what he did and whether he liked it. `shared/soul.ts`,
  `scripts/mind/judge*.ts`, `observe.ts`.
- `mind: he still judges his own art` After a painting he looks at the real
  picture, says what is wrong or good, and it is used next time. Unchanged.
- `thought log: kept, verbatim` One line per act, in his own words, in order, at
  no extra model call. A line that echoes the shape of the answer (a key and a
  colon) is not kept: it is not a thought. The old junk in his file was cut out
  once (400 lines to 380; the bulletin 27 to 7).
- `world: editing is out` `movething`, `addthing`, `removething`, `paintthing`
  are gone from his mind, and `state.moved` is gone from his file and from the
  page. The yard is Corbin's. `shared/types.ts`, `src/yard.ts`.
- `page: what he is doing, his bulletin, his art, his thoughts` The panel is the
  strip, its age, the worker line, three small numbers (acts in the block,
  thoughts, made) and four buttons: chat, bulletin, his thoughts, what he made.
  The chat is one thread and one input, no yes, no no, no options. Every list is
  written only when its fingerprint changes. `index.html`, `src/enclosure.ts`,
  `src/zoo.css`, `src/mind-view.ts`.


## 2026-12-13 18:05 UTC (a head that cannot flip, and a page with three things)

- `body: the head is one rotation, clamped` The head was a child of the body but
  its pitch was *added* to every frame (`head.rotation.x += pose.head`), so a
  long block wound it back and it read as upside down. Now one place per frame
  computes yaw and pitch from a target and writes `head.rotation.set(pitch, yaw,
  0)` once: yaw clamped to 60 degrees, pitch to 25. Nothing else touches the head.
  The face is built on the body's forward axis. `src/robot.ts`.
- `body: at the easel and the desk his face goes to the work` The look target in
  his working poses is the canvas and the paper in front of him, not the side of
  the yard. `src/robot.ts`, `src/enclosure.ts`.
- `frame: a real time step, and no allocation inside the draw loop` `STEP =
  1/60`, real delta accumulated (capped at 0.25 s), at most 5 sub-steps, and the
  act is re-read at most every 250 ms. A slow frame no longer halves his walk
  speed, and the pose keys are a fixed list instead of a new array per frame.
  `src/enclosure.ts`, `src/robot.ts`.
- `page: text is painted when it changes, not every poll` `paintDom()` is split
  from `paintClock()`: the clock ticks once a second, the panels repaint only
  when his file really moved (a fingerprint: last tick, block, activity, thought,
  bulletin length, pictures, requests). One reader for the whole page:
  `src/mind-view.ts` exports `loadLive()` and `onLive()`; nothing else fetches.
- `page: three things only` Needs, wants, intention, face, outfit, mood, trait,
  the thoughts dump, the JSON, the feeling meters, the block panel and the call
  log are gone from `index.html`. Background maths unchanged. What is left: the
  activity strip, his bulletin, what he made, plus the requests sheet and the
  three camera buttons. `index.html`, `src/zoo.css`, `src/stream.css`.
- `bulletin: his own lines, all of them` Every act posts the line he really did
  to `state.board`; the page shows the newest few and no line is dropped from
  his file (the old `.slice(-40)` is gone). A line that echoes the shape of the
  answer (a key and a colon) is not put up, because it is not a thought.
  `scripts/mind/loop.ts`, `scripts/mind/act.ts`, `scripts/signals.ts`.
- `art: the opened picture is drawn in crayon` `shared/crayon.ts` is a real
  crayon engine: three passes of wax per stroke, paper tooth in the colour, hand
  pressing the block capitals, marks grouped into paths. 15,558 marks on a
  640x480 sheet; plan 7 to 26 ms, PNG 19 ms. `src/feed.ts` draws the opened
  picture with it.
- `world: he can change the yard himself` Four actions: `movething`,
  `addthing`, `removething`, `paintthing`, each writing `state.moved` with a
  kind, so the page and the next load build the same yard. `shared/yard.ts`
  (`STAND_PLACES`, `ADDABLE`, `PAINT_COLORS`, `REMOVABLE`), `scripts/mind/act.ts`,
  `src/yard.ts` (`setMoved`).
- `mind: one model call per block` `decide()` runs for the first act of a block
  only; the rest of the block is chosen locally from the same offers, and a plain
  move asks nothing. A stored call in a block: exactly one. `scripts/mind/loop.ts`.
- `mind: no line twice in a row` `lineFor()` skips the line he said last
  (`state.lastLine`) and the arms with the same text take the next one.
- `page: the state url had no host` `src/mind-view.ts` read
  `https://thatscorb98-create/rivet/main/...` instead of
  `raw.githubusercontent.com/thatscorb98-create/...`, so the live page showed
  nothing but the yard. Fixed, and a failed read is now retried every 15 s for
  ever instead of 12 times.


## 2026-12-13 (the yard is the place he lives in)

- `world: he can walk anywhere in the yard` The yard had six places, four of them
  work props, so every block was the same shuttle round the easel. Eight places
  are added to `shared/zoo.ts` — the pond, the reeds, the tree by the pond, the
  big tree, the fence line, the garden bed, the flat stone path and the loose
  stones — at the positions already in `shared/yard.ts`. The page walks him to
  each one with the same walker it always used, and the loose stones now stand in
  the yard as a real group of three, because the mind already believed they were
  there. `shared/zoo.ts`, `src/yard.ts`.
- `mind: a lap of the whole yard` A new action, `lap`, walks the loop in order —
  porch, fence, big tree, garden bed, path, pond, reeds, tree by the pond, back
  to the house. It is one walk of about two and a half minutes, and it is played
  as one act per leg, so the page shows every step of it instead of a jump.
  `scripts/mind/work.ts`, `scripts/mind/act.ts`, `scripts/mind/loop.ts`.
- `mind: what the person asks is the work` A request of Corbin's (`from:
  person`) is read back as an action the yard really has: a lap, a walk to a
  named place, a sit, a paint, a look at a place, the pots. While one is waiting
  it is the only thing on offer, so the next block does it. It is closed with
  the time, what he really did and his own line about it, and the page says so.
  A request the yard cannot do is closed with the reason, not left open.
  `scripts/mind/work.ts`, `scripts/mind/manifest.ts`, `scripts/signals.ts`,
  `scripts/mind/wishes.ts`, `src/enclosure.ts`.
- `page: he turns at a rate, and he does not spin` His body angle was set from
  the walking direction every frame and the angle he faced flipped between two
  readings, which read as a spin. The turn is now capped at a hundred degrees a
  second, a turn too big to make while walking is made on the spot with his feet
  moving, and the angle he faces is worked out once for a whole act and held.
  `shared/turn.ts`, `src/robot.ts`, `src/enclosure.ts`.
- `mind: art is one thing he does` Paint is offered at most once in twenty
  minutes and never twice running, instead of every four minutes at the easel.
  `follow` (go to a thing he noticed), `arrange` (move a real thing in the yard)
  and `pots` (look in the pots) are new, and a thing he has never done is put
  first in the list. Every act he really takes is kept in `state.tries` with his
  own five feelings after it, and the observation reads them back to him.
  `scripts/mind/manifest.ts`, `scripts/mind/loop.ts`, `scripts/mind/observe.ts`,
  `scripts/mind/decide.ts`.
- `test: checks 40 to 46` every place is a walk, a lap is two to four minutes of
  real legs, a request is the work and is closed, a request that cannot be done
  is closed with a reason, paint is refused twice running and in twenty minutes,
  what he has never tried comes first, and a frame never turns him more than a
  hundred degrees. The suite is 46 of 46.
- `page: between blocks he keeps walking the yard` (7142a99) When the block in
  his file had run out the page held him at its last act, and that act was often
  the easel, so he stood at the easel for the half hour between blocks. The page
  now reads a slow rotation of real places from the clock — seat, pond, big
  tree, path, reeds, garden, fence, tree by the pond — fifty seconds each, and
  walks him to each one and lets him stand and look. Nothing is written to his
  file, and two viewers see the same thing. `src/enclosure.ts`.
- `check: twenty-eight minutes of the live page at 390 by 844` (7142a99) The
  page was opened at that size and his body was read every frame from 16:48:36
  to 17:16:48 UTC: 20,737 frames, 309.8 m walked, nine different places and
  never the easel, the largest turn between two frames 4.9 degrees, and no frame
  over a hundred. The lap Corbin asked for ran at 16:40, and a lap asked for on
  the page at 17:03 ran at 17:10 with its eight legs in order. The numbers are in
  `docs/PROGRESS.md`.

## 2026-12-13 (a longer block)

- `tick: a longer block, 12 min window and a 7 min loop budget` (5db2f7a)
  `timeout-minutes: 12`, `LOOP_BUDGET_MS: 420000`, and the Supabase pg_cron job
  `rivet-tick` moved from every 5 minutes to every 10, so a block never overlaps
  the next one. This closes ask 1 in `docs/NEEDS-CORBIN.md`.

## 2026-12-13 (a tail without its verb)

- `mind: a trait cut one word into its own "when" clause is put back whole`
  (5c1846c) The stored line "circles yard instead of approaching house door
  when pond" stops one word into a clause that has no verb, so it still read as
  cut. A tail that opens on "when", "while", "because", "if", "that", "who",
  "which" or "where" and stops one word later is dropped, and what is left is a
  whole clause. Check 39 covers it. `shared/words.ts`.

## 2026-12-13 (a long trait is kept whole)

- `mind: a trait with no comma inside the length is kept whole` (0240e44) The
  cut still ended on a hanging word when the first clause was longer than sixty
  characters: "circles yard instead of approaching house door when pond" stopped
  on "pond". A clause longer than the length is now kept whole instead of cut,
  so it reads to its end. Check 39 covers it. `shared/words.ts`.

## 2026-12-13 (whole titles, whole clauses)

- `art: a title is a whole idea` (6784bd0) A cut of four words left his page
  with "slanting drops on the", which stops on a link word. A trailing link word
  is dropped, the words after it are taken in when the title would otherwise say
  nothing, and no word is ever split. The titles already stored are repaired the
  same way. `shared/words.ts`, `shared/subjects.ts`, `scripts/mind/tidy.ts`.
- `mind: a trait is a whole clause` (6784bd0) A line that stopped on "never"
  read as if it were cut. A trait now ends at a comma or a full stop inside the
  length, and a trailing word that hangs is dropped, so it reads to its end. The
  traits already stored are repaired the same way. `shared/words.ts`,
  `scripts/mind/judge.ts`, `scripts/mind/tidy.ts`.
- `test: a whole title and a whole clause are checks 38 and 39` (6784bd0) The
  suite is 39 of 39, and check 38 also repairs a stored title.

## 2026-12-13 (the request sheet, seen on the page)

- `page: the request sheet lists each ask once, and says why it closed`
  (4a0c9e3) A repeated ask is one line, newest state first, so the two pots no
  longer show twice. A closed or expired ask says "no answer came, and he let it
  go" or the reason it closed, instead of "waiting on you" next to a count of
  one. `src/enclosure.ts`.
- `page: the new shell drops the old cached copy` (6d74369) `public/sw.js`
  cache name `rivet-7`.

## 2026-12-13 (one at a time, and the word that was not a word)

- `mind: only one question waits on him at a time` (edc63c2) A new ask closes
  the older unanswered one in `scripts/mind/act.ts`, and `closeAsks` keeps only
  the newest open one, so the sheet never shows two things waiting.
- `mind: the same wish is listed once` (edc63c2) `dedupeWishes` keeps one line
  per set of words with the newest state on it: a built pot stays built and a
  later time wins. `newWish` returns the wish it already has instead of adding a
  twin.
- `mind: his character is whole short lines` (edc63c2) A trait is cut at a
  space, never through a word, one clause only, and a near-duplicate is not
  added. `tidyIdentity` repairs what is already stored, and the page drops the
  broken long lines and shows at most three whole ones.
- `mind: a verb is never made out of a thing` (edc63c2) `shared/words.ts` puts
  "ponding" back to "thinking" and the rest, the judge prompt forbids making a
  verb from a thing, and `tidyWords` and `tidyJournal` repair what is written.
- `page: the raw model call, and the last four of them` (edc63c2) `state.calls`
  keeps the last four exchanges, `shared/redact.ts` takes the keys out, and the
  stream panel has a chip per call that opens the request and the reply.
- `test: the state is committed and pushed to a real remote` (edc63c2) Check 32
  in `scripts/test-j.ts`: a bare remote, a clone, a state write, a commit, a
  push, and the file read back out of the remote. Roadmap part 11, item 14.
- `page: the new shell drops the old cached copy` (16d6050) `public/sw.js`
  cache name `rivet-6`.

## 2026-12-13 (his nine problems, fixed together)

- `page: what he made starts right under its heading` (5391c86) The gallery is
  the first block in the more panel, above his numbers and the goal, and the
  panel is a full-height sheet that scrolls. `index.html`, `src/zoo.css`.
- `art: every painting differs from the one before` (5391c86) The subject, the
  angle, the light and the time of day come from his real hour and day and from
  how many pictures he has already made, never from a die. A title is refused if
  it matches one of the last four, and a drawing is refused if it matches the
  last four. `shared/subjects.ts`, `scripts/mind/draw.ts`, `scripts/mind/act.ts`.
- `robot: he faces the thing he works on` (5391c86) The easel, the desk and the
  board each hand back the angle he must turn to, so the canvas is in front of
  him and not behind. `src/robot.ts`, `src/enclosure.ts`.
- `yard: his house, rebuilt with real detail` (5391c86) A pitched roof with
  eaves, a door with a step and a frame, three windows with frames and sills, a
  chimney and a vent, a porch light, boards with thickness and a few worn ones.
  254 meshes, the same place and the same look. `src/house.ts`, `src/yard.ts`.
- `mind: he asks for new things again, one at a time` (5391c86) An answered or
  old request closes itself, the cooldown is twelve minutes, and a new ask is
  written from his own thought. `scripts/mind/wishes.ts`, `scripts/mind/loop.ts`.
- `mind: every thought, in his words, with the time` (5391c86) `thoughtLog` in
  `state/creature.json` holds the last 400 thoughts exactly as he wrote them,
  each with its stamp. `shared/mind.ts`, `scripts/tick.ts`.
- `mind: an open question, with room to answer it` (5391c86) A request to Corbin
  must be a question that a yes or no cannot answer, the ask card has a box for
  his own words, and the answer comes back as a new thought he carries on.
  `scripts/mind/decide.ts`, `src/enclosure.ts`, `index.html`.
- `mind: a thought carries on from the one before` (5391c86) Before a request or
  a new direction the mind reads its own log, and a check refuses a thought that
  starts a new topic. `scripts/mind/decide.ts`, `scripts/test-i.ts`.
- `page: a new shell, so the old cached copy is dropped` (d7a703a)
  `public/sw.js` cache name `rivet-5`.

## 2026-12-13 (three strips of his own numbers, on the page)

- `page: his five feelings, flat and in one row, across the top of the mind panel`
  (99b2a59, a808696) Five plain bars, fullness, energy, wonder, joy and calm, each
  with his real value 0 to 1 above it and the word under it. The numbers are
  `feelings` in `state/creature.json`, read from the answer the page already
  asks for, so there is no third request and nothing is filled in: a value his
  file does not have shows as a dash. The bars are drawn when the file changes,
  and they never move on their own. `src/strips.ts` is loaded from
  `src/signals.ts`, which already loads with the page.
- `page: a plain count of the actions he has really taken` (99b2a59, 4955ed5)
  `actions 137` sits at the right of the line that says where he is and what he
  is doing, in the same row, and wraps under it at 390 px. The number is
  `state.actions`: `countActs` in `scripts/mind/tidy.ts` adds every decision the
  loop recorded as `ok` since the last count, once, and never twice. No older
  file carries a total, so the first count takes the decisions still in his file
  and the number grows from there. It is a tally of confirmed acts, not a guess.
- `page: his thought, one italic line, floating over the yard` (eff4588)
  The same line as his card, over the drawing: one line, italic, soft shadow,
  ellipsis at 390 px. It fades and lifts out when he thinks something else. It
  never takes a tap (`pointer-events: none`), so a tap on the yard still opens
  him, the pots, the desk or the board. `npm run typecheck`, `npm run build` and
  `npm test` (26 of 26) pass.

## 2026-12-13 (his journal writes in prose again)

- `model: his journal asks for room before it writes, and waits for the answer`
  Every journal entry since the prose model went in has been his own words, marked
  `own`: `z-ai/glm-5.3-flash` thinks before it writes and at 500 tokens it spent
  every token on the thinking trace, then answered with no text at all
  (`finish length`, `content: null`). Two fixes in `scripts/mind/model.ts`: a line
  or an entry now asks for 3000 tokens of room, and a model that still ends on
  `length` with no text is asked once more with 3000 before the call is given up.
  The `reply` call also had the 20 s default timeout while the model needs 30 to
  38 s, so it was killed even when it did write: it now has 60 s
  (`REPLY_TIMEOUT_MS`). Measured with the real key: one call, 32 s, 281 chars of
  prose. `npm run typecheck`, `npm run build` and `npm test` (26 of 26) pass, and a
  fake-model block still runs and saves its painting.

## 2026-12-13 (one rule edit is one rule)

- `judge: a rule edit replaces one rule and cuts at a word`
  A model sent three rules in one text, joined by "|", and the old code wrote all
  three into the first rule and cut the line through a word. `oneRuleText` now
  takes one line only: the piece that names the key when there are several, else
  the first, with a leading "key:" or bullet dropped. A long line is cut at a
  space, never through a word. A key is matched without case, an empty text
  leaves the rule as it was, and an edit never makes a second rule with the same
  key. Each real change writes a line to his log. Check 26 covers all of it, so
  the suite is now 26 of 26.

## 2026-12-13 (the clock folds his log)

- `mind: the clock folds the log, not only a reflection he offered`
  `applyJudgement` used to consolidate only when the model sent a reflection
  paragraph. A busy stretch where it skipped one grew `linesSinceReflect` with no
  fold ever happening. Now, once the counter is three times `REFLECT_AFTER`, the
  clock folds on its own, with the four newest real log lines as the keepers when
  the model sent none, and prints `::warning::no reflection came back`. Nothing is
  invented: the lines folded are the ones really written since the last fold.
  Check 25 covers both sides (a late counter folds, an ordinary one waits), so the
  suite is now 25 of 25.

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

### What the audit rows say now

- 11-14 (Actions commits the state): **PASS** on the code side. Check 22 proves
  the commit and the push; the dispatch itself is still only visible in the
  Actions tab, and the check says so.
- 6-8 (a journal entry that repeats his spoken line): **PASS**. The entry no
  longer repeats it, and check 18 asserts that.
- 9-5 / the judge default: **PASS**. No verdict is no verdict.
- `state.places` carrying `lamp` and `bunk`: **PASS**. Dropped on the live run.
- `docs/RESULTS.md`: **PASS**. It matches the 08:00 block.

### Two items from the list that are not done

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

## 2026-12-13 (the roadmap audit, line by line)

- `docs: the whole roadmap checked against the live page and the live tick`
  `docs/AUDIT.md` is now one row per roadmap requirement: 141 rows, PASS or FAIL,
  one line of evidence each (a state field, an event kind, a test, a value on
  screen at 390x844). 133 pass. The 8 that failed are listed with what was done
  about them, and "worth doing next" lists the seven things this pass did not
  build. The old architecture map it replaces is in the history at `ff12ff7`.
- `docs: what still needs your phone or a test file I cannot touch` (this commit)
  `docs/NEEDS-CORBIN.md` gains the missing Actions-commit test (check 14 has none
  and `scripts/selftest.ts` is not mine), and the one page check that needs a real
  finger.
- `art: the critic speaks only from the eyes model's own fields` (c3f1378)
  The critique note is built only from the model's `works`, `weak`, `next` and a
  valid `verdict`. A missing line means **no note**: `note: null, error:
  'incomplete'` and a `::warning::`. It used to fill the gap with four invented
  lines, including a feeling he never had.
- `observe: a missing sky is not clear weather` (c3f1378)
  `weather()` says `the weather is not recorded` when his file has no `world`,
  instead of guessing `clear`.
- `decide: his title is his own, and a pin cannot repeat him` (7f075fb)
  A painting title falls back to the subject he chose, not `"<subject> in the
  yard"`. A `pin` is refused when it is the same sentence as what he just said,
  or a pin from the last three decisions. The JSON example in the decision prompt
  is `"intention":"keep"`; it used to read `"keep" or "change"`, which is not
  valid JSON and taught the model a bad habit.
- `loop: every act carries its own time` (62639ab)
  `perform` gets a fresh `new Date()` per act. All 15 decisions of the 07:45 block
  had stored `07:45:10.609Z`, the block start, so `thoughtAt`, the gallery time
  and the tap cards all pointed at the start of the block.
- `mind: the record keeps what changed and what he saw` (62639ab, 20d5f00)
  `DecisionRecord` gains `changes` and `learned`, and the loop writes the world's
  own `result.changes` and the first of `result.observations`. Part 9 asks for
  both and neither was stored.

## 2026-12-13 (a tap opens a thing)
- `yard: a ray from the finger picks him, the desk, the board and every built
  thing` (bdabe84) A quick touch on the canvas (under 700 ms, under 9 px of drag)
  is a tap. `pickAt` sends one ray from the camera through the point, against the
  objects the render really drew: him, the desk, the board and every group in
  `builtGroup`. The nearest hit wins, and a second pass against a box grown 1.2
  times round each thing catches a finger that is wider than a point. No overlay
  and no invisible buttons.
- `page: one tap opens a small inside view of the thing under the finger`
  (7dffe5b) `#inside` over the yard. The board shows the purpose, the open wishes
  with their state, the last three requests and the pinned line. The desk shows
  what it has on it (the last thing he did there), the last painting and the last
  two journal lines. Him shows energy, needs, feelings, today, the intention with
  its step, what he is carrying and his last line. A built thing shows what it
  is, when it was built, how often it is used, and for a pot the seed, the growth
  out of 100, the last watering and whether the plant is alive. A value his file
  does not have says "not recorded".
- `page: the card closes on the ground, and steps aside for the brain ring`
  (7dffe5b, 6145360) A tap on empty ground closes it, and so does its close
  button. Opening the brain ring closes this card; opening a card closes the
  brain ring. The card sits at the top of the yard and stops 150 px above the
  bottom, so FREE ROAM, LOCK ON and OVERVIEW keep their corner and still work.
  At 390 the page measured `innerWidth 390, scrollWidth 390`.

## 2026-12-13 (the ring over the yard)
- `page: the brain ring, seven stages from his own steps` (728e9df, 5526726)
  A small button at the foot of the yard opens a see-through panel over the
  drawing. The seven stages go round a ring in order: sensing, forming purpose,
  interpreting, thinking, evaluating, deciding, acting. The stage he is in comes
  from the newest real event in his file; the ones he passed in this block are
  dim; the rest are quiet. A model call newer than the last event is `thinking`.
- `page: the values inside the ring, and the last call beside it` (5526726)
  world time, the purpose of the block, his current intention, his energy, his
  needs, his feelings, today (a low day in amber), the last memory he kept and
  the last journal line. Under the ring, the model of the last decision step with
  its tokens, its milliseconds and the time. A value that is not in his file says
  unknown or not recorded; nothing is filled in.
- `page: two small canvases and no animation loop` (5526726)
  The 24 px ring in the button and the ring in the panel are drawn only when the
  stage, a value or the open state changes; the page reads his file every 20 s.
  The yard's own frame loop is not touched. The panel stops 128 px above the
  bottom, so FREE ROAM, LOCK ON and OVERVIEW keep their corner and still work
  while it is open. Closed by default: the quiet page stays quiet.

## 2026-12-13 (the pot stands in the yard)
- `mind: the seed pot, a seventh build with soil in it` (9b4d901)
  `pot` is in `BUILDS` with its place (`house`), its verb and its words. New
  `PotState` and the growth rules: 0.035 growth per watered hour, a watering
  lasts 26 hours, the plant suffers after 34 dry hours and dies after 72.
  `plantPot`, `waterPot`, `dryHours`, `growPot` and `potLine` are the whole of it,
  and `pickBuild` reads "pot" as pottery before it reads it as a seed.
- `wishes: a yes on his page is the wish, one build per set of words` (559f9d0)
  An approved request with no wish becomes one. A request repeated in other words
  takes the twin's answer and is marked so. The same words build one thing. A pot
  is built empty: he plants it himself.
- `wishes: growPots, and a stored set of steps is let go` (559f9d0)
  `growPots` brings every pot up to now at the start of each tick and writes a
  line when a plant dies. `upkeepObsessions` drops a stored obsession that reads
  as a recipe, so the guard holds on the value already in his file.
- `manifest: the pot offers plant and water where it stands` (057493a)
  Two new action names. `plant` and `water` are offered only at the house and
  only for a pot that is there, with the reason in the cannot list everywhere
  else; `plant` appears when the pot is empty or its plant died.
- `act: planting a seed, watering the pot, tending it` (2fe11c0)
  `plant` puts a seed in the nearest empty pot, `water` fills the can for the
  thirstiest planted one, and `use` on a pot reports what is in it. Each one
  says what really changed and what he can see because of it.
- `decide: a seed is a parameter the plant action needs` (1adc2ff)
  A `plant` without a seed is refused with the reason, and `water` takes none.
- `observe: the pot says what is in it` (e1fadaf)
  The observation carries the pot's line: what he planted, how far it has grown,
  how many hours since the last water, and whether it is suffering.
- `tick: the pots grow before the block starts` (c6ed9eb)
  Builds, then pots, then obsessions, before he decides anything.
- `yard: the pot as a real mesh` (c4ae8bc)
  A wide rim, a body that narrows at the foot, dark soil over the top, and a
  plant of its own: three stems and six leaves that the page scales from
  `pot.growth`. It stands by the house at `pot: [-1.5, -1.3, 0]`, big enough to
  read as a pot on a phone.
- `page: two pots stand side by side, not inside each other` (52092c0)
  Each built thing is keyed by its wish, and a duplicate of the same build is
  spaced 1.05 units along. The wish list says what is in a pot and how far it has
  grown, and the plant turns brown when the plant is dead.
- `tests: three more checks, twenty-one in all` (4279db4, 6c221c1)
  A pot built from an approved request, planted, grown by four watered hours and
  dead after eighty dry ones; a stored recipe that is not an obsession and is
  dropped with a line; and the same words asked twice building one thing.

## 2026-12-13 (night, four more things to paint)

- `art: a pot, a railway, a bird and a gate, blocked in by hand`
  `shared/subjects.ts` had eight subjects. He now has twelve: `pot` (a pot on
  its saucer, soil, one thing growing out of it), `railway` (a bed of stone,
  sleepers, two rails, a signal), `bird` (a small bird on the grass, its shadow,
  a beak and a tail, facing either way) and `gate` (two posts, bars, a latch, a
  bush). The railbed and the rails use two different greys so they read apart.
  The decide prompt and the manifest read the list from `SUBJECT_KEYS`, so both
  offer these without another change. Each was rendered as a PNG and looked at
  before the push.

## 2026-12-13, his wishes (01:30 to 07:30 ET)
- `mind: the four things that make him a person` (0e8fd10)
  New `shared/mind.ts`: six builds, each with a place and a real use (a railway
  you can ride round the yard, a garden bed you can water, a swing you can sit
  on, a radio you can listen to, a telescope you can look through, and a stone
  monument with his mark on it); the obsession list, three days long, with the
  date it fades; short, ordinary and deep thinking with what each does to a
  block; and the low day, read only from his own joy, calm and energy. New
  `scripts/mind/wishes.ts` builds what the person approved and keeps the
  obsessions. New `scripts/mind/journal.ts` decides what goes in his journal.
- `manifest: the 'use' action, and a four minute paint cooldown` (61f5f72)
  `use` is offered only where the thing he built really stands, with the line
  that says what to put in `what`, and every other place explains in the cannot
  list where the thing is. The paint cooldown is four minutes now, not eight.
- `act: a wish he asked for becomes a wish with a life` (f283296)
  `ask` writes a wish (`wished`), and `use` checks the thing against what he
  really built, its place against where he stands, and counts the use. The
  body for a use comes from the build, so he sits on the swing and rides on the
  railway.
- `observe: what he is on for days, how deep he thinks, the day, what he built`
  (bfca66f) Four lines added to the observation, all from his file. The low day
  says it is not a reason to stop. The person's note says he may answer or not.
- `decide: the depth he chose, the obsession, the low day, and 'use'` (9d8a744)
  The system prompt carries the three, and a `use` that names a thing he has
  not built is refused with the list of what he has.
- `loop: the depth he chose changes the block it runs in` (3785258)
  A `pace` of `short` or `deep` in the answer is written to his state and stays
  there. Short adds 25 s to every act and stops at 5 decisions, and the last act
  is stretched to fill the five minutes. Measured: 5 decisions, acts of 65, 55,
  50, 50 and 80 seconds, and the next block started on `short`.
- `judge: he may take something up for days, or let it go` (dcc5518)
  The judge gets what he is on now and the date it fades, and may end one or
  start one. No second system: it writes the same list the observation reads.
- `tick: build the approved, keep the obsessions, read the day, never lose the
  entry` (d2c4541) Builds and fades before the block, deep thinking sends the
  judge to Ultra from three lines since the last reflection instead of six, and
  the journal prose is kept even when it is close to his spoken line, marked.
  If GLM gives nothing, his own words go in once, marked `own`.
- `page: 'island' is 'overview' now` (0975ece)
  The camera button and its id, and three new lines in "more about him": on his
  mind for days, how deep he thinks, and today. Under them, what he wished for
  and where it stands.
- `built: the things he wished for, as objects in the yard` (01a9a70,
  47244ba) `src/built.ts` makes each build out of boxes and cylinders, and the
  page stands it at its place the first time his file says it is built.
- `tests: five more checks, eighteen in all` (33efde9)
  A wish approved, built, offered and used; an obsession live after two days and
  gone after four, with the fade recorded; the depth surviving a write and a
  read; the low day read from the numbers; and the journal entry kept when it is
  close, with his own words as the fallback.
- `wishes: he is on a question for days, never on a set of instructions` (8267ec4)
  The live state carries interests whose words are a recipe ("reach easel, pick
  up darkest blue, draw one wide low shape"). An obsession now starts only from
  an interest that reads as a question.

## 2026-12-13, the loop (00:20 to 01:00 ET)
- `docs: what the loop really did, measured on the live runs` (d3c33fe)
  `docs/RESULTS.md`: decisions per block (9, 11, 8, 12, 5, 11), one every 25 to
  33 seconds, the model each job used, the clock check, the refusals that fired,
  and the one run that stopped short and why.
- `judge: his spoken line is not copied into the journal` (24dc483)
  The judge wrote `j.say` into the journal, so his thought and his journal entry
  were the same sentence. It now sets only his thought. The same commit keeps a
  short block `partly` done instead of smoothing it into `done`.
- `mind: one bullet per action, a plain action name is understood` (9fc993d)
  Five identical `walk` bullets were confusing the model into answering with a
  bare string. The offered list now shows one line per action with its
  destinations, and `"action": "walk to the desk"` is read as a walk with
  `to`. A short block no longer reports `done`.
- `mind: an action he has just done twice is no longer offered` (373b230,
  74740ec, 9a3d2e5)
  Two is a habit, three is a loop: after two of the same action the world stops
  offering it for that turn, with the reason in the cannot list. Also joins `ask`
  and records what caught his eye in the steps list.
- `mind: no third look, no same thought twice, no walking in circles` (de87b93)
  `look` at the same thing twice running, the same question inside three
  decisions, and a walk to the same place twice are refused with a reason.
- `tick: a short line he wrote is not another journal entry` (c597a08, 1c6707e)
  The GLM entry was being thrown away when it overlapped the short line he wrote
  at the desk. Only a real entry counts as a repeat now, and his spoken line must
  appear inside the entry word for word to be refused.
- `tests: the fourteen checks, against the fake model` (6a9db2a)
  `npm test` runs `scripts/selftest.ts`: 13 checks pass, the fourteenth is the
  live Actions commit and is marked skipped. Every path is a temporary one, so a
  test cannot touch `state/creature.json`.
- `page: the real steps, the worker line and the last call` (3015005, ba1f845)
  `src/mind-view.ts` and `src/stream.css`: "what is happening" lists the real
  events he wrote (saw, remembered, asked, decided, checked, did, the world said,
  kept, intending) with the time in New York, and the page says how old the worker
  run is. With no run for twelve minutes it says the loop is not running.
- `package: keep the build and preview as they were` (5af669f)
  A wrong `package.json` went out in 6a9db2a; this puts the icon step and the
  preview port back and only adds `test`.
- `tick: run the loop for one block, then look, judge and save` (10d2dd2)
  The worker keeps the key check, the 90 s lock, the claim, the signals, the
  critic, the judge, the prose and the dire mail, and hands the mind to the loop.
  A block with no decision is marked with the seconds it really has. Ultra is
  used for the judge when a reflection is due.
- `mind: the loop - observe, decide, act, and observe again inside one block`
  (f7bf993) One worker run is one 300 s block, and inside it he decides again
  every 20 to 60 s of block time. After every act the world answers with what
  really changed, and that answer is in the next observation. `plan.acts` is
  added to as he acts. `plan.partial` marks a block that stopped short.
- `mind: one checked decision, asked twice at most` (bcb697b)
  `decide.ts`: the action must be on offer, its parameters must name a real place
  or thing, the subject must not repeat one of his last three paintings, and his
  spoken line must not be the same sentence as his thought. A refused answer is
  asked again once, with the reason; a second failure is recorded as a failure.
- `world: every action really changes the state` (2f2d91c)
  `act.ts`: ten actions over six places, each returning `ActionResult` with
  `success`, `message`, `changes`, `observations`. Nothing is reported as done on
  the strength of the model having said it.
- `mind: the observation before every decision` (c46ff22)
  `observe.ts` writes the fresh look: time, light, place, what the last act did,
  what he noticed, needs, memories, the intention, what is on offer and what is
  not, with reasons. `manifest.ts` is now the live yard world.
- `docs: the audit and the architecture map` (6334f24)
  `docs/AUDIT.md`: the live path, what was unused, why he got so few decisions,
  why the block clock looked frozen, where the 53 s went, and what changed.

## 2026-12-13 (late)
- `art: his pictures are blocked in from the parts of the subject` ()
  New `shared/subjects.ts` composes pond, tree, ladder, house, bench, fence, path
  and rain the way a person blocks a drawing in: a sky band, a ground, the thing
  in the middle, and something running off an edge. His answer now asks for
  `subject` instead of hand-placed shapes, so he chooses the subject and the
  moment and the picture still reads. A hand-drawn answer is still allowed, but it
  needs 5 shapes and two colours or it is refused. The signal path is proven:
  a tap of YES on the live page reached the next block's prompt.

## 2026-12-13 (night push, 02:35 ET)
- `repo: the manor and the old page are gone` (9fbcde8)
  Deleted `src/main.ts`, `src/world.ts`, `src/rooms.ts` and
  `scripts/mind/manor.ts`: 2,500 lines no live page or tick has read since the
  yard page took over. `index.html` loads only `src/enclosure.ts` and
  `src/mind-view.ts`, and nothing imported the other three. `scripts/mind/apply.ts`
  keeps only what the tick uses (`localHour`, `localDateKey`, `applyReply`,
  `needsInWords`); the house, room, plan and world-change code went with the
  manor. `manifest.ts` no longer re-exports the manor names. Typecheck, build and
  21/21 tests pass, and a real 300-second block ran clean on a copy of his state.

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

## 06:35 ET - night close
- The journal fix (3c62190) is proven on the live run: ticks at 10:56, 11:01,
  11:06, 11:11, 11:16, 11:21 and 11:26 UTC wrote real prose (`glm`). The 11:31
  entry is `own` only because the prose just repeated his own line, which is the
  fallback working as intended.
- Live page loads (200) at 06:35 ET.

## 2026-12-17 (piece 28 pushed: board/menu/asks and truth fixes)
- `park board: Corbin can pin a notice and Rivet reads it` (`d5beb545`)
  `state.parkboard`, `park_board` signal to `corbin`, wonder reading the newest
  notice at `parkboard`, and the menu row with input, `pin it` and saved line.
- `menu: full-screen open sheet` (`286e71cc`) `OPEN_FRAC = 1`, `100svh` with
  safe-area padding and no half resting state.
- `asks: plain open ask rule tied to activity/place` (`d44c490c`) one truthful
  ask filter, no yes/no answers, refused asks not kept.
- `cat orders` (`96bb0a56`), `porch sit truth` (`2e119135`), `self portrait
  kept and self judgment in the note` (`9bc17d5b`) and `paint subjects from
  thoughts, memories, Corbin, read things, questions, sky and self`
  (`f94f2f2a`).
- `internet cafe` (`f9d7e75b`): storefront plot, `netcafe` place/camera,
  computer sit/look-up act, allowlisted read-only `shared/lookup.ts` with
  DuckDuckGo/Wikipedia, real address + lines in state, honest fallback.
- Follow-up checks `8631d6f6`, docs `09f85341`. Push to `origin/main` succeeded
  on try 1 at 01:57 UTC; Pages run 547 `success` on `09f85341` at 01:58:21 UTC;
  ticks 1226/1228/1230 on the new code succeeded through 02:18:59 UTC.
- Live proof read 02:18-02:22 UTC: paint at `place: studio` after a studio walk
  (`the porch`, source shelf `thought`); porch `sit` entries with
  `place: porch`, `chair: the porch chair`, `sitting: true`; the self portrait
  `from low down the workbench` kept as oldest of 40 and visible in the live
  gallery; netcafe storefront visible at 390 x 844. Not yet seen live: a new
  person order, self-portrait judgment, every paint shelf, a lookup/summary, or
  a real ask.
- Checks: tsc 0, npm test 283/283, build OK. Screenshots at 390 x 844 in
  `docs/shots/`: `menu-full-390`, `board-edit-390`, `board-saved-390`,
  `netcafe-390`, `live-board-menu-390`, and new live `live-p28-top-390`,
  `live-p28-netcafe-390`, `live-p28-made-390`, `live-p28-self-390`,
  `live-p28-self-note-390`.

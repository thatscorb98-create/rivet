# Where Rivet stands

Written for the next agent that opens this repo cold. Read this, then
`docs/CHANGELOG.md`, then `docs/RESULTS.md`, then `NOTES.md`, then work.

## 2026-12-17 (real-life topics, clean thoughts, retried lookups, piece 35)

- Topics (`shared/thought-topics.ts`, `scripts/tick.ts`): real-life subject
  phrases from the question or reading only; bare place/prop names refused;
  stored thoughts cleaned and topics rebuilt at tick start, old map-object
  topics and furniture reflections dropped. Commit `c70cc918`, check 295.
- Thoughts tab (`src/enclosure.ts`, `shared/thought-topics.ts`): page reads
  `liveThoughtsOf` (thoughtLog only, not journal/actions); captions, bare
  labels, recaps and generated action lines filtered. Commit `cdb4f75a`,
  checks 238, 246, 292.
- Failed questions (`shared/questions.ts`, `scripts/mind/act.ts`): failed
  lookups no longer block retry; every failed search page gets one Wikipedia
  reference search. Commit `c70cc918`, check 296.
- Checks: `npx tsc --noEmit` 0, `npm test` **301/301**, `npm run build` 0.
- Live: 07:14:19Z topics `sky and sea`, `painting water bands`, `color of
  water`, `pond life`, `big trees`; no bare map topics or furniture reflection;
  `thoughtLog` 10 clean entries. Failed 06:30 and 06:06 questions retried and
  got live Wikipedia fallback readings (`Sky - Wikipedia` 07:07:31Z,
  `Watercolor painting - Wikipedia` 07:13:20Z) with notes in `lookups` and
  `thoughtLog`. Live page at 390 x 844 shows the topics and `other things - 2`
  with only his two own lines. Shots: `docs/shots/live-p35-topics-390.png`,
  `docs/shots/live-p35-painting-390.png`, `docs/shots/live-p35-other-390.png`.
- Unverified: physical phone/Safari; map redesign not started.

## 2026-12-17 (real questions, clean lookups, real-world topics, piece 34)

- Questions (`shared/questions.ts`, `scripts/mind/{decide,manifest,loop}.ts`,
  `shared/thought-topics.ts`, `shared/wonders.ts`): only real questions in his
  own words start cafe visits; no template from a thing or topic name; model
  wonders require a worthwhile `question`; real question lines are kept and
  recent missed decision/call questions are rescued. Commits `fad5a5c4`,
  `337ad450`, `37619883`, `86bebdf6`, `908a6656`, `4caa97d2`; checks 289, 293.
- Failures (`shared/lookup.ts`, `shared/questions.ts`, `scripts/mind/{act,loop}.ts`,
  `scripts/tick.ts`): failed reads and bot checks live only in `lookups`, with no
  feeling, topic or thought; old failures are cleaned; empty or bot-checked live
  searches can use one Wikipedia reference search. Commits `88dee0c1`,
  `f18bdc76`, `0d47c759`, `4427b164`; checks 290, 294.
- Results (`shared/lookup.ts`): ads and shop listings are skipped and reference
  results preferred. Commit `e9851d3e`, check 291.
- Thoughts/topics (`shared/thought-topics.ts`, `shared/answers.ts`,
  `scripts/mind/act.ts`, `scripts/tick.ts`): object captions/internal lines stay
  out; plain real-world topics (`pond life`, `old trees`, `how fires work`,
  `sand life`) work; generic recaps no longer pile onto `the porch`. Commit
  `7862bb86` (with `86bebdf6`), check 292.
- Checks: `npx tsc --noEmit` 0, `npm test` **299/299**, `npm run build` 0.
- Live: at 06:36:34Z the real question "why does the water band need three
  colours and no outlines to be honest" produced the Wikipedia result "Color of
  water - Wikipedia", a real snippet and note, feeling `energy`, topic `the
  water`, stored in `lookups` and `thoughtLog`, and topic record `the water`.
  Live page at 390 x 844 shows the topics list and `the water - 5` with the note
  on top. Bad 04:48 entry is gone from `thoughtLog` and page; only the clean
  fallback record remains in `lookups`. Shots: `docs/shots/live-p34-topics-390.png`,
  `docs/shots/live-p34-water-390.png`.
- Unverified: physical phone/Safari; Wikipedia fallback not seen in a live tick;
  old successful pre-fix lookups kept. Next: map redesign (not started).

## 2026-12-17 (real-life thought topics, reflections, cafe lookups, piece 33)

Backup `backup/pre-world-thoughts-2026-12-17` at `d9530538`.

- Thought topics (`shared/thought-topics.ts`, `shared/types.ts`,
  `shared/mind.ts`, `scripts/tick.ts`): plain real-life topic names; notice
  board, workbench, studio and journal desk are furniture, not topics; real map
  things stay; sources are his wonderings/questions, cafe reads and Corbin's
  messages/letters; 14-day fade; no fake categories/votes. Commit `9a6aa3f9`,
  check 286.
- Reflections (`scripts/mind/reflections.ts`, `scripts/tick.ts`,
  `src/enclosure.ts`, `src/zoo.css`): one short grounded line when a topic is
  new top or once a day, stored on `state.topics`, shown inside the topic;
  verbatim own-thought fallback. Commit `b4ac3542`, check 287.
- Cafe lookups (`shared/lookup.ts`, `shared/questions.ts`,
  `scripts/mind/{pull,act,loop,observe}.ts`): question pull walks him to the
  internet cafe and looks up a real wondering/question/top topic through the
  read-only path; 2-3 sentence note with one of the five feelings, stored in
  `lookups` and `thoughtLog` with topic; honest failures; 5-minute gap and
  two-day per-question skip. Commit `4c3fbe5e`, check 288.
- Live fixes committed: `2f9c5ba3` + `cfbaab1c` real snippet pairing;
  `51977606` question lookup not blocked by the generic 10-minute cool-down;
  `2ccda247` tick cleanup keeps later cafe notes (the repeat check matched their
  shared shape); `c872ac45` DuckDuckGo bot check is an honest failure.
- Checks: tsc 0, npm test **293/293**, build 0.
- Live: plain topic list and open-topic reflection on the live page at 390 x
  844; six lookups by 04:55Z, including 04:17:20Z from wondering "the big
  tree" (`the tree`, in `thoughtLog`) and 04:54:59Z from top topic `the pond`
  (question "what lives in a pond?", snippet note, feeling energy, in
  `lookups` and `thoughtLog` and on the live page). Cat painting `a cat at
  morning` reads right at 390 (note `reads: yes`); the mooring rope live entry
  failed.
- Unverified: physical phone/Safari; no post-`c872ac45` live bot check; old
  live notes were not rewritten. Next piece: map redesign (not started).

## 2026-12-17 (real drawings, closed easel judge, true acts, piece 32)

Backup branch `backup/pre-real-drawings-2026-12-17` at `71152de5`.

- Drawings (`shared/looks.ts`, `shared/subjects.ts`): real subject code for
  mooring rope (water band, plank jetty, wooden post, thick coil and tail),
  porch, crates, workbench, greenhouse, plus better cat/tree/house/friend/self;
  the generic fallback is loose studies, not a person-blob. Retry guide accepted
  by `compose`. Commits `8095922b`, checks 284-285.
- Judge loop (`shared/zoo.ts`, `shared/types.ts`, `scripts/mind/easel.ts`,
  `scripts/mind/act.ts`, `scripts/mind/loop.ts`, `scripts/tick.ts`): live paint
  stages in `paintPending`; judge sees the PNG; up to 2 redraws use the judge
  note; all tries recorded in `paintTries`; only `reads: yes` and not failed
  passes into `made`/`picture`/`finished`/PNG. Settles immediately inside the
  loop at the easel (`settleLoopPaint`), not after the block. Commit `c1bcac07`,
  follow-ups `ac45caf6`, `439b2a0b`, `59d07bf3`; checks 286-287, 289-290.
- True acts (`act.ts`, `loop.ts`, `src/enclosure.ts`, `shared/words.ts`):
  paint requires the easel spot; pinmark verifies the mark; place-specific job
  activity; loop activity comes only from recorded changes; page top line and
  strip use recorded `state.place`/`state.activity` only. Commit `6744dc25`,
  check 288.
- Checks: `npx tsc --noEmit` 0, `npm test` **290/290**, `npm run build` 0.
- Live: `painting-1797478472372-r2` ("the house a flower") accepted at
  03:34:32Z after try 1 read `no` and try 2 read `yes`, at studio, note kept
  honest, PNG in `public/made/png/`; rejected sittings recorded 3 tries each and
  were not added. 390 x 844 screenshots:
  `docs/shots/live-p29-drawing-top-390.png` (top line
  "Rivet is at the workbench corner", activity "tightening the vice at the
  workbench") and `docs/shots/live-p29-drawing-open-390.png` (house drawing).
- Unverified: physical phone/Safari; pass for every subject; live paint after
  `59d07bf3`; the one pre-fix decision entry at 03:33:40Z remains overwritten.
- Next piece: the map redesign (not started).

## 2026-12-16 (stop hunting for answers, piece 31 part C)

Part C commit on `main` after Part B `375aac17`.

- Wonder lifecycle (`shared/wonders.ts`, `scripts/mind/more.ts`,
  `scripts/mind/pondering.ts`): bounded status `open`/`tried`/`letgo`, max 2
  open, 30-minute let-go, dedupe, oldest let go for a new one; store place;
  repeated-wonder answers no longer push ponder/wonder.
- Wondering leads to a try (`scripts/mind/loop.ts`): expire at pick, next own
  act is a walk/try at the wonder place, close on the real act with found and a
  short thought, let go when nothing is left to try, removed duplicate append,
  fallback `stand` at the thought cap.
- Thinking balance (`shared/dayacts.ts`, `scripts/mind/day.ts`,
  `scripts/mind/manifest.ts`): ask/ponder/think/wonder cannot outnumber real
  work today; capped thought acts leave the offer list.
- Chat/thoughts (`shared/answers.ts`): no "still on my mind" fallback; meaning
  and doing answers built from today's real acts and places; no "no answer".
- Inner answer (`shared/inner-life.ts`, `scripts/mind/inner-life.ts`): prompt
  includes today's real acts/places and forbids the loop; `addAnswer` refuses
  loop answers.
- Carving names (`shared/keepsakes.ts`): real wonder/painting subject preferred.
- Checks 272-275 added. `npx tsc --noEmit` 0, `npm test` **275/275**,
  `npm run build` 0. Local built page opened at 390 x 844; shots
  `docs/shots/map3-c-*-390.png`.
- Unverified: live GitHub Pages rebuild for Part C; physical Android/Safari.

## 2026-12-16 (more of the map to touch, piece 31 part B)

Part B commit on `main` after Part A `4860012c`.

- Keepsakes (`shared/keepsakes.ts`, `shared/world.ts`, `shared/types.ts`):
  bounded `state.world.keepsakes`; fixed spot per place; replace-not-pile slots
  (workbench shelf 3, cairn 5, one mark per board, one jetty boat, one woven mat,
  one tree swing/feeder, fire tending, pond ripples, one path leaf pile).
- Acts (`scripts/mind/more.ts`, `manifest.ts`, `loop.ts`, `rhythm.ts`, `day.ts`,
  `kinds.ts`): `carve`, `cairn`, `pinmark`, `floatboat`, `skipstone`, `tendfire`,
  `weave`, `hangswing`, `hangfeeder`, `touchwater`, `sweepflags`; offered at
  their places, no model call, real work, state change.
- Every real place has at least one real act on offer beyond looks/stands.
- Chat plain words (`scripts/mind/intent.ts`, `shared/lines.ts`, `act.ts`):
  each new act reachable at the right place by plain words.
- Page (`src/landmarks.ts`, `src/yard.ts`, `src/enclosure.ts`, `src/camera.ts`):
  all kept marks drawn from saved state; internal views for `board`, `stones`,
  `reeds`, `tree`, `pondtree`, `path`.
- Checks 269-271 added. `npx tsc --noEmit` 0, `npm test` **271/271**,
  `npm run build` 0. Local built page opened at 390 x 844; shots
  `docs/shots/map3-b-*-390.png`.
- Unverified: live GitHub Pages rebuild for Part B; physical Android/Safari.

## 2026-12-16 (map really organized, piece 31 part A)

Backup branch `backup/pre-map3-2026-12-16` at `40520285`. Part A commit on
`main`.

- Walks: all straight and evenly spaced; pond walk to south shore; pondside
  stones straight east to jetty stand; sandbox walk centred on its plot;
  house/studio/journal walks start on street paving and meet straight door
  paths; no rotated stones or zigzag plot flags.
- Plots: non-overlapping bounds, notice-board plot, quiet ground pads for park
  plots, street plot grounds matching bounds.
- Squared layout: greenhouse, workbench, park board, park bench, water seat,
  fireside bench, fire pit, jetty, footbridge and stream squared; jetty over
  water with skiff in water; workbench crates/boards/ladder in one row; garden
  pots/can in one row; park board/lamp/bench in one row; reeds in one
  north-shore row; tools, notices, laundry and door details squared.
- Camera: internal `above` plan view; greenhouse, parkboard, jetty and bench
  views reframed; controls and modes unchanged.
- Check 268 added. `npx tsc --noEmit` 0, `npm test` **268/268**, `npm run build`
  0. Local built page opened at 390 x 844; shots
  `docs/shots/map3-a-*-390.png` (above and every view).
- Unverified: live GitHub Pages rebuild for Part A; physical Android/Safari.

## 2026-12-16 (broken live state, save race, menus and yard, piece 30)

Backup branch `backup/pre-live-fix-2026-12-16` at `7578d906`. State repaired on
`main` at `67a0cf08`; code landed at `f2f24f6c`; workflow guards at `06309100`
and `1f87d3cb`. Live page rebuilt by hand (`page.yml`) and serves
`index-C44wDH1-.js`.

- Root cause: live `state/creature.json` had nested conflict markers around
  line 721 (`house.garden[0]`); page fell back to empty day 1. Concurrent
  `void publishNow` calls in `scripts/tick.ts` ran overlapping git save steps,
  workflows did not validate state, and the REST fallback could overwrite a
  changed remote.
- State repaired (`state/creature.json` at `67a0cf08`): 12 conflicts resolved
  to newest values, markers and duplicate keys checked, real history preserved
  (`chat 80`, `made 40`, `journal 24`, newest garden
  `2026-12-16T09:31:51.401Z`). Tick resumed valid (`day 10`, `chat 80`,
  `made 40`, `answers 98`).
- Save race (`scripts/mind/save.ts`, `scripts/tick.ts`,
  `scripts/check-state.mjs`, workflows): marker/JSON validator, atomic
  validate-before-write, single-writer `SaveQueue`, clean pull/rebase retry and
  conflict restore, base-sha-guarded REST fallback; tick and talk check state
  before saving.
- Menus (`index.html`, `src/enclosure.ts`, `src/zoo.css`): inner-life headings
  are real buttons with `aria-expanded` / `aria-controls`, open/close on tap,
  empty lists show `nothing yet`; tabs, topics, Show more and toggles checked
  live at 390 wide.
- Yard (`shared/layout.ts`, `shared/yard.ts`, `shared/zoo.ts`, `src/details.ts`,
  `src/yard.ts`, `src/landmarks.ts`): park/lake lamps, signpost, short lamp,
  lantern and watering can on plots and off walks/board/barrel; five reed clumps
  on the shore outside water and clear of jetty/stones/footbridge; third bird
  on the park lamp cap; workbench crates/boards/ladder squared up without
  overlap and tool board facing its camera.
- Checks 262-267 added for validator, refusal, concurrent saves, changed-remote
  conflict, menus and yard geometry. Total **267/267**; `npx tsc --noEmit` 0;
  `npm run build` 0. Live: `day 10 · 07:49:49`, all 4 tabs, all 10 topics,
  Show more 3 -> 6, all 4 inner toggles open/close. Shots:
  `docs/shots/live-mind-open-390.png` and `docs/shots/live-yard-*-390.png`.
- Unverified: physical Android/Safari; no live induced three-way save
  collision; raw GitHub cache can show an older tick.

## 2026-12-16 (giraffe order and honest unknown order, piece 29)

Backup branch `backup/pre-giraffe-fix-2026-12-16` at `7b388660` (live `main`
before this piece). Code landed on `main` at `1ffe051b` through the crit patch
runner; docs and shots follow in the docs landing commit. Live page rebuilt
(`index-BoNf51mC.js`).

- Root cause: the reply kept only the first `done` line (walk) and dropped the
  paint; a stored paint intent could lack the walk step; the loop collapsed
  `obey` into one walk plan act; `state.activity` was overwritten by
  `intent.doing`; `giraffe` was absent from subject keys and looks; "clean the
  whole map" fell into the generic place-list refusal.
- Giraffe (`shared/subjects.ts`, `looks.ts`, `reads.ts`): new core subject,
  crayon look (long neck, four legs, spots, head, ears, horns, tail) and reader;
  live drawing reads `giraffe` with 26 shapes; ask title is unique.
- Walk before act, reply after (`scripts/mind/intent.ts`, `act.ts`, `loop.ts`):
  paint `doing` names the subject; legacy paint intent gets the studio walk
  step; `obey` records walk trace and walk decision (`changes.place=studio`)
  before the act trace, builds the reply from real step results, never invents
  a walk on failure, reports `fromAct.activity` / `walkedTo`, leaves
  `standing in <place>` on a failed act, and exports `orderActsOf` for separate
  walk and act page legs summing to block seconds; loop prefers reported
  activity.
- Honest unknown order (`scripts/mind/work.ts`, `shared/answers.ts`): no early
  command refusal; whole-map cleanup gets one reply offering pick up the
  litter, tidy the yard, or smooth the sand, with no fake act or success.
- Checks 258-261: far place order walks before act; reply cannot name unsupported
  place/act; asked giraffe is painted subject and reads as giraffe; unknown
  order is honest and does nothing fake. Total **261/261**; `npx tsc --noEmit`
  0; `npm run build` 0.
- Live proof at 390 x 844: live order from the greenhouse at 09:12:33 UTC walked
  `walk -> studio` then `paint -> studio` and replied `I walked to the art studio
  and painted a giraffe. I am still at the art studio.`; painting `from low down
  a giraffe`, subject `giraffe`, judge reads yes (verdict mixed: head looks like
  a cat). Shots: `docs/shots/giraffe-live-answer-390.png`,
  `docs/shots/giraffe-state-390.png`, `docs/shots/giraffe-picture-390.png`
  (picture shot over a local route fixture of live state; no fixture written to
  state or live).
- Unverified: physical Android touch and the raw.githubusercontent cache for the
  newest painting at screenshot time; the live page now points at the rebuilt
  bundle but the picture shot used the live state fixture.

## 2026-12-16 (house-sized sandbox, piece 28)

Backup branch `backup/pre-sandbox-2026-12-16` at `4abbb57a` (live `main`
before this piece). Code, shots and docs are gated locally; landing commit and
live rebuild are recorded in the final piece 28 report (the crit patch runner
owns the push).

- Sandbox state (`shared/sandbox.ts`, `shared/types.ts`, `shared/world.ts`):
  `SANDBOX` plot/box constants; `BUCKET_SPOTS`, `BARROW_SPOTS`, `DIG_SPOTS`,
  `PILE_SPOTS`, `BUCKET_HOME`, `BARROW_HOME`, `onSand`; `defaultSandbox`,
  `sandboxOf`, `sandboxCopy`, `sandboxLine`, `sandboxSignature`, `runSandboxAct`.
  Five acts: `bucket` (fill/carry then tip, moves on the edge, makes/deepens a
  hole or grows a mound), `digsand` (real hole), `pilesand` (real mound),
  `pushbarrow` (moves barrow and newest mound to a plot spot, loads it),
  `smoothsand` (clears only holes and mounds, keeps tools/statue/yard). Every
  hole, mound, bucket and barrow has `day`, `date`, `at`; every act logs `act`,
  `day`, `at`, `from`/`to` and ids. `state.sandbox` is mirrored to
  `state.world.sandbox` by `syncWorld`.
- Plot and walk (`shared/layout.ts`, `shared/yard.ts`, `shared/zoo.ts`): sandbox
  plot bounds, new `sandbox` walk from the main walk to the plot edge, wheelbarrow
  home on the sandbox plot, bucket as a real yard thing, sandbox stand point at
  `(13.55, 9.55)`, statue on the plot at `SANDBOX.statue`. Walking rule unchanged
  (real reason, never same place twice running, tired cap).
- Acts (`scripts/mind/manifest.ts`, `act.ts`, `rhythm.ts`, `day.ts`, `kinds.ts`,
  `feelings.ts`, `loop.ts`): five sandbox jobs with their own labels/lines and
  `needsParam: false`; `smoothsand` refused when flat; act handler only at the
  sandbox; acts counted as making/real work and added to `PLAIN_MOVES` and
  `WORK_FIRST.sandbox`; same act cap and no-same-place rule; no extra model
  call. `scripts/signals.ts` live card includes `sandbox`; `src/mind-view.ts`
  pulses on `sandboxSignature`.
- Drawing (`src/sandbox.ts`, `src/yard.ts`, `src/enclosure.ts`): real plot
  ground, timber edge with path gap, planked wooden box with posts/caps/seams,
  sand surface as `ShapeGeometry` with real cut holes, hole walls/bottom/rim,
  dome mounds, sand grains, bucket on the edge with load; wheelbarrow moved to
  the plot with wheel, hub, handles, legs, rails and load; `yard.setSandbox`
  moves bucket and barrow from state. What he made, top line format, chat,
  camera, his mind topics and what he asks for tab were not changed.
- Checks: 253 plot/walk route; 254 digging adds real hole; 255 reload keeps
  holes/mounds/barrow; 256 smoothing clears only his holes/mounds; 257 bucket
  and barrow move and moves are recorded. Total **257/257**; `npx tsc --noEmit`
  0; `npm run build` 0.
- Shots at 390 x 844: `docs/shots/sandbox-plot-390.png`,
  `sandbox-hole-pile-390.png`, `sandbox-smoothed-390.png` (local route fixtures
  from live state; no fixture written to state or live).
- Unverified: physical Android touch, and the first live sandbox acts after
  deploy (live state had no `sandbox` record at read back; the page draws the
  default clean plot until the worker writes one).

## 2026-12-16 (what he asks for, piece 27)

Backup branch `backup/pre-requests-2026-12-16` at `fa4fea8e` (live `main`
before this piece). Code, shots and docs are gated locally; landing commit and
live rebuild are recorded in the final piece 27 report (the crit patch runner
owns the push).

- Real asks (`shared/asks.ts`, `shared/types.ts`): `plainAsk` is the chat's one
  plain question rule (one sentence, ends `?`, <=20 words, question-word start,
  no riddle/meaning/paragraph/`ask the person one thing`); `askAbout` tags four
  plain subjects; `recordAsk` writes `state.hisAsks` + `state.ask`; `askRows`
  merges saved asks, chat ask lines, `state.ask` and answers already in chat,
  closes once from any non-empty answer, ignores empty answers, dedupes, and
  orders open then closed newest first; `answerOpenAsk` + `reconcileAsks` fix
  stale open asks from state without a second row. No model or network call.
- Ask flow (`scripts/mind/act.ts`, `manifest.ts`, `decide.ts`, `signals.ts`):
  ask action keeps his exact words and writes history; manifest offer mentions
  new activity / code change / better talk / world thing; open-ask check and
  cooldown read `askRows`; `isOpenQuestion` delegates to `plainAsk` so the
  existing one retry is kept; signals answer closes one saved ask once, updates
  chat and `state.ask`, empty answer leaves it open; live card/pulse include
  `hisAsks` answer changes.
- Tab (`index.html`, `src/enclosure.ts`, `src/zoo.css`): same panel; hint says
  open first newest first, answered under closed with answer/day; empty line
  `he has not asked for anything yet`; plain `open`/`closed` group headings;
  rows show `OPEN`/`ANSWERED`, his ask, asked day + subject, and for answered
  `Corbin said: <answer>` + answered day; 3 rows at a time, `Show more` +3,
  reset to 3 on tab open; sheet height 422 at 390 x 844. Chat form sends kind
  `answer` while an open ask waits, else kind `ask`; chat markup untouched, as
  are what he made, top line, camera and his mind topics. No votes/forms/scores.
- Live check at 390 x 844: live state had no `hisAsks` and one stale 2026-12-13
  `state.ask` ignored (not real); tab showed the honest empty line, 0 rows,
  height 422, scrollTop 0. Local built-page fixture with 5 asks: 3 rows + Show
  more; tap -> 5 and hidden; tab away/back -> 3 and shown again; height 422.
  With an open ask, chat submit posted kind `answer` for Corbin's words.
- Checks: 247 only real asks + empty line; 248 one-sentence + chat retry;
  249 open before closed/newest first/day and subject tags; 250 answered shows
  answer/day and stays closed; 251 empty answer closes nothing; 252 answered in
  chat fixed from state once + Show more/no voting. Total **252/252**; `npx tsc
  --noEmit` 0; `npm run build` 0.
- Shots at 390 x 844: `docs/shots/asks-open-390.png`,
  `asks-closed-390.png`, `asks-empty-live-390.png`. Open/closed shots used local
  browser route fixtures because the live list was empty; no fixture row was
  written to state or live.
- Unverified: physical Android touch, and the next real ask answered in the live
  production page (no live ask existed at read back).

## 2026-12-16 (thought topics in his mind, piece 26)

Backup branch `backup/pre-thought-topics-2026-12-16` at `1fa5f877`. Code, shots
and docs are gated locally; landing commit and live rebuild are recorded in the
final piece 26 report (the crit patch runner owns the push).

- Grouping (`shared/thought-topics.ts`): pure code, no model/network, no fixed
topic label list. Topic = `the <word>` from words he used after `the`/`a`/`an`
in at least 2 real thoughts. Each thought joins the candidate word from its
text with the highest count across thoughts; ties use the real place of the
nearest successful decision within 15 min, then first mention, then name. Sort
by count desc, count ties newer latest thought above; thoughts inside a topic
newest first. Named topics need 2+ thoughts, cap 12; overflow and unmatched go
to `other things` last.
- Mind tab (`index.html`, `src/enclosure.ts`, `src/zoo.css`): reads
`hisList(s, 10000)` real thoughts so actions cannot crowd thoughts out; topic
list at top above `#mindExtras`; plain count next to each topic; topic row opens
a sticky-bar view with `all topics`, title, 3 newest thoughts and `Show more`
adding 3 at a time (hidden when all shown); returning to `his mind` resets to
the topic list at scrollTop 0. No vote/heart/score controls. Fixed sheet 50%,
drag guards, real tabs, what he made, top line, chat and camera untouched.
- Live build check at 390 x 844 (63 real thoughts): 11 rows; `the house` 18,
`the water` 8, `the porch` 3, seven 2s, `other things` 20 last. House opened 3
thoughts then 6 on one Show more; fallback taps 3,6,9,12,15,18,20 then button
hidden; keyboard ArrowRight/ArrowLeft switches tabs; drag 422->302 px, 0 text
mutations during drag, 0.61 ms/frame average handler+layout (p95 0.8, max 1.3),
rest 422 px.
- Checks: 242 sort order, 243 stable reload + real place tie-break, 244
fallback + cap + own words, 245 no-vote rule, 246 mind tab topics + Show more.
Total **246/246**; `npx tsc --noEmit` 0; `npm run build` 0.
- Shots at 390 x 844: `docs/shots/thought-topics-list-390.png`,
`thought-topic-open-390.png`, `thought-topic-more-390.png`.
- Unverified: physical Android touch, real phone scroll feel and frame rate.
Grouping is deterministic for a given file; live state changes can shift counts
and a multi-topic thought's chosen topic on a later reload. Fallback is pinned
last even if its count is bigger than the top named topic. Topic names are
single words with `the`; single-thought topics stay in `other things`.

## 2026-12-16 (phone UI fixes: pure thoughts, Show more, steady sheet, real tabs, piece 25)

Backup branch `backup/pre-ui-quick-2026-12-16` at `f65084df`. Code, shots and
docs are gated locally; landing commit and live rebuild are recorded in the
final piece 25 report (the crit patch runner owns the push).

- Mind tab (`index.html`, `src/enclosure.ts`): heading `his thoughts`; only
  thoughts listed, newest at top; no actions feed in the list; current action
  stays on `#line` at the top of the sheet. Check 238.
- What he made (`index.html`, `src/enclosure.ts`): `#showAll` removed; `#showMore`
  `Show more`; starts with 3 newest rows, adds 3 per tap, appends without
  redrawing old rows, hides at 40. Check 239.
- Bottom sheet (`src/enclosure.ts`, `src/zoo.css`): fixed open height 50% of
  view (422 px at 390 x 844, closed bar 86 px), no saved variable fraction; drag
  clamps barH to restHeight, no open-class toggle mid-drag, text paints paused
  during drag, CSS keeps body laid out and disables cams transition while
  dragging. Measured drag: handler 1.27 ms/frame mean (p95 2.1, max 7.1), page
  frame script cost 6.39 ms during drag, 0 px height deviation, 0 text
  mutations, rest 422 px. Check 240; old check 187 updated.
- Tabs (`index.html`, `src/enclosure.ts`): real tab/tabpanel ARIA, roving
  tabIndex, Arrow/Home/End keys, scrollTop 0 on switch; names unchanged. Check
  241. Live check: one open pane at a time, every tab scrollTop 0, height 422.
- Camera: FREE ROAM and LOCK ON unchanged; checks 209 and 230 pass. LOCK yaw 0.2,
  pitch 0.18, dist 11, target y 1.0 frames whole body and garden bed.
- Shots: `docs/shots/ui-quick-sheet-closed-390.png`,
  `ui-quick-mind-390.png`, `ui-quick-made-390.png` (all 390 x 844).
- Gates: `npx tsc --noEmit` 0, `npm test` 241/241, `npm run build` 0.
- Unverified: physical Android touch drag and phone frame rate; cloud headless
  browser rAF was ~90 ms because of software WebGL (handler and script costs are
  the meaningful numbers). Risk: live poll arriving mid-drag is painted at
  release; tab switch always resets to the newest line.

## 2026-12-16 (clean map pass 2, real bridge, two cameras, no house growing, real garden, piece 24)

Backup branch `backup/pre-map2-2026-12-16` at `3e5ed938`. Code and docs are
ready and gated locally; the landing commit on `main` is recorded in the final
piece 24 report (the crit patch runner owns the push).

- Map pass 2: removed 70 random grass tufts, loose yard reeds, garden tool rack,
  post box, extra stepping stones, duplicate plot door pot and all 3 house
  potted plants; reduced loose reeds/pots, garden pots to 2 and greenhouse
  seedlings to 2; lake lamp moved to (5.0,10.9). Before/after 390x844 shots
  `docs/shots/map2-before-390.png` and `map2-after-390.png`. Check 231.
- Bridge: footbridge at (7.0,9.0), face -3.4416; stream from pond edge to
  (9.77,9.86), two stone abutments, raised deck at y .52, south landing
  (7.55,7.45), forced bridge crossing in `src/paths.ts`. Shot
  `docs/shots/map2-bridge-390.png`; check 234 walks it.
- Cameras: exactly FREE ROAM and LOCK ON in page/code/tests; OVERVIEW gone.
  LOCK yaw 0.2, pitch 0.18, dist 11, target y 1.0. Checks 209, 230.
- House: no plant/water/pick/tend/prune/potmove offers or accepts at house;
  pot lives at greenhouse, garden build at garden; legacy house pot wishes
  normalise to greenhouse; house plant props removed. Check 232.
- Garden: `shared/world.ts` records plant/what/when, stage (`bedStageKey`),
  tend count/time/boost, water, stall, pick, harvests `{what,at,bed,grown}` and
  persists via `syncWorld`. Stage durations: seeded 1 wet hour, sprout 2, grown
  3, ripe at 6 wet hours and holds; tend = 0.5 h boost, 1 h cooldown; dry >34 h
  stalls, >96 h loses growth. `src/yard.ts` draws four stage groups
  (`stageGroupsFor`/`setBeds`). Check 233; 390x844 shots seeded/sprout/grown/
  ripe/picked are in `docs/shots/`.
- Crayon tail: fire pit is a ringed fire with crossed logs and rounded flames
  (no tent triangles); new wheelbarrow and statue recipes/looks with mappings.
  Checks 235-237; renders `docs/shots/map2-art-*-390.png` (390x292) viewed.
- Gates: `npx tsc --noEmit` 0, `npm test` 237/237, `npm run build` 0.
- Unverified: real multi-hour growth in the live production tick (proved by
  clock advance in check 233 and advanced saved-state page shots); the three
  new art pictures have not yet been through the live vision judge; live walk
  across the bridge is proved by the simulated walker check 234, not by a
  production tick trace.

## 2026-12-16 (real art: pictures read on their own, piece 23)

Backup branch `backup/pre-art-real-2026-12-16` at `68befe7c`. Final art
commit `2a0ec215` on `origin/main`, after `f729a352` and `1d38fc78`.

- Renderer (`shared/crayon.ts`, `shared/raster.ts` new, `shared/looks.ts` new,
  `shared/subjects.ts`, `shared/types.ts`, `shared/reads.ts`, `shared/soul.ts`,
  `shared/zoo.ts`): semantic per-shape colours with fill+edge order, no outlined
  frame, fixed line width, no shadow blobs; readable recipes for tree, house,
  pond/reeds, bridge, bird, dog/cat/duck/rabbit, buried seed in wet soil, one
  boulder stone, pot, fire, sea and high cloud; night frames dark iron sky and
  paper moon; bush corner detail replaces cloud ovals; yard aliases; generic
  unknown stays simple. The shared rasterizer is used by PNG, judge and tests.
- Judge/act/tick (`scripts/mind/art.ts`, `act.ts`, `judge.ts`, `judge-facts.ts`,
  `judge-prompt.ts`, `scripts/tick.ts`): judge sees the real canvas, answers
  `reads` yes/partly/no, must give what is weak and one next fix, never calls a
  failing picture good; obsolete drawing rules removed from the vision prompt;
  `reads` and `simple` stored on painting notes and tick logs.
- Tests (`scripts/test-s.ts`): checks 215-229 (15 new, total 229/229) render a
  real 390-wide canvas and assert structure, not one golden image. `npx tsc
  --noEmit` 0, `npm run build` 0.
- Proof (`docs/RESULTS.md`, `docs/shots/art-real-*-390.png`): 8 live paintings
  after the change with his own subject and source shelf, canvas description,
  honest reads yes/partly/no; 390-wide live-page screenshots of five; verbatim
  judge notes on tree and fire pit; pre-change `the big tree` vs post-change
  `from low down the big` improvement.
- Open risks: composite shelf phrases only get the nearest core shape (door pot,
  water band task, statue, fire pit partly/no); fire recipe reads as tents;
  generic wheelbarrow simple and judge says no; corner detail colours can remap
  to dark/paper and leave a lollipop-like stick or smudges the judge flags;
  only 15 live post-change paintings sampled.

## 2026-12-16 (organised yard map, real stations and a true tidy, piece 22)

Backup branch `backup/pre-map-organized-2026-12-16` at
`d847ffb4f0107bcfee2fdfda3a670d547f39725a`. Deployed code `90af9d26`
(organised yard, stations, true tidy) and `ef30cec3` (organic command steps,
porch seat, journal line). Docs commit is the separate docs push.

- Map (`shared/layout.ts` new, `src/yard.ts`, `src/details.ts`,
  `src/landmarks.ts`, `src/camera.ts`, `src/paths.ts`, `shared/zoo.ts`,
  `shared/yard.ts`): one main walk street -> house/studio/journal ->
  greenhouse/garden -> pond/park at z=0 with greenhouse/pond branches; each
  building has its own plot with grass margin; props grouped with their
  building via `PROP_HOMES`; loose stones/fence post adds removed from things
  and moves; laundry moved behind the house; greenhouse dirt trays local to
  the tray (`y=0.07`, shoots `0.17`); no prop drag handlers. Camera final:
  overview `(-28.88,41.86,0.2)` -> `(-3.4,1.0,0.2)`, lock `yaw -1.8 pitch .5
  dist 15`, named views for studio/journal/garden/greenhouse/porch/parkbench
  fit 390 x 844 with margin.
- Stations (`scripts/mind/*`, `shared/rooms.ts`, `shared/places.ts`,
  `shared/answers.ts`, `shared/landmarks.ts`): `SPOTS` path (1.4,1.1), park
  (-10.2,3.4); real `porch` and `parkbench` places and seats `PORCH_CHAIR` /
  `PARK_BENCH_PARK`; easel paint, desk write, porch sit/rest, park bench
  sit/ponder, garden/greenhouse plant/water/pick; two-step obey executes walk
  and work in order; `fixIntent` corrects a model step place (garden plant,
  etc.), `localIntent` uses the destination place for two-step work; non-empty
  journal line fallback; trace records place/room/station/chair/bench/sitting
  and the house+porch sit records `place: porch`, `station: the porch chair`,
  `room: null`, `indoors: false`.
- Truth (`shared/tidy.ts`, `scripts/tick.ts`, `shared/answers.ts`):
  `syncTidyWithYard` counts old `state/yard.json` changes as legacy clutter;
  clean is false while legacy > 0; `picklegacy` real act clears the yard
  changes; tick auto-starts `picklegacy` when legacy exists; clean/dirty
  answers name the old pieces; zero-junk "yard is a mess" reply says he
  walked/looked, real counts, path swept, leaves garden bed, clears anything
  out of place.
- Live proof: tick auto picklegacy cleared 70 old changes (job started
  02:44:19.250Z, done 02:44:20.027Z, 1 act) and `state/yard.json` changes 0;
  live chat at 03:07:52Z "the yard is a mess" replied at 03:07:55Z with
  walked/looked, 0 sticks/stones/weeds, no old clutter, path swept, garden bed
  left, will clear anything out of place. Live commands on origin/main:
  studio paint ask 02:50:46Z -> obey 02:50:48.113Z place studio station the
  easel, painting made; journal write ask 02:51:47Z -> obey 02:51:53.397Z
  place journal station the desk, journal line stored; porch re-run ask
  03:17:23Z -> obey 03:17:27.236Z place porch station the porch chair sitting
  true room null; park bench ask 02:52:55Z -> obey 02:52:58.098Z place
  parkbench station the park bench sitting true; garden pick ask 03:25:13Z ->
  obey 03:25:15.969Z place garden station the garden bed, picked clay pot and
  left the bean row bare; the tick then planted clay pot in the bean row at
  03:25:17.855Z (action plant, place garden, station garden bed); plant
  command re-run 03:26:27Z had fixed steps walk garden/plant garden, replied
  "I walked to the garden bed" at 03:26:30.339Z and honestly said both rows
  were planted. Full exact lines in `docs/RESULTS.md`.
- Screenshots at 390 x 844 viewed (`docs/shots/p22-before-overview.png`,
  `p22-overview.png`, `p22-free-roam.png`, `p22-lock-house.png`,
  `p22-studio.png`, `p22-journal.png`, `p22-porch.png`, `p22-parkbench.png`,
  `p22-garden.png`, `p22-greenhouse.png`); descriptions in `docs/RESULTS.md`.
- Checks 208-214 added; **214 of 214** pass; `npx tsc --noEmit` 0; `npm run
  build` OK. Not checked on a physical phone or Safari. Minor background
  building slivers at the edge of the studio/journal named views; overview and
  lock-on fit clean. Next: no open code work for piece 22 once the docs
  commit lands; keep watching the live loop and the map in a browser session.

## 2026-12-16 (his inner life from real state, piece 21)

Backup branch `backup/pre-inner-life-2026-12-16` at
`d534f0286a47d1c5b95dc32c68e082b388778699` (created before the change).
Deployed code: `9c0e43e3` (inner life), `a5f7b813` (clean word cuts),
`af3ed326` (dream pull to studio + insight spacing), `48502db2` (fresh answer
words / clean cuts), `e4d9f1e6` (recover missed soul writes and keep answers).

- Pure book `shared/inner-life.ts`: insights need >=3 distinct real events, max
  6 alive, 7th replaces weakest with `replacedAt`/`replacedBy`; dreams need a
  real source kind `like|want|wish`, max 3 open, done keeps `doneAt`; aspirations
  need >=21 real days since earliest real material, >=3 likes, >=10 actions, max
  2 active, change keeps old with date and why; answers need >=1 alive insight,
  >=1 dream, >=3 likes, >=1 made; all past answers kept dated; placeholders and
  empty words refused; copies of an insight refused as answers.
- Storage/sync: `soul.memory.innerLife`; state mirrors `insights`, `dreams`,
  `aspirations`, `answers` newest first. `scripts/mind/inner-sync.ts` mirrors,
  records trace events, closes done dreams, and `recoverInnerFromState` keeps
  any earlier answer/entry still in the state mirror if a soul write was missed.
- Action links: `scripts/mind/inner-pull.ts` (`pullWithDream`,
  `steerWithAspiration`, `applyInsightThought`); loop records `insight`,
  `thought`, `dream`, `pull`, `aspiration` in decision changes and trace.
  Insights affect thought with spacing (not every act); dream `easel`/`canvas`
  maps to the art studio. Model refresh in `scripts/mind/inner-life.ts` runs
  after the journal in `scripts/tick.ts`; observe/decide carry current inner
  life. Mind tab `#innerBlock` in `index.html` + `innerDom` in
  `src/enclosure.ts` + plain styles in `src/zoo.css`; interests, screen, rooms
  and "what he made" untouched. No new panels, no bars/stars/scores.
- Live proof at `origin/main` state snapshot `b1dbceac` (2026-12-16T00:52:59Z):
  insight dated 00:20:33.295Z from 3 real wonders (clay pot, tree by the pond,
  flat stone path); dream dated 00:20:33.295Z with real `like` source at
  00:06:45.941Z; five dated answers kept (`00:20`, `00:28`, `00:34`, `00:39`,
  current `00:44:59.453Z`). Real link: `00:35:16.624Z` walk to studio carried
  the dream (`pull: walk`, `dream: ...`) and the insight as thought, recorded
  in decision changes and trace. A later walk in the studio did not close the
  paint dream. Full lines in `docs/RESULTS.md`.
- Aspiration stays empty by rule: earliest real material
  `2026-12-12T12:05:20.638Z`, 21-day gate opens `2027-01-02T12:05:20.638Z`
  (17.47 days missing at proof time; likes 16 / actions 120 already exceed the
  other minimums).
- Part 0: mind-tab interests at 390 x 844 viewed in
  `docs/shots/mind-tab-piece20-390.png`: `the greenhouse`, `the fire pit`, exact
  words, newest first, nothing clipped, no bars/stars; no fix needed.
- Live mind tab at 390 x 844 viewed: `docs/shots/mind-tab-piece21-live-390-a.png`
  (interests, insight, dream, empty aspirations heading, current answer),
  `-b.png` and `-c.png` (all five dated answers, newest first).
- Checks 200-207 added; **207 of 207** pass; `npx tsc --noEmit` exit 0;
  `npm run build` OK. Note: a soul-write/push race dropped the 00:28 answer
  once; it was restored from real state history and the recovery guard + check
  207 added. Not checked on a physical phone or Safari; the screenshots used
  the live `origin/main` state routed into the local dev page because
  raw.githubusercontent serves cached files.

## 2026-12-15 (his own interests from his real likes, piece 20)

Backup branch `backup/pre-interests-2026-12-15` at
`994b8bdca073a9370e9c9d45659d3bf6c1155e9d`. Deployed in `1bc4698e`
(`mind: real likes form his own interests`) and `76b733cf`
(`mind: an interest pulls the walk it can carry`).

- `shared/interests.ts` is the pure interest book: `addRealLike`,
  `syncSoulInterests`, `fadeBook`, `currentInterests`, `mentionInterests`,
  `verifyLikedRecord`, `verifyJudgeLike`, `namedThingIn`, `interestTraceOf`.
  Real likes only: explicit liked choices, judge likes checked against block
  facts, and legacy LIKE shelf entries matched to known yard names. Three
  likes of the same thing form one interest; two do not; placeholder or empty
  words are refused. Each interest keeps exact words, like count, first/last
  like dates, last-seen time and like words, under `soul.memory.interests`.
- Rules: cap 6, a 7th drops fewest real likes then oldest last-seen; fade after
  14 days with no real like or mention; a faded interest returns only on 3 new
  likes and starts clean with only the new likes; no score number or rank.
- Pull: `scripts/mind/pull.ts` (`pullWithInterest`, `pullRecordOf`) lets a
  current interest pull walk/look/wonder/paint when the chosen act can carry
  it and there was no pull in the last 4 trace lines. The loop records
  `interest` and `pull` in decision changes and the trace line; tick syncs
  interests at block start and after judgement.
- Mind tab: `interestsDom` in `src/enclosure.ts` renders `#interestBlock` /
  `#interestList` inside the existing `#thoughtSheet`, newest first, exact
  words only, hidden when empty; plain list styles in `src/zoo.css`. No new
  panels, no meters/bars/stars, "what he made" untouched.
- Live proof: two interests formed at `23:51:31.593Z` from real LIKE shelf
  entries: `the greenhouse` (5 likes) and `the fire pit` (3 likes). Real pulls
  followed: `23:51:50.054Z` walk to greenhouse (`interest: the greenhouse`,
  `pull: walk`), `23:52:27.644Z` wonder the greenhouse, `23:52:51.647Z`
  wonder the fire pit, `23:53:23.785Z` wonder the fire pit. Exact lines in
  `docs/RESULTS.md`.
- Checks 193-199 added: total 199 of 199 pass; `npx tsc --noEmit` exit 0;
  `npm run build` OK. UI markup/styles are in the build; live screen was not
  visually reviewed in this pass.

## 2026-12-15 (phone map sheet and open rooms with benches, piece 19)

Backup branch `backup/pre-phone-rooms-2026-12-15` at `1a6ef021`. Deployed in
`309e981` (`ui: phone map sheet and open rooms with benches`).

- `shared/rooms.ts` is the single map for `studio`, `journal` and `house`
  rooms: wall bounds, one doorway each, floor/sit heights, stand points,
  benches (`PARK_BENCH`, `STREET_BENCH`, `benchFor`) and wall tests
  (`roomAt`, `roomInside`, `roomOfPlace`, `roomNameOf`, `floorAt`,
  `roomStandFor`, `roomWallBlocked`, `inDoorway`). `SPOTS` now point at the
  real interior stand points for studio/journal/house and street bench.
- Screen: whole-screen map stage; closed bottom bar only grab handle + four
  tabs in one row (chat, his mind, what he asks for, what he made); click/drag
  opens sheet, default 50svh, drag range 42%-78%, pull below 27% closes; state
  saved at `rivet.sheet.v1`; chat input sticky in sheet above the bottom bar;
  cams sit above sheet via `--panel-h`; top line wraps; "what he made" section
  content untouched.
- Map: street fronts are open-top low-wall rooms with open doors and real
  easel/desk/stool inside; house walls fade when inside; props/pots/crates/
  stones/benches/fence posts/signpost/ladders were grouped and aligned to
  paths/buildings; `src/camera.ts` has a `bench` named view for 390x844 proof.
- Mind: `state.room`, `state.indoors`, `state.sitting` (chair, place, at,
  pondering); paint records room/station/indoors; write/page record
  journaling place/desk/indoors and pose sit; walk into a room records room,
  station, via door, entered, indoors; sit/ponder record chair/bench and change
  thought; trace carries room/station/via/chair/bench/thought/pondered/sitting.
- Live proof from the real ticking loop: trace window 23:05:00.060 ->
  23:13:39.985 UTC, 124 entries, with studio walk, journal walk, write, paint
  at easel, sit on park bench with changed thought, ponder while sitting with
  second changed thought, and house walk by door. New checks 186-192; total
  192 of 192 pass; tsc 0; build OK. Screenshots a-e at 390x844 viewed.

## 2026-12-15 (painting subjects come from his inner life, piece 18)

Backup branch `backup/pre-paint-subjects-2026-12-15` at `7e768201`. New
`shared/painting.ts` (`chooseSubject`, `readPaintSource`, `subjectHints`,
`paintTraceLine`, `subjectInWorld`) picks every painting's subject before the
paint from his current and recent thoughts, wonders shelf, LIKE and LEARNED
shelves with why, WANT shelf and asks, moods/five feelings, Corbin's words that
stuck, and earlier paintings judged good/bad; the yard map is only a last
resort. Each painting stores a real `source` record in his own words (shelf,
words, why, imagined, subject, look, mood, feeling) and the trace carries
`subject`, `source` and `imagined`. If the last three paintings came from the
same shelf or reused a subject, the chooser blocks that shelf/subject and picks
another. Subjects not in the world state are allowed, marked `imagined: true`,
and drawn through `shared/subjects.ts` imagined looks/notes; generic paint asks
leave the subject to the easel while explicit named subjects still behave as
before. The judge now returns a concrete `wrong` list (stored as `fixes` on the
painting note, soul note, and next prompt) and the next painting records which
fix rule it followed. Gallery tidy and title checks honour chosen/imagined
subjects; the "what he made" section and all panels/meters are untouched.

Live proof (see `docs/RESULTS.md` piece 18): 7 real ticking-loop paintings
across 4 source shelves (wonder, like, thought, learned), 4 imagined subjects
(including the water-band/soil/orange-edge things not in the yard), each with
a judge verdict and 5 named fixes; every later painting followed the previous
fix (`three colours`) with the measured before/after kept. Live trace window
21:40:02.244 -> 22:09:19.931 UTC (29.29 min, 400 entries, 124 walks 31.0 %,
22 places, 6 paint subject trace lines). Checks 181-185 added for real source
record, no three same shelf/subject, imagined flag, non-world subject painted,
and judge still running on imagined painting. All 185 checks pass, `tsc` 0,
`npm run build` OK. The live loop exposed an eyes-model 45 s timeout (notes had
stopped since 14:03); `aeb8cd5` disables vision thinking and adds fallback, and
`df2ce5c` persists fixes; notes resumed 21:39 UTC. Unverified: no visual/browser
review of the new painting PNGs and no phone test; the judge was strict and
marked all 7 live pictures `failed` (5 concrete fixes each), so art quality is
still work in progress; keep watching judge latency/fallback on the live loop.

## 2026-12-15 (real chat from real state, piece 17)

Backup branch `backup/pre-chat-real-2026-12-15` at `3fd11ad8`. Stage code
`1fd3a42` added `shared/places.ts` and wrote `world.places` (22) and
`world.objects` (41) from `SPOTS`/`THINGS`. Chat now reads the real place,
activity, tidy counts/job, day/time, thought, latest painting, latest made
thing and open request. The place list is built from state, has no fence and
names every new place. Commands match real place labels/aliases (`streetbench`,
`seat` for park bench, `journal`, `studio`, `workbench`, ...), walk there and
say the real label; unknown places are refused and name the real places.
Opinions answer as an opinion tied to the real tidy state; questions answer
with real numbers/names; reply openings vary so no two consecutive openings
match. Checks 176-180 added; all 180 pass, `tsc` 0, build OK.

Live proof: 15 chat sends from the live loop captured with exact replies (see
`docs/RESULTS.md` piece 17), including opinion, exact street-bench commands,
park-bench-and-think, art studio, journaling place, where, painting, sticks,
made today, spend, meaning, hello, and unknown-place refusal. The unknown-place
send exposed a repeat loop (the `couldnot` request stayed work); `894d373` fixed
`workOf` and check 177 now asserts the refused request is not work; `aa9d691`
cleaned the flooded state. Clean 20.29-minute tick window after the fix
(20:23:36.468 -> 20:43:54.043 UTC): 162 trace entries (155 natural acts, 7
chat obey), 41 walks (26.5 %), 21 places, 12 chat sends with replies captured
live, 0 consecutive same reply openings, state 22 places/41 objects, no fence,
tidy 0/0/0 path swept. 12 same action+place repeats under 10 min were walks to
house/studio and pots at house; all existing checks pass. Limits: no physical
phone/Safari test; one fast window reply (20:31 UTC opinion) showed on the live
card but was overwritten in `state.chat` by a tick save race (same race class
noted in piece 16); watch for it.

## 2026-12-15 (clean the yard for real, piece 16)

Backup branch `backup/pre-yard-clean-2026-12-15` at `5f86f150`. The yard now has
real clutter in `state.world.tidy` (6 sticks, 6 stones, 6 weeds in the path,
park and middle; `pathSwept: false`) and four real acts that remove it:
`picksticks`, `pickstones`, `pullweeds`, `sweeppath` (`bbbc79c`). Typing "clean
the yard", "clean your yard" or "tidy up" starts a persistent person job
(`4fd9786`): one tidy act per block with no model call until the state is clean.
The drawn yard reads `state.world.tidy` through `yard.setTidy`, draws dirt and
leaves on the path while dirty and pale swept flags when swept. The garden bed
is untouched and planting seeds is still allowed anywhere. Live run on
2026-12-15: signal `clean the yard` at 19:16:00 UTC, job did picksticks at
19:16:07, pickstones at 19:17:15, pullweeds at 19:18:06, sweeppath at 19:18:53
(four blocks, four acts); before 6/6/6 path dirty -> after 0/0/0 path swept,
items 0; tick window 19:15:07-19:20:21 UTC had 71 acts, 16 walks (22.5 %),
0 repeats under 10 minutes, 7 blocks all 4+ acts (9,10,10,10,11,11,10). Checks:
`npx tsc --noEmit` 0, `npm test` 175 of 175 (new checks 172-175),
`npm run build` OK (522 ms). Screenshots: `docs/shots/yard-before-390.png` and
`docs/shots/yard-after-390.png` (390 x 844, viewed). Note: `61b83ec` repaired
conflict markers left in `state/creature.json` by a tick save race at 19:03.
Limits: no physical phone/Safari test; the job takes one block per act by
design; screenshots used the saved before/after state files locally.

## 2026-12-15 (bigger map in code only, piece 15)

Backup branch `backup/pre-map-2026-12-15` is at `cc92b5d`. Six new places are
live: `greenhouse` (-13.0, -5.2), `workbench` (9.8, -2.4), `footbridge`
(6.4, 9.4), `parkboard` (-12.4, 2.8), `jetty` (1.4, 9.3) and `firepit`
(10.6, 5.2), each with a 390 x 844 camera view, a code-drawn mesh, yard props
and three real jobs in `shared/landmarks.ts` that change
`state.world.landmarks` (18 jobs total). The map stays code-only: no new model
calls are needed for the new jobs, and walks now pick a place with fresh acts
for a full four-act block; a dry block walks to a fourth act instead of closing
at three (`2a5817b`). See `docs/RESULTS.md` piece 15 for the landed commits
(`143d854`, `fc98fbd`, `a39ca66`, `52c8695`, `2ef0449`, `346051b`, `2730a7d`,
`2a5817b`), checks 166-171, the model-call before/after (6 calls/8 blocks ->
2 calls/8 blocks in the local rehearsal) and the live 20-minute window
(18:27:47.900 -> 18:47:48.000 UTC: 195 accepted acts, 27.2 % walks, 0
non-exempt repeats, 23 blocks all 4+ acts, 36 new real acts at all six new
places, 4 live model calls). Checks: `npx tsc --noEmit` 0, `npm test` 171 of
171, `npm run build` OK. Screenshots: `docs/shots/new-greenhouse-390.png` and
`docs/shots/new-footbridge-390.png` (390 x 844, viewed). Limits: no physical
phone or Safari test; dry spells could add walks, watch the 35 % walk share.

## Since 12:15 UTC 14 Dec (a run cannot freeze him)

One run held him from 11:10 to 12:11 and the job's 60-minute timeout killed it
before its handover step, so four ticks queued behind it and nothing acted.
`scripts/tick.ts` now caps a run at forty minutes and starts a watchdog that
saves, pushes and ends the run if a step hangs; `scripts/mind/gap.ts` writes one
line in his own journal when his last act is more than twenty minutes old, then
he acts at once. The "cancelled" ticks in the run list are queued runs replaced
by the next tick, not killed blocks: the group sets `cancel-in-progress: false`.
126 of 126 checks.

## Since 12:10 UTC 14 Dec (a mood, sixteen more acts, and no loop)

Corbin read his day and saw three places and four acts in the same order, and no
moods. `shared/mood.ts` reads one short line from his own numbers - the five
feelings, the hour, the minutes since his last act, and how same his last acts
were - and that line steers what he leans towards. `scripts/mind/more.ts` adds
sixteen real acts: turn a picture round, tidy the crayons, read an older note
back, cross a line out, a new page, prune, carry the pot into the sun, watch from
the fence, pick something up, set it down, scrape the stone, read the board, take
a line down, stand in the sun, the sky, the roost. The loop rules live in
`scripts/mind/kinds.ts` and `loopReason`: never the same kind in the same place
twice running, never three of a kind in a row, and a refused act leaves the list.
`scripts/mind/notice.ts` puts one real thing in front of him before he chooses.
A note within two letters of one of his last three is refused. 125 of 125 checks.

## Since 10:47 UTC 14 Dec (a line is fast, and the kinds stay apart)

A line from the person is no longer read by a model. `kindOf` in
`shared/lines.ts` decides from the words whether it is a command, a question,
plain talk or mixed, and `shared/answers.ts` builds the reply from his real
state: where he stands, what he is doing, the hour, his own feelings, and what
is really in his yard. A command is done and answered in one short line, a
question never moves him, talk starts no act, and a mixed line does its one
command and answers the greeting in the same reply. "stop" drops the rest of the
block's acts. The timing harness is `scripts/mind/timing.ts`: the first run that finds
`state/timing-request.json` times twenty real lines both ways (the old model
read and the new local read), writes `state/timing.json` and removes the
request. 120 of 120 checks.

## Since 10:25 UTC 14 Dec (his yard, and one tab of requests)

The yard is his to change. Five acts do it - `build` (wall, stack, shelter,
path), `shift` (carry a stone, a stump, a pot, a bench), `sow` (a seed in the
ground), `mend` (the house or the fence) and `dig` (dig, rake, clear) - and each
one stores what it is, where it stands and why, in his own words. A change with
no words of his is refused. The changes live in `state/yard.json`, its own file,
written by the worker only when it really changed and staged beside his file, so
the ten-minute tick cannot fight a build; the page reads that file on its own
and draws every change (`src/yard.ts`), and a planted seed grows with the days
that really passed. He also has one tab of his own requests: `request` writes
one small physical thing in his own words, `settle` agrees to it or refuses it
with his reason, and the tab shows the open one first with the time he asked,
then the older ones newest at the top, marked waiting, agreed or refused. 114 of
114 checks. Not yet seen: a live change and a live request, because they need
him to choose them in a run.

## Since 09:55 UTC 14 Dec (Corbin's five)

The list reads real ages, not "0 s ago": an act carries the moment it really
happened, and `timeAgo` counts in minutes, hours and days (`shared/mind.ts`,
`src/enclosure.ts`). One pot stands by the house and it is named `the bean`. A
painting title names the thing on the paper; the 15 old titles that lied or
repeated were renamed from the subject he really drew. A separate reader
(`shared/reads.ts`) reads the wax and not the title, and names eleven of the
sixteen subjects; for the other four it says nothing rather than guess. His own
note on a painting changes the next one in one measurable way (three colours,
off the middle, a bigger thing, the light in a corner), and both numbers are kept
on the new picture in `made[].followed`. A statue stands in the sand: he chose
what it honours and said why in his own words, in five steps of stone, one step
per `sculpt` act. 107 of 107 checks. Not seen on a real phone: the statue's steps
and the new titles in the gallery. Not done: a live statue, a reader for path,
rain, gate and railway, likes that steer a week, acts chosen by the hour.

## Since the 2026-12-14 audit

`docs/AUDIT-2026-12.md` is the short audit. The ring (walks tied, so the offer list repeated) is cut: `pickOffer` in `scripts/mind/rhythm.ts`. A line from Corbin is read by `localIntent` when the model gives nothing, and a question is not a walk. A thought is copied into the journal at the same time. Night is dark and the lamp is on. The yard is 32 by 24 with a sandbox outside the old edge. A second seed is refused. The page counters are gone, and notes sit in his work. 96 of 96 checks. Not done in that pass, and not faked: likes that steer a week, acts chosen by the hour, a live chat timing. The two live pots and the old titles were fixed in the pass above. See `docs/NEEDS-CORBIN.md`.

## Since 07:30 UTC 14 Dec (the act loop is real, every list is newest at the top)
The loop now reads its own record before it chooses. `scripts/mind/rhythm.ts` holds
the rules: an act (action and its own place) cannot come back inside his last five,
a pair cannot take turns (A, B, A, B is refused at the fourth), a sit or a look is
refused after two in thirty, and when he is behind on making things only work and
the walk to a work place are on offer. The yard applies them in `offersOf`, and
`validate` refuses a model answer that repeats. A visit to the easel, desk, board or
pots narrows the offers to the work there; the easel ends in a painting, and the
yard can paint without a call with a subject it has not just used. Every act stores
`startedAt` and `endedAt` from the block clock and the place it happened in, and a
thought is kept only for an act that ran. A goal is read for the action it names
and checked against the state before the block opens; its act comes first, and the
block note says whether it was done. The record keeps eighty acts. Checks 80 to 84
in `scripts/test-k.ts`, 83 of 83 green. The measured thirty acts are in
`docs/RESULTS.md`.

## Since 03:35 UTC 14 Dec (a call can be dropped, one picture at every size)
Every model request is its own short request with its own abort controller, so a
line of the person's stops it in flight: `stopForLine()` aborts what is running,
`clearStopForLine()` at the start of a block, `lineStopped()` before any answer is
used, and a dropped call is `text: null` with `error: 'dropped for a line'`. The
ceilings are decision 20 s, prose and journal 25 s, vision 25 s, and 26 s for a
whole ask across the chain. A dropped critic, verdict or journal writes nothing;
the block closes for the person and the next block judges again, so nothing is
lost and nothing is half-written. The journal asks two models at most and is
dropped for the block if both give nothing. `scripts/mind/model.ts`,
`scripts/tick.ts`, check 79.
On the page, a drawing is rendered once at 900 x 700 and that one image is
scaled into the thumbnail, the opened view and the share card, so all three are
the same painting; the note under a picture names the whole thing he drew, in the
title's own words; the chat sheet is newest at the top with a line at the top the
moment it is sent; the thoughts and actions list is newest at the top and its
header says so; and a tap on the writing desk opens his diary as separate pages,
one per entry, each with its day and the time he wrote it, grouped by day.
`src/picture.ts` (new), `src/feed.ts`, `src/enclosure.ts`, `src/stream.css`,
`shared/zoo.ts`, `index.html`, checks 77 and 78.

## Since 03:05 UTC 14 Dec (a line stops the act)
A line of the person's is taken once, at the act it starts, and never twice:
`takenAt` is the mark, the newest line wins, and an older line waiting beside it
is answered with one plain line in the chat. His reply is in the chat in 2 to 5 s
with no model call, and one act only may finish first, a painting on the easel,
capped at 15 s. The act itself is 4 s when the line lands between acts and 50 to
85 s when it lands inside the block's verdict or journal model call: that call is
one plain request and the worker cannot read the chat inside it. The numbers and
the reason are in `docs/RESULTS.md`. `scripts/mind/work.ts`,
`scripts/mind/loop.ts`, `scripts/tick.ts`, checks 74 to 76.

## Since 01:30 UTC 14 Dec (one list, a live clock, a duck)
The bulletin is gone from the page: chat is the only way to talk to him, and the
gallery and his thoughts stay. Thoughts and actions are one list, merged by their
own timestamps, newest first, each tagged THOUGHT or ACTION. The header clock runs
from the hour in his file plus the time since the page took it, and it shows the
seconds (`day 3 · 20:44:13`), so you can watch it tick. A chat line is read by a
listener every five seconds, put in his file and pushed to the page at once: your
line is there in 6 s measured. The act that answers it is the next act, and a
block stops at its close when your line is waiting, so the wait is the act he is
in, not a five-minute block. A duck is a subject
he can paint, drawn strong enough to read, and his line about a picture starts
with the thing the drawing record holds.

## Since 00:10 UTC 14 Dec (labels and asks)
An act label ("look at his last picture", "paint a picture") is refused as a
thought, and the same pass that cleans the log strikes it from the small `thoughts`
array and from `lastLine`, in place, with no model call. An ask that shares most of
its words with the person's last chat line is refused, so he never hands Corbin's
own sentence back; "Yes, please." alone is not used as a line. A paint with no
subject is filed with the subject it really drew. `scripts/mind/act.ts`,
`scripts/mind/loop.ts`, `scripts/tick.ts`.

## Since 23:55 UTC (his pictures)
A picture is now one pick from a set of real choices, stored with it: the light in
a corner (never the middle), the horizon low, middle or high, a clear sky, a band
or clouds, plain, hatched or stone ground, and two or three colours by their job.
The pick never repeats the last picture's. The thing he painted is drawn after the
sky and the ground, over a third of the width, standing on the ground, inside the
paper, in a colour with real light between it and the ground. The dog and the cat
have four legs, a body, a head, ears and a tail. He signs one picture in four,
small, in the bottom right corner. No two pictures carry the same title. A note
that says the sun is dead centre keeps the next light in a corner.
`shared/subjects.ts`, `shared/crayon.ts`, `scripts/mind/act.ts`, `shared/types.ts`.

## Since 23:30 UTC (his chat, the strip and the page)
- Every line Corbin writes gets one plain line back in the chat, or a move the
  strip can name. An act with no words of its own says what it really did
  ("I walked to the pond"). A line the yard cannot do says so in one line.
- A paint is titled and named after the thing he asked for ("a cat"), never
  "a picture". `cat` is a real subject.
- The strip is one plain present-tense line and one place at most (`stripLineOf`
  in `shared/words.ts`): "Rivet is at the writing desk", "Rivet is walking to the
  writing desk". An order to the reader, a question, or a second place is refused.
- The "Rivet himself" card and the tap on him are gone, and the actions counter in
  the strip corner is gone. No meters on the page.
- An ask is not a thought: "would be nice", "I want", "can I have" and "is more"
  are refused by the thought rule, and the log cleanup drops those lines.

## What is really left, in order
0. The statue: he has never sculpted one live. The offer is at the sandbox, the
   act is written, the mesh has five steps, and the checks pass — but a live
   sculpture needs him to walk to the sand and choose. Watch for one.
0b. The new titles and the real ages on the page at 390: the layout was checked
   in a cloud browser at 390 wide (no sideways scroll), not on a phone.
1. Watch one live ask. Asking is now rare on purpose (once every twenty-five
   minutes, a want, never a riddle) and it is never the block: if the retry gives
   a riddle, he does a real act instead. The check is that the strip says
   "writing one question for the person", the note is one sentence ending in a
   question mark, and the line appears in the chat marked "waiting on you".
2. Watch one live message from Corbin land as an act. Since 20:40 UTC a waiting
   line IS the act: the loop reads it with one cheap model call and runs it, and
   no ask can run while it waits. Send one from the phone and watch the strip.
3. One look on a real phone at 390x844: the chat sheet, one button per thing, no
   sideways scroll (checked in a cloud browser: `scrollWidth 390, innerWidth 390`).
4. A 60 fps number on a real phone. The frame cost was 5.5 ms of script per frame
   before this pass; the cloud browser draws at about 10 fps, so 60 was not seen.

## What the live page showed, 19:36 to 20:00 UTC
The mind ran blocks with the new code and pushed its file during a block, so the
page learned an act about ten seconds after it happened: the strip read "Rivet is
at the garden bed, writing one question for the person" with "1 min ago", and the
worker line flipped from "no worker for 35 min" to "the worker wrote to him 51 s
ago" on the same load. A line typed in the chat sheet reached the table at once
("on its way to him"). Three things were still not seen: his own question in the
chat, a message of Corbin's turning into the very next act (no worker was alive
in the minute I sent one), and 60 fps. The runner queue, not the code, is what
makes the strip stand still for a few minutes between runs; see
`docs/NEEDS-CORBIN.md`.

## A line from Corbin, since 2026-12-13 20:40 UTC
One line of natural talk is read by one cheap model call (`scripts/mind/intent.ts`)
and that read is the act, not a suggestion. Nothing is matched from fixed
phrases. What the model may return, and what really happens in the yard:
- `walk` / `sit` — walk to the place he named, then sit if it has a seat. "go sit
  on the bench" is walk to the seat, then `sit`, and the strip says so.
- `paint` — walk to the easel, then paint the subject (a dog and a bird are both
  paintable). "why don't you go paint a dog" is a command, not a question.
- `think` — stand still, turn it over, and pin one plain sentence about it.
- `look` — go to the place, then look at the thing there.
- `answer` — he says one line back in the chat, and still walks somewhere real so
  the block is not talk alone. A line with no act at all ends the same way: one
  plain line, and the request is closed.
- `plant`, `water`, `lap`, `pin` — each is the real act it names.
A place or act the yard does not have is dropped before anything happens, and the
old phrase fallback (`readWork`) is only reached if the model gives nothing at all.
The ask cannot run in a block with a waiting line, and the thought log gets one
real line per act, never the ask, never the same words twice.

## The paint line, since 22:15 UTC
A paint message names the real thing, in plain words: `You painted in the yard a
fence: 16 shapes in 6 colours, on the canvas.` The words are `paintedWordsOf` in
`scripts/mind/act.ts`: his title first; the real subject when the title is empty
(`a fence`); the place when both are empty. No quotes, no hanging colon, no double
space, and no title the code made up to fill the gap. A paint line in the old form
that is already in his log is rewritten in place by `fixPaintLine` when the log is
cleaned at the start of a run. No model call is added.

## The thought log, since 21:50 UTC
One line per real act, and the line must be a plain sentence about a real thing.
`plainThought` in `scripts/mind/act.ts` refuses a riddle ("means more than",
"holds more than", "what X means", "is not just X, it is Y", "X knows Y", a "while
I walk" on the end, a question, the old template, and two abstract things paired
with "but" to sound deep), and `sameThing` drops a line that says what one of the
last 24 lines says. A plain line with a "but" in it is kept. If the model's own words are a riddle, the act's own answer is used, in his
voice: "You walked to the seat by the water" becomes "I walked to the seat by the
water". No extra model call: the words are ones he already has. The junk already
in the log is struck at the start of a run by `scripts/tick.ts`, and the cap (400)
stays.

## The bulletin, since 20:40 UTC
Only a plain sentence about a real thing reaches `state.board`: no question, no
riddle, nothing about meaning, twenty words at most, and never two lines about the
same thing in a row. The old auto-posted riddle lines are struck out of his board
at the start of a block by `junk()` in `scripts/tick.ts`.

## How the page learns an act, since 2026-12-13 20:03 UTC
His file lives on `raw.githubusercontent`, which served a cached copy six minutes
old in a measured test. So the mind also writes a small "live" card (activity,
activity time, place, chat, ask, last 12 bulletin lines, last 40 thoughts, worker)
to the `rivet_signals` table at every checkpoint, and `src/mind-view.ts` lays that
card over his file when it is newer. Measured on the live page at 390x844: the
card was 4 to 20 s old while a worker was running. When no run is alive the card
stops moving, and the strip says how long ago the last act really was.

## The short loop, since 2026-12-13 18:40 UTC
- One run = many blocks. Blocks close and the next opens at once, up to 12 blocks
  or 50 minutes of wall clock. The last step of `tick.yml` dispatches the next run,
  so the gap between runs is seconds, not ten minutes.
- The chat is read before every act, so a message becomes the next act.
- Why the 17:42 to 18:00 stall happened: the tick skipped a run whose last cycle
  was under 90 s old, and the timer only fires every 10 minutes. Nothing ran, and
  the page was right to say "no worker for 14 min". The skip is gone.

## Chat, bulletin, ask
- **Chat**: `state.chat`, both voices, oldest first. Corbin's words come in from
  the Supabase table `rivet_signals` (kind `ask` or `answer`). His own question is
  `state.ask` and a chat line with `open: true`, shown as "waiting on you".
- **Bulletin**: `state.board`, written only by his `pin` act. Nothing else posts.
- **Ask rules**: one sentence, ends with `?`, twenty words at most, a real want
  (can I / could I / may I) or a question about a real thing (what/where/which/
  who/when). A riddle, an abstract question or anything about meaning is refused.
  At most once every twenty-five minutes, one retry, then he does a real act
  instead. An empty answer does not close it.
- **His ask reaches Corbin at once**: when a block closes with a new question, the
  tick commits and pushes his file there and then (`publishNow`), not at the end
  of the run.

## The head, measured (2026-12-13 18:00–18:05 UTC, live page, 390x844)
The head is written once per frame as `head.rotation.set(pitch, yaw, 0)`: yaw is
clamped to 60 degrees and pitch to 25, and nothing adds to either. Sampled with
`window.__head` every 250 ms.

- 60 s walk, from the path to the reeds: 240 samples. Up vector leaned at most
  **3.47 degrees** (limit 25), face never more than **31.62 degrees** from the
  body's forward (limit 90), yaw at most 31.44, pitch at most 1.15.
- The whole 6 minute watch (walking, turning, standing, the pond, the seat):
  1428 samples. Up at most **16.05 degrees**, face at most **46.71**, yaw at most
  **46.62**, pitch at most 8.02, pitch never below 0.

## The page, measured (live, 390x844)
- Frame cost: **5.52 ms** of script per frame on average over the 6 minute watch
  (min 4.3, max 6.8). The cloud browser drew about **10 fps** (3550 frames in
  357 s); that is the browser, not the loop, which steps a fixed 1/60 s and
  catches up to 5 sub-steps per frame.
- One block: the 18:00 block made **one model call** (1883 ms, 4518 tokens) and
  played 11 acts. The 17:50 block made one call too. State is written once per
  act, and his file is read once per minute by the page.

## What was watched, 2026-12-13 17:57–18:03 UTC, live page, 390x844
Six minutes. He walked 84 metres through nine places in this order: reeds,
garden, fence, tree by the pond, seat, pond, tree, path, pond. He turned on the
spot 4 times, 24 s apart at the closest, never more than 32 degrees between two
samples, and never spun. The page showed only his line, the strip, the worker
line, the three buttons and the yard; no panel redrew while the state did not
change. The worker line read "the worker wrote to him 105 s ago" after the 18:01
tick and said plainly at 17:56 that no worker had run for 14 minutes.

## His day in the yard, since 2026-12-13 16:30 UTC
He is not a painter who also walks. He lives in the yard, and painting is one of
the things he does there.

- **Fourteen places, not six.** `shared/zoo.ts` has the four work props, the
  house and the middle, and now also the pond, the reeds, the tree by the pond,
  the big tree, the fence line, the garden bed the flat stone path and the loose
  stones, at the positions in `shared/yard.ts`. The page already walks him to a
  spot by its key, so a walk to the pond is a real walk on the same pathfinding
  it always used. The loose stones had never been drawn; they are now three grey
  stones at 5.6, -1.4.
- **A lap.** `lap` is one act that walks the loop in order (porch, fence, big
  tree, garden bed, path, pond, reeds, tree by the pond, house) and leaves him at
  the house. `lapLegs()` gives each leg its walk plus the time he stands and
  looks, twenty to forty seconds, about two and a half minutes in all. The block
  is filled with `lapActsOf()`, one act per leg, so the page plays the lap leg by
  leg and never jumps.
- **What Corbin asks is work.** A request from the person is read by
  `scripts/mind/work.ts`: a lap, a walk to a named place, a sit, a paint, a look
  at a place, or the pots. While one is waiting, `offersOf` offers `obey` and
  nothing else, so the next block does it. The request is closed with `doneAt`,
  `did` (the world's own words) and `said` (his line), or with `couldnot` and
  the reason. The request sheet on the page prints what he did and what he said.
  A request of the person's is never turned into a wish or a build.
- **No spin.** `shared/turn.ts` holds the turn: `turnToward` moves his angle at
  most 1.7 radians a second (about a hundred degrees), whatever the frame length.
  A turn bigger than 0.7 radians is made on the spot with his feet moving, and he
  does not begin another one for 2.5 seconds. `faceFor` on the page is worked out
  once for each act from the point he stands at, not from where he is in the
  frame, so the angle he faces holds for the whole act.
- **What he has tried.** `state.tries` keeps, for each act he really took, its
  name, what it was, where, his own five feelings after it out of 100, and his
  line. The observation reads the last eight back and names the ones he has never
  done, and the offers put an untried action first.
- **Paint is one option.** At most one picture in twenty minutes and never twice
  running, instead of one every four minutes.
- **Between blocks he keeps moving.** The page used to hold him at the last act
  of the block, which was often the easel, so he stood there for the half hour
  until the next tick. `actNow` now falls back to `idleNow`: eight real places on
  a fifty-second rotation from the clock, so he walks, stands and looks on his
  own until the next block arrives. It writes nothing to his file.

## What was watched on the page, 2026-12-13 16:48-17:16 UTC
Not a test and not a JSON check: the live page at 390 by 844, his body read every
frame out of `window.__rivet` and kept in a list in the page. Twenty-eight
minutes of real motion.

- **He left the work area.** 20,737 frames over 28.2 minutes, 309.8 m walked,
  6,245 frames with his feet moving. The places he was at: the big tree, the flat
  stone path, the reeds, the garden bed, the fence line, the tree by the pond, the
  seat by the water, the pond and the house. The easel does not appear once in the
  whole window. The first watch, 16:48-17:07, was 15,315 frames and 229.2 m.
- **No spin.** The largest change of his facing between two frames was 4.9
  degrees, and not one frame turned him more than a hundred. There were fourteen
  turns on the spot of twenty degrees or more with his feet still; the largest
  was 75 degrees over 0.7 s, at about 85 degrees a second under the hundred
  allowed. The closest two were 4.8 s apart, and that pair is one turn: the
  recorder itself stalled for 4.3 s between 17:14:20.6 and 17:14:24.9 and cut a
  single smooth turn from 95.8 to 16.8 degrees in two. Outside that artifact the
  closest two turns on the spot were 40 s apart.
- **He did a lap, and it was seen.** Corbin's "Can you do a lap around the yard"
  was done at 16:40:23: `answer: done`, `did: walked one lap of the yard: the
  fence line, then the big tree, then the garden bed, then the flat stone path,
  then the pond, then the reeds at the pond, then the tree by the pond`,
  `said: I step onto the flat stone path and begin the lap`. A second request was
  typed into the page's own ask box at 17:03 ("walk one more lap of the yard for
  me, and stop at the pond on the way"); the 17:12 block obeyed it, and its plan
  is the eight legs in order, 19 s each, from the fence line to the house. The
  page read that block at 17:14:25 and walked the last two legs in front of me —
  the tree by the pond, then the reeds — before it went back to its own places at
  17:15:30. The first legs of that lap were already over when the page read the
  block, so they were seen in his file, not in the drawing.
- **The page says so.** The request sheet reads "Can you do a lap around the
  yard — HE DID IT · 8 MIN AGO · WALKED ONE LAP OF THE YARD: ...", and a request
  typed into the page shows "FROM YOU, ON ITS WAY TO HIM" until it is answered.
- **A limit of the check.** The cloud browser draws this page at about 11 frames a
  second and the page clamps its step to 50 ms, so in that browser his walk runs
  at about half speed; it also stalled for 4.3 s once, which is the whole of the
  one suspicious pair above. A real phone draws 60 frames a second and does not
  have either.

## The tap, since 2026-12-13 09:40 ET
One quick touch on the yard (under 700 ms, under 9 px of drag) picks the nearest
thing under the finger and opens `#inside`, a small card over the yard. A drag is
still the camera, not a tap.

- The pick is a ray from the camera through the point, against the objects the
  render drew: `bot.group`, `yard.props.desk.group`, `yard.props.board.group` and
  every group in `stood` (each built thing, keyed by its wish id). The nearest
  hit wins; a second pass against a box grown 1.2 times catches a finger that is
  wider than a point. There is no overlay and no invisible button.
- What it shows, all from his file: the board (purpose, open wishes and their
  state, the last three requests, the pinned line), the desk (what is on it from
  `places.desk`, the last painting, the last two journal lines), him (energy,
  needs, feelings, today, intention with its step, the garment he carries, his
  last line) and a built thing (what it is, when it was built, uses; for a pot
  the seed, growth out of 100, the last watering, alive or dead).
- A value his file does not have says "not recorded". It never guesses.
- It closes on a tap on empty ground, on its close button, or when any sheet or
  the brain ring opens. The brain ring closes when a card opens. The card stops
  150 px above the bottom, so the three camera buttons stay usable.

## The brain ring, since 2026-12-13 09:00 ET
A button at the foot of the yard ("forming purpose" and a 24 px ring) opens a
see-through panel over the drawing: seven stages round a ring in order (sensing,
forming purpose, interpreting, thinking, evaluating, deciding, acting), the
current one lit, the ones already passed in this block dim, the rest quiet.
Under the ring sit the real values: world time, the block's purpose, his
intention, energy, needs, feelings, today, the last kept memory and the last
journal line, plus the model and tokens of the last decision step.

- The stage is read from `state.events` (the same events the activity stream
  shows): `observe` is sensing, `worker` and `intention` form purpose, `recall`
  interprets, `decide` decides, `validate` evaluates, `act` and `result` act, and
  a `lastCall` newer than the last event is thinking.
- It is drawn on two small canvases and only when the stage, a value or the open
  state changes. There is no animation loop, so the yard's frame is untouched.
- Closed by default. The panel ends 128 px above the bottom, so the three camera
  buttons stay visible and usable while it is open.

## The yard, since 2026-12-13 07:00 ET
Two pots stand by the house, both built from requests he made on his own page
and the person approved. Each one is a real build in the catalogue, not a garden
bed standing in for it.

**The pot.** `build: 'pot'`, place `house` (`pot: [-1.5, -1.3, 0]` in
`src/built.ts`). It has three actions of its own in the manifest:
- `plant` with `seed` (four words or fewer): puts soil and a seed in it and
  waters it in, `growth: 0`.
- `water`: another watering, `waterings + 1`, the dry clock starts again.
- `use`: tend it, which reports what is in it and how it is doing.

All three are offered only when he is at the house and only for a pot that is
there, with the reason on the `cannot` list everywhere else.

**The growth is the world's, not a cutscene.** `growPot` credits only the hours
that really passed while the pot had water: `0.035` growth per watered hour, a
watering lasts 26 hours, the plant suffers after 34 dry hours, and it dies after
72. `growPots` runs at the start of every tick, before the block, and writes a
line when a plant dies. The page reads `pot.growth` for the plant's size and the
wish list says "grown N of 100". A dry pot is a real loss, not a pause.

## The five things that are his, since 2026-12-13 07:30 ET
All of it lives in `shared/mind.ts` and is read from `state/creature.json`; none
of it needs a model call to be true.
- **Wishes.** `ask` writes a wish with status `wished` and the id of the request
  it came from. The page's yes or no is the answer. On the next run
  `buildWishes` turns a yes into a built thing (a build key, a place, `uses: 0`),
  and the thing is offered as `use` wherever it stands.
  - A request the person said yes to **is** a wish, even if he never wrote it
    down as one: saying yes is the approval.
  - The same words asked twice build one thing; the open duplicate takes the
    twin's answer and is marked "the same thing, already answered".
  - A wish he can already reach is not gated: the build for it is the easel, the
    desk or the board.
- **Obsessions.** `state.obsessions`, three days long, each with the date it
  fades. The judge may start one or end one; `upkeepObsessions` starts one when
  a question has stayed warm and fades the ones whose date passed.
  - **A set of steps is not a question.** `isQuestion` refuses a string that is
    several clauses with a verb at the start of each ("pondStart — reach easel,
    pick up darkest blue, draw…"), and the guard runs on what is **stored**, not
    only on what is new: `upkeepObsessions` drops a stored recipe on the next
    tick and says so in the log and in his events.
- **Thought limit.** `state.thoughtLimit` is `short`, `normal` or `deep`. The
  loop reads it every decision: 25 s more per act and 5 decisions at most, or
  8 s less and 15 at most. Deep also sends the judge to Ultra from three lines
  since the last reflection.
- **Feelings and low days.** The five numbers are unchanged; `readLowDay` turns
  them into a low day at 0.45 and above (joy 45 %, calm 30 %, energy 25 %), and
  the line says it is not a reason to stop. Nothing in the loop reads it to
  pause: there is no sleep and no rest that stops the clock.
- **Corbin.** The board and the requests are the only channel, both ways, and
  they already existed. The prompt says he is unseen, older, fond, and the one
  who says yes; Rivet may answer him or not, never begs, and not every thought
  is about him.

## The mind
One block of five minutes is one worker run, and inside it he makes **one short
decision every 20 to 60 seconds of block time**, each after a fresh observation
that carries the world's real answer to the last act.

- `scripts/mind/observe.ts` — the observation: time, light, place, what the last
  act did, what he noticed, what is in the pot, needs, memories, the intention,
  what is on offer and what is not, with reasons.
- `scripts/mind/decide.ts` — one call for one act, then a check: the action must
  be on offer, its parameters must name a real place or thing (and a seed, for
  `plant`), the subject must not be a copy of his last three, a thought must not
  repeat one he just had, and his spoken line must not be the same sentence as
  his thought. A refused answer is asked once more with the reason; a second
  failure is recorded as a failure.
- `scripts/mind/act.ts` — the world's answer. One action, a real change, one
  `ActionResult` with what changed and what he can see now.
- `scripts/mind/loop.ts` — observe, decide, check, act, keep, observe again, and
  checkpoint the state after every decision. 150 s wall budget, 300 s of block.
  An action he has taken twice running is no longer offered for that turn.
- `scripts/tick.ts` — the worker: key check, 90 s lock, the worker claim, the
  signals, the builds and the pots, `runBlock`, the critic, the judge (Ultra
  when a reflection is due or he is thinking deep), the journal prose in GLM,
  the dire mail, the soul copy, the save.

Measured on the live workflow: 8 to 12 decisions in a full block, one every 25
to 33 seconds. With `short` thinking chosen: 5 decisions and acts of 50 to 80
seconds. `docs/RESULTS.md` has the table and the one run that stopped short.

## The clock
- `state/creature.json` is written by one tick every 5 minutes. The pg_cron job
  `rivet-tick` in Supabase posts to `tick.yml`. There is one clock. Do not add a
  second `schedule:` block to the workflow.
- The page clock is real time: `lastTick` plus everything since, with the day
  rolling over at local midnight. It must never freeze between ticks.
- The block is 300 seconds, and the page plays it off `plan.startedAt`, so a
  refresh lands him mid-block. `plan.acts` is added to as he really acts.
- `plan.partial` and `plan.outcome = 'partly'` say a block stopped short, and the
  judge no longer smooths that into `done`.

## The page
https://thatscorb98-create.github.io/rivet/ — phone first, 390x844, no sideways
scroll. State comes from
https://raw.githubusercontent.com/thatscorb98-create/rivet/main/state/creature.json

The main view is his thought, one strip, and three buttons. Behind "more about
him": feelings, the block, the gallery, the observer view, what he is on for days,
how deep he thinks, the day itself, what he wished for, and "what is happening"
— the real steps he wrote (saw, remembered, asked, decided, checked, did, the
world said, kept, intending), each with the time in New York. Under it, the last
model request and answer, with no credential in it. The line under his name says
how old the worker run is and turns amber when no worker has run for twelve
minutes (`src/mind-view.ts`, `src/stream.css`).

## What is done
- Crayon drawing shared by page and critic (`shared/crayon.ts`).
- His body obeys the act: `setPose(anim, tool)` in `src/robot.ts`.
- The bulletin and requests: the page writes to the `rivet_signals` table in
  Supabase with the anon key; the tick reads it in `scripts/signals.ts`.
- A dire request sends one mail a day at most.
- Wishes: asked, approved, built, offered as `use`, counted, and standing in the
  yard (`src/built.ts`, `src/enclosure.ts` stands each one where its build says).
- The paint cooldown is four minutes, not eight.
- The journal fallback: if the prose comes back thin or close, his own words go
  in once, marked `own`.
- The camera button and its id say "overview", not "island".
- The seed pot: plant, water, tend, grow from real hours, die when left dry.
- The brain ring over the yard, with the stage he is in and the live values.
- A tap on him, the desk, the board or a built thing opens its inside view.
- The obsession guard holds on the stored value, so a recipe on his file is let
  go on the next tick.
- `npm test` runs `scripts/selftest.ts`: 21 checks, and the twenty-second
  (Actions commits the state) is checked on the live run only.

## How to check work before you call it done
- `npm run typecheck` and `npm run build` must pass.
- `npm test` runs the 21 checks without touching the real state.
- Run a block without touching the real state:
  `node scripts/fake-model.mjs` in one shell, then
  `NVIDIA_API_KEY=test NVIDIA_API_URL=http://127.0.0.1:8787/v1/chat/completions STATE_PATH=/tmp/rv/state.json SOUL_PATH=/tmp/rv/soul.json MADE_PATH=/tmp/rv/made npx tsx scripts/tick.ts --mode tick`
  It must print the decisions, 300 seconds of block, a saved PNG and a critic
  note. The journal entry appears as `journal (glm):` or `journal (own):` in that
  output. Add `FAKE_PACE=deep` (or `short`) to the fake model to see the depth
  change the block.
- Open the live page after a push and look at it. A green build is not proof.

## Piece 10 — the world is his to change (2026-12-14/15)

- `state/world` is a real record now, written in the act that changes the world
  (`shared/world.ts` `syncWorld`), and the page draws from it: two garden rows
  that show green when seeded and bare when not, the pot's plant, the statue's
  step.
- The pot went from ripe to picked live at 00:36 UTC: `growth 1, stage "pods
  with beans filling them", picked 0` -> `seed "", stage "empty pot", growth 0,
  picked 1`.
- The two rows hold `beans` and `greens`, watered once at 23:25, at 46 %.
- Not right yet: walking was 67 % in the 01:32-01:52 window (the rule is under
  35 %), `world.stat` is `null` (no statue begun live), and the seed -> water ->
  pick loop has not closed for a row yet. Numbers and screenshots are in
  `docs/RESULTS.md` and `docs/shots/`.

## Piece 10 gap close (2026-12-15)

- Pool: walks are never the fallback; dry/ripe rows outrank the rest; a walk
  never follows a walk and never goes to the same place twice; one act at most
  20 % of the last ten.
- The statue is live: `world.stat` `null` -> stage 5, subject `path`, begun
  02:33:16Z, finished 02:34:01Z (no model word; subject from his last painting,
  reason from his own thought).
- Rows: `beans` and `greens`, watered 23:25Z, growth 0.74 at 02:50Z.
- Still open: walking 53.8 % (rule under 35 %), row loop not closed live yet
  (pick due ~03:05Z), no 390-px screenshot that shows the statue (sandbox is
  outside the default camera frame at phone width).
- Checks: 163 of 163, `tsc` 0, build ✓.

## Places and the street — stage 1 (2026-12-15)

- Backup branch `backup-before-street-2026-12-15` at `4d2739d`.
- Top line is the doing: `topLineOf` in `shared/words.ts`, set in
  `src/enclosure.ts`; screenshot `docs/shots/top-line-390.png`.
- A refused act no longer becomes a walk; `decide.ts` checks `why`/`what`/`seed`
  for build/dig/sow/shift/mend/settle first.
- Walking 79.0 % in 03:00–03:20 UTC (top act `walk to the flat stone path` 14 of
  62). Cause of the rest: the no-model local pool cycles walks at night.
- Not started: yard easel/notebook/flowers out, street with plots, new acts,
  street screenshots. Next stage: the layout (street + plots), then the moves,
  then the acts, then proof.

## Places and the street — stage 2 and 3 (2026-12-15)

- Layout: bigger studio and journaling place with plots (ground, path, rail edge,
  lamp, pot), house on the street row at (20.3, -8.6), yard easel/desk/flowers
  removed, bigger garden bed, camera `setView` with `?view=`.
- Moves: paint offered only at `studio`, write/page only at `journal`; the yard
  easel and desk are gone from `shared/yard.ts`; tests use studio/journal.
- Loop: `needWalk`/`realSmall` read `workPool`; order real change here -> real act
  here -> walk with a reason -> still act.
- Checks: tsc 0, 163 of 163, build ✓. Pushed 03:52 UTC.
- Open: live walking window (tick still on old code at 03:57), new acts (weed, sweep
  porch, sit porch, think by the water, stack wood, add a line, new page), better
  street/studio/journal/house shots, house plot check by eye.

## Places and the street — piece 12 (2026-12-15)

- Done: the street layout, the studio/journal/paint/write moves, the house on
  the street row, and the piece 12 mind rules are on `main`.
- Live proof, window 14:44:00-15:04:00 UTC (fully after tick run `49565919315`
  on `5feabf7`, contains `278dcb1`; later runs in the window are on `main` after `278dcb1`): 105 acts, 33 walks = 31.4 % (rule under
  35 %); 19 blocks, acts per block 4/6/10/3/4/7/10/4/3/4/4/11/3/3/6/8/4/4/7
  (min 3); 0 real repeats under 10 minutes (care pots exempt); 0 stand-only
  blocks (2 quiet blocks, not in a row); 0 REFUSED lines; 0 failed decisions;
  6 studio visits with paint 1, line 1, tidy 2.
- Two live faults closed: no `sky @garden REFUSED`; no `build`/`dig` with
  `ok:false` picked by the model and no reason (word-less and ungated acts
  stay out of the model's choice list; build/dig/sow only on `middle`).
- Also fixed: a waiting worker could overwrite a newer trace with its stale
  checkout (trace lost 13:50-13:55 in the first window); it now pulls before
  the claim. The yard local pool no longer picks `write`, which failed as a
  duplicate line in the first window.
- Checks: `npx tsc --noEmit` 0, `npm test` 164 of 164, `npm run build` OK.
  Rehearsal (`/tmp/live6.json`): 6 blocks, 29 acts, 8 walks = 27.6 %, failed 0,
  refusals 0, standBlocks 0, real repeats 0.
- Docs: `docs/RESULTS.md` piece 12 section with the four judgments and real
  log lines; `docs/shots/house-day-390.png` reframed with `?view=house` so the
  house, roof, porch, door and pot are in frame.
- Next: read a fresh 20-minute window to see whether 31.4 % holds; check the
  remaining street, studio and journal shots by eye; check why studio paint is
  only 1 in 20 minutes against the making goal; then move to the next piece.

## Open park map — piece 13 (2026-12-15)

- Removed the fence entirely: yard fence posts/rails/loose rail, raised edge,
  inner ground (src/yard.ts), plot post-and-rail edge (src/street.ts), fence
  spot/watch action and all fence subjects, reads, changes, requests and yard
  thing. The 120x120 grass field joins park, paths and street with no wall.
- `shared/zoo.ts` now has `park` at (-10.6, 0.4); legacy `place: "fence"`
  migrates to `park`. `src/paths.ts` has the real street `HOUSE` box and
  draws the studio/journal work point on the street paving by the door.
- Work fixes: `loop.ts` WORD_ACTS/whole/stale-target scoring/PLAIN_MOVES/park
  arrival; `manifest.ts` behind allow-list; `act.ts` lakeside at pond/reeds/seat;
  `day.ts` REAL_WORK/MAKES_THINGS. Tests updated, 164/164 pass.
- Live proof: push 2d92b21 at 15:59:47 UTC; tick run 49583797976 started
  16:02:06 UTC head b09ad03 contains it; window 16:03:38-16:24:11 UTC
  (20 min 33 s, state 67770fc): 139 acts, 47 walks = 33.8 %, 26 blocks
  (min 3 acts), 0 real repeats, 0 stand-only blocks, 0 refused/failed.
  Real work after a walk: paint@studio 1 (rain at 16:03:39), write@journal 2
  (16:05:18, 16:15:42), weed/rake@garden 2+2, porch@house 2, lakeside 4
  (seat/pond/reeds), park 6 (ponder/sky/wonder). Every target is non-zero.
- Shots at 390 CSS: docs/shots/open-park-overview-390.png (live ?view=street,
  park + street + buildings together, no fence) and
  docs/shots/street-studio-390.png (real commit ca7e6c1 snapshot, ?view=studio,
  Rivet on the street in front of the studio).
- Checks: tsc 0, npm test 164/164, build OK. Open: no reply/act/paint timing
  run in this window; close shot from a real commit snapshot rather than the
  live tab; later live windows not read.

## The page itself — bigger top, clean header, one bottom sheet (piece 14, 2026-12-15)

- Layout (`index.html`, `src/zoo.css`): stage (header + world view) 64svh
  (540 px, 64.0 % at 390 x 844), bottom sheet 36svh (304 px, 36.0 %), 22 px
  rounded top edge, 40 x 4 px grab handle, one-row tabs, internal `#sheetScroll`
  with `overscroll-behavior: contain` and body locked from scrolling. Header:
  RIVET 24 px left, day/clock 15 px right, strip 15.5 px left-aligned under it
  and wrapping (2 lines for the quoted 60-char example, no nowrap/ellipsis).
  Camera buttons are one row 32 px high, 12 px above the sheet.
- Behaviour (`src/enclosure.ts`, `src/thought-strip.ts`): four panes moved into
  the single sheet; tab switches reset scrollTop to 0 for newest-first; resting
  pane is `what he made` (markup and content unchanged); pointer drag on the
  handle moves 36svh <-> 40svh (tap/Enter/Space toggles); canvas resizes with
  ResizeObserver; picture view untouched. No mind, state, world or model-call
  change.
- Measured open+scrolled (`his mind`): stage 506 px = 60.0 %, sheet 338 px =
  40.0 %, sheet scrollTop 120, client 273 px, scroll height 7428 px, page
  scroll 0, doc width 390. Drag up 80 px gave 304 -> 338 px, stage 60.0 %.
- Proof: `docs/shots/page-top-closed-390.png` and
  `docs/shots/page-top-open-scrolled-390.png`, both 390 x 844 and viewed.
- Checks: tsc 0, npm test 165/165 (new check 165), build OK (505 ms).
  Code push `3415a3e` landed 16:50:38 UTC on try 1.
- Open / risks: not tested on a real phone or Safari (pointer drag tested in
  Chromium at 390 x 844); very long strip lines wrap naturally without a hard
  two-line clamp; resting sheet now shows `what he made` by default; a pane's
  close button folds the sheet to 36svh instead of hiding the pane.

## Piece 28 (2026-12-16, pushed 2026-12-17): board, menu, asks, cat, porch, self, paint subjects, internet cafe

- Backup `backup/pre-board-menu-2026-12-16`. Pushed to `origin/main` on try 1
  at 01:57 UTC after a clean rebase: items 1-3 `d5beb545`, `286e71cc`,
  `d44c490c`; items 4-8 `96bb0a56`, `2e119135`, `9bc17d5b`, `f94f2f2a`,
  `f9d7e75b`; tests `8631d6f6`; docs `09f85341`. No `.github/workflows` touched.
- Checks: tsc 0, full `npm test` 283/283 (exit 0), build OK. 390 x 844 shots:
  menu full screen, board edit/saved, netcafe view, live board/menu, plus live
  `live-p28-top-390`, `live-p28-netcafe-390`, `live-p28-made-390`,
  `live-p28-self-390`, `live-p28-self-note-390` (all viewed).
- Pages run 547 `success` on `09f85341` at 01:58:21 UTC; live asset
  `assets/index-JmM76Qrr.js`. Ticks 1226, 1228 and 1230 on the new code
  succeeded through 02:18:59 UTC; latest state read 02:18-02:22 UTC is tick
  5075 at the workbench.
- Live proof: paint `the porch` at `place: studio` after a walk to the studio,
  source shelf `thought`; porch `sit` entries with `place: porch`,
  `chair: the porch chair`, `sitting: true` and the porch thought; self portrait
  `from low down the workbench` kept as oldest of 40 and in the live gallery;
  netcafe storefront sign and plot visible at `?view=netcafe` and `netcafe` in
  live places.
- Still not seen live after the push: a new person cat order, self-portrait
  judgment (`No note on this one yet`), every paint shelf, a live lookup and
  own-words summary (`lookups` empty), and a real live ask (requests panel says
  none yet). Those paths pass the checks only.

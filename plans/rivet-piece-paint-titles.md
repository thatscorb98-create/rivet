# Rivet piece: painting titles that are real, and time words that fit

Base: origin/main after the repeat-tail piece. Code SHA there is `d1cfb0c23e7b511716ace1a9961a6eec86109d81`, stored-repair `065c54f475e31c0f64aba5b945022cdf9a944f2e`.
Backup first: make `backup/before-paint-titles` at that base before any edit.
Fixture: build `scripts/fixtures/q74-paint-titles.json` from the live snapshot attached (`tmp/live-q76.json`, tick `2026-12-22T13:09:52.205Z`, day 16, hour 8.17 ET, 1448 answers, 40 made rows, 60 paintTries). Do not invent a state.

## The faults (live, real, from that snapshot)

1. **Title is an article glued to a clause fragment.** Newest paint try `2026-12-22T11:58:13.948Z` has `title: "a how the light"` and `subject: "a how the light"`, `look: "lamp"`, and a seeing line `I picture a how the light in the middle as a lamp in brown wood.` The subject was cut out of a wonder sentence ("...how the light...") and a bare `a ` was put in front. Bad grammar, and the picture is named nothing real.
2. **Older titles made the same way** (still stored, still shown in his gallery and in paint tries): `wide the house` (`2026-12-21T02:43:11.205Z`), `the light change` (`21:38:46Z`), `the green reeds move` (`19:58:53Z`), `the pencil straight` (`12-19T21:34Z`), `the rings spread` (`12-19T21:02Z`), `a full bucket along` (`12-19T23:01Z`), `some days` (`12-19T22:15Z`), `few acts` (`12-19T21:24Z`), `i get brushes` (`11:13Z`), `common type of sand` (`12-19T23:39Z`), `the house 36` (`12-20T17:57Z` and `18:43Z`), `a common type of sand` (`12-20T16:51Z`, `21:20Z`).
3. **Time word that does not fit the hour it was painted.** `the water at evening` at `2026-12-21T20:48:18Z` = 15:48 ET (afternoon). `the house at evening` at `2026-12-20T20:27:44Z` = 15:27 ET. Both say evening in the middle of the afternoon. The rule has to be: a time word is added only when the real local hour sits well inside that band, with a margin, so `at evening` can never land at 15:xx.
4. **Title and paint try disagree.** Made row `2026-12-21T02:43:11.205Z` is titled `the house close up at night`, but its paint try at the same timestamp is titled `wide the house`. The picture the person opens and the record of the try must carry one name.
5. Time words that do fit today are fine and must stay: `the bean at night` at 21.92, `the sky at dusk` at 18.9, `the notebook at morning` at 8.08, `the new notice at evening` at 18.32, `the house close up at night` at 21.72.

## What to change

1. One title rule, applied wherever a title or a subject is made (paint try, made row, title used in an answer or a page, the seeing line): the name must be a short noun phrase for a real thing he can see in his world (`the notebook`, `the house`, `a cat`, `myself`, `the green reeds`, `the plane`). Reject, before it is stored:
   - a phrase with a verb clause (`how the light`, `the reeds move`, `the light change`, `i get brushes`, `few acts`),
   - an article glued to a non-noun (`a how ...`, `a full bucket along`, `a common type of sand`),
   - an adverb or adjective with no noun (`wide the house`, `some days`),
   - a bare number stuck on (`the house 36`).
2. When the candidate fails, fall back in this order: the real trace subject of the paint act, then the wonder or interest thing he looked at, then the place he painted in. If nothing passes, do not paint; pick a real thing and paint that. Never invent a subject.
3. The seeing line is built from the same accepted name, so `I picture a how the light ... as a lamp` cannot happen. It must read `I picture the <thing> in the middle as ...`.
4. Time word rule: a time band is added only when the real hour in Ohio is inside the band with a margin of at least one hour from each edge. Suggested bands (adjust to the code's own day clock, and state them in the report): morning 06:00-10:59, midday 11:00-13:59, afternoon 14:00-16:59, evening 17:00-20:59, night 21:00-04:59, dusk only when the sky state is dusk. No time word at all is always correct and preferred when the hour is near an edge.
5. One name for one try: the paint try, the made row and any sentence about the picture must use the same accepted title.
6. Repair stored rows found by the same checks: the two evening-at-3pm rows, the made/try mismatch at `2026-12-21T02:43:11.205Z`, and every stored title in fault 2. Rewrite only the name, from what the row itself recorded (its `subject`, `look`, shapes, place). If a row holds nothing that gives a real thing, leave the name out and say how many you could not fix. Keep timestamps, ids, shapes and everything else as they are. Report creature rows and soul mirror rows separately.
7. Do not change the map, places, UI layout, models, act list, the voice rules or the tail rules in this piece.

## Proof required

- `tsc` and `npm run build` pass; full selftest passes with a timeout of at least 320s; port 8899 free at the end.
- New checks in `scripts/test-q.ts`: a wonder fragment gives a real subject, never `a how ...`; a verb-clause candidate is refused and the fallback used; an article-plus-fragment candidate refused; `the house 36` refused; evening refused at 15:xx and allowed at 18:xx; morning allowed at 08:xx and refused at 10:xx edge; try and made title equal; and one check that a stored bad title is repaired from its own row data.
- Live proof after the push, on three later ticks: quote the newest paint try title, subject and seeing line word for word, quote the newest made painting title, and list every stored title that still holds a verb, a glued article or a time word that does not fit its hour. If one is left, say exactly which and why.
- Report the full SHA only if you change code. Report what passed, what is unverified, and any risk.

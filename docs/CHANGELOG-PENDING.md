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

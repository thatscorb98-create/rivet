## 2026-12-13 (the request sheet, seen on the page)

- `page: the request sheet lists each ask once, and says why it closed`
  (4a0c9e3) A repeated ask is one line, newest state first, so the two pots no
  longer show twice. A closed or expired ask says "no answer came, and he let it
  go" or the reason it closed, instead of "waiting on you" next to a count of
  one. `src/enclosure.ts`.
- `page: the new shell drops the old cached copy` (6d74369) `public/sw.js`
  cache name `rivet-7`.

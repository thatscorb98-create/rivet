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

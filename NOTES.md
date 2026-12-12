# Notes

Progress notes, newest first. The short version of how this was built.

## Where the shape of the mind came from

Pino's own code, read in full before any of this was written. Nothing was copied:
the frames, names and prompts below are Rivet's own, and the shapes are the
ideas that carried over.

| File read | What it is | What I took from it |
| --- | --- | --- |
| `pino-agent-loop/README.md` | the four demos of the loop | the order of a thought: observe, decide, act, and that the consequence has to come back in the next observation |
| `01-bare-call.mjs` | one call, no world | why a bare model call is not a creature: it invents a world and remembers nothing |
| `02-with-observation.mjs` | manifest + observation, JSON answer | a manifest that says what exists, an observation that says what is true now, and a decision the code can read |
| `03-act-and-answer.mjs` | the act and the world's answer | a decision is nothing until it is applied, and a refusal must be told back in words |
| `04-the-loop.mjs` | three turns | `earlier` growing by one line per turn, and the used place dropping off the offer list |
| `groq.mjs` | the one HTTP call | one `fetch`, no SDK, temperature around 0.9, room in `max_tokens`, errors as errors and never a made-up reply |
| `prompt.mjs` | world JSON to words | list only the moves on offer; never put ids in front of the model; ask for `consider` / `do` / `because`; read the answer back as null when it is not a decision |
| `town.mjs` | the pretend town | cooldowns (a place rests after use), a refusal goes into recent events, the clock moves each turn, needs carry a level and an urgency, recent events are cut to a short list |
| `sample-manifest.json` | the manifest in the real shape | `part`, `description`, `glossary`, `stance`, actions with typed params and choices per param |
| `sample-observation.json` | the observation shape | `self.needs` with level and urgency, `available_actions`, `cannot`, `body`, `room`, `recent_events`, `clock` |
| `agent-brief.md` | the author's rules | only list what is on offer; say what happened, in words, every time; keep ids out of the prompt; leave the model room to think |
| `pino-the-bird/*` (12 repos) | his outputs: films, music, prints, pieces, photographs, a train simulator, field diaries | nothing but one idea: a creature that makes things and keeps them. No code, art or text from these repos is here. |

Where Rivet differs: the world is a page with no socket, so the world is a JSON
file and the loop runs as a scheduled job. Sleep is its own circuit with no model
call, and it shortens the memory. Rivet's wardrobe is his own: four things, one
at a time, his choice, and it saves.

## Progress

- Repo `thatscorb98-create/rivet`, public, its own state file and workflows. Nothing
  shared with any other project or database.
- State: `state/creature.json`. One file, changed only by the workflows and
  committed with a short message.
- Mind: `scripts/mind/manifest.ts` (the island and every move), `prompt.ts` (observe
  and speak), `model.ts` (the one NVIDIA call), `apply.ts` (time, needs, sleep,
  memory), `scripts/tick.ts` (the tick, and the answer to a message).
- Page: `src/world.ts` (island, sea, light), `src/robot.ts` (Rivet and the wardrobe),
  `src/main.ts` (state, bubble, message). Built by `page.yml` and published to Pages.
- Workflows: `tick.yml` (every ten minutes, and on an issue called `tick`), `talk.yml`
  (on an issue called `talk: ...`).
- The page reads his state from the repository's own file (`state/creature.json`, raw
  from the main branch) so a tick shows up without rebuilding the site.
- The first CI run of `page.yml` failed at `make-icons.mjs`: an empty `public/icons/`
  is not kept by git, so the folder did not exist on a clean clone. The script now
  makes it. A clean clone builds here (tsc and vite, 13 modules) and on the runner.
- Pages has to be switched on once in Settings (Source: GitHub Actions). The workflow
  token may not create the site itself, so until then the `page` job stops at
  `configure-pages` and nothing is published.
- Tested locally against a stand-in model (`scripts/fake-model.mjs`): three different
  states gave three different decisions, the wardrobe change saved, a reply saved,
  and a missing key left him resting with no invented line. The real NVIDIA call was
  not run here because the key is a GitHub Actions secret and is not in this
  workspace. See the last section of the message for what to run once it is set.
- Page checked at 390x844 with the creature drawn and moving, the bubble placed above
  his head, five needs in the dock, and the composer building the exact issue link.
  A message has not been carried end to end, because that needs the owner's account
  to open the issue.

## Things worth knowing

- GitHub's scheduler is best effort. Ten minutes is the asked-for interval; in
  practice a tick can be a few minutes late. The page shows when the last one was.
- The page asks GitHub to open an issue for a message or a wake-up. That is a
  deliberate trade for having no server, and the page says so in one line.
- A message goes: page -> issue -> Actions -> model -> state file -> page. That is
  usually a minute or two, sometimes more.
- His clock follows UTC, because the tick runs on a UTC runner. If the island's
  night should match his own night, the morning line in `scripts/mind/apply.ts`
  needs an offset.

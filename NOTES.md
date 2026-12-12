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
| `04-the-loop.mjs` | three turns | `earlier` growing by one line per turn, the used place dropping off the offer list, and the clock moving with each turn |
| `groq.mjs` | the one HTTP call | one `fetch`, no SDK, temperature around 0.9, room in `max_tokens`, errors as errors and never a made-up reply |
| `prompt.mjs` | world JSON to words | list only the moves on offer; never put ids in front of the model; ask for `consider` / `do` / `because`; read the answer back as null when it is not a decision |
| `town.mjs` | the pretend town | cooldowns (a place rests after use), a refusal goes into recent events, the clock moves each turn, needs carry a level and an urgency, recent events are cut to a short list |
| `sample-manifest.json` | the manifest in the real shape | `part`, `description`, `glossary`, `stance`, actions with typed params and choices per param |
| `sample-observation.json` | the observation shape | `self.needs` with level and urgency, `available_actions`, `cannot`, `body`, `room`, `recent_events`, `clock` |
| `agent-brief.md` | the author's rules | only list what is on offer; say what happened, in words, every time; keep ids out of the prompt; read the observation before touching the prompt; leave the model room to think |
| `pino-the-bird/*` (12 repos) | his outputs: films, music, prints, pieces, photographs, a train simulator, field diaries | nothing but one idea: a creature that makes things and keeps them. No code, art or text from these repos is here. |

Where Rivet differs: the world is a page with no socket, so the world is a JSON
file and the loop runs as a scheduled job. Sleep is its own circuit with no model
call, and it shortens the memory. Rivet's wardrobe is his own: four things, one
at a time, his choice, and it saves. And his time is not one action per tick: it is
a block of ten minutes with a goal, steps and a review, which is the shape the
brief does not have.

## Progress

- Pages is on: build type `workflow`, HTTPS enforced, site at
  https://thatscorb98-create.github.io/rivet/. The default workflow permission is now
  read and write, so a tick can commit. Both were set from the tools, not by hand.
- The `page` run passed every step, including the deploy, and the site answers 200.
  The live page was checked at 390x844 with no console errors.
- A `tick` run on the runner stops at the key check with the plain error "NVIDIA_API_KEY
  is not set", and writes nothing. That run is expected to be red until the secret is
  added; nothing else failed, so the runner loads the mind script and its imports.
- The model in the brief was dead: `meta/llama-3.3-70b-instruct` answers 410 end of
  life on the owner's key, and so does `nvidia/llama-3.3-nemotron-super-49b-v1`. The
  default is now `nvidia/nemotron-3.5-bolt-e4b`. `nvidia/nemotron-3.5-lightning-30b-a3b`
  is not used: it answers 200 with `content: null` and reasoning in another field.
- The model list (`GET /v1/models`) is read once before each call. A model that is not
  on it is a clear error in the log, and he rests. An empty answer is the same: no
  content, no line. Checked here with a stand-in endpoint, and with a retired model
  name, which stopped at the list and wrote a rest.
- Time is blocks of ten minutes. `state/creature.json` holds `plan` (goal, steps, the
  step he is on, the move, `startedAt`, `endsAt`, `outcome`, `note`) and `lastReview`.
  A tick that lands while a block is running may keep it and change its steps, and it
  has to say why. A tick after the end closes it as done, partly or abandoned, and
  opens the next one. If the model does not answer, the block is settled as partly,
  with a plain reason.
- His clock is `America/New_York`. Every timestamp stays UTC. The hour and the day
  are read in New York, so his night is the owner's night, and the day turns over at
  his midnight. Checked at two instants: 02:30 UTC is 21:30 for him, and the day goes
  up one step just after 05:00 UTC.
- Repo `thatscorb98-create/rivet`, public, its own state file and workflows. Nothing
  shared with any other project or database.
- State: `state/creature.json`. One file, changed only by the workflows and
  committed with a short message.
- Mind: `scripts/mind/manifest.ts` (the island and every move), `prompt.ts` (observe
  and speak), `model.ts` (the model list and the one call), `apply.ts` (time, needs,
  the block, sleep, memory), `scripts/tick.ts` (the tick, and the answer).
- Page: `src/world.ts` (island, sea, light), `src/robot.ts` (Rivet and the wardrobe),
  `src/main.ts` (state, block, bubble, message). Built by `page.yml`, published to Pages.
- Workflows: `tick.yml` (every ten minutes, and on an issue called `tick`), `talk.yml`
  (on an issue called `talk: ...`).
- The page reads his state from the repository's own file so a tick shows up without
  rebuilding the site.
- The first CI run of `page.yml` failed at `make-icons.mjs`: an empty `public/icons/`
  is not kept by git, so the folder did not exist on a clean clone. The script now
  makes it.
- Tested locally against a stand-in model: three ticks gave three different blocks,
  each closed with a review in his words, the wardrobe change saved, a reply saved,
  and a missing key left him resting with no invented line. The real NVIDIA call was
  not run here because the key is a GitHub Actions secret and is not in this workspace.
- Page checked at 390x844 with the creature drawn and moving, the block and its steps
  in the dock, the countdown moving (6:05 to 6:02), the current step marked, and the
  composer building the exact issue link. A message has not been carried end to end,
  because that needs the owner's account to open the issue.

## Things worth knowing

- GitHub's scheduler is best effort. Ten minutes is the asked-for interval; in
  practice a tick can be a few minutes late, and the countdown can reach zero before
  the next one comes. The page waits, and says so.
- The page asks GitHub to open an issue for a message or a wake-up. That is a
  deliberate trade for having no server, and the page says so in one line.
- A message goes: page -> issue -> Actions -> model -> state file -> page. That is
  usually a minute or two, sometimes more.
- A wake-up tick that lands in the middle of a block is the case the plan has to
  handle: he can keep the block, change it and say why, or end it early.
- `actions/checkout@v4` and `actions/setup-node@v4` now run on Node 24 with a warning.
  It is harmless; the steps pass.

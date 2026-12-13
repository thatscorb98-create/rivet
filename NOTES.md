# Notes

Progress notes, newest first. The short version of how this was built.

## Awake on his own, and a page that tells you what happened

- **The ten minute job was not running.** The workflow is `active` and the
  repository is enabled, but GitHub's timer gave exactly one scheduled run
  (17:08 UTC) and then nothing for six hours, while a manual dispatch at 23:13
  worked and wrote tick 9. The timer is best effort, so it cannot be the only way
  Rivet lives.
- **The page now asks for a tick by itself.** `autoWake()` in `src/main.ts` runs
  when the page opens or comes back, and only when `lastTick` is more than 14
  minutes old. It sends the same dispatch as the nudge button, shows the plain
  line on the card, and waits for the new tick. The person taps nothing. It needs
  the key once, which the `#key=` link already keeps on the phone.
- **The card is a check-in now.** On open it shows, in order: the block he is in
  and its time left, where he is and what he is doing, one line with his goal for
  the day and `3 of 6 repaired`, then `since you last looked` with up to three of
  the things he finished, with their times. The mark is kept in `localStorage`
  (`rivet.seen.v1`) and moves when the page is hidden, so the next look starts
  from that moment.
- **The nudge is no longer the way he lives.** The button reads `nudge him now`,
  and the note under the composer says he runs on his own, about every ten
  minutes. Nothing on the page says he waits for a tap.
- **The timer file changed on purpose.** `tick.yml` gained an honest comment and
  a `run-name`, which asks GitHub to register the schedule again. A failed run
  does not stop the timer. Checked afterwards: no scheduled run came at 00:20 or
  00:30 either, and a five minute probe workflow stayed silent for seven
  minutes, so the timer for this repository is giving nothing right now. The
  page is what keeps him awake until it comes back.

## Watch him like a zoo animal, and a wake you can read

- **He faced the lens because the code told him to.** In `src/robot.ts` the
standing branch was `facing = faceCamera + sway`, so every mode turned his whole
body to the camera whenever he stopped. His facing now comes from his place:
`FACE_ANGLE` in `src/world.ts` gives each place its own heading (the bench looks
along the water, the workshop looks at the bench, the porch looks across the
yard). While walking he faces the way he goes. The camera angle is used for one
thing only: a short glance of the head, 0.55 to 1.05 s, every 6.5 to 14 s. He
never holds it.
- **The two modes now read differently.** Lock on carries the camera with him;
free leaves the camera where the person put it. In free, in the yard or on the
east side, he also takes a few short steps of his own every 6 to 15 seconds,
around his spot and never into the house.
- **The wake was silent.** A real dispatch run lands (run 49038862535 wrote tick
9 at 23:13), so the request was not the problem: the page gave the person
nothing to read while it waited. There is now one plain line on the card, under
the plan, that says what the wake is doing, and:
  - a 20 s limit on the GitHub call, so it cannot wait forever;
  - the status and GitHub's own message when it says no;
  - an issue titled `tick` as a second way in when the key cannot start a run;
  - a 4 minute wait for the tick, then `He woke · 23:13 · fastening the joint`,
    or the plain reason it did not land.
- **Checked on a phone.** 390x844, panel open and closed: the card sits under
the view, nothing overlaps. Free mode in the yard, 40 samples over 20 s: his body
was within 0.6 rad of the camera for 3 samples (walking past) and 2 or more rad
away the rest of the time. The wake path was checked with the dispatch mocked to
204 and the state file changed: the line read `He woke · 21:30 · stacking the
flat stones by the door`.

## The house, the map, and a wake that works

- **The wake was the bug.** The button opened `github.com/.../issues/new`, so on
a phone it left the page, asked for a sign-in, and waited for a person to press
submit. Nothing about that wakes a creature. It now posts one request to the
repository's own `workflow_dispatch` API from the page, shows `waking` at once,
and polls the state file every 2.5 s until the tick lands. The same call sends a
message to `talk.yml` with the text as an input, so the composer no longer opens
GitHub either.
- **The key.** A wake needs `Actions: write` on this repository, and that cannot
live in a public page. The page asks for a fine-grained key once, keeps it in
`localStorage` on that phone, and never reads it from a file. Tested with the
request intercepted (204) and a real state change on disk: `waking` appeared,
the button came back, and the new block and thought showed with no reload.
- **The place.** A house grew on the island: a porch with a step and a rail,
a kitchen with a sink and a window, a workshop with a bench, a drawer and a
wall of tools, and a bunk room with a cot. Tin covers the back room; the front
rooms still show bare rafters, which is where the six repairs are.
- **Six repairs, and they are real.** `shared/house.ts` names them once: the
loose bench screw, the bare wire ends, the porch rail joint, the front door
hinge, the cracked kitchen window, the broken downpipe. Each is a move in the
manifest and a pair of shapes in `src/house.ts`. The tick writes `fixed` and the
time into `state/creature.json`; the scene reads that file and shows the fixed
shape. Nothing is invented on the page.
- **Position.** The tick also writes `spot` (world coordinates) and `indoors`, so
the page puts him exactly where the file says, and walks him through the door
when he goes in or out.
- **The camera.** OrbitControls: one finger orbits, two fingers dollop and pan,
wheel zooms. **lock on** carries the camera with him; indoors the walls and roof
come off so he can be seen in the room. **island** resets the view. An arrow at
the edge points at him when he is off screen, and the bubble hides rather than
floating over empty sky.
- **The panel.** House work (how many of six), what he is doing now and where,
the last few finished things, and each repair with its time. All of it comes
from the state file; a missing field says "not recorded" rather than guessing.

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
- Mind: `scripts/mind/manifest.ts` (the island, the house and every move),
  `prompt.ts` (observe and speak), `model.ts` (the one NVIDIA call), `apply.ts`
  (time, needs, sleep, repairs, memory), `scripts/tick.ts` (the tick, and the
  answer to a message).
- Page: `src/world.ts` (island, house, camera), `src/house.ts` (the house and the
  six repairs), `src/robot.ts` (Rivet and the wardrobe), `src/main.ts` (state,
  bubble, wake, messages, the panel). Built by `page.yml` and published to Pages.
- Workflows: `tick.yml` (every ten minutes, and on an issue called `tick`),
  `talk.yml` (a dispatch with the message, or an issue called `talk: ...`).
- The page reads his state from the repository's own file (`state/creature.json`, raw
  from the main branch) so a tick shows up without rebuilding the site.
- Checked locally at 390x844: the house and the yard read on a phone, the panel
  lists the repairs from the file, lock-on follows him and opens the room he is
  in, the arrow appears when he is off screen, and the wake ran end to end with
  the dispatch request intercepted and a new state written by hand.
- The real NVIDIA call and the real GitHub key are still not exercised here: the
  key is an Actions secret, and the wake key only exists on the owner's phone.

## Things worth knowing

- GitHub's scheduler is best effort. Ten minutes is the asked-for interval; in
  practice a tick can be a few minutes late. The page shows when the last one was.
- A wake goes: page -> Actions dispatch -> tick -> state file -> page. That is
  usually under a minute, and the page waits for it.
- The key on the phone is a GitHub fine-grained token for this one repository with
  `Actions: Read and write`. Anyone who has that phone can start a tick; they
  cannot read or change the repository with it. Revoke it on GitHub if the phone
  is lost, and paste a new one.

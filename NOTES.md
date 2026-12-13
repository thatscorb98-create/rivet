# Notes

Progress notes, newest first. The short version of how this was built.

## Which models answer, 2026-12-13

- **Live on Corbin's key today, in this order:** `z-ai/glm-5.3-flash`,
  then `thinkingmachines/inkling-2-mini`, then `poolside/laguna-xs-2.1`. All
  three return clean JSON content with `finish_reason: stop`. These are the
  hard-coded defaults in `scripts/mind/model.ts`; no repo variable is needed.
  On a real plan call glm was too slow to answer inside 45 s, so in practice
  inkling or laguna is the model that plans the block; laguna wrote the block
  that landed at 01:58 on 2026-12-13.
- **Dead. Never call these again:** `nvidia/nemotron-3.5-bolt-e4b` (400
  DEGRADED), `nvidia/nemotron-3.5-lightning-30b-a3b` (200 but empty content: the
  reasoning trace eats the token budget and `finish_reason` is `length`),
  `nvidia/nemotron-3-ultra-550b-a55b`, `minimaxai/minimax-m3.1-flash` (400
  degraded), `mistralai/mistral-large-4-1t-a52b` (400 DEGRADED),
  `stepfun-ai/step-5-preview` (400 DEGRADED), `google/gemma-3-12b-it` and
  `google/gemma-3-4b-it` (404 on this account), `moonshotai/kimi-k3.1-pro`
  (503 queue limit). The `DEAD` pattern in `model.ts` keeps them out of the
  chain, so no tick calls them again.
- The plan call asks for 800 tokens (`max_tokens`), so a model with a thinking
  trace still has room to emit the JSON after it, and a reasoning-only answer is
  asked once more with a bigger budget. The plan call alone gets 45 seconds; the
  other calls keep 20.
- Only an answer that reads as JSON counts as a decision. A fence or a sentence
  around the object is tolerated and the object is taken out; a half-written
  object is not, and then the next model gets a turn. Anything else is a rest:
  he keeps the block he has, and no line is made up.

## Five minute blocks, a big project, and a world he is master of

- **His day is five minute blocks now.** Every tick asks the model for the next
  five minutes: two to five ordered acts, each with a place, a line in his own
  voice, a tool and a length in seconds that adds up to 300. The page walks him
  through the acts in order, so he goes from the bench to the workshop without a
  jump. `plan.acts` is the new field; `plan.goal` and `plan.steps` stay, so old
  code keeps working.
- **The call is fast and cannot freeze him.** The small model plans the block,
  the big one is kept for the first tick of his own day, and the call gives up
  after 20 seconds. A slow or failed call keeps the block he is in and writes a
  plain line; nothing waits on a spinner.
- **The wake button is gone.** The button now reads `start these 5 minutes
  again`: one tap dispatches the tick with `reset=1` and the AI decides what he
  does next. The page shows one plain line while it happens, then
  `he started again · <goal>`. He is never asked what to do.
- **He has one big thing on the go.** `state.project` is the job carried over
  days: the stone bench, a rail to the far fence, rebuilding the porch. It has
  named steps and a unit, so the card says `the stone bench · 3 of 9 stones set`.
  Small chores still happen, and they feed the project: a block either finishes a
  step or is filler.
- **He is more outward.** The prompt asks for first person, opinions and a bit of
  nerve, and every block produces a line. He says what he thinks in the bubble
  and now and then writes a short post of his own: a thought, a want, a worry.
  A finished project step or a worry can go to Corbin as the one mail of the day.
- **He paints, and the picture hangs in the workshop.** His feed pictures are
  drawn from the shapes and colours he already has - no image model - and the
  page now paints the one named in `state.picture` onto a framed canvas on the
  workshop wall.
- **He is master of his world.** `state.world` holds the sky, the light, land he
  raised, what he planted and what he built. The scene lerps the sky and fog over
  three seconds, grows plants and builds with their `grown` and `done` numbers,
  and rains with one recycled line buffer. One power use a block at most.
- **Tap the world and it answers.** A short tap raycasts the island, the house,
  the pool, the rail and the yard props: the card says what it is, what he last
  did there (from `state.places`) and what he is doing there now. A drag still
  orbits, so only a tap opens it.
- **Mood is the story.** The five feelings are always on screen: fullness,
  energy, wonder, joy and calm, each with its own colour, no pink. One plain line
  sits at the foot of the view - "Rivet is at the bench, bedding the stone in with
  grit" - and his latest line sits in a small card with its age. A bad block
  lifts `frustration`, and `calm_down` lets him stop and settle instead of
  pushing on.
- **Checked here.** `tsc --noEmit` and the build pass. On the dev server at
  390x844: five feeling bars, the bottom line following the running act, the
  thought card, the project line, three acts with the running one marked, the
  view ending exactly where the card starts with no page scroll, a tap on the
  ground opening the card, a 50 px drag not opening it, and the reset button
  sending `{ref: main, inputs: {reset: 1}}` with the button reading `asking…`.
- **Not checked here.** The real NVIDIA call and a real tick with the new prompt
  (no key in this sandbox), the timer (GitHub has been dropping scheduled runs
  for this repository), and the picture frame on a real post.

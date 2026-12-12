# Rivet

A small robot on a small island, with a mind of his own. One page, one file of
state, one scheduled job. No server, no database, no account.

- **The page** shows Rivet in a 3D scene (three.js). It reads his state and keeps
  no state of its own.
- **His state** is `state/creature.json`: mood, charge, five needs, what he is
  doing, what he is wearing, what he last said, a short memory, and the letters
  between him and his owner.
- **His day** runs in GitHub Actions. Every ten minutes a workflow reads the state,
  asks one model for one decision, applies it and commits the file. If the model
  does not answer, the state records a rest and no line is made up.
- **Talking to him** opens a GitHub issue. A workflow answers it in his voice and
  saves the answer into the same file.

## The pieces

```
state/creature.json    his life. Changed only by the workflows
src/
  main.ts              reads the state, draws the bubble, sends a message
  world.ts             the island, the sea, the light of the hour
  robot.ts             Rivet, the wardrobe, the way he moves
  style.css            the look
shared/types.ts        the shape of his state, used by the page and the mind
scripts/
  tick.ts              one tick, or one answer
  mind/manifest.ts     what exists on the island, and every move
  mind/prompt.ts       observe and speak: the words sent to the model
  mind/model.ts        the one HTTP call to NVIDIA
  mind/apply.ts        time passing, needs, sleep, memory
  fake-model.mjs       a stand-in endpoint, for testing with no key
.github/workflows/
  page.yml             builds the page and publishes it to Pages
  tick.yml             every ten minutes, and a wake-up issue
  talk.yml             an answer to a message
```

## Run it locally

```sh
npm install
npm run dev            # the page on http://localhost:3000
npm run build          # builds dist/
```

One tick, with a stand-in model instead of NVIDIA:

```sh
node scripts/fake-model.mjs &
NVIDIA_API_URL=http://127.0.0.1:8787/v1/chat/completions NVIDIA_API_KEY=test \
  npx tsx scripts/tick.ts --mode tick --state tmp/state.json
```

With a real key, export it in the shell. Never in the page, never in this repo:

```sh
export NVIDIA_API_KEY=...
npx tsx scripts/tick.ts --mode tick
```

## What it needs on GitHub

- Pages: source **GitHub Actions** (the `page` workflow does the rest).
- Actions secret `NVIDIA_API_KEY`.
- Workflow permissions: read and write, so a tick can commit his state.

That is all. No other service.

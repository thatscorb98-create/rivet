# Rivet

A small robot in a small house on a small island, with a mind of his own. One
page, one file of state, one scheduled job. No server, no database.

- **The page** shows Rivet in a 3D place (three.js): a house with a porch, a
  kitchen, a workshop and a bunk room, and a yard with a lamp, a tide pool, a
  bench, a rail and a mirror. Drag to orbit, pinch or scroll to zoom, two fingers
  to pan. **lock on** follows him; tap **free** to let go. When he is off the
  screen an arrow at the edge points at him.
- **His state** is `state/creature.json`: mood, charge, five needs, what he is
  doing and where he stands, what he is wearing, what he last said, a short
  memory, the six house repairs, the last few things he finished, and the
  letters between him and his owner. The page draws only what is in that file.
- **His day** runs in GitHub Actions. Every ten minutes a workflow reads the
  state, asks one model for one decision, applies it and commits the file. A
  house repair only counts when the tick writes it down; the scene shows the
  thing fixed because the file says so.
- **Wake and talk** happen on the page. Tapping **wake him now** asks this
  repository's own Actions for one tick, and the new thought and block appear
  without a reload. The request needs a GitHub key, made once and kept in the
  browser on that phone (see below). No key is ever in a page file.

## The pieces

```
state/creature.json    his life. Changed only by the workflows
index.html             the page, the dock, the map buttons, the key sheet
src/
  main.ts              reads the state, draws it, wakes him, shows the map
  world.ts             the island, the sea, the light, the camera
  house.ts             the house, the rooms, and the six repairs
  robot.ts             Rivet, the wardrobe, the way he moves
  style.css            the look
shared/
  types.ts             the shape of his state, used by the page and the mind
  house.ts             the six repairs, named the same way everywhere
scripts/
  tick.ts              one tick, or one answer
  mind/manifest.ts     what exists on the island, and every move
  mind/prompt.ts       observe and speak: the words sent to the model
  mind/model.ts        the one HTTP call to NVIDIA
  mind/apply.ts        time, needs, sleep, repairs, memory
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

The page reads his real state by default. For a local look at a made-up state,
pass one: `?state=/dist/demo.json`.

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
- On the phone, once: a fine-grained key for this repository only, with
  **Actions: Read and write**. The page asks for it the first time you tap wake
  or send a message, and keeps it in that browser.

That is all. No other service.

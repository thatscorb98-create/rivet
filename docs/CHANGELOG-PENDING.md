## 2026-12-13 (his nine problems, fixed together)

- `page: what he made starts right under its heading` (5391c86) The gallery is
  the first block in the more panel, above his numbers and the goal, and the
  panel is a full-height sheet that scrolls. `index.html`, `src/zoo.css`.
- `art: every painting differs from the one before` (5391c86) The subject, the
  angle, the light and the time of day come from his real hour and day and from
  how many pictures he has already made, never from a die. A title is refused if
  it matches one of the last four, and a drawing is refused if it matches the
  last four. `shared/subjects.ts`, `scripts/mind/draw.ts`, `scripts/mind/act.ts`.
- `robot: he faces the thing he works on` (5391c86) The easel, the desk and the
  board each hand back the angle he must turn to, so the canvas is in front of
  him and not behind. `src/robot.ts`, `src/enclosure.ts`.
- `yard: his house, rebuilt with real detail` (5391c86) A pitched roof with
  eaves, a door with a step and a frame, three windows with frames and sills, a
  chimney and a vent, a porch light, boards with thickness and a few worn ones.
  254 meshes, the same place and the same look. `src/house.ts`, `src/yard.ts`.
- `mind: he asks for new things again, one at a time` (5391c86) An answered or
  old request closes itself, the cooldown is twelve minutes, and a new ask is
  written from his own thought. `scripts/mind/wishes.ts`, `scripts/mind/loop.ts`.
- `mind: every thought, in his words, with the time` (5391c86) `thoughtLog` in
  `state/creature.json` holds the last 400 thoughts exactly as he wrote them,
  each with its stamp. `shared/mind.ts`, `scripts/tick.ts`.
- `mind: an open question, with room to answer it` (5391c86) A request to Corbin
  must be a question that a yes or no cannot answer, the ask card has a box for
  his own words, and the answer comes back as a new thought he carries on.
  `scripts/mind/decide.ts`, `src/enclosure.ts`, `index.html`.
- `mind: a thought carries on from the one before` (5391c86) Before a request or
  a new direction the mind reads its own log, and a check refuses a thought that
  starts a new topic. `scripts/mind/decide.ts`, `scripts/test-i.ts`.
- `page: a new shell, so the old cached copy is dropped` (d7a703a)
  `public/sw.js` cache name `rivet-5`.

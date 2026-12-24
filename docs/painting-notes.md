# Why Rivet's pictures look like circles, rectangles and triangles

Notes written before changing the painting code. The goal is a Pino-like kid drawing:
a grey card, thick wobbly black outlines, one flat bold colour in each shape, a few
big shapes that join up, one small detail that names the thing, and a hand-written
title underneath.

## What the code does today

### 1. The shapes are only four straight-edged primitives

`shared/types.ts` defines a `Shape` as one of `rect`, `tri`, `circ` or `line`.
`shared/crayon.ts` turns each one into exact corners: a rectangle is four exact
90-degree points, a circle is a regular 24-step ellipse, a triangle is three exact
points. There is no hand-drawn contour and no free polygon anywhere.

`shared/looks.ts` builds every subject from those blocks: a house is a wall
rectangle, a roof triangle, a door rectangle and a window rectangle; a person is a
rectangle body, a circle head, line arms. So even before rendering, the picture's
vocabulary is geometry, not drawing.

### 2. The fold of parts is small and each part keeps its own outline

`shared/looks.ts` describes each subject with many separate shapes (the porch has
about sixteen, the rope around twenty) and `shared/crayon.ts` fills and outlines
each shape in turn. Shapes overlap, but corners stay sharp and each part has its own
border, so the result reads as a pile of separate blocks rather than a few big
joined shapes with one outer contour.

### 3. Outlines are thin and almost straight

In `shared/crayon.ts`, `edge()` uses

```
const wobble = 0.5 + len * 0.004
const line = 2.2 + rand() * 0.9
```

On a 900 x 700 page the line is about 2.5 px wide and the side-to-side wobble is
about 1 px on a 100 px edge. Real child/Pino outlines are 6-10 px wide and wander
by several pixels, with rounded, uneven corners. Today the outlines look like thin
pencil rules printed around boxes.

### 4. The fill is a pale hatch, not one flat bold fill

`scribble()` covers every shape with two or three passes at different angles and
low alpha (`0.5`, `0.34`, ...), and the wax is deliberately "lifting" (skipping)
about 18% of marks. On top of that `MAX_DABS` is only 18,000; a full-page sky and
ground need far more marks, so `widen` stretches the passes apart by up to 4x.
The sky and ground therefore show white paper through diagonal stripes, and the
whole picture reads as a light scratchy sketch instead of bold flat colour.

### 5. The palette is muted and close to paper

`PAL_RGB` in `shared/raster.ts` and `PALETTE` in `src/picture.ts` use pale pastel
versions of the house colours (grey-green wall, pale sky, sandy cloth). On cream
paper the low contrast and scratchy fill make shapes look washed out. Pino uses
strong flat colours (violet, deep blue, bright yellow, near-black) with high
contrast against a neutral grey card.

### 6. No plan is made before drawing

`compose()` in `shared/subjects.ts` takes the subject key, runs the fixed
`paintMatter()` template and drops it on a frame. The only "seeing" text is
generated afterwards from the look's nickname (`imaginePicture`). Nothing names the
three to five shapes that make the subject readable or where each one goes, so
there is no plan for the drawing step to follow and no plan stored with the try.

### 7. The judge asks a broad question and allows up to three tries

`critique()` in `scripts/mind/art.ts` asks a long multi-part question and returns
`reads` (`yes`/`partly`/`no`) plus `works`, `weak`, `wrong`, `next`, `verdict` and
`feeling`. `settlePendingPainting()` in `scripts/mind/easel.ts` defaults to two
retries (three tries), rejects the picture if no try passes, and stores the note
without a single plain "could a person tell what this is?" verdict and one-line
reason.

## What the fix must do

1. Keep the four shape kinds for compatibility, but render them through a hand
   contour: rounded, jittered corners and a wobbly thick dark outline.
2. Fill each shape once, densely and boldly, with large enough marks that a whole
   page fits in the dab budget without hatching.
3. Use a bold, high-contrast palette and a grey card background with a hand-lettered
   title under the picture.
4. Plan first: name the subject, the three to five shapes that make it read and
   where each goes; store that plan with the drawing and with the paint try.
5. Judge with one plain question ("Could a person tell what this is meant to be
   without the title?"), store `couldTell` and a one-line `tellReason` in each try.
   On `no`, redraw once with that reason in front of Rivet, then keep the better of
   the two attempts.

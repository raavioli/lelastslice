---
id: doc-16
title: LLS-171 Campus ground, flags, pond and shadows
type: specification
created_date: '2026-12-25 12:00'
---

Status: spec for LLS-171 slice 3, the ground slice, built 2026-12-25. It
states the stone flags, the pond and the shadows laid on the peninsula of
doc-14 and the life layer of doc-15. Out of this slice: a path to every door,
Market Street, paving on a roundabout, a yard or a forecourt, beach
furniture, an outlet stream, fountain jets, a shadow for anything that moves
or for a person, a lamp, a seat, a signpost, a boat, a pier or the
breakwater, a shadow drawn on a wall, a roof or the water, a time of day, any
change to a building's drawing, the raised crust, label work (slice 6) and
the walking character (slice 7).

Founder rulings, 2026-12-25: the Meditation Room keeps its own stone lily
pool, and the new pond sits beside it; movers cast no shadow in this slice.

## Behaviour

- Paving: the plaza disc and the four footpath rects are one material, the
  grid paint `PAVER` (`pieces/ground/paving.ts`): flags 1 by 1 world unit,
  joints 0.08 wide, `C.doughTint` flags and `shade(C.dough, 0.1)` joints,
  anchored at the world origin so both share one lattice. The quay stays
  stone and nothing else is paved. `PATHS`, `APRON` and `walkable` do not
  change. Rules: `plaza-is-paved`, `paths-are-paved`.
- The pond (`pieces/ground/pond.ts`): one inert ground sheet `pond`, flat at
  the land top, on the lawn just east of the Meditation Room, in both bands.
  Five shapes in order: bank (`C.sand`), far inner bank, water
  (`C.shallows`), deep water (`C.sea`) and three lily pads (`C.basil`). The
  water is the edge drawn in 0.4 and moved 0.25 toward the viewer on both
  axes, so it reads as lying below the lawn (`pond-water-sits-low`). The
  ring lies on the lawn (`pond-on-the-lawn`) and the pads lie clear of the
  water's edge (`pads-clear-of-the-edge`). `POND_KEEP_CLEAR` keeps trees off
  it (`world-trees-off-the-pond`); the 102 trees do not change (measured:
  the ids and boxes of the demo and fullest campus are identical before and
  after).
- Reeds, near band only: three clumps of one shape each, on the bank only
  (`reeds-on-the-bank`). The duck, near band only: one mover of two shapes
  paddling 8 units along x at 0.4 units a second on the deep water only
  (`duck-stays-on-the-water`); under reduced motion it floats still.
- Shadows (`pieces/ground/shadow.ts`): one sun, `SUN` x 0.62 and y -0.34
  (`sun-from-the-screen-left`), so a shadow falls to the right on screen and a
  little toward the viewer, beside the wall drawn dark. One inert sheet
  `shadows` of one polygon, ink at alpha 0.2 (`shadow-is-one-polygon`), the
  last ground sheet (`shadows-over-every-ground`), the same in both bands
  and both motion modes. A ring with a point off the land is left out
  (`shadow-stays-on-land`). Who casts, from `campusCasters` in `world.ts`,
  and the shape each one throws from (a rect is a hull of its footprint and
  its shadow; an ellipse or circle is 8 points, 16 for the fountain and 32 for
  the Stadium's bowl, as the bowl is drawn):
  - each hall, rect, its box, height 5;
  - the Registrar's Office, rect, its whole lot, which its roof covers,
    height 5;
  - the Stadium, an ellipse (`rx` and `ry`) about the middle of its bowl,
    each radius half the bowl's side less 0.2, the bowl being the lot less
    the 2.6 forecourt on the door side, height 5, 32 points (rule
    `stadium-shadow-from-the-bowl`);
  - the Library, rect, the lot less the 2.4 of steps on the door side,
    height 3.6; the Pizza Center and the Coffee Shop, rect, the lot less the
    2.4 front (awning) on the door side, height 3.6 (rule
    `shadow-from-the-drawn-body`);
  - the Meditation Room's pavilion, rect `{ x0: s.x + 0.1, y0: s.y - 6.7,
    x1: s.x + 6.7, y1: s.y - 1.1 }` for its site `s`, height 3.3;
  - each house, rect, height 2.6;
  - the lighthouse, rect, 1.5 each way about its foot so the shadow joins the
    tower's base, height 6 (rule `lighthouse-shadow-joins-the-base`);
  - the fountain, circle at (0, 0), radius 3.6, height 1.5;
  - the parked van, rect, 2.5 along its axis and 0.95 across each way from
    its middle, height 2.25;
  - each tree, circle about the middle of its box, radius 1.9 and height 2.2
    (a cypress 0.9 and 1).
  The Hang Out, the pool and the garden are flat and cast nothing. The shadow
  polygon is the same for any motion mode (`shadows-know-no-motion`). The
  demo campus has 119 casters and 1190 points in the polygon; the fullest
  campus 134 and 1310, under a ceiling of 1400
  (`shadow-points-under-ceiling`).
- The draw list gains two small things: a grid paint's `joint` (the stroke
  width of its lines, `grid-joint-width`) and a polygon's `alpha`
  (`poly-alpha-is-fill-opacity`). The sheet order gains `pond` before `paths`
  (`pond-under-the-footpath`) and `shadows` last.
- All of it is scenery: no role, no tab stop, no name, `pointer-events: none`.
  Nothing takes a click, a focus or a name.
- No new palette token.

## Budget

- Far band elements stay under `CEILING` 3140 of `e2e/render-budget.spec.ts`
  (hard stop above 3100). The draw list ceilings of
  `fullcanvas.world.test.ts` follow the measured counts plus 5: 435 near and
  401 far.
- Time to the map on a slow machine: no more than 5 in 100 over the figure
  before. A drag on a slow phone: the 95th centile frame gap no more than the
  larger of 2 ms and 10 in 100 over the figure before
  (`e2e/slowmachine.spec.ts`, opt in with `E2E_SLOW=1`; the drag is 40 moves
  of 6 px down the map).

## Tests

- Unit: `shadow.test.ts` (S1 to S6, S6 the ellipse form), `pond.test.ts` (O1 to O3),
  `reeds.test.ts` (R1), `duck.test.ts` (D1), the paving checks in
  `world.test.ts` and `paths.test.ts`, F1, F2, G1 to G4, M1 (each caster inside its drawn body, for a door on y and on x), L6 (no shadow on the pond bank) and L7 (the lighthouse shadow joins its base) in `world.test.ts`,
  T7 and G5 in `fullcanvas.world.test.ts`, E1 and E2 in `IsoCampus.test.tsx`.
- `e2e/ground.spec.ts`, at 1280 by 800 and 390 by 844: far band pond, shadow
  polygon at 0.2 and flags; near band reeds and a running duck; reduced
  motion (no mover, the picture holds still); scenery only; a click on the
  Pizza Center still lands; axe with motion and without.
- Each rule tag in the code has a negative control run through
  `.github/scripts/rule-control.mjs`.

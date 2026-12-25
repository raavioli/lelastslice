---
id: doc-14
title: LLS-171 Campus peninsula ground
type: specification
created_date: '2026-12-24 16:00'
---

Status: spec for LLS-171 slice 1 (land, coast, harbour, trees), built
2026-12-24. It states the ground of the campus now that the archipelago is
gone. It replaces the ground rules of doc-5 (the islands, their shores, the
bridges, the docks, the islet and the plot islands). Everything else in doc-5
stands: the lattice, the lots, the halls, the roads' widths, the labels, the
camera and the click path. Where this spec and doc-5 differ on the ground,
this spec wins.

Out of this slice, by design: a raised crust (slice 4), paths, plaza paving,
a pond and shadows (slice 2), any new or restyled building (slice 3), people,
smoke, boat wakes and a dashed ferry course (slice 5), label work and a text
list of places (slice 6), a walking character (slice 7).

## The land

1. The campus stands on one landmass shaped as a slice of pizza: a crust
   arc on the far coast, the tip toward the viewer, a neck and a small
   mainland at the top right, a harbour basin at the lower left and Cove
   Beach on the east coast.
2. The land is data: a closed ring of 29 control points
   (`LAND_OUTLINE` in `apps/web/src/iso/pieces/ground/land.ts`) smoothed by
   two passes of corner cutting, with sharp corners kept, into `LAND_RING`
   of 101 points. It does not cross itself. The land is about 302 world
   units wide and 278 tall.
3. Tiles of 4 world units are derived from the ring and used for two things
   only: the flood fill that proves the land is one piece (3970 tiles, all
   reached from the plaza), and the grid the groves are sown on.
4. `onLand`, `coastDistance`, `onLawn`, `inCrust` and `inBeach` answer
   every question about where land is. The lawn ring is the land ring set
   3 units in. The crust band is 8 units wide from the west end to the east
   end of the far coast; the beach band is 12 units wide along Cove Beach.
5. The frame of the campus (`layout.frame`) is the boxes of every ring
   point and of everything that stands. The first frame and "Whole campus"
   fit `layout.built`, which leaves out the neck and the mainland (it
   keeps the ring points whose `y` is minus 130 or more). The sea is the bounds of the ring grown
   by 40.

## The slots

1. A school may stand on five slots only, in slot order: (-1, 0), (0, -1),
   (0, 1), (-1, -1), (1, 1). A school seats four halls.
2. A school on any other slot, and a hall past the fourth, is left off the
   campus with one `console.warn` for each school or course
   (`school-on-the-land`, `school-seats-four`). This hides content: a sixth
   school or a fifth course needs a founder ruling and a rule in
   `packages/course-format` before it ships.
3. The free slots of the five are the empty plots, in slot order. The demo
   has two (slots (-1, -1) and (1, 1)); `courses/campus.json` has three.
4. A school draws its yard, a rectangle round its roundabout and its halls
   grown by 5. A plot draws its ground, the rect of its first lot grown by
   1.5. Both are ground sheets that carry the click of their school or plot.
5. Lots, doors and the place of every existing building are unchanged. The
   Meditation Room stands at (104, 104).
6. Adding a school is still a data change only: the yard, halls, roads and
   the plot it takes follow with no code.

## The roads

The network is six fixed roads, whatever slots are shown: `trunk/x` (from
-132 to 114), `trunk/y` (from -206 to 93) and half of ring road 1, four
stretches (`ring/1/x/low`, `ring/1/y/low`, `ring/1/x/high`,
`ring/1/y/high`). Every road and its kerbs lie on the land. There is no road
over water and no bridge. Prerequisite roads are unchanged. The four buses
run on these roads (`bus-3` on the line x = 64 from y = 22, `bus-4` on the
line y = 0 from x = 96).

## Ground sheets

Ground sheets are flat and painted before everything that stands, in this
order (`SHEET_ORDER` in `world.ts`): `coast/shallows`, `waves`,
`coast/cliff`, `coast/sand`, `land`, `coast/beach`, `yard/<school>`,
`plot/<n>`, `crust`, `quay`, `pond`, `paths`, `roads/ground`, the
prerequisite roads, `plaza`, `shadows`. A ground sheet that has no place in the list is an error
(`sheet-has-a-rank`). They are not depth sorted, so nothing that stands may
be placed behind and below the cliff, the quay face or the crust.

| Sheet | Shapes | What it is |
| --- | --- | --- |
| `coast/shallows` | 3 | the land ring filled pale, a wide pale stroke, the basin water, the foam line |
| `waves` | 1 | the sea marks, on water only |
| `coast/cliff` | 2 | the side of the land on the two near coasts, and its water line |
| `coast/sand` | 1 | the land ring as a sand rim |
| `land` | 1 | the lawn ring |
| `coast/beach` | 1 | Cove Beach |
| `yard/<school>` | 1 | the school yard, picked as the school |
| `plot/<n>` | 2 | the plot ground with its dashed string line and four pegs, picked as the plot |
| `crust` | 2 | the golden crust band and its ticks, flat |
| `quay` | 5 | the stone apron, face, course, bollards and ladder of the basin |

All but the yards, the plots and the prerequisite roads are `inert`.

## What stands

Standing items are depth sorted by `assemble`, all `inert`:

- The breakwater of the basin: two arms (`breakwater/arm-y`,
  `breakwater/arm-x`) and a beacon (`breakwater/beacon`). The two arms and
  the beacon share no volume. The basin has one mouth.
- Two piers (`pier/ferry` beside Cove Beach, `pier/marina` out from the
  quay) and two buoys at the mouth (`buoy/mouth-tomato` at (6, 146),
  `buoy/mouth-basil` at (29, 146); slice 2 moved them apart so that a
  boat can pass each way), and the lighthouse on the tip at (146, 146).
- Three houses on the mainland (`mainland/house-1` to `-3`), with no label.
- Trees, in 19 groves (`GROVES` in `trees.ts`) of three kinds: pine,
  broadleaf and cypress. A tree has three shapes, a trunk, a dark crown
  and a light patch, and no shadow. The groves hold 102 trees (39 pine, 47
  broadleaf, 16 cypress), measured in the engine on 2026-12-24, under the
  cap `MAX_TREES` of 110. A tree stands where all four corners of its box
  are on the lawn, outside the crust and beach bands, clear of every road,
  building, door strip (the strip from a door wall 8 units out), roundabout,
  the plaza, plot, quay apron, footpaths and the strip of lamps and seats
  beside the walk (slice 2, doc-15), lighthouse and house, and apart from
  every other tree (`trees-stand-on-the-lawn`, `trees-off-the-door-strip`,
  `trees-stand-apart`, `world-trees-under-cap`, `world-trees-off-the-paths`).
- Boats and buses. Ten boats keep their drawings and straight runs. Three
  boats stay moored inside the basin (`fishing-boat-1`, `fishing-boat-3`,
  `row-boat-1`); every boat is afloat and at least 2 units off every coast,
  and none is behind the far coast. `ferry-1` at (136, 10) was moved off
  the table of the build spec by the builder of slice 1 and kept by the
  founder. Slice 2 gave the mouth its traffic: `sail-boat-1` at (13, 122)
  runs 44 up y and leaves the basin by the mouth, `fishing-boat-2` at
  (21, 166) runs 40 down y (`by` below 0, drawn heading that way) and comes
  home through it, `row-boat-1` is at (-3, 122).

## Colour

Nine palette entries were added to `C` in `shapes.ts` and to
`apps/web/src/design/tokens.css`, and `tokens.test.ts` holds each pair:
`sand`, `shallows`, `stone`, `stone-side`, `stone-dark`, `leaf-light`,
`pine`, `pine-light` and `bark`. No other hex value is written in the
drawing code.

## Reaching the ground

Every school, course hall, place, plot and prerequisite road keeps its
click, keyboard and screen reader path, and its target id and name. The one
change is plots 3 to 8, which are gone from the demo: only the free slots
of the five are plots. A click on open lawn, sand, crust, quay or sea picks
nothing.

## Size of the first frame

The peninsula makes the first frame about a quarter smaller at 1280 pixels
(2.71 to 2.85 pixels for each iso unit, against 3.5 or more). The founder
accepted this on 2026-12-24. At 390 pixels the whole slice, crust to tip,
is in the first frame. The near band now takes two wheel steps from the
first frame, not one.

## Render budget

- Draw list of the demo campus, in `fullcanvas.world.test.ts`: 378 items in
  the near band and 373 in the far band, 18 of them ground sheets, measured
  2026-12-24. The ceilings are the counts plus 5.
- DOM nodes inside the campus SVG on `/demo` at 1280 by 800 on the first
  render (`e2e/render-budget.spec.ts`): the ceiling is the measured count
  plus 2 in 100, rounded up to the next 10. The count and the date are in
  the comment there.

## Tests

- `land.test.ts` (L1 to L6): the ring, one piece, land and water, the lawn,
  the bands, determinism.
- One test beside each piece, each through `checkPiece` with the counts
  above; `breakwater.test.ts` holds the depth tests of a basin boat against
  the arms, `pier.test.ts` the ferry against its pier.
- `trees.test.ts` (T1 to T5), `layout.test.ts` (Y1 to Y8),
  `world.test.ts` and `fullcanvas.world.test.ts` (W1 to W9),
  `names.edge.world.test.ts` (no name lies across a roof at 390 by 844 and
  1280 by 800), `pick.test.ts` (P1, P2), `boats.test.ts` (B1 to B3) and
  `ecoBus.test.ts`.
- `e2e/peninsula.spec.ts`: the ground sheets are present and no island,
  shore or bridge is, a click and the keyboard reach a school and a plot,
  every button has a name, and axe finds nothing serious.

Every rule above ends its line in code with `// rule: <name>` and has a
negative control (`.github/scripts/rule-control.mjs`).

Slice 3 laid the plaza and footpath in stone flags, added the pond and one shadow sheet: see doc-16.

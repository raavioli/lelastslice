---
name: lls-iso-canvas
description: Use for any change to the isometric campus in apps/web/src/iso, whether the SVG scene, camera, depth order, hit testing and picking, labels, fade, layout, the peninsula ground pieces or the sea backdrop. Gives the projection maths, units, depth rule, click path, draw list and randomness conventions as the code has them, the tests that guard each, and a fixed viewport screenshot check.
---

# LLS isometric campus

Written from the code in `apps/web/src/iso`. Every claim names its file and
function, never a line.
Where the code does not say, this skill says so. Read the file before relying on
a detail.
The ground of the campus (one peninsula, its coast, harbour, quay and
trees) is specified in
`backlog/docs/specs/doc-14 - LLS-171-Campus-peninsula-ground.md`; the lattice,
lots, halls, roads, labels, camera and click path in
`backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md`, whose island,
shore, bridge and dock parts doc-14 replaced; the life layer in
`backlog/docs/specs/doc-15 - LLS-171-Campus-life-layer.md`; and the plaza
and footpath flags, the pond and the shadows in
`backlog/docs/specs/doc-16 - LLS-171-Campus-ground-flags-pond-shadows.md`; and
the planned schools (staked sites, slabs, names and the school card) in
`backlog/docs/specs/doc-17 - LLS-181-Campus-catalogue-planned-schools-on-the-map.md`.
Where this skill and those specs differ on behaviour, the specs win (doc-14
over doc-5 on the ground, doc-16 over doc-14 on paving, the pond and shadows,
doc-17 over doc-5 on plot names) and this skill is fixed.

## What it is

- The campus is drawn by SVG only. There is no `<canvas>` and no graphics
  library
  (`IsoCampus.test.tsx`, "draws the SVG campus whatever the URL asks";
  `e2e/renderer.spec.ts`).
- Pipeline: catalogue -> `buildCampusLayout` (`layout.ts`), which puts each
  school's yard, roundabout and halls on the peninsula at its lattice slot ->
  parts from `world.ts`
  (`campusPart`, `roadsPart`, `civicPart`, `buildingPart`, `channelPart`,
  and the life layer's `lifePart` and `lifeDetailPart`),
  which assemble the pieces of `pieces/` -> `assemble` (`world.ts`)
  -> a `World` with `targets`, `items` in painter's order, `labels` ->
  `SvgScene` (`svg/SvgScene.tsx`).
- The lattice: one slot every 64 world units along x and along y.
  A school's slot comes from its data (`slot: { i, j }` in `campus.json`).
  The land seats five schools, on `LAND_SLOTS` of `slots.ts` in slot order
  ((-1, 0), (0, -1), (0, 1), (-1, -1), (1, 1)), four halls each. The empty
  plots drawn are the `freeLandSlots` no school holds, plus the annex sites
  when a plan has more schools than free slots (doc-17). A school on any other
  slot, and a hall past the fourth, is left off the campus with one
  `console.warn` (`school-on-the-land`, `school-seats-four` in `layout.ts`).
  `slotOrder` stays the one replaceable rule for which slot comes next.
  Slots (0, 0), the plaza, and (1, 0), the places, are reserved.
- The plan is optional input (doc-17). `buildCampusLayout(c, amenities, plan?)`
  and `IsoCampus` (`plan?: PlanOnMap`, from `planSites.ts` `planOnMap`, which
  joins the product page's `planView` to the drawn catalogue) do exactly what
  they did with no plan when none is given (`plan-is-optional`). With a plan,
  each planned school with no drawn school takes a plot: the free land slots
  first (`planned-takes-slots-first`), then the fixed `ANNEX_SITES` of
  `pieces/ground/annex.ts` (six rects of 23 by 17 on the lawn, proved clear by
  `annex.test.ts`, `annex-clear-of-the-campus`), which are plots with no `slot`
  and no signpost. A planned school past the last site is left off with one
  `console.warn`. An open school with fewer than four halls and courses still
  to come gets `layout.slabs`, a strip of its yard in front of its halls, one row
  with a gap for the trunk road (`yard-slabs-need-a-free-lot`,
  `yard-slabs-in-front-of-the-halls`).
  A planned course is a stone slab (`pieces/ground/slabs.ts`, `slabRings`, at
  most 15), never a hall or a sign.
- The pieces: each coast, land, yard, plot ground, quay, breakwater, pier,
  buoy, tree, road, signpost, boat, bus and hall is one module under
  `pieces/` (`pieces/ground`,
  `pieces/roads`, `pieces/movers`), a pure function from its inputs to draw
  list items, with its own test file. The spec's piece catalogue gives each
  piece its count of shapes. Adding a school or a course is a data change
  only: write no drawing code for one school.
- `IsoCampus.tsx` owns the camera state, the fly animation, wheel and drag, and
  the fade CSS variables.
  `places.ts` builds the amenities; `placeSpecs.ts` is their data; `interior.ts`
  is classroom furniture.

## Projection and axes (`iso.ts`)

- World: x runs to the lower right of the screen, y to the lower left, z up.
- `project(x, y, z)` = `(x - y, (x + y) / 2 - z * ZS)`. One unit along x or y is
  a 2 by 1 diamond edge.
- `ZS = sqrt(1.5)` makes the projection truly orthographic; `iso.test.ts` checks
  the rows are orthogonal and equal length.
- `unproject(sx, sy, z)` returns the world point on the horizontal plane at
  height z. It needs z; a screen point alone has no single world point.
- Boxes are `Box3` = origin corner `x, y, z` plus `w` (along x), `d` (along y),
  `h` (up). `screenBounds` bounds a box's projection.
- Units: "world units" for geometry, "iso units" for projected coordinates,
  pixels only after the camera.
  The code never names a real world unit for one world unit (unclear). Layout
  constants (`layout.ts`): tile `T = 8`, building `BW = 20` by `BD = 14`,
  `WALL_H = 3.6`, `ROAD_W = 2.5`.
- Draw list coordinates are iso units. Pixels: `px = (p - cam.c) * cam.s +
  viewport / 2` (`drawlist.ts` header; `pick.ts` `pickAt` inverts it).
- Everything that stands on land stands on the land top, 1.5 world units
  above the water (`ISLAND_TOP` in `pieces/ground/island.ts`, which also
  holds `TILE`, `joinRings`, `ribbon` and `mix`). Classrooms, the
  Registrar's Office and the amenities are drawn as if their ground were at
  z = 0 and then raised by `raise` in `world.ts`.
- A flat thing on the water or on the land top is a ground sheet (see "Draw
  list"), not a thin z slice among the standing boxes. Make a new decal a
  ground sheet.
- Pattern paints (`Paint` in `drawlist.ts`) are in world units, mapped to iso
  with the matrix `[1 0.5 -1 0.5 0 0]`. The grid paint takes an optional
  `joint`, the width of a grid line in world units (default `cell * 0.02`);
  a checker ignores it, and a joint is part of the pattern id.

## Camera (`camera.ts`, `overlay.ts`)

- `Cam = { cx, cy, s }`: the iso point at the viewport centre, and pixels per
  iso unit. `s` is clamped to `MIN_S` 1 .. `MAX_S` 400.
- `frameCam` and `frameIn` fit a world box (`fill` default 0.86) into the
  viewport or a part of it. `targetCam` (`overlay.ts`) frames a target with fill
  1 (campus), 0.7 (item), 0.9 (other), over the whole map; a planned target
  (doc-17) is framed in the map above the docked card under 600 pixels, and
  left of the side card from 600 up (`targetView`).
- The campus frame (`layout.frame`) covers every point of the land ring
  (`LAND_RING`, one point box for each) and every building, fitted to their
  projected bounds and not to one world box around them. `clampCam` keeps
  the camera centre over that frame, and the wheel's zoom floor is 0.8 of
  its fitted scale; `backdrop.iso.test.tsx` checks the drag. Beside it
  `layout.built` is the same with the ring points of the neck and the
  mainland left out (`y` below `MAINLAND_Y`): the first frame and "Whole
  campus" fit it, and it is the `campus` target's frame
  (`built-frame-leaves-out-the-mainland`).
- The zoom band is `far` while `s` is below `LOD_FAR`, 5 pixels per iso
  unit, and `near` from there up. In the far band the near detail is not
  in the DOM, and it is never hidden with CSS: the door kit of every hall
  is left out of `world.items`, and course names, which are `world.labels`
  and not draw list items, are left out by `visibleLabels` (`labels.ts`).
  A civic name (`civic: true`: the Registrar's Office and the places)
  shows in the far band too, once its building is `minPx` wide on screen
  (both rules hold: `minPx` says whether it shows, and the 12 pixel floor
  (`LEAST_SCHOOL_PX`, further down) says how small it is written),
  and an empty plot's "new school" shows in the far band only while that
  plot is the picked one (LLS-163); the name of a plot that holds a planned
  school (`Label.planned`) shows in the far band whether picked or not
  (`planned-name-shows-far`), as its title, or as its plan code `Label.code` on
  a view under 600 pixels wide (`planned-name-is-code-when-narrow`), and
  `declutter` ranks it after the drawn school names and before every course,
  civic, room and item name (`planned-name-outranks-civic-names`), never moves
  it aside, and writes the code where the title has no clear place
  (`planned-name-falls-back-to-its-code`,
  `planned-name-settles-on-its-code`). The map element carries the band as
  `data-band`.
- `flight` is the van Wijk and Nuij smooth zoom path; `ease` shapes time.
  `IsoCampus.tsx` `flyTo` takes 450 to 2400 ms, and jumps at once under
  `prefers-reduced-motion`.
- The first frame fits the built campus frame with fill 1, set once in a layout
  effect (`IsoCampus.tsx`). Later world rebuilds keep the camera. At 1280
  by 800 with the demo fixture it is in the far band, about 2.8 pixels for
  each iso unit (founder ruling 2026-12-24: the peninsula makes it about a
  quarter smaller than the islands did), so the near band takes two wheel
  steps.

## Depth order (`depth.ts`)

- The viewer looks along `(1, 1, 1 / ZS)`; `depthOf` = `x + y + z / ZS`, larger
  is nearer and drawn later.
- `compareBoxes(a, b)`: a box wholly on the low side of an axis (x, y or z) is
  behind. Opposite separations on two axes mean "no constraint".
  Interpenetrating boxes fall back to `centreDepth`.
- `depthSort(boxes)` returns indices back to front: edges only between pairs
  whose `screenBounds` overlap (swept along screen x), a topological order, ties
  and cycles broken by centre depth with a min heap.
- `assemble` paints the ground sheets first, in their own fixed order, and
  sorts the `box` of every other item once. So the `box` of an item that
  stands must truly bound what it paints, or it sorts wrongly. `World.ground`
  is the number of ground sheets at the front of `World.items`.
- Tests: `depth.test.ts` ("is independent of input order", "beats a naive centre
  depth sort where that sort is wrong"). The ground sheets are painted first,
  and no two boxes of what stands share volume (`world.test.ts`, "paints the
  ground sheets first", "has no interpenetrating boxes among what stands").

## Draw list (`drawlist.ts`, `shapes.ts`, `svg/SvgScene.tsx`)

- A `DrawItem` = `id`, `box`, `shapes`, and optional `hit`, `primary`, `fade`,
  `inert`, `channel`. Items are in painter's order; shapes inside an item paint
  in array order.
- `Shape` kinds: `poly` (closed, optional `hatch`), `line` (open), `text`
  (affine matrix `m`, `font` body or display). `Stroke.unit` is `'px'` (same
  screen width at every zoom, `vectorEffect`) or `'iso'`.
- `shapes.ts` has the palette `C` (checked against the design tokens by
  `tokens.test.ts`), `shade`, and builders such as `flat`. Use the palette, not
  new hex values.
- `SvgScene` memoises per item, so a camera move re-renders no items. The camera
  is applied outside it; do not put camera values into item props.
- `inert: true` is scenery: `pointer-events: none`, a click goes through.
  `channel` ties an item to a course's selected season (`data-ch`).
- `AMP` in `world.ts` is the wobble amplitude per kind of thing; `item()` in
  `world.ts` applies `jitterShapes`. What stands outside is drawn crisp, with
  no wobble and no hatching: the halls (`HALL_AMP` 0), the places, the
  Registrar's Office, the plaza, its fountain and its lamps (`CRISP` in
  `world.ts`), and every piece of the peninsula ground (amplitude 0). The
  roads and the classroom inside a hall keep their wobble (doc-5, "The A4
  look", item 2).
- Ground sheets are flat and painted before everything that stands, in this
  order (`SHEET_ORDER` in `world.ts`): `coast/shallows`, waves, `coast/cliff`,
  `coast/sand`, `land` (the lawn), `coast/beach`, `yard/<school>`,
  `plot/<n>`, `slabs/<school>`, `crust`, `quay`, `pond`, `paths` (the
  footpaths), the road
  ground, prerequisite roads (each in its own lane), the plaza's paving, and
  last `shadows`, so a shadow lies over lawn, flags, roads and plaza and under
  every wall, person and vehicle (`shadows-over-every-ground`). A part hands
  them over as
  `Part.sheets`; a sheet with no place in the list throws
  (`sheet-has-a-rank`). They are not depth sorted, so nothing that stands
  may sit behind and below the cliff, the quay face or the crust. A school's
  yard carries its school's `hit`, and an empty plot's ground its plot's (a
  plot that holds a planned school has a third shape, one stone polygon of all
  its slabs with no outline, so a school's slabs are one element; the slabs of
  an open school are their own sheet `slabs/<school>`, one polygon, hit
  `more:<school>`); each
  is picked as every item is (see "From a click to a place"), with no tile
  lookup. All the other sheets are `inert`. The pond sheet is five flat
  shapes on the lawn (`pieces/ground/pond.ts`, with `onPondBank` and
  `onDeepWater`; its three reeds and one duck are near band detail in
  `lifeDetailPart`, drawn by `reeds()` and `ducks()`); the shadow sheet is
  one polygon of ink at alpha 0.2 that
  `joinRings` makes from one ring for each caster, so no shadow darkens twice
  (`pieces/ground/shadow.ts`, `SUN`, and `campusCasters` in `world.ts`, which
  lists who casts: halls, the Registrar's Office, the Library, the Pizza
  Center and the Coffee Shop from their drawn bodies without the forecourt,
  the Stadium as an ellipse of its bowl (the `Caster` form with `rx` and
  `ry`), the Meditation Room's pavilion, houses, trees, the lighthouse on
  its base, the fountain and the parked van, and nothing that moves). A
  shadow ring with a
  point off the land is left out whole, since a sheet cannot be clipped. The
  plaza and the footpath share one grid paint, `PAVER`
  (`pieces/ground/paving.ts`). The land is a polygon ring
  (`LAND_OUTLINE`, smoothed to `LAND_RING` in `pieces/ground/land.ts`),
  with `onLand`, `coastDistance`, `onLawn`, `inCrust` and `inBeach` as the
  one place that says where land is; tiles are derived from it only for the
  flood fill test and the tree grid. The draw list has polygons only: no
  curve and no clip path, so the coast is a corner cut polygon and the
  shallows a wide stroke. A `poly` may carry `alpha`, written as
  `fill-opacity` on that one polygon (`poly-alpha-is-fill-opacity`); only the
  shadow polygon uses it, and there is no group opacity.
- What stands on the peninsula, all `inert` and depth sorted: the
  breakwater arms and beacon, the two piers, the two mouth buoys, the
  lighthouse, the mainland houses and the trees. Trees are sown by
  `treeSites` (`pieces/ground/trees.ts`) from the groves in `GROVES`, at most
  `MAX_TREES`, none on a road, a building, a door strip or another tree.
  A boat is kept afloat 2 units off every coast, from the fixed `BERTHS`
  (`pieces/movers/boats.ts`); a mover runs one straight line, up or down an
  axis x, y or z (`Run` in `pieces/movers/mover.ts`: `by` below 0 on x and
  y runs down the axis and the piece draws it heading that way; `phase` is
  the share of its cycle a mover has behind it when the page opens, written
  as a negative `--run-d` by `runStyle`, so no mover waits at its start).
- The harbour mouth is `MOUTH` in `world.ts`, `{ x0: 6, x1: 29, y: 146 }`,
  with the buoys at (6, 146) and (29, 146): wide enough for the sailboat
  (5.3) and the fishing boat (6.0) to pass each way, each keeping to its
  right.
- The life layer (doc-15, LLS-171 slice 2) is scenery on top of the land:
  walkers, standing people, scooters, vans, gulls, chimney smoke, seats,
  lamps and crates, plus lit hall windows and the Pizza Center's kitchen
  door. It comes in two parts. `lifePart` is drawn in both zoom bands;
  `lifeDetailPart` (seats, standing people, crates, the plaza walkers, ten
  lamps, the pond's three reeds and its duck) only in the near band, left
  out of the draw list and never
  hidden (`life-detail-near-only`). `campusPart` does not know the band.
  Every piece is inert, unnamed and outside the tab order, and every
  route is data whose run box shares no volume with any other box.
  Walkers keep to `walkable` ground (`pieces/ground/paths.ts`), gulls
  fly above `GULL_FLOOR`, scooters keep right.
- Boats and buses are `inert` scenery. They move by a CSS transform on
  their own element only; a frame of motion rebuilds no draw list and
  renders nothing in React. A mover's `box` bounds its whole run; a bus
  box stays between the kerbs and above the land top, so it overlaps
  no static item's box. Under
  `prefers-reduced-motion` each stands in its still frame, which is its
  place in the draw list.
- The render budget counts DOM nodes inside the "Campus map" SVG on the
  first render (`e2e/render-budget.spec.ts`). Every shape and every item
  `<g>` counts, so check a piece's count against the spec's catalogue
  before adding a shape.

## From a click to a place

- At runtime it is plain DOM: each item with a `hit` is a `<g>` whose `onClick`
  calls `onPick(hit)` (`SvgScene` `Item`). The `primary` item also gets
  `role="button"`, `tabIndex`, `aria-label`, and pointer and focus tooltip
  handlers. `IsoCampus.tsx` `flyTo` then moves the camera; a target with `visit`
  opens its route on arrival, one with `opens` opens a window via
  `onOpenWindow`.
  Back or Forward during a flight to a target with `visit` stops it without
  navigating (`IsoCampus` `stopToken`, which `CampusPage` answers from the data
  router's POP count); a flight to a course building, Whole campus or Back out
  ignores them. Unmounting `IsoCampus` cancels any pending frame. A link or a
  window closing does not stop a flight.
  The keyboard focus ring is not in the scene: it is one HTML `.focus-mark`
  over the stage (`IsoCampus` `placeMark`, box from `focusRing.ts` `ringBox`),
  because anything drawn in the svg hides under a roof or a nearer building
  and shrinks with the camera. It is placed through a ref on focus, blur, a key
  release inside the map and every camera change, never through state. Tests: `focusRing.test.ts`,
  `IsoCampus.test.tsx`, `e2e/focus-ring.spec.ts` (counts pixels at every Tab
  stop).
- `Target` (`world.ts`) has `id`, `level`, `name`, `frame` (what the camera
  frames), `parent`, `comingSoon`, `visit`, `opens`, and `planned` (`code`,
  `title`, `n`, `open`) on the plot of a planned school (`plot:<n>`) and on the
  slabs of an open school (`more:<school>`).
- The school card (`SchoolCard.tsx`, doc-17): `IsoCampus` holds the planned
  target a flight went to (`card`; every flight sets or clears it, so a pick
  elsewhere, "Back out" and "Whole campus" close it) and draws the card in the
  stage, outside the svg, while it is still the picked target. Focus moves to
  its `h2`; Escape inside it and Close return focus to the site's button
  (`card-returns-focus`). Planned courses in it are plain text
  (`planned-tile-not-pressable`); a link "The whole university" goes to
  `/place/pizza` through `onVisit`. It is not a window of `windows/`.
- `hitTest` (`hit.ts`) and `pickAt` (`pick.ts`) are NOT used at runtime. They
  model the DOM for tests only (`pick.ts` header).
  - `hitTest`: frontmost item with a `hit` whose filled `poly` holds the point.
    Skips items with no `hit`, ignores strokes.
  - `pickAt`: CSS pixel to iso point, then the frontmost painted shape decides,
    strokes included (a road is a wide line), items without `hit` block the
    click like a DOM element would, and faded parts that are no longer
    `clickable` are skipped. It does not know `inert`: scenery blocks the
    click in `pickAt`, though in the DOM a click goes through it.
- Fade (`fade.ts`): `openness` (0 roof on to 1 dollhouse) comes from how much of
  the view a building fills; `fadeOf('roof' | 'front', t)` gives opacity, lift
  and `interactive`. `IsoCampus.tsx` writes `--roof-N`, `--roofpe-N`,
  `--wall-N`, `--wallpe-N` CSS variables that `SvgScene` reads, so pointer
  events follow the fade.
- Words painted on the map are `text` shapes. `SvgScene` hides each from
  assistive technology, and draws the words of a named button in a group of
  their own right after the button (`data-words`), never inside it, so a
  button holds no text that its name lacks (WCAG 2.5.3). A new painted
  phrase on a named item goes into that item's accessible name too, whole
  and in order (`world.test.ts`, "holds each phrase painted on a named
  button in its name, as one unbroken run").
- Toolbar: "Back out" and the breadcrumb are drawn only while the trail has
  more than one place (`IsoCampus.tsx`, `below`); at the whole campus the bar
  is "Whole campus" and "Pause motion".
- Breadcrumb: `trailAt` (`focus.ts`) descends while a child fills at least
  `FILL` 0.6 of the view; `under` tests whether the view centre's line of sight
  crosses a frame. Roads are reached only by clicking.
- Labels (`labels.ts`): `visibleLabels` applies a rule per level (school,
  plot, course, room, item) from screen width, openness and the zoom band,
  then `declutter` moves or drops names that collide, never far from their
  anchor. `labelPx` holds the sizes, the same as `iso.css`.
- Where a name stands (`names.ts`): a course or place name just above its
  building, or just under it where a roof or a road is in the way; a school
  name beside its roundabout, to one side, between two roads; the "new
  school" of an empty plot hanging under its plot, at the foot of its ground
  (`plotNameSpots`, boxed with `PLOT_INK`, settled last and for
  `PLOT_SETTLED_S`). Each part
  offers its places, best first (`Label.spots`), and `assemble` settles on
  one with `settleNames`, against the roofs and the blocked ground as
  painted, so `world.labels` carry one anchor each. The box of a name
  is the name as painted too, not its em box: `nameBox` gives its ink
  from the baseline (`NAME_INK`, with a tail only where `inkOf` finds
  a letter that has one) and its halo (`NAME_HALO`). Use `nameBox` for
  every new check of a name; `names.ink.test.ts` holds its numbers to
  the installed Gochi Hand file. The width of a name is measured as
  well: `widthOf` sums the advance widths of its characters from
  `NAME_ADVANCE`, a table read from the installed Gochi Hand and
  Patrick Hand files (`faceOf` gives the font of a level), which
  `names.width.test.ts` holds to those files. Never size a name by its
  count of letters. Blocked ground is every
  road, roundabout and prerequisite lane (`nameMasses`); `declutter`
  asks the same check at run time for every place it tries, after it has
  moved a school, course or plot name 10 pixels inside every edge of the
  view (`EDGE_MARGIN`; a course name moved too far is left out, and so is
  a name too wide to be whole between the side margins). A label with
  `drop` hangs under its anchor. A label with `side` is held by one end:
  it starts at its anchor (1) or ends there (-1). A place is settled for
  the size a name has against the map at `SETTLED_S`, 3.5 pixels for each
  iso unit; below that `labelPx` writes a school name, and in the far band a
  civic name, smaller in step with the map, down to a floor of 12 pixels
  (`LEAST_SCHOOL_PX`; LLS-163). At the floor a name is larger against the
  map than where it was settled, so `declutter` is what leaves it out, where
  it lies across a roof, a road or another name; the place holds in every
  viewport.
- Tests: `hit.test.ts`, `pick.test.ts` (including "picks the roads of the real
  campus"), `view.test.ts` (fade, breadcrumb, label level of detail),
  `world.test.ts` and `view.test.ts` (they call `pickAt` and `hitTest` on the
  real world), `IsoCampus.test.tsx` (the DOM click path).

## Randomness and seeds

- There is no seed to set and no `Math.random` in `apps/web/src/iso` outside
  tests (searched again on 2026-11-13). The picture is a pure function of the
  catalogue, progress, season choices and viewport.
- Wobble (`jitter.ts`): `hash3(a, b, c)` is an integer hash into [0, 1). Each
  vertex is nudged by a hash of its quantised iso coordinates, and each edge by
  a hash of its canonical (sorted) endpoints, so a shared edge wobbles
  identically in both faces. Applied once when the draw list is built
  (`jitterShapes` via `item()` in `world.ts`), never per frame. `places.ts`
  and the halls apply none.
- Other fixed hashes: the sites and the order of the trees come from `hash3`
  of tile position (`pieces/ground/trees.ts`), at most `MAX_TREES` in the
  world however many schools there are; the coast has no randomness at all;
  `SkyPlane.tsx` `wobble` takes an integer seed per polygon. The wild tree
  field and its jungle edge are gone.
- Layout is deterministic too: the Registrar and each amenity stand on a fixed
  lot of the plaza or the places slot (`CIVIC_LOTS` in `layout.ts`), the
  Meditation Room at `MEDITATION_SITE` (`layout.ts`), and
  `places.layout.test.ts` ("is deterministic") compares two builds.
- Tests: `jitter.test.ts` ("is deterministic", "wobbles a shared edge
  identically in both shapes", "keeps every point within the amplitude"). New
  randomness must come from `hash3` or an equivalent pure hash of position,
  never the clock or `Math.random`.
- Not deterministic: the sky plane's timed pass (`SkyPlane.tsx`, first at 6 s)
  and the page footer tagline (`tagline.ts` `pickTagline` uses `Math.random`).
  Neither is inside the map element.
- Boats and buses move on the wall clock, by CSS only. Their still frame is
  deterministic, and it is what reduced motion and `shot.sh` show.

## How tests check each

| Concern | Where |
| --- | --- |
| Projection, round trips, bounds | `iso.test.ts` |
| Depth | `depth.test.ts` |
| Camera clamp | `camera.test.ts`, `backdrop.iso.test.tsx` |
| Layout: slots, yards, plots, halls, roads, places | `layout.test.ts`, `places.layout.test.ts`, `registrar.layout.test.ts` |
| The land: the ring, flood fill, lawn, bands | `pieces/ground/land.test.ts` |
| Peninsula in the browser | `e2e/peninsula.spec.ts` |
| Focus ring box, and its pixel bar at every Tab stop | `focusRing.test.ts`, `e2e/focus-ring.spec.ts` |
| Draw list per feature | `world.test.ts`, `places.world.test.ts`, `registrar.world.test.ts`, `fullcanvas.world.test.ts`, `plan.world.test.ts` |
| Planned schools: sites, slabs, names, card | `planSites.test.ts`, `pieces/ground/annex.test.ts`, `pieces/ground/slabs.test.ts`, `plan.view.test.ts`, `SchoolCard.test.tsx`, `IsoCampus.plan.test.tsx`, `e2e/catalogue.spec.ts` |
| DOM render | `IsoCampus.test.tsx`, `places.iso.test.tsx`, `registrar.iso.test.tsx`, `backdrop.iso.test.tsx`, `SkyPlane.test.tsx` |
| Fade, breadcrumb, labels, where a name stands | `view.test.ts`, `overlay.test.ts` |
| Palette | `tokens.test.ts` |
| Slot order | `slots.test.ts` |
| Each piece: count, depth, pick, determinism, reduced motion | one test beside each module in `pieces/ground`, `pieces/roads`, `pieces/movers`, through `pieces/harness.ts`; `pieces/harness.test.ts` |
| A new school is a data change | `addschool.world.test.ts` |
| Render budget, draw list ceilings | `e2e/render-budget.spec.ts`, `fullcanvas.world.test.ts` |

- Run from `apps/web`: `pnpm test` (vitest, jsdom, `src/test-setup.ts`) and
  `pnpm typecheck`. Browser suite: `pnpm test:e2e` (Playwright, `e2e/*.spec.ts`,
  builds and serves a preview).
- Tests build the real campus from `campusFixture.ts` and call `buildWorld`
  directly; pure logic is tested with no DOM. Counts and ceilings are measured,
  not timed (`places.layout.test.ts`, `fullcanvas.world.test.ts`).
- Every new rule needs a negative control (CLAUDE.md): break it, see its test
  fail, restore it. The line that carries a rule ends with the comment
  `// rule: <name>`, so the control can be run again at any time with
  `.github/scripts/rule-control.mjs`, whose header is the full reference. It
  deletes that one line, or with `--with` puts a broken line in its place,
  runs the check you give it, puts the file back, and exits 0 when the check
  failed, 1 when it still passed (a dead control), and 2 when it refused: the
  rule tags no line or two, or a signal killed the check, so an interrupted
  run is never a live control. Read the output: the failure must be an
  assertion of the rule's own test. A missing name, or a `PARSE_ERROR` with
  suites that did not load and no test failed, is a broken build and proves
  nothing.
- Deleting the line works only where the file still builds without it. Where
  the rule line is a declaration, or the `if` that heads an `else if` chain,
  give the broken line with `--with`. The school name rule heads such a
  chain in `labels.ts`, so its control widens the upper bound, and the
  school bounds assertion of `view.test.ts` fails: a school name 0.71 of
  the viewport wide shows, where the test expects it hidden (measured
  2026-11-15).

  ```bash
  cd apps/web
  node ../../.github/scripts/rule-control.mjs src/iso/labels.ts school-name-fair-size --with "    if (l.level === 'school') show = width < 0.8 * vw" -- pnpm exec vitest run src/iso
  ```

- The broken value lives on the command line and never in the code:
  `rule-control.mjs lint` (run in CI, and by ci-local whenever `apps/web`,
  `packages` or `server` change) fails a rule line that overwrites a value
  declared just above it and never read.

  ```bash
  node ../../.github/scripts/rule-control.mjs src/iso/world.ts road-lane-by-shared-stretch --with 'const lane = i % LANES' -- pnpm exec vitest run src/iso/pick.test.ts
  ```

- Do not delete or merge away a `// rule:` line as redundant: each one is
  guarded by a test, and its name is how that test is shown to bite.

## Screenshot check

The `/demo` route (`routes.tsx`, `DemoCampus` in `CampusPage.tsx`) renders
`campusCatalogue` and `campusDone` from `campusFixture.ts` with fixed desk
folders and no server, so it is the same campus every time.

```bash
bash .claude/skills/lls-iso-canvas/shot.sh http://localhost:5173 /tmp/campus.png
```

Then read the PNG with the Read tool and look at it. What `shot.sh` fixes:
viewport 1280 by 800, scale 1, `prefers-reduced-motion: reduce` (no sky plane,
no flights), fonts loaded, and the screenshot cut to the "Campus map" element so
the random footer tagline is out. Measured on 2026-11-13: two shots were byte equal.

- It needs a running app (`pnpm dev` or a preview) and the repo's Playwright in
  `apps/web/node_modules`; set `LLS_WEB_DIR` to another `apps/web` that has it.
  It installs nothing.
- It shows the first camera frame only, which is the far zoom level. For
  the mid and near levels, or an opened building, write a one off
  Playwright script that zooms with the wheel or clicks the building, as
  `e2e/campus.spec.ts` does. The stills in `backlog/docs/specs/doc-5/`
  (`direction-A4-*.png`) show
  the old archipelago, so they are no reference for the ground now; compare
  with a shot taken before your change.
- Its own test: `bash .claude/skills/lls-iso-canvas/shot.test.sh` (set
  `LLS_SHOT_PREVIEW` to a running URL to include the real shot and byte equality
  checks).
- A picture differing from before is expected when you meant to change the look;
  it is no pass or fail by itself. Look at it, and keep the unit tests as the
  gate.

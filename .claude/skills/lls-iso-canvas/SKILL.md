---
name: lls-iso-canvas
description: Use for any change to the isometric campus in apps/web/src/iso, whether the SVG scene, camera, depth order, hit testing and picking, labels, fade, layout or the grass backdrop. Gives the projection maths, units, depth rule, click path, draw list and randomness conventions as the code has them, the tests that guard each, and a fixed viewport screenshot check.
---

# LLS isometric campus

Written from the code in `apps/web/src/iso`. Every claim names its file and
function, never a line.
Where the code does not say, this skill says so. Read the file before relying on
a detail.

## What it is

- The campus is drawn by SVG only. There is no `<canvas>` and no graphics
  library
  (`IsoCampus.test.tsx`, "draws the SVG campus whatever the URL asks";
  `e2e/renderer.spec.ts`).
- Pipeline: catalogue -> `buildCampusLayout` (`layout.ts`) -> parts from
  `world.ts`
  (`campusPart`, `roadsPart`, `civicPart`, `buildingPart`, `channelPart`) ->
  `assemble` (`world.ts`)
  -> a `World` with `targets`, `items` in painter's order, `labels` ->
  `SvgScene` (`svg/SvgScene.tsx`).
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
- Flat ground decals use thin z slices (`Z_LAWN`, `Z_WALK`, `Z_PLAZA`, `Z_ROAD`
  in `world.ts`) so boxes never interpenetrate. Keep that when adding a decal.
- Pattern paints (`Paint` in `drawlist.ts`) are in world units, mapped to iso
  with the matrix `[1 0.5 -1 0.5 0 0]`.

## Camera (`camera.ts`, `overlay.ts`)

- `Cam = { cx, cy, s }`: the iso point at the viewport centre, and pixels per
  iso unit. `s` is clamped to `MIN_S` 1 .. `MAX_S` 400.
- `frameCam` and `frameIn` fit a world box (`fill` default 0.86) into the
  viewport or a part of it. `targetCam` (`overlay.ts`) frames a target with fill
  1 (campus), 0.7 (item), 0.9 (other), over the whole map.
- `clampCam` keeps the camera centre over the ground's screen bounds;
  `backdrop.iso.test.tsx` checks it after a long drag.
- `flight` is the van Wijk and Nuij smooth zoom path; `ease` shapes time.
  `IsoCampus.tsx` `flyTo` takes 450 to 2400 ms, and jumps at once under
  `prefers-reduced-motion`.
- The first frame is `frameCam(campus frame, vw, vh, 1)`, set once in a layout
  effect (`IsoCampus.tsx`). Later world rebuilds keep the camera.

## Depth order (`depth.ts`)

- The viewer looks along `(1, 1, 1 / ZS)`; `depthOf` = `x + y + z / ZS`, larger
  is nearer and drawn later.
- `compareBoxes(a, b)`: a box wholly on the low side of an axis (x, y or z) is
  behind. Opposite separations on two axes mean "no constraint".
  Interpenetrating boxes fall back to `centreDepth`.
- `depthSort(boxes)` returns indices back to front: edges only between pairs
  whose `screenBounds` overlap (swept along screen x), a topological order, ties
  and cycles broken by centre depth with a min heap.
- `assemble` sorts every item's `box` once. So an item's `box` must truly bound
  what it paints, or it sorts wrongly.
- Tests: `depth.test.ts` ("is independent of input order", "beats a naive centre
  depth sort where that sort is wrong"). The ground sheet is painted first
  (`fullcanvas.world.test.ts`).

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
  `world.ts` applies `jitterShapes`.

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
- `Target` (`world.ts`) has `id`, `level`, `name`, `frame` (what the camera
  frames), `parent`, `comingSoon`, `visit`, `opens`.
- `hitTest` (`hit.ts`) and `pickAt` (`pick.ts`) are NOT used at runtime. They
  model the DOM for tests only (`pick.ts` header).
  - `hitTest`: frontmost item with a `hit` whose filled `poly` holds the point.
    Skips items with no `hit`, ignores strokes.
  - `pickAt`: CSS pixel to iso point, then the frontmost painted shape decides,
    strokes included (a road is a wide line), items without `hit` block the
    click like a DOM element would, and faded parts that are no longer
    `clickable` are skipped.
- Fade (`fade.ts`): `openness` (0 roof on to 1 dollhouse) comes from how much of
  the view a building fills; `fadeOf('roof' | 'front', t)` gives opacity, lift
  and `interactive`. `IsoCampus.tsx` writes `--roof-N`, `--roofpe-N`,
  `--wall-N`, `--wallpe-N` CSS variables that `SvgScene` reads, so pointer
  events follow the fade.
- Breadcrumb: `trailAt` (`focus.ts`) descends while a child fills at least
  `FILL` 0.6 of the view; `under` tests whether the view centre's line of sight
  crosses a frame. Roads are reached only by clicking.
- Labels (`labels.ts`): `visibleLabels` applies a rule per level (school,
  course, room, item) from screen width and openness, then `declutter` moves or
  drops names that collide, never far from their anchor.
- Tests: `hit.test.ts`, `pick.test.ts` (including "picks the roads of the real
  campus"), `view.test.ts` (fade, breadcrumb, label level of detail),
  `world.test.ts` and `view.test.ts` (they call `pickAt` and `hitTest` on the
  real world), `IsoCampus.test.tsx` (the DOM click path).

## Randomness and seeds

- There is no seed to set and no `Math.random` in `apps/web/src/iso` outside
  tests (searched on 2026-11-11). The picture is a pure function of the
  catalogue, progress, season choices and viewport.
- Wobble (`jitter.ts`): `hash3(a, b, c)` is an integer hash into [0, 1). Each
  vertex is nudged by a hash of its quantised iso coordinates, and each edge by
  a hash of its canonical (sorted) endpoints, so a shared edge wobbles
  identically in both faces. Applied once when the draw list is built
  (`jitterShapes` via `item()` in `world.ts`; `places.ts` calls it directly),
  never per frame.
- Other fixed hashes: `treeHash` in `layout.ts` scatters wild trees
  (`MAX_WILD_TREES` 1000); `tree()` in `world.ts` derives a radius from
  position; `svg/Backdrop.tsx` seeds one tile of far jungle with `hash3`;
  `SkyPlane.tsx` `wobble` takes an integer seed per polygon.
- Layout is deterministic too: amenities pick spots by shortest route, ties to
  the back of the campus (`layout.ts`), and `places.layout.test.ts` ("is
  deterministic") compares two builds.
- Tests: `jitter.test.ts` ("is deterministic", "wobbles a shared edge
  identically in both shapes", "keeps every point within the amplitude"). New
  randomness must come from `hash3` or an equivalent pure hash of position,
  never the clock or `Math.random`.
- Not deterministic: the sky plane's timed pass (`SkyPlane.tsx`, first at 6 s)
  and the page footer tagline (`tagline.ts` `pickTagline` uses `Math.random`).
  Neither is inside the map element.

## How tests check each

| Concern | Where |
| --- | --- |
| Projection, round trips, bounds | `iso.test.ts` |
| Depth | `depth.test.ts` |
| Camera clamp | `camera.test.ts`, `backdrop.iso.test.tsx` |
| Layout: no overlaps, roads, hedges, parks | `layout.test.ts`, `spacing.layout.test.ts`, `places.layout.test.ts`, `registrar.layout.test.ts` |
| Draw list per feature | `world.test.ts`, `places.world.test.ts`, `registrar.world.test.ts`, `fullcanvas.world.test.ts` |
| DOM render | `IsoCampus.test.tsx`, `places.iso.test.tsx`, `registrar.iso.test.tsx`, `backdrop.iso.test.tsx`, `SkyPlane.test.tsx` |
| Fade, breadcrumb, labels | `view.test.ts`, `overlay.test.ts` |
| Palette | `tokens.test.ts` |

- Run from `apps/web`: `pnpm test` (vitest, jsdom, `src/test-setup.ts`) and
  `pnpm typecheck`. Browser suite: `pnpm test:e2e` (Playwright, `e2e/*.spec.ts`,
  builds and serves a preview).
- Tests build the real campus from `campusFixture.ts` and call `buildWorld`
  directly; pure logic is tested with no DOM. Counts and ceilings are measured,
  not timed (`places.layout.test.ts`, `fullcanvas.world.test.ts`).
- Every new rule needs a negative control (CLAUDE.md): break it, see its test
  fail, restore it.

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
the random footer tagline is out. Measured on 2026-11-11 against a preview:
repeated shots were byte equal.

- It needs a running app (`pnpm dev` or a preview) and the repo's Playwright in
  `apps/web/node_modules`; set `LLS_WEB_DIR` to another `apps/web` that has it.
  It installs nothing.
- It shows the first camera frame only. To see a zoomed or opened building,
  write a one off Playwright script that clicks the building, as
  `e2e/campus.spec.ts` does.
- Its own test: `bash .claude/skills/lls-iso-canvas/shot.test.sh` (set
  `LLS_SHOT_PREVIEW` to a running URL to include the real shot and byte equality
  checks).
- A picture differing from before is expected when you meant to change the look;
  it is no pass or fail by itself. Look at it, and keep the unit tests as the
  gate.

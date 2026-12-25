---
id: doc-15
title: LLS-171 Campus life layer
type: specification
created_date: '2026-12-24 22:00'
---

Status: spec for LLS-171 slice 2, the life layer, built 2026-12-24. It states
what moves and what is lit on the peninsula of doc-14. Slice 1's ground stands
as doc-14 states it; this spec adds a mover clock, a harbour mouth wide enough
for traffic, and the pieces below. Out of this slice and left to the next
ground slice (founder ruling, 2026-12-24): a footpath to every door, plaza
paving, the pond and shadows. Also out: the raised crust, boat wakes beyond
today's, the dashed ferry course, label work and the text list of places
(slice 6), and the walking character (slice 7).

## Behaviour

- The life layer is scenery: every piece is `inert`, has no `hit`, is not
  `primary`, and carries no role, no tab stop and no name. Nothing in it takes
  a click or a focus.
- The mover clock (`pieces/movers/mover.ts`). A run is `{ axis, by, seconds,
  phase? }`. The axis is x, y or z. `by` may be below 0 on x and y: the mover
  runs down its axis and its piece draws it heading that way. On z, `by` is
  above 0 and the run box grows upward. `phase`, 0 to under 1, is the share of
  its cycle a mover has behind it when the page opens: `runStyle` writes
  `--run-d` as minus phase times seconds, and the `.mover` rule reads it, so
  the delay is never positive and no mover waits at its start
  (`mover-phase-is-a-head-start`). Motion is still one CSS animation, with no
  React render for a frame; `Pause motion` stops all of it.
- Reduced motion. `mover()` deletes the run; the still frame has the same
  ids, boxes and shapes as the moving one. Smoke puffs start stacked up the
  plume, so the still frame looks right on its own.
- A band cross restarts some movers. `walker/2`, `walker/3`, `walker/8` and
  `gull/3` change place in the painter's order between the bands, so React
  re-inserts them and their run starts again; every other mover keeps its
  run. Pinned in `world.test.ts`, reported to the founder.
- Two parts, `lifePart` (both zoom bands) and `lifeDetailPart` (near band
  only, `life-detail-near-only`). `campusPart` does not know the band. The
  `paths` sheet is ranked just before `roads/ground` in `SHEET_ORDER`, so a
  road paints over the path where they cross.

## Pieces

| Piece | Ids | Shapes each | Bands |
| --- | --- | --- | --- |
| Footpath, four rects (`PATHS`) | `paths` (sheet) | 1 | both |
| Walker, 11 routes | `walker/1` to `/11` | 2 | `walker/10` and `/11` near only |
| Person standing | `stander/1` to `/5` | 2 | near only |
| Scooter, out and back | `scooter/out`, `scooter/back` | 5 | both |
| Van, supply and kitchen | `van/supply`, `van/kitchen` | 7 | both |
| Gull | `gull/1` to `/3` | 1 | both |
| Chimney | `smoke/chimney` | 3 | both |
| Smoke | `smoke/puff-1` to `-3` | 1 | both |
| Seat | `seat/1` to `/7` | 3 | near only |
| Lamp, ten new: six beside the walk, four on the quay edge | `lamp-<x>-<y>` | 2 | near only (the far band keeps the 4 plaza lamps) |
| Crates | `crates/kitchen` | 3 | near only |
| Hall glow | in `<hall>/wall-fy` | 1 more | both |
| Kitchen door | in `pizza/body` | 1 more | both |

- Walkers go 0.7 units a second, with a phase from `hash3(n, 0, 71)` rounded
  to 3 decimals (at 2, walkers 6 and 8, and 9 and 10, would start in step), and keep to walk ground: a footpath rect, an `APRON` rect of
  the quay, or within 10 of the plaza centre (`walker-on-walk-ground`). The
  four footpath rects lie on the lawn, and join the tree footprints.
- Scooters go 2.4 units a second on `trunk/x` between the kitchen bay and the
  sports roundabout and keep to the right of the centre line
  (`scooter-keeps-right`). The one going out carries its thermal bag
  upright; the one coming back carries it folded
  (`scooter-bag-out-folded-back`).
- The supply van comes down `trunk/y` from the mainland at 1.6 units a
  second; the kitchen van is parked in the kitchen bay. Every road run keeps
  8 clear of every lattice crossing.
- Gulls fly at 2.5 units a second above `GULL_FLOOR` (14), over every mast
  and roof (`gull-above-the-masts`).
- Smoke rises from the Pizza Center chimney only, in three puffs a third of a
  cycle apart that share no volume.
- A hall whose course has episodes lights panes of its upper row on the door
  wall, at least one (`hall-glows-when-class-is-in`). The Pizza Center's front
  window glows with the oven (`pizza-oven-window-glows`) and the building has a
  kitchen door on the east wall, the side the viewer sees
  (`pizza-has-a-kitchen-door`). The Coffee Shop does not change.
- Boats and the mouth. A boat running down its axis is drawn heading that way
  (`boat-heads-the-way-it-runs`). `MOUTH` is `{ x0: 6, x1: 29, y: 146 }` with
  the buoys at (6, 146) and (29, 146). `sail-boat-1` at (13, 122) runs 44 up y
  and leaves the basin by the mouth; `fishing-boat-2` at (21, 166) runs 40
  down y and comes home through it; `row-boat-1` is at (-3, 122). Three boats
  stay moored inside the basin.
- Colour: no new token; every colour is an entry of `C` or a `shade` of one.

## Counts and budget

- Far band: 394 draw list items, 32 movers; near band: 424 items, 34 movers
  (14 before this slice).
- Render budget (`e2e/render-budget.spec.ts`): the same mount in jsdom counts
  3012 elements before the slice and 3091 after, so the life layer adds 79 and
  the browser count should be 2994 + 79 = 3073. The ceiling is that count plus
  2 in 100, rounded up to the next 10: 3140 (the hosted run logs the true
  count). It follows the measured count up to 3150, the highest this map has
  shipped with.
- Draw list ceilings of `fullcanvas.world.test.ts`: the counts plus 5.

## Tests

- `pieces/movers/mover.test.ts` (runs up z, runs down an axis, starts a phase
  into its cycle), `boats.test.ts`, `world.test.ts`, `halls.test.ts`,
  `places.world.test.ts`, `trees.test.ts`, `fullcanvas.world.test.ts`, and
  one test file beside each new piece through `pieces/harness.ts`.
- `e2e/life.spec.ts` on `/demo`, at 1280 by 800 and 390 by 844: one of each
  kind of life, every mover running, seats only in the near band, a band
  cross keeps or restarts a mover, the smoke puffs start out of step, `Pause
  motion`, reduced motion (no mover, two screenshots equal), scenery only, a
  click on the Pizza Center still lands, and axe with motion and without.
- `e2e/campus.spec.ts` expects 32 movers in the far band.
- Each rule tag in the code has a negative control run through
  `.github/scripts/rule-control.mjs`.

Plaza paving, the pond and shadows, left out here, are specified in doc-16.

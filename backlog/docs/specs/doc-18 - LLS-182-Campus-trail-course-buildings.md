---
id: doc-18
title: LLS-182 Campus trail, a building for every planned course
type: specification
created_date: '2026-12-26 22:12'
---

Status: build spec for LLS-182, written 2026-12-26, not built. It replaces the
stakes, the slabs and the annex sites of doc-17 with a campus trail that runs
the plan in sequence, one small building for each planned course along it, a
school block for each quarter in the far band, a stadium in proportion, and
grounds, characters and props that fill the open lawn. The school card of
doc-17 stays. Where this spec and doc-17 differ, this spec wins; doc-17 gets a
status line saying so.

Out of this slice: a page for a planned course; a spur from a quarter to the
yard of a school that opens later; culling the near band by viewport; seating
more than five drawn schools; any change to `plan.ts`, `courses/campus.json`
or the server.

## A correction first

The plan holds 67 coded courses, not 68: `PLAN` in
`apps/web/src/product/plan.ts` gives MATH 9 (MATH 101 to MATH 303), and ML 5,
LANG 8, MEDIA 8, APP 15, PROD 7, SAFE 5, CAP 10 (measured: a count of the
coded entries in `plan.ts` at 4164bee). The founder's 68 and "MATH 10" are the
live campus's Mathematics block, which `planView` extends with Essential Maths
and Stats, a live course the plan gives no code. This spec reads ruling 1 as:
every course of a school's block has one building, and a live course's
building is the hall it already has in its school's yard. So the live campus
shows 2 halls and 66 trail buildings (68 in all), and `/demo` shows 67 trail
buildings beside its 2 Mathematics halls (Algebra and Geometry, uncoded).
Question 1 below asks the founder to confirm this reading.

## What stays from doc-17 and what goes

| Thing | Fate |
| --- | --- |
| `planOnMap`, `PlanSite`, `PlanMore`, `usePlan`, `plan-is-optional` | stays, unchanged |
| The school card (`SchoolCard.tsx`) and every card rule | stays; gains a marked course |
| Planned names in the far band (`planned-name-*` rules) | stays, anchored on the quarter, not the plot |
| A planned school on a free land slot (`planned-takes-slots-first`) | goes: slots are plots again |
| `ANNEX_SITES` and `annex.ts`, `annex-*` rules | goes |
| `slabs.ts`, `layout.slabs`, every `slab*` and `yard-slabs-*` rule | goes |
| The `slabs/` rank in `SHEET_ORDER` | goes |

A free land slot is a "new school" plot again, with its signpost, as before
LLS-181 (on `/demo` slots (-1, -1) and (1, 1); live, four slots). A rule line
that goes is deleted together with the test that guards it, in the same
commit, so `rule-control.mjs lint` stays green.

## 1. The trail

The trail is fixed data, like the roads: one polyline of axis aligned legs, 2
world units wide (centre line plus or minus 1), in
`apps/web/src/iso/pieces/trail/trail.ts` as `TRAIL` and `TRAIL_HALF = 1`. It is
one ground sheet `trail`: the leg rects joined into one polygon with
`joinRings`, fill `shade(C.dough, -0.2)`, an ink hairline edge, inert. It is
drawn only when a plan is given (rule `trail-needs-a-plan`).

The waypoints, in walking order (measured clear on 2026-12-26 with a scratch
model of the fullest campus, every land slot holding a school of four halls):

| P | x | y | Leg from here | Length |
| --- | --- | --- | --- | --- |
| 0 | -2.7 | 88.5 | west, the head at the trunk's kerb | 30.3 |
| 1 | -33 | 88.5 | north, beside the Mathematics yard | 56.5 |
| 2 | -33 | 32 | west: MATH, then ML | 79 |
| 3 | -112 | 32 | north (a jog round the yard corner) | 5 |
| 4 | -112 | 27 | west | 5.5 |
| 5 | -117.5 | 27 | north | 15 |
| 6 | -117.5 | 12 | west | 6 |
| 7 | -123.5 | 12 | north, the west coast: LANG | 108.5 |
| 8 | -123.5 | -96.5 | east, the north lawn: MEDIA, then APP | 157.5 |
| 9 | 34 | -96.5 | south | 11.5 |
| 10 | 34 | -85 | east | 11 |
| 11 | 45 | -85 | south, through the middle: PROD, then SAFE | 181 |
| 12 | 45 | 96 | east, past the harbour: CAP | 47 |
| 13 | 92 | 96 | the end, by the Meditation Room | |

The trail is 713.8 units long. It starts at the west kerb of `trunk/y`'s south
end, in front of the Mathematics halls, and ends 5 units short of the
Meditation Room's garden. The legs measured on the lawn, off the crust and
the beach, and clear of every yard, standing box, apron, pond and footpath
keep clear strip of the fullest campus, except where they cross.

Where it meets the roads: the head joins `trunk/y` at P0, and the trail crosses
roads at four places only, each at a right angle: `trunk/x` at (-123.5, 0),
`trunk/y` at (0, -96.5), `trunk/x` at (45, 0) and `ring/1/x/high` at (45, 64).
Each crossing gets a zebra (the `crossings` sheet, near band only). Leg 11 also
crosses the south walk at (45, 17); the trail paints over the walk there.

The sequence rule (AC 5). The stops are the plan's courses that are not live,
in `PLAN` order: schools in plan order (MATH, ML, LANG, MEDIA, APP, PROD,
SAFE, CAP), courses in plan order inside each (101, then 201, then 301). Each
school is one quarter, one run of stops on one straight leg, and no stop of
another school stands inside it. The open courses come first: the trail head
lies in front of the halls of the first plan school that is drawn (Mathematics
at slot (0, 1)), so a walker passes the live halls, then MATH's planned
buildings, then each school in turn. A live course gets no trail building
(rule `live-course-is-its-hall`).

The quarter sites, fixed data keyed by plan code in
`pieces/trail/sites.ts` (`QUARTER_SITES`: leg and the offset `from` along it):

| School | Leg | from | Stops | Span along the trail from P0 | Rect of its buildings |
| --- | --- | --- | --- | --- | --- |
| MATH | 2 | 4 | 9 | 90.8 to 128.8 | x -75..-37, y 25..39 |
| ML | 2 | 50 | 5 | 136.8 to 158.8 | x -105..-83, y 25..39 |
| LANG | 7 | 20 | 8 | 217.3 to 251.3 | x -130.5..-116.5, y -42..-8 |
| MEDIA | 8 | 10 | 8 | 315.8 to 349.8 | x -113.5..-79.5, y -103.5..-89.5 |
| APP | 8 | 56 | 15 | 361.8 to 423.8 | x -67.5..-5.5, y -103.5..-89.5 |
| PROD | 11 | 4 | 7 | 489.8 to 519.8 | x 38..52, y -81..-51 |
| SAFE | 11 | 58 | 5 | 543.8 to 565.8 | x 38..52, y -27..-5 |
| CAP | 12 | 4 | 10 | 670.8 to 712.8 | x 49..91, y 89..103 |

Stop k of a quarter (k from 0, counting only the courses it draws) has its
near end at `from + 4k` along its leg and is 6 long along the leg. Even k
stands on side A of the leg, odd k on side B, so the two rows are staggered
and every stop is further along than the one before. Side A is the normal
(-u.y, u.x) of the walking direction u: +y for a leg running +x, -y for -x, -x
for +y, +x for -y. Across the leg a building spans 2 to 7 from the centre
line (half the trail, a gap of 1, its depth of 5). Quarters on one leg leave
at least 8 between them. A quarter draws at most its site's room; past it the
layout draws the room, keeps the true count in the names and the card, and
warns once (rule `quarter-capped-with-a-warning`). A plan school with no site
is left off with one `console.warn`.

The trail marks: a flag at P0 (pole and pennant in the MATH hue, `trail/head`)
and a flag at P13 (pole and pennant in `C.cheese`, `trail/end`), two shapes
each, both bands, inert. No words are painted on either.

## 2. The course building and the school block

The course building (`pieces/trail/courseHouse.ts`, near band only, rule
`course-buildings-near-only`): footprint 6 along the leg by 5 across, walls 2.4
high from the land top, a gable roof whose ridge runs along the leg and rises
1.4 more (3.8 in all, about a hall's wall height, so it reads as a cottage
beside a 20 by 14 hall). Crisp, no wobble, no hatch. Seven shapes, painted in
this order: the +y wall, the +x wall, the far roof slope, the near roof
slope, the gable end on the visible short face, one door, one window. The
visible long face (+y for an x leg, +x for a y leg) carries the door when it
faces the trail and the window when it does not. Its `box` bounds walls and
roof. It casts a shadow: its footprint at 2.4 joins `campusCasters`, so the
one shadow polygon still darkens once.

The palette rule (rule `school-hue-from-the-palette`): each school has one hue,
a value of `C`, and never a new colour. Walls are the same for every school:
`C.doughTint` for the +y face, `shade(C.doughTint, 0.16)` for the +x face. The
roof takes the hue in three shades: near slope the hue, gable `shade(hue,
0.16)`, far slope `shade(hue, 0.3)` (the steps of `C.roof`, `C.roofSide` and
`C.roofShade`; MATH uses those three tokens as they are, so its quarter matches
its halls).

| School | Hue |
| --- | --- |
| MATH | `C.roof` (the halls' red) |
| ML | `C.basil` |
| LANG | `C.cheese` |
| MEDIA | `C.seaDeep` |
| APP | `C.dough` |
| PROD | `C.inkSoft` |
| SAFE | `C.olive` |
| CAP | `C.bark` |

States. Planned: the window unlit, `shade(C.glass, 0.3)`; the door `C.bark`.
Being written (`started`): the window lit, `C.glass`, and one more shape, a
scaffold drawn as one `line` across the visible long face (rule
`started-has-a-scaffold`; `STARTED` is empty today, so a fixture tests it).
Live: never a trail building; the course is its hall, lit as halls are.

The code: each building's code (for example ML 101) is a `world.labels` entry
of level `course`, text the code only, settled just above the building
(`names.ts` spots, best first: above, then just under), so `visibleLabels` and
`declutter` treat it as every course name: near band only, dropped where it
collides, never painted on the building. No title is ever written on the map.

The school block (`pieces/trail/schoolBlock.ts`, far band only, rule
`school-block-far-only`): one item per quarter, a box over the rect of its
buildings (the table above) from the land top, 2.4 high, drawn with `block()`:
top in the school hue, +y face `C.doughTint`, +x face `shade(C.doughTint,
0.16)`, `hatch: false`. Three shapes. It is the quarter's button in the far
band. It stands over the trail between its rows; nothing else stands in that
rect (trees keep off it, and the trail walkers are near band only). The
planned school's name label anchors on the block, with the same rules it had
on the plot.

Paint order, planned up front. `SHEET_ORDER` becomes: `coast/shallows`,
`waves`, `coast/cliff`, `coast/sand`, `land`, `coast/beach`, `yard/`, `plot/`,
`grounds/`, `crust`, `quay`, `pond`, `paths`, `trail`, `roads/ground`,
`crossings`, `road:`, `plaza`, `shadows`. Every building, block, flag, person
and prop stands and is depth sorted by its `box` as today.

## 3. Interaction

Pick: a click, Enter or Space on a course building opens its school's card
with that course marked, and flies there; the far band block opens the same
card with no mark. Why the card: a planned course has no page (doc-17 left it
out), and the card already carries the focus handling, Escape, the docked
phone layout and the axe passes at both sizes. Opening it at the course shows
where the course sits in its school's sequence, which is what the trail
teaches. A second popover per course would be a new dialog to make accessible
for no new information.

- Targets: `quarter:<CODE>` (level `plot`, framed on the quarter's rect,
  `planned` set as a site's or a `more` school's) and `course:<CODE>-<NUM>`
  (level `item`, parent the quarter, framed on the building, `planned` of its
  school plus `mark: '<CODE> <NUM>'`). Both use `targetView`, so the framing
  above the docked card and left of the side card holds.
- The card (rule `card-marks-the-course`): the marked course's row gets
  `aria-current="true"` and the class `mark` (an outline in `--ink`), and is
  scrolled into view with `block: 'nearest'` when the card opens. Focus still
  moves to the `h2` (`card-focus-follows-every-open` unchanged). Escape and
  Close return focus to the button that opened the card; if that button left
  the DOM with a band change, to the quarter's stop in the current band (rule
  `card-returns-to-the-quarter`).
- Names: a block is named as its plot was (`Planned school: Machine Learning
  (ML), 5 courses planned`; an open school `Mathematics: 9 more courses
  planned`). A building is named `ML 101: Machine learning foundations
  (Planned)`, with the state word of `STATE_WORD`; it announces the name and
  `: not open yet`. The visible label text, the code, starts the name (WCAG
  2.5.3). The tooltip is `ML 101: Machine learning foundations`. The
  breadcrumb reads Whole campus, then the school title, then the code.
- Focus order (rule `one-stop-per-quarter`): in the near band each quarter
  has exactly one Tab stop, its current building (first, until another one is
  focused); every other building is `tabIndex -1`. Arrow Right and Arrow Down
  move focus to the next stop on the trail, Arrow Left and Arrow Up to the one
  before, across quarters; Home and End go to the first and the last stop
  (rule `trail-arrows-walk-the-trail`). Walking the arrows is walking the
  plan. In the far band the block is the quarter's one Tab stop. The map's Tab
  stops go from 64 to 66 in both bands: 58 with the 2 empty plots back, plus 8
  quarters.
- axe: every building and block is a named `role="button"` with
  `aria-label`; labels stay in the `aria-hidden` labels group. axe passes at 390
  by 844 and 1280 by 800, in both bands, with the card open and closed.

## 4. The stadium

`PLACES` gives the stadium `w: 26, d: 18` (468 square units), 3.9 times the
Pizza Center (12 by 10) and 1.7 times the Library (20 by 14). It becomes `w:
20, d: 14`, the footprint of the Library and of a hall, the largest on the
campus: 2.3 times the Pizza Center, 1.3 times the pool. Its lot does not move
(`CIVIC_LOTS.stadium`), so it stands at x 68..88, y -18.4..-4.4, inside the
old footprint. Its towers drop from 7.0 to 5.2 above the ground, and the bowl
from 32 segments to 24 (`N` in `stadium()`), which keeps a segment about 2.1
units long as before and draws about 68 shapes, not 88. The shadow caster's `rx`
and `ry` follow the new bowl. Rule `stadium-in-proportion`: no amenity's
footprint exceeds `BW` by `BD` (20 by 14), and the stadium is exactly that.

## 5. Filling the ground

The rule a test can assert (AC 3, rule `no-empty-lawn`): in the far band world
of `/demo` and of the live fixture, both with their plan, lay 2 by 2 cells over
the land above `MAINLAND_Y` that are on the lawn and off the crust and the
beach. A cell is filled when its centre lies in the `box` of any standing item
(trees included) or in any ground sheet other than `land`, the crust, the
beach and `shadows` (yards, plots, grounds, trail, paths, quay, pond, plaza),
or in a road with its kerbs. The largest square of unfilled cells must be
under 24 by 24 world units. Measured with the scratch model of this design:
22 on both campuses (inference: the model dropped trees that fell on new
things instead of sowing them again, so the true figure can only be the same
or smaller). Today the same measure gives 40 on `/demo` and 44 live.
Negative control, measured: leaving out the kitchen garden makes it 28 on
both.

The grounds, six ground sheets in `pieces/ground/grounds.ts`, fixed data
proved 2 clear of the fullest campus, the quarters and the trail (rule
`grounds-clear-of-the-campus`, measured clear on 2026-12-26). The far band
draws their sheets; their characters and props are near band only.

| Sheet | x | y | Far: shapes | Near: props and people |
| --- | --- | --- | --- | --- |
| `grounds/kickabout` | -30..-8 | 22..37 | mown pitch `C.lawnDark`, halfway line: 2 | 2 goal frames, a ball, 2 runners, 2 standing |
| `grounds/garden` | 6..28 | 22..37 | soil, basil beds as one polygon: 2 | 2 gardeners, 2 crates of tomatoes |
| `grounds/court` | 69..89 | 21..36 | court `C.stone`, lines: 2 | a hoop, 2 players |
| `grounds/picnic` | 50..74 | 108..126 | meadow `C.lawnDark`: 1 | blankets (one sheet), 4 people, a hamper crate |
| `grounds/field` | -62..-38 | -126..-110 | pitch, lines: 2 | 2 goal frames, 2 players |
| `grounds/playground` | -56..-40 | 46..60 | sand pit `C.sand`: 1 | a slide, a swing frame, 2 children |

The kitchen garden stands across the south walk from the Pizza Center's
kitchen door: the kitchen grows its own basil and tomatoes, which a real
restaurant garden does.

Trees: the groves move and spread, with `MAX_TREES` still 110. Lower these
counts in `GROVES`: (128, 128) to 4, (-36, -36) to 4, (40, 112) to 4, (84, 116)
to 4, (-70, 56) to 4, (-44, 34) to 3, (34, 32) to 2, (-118, -44) to 4, (-40,
-124) to 3, (8, -112) to 5, (-92, -112) to 4, (60, -40) to 5, (36, -36) to 3.
Insert, before the mainland groves: (-86, -48, 12, broadleaf, 4), (-104, -72,
8, pine, 3), (16, -52, 14, broadleaf, 5), (108, 66, 12, pine, 4), (80, 76, 10,
broadleaf, 3), (-46, -72, 8, cypress, 3), (104, 126, 10, pine, 4), (-20, -118,
10, broadleaf, 3), (-48, -16, 8, broadleaf, 3), (18, -82, 10, broadleaf, 3),
(-18, -50, 10, broadleaf, 3), (-100, -12, 12, pine, 4). Trees keep off the
quarter rects, the trail and the grounds (they join `treeFootprints`), and
yield to a yard as they do today, so the groves on the empty slots go when a
school is drawn there. Measured in the model: 110 trees sown on `/demo`, the
mainland keeping 9 of its 11 (rule `mainland-keeps-trees`: at least 6).

Characters and props, near band only (a `trailDetailPart` beside
`lifeDetailPart`, inert, unnamed, out of the tab order, every run box sharing
no volume with any other box), reusing `walker.ts`, `seat.ts`, `crates.ts`,
`van.ts` and `duck.ts` first:

- 6 walkers on the trail's centre line, one each on legs 2, 7, 11 and 12 and
  two on leg 8, at the walkers' 0.7 units a second; the trail joins
  `walkable`.
- 8 seats, one before the first building of each quarter, on side B.
- A parked van as the pizza cart, on the lawn beside leg 8 east of
  `trunk/y`.
- A second duck on the pond.
- The props and people of the grounds in the table above.

New pieces (each with its own test file and shape count, through
`pieces/harness.ts`): `goal` (2 lines), `hoop` (2 shapes), `slide` (a block of
3), `swing` (2 lines), `ball` (1), the blanket sheet (1 polygon of three rings),
and the zebra `crossings` sheet (1 polygon of four rings). People are
`person()` from `walker.ts`.

## 6. Budget

Far band, `/demo` at 1280 by 800 (inference: shape counts from the draw list
at 4164bee, the browser count to be measured by the build):

| Change | Elements |
| --- | --- |
| Today, measured (LLS-181) | 3115 |
| Five annex plots, the slot plots' third shape, `slabs/maths` go | -24 |
| Stadium bowl at 24 segments | -20 |
| The Hang Out's string lights (`hangout/lights`, 42 shapes) move to the near band | -43 |
| The trail sheet | +2 |
| The two trail flags | +6 |
| Eight school blocks | +32 |
| Six grounds sheets | +16 |
| Trees from 102 to 110 | +32 |
| Expected | about 3116 |

At 390 by 844 the same changes give about 3109. `CEILING` stays 3140. The
string lights are 42 points of light that are under a pixel apart at the far
band's 2.8 pixels per iso unit, so the far Hang Out looks the same; if the
founder wants them kept far, `CEILING` rises to 3170, about 1 in 100 more
nodes for a phone on first paint.

Draw list ceilings (`fullcanvas.world.test.ts`), with the plan: far 407 rises
to the measured count (about 420: 7 items go, 25 come), near 441 rises to the
measured count (about 560: 67 buildings, the trail, the flags, the grounds, 8
trees, about 45 props, less 6). The no plan ceilings do not move except by
the stadium and the lights, which do not change the item count. The shadow
polygon gains about 6 points for each building: `SHADOW_POINTS_CEILING`
rises to the measured count plus 2 in 100, rounded up to the next 10.

Near band: there is no node ceiling today. This slice adds about 760 nodes to
it (67 buildings at 8, 67 code labels, about 140 for props and people, the
sheets and the trees), all of it on screen only after zooming in. Phones pay
that in the near band; a later slice can cull by viewport if a measurement
says so. The build adds a near band node count to `render-budget.spec.ts`
(two wheel steps in from the first frame on `/demo` at 390 by 844, reduced
motion), with its ceiling the measured count plus 2 in 100, rounded up to the
next 10.

## 7. Tests

Every test below is written first, run, and seen to fail for the right reason
before its code. Every rule line ends with `// rule: <name>` and gets a
negative control through `.github/scripts/rule-control.mjs`, with the output
read: the failure must be the rule's own assertion.

1. `pieces/trail/trail.test.ts`: `trail-on-the-lawn` (every leg rect on the
   lawn, off crust and beach); `trail-crosses-roads-square` (exactly the four
   crossings, each leg at a right angle to its road); `trail-starts-at-the-trunk`
   (P0 at the west kerb of `trunk/y`'s south end); length 713.8.
2. `pieces/trail/sites.test.ts`: `quarter-clear-of-the-campus` (every building
   rect on the lawn, off crust and beach, 2 clear of every yard, standing box
   but trees, road with kerbs, door strip, footpath, apron, pond and house of
   the fullest campus, and off every leg of the trail);
   `quarter-holds-its-school` (every `PLAN` school has a site whose room fits
   its plan count; no two quarters within 8 along a leg);
   `grounds-clear-of-the-campus`.
3. `quarters.test.ts` (the layout): `trail-walks-the-plan` (AC 5: the arc
   positions of all drawn stops strictly increase in `PLAN` order and each
   school's stops are contiguous; control: swap the sites of ML and LANG);
   `live-course-is-its-hall` (the live fixture draws 8 MATH buildings, `/demo`
   9); `open-courses-first` (P0 within 3 units of the yard of the first drawn
   plan school); `trail-needs-a-plan`; `quarter-capped-with-a-warning`.
4. `pieces/trail/courseHouse.test.ts` and `schoolBlock.test.ts` through the
   harness: shape counts 7 (8 when started) and 3, depth, determinism;
   `school-hue-from-the-palette` (every fill is a `C` value or one of the
   three named shades of it); `started-has-a-scaffold`.
5. `trail.world.test.ts`: `course-buildings-near-only`,
   `school-block-far-only`, the new `SHEET_ORDER` (`sheet-has-a-rank` still
   throws), no interpenetrating boxes in either band, every building a caster.
6. `places.layout.test.ts`: `stadium-in-proportion`; the bowl has 68 shapes.
7. `fill.world.test.ts`: `no-empty-lawn` on `/demo` and the live fixture
   (control: drop `grounds/garden`, measured 28).
8. `trees.test.ts`: `mainland-keeps-trees`; `MAX_TREES` still 110.
9. `places.world.test.ts`: `hangout-lights-near-only`.
10. `IsoCampus.plan.test.tsx`: click, Enter and Space on a building open the
    card with the course marked and focus on the `h2`; Escape returns focus to
    the building; `one-stop-per-quarter`; `trail-arrows-walk-the-trail`;
    `card-returns-to-the-quarter` across a band change; the block opens the
    card in the far band.
11. `SchoolCard.test.tsx`: `card-marks-the-course` (`aria-current` and the
    scroll call).
12. `fullcanvas.world.test.ts`: the ceilings of section 6.

Retire with their rules: `pieces/ground/annex.test.ts`,
`pieces/ground/slabs.test.ts`, and the slab and annex cases of
`layout.test.ts`, `plan.world.test.ts`, `plan.view.test.ts` and
`IsoCampus.plan.test.tsx`. Keep `planSites.test.ts` as it is.

The e2e specs to update, on `/demo` at 1280 by 800 and 390 by 844:

- `e2e/catalogue.spec.ts`: rewrite. The first frame shows 8 school blocks,
  named; zoomed to each quarter, the building count per school is the plan's
  (67 on `/demo`); click, Enter and Space open the card with the course
  marked; the card coverage checks move from slabs to buildings; axe in both
  bands with the card open and closed.
- `e2e/campus.spec.ts`: Tab reaches every school and every quarter's one stop,
  each once; `data-focus` `plot:1` becomes `quarter:ML`; an arrow walk test.
- `e2e/peninsula.spec.ts`: the Machine Learning focus check moves from
  `plot:1` to `quarter:ML`.
- `e2e/focus-ring.spec.ts`: `STOPS` 64 becomes 66.
- `e2e/render-budget.spec.ts`: a new measured comment for the far count, and
  the near band count of section 6.
- `e2e/polish.spec.ts`: no edit expected; its stadium name and "new school"
  checks are run again (the empty plots are back on `/demo`).

Docs in the same pull request: this spec, a status line on doc-17, the
`lls-iso-canvas` skill's sections on plans, plots, slabs, sheets and budget,
and `docs/architecture.md` where it names the slabs. The founder approves any
`CLAUDE.md` edit; none is planned.

## 8. Founder rulings on the open questions

The founder ruled on all three on 2026-12-26, each as recommended.

1. A live course's building is its hall in the yard: the live campus shows
   2 halls and 66 trail buildings (68), and no course draws twice.
2. Planned schools leave the free land slots, reversing the doc-17 ruling
   "slots first": every school stands on the trail in sequence, and the
   slots are "new school" plots again with groves round them.
3. "Open courses first" is plan order: the trail never reorders schools;
   an open course shows as its hall, and its school's quarter keeps its
   place.

## Settled

1. One building per course; a live course's building is its hall.
2. The trail is fixed data proved clear by tests, never found at run time.
3. Course buildings in the near band only, school blocks in the far band only.
4. One hue per school from `C`; no new palette token; three shades per block.
5. No title painted on the map; codes are labels.
6. The school card stays, gains a marked course, and stays outside
   `windows/`.
7. `CEILING` stays 3140, with the Hang Out's lights moved to the near band.
8. No date, year or "soon" on a building, a name, a tooltip or the card.

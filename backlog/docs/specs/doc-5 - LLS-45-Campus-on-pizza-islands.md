---
id: doc-5
title: LLS-45 Campus on pizza islands
type: specification
created_date: '2026-11-16 20:50'
---

Status: spec for LLS-45 (the campus on crooked pizza islands, design A4),
2026-11-13. It absorbs LLS-23, whose node ceiling is the render budget
below. It was written before the code. Phase 4 of the lane, the
integration, then put the measured numbers of the built campus in place
of those taken from the mockup generator, and recorded each change of a
number with its reason under "Decisions".

Superseded in part, 2026-12-24: the islands, shores, bridges, docks, islet
and plot islands of this spec went with LLS-171 slice 1. The ground of the
campus is now one peninsula, specified in
`doc-14 - LLS-171-Campus-peninsula-ground.md`; where that spec and this one
differ on the ground, doc-14 wins. The lattice, lots, halls, labels, camera
and click path below still stand.

## Decisions

1. The founder approved design A4 on 2026-11-12: crooked tile islands on
   a lattice of slots, two straight trunk roads, straight bridges, a ring
   of wooden bridges, and three zoom levels from the existing camera. It
   replaces the tree field and the designs A, A2 and A3.
2. Standing: the campus is drawn by SVG only, and campus links open as
   floating windows.
3. Stock isometric art is a style reference only. Every piece is our own
   drawing in our own projection and palette; nothing is licensed,
   fetched, traced or committed.
4. Calls made on 2026-11-13 by Claude under the founder's delegation, for
   the founder to review:
   - detail that the far zoom band drops is left out of the draw list,
     and the render budget counts DOM nodes;
   - every school in `campus.json` always carries its slot;
   - the demo fixture uses the A4 slots, listed under "Lattice and
     slots";
   - the server migration adds `slot_i` and `slot_j` and drops the four
     `place_` columns with no backfill, as "Data and server" states.
5. LLS-23 AC2, "No visual change a learner would notice", is superseded
   by the founder ruling of 2026-11-12 (session 92616494): the island
   redesign changes the campus by intent. LLS-23 AC1 is met by the
   timing measurement in "Render budget", and its node ceiling is the
   ceiling there.
6. Rulings applied in phase 4, 2026-11-13, each of which settles an open
   point of the first draft of this spec:
   - a hall is today's course building, 20 by 14 world units with its
     classroom inside, restyled to the A4 colours; picking it, its
     classroom and the fade of its roof and front wall are unchanged;
   - prerequisite roads stay, with the names they have today, and can be
     picked; between islands they run along the trunk and ring roads
     and their bridges;
   - the "Pause motion" toggle stays (WCAG 2.2.2);
   - the bus stop, the rocks in the shallows, the footpaths to the doors
     and redrawn amenity buildings are not built.
7. A number of this spec changed in phase 4, with its reason. The first
   draft held every island on a slot within 28 world units of its slot
   centre, a figure taken from the mockup, whose halls are 12 by 7.5.
   Today's building is 20 by 14, and neither two of them on one island
   nor the hub's six places fit in 28. The limit is now the reach under
   "Island sizes and the islet": long on the side away from the plaza,
   short toward it, so two neighbours still leave the gap. The gap rule
   did not change.
8. The full frame (every plot, the farthest zoom out) at 1280 by 800 is at
   3.95 pixels for each iso unit, measured, where the far still is at 4.3:
   the built islands are wider than the mockup's. The first frame, which
   fits the built campus (LLS-163), is at 4.21 there, measured. Both are
   in the far band, as the spec asks.
9. Two accessible names changed so that each holds every phrase painted
   on its button as one unbroken run of words (WCAG 2.5.3). The
   whiteboard was "Whiteboard: today's lesson, 1.4, the lesson, the
   course"; it is "Whiteboard: today's lesson, 1.4, the lesson, Open
   lesson, the course", which holds the label of the painted button,
   "Open lesson", whole. With every lesson done it was "Whiteboard:
   every published lesson done, the course"; it is "Whiteboard: today's
   lesson, every published lesson is done, the course". The lecture
   screen was "Roadmap: 178 stops, 3 done, the course"; it is "Roadmap:
   178 stops, 3 done, seasons 1 2 3, the course", with one number for
   each season, because the screen paints a number on each season's
   room. A course of 20 seasons reads 20 numbers; whether that is
   wanted is open point 5.
10. A prerequisite road's lane is chosen by the roads it shares a
    stretch with, not by its place in the whole list ("Roads and
    bridges", item 6). Counting round the list laid a fourth road on
    the first wherever the two shared a stretch.
11. The server's import refuses a school with no slot, and a school
    with a key it does not know, such as the old `place` ("Data and
    server"). Before, it stored such a school with null slot columns
    and the campus left it off without a word.
12. The server's import refuses two schools on one slot, and a school
    on a reserved slot ("Data and server"). The layout throws on both,
    so a stored catalogue of that kind left the campus page with no
    map; before the slots, two places that overlapped did no harm.
    The slot columns get no unique index: the import is the only
    writer of schools and it checks first.
13. The look pass of 2026-11-17, on the founder's ruling of that day:
    no redesign. The halls, the layout, every island, slot, road and
    bridge, the islet's site, the yellow prerequisite lanes and the
    rulings of item 6 stay. Only the look changes, so that the built
    campus reads as the stills do; "The A4 look" states each rule.
    Calls made in this pass by Claude, for the founder to review:
    - the outside of a hall stands 5 world units high, where the
      classroom inside keeps its walls of 3.6 and its one storey. The
      stills draw two floors of windows, and a wall of 3.6 on a face
      20 units long cannot read that way. The footprint, the classroom,
      picking and the fade are unchanged;
    - the roof red was measured on the stills and is the tomato the
      build already had, `#c4472f`. What read as a more orange red was
      the wide lit slope of the old hip roof. The three reds of the
      stills are now tokens, and a steep gable shows more of the two
      deeper ones;
    - a round tree may stand on crust inside the coast, not only on
      lawn: with halls of 20 by 14 a school island has one or two
      clear lawn tiles;
    - a course or place name goes just under its building where a roof
      stands behind it, since above it would lie across that roof;
    - the string of lights between the plaza's lamps in the stills is
      not built: it would hang over both trunks and the fountain, and
      no depth box holds it clear of a bus;
    - below 3.5 pixels for each iso unit a school name is written
      smaller, in step with the map, and never below 12 pixels
      ("Zoom bands and labels"). A name's place is settled once,
      for the size the name has against the map at 3.5. A window 1024
      wide starts at 3.37 and a phone at 1.28 (the built campus, measured), where a name of 18
      pixels is larger against the map and lay across the halls
      beside it. Settling again for each scale was tried and dropped:
      at most scales below 3.5 one or two of the three names found no
      clear place. So below 3.5 a school name is written at 12 pixels
      at least and `declutter` leaves it out only where it lies across a
      roof, a road or another name (LLS-163: the phone's first frame
      shows "Mathematics" and the places that stand clear of the
      roads). "new school" still showed on every
      plot there until the label fix of item 14, then showed at
      six of the eight, and since LLS-163 shows in the far band only
      for the picked plot (and in the near band at a fair size);
    - a course or place name stands over the middle of its building.
      It leaned up to 3 iso units toward the building's highest
      point, often the chimney and its smoke; that lean is gone;
    - no name is drawn across a roof, in any view. A review of
      2026-11-25 found two ways a name still could. With an island at
      the viewport edge, `declutter` moved a name sideways to keep it
      whole, and the moved name lay across a hall: 808 of 26219 names
      over a grid of cameras. And a new school whose two halls stand
      above and below its roundabout left its name no clear place, so
      the name kept its first place across a roof. Of the three fixes
      offered, the roof check at run time was taken, since it holds
      for every camera and every catalogue; weaker wording was not.
      So `declutter` now tests each place it tries against the roofs
      as painted, and leaves the name out of that view where none is
      clear. A school name also gets five more rows of places, each 4
      iso units further from its roundabout, so the name of such a
      school shows at its island's shore and is not lost
      ("Zoom bands and labels").
14. The label fix of 2026-11-25, on the founder's ruling at the LLS-45
    gate that day: no name lies over a road, a roundabout, a bridge or
    a prerequisite lane, and a name sits just above its building
    wherever it can ("Zoom bands and labels"). Calls made in it by
    Claude, for the founder to review:
    - roads, roundabouts, bridges and lanes are blocked ground in the
      same run time check as the roofs, so the rule holds for every
      camera and every catalogue, not only at a name's settled place;
    - a school name stands to the right or the left of its roundabout,
      between two roads, and no longer under it. With four roads
      leaving the roundabout every place under it and above it within
      12 iso units lies over a road, and every such place further out
      on the island's own land does too. So the name may stand on the
      water at its island's shore, and the rule that its anchor is on
      the island's own land is withdrawn. In the demo campus all three
      school names stand to the right of their roundabout;
    - a course or place name has four more places on each row: three
      quarters and all of its width to one side, tried only after the
      near places above and under. Without them the Registrar's
      Office, the Stadium and Second Course had no clear place and
      would never show. The road to AI Engineering runs behind the
      Registrar's clock tower, so its name stands to the right of the
      tower;
    - Geometry and the Pizza Center keep their names under them. Every
      place above each, near or far, lies across a roof or over a
      road: a road runs behind Geometry, and the Registrar's roof and
      the hub's road stand behind the Pizza Center. `view.test.ts`
      checks each of the nine places, both ways a name with a tail
      may take it;
    - four more names hang under for the same reason, a road or a
      roof behind every near place above: the Coffee Shop, the Hang
      Out, the Swimming Pool and Second Course. The rule "above is the
      rule, under the exception" is now checked name by name, not by
      a count;
    - the first build of the check missed most of the road ground: it
      read the outline of a road layer as one ring, where it is one
      ring for each stretch of road. A unit test now holds every
      stretch;
    - the box of a name is its ink, not its em box. A review of
      2026-11-25 measured the font, Gochi Hand, and found the checks
      blind under the baseline: every check took a name to be one em
      tall and to end at its baseline, where the tail of a 'g', a 'p'
      or a 'y' reaches a third of an em under it, and the halo 1.5
      pixels further. So the tail of Large Course touched its own
      roof, and the 'p' of Sample School, moved by the viewport edge,
      lay in the Library's roof. Of the two fixes offered, the box
      from the font's own bounds was taken; saying "the em box" in
      the spec was not. One box, `nameBox` in `names.ts`, now serves
      the settling, the run time check and the tests, and
      `names.ink.test.ts` reads its numbers from the installed font
      file;
    - three things moved with that box. A name with a tail has each
      place above its building twice: as it is, and higher by the
      depth of the tail, 0.74 iso units, for where the tail would
      hang into the roof. Large Course, Algebra and Sample Course
      take the higher one. Between two roads the ink of a school name
      is centred, not its em box,
      and with tail and halo that ink is taller than the em box was
      taken to be, so all three school names of the demo campus now
      start 20 iso units from their roundabout, where two started at
      16. And a name that `declutter` moves a line up or down moves
      3 pixels further, the halo of both names, so a name under a
      larger one clears its tail;
    - the road rule is now tested for a grown campus too, and for a
      name that kept its place: the school sweep of
      `names.edge.world.test.ts` and its grid of cameras asked only
      the roofs, or only the names that were moved;
    - the name of the picked school or course is boxed with the
      outline it is painted with. A review of 2026-11-25 found that
      the style sheet draws a cheese outline 9 pixels wide round it,
      which reaches 4.5 pixels past the ink, while every check took
      the halo of a name to be 1.5 pixels. So the cheese was painted
      onto the road or the roof the name was placed to clear. Of the
      two fixes offered, placing the name with the outline it has was
      taken; accepting the overlap was not. Where no place the name
      may take has room for the wider outline, the name is drawn
      with the pale halo of any other name and without the cheese,
      rather than left out: picking a school or course must not cost
      it its name, and the picked building keeps its own mark. In
      the demo campus that is Sample School in every view measured
      at 2.4 pixels for each iso unit, and each of the three school
      names in a few views between 2.4 and 3.6. No course or place
      name lost its cheese in the views measured;
    - "new school" is held to the same rule. A review of 2026-11-25
      found the label of an empty plot left out of it: it was
      written 7 units under its slot centre, on the road that runs
      through every slot, and no check asked about it. On the first
      frame 7 of the 8 labels lay over a road or a bridge. Of the two
      courses offered, holding the label to the rule was taken;
      recording it as a known gap was not. So the label now hangs
      under its plot at the plot's shore, 12 iso units under the slot
      centre, has fifteen more places for where that one is taken,
      and is checked at run time as every name is. In the demo
      campus all 8 take the place at the shore. Four calls in it. Its
      place is settled for 2 pixels for each iso unit: there the
      place at the shore is clear at all 8 plots, and at 1.8 it is
      not at plot 2. It is boxed with the ink of its own font,
      Patrick Hand, read from the installed file. It is settled after
      every other name, so no school, course or place name gives way
      to it. And the label of the picked plot is placed with its
      cheese outline, as the name of a picked school is. The cost is
      on the smallest maps: below 2 the label is larger against the
      map than the water between its plot and the roads, so it is
      left out wherever it would lie over one. A phone's full frame,
      390 by 844 at 1.2, shows it when picked at 6 of the 8 plots, where
      it showed at all 8: plots 7 and 8 are left out;
    - a name is kept whole at the top and the bottom of the view, as
      it was at the sides. A review of 2026-11-26 traced a "new
      school" whose baseline was 4 pixels under the top edge: the
      stage hides what passes its edge, so the top 7 pixels of its
      letters were cut off. `declutter` now moves a school, course or
      plot name down or up until its ink and halo are 10 pixels
      inside, and holds the place it moved to against the same roofs,
      ground and names. The other choice was to leave such a name
      out; moving it is what the sides already did. A course or place
      name moved further than one line is left out;
    - two calls from the review of 2026-11-26, pass 7. A school,
      course, place or plot name too wide to be whole between the two
      side margins of the view is left out of that view: held to one
      side it was cut off at the other. A course name 297 pixels wide
      was cut in a view 320 wide. And at the sides a picked name
      keeps the room of its cheese outline, 4.5 pixels past its ink,
      where it kept 3: the outline was 1.5 pixels past the margin.

## The stills

The three approved stills, made by our own generator at 1280 by 800:

![Far: the whole archipelago with the hub in the middle, three school
islands, the sports island, eight small empty plots marked new school,
trunk roads running off the picture and boats on the
sea](doc-5/direction-A4-far.png)

![Mid: the built campus, with course and place names
showing](doc-5/direction-A4-mid.png)

![Near: the hub and the Sample School island, with door canopies, menu
boards and plant pots at each hall](doc-5/direction-A4-near.png)

The stills set the look. Where a still and this text differ on a rule
(which slot, which road, which label), the text wins.

## The archipelago

The campus is a group of islands in a calm sea.

| Part | Where | Holds |
| --- | --- | --- |
| Sea | everywhere else | wave marks, boats, buoys |
| Hub island | slot (0, 0) | The Plaza, the Registrar's Office, the Library, the Coffee Shop, the Pizza Center, the Hang Out |
| School island | the school's own slot | the school's course halls, a roundabout at the slot centre, trees |
| Sports island | slot (1, 0) | the Stadium and the Swimming Pool |
| Olive islet | off the lattice, at its site (see "Island sizes and the islet") | the Meditation Room and a dock; no road reaches it |
| Empty plot | the next free slots | a small island with a signpost, a buoy beside it and the label "new school" |

- The sea fills the map frame wherever nothing stands: at the whole
  campus view, at any window size, and at any pan or zoom the camera
  allows, no point of open sea shows the bare paper of the page. Open
  sea is a point where only the sea is painted. A point under an
  island, a building, a label, a boat or a bus is part of the picture
  and may be any colour of the palette: a ferry's cabin wall is paper
  coloured by design. `e2e/fullcanvas.spec.ts` holds every mover where
  it is for its look, so the capture and the hit test see one frame,
  and counts a point on a mover as picture, not as open sea.
- An island is a set of coast tiles 4 world units wide (half the layout
  tile `T` of 8), raised 1.5 world units above the water. Its rim is the
  golden crust, its inside is lawn, and a shore of pale shallow water
  with a dashed foam line lies around it.
- The coast is crooked: no long straight shore, no lake inside an island.
  An island always covers the footprints of its buildings and the
  landings of its roads.
- The gap rule: no tile of one island lies within 2 coast tiles (8
  world units) of a tile of another, so every island keeps its own
  shore. It holds for every pair of islands shown: hub, sports island,
  islet, school islands and empty plots.
- The places on the hub, the sports island and the islet are the
  amenities and the Registrar's Office the campus has today
  (`placeSpecs.ts`, `places.ts`, `civicPart`), with the names, tooltips
  and windows they have today.
- A hall is the outside of a course building. Picking it, its classroom
  and the fade of its roof and front wall work as today
  (`classroom.md`, `fade.ts`).

## Island sizes and the islet

No island has a size written by hand. Each is the crooked tile set
around what it must cover, inside a limit that keeps the gap rule.

- The reach: how far the coast of an island on a slot may lie from its
  slot centre. Along x it is 50 world units on the long side and 6 on
  the short side. An island west or east of the plaza is long away
  from the plaza and short toward it. An island in the plaza's own
  column, the hub included, is long both ways. Along y every island
  reaches 30 up (toward lower y) and 26 down. Two neighbours along x
  are 64 apart and at least one of them is short toward the other, so
  50 and 6 leave the 8 units of the gap rule; along y, 26 and 30 leave
  them too. An empty plot is short both ways along x.
- A school island seats four halls inside its reach. A fifth hall and
  later ones are still drawn, on lots further out, and the island then
  covers them past its reach: the gap rule is promised for up to four
  halls on a school.
- The amenities and the Registrar's Office keep the footprints they
  have today (`placeSpecs.ts`; the Stadium is 26 by 18, the Meditation
  Room 14 by 14). This lane does not redraw them (open point 3).
- The hub covers the plaza, the footprints of its six places with a
  margin of one coast tile, and the landings of both trunks. The sports
  island covers the Stadium, the Swimming Pool, its roundabout and its
  landings the same way. Both stay inside their reach. Measured with
  the demo fixture: the hub's tiles run from 50 west to 42 east of its
  centre and from 30 up to 26 down; the sports island's from 6 west to
  42 east and from 30 up to 26 down. So the six places fit, at the
  footprints they have today.
- The islet covers the Meditation Room's footprint with a margin of one
  coast tile, and its dock. It is 22 world units across at least, so
  it is larger than the islet of the stills.
- The islet's site is `isletSite` in `apps/web/src/iso/slots.ts`, a
  pure function of the schools' slots. Its candidates, in order, are
  one point for each slot (a, b) with a and b both not 0, taking
  (1, 1) first and then the rest in slot order. The point is 22 world
  units from that slot's centre toward the plaza along both axes, so
  the first candidate is (42, 42), where the stills have it. The site
  is the first candidate whose slot holds no school and at which the
  islet keeps the gap rule against every island shown.
- So a school on the slot whose candidate the islet stands at moves
  the islet, by the rule and with no change to drawing code. With the
  demo fixture that slot is (1, -2): `addschool.world.test.ts` adds a
  school there and finds the islet at (-106, -106), the candidate of
  slot (-2, -2). It also adds a school on (1, 1) and finds the islet
  still at (42, -106).
- The first candidate, (42, 42), is never the site. Slot (1, 1) is
  among the first 8 slots in slot order, so it always holds a school
  or an empty plot, and the islet is too near either. In the world the
  gap rule alone therefore turns down every candidate whose slot holds
  a school; the rule "whose slot holds no school" is checked by itself
  in `slots.test.ts`.
- Measured in phase 4: with the demo fixture the islet stands at
  (42, -106), the candidate of slot (1, -2); with `courses/campus.json`
  at (-42, -106), the candidate of slot (-1, -2). The four candidates
  of ring 2, (42, 42) first, each fail the gap rule: the islet with
  today's 14 by 14 footprint is 32 world units across, and each of
  those sites is 22 from the centre of a slot that holds an empty plot.
  So the islet differs from the stills, and the text wins. It stands
  far from the hub; whether that is wanted is open point 1.

## Lattice and slots

- `PITCH` is 64 world units. The centre of slot (i, j) is the world point
  (64 i, 64 j). `i` grows along world x, down and to the right on screen;
  `j` grows along world y, down and to the left. So (-1, -1) is above the
  plaza on screen, (1, 1) below it, (1, -1) to its right and (-1, 1) to
  its left.
- Every school in `campus.json` has `slot: { i, j }`, two whole numbers,
  either of which may be negative. The validator rules are in
  `packages/course-format/README.md`, "Campus slots": `campus-slot`
  (every school has a slot), `slot-duplicate` (no two schools share one)
  and `slot-reserved` (no school takes a reserved slot).
- The JSON schema leaves `slot` optional, and the validator rule
  `campus-slot` is what requires it. A schema failure stops the campus
  rules from running, so a required key in the schema would report a
  missing slot as `schema` and `campus-slot` could never fire.
- Reserved slots, never given to a school: (0, 0), the hub, and (1, 0),
  the sports island. The olive islet is off the lattice and holds no
  slot.
- A school's island is built around its slot centre from the school's
  slot and courses alone, by pure functions. Nothing about an island is
  placed by hand for one school. The lighthouse and the docks are
  placed by the rules under "Scatter and placement rules".

Slots in use:

| Data | School | Slot |
| --- | --- | --- |
| Demo fixture (`campusFixture.ts`) | `sample` | (-1, 0) |
| Demo fixture | `ai-engineering` | (0, -1) |
| Demo fixture | `maths` | (0, 1) |
| `courses/campus.json` | `sample-school` | (-1, 0) |
| `courses/campus.json` | `mathematics` | (0, 1) |

## Slot order

The slot order says which empty slot the next school takes. It is one
pure function, `slotOrder` in `apps/web/src/iso/slots.ts`, and replacing
that one function changes the rule everywhere.

The default order:

1. Rings go outward from the plaza. Ring r holds the 4r slots with
   |i| + |j| = r, a diamond on the lattice.
2. Inside a ring the walk is clockwise on screen. It starts at the slot
   (-ceil(r / 2), -floor(r / 2)), which is the slot of the ring's top row
   on the screen's centre line, or just left of it when the row has no
   middle slot.
3. Reserved slots are skipped, so (0, 0) and (1, 0) are never returned.

| Ring | Order |
| --- | --- |
| 1 | (-1, 0), (0, -1), then (1, 0) is skipped, (0, 1) |
| 2 | (-1, -1), (0, -2), (1, -1), (2, 0), (1, 1), (0, 2), (-1, 1), (-2, 0) |
| 3 | (-2, -1), (-1, -2), (0, -3), (1, -2), (2, -1), (3, 0), (2, 1), (1, 2), (0, 3), (-1, 2), (-2, 1), (-3, 0) |

The next school takes the first slot in this order that no school holds.
The order advises the author of `campus.json`; the app draws a school at
the slot its data gives, wherever that is.

Empty plots: the campus shows the first 8 slots in slot order that no
school holds. With three schools on ring 1 they are the eight slots of
ring 2. Plot 1 is the slot the next school takes.

## Roads and bridges

Every road is a straight line along a lattice line. No road bends,
curves or runs on a diagonal.

1. Trunks. Two trunk roads cross at The Plaza: one along j = 0 and one
   along i = 0. Both have one length. Let R be the largest of |i| and
   |j| over every slot shown (school, sports island or empty plot).
   Each trunk runs from -(64 R + 102) to 64 R + 102 world units, the
   same both ways whether or not a slot is shown at that end, and stops
   off the first frame. With the demo fixture the plots are the eight
   slots of ring 2, R is 2, and each trunk runs from -230 to 230. With
   `courses/campus.json` (two schools) the plots are (0, -1) and the
   first seven of ring 2, which include (2, 0), so R is 2 and each
   trunk again runs from -230 to 230, although (-2, 0) is not shown.
2. Rings. Ring road k is the square of lattice lines through the four
   corner slots (k, k), (k, -k), (-k, k) and (-k, -k). Every slot is on
   a trunk or on the ring road k = max(|i|, |j|), and every ring road
   crosses both trunks, so every island is joined to the plaza. Ring
   road 1 is always drawn. A ring road above 1 is drawn, whole, as soon
   as a school or an empty plot sits on it off both trunks.
   A ring road is not a ring of the slot order. Ring road k is
   numbered by max(|i|, |j|) and ring r of "Slot order" by |i| + |j|,
   so the two numbers agree only on the trunks: (1, 1) is in ring 2
   and on ring road 1, and (2, 1) is in ring 3 and on ring road 2.
3. Bridges. Wherever a road is over water it is a bridge span, one span
   for each unbroken stretch of water. A span is straight, because its
   road is. A trunk span is a stone bridge: stone piers and red rails. A
   ring span is a wooden bridge: a plank deck, posts and wooden rails.
   A rail stops where another road joins or crosses its span, so no
   rail lies across a carriageway.
4. On land every road has the same ground: an ink edge, a pale kerb, the
   carriageway (4 world units wide, 5.4 with the kerbs) and a dashed
   centre line. Each school island and the sports island has a
   roundabout at its slot centre.
5. Trunks and ring roads carry no accessible name and take no click.
6. A prerequisite road joins a course to each course it needs. It is a
   strip painted on the ground, with arrows toward the course that
   needs it, named "Prerequisite road: A to B" as today, and it can be
   picked. It runs from the door of the first hall to its island's slot
   centre, along the trunk and ring roads by the shortest way to the
   other island's slot centre, and to the door there; over water it is
   always on a road. Roads that share a stretch run side by side, each
   in one of three lanes of the carriageway, so each can be seen and
   picked. A road keeps one lane for its whole length: taken in list
   order, it gets the lowest lane that no earlier road sharing a
   stretch with it holds (`roadLanes` in `world.ts`). The limit: the
   carriageway has three lanes, so when a road shares stretches with
   roads in all three, it takes the lane in which it shares the least
   length, and lies on another road there. The plaza's paving lies
   over them where they cross it.

## Piece catalogue

Each piece is one module with its own test file under
`apps/web/src/iso/pieces/`. A piece is a pure function from its inputs
to draw list items (`DrawItem`), in the palette `C` of `shapes.ts`. The
count of a piece is its shapes: one shape is one drawn SVG element. The
`<g>` that wraps an item is not part of the piece count; the render
budget counts it.

| Piece | Module | Shapes | From | Notes |
| --- | --- | --- | --- | --- |
| Island land | `ground/island` | 6 | ticket | crust side and top, crust ticks, lawn, lawn checker; a ground sheet |
| Shore | `ground/shore` | 2 | generator | shallow water ring and dashed foam line, outside the island's tiles; island and shore together are the ticket's 8 |
| Tree grove | `ground/islandTrees` | 4 | generator | on inland tiles |
| Tree cluster | `ground/islandTrees` | 4 | generator | on inland tiles |
| Palm | `ground/islandTrees` | 3 | generator | on coast tiles |
| Dock | `ground/dock` | 4 | generator | deck, planks, posts; one on the hub, one on the islet |
| Lighthouse | `ground/lighthouse` | 8 | generator | one on the campus, placed by rule |
| Buoy | `ground/buoy` | 4 | generator | one beside each empty plot, on water |
| Waves | `ground/waves` | 1 | generator | every wave mark in one shape, on water only |
| Road ground | `roads/trunkRoad` | 4 | generator | for the whole network, trunks and rings together, plus 4 for each roundabout |
| Stone bridge span | `roads/stoneBridge` | 4 | ticket | 2 in the below item, 1 in the far rail item, 1 in the near rail item |
| Wooden bridge span | `roads/woodenBridge` | 6 | ticket | 4 in the below item, 1 in the far rail item, 1 in the near rail item |
| Signpost | `roads/signpost` | 3 | generator | one on each empty plot |
| Sailboat | `movers/boats` | 8 | generator | with its wake |
| Rowing boat | `movers/boats` | 7 | generator | with its ripple |
| Fishing boat | `movers/boats` | 7 | generator | with its ripple |
| Ferry | `movers/boats` | 11 | generator | with its wake |
| Eco bus | `movers/ecoBus` | 10 | ticket | heads along x or along y only |
| Hall | `movers/halls` | at most 19 | generator | the outside of a course building, door kit apart |
| Hall door kit | `movers/halls` | at most 6 | generator | canopy, menu board, plant pots; near detail |

"Generator" counts were taken from the mockup generator on 2026-11-13.
Phase 4 counted the shapes of every piece in the world built from the
demo fixture, and each agrees with its row. The lighthouse's 8 are 7 in
its tower item and 1 in its beam item. After the look pass each of the
five halls of the fixture has 16 shapes outside and 6 in the door kit;
a hall with a clock tower has 19.

Rules every piece follows, each checked by the shared harness
(`pieces/harness.ts`) in the piece's own test:

1. Count: the piece has exactly its shapes from the table (for a hall,
   no more than them).
2. Depth: every item's `box` bounds what it paints, and the piece takes
   its place among other boxes through `depthSort`. Island land and
   shore are ground sheets, painted before everything that stands. So
   are the waves, the road ground, the prerequisite roads, the plaza's
   paving, and a dock that runs away from the viewer. Ground sheets
   are not depth sorted, because the box of an island is the rectangle
   round its crooked coast and holds water where boats, docks and
   bridges are. They are painted in this order: shores, waves, such a
   dock, land, road ground, prerequisite roads, plaza. `World.ground`
   says how many items at the front of `World.items` they are. A
   bridge span is three items with a depth box each, and none of the
   three boxes overlaps the box of a bus on the span:
   - the below item (girder, piers and, on a wooden span, the plank
     deck), whose box stops at the island top, 1.5 world units up,
     where the bus box starts;
   - the far rail item, a strip along the far kerb;
   - the near rail item, a strip along the near kerb.

   A bus box stays inside the carriageway, between the kerbs. So
   `depthSort` paints the below item and the far rail, then the bus,
   then the near rail, each pair by a separating axis and never by
   centre depth. One box for deck, piers and far rail together would
   overlap the bus box, and `compareBoxes` would then fall back to
   centre depth and could paint the bus under the deck.
3. Pick: an item that names a place carries its `hit`; scenery is
   `inert` and lets a click through. A school island's land is the one
   item that carries its school's `hit` and name. At runtime the pick
   is plain DOM, as for every item: the land's `<g>` takes the click.
   No tile is looked up. In tests `pickAt` and `hitTest` find the land
   by its painted shapes. An empty plot's land carries the plot's
   `hit` the same way. Every shore, and the land of the hub, the
   sports island and the islet, is `inert`.
4. Determinism: building the piece twice gives the same items. Any
   scatter comes from `hash3` or another pure hash of position, never
   the clock or `Math.random`.
5. Reduced motion: a piece that moves gives a still frame.

Scatter and placement rules:

- Trees: each island tile draws from a pure hash of its tile position.
  A coast tile, one with water on any of its four sides, may hold a
  palm, about 1 time in 12. Every other tile is inland and may hold a
  round tree, a grove or a cluster, whether it is lawn or crust; the
  tree's shadow takes the colour of what it stands on. No tree stands
  within 4.6 world units of a road's centre line, on a building's
  footprint with a 2 unit margin or where the door kit of a hall
  stands, and none stands on an empty plot. An island keeps its share:
  one tree for every 21 of its tiles, and 3 at least. It keeps the
  tiles that drew lowest, so its trees are spread over it, and leaves
  out a tree that would stand in the crown of one kept before it and
  any palm past a quarter of the share. The world holds at most 60
  island trees however many schools there are. When the cap binds,
  islands are served in this order: the hub, then the sports island,
  then the islet, then the schools by their slot's position in slot
  order.
- The lighthouse stands on the island of the school whose slot comes
  first in slot order, or on the hub when there is no school. Its tile
  is that island's crust tile farthest from the plaza that is clear of
  roads and footprints as a tree must be; ties go to the lower j, then
  the lower i. With the demo fixture that is the Sample School island,
  as in the stills.
- Docks: one on the hub and one on the islet, and no other. Each
  starts at the crust tile of its island nearest the other island's
  centre (ties as for the lighthouse) and runs out over the water along
  x or along y, whichever points more nearly at the other island. The
  third dock of the stills, on a school island, is not built.
- Buoys: one beside each empty plot, at the plot's slot centre plus
  (11, 7) world units, and no other. The three loose buoys of the
  stills are not built.
- A course hall takes its look (roof shape, wall colour, canopy and
  trim) from a pure function of its course, so a new course needs no
  drawing code. Every hall keeps the 20 by 14 footprint and the one
  storey of the classroom inside it (Decisions, item 6). "The A4 look",
  item 1, says what every hall has.
- Boats, buoys and docks touch water only. A boat or a buoy keeps off
  every island tile and every shore.
- The campus holds 4 eco buses and 10 boats (3 sailboats, 2 rowing
  boats, 3 fishing boats, 2 ferries) however many schools there are, so
  they never grow the render budget.

New colours, each a design token in `tokens.css` mirrored in `C` and
checked pair by pair by `tokens.test.ts`:

| Token | Colour | Used for |
| --- | --- | --- |
| `--sea` | `#a3d2da` | the sea |
| `--sea-deep` | `#92c7d1` | deeper patches of sea |
| `--lawn` | `#c5deb1` | island lawn |
| `--lawn-dark` | `#aed29f` | lawn checker |
| `--leaf` | `#5fa069` | leaf highlights, the eco bus |
| `--glass` | `#bfe3ea` | windows |
| `--roof` | `#c4472f` | a roof's lit slope |
| `--roof-side` | `#ac432e` | a roof's slope toward +x |
| `--roof-shade` | `#963f2e` | a roof's far slope, tile rows |
| `--brick` | `#d1715d` | the brick base of a wall, chimneys |

## The A4 look

The look pass of 2026-11-17 (Decisions, item 13). The stills are the
measure; nothing here moves a hall, an island, a road or a place.

1. Halls. The outside of a hall stands 5 world units high over the
   same 20 by 14 footprint (`HALL_WALL` in `pieces/movers/halls.ts`).
   Each front wall is a brick base, between a third and two thirds of
   the wall, under an upper wall in the hall's wall colour, with a row
   of small windows in each, no pane over 1.2 units high. The roof is
   a steep gable, 30 degrees at least, or a flat roof with solar
   panels, and never a hip. There are three roof shapes: `gable`, whose
   ridge runs along the long side; `front`, one wide gable toward the
   viewer; and `flat`. The six styles of `HALLS` share them out, and a
   course takes its style from its id. Every hall has a chimney with
   smoke, whatever its roof. A hall is still at most 19 shapes.
2. Colour and line. The roof reds and the brick are tokens, measured
   on `direction-A4-near.png` on 2026-11-17: `#c4472f` on the lit
   slope, `#ac432e` on the slope toward +x, `#963f2e` on the far slope
   and `#d1715d` on lit brick. The lit red is the tomato the build had
   before. The halls, the places, the Registrar's Office, the plaza,
   its fountain and its lamps are drawn with crisp, even outlines: no
   wobble is applied to them, and no face of theirs is hatched. The
   islands, the roads and the classroom inside a hall keep their hand
   drawn wobble.
3. Places. Each amenity and the Registrar's Office keeps its shape and
   its footprint. The Registrar and the Pizza Center are roofed in the
   roof reds; the Library in stone under its green dome; every window
   is the glass token; the Registrar, the Pizza Center and the Coffee
   Shop stand on a brick base on both faces the viewer sees.
4. The plaza is a round disc of plain cream (`--dough-tint`) with a
   dashed ring inside its edge. At its middle stands a round fountain:
   a basin of water and, on a post, a slice of pizza, point down,
   under its crust. Four lamp posts, each under a gold lantern, stand
   on gold rings of the paving, clear of both trunks. The fountain is
   at most 8 shapes; the jets are gone. Since LLS-171 slice 3 the disc is
   paved in stone flags, as doc-16 states.
5. Trees. "Scatter and placement rules" holds the rule. Measured with
   the demo fixture: 27 groves and clusters and 10 palms, where there
   were 6 and 30; 3 round trees at least on every island but the
   islet, which has 2.
6. Names. "Zoom bands and labels" holds the rules: a school name
   larger than a course name, a thin halo, a course or place name just
   above its building, a school name beside its roundabout, no name
   across a roof, over a road or over another name.
7. The door kit of a hall is the generator's, 1.6 times as large along
   the wall and upward (`KIT_SCALE`), so the canopy, the menu board and
   the pots read at the mid zoom: at 5.6 pixels for each iso unit the
   kit is 45 pixels wide at least. It stands out from its wall by 1.6
   world units at most, short of the kerb, and no tree stands there.
8. The sea has four deeper patches, one on each side of the built
   campus: left, right, above and below the hub. Each lies whole
   inside the campus frame, so the first frame cuts none of them off.

## Zoom bands and labels

The camera is the existing one (`camera.ts`: `frameCam`, `frameIn`,
`flight`, `clampCam`). Scale is `cam.s`, pixels per iso unit.

Three zoom levels, as the stills show them at 1280 by 800:

| Level | Frames | Scale in the still |
| --- | --- | --- |
| Far | the whole archipelago with its empty plots | 4.3 |
| Mid | the built campus | 5.6 |
| Near | the hub and one school | 8.2 |

- The campus frame is the screen rectangle around the projected bounds
  of every island shown, empty plots included. It is not one world box
  around them: a diamond of slots projects to a rectangle on screen, and
  a world box around it would waste half the view. The pan clamp keeps
  the view centre over it, and the zoom floor is 0.8 of its fitted
  scale, so a plot stays reachable. The run of the trunks past the last
  slot is outside the frame.
- The built campus frame (`built` beside `frame` in `layout.ts`, LLS-163)
  is the same rectangle round the hub, the sports island, the islet and
  the school islands, with no empty plot. The first frame and "Whole
  campus" fit it, so a campus with few schools fills a phone's screen
  and not a third of it. The campus target's frame is the built frame.
- At 1280 by 800 with the demo fixture the first frame is in the far
  band, at 4.21 pixels for each iso unit, and the full frame at 3.95
  (Decisions, item 8).

Two detail bands, split at `LOD_FAR`, 5 pixels per iso unit:

| Band | When | Drawn |
| --- | --- | --- |
| far | `cam.s` below 5 | everything but near detail |
| near | `cam.s` 5 or more | everything |

- Near detail is the door kit of every hall, every course name and
  every place name.
- In the far band near detail is not in the DOM, and it is never
  hidden with CSS. Door kits are draw list items: the world built for
  the far band has none in `world.items`. Names are not draw list
  items: they are `world.labels`, and `visibleLabels` (`labels.ts`)
  leaves course names out in the far band. A civic name (the Registrar's
  Office and the seven places) is the exception (LLS-163): it shows in
  both bands once its building is as wide on screen as its `minPx`, 24
  pixels, and `declutter` drops it where it collides.
- Crossing the split builds the world's items for the new band. A
  camera move inside one band does not rebuild them.
- The scene container, the element named "Campus map", carries the
  band as `data-band="far"` or `data-band="near"`.

Labels:

- A school name shows in both bands, while it can be written 12
  pixels high at least (see the sizes below) and its island is less
  than 0.7 of the viewport width. It stands beside the roundabout of
  its island and never on it, at the first of these places where it
  lies across no roof and over no road (`schoolNameSpots` in
  `names.ts`):
    1. under the roundabout on screen, or above it, or a quarter or
       half the name's width to one side of either, 5.4 iso units from
       its middle. Under the roundabout the name hangs from its
       anchor, so it clears the roundabout at every zoom. A road that
       leaves the roundabout that way lies under each of these, so
       they are clear only on an island with fewer than four roads;
    2. to the right of the roundabout, then to its left, between the
       two roads that leave it on that side. The name starts, or ends,
       16 iso units from the middle of the roundabout, then 20, then
       24 (`SCHOOL_SIDE_OFF`, `SCHOOL_SIDE_STEPS`). Its ink, from the
       top of its letters to the end of its tails, is centred 1.4 iso
       units above the middle of the roundabout, since the rail of
       the lower road stands higher on screen than the road. A name
       of any length fits here;
    3. further out under the roundabout or above it, as the next item
       says.
- A name to one side is held by its near end, not by its middle
  (`side` of a label). So the end by the roundabout stays where it is
  at every size the name is written, in both bands and on a small
  map, and the name never drifts away as the learner zooms in.
- A school name may stand on the water at its island's shore. An
  island is small, and with four roads leaving its roundabout no
  place on its own land is clear of them. The earlier rule, that the
  name's anchor is on the island's own land, is withdrawn (Decisions,
  item 14). In the demo campus all three school names start 20 iso
  units to the right of their roundabout: at 16 the ink of a name
  with its halo does not fit between the two roads.
- Above its roundabout a school name with a tail stands higher by the
  depth of the tail, so the tail is clear of the kerb.
- Where halls stand all round the roundabout and none of those
  places is clear, the school name goes further out: 4 iso units
  further under the roundabout or above it, straight or a quarter of
  the name's width to one side, and so on five times over, up to 20
  iso units further (`SCHOOL_NAME_STEP` and `SCHOOL_NAME_STEPS`). The
  nearest clear place wins. These rows are the last resort, for an
  island where both sides of the roundabout are taken as well. A new
  school with two halls on slot (1, -1), whose name went to these rows
  before the places to one side existed, now has its name to the left
  of its roundabout.
- A course name and a place name show in the near band only. Past that,
  the rules of `labels.ts` hold as today: a name drops out when its
  building is too small or too large on screen or its roof is off, and
  room and item names show inside an open classroom.
- A course name and a place name stand just above the highest point
  their building paints, over its middle, 0.7 iso units clear. That is
  the place wherever it is clear. Where a roof or a road is in the way
  the name takes the first clear place of these, in this order
  (`buildingNameSpots`, `NAME_MOVES`):
    1. above, a quarter of its width to the left, then to the right,
       then half its width. A name with a tail, such as the 'g' of
       Large Course, has each place above twice: as it is, for where
       the tail hangs clear beside the roof, and then higher by the
       depth of the tail, 0.74 iso units;
    2. just under the lowest point the building paints, over its
       middle, then with the same moves;
    3. above, three quarters of its width to one side, then all of it;
    4. under, with those far moves.
  Smoke does not count as a roof. A name hangs under its building only
  where every near place above it is taken, and `view.test.ts` checks
  that for each name that does.
- A name on a far move is held by its near end, a quarter or half its
  width past the middle of its building, so it stays by its building
  when it is written smaller against the map. In the demo campus the
  Registrar's Office and the Stadium stand above on a far move, and
  Second Course under on one. The Registrar's Office stands all of its
  width to the right: it starts 11.2 iso units to the right of the
  middle of its building, half its own width, 0.7 iso units above the
  top of the clock tower, and runs 22.4 further, over the water. The
  Stadium and Second Course stand all of their width to the left.
- Geometry and the Pizza Center keep their names under them, because
  every place above each, near or far, is blocked: a road runs behind
  Geometry, and the Registrar's roof and the hub's road stand behind
  the Pizza Center.
- The box of a name, in every check below, is the name as painted
  and not its em box (`nameBox` in `names.ts`): its ink and the halo
  round it. School, course and place names are written in Gochi Hand.
  Measured in the installed font file, its letters reach 0.69 of an
  em over the baseline, a letter with no tail 0.11 under it, and a
  tail, such as that of a 'g', a 'p' or a 'y', 0.33. The box takes
  0.7 over the baseline, 0.11 under it, or 0.34 where a letter of the
  name has a tail (`NAME_INK`, `inkOf`), and the halo, 1.5 pixels, on
  every side (`NAME_HALO`). The name of the picked school or course
  has a wider outline, in cheese: its halo is 4.5 pixels on every
  side (`FOCUS_HALO`). A letter outside ASCII is not measured:
  its name gets the whole em and a tail. `names.ink.test.ts` holds every
  glyph of the font to these numbers, and both halos to the style
  sheet.
- The width of a name is measured too, and is not an estimate: it is
  the sum of the advance widths of its characters, as the installed
  font file has them (`widthOf` and `NAME_ADVANCE` in `names.ts`, a
  table for the 95 printable ASCII characters of each font). In Gochi
  Hand an 'M' is 0.69 of an em wide, a 'W' 0.85, an 'm' 0.71, a 'w'
  0.77 and an 'i' 0.22, so "WWW Workshop" is 6.87 ems wide and
  "Registrar's Office" 7.01. A character outside the table is taken to
  be as wide as the widest in it and never less than an em. The
  widest is 0.99 of an em in Gochi Hand and 0.68 in Patrick Hand, so
  it is 1 em in both. Neither font draws such a character: the
  browser takes it from another font, and the review of 2026-11-26
  measured an emoji there at 1.0 em, wider than the 0.99 the table
  gave it before. A school, course, place or room name is measured in
  Gochi Hand; an item name and "new school" in Patrick Hand, where
  "new school" is 3.81 ems wide (`faceOf`). One width serves every
  check: the box of a name (`nameBox`), the places a name is offered
  and settled on, the roofs and the blocked ground (`liesAcross`), the
  names it must not lie over and the viewport edge (`declutter`), and
  the end a name to one side is held by. The table holds the advances
  alone, not what a font moves a pair of letters together or apart;
  measured in Chromium on 2026-11-26, each name of the demo campus
  that was in view is painted within 0.02 pixels of its sum.
  `names.width.test.ts` holds every number of the table to the
  installed font files, and holds "WWW Workshop" and "MOMA Museum", in
  the hall where Algebra stands, off the roads with the width read
  from the file. The earlier rule, half an em for each letter, made
  "WWW Workshop" at 16 pixels 7 pixels too narrow on each side.
- "new school" is written in the body font, Patrick Hand, and
  is boxed with the ink of that font: its 'h' reaches 0.716 of an em
  over the baseline and no letter of it more than 0.005 under, so its
  box takes 0.72 and 0.01 (`PLOT_INK`), with the same halo. The same
  test reads both from the installed Patrick Hand file.
- No name lies across a roof, a hall's wall or the plaza's fountain,
  and no name lies over another. The world settles each name on its place once, when it is
  built (`settleNames`), against the roofs as painted and the names
  settled before it, with the name and its halo as large as they
  ever are against the map: a course or place name at 5 pixels for
  each iso unit, a school name at 3.5 and its halo at 2.33, the
  smallest scale it shows at. A name that `declutter` moves up or
  down moves by its line and the halo of both names, so it clears
  the tail of a larger name over it. At run time `declutter` still
  moves or drops a name that collides. A course or place name is
  dropped from a place whose middle is further sideways from its
  anchor than half its width and half a pixel, measured after the
  move `declutter` tried and after the viewport edge has held it:
  there it would name the wrong building. Its width is here the width
  of its line and 3 pixels on each side.
- No school, course or place name, and no "new school", lies over a
  road, a roundabout, a bridge or a yellow prerequisite lane, in
  either band and in every viewport. These are blocked ground, in the same check as the roofs
  (`nameMasses` and `liesAcross` in `names.ts`). Blocked ground is
  what the road ground paints, stretch by stretch and roundabout by
  roundabout, every item of a bridge span with its piers and rails,
  and every lane. A name lies over it where its box comes within 0.3
  iso units of a road's or a bridge's outline (`GROUND_EDGE`: a name
  on the ink of a kerb reads as on the road), or within half the
  width of a lane or a rail. This is stricter than the roof check,
  which asks a grid of points, because a lane is narrower than that
  grid is fine. Lawn, crust, trees and water stay open.
- The rule holds in every view, and not only at a name's settled
  place. `declutter` tests each place it tries for a school, course
  or place name, and the one place of a "new school", against the
  roofs and the blocked ground as painted,
  with the name as painted too: its ink and halo at the size it is
  written in that view (`liesAcross` in `names.ts`: a 9 by 4 grid of
  points over the box of the name for a roof, the whole box for
  blocked ground). That covers a name the viewport
  edge moved sideways, a name moved off another name, and a name the
  world found no clear place for, which keeps its first place. Where
  no place it may take is clear, the name is left out of that view,
  and shows again when the camera moves or comes closer. The button
  of its school or course is not changed by this: only the painted
  name is left out.
- The name of the picked school or course is held to the same rule
  with its cheese outline as painted. `declutter` places it first
  and tries each place it may take with the wider halo, so the
  cheese lies on no roof, road, roundabout, bridge or lane, and
  under no other name. Where none of those places has that room, the
  name is tried again with the pale halo and drawn without the
  cheese. So a picked name shows in every view where it would show
  unpicked. The label of the picked plot is held to the rule the
  same way. A room or item name keeps its cheese outline as before:
  it stands inside an open building, where no road runs.
- Sizes, in pixels: a school name 23 in the near band and 18 in the
  far band, a course or place name 16, "new school" 13. A school name
  is larger than a course name in both bands. Every name has a pale
  outline 3 pixels wide, half of it outside the letters as its halo.
  The name of what the learner picked has a cheese outline 9 pixels
  wide in its place. `labelPx` in `labels.ts` and `iso.css` hold the
  same sizes.
- Below 3.5 pixels for each iso unit (`SETTLED_S` in `names.ts`) a
  school name is written smaller, in step with the map: 18 times the
  scale over 3.5, so 16.25 pixels at 3.16 and 13 at 2.53. Against the
  map it is then never larger than at 3.5, the size `settleNames`
  found its place for, so its settled place stays clear at every
  scale and in every viewport. The label carries that size itself (`px` of a shown
  label, drawn as its own font size); from 3.5 up the style sheet's
  size holds. Below 2.33 pixels for each iso unit the name keeps 12
  pixels, the floor (LLS-163, lead decision 2026-12-22, for the founder to confirm): it is
  larger against the map than where it was settled, so `declutter`
  leaves it out where it then lies across a roof, a road or another
  name, and may move it up to half its width aside or a line up or
  down, as it does a course name. A civic name (the Registrar's Office
  and the places) in the far band is written the same way, from 16
  pixels down to the same floor of 12, so a phone's first frame, the built
  campus at 1.28, names "Mathematics" and the places that stand clear of the roads. The
  Pizza Center and the Registrar's Office stand at the hub's crossing,
  where every place for a name at that size lies across a road, so they
  show from a closer view. No other name changes size with the scale.
- Every empty plot shows "new school" in the near band, and in the far
  band only the plot that is picked (LLS-163), in the small label
  size and the soft ink colour, while the plot's frame (56 by 56 world
  units, 112 iso units wide) is at least 60 pixels wide and less than
  1.3 of the viewport width, and the label lies over no road in that
  view. Flying to a plot fits its frame in the view, so the label
  shows there; wheeling in past 1.3 drops it, as a school name drops
  out earlier. Like a school name, it is kept inside the viewport and
  never cut off at its edge.
- A school, course, place or plot name is never cut off at an edge of
  the viewport: left, right, top or bottom. The stage hides what
  passes its edge, so `declutter` moves the name inward until it is
  10 pixels inside (`EDGE_MARGIN` in `labels.ts`). At the sides that
  is the width of its line as its font writes it (`widthOf`) and 3
  pixels more on each side (`SIDE_PAD`), or 4.5 where the name is
  painted with the cheese outline of a picked name; at the top and
  the bottom it is its ink and its halo as painted (`nameBox`), that
  outline included. The place it is moved to is held to every rule
  above: across no roof, over no blocked ground, under no other name.
  Where it is not clear, the name is left out of that view. A name
  wider than the view less both side margins, with that room on each
  side, cannot be whole in it and is left out of that view as well:
  at 16 pixels a course or place name of more than 294 pixels in a
  view 320 wide. A school name is held to the same sum at the size it
  is written, which grows with the map: "School of Computational
  Linguistics and Cognitive Science" is 120 pixels of ink for each
  pixel of scale, so in a view 320 wide, which holds 294, it is whole
  up to 2.44 pixels for each iso unit and left out from 2.45, and in
  a view 390 wide, which holds 364, it is whole up to 3.03 and left
  out from 3.04 (`names.edge.world.test.ts`). The rule is written for "new school"
  too, but in practice it cannot fire for it: the label is about 50
  pixels of ink at 13, so the view would have to be under 76 pixels
  wide, or under 79 for a picked plot, and the narrowest view this
  spec measures is 320. A picked name too wide with its cheese
  outline is tried again with the pale halo, as above. A course or
  place name
  that the top or the bottom edge would hold further than one line
  from its anchor, its font size plus 4 pixels and both halos, is
  left out too, as one held further than half its width sideways is,
  both measured from its anchor after any move `declutter` made. A
  room or item name is not moved.
- So a shown name stands in one of a fixed set of places, and
  `places.world.test.ts` works each out from the anchor and holds the
  name to it to the pixel, for a name that is not picked: that check
  picks no name in its views. The wider side room of a picked name is held
  by the side sweep in `names.edge.world.test.ts`. A school, course
  or place name stands at
  its anchor, a line up or down from it, half its width to one side,
  or both; a line is its font size, 4 pixels and the halo of both
  names, 30 pixels for a school name of 23. The viewport edge then
  holds it, and a "new school", inside the margin. The anchor of a
  name held by one end is that end, so its middle is half its width
  from it, as wide as its own font writes it: Gochi Hand for a
  school, course or place name, Patrick Hand for "new school".
- "new school" hangs under its plot on screen, on the water at the
  plot's shore: the top of its line is 12 iso units under the slot
  centre (`PLOT_NAME_OFF`), at every zoom. A road runs through the
  centre of every slot ("Roads and bridges", item 2), so no place on
  the plot itself is clear. Under the plot the label is between the
  two roads that may leave the slot down the screen. Where that place
  is taken the label takes the first clear one of these, in this
  order (`plotNameSpots` in `names.ts`):
    1. further under, 2 iso units at a time, up to 20;
    2. above the plot, its baseline 12 to 20 iso units over the slot
       centre;
    3. to the right, then to the left, between two roads: its near
       end 16, 20 or 24 iso units from the slot centre, as a school
       name stands beside its roundabout.
  In the demo campus all 8 labels take the place at the shore. So do
  the 8 of each campus measured with one more school: on each of the
  8 plot slots, on (2, 1) and on (1, -2).
- "new school" is 13 pixels at every scale, so against the map it is
  larger the smaller the map is. Its place is settled for 2 pixels
  for each iso unit (`PLOT_SETTLED_S`), where the label with its halo
  is 26.3 iso units wide, and is clear from there up. It is settled
  after every other name, whatever the order of the labels, so no
  school, course or place name gives way to it. A course or place
  name shows in the near band only, so the label meets one at the
  size it has at 5. At run time `declutter` never moves the label
  aside: it is drawn at its place, kept whole by the viewport edge,
  or left out. Below 2 it is left out of a view wherever it would
  lie over a road there. In the demo campus all 8 still show at 1.25
  with the camera on the middle of the campus, in each view measured
  that is 768 pixels wide or wider: 1920 by 1080, 1440 by 900, 1280
  by 800, 1280 by 760, 1024 by 768, 820 by 1180 and 768 by 1024. On a
  phone 390 by 844 at 1.25 only plots 1 to 6 show.
  With the full frame (the farthest zoom out, the plots included; the
  first frame is the built campus since LLS-163) on a phone, 390 by 844
  at 1.2, plots 7 and 8 are left out when picked, so "new school" shows
  at 6 of the 8. Lower down the count depends on the camera as well as
  the scale: the full frame of a phone 360 by 740, at 1.11, shows it at
  plots 5 and 6, and at 1.1
  with the camera on the middle of the campus at 1280 by 800 it shows
  at plot 5 only (`names.edge.world.test.ts` holds all of these).
  So it outlasts the school names, which are written at 12 pixels below 2.33 and left out only where they collide.
- Labels are drawn text, hidden from assistive technology as today; the
  accessible names below carry the same words.

## Motion and reduced motion

- Boats and eco buses move, slowly. Nothing else on the islands or the
  sea moves. The sky plane and the camera flights are unchanged.
- A bus runs along one road, along x or along y, and never takes a
  diagonal heading. A boat drifts along x or along y over water.
- A mover is moved by a CSS transform on its own element. The draw list
  is not rebuilt and React renders nothing for a frame of motion.
- A run repeats. At the end of its run a mover fades out, and it fades
  in again at the start, so it never backs up.
- A mover's depth box bounds its whole run, and no two runs cross. A
  bus box stays between the kerbs of its road and above the island
  top, so it overlaps the box of no static item: buildings, trees and
  rails are off the carriageway, and bridge parts under the deck stop
  where the bus box starts (piece rule 2). The paint order is
  therefore the same for every frame. `roads/bridgeDepth.test.ts`
  checks a bus whose run crosses a stone span and a wooden span.
- The still frame of a mover is its place in the draw list. It is a pure
  function of the catalogue, so the first painted frame is the same
  every time.
- Under `prefers-reduced-motion: reduce` nothing moves: every boat and
  bus stands in its still frame.
- The app does nothing when the tab is hidden: it has no listener for
  it. Movers are CSS animations, and the browser decides whether a
  hidden tab animates. No test covers this, because the app enforces
  nothing here.
- "Back out" and the breadcrumb are drawn only below the whole campus,
  where the trail has more than one place (LLS-163); at the whole
  campus the toolbar is "Whole campus" and "Pause motion" on one row.
  When "Back out" reaches the whole campus and goes away, the keyboard
  focus moves to "Whole campus", so it is not dropped on the page (rule
  `focus-leaves-back-out-for-whole-campus`).
- The map's toolbar has a "Pause motion" toggle beside "Whole campus".
  Its text stays the same and its pressed state says which, as the
  Bookmark toggle does (`classroom.md`). Pressed, every boat and bus
  stops where it is, by the next frame the browser draws, and the scene
  container carries
  `data-motion="paused"`; not pressed, it carries
  `data-motion="running"`. Boats and buses move for longer than five seconds
  beside other content, so a learner must be able to stop them (WCAG
  2.2.2). Under reduced motion nothing moves and the toggle is not
  shown.

## Keyboard reach and accessible names

Every place a pointer can pick, the keyboard can reach: it is a
`role="button"` with `tabIndex` 0 and an `aria-label`, activated by
Enter or Space. Each target has exactly one item carrying its name, and
names are unique.

The focus ring (LLS-51) is one HTML box, `.focus-mark`, laid over the
stage by `IsoCampus` and never a shape in the scene, since a roof or a
nearer building would cover that and the camera would shrink it. It shows
while a map button matches `:focus-visible` (a mouse click shows none) and
follows the button on every camera change, placed through a ref and not
through state. It is placed again on a key release inside the map, since
`:focus-visible` can start to match on a button that already holds focus
(a click, then Shift or Escape pressed on it). `ringBox` (`focusRing.ts`) sets its box: the button's box
cut to the stage, grown to at least 24 by 24 CSS pixels about its centre,
2 pixels of gap on every side, so the smallest ring is 28 by 28, and held
7 pixels inside the stage, the width of its halo. A button wholly out of
view gets the 28 by 28 ring at the stage edge nearest to it. It is paper,
basil, paper, ink: the `--focus-ring` outline, a 2 pixel `--paper-light`
line inside and outside it, and a 2 pixel `--ink` line outermost. Each
band covers another's gap: basil falls under 3 to 1 on the lawn and the
roofs, paper on the light lawn, ink on the dark screens (measured: without
the ink line, rings pinned over the lawn change 0 of 192 pixels). It is
`aria-hidden`, above the sky layer and under the tooltip. The bar is WCAG
2.4.13 Focus Appearance (AAA), counted in pixels: at least a 2 CSS pixel
perimeter of the button, each pixel at 3 to 1 between focused and
unfocused (2.4.7 Focus Visible is the floor). The old recolour of the ink
strokes stays. Not here: Tab order stays at 58 stops, so focus on a
classroom button under a closed roof still fails 2.4.11 Focus Not
Obscured; and focus does not move the camera.

| Thing | Accessible name | Activating it |
| --- | --- | --- |
| School | "School: " and its title, as today | flies to its island |
| Course hall | "Course: " and its title, as today | flies there and opens the Course window |
| Place, Registrar's Office | its title, as today | as today |
| Empty plot | "New school plot 1" to "New school plot 8", numbered in slot order | flies to the plot and announces "New school plot 1: coming soon" |

- An empty plot is a coming soon target: it has no page and no window.
  Its name holds its visible label, "new school" (WCAG 2.5.3).
- Scenery is `inert`, has no name and is not in the tab order: boats,
  buses, trees, waves, buoys, signposts, docks, the lighthouse, trunk
  and ring roads, bridges, and the land of the hub, the sports island
  and the olive islet.
- Tab order follows the draw order, as today.
- Words painted on the map (a sign, a whiteboard, a folder's sticker)
  are part of the picture. They are hidden from assistive technology,
  and the words of a named button are drawn in a group of their own
  right after the button, never inside it, so no button holds text
  that its name lacks. The name of a button holds every phrase painted
  on it (WCAG 2.5.3), as one unbroken run of words: each painted text,
  cut into words and numbers the way axe-core 4.14.0 cuts a label
  (lower case, every other character a gap), sits side by side in the
  name. So the whiteboard's name holds "Open lesson" whole, and the
  lecture screen's name lists the season numbers it paints.
  `world.test.ts` checks that for the lecture screen, the whiteboard
  in each of its states, the desk folders and the tests.

## Render budget

- What is counted: DOM nodes. The count is the number of elements inside
  the SVG named "Campus map", `[aria-label="Campus map"] *`, on `/demo`
  at 1280 by 800 with reduced motion, once the map is visible. Shapes,
  item groups, defs and labels all count.
- The first render is in the far band, so near detail is not in the
  count: it is not drawn.
- Before, on main: 5945 elements. Measured on 2026-11-13 by the
  protocol above on the phase 0 build of main (the folder
  `scratch/LLS-45/baseline/dist`, served by `vite preview`). An
  earlier count on the dev server, with no reduced motion and after
  network idle, gave the same 5945 for the campus SVG and 5955 for
  every SVG on the page. The ticket's 3743 came from a page nobody
  recorded.
- After, on the lane: 3097 elements in the far band, the first render.
  Measured on 2026-11-13 by `e2e/render-budget.spec.ts`, URL `/demo`
  on the browser suite's own preview of the production build,
  selector `[aria-label="Campus map"] *`. Zoomed into the near band
  the same page holds 3140.
- After the look pass: 3054 elements in the far band, measured on
  2026-11-17 by the same test. The pass adds trees, chimneys and
  window rows, and takes away the hatching of 40 faces and the
  fountain's jets. The ceiling did not move.
- The ceiling is 3150, in `e2e/render-budget.spec.ts`, "first render
  stays under the SVG element ceiling". A new school adds its island,
  its halls and their classrooms; that is a reason to measure again
  and move the ceiling with the count, in the same change.
- The mockup, as a direction and not a ceiling: 949 far and 1010 near,
  counting every tree as its shapes and the 14 shapes of the tree
  symbols. The mockup has no classroom inside its halls; the built
  campus does, and the five classrooms are most of its count.
- The draw list has its own ceilings in `fullcanvas.world.test.ts`:
  island trees stay under their cap of 60 however many schools there
  are, and `world.items` of the demo fixture stays under 400 in the
  near band and 395 in the far band. Measured: 394 and 389, of which
  35 are ground sheets. After the look pass: 395 and 390, one more
  tree; the ceilings did not move.

Time to the map visible (LLS-23 AC1):

- The existing test in `e2e/slowmachine.spec.ts` is pass or fail on
  `/registrar` and records no time, so it is not this measurement. A
  second test in the same file, "on a CPU sixteen times slower than a
  laptop, /demo reports its time to the map visible", is.
- The layer: the production build served by `vite preview` (the
  browser suite's own web server, `playwright.config.ts`), Chromium,
  1280 by 800, CPU throttling rate 16 set as the existing test sets it,
  page `/demo`, opt in with `E2E_SLOW=1`.
- The metric: milliseconds from the start of navigation to the element
  named "Campus map" being visible. The page notes the moment itself:
  a script added before any of the page's own runs looks once a frame
  and keeps `performance.now()` of the first frame in which the map
  has a box and is not hidden. The test still waits for
  `expect(map(page)).toBeVisible()`, fails if the map is not visible
  inside the default expect budget, and prints the figure in the test
  output. Reading the clock after that wait, as the first version of
  the test did, added the gap between two of its polls and a round
  trip to the throttled page: 1.1 to 1.4 seconds in the ten runs below.
- The runs: 5 before, on a build of main with only this test added,
  and 5 after, on the lane. Each side reports its median and its
  lowest and highest run.

| Side | Build | Runs | Median ms | Lowest ms | Highest ms |
| --- | --- | --- | --- | --- | --- |
| Before | main, the phase 0 build | 5 | 3737 | 3411 | 3838 |
| After | the lane | 5 | 3315 | 2898 | 3424 |

Measured on 2026-11-15. Before: 3737, 3838, 3411, 3590 and 3756 ms, on
the phase 0 build of main (`scratch/LLS-45/baseline/dist`, the build
the node count was taken on) served by `vite preview`, with the test
of the lane. After: 2898, 3424, 3285, 3382 and 3315 ms. The clock read
after the visibility check gave 4666 to 5181 ms before and 4199 to
4691 ms after.

The three runs logged on 2026-11-13 (3.3, 3.1 and 3.1 seconds) are the
whole test time of the existing `/registrar` test, not this figure.

## Data and server

- `campus.json`: every school carries `slot: { i, j }`. The schema
  leaves the key optional and the rule `campus-slot` requires it
  ("Lattice and slots").
- The database (Decisions, item 4): migration 000010 adds two columns to the
  school table, `slot_i` and `slot_j`, and drops `place_column`,
  `place_row`, `place_columns` and `place_rows`. Both new columns are
  nullable integers. The migration runs over a table that already
  holds schools and writes no value for them (no backfill), so the two
  columns are null until the next import. An import replaces every
  school from `campus.json` (`store_catalogue` in `server/src/lib.rs`),
  and from then on both are set. The two are both set or both null.
- `down()` drops the two slot columns and adds the four `place_`
  columns back as nullable integers, empty. Other migration tests roll
  back past this one.
- The catalogue API gives each school `slot: { "i": 0, "j": 1 }` where
  it gave `place`. A school whose columns are null has no `slot` key,
  as a school without a place has no `place` key today. The key
  `place` is gone.
- The import (`load_courses` in `server/src/lib.rs`) requires the slot
  of every school and reads no key it does not know. A `campus.json`
  whose school has no slot, or still has `place`, is refused with an
  error that names the file and the key, and nothing is stored.
- The import also refuses a slot the campus cannot draw, as the
  validator rules `slot-duplicate` and `slot-reserved` do and in their
  words. A school whose slot an earlier school in the list holds, or
  whose slot is (0, 0) or (1, 0), is refused with an error that names
  `campus.json`, the school, the slot, and the other school or the
  island that holds it. Nothing is stored. The database itself does
  not hold the rule (no unique index on the two columns).
- The app draws a school only at a slot. So a catalogue whose school
  has no slot is a database not imported since the migration; the fix
  is an import, and the app does not guess a slot.

## Growing the campus is a data change

Adding a school or a course changes `campus.json` (and the course's own
folder) and nothing else. No drawing code changes.

- A new school with a slot gets, from the rules above: its island and
  shore, its roundabout, its halls, its trees, the bridge spans that
  carry its road over the water, and, when its slot needs one, a new
  ring road. Its empty plot, signpost, buoy and "new school" label go,
  and the next slot in slot order becomes plot 8.
- The frame and the pan clamp grow with it.
- `addschool.world.test.ts` adds one school to the demo fixture, four
  times over, and builds the world from data alone:
  1. At (-1, -1), the next slot in slot order. A school target stands
     at world (-64, -64) with its island, shore and roundabout. Plot 1
     with its signpost, buoy and label is gone from there. There are
     still 8 plots and plot 8 is (-2, -1). Ring road 1 was drawn
     before and still is; ring road 2 was not drawn before and now is,
     with wooden spans, because plot 8 sits on it off both trunks.
  2. At (2, 1), a ring 3 slot on ring road 2, off both trunks. Its
     island and roundabout stand at (128, 64), the 8 plots are
     unchanged because they are the eight slots of ring 2, and ring
     road 2 is now drawn with its wooden spans.
  3. At (1, 1): the islet stays at (42, -106), the candidate of slot
     (1, -2), since it never stood at (42, 42).
  4. At (1, -2): the islet moves to (-106, -106), the candidate of slot
     (-2, -2), and the Meditation Room moves with it.

  In all four the gap rule holds and every bridge span ends on land
  at both ends. The negative control hardcodes one slot in the layout
  and sees the test fail.

## Tests

| Statement | Test |
| --- | --- |
| Every school stands on an island with a shore | `world.test.ts`, `ground/island.test.ts`, `ground/shore.test.ts` |
| Boats on water only; a bus on a road axis only | `movers/boats.test.ts`, `movers/ecoBus.test.ts` |
| The five rules of every piece | each piece's test through `pieces/harness.ts`; `harness.test.ts` |
| Slot order | `slots.test.ts` |
| Slot rules in `campus.json` | `packages/course-format/test/validate.test.ts` |
| Every fixture school has a slot | `campusFixture.test.ts` |
| A school takes its slot island | `layout.test.ts` |
| New colours equal their tokens | `tokens.test.ts` |
| One named item for each target, plots included; movers and other scenery out of the tab order | `world.test.ts`, `places.world.test.ts`, `registrar.world.test.ts` |
| Every phrase painted on a button is in its name as one unbroken run; no painted word inside a button | `world.test.ts`, `IsoCampus.test.tsx`, `e2e/campus.spec.ts` |
| Ground sheets first, in their order; no two boxes of what stands share volume | `world.test.ts` |
| Every prerequisite road can be picked along its own lane; a fourth road sharing a stretch with the first has a lane of its own | `pick.test.ts` |
| Boats keep off roads, bridges, docks, buoys, islands and shores | `world.test.ts` |
| Tab reaches every school and plot with a name | `e2e/campus.spec.ts` |
| The focus ring: its box (28 by 28 at least, inside the stage), shown on keyboard focus only, and a pixel bar at every Tab stop, whole campus (band far, every stop in view) and inside a hall (band near, some stops out of view) | `focusRing.test.ts`, `IsoCampus.test.tsx`, `e2e/focus-ring.spec.ts` |
| Reduced motion gives a still frame | the movers' tests |
| Render budget and draw list ceilings | `e2e/render-budget.spec.ts`, `fullcanvas.world.test.ts` |
| Adding a school is a data change, at (-1, -1), (2, 1), (1, 1) and (1, -2) | `addschool.world.test.ts`, `validate.test.ts` |
| The gap rule, for every pair of islands shown | `spacing.layout.test.ts`, `addschool.world.test.ts` |
| The reach: every island on a slot inside it, one to four halls inside it on three slots, and the recorded extents of the hub and the sports island | `spacing.layout.test.ts` |
| "new school" shows only at a fair size on screen in the near band, and in the far band only for the picked plot, over no road; a school name only while its island is under 0.7 of the viewport, written at 12 pixels at least and left out only where it lies across a roof, a road or a name | `view.test.ts` |
| A school name is written smaller below 3.5 pixels for each iso unit, down to 12, and a civic name in the far band likewise from 16, each drawn at that size | `view.test.ts`, `IsoCampus.test.tsx` |
| The import refuses a school with no slot or with an unknown key, two schools on one slot, and a school on a reserved slot | `server/tests/api.rs` |
| The islet's site | `slots.test.ts`, `places.layout.test.ts`, `addschool.world.test.ts` |
| The sea backdrop: one flat colour, deeper patches, no pattern and no clip path | `backdrop.iso.test.tsx`, `e2e/fullcanvas.spec.ts` |
| No bare paper in open sea, at seven window sizes and after zooming and dragging to the limits; movers held for the look, and a ferry cabin on a point of the grid is picture, not bare paper | `e2e/fullcanvas.spec.ts` |
| Trunk length, for the demo fixture and for `courses/campus.json` | `roads/trunkRoad.test.ts` |
| A bus on a span sorts after the below item and the far rail and before the near rail | `roads/bridgeDepth.test.ts` |
| Tree order under the cap; the lighthouse, dock and buoy rules | `ground/islandTrees.test.ts`, `ground/lighthouse.test.ts`, `ground/dock.test.ts`, `ground/buoy.test.ts` |
| Far band: no door kit in `world.items` and none in the DOM, no course or place name from `visibleLabels`; near band (`cam.s` 5 or more): both present | `world.test.ts`, `view.test.ts`, `IsoCampus.test.tsx`, `e2e/render-budget.spec.ts` |
| `data-band` is "far" below `LOD_FAR` and "near" from it up | `IsoCampus.test.tsx` |
| "Pause motion": `aria-pressed` and `data-motion` flip on each press; under reduced motion the toggle is absent | `IsoCampus.test.tsx` |
| Pressed, a mover's computed `animation-play-state` is paused; once the browser reports every mover's pause as landed, none of the 14 moves over 400 ms | `e2e/campus.spec.ts` |
| Activating plot N writes "New school plot N: coming soon" to the Announcements status region | `IsoCampus.test.tsx` |
| The campus frame holds every plot's projected bounds, and `clampCam` keeps the view centre inside it | `camera.test.ts` |
| Time to the map visible on `/demo` at throttle 16 | `e2e/slowmachine.spec.ts` |
| The A4 look of a hall: taller walls, brick under cream, two window rows, a steep gable or a flat roof, a chimney on every hall, crisp lines, the kit's size | `movers/halls.test.ts` |
| The roof reds and the brick equal their tokens, and the tokens equal the stills | `tokens.test.ts` |
| Crisp outlines and no hatching on halls, places, the Registrar and the plaza; the wobble kept inside the classrooms | `world.test.ts` |
| The plaza: plain round disc, round fountain with its slice, four lamps on gold rings | `world.test.ts` |
| The places in the A4 colours | `places.world.test.ts` |
| A tree's kind by its tile, an island's share, trees apart, the shadow's colour; the demo campus's count of round trees | `ground/islandTrees.test.ts`, `fullcanvas.world.test.ts` |
| The ink of a name: every glyph of the installed Gochi Hand file within the box its name is given, a tail only where a letter has one, the halo half the outline of the style sheet, for a plain name and for a picked one; the letters of "new school" in the installed Patrick Hand file within its box | `names.ink.test.ts` |
| The width of a name: the advance of every printable ASCII character equal to the installed Gochi Hand and Patrick Hand files, a character outside the table as wide as the widest and never less than an em, each level of name in the font the style sheet gives it; "WWW Workshop" and "MOMA Museum" in the hall of Algebra over no road, with the width read from the font file: a 21 by 21 grid of cameras, three scales | `names.width.test.ts` |
| No name drawn across a roof or over a road, a roundabout, a bridge or a lane, moved or not, with an island at the viewport edge: a 21 by 21 grid of cameras, five scales, three viewports; no school, course or plot name cut off at the top, the bottom, the left or the right of the view, picked or not: every such name with its anchor at ten heights round the top and the bottom edge and at ten places round the left and the right, four scales, and no course name further than a line from its anchor; a course name too wide for a view 320 by 600 left out of it and shown whole at 1280 by 800; a school name too wide for a view 390 by 844 or 320 by 600 left out of it at the scales that write it too wide, whole at every one of the others and at 1280 by 800: a 21 by 21 grid of cameras, seven scales from 2.4 to 4, and the last scale that holds it and the first that does not, 3.03 and 3.04 at 390 wide, 2.44 and 2.45 at 320; no course or place name cut off at any of the four edges in the near band: a 21 by 21 grid of cameras, three scales from 5 to 8.2, four viewports; a new school with a long name and one or two courses on each of the 8 plot slots shows every name clear of the roofs and of the roads; a tail does not hang into a roof, at its settled place or in a view; a name with a tail has each place above twice; a name with no clear place is left out; the order of a name's places; every stretch of a road layer, a lane and a rail are blocked ground; a name held by its near end; every school and course picked in turn, its cheese outline as the style sheet paints it clear of the roofs and the roads, and its name never lost by being picked; "new school" over no road and across no roof: the same grid of cameras at nine scales from 1.2 to 8.2 and two viewports, the first frame of four viewports with all 8 shown, and a campus grown on each plot slot with every label shown from 2.4 up; its places and their order; settled for its largest size, after every other name, from its anchor down; a label settled on a side place shown with its near end at its anchor, as wide as Patrick Hand writes it; the plots it shows at on the smallest maps, and at 1.25 in seven views 768 wide or wider and on a phone; every plot picked in turn, its cheese outline over no road and its label never lost | `names.edge.world.test.ts`, `roads/plotMarker.test.ts` |
| Name sizes; no name across a roof, over a road, a roundabout, a bridge or a prerequisite lane, or over another name, at 1280 by 800, 1024 by 768, 820 by 1180 and 390 by 844; a school name beside its roundabout, to one side; a course or place name just above its building, or under it only where every near place above is taken; Geometry and the Pizza Center under | `view.test.ts`, `world.test.ts`, `places.world.test.ts`, `registrar.world.test.ts` |
| Every shown name that is not picked at its anchor or one allowed move from it, to the pixel, a name held by one end included (the side room of a picked name is held by the side sweep in `names.edge.world.test.ts`): the first frame of three viewports, and a 9 by 9 grid of cameras at 5 and at 8.2 on each; five names crowding one spot take the anchor, a line up, a line down and half a width to each side | `places.world.test.ts` |
| Four deeper patches of sea around the campus, whole inside the campus frame | `backdrop.iso.test.tsx` |

## Open points

The five open points of the first draft are settled: the hall and its
classroom, prerequisite roads and the pieces not built by Decisions,
item 6; the halls one island seats and the fit of the hub by "Island
sizes and the islet". These are open now and need a call from the
founder.

1. The olive islet stands far from the hub, at (42, -106) with the demo
   fixture, because every nearer site of the rule is too near an empty
   plot. A nearer islet needs a new rule for its site, a smaller islet,
   or one empty plot fewer.
2. A prerequisite road that runs along a ring road is under the plank
   deck where it crosses a wooden span, so it is not seen and cannot be
   picked there. The demo fixture and `courses/campus.json` have no
   such road: theirs run along a trunk, on stone spans.
3. A school with more than four halls outgrows its reach, and the gap
   rule is then not promised for it.
4. A bus on a road that carries a prerequisite road drives over its
   painted lane, and a boat or a bus fades out and in at the ends of
   its run. Both are a first cut of the motion and can be redrawn.
5. The lecture screen's name lists every season number the screen
   paints (Decisions, item 9), so a screen reader reads 20 numbers for
   a course of 20 seasons. A shorter name needs the numbers off the
   screen, or a ruling that a season number is not a label.
6. More than three prerequisite roads on one stretch do not all get a
   lane ("Roads and bridges", item 6). A fourth lane needs a wider
   carriageway or narrower lanes.
7. From the look pass. The outside of a hall is 5 units high over a
   classroom of 3.6 (Decisions, item 13); a hall that stands in front
   of its roundabout now hides part of it, as Geometry does on the
   Mathematics island. The Registrar's Office keeps its walls of 3.6
   and its wide roof, so it reads lower than the halls beside it;
   matching it is a redraw, which the ruling leaves out. The demo
   campus holds 37 trees, and a denser island needs the draw list
   ceilings moved.
8. Known gaps, the same list as the release note, doc-8:
   - halls on one island read alike;
   - round trees stand in groves and clusters, 27 in the demo campus,
     but a school island has room for few of them;
   - a phone's first frame, 390 by 844, shows no school name, and "new
     school" at 6 of the 8 plots;
   - the width and the height of a name are measured from the Gochi
     Hand and Patrick Hand files, so a name drawn in a fallback font,
     before the font loads or where it cannot, is checked with the
     wrong size;
   - a name with a character outside printable ASCII is given more
     room than it needs;
   - the Sample School name stands on the water between its island
     and the hub, and the Registrar's Office name beside its clock
     tower, over the water: both are the nearest places clear of the
     roads;
   - a name may lie over a tree, a lawn or the wall of a place, which
     are not blocked;
   - a picked school name loses its cheese outline where that has no
     room, most often on the smallest maps (Decisions, item 14);
   - a name too wide for a narrow view is left out of it (Decisions,
     item 14).

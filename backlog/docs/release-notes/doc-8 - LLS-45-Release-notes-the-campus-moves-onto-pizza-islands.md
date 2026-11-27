---
id: doc-8
title: 'LLS-45 Release notes: the campus moves onto pizza islands'
type: other
created_date: '2026-11-25 17:40'
---

## Who it is for

Learners and the founder.

## What changed

The campus is now crooked pizza islands in a sea, one for each school,
joined by roads and bridges. Halls are taller, the plaza is round and
round trees stand in groves.

School names are larger than course names. No school, course, place or
plot name lies across a roof, a road, a bridge or another name, or is cut
off at the window's edge. Empty plots say "new school".

Breaking change: every school in `campus.json` carries `slot`; `place` is
refused.

## How to see it

1. Open /demo.
2. Zoom into a school.
3. Click its island.
4. Narrow the window and reload; school names shrink.

## What did not change

Lecture and episode pages, course files, and each place's shape and
footprint.

## Claude's call, founder to review

Doc-5, Decisions, item 4:

1. Far band detail is not in the draw list; the render budget counts
   DOM nodes.
2. Every school carries its slot.
3. The demo fixture uses the A4 slots.
4. Data loss: the migration drops the `place_` columns, no backfill.

Item 13:

1. Halls stand 5 units high.
2. The roof red is the existing tomato.
3. Round trees may stand on crust.
4. A name goes under its building where a roof stands behind.
5. The plaza's string lights are not built.
6. A school name shrinks, and under 12 pixels is left out.
7. A name stands over its building's middle; that lean is gone.
8. A name that would cross a roof is left out.
9. A school name has five more rows of places.

Item 14:

1. Roads, bridges and lanes block a name in every view.
2. A school name stands beside its roundabout, even on water.
3. A building's name may stand its whole width aside.
4. Geometry and the Pizza Center keep their names under.
5. Four more names hang under.
6. Every stretch of road is blocked.
7. A name is checked as painted, by its font.
8. Names with tails stand higher; school names start 20 units out; a
   name moved a line up or down moves 3 pixels further.
9. The road rule is tested on a grown campus.
10. A picked name loses its cheese outline where it has no room.
11. "new school" hangs under its plot, by the same rules.
12. It is settled for scale 2.
13. It is boxed with its own font's ink.
14. It is settled after every other name.
15. The picked plot's label has the cheese outline.
16. A name at the top or bottom edge moves inside; a course or place
    name the edge would hold further than one line is left out.
17. A name too wide for the window is left out.
18. A picked name's outline stays inside the sides.
19. The Registrar's Office name runs right, over water.

## Known gaps

Halls on one island read alike. A school island has room for few groves.
A phone's first view shows no school names, and "new school" at 6 of 8
plots. A fallback font is checked at the wrong size; a letter outside
ASCII gets too much room. The Sample School and Registrar's Office names
stand over water. A name may lie over a tree, a lawn or a place's wall. A
picked school name can lose its cheese outline. A name wider than a
narrow window is left out.

Ticket: LLS-45.

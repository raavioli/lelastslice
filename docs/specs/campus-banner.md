# Campus banner plane

Status: spec for LLS-179 fix 3, 2026-12-25, settled by decision-52
(`backlog/decisions/decision-52`). No earlier spec stated the plane's size, so
this spec is added with the change.

A small plane tows a banner with one tagline across the campus map. The plane
layer ignores the pointer and is hidden from assistive tech; with reduced
motion there is no plane at all.

## Width

The plane's width is `clamp(272px, 40cqw, 480px)` in `apps/web/src/iso/iso.css`
(`.iso .sky-plane`): 40 in every 100 pixels of the map width, never under 272
px and never over 480 px.

| Screen | Plane width |
| --- | --- |
| Phone, 390 by 844 | 272 px, about 70 in every 100 pixels of the screen |
| Laptop, 1280 by 800 | 480 px |

Up to 680 px of map width the plane is 272 px; from 680 to 1200 px it is 40 in
every 100 pixels of the map width (400 px on a 1000 px map); from 1200 px up it
is 480 px.

The banner text grows with the plane: about 13 px at 272 px, the size of the
plot names on the map (`.lbl-plot` in `iso.css`, `PLOT_PX` in `names.ts`).
decision-52 sets the floor there so the banner text stays as readable as they
are.

Tested in `apps/web/e2e/sky.spec.ts`, at 390, 1000 and 1280 px wide.

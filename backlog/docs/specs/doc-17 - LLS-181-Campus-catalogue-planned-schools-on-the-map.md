---
id: doc-17
title: LLS-181 Campus catalogue, every planned school on the map
type: specification
created_date: '2026-12-26 10:00'
---

Status: spec for LLS-181, built 2026-12-26. It states how the whole planned
university shows on the campus map of doc-14, doc-15 and doc-16: a staked site
for each planned school that has no drawn school, one stone slab for each of
its planned courses, the slabs of an open school's courses still to come, the
school's name in the far band, and a school card that opens on the map.
Out of this slice: seating more than five open schools or more than four halls
in one (the land and its render budget are a slice of their own), a code or a
name painted on a slab, a tab stop for each slab, kitchen pictures,
prerequisites and topics in the card, a count line in the toolbar, a "notify
me" control, and a page for a planned course.

Founder rulings, 2026-12-25: a planned school with no free slot stands on a
marked site on the open lawn, so all eight schools show on the map; a click on
a planned school opens the school card on the map, with a link to the Pizza
Center.

The idea: a real campus that is still growing shows it on the ground. A staked
site on a slot plot has the plot's one signpost (an annex site has none: its
name is its sign), and a poured footing where each hall will stand. Nothing
here moves and nothing is a building.

## Where the plan comes from

- One source: `apps/web/src/product/plan.ts` (`PLAN`, `STARTED`) and
  `apps/web/src/product/planView.ts`, the same join the Pizza Center page uses
  (doc for the product page: `docs/specs/product-page.md`, "The university").
  A catalogue course whose title starts with a code and a colon is that plan
  course. The state words are the Pizza Center's: "Live", "Being written",
  "Planned" (`STATE_WORD` in `planView.ts`). No second copy of the plan exists.
- `planOnMap(view, drawn)` (`apps/web/src/iso/planSites.ts`) is pure. It takes
  the blocks `planView` returns and the drawn catalogue and gives
  `{ sites, more }`. `sites` are the plan schools with no drawn school of the
  same title, in plan order: code, title, `n` (their course count) and `tiles`
  (the school's block, for the card). `more` are the drawn schools that are in
  the plan and have at least one course not live: the school's slug, plan code,
  title, `n` (planned courses not live) and `tiles`. `n` and the slabs count
  the plan's coded courses only; `tiles` is the whole block as the Pizza Center
  draws it, so a live course the plan has no code for (Algebra and Geometry on
  `/demo`, Essential Maths and Stats on the live campus) is on the card too,
  last, with no code. Rule: `planned-school-has-no-drawn-school`.
- `CampusPage` and `DemoCampus` pass the result to `IsoCampus` as `plan`,
  through `usePlan`, which keeps the plan's identity while what it says is the
  same: the roadmaps change identity on every fetch, and `IsoCampus` rebuilds
  its layout and land when its `plan` prop changes identity (rule
  `plan-is-keyed-by-what-it-says`). With no `plan`
  the map is exactly what it was: no site, no slab, no card (rule
  `plan-is-optional`).

## Sites

- A planned school takes a plot. Plots are the free land slots in slot order
  (today's empty plots), then the annex sites. The first planned school takes
  plot 1, and so on in plan order (rule `planned-takes-slots-first`). A plot
  past the last planned school stays a "new school" plot. A planned school
  past the last site is left off the campus with one `console.warn`.
- The annex sites (`pieces/ground/annex.ts`, `ANNEX_SITES`) are six fixed
  rects of 23 by 17 world units on the open lawn:

  | n | x | y |
  | --- | --- | --- |
  | 1 | 31 to 54 | 38 to 55 |
  | 2 | -57 to -34 | 44 to 61 |
  | 3 | 34 to 57 | -25 to -8 |
  | 4 | 31 to 54 | -82 to -65 |
  | 5 | -102 to -79 | 28 to 45 |
  | 6 | 48 to 71 | 108 to 125 |

  Each is on the lawn, off the crust and the beach, above the mainland, and 2
  units clear of every yard, standing box but trees, road with its kerbs,
  roundabout, door strip, footpath, apron, pond and house of the fullest
  campus (every land slot holding a school of four halls), and no two stand
  within 6 units of each other. They are proved clear by a test and never found
  at run time (rule `annex-clear-of-the-campus`). An annex site in use is one
  more plot of the layout, after the slot plots, with no `slot`; its rect is
  the plot's ground, so no tree stands on it. It has no signpost: its name is
  its sign (rule `annex-site-has-no-signpost`).
- A plot that holds a planned school keeps its id (`plot/<n>`, hit `plot:<n>`).
  Its accessible name is `Planned school: {title} ({code}), {n} courses
  planned`, so the code painted on a phone is in the name (WCAG 2.5.3); what it
  announces is the same with `: not open yet`; its tooltip and its breadcrumb
  title are the school title. It stays a coming soon target (rules
  `planned-plot-names-its-school`, `planned-tip-is-the-name`,
  `planned-crumb-is-the-school-title`). A plot no planned school holds still says "New
  school plot {n}". The target's frame is centred on the plot's own rect, not on
  its lattice slot, because the rect of a slot plot is offset from the slot
  centre (LANG: rect centre (78, 52.6), slot centre (64, 64)); an empty plot
  keeps the slot centre (`planned-plot-framed-on-its-rect`).
- The slabs (`pieces/ground/slabs.ts`, `slabRings(rect, n)`): `n` rects of 2.6
  by 3.0 world units, a unit apart, five to a row, the rows filled from the
  back (low y), the grid centred in the rect; at most 15, and it throws above
  that (rule `slab-for-each-course`). The plot's ground then has a third shape:
  one polygon of all the slabs joined, no outline, so every slab of a school is
  one element. Its fill is `SLAB_FILL`, `shade(C.stone, 0.3)` (founder ruling,
  2026-12-26: a shade darker than the quay, so 15 against 5 reads on the soil
  and the lawn); no new palette token.
- Slabs in an open school's yard: for each `more` school that seats fewer than
  four halls, one ground sheet `slabs/<school slug>` in a strip of its yard in front of
  its halls (founder ruling, 2026-12-26: where the first camera sees them; the
  next hall lot lay behind the roofs). The strip starts 5.4 beyond the front
  wall of the last hall, past the road from the doors, and holds one row of up to
  10 slabs with a gap of 8 in the middle for the road between the halls
  (`YARD_STRIP`, rule `yard-slabs-in-front-of-the-halls`). The strip's rect is
  symmetric about the road and wide enough for its slabs, which stand off to
  one side for an odd count (`yard-strip-rect-holds-its-slabs`). A test picks
  every slab from the first camera. Its target is framed on the yard grown
  forward to the strip, on a view under 600 pixels wide in the 60 in 100
  above the docked card (`planned-framed-above-the-docked-card`), and from 600
  up in the map left of the side card, whose 336 pixels from the right edge
  (320 wide, 8 of margin and 8 more) are left out
  (`planned-framed-left-of-the-side-card`, `targetView` in `overlay.ts`). It is one
  polygon, a primary item with hit `more:<slug>` and the name `{title}: {n} more
  courses planned` (`1 more course planned` for one). It is painted right after
  the plots (`SHEET_ORDER` in `world.ts`). Its target is a coming soon target at
  the plot level, framed as the school is. A `more` school of four halls draws
  no slab (rule `yard-slabs-need-a-free-lot`); the card still lists its
  courses on the Pizza Center page. Limits: a site holds at most 15 slabs and
  a yard strip 10 (a second row does not fit before the quay). Past them the
  layout draws the cap, keeps the true count in the name and the card, and
  warns once (rules `slabs-capped-with-a-warning`,
  `yard-slabs-capped-with-a-warning`); it never throws at render. A test holds
  the plan to them: no school has more than 15 courses, and no open school on
  the fixtures has more than 10 still to come.

## Names in the far band

- The label of a plot that holds a planned school carries `planned` and its
  plan `code`. In the far band it shows whether picked or not, at the plot name
  size, under the same width bounds and `declutter` as an empty plot's name
  (rule `planned-name-shows-far`). A planned name shows at every zoom where
  its site is in view: the "fair size" upper bound of an empty plot's name
  (1.3 of the viewport) does not apply to it (rule
  `planned-name-shows-at-every-zoom`), so a phone in the near band still names
  the site. An empty "new school" plot's name still shows
  only while that plot is picked.
- The text is the school title; on a view under 600 pixels wide it is the plan
  code (ML, LANG, MEDIA, APP, PROD, SAFE, CAP), which a small site can carry
  (rule `planned-name-is-code-when-narrow`).
- Rank (founder ruling, 2026-12-26: planned schools first). `declutter` places
  names in this order: the picked name, then drawn school names, then planned
  school names, then course, civic, room and item names (rule
  `planned-name-outranks-civic-names`). A planned name never moves aside, and
  nothing forces a name through a collision. A planned name whose title has no
  clear place is written as its plan code before it is dropped (rules
  `planned-name-falls-back-to-its-code`, and `planned-name-settles-on-its-code`
  in `settleNames`, which picks the place for the code when none is free for
  the title, and reserves the code's box only then: rule
  `planned-code-reserved-only-when-written`). Its ink is measured on its own
  letters, descenders included (`planned-name-ink-by-its-letters`); a name set
  beside its site is placed by the string that is drawn, the title or the code
  (`side-name-keeps-its-near-end`).
- Measured on `/demo` in the browser, after the fix round of 2026-12-26: all
  7 planned names show at 1280 by 800 (Machine Learning, Language Models,
  MEDIA, AI Applications, Production, Safety and Ethics, Capstone Studio; MEDIA
  is the fallback code), and the Registrar's Office and the other civic names
  still show. At 390 by 844, 5 of the 7 show (ML, LANG, PROD, SAFE, CAP) and the
  Registrar's Office gives way. MEDIA lies across the name of Mathematics and
  APP across the name of Sample School, drawn school names that keep their
  rank, so they are left out there. Every site is still a named button, in the
  tab order and the tooltip, and has its card.

## The school card

- `iso/SchoolCard.tsx`, drawn by `IsoCampus` in the stage beside the tooltip
  and outside the svg while the picked target is a planned plot or a `more`
  sheet. A `section` with `role="dialog"`, not modal, named by its `h2` (the
  school title). It is not a window of `windows/`.
- Under the title one line: "Planned school. Not open yet." for a site, or "{n}
  courses still to come." for an open school. Then the school's block: one list
  item for each course with its code, its title and its state word. A planned
  or started course is plain text, with no link, role or tab stop (rule
  `planned-tile-not-pressable`); a live course is a button that opens its page
  through `onVisit`. Then the line "Planned means not written yet. Names may
  change before a course opens.", then a link "The whole university" to
  `/place/pizza` through `onVisit` (left out when `onVisit` is absent), then a
  Close button. No date, no year and no "soon" appear on a site, a name, a
  tooltip or the card.
- A click, Enter or Space on the site opens it and flies the camera there (the
  flight jumps under `prefers-reduced-motion`); focus moves to the `h2`
  (`tabIndex` -1). Escape inside the card and Close close it and put focus back
  on the site's button (rule `card-returns-focus`). "Back out", "Whole campus"
  or a pick elsewhere also close it, and so does focus landing on another
  button of the map (rule `card-closes-when-focus-moves-on`, so focus never
  sits hidden under the docked card; not for the focus a pointer press puts
  there, so a drag that starts on a button leaves it open:
  `card-stays-for-a-pointer-focus`) or a wheel or drag that settles on another
  target (rule `card-closes-when-the-view-settles-elsewhere`; focus in the card
  goes back to the site first). Shift+Tab backwards from the card's first stop goes to the site's own
  button, not to the last button of the map, and leaves the card open
  (`card-shift-tab-returns-to-its-site`); the card's first stop is the heading, else its first live
  course, else the link, else Close. Tab forward from the card's last stop leaves the map with the card
  still open, because the card sits after the map in the page; Escape or Shift+Tab return to the map.
  At 600 to 700 px wide the side card takes about half the stage, so a picked site is framed small
  beside it; both are accepted. Enter or Space on that site
  again, with its card still open, puts focus back on the heading: the campus counts every pick of a
  planned site (`opens`) and the card takes focus on each count, not only when the school changes
  (`card-focus-follows-every-open`). Tab (no Shift) on the site's own button while its card is
  open moves focus to the heading and keeps the card open, where it would
  otherwise land on the next button of the map and close it
  (`tab-from-the-site-enters-its-card`). The pointer down flag behind
  `card-stays-for-a-pointer-focus` is cleared too by a `pointercancel`, a
  `contextmenu` and any key press, on the window in the capture phase
  (`pointer-flag-clears-on-cancel-menu-and-key`), so the focus a key then
  brings is the keyboard's. An Escape that a tooltip has just dismissed
  does not close the card as well (`card-escape-yields-to-a-used-key`), and a
  modified or middle click on "The whole university" is left to the browser
  (`card-link-yields-to-the-browser`). The note line is `LEGEND_NOTE` in
  `planView.ts`, the one the Pizza Center shows. The card is `z-index` 3, above
  the sky and the focus mark; it comes before the tooltip in the stage, so the
  tooltip (also 3) stays on top (a test reads the CSS and the order). The
  heading's keyboard focus ring is kept. At 600 pixels and up it is 320 pixels wide
  on the right of the stage; under 600 it is docked at the bottom, at most 40 in
  100 of the stage's height, and scrolls. It has no animation, so reduced motion
  needs no branch.

## Budget

Measured 2026-12-26 (re-measured after the fix round: 3115 and 3108 again) on `/demo` with the plan, against the numbers without it:

| What | Without the plan | With the plan |
| --- | --- | --- |
| Elements in the map, far band, 1280 by 800 (browser) | 3084 | 3115 |
| Elements in the map, far band, 390 by 844 (browser) | 3080 | 3108 |
| Draw list items, far band | 396 | 402 |
| Draw list items, near band | 430 | 436 |

`CEILING` of `e2e/render-budget.spec.ts` stays 3140. The draw list ceilings
without a plan do not move (401 far, 435 near); with the plan they are 407 and
441 (`fullcanvas.world.test.ts`). The Tab stops of the map go from 58 to 64:
the 7 planned sites and the slabs of Mathematics stand where the 2 empty plots
did (`e2e/focus-ring.spec.ts`).

## Tests

`planSites.test.ts`, `pieces/ground/annex.test.ts`, `layout.test.ts` ("the
planned schools in the layout"), `pieces/ground/slabs.test.ts`,
`plan.world.test.ts`, `fullcanvas.world.test.ts` ("the draw list ceilings with
the plan"), `plan.view.test.ts`, `SchoolCard.test.tsx`,
`IsoCampus.plan.test.tsx`, `CampusPage.test.tsx`, and `e2e/catalogue.spec.ts`
on `/demo` at 1280 by 800 and 390 by 844, with a coverage check of all eight
sites at 1280 by 800 and 1024 by 768 (at most 2 in 100 of each site's slabs
under the card, and 2 in 100 for the slabs of Mathematics at 390). A unit test
(`plan.world.test.ts`) puts every site's slabs left of the card's x range at
1280 by 654 and 1024 by 622. Before the fix round the card hid 28 in 100 of the
slabs of LANG at 1280 by 654, 63 in 100 at 1024 by 622 and 86 in 100 at 900 by
654. The two framing rules each clear the card alone at those sizes, so a
browser control that breaks one of them passes; the unit tests of each (the
`targetView` value and the frame's centre) are their live controls, and the
browser test fails with both broken. Each rule above has a negative
control through `.github/scripts/rule-control.mjs` (the DOM order of the card
and the tooltip, and the CSS, were broken by hand). The browser and unit tests
agree on the stage size (about 1280 by 654 and 390 by 697).

Notes on the build. Definition of done 1 (a test seen red before the code)
cannot be undone for the plot ground and yard slab tests W1 and W2 and for
`e2e/catalogue.spec.ts`: they were written after their code, and their red was
shown afterwards by reverting the code. `e2e/catalogue.spec.ts` was also shown
red by dropping `plan={DEMO_PLAN}` from `DemoCampus`. On `/demo` no plot is
empty any more, so the "new school" checks of `polish.spec.ts` and
`catalogue.spec.ts` pass trivially there; the unit tests hold the empty plot.
doc-5 still says every empty plot shows "new school" in the near band: that
sentence is true of an empty plot and false of a plot a planned school holds;
doc-5 is outside this change and is not edited.

## Settled

1. A planned course is a slab, never a hall, a sign or a button.
2. One element for all the slabs of a school; no outline on them.
3. Annex sites are fixed data proved clear by a test, not found at run time.
4. An annex site has no signpost.
5. The plan is the Pizza Center's `PLAN`; no second copy, and no change to the
   course outline, `courses/campus.json` or the server.
6. No date, year or "soon" on a site, a name, a tooltip or the card.
7. `CEILING` stays 3140. No new mover and no new palette token.
8. The card is not a window of `windows/`, and `/demo` has none.

## For the founder

On a phone the far band names 5 of 7 planned schools (accepted, 2026-12-26).
The two left out, MEDIA and APP, lie across the names of the drawn schools
Mathematics and Sample School, which keep their rank.

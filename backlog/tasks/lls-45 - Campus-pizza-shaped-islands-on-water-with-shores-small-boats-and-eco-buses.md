---
id: LLS-45
title: 'Campus: pizza shaped islands on water, with shores, small boats and eco buses'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-12T11:55:00Z'
updated_date: '2026-11-27T14:38:23Z'
labels:
  - ui
  - campus
  - web
dependencies:
  - LLS-44
priority: high
ordinal: 59000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder request 2026-11-12 (session 92616494): the campus is too basic (a pale grid field of about a thousand small trees, flat red roofed buildings, plain paths; no water, nothing moving). Rebuild it as schools on pizza shaped islands in water, with shores, small boats on the water and eco buses on the roads, from reusable iso pieces, with richer styling. Style reference: an illustrated university campus map the founder shared (waterfront, varied buildings, named roads, a legend); used for feel only, never copied. Built by Fable through lls-ui-builder with the lls-iso-canvas and frontend-design skills. Absorbs LLS-23 (founder ruling 2026-11-12): the islands on water replace the tree field, and the LLS-23 first render node ceiling is a test this ticket must pass. Fable shows the founder a still mockup before any build.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A still mockup of the new campus is shown to the founder and approved before any component is built
- [ ] #2 Each school stands on a pizza shaped island in water, with a shore; small boats on the water and eco buses on the roads
- [ ] #3 Islands, shores, boats and buses are reusable iso pieces with their own tests, following the lls-iso-canvas depth, pick and randomness rules
- [ ] #4 The first render SVG node count is measured before and after and stays under a ceiling set from the measurement, guarded by a test (LLS-23)
- [ ] #5 Motion respects reduced motion; every clickable place stays keyboard reachable with an accessible name
- [ ] #6 Before and after screenshots with the lls-iso-canvas shot.sh are attached to the PR
- [ ] #7 Adding a school or a course is a data change only (courses/campus.json): no new drawing code; a test adds a school to the fixture and sees its island, bridge and road appear
- [ ] #8 The slot order (which empty plot the next school takes) is one replaceable rule, ring by ring outward from the plaza by default, with its own unit test
- [ ] #9 The whiteboard, lecture screen and desk folder buttons hold the words painted on them in their accessible names (WCAG 2.5.3 Label in Name, axe rule label-content-name-mismatch); their lines in ALLOWED in apps/web/e2e/axe.ts and their rows under Exclusions in doc-6 are removed in the same change
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Founder ruling 2026-11-12 (session 92616494): stock isometric pizzeria art (a Shutterstock search the founder shared) is a STYLE REFERENCE ONLY. Fable draws original pieces in our own iso system and brand kit; no stock image is licensed, fetched, traced or committed.

Mockup approved 2026-11-12 (session 92616494): direction A, a whole pie per school. Each school on its own round pizza island; a hub island with the plaza, registrar, library, coffee shop, pizza center, hang out and bus stop; the sports island with stadium and pool; meditation room on a small islet; straight causeways with eco buses; open sea with sailboats, rowing boats and a ferry. Element count measured by Fable in the browser: current live campus 3743, direction A 683 (with every use expanded). Stills: /tmp/lls-mockups/direction-A.png, pieces.png, generator gen.mjs; the lane copies the approved still into the spec in the same PR. Fable noted the build must add colour tokens (sea, deep sea, lawn, leaf highlight, glass), paint islands as ground sheets, use depthSort, widen roads for buses, and a new island layout rule beside the place column and row in courses/campus.json.

Design revised and re-approved 2026-11-12 (session 92616494): A3 replaces A. Founder asks: crooked islands and roads, like a game isometric map (A2), then jagged and curvy roads (A3). A3 = crooked tile coastlines with the golden crust ring, roads of 102 short straight segments in curves, S bends and kinks, curved stone bridges and a kinked wooden one, buses at 8 headings, lighthouse, docks, fishing boats, buoys. Element count measured by Fable: current live 3743, A3 771. Stills and generator: /tmp/lls-mockups/direction-A3.png, gen-a3.mjs, pieces-A2.png (pieces sheet shows A2 grid roads). Build notes from Fable: per segment depth boxes for bridge rails, mitred segment joins, buses on diagonal headings, islands as ground sheets with a tile lookup for picking.

Design A4 approved 2026-11-12 (session 92616494), replacing A3 (founder: winding roads do not make sense as the campus grows; bridges stay straight; use the camera zoom and let roads extend on a bigger canvas). A4 = A2 crooked tile islands on a lattice of island slots every 64 world units, two straight trunk roads through the plaza running on to empty new school plots and off the canvas, straight bridges, a ring of wooden bridges, three zoom levels from the existing camera (frameCam, frameIn, flight; pan clamp and campus frame must include the future slots; course labels and door details drop out below about 5 px per unit through a zoom band on the scene container). Founder emphasis: easy to expand and change, build reusable pieces. Element counts measured by Fable: current live 3743, A4 far 949, near 1010; island 8, stone bridge span 4, wooden span 6, bus 10. Stills and generator: /tmp/lls-mockups/direction-A4-far.png, -mid.png, -near.png, gen-a4.mjs.
<!-- SECTION:NOTES:END -->

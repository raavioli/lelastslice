---
id: LLS-182
title: >-
  Campus map: a building for every planned course, a resized stadium, a filled
  campus with characters and props
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-26T16:12:33Z'
updated_date: '2026-12-26T16:14:10Z'
labels:
  - web
dependencies: []
ordinal: 189000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The founder wants the campus map to read as a real, lively campus. Every planned course gets its own small building, grouped in a quarter for each of the 8 schools, replacing the stakes and slabs of LLS-181: 68 course buildings in all, from apps/web/src/product/plan.ts with no second copy. The stadium is out of proportion (26 by 18 units, near 4 times the Pizza Center) and is resized to sit with the other places. The open space is filled so the campus occupies the ground at every zoom, with characters and props (walkers, benches, trees, carts and the like) that make it fun. Founder rulings 2026-12-26: every course as a building (not one per school, not a set of 22); zoomed out shows school blocks, zooming in shows each course building, so phones stay fast. Outside isometric art skills may be read for technique, never installed unvetted; none that calls an outside service. The build spec moves into backlog/docs/specs in this ticket pull request.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 All 68 plan courses show as their own building on the campus map, grouped in a quarter per school, at 1280 and 390; a building opens its school card or course entry by click, Enter or Space, and axe passes at 390 and 1280
- [ ] #2 The stadium footprint is in proportion with the other places, measured and guarded by a test
- [ ] #3 The open ground is filled with campus props and characters; no free lawn larger than a set size is left empty in the far band, measured by a test
- [ ] #4 The /demo far band stays under the render budget ceiling, measured and reported, with course buildings drawn in full only in the near band
- [ ] #5 A campus trail runs through the map as the roadmap: each school is a group along it and its course buildings stand in course order, in the sequence the plan gives; a test asserts the order
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Founder ruling 2026-12-26: the buildings sit along a campus trail that is the roadmap. Each school is a group on the trail, and its course buildings stand in course order (101, then 201, then 301), so walking the trail is walking the plan in sequence; the open courses come first.
<!-- SECTION:NOTES:END -->

---
id: LLS-171
title: The campus becomes a believable world a learner walks through
status: In Progress
assignee: []
created_date: '2026-12-22T13:22:37Z'
updated_date: '2026-12-24T18:00:44Z'
labels:
  - web
dependencies: []
priority: medium
ordinal: 179000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder request 2026-12-22, on the campus as it looks today (scratch/platform-session/visual-audit/before/01-campus-390.png): the bay of floating islands looks unreal. Make the campus a believable world people can move through. Founder rulings the same day: (1) art direction is a rich illustrated world, keeping a warm drawn style but believable: one connected landmass with a coastline and harbour, grass, paths, trees, benches, lamps, people, shadows and light, built on the existing SVG isometric engine (apps/web/src/iso, rules in the lls-iso-canvas skill); not photo realism and not WebGL; (2) it comes after the friends demo, built after LLS-169 deploys, and designed now (research of design cues online, a direction, mockups for the founder); (3) the first version has a small character the learner walks along the paths (tap or arrow keys) who enters a building to open it, while clicking a building still works. New assets are drawn for the buildings and props, and the brand kit (brand/) is extended where needed. Keyboard, screen reader and reduced motion paths are designed in from the start. Fable writes the design direction and the spec (decision-46).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A design direction with online references and mockups at 390 and 1280 px is approved by the founder before any build
- [ ] #2 The campus is one connected landmass with coastline, harbour, paths, trees, props, people, shadows and light, drawn through the iso engine and its tests (lls-iso-canvas skill)
- [ ] #3 A learner walks a character along the paths by tap or arrow keys and enters a building to open it; clicking a building still opens it; keyboard and screen reader users reach every building; reduced motion is honoured
- [ ] #4 Playwright checks the walk, the entry and axe at 390 and 1280; the founder sees before and after shots and a short screen recording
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
Pulled forward by the founder 2026-12-23 (look and feel before the demo: land, believable water and boats, real trees, a living world). Design phase started by the platform session: research, three Fable directions with mockups at 390 and 1280, a Fable judge; output in scratch/platform-session/lls-171-design/. Build starts from main after LLS-163 merges, since both edit apps/web/src/iso.

Founder 2026-12-23 approved the direction: the pizza peninsula with the harbour town basin grafted in (judge 27 of 35 against 26 and 22; scratch/platform-session/lls-171-design/recommendation.md and the six mockups beside it). To fix in the build: the Registrar's Office and MATH 101 are missing from the peninsula mockup and must be placed; place labels must not sit on roofs. Slice 1 (land, coast, harbour, trees) first; the walking character last and separable.

Slice 1 (land, coast, harbour, trees) merged 2026-12-24 as e6ff41b (PR #199, hosted ci.yml green on head bccfed5); pilot deployed to e6ff41b, smoke 5 of 5. Founder rulings that day: the smaller first frame is accepted (about 13:02); full suites on hosted CI, not the Mac (about 16:50); paving, pond and shadows become their own slice after slice 2 (asked after 18:31, recorded 21:04). Slice 2 (the life layer) built and reviewed in lane lls-171-living-layer; lands with LLS-143 and LLS-38 in one PR (about 21:10).

Slice 2 (the life layer) merged 2026-12-24 as d602c76 (PR #200, with LLS-143 and LLS-38); hosted ci.yml green on head 2e2fe7a. Next slice: paving, pond and shadows (founder ruling 2026-12-24).
<!-- SECTION:NOTES:END -->

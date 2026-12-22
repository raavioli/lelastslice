---
id: LLS-167
title: Read a lecture as pages or by scrolling, and check both on an iPad
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-22T10:24:27Z'
updated_date: '2026-12-22T11:21:30Z'
labels:
  - web
dependencies: []
priority: high
ordinal: 175000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder request 2026-12-22: read a lecture as pages, like slides, as well as by scrolling, with both modes offered; check how each reads on an iPad. A lecture already has six beats (coldOpen, whatThisReallyIs, theTrick, theCatch, formulaBesideCode, next; measured on courses/math-101/episodes/vectors/lecture.json, story and notes keyed by beat), so page mode shows one beat per page with next and back, a swipe on touch, the arrow keys, and where you are (page n of 6). A switch on the Lecture page moves between page mode and scroll mode, and the device remembers the choice. Founder ruling 2026-12-22: its own ticket, built before the Funnel demo (LLS-166), after LLS-162 and LLS-163. Fable writes the spec at pick up (decision-46), with the founder questions (which mode a first visit opens in; whether the video sits on the first page or above the pages) asked then.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The Lecture page offers page mode (one beat per page, next and back, swipe, arrow keys, page n of 6) and scroll mode, with a switch the device remembers
- [ ] #2 Every beat, figure, formula, code block and the video reads in both modes; nothing is lost or repeated between them
- [ ] #3 Playwright checks both modes at 390, 1280 and iPad sizes 820 by 1180 portrait and 1180 by 820 landscape; axe is clean in both; keyboard and screen reader users can move between pages
- [ ] #4 The founder sees shots of both modes on the iPad sizes, and a walk on a real iPad (or its simulator) is recorded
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

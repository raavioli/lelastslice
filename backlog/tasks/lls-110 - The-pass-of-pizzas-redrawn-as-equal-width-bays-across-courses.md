---
id: LLS-110
title: The pass of pizzas redrawn as equal width bays across courses
status: Done
assignee: []
created_date: '2026-12-12T04:42:16Z'
updated_date: '2026-12-23T05:54:05Z'
labels:
  - content
  - math-101
  - essential-maths
dependencies:
  - LLS-151
priority: medium
ordinal: 121000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Intent: founder decision 2026-12-12 (LLS-102 settled item 18, after a third outside review): the pass of pizzas is drawn as equal width bays, one per halving, each holding a pizza half the size of the one to its right, then a crumb tray of equal scratches down to 0 for the subnormals, so equal multiplications are equal strides. Episode 4 (LLS-102) draws it first; this ticket carries the change everywhere else the pass appears. Ready only after the founder approves episode 4's story, which fixes the new legend row.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The legend row 'the pass of pizzas' in courses/university/legend.md states the bays geometry the founder approved in LLS-102
- [ ] #2 MATH 101 episode 3 (rounding): every figure and video scene that draws the pass shows bays and a crumb tray, rebuilt and reviewed
- [ ] #3 Essential Maths 1.2: every figure that draws the pass shows bays and a crumb tray
- [ ] #4 A search of courses/ for pictures of the pass finds none left in the old geometry
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Founder 2026-12-12: the episode 3 part (figures and video) is folded into LLS-64 and done there before LLS-64 lands; this ticket keeps Essential Maths 1.2 and the final search of courses/ for the old geometry.

Founder 2026-12-19: waits on LLS-151, which may replace the pass of pizzas altogether; do not carry the pass into other courses before the founder picks its replacement.

Board triage 2026-12-23, founder approved (curriculum session lelastslice-da; evidence in scratch/content-session/board-triage/triage-2026-12-23.md): closed, overtaken by decision-47 (the pass of pizzas rejected as a scale; episodes 3 to 7 reworked in LLS-157 to LLS-160). Leftover: the legend rows in courses/university/legend.md still name the pass; for the curriculum session.
<!-- SECTION:NOTES:END -->

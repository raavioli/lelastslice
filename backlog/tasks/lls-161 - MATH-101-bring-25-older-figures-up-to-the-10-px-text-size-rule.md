---
id: LLS-161
title: 'MATH 101: bring 25 older figures up to the 10 px text size rule'
status: Done
assignee:
  - '@claude-curriculum'
created_date: '2026-12-22T07:52:58Z'
updated_date: '2026-12-23T05:43:16Z'
labels:
  - content
dependencies: []
ordinal: 169000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The figures spec (docs/specs/figures.md, Text size) now says no figure text renders under 10 px when a figure is drawn 900 px wide (founder 2026-12-22). packages/course-format/test/figure-text-size.test.ts enforces it for episodes 3 and 4 (PR 178). Measured on main by that test: 25 figures fail it, 11 in matrices, 10 in sequences, 3 in vectors, 1 in softmax. Raise their text to at least 10 px without changing what they show, then widen the test to every episode.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every math-101 figure renders no text under 10 px at 900 px wide
- [x] #2 figure-text-size.test.ts covers every episode and passes, with a negative control seen failing
- [x] #3 Each changed figure is re-rendered and read, and its alt still matches its desc
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Curriculum session lelastslice-10, 2026-12-22: lane lls-161-figure-text-size (branch feat/lls-161-figure-text-size from main 7d38e14); preview on port 8301 for the founder; left uncommitted for review.

Curriculum session lelastslice-f1, 2026-12-23: the overnight ci-local web unit failure (5 of 1892 timed out under load) re-run on a quiet machine: 108 of 108 files, 1886 passed and 6 expected fail. Rebased onto main 1f85278; figure text size test 10 of 10. PR 185 hosted CI green on e4137ff (run 51252048905); merged 237f089 on the founder word, which also accepts decision-50. Not live until the next deploy.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
24 older MATH 101 figures (episodes 1, 2, 5, 6) now have no text under 10 px at 900 px; the figure text size test covers all seven episodes. Labels that do not fit a share sized tile sit below it (decision-50, accepted). Merged 237f089 (PR 185); not yet deployed.
<!-- SECTION:FINAL_SUMMARY:END -->

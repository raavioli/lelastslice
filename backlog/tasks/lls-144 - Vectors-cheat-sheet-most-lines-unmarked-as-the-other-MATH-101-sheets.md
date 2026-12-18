---
id: LLS-144
title: 'Vectors cheat sheet: most lines unmarked, as the other MATH 101 sheets'
status: To Do
assignee: []
created_date: '2026-12-18T12:29:31Z'
labels:
  - content
milestone: m-1
dependencies: []
priority: low
ordinal: 152000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Raised 2026-12-17 in LLS-134 and carried in the platform handover; ticketed 2026-12-18 at the founder request. The founder rule for notes text (LLS-134 lessons) is that most lines stay unmarked, so a mark stands out. Measured on main 79d541d, counting non blank lines of the handout text fields (kitchen picture, mechanism steps, the catch): math-101 vectors has 7 of 8 lines marked and 13 marks (term 7, kitchen 3, takeaway 2, careful 1). The other MATH 101 sheets: matrices 6 of 14, rounding 5 of 14, logarithms 6 of 16, sequences 4 of 9, softmax 9 of 25. Vectors was reformatted in LLS-122 (a373e1e), before the rule was stated. Course content, so the curriculum session owns it; the founder reads the before and after. Its cheat sheet prints on one page today (LLS-138) and fewer marks do not change its height.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Fewer than half of the vectors cheat sheet lines carry a mark, measured by the same line count as the description, with at most one takeaway per beat
- [ ] #2 No word changes: the same words check passes with its planted word control, and the course validator passes
- [ ] #3 The founder approved the before and after; e2e/cheat-sheet-print.spec.ts still passes for vectors on A4 and US Letter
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

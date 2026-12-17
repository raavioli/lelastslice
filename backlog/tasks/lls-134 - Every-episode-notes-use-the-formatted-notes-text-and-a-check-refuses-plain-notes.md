---
id: LLS-134
title: >-
  Every episode notes use the formatted notes text, and a check refuses plain
  notes
status: To Do
assignee: []
created_date: '2026-12-17T07:17:11Z'
updated_date: '2026-12-17T07:17:13Z'
labels:
  - content
  - packages
milestone: m-1
dependencies:
  - LLS-122
priority: medium
type: enhancement
ordinal: 142000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder 2026-12-17, raised by the curriculum session: the LLS-122 notes formatting (bullets, quotes, named colour highlights) is only in Vectors (PR 156, open); make it consistent across every episode. The founder chose that the platform session does all of it, the check and every reformat. Measured on origin/main a43111c (marks of the form ==name: and bullets per lecture.json): 0 and 0 in math-101 matrices, rounding, logarithms, sequences, vectors (its reformat is PR 156) and essential-maths floating-point-and-quantization and logs-turn-products-into-sums; control: sample episode-3 has 7 marks and PR 156 Vectors has 30. LLS-122 plan item (5) named follow ups A and B but no ticket existed, and Sequences and Softmax (episode 6, LLS-125, curriculum lane, not on main) were in neither. Prior art: scratch/content-session/math101-notes-reformat/checks/same-words.py proved the Vectors reformat kept the words. Course text is reviewed by Opus before it lands (CLAUDE.md, Quality first).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The notes of math-101 matrices, rounding, logarithms and sequences and essential-maths floating-point-and-quantization and logs-turn-products-into-sums use the formatting the way Vectors does in PR 156, with the words unchanged (a same words check passes per episode) and an Opus review
- [ ] #2 packages/course-format refuses a non sample lecture whose notes carry no formatting, under a rule the plan defines, with a negative control
- [ ] #3 The course docs say new episodes are drafted with the formatting from the start; Softmax meets the check when it lands on main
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

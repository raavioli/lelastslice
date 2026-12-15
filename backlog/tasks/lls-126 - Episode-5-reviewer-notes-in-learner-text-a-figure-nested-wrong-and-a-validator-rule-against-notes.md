---
id: LLS-126
title: >-
  Episode 5: reviewer notes in learner text, a figure nested wrong, and a
  validator rule against notes
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T07:20:59Z'
updated_date: '2026-12-15T07:59:39Z'
labels:
  - content
  - bug
  - packages
dependencies: []
priority: high
ordinal: 135000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
MATH 101 episode 5 (LLS-121, b1d7b48) went live with 11 reviewer notes in learner text: lecture.json story text reads 'Take 20 baskets. [for the check] 10 of them ...', and 10 figure alts and SVG descriptions say 'The counts ... are marked for the check', which screen readers speak. Found by Fable while planning the episode 5 video (LLS-124). Also out-of-how-many.svg nests its piles 10, 4, 1, but each share is out of the pile before it (0.5 of 20, 0.4 of 10, 0.25 of 4), so it must nest 20, 10, 4, 1; found by the Opus number check of the video plan. The validator's prose rule covers figure text and lessons only, not story, notes, handout, deck or test text. Founder approved the fix 2026-12-15.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A validator rule refuses reviewer notes ('for the check' and bracketed notes such as '[for the check]') in every learner facing string of lecture, handout, deck and test JSON and in every SVG title and desc, written test first and seen failing
- [ ] #2 Negative control: a planted note in a copy of a course makes the validator fail with the rule's name; removed, it passes
- [ ] #3 Episode 5 carries no reviewer note: the validator passes on courses/ with the rule in place
- [ ] #4 out-of-how-many.svg nests 20, 10, 4 and 1 baskets, and its alt says so; the deck version stays consistent
- [ ] #5 Lands by PR with a green hosted run on its head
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
PR #154, landed as 82d0dcb: validator rule reviewer-note (test first, negative control), episode 5's 11 reviewer notes removed, out-of-how-many.svg nested 20, 10, 4, 1. Hosted run 49491188724 green on 7d1ed6a.
<!-- SECTION:FINAL_SUMMARY:END -->

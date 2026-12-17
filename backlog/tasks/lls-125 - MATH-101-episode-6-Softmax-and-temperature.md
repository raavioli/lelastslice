---
id: LLS-125
title: 'MATH 101 episode 6: Softmax and temperature'
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-15T06:33:08Z'
updated_date: '2026-12-17T08:44:51Z'
labels:
  - content
dependencies: []
priority: high
ordinal: 134000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
MATH 101 episode 6 (decision-36 order: 6 Softmax and temperature; episode 5 closes on its promise: scores of any size become shares for one next choice that fill exactly one row, and a dial flattens or sharpens that row), by the staged episode pipeline, drafted in its lane from the first draft, uncommitted. Fable designs the episode and writes its story from today's pizza business, no phones; Gemini via Antigravity reviews Fable's work while Cursor is out of quota; Opus drafts and checks the maths and facts. The founder picks a pitch and reviews the story before notes, figures or video are made.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Facts drafted and checked against cited and primary sources, in our own words
- [ ] #2 Fable pitches the story; the founder picks one and approves the story before notes, figures or video are made
- [ ] #3 Lecture, handout, deck, test questions and figures pass the validator and review to no high or medium finding
- [ ] #4 Lands by PR with a green hosted run on its head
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
2026-12-17 (session 2b7f948b): text done; 24 figures drawn. Grok figure review 4 confirmed review 3's medium and two lows fixed; its new medium (the log slides arrows not joined to their flags) fixed with dashed legs on the clear columns, render checked. Low seen, not fixed: 11.107 renders as 1 1.107 in the hand font. Waiting on the founder's read of the preview. At the PR: add the softmax entry to server/tests/api.rs and run ci-local. Notes formatting held until LLS-134's check exists (platform owns LLS-134).
<!-- SECTION:NOTES:END -->

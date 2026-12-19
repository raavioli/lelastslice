---
id: LLS-150
title: >-
  Flash cards that help a learner remember the core concepts, not a second
  practice test
status: To Do
assignee: []
created_date: '2026-12-19T10:33:38Z'
labels:
  - content
milestone: m-1
dependencies: []
priority: medium
ordinal: 158000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder request 2026-12-19, after going through episode 1's flash cards: the decks read like a practice test, not flash cards. A flash card is for remembering: it helps a learner recall a core concept, so its front is a short cue and its back the idea in a few words, with the kitchen picture as the hook (memory pillar). Questions are fine where they help recall, but a long scenario that asks for working belongs to the practice tests (LLS-70). Measured 2026-12-19 on main: the six live MATH 101 decks hold 130 cards (vectors 17, matrices 18, rounding 19, logarithms 24, sequences 25, softmax 27), all of kind what, why, order or spot-the-mistake (packages/course-format/README.md), and episode 1's fronts are scenario questions of two or three sentences that ask for working. Episode 7's 27 drafted cards (LLS-140) have the same shape. Scope of this ticket: review every deck, define what a Le Last Slice flash card is (cue, answer length, which concepts each episode must carry, how cards relate to the practice test and the study deck in docs/architecture.md), and propose the change, before any deck is rewritten. Founder decides the definition; the rewrite of each deck follows as its own tickets.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Every MATH 101 deck is reviewed, with a list per episode of the core concepts a learner must remember and which current cards are practice questions instead
- [ ] #2 A written definition of a Le Last Slice flash card (cue, answer, length, kitchen hook, card kinds) is put to the founder as a decision and approved
- [ ] #3 The split between flash cards and practice tests (LLS-70) is stated, so no concept is tested twice in the same shape
- [ ] #4 The follow on rewrite is filed as one ticket per episode deck, episode 7 included or ruled out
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

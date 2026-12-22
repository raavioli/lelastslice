---
id: LLS-160
title: >-
  MATH 101 episode 6 rework: build the Order Wheel from strips of rim, with
  wedges (LLS-151)
status: In Progress
assignee: []
created_date: '2026-12-21T08:55:16Z'
updated_date: '2026-12-21T13:50:23Z'
labels:
  - content
milestone: m-1
dependencies: []
priority: high
ordinal: 168000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Rework of Softmax to decision-47 item 4: each item's 10 cm strip of rim times e per score point, joined into a ring, spokes from each seam to the hub; each piece is a wedge and its share of the turn is its strip's share of the rim; always the temperature dial in full. A person who never saw the old episode must get the wedge from the picture alone: the founder lost it once. Inventory to sort again against the fixed design (round 2 count: figures 6 keep, 9 refine, 9 redraw of 24; video scenes 20, 13, 23 of 56).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Start from the reuse inventory (scratch/content-session/scale-redesign-2026-12-21/reuse-inventory.md): every figure and video scene of the episode is kept, refined or redrawn as listed, and any change of class is recorded on this ticket with its reason
- [ ] #2 Every kitchen claim the episode makes about the new picture is checked against a source opened this ticket, or marked unsourced in the notes
- [ ] #3 Fable redrafts the story beats that name the old device; Opus checks every number; review by decision-44 (both providers on story and final text, Gemini on figures and frames, at most 2 rounds a stage)
- [ ] #4 No figure, video scene, handout line or flash card of the episode names the pass of pizzas, a bay, the needle walk or a paper tape (a word search with a control, the search run on a file seeded with the word)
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
Claimed 2026-12-21 by curriculum session f4346d67 in lane lls-160-ep6-wheel (lane 120's slot, founder). Spec by cursor grok-4.7-xhigh; founder ruling: two decimals everywhere (2.41, 1.41, 0.41, 0.83). Ledger: scratch/content-session/rework/ledger.md.
<!-- SECTION:NOTES:END -->

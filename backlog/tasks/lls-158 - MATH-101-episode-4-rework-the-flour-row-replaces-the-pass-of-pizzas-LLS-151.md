---
id: LLS-158
title: 'MATH 101 episode 4 rework: the flour row replaces the pass of pizzas (LLS-151)'
status: Done
assignee: []
created_date: '2026-12-21T08:55:13Z'
updated_date: '2026-12-22T14:36:02Z'
labels:
  - content
milestone: m-1
dependencies: []
priority: high
ordinal: 166000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Rework of Logarithms to decision-47 item 2: the flour row, one pizza's flour (125 g) as 1, doublings to the 16 kg sack, halvings to one grain's flour; flour only, unnamed places say so; the in between part said as between, with repeat cuts and the formula. Its video, LLS-120, is parked with a plan and narration only; it is built on the flour row, not the pass. Inventory to sort again against the fixed design (round 2 count: figures 5 keep, 7 refine, 24 redraw of 36).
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
Claimed 2026-12-21 by curriculum session f4346d67. Spec by cursor grok-4.7-xhigh (Claude restricted by the founder), Fable's episode 3 and 5 specs as models. Lane lls-158-ep4-flour. Ledger: scratch/content-session/rework/ledger.md.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Episode 4 rework (flour row), PR #178, merged 239b8c2; no video, by design. Live on the pilot: main 301fbe5 deployed 2026-12-22 20:04 IST (LLS-169), smoke all 5 checks passed; live check of episodes 1 to 7 on 8181 (scratch/content-session/demo/live-check.mjs): every episode opens, figures load, video plays at its lecture.json length with captions in step at 3 cues, cheat sheet on one A4 and one Letter page, except episode 6 cheat sheet on 2 pages (LLS-139). Boxes were not ticked at merge and are left as they stand; evidence is the PR, its hosted CI, and this live check. Closed by the curriculum session lelastslice-10.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: LLS-137
title: >-
  Logarithms cheat sheet: "wrong by about 1.4427" states a factor that reads as
  a difference
status: Done
assignee:
  - '@claude'
created_date: '2026-12-17T15:59:46Z'
updated_date: '2026-12-18T12:20:33Z'
labels:
  - content
milestone: m-1
dependencies: []
priority: low
ordinal: 145000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found by the Opus review of the LLS-134 logarithms reformat (2026-12-17). courses/math-101/episodes/logarithms/handout.json, theCatch: "minus 485.20 is natural units, and read as bays it is wrong by about 1.4427." 1.4427 is a factor (485.20 x 1.4427 = 700), but "wrong by" reads as a difference, which would be about 215. The lecture catch has the same phrase ("read a natural log as bits and you are wrong by about 1.4427"). LLS-134 may not change words, so the fix is its own ticket. Founder approved filing it, low.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The handout and lecture catch state the 1.4427 relation as a factor, in words a learner cannot read as a difference
- [x] #2 Opus drafts the wording and checks the numbers; the founder reviews it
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Approved by the founder 2026-12-18, all 4 sentences. (1) Lane .claude/worktrees/lls-137-times-not-minus, branch fix/lls-137-times-not-minus. (2) Failing check first: scratch/content-session/lls-137/check-factor-wording.py asserts no "wrong by" in the logarithms handout, lecture and deck, each rewritten sentence carries 1.4427 with "times" or "factor", and 485.20 x 1.4427 is about 700; seen failing, then a negative control. (3) Rewrite 4 sentences, careful marks kept: handout catch, lecture catch, lecture Head Chef scene, deck card, to "off by a factor" and "times about 1.4427" wording (drafts in the session, Opus). Sweep done: the figures and the parked LLS-120 narration already say "times about 1.4427"; no other course says "wrong by". (4) Validator, ASCII and dash scan, and a check that only these 4 sentences changed. (5) Review: Opus and Grok through Cursor, one shared brief, lane hashed before and after; then the founder reads the wording (AC2). (6) DoD4: Notes tab and cheat sheet on a preview. (7) ci-local exempt (course text alone); shown uncommitted, PR on approval, merge on merge and push after a green hosted run on the exact head.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
PR #168, landed as 3ce3fa6 (hosted run 50277735159, 7 of 7 jobs green on head 5ccff83). All 4 "wrong by" sentences in the logarithms episode now state 1.4427 as a factor: the cheat sheet catch, the notes catch, the Head Chef scene and flash card 14 (founder approved all 4; Opus drafted, the founder read the final wording). Scratch check (scratch/content-session/lls-137/check-factor-wording.py, not committed) failed 7 of 9 before and passes 9 of 9; control with one "wrong by" restored fails 2. Only the 4 sentences changed (undoing them gives files byte identical to origin/main). Validator passes. Exercised on a preview: lecture, Notes tab, cheat sheet (Watch out marks, no raw markup) and card 14 flipped. Review: Opus 2 lows fixed, a recheck low fixed, final pass no findings; Grok 4.7 xhigh via Cursor no findings; lane hash unchanged. Figures and the parked LLS-120 narration already said "times about 1.4427". DoD7 ticked as not applicable: no doc states this wording. ci-local exempt (course text alone). DoD8 not ticked: the handover memory is rewritten at session close.

DoD8: lane and branches removed after merge; the curriculum handover memory was rewritten at the close of session d615a209 (2026-12-18).
<!-- SECTION:FINAL_SUMMARY:END -->

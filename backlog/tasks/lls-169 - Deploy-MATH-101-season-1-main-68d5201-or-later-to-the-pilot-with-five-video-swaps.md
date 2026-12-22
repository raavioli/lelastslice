---
id: LLS-169
title: >-
  Deploy MATH 101 season 1 (main 68d5201 or later) to the pilot, with five video
  swaps
status: To Do
assignee: []
created_date: '2026-12-22T13:08:54Z'
updated_date: '2026-12-22T13:20:36Z'
labels:
  - deploy
dependencies: []
ordinal: 177000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
All seven MATH 101 season 1 episodes are on main: episodes 4 and 5 (PR 177, 178), 6 (PR 180), 2 and 3 (PR 181), 7 (PR 182, merge 68d5201). The pilot still runs 8682771. Videos are not in git: before or at deploy, copy each new MP4 from its lane into /Users/luceferin/dev/lelastslice/media/math-101/ and check its length with ffprobe against lecture.json on main. The curriculum session keeps lanes lls-140-ep7-surprise, lls-157-ep3-scale and lls-160-ep6-wheel until this ticket is done, then removes them. Order per the founder: after LLS-162, LLS-163 and LLS-167.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 sequences.mp4 in the shared media folder is 654.90 s (already copied)
- [ ] #2 softmax.mp4 copied from the lls-160-ep6-wheel lane: 712.17 s
- [ ] #3 rounding.mp4 copied from the lls-157-ep3-scale lane: 679.93 s
- [ ] #4 matrices.mp4 copied from the lls-157-ep3-scale lane: 436.13 s
- [ ] #5 surprise.mp4 copied from the lls-140-ep7-surprise lane: 736.40 s
- [ ] #6 The pilot runs main at or after 68d5201 and the smoke test passes
- [ ] #7 Episodes 1 to 7 open on the pilot and each video plays with captions in step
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
Founder ruling 2026-12-22 (curriculum session f4346d67, panel): if this ticket is still open when the next curriculum session starts, that session may run the deploy itself (deploy-local for main, the five video copies, the smoke test, a live check of episodes 1 to 7), so the season 1 demo meet is not blocked. The platform session's UI tickets LLS-162, LLS-163 and LLS-167 stay its own.
<!-- SECTION:NOTES:END -->

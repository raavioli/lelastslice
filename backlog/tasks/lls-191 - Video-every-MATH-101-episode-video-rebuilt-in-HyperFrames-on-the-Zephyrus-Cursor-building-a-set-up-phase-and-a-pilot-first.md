---
id: LLS-191
title: >-
  Video: every MATH 101 episode video rebuilt in HyperFrames on the Zephyrus,
  Cursor building, a set up phase and a pilot first
status: To Do
assignee: []
created_date: '2026-12-30T11:45:10Z'
updated_date: '2026-12-30T12:05:04Z'
labels:
  - video
  - curriculum
  - content
dependencies: []
ordinal: 214000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Decision 59. The technical spec, phases, roles and checks are in docs/specs/hyperframes-video.md; read it first. Phase 0 sets up and proves the Zephyrus (pinned HyperFrames 0.10.75, the LLS-183 run 3 render matched against the Mac by SSIM with a control, an offline render, the rebuild kit). Phase 1 is the pilot: the Vectors cold open rebuilt from run 3 with room backdrops, our fonts and a 36 px text floor, on the reviewed narration. Phase 2 rebuilds the six videos, Vectors first. Owner: the video session (lls-video on the Zephyrus); Cursor composer-2.5 builds, cursor-grok-4.5-high reviews, Opus checks facts once per episode. Replaces LLS-185.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Phase 0: version 0.10.75, lint and check pass, the Zephyrus render of LLS-183 run 3 matches the Mac render by duration and by SSIM of at least 0.95 while a shifted control fails, a render with the network denied succeeds, and the rebuild kit records the install
- [ ] #2 Phase 1: the Vectors cold open pilot passes check and snapshot review, caption sync within one frame, no readable text under 36 px, a clean Opus facts pass, and the founder approves its look as the template
- [ ] #3 Phase 2: each of the six films passes the same checks plus duration within one frame of its narration, 1920x1080 at 30 fps and 24000 Hz mono audio, and replaces its file in media/math-101 only after the founder approves it
- [ ] #4 Nothing is installed outside the workspace, ~/.cache/hyperframes and the one Chrome download, and no forbidden HyperFrames command appears in any log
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
Founder, 2026-12-30: one episode per batch, in order (vectors, matrices, rounding, sequences, softmax, surprise). A batch ends at the founder review of its film; the next starts only on the founder approval and go. Every Cursor brief carries the spec section "Learnings every Cursor brief carries" word for word, and each review adds to it.
<!-- SECTION:NOTES:END -->

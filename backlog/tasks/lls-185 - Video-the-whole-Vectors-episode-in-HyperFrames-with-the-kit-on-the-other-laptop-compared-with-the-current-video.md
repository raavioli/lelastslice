---
id: LLS-185
title: >-
  Video: the whole Vectors episode in HyperFrames with the kit, on the other
  laptop, compared with the current video
status: To Do
assignee: []
created_date: '2026-12-26T18:55:24Z'
updated_date: '2026-12-30T11:45:12Z'
labels:
  - packages
dependencies: []
ordinal: 192000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follows LLS-183, whose final summary holds the evidence: in three local runs on the Vectors cold open, HyperFrames 0.10.75 given the episode text and the kit put the cast back on screen and told the story in 17 minutes of building, against days of hand written skia scenes. Founder ruling 2026-12-27: decision 38 (option c: skia pictures from kit SVG pieces, Kokoro narration, joined by ffmpeg) stays unchanged until this whole episode trial is reviewed, and the trial runs on the other laptop. Build all of MATH 101 episode 1, Vectors, in HyperFrames at a pinned version, staged its own way from the episode text and the kit, offline: no HeyGen sign in, cloud render, share, Studio or hosted model, telemetry off by HYPERFRAMES_NO_TELEMETRY. Add the three inputs run 3 lacked: room backdrops as kit pieces (the kitchen, the front desk, the dining room), the two video fonts (Patrick Hand and Lilita One, in packages/video/fonts), and a smallest readable text size. Which voice it uses (our Kokoro narration or HyperFrames own local voice) and whether it follows the story guide staging rules are plan questions for the session that picks this up. Known side effects from LLS-183: hyperframes transcribe installs whisper.cpp, llama.cpp and ggml through Homebrew without asking, hyperframes check fetches fonts from Google Fonts, and the caches reach about 1 GB under ~/.cache/hyperframes. A trial only: nothing lands in packages/video, and any change to decision 38 is the founder call on the evidence.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The whole Vectors episode is rendered with HyperFrames locally on the other laptop, at a pinned version, with no HeyGen sign in, share, cloud render or hosted model
- [ ] #2 Every number and fact on screen agrees with the Vectors lecture, checked by Opus
- [ ] #3 A side by side note compares it with the current Vectors video for look, timing, effort and build time, with both files named
- [ ] #4 The founder gets a recommendation on decision 38: keep it, or change it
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
Withdrawn by the founder on 2026-12-30 (decision 59): replaced by LLS-191 and docs/specs/hyperframes-video.md.
<!-- SECTION:NOTES:END -->

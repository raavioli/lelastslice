---
id: LLS-136
title: 'MATH 101 episode 6 video: One Last Offer, built by packages/video'
status: Done
assignee:
  - '@claude'
created_date: '2026-12-17T13:41:51Z'
updated_date: '2026-12-18T09:12:24Z'
labels:
  - content
  - video
dependencies:
  - LLS-125
priority: high
ordinal: 144000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The video for episode 6, Softmax (LLS-125), built the way episode 5 was (LLS-124): from the approved lecture text, by packages/video. Founder ruling 2026-12-17: an episode ships end to end on the front end, with formatted notes and its video, so PR #159 (LLS-125) is held until this video is in it. The work goes in the LLS-125 lane, .claude/worktrees/lls-125-ep6-softmax, and lands in PR #159. Reviews go to models from other providers: Gemini via Antigravity and Grok via Cursor.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A storyboard from the approved episode 6 text: one figure and at most 35 words per panel, written to be read aloud, with no new claims beyond the approved text and facts
- [x] #2 Scenes in packages/video/episodes/math-101/softmax draw the offer card, the natural tape with its needles, the paper strips shrunk to one row, the Order Wheel and its dial as the episode figures do, with tests for their geometry (tile width equals share), each with a negative control
- [x] #3 The full rebuild passes and writes the MP4, captions (WebVTT from the same text) and poster; the episode entry carries the video with its measured duration
- [ ] #4 Gemini and Grok review the frames to no high or medium finding; the founder watches it once and approves
- [x] #5 Lands in PR #159 with a green hosted run on its head; the MP4 is in the main checkout media folder with its checksum recorded; the lecture page on a preview plays it, seeks, and shows one caption track and the poster
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-17 to 2026-12-18 (session 28f76bf3): landed in PR #159, merge commit 9461f79 (2026-12-18 00:12 IST), head 4504546, hosted run 50127112437 green in all 7 jobs; ci-local 20 of 20 steps in scope on 4504546. Video commit b5605b6; its message says the founder approved on 2026-12-18, in error: the founder watched and approved on 2026-12-17. AC1: storyboard packages/video/episodes/math-101/softmax/flow-plan.md by Fable, 56 scenes, 1,329 spoken words, Gemini and Grok reviews 1 (7 high, 16 medium) and 2 (1 high, 4 medium), all fixed or rejected with a source, Opus checked the maths; founder approved it. AC2: scenes.py, kit/gen/ep6.mjs (24 pieces), tests test_softmax_{script,kit,geometry,rules,frames1}.py with mutation controls (builder report; the passes verified by Opus: 675 passed, 18 skipped). AC3: kit, tts, sweep, render, check, poster all exit 0; durationSeconds 637.57 from ffprobe; the --runslow full rebuild test was not run. AC5: MP4 /Users/luceferin/dev/lelastslice/media/math-101/softmax.mp4, sha256 85e4c0c7a6537067ff1c17c879d6f84a602261bb13b2b75bd0b8dc76abf9f370; on a preview the lecture page plays it (637.57 s), seeks to 400 s, one caption track, poster; API 206 video/mp4 with episode 4 as the 404 control. Frame review 1 by Gemini and Grok over 168 frames: 5 high, 13 medium, 6 low; 19 fixed with 31 tests, 4 rejected with a source (Grok scene 39 high checked on the frame by Opus). DoD7: packages/video/README.md documents UNTOLD_INSIDE. Not ticked: AC4 (the frames were reviewed once and the fixes not re-reviewed, by the founder's choice; the founder watched once and approved), DoD5 (review loops capped at the founder's word). Shared engine changed: UNTOLD_INSIDE in lls_video, with its caption check.
<!-- SECTION:NOTES:END -->

---
id: LLS-136
title: 'MATH 101 episode 6 video: One Last Offer, built by packages/video'
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-17T13:41:51Z'
updated_date: '2026-12-17T13:43:58Z'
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
- [ ] #1 A storyboard from the approved episode 6 text: one figure and at most 35 words per panel, written to be read aloud, with no new claims beyond the approved text and facts
- [ ] #2 Scenes in packages/video/episodes/math-101/softmax draw the offer card, the natural tape with its needles, the paper strips shrunk to one row, the Order Wheel and its dial as the episode figures do, with tests for their geometry (tile width equals share), each with a negative control
- [ ] #3 The full rebuild passes and writes the MP4, captions (WebVTT from the same text) and poster; the episode entry carries the video with its measured duration
- [ ] #4 Gemini and Grok review the frames to no high or medium finding; the founder watches it once and approves
- [ ] #5 Lands in PR #159 with a green hosted run on its head; the MP4 is in the main checkout media folder with its checksum recorded; the lecture page on a preview plays it, seeks, and shows one caption track and the poster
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

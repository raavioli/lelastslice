---
id: LLS-124
title: 'MATH 101 episode 5 video: Because You Added That, built by packages/video'
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-15T06:30:48Z'
labels:
  - content
  - video
dependencies: []
priority: high
ordinal: 133000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The video for episode 5 (LLS-121, live on main as b1d7b48 without one), built the way episode 3's was: from the approved lecture text, by packages/video, in its own lane. Founder pick 2026-12-15: this takes the free content slot (decision-42). Gemini via Antigravity reviews Fable's work while Cursor is out of quota.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A storyboard from the approved episode 5 text: one figure and at most 35 words per panel, written to be read aloud, with no new claims beyond the approved text and facts
- [ ] #2 Scenes in packages/video/episodes/math-101/sequences draw the kiosk, the suggestion row, the dashboard and the pass of pizzas as the episode's figures do, with tests for their geometry (tile width equals share), each with a negative control
- [ ] #3 The full rebuild passes and writes the MP4, captions (WebVTT from the same text) and poster; the episode entry carries the video with its measured duration
- [ ] #4 Gemini reviews the frames to no high or medium finding; the founder watches it once and approves
- [ ] #5 Lands by PR with a green hosted run on its head; the MP4 is in the main checkout media folder with its checksum recorded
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

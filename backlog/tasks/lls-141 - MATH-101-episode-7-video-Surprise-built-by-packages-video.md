---
id: LLS-141
title: 'MATH 101 episode 7 video: Surprise, built by packages/video'
status: Done
assignee: []
created_date: '2026-12-18T11:10:31Z'
updated_date: '2026-12-22T14:36:01Z'
labels:
  - content
  - video
milestone: m-1
dependencies:
  - LLS-140
priority: high
ordinal: 148000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The video for episode 7, Surprise (LLS-140), built the way episodes 5 and 6 were (LLS-124, LLS-136): from the approved lecture text, by packages/video. Under decision-43 the episode ships end to end, so its pull request waits for this video. The work goes in the LLS-140 lane and lands in the LLS-140 pull request. Reviews go to models from other providers: Gemini via Antigravity and Grok via Cursor.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A storyboard from the approved episode 7 text: one figure and at most 35 words per panel, written to be read aloud, with no new claims beyond the approved text and facts
- [ ] #2 Scenes in packages/video/episodes/math-101, in the episode's own folder, draw the episode figures as the episode does, with tests for their geometry, each with a negative control
- [ ] #3 The full rebuild passes and writes the MP4, captions (WebVTT from the same text) and poster; the episode entry carries the video with its measured duration
- [ ] #4 Gemini and Grok review the frames to no high or medium finding; the founder watches it once and approves
- [ ] #5 Lands in the LLS-140 pull request with a green hosted run on its head; the MP4 is in the main checkout media folder with its checksum recorded; the lecture page on a preview plays it, seeks, and shows one caption track and the poster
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
2026-12-21: held with LLS-140 for the decision-47 rework; scene s23 (walks laid end to end) was the frame the founder rejected. Inventory: video scenes 16 keep, 11 refine, 38 redraw of 65.

Claimed 2026-12-21 by curriculum session f4346d67 with LLS-140 for the decision-47 rework, in lane lls-140-ep7-surprise. Spec by cursor grok-4.7-xhigh at scratch/content-session/rework/lls-140/spec.md.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Episode 7 video, shipped in PR #182, merged 68d5201; surprise.mp4 736.40 s. Live on the pilot: main 301fbe5 deployed 2026-12-22 20:04 IST (LLS-169), smoke all 5 checks passed; live check of episodes 1 to 7 on 8181 (scratch/content-session/demo/live-check.mjs): every episode opens, figures load, video plays at its lecture.json length with captions in step at 3 cues, cheat sheet on one A4 and one Letter page, except episode 6 cheat sheet on 2 pages (LLS-139). Boxes were not ticked at merge and are left as they stand; evidence is the PR, its hosted CI, and this live check. Closed by the curriculum session lelastslice-10.
<!-- SECTION:FINAL_SUMMARY:END -->

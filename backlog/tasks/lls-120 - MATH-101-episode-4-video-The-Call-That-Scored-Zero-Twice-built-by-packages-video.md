---
id: LLS-120
title: >-
  MATH 101 episode 4 video: The Call That Scored Zero Twice, built by
  packages/video
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T11:23:03Z'
updated_date: '2026-12-23T05:54:05Z'
labels:
  - content
  - video
dependencies: []
priority: high
type: feature
ordinal: 129000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The video for episode 4 (LLS-102, live on main without one), built the way episode 3's was: from the approved lecture text, by packages/video, in its own lane. M1 needs every live MATH 101 episode to play in the video first lecture page (LLS-84). decision-42 as amended allows this second content lane.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A storyboard from the approved episode 4 text: one figure and at most 35 words per panel, written to be read aloud, with no new claims beyond the approved text and facts
- [ ] #2 Scenes in packages/video/episodes/math-101/logarithms draw the pass of pizzas and the paper tape by the legend rows, with tests for their geometry, each with a negative control
- [ ] #3 The full rebuild passes and writes the MP4, captions (WebVTT from the same text) and poster; the episode entry carries the video with its measured duration
- [ ] #4 Grok reviews the frames to no high or medium finding; the founder watches it once and approves
- [ ] #5 Lands by PR with a green hosted run on its head; the MP4 is in the main checkout media folder with its checksum recorded
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Parked 2026-12-14 by the founder ("a tedious one ... we will have to think through episode 4"), waiting for Grok and a rethink. State at parking, uncommitted in .claude/worktrees/lls-120-ep4-video: packages/video/episodes/math-101/logarithms/flow-plan.md and narration.md (condensed to 1,405 spoken words, about 11 minutes, under settled item 21; every spoken number script checked against the approved text, 90 of 90). Not done: the founder read (scratch/content-session/math101-ep4-video/read-narration.md), the Grok review (Cursor weekly limit), the build. Open questions for the rethink: episode 4 stays a phone story (settled item 22) while episode 5 on drops phones; the approved story is 2,394 words, twice episode 3.

2026-12-21: its lane was freed for LLS-160 on the founder's word. The lane had no commits; its only work, the untracked packages/video/episodes/math-101/logarithms/ (flow-plan.md, narration.md), is kept at scratch/content-session/lls-120-ep4-video-wip/logarithms/ (copy checked identical). Before unparking: amend AC 2 (it still asks for the pass and the paper tape) to decision-47's flour row; LLS-158's spec section 3 says what changes.

Board triage 2026-12-23, founder approved (curriculum session lelastslice-da; evidence in scratch/content-session/board-triage/triage-2026-12-23.md): closed: episode 4 has no video by founder ruling (LLS-158, PR #178, merge 239b8c2).
<!-- SECTION:NOTES:END -->

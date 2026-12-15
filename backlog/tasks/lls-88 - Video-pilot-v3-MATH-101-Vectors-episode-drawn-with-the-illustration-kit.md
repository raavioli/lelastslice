---
id: LLS-88
title: 'Video pilot v3: MATH 101 Vectors episode drawn with the illustration kit'
status: Done
assignee: []
created_date: '2026-12-08T09:11:41Z'
updated_date: '2026-12-15T06:37:45Z'
labels:
  - content
dependencies:
  - LLS-79
ordinal: 100000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-37 pilot, round 3. Founder 2026-12-08: use the illustration kit in brand/illustrations/kit and build v3. v2 had gaps in the flow, an intro and cast that were hard to follow, and janky drawings. No build so far used the kit. Builds stay in scratch/content-session/video until the founder approves a look; the builder source then lands by PR, with the video file placed per decision-38. Round items: scratch/content-session/video/v3-list.md.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 episode-video-spec.md names the founder's style reference, the MonkeyExplains channel, and makes the kit the drawing bar: cast, props, pizzas and toppings come from the kit, not from code drawn per build
- [ ] #2 The three characters the kit lacks, the Maitre D', the regular and the Overseer, are added through brand/illustrations/kit-gen/build.mjs on the kit's shared body plan; kit.test.ts passes and has a negative control for the new pieces
- [ ] #3 Before any render, a story flow review of the whole video, covering the intro, each cast introduction and each transition, is drafted by Fable and reviewed by Opus and Grok to decision-32
- [ ] #4 v3 is rendered from the reviewed staging; every panel's frames are checked against the kit; the closing panel reads Coming up in episode 2 and asks nothing
- [ ] #5 The founder watches v3 and either approves the look and flow or gives comments that become the next round's list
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Founder approved v3's look and flow 2026-12-15 after watching the live media/math-101/vectors.mp4 (392.7 s), the v3 kit build rebuilt by packages/video on 2026-12-10 (LLS-97). The kit look and the flow are the bar for every episode video.
<!-- SECTION:FINAL_SUMMARY:END -->

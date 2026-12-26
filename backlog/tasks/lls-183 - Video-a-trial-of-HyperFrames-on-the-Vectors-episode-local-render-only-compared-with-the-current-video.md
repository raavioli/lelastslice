---
id: LLS-183
title: >-
  Video: a trial of HyperFrames on the Vectors episode, local render only,
  compared with the current video
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-26T16:28:47Z'
updated_date: '2026-12-26T16:44:55Z'
labels:
  - packages
dependencies: []
ordinal: 190000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Hand off from the platform session to the curriculum session, which owns packages/video and decision 38 (option c: pictures drawn with skia from kit SVG pieces, Kokoro narration, joined by ffmpeg). The founder asked on 2026-12-26 for a trial of HyperFrames by HeyGen on the shortest episode, and ruled that the curriculum session runs it. The shortest lecture by word count is MATH 101 episode 1, Vectors (6305 words of 7 lectures that run to 10342). HyperFrames is Apache 2.0 and turns HTML, CSS and seekable animation into MP4 with headless Chrome and ffmpeg; it needs Node 22.19 or later and ffmpeg (this Mac has Node 26.15 and ffmpeg 9.1, measured 2026-12-26). Its cloud render, share links, Studio and hosted models need a HeyGen sign in and send work out; the trial uses none of them. Run it in a scratch folder with a pinned npm version, reuse the episode narration and kit pieces, and compare the result with the current Vectors video for look, timing and effort. A trial only: nothing lands, and any change to decision 38 is the founder's call on the evidence. Sources: <https://github.com/heygen-com/hyperframes> and <https://agent-skills.cc/skills/heygen-com-hyperframes>
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The Vectors cold open is rendered with HyperFrames locally, at a pinned version, with no HeyGen sign in, share or cloud render
- [ ] #2 A side by side note compares it with the current Vectors video for look, timing, effort and build time, with both files named
- [ ] #3 The founder gets a recommendation on whether to try the whole episode, keep decision 38, or change it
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

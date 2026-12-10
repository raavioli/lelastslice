---
id: LLS-97
title: Video builder in the repo; episode 1 and 2 MP4s in the media folder
status: Done
assignee:
  - '@claude'
created_date: '2026-12-09T09:01:28Z'
updated_date: '2026-12-10T07:24:59Z'
labels:
  - video
  - content
dependencies:
  - LLS-82
priority: high
type: feature
ordinal: 95500
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-38 (founder 2026-12-09): MP4s live outside git, the course format links them, the server serves them from a media folder (local disk now, object storage when hosted). The builders for episode 1 (Vectors) and episode 2 (Matrices) sit in the git ignored scratch/content-session; move them into the repo so each MP4 is rebuilt from tracked source, then build both into the media folder and link them from each episode. Goal: the founder watches episodes 1 and 2 in the running app (with LLS-83 and LLS-84).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The video builder and each episode's video source are tracked in the repo; no build input is read from scratch/
- [x] #2 One command rebuilds an episode MP4 and its captions into the media folder; the media folder is git ignored
- [x] #3 Episodes 1 and 2 carry a video entry (LLS-82 format) that the validator accepts, and a rebuilt MP4 passes the builder's caption and speech checks
- [x] #4 A rebuilt MP4 matches the reviewed one in duration and caption text, checked by a test with a negative control
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Founder ruling 2026-12-09: the builder lives in packages/video as one Python package with a locked environment; shared engine, per episode scene code under `packages/video/episodes/{course}/{episode}`; course folders stay content only; docs/architecture.md gains it. Content half is the curriculum session (session 41099519); LLS-82 entry shape and LLS-83 routes come from the platform session. Episode entries wait for LLS-82 to merge.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged as PR #137 (f111c32) on the founder's "merge and push 137", 2026-12-10. packages/video (uv, Python 3.12) builds the Vectors and Matrices videos from tracked source; rebuilds match the reviewed ones (392.700 s and 435.233 s, captions equal apart from two Matrices cue times fixed from 00:06:60.000); MP4s go to media/ (ignored), captions.vtt and poster.png into each episode, and both lecture.json files carry the LLS-82 video entry. Hosted CI run 48493911957 on 50b0491: 7 of 7 jobs green; ci-local 53 of 53 earlier. Reviews: Opus to no high or medium over 6 passes plus fix checks, Grok cross model passes on the PR and on round 3. DoD 4 (learner path) waits for LLS-84, the lecture page that plays the video; DoD 8 handover is written at session close.
<!-- SECTION:FINAL_SUMMARY:END -->

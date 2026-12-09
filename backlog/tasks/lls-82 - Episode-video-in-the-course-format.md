---
id: LLS-82
title: Episode video in the course format
status: Done
assignee:
  - '@claude'
created_date: '2026-12-07T12:07:29Z'
updated_date: '2026-12-09T15:51:12Z'
labels:
  - packages
dependencies: []
priority: high
type: feature
ordinal: 95000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-37: each episode gains a video with captions. Where the file lives follows decision-38.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The episode format accepts a video entry (file or link per decision-38, captions file, poster image, duration), with schema tests and a negative control
- [x] #2 The validator checks the captions are WebVTT and the duration is positive
- [x] #3 docs/specs and docs/architecture.md state the video entry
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
Merged as PR #133 (38915fc) on 2026-12-09: lecture.json gains an optional video entry (media key outside git; captions and poster in git in the episode folder), every path segment plain lowercase ASCII, no links, exact case, real path inside the course folder, WebVTT signature check, duration above 0. Spec docs/specs/episode-video.md. Opus 3 rounds to no high or medium; Composer cross pass; ci-local 15 of 15.
<!-- SECTION:FINAL_SUMMARY:END -->

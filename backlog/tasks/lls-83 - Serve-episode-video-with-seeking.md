---
id: LLS-83
title: Serve episode video with seeking
status: Done
assignee:
  - '@claude'
created_date: '2026-12-07T12:07:32Z'
updated_date: '2026-12-09T17:18:27Z'
labels:
  - server
dependencies:
  - LLS-82
priority: high
type: feature
ordinal: 96000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-37: the browser must be able to seek in an episode video.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The server serves an episode's video with HTTP range requests (206 Partial Content) and its captions, with server tests
- [x] #2 A missing video returns 404, with a test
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
Merged as PR #135 (88d0ee9) on 2026-12-09: public routes /api/courses/{course}/episodes/{episode}/video (MP4 from MEDIA_DIR, tower-http ServeFile with Range, 206, 416), /video/captions (text/vtt) and /video/poster; nosniff everywhere; one 404 {"error":"video"} for every refusal; per request path checks (charset, exact names, no links, regular readable file, real path containment) off the async worker. Known limit: ServeFile reopens by path; deploy rule MEDIA_DIR and courses read only to the server user. Preview and compose MEDIA_DIR: LLS-99 (draft). Opus 2 rounds plus 2 narrow passes; DeepSeek cross pass; ci-local 37 of 37; demo on the 39.8 MB Matrices MP4.
<!-- SECTION:FINAL_SUMMARY:END -->

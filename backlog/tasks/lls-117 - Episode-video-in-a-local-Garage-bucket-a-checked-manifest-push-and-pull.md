---
id: LLS-117
title: 'Episode video in a local Garage bucket: a checked manifest, push and pull'
status: To Do
assignee: []
created_date: '2026-12-14T08:47:32Z'
labels:
  - video
  - tooling
dependencies: []
priority: high
type: feature
ordinal: 127000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-40: episode MP4s are kept in a local Garage bucket, the store of record, until a hosted S3 compatible store replaces it. Today each MP4 lives only in the lane that built it and reaches the main checkout's media/ by a hand copy, so removing a lane loses it.

Scope: packages/video (curriculum owned). The server is unchanged: it keeps reading MEDIA_DIR from local disk. Wiring Garage into deploy/compose.yaml is a later platform request, not this ticket.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 One command starts Garage single node on the colima-testdb Docker context, bound to 127.0.0.1 only, with its data on a named volume that survives a container restart, and creates the bucket and an access key; the key is kept outside git
- [ ] #2 packages/video/media.lock.json, tracked in git, lists every episode MP4 by course and episode with its SHA-256 and size in bytes; a test fails when an episode whose course entry has a video is missing from it
- [ ] #3 push uploads one episode MP4 and records it in the lock; pull fills a named media folder from the bucket and refuses a file whose checksum or size does not match, with a negative control that corrupts a file and sees it refused
- [ ] #4 The three MP4s (vectors, matrices, rounding) are in the bucket and the lock; pulling into an empty folder reproduces each byte for byte, checked by SHA-256
- [ ] #5 packages/video/README.md and docs/specs/episode-video.md say where episode video lives and how to push and pull it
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

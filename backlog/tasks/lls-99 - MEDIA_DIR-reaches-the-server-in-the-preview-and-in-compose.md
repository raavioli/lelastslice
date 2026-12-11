---
id: LLS-99
title: MEDIA_DIR reaches the server in the preview and in compose
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-09T10:23:37Z'
updated_date: '2026-12-11T04:35:43Z'
labels:
  - deploy
milestone: m-1
dependencies:
  - LLS-83
  - LLS-92
priority: high
ordinal: 110000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
LLS-83 serves episode video from MEDIA_DIR, default "media" resolved against the server process working folder. deploy/preview.sh starts the server with env -i and an allowlist that has no MEDIA_DIR, and the server image has no WORKDIR and mounts no media folder, so every video answers 404 in a preview and in compose. Found by the LLS-83 Opus and DeepSeek reviews, 2026-12-09.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 deploy/preview.sh passes an absolute MEDIA_DIR to the server (default the repo root media folder, overridable), stated in docs/specs/episode-pages.md, with a test
- [ ] #2 compose mounts a media folder read only and sets an absolute MEDIA_DIR; the server image never relies on its working folder for MEDIA_DIR
- [ ] #3 The deploy rule holds in compose and the image: MEDIA_DIR and the courses folder are read only to the server user and not owned by it, with a check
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

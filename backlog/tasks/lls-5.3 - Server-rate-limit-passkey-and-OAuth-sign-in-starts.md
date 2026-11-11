---
id: LLS-5.3
title: 'Server: rate limit passkey and OAuth sign in starts'
status: To Do
assignee: []
created_date: '2026-11-10 05:10'
updated_date: '2026-11-11 06:54'
labels:
  - server
dependencies: []
parent_task_id: LLS-5
priority: medium
type: bug
ordinal: 8000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Pass 1 finding: POST /api/auth/passkey/login/start (server/src/auth/passkey.rs) and the OAuth start route (server/src/auth/oauth.rs) are unauthenticated and unthrottled, and each inserts an auth_challenge row. A script that sets its own Origin and copies lls_csrf can insert about 600k rows per 10 minute purge window. Only the magic link request, sync and concept search call check_key today.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A test floods each start route and sees it refused past the limit
- [ ] #2 auth_challenge growth per client is bounded
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

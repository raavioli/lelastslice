---
id: LLS-5.16
title: 'Web: timeouts on getMe and the sync requests'
status: In Progress
assignee: []
created_date: '2026-11-11 06:51'
updated_date: '2026-11-11 15:59'
labels:
  - web
dependencies: []
parent_task_id: LLS-5
priority: medium
type: bug
ordinal: 41000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the LLS-5.4 review, pass 4, pre-existing. getMe (apps/web/src/auth/client.ts) and the sync POSTs (apps/web/src/progress/sync.ts) have no timeout. A runner run that hangs keeps current set for ever, so after the next sign in in that tab start() returns early and that account never syncs. LLS-5.4 added a timeout to logout only.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A hung getMe or sync request is aborted after a bounded wait and the runner can start again, shown by a test with a control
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
getMe, ensureCsrf and each sync POST abort after REQUEST_TIMEOUT_MS (5000 ms, the logout timeout), body reads included; a timed out run clears current so the next sign in syncs. Opus review 2026-11-11: no blocking findings; its 3 fixes (body read test, ensureCsrf bound, getMe comment) are in. Open question for a server ticket: a 500 row push on a slow database may exceed 5 s.
<!-- SECTION:NOTES:END -->

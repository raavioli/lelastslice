---
id: LLS-5.15
title: 'CI: read only token and actions pinned by commit SHA'
status: To Do
assignee: []
created_date: '2026-11-11 05:01'
updated_date: '2026-11-11 07:08'
labels:
  - security
  - tooling
dependencies:
  - LLS-18.1
  - LLS-5.1
parent_task_id: LLS-5
priority: medium
type: bug
ordinal: 39000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Triage p13 (raised to medium). ci.yml has no permissions block and every uses: names a movable tag; job code runs as root in the self hosted runner VM through the docker socket, so a moved third party tag runs there. The repo default token is already read only. Waits on LLS-18.1 and LLS-5.1, which also edit ci.yml.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 ci.yml declares top level permissions contents read
- [ ] #2 Every uses: names a 40 hex commit SHA, and a check fails a uses: pinned by tag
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
Also from the LLS-5.2 review: the ci.yml service containers publish 5432, 1025 and 8025 on every interface inside the runner VM (runner uses --network host); whether that reaches the Mac LAN depends on colima port forwarding, not verified.
<!-- SECTION:NOTES:END -->

---
id: LLS-5.8
title: 'Magic link: email lockout, login CSRF, spend in one transaction'
status: To Do
assignee: []
created_date: '2026-11-11 05:00'
updated_date: '2026-11-11 06:54'
labels:
  - security
  - server
dependencies: []
parent_task_id: LLS-5
priority: medium
type: bug
ordinal: 32000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Triage s2, s4 (raised to medium), s9. Files server/src/auth/email.rs, server/src/auth/mod.rs, apps/web/src/ConfirmPage.tsx. A stranger can no longer lock an address out of email sign in; the confirm page shows which account a link signs into before it signs anyone in; a link is spent only in the transaction that creates the session.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Tests: 5 requests for an address from one client leave a request from another client served
- [ ] #2 Tests: a verify whose session insert fails leaves the token unspent
- [ ] #3 Tests: the confirm page shows the link address before the button posts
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
Waits on backlog decision-6 (was LLS-20), the email lockout key and the login CSRF approach.
<!-- SECTION:NOTES:END -->

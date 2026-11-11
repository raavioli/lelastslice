---
id: LLS-42
title: 'OAuth: a cross site navigation can cancel a pending sign in'
status: To Do
assignee: []
created_date: '2026-11-11 19:35'
labels:
  - server
  - security
dependencies: []
priority: low
ordinal: 56000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Pre-existing, found by the LLS-5.9 review pass 4 (2026-11-12). Any third party page can send a top level navigation to /api/auth/oauth/{provider}/callback with a bogus state, or after LLS-5.9 to /api/auth/oauth/apple/finish, and the refusal clears the lls_oauth flow cookie, so a learner mid sign in with Google or Apple gets /registrar?error=oauth and must start again. Nuisance only: no account access, no session change. The callbacks are CSRF exempt by design (Apple form POST).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A test shows a cross site request without a matching flow cannot clear a pending flow cookie, or the founder accepts the nuisance and closes this with a note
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

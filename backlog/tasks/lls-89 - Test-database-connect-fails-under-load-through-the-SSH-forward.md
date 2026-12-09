---
id: LLS-89
title: Test database connect fails under load through the SSH forward
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-08T10:57:38Z'
updated_date: '2026-12-09T17:44:30Z'
labels:
  - server
  - tests
dependencies: []
priority: medium
ordinal: 101000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Measured 2026-12-08 (LLS-76 round 2 review): 1 failure in 15 concurrent runs of the auth test binaries, in TestDb::empty (server/tests/common/mod.rs, Database::connect on the admin URL) with: Conn(SqlxError(Protocol("unexpected response from SSLRequest: 0x00 ..."))). Port 55432 is an ssh port forward (to the colima testdb VM). Serial runs: 0 in 20. Inference: the forward mishandles the Postgres SSL request when many connections open at once. It hits whichever test connects at that moment, so it looks like a random test flake (same class as LLS-32).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The failure is reproduced on demand (a loop of concurrent test binaries) and its cause measured, not inferred
- [ ] #2 The fix (sslmode=disable for the local test URL, a bounded connect retry in TestDb::empty, or a database not behind ssh) makes 50 concurrent runs pass with no connect failure
- [ ] #3 ci-local and the CI runner use the same fix, with a test that fails if it is removed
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

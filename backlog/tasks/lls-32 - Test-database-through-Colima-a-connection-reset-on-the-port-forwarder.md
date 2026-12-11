---
id: LLS-32
title: 'Test database through Colima: a connection reset on the port forwarder'
status: Done
assignee: []
created_date: '2026-11-11T08:47:00Z'
updated_date: '2026-12-11T04:05:09Z'
labels:
  - tooling
dependencies: []
priority: medium
type: bug
ordinal: 47000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Seen once on 2026-11-11 in ci-local on LLS-5.4 (no server code changed): server/tests/concepts_index.rs the_search_column_is_filled_from_title_and_body panicked at server/tests/common/mod.rs:55 with Conn(SqlxError(Protocol("unexpected response from SSLRequest: 0x00"))). The test database lls-testdb runs in the Colima profile testdb, reached on 127.0.0.1:55432 through the lima ssh port forwarder; the rerun passed 20 of 20. Likely the forwarder under load during a parallel e2e and image build. Reproduce it, then fix at the cause, for example a direct port forward instead of ssh, sslmode=disable in the test URL, or a connection retry in the harness.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Reproduced on demand, or shown by a loop of N runs not to recur, with the cause named
- [ ] #2 Fixed at the cause, and a loop of the database tests under load passes every time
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
Closed 2026-12-10 with LLS-89: the same error, measured there as a connection the Mac side port forward closes before Postgres answers, under load; TestDb retries it, bounded.
<!-- SECTION:NOTES:END -->

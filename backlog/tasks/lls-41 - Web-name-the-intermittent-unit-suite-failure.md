---
id: LLS-41
title: 'Web: name the intermittent unit suite failure'
status: Done
assignee: []
created_date: '2026-11-11T19:15:00Z'
updated_date: '2026-12-23T05:54:06Z'
labels:
  - web
  - test
dependencies: []
priority: medium
ordinal: 55000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Seen 2026-11-11 and 2026-11-12 during LLS-24: the full apps/web vitest suite failed with exactly 1 failed test (1379 passed) on 2 of about 35 full runs, both times the first run of a check, never on a rerun. Neither run kept enough output to name the test; the saved partial output does not name the LLS-24 flight test, which does not rule it out. 12 deliberate reruns (8 with the vite cache cleared, 4 warm) at load averages of 27 to 83 all passed, so a cold cache is not the cause. Slowest tests with the least margin (measured): windows/content.test.tsx Roadmap tests at 2.1 to 9.0 s with no per test timeout; one reviewer saw content.test.tsx "on an explicit sign out ..." time out once in a partial run and pass alone; places.layout.test.ts bounded work at 10 to 27 s of 120 s; places.iso.test.tsx Tab key at 4 to 12 s of 60 s.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The failing test is named from a captured failure, with its error and duration
- [ ] #2 A cause level fix, not a raised timeout, and a repeat loop under load passes every time with N recorded
- [ ] #3 The suite keeps a failure record on every run (for example a JSON reporter in ci-local) so a one off failure is never unnamed again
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
Named 2026-11-12 00:49 IST by a ci-local count rerun in the LLS-24 lane (load about 30): apps/web/src/windows/content.test.tsx, "recording progress in the Roadmap window > signed in: the mark is pushed to the server with the CSRF header and the account is adopted", AssertionError expected false to be true at content.test.tsx:235, the vi.waitFor on sent.some(c => c.url starting /api/syn...), test duration 11374 ms; the rerun passed. content.test.tsx does not reference IsoCampus (rg, measured). Start with this test: why the sync POST takes over the waitFor bound under load.

Board triage 2026-12-23, founder approved (curriculum session lelastslice-da; evidence in scratch/content-session/board-triage/triage-2026-12-23.md): closed as merged into LLS-168, the same content.test.tsx timeouts under load; its AC3 (a failure record on every run) carries over.
<!-- SECTION:NOTES:END -->

---
id: LLS-50
title: 'Web: notesStore.test.ts times out under CPU load'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-16T14:47:00Z'
updated_date: '2026-12-19T10:35:36Z'
labels:
  - web
dependencies: []
priority: medium
ordinal: 63000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
apps/web/src/notesStore.test.ts, the test "the store result, as the learner sees it, is the same for both groupings of three copies", timed out at 5000 ms in a full pnpm test run on 2026-11-16 while other lanes ran CI; alone it passed 58 of 58. It is a 1000 iteration loop under 59 parallel workers.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The test passes under the same parallel load (or its timeout is justified by a measured run time), and the change states what it measured
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Measured 2026-12-19 on vitest 5.0.5 (apps/web), load average 11 to 19. Full parallel run: "same for both groupings of three copies" took 5176 ms and failed on the 5000 ms default; "is commutative, associative and idempotent over 1000 generated cases" took 2587 ms. Run file by file, one at a time (--no-file-parallelism): 967 ms and 612 ms.

Fix: both 1000 case loops in apps/web/src/notesStore.test.ts take an explicit per test timeout, PROPERTY_TIMEOUT = 15_000 ms (about 6 times the worst loaded time seen, 31 times the alone time). The iteration counts are unchanged. Nothing global changed. A per test timeout also overrides a lower --testTimeout.

Reproduction: `vitest run src/notesStore.test.ts --testTimeout=500` failed both tests with "Test timed out in 500ms" (2 failed, 81 passed); with the explicit timeout the same command passes 83 of 83; with the timeout arguments removed it fails the same two again; restored, 83 of 83.

Class sweep: other tests over 1000 ms alone are all in files that already take campusTestBudget() (15 s) or carry an explicit timeout (progress/signOutWiring.test.tsx 20 s, iso/places.iso.test.tsx 60 s). The remaining seeded loop tests (notesStore 300 case, wipe, check) run under 400 ms alone. Watch item, not changed: notes-sync/sync.test.ts "a first upload of 2000 notes" took 2741 ms in the parallel run (480 ms alone).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged as PR #172 (b4cd2a4) on the founder word, 2026-12-19. The two 1000 case loops in apps/web/src/notesStore.test.ts get a 15 s per test limit (measured 0.6 to 1.0 s alone, up to 5.8 s loaded); every other test keeps the 5 s default. Reproduced with --testTimeout=500 (2 failed), fixed (83 passed), control (2 failed). ci-local 17 of 17 in scope at load 10 to 12; hosted CI 7 of 7 at 59ec4d1. Grok 4.7 High: 0 high, 0 medium, 2 low, both fixed. DoD 4 not applicable (a test file only, nothing a learner sees); DoD 6 and 7 not applicable (no course content, no doc asserts this behaviour). Lane and branch removed.
<!-- SECTION:FINAL_SUMMARY:END -->

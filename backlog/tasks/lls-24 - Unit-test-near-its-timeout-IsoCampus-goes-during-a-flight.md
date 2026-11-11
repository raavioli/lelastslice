---
id: LLS-24
title: 'Unit test near its timeout: IsoCampus goes during a flight'
status: In Progress
assignee:
  - '@claude'
created_date: '2026-11-11 06:52'
updated_date: '2026-11-11 19:38'
labels:
  - tooling
dependencies: []
priority: medium
type: bug
ordinal: 43000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the LLS-19 review, pass 2: apps/web/src/iso/IsoCampus.test.tsx "goes during a flight and stays away until it lands" ran 4.9 to 5.8 s against the vitest 5 s default timeout, the same class of risk as flake A on a loaded runner. Not caused by LLS-19.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The test runs well inside its budget, by a cause level fix such as fake timers for the flight, not a raised timeout
- [x] #2 A repeat loop under load passes every time, with N recorded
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
The flight test fakes requestAnimationFrame, cancelAnimationFrame and performance (flightClock), lands by MAX_FLIGHT_MS plus one frame, checks mid flight at MIN_FLIGHT_MS / 2, and guards that exactly one fake frame is pending. MIN_FLIGHT_MS and MAX_FLIGHT_MS are now exported from IsoCampus.tsx, values unchanged. Measured: about 3.0 s before, about 0.7 s after; 30 of 30 runs under 10 busy cores, median 915 ms, max 1217 ms. The ticket premise was stale: the file already set a 15 s budget. Two Opus reviews, the second found nothing new; ci-local 31 of 31. The intermittent full suite failure seen during this work is LLS-41, in content.test.tsx, not this test.
<!-- SECTION:NOTES:END -->

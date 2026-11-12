---
id: LLS-5.12
title: 'Campus: cancel a flight on unmount, cap the perf arrays'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-11 05:01'
updated_date: '2026-11-12 05:44'
labels:
  - web
dependencies: []
parent_task_id: LLS-5
priority: low
type: bug
ordinal: 36000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Triage w8, w9. File apps/web/src/iso/IsoCampus.tsx. Leaving the campus mid flight (to /demo or an unknown path) cancels the animation so it cannot navigate afterwards; the screenshot timing arrays stop growing without bound.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Unmounting IsoCampus during a flight to a target with a visit gives no onVisit call afterwards
- [x] #2 After many flights, buildMs and frames hold no more than a fixed cap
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
Landed in PR #89 (2026-11-12). Unmount cancels the flight; Back or Forward mid flight to a visit target stops it without opening the page (founder rule), links and window keys do not; the three window.__iso arrays keep 100 samples; four Opus reviews.
<!-- SECTION:NOTES:END -->

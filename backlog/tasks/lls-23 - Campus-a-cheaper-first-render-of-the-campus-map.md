---
id: LLS-23
title: 'Campus: a cheaper first render of the campus map'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-11T06:52:00Z'
updated_date: '2026-12-10T09:11:25Z'
labels:
  - perf
  - web
dependencies: []
priority: medium
type: task
ordinal: 42000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The cause of LLS-19 flake A. The campus map first commit renders about 5,900 SVG nodes, 6 to 8 per course building, and measured 670 ms to visible at 1x CPU and 4230 ms at 8x on the dev build (852 ms against 396 ms on preview). LLS-19 moved e2e to the production build, which doubles the headroom but does not remove the CPU bound render; a spike of about 12x on the runner would still miss the 5 s budget. Make the first render cheaper, for example fewer nodes or deferring offscreen detail.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Time to the map visible on the production build measured before and after under a fixed CPU throttle, with the throttle reproduction spec (E2E_SLOW=1)
- [ ] #2 No visual change a learner would notice, checked against the existing figure and campus tests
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
Absorbed into LLS-45 (campus on pizza shaped islands), founder ruling 2026-11-12 in session 92616494: the islands on water replace the tree field, and this ticket's node ceiling is an LLS-45 acceptance criterion. Close this ticket when LLS-45 lands with that test.

Closed 2026-12-10 by the platform session (board cleanup): LLS-45 is Done and its AC4 node ceiling is guarded by apps/web/e2e/render-budget.spec.ts, which names this ticket.
<!-- SECTION:NOTES:END -->

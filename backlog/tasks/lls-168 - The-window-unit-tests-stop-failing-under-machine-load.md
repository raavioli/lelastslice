---
id: LLS-168
title: The window unit tests stop failing under machine load
status: To Do
assignee: []
created_date: '2026-12-22T11:53:12Z'
updated_date: '2026-12-23T05:54:06Z'
labels:
  - web
dependencies: []
priority: medium
ordinal: 176000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Measured by the platform session on 2026-12-22, at machine load averages of 84 to 123 on 10 cores. The full web unit suite (pnpm test in apps/web) on clean main failed in 1 of 8 runs. Across two lanes, these tests failed with timeouts under load and passed when run alone: src/windows/content.test.tsx (the explicit sign out push, the whiteboard moves on to the next lesson, the desk opens Notes, the Roadmap lists every season, the marks when signed in); src/windows/plannedSeason.test.tsx (presses exactly one season, both cases, and leaves the classroom alone when the pressed season is clicked); src/iso/names.edge.world.test.ts (the 21 by 21 grid of cameras at 1280 by 800). The whiteboard test took 9.3 s on main in one verbose run, and it fails by a findBy timing out. Find why each is slow or timing sensitive and fix the cause (a heavy render, a real timer, an unawaited effect, a grid that should be sampled), not the timeout. Local runs under load fail them, and that costs every session reruns; whether hosted CI has hit them is not yet checked. Proposed by the platform session 2026-12-22.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Each named test is fixed at its cause, and none has its timeout raised or is skipped
- [ ] #2 Ten consecutive full web unit runs pass while the machine is loaded (a load average above the core count, recorded per run)
- [ ] #3 A note in the test docs names the cause found for each, so the next slow test is caught early
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Board triage 2026-12-23, founder approved (curriculum session lelastslice-da; evidence in scratch/content-session/board-triage/triage-2026-12-23.md): absorbs LLS-41 (closed as merged here); carry over its AC3: a failure record on every run.
<!-- SECTION:NOTES:END -->

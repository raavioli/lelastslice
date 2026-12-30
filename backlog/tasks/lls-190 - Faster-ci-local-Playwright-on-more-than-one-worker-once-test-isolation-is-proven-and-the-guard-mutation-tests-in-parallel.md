---
id: LLS-190
title: >-
  Faster ci-local: Playwright on more than one worker once test isolation is
  proven, and the guard mutation tests in parallel
status: To Do
assignee: []
created_date: '2026-12-30T10:48:13Z'
labels:
  - tooling
  - ci
  - e2e
dependencies: []
ordinal: 213000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Measured on the Zephyrus on 2026-12-30, ci-local on lane LLS-186.6 (all groups in scope, 60 steps by step 60): the Playwright step took 13.4 min (639 tests, 616 passed, on 1 worker, set by workers: 1 in apps/web/playwright.config.ts with no reason written there), the guard mutation step (guard-tests, 23 guards mutated one at a time) took 5.2 min, and the next longest step 5.4 min; the load average stayed near 3 on 16 cores, so the run is bound by its serial steps, not the machine. Find out why Playwright runs one worker (shared database state, the single vite preview port, or the CPU bound campus render of LLS-19), prove isolation before raising it, and run the guard mutations in parallel. Expected saving, an inference: up to about 10 min and about 4 min per full run.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The reason for workers: 1 is found and written in the config, with the test or measurement that shows it
- [ ] #2 Playwright runs on more than one worker locally and on the self hosted runner, or the ticket records the measured reason it cannot, and the e2e suite passes 20 consecutive runs at the new setting
- [ ] #3 The guard mutation step runs its guards in parallel, keeps its report order stable, and a deliberately broken guard still fails the step (negative control)
- [ ] #4 The ci-local step times before and after are measured on the same machine and written on the ticket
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

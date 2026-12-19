---
id: LLS-153
title: CI and ci-local run shellcheck at one pinned version
status: To Do
assignee: []
created_date: '2026-12-19T17:01:53Z'
labels:
  - tooling
  - ci
dependencies: []
priority: medium
ordinal: 161000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
2026-12-19: secret-check.sh passed shellcheck 0.12.0 on the Mac and failed the hosted runner's preinstalled 0.9.0 (PR #171). Reproducing a hosted failure in a container of the runner's tool version is written up as a practice on 2026-12-09, 2026-12-18 and 2026-12-19. Pin the shellcheck version in ci.yml under the existing pin check, and have ci-local run the same version (a pinned container on colima-testdb), so local and hosted agree.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 ci.yml installs or runs one pinned shellcheck version, and pin-check refuses an unpinned one
- [ ] #2 ci-local runs shellcheck at that same version through colima-testdb, and refuses to run with a different local version instead of passing silently
- [ ] #3 A negative control: a script with an SC2015 note fails both ci-local and hosted CI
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

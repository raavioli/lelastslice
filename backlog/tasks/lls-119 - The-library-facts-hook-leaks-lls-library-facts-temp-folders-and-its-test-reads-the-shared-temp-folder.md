---
id: LLS-119
title: >-
  The library facts hook leaks lls-library-facts temp folders, and its test
  reads the shared temp folder
status: To Do
assignee: []
created_date: '2026-12-14T11:21:38Z'
labels:
  - tooling
dependencies: []
priority: medium
ordinal: 129000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Measured 2026-12-14: two folders $TMPDIR/lls-library-facts-SYBApm and -rlvMCq (266 and 279 entries, left at 15:20 by real runs of .claude/hooks/subagent-stop/library-facts.mjs) made library-facts.test.sh fail its check "no temporary folder of the hook is left behind" on this machine, on main and in every lane, and so guard-tests.sh too. Hosted CI passes because its machine is fresh. Two defects: the hook does not remove its temp folder on every exit path, and the test checks the machine wide temp folder instead of its own.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The hook removes its temp folder on every exit path, including an error and a kill, held by a test that fails first
- [ ] #2 The test checks only temp folders its own runs created (for example by giving the hook a TMPDIR of its own), so a leftover from another run cannot fail it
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

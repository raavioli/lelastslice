---
id: LLS-34
title: Check that every guard script ships its own test
status: Done
assignee: []
created_date: '2026-11-11 13:44'
updated_date: '2026-11-11 14:23'
labels:
  - tooling
dependencies: []
priority: medium
type: chore
ordinal: 49000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Every guard in this repo has a test today: .githooks/hooks.test.sh covers pre-push, reference-transaction and arm.sh, and .claude/hooks/md-commit-gate.test.sh covers md-commit-gate.sh; ci.yml and ci-local run both. Nothing stops the next guard from landing without one. The learning log holds 37 dead control entries across the founder repos, where a check was trusted before it was ever shown able to fail. This ticket adds a check that refuses a guard script with no test that drives it to both a refusal and a pass. It is the lelastslice part of the guards handover, item 4 (selftest rule); the claude-config and isogridz wiki parts live in claude-config memory, handover-2026-11-11-guards.md.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A check lists every guard script under .githooks and .claude/hooks and fails, naming the script, when one has no test that runs it
- [x] #2 Each listed test shows at least one refused case and one allowed case for its guard
- [x] #3 The check runs in ci.yml and in the ci-local skill
- [x] #4 Negative control: a planted guard with no test makes the check fail; with the plant removed it passes
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Review fix: the first version counted a guard as tested when any test file in its folder named it, so deleting .githooks/pre-commit.test.sh still passed while hooks.test.sh mentioned pre-commit. Each guard now declares its own test in its header (a Test line naming a .test.sh file), and the check requires that file to exist, name the guard and hold both kinds of case. No pooling across files.
<!-- SECTION:NOTES:END -->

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

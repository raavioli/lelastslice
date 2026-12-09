---
id: LLS-91
title: Missing negative controls and empty lint runs fail instead of passing
status: Done
assignee:
  - '@claude'
created_date: '2026-12-08T11:40:44Z'
updated_date: '2026-12-09T17:19:47Z'
labels:
  - tooling
dependencies: []
priority: high
ordinal: 103000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the 2026-12-08 learning log review (founder approved): 11 mistakes are dead or missing controls, including a lint run that linted nothing read as clean. guard-tests.sh today only lists .github/scripts files with no Test: header (board-check.mjs is still outside it).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 guard-tests.sh fails on any .github/scripts file that does not declare a test, unless it is on an allowlist file that gives a reason per entry; the allowlist starts empty or with reasons
- [x] #2 board-check.mjs is opted in with its unknown shape cases, or allowlisted with a stated reason
- [x] #3 The markdownlint steps in ci.yml, ci-local and .githooks/pre-commit fail when the linter reports Linting: 0 files for a non empty file list
- [x] #4 Each rule has a test and a negative control; the ci-local drift test passes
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged as PR #134 (0b58a9a) on 2026-12-09: .github/scripts/lint-markdown.sh, shared by CI, ci-local and pre-commit, fails a non empty file list that reports Linting: 0 files or no Linting line (exit 3) and passes any other linter status through (2 = unparseable config, shown to the committer); every step runs with pipefail; ci-local warns about a missing or stale armed wrapper; guard-tests requires every guard to ship a test; board-check fails loudly on an unreadable config; CLAUDE.md Writing section states the rule (founder approved by merge). Opus 4 rounds plus a narrow pass; Composer cross pass; ci-local 53 of 53.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: LLS-25
title: 'Board check: refuse tickets that are not code'
status: Done
assignee: []
created_date: '2026-11-11 06:55'
updated_date: '2026-11-11 14:36'
labels:
  - tooling
dependencies: []
priority: high
type: feature
ordinal: 40000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Since 2026-11-11 the board holds code tickets only (doc-1): changes to files that have a test, in web, server, deploy, packages or tooling. Founder decisions are backlog decision records, reviews and process are not tickets. Make board-check.mjs enforce the shape so drift fails the check instead of waiting for a human to notice.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 board-check.mjs fails when an open non epic ticket has no area label from web, server, deploy, packages, tooling
- [x] #2 board-check.mjs fails when an open ticket carries the founder, decision or review label
- [x] #3 Negative control: a planted bad ticket makes the check fail; removed, the check passes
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
2026-11-11: rules added to .github/scripts/board-check.mjs; tests in board-check.test.sh. No open ticket needed relabelling (all 43 pass).
<!-- SECTION:NOTES:END -->

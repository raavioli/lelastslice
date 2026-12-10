---
id: LLS-13
title: 'Board init: this repo gets its own board, modelled on the isogridz board'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-10T05:19:00Z'
updated_date: '2026-12-10T09:19:50Z'
labels:
  - tooling
dependencies: []
documentation:
  - backlog/docs/doc-3 - As-is-the-isogridz-board-system-measured-2026-11-10.md
priority: high
type: chore
ordinal: 20000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder request 2026-11-10: a backlog board in this repo, sharing progress so far and pending items, designed from the isogridz board as it stands. The isogridz wiki board is for wiki work only (ruling 2026-11-07). The as is report is doc-3; the rules are doc-1; progress is doc-2. Board PRs that change only backlog/ files are merged by Claude on green CI (founder ruling 2026-11-10). Founder 2026-11-10: lint and test the board on every merge.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 backlog/config.yml, doc-1 rules, doc-2 progress, doc-3 as is report and tickets for every pending item are on main
- [ ] #2 AGENTS.md carries the Backlog.md guidelines block and this repo process gates, hand written, never by backlog init
- [ ] #3 CLAUDE.md has a Board process section pointing at backlog/ and doc-1, approved by the founder
- [ ] #4 A success ledger doc gets one row per closed ticket: pull request, landing commit, review rounds, verdict
- [x] #5 The guard on main is LLS-7 and lands before Claude merges any board PR unasked
- [x] #6 CI lints every board file and runs the board check on every pull request and every push to main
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
Closed 2026-12-10, founder ruling: AC 1, 5 and 6 met (board files on main, the main guard LLS-7, the CI board check). AC 2 (AGENTS.md), AC 3 (a Board process section in CLAUDE.md) and AC 4 (a success ledger doc) are dropped.
<!-- SECTION:NOTES:END -->

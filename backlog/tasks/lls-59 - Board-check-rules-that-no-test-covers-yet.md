---
id: LLS-59
title: Board check rules that no test covers yet
status: To Do
assignee: []
created_date: '2026-11-27T14:39:20Z'
updated_date: '2026-11-27T18:04:24Z'
labels:
  - tooling
dependencies: []
priority: low
type: chore
ordinal: 72000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Listed in LLS-48's notes as out of scope there: rules in .github/scripts/board-check.mjs with no case that fails when the rule is removed or narrowed. Ids under backlog/archive/tasks and backlog/completed counting as on the board; dependency and parent checks applying to Done tickets; the founder, decision and review label ban applying to epics; the scope of the markdownlint run; the check that config lists statuses. Added 2026-11-27 from the Cursor review of LLS-60: ids under backlog/drafts not counting as on the board, so a dependency or parent that names a draft fails (the CLI writes both: task create --dep on a draft id, and task demote of a parent).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Each listed rule has a case in board-check.test.sh that fails when the rule is removed, shown by a mutation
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

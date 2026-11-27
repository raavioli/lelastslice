---
id: LLS-56
title: Update Backlog.md from 1.50.1 to 1.57.4
status: Done
assignee: []
created_date: '2026-11-27T03:41:00Z'
updated_date: '2026-11-27T14:38:25Z'
labels:
  - tooling
dependencies: []
type: chore
ordinal: 69000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Read the Backlog.md changes from 1.50.1 to 1.57.4, prove board-check.mjs and its test pass against 1.57.4, then move every 1.50.1 pin. Founder approval 2026-11-26. Adding backlog changes to the browser test scope is not approved.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 board-check.mjs and board-check.test.sh pass with 1.57.4 first on PATH, before any pin moves
- [ ] #2 Negative control: board-check.test.sh run against 1.57.4 still fails each seeded board fault (its own cases), and no 1.50.1 pin remains outside history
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
Changes 1.50.1 to 1.57.4, read from the GitHub release notes (gh release view vX -R MrLesk/Backlog.md, v1.51.0 to v1.57.4; the npm package carries no changelog). Could affect us: (1) 1.54.0 removes task complete; cleanup now archives to archive/tasks instead of completed (old completed files stay readable; backlog doctor previews the move, doctor --fix applies it). board-check.mjs already reads both completed and archive/tasks for ids. cleanup needs an interactive terminal. (2) 1.54.0 default task order is ordinal, priority, id; pagination picks tasks before grouping; board-check.mjs reads task list --json and task view --json, which kept the tasks and task fields it uses. (3) 1.54.0 rejects malformed dependency values on edit. (4) 1.54.0 adds decision edit with the -s option, so doc-1 rule 8 no longer needs a hand edit; rule 10 now names archive/tasks. (5) 1.55.0 preserves unknown YAML front matter on edit and writes new timestamps with explicit UTC; 1.56.0 writes created and updated as UTC to the second (2026-11-21T09:30:45Z) when a record with a standard --- header is edited, and a task file is renamed when its title is edited (id and links kept); scripts storing a path must update it. (6) 1.56.0 Markdown metadata must be YAML between two --- lines. (7) 1.51.0 rejects self dependencies and cycles on create and edit; backlog doctor now reports self-referential dependencies and cycles too (its message reads: No duplicate IDs, self-referential dependencies, or dependency cycles found.). (8) 1.51.0 backlog init reserves the draft, document and decision prefixes. (9) 1.57.0 to 1.57.4: browser export, mobile browser, custom hostname fix, record id lock; none touch our files. Measured 2026-11-27 with 1.57.4 installed at /tmp/backlog157: node .github/scripts/board-check.mjs exit 0 (65 tickets), bash .github/scripts/board-check.test.sh exit 0 (all passed), backlog doctor exit 0 with no file changed. The machine install at /opt/homebrew/bin/backlog is still 1.50.1: upgrade it before ci-local, which checks the pinned version. Not done, not approved: adding backlog changes to the browser test scope.
<!-- SECTION:NOTES:END -->

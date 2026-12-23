---
id: LLS-18.2
title: Merge train script, and doc-1 rule 3 rewritten for it
status: To Do
assignee: []
created_date: '2026-11-10T18:25:00Z'
updated_date: '2026-12-23T05:54:05Z'
labels:
  - tooling
dependencies:
  - LLS-18.1
  - LLS-19
parent_task_id: LLS-18
priority: high
type: feature
ordinal: 28000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
"merge and push" adds an approved PR to the train; "send the train" builds a train branch named for the date from main, merges each PR in approval order, starts ci.yml once on the self hosted runner (since decision-39 and LLS-95, 2026-12-09: the GitHub hosted ubuntu-24.04-arm runner; the self hosted runner is retired), and lands it as one PR pinned with --match-head-commit; on red, find the breaking PR, drop it, rerun. Settles whether GitHub marks each PR merged when its commits land through the train. doc-1 rule 3 and the merge flow are rewritten; the founder sees doc-1 before it is committed.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A train script, test first with controls: build, one CI run, pinned landing, and dropping a breaking PR
- [ ] #2 Whether GitHub marks each PR merged through the train is measured on a real PR and recorded
- [ ] #3 doc-1 rule 3 and the merge flow describe the train, approved by the founder
- [ ] #4 The trigger check of ci-local.test.sh also runs in the pre-push hook, so an automatic trigger cannot reach GitHub
- [ ] #5 doc-1 (What enforces these today, the board job sentence; rule 3) and backlog/config.yml definition_of_done item 5 no longer say green CI, shown to the founder before commit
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
Board triage 2026-12-23, founder approved (curriculum session lelastslice-da; evidence in scratch/content-session/board-triage/triage-2026-12-23.md): absorbs LLS-18 (closed as merged here).
<!-- SECTION:NOTES:END -->

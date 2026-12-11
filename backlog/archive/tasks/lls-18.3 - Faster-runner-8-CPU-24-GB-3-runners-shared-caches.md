---
id: LLS-18.3
title: 'Faster runner: 8 CPU, 24 GB, 3 runners, shared caches'
status: To Do
assignee: []
created_date: '2026-11-10T18:25:00Z'
updated_date: '2026-12-10T09:19:50Z'
labels:
  - tooling
dependencies:
  - LLS-18.1
parent_task_id: LLS-18
priority: high
type: feature
ordinal: 29000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
ci VM 8 CPU and 24 GB (the Mac has 10 CPU, 64 GB), 3 parallel runners, shared cargo and pnpm cache volumes (founder approved after LLS-17 went green). Needs the runner idle: the VM restart must not kill a running job. LLS-17 measured 62 minutes for one serial run.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 runner.sh brings up 3 runners on the larger VM with shared cache volumes, test first
- [ ] #2 One full run on the faster runner, wall time measured against LLS-17s 62 minutes, started only on the founder go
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
Dropped 2026-12-10, founder ruling: CI runs only on GitHub hosted runners (decision-39, LLS-95); the Mac VM runner this ticket would have grown is retired. Archived, not done.
<!-- SECTION:NOTES:END -->

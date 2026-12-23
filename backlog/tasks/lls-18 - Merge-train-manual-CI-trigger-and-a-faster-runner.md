---
id: LLS-18
title: Merge train, manual CI trigger and a faster runner
status: Done
assignee:
  - '@claude'
created_date: '2026-11-10T17:31:00Z'
updated_date: '2026-12-23T05:54:05Z'
labels:
  - tooling
dependencies: []
priority: high
type: feature
ordinal: 25000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder decisions 2026-11-10: (1) merge train: "merge and push" adds an approved PR to the train; "send the train" builds a train branch named for the date from main, merges each PR in approval order, runs ci.yml once on the self hosted runner (since decision-39 and LLS-95, 2026-12-09: the GitHub hosted ubuntu-24.04-arm runner; the self hosted runner is retired), and lands it as one PR pinned with --match-head-commit; on red, find the breaking PR, drop it, rerun. (2) ci.yml runs only when started (manual trigger); no runs on PR pushes or on main after a merge; ci-local covers in-progress work. (3) Speed up, approved after LLS-17 went green: ci VM 8 CPU and 24 GB (the Mac has 10 CPU, 64 GB), 3 parallel runners, shared cargo and pnpm cache volumes; LLS-17 measured 62 minutes for one serial run, much of it downloads at about 0.4 MB/s. doc-1 rule 3 and the "merge and push" flow are rewritten for the train (founder approves doc-1 edits). Unverified: whether GitHub marks each PR merged when its commits land through the train.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A train script, test first with controls: build, one CI run, pinned landing, and dropping a breaking PR
- [ ] #2 ci.yml triggers only when started, and the ci-local drift test still passes
- [ ] #3 One full run on the faster runner, wall time measured against LLS-17s 62 minutes
- [ ] #4 doc-1 rule 3 and the merge flow describe the train, approved by the founder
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
2026-12-10 board cleanup: back to To Do. LLS-18.1 is Done; LLS-18.2 and LLS-18.3 are To Do and no lane holds them.

2026-12-10 founder ruling: LLS-18.3 (faster Mac runner) dropped and archived; the merge train LLS-18.2 stays, on the GitHub hosted runner.

Board triage 2026-12-23, founder approved (curriculum session lelastslice-da; evidence in scratch/content-session/board-triage/triage-2026-12-23.md): closed as merged into LLS-18.2, which carries the merge train; LLS-18 ACs 1, 2 and 4 repeat it.
<!-- SECTION:NOTES:END -->

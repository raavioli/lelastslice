---
id: LLS-5.10
title: 'Sync: keep a device platform and label, bound the limiter sweep'
status: To Do
assignee: []
created_date: '2026-11-11 05:00'
updated_date: '2026-11-11 06:54'
labels:
  - server
dependencies: []
parent_task_id: LLS-5
priority: low
type: bug
ordinal: 34000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Triage s6, s7. File server/src/sync.rs. A push that leaves out platform or label keeps the stored values; the per request sweep can no longer run on every request once more than 10,000 keys are live. Land before LLS-4, which plans to merge the sweep loops.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A push without platform and label leaves a device registered as ios with its label unchanged
- [ ] #2 With more than 10,000 live keys, at most one sweep runs per interval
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

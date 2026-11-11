---
id: LLS-18.1
title: 'Manual CI trigger: ci.yml runs only when started'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-10 18:25'
updated_date: '2026-11-11 06:51'
labels:
  - tooling
dependencies: []
parent_task_id: LLS-18
priority: high
type: feature
ordinal: 27000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
ci.yml gets workflow_dispatch and loses its push and pull_request triggers, so no run starts on a PR push or on main after a merge (founder 2026-11-10). After it lands the workflow is enabled again, which is safe because it then runs only when started.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 ci.yml has workflow_dispatch as its only trigger, checked by a test with a negative control
- [x] #2 The ci-local drift test still passes
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as PR #60, merge commit 316fd83 (2026-11-11). ci.yml has workflow_dispatch as its only trigger. .claude/skills/ci-local/ci-local.test.sh refuses any git tracked workflow file with another trigger (any case, dot files, symlinks, NUL separated names, yq parse failure counted as bad), each control proving its edit applied; threat model in its header. lls-ticket SKILL.md section 9 gives the merge rules for manual CI: exit 0 of the ci-local skill is the only merge result, exit 2 fix the environment, exit 1 new code back through review and the founder, image path PRs prove the images build by a local Colima build or a started run. The ci workflow stays disabled_manually until LLS-18.2 rewrites doc-1 rule 3. Opus review, seven passes, the seventh found nothing new; ci-local 19 of 19 on the final tree. Not applicable: DoD 4 (no app change) and 6 (no course content). DoD 8 closes with the session handover.
<!-- SECTION:FINAL_SUMMARY:END -->

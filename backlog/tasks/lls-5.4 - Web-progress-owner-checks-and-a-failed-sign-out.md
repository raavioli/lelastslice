---
id: LLS-5.4
title: 'Web: progress owner checks and a failed sign out'
status: In Progress
assignee:
  - '@claude'
created_date: '2026-11-10 05:10'
updated_date: '2026-11-11 05:01'
labels:
  - web
  - review
dependencies: []
parent_task_id: LLS-5
priority: medium
type: bug
ordinal: 9000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Pass 1 findings in apps/web/src/progress and auth. (1) store.ts mark() writes a pending row without the owner check that confirmPushed and applyPull make, so a tab left open across an account switch in another tab can push a mark to the wrong account (PLAUSIBLE). (2) When logout() fails, the sign out hook has already cleared rows and owner while auth stays signed in, so every Mark button is disabled until the next sync trigger (CONFIRMED). (3) Signed out with the owner still set, marks attach to the old owner and are wiped if another account signs in; the spec says such work is claimed by the next sign in. (4) store.applyRemote and applyBatch are test only and skip the owner check, so their tests cover a path production never takes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A failing test reproduces each of findings 1 to 3 before its fix
- [ ] #2 Tests exercise applyPull, the production path, instead of the test only helpers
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
Plan approved 2026-11-11 (F1 mark owner check, F2 clear only after logout succeeds, F4 remove applyBatch and applyRemote). Folded from the LLS-5.6 triage: w11, sync.ts loops on body.more and stores lastSeq with no progress check; w12, refresh() in AuthContext sets state with no changes guard, so a late /api/me answer after sign out shows signed in. F3, marks made while signed out, waits on LLS-21, the founder decision.
<!-- SECTION:NOTES:END -->

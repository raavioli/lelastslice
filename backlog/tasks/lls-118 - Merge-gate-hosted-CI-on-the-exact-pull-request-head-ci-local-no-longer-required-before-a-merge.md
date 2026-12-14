---
id: LLS-118
title: >-
  Merge gate: hosted CI on the exact pull request head, ci-local no longer
  required before a merge
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T09:46:34Z'
updated_date: '2026-12-14T11:49:07Z'
labels:
  - tooling
dependencies: []
priority: high
ordinal: 128000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-41 (founder 2026-12-14). lls-ticket section 9 still requires a ci-local exit 0 at the pinned head before a merge, and the default Definition of Done item 3 requires ci-local; both move to the hosted run on the exact head as the gate, with ci-local kept for costly to fail runs before a push.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 lls-ticket section 9 step 1 makes a green hosted run on the exact pull request head the merge gate, pinned with --match-head-commit, says what to do with a failed job, and no longer requires ci-local before a merge
- [x] #2 backlog/config.yml Definition of Done item 3 states the hosted run on the exact head and keeps ci-local only for costly runs before a push
- [x] #3 Every other statement of the old gate in skills, agents, workflows and docs is changed, found by a search shown in the PR
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
PR #150 (merge 4906f27, 2026-12-14), the first merge under its own new section 9: hosted run 49276756787 on head aeb2ff8, status completed, conclusion success, 7 of 7 jobs. lls-ticket sections 6 and 9, the ci-local skill, Definition of Done item 3, decision-41 (with the founder clarification of a costly push), doc-1 and docs/m1-plan.md. ci-local 58 of 58 before the first push (2 steps rerun after two leaked hook temp folders were removed; LLS-119). Review: Opus passes until none high or medium, a Composer cross model pass, lows fixed once. DoD 1 and 4 not applicable: process text, no code or learner path.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: LLS-147
title: >-
  Refuse git branch -D on a branch already merged into origin/main, and assert
  the push before a lane is cleaned up
status: To Do
assignee: []
created_date: '2026-12-19T09:06:17Z'
updated_date: '2026-12-19T17:19:13Z'
labels:
  - tooling
milestone: m-1
dependencies: []
priority: medium
ordinal: 155000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder approved 2026-12-19 in curriculum session 36b40355, after a rules follow through audit of docs/learning-log (278 mistakes, 147 practices, 67 shards; the audit merged 264 mistakes into 20 classes, 18 of them recurring in the last 7 days, none fully enforced; figures from the audit, which ran read only). Founder ruled the fix lives in this repo's own hooks, like LLS-145, built test first by the platform session. Class: cleanup after a failed push, and force deletes. Force deleting with -D was logged 9 times, 8 of them after the global destructive-git.mjs hook was widened on 2026-11-17; that hook answers ask, which did not stop the habit (measured 2026-12-19: it returns permissionDecision ask for git branch -D).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A PreToolUse Bash hook in .claude/hooks refuses `git branch -D BRANCH` when BRANCH is an ancestor of origin/main, with a message to use git branch -d
- [ ] #2 It leaves git branch -D alone for a branch not in origin/main (the global ask still applies) and allows git branch -d
- [ ] #3 A land script asserts that origin/main equals the pushed commit before it removes the worktree or the branch, and exits non zero otherwise
- [ ] #4 Tests beside each cover every case with a negative control and run in the tooling job of CI and in ci-local
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Founder 2026-12-19: folded into LLS-123 (one branch delete guard); archived, not built here.
<!-- SECTION:NOTES:END -->

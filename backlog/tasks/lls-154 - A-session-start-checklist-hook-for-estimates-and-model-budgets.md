---
id: LLS-154
title: A session start checklist hook for estimates and model budgets
status: To Do
assignee: []
created_date: '2026-12-19T17:01:54Z'
labels:
  - tooling
dependencies: []
priority: medium
ordinal: 162000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Learning log class 'a rule held only in the global file, not in the tools that do the work' has 4 entries; 2 on 2026-12-19: no session estimate until the founder asked, and Fable proposed against the Fable budget the founder had stated. A project SessionStart hook (or the equivalent vendor neutral step) puts a short checklist into the session: state an estimate per ticket taken (inference, measured at close), and before proposing a model for a spawn, name the budget it draws on as the founder stated it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A project hook in .claude/settings.json adds the checklist at session start, tested by a hook test that reads its output
- [ ] #2 The checklist names the estimates rule and the model budget rule and points at their memory files
- [ ] #3 A negative control: the hook removed, its test fails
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

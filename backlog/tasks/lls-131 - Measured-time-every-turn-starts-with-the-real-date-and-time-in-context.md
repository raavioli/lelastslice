---
id: LLS-131
title: 'Measured time: every turn starts with the real date and time in context'
status: To Do
assignee: []
created_date: '2026-12-17T03:16:01Z'
labels:
  - tooling
dependencies: []
priority: low
type: chore
ordinal: 140000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the learning log of session 29134422: status tables carried guessed clock times (11:20, 11:25, 11:35) before date read 11:13. Prior art: the common fix is input side, a UserPromptSubmit or SessionStart hook that runs date and injects it into context each turn (tommcfarlin.com, a gist by the same author, zoharbabin/claude-code-message-timestamps). A Stop hook check is possible but needs the stop_hook_active guard (Claude Code hooks docs). Check first what the current settings already inject.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Each turn carries the current date and time from date, measured in a transcript
- [ ] #2 The founder decides user wide or per repo, as for LLS-123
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

---
id: LLS-164
title: A Bash hook refuses a shell write into a lane whose lane lock is held
status: To Do
assignee: []
created_date: '2026-12-22T08:27:40Z'
labels:
  - tooling
dependencies: []
priority: high
ordinal: 172000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The lane lock (.claude/bin/lane-lock.sh, taken by ci-local and run-agent.sh) is enforced only on the Edit and Write tools. A Bash command can still change files in a locked lane: in platform session 28554402 (2026-12-22) it happened twice while ci-local ran on the LLS-72 lane, and both ci-local runs had to be voided (learning log 2026-12-22-28554402, cluster "concurrent runs sharing a mutable path", 9 entries across the log at landing). Add a PreToolUse Bash hook that refuses a command which writes into a worktree whose lock is held by another holder (redirection into a path in the lane, sed -i or perl -i, cp or mv into it, git commands that change the tree), naming the lock holder, pid and since. Read only commands stay allowed. Founder asked to file it, 2026-12-22.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 With a lane lock held by another process, a Bash command that writes into that lane (redirection, in place edit, cp or mv into it, a tree changing git command) is refused with the holder, pid and since named
- [ ] #2 Read only commands in a locked lane, and every command in an unlocked lane or another lane, still run
- [ ] #3 A test covers each refused form and each allowed form, with a negative control: the hook disabled, a refused case is seen to pass, restored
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

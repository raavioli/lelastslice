---
id: LLS-90
title: 'Lane lock: one runner or writer per worktree at a time'
status: Done
assignee:
  - '@claude'
created_date: '2026-12-08T11:40:43Z'
updated_date: '2026-12-09T07:37:20Z'
labels:
  - tooling
dependencies: []
priority: high
ordinal: 102000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the 2026-12-08 learning log review (founder approved): 8 mistakes in the concurrency family, latest a ci-local run judging a tree a Grok fix round was editing (LLS-63, 2026-12-08). A lock in each worktree makes the second runner or writer refuse instead of producing a stale or mixed result.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A script takes and releases a lock held in the worktree own git dir (git rev-parse --git-dir), recording kind, pid and start time; a lock whose pid is dead is taken over atomically; each rule has a test and a negative control
- [ ] #2 ci-local holds the lock for its whole run and refuses to start while another live holder has it, naming the holder
- [ ] #3 .claude/bin/run-agent.sh holds the lock for a writing run and refuses while ci-local holds it; a read only run does not take it
- [ ] #4 A PreToolUse hook refuses an Edit or Write inside a worktree whose lock is held by ci-local, naming it
- [ ] #5 The ci-local SKILL.md and the run-agent header state the lock
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged as PR #131 (c61f2b8) on 2026-12-09: .claude/bin/lane-lock.sh; ci-local and run-agent hold the lane and refuse a held lane with exit 3; lane-lock.sh run launches other writers (Cursor rounds); a PreToolUse hook refuses Edit and Write while ci-local holds a lane, except gitignored paths. Opus 4 rounds plus a clean final pass (macOS and ubuntu:24.04); ci-local 52 of 52 on the merged tree; demo in the PR.
<!-- SECTION:FINAL_SUMMARY:END -->

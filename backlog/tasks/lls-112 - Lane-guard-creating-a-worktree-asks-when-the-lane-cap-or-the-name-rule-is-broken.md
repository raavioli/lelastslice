---
id: LLS-112
title: >-
  Lane guard: creating a worktree asks when the lane cap or the name rule is
  broken
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T08:56:20Z'
updated_date: '2026-12-14T07:55:11Z'
labels:
  - tooling
dependencies: []
priority: high
type: feature
ordinal: 123000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The lane cap (6 in lelastslice: up to 4 Claude and 2 Cursor lanes) and the name rule `lls-<ticket>-<description>` live only in memory and CLAUDE.md prose; the global rules say no hook enforces the cap. On 2026-12-11 the Claude cap was exceeded by counting lines. A PreToolUse hook on git worktree add makes the rule fire.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A project PreToolUse Bash hook answers ask, with the reason, when git worktree add would make more than 6 lanes or the lane name is not `lls-<ticket>-<description>`, `learning-log-<8 hex>` or `board-<id>-<word>`; otherwise it is silent
- [x] #2 It asks rather than refuses, so a founder exception is one click (the merge gate lesson); tested with a must fail case for each rule and a silent case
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
PR #146 (merge 58861eb, 2026-12-14). Hosted CI 49237682116 green on head 261f0f2, 7 of 7 jobs, after a fix for a bash 5 syntax error in cursor-models.sh (a line opening with a pipe) that macOS bash 3.2 accepted. Lane guard hook asks, never denies, on more than 6 lanes or a bad lane name.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: LLS-148
title: >-
  A Bash hook refuses a pipe that hides the exit code of the command whose
  result is reported
status: To Do
assignee: []
created_date: '2026-12-19T09:06:20Z'
labels:
  - tooling
milestone: m-1
dependencies: []
priority: medium
ordinal: 156000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder approved 2026-12-19 in curriculum session 36b40355, after a rules follow through audit of docs/learning-log (278 mistakes, 147 practices, 67 shards; the audit merged 264 mistakes into 20 classes, 18 of them recurring in the last 7 days, none fully enforced; figures from the audit, which ran read only). Founder ruled the fix lives in this repo's own hooks, like LLS-145, built test first by the platform session. Class: a pipe hiding the exit code, 5 entries, with no rule text anywhere. Example shape: a test or build piped into tail or head, then echo $? reporting the exit of tail. Sits beside LLS-145 (git rev-parse --short with two refs), which is the other half of this fix and stays its own ticket.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A PreToolUse Bash hook in .claude/hooks refuses a command that pipes a test, build, lint or validate run into head, tail or rg and then reports $? without pipestatus or set -o pipefail, with a message naming the fix
- [ ] #2 It allows the same pipe when pipestatus, PIPESTATUS or pipefail is used, and pipes whose exit is not reported
- [ ] #3 A test file beside the hook covers each case with a negative control and runs in the tooling job of CI and in ci-local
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

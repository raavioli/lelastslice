---
id: LLS-170
title: Smoke test stops every stub server it starts, on any exit
status: To Do
assignee: []
created_date: '2026-12-22T13:08:56Z'
labels:
  - tooling
dependencies: []
ordinal: 178000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Measured by the control room session 2026-12-22 18:24 IST: 104 orphaned processes running python -I .../lls-smoke-test.XXXXXX/stub.py CASE (video-type, video-no-range, video-404, page, no-video-entry, no-math-101, health-body), parent PID 1, 3 to 4 days old; all stopped with SIGTERM. Each smoke test run left its stubs behind. Founder approved the fix (relayed by session claude-19).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The smoke test stops every stub it starts on success, failure, Ctrl-C and errors (a trap on EXIT, INT and TERM over recorded PIDs, or a process group)
- [ ] #2 A check fails if any stub is still alive after a run
- [ ] #3 Negative control: a run interrupted midway leaves 0 stubs, and the check fails when the cleanup is disabled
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

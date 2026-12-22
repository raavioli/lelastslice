---
id: LLS-172
title: No script kills processes by a pattern that can be empty or too wide
status: To Do
assignee: []
created_date: '2026-12-22T14:27:22Z'
labels:
  - tooling
dependencies: []
priority: high
ordinal: 180000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Incident 2026-12-22, platform session: a test harness written in the LLS-166 lane between about 18:00 and 18:18 IST matched processes with `PAT=$1 ps ... | awk 'index($0, ENVIRON["PAT"])'`. The variable reached ps, not awk, so awk saw an empty pattern and matched every process; the cleanup then ran kill -9 on each. Measured afterwards: that form selects 760 of 757 listed processes. It ran at least five times; the pilot VM crashed at 18:15:53 (colima log last written 18:15:55) and this session restarted three times (causation is inference from timing). The LLS-166 harness is fixed. The same class is latent elsewhere: process kills by a pattern built from a variable, such as `pkill -f "$stubs/"` in deploy/ci-runner/runner.test.sh (an empty `$stubs` gives `pkill -f "/"`, which matches nearly every process) and the `pkill -f` lines in deploy/preview.test.sh. Sweep every shell script and test in the repo (deploy/, .claude/, .github/, .githooks/, scripts) for kills by pattern or by a list built from a pattern, and make each one safe: refuse an empty pattern, require the pattern to name a path this run created (its own temp folder), and never match the caller's own process tree. Add a check that fails such code, wired into CI and ci-local. Founder approved filing it, high, 2026-12-22.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Every kill by pattern in the repo refuses an empty pattern and matches only paths its own run created; each fix has a test that feeds it an empty or wide pattern and sees it refuse
- [ ] #2 A check, run in CI and ci-local, fails a script that kills by a pattern built from a variable without the guard; its own negative control is seen failing
- [ ] #3 The learning log records the incident and the class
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

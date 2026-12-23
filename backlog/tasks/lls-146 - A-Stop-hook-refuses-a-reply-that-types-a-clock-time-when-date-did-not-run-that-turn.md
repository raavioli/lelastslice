---
id: LLS-146
title: >-
  A Stop hook refuses a reply that types a clock time when date did not run that
  turn
status: Parked
assignee: []
created_date: '2026-12-19T09:06:15Z'
updated_date: '2026-12-23T05:54:08Z'
labels:
  - tooling
milestone: m-1
dependencies:
  - LLS-131
priority: medium
ordinal: 154000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder approved 2026-12-19 in curriculum session 36b40355, after a rules follow through audit of docs/learning-log (278 mistakes, 147 practices, 67 shards; the audit merged 264 mistakes into 20 classes, 18 of them recurring in the last 7 days, none fully enforced; figures from the audit, which ran read only). Founder ruled the fix lives in this repo's own hooks, like LLS-145, built test first by the platform session. Class: times, dates and counts typed instead of measured, 20 entries, 13 in the last week, no mechanism. Open before code: two memory rules conflict on clock times (memory estimates-in-every-update.md forbids clock times; memory working-style-goal-outcome.md item 3 asks for a running log measured with date); the founder rules first.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The founder has ruled on the two conflicting clock time rules and the ruling is recorded
- [ ] #2 A Stop hook in .claude/hooks refuses a final reply holding a clock time (HH:MM with IST or a zone) when no Bash call that turn ran date, with a message naming the fix
- [ ] #3 It allows a reply whose turn ran date, and a time inside a code block or quoted tool output
- [ ] #4 A test file beside the hook covers each case with a negative control and runs in the tooling job of CI and in ci-local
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
Founder 2026-12-19, retro consolidation: waits on LLS-131 (every turn carries the real date and time); revisit then, since a measured time in context may make this hook redundant.

Board triage 2026-12-23, founder approved (curriculum session lelastslice-da; evidence in scratch/content-session/board-triage/triage-2026-12-23.md): parked, waits on LLS-131 and a founder ruling on the two clock time rules.
<!-- SECTION:NOTES:END -->

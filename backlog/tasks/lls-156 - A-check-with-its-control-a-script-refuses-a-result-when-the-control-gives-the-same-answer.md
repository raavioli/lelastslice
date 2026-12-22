---
id: LLS-156
title: >-
  A check with its control: a script refuses a result when the control gives the
  same answer
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-19T17:27:40Z'
updated_date: '2026-12-19T17:39:00Z'
labels:
  - tooling
dependencies: []
priority: high
ordinal: 164000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Learning log class 'a dead control' has 16 entries across 12 sessions (2026-11-10 to 2026-12-19): a check whose known bad case gave the same answer as the real case, so a pass proved nothing (a landing check that printed landed for an unlanded commit, a lint that linted 0 files read as clean, a pipe that hid an exit code, a width check blind to overflow). Founder 2026-12-19: build it locally first, decide on a global copy later. A script in .claude/bin runs a check on the real case and on a known bad case, prints both, and exits non zero when their outputs (and exit codes) match, naming the control as dead; it passes the real result through only when they differ.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 check-with-control.sh takes a check command and a control command without shell string evaluation (no eval of a joined string), runs both, prints both outputs and exit codes, and exits non zero with 'dead control' when they match
- [ ] #2 Tests cover: differing outputs pass; identical outputs fail; same output but different exit codes pass; a control command that cannot run is an error, not a pass; each with a negative control
- [ ] #3 Documented where a session reads it before reporting a check (the ci-local or lane workflow docs; a CLAUDE.md line only with founder approval)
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
State at session 1c0763e8 close, 2026-12-19 23:10 IST. Lane .claude/worktrees/lls-156-check-with-control, branch tooling/lls-156-check-with-control, base 09e2f97, 5 paths UNCOMMITTED. Built by Sonnet: test 20 of 20, shellcheck 0.12 and 0.9.0 clean. Review pass 1 calls for a REDESIGN: Opus 3 high, 2 medium, 5 low (scratch/LLS-156/review-opus-pass1.md), Grok 2 high, 2 medium, 3 low (review-grok-pass1.md). It compares raw output bytes, so the landing check and the 0 file lint incidents read as a live control, and a control that cannot run (bash missing.sh) passes. Direction: compare verdicts, require the check to pass and the control to fail, refuse 126, 127 and empty input, and document it where a session reads it before reporting a check. Measured 0.17 active hours.
<!-- SECTION:NOTES:END -->

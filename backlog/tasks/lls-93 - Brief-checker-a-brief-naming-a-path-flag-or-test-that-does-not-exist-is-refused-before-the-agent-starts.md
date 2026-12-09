---
id: LLS-93
title: >-
  Brief checker: a brief naming a path, flag or test that does not exist is
  refused before the agent starts
status: Done
assignee:
  - '@claude'
created_date: '2026-12-08T11:40:48Z'
updated_date: '2026-12-08T12:30:38Z'
labels:
  - tooling
dependencies: []
priority: medium
ordinal: 105000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the 2026-12-08 learning log review (founder approved): the largest family, 21 of 108 mistakes, is an instruction or claim not verified before it was given. A mechanical check catches the share that is about names: missing paths, flags a tool does not take, tests that do not exist. It cannot catch a brief that contradicts a rule; that stays in review.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A PreToolUse hook on the Agent tool, and a script run on a Cursor brief file before cursor-agent, extract file paths, test names and CLI flags from the brief and refuse when a path does not exist, a named test is not found, or a flag is absent from the tool help output, naming each; paths the brief marks as new are skipped
- [ ] #2 Tests use real briefs from this repo as fixtures, with a negative control per check
- [ ] #3 A replay over the past briefs that are still on disk reports how many of the unverified instruction mistakes it would have caught, measured, in the ticket notes
- [ ] #4 The hook can be bypassed only by an explicit marker in the brief that is logged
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Closed without building, founder ruling 2026-12-08, on a measured replay. A Sonnet draft (hook on Agent and Bash plus .claude/bin/brief-check.sh; archived uncommitted as scratch/platform-session/lls-93-discarded.tgz, 15 files) was replayed against the 14 committed learning log entries whose cluster is "an instruction not verified before it was given": 0 of 14 would have been caught (9 no: omissions, await order, rule conflicts, agent tool lists, flags outside the checked position; 5 not checkable: behaviour claims, UI labels, account entitlement, tool availability). Over 21 past Cursor briefs it gave 11 briefs with findings, about 7 of them false (example paths and placeholders). It also treated cursor-agent as not installed because ~/.local/bin was not on its PATH. Conclusion: this mistake family is omissions and unverified behaviour claims, not wrong names; it stays a review checklist item, not a hook.
<!-- SECTION:NOTES:END -->

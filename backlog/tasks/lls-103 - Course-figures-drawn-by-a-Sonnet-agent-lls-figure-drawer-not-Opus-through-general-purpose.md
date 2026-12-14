---
id: LLS-103
title: >-
  Course figures drawn by a Sonnet agent, lls-figure-drawer, not Opus through
  general-purpose
status: Parked
assignee: []
created_date: '2026-12-11T07:49:48Z'
updated_date: '2026-12-14T10:24:36Z'
labels:
  - tooling
dependencies: []
priority: medium
ordinal: 114000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Intent: /usage on 2026-12-11 put general-purpose subagents at 34% of the day's usage. Measured: every general-purpose spawn named its model; the largest cheaper-fit job was episode 4's figures, drawn by two Opus agents (435,597 tokens). Founder approved 2026-12-11: a project agent .claude/agents/lls-figure-drawer.md on Sonnet draws figures; Opus (lls-reviewer) still checks every figure. The next episode's figures measure whether Sonnet holds the quality (check rounds against episode 4's one fix round).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 lls-figure-drawer.md exists with model sonnet and the drawing rules the founder approved
- [ ] #2 The next episode's figures are drawn with it and their check rounds and tokens are recorded against episode 4's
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
Jev (TypeSafe) layer, parked by the founder 2026-12-12: TypeSafe asks for a credit card for an org account. Built and tested in this lane (grok-review.sh passes --approve-mcps, a context7 instruction, and a jev_verify gate via jev-verify.mjs; tests 24 of 24 and 11 of 11; without a key it prints 'jev: skipped' and goes on). Machine setup done: ~/.cursor/mcp.json (jev @brainwires/jevwire@0.7.3, context7), ~/.cursor/cli-config.json allow Mcp(jev:*) and Mcp(context7:*), ~/.zshrc reads TYPESAFE_API_KEY from the Keychain. Left: the key, the Claude plugin (claude plugin install jev@brainwires-jevwire), and verifying every path with a control.

Parked 2026-12-14 under the focus rule (decision-42): it blocks no M1 row and not the merge gate. Its lane, .claude/worktrees/lls-103-figure-drawer, keeps its uncommitted work (lls-figure-drawer, grok-review.sh and its test) until the tooling slot is free; landing it is the founders call.
<!-- SECTION:NOTES:END -->

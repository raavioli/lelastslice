---
id: LLS-15
title: 'Dev workflow: project skills, agents and a main guard hook'
status: In Progress
assignee:
  - '@claude'
created_date: '2026-11-10 07:20'
labels:
  - tooling
dependencies: []
priority: high
type: chore
ordinal: 22000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder approved 2026-11-10, from the official Claude Code docs: project skills /lls-ticket (founder invoked: claim, plan, TDD, CI, stop uncommitted) and ci-local (every ci.yml step locally); agents lls-test-runner (haiku), lls-implementer (sonnet, worktree), lls-reviewer (opus, read only), lls-story-drafter (fable); a PreToolUse hook refusing git commit and git push on main. Skipped: background agents (they commit and push), the GitHub app (broad permissions), plugins (overlap existing skills). The first fix wave (LLS-5.2 to LLS-5.5, LLS-5.7) runs on these agents.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A failing test precedes the main guard hook and the ci-local runner; each rule has a negative control
- [ ] #2 The ci-local test fails when ci.yml gains a step the runner does not mirror
- [ ] #3 The four agents load in Claude Code with the models and tools named here
- [ ] #4 /lls-ticket is founder invoked only and stops with work uncommitted
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

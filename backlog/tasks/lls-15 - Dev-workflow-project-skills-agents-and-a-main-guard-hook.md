---
id: LLS-15
title: 'Dev workflow: project skills, agents and a main guard hook'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-10 07:20'
updated_date: '2026-11-10 13:39'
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
- [x] #1 A failing test precedes the main guard hook and the ci-local runner; each rule has a negative control
- [x] #2 The ci-local test fails when ci.yml gains a step the runner does not mirror
- [x] #3 The four agents load in Claude Code with the models and tools named here
- [ ] #4 /lls-ticket is founder invoked only and stops with work uncommitted
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
PR #49, landed as ce5314f on 2026-11-10 on the founder merge and push. The main guard became git hooks (founder choice after two review passes found the Claude PreToolUse hook bypassable): .githooks/reference-transaction and pre-push, armed with .githooks/arm.sh. Armed in the main clone on 2026-11-10 and proven live: a commit on main was refused, and a dry run fast forward push to main was refused by pre-push, origin/main unchanged. Also: ci-local (19 steps, drift test), /lls-ticket, four agents (each started on its model: haiku 4.5, sonnet 5.5, opus 5.5, fable 5.1), a tooling CI job, doc-1 limits. Nine review passes; pass 10 stopped by the founder. AC 4 (/lls-ticket founder only, stops uncommitted) rests on disable-model-invocation and the skill text; the flow has not been run end to end yet.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: LLS-165
title: run-agent.sh runs project agents on Antigravity and OpenCode too
status: To Do
assignee: []
created_date: '2026-12-22T08:43:06Z'
labels:
  - tooling
dependencies: []
priority: medium
ordinal: 173000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-46 routes builds to the cheapest model that can follow a spec, but .claude/bin/run-agent.sh drives only claude and cursor. In platform session 28554402 (2026-12-21 and 22) Antigravity (agy, Gemini) and OpenCode (10 free models, measured running) could be used only for reviews through a run-review.sh copied into scratch, outside the guarded path (no lane lock, no rules block); when the Cursor weekly limit was reached mid fix round, no other cheap builder could take over. Add runtimes agy and opencode to run-agent.sh with the same lane lock and rules block, a read only mode for reviewer agents, and record that their sandboxes may not launch a browser (Cursor cannot: the lead runs Playwright). Founder asked to file it, 2026-12-22.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 run-agent.sh --runtime agy and --runtime opencode run a project agent in a named worktree under the lane lock, with the rules block in the prompt and the chosen model
- [ ] #2 A read only agent (by the existing tools rule) runs in each runtime read only mode, and a writer cannot run when the lane lock is held
- [ ] #3 run-agent.test.sh covers both runtimes with a negative control (the lane lock check removed, a locked run is seen to start), and the run-review copies in scratch are replaced by run-agent calls in the docs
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

---
id: LLS-61
title: Run any project agent on Claude Code or the Cursor CLI with a chosen model
status: Done
assignee: []
created_date: '2026-11-30T12:59:53Z'
updated_date: '2026-12-01T06:18:15Z'
labels:
  - tooling
dependencies: []
priority: high
type: feature
ordinal: 74000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As first written (the founder ruling in the next paragraph changes the claude command, the prompt and the read only handling): Founder direction 2026-11-30: the agents in .claude/agents are the project agents for every runtime; running one under another provider changes only the model, its parameters and its configuration. Add .claude/bin/run-agent.sh: run-agent.sh AGENT WORKTREE TASK_FILE --runtime claude|cursor [--model MODEL]. It reads .claude/agents/AGENT.md, drops the YAML frontmatter, and sends the body, then .claude/workflows/rules.md with its placeholders filled ({wt} the worktree, {root} the repo root, {key} the ticket key from the branch, {c7} empty), then the task file, as one prompt. cursor: ~/.local/bin/agent -p --trust --sandbox enabled --workspace WORKTREE --output-format json, plus --model when given. claude: claude -p --output-format json run from the worktree, plus --model when given. The JSON answer is saved under scratch/KEY/runs/ and its path printed. It refuses, before running anything: an unknown agent, a worktree that is not a linked worktree of this repo (the main checkout included), a missing task file, an unknown runtime. Tested with stub agent and claude binaries on PATH that record their arguments; no real model is called in tests.

Founder ruling 2026-11-30, after the first Opus and Cursor reviews found that dropping the frontmatter dropped the agent's model and tool limits: the agent keeps its own model, tools and instructions. claude: claude -p --agent AGENT --output-format json from the worktree, plus --model when given (it overrides the agent's model); the prompt is the filled rules block, then the task. cursor: the body, the filled rules block and the task as one prompt, as above; an agent whose frontmatter says it may not write (its disallowedTools names Edit or Write, or its tools line names neither) runs with --mode ask, the read only mode the Cursor reviews already use, which also blocks its shell. The rules block is read from main (git show refs/heads/main:.claude/workflows/rules.md), not from the worktree an agent may write; the agent file stays per worktree, so a ticket that changes an agent can test it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 run-agent.sh builds the documented command for each runtime, with and without --model, shown by run-agent.test.sh with stub binaries
- [x] #2 Each refusal exits non zero before any runtime is called, with a negative control per refusal
- [x] #3 claude runs the agent with --agent and a prompt of the filled rules block then the task; cursor gets the agent body without frontmatter, the filled rules block and the task, in that order, with --mode ask for an agent that says it may not write (its disallowedTools names Edit or Write, or its tools line names neither); the rules block comes from main; permissionMode, when present, must be exactly plan (which also gives --mode ask) and an agent with a hooks key is refused, on both runtimes, since the script cannot tell what they block
- [x] #4 run-agent.test.sh runs in ci.yml and ci-local, and the ci-local drift test passes
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Measured 2026-12-01: run-agent.test.sh 295 ok; 56 of 56 rule controls alive (scratch/LLS-61/fix6); Opus reviews rounds 1 to 7 (round 7: nits only, fixed) and Cursor rounds 1 to 7 (rounds 6 and 7: nothing new); ci-local --full 43 of 43 on the lane before merging main. Live: run-agent.sh lls-test-runner on claude (--model haiku, ran claude-haiku-4-5-20251001) and on cursor both answered "lls-test-runner, LLS-61". --model override measured 2026-11-30 (decision-28).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as PR #114, merge commit 041173f (head 1ce7a85), on the founder merge and push 2026-12-01. run-agent.sh runs any project agent on Claude Code (claude -p --agent, keeping its model, tools and instructions; decision-28) or the Cursor CLI (--mode ask for an agent that may not write), and refuses any agent file outside one canonical form. Opus and Cursor 7 review rounds each; ci-local --full 43 of 43 on the branch merged with main, 48 of 48 combined with LLS-65. DoD 6 does not apply. Worktree and branch removed.
<!-- SECTION:FINAL_SUMMARY:END -->

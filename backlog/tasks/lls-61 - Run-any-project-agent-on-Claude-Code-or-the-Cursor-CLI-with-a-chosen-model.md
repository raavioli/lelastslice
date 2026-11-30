---
id: LLS-61
title: Run any project agent on Claude Code or the Cursor CLI with a chosen model
status: To Do
assignee: []
created_date: '2026-11-30T12:59:53Z'
updated_date: '2026-11-30T13:08:51Z'
labels:
  - tooling
dependencies: []
priority: high
type: feature
ordinal: 74000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder direction 2026-11-30: the agents in .claude/agents are the project agents for every runtime; running one under another provider changes only the model, its parameters and its configuration. Add .claude/bin/run-agent.sh: run-agent.sh AGENT WORKTREE TASK_FILE --runtime claude|cursor [--model MODEL]. It reads .claude/agents/AGENT.md, drops the YAML frontmatter, and sends the body, then .claude/workflows/rules.md with its placeholders filled ({wt} the worktree, {root} the repo root, {key} the ticket key from the branch, {c7} empty), then the task file, as one prompt. cursor: ~/.local/bin/agent -p --trust --sandbox enabled --workspace WORKTREE --output-format json, plus --model when given. claude: claude -p --output-format json run from the worktree, plus --model when given. The JSON answer is saved under scratch/KEY/runs/ and its path printed. It refuses, before running anything: an unknown agent, a worktree that is not a linked worktree of this repo (the main checkout included), a missing task file, an unknown runtime. Tested with stub agent and claude binaries on PATH that record their arguments; no real model is called in tests.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 run-agent.sh builds the documented command for each runtime, with and without --model, shown by run-agent.test.sh with stub binaries
- [ ] #2 Each refusal exits non zero before any runtime is called, with a negative control per refusal
- [ ] #3 The prompt holds the agent body without frontmatter, the filled rules block and the task, in that order
- [ ] #4 run-agent.test.sh runs in ci.yml and ci-local, and the ci-local drift test passes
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

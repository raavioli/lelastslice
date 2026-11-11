---
id: LLS-28
title: 'Claude hook: block destructive docker commands'
status: Done
assignee: []
created_date: '2026-11-11 06:55'
updated_date: '2026-11-11 14:22'
labels:
  - tooling
dependencies: []
priority: medium
type: feature
ordinal: 43000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
docker compose down -v would delete the local Postgres volume, and nothing stops an agent running it. The docker-destructive-guardrails skill is advice only. Add a PreToolUse hook under .claude/hooks that refuses destructive docker commands, including inside compound commands, the way the Markdown gate refuses a bad commit, but as a PreToolUse hook.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The hook refuses docker system prune, docker volume rm and prune, docker image prune -a, docker rm -f and docker compose down -v, also inside && ; and $( ) chains
- [x] #2 A test script plants each command and sees it refused, and sees a safe docker command allowed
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

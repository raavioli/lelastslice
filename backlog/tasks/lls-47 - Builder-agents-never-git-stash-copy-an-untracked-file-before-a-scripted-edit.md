---
id: LLS-47
title: 'Builder agents: never git stash; copy an untracked file before a scripted edit'
status: To Do
assignee: []
created_date: '2026-11-12 18:57'
labels:
  - tooling
  - agents
dependencies: []
priority: medium
ordinal: 61000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
LLS-44 follow ups from the session 92616494 learning log: a builder ran git stash in a lane (the stash stack is shared by every worktree and session), and a builder truncated an untracked test file with a scripted edit. Put both rules in lls-implementer, lls-ui-builder and lls-story-drafter, and guard them in agent-rules.sh.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The three builder definitions forbid git stash in any form and require a TMPDIR copy of an untracked file before a scripted edit; agent-rules.sh fails a builder without them, with tests and a negative control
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

---
id: LLS-35
title: Fable builds the UI through an lls-ui-builder agent
status: Done
assignee: []
created_date: '2026-11-11 16:07'
updated_date: '2026-11-11 16:07'
labels:
  - tooling
dependencies: []
priority: medium
type: chore
ordinal: 50000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder decision 2026-11-11: every change to what the learner sees or does in apps/web goes to Fable end to end, test first, instead of sonnet. A new project agent, .claude/agents/lls-ui-builder.md (model fable), carries the same TDD, review and no commit rules as lls-implementer plus the UI rules (match the existing components and brand kit, keyboard and screen reader access, plain learner text). The lls-ticket skill routes UI to it, and CLAUDE.md "Quality first" says so.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The agent file exists with model fable and the lls-implementer working rules
- [x] #2 lls-ticket step 3 routes UI work to lls-ui-builder and other code to lls-implementer
- [x] #3 CLAUDE.md Quality first names Fable as the UI builder, approved by the founder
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

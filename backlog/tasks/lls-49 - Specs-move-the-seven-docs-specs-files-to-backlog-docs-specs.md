---
id: LLS-49
title: 'Specs: move the seven docs/specs files to backlog/docs/specs'
status: To Do
assignee: []
created_date: '2026-11-16 14:47'
labels:
  - tooling
dependencies: []
priority: medium
ordinal: 62000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder ruling 2026-11-13: specs live in backlog/docs/specs/, titled with the ticket id, one source. New specs already go there (doc-5 to doc-7); the seven older files in docs/specs/ do not. About 25 source files cite docs/specs in comments, plus agent definitions and the lls-ticket skill. The CLAUDE.md layout line changes only with founder approval.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Every file in docs/specs/ is a backlog doc in backlog/docs/specs/ titled with its ticket id, every citation points at the new path, a guard fails when a new file appears in docs/specs/, and the CLAUDE.md line is proposed to the founder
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

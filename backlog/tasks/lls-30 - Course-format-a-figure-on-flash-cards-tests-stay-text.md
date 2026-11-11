---
id: LLS-30
title: 'Course format: a figure on flash cards, tests stay text'
status: To Do
assignee: []
created_date: '2026-11-11 07:32'
updated_date: '2026-11-11 07:36'
labels:
  - packages
dependencies: []
priority: high
type: feature
ordinal: 45000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Essential Maths redraft (courses/essential-maths/docs/work-queue.md item 1, was LLS-3 criterion 3) needs a figure on flash cards. Today the course format allows a figure under a passage, a scene and the formula blocks, but not on a flash card. Allow one there, keep test questions text only, and say so in docs/specs/figures.md.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The course format types and validator accept an optional figure on a flash card
- [ ] #2 docs/specs/figures.md lists flash cards among the places a figure goes, and says tests stay text
- [ ] #3 A figure on a test question is refused by the validator, and a test shows it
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

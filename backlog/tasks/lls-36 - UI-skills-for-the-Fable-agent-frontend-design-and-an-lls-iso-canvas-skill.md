---
id: LLS-36
title: 'UI skills for the Fable agent: frontend-design and an lls-iso-canvas skill'
status: In Progress
assignee: []
created_date: '2026-11-11 16:11'
updated_date: '2026-11-11 16:20'
labels:
  - tooling
dependencies: []
priority: medium
type: chore
ordinal: 50000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder decision 2026-11-11. No public skill fits the hand built isometric campus (Canvas 2D and SVG in apps/web/src/iso, no graphics library). Install Anthropic frontend-design skill in the project for the UI around the canvas, and write a project skill, lls-iso-canvas, from our own iso code and tests, with a fixed seed screenshot check, and point lls-ui-builder at both.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 frontend-design is installed under .claude/skills with its licence, unchanged from the anthropics/skills source commit it names
- [x] #2 lls-iso-canvas describes the iso maths, depth order, hit testing and draw list conventions as the code has them, each claim citing the file
- [x] #3 lls-iso-canvas gives a screenshot check of the campus at a fixed seed that the agent can run and read
- [ ] #4 lls-ui-builder names both skills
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

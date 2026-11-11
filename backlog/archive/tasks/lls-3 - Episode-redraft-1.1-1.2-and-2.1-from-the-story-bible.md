---
id: LLS-3
title: 'Episode redraft: 1.1, 1.2 and 2.1 from the story bible'
status: To Do
assignee: []
created_date: '2026-11-10 05:10'
labels:
  - course
dependencies: []
priority: high
type: story
ordinal: 3000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder chose this as the next story task on 2026-11-07. Redraft episodes 1.1, 1.2 and 2.1 from courses/essential-maths/docs/story-bible.md and visual-spec.md. Fable drafts the story and the kitchen mechanisms; Opus drafts the maths and fact tickets and runs every correctness review (CLAUDE.md Quality first, pipeline.md sections 3 and 4, the story rubric). The old 2.1 worktree .claude/worktrees/agent-a3e0228b152962771 (uncommitted, based on 61972eb) is read for its figures only, then removed.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Each of the three episodes is redrafted to the story bible, with its lesson field
- [ ] #2 Figures follow visual-spec.md, one per beat plus one per concept; new kit pieces go in brand/illustrations/kit via kit-gen
- [ ] #3 docs/specs/figures.md allows a figure on flash cards; tests stay text
- [ ] #4 1.2 uses the chili flake, not salt, and the outline says so
- [ ] #5 The old 2.1 worktree is removed once its figures are read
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

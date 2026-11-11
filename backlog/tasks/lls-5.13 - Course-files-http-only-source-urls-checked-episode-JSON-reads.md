---
id: LLS-5.13
title: 'Course files: http only source urls, checked episode JSON reads'
status: To Do
assignee: []
created_date: '2026-11-11 05:01'
updated_date: '2026-11-11 06:54'
labels:
  - security
  - server
  - packages
dependencies: []
parent_task_id: LLS-5
priority: low
type: bug
ordinal: 37000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Triage p6, p8. Files packages/course-format/src/schemas.ts, packages/course-format/src/validate.ts, server/src/content.rs. A source url must be http or https (URL.canParse accepts javascript: and data:). lecture.json and handout.json get the figure checks: a regular file, not a link, inside the course folder, under a size cap, in both the validator and the server. Note for LLS-2: user bookmarks are checked for http on add but not on load.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Validator tests refuse a javascript: and a data: source url
- [ ] #2 Validator and server tests refuse a lecture.json that links out of the course and one that is a named pipe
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

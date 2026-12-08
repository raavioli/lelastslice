---
id: LLS-67
title: Course card fields in the course format and the catalogue
status: Done
assignee:
  - '@claude'
created_date: '2026-12-07T09:38:39Z'
updated_date: '2026-12-08T15:38:50Z'
labels:
  - packages
  - server
dependencies: []
priority: high
type: feature
ordinal: 80000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
M1 piece 3a (docs/m1-plan.md). course.json is closed and holds no code, summary or picture (packages/course-format/schemas/course.json, additionalProperties false). Add optional card fields and serve them in /api/catalogue.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The course schema accepts optional code, summary and kitchenPicture, and refuses unknown keys and a summary over 280 characters, each with a test and a negative control
- [ ] #2 Every course on main still validates unchanged
- [ ] #3 /api/catalogue serves the fields for a fixture course and omits them when absent, with a server test
- [ ] #4 The kitchen picture SVG is validated like other course SVG figures
- [ ] #5 The course format spec and docs/architecture.md state the fields
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged as PR #129 (57dca3f) on 2026-12-08: optional code, summary and kitchenPicture {file, alt} in course.json; /api/catalogue serves them; picture route; migration 000012. Opus and Grok 2 rounds plus a pass; ci-local 46 of 46; demo on 60300. No real course carries the fields yet (content work). LLS-68 is next.
<!-- SECTION:FINAL_SUMMARY:END -->

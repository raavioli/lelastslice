---
id: LLS-63
title: A content PR may add only its own course to courses/campus.json
status: Done
assignee:
  - '@claude'
created_date: '2026-11-30T13:23:59Z'
updated_date: '2026-12-08T15:38:50Z'
labels:
  - tooling
dependencies: []
priority: high
type: feature
ordinal: 75000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-26 (founder 2026-11-30): a content PR may change courses/campus.json only by adding its own new course slug to the courses list of an existing school. Any other change (a new school, a slot, an order change, a removal, another course) is refused by a CI check; such changes come in platform PRs. A content PR is a PR whose head branch starts with content/ (the branch rule in scratch/content-session/kickoff.md). Its own course is a `courses/<slug>/course.json` the same PR adds.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A script checks a content PR diff of courses/campus.json against its base and refuses any change except adding a slug whose course.json the PR adds, naming the offending change
- [ ] #2 Each refusal (new school, slot change, reorder, removal, foreign slug) has a test and a negative control
- [ ] #3 The check runs in ci.yml on pull requests and in ci-local, and the ci-local drift test passes
- [ ] #4 doc-1 or the content brief states the rule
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged as PR #128 (e4e4907) on 2026-12-08: .github/scripts/campus-guard.mjs in the board job of ci.yml and the campus group of ci-local; opted into guard-tests. Runs when CI is dispatched (workflow_dispatch only), not on every PR. Opus 3 rounds plus a final pass; ci-local 50 of 50; demo on a throwaway clone.
<!-- SECTION:FINAL_SUMMARY:END -->

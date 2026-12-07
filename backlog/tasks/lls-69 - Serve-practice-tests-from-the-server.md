---
id: LLS-69
title: Serve practice tests from the server
status: Done
assignee: []
created_date: '2026-12-07T09:38:45Z'
updated_date: '2026-12-07T11:29:13Z'
labels:
  - server
dependencies: []
priority: high
type: feature
ordinal: 82000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
M1 piece 4a (docs/m1-plan.md). The question bank exists in the format (schemas/test.json) but server/src serves no test bank.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 GET routes serve a season test and the final test of a course, held in memory at startup like episodes
- [x] #2 A season with no published episode returns 404, with a test
- [x] #3 Golden fixture tests cover both routes
- [x] #4 Whether answers reach the client follows the practice check model, stated in the spec
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed by PR #123 (merge 81821fa). GET /api/courses/{course}/seasons/{season}/test and GET /api/courses/{course}/test serve tests held in memory from startup; 404 {"error": "test"} for planned seasons, courses with no published episode and unknown slugs; a held test.json that is not a JSON object or not a regular file refuses the load. Answers reach the client (docs/specs/practice-tests.md). ci-local 19 of 19 in scope passed. Drafted by Sonnet, reviewed by Opus and Grok 4.7 via Cursor, two rounds to no high or medium. One test (bad file refuses) passed on its first run because the rule already held; its negative control was run instead. Worktree removed and branch deleted 2026-12-07.
<!-- SECTION:FINAL_SUMMARY:END -->

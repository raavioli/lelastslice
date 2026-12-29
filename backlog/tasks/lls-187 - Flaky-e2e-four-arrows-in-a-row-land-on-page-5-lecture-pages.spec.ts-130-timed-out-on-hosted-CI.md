---
id: LLS-187
title: >-
  Flaky e2e: four arrows in a row land on page 5 (lecture-pages.spec.ts:130)
  timed out on hosted CI
status: To Do
assignee: []
created_date: '2026-12-29T14:31:07Z'
updated_date: '2026-12-29T14:34:18Z'
labels:
  - web
  - e2e
dependencies: []
ordinal: 205000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Hosted CI run 52538025974 (PR #210, head 4bcab71, 2026-12-29) failed 1 of 616 e2e tests: e2e/lecture-pages.spec.ts:130, 'the arrow keys > four arrows in a row land on page 5, and a late address change does not', expect(locator).toHaveText('Page 5 of 6') timed out after 5000 ms at line 134. The same test passed the same day in ci-local --full on the Mac and in the e2e run on the Ubuntu laptop, and PR #210 changes no web or test file, so it is ticketed as flaky under lls-ticket section 9. Find why four fast arrow presses can miss page 5 on the hosted runner, and fix the test or the app.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The cause of the timeout is found and named, from the hosted run's trace or a local reproduction
- [ ] #2 The test or the app is fixed, and the test passes in 20 consecutive hosted e2e runs or an equivalent repeated local run
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

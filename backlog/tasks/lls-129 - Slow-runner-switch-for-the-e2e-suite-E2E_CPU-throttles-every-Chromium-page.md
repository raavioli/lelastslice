---
id: LLS-129
title: 'Slow runner switch for the e2e suite: E2E_CPU throttles every Chromium page'
status: To Do
assignee: []
created_date: '2026-12-17T03:15:58Z'
labels:
  - tooling
  - web
  - test
dependencies: []
priority: medium
type: chore
ordinal: 138000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the learning log of session 29134422: both F6 problems in LLS-106 (the flake and the 4x throttle timeout) showed only on the hosted arm runner; a local 4x to 12x CPU throttle reproduced each in one try. Prior art: no built in Playwright option; the common pattern is a CDP session sending Emulation.setCPUThrottlingRate at 4 to 6x to reproduce CI flakes (focusreactive, playwright-python issue 1323). Build a fixture in apps/web/e2e/fixtures.ts that reads E2E_CPU, Chromium only.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 E2E_CPU=4 pnpm test:e2e throttles every Chromium page, measured by a test
- [ ] #2 Unset, nothing changes, measured by the same test
- [ ] #3 The founder decides whether a nightly or pre PR slow run joins CI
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

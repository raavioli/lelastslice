---
id: LLS-54
title: A test.only fails every runner, locally and in CI
status: Done
assignee: []
created_date: '2026-11-27T03:41:00Z'
updated_date: '2026-11-27T14:38:25Z'
labels:
  - tooling
dependencies: []
type: chore
ordinal: 67000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Playwright (both configs) and vitest refuse a focused test (only) in every environment, not only under CI. Founder approval 2026-11-26.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 forbidOnly is true in apps/web/playwright.config.ts and apps/web/playwright.stack.config.ts, and vitest allowOnly is false in apps/web/vite.config.ts, whatever CI is set to
- [ ] #2 Negative control: a scratch test file using test.only or it.only makes each runner exit non zero with CI unset; removed, each passes again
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

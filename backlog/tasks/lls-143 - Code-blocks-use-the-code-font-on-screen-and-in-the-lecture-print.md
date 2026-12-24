---
id: LLS-143
title: Code blocks use the code font, on screen and in the lecture print
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-18T12:10:51Z'
updated_date: '2026-12-24T18:00:44Z'
labels:
  - web
milestone: m-1
dependencies: []
priority: low
ordinal: 151000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found 2026-12-18 in LLS-138. A code block sets `font-family: var(--font-mono)` on its pre, but the code element inside keeps the browser default `monospace`, so code blocks on screen and in the lecture print show Courier on macOS and WenQuanYi Zen Hei Mono on Linux instead of the --font-mono stack (ui-monospace, SF Mono, Menlo, Consolas, Liberation Mono). Measured in LLS-138: two fonts on one line made code lines 7% taller than their line height on Linux. docs/specs/episode-pages.md, "Look and access", says code uses --font-mono, which is false for code blocks today. LLS-138 fixed it on the printed cheat sheet only (`.sheet .code-block pre code { font-family: inherit; }`, print only), since that ticket left the screen unchanged. A change to what the learner sees, so it goes through lls-ui-builder.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Code inside every code block (lecture, cheat sheet, practice check) computes to the --font-mono stack on screen and in print, tested in the browser suite with a negative control
- [x] #2 The print-only cheat sheet rule from LLS-138 is removed or kept with a reason, and every real cheat sheet still prints on one page (cheat-sheet-print.spec.ts)
- [ ] #3 Screenshots of a lecture code block before and after, on 1280x800 and 390x844, read by the founder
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Claimed 2026-12-24 by the platform overnight run (b4a01711); lane lls-143-code-font. LLS-167 has landed, so episode.css is free.

Evidence, 2026-12-24, from apps/web in the lane, `pnpm exec playwright test e2e/code-font.spec.ts` (11 tests: 5 pages at 2 sizes, plus 1 probe control), load under 16 and no other Playwright run at each start.

- TDD step 1, fail first: the spec was written before the rule. Its fail first output was not captured in the leg that wrote it; run (a) below is the same state (rule absent) and shows the same failure, so the test is seen failing for the right reason.
- The build spec's step 1 prediction ("Test 2 passes") was wrong: the control test asserts the block font before it breaks it, so it fails too and 11 failed, not 10.
- The full suites (`pnpm test`, `pnpm test:e2e`) run on hosted CI by the founder's ruling of 2026-12-24, not on this Mac.
- (a) Rule line deleted: 11 failed, not 10. The 10 page tests fail on screen with `Received: "monospace"` against the pre's `ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`. The 11th is the probe control, which also fails because its first line asserts the block font before it breaks it with `font-family: revert`.
- (b) Rule wrapped in `@media screen { }`: 10 failed, 1 passed. Each of the 10 passes on screen and fails in print (`Error: <page> in print`, received `monospace`); the control passes.
- (c) Rule restored: 11 passed of 11; `git diff --stat` on episode.css shows only the intended change (the rule moved from the print only `.sheet` rule to `.code-block pre code { font-family: inherit; }`, 3 insertions, 3 deletions).
- Also green: pnpm typecheck, pnpm build, `node ../../.github/scripts/rule-control.mjs lint` (734 rule lines, none overwrites a value never read).
- AC #2 evidence, 2026-12-24, builder's own run from apps/web with the LLS-138 print only rule removed: `pnpm exec playwright test e2e/cheat-sheet-print.spec.ts` gave 20 passed of 20 (10 cheat sheets on A4 and Letter), load 9.6 and no other Playwright run at the start. Not yet run, by the lane's instruction not to run full suites while another lane holds the gates: `pnpm test`, `pnpm test:e2e` (covers episodes.spec.ts and polish.spec.ts) and ci-local. Each stays to be run, one job at a time with load under 16, and recorded here before the first push.
- The lecture code block sits in the notes, so the test clicks Notes in the Lecture dialog before it reads the block.

Merged 2026-12-24 as d602c76 (PR #200, combined by founder ruling); hosted ci.yml green on head 2e2fe7a. Stays In Progress for AC #3 only: before and after screenshots at 1280x800 and 390x844 for the founder to read, held back overnight by the founder (no screenshots shown).
<!-- SECTION:NOTES:END -->

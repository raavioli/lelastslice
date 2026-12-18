---
id: LLS-138
title: >-
  Every cheat sheet prints on one page, and a print test covers every real
  episode
status: Done
assignee:
  - '@claude'
created_date: '2026-12-17T18:16:44Z'
updated_date: '2026-12-18T09:45:03Z'
labels:
  - web
  - content
milestone: m-1
dependencies:
  - LLS-134
priority: medium
ordinal: 146000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found 2026-12-17 during LLS-134 by a throwaway print spec that counts PDF pages exactly as apps/web/e2e/episodes.spec.ts does. On main e08b9c7 the MATH 101 cheat sheets of vectors, matrices, rounding and logarithms print on 2 pages on A4 and US Letter; a control at cc5212f (before the LLS-134 reformats) shows matrices, rounding and logarithms already printed on 2 pages, so this predates LLS-134. docs/specs/episode-pages.md and docs/architecture.md say a cheat sheet prints to one page, but only Essential Maths 1.1 and 1.2 are tested. Founder 2026-12-17: ticket it, build right after LLS-134.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A print test covers every real episode cheat sheet on A4 and US Letter, and fails today on the MATH 101 sheets that overflow
- [ ] #2 Every real cheat sheet prints on one page on both formats, print CSS first and content second, with no word changed without the founder
- [x] #3 docs/specs/episode-pages.md states the coverage
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Closed 2026-12-18 (session 1ebd1cc1). Landed: PR #169 (merge 89006f2; hosted runs 50286078770 failed e2e on Linux, sequences on 2 Letter pages, then 50289684018 7 of 7 on head 389c68c after the platform fix) and PR #170 (merge 7cb80ec, run 50292837314 7 of 7 on head 1d13a11, the platform claim narrowed and two scope tests).

What changed: a print only cheat sheet style (10 mm margin, two columns, body 9pt on 1.25, 6 cm figures, display formulas wrap, room for wrapped marks, 3pt under a step figure, exact letter widths and code in its block's font so Chromium on macOS and Linux agree to 0.6 mm); e2e/cheat-sheet-print.spec.ts finds every real episode on disk and checks width at the printable width and page count. Before: 5 of 8 sheets on 2 or 3 pages and sequences shrunk to 66.7 percent; after: 7 of 8 on one page at full size, softmax on 2.

AC1: the print test, which failed 10 of 16 on the base. AC3: docs/specs/episode-pages.md "Handout page", figures.md (6 cm on the sheet), architecture.md. Not ticked, with reason: AC2, math-101 softmax still prints on 2 pages; founder ruling 2026-12-18 exempts it by name in the test until LLS-139 trims it (3.4 mm over on A4, 17 mm on Letter).

DoD1 and DoD2: tests first; controls for the width check, the exemption (a fitting sheet, a stale name), the margin pin, the floor over every body line, column positions, the step figure gap in print and on screen, the image wait, the two platform rules and their scope. DoD3: hosted 7 of 7 on both heads; ci-local 15 of 15 before the first push. DoD4: on deploy/preview.sh from main 89006f2, vectors and sequences print on 1 US Letter page and softmax on 2, Print this sheet present, every figure loaded. DoD5: decision-32, Opus passes 1 to 3 plus Grok 4.7 High via Cursor beside pass 1 (clean on pass 2), and a fix only pass on 389c68c whose medium and lows #170 fixed. DoD6: not applicable, no course content. DoD7: as AC3. DoD8: lanes and branches removed; handover rewritten at close.

Follow ups filed: LLS-139 (softmax trim), LLS-142 (draw figures for 6 cm), LLS-143 (code blocks use the code font on screen). Measured on Chromium only; Firefox, Windows and the app's WebKit shells are not measured (spec says so).
<!-- SECTION:NOTES:END -->

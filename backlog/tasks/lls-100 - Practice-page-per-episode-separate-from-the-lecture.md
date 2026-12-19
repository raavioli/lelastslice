---
id: LLS-100
title: Practice page per episode, separate from the lecture
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-10T07:00:02Z'
updated_date: '2026-12-19T17:39:00Z'
labels:
  - web
milestone: m-1
dependencies:
  - LLS-84
priority: medium
ordinal: 111000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Split from LLS-84 (founder 2026-12-10). Separate the episode page list from the progress PARTS list (apps/web/src/progress/parts.ts) and add a Practice page that holds the practice check now inside the lecture; it links to the season test once LLS-70 lands.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The practice check moves from the lecture to its own Practice page, reachable from the lecture, with progress unchanged
- [ ] #2 The page list is no longer tied to the progress Part type, with tests
- [ ] #3 Playwright opens the Practice page from the lecture; the axe scan is clean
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Drafted 2026-12-19 by an Opus planner (read at main 4ddb138) and approved by the founder the same day with every recommended answer: Q1 tabs Lecture, Practice, Cheat sheet, Flash cards; Q2 the Roadmap unchanged at three parts; Q3 the Practice page links the season test only; Q4 the lecture keeps the tab plus a 'Practice check: N questions' link where the check sat. Build model: Opus, not Fable (founder 2026-12-19). Full plan: scratch/LLS-100/plan.md in the main checkout; summary: a page list (episode/pageList.ts, PageId = Part | 'practice') separate from the progress Part type, which stays lecture, handout, deck; a Practice page at /course/:school/:course/:episode/practice holding the practice check unchanged plus 'Take the season test: SEASON TITLE' and no mark button; LecturePage drops the check and links to it; windows store, routes, titles, e2e routes and axe lists read the page list; progress keys, the server and the Roadmap are untouched (AC1). Tests first with 7 negative controls. Size M.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
State at session 1c0763e8 close, 2026-12-19 23:10 IST. Lane .claude/worktrees/lls-100-practice-page, branch feat/lls-100-practice-page, base 99a61d5, 28 paths UNCOMMITTED. Built on Opus (founder: no Fable this session): vitest 1844 passed, Playwright episodes, testpage and accessibility 167 passed, 7 negative controls, ci-local 15 of 15. Review pass 1: Opus and Grok each 0 high, 1 medium, 3 low (scratch/LLS-100/review-*-pass1.md). The fix round (scroll reset on a page change in the Episode window, doc-6 accessibility spec to four pages, the Back test asserts the window, two stale comments) was stopped at close after its vitest run (1844 passed) and before the build and Playwright. Next: rerun build and the three Playwright specs, read each fix, one narrow review of the scroll fix, ci-local, founder read, PR. Measured 0.75 active hours.
<!-- SECTION:NOTES:END -->

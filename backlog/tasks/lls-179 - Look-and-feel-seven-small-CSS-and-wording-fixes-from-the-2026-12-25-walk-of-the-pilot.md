---
id: LLS-179
title: >-
  Look and feel: seven small CSS and wording fixes from the 2026-12-25 walk of
  the pilot
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-24T19:49:05Z'
updated_date: '2026-12-24T21:29:55Z'
labels:
  - web
dependencies: []
priority: low
ordinal: 186000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found 2026-12-25 by the Fable look and feel walk of the pilot at d602c76, at 390 by 844 and 1280 by 800, as a first time visitor (overnight plan, Step 2 item 6; full findings in scratch/platform-session/walk-2026-12-25.md). CSS and wording only: (1) no default browser outline round the campus map after Start here closes (iso.css); (2) Start here keeps its three actions on one row at 1280 (product.css, width 28rem); (3) the banner plane no wider than about two thirds of a phone (iso.css sky-plane clamp); (4) the lecture pager count sits on the buttons centre line on the window colour (episode.css); (5) Roadmap page links two to a row at 1280 (windows.css parts grid, its frame.css.test.ts pin); (7) the timeout message ends with a next step (EpisodePage.tsx, CampusPage.tsx); (8) the Roadmap season line names what to pick (CourseWindow.tsx and the tests and classroom.md that pin it). Fix 6 of the walk (the season 2 room name) is course content and is left to the curriculum session.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Each of the seven fixes has a test that fails without it, with its negative control
- [ ] #2 The walk measurements are repeated after the change at 390 by 844 and 1280 by 800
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
Claimed 2026-12-25 by the platform overnight run (b4a01711); lane lls-179-walk-fixes, cut after LLS-51 merges (both touch iso.css).

Six of the seven fixes (1, 2, 4, 5, 7, 8) merged 2026-12-25 as d91a372 (PR #202; hosted ci.yml green on head 73b113f, run 51665411026); pilot deployed to d91a372 (cd.yml run 51669430987, smoke 5 of 5). On the pilot: no map outline after Start here closes, and Close no longer wraps at 1280. Fix 3 (the banner plane on a phone) is held for the founder: two design calls, put as decision-52 (drafted, awaiting approval). AC #1 says seven, so it stays unticked until fix 3 is decided; AC #2 is met by the tests thresholds, not a printed table of every walk number. Full suites on hosted CI by the founder ruling of 2026-12-24.
<!-- SECTION:NOTES:END -->

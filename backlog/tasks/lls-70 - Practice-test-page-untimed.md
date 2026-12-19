---
id: LLS-70
title: Practice test page, untimed
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-07T09:38:49Z'
updated_date: '2026-12-19T07:18:33Z'
labels:
  - web
milestone: m-1
dependencies:
  - LLS-69
priority: high
type: feature
ordinal: 83000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
M1 piece 4b (docs/m1-plan.md). Reuse the practice check grading (apps/web/src/episode/check.ts) for a test page.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A learner opens a season test from the course window, answers every question kind in the sample bank and submits
- [ ] #2 The page shows the score and a review list; each miss links to the lecture its question comes from
- [ ] #3 The route is listed in the route tests; a Playwright spec takes a test end to end; the axe scan is clean
- [ ] #4 Demo: the founder takes a season test on a running stack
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
Drafted 2026-12-14 by an Opus planner (read at origin/main 1a04248) and approved by the founder the same day with every recommended answer.

(1) Findings. Every question kind already has a renderer (QuestionForm in apps/web/src/episode/PracticeCheck.tsx) and a grader (check.ts). Nothing on the web fetches a test today; the teacher's desk props open nothing. MATH 101 season 1 holds 76 questions and its final 47. Golden files exist for the server answers (server/tests/fixtures/test-sample-*.golden.json). LLS-84 changes EpisodePage.tsx, api.ts, episode.css and e2e/fixtures.ts, so this slice keeps its code in new files.

(2) What the learner sees. Addresses /course/:school/:course/seasons/:season/test and /course/:school/:course/test open a Test window (`Season test: <season>` or `Final exam: <course>`) in the reading place, loaded on demand; on a phone a full height sheet with its own tab. The Roadmap window links "Take the season test" under each published season and "Take the final exam" once any episode is published; nothing for a season or course with no test (decision-29). States: loading (status line), not found (inside the window), error (alert with Try again), not started (numbered fieldsets "Question 3 of 20", "0 of 20 answered" by Submit), answered (Enter in a number field does not submit; submitting with blanks shows "2 questions have no answer" with Submit anyway and a link to the first blank), scored (inputs lock, focus to "Your score: 14 of 20", a review list in text with the learner's answer, the right answer, and for each miss a link `Lecture: <episode title>` that opens the Episode window while the Test window keeps its score; "Take a new test" draws again). A non modal dialog named by its title, one h1; no sideways scroll at 390 or 1280 px.

(3) Slice and follow ups. This slice: the Test window and both addresses, every question kind, the score and review, the Roadmap links, QuestionInput pulled out of PracticeCheck unchanged. Follow up ticket (S): the teacher's desk props open the same addresses (iso canvas work). LLS-71, LLS-80 and LLS-100 keep their scope.

(4) Files and tests first. New: apps/web/src/testpage/ (api.ts, draw.ts, score.ts, attempt.ts, TestPage.tsx, testpage.css), windows/TestWindow.tsx, episode/QuestionInput.tsx, e2e/testpage.spec.ts, e2e/serveTests.ts. Changed: windows/store.ts, WindowHost.tsx, WindowsProvider.tsx, CourseWindow.tsx, routePaths.ts, check.ts (replyText), episode/fixture.ts (composeTest), e2e/routes-list.ts, e2e/accessibility.spec.ts, docs/specs/practice-tests.md, docs/specs/classroom.md, docs/architecture.md. Unit: draw (cap, bank, every episode, seeded), score (blank is a miss, an untouched order counts as answered, misses carry their episode), replyText per kind, store round trips and old saved state, composeTest against the golden file, route table agreement. Page: every state above. Mocked e2e: season 1 from the Roadmap with one miss and the lecture round trip, the final by keyboard alone, 404 and 500, 390 and 1280, axe on the scored state; the accessibility scan covers every real test. Negative controls: Enter submits, a blank counts right, no focus move to the score, a link for a planned season, a route left out, an extra field in composeTest.

(5) Founder answers (2026-12-14, as recommended). Q1 a fresh draw of up to 20 questions spread across the episodes, "Take a new test" draws again. Q2 its own Test window. Q3 answers in progress kept in sessionStorage until a new test. Q4 the final exam is in this slice; the teacher's desk is a follow up. Q5 submitting with blanks is allowed; blanks count as misses.

(6) Risks. Conflicts with LLS-84 (new files only). A sixth window kind changes saved state lls.windows.v1 and adds a phone tab. An order question can never be blank (say so in the spec). Before the catalogue loads a miss link falls back to "Lecture". Float answers use answerText's tolerance text. The AC4 demo needs deploy/preview.sh and meets the LLS-89 flake.
<!-- SECTION:PLAN:END -->

---
id: LLS-68
title: Course card in the course window
status: Done
assignee:
  - '@claude'
created_date: '2026-12-07T09:38:42Z'
updated_date: '2026-12-12T07:17:42Z'
labels:
  - web
milestone: m-1
dependencies:
  - LLS-67
priority: high
type: feature
ordinal: 81000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
M1 piece 3b (docs/m1-plan.md). apps/web/src/windows/CourseWindow.tsx shows title, school, seasons and roadmap; no web code renders prerequisites. Show a course card above the roadmap.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The course window shows the code, summary and kitchen picture with alt text when the course has them
- [x] #2 Requires lists each prerequisite: a link that opens its course window when the course is on the campus, plain text when it is not
- [x] #3 A Playwright spec covers the card and the links, and the axe scan of the window is clean
- [x] #4 Demo: the founder opens a course with prerequisites on a running stack and follows a Requires link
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Drafted 2026-12-09 overnight by an Opus planner (read at origin/main 30d96f9); awaiting the founder's approval before any code.

1. What the learner sees. On /course/:school/:course the Roadmap window shows, under the title and school, the course code, the summary and the kitchen picture (an img with the catalogue's alt text), each only when the catalogue has it. A course with no card fields and no prerequisites shows no card and no empty heading (every real course on main today). With prerequisites, a "Requires" list names each one: a prerequisite in the served catalogue is a link to `/course/<school>/<slug>` titled by the course title; following it shows that course in the same window, the address follows, Back returns, and keyboard focus stays in the window. A prerequisite slug not in the catalogue shows as plain text.

2. In this slice: the Course type in apps/web/src/catalogue.ts gains code, summary and kitchenPicture {src, alt}; the card and the Requires list; the fixtures composeCatalogue and serveRealCourses mirror LLS-67's fields and picture route (and sort prerequisites by slug as the server does); docs. Later slices: card fields on real courses (content: Fable draws, Opus checks), a card on the map or whiteboard, "Required by", prerequisite done state, author order for Requires, dropping "MATH 101:" from the title once a code exists.

3. Files: apps/web/src/catalogue.ts, windows/CourseWindow.tsx (or a new CourseCard.tsx), windows/courses.ts, windows/windows.css, episode/fixture.ts, e2e/fixtures.ts, new e2e/course-card.spec.ts, e2e/accessibility.spec.ts, docs/specs/course-card.md, docs/specs/classroom.md, docs/architecture.md. Tests first, each seen failing: unit (fields render with alt; missing fields render nothing; link hrefs; follow, address and Back; focus stays; unknown slug is plain text), a fixture unit test, negative controls (every prerequisite a link; alt dropped), Playwright on realCatalogue with one course given card fields and a prerequisite, an axe scan. Then ci-local by scope and the demo.

4. Questions for the founder, with the recommended answer:
Q1 Card placement: under the title and school, before the season test picker (recommended), or between the picker and the Roadmap heading.
Q2 Demo data: no course on main has card fields or prerequisites; demo on a scratch copy of courses outside the repo where sample gets card fields and requires essential-maths, so the PR changes no content (recommended).
Q3 The plain text case cannot occur in the running app today (the server refuses an unknown prerequisite and buildCampusLayout throws); build it anyway, unit test it only, do not relax the layout throw (recommended); confirm a unit test satisfies AC 3.
Q4 Link text: the title alone (recommended; the math-101 title already starts with "MATH 101:").

5. Risks: focus lost when the window re-renders on a link (needs its own focus target and test); fixture drift from the server's prerequisite order; an SVG with a big viewBox overflowing a window or phone sheet (cap width); heading order inside the window (h3 then h4) for axe.
<!-- SECTION:PLAN:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-10T07:00:12Z

---

Founder 2026-12-10: plan approved with the recommended answers: Q1 card under the title and school, before the season test picker; Q2 demo on a scratch copy of courses outside the repo (sample gets card fields and requires essential-maths), the PR changes no content; Q3 the unknown prerequisite case is unit tested only, the layout throw stays; Q4 link text is the title alone.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
PR #142, landed as 1c08146 (2026-12-12). Card with code, summary and kitchen picture; Requires links by title; Back announces the returning course (fix from the second cross model review, Grok). Founder demo done 2026-12-12. Active hours 1.22 (measure.py, h15) against 4 to 6 estimated.
<!-- SECTION:FINAL_SUMMARY:END -->

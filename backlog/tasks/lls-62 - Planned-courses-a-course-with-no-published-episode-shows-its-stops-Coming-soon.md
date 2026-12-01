---
id: LLS-62
title: >-
  Planned courses: a course with no published episode shows its stops Coming
  soon
status: To Do
assignee: []
created_date: '2026-11-30T13:23:56Z'
labels:
  - packages
  - server
  - web
dependencies: []
priority: high
type: feature
ordinal: 74000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Product path step 1 (scratch/platform-session/kickoff.md). A planned course is a `courses/<slug>/course.json` whose seasons list no published episode yet ("episodes": []), with a roadmap.json whose stops are all coming stops (title and lesson, the shape roadmap.json already has). Today the format refuses it: schemas/course.json needs one episode per season, and validate.ts needs a season test.json and a final test.json. The campus must show such a course in its school with every stop Coming soon. Unblocks MATH 101 (decision-24) and the rule that only courses with a folder show (decision-25). Out of scope: any file under `courses/<slug>/` (content session); the campus.json rule for content PRs (LLS-63).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 course-format: a course.json whose seasons have no episodes, with a roadmap.json of coming stops and no season or final test.json, validates; seasons still needs at least one entry
- [x] #2 course-format: a season with no published episode and no stops in roadmap.json is refused, with a negative control: by its own error code planned-season-no-stops when roadmap.json or the season's entry is missing, and by the schema when the season's stops list is empty (the roadmap schema already needs one stop per season); a published season after a planned one is refused with season-out-of-order (decision-30)
- [x] #3 server: a planned course loads; /api/catalogue lists it with its seasons and no episodes, and /api/courses/{course}/roadmap returns every stop as coming; tests in server/tests
- [x] #4 web: the Course window shows every stop of a planned course as Coming soon, the campus classroom draws it, and no stop is offered as today; unit tests and a Playwright check whose control fails
- [x] #5 The specs that describe the course format and the classroom say what a planned course is
- [x] #6 Demo: a running stack serving a planned course fixture from a scratch COURSES_DIR, with the founder steps checked before the gate
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

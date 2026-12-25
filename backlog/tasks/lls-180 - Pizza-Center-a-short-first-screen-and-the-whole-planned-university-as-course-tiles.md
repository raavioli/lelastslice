---
id: LLS-180
title: >-
  Pizza Center: a short first screen and the whole planned university as course
  tiles
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-25T06:33:07Z'
updated_date: '2026-12-25T07:23:45Z'
labels:
  - web
dependencies: []
ordinal: 187000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder request 2026-12-25: the Pizza Center (the product page, /place/pizza) shows every feature in long prose and only the maths courses; it should help a visitor understand what the platform is and what they are signing up for, with placeholders for planned courses. Spec: docs/specs/product-page.md, with founder rulings: code and title only on tiles; Live means an episode can be opened, with its count.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The first screen states what Le Last Slice is, how it teaches and what is live now within the word budget of the spec, at 1280 by 800 and 390 by 844
- [ ] #2 All 8 schools and 67 planned courses of courses/ai-engineering/docs/outline.md show as tiles marked Live, Being written or Planned; a test fails when plan.ts drifts from outline.md
- [ ] #3 Page prose is within the spec word budget and the page height target is measured and reported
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
Reviewed by Fable in four passes and Grok once; every medium fixed. Two optional test lows left open, neither gives a false pass today: (1) browser test 1d counts school blocks as at least PLAN.length, which stops catching a missing school once a live course outside the plan adds a block; assert the exact count then. (2) 1d finds the summary words by position (span:last-child); a class on the words span would name it. Out of scope: test.png, roadmap.png and campus.png (about 580 KB) still ship unused; MATH 101 reads "7 episodes live" because it has no roadmap.json (curriculum session).
<!-- SECTION:NOTES:END -->

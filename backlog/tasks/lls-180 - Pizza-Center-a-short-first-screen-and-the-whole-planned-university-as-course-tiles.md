---
id: LLS-180
title: >-
  Pizza Center: a short first screen and the whole planned university as course
  tiles
status: Done
assignee:
  - '@claude'
created_date: '2026-12-25T06:33:07Z'
updated_date: '2026-12-25T08:23:14Z'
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
- [x] #1 The first screen states what Le Last Slice is, how it teaches and what is live now within the word budget of the spec, at 1280 by 800 and 390 by 844
- [x] #2 All 8 schools and 67 planned courses of courses/ai-engineering/docs/outline.md show as tiles marked Live, Being written or Planned; a test fails when plan.ts drifts from outline.md
- [x] #3 Page prose is within the spec word budget and the page height target is measured and reported
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reviewed by Fable in four passes and Grok once; every medium fixed. Two optional test lows left open, neither gives a false pass today: (1) browser test 1d counts school blocks as at least PLAN.length, which stops catching a missing school once a live course outside the plan adds a block; assert the exact count then. (2) 1d finds the summary words by position (span:last-child); a class on the words span would name it. Out of scope: test.png, roadmap.png and campus.png (about 580 KB) still ship unused; MATH 101 reads "7 episodes live" because it has no roadmap.json (curriculum session).

Landed: PR #205 merged as 598bbbd (head ab95c22; hosted ci.yml green on that head, run 51749707690; main ci 51751498248 and cd 51753509536 green). Pilot deployed to 598bbbd: smoke 5 of 5, live check 75 of 75, walk 57 routes at 2 sizes, 0 failed. On the pilot at 1280 and 390: 8 schools, only Mathematics open, 68 tiles (67 planned plus Essential Maths and Stats), 2 live and linked, 66 planned; hero "Open now: 2 courses, 9 episodes." Page 2955 px at 1280 and 3543 px at 390, 537 words. First PR head 14f8f1a failed 3 e2e tests (places.spec Pizza Center, axe /place/pizza) that read the place blurb the page dropped; fixed in ab95c22 by making the lead the place blurb, one source. DoD 1 left unchecked: unit tests were red before the code, but the browser tests were written after it and only controlled afterwards. DoD 8 waits for the handover memory at session close.
<!-- SECTION:NOTES:END -->

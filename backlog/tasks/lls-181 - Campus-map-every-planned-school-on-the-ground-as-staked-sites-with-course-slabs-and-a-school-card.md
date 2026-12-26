---
id: LLS-181
title: >-
  Campus map: every planned school on the ground, as staked sites with course
  slabs and a school card
status: Done
assignee:
  - '@claude'
created_date: '2026-12-26T04:12:55Z'
updated_date: '2026-12-26T08:36:14Z'
labels:
  - web
dependencies: []
ordinal: 188000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The founder wants the campus map to show the whole planned university, as the Pizza Center does (LLS-180). Each plan school with no drawn school takes a staked site on the lawn, with one stone slab per planned course; an open school shows its courses still to come as slabs in its yard. A click, Enter or Space opens a school card on the map listing each course with its code, title and Planned. Names in the far band on laptops, codes under 600 px. Data comes from apps/web/src/product/plan.ts, no second copy. Founder rulings 2026-12-25: all 8 schools on the map, using lawn sites when no free slot is left; a click opens the card on the map, with a link to the Pizza Center. The build spec moves into backlog/docs/specs in this ticket pull request.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 All 8 plan schools show on the campus map at 1280 and 390: Mathematics as the drawn school with its planned courses as slabs in its yard, the other 7 as staked sites with one slab per planned course
- [x] #2 Click, Enter or Space on a site opens its school card on the map with every course code and title marked Planned and a link to the Pizza Center; hover and focus show the name in the tooltip; axe passes at 390 and 1280
- [x] #3 The /demo far band stays under the render budget CEILING of 3140 elements, measured and reported, with the design draw and item ceilings updated by their own tests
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
Landed: PR #206 merged as a064611 (head 3fff2c2; hosted ci.yml green on that head, run 51918319868; main ci 51919816838 and cd 51921534050 green). Pilot deployed to a064611: smoke 5 of 5, live check 75 of 75, walk 57 routes at 2 sizes, 0 failed. Measured on the pilot live campus: 7 planned sites at 1280 and 390, names 7 of 7 at 1280 and 6 of 7 at 390, the Machine Learning card opens at both. On /demo: far band 3115 against CEILING 3140, names 7 of 7 at 1280 and 5 of 7 at 390 (founder accepted 5 on a phone, 2026-12-26). Founder rulings 2026-12-26: planned names outrank amenity names with a code fallback, open school names stay above; Mathematics slabs on a front strip, darker stone. Reviewed by Fable in four rounds and Grok once, no high or medium left. DoD 1 left unchecked: some world tests and catalogue.spec.ts were written after the code (stated in doc-17); every tagged rule has a live control. DoD 8 waits for the handover memory at session close.
<!-- SECTION:NOTES:END -->

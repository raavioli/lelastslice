---
id: LLS-184
title: >-
  Campus: an Icograms stadium as the first picture piece, with a private file
  store and the licence guards
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-26T17:09:45Z'
labels:
  - web
dependencies: []
ordinal: 191000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Decision-54: the founder adopts Icograms (icograms.com) 2:1 isometric art on the free Basic licence while Le Last Slice charges nobody, and buys the paid licence on the way to market. Founder ruling 2026-12-26: prove it on one piece first, the stadium, which is out of proportion today (26 by 18 units, near 4 times the Pizza Center). The Basic licence forbids commercial use, forbids changing the art in shape or colour, forbids transferring it, and requires a credit link to icograms.com. This repository is public, so no export is ever committed here: the files live in a private repository and are fetched at build time with a read only key; without the key the build keeps the drawn stadium. The founder exports each picture, signed in, since Icograms has no API; Basic PNG exports stop at 800 pixels. Guards after Pagodux decision-89: a checksum per file, a non-commercial flag per asset in a manifest, and a check that refuses a build marked commercial while a flagged asset remains. The founder judges the mixed look on the pilot before any course building of LLS-182 uses Icograms.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 No Icograms export is in raavioli/lelastslice; the files sit in a private repository, the web build and the hosted CI fetch them with a read only key, and without the key the build keeps the drawn stadium and says so
- [ ] #2 The campus places a picture on its grid: anchored to its footprint, in the depth order, clickable and focusable by its footprint, with tests for each
- [ ] #3 Guards, each with a negative control: a checksum per file fails on any change, every Icograms asset carries a non-commercial flag in the manifest, and a build marked commercial is refused while a flagged asset remains
- [ ] #4 Every page that shows Icograms art carries a visible credit link to icograms.com; axe passes at 390 and 1280
- [ ] #5 The stadium is the Icograms picture, at a footprint in proportion with the other places, live on the pilot for the founder to judge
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

---
id: LLS-51
title: >-
  Campus: no visible focus ring on the smallest campus buttons at whole campus
  zoom
status: Done
assignee:
  - '@claude'
created_date: '2026-11-16T14:47:00Z'
updated_date: '2026-12-24T20:53:24Z'
labels:
  - web
dependencies:
  - LLS-45
priority: medium
ordinal: 64000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The LLS-27 learner walk on 2026-11-15 tabbed the home page at whole campus zoom: 26 of 29 tab stops use the campus SVG ring, and on the smallest buttons (season test 9 by 6 px, final exam, TA, whiteboard) no ring could be seen in cropped screenshots. Axe does not check this (WCAG 2.4.7, focus visible). The campus is being rebuilt by LLS-45, so check it there first.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every focusable campus button shows a visible focus indicator at every zoom band, shown by a Playwright test that fails when the ring is removed
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Claimed 2026-12-24 by the platform overnight run (b4a01711); lane lls-51-focus-ring, on the peninsula campus (LLS-171 slices 1 and 2 landed at d602c76).

Merged 2026-12-25 as 09fb079 (PR #201; hosted ci.yml green on head 0f9598a, run 51659909188); pilot deployed to 09fb079 (cd.yml run 51664463070, smoke 5 of 5). On the pilot, no ring before Tab, and 8 of the first 8 map stops showed the ring at 1280 and at 390. Full suites on hosted CI by the founder ruling of 2026-12-24. Open lows in the PR body: the desk folder tooltip covers the ring top side; above the sky layer rests on source order; the paint unit test locks only the ink line.
<!-- SECTION:NOTES:END -->

---
id: LLS-43
title: 'Windows: Escape can close a window the learner cannot see'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-11 20:14'
updated_date: '2026-11-16 14:47'
labels:
  - web
  - accessibility
dependencies: []
priority: medium
ordinal: 57000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found by the LLS-5.5 review, pass 4 (2026-11-12). Tab moves through windows in page order and keyboard focus does not bring a window forward, so focus can sit in a window covered by another (possible on main already, against WCAG 2.4.11 Focus Not Obscured). After LLS-5.5, Escape acts on the window that holds focus, so with Registration maximised over Notes and focus tabbed into Notes, the first Escape leaves the box and the second closes Notes, which the learner cannot see. A window behind also keeps its dimmed title while it holds focus (windows.css:10). LLS-5.5 tried bringing a window forward on keyboard focus and removed it, because it pushed extra history entries on close (3 instead of 1).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A window that receives keyboard focus is visible to the learner, by bringing it forward without adding history entries or by another means the founder picks, shown by a Playwright test
- [x] #2 Closing a window still adds exactly one history entry, as the LLS-5.5 test asserts
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Related, from the LLS-5.5 review pass 6 (reproduced in Chromium): when a front window closes and another window comes to the front, the closing window hands focus back to its opener, then the new front window takes focus into itself, so the opener (for example the campus building that opened a Place window) does not keep focus. Pre-existing on main. A fix for this ticket should decide where focus belongs on close together with visibility.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed in PR #95 (merge 868a53a), 2026-11-16. A window that gets keyboard focus while another covers it comes to the front and the address follows by a replace; Escape and F6 act on the front window; closing adds exactly one history step. The intermittent windows.spec.ts:121 failure was an app race (a stale focus effect), reproduced by two browser tests that fail without the fix. Founder call 16: raise by replace kept. DoD 3 is not checked: full local CI passed 32 of 33 steps, and the one failure, board-check.test.sh, is red on main 46a69cc too and is fixed by LLS-48. DoD 6 does not apply (no course content).
<!-- SECTION:FINAL_SUMMARY:END -->

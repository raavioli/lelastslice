---
id: LLS-96
title: Escape on the course list loses focus on Linux Chromium
status: Done
assignee:
  - '@claude'
created_date: '2026-12-08T16:39:23Z'
updated_date: '2026-12-10T06:39:54Z'
labels:
  - web
dependencies: []
priority: high
ordinal: 108000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found by the decision-39 CI trial: e2e/windows.spec.ts:384 "a 1280x800 window, Escape on the course list leaves the list first, open or shut, and never closes the window with it" fails on GitHub hosted ubuntu-24.04-arm in 2 of 2 runs (expect(notes).toBeFocused() at line 401, dialog "Notes with the TA", 5 s timeout) and passes on macOS. Likely a real Linux Chromium focus difference, not a flake (2 of 2; inference).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The cause is measured on Linux (a container or the hosted runner), and the fix is in the app or the test with the reason stated
- [x] #2 The test passes on Linux in 3 consecutive runs and still passes on macOS
- [x] #3 If the app was wrong, a learner on Linux keeps focus in the notes window after Escape, shown in a browser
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged as PR #139 (737de42) on 2026-12-10: on Linux Chromium the Escape press that shuts the native course list never reaches the page, only its release (measured with a capture probe in mcr.microsoft.com/playwright:v1.64.1-noble); WindowHost now treats an Escape release on a select in the front window, with no press seen, as the shutting Escape and moves focus to the window; one press covers one release; forgotten on window blur only. 7 unit tests with controls; hosted CI run 48371821536 6 of 6 green; ci-local 15 of 15; Opus no high or medium (a focusin variant was reverted after it made one Escape take two steps). Measured in headless Chromium on Linux and macOS only.
<!-- SECTION:FINAL_SUMMARY:END -->

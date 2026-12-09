---
id: LLS-94
title: >-
  MATH 101 episode 2, Matrices: a chart turns one list of numbers into another,
  and the shapes must fit
status: Done
assignee: []
created_date: '2026-12-08T16:00:15Z'
updated_date: '2026-12-09T10:00:30Z'
labels:
  - content
dependencies:
  - LLS-79
ordinal: 106000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-36 order, episode 2. Founder picked pitch 1, The Chart With No Mushroom Column, with Grok's fixes, on 2026-12-08, and ruled the episode is built end to end without the founder, who reviews it when ready (text, figures, cheat sheet, deck, test, app run, then video). Facts, outline and pitches: scratch/content-session/math101-ep2-matrices/.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 ticket.json facts are sourced and every worked number is computed by a script with a failing control
- [x] #2 Lecture, handout, deck and test drafted by Fable from the chosen pitch; Opus and Grok review until a pass finds no high or medium finding
- [x] #3 Figures in the illustration kit style; deck figures hide the answer their card asks; every figure checked against its alt text
- [x] #4 The handout prints on about one A4 page, measured by printing it
- [x] #5 The course validator, ci-local and a run of the episode in the app pass
- [x] #6 The founder reviews the episode and approves it, or comments become the next round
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
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged as PR #132 (a23073b) on the founder's "merge and push", 2026-12-09. Final round: panels 8 and 13 say each multiplication once, deck cards 1 and 10 and the joined chart figure match, panel 4 promises the method after the first scores. Reviews: Opus twice, Grok once (ask mode) to no high or medium; the check on the last low fixes was Opus only, Grok out of weekly usage. ci-local 19 of 19 at 4038d39 (GitHub CI has no runner, LLS-95). App run on main a23073b: the new strings on the lecture page, 19 figures, 0 broken. Lane removed, branch deleted locally and on origin. DoD 8 handover memory is written at session close.
<!-- SECTION:FINAL_SUMMARY:END -->

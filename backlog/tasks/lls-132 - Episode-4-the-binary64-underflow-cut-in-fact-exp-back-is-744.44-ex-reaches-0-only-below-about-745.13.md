---
id: LLS-132
title: >-
  Episode 4: the binary64 underflow cut in fact exp-back is -744.44; e^x reaches
  0 only below about -745.13
status: Done
assignee:
  - '@claude'
created_date: '2026-12-17T03:17:00Z'
updated_date: '2026-12-18T12:20:33Z'
labels:
  - content
  - bug
dependencies: []
priority: medium
ordinal: 137000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
MATH 101 episode 4 (logarithms), fact exp-back in courses/math-101/episodes/logarithms/ticket.json, says: in binary64 the limits are about -744.44 and 709.78. Measured 2026-12-17 in Python: math.exp(-745.0) is 5e-324, not 0; math.exp(-745.13) is 5e-324 and math.exp(-745.14) is 0.0. -744.44 is ln 2^-1074, the log of the smallest positive binary64 value; e^x rounds to 0 only below ln 2^-1075, about -745.13. The same fact gets fp32 right by that rule (-103.97, the log of 2^-150), so its two numbers disagree. git grep on main finds -744.44 in this one place; the app does not render ticket.json, so no learner text carries it, but drafters and checkers work from it (episode 4's parked video, LLS-120, among them). Found by the curriculum session while checking episode 6's underflow fact (LLS-125). Founder approved opening it 2026-12-17.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A check that computes the cut from scratch (ln 2^-1075, and math.exp either side of it) fails on the current fact, run and seen failing
- [x] #2 Fact exp-back gives the binary64 underflow cut as about -745.13, the log of 2^-1075, stated by the same rule as its fp32 cut, and keeps -744.44 only if it says what that number is
- [x] #3 The class is swept: every course file, episode 4 figure, notes, deck, test and the parked video's script on its branch are searched for -744.4 and for an underflow cut, and each hit is fixed or listed
- [x] #4 The validator passes on courses/, and Opus reviews the changed fact
- [x] #5 Lands by PR with a green hosted run on its head; the parked episode 4 video (LLS-120) is not touched
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Approved by the founder 2026-12-18. (1) Lane .claude/worktrees/lls-132-underflow-cut, branch fix/lls-132-underflow-cut. (2) Failing check first: scratch/content-session/lls-132/check-underflow-cut.py computes ln 2^-1075 and ln 2^-150, checks math.exp is positive just above each cut and 0 just below, and asserts fact exp-back states -745.13 and -103.97; run on the current fact, seen failing on -744.44. Not committed (episode 6 precedent); its output goes in the PR body. (3) Fix: the binary64 sentence of exp-back gives -745.13, the log of 2^-1075, and 709.78, the log of the largest binary64 value, with math.exp(710.0), math.exp(-745.0) and math.exp(-746.0); -744.44 is dropped. (4) The check passes; negative control restores -744.44 and sees it fail; the validator passes on courses/; ASCII and dash scan. (5) Class sweep done before the plan: no other file on main, on feat/lls-120-ep4-video or in its lane states the binary64 cut; listed in the PR body. (6) Review: Opus (lls-reviewer) on the maths and Grok through Cursor, one shared brief, lane hashed before and after; Gemini skipped. (7) Not applicable: ci-local (course text alone), DoD4 (apps/web and server never read ticket.json, measured), spec docs (none state the fact). (8) Shown uncommitted, PR on approval, merge on merge and push after a green hosted run on the exact head.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
PR #167, landed as 61a59e4 (hosted run 50268895039, 7 of 7 jobs green on head b241a19). Fact exp-back now gives the binary64 cut as about -745.13, the log of 2^-1075, the same rule as its fp32 cut; -744.44 dropped. AC1: scratch check (scratch/content-session/lls-132/check-underflow-cut.py, not committed, founder approved plan) failed 2 of 7 on the old fact, passes 7 of 7; negative control fails the same 2. AC3: sweep of courses, packages, apps, docs on main, feat/lls-120-ep4-video and its lane found no other binary64 cut statement apart from episode 6, which already says -745.13. AC4: validator passes, with a planted unknown source control (exit 1). Review: Opus no high or medium, 2 lows fixed once with labelled checks and one more Opus pass with no findings; Grok 4.7 xhigh via Cursor no findings; lane hash unchanged. DoD4 and DoD7 ticked as not applicable: apps/web and server never read ticket.json (0 references), and no doc states this fact. ci-local exempt (course text alone). DoD8 not ticked: the handover memory is rewritten at session close.

DoD8: lane and branches removed after merge; the curriculum handover memory was rewritten at the close of session d615a209 (2026-12-18).
<!-- SECTION:FINAL_SUMMARY:END -->

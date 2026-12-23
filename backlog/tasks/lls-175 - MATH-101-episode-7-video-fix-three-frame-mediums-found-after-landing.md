---
id: LLS-175
title: 'MATH 101 episode 7 video: fix three frame mediums found after landing'
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-22T17:04:19Z'
updated_date: '2026-12-23T06:01:17Z'
labels:
  - content
dependencies: []
ordinal: 183000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A read only Gemini frames audit of the landed episode 7 video (one still per scene, 65 stills), 2026-12-22: scratch/content-session/rework/lls-140/audit-lows-frames-gemini.md (0 high, 3 medium, 11 low). Verified by the curriculum session on the stills: A3, scene s56 shows the code "return math.log(one / chance)", not valid Python; the lecture code says math.log(1 / chance) (packages/video/episodes/math-101/surprise/scenes.py s56, added in ea7617b; probable cause: the no numeral before it is spoken rule, test_surprise_rules.py spoken_numerals, applied to code). A2, scene s52: the LOG LIKELIHOOD card shows no value, only a stray stroke. A1, scene s12: the 1/2 leader ends on the stand foot, not on the 1/2 mark (unverified). Live on the pilot since 301fbe5. Fix needs a surprise video rebuild (build cache kept in scratch/content-session/demo/build-cache/lls-140) and a rule decision: allow numerals inside code, or keep words. Not started; for the founder to order.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A1 to A3 fixed or reported false with the still as evidence
- [ ] #2 Code on screen is valid Python and matches the lecture code
- [ ] #3 surprise.mp4 length equals lecture.json durationSeconds; tests pass; review until no high or medium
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
Founder ruling 2026-12-23 (panel, curriculum session lelastslice-10): code shown on screen is exempt from the no numeral before it is spoken rule; on screen code reads exactly as the lecture code (math.log(1 / chance)); the rule still applies to labels and tags. Next session: fix s56 and s52 (and check A1, s12), adjust test_surprise_rules.py so code is exempt with a test that pins it, rebuild episode 7, review, PR.

Claimed 2026-12-23 by the curriculum session lelastslice-f1 (founder order); lane lls-175-ep7-video-fix.
<!-- SECTION:NOTES:END -->

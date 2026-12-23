---
id: LLS-175
title: 'MATH 101 episode 7 video: fix three frame mediums found after landing'
status: Done
assignee:
  - '@claude'
created_date: '2026-12-22T17:04:19Z'
updated_date: '2026-12-23T07:23:39Z'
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
- [x] #1 A1 to A3 fixed or reported false with the still as evidence
- [x] #2 Code on screen is valid Python and matches the lecture code
- [x] #3 surprise.mp4 length equals lecture.json durationSeconds; tests pass; review until no high or medium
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Founder ruling 2026-12-23 (panel, curriculum session lelastslice-10): code shown on screen is exempt from the no numeral before it is spoken rule; on screen code reads exactly as the lecture code (math.log(1 / chance)); the rule still applies to labels and tags. Next session: fix s56 and s52 (and check A1, s12), adjust test_surprise_rules.py so code is exempt with a test that pins it, rebuild episode 7, review, PR.

Claimed 2026-12-23 by the curriculum session lelastslice-f1 (founder order); lane lls-175-ep7-video-fix.

Plan, approved by the founder 2026-12-23 (spec by Opus, build by Sonnet, decision-46). All in packages/video, lane lls-175-ep7-video-fix. Tests first, each seen failing for the right reason.

1. A3, s56 (scenes.py): the second code line reads "    return math.log(1 / chance)", as lecture.json's code. test_surprise_rules.py: (a) new test, every s56 text line that starts with "def " or "    return" is a line of the lecture code (the "source" of lecture.json's code cells), so it fails on main; (b) early_numerals skips a text whose name is exactly a line of the lecture code (founder ruling: on screen code is exempt, labels and tags are not); (c) negative control: a code like line not in the lecture code, such as "    return math.log(2 / chance)", drawn in s56 before 2 is spoken, is still flagged.
2. A2, s52: remove the loose "-" text, its show_minus fade and the stray three point line. The card is score-card-blank faded in at "likelihood", cross faded to score-card-minus (episode 5 kit: a red bar then a scribble, a number below zero, no numeral) at "negative"; it stays the minus card to the end, since the card is the log likelihood and the surprise is the marker on the doubt track, whose slide at "minus it" is unchanged. Test: at the end of s52 score-card-minus is drawn at alpha above 0.5, and no line record lies inside the card's bounds; it fails on main.
3. A1, s12: the 1/2 leader starts at the 1/2 mark like the other four leaders (leader default extra 8, not 40). Test: the 1/2 leader's first point is within 4 px of gauge_xy(cx, cy, r, 0.5, 8); it fails on main.
4. Then the lead (not the builder): the fast video suite, rebuild surprise.mp4 from the lls-140 build cache and check its length equals lecture.json durationSeconds, stills of s12, s52 and s56 read, review by decision-32 (Opus plus a Gemini cross pass), ci-local, PR, hosted CI; the founder merges.

Curriculum session lelastslice-f1, 2026-12-23: built test first on Sonnet from the approved plan (46,072 tokens). Five tests in packages/video/tests/test_surprise_lls175.py: with main scenes the three scene tests fail; two negative controls (a non lecture code line, a tag carrying a lecture code line) each seen failing. Review: Opus clean; Gemini round 1 1M 2L (the M: the default 8 unit gap put the 1/2 leader start 3 units inside the stand post; fixed with extra=0 and a test), round 2 0M 1L (stale docstring, fixed). Video suite 903 passed 8 skipped; ci-local 5 of 5 in scope; surprise.mp4 rebuilt 736.4 s, equal to lecture.json. PR 191 hosted CI 7 of 7 on 49960f5; merged c9c3562 on the founder merge and push; ci.yml run 51272581587 and cd.yml run 51274574333 on c9c3562; deployed with the new surprise.mp4 (served sha1 2c1697066710, previous file kept as a hard link at scratch/content-session/demo/old-media-5e9577d); smoke 5 of 5; live check 75 of 75 at 12:53 IST.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Episode 7 video: s56 code reads math.log(1 / chance) (on screen code is exempt from the numeral rule only as plain text that is a line of a lecture code block); the s52 LOG LIKELIHOOD card is the minus scribble card; the s12 1/2 leader starts at its tick, clear of the stand post. Merged c9c3562 (PR 191), deployed and live.
<!-- SECTION:FINAL_SUMMARY:END -->

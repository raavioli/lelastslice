---
id: LLS-174
title: >-
  MATH 101 episodes 6 and 7: fix the open lows from the final checks, no story
  change
status: Done
assignee:
  - '@claude-curriculum'
created_date: '2026-12-22T14:49:28Z'
updated_date: '2026-12-23T05:43:16Z'
labels:
  - content
dependencies: []
ordinal: 182000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The final checks of episodes 6 (LLS-160) and 7 (LLS-140) left lows. Episode 7 list rebuilt by a read only Gemini text audit, 2026-12-22: scratch/content-session/rework/lls-140/audit-lows-text-gemini.md (0 high, 0 medium, 20 low). Episode 6: the gauge 1/2 mark is hidden behind the stand post in s60, and the s12 tag "times e, the other way" does not match the voice "cut by e". Scope: episode 7 fixes A1, A2, A3 (notes only), A4 to A12, and the wording lows A15 and A17 to A20 where they sit in notes, deck or handout; episode 6 s12 tag and s60 mark, with a softmax video rebuild (narration unchanged). Out of scope, left for the founder: any change to voiced story text or captions (A3 story, A14, A15 story), and A13 (the cheat sheet wording after the founder ruled to drop swap the rows). Lane lls-174-ep67-lows, preview on port 8303, uncommitted for the founder.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every in scope finding is fixed or reported as false with evidence
- [x] #2 No voiced story text or caption changes; ffprobe of softmax.mp4 equals lecture.json durationSeconds
- [x] #3 Episode 7 cheat sheet still prints on one A4 and one Letter page with 40 px slack
- [x] #4 Review until no high or medium; course-format, video fast suite and validator pass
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
Curriculum session lelastslice-10, 2026-12-22, built and reviewed in lane lls-174-ep67-lows (uncommitted), preview <http://localhost:8303>. Reviews: round 1 Fable 0 high 0 medium 6 low (L1 to L5 fixed); round 2 Gemini cross model 0 real high, 1 medium found false (it read main: alt and desc both say No numbers), 2 low (L3 fixed with its shorter wording). Measured: 17 of 17 story texts and captions unchanged; softmax.mp4 712.166667 s; episode 7 cheat sheet spare 74 px A4 and 46 px Letter (main 46 and 33); course-format 1741 passed, validate ok, video softmax and surprise tests 215 passed. For the founder: (1) the s60 and s61 half mark has no 1/2 numeral, because the episode rule forbids a numeral on screen before the voice says it; (2) the LLS-160 test that banned any cut tag now allows only cut by e on the tomorrow row, with a test pinning its row; (3) accepted lows: the s12 tag sits further right than main (needs a re-render), and the half mark draws as a leader and tick that could be finer (needs a re-render); (4) three handout lines were trimmed or reworded for room; (5) left untouched as scoped: A13, A14, A16, voiced story text and captions, and the story alt of undo-in-its-own-unit (still 2.61 wedges without equal).

Curriculum session lelastslice-f1, 2026-12-23: the overnight ci-local failure (deploy/preview.test.sh, other port) re-run: all passed. Rebased onto main 1f85278; course-format 1741 of 1741, video softmax and surprise tests 215 passed and 2 skipped. PR 186 hosted CI green on cb6805e (run 51252212754); merged 557b348 on the founder word, which accepts the five founder items above. The rebuilt softmax.mp4 (712.166667 s, sha1 63d12620ec9c...) is not in git: it is kept as a hard link at scratch/content-session/demo/lows-media/math-101/softmax.mp4 and must be copied at the next deploy; its build cache is in scratch/content-session/demo/build-cache/lls-174. Not live until that deploy.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Episode 7 text lows (A1 to A12, A15, A17 to A20) and the episode 6 video s12 tag and s60 half mark fixed with no story change; softmax.mp4 rebuilt at 712.166667 s. Merged 557b348 (PR 186); the new softmax.mp4 goes live only when the next deploy copies it.
<!-- SECTION:FINAL_SUMMARY:END -->

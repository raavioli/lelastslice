---
id: LLS-133
title: Lecture page drops the Transcript section under the video
status: Done
assignee:
  - '@claude'
created_date: '2026-12-17T06:26:21Z'
updated_date: '2026-12-17T12:59:52Z'
labels:
  - web
milestone: m-1
dependencies:
  - LLS-84
priority: medium
type: enhancement
ordinal: 141000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder 2026-12-17: the lecture page does not need the Transcript section. This reverses LLS-84 AC1 ("a transcript below"), approved 2026-12-10. Today apps/web/src/episode/EpisodeVideo.tsx draws a Transcript h2 and a scrolling cue list read from the WebVTT captions file; docs/specs/episode-pages.md item 3 of the video section specifies it. Captions on the video stay on by default. Known cost (inference, unmeasured): on screen visuals lose their text alternative, so an accessibility check must confirm what still covers them. EpisodeVideo is shared with LLS-85 (video on the classroom board), so the removal applies there too unless the plan says otherwise.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The lecture page shows the video with captions and then the notes, with no Transcript heading or cue list
- [x] #2 A video that cannot play still says so, and its fallback line no longer mentions a transcript
- [x] #3 docs/specs/episode-pages.md and the unit and Playwright tests no longer assert a transcript; the axe scan is clean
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
Approved by the founder 2026-12-17 (second draft; the first was sent back to keep the scope to the transcript alone).

(1) Removed, all of it the transcript: the Transcript heading and its scrolling cue list, the spoken cue highlight, its three status lines (loading, could not load, no words), and its printed copy.

(2) Unchanged: the video with captions on by default, its length, Before this one, the six beats with their notes and story figures, the practice check, Mark lecture finished, and every lecture without a video. The lecture keeps the explanation two ways: watch the video or read the notes.

(3) One wording fix forced by the removal: the line when the video cannot play becomes "This video cannot play right now. The notes are below."

(4) Code: apps/web/src/episode/EpisodeVideo.tsx drops the captions fetch, the active cue state and the section; apps/web/src/episode/vtt.ts keeps videoLength and deletes parseVtt, clock and Cue, used by nothing else, with their tests in vtt.test.ts; apps/web/src/episode/episode.css drops the .transcript rules, print included. The captions file and packages/course-format/src/captions.ts stay, since the player shows captions.

(5) Tests first, seen to fail: apps/web/src/episode/pages.test.tsx asserts no region named Transcript, the order video then Before this one then notes, and the new failure line; its transcript tests are rewritten or deleted. apps/web/e2e/video.spec.ts the same, plus Tab from the player reaches the next link, and the fit and axe checks run without the transcript.

(6) Spec: docs/specs/episode-pages.md, section "Video first lecture", loses item 3, the captions loading rule and the transcript reader rule, rewords the failure rule and records the founder ruling.

(7) Negative control: restore the section, see the new no Transcript test fail, restore the removal, see it pass.

(8) Built by lls-ui-builder (Fable) in lane .claude/worktrees/lls-133-transcript-off, branch feat/lls-133-transcript-off; unit, typecheck, build and Playwright, then ci-local, decision-32 review, then a PR.

(9) Amendment, founder 2026-12-17, after the builder's pre check: parseVtt is also imported by packages/course-format/test/notes.test.ts (the captions parity check) and apps/web/e2e-preview/video.preview.spec.ts (cue times for the seek test), so the reader stays. vtt.ts is kept whole (parseVtt, clock, Cue, videoLength) with its tests; only its header comment is reworded. Added to the plan: apps/web/src/episode/EpisodeVideo.test.tsx loses its transcript tests, and video.preview.spec.ts loses its transcript assertions. In packages/course-format only comments and README text that justify the reader by the transcript are reworded; no code there changes. docs/m1-plan.md row 8c stays as history.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-17, platform session 197c6b07. Built by lls-ui-builder (Fable), test first: 5 unit and 7 browser tests seen failing before the change; negative control (Transcript section put back) failed 3 tests, restored. lane-continue run wf_e9708d16-121: Opus review clean on pass 4 (6 minor findings fixed, all wording); ci-local --full 58 of 58 steps passed (6 skipped, environment only); learner exercise on MATH 101 Rounding at 1280x800 and 390x844 with a 3 s stand in clip (no Transcript, captions on, Before this one 20 px under the video, 6 notes, 22 story figures, print without video, failure line exact, Logarithms without video unchanged). Cross model: Gemini through agy (Cursor out of quota) found no high or medium and 3 lows (print wrapper margin, weak preview check, no lower gap bound), fixed with failing controls; a fix only Gemini pass found no high or medium and 1 low (preview guard), fixed with a live control. Rerun by the parent after fixes: web unit 1710 passed, typecheck 0, video.spec 10 passed, preview suite 4 passed. DoD 6 is not applicable (no course content). DoD 3 waits for the hosted run on the PR head; DoD 8 waits for the merge.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed 2026-12-17. Landed by PR 158 (<https://github.com/raavioli/lelastslice/pull/158>) as c4daace, merged on the founder's merge and push. DoD 3: hosted run 50014936739 green in 7 of 7 jobs (web, video, e2e, images, board, tooling, server) on the exact head 5fe9e24. DoD 8: lane .claude/worktrees/lls-133-transcript-off removed, branch feat/lls-133-transcript-off deleted locally and on origin, handover memory updated.
<!-- SECTION:FINAL_SUMMARY:END -->

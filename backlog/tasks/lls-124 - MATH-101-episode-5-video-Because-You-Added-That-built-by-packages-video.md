---
id: LLS-124
title: 'MATH 101 episode 5 video: Because You Added That, built by packages/video'
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T06:30:48Z'
updated_date: '2026-12-17T08:24:31Z'
labels:
  - content
  - video
dependencies: []
priority: high
ordinal: 133000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The video for episode 5 (LLS-121, live on main as b1d7b48 without one), built the way episode 3's was: from the approved lecture text, by packages/video, in its own lane. Founder pick 2026-12-15: this takes the free content slot (decision-42). Gemini via Antigravity reviews Fable's work while Cursor is out of quota.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A storyboard from the approved episode 5 text: one figure and at most 35 words per panel, written to be read aloud, with no new claims beyond the approved text and facts
- [x] #2 Scenes in packages/video/episodes/math-101/sequences draw the kiosk, the suggestion row, the dashboard and the pass of pizzas as the episode's figures do, with tests for their geometry (tile width equals share), each with a negative control
- [x] #3 The full rebuild passes and writes the MP4, captions (WebVTT from the same text) and poster; the episode entry carries the video with its measured duration
- [x] #4 Gemini reviews the frames to no high or medium finding; the founder watches it once and approves
- [x] #5 Lands by PR with a green hosted run on its head; the MP4 is in the main checkout media folder with its checksum recorded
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
2026-12-17 landed by PR #157, merge commit 6f6eb0a (head 40441f6, hosted run 50005212565 green in all 7 jobs; ci-local 20 of 20 steps on 2b102ed). The first hosted run (50000919638) failed the video job: 5 tests read packages/video/build and @playwright/test, which the hosted runner lacks; they now skip with a reason when absent, as the other render dependent tests do. Frame reviews: highs 9,0,0,0,0,0; mediums 4,3,2,2,2,3 (Gemini then Grok). Founder ruling 10:06: one more fix round, then the founder watches whatever the next review says, which stands in for AC4 and DoD5 review to no medium. Founder watched and flagged scene 38 at 6:45 (flag off the arrow tip, labels on lines, no item on the arrows); fixed with rendered frame tests, item icons on each arrow, and approved. MP4 media/math-101/sequences.mp4 in the main checkout, 639.53 s, sha256 4f5bd36e2ec717b036677e95c5df4e3c3bc57e41995749ce53d4779aa1ff3ad3. Exercised: the lecture page on a preview of main plays it, seeks to 6:46, one caption track, poster. Open: DoD6 not verified in this session; DoD8 handover update at the session close.

Founder 2026-12-17: close as Done; DoD6 counts as met by the approved episode 5 text the narration comes from. Handover memory updated at the close.
<!-- SECTION:NOTES:END -->

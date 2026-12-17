---
id: LLS-133
title: Lecture page drops the Transcript section under the video
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-17T06:26:21Z'
updated_date: '2026-12-17T06:39:39Z'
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
- [ ] #1 The lecture page shows the video with captions and then the notes, with no Transcript heading or cue list
- [ ] #2 A video that cannot play still says so, and its fallback line no longer mentions a transcript
- [ ] #3 docs/specs/episode-pages.md and the unit and Playwright tests no longer assert a transcript; the axe scan is clean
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

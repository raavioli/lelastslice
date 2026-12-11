---
id: LLS-86
title: Captions from the storyboard text
status: Done
assignee:
  - '@claude'
created_date: '2026-12-07T12:07:42Z'
updated_date: '2026-12-11T04:34:46Z'
labels:
  - packages
milestone: m-1
dependencies: []
priority: medium
type: feature
ordinal: 99000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-37: captions come from the same story text as the narration, so nothing is written twice.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A build step writes WebVTT captions from the story panels and their measured narration timings
- [ ] #2 A test fails when a caption's text differs from its panel's narration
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
Met by the video builder, PR #137 (LLS-97), merged as f111c32: packages/video/lls_video/build.py vtt() writes WebVTT captions from each segment's measured word timings and asserts the rejoined words equal the narration; packages/video/tests/test_captions.py fails on an added word, a changed word, or a story that differs from the lecture (three negative controls).
<!-- SECTION:FINAL_SUMMARY:END -->

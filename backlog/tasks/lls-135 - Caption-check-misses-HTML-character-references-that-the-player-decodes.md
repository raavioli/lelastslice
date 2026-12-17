---
id: LLS-135
title: Caption check misses HTML character references that the player decodes
status: To Do
assignee: []
created_date: '2026-12-17T08:45:18Z'
labels:
  - packages
dependencies: []
priority: low
type: bug
ordinal: 143000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found in the LLS-133 review (2026-12-17); filed on the founder word the same day, low priority, not M1 blocking (decision-42). The captions check in packages/course-format/src/captions.ts and the app reader apps/web/src/episode/vtt.ts both decode only six character references, while the browser player decodes every HTML character reference (W3C WebVTT, cue text holds HTML character references; context7 /websites/w3_tr_webvtt). So a cue written as &#42;&#42;Cook&#42;&#42; passes the plain prose check, and the player shows **Cook**. A throwaway probe test in the LLS-133 lane confirmed both readers leave it undecoded. Recorded as a known gap in release note doc-12.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A cue whose text holds a numeric or named HTML character reference that decodes to a notes text mark (such as &#42; or &ast;) is refused by the captions check, with a test seen failing first
- [ ] #2 The app reader and the check still read every cue the same way (the parity test in packages/course-format/test/notes.test.ts passes)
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

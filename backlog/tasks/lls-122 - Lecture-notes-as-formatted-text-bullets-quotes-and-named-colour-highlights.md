---
id: LLS-122
title: 'Lecture notes as formatted text: bullets, quotes and named colour highlights'
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-14T11:49:07Z'
updated_date: '2026-12-14T12:26:49Z'
labels:
  - web
  - packages
dependencies: []
priority: high
ordinal: 131000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder 2026-12-14, on the LLS-84 demo: the video works, but the text under it is long plain paragraphs (0 Markdown in Vectors lecture.json) and needs proper formatting: bullet points, quotes, and colour coded highlights. The course format gains a small, checked Markdown subset for notes (lists, block quotes, bold, inline code, and a highlight mark with a few named colours, each with a fixed meaning); the web renders it on the lecture, cheat sheet and print, accessible (colour never the only signal); the curriculum session then reformats the notes of every published episode. Next product row after LLS-84 (founder 2026-12-14); its plan, including what each colour means, goes to the founder first.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 packages/course-format accepts the notes subset and its named highlight colours and refuses anything else, with a validator test per rule that fails first
- [ ] #2 The lecture, cheat sheet and print render the subset; each highlight colour carries a text or shape cue besides colour, and the axe scan is clean
- [ ] #3 Demo: the founder sees a reformatted MATH 101 Vectors lecture with bullets, a quote and highlights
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

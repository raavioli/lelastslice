---
id: LLS-121
title: 'MATH 101 episode 5: The chance of a sequence'
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T11:23:04Z'
updated_date: '2026-12-15T06:08:13Z'
labels:
  - content
dependencies: []
priority: high
type: feature
ordinal: 130000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
MATH 101 episode 5 (courses/ai-engineering/docs/math-101.md, section "### 5. The chance of a sequence"), by the staged episode pipeline, drafted in its lane from the first draft, uncommitted. Fable designs the episode and writes its story; Grok alone reviews Fable's work; Opus drafts and checks the maths and facts. The founder reviews the story before notes, figures or video are made.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Facts drafted and checked against cited and primary sources, in our own words
- [ ] #2 Fable pitches the story; the founder picks one and approves the story before notes, figures or video are made
- [ ] #3 Lecture, handout, deck, test questions and figures pass the validator and review to no high or medium finding
- [ ] #4 Lands by PR with a green hosted run on its head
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
PR #152, landed as b1d7b48: episode 5 with 21 facts, story of 17 panels, notes, handout, 25 cards, 23 figures, 38 test questions, and the catalogue test entry.
<!-- SECTION:FINAL_SUMMARY:END -->

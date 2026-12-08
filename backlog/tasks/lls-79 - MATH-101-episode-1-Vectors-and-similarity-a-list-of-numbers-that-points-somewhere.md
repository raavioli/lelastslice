---
id: LLS-79
title: >-
  MATH 101 episode 1: Vectors and similarity, a list of numbers that points
  somewhere
status: Done
assignee: []
created_date: '2026-12-07T09:55:29Z'
updated_date: '2026-12-08T15:32:28Z'
labels:
  - content
dependencies: []
priority: high
type: feature
ordinal: 92000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-36 (founder 2026-12-07): MATH 101 opens with Vectors. Design: courses/ai-engineering/docs/math-101.md, section '3. Vectors and similarity', plus the folded foundations from the curriculum review. The Rounding episode drafted under LLS-64 becomes episode 3 and stays in its lane.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Opus drafts the fact ticket first: every fact in math-101.md episode 3 'Facts to check', plus the folded foundations (the plain sum and sigma, length by Pythagoras, cosine as dot product over lengths, unit vectors, similarity in AI search), each checked against a primary source (Strang candidate) and cross checked against the reference courses (aiengineeringfromscratch.com, RiazML math-for-llms for structure, the Essential Maths outline 2.1)
- [ ] #2 Fable drafts the story and kitchen mechanism to the storytelling bar with the legend's recipe card, chalk arrow, lamp and Pantry Ledger, a fresh incident (not Essential Maths 2.1 or MATH 201's), and one joke that holds the idea; several figures of the one object
- [ ] #3 Nothing in the fundamentals is dropped for length (founder 2026-12-07); sigma and trigonometry sit in the technical layer beside the kitchen hook
- [ ] #4 No mapping the legend or the curriculum review forbids: the recipe card is the input and never what training nudges; the Pantry Ledger never means a cookbook (the master cookbook is a model's weight matrix, legend 2.4); a chalk arrow never means a direction of travel; a unit vector is never drawn in scoops
- [ ] #5 The packages/course-format validator, markdownlint and the course test suites pass, the episode is exercised in the running app, and math-101 is added to courses/campus.json by appending its slug only (decision-26)
- [ ] #6 courses/ai-engineering/docs/math-101.md and course.json carry the decision-36 order
- [ ] #7 Opus reviews story and maths until a pass returns no high or medium finding, with a Grok pass beside the first (decision-32), and the time taken is recorded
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Landed 2026-12-08 by PR #126 (merge d567713): lecture, handout cut to a recall sheet on founder feedback, 17 flashcards, test, 21 figures. Founder approved the text 2026-12-08. The video is LLS-88.
<!-- SECTION:NOTES:END -->

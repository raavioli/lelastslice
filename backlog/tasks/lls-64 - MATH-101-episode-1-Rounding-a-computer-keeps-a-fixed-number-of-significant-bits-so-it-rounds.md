---
id: LLS-64
title: >-
  MATH 101 episode 1, Rounding: a computer keeps a fixed number of significant
  bits, so it rounds
status: In Progress
assignee: []
created_date: '2026-11-30T13:43:27Z'
updated_date: '2026-12-03T11:29:09Z'
labels:
  - content
dependencies: []
priority: high
type: story
ordinal: 74000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Intent: draft MATH 101 episode 1 (courses/ai-engineering/docs/math-101.md, section "1. Rounding"), the first episode of the first course on every program, in a new course folder courses/math-101 (decision-24). It also measures how long one episode takes, the start of measuring a whole course (decision-18).

Founder rulings 2026-11-30: the episode reuses the kitchen mechanisms and checked facts of Essential Maths 1.2 (the founder's "Scale That Rounded the Chili Flake to Nothing": dough ball against chili flake, slices of a pizza as significant bits, the pizza size as the exponent) with a fresh, shorter incident; objects keep their meaning in courses/university/legend.md. The founder gives the go before drafting starts.

Pipeline: courses/essential-maths/docs/pipeline.md. Story and kitchen mechanism by Fable (lls-story-drafter); maths, worked example and fact ticket by Opus; Opus reviews all of it before it lands.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Fable drafts the story and kitchen mechanism to the storytelling bar (story-bible.md "The bar") and the 12 "Rules every episode keeps", including one joke that holds the idea
- [ ] #2 Opus drafts the maths and the worked example, and the fact ticket checks every fact in math-101.md episode 1 "Facts to check" against IEEE 754 (2019) or another primary source, in our own words
- [ ] #3 The packages/course-format validator, markdownlint and the course test suites pass, and the episode is exercised in the running app
- [ ] #4 courses/math-101 is added to the Mathematics school in courses/campus.json by appending its slug only (decision-26)
- [ ] #5 The time taken to draft, review and land the episode is recorded
- [ ] #6 Opus reviews story and maths until a review pass returns no high or medium finding, the remaining lows are fixed once (decision-32), and the review findings are recorded
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #4 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #5 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #6 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
- [ ] #7 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [ ] #8 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Founder ruling 2026-12-03 (session 38a38e92): for this episode Fable drafts all of it, story, kitchen mechanism, maths, worked example and fact ticket; Opus does the correctness review only; Haiku does reads. This replaces acceptance criterion 2 (Opus drafts the maths) for LLS-64. Started 2026-12-03 16:58 IST.
<!-- SECTION:NOTES:END -->

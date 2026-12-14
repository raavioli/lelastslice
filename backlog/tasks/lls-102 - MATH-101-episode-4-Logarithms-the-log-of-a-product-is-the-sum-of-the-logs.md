---
id: LLS-102
title: 'MATH 101 episode 4, Logarithms: the log of a product is the sum of the logs'
status: Done
assignee: []
created_date: '2026-12-11T03:52:17Z'
updated_date: '2026-12-14T10:14:56Z'
labels:
  - content
dependencies: []
priority: high
ordinal: 113000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Intent: draft MATH 101 episode 4 (courses/ai-engineering/docs/math-101.md, section "### 4. Logarithms") in courses/math-101/episodes/logarithms, by the same staged pipeline as episode 3 (LLS-64), drafted in its lane, .claude/worktrees/lls-102-logarithms-episode, uncommitted; scratch holds only its working notes.

Founder rulings: 2026-11-30 item 2, the episode reuses the kitchen mechanisms and checked facts of Essential Maths 1.1 (a cut of the dough, rising dough with a clock, the order book; legend rows unchanged) with a fresh, shorter incident. 2026-12-10, the session picks the story pitch against the storytelling bar, as on episode 3. Episode 3 ends on "Count the steps instead", which this episode keeps.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Fable drafts the story and kitchen mechanism to the storytelling bar and the rules every episode keeps, including one joke that holds the idea
- [ ] #2 Opus drafts the maths and the worked example, and the fact ticket checks every fact in the design's Facts to check against IEEE 754 (2019) or another primary source, in our own words
- [ ] #3 The packages/course-format validator, markdownlint and the course test suites pass, and the episode is exercised in the running app
- [ ] #4 Opus and Grok review story and maths until a pass returns no high or medium finding, the remaining lows are fixed once (decision-32), and the findings are recorded
- [ ] #5 The time and the Fable meter cost of drafting, review and landing are recorded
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
PR #148, landed as 89e264c
<!-- SECTION:FINAL_SUMMARY:END -->

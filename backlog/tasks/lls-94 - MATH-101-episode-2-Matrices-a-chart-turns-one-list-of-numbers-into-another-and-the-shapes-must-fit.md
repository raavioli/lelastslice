---
id: LLS-94
title: >-
  MATH 101 episode 2, Matrices: a chart turns one list of numbers into another,
  and the shapes must fit
status: In Progress
assignee: []
created_date: '2026-12-08T16:00:15Z'
labels:
  - content
dependencies:
  - LLS-79
ordinal: 106000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-36 order, episode 2. Founder picked pitch 1, The Chart With No Mushroom Column, with Grok's fixes, on 2026-12-08, and ruled the episode is built end to end without the founder, who reviews it when ready (text, figures, cheat sheet, deck, test, app run, then video). Facts, outline and pitches: scratch/content-session/math101-ep2-matrices/.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 ticket.json facts are sourced and every worked number is computed by a script with a failing control
- [ ] #2 Lecture, handout, deck and test drafted by Fable from the chosen pitch; Opus and Grok review until a pass finds no high or medium finding
- [ ] #3 Figures in the illustration kit style; deck figures hide the answer their card asks; every figure checked against its alt text
- [ ] #4 The handout prints on about one A4 page, measured by printing it
- [ ] #5 The course validator, ci-local and a run of the episode in the app pass
- [ ] #6 The founder reviews the episode and approves it, or comments become the next round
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

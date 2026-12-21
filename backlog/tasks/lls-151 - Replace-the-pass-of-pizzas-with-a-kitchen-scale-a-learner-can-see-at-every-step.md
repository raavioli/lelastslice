---
id: LLS-151
title: >-
  Replace the pass of pizzas with a kitchen scale a learner can see at every
  step
status: In Progress
assignee: []
created_date: '2026-12-19T10:37:28Z'
updated_date: '2026-12-21T07:53:45Z'
labels:
  - content
milestone: m-1
dependencies: []
priority: high
ordinal: 159000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder, 2026-12-19, after watching episode 6's video (scene 11, 1:58, 'pinned at the mark 1'): the pass of pizzas does not make sense as an idea. Each bay halves a pizza, so half the tape is dots too small to see and then, suddenly, a pizza; nothing a kitchen does measures a pizza in halvings. The founder's direction: a chain a kitchen really handles, such as grain, flour and dough, so every place on the tape shows a thing a learner can name. Condition, from the curriculum session's analysis: every step must stay the same multiplication (one halving per bay; times e per mark on the natural tape), or the tape stops teaching logs; stages of making (grain to flour to dough) are not equal multiples, so a design keeps one quantity the kitchen really divides, for example dough weighed from a mixer batch into balls. Evidence on file (git ignored): scratch/content-session/pizza-scale/ holds the frame, Grok's and Gemini's reviews and the drawing faults they measured (the pizza at mark 1 is a 2 px dot; bays below a floor are identical 1.6 px dots; half is drawn by radius, so area quarters per bay). The pass and its tape run through live episodes 4 (Logarithms), 5 (Sequences) and 6 (Softmax), and episode 7 (LLS-140), which continues with the current pass by founder ruling and is reworked later if the picture changes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Fable designs two or three replacements for the pass of pizzas, the founder's grain, flour and dough direction among them, each keeping one equal multiplication per step and a visible, nameable object at every step, drawn from how real chains handle the quantity
- [ ] #2 Grok and Gemini review the designs against the maths (logs, the natural tape at 1.4427 bays a mark) and the kitchen's realism
- [ ] #3 The founder picks one, recorded as a decision with a new legend row for courses/university/legend.md
- [ ] #4 The rework of episodes 4 to 7 (video, figures, notes that name the pass) is filed as one ticket per episode, with the order to do them in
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Claimed 2026-12-21 by curriculum session f4346d67 for AC 1 (design options) only; founder chose scale only for this session after the coherence audit (scratch/content-session/coherence-audit-2026-12-21/gap-map.md, root cause R1).
<!-- SECTION:NOTES:END -->

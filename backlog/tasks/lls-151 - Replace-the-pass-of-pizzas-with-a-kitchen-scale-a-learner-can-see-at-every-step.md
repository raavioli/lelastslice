---
id: LLS-151
title: >-
  Replace the pass of pizzas with a kitchen scale a learner can see at every
  step
status: Done
assignee: []
created_date: '2026-12-19T10:37:28Z'
updated_date: '2026-12-21T08:56:41Z'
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
- [x] #1 Fable designs two or three replacements for the pass of pizzas, the founder's grain, flour and dough direction among them, each keeping one equal multiplication per step and a visible, nameable object at every step, drawn from how real chains handle the quantity
- [x] #2 Grok and Gemini review the designs against the maths (logs, the natural tape at 1.4427 bays a mark) and the kitchen's realism
- [x] #3 The founder picks one, recorded as a decision with a new legend row for courses/university/legend.md
- [x] #4 The rework of episodes 4 to 7 (video, figures, notes that name the pass) is filed as one ticket per episode, with the order to do them in
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Claimed 2026-12-21 by curriculum session f4346d67 for AC 1 (design options) only; founder chose scale only for this session after the coherence audit (scratch/content-session/coherence-audit-2026-12-21/gap-map.md, root cause R1).

2026-12-21, curriculum session f4346d67. AC 1: Fable round 1 (3 options), round 2 per episode after the founder ruled that scales may differ, plus a Gemini design; files in scratch/content-session/scale-redesign-2026-12-21/. AC 2: Grok reviewed round 1; Grok and Gemini reviewed round 2; Fable fixed the 7 merged HIGH; Opus recomputed every number. AC 3: the founder picked Fable's design, episode 7 wheel and gauge; recorded as decision-47 with the proposed legend rows, which land with LLS-157's pull request. AC 4: rework tickets LLS-157 (episode 3), LLS-158 (4), LLS-159 (5), LLS-160 (6), and episode 7 inside LLS-140 and LLS-141; order 157, 158, 159, 160, then 140 and 141. Founder direction: reuse and refine before redrawing (reuse-inventory.md).

Closed 2026-12-21 on the founder's word (land and close). No code changed, so DoD 1 to 4 do not apply; 7: the legend rows land with LLS-157. DoD 5 is NOT met in full: decision-44 caps a stage at 2 review rounds, so the fixed design had Opus recompute every number but no third outside review; each rework ticket carries its own review. 8: the board lane is removed after landing.
<!-- SECTION:NOTES:END -->

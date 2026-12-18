---
id: LLS-142
title: Figures are drawn to read at 6 cm, the width the cheat sheet prints them
status: To Do
assignee: []
created_date: '2026-12-18T11:18:25Z'
labels:
  - content
  - figures
milestone: m-1
dependencies:
  - LLS-138
priority: medium
ordinal: 149000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found 2026-12-18 in LLS-138 review pass 2. The LLS-138 print style sets cheat sheet figures at most 6 cm wide (two columns; at 6.5 cm math-101 sequences had only 2.2 mm spare on US Letter), and docs/specs/figures.md says so. The Essential Maths course docs still tell authors to draw for 8 cm, in 6 places: visual-spec.md (print width; minimum stroke 3 units "so the print at 8 cm holds"; the mechanism picture "must read at 8 cm wide"; checklist item 12 "legible at 8 cm wide"), story-bible.md (the poster "printable at 8 cm") and evaluation.md ("prints at most 8 cm wide"). A figure that passes review at 8 cm prints at 75 percent of that: a 12 unit detail in a 1200 unit viewBox goes from 0.8 mm to 0.6 mm. Founder 2026-12-18: keep 6 cm and update the drawing rule. Course docs, so the curriculum session owns it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Every Essential Maths course doc that names a figure print width says 6 cm, with the minimum detail and stroke rules restated for 6 cm
- [ ] #2 Every real figure on a cheat sheet today (math-101 vectors, matrices, rounding, logarithms, sequences, softmax) is checked at its 6 cm print, and any that does not read is listed with a fix or a ticket
- [ ] #3 No course doc under courses/ names 8 cm as the cheat sheet print width (rg over courses/ for "8 cm" finds none in that sense)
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

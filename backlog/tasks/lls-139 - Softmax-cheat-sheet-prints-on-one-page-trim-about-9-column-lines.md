---
id: LLS-139
title: 'Softmax cheat sheet prints on one page: trim about 9 column lines'
status: Done
assignee:
  - '@claude-curriculum'
created_date: '2026-12-18T10:21:01Z'
updated_date: '2026-12-23T05:43:16Z'
labels:
  - content
  - web
milestone: m-1
dependencies:
  - LLS-138
priority: medium
ordinal: 147000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found 2026-12-18 in LLS-138. With the LLS-138 print styles (two columns, 9pt on 1.25, 10mm margins, 6cm figures) every real cheat sheet prints on one page except math-101 softmax: over by 3.4mm on A4 (one line alone on page 2) and by 17.0mm on US Letter (about 9 column lines). The only style change that closes it is 8.5pt text, below the floor. Founder 2026-12-18: LLS-138 lands with softmax exempted by name in apps/web/e2e/cheat-sheet-print.spec.ts, and this ticket trims the sheet. Course content, so the curriculum session owns it; no word changes without the founder. Options measured or estimated in LLS-138: cut about 9 column lines of text, or drop one of the three figures (estimate, about 22mm each, not measured).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The softmax cheat sheet prints on one page on A4 and US Letter under the LLS-138 print styles, with no style change
- [x] #2 The softmax entry is removed from the print exemption in apps/web/e2e/cheat-sheet-print.spec.ts and the test passes for every real sheet
- [x] #3 The founder approved every word changed, after reading the before and after
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Curriculum session lelastslice-10, 2026-12-22 (founder away, overnight run): measured on the pilot (main 301fbe5) the softmax sheet is 78 px over A4 and 124 px over Letter; target 40 px slack. Plan per the founder ruling on episode 7 (drop a figure rather than words): drop the third handout figure first, then the fewest word trims. Lane lls-139-softmax-sheet, preview on port 8307; the founder approves every word in the PR (AC 3), no merge without merge and push.

Curriculum session lelastslice-f1, 2026-12-23: the founder kept the formula symbol definitions as on main and chose to cut the takeaway dial sentence instead (picked from 33 measured candidates, the only single sentence that brings Letter to 40 px). Final spare 64 px A4, 40 px Letter, one page each, measured on the lane preview. ci-local 20 of 20 in scope; print test 20 of 20 after the rebase; PR 187 hosted CI green on 309587a (run 51255670317); merged 4cece9a on the founder word. The two 2026-12-23 edits had no model review: the founder chose both. Not live until the next deploy.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The episode 6 softmax cheat sheet prints on one page on A4 (64 px spare) and Letter (40 px spare): the temperature dial figure dropped, repeats cut, symbol definitions kept. Every changed word listed in PR 187 and approved by the founder. Merged 4cece9a (PR 187); not yet deployed.
<!-- SECTION:FINAL_SUMMARY:END -->

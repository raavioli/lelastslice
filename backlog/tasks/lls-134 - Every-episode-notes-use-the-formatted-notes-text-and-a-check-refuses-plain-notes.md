---
id: LLS-134
title: >-
  Every episode notes use the formatted notes text, and a check refuses plain
  notes
status: Done
assignee:
  - '@claude'
created_date: '2026-12-17T07:17:11Z'
updated_date: '2026-12-18T09:41:30Z'
labels:
  - content
  - packages
milestone: m-1
dependencies:
  - LLS-122
priority: medium
type: enhancement
ordinal: 142000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder 2026-12-17, raised by the curriculum session: the LLS-122 notes formatting (bullets, quotes, named colour highlights) is only in Vectors (PR 156, open); make it consistent across every episode. The founder chose that the platform session does all of it, the check and every reformat. Measured on origin/main a43111c (marks of the form ==name: and bullets per lecture.json): 0 and 0 in math-101 matrices, rounding, logarithms, sequences, vectors (its reformat is PR 156) and essential-maths floating-point-and-quantization and logs-turn-products-into-sums; control: sample episode-3 has 7 marks and PR 156 Vectors has 30. LLS-122 plan item (5) named follow ups A and B but no ticket existed, and Sequences and Softmax (episode 6, LLS-125, curriculum lane, not on main) were in neither. Prior art: scratch/content-session/math101-notes-reformat/checks/same-words.py proved the Vectors reformat kept the words. Course text is reviewed by Opus before it lands (CLAUDE.md, Quality first).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The notes of math-101 matrices, rounding, logarithms and sequences and essential-maths floating-point-and-quantization and logs-turn-products-into-sums use the formatting the way Vectors does in PR 156, with the words unchanged (a same words check passes per episode) and an Opus review
- [x] #2 packages/course-format refuses a non sample lecture whose notes carry no formatting, under a rule the plan defines, with a negative control
- [x] #3 The course docs say new episodes are drafted with the formatting from the start; Softmax meets the check when it lands on main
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Approved by the founder 2026-12-17, with four answers; working draft scratch/LLS-134/plan-draft.md.

(1) The check (AC2), in packages/course-format/src/validate.ts beside `checkNotesText`, new rule `notes-unformatted` in the rule union, the README rule table ("Notes text") and docs/specs/episode-pages.md. Lecture rule, per lecture: when the notes text (`lectureNotes`) totals at least 1,500 characters, it must hold at least one mark AND at least one bullet list, numbered list or block quote (founder answer 1); bold and inline code do not count. Handout rule (founder answer 3): over the same floor, the handout text (`handoutNotes`) needs at least one mark, no list required (the Vectors handout has 13 marks and 0 lists). Exempt: a named constant `UNFORMATTED_OK` in validate.ts with the fixture slugs only, not a course.json field. Every other course, future ones included, is checked. Measured on main 5e350eb: smallest real lecture 4,369 characters, largest fixture 885; smallest real handout 1,770.

(2) Tests first in packages/course-format/test with `copyExample` and `editJson`, seen failing for the right reason: a plain 2,000 character lecture, a list with no mark, a mark with no list or quote, a plain handout over the floor. Passing: a list and a mark, a quote and a mark, a stub under the floor, a handout with one mark, slug `sample`. Negative control: remove the call, see the refusal test fail, restore.

(3) Softmax (LLS-125, founder answer 2 settled by measurement): its draft in lane lls-125 already holds 30 list lines and 32 marks, so no temporary exemption is planned. Re-measure its notes and handout before the check merges.

(4) Docs (AC3), first, by pull request (course files and the package README go by PR): courses/essential-maths/docs/pipeline.md "3. Draft" says notes and handout texts are written in notes text from the first draft and that the validator refuses plain notes; courses/essential-maths/docs/story-bible.md rule 9 gains the mark meanings, when to use term, takeaway, careful and kitchen (founder answer 4, closes LLS-122 follow up C). The curriculum session is told before that edit, since it also edits the story bible.

(5) The reformat (AC1), shape not content, as Vectors (PR 156): only `notes` in lecture.json and the handout texts change; split paragraphs, parallel items to lists, marks per the story bible, code forms into inline code. Per episode: a same words check (scratch/content-session/math101-notes-reformat/checks/same-words.py given a course argument, run with its `--control` first), course validate, and an Opus review of the course text with decision-32 passes, the cross model pass on Cursor (Grok) or Gemini through agy.

(6) Slicing, one content lane at a time: five PRs, matrices, rounding, logarithms, the two essential-maths episodes together, sequences last. The check is its own lane and PR, built alongside and merged last, on green hosted CI on its exact head.
(7) Amendment, founder 2026-12-17, found at the Definition of Ready: the only story bible is courses/essential-maths/docs/story-bible.md; MATH 101 has no story docs, so rules there would not reach 5 of the 6 reformats. The mark usage rules (term where it is first defined, one takeaway per beat, careful for traps, kitchen for pizza words, never most lines) go beside the mark table in packages/course-format/README.md, which every course uses, and story bible rule 9 points to them. The docs PR does not yet say the validator refuses plain notes; that sentence lands with the check's own PR, so no doc asserts a rule before it exists.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Closed 2026-12-18 (session 1ebd1cc1), founder approved the close with DoD 4 and 5 unticked.

Landed: docs PR #160 (cc5212f); reformats PR #162 matrices (45c297a), PR #163 rounding (9edce86), PR #164 logarithms (e08b9c7), PR #165 Essential Maths floating point and logs (01470b9, hosted run 50125192700, 7 of 7 on head bdd0554), PR #166 sequences (5c15b57, hosted run 50264573525, 7 of 7 on head be29b78; same words 0 of 171 fields, control caught the planted word; founder read the before and after 2026-12-18); the check PR #161 (4f0d748, hosted run 50266579577, 7 of 7 on head ff5e12f, founder merge on green 2026-12-18). Every reformat was read and approved by the founder, CI 7 of 7 on the exact head, merged with --match-head-commit.

AC1: six episodes reformatted, a same words check with a planted word control per episode, Opus review on each. AC2: notes-unformatted in packages/course-format/src/validate.ts, exempting only sample and example-course; tests first (6 of the first 14 failed for the right reason); controls: removing the call fails the refusal tests, removing sample from the exemption fails its test; on main after #161 the validator over courses passes, and planting the old plain sequences lecture into a copy fails it with exactly that file (exit 1). AC3: course docs in #160 and #161 (packages/course-format/README.md, courses/essential-maths/docs/pipeline.md and story-bible.md, docs/specs/episode-pages.md); Softmax (PR #159, merged 9461f79) passes the rule.

DoD1, DoD2: as AC2. DoD3: every PR 7 of 7 on its exact head; ci-local --full ran before #161's first push (18 of 19, the one failure the expected course validation step); the reformat PRs are course text, exempt. DoD6: not applicable, a reformat drafts no story or maths. DoD7: docs/specs/episode-pages.md and the READMEs above. DoD8: lanes and branches of #161, #165 and #166 removed, local and remote; handover rewritten at session close.

DoD4, ticked later on 2026-12-18 (session 1ebd1cc1): the first close said the API stack could not run here, which was wrong (only the default docker context was checked; the Colima testdb context was running). Exercised on deploy/preview.sh from main f5901f4: math-101 sequences lecture shows 19 rendered marks, 35 bold, 59 list items; its cheat sheet 5 marks; essential-maths floating point lecture, Notes tab, 17 marks and 11 bold; no raw ==kind: or ** text on any of them. Not ticked, with reason: DoD5, the cross model passes ran on Gemini through agy, not a Cursor pass, because Cursor Grok timed out twice at 900 s on 2026-12-17; the founder timeboxed the check's review after pass 3.

Out of scope, filed: LLS-137 (logarithms "wrong by about 1.4427"), LLS-138 (MATH 101 cheat sheets print on 2 pages). Open, not ticketed: Vectors' handout marks every line, to raise inside LLS-138.
<!-- SECTION:NOTES:END -->

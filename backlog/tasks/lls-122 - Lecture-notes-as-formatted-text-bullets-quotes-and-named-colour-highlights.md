---
id: LLS-122
title: 'Lecture notes as formatted text: bullets, quotes and named colour highlights'
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T11:49:07Z'
updated_date: '2026-12-17T08:42:07Z'
labels:
  - web
  - packages
dependencies: []
priority: high
ordinal: 131000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder 2026-12-14, on the LLS-84 demo: the video works, but the text under it is long plain paragraphs (0 Markdown in Vectors lecture.json) and needs proper formatting: bullet points, quotes, and colour coded highlights. The course format gains a small, checked Markdown subset for notes (lists, block quotes, bold, inline code, and a highlight mark with a few named colours, each with a fixed meaning); the web renders it on the lecture, cheat sheet and print, accessible (colour never the only signal); the curriculum session then reformats the notes of every published episode. Next product row after LLS-84 (founder 2026-12-14); its plan, including what each colour means, goes to the founder first.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 packages/course-format accepts the notes subset and its named highlight colours and refuses anything else, with a validator test per rule that fails first
- [x] #2 The lecture, cheat sheet and print render the subset; each highlight colour carries a text or shape cue besides colour, and the axe scan is clean
- [x] #3 Demo: the founder sees a reformatted MATH 101 Vectors lecture with bullets, a quote and highlights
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
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Drafted 2026-12-14 by an Opus planner and approved by the founder the same day with every recommended answer.

(1) Findings. Notes text is `cited.text` in packages/course-format/schemas/common.json; LecturePage.tsx (Notes) and HandoutPage.tsx print it as plain text, so markup would show literally. packages/course-format/src/index.ts imports node:fs, so the web imports only `./types` today. The palette is apps/web/src/design/tokens.css (matches brand/README.md). MATH 101 Vectors notes: 23 fields, 17,394 characters; Matrices: 24 fields, 17,990; neither uses Markdown. The notes already hold characters the subset must leave alone: subscript underscores (`v_1`), a lone `*`, `[|V| x d]`, and six `'<f'` or `'<e'` strings in Rounding and Logarithms.

(2) The notes subset. Blocks: paragraphs; a bullet list (lines starting with a dash and a space); a numbered list (1, 2, 3 with a full stop), one level; a block quote (lines starting with a greater than sign and a space), one level, paragraphs only. Inline: `**bold**`, inline code, and a highlight `==name:text==` that names a meaning, never a colour. Always literal: `_`, a lone `*`, `[`, and `<` before a space or digit. The validator refuses, each with its own rule: heading, raw HTML, link, image, autolink, fence, indented code, table, `*` or `+` bullets, nested list, unclosed bold, mark or code, empty mark, nested mark, unknown mark name. Story scenes, alt text, cards and the transcript stay plain (a plain prose rule). Parser: our own, packages/course-format/src/notes.ts, exported as `./notes`, shared by the validator and the web, so what passes renders the same; React builds elements, never innerHTML.

(3) Colour meanings (founder approved). `term`, a maths term defined here: basil tint #D3E4D6, cue `dfn` and bold. `kitchen`, a pizza picture word: dough tint #F4E2BD, italic. `careful`, a common mistake: tomato tint #F3D3C9, a "Watch out:" label and bold. `takeaway`, the line to keep: cheese #F2CF5B, a "Takeaway:" label and bold. The app writes the labels. Ink #2B2B2B on each fill: 9.34 to 11.10 contrast; fills against the page are only 1.18 to 1.59, so every mark carries its own cue. Print sets print-color-adjust exact; the cues work in greyscale.

(4) Where it renders: a NotesText component for notes in the video and story layouts, the worked example, the cheat sheet and print. Transcript, story prose, cards and the practice check stay plain.

(5) Slices. This ticket: format (parser, rules, schema, types, README), renderer (NotesText, CSS, both pages), the spec, a fixture lecture with every construct, the six `'<f'` strings moved into inline code (Opus reviews); built by Fable through lls-ui-builder. Follow up A: curriculum reformats MATH 101 Vectors (the demo), then Matrices. Follow up B: Rounding, Logarithms and the Essential Maths episodes. Follow up C: the colour meanings go into the story bible.

(6) Tests first. packages/course-format test/notes.test.ts: one case per construct, the literal cases, one refusal per rule, plain prose in a story scene; every real course still validates. apps/web: NotesText.test.tsx (roles, `dfn`, each label, no innerHTML), pages.test.tsx (both layouts, the handout, a plain transcript), axe on the fixture, the handout still prints on one A4 and one Letter page. Negative controls: drop the HTML refusal, the unknown name refusal and a label; add a link to the fixture.

(7) Founder answers (2026-12-14, as recommended): Q1 the four meanings and colours; Q2 tomato and cheese may mean otherwise in notes, the label settles it, the story bible records it; Q3 the cheat sheet too; Q4 our own parser; Q5 a term marked only where first defined and at most one takeaway per beat, enforced by the validator; Q6 Vectors first, then Matrices, then the rest.

(8) Risks: the cheat sheet may pass one printed page (the print test catches it); validator and renderer drift (one shared parser); prose such as `a == b` must sit in inline code; too many highlights (Q5); label chatter for screen readers (keep labels short); print backgrounds.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-17 landed by PR #155, merge commit 202cc28 (head e5f09a4, hosted gate run 49961044964 green in all 7 jobs; ci-local 20 of 20 steps). Built by Fable through lls-ui-builder, test first. Tests at merge: course-format 1376 (merged with LLS-126), web unit 1714, full e2e 287 (axe on the fixture, one page A4 and Letter print); pathological inputs parse linearly (1,000,000 characters in about 20 ms).

Founder decisions: 2026-12-15, a term mark is bold with a dotted underline (not colour alone); `*word*` is refused; the plain prose rule also covers figure alt text, captions and the lecture practice check (test.json questions are not checked); the builder's four departures are accepted (cards not checked for markup, extra rule names, a term counted once per file with lecture and cheat sheet apart, a thin ring on the kitchen mark). 2026-12-17, review rounds timeboxed after four fix rounds: later findings are LLS-127.

Review: Opus five passes (last: no high or medium) and Gemini five passes (Cursor was out of quota), per decision-32 until the founder's timebox. The merge with LLS-126 kept both validator checks (checkNotes from LLS-126, checkNotesText here).

Open: AC3, the founder demo on a reformatted MATH 101 Vectors lecture, waits on follow up A, sent to the curriculum session (lelastslice-51) on 2026-12-17. DoD 4 (exercised by hand as a learner) is done with that demo; today it rests on the e2e suite and screenshots of the sample episode 3 fixture.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed 2026-12-17. Code landed by PR 155 (<https://github.com/raavioli/lelastslice/pull/155>) as 202cc28; the MATH 101 Vectors notes reformat landed by PR 156 (<https://github.com/raavioli/lelastslice/pull/156>) as 106615b, hosted run 50000915152 green in 7 of 7 jobs on head a373e1e. AC3 and DoD 4: the founder saw the reformatted Vectors lecture in the curriculum preview and approved it before PR 156 merged (founder confirmed 2026-12-17). The other episodes follow in LLS-134.
<!-- SECTION:FINAL_SUMMARY:END -->

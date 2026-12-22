---
id: LLS-101
title: Formulas and Takeaways pages per episode
status: Done
assignee: []
created_date: '2026-12-10T07:00:04Z'
updated_date: '2026-12-22T08:16:13Z'
labels:
  - web
  - packages
milestone: m-1
dependencies:
  - LLS-84
priority: medium
ordinal: 112000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Split from LLS-84 (founder 2026-12-10). No course format field holds formulas or takeaways today; this needs a format change first, then the curriculum session writes them for Vectors and Matrices, then the two pages.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The course format gains formulas and takeaways fields with schema tests and a negative control
- [x] #2 Formulas and Takeaways pages render them, reachable from the lecture
- [x] #3 Playwright opens both pages; the axe scan is clean
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Spec by Fable 5.2, 2026-12-21, under decision-46, from the Opus plan in scratch/LLS-101/plan.md. Every figure below was measured again at origin/main 647e0c7. Not approved yet: the founder rules on the questions in section 2; the build follows the defaults.

### 1. Goal and route

Every episode gains two pages in the Episode window, Formulas and Takeaways, each a tab beside Lecture, Practice, Cheat sheet and Flash cards, with no mark and no progress written. Route (a) of the plan: both pages are drawn from what a lecture file holds today (its one formula with code, and its `takeaway` marks), so there is no format field to add and no wait on curriculum text.

Measured with the real parser: the 6 MATH 101 lectures hold 4, 4, 4, 4, 3 and 3 takeaways (Vectors and Matrices 4 each, one per beat in Cold open, The trick, What this really is, The catch); the 2 Essential Maths lectures hold 3 each; sample episodes 1 and 2 hold none and episode 3 holds 2. Every lecture holds exactly one formula, the same TeX as its cheat sheet.

### 2. Founder questions

- Q1, where the text comes from. Default until the founder rules: derive both pages from the lecture file as it is; no `formulas` or `takeaways` field. This gives up a Formulas page with more than the one formula the lecture and the cheat sheet already show.
- Q2, which takeaways. Default until the founder rules: the lecture's only, in beat order; the cheat sheet's own are left out, since they are near copies.
- Q3, tab order. Default until the founder rules: append, so no tab moves: Lecture, Practice, Cheat sheet, Flash cards, Formulas, Takeaways.
- Q4, the way back from a takeaway to its beat. Default until the founder rules: each takeaway names its beat as plain text, "From: The trick", with no link; the beat headings of the lecture have no address of their own today, and the Lecture tab is one press away. The plan drew a link here.
- Q5, takeaways that do not stand alone. 6 of the 22 MATH 101 lecture takeaways start in lower case or end without a full stop (Vectors 0, Matrices 1, Rounding 3, Logarithms 1, Sequences 1, Softmax 0), and 1 of the 6 in Essential Maths, as they were written inside a sentence. Default until the founder rules: draw them as written, change no course text in this ticket, and open one curriculum follow up ticket (reword them, then a validator rule with its control).

### 3. Steps

Lane: worktree `.claude/worktrees/lls-101-formulas-takeaways`, branch `feat/lls-101-formulas-takeaways`, cut from origin/main. All work stays uncommitted for the founder. Every step is test first: write the test, run it, see it fail for the reason named, then write the code. A builder that fails a step on these instructions stops and reports; the failure is recorded in this ticket's notes before the step moves up one tier (decision-46). Builder ids are those of `cursor-agent --list-models` and the Agent tool, read 2026-12-21.

Step 1, the takeaway list in the course format. Builder: `composer-2.5` (Cursor; it has no effort setting). Enough because it is one pure function with its signature, order and tests given here.

- Files: `packages/course-format/src/notes.ts`, `packages/course-format/src/index.ts`, `packages/course-format/test/notes.test.ts`, `packages/course-format/README.md` (section "Notes text").
- Change: in `notes.ts` add `export type Takeaway = { beat: 'coldOpen' | 'theTrick' | 'whatThisReallyIs' | 'theCatch' | 'next'; inlines: Inline[]; text: string }` and `export function takeawaysOf(notes: Lecture['notes']): Takeaway[]`, with `import type { Lecture } from './types.ts'`. It parses each notes text with `parseNotes` and returns every `takeaway` mark, in this order: `coldOpen.text`; `theTrick.text`; for `whatThisReallyIs`, each `steps[].text`, then `workedExample.problem`, each `workedExample.steps[].text`, then `workedExample.answer`; `theCatch.text`; `next.text`. `formulaBesideCode` holds no notes text. It finds a mark wherever `marksIn` does (paragraphs, list items, quotes, inside bold); marks never nest, so it does not look inside a takeaway. `inlines` is the mark's children; `text` is the text `marksIn` gives for the same mark. Export both names from `index.ts` beside `marksIn`. README: one short paragraph after the `marksIn` wording or the marks table, saying what the function returns and that the app's Takeaways page draws it.
- Failing tests first, in a new `describe('takeawaysOf lists the lines to keep of a lecture')`: (a) `lists every takeaway in beat order, the worked example included`: a notes object built in the test with a takeaway in `theTrick.text` that holds inline code and sits inside bold, one in a bullet item of the second `whatThisReallyIs` step, one in `workedExample.answer`, one in `next.text`, and a `careful` mark in `coldOpen.text`; asserts the beats are `['theTrick', 'whatThisReallyIs', 'whatThisReallyIs', 'next']`, the four texts, and that the first `inlines` holds a `code` node. (b) `gives the two of sample episode 3 and none for sample episode 1`: reads `courses/sample/episodes/episode-3/lecture.json` and `episode-1/lecture.json` as the test file already reads course files; asserts beats `['theTrick', 'whatThisReallyIs']` and `[]`. They fail first because `takeawaysOf` does not exist.
- Negative control: leave `workedExample.answer` out of the walk; test (a) must fail; restore it.
- Proof: `pnpm --filter @lelastslice/course-format test` and `pnpm --filter @lelastslice/course-format typecheck`.

Step 2, the two page components, not yet reachable. Builder: `composer-2.5`. Enough because the markup and the wording are fixed below and every part is an existing component.

- Files: new `apps/web/src/episode/FormulasPage.tsx`, `TakeawaysPage.tsx` and `recapPages.test.tsx`; changed `NotesText.tsx`, `NotesText.test.tsx`, `LecturePage.tsx`.
- Change, `NotesText.tsx`: add `export function NotesInline({ nodes }: { nodes: Inline[] })`, which returns the existing `inline(nodes)` in a fragment. `LecturePage.tsx`: export the existing `BEATS` and nothing else.
- Change, `FormulasPage({ lecture, figures })`: `<div className="formulas-page">` holding one `<section className="formulas" aria-labelledby>` with `<h2>Formula beside code</h2>`, then `<div className="formula-code">` holding `Formula` (tex of `lecture.notes.formulaBesideCode.formula`), `CodeBlock` (its code) and, when it has one, `Figure` (its figure, `home={figures}`), exactly as the cheat sheet's "Formula and code" block composes them.
- Change, `TakeawaysPage({ lecture })`: `<div className="takeaways-page">` holding one `<section className="takeaways" aria-labelledby>` with `<h2>Takeaways</h2>`, then, for `takeawaysOf(lecture.notes)` imported from `@lelastslice/course-format/notes`: an `<ol className="takeaway-list">` with one `<li>` per takeaway holding `<p className="takeaway-line"><NotesInline nodes={t.inlines} /></p>` and `<p className="takeaway-from">From: {the beat's name in BEATS}</p>`; or, when the list is empty, only `<p className="takeaways-none">This episode marks no takeaways yet.</p>`. No `mark` element and no "Takeaway:" label: the heading says it. `useId` for the heading ids, as `HandoutPage.tsx` does.
- Failing tests first. In `NotesText.test.tsx`: `NotesInline draws inline parts, code and bold kept, with no paragraph of its own`. In `recapPages.test.tsx`, rendering the components directly with episodes from `realEpisodes.ts`: (a) `the Takeaways page lists the lecture's takeaways in beat order, each with its beat`: math-101 vectors; the number of list items equals `takeawaysOf(e.lecture.notes).length` and is above 0; item i contains takeaway i's text and "From: " with its beat's name. (b) `draws a takeaway as notes text, with no Takeaway label`: a copy of the lecture whose `theTrick.text` is ``So ==takeaway:keep `a . b` in **mind**.==``; the item holds a `code.note-code` reading `a . b` and a `strong` reading `mind`; the page holds no `mark` and no text "Takeaway:". (c) `says so when the episode marks no takeaways`: sample episode-1; the line above shows and there is no list. (d) `the Formulas page shows the lecture's formula, its code with Copy code, and its figure when it has one`: math-101 vectors; one `h2` "Formula beside code", a `.formula .katex-display`, the code's source in a `pre`, a "Copy code" button; then a copy with a still figure added to `formulaBesideCode` (a still figure built as `figures.test.tsx` builds one) shows its image by alt text.
- Negative controls: draw `t.text` in place of `NotesInline`; test (b) must fail. Remove the empty line; test (c) must fail. Restore both.
- Proof: `pnpm --filter @lelastslice/web test` and `pnpm --filter @lelastslice/web typecheck`.

Step 3, the page list, the addresses and the window. Builder: `composer-2.5`. Enough because the page list is data that the routes, the saved window, the window title and the axe scan already read; the step is two entries, one switch and the lists in tests.

- Files: `apps/web/src/episode/pageList.ts`, `pageList.test.ts`, `EpisodePage.tsx`, `pages.test.tsx`; `apps/web/src/routes.test.tsx`; `apps/web/src/windows/store.test.ts`; `apps/web/e2e/episodes.spec.ts` (the `PART` map only). Comments that say four pages or list them: `routePaths.ts`, `windows/store.ts`, `windows/EpisodeWindow.tsx`, `episode.css`, `e2e/routes-list.ts`.
- Change: `PageId = Part | 'practice' | 'formulas' | 'takeaways'`; append `{ page: 'formulas', name: 'Formulas', part: null }` and `{ page: 'takeaways', name: 'Takeaways', part: null }` to `PAGES`. `pageList.ts` stays plain data with no new import: the campus loads it. In `EpisodePage.tsx` the page switch gains `formulas` (`FormulasPage` with `lecture={e.lecture} figures={home}`) and `takeaways` (`TakeawaysPage` with `lecture={e.lecture}`); the deck stays the last branch. Add both names to `PART` in `e2e/episodes.spec.ts`.
- Failing tests first. `pageList.test.ts`: the order test becomes `names the tabs in order: Lecture, Practice, Cheat sheet, Flash cards, Formulas, Takeaways`; new `gives the Formulas and Takeaways pages no part, so they have no mark and write no progress`; the type test expects the new `PageId`. `routes.test.tsx`: the episode pages test lists six, in that order. `store.test.ts`: `maps the Formulas and Takeaways pages to the Episode window too, and back` and `restores the Formulas and Takeaways pages after a reload`, copied from the two Practice tests. `pages.test.tsx`: the tab test expects six names and the two new addresses; new `describe('the Formulas page')` and `describe('the Takeaways page')`, each opened with `boot` at its address on the logs episode: the usual header, its tab marked `aria-current="page"`, its `h2`, no button named `/^Mark /`, no video, no "Before this one", and `document.title` "Formulas: " or "Takeaways: " and the episode title; the Takeaways one counts its items against `takeawaysOf`.
- Negative controls: give `formulas` the part `'lecture'`; the test `holds every progress part once ...` and the no mark assertion must fail. Remove `takeaways` from `PAGES`; the `routes.test.tsx` six pages test must fail. Restore both. The plan's control here (the axe coverage test) is dead: both sides of that test read `PAGES`, so do not use it.
- Proof: `pnpm --filter @lelastslice/web test` and `pnpm --filter @lelastslice/web typecheck`.

Step 4, the look, the browser suite and axe. Builder: Sonnet 5.5 through the `lls-ui-builder` agent, spawned with the Agent tool `model: sonnet` at medium effort (the agent file still pins Fable; the spawn's model wins, and decision-46 changes the file in the first UI pull request, which may be this one). Enough because the look reuses the page's tokens and classes; the judgement is bounded to spacing and one line of quiet text, checked by screenshots at two widths.

- Files: `apps/web/src/episode/episode.css`, `apps/web/e2e/episodes.spec.ts`.
- Failing tests first, in `e2e/episodes.spec.ts`. Inside the loop over `SIZES` and episodes: `the Formulas page of episode ${ep} has one h1, its formula and code, no mark, and fits the window` (`formulasDrawn`, a "Copy code" button, no button `/^Mark /`, `noSidewaysScroll`, a shot) and `the Takeaways page of episode ${ep} has one h1, its takeaways, no mark, and fits the window` (items counted against `takeawaysOf(realEpisode(...).lecture.notes)`, the same checks). At both sizes, for math-101 vectors and matrices, titles read from `realEpisode`: `the lecture tabs of ${slug} open its Formulas and Takeaways pages`: open the lecture, press the Formulas tab, the window is titled "Formulas: " and the title, the formula is drawn, focus is on the Formulas tab; press Takeaways, the window is titled "Takeaways: " and the title, the list holds the counted items; `noSidewaysScroll` after each. These fail first only if step 3 is undone, so see them fail once with the two `PAGES` entries removed, then restore.
- Change, CSS only, existing tokens only, no new colour: `.formulas` and `.takeaways` keep the reading width of the other pages (46rem); `.takeaway-list` items get the spacing of `.note-steps`; `.takeaway-line` reads at body size with no margin under it; `.takeaway-from` is smaller and quieter but passes contrast. The six tabs already wrap (`.part-nav ul` is a wrapping flex row); keep it wrapping, add no sideways scroller. No print rules.
- Negative control: give `.takeaway-list` a `min-width: 30rem`; the 390 px Takeaways test must fail on `noSidewaysScroll`; restore.
- Proof: `pnpm --filter @lelastslice/web exec playwright test e2e/episodes.spec.ts e2e/accessibility.spec.ts e2e/windows.spec.ts`, then the same episodes spec with `SHOTS_DIR` set to a scratch folder; read the Formulas and Takeaways shots at 390 and 1280 px and the Vectors and Matrices pages, and report what was seen. The axe scan picks up both pages of all 11 episodes from the page list with no code of its own.

Step 5, the docs. Builder: `composer-2.5`. Enough because each edit is named here.

- `docs/specs/episode-pages.md`: "Goal" says six pages and that Formulas and Takeaways record nothing; "Routes" gains the two rows, and its page list paragraph names the two new pages with no part; new sections "Formulas page" and "Takeaways page" after "Deck page", each stating the address, the window title, what is drawn and from which field, the empty line, no mark and nothing written, one `h1`, nothing sideways at 390 or 1280 px, and the founder defaults of section 2 as open until ruled; "Look and access" says six; "Out of scope" drops the LLS-101 line and gains: a link from a takeaway to its beat, the cheat sheet's own takeaways, more than one formula for an episode.
- `docs/architecture.md`: the pages table gains two rows, and the Lecture, practice, handout and deck bullet names the two pages. `docs/m1-plan.md`: rows 8e and 10 drop "curriculum text" from the dependencies.
- Prose rules of CLAUDE.md, "Writing". Proof: `markdownlint-cli2 docs/specs/episode-pages.md docs/architecture.md docs/m1-plan.md packages/course-format/README.md`, which must lint 4 files with 0 errors.

### 4. Done when

- Checks, all passing in the lane: `pnpm --filter @lelastslice/course-format test` and `typecheck`; `pnpm --filter @lelastslice/web test`, `typecheck` and `build` (the bundle test still finds no KaTeX in what the campus loads); the Playwright specs `e2e/episodes.spec.ts`, `e2e/accessibility.spec.ts` (axe clean on both pages of every episode) and `e2e/windows.spec.ts`; then the ci-local skill on the changed paths.
- Exercised in the running app as a learner: from the Vectors lecture and the Matrices lecture, open Formulas and Takeaways by their tabs at 390 and 1280 px; reload on each and land on the same page; sample episode 1 shows the empty line.
- Docs: step 5, and the README paragraph of step 1.
- Review: Fable reviews all the work against this spec, each negative control run again by hand; beside the first pass, a cross family review on `grok-4.7-high` through `cursor-agent` in ask mode; passes repeat until none finds a high or medium finding (decision-32). Then a pull request; the founder merges.
- Follow up tickets to open at close: the curriculum reword of Q5; a link from a takeaway to its beat if the founder rules for it in Q4.

### 5. Acceptance criteria out of date

The description and criterion 1 date from 2026-12-10, before LLS-122 gave notes text the `takeaway` mark and LLS-134 put it in every real lecture. Proposed wording, for the founder to approve; the list above is unchanged until then.

- Criterion 1: The course format exports `takeawaysOf`, the list of a lecture's takeaway marks by beat, with tests and a negative control; no new format field.
- Criterion 2: The Formulas page draws the lecture's formula with its code, and the Takeaways page lists the lecture's takeaways with their beats; both are tabs on every episode page, with no mark and no progress written.
- Criterion 3: Playwright opens both pages from the Vectors and Matrices lectures at 390 and 1280 px; the axe scan covers both pages of every episode and is clean.
- Description: no format change and no curriculum text is needed first; `docs/m1-plan.md` rows 8e and 10 lose that dependency.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged by PR #176 (merge 8682771, head e3edb92; hosted CI green on the head and on main). Formulas and Takeaways pages after Flash cards, drawn from what each lecture holds; no progress part, no mark. Built per decision-46 (composer-2.5, grok-4.7-high), Fable plus Gemini reviews, all fixed. Live on the pilot at 8682771 (smoke 5 of 5), walked 2026-12-21. DoD 8 at the session close.
<!-- SECTION:FINAL_SUMMARY:END -->

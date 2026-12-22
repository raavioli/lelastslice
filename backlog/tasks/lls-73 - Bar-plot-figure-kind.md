---
id: LLS-73
title: Bar plot figure kind
status: To Do
assignee: []
created_date: '2026-12-07T09:38:59Z'
updated_date: '2026-12-21T09:09:39Z'
labels:
  - packages
  - web
milestone: m-1
dependencies: []
priority: medium
type: feature
ordinal: 86000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
M1 piece 5b (docs/m1-plan.md). Data only bar charts for lectures.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The schema adds a barPlot kind with closed fields, with tests
- [ ] #2 The renderer draws with required alt text and prints on the handout
- [ ] #3 docs/specs/figures.md states the kind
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Spec by Fable 5.2, 2026-12-21, read at origin/main 647e0c7, from the Opus draft scratch/LLS-73/plan.md. It follows the founder's model routing ruling of 2026-12-21 (Fable specs and reviews, cheaper models build). Build this only after LLS-72 has merged: every name marked "from LLS-72" below must exist on main first, and the ticket should carry LLS-72 as a dependency. The builder has only this text and the repo. Commands run from the ticket lane root.

### Goal

A lecture, cheat sheet or flash card can show a `barPlot` figure: up to eight upright bars drawn by the app from data, each with its label under it and its value at its end, with alt text and a hidden table for a screen reader. The same drawing prints at 8 cm on the lecture and 6 cm on the cheat sheet.

### Founder questions

- Q1 direction. Default until the founder rules: upright bars with each label under its bar. The draft's "8 bars with labels of 10 characters" cannot be drawn at the 7.5pt print floor (8 bars leave room for about 3 characters each), so the budget follows the bar count: a label or a shown value of `c` characters fits when `c * 8 + 4 <= 280 / bars`. That allows 11 characters with 3 bars, 6 with 5, 3 with 8; a longer name goes in the caption.
- Q2 the numbers. Default until the founder rules: each value is written at its bar's end, and a visually hidden table gives every label and value to a screen reader; no visible list.
- Q3 error bars. Default until the founder rules: not in this ticket; a follow up when episode 11's story asks for them.

### The shape, fixed for every step

```json
{
  "kind": "barPlot",
  "alt": "Sample bar plot: three bars, the first much taller than the other two.",
  "caption": "Sample chances.",
  "axes": {
    "x": { "label": "topping" },
    "y": { "label": "chance", "min": 0, "max": 1, "grid": 0.25 }
  },
  "bars": [
    { "label": "cheese", "value": 0.665, "colour": "tomato" },
    { "label": "basil", "value": 0.245, "colour": "basil" },
    { "label": "olive", "value": 0.09, "colour": "olive" }
  ]
}
```

Only `caption` is optional. `bars` holds 1 to 8. `axes.y` is a `functionAxis` from LLS-72. A value is shown as `formatNumber(value, 3)`, so 0.09 shows as "0.09". This exact object is the fixture in steps 1 and 4.

### Step 1: schema, types, example and validator rules

- Builder: `composer-2.5` through cursor-agent (no effort setting). Enough because it repeats the pattern LLS-72 left, against a generated test.
- Files: `packages/course-format/schemas/common.json`, `src/types.ts`, `src/validate.ts`, `examples/minimal/example-course/episodes/episode-1/lecture.json`, `test/figures.test.ts`, `apps/web/src/episode/Figure.tsx`.
- Failing tests first, in `test/figures.test.ts`:
  - The example test expects a `barPlot` at `/notes/whatThisReallyIs/workedExample/steps/0/figure`.
  - Add `barPlot: ['axes', 'bars']` to the `OWN` table of the test generated from the schema (from LLS-72) and a valid value for `bars`; it then demands `bars: false` in every other branch and every foreign field refused in the new one, with no other new case.
  - Add to `schemaCases`, one error each: a bar plot without `bars`, with none, with nine; a bar without `label`; a `value` that is a string; a colour of `cheese`; an x axis given a `min`; a y axis without `grid`.
  - New block "a bar plot makes sense (figure-plot)", each case breaking one thing and asserting its one error: a y range that does not hold 0 ("bars stand on zero"); a y axis with min not below max and one with more than 40 grid spaces (both through `checkAxis` from LLS-72); a value outside the range; a value with more than three decimals (0.6652); two bars with one label; with 5 bars a label of 7 characters; with 8 bars a value of 0.665. And `figure-prose` on the x label, the y label and a bar label.
- Change: add `barPlot` to the `kind` enum; `$defs` `barAxes` (x holds a `label` only, y is a `functionAxis`) and `plotBar` (label, value, colour as `plotColour`), closed, all keys required; `bars` at the top level; the new branch sets `axes` to `barAxes`, requires `axes` and `bars`, and refuses every other kind's fields; every other branch gains `bars: false`. Types `PlotBar`, `BarPlot`, and `BarPlot` joins `Figure`. `checkBarPlot` in `validate.ts` holds the rules above; the shown value there is `String(Number(value.toFixed(3)))`. The `never` default in `checkFigures` and in `Figure.tsx` (from LLS-72) will not compile until each has the new case; in `Figure.tsx` it returns `null` until step 3. Put the fixture on the first step of the worked example in the minimal example's episode 1 lecture.
- Negative controls: delete `bars: false` from the `functionPlot` branch, see the generated test fail; remove the zero in range rule, see its case fail; remove the width budget, see both of its cases fail; restore each.
- Proof: `pnpm --filter @lelastslice/course-format test` and `typecheck`, `pnpm --filter @lelastslice/course-format validate examples/minimal`, `pnpm --filter @lelastslice/web typecheck`.

### Step 2: the bar geometry

- Builder: `composer-2.5`. Enough because it is three pure functions with exact expected numbers.
- Files: new `apps/web/src/episode/bars.ts` and `bars.test.ts`.
- Failing tests first, in `bars.test.ts`:
  - "the frame gives each bar an equal slot": `barFrame(plot)` is `plotFrame({ min: 0, max: bars }, axes.y, 60)` (from LLS-72), so 3 bars get slots of 280 / 3 view units.
  - "a bar's top is exactly its value": for the fixture, the first bar's `y` is `py(0.665)` and its `height` is `py(0) - py(0.665)`; its width is 0.6 of a slot and it is centred in its slot.
  - "a bar below zero hangs from the zero line": with a y range of minus 1 to 1 and a value of minus 0.5, `y` is `py(0)` and the height is `py(-0.5) - py(0)`.
  - "a bar of zero has no height and keeps its label and its value".
  - "the value sits beyond the bar's end": its baseline is 6 above the top of a bar above zero, 18 below the end of a bar below zero, and never lower than 4 above the inner bottom edge of the frame.
  - "every label and value fits its slot by the validator's budget": for the fixture, `text.length * 8 + 4 <= 280 / bars`.
- Change: `bars.ts` exports `barFrame`, `barRects(plot)` (per bar: x, y, width, height, the label and its place, the shown value and its place) and `shownValue(value)`, which is `formatNumber(value, 3)` from `vectors.ts`. Nothing is jittered.
- Negative controls: add a jitter to `y`, see "exactly its value" fail; draw a bar below zero from its end upward, see that test fail; restore.
- Proof: `pnpm --filter @lelastslice/web test bars`.

### Step 3: the drawing

- Builder: Claude Sonnet, Agent model `sonnet`, effort medium, through the `lls-ui-builder` agent with the model named by the caller. Enough because every drawing choice is fixed below; what is left is JSX and CSS against tests. Fable reviews the shots.
- Files: new `apps/web/src/episode/BarPlot.tsx`; `Figure.tsx`, `plotPaper.tsx` (the x label becomes optional), `episode.css`, `figures.test.tsx`, `functions.test.ts`.
- Failing tests first, in `figures.test.tsx`, a block "a bar plot":
  - "is one image named by its alt, with its caption, and no tab stop".
  - "draws each bar where the geometry puts it, in its colour": each `rect.plot-bar` carries exactly the numbers of `barRects`.
  - "writes each label under its bar and each value at its end".
  - "gives a screen reader a table of every label and value": a table with the headers "topping" and "chance" and one row per bar, "cheese" with "0.665" and so on.
  - "draws a bar plot on a card".
  - In `functions.test.ts`, the 6 cm test (from LLS-72) also reads the `.plot-bar-label` and `.plot-value` rules of `episode.css` and expects `TICK_FONT` for each.
- Change: `<figure class="figure figure-bars">` holding `<svg class="plot" role="img" aria-label={alt}>` with every child inside one `aria-hidden` group: `PlotPaper` from LLS-72 with no `xs`, so only the lines across, the y ticks and the y label are drawn; then per bar a `rect.plot-bar` filled with its token colour and outlined in ink at width 2, its label centred under its slot 20 units below the frame's inner bottom edge (`plot-bar-label`), its value centred at its end (`plot-value`), both in ink at `TICK_FONT`; the x axis label centred 46 units below that edge. After the svg a `<table class="sr-only">` with a header row of the two axis labels and a row per bar, then the caption. The frame rule of `.figure-plot .plot` also covers `.figure-bars .plot`. Nothing moves and nothing takes focus.
- Negative controls: drop a table row, see the table test fail; set `.plot-value` to 12px, see the 6 cm test fail; restore.
- Proof: `pnpm --filter @lelastslice/web test`, `typecheck` and `build`.

### Step 4: the sample fixture and the browser tests

- Builder: Claude Sonnet, Agent model `sonnet`, effort medium, `lls-ui-builder`. Enough because the fixture and each assertion are given; it needs a model that can run Playwright and read a failure.
- Files: `courses/sample/episodes/episode-2/lecture.json` (the fixture on `notes.theCatch`) and `handout.json` (on `theCatch`); `server/tests/fixtures/episode-sample-2.golden.json`; `apps/web/e2e/figures.spec.ts`.
- Failing tests first, in `figures.spec.ts`:
  - In both sizes, "the lecture window draws the bar plot within its track" and the same for the cheat sheet: the image is visible by its alt, fits its track, no sideways scroll, no bar label's box touches its neighbour's and no value's box touches its neighbour's; a shot is taken when `SHOTS_DIR` is set.
  - "the bar plot prints at 6 cm with every number and label at 7.5pt or more": print media on the cheat sheet; the `.figure-bars .plot` box is at most 6 cm wide; for `.plot-tick`, `.plot-bar-label` and `.plot-value` the computed font size, times box width over view box width, times 0.75, is at least 7.5; the neighbour boxes still do not touch. Take a shot at this size too.
  - The reduced motion test and the one page print tests (A4 and Letter) must still pass. If a sheet no longer fits one page, or a box touches its neighbour, stop and record it; do not loosen the test. The cure for touching boxes is a larger character width than 8 in the budget, in the validator and in `bars.test.ts` alike.
- Change: add the fixture; regenerate the golden with `UPDATE_GOLDEN=1 cargo test -p lelastslice-server --test content the_sample_episode_2_answer_matches_its_golden_file`, then run it again without the variable.
- Negative controls: the built page cannot be given a bad fixture, so the overlap check is proved on its own: a test "the overlap check sees two boxes that touch (negative control)" feeds the helper two overlapping rectangles and expects it to report them. Then set `.plot-bar-label` to 12px, see the print test fail; restore.
- Proof: `pnpm --filter @lelastslice/web test`, `pnpm --filter @lelastslice/web test:e2e figures accessibility cheat-sheet-print`, `cargo test -p lelastslice-server --test content`, `node packages/course-format/src/cli.ts validate courses`.

### Step 5: docs

- Builder: Claude Haiku, Agent model `haiku`, effort low. Enough because it restates this spec in existing documents.
- Files: `docs/specs/figures.md` (a `barPlot` section under Kinds with the shape and the width budget; the bar plot lines of `figure-plot` and `figure-prose`; a Web paragraph with the hidden table; the print line), `packages/course-format/README.md` (the Figures section, the rule list, the example now carrying four kinds), `docs/specs/episode-pages.md` (the sentence listing figure kinds), `docs/m1-plan.md` (piece 5b depends on 5a).
- Proof: `markdownlint-cli2` on the four files reports them linted with 0 issues.

### Done when

- All pass: `pnpm --filter @lelastslice/course-format test` and `typecheck`; `pnpm --filter @lelastslice/web test`, `typecheck`, `build`; `pnpm --filter @lelastslice/web test:e2e` for `figures.spec.ts`, `accessibility.spec.ts` (axe scans the sample episode's pages) and `cheat-sheet-print.spec.ts`; `cargo test -p lelastslice-server --test content`; both validate commands; then the ci-local skill.
- Exercised in the running app: the sample course's episode 2, lecture and cheat sheet, at 390 px and 1280 px, and the cheat sheet's print preview.
- A build that fails a step on these instructions is recorded in the Implementation Notes (step, model, what failed) and only then moves up one tier: `composer-2.5`, then `sonnet`, then `opus`; `haiku`, then `sonnet`. No step is built on Grok, so the Grok review stays a different family from every drafter.
- Review: Fable reviews all the work, with the shots at display width and at 6 cm (the decimal point in "0.09" and the room around each label are the two things to look at); a cross family review on `grok-4.7-high` through cursor-agent runs beside the first pass; repeat until a pass has no high or medium finding (decision-32). Opus checks the validator's number rules.
- Follow ups to open as tickets: error bars for episode 11 (S); grouped bars if a story asks (S to M).

### Acceptance criteria that are out of date, proposed wording

- AC 1: "The schema adds a barPlot kind with closed fields, and the validator refuses a value axis without 0, a value outside it and a label or value too wide for its bar, with tests".
- AC 2: "The app draws upright bars with required alt text, each label under its bar, each value at its end and a hidden table of both; the lecture and the cheat sheet print the same drawing, at most 8 cm and 6 cm wide, with every number and label at 7.5pt or more at 6 cm".
- AC 3: "docs/specs/figures.md states the kind; packages/course-format/README.md lists the new rule lines".
<!-- SECTION:PLAN:END -->

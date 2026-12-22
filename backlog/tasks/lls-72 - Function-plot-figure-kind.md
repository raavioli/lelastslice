---
id: LLS-72
title: Function plot figure kind
status: In Progress
assignee: []
created_date: '2026-12-07T09:38:56Z'
updated_date: '2026-12-22T08:16:14Z'
labels:
  - packages
  - web
milestone: m-1
dependencies: []
priority: medium
type: feature
ordinal: 85000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
M1 piece 5a (docs/m1-plan.md). Needed from MATH 101 episode 8, Slope (decision-36 order). Figure kinds today: still and vectorPlot (docs/specs/figures.md).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The schema adds a functionPlot kind with closed, kind specific fields
- [ ] #2 The expression is parsed by a small grammar with no eval or Function, and unsafe input is refused, with tests
- [ ] #3 The renderer draws with required alt text, and the handout print view shows a still fallback
- [ ] #4 docs/specs/figures.md states the kind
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
Spec by Fable 5.2, 2026-12-21, read at origin/main 647e0c7, from the Opus draft scratch/LLS-72/plan.md (findings checked again on disk). It follows the founder's model routing ruling of 2026-12-21 (Fable specs and reviews, cheaper models build), which is still an uncommitted draft in another lane and carries an id, decision-46, that main already uses for another decision; it needs a new id before it lands. The builder has only this text and the repo. Commands run from the ticket lane root.

### Goal

A lecture, cheat sheet or flash card can show a `functionPlot` figure: up to four curves, each given as a small expression in x, drawn by the app as plain SVG with marked points, a legend and alt text. The expression is read by our own parser, never by `eval`, and the same drawing prints at 8 cm on the lecture and 6 cm on the cheat sheet.

### Founder questions

- Q1 interaction. Default until the founder rules: the plot is static; a draggable point with a slope readout is a follow up ticket for episode 8. AC 3's "still fallback" is read as "the print is the same drawing".
- Q2 scale. Default until the founder rules: each axis has its own range and its own grid, because x squared on 0 to 4 needs y from 0 to 16.
- Q3 grammar. Default until the founder rules: numbers, `x`, `e`, `pi`, `+ - * / ^`, parentheses, unary minus, and `exp ln log2 log10 sqrt abs`.

### The shape, fixed for every step

```json
{
  "kind": "functionPlot",
  "alt": "Sample function plot: a curve that climbs faster and faster, and a dashed straight line that touches it at one point.",
  "caption": "Sample curve and sample line.",
  "axes": {
    "x": { "label": "x", "min": 0, "max": 4, "grid": 1 },
    "y": { "label": "y", "min": 0, "max": 16, "grid": 4 }
  },
  "functions": [
    { "id": "curve", "label": "x squared", "expr": "x^2", "colour": "tomato", "dashed": false },
    { "id": "line", "label": "4 times x, less 4", "expr": "4*x - 4", "colour": "basil", "dashed": true }
  ],
  "points": [{ "label": "P", "on": "curve", "x": 2 }]
}
```

`caption` and `points` are optional; every other key is required. `functions` holds 1 to 4, `points` 1 to 6, `expr` 1 to 120 characters. A point's y is never written: the app computes it. This exact object is the fixture in steps 2 and 6.

The grammar, with spaces allowed between tokens:

```text
expr   = term { ("+" | "-") term }
term   = unary { ("*" | "/") unary }
unary  = "-" unary | power
power  = atom [ "^" unary ]
atom   = number | "x" | "e" | "pi" | name "(" expr ")" | "(" expr ")"
number = digits [ "." digits ]
name   = "exp" | "ln" | "log2" | "log10" | "sqrt" | "abs"
```

So `-x^2` is minus (x squared), `2^-x` is legal, and `x^2^3` is x to the (2 to the 3). A word is the longest run of lower case letters and digits that starts with a letter, and must be exactly one of the names above. At most 16 parentheses may be open at once.

### Step 1: the expression parser

- Builder: `composer-2.5` through cursor-agent (no effort setting). Enough because the grammar, the interface and the whole test table are given here.
- Files: new `packages/course-format/src/expr.ts` and `packages/course-format/test/expr.test.ts`; `packages/course-format/package.json` gains the export `"./expr": "./src/expr.ts"`.
- Interface: `parseExpr(source: string): { ok: true; evaluate: (x: number) => number } | { ok: false; position: number; message: string }`, with `position` counted from 0. The parser builds a tree of tagged nodes and `evaluate` walks it with `switch` statements. Names are matched by a `switch` on the word, never by a lookup in an object or a Map. `evaluate` returns what `Math` returns, so `ln(0)` and `1/0` give values that are not finite and the caller checks `Number.isFinite`. The file imports nothing.
- Failing tests first, in `expr.test.ts`:
  - "evaluates the grammar": a table of source, x and value, with at least `x^2` at 3 gives 9, `-x^2` at 3 gives minus 9, `2^-x` at 1 gives 0.5, `x^2^3` at 2 gives 256, `1/(1+exp(-x))` at 0 gives 0.5, `2*pi` gives 6.283 to three places, `ln(e)` gives 1, `log2(8)` gives 3, `log10(1000)` gives 3, `sqrt(abs(-9))` gives 3, `1 - 2 - 3` gives minus 4, `8/4/2` gives 1.
  - "refuses what is outside the grammar, with a position": each of `2x`, `1e3`, `x.y`, `.5`, `5.`, `+x`, `x;1`, `'x'`, `"x"`, `x[0]`, `y=x`, `x,1`, `y`, `X`, `constructor(x)`, `toString(x)`, `__proto__`, `eval(x)`, `Function(x)`, `sin(x)`, `x x`, `(x`, `x)`, the empty string, a string of spaces, 121 characters, and 17 nested parentheses returns `ok: false` with `position` inside the string. Assert the exact position for `2x` (1), `1e3` (1) and `x;1` (1).
  - "no eval path exists: the source": read `src/expr.ts` as text and assert it holds none of `eval`, `Function`, `import`, `require`, `globalThis`, `constructor`, `prototype` as a whole word (so the name `evaluate` is fine), and no `[` character at all. With no `[` nothing can be looked up by a computed name, so write `Array<T>`, `.at(i)` and `charAt(i)`, and compare characters instead of using a regex class. The scan is a function `unsafeWords(text)` in the test file; a second test, "the scan sees each unsafe word (negative control)", feeds it a string holding each word and `[` and expects each reported.
  - "no eval path exists: at run time": `vi.spyOn(globalThis, 'eval')` and `vi.spyOn(globalThis, 'Function')`, parse and evaluate every case of the two tables, then expect neither spy called. Restore in `afterEach`.
- Negative controls: change the name `switch` to a lookup in a plain object, see the source scan fail on `[`; make power left associative, see `x^2^3` fail; drop the length limit, see the 121 character case fail. Restore each and see it pass.
- Proof: `pnpm --filter @lelastslice/course-format test expr` and `pnpm --filter @lelastslice/course-format typecheck`.

### Step 2: schema, types and the minimal example

- Builder: `composer-2.5`. Enough because this is JSON and type edits against a generated test.
- Files: `packages/course-format/schemas/common.json`, `src/types.ts`, `src/validate.ts` (the switch only), `examples/minimal/example-course/episodes/episode-1/lecture.json`, `test/figures.test.ts`, `test/closed.test.ts`, `apps/web/src/episode/Figure.tsx`, `apps/web/e2e/figures.spec.ts`.
- Failing tests first, in `test/figures.test.ts`:
  - Rename "holds both kinds of figure and validates" to "holds every kind of figure and validates" and expect a `functionPlot` at `/notes/whatThisReallyIs/steps/1/figure`.
  - New "every kind refuses every field of the other kinds (generated from the schema)": read `$defs.figure` from `common.json`; keep a table `OWN` of each kind's own fields (`still`: file; `vectorPlot`: axes, vectors, readouts, arcs, snap; `functionPlot`: axes, functions, points). Assert the kinds in `OWN` equal the `kind` enum and the `if` branches, and that for each kind the properties set to `false` in its branch are exactly every top level property except kind, alt, caption and its own. Then for each kind and each refused field, put a valid value on the example's figure of that kind and expect the one error "is not allowed here for this kind" at that field.
  - Add to `schemaCases`, one error each: a function plot without `functions`, with none, with five; an `expr` that is empty, over 120 characters, or a number; `dashed` that is not a boolean; an axis without `grid`; a `grid` of zero; a function colour of `cheese`; seven points; a point without `on`; a vector plot given a function plot's `axes`.
- Change, schema: add `functionPlot` to the `kind` enum. Add `$defs`: `plotColour` (the four tokens; `plotVector.colour` now refers to it), `functionAxis` (label, min, max, grid above zero), `functionAxes` (x and y, each a `functionAxis`), `plotFunction`, `plotPoint`; all closed, all keys required. The top level `axes` property keeps only a description, and each plot branch sets its own: `vectorPlot` gets `"axes": { "$ref": "#/$defs/plotAxes" }`, `functionPlot` gets `functionAxes`. Add `functions` and `points` at the top level. Every branch refuses every field of the other kinds; the new branch requires `axes` and `functions`.
- Change, types: `FunctionAxis`, `PlotFunction`, `PlotPoint`, `FunctionPlot`, and `Figure = StillFigure | VectorPlot | FunctionPlot`.
- Change, to keep both packages compiling: `checkFigures` in `validate.ts` and `Figure` in `Figure.tsx` each become a `switch (figure.kind)` whose `default` assigns the figure to a `never`. For now the `functionPlot` case does nothing in the validator and returns `null` in the web; steps 3 and 5 replace both. In `e2e/figures.spec.ts` narrow `plotData` by `kind` with a thrown error, never with a cast.
- Change, example: put the fixture object above on the second step of `whatThisReallyIs` in the minimal example's episode 1 lecture; add `points` to `OPTIONAL` in `closed.test.ts`.
- Negative controls: delete `vectors: false` from the `functionPlot` branch, see the generated test fail; delete `functions: false` from the `still` branch, see it fail; restore.
- Proof: `pnpm --filter @lelastslice/course-format test`, `pnpm --filter @lelastslice/course-format typecheck`, `pnpm --filter @lelastslice/course-format validate examples/minimal`, `pnpm --filter @lelastslice/web typecheck`.

### Step 3: validator rules

- Builder: `composer-2.5`. Enough because each rule is one test and one branch, modelled on `checkPlot`.
- Files: `packages/course-format/src/validate.ts`, `test/figures.test.ts`.
- Failing tests first, a new block "a function plot makes sense (figure-expression, figure-plot, unknown-function, duplicate-id)", each case breaking one thing and asserting its one error with `expectOnly`:
  - `figure-expression` at `/functions/0/expr` for `2x`, message holding "position 1"; and nothing else is reported for that function.
  - `figure-plot` for: an axis whose min is not below its max; more than 40 grid spaces on either axis; a curve with no point inside the plot (`x^2 + 100`); a point whose x is outside the x range; a point where its function is not defined (`ln(x)` with the point at 0); a point whose computed y is outside the y range; two points with one label.
  - `unknown-function` at `/points/0/on`; `duplicate-id` for a function id used twice.
  - `figure-prose` on an axis label, a function label and a point label holding an em dash; and a case proving `expr` is never checked as prose: `pi-x`, which the prose rule would call a hyphen joining two words, stays valid.
- Change: add `figure-expression` and `unknown-function` to `Rule`. Write `checkAxis(axis, at)` (min below max; at most 40 grid spaces, rounded as `checkPlot` rounds) as its own function, since LLS-73 reuses it. Write `checkFunctionPlot`: parse each `expr` with `parseExpr` from `./expr.ts`; when the ranges are good and the parse is good, sample 201 evenly spaced x values and require one finite value inside the y range; then the point rules. Extend the `figure-prose` text list for this kind.
- Negative controls: remove the visibility check, see the `x^2 + 100` case fail; remove a `figure-prose` entry, see its case fail; restore.
- Proof: `pnpm --filter @lelastslice/course-format test` and `node packages/course-format/src/cli.ts validate courses`.

### Step 4: the shared paper and the curve geometry

- Builder: Claude Sonnet, Agent model `sonnet`, effort medium, through the `lls-implementer` agent. Enough because it is pure functions with exact tests, but it moves code out of a live component, which wants a model that runs the whole web suite and reads its failures.
- Files: new `apps/web/src/episode/plotPaper.tsx`, `functions.ts`, `functions.test.ts`; `VectorPlot.tsx` (imports only); `NotesText.test.tsx`.
- Failing tests first, in `functions.test.ts`:
  - "the frame gives each axis its own scale": `plotFrame(x, y)` has width 340 and maps x min, x max, y min and y max to the four edges of the inner box (left 44, right 16, top 24, bottom 40, inner 280 by 210).
  - "a curve passes exactly through its values": for `x^2` on the fixture axes, one path whose points include `px(2), py(4)` to two decimals; no jitter.
  - "a curve breaks where it has no finite value": `ln(x)` on minus 2 to 4 starts after 0; `1/x` on minus 4 to 4 gives two pieces and no segment crosses x 0.
  - "an expression that does not parse draws nothing and does not throw".
  - "a point's row is computed": `pointRows` gives `{ label: 'P', value: 'x 2, y 4' }`, numbers through `formatNumber` at two decimals at most.
  - "tick text is 7.5pt or more when the figure is 6 cm wide": `TICK_FONT * ((6 / 2.54) * 72) / frame.width >= 7.5`, and the `.plot-tick` rule in `episode.css` (read with `?raw`) sets the same size as `TICK_FONT`.
  - "at most 6 tick labels per axis, and 0 is labelled when it is a grid value".
  - In `NotesText.test.tsx`, the allowlist test gains `@lelastslice/course-format/expr`.
- Change: `plotPaper.tsx` exports `gridValues` and the `COLOUR` map (moved from `VectorPlot.tsx`, which imports them and is otherwise untouched) and `PlotPaper`, the wobbled grid, axis lines, tick numbers and axis labels for a frame with one scale per axis; `xs` is optional so LLS-73 can leave out the upright lines. An axis line sits at 0, or at the nearest edge when 0 is outside the range. `functions.ts` exports `TICK_FONT = 16`, `plotFrame(x, y, bottom = 40)`, `curvePaths`, `pointRows`. `curvePaths` samples 281 x values, one per view unit; a sample is drawable when it is finite and within one y span beyond the range; a path ends at a sample that is not drawable, or where two neighbours differ by more than the y span.
- Negative controls: delete the break on a value that is not finite, see the `1/x` test fail; set `TICK_FONT` to 12, see the 6 cm test fail; remove `/expr` from the allowlist, see that test fail; restore.
- Proof: `pnpm --filter @lelastslice/web test` and `pnpm --filter @lelastslice/web typecheck`.

### Step 5: the drawing

- Builder: Claude Sonnet, Agent model `sonnet`, effort medium, through the `lls-ui-builder` agent with the model named by the caller. Enough because every drawing choice is fixed below; what is left is JSX and CSS against tests. Fable reviews the shots.
- Files: new `apps/web/src/episode/FunctionPlot.tsx`; `Figure.tsx`, `episode.css`, `figures.test.tsx`.
- Failing tests first, in `figures.test.tsx`, a block "a function plot":
  - "is one image named by its alt, with its caption, and no tab stop": `getByRole('img', { name: alt })`, no `slider`, nothing with `tabindex`.
  - "lists each function in a legend and each point as text": a list named "Legend" holding "x squared", "4 times x, less 4 (dashed)" and "P: x 2, y 4".
  - "draws one path per piece, in the function's colour, dashed when asked".
  - "draws a function plot on a card", beside the vector plot's card test.
- Change: `<figure class="figure figure-function">` holding `<svg class="plot" role="img" aria-label={alt}>` with every child inside one `aria-hidden` group: `PlotPaper`, then the curves clipped to the inner box (`clipPath` with a `useId` id), stroke `currentColor`, width 3, round caps, `stroke-dasharray="8 6"` when dashed, never jittered; each point a filled circle of radius 5 in its function's colour with its label 8 units up and right, held inside the frame. Under it `<ul class="plot-readouts" aria-label="Legend">`: per function a swatch and its label, with the visible words " (dashed)" when dashed, so colour is never the only cue; per point a `readout-name` and `readout-value`. Then the caption. The frame rule of `.figure-plot .plot` also covers `.figure-function .plot`. No hint, no live region, no animation. `Figure.tsx` returns it in place of the `null` of step 2.
- Known and accepted: the 7.5pt floor at 6 cm makes tick numbers about 26 px at the full 34rem width. The cure, if a reviewer asks, is a narrower figure, never a smaller font.
- Negative controls: pass the curve points through `jitterPts`, see "passes exactly through its values" fail; drop `aria-hidden`, see the one image test fail; restore.
- Proof: `pnpm --filter @lelastslice/web test`, `typecheck` and `build`.

### Step 6: the sample fixture and the browser tests

- Builder: Claude Sonnet, Agent model `sonnet`, effort medium, `lls-ui-builder`. Enough because the fixture and each assertion are given; it needs a model that can run Playwright and read a failure.
- Files: `courses/sample/episodes/episode-2/lecture.json` (the fixture on the worked example's first step) and `handout.json` (on `formulaAndCode`); `server/tests/fixtures/episode-sample-2.golden.json`; `apps/web/e2e/figures.spec.ts`.
- Failing tests first, in `figures.spec.ts`:
  - In both sizes, "the lecture window draws the function plot within its track" and the same for the cheat sheet: the image is visible by its alt, fits its track, no sideways scroll, and a shot is taken when `SHOTS_DIR` is set.
  - "the function plot prints at 6 cm with tick text of 7.5pt or more": print media on the cheat sheet; the `.figure-function .plot` box is at most 6 cm wide, and the computed font size of a `.plot-tick`, times box width over view box width, times 0.75, is at least 7.5. Take a shot at this size too.
  - The reduced motion test and the one page print tests (A4 and Letter) must still pass with the new figure on the sheet. If a sheet no longer fits one page, stop and record it; do not loosen the test.
- Change: add the fixture; regenerate the golden with `UPDATE_GOLDEN=1 cargo test -p lelastslice-server --test content the_sample_episode_2_answer_matches_its_golden_file`, then run it again without the variable.
- Negative controls: set `.plot-tick` to 12px, see the print test and the unit test fail; restore.
- Proof: `pnpm --filter @lelastslice/web test`, `pnpm --filter @lelastslice/web test:e2e figures accessibility cheat-sheet-print`, `cargo test -p lelastslice-server --test content`, `node packages/course-format/src/cli.ts validate courses`.

### Step 7: docs

- Builder: Claude Haiku, Agent model `haiku`, effort low. Enough because it restates this spec in two existing documents.
- Files: `docs/specs/figures.md` (a `functionPlot` section under Kinds with the shape and grammar; new rules `figure-expression` and `unknown-function` and the function plot lines of `figure-plot`; a Web paragraph; the print line; remove "functions" from Out of scope), `packages/course-format/README.md` (the Figures section, the rule list, the `./expr` export and that the example carries three kinds), `docs/specs/episode-pages.md` (the sentence listing figure kinds).
- Proof: `markdownlint-cli2` on the three files reports them linted with 0 issues.

### Done when

- All pass: `pnpm --filter @lelastslice/course-format test` and `typecheck`; `pnpm --filter @lelastslice/web test`, `typecheck`, `build`; `pnpm --filter @lelastslice/web test:e2e` for `figures.spec.ts`, `accessibility.spec.ts` (axe scans the sample episode's pages) and `cheat-sheet-print.spec.ts`; `cargo test -p lelastslice-server --test content`; both validate commands; then the ci-local skill.
- Exercised in the running app: the sample course's episode 2, lecture and cheat sheet, at 390 px and 1280 px, and the cheat sheet's print preview.
- A build that fails a step on these instructions is recorded in the Implementation Notes (step, model, what failed) and only then moves up one tier: `composer-2.5`, then `sonnet`, then `opus`; `haiku`, then `sonnet`. No step is built on Grok, so the Grok review stays a different family from every drafter.
- Review: Fable reviews all the work, with the shots at display width and at 6 cm (the decimal point and the curve breaks are the two things to look at); a cross family review on `grok-4.7-high` through cursor-agent runs beside the first pass; repeat until a pass has no high or medium finding (decision-32). Opus checks the maths of the grammar tests.
- Follow ups to open as tickets: the draggable point with a slope readout (M); the vector plot's tick text, about 6.4pt at 6 cm (S).

### Acceptance criteria that are out of date, proposed wording

- AC 2: "The expression is parsed by a small grammar in packages/course-format/src/expr.ts with no eval, no Function and no lookup by a computed name; unsafe input is refused with a position; a source scan and a run time spy prove it".
- AC 3: "The app draws the plot with required alt text, a legend and each marked point as text; the lecture and the cheat sheet print the same drawing, at most 8 cm and 6 cm wide, with tick text of 7.5pt or more at 6 cm". There is no still fallback to build: the drawing is static.
- AC 4: "docs/specs/figures.md states the kind and no longer lists function plots as out of scope; packages/course-format/README.md lists the new rules".
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Merged by PR #179 (merge ff88caf, head 8bfd1a9; hosted CI run 51004561491 green on the head). Not yet deployed: the founder deferred pilot deploys on 2026-12-22 until after the UI work; deploy with the curriculum request (main at or after 2ec8cc5), walk the sample episode 2 cheat sheet plot live, then close. Reviews: Fable and Gemini pass 1, Gemini passes 2 and 3, Opus passes 4 to 6 (one high fixed: log curves drew nothing); last pass clean.
<!-- SECTION:NOTES:END -->

# Figures

Status: spec for the figures lane, 2026-11-05; function plots added
2026-12-21 (LLS-72). The founder asked for visuals in episodes, of three
kinds: still hand drawn figures that print on the cheat sheet, an
interactive vector plot that the app draws from data, where the learner
drags a vector tip and watches its length, the angle and the cosine
change, and a function plot of up to four curves given as small
expressions in x, with marked points and a legend. Episode 2.1 of Essential
Maths, "Two Pizzas, One Flavour", is the first to use still and vector
figures, in a later lane; this lane adds the platform and one of each
kind to the sample course's episode 2.

## Where a figure goes

A figure is an optional `figure` key, one figure per passage or card, on:

| File | Passages |
| --- | --- |
| `lecture.json` | every story scene; the notes of `coldOpen`, `theTrick` and `theCatch`; each step of `whatThisReallyIs` and of its worked example; `formulaBesideCode` |
| `handout.json` | `kitchenPicture`, each step of `mechanism`, `formulaAndCode`, `theCatch` |
| `deck.json` | any flash card, of every kind; the figure shows on both sides of the card |

The figure shows under the passage's text; on a flash card it shows under
the card's text, and stays, as it is, when the card is flipped. It states
nothing the passage does not cite: the passage's `facts` cover it. The
`next` note and the tests take no figure: `next` states no fact, and tests
stay text, so a test question must be answerable without one. The schema
refuses a `figure` key on a test question, in a season test and in the
final test alike.

## Kinds

### still

```json
{
  "kind": "still",
  "file": "two-arrows.svg",
  "alt": "Two arrows from one corner, pointing almost the same way.",
  "caption": "The family size and the personal margherita."
}
```

- `file` is a slug followed by `.svg`; the file is
  `episodes/<episode>/figures/<file>`.
- `alt` is required: what the figure shows, for a screen reader.
- `caption` is optional and shows under the figure.
- The app shows the file as an image, and an image cannot load the
  page's web fonts, so text in a still figure falls back to a font on the
  device. Name a fallback (`'Patrick Hand', 'Comic Sans MS', cursive`)
  and keep words few; the caption is where words belong.

### vectorPlot

```json
{
  "kind": "vectorPlot",
  "alt": "Two arrows from the origin; drag the tip of b to change it.",
  "caption": "Drag the tip of b and watch the cosine.",
  "axes": {
    "x": { "label": "cheese", "min": -1, "max": 5 },
    "y": { "label": "basil", "min": -1, "max": 4 },
    "grid": 1
  },
  "vectors": [
    { "id": "a", "label": "a", "x": 4, "y": 1, "colour": "tomato", "draggable": false },
    { "id": "b", "label": "b", "x": 2, "y": 3, "colour": "basil", "draggable": true }
  ],
  "readouts": [
    { "kind": "length", "of": "b" },
    { "kind": "angle", "between": ["a", "b"] },
    { "kind": "cosine", "between": ["a", "b"] },
    { "kind": "dot", "between": ["a", "b"] }
  ],
  "arcs": [{ "between": ["a", "b"] }],
  "snap": true
}
```

- `axes.x` and `axes.y` each have a `label` and a range, `min` to `max`.
  `grid` is the spacing of the grid lines, in the plot's units, on both
  axes.
- Both axes are drawn at the same scale, always: one unit across is one
  unit up, so the angle the learner sees is the angle the readout gives.
- `vectors`, one to four, each drawn as an arrow from the origin to
  (`x`, `y`): an `id` unique in the plot, a `label`, a `colour` and
  whether the learner may drag its tip.
- `colour` is a palette token: `tomato`, `basil`, `olive` or `ink`. These
  are the tokens that keep a contrast of at least 3 to 1 against the
  paper, the minimum for a graphic; `cheese` and `dough` do not.
- `readouts`, optional: `length` of one vector (`of`), or the `angle`
  (degrees), `cosine` or `dot` product `between` two vectors.
- `arcs`, optional: an arc at the origin marking the angle `between` two
  vectors.
- `snap`, optional, default false: a dragged tip lands on whole numbers.
- `alt` is required and `caption` optional, as for a still figure.

### functionPlot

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

- `caption` and `points` are optional; every other key is required.
- `axes.x` and `axes.y` each have a `label`, a range `min` to `max`, and a
  `grid` above zero. Each axis has its own scale and its own grid spacing,
  so x squared on 0 to 4 can use y from 0 to 16.
- `functions`, one to four: an `id` unique in the plot, a `label`, an
  `expr` of 1 to 120 characters, a `colour` token (`tomato`, `basil`,
  `olive` or `ink`) and whether the curve is `dashed`.
- `points`, optional, one to six: a `label`, the `id` of the function they
  sit on (`on`) and an `x`. The app computes y; it is never written in
  the JSON.
- `expr` is read by a small grammar in `packages/course-format/src/expr.ts`
  with no `eval`, no `Function` and no lookup by a computed name. Spaces
  may sit between tokens.

The grammar is:

```text
expr   = term { ("+" | "-") term }
term   = unary { ("*" | "/") unary }
unary  = "-" unary | power
power  = atom [ "^" unary ]
atom   = number | "x" | "e" | "pi" | name "(" expr ")" | "(" expr ")"
number = digits [ "." digits ]
name   = "exp" | "ln" | "log2" | "log10" | "sqrt" | "abs"
```

So `-x^2` is minus (x squared), `2^-x` is legal, and `x^2^3` is x to the
(2 to the 3). A word is the longest run of lower case letters and digits
that starts with a letter, and must be exactly one of the names above. At
most 16 parentheses may be open at once. `parseExpr` returns an evaluator
or a refusal with a position counted from 0.

- `alt` is required and `caption` optional, as for the other kinds.

## Validator rules

Each rule has a test that breaks it alone and asserts its one error, the
negative control that the check fires; the sample course and the minimal
example, which carry every kind, are the positive case. New rules:

1. `figure-file`: a still figure's file exists in the episode's
   `figures/` folder, is a regular file (not a link, which could point
   outside the course), lies inside the course folder once every link on
   its way is followed (so a linked `figures/` or episode folder cannot
   lead out of it; a link that stays inside is fine), is at most 512 KiB,
   is UTF 8, and is an SVG: one root `svg` element in the SVG namespace
   with a `viewBox` of four numbers, a positive width and height. The
   `viewBox` lets it scale to any width.
2. `figure-safety`: the SVG holds nothing that can run, load or move:
   - only elements on a list of drawing elements: `svg`, `g`, `defs`,
     `title`, `desc`, `path`, `line`, `polyline`, `polygon`, `rect`,
     `circle`, `ellipse`, `text`, `tspan`, `marker`, `linearGradient`,
     `radialGradient`, `stop`, `clipPath`, `mask`, `pattern`, `symbol`,
     `use`, `style`, `filter` and the filter primitives `feTurbulence`,
     `feDisplacementMap`, `feGaussianBlur`, `feOffset`, `feBlend`,
     `feMerge`, `feMergeNode`, `feFlood`, `feComposite`, `feColorMatrix`, and
     `metadata`, which is not drawn and may carry an `id` and text or
     allowed children, no other attribute (Inkscape's Plain SVG may emit
     one). So `script`, `foreignObject`, `iframe`, `image`, `a`, the animation
     elements (`animate`, `set` and the rest) and anything else are
     refused. A list of what is allowed, rather than of what is not,
     means a dangerous element nobody thought of is refused too.
     Animation is refused because a still figure must stay still for a
     learner who asks for reduced motion.
   - no event handler attribute (any name starting `on`);
   - `href` and `xlink:href` only to a fragment in the same file
     (`#name`);
   - `url(...)` in any attribute or style only to a fragment, `url(#name)`;
   - only CSS functions that draw and load nothing, in any attribute or
     style (the `class` attribute is a list of names, not CSS, and is not
     read for functions): `url` (to a fragment), `rgb`, `rgba`, `hsl`,
     `hsla`, `hwb`, `lab`, `lch`, `oklab`, `oklch`, `color-mix`, the
     transforms (`translate`, `rotate`, `scale`, `matrix`, `skew`,
     `skewX`, `skewY`, their axis forms and the 3d forms such as
     `translate3d`, `rotate3d`, `scale3d`, `matrix3d`, `translateZ`,
     `rotateX`, `rotateY`, `rotateZ`, `scaleZ`), `perspective`, `var`,
     `calc`, `min`, `max`, `clamp`
     and the selector functions `not`, `is`, `where` and the `nth`
     forms. So `image-set()`, `-webkit-image-set()`, `cross-fade()`,
     `image()`, `src()` and any other are refused, since they can load
     without `url()`;
   - no `javascript:` and no `data:` anywhere in an attribute or style,
     after character references such as `&#106;` are decoded;
   - a style, in a `style` element or attribute, holds no CSS escape, no
     CSS comment (either can split a token), no `@` rule (`@import`,
     `@font-face` and `@keyframes` load or animate) and no `animation` or
     `transition` property, with or without a vendor prefix such as
     `-webkit-`: a still figure must stay still;
   - a `style` element holds text alone: no comment, element or
     instruction inside it, which could split a token such as `url(` or
     `@import` in two; its whole text is checked once, at its end;
   - no doctype, entity declaration, `CDATA` section or processing
     instruction other than the leading `<?xml ...?>`; no namespace but
     SVG and XLink, and of the `xml:` attributes only `xml:space` and
     `xml:lang` (`xml:base` would change where an address points);
   - at most 100 `use` elements, and no `use` of something that is or
     holds another `use`, so copies cannot multiply.
   The checker is a small tokenizer in `packages/course-format/src/svg.ts`
   with no new dependency, linear in the size of the file; anything it
   cannot read as well formed XML is refused under `figure-file`. A file
   with many problems lists the first 50, then how many more there are.
3. `figure-plot`: a plot's numbers make sense.
   - For a vector plot: each axis has `min` below `max`, and the origin
     in its range, since every arrow starts there; the longer axis has at
     most 40 grid spaces (41 grid lines), and neither axis is more than
     three times as long as the other; every vector's tip is inside the
     ranges; a readout or arc `between` names two different vectors; no
     readout or arc is given twice (a pair is the same either way round);
     with `snap`, every range end and every tip is a whole number.
   - For a function plot: each axis has `min` below `max` and at most 40
     grid spaces on that axis; each function's expression must parse and
     the curve must have at least one finite sample inside the y range;
     each point's `x` must lie in the x range, its function must be
     defined and finite at that `x`, and the computed y must lie in the
     y range; no two points may share a label.
4. `figure-expression`: each function's `expr` must parse under the
   grammar above; a refusal names the position.
5. `unknown-vector`: a readout's `of` and `between` and an arc's `between`
   name vectors of the plot. A vector id used twice is `duplicate-id`.
6. `unknown-function`: a point's `on` names a function of the plot. A
   function id used twice is `duplicate-id`.
7. `figure-prose`: a figure's `alt`, `caption`, axis labels, vector
   labels, function labels and point labels are printable ASCII, with no
   dash glyph, no double hyphen and no hyphen joining two words, the
   repo's prose rule.
8. `reviewer-note`: no note to the reviewer reaches a learner. Every
   string, under any key, in a lecture, handout, deck or test file, and the
   `title` and `desc` text of each still figure's SVG, must not hold the
   phrase "for the check" in any case. That catches "[for the check]" and
   "are marked for the check". The pattern is narrow on purpose: ordinary
   brackets such as "[0, 1]" and the word "check" alone stay legal.

The schemas check the shapes: the kinds, the required keys, the file name
pattern, the colours, a `grid` above zero, one to four vectors or
functions, two ids in each `between`, and one to six optional points.

## Text size

No text in a figure SVG may render under 10 px when the SVG is drawn 900 px
wide. The rendered size is the text's font size, times the scale of every
ancestor group, times 900 over the viewBox width. The rule is checked by
`packages/course-format/test/figure-text-size.test.ts`, for every math-101
episode, read from its episodes folder, so a new episode is checked too
(LLS-161).

A label that does not fit its share sized tile at that size sits below the
tile. The tile keeps its width, so every share stays exact and readable by
width; the tile is never widened to make room for its label (decision-50).
No test checks this rule; the figure review does.

## Server

`GET /api/courses/{course}/episodes/{episode}/figures/{file}` serves a
still figure. The server reads the figure files once at startup, in the
same read as the episode content, and holds them in memory, so a request
does no file work.

- It walks each lecture, handout and deck for `figure` objects of kind `still`
  and loads only the files they name; a file nobody names is never
  served. Any other name, or any figure of another episode, answers 404
  `{"error":"figure"}`.
- A named file must be a slug followed by `.svg`, a regular file in the
  episode's `figures/` folder (not a link itself), whose real path, with
  every link followed, lies inside the course folder's real path, and at
  most 512 KiB, or the server refuses to start and names it, as for a
  missing episode file. It is opened once and read with the size cap, so
  nothing can change between a check and the read.
- The server runs no safety check of the SVG itself. That is the
  validator's, and nothing ships without it: CI validates `courses`,
  `deploy/preview.sh` validates the folder it previews, and the server
  image (`deploy/server.Dockerfile`) copies its courses from a build
  stage that runs the validator over them, so a failing check fails the
  image build.
- The answer carries `Content-Type: image/svg+xml`,
  `X-Content-Type-Options: nosniff`,
  `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`,
  an `ETag` (a hash of the file, taken at startup) and
  `Cache-Control: public, max-age=300`; a request whose `If-None-Match`
  names the tag answers 304. These are the second line of defence: an
  SVG drawn through `<img>` never runs a script or loads anything, by the
  browser's own rule, and the policy covers the case where someone opens
  the figure's address directly, as a document of its own. An
  independent review on 2026-11-05 confirmed in Chromium that both
  stopped the two payloads the checker then missed.
- Every miss under `/figures`, including an empty or deeper path,
  answers 404 `{"error":"figure"}`.
- The content answer keeps the figure as the file holds it. The web app
  builds the address from the course, the episode and `file`.

Why a route rather than inlining the SVG into the content answer: the web
app must draw a still figure as an image, never as markup in the page,
and an image needs an address. A `data:` address in the content answer
would work, but it would put every figure's bytes in every load of the
episode, keep them from being cached, and stop the content answer being
the files exactly as written.

## Web

- A still figure is an `img` with the figure's `alt`, inside a `figure`
  with the caption as its `figcaption`. The SVG markup never enters the
  page, so nothing in it can touch the page.
- A vector plot is drawn by the app as an SVG in a `figure`, in the hand
  drawn look: the grid and axes are wobbled once with the campus's
  precomputed jitter (`apps/web/src/iso/jitter.ts`); the arrows, which
  move, are drawn straight, so they do not shimmer as they move. Colours
  are the design tokens.
- A function plot is drawn by the app as an SVG in a `figure`, static: no
  draggable control, no hint and no live region. The grid and axes use the
  same wobbled paper as a vector plot; the curves are sampled from each
  `expr`, clipped to the inner box, drawn straight in the function's
  colour, dashed when asked, and never jittered. Marked points are filled
  circles with their label beside them, held inside the frame. The SVG is
  one image (`role="img"`) named by `alt`, with every graphic child inside
  an `aria-hidden` group. Under it a legend lists each function with a
  swatch and its label, adding the visible words " (dashed)" when the curve
  is dashed, so colour is never the only cue; each point shows as text
  ("P: x 2, y 4"). Tick labels use at most six numbers per axis, and 0 is
  labelled when it is a grid value. Expressions that do not parse draw
  nothing and do not throw.
- A figure sizes itself from its container, never the window: it is as
  wide as the passage it sits in, up to 34rem, with the height following
  the plot's own proportions. So it fits a phone at 390 px, a laptop at
  1280 px and a window resized to any width.
- Each draggable tip is a focusable control (`role="slider"`), named for
  its vector ("Tip of b"), whose value text is its coordinates
  ("x 2, y 3"), so a screen reader says where it is as it moves.
  - Drag it with a mouse, pen or finger; the page does not scroll while a
    tip is held (`touch-action: none` on the tips alone).
  - Or focus it with Tab and move it with the arrow keys, one small step
    at a time, and five with Shift. The small step is a tenth of the grid
    spacing, or 1 with `snap`. A key pressed with Alt, Control or Command
    is left to the browser, and an arrow key never scrolls the page.
  - A dashed ring marks the tip when it has keyboard focus. Grabbing a tip
    with a pointer focuses it too, so the keys carry on from there, but
    shows no ring.
  - A tip stays inside the ranges, and its coordinates are kept on the
    small step, so every readout can be worked out from the coordinates
    shown.
- Under the plot a list shows each vector's coordinates, beside a swatch
  of its colour, and each readout, updated as the tip moves; the text is
  ink, so it reads at any size. A polite live region reads out the moved
  tip's coordinates and the readouts once the tip has been still for half
  a second, not on every step.
- Readouts are computed as the episodes teach: the dot product is
  `a.x * b.x + a.y * b.y`, the length is `sqrt(a . a)`, the cosine is
  `a . b / (|a| |b|)`, and the angle is the arc cosine of that, in
  degrees from 0 to 180. When either vector has zero length the angle
  and the cosine show "no angle" and the arc is not drawn. Length and dot
  product show two decimals at most, the cosine three and the angle one,
  without trailing zeros.
- The plot animates nothing, so reduced motion needs nothing turned off.
  A browser test checks that nothing in a figure animates, but it cannot
  see inside an image; a still figure stays still because the validator
  refuses animation elements, `@keyframes`, `animation` and `transition`.
- A still figure loads lazily on the lecture, which is long, and at once
  on the cheat sheet, which must have every image in hand when it prints.
  It takes no width or height: the page cannot know a figure's shape
  before it loads, so the space under it fills in as it does.
- Printed, a vector plot is a still snapshot of where its tips are: the
  hint line and the focus ring are hidden, the readouts print. A function
  plot prints the same drawing as on screen, with the legend and each
  point as text. Figures print at most 8 cm wide on the lecture and are
  never split across pages; on the cheat sheet they print at most 6 cm
  wide (episode-pages.md, "Handout page"), and tick numbers on a function
  plot stay at least 7.5 pt when the plot box is 6 cm wide.
- The pages take the course and episode slugs (`figures`) beside the
  lecture, handout or deck, to build the figure addresses.
- A still figure has a button "Larger" above its picture (LLS-163). It is
  a toggle: `aria-pressed` says whether it is on, and its name stays
  "Larger". On, the figure takes the class `figure-large`: the picture is
  600 pixels wide, or the whole box where that is wider (it never makes the
  picture smaller). The figure lifts its usual width cap while large, so on
  a wide window the picture grows whole; it sits in the figure's own box,
  which scrolls sideways only where the window is narrower than the picture.
  That box is a keyboard stop named "Larger picture:"
  and the caption (the alt text where there is none). The button is described
  by the figure's caption. The button and the large size are for the screen
  alone: the button is hidden in print and the 6 cm and 8 cm print widths
  above are unchanged. A plot has no such button, since it is drawn at any
  width.

## Out of scope

- Figures in tests: tests stay text.
- Other plot kinds (points alone, matrices as transforms).
- A rule against an SVG file in `figures/` that no figure names; the
  server never serves it, so it is harmless.
- Captions with formulas.

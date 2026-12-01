# Visual spec: figures for the Math Kitchen

The design spec the drafting lanes and the illustration lane build from,
written 2026-11-06. The mechanisms the figures show are fixed in
[story-bible.md](story-bible.md) and in the [university
legend](../../university/legend.md); this file says what to draw, at
what size, in which slot, and how a reviewer judges it.
The critique that motivates it is [evaluation.md](evaluation.md).

## What the platform allows today

From `docs/specs/figures.md` at the repo root, read on 2026-11-06:

- A figure is an optional `figure` key, one per passage, on every lecture
  story scene; on the notes of the cold open, the trick and the catch; on
  each step of "what this really is" and of its worked example; on the
  formula beat; and on the handout's kitchen picture, mechanism steps,
  formula and catch. The `next` note, the deck and the tests take none
  today. The founder decided on 2026-11-06 that flash cards may carry a
  figure as their cue and that tests stay text only; the deck schema has
  to gain the field.
- Two kinds exist: `still`, an SVG file in the episode's `figures/`
  folder, and `vectorPlot`, drawn by the app from data. A still must be
  one SVG under 512 KiB with a `viewBox`, built only from drawing
  elements, with no script, image, link, animation or outside reference;
  the checker refuses the rest. The kit's `lls-ink` filter is allowed.
- Figures print at most 8 cm wide and are never split across pages.
- The lecture window in the app screenshots is about 800 pixels wide,
  so a figure gets about 720 pixels of content width on a laptop and
  less on a phone.

Three things in this spec need platform work and are marked
**needs platform** where they appear: new interactive kinds, the figure
field on a flash card (decided for, not yet built), and the roadmap
window. None blocks the still figures.

## Principles

1. **One idea per figure.** A figure that shows two concepts is two
   figures. The test: its caption fits in one sentence that names one
   thing to look at.
2. **Relations before looks.** Every figure is drawn from a mapping row
   in the bible (kitchen thing, maths thing, inference). The parts of the
   object that stand for parts of the maths are drawn; a part that stands
   for nothing is left out, even if a real kitchen would have it. This is
   Mayer's coherence principle applied with a knife.
3. **Progressive reveal, never animation.** A process is a strip of
   numbered panels at one scale, or an interactive figure the learner
   steps through with a button. Nothing moves by itself, which is also
   what the checker and reduced motion require.
4. **Predict, then manipulate, then read.** An interactive figure opens
   with a question and hidden readouts; the first drag or choice reveals
   them. Linked views: the concrete object (dough, wheel, pins) and the
   abstract view (bars, a curve, numbers) change together, as Victor's
   ladder and Batra's softmax article do.
5. **Colour is meaning, from the legend, and never the only signal.**
   Tomato is what you move, basil what is true, cheese what the Head
   Chef thinks, olive the comparison, ink the structure, hatching what
   is lost, and a dashed chalk outline where the picture lies. Every
   coloured thing is also labelled by caption, shape or position.
6. **Concreteness fading inside every episode.** The order of the
   figures from the cold open to the formula beat is pizza, then bars,
   then numbers, then the formula; the formula beat's figure is a four
   panel strip that shows the whole fade in one row, and every episode
   ends on the formula.
7. **Labels on the thing.** Where a word must appear in a still it is
   as close as possible to the object; most words go in the caption. Load
   bearing numbers inside a still are drawn with the numeral set
   (below), never typed, so they keep the kit's hand and survive the
   font fallback.
8. **Mark the break in the picture too.** The catch beat's figure shows
   the picture at the point where it stops being true, with the untrue
   region inside a dashed chalk outline, under the words "Out of the
   kitchen". Never hatch it: hatching means what is lost, and the two
   marks are never swapped.
9. **Distinct pictures.** No two signature figures in the course may be
   confusable at thumbnail size; the picture list in the bible's memory
   system is the check. In particular an undressed sliced pizza (a
   number grid) and the Order Wheel (a distribution) are never alike: the
   pizza lies flat, has a crust and equal slices; the wheel stands
   upright on the wall, has a pointer, unequal wedges and no crust.
10. **Accessible by construction.** Every figure has a `title` and a
    `desc` (stills) or an `alt` (both kinds) that says what it shows and
    what the learner should notice; handles are keyboard operable;
    readouts are text; contrast is ink on paper.

## Figure kinds

### Scene still

- **Purpose.** Set the incident: who, where, and the object in its
  failing state. The only kind that shows the room.
- **Layout and size.** `viewBox 0 0 1200 800`, composed from the kit as
  its README describes, the room drawn first, one filter group for the
  pieces, grain last. At most four kit pieces besides the room. The
  mechanism object is in the centre third and in its failing state (the
  needle not moving, the page reading 0.0, the ledger holding out the
  wrong card).
- **Kit.** Cast and props only; no tally marks, toppings or pizzas that
  carry no maths in this episode.
- **Accessibility.** `title`: the scene in one line. `desc`: the
  failing state in one sentence, then where to look.
- **When.** The last scene of the cold open, once per episode, with a
  prediction question in the caption. Never in the handout.

### Mechanism diagram

- **Purpose.** One object drawn so that its parts are the parts of the
  maths, from one mapping row.
- **Layout and size.** `viewBox 0 0 1200 700`, the object alone on
  paper, no room. Up to four numbered callout badges (drawn numerals in
  a circle) placed on the parts, keyed to numbered phrases in the
  caption. Minimum stroke 3 units so the print at 8 cm holds.
- **Kit.** The object's kit piece or a composition of pieces; the legend
  colour for each part.
- **Accessibility.** `title` names the object and the concept. `desc`
  walks the badges in order.
- **When.** One per concept in "what this really is", reused by the
  handout's mechanism step for the same concept (same file). The break
  figure of the catch is a mechanism diagram with the untrue region
  inside a dashed chalk outline and the words "Out of the kitchen" in
  its caption.

### Step through sequence

- **Purpose.** A process in three or four states.
- **Layout and size.** A strip, `viewBox 0 0 1200 400`, three or four
  panels of equal width at one scale with a drawn numeral in each
  corner; or a two by two grid at `1200 x 800` when the panels need
  height. Nothing changes between panels except the process.
- **Kit.** The same pieces in every panel, so the eye reads the change.
- **Accessibility.** `desc` narrates the panels in order.
- **When.** For cuts of the dough, flakes piling up, a complaint passed
  back, a plate put back and drawn again; whenever the lecture text says
  "then". The fading strip of the formula beat is this kind with four
  panels, one per rung: pizza, bars, numbers, formula.

### Interactive plot

- **Purpose.** Direct manipulation with linked views and readouts.
- **Layout and size.** The app draws it: a plot area of about 800 by
  600 units with a readout column to its right, which drops below the
  plot under 560 pixels of width. Handles are at least 24 pixels,
  focusable, and move by one grid step with the arrow keys. A `predict`
  question shows first and the readouts stay hidden until the first drag
  or step. No timers, no transitions; "run" buttons render the final
  state, and a `seed` makes any random run repeatable.
- **Kit.** Legend colours by name: `vectorPlot` already takes `tomato`,
  `basil`, `olive` and `ink`, and the new kinds add `cheese` for the
  Head Chef's wedges and predictions; drawn objects (dough, wedges,
  pins) in the kit's flat style without the tremble filter, which is too
  costly to apply live.
- **Accessibility.** `alt` describes the starting state and what
  dragging changes. Readouts are text. Nothing is conveyed by motion.
- **When.** The trick, the worked example and the catch of every episode
  that has a kind for its mechanism; the handout prints the readouts, as
  the figures spec already says.

### Comparison small multiples

- **Purpose.** "Compared to what": the same picture under three or four
  settings.
- **Layout and size.** `viewBox 0 0 1200 450`, panels of equal width,
  identical axes and scale, one label each in the caption. Tufte's
  rules: same scale, no panel decorated differently.
- **Kit.** As the mechanism diagram.
- **When.** Formats (fp32, fp16, bf16), temperatures, batch sizes, a
  stiff ruler against a loose wire, forward against reverse leash.

### Cheat sheet poster

- **Purpose.** The one picture a learner redraws from memory: the whole
  mechanism of the episode in a single drawing, formula beside it.
- **Layout and size.** `viewBox 0 0 1200 800`. The object large, at
  left; the formula at right, drawn in the numeral set with the kit's
  font fallback for letters; the two scores or numbers of the running
  ticket beside the formula. Must read at 8 cm wide: no detail under 12
  units, strokes 3 and up, at most six labelled parts.
- **Kit.** The mechanism's pieces; no room.
- **Accessibility.** `desc` is the caption a learner would write.
- **When.** The handout's kitchen picture, once per episode. Its caption
  ends "Close this and draw it."

### Flash card picture

Founder decision, 2026-11-06: a flash card may carry a figure as its
cue; a test question stays text only. The deck schema needs a `figure`
field on a card to carry it (needs platform).

- **Purpose.** The retrieval cue: one object, no words, on the front of
  the card for one concept, so the learner produces the maths from the
  picture before flipping.
- **Layout and size.** `viewBox 0 0 600 600`, square, the object alone
  on paper, no room, no numbers unless the number is the cue (the 0.0
  page keeps its 0.0).
- **Which figure.** The episode's mechanism diagram for that concept,
  cropped to its object and saved as its own file
  (`card-<concept>.svg`), so a card never loads a lecture figure; a step
  through contributes its decisive panel. The crop is made by the kit
  generator, not by hand, so the card and the lecture never drift apart.
- **The back.** Text: the one line maths, with the running ticket's
  number where there is one ("on bf16 the step after 1 is 1/128, so a
  0.001 flake rounds away"); and, optionally, the same picture with its
  one badge label revealed, as a second file. The back never introduces
  a new picture.
- **Kit.** One piece or a tight composition; the legend colours.
- **Accessibility.** `alt` names the object and asks the card's question
  in words, so a screen reader gets the same cue; the back's text is the
  whole answer.
- **When.** One per concept card, so a five concept episode has five
  card pictures. Until the schema field lands, the card front names the
  picture in words, as the bible says, as a stopgap and never as the
  design.

### Roadmap (needs platform)

The learner journey map of [roadmap.md](roadmap.md), drawn by the app as
one SVG from `course.json`, the concept pages' `needs` relations,
`roadmap.json` and the learner's `episode_progress` rows. It is a figure
kind of its own because it carries state, is never a still file, and
opens as a window.

- **Purpose.** The route through the seven rooms with every stop, the
  prerequisite arrows, the image threads, the doors with their
  cliffhangers, and the learner's place on it.
- **How it opens.** As the Roadmap window, a floating window over the
  campus like every other campus link (founder decision of 2026-11-05:
  campus links open as windows that move, resize, minimise and
  maximise). One Roadmap window exists at a time, like the Course window.
  It opens from the course's tile on the campus, from the Course window's
  header, and from an Episode window's "You are here" link under the
  title. Opened while the Episode window is showing, it takes the space
  to the right of it when that is at least 280 px wide, as Notes does;
  otherwise it opens over the campus at 62 percent of the width and
  three quarters of the height. Activating a stop opens the episode in
  the Episode window and leaves the Roadmap window where it is.
- **Desktop layout.** A ribbon: `viewBox 0 0 2400 900`, scaled to the
  window's width and scrolled sideways when narrower than 1200 px. The
  seven rooms are seven boxes left to right, each as wide as its stop
  count needs (a stop is a 120 unit slot), with the room's name and
  season title at the top and its fixed objects drawn faintly along the
  back wall as the bible's room table lists them. Stops sit on one route
  line through the rooms at mid height, numbered, with the story title
  below and the lesson name under it in a smaller hand. Prerequisite
  arrows run above the route as arcs, higher the further they reach,
  drawn in ink at 2 units, dashed when unmet (see the state table in
  roadmap.md). Threads run below the route in lanes, one lane each, in
  their colour and dash, with their glyph at every stop they pass; a
  selected thread is also drawn through the stops themselves at 6 units
  and everything off it is dimmed to 40 percent. Doors are drawn in the
  wall between rooms, with the clock above and the question shown on
  focus or hover. The "you are here" marker is the Head Chef's kit
  figure at 0.25 scale standing on the stop.
- **Phone layout (390 x 844).** A column: `viewBox 0 0 390 H`, scrolled
  vertically, with H growing with the stop count (a stop is a 96 unit
  row). Rooms are stacked, each a band with its name; the route runs
  straight down the left third; each stop is a row with the number and
  state glyph on the route, the story title and lesson name to the right
  in two lines, and the thread glyphs it belongs to as a small row of
  icons under the title. Prerequisite arrows are not drawn on the phone;
  each stop's "builds on" list is in the text list below and in the
  Episode window's "Before this one" box. Threads are drawn only when one
  is selected, as a single line down the route touching its stops; the
  thread legend is a horizontal scroller above the map. Doors are full
  width bands between rooms carrying the clock and the question. The
  marker and the state glyphs are the same as on the desktop.
- **Generation.** The generator in the course format package takes the
  five inputs listed in roadmap.md, derives the arrows from the `needs`
  relations (one arrow per pair of stops, from the teaching stop of the
  needed concept to the stop that needs it), lays out rooms and stops
  from course order alone, validates every thread (stops exist, in
  course order), and emits the SVG plus the text list. It runs in the
  validator without progress (so CI fails on a broken thread or a
  concept nobody teaches) and in the app with progress. A seed is not
  needed: nothing in it is random.
- **Accessibility.** The SVG has a `title` and a `desc` ("Roadmap for
  Essential Maths and Stats: 32 stops in 7 rooms; you are at 4.3"). A
  text list equivalent sits under the map, always present and not
  hidden: season, then each stop with its number, titles, state, "builds
  on" stops and threads, then "Review due". Keyboard: Tab reaches the
  map as one stop at a time in course order, left and right (up and down
  on the phone) move along the route, Home and End jump to the first and
  the current stop, Enter opens the episode, and the thread legend is a
  listbox whose selection filters the map. Colour is never the only
  signal: state is a shape (filled with a tick, half filled, door ring,
  Head Chef marker, bracket badge), threads have a glyph and a dash as
  well as a colour, unmet arrows are dashed as well as grey. No motion:
  nothing on the map animates, and the marker does not pulse.
- **Print.** The map prints as the course cheat sheet without state, at
  the page's width, rooms wrapped two per row.
- **Kit.** The room back walls use the kit's props at 0.2 scale without
  the tremble filter; stops and lines are app drawn in the flat style.
  Thread lines use only the README's tokens that carry no legend meaning
  (crust, soot, blush, cheese holes, oven dome, pepper green, chalkboard,
  wood, brick, steel), never tomato, basil, cheese, olive or ink, since
  those mean things course wide; the map is the one place a colour names
  a thread, and roadmap.md fixes the assignment.

## New interactive kinds (needs platform)

Each kind below is given with the fields a `figure` object would carry,
beside the common ones (`kind`, `alt`, `caption`, `predict`, `snap`,
`seed`). Build order by coverage: `wheel`, `doughCuts`, `pizzaLine`,
`contourMap`, `pinBoard`, `scatterRuler` first; the rest when their
episodes are drafted. Where an existing kind can be extended instead,
that is said.

| Kind | Episodes | Fields | What the learner drags or presses | Readouts |
| --- | --- | --- | --- | --- |
| `doughCuts` | 1.1, 4.1, 4.5, 6.2, 7.5 | `fractions` (2 to 400 numbers in 0 to 1, editable), `page` ("crumbs" or "cuts"), `floor` (the smallest mass the scale reads, default `4.9e-324`), `base` (10 or `e`) | edits a fraction, adds or removes cuts, turns the page; a "400 of 0.1" preset | mass left (reading "0.0" under half the floor and the floor's own value from half the floor up to it), count of cuts down as the sum of logs, both bases |
| `pizzaLine` | 1.2, 3.1 (the trap), 4.6 (overflow) | `significandBits` (3 or 4 for drawing), `exponentRange` (such as `[-2, 3]`), `weight` (draggable, default 1), `addend` (a flake, default 0, toggle), `formats` (names whose real counts the readouts quote) | drags the weight along the pass, toggles the flake, picks a format for the readout | which pizza (exponent), which cut (significand), slice width (the step), reading, rounding error hatched and quoted, "off the pass" flag |
| `wheel` | 4.3, 4.5, 4.6, 5.1, 5.2, 5.3, 6.2 | `items` (label and `score` or `p`), `mode` ("p" or "score"), `temperature` (dial, if scores), `topK`, `topP`, `second` (an optional second wheel for 5.2 and 5.3, with `averageUnder` naming which wheel), `bars` (show the linked bar panel) | edits wedges or scores, turns the dial, sets k or p, presses "spin" for one draw | each wedge's share, its surprisal, the entropy, the cross entropy and the divergence both ways when `second` is set, the perplexity as an equal wheel |
| `slopeCurve` | 3.1 | `preset` ("taste", "square", "exp", "log"), `x0` (draggable), `h` (slider), `gridStep` (optional; when set, the readings snap to the grid of 1.2 before differencing) | drags the point, shrinks the pinch | the difference quotient, the tangent slope, and with `gridStep` the snapped quotient, which reads 0 when the pinch is under half a step |
| `contourMap` | 3.2, 6.3, 6.4, 6.5 | `preset` ("bowl", "valley", "tin"), `point` (draggable), `learningRate`, `optimizer` ("gd", "sgd", "momentum", "adam"), `batch` (for sgd), `trail` (keep the path); drawn as the dough relief: at most four flat tone bands between the contours in the dough ramp (see "Style and consistency rules") and a side silhouette, never a gradient and never a flat map | drags the recipe, presses "step" or "step 10" | the two partials as bars, the gradient arrow (tangent to the drop's first inch, pointing uphill) and its length, the loss, the path so far |
| `stationChain` | 3.3 | `stations` (2 to 20, each with a `slope` slider), `complaint` (the value at the pass) | moves a slider, toggles "20 stations" | the slip's value at each station, the product |
| `iconArray` | 4.2 | `n` (default 1000), `baseRate`, `hitRate`, `falseAlarmRate` | moves the three sliders | beeping tickets highlighted, the true and false beeps counted, the share of beeps that are real |
| `pinBoard` | 4.3, 4.4, 7.2 | `data` (values) or `generator` (a named shape: bell, two humps, skewed), `binWidth` (slider), `marks` (two draggable), `mode` ("board", "sumOfN", "meansOfN"), `n`; every outcome is one identical pin at its value, never a drawn dough ball, so a heavy ball cannot pull twice | drags the marks and the bin width; in the two run modes sets `n` and presses "run 1000 nights" | share of pins between the marks, the balance point of the pins, the spread, and in the run modes the spread of the sums or means against `s sqrt(n)` or `s / sqrt(n)` |
| `jointBoard` | 4.5 | `rows`, `cols` (labels), `cells` (editable, renormalised to 1) | edits a cell, clicks a row | the margins, the clicked row as a conditional wheel, the chain of cuts for a chosen pair |
| `scatterRuler` | 6.1, 6.6 | `points`, `fit` ("ruler" or a `degree` slider), `heldOut` (indices), `showTiles` | drags the ruler's two handles, presses "best fit", moves the degree slider, presses "reshuffle last night" | total tile area on the fitted points and on the held out points, the ruler's slope and height |
| `logisticTables` | 6.2 | `tables` (score and outcome), `slope`, `offset` (draggable handles on the curve) | tilts and slides the curve | each table's wedge, the dough left at closing, the count of cuts |
| `ticketRail` | 7.1 | `waits` (values), `outlier` (index of the draggable ticket), `percentile` | drags one ticket along the rail | the balance point, the middle ticket, the chosen percentile |
| `bracketBoard` | 7.3, 7.5 | `groups` (one or two, each with `passed` and `n`), `method` ("wald" or "wilson"), `mode` ("interval" or "test"), `alpha`, `effect` (draggable true gap in test mode) | edits counts, flips the method, drags the true gap | each bracket, the bracket on the gap, the null bell with the observed gap and the hatched tail, power |
| `trayResample` | 7.4 | `plates` (values), `statistic` ("median", "mean", "p95"), `draws` (default 2000) | presses "draw one tray" to see one resample drawn from the bag with its duplicates and its missing plates, "draw all" for the board | the statistic of the shown tray, the board of statistics, the percentile bracket |
| `roomSplit` | 7.6 | `parties` (each with plates and spends), `unit` ("party" or "plate"), `peekNights` | presses "flip the coin", toggles the unit, runs the peeking simulation | the two averages and their gap, the bracket at each unit, the share of split as a ratio check, the false positive rate when peeking |
| `doorPiles` | 7.7 | `tickets` (score and whether an attack), `threshold` (draggable line) | drags the line along the sorted queue | the four piles counted, precision, recall, F1, the trade off curve traced so far |

One extension to the existing kind: `vectorPlot` gains an optional
`shadowOnto` (a vector id). When set, the plot draws the lamp held square
to that vector's line, drops a perpendicular from every other tip onto
the line, draws the shadow as a thick segment on the line, and adds two
readout kinds, `shadow` (the signed projection length) and `dot`
(already present). The vector named in `shadowOnto` is the reference and
is coloured basil; the dragged vector is tomato; the rest are ink or
olive. This serves 2.1, 2.3 (zero shadow at a right angle) and 6.1
(`w . x`).

## The minimum visual budget

Per episode, counting placements (a file reused in the handout counts
once as a file and twice as a placement):

| Where | Minimum | Kind |
| --- | --- | --- |
| cold open, last scene | 1 | scene still, with a prediction question in the caption |
| the trick | 1 | interactive where a kind exists, else a mechanism diagram |
| what this really is | 1 per concept taught, none on the plain maths step | mechanism diagram or small multiples |
| worked example | 1 | interactive on the running ticket, else a step through |
| formula beside code | 1 | the fading strip: pizza, bars, numbers, formula, in four panels |
| the catch | 1 | the break figure: the picture at its limit, inside a dashed chalk outline |
| handout, kitchen picture | 1 | the poster |
| handout, mechanism steps | reuse the lecture's concept figures | same files |
| handout, formula | reuse the fading strip | same file |
| handout, catch | reuse the break figure | same file |
| deck | 1 per concept card | flash card picture (founder decision 2026-11-06; the deck schema field is pending); a word cue only until the field lands |
| tests | 0 | text only, by the same decision |

So an episode with five concepts has at least eleven files, of which
one to three are interactive, and about twenty placements. The
illustration lane draws from the kit; the budget is of figures, not of
new kit pieces, which the list below keeps small by reuse.

## Per episode figure lists

Season 1 has two episodes; the detailed lists are 1.1, 1.2 and 2.1. For
every other episode the signature figure follows.

### 1.1 The Order Book That Ran Out of Zeros

| Figure | Kind | Slot | Shows | Learner does | Kit pieces | New pieces |
| --- | --- | --- | --- | --- | --- | --- |
| The 0.0 page | scene still | cold open, scene 3 | the Head Chef at the pantry lectern, page one of the order book filling with zeros, the banquet ticket on the rail, a crumb on the fine scale reading 0 | reads the caption's question: "if each call keeps a tenth of the dough, what is left after three calls, and after four hundred?" | `head-chef`, `order-book`, `order-ticket-long`, `scale-fine` | lectern, dough ball, crumb |
| Count the cuts | `doughCuts` | the trick | the dough bar shrinking cut by cut until it drops under the scale's floor, and page two filling with marks | adds cuts, sets fractions, turns the page; the "400 of 0.1" preset | none (app drawn) | none |
| Four cuts | step through, 4 panels | what this really is: log of product | 1 kg, a tenth, a hundredth, a thousandth, one mark added down the page per panel, so the page reads 0, -1, -2, -3 | reads | dough ball, order book | drawn numerals |
| Stations in a row | mechanism | what this really is: function and composition | prep table feeding the oven, in tray and out tray, two doughs giving the same pizza, one dough giving two pizzas struck through | reads | `prep-table`, `oven`, dough ball, `pizza-margherita-personal` | station tray, strike mark |
| Rising dough | mechanism, 3 panels | what this really is: exponential | dough at 0, 1 and 2 hours at sizes 1, 2, 4 with a clock, caption for base `e` | reads | dough ball | wall clock |
| Two pages | mechanism | what this really is: sum and product signs | page two as a column being added, the dough as cuts in a row, sigma over the page and pi over the dough drawn as badges | reads | order book, dough ball | numerals, sigma and pi badges |
| The fade | fading strip | formula beside code | cuts, then bars on a log scale, then `-2.303 x 400`, then the formula | reads | dough ball | numerals |
| Out of the kitchen | break figure | the catch | a crumb on the scale reading 0.0 with a dashed chalk outline where its cut count should be, and an arrow from 400 marks down back to a crumb that reads 0.0 again | reads | `scale-fine`, order book | crumb, dashed outline |
| Three cuts | `doughCuts` | worked example | the running ticket's 0.5, 0.2, 0.1 both ways | enters the three fractions, turns the page | none | none |
| Poster | cheat sheet poster | handout, kitchen picture | the dough ball, the crumb, the two pages with 400 marks, the formula | redraws it | as above | none |

### 1.2 The Scale That Rounded the Chili Flake to Nothing

| Figure | Kind | Slot | Shows | Learner does | Kit pieces | New pieces |
| --- | --- | --- | --- | --- | --- | --- |
| The needle that would not move | scene still | cold open, scene 2 | the Space Saver with the tape, the bf16 scale (the coarse scale) on the counter, a 1 kg dough ball on it with one chili flake on top, needle unmoved, the pass of pizzas along the back wall; the caption names bf16, because on fp16 the same flake moves the needle one cut | caption asks "will the needle move?" | `space-saver`, `scale-coarse` | dough ball, chili flake, sliced pizza (4 slices) in a row of doubling sizes |
| The pass | `pizzaLine` | the trick | a toy format with 3 significant bits: pizzas at 1/4, 1/2, 1, 2, 4, 8, each cut in four | drags the weight, toggles the flake, picks fp16 or bf16 for the readouts | none | none |
| Three passes | small multiples, 3 panels | what this really is: formats | fp32 long and finely cut, fp16 short with many cuts, bf16 long with few cuts, drawn with toy counts and captioned with the real ones | reads | sliced pizzas | flag "too big for the pass" |
| The sliver | mechanism | what this really is: rounding error and epsilon | one pizza, a weight between two cuts, the hatched sliver to the nearer cut, the first slice of the 1 kg pizza marked | reads | sliced pizza | hatch |
| A thousand flakes | step through, 4 panels | what this really is: the thousand pinches | each panel is one round of "add one flake, write the reading on the pad, set the scale to the written reading": after 1, 10, 100 and 1000 rounds the bf16 pad still says 1 and the fp32 pad creeps to 2.00005; the pad is in every panel, because a real needle has no memory and a running sum does, which the catch states | reads | `scale-coarse`, `scale-fine`, chili flake | pad, numerals |
| The end of the pass | mechanism | what this really is: overflow and underflow | the biggest pizza, then a wall with the flag; at the other end the smallest pizza, then cuts of its own width running on down to the 0 mark (gradual underflow), with the half cut under which a weight reads 0 marked | reads | sliced pizzas | flag |
| Pizza boxes | mechanism | what this really is: quantization | two boxes with scoop labels: one holding the 12.7 sack and the four small items (scoop 0.1; the two smallest at 0 scoops, the other two at 1 and -1), and the small items' own box (scoop 0.001; 127, -52, 3, -1 scoops) | reads | pizza box | scoop label, scoop, sack, numerals |
| The fade | fading strip | formula beside code | pizzas, then bars of doubling width, then `2^-7, 2^-6`, then the formula | reads | sliced pizzas | numerals |
| Out of the kitchen | break figure | the catch | a pizza's crust unrolled along the Space Saver's tape, and the smallest pizza inside a dashed chalk outline with its equal cuts running down to 0 | reads | sliced pizza, `space-saver` | tape measure, dashed outline |
| Count the scoops | step through, 3 panels | worked example | find the biggest in the box, set the scoop, count each item in scoops | reads | pizza box | numerals |
| Poster | cheat sheet poster | handout, kitchen picture | the dough ball and the flake on the coarse scale, the pass behind, one box with its label, the formula | redraws it | as above | none |

### 2.1 Two Pizzas, One Flavour

| Figure | Kind | Slot | Shows | Learner does | Kit pieces | New pieces |
| --- | --- | --- | --- | --- | --- | --- |
| The wrong card | scene still | cold open, scene 3 | the regular with two friends at the counter, the Head Chef holding the bianca card out of the ledger, three cards on the table with bars (3, 4), (9, 12), (0, 5), the personal and family margherita and the bianca above them | caption asks "which card is nearest to the personal margherita?" | `head-chef`, `pantry-ledger`, `recipe-card`, the three pizzas | the regular, cards with set bars |
| Same bars, different heights | mechanism | what this really is: vector | the three cards side by side, the two margheritas' bars the same shape at different heights, the bianca's shape different; the dressed pizzas above | reads | recipe cards, pizzas | none |
| Two pizzas, one line | `vectorPlot` | the trick | the existing plot, recoloured: personal tomato (drag), family basil, bianca olive, marinara ink | drags the personal tip along its line | none | none |
| The view from the corner | mechanism | what this really is: unit vector, sine and cosine | the unit circle chalked round the table's corner, both margherita arrows crossing it at one point, the bianca at the top, the marinara at the edge, the angle marked | reads | chalk grid | chalk unit circle |
| The shadow | `vectorPlot` with `shadowOnto` | what this really is: dot product and cosine | the lamp square to the family line (basil, the reference), the personal arrow's full shadow, the bianca's shorter one; the dragged arrow is tomato, the rest ink | drags the bianca and watches the shadow shrink to nothing at a right angle | none | lamp (app drawn) |
| Distance against direction | small multiples, 2 panels | what this really is: norm against cosine | the same axes twice: rings of distance from the personal (bianca inside, family outside) and rays from the corner (family on the same ray) | reads | chalk grid | none |
| The fade | fading strip | formula beside code | pizzas, then cards, then arrows with numbers, then the formula | reads | pizzas, cards | numerals |
| Out of the kitchen | break figure | the catch | a bare base at the corner with no arrow and a struck shadow; two change arrows pointing opposite ways with the region below the axes inside a dashed chalk outline, "amounts are never negative" | reads | chalk grid | dashed outline |
| Three shadows | `vectorPlot` with `shadowOnto` | worked example | the ranking 1, 0.8, 0.6 as three shadows on the family line, the dragged marinara in tomato | drags the marinara and predicts its cosine before the readout | none | none |
| Poster | cheat sheet poster | handout, kitchen picture | the arrows on the table with the lamp and the three shadows, the formula and the three scores | redraws it | as above | none |

### Signature figures for the remaining episodes

| Episode | Signature figure | Kind |
| --- | --- | --- |
| 2.2 The Recipe Converter | the margherita card slid under the chart, bars and columns lined up edge to edge, three flavour bars out the other side | step through, 3 panels |
| 2.3 The Turntable That Knew Every Seat | forty seats, every tag wearing a clock, the lamp reading the angle between seat 3's and seat 7's hands and between 103's and 107's | small multiples, 2 panels |
| 2.4 The Sticky Notes on the Master Cookbook | eight jars seasoning a wall of four thousand dishes, the two strips pinned to the cookbook | mechanism |
| 2.5 The Three Strongest Flavours | a cigar of a thousand dots on the table with a draggable skewer and the squared perpendicular misses hatched | a `cigar` kind later, or `vectorPlot` extended with points |
| 3.1 One Pinch Too Many | the taste curve with a pinch that shrinks until the chord lies on the tangent, and the 1.2 trap when the pinch is under half a slice | `slopeCurve` |
| 3.2 The Sauce With Forty Knobs | the dough relief with a drop of sauce starting downhill and the arrow drawn back up the first inch of its trail | `contourMap` |
| 3.3 Blaming the Right Cook | a complaint slip passed back along twenty cooks, halving each time, arriving as a whisper | `stationChain` |
| 4.1 Ten Steps at Ninety Five Percent | the dough ball cut by 0.95 ten times beside the tally board with a column per step | `doughCuts` |
| 4.2 The Guard Who Cried Injection | a thousand tickets on a rail, eleven beeping, one of them the attack | `iconArray` |
| 4.3 The Topping Wheel and the Dough Scale | the pin board, one pin per dough ball at its weight, piling into a bell, with two marks and the pins between them filled in | `pinBoard` |
| 4.4 Why the Light Rig Was Too Bright | sixty four coins on the bar and a night that ends eight off, with the lamp dimmed by eight | `pinBoard` in `sumOfN` mode |
| 4.5 The Chef Who Guesses One Topping at a Time | the blindfolded Head Chef, the joint board with its margins, one row recut as a fresh wheel | `jointBoard` |
| 4.6 The Dial Labelled Temperature | the wheel at four dial settings, the basil wedge swallowing it at the low end | `wheel` and a 4 panel small multiple |
| 5.1 The Pizzeria Where Nothing Surprised Anyone | the Surprise Meter rusted at zero above the regular's table, and the eight favourite pizzeria's meter at 3 bits | small multiples, 2 panels, and `wheel` |
| 5.2 The Critic Who Expected Margherita | the Critic's wheel beside the room's wheel, their clipboard filling with shocks | `wheel` with `second` |
| 5.3 The Leash on the Sous Chef | the copy straining toward the pineapple on a bungee leash clipped to the original, barely stretched when it drops the marinara | mechanism, and `wheel` with `second` both ways |
| 6.1 How Long Until the Pizza Arrives | the ruler across the delivery board with square tiles glued to every miss; in the catch, the skewer and the ruler on one cigar of pins, the ruler flatter | `scatterRuler` |
| 6.2 Will This Table Tip? | each table cutting the dough by the wedge of what it did, the ruler tilted until the most dough is left | `logisticTables` |
| 6.3 The Salt Shaker Crisis, Solved Slowly | sauce on a bowl against sauce on a muffin tin, and the full turn bouncing up the walls | `contourMap` with the three presets |
| 6.4 Tasting One Spoonful at a Time | one spoon in eight random pots out of a thousand, and the zigzag path narrowing as the batch grows | `contourMap` in sgd mode |
| 6.5 The Sous Chef Who Remembered Every Correction | eighty correction pots, two per knob, started full of water, a tenth ladled out of one and a thousandth out of the other before tonight is poured in | mechanism, and `contourMap` comparing optimizers |
| 6.6 The Cook Who Memorised Last Night | the wire bent through every one of last night's pins and missing tonight's; beside it the springs on every knob but the height knob pulling the fit flat toward the average; the sealed envelope on the top shelf | `scatterRuler` with the degree slider and a spring strength slider |
| 7.1 The Slow Ten Percent | tonight's tickets on the rail by wait, the Critic's ticket far out dragging the balance point | `ticketRail` |
| 7.2 Why Many Tastings Make a Bell | a board of a thousand nights' averages making a bell above a pin board of single tastings in two humps | `pinBoard` in `meansOfN` mode |
| 7.3 Eighty Two Percent, Give or Take | the bracket drawn around the one point gap to Big Slice and swallowing it | `bracketBoard` |
| 7.4 Tasting the Same Plates Again | a plate drawn from a bag and put back, duplicates showing, two thousand fake nights on a board | `trayResample` |
| 7.5 Is the New Dough Really Better? | twenty identical doughs and one wearing a rosette, the dough ball cut twenty times beside them | `doughCuts` and `bracketBoard` in test mode |
| 7.6 Half the Tables Get the New Menu | the coin at the host stand and the room split down the middle, counted by party | `roomSplit` |
| 7.7 The Guard Who Blocked the Regulars | four piles at the door and the chalk line sliding along the sorted queue, the two error piles hatched | `doorPiles` |

## New kit pieces

For the illustration lane, one line each, drawn to the kit README's
rules (palette, three line weights, nudged points, own viewBox at kit
scale, shared `defs`, one `lls-<name>` group, `title` and `desc`).

### Cast

- `the-regular`: a customer in a coat holding a personal margherita
  ticket; the same body plan as the kit people; no gender read.
- `maitre-d`: the host with a clipboard of steps and a coin.
- `delivery-dispatcher`: the router with a headset and a board of pins.
- `kitchen-overseer`: the manager holding a conversion chart.
- `sub-chef-dough` and `sub-chef-sauce`: two line cooks for the station
  line of 3.3.
- `head-chef-blindfold`: the Head Chef with a cloth over its screen face,
  for 4.5 only.
- `big-slice-sign`: a shop sign reading a number with no bracket, drawn
  with the numeral set; never a person.

### Numbers and marks

- `numerals`: the digits 0 to 9, a minus, a point, a percent sign and
  the sigma and pi signs as paths in the kit's hand, 60 units tall, so a
  still can show a load bearing number or sign without typed text.
- `badge`: a circle with a numeral, for callouts.
- `bracket`: two ticks and a bar, the confidence interval glyph.
- `strike`: a hand drawn cross for "this never happens".
- `flag-too-big`: a small flag on a pole, for the end of the pass.
- `hatch-swatch`: the kit's `lls-hatch` as a reusable rect, for "what
  is lost".
- `dashed-outline`: a hand drawn dashed chalk border, for the region of
  an "Out of the kitchen" figure where the picture stops being true;
  never used for loss.
- `pad`: a small notepad with a drawn number, for a reading written down
  (the thousand flakes).

### Pantry (season 1)

- `dough-ball`: a 1 kg ball of dough on a board.
- `crumb`: a speck with a dotted circle around it so it can be seen.
- `chili-flake`: one red flake, replacing `salt-pinch` in this course.
- `lectern`: the stand the order book lies on.
- `order-book-two-pages`: the book open with page one in zeros and page
  two in tally marks (the existing `order-book` shows only the 0.0).
- `wall-clock`: a round clock with hands, for the rising dough.
- `pizza-sliced-4`, `pizza-sliced-8`, `pizza-sliced-16`: undressed
  pizzas cut into equal slices, crust and cut lines only, at three sizes
  so a pass can be composed.
- `pizza-box-labelled`: an open pizza box with a blank label area for
  the scoop label.
- `scoop`: a measuring scoop.
- `sack`: a flour sack, the outlier in a box.
- `station-tray`: an in tray and an out tray for a station.

### Prep table (season 2)

- `chalk-grid`: a chalk grid overlay for the table top.
- `chalk-unit-circle`: the quarter circle round the corner.
- `lamp`: one lamp of the Light Rig on an arm, with a cone of cheese
  light.
- `recipe-card-bars`: the recipe card with a parameter for up to four
  bar heights (generated, not hand set per figure).
- `tape-measure`: the Space Saver's tape, as a loose prop.
- `conversion-chart`: a pinned chart with a grid of cells.
- `card-tray`: a tray holding a stack of cards.
- `turntable-clock`: a lazy susan with a tag and a clock face with
  three hands.
- `master-cookbook`: a huge book on a stand with two sticky strips.
- `spice-rack`: a shelf of eight jars.
- `pasta-roller`: a hand cranked roller with a dough sheet.
- `skewer`: a thin skewer pushed through a cigar of chalk dots, the
  first principal direction; never the regression ruler.

### Sauce station (season 3)

- `knob` and `knob-bank`: one knob with a pointer, and a bank of eight
  that stands for forty.
- `tasting-spoon`: a spoon, also the sampling spoon of season 6 and 7.
- `pinch-card`: a small card with a slope line drawn on it.
- `dough-relief`: a sheet of dough moulded over a two knob landscape,
  made to slope visibly with at most four flat tone bands between its
  chalk contours, low to high in the dough ramp (the existing dough tint
  `#F4E2BD`, then dough mixed with paper at 50 and 25 percent, `#F0D8AE`
  and `#ECCC96`, then dough `#E8C07D`), extra levels drawn as ink
  contour lines without
  bands, and a side silhouette, since the kit allows no gradients and
  hatching means loss; never a flat map on a flat counter. The two
  middle shades are new and go into the kit README's palette table as
  `dough ramp 2` and `dough ramp 3` before the piece is drawn.
- `sauce-spill`: a drop with a short, slightly curving trail, so the
  arrow can be drawn tangent to its first inch.
- `complaint-slip`: a red slip with a numeral area.

### The pass (season 4)

- `order-wheel`: an upright wooden wheel with a pointer and wedges
  whose sizes are parameters, plus a small temperature dial on its rim.
- `dough-scale`: a plain dial scale (the fine scale without its pass).
- `pin-board`: a board with a value axis and identical pins, one per
  outcome, piling into bins; never dough balls stacked by weight.
- `joint-board`: a chalkboard grid with a margin column and row.
- `covariance-slate`: a small slate grid for the covariance matrix, a
  different surface from the joint board.
- `coins`: a scatter of coins for 4.4.

### Dining room (season 5)

- `surprise-meter`: a wall dial with a tomato needle.
- `critic-clipboard`: a clipboard with a column of shock marks; no
  bracket, which belongs to the bracket board.
- `bungee-leash`: an elastic leash with a clip at each end, drawn barely
  stretched and well stretched as two states, never slack.

### Test kitchen (season 6)

- `delivery-board`: a corkboard with pins.
- `ruler`: a straight ruler with two end handles; the regression line
  of 6.1 and nothing else.
- `square-tiles`: hatched squares of several sizes.
- `flexible-wire`: a wire that bends through points.
- `springs`: small springs from a knob or a wire to a zero mark, the L2
  tax, drawn at two strengths; never on the height knob, the intercept.
- `bowl` and `muffin-tin`: the two loss shapes, seen from the side with
  a sauce level.
- `sauce-pots`: a row of pots for the thousand.
- `correction-pot`: a pot with a water line, drawn in pairs (two per
  knob), the first with a big ladle (a tenth) and the second with a small
  one (a thousandth).
- `sealed-envelope`: an envelope with a tomato seal.

### Front of house (season 7)

- `ticket-rail`: a rail with tickets pinned in a row.
- `plate-tray`: a tray of twenty plates.
- `plate-bag`: a cloth bag the plates are drawn from and returned to;
  never a blindfold, which is the causal mask.
- `rosette`: a prize rosette for the lucky dough.
- `host-stand-coin`: the host stand with a coin mid flip (drawn still).
- `door-four-piles`: the door with a chalk line and four ticket piles.

## Style and consistency rules

1. The kit README's rules hold: palette only, three line weights, nudged
   points, one filter group per scene, grain last, no gradients, no
   words in stills except through the numeral set and the font fallback.
2. Each room has a fixed camera: scenes are seen from the front at
   counter height; mechanisms are seen flat or from the front; pizzas and
   the table top from above; the Order Wheel always upright.
3. Each object stands where the bible's room table puts it, in every
   scene of its season, so the memory palace holds.
4. The legend colours are the only colour meanings. A figure that needs
   a fifth meaning uses shape or hatching, never a new colour. The one
   derived set is the dough ramp of the relief: four steps, the existing
   dough tint `#F4E2BD`, then dough mixed with paper at 50 and 25 percent
   (`#F0D8AE`, `#ECCC96`), then dough `#E8C07D`, which the kit README's
   palette table lists before any relief is drawn; height is read from
   the bands' order, the contour lines and the silhouette, never from
   the shade alone.
5. Numbers in a figure match the fact ticket to the digit; a toy count
   used for drawing (four slices, eight knobs) is named as a toy in the
   caption and the real count is quoted there.
6. The same running ticket in every worked example: (3, 4) for the
   personal margherita, (9, 12) for the family, (0, 5) the bianca, (4, 0)
   the marinara; 0.5, 0.2, 0.1 for its three calls.
7. Captions say where to look and in what order; they never restate the
   lecture text.
8. One file per figure, named by its signature (`four-cuts.svg`), in the
   episode's `figures/` folder; a figure reused by the handout is the
   same file, not a copy.
9. Interactive figures ship their `predict` question and a `seed`; a
   figure with a "run" button must give the same picture to every
   learner.
10. Every still passes the checker and the kit test before an episode
    names it.

## Review checklist

A design reviewer applies this to every figure, and a figure that fails
one item goes back.

1. One idea: the caption names one thing to look at.
2. Relation present: the figure is drawn from a named mapping row in the
   bible, and the inference in that row can be made from the picture
   alone, without the caption's help.
3. Nothing decorative: every object in the frame stands for a part of
   the maths or is the room of a scene still.
4. Legend kept: each object carries its one meaning; each colour its one
   meaning; hatching marks only what is lost, and the dashed chalk
   outline only where the picture lies.
5. Distinct: the figure is not confusable with any other signature
   figure in the course at thumbnail size, and a sliced pizza never looks
   like the Order Wheel.
6. Labels on the thing: words sit next to what they name, numbers are
   drawn, and the rest is in the caption.
7. Fade position: the figure's rung (pizza, bars, numbers, formula)
   matches its slot, and the episode's formula beat ends on the formula.
8. Prediction first: an interactive figure hides its readouts until the
   learner acts, and a cold open scene ends on a question.
9. Break marked: if the picture is untrue anywhere, the catch figure
   shows that place inside a dashed chalk outline under "Out of the
   kitchen".
10. Numbers right: every number in the figure and its caption matches the
    fact ticket and a fresh run of the listing.
11. Accessible: `title` and `desc` or `alt` present and specific; colour
    not the only signal; handles keyboard operable; nothing moves by
    itself; contrast holds.
12. Prints: legible at 8 cm wide with strokes of 3 units and up; the
    readouts of an interactive figure print as text.
13. Mechanics: a still is one SVG under 512 KiB that passes the checker;
    an interactive figure validates against its kind's schema and carries
    a `seed` if it has a run button.
14. Running ticket: the worked example uses the fixed pizzas and the
    fixed numbers.
15. Second look: the reviewer reads the figure again after the fixes and
    reports no high or medium finding, with the low ones fixed, before
    passing it (decision-32).

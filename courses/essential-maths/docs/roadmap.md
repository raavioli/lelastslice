# Roadmap: the learner journey map

Founder decision, 2026-11-06: every Fable design pass includes a roadmap
for the course, a learner journey map that lives in the app. This file
is the design of that map for Essential Maths and Stats: what is on it,
where its data comes from, what state it shows and what a learner does
with it. How it is drawn, on a desktop and on a phone, is the "Roadmap"
figure kind in [visual-spec.md](visual-spec.md); the rooms, the images
and the threads it draws are fixed in [story-bible.md](story-bible.md).

The map is generated, never hand drawn: its stops come from
`course.json`, its arrows from the `needs` relations in the concept
bundle under `concepts/`, its threads and room names from a small
`roadmap.json` beside `course.json`, its cliffhangers from each season's
last `lecture.json`, and its state from the learner's `episode_progress`
rows. The tables below are what the generator must produce for this
course today; they were produced from `concepts.md` by a script on
2026-11-06, with a control (one need pointed at a later episode changed
the output).

## The route

The map is the kitchen tour of the story bible: seven rooms walked in
course order, one per season, each room holding its season's stops in a
row. A door between two rooms carries the season cliffhanger, the maths
question that ends the season's last episode (its `next` note), and the
first stop of the next room answers it.

| Season | Room | Stops | The door out of the room asks | Clock on the door |
| --- | --- | --- | --- | --- |
| 1 The Pantry Scales | the pantry | 1.1, 1.2 | "The regular wants the same flavour for the whole table, and the ledger's nearest card is a bianca. What does 'the same' mean to a list of numbers?" | five weeks (the Critic's letter) |
| 2 The Prep Table | the prep table | 2.1 to 2.5 | "The Critic writes again: 'flat'. One pinch of salt fixes the sauce and a second ruins it. How much saltier, per pinch?" | four weeks |
| 3 The Taste Adjustments | the sauce station | 3.1 to 3.3 | "The wedding: ten steps, each right 19 times in 20. How often does the whole order go right?" | three weeks |
| 4 The Order Wheel | the pass | 4.1 to 4.6 | "A meter on the dining room wall jumps when an order is rare, and for the regular it never moves. What is one unit of surprise?" | two weeks |
| 5 The Surprise Meter | the dining room | 5.1 to 5.3 | "The dispatcher promises twenty minutes and misses by twenty once and by ten four times. Which is worse?" | one week |
| 6 The Recipe Tuning | the test kitchen | 6.1 to 6.6 | "The panel arrives tomorrow. The average wait last week was twenty minutes and the Critic waited forty five. Who is right?" | the panel is tomorrow |
| 7 The Tasting Panel | the front of house | 7.1 to 7.7 | "The review is published: 'Three stars, give or take half.' Monday the Head Chef opens for real." (the door opens onto AI Engineering, Module 0) | the review |

The door text is not stored twice: the generator reads it from the
season's last episode (`story.next` in its `lecture.json`), so a rewrite
of the episode moves the door with it.

## The stops

One stop per episode, with its story title (from `course.json`), its
lesson name (the episode slug made readable, with a short override list
for acronyms: RoPE, SVD, KL, CLT, A/B), the concept paths it teaches
(the pages whose `episodes` relation says `teaches` for it) and the stops
it builds on. "Builds on" is derived, not written: for every concept the
stop teaches, every `needs` relation whose object is taught at another
stop draws an arrow from that stop to this one, once per pair. The
column below is that derivation run on 2026-11-06.

| Stop | Story title | Lesson | Concept paths taught | Builds on |
| --- | --- | --- | --- | --- |
| 1.1 | The Order Book That Ran Out of Zeros | Logs turn products into sums | `/foundations/function.md`, `/foundations/function-composition.md`, `/foundations/summation-notation.md`, `/foundations/product-notation.md`, `/foundations/exponential-function.md`, `/foundations/logarithm.md`, `/foundations/log-of-product.md` | none |
| 1.2 | The Scale That Rounded the Chili Flake to Nothing | Floating point and quantization | `/numerics/floating-point-number.md`, `/numerics/rounding-error.md`, `/numerics/machine-epsilon.md`, `/numerics/overflow-and-underflow.md`, `/numerics/low-precision-format.md`, `/numerics/quantization.md` | none |
| 2.1 | Two Pizzas, One Flavour | Vectors and cosine similarity | `/linear-algebra/vector.md`, `/linear-algebra/linear-combination.md`, `/linear-algebra/dot-product.md`, `/linear-algebra/vector-norm.md`, `/linear-algebra/unit-vector.md`, `/foundations/sine-and-cosine.md`, `/linear-algebra/cosine-similarity.md` | 1.1 |
| 2.2 | The Recipe Converter | Matrices as converters | `/linear-algebra/matrix.md`, `/linear-algebra/matrix-vector-product.md`, `/linear-algebra/linear-map.md`, `/linear-algebra/matrix-multiplication.md`, `/linear-algebra/transpose.md`, `/linear-algebra/tensor.md` | 1.1, 2.1 |
| 2.3 | The Turntable That Knew Every Seat | Rotations and RoPE | `/linear-algebra/orthogonal-vectors.md`, `/linear-algebra/orthogonal-matrix.md`, `/linear-algebra/rotation-matrix.md`, `/deep-learning/rotary-position-embedding.md` | 2.1, 2.2 |
| 2.4 | The Sticky Notes on the Master Cookbook | Rank and low rank | `/linear-algebra/linear-independence.md`, `/linear-algebra/matrix-rank.md`, `/linear-algebra/low-rank-factorisation.md` | 2.1, 2.2 |
| 2.5 | The Three Strongest Flavours | SVD and best low rank | `/linear-algebra/eigenvector.md`, `/linear-algebra/singular-value-decomposition.md`, `/linear-algebra/truncated-svd.md`, `/linear-algebra/principal-component-analysis.md` | 2.2, 2.3, 2.4 |
| 3.1 | One Pinch Too Many | Derivatives | `/calculus/limit.md`, `/calculus/derivative.md`, `/calculus/differentiation-rules.md`, `/calculus/linear-approximation.md` | 1.1 |
| 3.2 | The Sauce With Forty Knobs | Gradients | `/calculus/partial-derivative.md`, `/calculus/gradient.md` | 2.1, 3.1 |
| 3.3 | Blaming the Right Cook | Chain rule and backpropagation | `/calculus/chain-rule.md`, `/calculus/jacobian.md`, `/deep-learning/computational-graph.md`, `/deep-learning/backpropagation.md`, `/deep-learning/vanishing-and-exploding-gradients.md` | 1.1, 2.2, 3.1, 3.2 |
| 4.1 | Ten Steps at Ninety Five Percent | Probability and independence | `/probability/sample-space-and-event.md`, `/probability/probability.md`, `/probability/complement-rule.md`, `/probability/conditional-probability.md`, `/probability/independence.md` | 1.1 |
| 4.2 | The Guard Who Cried Injection | Bayes rule and base rates | `/probability/law-of-total-probability.md`, `/probability/bayes-rule.md`, `/probability/base-rate.md` | 1.1, 4.1 |
| 4.3 | The Topping Wheel and the Dough Scale | Random variables and distributions | `/random-variables/random-variable.md`, `/random-variables/probability-mass-function.md`, `/calculus/integral.md`, `/random-variables/probability-density-function.md`, `/random-variables/bernoulli-distribution.md`, `/random-variables/categorical-distribution.md`, `/random-variables/gaussian-distribution.md` | 1.1, 3.1, 4.1 |
| 4.4 | Why the Light Rig Was Too Bright | Expectation and variance | `/random-variables/expectation.md`, `/random-variables/linearity-of-expectation.md`, `/random-variables/variance.md`, `/random-variables/standard-deviation.md`, `/random-variables/independent-random-variables.md`, `/random-variables/covariance.md`, `/random-variables/correlation.md`, `/random-variables/variance-of-a-sum.md` | 4.1, 4.3 |
| 4.5 | The Chef Who Guesses One Topping at a Time | Chain rule of probability | `/random-variables/joint-distribution.md`, `/random-variables/marginal-distribution.md`, `/random-variables/conditional-distribution.md`, `/probability/chain-rule-of-probability.md`, `/language-models/autoregressive-model.md`, `/random-variables/covariance-matrix.md` | 1.1, 2.1, 2.2, 4.1, 4.3, 4.4 |
| 4.6 | The Dial Labelled Temperature | Softmax, temperature and sampling | `/language-models/logit.md`, `/language-models/softmax.md`, `/language-models/softmax-temperature.md`, `/numerics/log-sum-exp.md`, `/language-models/greedy-decoding.md`, `/language-models/top-k-sampling.md`, `/language-models/top-p-sampling.md` | 1.1, 1.2, 2.1, 4.3, 4.5 |
| 5.1 | The Pizzeria Where Nothing Surprised Anyone | Entropy | `/information-theory/surprisal.md`, `/information-theory/entropy.md`, `/information-theory/bits-and-nats.md` | 1.1, 4.1, 4.4 |
| 5.2 | The Critic Who Expected Margherita | Cross entropy and perplexity | `/information-theory/cross-entropy.md`, `/information-theory/perplexity.md` | 1.1, 4.5, 5.1 |
| 5.3 | The Leash on the Sous Chef | KL divergence | `/information-theory/kl-divergence.md`, `/information-theory/forward-and-reverse-kl.md` | 5.1, 5.2 |
| 6.1 | How Long Until the Pizza Arrives | Loss and least squares | `/optimisation/loss-function.md`, `/machine-learning/mean-squared-error.md`, `/machine-learning/linear-regression.md`, `/machine-learning/least-squares.md` | 1.1, 2.1, 2.2, 2.4, 3.2 |
| 6.2 | Will This Table Tip? | Likelihood and logistic regression | `/statistics/likelihood.md`, `/statistics/maximum-likelihood-estimation.md`, `/statistics/negative-log-likelihood.md`, `/machine-learning/sigmoid-function.md`, `/machine-learning/logistic-regression.md`, `/machine-learning/binary-cross-entropy.md` | 1.1, 3.1, 4.3, 4.4, 5.2, 6.1 |
| 6.3 | The Salt Shaker Crisis, Solved Slowly | Gradient descent | `/optimisation/gradient-descent.md`, `/optimisation/learning-rate.md`, `/optimisation/local-minimum.md`, `/optimisation/convex-function.md` | 1.1, 3.2, 6.1 |
| 6.4 | Tasting One Spoonful at a Time | Stochastic gradient descent | `/optimisation/empirical-risk.md`, `/optimisation/minibatch.md`, `/optimisation/stochastic-gradient-descent.md` | 4.4, 6.1, 6.3 |
| 6.5 | The Sous Chef Who Remembered Every Correction | Momentum and Adam | `/optimisation/exponential-moving-average.md`, `/optimisation/momentum.md`, `/optimisation/adam.md`, `/optimisation/learning-rate-schedule.md` | 6.3 |
| 6.6 | The Cook Who Memorised Last Night | Overfitting and bias variance | `/machine-learning/generalisation.md`, `/machine-learning/overfitting.md`, `/machine-learning/train-validation-test-split.md`, `/machine-learning/bias-variance-tradeoff.md`, `/machine-learning/regularisation.md`, `/statistics/prior-and-posterior.md`, `/statistics/map-estimation.md` | 4.2, 4.3, 4.4, 6.1, 6.2, 6.4 |
| 7.1 | The Slow Ten Percent | Descriptive statistics and percentiles | `/statistics/sample-mean.md`, `/statistics/median.md`, `/statistics/sample-variance.md`, `/statistics/percentile.md`, `/statistics/tail-latency.md` | 1.1, 4.4 |
| 7.2 | Why Many Tastings Make a Bell | Law of large numbers and CLT | `/statistics/iid-sample.md`, `/statistics/sampling-distribution.md`, `/statistics/law-of-large-numbers.md`, `/statistics/standard-error.md`, `/statistics/central-limit-theorem.md` | 4.3, 4.4, 7.1 |
| 7.3 | Eighty Two Percent, Give or Take | Confidence intervals | `/statistics/point-estimate.md`, `/statistics/confidence-interval.md`, `/statistics/normal-approximation-interval.md`, `/statistics/wilson-interval.md`, `/statistics/interval-for-a-difference.md` | 4.4, 7.1, 7.2 |
| 7.4 | Tasting the Same Plates Again | Bootstrap | `/statistics/empirical-distribution.md`, `/statistics/resampling-with-replacement.md`, `/statistics/bootstrap.md`, `/statistics/bootstrap-percentile-interval.md` | 4.3, 7.1, 7.2, 7.3 |
| 7.5 | Is the New Dough Really Better? | Hypothesis testing | `/experiments-and-causality/null-hypothesis.md`, `/experiments-and-causality/p-value.md`, `/experiments-and-causality/significance-level.md`, `/experiments-and-causality/type-i-and-type-ii-errors.md`, `/experiments-and-causality/statistical-power.md`, `/experiments-and-causality/paired-comparison.md`, `/experiments-and-causality/multiple-comparisons.md` | 4.1, 4.4, 7.2 |
| 7.6 | Half the Tables Get the New Menu | Experiment design and A/B tests | `/experiments-and-causality/randomised-controlled-experiment.md`, `/experiments-and-causality/average-treatment-effect.md`, `/experiments-and-causality/randomisation-unit.md`, `/experiments-and-causality/sample-size-planning.md`, `/experiments-and-causality/peeking.md`, `/experiments-and-causality/a-a-test.md`, `/experiments-and-causality/sample-ratio-mismatch.md` | 4.1, 4.4, 7.2, 7.5 |
| 7.7 | The Guard Who Blocked the Regulars | Precision, recall and thresholds | `/evaluation/confusion-matrix.md`, `/evaluation/precision.md`, `/evaluation/recall.md`, `/evaluation/f1-score.md`, `/evaluation/decision-threshold.md`, `/evaluation/recall-at-k.md` | 4.1, 4.2 |

Two facts the derivation makes visible. First, 1.1 is built on by 15 of
the other 31 stops, so the pantry's first stop is the hub of the map.
Second, 7.7's arrows from 4.1 and 4.2 come from one prerequisite added
to the graph on 2026-11-06: `/evaluation/precision.md` now needs
`/probability/conditional-probability.md` and
`/probability/base-rate.md`, because the story bible's 7.7 leans on 4.2
(precision is the chance of an attack given a beep, and the same Guard
scores lower on a quieter door). Before that change the concept pages
gave precision only the confusion matrix and 7.7 stood alone; the table
above was regenerated against the working tree after it, and nothing on
the map is hand drawn to anticipate a prerequisite the graph does not
carry.

## The threads

A thread is one recurring kitchen image drawn as a coloured line through
the stops where it returns, matching the fixed visual vocabulary in the
[university legend](../../university/legend.md). Each thread has a
legend object, a colour token, a glyph (the object's kit piece, drawn
small at every stop it passes) and a
dash pattern, so that colour is never the only way to tell threads
apart. Threads are data in `roadmap.json`; a thread names stops, and the
generator refuses a thread that names a stop that does not exist or
lists stops out of course order.

| Thread | Legend object | Stops, in order | Colour token | Glyph | Dash |
| --- | --- | --- | --- | --- | --- |
| Where is the dough? | the dough ball cut by chances | 1.1, 4.1, 4.5, 6.2, 7.5 | crust `#C98B3E` | `dough-ball` | solid |
| The 0.0 page | the order book | 1.1, 1.2, 4.6, 5.2, 6.2 | soot `#3A2A24` | `order-book-two-pages` | long dash |
| The flake and the pinch | the chili flake | 1.2, 3.1 | blush `#E07A62` | `chili-flake` | dotted |
| The Order Wheel | the Order Wheel | 4.3, 4.5, 4.6, 5.1, 5.2, 5.3, 6.2 | cheese holes `#D9A35A` | `order-wheel` | solid |
| The lamp and the shadow | the lamp of the Light Rig | 2.1, 2.2, 2.3, 4.4, 6.1 | oven dome `#E3AE85` | `lamp` | long dash |
| The knobs | a knob, the dough relief | 3.1, 3.2, 6.3, 6.4, 6.5 | pepper green `#5E9364` | `knob` | solid |
| The pin board | the pin board and its balance point | 4.3, 4.4, 7.1, 7.2, 7.4, 7.5 | chalkboard `#34393B` | `pin-board` | dotted |
| The ruler and the board | the delivery board and the ruler | 6.1, 6.2, 6.6 | wood `#D9B577` | `ruler` | solid |
| The bracket | the bracket | 7.3, 7.4, 7.5, 7.6, 7.7 | soot `#3A2A24` | `bracket` | short dash |
| The Guard's door | the four piles and the scanner | 4.2, 7.7 | brick `#D9684C` | `door-four-piles` | dotted |
| The tape | the Space Saver's tape | 1.2, 2.4, 6.4 | steel `#BFB5A2` | `tape-measure` | long dash |
| The line of stations | a station | 1.1, 2.2, 3.3 | chalkboard `#34393B` | `station-tray` | short dash |

The stops of each thread are the bible's own callbacks for that image: a
stop is on a thread only where the image carries a mapping row or a
named callback there, so a preview (the wheel glimpsed in 1.1) and a
passing use (the tape measuring an arrow in 2.1) are not stops. The
map is the one place in the course where a colour names a thread rather
than a meaning, so threads use only the kit README's tokens that carry
no legend meaning (crust, soot, blush, cheese holes, oven dome, pepper
green, chalkboard, wood, brick, steel) and never tomato, basil, cheese,
olive or ink; two threads may share a token only with different dash
patterns and glyphs, as soot and chalkboard do above.

Threads are the course's review paths (see below). A thread whose stops
are all done is a thread the learner can walk again in an afternoon;
that is how the "dough ball" lesson gets its five returns.

## The learner's state on the map

State comes from the learner's `episode_progress` rows, which hold three
timestamps per episode: `lecture_done_at`, `handout_seen_at` and
`deck_done_at` (the synced progress spec). Nothing else is stored today,
and the first roadmap uses nothing else; the two items marked
"needs platform" need new data.

| State | Rule | How the stop shows it (shape first, colour second) |
| --- | --- | --- |
| done | `lecture_done_at` and `deck_done_at` are both set | a filled stop with a tick glyph |
| in progress | any timestamp set, but not done | a half filled stop |
| current, "you are here" | the stop open in the Episode window; otherwise the most recently touched stop that is not done; otherwise the first not done stop in course order | the Head Chef's small figure standing on the stop, and a "You are here" label |
| next | the first not done stop after the current one, in course order, all of whose "builds on" stops are done; if none qualifies, the first not done stop in course order, with its unmet arrows drawn dashed | an open door ring around the stop |
| open, never locked | every stop can be opened at any time; the campus is a university, not a corridor. A stop whose "builds on" stops are not all done shows those arrows dashed and the Episode window's existing "Before this one" box lists them | dashed incoming arrows; no padlock anywhere |
| review due | a done stop whose `deck_done_at` is older than the next rung of a fixed ladder of 1, 3, 7, 14 and 30 days, counted from the last `deck_done_at`; redoing the deck resets the rung (needs platform: a per card schedule when a `card_review` table lands, which the synced progress spec left to the practice tests lane) | a small bracket badge on the stop, and the stop listed under "Review due" in the text list |
| done, thread complete | every stop of a thread is done | the thread's line drawn full strength from end to end |

"Locked or not" is a design decision made here: not locked. The
prerequisite arrows do the work a lock would do, honestly, by showing
what a stop leans on.

## What the learner does with it

1. **Open an episode from a stop.** Activating a stop opens that episode
   in the Episode window, the same window every other episode link uses,
   on its lecture tab; the roadmap window stays open beside it where
   there is room, as Notes does.
2. **See "you are here".** The current stop carries the Head Chef figure
   and the label; the window title reads "Roadmap: 4.3 of 32", and the
   room the learner is in is drawn with its lights on (a lighter paper
   fill) while the others are dim.
3. **Follow one image across seasons.** Choosing a thread in the legend
   dims every stop not on it, draws the thread at full strength, and
   offers "Review this thread": the flash cards of its stops, in course
   order, filtered to the cards whose picture is the thread's object
   (each card picture file is `card-<concept>.svg` and the card carries
   the legend object's id in an `object` field, needs platform; until
   then the whole decks open in order). This is the spaced review the
   memory system promises, made walkable.
4. **Read the door.** Hovering or focusing the door between two rooms
   shows the cliffhanger question; activating it opens the next room's
   first stop, which answers it.
5. **Plan.** The "Review due" list and the "next" ring together tell a
   learner what to do in the next sitting: one review, one new stop.
6. **Print.** The map prints as the course cheat sheet: the floor plan
   with every stop's title, no state, so it can be pinned up.

## Generation

Inputs, all already in the repository or specified here:

1. `course.json`: the seasons in order, each with its episodes in order,
   each with `slug` and `title`. Stops and rooms come from this and
   nothing else, so an added episode appears without touching the map.
2. `concepts/`: every page's `episodes` relation (which stop teaches it)
   and `relations` of predicate `needs` (its prerequisites). The arrows
   are the derivation above. A page that no stop teaches, or a need whose
   object page is missing, fails the build.
3. `roadmap.json`, new, beside `course.json`: the room name per season,
   the thread list (id, label, legend object id, colour token, glyph kit
   piece, dash, stops), and the lesson name overrides for acronyms. The
   schema lives with the course format and the validator checks that
   every thread stop exists and is in course order.
4. Each season's last `lecture.json`: the door text is `story.next`.
5. The learner's `episode_progress` rows, from the web client's local
   table, so the map works offline and syncs when the learner does.

The generator is part of the course format package, runs in the
validator (so a broken thread fails CI) and in the web app (so state is
live). Its output is one SVG for the map, drawn by the app in the same
way the interactive plots are, plus the text list; no file is checked
in, and the figure spec's still checker does not apply to it.

## Season boundaries on the map

The door between rooms is the one place the story is allowed to speak
on the map. It carries the clock ("five weeks"), the cliffhanger, and,
once the next room's first stop is done, a small tick meaning "answered".
The last door opens outward, onto the AI Engineering course, with the
review's "three stars, give or take half" written above it; that door is
drawn only when the Tasting Panel room is complete, so the finale stays
a finale.

## Upkeep

The roadmap is part of every Fable design pass (story bible, "The
roadmap is part of every design pass"). When an episode is added, moved
or retitled, or its mechanism changes so that an image returns somewhere
new or stops returning, the same pass updates: the stop (automatic, from
`course.json`), the arrows (automatic, from the concept pages), the
thread lists in `roadmap.json` (by hand, since threads are design), and
this file's tables, which are regenerated and not edited. A pass that
changes `concepts.md` without the concept pages, or the pages without
this table, breaks the rule that a class is swept only after its set is
enumerated again; the generator's control, one need pointed at a later
episode, must still change the output.

# MATH 101, Maths for AI, the essentials: episode design, draft 1

Related pages: [Catalog](outline.md), [Curriculum design](curriculum-design.md),
[Coverage map](coverage.md), [Show guide](show-guide.md), [Product](product.md),
[First structure review](structure-review.md), [Essential Maths
outline](../../essential-maths/docs/outline.md), [Story
bible](../../essential-maths/docs/story-bible.md),
[decision-18](../../../backlog/decisions/decision-18%20-%20The-AI-Engineering-course-is-designed-again-from-scratch-with-maths-in-both-courses.md).

Drafted 2026-11-26 in the content session, from the catalog in
[outline.md](outline.md) (draft 2). It is the first course on the first
student's path and is required by every program.

This draft fixes the maths of each episode: the one idea, what it builds
on, which later courses use it, a worked example with numbers, and the facts
to check. The kitchen incident of each episode is Fable's, and comes next;
it must make the kitchen behave like the maths, not decorate it (the
storytelling bar in
[story-bible.md](../../essential-maths/docs/story-bible.md), "The bar").

## Scope

- Eleven episodes, in the order below. "Builds on" names earlier episodes
  of this course; "Used by" names later courses. Each teaches one idea at the depth
  the later courses use, and names the deeper course for the rest.
- No code in the beginner layer; the programmer layer puts each formula
  beside a few lines of code; the notes hold a short "going deeper".
- Every number in the worked examples was computed in Python on
  2026-11-26 (floating point with the standard library `struct` module,
  which rounds to real 32 bit and 16 bit formats).
- Sources: each fact is checked against a primary source before the
  episode is written. The sources named below are candidates, not yet
  read for this course.

## The episodes

| Ep | Working idea | Builds on | Used by | Deeper in |
| --- | --- | --- | --- | --- |
| 1 | A computer keeps a fixed number of significant bits, so it rounds | none | LANG 202, PROD 202 | MATH 205 |
| 2 | A logarithm turns a long product into a sum, and e to a power undoes it | 1 | ML 101, LANG 202, ML 301 | MATH 205 |
| 3 | A vector is a list of numbers; the dot product, and similarity as the angle between two | none | ML 101, ML 202, LANG 101, LANG 201, APP 202 | MATH 201 |
| 4 | A matrix turns one list of numbers into another, and the shapes must fit | 3 | ML 202, LANG 201, LANG 301 | MATH 201 |
| 5 | A derivative is a slope: how much the output moves per small nudge | none | ML 101, ML 202 | MATH 202 |
| 6 | A gradient collects the slope along every knob into one arrow | 5 | ML 101, ML 202, ML 301 | MATH 202 |
| 7 | The chain rule multiplies slopes along a chain, which is backpropagation | 5, 6 | ML 202, LANG 301 | MATH 202 |
| 8 | The chance of a sequence is each step's chance given everything before | 2 | LANG 101, LANG 202, LANG 203 | MATH 203 |
| 9 | Softmax turns scores into probabilities, the sigmoid is its two option case, and temperature reshapes them | 2, 8 | ML 101, ML 202, LANG 201, LANG 203 | MATH 203 |
| 10 | Surprise: entropy and cross entropy, the loss a language model lowers | 2, 8, 9 | ML 101, ML 202, LANG 202, ML 301, LANG 301 | MATH 204 |
| 11 | Variance and spread, and the error bar of an average, which shrinks with one over the square root of the count | 8 | ML 101, ML 202, LANG 201, PROD 201 | MATH 301 |

### 1. Rounding

- **Idea:** a number is stored as significant bits times a power of two. The
  number of significant bits is fixed, so the gap between neighbouring
  numbers grows with the size of the number, and most values are rounded.
- **Worked example:** in 32 bit floating point, 1 plus 2 to the power minus
  25 rounds back to exactly 1, while 1 plus 2 to the power minus 23 survives
  (about 1.0000001). In 16 bit floating point, numbers between 2048 and
  4096 come in steps of 2, and the largest finite value is 65504.
- **Facts to check:** significant bits in binary32 (24), binary16 (11) and
  bfloat16 (8); a value exactly halfway between two neighbours goes to the
  one whose last bit is even (2049 becomes 2048, 2051 becomes 2052 in
  binary16); under the default rounding, binary16 values from 65520 up
  overflow to infinity, not to an error (65519 still rounds to 65504; some
  tools, such as Python's `struct`, refuse instead); bfloat16 has
  128 steps between 1 and 2; quantization as rounding to fewer bits with a
  scale factor.
- **Candidate sources:** IEEE 754 (2019); Goldberg, ACM Computing Surveys
  (1991).
- **Incident (Fable, redrafted 2026-12-03):** "The Dial That Stopped at
  16", in `courses/math-101/episodes/rounding`. On a busy Friday a cook
  loads chili flakes from the dispenser the Space Saver installed, a gram
  at a time, by pressing its +1 gram button; the dial climbs to 16 and
  then every press falls back to 16 and pours nothing.
- **Mechanism:** one object, a chili flake dispenser that holds a number
  and does not measure one (founder ruling 2026-12-03; it has its own row
  in the [university legend](../../university/legend.md)). Its dial shows
  the grams in the pan and has 8 tick marks on its rim that never move;
  the needle may stop only on a tick, and the machine fills the pan to a
  tick and to nothing else, so the pan holds exactly what the dial shows.
  Behind the needle a flip card prints a number beside each tick; each
  time the needle completes a full circle a spring drops the next card,
  with every number doubled (cards for 1 to 2, 2 to 4, 4 to 8, 8 to 16,
  16 to 32 and 32 to 64 grams): a toy format with 4 significant bits. A
  press of +1 is an addition: the machine works out the new amount first.
  From 16 to 32 the ticks are 2 grams apart, so 17 is a tie between the
  ticks for 16 and 18; the ticks are numbered from 0 and a tie takes the
  even numbered tick, the one whose last bit is 0. The needle falls back
  to 16 and nothing is poured. There is no hidden true amount: the pan is
  the number, said plainly once in the trick, and the next press starts
  from 16 again. The technical layer takes one idea a step: the card is
  the exponent and the tick is the significant bits (8 ticks, 3 stored
  bits); the real fp16 is the same machine with 1,024 ticks a card and
  sticks at 2,048, fp32 has 8,388,608 and sticks at 16,777,216; even fp32
  rounds near 1; the last fp16 card ends at 65,504. Quantization stays
  brief, in the notes only. The pizzas are the setting and never the
  instrument (founder ruling 2026-12-03); the handout keeps one simile as
  a memory hook, a pizza cut into 8 slices whatever its size.
- **The joke:** "Then how do I ever get to 18?" "Press with both hands.
  And from 32 up, bring a friend." The dispenser has a +1 button on each
  of its four sides, and buttons pressed together count as one request.
- **The image:** none absurd; the picture to keep is the dial with 8
  fixed ticks, the flip card behind the needle doubling its numbers, and
  a needle that falls back to 16 while nothing drops into the pan.
- **Where it breaks:** a number line is straight, not round; the space
  between two ticks holds nothing, only the ticks are numbers; negative
  numbers mirror the cards, and no dispenser holds less than nothing; no
  dial could show the 1,024 ticks of the real format; and the format
  knows no grams. The sticking needs one request at a time (2,048 + 1,000
  in one fp16 sum is 3,048, exact). Pressing +1 at 16 (stays 16) is kept
  apart from asking for 19 grams in one go (the pan gets 20), in the
  notes on the trick.
- **AI point:** a model's numbers are called weights. A weight is the
  amount in the pan and a training update is a press of +1: if the result
  has no tick, the update never happens and nothing remembers it.
- **Sources read:** Goldberg (1991), the Python `struct` documentation and
  three papers, listed in `courses/math-101/course.json`. IEEE 754 (2019)
  is not free to read and was not read; the rounding and overflow results
  were also run on arm64 hardware.

### 2. Logarithms

- **Idea:** the log of a product is the sum of the logs, so a long product
  of small numbers becomes a sum that a computer can hold. Raising e to a
  power undoes the natural log; episodes 9 and 10 use that. Logs come in
  bases: base 2 counts in bits, base e in natural units, and changing the
  base only rescales every log by the same factor.
- **Worked example:** multiplying 100 copies of 0.01 together in 32 bit
  floating point gives 0, because the true answer, 10 to the power minus
  200, is far below the smallest positive value (about 1.4 times 10 to the
  power minus 45). The sum of the natural logs is minus 460.5, an ordinary
  number.
- **Facts to check:** smallest normal and subnormal binary32 values; why
  models report log probabilities. In 32 bit the running product is already 0
  after 23 factors; plain Python uses 64 bit and still gives
  about 10 to the power minus 200, so the programmer layer's code must
  force 32 bit to show the failure.
- **Candidate sources:** IEEE 754 (2019); any standard calculus text for the
  log rules.

### 3. Vectors and similarity

- **Idea:** a vector is a list of numbers that can stand for a thing. The
  dot product multiplies matching entries and adds them up; it grows with
  both the lengths and how well the vectors line up. Cosine similarity
  divides the lengths out, so it measures direction alone: two things are
  similar when their vectors point the same way.
- **Worked example:** the dot product of (3, 4) and (6, 8) is 3 times 6
  plus 4 times 8 = 50; their lengths are 5 and 10, so their cosine is 50
  over 50 = 1: same direction, twice the length. (3, 4) and (4, minus 3)
  have dot product 0, so cosine 0: at right angles.
- **Facts to check:** cosine similarity runs from minus 1 to 1; the dot
  product of unit vectors equals the cosine; attention (LANG 201) uses a
  scaled dot product, where length still matters.
- **Candidate sources:** Strang, "Introduction to Linear Algebra".

### 4. Matrices

- **Idea:** a matrix converts one list of numbers into another; a matrix
  with m rows and n columns takes a list of n numbers and returns a list of
  m numbers; each output is the dot product of one row with the input.
- **Worked example:** the rows (1, 0, 2) and (0, 1, 1) turn (2, 3, 1) into
  (4, 4).
- **Facts to check:** the shape rule; multiplying two matrices chains two
  converters, and order matters.
- **Candidate sources:** Strang, "Introduction to Linear Algebra".

### 5. Slope

- **Idea:** a derivative is the rate at which the output changes for a tiny
  change of the input.
- **Worked example:** for x squared at x = 3, nudging x by 0.001 moves the
  output by 0.006001, a slope of about 6.001; the exact slope is 6.
- **Facts to check:** the derivative of x squared is 2x; the finite
  difference approaches it as the nudge shrinks.
- **Candidate sources:** a standard calculus text.

### 6. Gradient

- **Idea:** with many knobs, the gradient lists the slope along each one;
  it points where the output rises fastest, so a small enough step against
  it lowers the output.
- **Worked example:** for x squared plus y squared at (1, 2), the output
  is 5 and the gradient is (2, 4). Stepping 0.1 times the gradient against
  it (a learning rate of 0.1, a move of about 0.447) lands at
  (0.8, 1.6), where the output is 3.2. A step of 1 overshoots to
  (minus 1, minus 2), where the output is 5 again: the step size matters
  (ML 202, learning rates).
- **Facts to check:** the gradient is the direction of steepest increase.
- **Candidate sources:** a standard multivariable calculus text.

### 7. Chain rule

- **Idea:** when one quantity feeds the next, their slopes multiply; when a
  knob reaches the output along several paths, the slopes of the paths add.
  Backpropagation runs that multiplication backwards through a whole
  network, so one pass measures how sensitive the error is to every knob.
- **Worked example:** for (2x + 1) squared at x = 1, the slope is
  2 times 3 times 2 = 12.
- **Facts to check:** the chain rule; backpropagation as reverse mode
  differentiation.
- **Candidate sources:** Rumelhart, Hinton and Williams, Nature (1986), for
  backpropagation; Baydin and others, Journal of Machine Learning Research
  (2018), for backpropagation as reverse mode differentiation.

### 8. The chance of a sequence

- **Idea:** the chance of a whole sequence is the chance of the first item,
  times the chance of the second given the first, and so on. A language
  model estimates these next step chances from the text it was trained on.
  An average weighted by chances is called the expected value; episodes 10
  and 11 use it.
- **Worked example:** 0.5 times 0.4 times 0.25 = 0.05. A dice game that pays
  6 with chance 0.5 and 0 otherwise has expected value 3.
- **Facts to check:** the chain rule of probability; independence as the
  special case where the "given" changes nothing.
- **Candidate sources:** a standard probability text; Shannon, "A
  Mathematical Theory of Communication" (1948), for language as a chain of
  chances.

### 9. Softmax and temperature

- **Idea:** softmax raises e to each score and divides by the total, so any
  scores become chances that add up to 1. Dividing the scores by a
  temperature first flattens the chances (above 1) or sharpens them (below
  1). With two options, scores s and 0, softmax gives the sigmoid, 1 over
  1 plus e to the minus s, the curve logistic regression uses (ML 101).
- **Worked example:** scores (2, 1, 0) give chances 0.665, 0.245 and 0.090.
  At temperature 2: 0.506, 0.307 and 0.186. At temperature 0.5: 0.867, 0.117
  and 0.016 (each row rounded to three places, so a row can add up to
  0.999). Scores (2, 0) give 0.881, which is the sigmoid of 2.
- **Facts to check:** softmax is unchanged when the same number is added to
  every score; temperature as division of the scores; temperature 0 is a
  division by zero, so tools handle it in their own ways, such as always
  taking the top score or refusing the setting; which tools do what is
  checked against their documentation in LANG 203.
- **Candidate sources:** Bridle (1990), which named the softmax (he wrote
  two papers that year; which one is cited is settled on reading); Goodfellow,
  Bengio and Courville, "Deep Learning" (2016).

### 10. Surprise

- **Idea:** surprise is the log of one over the chance; entropy is the
  expected surprise (episode 8); cross entropy is the expected surprise when
  you predict with one set of chances and the world follows another. A
  language model is trained to lower it. The extra surprise caused by
  predicting with the wrong chances is the KL divergence, which RLHF and
  DPO use (LANG 301; depth in MATH 204).
- **Worked example:** a fair coin has entropy 1 bit. If the right next word
  was given chance 0.25, the surprise is 2 bits, or 1.386 in natural units;
  perplexity is 2 to the loss in bits, or e to the loss in natural units,
  which is 4 either way, as if choosing among 4 equal options. The base
  must match the units.
- **Facts to check:** entropy is 0 for a certain outcome and largest for
  equal chances; perplexity is the exponential of the cross entropy.
- **Candidate sources:** Shannon (1948); Cover and Thomas, "Elements of
  Information Theory".

### 11. Error bars

- **Idea:** single results spread around their average. The variance is
  the expected squared distance from the average, and the standard
  deviation is its square root, in the same units as the results. An
  average over a sample is an estimate whose typical error is the standard
  deviation divided by the square root of the sample size, so four times
  the tests halve the error.
- **Worked example:** score each test 1 if right and 0 if wrong. With 82
  right out of 100 the average is 0.82, and the standard deviation of one
  result is the square root of 0.82 times 0.18, about 0.384. Dividing by
  the square root of 100 gives a standard error of about 0.038. A rough 95
  percent range is 1.96 standard errors either side: 0.82 give or take
  0.075, which is 82 percent give or take 7.5 percentage points (the
  Wilson interval gives 73.3 to 88.3).
- **Facts to check:** the standard error of a proportion; the normal
  approximation and when it fails (small samples, scores near 0 or 100
  percent), with the Wilson interval as the better choice.
- **Candidate sources:** Wilson (1927); Agresti and Coull (1998); a
  standard statistics text.

## Founder rulings, 2026-11-30

1. **Eleven episodes.** The catalog's nine ideas stay nine, taught in
   eleven episodes: slope, gradient and the chain rule share one idea and
   keep one episode each (5, 6 and 7), so each episode carries one
   mechanism and backpropagation gets its own.
2. **Episodes 1 and 2 reuse the mechanisms, not the incidents.** Essential
   Maths 1.2 (floating point) and 1.1 (logs) give episodes 1 and 2 their
   kitchen mechanisms and checked facts; the objects of those mechanisms
   are in the [university legend](../../university/legend.md), shared by
   both courses. Fable
   writes a fresh, shorter incident for each, so a learner who takes both
   courses meets the same picture twice but not the same story.
3. **Where the course lives.** MATH 101 gets its own folder,
   `courses/math-101`, in the Mathematics school. Essential Maths stays on
   the campus until MATH 101 episode 1 is published, then leaves
   `courses/campus.json`; its folder stays as source material. Recorded as
   decision-24, with decision-25 (a course joins the campus, in `campus.json`,
   in the content PR that creates its folder) and decision-26 (a content
   PR may add only its own course to `campus.json`), all shared with the
   platform session.

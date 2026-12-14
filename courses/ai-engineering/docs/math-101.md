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
| 1 | A vector is a list of numbers; the dot product, and similarity as the angle between two | none | ML 101, ML 202, LANG 101, LANG 201, APP 202 | MATH 201 |
| 2 | A matrix turns one list of numbers into another, and the shapes must fit | 1 | ML 202, LANG 201, LANG 301 | MATH 201 |
| 3 | A computer keeps a fixed number of significant bits, so it rounds | none | LANG 202, PROD 202 | MATH 205 |
| 4 | A logarithm turns a long product into a sum, and e to a power undoes it | 3 | ML 101, LANG 202, ML 301 | MATH 205 |
| 5 | The chance of a sequence is each step's chance given everything before | 4 | LANG 101, LANG 202, LANG 203 | MATH 203 |
| 6 | Softmax turns scores into probabilities, the sigmoid is its two option case, and temperature reshapes them | 4, 5 | ML 101, ML 202, LANG 201, LANG 203 | MATH 203 |
| 7 | Surprise: entropy and cross entropy, the loss a language model lowers | 4, 5, 6 | ML 101, ML 202, LANG 202, ML 301, LANG 301 | MATH 204 |
| 8 | A derivative is a slope: how much the output moves per small nudge | none | ML 101, ML 202 | MATH 202 |
| 9 | A gradient collects the slope along every knob into one arrow | 1, 8 | ML 101, ML 202, ML 301 | MATH 202 |
| 10 | The chain rule multiplies slopes along a chain, which is backpropagation | 8, 9 | ML 202, LANG 301 | MATH 202 |
| 11 | Variance and spread, and the error bar of an average, which shrinks with one over the square root of the count | 5 | ML 101, ML 202, LANG 201, PROD 201 | MATH 301 |

### 1. Vectors and similarity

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

### 2. Matrices

- **Idea:** a matrix converts one list of numbers into another; a matrix
  with m rows and n columns takes a list of n numbers and returns a list of
  m numbers; each output is the dot product of one row with the input.
- **Worked example:** the rows (1, 0, 2) and (0, 1, 1) turn (2, 3, 1) into
  (4, 4).
- **Facts to check:** the shape rule; multiplying two matrices chains two
  converters, and order matters.
- **Candidate sources:** Strang, "Introduction to Linear Algebra".

### 3. Rounding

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

### 4. Logarithms

- **Idea:** the log of a product is the sum of the logs, so a long product
  of small numbers becomes a sum that a computer can hold. Raising e to a
  power undoes the natural log; episodes 6 and 7 use that. Logs come in
  bases: base 2 counts in bits, base e in natural units, and changing the
  base only rescales every log by the same factor.
- **Worked example:** two readings of one phone order, 100 words each, with
  simplified chances of 1/64 per word (pepperoni) and 1/128 per word
  (rings), so every word is a whole number of halvings: 6 and 7. Multiplied
  in 32 bit floating point, both products reach 0, rings at word 22 and
  pepperoni at word 25, because the true answers, 2 to the power minus 600
  and minus 700, are far below the smallest positive value, 2 to the power
  minus 149 (about 1.4 times 10 to the power minus 45). The sums of the
  logs are ordinary numbers: minus 600 and minus 700 in bits (about minus
  415.89 and minus 485.20 in natural logs), 100 halvings apart, so pepperoni
  is 2 to the power 100 times as likely.
- **Facts to check:** smallest normal and subnormal binary32 values; 126
  halvings from 1 to the smallest normal value, then 2 to the power 23 equal
  steps of 2 to the power minus 149 down to 0; why models report log
  probabilities. In 32 bit the rings product is exactly 2 to the power minus
  126 at word 18, subnormal from word 19 and 0 at word 22 (1/32 of a step);
  the pepperoni product is 0 at word 25 (exactly half a step, a tie that
  rounds to even). Plain Python uses 64 bit and still gives exactly 2 to the
  power minus 700 and minus 600 (it reaches 0 only at words 154 and 180), so
  the programmer layer's code must force 32 bit to show the failure. The
  gap in natural logs is about 69.31 (100 ln 2) and in base 10 about 30.10;
  the loss per word is 7 and 6 bits.
- **Candidate sources:** IEEE 754 (2019); any standard calculus text for the
  log rules.

### 5. The chance of a sequence

- **Idea:** the chance of a whole sequence is the chance of the first item,
  times the chance of the second given the first, and so on. A language
  model estimates these next step chances from the text it was trained on.
  An average weighted by chances is called the expected value; episodes 7
  and 11 use it.
- **Worked example:** 0.5 times 0.4 times 0.25 = 0.05. A dice game that pays
  6 with chance 0.5 and 0 otherwise has expected value 3.
- **Facts to check:** the chain rule of probability; independence as the
  special case where the "given" changes nothing.
- **Candidate sources:** a standard probability text; Shannon, "A
  Mathematical Theory of Communication" (1948), for language as a chain of
  chances.

### 6. Softmax and temperature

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

### 7. Surprise

- **Idea:** surprise is the log of one over the chance; entropy is the
  expected surprise (episode 5); cross entropy is the expected surprise when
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

### 8. Slope

- **Idea:** a derivative is the rate at which the output changes for a tiny
  change of the input.
- **Worked example:** for x squared at x = 3, nudging x by 0.001 moves the
  output by 0.006001, a slope of about 6.001; the exact slope is 6.
- **Facts to check:** the derivative of x squared is 2x; the finite
  difference approaches it as the nudge shrinks.
- **Candidate sources:** a standard calculus text.

### 9. Gradient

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

### 10. Chain rule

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
   keep one episode each (8, 9 and 10), so each episode carries one
   mechanism and backpropagation gets its own.
2. **Episodes 3 and 4 reuse the mechanisms, not the incidents.** Essential
   Maths 1.2 (floating point) and 1.1 (logs) give episodes 3 and 4 their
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

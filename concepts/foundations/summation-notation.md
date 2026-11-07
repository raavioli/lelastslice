---
type: Concept
title: Summation notation
description: "`sum_{i=1..n} a_i` is shorthand for `a_1 + a_2 + ... + a_n`."
tags: [sigma, sum, index]
trust_tier: machine-confirmed
status: current
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needed_by, object: /calculus/integral.md }
  - { predicate: needed_by, object: /foundations/log-of-product.md }
  - { predicate: needed_by, object: /language-models/softmax.md }
  - { predicate: needed_by, object: /linear-algebra/dot-product.md }
  - { predicate: needed_by, object: /machine-learning/mean-squared-error.md }
  - { predicate: needed_by, object: /probability/law-of-total-probability.md }
  - { predicate: needed_by, object: /random-variables/marginal-distribution.md }
  - { predicate: needed_by, object: /statistics/sample-mean.md }
episodes:
  - { course: essential-maths, episode: "1.1", relation: teaches }
---
# Summation notation

A capital Greek sigma packs a long sum into one symbol. Written with `i = 1`
under the sigma and `n` above it, `sum_{i=1..n} a_i` stands for
`a_1 + a_2 + ... + a_n` [1], where `a_i` names the term in position `i`. The
letter `i` is the index: it runs through the whole numbers from the lower limit
up to the upper limit, the expression to the right of the sigma is worked out
for each value, and the results are added [1].

The notation earns its keep by removing guesswork. A row of three dots leaves
the reader to spot the pattern and to notice odd cases, such as `n = 1`, where
the sum is the single term `a_1` [1]. With the limits written out, the meaning
is fixed. When the index has no values to run over, as when `n = 0`, there are
no terms and the sum is 0 by convention [1].

## A worked example

`sum_{i=1..4} i = 1 + 2 + 3 + 4 = 10`, and `sum_{i=1..3} i^2 = 1 + 4 + 9 = 14`.
Lehman, Leighton and Meyer prove that `sum_{i=1..n} i = n(n + 1)/2` [1]; at
`n = 100` both sides come to 5050. In Python, `range(1, 5)` runs through 1, 2, 3
and 4, so `sum(range(1, 5))` returns `10`; `sum([])` returns `0`, because the
built in `sum` starts from a value of 0 [2].

## Why it matters

Formulas in machine learning are full of sums. The softmax function, which turns
a list of scores `x_1` to `x_n` into probabilities, divides `exp(x_i)` by
`sum_{j=1..n} exp(x_j)` [3]. Maximum likelihood estimation, the most common
principle for choosing a model's parameters, works with a sum, over the training
examples, of the log probability the model gives each one [4].

# Citations

[1] [Lehman and others, Mathematics for Computer Science, section 2.2](https://courses.csail.mit.edu/6.042/spring18/mcs.pdf)
[2] [Python documentation, built in functions: sum](https://docs.python.org/3/library/functions.html#sum)
[3] [Goodfellow and others, Deep Learning, section 4.1, equation 4.1](https://www.deeplearningbook.org/contents/numerical.html)
[4] [Goodfellow and others, Deep Learning, section 5.5, equation 5.58](https://www.deeplearningbook.org/contents/ml.html)

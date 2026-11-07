---
type: Concept
title: Product notation
description: "`prod_{i=1..n} a_i` is shorthand for `a_1 * a_2 * ... * a_n`."
tags: [capital-pi, factorial, likelihood]
trust_tier: machine-confirmed
status: current
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needed_by, object: /foundations/log-of-product.md }
  - { predicate: needed_by, object: /probability/chain-rule-of-probability.md }
episodes:
  - { course: essential-maths, episode: "1.1", relation: teaches }
---
# Product notation

A capital Greek pi does for multiplying what the capital sigma does for adding.
Written with `i = 1` under the sign and `n` above it, `prod_{i=1..n} a_i` stands
for `a_1 * a_2 * ... * a_n` [1], where `a_i` names the factor in position `i`.
The index `i` runs through the whole numbers from the lower limit to the upper
limit, and the factors it picks out are multiplied together [1]. A product with
no factors at all is 1 by convention [1], and Python's `math.prod` follows the
same rule, starting from 1 and returning it for an empty input [2].

The capital pi here is only a sign for multiplying. It has nothing to do with
the circle constant `pi = 3.14159 26535...`, the ratio of a circle's
circumference to its diameter [3].

## A worked example

`prod_{i=1..5} i = 1 * 2 * 3 * 4 * 5 = 120`. This is `5!`, five factorial, and
Lehman, Leighton and Meyer define `n!` as exactly this product [1]. In python3,
`math.prod(range(1, 6))` returns `120`, `math.prod([0.5, 0.5, 0.5])` returns
`0.125`, and `math.prod([])` returns `1` [2].

## Why it matters

The likelihood of a set of `m` independently drawn examples is a product,
`prod_{i=1..m} p_model(x^(i); theta)`, one factor per example, where
`p_model(x^(i); theta)` is the probability that the model with parameters
`theta` gives to the example `x^(i)` [4]. Deep Learning warns that this product
is prone to numerical underflow, numbers near zero being rounded to zero [5],
and turns it into a sum by taking logs [4]. Any product of positive factors can
be handled the same way: take the log, work with the resulting sum, and undo the
log at the end by exponentiating [1].

# Citations

[1] [Lehman and others, Mathematics for Computer Science, 2.2.1, 14, 14.5](https://courses.csail.mit.edu/6.042/spring18/mcs.pdf)
[2] [Python documentation, math module: prod](https://docs.python.org/3/library/math.html#math.prod)
[3] [NIST DLMF, section 3.12 Mathematical Constants, equation 3.12.1](https://dlmf.nist.gov/3.12)
[4] [Goodfellow and others, Deep Learning, 5.5, equations 5.57 and 5.58](https://www.deeplearningbook.org/contents/ml.html)
[5] [Goodfellow and others, Deep Learning, section 4.1](https://www.deeplearningbook.org/contents/numerical.html)

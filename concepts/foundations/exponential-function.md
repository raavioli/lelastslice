---
type: Concept
title: Exponential function
description: "`exp(x) = e^x` with `e` about 2.718; it is positive for every real `x`, and `exp(a + b) = exp(a) * exp(b)`."
tags: [e, exp, powers]
trust_tier: machine-confirmed
status: current
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needs, object: /foundations/function.md }
  - { predicate: needed_by, object: /calculus/differentiation-rules.md }
  - { predicate: needed_by, object: /foundations/logarithm.md }
  - { predicate: needed_by, object: /information-theory/perplexity.md }
  - { predicate: needed_by, object: /language-models/softmax.md }
  - { predicate: needed_by, object: /machine-learning/sigmoid-function.md }
  - { predicate: needed_by, object: /numerics/log-sum-exp.md }
  - { predicate: needed_by, object: /random-variables/gaussian-distribution.md }
episodes:
  - { course: essential-maths, episode: "1.1", relation: teaches }
---
# Exponential function

DLMF defines the exponential function by an infinite sum,
`exp(x) = 1 + x/1! + x^2/2! + x^3/3! + ...`, and the sum has a finite value for
every input `x` [1]. Here `n!`, read "n factorial", is the product
`1 * 2 * ... * n` [3]. Setting `x = 1` gives the constant
`e = 2.71828 18284 59045...`, the base of natural logarithms, and `exp(x)` is
the same thing as the power `e^x` [1].

Two rules do most of the work. Adding inputs multiplies outputs,
`exp(a + b) = exp(a) * exp(b)` [2], and a negative input gives a reciprocal,
`exp(-x) = 1 / exp(x)` [1]. The sum and the second rule together show that
`exp(x)` is positive for every real `x`. When `x >= 0` every term of the sum is
at least 0 and the first term is 1, so `exp(x) >= 1`; when `x < 0` the value is
`1 / exp(-x)`, one divided by a number that is at least 1. Since its base is
above 1, `e^x` increases as `x` increases [3].

## A worked example

In python3, `math.exp(1)` returns `2.718281828459045`, the same as `math.e` [4].
The first ten terms of the sum, up to `1/9!`, add up to `2.7182815255731922`,
short of `math.e` by about `3.03e-07`. To check the first rule, `math.exp(2)` is
`7.38905609893065` and `math.exp(3)` is `20.085536923187668`; their product
prints `148.4131591025766`, which is also what `math.exp(5)` prints. And
`math.exp(-1)` prints `0.36787944117144233`, as does `1 / math.exp(1)`.

## Why it matters

The softmax function turns a list of scores into probabilities by dividing
`exp(x_i)`, for the score `x_i` in position `i`, by the sum of `exp(x_j)` over
all the scores [5]. Deep Learning names softmax as a function that must be
guarded against overflow, a number too large to store being treated as infinite,
and underflow, a number near zero being rounded to zero [5]. Both come from the
exponential: `exp(c)` overflows when `c` is very large and underflows when `c`
is very negative [5]. Python shows the overflow directly: its current
implementation raises `OverflowError` for `math.exp(1000.0)` [4].

# Citations

[1] [NIST DLMF, section 4.2 Definitions, 4.2(ii) to 4.2(iv)](https://dlmf.nist.gov/4.2)
[2] [NIST DLMF, section 4.8 Identities, equation 4.8.16](https://dlmf.nist.gov/4.8)
[3] [Blitzstein and Hwang, Introduction to Probability, A.2.5 and A.2.7](https://law-and-algorithms.github.io/assets/files/Probability_Book_Excerpt_BlitzsteinHwang.pdf)
[4] [Python documentation, math module: exp, e and exceptional cases](https://docs.python.org/3/library/math.html)
[5] [Goodfellow, Bengio and Courville, Deep Learning, section 4.1](https://www.deeplearningbook.org/contents/numerical.html)

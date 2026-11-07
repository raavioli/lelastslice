---
type: Concept
title: Logarithm
description: "The inverse of the exponential: `ln(y)` is the `x` with `e^x = y`, defined only for `y > 0`; logs in other bases differ by a constant factor."
tags: [ln, log, natural-log, log-base]
trust_tier: machine-confirmed
status: current
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needs, object: /foundations/exponential-function.md }
  - { predicate: needed_by, object: /calculus/differentiation-rules.md }
  - { predicate: needed_by, object: /foundations/log-of-product.md }
  - { predicate: needed_by, object: /information-theory/bits-and-nats.md }
  - { predicate: needed_by, object: /information-theory/surprisal.md }
  - { predicate: needed_by, object: /numerics/log-sum-exp.md }
episodes:
  - { course: essential-maths, episode: "1.1", relation: teaches }
---
# Logarithm

The natural logarithm `ln` undoes the exponential function `e^x`, where
`e = 2.71828...` [3]. For a positive number `y`, `ln(y)` is the number `x` that
solves `e^x = y` [1]. So `ln(e^x) = x` for every real `x`, and `e^(ln y) = y`
for every positive `y` [2]. On the real numbers only positive inputs are
allowed [1]: `ln` takes real values on the positive numbers, it equals 0 only at
1, and `ln(e) = 1` [3]. Deep Learning, and Python's `math.log` called with one
argument, both use a bare `log` for this natural logarithm [4] [5].

Any positive base `a` other than 1 works the same way: `log_a(y)`, read "log
base `a` of `y`", is the power of `a` that gives `y` [1] [3]. Changing base only
rescales by a constant factor, because `log_a(y) = ln(y) / ln(a)` [3].

## A worked example

python3 prints `math.log(1)` as `0.0`, `math.log(math.e)` as `1.0` and
`math.log(math.exp(2.5))` as `2.5`. It gives `math.log(10)` as
`2.302585092994046`, matching the DLMF value `2.30258 50929 94045...` [3]. In
base 10, `math.log10(0.1)` returns `-1.0`, while the base change formula
`math.log(0.1) / math.log(10)` returns `-0.9999999999999998`. Python notes that
`log10(x)` is usually more accurate than `log(x, 10)`, which it computes as
`log(x)/log(10)` [5]. Python's current implementation raises `ValueError` for
`math.log(0.0)` [5], whereas Deep Learning notes that the log of zero is usually
treated as minus infinity [6].

## Why it matters

The exponential with base `e` is increasing [1], so its inverse keeps order: of
two positive numbers, the larger has the larger log. The likelihood is the
probability a model gives to the training examples [7]. Deep Learning maximises
the log of the likelihood in place of the likelihood itself, since the log does
not move the point where the maximum is reached [7].

# Citations

[1] [Blitzstein and Hwang, Introduction to Probability, appendix A.2.5](https://law-and-algorithms.github.io/assets/files/Probability_Book_Excerpt_BlitzsteinHwang.pdf)
[2] [NIST DLMF, section 4.8 Identities, equations 4.8.9 and 4.8.10](https://dlmf.nist.gov/4.8)
[3] [NIST DLMF, section 4.2 Definitions, 4.2(i) and 4.2(ii)](https://dlmf.nist.gov/4.2)
[4] [Goodfellow, Bengio and Courville, Deep Learning, Notation: Functions](https://www.deeplearningbook.org/contents/notation.html)
[5] [Python documentation, math module: log, log10 and exceptional cases](https://docs.python.org/3/library/math.html)
[6] [Goodfellow, Bengio and Courville, Deep Learning, section 4.1](https://www.deeplearningbook.org/contents/numerical.html)
[7] [Goodfellow, Bengio and Courville, Deep Learning, section 5.5](https://www.deeplearningbook.org/contents/ml.html)

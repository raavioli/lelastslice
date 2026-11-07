---
type: Concept
title: Linear combination
description: "A sum of vectors each multiplied by a number, such as `2u + 3v`."
tags: [coefficients, weighted-sum, span]
trust_tier: machine-confirmed
status: current
relations:
  - { predicate: needs, object: /linear-algebra/vector.md }
  - { predicate: needed_by, object: /linear-algebra/linear-independence.md }
  - { predicate: needed_by, object: /linear-algebra/linear-map.md }
episodes:
  - { course: essential-maths, episode: "2.1", relation: teaches }
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
---

# Linear combination

Take some vectors `a1, ..., am`, all of one size, and the same number of
scalars, which are plain numbers, `c1, ..., cm`. Scaling each vector by its
scalar and adding the results gives `c1*a1 + ... + cm*am`, a linear combination
of those vectors; the scalars are its coefficients [1] [2]. Only scaling and
adding are used, so the answer is a vector of the same size as the inputs [1].
Setting every coefficient to zero always produces the zero vector [2].

Several choices of coefficients have their own names. All ones gives the sum,
and all equal to `1/m` gives the average. Coefficients that add up to 1 make an
affine combination, and if they are also nonnegative it is a convex combination,
or weighted average [1]. Any vector can be rebuilt from the standard unit
vectors, each of which has a single entry equal to 1 and zeros everywhere else
[6], using its own entries as the coefficients [1]. The set of every vector
reachable this way from a fixed collection is called the span of that collection
[3].

## A worked example

With `u = (1, 2)` and `v = (3, -1)`:

- `2u + 3v = (2, 4) + (9, -3) = (11, 1)`
- the average `0.5*u + 0.5*v = (2, 0.5)`

With `e1 = (1, 0)` and `e2 = (0, 1)`, the vector `(4, -2)` is `4*e1 + (-2)*e2`.

## Why it matters

Multiplying a matrix, a rectangular grid of numbers, by a vector gives a linear
combination of the matrix's columns, with the vector's entries as the
coefficients [3]. In the Transformer network of Vaswani and colleagues, an
attention step compares a query vector with a set of key vectors, and its output
is a weighted sum of matching value vectors [4]. The weights come from scores,
each the dot product of the query with one key (the sum of the products of their
matching entries) divided by the square root of the key size, passed through a
softmax [4]. The softmax turns score `s_i` into `exp(s_i) / sum_j exp(s_j)`,
where `exp` is the exponential function; this makes every weight positive and
makes the weights add up to 1 [5], so each output is in fact a convex
combination of the value vectors.

# Citations

[1] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 1.3](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
[2] [Deisenroth et al., Mathematics for Machine Learning, section 2.5](https://mml-book.github.io/book/mml-book.pdf)
[3] [Goodfellow et al., Deep Learning, section 2.4](https://www.deeplearningbook.org/contents/linear_algebra.html)
[4] [Vaswani et al., Attention Is All You Need, sections 3.2 and 3.2.1](https://arxiv.org/abs/1706.03762)
[5] [Goodfellow et al., Deep Learning, section 4.1](https://www.deeplearningbook.org/contents/numerical.html)
[6] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 1.1](https://web.stanford.edu/~boyd/vmls/vmls.pdf)

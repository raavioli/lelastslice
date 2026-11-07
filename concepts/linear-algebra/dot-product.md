---
type: Concept
title: Dot product
description: "For two vectors of the same length, the sum of the products of matching entries: `sum_i u_i * v_i`."
tags: [inner-product, scalar-product]
trust_tier: machine-confirmed
status: current
relations:
  - { predicate: needs, object: /linear-algebra/vector.md }
  - { predicate: needs, object: /foundations/summation-notation.md }
  - { predicate: needed_by, object: /deep-learning/rotary-position-embedding.md }
  - { predicate: needed_by, object: /linear-algebra/cosine-similarity.md }
  - { predicate: needed_by, object: /linear-algebra/matrix-vector-product.md }
  - { predicate: needed_by, object: /linear-algebra/orthogonal-vectors.md }
  - { predicate: needed_by, object: /linear-algebra/vector-norm.md }
  - { predicate: needed_by, object: /machine-learning/linear-regression.md }
episodes:
  - { course: essential-maths, episode: "2.1", relation: teaches }
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
---

# Dot product

The dot product, also known as the inner product or scalar product, turns
two vectors of the same size into a single number. Multiply the entries
that sit in the same position, then add those products:
`a . b = a1*b1 + a2*b2 + ... + an*bn` [1] [3]. Swapping the two vectors
leaves the answer unchanged, a scalar (plain number) factor can be moved
outside, as in `(c*a) . b = c*(a . b)`, and it spreads over addition, as in
`(a + b) . c = a . c + b . c` [1].

The number also carries geometry. Writing `||a||` for the Euclidean norm of `a`,
its geometric length, the dot product equals `||a|| * ||b|| * cos(theta)`, where
`cos(theta)` is the cosine of the angle `theta` between the two vectors [4]. For
nonzero vectors its sign therefore tells you about that angle: positive when it
is under 90 degrees, zero when the vectors are orthogonal (at right angles), and
negative when it is over 90 degrees [2]. A vector dotted with itself gives its
squared Euclidean norm [4].

## A worked example

Take `a = (1, 2, 3)` and `b = (4, -5, 6)`. The matching products are
`4`, `-10` and `18`, so `a . b = 12`, and `b . a` is also `12`.

- `a . a = 1 + 4 + 9 = 14`, the squared norm of `a`.
- `(1, 2) . (2, -1) = 2 - 2 = 0`, so those two vectors are orthogonal.

In NumPy, a library for arrays of numbers, `numpy.dot` applied to
two one dimensional arrays returns their inner product [5].

## Why it matters

A matrix is a rectangular grid of numbers, and each entry of a matrix
product is the dot product of a row of the first matrix with a column of
the second [4]. In the Transformer network of Vaswani and colleagues,
attention takes the dot product of a query vector with every key vector,
divides each result by the square root of the key size, and passes the
scores through a softmax to get weights [6]. The softmax turns score `s_i`
into `exp(s_i) / sum_j exp(s_j)`, where `exp` is the exponential function,
so the weights are positive and add up to 1 [7].

# Citations

[1] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 1.4](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
[2] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 3.4](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
[3] [Deisenroth et al., Mathematics for Machine Learning, section 3.2.1](https://mml-book.github.io/book/mml-book.pdf)
[4] [Goodfellow et al., Deep Learning, sections 2.2 and 2.5](https://www.deeplearningbook.org/contents/linear_algebra.html)
[5] [NumPy documentation, numpy.dot](https://numpy.org/doc/stable/reference/generated/numpy.dot.html)
[6] [Vaswani et al., Attention Is All You Need, section 3.2.1](https://arxiv.org/abs/1706.03762)
[7] [Goodfellow et al., Deep Learning, section 4.1](https://www.deeplearningbook.org/contents/numerical.html)
